// Piezas del Lobby que la maqueta trae y la primera pasada dejó afuera: la tira «Última hora», la ronda dibujada de
// «Suena ahora», las plazas con sus ciudades, «Publicaciones» con sus pestañas y carteles, y «Los que mandan» con sus
// seis rankings. El marcado es el de la maqueta (`lobby.html`), con sus mismas clases; los datos, los de la página.
// ⚠️ Sin dato no hay pieza, y nada de aquí es de ejemplo: los comentarios son sólo los que escribió la gente.
import { useEffect, useMemo, useRef, useState } from 'react';
import { PAIS, ksDe, limpio, nombreEv, num, quienMira, siglaDe, utc } from '../../liga.js';
import { useAplausos } from '../../aplausos.js';
import { autorDe, comentar, delHilo, useComentarios } from '../../comentarios.jsx';
import { conCrewsVivas } from '../../crews.js';
import { bajarGlobal, globalListo } from '../../global_datos.js';
import { Bandera, Boton, Cara, Escudo, Foto } from '../piezas.jsx';
import { AltoFijo } from '../alto.jsx';
import { trasAcomodar } from '../medida.js';
import { cercaTx, gpsGuardado, guardarGps, km } from './plazas_util.jsx';
import { miniatura, useCatalogo } from './videos_datos.jsx';
import { pedirLista } from './eventos_util.jsx';
import { useDetalle } from './ligas_util.jsx';
import { EscudoCrew } from './comunidad_util.jsx';
import { quieto } from '../../anima.js';
import { cierreMs } from '../../../../bot/pretemporada.js';
import { enIngles } from '../../idioma.js';

