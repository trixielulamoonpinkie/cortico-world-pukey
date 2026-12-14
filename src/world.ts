/** 酒鬼女神：读 FamLock 的状态，锁梵诡规则，洗杯和触发时叫醒她。 */
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ToolDef, World, WorldHost, WorldWebUiDecl } from 'cortico/core/types.ts';
import { PUKEY_CONFIG_GROUP, type PukeyConfigSection } from './config.ts';

/** 玩法说明：怎么偷看、怎么选梵诡、哪些规则会崩，随环境提示词进她的上下文。 */
const ENV_PROMPT_FILE = fileURLToPath(new URL('./ENV_PROMPT.md', import.meta.url));

/** 一局的现状。字段全是字符串，因为游戏侧写出来的就是文本。 */
export interface PukeyState {
  locked: string;
  current: string;
  suggested: string;
  guard: boolean;
  free: boolean;
  pick: boolean;
  gauge: string;
  me: string;
  you: string;
  subsys: string;
  /** 梵诡自检：ok / bad(...) / pending */
  famCheck: string;
  /** 累计 rounds=N ok=M bad=K */
  famStat: string;
  cups: { left: string; mid: string; right: string };
  log: string[];
}

const RULES: Record<string, string> = {
  '0001': '双倍（收益×2，双方）',
  '0002': '三倍（收益×3，自己也喝，别乱用）',
  '0003': '酒后水（候选瓶混水，−3）',
  '0004': '地狱生命之水（桌上多一杯 9 度）',
  '0005': '炼狱七宗罪（特殊酒概率×2）',
  '0006': '阿斯塔龙舌兰（醉酒度减半）',
  '0007': '混沌诡计（洗掉对方的卡）',
  '0008': '殊死一搏（只剩 5 度以上）',
  '0009': '脑雾（对方使不出卡）',
  '0010': '（游戏缺文本）',
  '0011': '末日决战（只出 5 度以上）',
  '0012': '限制（一回合只能打 1 种卡）',
  '0013': '恶魔谕令（喝多少减多少）',
  '0014': '终杯宣告（空规则，无效果）',
  '0015': '宿醉（手牌变烂醉，涨得更快）',
  '0016': '障眼洗牌（卡背面朝上随机）',
  '0017': '梵的祝福（不喝比梵高的酒 → 上限 −10）',
  '0018': '禁止（禁对方随机手牌）',
  '0019': '诡计税（对方每张卡扣 100 硬币）',
};

/** 把 "10/63" 这样的字段拆成两份，用来算余量。 */
function splitMeter(raw: string): { cur: number; max: number } | null {
  const m = /^(\d+)\s*\/\s*(\d+)$/.exec(String(raw ?? '').trim());
  return m ? { cur: Number(m[1]), max: Number(m[2]) } : null;
}

/** 把上游给的字段都当字符串收，缺的给 '-'。 */
function text(value: unknown): string {
  if (value === undefined || value === null || value === '') return '-';
  return String(value);
}

export class PukeyWorld implements World {
  readonly id = 'pukey';
  private host: WorldHost | null = null;
  private timer: ReturnType<typeof setInterval> | undefined;
  private lastGauge = '';
  private lastCups = '';
  /** 上一次真的推过洗杯事件的时刻。防止文件一直在抖、或者世界被反复重建时刷屏。 */
  private lastEmitAt = 0;
  private lastState: PukeyState | null = null;
  /** 面板不通用到这个时刻为止，避免每秒挂一个超时请求。 */
  private panelDownUntil = 0;

  private readonly cfg: PukeyConfigSection;
  private readonly dataDir: string;

  constructor(cfg: PukeyConfigSection, dataDir: string) {
    this.cfg = cfg;
    this.dataDir = dataDir;
  }

  envPromptVars(): Record<string, string> {
    return {};
  }

  // ── 状态读取 ──────────────────────────────────────────────────────────

  /** 文件优先：那是 FamLock 直接写的，最权威；面板只在文件读不到时问一次。 */
  async readState(): Promise<PukeyState | null> {
    const viaFile = this.readFiles();
    if (viaFile) {
      this.lastState = viaFile;
      return viaFile;
    }
    const viaPanel = await this.readPanel();
    if (viaPanel) this.lastState = viaPanel;
    return viaPanel ?? this.lastState;
  }

