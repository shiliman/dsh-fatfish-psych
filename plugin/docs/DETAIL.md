# DETAIL · dsh-fatfish-psych

稀有精神状态 DLC。它**不实现**心情与激素，只决定「什么时候进入某一档、持续多久、多久不能再来」，然后把状态推给 `dsh-fatfish-endocrine`。

## 1. 数据流

```
fatfish-mood（心情/负荷/负性占比）
      │  getView()  → { load, protect, sensitization, negShare, mental }
      ▼
fatfish-psych（本包）
      │  每周掷一次骰 → 命中则选一档 → setMental({state, rare:true, ...})
      ▼
fatfish-endocrine（激素与语气）
      │  MENTAL_STATES[state] 的激素偏移 → renderStateText 第 6 段
      ▼
模型看到的：状态名 + 一句行为提示 + 边界句（不写激素数值）
```

三块各管一段：心情管「现在什么感觉」，内分泌管「身体怎么表现」，本包管「稀有状态何时发生」。改概率不碰激素，改激素不碰概率。

## 2. 概率模型

```
chance(weeks) = min(0.05, 0.02 + 0.005 × weeks)     // weeks = 连续满足资格的周数
```

| 项 | 值 | 说明 |
|---|---|---|
| 资格：最近 7 天中负性占比 ≥0.7 的天数 | ≥ 5 | `THRESHOLDS.needDays` |
| 负荷门槛 | ≥ 75 | `THRESHOLDS.load` |
| 敏化门槛 | ≥ 80 | `THRESHOLDS.sensitization` |
| 掷骰频率 | 每周最多 1 次 | 只在 ISO 周编号变化时掷 |
| 命中率 | 2% → 5% | 每连续满足一周 +0.5% |
| 冷却：同档 / 全局 | 21 天 / 10 天 | `COOLDOWN_DAYS` |

为什么这么低：连做 4 周才 8%–18% 的命中率，触发后 10 天内绝无第二次、21 天内同一档不重复。它要的是「偶尔一次意外」，不是「每两周就犯病」。

未命中不重置周计数——连续满足的周数继续累积，命中率随之小幅上升，封顶 5%。

## 3. 状态机

```
idle ──(每周掷骰命中)──► active(档, endsAt = now + days)
  ▲                              │
  │                              ├─(到期)──► idle，记 cooldownGlobal / cooldownByState
  └──(主人 clear)────────────────┘
```

- `activate(id, source)`：设置 `state`、`endsAt`、`source`（`auto` / `owner`），写 `lastFiredAt`。
- `tick()`：`active` 且 `now >= endsAt` 时结束，写两处冷却；同一 tick 里若周编号变了且非 active，掷一次。
- `force(id)`：绕过概率与冷却，`source: 'owner'`；冷却仍然从结束时刻起算。
- `clear()`：立即结束，`state → 'none'`，冷却照记。
- 冷却判定：`now - lastFiredAt < 10 天` 全局禁；`now - cooldownByState[id] < 21 天` 该档禁。

## 4. 与其它插件的接口

| 方向 | 接口 | 说明 |
|---|---|---|
| 读 | `ctx.get('fatfishMood').getView()` | 优先；含 `negShare`（60 分钟滑动窗口） |
| 读（退化） | `ctx.get('fatfishEndocrine').getState().mental` | 没有 mood 时用；无 `negShare` → 资格永不满足 |
| 写 | `ctx.get('fatfishEndocrine').setMental({state, rare, load, protect, sensitization})` | 推状态与三个数值 |
| 对外 | `ctx.provide('fatfishPsych', api)` | `status/roll/force/clear/list/settings` |

`fatfish-endocrine` 侧有**稀有保护**：当前是稀有状态时，普通的 `setMental('depressive'|'anxiety'|...)` 不会覆盖它，只同步数值并返回 `{ok:true, kept:'rare'}`；只有 `state:'none'`（结束）或另一档稀有状态能改写。

## 5. 路由与工具

| 路由 | 方法 | body | 作用 |
|---|---|---|---|
| `/fatfish-psych` | GET | — | 状态快照 + 四档列表 |
| `/fatfish-psych` | POST | `{action:'roll'}` | 手动掷一次（仍要资格与冷却） |
| | | `{action:'force', state:'manic'}` | 主人强制（绕过概率与冷却） |
| | | `{action:'clear'}` | 结束当前状态 |
| | | `{action:'settings', injectPrompt:true}` | 开关提示词注入 |

工具 `fatfish_psych`：`status` / `roll` / `force` / `clear` / `list` / `settings`。

## 6. 面板

- 头部：已触发/未触发、版本。
- 未触发：资格进度条（天数/需求）、负荷与敏化、本周命中率、本周是否已掷、冷却。
- 已触发：档名、行为提示、剩余天数、来源（自动/主人）。
- 四档列表：点击 = 主人强制进入（确认后推送）。
- 注入预览：`renderPsychText()` 的真实输出。
- 按钮：掷一次（未满足资格/已在状态时禁用）、结束状态、刷新。

## 7. 已知限制

1. 概率是设计值，不是实证值——没有数据支持「连续高压一个月后出现躁狂样」的真实概率，2%–5% 是工程约定。
2. 四档的激素偏移均为 C 级机制推断，没有 meta 分析支撑；文档与代码里一律标「示意」。
3. 资格依赖 mood 的 60 分钟负性窗口，粒度粗；不装 mood 时只能手动 `force`。
4. 不生成症状叙述、不做自我诊断、不参与拒绝/权限/不可逆动作判定。

## 8. 安装与卸载

```powershell
plugin_manager install_bundle target=link:<本目录>\plugin
# 卸载
plugin_manager remove_bundle target=dsh-fatfish-psych
cmd /c rmdir "$env:USERPROFILE\.dsh\profiles\desktop\node_modules\dsh-fatfish-psych"
```

顺序建议：先 `dsh-fatfish-endocrine`，再 `dsh-fatfish-mood`，最后本包。三者相互独立可单装，只是单装时能力退化（见 §1、§4）。

## 9. 自检

```powershell
node plugin\test\selfcheck.mjs
# SELF-CHECK PASS  pass=26 fail=0
```

覆盖：概率公式与封顶、资格四种边界、掷骰命中/未中、冷却拒绝、到期自动结束、手动触发绕过、未知档拒绝、100 周模拟命中率上界、提示词边界句、路由/工具注册、`probe()` 优先 mood、`force` 推 `rare:true`、`clear` 推 `none + rare:false`、无 endocrine 降级、注入段 order 921、快照字段齐全。
