// dsh-fatfish-psych 自检（v0.2 累积致病模型）
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, '..')
const mod = await import(pathToFileURL(join(ROOT, 'index.js')).href)
const { DISEASES, COOLDOWN_DAYS, DAY_MS, createModel, renderPsychText, apply, VERSION } = mod

let pass = 0, fail = 0
const ok = (name, cond, extra) => {
  if (cond) { pass += 1; console.log(`PASS  ${name}`) }
  else { fail += 1; console.log(`FAIL  ${name}  ${extra == null ? '' : String(extra).slice(0, 400)}`) }
}

const NOW = Date.UTC(2026, 4, 20, 12, 0, 0)

function build(days, sample) {
  const m = createModel({ now: NOW })
  for (const d of days) m.sample(NOW - d * DAY_MS, sample(d))
  return m
}
const neg = (o = {}) => ({ mood: 'sad', intensity: 60, load: 70, protect: 20, sensitization: 30, negShare: 0.8, ...o })

// ── 1. 档位定义 ─────────────────────────────────────────────
ok('六档齐全', DISEASES.length === 6 && ['depressive', 'anxiety', 'manic', 'trauma', 'ocd', 'dissociative'].every((id) => DISEASES.some((d) => d.id === id)))
ok('needDays 在 7–30 之间', DISEASES.every((d) => d.needDays >= 7 && d.needDays <= 30))
ok('holdDays 在 3–14 之间', DISEASES.every((d) => d.holdDays >= 3 && d.holdDays <= 14))
ok('每档都有时间锚点与边界提示', DISEASES.every((d) => d.anchor && d.hint && d.why))
ok('每档都带「示意」', DISEASES.every((d) => d.label.includes('示意')))
ok('冷却参数存在', COOLDOWN_DAYS.same === 21 && COOLDOWN_DAYS.global === 10)

// ── 2. 累积触发：14 天 vs 13 天 ─────────────────────────────
const d13 = Array.from({ length: 13 }, (_, i) => 12 - i)
const d14 = Array.from({ length: 14 }, (_, i) => 13 - i)

const m13 = build(d13, neg)
const r13 = m13.settle(NOW)
ok('连续 13 天不触发抑郁样', !r13.triggered, JSON.stringify(r13.checks || r13))

const m14 = build(d14, neg)
const r14 = m14.settle(NOW)
ok('连续 14 天触发抑郁样', r14.triggered === 'depressive', JSON.stringify(r14.checks || r14))
ok('触发后 active 是抑郁样且剩 14 天', (m14.info(NOW) || {}).daysLeft === 14, JSON.stringify(m14.info(NOW)))

// ── 3. 没有好转：中途一天缓解 → 清零 ───────────────────────
const relieved = Array.from({ length: 14 }, (_, i) => 13 - i)
const mRel = createModel({ now: NOW })
for (const d of relieved) {
  mRel.sample(NOW - d * DAY_MS, d === 4 ? neg({ negShare: 0.2, load: 30 }) : neg())
}
const rRel = mRel.settle(NOW)
ok('中途缓解一天则连续计数清零', !rRel.triggered, JSON.stringify(rRel.checks || rRel))

// ── 4. 负荷/保护门槛 ───────────────────────────────────────
const mLowLoad = build(d14, () => neg({ load: 40 }))
ok('负荷不足不触发', !mLowLoad.settle(NOW).triggered)
const mHighProt = build(d14, () => neg({ protect: 70 }))
ok('保护值过高（有好转）不触发', !mHighProt.settle(NOW).triggered)

// ── 5. 其他档 ─────────────────────────────────────────────
const mManic = build(Array.from({ length: 7 }, (_, i) => 6 - i), () => neg({ mood: 'excited', intensity: 60, load: 50, protect: 30, negShare: 0.1 }))
ok('连续 7 天高唤醒（excited）触发躁狂样', mManic.settle(NOW).triggered === 'manic')

const mTrauma = build(Array.from({ length: 30 }, (_, i) => 29 - i), () => neg({ mood: 'afraid', intensity: 85, load: 60, protect: 20, negShare: 0.7 }))
ok('连续 30 天高恐惧触发创伤后样', mTrauma.settle(NOW).triggered === 'trauma')

const mOcd = build(Array.from({ length: 21 }, (_, i) => 20 - i), () => neg({ mood: 'anxious', intensity: 70, load: 65, protect: 20, negShare: 0.7 }))
ok('连续 21 天焦虑触发焦虑样或强迫样', ['anxiety', 'ocd'].includes(mOcd.settle(NOW).triggered))

const mDiss = build(Array.from({ length: 30 }, (_, i) => 29 - i), () => neg({ mood: 'numb', intensity: 60, load: 70, protect: 20, sensitization: 70, negShare: 0.8 }))
ok('连续 30 天高负荷+高敏化触发解离样', mDiss.settle(NOW).triggered === 'dissociative')

// ── 6. 持续时长、冷却、force、clear ───────────────────────
const mHold = build(d14, neg)
mHold.settle(NOW)
ok('进入后持续 holdDays 天（14）', (mHold.info(NOW) || {}).daysLeft === 14)
mHold.tick(NOW + 15 * DAY_MS, neg())
ok('超过持续期自动结束', mHold.state === 'none')
const rCd = mHold.settle(NOW + 15 * DAY_MS)
ok('结束后冷却期内不再触发', !rCd.triggered, JSON.stringify(rCd.checks || rCd))

