// Las rutas de la página nueva: qué páginas ya están, los links viejos que siguen abriendo, y cada página bajo demanda.
//
// ⚠️ LA TABLA ES `rutas.json`, y la leen tres: esto, el build (`web/vite.nueva.config.js`, que escribe `nueva/listas.json`
// con las que de verdad existen) y el primer script de la página (`web/montar.py`), que decide con ella si esta visita abre
// la página nueva o la de hoy. Una ruta que no está ahí abre la página de hoy, entera.
// ⚠️ Una página se registra sola al existir su archivo `paginas/<nombre>.jsx`: sin archivo, su ruta sigue siendo de hoy.
import { enVentana } from './atras.js';
import { perezosa } from './perezosa.js';
import TABLA from './rutas.json';

// cada página, en su pedazo. Las partes de una página (`eventos_llave.jsx`) no son páginas: van con la suya
const ARCHIVOS = import.meta.glob(['./paginas/*.jsx', '!./paginas/*_*.jsx']);

const LISTO = {};

/** `{ nombre: Componente perezoso }` de las páginas que existen */
export const PAGINAS = {};
Object.keys(ARCHIVOS).forEach((ruta) => {
  const m = /\/([a-z0-9]+)\.jsx$/.exec(ruta);
  if (!m) return;
  const n = m[1];
  PAGINAS[n] = perezosa(() => ARCHIVOS[ruta]().then((x) => { LISTO[n] = x; return x; }));
});

/** Lo que falta bajar para dibujar esa dirección entera, la página y sus partes: una promesa, o `null` si ya está todo */
export function faltaDe(ruta) {
  const n = ruta.nombre, sus = (m) => (m && m.antes ? m.antes(ruta) : null);
  if (!n || !PAGINAS[n]) return null;
  return LISTO[n] ? sus(LISTO[n]) : PAGINAS[n].falta().then(sus);
}

/** El primer tramo de la dirección de cada página nueva lista (`''` es el Lobby) */
export const LISTAS = Object.keys(TABLA.paginas).filter((seg) => PAGINAS[TABLA.paginas[seg]]);

// una dirección a medias (`#/global`, `#/pais`): a la página donde se elige
const A_MEDIAS = { global: 'ranking/global', pais: 'ranking/paises', sv: 'socios', crew: 'crews', r: 'ranking' };

/** Un link viejo, en su dirección de ahora: `['ranking', 'ligas', 'x']` → `['ligas', 'x']`. `null` si no es un alias */
export function alias(partes) {
  const A = TABLA.alias;
  const dos = partes.slice(0, 2).join('/');
  if (partes.length > 1 && A[dos]) return A[dos].split('/').concat(partes.slice(2));
  if (A_MEDIAS[partes[0]] && !partes[1]) return A_MEDIAS[partes[0]].split('/');
  if (A[partes[0]]) return A[partes[0]].split('/').concat(partes.slice(1));
  return null;
}

/**
 * 🤫 LAS PÁGINAS QUIETAS: sin círculos de premios ni pantalla de carga; la radio sí va, desde el 30/12/2026. Antes: ni radio, ni nada flotando, ni pantalla de carga (Dlx, 28/12/2026: son las mismas para las tres
 * cosas). La lista es `quietas` de `rutas.json`, y la leen esto y el primer script de la página (`web/montar.py`). De
 * «Tu cuenta», tu perfil, Lo tuyo y el Inventario sí llevan todo; Ajustes y Verificarse, no
 */
export const esQuieta = (ruta) => TABLA.quietas.indexOf(ruta.pagina) >= 0
  || (ruta.pagina === 'cuenta' && TABLA.cuenta_con_todo.indexOf(ruta.partes[0] || '') < 0);

const decod = (s) => { try { return decodeURIComponent(s); } catch (e) { return s; } };

/**
 * La ruta de un `#/…`: `{ pagina, partes, q, nombre, vieja }`.
 * `pagina`: el primer tramo (`''` en el Lobby); `partes`: los que siguen, decodificados; `q`: lo de después del `?`;
 * `nombre`: el archivo de `paginas/` que la dibuja, o `''` si esa ruta es de la página de hoy;
 * `vieja`: la dirección de ahora, si se llegó por un link viejo (para corregir la barra).
 */
export function leerRuta(hash) {
  const h = String(hash || '');
  if (/^#(access_token|error)=/.test(h)) return { pagina: '', partes: [], q: {}, nombre: PAGINAS.lobby ? 'lobby' : '', vieja: '' };
  const [camino, busca] = h.replace(/^#\/?/, '').split('?');
  let partes = camino.split('/').filter((x, i, xs) => x !== '' || (i === 0 && xs.length === 1));
  if (!partes.length) partes = [''];
  const a = alias(partes);
  if (a) partes = a;
  const q = {};
  try { new URLSearchParams(busca || '').forEach((v, k) => { q[k] = v; }); } catch (e) { /* sin búsqueda */ }
  const pagina = partes[0] || '';
  const nombre = TABLA.paginas[pagina];
  // una dirección que no existe (mal escrita, o de algo que ya no está): el Lobby, con la barra corregida
  if (nombre === undefined && TABLA.de_hoy.indexOf(pagina) < 0 && PAGINAS.lobby) return { pagina: '', partes: [], q: {}, nombre: 'lobby', vieja: '#/' };
  return {
    pagina,
    partes: partes.slice(1).map(decod),
    q,
    nombre: nombre && PAGINAS[nombre] ? nombre : '',
    vieja: a ? '#/' + partes.join('/') + (busca ? '?' + busca : '') : '',
  };
}

/** Ir a una página: `ir('eventos')`, `ir('r/abyssus')`, `ir('')` (el Lobby). La dirección cambia como hoy, sin recargar */
export function ir(destino) {
  const r = String(destino || '').replace(/^#?\/?/, '');
  // desde una ventana abierta, la página nueva toma SU lugar en el historial: «atrás» vuelve a la de antes, no a un paso vacío (atras.js)
  if (enVentana() && window.urlLG) {
    try { history.replaceState(null, '', window.urlLG('#/' + r)); window.dispatchEvent(new Event('lg:dir')); return; } catch (e) { /* como siempre */ }
  }
  location.hash = '#/' + r;
}
