// Lo que comparten las partes de la Guía: el texto con negrita y comandos, el buscador, a dónde lleva cada respuesta y
// los dibujos de las respuestas. ⚠️ Todo número que se dibuja aquí sale de la Liga (`liga.d.guia`, `rangos`, `requisitos`, `mw`).
import { num } from '../../liga.js';
import { Escudo, Tarjeta } from '../piezas.jsx';
import TAGS from '../../tags_catalogo.json';
import { BUSCA, DICE, MIDE, PAGINAS, PALABRAS, PIDE, PREGUNTAS, SEMANA } from './guia_textos.jsx';

export const CARTAS = [['servidor', 'Servidor'], ['temporada', 'Temporada'], ['competitivo', 'Competitiva'], ['pais', 'País']];
export const NOMBRE_CARTA = { temporada: 'Temporada', competitivo: 'Competitiva', servidor: 'Servidor', pais: 'País' };
export const RAREZA = TAGS.niveles || {};
export const DURA = { temporada: 'Dura esta temporada', siempre: 'Para siempre', semana: 'Esta semana', estado: 'Mientras dure' };
export const nombreTag = (t) => String(t || '').replace(' x%d', ' ×N').replace('%d', 'N');
export const PUESTOS = ['Campeón', 'Subcampeón', 'Tercero', 'Cuarto', 'Semifinal', 'Cuartos', 'Octavos', 'Dieciseisavos'];
export const LLAVES = [['4-7', '4 a 7'], ['8-15', '8 a 15'], ['16+', '16 o más']];
export const puestoLargo = (p) => (p === 'Cuarto' ? '4.º puesto' : p === 'Cuartos' ? 'Cuartos de final' : p);

/** `**negrita**` y `` `comando` `` de los textos */
export const rico = (t) => String(t || '').split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((p, i) => (p.startsWith('**') && p.length > 4 ? <b key={i}>{p.slice(2, -2)}</b>
  : p.startsWith('`') && p.length > 2 ? <code key={i}>{p.slice(1, -1)}</code> : p));
