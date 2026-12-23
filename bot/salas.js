// 🎤 LAS SALAS DE CYPHER: EL TURNO EN EL APODO Y UN PANEL FIJO POR SALA (14/12/2026).
//
// Dlx, 14/12/2026: *«que cada canal de voz tenga su panel… como si el canal fuese tuyo… si la mayoría vota que quiere sacar a
// alguien del canal temporalmente, lo hace… el líder es el número 1, el segundo que se une es el 2… un botón de randomizar
// turnos… limitar el canal… para que la misma gente modere sus canales sin la necesidad de un mod… reportar, ayuda»*. Y al ver
// el primer panel: *«que detecte en vivo quién es el siguiente, eso va a ocupar bastante. No hace eso. Me refería en el apodo…
// dentro del canal de voz»* → el turno va en el APODO, «🎤 1 · Valen», y el panel no se edita con cada entrada.
//
// CÓMO ANDA:
//   · EL GRABADOR (grabador/salas.js) manda, cuando cambia quién está, la gente de cada sala con su hora de llegada y su apodo
//     (`/sala` → `ciclo()`). Acá se guarda el orden y se le pone a cada uno su número en el apodo (`APODO`), sólo a quien le
//     cambió. Quien sale recupera el apodo que tenía al entrar (`b`). Si alguien se va, los de atrás suben un número.
//   · 👑 EL 🎤 1 ES EL LÍDER: elige el límite y mezcla los turnos. El staff (`STAFF`) puede todo.
//   · EL PANEL es UN mensaje fijo por sala, en el chat del canal de voz: se publica la primera vez y sólo se edita si cambia el
//     límite. Desde el 22/12/2026, con el estilo del dragón (bot/dragon.js) y la portada, el color y los beats de cada sala
//     (`ESTILOS`): Dlx, *«un panel especial para ellos… y que la función sea la misma… hay que decorarlo un poco más»*. Los botones (`cyp:<acción>`, en bot/worker.js) llegan a `accion()`.
//   · ⬇️ EL PANEL BAJA SOLO (22/12/2026, `bajar()`): Dlx, por los avisos de los bots de música: *«el panel se va a quedar atrás,
//     nadie lo va a usar»*. Discord no deja FIJAR mensajes en el chat de un canal de voz (50019), así que cuando ENTRA alguien y el
//     panel tiene `TAPADO` mensajes o más debajo, se publica de nuevo al final y se borra el viejo. No hay reloj ni se revisa
//     nada solo: es una lectura por entrada, y ninguna si el panel tiene menos de `BAJAR_MIN` minutos.
//   · 🗳️ VOTAR PARA SACAR: cada uno de la sala vota una vez por persona; con la mayoría de los demás (y al menos `VOTOS_MIN`),
//     ULAYA la desconecta y no puede volver a ESA sala por `BAN_MIN` minutos (un permiso del canal que `vuelta()` saca solo).
//     Queda anotado en el canal de ayuda. Al staff no se lo saca por votos.
//   · 🆘 PEDIR AYUDA: avisa en el canal del staff (`AYUDA`) quién pide y quién está en la sala.
// ⚠️ A quien tiene un rol más alto que ULAYA (o al dueño del servidor) Discord no deja cambiarle el apodo: se sigue sin él.
// ⚠️ Nada por DM. ⚠️ Los nombres y los IDs de la sala viven sólo acá (no van a la página ni al repo).
import * as V from './vista.js';
import * as DR from './dragon.js';