const W = typeof window !== 'undefined' ? window : {};
const mayus = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');
const punto = (s) => (/[.!?»]$/.test(s) ? s : s + '.');
const abrirAfuera = (u) => { if (/^https:\/\//.test(String(u || ''))) W.open(u, '_blank', 'noopener'); };
const y = (xs) => (xs.length > 2 ? xs.slice(0, -1).join(', ') + ' y ' + xs[xs.length - 1] : xs.join(' y '));
const DIA_CORTO = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MES_CORTO = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

// ── última hora: lo que cambió hoy, de a uno. Lo visto no vuelve a salir ese día ──
const hoyET = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
function vistosUH() {
  try { const g = JSON.parse(localStorage.getItem('lg:lobby-uh') || 'null'); return g && g.dia === hoyET() && Array.isArray(g.k) ? g.k : []; } catch (e) { return []; }
}
function verUH(k) {
  try { const a = vistosUH(); if (!a.includes(k)) localStorage.setItem('lg:lobby-uh', JSON.stringify({ dia: hoyET(), k: a.concat([k]) })); } catch (e) { /* vale para esta visita */ }
}
const ligasVivo = () => (window.VIVO && window.VIVO.ligas) || [];
/** Lo que anunció la Liga en los últimos siete días. 🌙 Con la temporada cerrada se va el «Lunes de la Liga» de la semana que ya
 *  pasó: promete multiplicadores que no suman, y el nuevo llega recién el lunes a las 11 AM (30/12/2026) */
function novedadesDe(liga) {
  const fin = liga.pre ? cierreMs(liga.d.fase) || 0 : 0;
  return ((liga.d && liga.d.novedades) || []).filter((x) => x && x.tit && liga.ahora - utc(x.t) < 7 * 864e5 && !(/lunes de la liga/i.test(x.tit) && utc(x.t) < fin));
}
export function UltimaHora({ liga, ir }) {
  const [v0] = useState(vistosUH);
  // 🔴 las batallas de liga de ahora viajan con `/api/avisos/vivo` (`window.VIVO.ligas`), que la página ya pide cada minuto
  const [lv, setLv] = useState(ligasVivo);
  useEffect(() => { const f = () => setLv((x) => { const y = ligasVivo(); return JSON.stringify(x) === JSON.stringify(y) ? x : y; }); window.addEventListener('lg:vivo', f); return () => window.removeEventListener('lg:vivo', f); }, []);
  const O = useMemo(() => {
    const out = [];
    const nom = (n, k) => { const q = liga.quien(n, k); return limpio((q && q.n) || n || ''); };
    lv.forEach((x) => out.push({ k: 'l' + x.l + x.ini + (x.e === 'terminada' ? 't' : ''), sv: x.sv, ir: 'ligas/' + x.l,
      a: x.e === 'terminada' ? (x.gana ? 'Ganó ' + punto(nom(x.gana, x.gana === x.a ? x.ka : x.gana === x.b ? x.kb : '')) : 'Terminó ' + nom(x.a, x.ka) + ' contra ' + punto(nom(x.b, x.kb))) : nom(x.a, x.ka) + ' contra ' + nom(x.b, x.kb) + ', ahora.',
      b: 'En ' + punto(limpio(x.n || 'su liga')) }));
    liga.cancelacionesVisibles().forEach((c) => out.push({ k: 'c' + c.id, sv: c.sv, a: enIngles() ? punto(limpio(c.n || 'An event') + ' was canceled') : 'Se canceló ' + punto(limpio(c.n || 'un evento')), b: '', ir: 'eventos' }));
    liga.pausados().forEach(({ e }) => out.push({ k: 'p' + e.link, sv: e.sv, a: punto(limpio(e.nombre || 'Un evento') + ' está en pausa'), b: '', ir: 'eventos' }));
    novedadesDe(liga).slice(0, 3).forEach((x) => out.push({ k: 'n' + limpio(x.tit), sv: '', a: punto(limpio(x.tit)), b: '', link: x.link || '' }));
    // 🏆 los MES AWARDS abren el 1 a las 6 PM ET y duran tres días; en enero de 2027, hasta el 10 (`bot/mes_awards.py`)
    const hoy = String(liga.diaClave(liga.ahora)), dia = Number(hoy.slice(8, 10)), horaET = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hour12: false, timeZone: 'America/New_York' }).format(new Date(liga.ahora)));
    const hasta = (m) => (m === '2027-01' ? 10 : 4), sig = new Date(Date.UTC(+hoy.slice(0, 4), +hoy.slice(5, 7), 1)), quedan = Math.round((sig - Date.parse(hoy)) / 864e5), mSig = sig.toISOString().slice(0, 7);
    const ult = hasta(hoy.slice(0, 7)); // cierran a las 6 PM ET del último día
    if ((dia < ult || (dia === ult && horaET < 18)) && (dia > 1 || horaET >= 18)) out.push({ k: 'v' + hoy.slice(0, 7), sv: '', a: 'MES AWARDS.', b: 'Ya se vota, hasta el ' + hasta(hoy.slice(0, 7)), ir: 'ligas/awards' });
    else if (quedan <= 6) out.push({ k: 'w' + mSig, sv: '', a: 'MES AWARDS.', b: 'Se vota del 1 al ' + hasta(mSig) + ' de ' + new Intl.DateTimeFormat('es', { month: 'long', timeZone: 'UTC' }).format(sig), ir: 'ligas/awards' });
    const fin = String((liga.d.fase || {}).termina || ''), faltan = fin ? Math.round((Date.parse(fin) - Date.parse(hoy)) / 864e5) : -1;
    if (faltan >= 0 && faltan <= 10) out.push({ k: 't' + fin, sv: '', a: 'La Temporada ' + String(liga.temp || 'T1').replace(/\D/g, '') + ' termina ' + (faltan === 0 ? 'hoy' : 'el ' + new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(fin))) + '.', b: 'Mira cómo vas', ir: 'ranking' });
    return out.filter((o) => !v0.includes(o.k));
  }, [liga, v0, lv]);
  const [i, setI] = useState(0);
  const n = O.length, j = Math.min(i, Math.max(0, n - 1));
  // como en la maqueta: corre sólo con la tira a la vista, se frena con el mouse o el foco encima, lo que no cabe se desliza y la
  // barrita de abajo cuenta lo que falta para la que sigue
  const tira = useRef(null), barra = useRef(null), ani = useRef(null);
  const [vista, setVista] = useState(false);
  useEffect(() => {
    const el = tira.current;
    if (!el || typeof IntersectionObserver === 'undefined') { setVista(true); return undefined; }
    const o = new IntersectionObserver((e) => setVista(e[e.length - 1].isIntersecting), { threshold: 0.9 });
    o.observe(el);
    return () => o.disconnect();
  }, [n > 0]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!n || !vista) return undefined;
    const t = setTimeout(() => verUH(O[j].k), 4000);
    const T = tira.current && tira.current.querySelector('.uh-t'), s = T && T.querySelector('span');
    let dura = 14000;
    if (s) {
      s.classList.remove('la');
      const f = s.offsetWidth + s.offsetLeft - T.offsetLeft + 16 - T.offsetWidth;
      if (f > 4 && !quieto()) {
        const d = Math.max(5, f / 26);
        s.style.setProperty('--x', -f + 'px'); s.style.setProperty('--d', d + 's'); s.classList.add('la');
        dura = Math.max(14000, d * 1000 + 7000);
      }
    }
    if (j < n - 1 && !quieto() && barra.current && barra.current.animate) {
      const a = barra.current.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: dura });
      ani.current = a; a.onfinish = () => setI(j + 1);
    }
    return () => { clearTimeout(t); if (ani.current) { ani.current.onfinish = null; ani.current.cancel(); ani.current = null; } };
  }, [O, j, n, vista]);
  const frena = () => { if (ani.current) ani.current.pause(); }, sigue = () => { if (ani.current && ani.current.playState === 'paused') ani.current.play(); };
  if (!n) return null;
  const o = O[j], ult = j === n - 1;
  const abrir = () => { const u = String(o.link || ''); if (o.ir) ir(o.ir); else if (/^#\//.test(u)) ir(u); else if (u) abrirAfuera(u); else ir('publicaciones'); };
  return (
    <section className="uh" aria-label="Última hora" ref={tira} onPointerEnter={(e) => { if (e.pointerType === 'mouse') frena(); }} onPointerLeave={sigue} onFocus={frena} onBlur={sigue}><div className="an">
      <div className="uh-l co" id="uhl" key={o.k}><b id="uhb">Última hora</b>
        <button type="button" className="uh-t" id="uht" onClick={abrir}>
          {o.sv ? <Escudo sv={o.sv} t={36} /> : <img src="/ul-192.webp" alt="" />}
          <span><b>{o.a}</b>{o.b ? ' ' + o.b : ''}</span>
        </button>
        <button type="button" className="uh-c" id="uhc" aria-label="Ver la siguiente noticia" disabled={ult} onClick={() => { verUH(o.k); setI(j + 1); }}>{ult ? (n > 1 ? 'Última' : '') : (j + 1) + ' de ' + n}</button>
        <i aria-hidden="true" ref={barra} />
      </div>
    </div></section>
  );
}

// ── la ronda de «Suena ahora»: una silueta por cada uno en la llamada (hasta siete) y tu puesto, vacío, en el medio ──
const CU = {
  a: 'M2 172c0-36 10-50 30-58-7-20-9-46-6-68C30 20 44 7 61 7s31 13 34 39c3 22 1 48-6 68 20 8 30 22 30 58z',
  b: 'M2 172c0-40 13-55 44-62 2-6 2-13 1-21-8-7-13-19-14-33-4-1-5-9-2-13C31 20 44 8 61 8c15 0 27 9 31 24l14 5c6 2 5 9-1 9l-13-1c4 2 3 11-1 12-1 14-6 25-13 32-1 8-1 15 1 21 27 7 39 22 39 62z',
  c: 'M0 172c0-38 10-56 31-67-9-12-12-30-9-50C26 27 44 7 61 6c18 0 35 20 39 48 3 21-1 39-10 51 20 11 30 29 30 67z',
  d: 'M2 172c0-40 13-55 44-62 2-6 2-12 1-20-8-6-13-17-14-29-5-2-5-15 0-18 0-21 11-35 27-35 17 0 28 14 28 35 5 3 5 16 0 18-1 12-6 23-14 29-1 8-1 14 1 20 28 7 41 22 41 62z',
  e: 'M2 172c0-40 13-55 44-62 2-6 2-13 1-21-8-7-13-18-15-32-8-2-9-27 0-29C35 13 46 5 61 5s26 8 30 23c8 2 8 27-1 29-1 14-6 25-14 32-1 8-1 15 1 21 28 7 41 22 41 62z',
};
const LI = {
  a: 'M42 24c-6 26-6 58-1 92M52 14c-4 32-4 68-1 104M61 11v110M70 14c4 32 4 68 1 104M80 24c6 26 6 58 1 92',
  b: 'M31 44c18 6 42 6 61 0M61 8c-3 12-4 24-4 38M50 88c6 5 16 5 23 0M46 112c10 8 22 8 33 0',
  c: 'M31 105c8 17 50 18 59 0M61 7c-5 28-6 62-1 108M36 48c-4 20-2 40 6 54M86 48c4 20 2 40-6 54M14 134c6 10 8 22 8 38M106 134c-6 10-8 22-8 38',
  d: 'M32 43h56M33 61h54M42 44v16M52 44v16M62 44v16M72 44v16M81 44v16M46 112c10 8 22 8 33 0',
  e: 'M37 34C37 17 48 11 61 11s24 6 24 23M37 34v20M85 34v20M50 88c6 5 16 5 23 0M46 112c10 8 22 8 33 0',
};
// [forma, --x, --w, --z, margen de abajo, mira al otro lado, puede hablar]
const GENTE = [['a', '4%', 164, 1, 26, 0, 0], ['b', '18%', 182, 3, 2, 1, 1], ['c', '31%', 176, 2, 16, 0, 0], ['d', '68%', 178, 2, 20, 0, 0],
  ['c', '82%', 182, 3, 0, 1, 1], ['e', '95%', 176, 2, 22, 0, 1], ['b', '41%', 136, 0, 44, 0, 0]];
const ORDEN = [6, 2, 3, 1, 4, 0, 5];
export function Rueda({ gente = 0, hablan = 0, yo }) {
  const se = ORDEN.slice(0, Math.max(0, Math.min(7, gente)));
  let voz = Math.max(0, hablan);
  return (
    <div className="rue" id="rue" aria-hidden="true">
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true"><defs>
        <linearGradient id="rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffd98a" /><stop offset=".45" stopColor="#d98a1c" stopOpacity=".75" /><stop offset=".85" stopColor="#d98a1c" stopOpacity="0" /></linearGradient>
        <linearGradient id="cue" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4a2a0a" /><stop offset=".3" stopColor="#1c0e04" /><stop offset=".7" stopColor="#080402" /></linearGradient>
      </defs></svg>
      {gente > 0 ? (
        <div>{GENTE.map(([f, x, w, z, mb, es, so], i) => {
          const esta = se.includes(i), habla = esta && so && voz > 0;
          if (habla) voz -= 1;
          return (
            <svg key={i} viewBox="0 0 120 172" className={[es ? 'es' : '', esta ? '' : 'au'].filter(Boolean).join(' ') || undefined} style={{ '--x': x, '--w': w + 'px', '--z': z, marginBottom: mb + 'px' }}>
              <path className="cu" d={CU[f]} /><path className="li" d={LI[f]} />
              {habla ? <g className="so"><rect x="50" y="-24" width="5" height="17" rx="2" /><rect x="58" y="-24" width="5" height="17" rx="2" /><rect x="66" y="-24" width="5" height="17" rx="2" /></g> : null}
            </svg>
          );
        })}</div>
      ) : null}
      <div className="tup" style={{ '--x': '50%', '--w': '186px' }}>
        <svg viewBox="0 0 120 172"><path className="cu" d={CU.c} /></svg>
        {yo && yo.clave ? <Cara k={yo.clave} n={yo.n} t={0} /> : null}
        <b>Tu puesto</b>
      </div>
    </div>
  );
}

// ── rapea en la calle: SÓLO lo que tienes cerca (Dlx, 28 y 29/12/2026: «únicamente lo que está cerca de ti»), con el día en negro.
// Primero las que tienen fecha y después las que no, como en la maqueta; a más de `CERCA` km no se dibuja nada y se dice. Desde dónde: la
// ubicación que diste, o la zona de tu conexión (`geo` de `/api/plazas`, la misma que usa Plazas). El permiso se pide sólo si lo tocas ──
const CERCA = 300;
export function Plazas({ liga, ir, d }) {
  const [ciu, setCiu] = useState('');
  const [cerca, setCerca] = useState(true);
  const [gps, setGps] = useState(() => gpsGuardado());
  const [pide, setPide] = useState('');
  const zona = d && d.geo && Number.isFinite(d.geo.lat) && Number.isFinite(d.geo.lng) ? d.geo : null;
  const yo = gps || zona;
  const todas = useMemo(() => {
    if (!d) return [];
    const hoy = liga.diaClave(liga.ahora);
    const por = {};
    (d.plazas || []).forEach((p) => { if (p && p.ig) por[p.ig] = p; });
    return (d.eventos || []).filter((e) => e && /^\d{4}-\d{2}-\d{2}$/.test(String(e.fecha || '')) && e.fecha >= hoy && por[e.ig])
      .sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0))
      .map((e) => { const p = por[e.ig]; return { e, p, hoy: e.fecha === hoy, km: yo && Number.isFinite(p.lat) && Number.isFinite(p.lng) ? km(yo, p) : null }; });
  }, [d, liga, yo]);
  const ciudades = useMemo(() => {
    const n = {}, k = {};
    todas.forEach(({ p, km: x }) => { const c = limpio(p.ciudad || ''); if (c) { n[c] = (n[c] || 0) + 1; k[c] = Math.min(k[c] === undefined ? Infinity : k[c], x === null ? Infinity : x); } });
    return Object.keys(n).sort((a, b) => (k[a] === k[b] ? 0 : k[a] - k[b]) || n[b] - n[a] || a.localeCompare(b)).slice(0, 4);
  }, [todas]);
  // las que quedan cerca y todavía no anunciaron fecha, las más activas primero
  const sinFecha = useMemo(() => {
    if (!d || !yo) return [];
    const con = new Set(todas.map((x) => x.p.ig)), hace = (p) => (liga.ahora - new Date((p.ultimo || '2000-01-01') + 'T12:00:00Z').getTime()) / 864e5;
    return (d.plazas || []).filter((p) => p && p.ig && !con.has(p.ig) && Number.isFinite(p.lat) && Number.isFinite(p.lng) && hace(p) < 120)
      .map((p) => ({ e: { ig: p.ig, fecha: '' }, p, km: km(yo, p) })).filter((x) => x.km <= CERCA).sort((a, b) => a.km - b.km).slice(0, 4);
  }, [d, liga, yo, todas]);
  if (!d || !(d.plazas || []).length) return null;
  const pais = liga.yo && liga.yo.cc ? String(liga.yo.cc).toLowerCase() : '';
  const desde = !ciu && cerca && !!yo;
  // de cada plaza, su próxima fecha: si no, la de al lado llenaba las cuatro
  const una = (L) => L.filter((x, i) => L.findIndex((y) => y.e.ig === x.e.ig) === i);
  const deCiudad = (c) => todas.filter(({ p }) => limpio(p.ciudad || '') === c).slice(0, 4);
  let filas = ciu ? deCiudad(ciu)
    : yo ? una(todas).filter((x) => x.km !== null && x.km <= CERCA).concat(sinFecha)
      : una(todas).filter(({ p }) => pais && p.cc === pais);
  filas = filas.slice(0, 4);
  const pedir = () => {
    setCiu('');
    if (gps) { setCerca((v) => !v || !!ciu); return; }
    setCerca(true);
    if (!navigator.geolocation) { setPide('no'); return; }
    setPide('va');
    navigator.geolocation.getCurrentPosition((x) => {
      const g = { lat: Math.round(x.coords.latitude * 100) / 100, lng: Math.round(x.coords.longitude * 100) / 100 };
      guardarGps(g); setGps(g); setPide('');
    }, () => setPide('no'), { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 });
  };
  const nota = pide === 'va' ? 'Buscando dónde estás' : pide === 'no' ? 'No pudimos ver tu ubicación. ' + (zona ? 'Vamos por tu conexión.' : 'Elige una ciudad.')
    : ciu ? '' : !yo ? (filas.length ? 'Las de tu país. Toca «Cerca de mí» y ves las de tu zona.' : 'Toca «Cerca de mí» y te mostramos las de tu zona.')
      : !filas.length ? '' : gps ? '' : 'Por tu conexión, más o menos.';
  // `hueco`: la misma fila sin el logo, escondida, para guardar el alto de la ciudad más larga
  const fila = ({ e, p, hoy, km: k }, hueco) => {
    const [a, m, dd] = (e.fecha || '2026-01-01').split('-').map(Number);
    const sem = new Date(Date.UTC(a, m - 1, dd)).getUTCDay();
    const donde = [e.hora === '23:59' ? '' : e.hora, e.lugar || p.ciudad].filter(Boolean).map((x) => limpio(String(x))).join(', ');
    const logo = /^https:\/\//.test(String(p.logo || ''));
    return (
      <li key={e.ig + e.fecha}><button type="button" onClick={() => ir('plazas/' + encodeURIComponent(e.ig))}>
        <span className={'fec' + (!e.fecha ? ' no' : hoy ? ' ya' : '')}>{!e.fecha ? <b>Sin<br />fecha</b> : hoy ? <b>Hoy</b> : <>{DIA_CORTO[sem]}<b>{dd}</b>{MES_CORTO[m - 1]}</>}</span>
        <span className="inf"><b>{limpio(p.nombre || '')}</b><small>{donde}</small>{k !== null ? <strong>{mayus(cercaTx(k).replace(' de ti', ''))}</strong> : PAIS[p.cc] ? <strong>{PAIS[p.cc]}</strong> : null}</span>
        {!logo ? null : hueco ? <i className="log" /> : <Foto className="log" src={p.logo} />}
      </button></li>
    );
  };
  // nadie cerca todavía: el lugar de la lista lo dice y lleva al mapa, y elegir una ciudad no mueve lo de abajo
  const sinNada = !filas.length && !ciu;
  const nada = (
    <div className="lb-pln" role="status">
      <span><b>{yo ? 'Cerca de ti, todavía ninguna' : '¿Dónde rapeas?'}</b>
        {pide === 'va' ? 'Buscando dónde estás.' : pide === 'no' ? 'No pudimos ver tu ubicación. Elige una ciudad o abre el mapa.' : yo ? 'Elige una ciudad o mira en el mapa dónde se rapea.' : 'Dinos tu zona y te mostramos las plazas que te quedan cerca.'}</span>
      {yo || pide === 'no' ? <Boton tono="m" chico onClick={() => ir('plazas')}>Abrir el mapa</Boton> : <Boton tono="m" chico cargando={pide === 'va'} onClick={pedir}>Ver mi zona</Boton>}
    </div>
  );
  const lista = (n, L, hueco) => <>{n ? <p className="lb-plz" role={hueco ? undefined : 'status'}>{n}</p> : null}<ul>{L.map((x) => fila(x, hueco))}</ul></>;
  return (
    <section className="pla pap cla" aria-label="Rapea en la calle">
      <i className="ras" style={{ top: -43 }} />
      <div className="an">
        <div className="fil2"><h2>Rapea en la calle</h2><button type="button" className="lk" onClick={() => ir('plazas')}>Ver el mapa</button></div>
        <div className="ciu" id="ciu" role="group" aria-label="Desde dónde">
          <button type="button" className="ubi" id="ubi" aria-pressed={desde} onClick={pedir}>
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a7.500 7.500 0 0 0-7.500 7.500C4.500 15 12 22 12 22s7.500-7 7.500-12.500A7.500 7.500 0 0 0 12 2m0 10.300a2.800 2.800 0 1 1 0-5.600 2.800 2.800 0 0 1 0 5.600" /></svg><span>Cerca de mí</span>
          </button>
          {ciudades.length ? <span className="ocu">o elige una ciudad</span> : null}
          {ciudades.map((c) => <button key={c} type="button" aria-pressed={ciu === c} onClick={() => setCiu(ciu === c ? '' : c)}>{c}</button>)}
        </div>
        <AltoFijo justo className="lb-fij" otras={ciudades.map((c) => lista(pide ? nota : '', deCiudad(c), true))}>{sinNada ? nada : lista(nota, filas)}</AltoFijo>
      </div>
      <i className="ras ab" style={{ bottom: -43 }} />
    </section>
  );
}

