// Lo que comparten las partes de LIGAS: el detalle de cada liga, los votos de «¿Quién la gana?», seguir una liga, en qué
// está cada una, los tags propios de cada rapero y las piezas chicas (la cara, las flechas, las preguntas).
// ⚠️ Los datos son los de siempre: acá sólo se ordenan para el dibujo nuevo. Lo que en `web/src/ligas.jsx` y
// `web/src/salon2.jsx` no está exportado (`useDetalle()` sí, pero ese archivo inyecta su CSS al importarse; `useVotos()`,
// `herramientas()`, `estadoLiga()`, `numerosDe()`, `cuentas()`, `topCierre()`, `cerradaDe()`, `SeguirLiga`) está copiado en
// chico: si cambia allá, cambia acá.
// ⚠️ La tabla es la que manda el ciclo: si la liga publicó la suya es ésa (`of`); nada se vuelve a contar acá.
import { useContext, useEffect, useRef, useState } from 'react';
import { DIAS, MESES, hora, limpio, utc } from '../../liga.js';
import { pedirLigas } from '../../ligas_datos.js';
import { Boton, Cara, Escudo, useLiga } from '../piezas.jsx';
import { TagsCtx } from '../tags.js';
import { entrar, guardaPend, sacaPend } from '../entrar.js';
import { errExtra, extra, useExtras } from '../extras.js';
import { quieto } from '../../anima.js';
export { quieto };

export const W = typeof window !== 'undefined' ? window : {};

/** Las escenas de la maqueta que la página de hoy no tiene publicadas: su ruta dentro del R2 público (`liga.d.r2`).
 *  Mientras no estén subidas, cada fondo queda en su color plano */
export const ESCENAS = {
  plaza: 'web/ia-plaza.webp',
  mercado: 'web/ia-mercado.webp',
  microfono: 'web/ia-microfono.webp',
  metro: 'web/ia-metro.webp',
};
export const escenaLg = (liga, k) => (liga && liga.d && liga.d.r2 && ESCENAS[k] ? liga.d.r2 + '/' + ESCENAS[k] : '');
/** El fondo de una portada: el degradado de la maqueta encima de la imagen (si hay) */
export const fondoH = (u, grad) => ({ backgroundImage: (grad || 'linear-gradient(90deg,rgba(3,3,4,.94) 0 32%,rgba(3,3,4,.45) 66%,rgba(3,3,4,.62)),linear-gradient(0deg,#030304 1%,transparent 40%)') + (u ? ",url('" + u + "')" : '') });
export const pl = (n, a, b) => n + ' ' + (n === 1 ? a : b);
export const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
export const coma = (x) => String(x == null ? '' : x).replace('.', ',');
/** «a, b y c» */
export const ju = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1]);

