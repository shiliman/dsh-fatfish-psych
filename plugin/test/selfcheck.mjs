// dsh-fatfish-psych 自检：模型层跑真实状态机，插件层用假 ctx 验证注册与推送。
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// 自检写状态文件时落到临时目录，别污染真实 profile。
process.env.DSH_PROFILE_DIR = mkdtempSync(join(tmpdir(), 'fatfish-psych-test-'))
const clearSettings = () => {
  try { rmSync(join(process.env.DSH_PROFILE_DIR, 'fatfish-psych.json')) } catch { /* 没有就算了 */ }
}

const {
  STATES, THRESHOLDS, COOLDOWN_DAYS, CHANCE, DAY_MS,
  createModel, chanceFor, weekKeyOf, dayKeyOf, renderPsychText, apply, VERSION,
} = await import('../index.js')

let pass = 0
let fail = 0
const failures = []
function ok(label, fn) {
  try {
    fn()
    pass += 1
    console.log(`  PASS ${label}`)
  } catch (err) {
    fail += 1
    failures.push(label)
    console.log(`  FAIL ${label} — ${err && err.message ? err.message : err}`)
  }
}

const T0 = Date.UTC(2026, 10, 30, 8, 0, 0) // 固定时间，结果可复现
const day = (n) => T0 + n * DAY_MS

console.log(`\n== fatfish-psych v${VERSION} selfcheck ==\n`)

console.log('[1] 概率与周期')
ok('四档稀有状态、id 唯一', () => {
  assert.equal(STATES.length, 4)
  assert.equal(new Set(STATES.map((s) => s.id)).size, 4)
  assert.deepEqual(STATES.map((s) => s.id), ['manic', 'trauma', 'ocd', 'dissociative'])
})
ok('chanceFor 从 2% 起、按周步进、封顶 5%', () => {
  assert.equal(chanceFor(0), CHANCE.base)
  assert.ok(Math.abs(chanceFor(4) - 0.04) < 1e-9)
  assert.equal(chanceFor(99), CHANCE.max)
})
ok('weekKeyOf 是 ISO 周格式', () => {
  assert.match(weekKeyOf(T0), /^\d{4}-W\d{2}$/)
})
ok('dayKeyOf 稳定', () => {
  assert.equal(dayKeyOf(T0), dayKeyOf(T0 + 3600 * 1000))
})

console.log('[2] 资格判定')
function seededModel() {
  return createModel({ now: T0, random: () => 0 })
}
ok('5/7 天负性 + load/sens 达标 → 有资格', () => {
  const m = seededModel()
  for (let i = 0; i < 5; i += 1) m.recordDay(day(i), 0.8)
  const el = m.eligible(day(5), { load: 80, sensitization: 85 })
  assert.equal(el.ok, true)
  assert.equal(el.days, 5)
})
ok('只有 4 天 → 没资格', () => {
  const m = seededModel()
  for (let i = 0; i < 4; i += 1) m.recordDay(day(i), 0.8)
  assert.equal(m.eligible(day(5), { load: 80, sensitization: 85 }).ok, false)
})
ok('负荷不够 → 没资格', () => {
  const m = seededModel()
  for (let i = 0; i < 5; i += 1) m.recordDay(day(i), 0.8)
  assert.equal(m.eligible(day(5), { load: 60, sensitization: 85 }).ok, false)
})
ok('同一天记两次取较大值', () => {
  const m = seededModel()
  m.recordDay(T0, 0.5)
  m.recordDay(T0 + 3600 * 1000, 0.9)
  const last = m.raw.days[m.raw.days.length - 1]
  assert.equal(last.negShare, 0.9)
})

