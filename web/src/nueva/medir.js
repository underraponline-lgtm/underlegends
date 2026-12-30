// Lo que la página cuenta de sí misma, igual que la de hoy (`web/src/App.jsx`): la visita del día, qué secciones se abren
// y «estoy en la página». Nunca quién: el Worker sólo suma, y quién eres lo sabe por tu sesión. Ni los robots ni el
// navegador del dueño. ⚠️ Las listas (`SECC`) y los minutos tienen que ser los de `bot/avisos.js` (`SECC_EV`, `AQUI_MIN`).
import { noEsGente } from '../errores.js';
import { contar } from '../contar.js';
import { LLEGO_DE, anotarLlegada, anotarPaso, codigoPestana, contarClic, esDuenoAca } from '../toques.js';
import { tocado } from '../visto.js';

const SECC = new Set(['inicio', 'eventos', 'ranking', 'perfil', 'servidor', 'crew', 'pais', 'llave', 'cuenta', 'ajustes', 'inventario', 'guia', 'cambios', 'reels', 'competencias',
  'publicaciones', 'ligas', 'salon', 'pase', 'tienda', 'invitar', 'socios', 'socio', 'crews', 'plazas', 'pro', 'bienvenida', 'mods',
  // las que la de hoy no tiene
  'comunidad', 'rival', 'tag', 'soporte', 'tarjetas', 'colabora', 'postula', 'avisos', 'votar', 'global']);
//: la ruta de la nueva -> la palabra con la que la cuenta la de hoy: el número sigue siendo el mismo al cambiar de página
const PALABRA = { '': 'inicio', r: 'perfil', sv: 'servidor', videos: 'reels', competencia: 'competencias', entrada: 'bienvenida', postulaciones: 'postula', mes: 'salon', awards: 'salon' };
const AQUI_MIN = 4;
const hoyET = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());

/** La sección que se cuenta de una ruta: la misma palabra que usa la página de hoy */
export function seccionDe(ruta) {
  return PALABRA[ruta.pagina] || ruta.pagina;
}

/** Una vez por día y por navegador (`lg:secc`). Lo que no está en la lista no se manda */
export function anotarSeccion(k) {
  // `sv-FFA`: la página de cada servidor, para el panel de su dueño
  if (!SECC.has(k) && !/^sv-[A-Z]{2,6}$/.test(k)) return;
  try {
    const hoy = hoyET();
    let m = null;
    try { m = JSON.parse(localStorage.getItem('lg:secc') || 'null'); } catch (e) { m = null; }
    if (!m || m.dia !== hoy || !Array.isArray(m.s)) m = { dia: hoy, s: [] };
    if (m.s.includes(k)) return;
    m.s.push(k);
    localStorage.setItem('lg:secc', JSON.stringify(m));
    contar('seccion', { ev: k });
  } catch (e) { /* sin almacenamiento, no se cuenta */ }
}

/** Una visita por día y por navegador, y la primera de la semana (lunes a domingo, hora del este) */
export function anotarVisita() {
  try {
    if (noEsGente() || esDuenoAca()) return;
    const hoy = hoyET();
    const d0 = Date.parse(hoy + 'T12:00:00Z');
    const lunes = new Date(d0 - ((new Date(d0).getUTCDay() + 6) % 7) * 864e5).toISOString().slice(0, 10);
    const sem = localStorage.getItem('lg:visita_sem') !== lunes;
    const antes = localStorage.getItem('lg:visita') || '';
    const ya = antes === hoy;
    if (ya && !sem) return;
    const vu = /^\d{4}-\d{2}-\d{2}$/.test(antes) ? Math.round((d0 - Date.parse(antes + 'T12:00:00Z')) / 864e5) : -1;
    localStorage.setItem('lg:visita', hoy);
    if (sem) localStorage.setItem('lg:visita_sem', lunes);
    if (ya) { contar('visita', { sem: 1, ya: 1 }); return; }
    // de qué link llegó: sólo el canal (un botón del bot o una notificación va en su camino, `anotarLlegada()`)
    const de = /^(dc|push)-/.test(LLEGO_DE) ? '' : LLEGO_DE;
    if (de && !localStorage.getItem('lg:de')) localStorage.setItem('lg:de', JSON.stringify({ de, dia: hoy }));
    contar('visita', Object.assign(de ? { de } : {}, sem ? { sem: 1 } : {}, vu >= -1 && vu <= 400 ? { vu } : {}));
  } catch (e) { /* sin almacenamiento, no se cuenta */ }
}

/**
 * «Estoy en la página»: avisa al abrir, al volver a la pestaña, al irse y cada pocos minutos mientras se ve.
 * `leer()` devuelve la sección de ahora. Devuelve `{ avisar(freno), parar() }`, o `null` si no se cuenta.
 */
export function estoyAqui(leer) {
  if (noEsGente()) return null;
  const k = codigoPestana('lg:aqui');
  if (!k) return null;
  let ult = 0;
  const avisar = (freno, fin) => {
    if ((!fin && document.visibilityState !== 'visible') || esDuenoAca() || Date.now() - ult < freno) return;
    ult = Date.now();
    // al irse no hace falta mandarlo acá: `contar.js` suelta la tanda con `sendBeacon` cuando la pestaña se esconde
    contar('aqui', { k, s: leer() });
  };
  avisar(0);
  const t = setInterval(() => avisar(0), AQUI_MIN * 60000);
  const vis = () => (document.visibilityState === 'hidden' ? avisar(15000, true) : avisar(60000));
  document.addEventListener('visibilitychange', vis);
  return { avisar, parar: () => { clearInterval(t); document.removeEventListener('visibilitychange', vis); } };
}

/** El camino de la visita: de dónde llegó (una vez) y cada sección que abre */
export const llego = () => anotarLlegada();
export const abrio = (seccion) => anotarPaso(String(seccion).replace(/[^a-z0-9-]/gi, '').toLowerCase().slice(0, 20) + ':· abre');
/** Todo lo que se toca, como «sección:etiqueta» (lo mismo que cuenta la de hoy). Devuelve cómo dejar de escuchar */
export function escucharToques(leer) {
  const f = (e) => {
    const t = e.composedPath ? e.composedPath()[0] : e.target;
    const el = t && t.closest ? t.closest('a, button, [role="button"], [role="tab"], summary, select') : null;
    if (el) { contarClic(leer(), el); tocado(t); }
  };
  window.addEventListener('click', f, true);
  return () => window.removeEventListener('click', f, true);
}
