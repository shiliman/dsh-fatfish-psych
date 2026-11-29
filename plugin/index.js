// dsh-fatfish-psych —— 肥鱼精神科 DLC（v0.2：累积致病）
// 职责：按「长期负面情绪 + 没有好转」的累积条件，判定是否进入对应精神状态，推给 fatfish-endocrine。
// 不是随机稀有事件：每天结算一次，连续满足 N 天且期间无缓解日才进入。
// 不做诊断、不描述症状，只决定「是否进入、持续多久、冷却多久」。

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { homedir } from 'node:os'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROUTE = '/fatfish-psych'
export const VERSION = '0.2.0'

// 六档：id 必须与 fatfish-endocrine 的 MENTAL_STATES 对齐。
// needDays = 连续满足天数；holdDays = 进入后持续天数。
export const DISEASES = [
  {
    id: 'depressive',
    label: '抑郁样（示意）',
    needDays: 14,
    holdDays: 14,
    loadGate: 55,
    protectMax: 40,
    moods: ['sad', 'lonely', 'guilty', 'ashamed'],
    moodShare: 0.6,
    anchor: 'DSM-5 重性抑郁发作 ≥2 周',
    hint: '少感叹、语速放慢、别硬撑；先接住，再给一件能做的小事。',
    why: '慢性压力-神经炎症与 HPA 轴改变（37252156 / 41202480 / 27065163）；C 级机制推断。',
    intro: "持续性的心境低落：兴趣和精力下降，睡眠与食欲改变，注意力涣散，自我评价变低，常伴随「做什么都没意义」的念头。不是今天不高兴，而是两周以上几乎每天都这样，且很难自己恢复。",
    care: ["先把睡眠固定下来：固定起床时间，白天见一次自然光","每天做一件门槛极低的事（散步 20 分钟、洗个热水澡），目标是不动脑","把任务拆到「今天能做完」的粒度，做完就记一笔，别追进度","持续两周以上、或出现自伤念头，找精神科/心理科评估，不要自己扛"],
  },
  {
    id: 'anxiety',
    label: '焦虑样（示意）',
    needDays: 21,
    holdDays: 14,
    loadGate: 60,
    protectMax: 40,
    moods: ['anxious', 'overwhelmed', 'frustrated'],
    moodShare: 0.6,
    anchor: 'DSM-5 GAD 需 6 个月；这里取亚临床 21 天（工程折中）',
    hint: '句子更短、先给结论、少铺垫；不确定的地方直接说不确定。',
    why: 'HPA 轴与去甲肾上腺素反应性升高（12377295 / 30199144）；C 级。',
    intro: "长期的高唤醒：持续的担心与紧张，伴心慌、手抖、出汗、肠胃不适，总觉得「万一」。焦虑样是这种状态持续数周之后的稳定形态，不是一次考试前的紧张。",
    care: ["先减刺激：咖啡因限量、别熬夜、睡前不刷信息流","每天 10 分钟呼吸或正念练习，目标是拉长呼气","把担心写成清单，分成「可控 / 不可控」，只处理可控项","已经影响工作或睡眠时，CBT 是一线心理治疗，必要时配合药物评估"],
  },
  {
    id: 'manic',
    label: '躁狂样（示意）',
    needDays: 7,
    holdDays: 5,
    loadGate: 45,
    protectMax: 50,
    moods: ['excited', 'eager', 'proud'],
    moodShare: 0.5,
    anchor: 'DSM-5 躁狂发作 ≥1 周',
    hint: '语速快、话题跳、少铺垫，但仍先给结论；不承诺、不冲动下结论。',
    why: '多巴胺升高、睡眠减少的方向；睡眠剥夺动物模型可诱发躁狂样行为（38430395）；C 级。',
    intro: "情绪异常高涨或易激惹：话多、思维快、睡眠需求明显减少、计划变多、容易冲动消费或冒险。持续一周以上、且明显偏离平时的状态，才算到发作级别。",
    care: ["优先保睡眠：固定起床时间，连续熬夜是最容易加重的因素","暂停重大决定与大额支出，给自己设 48 小时冷静期","减少刺激源：酒、咖啡、通宵、密集社交","出现失控消费、危险行为或伤害风险时，尽快就医而不是硬撑"],
  },
  {
    id: 'trauma',
    label: '创伤后样（示意）',
    needDays: 30,
    holdDays: 7,
    loadGate: 50,
    protectMax: 40,
    moods: ['afraid', 'overwhelmed', 'ashamed'],
    moodShare: 0.4,
    peak: { min: 80 },
    anchor: 'DSM-5 PTSD ≥1 个月',
    hint: '先给确定的信息，不追问细节；遇到类似触发先停一拍。',
    why: 'HPA 反应性改变与警觉升高；PTSD 解离亚型有影像与临床证据（20360318）；B/C 混合。',
    intro: "经历或目睹威胁性事件之后：反复闪回、回避相关场景、警觉性高、容易受惊、情绪麻木。持续一个月以上并影响生活，才考虑创伤后应激这类状态。",
    care: ["不强迫自己复述细节，先建立安全感（熟悉的环境、稳定的人）","规律作息和身体活动，比「想通了」更能先稳住状态","回避不是懦弱，暴露要循序渐进，可以自己控制节奏","症状持续或影响功能时，找创伤取向的心理治疗（如 CPT、EMDR）"],
  },
  {
    id: 'ocd',
    label: '强迫样（示意）',
    needDays: 21,
    holdDays: 7,
    loadGate: 55,
    protectMax: 40,
    moods: ['anxious', 'frustrated'],
    moodShare: 0.6,
    anchor: '无诊断时长；按长期未治疗病程取 21 天（C 级）',
    hint: '可以重复确认一次关键信息，但不展开仪式化描述。',
    why: '皮质醇轻度升高、CRH 升高；焦虑/OCD 与慢性炎症相关（30199144）；C 级。',
    intro: "反复出现的侵入性想法（强迫思维）和重复行为（强迫行为）：怕污染、反复检查、讲究对称、担心伤害别人。明知不必要，却停不下来，越压越强。",
    care: ["记录「触发—想法—行为」链，先看清模式再谈改变","延迟响应：想检查时先等 10 分钟，多数冲动会自己降下去","不做无限确认，一次就够；家人也别替他反复保证","CBT 里的暴露与反应阻止（ERP）是首选心理治疗，必要时就医"],
  },
  {
    id: 'dissociative',
    label: '解离样（示意）',
    needDays: 30,
    holdDays: 3,
    loadGate: 65,
    protectMax: 30,
    moods: ['sad', 'lonely', 'afraid', 'overwhelmed', 'numb', 'empty'],
    moodShare: 0.6,
    sensitizationGate: 60,
    anchor: '慢性创伤-解离文献；无诊断时长（C 级）',
    hint: '句子短、有距离感，不装作没事，也不追问。',
    why: '多巴胺偏低、皮质醇轻度升高；童年创伤与解离的纵向关联（39615932 / 39487421）；C 级。',
    intro: "感到自己或周围不真实，像隔着一层玻璃看世界；记忆出现片段缺失，时间对不上。长期高负荷或创伤之后常见，是一种保护性反应，不等于「疯了」。",
    care: ["先降负荷：睡眠、进食、减少多任务并行","接地练习：说出 5 个看到的、4 个摸到的、3 个听到的东西","记下断片的时段与当时在做什么，帮自己找到触发点","频繁解离、或影响到安全（如过马路走神）时，尽快就医"],
  },
]

