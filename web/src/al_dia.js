// 📡 AL DÍA (30/12/2026). Dlx: «asegúrate que los cambios que se hagan en el Dashboard sean en vivo en toda la página».
// Cuando el Dashboard guarda algo, el Worker deja la hora del cambio, por tema, en un archivo chico de R2 (bot/al_dia.js). Acá se mira cada
// 45 segundos con la página a la vista, y al volver a ella: si un tema cambió, sale `lg:cambio` y cada dato de ese tema se vuelve a pedir.
// No pasa por el Worker, así que no gasta el cupo del día.
//
//   alCambiar(['crews', 'ajustes'], () => pedirCrews(true))     // en el archivo que tiene la copia
//
// Los temas: ajustes · sorteo · fondos · crews · videos · socios · pases · directo · voto · radio
const W = typeof window !== 'undefined' ? window : {};
const CADA = 45000, URL_ALDIA = 'https://pub-70d5821d06a8432c9cffd0c102195000.r2.dev/web/al_dia.json';
/** El aviso de arriba mientras la página anda con la copia de emergencia, o null. `hasta` cambia cada día: cerrarlo hoy no calla el próximo */
export const deCopia = () => (W.__lgCopia ? { hasta: new Date(Date.now() + 864e5).toISOString().slice(0, 10),
  texto: 'Copia de hace un rato: puedes mirar todo. Votar, cobrar y entrar con tu cuenta vuelve en unas horas.' } : null);
/** 🧯 Cuánto hay que ahorrar hoy (0, 1 o 2): lo mide el ciclo contra el tope del día y viaja en este mismo archivo (bot/ahorro.py) */
export const ahorro = () => { const a = W.__ahorro; return a && a.dia === new Date().toISOString().slice(0, 10) ? Number(a.n) || 0 : 0; };
let visto = null, t = 0, reloj = 0, puesto = false;

/** Mira si cambió algo. `propio`: lo acaba de guardar este mismo aparato, así que no se reparte la espera */
export async function mirarAlDia(propio) {
  if (typeof document === 'undefined' || (document.hidden && !propio)) return;
  t = Date.now();
  let q = null;
  try {
    const r = await fetch(W.__alDia || URL_ALDIA, { cache: 'no-store' }), d = r.ok ? await r.json() : null;
    q = d ? d.q : r.status === 404 ? {} : null;
    if (d) W.__ahorro = d.a || null;
  } catch (e) { q = null; }
  if (!q || typeof q !== 'object') return;
  const cambio = {};
  // recién abierta no hay con qué comparar: lo cambiado hace menos de 5 minutos puede haber llegado de una copia vieja
  for (const k of Object.keys(q)) if (visto ? Number(q[k]) > (visto[k] || 0) : Date.now() - Number(q[k]) < 300000) cambio[k] = Number(q[k]);
  visto = Object.assign({}, visto, q);
  if (!Object.keys(cambio).length) return;
  // las demás páginas abiertas no preguntan todas en el mismo instante
  setTimeout(() => { try { W.dispatchEvent(new CustomEvent('lg:cambio', { detail: cambio })); } catch (e) { /* sin aviso */ } }, propio ? 0 : Math.random() * 4000);
}
/** Corre `f` cuando cambia alguno de esos temas. Devuelve cómo dejar de oír */
export function alCambiar(temas, f) {
  if (!W.addEventListener) return () => {};
  const g = (e) => { if (temas.some((x) => e.detail && e.detail[x])) { try { f(e.detail); } catch (x) { /* uno roto no corta a los demás */ } } };
  W.addEventListener('lg:cambio', g);
  return () => W.removeEventListener('lg:cambio', g);
}
/** El Dashboard guardó algo: se mira enseguida (y otra vez, por si el aviso tardó en quedar escrito) */
export const guardeAlgo = () => { setTimeout(() => mirarAlDia(true), 900); setTimeout(() => mirarAlDia(true), 4000); };
/** Una vez por página */
export function vigilarAlDia() {
  if (puesto || typeof document === 'undefined' || navigator.webdriver && !W.__alDia) return;
  puesto = true;
  const vuelta = () => { clearInterval(reloj); reloj = setInterval(() => mirarAlDia(), CADA); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - t > 10000) { mirarAlDia(); vuelta(); } });
  // la primera, cuando la página ya abrió: no compite con lo que hace falta para pintar
  setTimeout(() => mirarAlDia(), 6000);
  vuelta();
  alCambiar(['ajustes'], () => { for (const f of ['pedirVivo', 'refrescarDatos']) if (typeof W[f] === 'function') W[f](true); });
}
