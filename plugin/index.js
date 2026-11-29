// dsh-fatfish-psych —— 肥鱼精神科 DLC
// 职责只有一件事：以极低概率触发「稀有精神状态」，把它推给 fatfish-endocrine 的 mental 层。
// 稀有状态怎么变成激素偏移是 fatfish-endocrine 的事（MENTAL_STATES 里的 manic/trauma/ocd/dissociative）。
// 这里不做诊断、不描述症状，只决定「什么时候进入、持续多久、冷却多久」。

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { homedir } from 'node:os'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROUTE = '/fatfish-psych'
export const VERSION = '0.1.0'

// 四档稀有状态：id 必须与 fatfish-endocrine 的 MENTAL_STATES 对齐。
export const STATES = [
  {
    id: 'manic',
    label: '躁狂样（示意）',
    days: 5,
    hint: '语速快、话题跳、少铺垫，但仍先给结论；不承诺、不冲动下结论。',
    why: '多巴胺与去甲肾上腺素升高、皮质醇偏低的方向；证据多为 C 级机制推断。',
  },
  {
    id: 'trauma',
    label: '创伤后样（示意）',
    days: 7,
    hint: '先给确定的信息，不追问细节；遇到类似触发先停一拍。',
    why: 'HPA 轴反应性改变（皮质醇可偏低）与警觉升高；B/C 混合证据。',
  },
  {
    id: 'ocd',
    label: '强迫样（示意）',
    days: 7,
    hint: '可以重复确认一次关键信息，但不展开仪式化描述。',
    why: '皮质醇轻度升高、CRH 升高；C 级。',
  },
  {
    id: 'dissociative',
    label: '解离样（示意）',
    days: 3,
    hint: '句子短、有距离感，不装作没事，也不追问。',
    why: '多巴胺偏低、皮质醇轻度升高；C 级。',
  },
]

// 资格：连续负面压满一周才够格掷骰子。
export const THRESHOLDS = { load: 75, sensitization: 80, negShare: 0.7, needDays: 5, window: 7 }
// 冷却：同档 21 天、全局 10 天——这是「足够低」的主要来源。
export const COOLDOWN_DAYS = { same: 21, global: 10 }
// 每周一次的骰子：基础 2%，每连续满足一整周 +0.5%，封顶 5%。
export const CHANCE = { base: 0.02, step: 0.005, max: 0.05 }
export const DAY_MS = 86400000

export const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, Number(n) || 0))

export function dayKeyOf(ts) {
  const d = new Date(ts)
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
}

export function weekKeyOf(ts) {
  const d = new Date(ts)
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
  const day = t.getUTCDay() || 7
  t.setUTCDate(t.getUTCDate() + 4 - day)
  const y = t.getUTCFullYear()
  const yearStart = new Date(Date.UTC(y, 0, 1))
  const week = Math.ceil(((t - yearStart) / DAY_MS + 1) / 7)
  return `${y}-W${String(week).padStart(2, '0')}`
}

export function chanceFor(streakWeeks) {
  const w = Math.max(0, Math.floor(Number(streakWeeks) || 0))
  return Math.min(CHANCE.max, CHANCE.base + CHANCE.step * w)
}

export function stateOf(id) {
  return STATES.find((s) => s.id === id) || null
}

