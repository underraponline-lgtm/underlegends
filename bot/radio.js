// 📻 LA RADIO DE LA PÁGINA (27/12/2026): tres canales (Temas, Beats, Rimas) y todos oyen lo mismo en el mismo segundo.
//
// 🔑 NADIE TRANSMITE NADA. Cada canal es una lista con lo que dura cada pista y un punto de partida (`ep`): qué suena ahora sale del
// reloj, `(ahora - ep) módulo lo que dura la lista`. Los audios los sirve R2 directo. Al Worker le cuesta una lectura por minuto y ciudad.
// ⚠️ EL RELOJ DE CADA APARATO MIENTE: la respuesta lleva `x-lg-ahora` (bot/paginas/_worker.js) y la página cuenta desde ahí.
// ⚠️ Quitar una pista o saltarla mueve el punto de partida para que los demás sigan en el mismo segundo de lo que oían (`seguir()`).
// ⚠️ APAGADA DE FÁBRICA. La lista va en KV (`radio`, la sube bot/radio.py) y la carpeta de R2 sale del token: mientras esté apagada no la
// dice nadie. Quien pida que su música salga, sale: `quitar`.
export const ESTADO = 'radio';                     // `{on, ep: {canal: ms}, fuera: [id]}`
export const KV = 'radio';                         // `{v, canciones: [[id, título, de quién, segundos]], beats, rimas}`
export const CANALES = ['canciones', 'beats', 'rimas'];
// el primer punto de partida: cualquiera sirve, mientras sea el mismo para todos
export const EP0 = Date.parse('2026-12-27T05:00:00Z');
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
const sin = (L, fuera) => Object.fromEntries(CANALES.map((c) => [c, L[c].filter((x) => !fuera.includes(x[0]))]));

// ═══ en el objeto: sólo lo que se decide a mano ═══
export function rutaObjeto(o, ruta, d) {
  if (ruta !== '/radio-estado') return null;
  const e = Object.assign({ on: false, ep: {}, fuera: [] }, o.leer(ESTADO) || {});
  // se junta acá, donde los pedidos van de a uno: dos «quitar» a la vez sacan las dos
  if (d.pon && typeof d.pon === 'object') {
    const { ep, quita, vuelve, ...resto } = d.pon;
    Object.assign(e, resto, { ep: Object.assign({}, e.ep, ep), fuera: (e.fuera || []).filter((x) => x !== vuelve && x !== quita).concat(quita ? [quita] : []) });
    o.guardar(ESTADO, e);
  }
  return { ok: true, on: !!e.on, ep: e.ep || {}, fuera: e.fuera || [] };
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

/** `GET /radio` (público) · `POST /radio/mando {accion, canal, id}`: el dueño, o el ciclo con su clave. `H`: `{dueno, base}` */
export async function ruta(req, env, esCiclo, sesionDe, H = {}) {
  const p = new URL(req.url).pathname;
  if (!env.AVISOS || !env.KV) return json({ error: 'sin objeto' }, 503);
  if (p === '/radio') {
    if (req.method !== 'GET') return json({ error: 'método' }, 405);
    const e = await estado(env);
    if (e.error) return json(e, 502);
    if (!e.on) return json({ ok: true, on: 0 }, 200, 'public, max-age=60');
    const L = sin(limpia(JSON.parse((await env.KV.get(KV, { cacheTtl: 60 })) || 'null')), e.fuera);
    return json({ ok: true, on: 1, base: H.base + '/' + await carpeta(env.DISCORD_TOKEN), canales: CANALES.filter((c) => L[c].length)
      .map((c) => ({ c, ep: Number(e.ep[c]) || EP0, l: L[c] })) }, 200, 'public, max-age=60');
  }
  if (p !== '/radio/mando') return json({ error: 'ruta' }, 404);
  if (req.method !== 'POST') return json({ error: 'método' }, 405);
  if (!esCiclo) {
    const quien = await sesionDe(env, req);
    if (!quien) return json({ error: 'entrar' }, 401);
    if (quien !== H.dueno) return json({ error: 'no' }, 403);
  }
  const d = (await req.json().catch(() => null)) || {}, ahora = Date.now(), a = String(d.accion || 'estado');
  let e = await estado(env);
  if (e.error) return json(e, 502);
  const T = limpia(JSON.parse((await env.KV.get(KV)) || 'null')), L = sin(T, e.fuera), ep = (c) => Number(e.ep[c]) || EP0;
  let pon = null;
  if (a === 'prender' || a === 'apagar') pon = { on: a === 'prender' };
  else if (a === 'pasar') {
    const s = CANALES.includes(d.canal) ? suena(L[d.canal], ep(d.canal), ahora) : null;
    if (!s) return json({ error: 'canal' }, 400);
    pon = { ep: { [d.canal]: epPara(L[d.canal], (s.n + 1) % L[d.canal].length, 0, ahora) } };
  } else if (a === 'quitar' || a === 'volver') {
    const id = String(d.id || '');
    if (!CANALES.some((c) => T[c].some((x) => x[0] === id))) return json({ error: 'no_esta' }, 404);
    const fuera = a === 'quitar' ? [...new Set([...e.fuera, id])] : e.fuera.filter((x) => x !== id), N = sin(T, fuera);
    pon = { [a === 'quitar' ? 'quita' : 'vuelve']: id, ep: Object.fromEntries(CANALES.filter((c) => T[c].some((x) => x[0] === id)).map((c) => [c, seguir(L[c], N[c], ep(c), ahora)])) };
  } else if (a === 'lista') {
    // bot/radio.py ya escribió la lista nueva en KV y manda la vieja: lo que suena no se corta
    const V = sin(limpia(d.vieja), e.fuera);
    pon = { ep: Object.fromEntries(CANALES.map((c) => [c, seguir(V[c], limpia(d.nueva)[c].filter((x) => !e.fuera.includes(x[0])), ep(c), ahora)])) };
  } else if (a !== 'estado') return json({ error: 'faltan datos' }, 400);
  if (pon) e = await estado(env, { pon });
  if (e.error) return json(e, 502);
  const M = sin(T, e.fuera);
  return json({ ok: true, on: e.on ? 1 : 0, base: H.base + '/' + await carpeta(env.DISCORD_TOKEN), canales: CANALES.map((c) => ({ c, ep: ep(c), l: M[c], ahora: suena(M[c], ep(c), ahora) })),
    fuera: CANALES.flatMap((c) => T[c].filter((x) => e.fuera.includes(x[0])).map((x) => [x[0], x[1], x[2], c])) });
}
