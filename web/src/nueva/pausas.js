// ⏸️ LO QUE NO SE VE NO SE MUEVE (30/12/2026, Dlx: «que no esté lagueado»). Medido: la Tienda tenía 397 animaciones sin fin a la
// vez y 354 estaban fuera de la pantalla; en un celular normal eso la dejaba en 4 cuadros por segundo, también quieta. Acá se
// pausan las que quedan lejos y siguen, donde estaban, al volver a verse. Vale para todas las páginas: no se quita ningún efecto.
// ⚠️ Se mira la caja y no la pieza: una chispa que cae se sale sola de la pantalla, y pausada ahí no volvería nunca.
// ⚡ Y se sueltan, no sólo se pausan (02/01/2027): una animación en pausa sigue teniendo su capa en la gráfica, y la Tienda llevaba 605 a
// la vez en un celular. Suelta no ocupa nada; al volver arranca en el segundo en que iba.
export function pausarLoLejos(R) {
  if (!R || !R.getAnimations || typeof IntersectionObserver === 'undefined') return () => {};
  const cajas = new Map(), vistas = new WeakSet(), nuestras = new WeakMap();
  const io = new IntersectionObserver((es) => es.forEach((e) => (cajas.get(e.target) || []).forEach((a) => {
    if (e.isIntersecting) { if (nuestras.has(a)) { const t = nuestras.get(a); nuestras.delete(a); if (a.playState === 'idle') { a.currentTime = t; a.play(); } } }
    else if (a.playState === 'running') { nuestras.set(a, a.currentTime); a.cancel(); }
  })), { rootMargin: '160px' });
  const sinFin = (a) => a.effect && a.effect.target && a.effect.getTiming().iterations === Infinity;
  const mira = () => {
    cajas.forEach((_, c) => { if (!c.isConnected) { io.unobserve(c); cajas.delete(c); } });
    const nuevas = R.getAnimations().filter((a) => !vistas.has(a) && sinFin(a));
    const seMueven = new Set(nuevas.map((a) => a.effect.target));
    nuevas.forEach((a) => {
      vistas.add(a);
      let c = a.effect.pseudoElement ? a.effect.target : a.effect.target.parentElement;
      while (c && c.parentElement && (seMueven.has(c) && !a.effect.pseudoElement || !(c instanceof HTMLElement) || c.offsetWidth < 40 || c.offsetHeight < 40)) c = c.parentElement;
      if (!(c instanceof HTMLElement)) return;
      const L = cajas.get(c);
      if (L) L.push(a); else cajas.set(c, [a]);
      io.unobserve(c); io.observe(c);      // contesta ya cómo está, también si la caja era conocida
    });
  };
  let t = 0;
  const pronto = () => { clearTimeout(t); t = setTimeout(mira, 220); };
  R.addEventListener('animationstart', pronto);
  pronto();
  return () => { clearTimeout(t); R.removeEventListener('animationstart', pronto); io.disconnect(); };
}
