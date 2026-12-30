// Los datos de Videos: el catálogo (`/videos_liga.json`, y `/videos_fuera.json` sólo cuando alguien busca afuera), cómo se
// lee cada fila, el buscador (todo en el navegador) y lo que queda guardado en este aparato (vistos y guardados).
//
// La forma del catálogo: `{v, cs:[[sigla, canal]], n:{clave: nombre}, c:[[id, i del canal, [claves], título, segundos,
// fecha, corto 0/1, ronda]]}`. Segundos 0 o fecha '': ahí no se muestra nada. Las claves `g--…` no son de la Liga: su
// nombre viene en `n`.
// ⚠️ Quién sale y quién no lo decide el servidor al armar el catálogo: aquí no se agrega a nadie.
// ⚠️ `lg:reels-vistos` y `lg:reels-guardados` son las mismas llaves de la página de hoy (web/src/reels.jsx), copiadas:
// lo que alguien ya vio o guardó allá sigue visto y guardado aquí.
import { useEffect, useState } from 'react';
import { limpio, norm, siglaDe } from '../../liga.js';
import { quieto } from '../../anima.js';
export { quieto };

export const W = typeof window !== 'undefined' ? window : {};
export const RONDAS = ['', 'Filtros', 'Dieciseisavos', 'Octavos', 'Cuartos', 'Semifinal', 'Tercer puesto', 'Final'];
export const TIPOS = [['', 'Todo'], ['b', 'Batallas'], ['f', 'Finales'], ['c', 'Cortos'], ['m', 'Minutazos']];
const MESES = 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(' ');
/** El canal de la Liga: sus videos son «los nuestros» */
const CANAL_UL = /^under legends/i;

