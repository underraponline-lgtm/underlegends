// 🎮 LOS JUEGOS QUE HOSTEA ULAYA EN DRA (29/11/2026). Dlx, con el flyer «Actividades»: «ahí tú decides las cosas, e incluso
// es posible que tú tengas que hostear algunos de estos eventos» y «dale, haz los juegos de ULAYA».
//
// TRES, en 🎯˚┊dinamicas-y-retos y a la hora del flyer (`AGENDA`, la misma de datos/actividades_dra.json: el self-check de
// bot/juegos_ulaya.py mira que coincidan):
//   · 🧠 KAHOOT DE LA LIGA (martes 9 PM ET) y 📼 ¿RECUERDAS CUANDO…? (sábado 8 PM ET): `PREGUNTAS` preguntas, una por
//     minuto, con cuatro botones. Acertar da 1.000 puntos menos 10 por segundo que tardaste (nunca menos de 500). Al cerrar
//     cada una se dice cuál era y cuántos acertaron.
//   · 🕵️ ADIVINA EL FREESTYLER (miércoles 9 PM ET): `RONDAS` rondas; en cada una una persona de la Liga y una pista nueva por
//     minuto (país, servidor, sus números, cómo empieza su AKA). «Adivinar» abre un formulario: el primero que acierta se
//     lleva 4, 3, 2 o 1 punto según cuántas pistas hicieron falta.
//   Al final, la tabla; el que gana se lleva un Dragón Drop y `PDT` Puntos de Tienda, y todos los que jugaron `XP` del Pase.
//
// LAS PREGUNTAS SALEN DE LOS DATOS DE LA LIGA: las arma bot/juegos_ulaya.py (el ranking, las llaves, el pool) y se las sube
// al objeto (`banco`). Acá no hay ni un nombre escrito.
//
// ⚠️ APAGADO hasta que DRA llegue a los 3.000 (Dlx: «hasta que tengamos 3k miembros, que es cuando abriremos todo»).
// ⚠️ La mención del que gana, AFUERA de la caja. ⚠️ Nunca DM. ⚠️ Lo que contesta cada uno es efímero: nadie ve lo de otro.
import * as V from './vista.js';
import * as D from './deco.js';
import * as DIN from './dinamicas.js';
// 🎨 el banner de cada juego (14/12/2026, Dlx: «haz más banners, más variedad»): `jul-<k>` de bot/banners_dra.py
import { BANNERS } from './banners_dra.js';

export const CANAL = DIN.CANAL;
export const GUILD = DIN.GUILD;
export const ESTADO = 'juegos_ulaya';
export const BANCO = 'juegos_banco';
//: cuándo es cada uno (día de la semana en ET, 0 domingo; hora ET). Igual que datos/actividades_dra.json
export const AGENDA = [
  { k: 'kahoot', semana: 2, hora: 21, t: 'Kahoot de la Liga', emoji: '🧠' },
  { k: 'adivina', semana: 3, hora: 21, t: 'Adivina el freestyler', emoji: '🕵️' },
  { k: 'recuerdas', semana: 6, hora: 20, t: '¿Recuerdas cuando…?', emoji: '📼' },
];
export const PREGUNTAS = 8;
export const RONDAS = 5;
export const PISTAS = 4;
export const PDT = 500;
export const XP = 100;
const MIN = 60000;
const SNOW = /^\d{15,22}$/;
const UA = 'DiscordBot (https://underlegends.pages.dev, 1)';
const LETRA = ['🅰️', '🅱️', '🇨', '🇩'];
const G = D.DRA;

