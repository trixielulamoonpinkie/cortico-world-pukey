// 酒鬼女神面板：比分、桌上三杯、锁着的梵诡。纯 DOM，不依赖框架。
// 数据来自 world.ts 的 webUi().invoke('pukey', 'state')。

const RULE_NAMES = {
  '0001': '双倍',
  '0002': '三倍',
  '0003': '酒后水',
  '0004': '地狱生命之水',
  '0005': '炼狱七宗罪',
  '0006': '阿斯塔龙舌兰',
  '0007': '混沌诡计',
  '0008': '殊死一搏',
  '0009': '脑雾',
  '0010': '（缺文本）',
  '0011': '末日决战',
  '0012': '限制',
  '0013': '恶魔谕令',
  '0014': '终杯宣告（空规则）',
  '0015': '宿醉',
  '0016': '障眼洗牌',
  '0017': '梵的祝福',
  '0018': '禁止',
  '0019': '诡计税',
};

function splitMeter(raw) {
  const m = /^(\d+)\s*\/\s*(\d+)$/.exec(String(raw ?? '').trim());
  return m ? { cur: Number(m[1]), max: Number(m[2]) } : null;
}

/** 一行比分：名字 + 数字 + 进度条 + 余量。update 只改内部，不换节点。 */
function createMeter(label, accent) {
  const row = document.createElement('div');
  row.style.cssText = 'display:flex;align-items:center;gap:8px;margin-bottom:6px;';

  const name = document.createElement('div');
  name.textContent = label;
  name.style.cssText = `width:28px;font-size:12px;color:${accent};`;

  const value = document.createElement('div');
  value.textContent = '-';
  value.style.cssText = 'width:62px;font-size:13px;font-variant-numeric:tabular-nums;';

  const track = document.createElement('div');
  track.style.cssText = 'flex:1;height:8px;border-radius:4px;background:#1f2937;overflow:hidden;';
  const fill = document.createElement('div');
  fill.style.cssText = 'height:100%;width:0%;border-radius:4px;background:#334155;transition:width .3s,background .3s;';
  track.appendChild(fill);

  const rest = document.createElement('div');
  rest.textContent = '';
  rest.style.cssText = 'width:54px;font-size:11px;opacity:.65;text-align:right;';

  row.append(name, value, track, rest);

  return {
    row,
    update(raw) {
      const m = splitMeter(raw);
      value.textContent = m ? `${m.cur}/${m.max}` : String(raw ?? '-');
      if (!m) {
        fill.style.width = '0%';
        rest.textContent = '';
        return;
      }
      const pct = Math.max(0, Math.min(100, Math.round((m.cur / m.max) * 100)));
      fill.style.width = `${pct}%`;
      fill.style.background = pct >= 75 ? '#dc2626' : pct >= 45 ? '#d97706' : '#16a34a';
      rest.textContent = `余 ${m.max - m.cur}`;
    },
  };
}

function createCup(label) {
  const card = document.createElement('div');
  card.style.cssText = 'flex:1;text-align:center;padding:10px 4px;border-radius:10px;background:#111827;border:1px solid #374151;';
  const head = document.createElement('div');
  head.textContent = label;
  head.style.cssText = 'font-size:11px;opacity:.65;margin-bottom:4px;';
  const num = document.createElement('div');
  num.textContent = '?';
  num.style.cssText = 'font-size:22px;font-weight:700;color:#6b7280;font-variant-numeric:tabular-nums;';
  const unit = document.createElement('div');
  unit.textContent = '度';
  unit.style.cssText = 'font-size:10px;opacity:.5;';
  card.append(head, num, unit);
  return {
    card,
    update(raw) {
      const unknown = raw === undefined || raw === null || raw === '?' || raw === '-' || raw === '';
      const deg = Number(raw);
      num.textContent = unknown ? '?' : String(raw);
      num.style.color = unknown ? '#6b7280' : deg <= 1 ? '#22c55e' : deg >= 5 ? '#ef4444' : '#eab308';
    },
  };
}