// ── publicaciones: lo último, en carteles. Cada uno con lo que la gente le escribió ──
const FELICITA = { campeon: 1, rango: 1, caza: 1, sobrevivio: 1, pase: 1, sorteo: 1, ligahito: 1, mesaward: 1, podio: 1, top10: 1, subio: 1, racha: 1, svtop: 1 };
const RAPIDAS = ['Merecido', 'Qué nivel', 'No lo vi venir', 'Quiero cruzarte'];
const FUEGO = 'M12.6 1.500c.7 4-3.9 5.900-4.200 10.200-1-.6-1.600-1.700-1.700-3C4.800 10.500 4 12.500 4 14.600a8 8 0 0 0 16 0c0-5-4.600-7-7.400-13.100zM12 20.500a3.300 3.300 0 0 1-3.300-3.300c0-2.200 2.300-3 2.900-5.200 1.900 1.300 3.700 3 3.700 5.200A3.300 3.300 0 0 1 12 20.500z';
const aTarjeta = (s) => String(s || '').replace(/\bcartas\b/g, 'tarjetas').replace(/\bcarta\b/g, 'tarjeta');

/** Lo que dijo la gente en una publicación: sólo comentarios de verdad, los tres últimos */
// una llave que nadie nombró («Llave 1», «la llave #848») no abre la fila
const SIN_NOMBRE = /^(sin título|(la )?llave #?\s*\d+)$/i;
function Dichos({ liga, it }) {
  const hilo = delHilo(it, liga.ahora).filter((c) => c.et === 'v' && c.tx).slice(-3);
  if (!hilo.length) return null;
  return <ul className="hil">{hilo.map((c) => <Dicho key={c.id} liga={liga} c={c} />)}</ul>;
}
/** Un comentario. El tuyo recién publicado (diez minutos) dice «Tú» y se puede deshacer, que es borrarlo de verdad */
function Dicho({ liga, c }) {
  const E = useComentarios();
  const yo = quienMira().dc, mio = !!(yo && yo.clave && c.k === yo.clave), t = Number(c.t) || utc(c.t);
  const nuevo = mio && !!c.c && Math.abs(Date.now() - t) < 6e5;
  const [va, setVa] = useState(false);
  const quita = async () => {
    if (va || !W.conCuenta) return;
    setVa(true);
    let j = null;
    try { j = await W.conCuenta('/api/avisos/comentario-borrar', { c: c.c }, 'p'); } catch (e) { j = null; }
    setVa(false);
    if (j && j.ok) { E.mios.borrados = Object.assign({}, E.mios.borrados, { [c.c]: 1 }); E.oyentes.forEach((f) => f()); }
  };
  return (
    <li className={nuevo ? 'mio' : undefined}><Cara k={c.k} n={c.n} t={0} /><p><b>{nuevo ? 'Tú' : autorDe(liga, c)}</b>{limpio(c.tx)}</p>
      {nuevo ? <button type="button" className="des" disabled={va} onClick={quita}>Deshacer</button> : null}</li>
  );
}
function Fuego({ it, A, de }) {
  if (!it.id || !FELICITA[it.tipo]) return null;
  const n = Number(A.cu[it.id] || 0), mio = !!A.mios[it.id];
  return (
    <button type="button" className="fue" aria-pressed={mio} aria-label={'Darle fuego a ' + de} disabled={!!A.va[it.id]}
      onClick={() => { if (!quienMira().dc) { if (W.urlLogin) location.href = W.urlLogin('s'); return; } if (W.felicitar) W.felicitar(it.id); }}>
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={FUEGO} /></svg><span>{n ? num(n) : ''}</span>
    </button>
  );
}
/** «Comentar»: las respuestas rápidas y el renglón para escribir, en el mismo sitio */
function Escribir({ it, de }) {
  const [abierto, setAbierto] = useState(false);
  const [va, setVa] = useState(false);
  const [msg, setMsg] = useState('');
  const campo = useRef(null);
  if (!it.id) return null;
  const mandar = async (tx) => {
    if (va) return;
    if (!String(tx || '').trim()) { if (campo.current) campo.current.focus(); return; }
    if (!quienMira().dc) { if (W.urlLogin) location.href = W.urlLogin('s'); return; }
    setVa(true); setMsg('');
    const r = await comentar(it, String(tx).trim()).catch(() => ({ ok: false, msg: '' }));
    setVa(false);
    if (r && r.ok) { if (campo.current) campo.current.value = ''; setAbierto(false); } else setMsg((r && r.msg) || 'No se pudo: prueba de nuevo.');
  };
  const id = 'e-' + String(it.id).replace(/[^\w-]/g, '');
  return (
    <>
      <button type="button" className="cmt" aria-expanded={abierto} onClick={() => setAbierto((v) => !v)}>{abierto ? 'Cerrar' : 'Comentar'}</button>
      <div className="esc" hidden={!abierto}>
        <div className="rap">{RAPIDAS.map((t) => <button key={t} type="button" disabled={va} onClick={() => mandar(t)}>{t}</button>)}</div>
        <form onSubmit={(e) => { e.preventDefault(); mandar(campo.current && campo.current.value); }}>
          <label className="ocu" htmlFor={id}>Tu comentario para {de}</label>
          <input id={id} ref={campo} maxLength={140} placeholder="O escríbelo tú" autoComplete="off" />
          <button type="submit" className="env" disabled={va}>Enviar</button>
        </form>
        {msg ? <p role="status">{msg}</p> : null}
      </div>
    </>
  );
}

export function Publicaciones({ liga, ir, sinVid, sinGente }) {
  const [f, setF] = useState('');
  const com = useComentarios().por;
  const A = useAplausos();
  const cat = useCatalogo(liga);
  const muro = useMemo(() => {
    if (!liga.muroListo || sinGente) return { cam: null, gente: [], flyers: [] };
    const con = (k, c) => !!(k && liga.T[k] && (liga.T[k].c || []).includes(c));
    let cam = null, camHabla = false;
    const gente = [], flyers = [];
    for (const it of liga.muroLimpio()) {
      if (!it) continue;
      const ks0 = ksDe(it);
      const fs = (it.quien || []).map((n, i) => liga.quien(n, ks0[i]));
      const ks = Array.from({ length: Math.max(ks0.length, fs.length) }, (_, i) => ks0[i] || (fs[i] && fs[i].k) || '').filter(Boolean);
      const ns = (it.quien || []).map((n, i) => (fs[i] ? limpio(fs[i].n) : limpio(n))).filter(Boolean);
      // el cartel grande es el último campeón con comentarios; si ninguno de los últimos tiene, el último
      if (it.tipo === 'campeon' && !camHabla && ks.some((k) => con(k, 'temporada')) && !SIN_NOMBRE.test(nombreEv(it.ev, it.ll))) {
        const habla = delHilo(it, liga.ahora).some((c) => c.et === 'v' && c.tx);
        if (!cam || habla) { cam = { it, ks: ks.filter((k) => con(k, 'temporada')).slice(0, 3), ns }; camHabla = habla; continue; }
      }
      if (it.tipo === 'flyer' && it.img && flyers.length < 4) { flyers.push(it); continue; }
      if (gente.length >= 4 || !ks.length || !FELICITA[it.tipo] && it.tipo !== 'tarjeta') continue;
      const carta = it.tipo === 'tarjeta' && con(ks[0], it.carta) ? it.carta : it.tipo === 'rango' && con(ks[0], 'competitivo') ? 'competitivo' : con(ks[0], 'temporada') ? 'temporada' : '';
      if (!carta) continue;
      let x = null;
      try { x = liga.itemMuro(it); } catch (e) { x = null; }
      if (!x || !x[1]) continue;
      // «Soulb pasa a rango C» → el nombre arriba y lo que hizo abajo
      const nom = y(ns) || limpio((liga.T[ks[0]] || {}).n || '');
      let que = aTarjeta(String(x[1]));
      if (nom && que.indexOf(nom) === 0) que = mayus(que.slice(nom.length).trim());
      gente.push({ it, k: ks[0], carta, nom, que });
    }
    return { cam, gente, flyers };
  }, [liga, com, sinGente]); // eslint-disable-line react-hooks/exhaustive-deps
  const videos = useMemo(() => {
    const L = sinVid ? [] : cat.liga || [];
    return { largos: L.filter((x) => !x.co).slice(0, 3), corto: L.find((x) => x.co) || null };
  }, [cat.liga, sinVid]);
  const llaves = useMemo(() => liga.llavesPorFecha().filter((ll) => liga.campeon(ll).length && !SIN_NOMBRE.test(liga.nombreLlave(ll))).slice(0, 3), [liga]);
  // 🎧 qué eventos se grabaron: la lista se pide al acercarse a «Así terminaron», no al cargar
  const [grab, setGrab] = useState(null);
  const res = useRef(null);
  useEffect(() => {
    const el = res.current;
    if (!el || grab || typeof IntersectionObserver === 'undefined') return undefined;
    const o = new IntersectionObserver((es) => {
      if (!es.some((e) => e.isIntersecting)) return;
      o.disconnect();
      pedirLista().then((x) => { if (x) setGrab(x.map((e) => String(e.ll))); });
    }, { rootMargin: '300px' });
    o.observe(el);
    return () => o.disconnect();
  }, [grab, llaves.length]);
  // la fila empieza por el principio: al llegar los videos entran carteles en el medio y el navegador la corría sola
  const fila = useRef(null), tocada = useRef(false);
  useEffect(() => { if (tocada.current) return undefined; return trasAcomodar(fila.current, () => { if (fila.current && !tocada.current && fila.current.scrollLeft) fila.current.scrollLeft = 0; }); });
  const [mas, setMas] = useState([false, true]);
  const mide = () => {
    const u = fila.current;
    if (!u) return;
    const a = u.scrollLeft > 8, b = u.scrollLeft + u.clientWidth < u.scrollWidth - 8;
    setMas((m) => (m[0] === a && m[1] === b ? m : [a, b]));
  };
  useEffect(() => trasAcomodar(fila.current, mide), [muro, videos, f]);
  const corre = (d) => { tocada.current = true; if (fila.current) fila.current.scrollBy({ left: d * 500, behavior: quieto() ? 'auto' : 'smooth' }); };
  const { cam, gente, flyers } = muro;
  if (!cam && !gente.length && !flyers.length && !videos.largos.length && !llaves.length) return null;
  const hay = { l: flyers.length > 0, v: videos.largos.length > 0 || !!videos.corto, r: !!cam || gente.length > 0 || llaves.length > 0 };
  const ve = (t) => !f || f === t;
  const post = ({ it, k, carta, nom, que }, i) => (
    <article className="pos" style={{ '--i': i }} key={it.id || k + i}>
      <button type="button" className="car" onClick={() => ir('r/' + encodeURIComponent(k))}><Foto src={liga.cartaUrl(k, carta, true)} alt={'La tarjeta de ' + nom} /></button>
      <div>
        <h3>{nom}</h3>
        <p className="que">{que}</p>
        <Dichos liga={liga} it={it} />
        <div className="acc2"><Fuego it={it} A={A} de={nom} /><Escribir it={it} de={nom} /></div>
      </div>
    </article>
  );
  const afiche = (it, an2) => {
    const nom = limpio(it.ln || '') || siglaDe(it.sv);
    return (
      <li className={'pg' + (an2 ? ' an2' : '')} key={'pg' + (it.id || it.img)} hidden={!ve('l')}>
        <button type="button" className="afi" onClick={() => ir('ligas/' + encodeURIComponent(it.liga || ''))}>
          <Foto src={it.img} alt={limpio(it.tit || nom)} onLoad={(e) => { const m = e.currentTarget; if (m.naturalHeight) m.closest('li').style.setProperty('--a', (m.naturalWidth / m.naturalHeight).toFixed(3)); }} />
        </button>
        <p><Escudo sv={it.sv} t={44} className="log" /><span><b>{nom}</b>{[limpio(it.tit || ''), mayus(liga.cuando(it.t) || '')].filter(Boolean).join('. ')}</span></p>
      </li>
    );
  };
  const video = (x, cls, i) => (
    <button type="button" className={'vi' + cls} style={i ? { '--i': i } : undefined} key={x.i} onClick={() => ir('videos/' + encodeURIComponent(x.i))}>
      <img src={miniatura(x.i, x.co ? 'alta' : 'grande')} alt="" loading="lazy" /><span>{x.t}</span>
    </button>
  );
  return (
    <section className="pub"><div className="an">
      <div className="fil2"><h2>Publicaciones</h2><button type="button" className="lk" onClick={() => ir('publicaciones')}>Ver todo</button></div>
      <div className="pf" id="pf" role="group" aria-label="Qué quieres ver">
        <button type="button" aria-pressed={f === ''} onClick={() => setF('')}>Todo</button>
        {hay.l ? <button type="button" aria-pressed={f === 'l'} onClick={() => setF('l')}>Ligas</button> : null}
        {hay.v ? <button type="button" aria-pressed={f === 'v'} onClick={() => setF('v')}>Videos</button> : null}
        {hay.r ? <button type="button" aria-pressed={f === 'r'} onClick={() => setF('r')}>Raperos</button> : null}
      </div>
      <div className="plf" hidden={!mas[0] && !mas[1]}>
        <button type="button" aria-label="Publicaciones anteriores" disabled={!mas[0]} onClick={() => corre(-1)}><i /></button>
        <button type="button" className="si" aria-label="Más publicaciones" disabled={!mas[1]} onClick={() => corre(1)}><i /></button>
      </div>
      <ul className="pl" id="pl" ref={fila} onScroll={mide} onPointerDown={() => { tocada.current = true; }} onWheel={() => { tocada.current = true; }} onKeyDown={() => { tocada.current = true; }}>
        {cam ? (
          <li className="pz" hidden={!ve('r')}>
            <article className="pos">
              <button type="button" className="tr" aria-label={'Ver la llave de ' + nombreEv(cam.it.ev, cam.it.ll)} onClick={() => ir(cam.it.ll != null ? 'llave/' + encodeURIComponent(cam.it.ll) : 'publicaciones')}>
                {cam.ks.map((k) => <Foto key={k} src={liga.cartaUrl(k, 'temporada', true)} />)}
              </button>
              <div className="cq">
                <h3 className="gr">{cam.ns.length > 1 ? 'Se llevaron ' : 'Se llevó '}{nombreEv(cam.it.ev, cam.it.ll)}</h3>
                <p>{y(cam.ns)}{cam.it.sv && liga.svs[cam.it.sv] ? ', en ' + limpio(liga.svs[cam.it.sv].nombre || siglaDe(cam.it.sv)) : ''}</p>
              </div>
              <Dichos liga={liga} it={cam.it} />
              <div className="acc2"><Fuego it={cam.it} A={A} de={nombreEv(cam.it.ev, cam.it.ll)} /><Escribir it={cam.it} de={nombreEv(cam.it.ev, cam.it.ll)} /></div>
            </article>
          </li>
        ) : null}
        {videos.largos.length ? <li className="pv" hidden={!ve('v')}>{videos.largos.map((x, i) => video(x, i ? '' : ' g', i))}</li> : null}
        {flyers[0] ? afiche(flyers[0], true) : null}
        {gente.length ? <li className="pp" hidden={!ve('r')}>{gente.slice(0, 2).map(post)}</li> : null}
        {videos.corto ? <li className="pc" hidden={!ve('v')}>{video(videos.corto, ' s', 3)}</li> : null}
        {flyers[1] ? afiche(flyers[1]) : null}
        {llaves.length ? (
          <li className="pr" hidden={!ve('r')}>
            <div className="res" ref={res} style={{ '--i': 3 }}>
              <h3 className="gr">Así terminaron</h3>
              <ul>{llaves.map((ll) => {
                const g = liga.campeon(ll).map((n) => limpio(n)), t = liga.fechaLlave(ll), n = (ll.tabla || []).length;
                return (
                  <li key={ll.n}><Escudo sv={ll.sv} t={44} className="log" alt={siglaDe(ll.sv)} />
                    <div><b>{liga.nombreLlave(ll)}</b>
                      <p>{g.length > 1 ? 'Ganaron ' : 'Ganó '}{y(g)}</p>
                      <small>{[t ? mayus(liga.cuando(t) || '') : '', n ? num(n) + ' raperos' : ''].filter(Boolean).join(', ')}</small>
                      <div className="ac3"><button type="button" className="lk" onClick={() => ir('llave/' + encodeURIComponent(ll.n))}>Ver la llave</button>
                        {grab ? (grab.includes(String(ll.n)) ? <button type="button" className="oir" aria-label="Oír las batallas" onClick={() => ir('llave/' + encodeURIComponent(ll.n))}>Oír</button> : <span className="sin">No se grabó</span>) : null}</div>
                    </div>
                  </li>
                );
              })}</ul>
            </div>
          </li>
        ) : null}
        {flyers[2] ? afiche(flyers[2]) : null}
        {gente.length > 2 ? <li className="pp" hidden={!ve('r')}>{gente.slice(2, 4).map((g, i) => post(g, i + 2))}</li> : null}
        {flyers[3] ? afiche(flyers[3]) : null}
      </ul>
    </div></section>
  );
}

// ── los que mandan: los seis rankings. Los tres primeros, y tú con quien tienes justo arriba y cuánto te falta para pasarlo ──
const coma = (x) => Number(x || 0).toFixed(1).replace('.', ',');
/** La cara de una fila: la de la Liga, o la foto del pro (`ft`, de R2). Si no carga, su silueta */
function CaraFila({ x, className }) {
  const [mal, setMal] = useState('');
  if (!x.k && x.ft && mal !== x.ft) return <img src={x.ft} alt="" className={className} loading="lazy" decoding="async" onError={() => setMal(x.ft)} />;
  return <Cara k={x.k || undefined} n={x.n} t={0} className={className} grande={!!className} />;
}
export function LosQueMandan({ liga, ir }) {
  const [sel, setSel] = useState('tem');
  const [G, setG] = useState(() => globalListo());
  const yo = liga.yo;
  const cc = yo && yo.cc && PAIS[yo.cc] ? yo.cc : '';
  const miCrew = yo ? liga.crewDe(yo) : null;
  useEffect(() => {
    if (sel !== 'glo' || G) return undefined;
    let vivo = true;
    bajarGlobal().then((d) => { if (vivo) setG(d || { g: [] }); }, () => { if (vivo) setG({ g: [] }); });
    return () => { vivo = false; };
  }, [sel, G]);
  // cada fila: { id, p, k, n, v, ch, ir, mia, cc, crew }
  const tablas = useMemo(() => {
    const of = liga.oficiales();
    const per = (f, p, v, q, u) => ({ q, u, id: f.k, p, k: f.k, n: limpio(f.n), v, ir: 'r/' + encodeURIComponent(f.k), mia: !!(yo && f.k === yo.k) });
    const comp = of.filter((f) => f.rg).sort((a, b) => (b.sc || 0) - (a.sc || 0));
    const D = liga.d.div && liga.d.div.m === 'elo' ? liga.d.div : null;
    const elo = [];
    if (D) {
      (D.d || []).forEach((gs) => (gs || []).forEach((g) => (g || []).forEach((x) => { const f = liga.quien(x[0]); elo.push({ f, n: f ? limpio(f.n) : limpio(x[0]), elo: x[1] || 0, bt: x[2] || 0 }); })));
      elo.sort((a, b) => b.elo - a.elo);
    }
    const glo = ((G && G.g) || []).filter((g) => g.p > 0).map((g, i) => {
      const f = (g.lg || g.esc === 'liga') ? liga.quien(g.n, g.lg) : null;
      return { id: 'g' + g.k, p: i + 1, k: f ? f.k : '', n: limpio(g.n), v: g.p >= 100 ? num(Math.round(g.p)) : coma(g.p), q: g.p, pie: num(Math.round(g.p)) + ' puntos' + (PAIS[g.cc] ? ', ' + PAIS[g.cc] : ''), ir: f ? 'r/' + encodeURIComponent(f.k) : 'global/' + encodeURIComponent(g.k), mia: !!(yo && f && f.k === yo.k), cc: g.cc || '', ft: g.ft || '' };
    });
    const pais = cc ? of.filter((f) => f.cc === cc).map((f, i) => per(f, i + 1, num(f.ovr || 0), f.pts || 0, 'puntos'))
      : (liga.d.paises || []).filter((x) => x.n && x.pts).slice().sort((a, b) => (b.pts || 0) - (a.pts || 0))
        .map((x, i) => ({ id: x.cc, p: i + 1, k: '', n: PAIS[x.cc] || String(x.cc).toUpperCase(), v: num(x.pts), ch: num(x.n) + (x.n === 1 ? ' rapero' : ' raperos'), ir: 'pais/' + x.cc, cc: x.cc, bandera: 1 }));
    const PS = (liga.d.paises || []).filter((x) => x.n && x.pts).slice().sort((a, b) => (b.pts || 0) - (a.pts || 0)), pi = PS.findIndex((x) => x.cc === cc);
    const suPais = cc && pi >= 0 ? { id: 'su-pais', p: pi + 1, k: '', n: PAIS[cc] + ' contra los demás', v: num(PS[pi].pts), cc, bandera: 1, ir: 'ranking/paises' } : null;
    // lo que cada crew sumó esta semana (`crews_tiers.gente`), como el cuadro de tu crew
    const G2 = (liga.d.crews_tiers || {}).gente || {};
    const semana = (x) => Object.values(G2[x.crew] || {}).reduce((s, p) => s + (Number(p) || 0), 0);
    let ci = 0;
    const crews = conCrewsVivas(liga.d.crews || []).filter((x) => x.rk !== 0).map((x) => ({ x, s: semana(x), mia: !!(miCrew && (miCrew.clave || miCrew.crew) === (x.clave || x.crew)) }))
      .filter((c) => c.s > 0 || c.mia).sort((a, b) => b.s - a.s || (b.x.pts || 0) - (a.x.pts || 0))
      .map(({ x, s, mia }) => ({ id: x.clave || x.crew, p: ++ci, k: '', n: limpio(x.crew), v: num(s), q: s, u: 'puntos', ir: 'crew/' + encodeURIComponent(x.clave || x.crew), crew: x, mia }));
    const c1 = crews[0], m1 = c1 ? Object.entries(G2[c1.crew.crew] || {}).sort((a, b) => b[1] - a[1])[0] : null, f1 = m1 && liga.T[m1[0]];
    const donde = (n) => { const x = glo.find((g) => g.n.toLowerCase() === n.toLowerCase()); return x ? n + ' va ' + x.p + '.º' : ''; };
    const pros = [donde('Aczino'), donde('Chuty').replace(' va ', ' ')].filter(Boolean);
    return [
      { id: 'tem', t: 'Temporada', x: 'Suma todo lo que haces. Quien más compite, más sube.', L: of.map((f) => per(f, f.pos, num(f.ovr || 0), f.pts || 0, 'puntos')), ir: 'ranking/temporada', carta: 'temporada' },
      { id: 'com', t: 'Competitivo', x: 'Mide qué tan bien te va, no cuánto compites.', L: comp.map((f, i) => per(f, i + 1, f.sc ? num(Math.round(f.sc)) : f.rg, f.sc || 0, 'c')), ir: 'ranking/competitivo', carta: 'competitivo' },
      { id: 'glo', t: 'Global', x: 'Todos los que rapean en español: los pros, las plazas y nosotros.' + (pros.length ? ' ' + pros.join(' y ') + '.' : ''), L: glo, ir: 'ranking/global', carta: 'temporada', carga: !G },
      { id: 'elo', t: 'ELO', x: 'Sube si le ganas a alguien mejor que tú. Baja si pierdes.', L: elo.map((e, i) => ({ id: 'e' + e.n, p: i + 1, k: e.f ? e.f.k : '', n: e.n, v: num(e.elo), q: e.elo, ir: e.f ? 'r/' + encodeURIComponent(e.f.k) : 'ranking/divisiones', mia: !!(yo && e.f && e.f.k === yo.k) })), ir: 'ranking/divisiones', carta: 'competitivo', sin: !D },
      { id: 'pai', t: cc ? PAIS[cc] : 'Países', x: cc ? 'La gente de tu país.' + (suPais ? ' ' + PAIS[cc] + ' va ' + suPais.p + '.º entre los ' + PS.length + ' de la Liga.' : '') : 'Los puntos de toda la gente de cada país, juntos.', L: pais, fin: suPais, ir: 'ranking/paises', carta: 'pais' },
      { id: 'cre', t: 'Crews', x: 'Lo que cada crew sumó esta semana. Cierra el lunes.' + (f1 ? ' ' + limpio(f1.n) + ' puso ' + num(m1[1]) + ' de ' + c1.n + '.' : ''), L: crews, ir: 'ranking/crews', carta: 'temporada', cara: f1 || null },
    ].filter((t) => !t.sin && (t.L.length || t.carga));
  }, [liga, G, cc, yo, miCrew]);
  if (!tablas.length) return null;
  const T = tablas.find((t) => t.id === sel) || tablas[0];
  const falta = (x, L) => {
    const a = L[L.indexOf(x) - 1];
    if (!a || x.q === undefined) return 'Vas primero';
    const d = a.q - x.q;
    if (x.crew) return 'Es la tuya. ' + (d > 0 ? 'Le faltan ' + num(d) + ' para pasar a ' + a.n : 'Va igual que ' + a.n);
    if (!(d > 0)) return 'Vas igual que ' + a.n;
    const n = Number.isInteger(d) ? num(d) : coma(Math.max(0.1, d));
    return (d < 2 ? 'Te falta ' : 'Te faltan ') + n + (x.u === 'puntos' ? (d === 1 ? ' punto' : ' puntos') : '') + ' para pasar a ' + a.n;
  };
  const rey = T.L[0] || null;
  const f0 = T.cara || (rey && rey.k ? liga.T[rey.k] : null), kc = f0 ? f0.k : '';
  const carta = f0 && T.carta ? ((f0.c || []).includes(T.carta) ? T.carta : liga.cartaDe(kc)) : '';
  const src = carta ? liga.cartaUrl(kc, carta, true) : null;
  const fila = (x, L, hueco) => (
    <li key={x.id} className={x.mia ? 'mio' : undefined}>
      <b>{x.p}</b>
      {hueco ? <i /> : x.bandera ? <Bandera cc={x.cc} className="bnd" /> : x.crew ? <EscudoCrew logo={x.crew.logo} nombre={x.n} sigla={x.crew.sigla} className="lb-ecr" /> : <CaraFila x={x} />}
      <span><button type="button" className="lb-nom" onClick={() => ir(x.ir)}>{x.mia && !x.crew ? 'Tú' : x.n}</button>{x.mia ? <small>{falta(x, L)}</small> : null}</span>
      <b>{x.v}</b>
    </li>
  );
  // los tres primeros siempre; si vas más abajo, tú y quien tienes justo arriba. Sin puesto todavía, los cinco primeros.
  // Los demás rankings van escondidos y sin fotos: guardan el alto del más largo, y pasar de uno a otro no mueve la página
  const cuerpo = (t, hueco) => {
    const mi = t.L.findIndex((x) => x.mia);
    const filas = t.L.slice(0, mi < 0 && !t.fin ? 5 : 3), cerca = mi > 2 ? t.L.slice(Math.max(3, mi - 1), mi + 1) : [];
    return (<>
        <p className="exp">{t.carga ? 'Cargando la tabla.' : t.x}</p>
        <ol className="tab">
          {filas.map((x) => fila(x, t.L, hueco))}
          {cerca.length || t.fin ? <li className="sal" aria-hidden="true" /> : null}
          {cerca.map((x) => fila(x, t.L, hueco))}
          {t.fin ? fila(t.fin, t.L, hueco) : null}
        </ol></>);
  };
  return (
    <section className="ran"><div className={'an' + (src || rey ? '' : ' lb-sin-rey')}>
      {src ? <button type="button" className="rey" aria-label={'El perfil de ' + rey.n + ', en el primer puesto'} onClick={() => ir(rey.ir)}><Foto src={src} alt={rey.n + ', primero'} /></button>
        : rey ? (
          <button type="button" className="rey car2" onClick={() => ir(rey.ir)}>
            {rey.bandera ? <Bandera cc={rey.cc} className="ban" /> : <CaraFila x={rey} className="fot" />}
            <span id="rec"><b className="gr">{rey.n}</b><span>{rey.pie || rey.v}</span></span>
          </button>
        ) : null}
      <div>
        <div className="fil2"><h2>Los que mandan</h2><button type="button" className="lk" onClick={() => ir('ranking')}>Ver todos</button></div>
        <div className="cua" id="cua" role="group" aria-label="Qué ranking">
          {tablas.map((t) => <button key={t.id} type="button" id={t.id === 'pai' ? 'pai' : undefined} aria-pressed={t === T} onClick={() => setSel(t.id)}>{t.t}</button>)}
        </div>
        <AltoFijo justo className="lb-fij" otras={tablas.map((t) => cuerpo(t, true))}>{cuerpo(T)}</AltoFijo>
      </div>
    </div></section>
  );
}

// ── la noticia de la portada: lo más grande de estos días con su foto y sus comentarios, y lo que anunció la Liga ──
const NOTI_RAP = ['Se lo ganó', 'Quiero revancha', 'El lunes voy yo'];
function noticiasDe(liga) {
  const N = [];
  const hace = (t) => (liga.ahora - utc(t)) / 864e5;
  const cara = (n, k) => ({ n, k: k || (liga.fila(n) || {}).k || '' });
  if (liga.muroListo) {
    let cazas = 0, titulos = 0;
    for (const it of liga.muroLimpio()) {
      if (!it || !it.id) continue;
      const d = hace(it.t);
      const ks = ksDe(it), gente = (it.quien || []).map((n, i) => cara(limpio(liga.nombreDe && ks[i] ? liga.nombreDe(ks[i], n) : n), ks[i]));
      if (it.tipo === 'caza' && it.a && d < 3 && cazas < 1 && gente.length) {
        cazas += 1;
        N.push({ it, tit: y(gente.map((g) => g.n)) + (gente.length > 1 ? ' cazaron a ' : ' cazó a ') + limpio(it.a),
          tx: (gente.length > 1 ? 'Le ganaron' : 'Le ganó') + (it.ev ? ' en ' + nombreEv(it.ev, it.ll) : '') + (it.pts ? ' y ' + (gente.length > 1 ? 'cobraron ' : 'cobró ') + num(it.pts) + ' puntos' : '') + '.',
          caras: [cara(limpio(it.a))], ruta: 'publicaciones' });
      } else if (it.tipo === 'campeon' && d < 3 && titulos < 2 && gente.length && !SIN_NOMBRE.test(nombreEv(it.ev, it.ll))) {
        titulos += 1;
        N.push({ it, tit: y(gente.map((g) => g.n)) + (gente.length > 1 ? ' ganan ' : ' gana ') + nombreEv(it.ev, it.ll),
          tx: it.part ? num(it.part) + ' raperos entraron y ' + (gente.length > 1 ? 'sólo quedaron ' + (gente.length === 2 ? 'ellos dos.' : 'ellos.') : 'sólo quedó uno.') : 'En ' + limpio((liga.svs[it.sv] || {}).nombre || siglaDe(it.sv)) + '.',
          caras: gente.slice(0, 3), ruta: it.ll != null ? 'llave/' + encodeURIComponent(it.ll) : 'publicaciones' });
      }
    }
  }
  // primero la caza, como en la maqueta; y entre los títulos, el de quien tiene foto
  const conFoto = (x) => (x.it.tipo === 'caza' ? 2 : 0) + (x.caras.some((c) => c.k && liga.avUrl(c.k, 1024)) ? 1 : 0);
  N.sort((a, b) => conFoto(b) - conFoto(a));
  for (const x of novedadesDe(liga)) {
    if (!x.tx) continue;
    N.push({ of: x, tit: limpio(x.tit), tx: limpio(x.tx), t: x.t });
  }
  return N.slice(0, 5);
}
/** Lo oficial lleva una escena nuestra detrás, una distinta por novedad (30/12/2026: era una franja rosa con la insignia, y al ancho de la PC quedaba en 17 px) */
const DE_LIGA = ['ia-plaza', 'ia-callejon', 'ia-metro', 'escena'];
export function Noticias({ liga, ir }) {
  useComentarios();
  const N = useMemo(() => noticiasDe(liga), [liga]);
  const [i, setI] = useState(0);
  const [ve, setVe] = useState(false);
  const [msg, setMsg] = useState('');
  const [va, setVa] = useState(false);
  const caja = useRef(null), campo = useRef(null), boton = useRef(null);
  useEffect(() => {
    if (!ve) return undefined;
    const raiz = caja.current && caja.current.getRootNode();
    const f = (e) => { if (caja.current && !(e.composedPath ? e.composedPath() : []).includes(caja.current)) setVe(false); };
    const k = (e) => { if (e.key === 'Escape') { setVe(false); if (boton.current) boton.current.focus(); } };
    raiz.addEventListener('pointerdown', f); W.addEventListener('keydown', k);
    return () => { raiz.removeEventListener('pointerdown', f); W.removeEventListener('keydown', k); };
  }, [ve]);
  const n = Math.min(i, N.length - 1), x = N[n];
  // sin guardar: lo que acabas de escribir (o deshacer) tiene que verse ya, y eso no cambia `por`
  const hilo = x && x.it ? delHilo(x.it, Date.now()).filter((c) => c.et === 'v' && c.tx) : [];
  if (!x) return null;
  const r2 = liga.d && liga.d.r2;
  // la del lunes trae todos los multiplicadores: aquí van los tres más altos, y el resto está en la tira de arriba
  const MU = [...String(x.of ? x.of.tx : '').matchAll(/([A-Z]{2,6})\s*×\s*(\d+(?:[.,]\d+)?)/g)].map((m) => [m[1], Number(m[2].replace(',', '.')), m[2]]);
  // lo de la Liga llega entero, con sus emojis: en la portada va su primera idea
  const corto = (s) => { const t = limpio(s).replace(/\p{Extended_Pictographic}|\ufe0f/gu, ' ').replace(/\s+/g, ' ').trim(); const p = t.match(/^.{20,150}?[.!?](?=\s|$)/); return p ? p[0] : t.length > 150 ? t.slice(0, 147).replace(/\s+\S*$/, '') + '…' : t; };
  const tx = MU.length >= 4 ? MU.sort((a, b) => b[1] - a[1]).slice(0, 3).map((m) => m[0] + ' ×' + m[2]).join(', ') + '. Son los que más dan esta semana.' : x.of ? corto(x.tx) : x.tx;
  const abrir = () => {
    if (x.ruta) { ir(x.ruta); return; }
    const u = String(x.of.link || '');
    if (/^#\//.test(u)) ir(u); else if (u) abrirAfuera(u); else ir('publicaciones');
  };
  const paso = (d) => { setVe(false); setMsg(''); setI((n + d + N.length) % N.length); };
  const mandar = async (t) => {
    if (va) return;
    if (!String(t || '').trim()) { if (campo.current) campo.current.focus(); return; }
    if (!quienMira().dc) { if (W.urlLogin) location.href = W.urlLogin('s'); return; }
    setVa(true); setMsg('');
    const r = await comentar(x.it, String(t).trim()).catch(() => ({ ok: false }));
    setVa(false);
    if (r && r.ok) { if (campo.current) campo.current.value = ''; } else setMsg((r && r.msg) || 'No se pudo: prueba de nuevo.');
  };
  const flecha = (d) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" aria-hidden="true"><path d={d} /></svg>;
  return (
    <div className="dia nti" ref={caja}><i className="cin" />
      <div className={'hj' + (quieto() ? '' : ' cam')} key={n}>
        <button type="button" onClick={abrir}><span className="gr">{x.of ? corto(x.tit) : x.tit}</span><p>{tx}</p></button>
        {x.of ? <figure className="li">{r2 ? <Foto src={r2 + '/web/' + DE_LIGA[N.filter((z) => z.of).indexOf(x) % DE_LIGA.length] + '.webp'} lazy={false} /> : null}</figure>
          : <figure className={x.caras.length > 1 ? 'do' : undefined}>{x.caras.map((c, j) => <Cara key={c.k || j} k={c.k || undefined} n={c.n} t={0} grande lazy={false} />)}</figure>}
      </div>
      {x.it ? (
        <div className={'nt' + (hilo.length ? '' : ' lb-vac')} hidden={!ve}>
          {hilo.length ? null : <p className="lb-nadie">Todavía nadie comentó. Empieza tú.</p>}
          <ul className="hil" tabIndex={0} aria-label="Comentarios" hidden={!hilo.length}>{hilo.map((c) => <Dicho key={c.id} liga={liga} c={c} />)}</ul>
          <div className="esc">
            <div className="rap">{NOTI_RAP.map((t) => <button key={t} type="button" disabled={va} onClick={() => mandar(t)}>{t}</button>)}</div>
            <form onSubmit={(e) => { e.preventDefault(); mandar(campo.current && campo.current.value); }}>
              <label className="ocu" htmlFor="e-nt">Tu comentario para la noticia</label>
              <input id="e-nt" ref={campo} maxLength={140} placeholder="Di algo" autoComplete="off" /><button type="submit" className="env" disabled={va}>Enviar</button>
            </form>
            {msg ? <p role="status">{msg}</p> : null}
          </div>
        </div>
      ) : null}
      <div className="ctl">
        {x.it ? <button type="button" className="lk vtd" ref={boton} aria-expanded={ve} onClick={() => setVe((v) => !v)}>{ve ? 'Ocultar' : hilo.length ? hilo.length + (hilo.length === 1 ? ' comentario' : ' comentarios') : 'Comentar'}</button>
          : <button type="button" className="lk vtd" onClick={abrir}>Ver más</button>}
        {N.length > 1 ? <>
          <button type="button" id="na" aria-label="Noticia anterior" onClick={() => paso(-1)}>{flecha('M15 4l-8 8 8 8')}</button>
          <button type="button" id="ns" aria-label="Noticia siguiente" onClick={() => paso(1)}>{flecha('M9 4l8 8-8 8')}</button>
        </> : null}
      </div>
    </div>
  );
}

/** Tu crew debajo de la noticia: quién ya sumó esta semana, quién falta y cuánto lleva para subir de categoría */
export function MiCrew({ liga, crew, k, ir }) {
  const T = liga.d.crews_tiers || {};
  const nom = limpio(crew.crew);
  const sem = (T.gente && T.gente[crew.crew]) || {};
  const gente = (crew.gente || []).map((n) => { const f = liga.fila(n); return { n: limpio(f ? f.n : n), k: f ? f.k : '', p: Number(sem[f ? f.k : '']) || 0 }; });
  const van = gente.filter((g) => g.p > 0).sort((a, b) => b.p - a.p), faltan = gente.filter((g) => !g.p).sort((a, b) => (a.k === k) - (b.k === k));
  const total = Object.values(sem).reduce((s, p) => s + (Number(p) || 0), 0), meta = (T.sube || [])[crew.tier || 0];
  const tu = (g) => (g.k && g.k === k ? 'tú' : g.n);
  const dice = van.length ? mayus(tu(van[0])) + (van[0].k === k ? ' ya sumaste ' : ' ya sumó ') + num(van[0].p) + '. '
    + (faltan.length ? (faltan.length > 3 ? 'Faltan ' + faltan.length : (faltan.length > 1 || tu(faltan[0]) === 'tú' && faltan.length > 1 ? 'Faltan ' : tu(faltan[0]) === 'tú' ? 'Faltas ' : 'Falta ') + y(faltan.map(tu))) : 'Ya sumaron todos')
    : 'Esta semana nadie sumó todavía. Empieza tú';
  return (
    <button type="button" className="vs crw" onClick={() => ir('crew/' + encodeURIComponent(crew.clave || crew.crew))}>
      <EscudoCrew logo={crew.logo} nombre={nom} sigla={crew.sigla} className="lb-ec" />
      <span><b>{nom}</b>{meta ? <span className="bar2" style={{ '--w': Math.max(3, Math.min(100, Math.round(total / meta * 100))) + '%', display: 'block' }}><i /></span> : null}<small>{dice}</small></span>
    </button>
  );
}

/** El afiche de la liga más movida, para el cuadro «Ligas». Se pide con la página ya quieta; hasta entonces, su escudo */
function AficheLiga({ liga, L }) {
  const { det } = useDetalle(liga.d.sello);
  const x = L.map((l) => det[l.id]).find((l) => l && l.flyer && l.flyer.u);
  return x ? <Foto src={x.flyer.u} /> : null;
}
export function CuadroLigas({ liga, L }) {
  const [ya, setYa] = useState(false);
  useEffect(() => { const t = setTimeout(() => setYa(true), 1800); return () => clearTimeout(t); }, []);
  return <span className="ob lb-af"><Foto src={liga.logo(L[0].sv)} className="lb-lgo" />{ya ? <AficheLiga liga={liga} L={L} /> : null}</span>;
}