// ── 纯状态机（不碰 ctx / 文件，自检直接跑它）────────────────────────────
export function createModel(options = {}) {
  const now0 = options.now == null ? Date.now() : Number(options.now)
  const m = {
    state: options.state && stateOf(options.state) ? options.state : 'none',
    since: Number(options.since) || 0,
    until: Number(options.until) || 0,
    source: options.source || '',
    lastRollAt: Number(options.lastRollAt) || 0,
    lastRollWeek: options.lastRollWeek || '',
    lastRollP: Number(options.lastRollP) || 0,
    lastRollHit: Boolean(options.lastRollHit),
    lastTriggerAt: Number(options.lastTriggerAt) || 0,
    lastByState: options.lastByState && typeof options.lastByState === 'object' ? { ...options.lastByState } : {},
    days: Array.isArray(options.days) ? options.days.slice(-21) : [],
    events: Array.isArray(options.events) ? options.events.slice(-20) : [],
  }
  const rand = typeof options.random === 'function' ? options.random : Math.random

  function recordDay(now, negShare) {
    if (negShare == null || !Number.isFinite(Number(negShare))) return
    const key = dayKeyOf(now)
    const v = clamp(Number(negShare), 0, 1)
    const last = m.days[m.days.length - 1]
    if (last && last.day === key) {
      last.negShare = Math.max(last.negShare, v)
    } else if (!last || last.day !== key) {
      m.days.push({ day: key, negShare: v })
      if (m.days.length > 21) m.days.splice(0, m.days.length - 21)
    }
  }

  function recentDays(now) {
    const keys = new Set()
    for (let i = 0; i < THRESHOLDS.window; i += 1) keys.add(dayKeyOf(now - i * DAY_MS))
    return m.days.filter((d) => keys.has(d.day))
  }

  function eligible(now, probe = {}) {
    const days = recentDays(now)
    const hitDays = days.filter((d) => d.negShare >= THRESHOLDS.negShare).length
    const load = Number(probe.load) || 0
    const sens = Number(probe.sensitization) || 0
    const ok = hitDays >= THRESHOLDS.needDays && load >= THRESHOLDS.load && sens >= THRESHOLDS.sensitization
    return { ok, days: hitDays, needDays: THRESHOLDS.needDays, load, sensitization: sens, window: days.length, negKnown: days.length > 0 }
  }

  // 连续满足资格的整周数（用最近 7 天里达标的连续尾部长度估）。
  function streakWeeks(now) {
    const days = recentDays(now)
    let streak = 0
    for (let i = 0; i < days.length; i += 1) {
      if (days[days.length - 1 - i].negShare >= THRESHOLDS.negShare) streak += 1
      else break
    }
    return Math.floor(streak / 7)
  }

  function cooldownOf(now) {
    const byState = {}
    for (const s of STATES) {
      const at = Number(m.lastByState[s.id]) || 0
      byState[s.id] = at ? Math.max(0, Math.ceil((at + COOLDOWN_DAYS.same * DAY_MS - now) / DAY_MS)) : 0
    }
    const global = m.lastTriggerAt ? Math.max(0, Math.ceil((m.lastTriggerAt + COOLDOWN_DAYS.global * DAY_MS - now) / DAY_MS)) : 0
    return { global, byState }
  }

  function activate(id, now, source) {
    const st = stateOf(id)
    if (!st) return { ok: false, error: `unknown state: ${id}`, states: STATES.map((s) => s.id) }
    m.state = id
    m.since = now
    m.until = now + st.days * DAY_MS
    m.source = source
    if (source !== 'owner') {
      m.lastTriggerAt = now
      m.lastByState[id] = now
    }
    m.events.push({ at: now, id, source, label: st.label })
    if (m.events.length > 20) m.events.splice(0, m.events.length - 20)
    return { ok: true, active: info(now) }
  }

  function end() {
    m.state = 'none'
    m.until = 0
    m.source = ''
  }

  // 每周一次的掷骰：只在「没有状态」「全局冷却过了」「资格满足」时发生。
  function roll(now, probe = {}, opts = {}) {
    const forced = Boolean(opts.forced)
    if (m.state !== 'none') return { ok: false, reason: 'active', active: info(now) }
    const cd = cooldownOf(now)
    if (!forced && cd.global > 0) {
      return { ok: false, reason: 'cooldown-global', cooldown: cd }
    }
    const el = eligible(now, probe)
    if (!forced && !el.ok) {
      return { ok: false, reason: 'not-eligible', eligible: el, cooldown: cd }
    }
    const weeks = streakWeeks(now)
    const p = forced ? 1 : chanceFor(weeks)
    m.lastRollAt = now
    m.lastRollWeek = weekKeyOf(now)
    m.lastRollP = p
    const hit = forced || rand() < p
    m.lastRollHit = hit
    if (!hit) return { ok: true, hit: false, p, eligible: el }
    const pool = STATES.filter((s) => forced || !(cd.byState[s.id] > 0))
    if (!pool.length) return { ok: true, hit: false, p, reason: 'all-in-cooldown', cooldown: cd }
    const pick = pool[Math.floor(rand() * pool.length) % pool.length]
    const out = activate(pick.id, now, forced ? 'owner' : 'auto')
    return { ok: true, hit: true, p, ...out, picked: pick.id }
  }

  function tick(now, probe = {}) {
    const before = m.state
    if (m.state !== 'none' && now >= m.until) end()
    recordDay(now, probe.negShare)
    if (m.state === 'none' && weekKeyOf(now) !== m.lastRollWeek) {
      roll(now, probe)
    }
    return { changed: before !== m.state, state: m.state }
  }

  function info(now = Date.now()) {
    if (m.state === 'none') return null
    const st = stateOf(m.state)
    return {
      id: m.state,
      label: st ? st.label : m.state,
      hint: st ? st.hint : '',
      source: m.source,
      since: m.since,
      until: m.until,
      daysLeft: Math.max(0, Math.ceil((m.until - now) / DAY_MS)),
      hoursLeft: Math.max(0, Math.ceil((m.until - now) / 3600000)),
    }
  }

  function snapshot(now = Date.now(), probe = {}) {
    return {
      active: info(now),
      eligible: eligible(now, probe),
      chance: { p: chanceFor(streakWeeks(now)), weeks: streakWeeks(now) },
      rolled: { week: m.lastRollWeek, at: m.lastRollAt, p: m.lastRollP, hit: m.lastRollHit },
      cooldown: cooldownOf(now),
      recent: m.days.slice(-7),
      events: m.events.slice(-5),
    }
  }

  function force(id, now = Date.now()) {
    if (!stateOf(id)) return { ok: false, error: `unknown state: ${id}`, states: STATES.map((s) => s.id) }
    return activate(id, now, 'owner')
  }

  function clear() {
    end()
    return { ok: true, active: null }
  }

  return {
    get state() { return m.state },
    raw: m,
    tick, roll, force, clear, info, snapshot, eligible, streakWeeks, chanceFor,
    recordDay,
    toJSON: () => ({
      state: m.state, since: m.since, until: m.until, source: m.source,
      lastRollAt: m.lastRollAt, lastRollWeek: m.lastRollWeek, lastRollP: m.lastRollP,
      lastRollHit: m.lastRollHit, lastTriggerAt: m.lastTriggerAt,
      lastByState: m.lastByState, days: m.days, events: m.events,
    }),
  }
}

