// 🌐 La prueba del Staff de la página (bot/staff_web.js, 29/11/2026): las acciones que se anotan (y las que no), las
// preguntas de ULAYA (dos por semana, en horario, una vez cada una, sin decir que era prueba), el Premium mientras esté
// activo (y que sólo se cierra el que dio esto) y el resumen de los lunes, con una base de verdad (node:sqlite).
import * as SW from './staff_web.js';
import * as V from './vista.js';
import * as BV from './buzon_vista.js';

let bien = 0, fallas = 0;
const ok = (c, t, extra) => {
  if (c) { bien += 1; console.log('  ✅ ' + t); }
  else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + String(extra).slice(0, 500) : '')); }
};
const A = '600000000000000601', B = '600000000000000602', DLX = '739338101603696681';
const P1 = { k: '512-Final-0', a: 'Nube', b: 'Zurdo', ok: 1, ev: 'COPA', ll: 512 };

ok(SW.preguntaTxt(P1).includes('**Nube** vs **Zurdo**') && SW.preguntaTxt(P1).includes('#512') && !/prueba/i.test(SW.preguntaTxt(P1)),
  'la pregunta: como si ULAYA no se acordara, sin decir que es una prueba');
const acc = BV.accionDe({ tipo: 'staffweb', clave: 'swp:7', cuerpo: SW.preguntaTxt(P1) });
ok(Array.isArray(acc) && acc.map((b) => b.custom_id).join() === 'sw:7:0,sw:7:1,sw:7:9' && acc[0].label === 'Nube', 'en su hilo 📬: los dos nombres y «No sé»');
ok(SW.respuestaTxt({ ok: true, acerto: false }).includes('revisar') && SW.respuestaTxt({ ok: true, acerto: true }).includes('salvaste'),
  'lo que contesta ULAYA, acierte o no (no le dice que era una prueba)');

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) console.log('  ⓘ sin node:sqlite');
else {
  const db = new DatabaseSync(':memory:');
  const sql = { exec: (q, ...p) => { const st = db.prepare(q); if (/^\s*SELECT/i.test(q)) { const rows = st.all(...p); return { toArray: () => rows }; } st.run(...p); return { toArray: () => [] }; } };
  db.exec('CREATE TABLE bandeja (quien TEXT, clave TEXT, visto INTEGER)');
  db.exec('CREATE TABLE pase_premium (quien TEXT, temp TEXT, desde INTEGER, hasta INTEGER, PRIMARY KEY (quien, temp))');
  const est = new Map();
  const bandeja = [];
  const o = { sql, env: { DISCORD_TOKEN: 'x' }, leer: (k) => (est.has(k) ? JSON.parse(JSON.stringify(est.get(k))) : null),
    guardar: (k, v) => est.set(k, JSON.parse(JSON.stringify(v))), aBandeja: (...a) => bandeja.push(a), paseDatos: () => ({ cfg: { temp: 't1' } }),
    pasePremium: (q, t) => { const r = db.prepare('SELECT desde, hasta FROM pase_premium WHERE quien = ? AND temp = ?').get(q, t); return r ? [r.desde, r.hasta] : null; },
    premiarPase: () => {} };
  SW.tablas(sql);
  // lunes 30/11/2026 1 PM ET = 18:00 UTC
  const LUN = Date.UTC(2026, 10, 30, 18, 0);
  ok(!SW.anotar(o, '/dueno-decidir', DLX, DLX, LUN) && !SW.anotar(o, '/estado', A, DLX, LUN) && SW.anotar(o, '/dueno-decidir', A, DLX, LUN - 3600000),
    'se anota una acción del staff (no las de Dlx ni lo que no es una acción)');
  for (let k = 0; k < 3; k++) SW.anotar(o, '/dueno-reporte', A, DLX, LUN - (k + 2) * 3600000);
  SW.rutaObjeto(o, '/staffweb-ciclo', { miembros: [{ id: A, n: 'Luck' }, { id: B, n: 'Otro' }, { id: 'x' }], banco: [P1, { k: 'b', a: 'X', b: 'Y', ok: 0, ev: 'E', ll: 9 }, { k: 'mal' }] });
  ok(o.leer(SW.ESTADO).miembros.length === 2 && o.leer(SW.ESTADO).banco.length === 2, 'del ciclo: quiénes y las preguntas (lo raro, afuera)');
  SW.rutaObjeto(o, '/staffweb-ciclo', { solo_hilo: true, hilo: '800000000000000009' });
  ok(o.leer(SW.ESTADO).hilo === '800000000000000009' && o.leer(SW.ESTADO).miembros.length === 2, 'guardar el hilo no borra la lista');

  // pruebas
  const posts = [];
  const pedir = async (u, op) => { posts.push({ u, cuerpo: JSON.parse(op.body) }); return new Response('{}'); };
  const MADR = Date.UTC(2026, 10, 30, 8, 0); // 3 AM ET
  let r = await SW.vuelta(o, MADR, pedir);
  ok(r.pruebas === 0 && !bandeja.length, 'de madrugada, ninguna pregunta');
  r = await SW.vuelta(o, LUN, pedir);
  ok(r.pruebas === 2 && bandeja.filter((x) => x[2] === 'staffweb').length === 2 && bandeja[0][4].includes('**'), 'en horario: una pregunta a cada uno, a su campana');
  r = await SW.vuelta(o, LUN + 3600000, pedir);
  ok(r.pruebas === 0, 'la vuelta siguiente no repite (dos por semana)');
  const idA = db.prepare('SELECT id, ok FROM staffweb_prueba WHERE quien = ?').get(A);
  ok(SW.responder(o, { quien: B, id: idA.id, r: 0 }).error, 'contestar la de otro: no');
  const ra = SW.responder(o, { quien: A, id: idA.id, r: idA.ok });
  ok(ra.ok && ra.acerto && SW.responder(o, { quien: A, id: idA.id, r: 0 }).ya, 'acierta, y no se puede cambiar');
  ok(r.resumen === false && posts.length === 1, 'el resumen salió una sola vez ese lunes');

  // el Premium: A activo (4 acciones), B no
  const res = posts[0].cuerpo;
  const txt = V.textoV2(res);
  ok(txt.includes('Luck') && txt.includes('✅ Activo') && txt.includes('Premium dado hoy') && txt.includes('Poco activo') && JSON.stringify(res.allowed_mentions) === '{"parse":[]}',
    'el resumen del lunes: quién está activo (y su Premium) y quién no, sin que suene nadie', txt);
  ok(o.pasePremium(A, 't1') && o.pasePremium(A, 't1')[1] === null && !o.pasePremium(B, 't1'), 'A tiene el Pase Premium de la temporada; B no');
  // B ya tenía Premium comprado: no se le toca
  db.prepare('INSERT INTO pase_premium VALUES (?, ?, ?, NULL)').run(B, 't1', LUN - 1000);
  ok(SW.premium(o, B, false, LUN) === '' && o.pasePremium(B, 't1')[1] === null, 'a quien lo tenía por otra cosa no se le cierra');
  // A deja de estar activo: se le cierra el nuestro
  ok(SW.premium(o, A, false, LUN + 20 * SW.DIA) === 'cerrado' && o.pasePremium(A, 't1')[1] !== null, 'A sin actividad: se le pausa el Premium que le dio esto');
  SW.olvidar(o, A);
  ok(!db.prepare('SELECT COUNT(*) AS n FROM staff_log WHERE por = ?').get(A).n, '«olvidarme» se lleva sus acciones y pruebas');
}

console.log(fallas ? `\n  🔴 staff_web: ${fallas} mal, ${bien} bien\n` : `\n  ✅ staff_web: ${bien} bien\n`);
process.exit(fallas ? 1 : 0);
