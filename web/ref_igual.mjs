// Lo que da invitar sin cuenta (`REF_PUB`, src/referidos.js) es lo mismo que paga el objeto (bot/avisos.js): `node web/ref_igual.mjs`
import { readFileSync } from 'node:fs';
const lee = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');
const a = lee('../bot/avisos.js'), r = lee('./src/referidos.js');
const saca = (s, re) => { const m = re.exec(s); if (!m) { console.error('MAL: no encontré ' + re); process.exit(1); } return Function('return (' + m[1] + ')')(); };
const n = (k) => saca(a, new RegExp('export const ' + k + ' = (\\d+);'));
const bot = { max: n('REF_MAX'), pdt: n('REF_PDT'), xp: n('REF_XP'), bien: n('REF_BIEN'), jugo: n('REF_JUGO_PDT'), track: saca(a, /export const REF_TRACK = (\[[\s\S]*?\n\]);/) };
const web = saca(r, /export const REF_PUB = (\{[\s\S]*?\n\});/);
if (JSON.stringify(bot) !== JSON.stringify(web)) { console.error('MAL: la página dice ' + JSON.stringify(web) + '\n     el objeto paga ' + JSON.stringify(bot)); process.exit(1); }
console.log('ok: lo que da invitar es lo mismo en la página y en el objeto');