// ── 🔢 lo chico ──────────────────────────────────────────────────────────────────────────────────────────────────────
/** Para comparar lo que escribió con un AKA: minúsculas, sin tildes, sólo letras y números. Pura. */
export const norma = (s) => String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
/** Lo que vale acertar a los `ms` de abierta la pregunta. Pura. */
export const puntosQuiz = (ms) => Math.max(500, 1000 - Math.floor(Math.max(0, ms) / 1000) * 10);
/** El juego de hoy si toca (`{k, …, inicio}` con el inicio en ms), o null. Pura. */
export function deHoy(t) {
  const e = DIN.enET(t);
  const a = AGENDA.find((x) => x.semana === e.semana);
  if (!a) return null;
  const inicio = t - ((e.hora - a.hora) * 60 + new Date(t).getUTCMinutes()) * MIN - (new Date(t).getUTCSeconds() * 1000 + new Date(t).getUTCMilliseconds());
  return Object.assign({ dia: e.dia, inicio }, a);
}
/** El orden de las preguntas o personas de una ronda: el banco barajado con el día como semilla, `n` de ellas. Pura. */
export function elegir(lista, dia, n) {
  const r = DIN.azar('juego:' + dia);
  return r(lista || [], Math.min(n, (lista || []).length));
}

// ── 🖼️ los mensajes ──────────────────────────────────────────────────────────────────────────────────────────────────
const titulo = (j) => D.titulo(j.t, { g: G, emoji: j.emoji });
/** El de arranque: qué es, cómo se juega y el premio. Pura. */
export function inicioMsg(j) {
  const como = j.k === 'adivina'
    ? RONDAS + ' rondas. En cada una, una persona de la Liga y una pista nueva por minuto. Toca **Adivinar** y escribe su AKA: el primero que acierta suma (4 puntos con una pista, 1 con cuatro).'
    : PREGUNTAS + ' preguntas, una por minuto. Toca la respuesta: si aciertas sumas hasta 1.000 puntos, más cuanto más rápido.';
  const ban = BANNERS['jul-' + j.k];
  return V.mensaje(Object.assign({ color: V.COLOR.mag, sinVincular: true, filas: [[DIN.botonPing()]] }, DIN.ping(), { dentro: [
    ...(ban ? [V.galeria({ media: { url: ban }, description: j.t })] : []), V.T(titulo(j) + '\n' + como),
    V.T(D.linea(G) + '\n' + D.punto(D.fuerte('Premio') + ': al que gana, un Dragón Drop y ' + PDT + ' Puntos de Tienda. A todos los que participan, +' + XP + ' XP del Pase.', { g: G })
      + '\n-# Lo hostea ULAYA. Empieza en un minuto.')] }));
}
/** Una pregunta con sus cuatro botones (`jul:r:<ronda>:<n>:<op>`), o cerrada con la correcta marcada. Pura. */
export function preguntaMsg(j, ronda, n, q, hasta, cerrada = null) {
  const dentro = [V.T('### ' + j.emoji + ' Pregunta ' + (n + 1) + ' de ' + PREGUNTAS + '\n' + q.p)];
  if (cerrada) {
    dentro.push(V.T(q.ops.map((o, i) => (i === q.ok ? '✅ **' + o + '**' : '▫️ ' + o)).join('\n')
      + '\n-# ' + cerrada.ok + (cerrada.ok === 1 ? ' acertó' : ' acertaron') + ' de ' + cerrada.total + '.'));
    return V.mensaje({ color: V.COLOR.verde, dentro, sinVincular: true });
  }
  dentro.push(V.T(q.ops.map((o, i) => LETRA[i] + ' ' + o).join('\n') + '\n-# Cierra <t:' + Math.floor(hasta / 1000) + ':R>'));
  const filas = [q.ops.map((o, i) => V.boton(String(o).slice(0, 78), 'jul:r:' + ronda + ':' + n + ':' + i, 2, { emoji: { name: LETRA[i] } }))];
  return V.mensaje({ color: V.COLOR.mag, dentro, filas, sinVincular: true });
}
/** Una ronda de «Adivina»: las pistas que van, y «Adivinar» (`jul:g:<ronda>:<r>`); cerrada, quién era y quién acertó. Pura. */
export function rondaMsg(j, ronda, r, x, pistas, hasta, cerrada = null) {
  const lineas = x.pistas.slice(0, pistas).map((p, i) => '**' + (i + 1) + '.** ' + p).join('\n');
  const dentro = [V.T('### ' + j.emoji + ' Ronda ' + (r + 1) + ' de ' + RONDAS + ' · ¿Quién es?\n' + lineas)];
  if (cerrada) {
    dentro.push(V.T(cerrada.quien ? '✅ Lo adivinó <@' + cerrada.quien + '> con ' + cerrada.pistas + (cerrada.pistas === 1 ? ' pista' : ' pistas') + ': era **' + x.n + '**.'
      : '⌛ Nadie lo adivinó: era **' + x.n + '**.'));
    return V.mensaje({ color: V.COLOR.verde, dentro, sinVincular: true });
  }
  dentro.push(V.T('-# Una pista más <t:' + Math.floor(hasta / 1000) + ':R>'));
  return V.mensaje({ color: V.COLOR.mag, dentro, sinVincular: true, filas: [[V.boton('Adivinar', 'jul:g:' + ronda + ':' + r, 1, { emoji: { name: '🕵️' } })]] });
}
/** La tabla final: el que gana mencionado AFUERA de la caja. `tabla`: `[{quien, pts}]` ordenada. Pura. */
export function finalMsg(j, tabla) {
  const top = (tabla || []).filter((x) => SNOW.test(String(x.quien)) && x.pts > 0);
  if (!top.length) return V.mensaje({ color: V.COLOR.amar, sinVincular: true, dentro: [V.T('### ' + j.emoji + ' ' + j.t + ' · terminó\nEsta vez nadie sumó. ¡La próxima semana hay otro!')] });
  const g = top[0];
  const med = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣'];
  return V.mensaje({ color: V.COLOR.amar, sinVincular: true, arriba: ['<@' + g.quien + '> 🏆 ganaste el ' + j.t], menciones: { parse: [], users: [g.quien] },
    dentro: [V.T('### 🏆 ' + j.t + ' · la tabla\n' + top.slice(0, 5).map((x, i) => med[i] + ' <@' + x.quien + '> · ' + x.pts.toLocaleString('es') + (j.k === 'adivina' ? ' pts' : ''))
      .join('\n') + '\n🐉 <@' + g.quien + '> se lleva un Dragón Drop y ' + PDT + ' Puntos de Tienda. Todos los que jugaron, +' + XP + ' XP del Pase.')] });
}