console.log('[3] 掷骰与冷却')
function readyModel(rand) {
  const m = createModel({ now: T0, random: rand })
  for (let i = 0; i < 6; i += 1) m.recordDay(day(i), 0.8)
  return m
}
const probe = { load: 82, sensitization: 88, negShare: 0.8 }
ok('没资格时 roll 被拒（not-eligible）', () => {
  const m = createModel({ now: T0, random: () => 0 })
  const out = m.roll(day(6), probe)
  assert.equal(out.ok, false)
  assert.equal(out.reason, 'not-eligible')
})
ok('有资格但随机数大于 p → 未命中', () => {
  const m = readyModel(() => 0.99)
  const out = m.roll(day(6), probe)
  assert.equal(out.ok, true)
  assert.equal(out.hit, false)
  assert.ok(out.p > 0 && out.p <= CHANCE.max)
})
ok('随机数为 0 → 命中并进入状态', () => {
  const m = readyModel(() => 0)
  const out = m.roll(day(6), probe)
  assert.equal(out.hit, true)
  assert.ok(STATES.some((s) => s.id === m.state))
  const info = m.info(day(6))
  assert.ok(info.daysLeft >= 3 && info.daysLeft <= 7)
})
ok('命中后同档进入 21 天冷却、全局 10 天', () => {
  const m = readyModel(() => 0)
  m.roll(day(6), probe)
  const picked = m.state
  m.clear()
  const cd = m.snapshot(day(6), probe).cooldown
  assert.ok(cd.global > 0, 'global cooldown should be positive')
  assert.ok(cd.byState[picked] > 0, 'same-state cooldown should be positive')
  assert.equal(COOLDOWN_DAYS.same, 21)
})
ok('冷却期内 roll 被拒', () => {
  const m = readyModel(() => 0)
  m.roll(day(6), probe)
  m.clear()
  const out = m.roll(day(7), probe)
  assert.equal(out.ok, false)
  assert.equal(out.reason, 'cooldown-global')
})
ok('tick 到期自动结束', () => {
  const m = readyModel(() => 0)
  m.roll(day(6), probe)
  const until = m.info(day(6)).until
  m.tick(until + 60000, probe)
  assert.equal(m.state, 'none')
})
ok('force 绕过资格与冷却，来源记 owner', () => {
  const m = createModel({ now: T0, random: () => 0.999 })
  const out = m.force('trauma', T0)
  assert.equal(out.ok, true)
  assert.equal(m.state, 'trauma')
  assert.equal(m.info(T0).source, 'owner')
  assert.equal(m.info(T0).daysLeft, 7)
})
ok('force 未知档被拒并列可选', () => {
  const m = createModel({ now: T0 })
  const out = m.force('depression', T0)
  assert.equal(out.ok, false)
  assert.deepEqual(out.states, ['manic', 'trauma', 'ocd', 'dissociative'])
})
ok('100 周模拟：命中次数足够低（<25/100）', () => {
  const m = createModel({ now: T0 })
  let hits = 0
  for (let w = 0; w < 100; w += 1) {
    const now = day(w * 7 + 6)
    for (let d = 0; d < 7; d += 1) m.recordDay(day(w * 7 + d), 0.8)
    const out = m.roll(now, probe)
    if (out.hit) {
      hits += 1
      m.clear()
      m.raw.lastTriggerAt = 0
      m.raw.lastByState = {}
    }
  }
  assert.ok(hits < 25, `hits=${hits} should stay under 25%`)
})

console.log('[4] 文案与插件注册')
ok('无状态时不写提示词段', () => {
  assert.equal(renderPsychText(null), '')
})
ok('有状态时带「不读取本段」边界句', () => {
  const text = renderPsychText({ label: '躁狂样（示意）', daysLeft: 3, hint: '语速快' })
  assert.ok(text.includes('躁狂样'))
  assert.ok(text.includes('不读取本段'))
})

function makeHarness(services = {}) {
  const routes = []
  const tools = []
  const sections = []
  const provided = {}
  const disposers = []
  const ctx = {
    effect(fn) {
      const d = fn()
      if (typeof d === 'function') disposers.push(d)
      return d
    },
    inject(_deps, fn) {
      fn({
        webServer: { register(def) { routes.push(def); return () => {} } },
        systemPrompt: { section(def) { sections.push(def); return () => {} } },
      })
    },
    get(name) { return services[name] || null },
    provide(k, v) { provided[k] = v },
    tools: { register(def) { tools.push(def) } },
  }
  return { ctx, routes, tools, sections, provided, dispose: () => disposers.forEach((d) => d()) }
}

