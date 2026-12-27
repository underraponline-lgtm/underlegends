// 🐣 PARA LOS NUEVOS: LA INSCRIPCIÓN (28/11/2026).
//
// Por qué existe: el 80 % de la gente juega un evento y no vuelve. Cuando Dlx les ofreció a mano a los nuevos «un evento
// sólo para los que empiezan», el 95 % dijo que sí, pero solo no lo podía organizar. Esto junta a los interesados solo y
// le avisa al staff cuando ya hay grupo. Lo decidido:
//   · SE JUEGA SIEMPRE EN DRA, y el panel vive en el canal que termina en «evento-nuevos» (todos lo ven, nadie escribe).
//   · NO ES SÓLO UNA COMPETENCIA (Dlx, 28/11/2026: «no necesariamente hacer eventos de nuevos, necesariamente
//     competencias; puede ser dinámicas, cyphers, entrenamiento, etc.»): son varias ACTIVIDADES, cada una con su botón,
//     su contador y su tamaño de grupo. Viven en UNA tabla, `ACTIVIDADES`, acá abajo: para cambiar un tamaño o sumar una,
//     se toca esa tabla y nada más. Uno puede estar en varias a la vez.
//   · ES PARA LOS QUE EMPIEZAN: 2 eventos o menos en la temporada (`jugo_temp`, lo que manda el ciclo con `racha_cfg.temp`,
//     como `tempJugo()` de bot/tienda.js). Quien no está en esa tabla no jugó: cuenta 0.
//   · NO PIDE ESTAR VERIFICADO: es justo para quien recién llega.
//   · CADA ANOTACIÓN DURA 21 DÍAS (cada actividad la suya): el día y la hora todavía no están decididos, y una lista de
//     hace dos meses le haría convocar al staff a gente que ya se fue.
//   · CADA VEZ QUE UNA ACTIVIDAD LLEGA A UN MÚLTIPLO DE SU GRUPO, UN mensaje en el canal privado del staff que termina en
//     «recibidor» (`•「🚪」recibidor`), con los nombres y sus menciones —sin que suene nadie— y lo mismo a la campana de Dlx.
//   · El día, la hora, el premio y quién lo conduce NO están decididos: acá no se agenda nada.
//
// ⚠️ EL PANEL ES UN SOLO MENSAJE QUE SE EDITA, nunca uno nuevo: los contadores cambian con cada clic, y un mensaje por
// cambio sería una pared en un canal donde nadie puede escribir. Lo publica una vez el objeto (`panel()`, a pedido de
// `herramientas/evento_nuevos_panel.py`) y queda anotado en `nuevos_panel`.
// ⚠️ NUNCA POR DM: todo lo que ve el jugador es la respuesta efímera del botón.
// ⚠️ Los botones son `evn:<actividad>` (entra o sale de esa, alternando) y `evn:no` (sale de todas), sin dueño: el panel
// es de todos y quién toca lo firma Discord. `evn:si` era el único botón del primer panel (la competencia): sigue
// queriendo decir «Competencia», para que un panel viejo que quedó en el canal no se rompa.
//
// 🔁 Y DESDE EL MISMO 28/11/2026, UN SEGUNDO PANEL: «DE REGRESO», PARA LOS INACTIVOS (Dlx: «quizás canales diferentes
// para ellos»). Es el mismo mecanismo con OTRA tabla de actividades (`ACTIVIDADES_VUELVE`) y otra regla para entrar:
//   · ES PARA LOS INACTIVOS POR NUESTRA REGLA: jugaron en la temporada y hace 45 días o más que no juegan en ningún socio.
//     La regla vive en `bot/inactivos.py`; el ciclo le manda al objeto quiénes son (con los primerizos, campo `inact`) y
//     el objeto los guarda en `regreso_inact` (`regresoCiclo()`). Quien no está ahí no se anota; si el ciclo todavía no
//     mandó nada, no se sabe y lo dice.
//   · EL PANEL VIVE EN EL CANAL QUE TERMINA EN «de-regreso» (EVENTOS DRA), que sólo ven el rol Inactivo y el staff
//     (`herramientas/evento_nuevos_panel.py --vuelve`).
//   · LOS BOTONES SON `evn:v-<actividad>` y `evn:v-no`: el mismo prefijo `evn` (el Worker no cambia), y la `v-` dice el
//     panel. Las tablas, aparte: `regreso_anot`, `regreso_panel`, `regreso_hito`.
//   · EL DÍA QUE ALGUIEN CRUZA LOS 45, UN aviso en su campana (una vez: la clave lleva el día de su último evento), que
//     el buzón de hilos privados de DRA lee (bot/buzon.js). Nunca por DM.
import * as V from './vista.js';
import * as DR from './dragon.js';
// 🎀 la decoración de DRA (28/11/2026): el título, el punto blanco de cada actividad, la línea (bot/deco.js). Los dos
// paneles viven en DRA
import * as D from './deco.js';
// 🎨 las imágenes de abajo (14/12/2026, Dlx: «tiene que haber una imagen bonita ahí abajo… todo tiene que ser visualizado,
// bonito»): `nuevos` para el panel y `nuevos-<actividad>` para el anuncio de cada evento agendado. Ver bot/banners_dra.py
import { BANNERS } from './banners_dra.js';
// 🔔 «Avísame» por privado, sólo a quien lo toca (14/12/2026). Ver bot/recordatorios.js
import * as REC from './recordatorios.js';

/**
 * 🎛️ LAS ACTIVIDADES: `id` (va en el botón y en la tabla: corto y para siempre), `emoji`, `nombre` y `grupo` (cada cuántos
 * se le avisa al staff). El orden es el de los botones. Dlx, 28/11/2026.
 */
export const ACTIVIDADES = [
  { id: 'comp', emoji: '⚔️', nombre: 'Competencia', grupo: 8 },
  { id: 'cypher', emoji: '🎤', nombre: 'Cypher', grupo: 4 },
  { id: 'din', emoji: '🎲', nombre: 'Dinámica', grupo: 6 },
  { id: 'entr', emoji: '🧠', nombre: 'Entrenamiento', grupo: 3 },
];
/**
 * 🔁 LAS DE «DE REGRESO»: su propia tabla, así un tamaño o una actividad se cambia sin tocar la de los nuevos. Arrancan
 * iguales a las de los nuevos; lo que cambie, lo decide Dlx acá.
 */
export const ACTIVIDADES_VUELVE = [
  { id: 'comp', emoji: '⚔️', nombre: 'Competencia', grupo: 8 },
  { id: 'cypher', emoji: '🎤', nombre: 'Cypher', grupo: 4 },
  { id: 'din', emoji: '🎲', nombre: 'Dinámica', grupo: 6 },
  { id: 'entr', emoji: '🧠', nombre: 'Entrenamiento', grupo: 3 },
];
//: la del primer panel (`evn:si`) y la de las filas de antes de que hubiera actividades
export const ACT_VIEJA = 'comp';
export const MAX_EVENTOS = 2;
export const DIAS = 21;
//: 🔁 los días sin jugar de la regla (el número vive en `bot/inactivos.py`, `DIAS`: acá sólo se muestra y se usa para
//: el aviso del día en que se cruza) y cuántos días después todavía se avisa (`AVISO_DIAS` de allá)
export const VUELVE_DIAS = 45;
export const VUELVE_AVISO_DIAS = 3;
//: 🔁 el aviso en la campana el día que alguien cruza los 45 (lo lee el buzón de hilos privados)
export const VUELVE_AVISAR = true;
//: lo que va delante de la actividad en el botón del panel «De regreso»: `evn:v-comp`, `evn:v-no`
export const PRE_VUELVE = 'v-';
//: el canal de `eventos-hoy` de DRA (`CANAL_RED` en avisos.js): a donde va quien ya no es nuevo
export const CANAL_EVENTOS_HOY = '1500690475089399858';
export const GUILD_DRA = '841017460341604382';
/** las tablas con `quien`: se mudan con la cuenta (`mudarCuenta()`) y se borran con «olvidarme» (`olvidar()`) */
export const TABLAS_QUIEN = ['nuevos_anot', 'regreso_anot', 'regreso_inact', 'nuevos_fb', 'nuevos_host', 'rec_pedido'];

