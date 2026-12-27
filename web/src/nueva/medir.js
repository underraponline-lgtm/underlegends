// Lo que la página cuenta de sí misma, igual que la de hoy (`web/src/App.jsx`): la visita del día, qué secciones se abren
// y «estoy en la página». Nunca quién: el Worker sólo suma, y quién eres lo sabe por tu sesión. Ni los robots ni el
// navegador del dueño. ⚠️ Las listas (`SECC`) y los minutos tienen que ser los de `bot/avisos.js` (`SECC_EV`, `AQUI_MIN`).
import { DUENO } from '../liga.js';
import { noEsGente } from '../errores.js';

const SECC = new Set(['inicio', 'eventos', 'ranking', 'perfil', 'servidor', 'crew', 'pais', 'llave', 'cuenta', 'ajustes', 'inventario']);
const AQUI_MIN = 4;
const post = (ruta, cuerpo) => fetch(ruta, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo), keepalive: true }).catch(() => {});
const hoyET = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());

function esDueno() {
  try { return String((JSON.parse(localStorage.getItem('lg:dc') || 'null') || {}).id || '') === DUENO; } catch (e) { return false; }
}

/** La sección que se cuenta de una ruta: la misma palabra que usa la página de hoy */
export function seccionDe(ruta) {
  const p = ruta.pagina;
  return p === '' ? 'inicio' : p === 'r' ? 'perfil' : p === 'sv' ? 'servidor' : p;
}

/** Una vez por día y por navegador (`lg:secc`). Lo que no está en la lista no se manda */
export function anotarSeccion(k) {
  if (!SECC.has(k)) return;
  try {
    const hoy = hoyET();
    let m = null;
    try { m = JSON.parse(localStorage.getItem('lg:secc') || 'null'); } catch (e) { m = null; }
    if (!m || m.dia !== hoy || !Array.isArray(m.s)) m = { dia: hoy, s: [] };
    if (m.s.includes(k)) return;
    m.s.push(k);
    localStorage.setItem('lg:secc', JSON.stringify(m));
    post('/api/avisos/seccion', { ev: k });
  } catch (e) { /* sin almacenamiento, no se cuenta */ }
}

/** Una visita por día y por navegador, y la primera de la semana (lunes a domingo, hora del este) */
export function anotarVisita() {
  try {
    if (noEsGente() || esDueno()) return;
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
    if (ya) { post('/api/avisos/visita', { sem: 1, ya: 1 }); return; }
    post('/api/avisos/visita', Object.assign(sem ? { sem: 1 } : {}, vu >= -1 && vu <= 400 ? { vu } : {}));
  } catch (e) { /* sin almacenamiento, no se cuenta */ }
}

function codigoPestana() {
  try {
    let k = sessionStorage.getItem('lg:aqui') || '';
    if (!/^[a-z0-9]{10,24}$/.test(k)) {
      k = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
      sessionStorage.setItem('lg:aqui', k);
    }
    return k;
  } catch (e) { return ''; }
}

/**
 * «Estoy en la página»: avisa al abrir, al volver a la pestaña, al irse y cada pocos minutos mientras se ve.
 * `leer()` devuelve la sección de ahora. Devuelve `{ avisar(freno), parar() }`, o `null` si no se cuenta.
 */
export function estoyAqui(leer) {
  if (noEsGente()) return null;
  const k = codigoPestana();
  if (!k) return null;
  let ult = 0;
  const avisar = (freno, fin) => {
    if ((!fin && document.visibilityState !== 'visible') || esDueno() || Date.now() - ult < freno) return;
    ult = Date.now();
    const cuerpo = JSON.stringify({ k, s: leer() });
    try {
      if (fin && navigator.sendBeacon && navigator.sendBeacon('/api/avisos/aqui', new Blob([cuerpo], { type: 'application/json' }))) return;
    } catch (e) { /* sin beacon, con fetch */ }
    fetch('/api/avisos/aqui', { method: 'POST', headers: { 'content-type': 'application/json' }, body: cuerpo, keepalive: true }).catch(() => {});
  };
  avisar(0);
  const t = setInterval(() => avisar(0), AQUI_MIN * 60000);
  const vis = () => (document.visibilityState === 'hidden' ? avisar(15000, true) : avisar(60000));
  document.addEventListener('visibilitychange', vis);
  return { avisar, parar: () => { clearInterval(t); document.removeEventListener('visibilitychange', vis); } };
}
