// Lo que comparten las partes de Plazas: cómo se arma lo que contesta `/api/plazas`, las fechas, el logo de una plaza,
// «cómo llegar», agendar y compartir.
//
// ⚠️ QUÉ VES LO DECIDE EL SERVIDOR, no esta página: `/api/plazas` llega ya recortado (las abiertas en `plazas`, las que
// son de Premium en `bloqueadas`, sólo con su ciudad y su punto). Aquí no se esconde ni se destapa nada.
// ⚠️ Las cuentas (la fecha fija, los dos medidores, «cómo llegar», agendar) son las de la página de hoy
// (`web/src/plazas.jsx`, que no las exporta: copiadas). Lo que cambia es el dibujo.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { DIAS, MESES, PAIS, hora, limpio, num } from '../../liga.js';

export const W = typeof window !== 'undefined' ? window : {};
export const quieto = () => !!(W.matchMedia && W.matchMedia('(prefers-reduced-motion:reduce)').matches);
export const TIPO = { plaza: 'Plaza', liga: 'Liga', colectivo: 'Colectivo', torneo: 'Torneo', productora: 'Productora', pro: 'Liga oficial' };
export const GPS_KEY = 'lg:plazas-gps';
export const nomPais = (cc) => PAIS[cc] || String(cc || '').toUpperCase();
export const sin = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const mayus = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');
export const plural = (n, uno, varios) => num(n) + ' ' + (n === 1 ? uno : varios);
export const seguidores = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + ' millones de' : n >= 1e4 ? Math.round(n / 1e3) + ' mil' : num(n));
export const igUrl = (ig) => 'https://www.instagram.com/' + encodeURIComponent(ig) + '/';
export const kmTx = (k) => num(k < 100 ? Math.round(k) : Math.round(k / 10) * 10) + ' km';
export const cercaTx = (k) => (k < 5 ? 'en tu ciudad' : 'a ' + kmTx(k) + ' de ti');

/** La bandera de un país, como en la maqueta (30×20). Un país sin archivo no deja hueco */
export function Ba({ cc }) {
  const [mal, setMal] = useState('');
  if (!/^[a-z]{2}$/.test(cc || '') || mal === cc) return null;
  return <img className="pl-ba" src={'/banderas/g/' + cc + '.webp'} alt={nomPais(cc)} title={nomPais(cc)} width="30" height="20" loading="lazy" decoding="async" onError={() => setMal(cc)} />;
}
/** El botón chico de la maqueta: rosado, o negro con `k`. Con `href` es un enlace que se abre aparte */
export function Bt({ k, href, className, children, ...x }) {
  const c = 'bt n' + (k ? ' k' : '') + (className ? ' ' + className : '');
  return href ? <a className={c} href={href} target="_blank" rel="noopener noreferrer" {...x}>{children}</a> : <button type="button" className={c} {...x}>{children}</button>;
}

/** Hoy en hora del este, `AAAA-MM-DD` (las fechas de los afiches son días, sin hora) */
export function hoyET() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}
const fechaDe = (s) => { const [a, m, d] = String(s).split('-').map(Number); return new Date(Date.UTC(a, m - 1, d)); };
// el lugar que sale de un afiche a veces es una frase entera: eso no es un lugar
const lugarBueno = (l) => {
  const s = String(l || '').trim();
  return s && s.length <= 48 && !/esperamos|inscrip|premio|cupos?\b|\d{1,2}\/\d{1,2}|https?:|@/i.test(s) ? s : '';
};
const mediana = (v) => { const o = v.slice().sort((a, b) => a - b), i = o.length >> 1; return o.length % 2 ? o[i] : (o[i - 1] + o[i]) / 2; };
export function km(a, b) {
  const r = Math.PI / 180, x = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x));
}

