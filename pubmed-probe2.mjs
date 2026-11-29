// 第二波检索：精神疾病的时间阈值与累积机制（DSM-5 标准 + 慢性压力文献）
import { writeFileSync } from 'node:fs';

const TERMS = [
  'chronic stress depression onset duration weeks',
  'major depressive episode two weeks DSM-5 criteria',
  'sleep deprivation mania induction',
  'posttraumatic stress disorder one month duration criteria',
  'obsessive compulsive disorder duration criteria years delay',
  'chronic stress dissociation trauma',
  'allostatic load chronic stress depression',
  'kindling hypothesis depression recurrence',
  'burnout versus depression distinction',
  'generalized anxiety disorder six months duration',
  'childhood trauma dissociation adults',
  'inflammation chronic stress depression meta-analysis',
  'HPA axis chronic stress sensitization',
  'social defeat chronic stress depression model weeks',
  'sleep loss mood disorder bipolar risk',
  'rumination prolonged negative affect depression'
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const base = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils';
const out = [];

for (const term of TERMS) {
  const u = `${base}/esearch.fcgi?db=pubmed&retmode=json&retmax=3&sort=relevance&term=${encodeURIComponent(term)}`;
  const r = await fetch(u);
  const j = await r.json();
  const ids = j?.esearchresult?.idlist || [];
  const rec = { term, ids: [], hits: [] };
  if (ids.length) {
    await sleep(400);
    const su = `${base}/esummary.fcgi?db=pubmed&retmode=json&id=${ids.join(',')}`;
    const sj = await (await fetch(su)).json();
    for (const id of ids) {
      const d = sj?.result?.[id];
      if (!d) continue;
      rec.hits.push({
        pmid: id,
        title: d.title,
        journal: d.fulljournalname || d.source,
        year: (d.pubdate || '').slice(0, 4),
        type: (d.pubtype || []).join('; ')
      });
    }
    rec.ids = ids;
  }
  out.push(rec);
  console.log(`${term}\n  -> ${rec.hits.length} hits: ${rec.hits.map((h) => h.pmid).join(', ')}`);
  await sleep(450);
}

writeFileSync(new URL('./pubmed-probe2.json', import.meta.url), JSON.stringify(out, null, 2), 'utf8');
console.log('written pubmed-probe2.json');