// ── 🔁 el objeto ──────────────────────────────────────────────────────────────────────────────────────────────────────
export function tablas(sql) {
  // 🔒 sin texto: quién, qué ronda, qué pregunta, qué eligió (o si acertó) y cuándo
  sql.exec('CREATE TABLE IF NOT EXISTS juego_resp (ronda TEXT NOT NULL, q INTEGER NOT NULL, quien TEXT NOT NULL, op INTEGER NOT NULL, t INTEGER NOT NULL, '
    + 'PRIMARY KEY (ronda, q, quien)) WITHOUT ROWID');
}
/** 🗑️ «olvidarme»: lo que contestó en los juegos (31/12/2026: no estaba) */
export const olvidar = (o, quien) => o.sql.exec('DELETE FROM juego_resp WHERE quien = ?', String(quien));
const vacio = () => ({ on: false, canal: CANAL, actual: null, ult: null });
export const estadoDe = (o) => Object.assign(vacio(), o.leer(ESTADO) || {});
const pedirDc = (o, ruta, metodo = 'GET', cuerpo) => fetch('https://discord.com/api/v10' + ruta, { method: metodo,
  headers: { Authorization: 'Bot ' + o.env.DISCORD_TOKEN, 'User-Agent': UA, 'Content-Type': 'application/json' },
  body: cuerpo ? JSON.stringify(cuerpo) : undefined });
async function publicar(o, st, m) {
  const r = await pedirDc(o, `/channels/${st.canal}/messages`, 'POST', m);
  const j = r && r.ok ? await r.json().catch(() => ({})) : {};
  return j.id ? String(j.id) : '';
}
const editar = (o, st, id, m) => (id ? pedirDc(o, `/channels/${st.canal}/messages/${id}`, 'PATCH', m) : null);

