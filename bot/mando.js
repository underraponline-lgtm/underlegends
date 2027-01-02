/**
 * 🎛️ LO QUE LE FALTABA AL DASHBOARD PARA SER COMO EN SU DIBUJO (Dlx, 28/12/2026: «lo que no es idéntico, pues tienes que hacerlo idéntico»):
 *
 *   · CALLAR TODO (ajuste `bot_callado`): el bot deja de escribir en todos los servidores. Las llaves se siguen leyendo. Aquí se ataja
 *     todo POST a `channels/<id>/messages` y `channels/<id>/threads` que salga del objeto; el ciclo de GitHub lo mira en
 *     `bot/callado/sitecustomize.py`, y el grabador en `/avisos/mando-ciclo`. Siguen saliendo los Logs, los DM a Dlx y lo que alguien
 *     le pide al bot con un comando (eso no va por `channels/…/messages`).
 *   · CÓMO VA EL DÍA (`resumen_ia`): dos títulos y dos párrafos que escribe la IA gratis de Cloudflare, sólo con números ya contados
 *     (`hechos()`), a las 9 AM y a las 9 PM ET o cuando se le pide. 🔴 Nunca lee textos de chats ni nombres de personas. Si escribe un
 *     número que no estaba en los hechos, no se usa: la página pone lo suyo.
 *   · GRABAR AHORA (`grabar_ya`) y qué servidores no graba (ajuste `grabar_no`), para el grabador.
 *   · LA COPIA DE SEGURIDAD (`copias`): el punto exacto al que se puede volver, que da la base de datos de Cloudflare y guarda 30 días.
 *     Uno solo cada día a las 4 AM ET y los que se pidan.
 */
export const CALLADO = 'bot_callado', NO_GRABA = 'grabar_no', SUELDO = 'sueldo_staff', EXTRA = 'extra_staff', REDES_NO = 'redes_no';
export const AJUSTES = [CALLADO, NO_GRABA, SUELDO, EXTRA, REDES_NO];
//: dónde sale solo el directo (grabador/directo.js): se pueden apagar de a una
export const REDES = ['kick', 'twitch', 'youtube'];
//: el modelo de `recibidor.js` y `ulaya_ia.js`, que ya se mide contra lo gratis del día
export const MODELO = '@cf/google/gemma-4-26b-a4b-it';
const MIN = 60000, HORA = 3600000, DIA = 86400000, SEMANAS = 'https://raw.githubusercontent.com/underraponline-lgtm/underlegends/main/datos/semanas.json';
export const GRABAR_VALE = 15 * MIN, TURNOS = [9, 21], COPIA_H = 4;

export function ajusteValido(cual, valor) {
  if (valor === null) return null;
  if (cual === NO_GRABA) {
    if (!Array.isArray(valor) || valor.length > 60 || valor.some((x) => typeof x !== 'string' || !/^[A-Z0-9]{2,6}$/.test(x))) return undefined;
    return valor.length ? [...new Set(valor)].sort() : null;
  }
  if (cual === REDES_NO) return !Array.isArray(valor) || valor.some((x) => !REDES.includes(x)) ? undefined : valor.length ? [...new Set(valor)].sort() : null;
  return typeof valor === 'boolean' ? valor : undefined;
}