const DIA_MS = 24 * 3600 * 1000;
const QUIEN = /^[0-9]{5,25}$/;
const DC = 'https://discord.com/api/v10';
const UA = 'DiscordBot (https://underlegends.pages.dev, 1)';
// el mismo escape que `escMd()` de avisos.js: un nombre con `*` o `_` no rompe la lista del staff
const esc = (s) => String(s || '').replace(/([\\*_~|`>])/g, '\\$1');
const POR_ID = new Map(ACTIVIDADES.map((a) => [a.id, a]));
const POR_ID_V = new Map(ACTIVIDADES_VUELVE.map((a) => [a.id, a]));
export const actividad = (id) => POR_ID.get(id === 'si' ? ACT_VIEJA : id) || null;
/** 🔁 la actividad de «De regreso» con ese id (sin la `v-`) */
export const actividadVuelve = (id) => POR_ID_V.get(id) || null;
/** ¿Lo que trae el botón (`evn:<esto>`) es algo que el objeto entiende? `no`, `si`, una actividad, o lo mismo con `v-` */
export const accionValida = (x) => {
  const s = String(x || '');
  // 🐣 «¿cómo te fue?» (`fb-<llave>-<1|2|3>`) y 🎙️ los que conducen (`host` entra o sale de la rueda, `conduzco-<act>`)
  if (/^fb-[0-9]{1,6}-[123]$/.test(s) || s === 'host' || /^conduzco-[a-z-]{1,12}$/.test(s)) return true;
  // 📋 el tablero del equipo (14/12/2026): «Agendar» de una actividad, y «Se hizo» / «Cancelar» de un agendado
  if (/^ag-/.test(s)) return !!actividad(s.slice(3));
  if (/^(ok|x)-[0-9]{1,6}$/.test(s)) return true;
  // 🙋📊 lo que sólo se mira: en el panel (mis anotaciones, próximos, qué es cada una) y en el tablero (anotados, números…)
  if (/^i-(mias|prox|que|ver|num|ayuda|act)$/.test(s)) return true;
  // 🎛️ el panel de control (14/12/2026): el menú del panel, abrir una actividad o un agendado, recordar y cambiar
  if (s === 'menu' || s === 'sel-ag' || /^(rec|ed|av)-[0-9]{1,6}$/.test(s)) return true;
  if (/^p-/.test(s)) return !!actividad(s.slice(2));
  if (s.startsWith(PRE_VUELVE)) { const r = s.slice(PRE_VUELVE.length); return r === 'no' || !!actividadVuelve(r); }
  return s === 'no' || !!actividad(s);
};
const titulo = (a) => a.emoji + ' ' + a.nombre;

// ── 🔁 los dos paneles: lo que cambia entre uno y otro ──────────────────────────────────────────────────────────────
const TIPOS = {
  nuevos: { tipo: 'nuevos', acts: ACTIVIDADES, act: actividad, tabla: 'nuevos_anot', panelK: 'nuevos_panel',
    hitoK: 'nuevos_hito', pre: '', emoji: '🐣', nombre: 'Para los nuevos', bandeja: 'nuevos:' },
  vuelve: { tipo: 'vuelve', acts: ACTIVIDADES_VUELVE, act: actividadVuelve, tabla: 'regreso_anot', panelK: 'regreso_panel',
    hitoK: 'regreso_hito', pre: PRE_VUELVE, emoji: '🔁', nombre: 'De regreso', bandeja: 'regreso-hito:' },
};
const tipoDe = (t) => TIPOS[t === 'vuelve' ? 'vuelve' : 'nuevos'];
/** `[tipo, acción sin la v-]` de lo que trae el botón */
const partirAccion = (x) => {
  const s = String(x || '');
  return s.startsWith(PRE_VUELVE) ? [TIPOS.vuelve, s.slice(PRE_VUELVE.length)] : [TIPOS.nuevos, s];
};

export function nuevosTablas(sql) {
  // 🔁 LA DE ANTES ERA UNA FILA POR PERSONA (la primera versión, del mismo 28/11, sólo la competencia): se pasa a una por
  // persona y actividad, y lo que había queda en la competencia. SQLite no cambia una clave primaria: se copia y se renombra
  // (preguntando con un SELECT y no con PRAGMA: el objeto no deja usar todos los PRAGMA)
  let existe = false, conAct = false;
  try { sql.exec('SELECT quien FROM nuevos_anot LIMIT 1').toArray(); existe = true; } catch (e) { existe = false; }
  if (existe) { try { sql.exec('SELECT act FROM nuevos_anot LIMIT 1').toArray(); conAct = true; } catch (e) { conAct = false; } }
  if (existe && !conAct) {
    sql.exec('CREATE TABLE IF NOT EXISTS nuevos_anot2 (quien TEXT NOT NULL, act TEXT NOT NULL, nombre TEXT NOT NULL, ' +
      't INTEGER NOT NULL, PRIMARY KEY (quien, act)) WITHOUT ROWID');
    sql.exec('INSERT OR IGNORE INTO nuevos_anot2 (quien, act, nombre, t) SELECT quien, ?, nombre, t FROM nuevos_anot', ACT_VIEJA);
    sql.exec('DROP INDEX IF EXISTS nuevos_anot_t');
    sql.exec('DROP TABLE nuevos_anot');
    sql.exec('ALTER TABLE nuevos_anot2 RENAME TO nuevos_anot');
  }
  // quién se anotó a qué, con qué nombre (el de Discord en ese momento) y cuándo: de ahí salen el vencimiento y el orden
  sql.exec('CREATE TABLE IF NOT EXISTS nuevos_anot (quien TEXT NOT NULL, act TEXT NOT NULL, nombre TEXT NOT NULL, ' +
    't INTEGER NOT NULL, PRIMARY KEY (quien, act)) WITHOUT ROWID');
  // el vencimiento corre cada hora y el contador cuenta por actividad: con los índices leen sólo lo suyo
  sql.exec('CREATE INDEX IF NOT EXISTS nuevos_anot_t ON nuevos_anot (t)');
  sql.exec('CREATE INDEX IF NOT EXISTS nuevos_anot_act ON nuevos_anot (act, t)');
  // 🔁 «De regreso»: lo mismo, y quiénes son inactivos hoy (del ciclo: `regresoCiclo()`), con el día de su último evento
  sql.exec('CREATE TABLE IF NOT EXISTS regreso_anot (quien TEXT NOT NULL, act TEXT NOT NULL, nombre TEXT NOT NULL, ' +
    't INTEGER NOT NULL, PRIMARY KEY (quien, act)) WITHOUT ROWID');
  sql.exec('CREATE INDEX IF NOT EXISTS regreso_anot_t ON regreso_anot (t)');
  sql.exec('CREATE INDEX IF NOT EXISTS regreso_anot_act ON regreso_anot (act, t)');
  sql.exec('CREATE TABLE IF NOT EXISTS regreso_inact (quien TEXT PRIMARY KEY, ult TEXT NOT NULL, t INTEGER NOT NULL) WITHOUT ROWID');
  // 🐣 «¿cómo te fue?» después de jugar un evento de nuevos: una fila por persona y llave (`n`: 1 mal · 2 más o menos · 3 bien)
  sql.exec('CREATE TABLE IF NOT EXISTS nuevos_fb (quien TEXT NOT NULL, ll TEXT NOT NULL, n INTEGER, t INTEGER NOT NULL, '
    + 'PRIMARY KEY (quien, ll)) WITHOUT ROWID');
  // 🎙️ la rueda de los que conducen: quién se anotó y cuándo condujo por última vez (el que hace más que no, sigue)
  sql.exec('CREATE TABLE IF NOT EXISTS nuevos_host (quien TEXT PRIMARY KEY, nombre TEXT NOT NULL, t INTEGER NOT NULL, '
    + 'ult INTEGER NOT NULL DEFAULT 0, n INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID');
}

/** El nombre que se ve: el apodo del servidor, el nombre global o el usuario (como lo muestra Discord), sin saltos. */
export function nombreDe(i) {
  const m = (i && i.member) || {};
  const u = m.user || (i && i.user) || {};
  return String(m.nick || u.global_name || u.username || 'Sin nombre').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Sin nombre';
}

/** «de 8», «de 16»…: el próximo grupo que se completa (con 0, el primero) */
export const meta = (n, grupo) => Math.max(grupo, Math.ceil(n / grupo) * grupo);

//: qué es cada una, en un renglón (lo largo, en `QUE_ES`)
const CORTO = { comp: 'Una llave uno contra uno, con jurado.', cypher: 'Rapear en ronda, sin eliminaciones.',
  din: 'Juegos de rima en grupo, sin presión.', entr: 'Alguien del equipo te enseña lo básico.' };
function panelDe(k, cuentas, intro, pie, prox = []) {
  // 🎛️ COMO PANEL DE CONTROL (14/12/2026, Dlx al ver el de antes: «se ve feo»): cada actividad es una fila con su estado y su
  // botón al costado (se ve igual de ordenado en el celular que en la PC), lo demás en un menú, y la imagen adentro de la tarjeta
  const c = cuentas || {};
  // 📅 CON UN EVENTO AGENDADO, UN SOLO EVENTO Y UN SOLO BOTÓN (25/12/2026): el panel decía «¡Hay grupo! Estamos armando el día»
  // en las cuatro a la vez, y nadie sabía a qué venir ni cuándo. Las demás actividades quedan en el menú, sin perder a nadie
  const pf = (prox || [])[0], af = pf ? k.act(pf.act) : null;
  const sf = pf ? Math.floor(Number(pf.cuando) / 1000) : 0;
  const secs = af ? (() => {
    const n = Number(c[af.id]) || 0;
    return [DR.fila(DR.ACT[af.id], af.id === 'entr' ? 'Entrenar' : af.nombre, '**<t:' + sf + ':F>**\n<t:' + sf + ':R>' + (pf.donde ? ' · 📍 ' + esc(pf.donde) : ''),
      DR.bot('✋', 'Anotarme', 'evn:' + k.pre + af.id)),
    V.T((k.tipo === 'vuelve' && af.id === 'comp' ? 'Una llave entre gente que también vuelve, uno contra uno, con jurado.' : QUE_ES[af.id]) + '\n**👥 ' + n + (n === 1 ? ' anotado' : ' anotados') + '**' + (pf.hostn ? ' · 🎙️ Conduce ' + esc(pf.hostn) : ''))];
  })() : k.acts.map((a) => {
    const n = Number(c[a.id]) || 0;
    const hay = n >= a.grupo;
    const estado = hay ? '✅ ¡Hay grupo! Estamos armando el día' : 'Faltan ' + (meta(n, a.grupo) - n) + ' para el grupo';
    return DR.fila(DR.ACT[a.id], a.id === 'entr' ? 'Entrenar' : a.nombre, CORTO[a.id] + '\n**👥 ' + n + (n === 1 ? ' anotado' : ' anotados') + '** · ' + estado,
      DR.bot('✋', hay ? 'Sumarme' : 'Anotarme', 'evn:' + k.pre + a.id));
  });
  const p0 = (prox || [])[0];
  const a0 = p0 ? (k.act(p0.act) || { emoji: '🐣', nombre: p0.act }) : null;
  const s0 = p0 ? Math.floor(Number(p0.cuando) / 1000) : 0;
  const prox0 = af ? '¿Quieres que te avise? Un mensaje 30 minutos antes.' + ((prox || []).length > 1 && k.tipo === 'nuevos' ? '\n-# y ' + (prox.length - 1) + ' más en «Próximos»' : '')
    : p0 ? '📅 **Próximo:** ' + a0.emoji + ' ' + a0.nombre + ' · <t:' + s0 + ':F> (<t:' + s0 + ':R>)'
    + (p0.donde ? '\n-# 📍 ' + esc(p0.donde) : '') + ((prox || []).length > 1 ? '\n-# y ' + (prox.length - 1) + ' más en «Próximos»' : '') : '';
  // 🔁 «De regreso» no tiene el menú: con un evento agendado, las otras actividades van en botones chicos
  // 🐉 con el dragón (22/12/2026): la portada, las filas, la cola y al final el menú o «Ya no puedo»
  const c0 = k.tipo === 'nuevos' ? 'nuevos' : 'regreso';
  const filas = k.tipo === 'nuevos'
    ? [{ type: 1, components: [{ type: 3, custom_id: 'evn:menu', placeholder: '☰ Más opciones…', min_values: 1, max_values: 1, options: [
      { label: 'Mis anotaciones', value: 'mias', description: 'En cuáles estás y cuándo es', emoji: { name: '🙋' } },
      { label: 'Próximos', value: 'prox', description: 'Lo que ya tiene día y hora', emoji: { name: '📅' } },
      { label: '¿Qué es cada una?', value: 'que', description: 'Competencia, cypher, dinámica y entrenamiento', emoji: { name: '❓' } },
      // con un evento agendado, las otras se piden desde acá (tocarla otra vez, sale)
      ...(af ? k.acts.filter((a) => a.id !== af.id).map((a) => ({ label: 'Me interesa: ' + a.nombre, value: a.id, description: CORTO[a.id].slice(0, 95), emoji: { name: a.emoji } })) : []),
      { label: 'Ya no puedo', value: 'no', description: 'Salir de todas las actividades', emoji: { name: '🚪' } },
    ] }] }]
    : [V.fila(...(af ? k.acts.filter((a) => a.id !== af.id).map((a) => DR.bot(a.emoji, a.nombre, 'evn:' + k.pre + a.id, 2)) : []),
      DR.bot('🚪', 'Ya no puedo', 'evn:' + k.pre + 'no', 2))];
  // 🔔 al costado de la fecha, «Avísame» (Dlx, 14/12/2026): un privado 30 minutos antes, sólo a quien lo toca
  return DR.panel(DR.COL[c0], [DR.im('p_' + c0, k.nombre), DR.titulo(c0, c0 === 'nuevos' ? 'Empieza con gente como tú' : 'Te guardamos un lugar'), V.T(intro), ...secs,
    prox0 ? (p0.id ? V.seccion(prox0, V.boton('Avísame', 'evn:av-' + p0.id, 2, { emoji: { name: '🔔' } })) : V.T(prox0)) : null,
    DR.im('c_' + c0), ...filas, V.T('-# ' + pie)]);
}

/** 🎨 La imagen abajo de todo (después de los botones), como el anuncio de los 3.000. Sin imagen, el mensaje igual. Pura. */
export function conImagen(m, url, que) {
  if (url) m.components.push({ type: 12, items: [{ media: { url }, description: String(que || '').slice(0, 200) }] });
  return m;
}

/** 🐣 El panel del canal, en V2 y público: `cuentas` es `{actividad: anotados}`. Lo arma el objeto al publicarlo y en cada cambio. */
export function panelMsg(cuentas, prox = []) {
  return panelDe(TIPOS.nuevos, cuentas, 'Para quienes tienen ' + MAX_EVENTOS + ' eventos o menos. ' + ((prox || []).length ? 'Ya tiene día: toca **Anotarme** y te esperamos.'
    : 'Anótate y, cuando se arme el grupo, te avisamos aquí con el día.'),
  (prox || []).length ? 'Toca otra vez para salir. Tu lugar queda guardado hasta el evento.' : 'Toca otra vez para salir. La anotación dura ' + DIAS + ' días.', prox);
}

/** 🔁 El panel «De regreso», igual de público, con sus actividades y sus botones `evn:v-…` */
export function panelVuelveMsg(cuentas, prox = []) {
  const con = (prox || []).length > 0;
  return panelDe(TIPOS.vuelve, cuentas, 'Volver es más fácil con otros que también vuelven. ' + (con ? 'Ya tiene día: toca **Anotarme** y te esperamos.'
    : 'Anótate y te avisamos el día y la hora.'),
  con ? 'Toca otra vez para salir. Tu lugar queda guardado hasta el evento.' : 'Toca otra vez para salir. La anotación dura ' + DIAS + ' días.', prox);
}
const panelMsgDe = (k, c, o = null) => { const px = o ? proximos(o, Date.now(), k.tipo) : []; return k.tipo === 'vuelve' ? panelVuelveMsg(c, px) : panelMsg(c, px); };

/** 📣 El aviso al staff: los anotados a esa actividad, en orden, con su mención (que no suena: `allowed_mentions` vacío). */
export function staffMsg(lista, hito, act, tipo, host = null) {
  const k = tipoDe(tipo);
  const a = k.act(act) || k.act(ACT_VIEJA);
  const tope = 40;
  const filas = lista.slice(0, tope).map((x, j) => (j + 1) + '. ' + esc(x.nombre) + ' · <@' + x.quien + '>');
  if (lista.length > tope) filas.push('-# y ' + (lista.length - tope) + ' más');
  // 🎙️ LA RUEDA DE LOS QUE CONDUCEN (Dlx, 27/11: «host voluntario que rota»): le toca al que hace más que no conduce. Su
  // mención va AFUERA del recuadro (así le suena, y sólo a él); los anotados, adentro (no suenan)
  const m = V.mensaje({ color: V.COLOR.verde, efimero: false, menciones: host ? { parse: [], users: [String(host.quien)] } : { parse: [] },
    arriba: host ? ['🎙️ <@' + host.quien + '>, te toca conducir este.'] : [], dentro: [
      V.T('### ' + k.emoji + ' Ya hay ' + hito + ' anotados para ' + titulo(a)),
      V.T('-# ' + k.nombre + ' · grupos de ' + a.grupo),
      V.T(filas.join('\n')),
      V.T(host ? 'Le toca conducir a **' + esc(host.nombre) + '** (la rueda de los que conducen). Agéndenlo en el **📋 tablero de nuevos**.'
        : 'Nadie se anotó para conducir todavía: **«🎙️ Quiero conducir»** te suma a la rueda. Agéndenlo en el **📋 tablero de nuevos**.'),
    ], filas: [[V.boton('Lo conduzco yo', 'evn:conduzco-' + a.id, 3, { emoji: { name: '✋' } }),
      V.boton('Quiero conducir', 'evn:host', 2, { emoji: { name: '🎙️' } })]] });
  return m;
}

/** Lo que contesta el botón, efímero, a partir de lo que dijo el objeto (`anotar()`): qué pasó y en cuáles está ahora. */
export function respuestaTxt(j) {
  const x = j || {};
  const k = tipoDe(x.tipo);
  const a = k.act(x.act);
  const mias = (x.mias || []).map(k.act).filter(Boolean);
  const estoy = mias.length ? '\n-# Ahora estás en: ' + mias.map(titulo).join(' · ') + '.' : '\n-# Ya no estás en ninguna.';
  if (k.tipo === 'vuelve') {
    switch (x.estado) {
      case 'anotado': if (x.cuando) return '🔁 ¡Qué bueno verte! Te anotaste en **' + (a ? titulo(a) : 'la actividad') + '**. Es el <t:' + Math.floor(x.cuando / 1000) + ':F>, en Discord Rap Español.' + estoy;
        return '🔁 ¡Qué bueno verte! Te anotaste en **' + (a ? titulo(a) : 'la actividad') + '**: cuando se arme el'
        + ' grupo te avisamos en este canal con el día y la hora.' + estoy;
      case 'quitado': return '👋 Listo, saliste de **' + (a ? titulo(a) : 'la actividad') + '**.' + estoy;
      case 'activo': return '🔁 Esto es para los que vuelven después de ' + VUELVE_DIAS + ' días o más sin jugar, y tú jugaste hace'
        + ' poco. ¡Mira los eventos de hoy en <#' + CANAL_EVENTOS_HOY + '>!';
      case 'sin_dato': return 'Todavía no puedo saber si esto es para ti: prueba de nuevo en una hora.';
      case 'todo_quitado': return '👋 Listo, saliste de todas. Si cambias de idea, toca la que quieras de nuevo.';
      case 'no_estaba': return 'No estabas anotado en ninguna. Toca la que quieras para entrar.';
      default: return 'No pude anotarlo: prueba de nuevo en un minuto.';
    }
  }
  switch (x.estado) {
    case 'anotado': if (x.cuando) return '🐣 ¡Listo! Te anotaste en **' + (a ? titulo(a) : 'la actividad') + '**. Es el <t:' + Math.floor(x.cuando / 1000) + ':F>, en Discord Rap Español.' + estoy;
      return '🐣 ¡Listo! Te anotaste en **' + (a ? titulo(a) : 'la actividad') + '**: cuando se arme el grupo te avisamos'
      + ' en este canal con el día y la hora.' + estoy;
    case 'quitado': return '👋 Listo, saliste de **' + (a ? titulo(a) : 'la actividad') + '**.' + estoy;
    case 'jugo': return '🐣 Ya jugaste ' + x.eventos + ' eventos: esto es para los que empiezan. ¡Mira los eventos de hoy en <#'
      + CANAL_EVENTOS_HOY + '>!';
    case 'todo_quitado': return '👋 Listo, saliste de todas. Si cambias de idea, toca la que quieras de nuevo.';
    case 'no_estaba': return 'No estabas anotado en ninguna. Toca la que quieras para entrar.';
    default: return 'No pude anotarlo: prueba de nuevo en un minuto.';
  }
}

// ── lo que hace el objeto (`o` es el Durable Object: `o.sql`, `o.leer`, `o.guardar`, `o.aBandeja`, `o.env`) ──────────

/** Los eventos de la temporada en curso de esa persona: la temporada con que el ciclo los escribió (`racha_cfg.temp`). */
export function eventosDe(o, quien) {
  let temp = 'prueba';
  try { const r = o.leer('racha_cfg'); if (r && r.temp) temp = String(r.temp); } catch (e) { /* la de arranque */ }
  try {
    const f = o.sql.exec('SELECT eventos FROM jugo_temp WHERE quien = ? AND temp = ?', quien, temp).toArray()[0];
    return f ? Number(f.eventos) || 0 : 0;
  } catch (e) { return 0; }
}

/**
 * 🔁 ¿Es inactivo por nuestra regla? `{estado: 'si'|'activo'|'sin_dato', ult?}`: lo que mandó el ciclo la última vez
 * (`regresoCiclo()`). Sin nada del ciclo todavía, no se sabe (no se adivina).
 */
export function inactivoDe(o, quien) {
  let cfg = null;
  try { cfg = o.leer('regreso_cfg'); } catch (e) { cfg = null; }
  if (!cfg || !cfg.t) return { estado: 'sin_dato' };
  const f = o.sql.exec('SELECT ult FROM regreso_inact WHERE quien = ?', quien).toArray()[0];
  return f ? { estado: 'si', ult: f.ult } : { estado: 'activo' };
}

/** `{actividad: anotados}`, todas (las que no tienen a nadie, en 0) */
export function cuentas(o, tipo) {
  const k = tipoDe(tipo);
  const c = Object.fromEntries(k.acts.map((a) => [a.id, 0]));
  for (const f of o.sql.exec(`SELECT act, COUNT(*) AS n FROM ${k.tabla} GROUP BY act`).toArray()) if (f.act in c) c[f.act] = Number(f.n) || 0;
  return c;
}
const anotados = (o, act, k = TIPOS.nuevos) => o.sql.exec(`SELECT quien, nombre, t FROM ${k.tabla} WHERE act = ? ORDER BY t, quien`, act).toArray();
const misActs = (o, quien, k = TIPOS.nuevos) => {
  const m = new Set(o.sql.exec(`SELECT act FROM ${k.tabla} WHERE quien = ?`, quien).toArray().map((f) => f.act));
  return k.acts.filter((a) => m.has(a.id)).map((a) => a.id);
};

/** Borra lo de más de 21 días. Devuelve las actividades que perdieron a alguien. */
export function vencer(o, ahora, tipo) {
  const k = tipoDe(tipo);
  const hasta = ahora - DIAS * DIA_MS;
  // 📅 con día puesto no se vence: quien se anotó hace 20 días tiene que recibir el recordatorio (25/12/2026)
  const conDia = new Set(proximos(o, ahora, k.tipo).map((x) => x.act));
  const acts = [...new Set(o.sql.exec(`SELECT act FROM ${k.tabla} WHERE t < ?`, hasta).toArray().map((f) => f.act))].filter((x) => !conDia.has(x));
  for (const x of acts) o.sql.exec(`DELETE FROM ${k.tabla} WHERE t < ? AND act = ?`, hasta, x);
  return acts;
}

const pedir = (o, ruta, op) => fetch(DC + ruta, Object.assign({}, op, {
  headers: { Authorization: 'Bot ' + o.env.DISCORD_TOKEN, 'User-Agent': UA, 'Content-Type': 'application/json' },
}));

/** Edita los contadores del panel, si hay panel. Un PATCH, nunca un mensaje nuevo. Devuelve el estado de Discord (0 = nada). */
export async function editarPanel(o, tipo) {
  const k = tipoDe(tipo);
  const p = o.leer(k.panelK) || {};
  if (!p.canal || !p.msg || !o.env || !o.env.DISCORD_TOKEN) return 0;
  try {
    const r = await pedir(o, `/channels/${p.canal}/messages/${p.msg}`, { method: 'PATCH', body: JSON.stringify(panelMsgDe(k, cuentas(o, k.tipo), o)) });
    return r.status;
  } catch (e) { return 0; }
}

/**
 * 📣 ¿Esa actividad llegó a un múltiplo nuevo de su grupo? Un mensaje al staff y a la campana de Dlx, UNA vez por múltiplo.
 * `nuevos_hito` guarda, por actividad, el último múltiplo avisado y QUIÉNES eran: si alguien sale y vuelve a entrar (7 → 8
 * con la misma gente) no se avisa de nuevo —tocar el botón dos veces no le llena el canal al staff—; si el grupo cambió
 * (salió uno y entró otro, o se vencieron y llegaron otros), sí, con la lista nueva. Al bajar, el múltiplo baja con la cuenta.
 * (El panel «De regreso» lo mismo, con `regreso_hito`.)
 */
async function quizasAvisar(o, act, ahora, dueno, k = TIPOS.nuevos) {
  const a = k.act(act);
  if (!a) return false;
  const lista = anotados(o, a.id, k);
  const m = Math.floor(lista.length / a.grupo) * a.grupo;
  let todos = o.leer(k.hitoK) || {};
  // la primera versión guardaba uno solo, `{hito, ids}`: era el de la competencia
  if (typeof todos.hito === 'number') todos = { [ACT_VIEJA]: { hito: todos.hito, ids: todos.ids || [] } };
  const h = todos[a.id] || { hito: 0, ids: [] };
  const guardar = (v) => o.guardar(k.hitoK, Object.assign({}, todos, { [a.id]: v }));
  if (m < h.hito) { guardar({ hito: m, ids: h.ids || [] }); return false; }
  if (m === 0 || m === h.hito) return false;
  const ids = lista.map((x) => x.quien).sort();
  const antes = (h.ids || []).slice().sort();
  const mismo = ids.length === antes.length && ids.every((x, j) => x === antes[j]);
  guardar({ hito: m, ids, t: ahora });
  if (mismo) return false;
  const p = o.leer(k.panelK) || {};
  let url = '';
  if (p.staff && o.env && o.env.DISCORD_TOKEN) {
    try {
      const r = await pedir(o, `/channels/${p.staff}/messages`, { method: 'POST', body: JSON.stringify(staffMsg(lista, m, a.id, k.tipo, siguienteHost(o, ahora))) });
      const j = r.ok ? await r.json().catch(() => ({})) : {};
      if (j.id) url = `https://discord.com/channels/${GUILD_DRA}/${p.staff}/${j.id}`;
    } catch (e) { /* la campana de Dlx igual */ }
  }
  if (o.aBandeja && dueno) {
    o.aBandeja(dueno, k.bandeja + a.id + ':' + m, 'liga', (k.emoji + ' Ya hay ' + m + ' anotados para ' + titulo(a)).slice(0, 120),
      (lista.slice(0, 12).map((x) => x.nombre).join(', ') + (lista.length > 12 ? '…' : '') + '. Pónganle día y hora.').slice(0, 240), url, '', ahora);
  }
  return true;
}

