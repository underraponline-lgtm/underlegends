// 🗑️ «BORRAR MIS DATOS», TABLA POR TABLA (31/12/2026), SIN RED Y CON UNA PERSONA INVENTADA.
//
//     node bot/olvidar_todo_prueba.mjs
//
// Cada función nueva trae su tabla, y acordarse de sumarla a `olvidar()` depende de quien la escribe: el 31/12/2026 quedaban con el ID
// de la persona los rivales de «Busco batalla», las impoescritas y sus votos, las respuestas de los juegos de ULAYA, el drop salvaje, las
// tareas de la Directiva y la ayuda del buzón, y /privacidad dice que todo eso se borra.
// Acá se crean TODAS las tablas de bot/*.js, se pone el ID en cada columna de texto de cada una, se pide `olvidar()` y se busca el ID en
// toda la base. Lo que queda tiene que estar en `QUEDA`, con su porqué. Con Node 20 (CI) sin node:sqlite, no se prueba.
import { webcrypto } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

if (!globalThis.crypto) globalThis.crypto = webcrypto;
const aqui = dirname(fileURLToPath(import.meta.url));
//: lo que puede quedar, por su motivo (`tabla.columna`). Si algo de acá deja de ser cierto, se arregla en `olvidar()`
const MOTIVOS = {
  'el registro de lo que corrigió el staff: /privacidad lo dice': 'a_mano.quien aviso_pausado.por aviso_pausado.ids cancelados.por consejo_voto.quien decidir_resp.por '
    + 'foto_mods.por frase_mods.por foto_video.por liga_cambios.quien mods_ident.quien muro_fijo.quien muro_oculto.quien notas.por notas.por_id '
    + 'pedidos.por postula_envio.por silencio.por socio_log.quien sv_nombres.quien tickets.contra tickets.staff tickets.por roles_manual.quien rq_asig.de',
  'el resultado de una batalla o de un evento, que es del historial de la Liga: /privacidad lo dice': 'apuestas.a apuestas.b apuestas.ganador apuestas.gente '
    + 'aplaudidas.quien ev_gente.q jurado.lados jurado.nombres jurado.ids jurado.real qg.a qg.b qg.gente vivo_pista.lados sorteo_res.ganador nuevos_agenda.host nuevos_agenda.ids',
  'dura minutos u horas y se vacía sola (y el veto de una sala hace falta para levantarlo)': 'sala.nombres sala_ban.quien sala_voto.contra sala_voto.quien '
    + 'viendo.por viendo.quien vivo.autor antiraid_dev.uid antiraid_ok.uid',
  'no guarda el ID: es la clave del perfil, un nombre o una palabra fija': 'acciones.por acuerdo.a acuerdo.b acuerdo.de cm_permiso.por crew_empuje.a crew_empuje.de '
    + 'crew_inv.de crew_links.por crew_log.por crew_respeto.a crew_respeto.de crews.reps historia_pago.q hora_ped.por inscritos.autor '
    + 'jurado.por libres.a libres.b llegadas.de mi_historia.q mods_ident.a mods_ident.b pasos.por precios.por programado.autor_n repetidos.de seguidores_av.a '
    + 'servidor.de sigue.a sigue.de ulaya_nosabe.q ulaya_uso.u uso.por vdc_aka.de vdc_borr.b vuelve.por vuelven.b',
  'la siembra no la reconoce: la busca por su otra columna (`p`, o `,id,`)': 'foto_video.quien grab_b.nombres grab_b.ids',
  'tabla de paso, renombrada al crearse': 'nuevos_anot2.quien',
};
const QUEDA = Object.fromEntries(Object.entries(MOTIVOS).flatMap(([m, xs]) => xs.split(' ').map((x) => [x, m])));

