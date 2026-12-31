// La entrada de la página nueva. Se monta en `#inicio-nuevo`, el mismo lugar que la de hoy, con su shadow root: así su
// CSS no se pisa con el del documento. Las letras ya están en el documento (`/inicio/inicio.css`, que `index.html` trae
// siempre): un @font-face dentro de un shadow root no se registra.
import { createRoot } from 'react-dom/client';
import App, { Respaldo } from './App.jsx';
import base from './base.css?inline';
import { cssBase } from '../css.js';
import { ruedaDeCostado } from '../costado.js';
import { vigilar } from '../ancha.js';
import { pausarLoLejos } from './pausas.js';
import { enIngles } from '../idioma.js';

// 🕓 LAS HORAS, COMO EN LA MAQUETA: «4 PM», «8:30 PM». La de hoy las escribe con el reloj del idioma, y en español el
// navegador pone «16:00» a todo el mundo. Se cambia acá, una vez, porque TODA la página pregunta la hora por
// `window.fmtHora` (comun.js) y las dos versiones nunca están abiertas a la vez. Quien eligió «24 horas» en Ajustes las
// sigue viendo así. La zona es la de Ajustes (`opcTz()`), igual que siempre
const deAntes = window.fmtHora;
const FMT = {};      // un formateador por zona: armarlo cada vez es lo caro
if (typeof deAntes === 'function') {
  window.fmtHora = (d) => {
    if (window.AJ && window.AJ.h12 === false) return deAntes(d);
    try {
      const o = window.opcTz ? window.opcTz({ hour: 'numeric', minute: '2-digit' }) : { hour: 'numeric', minute: '2-digit' };
      const z = JSON.stringify(o), f = FMT[z] || (FMT[z] = new Intl.DateTimeFormat('en-US', { ...o, hour12: true }));
      return f.format(new Date(d)).replace(':00', '').replace(/\s+/g, ' ');
    } catch (e) { return deAntes(d); }
  };
}

const host = document.getElementById('inicio-nuevo');
if (host && !host.shadowRoot) {
  const sombra = host.attachShadow({ mode: 'open' });
  // el CSS de todos, primero; el de cada página entra después, al bajarse (`usarCss`)
  cssBase(sombra, base);
  // la tarjeta con estilos de juego, del mismo tamaño que las demás: escucha las imágenes que cargan
  vigilar(sombra);
  const raiz = document.createElement('div');
  sombra.appendChild(raiz);
  const dibujar = () => createRoot(raiz).render(<Respaldo><App /></Respaldo>);
  // 🇬🇧 en inglés, el traductor va antes que la página: así nada sale primero en castellano. Si no baja, sale en castellano
  if (enIngles()) import('../ingles.js').then((m) => m.ingles(sombra)).catch(() => {}).then(dibujar); else dibujar();
  // la rueda mueve las filas de costado en la computadora
  ruedaDeCostado();
  // lo que queda fuera de la pantalla no se mueve
  pausarLoLejos(sombra);
}