/** Las fechas dichas con palabras, contadas desde `hoy` */
export function fechasDe(hoy) {
  const dif = (s) => Math.round((fechaDe(s) - fechaDe(hoy)) / 864e5);
  return {
    dif,
    /** «Hoy», «Mañana», «En 3 días», «En 5 semanas» */
    en: (s) => { const n = dif(s); return n === 0 ? 'Hoy' : n === 1 ? 'Mañana' : n < 31 ? 'En ' + n + ' días' : 'En ' + Math.round(n / 7) + ' semanas'; },
    /** «Hoy», «sáb 26», «16 ene» */
    corta: (s) => { const n = dif(s), f = fechaDe(s); return n === 0 ? 'Hoy' : n === 1 ? 'Mañana' : n < 7 ? DIAS[f.getUTCDay()].slice(0, 3) + ' ' + f.getUTCDate() : f.getUTCDate() + ' ' + MESES[f.getUTCMonth()].slice(0, 3); },
    larga: (s) => { const f = fechaDe(s); return DIAS[f.getUTCDay()] + ' ' + f.getUTCDate() + ' de ' + MESES[f.getUTCMonth()]; },
    hace: (s) => { const n = -dif(s); return n <= 0 ? 'hoy' : n === 1 ? 'ayer' : n < 45 ? 'hace ' + n + ' días' : 'hace ' + Math.round(n / 30) + ' meses'; },
    partes: (s) => { const f = fechaDe(s); return [DIAS[f.getUTCDay()].slice(0, 3), f.getUTCDate(), MESES[f.getUTCMonth()].slice(0, 3)]; },
    /** de viernes a domingo, o lo que quede del fin de semana */
    finde: (s) => { const h = fechaDe(hoy).getUTCDay(), d = dif(s), v = h === 0 || h >= 5 ? 0 : 5 - h, g = h === 0 ? 0 : 7 - h; return d >= v && d <= g; },
  };
}

/**
 * La hora de un afiche («17:30»), que es la del lugar y no se pasa a tu zona, escrita como el resto de la página:
 * de 24 horas o con a. m. y p. m., según tu ajuste (se lee de cómo `hora()` de la Liga escribe una hora cualquiera).
 */
export function horaDe(liga, h) {
  const m = /^(\d{1,2})[:.h](\d{2})/.exec(String(h || '').trim());
  if (!m) return '';
  const x = Math.min(23, +m[1]);
  const muestra = String(hora(new Date(2026, 0, 1, 15, 0)) || '');
  const cola = /\s*[ap]\.?\s?m\.?/i.exec(muestra);
  if (!cola) return x + ':' + m[2];
  return (x % 12 || 12) + (m[2] === '00' ? '' : ':' + m[2]) + cola[0].replace(/[ap]/i, (c) => (x < 12 ? (c === c.toUpperCase() ? 'A' : 'a') : (c === c.toUpperCase() ? 'P' : 'p')));
}

const CIRCUITOS = [['FMS', /^FMS\b/i, 'La Freestyle Master Series: las ligas oficiales de cada país.'],
  ['BDM', /^(BDM|Batalla de Maestros)/i, 'La Batalla de Maestros: el circuito oficial de torneos.'],
  ['DEM', /^DEM\b/i, 'DEM Battles y sus ligas.'],
  ['Otras', /./, 'Otras ligas y torneos oficiales de la región.']];

/**
 * Lo que contestó `/api/plazas`, listo para dibujar: las plazas (`PL`), las ciudades (`CL`, con las tapadas contadas),
 * los países por cantidad (`PAO`), las fechas que vienen (`EV`), los pros (`PO`, `EP`, `CIR`) y las del mes (`mes`).
 */
