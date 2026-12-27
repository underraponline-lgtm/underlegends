// 👀 QUÉ SE VE DE VERDAD (25/12/2026, Dlx: «quiénes realmente miran los buscados y cazan a sus presas. Y lo mismo con lo que son
// misiones y tareas»). Un bloque con `{...ver('buscados')}` anota `ver:buscados` cuando la mitad del bloque —o media pantalla, si
// es más alto que ella— estuvo un segundo a la vista sin nada adelante, y `toca:buscados` con el primer toque adentro. Cada uno,
// una vez por visita (y por día, si la pestaña queda abierta). Lo lee `embudo()` de bot/pasos.js; lo dice /privacidad.
// 💸 No sale ningún pedido por esto: va en la tanda de los toques (`anotarPaso()` de toques.js), y con sus mismas reglas.
const UN_RATO = 1000;
const ya = new Set();
const esperas = new Map();
let anotar = () => {};
/** Quién lo anota (toques.js) */
export const alVer = (f) => { anotar = f; };

function una(paso) {
  const k = new Date().toDateString() + paso;
  if (ya.has(k)) return;
  ya.add(k);
  anotar(paso);
}

/** ¿Lo que está en el medio de su parte visible es el bloque? No, si lo tapa la carga, una ventana o el tutorial */
function delante(el) {
  if (document.visibilityState !== 'visible') return false;
  const b = el.getBoundingClientRect();
  const x = (Math.max(0, b.left) + Math.min(window.innerWidth, b.right)) / 2, y = (Math.max(0, b.top) + Math.min(window.innerHeight, b.bottom)) / 2;
  const p = el.getRootNode().elementFromPoint(x, y);
  return !!p && el.contains(p);
}
function esperar(el, antes) {
  esperas.set(el, setTimeout(() => {
    esperas.delete(el);
    if (!el.isConnected) return;
    const ahora = delante(el);
    if (!antes || !ahora) { esperar(el, ahora); return; }
    io.unobserve(el);
    una('ver:' + el.dataset.ver);
  }, UN_RATO));
}
const area = (r) => r.width * r.height;
// (de a 5 %: un bloque de varias pantallas de alto nunca llega a la mitad de sí mismo, y hay que enterarse antes)
const io = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver((es) => {
  for (const e of es) {
    const el = e.target;
    const bien = e.isIntersecting && (e.intersectionRatio >= 0.5 || area(e.intersectionRect) >= 0.5 * window.innerWidth * window.innerHeight);
    if (!bien) { clearTimeout(esperas.get(el)); esperas.delete(el); } else if (!esperas.has(el)) esperar(el, delante(el));
  }
}, { threshold: Array.from({ length: 21 }, (_x, i) => i / 20) });

const REFS = {};
const mirar = (el) => { if (el && io) io.observe(el); };
/** Lo que se le pone al bloque: `<section {...ver('tareas')}>` (en un `Sec`, `ver="tareas"`) */
export const ver = (que) => REFS[que] || (REFS[que] = { 'data-ver': que, ref: mirar });
/** Un toque en `t`: si fue adentro de uno de esos bloques, lo anota */
export function tocado(t) {
  const b = t.closest('[data-ver]');
  if (b) una('toca:' + b.dataset.ver);
}
