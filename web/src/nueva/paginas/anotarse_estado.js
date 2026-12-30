// LO TUYO EN «ANOTARSE»: si está prendido y en cuáles te anotaste desde la página. Sin dibujo ni CSS, para que lo use también lo que
// sólo pregunta (la tira de «Tu próximo evento», `proximo.jsx`). La ventana y su botón: `eventos_anotar.jsx`.
import { useEffect, useState } from 'react';
import { alCambiar } from '../../al_dia.js';

const W = typeof window !== 'undefined' ? window : {};
// ── lo tuyo: si está prendido y en cuáles te anotaste desde la página. Una vez por visita, y otra después de cada cambio
let estadoP = null;
const oyentes = new Set();
let ultimo = null, reintento = null, fallas = 0;
export function pedirEstado(otra) {
  if (!estadoP || otra) {
    estadoP = fetch('/api/anotarse', { credentials: 'same-origin', cache: W.DC ? 'no-store' : 'default', headers: { accept: 'application/json' } })
      .then((r) => r.json().catch(() => null))
      .catch(() => null)
      .then((j) => {
        if (j && j.ok) { fallas = 0; ultimo = { on: !!j.on, ev: (j.ev || []).map(String), aka: j.aka || '', cc: j.cc || '', entrar: !!j.entrar }; return ultimo; }
        // no contestó bien (un 502, sin red): eso no es «apagado». Queda lo que había y se vuelve a preguntar
        if (!reintento && fallas < 4) { fallas += 1; reintento = setTimeout(() => { reintento = null; pedirEstado(true); }, 15000 * fallas); }
        return ultimo || { on: false, ev: [], aka: '', cc: '', sin: (j && j.error) || 'red' };
      });
    estadoP.then((x) => oyentes.forEach((f) => f(x)));
  }
  return estadoP;
}
alCambiar(['ajustes'], () => { if (estadoP) pedirEstado(true); });
// lo que volvió de «Entrar y anotarme» y ya se mostró: no se vuelve a abrir solo
let vuelto = null;
export const yaVolvio = (a) => { vuelto = a; };
export const pendiente = () => { const a = W.ANOTAR; return a && a.ev && a !== vuelto ? a : null; };
/** El evento (su id) que viene de vuelta de «Entrar y anotarme», para que la página le abra la ventana. `''` si no hay */
export function useVueltaAnotar() {
  const [ev, setEv] = useState(() => { const a = pendiente(); return a ? String(a.ev) : ''; });
  useEffect(() => {
    const f = () => { const a = pendiente(); setEv(a ? String(a.ev) : ''); };
    W.addEventListener('lg:anotar', f);
    f();
    return () => W.removeEventListener('lg:anotar', f);
  }, []);
  return ev;
}
/** `null` mientras llega; después `{on, ev:[ids], aka, cc, entrar}`. Con `on` falso no se abre la ventana */
/** Lo que falta para saber en cuáles te anotaste: una promesa, o `null` si ya se sabe (o si no entraste) */
export const faltaAnotarse = () => (ultimo || !W.DC ? null : pedirEstado());
/** `pide = false`: sólo mira lo que ya se sabe, sin preguntarle al servidor (el pie de la página) */
export function useAnotarse(pide = true) {
  const [a, setA] = useState(ultimo);      // lo que ya se sabe de esta visita, desde el primer cuadro: al volver, el botón no cambia de texto
  useEffect(() => {
    let vivo = true;
    const f = (x) => { if (vivo) setA(x); };
    oyentes.add(f);
    if (pide) pedirEstado().then(f);
    return () => { vivo = false; oyentes.delete(f); };
  }, [pide]);
  return a;
}
// un 5xx es «se cayó algo», no una respuesta: se trata como sin conexión y se puede probar otra vez
export const mandar = (ruta, d) => fetch('/api/anotarse/' + ruta, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(d) })
  .then((r) => (r.status >= 500 ? { error: 'red' } : r.json().catch(() => ({ error: 'red' })))).catch(() => ({ error: 'red' }));
/** Para quien traiga el permiso de entrar al servidor (`token`): el mismo pedido que hace la ventana */
export const pedirAnotar = (d) => mandar('anotar', d).then((j) => { pedirEstado(true); return j; });
