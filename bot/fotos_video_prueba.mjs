// 📸 La prueba de las fotos para los videos (19/12/2026), sobre SQLite de Node con un R2, un KV y una IA de mentira: de quién es,
// quién no puede tener una (la ocultó, pidió salir, la quitó), el filtro, que se borre de verdad, la tarjeta apagada, pasar de
// cuenta, quién la necesita más, y la puerta: sólo el dueño. node bot/fotos_video_prueba.mjs
import { FV_H, Avisos } from './avisos.js';
import * as FV from './fotos_video.js';
import * as MA from './mods_accion.js';
import worker from './worker.js';

let mal = 0, bien = 0;
const ok = (c, t, extra) => { if (c) bien += 1; else { mal += 1; console.log('  🔴 ' + t + (extra !== undefined ? '\n     ' + JSON.stringify(extra).slice(0, 400) : '')); } };

// ── lo puro: lo mismo que el motor (estos casos están también en `cara.py --auto`) ──
ok(FV.plegar('Sin límites 🇵🇪') === 'sinlimites' && FV.plegar('Ñandú 56') === 'nandu56' && FV.plegar('𝐃𝐈𝐎𝐒') === 'dios' && FV.plegar('🇨🇱') === '', 'plegar un nombre');
ok((await FV.claveR2('secreto', 'n:sanito')) === 'motor/fotos/8ebab37ad659887e9180776e48db17b2ef94a9a3.jpg', 'el nombre firmado');
ok(FV.leerTipo('PHOTO') === 'foto' && FV.leerTipo('It is a drawing.') === 'dibujo' && FV.leerTipo('other') === 'otra' && FV.leerTipo('no sé') === '', 'lo que contesta la IA');

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
if (!DatabaseSync) { console.log('  ⓘ sin node:sqlite (Node ' + process.version + '): el objeto no se prueba'); process.exit(mal ? 1 : 0); }

const DLX = '739338101603696681', ANA = '111111111111111111', BEA = '222222222222222222', CAM = '333333333333333333', NUEVA = '444444444444444444';
const JPG = btoa(String.fromCharCode(0xff, 0xd8, 0xff, 0xdb, 0, 4, 1, 2, 0xff, 0xd9));
const LIMPIA = 'SEXUAL=no GORE=no VIOLENCE=no HATE=no DRUGS=no PERSONAL=no';

function objeto() {
  const db = new DatabaseSync(':memory:');
  const sql = { exec(q, ...ps) {
    const st = db.prepare(String(q).trim());
    if (/^\s*(SELECT|WITH|PRAGMA)/i.test(q)) { const rows = st.all(...ps); return { toArray: () => rows }; }
    const r = st.run(...ps);
    return { toArray: () => [], rowsWritten: Number(r.changes) };
  } };
  sql.exec('CREATE TABLE foto_oculta (quien TEXT PRIMARY KEY, t INTEGER NOT NULL)');
  sql.exec('CREATE TABLE bajas (quien TEXT PRIMARY KEY, t INTEGER NOT NULL)');
  sql.exec("CREATE TABLE fotos_carta (quien TEXT, carta TEXT, k TEXT, estado TEXT, pend TEXT, motivo TEXT, t INTEGER, PRIMARY KEY (quien, carta))");
  sql.exec("CREATE TABLE grab_b (ev TEXT, k INTEGER, ids TEXT, nombres TEXT, retirada INTEGER NOT NULL DEFAULT 0)");
  FV.tablas(sql);
  MA.tablas(sql);
  const r2 = new Map(), kv = new Map(), ia = [];
  const o = { sql, r2, kv, ia, dice: LIMPIA, r2Roto: false, redibujos: [], hechos: {},
    datos: { roles_dir: { dir: [{ id: ANA, k: 'ana', n: 'Ana 🇦🇷' }, { id: BEA, k: 'bea', n: 'Bea' }, { id: CAM, k: 'cam', n: 'Cam' }] },
      decidir_lista: { lista: [['Ana 🇦🇷', 'Argentina'], ['Sin Cuenta 🇵🇪', 'Perú'], ['Otro', '']] } },
    leer(k) { return this.datos[k] || null; },
    nombrePor: (id) => (id === DLX ? 'Dlx' : 'otra cuenta'),
    cuentaCambio(q, que, tope) { const k = q + que; this.hechos[k] = (this.hechos[k] || 0) + 1; return this.hechos[k] <= tope; },
    async redibujarFoto(q) { this.redibujos.push(q); },
    async espejarOcultas() { /* KV */ },
  };
  o.env = { DISCORD_TOKEN: 'secreto', FOTOS_SAL: 'sal', TEMPORADA: 't1',
    AI: { run: async (m, p) => { ia.push(p.messages[0].content[0].text.slice(0, 12)); return { response: typeof o.dice === 'function' ? o.dice(p) : o.dice }; } },
    KV: { get: async (k) => { if (o.kvRoto) throw new Error('KV'); return kv.get(k) || null; } },
    CARTAS: { put: async (k, b) => { r2.set(k, b); }, delete: async (k) => { if (o.r2Roto) throw new Error('R2'); r2.delete(k); },
      head: async (k) => (r2.has(k) ? { etag: 'e' + k, size: 9 } : null),
      get: async (k) => (r2.has(k) ? { etag: 'e' + k, size: 9, arrayBuffer: async () => r2.get(k).buffer.slice(r2.get(k).byteOffset, r2.get(k).byteOffset + r2.get(k).byteLength) } : null) } };
  return o;
}
const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const pedir = async (o, d) => (await FV.rutaObjeto(o, { json: async () => Object.assign({ por: DLX }, d) }, FV_H)).json();

