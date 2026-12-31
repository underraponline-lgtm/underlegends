// 📻 LA RADIO DE LA PÁGINA (27/12/2026): tres canales (Temas, Beats, Rimas) y todos oyen lo mismo en el mismo segundo.
//
// 🔑 NADIE TRANSMITE NADA. Cada canal es una lista con lo que dura cada pista y un punto de partida (`ep`): qué suena ahora sale del
// reloj, `(ahora - ep) módulo lo que dura la lista`. Los audios los sirve R2 directo. Al Worker le cuesta una lectura por minuto y ciudad.
// ⚠️ EL RELOJ DE CADA APARATO MIENTE: la respuesta lleva `x-lg-ahora` (bot/paginas/_worker.js) y la página cuenta desde ahí.
// ⚠️ Quitar una pista o saltarla mueve el punto de partida para que los demás sigan en el mismo segundo de lo que oían (`seguir()`).
// 🏆 EN «RIMAS» TAMBIÉN SUENA LA MEJOR BATALLA DE CADA EVENTO, entera (31/12/2026): se elige y se guarda en bot/grabados.js.
// ⚠️ APAGADA DE FÁBRICA. La lista va en KV (`radio`, la sube bot/radio.py) y la carpeta de R2 sale del token: mientras esté apagada no la
// dice nadie. Quien pida que su música salga, sale: `quitar`.
export const ESTADO = 'radio';                     // `{on, ep: {canal: ms}, fuera: [id]}`
export const KV = 'radio';                         // `{v, canciones: [[id, título, de quién, segundos]], beats, rimas}`
import { BATALLAS, RUTA_AUDIO, sellar } from './grabados.js';
export const CANALES = ['canciones', 'beats', 'rimas'];
// el primer punto de partida: cualquiera sirve, mientras sea el mismo para todos
export const EP0 = Date.parse('2026-12-27T05:00:00Z');
/** 🏆 Los segundos de silencio antes de cada batalla: la página presenta la batalla ahí (`AIRE` de web/src/nueva/radio.jsx) */
export const AIRE = 4;
/** Cuánto antes de que suene se da el enlace de una batalla */
const PRONTO = 1500;
const mod = (a, b) => ((a % b) + b) % b;

/** Qué suena en `lista` a esa hora: `{n, id, va}` (en qué segundo va), o `null` si no hay nada */
export function suena(lista, ep, ahora) {
  const total = lista.reduce((s, x) => s + x[3], 0);
  if (!(total > 0)) return null;
  let p = mod((ahora - ep) / 1000, total);
  for (let n = 0; n < lista.length; n += 1) { if (p < lista[n][3]) return { n, id: lista[n][0], va: p }; p -= lista[n][3]; }
  return { n: 0, id: lista[0][0], va: 0 };
}

/** El `ep` con el que en `lista` suena la pista `n` en el segundo `va`, a esa hora */
export const epPara = (lista, n, va, ahora) => Math.round(ahora - (lista.slice(0, n).reduce((s, x) => s + x[3], 0) + va) * 1000);

/** Cambió la lista: el `ep` con el que sigue sonando lo mismo. Si lo que sonaba ya no está, arranca lo que venía después */
export function seguir(vieja, nueva, ep, ahora) {
  const s = suena(vieja, ep, ahora);
  if (!s || !nueva.length) return ep;
  for (let i = 0; i < vieja.length; i += 1) {
    const n = nueva.findIndex((x) => x[0] === vieja[(s.n + i) % vieja.length][0]);
    if (n >= 0) return epPara(nueva, n, i ? 0 : s.va, ahora);
  }
  return ep;
}

