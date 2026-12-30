// 🔎 LOS PROBADORES DE LA PÁGINA (26/12/2026). Dlx: «eso de los beta testers dame la opción para añadirlo a mi dashboard».
//
// QUÉ ES: unas 15 personas en tres grupos que entran por turnos (si entran todos el primer día, nadie vuelve a ver la página con
// ojos nuevos). Cada una recibe tareas de a una («encuentra el próximo evento») y contesta si pudo. Con eso se ve dónde se traba la
// gente: qué tarea casi nadie logra, cuánto tarda, en qué página se quedó y qué escribió.
//
// 🔌 APAGADO Y VACÍO DE FÁBRICA: no hay probador hasta que Dlx o un admin lo añade, y un grupo sin fechas está cerrado.
// ✋ ACEPTA LA PERSONA, no Dlx: hasta que toca «Quiero probar» no se le anota nada, y se sale cuando quiere.
// 🔴 EL BOT NO LE ESCRIBE A NADIE. La invitación la copia Dlx del Dashboard y la manda él. El premio tampoco se entrega solo: queda
//    anotado como «le toca» para quien terminó las tareas (las haya logrado o no: se premia terminar, no opinar bien).
// 🔒 QUIÉNES SON Y QUÉ ESCRIBIERON VIVE SÓLO ACÁ, en el objeto: ni en `datos/`, ni en KV, ni en los registros. Lo ven Dlx y los
//    admins (`esDelPanel()`: el rol, no la tabla de permisos que se edita). A cada probador, sólo lo suyo.
// 💸 SE GUARDA SÓLO AL TOCAR UN BOTÓN. Por probador: una fila suya, una por tarea (máximo `MAX_TAREAS`) y hasta `NOTAS_DIA` notas por
//    día, con tope de `NOTAS_TOTAL` en toda la prueba. El tiempo se cuenta en el navegador y viaja con la respuesta. Nada de KV. Lo que
//    ve el probador viaja en `/api/avisos/racha` (`prob`), que la página ya pide si entró: ni un pedido más por visita.

// 📣 Y LA PRUEBA ABIERTA A TODOS (30/12/2026). Dlx: «tendríamos que lanzarlo públicamente y hacer que lo de las tareas y exámenes». Un cuarto
//    grupo, `PUBLICO`, al que entra solo quien está verificado y toca «Quiero probar». Apagada de fábrica, la prende sólo Dlx. Se gana
//    con el examen: 9 de 10, el Pase Premium; desde 5, un Star Dragon. Sin tope de fábrica («que todos tengan la oportunidad»); si Dlx le
//    pone uno (`publica.premios`), es para los primeros que pasan, y a quien él invitó se le da siempre.

import * as EX from './examen_probadores.js';
import * as ENC from './encuesta_probadores.js';

export const GRUPOS = [1, 2, 3];
//: el grupo de los que entran solos, y cuántos Premium se reparten entre ellos si no se dice otra cosa
export const { PUBLICO, PREMIOS } = EX;
//: cuánta gente puede entrar sola
export const MAX_PUBLICO = 300;
export const MAX_GENTE = 30;
export const MAX_TAREAS = 12;
export const NOTAS_DIA = 10;
export const NOTAS_TOTAL = 40;
//: 🐞 lo que falla en la versión aparte (`falla()`): cuántas puede contar cada quien por día, y en total
export const FALLAS_DIA = 30;
export const FALLAS_TOTAL = 300;
//: una prueba no dura más que esto: unas fechas mal puestas no la dejan abierta meses
export const MAX_DIAS = 45;
//: lo que respondieron se borra solo a los 200 días (lo dice /privacidad)
export const GUARDA_DIAS = 200;
//: toques por persona cada diez minutos
export const TOPE = 40;
export const VENTANA_MS = 10 * 60000;
//: lo máximo que cuenta una tarea: más es una pestaña olvidada
const MAX_SEG = 3600;
const DIA_MS = 86400000;
const QUIEN = /^[0-9]{5,25}$/;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const ROLES = ['owner', 'admin'];

/** ¿Es alguien que puede ver y manejar esto? Dlx y los admins: por el rol, aunque la tabla de permisos cambie. */
export const esDelPanel = (roles) => Array.isArray(roles) && roles.some((r) => ROLES.includes(r));

// 🧭 CÓMO SE COMPRUEBA UNA TAREA: la página ya guarda qué parte abre cada quien con su cuenta (bot/pasos.js, «eventos:· abre»). Con eso
// se sabe si LLEGÓ a la parte donde está la respuesta, no si la entendió: por eso se muestra al lado de lo que dijo y no lo corrige.
export const SENALES = [['eventos', 'Eventos'], ['llave', 'una llave'], ['ranking', 'el Ranking'], ['perfil', 'un perfil'], ['tarjetas', 'Tarjetas'],
  ['inventario', 'el Inventario'], ['reels', 'Videos'], ['ligas', 'Ligas'], ['competencias', 'Competencias'], ['salon', 'el Salón de la fama'],
  ['pase', 'el Pase'], ['tienda', 'la Tienda'], ['crews', 'Crews'], ['socios', 'Socios'], ['plazas', 'Plazas'], ['publicaciones', 'Publicaciones'],
  ['guia', 'la Guía'], ['cuenta', 'Tu cuenta']];
const SENAL = new Set(SENALES.map((x) => x[0]));

// 📋 LAS DE FÁBRICA, sacadas de lo que hoy cuesta: la llave que no se encuentra, Temporada contra Competitivo, Tarjetas escondida en la
// tira de arriba, el Inventario, los Puntos de Tienda. Dichas como un pedido, sin decir dónde está: si lo dijera no se probaría nada.
export const DE_FABRICA = [
  { id: 'proximo', t: 'Encuentra cuándo es el próximo evento de tu servidor.', s: 'eventos' },
  { id: 'anotarte', t: 'Busca cómo anotarte a un evento. No hace falta que te anotes.', s: 'eventos' },
  { id: 'llave', t: 'Abre la llave del último evento que terminó y mira quién ganó.', s: 'llave' },
  { id: 'puesto', t: 'Encuentra en qué puesto de la Temporada estás.', s: 'ranking' },
  { id: 'dos', t: 'Encuentra dónde se explica la diferencia entre la Temporada y el Competitivo.', s: '' },
  { id: 'tarjeta', t: 'Cambia algo de tu tarjeta: el fondo, el marco o la foto.', s: 'inventario' },
  { id: 'video', t: 'Encuentra una batalla en video, tuya o de alguien que conozcas.', s: 'reels' },
  { id: 'puntos', t: 'Averigua para qué sirven los Puntos de Tienda y cuántos tienes.', s: 'tienda' },
];

