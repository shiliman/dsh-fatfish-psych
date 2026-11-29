// 从 client.js 抽真实 CSS、从 index.js 取真实常量，生成两张静态预览：
//   panel.html        —— 未触发（看六档进度 / 当前负荷）
//   panel-active.html —— 已触发抑郁样（看状态卡与注入预览）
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
const { DISEASES, COOLDOWN_DAYS, renderPsychText, VERSION } = mod

const progress = DISEASES.map((d) => ({
  id: d.id,
  label: d.label,
  have: Math.round(d.needDays * 0.4),
  need: d.needDays,
  cooldownDays: 0,
  anchor: d.anchor,
  intro: d.intro,
  care: d.care,
}))

const base = { version: VERSION, states: DISEASES.map((d) => ({ id: d.id, label: d.label })) }

const idle = {
  ...base,
  openId: 'depressive',
  active: null,
  probe: { source: 'mood', load: 62, protect: 40, sensitization: 58, negShare: 0.62 },
  progress,
  cooldown: { global: 0, byState: {} },
  preview: '',
}

const hotInfo = {
  id: 'depressive',
  label: DISEASES.find((d) => d.id === 'depressive').label,
  hint: DISEASES.find((d) => d.id === 'depressive').hint,
  source: 'time',
  daysLeft: 12,
}
const hot = {
  ...base,
  openId: 'depressive',
  active: hotInfo,
  probe: { source: 'mood', load: 71, protect: 22, sensitization: 64, negShare: 0.83 },
  progress: progress.map((p) => (p.id === 'depressive' ? { ...p, have: p.need, cooldownDays: 0 } : p)),
  cooldown: { global: 0, byState: {} },
  preview: renderPsychText(hotInfo),
}

const tpl = readFileSync(join(HERE, 'template.html'), 'utf8')
function emit(name, data) {
  const html = tpl.replace('__CSS__', css).replace('__DATA__', JSON.stringify(data, null, 2))
  writeFileSync(join(HERE, name), html, 'utf8')
  console.log(`written preview/${name} (${html.length} bytes)`)
}

emit('panel.html', idle)
emit('panel-active.html', hot)
console.log(`css ${css.length} bytes, diseases ${DISEASES.length}`)
