// three.js, bajado sólo cuando algo en 3D se abre (la gira del Pase, las copas de la vitrina). Siempre la misma versión y con su huella:
// si el archivo no es ése, el navegador no lo corre.
const U = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
const S = 'sha512-dLxUelApnYxpLt6K2iomGngnHO83iUvZytA3YjDUCjT0HDOHKXnVYdf3hU4JjM8uEhxf9nD1/ey98U3t2vZ0qQ==';
let P = null;
export function tres() {
  if (window.THREE) return Promise.resolve();
  if (!P) P = new Promise((si, no) => { const s = document.createElement('script'); s.src = U; s.integrity = S; s.crossOrigin = 'anonymous'; s.onload = si; s.onerror = () => { P = null; no(new Error('sin 3D')); }; document.head.append(s); });
  return P;
}