  /** 面板试过一次不通就歇一分钟，别每秒挂一个 2 秒的请求把事件循环堵住。 */
  private async readPanel(): Promise<PukeyState | null> {
    const panel = (this.cfg.panel ?? '').trim();
    if (panel === '') return null;
    if (Date.now() < this.panelDownUntil) return null;
    try {
      const res = await fetch(`${panel.replace(/\/+$/, '')}/api/state`, {
        signal: AbortSignal.timeout(800),
      });
      if (!res.ok) return null;
      const raw = (await res.json()) as Record<string, unknown>;
      const cups = (raw.cups ?? {}) as Record<string, unknown>;
      this.panelDownUntil = 0;
      return {
        locked: text(raw.locked),
        current: text(raw.current),
        suggested: text(raw.suggested),
        guard: raw.guard === 'true' || raw.guard === true,
        free: raw.free === 'true' || raw.free === true,
        pick: text(raw.pick) === 'true' || raw.pick === true,
        gauge: text(raw.gauge),
        me: text(raw.me),
        you: text(raw.you),
        subsys: text(raw.subsys),
        cups: { left: text(cups.left), mid: text(cups.mid), right: text(cups.right) },
        log: String(raw.log ?? '').split(/\r?\n/).filter(Boolean),
      };
    } catch {
      this.panelDownUntil = Date.now() + 60_000;
      return null;
    }
  }

  private readFiles(): PukeyState | null {
    try {
      const state = readFileSync(join(this.cfg.dir, 'pukey_famlock_state.txt'), 'utf8');
      const field = (name: string): string => {
        const m = new RegExp(`^\\s*${name}\\s*=\\s*(.*)$`, 'm').exec(state);
        return m ? m[1].trim() : '-';
      };
      let left = '?';
      let mid = '?';
      let right = '?';
      try {
        const glasses = readFileSync(join(this.cfg.dir, 'pukey_glasses.txt'), 'utf8');
        for (const line of glasses.split(/\r?\n/)) {
          const m = /X=(-?\d+(?:\.\d+)?)\s.*Alc=(-?\d+)/.exec(line);
          if (!m) continue;
          const x = Number(m[1]);
          const alc = m[2];
          if (x < -10) left = alc;
          else if (x > 10) right = alc;
          else mid = alc;
        }
      } catch { /* 没洗杯就没有 */ }
      return {
        locked: field('locked').padStart(4, '0'),
        current: field('current'),
        suggested: field('lastSug'),
        guard: field('guard') === 'true',
        free: field('free') === 'true',
        pick: field('pick') === 'true',
        gauge: field('gauge'),
        me: field('me'),
        you: field('you'),
        subsys: field('subsys'),
        famCheck: field('famcheck'),
        famStat: field('famstat'),
        cups: { left, mid, right },
        log: [],
      };
    } catch {
      return null;
    }
  }

  /** 一句话把局势说清楚：两边余量 + 桌上三杯 + 锁的是哪条。 */
  private summary(state: PukeyState): string {
    const me = splitMeter(state.me);
    const you = splitMeter(state.you);
    const parts = [
      `我 ${state.me}${me ? `（余 ${me.max - me.cur}）` : ''}`,
      `你 ${state.you}${you ? `（余 ${you.max - you.cur}）` : ''}`,
      `桌上 左=${state.cups.left} 中=${state.cups.mid} 右=${state.cups.right}`,
      `锁 ${state.locked} ${RULES[state.locked] ?? ''}`.trim(),
    ];
    if (state.current !== '-') parts.push(`实际 ${state.current}`);
    if (state.suggested !== '-') parts.push(`游戏抽到 ${state.suggested}`);
    if (state.famCheck.startsWith('bad')) parts.push(`自检没挂上 ${state.famCheck}`);
    if (state.famStat && state.famStat !== '-') parts.push(state.famStat);
    return parts.join(' · ');
  }

