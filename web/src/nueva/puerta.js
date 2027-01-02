// 🔑 LA PÁGINA ES PARA VERIFICADOS (01/01/2027, Dlx: «van a haber algunas páginas o subpáginas que van a ser públicas y otras que
// no… el beneficio de verificarse es la página en sí, todo lo que tiene»). La regla, entera:
//   · verificado: todo, como siempre
//   · sin verificar: lo de `puerta.publicas` de `rutas.json` (una página, o una subpágina como `tienda/ropa`)
//   · y el link que te pasaron: esa página sola («Ve esa página sola»). Tocar cualquier otra ya es la puerta
//
// ✅ PRENDIDA desde el 01/01/2027 (Dlx: «desde ya»). Se apaga con `puerta.on` de `rutas.json`. Con `?puerta=si` en la dirección se ve prendida en esa pestaña, para probarla sin
// cerrarle nada a nadie; `?puerta=no` la vuelve a apagar.
// ⚠️ ES UNA CORTINA, NO UNA CAJA FUERTE: los datos del ranking son públicos y siguen siéndolo. Lo privado ya lo cuida el servidor.
import TABLA from './rutas.json';
import { leerRuta } from './rutas.js';
import { rutaHash } from './puente.js';

const W = typeof window !== 'undefined' ? window : {};
const C = TABLA.puerta;
const LIBRE = 'lg:puerta-libre', VER = 'lg:puerta-ver', DESTINO = 'lg:puerta-a';
const lee = (k) => { try { return sessionStorage.getItem(k) || ''; } catch (e) { return ''; } };
const pon = (k, v) => { try { if (v) sessionStorage.setItem(k, v); else sessionStorage.removeItem(k); } catch (e) { /* sin sesión */ } };

/** ¿Está prendida? La de `rutas.json`, o la de esta pestaña si se está probando */
export const PUERTA = (() => {
  const m = /[?&]puerta=(si|no)\b/.exec(W.location ? W.location.search : '');
  if (m) pon(VER, m[1]);
  const v = lee(VER);
  return v === 'si' || (v !== 'no' && !!C.on);
})();

/** Cuál es «esa página»: el primer tramo y lo que sigue. De los eventos, la página entera: lo que sigue ahí es un filtro */
const clave = (r) => r.pagina + (r.partes[0] && r.pagina !== 'eventos' ? '/' + r.partes[0] : '');
/** ¿La ve cualquiera? `tienda/ropa` abre sólo esa subpágina; `colabora`, la página con todo lo suyo */
export const esPublica = (r) => C.publicas.indexOf(r.pagina) >= 0 || C.publicas.indexOf(clave(r)) >= 0;

// 🔗 el link con el que entró a esta pestaña. Ni al recargar ni al venir de una página nuestra (`/links`) se gana otro; al volver de
// entrar con la cuenta, sigue siendo el mismo
if (PUERTA) {
  try {
    const nav = (performance.getEntriesByType('navigation')[0] || {}).type || 'navigate';
    const nuestro = document.referrer && new URL(document.referrer).origin === location.origin;
    // ⚠️ el que vuelve de Discord se reconoce por lo que trae, no por de dónde viene: un link tocado en un chat también viene de ahí, y
    // le tocaba la puerta en vez de la página que le pasaron (02/01/2027: eran 25 de las 60 visitas del día)
    const vuelta = !!W.__vueltaDC || !!W.__lgVolvio || /^#(access_token|error)=/.test(location.hash);
    if (nav === 'navigate' && !nuestro && !vuelta) { const r = leerRuta(rutaHash()); pon(LIBRE, r.pagina && !esPublica(r) ? clave(r) : ''); }
  } catch (e) { /* sin saber de dónde vino, la puerta */ }
}

/** ¿Hay que mostrar la puerta? `yo`: lo de `quienMira()`. Quien se acaba de verificar pasa aunque todavía lo estemos cargando */
export function cerrada(r, yo) {
  if (!PUERTA || (yo && yo.k) || (W.verifHecha && W.verifHecha()) || esPublica(r)) return false;
  return !r.pagina || clave(r) !== lee(LIBRE);
}

/** A dónde iba: al terminar de verificarse se le ofrece (verificar.jsx) */
export const guardaDestino = () => pon(DESTINO, rutaHash());
export const destino = () => { const r = PUERTA && lee(DESTINO) ? leerRuta(lee(DESTINO)) : null; return r && r.nombre && !esPublica(r) ? { ruta: r, a: lee(DESTINO) } : null; };
export const olvidaDestino = () => pon(DESTINO, '');

/** Cómo se llama cada página en la puerta: `[nombre, a dónde iba («Ir al Ranking»)]` */
const NOMBRES = { '': ['El Lobby', 'al Lobby'], eventos: ['Los eventos', 'a los eventos'], llave: ['La llave', 'a la llave'], ranking: ['El Ranking', 'al Ranking'], r: ['El perfil', 'al perfil'], videos: ['Los videos', 'a los videos'],
  plazas: ['Las plazas', 'a las plazas'], pro: ['Los eventos pro', 'a los eventos pro'], tienda: ['La Tienda', 'a la Tienda'], pase: ['El Pase Rapero', 'al Pase'], tarjetas: ['Las tarjetas', 'a las tarjetas'],
  crews: ['Las crews', 'a las crews'], crew: ['La crew', 'a la crew'], rival: ['Buscar rival', 'a buscar rival'], invitar: ['Invita y gana', 'a Invita y gana'], ligas: ['Las ligas', 'a las ligas'], salon: ['El Salón de la fama', 'al Salón'],
  socios: ['Los servidores', 'a los servidores'], sv: ['El servidor', 'al servidor'], votar: ['La votación', 'a votar'], cuenta: ['Tu cuenta', 'a tu cuenta'], inventario: ['Tu Inventario', 'a tu Inventario'], cambios: ['El Changelog', 'al Changelog'] };
const PARTES = { 'pase/misiones': ['Las Misiones', 'a las Misiones'], 'pase/drops': ['Los Drops', 'a los Drops'], 'pase/premium': ['Premium', 'a Premium'] };
export const nombrePagina = (r) => PARTES[clave(r)] || NOMBRES[r.pagina] || ['La Comunidad', 'a la Comunidad'];
