// 📦 LO QUE LA PÁGINA CUENTA DE SÍ MISMA, EN UN PEDIDO (27/12/2026). La visita, la sección, «estoy en la página» y los toques
// salían cada uno por su lado: abrir la página eran cuatro pedidos y cada cambio de sección, tres, todos del cupo del día que
// comparten la página y el bot. Ahora se juntan unos segundos y sale uno (`junto()` de bot/paginas/_worker.js, que los
// reparte). Al irse —otra pestaña, otra app, cerrar— sale lo que haya, con `sendBeacon`.
// ⚠️ SÓLO LO QUE NO ESPERA RESPUESTA. Y los dos códigos de la pestaña siguen siendo distintos (ver `codigoPestana()` en toques.js)

import { ahorro } from './al_dia.js';

//: cuánto se espera a que se junten: «estoy en la página» avisa 3 s después de cambiar de sección
export const JUNTAR_MS = 4000;
//: cuántos por pedido, como mucho (`JUNTO_MAX` de bot/paginas/_worker.js)
export const JUNTAR_MAX = 8;
// 🧯 lo que se deja de contar en el modo ahorro: sirve para mirar números, no para que algo ande. La visita sí va: es una por día
const DE_NUMEROS = ['clics', 'seccion', 'aqui'];
let cola = [], reloj = null;
const antes = new Set();
/** `f()` agrega lo suyo justo antes de cada envío: los toques van con lo que ya salía */
export function alSoltar(f) { antes.add(f); return () => antes.delete(f); }

/** Anota `cuerpo` para `/api/avisos/<que>`: sale con la tanda */
export function contar(que, cuerpo) {
  cola.push([que, cuerpo]);
  if (cola.length >= JUNTAR_MAX) soltar();
  else if (!reloj) reloj = setTimeout(() => soltar(), JUNTAR_MS);
}

/** Manda ya lo que haya. `fin`: la página se deja de ver, y un pedido común podría no salir */
export function soltar(fin) {
  if (reloj) { clearTimeout(reloj); reloj = null; }
  let van = cola;
  cola = [];
  for (const f of antes) { const x = f(); if (x) van.push(x); }
  if (ahorro()) van = van.filter(([q]) => !DE_NUMEROS.includes(q));
  for (let i = 0; i < van.length; i += JUNTAR_MAX) {
    const p = JSON.stringify({ p: van.slice(i, i + JUNTAR_MAX) });
    let ya = false;
    try { ya = !!(fin && navigator.sendBeacon && navigator.sendBeacon('/api/avisos/junto', new Blob([p], { type: 'application/json' }))); } catch (e) { ya = false; }
    // sin beacon, con fetch
    if (!ya) fetch('/api/avisos/junto', { method: 'POST', headers: { 'content-type': 'application/json' }, body: p, keepalive: true }).catch(() => {});
  }
}
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => soltar(true));
  // en `window` y no en `document`: el evento sube, así que acá llega después de que «estoy en la página» anotó lo suyo
  window.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') soltar(true); });
}
