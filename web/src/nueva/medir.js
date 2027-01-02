// Lo que la página cuenta de sí misma, igual que la de hoy (`web/src/App.jsx`): la visita del día, qué secciones se abren
// y «estoy en la página». Nunca quién: el Worker sólo suma, y quién eres lo sabe por tu sesión. Ni los robots ni el
// navegador del dueño. ⚠️ Las listas (`SECC`) y los minutos tienen que ser los de `bot/avisos.js` (`SECC_EV`, `AQUI_MIN`).
import { noEsGente } from '../errores.js';
import { contar } from '../contar.js';
import { LLEGO_DE, anotarLlegada, anotarPaso, codigoPestana, contarClic, esDuenoAca, etiquetaClic, ponNombres, sumarUso } from '../toques.js';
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
  // 🤖 las pruebas abren nueve secciones cada vez y contaban como gente: en Crews, Tarjetas y Competencias eran casi todo el
  // número (02/01/2027, contra los toques, que ya las descartaban)
  if (noEsGente() || esDuenoAca()) return;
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

// 👆 QUÉ CUENTA COMO UNA OPCIÓN (31/12/2026, Dlx: «traquear cada acción que hace cada usuario… qué opciones son usadas, qué opciones no»).
// Hasta ese día sólo botones y links: un interruptor, una casilla o un volumen no se contaban
const TOCA = 'a, button, summary, [role="button"], [role="tab"], [role="switch"], [role="option"], [role="radio"], [role="checkbox"], [role^="menuitem"], input[type="checkbox"], input[type="radio"], input[type="submit"]';
const CAMBIA = 'select, input[type="range"], input[type="date"], input[type="time"], input[type="file"], input[type="color"], input[type="search"]';
/** De qué parte es: lo que está en todas las páginas (la radio, ULAYA, las historias, lo que suena) lleva `data-zona`, y cuenta junto */
const zonaDe = (el, si) => { const z = el.closest('[data-zona]'); return (z && z.dataset.zona) || si; };

/** Todo lo que se toca, como «sección:etiqueta» (lo mismo que cuenta la de hoy). Devuelve cómo dejar de escuchar */
export function escucharToques(leer) {
  const f = (e) => {
    const t = e.composedPath ? e.composedPath()[0] : e.target;
    if (!t || !t.closest) return;
    const el = t.closest(TOCA);
    if (el) contarClic(zonaDe(el, leer()), el);
    if (el || t.closest('select')) tocado(t);
  };
  window.addEventListener('click', f, true);
  // ⚠️ `change` no sale del shadow root: se escucha adentro. Con las flechas un deslizador avisa en cada paso: cuenta una vez cada 3 segundos
  const ult = new WeakMap(), en = document.getElementById('inicio-nuevo'), raiz = en && en.shadowRoot;
  const g = (e) => {
    const el = e.target;
    if (!el || !el.matches || !el.matches(CAMBIA) || Date.now() - (ult.get(el) || 0) < 3000) return;
    ult.set(el, Date.now());
    contarClic(zonaDe(el, leer()), el);
  };
  if (raiz) raiz.addEventListener('change', g, true);
  return () => { window.removeEventListener('click', f, true); if (raiz) raiz.removeEventListener('change', g, true); };
}

/** Los nombres de la Liga, para que «Felicitar a Konan» cuente como «felicitar a alguien» */
export function nombresDeLaLiga(liga) {
  let N = null;
  ponNombres(() => {
    if (!N) {
      N = new Set();
      const suma = (n) => { const x = String(n || '').replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}]/gu, '').replace(/\s+/g, ' ').trim(); if (x.length > 2) N.add(x); };
      ((liga.d && liga.d.tabla) || []).forEach((r) => { suma(r.n); suma(liga.nombreDe(r.k, r.n)); });
      const P = window.PERF && window.PERF.p;
      if (P) Object.values(P).forEach((x) => suma(x && x.f && x.f.n));
    }
    return N;
  });
}

// 🗂️ QUÉ OPCIONES HAY EN CADA PARTE. Para saber qué no usa nadie hace falta saber qué hay: cada navegador anota, una vez por semana y por
// parte, los botones que tuvo adelante. Sólo lo que dicen, sin quién. Viaja con los toques y el objeto lo guarda en UNA fila (`opciones`)
const OPC_DIAS = 7, OPC_MAX = 110;
export function anotarOpciones(seccion) {
  // lo del equipo no: ahí los botones llevan nombres de casos
  if (noEsGente() || esDuenoAca() || seccion === 'dashboard' || seccion === 'mods') return;
  try {
    const hoy = hoyET(), m = JSON.parse(localStorage.getItem('lg:opc') || '{}') || {};
    if (m[seccion] && (Date.parse(hoy) - Date.parse(m[seccion])) / 864e5 < OPC_DIAS) return;
    const en = document.getElementById('inicio-nuevo'), raiz = en && en.shadowRoot;
    if (!raiz) return;
    const o = {};
    let n = 0;
    for (const el of raiz.querySelectorAll(TOCA + ', ' + CAMBIA)) {
      if (n >= OPC_MAX) break;
      if (!el.getClientRects().length) continue;
      const e = etiquetaClic(el), z = zonaDe(el, seccion);
      if (!e || (o[z] || []).includes(e)) continue;
      (o[z] = o[z] || []).push(e); n++;
    }
    if (!n) return;
    m[seccion] = hoy;
    localStorage.setItem('lg:opc', JSON.stringify(m));
    contar('clics', { o });
  } catch (e) { /* sin almacenamiento, no se cuenta */ }
}

/**
 * 🎧 CUÁNTO SE ESCUCHA: los minutos que suena de verdad. `suena()` contesta qué está sonando («temas») o `''`. Suma `· minuto temas` y anota en
 * el camino de cada uno cuándo empezó y cuando llega a 10, 30 y 60 minutos. Devuelve cómo dejar de contar
 */
const HITOS = [10, 30, 60];
export function contarMinutos(zona, suena) {
  let ult = Date.now(), junta = 0, total = 0, antes = '';
  const t = setInterval(() => {
    const ya = Date.now(), que = suena(), pasa = Math.min(ya - ult, 70000);
    ult = ya;
    if (que && que !== antes) anotarPaso(zona + ':· suena ' + que, true);
    antes = que;
    if (!que) return;
    junta += pasa;
    while (junta >= 60000) {
      junta -= 60000; total++;
      sumarUso(zona, '· minuto ' + que);
      if (HITOS.includes(total)) anotarPaso(zona + ':· ' + total + ' minutos', true);
    }
  }, 10000);
  return () => clearInterval(t);
}