const pista = (x) => Array.isArray(x) && /^[A-Za-z0-9_-]{4,40}$/.test(String(x[0])) && Number(x[3]) > 0;
/** La lista de KV limpia: `{canal: [[id, título, de quién, segundos]]}` */
export const limpia = (v) => Object.fromEntries(CANALES.map((c) => [c, (Array.isArray(v && v[c]) ? v[c] : []).filter(pista).map((x) => [String(x[0]), String(x[1] || ''), String(x[2] || ''), Number(x[3])])]));
/** 🔀 Que la misma persona no suene más de `n` veces seguidas mientras se pueda: va siempre quien más pistas tiene sin sonar (`mezclar()` de radio.py) */
export function mezcla(L, n = 1) {
  const por = new Map(), out = [];
  L.forEach((x) => { const k = x[2].toLowerCase(); if (!por.has(k)) por.set(k, []); por.get(k).push(x); });
  let antes = '';
  while (por.size) {
    let q = null;
    por.forEach((v, k) => { if ((k !== antes || por.size === 1) && (q === null || v.length > por.get(q).length || (v.length === por.get(q).length && k > q))) q = k; });
    out.push(...por.get(q).splice(0, n));
    if (!por.get(q).length) por.delete(q);
    antes = q;
  }
  return out;
}
/** 🏆 Las batallas enteras, repartidas parejo entre las rimas cortas (31/12/2026, Dlx: «la mejor por evento»): con tres rimas o más en el
 *  medio. `B`: `[{i, t, q, s, l, a}]` de `radioBatallas()` (bot/grabados.js); la quinta casilla 'g' dice que el audio va sellado, no en la carpeta */
export function reparte(L, B) {
  const n = Math.min(B.length, L.length ? Math.floor(L.length / 3) : B.length), out = [];
  if (!n) return L;
  const p = L.length / n;
  for (let i = 0; i < n; i += 1) out.push([B[i].i, B[i].t, B[i].q, B[i].s + AIRE, 'g', B[i].l], ...L.slice(Math.round(i * p), Math.round((i + 1) * p)));
  return out;
}
/** 🎚️ Lo que suena de verdad en cada canal: la lista de KV más lo que se decidió en el Dashboard (sumadas, cambiadas de canal, quitadas y cuántas
 *  seguidas de la misma persona). Una que cambió de canal lleva en `x[4]` la carpeta donde está su audio: el archivo no se mueve */
export function listas(T, e) {
  const mueve = e.mueve || {}, fuera = e.fuera || [], suma = e.suma || [], n = Math.min(3, Math.max(1, Number(e.seguidas) || 1)), out = Object.fromEntries(CANALES.map((c) => [c, []]));
  CANALES.forEach((c) => T[c].concat(suma.filter((x) => x[4] === c).map((x) => x.slice(0, 4))).forEach((x) => {
    if (fuera.includes(x[0])) return;
    const va = CANALES.includes(mueve[x[0]]) ? mueve[x[0]] : c;
    out[va].push(va === c ? x : x.concat([c]));
  }));
  const tocada = (c) => n > 1 || out[c].length !== T[c].filter((x) => !fuera.includes(x[0])).length || out[c].some((x) => x[4]) || suma.some((x) => x[4] === c);
  const B = (e.batallas || []).filter((b) => !fuera.includes(b.i));
  return Object.fromEntries(CANALES.map((c) => [c, c === 'rimas' ? reparte(out[c], B) : tocada(c) ? mezcla(out[c], n) : out[c]]));
}

// ═══ en el objeto: sólo lo que se decide a mano ═══
export function rutaObjeto(o, ruta, d) {
  if (ruta !== '/radio-estado') return null;
  const e = Object.assign({ on: false, ep: {}, fuera: [] }, o.leer(ESTADO) || {}), g = o.leer(BATALLAS), nuevas = Array.isArray(g) ? g : [];
  // se junta acá, donde los pedidos van de a uno: dos «quitar» a la vez sacan las dos
  if (d.pon && typeof d.pon === 'object') {
    const { ep, quita, vuelve, mueve, suma, duda, encola, desencola, rb, ...resto } = d.pon;
    if (rb) e.rb = nuevas;
    if (mueve) { e.mueve = Object.assign({}, e.mueve, mueve); Object.keys(e.mueve).forEach((k) => { if (!e.mueve[k]) delete e.mueve[k]; }); }
    if (suma) e.suma = (e.suma || []).filter((x) => x[0] !== suma[0]).concat([suma]).slice(-200);
    if (duda) e.duda = Object.assign({}, e.duda, duda);
    if (encola) e.cola = (e.cola || []).filter((x) => x.u !== encola.u).concat([encola]).slice(-40);
    if (desencola) e.cola = (e.cola || []).filter((x) => x.i !== desencola);
    Object.assign(e, resto, { ep: Object.assign({}, e.ep, ep), fuera: (e.fuera || []).filter((x) => x !== vuelve && x !== quita).concat(quita ? [quita] : []) });
    o.guardar(ESTADO, e);
  }
  return { ok: true, on: !!e.on, ep: e.ep || {}, fuera: e.fuera || [], mueve: e.mueve || {}, suma: e.suma || [], duda: e.duda || {}, cola: e.cola || [], seguidas: e.seguidas || 1, lista: e.lista !== false, separa: e.separa !== false,
    // 🏆 las que suenan (`rb`) y las que ya cambiaron por un evento nuevo o porque alguien pidió que no salgan sus batallas
    batallas: e.rb || [], ...(JSON.stringify(e.rb || []) !== JSON.stringify(nuevas) ? { nuevas } : {}) };
}