// ── días, sin pasarlos por ninguna zona (el día de la liga es un AAAA-MM-DD) ──
const partes = (d) => String(d || '').slice(0, 10).split('-').map(Number);
/** «domingo 18 de octubre» */
export function diaDe(d) {
  const [y, m, dd] = partes(d);
  if (!y || !m || !dd) return '';
  return DIAS[new Date(Date.UTC(y, m - 1, dd)).getUTCDay()] + ' ' + dd + ' de ' + MESES[m - 1];
}
/** «18 de octubre» */
export const diaSin = (d) => diaDe(d).replace(/^\S+ /, '');
/** «18 oct» */
export function diaCorto(d) {
  const [y, m, dd] = partes(d);
  return y && m && dd ? dd + ' ' + MESES[m - 1].slice(0, 3) : '';
}
export function sumaDias(d, n) {
  const [y, m, dd] = partes(d);
  if (!y) return '';
  return new Date(Date.UTC(y, m - 1, dd + n)).toISOString().slice(0, 10);
}
/** Un instante dicho en una frase: «hoy a las 6:00 PM», «el viernes 1 a las 11:00 AM» (con el mes si es otro). La hora, con `hora()`, que respeta los ajustes */
export function elDia(liga, t) {
  if (!t || isNaN(utc(t))) return '';
  const k = liga.diaClave(t), hoy = liga.diaClave(liga.ahora);
  const h = hora(t);
  const d = k === hoy ? 'hoy' : k === sumaDias(hoy, 1) ? 'mañana' : 'el ' + (k.slice(0, 7) === hoy.slice(0, 7) ? diaDe(k).replace(/ de \S+$/, '') : diaDe(k));
  return d + (/^1(:|\s|$)/.test(h) ? ' a la ' : ' a las ') + h;
}
/** El día de un instante como lo dice la maqueta: «hoy», «ayer» o «lunes 21 de diciembre» */
export function feDia(liga, t) {
  if (!t) return '';
  const k = /T/.test(String(t)) ? liga.diaClave(t) : String(t).slice(0, 10), hoy = liga.diaClave(liga.ahora);
  return k === hoy ? 'hoy' : k === sumaDias(hoy, -1) ? 'ayer' : diaDe(k);
}
/** Lo mismo, corto: «hoy», «ayer» o «21 dic» */
export function fkDia(liga, t) {
  const x = feDia(liga, t);
  return x === 'hoy' || x === 'ayer' ? x : diaCorto(/T/.test(String(t)) ? liga.diaClave(t) : t);
}
const PAL = ['cero', 'un', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce'];
/** Un número chico en palabras («nueve»); de 13 en adelante, en cifras. `f`: en femenino («una») */
export const enPalabras = (n, f) => (n === 1 ? (f ? 'una' : 'un') : PAL[n] || String(n));
const ORD = ['', 'primero', 'segundo', 'tercero', 'cuarto', 'quinto', 'sexto', 'séptimo', 'octavo', 'noveno', 'décimo'];
/** «miércoles 30 a las 11 AM», en la zona de quien mira */
export function cierraEl(liga, iso) {
  if (!iso || isNaN(utc(iso))) return '';
  return diaDe(liga.diaClave(iso)).replace(/ de \S+$/, '') + ' a las ' + hora(iso);
}
/** «primero», «segundo»…; de 11 en adelante, «11.º» */
export const ordinal = (n) => ORD[n] || n + '.º';
/** El título de un video de batalla sin lo de YouTube: `[«Ceko contra Dynoco», «Temporada 17, Jornada 1»]`. `ak`: cómo se lee un nombre */
export function tituloVideo(t, ak) {
  const ps = String(t || '').split(/\s*\|+\s*/).map((x) => x.replace(/#(?=\d)/g, '').replace(/#\S+/g, '').replace(/[\u{1F500}-\u{1F5FF}]/gu, (e) => (e === '🆚' ? e : '')).replace(/\s+/g, ' ').trim()).filter(Boolean);
  const m = /^(.+?)\s+(?:vs\.?|🆚|contra)\s+(.+)$/i.exec(ps[0] || '');
  if (!m) return [ps[0] || String(t || ''), ps.slice(1).join(', ')];
  const nom = (x) => { const y = ak ? ak(x) : x; return y === y.toUpperCase() && y.length > 3 ? y.charAt(0) + y.slice(1).toLowerCase() : y; };
  // «Jornada 2 - Snake League VII» se lee «Snake League VII, Jornada 2», y los códigos sueltos («C16») no van
  const de = ps.slice(1).flatMap((x) => { const y = x.split(/\s+-\s+/).filter((z) => !/^[a-z]\d+$/i.test(z)); return y.length === 2 && /^jornada/i.test(y[0]) ? [y[1], y[0]] : y; }).filter((x, i, xs) => !/^\d{4}(\/\d+)?$/.test(x) && (xs.length < 2 || !/^(freestyle zone|snake rap)$/i.test(x)));
  return [nom(m[1].trim()) + ' contra ' + nom(m[2].trim()), de.map((x) => (x === x.toUpperCase() && x.length > 4 ? x.charAt(0) + x.slice(1).toLowerCase() : x)).join(', ')];
}
/** Lo que publicó cada liga, dicho como en el resto de la página: se compite, no se juega, y sin guiones largos */
export const enCristiano = (t) => String(t || '').replace(/\s*—\s*([^—]+?)\s*—(?=\s*[.,;:])/g, ', $1').replace(/\s*—\s*/g, ', ').replace(/(\d+)([ºª])/g, '$1.$2')
  .replace(/\bun play[- ]?off\b/gi, 'un repechaje').replace(/\bplay[- ]?off\b/gi, 'repechaje').replace(/\bse juegan los puntos\b/g, 'se disputan los puntos').replace(/\bjuegan como\b/g, 'compiten como')
  .replace(/\bno se juega\b/g, 'no se hace').replace(/\bse juega\b/g, 'se disputa').replace(/\bla juegan\b/g, 'la disputan').replace(/\bjuega\b/g, 'disputa').replace(/\bjuegan\b/g, 'disputan').replace(/, relevado el [\d/]+/g, '');
/** Cada cuántos días suele haber fecha (la mediana entre las últimas), o 0 si no alcanza para decirlo */
export function ritmoDe(L) {
  const ds = [...new Set((L.fechas || []).map((f) => f.d).filter(Boolean))].sort().slice(-7);
  if (ds.length < 4) return 0;
  const g = ds.slice(1).map((d, i) => Math.round((Date.parse(d) - Date.parse(ds[i])) / 86400000)).sort((x, y) => x - y);
  return g[Math.floor(g.length / 2)];
}
/** El nombre de una fecha: su jornada si el veredicto la dijo; si no, la semana en que se cerró. No se inventa una jornada */
export function tituloFecha(f) {
  if (f.j) return 'Jornada ' + f.j;
  if (f.s) return 'Semana del ' + diaCorto(f.s) + ' al ' + diaCorto(sumaDias(f.s, 6));
  return cap(diaDe(f.d));
}

/** Mientras llega. Si a los 8 segundos no llegó, lo dice: «Cargando» para siempre no se distingue de una página rota */
export function Espera({ que }) {
  const [no, setNo] = useState(false);
  useEffect(() => { const t = setTimeout(() => setNo(true), 8000); return () => clearTimeout(t); }, []);
  return <section className="lg-no"><div className="an">{no ? <><h1 className="gr">{'No pude traer ' + que}</h1><p>Prueba de nuevo.</p><Boton onClick={() => location.reload()}>Reintentar</Boton></> : <p className="lg-carga" role="status">Cargando</p>}</div></section>;
}

// ── el detalle de cada liga (`/api/ligas`): las fechas, los afiches, las tarjetas de liga y las temporadas cerradas ──
const DET = { d: null, c: {}, comp: {}, ascsv: {}, t: null, pedido: 0, oyentes: new Set() };
function pedirDetalle(t) {
  if ((DET.d && DET.t === t) || Date.now() - DET.pedido < 20000) return;
  DET.pedido = Date.now();
  pedirLigas(t).then((d) => {
    if (!d || !d.ligas) return;
    DET.d = d.ligas;
    DET.c = d.cartas || {};
    DET.comp = d.comp || {};
    DET.ascsv = d.ascsv || {};
    DET.t = t;
    DET.oyentes.forEach((f) => f());
  }).catch(() => { /* sin el detalle se ve la tabla */ });
}
/** `{ det, comp, listo }`: el detalle por liga, las temporadas que terminaron (`<liga>~<día>`) y si ya llegó */
export function useDetalle(t) {
  const [, setN] = useState(0);
  useEffect(() => {
    const f = () => setN((n) => n + 1);
    DET.oyentes.add(f);
    pedirDetalle(t);
    return () => { DET.oyentes.delete(f); };
  }, [t]);
  return { det: DET.d || {}, comp: DET.comp || {}, listo: !!DET.d };
}
/** La de la portada con su detalle (las fechas, los afiches y los perfiles de los nombres que sólo están en las fechas) */
export function conDetalle(L0, det) {
  if (!L0) return null;
  const dL = det[L0.id] || {};
  return Object.assign({}, L0, dL, { ks: Object.assign({}, L0.ks || {}, dL.ks || {}) });
}
/** La tarjeta de liga de esa clave en esa liga, o `''` si no la tiene */
export function cartaLiga(liga, lid, k, grande) {
  const x = ((DET.c || {})[k] || []).find((y) => y[0] === lid);
  return x ? liga.d.r2 + '/' + encodeURIComponent(k) + '/liga-' + lid + (grande ? '' : '.chica') + '.webp?v=' + x[1] : '';
}
/** La temporada que se cerró con ese campeón (lo que manda el Salón es la liga base y un día): `[id, instante de su última batalla]` */
export function cerradaDe(liga, x) {
  const cs = DET.comp || {};
  const ids = Object.keys(cs).filter((c) => cs[c].liga === x.id);
  const dia = ids.find((c) => String(cs[c].ult_t || '').slice(0, 10) === x.ult);
  if (dia) return [dia, cs[dia].ult_t];
  const hoy = liga.ligas().find((L) => L.id === x.id);
  if (hoy && hoy.fin && hoy.fin.c === x.c) return [x.id, hoy.ult_t || ''];
  const c = ids.find((y) => (cs[y].fin || {}).c === x.c);
  return c ? [c, cs[c].ult_t] : [x.id, ''];
}

// ── quién es cada nombre de una liga ──
/** `{ kDe, ak, esYo, miK }`: la clave de un nombre (la tabla de la Liga o lo que manda el ciclo en `ks`), cómo se lee y si eres tú */
export function herramientas(liga, L) {
  const yo = liga.yo;
  // un nombre que trae pegado un número de cuenta: el número no se muestra nunca
  const sinId = (raw) => String(raw || '').replace(/\s*\b\d{17,20}\b\s*/g, ' ').trim();
  const kDe0 = (raw) => { const f = liga.quien(raw); return f ? f.k : ((L.ks || {})[raw] || ''); };
  const kDe = (raw) => {
    const k = kDe0(raw);
    const s = sinId(raw);
    if (k || s === String(raw || '').trim() || !s) return k;
    return kDe0(s) || kDe0(s.replace(/\s+/g, ''));
  };
  const ak = (raw) => { const k = kDe(raw); return k ? liga.aka(raw, k) : liga.aka(sinId(raw)); };
  const miK = (W.DC && W.DC.clave) || (yo && yo.k) || '';
  const esYo = (raw) => (!!yo && liga.esDe(raw, yo.k)) || (!!miK && kDe(raw) === miK);
  return { kDe, ak, esYo, miK };
}

// ── en qué está cada liga. «Terminó» lo dice su servidor: sin eso, no se afirma ──
/** Cuántos días faltan para su próxima fecha (negativo si para quien mira ya pasó) */
export function faltan(liga, P) {
  const hoy = liga.diaClave(liga.ahora);
  const dia = P.t ? liga.diaClave(P.t) : P.d;
  return Math.round((Date.parse(dia) - Date.parse(hoy)) / 86400000);
}
/**
 * `{ c, k, gap, marca, linea }`. `c`: `fin` (terminó, con o sin campeón), `prox` (tiene fecha anunciada), `juego` o `quieta`.
 * `k` suma `decide`: se disputa y el primero le saca 2 o menos. `linea`: lo mismo, dicho en una frase.
 */
export function estadoLiga(liga, L) {
  const tt = L.lt ? ' la Temporada ' + L.lt : '';
  const t = L.tabla || [];
  const gap = t.length > 1 ? t[0][3] - t[1][3] : null;
  const de = (c, linea, extra) => Object.assign({ c, k: c, gap, linea }, extra || {});
  if (L.fin && L.fin.c) return de('fin', 'Terminó' + tt + ': la ganó ' + limpio(L.fin.c), { campeon: L.fin.c });
  if (L.cancelada) return de('fin', L.medias ? 'Terminó' + tt + ' sin un campeón anunciado' : 'Se canceló' + tt + ': no tuvo campeón', { sin: true });
  if (L.cerrada) return de('fin', 'Terminó' + tt + ': su campeón se confirma pronto', { sin: true });
  const P = L.prox;
  if (P && P.d) {
    const n = faltan(liga, P);
    if (n >= 0) {
      const dia = P.t ? liga.diaClave(P.t) : P.d;
      return de('prox', (n === 0 ? 'Se disputa hoy' : n === 1 ? 'Se disputa mañana' : 'Se disputa el ' + diaDe(dia)) + (P.j ? ', jornada ' + P.j : ''), { dias: n, dia });
    }
  }
  const viva = L.vota ? utc(L.vota) > liga.ahora : !!(L.ult_t && liga.ahora - utc(L.ult_t) < 21 * 86400000);
  if (viva) {
    const e = de('juego', 'En marcha' + (L.j ? ', va por la jornada ' + L.j : ''));
    if (gap !== null && gap <= 2) e.k = 'decide';
    return e;
  }
  return de('quieta', L.ult_t ? 'Sin batallas desde el ' + diaSin(liga.diaClave(L.ult_t)) : 'Sin batallas todavía');
}
/** Cómo se llama una temporada que terminó: «Temporada 5» si su servidor la numeró; si no, hasta cuándo se disputó */
export function etiquetaTemp(L, liga) {
  if (!L) return '';
  if (L.lt) return 'Temporada ' + L.lt;
  if (!L.hasta && !L.cerrada && !L.cancelada && !(L.fin && L.fin.c)) return '';
  const h = L.ult_t || L.hasta || L.cerrada || L.cancelada || '';
  const dia = /T/.test(String(h)) && liga ? liga.diaClave(h) : String(h);
  return dia && /^\d{4}-\d\d-\d\d/.test(dia) ? 'hasta el ' + diaSin(dia) : '';
}
/** Las batallas de liga que se están rapeando ahora (`ligas` de `/api/avisos/vivo`); con `id`, las de esa liga */
export function useAhora(id) {
  const leer = () => ((W.VIVO && W.VIVO.ligas) || []).filter((x) => (!id || x.l === id));
  const [xs, setXs] = useState(leer);
  useEffect(() => {
    const f = () => setXs(leer());
    f();
    W.addEventListener('lg:vivo', f);
    return () => W.removeEventListener('lg:vivo', f);
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  return xs;
}

// ── «¿Quién la gana?»: cuántos votos lleva cada uno (nunca quién votó) y el tuyo, que lo recuerda tu navegador ──
const VOTOS = { t: 0, pedido: 0, votos: {}, post: {}, oyentes: new Set() };
const leerMios = () => { try { return JSON.parse(localStorage.getItem('lg:ligavotos') || '{}') || {}; } catch (e) { return {}; } };
function pedirVotos(forzar) {
  if (!forzar && Date.now() - VOTOS.pedido < 110000) return;
  VOTOS.pedido = Date.now();
  fetch('/api/avisos/ligas-votos', { headers: { accept: 'application/json' } })
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => {
      if (!d || !d.votos) return;
      VOTOS.votos = d.votos;
      VOTOS.t = d.t || 0;
      VOTOS.oyentes.forEach((f) => f());
    })
    .catch(() => { /* sin los votos se ve igual */ });
}
const cuentaDe = (id) => { const p = VOTOS.post[id]; return p && p.t >= VOTOS.t ? p.cuenta : (VOTOS.votos[id] || {}); };
const PEND = 'lg:pend-liga';
const ERR_VOTO = 'No pude guardar tu voto. Prueba de nuevo en un rato.';
/** `{ abierta, cuenta, tot, mio, va, err, votar }` de una liga. `err === 'entrar'`: hay que entrar con la cuenta */
export function useVotoLiga(liga, L) {
  const [, setN] = useState(0);
  const [mios, setMios] = useState(leerMios);
  const [va, setVa] = useState('');
  const [err, setErr] = useState('');
  const id = L ? L.id : '';
  useEffect(() => {
    const f = () => setN((n) => n + 1);
    const m = () => setMios(leerMios());
    VOTOS.oyentes.add(f);
    W.addEventListener('lg:ligavotos', m);
    pedirVotos(false);
    const t = setInterval(() => { if (!document.hidden) pedirVotos(true); }, 120000);
    return () => { VOTOS.oyentes.delete(f); W.removeEventListener('lg:ligavotos', m); clearInterval(t); };
  }, []);
  useEffect(() => { setErr(''); }, [id]);
  // el voto que se tocó antes de entrar con la cuenta: sale solo al volver a la liga
  const sale = useRef(null), quiso = useRef('');
  useEffect(() => {
    const f = () => { const op = id && W.DC && W.conCuenta ? sacaPend(PEND, id) : ''; if (op) sale.current(op); };
    f();
    W.addEventListener('lg:cuenta', f);
    return () => W.removeEventListener('lg:cuenta', f);
  }, [id]);
  const abierta = !!(L && L.vota && utc(L.vota) > liga.ahora);
  const cuenta = id ? cuentaDe(id) : {};
  const tot = L ? (L.tabla || []).reduce((s, f) => s + (Number(cuenta[f[0]]) || 0), 0) : 0;
  const votar = (op) => {
    if (!abierta || va) return;
    quiso.current = op;
    if (!W.conCuenta) { setErr(ERR_VOTO); return; }
    setVa(op);
    setErr('');
    W.conCuenta('/api/avisos/liga-votar', { liga: id, op }).then((j) => {
      setVa('');
      if (j && j.ok) {
        const m = Object.assign(leerMios(), { [id]: op });
        try { localStorage.setItem('lg:ligavotos', JSON.stringify(m)); } catch (e) { /* igual */ }
        setMios(m);
        VOTOS.post[id] = { t: j.t || Date.now(), cuenta: j.cuenta || {} };
        VOTOS.oyentes.forEach((f) => f());
        return;
      }
      const e = (j && j.error) || '';
      if (j && j.status === 401) { setErr('entrar'); return; }
      setErr(e === 'cerrada' ? 'La votación de esta liga ya cerró.' : e === 'nueva' ? 'Tu cuenta es muy nueva para votar.'
        : e === 'opcion' ? 'La tabla cambió: recarga la página y vota de nuevo.' : ERR_VOTO);
    }).catch(() => { setVa(''); setErr(ERR_VOTO); });
  };
  sale.current = votar;
  return { abierta, cuenta, tot, mio: mios[id] || '', va, err, votar, entra: () => { guardaPend(PEND, id, quiso.current); entrar(); } };
}

// ── seguir una liga: la campana avisa cuando hay resultados o una fecha nueva ──
const MIAS = { ligas: null, pedido: false, oyentes: new Set() };
function pedirMias() {
  if (MIAS.pedido || !W.conCuenta || !W.DC) return;
  MIAS.pedido = true;
  W.conCuenta('/api/avisos/mis-ligas', {}).then((j) => {
    if (j && j.ok) { MIAS.ligas = j.ligas || []; MIAS.oyentes.forEach((f) => f()); } else MIAS.pedido = false;
  }).catch(() => { MIAS.pedido = false; });
}
/** El botón «Avísame de la próxima». `clase`: `bt` o `lk`. Sin cuenta, lleva a entrar y vuelve a la liga */
export function Avisame({ id, texto = 'Avísame de la próxima', clase = 'lk', className = '' }) {
  const [, setN] = useState(0);
  const [va, setVa] = useState(false);
  const [msj, setMsj] = useState('');
  useEffect(() => {
    const f = () => setN((n) => n + 1);
    MIAS.oyentes.add(f);
    pedirMias();
    return () => { MIAS.oyentes.delete(f); };
  }, []);
  const sigo = !!(MIAS.ligas && MIAS.ligas.includes(id));
  const tocar = () => {
    if (va) return;
    if (!W.DC) { entrar(); return; }
    if (!W.conCuenta) { setMsj('No pude. Prueba de nuevo en un rato.'); return; }
    setVa(true);
    setMsj('');
    W.conCuenta('/api/avisos/liga-seguir', { liga: id, on: !sigo }, 's').then((j) => {
      setVa(false);
      if (j === null) return;
      if (j && j.ok) {
        MIAS.ligas = j.ligas || [];
        MIAS.pedido = true;
        MIAS.oyentes.forEach((f) => f());
        setMsj(MIAS.ligas.includes(id) ? 'Listo: te avisamos en la campana de arriba.' : 'Ya no te avisamos.');
        return;
      }
      setMsj(j && j.error === 'tope' ? 'Ya sigues muchas ligas.' : 'No pude. Prueba de nuevo en un rato.');
    }).catch(() => { setVa(false); setMsj('No pude. Prueba de nuevo en un rato.'); });
  };
  return (
    <>
      <button type="button" className={clase + ' lg-av ' + className} aria-pressed={sigo} disabled={va} onClick={tocar}>{sigo ? 'Te vamos a avisar' : texto}</button>
      {msj ? <small className="lg-msj" role="status">{msj}</small> : null}
    </>
  );
}

/** «Avísame cuando abra» (los MES AWARDS) y «cuando salgan» (la gala): `que` es `mes` o `gala` (bot/extras.js) */
export function AvisameDe({ que, texto, tono }) {
  const dc = W.DC, E = useExtras(dc), si = !!(E && (E.quiere || []).includes(que)), [m, setM] = useState('');
  const toca = () => { if (!dc) { entrar(); return; } extra({ quiere: que, si: !si }).then((j) => setM(j && j.ok ? '' : errExtra(j))); };
  return <><Boton tono={tono} aria-pressed={si} onClick={toca}>{si ? 'Te vamos a avisar' : texto}</Boton>{m ? <small className="lg-msj" role="status">{m}</small> : null}</>;
}

/**
 * El nombre de alguien: con su tag propio si lo tiene (el dibujo es tinta blanca con transparencia: va de máscara y se
 * pinta con su color); si no, en letra. `k`: su clave; `n`: el nombre que se lee.
 */
export function Nom({ k, n }) {
  const tags = useContext(TagsCtx);
  const liga = useLiga();
  const t = k ? tags[k] : null;
  const u = t && typeof t[0] === 'string' ? t[0] : '';
  if (!u) return n;
  const url = /^(https?:)?\/\//.test(u) || u.charAt(0) === '/' ? u : ((liga && liga.d && liga.d.r2) || '') + '/' + u;
  const color = /^#[0-9a-f]{6}$/i.test(String(t[1] || '')) ? t[1] : '';
  return <span className="lg-tg" role="img" aria-label={n} style={{ '--u': "url('" + url.replace(/'/g, '%27') + "')", '--k': color || undefined }} />;
}

// ── lo que se vota con las encuestas de la Liga (los MES AWARDS y la gala): tu voto y si se está guardando ──
export function useEnc() {
  const [, setN] = useState(0);
  useEffect(() => {
    const f = () => setN((n) => n + 1);
    W.addEventListener('lg:enc', f);
    W.addEventListener('lg:datos', f);
    return () => { W.removeEventListener('lg:enc', f); W.removeEventListener('lg:datos', f); };
  }, []);
  return { mio: W.ENC_MIO || {}, est: W.ENC_EST || {}, votar: (id, op) => { if (W.votar) W.votar(id, op); } };
}

// ── piezas ──
/** La cara de alguien en su círculo. `z`: el lado. Sin clave ni nombre, un signo de pregunta */
export function Car({ k, n, z = 48 }) {
  return <i className="lg-k" style={{ '--z': z + 'px' }} aria-hidden="true">{k || n ? <Cara k={k} n={n} t={0} /> : '?'}</i>;
}
/** El logo de un servidor */
export const Lo = ({ sv, z = 44 }) => <Escudo sv={sv} t={z} className="lg-lo" />;

const FL = 'M15 3 6 12l9 9', FR = 'm9 3 9 9-9 9';
export const Flecha = ({ der }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={der ? FR : FL} fill="none" stroke="currentColor" strokeWidth="4" /></svg>;
/** Las dos flechas de una fila que se desliza. `fila`: el `ref` de la lista; `que`: qué son («Afiches»). En la punta dan la vuelta (31/12/2026:
 * en la primera, «anteriores» no hacía nada), y si todo entra no salen */
export function Flechas({ fila, que }) {
  const [sirve, setSirve] = useState(true);
  useEffect(() => {
    const x = fila.current;
    if (!x || !W.ResizeObserver) return undefined;
    const o = new W.ResizeObserver(() => setSirve(x.scrollWidth - x.clientWidth > 8));
    o.observe(x);
    if (x.firstElementChild) o.observe(x.firstElementChild);
    return () => o.disconnect();
  }, [fila]);
  const mover = (d) => {
    const x = fila.current;
    if (!x) return;
    const fin = x.scrollWidth - x.clientWidth, va = d < 0 && x.scrollLeft < 4 ? fin : d > 0 && x.scrollLeft > fin - 4 ? 0 : x.scrollLeft + d * x.clientWidth * 0.82;
    x.scrollTo({ left: va, behavior: quieto() ? 'auto' : 'smooth' });
  };
  if (!sirve) return null;
  return (
    <div className="lg-fl">
      <button type="button" aria-label={que + ': anteriores'} onClick={() => mover(-1)}><Flecha /></button>
      <button type="button" aria-label={que + ': siguientes'} onClick={() => mover(1)}><Flecha der /></button>
    </div>
  );
}
/** Preguntas que se abren. `L`: `[[pregunta, respuesta]]`; `children`: más cosas que se abren, al final */
export function Faq({ titulo, L = [], id, className = '', children }) {
  return (
    <section className={'lg-fq ' + className} id={id}>
      <div className="an">
        <h2 className="gr">{titulo}</h2>
        <div>
          {L.map((q) => <details key={q[0]}><summary>{q[0]}</summary><p>{q[1]}</p></details>)}
          {children}
        </div>
      </div>
    </section>
  );
}
/** El link a una liga */
export const aLiga = (id, sub) => '#/ligas/' + encodeURIComponent(id) + (sub ? '/' + sub : '');
/** El link al perfil de alguien, o nada */
export const aPerfil = (k) => (k ? '#/r/' + encodeURIComponent(k) : undefined);
/** Un `ref` nuevo para una fila que se desliza */
export const useFila = () => useRef(null);

// ── las cuentas de todas las ligas juntas (de las fechas del detalle): quién ganó más batallas ──
export function cuentas(liga, ls, hs, det) {
  const gente = {};
  ls.forEach((L) => {
    const h = hs[L.id];
    ((det[L.id] || {}).fechas || []).forEach((f) => f.b.forEach((b) => {
      if (!b[2]) return;
      // la de alguien contra sí mismo (dos nombres de la misma persona) no cuenta
      const ka = h.kDe(b[0]);
      if (ka && ka === h.kDe(b[1])) return;
      [b[0], b[1]].forEach((raw) => {
        const k = h.kDe(raw);
        const id = k || limpio(raw).toLowerCase();
        const q = gente[id] = gente[id] || { raw, k, L, g: 0, j: 0, ls: new Set() };
        q.ls.add(L.id);
        q.g += b[2] === raw ? 1 : 0;
        q.j += 1;
      });
    }));
  });
  return Object.values(gente).filter((q) => q.g).sort((a, b) => b.g - a.g || a.j - b.j).slice(0, 8);
}

// ── los números de una liga (de sus fechas). Los invitados no cuentan, y un PTB muy lejos del resto es otra escala ──
const ptbOk = (v, tope) => v !== '' && v != null && Number.isFinite(Number(v)) && Number(v) > 0 && Number(v) <= tope;
export function numerosDe(L) {
  const fs = L.fechas || [];
  const orden = [];
  for (let i = fs.length - 1; i >= 0; i--) for (const b of fs[i].b) orden.push(b);
  const todos = [];
  for (const f of fs) for (const b of f.b) for (const v of [b[4], b[5]]) if (ptbOk(v, Infinity)) todos.push(Number(v));
  todos.sort((u, v) => u - v);
  const tope = todos.length ? 2 * todos[Math.floor(todos.length / 2)] : Infinity;
  let alto = null, pareja = null, n = 0, rep = 0;
  const racha = {}, top = {}, dir = {};
  for (const [a, b, g, como, pa, pb, , , ex = ''] of orden) {
    if (!g) continue;
    n += 1;
    if (como === 'replica') rep += 1;
    if (!ex && ptbOk(pa, tope) && ptbOk(pb, tope)) {
      const x = Number(pa), y = Number(pb);
      const m = Math.max(x, y);
      if (!alto || m > alto[0]) alto = [m, x >= y ? a : b, x >= y ? b : a];
      const d = Math.abs(x - y);
      if (!pareja || d < pareja[0]) pareja = [d, a, b];
    }
    const lg = g === a ? 'a' : 'b', lp = g === a ? 'b' : 'a';
    const p = g === a ? b : a;
    if (!ex.includes(lp)) racha[p] = 0;
    if (ex.includes(lg)) continue;
    racha[g] = (racha[g] || 0) + 1;
    if (!top[g] || racha[g] > top[g]) top[g] = racha[g];
    if (como === 'directa') dir[g] = (dir[g] || 0) + 1;
  }
  const max = (o) => Object.entries(o).sort((u, v) => v[1] - u[1])[0];
  return { alto, pareja, racha: max(top), directas: max(dir), n, rep };
}

// ── los 16 del cierre (la Clausura y el evento del Competitivo), contados como el Ranking: sin los fuera de concurso ──
export const CIERRE = 16;
export function topCierre(liga, cual) {
  const t = (liga.d.tabla || []).filter((f) => !f.fc);
  if (cual === 'competitivo') return t.filter((f) => f.rg).sort((a, b) => (b.sc || 0) - (a.sc || 0)).slice(0, CIERRE);
  return t.filter((f) => f.pos).sort((a, b) => a.pos - b.pos).slice(0, CIERRE);
}
/** El último día de la temporada (`fase.termina`) y cuántos días faltan, en hora del este */
export function cierreDe(liga) {
  const fin = (liga.d.fase || {}).termina;
  if (!fin) return { fin: '', dias: NaN };
  const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(liga.ahora));
  return { fin, dias: Math.round((Date.parse(fin) - Date.parse(hoy)) / 86400000) };
}
/** Bajar a una parte de la página (`#lgs-<nombre>`), dentro de `raiz` */
export function bajarA(raiz, nombre) {
  const x = raiz && nombre ? raiz.querySelector('#lgs-' + String(nombre).replace(/[^a-z0-9-]/gi, '')) : null;
  if (!x) return false;
  x.scrollIntoView({ behavior: quieto() ? 'auto' : 'smooth' });
  return true;
}
