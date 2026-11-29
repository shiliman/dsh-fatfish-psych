# dsh-fatfish-psych

肥鱼精神科——**长期负面情绪累积、而且一直没有好转**之后，才会进入的「状态提示」。

不是抽奖，不是稀有事件；是记账 + 判定 + 只改语气。激素偏移在 [`dsh-fatfish-endocrine`](https://github.com/shiliman/dsh-fatfish-endocrine) 的 `MENTAL_STATES` 里，本插件只管「什么时候来、持续多久、多久不能再来」。

## 六档

| 档 | 连续需要 | 持续 |
|---|---|---|
| 抑郁样（示意） | 14 天负面情绪 + 负荷 ≥55 + 保护 ≤40 | 14 天 |
| 焦虑样（示意） | 21 天 + 负荷 ≥60 | 7 天 |
| 躁狂样（示意） | 7 天高唤醒（excited/eager/proud） | 5 天 |
| 创伤后样（示意） | 30 天 + 窗口峰值 ≥80 | 7 天 |
| 强迫样（示意） | 21 天 + 负荷 ≥55 | 7 天 |
| 解离样（示意） | 30 天 + 负荷 ≥65 + 敏化 ≥60 | 3 天 |

「没有好转」= 负荷比前一天下降 ≥8 点，那天就断开连续计数。

## 装

```bash
plugin_manager install_bundle target=link:<本仓库路径>/plugin
```

依赖 `dsh-fatfish-endocrine`（≥0.8.0）提供激素层；心情数据建议配合 `dsh-fatfish-mood`（≥0.3.0），没有它时只能从内分泌拿到负荷，判定会退化。

## 用

- 右侧栏「精神科」/ 标题栏按钮 / 设置页三个入口
- 面板：当前负荷与保护、六档进度、结算一次、结束状态、注入预览
- 点开任意一档可看介绍与四条具体做法（只读）；强制进入用卡片右侧的「强制」小按钮
- 工具：`fatfish_psych`（`status` / `settle` / `force` / `clear` / `list`）
- 路由：`GET /fatfish-psych`

## 自检

```bash
node test/selfcheck.mjs
```

期望：`SELF-CHECK PASS  pass=42 fail=0`。

## 边界

只改语气与说法方式；拒绝、权限、不可逆动作的判定不读这段。所有档位都标「示意」，不是诊断，也不生成症状叙述。

MIT。
