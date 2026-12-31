// 🎨 LO PINTADO CON AEROSOL en el Lobby (30/12/2026): «Temporada 2, en febrero» y tu puesto. Dlx: «no sigue el estilo de mi tema» y «tu posición
// en la temporada, así en grande, grafitero». Cada pieza es un archivo de `/graf/` con sus capas una debajo de otra (herramientas/grafiti.py): la
// letra blanca con su borde va tal cual, y el contorno, el relleno y la raya toman los colores del tema que tengas puesto.
import CSS from './grafiti.css?inline';
import { usarCss } from '../css.js';
import { enIngles } from '../idioma.js';

//: ancho, alto de cada fila y cuántas filas. Las dice `grafiti.py --medidas`
const M = { t2: [620, 401, 4], 't2-tira': [1040, 260, 4], puesto: [520, 224, 4], cifras: [1705, 200, 3], 'en-t2': [620, 456, 4], 'en-t2-tira': [1040, 265, 4], 'en-puesto': [520, 208, 4] };
const CIFRAS = '0123456789#', ANCHO = [194, 152, 190, 190, 198, 186, 186, 169, 194, 186, 181];
const capas = (n) => Array.from({ length: n }, (_, i) => <i key={i} className={'g' + i} style={{ '--gy': (i / (n - 1)) * 100 + '%', '--gn': n * 100 + '%' }} />);

/** Una pieza entera. `tx`: lo que dice, para quien no la ve; sin él, es adorno. Las palabras están pintadas: en inglés va la pieza `en-` */
export function Graf({ p: es, tx, className = '' }) {
  usarCss('n-grafiti', CSS);
  const p = enIngles() && M['en-' + es] ? 'en-' + es : es;
  return <span className={'gf ' + className} role={tx ? 'img' : undefined} aria-label={tx} aria-hidden={tx ? undefined : true} style={{ '--gi': 'url(/graf/' + p + '.webp)', aspectRatio: M[p][0] + '/' + M[p][1] }}>{capas(M[p][2])}</span>;
}

/** Un número. Cada capa es una fila entera: el contorno de una cifra no tapa la de al lado */
export function Cifras({ n }) {
  usarCss('n-grafiti', CSS);
  const L = [...String(n)].map((c) => CIFRAS.indexOf(c)).filter((k) => k >= 0), celda = M.cifras[0] / CIFRAS.length;
  // lo que mide cada una, en altos de la fila: la celda es más ancha que la cifra para que entre su contorno
  const an = (k) => (ANCHO[k] * 0.62) / M.cifras[1], ce = celda / M.cifras[1], ancho = L.reduce((s, k) => s + an(k), 0) + 0.12;
  return (
    <span className="gf-n" aria-hidden="true" style={{ '--gi': 'url(/graf/cifras.webp)', '--ga': ancho.toFixed(3) }}>
      {[0, 1, 2].map((c) => (
        <span key={c} className={'g' + c}>{L.map((k, i) => <i key={i} style={{ width: ce + 'em', marginInline: (an(k) - ce) / 2 + 'em', '--gx': (k / (CIFRAS.length - 1)) * 100 + '%', '--gy': c * 50 + '%' }} />)}</span>
      ))}
    </span>
  );
}
