// El Inicio nuevo se monta en `#inicio-nuevo` (bot/paginas/index.html), adentro de un shadow root: así el CSS de la
// página de hoy (estilo.css) y el del Inicio no se pisan. Las fuentes van en el documento (fuentes.css): un
// @font-face adentro de un shadow root no se registra.
import { createRoot } from 'react-dom/client';
import App, { Respaldo } from './App.jsx';
import './fuentes.css';
import estilo from './estilo.css?inline';
import vivo from './vivo.css?inline';
import { cssBase } from './css.js';
import { ruedaDeCostado } from './costado.js';
import { cartasParejas } from './recorte.js';

const host = document.getElementById('inicio-nuevo');
if (host && !host.shadowRoot) {
  const sombra = host.attachShadow({ mode: 'open' });
  // el CSS de todos, primero; el de cada página entra después, al bajarse (`usarCss`)
  cssBase(sombra, estilo + '\n' + vivo);
  // 🎭 la carta con insignias, del mismo tamaño que las demás (ancha.js). Antes de dibujar nada: escucha lo que carga
  cartasParejas(sombra);
  const raiz = document.createElement('div');
  sombra.appendChild(raiz);
  createRoot(raiz).render(<Respaldo><App /></Respaldo>);
  // 🖱️ la rueda mueve las filas de costado en la compu (costado.js, 6.85)
  ruedaDeCostado();
  // 🇬🇧 la vista en inglés (`/en`, ver ingles.js): sólo si el script del principio la prendió. Nadie más baja el diccionario
  if (document.documentElement.classList.contains('lg-en')) import('./ingles.js').then((m) => m.ingles(sombra)).catch(() => {});
}
