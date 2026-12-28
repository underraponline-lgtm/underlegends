// Lo que comparten las partes de la Guía: el texto con negrita y comandos, el buscador, a dónde lleva cada respuesta y
// los dibujos de las respuestas. ⚠️ Todo número que se dibuja aquí sale de la Liga (`liga.d.guia`, `rangos`, `requisitos`, `mw`).
import { num } from '../../liga.js';
import { Cara } from '../piezas.jsx';
import PL from '../../plantilla_llave.json';
import TAGS from '../../tags_catalogo.json';
import { BUSCA, MIDE, PAGINAS, PALABRAS, PIDE, PREGUNTAS, SEMANA } from './guia_textos.jsx';

export const CARTAS = [['servidor', 'Servidor'], ['temporada', 'Temporada'], ['competitivo', 'Competitiva'], ['pais', 'País']];
export const NOMBRE_CARTA = { temporada: 'Temporada', competitivo: 'Competitiva', servidor: 'Servidor', pais: 'País' };
export const RAREZA = TAGS.niveles || {};
export const DURA = { temporada: 'Dura esta temporada', siempre: 'Para siempre', semana: 'Esta semana', estado: 'Mientras dure' };
export const nombreTag = (t) => String(t || '').replace(' x%d', ' ×N').replace('%d', 'N');
export const PUESTOS = ['Campeón', 'Subcampeón', 'Tercero', 'Cuarto', 'Semifinal', 'Cuartos', 'Octavos', 'Dieciseisavos'];
export const LLAVES = [['4-7', '4 a 7'], ['8-15', '8 a 15'], ['16+', '16 o más']];
export const puestoLargo = (p) => (p === 'Cuarto' ? '4.º puesto' : p === 'Cuartos' ? 'Cuartos de final' : p);

/** `**negrita**` y `` `comando` `` de los textos */
export const rico = (t) => String(t || '').split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((p, i) => (p.startsWith('**') && p.length > 4 ? <b key={i}>{p.includes('`') ? rico(p.slice(2, -2)) : p.slice(2, -2)}</b>
  : p.startsWith('`') && p.length > 2 ? <code key={i}>{p.slice(1, -1)}</code> : p));
