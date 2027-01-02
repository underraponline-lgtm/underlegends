// Las cuentas de la página de Eventos: el calendario junto, en qué está cada evento, los textos de día y hora, y lo que
// se repite en sus partes (la escena de un servidor, la lista de grabaciones, los aplausos).
// ⚠️ Los datos son los de siempre (`web/src/liga.js`): acá sólo se ordenan para el dibujo nuevo. Lo que estaba adentro de
// `web/src/eventos.jsx` sin exportar (`formato()`, `miFila()`, `patrones()`, el estado de cada evento) está copiado en chico.
import { useEffect, useRef, useState } from 'react';
import { DIAS, MESES, esSinTitulo, hora, limpio, minutosDelDia, norm, siglaDe, utc } from '../../liga.js';
import { quieto } from '../../anima.js';
export { quieto };
import { fotoSv } from '../../cel.js';

// las escenas de cada servidor que ya están publicadas (`bot/paginas/escenas/`). Sin la suya, queda el color plano
export const ESCENAS = {
  con: ['acad', 'ceu', 'ch', 'chz', 'ddf', 'dds', 'dra', 'dw', 'fds', 'ffa', 'ffs', 'fms', 'fre', 'frz', 'fvs', 'lkr', 'sgr', 'sr', 'ufluc', 'urbf', 'wof'],
};
export const escena = (sv) => { const k = String(sv || '').toLowerCase(); return ESCENAS.con.includes(k) ? fotoSv(k) : ''; };
/** `style` con la escena de fondo, o nada */
export const conEscena = (sv, antes = '') => { const e = escena(sv); return e ? { backgroundImage: antes + "url('" + e + "')" } : undefined; };

export const W = typeof window !== 'undefined' ? window : {};

/**
 * Las direcciones que llevan a una parte de la página (`#/videos/cortos`, `#/eventos/resultados`). `pagina`: el primer tramo;
 * `mapa`: `{ palabra: id }`; `alIr(palabra)`: lo que se deja puesto antes de bajar. Espera a que la parte exista (el catálogo
 * llega después) y, mientras nadie toque la pantalla, la vuelve a poner en su lugar si algo de arriba cambió de alto. Tocar el
 * mismo menú otra vez no cambia la dirección para React: por eso se escucha `lg:dir`, que avisa en cada toque.
 */
