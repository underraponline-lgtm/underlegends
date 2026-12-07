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
console.log(mal ? '  🔴 mw_dc: ' + mal + ' mal' : '  ✅ mw_dc: 7 bien');
process.exit(mal ? 1 : 0);