/**
 * 🙋 Un clic del panel: `{quien, nombre, accion}` (quién lo dice el Worker, que lo leyó del clic firmado). `accion` es una
 * actividad (entra si no estaba, sale si estaba), `si` (la competencia, del primer panel) o `no` (sale de todas); con
 * `v-` delante, lo mismo en el panel «De regreso».
 * `dueno`: el Discord ID de Dlx (`DUENO` de avisos.js), para su campana.
 * `{ok, estado, act, mias, cuentas, eventos}`: anotado · quitado · jugo (más de 2 eventos) · todo_quitado · no_estaba;
 * en «De regreso» (`tipo: 'vuelve'`), en vez de `jugo`: activo (jugó hace poco) · sin_dato (el ciclo todavía no mandó).
 * 🌐 Desde la página (`poner: true | false`, bot/lobby_eventos.js, 26/12/2026) no es un interruptor: `true` sólo entra y
 * `false` sólo sale, así un doble toque o dos pestañas no lo sacan. Si ya estaba, `estado: 'ya'` y no se toca nada.
 * Después de cualquier cambio, los contadores del panel y, si toca, el aviso al staff.
 */
export async function anotar(o, d, ahora = Date.now(), dueno = '') {
  const quien = String((d && d.quien) || '');
  if (!QUIEN.test(quien) || !d || !accionValida(d.accion)) return { error: 'faltan datos' };
  const [k, accion] = partirAccion(d.accion);
  const tocadas = new Set(vencer(o, ahora, k.tipo));
  let estado = '', eventos = 0, act = '';
  if (accion === 'no') {
    const mias = misActs(o, quien, k);
    estado = mias.length ? 'todo_quitado' : 'no_estaba';
    if (mias.length) o.sql.exec(`DELETE FROM ${k.tabla} WHERE quien = ?`, quien);
    for (const x of mias) tocadas.add(x);
  } else {
    act = k.act(accion).id;
    const esta = !!o.sql.exec(`SELECT 1 AS x FROM ${k.tabla} WHERE quien = ? AND act = ?`, quien, act).toArray()[0];
    if (esta && d.poner === true) estado = 'ya';
    else if (!esta && d.poner === false) estado = 'no_estaba';
    else if (esta) {
      o.sql.exec(`DELETE FROM ${k.tabla} WHERE quien = ? AND act = ?`, quien, act);
      estado = 'quitado';
      tocadas.add(act);
    } else {
      let puede = true;
      if (k.tipo === 'vuelve') {
        const ina = inactivoDe(o, quien);
        if (ina.estado !== 'si') { estado = ina.estado; puede = false; }
      } else {
        eventos = eventosDe(o, quien);
        if (eventos > MAX_EVENTOS) { estado = 'jugo'; puede = false; }
      }
      if (puede) {
        const nombre = String(d.nombre || '').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Sin nombre';
        o.sql.exec(`INSERT INTO ${k.tabla} (quien, act, nombre, t) VALUES (?, ?, ?, ?)`, quien, act, nombre, ahora);
        estado = 'anotado';
        tocadas.add(act);
      }
    }
  }
  if (tocadas.size) {
    for (const x of tocadas) await quizasAvisar(o, x, ahora, dueno, k);
    await editarPanel(o, k.tipo);
    if (k.tipo === 'nuevos') await editarTablero(o, ahora);
  }
  const out = { ok: true, estado, act, mias: misActs(o, quien, k), cuentas: cuentas(o, k.tipo), eventos };
  if (k.tipo === 'vuelve') out.tipo = 'vuelve';
  if (estado === 'anotado' || estado === 'ya') { const px = proximos(o, ahora, k.tipo).find((x) => x.act === act); if (px) out.cuando = Number(px.cuando); }
  return out;
}