export function armar(R, hoy) {
  const F = fechasDe(hoy);
  const una = (p, i, pro) => ({ i, pro, ig: p.ig, n: limpio(p.nombre || p.ig) || p.ig, cc: p.cc, ci: p.ciudad || '', t: p.tipo, seg: p.seguidores || 0, ul: p.ultimo || '',
    lat: p.lat, lng: p.lng, lo: p.logo || '', col: /^#[0-9a-f]{6}$/i.test(p.col || '') ? p.col : '#29b298', fi: p.fija && p.fija.dia ? p.fija : null,
    km: R.geo && typeof p.km === 'number' ? p.km : null, ev: [], h: (R.archivo && R.archivo[p.ig]) || [], na: (R.archivo_n && R.archivo_n[p.ig]) || 0 });
  const eventos = (L, por) => (L || []).filter((e) => e && e.fecha >= hoy && por[e.ig])
    .sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : String(a.hora || '99').localeCompare(String(b.hora || '99'))))
    .map((e) => { const p = por[e.ig], x = { p, f: e.fecha, h: e.hora || '', l: lugarBueno(e.lugar), k: e.link || '', a: e.img || '', id: e.ig + e.fecha }; p.ev.push(x); return x; });
  const PL = (R.plazas || []).filter((p) => p && p.ig && PAIS[p.cc] && Number.isFinite(p.lat) && Number.isFinite(p.lng)).map((p, i) => una(p, i, 0));
  const porIg = {};
  PL.forEach((p) => { porIg[p.ig] = p; });
  const EV = eventos(R.eventos, porIg);
  const PO = (R.pros || []).filter((p) => p && p.ig).map((p, i) => una(p, i, 1));
  const porPro = {};
  PO.forEach((p) => { porPro[p.ig] = p; p.cir = CIRCUITOS.findIndex((c) => c[1].test(p.n)); });
  const EP = eventos(R.eventos_pro, porPro);
  // la fecha fija («todos los jueves») cuenta si la plaza no anunció otra
  const prox = (p) => {
    if (p.ev[0]) return p.ev[0];
    if (!p.fi) return null;
    if (p.fe) return p.fe;
    const w = DIAS.indexOf(p.fi.dia);
    if (w < 0) return null;
    const n = (w - fechaDe(hoy).getUTCDay() + 7) % 7, f = new Date(+fechaDe(hoy) + n * 864e5).toISOString().slice(0, 10);
    p.fe = { p, f, h: p.fi.hora || '', l: lugarBueno(p.fi.lugar), k: '', a: '', fija: p.fi.dia, id: p.ig + f };
    return p.fe;
  };
  const CI = {};
  const ciudad = (cc, ci) => { const k = cc + '|' + ci; return CI[k] || (CI[k] = { k, cc, ci, ps: [], bloq: 0, las: [], los: [], km: null }); };
  PL.forEach((p) => { const c = ciudad(p.cc, p.ci); c.ps.push(p); c.las.push(p.lat); c.los.push(p.lng); if (p.km != null && !(c.km <= p.km)) c.km = p.km; });
  (R.bloqueadas || []).forEach((b) => {
    if (!b || !PAIS[b.cc] || !Number.isFinite(b.lat) || !Number.isFinite(b.lng)) return;
    const c = ciudad(b.cc, b.ciudad || ''); c.bloq += 1; c.las.push(b.lat); c.los.push(b.lng);
    if (R.geo && typeof b.km === 'number' && !(c.km <= b.km)) c.km = b.km;
  });
  const CL = Object.values(CI);
  const PA = {};
  CL.forEach((c) => {
    // el punto de la ciudad es la mediana de sus plazas: una sola con el punto mal no se la lleva
    c.lat = mediana(c.las); c.lng = mediana(c.los); delete c.las; delete c.los;
    c.n = c.ps.length + c.bloq;
    c.ps.sort((a, b) => ((prox(a) || {}).f || '9').localeCompare((prox(b) || {}).f || '9') || b.seg - a.seg);
    c.f = c.ps[0] ? (prox(c.ps[0]) || {}).f || '' : '';
    PA[c.cc] = (PA[c.cc] || 0) + c.n;
  });
  const PAO = Object.keys(PA).sort((a, b) => PA[b] - PA[a] || nomPais(a).localeCompare(nomPais(b), 'es'));
  const mes = (R.del_mes || []).filter((x) => x && porIg[x.ig]).slice(0, 5).map((x) => ({ p: porIg[x.ig], f: x.fechas || 0, c: x.campeones || 0, s: x.posts || 0 }));
  const delMes = new Set(mes.map((x) => x.p.ig));
  const POO = PO.slice().sort((a, b) => a.cir - b.cir || b.ev.length - a.ev.length || b.seg - a.seg);
  return { F, hoy, PL, porIg, EV, PO, POO, EP, CIR: CIRCUITOS, prox, CI, CL, PA, PAO, mes, delMes, total: PL.length + (R.bloqueadas || []).length,
    tapadas: (R.bloqueadas || []).length, premium: !!R.premium, radio: R.radio || 150, geo: R.geo && Number.isFinite(R.geo.lat) ? R.geo : null };
}