/** La tabla de una ronda: `[{quien, pts}]`. Quiz: por respuesta acertada; adivina: por ronda ganada. */
export function tablaDe(o, a, banco) {
  const filas = o.sql.exec('SELECT q, quien, op, t FROM juego_resp WHERE ronda = ?', a.id).toArray();
  const pts = new Map();
  for (const f of filas) {
    let p = 0;
    if (a.k === 'adivina') p = f.op > 0 ? Math.max(1, PISTAS + 1 - f.op) : 0;
    else {
      const q = (a.lista || [])[f.q] != null ? (banco[a.k] || [])[a.lista[f.q]] : null;
      const abre = (a.abre || [])[f.q] || 0;
      p = q && f.op === q.ok ? puntosQuiz(f.t - abre) : 0;
    }
    pts.set(f.quien, (pts.get(f.quien) || 0) + p);
  }
  return [...pts.entries()].map(([quien, p]) => ({ quien, pts: p })).sort((x, y) => y.pts - x.pts);
}

/** Paga: al que gana un Drop y `PDT`; a todos los que jugaron, la XP del Pase (una Tarea `act:<ronda>`) */
function pagar(o, a, tabla, ahora) {
  const jugaron = [...new Set(o.sql.exec('SELECT quien FROM juego_resp WHERE ronda = ?', a.id).toArray().map((r) => String(r.quien)))];
  const g = tabla.find((x) => x.pts > 0);
  if (g) {
    try { o.dropDar(g.quien, 'juego:' + a.id, 0, ahora); } catch (e) { /* sigue */ }
    try { o.sql.exec('INSERT OR IGNORE INTO tienda (id, ref, quien, monto, t) VALUES (?, 0, ?, ?, ?)', 'juego:' + g.quien + ':' + a.id, g.quien, PDT, ahora); } catch (e) { /* sigue */ }
  }
  let xp = 0;
  if (typeof o.paseActividad === 'function') for (const q of jugaron) { try { if (o.paseActividad(q, 'act:' + a.id, ahora)) xp++; } catch (e) { /* sigue */ } }
  return { ganador: g ? g.quien : '', jugaron: jugaron.length, xp };
}

/** Un paso del juego en curso (cada minuto). Devuelve si terminó */
async function paso(o, st, ahora, banco) {
  const a = st.actual;
  const j = AGENDA.find((x) => x.k === a.k);
  if (a.k === 'adivina') {
    const x = (banco.adivina || [])[a.lista[a.r]];
    const ganada = o.sql.exec('SELECT quien, op FROM juego_resp WHERE ronda = ? AND q = ? AND op > 0', a.id, a.r).toArray()[0];
    if (x && !ganada && a.pistas < PISTAS) {
      a.pistas += 1;
      await editar(o, st, a.msg, rondaMsg(j, a.id, a.r, x, a.pistas, ahora + MIN));
      return false;
    }
    if (x) await editar(o, st, a.msg, rondaMsg(j, a.id, a.r, x, a.pistas, 0, { quien: ganada ? String(ganada.quien) : '', pistas: ganada ? ganada.op : 0 }));
    a.r += 1;
    if (a.r >= a.lista.length) return true;
    a.pistas = 1;
    a.msg = await publicar(o, st, rondaMsg(j, a.id, a.r, banco.adivina[a.lista[a.r]], 1, ahora + MIN));
    return false;
  }
  // quiz: cierra la abierta (si hay) y abre la siguiente
  const lista = banco[a.k] || [];
  if (a.n >= 0) {
    const q = lista[a.lista[a.n]];
    const rs = o.sql.exec('SELECT op FROM juego_resp WHERE ronda = ? AND q = ?', a.id, a.n).toArray();
    if (q) await editar(o, st, a.msg, preguntaMsg(j, a.id, a.n, q, 0, { ok: rs.filter((r) => r.op === q.ok).length, total: rs.length }));
  }
  a.n += 1;
  if (a.n >= a.lista.length) return true;
  a.abre[a.n] = ahora;
  a.msg = await publicar(o, st, preguntaMsg(j, a.id, a.n, lista[a.lista[a.n]], ahora + MIN));
  return false;
}