/** ⏰ Cada hora, desde el vigía: lo vencido se va y los contadores del panel se ponen al día (sólo si algo se fue). Los dos paneles. */
export async function vencerYEditar(o, ahora = Date.now(), dueno = '') {
  let n = 0;
  for (const k of [TIPOS.nuevos, TIPOS.vuelve]) {
    const acts = vencer(o, ahora, k.tipo);
    if (!acts.length) continue;
    for (const x of acts) await quizasAvisar(o, x, ahora, dueno, k);
    await editarPanel(o, k.tipo);
    if (k.tipo === 'nuevos') await editarTablero(o, ahora);
    n += acts.length;
  }
  return n;
}

function listaDe(o, ahora, k) {
  vencer(o, ahora, k.tipo);
  const hitos = o.leer(k.hitoK) || {};
  const acts = k.acts.map((a) => {
    const l = anotados(o, a.id, k).map((x) => ({ quien: x.quien, nombre: x.nombre, dias: Math.floor((ahora - Number(x.t)) / DIA_MS),
      ev: eventosDe(o, x.quien) }));
    return { id: a.id, emoji: a.emoji, nombre: a.nombre, grupo: a.grupo, n: l.length, meta: meta(l.length, a.grupo), lista: l,
      hito: (hitos[a.id] || {}).hito || 0 };
  });
  const gente = Number((o.sql.exec(`SELECT COUNT(DISTINCT quien) AS n FROM ${k.tabla}`).toArray()[0] || {}).n) || 0;
  return { n: gente, actividades: acts, panel: o.leer(k.panelK) || null };
}

/**
 * 📋 Los anotados de hoy, para el Dashboard (con la clave del ciclo): por actividad, nombre, ID, hace cuántos días y cuántos
 * eventos. Lo de «De regreso» va en `vuelve`, con cuántos inactivos mandó el ciclo (`inactivos`) y cuándo (`cfg`).
 */
export function lista(o, ahora = Date.now()) {
  const nu = listaDe(o, ahora, TIPOS.nuevos);
  const vu = listaDe(o, ahora, TIPOS.vuelve);
  let cfg = null;
  try { cfg = o.leer('regreso_cfg'); } catch (e) { cfg = null; }
  vu.inactivos = Number((o.sql.exec('SELECT COUNT(*) AS n FROM regreso_inact').toArray()[0] || {}).n) || 0;
  vu.cfg = cfg;
  return { ok: true, n: nu.n, dias: DIAS, actividades: nu.actividades, panel: nu.panel, vuelve: vu };
}

/**
 * 📌 El panel: dónde está y dónde avisar al staff (`{canal, staff, msg?, publicar?, tipo?}`, con la clave del ciclo).
 *   · con `msg`: se anota ese mensaje como el panel y se le ponen los contadores de hoy
 *   · con `publicar`: si ya hay un panel en ese canal y sigue ahí, se EDITA; si no, se publica UNO y se anota
 *   · sin nada: sólo se anotan los canales
 *   · `tipo: 'vuelve'`: el panel «De regreso» (el suyo, en otro canal)
 * ⚠️ El mensaje lo arma el objeto (`panelMsg()`) y no la herramienta: el panel vive en un solo lugar.
 */
export async function panel(o, d, ahora = Date.now()) {
  // 📅 la fecha, desde `herramientas/evento_nuevos_panel.py` (la ruta ya pide la clave del ciclo)
  if (d && d.agendar) return agendar(o, Object.assign({}, d.agendar, { dueno: true }), ahora);
  if (d && d.anunciar) return anunciar(o, d.anunciar, ahora);
  const sf = /^[0-9]{15,25}$/;
  const k = tipoDe(d && d.tipo);
  const canal = String((d && d.canal) || ''), staff = String((d && d.staff) || '');
  if (!sf.test(canal) || (staff && !sf.test(staff)) || (d.msg && !sf.test(String(d.msg)))) return { error: 'faltan datos' };
  const antes = o.leer(k.panelK) || {};
  const p = { canal, staff: staff || antes.staff || '', msg: antes.canal === canal ? antes.msg || '' : '' };
  if (d.msg) p.msg = String(d.msg);
  if (!o.env || !o.env.DISCORD_TOKEN) return { error: 'sin token' };
  if (d.msg || (d.publicar && p.msg)) {
    o.guardar(k.panelK, p);
    const st = await editarPanel(o, k.tipo);
    if (st === 200) return { ok: true, msg: p.msg, editado: true };
    // 404: el panel que estaba anotado ya no existe; con `publicar` se publica otro
    if (!(d.publicar && st === 404 && !d.msg)) return { error: 'discord', estado: st, msg: p.msg };
    p.msg = '';
  }
  if (!d.publicar) { o.guardar(k.panelK, p); return { ok: true, msg: p.msg || '', anotado: true }; }
  let r = null, j = {};
  try {
    r = await pedir(o, `/channels/${canal}/messages`, { method: 'POST', body: JSON.stringify(panelMsgDe(k, cuentas(o, k.tipo), o)) });
    j = r.ok ? await r.json().catch(() => ({})) : {};
  } catch (e) { r = null; }
  if (!j.id) return { error: 'discord', estado: r ? r.status : 0 };
  p.msg = String(j.id);
  o.guardar(k.panelK, p);
  return { ok: true, msg: p.msg, nuevo: true };
}

/** El aviso de la campana del día en que alguien cruza los 45 (lo lee el buzón de hilos privados de DRA). Puro. */
export function avisoVuelve(dias, canalPanel) {
  return {
    titulo: '🔁 Te guardamos un lugar',
    cuerpo: ('Hace ' + dias + ' días que no juegas. En DRA hay actividades sólo para los que vuelven: anótate en el canal'
      + ' «De regreso» y juegas con otros que también vuelven.').slice(0, 240),
    url: canalPanel ? `https://discord.com/channels/${GUILD_DRA}/${canalPanel}` : 'https://underlegends.pages.dev/freestyle-rap/eventos',
  };
}

/**
 * 🔁 Lo que manda el ciclo (`inact` de `/primerizos-ciclo`, de bot/inactivos.py): `[[discord_id, días sin jugar,
 * 'YYYY-MM-DD' del último evento]]`, la lista ENTERA de hoy. Se escribe sólo lo que cambió (entró, salió o se corrigió
 * su último evento), así una vuelta sin cambios no escribe ni una fila. A quien entra con a lo sumo `VUELVE_DIAS +
 * VUELVE_AVISO_DIAS` días, un aviso en su campana, UNA vez (la clave lleva el día de su último evento: si vuelve y otro
 * día se va de nuevo, es otro aviso). `{ok, n, entran, salen, avisos}`.
 */
export function regresoCiclo(o, lista, ahora = Date.now()) {
  if (!Array.isArray(lista)) return { error: 'datos' };
  const nuevo = new Map();
  for (const f of lista.slice(0, 5000)) {
    const q = String((f && f[0]) || ''), dias = Number(f && f[1]), ult = String((f && f[2]) || '');
    if (QUIEN.test(q) && Number.isFinite(dias) && /^\d{4}-\d{2}-\d{2}$/.test(ult)) nuevo.set(q, { dias, ult });
  }
  const antes = new Map(o.sql.exec('SELECT quien, ult FROM regreso_inact').toArray().map((f) => [f.quien, f.ult]));
  let entran = 0, salen = 0, avisos = 0;
  const panelV = o.leer('regreso_panel') || {};
  for (const [q, v] of nuevo) {
    const ya = antes.get(q);
    if (ya === v.ult) continue;
    o.sql.exec('INSERT OR REPLACE INTO regreso_inact (quien, ult, t) VALUES (?, ?, ?)', q, v.ult, ahora);
    if (ya !== undefined) continue;
    entran++;
    if (!VUELVE_AVISAR || v.dias > VUELVE_DIAS + VUELVE_AVISO_DIAS || !o.aBandeja) continue;
    const clave = 'regreso:' + v.ult;
    let hay = false;
    try { hay = !!o.sql.exec('SELECT 1 AS x FROM bandeja WHERE quien = ? AND clave = ?', q, clave).toArray()[0]; } catch (e) { hay = false; }
    if (hay) continue;
    const a = avisoVuelve(v.dias, panelV.canal);
    try { o.aBandeja(q, clave, 'personal', a.titulo, a.cuerpo, a.url, '', ahora); avisos++; } catch (e) { /* la campana no frena la lista */ }
  }
  for (const q of antes.keys()) {
    if (nuevo.has(q)) continue;
    o.sql.exec('DELETE FROM regreso_inact WHERE quien = ?', q);
    salen++;
  }
  const previo = o.leer('regreso_cfg') || {};
  // la fila del estado se escribe sólo si cambió algo o pasó una hora (así «cuándo mandó el ciclo» sigue vivo sin
  // escribir cada media hora)
  if (entran || salen || previo.n !== nuevo.size || !previo.t || ahora - previo.t > 3600 * 1000) {
    o.guardar('regreso_cfg', { t: ahora, n: nuevo.size });
  }
  return { ok: true, n: nuevo.size, entran, salen, avisos };
}