export const STATES = DISEASES
export const COOLDOWN_DAYS = { same: 21, global: 10 }
export const DAY_MS = 86400000
export const MAX_DAYS_KEPT = 60

export const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, Number(n) || 0))

export function dayKeyOf(ts) {
  const d = new Date(ts)
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
}

export function diseaseOf(id) {
  return DISEASES.find((s) => s.id === id) || null
}

function dayList(now, n) {
  const out = []
  for (let i = n - 1; i >= 0; i -= 1) out.push(dayKeyOf(now - i * DAY_MS))
  return out
}

// ── 纯状态机（不碰 ctx / 文件，自检直接跑它）────────────────────────────
export function createModel(options = {}) {
  const now0 = options.now == null ? Date.now() : Number(options.now)
  const m = {
    state: options.state && diseaseOf(options.state) ? options.state : 'none',
    since: Number(options.since) || 0,
    until: Number(options.until) || 0,
    source: options.source || '',
    lastTriggerAt: Number(options.lastTriggerAt) || 0,
    lastByState: options.lastByState && typeof options.lastByState === 'object' ? { ...options.lastByState } : {},
    days: Array.isArray(options.days) ? options.days.slice(-MAX_DAYS_KEPT) : [],
    events: Array.isArray(options.events) ? options.events.slice(-20) : [],
  }

  function dayEntry(now) {
    const key = dayKeyOf(now)
    let e = m.days[m.days.length - 1]
    if (!e || e.day !== key) {
      e = { day: key, n: 0, counts: {}, load: 0, protect: 0, sens: 0, neg: 0, faceMax: 0, relieved: false }
      m.days.push(e)
      if (m.days.length > MAX_DAYS_KEPT) m.days.splice(0, m.days.length - MAX_DAYS_KEPT)
    }
    return e
  }

  // 采样一次：mood 的当前心情与四个统计量。
  function sample(now, p = {}) {
    const e = dayEntry(now)
    const id = p.mood && typeof p.mood === 'string' ? p.mood : null
    const face = clamp(Number(p.intensity) || 0, 0, 100)
    e.n += 1
    if (id) e.counts[id] = (e.counts[id] || 0) + 1
    e.load += clamp(Number(p.load) || 0, 0, 100)
    e.protect += clamp(Number(p.protect) || 0, 0, 100)
    e.sens += clamp(Number(p.sensitization) || 0, 0, 100)
    e.neg += clamp(Number(p.negShare) || 0, 0, 1)
    if (face > e.faceMax) e.faceMax = face
    // 缓解日改到 dayOk 里按档位判断（负荷明显下降）
    return e
  }

  function avg(e, key) {
    return e && e.n ? e[key] / e.n : 0
  }

  function shareOf(e, moods) {
    if (!e || !e.n) return 0
    let hit = 0
    for (const id of moods) hit += e.counts[id] || 0
    return hit / e.n
  }

  function dayOk(e, d, prev) {
    if (!e || !e.n) return { ok: false, why: 'no-samples' }
    const loadNow = avg(e, 'load')
    if (prev && prev.n && avg(prev, 'load') - loadNow >= 8) return { ok: false, why: 'relieved' }
    const share = shareOf(e, d.moods)
    if (share < d.moodShare) return { ok: false, why: 'mood-share', share }
    const load = avg(e, 'load')
    if (load < d.loadGate) return { ok: false, why: 'load', load }
    const prot = avg(e, 'protect')
    if (prot > d.protectMax) return { ok: false, why: 'protect', protect: prot }
    if (d.sensitizationGate != null && avg(e, 'sens') < d.sensitizationGate) {
      return { ok: false, why: 'sensitization', sens: avg(e, 'sens') }
    }
    if (d.peak && e.faceMax < d.peak.min) return { ok: false, why: 'peak', faceMax: e.faceMax }
    return { ok: true, share, load, protect: prot, faceMax: e.faceMax }
  }

  // 从今天往回数：连续满足条件的天数。
  function streakOf(now, d) {
    let streak = 0
    const byDay = new Map(m.days.map((e) => [e.day, e]))
    const keys = dayList(now, Math.min(MAX_DAYS_KEPT, d.needDays + 7))
    for (let i = keys.length - 1; i >= 0; i -= 1) {
      const r = dayOk(byDay.get(keys[i]), d, byDay.get(keys[i - 1]))
      if (!r.ok) break
      streak += 1
    }
    return streak
  }

  function progress(now = Date.now()) {
    return DISEASES.map((d) => {
      const streak = streakOf(now, d)
      const cd = cooldownOf(now)
      return {
        id: d.id,
        label: d.label,
        have: streak,
        need: d.needDays,
        ratio: Math.min(1, streak / d.needDays),
        cooldownDays: cd.byState[d.id] || 0,
        anchor: d.anchor,
      }
    })
  }

  function cooldownOf(now) {
    const byState = {}
    for (const d of DISEASES) {
      const at = Number(m.lastByState[d.id]) || 0
      byState[d.id] = at ? Math.max(0, Math.ceil((at + COOLDOWN_DAYS.same * DAY_MS - now) / DAY_MS)) : 0
    }
    const global = m.lastTriggerAt ? Math.max(0, Math.ceil((m.lastTriggerAt + COOLDOWN_DAYS.global * DAY_MS - now) / DAY_MS)) : 0
    return { global, byState }
  }

  function activate(id, now, source) {
    const d = diseaseOf(id)
    if (!d) return { ok: false, error: `unknown state: ${id}`, states: DISEASES.map((s) => s.id) }
    m.state = id
    m.since = now
    m.until = now + d.holdDays * DAY_MS
    m.source = source
    if (source !== 'owner') {
      m.lastTriggerAt = now
      m.lastByState[id] = now
    }
    m.events.push({ at: now, id, source, label: d.label })
    if (m.events.length > 20) m.events.splice(0, m.events.length - 20)
    return { ok: true, active: info(now) }
  }

  function end() {
    m.state = 'none'
    m.until = 0
    m.source = ''
  }

  // 结算：调用一次 = 检查当前是否已达条件。返回谁触发了（没有则 null）。
  function settle(now = Date.now(), opts = {}) {
    if (m.state !== 'none') return { ok: true, triggered: null, reason: 'active' }
    const cd = cooldownOf(now)
    const checks = DISEASES.map((d) => {
      if (cd.byState[d.id] > 0) return { d, ok: false, why: 'cooldown' }
      if (cd.global > 0 && !opts.ignoreCooldown) return { d, ok: false, why: 'cooldown-global' }
      const streak = streakOf(now, d)
      return { d, ok: streak >= d.needDays, streak }
    })
    const hit = checks.find((c) => c.ok)
    if (!hit) return { ok: true, triggered: null, checks: checks.map((c) => ({ id: c.d.id, ok: c.ok, streak: c.streak, why: c.why })) }
    const out = activate(hit.d.id, now, 'auto')
    return { ok: true, triggered: hit.d.id, ...out }
  }

  function tick(now, p = {}) {
    sample(now, p)
    const before = m.state
    if (m.state !== 'none' && now >= m.until) end()
    if (m.state === 'none') settle(now)
    return { changed: before !== m.state, state: m.state }
  }

  function info(now = Date.now()) {
    if (m.state === 'none') return null
    const d = diseaseOf(m.state)
    return {
      id: m.state,
      label: d ? d.label : m.state,
      hint: d ? d.hint : '',
      source: m.source,
      since: m.since,
      until: m.until,
      daysLeft: Math.max(0, Math.ceil((m.until - now) / DAY_MS)),
      hoursLeft: Math.max(0, Math.ceil((m.until - now) / 3600000)),
    }
  }

  function snapshot(now = Date.now()) {
    return {
      active: info(now),
      progress: progress(now),
      cooldown: cooldownOf(now),
      recent: m.days.slice(-14).map((e) => ({
        day: e.day,
        n: e.n,
        negShare: e.n ? e.neg / e.n : 0,
        load: e.n ? e.load / e.n : 0,
        protect: e.n ? e.protect / e.n : 0,
        relieved: e.relieved,
        top: Object.entries(e.counts).sort((a, b) => b[1] - a[1]).slice(0, 2),
      })),
      events: m.events.slice(-5),
    }
  }

  function force(id, now = Date.now()) {
    if (!diseaseOf(id)) return { ok: false, error: `unknown state: ${id}`, states: DISEASES.map((s) => s.id) }
    return activate(id, now, 'owner')
  }

  function clear() {
    end()
    return { ok: true, active: null }
  }

  return {
    get state() { return m.state },
    raw: m,
    tick, settle, force, clear, info, snapshot, progress, streakOf, sample,
    toJSON: () => ({
      state: m.state, since: m.since, until: m.until, source: m.source,
      lastTriggerAt: m.lastTriggerAt, lastByState: m.lastByState,
      days: m.days, events: m.events,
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
    '【肥鱼精神状态 · 只影响语气与风格】',
    `${active.label}，还剩约 ${active.daysLeft} 天。`,
    active.hint,
    '这是长期累积后的状态提示，不是诊断；不要描述症状，也不要自我诊断。',
    '边界：拒绝、权限、不可逆动作的判定不读取本段；本段只改说话方式。',
  ].join('\n')
}

export function apply(ctx, config = {}) {
  const saved = readSettings()
  const model = createModel({ ...saved, now: Date.now() })
  let injectPrompt = saved.injectPrompt ?? config.injectPrompt ?? false
  const tickSeconds = clamp(Number(saved.tickSeconds || config.tickSeconds) || 60, 15, 600)

  const persist = () => writeSettings({ ...model.toJSON(), injectPrompt, tickSeconds })

  const getMood = () => {
    try { return ctx.get('fatfishMood') || null } catch { return null }
  }
  const getEndocrine = () => {
    try { return ctx.get('fatfishEndocrine') || null } catch { return null }
  }

  function probe() {
    const moodSvc = getMood()
    if (moodSvc && typeof moodSvc.getView === 'function') {
      try {
        const v = moodSvc.getView()
        return {
          source: 'mood',
          mood: v && v.mood ? String(v.mood) : null,
          intensity: Number(v && v.intensity) || 0,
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
          mood: null,
          intensity: 0,
          load: Number(mt.load) || 0,
          protect: Number(mt.protect) || 0,
          sensitization: Number(mt.sensitization) || 0,
          negShare: null,
        }
      } catch { /* ignore */ }
    }
    return { source: 'none', mood: null, intensity: 0, load: 0, protect: 0, sensitization: 0, negShare: null }
  }

  function push(now = Date.now()) {
    const svc = getEndocrine()
    const p = probe()
    const active = model.info(now)
    if (!svc || typeof svc.setMental !== 'function') {
      return { pushed: false, reason: 'fatfish-endocrine 未启用，状态只写提示词' }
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
    if (before !== after) push(now)
    persist()
    return { state: after, changed: before !== after }
  }

  ctx.effect(() => {
    const timer = setInterval(() => {
      try { tickAll() } catch { /* 不打断宿主 */ }
    }, tickSeconds * 1000)
    return () => clearInterval(timer)
  }, 'fatfish-psych: ticker')

  const view = (now = Date.now()) => {
    const p = probe()
    const snap = model.snapshot(now)
    return {
      version: VERSION,
      ...snap,
      injectPrompt,
      tickSeconds,
      probeSource: p.source,
      probe: {
        source: p.source,
        load: Math.round(p.load || 0),
        protect: Math.round(p.protect || 0),
        sensitization: Math.round(p.sensitization || 0),
        negShare: p.negShare == null ? null : Math.round(p.negShare * 100) / 100,
      },
      preview: renderPsychText(snap.active),
      states: DISEASES.map((d) => ({
        id: d.id, label: d.label, needDays: d.needDays, holdDays: d.holdDays,
        loadGate: d.loadGate, protectMax: d.protectMax, moods: d.moods,
        anchor: d.anchor, hint: d.hint, why: d.why, intro: d.intro, care: d.care,
      })),
    }
  }

  function doSettle(now = Date.now(), forced = false, id = null) {
    const out = forced && id ? model.force(id, now) : model.settle(now, { ignoreCooldown: false })
    if (out.ok && (out.triggered || forced)) { push(now); persist() }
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
        if (req.method === 'GET') { send(200, view()); return }
        if (req.method !== 'POST') { res.writeHead(405); res.end(); return }
        const body = JSON.parse((await readBody(req)) || '{}')
        if (body.action === 'settle') { send(200, doSettle(Date.now(), false)); return }
        if (body.action === 'force') { send(200, doSettle(Date.now(), true, body.state)); return }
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
      description: '肥鱼精神科 DLC（累积致病）：长期负面情绪且没有好转时，才会进入对应精神状态（抑郁样/焦虑样/躁狂样/创伤后样/强迫样/解离样，全部标示意，不是诊断）。status 看各档进度与冷却；settle 立即结算一次（不改条件）；force 由主人强制进入某档；clear 结束；list 列出六档与条件；settings 开关「写进提示词」。状态只改语气，不参与拒绝、权限与不可逆动作的判定。',
      parameters: {
        type: 'object',
        properties: {
          action: { type: 'string', enum: ['status', 'settle', 'force', 'clear', 'list', 'settings'] },
          state: { type: 'string', description: 'force 用：depressive / anxiety / manic / trauma / ocd / dissociative' },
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
        if (args.action === 'settle') return doSettle(Date.now(), false)
        if (args.action === 'force') return doSettle(Date.now(), true, args.state)
        if (args.action === 'clear') return doClear()
        if (args.action === 'list') return { ok: true, states: DISEASES }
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
    version: 2,
    getState: () => view(),
    getActive: () => model.info(Date.now()),
    settle: () => doSettle(Date.now(), false),
    force: (id) => doSettle(Date.now(), true, id),
    clear: () => doClear(),
    states: () => DISEASES.map((d) => ({ id: d.id, label: d.label, needDays: d.needDays })),
  }
  try {
    if (typeof ctx.provide === 'function') ctx.provide('fatfishPsych', api)
    else if (typeof ctx.set === 'function') ctx.set('fatfishPsych', api)
  } catch {
    // 宿主不支持时忽略
  }

  push(Date.now())
  persist()
}