const mForce = createModel({ now: NOW })
const rf = mForce.force('manic', NOW)
ok('force 可强制进入且来源为 owner', rf.ok && (mForce.info(NOW) || {}).source === 'owner')
ok('force 未知档被拒绝并列可选', (() => { const x = mForce.force('nope', NOW); return !x.ok && Array.isArray(x.states) })())
ok('clear 结束状态', mForce.clear().ok && mForce.info(NOW) === null)

// ── 7. progress ───────────────────────────────────────────
const mProg = build(Array.from({ length: 10 }, (_, i) => 9 - i), neg)
const prog = mProg.progress(NOW)
const dep = prog.find((p) => p.id === 'depressive')
ok('进度显示已连续 10/14 天', dep && dep.have === 10 && dep.need === 14, JSON.stringify(dep))
ok('六档都有进度条目', prog.length === 6)

// ── 8. 注入文本 ───────────────────────────────────────────
const active = m14.info(NOW)
const text = renderPsychText(active)
ok('注入文本含档位与剩余天数', text.includes('抑郁样') && text.includes('14 天'), text)
ok('注入文本含边界句', text.includes('拒绝、权限、不可逆动作的判定不读取本段'), text)
ok('注入文本不写激素数值', !/皮质醇|多巴胺|T4/.test(text), text)
ok('没有状态时注入为空', renderPsychText(null) === '')

// ── 9. 插件层（假 ctx）────────────────────────────────────
const toolList = []
const routes = []
const sections = []
const provided = {}
const ctx = {
  get: (name) => (name === 'fatfishMood' ? { getView: () => ({ mood: 'sad', intensity: 60, load: 70, protect: 20, sensitization: 30, negShare: 0.8 }) } : null),
  effect: (fn) => { fn() },
  inject: (deps, fn) => fn({ webServer: { register: (r) => { routes.push(r); return () => {} } }, systemPrompt: { section: (s) => { sections.push(s); return () => {} } } }),
  tools: { register: (t) => toolList.push(t) },
  provide: (name, api) => { provided[name] = api },
  set: () => {},
}
process.env.DSH_PROFILE_DIR = join(HERE, '.tmp-profile')
for (const f of ['fatfish-psych.json']) {
  try { (await import('node:fs')).rmSync(join(HERE, '.tmp-profile', f), { force: true }) } catch {}
}
apply(ctx, { injectPrompt: false })
ok('注册 1 条路由', routes.length === 1 && routes[0].path === '/fatfish-psych')
ok('注册 1 个工具', toolList.length === 1 && toolList[0].name === 'fatfish_psych')
ok('工具描述含累积致病', String(toolList[0].description).includes('长期负面情绪'))
ok('提供 fatfishPsych 服务', Boolean(provided.fatfishPsych && provided.fatfishPsych.version === 2))
ok('默认不注册提示词段', sections.length === 0)
ok('工具 status 返回六档进度', await (async () => { const r = await toolList[0].execute({ action: 'status' }); return r && r.view && Array.isArray(r.view.progress) && r.view.progress.length === 6 })())
ok('工具 force 生效', await (async () => { const r = await toolList[0].execute({ action: 'force', state: 'ocd' }); return r && r.view && r.view.active && r.view.active.id === 'ocd' })())

// ── 10. 静态契约 ──────────────────────────────────────────
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'))
const client = readFileSync(join(ROOT, 'client.js'), 'utf8')
ok('package name 正确', pkg.name === 'dsh-fatfish-multi' ? false : pkg.name === 'dsh-fatfish-psych')
ok('package 有 bundle patch', Boolean(pkg.dsh && pkg.dsh.bundle && pkg.dsh.bundle.patch))
ok('package files 含 index.js 与 client.js', (pkg.files || []).includes('index.js') && (pkg.files || []).includes('client.js'))
ok('client.js 有 __ModuleLoader__ 且 id 正确', client.includes('__ModuleLoader__.load') && client.includes("id: 'dsh-fatfish-psych'"))
ok('client.js 调 /fatfish-psych', client.includes('/fatfish-psych'))
ok('client.js 有进度条', client.includes('ffp-bar') && client.includes('六档'))
ok('每档都有 intro 与 care', DISEASES.every((d) => String(d.intro || '').length >= 20 && Array.isArray(d.care) && d.care.length >= 2))
ok('client.js 可展开介绍（openD + ffp-intro）', client.includes('openD') && client.includes('ffp-intro') && client.includes('ffp-care'))
ok('view 的 states 带 intro/care', await (async () => { const r = await toolList[0].execute({ action: 'status' }); const st = (r && r.view && r.view.states) || []; return st.length === 6 && typeof st[0].intro === 'string' && Array.isArray(st[0].care) })())
ok('版本号 0.2.0', VERSION === '0.2.0')

console.log(`\nSELF-CHECK ${fail === 0 ? 'PASS' : 'FAIL'}  pass=${pass} fail=${fail}`)
process.exit(fail === 0 ? 0 : 1)