// ═══ 🎙️ LA RUEDA DE LOS QUE CONDUCEN ═══════════════════════════════════════════════════════════════════════════════
//: quién puede entrar a la rueda: Host, Recibidor, Staff u Organizador de DRA (el aviso cae en el canal de los recibidores,
//: que también ven los invitados: un invitado no conduce)
export const ROLES_HOST = ['1504250934195388526', '1576263321013723377', '1222421810495098900', '1504250873566597303'];
/** El que sigue en la rueda (el que hace más que no conduce; empate, el que se anotó antes), y queda anotado que le tocó. */
export function siguienteHost(o, ahora = Date.now()) {
  const x = o.sql.exec('SELECT quien, nombre FROM nuevos_host ORDER BY ult ASC, t ASC LIMIT 1').toArray()[0];
  if (!x) return null;
  o.sql.exec('UPDATE nuevos_host SET ult = ?, n = n + 1 WHERE quien = ?', ahora, x.quien);
  return x;
}
/** `/nuevos-host`: `{quien, nombre, roles, accion: 'host' | 'conduzco-<act>'}` → entra o sale de la rueda, o «lo conduzco yo». */
export function host(o, d, ahora = Date.now()) {
  const quien = String(d.quien || '');
  if (!QUIEN.test(quien)) return { error: 'faltan datos' };
  if (!(d.roles || []).some((r) => ROLES_HOST.includes(String(r))) && !d.dueno) return { estado: 'sin_rol' };
  if (String(d.accion || '').startsWith('conduzco-')) {
    const a = actividad(String(d.accion).slice('conduzco-'.length));
    o.sql.exec('INSERT INTO nuevos_host (quien, nombre, t, ult, n) VALUES (?, ?, ?, ?, 1) ON CONFLICT(quien) DO UPDATE SET ult = excluded.ult, n = n + 1',
      quien, String(d.nombre || '').slice(0, 60), ahora, ahora);
    return { estado: 'conduce', act: a ? titulo(a) : '' };
  }
  const ya = o.sql.exec('SELECT 1 AS x FROM nuevos_host WHERE quien = ?', quien).toArray().length;
  if (ya) { o.sql.exec('DELETE FROM nuevos_host WHERE quien = ?', quien); return { estado: 'host_fuera' }; }
  o.sql.exec('INSERT INTO nuevos_host (quien, nombre, t, ult, n) VALUES (?, ?, ?, 0, 0)', quien, String(d.nombre || '').slice(0, 60), ahora);
  const n = o.sql.exec('SELECT COUNT(*) AS n FROM nuevos_host').toArray()[0].n;
  return { estado: 'host_dentro', n };
}

// ═══ 🐣 «¿CÓMO TE FUE?» ════════════════════════════════════════════════════════════════════════════════════════════
// Dlx, 27/11: «el "¿cómo te fue?" con el próximo evento al terminar». Quien juega un evento de nuevos (la misma lista con
// que se da el Premium: `nuevos_prem` del ciclo) recibe UNA vez por llave, en su campana y su hilo 📬, la pregunta con tres
// botones. «Bien» y «más o menos» lo llevan a los próximos; «mal» le avisa a los recibidores para que le escriban.
export const FB_TXT = { 3: ['😃', 'Bien'], 2: ['😐', 'Más o menos'], 1: ['😞', 'Mal'] };
/** Del ciclo: `[{q, ll}]` → la pregunta a su campana, una vez por persona y llave. Devuelve cuántas nuevas. */
export function pedirOpinion(o, lista, ahora = Date.now()) {
  let n = 0;
  for (const x of (Array.isArray(lista) ? lista : []).slice(0, 500)) {
    const q = String((x && x.q) || ''), ll = String((x && x.ll) || '');
    if (!QUIEN.test(q) || !/^[0-9]{1,6}$/.test(ll)) continue;
    const ya = o.sql.exec('SELECT 1 AS x FROM nuevos_fb WHERE quien = ? AND ll = ?', q, ll).toArray().length;
    if (ya) continue;
    o.sql.exec('INSERT INTO nuevos_fb (quien, ll, n, t) VALUES (?, ?, NULL, ?)', q, ll, ahora);
    if (o.aBandeja) {
      o.aBandeja(q, 'nuevo-fb:' + ll, 'nuevofb', '🐣 ¿Cómo te fue en tu primer evento?',
        'Cuéntanos con un toque: nos ayuda a que el próximo sea mejor. Y mira los que vienen.', '/freestyle-rap/llave/' + ll, '', ahora);
    }
    n++;
  }
  return n;
}
/** `/nuevos-fb`: `{quien, ll, n}` → su respuesta (sólo quien jugó esa llave). Con «mal», un aviso a los recibidores. */
export async function opinion(o, d, ahora = Date.now()) {
  const quien = String(d.quien || ''), ll = String(d.ll || ''), n = Number(d.n);
  if (!QUIEN.test(quien) || !/^[0-9]{1,6}$/.test(ll) || !FB_TXT[n]) return { error: 'faltan datos' };
  const f = o.sql.exec('SELECT n FROM nuevos_fb WHERE quien = ? AND ll = ?', quien, ll).toArray()[0];
  if (!f) return { estado: 'no_jugo' };
  const ya = f.n != null;
  o.sql.exec('UPDATE nuevos_fb SET n = ?, t = ? WHERE quien = ? AND ll = ?', n, ahora, quien, ll);
  const p = o.leer(TIPOS.nuevos.panelK) || {};
  if (n === 1 && !ya && p.staff && o.env && o.env.DISCORD_TOKEN) {
    try {
      await pedir(o, `/channels/${p.staff}/messages`, { method: 'POST', body: JSON.stringify(V.mensaje({ color: V.COLOR.rojo, efimero: false,
        menciones: { parse: [] }, dentro: [V.T('### 🐣 Le fue mal en su primer evento\n<@' + quien + '> lo dijo de la llave #' + ll
          + '. Escríbanle: un primer evento malo es el motivo número uno para no volver.')] })) });
    } catch (e) { /* igual queda anotado */ }
  }
  if (o.aBandeja) { try { o.sql.exec('UPDATE bandeja SET visto = 1 WHERE quien = ? AND clave = ?', quien, 'nuevo-fb:' + ll); } catch (e) { /* sin campana */ } }
  return { estado: 'fb', n, canal: p.canal || '' };
}
/** Lo que contesta «¿cómo te fue?». Pura. */
export function opinionTxt(j) {
  const x = j || {};
  if (x.estado === 'no_jugo') return 'Esa pregunta es para quien jugó ese evento.';
  if (x.estado !== 'fb') return 'No pude guardarlo: prueba de nuevo en un rato.';
  const panel = x.canal ? '<#' + x.canal + '>' : 'el panel «Para los nuevos»';
  if (x.n === 1) return '😞 Gracias por decirlo. Un recibidor te va a escribir para que el próximo sea mejor. Cuando quieras, anótate a otro en ' + panel + '.';
  if (x.n === 2) return '😐 ¡Gracias! El próximo sale mejor: anótate a otro en ' + panel + ', o mira los eventos de hoy en <#' + CANAL_EVENTOS_HOY + '>.';
  return '😃 ¡Qué bueno! Sigue así: los eventos de hoy están en <#' + CANAL_EVENTOS_HOY + '>, y en ' + panel + ' hay más para los que empiezan.';
}
/** Lo que contesta la rueda. Pura. */
export function hostTxt(j) {
  const x = j || {};
  if (x.estado === 'sin_rol') return 'La rueda es para Host, Recibidor, Organizador o Staff de DRA.';
  if (x.estado === 'host_dentro') return '🎙️ Estás en la rueda de los que conducen (' + x.n + '). Cuando un grupo se llene y te toque, te menciono.';
  if (x.estado === 'host_fuera') return 'Saliste de la rueda de los que conducen.';
  if (x.estado === 'conduce') return '✋ Anotado: lo conduces tú' + (x.act ? ' (' + x.act + ')' : '') + '. Avísales el día y la hora.';
  return 'No pude guardarlo: prueba de nuevo en un rato.';
}

/** «Olvidarme»: sus anotaciones a los dos paneles y su fila de inactivo. */
export function olvidar(o, quien) {
  for (const t of TABLAS_QUIEN) { try { o.sql.exec(`DELETE FROM ${t} WHERE quien = ?`, String(quien)); } catch (e) { /* sin la tabla */ } }
}

// ═══ 📋 EL TABLERO DEL EQUIPO DE NUEVOS (14/12/2026) ═══════════════════════════════════════════════════════════════
// Dlx, 14/12/2026, con gente ya anotada y ningún evento hecho: *«¿cómo el staff encargado hace esos eventos? ¿Dónde está el
// mensaje? ¿Dónde está el panel?»*, y *«haz todo lo que sea necesario para los nuevos»*. Hasta ese día el staff recibía un
// mensaje suelto cuando un grupo se completaba y nada más: no había dónde verlos a todos, ni cómo ponerle día y hora, ni
// manera de que los anotados se enteraran.
//   · UN MENSAJE QUE SE EDITA en el canal privado del equipo (`nuevos_tablero`: `{canal, msg}`): por actividad, quiénes
//     están y si ya hay grupo; los agendados con «✅ Se hizo» y «✖️ Cancelar»; «📅 Agendar» por actividad.
//   · AGENDAR (`evn:ag-<act>` abre el formulario `evn:agm-<act>`): día y hora EN HORA DEL ESTE, dónde y quién conduce.
//     El bot publica el evento en el canal del panel público, mencionando a los anotados (allí, nunca por DM), y el panel
//     público muestra «📅 Próximos» con la hora de cada uno en la zona de quien mira (`<t:…>`).
//   · 30 MINUTOS ANTES, un recordatorio en el mismo canal con sus menciones (`recordar()`, desde el vigía cada 5 min).
//   · «SE HIZO» saca de la lista a los que tuvieron su evento; «CANCELAR» los deja anotados. Las dos editan el anuncio.
//   · LO TOCAN el equipo (el rol de los recibidores, que pasó a ser «🐣 Equipo Nuevos»), la directiva, los admins, los
//     jefes de área, los hosts y Dlx: `ROLES_TABLERO`.
export const ROLES_TABLERO = ROLES_HOST.concat(['858495852610715679', '1335780136099774555', '1517215992772694166']);
export const RECORDAR_MIN = 30;
//: cuántos agendados con sus botones entran en el tablero (cada uno es una fila; Discord deja 5 por mensaje con la de agendar)
export const AGENDA_MAX = 3;
const ESTADOS = { agendado: '📅', hecho: '✅', cancelado: '✖️' };

const CON_TIPO = new WeakSet();
export function agendaTablas(sql) {
  sql.exec('CREATE TABLE IF NOT EXISTS nuevos_agenda (id INTEGER PRIMARY KEY AUTOINCREMENT, act TEXT NOT NULL, cuando INTEGER NOT NULL, '
    + "donde TEXT NOT NULL DEFAULT '', host TEXT NOT NULL DEFAULT '', hostn TEXT NOT NULL DEFAULT '', ids TEXT NOT NULL DEFAULT '[]', "
    + "anuncio TEXT NOT NULL DEFAULT '', estado TEXT NOT NULL DEFAULT 'agendado', recordado INTEGER NOT NULL DEFAULT 0, t INTEGER NOT NULL)");
  sql.exec('CREATE INDEX IF NOT EXISTS nuevos_agenda_estado ON nuevos_agenda (estado, cuando)');
  // 🔁 de qué panel es (26/12/2026): 'nuevos' o 'vuelve'. Las filas de antes son todas de los nuevos. Preguntando con un
  // SELECT, como en `nuevosTablas()`, y una vez por base
  if (CON_TIPO.has(sql)) return;
  try { sql.exec('SELECT tipo FROM nuevos_agenda LIMIT 1').toArray(); } catch (e) {
    sql.exec("ALTER TABLE nuevos_agenda ADD COLUMN tipo TEXT NOT NULL DEFAULT 'nuevos'");
  }
  CON_TIPO.add(sql);
}
//: el panel de un agendado, y cómo se nombra a quién es («para nuevos», «de regreso»)
const kDe = (x) => tipoDe(x && x.tipo);
const paraQuien = (x) => (kDe(x).tipo === 'vuelve' ? 'de regreso' : 'para nuevos');
const agendados = (o) => { agendaTablas(o.sql); return o.sql.exec("SELECT * FROM nuevos_agenda WHERE estado = 'agendado' ORDER BY cuando").toArray(); };
const leerIds = (s) => { try { const x = JSON.parse(s || '[]'); return Array.isArray(x) ? x.filter((q) => QUIEN.test(String(q))).map(String) : []; } catch (e) { return []; } };
/** A quiénes se avisa de un agendado: los anotados de AHORA (los que se sumaron después cuentan, los que salieron no). */
const genteDe = (o, x) => anotados(o, x.act, kDe(x)).map((y) => String(y.quien)).slice(0, 100);
export const puedeTablero = (roles, esDueno) => !!esDueno || (roles || []).some((r) => ROLES_TABLERO.includes(String(r)));

/**
 * 🕐 «20/12» y «9 PM» (o «21:00», «9:30 pm») en HORA DEL ESTE → unix ms. El año: el de `ahora`, o el siguiente si la fecha ya
 * pasó hace más de un mes. `0` si no se entiende. Pura.
 */
