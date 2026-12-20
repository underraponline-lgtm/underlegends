// 🗑️ QUIEN PIDIÓ SALIR, EN EL OBJETO (19/12/2026), SIN RED Y CON UNA PERSONA INVENTADA.
//
//     node bot/bajas_prueba.mjs
//
// Lo de los archivos y KV lo prueba `python bot/bajas.py --auto`; acá, `olvidar()`, `esBaja()`, `autorDe()` y `bajasSync()` de
// bot/avisos.js. Con Node 20 (CI) no hay node:sqlite: sólo se mira que lo que guarda mensajes pregunte por las bajas.
import { webcrypto } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

if (!globalThis.crypto) globalThis.crypto = webcrypto;
const aqui = dirname(fileURLToPath(import.meta.url));
let fallas = 0;
const ok = (c, que, det) => {
  console.log(`  ${c ? '✅' : '❌'} ${que}`);
  if (!c) { fallas++; if (det !== undefined) console.log('      ' + String(det).slice(0, 400)); }
};
console.log('\n── 🗑️ quien pidió salir, en el objeto');

// ── cada lugar que guarda lo que alguien escribió pregunta antes
{
  const js = readFileSync(join(aqui, 'avisos.js'), 'utf8');
  const trozo = (a) => { const i = js.indexOf(a); return i < 0 ? '' : js.slice(i, js.indexOf('\n  }\n', i)); };
  ok(/esBaja\(m\.author && m\.author\.id\)/.test(trozo('  async inscripciones(ahora) {')), 'las inscripciones preguntan por las bajas');
  ok(trozo('  async veredictos(ahora) {').includes('this.autorDe(') && trozo('  veredictosVivo(d) {').includes('this.autorDe('), 'los dos lectores de veredictos guardan el autor con `autorDe()`');
  ok(trozo('  chatsCiclo(d) {').includes('this.esBaja('), 'y los mensajes marcados de los chats, también');
}

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) {
  console.log('  ⓘ sin node:sqlite (Node ' + process.version + '): el objeto no se prueba');
} else {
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
  const claves = new Set();
  const env = { DISCORD_TOKEN: 'x', KV: { get: async () => null, put: async () => {}, delete: async () => {},
    list: async ({ prefix }) => ({ keys: [...claves].map((x) => ({ name: prefix + x })), list_complete: true }) },
  CARTAS: { delete: async () => {} } };
  const o = new A.Avisos({ storage: { sql, setAlarm() {}, getAlarm() { return null; }, transactionSync: (f) => f() }, blockConcurrencyWhile: async (f) => f() }, env);
  await new Promise((r) => setTimeout(r, 0));
  const YO = '999000000000000001', OTRA = '999000000000000003', JUEZ2 = '999000000000000004';
  const C = '900000000000000010', G = '900000000000000011';
  const ahora = Date.now(), iso = new Date(ahora - 60000).toISOString();
  const cuantos = (t, c, v) => sql.exec(`SELECT COUNT(*) AS n FROM ${t} WHERE ${c} = ?`, v).toArray()[0].n;
  const real = globalThis.fetch;
  let msgs = [];
  globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => msgs });
  try {
    o.guardar('canales', { inscripciones: [{ id: C, sv: 'FFA', nombre: 'inscripciones' }], veredictos: [{ id: C, sv: 'FFA', g: G }] });
    sql.exec("INSERT INTO vivo (id, canal, sv, g, autor, pub, ed, texto, visto, men) VALUES ('1', ?, 'FFA', ?, '', ?, ?, 'x', ?, '')", C, G, ahora, ahora, ahora);
    const m = (id, quien, texto) => ({ id, author: { id: quien, username: 'u' + id }, content: texto, timestamp: iso, mentions: [], mention_roles: [] });
    msgs = [m('11', YO, 'Rapera Prueba'), m('12', OTRA, 'Otra Prueba')];
    await o.inscripciones(ahora);
    o.veredictosVivo({ ev: [{ t: 'c', id: '70021', canal: C, autor: YO, pub: ahora, ed: ahora, texto: 'MATS' }, { t: 'c', id: '70022', canal: C, autor: JUEZ2, pub: ahora, ed: ahora, texto: 'MATS' }] });
    const viejo = ahora - 20 * 86400000;
    sql.exec("INSERT INTO veredictos_hist (id, canal, sv, autor, pub, ed, texto, visto) VALUES ('70020', ?, 'FFA', ?, ?, ?, 'AGUS', ?)", C, YO, viejo, viejo, viejo);
    const marca = (id, autor) => ({ sv: 'FFA', g: G, c: C, id, autor, n: 'x', k: '', t: ahora, texto: 'evento falso', motivo: 'evento falso' });
    o.chatsCiclo({ dia: '2026-12-19', marcados: [marca('31111', YO), marca('32222', OTRA)] });
    sql.exec("INSERT INTO perfil_mio (quien, k, frase, emb, t) VALUES (?, 'p', 'mi frase', '[]', 1)", YO);
    ok(cuantos('inscritos', 'autor_id', YO) === 1 && cuantos('veredictos_hist', 'autor', YO) === 2 && o.leer('chats').marcados.length === 2, 'antes de pedirlo, está todo');

    await o.olvidar({ quien: YO });
    ok(cuantos('inscritos', 'autor_id', YO) === 0 && cuantos('inscritos', 'autor_id', OTRA) === 1, 'su inscripción se va y la de otra persona queda');
    ok(['veredictos', 'veredictos_ver', 'veredictos_hist'].every((t) => cuantos(t, 'autor', YO) === 0), 'su ID sale de los veredictos');
    const hist = sql.exec("SELECT id, autor, texto FROM veredictos_hist ORDER BY id").toArray();
    ok(hist.length === 2 && /^x[0-9a-f]{16}$/.test(hist[0].autor) && hist[0].texto === 'MATS' && hist[1].autor === JUEZ2,
      'el voto de esa noche sigue contando, con un código; la versión de hace 20 días se borra', JSON.stringify(hist));
    ok(o.leer('chats').marcados.length === 1 && o.leer('chats').marcados[0].autor === OTRA, 'sus mensajes marcados se van');
    ok(cuantos('perfil_mio', 'quien', YO) === 0, 'y la frase de su perfil');

    // y lo que escriba después no se guarda
    msgs = [m('13', YO, 'Rapera Prueba otra vez'), m('14', OTRA, 'Otra Prueba 2')];
    await o.inscripciones(ahora);
    ok(cuantos('inscritos', 'autor_id', YO) === 0 && cuantos('inscritos', 'id', '13') === 0 && cuantos('inscritos', 'id', '14') === 1, 'si se vuelve a anotar, no se guarda');
    o.veredictosVivo({ ev: [{ t: 'c', id: '70023', canal: C, autor: YO, pub: ahora, ed: ahora, texto: 'AGUS' }] });
    ok(sql.exec("SELECT autor FROM veredictos WHERE id = '70023'").toArray()[0].autor === hist[0].autor, 'si vota de jurado, el voto va con el mismo código (uno por jurado) y sin su ID');
    o.chatsCiclo({ dia: '2026-12-19', marcados: [marca('33333', YO)] });
    ok(!o.leer('chats').marcados.some((x) => x.autor === YO), 'ni se marca lo que escribe');

    // la copia contra KV
    const DE_PC = '999000000000000005';
    sql.exec("INSERT INTO inscritos (id, canal, sv, autor_id, autor, pub, ed, texto) VALUES ('15', ?, 'FFA', ?, 'u', ?, ?, 'hola')", C, DE_PC, ahora, ahora);
    claves.add(YO); claves.add(DE_PC);
    const r1 = await o.bajasSync(ahora);
    ok(r1.nuevas === 1 && o.esBaja(DE_PC) && cuantos('inscritos', 'autor_id', DE_PC) === 0, 'una baja anotada desde la PC llega sola y se borra lo suyo', JSON.stringify(r1));
    claves.delete(YO);
    const r2 = await o.bajasSync(ahora + 60000);
    ok(r2.vuelven === 0 && o.esBaja(YO), 'una baja de hace un minuto no se saca aunque KV todavía no la muestre');
    const r3 = await o.bajasSync(ahora + 3600000);
    ok(r3.vuelven === 1 && !o.esBaja(YO) && o.esBaja(DE_PC), 'quien vuelve a la Liga se vuelve a guardar');
  } finally { globalThis.fetch = real; }
}
console.log(fallas ? `\n❌ ${fallas} falla(s)\n` : '\n✅ todo bien\n');
process.exit(fallas ? 1 : 0);