export const plano = (t) => String(t || '').replace(/\*\*|`/g, '');
export const sin = (s) => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Las partes de la Guía, en orden: [id, nombre corto] */
export const PARTES = [['empieza', 'Empieza'], ['tarjetas', 'Tarjetas'], ['puntos', 'Puntos'], ['rangos', 'Rangos'], ['semana', 'La semana'],
  ['busca', 'Se busca'], ['tags', 'Los TAG'], ['paginas', 'Páginas'], ['organizar', 'Organizar']];
const PARTE_DE = { 'g-empieza': 'empieza', 'g-tarjetas': 'tarjetas', 'g-puntos': 'puntos', 'g-rangos': 'rangos', 'g-score': 'rangos', 'g-conf': 'rangos',
  'g-ovr': 'rangos', 'g-semana': 'semana', 'g-busca': 'busca', 'g-tags': 'tags', 'g-paginas': 'paginas', 'g-organizar': 'organizar' };
const RUTA_DE = { eventos: 'eventos', ranking: 'ranking', 'tu cuenta': 'cuenta', servidores: 'socios', crews: 'crews', comunidad: 'publicaciones',
  'el pase rapero': 'pase', publicaciones: 'publicaciones', ligas: 'ligas', 'la tienda': 'tienda' };
const RUTA_FINA = { 'eventos, competencias': 'competencias', 'ranking, duelos': 'ranking/duelos', 'ranking, rachas': 'ranking/rachas',
  'ranking, se busca': 'ranking/mw', 'tu cuenta, verificarte': 'cuenta/verificar' };
/** A dónde lleva el botón de una respuesta: `{ parte }` (dentro de la Guía), `{ ruta }`, `{ href }` o `{ ulaya }` */
export function destino(d) {
  const s = String(d || '');
  if (PARTE_DE[s]) return { parte: PARTE_DE[s] };
  if (s === 'u:') return { ulaya: true };
  if (s === 'h:avi') return { ruta: 'eventos/avisos' };
  if (s === 'r:privacidad') return { href: '/privacidad.html' };
  if (s.startsWith('p:')) {
    const t = s.slice(2).toLowerCase();
    const r = RUTA_FINA[t] || RUTA_DE[t] || RUTA_DE[t.split(',')[0].trim()];
    return r ? { ruta: r } : null;
  }
  return null;
}

const rangoTexto = (L, i) => {
  const r = L[i];
  const m = r.mat === 'rubi' ? 'rubí' : r.mat;
  return (r.min ? 'De ' + r.min + ' a ' + (i ? L[i - 1].min - 1 : 100) + ' de Score.' : 'Menos de ' + L[i - 1].min + ' de Score.') + (m ? ' Su tarjeta es de ' + m + '.' : '');
};
export { rangoTexto };

/**
 * Todo lo que encuentra el buscador: `{ t, x, v, d, b, tipo, k }` (título, respuesta, dibujo, destino, botón, de qué es,
 * palabras para buscar). Lo fijo sale de `guia_textos.jsx`; los puntos, los rangos, el Score, el OVR y los TAG, de la Liga.
 */
export function armarTodo(liga) {
  const d = liga.d || {};
  const G = d.guia || {};
  const out = [];
  const fase = d.fase || null;
  PREGUNTAS.forEach((x) => out.push({ t: x[0], x: x[1], v: x[2], d: x[3], b: x[4], tipo: 'Pregunta', k: x[5] }));
  if (fase && fase.termina && !liga.pre) {
    const cuando = liga.fechaLarga(/^\d{4}-\d\d-\d\d$/.test(fase.termina) ? fase.termina + 'T17:00:00Z' : fase.termina);
    if (cuando) out.push({ t: '¿Cuándo termina la temporada?', x: 'Termina ' + (cuando === 'hoy' || cuando === 'ayer' ? cuando : 'el ' + cuando) + '. El Competitivo y tu Temporada vuelven a cero. Lo que compraste, tus insignias y tus rivalidades se quedan.', v: null, d: 'p:Ranking', b: 'Ver cómo va el Ranking', tipo: 'Pregunta', k: 'reinicio reset cero acaba fin' });
  }
  const nPreg = out.length;
  PALABRAS.forEach((x) => out.push({ t: x[0], x: x[1], v: x[2], d: x[3], b: x[4], tipo: 'Significa', k: x[5] }));
  const nPal = out.length;
  const buscados = d.mw && Array.isArray(d.mw.b) ? d.mw.b.length : 0;
  BUSCA.forEach((x) => out.push({ t: x[0], x: x[3], v: x[0] === 'Se busca' ? (buscados ? ['fig', buscados, 'buscados esta semana'] : null) : ['fig', x[1], x[2]], d: 'g-busca', b: 'Ver con lo demás', tipo: 'Cada semana', k: x[0] === 'Se busca' ? 'most wanted buscados' : '' }));
  Object.keys(SEMANA).forEach((g) => SEMANA[g][2].forEach((x) => out.push({ t: x[0], x: x[2], v: ['fig', x[1], SEMANA[g][0].toLowerCase()], d: 'g-semana', b: 'Ver la semana entera', tipo: 'Cada semana', k: '' })));
  CARTAS.forEach(([id, n]) => out.push({ t: 'Tarjeta ' + (id === 'competitivo' ? '' : 'de ') + n, x: MIDE[id] + ' Pide: ' + PIDE[id].map((t) => t.replace(/\.$/, '')).join('; ') + '.', v: ['card', id], d: 'g-tarjetas', b: 'Ver las cuatro', tipo: 'Tarjeta', k: (DICE[id] || []).map((s) => s[0]).join(' ') }));
  const tablas = (G.puntos && G.puntos.tablas) || null;
  if (tablas) {
    PUESTOS.forEach((p) => {
      const partes = LLAVES.map(([e, n]) => { const f = (tablas[e] || []).find((y) => y[0] === p); return f ? 'En una llave de ' + n + ', **' + num(f[1]) + '**.' : ''; }).filter(Boolean).reverse();
      if (partes.length) out.push({ t: puestoLargo(p) + ', cuántos puntos', x: partes.join(' '), v: null, d: 'g-puntos', b: 'Armar mi resultado', tipo: 'Puntos', k: 'puesto vale da' });
    });
  }
  const L = d.rangos || [];
  L.forEach((r, i) => out.push({ t: 'Rango ' + r.r, x: rangoTexto(L, i), v: ['letra', r.r, r.color], d: 'g-rangos', b: 'Ver los ocho', tipo: 'Rango', k: r.mat || '' }));
  (G.score || []).forEach((x) => out.push({ t: 'Score: ' + x[1], x: (x[4] && x[4][0] ? x[4][0] + ' ' : '') + (x[4] && x[4][1] ? '**Para subirla:** ' + x[4][1] : ''), v: ['fig', x[3] + ' %', 'del Score'], d: 'g-score', b: 'Ver las cinco partes', tipo: 'Score', k: '' }));
  (G.ovr || []).forEach((x) => out.push({ t: 'OVR: ' + (x[0] === 'Most Wanted' ? 'Se busca' : x[0]), x: 'Es el ' + x[1] + ' % del OVR. Cada parte se compara con la mejor de la temporada.', v: ['fig', x[1] + ' %', 'del OVR'], d: 'g-ovr', b: 'Ver las partes', tipo: 'OVR', k: '' }));
  PAGINAS.forEach((c) => out.push({ t: c[1] + ', cómo funciona', x: c[2] + ' ' + c[3].map((p) => p[1]).join(' '), v: null, d: 'g-paginas', b: 'Ver el paso a paso', tipo: 'Página', k: 'tutorial ayuda como se usa' }));
  CARTAS.forEach(([id, n]) => ((TAGS.cat || {})[id] || []).forEach((t) => out.push({ t: nombreTag(t[0]), x: 'Un TAG ' + String(RAREZA[t[1]] || '').toLowerCase() + ' de la tarjeta ' + (id === 'competitivo' ? '' : 'de ') + n + '. ' + t[2], v: ['tag', nombreTag(t[0]), t[1]], d: 'g-tags', b: 'Ver todos los TAG', tipo: 'TAG', k: 'cartel' })));
  return { todo: out, nPreg, nPal };
}

const VACIAS = new Set('como que de del la el lo los las mi mis me un una es son por para en se a al y o si yo tu su cual cuanto cuantos cuanta cuantas cuando donde quien hay puedo hago tengo'.split(' '));
const palabras = (t) => sin(t).split(/[^\p{L}\p{N}%/]+/u).filter(Boolean);
const raiz = (p) => (p.length > 4 ? p.replace(/(es|s|ar|er|ir|ando|iendo)$/, '') : p);
/** Las respuestas que más se parecen a lo escrito, la mejor primero. `null` si no hay nada que buscar */
export function buscar(todo, indice, q) {
  const ps = Array.from(new Set(palabras(q))).filter((p) => !VACIAS.has(p) && (p.length > 1 || /\d/.test(p)));
  if (!ps.length) return null;
  const pesa = (W, p) => {
    const r = raiz(p);
    let m = 0;
    for (const w of W) {
      if (w === p || raiz(w) === r) return 8;
      if (r.length > 1 && w.startsWith(r)) m = Math.max(m, 5);
      else if (r.length > 3 && w.includes(r)) m = Math.max(m, 2);
    }
    return m;
  };
  const L = [];
  todo.forEach((x, i) => {
    const [t, k, c] = indice[i];
    let n = 0;
    let s = 0;
    ps.forEach((p) => { const m = Math.max(pesa(t, p) * 3, pesa(k, p) * 2, pesa(c, p)); if (m) { n += 1; s += m; } });
    if (n) L.push([n, s, x]);
  });
  const mx = L.reduce((m, x) => Math.max(m, x[0]), 0);
  return L.filter((x) => x[0] === mx).sort((a, b) => b[1] - a[1]).slice(0, 30).map((x) => x[2]);
}
export const hacerIndice = (todo) => todo.map((x) => [palabras(x.t), palabras(x.k || ''), palabras(plano(x.x))]);

/** El dibujo de una respuesta. Sin con qué, nada */
export function Dibujo({ v, liga }) {
  if (!v) return null;
  const [k, a, b, c] = v;
  if (k === 'fig') return <p className={'gv-f gr' + (String(a).length > 4 ? ' la' : '')}><b>{a}</b><span>{b}</span></p>;
  if (k === 'cuad') return <div className="gv-q"><p>{Array.from({ length: b }, (_, i) => <i key={i} className={i < a ? 'si' : undefined} />)}</p><span>{c}</span></div>;
  if (k === 'cmd') return <p className="gv-m"><code>{a}</code></p>;
  if (k === 'podio') return <div className="gv-o" aria-hidden="true"><b className="gr">2</b><b className="gr">1</b><b className="gr">3</b></div>;
  if (k === 'tag') return <p className="gv-g"><span className={'gu-pi n' + String(b).replace(/\D/g, '')}>{a}</span></p>;
  if (k === 'letra') return <p className="gv-t gr"><i style={{ '--c': b }}>{a}</i></p>;
  if (k === 'letras') { const L = (liga.d.rangos || []).slice().reverse(); return L.length ? <div className="gv-t gr">{L.map((r) => <i key={r.r} style={{ '--c': r.color }}>{r.r}</i>)}</div> : null; }
  if (k === 'logos') { const svs = ((liga.d.svs) || []).filter((s) => s && s.sv && liga.logo(s.sv)).slice(0, 3); return svs.length ? <div className="gv-l">{svs.map((s) => <Escudo key={s.sv} sv={s.sv} t={84} alt={s.nombre || ''} />)}</div> : null; }
  if (k === 'card') { const q = quienCon(liga, a); return q ? <Tarjeta k={q} carta={a} chica className="gv-c" /> : null; }
  return null;
}

/** De quién se muestra una tarjeta de ejemplo: la tuya si la tienes; si no, la del mejor puesto que la tenga */
export function quienCon(liga, carta) {
  const yo = liga.yo && liga.yo.k;
  if (yo && liga.cartaUrl(yo, carta)) return yo;
  const f = liga.oficiales().find((x) => liga.cartaUrl(x.k, carta));
  return f ? f.k : '';
}