/** Qué tan activa es (1 a 3), su palabra y por qué. Sale de lo que ya se sabe de ella: no es una nota de cómo se rapea ahí */
export function actividad(M, p) {
  let s = 0;
  const o = [], e = M.prox(p), d = p.ul ? -M.F.dif(p.ul) : 999;
  if (p.ev[0]) { s += 1; o.push('tiene fecha'); } else if (e) { s += 0.75; o.push('va todas las semanas'); }
  if (d <= 7) { s += 1; o.push('publicó esta semana'); } else if (d <= 21) { s += 0.5; o.push('publicó ' + M.F.hace(p.ul)); }
  if (p.na >= 3) { s += 1; o.push(p.na + ' fechas en su historia'); } else if (p.na) s += 0.5;
  if (M.delMes.has(p.ig)) { s += 0.75; o.push('es de las del mes'); }
  const k = s >= 2.5 ? 3 : s >= 1.25 ? 2 : 1;
  return [k, ['', 'Tranquila', 'Activa', 'Muy activa'][k], o.slice(0, 2).join(' y ') || 'hace rato que no anuncia nada'];
}
export function calidad(M, p) {
  const g = p.seg;
  let s = g >= 1e4 ? 2 : g >= 5e3 ? 1.5 : g >= 2e3 ? 1 : g >= 800 ? 0.5 : 0;
  const o = g ? [seguidores(g) + ' seguidores'] : [];
  if (p.na >= 6) s += 1; else if (p.na >= 2) s += 0.5;
  if (p.na >= 2) o.push(p.na + ' fechas hechas');
  if (p.h.some((x) => x.q === 'campeon')) { s += 0.5; o.push('publica a sus campeones'); }
  if (M.delMes.has(p.ig)) s += 0.5;
  if (p.fi) s += 0.25;
  const k = s >= 2 ? 3 : s >= 0.5 ? 2 : 1;
  return [k, ['', 'En crecimiento', 'Sólida', 'Top'][k], o.slice(0, 2).join(' y ') || 'recién empieza'];
}

const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
/** La tinta que se lee sobre el color de una plaza */
export const tintaDe = (col) => (lum(col) > 0.18 ? '#030304' : '#fff');
export const iniciales = (n) => {
  const w = String(n).replace(/[^\p{L}\p{N} ]/gu, '').split(' ').filter((x) => x.length > 2 || /\d/.test(x));
  const a = w[0] || String(n);
  return ((a[0] || '?') + (w[1] ? w[1][0] : a[1] || '')).toUpperCase();
};
/** El logo de una plaza (su foto de Instagram, guardada en R2). Sin logo, o si no carga, sus iniciales sobre su color */
export function Logo({ p, t, r2, lazy = true }) {
  const [mal, setMal] = useState('');
  const src = p.lo && r2 ? r2 + '/' + p.lo : '';
  const s = { width: t, height: t };
  if (src && mal !== src) return <img className="pl-lo" alt="" src={src} width={t} height={t} style={s} loading={lazy ? 'lazy' : undefined} decoding="async" onError={() => setMal(src)} />;
  return <i className="pl-lo pl-mo" aria-hidden="true" style={Object.assign(s, { fontSize: Math.round(t * 0.5), backgroundColor: p.col, color: tintaDe(p.col) })}>{iniciales(p.n)}</i>;
}
/**
 * Un título que se achica hasta entrar en su caja (la caja tiene alto fijo: así nada empuja al resto). Primero con
 * las palabras enteras; partir una palabra es lo último. `max` y `min`: los tamaños entre los que prueba.
 */
