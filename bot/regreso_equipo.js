// 🔁 EL EQUIPO DE REGRESO: ESCRIBIRLE A LOS INACTIVOS, PERSONA POR PERSONA (14/12/2026).
//
// Dlx, 14/12/2026: *«marcar a los usuarios que están inactivos, aquellas personas que el sistema de ULAYA ya detecta… hacer una
// lista y que el equipo se enfoque en escribir a esas personas… es lo que hacen los negocios: te extrañamos, acá tienes un
// regalo»*; *«que no lo haga uno solo»*; y del tablero: *«haces clic al botón llamado copiar textos y el bot te envía los
// diferentes textos para las 5 diferentes personas… que cada mensaje sea diferente de esos 5. Y que quizás haya un máximo
// por día… un ranking»*.
//
// CÓMO ANDA:
//   · LOS INACTIVOS son los de `regreso_inact` (bot/nuevos.js `regresoCiclo()`, desde bot/inactivos.py: 45 días o más sin
//     competir). Con ellos llega una ficha corta (`fichas()`: nombre, eventos de la temporada, último servidor) para que el
//     texto no sea igual para todos.
//   · 📋 EL TABLERO (`tableroMsg()`) es FIJO, en el canal del equipo: «Dame 3», «Ranking» y «Cómo se usa».
//   · 🎯 «DAME 3» le reparte a quien toca 3 inactivos que nadie tiene (`dame()`): nadie le escribe dos veces a la misma
//     persona, a quien ya le escribieron no se le vuelve a escribir por `REPITE_DIAS`, y a quien «no quiere», nunca más en la
//     temporada. Como mucho `TOPE_DIA` por persona del equipo cada 24 h. Lo que no se marcó en `SUELTA_H` horas se suelta.
//   · 📋 «COPIAR TEXTOS» le manda a quien toca (sólo lo ve él) un texto DISTINTO para cada uno de sus 3 (`textos()`), con su
//     nombre y su caso, en bloques fáciles de copiar en el celular. ✉️ LOS MANDA LA PERSONA DEL EQUIPO: el bot no manda
//     privados (bot/recordatorios.js es la única excepción, y es a pedido).
//   · ✅ «LE ESCRIBÍ» y 🚫 «NO QUIERE». 🔁 «VOLVIÓ» se marca solo (`volvieron()`): a quien le escribieron y en los
//     `VOLVIO_DIAS` siguientes sale de la lista de inactivos (volvió a competir), cuenta para quien le escribió.
//   · 🏆 EL RANKING del equipo: cuántos volvieron, y cuántos escribió cada uno.
import { FIN } from './cuenta_atras.js';
import * as V from './vista.js';
import { BANNERS } from './banners_dra.js';

