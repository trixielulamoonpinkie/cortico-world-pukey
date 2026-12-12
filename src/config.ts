import type { ConfigGroup } from 'cortico/core/types.ts';

/** `worlds.pukey`：酒鬼女神。 */
export interface PukeyConfigSection {
  enabled: boolean;
  /** FamLock 数据目录，里面有 pukey_famlock_state.txt 和 pukey_glasses.txt。 */
  dir: string;
  /** 面板地址；面板能拿到比文件更新的东西（局势、杯数、日志）。 */
  panel: string;
  /** 轮询间隔（毫秒）。游戏节奏大概一秒一次。 */
  pollMs: number;
  /** 洗杯和梵诡触发时要不要推事件。 */
  watchEvents: boolean;
}

export const PUKEY_DEFAULTS: PukeyConfigSection = {
  enabled: false,
  dir: 'D:\\dsh worker',
  panel: 'http://127.0.0.1:8765',
  pollMs: 1000,
  watchEvents: true,
};

export const PUKEY_CONFIG_GROUP: ConfigGroup = {
  id: 'world:pukey',
  owner: 'world:pukey',
  schema: {
    type: 'object',
    title: '酒鬼女神',
    description: '读 FamLock 的状态文件或它的本地面板，把桌上三杯和梵诡锁定的情况报出来。',
    properties: {
      'worlds.pukey.dir': {
        type: 'string',
        title: '数据目录',
        'x-hot': false,
        description: 'pukey_famlock_state.txt / pukey_glasses.txt 所在目录。',
      },
      'worlds.pukey.panel': {
        type: 'string',
        title: '面板地址',
        'x-hot': true,
        description: '像 http://127.0.0.1:8765。面板开着时优先用它，拿不到再回落读文件。',
      },
      'worlds.pukey.pollMs': {
        type: 'integer',
        title: '轮询间隔（毫秒）',
        minimum: 300,
        maximum: 5000,
        'x-hot': true,
      },
      'worlds.pukey.watchEvents': {
        type: 'boolean',
        title: '洗杯与梵诡触发时提醒',
        'x-hot': true,
        description: '关掉就只有工具能看状态，不会有事件进来。',
      },
    },
  },
};