const panel = {
  async mount(ctx) {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'padding:4px 0;';

    const title = document.createElement('div');
    title.textContent = '酒鬼女神';
    title.style.cssText = 'font-weight:700;font-size:15px;margin-bottom:2px;';

    const desc = document.createElement('div');
    desc.textContent = '度数先满的人输。杯子显示 ? 说明还没洗杯，或者游戏崩了之后 Lua 停了。';
    desc.style.cssText = 'opacity:.7;font-size:12px;line-height:1.6;margin-bottom:10px;';

    const scores = document.createElement('div');
    scores.style.cssText = 'padding:10px 12px;border-radius:10px;background:#111827;border:1px solid #374151;margin-bottom:10px;';
    const heading = document.createElement('div');
    heading.textContent = '比分';
    heading.style.cssText = 'font-size:11px;opacity:.6;margin-bottom:8px;';
    const me = createMeter('我', '#f472b6');
    const you = createMeter('你', '#60a5fa');
    scores.append(heading, me.row, you.row);

    const cupsTitle = document.createElement('div');
    cupsTitle.textContent = '桌上';
    cupsTitle.style.cssText = 'font-size:11px;opacity:.6;margin-bottom:6px;';
    const cups = document.createElement('div');
    cups.style.cssText = 'display:flex;gap:8px;margin-bottom:10px;';
    const leftCup = createCup('左');
    const midCup = createCup('中');
    const rightCup = createCup('右');
    cups.append(leftCup.card, midCup.card, rightCup.card);

    const ruleBox = document.createElement('div');
    ruleBox.style.cssText = 'padding:10px 12px;border-radius:10px;background:#1a1030;border:1px solid #4c1d95;font-size:12px;line-height:1.8;margin-bottom:8px;white-space:pre-wrap;';
    ruleBox.textContent = '等待数据';

    const footer = document.createElement('div');
    footer.style.cssText = 'display:flex;align-items:center;gap:8px;font-size:11px;opacity:.6;';
    const dot = document.createElement('span');
    dot.style.cssText = 'width:6px;height:6px;border-radius:3px;background:#6b7280;flex:none;';
    const statusText = document.createElement('span');
    statusText.textContent = '等待数据';
    const refreshBtn = document.createElement('button');
    refreshBtn.textContent = '刷新';
    refreshBtn.style.cssText = 'margin-left:auto;padding:4px 10px;border-radius:7px;border:1px solid #4a5568;background:#1f2937;color:#e5e7eb;cursor:pointer;font-size:11px;';
    footer.append(dot, statusText, refreshBtn);

    const logBox = document.createElement('pre');
    logBox.style.cssText = 'white-space:pre-wrap;font-size:11px;line-height:1.6;background:#0b1220;color:#9ca3af;padding:8px;border-radius:8px;margin:8px 0 0;max-height:120px;overflow:auto;display:none;';

    wrap.append(title, desc, scores, cupsTitle, cups, ruleBox, footer, logBox);
    ctx.root.appendChild(wrap);

    const render = (s) => {
      if (!s || s.error) {
        statusText.textContent = s?.error ?? '读不到状态';
        dot.style.background = '#dc2626';
        return;
      }
      me.update(s.me);
      you.update(s.you);
      leftCup.update(s.cups?.left);
      midCup.update(s.cups?.mid);
      rightCup.update(s.cups?.right);

      const lockedName = RULE_NAMES[s.locked] ?? '';
      const lines = [`锁着：${s.locked}${lockedName ? ` · ${lockedName}` : ''}`];
      if (s.suggested && s.suggested !== '-') lines.push(`游戏自己抽到：${s.suggested} ${RULE_NAMES[s.suggested] ?? ''}`);
      if (s.gauge && s.gauge !== '-') lines.push(s.gauge === '3' ? '梵诡槽：满（这一轮在选规则）' : `梵诡槽：${s.gauge}`);
      ruleBox.textContent = lines.join('\n');

      const youM = splitMeter(s.you);
      const danger = youM ? youM.max - youM.cur <= 5 : false;
      dot.style.background = danger ? '#dc2626' : '#22c55e';
      statusText.textContent = danger ? '对面快爆了' : `更新于 ${new Date().toLocaleTimeString()}`;

      if (Array.isArray(s.log) && s.log.length) {
        logBox.style.display = 'block';
        logBox.textContent = s.log.slice(-8).join('\n');
      } else {
        logBox.style.display = 'none';
      }
    };

    const refresh = async () => {
      try {
        render(await ctx.invoke('state', []));
      } catch (error) {
        statusText.textContent = String(error?.message ?? error);
        dot.style.background = '#dc2626';
      }
    };

    refreshBtn.onclick = () => void refresh();
    await refresh();
    const timer = setInterval(() => void refresh(), 1200);
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('beforeunload', () => clearInterval(timer), { once: true });
    }
  },
};

export default { panels: { pukey: panel } };