/** 🔁 La vuelta (cada minuto, con el vigía). Apagado, nada. A la hora del juego lo arranca; después, un paso por minuto */
export async function vuelta(o, ahora = Date.now(), forzar = '') {
  const st = estadoDe(o);
  // 🧪 una PRUEBA (`probar`) corre entera aunque esté apagado, y no lo deja prendido (06/12/2026: la prueba del 29/11
  // dejaba `on: true` y los juegos salieron solos tres semanas en DRA, que todavía no abría las dinámicas)
  if (!st.on && !forzar && !(st.actual && st.actual.prueba)) return { ok: true, apagado: true };
  if (!o.env || !o.env.DISCORD_TOKEN || !SNOW.test(st.canal)) return { ok: false, error: 'sin token o sin canal' };
  const banco = o.leer(BANCO) || {};
  const out = { ok: true };
  if (!st.actual || st.actual.fin) {
    const h = forzar ? Object.assign({}, AGENDA.find((x) => x.k === forzar), { dia: DIN.enET(ahora).dia, inicio: ahora }) : deHoy(ahora);
    const id = h ? h.k + ':' + h.dia : '';
    // 📅 nada antes de la apertura de DRA (`DIN.ABRIR`, el 21/12/2026), salvo una prueba a mano
    if (!forzar && h && h.dia < DIN.ABRIR.desde) return out;
    // a su hora, una vez por día, y sólo si el banco trae con qué jugar
    if (!h || !(forzar || (ahora >= h.inicio && ahora < h.inicio + 15 * MIN)) || (!forzar && st.ult && st.ult.id === id)) return out;
    const lista = elegir((banco[h.k] || []).map((_, i) => i), h.dia, h.k === 'adivina' ? RONDAS : PREGUNTAS);
    if (lista.length < 3) return Object.assign(out, { error: 'banco corto: ' + h.k });
    tablas(o.sql);
    st.actual = { id, k: h.k, lista, n: -1, r: 0, pistas: 1, abre: {}, msg: '', t: ahora, ...(forzar && !st.on ? { prueba: true } : {}) };
    await publicar(o, st, inicioMsg(h));
    o.guardar(ESTADO, st);
    return Object.assign(out, { arranco: id });
  }
  const a = st.actual;
  if (a.k === 'adivina' && !a.msg) {
    a.msg = await publicar(o, st, rondaMsg(AGENDA[1], a.id, 0, banco.adivina[a.lista[0]], 1, ahora + MIN));
    o.guardar(ESTADO, st);
    return Object.assign(out, { ronda: 0 });
  }
  const termino = await paso(o, st, ahora, banco);
  if (termino) {
    const j = AGENDA.find((x) => x.k === a.k);
    const tabla = tablaDe(o, a, banco);
    const pago = pagar(o, a, tabla, ahora);
    await publicar(o, st, finalMsg(j, tabla));
    st.ult = Object.assign({ id: a.id, k: a.k }, pago);
    st.actual = null;
    out.termino = st.ult;
  }
  o.guardar(ESTADO, st);
  return out;
}