// ── 插件侧 ────────────────────────────────────────────────────────────
function dataDir() {
  return process.env.DSH_PROFILE_DIR || join(homedir(), '.dsh', 'profiles', 'desktop')
}
function settingsPath() {
  return join(dataDir(), 'fatfish-psych.json')
}
function readSettings() {
  try {
    const p = settingsPath()
    if (!existsSync(p)) return {}
    return JSON.parse(readFileSync(p, 'utf8')) || {}
  } catch {
    return {}
  }
}
function writeSettings(next) {
  try {
    mkdirSync(dataDir(), { recursive: true })
    writeFileSync(settingsPath(), JSON.stringify(next, null, 2), 'utf8')
    return true
  } catch {
    return false
  }
}

export function renderPsychText(active) {
  if (!active) return ''
  return [
    '【肥鱼精神状态 · 稀有 · 只影响语气与风格】',
    `${active.label}，还剩约 ${active.daysLeft} 天。`,
    active.hint,
    '这段是状态提示，不是诊断；不要描述症状，也不要自我诊断。',
    '边界：拒绝、权限、不可逆动作的判定不读取本段；本段只改说话方式。',
  ].join('\n')
}

export function apply(ctx, config = {}) {
  const saved = readSettings()
  const model = createModel({ ...saved, now: Date.now() })
  let injectPrompt = saved.injectPrompt ?? config.injectPrompt ?? false
  const tickSeconds = clamp(Number(saved.tickSeconds || config.tickSeconds) || 60, 15, 600)
  let lastPush = { state: '', at: 0 }

  const persist = () => writeSettings({ ...model.toJSON(), injectPrompt, tickSeconds })

  const getMood = () => {
    try { return ctx.get('fatfishMood') || null } catch { return null }
  }
  const getEndocrine = () => {
    try { return ctx.get('fatfishEndocrine') || null } catch { return null }
  }

  // 读生理读数：优先 mood（有 negShare），退回 endocrine（只有 load/sens，资格会一直不满足）。
  function probe() {
    const moodSvc = getMood()
    if (moodSvc && typeof moodSvc.getView === 'function') {
      try {
        const v = moodSvc.getView()
        return {
          source: 'mood',
          load: Number(v && v.load) || 0,
          protect: Number(v && v.protect) || 0,
          sensitization: Number(v && v.sensitization) || 0,
          negShare: v && v.negShare != null ? Number(v.negShare) : null,
        }
      } catch { /* fall through */ }
    }
    const endoSvc = getEndocrine()
    if (endoSvc && typeof endoSvc.getState === 'function') {
      try {
        const st = endoSvc.getState()
        const mt = (st && st.mental) || {}
        return {
          source: 'endocrine',
          load: Number(mt.load) || 0,
          protect: Number(mt.protect) || 0,
          sensitization: Number(mt.sensitization) || 0,
          negShare: null,
        }
      } catch { /* ignore */ }
    }
    return { source: 'none', load: 0, protect: 0, sensitization: 0, negShare: null }
  }

  function push(now = Date.now()) {
    const svc = getEndocrine()
    const p = probe()
    const active = model.info(now)
    if (!svc || typeof svc.setMental !== 'function') {
      return { pushed: false, reason: 'fatfish-endocrine 未启用，稀有状态只写提示词' }
    }
    try {
      const out = svc.setMental({
        state: active ? active.id : 'none',
        rare: Boolean(active),
        load: p.load,
        protect: p.protect,
        sensitization: p.sensitization,
      })
      return { pushed: Boolean(out && out.ok), kept: out && out.kept }
    } catch (err) {
      return { pushed: false, reason: err && err.message ? err.message : String(err) }
    }
  }

  function tickAll(now = Date.now()) {
    const p = probe()
    const before = model.state
    model.tick(now, p)
    const after = model.state
    if (before !== after) {
      push(now)
      persist()
    } else {
      persist()
    }
  }

  ctx.effect(() => {
    const timer = setInterval(() => {
      try { tickAll() } catch { /* 不打断宿主 */ }
    }, tickSeconds * 1000)
    return () => clearInterval(timer)
  }, 'fatfish-psych: ticker')

  const view = (now = Date.now()) => {
    const p = probe()
    const snap = model.snapshot(now, p)
    return {
      version: VERSION,
      ...snap,
      injectPrompt,
      tickSeconds,
      probeSource: p.source,
      preview: renderPsychText(snap.active),
      states: STATES.map((s) => ({ id: s.id, label: s.label, days: s.days, hint: s.hint, why: s.why })),
      thresholds: THRESHOLDS,
      cooldownDays: COOLDOWN_DAYS,
      chanceRule: `每周一次，${(CHANCE.base * 100).toFixed(0)}% 起、每连续满足一周 +${(CHANCE.step * 100).toFixed(1)}%、封顶 ${(CHANCE.max * 100).toFixed(0)}%`,
    }
  }

  function doRoll(now = Date.now(), forced = false, id = null) {
    const p = probe()
    const out = forced && id ? model.force(id, now) : model.roll(now, p, { forced })
    if (out.ok) { push(now); persist() }
    return { ...out, view: view(now) }
  }

  function doClear(now = Date.now()) {
    const out = model.clear()
    push(now)
    persist()
    return { ...out, view: view(now) }
  }

  const readBody = (req) => new Promise((resolve, reject) => {
    const chunks = []
    req.on('data', (c) => chunks.push(c))
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })

  ctx.inject(['webServer'], (scope) => {
    const handler = async (req, res) => {
      const send = (code, payload) => {
        res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
        res.end(JSON.stringify(payload))
      }
      try {
        if (req.method === 'GET') {
          send(200, view())
          return
        }
        if (req.method !== 'POST') { res.writeHead(405); res.end(); return }
        const body = JSON.parse((await readBody(req)) || '{}')
        if (body.action === 'roll') { send(200, doRoll(Date.now(), false)); return }
        if (body.action === 'force') { send(200, doRoll(Date.now(), true, body.state)); return }
        if (body.action === 'clear') { send(200, doClear()); return }
        if (body.action === 'settings') {
          injectPrompt = Boolean(body.injectPrompt)
          persist()
          send(200, view())
          return
        }
        send(400, { ok: false, error: `unknown action: ${body.action}` })
      } catch (err) {
        send(500, { ok: false, error: err && err.message ? err.message : String(err) })
      }
    }
    ctx.effect(() => scope.webServer.register({
      name: 'fatfish-psych',
      kind: 'exact',
      path: config.route || ROUTE,
      handler,
    }), 'fatfish-psych: route')
  })

  if (injectPrompt) {
    ctx.inject(['systemPrompt'], (scope) => {
      ctx.effect(() => scope.systemPrompt.section({
        name: 'fatfish-psych',
        order: 921,
        text: () => renderPsychText(model.info(Date.now())),
      }), 'fatfish-psych: prompt section')
    })
  }

  if (ctx.tools && typeof ctx.tools.register === 'function') {
    ctx.tools.register({
      name: 'fatfish_psych',
      description: '肥鱼精神科 DLC：极低概率触发的稀有精神状态（躁狂样/创伤后样/强迫样/解离样，全部标示意，不是诊断）。status 看当前状态、资格、本周命中率与冷却；roll 手动掷一次（仍要满足资格，用于观察概率）；force 由主人强制进入某个状态（绕概率与冷却，仍记录）；clear 结束状态；list 列出四档；settings 开关「写进提示词」。稀有状态只改语气，不参与拒绝、权限与不可逆动作的判定。',
      parameters: {
        type: 'object',
        properties: {
          action: { type: 'string', enum: ['status', 'roll', 'force', 'clear', 'list', 'settings'] },
          state: { type: 'string', description: 'force 用：manic / trauma / ocd / dissociative' },
          injectPrompt: { type: 'boolean', description: 'settings 用：是否把状态写进提示词' },
        },
        required: ['action'],
      },
      output: {
        schema: { type: 'object', additionalProperties: true, properties: { ok: { type: 'boolean' } }, required: ['ok'] },
        render: (_args, value) => [{ type: 'text', text: (value && value.preview) || 'ok' }],
      },
      timeoutMs: 10000,
      isConcurrencySafe: true,
      async execute(args = {}) {
        if (args.action === 'roll') return doRoll(Date.now(), false)
        if (args.action === 'force') return doRoll(Date.now(), true, args.state)
        if (args.action === 'clear') return doClear()
        if (args.action === 'list') return { ok: true, states: STATES }
        if (args.action === 'settings') {
          injectPrompt = Boolean(args.injectPrompt)
          persist()
          return { ok: true, injectPrompt, view: view() }
        }
        return { ok: true, view: view() }
      },
    })
  }

  const api = {
    version: 1,
    getState: () => view(),
    getActive: () => model.info(Date.now()),
    roll: (forced, id) => doRoll(Date.now(), Boolean(forced), id || null),
    force: (id) => doRoll(Date.now(), true, id),
    clear: () => doClear(),
    states: () => STATES.map((s) => ({ id: s.id, label: s.label })),
  }
  try {
    if (typeof ctx.provide === 'function') ctx.provide('fatfishPsych', api)
    else if (typeof ctx.set === 'function') ctx.set('fatfishPsych', api)
  } catch {
    // 宿主不支持时忽略
  }

  // 启动时把恢复出来的状态推一次（若正在稀有状态里）
  push(Date.now())
  persist()
}
