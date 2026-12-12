import { describeTools, type WorldDefinition } from 'cortico/world.ts';
import { PUKEY_DEFAULTS, type PukeyConfigSection } from './config.ts';
import { PukeyWorld } from './world.ts';

/** 工具声明：从实例上剥掉 handler，保证自描述与 tools() 同源。 */
const TOOL_DECLS = new PukeyWorld({ ...PUKEY_DEFAULTS }, '').tools().map(({ handler: _handler, ...rest }) => rest);

export const PUKEY: WorldDefinition<PukeyConfigSection> = {
  id: 'pukey',
  label: '酒鬼女神',
  defaults: () => ({ ...PUKEY_DEFAULTS }),
  create: (ctx) => new PukeyWorld(ctx.cfg, ctx.dataDir),
  describe: {
    tools: describeTools(TOOL_DECLS, {
      pukey_state: {
        zh: '看当前局势：两边醉酒度、桌上三杯、锁着的梵诡、游戏自己抽到哪条。',
        en: 'Show the round: both meters, the three glasses, the locked rule, and what the game rolled.',
      },
      pukey_glasses: {
        zh: '只报桌上三杯的度数，偷看时用。',
        en: 'Report just the three glass strengths, for when peeking.',
      },
      pukey_lock: {
        zh: '把这一轮的梵诡锁成指定的那条。',
        en: 'Lock this round\'s rule to a specific id.',
      },
      pukey_toggle: {
        zh: '开关自动选杯、梵诡守护、免费换规则。',
        en: 'Toggle auto-pick, the rule guard, and free rule changes.',
      },
    }),
    events: [
      {
        type: 'pukey.fam',
        description: {
          zh: '梵诡触发了，该选这一轮的规则了；正文里带着当前局势。',
          en: 'A rule round fired; the body carries the current score.',
        },
      },
      {
        type: 'pukey.shuffle',
        description: {
          zh: '洗杯完成，桌上三杯都能读到了。',
          en: 'The glasses were reshuffled and all three are readable.',
        },
      },
    ],
  },
};