const texto = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/[`<>@]/g, '')
  .replace(/[0-9]{15,}/g, '').replace(/\s+/g, ' ').trim().slice(0, n).trim();
//: la página donde estaba: sólo el nombre de la parte, nunca una dirección entera (diría el perfil de quién miraba)
const pagina = (s) => (/^[a-z0-9-]{1,20}$/.test(String(s || '')) ? String(s) : '');
const diaET = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t));
const fechaReal = (s) => { const t = Date.parse(s + 'T12:00:00Z'); return FECHA.test(s) && Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === s; };
const diasEntre = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / DIA_MS);

export function tablas(sql) {
  sql.exec("CREATE TABLE IF NOT EXISTS prob_gente (quien TEXT PRIMARY KEY, grupo INTEGER NOT NULL, alta INTEGER NOT NULL, "
    + 'acepto INTEGER NOT NULL DEFAULT 0, salio INTEGER NOT NULL DEFAULT 0, termino INTEGER NOT NULL DEFAULT 0, ini INTEGER NOT NULL DEFAULT 0, '
    + 'premio INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID');
  sql.exec("CREATE TABLE IF NOT EXISTS prob_tarea (quien TEXT NOT NULL, tarea TEXT NOT NULL, ini INTEGER NOT NULL, fin INTEGER NOT NULL, res TEXT NOT NULL, "
    + "seg INTEGER NOT NULL DEFAULT 0, pag TEXT NOT NULL DEFAULT '', PRIMARY KEY (quien, tarea)) WITHOUT ROWID");
  sql.exec("CREATE TABLE IF NOT EXISTS prob_nota (i INTEGER PRIMARY KEY, quien TEXT NOT NULL, tarea TEXT NOT NULL, t INTEGER NOT NULL, tipo TEXT NOT NULL, "
    + "pag TEXT NOT NULL DEFAULT '', tx TEXT NOT NULL)");
  sql.exec('CREATE TABLE IF NOT EXISTS prob_falla (i INTEGER PRIMARY KEY, quien TEXT NOT NULL, ruta TEXT NOT NULL, t INTEGER NOT NULL, tx TEXT NOT NULL, '
    + 'listo INTEGER NOT NULL DEFAULT 0)');
  EX.tablas(sql);
  ENC.tablas(sql);
}

const uno = (o, sql, ...x) => o.sql.exec(sql, ...x).toArray()[0] || null;
const todos = (o, sql, ...x) => o.sql.exec(sql, ...x).toArray();
const genteDe = (o, quien) => uno(o, 'SELECT * FROM prob_gente WHERE quien = ?', String(quien || ''));

/** `{grupos: {1: {desde, hasta}, …}, tareas: [{id, t, s}]}`. Sin nada guardado: los tres cerrados y las tareas de fábrica. */
export function config(o) {
  const c = o.leer('probadores') || {};
  const grupos = {};
  for (const g of GRUPOS) { const x = (c.grupos || {})[g] || {}; grupos[g] = { desde: x.desde || '', hasta: x.hasta || '' }; }
  // apagarla no saca a nadie: quien ya entró sigue hasta el último día. `si` sólo dice si entra gente nueva
  const P = c.publica || {};
  grupos[PUBLICO] = { desde: P.desde || '', hasta: P.hasta || '' };
  return { grupos, tareas: Array.isArray(c.tareas) && c.tareas.length ? c.tareas : DE_FABRICA };
}

/** ¿Está abierto ese grupo hoy? Los dos días incluidos, en hora del este. Sin fechas, cerrado. */
export function abierto(c, grupo, ahora = Date.now()) {
  const g = c.grupos[grupo], hoy = diaET(ahora);
  return !!(g && g.desde && g.hasta && g.desde <= hoy && hoy <= g.hasta);
}

/** 📣 `{si, desde, hasta, premios, dados, quedan}` de la prueba abierta a todos. `premios` en 0, sin tope (y `quedan`, 1). `dados` se cuenta al entregar: así no se cuenta en cada visita */
export function publica(o) {
  const x = (o.leer('probadores') || {}).publica || {}, premios = Number.isInteger(x.premios) ? x.premios : PREMIOS, dados = Number(x.dados) || 0;
  return { si: x.si ? 1 : 0, desde: x.desde || '', hasta: x.hasta || '', premios, dados, quedan: premios ? Math.max(0, premios - dados) : 1 };
}
//: ¿entra gente nueva ahora? Prendida, en sus días y con premios por dar: sin ellos la invitación prometería algo que ya no hay
const entran = (o, c, ahora) => { const P = publica(o); return !!(P.si && P.quedan && abierto(c, PUBLICO, ahora)); };
//: lo que promete la invitación, con los números de ahora
const invita = (o) => { const P = publica(o), x = EX.config(o); return Object.assign({ pub: 1, hasta: P.hasta, ex: { n: x.n, pasa: x.pasa, esc: EX.escala(x), pts: x.puntos } }, P.premios ? { quedan: P.quedan } : {}); };
//: verificado y con nombre en la Liga: sin eso no hay a quién guardarle el premio
const conoce = (o, q) => !!((o.claveDe && o.claveDe(q)) || nombres(o).has(q));
//: a quien se le pasó el turno de su grupo sin terminar, y la prueba está abierta a todos, le vale la de todos
const grupoDe = (o, c, p, ahora) => (p.grupo !== PUBLICO && !p.termino && !abierto(c, p.grupo, ahora) && entran(o, c, ahora) ? PUBLICO : p.grupo);

/**
 * 🚪 EL ENGANCHE PARA LA VERSIÓN NUEVA. ¿Le toca a esta persona ver lo que todavía no es de todos? Sólo si la añadieron, aceptó, no se
 * salió y su grupo está abierto. Es lo que hay que preguntar en el Worker antes de contestar algo nuevo; en la página, `esProbador()`
 * de web/src/probador.jsx. ⚠️ `?prev=` no sirve para esto: es un interruptor del navegador, lo prende cualquiera que sepa el nombre.
 */
export function esProbador(o, quien, ahora = Date.now()) {
  if (!QUIEN.test(String(quien || ''))) return false;
  const p = genteDe(o, quien);
  if (!p || !p.acepto || p.salio) return false;
  const c = config(o);
  return abierto(c, grupoDe(o, c, p, ahora), ahora);
}

// 🚪 QUIÉN VE LA VERSIÓN APARTE (Dlx, 27/12/2026: «abrimos lo que son beta testers… equipo del staff de la página web y también a los
// patrocinadores y a mí también. La nueva versión aparte»). Cuatro puertas que se abren por turnos, cada una con su interruptor en el
// Dashboard. CERRADAS DE FÁBRICA, también la de Dlx: mientras no haya nada que mostrar, a nadie le viaja nada.
// ⚠️ Es sólo qué página se DIBUJA: los archivos de la página son públicos, así que lo que sea secreto no va ahí.
export const PUERTAS = ['yo', 'staff', 'probadores', 'socios'];
export const puertas = (o) => { const x = (o.leer('probadores') || {}).nueva || {}; return Object.fromEntries(PUERTAS.map((k) => [k, x[k] ? 1 : 0])); };

/** `1` si a esta persona le toca la versión aparte, o `undefined` (así no viaja). Va en `/api/avisos/racha` (`nueva`). `roles`: los del panel, o una
 * función que los trae: sólo se piden si esa puerta está abierta. `maneja`: si es dueño o staff de un servidor en su panel (28/12/2026: la
 * puerta de los socios sólo miraba el emblema Representante, que no tenía nadie, y el dueño no entraba). */
export function veNueva(o, quien, { dueno = '', roles = [], maneja = null, ahora = Date.now() } = {}) {
  const q = String(quien || '');
  if (!QUIEN.test(q)) return undefined;
  const p = puertas(o);
  if (!PUERTAS.some((k) => p[k])) return undefined;
  const si = (p.yo && q === String(dueno)) || (p.staff && (typeof roles === 'function' ? roles() : roles).length > 0) || (p.probadores && esProbador(o, q, ahora))
    || (p.socios && typeof maneja === 'function' && maneja())
    || (p.socios && Object.values(o.leer('socio_repre') || {}).some((xs) => (Array.isArray(xs) ? xs : []).some((y) => String((y && y.id) || '') === q)));
  return si ? 1 : undefined;
}

//: terminó sus tareas, no se salió, y su grupo está abierto o cerró hace poco; si el examen tiene último día, hasta ése (y diez minutos: a quien lo
// empezó a las 11:55 PM no se le corta en el medio)
const puedeRendir = (o, c, p, ahora) => {
  const g = c.grupos[p.grupo], hoy = diaET(ahora), ult = EX.config(o).cierra;
  return !!(p.acepto && !p.salio && p.termino && g && g.hasta && (!g.desde || g.desde <= hoy) && (ult ? diaET(ahora - 10 * 60000) <= ult : diasEntre(g.hasta, hoy) <= EX.GRACIA));
};

const hechas = (o, quien) => new Set(todos(o, 'SELECT tarea FROM prob_tarea WHERE quien = ?', String(quien)).map((x) => x.tarea));

/**
 * 👤 LO QUE VE CADA QUIEN, en `/api/avisos/racha` (`prob`). `undefined` si no lo añadieron: así no viaja nada para el resto.
 *   {e: 'cerrado', d}  añadido, y su grupo todavía no abre · {e: 'paso'} ya cerró (las dos, sólo a quien entra por la invitación)
 *   {e: 'invitado', n} abierto y sin aceptar · {e: 'salio'} se salió · {e: 'listo', n} terminó
 *   {e: 'va', i, n, id, t, s} su tarea de ahora: la `i` de `n`; `s`, en qué parte de la página está la respuesta (para preguntar si la abrió)
 *   {e: 'invitado', n, pub: 1, quedan, hasta, ex} la prueba abierta a todos, a quien no estaba invitado: `quedan` sólo si hay tope, `ex` con
 *   cuántas se gana cada cosa · {e: 'sinver'} abierta, y falta verificarse
 * Con el examen prendido, `listo` trae además `ex` (bot/examen_probadores.js, `tuyo()`), y ahí `sin`: pasó y no hay Premium guardado (1: ya se
 * habían repartido; 2: se lo tiene que dar Dlx). {e: 'agotado'}: se repartieron antes de que lo empezara.
 */
export function tuyo(o, quien, ahora = Date.now()) {
  if (!QUIEN.test(String(quien || ''))) return undefined;
  const p = genteDe(o, quien), c = config(o);
  if (!p) {
    if (!entran(o, c, ahora)) return undefined;
    return conoce(o, String(quien)) ? Object.assign({ e: 'invitado', n: c.tareas.length }, invita(o)) : { e: 'sinver' };
  }
  const grupo = grupoDe(o, c, p, ahora), pub = grupo === PUBLICO;
  // 🎓 quien terminó sus tareas ve su examen (`ex`), también unos días después de cerrar su grupo
  const listo = () => {
    let ex = EX.tuyo(o, quien, ahora);
    // ya tiene su premio (Dlx se lo dio por terminar, cuando el examen no estaba): no se le pide otra cosa
    if (ex && p.premio && ex.e !== 'paso') ex = undefined;
    if (ex && ex.e === 'paso' && !p.premio) ex.sin = pub && !publica(o).quedan ? 1 : 2;
    if (ex && pub && ['rendir', 'manana', 'pronto'].includes(ex.e) && !publica(o).quedan) ex = { e: 'agotado' };
    // 📋 primero, qué le pareció la página: sin eso el examen no empieza (bot/encuesta_probadores.js)
    if (ex && ex.e === 'rendir' && !ENC.hecha(o, quien)) ex.enc = ENC.PREGUNTAS;
    return Object.assign({ e: 'listo', n: c.tareas.length }, pub ? { pub: 1 } : {}, ex ? { ex } : {});
  };
  if (!abierto(c, grupo, ahora)) {
    const g = c.grupos[grupo];
    const hoy = diaET(ahora);
    if (puedeRendir(o, c, p, ahora)) { const x = listo(); if (x.ex) return x; }
    return g.hasta && g.hasta < hoy ? { e: 'paso' } : { e: 'cerrado', d: g.desde > hoy ? g.desde : '' };
  }
  const n = c.tareas.length;
  if (p.salio) return { e: 'salio' };
  if (!p.acepto) return Object.assign({ e: 'invitado', n }, pub ? invita(o) : {});
  if (p.termino) return listo();
  const ya = hechas(o, quien);
  const k = c.tareas.findIndex((t) => !ya.has(t.id));
  if (k < 0) return listo();
  return { e: 'va', i: c.tareas.filter((t) => ya.has(t.id)).length + 1, n, id: c.tareas[k].id, t: c.tareas[k].t, s: c.tareas[k].s || '' };
}

/** 🧯 ¿Tocó demasiadas veces? En memoria: si el objeto se reinicia, empieza de cero. */
function deMas(o, quien, ahora) {
  const m = (o.probFreno = o.probFreno || new Map());
  if (m.size > 200) m.clear();
  const xs = (m.get(quien) || []).filter((t) => ahora - t < VENTANA_MS);
  if (xs.length >= TOPE) return true;
  xs.push(ahora);
  m.set(quien, xs);
  return false;
}

/** Guarda lo que escribió, con sus topes. `true` si entró. */
function nota(o, quien, tarea, tipo, pag, tx, ahora) {
  const n = uno(o, 'SELECT COUNT(*) AS n, SUM(CASE WHEN t > ? THEN 1 ELSE 0 END) AS hoy FROM prob_nota WHERE quien = ?', ahora - DIA_MS, quien);
  if (Number(n.n) >= NOTAS_TOTAL || Number(n.hoy) >= NOTAS_DIA) return false;
  o.sql.exec('INSERT INTO prob_nota (quien, tarea, t, tipo, pag, tx) VALUES (?, ?, ?, ?, ?, ?)', quien, tarea, ahora, tipo, pag, tx);
  return true;
}

// 🐞 LO QUE FALLA EN LA VERSIÓN APARTE (27/12/2026): quien la ve escribe qué falló y la página agrega en qué parte estaba. Entra por
// `/avisos/reportar` con la llave `pagina:<ruta>`, pero se guarda acá y no con los reportes de las llaves: ésos van a ✅ Decidir.
/** `[ruta]` de una llave `pagina:…`, o `null`. Sin nada de nadie: letras, números, barras y guiones. */
export const rutaFalla = (llave) => { const m = /^pagina:([a-z0-9/_-]{1,60})$/.exec(String(llave || '')); return m ? m[1] : null; };

/** Guarda una falla: `{ok, id}` o `{error, estado}`. Sólo de quien ve la versión aparte (`ve`), y la misma dos veces en un día es una. */
export function falla(o, d, ve, ahora = Date.now()) {
  const quien = String((d && d.quien) || ''), r = rutaFalla(d && d.llave), tx = texto(d && d.texto, 300);
  if (!QUIEN.test(quien) || !r) return { error: 'llave', estado: 400 };
  if (!ve) return { error: 'no', estado: 403 };
  if (tx.length < 3) return { error: 'texto', estado: 400 };
  const ya = uno(o, 'SELECT i FROM prob_falla WHERE quien = ? AND ruta = ? AND tx = ? AND t > ?', quien, r, tx, ahora - DIA_MS);
  if (ya) return { ok: true, id: ya.i, repetido: true };
  const n = uno(o, 'SELECT COUNT(*) AS n, SUM(CASE WHEN t > ? THEN 1 ELSE 0 END) AS hoy FROM prob_falla WHERE quien = ?', ahora - DIA_MS, quien);
  if (Number(n.n) >= FALLAS_TOTAL || Number(n.hoy) >= FALLAS_DIA) return { error: 'tope', estado: 429 };
  o.sql.exec('INSERT INTO prob_falla (quien, ruta, t, tx) VALUES (?, ?, ?, ?)', quien, r, ahora, tx);
  return { ok: true, id: uno(o, 'SELECT MAX(i) AS i FROM prob_falla').i };
}

export const OPS = ['aceptar', 'si', 'no', 'trabo', 'salir', 'examen', 'responder', 'comentar', 'encuesta'];

/**
 * ✋ LO QUE TOCA EL PROBADOR: `{quien, op, tarea, seg, pag, tx}` (`quien` lo puso el Worker, de la sesión). Contesta siempre con su
 * estado al día (`prob`). Con el grupo cerrado no se guarda nada, salvo salirse: eso se puede siempre.
 */
export function responder(o, d, ahora = Date.now()) {
  const quien = String((d && d.quien) || ''), op = String((d && d.op) || '');
  if (!QUIEN.test(quien) || !OPS.includes(op)) return { error: 'faltan datos' };
  let p = genteDe(o, quien);
  if (!p) {
    // 📣 la prueba abierta a todos: entra solo, con su propia cuenta y sin que nadie lo añada
    if (op !== 'aceptar' || deMas(o, quien, ahora)) return { error: 'no' };
    if (!entran(o, config(o), ahora)) return { error: publica(o).si ? 'cerrado' : 'no' };
    if (!conoce(o, quien)) return { error: 'sinver', prob: { e: 'sinver' } };
    if (o.esBaja && o.esBaja(quien)) return { error: 'no' };
    if (Number(uno(o, 'SELECT COUNT(*) AS n FROM prob_gente WHERE grupo = ?', PUBLICO).n) >= MAX_PUBLICO) return { error: 'lleno' };
    o.sql.exec('INSERT OR IGNORE INTO prob_gente (quien, grupo, alta) VALUES (?, ?, ?)', quien, PUBLICO, ahora);
    p = genteDe(o, quien);
  }
  const con = (extra) => Object.assign({ ok: true, prob: tuyo(o, quien, ahora) }, extra);
  if (deMas(o, quien, ahora)) return { error: 'espera', prob: tuyo(o, quien, ahora) };
  if (op === 'salir') {
    if (!p.salio) o.sql.exec('UPDATE prob_gente SET salio = ? WHERE quien = ?', ahora, quien);
    return con();
  }
  const c = config(o);
  // 💬 lo que quiso decir al final (Dlx, 30/12/2026: «al final del examen un comentario opcional»): uno por persona, el último que mandó
  if (op === 'comentar') {
    const tx = texto(d.tx, 600);
    if (!p.termino) return { error: 'no_va', prob: tuyo(o, quien, ahora) };
    if (tx.length < 3) return { error: 'texto', prob: tuyo(o, quien, ahora) };
    o.sql.exec("DELETE FROM prob_nota WHERE quien = ? AND tipo = 'final'", quien);
    o.sql.exec("INSERT INTO prob_nota (quien, tarea, t, tipo, pag, tx) VALUES (?, 'examen', ?, 'final', '', ?)", quien, ahora, tx);
    return con();
  }
  // 📋 qué le pareció, antes del examen: una vez por persona
  if (op === 'encuesta') {
    if (!p.termino) return { error: 'no_va', prob: tuyo(o, quien, ahora) };
    const y = ENC.revisa(d.r, texto);
    if (!y) return { error: 'faltan respuestas', prob: tuyo(o, quien, ahora) };
    ENC.guardar(o, quien, y, ahora);
    return con();
  }
  if (op === 'examen' || op === 'responder') {
    if (!puedeRendir(o, c, p, ahora)) return { error: 'no_va', prob: tuyo(o, quien, ahora) };
    // empezar uno sólo si es lo que ve: con el premio ya dado, o con los de todos repartidos, no hay nada que rendir
    if (op === 'examen') { const z = (tuyo(o, quien, ahora) || {}).ex; if (!z || !['rendir', 'va'].includes(z.e)) return { error: 'no_va', prob: tuyo(o, quien, ahora) }; if (z.enc) return { error: 'encuesta', prob: tuyo(o, quien, ahora) }; }
    const x = op === 'examen' ? EX.empezar(o, quien, ahora) : EX.contestar(o, quien, d.r, ahora);
    return x.error ? { error: x.error, prob: tuyo(o, quien, ahora) } : con();
  }
  const grupo = grupoDe(o, c, p, ahora);
  if (!abierto(c, grupo, ahora)) return { error: 'cerrado', prob: tuyo(o, quien, ahora) };
  if (op === 'aceptar') {
    // volver después de salirse también es aceptar: sigue donde estaba
    if (!p.acepto || p.salio) o.sql.exec('UPDATE prob_gente SET acepto = CASE WHEN acepto > 0 THEN acepto ELSE ? END, salio = 0, ini = ?, grupo = ? WHERE quien = ?', ahora, ahora, grupo, quien);
    // 🚪 si ya le toca la página nueva, se le dice acá: la barra lo pasa sin esperar a la próxima vuelta
    return con(puertas(o).probadores && esProbador(o, quien, ahora) ? { nueva: 1 } : {});
  }
  const yo = tuyo(o, quien, ahora);
  if (yo.e !== 'va') return { error: 'no_va', prob: yo };
  // tocó en una pestaña vieja, o dos veces: se le muestra la tarea de ahora y no se anota en otra
  if (String(d.tarea || '') !== yo.id) return { error: 'otra', prob: yo };
  const pag = pagina(d.pag), tx = texto(d.tx, 280);
  if (op === 'trabo') {
    if (tx.length < 3) return { error: 'texto', prob: yo };
    return nota(o, quien, yo.id, 'trabo', pag, tx, ahora) ? con({ nota: 1 }) : { error: 'muchas', prob: yo };
  }
  // ⏱️ el tiempo es el que la tuvo a la vista (lo cuenta su navegador), y nunca más que el que pasó de verdad
  const ini = Number(p.ini) || Number(p.acepto) || ahora;
  const seg = Math.max(0, Math.min(MAX_SEG, Math.ceil((ahora - ini) / 1000), Math.round(Number(d.seg) || 0)));
  o.sql.exec('INSERT OR IGNORE INTO prob_tarea (quien, tarea, ini, fin, res, seg, pag) VALUES (?, ?, ?, ?, ?, ?, ?)', quien, yo.id, ini, ahora, op, seg, pag);
  if (op === 'no' && tx.length >= 3) nota(o, quien, yo.id, 'no', pag, tx, ahora);
  const ya = hechas(o, quien);
  const fin = c.tareas.every((t) => ya.has(t.id));
  o.sql.exec('UPDATE prob_gente SET ini = ?, termino = ? WHERE quien = ?', ahora, fin ? ahora : 0, quien);
  return con();
}

// ── EL DASHBOARD ─────────────────────────────────────────────────────────────────────────

const mediana = (xs) => { if (!xs.length) return null; const y = [...xs].sort((a, b) => a - b), m = y.length >> 1; return y.length % 2 ? y[m] : Math.round((y[m - 1] + y[m]) / 2); };

/** El nombre de cada quien, del directorio del ciclo: `Map(id → [nombre, clave])` */
const nombres = (o) => new Map((((o.leer('roles_dir') || {}).dir) || []).map((x) => [String(x.id), [x.n, x.k]]));

/**
 * 📊 POR TAREA, DE PEOR A MEJOR (pura): la que menos gente logra va primero; a igualdad, la que más escribieron y la que más tarda.
 * Las que nadie contestó, al final. `filas` son las de `prob_tarea`, `notas` las de `prob_nota`, `llego(f)` si la página lo comprobó
 */
export function resultados(tareas, filas, notas, llego = () => null) {
  return tareas.map((t, orden) => {
    const fs = filas.filter((f) => f.tarea === t.id), si = fs.filter((f) => f.res === 'si'), ns = notas.filter((x) => x.tarea === t.id);
    // en cada página, cuánta GENTE se trabó: quien escribió dos veces y después no la encontró es una persona, no tres
    const pags = new Map();
    for (const x of [...fs.filter((f) => f.res === 'no'), ...ns.filter((y) => y.tipo === 'trabo')]) {
      if (x.pag) pags.set(x.pag, (pags.get(x.pag) || new Set()).add(x.quien));
    }
    const vistos = si.map(llego).filter((x) => x !== null);
    return { id: t.id, t: t.t, orden: orden + 1, n: fs.length, si: si.length, no: fs.length - si.length, seg: mediana(si.map((f) => f.seg)),
      pags: [...pags].map(([k, q]) => [k, q.size]).sort((a, b) => b[1] - a[1]).slice(0, 4), llego: vistos.filter(Boolean).length, llego_de: vistos.length, s: t.s || '',
      notas: ns.sort((a, b) => b.t - a.t).slice(0, 40).map((x) => ({ t: x.t, tipo: x.tipo, pag: x.pag, tx: x.tx, n: x.n || '', g: x.g || 0 })) };
  }).sort((a, b) => (!a.n - !b.n) || (a.n && b.n ? a.si / a.n - b.si / b.n : 0) || b.notas.length - a.notas.length || (b.seg || 0) - (a.seg || 0) || a.orden - b.orden);
}

/** ¿Pasó por la parte de la página donde está la respuesta, mientras hacía la tarea? Con lo que `pasos` ya guarda (una lectura por persona). */
function comprobador(o, tareas, filas) {
  const de = new Map(tareas.filter((t) => t.s).map((t) => [t.id, t.s]));
  const abrio = new Map();
  for (const q of new Set(filas.map((f) => f.quien))) {
    const mias = filas.filter((f) => f.quien === q);
    const a = Math.min(...mias.map((f) => f.ini)), b = Math.max(...mias.map((f) => f.fin));
    try {
      abrio.set(q, todos(o, "SELECT t, que FROM pasos WHERE q = ? AND dia >= ? AND dia <= ? AND que LIKE '%:· abre'", q, diaET(a), diaET(b)));
    } catch (e) { abrio.set(q, null); }
  }
  return (f) => {
    const s = de.get(f.tarea), xs = abrio.get(f.quien);
    if (!s || !xs) return null;
    // ya estaba ahí cuando tocó «Lo encontré»: también llegó
    return f.pag === s || xs.some((x) => x.que === s + ':· abre' && x.t >= f.ini - 5000 && x.t <= f.fin + 5000);
  };
}

//: lo que alguien escribe cuando la página le cuesta. Pide las DOS cosas: que hable de la página y que diga que le cuesta
const DE_LA_PAGINA = /\b(p[aá]gina|p[aá]g|web|website|sitio web)\b/i;
const LE_CUESTA = /complicad|no (la |lo |le )?ent(iend|end)|enredad|confus|dif[ií]cil|marea|no (la |lo |las |los )?(encuentr|encontr)|no s[eé] (usar|d[oó]nde|c[oó]mo)/i;
export const diceQueCuesta = (t) => DE_LA_PAGINA.test(String(t || '')) && LE_CUESTA.test(String(t || ''));
//: cuántos días de los últimos 14 es «casi todos los días», y hasta cuántos desde la primera vez es «recién llegado»
export const SEGUIDO = 10;
export const RECIEN = 10;

/**
 * 💡 A QUIÉN AÑADIR, CON SU RAZÓN AL LADO. Sólo con lo que ya se mide y sólo gente de la Lista con Discord; sin nadie, la lista va vacía.
 *   cuesta   escribió en un chat que la página le cuesta (lo que `bot/chats.py` ya marcó para el Dashboard)
 *   seguido  entró a la página `SEGUIDO` o más de los últimos 14 días
 *   nuevo    entró por primera vez hace `RECIEN` días o menos: todavía la ve con ojos nuevos
 *   repre    representa a un servidor
 * 🔒 `seguido` y `nuevo` son cómo usa la página alguien, con su nombre: /privacidad promete que eso lo ve sólo el dueño. A un admin
 *    le llegan las otras dos (`todo` en falso).
 * Cada persona sale una vez, en el primer grupo que le toca, con todas sus razones (`r`).
 */
export function sugerencias(o, { ahora = Date.now(), dueno = '', todo = false } = {}) {
  const nom = nombres(o), hoy = diaET(ahora), ya = new Set(todos(o, 'SELECT quien FROM prob_gente').map((x) => x.quien));
  const sirve = (q) => nom.has(q) && !ya.has(q) && q !== String(dueno) && !(o.esBaja && o.esBaja(q));
  const out = { cuesta: [], seguido: [], nuevo: [], repre: [] };
  const esta = new Map();
  const poner = (g, q, r) => {
    if (!sirve(q)) return;
    const x = esta.get(q);
    if (x) { if (!(g in x.r)) x.r[g] = r; return; }
    const y = { id: q, n: nom.get(q)[0], r: { [g]: r } };
    esta.set(q, y); out[g].push(y);
  };
  for (const m of [...((o.leer('chats') || {}).marcados || [])].reverse()) {
    if (m.autor && diceQueCuesta(m.texto)) poner('cuesta', String(m.autor), Object.assign({ d: diaET(m.t) }, todo ? { tx: texto(m.texto, 140) } : {}));
  }
  const desde = diaET(ahora - 13 * DIA_MS);
  if (todo) for (const x of todos(o, "SELECT quien, COUNT(*) AS n FROM uso WHERE por = 'web' AND dia >= ? AND dia <= ? GROUP BY quien HAVING COUNT(*) >= ? ORDER BY n DESC, quien",
    desde, hoy, SEGUIDO)) poner('seguido', String(x.quien), Number(x.n));
  if (todo) for (const x of todos(o, "SELECT quien, primera FROM historia WHERE que = 'web' AND primera >= ? ORDER BY primera DESC, quien", diaET(ahora - RECIEN * DIA_MS))) {
    poner('nuevo', String(x.quien), diasEntre(x.primera, hoy));
  }
  const repre = new Map();
  for (const [sv, xs] of Object.entries(o.leer('socio_repre') || {})) {
    for (const y of Array.isArray(xs) ? xs : []) { const q = String((y && y.id) || ''); repre.set(q, [...(repre.get(q) || []), String(sv).slice(0, 8)]); }
  }
  for (const [q, svs] of repre) poner('repre', q, svs);
  for (const k of Object.keys(out)) out[k] = out[k].slice(0, 6);
  return out;
}

/** 🖥️ Todo lo del área «Probadores». `grupo` (0: los tres) filtra los resultados, no la gente. */
export function panel(o, { grupo = 0, dueno = '', roles = [], ahora = Date.now() } = {}) {
  const c = config(o), nom = nombres(o);
  const gente = todos(o, 'SELECT * FROM prob_gente ORDER BY grupo, alta');
  const g = [...GRUPOS, PUBLICO].includes(Number(grupo)) ? Number(grupo) : 0;
  const de = new Map(gente.map((p) => [p.quien, p]));
  const filasT = todos(o, 'SELECT * FROM prob_tarea').filter((f) => de.has(f.quien));
  const filas = filasT.filter((f) => !g || de.get(f.quien).grupo === g);
  const nota1 = (x) => Object.assign({}, x, { n: (nom.get(x.quien) || ['Alguien'])[0], g: de.get(x.quien).grupo });
  const notas = todos(o, 'SELECT * FROM prob_nota ORDER BY t DESC').filter((x) => de.has(x.quien) && (!g || de.get(x.quien).grupo === g)).map(nota1);
  const ex = EX.panel(o);
  const ids = new Set(c.tareas.map((t) => t.id)), cuenta = new Map();
  for (const f of filasT) if (ids.has(f.tarea)) cuenta.set(f.quien, (cuenta.get(f.quien) || 0) + 1);
  return {
    grupos: GRUPOS.map((x) => Object.assign({ g: x, abierto: abierto(c, x, ahora), n: gente.filter((p) => p.grupo === x).length }, c.grupos[x])),
    gente: gente.map((p) => {
      const h = cuenta.get(p.quien) || 0, [n, k] = nom.get(p.quien) || ['Ya no está en la Lista', ''];
      return { id: p.quien, n, k, g: p.grupo, h, premio: Number(p.premio) || 0, alta: p.alta, ex: ex.gente[p.quien] || null,
        e: p.termino ? 'termino' : p.salio ? 'salio' : !p.acepto ? 'invitado' : h ? 'va' : 'acepto' };
    }),
    publica: Object.assign(publica(o), { abierto: abierto(c, PUBLICO, ahora), n: gente.filter((p) => p.grupo === PUBLICO).length }),
    // 💬 lo que dijeron al terminar, de todos los grupos
    finales: notas.filter((x) => x.tipo === 'final').map((x) => ({ i: x.i, t: x.t, tx: x.tx, n: x.n, g: x.g })),
    // 📋 qué les pareció, antes del examen
    encuesta: ENC.panel(o, (q) => { const x = de.get(q); return x ? { n: (nom.get(q) || ['Alguien'])[0], g: x.grupo } : null; }),
    examen: ex.examen, tareas: c.tareas, fabrica: c.tareas === DE_FABRICA ? 1 : 0, senales: SENALES, grupo: g, hoy: diaET(ahora), topes: { gente: MAX_GENTE, tareas: MAX_TAREAS, dias: MAX_DIAS },
    res: resultados(c.tareas, filas, notas, comprobador(o, c.tareas, filas)),
    sug: sugerencias(o, { ahora, dueno, todo: roles.includes('owner') }), todo: roles.includes('owner') ? 1 : 0, nueva: puertas(o),
    // las que faltan ver, primero; quien escribió puede no ser un probador (Dlx, el staff, un socio)
    fallas: todos(o, 'SELECT i, quien, ruta, t, tx, listo FROM prob_falla ORDER BY listo > 0, t DESC LIMIT 150')
      .map((x) => Object.assign({}, x, { n: (nom.get(x.quien) || ['Alguien'])[0] })),
  };
}

export const OPS_DUENO = ['ver', 'sumar', 'quitar', 'fechas', 'tareas', 'fabrica', 'premio', 'nueva', 'falla', 'examen', 'publica'];

/** Las tareas que mandó el Dashboard, revisadas: `[tareas, '']` o `[null, por qué no]`. Una nueva llega sin `id`. */
export function validarTareas(xs, antes, ahora = Date.now()) {
  if (!Array.isArray(xs) || !xs.length) return [null, 'deja al menos una tarea'];
  if (xs.length > MAX_TAREAS) return [null, 'no más de ' + MAX_TAREAS + ' tareas'];
  const ids = new Set(antes.map((t) => t.id)), usados = new Set(), out = [];
  for (const [i, x] of xs.entries()) {
    const t = texto(x && x.t, 160);
    if (t.length < 8) return [null, 'la tarea ' + (i + 1) + ' está vacía o es muy corta'];
    if (x.s && !SENAL.has(x.s)) return [null, 'la tarea ' + (i + 1) + ' se comprueba con algo que la página no mide'];
    // el `id` lo pone el servidor: con uno repetido, las respuestas de dos tareas se mezclarían
    const id = ids.has(x.id) && !usados.has(x.id) ? x.id : 'n' + ahora.toString(36) + i;
    usados.add(id);
    out.push({ id, t, s: x.s || '' });
  }
  return [out, ''];
}

/** ⚙️ `/dueno-probadores` del objeto: `{op, …, roles}`. El Worker ya comprobó quién es. Contesta con el panel al día. */
export function dueno(o, d, ahora = Date.now(), DUENO = '') {
  const op = String((d && d.op) || ''), id = String((d && d.id) || '');
  if (!OPS_DUENO.includes(op) || !esDelPanel(d.roles)) return { error: 'no' };
  const listo = () => ({ ok: true, prob: panel(o, { grupo: d.g_res, dueno: DUENO, roles: d.roles, ahora }) });
  const guardar = (x) => { const c = o.leer('probadores') || {}; o.guardar('probadores', Object.assign({}, c, x)); };
  if (op === 'sumar') {
    if (!QUIEN.test(id) || !GRUPOS.includes(d.grupo)) return { error: 'elige a la persona y su grupo' };
    if (!nombres(o).has(id)) return { error: 'esa persona no está en la Lista con su Discord' };
    if (o.esBaja && o.esBaja(id)) return { error: 'esa persona pidió que borremos sus datos' };
    if (!genteDe(o, id) && Number(uno(o, 'SELECT COUNT(*) AS n FROM prob_gente WHERE grupo <> ?', PUBLICO).n) >= MAX_GENTE) return { error: 'ya hay ' + MAX_GENTE + ' probadores' };
    // si ya estaba, sólo cambia de grupo: lo que respondió queda
    o.sql.exec('INSERT INTO prob_gente (quien, grupo, alta) VALUES (?, ?, ?) ON CONFLICT(quien) DO UPDATE SET grupo = excluded.grupo', id, d.grupo, ahora);
  } else if (op === 'quitar') {
    if (!QUIEN.test(id)) return { error: 'falta quién' };
    olvidar(o, id);
  } else if (op === 'fechas') {
    const desde = String(d.desde || ''), hasta = String(d.hasta || '');
    if (!GRUPOS.includes(d.grupo)) return { error: 'ese grupo no existe' };
    if (desde || hasta) {
      if (!fechaReal(desde) || !fechaReal(hasta)) return { error: 'pon los dos días, o deja los dos vacíos para cerrarlo' };
      if (hasta < desde) return { error: 'termina antes de empezar' };
      if (diasEntre(desde, hasta) >= MAX_DIAS) return { error: 'no más de ' + MAX_DIAS + ' días por grupo' };
    }
    guardar({ grupos: Object.assign({}, config(o).grupos, { [d.grupo]: { desde, hasta } }) });
  } else if (op === 'tareas') {
    const [xs, mal] = validarTareas(d.tareas, config(o).tareas, ahora);
    if (mal) return { error: mal };
    guardar({ tareas: xs });
  } else if (op === 'nueva') {
    // qué se le muestra a la gente lo decide Dlx: un admin ve las puertas y no las toca
    if (!d.roles.includes('owner')) return { error: 'eso lo abre sólo Dlx' };
    if (!PUERTAS.includes(d.puerta)) return { error: 'esa puerta no existe' };
    guardar({ nueva: Object.assign(puertas(o), { [d.puerta]: d.si ? 1 : 0 }) });
  } else if (op === 'examen') {
    // prenderlo reparte Pases Premium: eso lo decide Dlx. Las preguntas las puede escribir también un admin
    if (d.examen && d.examen.si !== undefined && !d.roles.includes('owner')) return { error: 'eso lo prende sólo Dlx' };
    const x = EX.guardar(o, d.examen || {}, ahora);
    if (x.error) return { error: x.error };
    guardar({ examen: x.x });
  } else if (op === 'publica') {
    // 📣 abrirla enseña la página nueva a cualquiera y reparte Premium: sólo Dlx
    if (!d.roles.includes('owner')) return { error: 'eso lo abre sólo Dlx' };
    const y = d.publica || {}, P = Object.assign({}, (o.leer('probadores') || {}).publica), hoy = diaET(ahora);
    if (y.premios !== undefined) { if (!Number.isInteger(y.premios) || y.premios < 0 || y.premios > 60) return { error: 'los Premium van de 0 a 60' }; P.premios = y.premios; }
    if (y.hasta !== undefined) {
      if (!fechaReal(String(y.hasta))) return { error: 'elige hasta qué día' };
      if (y.hasta < hoy) return { error: 'ese día ya pasó' };
      if (diasEntre(hoy, y.hasta) >= MAX_DIAS) return { error: 'no más de ' + MAX_DIAS + ' días' };
      P.hasta = y.hasta;
    }
    if (y.si !== undefined) {
      if (y.si && (!P.hasta || P.hasta < hoy)) return { error: 'primero elige hasta qué día' };
      if (y.si) {
        // sin examen no hay cómo ganarse el Premium que la invitación promete: se prenden juntos
        const x = EX.guardar(o, { si: 1 }, ahora);
        if (x.error) return { error: x.error };
        // y la página nueva para quien acepta: sin esa puerta, las tareas se harían en la de hoy
        guardar({ examen: x.x, nueva: Object.assign(puertas(o), { probadores: 1 }) });
        if (!P.desde || P.desde > hoy) P.desde = hoy;
      }
      P.si = y.si ? 1 : 0;
    }
    // el examen cierra el mismo día que la prueba, salvo que tenga otro puesto a mano
    const antesP = publica(o).hasta, cie = EX.config(o).cierra;
    if (P.si && P.hasta && (!cie || cie === antesP) && cie !== P.hasta) { const x = EX.guardar(o, { cierra: P.hasta }, ahora); if (x.error) return { error: x.error }; guardar({ examen: x.x }); }
    guardar({ publica: P });
  } else if (op === 'falla') {
    o.sql.exec('UPDATE prob_falla SET listo = ? WHERE i = ?', d.si ? ahora : 0, Number(d.i) || 0);
  } else if (op === 'fabrica') {
    guardar({ tareas: null });
  } else if (op === 'premio') {
    const p = genteDe(o, id);
    if (!p) return { error: 'esa persona ya no está' };
    if (!p.termino) return { error: 'todavía no terminó sus tareas' };
    o.sql.exec('UPDATE prob_gente SET premio = ? WHERE quien = ?', d.si ? ahora : 0, id);
  }
  return listo();
}

/** 🗑️ «Olvidarme», y quitar a alguien desde el Dashboard: se va todo lo suyo. */
export function olvidar(o, quien) { for (const t of TABLAS_QUIEN) o.sql.exec('DELETE FROM ' + t + ' WHERE quien = ?', String(quien)); }
/** 🔁 perdió su cuenta y tiene otra: sus tareas la siguen (`mudarCuenta()` de bot/avisos.js) */
export const TABLAS_QUIEN = ['prob_gente', 'prob_tarea', 'prob_nota', 'prob_falla', 'prob_examen', 'prob_encuesta'];
/** 🧹 cada noche: lo que respondieron no se guarda para siempre */
export function limpiar(o, ahora = Date.now()) {
  const corte = ahora - GUARDA_DIAS * DIA_MS;
  o.sql.exec('DELETE FROM prob_nota WHERE t < ?', corte);
  o.sql.exec('DELETE FROM prob_falla WHERE t < ?', corte);
  EX.limpiar(o, corte);
  ENC.limpiar(o, corte);
  o.sql.exec('DELETE FROM prob_tarea WHERE fin < ?', corte);
  o.sql.exec('DELETE FROM prob_gente WHERE alta < ? AND ini < ?', corte, corte);
}

// ── LAS DOS RUTAS DEL WORKER ─────────────────────────────────────────────────────────────

const json = (x, st = 200) => new Response(JSON.stringify(x), { status: st, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const alObjeto = (env, ruta, x) => env.AVISOS.get(env.AVISOS.idFromName('liga')).fetch('https://avisos/' + ruta, { method: 'POST',
  body: JSON.stringify(x), headers: { 'content-type': 'application/json' } });
async function leerPedido(req, tope) {
  const crudo = await req.text();
  try { const d = crudo.length > tope ? null : JSON.parse(crudo || '{}'); return d && typeof d === 'object' && !Array.isArray(d) ? d : null; } catch (e) { return null; }
}

/** 🌐 `POST /avisos/probador`: con tu sesión, sobre lo tuyo. Un `quien` en el pedido no se lee. */
export async function ruta(req, env, quienPide) {
  const d = await leerPedido(req, 4096);
  if (!d || !OPS.includes(d.op)) return json({ error: 'faltan datos' }, 400);
  const q = await quienPide(req, env, {});
  if (!q.id) return json({ error: q.error }, q.estado);
  try { return await alObjeto(env, 'probador', { quien: q.id, op: d.op, tarea: d.tarea, seg: d.seg, pag: d.pag, tx: d.tx, r: d.r }); } catch (e) { return json({ error: 'objeto' }, 502); }
}

/** 🔐 `POST /avisos/dueno/probadores`: Dlx y los admins, nadie más. `rolesPanel(id)` es el de `rutaAvisos()`. */
export async function rutaDueno(req, env, quienPide, rolesPanel) {
  const d = await leerPedido(req, 40000);
  if (!d || !OPS_DUENO.includes(d.op)) return json({ error: 'faltan datos' }, 400);
  const q = await quienPide(req, env, {});
  if (!q.id) return json({ error: q.error }, q.estado);
  const roles = await rolesPanel(q.id);
  if (!esDelPanel(roles)) return json({ error: 'no' }, 403);
  try {
    return await alObjeto(env, 'dueno-probadores', { op: d.op, id: d.id, grupo: d.grupo, desde: d.desde, hasta: d.hasta, tareas: d.tareas, si: d.si, puerta: d.puerta, i: d.i, g_res: d.g_res, examen: d.examen, publica: d.publica, roles });
  } catch (e) { return json({ error: 'objeto' }, 502); }
}