  /** 换规则：面板活着走面板，否则改文件再发 PING 让游戏侧重读。 */
  private async writeRule(id: string): Promise<string> {
    const panel = this.cfg.panel.replace(/\/+$/, '');
    if (Date.now() >= this.panelDownUntil) {
      try {
        const res = await fetch(`${panel}/api/id`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ id }),
          signal: AbortSignal.timeout(1500),
        });
        if (res.ok) {
          await fetch(`${panel}/api/pin`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: '{}',
            signal: AbortSignal.timeout(1500),
          }).catch(() => undefined);
          return `锁到 ${id} ${RULES[id] ?? ''}`.trim();
        }
      } catch {
        this.panelDownUntil = Date.now() + 60_000;
      }
    }
    // 面板归 DSH 插件，插件关掉时它不在了；FamLock 本身还在游戏进程里跑，
    // 改文件再写 PING 它就重读。
    try {
      const cfgFile = join(this.cfg.dir, 'pukey_famlock.txt');
      const before = readFileSync(cfgFile, 'utf8');
      const after = before.replace(/^\s*id\s*=.*$/m, `id=${id}`);
      writeFileSync(cfgFile, after, 'utf8');
      writeFileSync(join(this.cfg.dir, 'pukey_famlock_cmd.txt'), 'PING', 'utf8');
      return `面板没开，改文件锁到 ${id} ${RULES[id] ?? ''}，已发 PING`.trim();
    } catch (error) {
      return `锁不上：${(error as Error).message}`;
    }
  }

  // ── 工具 ──────────────────────────────────────────────────────────────

  tools(): ToolDef[] {
    return [
      {
        name: 'pukey_state',
        description: '看酒鬼女神当前局势：两边醉酒度、桌上三杯各多少度、梵诡锁的是哪条、游戏自己抽到了哪条。',
        tags: ['read'],
        parameters: { type: 'object', additionalProperties: false, properties: {} },
        handler: async () => {
          const state = await this.readState();
          if (!state) return '读不到状态。游戏没开，或者 FamLock 的数据目录不对。';
          const lines = [this.summary(state)];
          if (state.subsys.includes('no instance')) lines.push('（游戏还没进对局，subsys 是空的）');
          return lines.join('\n');
        },
      },
      {
        name: 'pukey_glasses',
        description: '只报桌上三杯的度数。偷看的时候用：一次只挑一杯说，说多了等于把另外两杯也交代了。',
        tags: ['read'],
        parameters: { type: 'object', additionalProperties: false, properties: {} },
        handler: async () => {
          const state = await this.readState();
          if (!state) return '读不到杯子。';
          const { left, mid, right } = state.cups;
          if (left === '?' && mid === '?' && right === '?') return '三杯都没读到，可能还没洗杯。';
          return `左=${left} 中=${mid} 右=${right}`;
        },
      },
      {
        name: 'pukey_lock',
        description: '把这一轮的梵诡锁成指定的那条。改上限的 0017 别连着用，会崩。',
        tags: ['write'],
        parameters: {
          type: 'object',
          additionalProperties: false,
          properties: {
            id: { type: 'string', description: '四位编号，比如 0013' },
          },
          required: ['id'],
        },
        handler: async (args) => {
          const raw = String(args.id ?? '').trim();
          const id = /^\d{1,4}$/.test(raw) ? raw.padStart(4, '0') : '';
          if (!id) return '编号要四位数字，比如 0013。';
          if (!RULES[id]) return `没有 ${id} 这条。`;
          return this.writeRule(id);
        },
      },
      {
        name: 'pukey_toggle',
        description: '开关自动选杯（pick）或梵诡守护（guard）。选杯会把女神的杯子挪到最淡那杯。',
        tags: ['write'],
        parameters: {
          type: 'object',
          additionalProperties: false,
          properties: {
            what: { type: 'string', enum: ['pick', 'guard', 'free'], description: 'pick 选杯，guard 梵诡守护，free 免费换规则' },
            on: { type: 'boolean', description: 'true 开，false 关' },
          },
          required: ['what', 'on'],
        },
        handler: async (args) => {
          const what = String(args.what ?? '');
          if (!['pick', 'guard', 'free'].includes(what)) return '只能开关 pick / guard / free。';
          const on = args.on === true;
          const cfg = join(this.cfg.dir, 'pukey_famlock.txt');
          try {
            const before = readFileSync(cfg, 'utf8');
            const after = before
              .split(/\r?\n/)
              .map((line) => (new RegExp(`^\\s*${what}\\s*=`).test(line) ? `${what}=${on ? 1 : 0}` : line))
              .join('\n');
            const { writeFileSync: writeCfg } = await import('node:fs');
            writeCfg(cfg, after, 'utf8');
            await fetch(`${this.cfg.panel.replace(/\/+$/, '')}/api/pin`, {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: '{}',
              signal: AbortSignal.timeout(3000),
            }).catch(() => undefined);
            return `${what} 已${on ? '打开' : '关闭'}。`;
          } catch (error) {
            return `改配置失败：${(error as Error).message}`;
          }
        },
      },
    ];
  }

  webUi(): WorldWebUiDecl {
    return {
      config: [PUKEY_CONFIG_GROUP],
      panels: [
        {
          id: 'pukey',
          title: '酒鬼女神',
          description: '当前局势、桌上三杯、锁着的梵诡；不含任何游戏文件。',
        },
      ],
      promptDocs: [
        {
          key: 'worlds.pukey.envPrompt',
          title: '酒鬼女神 · 玩法',
          description: '偷看怎么说、梵诡怎么选、哪些规则会崩。',
          path: ENV_PROMPT_FILE,
          role: 'envPrompt' as const,
          vars: [],
        },
      ],
      invoke: async (panel: string, method: string) => {
        if (panel !== 'pukey') return { error: 'unknown panel' };
        if (method === 'state') {
          const state = await this.readState();
          if (!state) return { error: '读不到状态' };
          return {
            me: state.me,
            you: state.you,
            locked: state.locked,
            rule: RULES[state.locked] ?? '',
            suggested: state.suggested,
            gauge: state.gauge,
            cups: state.cups,
            log: state.log.slice(-8),
          };
        }
        return { error: 'unknown method' };
      },
    };
  }

  // ── 生命周期 ──────────────────────────────────────────────────────────

  async start(host: WorldHost): Promise<void> {
    this.host = host;
    const interval = Math.max(300, Math.min(5000, Number(this.cfg.pollMs) || 1000));
    this.timer = setInterval(() => { void this.poll(); }, interval);
    this.timer.unref?.();
    await this.poll(true);
  }

  async stop(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
    this.host = null;
  }

  /** 轮询一次：gauge 满 → 梵诡；杯子换了 → 洗杯。首次只记基线，不推事件。 */
  private async poll(baseline = false): Promise<void> {
    if (this.cfg.watchEvents !== true) return;
    const state = await this.readState();
    if (!state) return;

    const gauge = state.gauge;
    const cups = `${state.cups.left}|${state.cups.mid}|${state.cups.right}`;

    // 游戏根本没在跑就别叫醒她：状态文件停更超过 90 秒一律当无事发生。
    // 不然关掉游戏之后那几个残留的旧数字会一直被她当成"又洗杯了"。
    let idle = false;
    try {
      const age = Date.now() - statSync(join(this.cfg.dir, 'pukey_famlock_state.txt')).mtimeMs;
      idle = age > 90_000;
    } catch {
      idle = true;
    }
    if (idle) {
      this.lastGauge = gauge;
      this.lastCups = cups;
      return;
    }

    if (baseline) {
      this.lastGauge = gauge;
      this.lastCups = cups;
      return;
    }

    if (gauge === '3' && this.lastGauge !== '3') {
      this.lastGauge = gauge;
      await this.push('pukey.fam', `【酒鬼女神】梵诡触发。${this.summary(state)}`, { gauge, locked: state.locked });
    } else {
      this.lastGauge = gauge;
    }

    if (cups !== this.lastCups) {
      this.lastCups = cups;
      const readable = state.cups.left !== '?' && state.cups.mid !== '?' && state.cups.right !== '?';
      // 三杯都读得到、而且离上次推已经过了 20 秒，才真的发一条。
      // 文件在洗杯动画里会来回抖，世界也可能被反复重建，没有这个闸就会一直刷。
      const cooled = Date.now() - this.lastEmitAt >= 20_000;
      if (readable && cooled) {
        this.lastEmitAt = Date.now();
        await this.push(
          'pukey.shuffle',
          `【酒鬼女神】洗杯完成：左=${state.cups.left} 中=${state.cups.mid} 右=${state.cups.right}。挑一杯，只说一杯、只说一个数字。`,
          { cups: state.cups },
        );
      }
    }
  }

  private async push(type: string, body: string, meta: Record<string, unknown>): Promise<void> {
    const host = this.host;
    if (!host) return;
    try {
      await host.pushEvent({
        type,
        ts: new Date().toISOString(),
        source: this.id,
        text: body,
        senderKey: type,
        meta,
      });
    } catch { /* 推失败不影响轮询 */ }
  }
}