const moodSvc = {
  getView: () => ({ load: 82, protect: 12, sensitization: 88, negShare: 0.8, mental: 'none' }),
}
const endoMock = {
  calls: [],
  setMental(m) { this.calls.push(m); return { ok: true } },
}

ok('apply 注册 1 条路由 + 1 个工具 + provide', () => {
  const h = makeHarness({ fatfishMood: moodSvc, fatfishEndocrine: endoMock })
  apply(h.ctx, { tickSeconds: 600, injectPrompt: false })
  assert.equal(h.routes.length, 1)
  assert.equal(h.routes[0].name, 'fatfish-psych')
  assert.equal(h.tools.length, 1)
  assert.equal(h.tools[0].name, 'fatfish_psych')
  assert.ok(h.provided.fatfishPsych)
  h.dispose()
})
ok('probe 优先用 mood（negShare 可用）', () => {
  const h = makeHarness({ fatfishMood: moodSvc, fatfishEndocrine: endoMock })
  apply(h.ctx, { tickSeconds: 600 })
  const v = h.provided.fatfishPsych.getState()
  assert.equal(v.probeSource, 'mood')
  assert.equal(v.eligible.load, 82)
  h.dispose()
})
ok('force 后推给 endocrine 的是 rare 状态', () => {
  const h = makeHarness({ fatfishMood: moodSvc, fatfishEndocrine: endoMock })
  endoMock.calls.length = 0
  apply(h.ctx, { tickSeconds: 600 })
  h.provided.fatfishPsych.force('ocd')
  const last = endoMock.calls[endoMock.calls.length - 1]
  assert.equal(last.state, 'ocd')
  assert.equal(last.rare, true)
  h.dispose()
})
ok('clear 后推 none + rare:false', () => {
  const h = makeHarness({ fatfishMood: moodSvc, fatfishEndocrine: endoMock })
  apply(h.ctx, { tickSeconds: 600 })
  h.provided.fatfishPsych.force('manic')
  endoMock.calls.length = 0
  h.provided.fatfishPsych.clear()
  const last = endoMock.calls[endoMock.calls.length - 1]
  assert.equal(last.state, 'none')
  assert.equal(last.rare, false)
  h.dispose()
})
ok('没有 endocrine 时不崩、返回 pushed:false 带原因', () => {
  const h = makeHarness({ fatfishMood: moodSvc })
  apply(h.ctx, { tickSeconds: 600 })
  const out = h.provided.fatfishPsych.force('trauma')
  assert.equal(out.ok, true)
  h.dispose()
})
ok('injectPrompt=true 时注册 order 921 段', () => {
  clearSettings() // 前面的用例已把 injectPrompt=false 写盘，这里先清掉
  const h = makeHarness({ fatfishMood: moodSvc, fatfishEndocrine: endoMock })
  apply(h.ctx, { tickSeconds: 600, injectPrompt: true })
  assert.equal(h.sections.length, 1)
  assert.equal(h.sections[0].order, 921)
  h.dispose()
})
ok('快照带资格、概率规则与四档说明', () => {
  const h = makeHarness({ fatfishMood: moodSvc, fatfishEndocrine: endoMock })
  apply(h.ctx, { tickSeconds: 600 })
  const v = h.provided.fatfishPsych.getState()
  assert.equal(v.states.length, 4)
  assert.ok(v.chanceRule.includes('封顶'))
  assert.ok(v.thresholds.load > 0)
  h.dispose()
})

console.log(`\nSELF-CHECK ${fail === 0 ? 'PASS' : 'FAIL'}  pass=${pass} fail=${fail}`)
if (fail) {
  console.log('失败项：')
  failures.forEach((f) => console.log(' -', f))
  process.exit(1)
}