export function aUnixET(dia, hora, ahora = Date.now()) {
  const md = String(dia || '').match(/(\d{1,2})\s*[/\-.]\s*(\d{1,2})/);
  const mh = String(hora || '').trim().toLowerCase().match(/^(\d{1,2})(?:[:.h](\d{2}))?\s*(a\.?\s*m\.?|p\.?\s*m\.?)?/);
  if (!md || !mh) return 0;
  const d = Number(md[1]), m = Number(md[2]);
  let h = Number(mh[1]);
  const mi = Number(mh[2] || 0);
  const ap = (mh[3] || '').replace(/[\s.]/g, '');
  if (ap === 'pm' && h < 12) h += 12;
  if (ap === 'am' && h === 12) h = 0;
  if (d < 1 || d > 31 || m < 1 || m > 12 || h > 23 || mi > 59) return 0;
  const etDe = (t) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', year: 'numeric',
      month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(t)).map((x) => [x.type, x.value]));
    return Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour) % 24, Number(p.minute));
  };
  const enAnio = (y) => {
    const pared = Date.UTC(y, m - 1, d, h, mi);
    const t1 = pared - (etDe(pared) - pared);
    return t1 - (etDe(t1) - pared);
  };
  const y = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric' }).format(new Date(ahora)));
  let t = enAnio(y);
  if (t < ahora - 30 * DIA_MS) t = enAnio(y + 1);
  return t;
}

/** 📅 Los próximos de un panel (agendados que no pasaron hace más de 3 h): `[{act, cuando, donde, hostn}]`. `tipo`: el de los nuevos o `'vuelve'`. */
export function proximos(o, ahora = Date.now(), tipo = 'nuevos') {
  const k = tipoDe(tipo);
  try { return agendados(o).filter((x) => kDe(x) === k && Number(x.cuando) > ahora - 3 * 3600000).slice(0, 6); } catch (e) { return []; }
}

/** 📋 El tablero del equipo (V2, privado), como panel de control: cada actividad con «Abrir» (su panel), un menú para abrir
 *  un agendado (su panel: se hizo, cancelar, cambiar, recordar) y los botones de siempre. `lista` es `listaDe()`. Pura. */
export function tableroMsg(lista, agenda) {
  const acts = (lista && lista.actividades) || [];
  const secs = acts.map((a) => {
    const hay = a.n >= a.grupo;
    return V.seccion('**' + a.emoji + ' ' + a.nombre + '**\n-# ' + a.n + (a.n === 1 ? ' anotado' : ' anotados') + ' · '
      + (hay ? '✅ listo para agendar' : 'faltan ' + (a.grupo - a.n)), V.boton('Abrir', 'evn:p-' + a.id, hay ? 3 : 2));
  });
  const ag = agenda || [];
  const lineas = ag.slice(0, 6).map((x) => {
    const a = actividad(x.act) || { emoji: '🐣', nombre: x.act };
    const t = Math.floor(Number(x.cuando) / 1000);
    return '**#' + x.id + '** ' + a.emoji + ' ' + a.nombre + (kDe(x).tipo === 'vuelve' ? ' 🔁 de regreso' : '') + ' · <t:' + t + ':f> (<t:' + t + ':R>)';
  });
  const dentro = [V.T('## 📋 Tablero de nuevos\n-# Toca **Abrir** en una actividad para verla y agendarla. Los anotados se avisan solos.'),
    V.sep(), ...secs, V.sep(),
    V.T('### 📅 Agendados\n' + (lineas.join('\n') || '-# Nada agendado todavía.') + (ag.length > 6 ? '\n-# y ' + (ag.length - 6) + ' más' : ''))];
  if (BANNERS['tablero-nuevos']) dentro.push(V.galeria({ media: { url: BANNERS['tablero-nuevos'] }, description: 'Tablero de nuevos' }));
  const opciones = ag.slice(0, 25).map((x) => {
    const a = actividad(x.act) || { emoji: '🐣', nombre: x.act };
    return { label: ('#' + x.id + ' ' + a.nombre + (kDe(x).tipo === 'vuelve' ? ' · de regreso' : '')).slice(0, 100), value: String(x.id), emoji: { name: a.emoji },
      description: (x.donde ? x.donde + ' · ' : '') + leerIds(x.ids).length + ' avisados' };
  });
  const menu = { type: 1, components: [{ type: 3, custom_id: 'evn:sel-ag', min_values: 1, max_values: 1,
    placeholder: opciones.length ? '📅 Abrir un agendado…' : '📅 Nada agendado todavía', disabled: !opciones.length,
    options: opciones.length ? opciones : [{ label: 'Nada agendado', value: '0' }] }] };
  const filas = [menu, [V.boton('Quiero conducir', 'evn:host', 2, { emoji: { name: '🎙️' } }), V.boton('Números', 'evn:i-num', 2, { emoji: { name: '📊' } }),
    V.boton('Cómo funciona', 'evn:i-ayuda', 2, { emoji: { name: '❓' } }), V.boton('Actualizar', 'evn:i-act', 2, { emoji: { name: '🔄' } })]];
  return V.mensaje({ color: V.COLOR.verde, efimero: false, menciones: { parse: [] }, dentro, filas });
}

/** 🎛️ El panel de UNA actividad (efímero, sólo quien lo abre): quiénes están, y «Agendar». Pura. */
export function panelActividadMsg(a, l, nota = '') {
  const hay = l.length >= a.grupo;
  const gente = l.slice(0, 30).map((y, j) => (j + 1) + '. <@' + y.quien + '> · hace ' + y.dias + ' d · ' + y.ev + ' ev').join('\n');
  return V.mensaje({ color: hay ? V.COLOR.verde : V.COLOR.amar, efimero: true, menciones: { parse: [] }, dentro: [
    ...(nota ? [V.T(nota)] : []),
    V.T('## ' + a.emoji + ' ' + a.nombre + '\n-# ' + l.length + (l.length === 1 ? ' anotado' : ' anotados') + ' · grupos de ' + a.grupo
      + (hay ? ' · ✅ hay grupo' : ' · faltan ' + (a.grupo - l.length))),
    V.sep(), V.T((gente || '-# Nadie anotado todavía.') + (l.length > 30 ? '\n-# y ' + (l.length - 30) + ' más' : '')),
  ], filas: [[V.boton('Agendar', 'evn:ag-' + a.id, 3, { emoji: { name: '📅' } }), V.boton('Actualizar', 'evn:p-' + a.id, 2, { emoji: { name: '🔄' } })]] });
}

/** 🎛️ El panel de UN agendado (efímero): cuándo, dónde, quién conduce, a quiénes se avisó, y sus cuatro botones. Pura. */
export function panelAgendadoMsg(x, nota = '') {
  const a = actividad(x.act) || { emoji: '🐣', nombre: x.act };
  const t = Math.floor(Number(x.cuando) / 1000);
  const ids = leerIds(x.ids);
  const abierto = x.estado === 'agendado';
  return V.mensaje({ color: abierto ? V.COLOR.verde : V.COLOR.amar, efimero: true, menciones: { parse: [] }, dentro: [
    ...(nota ? [V.T(nota)] : []),
    V.T('## ' + a.emoji + ' #' + x.id + ' · ' + a.nombre + (kDe(x).tipo === 'vuelve' ? ' · 🔁 de regreso' : '') + '\n📅 <t:' + t + ':F> (<t:' + t + ':R>)' + (x.donde ? '\n📍 ' + esc(x.donde) : '')
      + (x.host || x.hostn ? '\n🎙️ Conduce ' + (x.host ? '<@' + x.host + '>' : esc(x.hostn)) : '')
      + '\n' + (ESTADOS[x.estado] || '') + ' ' + (abierto ? (x.recordado ? 'agendado · ya se les recordó' : 'agendado') : x.estado)),
    V.sep(), V.T('**Avisados (' + ids.length + '):** ' + (ids.slice(0, 40).map((q) => '<@' + q + '>').join(' ') || '-# nadie')),
  ], filas: abierto ? [[V.boton('Se hizo', 'evn:ok-' + x.id, 3, { emoji: { name: '✅' } }), V.boton('Cancelar', 'evn:x-' + x.id, 4, { emoji: { name: '✖️' } }),
    V.boton('Cambiar día u hora', 'evn:ed-' + x.id, 2, { emoji: { name: '✏️' } }), V.boton('Recordar ahora', 'evn:rec-' + x.id, 2, { emoji: { name: '📣' } })]] : [] });
}

/** ✏️ El formulario de «Cambiar día u hora» de un agendado (sin precargar: el Worker contesta antes de los 3 s). Pura. */
export function modalEditar(id) {
  const campo = (cid, et, ph, req, max) => ({ type: 18, label: et, component: { type: 4, custom_id: cid, style: 1, min_length: req ? 1 : 0,
    max_length: max, required: req, placeholder: ph } });
  return { type: 9, data: { custom_id: 'evn:edm-' + Number(id), title: ('✏️ Cambiar el #' + Number(id)).slice(0, 45), components: [
    campo('dia', 'Día nuevo (día/mes)', 'Ej: 21/12', true, 10), campo('hora', 'Hora nueva, en hora del este (ET)', 'Ej: 8 PM', true, 10),
    campo('donde', '¿Dónde? (vacío: el mismo)', 'Ej: boombap 24/7', false, 60),
  ] } };
}

/** 📝 El formulario de «Agendar» (tipo 9): día, hora (ET), dónde y quién conduce. Pura. */
export function modalAgendar(act, nombreHost = '') {
  const a = actividad(act) || { emoji: '🐣', nombre: 'evento' };
  const campo = (id, et, ph, req, max, val) => ({ type: 18, label: et, component: Object.assign({ type: 4, custom_id: id, style: 1,
    min_length: req ? 1 : 0, max_length: max, required: req, placeholder: ph }, val ? { value: val } : {}) });
  return { type: 9, data: { custom_id: 'evn:agm-' + (actividad(act) ? actividad(act).id : act), title: (a.emoji + ' Agendar · ' + a.nombre).slice(0, 45),
    components: [
      campo('dia', 'Día (día/mes)', 'Ej: 20/12', true, 10),
      campo('hora', 'Hora, en hora del este (ET)', 'Ej: 9 PM', true, 10),
      campo('donde', '¿Dónde?', 'Ej: boombap 24/7', false, 60),
      campo('host', '¿Quién conduce?', 'Tu nombre, o el de otro del equipo', false, 60, nombreHost),
    ] } };
}

/** 📣 El anuncio público de un agendado (o cómo terminó). `x`: la fila de la agenda. Pura. */
export function anuncioMsg(x, estado = 'agendado') {
  const a = actividad(x.act) || { emoji: '🐣', nombre: 'Evento' };
  const s = Math.floor(Number(x.cuando) / 1000);
  const ids = leerIds(x.ids);
  const sonar = estado === 'agendado';
  const pq = paraQuien(x);
  const titulo = estado === 'hecho' ? '✅ ' + a.emoji + ' ' + a.nombre + ' ' + pq + ' · se hizo'
    : estado === 'cancelado' ? '✖️ ' + a.emoji + ' ' + a.nombre + ' ' + pq + ' · se canceló' : kDe(x).emoji + ' ' + a.emoji + ' ' + a.nombre + ' ' + pq;
  const cuerpo = estado === 'cancelado' ? 'Siguen anotados: los avisamos con el día nuevo.'
    : estado === 'hecho' ? '¡Gracias a todos los que vinieron! Si quieres otra, anótate de nuevo en el panel.'
      : '📅 <t:' + s + ':F> · <t:' + s + ':R>\n' + (x.donde ? '📍 ' + esc(x.donde) + '\n' : '')
        + (x.host || x.hostn ? '🎙️ Conduce ' + (x.host ? '<@' + x.host + '>' : esc(x.hostn)) + '\n' : '')
        + '\n¿No puedes ir? Toca **Ya no puedo** en el panel y le dejas el lugar a otro.';
  const ban = BANNERS[(kDe(x).tipo === 'vuelve' ? 'regreso-' : 'nuevos-') + x.act];
  return V.mensaje({ color: estado === 'cancelado' ? V.COLOR.rojo : V.COLOR.verde, efimero: false,
    arriba: sonar && ids.length ? [ids.map((q) => '<@' + q + '>').join(' ')] : [],
    menciones: sonar ? { parse: [], users: ids.slice(0, 100) } : { parse: [] },
    dentro: [V.T('## ' + titulo + '\n' + cuerpo), ...(ban ? [V.galeria({ media: { url: ban }, description: a.nombre + ' ' + pq })] : [])],
    filas: sonar && x.id ? [[V.boton('Avísame por privado', 'evn:av-' + x.id, 1, { emoji: { name: '🔔' } })]] : [] });
}

/** ✏️ Edita el tablero, si hay. Devuelve el estado de Discord (0 = nada). */
export async function editarTablero(o, ahora = Date.now()) {
  const t = o.leer('nuevos_tablero') || {};
  if (!t.canal || !t.msg || !o.env || !o.env.DISCORD_TOKEN) return 0;
  try {
    const r = await pedir(o, `/channels/${t.canal}/messages/${t.msg}`, { method: 'PATCH', body: JSON.stringify(tableroMsg(listaDe(o, ahora, TIPOS.nuevos), agendados(o))) });
    return r.status;
  } catch (e) { return 0; }
}

