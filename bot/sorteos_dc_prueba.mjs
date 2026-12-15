// 🎟️🗳️ La prueba del sorteo y las encuestas desde Discord (bot/sorteos_dc.js, 15/12/2026): los mensajes entran en Discord y
// las respuestas dicen lo que pasó con cada cosa que contesta el objeto.
import * as S from './sorteos_dc.js';
import * as V from './vista.js';

let bien = 0, fallas = 0;
const ok = (c, t, extra) => {
  if (c) { bien += 1; console.log('  ✅ ' + t); }
  else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + String(extra).slice(0, 300) : '')); }
};
ok(!V.medir(S.panelMsg()).problemas.length && JSON.stringify(S.panelMsg()).includes('st:entrar'), 'el panel del sorteo entra en Discord');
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
console.log(fallas ? `\n  🔴 sorteo y encuestas: ${fallas} mal, ${bien} bien\n` : `\n  ✅ sorteo y encuestas: ${bien} bien\n`);
process.exit(fallas ? 1 : 0);