/** Las sentencias CREATE TABLE de un archivo, aunque estén partidas en varios textos sumados */
function tablasDe(js) {
  const xs = [];
  for (const m of js.matchAll(/CREATE TABLE IF NOT EXISTS (\w+) ?\(/g)) {
    let i = m.index + m[0].length, d = 1;
    while (d && i < js.length) { d += js[i] === '(' ? 1 : js[i] === ')' ? -1 : 0; i++; }
    xs.push([m[1], js.slice(m.index, i).replace(/['"`]\s*\+\s*(?:\/\/[^\n]*\n\s*)*['"`]/g, '').replace(/\\'/g, "'")]);
  }
  return xs;
}

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) { console.log('  ⓘ sin node:sqlite (Node ' + process.version + '): no se prueba'); process.exit(0); }

const A = await import('./avisos.js');
const db = new DatabaseSync(':memory:');
const sql = {
  exec(q, ...ps) {
    const t = String(q).trim();
    if (!ps.length && /;\s*\S/.test(t)) { db.exec(t); return { toArray: () => [] }; }
    const st = db.prepare(t);
    if (/^\s*(SELECT|WITH|PRAGMA)/i.test(t)) { const rows = st.all(...ps); return { toArray: () => rows }; }
    return { toArray: () => [], rowsWritten: Number(st.run(...ps).changes) };
  },
};
const env = { DISCORD_TOKEN: 'x', KV: { get: async () => null, put: async () => {}, delete: async () => {}, list: async () => ({ keys: [], list_complete: true }) },
  CARTAS: { delete: async () => {}, list: async () => ({ objects: [] }), get: async () => null, put: async () => {} } };
globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => [], text: async () => '' });
const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; }, transactionSync: (f) => f() }, blockConcurrencyWhile: async (f) => f() }, env);
await new Promise((r) => setTimeout(r, 0));
const malas = [];
for (const f of readdirSync(aqui).filter((x) => x.endsWith('.js'))) {
  for (const [t, q] of tablasDe(readFileSync(join(aqui, f), 'utf8'))) { try { db.exec(q); } catch (e) { malas.push(f + ' ' + t + ': ' + e.message); } }
}
const YO = '999000000000000001', CLAVE = 'rapera de prueba';
const tablas = sql.exec("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").toArray().map((x) => x.name);
const cols = (t) => sql.exec(`PRAGMA table_info(${t})`).toArray();
sql.exec('DELETE FROM idk'); sql.exec('INSERT INTO idk (id, k, t) VALUES (?, ?, 1)', YO, CLAVE);
let n = 0, puestas = 0;
//: las columnas que pueden guardar a una persona, por su nombre. Una nueva que se llame distinto hay que sumarla acá. `id` no va: en casi
//: todas las tablas es el de un mensaje o el de la fila
const DE_PERSONA = /^(quien\w*|autor\w*|de|para|a|b|q|u|por|por_id|did|uid|usado_por|due[nñ]o|ganador|persona|host|contra)$/;
//: y las que guardan varias, en JSON
const VARIAS = { votos: { [YO]: 'a' }, ids: [YO], gente: [YO], staff: [YO], reps: [YO], lados: [[YO], ['1']], real: [YO], nombres: { [YO]: 'x' } };
for (const t of tablas) {
  if (t === 'idk' || t === 'bajas') continue;
  const cs = cols(t);
  for (const c of cs.filter((x) => /TEXT/i.test(x.type) && (DE_PERSONA.test(x.name) || x.name in VARIAS))) {
    n++;
    const vals = cs.map((x) => (x.name === c.name ? (x.name in VARIAS ? JSON.stringify(VARIAS[x.name]) : YO) : /TEXT/i.test(x.type) ? 'z' + n : n));
    try { sql.exec(`INSERT INTO ${t} (${cs.map((x) => x.name).join(', ')}) VALUES (${cs.map(() => '?').join(', ')})`, ...vals); puestas++; } catch (e) { malas.push(t + '.' + c.name + ': ' + e.message); }
  }
}
const r = await o.olvidar({ quien: YO, clave: CLAVE });
const quedan = [];
for (const t of tablas) {
  if (t === 'bajas') continue;   // la lista de quien pidió salir ES su ID: sin ella se volvería a guardar
  for (const c of cols(t)) {
    if (!/TEXT/i.test(c.type)) continue;
    const k = sql.exec(`SELECT COUNT(*) AS n FROM ${t} WHERE instr(${c.name}, ?) > 0`, YO).toArray()[0].n;
    if (k) quedan.push(t + '.' + c.name);
  }
}
let fallas = 0;
const ok = (c, que, det) => { console.log(`  ${c ? '✅' : '❌'} ${que}`); if (!c) { fallas++; if (det) console.log('      ' + det); } };
console.log('\n── 🗑️ borrar mis datos, tabla por tabla');
ok(tablas.length > 250 && puestas > 200, `${tablas.length} tablas, el ID puesto en ${puestas} columnas`);
ok(!malas.length, 'todas las tablas se pudieron crear y sembrar', malas.join('\n      '));
ok(r && r.status === 200, '`olvidar()` contesta bien');
const nuevas = quedan.filter((x) => !(x in QUEDA)), sobran = Object.keys(QUEDA).filter((x) => !quedan.includes(x));
ok(!nuevas.length, 'su ID no queda en ninguna tabla sin un porqué', 'súmala a `olvidar()`, o a QUEDA con su motivo:\n      ' + nuevas.join('\n      '));
ok(!sobran.length, 'y no hay excepciones de más', sobran.join(', '));
console.log(fallas ? `\n❌ ${fallas} falla(s)\n` : '\n✅ todo bien\n');
process.exit(fallas ? 1 : 0);
