import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = dirname(fileURLToPath(import.meta.url));
const cards = JSON.parse(readFileSync(join(dir, 'script.json'), 'utf8'));

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const css = `
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1920px;height:1080px;background:#0b1220;color:#e8f0f7;
  font-family:"Microsoft YaHei","Noto Sans SC","Segoe UI",sans-serif;overflow:hidden}
.brand{position:absolute;left:120px;top:58px;font-size:22px;color:#4f6072;letter-spacing:5px}
.pg{position:absolute;left:122px;bottom:58px;font-size:22px;color:#4f6072;letter-spacing:3px}
.wrap{position:absolute;inset:0;padding:150px 120px 120px;display:flex;gap:70px;align-items:center}
.txt{flex:1;min-width:0}
.kicker{font-size:26px;letter-spacing:5px;color:#7ee0c8;margin-bottom:36px;word-break:break-all}
h1{font-size:76px;line-height:1.2;font-weight:700;letter-spacing:1px}
.body{margin-top:40px;font-size:30px;line-height:1.8;color:#a4b6c8}
.rule{margin-top:52px;width:110px;height:3px;background:#7ee0c8}
.shot{flex:0 0 470px;flex-shrink:0;width:470px;display:flex;align-items:center;justify-content:center}
.shot img{width:470px;max-height:940px;object-fit:contain;border-radius:16px;
  border:1px solid #24343a;box-shadow:0 30px 80px rgba(0,0,0,.55)}
.has-shot .txt{max-width:1060px}
`;

const html = (i) => {
  const c = cards[i];
  const n = String(i + 1).padStart(2, '0');
  const total = String(cards.length).padStart(2, '0');
  return `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head>
<body class="${c.image ? 'has-shot' : ''}">
<div class="brand">DSH · FATFISH PSYCH</div>
<div class="wrap">
  <div class="txt">
    <div class="kicker">${esc(c.kicker)}</div>
    <h1>${esc(c.title)}</h1>
    <div class="body">${esc(c.body)}</div>
    <div class="rule"></div>
  </div>
  ${c.image ? `<div class="shot"><img src="${c.image}"></div>` : ''}
</div>
<div class="pg">${n} / ${total}</div>
</body></html>`;
};

for (let i = 0; i < cards.length; i++) {
  writeFileSync(join(dir, `card-${String(i + 1).padStart(2, '0')}.html`), html(i), 'utf8');
}
console.log('cards written', cards.length);
