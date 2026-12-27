// La entrada de la página nueva. Se monta en `#inicio-nuevo`, el mismo lugar que la de hoy, con su shadow root: así su
// CSS no se pisa con el del documento. Las letras ya están en el documento (`/inicio/inicio.css`, que `index.html` trae
// siempre): un @font-face dentro de un shadow root no se registra.
import { createRoot } from 'react-dom/client';
import App, { Respaldo } from './App.jsx';
import base from './base.css?inline';
import { cssBase } from '../css.js';
import { ruedaDeCostado } from '../costado.js';
import { vigilar } from '../ancha.js';

const host = document.getElementById('inicio-nuevo');
if (host && !host.shadowRoot) {
  const sombra = host.attachShadow({ mode: 'open' });
  // el CSS de todos, primero; el de cada página entra después, al bajarse (`usarCss`)
  cssBase(sombra, base);
  // la tarjeta con estilos de juego, del mismo tamaño que las demás: escucha las imágenes que cargan
  vigilar(sombra);
  const raiz = document.createElement('div');
  sombra.appendChild(raiz);
  createRoot(raiz).render(<Respaldo><App /></Respaldo>);
  // la rueda mueve las filas de costado en la computadora
  ruedaDeCostado();
}
