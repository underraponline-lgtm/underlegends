// 📋 EL TABLERO DE LA DIRECTIVA: LAS TAREAS DE LA SEMANA Y EL RANKING DEL STAFF (15/12/2026).
//
// Dlx, 14/12/2026: *«que tú les des las tareas semanales a todos, específicamente a la directiva»*; *«hacer un ranking para
// todos… un ranking en general para el staff, y también para cada área»*; y sobre la escalera: *«hay que pensar cómo uno
// sube en la jerarquía»*. Esto es la primera mitad: el tablero de tareas y el ranking con lo que el sistema YA mide.
//
// CÓMO ANDA:
//   · 📋 EL TABLERO (`tableroMsg()`) es FIJO, en ╏📋╏tablero-directiva (privado: la Directiva). Botones: «Mis tareas»,
//     «Nueva tarea», «La semana» y «Ranking del staff».
//   · ➕ NUEVA TAREA: un menú de personas («¿para quién?») y después un formulario con la tarea. Cualquiera de la Directiva
//     le puede dar una tarea a otro (o a sí mismo). Vence el domingo de esa semana (hora del este).
//   · ✅ «MIS TAREAS»: las abiertas de quien toca, con «Hecha» al lado de cada una.
//   · 🗓️ EL LUNES (`lunes()`, desde el vigía): el resumen de la semana que terminó (quién hizo cuántas, qué quedó), en el
//     canal del tablero. Lo que quedó abierto sigue abierto: no se borra nada.
//   · 🏆 EL RANKING DEL STAFF (`puntos()`): con lo que ya se mide, sin anotar nada a mano: `PUNTOS` por texto escrito y por
//     cada inactivo que volvió (equipo de regreso), por evento de nuevos conducido y por tarea hecha. Por área y general.
// ⚠️ Sólo la Directiva (y Dlx) lo usa. ⚠️ Nada por DM. ⚠️ Nadie suena: las menciones van con `allowed_mentions` vacío.
import * as V from './vista.js';
import { BANNERS } from './banners_dra.js';

export const DIRECTIVA = '858495852610715679';
//: el canal del tablero (lo crea herramientas/directiva_canal.py y lo anota acá)
export const CANAL = '1582285333523996673';
//: 🔔 el recordatorio de los lunes a cada uno (`recordar()`). Apagado hasta que Dlx vea el texto
export const SEMANAL = false;
export const PUNTOS = { escrito: 1, volvio: 5, conducido: 4, tarea: 3 };
const SNOW = /^[0-9]{15,22}$/;
const DC = 'https://discord.com/api/v10';
const UA = 'DiscordBot (https://underlegends.pages.dev, 1)';

export function tablas(sql) {
  sql.exec("CREATE TABLE IF NOT EXISTS dir_tarea (id INTEGER PRIMARY KEY AUTOINCREMENT, titulo TEXT NOT NULL, quien TEXT NOT NULL, por TEXT NOT NULL, "
    + "semana TEXT NOT NULL, estado TEXT NOT NULL DEFAULT 'abierta', th INTEGER NOT NULL DEFAULT 0, t INTEGER NOT NULL)");
  sql.exec('CREATE INDEX IF NOT EXISTS dir_tarea_q ON dir_tarea (quien, estado)');
}
//: para «olvidarme»
export const TABLAS_QUIEN = ['dir_tarea'];
export const puede = (roles, dueno) => !!dueno || (roles || []).map(String).includes(DIRECTIVA);