// ═══ 🤐 callar todo ═════════════════════════════════════════════════════════
let callado = false, logs = '';
const dms = new Set(), RE = /^https:\/\/discord\.com\/api\/v\d+\/channels\/(\d+)\/(messages|threads)(\?|$)/, NUEVO_DM = /^https:\/\/discord\.com\/api\/v\d+\/users\/@me\/channels$/;
export const estaCallado = () => callado;
export function ponerCallado(v) { callado = v === true; }
/** ¿Este pedido escribe algo nuevo en un canal de un servidor? Pura */
export function escribe(url, metodo, canalLogs = logs, propios = dms) {
  const m = String(metodo || 'GET').toUpperCase() === 'POST' ? RE.exec(String(url || '')) : null;
  return !!m && m[1] !== canalLogs && !propios.has(m[1]);
}
//: 📏 CUÁNTO SE PIDE AFUERA (31/12/2026). En el plan gratis, Cloudflare deja 50 pedidos a otros sitios por invocación, y el que sigue falla sin que
//: se note: el vigía lee 33 canales de anuncios y después las llaves, los veredictos, las inscripciones y «te toca». `n`: todos · `tope`: los rechazados por eso
export const PED = { n: 0, tope: 0, que: {} };
const PALABRAS = new Set('channels messages threads guilds members users @me webhooks interactions callback reactions roles scheduled-events voice-states active pins'.split(' '));
/** Qué clase de pedido fue, sin un id ni una llave: `discord channels/#/messages`; de otro sitio, sólo el nombre del sitio. Pura */
export function clasePedido(url) {
  const m = /^https:\/\/([^/?#]+)(?:\/api\/v\d+\/([^?#]*))?/.exec(String(url || ''));
  if (!m) return 'otro';
  if (m[1] !== 'discord.com') return m[1].slice(0, 40);
  return 'discord ' + String(m[2] || '').split('/').slice(0, 4).map((x) => (PALABRAS.has(x) ? x : '#')).join('/');
}
/** Envuelve un `fetch`. Callado, contesta 503 sin salir a internet: quien reintenta, reintenta; quien no, lo da por no mandado */
export function atajar(real) {
  return async function (u, o) {
    const url = typeof u === 'string' ? u : String((u && u.url) || u), met = (o && o.method) || (u && u.method) || 'GET';
    if (callado && escribe(url, met)) return new Response('{"message":"callado","code":0}', { status: 503, headers: { 'content-type': 'application/json' } });
    PED.n++;
    let r;
    try { r = await real(u, o); } catch (e) { if (/subrequest/i.test(String(e))) { PED.tope++; const q = clasePedido(url); PED.que[q] = (PED.que[q] || 0) + 1; } throw e; }
    // el canal de un mensaje privado se aprende al abrirlo: ésos no son un servidor
    if (NUEVO_DM.test(url) && r && r.ok) { try { const j = await r.clone().json(); if (j && j.id) dms.add(String(j.id)); } catch (e) { /* sin saberlo, se calla */ } }
    return r;
  };
}
/** Se engancha una sola vez, al cargar el Worker (avisos.js) */
export function instalar(canalLogs) {
  logs = String(canalLogs || '');
  if (globalThis.fetch && !globalThis.fetch.__mando) {
    const f = globalThis.fetch.bind(globalThis);
    const n = atajar(f);
    n.__mando = true;
    globalThis.fetch = n;
  }
}

// ═══ 🧠 cómo va el día ══════════════════════════════════════════════════════
const partes = (t) => Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  hourCycle: 'h23' }).formatToParts(new Date(t)).map((x) => [x.type, x.value]));
export const diaET = (t) => { const p = partes(t); return p.year + '-' + p.month + '-' + p.day; };
export const horaET = (t) => Number(partes(t).hour);
const masDias = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * DIA).toISOString().slice(0, 10);
const pl = (n, a, b) => n + ' ' + (n === 1 ? a : b);
const SEM = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

/** Los renglones que lee la IA: sólo cantidades y nombres de eventos y servidores. Pura. `S`: `datos/semanas.json` */
export function hechos(S, x, ahora) {
  const hoy = diaET(ahora), ayer = masDias(hoy, -1), dias = S && Array.isArray(S.semanas) ? [].concat(...S.semanas.map((w) => w.dias || [])) : [];
  const de = (k) => dias.find((y) => y[0] === k), prim = {};
  dias.forEach((y) => (y[3] || []).forEach((q) => { if (!prim[q]) prim[q] = y[0]; }));
  const dia = (k) => { const y = de(k), n = y ? (y[3] || []).filter((q) => prim[q] === k).length : 0;
    return y ? [pl((y[3] || []).length, 'rapero compitió', 'raperos compitieron') + ' en ' + pl(y[1], 'evento', 'eventos'), y[6] != null ? pl(y[6], 'batalla', 'batallas') : '', n ? pl(n, 'compitió por primera vez', 'compitieron por primera vez') : ''].filter(Boolean) : ['no hubo eventos con resultado']; };
  const s7 = de(masDias(ayer, -7)), nom = SEM[new Date(ayer + 'T12:00:00Z').getUTCDay()];
  const H = dia(hoy).concat(x.vivos ? ['ahora mismo se compite en ' + pl(x.vivos, 'servidor', 'servidores')] : [], x.visitas ? [x.visitas + ' personas abrieron la página'] : [], x.bot ? [x.bot + ' personas usaron el bot'] : [],
    x.solas ? [pl(x.solas, 'duda la resolvió ULAYA sola', 'dudas las resolvió ULAYA sola')] : []);
  const A = dia(ayer).concat(s7 ? ['el ' + nom + ' de la semana anterior compitieron ' + (s7[3] || []).length] : []);
  return { hoy: H, ayer: A, nom };
}
export const mensajes = (h) => [
  { role: 'system', content: 'Escribes el resumen del día para quien dirige una liga de rap de improvisación. Español latino neutro, de tú, simple y directo. Usas SÓLO los datos que te dan: ningún otro número, nombre ni suposición. '
    + 'Sin emojis, sin guiones largos, sin signos de admiración. Di «competir» y nunca «jugar». Contesta sólo un JSON con esta forma: {"hoy":{"t":"título de 4 a 9 palabras","p":"dos o tres frases, menos de 260 letras"},"ayer":{"t":"…","p":"…"}}. '
    + 'El título dice lo más importante de ese día. El párrafo explica qué significan los números, sin repetirlos todos.' },
  { role: 'user', content: 'HOY:\n- ' + h.hoy.join('\n- ') + '\n\nAYER, ' + h.nom + ':\n- ' + h.ayer.join('\n- ') }];