// ── subir, de quién es y verla ──
{
  const o = objeto();
  const r = await pedir(o, { op: 'guardar', p: ANA, img: JPG });
  ok(r.ok && r.fotos.length === 1 && r.fotos[0].n === 'Ana 🇦🇷' && r.fotos[0].por === 'Dlx' && !r.fotos[0].tarjeta && o.r2.size === 1
    && [...o.r2.keys()][0] === await FV.claveR2('secreto', ANA), 'se guarda con su nombre firmado, y queda quién la subió', r);
  ok(o.redibujos.length === 0 && !o.sql.exec('SELECT * FROM fotos_carta').toArray().length, 'no toca la tarjeta de nadie');
  const s = await pedir(o, { op: 'guardar', p: 'n:sincuenta', img: JPG });
  ok(s.ok && s.fotos.some((f) => f.p === 'n:sincuenta' && f.n === 'Sin Cuenta 🇵🇪'), 'y a alguien de la Lista que no tiene cuenta', s);
  ok((await pedir(o, { op: 'guardar', p: 'n:nadie', img: JPG })).error === 'nadie' && (await pedir(o, { op: 'guardar', p: '999999999999999999', img: JPG })).error === 'nadie'
    && (await pedir(o, { op: 'guardar', p: 'n:Sin Cuenta', img: JPG })).error === 'nadie', 'sólo alguien de la Lista');
  ok(FV.persona(o, 'n:bea').p === BEA, 'un nombre que ya tiene cuenta va con su ID');
  o.datos.roles_dir.dir.push({ id: NUEVA, k: 'sincuenta', n: 'Sin Cuenta 🇵🇪' });
  const v = await pedir(o, { op: 'guardar', p: NUEVA, img: JPG });
  ok(v.ok && v.fotos.length === 2 && !v.fotos.some((f) => f.p === 'n:sincuenta') && o.r2.size === 2, 'cuando se hace la cuenta, la de su nombre se va');
  ok((await pedir(o, { op: 'guardar', p: ANA, img: 'aG9sYQ==' })).error === 'no es una imagen', 'lo que no es una imagen, no');
  const log = o.sql.exec("SELECT que, por FROM foto_video_log WHERE p = ?", ANA).toArray();
  await pedir(o, { op: 'quitar', p: ANA });
  ok(log.length === 1 && log[0].que === 'subio' && log[0].por === DLX && !o.r2.has(await FV.claveR2('secreto', ANA))
    && o.sql.exec('SELECT que FROM foto_video_log WHERE p = ?', ANA).toArray().length === 2, 'quitarla la borra de R2 y queda anotado');
}
// ── quién no puede tener una ──
{
  const o = objeto();
  o.sql.exec('INSERT INTO foto_oculta VALUES (?, 1)', ANA);
  ok((await pedir(o, { op: 'guardar', p: ANA, img: JPG })).error === 'oculta' && o.ia.length === 0 && !o.r2.size, 'quien ocultó su foto, no (ni se gasta la IA)');
  o.kv.set('olvido:' + BEA, '{}');
  ok((await pedir(o, { op: 'guardar', p: BEA, img: JPG })).error === 'baja', 'quien pidió borrar sus datos, no');
  o.sql.exec('INSERT INTO bajas VALUES (?, 1)', CAM);
  ok((await pedir(o, { op: 'guardar', p: CAM, img: JPG })).error === 'baja' && !o.r2.size, 'ni con la baja anotada sólo en el objeto');
  const q = objeto();
  q.kvRoto = true;
  ok((await pedir(q, { op: 'guardar', p: ANA, img: JPG })).error === 'no_se' && !q.r2.size, 'si no se sabe si pidió salir, no se sube');
  // la oculta mientras la IA la está mirando
  const w = objeto();
  w.dice = () => { w.sql.exec('INSERT INTO foto_oculta VALUES (?, 1)', ANA); return LIMPIA; };
  ok((await pedir(w, { op: 'guardar', p: ANA, img: JPG })).error === 'oculta' && !w.r2.size && !w.sql.exec('SELECT * FROM foto_video').toArray().length, 'si la oculta en el medio, no queda nada');
}
// ── el filtro ──
{
  const o = objeto();
  o.dice = LIMPIA.replace('GORE=no', 'GORE=yes');
  const r = await pedir(o, { op: 'guardar', p: ANA, img: JPG, confirmo: true });
  ok(r.error === 'filtro' && /sangre/.test(r.texto) && !o.r2.size, 'un «sí» no entra ni confirmando', r);
  o.dice = LIMPIA.replace('DRUGS=no', 'DRUGS=maybe');
  const c = await pedir(o, { op: 'guardar', p: ANA, img: JPG });
  ok(c.error === 'confirmar' && /drogas/.test(c.texto) && !o.r2.size, 'un «quizás» lo mira Dlx');
  ok((await pedir(o, { op: 'guardar', p: ANA, img: JPG, confirmo: true })).fotos[0].filtro === 'confirmada', 'y entra si lo confirma');
}
// ── la tarjeta, aparte y apagada ──
{
  const o = objeto();
  await pedir(o, { op: 'guardar', p: ANA, img: JPG });
  o.sql.exec("INSERT INTO fotos_carta VALUES (?, 'pais', 'ana', 'ok', '', '', 1)", ANA);
  o.r2.set(FV_H.claveFoto(o.env, 'ana', 'pais'), bytes(JPG));
  const r = await pedir(o, { op: 'tarjeta', p: ANA, si: true });
  ok(r.fotos[0].tarjeta && o.r2.has(FV_H.claveFoto(o.env, 'ana', 'temporada')) && o.redibujos.length === 1
    && o.sql.exec('SELECT cartas FROM foto_video').toArray()[0].cartas === 'temporada,competitivo,servidor', 'prendida: va en las que él no eligió', r);
  await pedir(o, { op: 'quitar', p: ANA });
  ok(!o.r2.has(FV_H.claveFoto(o.env, 'ana', 'temporada')) && o.r2.has(FV_H.claveFoto(o.env, 'ana', 'pais')) && o.r2.size === 1, 'al quitarla se va de la tarjeta, y la que él eligió queda');
  await pedir(o, { op: 'guardar', p: 'n:otro', img: JPG });
  ok((await pedir(o, { op: 'tarjeta', p: 'n:otro', si: true })).error === 'sin_tarjeta', 'sin cuenta no hay tarjeta');
}
// ── él la quita, la oculta o pide borrar sus datos: por el camino de verdad (`miFoto()`) ──
{
  const o = objeto();
  o.miFoto = Avisos.prototype.miFoto.bind(o);
  const yo = async (d) => (await o.miFoto(Object.assign({ quien: ANA }, d))).json();
  ok((await yo({})).video === null, 'sin foto no hay nada que mostrarle');
  await pedir(o, { op: 'guardar', p: ANA, img: JPG });
  ok((await yo({})).video.t > 0, 'se entera de que hay una');
  ok((await yo({ video: false })).video.no === true && !o.r2.size, 'la quita él');
  ok((await pedir(o, { op: 'guardar', p: ANA, img: JPG })).error === 'la_quito', 'y no se le puede poner otra');
  ok((await yo({ video: true })).video === null && (await pedir(o, { op: 'guardar', p: ANA, img: JPG })).ok, 'salvo que lo vuelva a permitir');
  ok((await yo({ ocultar: true })).oculta && !o.r2.size, 'ocultar su foto también la borra');
  const q = objeto();
  await pedir(q, { op: 'guardar', p: BEA, img: JPG });
  q.sql.exec("UPDATE foto_video SET p = 'n:bea', quien = ''");
  await pedir(q, { op: 'guardar', p: ANA, img: JPG });
  await FV.olvidar(q, BEA, 'bea', FV_H);
  ok(q.sql.exec('SELECT p FROM foto_video').toArray().map((x) => x.p).join() === ANA && !q.sql.exec('SELECT * FROM foto_video_log WHERE p != ?', ANA).toArray().length, '/borrar-mis-datos: también la que estaba por su nombre, y sólo la suya');
  q.r2Roto = true;
  await FV.olvidar(q, ANA, 'ana', FV_H);
  ok(q.r2.size > 0 && q.sql.exec('SELECT * FROM foto_video_resto').toArray().length === 1, 'si R2 no contesta queda anotado lo que falta borrar');
  q.r2Roto = false;
  await pedir(q, { op: 'ver' });
  ok(!q.r2.has(await FV.claveR2('secreto', ANA)) && !q.sql.exec('SELECT * FROM foto_video_resto').toArray().length, 'y se borra a la próxima');
}
// ── otra cuenta ──
{
  const o = objeto();
  await pedir(o, { op: 'guardar', p: ANA, img: JPG });
  await FV.mudar(o, ANA, NUEVA, FV_H);
  ok([...o.r2.keys()].join() === await FV.claveR2('secreto', NUEVA) && o.sql.exec('SELECT p, quien FROM foto_video').toArray()[0].quien === NUEVA, 'pasar de cuenta: la foto va con él');
}
// ── quién la necesita más ──
{
  const o = objeto();
  const b = (ids, ns, r = 0) => o.sql.exec('INSERT INTO grab_b VALUES (?, ?, ?, ?, ?)', 'e', 1, ',' + ids.join(',') + ',', JSON.stringify(ns), r);
  b([ANA, BEA], ['Ana', 'Bea']); b([ANA], ['Ana', 'Sin Cuenta']); b([ANA], ['Ana', 'Sin Cuenta']); b([BEA, CAM], ['La Bea', 'Otro']); b([CAM], ['Cam'], 1); b([BEA], ['Bea']);
  ok(FV.seguido(o).map(([x, n]) => x.p + n).join() === [ANA + 3, BEA + 3, 'n:sincuenta2', CAM + 1].join(), 'cuántas batallas grabadas tiene cada uno, sin contar dos veces un AKA', FV.seguido(o));
  o.r2.set(FV_H.claveFoto(o.env, 'ana'), bytes(JPG));
  o.r2.set(FV_H.claveFoto(o.env, 'bea'), bytes(JPG));
  let v = await pedir(o, { op: 'ver' });
  ok(v.sin_mirar === 2 && v.faltan.map((x) => x.p + x.tipo).join() === 'n:sincuentasilueta,' + CAM + 'silueta', 'sin foto de la Liga: silueta; las que tienen esperan que se miren', v);
  let n = 0;
  o.dice = () => (n++ ? 'DRAWING' : 'PHOTO');
  v = await pedir(o, { op: 'mirar' });
  ok(v.miradas === 2 && v.sin_mirar === 0 && v.faltan[0].p === BEA && v.faltan[0].tipo === 'dibujo' && !v.faltan.some((x) => x.p === ANA), 'la que es un dibujo sube al principio, y la que es su cara sale', v);
  const antes = o.ia.length;
  await pedir(o, { op: 'mirar' });
  ok(o.ia.length === antes, 'cada foto se pregunta una vez');
}
// ── la puerta ──
{
  const llego = [];
  const env = { AVISOS: { idFromName: () => 1, get: () => ({ fetch: async (u, i) => { llego.push(JSON.parse(i.body)); return new Response('{"ok":true}'); } }) } };
  const va = (quien, cuerpo = '{"op":"ver","por":"1"}', method = 'POST') => FV.ruta(new Request('https://x/fotos-video', { method, body: method === 'POST' ? cuerpo : undefined }), env, async () => quien, DLX);
  const warn = console.warn; console.warn = () => {};
  ok((await va('')).status === 401 && (await va(ANA)).status === 403 && (await va(DLX, '', 'GET')).status === 405 && !llego.length, 'sin sesión 401, otra cuenta 403: al objeto no le llega nada');
  console.warn = warn;
  ok((await va(DLX)).status === 200 && llego[0].por === DLX, 'el dueño pasa, y quién la sube lo dice la sesión y no la página');
  const w = await worker.fetch(new Request('https://x/fotos-video', { method: 'POST', body: '{}' }), env, { waitUntil() {} });
  ok(w.status === 401, 'y está enchufada en el Worker', w.status);
}

console.log((mal ? '🔴 ' : '✅ ') + 'fotos para los videos: ' + bien + ' bien, ' + mal + ' mal');
process.exit(mal ? 1 : 0);
