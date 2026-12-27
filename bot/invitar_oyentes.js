// 🎧 LA INVITACIÓN A QUIEN ESCUCHA Y NO COMPITE (26/12/2026). Dlx: «Si dale». Medido ese día: en 14 días, 328 cuentas estuvieron
// en llamadas con gente compitiendo y no compitieron, y 93 de ellas dos días o más.
//
//   · CUÁNDO: justo después del aviso del campeón (bot/aviso_ganadores.py, paso 2b4c del ciclo), en ese mismo chat, si en la
//     llamada quedó gente que no compitió. Lo pide `bot/invitar_oyentes.py`; acá se decide y se manda.
//   · 🔴 NUNCA NOMBRA A NADIE NI DICE «te vimos»: es un mensaje general, sin menciones. Tampoco se guarda quién escuchó.
//   · TOPES: uno por servidor y noche, `POR_SEMANA` en siete días, y nada con menos de `ESCUCHAN` personas o si el evento
//     terminó hace rato.
//   · APAGADO: sale sólo donde el ajuste `invitar_oyentes` está en `true` (Dashboard → Ajustes → «Invitar a quien escucha», servidor por servidor). Donde está apagado
//     se anota «habría salido», con los mismos topes, y nada más: así se ve cuánto hablaría antes de prenderlo.
//   · LOS BOTONES: «Avísame del próximo» usa los recordatorios que ya había (bot/recordatorios.js): un privado, uno solo, y
//     sólo a quien lo tocó.
//   · LA MEDIDA (`medir()`), una vez por día y sin IDs: de los que escucharon una noche sin haber competido nunca en la T1,
//     cuántos compitieron por primera vez en las dos semanas siguientes. Quién escuchó sale de `publico`, que ya se guardaba 14
//     días y sigue durando 14 días; de acá quedan sólo cantidades por día y servidor.
import * as V from './vista.js';
import * as REC from './recordatorios.js';
import * as AN from './anotado.js';

const MIN = 60000, HORA = 60 * MIN, DIA = 24 * HORA;
const DC = 'https://discord.com/api/v10';
const UA = 'DiscordBot (https://underlegends.pages.dev, 1)';
const SNOW = /^[0-9]{5,25}$/;
const SV = /^[A-Z]{2,6}$/;
export const AJUSTE = 'invitar_oyentes';
const COLA = 'invitar_cola';
//: cuántas personas sin competir tiene que haber en la llamada, y cuántos minutos cuentan como escuchar
export const ESCUCHAN = 5;
export const MINUTOS = 10;
export const POR_SEMANA = 3;
//: pasado esto desde que alguien estuvo en la llamada, el mensaje llegaría a un chat donde ya no hay nadie
export const TARDE = 90 * MIN;
//: el recordatorio de un evento con hora, y cuántos días de cantidades se guardan
const ANTES = 30 * MIN;
const GUARDA = 150;
//: los días que se le da a cada noche para que alguien debute. `publico` borra lo de hace 14: el día 13 es el último entero
export const DIAS = 13;

/** Lo que dice cada mensaje: `[título, línea]`. Rota: en cada servidor sale el que hace más que no se usa. */
export const TEXTOS = [
  ['¿Estabas escuchando?', 'La próxima compite tú. No hace falta experiencia, sólo ganas de rapear.'],
  ['¿Y si la próxima es la tuya?', 'Una batalla y tus rimas: con eso ya diste el primer paso.'],
  ['El micrófono también es para ti', 'Si se te ocurrió una respuesta mientras escuchabas, ya tienes con qué empezar.'],
  ['¿Te quedaste con una rima guardada?', 'Tráela al próximo evento y suéltala en la llave.'],
  ['Hoy se cerró una llave. Falta la tuya', 'Anotarte toma un minuto: tu AKA y tu bandera.'],
  ['De la llamada a la llave', 'Es más fácil de lo que parece: te anotas, te toca un rival y rapeas.'],
  ['Escuchar está bien. Competir se siente mejor', 'Tu primera batalla es para soltarte. Lo demás llega con el tiempo.'],
  ['Hay lugar para uno más', 'Si hoy sólo escuchaste, en el próximo evento puedes estar del otro lado.'],
];