export const plano = (t) => String(t || '').replace(/\*\*|`/g, '');
export const sin = (s) => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Las partes de la Guía, en orden: [id, nombre corto] */
export const PARTES = [['empieza', 'Empieza aquí'], ['tarjetas', 'Tarjetas'], ['puntos', 'Puntos'], ['rangos', 'Rangos'], ['semana', 'La semana'],
  ['busca', 'Se busca y Tienda'], ['tags', 'Los TAG'], ['paginas', 'Página por página'], ['organizar', 'Organizar']];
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
const baja = (t) => (t ? t[0].toLowerCase() + t.slice(1) : '');
const disputa = (t) => String(t || '').replace('juegas', 'disputas');
/** Una parte del Score: qué mide, cómo se sube y con cuánto se llena */
export const textoScore = (x) => { const y = x[4] || []; return disputa(y[0]) + (y[1] ? ' **Para subirla:** ' + baja(disputa(y[1])) : '') + (y[2] ? ' Se llena con ' + disputa(y[2]) + '.' : ''); };
/** La escala de la Confianza en una frase */
export const textoConf = (C) => C.map(([a, b], j) => (j && j === C.length - 1 ? 'y desde ' + a + ' el ' + b + ' %' : (j ? 'con ' : 'Con ') + a + (j ? ' el ' : (a === 1 ? ' evento' : ' eventos') + ' cuenta el ') + b + ' %' + (j ? '' : ' de tu Score'))).join(', ').replace(', y desde', ' y desde') + '.';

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
    if (cuando) out.splice(Math.max(0, out.findIndex((y) => /^¿Cómo me entero/.test(y.t)) + 1), 0, { t: '¿Cuándo termina la temporada?', x: 'Termina ' + (cuando === 'hoy' || cuando === 'ayer' ? cuando : 'el ' + cuando) + '. El Competitivo y tu Temporada vuelven a cero. Lo que compraste, tus insignias y tus rivalidades se quedan.', v: ['fig', (/\d+/.exec(cuando) || ['Pronto'])[0], 'de ' + ((/ de (\p{L}+)/u.exec(cuando) || [])[1] || 'esta temporada')], d: 'p:Ranking', b: 'Ver cómo va el Ranking', tipo: 'Pregunta', k: 'reinicio reset cero acaba fin' });
  }
  const nPreg = out.length;
  PALABRAS.forEach((x) => out.push({ t: x[0], x: x[1], v: x[2], d: x[3], b: x[4], tipo: 'Significa', k: x[5] }));
  const nPal = out.length;
  const buscados = d.mw && Array.isArray(d.mw.b) ? d.mw.b.length : 0;
  BUSCA.forEach((x) => out.push({ t: x[0], x: x[3], v: x[0] === 'Se busca' ? (buscados ? ['fig', buscados, 'buscados esta semana'] : null) : ['fig', x[1], x[2]], d: 'g-busca', b: 'Ver con lo demás', tipo: 'Cada semana', k: x[0] === 'Se busca' ? 'most wanted buscados' : '' }));
  Object.keys(SEMANA).forEach((g) => SEMANA[g][2].forEach((x, i) => out.push({ t: x[0], x: x[2], v: ['fig', x[1], x[0] === 'Insignias' ? 'para siempre' : SEMANA[g][0].toLowerCase()], d: 'g-semana', b: 'Ver la semana', s: [g, i], tipo: 'Cada semana', k: x[0] === 'Ranking ELO' ? 'ranked divisiones elo piedra' : '' })));
  CARTAS.forEach(([id, n]) => out.push({ t: 'Tarjeta ' + (id === 'competitivo' ? '' : 'de ') + n, x: MIDE[id] + ' Pide: ' + PIDE[id].map((t) => t.replace(/\.$/, '').replace(/^./, (c) => c.toLowerCase())).join('; ') + '.', v: ['card', id], d: 'g-tarjetas', b: 'Ver las cuatro', tipo: 'Tarjeta', s: id, k: 'carta sacar pedir' }));
  const tablas = (G.puntos && G.puntos.tablas) || null;
  if (tablas) {
    PUESTOS.forEach((p) => {
      const partes = LLAVES.map(([e, n]) => { const f = (tablas[e] || []).find((y) => y[0] === p); return f ? 'En una llave de ' + n + ', **' + num(f[1]) + '**.' : ''; }).filter(Boolean).reverse();
      if (partes.length) out.push({ t: puestoLargo(p) + ', cuántos puntos', x: partes.join(' '), v: ['fig', num(((tablas['16+'] || []).find((y) => y[0] === p) || [0, 0])[1]), 'en una llave de 16 o más'], d: 'g-puntos', b: 'Ver todos los puestos', tipo: 'Puntos', k: p === 'Campeón' ? 'primero ganar puesto' : p === 'Subcampeón' ? 'segundo final puesto' : p + ' puesto' });
    });
  }
  const L = d.rangos || [];
  L.forEach((r, i) => out.push({ t: 'Rango ' + r.r, x: rangoTexto(L, i), v: ['letra', r.r, r.color], d: 'g-rangos', b: 'Ver los ocho', tipo: 'Rango', s: i, k: r.mat || '' }));
  (G.score || []).forEach((x, i) => out.push({ t: 'Score: ' + x[1], x: textoScore(x), v: ['fig', x[3] + ' %', 'del Score'], d: 'g-score', b: 'Ver las cinco partes', tipo: 'Score', s: 'b' + i, k: '' }));
  (G.ovr || []).forEach((x) => out.push({ t: 'OVR: ' + (x[0] === 'Most Wanted' ? 'Se busca' : x[0]), x: 'Es el ' + x[1] + ' % del OVR. Cada parte se compara con la mejor de la temporada.', v: ['fig', x[1] + ' %', 'del OVR'], d: 'g-ovr', b: 'Ver las cinco partes', tipo: 'OVR', k: '' }));
  if (Array.isArray(G.conf) && G.conf.length) out.push({ t: 'Confianza', x: 'Multiplica tu Score y premia competir más. ' + textoConf(G.conf), v: ['fig', G.conf[G.conf.length - 1][1] + ' %', 'desde ' + G.conf[G.conf.length - 1][0] + ' eventos'], d: 'g-conf', b: 'Ver la escala', tipo: 'Score', s: 'b5', k: '' });
  PAGINAS.forEach((c, i) => out.push({ t: c[1] + ', cómo funciona', x: c[2] + ' ' + c[3].map((p) => p[1]).join(' '), v: ['foto', 'pg-' + c[0]], d: 'g-paginas', b: 'Ver el paso a paso', tipo: 'Página', s: i, k: 'tutorial' }));
  out.push({ t: 'Plantilla de llave', x: (PL.intro || '') + ' ' + PL.reglas.join(' '), v: ['llave'], d: 'g-organizar', b: 'Copiar la plantilla', tipo: 'Organizar', k: 'organizo organizador publicar' });
  CARTAS.forEach(([id, n]) => ((TAGS.cat || {})[id] || []).forEach((t, i) => out.push({ t: nombreTag(t[0]), x: 'Un TAG ' + String(RAREZA[t[1]] || '').toLowerCase() + ' de la tarjeta ' + (id === 'competitivo' ? '' : 'de ') + n + '. ' + t[2] + (DURA[t[3]] ? ' ' + DURA[t[3]] + '.' : ''), v: ['tag', nombreTag(t[0]), t[1]], d: 'g-tags', b: 'Verlo con los demás', tipo: 'TAG', s: [id, i], k: '' })));
  return { todo: out, nPreg, nPal };
}

const VACIAS = /^(como|que|de|del|la|el|lo|los|las|mi|mis|me|un|una|es|son|por|para|en|se|a|al|y|o|si|yo|tu|su|cual|cuanto|cuantos|cuanta|cuantas|cuando|donde|quien|significa|significan|quiere|quiero|puedo|hago|hacer|hace|hay|tengo|tener|funciona|sirve|da|dan|ver|saber|sobre|con|the)$/;
// lo que la gente escribe con otra palabra
const IGUALES = [['sacar', 'saco', 'pido', 'pedir', 'consigo', 'conseguir', 'obtener', 'obtengo'], ['competir', 'compito', 'inscribirme', 'inscribir', 'inscribo', 'anotarme', 'anotar', 'anoto', 'participar', 'participo'], ['tercero', 'tercer', '3'], ['segundo', 'subcampeon', '2'],
  ['primero', 'campeon', 'ganador', '1'], ['cuarto', '4'], ['tarjeta', 'carta', 'card'], ['subir', 'subo', 'subirlo', 'subirla', 'ganar', 'gano', 'gana'], ['puntos', 'vale', 'valen', 'pts', 'punto'], ['avisos', 'aviso', 'notificacion', 'campana', 'notify', 'enterar', 'entero'], ['borrar', 'borro', 'eliminar', 'elimino'],
  ['foto', 'imagen', 'avatar'], ['cambiar', 'cambio'], ['verificado', 'verificar', 'verificarme', 'verifico', 'verificas', 'verificate', 'verificarse', 'verificacion'], ['empezar', 'empiezo', 'arrancar', 'nuevo'], ['servidor', 'server', 'comunidad']];
const palabras = (t) => sin(t).replace(/(\p{L})-(\p{L})/gu, '$1$2').replace(/\b(\d+)\.[ºo]/g, '$1').split(/[^\p{L}\p{N}%/]+/u).filter(Boolean);
const raiz = (p) => (p.length > 4 ? p.replace(/(es|s)$/, '') : p);
/** Las respuestas que más se parecen a lo escrito, la mejor primero. `null` si no hay nada que buscar */
export function buscar(todo, indice, q) {
  if (sin(q).trim().length < 2) return null;
  const ps = Array.from(new Set(palabras(q))).filter((p) => !VACIAS.test(p) && (p.length > 1 || /\d/.test(p)));
  if (!ps.length) return null;
  const pesa = (W, p) => {
    const r = raiz(p);
    let m = 0;
    for (const w of W) {
      if (w === p || raiz(w) === r) return 8;
      if (w.startsWith(r) && r.length > 1) m = Math.max(m, 5);
      else if (r.length > 3 && w.includes(r)) m = Math.max(m, 3);
    }
    return m;
  };
  const L = [];
  todo.forEach((x, i) => {
    const [t, k, d] = indice[i];
    let n = 0, s = 0;
    ps.forEach((p) => {
      let m = 0;
      [p].concat(IGUALES.find((g) => g.includes(p)) || []).forEach((v) => {
        const e = v === p ? 1 : 0.8, h = pesa(t, v) || pesa(k, v) * 0.9;
        m = Math.max(m, h * e, d.some((w) => w === v || raiz(w) === raiz(v) || (v.length > 2 && w.startsWith(raiz(v)))) ? 1.2 * e : 0);
      });
      if (m) { n += 1; s += m; }
    });
    if (!n) return;
    s += (t.length < 3 ? 1 : 0) + ({ Pregunta: 2, Significa: 2.4, TAG: -2 }[x.tipo] || 0);
    L.push([n, s, x]);
  });
  const mx = L.reduce((m, x) => Math.max(m, x[0]), 0);
  return L.filter((x) => x[0] === mx).sort((a, b) => b[1] - a[1]).slice(0, 30).map((x) => x[2]);
}
export const hacerIndice = (todo) => todo.map((x) => [palabras(x.t), palabras(x.k || ''), palabras(plano(x.x))]);
/** Lo que se buscó, marcado dentro del título */
export function marca(t, q) {
  const n = sin(q).trim(), i = n.length > 1 ? sin(t).indexOf(n) : -1;
  return i < 0 || sin(t).length !== t.length ? t : <>{t.slice(0, i)}<mark>{t.slice(i, i + n.length)}</mark>{t.slice(i + n.length)}</>;
}

/** El dibujo de una respuesta. Sin con qué, nada */
export function Dibujo({ v, liga }) {
  if (!v) return null;
  const [k, a, b, c] = v;
  const r2 = liga.d.r2 ? liga.d.r2 + '/web/' : '';
  const carta = (cual) => { const q = quienCon(liga, cual), u = q ? liga.cartaUrl(q, cual) : ''; return u ? <img className="gv-c" src={u} alt={'La tarjeta de ' + NOMBRE_CARTA[cual] + ' de ' + liga.nombreDe(q, '')} decoding="async" /> : null; };
  if (k === 'card') return carta(a);
  if (k === 'cmd') return <div className="gv-m"><p className="gv-ch"><code>{a}</code></p>{b === 'camp' ? <svg className="gv-ca" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M5 17h14l-1.8-2.6V10a5.2 5.2 0 0 0-10.4 0v4.4zM10 20.5h4" /></svg> : b ? carta(String(b).replace('gu-', '')) : null}</div>;
  if (k === 'fig') return <p className={'gv-f gr' + (String(a).length > 4 ? ' la' : '')}><b>{a}</b><span>{b}</span></p>;
  if (k === 'cuad') return <div className="gv-q"><p>{Array.from({ length: b }, (_, i) => <i key={i} className={i < a ? 'si' : undefined} />)}</p><span>{c}</span></div>;
  if (k === 'logos') { const L = v.slice(1).filter((s) => liga.logo(s)); return L.length ? <div className="gv-l">{L.map((s) => <img key={s} className="log" src={liga.logo(s)} alt={(liga.svs[s] || {}).nombre || s} />)}</div> : null; }
  if (k === 'vs') return <div className="gv-v"><Cara k={a} t={0} /><b className="gr">vs</b><Cara k={b} t={0} /></div>;
  if (k === 'ban') return <div className="gv-v gv-b"><img src={'/banderas/g/' + a + '.webp'} alt="" /><b className="gr">vs</b><img src={'/banderas/g/' + b + '.webp'} alt="" /></div>;
  if (k === 'foto') return r2 ? <img className="gv-p" src={r2 + a + '.webp'} alt="" /> : null;
  if (k === 'podio') return <div className="gv-o" aria-hidden="true"><b className="gr">2</b><b className="gr">1</b><b className="gr">3</b></div>;
  if (k === 'racha') return <div className="gv-r"><p><i className="si">Final</i><i className="si">Final</i><i className="si">Campeón</i><i>Cuartos</i></p><span>Ejemplo: una racha de 3 que se cortó</span></div>;
  if (k === 'letra') return <p className="gv-x gr" style={{ '--c': b }}>{a}</p>;
  if (k === 'letras') { const L = (liga.d.rangos || []).slice().reverse(); return L.length ? <div className="gv-t gr">{L.map((r) => <i key={r.r} style={{ '--c': r.color }}>{r.r}</i>)}</div> : null; }
  if (k === 'llave') return <div className="gv-k"><p>Makmah</p><p>Number</p><p>Tato</p><p>Vilca</p><p className="si">Makmah</p><p className="si">Tato</p><p className="ga">Makmah</p></div>;
  if (k === 'tag') return <p className="gv-g"><span className={'gu-pi n' + String(b).replace(/\D/g, '')}>{a}</span></p>;
  return null;
}

/** De quién se muestra una tarjeta de ejemplo: la tuya si la tienes; si no, la del mejor puesto que la tenga */
export function quienCon(liga, carta) {
  const yo = liga.yo && liga.yo.k;
  if (yo && liga.cartaUrl(yo, carta)) return yo;
  const f = liga.oficiales().find((x) => liga.cartaUrl(x.k, carta));
  return f ? f.k : '';
}