// ═══ ⚡ en el Worker ═══
const json = (x, s = 200, cache = 'no-store') => new Response(JSON.stringify(x), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': cache } });
const estado = (env, d) => env.AVISOS.get(env.AVISOS.idFromName('liga')).fetch('https://avisos/radio-estado', { method: 'POST',
  headers: { 'content-type': 'application/json' }, body: JSON.stringify(d || {}) }).then((r) => r.json()).catch(() => ({ error: 'red' }));
/** Dónde están los audios. Sale del token, igual que en el programa que los sube: nadie la adivina */
export async function carpeta(token) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('lg-radio:t1:' + token));
  return 'radio/t1-' + [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 32) + '/';
}

/** 🏆 El enlace de la batalla que suena y de las que vienen en un rato: sellado, vence en una hora, y sólo ésas. Si alguien pide que no
 *  salgan sus batallas, deja de haber enlace en el próximo pedido */
async function conSello(L, e, env) {
  const s = suena(L, Number(e.ep.rimas) || EP0, Date.now()), out = L.slice();
  if (!s || !env.DISCORD_TOKEN) return out;
  for (let j = 0, t = -s.va; j < L.length && t < PRONTO; j += 1) {
    const k = (s.n + j) % L.length, x = L[k], b = x[4] === 'g' ? (e.batallas || []).find((y) => y.i === x[0]) : null;
    if (b) out[k] = x.concat([RUTA_AUDIO + await sellar({ b: b.a.b, k: b.a.k, s: b.a.s, ct: /\.ogg$/.test(b.a.k) ? 'audio/ogg' : 'audio/mp4' }, env.DISCORD_TOKEN, Date.now(), 60)]);
    t += x[3];
  }
  return out;
}

