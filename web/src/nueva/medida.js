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

// 🔤 LOS NOMBRES QUE TIENEN QUE ENTRAR EN SU LUGAR. Primero se leen todos y después se escriben todos (mezclado, cada uno obligaba a acomodar
// la página entera). El que ya se midió no se vuelve a medir mientras no cambie su texto, su lugar o las letras que llegaron.
const YA = new WeakMap();
let letras = 0;
if (typeof document !== 'undefined' && document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => { letras += 1; });

/** `L`: `[elemento, ancho que hay, cuánto se le resta a la letra, la letra más chica]`. Al que no entra le achica la letra */
export function entran(L) {
  const de = (t) => t.className + '|' + t.textContent;
  const F = L.filter(([t, m]) => { const y = YA.get(t); return m > 0 && !(y && y.m === m && y.f === letras && y.q === de(t) && t.style.fontSize === y.z); });
  F.forEach(([t]) => { if (t.style.fontSize) t.style.fontSize = ''; });
  F.map(([t, m, resta = 0, min = 0]) => {
    const w = t.scrollWidth;
    return [t, m, w > m ? Math.max(min, (parseFloat(getComputedStyle(t).fontSize) * m) / w - resta).toFixed(1) + 'px' : ''];
  }).forEach(([t, m, z]) => { if (z) t.style.fontSize = z; YA.set(t, { m, f: letras, q: de(t), z: t.style.fontSize }); });
}
