// 📡 AL DÍA (30/12/2026). Dlx: «asegúrate que los cambios que se hagan en el Dashboard sean en vivo en toda la página».
//
// Cada dato de la página tiene su copia (de 20 segundos a 5 minutos, o hasta recargar), y así tiene que ser: es lo que la hace barata.
// Lo que faltaba era que alguien avisara «esto cambió». Ese aviso es un archivo chico en R2, `web/al_dia.json`: `{q: {tema: ms}}`, con
// la hora del último cambio de cada tema. Lo escribe el Worker cuando el Dashboard guarda algo (`tras()`), y la página lo mira cada
// 45 segundos mientras está a la vista (`web/src/al_dia.js`): si un tema cambió, vuelve a pedir SÓLO lo de ese tema.
//
// 🔑 POR QUÉ R2 Y NO UNA RUTA: mirarlo no pasa por el Worker ni por el objeto, así que no gasta los 100.000 pedidos del día ni una fila
// (R2 da 10 millones de lecturas al mes gratis). Y si el objeto se queda sin cupo, el aviso sigue llegando.
// ⚠️ NO LLEVA NADA DE LO QUE CAMBIÓ, sólo el tema y la hora: es público.
// ⚠️ Lo que aplica el ciclo (corregir una llave, contestar una decisión, un multiplicador) no va acá: la página no lo ve hasta que el
// ciclo rehace los datos, y eso ya lo mira `refrescarDatos()` por su sello.
export const CLAVE = 'web/al_dia.json';
const no = (d, campo, ...ver) => d && d[campo] && !ver.includes(d[campo]);
// ruta → tema, o una cuenta con el cuerpo cuando la misma ruta también se usa para mirar
const TEMA = {
  '/avisos/dueno/ajuste': 'ajustes', '/avisos/dueno/rol': 'ajustes', '/avisos/dueno/permisos': 'ajustes',
  '/avisos/dueno/probadores': (d) => (no(d, 'op', 'ver') ? 'ajustes' : ''),
  '/avisos/dueno/sorteo': (d) => (no(d, 'accion', 'ver') ? 'sorteo' : ''),
  '/avisos/dueno/fondo': 'fondos', '/avisos/dueno/vs-fondo': 'fondos', '/avisos/dueno/foto-carta': 'fondos', '/avisos/dueno-pedido': 'fondos',
  '/avisos/dueno/crew': 'crews', '/avisos/dueno/video': 'videos', '/avisos/dueno/sin-grabar': 'videos',
  '/avisos/dueno-socios': (d) => (no(d, 'accion') ? 'socios' : ''), '/avisos/socio-pagina': 'socios', '/avisos/socio-ajustes': 'socios',
  '/avisos/dueno/a-mano': (d) => (no(d, 'op', 'ver', 'buscar') || no(d, 'accion', 'ver', 'buscar') ? 'pases' : ''),
  '/avisos/dueno/directo': (d) => (no(d, 'op', 'ver') ? 'directo' : ''),
  '/voto/dueno': (d) => (no(d, 'op', 'resultado', 'lista') && (d.guardar === true || !['a_mano', 'pegar'].includes(d.op)) ? 'voto' : ''),
  '/radio/mando': 'radio',
};
/** El tema que cambió con ese pedido, o '' */
export const temaDe = (ruta, d) => { const t = TEMA[ruta]; return typeof t === 'function' ? t(d) || '' : t || ''; };

/** Lo de antes con ese tema al día. Pura */
export function conTema(antes, tema, ahora = Date.now()) {
  const q = {};
  for (const [k, v] of Object.entries((antes && antes.q) || {})) if (/^[a-z]{2,12}$/.test(k) && Number(v) > 0) q[k] = Number(v);
  if (tema) q[tema] = ahora;
  const a = antes && antes.a;
  return a && a.dia ? { q, a } : { q };
}
/** 🧯 Cuánto hay que ahorrar hoy, para que la página lo sepa (`/avisos/ahorro-ciclo`, bot/ahorro.py). Sólo escribe si cambió */
export async function marcarAhorro(env, dia, n) {
  try {
    const o = await env.CARTAS.get(CLAVE), x = o ? await o.json().catch(() => null) : null;
    const a = (x && x.a) || {}, antes = a.dia === dia ? Number(a.n) || 0 : 0;
    if (antes === n) return false;
    const d = conTema(x, '');
    if (n) d.a = { dia, n }; else delete d.a;
    await env.CARTAS.put(CLAVE, JSON.stringify(d), { httpMetadata: { contentType: 'application/json', cacheControl: 'no-store' } });
    return true;
  } catch (e) { return false; }
}
/** Deja anotado que `tema` cambió. R2 acepta una escritura por segundo del mismo archivo: si dos chocan, prueba otra vez */
export async function marcar(env, tema, ahora = Date.now()) {
  for (let i = 0; i < 3 && env.CARTAS; i += 1) {
    try {
      const o = await env.CARTAS.get(CLAVE);                                          // eslint-disable-line no-await-in-loop
      const x = o ? await o.json().catch(() => null) : null;                          // eslint-disable-line no-await-in-loop
      await env.CARTAS.put(CLAVE, JSON.stringify(conTema(x, tema, ahora)), { httpMetadata: { contentType: 'application/json', cacheControl: 'no-store' } }); // eslint-disable-line no-await-in-loop
      return true;
    } catch (e) { await new Promise((r) => setTimeout(r, 1100)); }                    // eslint-disable-line no-await-in-loop
  }
  return false;
}
/** Envuelve un pedido: contesta lo mismo que `hace(req)` y, si salió bien y cambió algo de la página, lo anota después de contestar */
export async function tras(req, env, ctx, ruta, hace) {
  if (req.method !== 'POST' || !Object.hasOwn(TEMA, ruta)) return hace(req);
  // el cuerpo se copia antes: quien contesta lo lee. Uno grande (una imagen) es siempre algo que se guarda, y no hace falta leerlo
  const grande = Number(req.headers.get('content-length')) > 20000, copia = grande ? null : req.clone();
  const r = await hace(req);
  if (r && r.ok) {
    const f = (async () => {
      let d = { op: 'x', accion: 'x' };
      if (copia) { try { d = await copia.json(); } catch (e) { d = null; } }
      const t = temaDe(ruta, d);
      if (t) await marcar(env, t);
    })().catch(() => {});
    if (ctx && ctx.waitUntil) ctx.waitUntil(f); else await f;
  }
  return r;
}