/** Lo que contestó la IA → `{hoy:{t,p}, ayer:{t,p}}`, o null. Un número que no estaba en los hechos de ese día lo tira. Pura */
export function leer(texto, h) {
  const m = /\{[\s\S]*\}/.exec(String(texto || ''));
  let j = null;
  try { j = m && JSON.parse(m[0]); } catch (e) { j = null; }
  if (!j) return null;
  const una = (y, L) => {
    const t = String((y && y.t) || '').replace(/\s+/g, ' ').trim().replace(/\.$/, ''), p = String((y && y.p) || '').replace(/\s+/g, ' ').trim();
    if (t.length < 8 || t.length > 80 || p.length < 20 || p.length > 340 || /[—–<>@#{}]|https?:|\bjug(ar|aron|ó|adores?)\b/i.test(t + p)) return null;
    const hay = new Set((L.join(' ').match(/\d+/g) || []));
    return ((t + ' ' + p).match(/\d+/g) || []).every((n) => hay.has(n)) ? { t, p } : null;
  };
  const r = { hoy: una(j.hoy, h.hoy), ayer: una(j.ayer, h.ayer) };
  return r.hoy || r.ayer ? r : null;
}
/** Qué turno toca escribir ahora (`2026-12-28-21`), o '' si todavía no es de hoy */
export function turno(ahora) { const h = horaET(ahora), t = TURNOS.filter((x) => h >= x).pop(); return t ? diaET(ahora) + '-' + t : ''; }

export async function resumir(o, ahora = Date.now(), aMano = false) {
  const antes = o.leer('resumen_ia') || {};
  if (aMano && ahora - (antes.pedido || 0) < 2 * MIN) return { error: 'espera', minutos: 2 };
  // se anota antes de pedirlo: si se cae a la mitad, el turno no se repite cada minuto
  o.guardar('resumen_ia', Object.assign({}, antes, { turno: turno(ahora) || antes.turno, pedido: ahora }));
  let r = null, error = '';
  try {
    if (!o.env.AI) throw new Error('sin IA');
    const q = await fetch(SEMANAS + '?m=' + Math.floor(ahora / (5 * MIN)));
    const S = q.ok ? await q.json() : null;
    if (!S) throw new Error('sin los números');
    // ⚡ sólo tres cuentas del día: el panel entero del dueño son casi 60 consultas
    const una = (q, ...a) => { try { return Number((o.sql.exec(q, ...a).toArray()[0] || {}).n) || 0; } catch (e) { return 0; } }, hoy = diaET(ahora);
    const u = { visitas: una('SELECT n FROM visitas WHERE dia = ?', hoy), bot: una("SELECT COUNT(*) AS n FROM uso WHERE dia = ? AND por = 'bot'", hoy) };
    const solas = ((o.leer('decidir_solas') || {}).solas || []).filter((y) => y.t && diaET(y.t) === hoy).length;
    const vivos = (() => { try { return new Set(o.sql.exec('SELECT sv FROM vivo WHERE ed > ?', ahora - 45 * MIN).toArray().map((y) => y.sv)).size; } catch (e) { return 0; } })();
    const h = hechos(S, { vivos, visitas: u.visitas || 0, bot: u.bot || 0, solas }, ahora);
    const sal = await o.env.AI.run(MODELO, { messages: mensajes(h), max_tokens: 600, temperature: 0.4, chat_template_kwargs: { enable_thinking: false } });
    const m = sal && sal.choices && sal.choices[0] && sal.choices[0].message;
    r = leer((m ? m.content : sal && (sal.response || sal.result)) || '', h);
    if (!r) throw new Error('la IA contestó algo que no se puede usar');
  } catch (e) { error = String((e && e.message) || e).slice(0, 160); console.warn('[resumen]', error); }
  const x = r ? Object.assign(r, { t: ahora, dia: diaET(ahora), turno: turno(ahora), pedido: ahora }) : Object.assign({}, antes, { turno: turno(ahora) || antes.turno, pedido: ahora, error: { t: ahora, por: error } });
  o.guardar('resumen_ia', x);
  return r ? { ok: true, resumen: x } : { error: 'no_pudo', resumen: x };
}

// ═══ 🎙️ grabar ahora ════════════════════════════════════════════════════════
/** `op`: 'grabar' {sv} · 'parar' {sv} · 'ver' */
export function grabar(o, d, ahora = Date.now()) {
  const sv = String((d && d.sv) || '').toUpperCase();
  if (d.op !== 'ver') {
    if (!/^[A-Z0-9]{2,6}$/.test(sv)) return { error: 'sv' };
    o.guardar('grabar_ya', { sv, t: ahora, parar: d.op === 'parar', por: String(d.por || '') });
  }
  return { ok: true, grabar: estadoGrabar(o, ahora) };
}
/** El grabador habla en IDs de Discord y el Dashboard en siglas */
const siglaDeGuild = (o, k) => { const L = o.leer('guilds') || {}; return Object.keys(L).find((sv) => String(L[sv]) === String(k)) || String(k); };
export function estadoGrabar(o, ahora = Date.now()) {
  const y = o.leer('grabar_ya'), g = o.leer('grabando_ahora');
  return { pedido: y && ahora - y.t < GRABAR_VALE ? { sv: y.sv, t: y.t, parar: !!y.parar } : null, grabando: g && ahora - g.t < 10 * MIN ? g.xs.map(([k, t]) => [siglaDeGuild(o, k), t]) : [], visto: g ? g.t : null };
}
/** Lo que pregunta el grabador cada minuto (con la clave del ciclo). `d.xs`: lo que graba ahora, `[[guild o sigla, desde]]` */
export function paraGrabador(o, d, ahora = Date.now()) {
  if (d && Array.isArray(d.xs)) {
    const xs = d.xs.filter((x) => Array.isArray(x) && /^([A-Z0-9]{2,6}|\d{15,22})$/.test(String(x[0])) && Number(x[1]) > 0).slice(0, 20).map((x) => [String(x[0]), Number(x[1])]);
    const a = o.leer('grabando_ahora');
    if (!a || JSON.stringify(a.xs) !== JSON.stringify(xs) || ahora - a.t > 4 * MIN) o.guardar('grabando_ahora', { t: ahora, xs });
  }
  const y = o.leer('grabar_ya'), aj = o.ajustes();
  const no = aj[NO_GRABA] || [], g = (sv) => (o.guildDe ? o.guildDe(sv) : '');
  return { ok: true, callado: aj[CALLADO] === true, no, no_g: no.map(g).filter(Boolean), ya: y && ahora - y.t < GRABAR_VALE ? { sv: y.sv, g: g(y.sv), t: y.t, parar: !!y.parar } : null };
}

// ═══ 💾 la copia de seguridad ═══════════════════════════════════════════════
export async function copiar(o, ahora = Date.now(), aMano = false) {
  const L = o.leer('copias') || [];
  if (aMano && L[0] && ahora - L[0].t < MIN) return { ok: true, copias: L.map((x) => x.t) };
  try {
    const m = await o.state.storage.getCurrentBookmark();
    if (!m) throw new Error('la base de datos no dio el punto');
    const n = [{ t: ahora, m: String(m), mano: aMano || undefined }].concat(L).filter((x) => ahora - x.t < 30 * DIA).slice(0, 60);
    o.guardar('copias', n);
    return { ok: true, copias: n.map((x) => x.t) };
  } catch (e) { console.warn('[copia]', String((e && e.message) || e).slice(0, 160)); return { error: 'no_pudo' }; }
}

// ═══ lo de cada minuto, y lo que ve el Dashboard ════════════════════════════
export async function vuelta(o, ahora = Date.now()) {
  const p = partes(ahora), h = Number(p.hour), min = Number(p.minute);
  // ⚡ barato en frío: fuera de estas ventanas no lee ni una fila
  if (TURNOS.includes(h) && min < 30) { const r = o.leer('resumen_ia') || {}; if (r.turno !== turno(ahora)) await resumir(o, ahora); }
  if (h === COPIA_H && min < 30) { const L = o.leer('copias') || []; if (!L.some((x) => !x.mano && diaET(x.t) === diaET(ahora))) await copiar(o, ahora); }
}
export function panel(o, ahora = Date.now()) {
  const r = o.leer('resumen_ia'), L = o.leer('copias') || [];
  return { resumen: r ? { hoy: r.hoy, ayer: r.ayer, t: r.t, dia: r.dia, error: r.error ? r.error.t : null } : null, grabar: estadoGrabar(o, ahora), copia: L[0] ? L[0].t : null };
}

// ═══ «Hacer algo ahora»: qué se le pide al ciclo ════════════════════════════
export const PEDIR = { tarjetas: { redibujar_ya: 'true' }, ranking: {}, anuncios: { completo: 'true' } };
