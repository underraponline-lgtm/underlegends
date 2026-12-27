// ── lo que se mira (la mejora 5): cuántos segundos de cada reel, si se pasó en los primeros 3 y si llegó al final. Se junta en
// el navegador y sale de a tandas (cada 20 s y al irse), como los toques (`contarClic` de toques.js): un reel no es un pedido.
// Son números de esta página, no de YouTube, y no dan nada a nadie ──
const MIRA = {};
let miraReloj = 0;
function soltarMira() {
  const ks = Object.keys(MIRA);
  if (!ks.length) return;
  const v = {};
  for (const k of ks.slice(0, 30)) { v[k] = MIRA[k]; delete MIRA[k]; }
  const cuerpo = JSON.stringify({ v });
  try {
    if (navigator.sendBeacon && navigator.sendBeacon('/api/avisos/reels-vistos', new Blob([cuerpo], { type: 'application/json' }))) return;
  } catch (e) { /* y por fetch */ }
  fetch('/api/avisos/reels-vistos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: cuerpo, keepalive: true }).catch(() => {});
}
/** `seg`: lo que corrió; `fin`: llegó al final */
export function anotarMira(vid, seg, fin) {
  if (!vid) return;
  const x = MIRA[vid] || [0, 0, 0];
  x[0] = Math.min(600, x[0] + Math.round(seg));
  x[1] = !fin && seg < 3 ? 1 : x[1];
  x[2] = fin ? 1 : x[2];
  MIRA[vid] = x;
  clearTimeout(miraReloj);
  miraReloj = setTimeout(soltarMira, 20000);
}
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', soltarMira);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') soltarMira(); });
}
