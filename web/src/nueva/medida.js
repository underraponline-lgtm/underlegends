// 📐 MEDIR CUANDO LA PÁGINA YA ESTÁ ACOMODADA.
//
// Preguntar un tamaño (`offsetWidth`, `getBoundingClientRect`, `scrollWidth`) con algo recién cambiado obliga al navegador a acomodar la
// página ENTERA ahí mismo. En el Lobby pasaba en cinco lugares seguidos mientras se armaba: medido el 30/12/2026 en un celular normal,
// de 0,2 a 1,1 segundos cada vez, y la pantalla de carga no se podía ir hasta que terminaban todos.
//
// Un ResizeObserver avisa justo después del acomodo de ese cuadro y antes de pintarlo: ahí leer es gratis y no se ve ningún salto.

/** Corre `fn` una vez, con `el` ya acomodado. Devuelve cómo cancelarlo. Si `el` está escondido, espera a que se muestre */
export function trasAcomodar(el, fn) {
  if (!el) return () => {};
  if (typeof ResizeObserver !== 'function') { fn(); return () => {}; }
  const o = new ResizeObserver(() => { o.disconnect(); fn(); });
  o.observe(el);
  return () => o.disconnect();
}