/** `GET /radio` (público) · `POST /radio/mando {accion, canal, id}`: el dueño, o el ciclo con su clave. `H`: `{dueno, base}` */
export async function ruta(req, env, esCiclo, sesionDe, H = {}) {
  const p = new URL(req.url).pathname;
  if (!env.AVISOS || !env.KV) return json({ error: 'sin objeto' }, 503);
  if (p === '/radio') {
    if (req.method !== 'GET') return json({ error: 'método' }, 405);
    let e = await estado(env);
    if (e.error) return json(e, 502);
    if (!e.on) return json({ ok: true, on: 0 }, 200, 'public, max-age=60');
    const T = limpia(JSON.parse((await env.KV.get(KV, { cacheTtl: 60 })) || 'null'));
    let L = listas(T, e);
    if (e.nuevas) {
      // cambiaron las batallas: el primero que pregunta las pone, y lo que sonaba sigue en el mismo segundo
      const N = listas(T, { ...e, batallas: e.nuevas }), z = await estado(env, { pon: { rb: 1, ep: { rimas: seguir(L.rimas, N.rimas, Number(e.ep.rimas) || EP0, Date.now()) } } });
      if (!z.error) { e = z; L = listas(T, e); }
    }
    L.rimas = await conSello(L.rimas, e, env);
    return json({ ok: true, on: 1, base: H.base + '/' + await carpeta(env.DISCORD_TOKEN), canales: CANALES.filter((c) => L[c].length)
      .map((c) => ({ c, ep: Number(e.ep[c]) || EP0, l: L[c] })) }, 200, 'public, max-age=60');
  }
  if (p !== '/radio/mando' && p !== '/radio/subir') return json({ error: 'ruta' }, 404);
  if (req.method !== 'POST') return json({ error: 'método' }, 405);
  if (!esCiclo) {
    const quien = await sesionDe(env, req);
    if (!quien) return json({ error: 'entrar' }, 401);
    if (quien !== H.dueno) return json({ error: 'no' }, 403);
  }
  if (p === '/radio/subir') return subirAudio(req, env);
  const d = (await req.json().catch(() => null)) || {}, ahora = Date.now(), a = String(d.accion || 'estado');
  let e = await estado(env);
  if (e.error) return json(e, 502);
  const T = limpia(JSON.parse((await env.KV.get(KV)) || 'null')), L = listas(T, e), ep = (c) => Number(e.ep[c]) || EP0;
  // cambió algo: cada canal sigue en el mismo segundo de lo que oían
  const sigue = (N) => Object.fromEntries(CANALES.filter((c) => JSON.stringify(L[c]) !== JSON.stringify(N[c])).map((c) => [c, seguir(L[c], N[c], ep(c), ahora)]));
  const batalla = (id) => (e.batallas || []).some((b) => b.i === id);
  const esta = (id) => CANALES.some((c) => T[c].some((x) => x[0] === id)) || e.suma.some((x) => x[0] === id) || batalla(id), corto = (x, n) => String(x || '').replace(/[<>\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
  let pon = null;
  if (a === 'prender' || a === 'apagar') pon = { on: a === 'prender' };
  else if (a === 'pasar') {
    const s = CANALES.includes(d.canal) ? suena(L[d.canal], ep(d.canal), ahora) : null;
    if (!s) return json({ error: 'canal' }, 400);
    pon = { ep: { [d.canal]: epPara(L[d.canal], (s.n + 1) % L[d.canal].length, 0, ahora) } };
  } else if (a === 'quitar' || a === 'volver') {
    const id = String(d.id || '');
    if (!esta(id)) return json({ error: 'no_esta' }, 404);
    const fuera = a === 'quitar' ? [...new Set([...e.fuera, id])] : e.fuera.filter((x) => x !== id);
    pon = { [a === 'quitar' ? 'quita' : 'vuelve']: id, ep: sigue(listas(T, { ...e, fuera })) };
  } else if (a === 'mover' || a === 'duda') {
    // `duda`: ULAYA no encontró letra y preguntó. `va`: un canal, 'no' (se quita) o '' (deshacer)
    const id = String(d.id || ''), va = String(d.va || '');
    if (!esta(id)) return json({ error: 'no_esta' }, 404);
    if (batalla(id)) return json({ error: 'canal' }, 400);
    if (!(CANALES.includes(va) || (a === 'duda' && ['no', '', '?'].includes(va)))) return json({ error: 'canal' }, 400);
    if (a === 'duda' && va === '?') pon = { duda: { [id]: '' } };
    else {
      const suyo = CANALES.find((c) => T[c].some((x) => x[0] === id)) || (e.suma.find((x) => x[0] === id) || [])[4], m = CANALES.includes(va) && va !== suyo ? va : '', no = va === 'no';
      pon = { mueve: { [id]: m }, [no ? 'quita' : 'vuelve']: id, ...(a === 'duda' ? { duda: { [id]: va } } : {}),
        ep: sigue(listas(T, { ...e, mueve: { ...e.mueve, [id]: m }, fuera: no ? [...new Set([...e.fuera, id])] : e.fuera.filter((x) => x !== id) })) };
    }
  } else if (a === 'seguidas') {
    if (![1, 2, 3].includes(d.n)) return json({ error: 'faltan datos' }, 400);
    pon = { seguidas: d.n, ep: sigue(listas(T, { ...e, seguidas: d.n })) };
  } else if (a === 'solas') {
    // lo que el programa de la computadora hace sin preguntar cuando se corre: traer la música de la Lista y separar lo que no tiene letra
    if (!['lista', 'separa'].includes(d.k) || typeof d.va !== 'boolean') return json({ error: 'faltan datos' }, 400);
    pon = { [d.k]: d.va };
  } else if (a === 'sumar') {
    // el audio ya está arriba (`/radio/subir`, o el programa de la computadora): se comprueba antes de que lo oiga nadie
    const c = d.canal, id = String(d.id || ''), x = [id, corto(d.t, 80), corto(d.q, 60), Math.round(Number(d.s) * 100) / 100, c];
    if (!CANALES.includes(c) || !pista(x) || !x[1] || !x[2] || x[3] > 1200) return json({ error: 'faltan datos' }, 400);
    if (!(await env.CARTAS.head(await carpeta(env.DISCORD_TOKEN) + c + '/' + id + '.mp3'))) return json({ error: 'no_esta' }, 404);
    pon = { suma: x, ...(d.duda ? { duda: { [id]: '' } } : {}), ...(d.cola ? { desencola: String(d.cola) } : {}), ep: sigue(listas(T, { ...e, suma: e.suma.filter((y) => y[0] !== id).concat([x]) })) };
  } else if (a === 'encolar') {
    // un enlace: la baja y la sube el programa de la computadora (nadie baja música desde el Worker)
    const u = String(d.u || ''), t = corto(d.t, 80), q = corto(d.q, 60);
    if (!/^https:\/\/[^\s<>"]{4,280}$/.test(u) || !t || !q || (d.canal && !CANALES.includes(d.canal))) return json({ error: 'faltan datos' }, 400);
    pon = { encola: { i: 'c' + ahora.toString(36), u, t, q, c: d.canal || '', p: corto(d.p, 40) || undefined } };
  } else if (a === 'desencolar') { pon = { desencola: String(d.id || '') };
  } else if (a === 'lista') {
    // bot/radio.py ya escribió la lista nueva en KV y manda la vieja: lo que suena no se corta
    const V = listas(limpia(d.vieja), e), N = listas(limpia(d.nueva), e);
    pon = { ep: Object.fromEntries(CANALES.map((c) => [c, seguir(V[c], N[c], ep(c), ahora)])) };
  } else if (a !== 'estado') return json({ error: 'faltan datos' }, 400);
  if (pon) e = await estado(env, { pon });
  if (e.error) return json(e, 502);
  const M = listas(T, e), todas = CANALES.flatMap((c) => T[c].map((x) => [x[0], x[1], x[2], c])).concat(e.suma.map((x) => [x[0], x[1], x[2], x[4]]), (e.batallas || []).map((b) => [b.i, b.t, b.q, 'rimas']));
  return json({ ok: true, on: e.on ? 1 : 0, base: H.base + '/' + await carpeta(env.DISCORD_TOKEN), canales: CANALES.map((c) => ({ c, ep: ep(c), l: M[c], ahora: suena(M[c], ep(c), ahora) })),
    seguidas: e.seguidas, lista: e.lista, separa: e.separa, cola: e.cola, duda: todas.filter((x) => e.duda[x[0]] !== undefined).map((x) => [x[0], x[1], x[2], e.duda[x[0]]]),
    fuera: todas.filter((x) => e.fuera.includes(x[0])).map((x) => [x[0], x[1], x[2], CANALES.includes(e.mueve[x[0]]) ? e.mueve[x[0]] : x[3]]) });
}

export const TOPE_MB = 25;
/** 📤 Un audio que sube el dueño desde el Dashboard: pasa derecho a R2, sin leerlo. Todavía no suena: falta `sumar` */
async function subirAudio(req, env) {
  const c = new URL(req.url).searchParams.get('canal'), ct = String(req.headers.get('content-type') || '').split(';')[0], n = Number(req.headers.get('content-length'));
  if (!CANALES.includes(c) || !/^audio\/(mpeg|mp3|wav|x-wav|wave|mp4|x-m4a|m4a|aac)$/.test(ct)) return json({ error: 'formato' }, 400);
  if (!(n > 20000) || n > TOPE_MB * 1048576) return json({ error: 'peso' }, 413);
  const id = 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  await env.CARTAS.put(await carpeta(env.DISCORD_TOKEN) + c + '/' + id + '.mp3', req.body, { httpMetadata: { contentType: /m4a|mp4|aac/.test(ct) ? 'audio/mp4' : /wav/.test(ct) ? 'audio/wav' : 'audio/mpeg' } });
  return json({ ok: true, id });
}
