// 🎟️🗳️ La prueba del sorteo y las encuestas desde Discord (bot/sorteos_dc.js, 15/12/2026): los mensajes entran en Discord y
// las respuestas dicen lo que pasó con cada cosa que contesta el objeto.
import * as S from './sorteos_dc.js';
import * as V from './vista.js';

let bien = 0, fallas = 0;
const ok = (c, t, extra) => {
  if (c) { bien += 1; console.log('  ✅ ' + t); }
  else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + String(extra).slice(0, 300) : '')); }
};
ok(!V.medir(S.panelMsg()).problemas.length && JSON.stringify(S.panelMsg()).includes('enc:ver') && !JSON.stringify(S.panelMsg()).includes('st:entrar'),
  'el panel del canal es sólo de encuestas');
const sp = S.sorpresaMsg({ id: 's1', cierra: '2026-12-25T00:00:00Z' });
ok(!V.medir(sp).problemas.length && JSON.stringify(sp).includes('st:entrar') && /sorpresa/.test(JSON.stringify(sp)), 'el sorteo sorpresa, con «Participar»');
{
  const guardado = {};
  const o = { env: { DISCORD_TOKEN: 'x' }, ajustes: () => ({ pase_sorteo: { id: 's1', cierra: '2026-12-25T00:00:00Z' } }),
    leer: (k) => guardado[k], guardar: (k, v) => { guardado[k] = v; } };
  let posts = 0;
  globalThis.fetch = async () => { posts++; return new Response('{}'); };
  const T = Date.UTC(2026, 11, 22, 2);
  const a1 = await S.anunciarSorpresa(o, '9', '2026-12-21', T), a2 = await S.anunciarSorpresa(o, '9', '2026-12-21', T + 1);
  const a0 = await S.anunciarSorpresa(Object.assign({}, o, { leer: () => '' }), '9', '2026-12-21', Date.UTC(2026, 11, 18));
  ok(a1 && !a2 && !a0 && posts === 1, 'la sorpresa sale una vez por sorteo, y desde la apertura', JSON.stringify([a1, a2, a0, posts]));
}
ok(/adentro/.test(S.entrarTxt({ ok: true, mio: 2 })) && /verificado/.test(S.entrarTxt({ error: 'miembro' })) && /Premium/.test(S.entrarTxt({ error: 'premium' }))
  && /no hay/.test(S.entrarTxt({ error: 'cerrado' })), 'entrar: cada respuesta del objeto, en palabras');