/** Una respuesta de un botón (`jul:r`): sólo a la pregunta abierta, una por persona. Devuelve el texto efímero. */
export function responder(o, d, ahora = Date.now()) {
  const st = estadoDe(o);
  const a = st.actual;
  const quien = String((d && d.quien) || ''), ronda = String((d && d.ronda) || ''), n = Number(d && d.n), op = Number(d && d.op);
  if (!SNOW.test(quien) || !a || a.id !== ronda || a.k === 'adivina') return { ok: false, txt: 'Esa pregunta ya cerró.' };
  if (n !== a.n || !(op >= 0 && op <= 3)) return { ok: false, txt: 'Esa pregunta ya cerró: mira la de abajo.' };
  tablas(o.sql);
  const w = o.sql.exec('INSERT OR IGNORE INTO juego_resp (ronda, q, quien, op, t) VALUES (?, ?, ?, ?, ?)', ronda, n, quien, op, ahora);
  if (w && w.rowsWritten === 0) return { ok: false, txt: 'Ya respondiste esta: la que cuenta es la primera.' };
  return { ok: true, txt: 'Listo: elegiste ' + LETRA[op] + '. Al cerrar la pregunta ves si acertaste.' };
}
/** Un intento de «Adivina» (el formulario `jul:m`): el primero que acierta se lleva la ronda. Texto efímero. */
export function adivinar(o, d, ahora = Date.now()) {
  const st = estadoDe(o);
  const a = st.actual;
  const quien = String((d && d.quien) || ''), ronda = String((d && d.ronda) || ''), r = Number(d && d.r);
  if (!SNOW.test(quien) || !a || a.id !== ronda || a.k !== 'adivina' || r !== a.r) return { ok: false, txt: 'Esa ronda ya cerró.' };
  const x = ((o.leer(BANCO) || {}).adivina || [])[a.lista[a.r]];
  if (!x) return { ok: false, txt: 'Esa ronda ya cerró.' };
  tablas(o.sql);
  if (o.sql.exec('SELECT 1 FROM juego_resp WHERE ronda = ? AND q = ? AND op > 0', ronda, r).toArray().length) return { ok: false, txt: 'Ya la adivinó alguien: espera la próxima ronda.' };
  const dijo = norma(d && d.texto);
  if (!dijo || !(x.alias || [x.n]).some((al) => norma(al) === dijo)) {
    o.sql.exec('INSERT OR IGNORE INTO juego_resp (ronda, q, quien, op, t) VALUES (?, ?, ?, 0, ?)', ronda, r, quien, ahora);
    return { ok: false, txt: '❌ No es. Sigue intentando: con la próxima pista es más fácil.' };
  }
  o.sql.exec('INSERT OR REPLACE INTO juego_resp (ronda, q, quien, op, t) VALUES (?, ?, ?, ?, ?)', ronda, r, quien, a.pistas, ahora);
  return { ok: true, txt: '✅ ¡Era ' + x.n + '! Sumaste ' + Math.max(1, PISTAS + 1 - a.pistas) + ' puntos. Al cerrar la ronda sale en el canal.' };
}

/**
 * `/avisos/juegos-ulaya` (con la clave del ciclo: `python bot/juegos_ulaya.py`). `accion`: estado · banco (lo sube el
 * script) · prender · apagar · probar (arranca `k` ya, para mirarlo con Dlx).
 */
export async function ruta(o, d, ahora = Date.now()) {
  const st = estadoDe(o);
  const a = String((d && d.accion) || 'estado');
  const b = o.leer(BANCO) || {};
  const resumen = () => ({ ok: true, on: st.on, canal: st.canal, actual: st.actual ? { id: st.actual.id, n: st.actual.n, r: st.actual.r } : null,
    ult: st.ult, banco: Object.fromEntries(Object.entries(b).map(([k, v]) => [k, Array.isArray(v) ? v.length : 0])) });
  if (a === 'estado') return resumen();
  if (a === 'banco') {
    const nb = {};
    for (const k of ['kahoot', 'recuerdas']) {
      nb[k] = (Array.isArray(d[k]) ? d[k] : []).filter((q) => q && typeof q.p === 'string' && Array.isArray(q.ops) && q.ops.length === 4
        && Number.isInteger(q.ok) && q.ok >= 0 && q.ok < 4).slice(0, 400);
    }
    nb.adivina = (Array.isArray(d.adivina) ? d.adivina : []).filter((x) => x && typeof x.n === 'string' && Array.isArray(x.pistas)
      && x.pistas.length >= PISTAS).slice(0, 400);
    o.guardar(BANCO, nb);
    return Object.assign(resumen(), { banco: { kahoot: nb.kahoot.length, recuerdas: nb.recuerdas.length, adivina: nb.adivina.length } });
  }
  if (a === 'apagar') { st.on = false; o.guardar(ESTADO, st); return resumen(); }
  if (a === 'prender') { st.on = true; o.guardar(ESTADO, st); return resumen(); }
  if (a === 'probar') {
    if (!AGENDA.some((x) => x.k === d.k)) return { ok: false, error: 'k', estado: 400 };
    st.actual = null; o.guardar(ESTADO, st);
    return Object.assign(resumen(), { vuelta: await vuelta(o, ahora, d.k) });
  }
  return { ok: false, error: 'accion', estado: 400 };
}