/** 📌 Publica (o anota y edita) el tablero en `canal`: `{tablero: true, canal, msg?}`, desde `herramientas/nuevos_area.py`. */
export async function publicarTablero(o, d, ahora = Date.now()) {
  const canal = String((d && d.canal) || '');
  if (!/^[0-9]{15,25}$/.test(canal)) return { error: 'faltan datos' };
  const antes = o.leer('nuevos_tablero') || {};
  const t = { canal, msg: d.msg ? String(d.msg) : antes.canal === canal ? antes.msg || '' : '' };
  o.guardar('nuevos_tablero', t);
  if (t.msg && (await editarTablero(o, ahora)) === 200) return { ok: true, msg: t.msg, editado: true };
  if (!o.env || !o.env.DISCORD_TOKEN) return { error: 'sin token' };
  const r = await pedir(o, `/channels/${canal}/messages`, { method: 'POST', body: JSON.stringify(tableroMsg(listaDe(o, ahora, TIPOS.nuevos), agendados(o))) });
  const j = r.ok ? await r.json().catch(() => ({})) : {};
  if (!j.id) return { error: 'discord', estado: r.status };
  t.msg = String(j.id);
  o.guardar('nuevos_tablero', t);
  return { ok: true, msg: t.msg, nuevo: true };
}

/**
 * 📅 `/nuevos-agendar`: `{act, dia, hora, donde, host, quien, nombre, roles, dueno}` (quién y sus roles los pone el Worker, del
 * formulario firmado; `tipo: 'vuelve'`, para los de regreso, sólo desde la herramienta). Publica el anuncio en el canal del panel público, anota la fila y pone al día el tablero y el panel.
 */
export async function agendar(o, d, ahora = Date.now()) {
  if (!puedeTablero(d && d.roles, d && d.dueno)) return { estado: 'sin_rol' };
  const k = tipoDe(d && d.tipo);
  const a = k.act(String((d && d.act) || ''));
  if (!a) return { error: 'faltan datos' };
  const cuando = aUnixET(d.dia, d.hora, ahora);
  if (!cuando) return { estado: 'fecha' };
  if (cuando < ahora - 5 * 60000 || cuando > ahora + 45 * DIA_MS) return { estado: 'fecha_lejos', cuando };
  const p = o.leer(k.panelK) || {};
  if (!p.canal || !o.env || !o.env.DISCORD_TOKEN) return { estado: 'sin_panel' };
  agendaTablas(o.sql);
  const ids = anotados(o, a.id, k).map((x) => String(x.quien)).slice(0, 50);
  const callado = !!d.callado;             // sólo la fecha en el panel: el anuncio, con sus menciones, sale después (`anunciar()`)
  const hostn = String(d.host || d.nombre || '').replace(/\s+/g, ' ').trim().slice(0, 60);
  const host = !d.host || String(d.host).trim().toLowerCase() === String(d.nombre || '').trim().toLowerCase() ? String(d.quien || '') : '';
  const fila = { tipo: k.tipo, act: a.id, cuando, donde: String(d.donde || '').trim().slice(0, 60), host: QUIEN.test(host) ? host : '', hostn, ids: JSON.stringify(ids) };
  // primero la fila: el anuncio lleva «Avísame» con su número
  o.sql.exec('INSERT INTO nuevos_agenda (tipo, act, cuando, donde, host, hostn, ids, anuncio, estado, recordado, t) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)',
    fila.tipo, fila.act, cuando, fila.donde, fila.host, fila.hostn, fila.ids, '', 'agendado', ahora);
  const id = Number((o.sql.exec('SELECT MAX(id) AS id FROM nuevos_agenda').toArray()[0] || {}).id) || 0;
  const r = callado ? null : await pedir(o, `/channels/${p.canal}/messages`, { method: 'POST', body: JSON.stringify(anuncioMsg(Object.assign({ id }, fila))) });
  const j = r && r.ok ? await r.json().catch(() => ({})) : {};
  if (!callado && !j.id) { o.sql.exec('DELETE FROM nuevos_agenda WHERE id = ?', id); return { error: 'discord', estado: r.status }; }
  if (j.id) o.sql.exec('UPDATE nuevos_agenda SET anuncio = ? WHERE id = ?', String(j.id), id);
  await editarTablero(o, ahora);
  await editarPanel(o, k.tipo);
  return { ok: true, estado: 'agendado', id, cuando, avisados: callado ? 0 : ids.length, act: titulo(a) };
}

/** 📣 El anuncio de uno que se agendó callado, UNA vez: `{id, host?, donde?}` (con la clave del ciclo). */
export async function anunciar(o, d, ahora = Date.now()) {
  agendaTablas(o.sql);
  const x = o.sql.exec('SELECT * FROM nuevos_agenda WHERE id = ?', Number(d && d.id) || 0).toArray()[0];
  if (!x || x.estado !== 'agendado') return { estado: 'no_esta' };
  if (x.anuncio) return { estado: 'ya_anunciado', anuncio: x.anuncio };
  const p = o.leer(kDe(x).panelK) || {};
  if (!p.canal || !o.env || !o.env.DISCORD_TOKEN) return { estado: 'sin_panel' };
  const ids = genteDe(o, x);
  const y = Object.assign({}, x, { ids: JSON.stringify(ids), hostn: String(d.host || x.hostn || '').trim().slice(0, 60), donde: String(d.donde || x.donde || '').trim().slice(0, 60) });
  const r = await pedir(o, `/channels/${p.canal}/messages`, { method: 'POST', body: JSON.stringify(anuncioMsg(y)) });
  const j = r.ok ? await r.json().catch(() => ({})) : {};
  if (!j.id) return { error: 'discord', estado: r.status };
  o.sql.exec('UPDATE nuevos_agenda SET anuncio = ?, ids = ?, hostn = ?, donde = ? WHERE id = ?', String(j.id), y.ids, y.hostn, y.donde, x.id);
  await editarTablero(o, ahora);
  await editarPanel(o, kDe(x).tipo);
  return { ok: true, estado: 'anunciado', id: x.id, avisados: ids.length };
}

/** ✅✖️ `/nuevos-agenda`: `{accion: 'hecho' | 'cancelar', id, roles, dueno}` → edita el anuncio, el tablero y el panel. */
export async function cerrarAgenda(o, d, ahora = Date.now()) {
  if (!puedeTablero(d && d.roles, d && d.dueno)) return { estado: 'sin_rol' };
  agendaTablas(o.sql);
  const x = o.sql.exec('SELECT * FROM nuevos_agenda WHERE id = ?', Number(d && d.id) || 0).toArray()[0];
  if (!x || x.estado !== 'agendado') return { estado: 'no_esta' };
  const estado = d.accion === 'hecho' ? 'hecho' : 'cancelado';
  o.sql.exec('UPDATE nuevos_agenda SET estado = ? WHERE id = ?', estado, x.id);
  if (estado === 'hecho') {
    // los que tuvieron su evento salen de la lista de esa actividad: el próximo grupo es de los que siguen esperando
    for (const q of new Set([...leerIds(x.ids), ...genteDe(o, x)])) o.sql.exec(`DELETE FROM ${kDe(x).tabla} WHERE quien = ? AND act = ?`, q, x.act);
  }
  const p = o.leer(kDe(x).panelK) || {};
  if (p.canal && x.anuncio && o.env && o.env.DISCORD_TOKEN) {
    try { await pedir(o, `/channels/${p.canal}/messages/${x.anuncio}`, { method: 'PATCH', body: JSON.stringify(anuncioMsg(x, estado)) }); } catch (e) { /* sigue */ }
  }
  // 🔔 a los que pidieron el aviso, que no va (sólo si se canceló y todavía no se les había mandado el recordatorio)
  if (estado === 'cancelado') { try { await REC.mandar(o, 'nuevos:' + x.id, privadoMsg(x, p.canal, true)); } catch (e) { /* sigue */ } }
  await editarTablero(o, ahora);
  await editarPanel(o, kDe(x).tipo);
  const y = Object.assign({}, x, { estado });
  return { ok: true, estado, id: x.id, m: panelAgendadoMsg(y, estado === 'hecho' ? '✅ **Listo:** quedó como hecho y los que vinieron salieron de la lista.' : '✖️ **Cancelado:** el anuncio lo dice y siguen anotados.') };
}

/** ⏰ Desde el vigía (cada 5 min): a los agendados que empiezan en `RECORDAR_MIN` minutos o menos, UN recordatorio. */
export async function recordar(o, ahora = Date.now()) {
  let n = 0;
  if (!o.env || !o.env.DISCORD_TOKEN) return 0;
  for (const x of agendados(o)) {
    const p = o.leer(kDe(x).panelK) || {};
    if (!p.canal) continue;
    const falta = Number(x.cuando) - ahora;
    if (x.recordado || falta > RECORDAR_MIN * 60000 || falta < -10 * 60000) continue;
    o.sql.exec('UPDATE nuevos_agenda SET recordado = 1 WHERE id = ?', x.id);
    const a = actividad(x.act) || { emoji: '🐣', nombre: 'Evento' };
    const ids = genteDe(o, x);
    const s = Math.floor(Number(x.cuando) / 1000);
    try {
      await pedir(o, `/channels/${p.canal}/messages`, { method: 'POST', body: JSON.stringify(V.mensaje({ color: V.COLOR.amar, efimero: false,
        arriba: ids.length ? [ids.map((q) => '<@' + q + '>').join(' ')] : [], menciones: { parse: [], users: ids.slice(0, 100) },
        dentro: [V.T('### ⏰ ' + a.emoji + ' ' + a.nombre + ' ' + paraQuien(x) + ' · empieza <t:' + s + ':R>' + (x.donde ? '\n📍 ' + esc(x.donde) : ''))] })) });
      n++;
    } catch (e) { /* el próximo intento, en 5 minutos (ya quedó marcado: mejor uno que dos) */ }
    // 🔔 y el privado a los que tocaron «Avísame»
    try { await REC.mandar(o, 'nuevos:' + x.id, privadoMsg(x, p.canal)); } catch (e) { /* sigue */ }
  }
  return n;
}

/** 🔔 El privado de «Avísame» (V2, sin menciones): cuándo, dónde y el link al canal. `cancelado`: el aviso de que no va. Pura. */
export function privadoMsg(x, canal, cancelado = false) {
  const a = actividad(x.act) || { emoji: '🐣', nombre: 'Evento' };
  const t = Math.floor(Number(x.cuando) / 1000);
  const ban = BANNERS[(kDe(x).tipo === 'vuelve' ? 'regreso-' : 'nuevos-') + x.act];
  return V.mensaje({ color: cancelado ? V.COLOR.rojo : V.COLOR.amar, efimero: false, menciones: { parse: [] }, sinVincular: true, dentro: [
    V.T(cancelado ? '## ✖️ Se canceló: ' + a.emoji + ' ' + a.nombre + ' ' + paraQuien(x) + '\nTe avisamos cuando tenga día nuevo, en el canal ' + (kDe(x).tipo === 'vuelve' ? '«De regreso»' : 'de nuevos') + ' de DRA.'
      : '## ⏰ ' + a.emoji + ' ' + a.nombre + ' ' + paraQuien(x) + ' · <t:' + t + ':R>\n📅 <t:' + t + ':F>' + (x.donde ? '\n📍 ' + esc(x.donde) : '')
        + '\n-# Me pediste que te avisara en Discord Rap Español. Este aviso es sólo para ti.'),
    ...(ban && !cancelado ? [V.galeria({ media: { url: ban }, description: a.nombre + ' ' + paraQuien(x) })] : []),
  ], filas: canal ? [[V.enlace('Ir al canal', 'https://discord.com/channels/' + GUILD_DRA + '/' + canal, '🐣')]] : [] });
}

/** 🔔 `/nuevos-avisame`: `{id, quien}` → lo pone o lo saca (sólo de un agendado que sigue en pie). */
export function avisame(o, d, ahora = Date.now()) {
  agendaTablas(o.sql);
  const x = o.sql.exec('SELECT id, estado FROM nuevos_agenda WHERE id = ?', Number(d && d.id) || 0).toArray()[0];
  if (!x || x.estado !== 'agendado') return { estado: 'no_esta' };
  return Object.assign(REC.alternar(o, 'nuevos:' + x.id, String((d && d.quien) || ''), ahora), { min: RECORDAR_MIN });
}