export const llano = (s) => norm(String(s || '')).toLowerCase().replace(/[^a-z0-9ñ ]/g, ' ').replace(/\s+/g, ' ').trim();
export const pl = (n, a, b) => n + ' ' + (n === 1 ? a : b || a + 's');
export const mil = (n) => String(Math.trunc(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
export const dur = (s) => (s > 0 ? Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0') : '');
export const junta = (l) => (l.length < 2 ? l[0] || '' : l.slice(0, -1).join(', ') + (/^h?i/i.test(l[l.length - 1]) ? ' e ' : ' y ') + l[l.length - 1]);

/** «27 de diciembre», con el año si no es el de ahora. Sin fecha, nada */
export function fechaTxt(f, ahora) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(f || ''));
  if (!m) return '';
  const a = (ahora || new Date()).getFullYear();
  return Number(m[3]) + ' de ' + MESES[Number(m[2]) - 1] + (Number(m[1]) === a ? '' : ' de ' + m[1]);
}

// ── el catálogo ──
const pedidos = {}, LISTOS = {}, FILAS = {};
function pedir(cual) {
  if (!pedidos[cual]) {
    pedidos[cual] = fetch('/videos_' + cual + '.json', { headers: { accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => (j && Array.isArray(j.c) && Array.isArray(j.cs) ? j : null))
      .catch(() => null)
      .then((j) => { if (j) LISTOS[cual] = j; else delete pedidos[cual]; return j; });
  }
  return pedidos[cual];
}

/** Lo que falta para dibujar la página de videos con sus videos puestos: una promesa, o `null` si el catálogo ya está (rutas.js) */
export const faltaCatalogo = () => (LISTOS.liga ? null : pedir('liga'));

/** Una fila del catálogo, lista para dibujar y para buscar. `fuera`: viene del catálogo de afuera */
function fila(a, J, liga, fuera, n) {
  // el noveno: en los de afuera, que es de un Pro; en los nuestros, el número de la llave de ese corto (`de_llave()` del bot)
  const [i, ic, ks, t, seg, f, co, r, nueve] = a;
  const [sv, canal] = J.cs[ic] || ['', ''];
  const gente = (Array.isArray(ks) ? ks : []).map((k) => {
    const deLiga = !/^g--/.test(k) && liga.existe(k);
    return { k, n: deLiga ? liga.nombreDe(k) : limpio((J.n || {})[k] || '') || limpio(String(k).replace(/^g--/, '')), liga: deLiga };
  }).filter((g) => g.n);
  const tit = limpio(t || '');
  const svN = sv && liga.svs[sv] ? limpio(liga.svs[sv].nombre || '') : '';
  return {
    n, i, sv: sv || '', canal: limpio(canal || ''), gente, t: tit, seg: Number(seg) || 0, f: f || '', co: !!co, r: Number(r) || 0, fuera, pro: fuera && !!nueve, ll: fuera ? 0 : Number(nueve) || 0,
    nuestro: !fuera && CANAL_UL.test(canal || ''),
    mz: /minutazo/i.test(tit),
    ks: gente.map((g) => g.k),
    // por lo que se busca, armado recién cuando alguien busca: son 1.290 videos y el Lobby muestra uno (30/12/2026)
    get b() {
      const x = llano([tit, canal, svN, sv ? siglaDe(sv) : '', RONDAS[Number(r) || 0], gente.map((g) => g.n).join(' ')].join(' '));
      Object.defineProperty(this, 'b', { value: x });
      return x;
    },
  };
}

// las filas de un catálogo, armadas una vez por corrida de datos: las piden el Lobby, Videos y la ventana de la llave
function filas(cual, j, liga) {
  const s = liga.d.sello || '', y = FILAS[cual];
  if (!y || y.j !== j || y.s !== s) FILAS[cual] = { j, s, L: j.c.map((a, n) => fila(a, j, liga, cual === 'fuera', (cual === 'fuera' ? 100000 : 0) + n)) };
  return FILAS[cual].L;
}

/**
 * El catálogo, ya leído: `{liga: [...] | null, fuera: [...] | null, cargando, pedirFuera()}`. El de la Liga se pide al
 * abrir la página; el de afuera, sólo cuando `pedirFuera()` (alguien eligió buscar afuera).
 */
export function useCatalogo(liga) {
  const [L, setL] = useState(() => (LISTOS.liga ? filas('liga', LISTOS.liga, liga) : null));
  const [m, setM] = useState(() => (LISTOS.liga ? Number(LISTOS.liga.m) || 0 : 0));
  const [F, setF] = useState(null);
  const [quiere, setQuiere] = useState(false);
  const [fallo, setFallo] = useState(false);
  const sello = liga.d.sello || '';
  useEffect(() => {
    let vivo = true;
    pedir('liga').then((j) => { if (!vivo) return; if (j) { setL(filas('liga', j, liga)); setM(Number(j.m) || 0); } else setFallo(true); });
    return () => { vivo = false; };
  }, [sello]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!quiere) return undefined;
    let vivo = true;
    pedir('fuera').then((j) => { if (vivo && j) setF(filas('fuera', j, liga)); if (vivo && !j) setQuiere(false); });
    return () => { vivo = false; };
  }, [quiere, sello]); // eslint-disable-line react-hooks/exhaustive-deps
  return { liga: L, sumadas: m, fuera: F, fallo, cargandoFuera: quiere && !F, pedirFuera: () => setQuiere(true) };
}

// ── cómo se nombra un video ──
const CORTE = /\s*(?:\|\||\||│|•|·| - | — |: )\s*/;
// lo que a veces queda pegado al último nombre: la ronda, o una «I» de adorno
const COLA = /\s+(?:\(?(?:gran )?(?:semi ?final(?:es)?|final|cuartos(?: de final)?|octavos|semis?|8vos|4tos)\)?|I)$/i;
const VS = /\s+(?:vs\.?|v\/s|🆚)\s+/i;
/**
 * El título, partido: `{gancho, lados}`. «RESPONDIÓ AL INSTANTE | Lambroggini vs Lizeninn» → gancho y dos lados.
 * Sin un «vs» en el título, `lados` viene vacío y el título va entero.
 */
// un nombre escrito todo en mayúsculas se lee mejor así: «SANGRE AZUL & YAMI» → «Sangre Azul & Yami». Se dejan MC, DJ, R16, CTZ
const bonito = (s) => (s !== s.toUpperCase() || !/[A-ZÁÉÍÓÚÑ]{4}/.test(s) ? s
  : s.replace(/[^\s\-./(&+]+/g, (w) => (w.length < 4 && !/^(?:LOS|LAS|DEL|DE|EL|LA|Y)$/.test(w) || /\d/.test(w) || !/[AEIOUÁÉÍÓÚY]/.test(w) ? w : w[0] + w.slice(1).toLowerCase())));
export function partir(t) {
  const trozos = String(t || '').split(CORTE).filter(Boolean);
  const con = trozos.find((x) => VS.test(' ' + x + ' '));
  if (!con) return { gancho: '', lados: [] };
  const lados = con.split(VS).map((x) => bonito(x.replace(COLA, '').trim())).filter(Boolean);
  if (lados.length < 2 || lados.some((x) => x.length > 34)) return { gancho: '', lados: [] };
  return { gancho: trozos.filter((x) => x !== con)[0] || '', lados };
}
// lo que en un título no es el evento: el año, la ronda, «Batalla», «Fase de liga»
const NO_EV = /^(?:\d{4}(?:\/\d{2,4})?|(?:gran )?final|semi(?:s|final(?:es)?)?|cuartos(?: de final)?|octavos(?: de final)?|\d{1,2}(?:vos|tos|vo|to) de final|dieciseisavos|\d{1,2}(?:vos|tos|vo|to)|tercer(?: y cuarto)? puesto|filtros?|fase de (?:liga|grupos)|batallas?(?: de rap.*)?|pre-?uml|freestyle|rap|i)$/i;
/** El evento de un video, si el título lo dice: «CEKO vs ORDI | FINAL | Conference League 2024» → «Conference League 2024» */
export function eventoDe(x) {
  if (!partir(x.t).lados.length) return '';
  const c = llano(x.canal);
  const ev = String(x.t || '').split(CORTE).map((s) => s.replace(/^[«"“(]+|[»"”)]+$/g, '').replace(/\s+I$/, '').replace(/\s*\((?:semi)?final\)$/i, '').trim())
    .find((s) => s.length > 2 && s.length < 46 && !VS.test(' ' + s + ' ') && !NO_EV.test(s) && llano(s) !== c);
  return ev || '';
}
/** El renglón de abajo de una miniatura: la ronda y el evento; si el título no los dice, de quién es o cuándo salió */
export function subDe(x, ahora) {
  return [RONDAS[x.r], eventoDe(x)].filter(Boolean).join(', ') || (x.mz ? 'Minutazo' : x.fuera ? x.canal : x.co ? 'Corto, ' + (x.sv ? siglaDe(x.sv) : x.canal) : fechaTxt(x.f, ahora) || x.canal || 'Batalla');
}
export const enYoutube = (x) => 'https://www.youtube.com/' + (x.co ? 'shorts/' : 'watch?v=') + encodeURIComponent(x.i);
/** La miniatura de YouTube. `alta`: la vertical de un corto; `grande`: la de portada */
export const miniatura = (i, que) => 'https://i.ytimg.com/vi/' + encodeURIComponent(i) + '/' + (que === 'alta' ? 'oar2' : que === 'grande' ? 'maxresdefault' : 'mqdefault') + '.jpg';

// ── los filtros ──
export const esTipo = (x, t) => !t || (t === 'f' ? x.r === 7 && !x.co : t === 'b' ? !x.co && !x.mz : t === 'c' ? x.co : t === 'm' ? x.mz : true);
/** `ser`: '' todo, 'l' toda la Liga, 'a' todo lo de afuera, 'pr' y 'un' lo de afuera con y sin alguien Pro, '@Canal' un canal de afuera, o
 *  el código de un servidor */
export const esServidor = (x, s) => !s || (s === 'l' ? !x.fuera : s === 'a' ? x.fuera : s === 'pr' || s === 'un' ? x.fuera && x.pro === (s === 'pr') : s[0] === '@' ? x.fuera && x.canal === s.slice(1) : !x.fuera && x.sv === s);
export const buscaAfuera = (s) => s === 'a' || s === 'pr' || s === 'un' || (s || '')[0] === '@';
/** De un video de afuera: «Pro» si ahí compite alguien que en el Ranking global es Pro; si no, «Under» */
export const nivel = (x) => (x.fuera ? (x.pro ? 'Pro' : 'Under') : '');
export const pasaTexto = (x, q) => !q || q.split(' ').every((p) => x.b.includes(p));

/** Quiénes salen más en esos videos: `[[clave, nombre, cuántos, deLaLiga]]` */
export function genteDe(xs, max) {
  const n = {}, r = {};
  xs.forEach((x) => x.gente.forEach((g) => { n[g.k] = (n[g.k] || 0) + 1; r[g.k] = g; }));
  return Object.keys(n).sort((a, b) => n[b] - n[a] || a.localeCompare(b)).slice(0, max).map((k) => [k, r[k].n, n[k], r[k].liga]);
}

// ── lo que queda en este aparato ──
const leer = (k) => { try { const v = JSON.parse(localStorage.getItem(k) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
const poner = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* vale para esta visita */ } };
const L_VISTOS = 'lg:reels-vistos', L_GUARDO = 'lg:reels-guardados';
const oyen = new Set();
const avisar = () => oyen.forEach((f) => f());
/** Un video es «visto» cuando corrió tres segundos o llegó al final */
export function marcarVisto(vid) {
  if (!vid) return;
  const xs = leer(L_VISTOS);
  if (xs[xs.length - 1] === vid) return;
  poner(L_VISTOS, xs.filter((v) => v !== vid).concat(vid).slice(-1500));
  avisar();
}
export function alternarGuardado(vid) {
  const xs = leer(L_GUARDO);
  poner(L_GUARDO, xs.includes(vid) ? xs.filter((v) => v !== vid) : xs.concat(vid).slice(-500));
  avisar();
}
const L_FUEGO = 'lg:reels-fuego', L_MENOS = 'lg:reels-menos';
const conmuta = (k, v, tope) => { const xs = leer(k); poner(k, xs.includes(v) ? xs.filter((y) => y !== v) : xs.concat(v).slice(-tope)); avisar(); };
export const alternarFuego = (vid) => conmuta(L_FUEGO, vid, 1500);
export const alternarMenos = (canal) => conmuta(L_MENOS, canal, 200);
/** `{vistos, guardados, fuegos, menos}`, cada uno un Set, al día */
export function useMios() {
  const [, set] = useState(0);
  useEffect(() => { const f = () => set((n) => n + 1); oyen.add(f); return () => { oyen.delete(f); }; }, []);
  return { vistos: new Set(leer(L_VISTOS)), guardados: new Set(leer(L_GUARDO)), fuegos: new Set(leer(L_FUEGO)), menos: new Set(leer(L_MENOS)) };
}

/** ¿La pantalla es angosta? (`px`: desde qué ancho ya no) */
export function useAngosta(px = 640) {
  const q = '(max-width:' + px + 'px)';
  const [si, setSi] = useState(() => !!(W.matchMedia && W.matchMedia(q).matches));
  useEffect(() => {
    if (!W.matchMedia) return undefined;
    const m = W.matchMedia(q), f = () => setSi(m.matches);
    f();
    if (m.addEventListener) m.addEventListener('change', f); else m.addListener(f);
    return () => { if (m.removeEventListener) m.removeEventListener('change', f); else m.removeListener(f); };
  }, [q]);
  return si;
}
