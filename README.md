# cortico-world-pukey

把《酒鬼女神（PUKEY GODDESS SHOT TRICK）》的接口接进 [Cortico Coopanion](https://github.com/) 的 World 扩展。

An interface extension that reads the Pukey Goddess game state into Coopanion as tools and events.

---

## 它做什么 / What it does

游戏侧不做任何改动。另有一套 FamLock（DSH 插件）在游戏里读杯子、锁梵诡、自动选杯，把状态写进几个 txt，还开着一个本地面板。

这个扩展只做一件事：**把那些状态读出来，变成 AI 能调用的工具和能被触发的世界事件**。

```
游戏 + FamLock（她看不见）  →  txt / HTTP 面板  →  这个扩展  →  AI 的工具和事件
```

**它不注入游戏、不碰游戏文件、也不改任何酒的度数。**

## 工具 / Tools

| 名字 | 干什么 |
|---|---|
| `pukey_state` | 两边醉度、桌上三杯、锁着哪条梵诡、游戏自己抽到哪条 |
| `pukey_glasses` | 只回三杯度数，偷看的时候用 |
| `pukey_lock` | 把这一轮梵诡锁成指定那条（`0013` 这种四位编号） |
| `pukey_toggle` | 开关 `pick` 自动选杯、`guard` 梵诡守护、`free` 免费换规则 |

## 事件 / Events

| 类型 | 什么时候 |
|---|---|
| `pukey.fam` | 梵诡触发（gauge 满），正文里带当前局势 |
| `pukey.shuffle` | 洗杯完成，三杯都读得到 |

两个事件都靠轮询状态得来，默认一秒一次。

## 面板 / Panel

扩展开着的时候，Coopanion 的 World 页会多一个面板：

- 两边比分，带进度条和余量
- 桌上三杯，按度数上色（1 度绿、5 度红、读不到显示 `?`）
- 锁着的梵诡是哪条
- 游戏最近 8 条日志

## 配置 / Config

```json
{
  "worlds": {
    "pukey": {
      "enabled": true,
      "dir": "D:\\dsh worker",
      "panel": "http://127.0.0.1:8765",
      "pollMs": 1000,
      "watchEvents": true
    }
  }
}
```

| 字段 | 说明 |
|---|---|
| `dir` | `pukey_famlock_state.txt` 和 `pukey_glasses.txt` 在哪个目录 |
| `panel` | 本地面板地址。面板开着时优先用它，拿不到自动回落读文件 |
| `pollMs` | 轮询间隔，300–5000 毫秒 |
| `watchEvents` | 关了就只有工具能看状态，不会有事件进来 |

**读取策略**：文件优先（那是 FamLock 直接写的，最权威），文件都读不到才去问面板；面板一次不通就一分钟不再试，免得每秒挂一个超时请求。

## 依赖 / Requirements

1. 游戏侧那套 **FamLock 已经在跑**（DSH 插件「酒鬼女神自动注入」负责部署）
2. 一个能读的 `pukey_famlock_state.txt`，或者能打开的面板
3. Coopanion 里启用这个扩展

**没有 FamLock，这个扩展什么也读不到。** 它不是一个能独立玩的游戏客户端。

## 安装 / Install

```powershell
# 放进 Coopanion 的扩展目录
Copy-Item -Recurse cortico-world-pukey "$env:ProgramData\Cortico\extensions\vendor\"

# 建软链
cd "$env:ProgramData\Cortico\extensions"
New-Item -ItemType Junction -Path "node_modules\cortico-world-pukey" `
         -Target "vendor\cortico-world-pukey"
```

然后在扩展目录的 `package.json` 依赖里加一行：

```json
"cortico-world-pukey": "link:./vendor/cortico-world-pukey"
```

重启 Coopanion，在 World 页勾上「酒鬼女神」。

## 文档 / Docs

- [`docs/新手入门.md`](docs/新手入门.md) —— **第一次接手的人先看这个**：一局怎么走、四个工具怎么用、偷看话术、会崩的地方
- [`docs/酒鬼女神-对战手册.md`](docs/酒鬼女神-对战手册.md) —— 规则、偷看话术、梵诡 18 条全表、决策树

## 已知的坑 / Known issues

这些是游戏侧继承来的，不是扩展本身的 bug：

- 改上限的梵诡（`0017`）别连着用
- 梵诡轮之后紧接着洗杯时，自动选杯会跳过两次，这是故意的
- 游戏崩了之后 Lua 循环会停，状态就冻住了，读出来的是崩之前那份
- 面板没开的情况下，换规则走「改文件 + 发 PING」，会比面板慢一点

---

## 更新记录 / Changelog

### v0.1.1

- 洗杯事件不再刷屏：三个杯子都读得到、两次之间至少隔 20 秒、状态文件停更超过 90 秒当没在玩
- 局势汇总里带上 FamLock 自检（`famcheck` / `famstat`）：没挂上、累计对账一眼能看到

### v0.1.0

- 首版：读 FamLock 状态文件 / 本地面板，四个工具、两个事件、一个面板

## License

MIT
