// 🔗 UN ENLACE DE VERDAD A OTRA PÁGINA NUESTRA (31/12/2026). Casi todo el menú, las comunidades y las filas del ranking eran
// botones: Google sólo sigue `<a href>`, así que entraba por el mapa del sitio y desde ahí no pasaba a ninguna otra página (11 a 14
// enlaces por pantalla, ninguno a contenido nuestro, contra 39 a 74 botones). De paso, en la computadora se abren en otra pestaña con
// la rueda o Ctrl. Se ve igual que el botón que reemplaza: los selectores van `:is(button,a)` y la base es `.enl` de base.css.
import { ir } from './rutas.js';

const W = window;
/** La dirección entera (`/freestyle-rap/…`): con `#/` Google la ignora */
export const aRuta = (r) => { const h = '#/' + String(r || '').replace(/^#?\/?/, ''); return W.urlLG ? W.urlLG(h) : h; };

/** `a`: a dónde va, como en `ir()`. `onClick`, para hacer otra cosa además (cerrar un menú): entonces la navegación es suya */
/** `role="button"` para lo que marca cuál está puesto (`aria-pressed`): el lector de pantalla oye lo mismo que antes */
export function Enlace({ a, onClick, className, children, ...p }) {
  const f = (e) => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (onClick) onClick(e); else ir(a);
  };
  // un botón también se toca con la barra espaciadora; un enlace, no
  const tecla = p.role === 'button' ? (e) => { if (e.key === ' ') { e.preventDefault(); e.currentTarget.click(); } } : undefined;
  return <a onKeyDown={tecla} {...p} href={aRuta(a)} className={'enl' + (className ? ' ' + className : '')} onClick={f}>{children}</a>;
}