/** `suelto`: cuando ya entró, la caja se ajusta a lo que dice (en «Las plazas del mes» el nombre se apoya abajo) */
export function Cabe({ como: T = 'h3', max, min, suelto, className = 'gr', children, ...resto }) {
  const r = useRef(null);
  const [fuentes, setFuentes] = useState(0);
  useEffect(() => {
    let vivo = true, t = 0, ant = W.innerWidth;
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (vivo) setFuentes((n) => n + 1); });
    const f = () => { if (W.innerWidth === ant) return; ant = W.innerWidth; clearTimeout(t); t = setTimeout(() => setFuentes((n) => n + 1), 200); };
    W.addEventListener('resize', f);
    return () => { vivo = false; clearTimeout(t); W.removeEventListener('resize', f); };
  }, []);
  useLayoutEffect(() => {
    const x = r.current;
    if (!x) return;
    x.style.height = '';
    const fin = () => { if (suelto) x.style.height = 'auto'; };
    for (const w of ['normal', '']) {
      x.style.overflowWrap = w;
      for (let t = max; t >= min; t -= 2) {
        x.style.fontSize = t + 'px';
        if (x.scrollHeight <= x.clientHeight + 1 && x.scrollWidth <= x.clientWidth + 1) { fin(); return; }
      }
    }
    fin();
  }, [children, max, min, fuentes, suelto]);
  return <T ref={r} className={className} {...resto}>{children}</T>;
}
/** El afiche de una fecha; sin afiche, el logo de la plaza sobre su color, con el día */
export function Afiche({ e, p, t, r2, M, lazy = true }) {
  const [mal, setMal] = useState('');
  const src = e && e.a && r2 ? r2 + '/' + e.a : '';
  if (src && mal !== src) return <img src={src} alt={'Afiche de ' + p.n} loading={lazy ? 'lazy' : undefined} decoding="async" onError={() => setMal(src)} />;
  return <span className="pl-sa" style={{ backgroundColor: p.col, color: tintaDe(p.col) }}><Logo p={p} t={t} r2={r2} lazy={lazy} />{e ? <b className="gr">{M.F.corta(e.f)}</b> : null}</span>;
}
/** El cuadro amarillo del día: «sáb 26 dic» */
export function Dia({ M, e }) {
  if (!e) return <span className="pl-fg pl-f0"><b>?</b></span>;
  const [a, b, c] = M.F.partes(e.f);
  return <span className="pl-fg"><i>{a}</i><b>{b}</b><i>{c}</i></span>;
}

// ── cómo llegar: sólo el destino, nunca dónde estás tú ──
const MAPAS_KEY = 'lg:mapas';
export const APPS = [['auto', 'Tu app de mapas'], ['google', 'Google Maps'], ['apple', 'Apple Maps'], ['waze', 'Waze']];
export const appGuardada = () => { try { const v = localStorage.getItem(MAPAS_KEY); return APPS.some((x) => x[0] === v) ? v : 'auto'; } catch (e) { return 'auto'; } };
export const guardarApp = (v) => { try { localStorage.setItem(MAPAS_KEY, v); } catch (e) { /* vale para ahora */ } };
export function urlMapa(app, p, lugar) {
  const q = [lugar, p.ci, nomPais(p.cc)].filter(Boolean).join(', ');
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const a = app === 'auto' ? (/iPhone|iPad|iPod|Macintosh/.test(ua) ? 'apple' : 'google') : app;
  if (a === 'apple') return 'https://maps.apple.com/?daddr=' + encodeURIComponent(q);
  if (a === 'waze') return 'https://waze.com/ul?q=' + encodeURIComponent(q) + '&navigate=yes';
  return 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(q);
}

