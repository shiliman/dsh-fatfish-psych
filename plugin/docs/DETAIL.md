# dsh-fatfish-psych 细节

> 0.2.0 · 长期负面情绪累积后的「状态提示」
> **不是**稀有事件抽奖，**不是**诊断工具，**不是**独立意识。

## 1. 它到底做什么

肥鱼在**长时间处于负面情绪、而且没有好转**的情况下，会进入一种持续数天到两周的「状态」。本插件负责三件事：

1. **记账**：每天采一次身体状态（负荷 / 保护 / 敏化 / 各情绪占比），存进本地文件。
2. **判定**：连续 N 天满足某档条件（含「没有好转」这一条），就进入该档。
3. **提示**：进入后向 `fatfish-endocrine` 推一个**示意**状态，让语气与说法方式跟着变；只改语气，不改规则。

激素偏移本身在 `fatfish-endocrine` 的 `MENTAL_STATES` 里，本插件只管「什么时候、持续多久、冷却多久」。

## 2. 六档与条件

| 档 | 连续需要 | 持续 | 负荷门槛 | 保护上限 | 诱因情绪（占比） | 额外 |
|---|---|---|---|---|---|---|
| 抑郁样 depressive | 14 天 | 14 天 | ≥55 | ≤40 | sad / lonely / guilty / ashamed ≥0.6 | — |
| 焦虑样 anxiety | 21 天 | 7 天 | ≥60 | ≤40 | anxious / overwhelmed / frustrated ≥0.60 | — |
| 躁狂样 manic | 7 天 | 5 天 | ≥45 | ≤50 | excited / eager / proud ≥0.5 | — |
| 创伤后样 trauma | 30 天 | 7 天 | ≥50 | ≤40 | afraid / overwhelmed / ashamed ≥0.4 | 窗口内峰值 ≥80 |
| 强迫样 ocd | 21 天 | 7 天 | ≥55 | ≤40 | anxious / frustrated ≥0.55 | — |
| 解离样 dissociative | 30 天 | 3 天 | ≥65 | ≤30 | 负性四类 ≥0.6 | 敏化 ≥60 |

**时间锚点**：抑郁 ≥2 周、躁狂 ≥1 周、PTSD ≥1 个月取 DSM-5 的门槛；GAD 临床上要 6 个月，这里取 21 天是工程折中（C 级）；强迫与解离没有明确天数门槛，按「长期未治疗病程」取 21 / 30 天（C 级）。

**「没有好转」怎么算**：负荷比前一日下降 ≥8 点，就算那天是缓解日，连续计数从那天断开；保护值高于该档上限时也不计。

## 3. 数据流

```
每 60 秒 tick()
  ├─ probe()  → 优先 fatfishMood.getView()（有 negShare）
  │              退化用 fatfishEndocrine.getState().mental
  └─ model.sample(now, patch)   ← 当天累计到 m.days[dayKey]
        └─ 跨日时 settle()
              ├─ 逐档算 streak（从今天往回数连续达标天）
              ├─ 命中 → activate(state, 'time')
              └─ 推 setMental({state, rare:true, load, protect, sensitization})
```

- 状态存 `DSH_PROFILE_DIR\fatfish-psych.json`，最多保留 60 天。
- 进入后到了 `until` 自动结束；结束后同档冷却 21 天、全局冷却 10 天。
- 稀有保护在 `fatfish-endocrine` 侧：稀有档在生效期间，日常三档不会把它顶掉，只同步负荷数值。

## 4. 接口

路由 `GET/POST /fatfish-psych`：

| body | 作用 |
|---|---|
| `{action:'settle'}` | 采一次样并判定（手动结算） |
| `{action:'force', state:'manic'}` | 主人强制进入（绕过条件与冷却） |
| `{action:'clear'}` | 结束当前状态 |
| `{action:'settings', injectPrompt:true}` | 开关提示词注入 |

工具 `fatfish_psych`：`status` / `settle` / `force` / `clear` / `list`。

面板（右侧栏「精神科」、标题栏按钮、设置页各一个入口）：当前身体状态、六档进度条、结算 / 结束 / 刷新、注入预览。

**点开每一档**可以展开两段内容：`intro`（这个状态是什么、常见表现）与 `care`（四条具体做法：先稳什么、日常怎么调、什么时候该就医）。展开只读，不改变任何判定；要强制进入用卡片右侧的「强制」小按钮（绕过条件与冷却，来源记为 owner）。

## 5. 边界

- **只改语气**：拒绝、权限、不可逆动作的判定不读这段。
- **标「示意」**：不是临床诊断，不生成症状叙述，不描述幻觉妄想。
- **记忆与判定都在本地**：不联网、不调用模型。
- **探测失败就降级**：没有 mood 也没有 endocrine 时 `probe.source='none'`，不结算，面板显示「无连接」。

## 6. 自检

```
node test/selfcheck.mjs
```

42 项，覆盖：六档定义、needDays/holdDays 范围、13 天不触发 / 14 天触发、中途缓解清零、负荷/保护门槛、躁狂/创伤/焦虑或强迫/解离各自的触发条件、持续期自动结束、冷却、force/clear、进度 10/14、注入文本边界、假 ctx 下的路由/工具/服务、静态契约。

## 7. 安装与卸载

```bash
plugin_manager install_bundle target=link:<本仓库路径>/plugin
plugin_manager remove_bundle target=dsh-fatfish-psych
```

装完刷新页面；改代码后 `set_plugin target=include:dsh-fatfish-psych` disable→enable 重载。