ok(/3\*\* personas/.test(S.verTxt({ sorteo: { personas: 3, boletos: 5, cierra: 1, cuando: 2 }, mio: 1 })), '«Cómo va»: personas y boletos');
const T = Date.UTC(2026, 11, 16);
const defs = { lista: [{ id: 'x2:1', tipo: 'x2', hasta: '2026-12-20T00:00:00Z', op: ['FFA', 'CH'] }, { id: 'v:1', tipo: 'x2', hasta: '2026-12-01T00:00:00Z', op: ['A'] }] };
const ab = S.abiertas(defs, T);
ok(ab.length === 1 && ab[0].id === 'x2:1', 'sólo las encuestas abiertas');
const m = S.encuestasMsg(ab, (c) => ({ CH: 'CYH' })[c] || '');
ok(!V.medir(m).problemas.length && JSON.stringify(m).includes('enc:v-0') && JSON.stringify(m).includes('CYH'), 'las encuestas: un menú cada una, con la sigla');
{
  // 🏆 enero: las de los servidores, la gala y las de siempre, juntas
  const en = (id, x) => Object.assign({ id, tipo: 'mes', hasta: '2026-12-20T00:00:00Z', op: ['Ana', 'Beto'] }, x);
  const py = (await import('node:fs')).readFileSync(new URL('./mes_awards.py', import.meta.url), 'utf8') + (await import('node:fs')).readFileSync(new URL('./mes_otros.py', import.meta.url), 'utf8');
  const cats = [...py.matchAll(/\('([a-z]+)', '([^']+) del mes'/g)].map((x) => [x[1], x[2]]);
  const ds = { lista: [en('mes:2026-12:FFA:rapero', { sv: 'FFA', cat: 'rapero' }), en('mes:2026-12:SR:rapero', { sv: 'SR', cat: 'rapero' }), ...Object.keys(S.CATS).map((c) => en('mes:t1:' + c, { gala: 't1', cat: c })),
    { id: 'x2:1', tipo: 'x2', hasta: '2026-12-20T00:00:00Z', op: ['FFA'] }], solo: { 'mes:2026-12:FFA:rapero': ['7'] } };
  const a = S.delMenu(ds, T, '7'), b = S.delMenu(ds, T, '8');
  ok(a.lista.map((e) => e.id).join() === 'mes:t1:rapero,x2:1,mes:2026-12:FFA:rapero,mes:t1:revelacion' && a.mas === 24, 'el menú: la gala primero, después lo de siempre y lo de tu servidor', JSON.stringify(a.lista.map((e) => e.id)));
  ok(!b.lista.some((e) => e.sv) && b.mas === 23 && S.delMenu(ds, T, '8', 'SR').lista.some((e) => e.sv === 'SR'), 'y la de un servidor, sólo a quien la puede votar (compitió ahí o lo eligió)', JSON.stringify(b.lista.map((e) => e.id)));
  const mg = S.encuestasMsg(a.lista, (c) => c, a.mas), tx = JSON.stringify(mg);
  ok(!V.medir(mg).problemas.length && /La gala: Rapero de la temporada/.test(tx) && /Rapero del mes en FFA/.test(tx) && /\*\*24\*\* más/.test(tx) && tx.includes('/freestyle-rap/salon'), 'cada una dice qué se vota, y las demás llevan a la página', JSON.stringify(V.medir(mg).problemas));
  ok(cats.length >= 26 && cats.every(([c, n]) => S.CATS[c] === n), 'los nombres son los de bot/mes_awards.py', JSON.stringify(cats.filter(([c, n]) => S.CATS[c] !== n)));
}
ok(/Listo/.test(S.votoTxt({ ok: true }, 'FFA')) && /una sola vez/.test(S.votoTxt({ error: 'ya_votaste' }, 'x')) && /nueva/.test(S.votoTxt({ error: 'nueva' }, 'x')),
  'el voto: lo que contesta, en palabras');
{
  const est = {}, filas = [];
  const o = { env: { KV: { get: async () => JSON.stringify({ lista: [
      { id: 'x2:1', tipo: 'x2', hasta: '2026-12-20T00:00:00Z', op: ['FFA', 'CH'] },
      { id: 'ma:1', tipo: 'mes', sv: 'FFA', hasta: '2026-12-20T00:00:00Z', op: ['A', 'B'] }],
      solo: { 'ma:1': ['2'] } }) } },
    aBandeja: (q, clave, tipo) => filas.push([q, clave, tipo]), paseDatos: () => ({ miembros: new Set(['1', '2', '3']) }),
    leer: (k) => est[k], guardar: (k, v) => { est[k] = v; } };
  const r1 = await S.aBandejaEncuestas(o, Date.UTC(2026, 11, 16));
  const r2 = await S.aBandejaEncuestas(o, Date.UTC(2026, 11, 16, 1));
  ok(r1.puestas === 3 && r2.puestas === 0 && filas.filter((f) => f[1] === 'enc:x2:1').length === 3 && !filas.some((f) => f[1] === 'enc:ma:1')
    && filas.every((f) => f[2] === 'encuesta'), 'cada encuesta llega UNA vez a la campana de todos; los MES AWARDS no, que ya tienen su aviso', JSON.stringify([r1, r2, filas]));
  ok(/×2/.test(S.avisoEncuesta({ tipo: 'x2', hasta: '2026-12-20T00:00:00Z' })[0]), 'el aviso dice qué se vota');
}
console.log(fallas ? `\n  🔴 sorteo y encuestas: ${fallas} mal, ${bien} bien\n` : `\n  ✅ sorteo y encuestas: ${bien} bien\n`);
process.exit(fallas ? 1 : 0);