export function useBajarA(pagina, mapa, alIr) {
  const ref = useRef(null);
  ref.current = { mapa, alIr };
  useEffect(() => {
    let r = null;
    const suelta = () => { clearInterval(r); r = null; TOCA.forEach((e) => W.removeEventListener(e, suelta)); };
    // el lugar del historial (`lgS`, altura.js): si es el mismo, «atrás» sólo cerró una ventana y la página no se mueve
    let lugar = null;
    const va = () => {
      let l = '';
      try { l = (history.state && history.state.lgS) || ''; } catch (e) { /* sin historial */ }
      if (l && l === lugar) return;
      lugar = l;
      suelta();
      const p = String(W.rutaLG ? W.rutaLG() : location.hash).replace(/^#?\/?/, '').split('?')[0].split('/');
      const id = p[0] === pagina ? ref.current.mapa[p[1]] : '';
      if (!id) return;
      if (ref.current.alIr) ref.current.alIr(p[1]);
      TOCA.forEach((e) => W.addEventListener(e, suelta, { passive: true }));
      let n = 0, y = -1, bajo = false;
      r = setInterval(() => {
        n += 1;
        const h = document.getElementById('inicio-nuevo'), el = h && h.shadowRoot ? h.shadowRoot.getElementById(id) : null;
        // 14 segundos para que aparezca; una vez abajo, 3 más cuidando que no se corra
        if (n > (bajo ? 25 : 120)) { suelta(); return; }
        if (!el) return;
        if (!bajo) { bajo = true; n = 0; }
        const quieta = Math.abs(W.scrollY - y) < 2;
        y = W.scrollY;
        const falta = el.getBoundingClientRect().top - (parseFloat(getComputedStyle(el).scrollMarginTop) || 0);
        const fondo = W.innerHeight + W.scrollY >= document.documentElement.scrollHeight - 2;
        if (quieta && Math.abs(falta) > 4 && !(fondo && falta > 0)) el.scrollIntoView({ behavior: quieto() || n > 8 ? 'auto' : 'smooth', block: 'start' });
      }, 120);
    };
    va();
    W.addEventListener('lg:dir', va);
    return () => { suelta(); W.removeEventListener('lg:dir', va); };
  }, [pagina]);
}
const TOCA = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
export const idMsg = (link) => { const m = /\/(\d{15,22})\/?$/.exec(String(link || '')); return m ? m[1] : ''; };
export const https = (u) => (/^https:\/\//i.test(String(u || '')) ? String(u) : '');
export const pl = (n, a, b) => n + ' ' + (n === 1 ? a : b || a + 's');
/** «a, b y c» («e» antes de i) */
export const ju = (l) => {
  const xs = (l || []).filter(Boolean);
  if (xs.length < 2) return xs[0] || '';
  const u = xs[xs.length - 1];
  return xs.slice(0, -1).join(', ') + (/^h?i(?!e)/i.test(u) ? ' e ' : ' y ') + u;
};
export const mayus = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');
export const mmss = (t) => Math.floor((t || 0) / 60) + ':' + String(Math.floor((t || 0) % 60)).padStart(2, '0');

// ── días, como claves `AAAA-MM-DD`
export const fd = (k) => new Date(k + 'T12:00:00Z');
export const isoK = (d) => d.toISOString().slice(0, 10);
export const diaMas = (k, n) => { const d = fd(k); d.setUTCDate(d.getUTCDate() + n); return isoK(d); };
/** 0 = lunes */
export const dowDe = (k) => (fd(k).getUTCDay() + 6) % 7;
export const lunesDe = (k) => diaMas(k, -dowDe(k));
export const mes3 = (k) => MESES[fd(k).getUTCMonth()].slice(0, 3);
/** «Hoy», «Ayer», «Mañana» o «Lunes 21» */
export const diaCorto = (k, hoyK) => (k === hoyK ? 'Hoy' : k === diaMas(hoyK, -1) ? 'Ayer' : k === diaMas(hoyK, 1) ? 'Mañana'
  : mayus(DIAS[fd(k).getUTCDay()]) + ' ' + fd(k).getUTCDate());
/** «lunes 21 de diciembre» */
export const diaLargo = (k) => DIAS[fd(k).getUTCDay()] + ' ' + fd(k).getUTCDate() + ' de ' + MESES[fd(k).getUTCMonth()];
/** ¿Quien mira eligió 24 horas? Se le pregunta a `hora()`, que es quien respeta su ajuste */
export const es24 = () => !/[ap]\.?\s?m/i.test(hora(new Date(2026, 0, 1, 15, 0)));
/** Una hora del día (en minutos), escrita como el resto de la página: «20:00» o «8 PM» */
export const horaDeMin = (m) => {
  const h = Math.floor(m / 60) % 24, x = m % 60;
  if (es24()) return h + ':' + String(x).padStart(2, '0');
  return (h % 12 || 12) + (x ? ':' + String(x).padStart(2, '0') : '') + (h < 12 ? ' AM' : ' PM');
};
/** «de 16:00 a 18:00» o «de 4 a 6 PM» */
export const tramoHoras = (h) => {
  if (es24()) return h + ':00 a ' + ((h + 2) % 24) + ':00';
  const p = (x) => (x % 24 < 12 ? 'AM' : 'PM'), a = h % 12 || 12, b = (h + 2) % 12 || 12;
  return p(h) === p(h + 2) ? a + ' a ' + b + ' ' + p(h) : a + ' ' + p(h) + ' a ' + b + ' ' + p(h + 2);
};

// ── servidores y formatos
export const nombreSv = (liga, sv) => { const s = (liga.svs || {})[sv] || (liga.tambien || {})[sv] || {}; return limpio(s.nombre || '') || siglaDe(sv); };
export const colorSv = (liga, sv) => ((liga.svs || {})[sv] || {}).color || '#34343a';
export function tintaSobre(hex) {
  const n = parseInt(String(hex || '').replace('#', ''), 16);
  if (!Number.isFinite(n)) return '#fff';
  return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 140 ? '#111' : '#fff';
}
const NUM = { 1: 'uno', 2: 'dos', 3: 'tres', 4: 'cuatro', 5: 'cinco' };
/** «1 vs 1» → «Uno contra uno». Lo que no es un formato (un número suelto, una ronda) queda vacío */
export function formatoTxt(m) {
  const t = String(m || '').trim().replace(/^[\s:;·•\-–—]+/, '');
  if (!t || /^\d+$/.test(t.replace(/\s+/g, ''))) return '';
  if (/^(?:filtros?|octavos|cuartos|semis?|semifinal(?:es)?|final(?:es)?)\b/i.test(t.normalize('NFKC').replace(/[^\p{L}\s]/gu, '').trim())) return '';
  const x = /^[^\p{L}\p{N}]*(\d+)\s*(?:vs|v|x)\s*(\d+)\b\s*(.*)$/iu.exec(t);
  if (!x) return mayus(t);
  const a = NUM[x[1]], b = NUM[x[2]];
  return (a && b ? mayus(a) + ' contra ' + b : x[1] + ' contra ' + x[2]) + (x[3] ? ', ' + x[3].toLowerCase() : '');
}
/** La clave corta de un formato, para contarlos: «1VS1» */
export const formatoClave = (m) => { const x = /(\d+)\s*(?:vs|v|x)\s*(\d+)/i.exec(String(m || '')); return x ? x[1] + 'VS' + x[2] : ''; };

// ── el calendario, junto: lo jugado (la app ya le sumó el tramo viejo, `juntarCalendario()`), lo anunciado y lo cancelado
export function armarCal(liga) {
  const base = liga.d.calendario || [];
  const px = {};
  liga.proximos().forEach((p) => { if (p.link) px[p.link] = p; });
  const out = base.map((c) => Object.assign({}, c, { px: (c.link && px[c.link]) || null }));
  liga.proximos().forEach((p) => {
    if (!out.some((c) => c.link && c.link === p.link)) out.push({ n: p.nombre, sv: p.sv, t: p.cuando, link: p.link, mod: p.modalidad, fut: 1, px: p, sh: p.sin_hora ? 1 : 0 });
  });
  const nom = (c) => c.sv + '|' + limpio(c.n).toLowerCase();
  liga.cancelacionesVisibles().forEach((x) => {
    if (!x.ini || out.some((c) => (x.link && c.link === x.link) || (idMsg(c.link) && idMsg(c.link) === String(x.id)) || (nom(c) === nom(x) && Math.abs(utc(c.t) - utc(x.ini)) < 12 * 3600000))) return;
    out.push({ n: x.n, sv: x.sv, t: new Date(x.ini).toISOString(), link: x.link || '', can: 1 });
  });
  return out.filter((c) => c && c.t && c.sv);
}
const evDe = (c) => ({ link: c.link, t: c.t, sv: c.sv, n: c.n });
/** En qué está cada evento del calendario: `vivo`, `prox`, `pausa`, `cancelado` o `hecho`. La misma regla que la página de hoy */
export function hacerEstado(liga) {
  const ahora = liga.ahora.getTime();
  const vivoS = liga.vivo();
  const term = liga.recienTerminadas();
  const cerca = (a, b) => Math.abs(utc(a) - utc(b)) < 6 * 3600000;
  const mismo = (e, c) => (e.link && e.link === c.link) || (e.sv === c.sv && limpio(e.nombre) === limpio(c.n) && cerca(e.cuando, c.t));
  const termDe = (c) => (c.ll ? null : term.find((x) => x.e && mismo(x.e, c)) || null);
  const memo = new Map();
  const de = (c) => {
    if (c.ll) return 'hecho';
    if (vivoS.some((e) => mismo(e, c))) return 'vivo';
    if (c.can || liga.canceladoCal(c) || liga.esCancelado(evDe(c))) return 'cancelado';
    if (liga.enPausa(evDe(c))) return 'pausa';
    const T = termDe(c);
    const sinHora = !!c.sh && ahora - utc(c.t) < 3 * 3600000 && !T;
    return utc(liga.cuandoDe(evDe(c))).getTime() > ahora || sinHora ? 'prox' : 'hecho';
  };
  const f = (c) => { let e = memo.get(c); if (!e) { e = de(c); memo.set(c, e); } return e; };
  f.termDe = termDe;
  /** la hora que vale (con el atraso avisado) y si se atrasó */
  f.cuando = (c) => liga.cuandoDe(evDe(c));
  f.atrasado = (c) => ((liga.estado(evDe(c)) || {}).tipo === 'atrasado');
  return f;
}
/** La llave en vivo de un evento, si ya la armaron */
export function llaveEnVivo(c) {
  if (!W.llaveDeEvento || !W.VIVO_L) return null;
  try { return W.llaveDeEvento({ cuando: c.t, sv: c.sv, nombre: c.n, link: c.link }, Object.values(W.VIVO_L)) || null; } catch (e) { return null; }
}
/** A dónde se va hoy para anotarse o mirar: el canal de inscripción, la invitación del servidor o el anuncio */
export function aDonde(liga, c, vivo) {
  const px = c.px || {};
  const inv = https(((liga.svs || {})[c.sv] || {}).invita);
  if (!vivo && https(px.ins)) return { url: https(px.ins), que: 'ins' };
  if (inv) return { url: inv, que: 'sv' };
  return https(c.link) ? { url: https(c.link), que: 'anuncio' } : null;
}
export function gcal(liga, c) {
  const t = utc(c.t);
  const f = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(limpio(c.n) + ' · ' + siglaDe(c.sv))
    + '&dates=' + f(t) + '/' + f(new Date(t.getTime() + 2 * 3600000)) + '&details=' + encodeURIComponent(c.link || 'https://underlegends.pages.dev/freestyle-rap/eventos');
}

// ── la llave de un evento
export const llaveDe = (liga, c) => (c && c.ll != null ? (liga.d.llaves || {})[c.ll] || null : null);
/** El nombre que se lee: el del evento, o «Uno contra uno en …» si vino sin título */
export function tituloDe(liga, c, corto) {
  const ll = llaveDe(liga, c);
  const n = ll ? liga.nombreLlave(ll) : (!esSinTitulo(c.n) && limpio(c.n)) || '';
  if (n && !SIN_NOMBRE.test(n)) return n;
  const f = formatoTxt(c.mod || (ll && ll.info && ll.info.mod));
  if (!f) return 'Evento sin nombre';
  return corto ? f : f + ' en ' + nombreSv(liga, c.sv);
}
// lo que no es un nombre: la marca del lector, la plantilla sin llenar y el que sólo dice qué es («Llave 1», «TORNEO»)
export const SIN_NOMBRE = /^\(?\s*sin t[ií]tulo\s*\)?$|^(inserte )?nombre( de la)? compe(tencia)?$|^(la )?llave\s*#?\s*\d*$|^torneo$/i;
/** El nombre que se lee de una llave (o de un evento grabado, con `otro`): nunca «(sin titulo)» */
export function nombreLl(liga, ll, otro, sv) {
  const n = (ll && liga.nombreLlave(ll)) || limpio(otro || '');
  if (n && !SIN_NOMBRE.test(n)) return n;
  const f = formatoTxt(ll && ll.info && ll.info.mod);
  const de = (ll && ll.sv) || sv;
  return f && ll ? f + ' en ' + nombreSv(liga, ll.sv) : de ? 'Evento de ' + nombreSv(liga, de) : 'Evento sin nombre';
}
/** Un lado de una batalla («A», «A, B»), con el nombre de la Liga de cada uno si se sabe quién es */
export const ladoTxt = (liga, s) => String(s || '').split(/\s*[,+&]\s*/).filter(Boolean).map((x) => (liga ? liga.aka(x) : limpio(x))).join(' y ');
/** Las filas de la tabla con ese puesto: `[{n, k, pts}]` con el nombre oficial */
export function conPuesto(liga, ll, puesto) {
  return ((ll && ll.tabla) || []).filter((x) => x[1] === puesto).map((x) => {
    const f = liga.quien(x[0], x[3]);
    return { n: f ? limpio(f.n) : limpio(x[0]), k: f ? f.k : '', pts: Number(x[2]) || 0, crudo: x[0] };
  });
}
export const gano = (xs) => (xs.length > 1 ? 'Ganaron ' : 'Ganó ') + ju(xs.map((x) => x.n));
export function miFila(liga, ll) {
  const yo = liga.yo;
  if (!yo || !ll) return null;
  return (ll.tabla || []).find((r) => (r[3] ? r[3] === yo.k : ((liga.quien(r[0]) || {}).k === yo.k))) || null;
}
/** ¿Aparece esa búsqueda (ya normalizada) en el evento: su nombre, su servidor o alguien de su llave? */
export function pasaBusqueda(liga, c, q) {
  if (!q) return true;
  if (norm(tituloDe(liga, c) + ' ' + nombreSv(liga, c.sv) + ' ' + siglaDe(c.sv) + ' ' + c.sv).includes(q)) return true;
  const ll = llaveDe(liga, c);
  return !!ll && (ll.tabla || []).some((x) => norm(liga.aka(x[0], x[3])).split(' ').some((w) => w.startsWith(q)) || norm(liga.aka(x[0], x[3])).startsWith(q));
}

// ── a qué hora suele haber: lo ya jugado, por día de la semana y hora
const MADRUGADA = 5 * 60;
export function jugados(liga, cal) {
  const ahora = liga.ahora.getTime();
  const out = [];
  cal.forEach((c) => {
    const t = utc(c.t);
    if (!c.sv || c.fut || c.can || isNaN(t) || t.getTime() > ahora) return;
    const k = liga.diaClave(t);
    if (!k) return;
    out.push({ k, sv: c.sv, dow: dowDe(k), m: minutosDelDia(t), c });
  });
  return out;
}
/** Las `n` horas en que más hubo ese día de la semana: `[[hora, servidor que más, cuántos]]`, en orden de reloj */
export function suele(J, dow, n, sv) {
  const h = {};
  J.filter((x) => x.dow === dow && (!sv || x.sv === sv)).forEach((x) => { const k = Math.floor(x.m / 60); (h[k] = h[k] || []).push(x.sv); });
  const orden = (k) => (Number(k) * 60 < MADRUGADA ? Number(k) + 24 : Number(k));
  return Object.keys(h).sort((a, b) => h[b].length - h[a].length).slice(0, n).sort((a, b) => orden(a) - orden(b)).map((k) => {
    const c = {};
    h[k].forEach((s) => { c[s] = (c[s] || 0) + 1; });
    return [Number(k), Object.keys(c).sort((a, b) => c[b] - c[a])[0], h[k].length];
  });
}
/** Al abrir una ventana, el foco va a su botón principal (como en la maqueta), y no a la ✕. Con un formulario adentro no se toca */
export function useFocoPrincipal(ref, cual) {
  useEffect(() => {
    const r = cual && ref.current, b = r && !r.querySelector('input,select') && r.querySelector('.ev-ax-b');
    if (b) b.focus({ preventScroll: true });
  }, [ref, cual]);
}
export const DIAS_PLURAL = ['domingos', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábados'];

// ── las grabaciones: la lista pública (`GET /api/grabados?lista=1`), una vez por visita
let listaP = null;
export function pedirLista() {
  if (!listaP) {
    listaP = fetch('/api/grabados?lista=1', { headers: { accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => (j && j.ok && Array.isArray(j.eventos) ? j.eventos.filter((e) => e && e.ll != null && Number(e.n) > 0) : null))
      .catch(() => null)
      .then((x) => { if (!x) listaP = null; return x; });
  }
  return listaP;
}
/** `null` mientras llega o si no se pudo; si no, `[{ll, ev, nombre, sv, dia, n}]`, lo más nuevo primero */
export function useLista() {
  const [xs, setXs] = useState(null);
  useEffect(() => {
    let vivo = true;
    pedirLista().then((x) => { if (vivo && x) setXs(x.slice().sort((a, b) => String(b.dia || '').localeCompare(String(a.dia || '')) || Number(b.ll) - Number(a.ll))); });
    return () => { vivo = false; };
  }, []);
  return xs;
}

/** Las publicaciones de «campeón» del muro, por llave: de ahí sale a quién se felicita */
export function pubsDe(liga) {
  const m = {};
  (liga.muro || []).forEach((it) => { if (it.tipo === 'campeon' && it.id && it.ll != null && !m[String(it.ll)]) m[String(it.ll)] = it; });
  return m;
}
export const enlaceLlave = (n) => (typeof location !== 'undefined' ? location.origin : '') + (W.urlLG ? W.urlLG('#/llave/' + encodeURIComponent(n)) : '/#/llave/' + encodeURIComponent(n));
export async function copiar(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch (e) { return false; }
}

/** El historial de cada uno (`/api/perfiles`, que pide y guarda la cañería: `window.perfiles()`): `{p, e}` o `null` */
export function usePerfilesLiga() {
  const [p, setP] = useState(() => (W.PERF && W.PERF.p ? W.PERF : null));
  useEffect(() => {
    if (typeof W.perfiles !== 'function') return undefined;
    let vivo = true;
    Promise.resolve(W.perfiles()).catch(() => null).then((d) => { if (vivo && d) setP(d); });
    return () => { vivo = false; };
  }, []);
  return p;
}

// ── una batalla grabada
const RONDA = { dieciseisavos: 'Dieciseisavos', octavos: 'Octavos', cuartos: 'Cuartos', semifinales: 'Semifinal', semifinal: 'Semifinal', tercer: 'Tercer puesto', final: 'Final' };
export const rondaTxt = (r) => RONDA[String(r || '').toLowerCase()] || r || '';
/** «A vs B», con el nombre de la Liga de cada uno si se sabe quién es */
export const vsTxt = (y, liga) => (y.nombres || []).map((n) => ladoTxt(liga, n)).join(' vs ');