/** La fecha, a tu calendario (un .ics armado en el navegador), con aviso dos horas antes. Sin hora va como día entero */
export function agendar(e) {
  const esc = (t) => String(t || '').replace(/[\\;,]/g, (c) => '\\' + c).replace(/\n/g, '\\n');
  const d = e.f.replace(/-/g, ''), p = e.p;
  const m = /^(\d{1,2})[:.h](\d{2})/.exec(String(e.h || '').trim());
  const p2 = (n) => String(n).padStart(2, '0');
  let ini, fin;
  if (m) {
    const h = Math.min(23, +m[1]), mi = +m[2];
    const t = new Date(Date.UTC(+e.f.slice(0, 4), +e.f.slice(5, 7) - 1, +e.f.slice(8, 10), h + 3, mi));
    ini = 'DTSTART:' + d + 'T' + p2(h) + p2(mi) + '00';
    fin = 'DTEND:' + t.toISOString().slice(0, 10).replace(/-/g, '') + 'T' + p2(t.getUTCHours()) + p2(t.getUTCMinutes()) + '00';
  } else {
    const t = new Date(Date.UTC(+e.f.slice(0, 4), +e.f.slice(5, 7) - 1, +e.f.slice(8, 10) + 1));
    ini = 'DTSTART;VALUE=DATE:' + d;
    fin = 'DTEND;VALUE=DATE:' + t.toISOString().slice(0, 10).replace(/-/g, '');
  }
  const url = e.k || igUrl(p.ig);
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Under Legends//Plazas//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
    'UID:' + p.ig.replace(/[^a-z0-9._-]/gi, '') + '-' + d + '@underlegends.pages.dev',
    'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z', ini, fin,
    'SUMMARY:' + esc(p.n + ' · freestyle'), 'LOCATION:' + esc([e.l, p.ci, nomPais(p.cc)].filter(Boolean).join(', ')),
    'DESCRIPTION:' + esc('El anuncio: ' + url + '\nMás plazas cerca de ti: https://underlegends.pages.dev/freestyle-rap/plazas'), 'URL:' + url,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(p.n + ' en 2 horas'), 'TRIGGER:-PT2H', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
  a.download = 'plaza-' + p.ig.replace(/[^a-z0-9]/gi, '') + '-' + e.f + '.ics';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/** Compartir una plaza: la hoja de tu teléfono o, si no hay, el enlace copiado. Devuelve lo que hay que decir */
export async function compartir(M, p, e) {
  const url = 'https://underlegends.pages.dev/freestyle-rap/plazas';
  const text = p.n + (e ? ', ' + M.F.larga(e.f) : '') + ', en ' + p.ci + '. Plazas cerca de ti, en Under Legends';
  if (navigator.share) {
    try { await navigator.share({ title: p.n, text, url }); return ''; } catch (err) { if (err && err.name === 'AbortError') return ''; }
  }
  try { await navigator.clipboard.writeText(text + ': ' + url); return 'Enlace copiado'; } catch (err) { return 'No se pudo copiar el enlace'; }
}

/** La ubicación guardada en este aparato (la exacta, o la ciudad que escribiste). La exacta vale siete días; la escrita, hasta que la cambies */
export function gpsGuardado() {
  try {
    const g = JSON.parse(localStorage.getItem(GPS_KEY) || 'null');
    return g && (g.mano || Date.now() - g.t < 7 * 864e5) && Number.isFinite(g.lat) && Number.isFinite(g.lng) ? { lat: g.lat, lng: g.lng, mano: !!g.mano, nom: g.nom || '' } : null;
  } catch (e) { return null; }
}
export function guardarGps(g) {
  try { if (g) localStorage.setItem(GPS_KEY, JSON.stringify(Object.assign({ t: Date.now() }, g))); else localStorage.removeItem(GPS_KEY); } catch (e) { /* sirve para esta visita */ }
}
