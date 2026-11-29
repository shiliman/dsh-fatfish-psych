// 从 client.js 抽真实 CSS、从 index.js 取真实常量，生成两张静态预览：
//   panel.html        —— 未触发（看资格 / 概率 / 四档列表）
//   panel-active.html —— 已触发躁狂样（看状态卡与注入预览）
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, '..')

const client = readFileSync(join(ROOT, 'plugin', 'client.js'), 'utf8')
const m = client.match(/var CSS = (\[[\s\S]*?\n    \])/)
if (!m) throw new Error('CSS array not found in client.js')
const cssArr = new Function('return ' + m[1])()
const css = cssArr.join('\n')

const mod = await import(pathToFileURL(join(ROOT, 'plugin', 'index.js')).href)
const { STATES, THRESHOLDS, COOLDOWN_DAYS, CHANCE, renderPsychText, VERSION } = mod
const chanceRule = `每周一次，${(CHANCE.base * 100).toFixed(0)}% 起、每连续满足一周 +${(CHANCE.step * 100).toFixed(1)}%、封顶 ${(CHANCE.max * 100).toFixed(0)}%`
const states = STATES.map((s) => ({ id: s.id, label: s.label, days: s.days, hint: s.hint, why: s.why }))

const base = {
  version: VERSION,
  states,
  thresholds: THRESHOLDS,
  cooldownDays: COOLDOWN_DAYS,
  chanceRule,
}

const idle = {
  ...base,
  active: null,
  eligible: { ok: false, days: 3, needDays: THRESHOLDS.needDays, load: 62, sensitization: 71, window: 7 },
  chance: { p: 0.025, weeks: 2 },
  rolled: { week: '2026-W48', at: 0, p: 0.025, hit: false },
  cooldown: { global: 0, byState: { manic: 0, trauma: 0, ocd: 0, dissociative: 0 } },
  preview: '',
}

const activeInfo = {
  id: 'manic',
  label: STATES[0].label,
  hint: STATES[0].hint,
  source: 'owner',
  daysLeft: 4,
}
const hot = {
  ...base,
  active: activeInfo,
  eligible: { ok: true, days: 6, needDays: THRESHOLDS.needDays, load: 81, sensitization: 86, window: 7 },
  chance: { p: 0.03, weeks: 2 },
  rolled: { week: '2026-W48', at: 0, p: 0.03, hit: true },
  cooldown: { global: 10, byState: { manic: 21, trauma: 0, ocd: 0, dissociative: 0 } },
  preview: renderPsychText(activeInfo),
}

const tpl = readFileSync(join(HERE, 'template.html'), 'utf8')
function emit(name, data) {
  const html = tpl.replace('__CSS__', css).replace('__DATA__', JSON.stringify(data, null, 2))
  writeFileSync(join(HERE, name), html, 'utf8')
  console.log(`written preview/${name} (${html.length} bytes)`)
}

emit('panel.html', idle)
emit('panel-active.html', hot)
console.log(`css ${css.length} bytes, states ${states.length}`)