/** El lunes (AAAA-MM-DD, hora del este) de la semana de `t`. Pura. */
export function semana(t) {
  const et = new Date(t - 5 * 3600000);              // ET sin horario de verano: alcanza para saber el día
  const dia = (et.getUTCDay() + 6) % 7;              // 0 = lunes
  return new Date(et.getTime() - dia * 86400000).toISOString().slice(0, 10);
}
const esc = (s) => String(s || '').replace(/([\\*_~|`>])/g, '\\$1');

/** 📋 El tablero FIJO (V2). Pura. */
export function tableroMsg() {
  const dentro = [V.T('## 📋 Tablero de la Directiva\n-# Las tareas de la semana de cada uno y el ranking del staff. Vencen el domingo; el lunes sale el resumen.')];
  if (BANNERS['tablero-directiva']) dentro.push(V.galeria({ media: { url: BANNERS['tablero-directiva'] }, description: 'Tablero de la Directiva' }));
  return V.mensaje({ color: V.COLOR.mag, efimero: false, menciones: { parse: [] }, sinVincular: true, dentro, filas: [
    [V.boton('Mis tareas', 'dr:mias', 1, { emoji: { name: '📝' } }), V.boton('Nueva tarea', 'dr:nueva', 3, { emoji: { name: '➕' } }),
      V.boton('La semana', 'dr:semana', 2, { emoji: { name: '📊' } }), V.boton('Ranking del staff', 'dr:rank', 2, { emoji: { name: '🏆' } })],
  ] });
}

/** ➕ El primer paso de una tarea nueva: ¿para quién? (efímero, con un menú de personas). Pura. */
export const paraQuienMsg = () => V.mensaje({ color: V.COLOR.mag, efimero: true, menciones: { parse: [] }, dentro: [
  V.T('### ➕ Nueva tarea\n-# Elige para quién es (puedes elegirte a ti). Después escribes la tarea.')], filas: [
  { type: 1, components: [{ type: 5, custom_id: 'dr:para', placeholder: '👤 ¿Para quién?', min_values: 1, max_values: 1 }] }] });

/** ✍️ El formulario de la tarea, para `quien`. Pura. */
export const modalTarea = (quien) => ({ type: 9, data: { custom_id: 'dr:mod-' + quien, title: '📋 Nueva tarea de la semana', components: [
  { type: 18, label: 'La tarea', component: { type: 4, custom_id: 'titulo', style: 2, min_length: 3, max_length: 200, required: true,
    placeholder: 'Ej: Conseguir 2 jurados para el evento del sábado' } }] } });

export function crear(o, d, ahora = Date.now()) {
  tablas(o.sql);
  const quien = String(d.para || ''), titulo = String(d.titulo || '').replace(/\s+/g, ' ').trim().slice(0, 200);
  if (!SNOW.test(quien) || titulo.length < 3) return { texto: 'Falta para quién o la tarea.' };
  o.sql.exec('INSERT INTO dir_tarea (titulo, quien, por, semana, t) VALUES (?, ?, ?, ?, ?)', titulo, quien, String(d.quien || ''), semana(ahora), ahora);
  return { texto: '📋 Listo: <@' + quien + '> tiene una tarea nueva para esta semana: «' + esc(titulo) + '».' };
}

/** 📝 Las tareas abiertas de alguien (efímero), con «Hecha» al lado de cada una. */
export function misMsg(o, quien) {
  tablas(o.sql);
  const xs = o.sql.exec("SELECT id, titulo, semana FROM dir_tarea WHERE quien = ? AND estado = 'abierta' ORDER BY t LIMIT 8", quien).toArray();
  if (!xs.length) return V.avisoMsg('🙌 No tienes tareas abiertas. Cuando alguien de la Directiva te dé una, aparece acá.');
  const dentro = [V.T('### 📝 Tus tareas\n-# Toca **Hecha** cuando la termines.')];
  for (const x of xs) dentro.push(V.seccion('**' + esc(x.titulo) + '**\n-# semana del ' + x.semana.slice(8, 10) + '/' + x.semana.slice(5, 7),
    V.boton('Hecha', 'dr:ok-' + x.id, 3, { emoji: { name: '✅' } })));
  return V.mensaje({ color: V.COLOR.mag, efimero: true, menciones: { parse: [] }, dentro });
}

export function hecha(o, quien, id, ahora = Date.now()) {
  tablas(o.sql);
  o.sql.exec("UPDATE dir_tarea SET estado = 'hecha', th = ? WHERE id = ? AND quien = ? AND estado = 'abierta'", ahora, Number(id), quien);
}

/** 📊 Cómo va la semana: por persona, hechas y abiertas. Pura sobre las filas. */
export function semanaTxt(filas, sem) {
  if (!filas.length) return '📊 Esta semana todavía no hay tareas. «➕ Nueva tarea» para dar la primera.';
  const por = {};
  for (const f of filas) {
    const x = por[f.quien] || (por[f.quien] = { h: 0, a: [] });
    if (f.estado === 'hecha') x.h++; else x.a.push(f.titulo);
  }
  return '### 📊 La semana del ' + sem.slice(8, 10) + '/' + sem.slice(5, 7) + '\n' + Object.entries(por)
    .sort((a, b) => b[1].h - a[1].h)
    .map(([q, x]) => '<@' + q + '> · **' + x.h + '** hechas' + (x.a.length ? ' · falta: ' + x.a.slice(0, 2).map((t) => '«' + esc(t).slice(0, 60) + '»').join(', ') : ' ✅'))
    .join('\n');
}

/** 🏆 Los puntos del staff con lo que ya se mide: `[{q, total, area: {regreso, nuevos, tareas}}]`, de mayor a menor. */
export function puntos(o) {
  tablas(o.sql);
  const p = {};
  const sumar = (q, area, n) => { if (!SNOW.test(String(q || ''))) return; const x = p[q] || (p[q] = { q, total: 0, area: {} }); x.area[area] = (x.area[area] || 0) + n; x.total += n; };
  try {
    for (const f of o.sql.exec("SELECT de, estado FROM rq_asig WHERE estado IN ('escrito', 'volvio')").toArray()) {
      sumar(f.de, 'regreso', PUNTOS.escrito + (f.estado === 'volvio' ? PUNTOS.volvio : 0));
    }
  } catch (e) { /* sin la tabla todavía */ }
  try {
    for (const f of o.sql.exec("SELECT host FROM nuevos_agenda WHERE estado = 'hecho'").toArray()) sumar(f.host, 'nuevos', PUNTOS.conducido);
  } catch (e) { /* sin la tabla todavía */ }
  for (const f of o.sql.exec("SELECT quien FROM dir_tarea WHERE estado = 'hecha'").toArray()) sumar(f.quien, 'tareas', PUNTOS.tarea);
  return Object.values(p).sort((a, b) => b.total - a.total);
}
const AREA = { regreso: '🔁', nuevos: '🐣', tareas: '📋' };
export function rankingMsg(filas) {
  if (!filas.length) return V.avisoMsg('🏆 Todavía no hay puntos: salen solos de lo que hace cada uno (textos de regreso, eventos de nuevos, tareas).');
  return V.mensaje({ color: V.COLOR.mag, efimero: true, menciones: { parse: [] }, dentro: [
    V.T('### 🏆 Ranking del staff\n-# ' + PUNTOS.escrito + ' por texto de regreso · ' + PUNTOS.volvio + ' más si vuelve · ' + PUNTOS.conducido
      + ' por evento de nuevos conducido · ' + PUNTOS.tarea + ' por tarea hecha'),
    V.T(filas.slice(0, 15).map((x, k) => (['🥇', '🥈', '🥉'][k] || '**' + (k + 1) + '.**') + ' <@' + x.q + '> · **' + x.total + '**'
      + ' · ' + Object.entries(x.area).map(([a, n]) => (AREA[a] || a) + ' ' + n).join(' ')).join('\n')),
  ] });
}

/** 🗓️ El lunes: el resumen de la semana que terminó, en el canal del tablero (una vez por semana). */
export async function lunes(o, ahora = Date.now()) {
  tablas(o.sql);
  const sem = semana(ahora);
  if (!CANAL || !o.env || !o.env.DISCORD_TOKEN || (o.leer && o.leer('dir_lunes') === sem)) return false;
  const et = new Date(ahora - 5 * 3600000);
  if (et.getUTCDay() !== 1 || et.getUTCHours() < 10) return false;      // lunes desde las 10 AM ET
  const antes = semana(ahora - 7 * 86400000);
  const filas = o.sql.exec('SELECT quien, titulo, estado FROM dir_tarea WHERE semana = ?', antes).toArray();
  if (o.guardar) o.guardar('dir_lunes', sem);
  if (!filas.length) return false;
  await fetch(`${DC}/channels/${CANAL}/messages`, { method: 'POST', headers: { Authorization: 'Bot ' + o.env.DISCORD_TOKEN, 'User-Agent': UA,
    'Content-Type': 'application/json' }, body: JSON.stringify(V.mensaje({ color: V.COLOR.mag, efimero: false, menciones: { parse: [] },
    dentro: [V.T('## 🗓️ Resumen de la semana\n' + semanaTxt(filas, antes).replace(/^### .*\n/, ''))] })) });
  return true;
}

/**
 * 🔔 UN SOLO AVISO POR SEMANA CON LO DE CADA UNO (Dlx: «sí, pero simple»), los lunes desde el mediodía (ET). Va a su campana, y el buzón
 * lo lleva a su hilo privado con el botón «Mis tareas», donde cada una tiene su «Hecha». Nunca un DM. A quien no tiene nada abierto no le
 * llega nada. Devuelve cuántos.
 */
export const avisoTareas = (xs) => ({ titulo: xs.length === 1 ? '📋 Te queda una cosa de la Directiva' : '📋 Te quedan ' + xs.length + ' cosas de la Directiva',
  cuerpo: (xs.slice(0, 3).map((x) => esc(x.titulo).slice(0, 34)).join(' · ') + (xs.length > 3 ? ' · y ' + (xs.length - 3) + ' más' : '')
    + '. Si ya está, toca «Mis tareas» y márcala. Si no puedes, dilo y lo toma otro.').slice(0, 240) });
export function recordar(o, ahora = Date.now(), prendido = SEMANAL) {
  if (!prendido) return 0;
  tablas(o.sql);
  const sem = semana(ahora), et = new Date(ahora - 5 * 3600000);
  if (et.getUTCDay() !== 1 || et.getUTCHours() < 12 || (o.leer && o.leer('dir_recordar') === sem)) return 0;
  if (o.guardar) o.guardar('dir_recordar', sem);
  const por = {};
  for (const x of o.sql.exec("SELECT quien, titulo FROM dir_tarea WHERE estado = 'abierta' ORDER BY t").toArray()) (por[x.quien] = por[x.quien] || []).push(x);
  for (const [q, xs] of Object.entries(por)) {
    const a = avisoTareas(xs);
    o.aBandeja(q, 'tareas:' + sem, 'tareas', a.titulo, a.cuerpo, 'https://discord.com/channels/841017460341604382/' + CANAL, '', ahora);
  }
  return Object.keys(por).length;
}
//: «Mis tareas» y «Hecha» muestran sólo lo propio: valen también desde un hilo de otro servidor, donde no se ve el rol
export const PROPIAS = ['mias', 'ok'];
const tiene = (o, quien) => { tablas(o.sql); return o.sql.exec('SELECT 1 AS x FROM dir_tarea WHERE quien = ? LIMIT 1', quien).toArray().length > 0; };

/** 🎛️ `/directiva`, del Worker: `{accion, quien, roles, dueno, valor, titulo, para}` → el mensaje (efímero) para quien tocó. */
export function accion(o, d, ahora = Date.now()) {
  const a = String(d.accion || ''), quien = String(d.quien || '');
  if (!puede(d.roles, d.dueno) && !(PROPIAS.includes(a) && tiene(o, quien))) return V.avisoMsg('🔒 Este tablero es de la Directiva.');
  if (a === 'mias') return misMsg(o, quien);
  if (a === 'ok') { hecha(o, quien, d.valor, ahora); return misMsg(o, quien); }
  if (a === 'crear') return V.avisoMsg(crear(o, d, ahora).texto);
  if (a === 'semana') {
    tablas(o.sql);
    const sem = semana(ahora);
    return V.avisoMsg(semanaTxt(o.sql.exec('SELECT quien, titulo, estado FROM dir_tarea WHERE semana = ?', sem).toArray(), sem));
  }
  if (a === 'rank') return rankingMsg(puntos(o));
  return V.avisoMsg('Ese botón ya no anda.');
}