//: quién puede usar el tablero: Directiva, Admins, Jefe de Área y el rol del equipo (lo agrega herramientas/regreso_area.py)
export const EQUIPO = ['858495852610715679', '1335780136099774555', '1517215992772694166', '1582200983180542104'];
//: Dlx, 14/12/2026: de 5 a 3 («para otros quizás sea tedioso… quizás que sea 3»)
export const TANDA = 3;
export const TOPE_DIA = 15;
export const SUELTA_H = 48;
export const REPITE_DIAS = 30;
export const VOLVIO_DIAS = 21;
//: la rareza mínima del Dragón Drop de regalo al volver (0 común … 4 legendario): 2, épico
export const REGALO_MIN = 2;
const SNOW = /^[0-9]{15,22}$/;
const LINK = 'https://underlegends.pages.dev/freestyle-rap/eventos';
const esc = (s) => String(s || '').replace(/([\\*_~|`>])/g, '\\$1');

export function tablas(sql) {
  sql.exec("CREATE TABLE IF NOT EXISTS rq_ficha (quien TEXT PRIMARY KEY, datos TEXT NOT NULL DEFAULT '{}', t INTEGER NOT NULL) WITHOUT ROWID");
  // estado: 'asig' (en la tanda de `de`) · 'escrito' · 'no' (no quiere) · 'volvio'
  sql.exec("CREATE TABLE IF NOT EXISTS rq_asig (quien TEXT PRIMARY KEY, de TEXT NOT NULL, estado TEXT NOT NULL, t INTEGER NOT NULL, "
    + "te INTEGER NOT NULL DEFAULT 0, tv INTEGER NOT NULL DEFAULT 0, plantilla INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID");
  sql.exec('CREATE INDEX IF NOT EXISTS rq_asig_de ON rq_asig (de, t)');
}
//: para «olvidarme» (las dos tienen `quien`: el inactivo)
export const TABLAS_QUIEN = ['rq_ficha', 'rq_asig'];

const leerJ = (s, d) => { try { return JSON.parse(s); } catch (e) { return d; } };
const dias = (n) => (n >= 60 ? Math.round(n / 30) + ' meses' : n + ' días');
export const puede = (roles, dueno) => !!dueno || (roles || []).some((r) => EQUIPO.includes(String(r)));

/** 🗂️ Las fichas que vienen con la lista de inactivos: `[[id, días, último, {n, ev, sv}]]`. Escribe sólo lo que cambió. */
export function fichas(o, lista, ahora = Date.now()) {
  tablas(o.sql);
  let n = 0;
  for (const f of (Array.isArray(lista) ? lista : []).slice(0, 5000)) {
    const q = String((f && f[0]) || '');
    const x = f && f[3];
    if (!SNOW.test(q) || !x || typeof x !== 'object') continue;
    const datos = JSON.stringify({ n: String(x.n || '').slice(0, 40), ev: Number(x.ev) || 0, sv: String(x.sv || '').slice(0, 12), d: Number(f[1]) || 0 });
    const ya = o.sql.exec('SELECT datos FROM rq_ficha WHERE quien = ?', q).toArray()[0];
    if (ya && ya.datos === datos) continue;
    o.sql.exec('INSERT OR REPLACE INTO rq_ficha (quien, datos, t) VALUES (?, ?, ?)', q, datos, ahora);
    n++;
  }
  return n;
}

/** 🔁 Los que volvieron: a quien le escribieron y ya no está entre los inactivos. Cuenta para quien le escribió. */
export function volvieron(o, ahora = Date.now()) {
  tablas(o.sql);
  const vuelven = o.sql.exec("SELECT quien FROM rq_asig WHERE estado = 'escrito' AND te > ? AND quien NOT IN (SELECT quien FROM regreso_inact)",
    ahora - VOLVIO_DIAS * 86400000).toArray().map((f) => f.quien);
  for (const q of vuelven) {
    const r = o.sql.exec("UPDATE rq_asig SET estado = 'volvio', tv = ? WHERE quien = ? AND estado = 'escrito'", ahora, q);
    // 🎁 EL REGALO DE REGRESO (Dlx, 14/12: «te extrañamos, acá tienes un regalo»): un Dragón Drop de rareza `REGALO_MIN` o
    // más, una vez por cada vez que vuelve (el origen lleva el día: `dropDar()` no repite)
    if ((r.rowsWritten || 0) > 0 && o.dropDar) { try { o.dropDar(q, 'regreso:' + new Date(ahora).toISOString().slice(0, 10), REGALO_MIN, ahora); } catch (e) { /* sigue */ } }
  }
  return vuelven.length;
}

// 🏁 `cerro`: la temporada terminó (`FIN` de cuenta_atras.js). Los dos que hablan de ella no pueden seguir diciendo que cierra el 3/1
// ✍️ LOS TEXTOS: uno distinto para cada uno de la tanda (la plantilla va rotando). Tú, sin rayas largas, «competir».
const PLANTILLAS = [
  (x, yo) => `Hola ${x.n}! Soy ${yo}, de DRA. Hace ${dias(x.d)} que no te vemos en las batallas y se te extraña. Hay eventos casi todos los días, ¿te animas a volver a uno? Acá están todos: ${LINK}`,
  (x, yo, cerro) => `${x.n}, ¿cómo vas? Te escribe ${yo} de Under Legends. ` + (cerro ? `Hiciste ${x.ev} ${x.ev === 1 ? 'evento' : 'eventos'} en la temporada que cerró y te queremos ver en la que viene.`
    : `Llevas ${x.ev} ${x.ev === 1 ? 'evento' : 'eventos'} esta temporada y todavía te da para subir en el ranking antes del 3/1.`) + ' ¿Te vemos pronto?',
  (x, yo) => `Ey ${x.n}! Soy ${yo}.${x.sv ? ' Vi que tu último evento fue en ' + x.sv + '.' : ''} ¿Todo bien? En DRA estamos armando cosas nuevas: cyphers, dinámicas y eventos para los que vuelven. Pásate cuando quieras, te guardamos lugar.`,
  (x, yo) => `Hola ${x.n}, soy ${yo} del staff de DRA. Tu nombre salió en la lista de los que extrañamos 😅 Si quieres volver a competir, dime a qué hora te queda mejor y te busco un evento.`,
  (x, yo) => `${x.n}! Hace ${dias(x.d)} que no rapeas con nosotros. Tenemos un evento «De regreso» pensado para los que vuelven, sin presión. ¿Te anoto? Soy ${yo}, de DRA.`,
  (x, yo, cerro) => `Qué tal ${x.n}. Te escribo de DRA (soy ${yo}). ${cerro ? 'La temporada ya cerró, pero los eventos siguen' : 'La temporada termina el domingo 3/1 y nos faltas en la tabla'}. Si te animas a un evento esta semana, acá los tienes: ${LINK}`,
];
//: 🎁 la línea del regalo, al final de cada texto: lo que hace que «te extrañamos» no quede en palabras
export const REGALO_TXT = ' Si vuelves a competir, te espera un Dragón Drop épico de regalo 🐉';
/** Los textos de una tanda: `[{q, n, texto}]`, todos con plantilla distinta. Pura. */
export function textos(tanda, yo, ahora = Date.now()) {
  // cada uno arranca en la suya (la que le tocó al repartir) y, si ya la usó otro de la tanda, la siguiente libre
  const usadas = new Set();
  return tanda.map((x) => {
    let p = (Number(x.plantilla) || 0) % PLANTILLAS.length;
    for (let k = 0; k < PLANTILLAS.length && usadas.has(p); k++) p = (p + 1) % PLANTILLAS.length;
    usadas.add(p);
    return { q: x.q, n: x.n, texto: PLANTILLAS[p](x, yo || 'alguien del staff', ahora >= FIN) + REGALO_TXT };
  });
}

function fichaDe(o, q) {
  const f = o.sql.exec('SELECT datos FROM rq_ficha WHERE quien = ?', q).toArray()[0];
  const x = leerJ(f && f.datos, {});
  const i = o.sql.exec('SELECT ult FROM regreso_inact WHERE quien = ?', q).toArray()[0];
  if (!x.d && i && i.ult) x.d = Math.max(45, Math.floor((Date.now() - Date.parse(i.ult + 'T12:00:00Z')) / 86400000));
  return { q, n: x.n || 'MC', ev: x.ev || 0, sv: x.sv || '', d: x.d || 45 };
}
/** La tanda de alguien del equipo: los que tiene asignados y todavía no marcó. */
export function pendientes(o, de, ahora = Date.now()) {
  tablas(o.sql);
  return o.sql.exec("SELECT quien, plantilla FROM rq_asig WHERE de = ? AND estado = 'asig' AND t > ? ORDER BY t, quien",
    String(de), ahora - SUELTA_H * 3600000).toArray().map((f) => Object.assign(fichaDe(o, f.quien), { plantilla: f.plantilla }));
}

/**
 * 🎯 «Dame 3»: si ya tiene pendientes, se los devuelve; si no, le reparte hasta `TANDA` que nadie tiene. `{tanda, tope}`.
 * Primero los que se fueron hace menos (están más cerca de volver).
 */
export function dame(o, de, ahora = Date.now()) {
  tablas(o.sql);
  // lo que nadie marcó en SUELTA_H horas vuelve a la bolsa
  o.sql.exec("DELETE FROM rq_asig WHERE estado = 'asig' AND t <= ?", ahora - SUELTA_H * 3600000);
  const ya = pendientes(o, de, ahora);
  if (ya.length) return { tanda: ya, ya: true };
  const hoy = Number((o.sql.exec('SELECT COUNT(*) AS n FROM rq_asig WHERE de = ? AND t > ?', String(de), ahora - 86400000).toArray()[0] || {}).n) || 0;
  if (hoy >= TOPE_DIA) return { tanda: [], tope: true };
  const cuantos = Math.min(TANDA, TOPE_DIA - hoy);
  const libres = o.sql.exec("SELECT quien FROM regreso_inact WHERE quien NOT IN (SELECT quien FROM rq_asig WHERE estado IN ('asig', 'no', 'volvio') "
    + "OR (estado = 'escrito' AND te > ?)) ORDER BY ult DESC, quien LIMIT ?", ahora - REPITE_DIAS * 86400000, cuantos).toArray();
  const base = Math.floor(ahora / 60000) % PLANTILLAS.length;
  libres.forEach((f, k) => o.sql.exec('INSERT OR REPLACE INTO rq_asig (quien, de, estado, t, te, tv, plantilla) VALUES (?, ?, ?, ?, 0, 0, ?)',
    f.quien, String(de), 'asig', ahora, (base + k) % PLANTILLAS.length));
  return { tanda: pendientes(o, de, ahora), nueva: true };
}

/** ✅ / 🚫: marca a uno de SU tanda. */
export function marcar(o, de, q, estado, ahora = Date.now()) {
  tablas(o.sql);
  if (!['escrito', 'no'].includes(estado)) return false;
  const r = o.sql.exec("UPDATE rq_asig SET estado = ?, te = ? WHERE quien = ? AND de = ? AND estado = 'asig'", estado, ahora, String(q), String(de));
  return (r.rowsWritten || 0) > 0;
}

/** 🏆 El ranking del equipo: `[{de, escritos, volvieron}]`, primero los que hicieron volver a más. */
export function ranking(o) {
  tablas(o.sql);
  return o.sql.exec("SELECT de, SUM(CASE WHEN estado IN ('escrito', 'volvio') THEN 1 ELSE 0 END) AS escritos, "
    + "SUM(CASE WHEN estado = 'volvio' THEN 1 ELSE 0 END) AS volvieron FROM rq_asig GROUP BY de "
    + 'HAVING escritos > 0 ORDER BY volvieron DESC, escritos DESC LIMIT 20').toArray();
}

// ── 🎛️ LOS MENSAJES ─────────────────────────────────────────────────────────────────────────────────────────────────

/** 📋 El tablero FIJO del equipo (V2). Pura. */
export function tableroMsg() {
  const dentro = [V.T('## 🔁 Panel de regreso\n-# Los inactivos de la Liga, repartidos entre el equipo. Tú les escribes; ULAYA cuenta quién vuelve.')];
  if (BANNERS['tablero-regreso']) dentro.push(V.galeria({ media: { url: BANNERS['tablero-regreso'] }, description: 'Panel de regreso' }));
  return V.mensaje({ color: V.COLOR.mag, efimero: false, menciones: { parse: [] }, sinVincular: true, dentro, filas: [
    [V.boton('Dame 3', 'rq:dame', 1, { emoji: { name: '🎯' } }), V.boton('Ranking', 'rq:rank', 2, { emoji: { name: '🏆' } }),
      V.boton('Cómo se usa', 'rq:ayuda', 2, { emoji: { name: '❔' } })],
  ] });
}

/** 🎯 La tanda de alguien (efímera): una sección por persona con «Le escribí», el menú de «No quiere» y «Copiar textos». Pura. */
export function tandaMsg(r) {
  const t = r.tanda || [];
  if (r.tope) return V.avisoMsg('🛑 Ya repartiste ' + TOPE_DIA + ' hoy. Mañana te toca otra tanda: así ninguna cuenta queda marcada por escribir de más.');
  if (!t.length) return V.avisoMsg('🙌 No quedan inactivos libres: todos tienen a alguien que les escribió. Vuelve mañana.');
  const dentro = [V.T('### 🎯 Tu tanda · ' + t.length + (r.ya ? ' pendientes' : ' personas') + '\n-# Toca «📋 Copiar textos», mándale a cada uno el suyo por privado y marca «Le escribí».')];
  t.forEach((x, k) => dentro.push(V.seccion('**' + (k + 1) + '. ' + esc(x.n) + '** · <@' + x.q + '>\n-# ' + dias(x.d) + ' sin competir · '
    + x.ev + (x.ev === 1 ? ' evento' : ' eventos') + (x.sv ? ' · último en ' + esc(x.sv) : ''), V.boton('Le escribí', 'rq:ok-' + x.q, 3, { emoji: { name: '✅' } }))));
  return V.mensaje({ color: V.COLOR.mag, efimero: true, menciones: { parse: [] }, dentro, filas: [
    // ✅ de un toque toda la tanda (Dlx, 14/12: que no se sienta a tarea)
    [V.boton('Copiar textos', 'rq:txt', 1, { emoji: { name: '📋' } }), V.boton('Les escribí a todos', 'rq:todos', 3, { emoji: { name: '✅' } })],
    { type: 1, components: [{ type: 3, custom_id: 'rq:no', placeholder: '🚫 Marcar a alguien que no quiere volver', min_values: 1, max_values: 1,
      options: t.map((x) => ({ label: String(x.n).slice(0, 100), value: x.q })) }] },
  ] });
}

/** 📋 Los textos, uno por bloque (en el celular se copian tocando y manteniendo). Pura. */
export function textosMsg(tanda, yo) {
  const ts = textos(tanda, yo);
  if (!ts.length) return V.avisoMsg('No tienes a nadie en tu tanda: toca «🎯 Dame 3».');
  return V.mensaje({ color: V.COLOR.mag, efimero: true, menciones: { parse: [] }, dentro: [
    V.T('### 📋 Tus textos\n-# Uno distinto para cada uno. Cópialo, pégalo en su privado y cámbiale lo que quieras.'),
    ...ts.map((x, k) => V.T('**' + (k + 1) + '. ' + esc(x.n) + '** · <@' + x.q + '>\n```\n' + x.texto.replace(/```/g, '') + '\n```')),
  ] });
}

/** 🏆 El ranking (efímero). Pura. */
export function rankingMsg(filas) {
  if (!filas.length) return V.avisoMsg('🏆 Todavía nadie escribió. La primera tanda está en «🎯 Dame 3».');
  return V.mensaje({ color: V.COLOR.mag, efimero: true, menciones: { parse: [] }, dentro: [
    V.T('### 🏆 Ranking del equipo de regreso'),
    V.T(filas.map((f, k) => (['🥇', '🥈', '🥉'][k] || '**' + (k + 1) + '.**') + ' <@' + f.de + '> · **' + f.volvieron + '** volvieron · '
      + f.escritos + ' escritos').join('\n')),
  ] });
}

export const AYUDA = V.avisoMsg('❔ **Cómo se usa**\n1. 🎯 **Dame 3**: te tocan 3 inactivos que nadie más tiene.\n2. 📋 **Copiar textos**: '
  + 'un mensaje distinto para cada uno. Mándaselo por privado, desde tu cuenta.\n3. ✅ **Le escribí** cuando lo mandes (o 🚫 si no quiere volver).\n'
  + '4. Si vuelve a competir en ' + VOLVIO_DIAS + ' días, ULAYA lo cuenta para ti en el 🏆 Ranking y le da su 🐉 drop de regalo.\n-# Como mucho ' + TOPE_DIA
  + ' por día. Lo que no marques en ' + SUELTA_H + ' horas vuelve a la lista.');

/**
 * 🎛️ `/regreso-equipo`, del Worker: `{accion, quien, roles, dueno, valor, yo}` → el mensaje (efímero) para quien tocó.
 * Acciones: `dame` · `txt` · `ok` (valor: a quién) · `todos` · `no` (valor) · `rank` · `ayuda`.
 */
export function accion(o, d, ahora = Date.now()) {
  if (!puede(d.roles, d.dueno)) return V.avisoMsg('🔒 El panel de regreso es del equipo de regreso.');
  const de = String(d.quien || '');
  const a = String(d.accion || '');
  if (a === 'ayuda') return AYUDA;
  if (a === 'rank') return rankingMsg(ranking(o));
  if (a === 'dame') return tandaMsg(dame(o, de, ahora));
  if (a === 'txt') return textosMsg(pendientes(o, de, ahora), d.yo);
  if (a === 'todos') {
    const t = pendientes(o, de, ahora);
    for (const x of t) marcar(o, de, x.q, 'escrito', ahora);
    return V.avisoMsg(t.length ? '🙌 ¡Listo, ' + t.length + ' marcados! Si vuelven a competir, cuentan para ti. Cuando quieras, «🎯 Dame 3» otra vez.'
      : 'No tienes a nadie en tu tanda: toca «🎯 Dame 3».');
  }
  if (a === 'ok' || a === 'no') {
    const hecho = marcar(o, de, String(d.valor || ''), a === 'ok' ? 'escrito' : 'no', ahora);
    const quedan = pendientes(o, de, ahora);
    if (!hecho) return tandaMsg({ tanda: quedan, ya: true });
    if (!quedan.length) return V.avisoMsg('🙌 ¡Tanda lista! Si vuelven a competir, cuentan para ti. Cuando quieras, «🎯 Dame 3» otra vez.');
    return tandaMsg({ tanda: quedan, ya: true });
  }
  return V.avisoMsg('Ese botón ya no anda.');
}