export const GUILD = '841017460341604382';
//: quién puede todo en una sala: Directiva, Admins, Jefe de Área, Host y el equipo de cyphers (el último, de cyphers_area.py)
export const STAFF = ['858495852610715679', '1335780136099774555', '1517215992772694166', '1504250934195388526', '1582196652779897014'];
//: adónde llegan «Pedir ayuda» y los que salen por votos: ╏🆘╏ayuda-salas, del equipo de cyphers (herramientas/cyphers_area.py)
export const AYUDA = '1582196666641944616';
//: ⏸️ el interruptor: con `false` el grabador puede mandar, pero no se toca ningún apodo ni se publica panel. Prendido con el «Sí» de Dlx, 14/12/2026
export const PRENDIDO = { si: true };
export const BAN_MIN = 15;
export const VOTOS_MIN = 3;
export const LIMITES = [0, 4, 6, 8, 10];
//: ⬇️ cuántos mensajes debajo del panel ya lo tapan, y cada cuántos minutos, como mucho, se lo baja
export const TAPADO = 3;
export const BAJAR_MIN = 10;
//: 🎧 las cuatro salas con beats las 24 horas (Dlx, 22/12/2026), cada una con su bot de música
export const SALAS = { boombap: '1575818733174136842', tempo: '1585003420014874674', drill: '1585002446483103774', mix: '1575818727922999296' };
//: ⚠️ a dónde manda el bot a quien pregunta por «el cypher». Las de niveles (general, primeros pasos, intermedio, avanzado) ya no
//: existen: quien necesite una sala la toma de acá, no escribe otro ID
export const SALA = SALAS.boombap;
export const PON_BEATS = '1515939185075163216';
//: 🐉 el cypher de ULAYA (Dlx, 23/12/2026: *«un cypher central que ULAYA tendrá que manejar… y como 2 canales de cyphers aparte»*):
//: ahí convoca bot/cypher_convoca.py. Las libres son «cypher #1» y «cypher #2»
export const CENTRAL = '1585183717427642368';
//: el estilo sale del NOMBRE del canal: portada (`p_sala_…`, bot/dragon_piezas.js), color y qué suena. La que no dice ninguno, la de mix
export const ESTILOS = [
  [/boom ?bap/, 'boombap', 0xF0860C, 'Beats de **boombap** a toda hora.'],
  [/doble ?t(iem|em)po/, 'tempo', 0x6D3BFF, 'Beats de **doble tempo** a toda hora.'],
  [/drill/, 'drill', 0x1BA7D8, 'Beats de **drill** a toda hora.'],
  [/cypher central/, 'cypher', 0xF01C8A, 'El cypher de **ULAYA**: cuando avisa, es aquí. Pon tu beat en <#' + PON_BEATS + '>: `j!p` y el enlace.'],
  // 🎤 las salas libres (Dlx, 22/12/2026): sin bot fijo, cada uno pone su beat con Jockie en 【💿】pon-beats
  [/cypher/, 'cypher', 0xE0B010, 'Pon **tu beat** en <#' + PON_BEATS + '>: escribe `j!p` y el enlace.'],
  [/./, 'mix', 0xD6125F, 'Beats de **todos los estilos** a toda hora.'],
];
export const estiloDe = (nombre) => ESTILOS.find(([re]) => re.test(limpio(nombre).normalize('NFKD').toLowerCase()));
const DC = 'https://discord.com/api/v10';
const UA = 'DiscordBot (https://underlegends.pages.dev, 1)';
const SNOW = /^[0-9]{15,22}$/;
const CONECTAR = 1 << 20;
const SIN_AVISO = 1 << 12;   // SUPPRESS_NOTIFICATIONS
const esc = (s) => String(s || '').replace(/([\\*_~|`>])/g, '\\$1');

/** 🎤 El apodo con el turno (Dlx eligió «🎤 1 · Valen»), dentro de los 32 de Discord. Pura. */
export const APODO = (n, nombre) => { const p = '🎤 ' + n + ' · '; return p + [...String(nombre || 'MC')].slice(0, 32 - [...p].length).join('').trim(); };
/** El apodo sin el turno, por si ya lo traía (un reinicio, o el que puso ULAYA). Pura. */
export const sinTurno = (k) => String(k || '').replace(/^🎤 ?\d+ · /u, '').trim();

export function tablas(sql) {
  sql.exec("CREATE TABLE IF NOT EXISTS sala (canal TEXT PRIMARY KEY, nombre TEXT NOT NULL DEFAULT '', msg TEXT NOT NULL DEFAULT '', "
    + "orden TEXT NOT NULL DEFAULT '[]', nombres TEXT NOT NULL DEFAULT '{}', turno INTEGER NOT NULL DEFAULT 0, limite INTEGER NOT NULL DEFAULT 0, t INTEGER NOT NULL)");
  sql.exec('CREATE TABLE IF NOT EXISTS sala_voto (canal TEXT NOT NULL, contra TEXT NOT NULL, quien TEXT NOT NULL, t INTEGER NOT NULL, '
    + 'PRIMARY KEY (canal, contra, quien)) WITHOUT ROWID');
  sql.exec('CREATE TABLE IF NOT EXISTS sala_ban (canal TEXT NOT NULL, quien TEXT NOT NULL, hasta INTEGER NOT NULL, PRIMARY KEY (canal, quien)) WITHOUT ROWID');
}
//: para «olvidarme»
export const TABLAS_QUIEN = ['sala_voto', 'sala_ban'];

const leerJ = (s, d) => { try { return JSON.parse(s); } catch (e) { return d; } };
const pedir = (o, ruta, metodo = 'GET', cuerpo) => fetch(DC + ruta, { method: metodo,
  headers: { Authorization: 'Bot ' + o.env.DISCORD_TOKEN, 'User-Agent': UA, 'Content-Type': 'application/json' },
  body: cuerpo ? JSON.stringify(cuerpo) : undefined });
/** Cuándo se publicó un mensaje, de su ID (los snowflakes de Discord llevan la hora). Pura. */
export const horaDe = (id) => (SNOW.test(String(id || '')) ? Number(BigInt(id) >> 22n) + 1420070400000 : 0);
/** El nombre del canal sin la decoración («【🎧】cypher intermedio» → «Cypher intermedio»). Pura. */
export const limpio = (n) => { const x = String(n || 'sala').replace(/^[^\p{L}\p{N}]+/u, '').trim() || 'sala'; return x[0].toUpperCase() + x.slice(1); };

/** 🔢 El orden nuevo: los que siguen, en el orden que tenían; los que llegaron, al final, por hora de llegada. Pura. */
export function reordenar(antes, gente) {
  const hay = new Set(gente.map((g) => String(g.q)));
  const quedan = (antes || []).filter((q) => hay.has(String(q)));
  const nuevos = gente.slice().sort((a, b) => Number(a.t) - Number(b.t)).map((g) => String(g.q)).filter((q) => !quedan.includes(q));
  return quedan.concat(nuevos);
}

/** 🎛️ El panel FIJO de una sala (V2): no dice quién está, eso lo dicen los apodos. Pura. */
export function panelMsg(s) {
  const [, k, color, suena] = estiloDe(s.nombre);
  const menu = (c) => ({ type: 1, components: [Object.assign({ min_values: 1, max_values: 1 }, c)] });
  return DR.panel(color, [
    DR.im('p_sala_' + k, limpio(s.nombre)),
    V.T(suena + ' Tu turno es **el número de tu apodo** 🎤'),
    DR.fila('mezcla', 'Los turnos', 'El 🎤 1 cambia **el orden** al azar.', DR.bot('🔀', 'Mezclar', 'cyp:mez')),
    DR.fila('salta', 'Tu turno', 'Pasas **al final** y sigue el que viene.', DR.bot('✋', 'Saltar', 'cyp:sal')),
    DR.fila('rep', '¿Problemas?', 'Viene **el staff** a ayudarte.', DR.bot('🆘', 'Ayuda', 'cyp:ayu', 4)),
    menu({ type: 3, custom_id: 'cyp:lim', placeholder: '👥 Cuánta gente entra (lo elige el 🎤 1)',
      options: LIMITES.map((n) => ({ label: n ? 'Entran hasta ' + n + ' personas' : 'Sin límite de gente', value: String(n), emoji: { name: '👥' }, default: (Number(s.limite) || 0) === n })) }),
    menu({ type: 5, custom_id: 'cyp:vot', placeholder: '🗳️ Votar para sacar a alguien' }),
  ]);
}

function leer(o, canal) {
  tablas(o.sql);
  const f = o.sql.exec('SELECT * FROM sala WHERE canal = ?', String(canal)).toArray()[0];
  return f ? Object.assign({}, f, { orden: leerJ(f.orden, []), nombres: leerJ(f.nombres, {}) }) : null;
}
// ⚠️ `msg` no se pisa acá, sólo en `anotarPanel()`: un botón que tarda (los apodos van de a uno) guardaría el ID de un panel que
// mientras tanto se bajó, y la próxima vez habría dos paneles
function guardar(o, s, ahora = Date.now()) {
  o.sql.exec('INSERT INTO sala (canal, nombre, msg, orden, nombres, turno, limite, t) VALUES (?, ?, ?, ?, ?, 0, ?, ?) '
    + 'ON CONFLICT(canal) DO UPDATE SET nombre = excluded.nombre, orden = excluded.orden, nombres = excluded.nombres, '
    + 'limite = excluded.limite, t = excluded.t', String(s.canal), String(s.nombre || ''), String(s.msg || ''),
  JSON.stringify(s.orden || []), JSON.stringify(s.nombres || {}), Number(s.limite) || 0, ahora);
}

function anotarPanel(o, s, id) {
  s.msg = String(id);
  guardar(o, s);
  o.sql.exec('UPDATE sala SET msg = ? WHERE canal = ?', s.msg, String(s.canal));
}

/** ✏️ El panel: lo publica si no hay (o lo borraron) y lo edita si se le pide (el límite). */
async function pintar(o, s, editar = false) {
  if (!o.env || !o.env.DISCORD_TOKEN) return 0;
  const m = panelMsg(s);
  s.msg = (leer(o, s.canal) || s).msg || '';
  if (s.msg) {
    if (!editar) return 0;
    const r = await pedir(o, `/channels/${s.canal}/messages/${s.msg}`, 'PATCH', m);
    if (r.status !== 404) return r.status;
  }
  const r = await pedir(o, `/channels/${s.canal}/messages`, 'POST', m);
  const j = r.ok ? await r.json().catch(() => ({})) : {};
  if (j.id) anotarPanel(o, s, j.id);
  return r.status;
}

const bajando = new Set();
/**
 * ⬇️ Si el panel quedó tapado, uno nuevo al final (sin aviso) y afuera el viejo. Devuelve si lo bajó. Primero publica y después
 * borra: si Discord no deja publicar, queda el que estaba.
 */
export async function bajar(o, s, ahora = Date.now()) {
  if (!o.env || !o.env.DISCORD_TOKEN || bajando.has(s.canal)) return false;
  const viejo = (leer(o, s.canal) || {}).msg || '';
  if (!viejo || ahora - horaDe(viejo) < BAJAR_MIN * 60000) return false;
  bajando.add(s.canal);
  try {
    const r = await pedir(o, `/channels/${s.canal}/messages?after=${viejo}&limit=${TAPADO}`);
    const abajo = r.ok ? await r.json().catch(() => []) : [];
    if (!Array.isArray(abajo) || abajo.length < TAPADO) return false;
    const m = panelMsg(s);
    m.flags = (Number(m.flags) || 0) | SIN_AVISO;
    const p = await pedir(o, `/channels/${s.canal}/messages`, 'POST', m);
    const j = p.ok ? await p.json().catch(() => ({})) : {};
    if (!j.id) return false;
    anotarPanel(o, s, j.id);
    await pedir(o, `/channels/${s.canal}/messages/${viejo}`, 'DELETE');
    return true;
  } catch (e) { return false; } finally { bajando.delete(s.canal); }
}

/** ¿Está en otra sala ahora? (entonces su apodo lo maneja esa, no se le devuelve el de antes) */
const enOtra = (o, canal, q) => o.sql.exec('SELECT orden FROM sala WHERE canal != ?', String(canal)).toArray()
  .some((f) => leerJ(f.orden, []).includes(q));

/**
 * 🏷️ Los apodos: a cada uno su número (sólo si le cambió: `p` es el último que se le puso) y a los que salieron, el apodo que
 * tenían al entrar. `nombres[q] = {n, b, p}`: nombre para mostrar, apodo base (null: no tenía) y número puesto. Devuelve cuántos.
 */
async function apodos(o, s, salieron = []) {
  let n = 0;
  for (const [k, q] of s.orden.entries()) {
    const x = s.nombres[q];
    if (!x || Math.abs(x.p) === k + 1) continue;
    const r = await pedir(o, `/guilds/${GUILD}/members/${q}`, 'PATCH', { nick: APODO(k + 1, x.b || x.n) });
    x.p = r.ok ? k + 1 : -(k + 1);      // negativo: Discord no deja (rol más alto o dueño): no se reintenta hasta que cambie el número
    if (r.ok) n++;
  }
  for (const [q, x] of salieron) {
    if (!x || !(x.p > 0) || enOtra(o, s.canal, q)) continue;
    const r = await pedir(o, `/guilds/${GUILD}/members/${q}`, 'PATCH', { nick: x.b || null });
    if (r.ok) n++;
  }
  return n;
}

/**
 * 🔁 `/sala-ciclo`, del grabador: `{c, n, gente: [{q, n, k, t}]}` (sin bots; `k` el apodo de hoy, `t` la hora de llegada).
 * Guarda el orden, pone los números en los apodos, devuelve el suyo a los que salieron y publica el panel si no hay.
 */
export async function ciclo(o, d, ahora = Date.now()) {
  const c = String((d && d.c) || '');
  if (!SNOW.test(c)) return { error: 'faltan datos' };
  if (!PRENDIDO.si) return { ok: true, apagado: true };
  const gente = (Array.isArray(d.gente) ? d.gente : []).filter((g) => g && SNOW.test(String(g.q))).slice(0, 99);
  const s = leer(o, c) || { canal: c, nombre: '', msg: '', orden: [], nombres: {}, limite: 0 };
  s.nombre = String(d.n || s.nombre || '').slice(0, 100);
  // `panel: true` (herramientas/salas_canales.py): publica el panel aunque la sala esté vacía, o pone al día el que hay. No toca a
  // la gente: ese pedido no sabe quién está
  if (d.panel) { guardar(o, s, ahora); return { ok: true, panel: await pintar(o, s, true) }; }
  const antes = s.nombres || {};
  s.orden = reordenar(s.orden, gente);
  const nombres = {};
  for (const g of gente) {
    const q = String(g.q);
    nombres[q] = { n: String(g.n || 'alguien').replace(/\s+/g, ' ').slice(0, 40),
      b: antes[q] ? antes[q].b : (sinTurno(g.k) || null), p: antes[q] ? antes[q].p : 0 };
  }
  const salieron = Object.entries(antes).filter(([q]) => !nombres[q]);
  s.nombres = nombres;
  o.sql.exec('DELETE FROM sala_voto WHERE canal = ? AND (contra NOT IN (SELECT value FROM json_each(?)) OR quien NOT IN (SELECT value FROM json_each(?)))',
    c, JSON.stringify(s.orden), JSON.stringify(s.orden));
  guardar(o, s, ahora);
  const llego = s.orden.some((q) => !antes[q]);
  const cambiados = await apodos(o, s, salieron);
  guardar(o, s, ahora);
  const panel = s.orden.length && !s.msg ? await pintar(o, s) : 0;
  const bajo = llego && s.msg && !panel ? await bajar(o, s, ahora) : false;
  return { ok: true, gente: s.orden.length, apodos: cambiados, panel, bajo };
}

const esStaff = (roles, dueno) => !!dueno || (roles || []).some((r) => STAFF.includes(String(r)));

/**
 * 🎛️ `/sala-accion`, del Worker: `{accion, canal, quien, roles, valor, dueno}` → `{texto}` para quien tocó.
 * Acciones: `mez` · `sal` · `lim` (valor) · `vot` (valor: a quién) · `ayu`.
 */
export async function accion(o, d, ahora = Date.now()) {
  const s = leer(o, String((d && d.canal) || ''));
  const quien = String((d && d.quien) || '');
  if (!s || !(s.orden || []).length) return { texto: 'Esta sala está vacía: entra al canal de voz y te toca el 🎤 1.' };
  const staff = esStaff(d.roles, d.dueno);
  const adentro = s.orden.includes(quien);
  const lider = s.orden[0] === quien;
  const nom = (q) => ((s.nombres || {})[q] || {}).n || 'alguien';
  const a = String(d.accion || '');
  if (!adentro && !staff) return { texto: '🎤 Entra al canal de voz para usar el panel de esta sala.' };
  if (a === 'mez') {
    if (!lider && !staff) return { texto: '🔀 Mezclar los turnos es del 👑 líder (el 🎤 1).' };
    const ord = s.orden.slice();
    for (let k = ord.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [ord[k], ord[j]] = [ord[j], ord[k]]; }
    s.orden = ord;
    await apodos(o, s); guardar(o, s, ahora);
    return { texto: '🔀 Turnos mezclados: ahora el 🎤 1 es **' + esc(nom(s.orden[0])) + '**.' };
  }
  if (a === 'sal') {
    if (!adentro) return { texto: 'No estás en la sala.' };
    s.orden.splice(s.orden.indexOf(quien), 1); s.orden.push(quien);
    await apodos(o, s); guardar(o, s, ahora);
    return { texto: '✋ Listo: pasaste al final, ahora eres el 🎤 ' + s.orden.length + '.' };
  }
  if (a === 'lim') {
    const n = Number(d.valor);
    if (!LIMITES.includes(n)) return { texto: 'Ese límite no existe.' };
    if (!lider && !staff) return { texto: '👥 El límite lo elige el 👑 líder (el 🎤 1).' };
    const r = await pedir(o, `/channels/${s.canal}`, 'PATCH', { user_limit: n });
    if (!r.ok) return { texto: '⚠️ No pude cambiar el límite (' + r.status + ').' };
    s.limite = n; guardar(o, s, ahora); await pintar(o, s, true);
    return { texto: n ? '👥 La sala queda para ' + n + ' como mucho.' : '👥 La sala queda sin límite.' };
  }
  if (a === 'vot') {
    const contra = String(d.valor || '');
    if (!adentro) return { texto: '🗳️ Para votar tienes que estar en la sala.' };
    if (contra === quien) return { texto: 'No puedes votarte a ti.' };
    if (!s.orden.includes(contra)) return { texto: 'Esa persona no está en esta sala.' };
    // 🛡️ al staff no se lo saca por votos: sus roles, de Discord (el Worker sólo sabe los de quien toca)
    const mc = await pedir(o, `/guilds/${GUILD}/members/${contra}`).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
    if (esStaff(mc.roles || [], false)) return { texto: '🛡️ Al staff no se lo saca por votos: toca «Pedir ayuda».' };
    o.sql.exec('INSERT OR IGNORE INTO sala_voto (canal, contra, quien, t) VALUES (?, ?, ?, ?)', s.canal, contra, quien, ahora);
    const votos = Number((o.sql.exec('SELECT COUNT(*) AS n FROM sala_voto WHERE canal = ? AND contra = ?', s.canal, contra).toArray()[0] || {}).n) || 0;
    const hace = Math.max(VOTOS_MIN, Math.floor((s.orden.length - 1) / 2) + 1);
    if (votos < hace) return { texto: '🗳️ Tu voto cuenta: **' + votos + ' de ' + hace + '** para sacar a ' + esc(nom(contra)) + '.' };
    // la mayoría: afuera por BAN_MIN minutos (su apodo vuelve solo cuando el grabador avise que salió)
    await pedir(o, `/guilds/${GUILD}/members/${contra}`, 'PATCH', { channel_id: null });
    await pedir(o, `/channels/${s.canal}/permissions/${contra}`, 'PUT', { type: 1, allow: '0', deny: String(CONECTAR) });
    o.sql.exec('INSERT OR REPLACE INTO sala_ban (canal, quien, hasta) VALUES (?, ?, ?)', s.canal, contra, ahora + BAN_MIN * 60000);
    o.sql.exec('DELETE FROM sala_voto WHERE canal = ? AND contra = ?', s.canal, contra);
    try {
      await pedir(o, `/channels/${AYUDA}/messages`, 'POST', V.mensaje({ color: V.COLOR.rojo, efimero: false, menciones: { parse: [] }, dentro: [
        V.T('### 🗳️ Salió por votos de una sala\n<@' + contra + '> salió de <#' + s.canal + '> por ' + BAN_MIN + ' minutos: lo votaron '
          + votos + ' de ' + (s.orden.length - 1) + '.')] }));
    } catch (e) { /* sigue */ }
    return { texto: '🗳️ Con tu voto se llegó a la mayoría: ' + esc(nom(contra)) + ' sale de la sala ' + BAN_MIN + ' minutos.' };
  }
  if (a === 'ayu') {
    const gente = s.orden.map((q) => '<@' + q + '>').join(' ');
    const r = await pedir(o, `/channels/${AYUDA}/messages`, 'POST', V.mensaje({ color: V.COLOR.amar, efimero: false, menciones: { parse: [] }, dentro: [
      V.T('### 🆘 Piden ayuda en una sala\n<@' + quien + '> en <#' + s.canal + '>\n-# En la sala (' + s.orden.length + '): ' + gente)] }));
    return { texto: r.ok ? '🆘 Listo: le avisé al staff. Alguien va a pasar por la sala.' : '⚠️ No pude avisar: prueba de nuevo.' };
  }
  return { texto: 'Ese botón ya no anda.' };
}

/** ⏰ Desde el vigía (cada 5 min): los que salieron por votos vuelven a poder entrar cuando se cumple su tiempo. */
export async function vuelta(o, ahora = Date.now()) {
  tablas(o.sql);
  let n = 0;
  for (const b of o.sql.exec('SELECT canal, quien FROM sala_ban WHERE hasta <= ?', ahora).toArray()) {
    try { await pedir(o, `/channels/${b.canal}/permissions/${b.quien}`, 'DELETE'); } catch (e) { continue; }
    o.sql.exec('DELETE FROM sala_ban WHERE canal = ? AND quien = ?', b.canal, b.quien);
    n++;
  }
  return n;
}
