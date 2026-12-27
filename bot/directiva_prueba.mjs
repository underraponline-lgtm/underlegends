// 📋 La prueba del tablero de la Directiva (bot/directiva.js, 15/12/2026): sólo la Directiva, crear y cerrar tareas, la
// semana, el lunes y el ranking del staff con lo que ya se mide. Con node:sqlite.
import * as DIR from './directiva.js';
import * as V from './vista.js';
import { accionDe } from './buzon_vista.js';

let bien = 0, fallas = 0;
const ok = (c, t, extra) => {
  if (c) { bien += 1; console.log('  ✅ ' + t); }
  else { fallas += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + String(extra).slice(0, 400) : '')); }
};
const entra = (m) => V.medir(m).problemas.join(', ');
ok(!entra(DIR.tableroMsg()) && JSON.stringify(DIR.tableroMsg()).includes('dr:nueva'), 'el tablero: entra en Discord, con sus cuatro botones');
ok(!entra(DIR.paraQuienMsg()) && DIR.modalTarea('700000000000000001').data.custom_id === 'dr:mod-700000000000000001', 'tarea nueva: para quién y el formulario');
ok(DIR.semana(Date.UTC(2026, 11, 17, 18)) === '2026-12-14' && DIR.semana(Date.UTC(2026, 11, 21, 4)) === '2026-12-14', 'la semana empieza el lunes (hora del este)');
ok(DIR.puede([DIR.DIRECTIVA], false) && !DIR.puede(['1'], false) && DIR.puede([], true), 'sólo la Directiva (y Dlx)');
let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) console.log('  ⓘ sin node:sqlite');
else {
  const db = new DatabaseSync(':memory:');
  const sql = { exec: (q, ...p) => { const st = db.prepare(q); if (/^\s*SELECT/i.test(q)) { const rows = st.all(...p); return { toArray: () => rows }; } const r = st.run(...p); return { toArray: () => [], rowsWritten: r.changes }; } };
  const o = { sql };
  const [A, B] = ['700000000000000001', '700000000000000002'];
  const T = Date.UTC(2026, 11, 16, 18);
  const no = DIR.accion(o, { accion: 'mias', quien: '799999999999999999', roles: ['1'] }, T);
  ok(/Directiva/.test(JSON.stringify(no)), 'quien no es de la Directiva no lo usa');
  DIR.accion(o, { accion: 'crear', para: B, titulo: 'Conseguir 2 jurados', quien: A, roles: [DIR.DIRECTIVA] }, T);
  DIR.accion(o, { accion: 'crear', para: B, titulo: 'Agendar un cypher', quien: A, roles: [DIR.DIRECTIVA] }, T);
  const m = DIR.accion(o, { accion: 'mias', quien: B, roles: [DIR.DIRECTIVA] }, T);
  ok(JSON.stringify(m).includes('Conseguir 2 jurados') && JSON.stringify(m).includes('dr:ok-1') && !entra(m), 'quien recibe la tarea la ve, con «Hecha»');
  const m2 = DIR.accion(o, { accion: 'ok', valor: '1', quien: B, roles: [DIR.DIRECTIVA] }, T);
  ok(!JSON.stringify(m2).includes('Conseguir 2 jurados') && JSON.stringify(m2).includes('Agendar'), '«Hecha» la saca de las abiertas');
  ok(/1\*\* hechas/.test(JSON.stringify(DIR.accion(o, { accion: 'semana', quien: A, roles: [DIR.DIRECTIVA] }, T))), 'la semana: cuántas hizo cada uno');
  // 🔔 el recordatorio de los lunes
  const caja = [], est = {}, o2 = { sql, leer: (k) => est[k], guardar: (k, v) => { est[k] = v; }, aBandeja: (...a) => caja.push(a) };
  const LU = Date.UTC(2026, 11, 28, 18);
  ok(DIR.recordar(o2, LU, false) === 0 && !caja.length, 'apagado no manda nada');
  ok(DIR.recordar(o2, LU - 86400000, true) === 0 && DIR.recordar(o2, LU - 3 * 3600000, true) === 0 && !caja.length, 'sólo el lunes y desde el mediodía');
  ok(DIR.recordar(o2, LU, true) === 1 && DIR.recordar(o2, LU + 3600000, true) === 0 && caja.length === 1 && caja[0][0] === B && caja[0][2] === 'tareas' && /Agendar/.test(caja[0][4]) && !/jurados/.test(caja[0][4]),
    'una vez, a quien le queda algo, y sin lo que ya hizo', JSON.stringify(caja));
  const muchas = DIR.avisoTareas(Array.from({ length: 9 }, () => ({ titulo: 'x'.repeat(200) }))).cuerpo;
  ok(muchas.length <= 240, 'entra en un aviso aunque sean muchas', muchas);
  ok(/Agendar/.test(JSON.stringify(DIR.accion(o, { accion: 'mias', quien: B, roles: [] }, T))) && !/Agendar/.test(JSON.stringify(DIR.accion(o, { accion: 'semana', quien: B, roles: [] }, T))),
    'desde un hilo de otro servidor ve las suyas, y nada más');
  ok(JSON.stringify(accionDe({ tipo: 'tareas', clave: 'tareas:x' })).includes('dr:mias'), 'en el hilo lleva «Mis tareas»');
  sql.exec("CREATE TABLE rq_asig (quien TEXT, de TEXT, estado TEXT)");
  sql.exec("INSERT INTO rq_asig VALUES ('1', ?, 'escrito'), ('2', ?, 'volvio')", A, A);
  const p = DIR.puntos(o);
  ok(p[0].q === A && p[0].total === 2 * DIR.PUNTOS.escrito + DIR.PUNTOS.volvio && p[1].q === B && p[1].total === DIR.PUNTOS.tarea,
    'el ranking: suma lo que ya se mide (regreso y tareas), sin anotar nada a mano', JSON.stringify(p));
  ok(!entra(DIR.rankingMsg(p)), 'y entra en Discord');
}
console.log(fallas ? `\n  🔴 directiva: ${fallas} mal, ${bien} bien\n` : `\n  ✅ directiva: ${bien} bien\n`);
process.exit(fallas ? 1 : 0);
