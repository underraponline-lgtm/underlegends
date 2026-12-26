// Las pruebas de bot/mw_dc.js: `node bot/mw_dc_prueba.mjs`
import * as M from './mw_dc.js';
let mal = 0;
const ok = (c, que) => { if (!c) { mal++; console.log('  ❌ ' + que); } };
const mw = { fin: '2026-12-07T16:00:00Z', b: [
  { n: 'Oasis', k: 'oasis', cn: 'El Rey', v: 16750, e: 'cazado', c: { ev: 'HEINEKEN FREE', por: [{ n: 'Sanito' }] } },
  { n: 'Erian', k: 'erian', cn: 'El Imparable', v: 9500, e: 'suelto' }],
  caz: [['valen', 49000], ['sanito', 20000], { n: 'Tambaggio', k: 'tambaggio', pts: 500 }] };
let r = M.respuesta(mw, 'oasis');
ok(r.texto.includes('te cazó **Sanito**') && r.texto.includes('HEINEKEN FREE'), 'el cazado: quién lo cazó y dónde');
r = M.respuesta(mw, 'erian');
ok(r.texto.includes('Estás en Se busca') && r.texto.includes('9.500 pts') && r.texto.includes('Todavía no cazaste'), 'el suelto: lo que vale, y sin cazas');
r = M.respuesta(mw, 'sanito');
ok(r.texto.includes('No estás en Se busca') && r.texto.includes('#2** de 3'), 'el cazador: su puesto entre los cazadores');
ok(M.cazadores(mw)[2].k === 'tambaggio', 'los cazadores, en lista o en objeto');
ok(M.respuesta(null, 'x').texto.includes('todavía no salió'), 'sin lista, lo dice');
ok(r.botones.every((b) => b.style === 5 && b.url.startsWith('https://')), 'los botones de la respuesta llevan a la página');
ok(!/—|\b(vos|tenés|jugar|juega)\b/.test(JSON.stringify([M.respuesta(mw, 'oasis'), M.respuesta(mw, 'erian'), M.respuesta(mw, 'sanito')])), 'de tú, sin rayas, sin «jugar»');
// 🏁🌙 la última lista de la temporada y el descanso (25/12/2026), con el reloj puesto
const fase = { arranca: '2026-09-22', termina: '2026-12-31' };
const ult = Object.assign({}, mw, { fin: '2027-01-01T05:00:00Z' });
const en = (s) => Date.parse(s);
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
ok(igual(M.respuesta(mw, 'erian', fase, en('2026-12-25T20:00:00Z')), M.respuesta(mw, 'erian')), 'hoy, lo mismo que antes');
r = M.respuesta(ult, 'erian', fase, en('2026-12-28T16:22:00Z'));
ok(r.texto.includes('última lista de la temporada: cierra el jueves 31/12 a medianoche') && !r.texto.includes('se renueva'), 'el 28/12: la última lista, hasta el 31');
ok(M.respuesta(ult, 'erian', fase, en('2027-01-01T04:59:00Z')).texto.includes('Estás en Se busca'), 'el 31/12 a las 11:59 PM sigue');
r = M.respuesta(ult, 'sanito', fase, en('2027-01-01T05:00:00Z'));
ok(r.texto.includes('descansa. Vuelve con la Temporada 2, en febrero') && r.texto.includes('quedaste **#2** de 3') && !r.texto.includes('Se busca'), 'a las 12:00 AM descansa, aunque el lobby sea el de antes');
ok(M.respuesta({ descanso: 1, caz: [] }, 'x', Object.assign({ vuelve: 'la Temporada 2, el 8 de febrero' }, fase), en('2027-01-04T16:00:00Z')).texto.includes('el 8 de febrero'), 'el 4/1, con la fecha de la T2 puesta');
const t2 = { arranca: '2027-02-08', termina: '2027-07-31' };
ok(M.respuesta(null, 'x', t2, en('2027-02-08T05:00:00Z')).texto.includes('todavía no salió'), 'con la T2 vuelve solo');
ok(M.respuesta(null, 'x', Object.assign({ vuelve: 'la Temporada 2, el 8 de febrero' }, t2), en('2027-02-07T20:00:00Z')).texto.includes('descansa'), 'y hasta el día antes descansa');
console.log(mal ? '  🔴 mw_dc: ' + mal + ' mal' : '  ✅ mw_dc: 14 bien');
process.exit(mal ? 1 : 0);
