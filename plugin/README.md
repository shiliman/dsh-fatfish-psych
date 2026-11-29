# dsh-fatfish-psych · 肥鱼精神科

给肥鱼加一层**稀有精神状态**：躁狂样 / 创伤后样 / 强迫样 / 解离样。触发条件刻意做得很苛刻——平时基本碰不到，碰到了也只改语气。

它是 `dsh-fatfish-mood`（心情）和 `dsh-fatfish-endocrine`（激素）的扩展包（DLC），不重做那两层。

## 它做什么

| 层 | 插件 | 管什么 |
|---|---|---|
| 心情 | `dsh-fatfish-mood` | 18 种心情、强度、累积负荷、常见三档状态 |
| 身体 | `dsh-fatfish-endocrine` | 15 条激素、腺体、病、周期；把状态折算成激素偏移 |
| **稀有状态** | `dsh-fatfish-psych`（本包） | **什么时候**进入某种稀有精神状态、持续多久、多久不能再来 |

激素偏移本身写在 endocrine 的 `MENTAL_STATES` 里；本包只负责触发逻辑。这样三块各管一段，改概率不会碰激素，改激素不会碰概率。

## 触发有多低

| 条件 | 值 |
|---|---|
| 资格：最近 7 天里负性占比 ≥0.7 的天数 | ≥5 天 |
| 当前负荷 | ≥75 |
| 当前敏化 | ≥80 |
| 掷骰频率 | **每周最多一次** |
| 命中率 | 2% 起，每连续满足一周 +0.5%，封顶 5% |
| 冷却：同一档 / 全局 | 21 天 / 10 天 |

意思是：连续一个月（4 次掷骰）大概只有 8%–18% 的机会看到一次；真触发后至少 10 天内不会再有任何一档，同一档 21 天内不会重来。四档里选中哪一档是随机的（排除冷却中的档）。

## 四档

| 档 | 持续 | 激素偏移（在 endocrine 里） | 行为提示 | 证据 |
|---|---|---|---|---|
| 躁狂样 | 5 天 | 多巴胺 +10、肾上腺素 +6、皮质醇 −4 | 语速快、话题跳、少铺垫 | C 级机制推断 |
| 创伤后样 | 7 天 | CRH +6、皮质醇 −6、肾上腺素 +5 | 先给确定信息、不追问细节 | B/C 混合 |
| 强迫样 | 7 天 | 皮质醇 +4、CRH +3 | 可重复确认一次关键信息 | C 级 |
| 解离样 | 3 天 | 多巴胺 −4、皮质醇 +2 | 句子短、有距离感 | C 级 |

全部标「示意」，不是诊断。状态期间 endocrine 的注入段不会写激素数值（只有三档定性）。

## 怎么用

- **面板**：右侧栏「肥鱼精神科」，或标题栏「精神科」按钮，或 设置 → 肥鱼精神科
- **工具**：`fatfish_psych`，action = `status` / `roll` / `force` / `clear` / `list` / `settings`
- **路由**：`GET/POST http://127.0.0.1:<GUI 端口>/fatfish-psych`

`force` 是主人手动触发，绕过概率与冷却（仍在记录里标 `owner`），方便测试时看效果。`roll` 是手动掷一次，仍要满足资格与冷却，用来观察真实概率。

## 安装

```powershell
# 需要先装 fatfish-endocrine（改激素）和 fatfish-mood（提供负荷/敏化/负性占比）
# 把 <本仓库路径>\plugin 换成你 clone 下来的实际位置
plugin_manager install_bundle target=link:<本仓库路径>\plugin
```

宿主工具立即可用；右侧栏面板刷新页面后出现。没有装 endocrine 时不会报错，只是状态不会变成激素，只写提示词。

## 卸载

```powershell
plugin_manager remove_bundle target=dsh-fatfish-psych
# remove_bundle 之后 node_modules 里可能残留一个链接，手动删：
cmd /c rmdir "$env:USERPROFILE\.dsh\profiles\desktop\node_modules\dsh-fatfish-psych"
```

## 自检

```powershell
node plugin\test\selfcheck.mjs
# 期望：SELF-CHECK PASS  pass=26 fail=0
```

自检覆盖：概率公式与封顶、资格四种边界、掷骰命中/未中、冷却、到期自动结束、手动触发、100 周模拟命中率上界、提示词边界句、路由与工具注册、无依赖降级、注入开关。

## 文件

```
plugin/
  index.js            状态机 + 概率 + 路由 + 工具 + 提示词段
  client.js           右侧栏面板 / 标题栏按钮 / 设置页
  cordis.patch.yml    bundle 补丁
  locale/zh.json, en.json
  icon.svg
  test/selfcheck.mjs  26 项断言
preview/
  template.html + build.mjs   静态预览（从 client.js 抽 CSS）
  panel.png / panel-active.png
docs/DETAIL.md
```

## 已知限制

1. 概率是**设计的**，不是学来的：没有任何数据能告诉你「连续一个月高压后出现躁狂样」的真实概率，2%–5% 是为了满足「足够低」而定的工程值。
2. 四档的激素偏移是机制推断，不像抑郁/焦虑那样有 meta 分析支撑；写进文档时一律标 C。
3. 负性占比来自 `dsh-fatfish-mood` 的 60 分钟滑动窗口，粒度粗；没装 mood 时资格永远不满足（只能手动 force）。
4. 状态只改语气：不生成症状描述、不做自我诊断、不参与拒绝/权限/不可逆动作的判定。
