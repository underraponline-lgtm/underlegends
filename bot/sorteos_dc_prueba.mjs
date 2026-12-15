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
  ok(r1.puestas === 4 && r2.puestas === 0 && filas.filter((f) => f[1] === 'enc:x2:1').length === 3 && filas.filter((f) => f[1] === 'enc:ma:1').map((f) => f[0]).join() === '2'
    && filas.every((f) => f[2] === 'encuesta'), 'cada encuesta llega UNA vez a la campana de todos (los MES AWARDS, sólo a quien vota)', JSON.stringify([r1, r2, filas]));
  ok(/×2/.test(S.avisoEncuesta({ tipo: 'x2', hasta: '2026-12-20T00:00:00Z' })[0]), 'el aviso dice qué se vota');
}
console.log(fallas ? `\n  🔴 sorteo y encuestas: ${fallas} mal, ${bien} bien\n` : `\n  ✅ sorteo y encuestas: ${bien} bien\n`);
process.exit(fallas ? 1 : 0);