/** Lo que contesta «Agendar», efímero. Pura. */
export function agendarTxt(j) {
  if (!j || j.error) return '❌ No pude agendarlo (' + ((j && (j.error + (j.estado ? ' ' + j.estado : ''))) || 'sin respuesta') + '). Prueba de nuevo.';
  if (j.estado === 'sin_rol') return '🔒 El tablero es del equipo de nuevos, la directiva y los hosts.';
  if (j.estado === 'fecha') return '🕐 No entendí el día o la hora. Escribe el día como **20/12** y la hora como **9 PM** (hora del este).';
  if (j.estado === 'fecha_lejos') return '🕐 Esa fecha ya pasó o está a más de 45 días: revísala.';
  if (j.estado === 'sin_panel') return '⚠️ El panel público de nuevos no está anotado: avísale a Dlx.';
  if (j.estado === 'no_esta') return 'Ese evento ya no está agendado (alguien lo cerró antes).';
  if (j.estado === 'hecho') return '✅ Listo: quedó como hecho y los que vinieron salieron de la lista.';
  if (j.estado === 'reprogramado') return '✏️ Cambiado: **' + j.act + '** ahora es <t:' + Math.floor(j.cuando / 1000) + ':F>. Les avisé a ' + j.avisados + ' y el recordatorio vuelve a salir.';
  if (j.estado === 'cancelado') return '✖️ Cancelado: el anuncio lo dice y siguen anotados.';
  return '📅 Agendado: **' + j.act + '**, <t:' + Math.floor(j.cuando / 1000) + ':F>. Avisé a ' + j.avisados + (j.avisados === 1 ? ' persona' : ' personas')
    + ' en el canal y les recuerdo ' + RECORDAR_MIN + ' minutos antes.';
}

/** ❓ Qué es cada actividad, para quien recién llega (el botón «¿Qué es cada una?» del panel). Pura. */
export const QUE_ES = {
  comp: 'Una llave sólo entre nuevos, uno contra uno, con jurado. Tu primera competencia, sin los que ya llevan años.',
  cypher: 'Rapear en ronda, en voz, sin eliminaciones: para soltarte y conocer gente.',
  din: 'Juegos de rima en grupo (completar barras, rimar con una palabra…): divertido y sin presión.',
  entr: 'Alguien del equipo te enseña lo básico: métrica, rimas, cómo armar una barra y rematar.',
};

/**
 * 🙋📊 `/nuevos-info`: `{accion, quien, roles, dueno}` → `{texto}` para la respuesta efímera. Del panel: `mias` (en qué
 * estás y cuándo es), `prox` (lo agendado), `que` (qué es cada una). Del tablero (sólo el equipo): `ver` (la lista entera con
 * menciones, que no suenan en una efímera), `num` (los números), `ayuda` (cómo se usa) y `act` (pone el tablero al día).
 */
export async function info(o, d, ahora = Date.now()) {
  const a = String((d && d.accion) || '');
  const quien = String((d && d.quien) || '');
  const prox = proximos(o, ahora);
  const linea = (x) => { const ac = actividad(x.act) || { emoji: '🐣', nombre: x.act }; const t = Math.floor(Number(x.cuando) / 1000);
    return ac.emoji + ' **' + ac.nombre + '** · <t:' + t + ':F> (<t:' + t + ':R>)' + (x.donde ? ' · ' + esc(x.donde) : ''); };
  if (a === 'que') {
    return { texto: '### 🐣 Para los nuevos\nSólo para quienes tienen ' + MAX_EVENTOS + ' eventos o menos.\n\n'
      + ACTIVIDADES.map((x) => x.emoji + ' **' + x.nombre + '** · ' + QUE_ES[x.id]).join('\n')
      + '\n\n-# Anotarte no te compromete: si no puedes, toca «Ya no puedo». Cuando se arma el grupo, el equipo pone el día y te avisamos acá.' };
  }
  if (a === 'prox') return { texto: '### 📅 Próximos\n' + (prox.map(linea).join('\n') || 'Todavía no hay nada agendado. Anótate y te avisamos cuando se arme.') };
  if (a === 'mias') {
    const mias = misActs(o, quien);
    if (!mias.length) return { texto: 'No estás anotado en ninguna. Toca una actividad del panel para entrar.' };
    const mp = prox.filter((x) => mias.includes(x.act));
    return { texto: '### 🙋 Tus anotaciones\n' + mias.map((id) => { const ac = actividad(id); const n = anotados(o, id).length;
      return ac.emoji + ' **' + ac.nombre + '** · ' + n + ' de ' + meta(n, ac.grupo) + (n >= ac.grupo ? ' · ¡hay grupo!' : ''); }).join('\n')
      + (mp.length ? '\n\n**Te esperamos en:**\n' + mp.map(linea).join('\n') : '\n\n-# Cuando se arme el grupo, el equipo pone el día y te avisamos acá.') };
  }
  if (!puedeTablero(d && d.roles, d && d.dueno)) return { texto: '🔒 Esto es del equipo de nuevos.' };
  if (a === 'act') { const st = await editarTablero(o, ahora); return { texto: st === 200 ? '🔄 Listo, el tablero está al día.' : '⚠️ No pude editar el tablero (' + st + ').' }; }
  if (a === 'ayuda') {
    return { texto: '### ❓ Cómo funciona el tablero\n1. Cuando una actividad dice **✅ hay grupo**, toca **Agendar** en esa actividad.\n'
      + '2. Pon el día (**20/12**), la hora en **hora del este** (**9 PM**), dónde y quién conduce.\n'
      + '3. El bot avisa a los anotados en el canal de nuevos (con su mención) y les recuerda ' + RECORDAR_MIN + ' minutos antes.\n'
      + '4. Al terminar, **✅ Se hizo** (salen de la lista) o **✖️ Cancelar** (siguen anotados).\n'
      + '-# **🎙️ Quiero conducir** te suma a la rueda: cuando se arma un grupo, el aviso le toca al que hace más que no conduce.' };
  }
  agendaTablas(o.sql);
  const l = listaDe(o, ahora, TIPOS.nuevos);
  if (a === 'ver') {
    return { texto: '### 👥 Los anotados\n' + l.actividades.map((x) => x.emoji + ' **' + x.nombre + '** (' + x.n + ')\n'
      + (x.lista.map((y) => '<@' + y.quien + '> · hace ' + y.dias + ' d · ' + y.ev + ' ev').join('\n') || '-# nadie')).join('\n\n') };
  }
  if (a === 'num') {
    const c = (est, dias) => Number((o.sql.exec('SELECT COUNT(*) AS n FROM nuevos_agenda WHERE estado = ? AND t > ?', est, ahora - dias * DIA_MS).toArray()[0] || {}).n) || 0;
    const rueda = Number((o.sql.exec('SELECT COUNT(*) AS n FROM nuevos_host').toArray()[0] || {}).n) || 0;
    return { texto: '### 📊 Números de nuevos\n**' + l.n + '** personas anotadas · ' + l.actividades.map((x) => x.emoji + ' ' + x.n).join(' · ')
      + '\n📅 **' + prox.length + '** agendados · ✅ **' + c('hecho', 30) + '** hechos y ✖️ **' + c('cancelado', 30) + '** cancelados (30 días)'
      + '\n🎙️ **' + rueda + '** en la rueda de los que conducen' };
  }
  return { texto: 'Ese botón ya no anda.' };
}

/**
 * 🎛️ `/nuevos-sub`: un subpanel del tablero, sólo para el equipo. `{accion: 'act' | 'ag' | 'rec', act?, id?, roles, dueno}`
 * → `{m}` (el mensaje efímero). `rec` publica el recordatorio YA (con las menciones) y devuelve el panel del agendado.
 */
export async function sub(o, d, ahora = Date.now()) {
  if (!puedeTablero(d && d.roles, d && d.dueno)) return { m: V.avisoMsg('🔒 Esto es del equipo de nuevos.') };
  agendaTablas(o.sql);
  if (d.accion === 'act') {
    const a = actividad(String(d.act || ''));
    if (!a) return { m: V.avisoMsg('Esa actividad ya no existe.') };
    const l = (listaDe(o, ahora, TIPOS.nuevos).actividades.find((x) => x.id === a.id) || { lista: [] }).lista;
    return { m: panelActividadMsg(a, l) };
  }
  const x = o.sql.exec('SELECT * FROM nuevos_agenda WHERE id = ?', Number(d.id) || 0).toArray()[0];
  if (!x) return { m: V.avisoMsg('Ese evento ya no está.') };
  if (d.accion === 'rec') {
    if (x.estado !== 'agendado') return { m: panelAgendadoMsg(x, 'Ese evento ya no está agendado.') };
    const p = o.leer(kDe(x).panelK) || {};
    const ids = leerIds(x.ids);
    const a = actividad(x.act) || { emoji: '🐣', nombre: x.act };
    const t = Math.floor(Number(x.cuando) / 1000);
    let ok = false;
    if (p.canal && o.env && o.env.DISCORD_TOKEN) {
      try {
        const r = await pedir(o, `/channels/${p.canal}/messages`, { method: 'POST', body: JSON.stringify(V.mensaje({ color: V.COLOR.amar, efimero: false,
          arriba: ids.length ? [ids.map((q) => '<@' + q + '>').join(' ')] : [], menciones: { parse: [], users: ids.slice(0, 100) },
          dentro: [V.T('### ⏰ ' + a.emoji + ' ' + a.nombre + ' ' + paraQuien(x) + ' · <t:' + t + ':F> (<t:' + t + ':R>)' + (x.donde ? '\n📍 ' + esc(x.donde) : ''))] })) });
        ok = r.ok;
      } catch (e) { ok = false; }
    }
    return { m: panelAgendadoMsg(x, ok ? '📣 **Recordatorio enviado** a ' + ids.length + ' en el canal de nuevos.' : '⚠️ No pude mandar el recordatorio.') };
  }
  return { m: panelAgendadoMsg(x) };
}

/** ✏️ `/nuevos-reprogramar`: `{id, dia, hora, donde, roles, dueno}` → cambia el día y la hora, edita el anuncio y les avisa. */
export async function reprogramar(o, d, ahora = Date.now()) {
  if (!puedeTablero(d && d.roles, d && d.dueno)) return { estado: 'sin_rol' };
  agendaTablas(o.sql);
  const x = o.sql.exec('SELECT * FROM nuevos_agenda WHERE id = ?', Number(d && d.id) || 0).toArray()[0];
  if (!x || x.estado !== 'agendado') return { estado: 'no_esta' };
  const cuando = aUnixET(d.dia, d.hora, ahora);
  if (!cuando) return { estado: 'fecha' };
  if (cuando < ahora - 5 * 60000 || cuando > ahora + 45 * DIA_MS) return { estado: 'fecha_lejos', cuando };
  const donde = String(d.donde || '').trim().slice(0, 60) || x.donde;
  o.sql.exec('UPDATE nuevos_agenda SET cuando = ?, donde = ?, recordado = 0 WHERE id = ?', cuando, donde, x.id);
  REC.reabrir(o, 'nuevos:' + x.id);
  const y = Object.assign({}, x, { cuando, donde, recordado: 0 });
  const p = o.leer(kDe(x).panelK) || {};
  const ids = genteDe(o, x);
  const a = actividad(x.act) || { emoji: '🐣', nombre: x.act };
  if (p.canal && o.env && o.env.DISCORD_TOKEN) {
    try { if (x.anuncio) await pedir(o, `/channels/${p.canal}/messages/${x.anuncio}`, { method: 'PATCH', body: JSON.stringify(anuncioMsg(y, 'agendado')) }); } catch (e) { /* sigue */ }
    const t = Math.floor(cuando / 1000);
    try {
      await pedir(o, `/channels/${p.canal}/messages`, { method: 'POST', body: JSON.stringify(V.mensaje({ color: V.COLOR.amar, efimero: false,
        arriba: ids.length ? [ids.map((q) => '<@' + q + '>').join(' ')] : [], menciones: { parse: [], users: ids.slice(0, 100) },
        dentro: [V.T('### 📅 Cambió el día · ' + a.emoji + ' ' + a.nombre + ' ' + paraQuien(x) + '\nAhora es <t:' + t + ':F> (<t:' + t + ':R>)' + (donde ? '\n📍 ' + esc(donde) : ''))] })) });
    } catch (e) { /* sigue */ }
  }
  await editarTablero(o, ahora);
  await editarPanel(o, kDe(x).tipo);
  return { ok: true, estado: 'reprogramado', id: x.id, cuando, act: titulo(a), avisados: ids.length };
}