const diaDe = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(t));
/** La noche de un momento: lo que termina de madrugada es de la noche anterior */
export const nocheDe = (t) => diaDe(t - 6 * HORA);
const masDias = (dia, n) => new Date(Date.parse(dia + 'T12:00:00Z') + n * DIA).toISOString().slice(0, 10);
const limpio = (s, n = 80) => String(s || '').replace(/[`*_~|<>@\\\[\]]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
// el anuncio, o el evento programado de su Discord (bot/programados.js)
const url = (u) => (/^https:\/\/discord\.com\/(channels\/\d+\/\d+|events\/\d+)\/\d+$/.test(String(u || '')) ? String(u) : '');
const logo = (sv) => V.PAGINAS + '/logos/' + sv.toLowerCase() + '.webp';
const hora = (t, f) => '<t:' + Math.floor(t / 1000) + ':' + f + '>';

export function tablas(sql) {
  // `que`: salio · habria (apagado, pero habría salido) · pocos · tarde · noche · semana · silencio · pausa · error
  sql.exec("CREATE TABLE IF NOT EXISTS invitar_ev (ev TEXT PRIMARY KEY, sv TEXT NOT NULL, noche TEXT NOT NULL, oyen INTEGER NOT NULL, "
    + "que TEXT NOT NULL, txt INTEGER NOT NULL DEFAULT -1, msg TEXT NOT NULL DEFAULT '', t INTEGER NOT NULL) WITHOUT ROWID");
  sql.exec('CREATE TABLE IF NOT EXISTS invitar_mide (dia TEXT NOT NULL, sv TEXT NOT NULL, inv INTEGER NOT NULL, oyen INTEGER NOT NULL, '
    + 'debut INTEGER NOT NULL, PRIMARY KEY (dia, sv)) WITHOUT ROWID');
}

/** `{SV: true}`. Pura */
export function valido(v) {
  if (v === null) return null;
  if (!v || typeof v !== 'object' || Array.isArray(v)) return undefined;
  const out = {};
  for (const [k, x] of Object.entries(v)) {
    if (!SV.test(k) || typeof x !== 'boolean') return undefined;
    out[k] = x;
  }
  return out;
}

const filas = (o, q, ...p) => o.sql.exec(q, ...p).toArray();

/** Cuántos escucharon ese evento sin competir ni trabajar en él, y cuándo estuvo el último. `sin`: los que compitieron y no se
 *  sabe qué cuenta es; se descuentan, para no contar como público a quien compitió. */
export function escucharon(o, ids, fuera, sin = 0) {
  if (!ids.length) return { n: 0, t: 0 };
  const no = new Set(fuera);
  const xs = filas(o, 'SELECT quien, SUM(min) AS m, MAX(t) AS t FROM publico WHERE llave IN (' + ids.map(() => '?').join(', ') + ') GROUP BY quien', ...ids);
  const n = xs.filter((x) => Number(x.m) >= MINUTOS && !no.has(String(x.quien))).length;
  return { n: Math.max(0, n - Math.max(0, Number(sin) || 0)), t: xs.reduce((a, x) => Math.max(a, Number(x.t) || 0), 0) };
}

/** El próximo evento anunciado de ese servidor, si se sabe: sin los cancelados y con la hora corregida. `sin`: los que no cuentan */
export function proximo(o, sv, ahora, sin = []) {
  let mejor = null;
  for (const a of o.anunciosVistos(ahora, 48, 80)) {
    if (a.sv !== sv || a.cx || !a.ini || !url(a.url) || sin.includes(String(a.id))) continue;
    let h = { ini: a.ini, est: 'ok' };
    try { h = AN.horaDe(o, a.id, a.ini); } catch (e) { /* la del anuncio */ }
    if (h.est !== 'ok' || !h.ini || h.ini < ahora + 5 * MIN || (mejor && mejor.ini <= h.ini)) continue;
    mejor = { id: String(a.id), n: limpio(a.n), ini: h.ini, url: url(a.url) };
  }
  return mejor;
}

/** ✉️ El mensaje. `p`: el próximo evento, o null. Pura */
export function mensaje(sv, nombre, p, i, color) {
  const [t, d] = TEXTOS[i % TEXTOS.length];
  const quien = limpio(nombre) || sv;
  const cuando = p ? '🎤 **' + p.n + '**\n' + hora(p.ini, 'F') + ' · ' + hora(p.ini, 'R')
    : 'Toca **Avísame del próximo** y te escribo cuando **' + quien + '** anuncie otro evento.';
  return V.mensaje({ color, efimero: false, menciones: { parse: [] }, sinVincular: true,
    dentro: [V.seccion('### ' + t + '\n' + d, V.mini(logo(sv))), V.SEP, V.T(cuando)],
    filas: [p ? [V.boton('Recuérdamelo', 'inv:ev-' + p.id + ':' + sv, 1, { emoji: { name: '🔔' } }), V.enlace('Anotarme', p.url, '🎤'), COMO(sv)]
      : [V.boton('Avísame del próximo', 'inv:av:' + sv, 1, { emoji: { name: '🔔' } }), COMO(sv)]] });
}
const COMO = (sv) => V.boton('Cómo funciona', 'inv:como:' + sv, 2, { emoji: { name: '❓' } });

/** ❓ «Cómo funciona», sólo para quien lo toca. Pura */
export const comoMsg = () => V.avisoMsg('### 🎤 Cómo compites por primera vez\n'
  + '1. **Mira el anuncio del evento.** Dice el día, la hora y en qué canal te anotas.\n'
  + '2. **Anótate** con tu AKA y tu bandera, como lo hacen los demás.\n'
  + '3. **Entra a la llamada** unos minutos antes y prueba tu micrófono.\n'
  + '4. **Cuando sea tu turno, rapea.** Cada evento en el que compites suma para tu temporada.',
[V.enlace('Los próximos eventos', V.PAGINAS + '/freestyle-rap/eventos', '📅'), V.enlace('La Guía', V.PAGINAS + '/freestyle-rap/guia', '📖')]);

/** ¿Sale? `''` si sí, o por qué no. `hechas`: lo de ese servidor con el mismo `que` (salio o habria). Pura */
export function porQueNo(x, hechas, ahora) {
  if (x.n < ESCUCHAN) return 'pocos';
  if (ahora - x.t > TARDE) return 'tarde';
  if (hechas.some((h) => h.noche === nocheDe(ahora))) return 'noche';
  return hechas.filter((h) => Number(h.t) > ahora - 7 * DIA).length >= POR_SEMANA ? 'semana' : '';
}

/** El texto que hace más que no sale en ese servidor. Pura */
export function cualTexto(hechas) {
  const ult = TEXTOS.map((_, i) => hechas.reduce((a, h) => (Number(h.txt) === i ? Math.max(a, Number(h.t)) : a), 0));
  return ult.indexOf(Math.min(...ult));
}

/**
 * 🔁 LO QUE MANDA EL CICLO: `{eventos: [{ev, sv, nombre, canal, ids, fuera, sin}], mide?: {llaves: {<id>: [sv, dia]}, debut: {<id>: dia}}}`.
 * `c`: `{color(sv), silencio, sinPermiso(sv, canal, estado)}`, de avisos.js. Cada evento se decide UNA vez. Devuelve qué pasó con
 * cada uno y si falta la medida de hoy.
 */
export async function ciclo(o, d, ahora, c) {
  const aj = o.ajustes()[AJUSTE] || {};
  const pasos = {};
  for (const e of (Array.isArray(d && d.eventos) ? d.eventos : []).slice(0, 20)) {
    const ev = String((e && e.ev) || ''), sv = String((e && e.sv) || '').toUpperCase(), canal = String((e && e.canal) || '');
    if (!/^\d{1,6}$/.test(ev) || !SV.test(sv) || !SNOW.test(canal)) continue;
    if (filas(o, 'SELECT 1 AS x FROM invitar_ev WHERE ev = ?', ev).length) continue;
    const ids = [...new Set((e.ids || []).map(String))].filter((x) => SNOW.test(x)).slice(0, 10);
    const x = escucharon(o, ids, (e.fuera || []).map(String), e.sin);
    const on = aj[sv] === true;
    const hechas = filas(o, 'SELECT noche, txt, t FROM invitar_ev WHERE sv = ? AND que = ?', sv, on ? 'salio' : 'habria');
    let que = porQueNo(x, hechas, ahora);
    if (!que && on && c.silencio) que = 'silencio';
    if (!que && on && ahora < (o.leer('chat_pausa:' + canal) || 0)) que = 'pausa';
    const i = que ? -1 : cualTexto(hechas);
    // se anota ANTES de mandar: si algo se corta a la mitad, falta un mensaje y no salen dos
    o.sql.exec('INSERT OR IGNORE INTO invitar_ev (ev, sv, noche, oyen, que, txt, t) VALUES (?, ?, ?, ?, ?, ?, ?)', ev, sv, nocheDe(ahora), x.n,
      que || (on ? 'salio' : 'habria'), i, ahora);
    if (!que && on) que = await mandar(o, { ev, sv, canal, nombre: limpio(e.nombre) }, i, ahora, c);
    pasos[ev] = [sv, que || (on ? 'salio' : 'habria'), x.n];
  }
  // lo viejo se borra acá, una vez por día: por hora serían miles de filas leídas para nada
  if (d && d.mide && medir(o, d.mide, ahora) !== null) limpiar(o, ahora);
  return { ok: true, pasos, falta: o.leer('invitar_medido') !== diaDe(ahora) };
}

async function mandar(o, e, i, ahora, c) {
  const p = proximo(o, e.sv, ahora);
  let est = 0, msg = '';
  try {
    const r = await fetch(DC + '/channels/' + e.canal + '/messages', { method: 'POST',
      headers: { Authorization: 'Bot ' + o.env.DISCORD_TOKEN, 'User-Agent': UA, 'content-type': 'application/json' },
      body: JSON.stringify(mensaje(e.sv, e.nombre, p, i, c.color(e.sv))) });
    est = r.status;
    if (r.ok) msg = String(((await r.json().catch(() => ({}))) || {}).id || '');
  } catch (x) { est = 0; }
  if (est < 200 || est > 299) {
    o.sql.exec("UPDATE invitar_ev SET que = 'error' WHERE ev = ?", e.ev);
    try { await c.sinPermiso(e.sv, e.canal, est); } catch (x) { /* sigue */ }
    return 'error';
  }
  o.sql.exec('UPDATE invitar_ev SET msg = ? WHERE ev = ?', msg, e.ev);
  // el botón «Recuérdamelo» necesita saber del evento cuando su anuncio ya no esté a mano
  if (p) encolar(o, 'evt:' + p.id, { id: p.id, sv: e.sv, nom: e.nombre, n: p.n, ini: p.ini, url: p.url, cuando: p.ini - ANTES });
  return '';
}

// ── 🔔 AVÍSAME ───────────────────────────────────────────────────────────────────────────────────────────────────────
const cola = (o) => o.leer(COLA) || {};
function encolar(o, clave, x) {
  const q = cola(o);
  q[clave] = x;
  // un tope por las dudas: los más viejos se van
  const ks = Object.keys(q);
  for (const k of ks.slice(0, Math.max(0, ks.length - 60))) delete q[k];
  o.guardar(COLA, q);
}

/** El evento que se está jugando en ese servidor: el del mensaje fijo «Avísame cuando me toque» (bot/turno_boton.js) */
function enCurso(o, sv) {
  try { return filas(o, 'SELECT ev FROM turno_boton WHERE sv = ?', sv).map((x) => String(x.ev)); } catch (e) { return []; }
}

/**
 * El botón: `{que: 'av' | 'no' | 'ev-<id>', sv, quien}` → el texto que ve quien tocó.
 * 🔑 «Avísame del próximo» NO se saca tocando de nuevo (26/12/2026): está en un mensaje que se vuelve a publicar toda la noche, y
 * quien lo toca dos veces lo quiere, no lo está quitando. Se saca con «Ya no me avises». Y si el próximo YA está anunciado, se
 * dice cuál es y se le recuerda ése: esperar otro anuncio lo dejaba sin aviso.
 */
export function avisame(o, d, ahora) {
  const sv = String((d && d.sv) || ''), quien = String((d && d.quien) || ''), que = String((d && d.que) || '');
  if (!SV.test(sv) || !SNOW.test(quien)) return { error: 'faltan datos' };
  if (que === 'no') {
    REC.recTablas(o.sql);
    const suyas = filas(o, "SELECT clave FROM rec_pedido WHERE quien = ? AND (clave = ? OR clave LIKE 'evt:%')", quien, 'prox:' + sv);
    const q = cola(o);
    for (const { clave } of suyas) {
      if (clave.startsWith('evt:') && (q[clave] || {}).sv !== sv) continue;
      o.sql.exec('DELETE FROM rec_pedido WHERE clave = ? AND quien = ?', clave, quien);
    }
    return { estado: 'quitado', que };
  }
  if (que === 'av') {
    const p = proximo(o, sv, ahora, enCurso(o, sv));
    if (p && p.ini - ANTES > ahora) {
      const c = 'evt:' + p.id;
      if (!cola(o)[c]) encolar(o, c, { id: p.id, sv, nom: '', n: p.n, ini: p.ini, url: p.url, cuando: p.ini - ANTES });
      const ya = REC.pidio(o, c, quien);
      if (!ya) REC.alternar(o, c, quien, ahora); else REC.reabrir(o, c, quien);
      return { estado: ya ? 'tenia' : 'puesto', que: 'ev-' + p.id, ini: p.ini, n: p.n, url: p.url };
    }
    if (p) return { estado: 'ya', ini: p.ini, url: p.url };
    const ya = REC.pidio(o, 'prox:' + sv, quien);
    if (!ya) REC.alternar(o, 'prox:' + sv, quien, ahora);
    else REC.reabrir(o, 'prox:' + sv, quien);
    return { estado: ya ? 'tenia' : 'puesto', que };
  }
  const clave = 'evt:' + que.slice(3), x = cola(o)[clave];
  if (!/^ev-\d{5,25}$/.test(que) || !x || x.ini <= ahora) return { estado: 'paso' };
  if (x.ini - ahora < 10 * MIN) return { estado: 'ya', ini: x.ini, url: x.url };
  return Object.assign(REC.alternar(o, clave, quien, ahora), { que, ini: x.ini, pronto: x.cuando <= ahora });
}

/** Lo que contesta el botón. Pura */
export function avisameTxt(j) {
  const nota = '\n-# Es un solo mensaje. Si no te llega, activa los mensajes directos de este servidor: toca su nombre → Privacidad.';
  if (!j || j.error) return 'No pude anotarte el aviso: prueba de nuevo.';
  if (j.estado === 'paso') return 'Ese evento ya pasó. Mira los que vienen: <' + V.PAGINAS + '/freestyle-rap/eventos>';
  if (j.estado === 'ya') return '⏰ Empieza ' + hora(j.ini, 'R') + ': entra ya y anótate.\n' + j.url;
  if (j.estado === 'quitado') return '🔕 Listo, ya no te aviso.';
  const si = j.estado === 'tenia' ? '🔔 **Ya lo tenías puesto.** ' : '🔔 **Listo.** ';
  if (j.n) return si + 'El próximo ya está anunciado: **' + j.n + '**, ' + hora(j.ini, 'F') + '. Te escribo por privado media hora antes.\n' + j.url + nota;
  if (j.que === 'av') return si + 'Te escribo por privado cuando este servidor anuncie su próximo evento.' + nota;
  return '🔔 **Listo.** Te escribo por privado ' + (j.pronto ? 'en unos minutos.' : 'media hora antes, ' + hora(j.ini - ANTES, 't') + '.') + nota;
}

/** La respuesta entera, con cómo sacarlo si quedó puesto. Pura */
export const respuesta = (j, sv) => V.avisoMsg(avisameTxt(j), j && (j.estado === 'puesto' || j.estado === 'tenia') && SV.test(String(sv || ''))
  ? [V.boton('Ya no me avises', 'inv:no:' + sv)] : []);

/** 📣 Un evento nuevo: si alguien pidió «el próximo» de ese servidor, su aviso queda en la cola. Una fila leída si no hay nadie */
export function alAnunciar(o, x, ahora) {
  if (!SV.test(String(x.sv || '')) || (x.ini && x.ini < ahora)) return false;
  const de = 'prox:' + x.sv;
  try { if (!filas(o, 'SELECT 1 AS x FROM rec_pedido WHERE clave = ? LIMIT 1', de).length) return false; } catch (e) { return false; }
  // con el id del evento: quien lo toque desde ahora espera al que sigue
  const clave = de + ':' + x.id;
  o.sql.exec('UPDATE OR IGNORE rec_pedido SET clave = ? WHERE clave = ?', clave, de);
  encolar(o, clave, { id: String(x.id), sv: x.sv, nom: limpio(x.nom), n: limpio(x.n), ini: x.ini || 0, url: url(x.url), cuando: ahora });
  return true;
}

/** El privado, sólo a quien lo pidió. Pura */
export function privadoMsg(clave, x) {
  const donde = limpio(x.nom) || x.sv, prox = clave.startsWith('prox:');
  return V.mensaje({ color: V.COLOR.mag, efimero: false, menciones: { parse: [] }, sinVincular: true, dentro: [
    V.T('### ' + (prox ? '📣 ' + donde + ' anunció un evento' : '⏰ Ya casi empieza') + '\n🎤 **' + limpio(x.n) + '**'
      + (x.ini ? '\n' + hora(x.ini, 'F') + ' · ' + hora(x.ini, 'R') : '')
      + '\n-# ' + (prox ? 'Me pediste que te avisara del próximo de ' + donde + '.' : 'Me pediste que te lo recordara. Es de ' + donde + '.') + ' Es un solo aviso.')],
  filas: [[x.url ? V.enlace('Anotarme', x.url, '🎤') : null, prox ? V.boton('Avísame también del otro', 'inv:av:' + x.sv, 2, { emoji: { name: '🔔' } }) : null].filter(Boolean)] });
}

/** Cada 5 minutos, con los recordatorios de los eventos de nuevos: lo que ya toca. Sin nada en la cola, una fila leída */
export async function vuelta(o, ahora) {
  const q = cola(o);
  let n = 0, cambio = false;
  for (const [clave, x] of Object.entries(q)) {
    if (x.cuando > ahora) continue;
    let h = { ini: x.ini, est: 'ok' };
    try { h = AN.horaDe(o, x.id, x.ini); } catch (e) { /* la que se sabía */ }
    // se atrasó: el de media hora antes espera la hora nueva
    if (h.est === 'ok' && h.ini && x.ini && h.ini !== x.ini) {
      x.ini = h.ini;
      cambio = true;
      if (clave.startsWith('evt:') && h.ini - ANTES > ahora) { x.cuando = h.ini - ANTES; continue; }
    }
    // en pausa: se espera a que siga, unas horas
    if (h.est === 'pausado' && x.ini && x.ini > ahora - 4 * HORA) continue;
    let queda = 0;
    if (h.est === 'ok' && !(x.ini && x.ini < ahora - 15 * MIN)) {
      const r = await REC.mandar(o, clave, privadoMsg(clave, x));
      n += r.enviados;
      queda = filas(o, 'SELECT COUNT(*) AS n FROM rec_pedido WHERE clave = ? AND enviado = 0', clave)[0].n;
    } else if (clave.startsWith('prox:')) {
      // cancelado antes de avisar: siguen esperando el próximo
      o.sql.exec('UPDATE OR IGNORE rec_pedido SET clave = ? WHERE clave = ? AND enviado = 0', 'prox:' + x.sv, clave);
    }
    if (queda) continue;
    try { o.sql.exec('DELETE FROM rec_pedido WHERE clave = ?', clave); } catch (e) { /* sin la tabla */ }
    delete q[clave];
    cambio = true;
  }
  if (cambio) o.guardar(COLA, q);
  return n;
}

// ── 📏 LA MEDIDA ─────────────────────────────────────────────────────────────────────────────────────────────────────
/** Una vez por día: por cada noche de las últimas dos semanas, cuántos escucharon sin haber competido y cuántos ya debutaron. */
export function medir(o, d, ahora) {
  const hoy = diaDe(ahora);
  if (o.leer('invitar_medido') === hoy) return null;
  const llaves = d.llaves || {}, debut = d.debut || {};
  // sin a quién comparar no se mide: daría «no debutó nadie», que es otra cosa
  if (!Object.keys(debut).length) return null;
  const primera = new Map();
  for (const r of filas(o, "SELECT sv, noche FROM invitar_ev WHERE que = 'salio' ORDER BY noche")) if (!primera.has(r.sv)) primera.set(r.sv, r.noche);
  const G = new Map();
  for (const r of filas(o, 'SELECT llave, quien, min FROM publico')) {
    const l = llaves[r.llave];
    if (!l || Number(r.min) < MINUTOS || !SV.test(l[0]) || l[1] < masDias(hoy, -DIAS) || l[1] >= hoy) continue;
    const de = debut[r.quien];
    if (de && de <= l[1]) continue;
    const k = l[1] + '|' + l[0];
    if (!G.has(k)) G.set(k, new Map());
    G.get(k).set(r.quien, de ? 1 : 0);
  }
  for (const [k, m] of G) {
    const [dia, sv] = k.split('|');
    const desde = primera.get(sv);
    o.sql.exec('INSERT INTO invitar_mide (dia, sv, inv, oyen, debut) VALUES (?, ?, ?, ?, ?) '
      + 'ON CONFLICT(dia, sv) DO UPDATE SET inv = excluded.inv, oyen = excluded.oyen, debut = excluded.debut',
    dia, sv, desde && desde <= dia ? 1 : 0, m.size, [...m.values()].reduce((a, b) => a + b, 0));
  }
  o.guardar('invitar_medido', hoy);
  return G.size;
}

export function limpiar(o, ahora) {
  const corte = diaDe(ahora - GUARDA * DIA);
  o.sql.exec('DELETE FROM invitar_ev WHERE noche < ?', corte);
  o.sql.exec('DELETE FROM invitar_mide WHERE dia < ?', corte);
  // quien pidió el próximo de un servidor que no volvió a anunciar nada
  try { o.sql.exec("DELETE FROM rec_pedido WHERE (clave LIKE 'prox:%' OR clave LIKE 'evt:%') AND t < ?", ahora - 60 * DIA); } catch (e) { /* sin la tabla */ }
}

/** Para el Dashboard: sólo cantidades. `con` y `sin`: `[escucharon, debutaron]` de las noches ya cerradas */
export function panel(o, ahora) {
  const cierra = masDias(diaDe(ahora), -DIAS), dosSem = nocheDe(ahora - 14 * DIA);
  const con = [0, 0], sin = [0, 0];
  let abiertas = 0;
  for (const r of filas(o, 'SELECT dia, inv, oyen, debut FROM invitar_mide')) {
    if (r.dia > cierra) { abiertas++; continue; }
    const g = r.inv ? con : sin;
    g[0] += Number(r.oyen);
    g[1] += Number(r.debut);
  }
  const sv = {};
  for (const r of filas(o, 'SELECT sv, que, COUNT(*) AS n FROM invitar_ev WHERE noche > ? GROUP BY sv, que', dosSem)) {
    const x = (sv[r.sv] = sv[r.sv] || { ev: 0, salio: 0, habria: 0, error: 0 });
    x.ev += Number(r.n);
    if (r.que in x) x[r.que] += Number(r.n);
  }
  return { con, sin, abiertas, sv };
}
