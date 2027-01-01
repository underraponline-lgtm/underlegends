// 🃏 LA TARJETA DE CREW EN LA PÁGINA (26/12/2026): el dibujo, las cifras y lo que un editor necesita. Las reglas, las piezas
// y qué se gana con qué viven en bot/crew_carta.js, el mismo archivo que usa el objeto para validar: acá no hay ni una.
//
// 🎨 Cada cosa que se elige es un `case` de acá: se cambia cómo se ve sin tocar las reglas. La tarjeta entera, también su
// estilo, es del chat de Crews (Dlx, 27/12/2026: «la idea es que crews se encargue de todo eso»).
//
// 🧑 ES DE UN RAPERO: `de` dice de quién (su clave). El modelo es uno por crew y a cada miembro le sale con su foto y sus cifras.
//
//   <CartaCrew carta de="konan" v={…de armarCrews()} cifras={cifrasCrew(v, liga)} suyas={(k) => cifrasSuyas(v, k, liga)}
//     cara={(k) => url} foto={(escena) => url} tier={{nombre, color}} />
//   const ed = useCarta(inicial, mia.meritos)   → ed.carta, ed.elegir('logo'), ed.intercambiar('logo', 'ovr'), ed.deshacer()…
//   El taller para probarlo todo, con el arrastre ya resuelto: web/src/crewtaller.jsx
import { useId, useMemo, useReducer, useState } from 'react';
import * as C from '../../bot/crew_carta.js';
import { TEXTURAS, TEXTURA_TAM, SIMBOLOS, FORMAS } from '../../bot/escudo_piezas.js';
import { Escudo, escudoDe } from './escudo.jsx';
import { siluetaDe } from './sin_foto.js';
import EST from './estilos_juego.json';
import { anchoDe, pctPara } from './ancho_letra.js';
import { Marcador, puedeMarcador } from './marcador.jsx';

export * from '../../bot/crew_carta.js';

const DIA = 86400000;
// de 100,000 para arriba, «148K»: con siete signos la cifra quedaba más chica que las de al lado
const mil = (n) => (n >= 1e6 ? (Math.floor(n / 1e4) / 100).toFixed(2).replace(/0$/, '') + 'M' : n >= 100000 ? Math.floor(n / 1000) + 'K' : Math.round(n).toLocaleString('es-MX'));
/** Las cifras que la crew tiene HOY, ya escritas: `{puntos: '12,300'}`. Lo que no tiene dato no está, y la tarjeta no lo
 *  dibuja. `v`: su fila de `armarCrews()`; `puesto`: su lugar en el ranking de crews, si se sabe. */
export function cifrasCrew(v, liga, puesto) {
  const suma = (f) => v.filas.reduce((n, x) => n + (Number(f(x)) || 0), 0);
  const u = (v.c.mer || [])[1], du = suma((f) => (f.du || [])[0]), dt = suma((f) => (f.du || [])[1]);
  const out = { puesto: puesto ? '#' + puesto : '', puntos: v.pts ? mil(v.pts) : '', semana: mil(v.semPts || 0), gente: String(v.ks.length), activos: v.jugaron + '/' + v.ks.length,
    unidas: u === undefined ? '' : String(u), eventos: mil(suma((f) => f.ev)), podios: mil(suma((f) => f.pod)), duelos: mil(du),
    oros: mil(suma((f) => f.oro)), promedio: v.pts && v.ks.length ? mil(v.pts / v.ks.length) : '', porduelos: dt ? Math.round((du * 100) / dt) + '%' : '', mejor: v.mejor || '',
    letra: v.letra || '', paises: v.ccs.length ? String(v.ccs.length) : '', dias: v.c.creada && !v.c.oficial ? mil(Math.max(0, Math.floor((liga.ahora - v.c.creada) / DIA))) : '' };
  for (const k of Object.keys(out)) if (!out[k]) delete out[k];
  return out;
}

/** Desde cuándo está alguien en la crew, en milisegundos, o 0. Las crews de antes se pasaron todas juntas el 19/10/2026: de su
 *  gente no se sabe desde cuándo está, y esa fecha no se muestra (tampoco la de la fundación). */
export const desdeDe = (v, k) => { const g = (v.c.gente || []).find((x) => x[0] === k); return g && g[2] && !(v.c.oficial && g[2] === v.c.creada) ? g[2] : 0; };
/** Sus puntos, escritos como en la Temporada (`puntos_k()` de 01_Temporada/normal_v3.py): 1250 → 1.3K, 12500 → 13K. */
export const comoTemporada = (n) => (n >= 10000 ? Math.round(n / 1000) : (Math.round(n / 100) / 10).toFixed(1)) + 'K';
/** Las cifras de un rapero en su crew, ya escritas, como `cifrasCrew()`. `sem`: sus puntos de la semana, si se saben. */
export function cifrasSuyas(v, k, liga, sem) {
  const f = v.filas.find((x) => x.k === k), d = desdeDe(v, k), out = { dias: d ? mil(Math.max(0, Math.floor((liga.ahora - d) / DIA))) : '', semana: sem === undefined ? '' : mil(sem) };
  if (f) {
    const pts = Number(f.pts) || 0, todos = v.filas.reduce((n, x) => n + (Number(x.pts) || 0), 0), [du, dt] = [0, 1].map((i) => Number((f.du || [])[i]) || 0);
    Object.assign(out, { puntos: comoTemporada(pts), eventos: mil(Number(f.ev) || 0), podios: mil(Number(f.pod) || 0), misiones: mil(Number(f.mic) || 0),
      racha: (f.rch || [0, 0]).join('/'), mw: (Number(f.caz) || 0) + '/' + (Number(f.czd) || 0), oros: mil(Number(f.oro) || 0), duelos: mil(du), porduelos: dt ? Math.round((du * 100) / dt) + '%' : '', letra: f.rg || '',
      lugar: pts ? '#' + (v.filas.filter((x) => (Number(x.pts) || 0) > pts).length + 1) : '', aporte: pts ? Math.max(1, Math.round((pts * 100) / todos)) + '%' : '' });
  }
  for (const q of Object.keys(out)) if (!out[q]) delete out[q];
  // las seis de la Temporada tienen su lugar aunque falte el dato, igual que allá, y sin haber competido van con «—»
  if (f && !Number(f.ev)) for (const q of C.SEIS) out[q] = '';
  for (const q of C.SEIS) out[q] = out[q] || '—';
  return out;
}

/** La figura: quien más puntos lleva en la temporada. `''` si nadie sumó. */
export const figuraDe = (v) => v.filas.reduce((m, f) => ((Number(f.pts) || 0) > (m ? m.pts : 0) ? f : m), null);
/** El Líder, si la crew tiene. */
export const liderDe = (v) => ((v.c.gente || []).find((g) => g[1] === 'lider') || [])[0] || '';
const MESES = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];

const ANCLA = { izq: 'start', centro: 'middle', der: 'end' };
/** Cada letra: con qué ancho de Archivo va (de 62 a 125 %). Cuánto ocupa un texto lo dice `anchoDe()`. */
const TIPO = { condensada: 62, gruesa: 100, ancha: 125, angosta: 78 };
const tipo = (l) => TIPO[l] || (['sombra', 'doble', 'llena', 'marcador'].includes(l) ? TIPO.condensada : TIPO.gruesa);
/** El tamaño con el que un texto entra siempre en su caja: se achica hasta entrar (los nombres de crew llegan a 24 letras). */
const entra = (txt, w, letra) => (w - 16) / anchoDe(txt, tipo(letra));
function Texto({ r, lado, txt, col, letra = 'gruesa', alto = 0.82, peso = 900, y, tam, som, eco, hondo }) {
  const fs = tam || Math.min(r.h * alto, entra(txt, r.w, letra));
  const x = lado === 'izq' ? r.x + 8 : lado === 'der' ? r.x + r.w - 8 : r.x + r.w / 2, cy = y === undefined ? r.y + r.h / 2 : y;
  const hueco = letra === 'contorno', k = Math.max(1.5, fs * 0.07);
  const t = (n, x2, y2, extra) => <text key={n} x={x2} y={y2} dy="0.35em" textAnchor={ANCLA[lado]} fontSize={fs} fontWeight={peso} fill={col} {...extra}
    fontStyle={letra === 'inclinada' ? 'italic' : undefined} transform={letra === 'inclinada' ? 'translate(' + cy * 0.14 + ' 0) skewX(-8)' : undefined}
    style={{ fontFamily: 'Archivo,sans-serif', fontStretch: (letra === 'llena' ? pctPara(txt, r.w - 16, fs) : tipo(letra)) + '%', fontKerning: 'none', wordSpacing: '.14em' }}>{txt}</text>;
  // sin `kerning`: el de Archivo monta la X sobre la L, y «DLX» se leía «DIX» (27/12/2026)
  // las letras variables se dibujan en pedazos que se pisan: el borde va por detrás y el relleno tapa las uniones
  if (hueco) return t(0, x, cy, { fill: hondo || '#030304', stroke: col, strokeWidth: Math.max(2.4, fs * 0.1), strokeLinejoin: 'round', paintOrder: 'stroke' });
  if (letra === 'sombra') return <>{t(1, x + k, cy + k, { fill: som || '#030304' })}{t(0, x, cy)}</>;
  if (letra === 'doble') return <>{t(1, x + k * 1.3, cy + k * 1.3, { fill: som || eco || '#030304' })}{t(0, x, cy)}</>;
  return t(0, x, cy);
}
/** El nombre: en dos líneas si así sale más grande («Rimadores Internacionales» en una sola quedaba en 14 px). */
/** En qué líneas va un nombre y de qué tamaño: `{ls, fs, ancho}`. De los cortes que salen igual de grandes, el más parejo:
 *  «EL RIMADOR / INTERNACIONAL» y no «EL / RIMADOR INTERNACIONAL». */
function parte(txt, r, letra, alto) {
  const ps = txt.split(' '), largo = (xs) => Math.max(...xs.map((x) => anchoDe(x, tipo(letra))));
  let ls = [txt], fs = Math.min(r.h * alto, entra(txt, r.w, letra));
  for (let i = 1; i < ps.length; i++) {
    const dos = [ps.slice(0, i).join(' '), ps.slice(i).join(' ')], f = Math.min((r.h * alto) / 1.9, entra(dos[0], r.w, letra), entra(dos[1], r.w, letra));
    if (ls.length < 2 ? f > fs * 1.08 : f > fs * 1.01 || (f > fs * 0.99 && largo(dos) < largo(ls))) { ls = dos; fs = f; }
  }
  return { ls, fs, ancho: largo(ls) * fs };
}
function Nombre({ r, lado, txt, col, letra, alto = 0.82, som, eco, hondo }) {
  const { ls, fs } = parte(txt, r, letra, alto);
  return ls.map((l, i) => <Texto key={i} r={r} lado={lado} txt={l} col={col} letra={letra} som={som} eco={eco} hondo={hondo} tam={fs} y={r.y + r.h / 2 + (i - (ls.length - 1) / 2) * fs * 0.94} />);
}
/** La frase, en una o dos líneas. */
function Frase({ r, lado, txt, col }) {
  const ps = txt.split(' ');
  let corte = ps.length;
  if (r.h > 40 && txt.length > 22) { corte = 1; while (corte < ps.length - 1 && ps.slice(0, corte).join(' ').length < txt.length / 2) corte += 1; }
  const ls = [ps.slice(0, corte).join(' '), ps.slice(corte).join(' ')].filter(Boolean);
  const fs = Math.min(14, (r.w - 16) / (Math.max(...ls.map((x) => x.length)) * 0.55));
  const x = lado === 'izq' ? r.x + 8 : lado === 'der' ? r.x + r.w - 8 : r.x + r.w / 2;
  return ls.map((l, i) => <text key={i} x={x} y={r.y + r.h / 2 + (i - (ls.length - 1) / 2) * fs * 1.25} dy="0.35em" textAnchor={ANCLA[lado]} fontSize={fs} fontWeight="700" fill={col}
    style={{ fontFamily: 'Archivo,sans-serif' }}>{l}</text>);
}

function Fondo({ c, id }) {
  const a = '#' + c.a, b = '#' + c.b, W = C.ANCHO, H = C.ALTO;
  const lleno = (f) => <rect width={W} height={H} fill={f} />;
  switch (c.fondo) {
    case 'degradado': return <><defs><linearGradient id={id + 'g'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient></defs>{lleno('url(#' + id + 'g)')}</>;
    case 'partido': return <>{lleno(a)}<rect x={W / 2} width={W / 2} height={H} fill={b} /></>;
    case 'diagonal': return <>{lleno(a)}<path d={'M' + W + ' ' + H * 0.2 + ' V' + H + ' H0 V' + H * 0.8 + ' Z'} fill={b} /></>;
    case 'franja': return <>{lleno(a)}<rect y={H * 0.56} width={W} height={H * 0.24} fill={b} /></>;
    case 'rayos': return <>{lleno(a)}{Array.from({ length: 12 }, (_, i) => { const p = (g) => [W / 2 + 460 * Math.cos(g), H * 0.36 + 460 * Math.sin(g)].join(' '); const g = (i * Math.PI) / 6; return <path key={i} d={'M' + W / 2 + ' ' + H * 0.36 + ' L' + p(g) + ' L' + p(g + Math.PI / 12) + ' Z'} fill={b} />; })}</>;
    case 'foco': return <><defs><radialGradient id={id + 'g'} cx="0.5" cy="0.34" r="0.7"><stop offset="0" stopColor={b} /><stop offset="1" stopColor={a} /></radialGradient></defs>{lleno('url(#' + id + 'g)')}</>;
    case 'horizonte': return <>{lleno(a)}<path d={'M0 ' + H * 0.74 + ' L52 ' + H * 0.62 + ' L96 ' + H * 0.71 + ' L158 ' + H * 0.56 + ' L214 ' + H * 0.7 + ' L256 ' + H * 0.61 + ' L300 ' + H * 0.7 + ' V' + H + ' H0 Z'} fill={b} /></>;
    case 'corte': return <>{lleno(a)}<rect y={C.lineaCorte(c)} width={W} height={H - C.lineaCorte(c)} fill={b} /></>;
    case 'rasgado': { const ys = (o) => Array.from({ length: 31 }, (_, i) => 'L' + i * 10 + ' ' + (H * 0.545 + o + Math.sin(i * 0.5) * 5 + (((i * 7919) % 13) - 6) * 1.1)).join(' '); return <>{lleno(a)}<path d={'M0 ' + H + ' ' + ys(-7) + ' V' + H + ' Z'} fill="#f6f6f6" opacity="0.85" /><path d={'M0 ' + H + ' ' + ys(0) + ' V' + H + ' Z'} fill={b} /></>; }
    case 'disco': return <>{lleno(a)}<circle cx={W / 2} cy={H * 0.36} r="138" fill={b} /></>;
    case 'aspa': return <>{lleno(a)}<path d={'M0 0 H62 L' + W + ' ' + (H - 62) + ' V' + H + ' H' + (W - 62) + ' L0 62 Z M' + W + ' 0 H' + (W - 62) + ' L0 ' + (H - 62) + ' V' + H + ' H62 L' + W + ' 62 Z'} fill={b} /></>;
    case 'cuadros': return <>{lleno(a)}{Array.from({ length: 24 }, (_, i) => ((i % 4) + Math.floor(i / 4)) % 2 ? <rect key={i} x={(i % 4) * 75} y={Math.floor(i / 4) * 73} width="75" height="73" fill={b} /> : null)}</>;
    case 'escalera': return <>{lleno(a)}<path d={'M0 ' + H + ' V334 H60 V282 H120 V230 H180 V178 H240 V126 H300 V' + H + ' Z'} fill={b} /></>;
    case 'ondas': return <>{lleno(a)}<path d={[0, 1, 2, 3, 4].map((i) => 'M-10 ' + (62 + i * 88) + ' q40 -34 80 0 t80 0 t80 0 t80 0 v34 q-40 34 -80 0 t-80 0 t-80 0 t-80 0 Z').join(' ')} fill={b} /></>;
    case 'brochazo': return <>{lleno(a)}<path transform={'scale(1 ' + C.ALTO / 420 + ')'} d="M-10 196 L38 176 L120 168 L210 150 L312 138 L304 172 L312 196 L298 226 L310 262 L236 272 L150 288 L64 292 L-10 312 L4 280 L-10 252 L6 226 Z M20 164 L180 134 L176 142 L24 172 Z M120 300 L286 280 L282 288 L124 308 Z" fill={b} /></>;
    // la cortina pintada: el mural arriba, con las lamas, y abajo lo oscuro del local
    case 'persiana': return <><defs><clipPath id={id + 'p'}><rect width={W} height={LAMAS} /></clipPath></defs>{lleno(a)}<g clipPath={'url(#' + id + 'p)'}>{Array.from({ length: 8 }, (_, i) => { const p = (g) => [W / 2 + 300 * Math.cos(g), LAMAS / 2 + 300 * Math.sin(g)].join(' '), g = (i * Math.PI) / 4 - 0.2; return <path key={i} d={'M' + W / 2 + ' ' + LAMAS / 2 + ' L' + p(g) + ' L' + p(g + 0.4) + ' Z'} fill={b} />; })}</g></>;
    default: return lleno(a);
  }
}
/** Hasta dónde baja la cortina: las cinco primeras filas. */
const LAMAS = 141;
/** Las lamas de la cortina, que pasan por encima del logo: así se ve pintado en ella. */
const Lamas = ({ id }) => <><defs><linearGradient id={id + 'lg'} x1="0" y1="0" x2="0" y2="1">{[[0, '#000', 0.6], [0.09, '#000', 0.6], [0.1, '#fff', 0.3], [0.2, '#fff', 0.12], [0.5, '#000', 0], [1, '#000', 0.36]].map(([o, k, a], i) => <stop key={i} offset={o} stopColor={k} stopOpacity={a} />)}</linearGradient></defs>
  {Array.from({ length: 6 }, (_, i) => <rect key={i} y={i * (LAMAS / 6)} width={C.ANCHO} height={LAMAS / 6} fill={'url(#' + id + 'lg)'} />)}</>;
/** Con colores claros, el velo borroso detrás de la letra se veía como neblina: va una placa de papel, de borde cortado. Las que
 *  se tocan quedan en una sola; las de abajo, de lado a lado hasta el pie. */
const esClara = (c) => C.luz(c.a) > 0.4;
function Papel({ c, id, letras }) {
  const abajo = letras.filter((r) => r.y > C.ALTO * 0.5), y0 = Math.min(C.ALTO, ...abajo.map((r) => r.y - 4)), ancha = abajo.some((r) => r.w > 200);
  const cajas = ancha ? letras.filter((r) => !abajo.includes(r)).concat([{ x: -12, y: y0, w: C.ANCHO + 24, h: C.ALTO - y0 + 12 }]) : letras;
  return <><clipPath id={id + 'pp'}>{cajas.map((r, i) => <path key={i} d={roto({ x: r.x - 2, y: r.y - 1, w: r.w + 4, h: r.h + 2 })} />)}</clipPath><g clipPath={'url(#' + id + 'pp)'}><Fondo c={c} id={id + 'p'} /></g></>;
}
/** La escena: la foto de fondo, con el color de la tarjeta encima como un velo (`VELOS`). Sin foto, sólo el color. */
function Escena({ c, id, foto, letras }) {
  const url = c.escena !== 'ninguna' && foto ? foto(c.escena) : '';
  if (!url) return <Fondo c={c} id={id} />;
  // la foto es apaisada y la tarjeta no: se ve la parte que dice `ESCENAS`
  return <><image href={url} width={C.ANCHO} height={C.ALTO} preserveAspectRatio={(C.ESCENAS[c.escena][1] < 0.4 ? 'xMin' : C.ESCENAS[c.escena][1] > 0.6 ? 'xMax' : 'xMid') + 'YMid slice'} /><g opacity={esClara(c) ? 0.1 : C.ASOMA[c.velo]}><Fondo c={c} id={id} /></g>{esClara(c) ? <Papel c={c} id={id + 'e'} letras={letras} /> : <>
    <filter id={id + 'vb'} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="8" /></filter>
    <mask id={id + 'vm'} maskUnits="userSpaceOnUse" x="0" y="0" width={C.ANCHO} height={C.ALTO}><g filter={'url(#' + id + 'vb)'}>{letras.map((r, i) => <rect key={i} x={r.x - 8} y={r.y - 6} width={r.w + 16} height={r.h + 12} fill="#fff" />)}</g></mask>
    <g mask={'url(#' + id + 'vm)'}><g opacity={1 - (1 - C.VELOS[c.velo]) / (1 - C.ASOMA[c.velo])}><Fondo c={c} id={id + 'x'} /></g></g></>}</>;
}
/** Los pliegues de la tela: van encima de todo, porque lo que lleva está cosido a ella. */
function Tela({ c, id }) {
  if (c.textura !== 'tela') return null;
  const k = [0, 0.13, 0.2, 0.28][c.fuerza], ps = [0, 0.05, 0.13, 0.19, 0.3, 0.37, 0.46, 0.55, 0.61, 0.72, 0.8, 0.88, 0.95, 1];
  return <><defs><linearGradient id={id + 'tp'} x1="0" y1="0" x2="1" y2="0.12">{ps.map((o, i) => <stop key={i} offset={o} stopColor={i % 2 ? '#fff' : '#000'} stopOpacity={k * [1, 0.55, 0.8, 0.4, 1, 0.7, 0.5][i % 7]} />)}</linearGradient>
    <pattern id={id + 'tt'} width="3" height="3" patternUnits="userSpaceOnUse"><path d="M0 0H1.5V1.5H0ZM1.5 1.5H3V3H1.5Z" fill="#000" /></pattern></defs>
    <rect width={C.ANCHO} height={C.ALTO} fill={'url(#' + id + 'tp)'} /><rect width={C.ANCHO} height={C.ALTO} fill={'url(#' + id + 'tt)'} opacity={k * 0.6} /></>;
}
function Textura({ c, id }) {
  if (!TEXTURAS[c.textura]) return null;
  const t = TEXTURA_TAM[c.textura].split(' '), col = '#' + c.texto;
  return <><defs><pattern id={id + 't'} width={t[0]} height={t[1]} patternUnits="userSpaceOnUse" patternTransform="scale(2)">
    <path d={TEXTURAS[c.textura]} fill={col} fillRule="evenodd" /></pattern></defs>
    <rect width={C.ANCHO} height={C.ALTO} fill={'url(#' + id + 't)'} opacity={[0, 0.06, 0.12, 0.2][c.fuerza]} /></>;
}
function Marco({ c, d, id }) {
  const col = '#' + c.cmarco, linea = (w, x) => <path d={d} fill="none" stroke={col} strokeWidth={w} strokeLinejoin="round" {...x} />;
  const dentro = (e) => ({ transform: 'translate(150 ' + C.ALTO / 2 + ') scale(' + e + ' ' + (1 - ((1 - e) * C.ANCHO) / C.ALTO) + ') translate(-150 ' + -C.ALTO / 2 + ')' });
  const pol = C.SILUETAS[c.silueta];
  switch (c.marco) {
    case 'ninguno': return null;
    case 'grueso': return linea(18);
    case 'doble': return <>{linea(8)}{linea(1.6, dentro(0.94))}</>;
    case 'esquinas': return <>{pol.map(([x, y], i) => { const o = pol[(i + 1) % pol.length], p = pol[(i + pol.length - 1) % pol.length]; const h = (q) => { const l = Math.hypot(q[0] - x, q[1] - y), k = Math.min(0.5, 34 / l); return (x + (q[0] - x) * k) + ' ' + (y + (q[1] - y) * k); }; return <path key={i} d={'M' + h(p) + ' L' + x + ' ' + y + ' L' + h(o)} fill="none" stroke={col} strokeWidth="14" />; })}</>;
    case 'remaches': return <>{linea(14)}{linea(4, { strokeDasharray: '0 26', strokeLinecap: 'round', stroke: '#' + c.a, ...dentro(0.988) })}</>;
    case 'metal': return <>{linea(18)}{linea(7, { stroke: '#fff', opacity: 0.45, ...dentro(0.985) })}{linea(1.4, { stroke: '#000', opacity: 0.5, ...dentro(0.94) })}</>;
    case 'escamas': return <>{linea(10)}{linea(20, { strokeDasharray: '9 5', opacity: 0.85 })}{linea(1.4, dentro(0.925))}</>;
    case 'fuego': return <>{linea(26, { opacity: 0.18 })}{linea(17, { opacity: 0.4, strokeDasharray: '22 7 9 5' })}{linea(8)}{linea(2, { stroke: '#fff', opacity: 0.7 })}</>;
    case 'interior': return linea(2, dentro(0.945));
    // el talón de la entrada: se corta por ahí, a la altura de los dos mordiscos
    case 'talon': return <>{linea(5)}<path d={'M22 ' + Math.round(C.lineaCorte(c)) + 'H278'} stroke={col} strokeWidth="3" strokeDasharray="2 8" strokeLinecap="round" /></>;
    case 'punteado': return <>{linea(10)}{linea(2.4, { strokeDasharray: '1 8', strokeLinecap: 'round', ...dentro(0.94) })}</>;
    case 'barras': return <><rect width="300" height="11" fill={col} /><rect y={C.ALTO - 11} width="300" height="11" fill={col} /></>;
    case 'lado': return <rect width="11" height={C.ALTO} fill={col} />;
    case 'cinta': return <>{[[17, 17, -45], [283, 17, 45], [283, C.ALTO - 17, -45], [17, C.ALTO - 17, 45]].map(([x, y, g], i) => <path key={i} transform={'translate(' + x + ' ' + y + ') rotate(' + g + ')'} d="M-52 -9 L-46 -5 L-52 0 L-46 5 L-52 10 H52 L46 5 L52 0 L46 -5 L52 -9 Z" fill={col} />)}</>;
    case 'neon': return <>{linea(20, { opacity: 0.16, ...dentro(0.965) })}{linea(9, { opacity: 0.35, ...dentro(0.965) })}{linea(3, dentro(0.965))}{linea(1, { stroke: '#fff', ...dentro(0.965) })}</>;
    case 'costura': return <>{linea(1.4, { strokeDasharray: '5 3.4', ...dentro(0.955) })}{[[15, 16], [285, 16], [285, C.ALTO - 16], [15, C.ALTO - 16]].map(([x, y], i) => <g key={i} transform={'translate(' + x + ' ' + y + ')'} fill="none"><circle r="4.6" fill="#0b0c0e" /><circle r="6" stroke="#23262b" strokeWidth="4.6" /><circle r="6" stroke="#c9ccd1" strokeWidth="2.8" /><path d="M-5.6 -2.4A6 6 0 0 1 2 -5.6" stroke="#fff" strokeWidth="1.5" /></g>)}</>;
    case 'pegatina': return <>{linea(15, { stroke: '#fbfbf9' })}{c.silueta === 'etiqueta' ? <><defs><linearGradient id={id + 'mp'} x1="0" y1="0" x2="1" y2="1"><stop offset="0.1" stopColor="#8f8f8b" /><stop offset="0.32" stopColor="#f4f4f0" /><stop offset="0.6" stopColor="#cfcfca" /></linearGradient></defs>
      <g transform="translate(300 438) scale(0.66) translate(-300 -438)"><path d="M302 394 L256 440 L260 402 Q261 396 267 396 Z" fill="#000" opacity="0.3" transform="translate(-3 -3)" /><path d="M302 396 L258 440 C263 426 263 414 261 404 C260 399 263 397 268 398 C280 400 292 400 302 396 Z" fill={'url(#' + id + 'mp)'} /></g></> : null}</>;
    case 'riel': return <><defs><linearGradient id={id + 'mr'}><stop offset="0" stopColor="#3a3d42" /><stop offset="0.35" stopColor="#9a9ea4" /><stop offset="1" stopColor="#26282c" /></linearGradient></defs><rect width="9" height={C.ALTO} fill={'url(#' + id + 'mr)'} /><rect x="291" width="9" height={C.ALTO} fill={'url(#' + id + 'mr)'} /><rect width="300" height="9" fill={'url(#' + id + 'mr)'} /></>;
    default: return linea(8);
  }
}
/** Los efectos: sólo mueven transform y opacidad, y se quedan quietos para quien pidió menos movimiento. */
function Efecto({ c, id, logo }) {
  const col = '#' + c.acento, q = (n) => id + n;
  const css = (k, reglas) => <style>{'@keyframes ' + q(k) + '{' + reglas + '}@media (prefers-reduced-motion:reduce){.' + q('e') + '{animation:none!important}}'}</style>;
  const an = (k, s, i = 0, extra) => ({ className: q('e'), style: { animation: q(k) + ' ' + s + 's linear ' + -i + 's infinite', transformBox: 'fill-box', transformOrigin: '50% 100%', ...extra } });
  const sube = 'from{transform:translateY(0);opacity:0}15%{opacity:.9}to{transform:translateY(-190px);opacity:0}';
  const serie = (n, f) => Array.from({ length: n }, (_, i) => f(i, (i * 67 + 31) % 300));
  switch (c.efecto) {
    case 'brillo': return <>{css('b', 'from{transform:translateX(-420px)}45%,to{transform:translateX(460px)}')}<path d="M-40 -10 H40 L-60 448 H-140 Z" fill="#fff" opacity="0.16" {...an('b', 5)} /></>;
    case 'pulso': return <>{css('p', '0%,to{transform:scale(1);opacity:0}20%{opacity:.5}80%{transform:scale(1.35);opacity:0}')}<circle cx={logo.x + logo.w / 2} cy={logo.y + logo.h / 2} r={Math.min(logo.w, logo.h) / 2} fill="none" stroke={col} strokeWidth="5" {...an('p', 2.4, 0, { transformOrigin: '50% 50%' })} /></>;
    case 'chispas': return <>{css('c', sube)}{serie(14, (i, x) => <circle key={i} cx={x} cy={428 - (i % 4) * 40} r={1.4 + (i % 3) * 0.8} fill={col} {...an('c', 3 + (i % 5) * 0.6, i * 0.7)} />)}</>;
    case 'humo': return <>{css('h', sube)}<g opacity="0.22">{serie(8, (i, x) => <circle key={i} cx={x} cy={448} r={26 + (i % 3) * 12} fill={'#' + c.texto} {...an('h', 9 + (i % 4), i * 1.6)} />)}</g></>;
    case 'llamas': return <>{css('l', '0%,to{transform:scaleY(1)}50%{transform:scaleY(1.28)}')}<g fill={'#' + c.cmarco} opacity="0.5">{serie(10, (i) => <path key={i} opacity={i % 2 ? 0.55 : 0.85} d={'M' + (i * 32 - 8) + ' 442 q-4 -34 14 -' + (48 + (i % 3) * 16) + ' q4 22 12 26 q12 14 6 ' + (22 + (i % 3) * 16) + ' Z'} {...an('l', 1.1 + (i % 4) * 0.22, i * 0.4)} />)}</g></>;
    case 'aura': return <>{css('a', '0%,to{opacity:.15}50%{opacity:.55}')}<path d={C.SILUETAS[c.silueta].map((p, i) => (i ? 'L' : 'M') + p.join(' ')).join(' ') + ' Z'} fill="none" stroke={col} strokeWidth="46" {...an('a', 3.2)} /></>;
    case 'dragon': return <>{css('d', '0%,to{transform:translateX(-30px) scaleX(.9);opacity:.35}50%{transform:translateX(16px) scaleX(1.06);opacity:.8}')}<g transform="translate(0 18)" fill={'#' + c.cmarco} opacity="0.55">{[0, 1, 2].map((i) => <path key={i} opacity={0.5 - i * 0.12} d={'M-20 ' + (400 - i * 34) + ' C80 ' + (330 - i * 30) + ' 170 ' + (420 - i * 30) + ' 330 ' + (330 - i * 36) + ' C230 ' + (440 - i * 24) + ' 120 ' + (400 - i * 12) + ' -20 440 Z'} {...an('d', 3.6 + i, i)} />)}</g></>;
    case 'lluvia': return <>{css('r', 'from{transform:translate(20px,-60px)}to{transform:translate(-60px,500px)}')}<g stroke={'#' + c.texto} strokeWidth="1.3" opacity="0.4">{serie(22, (i, x) => <path key={i} d={'M' + (x + 30) + ' -30 l-4 24'} {...an('r', 1.1 + (i % 5) * 0.16, i * 0.31)} />)}</g></>;
    case 'parpadeo': return <>{css('n', '0%,18%,22%,62%,66%,to{opacity:.6}20%,64%{opacity:.08}')}<g {...an('n', 4.5)}><path d={C.SILUETAS[c.silueta].map((p, i) => (i ? 'L' : 'M') + p.join(' ')).join(' ') + ' Z'} fill="none" stroke={col} strokeWidth="30" /></g></>;
    case 'ondas': return <>{css('o', '0%,to{transform:scaleY(.35)}50%{transform:scaleY(1)}')}<g fill={col} opacity="0.4">{Array.from({ length: 25 }, (_, i) => <rect key={i} x={i * 12 + 3} y={C.ALTO - 26 - ((i * 37) % 44)} width="6" height={26 + ((i * 37) % 44)} {...an('o', 0.9 + (i % 5) * 0.17, i * 0.23)} />)}</g></>;
    case 'confeti': return <>{css('f', 'from{transform:translateY(-40px) rotate(0)}to{transform:translateY(490px) rotate(540deg)}')}<g opacity="0.8">{serie(20, (i, x) => <rect key={i} x={x} y="-10" width="6" height="3.4" fill={i % 3 ? col : '#' + c.cmarco} {...an('f', 4 + (i % 5) * 0.7, i * 0.83, { transformOrigin: '50% 50%' })} />)}</g></>;
    default: return null;
  }
}

/** La placa de una pieza (`PIELES`): dónde se pinta y de qué color va la letra encima. */
function placa(c, p, q, r, M) {
  const tinta = '#' + c[p.tinta || C.tintaDe(q)], ac = '#' + c.acento, piel = p.piel || 'suelta';
  // de lado a lado: llega a los bordes de la tarjeta, sin sombra, y dos seguidas se ven como una sola
  if (piel === 'pleno') {
    const f = p.tinta === 'texto' ? c.texto : c.acento, col = '#' + C.sobre(f), v = p.t === 'v' || (!!C.BLOQUES[q] && r.h > r.w * 1.5), y0 = v || r.y < M[1] + 30 ? 0 : r.y, y1 = v || r.y + r.h > C.ALTO - M[3] - 30 ? C.ALTO : r.y + r.h, izq = !v || p.x < 4 ? 0 : r.x, der = !v || p.x > 7 ? C.ANCHO : r.x + r.w;
    return { col, ac: col, fondo: <><rect x={izq} y={y0} width={der - izq} height={y1 - y0 + 0.4} fill={'#' + f} />{p.t === 'v' ? <path d={'M' + (izq ? izq + 5 : der - 5) + ' 0V438'} stroke={col} strokeWidth="1.3" strokeDasharray="5 3.4" opacity="0.6" /> : null}</> };
  }
  if (piel === 'papel' || piel === 'bloque' || piel === 'cinta') {
    const f = piel === 'papel' ? 'f6f6f6' : p.tinta === 'texto' ? c.texto : c.acento, x = r.x + 3, y = r.y + 2, w = r.w - 6, h = r.h - 4, n = Math.max(3, Math.round(h / 9)), d = h / n;
    const borde = (de, hacia) => Array.from({ length: n * 2 }, (_, i) => 'l' + (i % 2 ? -hacia : hacia) * 4 + ' ' + (de * d) / 2).join(' ');
    return { col: '#' + C.sobre(f), ac: '#' + C.sobre(f), fondo: piel === 'cinta' ? <path d={'M' + x + ' ' + y + ' H' + (x + w) + ' ' + borde(1, -1) + ' H' + x + ' ' + borde(-1, 1) + ' Z'} fill={'#' + f} />
      : <><rect x={x + 3} y={y + 4} width={w} height={h} fill="#030304" opacity="0.55" /><rect x={x} y={y} width={w} height={h} fill={'#' + f} /></> };
  }
  return { col: tinta, ac: C.BLOQUES[q] && p.tinta === 'acento' ? '#' + c.texto : ac, fondo: piel === 'linea' ? <rect x={r.x + 8} y={r.y + r.h - 4} width={r.w - 16} height="3" fill={ac} />
    : piel === 'caja' ? <rect x={r.x + 4} y={r.y + 3} width={r.w - 8} height={r.h - 6} fill="none" stroke={tinta} strokeWidth="2" /> : null };
}

/** El borde de un papel roto alrededor de una caja. */
const roto = ({ x, y, w, h }) => { const d = (i) => (((i * 7919) % 13) - 6) * 0.55, n = 18, L = Array.from({ length: n + 1 }, (_, i) => i / n);
  return 'M' + [].concat(L.map((a, i) => [x + w * a, y + d(i)]), L.map((a, i) => [x + w + d(i + 5), y + h * a]), L.map((a, i) => [x + w * (1 - a), y + h + d(i + 9)]), L.map((a, i) => [x + d(i + 3), y + h * (1 - a)])).map((q) => q.join(' ')).join(' L') + ' Z'; };
/** Los bordes de una foto que se deshace en puntos, como en una imprenta: entera adentro y, en los lados que se dicen, tres
 *  hileras de puntos cada vez más chicos. Reemplazó al borde borroso, que se veía como neblina. */
function enPuntos({ x, y, w, h }, { izq, der, arriba, abajo }) {
  const n = 9, F = 4, e = n * F, nx = Math.ceil(w / n), ny = Math.ceil(h / n), px = w / nx, py = h / ny;
  let d = 'M' + (x + (izq ? e : 0)) + ' ' + (y + (arriba ? e : 0)) + 'H' + (x + w - (der ? e : 0)) + 'V' + (y + h - (abajo ? e : 0)) + 'H' + (x + (izq ? e : 0)) + 'Z';
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = Math.min(izq ? i : F, der ? nx - 1 - i : F, arriba ? j : F, abajo ? ny - 1 - j : F);
    if (k < F) { const R = [1.5, 2.8, 4.2, 5.7][k]; d += 'M' + ((x + (i + 0.5) * px) - R).toFixed(1) + ' ' + (y + (j + 0.5) * py).toFixed(1) + 'a' + R + ' ' + R + ' 0 1 0 ' + 2 * R + ' 0a' + R + ' ' + R + ' 0 1 0 ' + -2 * R + ' 0'; }
  }
  return d;
}
/** 🧑 Su foto, en la caja `r` y con la piel que eligió el Líder. Sin foto, la silueta de la Liga sobre el color del acento. */
function Foto({ c, p, r, id, url, sil, forma, M, tag }) {
  // la silueta llega hasta arriba de su caja: con el TAG ahí, le tapaba la cabeza. Arranca debajo de él; la foto no cambia
  const baja = (b) => (!url && tag && tag.y < b.y + b.h * 0.4 && tag.y + tag.h > b.y && tag.x < b.x + b.w && tag.x + tag.w > b.x ? tag.y + tag.h + 4 - b.y : 0);
  const ac = '#' + c.acento, m = id + 'fm', img = (b, x) => <>{url ? null : <rect x={b.x} y={b.y} width={b.w} height={b.h} fill={ac} {...x} />}
    <image href={url || sil} x={b.x} y={b.y + baja(b)} width={b.w} height={b.h - baja(b)} preserveAspectRatio={url ? 'xMidYMid slice' : 'xMidYMax meet'} {...x} /></>;
  if (p.t === 'fondo' && ['rasgada', 'borde', 'fundida'].includes(p.piel)) {
    // de fondo, la foto termina en un papel roto, en un corte recto o en puntos
    const b = { x: 0, y: 0, w: 300, h: 300 }, borde = (y) => 'M0 0H300V' + y + Array.from({ length: 31 }, (_, i) => 'L' + (300 - i * 10) + ' ' + (y + (((i * 7919) % 13) - 6) * 0.8).toFixed(1)).join('') + 'Z';
    return <><clipPath id={m}><path clipRule="nonzero" d={p.piel === 'fundida' ? enPuntos(b, { abajo: 1 }) : p.piel === 'borde' ? 'M0 0H300V292H0Z' : borde(281)} /></clipPath>{p.piel === 'rasgada' ? <><path d={borde(293)} fill="#030304" opacity="0.4" /><path d={borde(288)} fill="#f6f6f6" /></> : null}{img(b, { clipPath: 'url(#' + m + ')' })}</>;
  }
  if (p.t === 'fondo') return <><defs><linearGradient id={id + 'fg'} x1="0" y1="0" x2="0" y2="1"><stop offset="0.6" stopColor="#fff" /><stop offset="1" stopColor="#000" /></linearGradient><mask id={m} maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="300"><rect width="300" height="300" fill={'url(#' + id + 'fg)'} /></mask></defs><g mask={'url(#' + m + ')'}>{img({ x: 0, y: 0, w: 300, h: 300 })}</g></>;
  const piel = p.piel || 'suelta', cuadra = ['redondo', 'blanco', 'escudo'].includes(piel), w = cuadra ? Math.min(r.w, r.h) - 10 : r.w - 10, h = cuadra ? w : r.h - 10;
  const b = { x: p.lado === 'izq' ? r.x + 5 : p.lado === 'der' ? r.x + r.w - w - 5 : r.x + (r.w - w) / 2, y: r.y + (r.h - h) / 2, w, h }, clip = { clipPath: 'url(#' + m + ')' };
  if (cuadra) {
    const R = w / 2, cx = b.x + R, cy = b.y + R, borde = piel === 'blanco' ? '#f6f6f6' : piel === 'escudo' ? ac : '#030304', g = w * 0.035;
    const figura = (x) => (piel === 'escudo' ? <path d={FORMAS[forma] || FORMAS.escudo} transform={'translate(' + b.x + ' ' + b.y + ') scale(' + w / 100 + ')'} {...x} /> : <circle cx={cx} cy={cy} r={R - g / 2} {...x} />);
    return <><clipPath id={m}>{figura({})}</clipPath><g transform="translate(3 5)">{figura({ fill: '#030304', opacity: 0.5 })}</g>{img(b, clip)}{figura({ fill: 'none', stroke: borde, strokeWidth: piel === 'escudo' ? 4 : g, strokeLinejoin: 'round' })}</>;
  }
  if (piel === 'borde' || piel === 'fundida') {
    // por los lados que dan al borde de la tarjeta, llega hasta ahí
    const izq = r.x < M[0] + 1, arriba = r.y < M[1] + 1, der = r.x + r.w > C.ANCHO - M[2] - 1, abajo = r.y + r.h > C.ALTO - M[3] - 1, x = izq ? 0 : r.x, y = arriba ? 0 : r.y;
    const t = { x, y, w: (der ? C.ANCHO : r.x + r.w) - x, h: (abajo ? C.ALTO : r.y + r.h) - y };
    return <><clipPath id={m}><path clipRule="nonzero" d={piel === 'borde' ? 'M' + t.x + ' ' + t.y + 'h' + t.w + 'v' + t.h + 'h' + -t.w + 'Z' : enPuntos(t, { izq: !izq, arriba: !arriba, der: !der, abajo: !abajo })} /></clipPath>{img(t, clip)}</>;
  }
  if (piel === 'rasgada') return <><clipPath id={m}><path d={roto({ x: b.x + 5, y: b.y + 5, w: w - 10, h: h - 10 })} /></clipPath><path d={roto(b)} transform="translate(3 4)" fill="#030304" opacity="0.5" /><path d={roto(b)} fill="#f6f6f6" />{img(b, clip)}</>;
  const e = piel === 'papel' || piel === 'parche' ? 7 : 0, q = piel === 'bloque' ? { x: b.x, y: b.y, w: w - 8, h: h - 8 } : { x: b.x + e, y: b.y + e, w: w - e * 2, h: h - e * (piel === 'parche' ? 2 : 2.6) };
  return <><clipPath id={m}><rect x={q.x} y={q.y} width={q.w} height={q.h} /></clipPath>{e ? <><rect x={b.x + 3} y={b.y + 5} width={w} height={h} fill="#030304" opacity="0.5" /><rect x={b.x} y={b.y} width={w} height={h} fill="#f6f6f6" /></> : piel === 'bloque' ? <rect x={b.x + 8} y={b.y + 8} width={w - 8} height={h - 8} fill={url ? ac : '#' + c.texto} /> : null}{img(q, clip)}{piel === 'parche' ? <rect x={b.x + 3.4} y={b.y + 3.4} width={w - 6.8} height={h - 6.8} fill="none" stroke="#1b1c1f" strokeWidth="1.1" strokeDasharray="4 2.6" /> : null}</>;
}

// 🎭 SUS ESTILOS DE JUEGO, donde van en la Temporada (27/12/2026): saliendo por el borde DERECHO, a las mismas alturas y del mismo
// tamaño. Los números son los de `CARTAS['temporada']` y `CENTRO` de comun/estilos_juego.py (los cuida la prueba); la forma, los
// aros y los íconos, los de estilos_juego.json. No son una pieza: son de cada uno. El Líder sólo elige
// de qué lado van (`estilos`), y la plantilla puede cerrar uno.
export const EST_X = 299.6, EST_Y = [172.2, 221.2, 270.2], EST_LADO = 46;
const ESTILO = Object.fromEntries(EST.estilos.map(([k, n, f, , ic]) => [k, { n, forma: EST.familias.find((x) => x[0] === f)[1], ic }]));
/** Lo que se corre hacia adentro una letra que cae debajo de las insignias. */
const EST_AIRE = 16;
function Estilos({ c, id, de }) {
  const X = c.estilos === 'izq' ? C.ANCHO - EST_X : EST_X;
  const f = EST_LADO / 100, ac = '#' + c.acento, osc = 'rgba(8,8,14,.9)', B = 5;
  return de.map(([k, nivel], i) => {
    const e = ESTILO[k]; if (!e) return null;
    const d = EST.formas[e.forma], [x0, y0, x1, y1] = EST.caja[e.forma], m = id + 'e' + i, j = { d, strokeLinejoin: 'round' }, lleno = nivel >= 3 ? ac : 'url(#' + m + 'g)';
    const s = EST.ico[e.forma] * (nivel >= 2 ? EST.ico_aro[e.forma] : 1), dentro = (w, col, q) => <path key={q} {...j} fill="none" stroke={col} strokeWidth={w} clipPath={'url(#' + m + 'c)'} />;
    return <g key={k} transform={'translate(' + (X - ((x0 + x1) / 2) * f) + ' ' + (EST_Y[i] - ((y0 + y1) / 2) * f) + ') scale(' + f + ')'} style={{ filter: 'drop-shadow(0 4px 6px rgba(0,0,0,.65))' }}>
      <title>{e.n + ', nivel ' + nivel}</title>
      <defs><linearGradient id={m + 'g'} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={'#' + c.a} /><stop offset="1" stopColor={'#' + c.b} /></linearGradient><clipPath id={m + 'c'}><path d={d} /></clipPath>
        <mask id={m + 'm'} style={{ maskType: 'alpha' }}><image href={e.ic} x={50 - s / 2} y={EST.ico_y[e.forma] - s / 2} width={s} height={s} /></mask></defs>
      <path {...j} fill={lleno} />{nivel === 1 ? dentro(B + 5, 'rgba(8,8,14,.75)') : null}
      {(EST.aros[nivel] || []).map(([w, que], q) => dentro(2 * (B + w), que === 'osc' ? osc : que === 'claro' ? '#fff' : ac, q))}
      {nivel === 0 ? <path {...j} fill="none" stroke="rgba(8,8,14,.8)" strokeWidth={B} /> : null}
      <path {...j} fill="none" stroke={ac} strokeWidth={B} {...(nivel === 0 ? { pathLength: 100 * EST.puntos[e.forma], strokeDasharray: '62 38', strokeDashoffset: 31 } : {})} />
      <rect x="0" y="0" width="100" height="100" fill={'#' + (nivel >= 3 ? C.sobre(c.acento) : c.texto)} mask={'url(#' + m + 'm)'} /></g>;
  });
}

// 🏷️ EL TAG DE CADA RAPERO, el mismo de su Temporada (Dlx, 27/12/2026: «el tag va en todas»). El color es el nivel y no se elige; el
// Líder elige dónde va y la forma (`LUGARES_TAG` y `FORMAS_TAG` de bot/crew_carta.js). `[arriba, medio, abajo, letra, borde]`, los
// de `.c-band` de 01_Temporada/normal_v3.css.
const TAG_COL = { t1: ['#FFF0A8', '#FFD024', '#C89000', '#2A1E00', '#5A4200'], t2: ['#FFFFFF', '#DCE0E8', '#9BA3B2', '#1E2129', '#3C424E'], t3: ['#5A606E', '#3A404C', '#23272F', '#EEF1F6', '#B9BFCB'], t4: ['#1B1B23', '#14141B', '#0E0E13', '#C3C7D1', '#6B707D'] };
/** Quien todavía no compitió, igual que en la Temporada. */
export const TAG_NUEVO = ['🎟️ PRIMER EVENTO PENDIENTE', 't4'];
/** Y quien ya compitió, si el suyo todavía no llegó: el piso de la cascada (`tag()` de normal_v3.py). */
const TAG_PISO = ['🎤 COMPETIDOR', 't4'];
const EMOJI = /\p{Extended_Pictographic}/u;
/** Lo que mide un TAG a 1 px de letra, según el ancho de Archivo. */
const largoTag = (txt, w) => [...txt.replace(/\uFE0F|\u200D/g, '')].reduce((n, s) => n + (EMOJI.test(s) ? 1.36 : s === ' ' ? 0.42 : 'IJ1!'.includes(s) ? w * 0.6 : 'EFLT'.includes(s) ? w * 0.92 : 'MW'.includes(s) ? w * 1.25 : w), 0);
/** Del más ancho al más angosto: el primero en el que entra a buen tamaño. */
const TAG_ANCHOS = [['100%', 0.78], ['85%', 0.67], ['70%', 0.56], ['62%', 0.51]];
function Tag({ id, r, tg, forma }) {
  const [txt, nivel] = tg, [a, m, b, letra, borde] = TAG_COL[nivel] || TAG_COL.t4, H = r.h - 4, pad = { cinta: 15, punta: 15, sesgada: 14, ticket: 15, papel: 12, parche: 12 }[forma] || 11;
  const cabe = ([, w]) => (r.w - 12 - pad * 2) / largoTag(txt, w), [ancho, w] = TAG_ANCHOS.find((x) => cabe(x) >= 11.5) || TAG_ANCHOS[3];
  const fs = Math.min(12.4, cabe([ancho, w])), W = largoTag(txt, w) * fs + pad * 2, x = r.lado === 'izq' ? r.x + 6 : r.lado === 'der' ? r.x + r.w - W - 6 : r.x + (r.w - W) / 2, y = r.y + 2, X = x + W, Y = y + H, c = y + H / 2;
  const d = forma === 'cinta' ? 'M' + x + ' ' + y + 'H' + X + 'l-6 ' + H / 2 + 'l6 ' + H / 2 + 'H' + x + 'l6 ' + -H / 2 + 'Z' : forma === 'punta' ? 'M' + (x + 9) + ' ' + y + 'H' + (X - 9) + 'L' + X + ' ' + c + 'L' + (X - 9) + ' ' + Y + 'H' + (x + 9) + 'L' + x + ' ' + c + 'Z'
    : forma === 'sesgada' ? 'M' + (x + 7) + ' ' + y + 'H' + X + 'L' + (X - 7) + ' ' + Y + 'H' + x + 'Z' : forma === 'papel' ? roto({ x, y: y + 1, w: W, h: H - 2 })
      : forma === 'ticket' ? 'M' + x + ' ' + y + 'H' + X + 'V' + (c - 4.5) + 'a4.5 4.5 0 0 0 0 9V' + Y + 'H' + x + 'V' + (c + 4.5) + 'a4.5 4.5 0 0 0 0 -9Z' : forma === 'pastilla' ? 'M' + (x + H / 2) + ' ' + y + 'H' + (X - H / 2) + 'a' + H / 2 + ' ' + H / 2 + ' 0 0 1 0 ' + H + 'H' + (x + H / 2) + 'a' + H / 2 + ' ' + H / 2 + ' 0 0 1 0 ' + -H + 'Z' : 'M' + x + ' ' + y + 'H' + X + 'V' + Y + 'H' + x + 'Z';
  const hilo = { stroke: letra, strokeWidth: 1, fill: 'none', opacity: 0.6 };
  return <g className="cc-tag" transform={r.giro ? 'rotate(' + r.giro.join(' ') + ')' : undefined}>
    <defs><linearGradient id={id + 'tg'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={a} /><stop offset="0.48" stopColor={m} /><stop offset="1" stopColor={b} /></linearGradient></defs>
    <path d={d} transform={forma === 'bloque' ? 'translate(3 3)' : 'translate(0 2)'} fill="#030304" opacity={forma === 'bloque' ? 0.85 : 0.5} />
    <path className="cc-tag-f" d={d} fill={'url(#' + id + 'tg)'} stroke={borde} strokeWidth="1" strokeLinejoin="round" />
    {forma === 'parche' ? <path d={'M' + (x + 3) + ' ' + (y + 3) + 'H' + (X - 3) + 'V' + (Y - 3) + 'H' + (x + 3) + 'Z'} {...hilo} strokeDasharray="3 2.2" /> : forma === 'ticket' ? <path d={'M' + (x + 9) + ' ' + (y + 2) + 'V' + (Y - 2) + 'M' + (X - 9) + ' ' + (y + 2) + 'V' + (Y - 2)} {...hilo} strokeDasharray="1.6 2" /> : null}
    <text x={x + W / 2} y={c} dy="0.35em" textAnchor="middle" fontSize={fs} fontWeight="900" fill={letra} style={{ fontFamily: "Archivo,'Segoe UI Emoji','Noto Color Emoji',sans-serif", fontStretch: ancho, letterSpacing: '.02em', wordSpacing: '.12em' }}>{txt}</text></g>;
}

/** ¿Le toca la edición Crew? La crew tiene su tarjeta y esa persona ya tiene la Temporada (`f.c`, lo que dijo `verificados.puede()`):
 *  la edición no la regala. */
export const tieneEdicion = (v, k) => !!v.c.carta && ((v.filas.find((f) => f.k === k) || {}).c || []).includes('temporada');
/** La tarjeta de `de` (la clave de un miembro; sin decir, el Líder o la figura). `quieta`: sin efecto (para una lista larga). Lo que no tenga dato no se dibuja. */
export function CartaCrew({ carta: c, de, v, cifras = {}, suyas, cara, sinFoto = siluetaDe, foto, bandera = (cc) => '/banderas/g/' + cc + '.webp', tier, puesto, quieta }) {
  const id = 'cc' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const d = C.SILUETAS[c.silueta].map((p, i) => (i ? 'L' : 'M') + p.join(' ')).join(' ') + ' Z';
  const nombre = v.c.nombre || v.c.id, sigla = v.c.sigla || '';
  const k0 = de || liderDe(v) || v.ks[0], yo = v.filas.find((f) => f.k === k0) || { k: k0, n: k0 }, rol = ((v.c.gente || []).find((g) => g[0] === k0) || [])[1], desde = desdeDe(v, k0);
  const sus = (typeof suyas === 'function' ? suyas(k0) : suyas) || {}, compas = v.ks.filter((k) => k !== k0), mes = (ms) => { const f = new Date(ms); return MESES[f.getUTCMonth()] + ' ' + f.getUTCFullYear(); };
  // el aire de los costados: con las formas que cortan, la cuadrícula entera se achica (`aireDe()`)
  const M = C.aireDe(c), caja = (q) => { const x = C.caja(c, q); return x ? C.enPixeles(x, M) : null; };
  // 🎭 lo que cae debajo de sus estilos se corre hacia adentro; quien no tiene estilos la ve igual que siempre
  const ej = (yo.ej || []).filter(([k]) => ESTILO[k]).slice(0, 3), hasta = ej.length ? EST_Y[ej.length - 1] + EST_LADO / 2 : 0;
  const izq = c.estilos === 'izq', tapa = (r) => ej.length && (izq ? r.x < C.ANCHO - EST_X + EST_LADO / 2 : r.x + r.w > EST_X - EST_LADO / 2) && r.y < hasta && r.y + r.h > EST_Y[0] - EST_LADO / 2;
  const aire = (r, lado) => (!tapa(r) ? r : lado === 'centro' ? { ...r, x: r.x + EST_AIRE, w: r.w - EST_AIRE * 2 } : { ...r, x: izq ? r.x + EST_AIRE : r.x, w: r.w - EST_AIRE });
  // el OVR centrado al lado de sus estilos se angosta sólo lo que hace falta: con el aire parejo quedaba en la mitad
  const angosto = (r) => { const eje = r.x + r.w / 2, w = tapa(r) ? Math.min(r.w, 2 * Math.abs((izq ? C.ANCHO - EST_X + EST_LADO / 2 : EST_X - EST_LADO / 2) - eje) + 4) : r.w; return { ...r, x: eje - w / 2, w }; };
  // 🏷️ su TAG: sólo una guardada de antes, sin validar, podría no traer dónde va
  const rt = c.tag ? C.cajaTag(c, M) : null, tag = rt ? <Tag id={id} r={aire(rt, rt.lado === 'centro' ? 'der' : rt.lado)} tg={yo.tg || (yo.ev ? TAG_PISO : TAG_NUEVO)} forma={c.tag.forma} /> : null;
  // 🐉 el dragón de Under Legends, en todas y siempre: el lugar lo elige `cajaUL()`, no el Líder. El borde negro es para que el blanco
  // se vea también sobre una foto clara o un color claro
  const ru = C.cajaUL(c, M), dragon = ru ? <image className="cc-ul" href="/ul-blanco.png" x={ru.x} y={ru.y} width={ru.w} height={ru.h} style={{ filter: 'drop-shadow(0 0 .8px #030304) drop-shadow(0 0 .8px #030304) drop-shadow(0 1px 2px rgba(3,3,4,.75))' }} /> : null;
  // el logo queda en el centro de su columna, debajo del OVR: lo dice `cajaLogo()`, la misma cuenta que usa el dragón
  const L = c.piezas.logo, bl = L.t === 'fondo' ? { x: -40, y: 29, lado: 380 } : C.cajaLogo(c, M, hasta), lado = bl.lado, lx = bl.x, ly = bl.y;
  const rl = { x: lx - 5, y: ly - 5, w: lado + 10, h: lado + 10 }, esc = escudoDe(v.logo, nombre);
  const gira = (p, r) => (p.giro ? 'rotate(' + p.giro + ' ' + (r.x + r.w / 2) + ' ' + (r.y + r.h / 2) + ')' : undefined);
  const dib = (e) => <svg x={lx + (lado * (1 - e)) / 2} y={ly + (lado * (1 - e)) / 2} width={lado * e} height={lado * e} opacity={L.t === 'fondo' ? 0.2 : 1}>
    {esc ? <Escudo e={esc} sigla={sigla} /> : <image href={v.logo} width={lado * e} height={lado * e} preserveAspectRatio="xMidYMid meet" />}</svg>;
  const cx = lx + lado / 2, cy = ly + lado / 2, R = lado / 2, piel = L.t === 'fondo' ? 'suelta' : L.piel || 'suelta';
  // en círculo, como en la página de Crews: el campo del escudo llena el círculo; un logo subido se recorta
  const enCirculo = (borde, w) => <><circle cx={cx + 3} cy={cy + 5} r={R} fill="#030304" opacity="0.5" /><circle cx={cx} cy={cy} r={R} fill={esc ? '#' + esc.a : '#' + c.a} />
    {esc && esc.forma !== 'circulo' ? dib(0.7) : <><clipPath id={id + 'l'}><circle cx={cx} cy={cy} r={R - w / 2} /></clipPath><g clipPath={'url(#' + id + 'l)'}>{dib(esc ? 1.02 : 1)}</g></>}<circle cx={cx} cy={cy} r={R - w / 2} fill="none" stroke={borde} strokeWidth={w} /></>;
  const logo = <g transform={gira(L, rl)}>{piel === 'redondo' ? enCirculo('#030304', Math.max(4, lado * 0.045)) : piel === 'blanco' ? enCirculo('#f6f6f6', Math.max(4, lado * 0.05))
    : piel === 'parche' ? <><circle cx={cx + 2} cy={cy + 3} r={R} fill="#030304" opacity="0.5" /><circle cx={cx} cy={cy} r={R} fill="#f6f6f3" />{dib(esc ? 0.74 : 0.68)}<circle cx={cx} cy={cy} r={R - 3.2} fill="none" stroke="#1b1c1f" strokeWidth="1.1" strokeDasharray="3.4 2.4" /></>
    : piel === 'bloque' ? <><rect x={lx + 4} y={ly + 5} width={lado} height={lado} fill="#030304" opacity="0.55" /><rect x={lx} y={ly} width={lado} height={lado} fill={'#' + c.acento} />{dib(0.82)}</>
      : piel === 'pegatina' ? <g transform="rotate(-5)" style={{ transformBox: 'fill-box', transformOrigin: 'center' }}><g style={{ filter: 'drop-shadow(2.5px 0 0 #f6f6f6) drop-shadow(-2.5px 0 0 #f6f6f6) drop-shadow(0 2.5px 0 #f6f6f6) drop-shadow(0 -2.5px 0 #f6f6f6) drop-shadow(3px 5px 0 rgba(3,3,4,.6))' }}>{dib(0.88)}</g></g> : dib(1)}</g>;
  // una persona con su foto: la figura y el Líder
  const persona = (k, f, que, r, p, k2) => {
    const t2 = r.h - 12, x = p.lado === 'der' ? r.x + r.w - 8 - t2 : r.x + 8, url = cara ? cara(k) : '', b = { x: p.lado === 'der' ? r.x : x + t2 - 1, y: r.y, w: r.w - t2 - 7, h: r.h };
    const lad = p.lado === 'der' ? 'der' : 'izq';
    return <><clipPath id={id + k2}><rect x={x} y={r.y + 6} width={t2} height={t2} /></clipPath><rect x={x} y={r.y + 6} width={t2} height={t2} fill={'#' + c.b} />
      {url ? <image href={url} x={x} y={r.y + 6} width={t2} height={t2} preserveAspectRatio="xMidYMid slice" clipPath={'url(#' + id + k2 + ')'} /> : <Texto r={{ x, y: r.y + 6, w: t2, h: t2 }} lado="centro" txt={(f.n || k)[0].toUpperCase()} col={'#' + c.texto} alto={0.6} />}
      <Texto r={{ ...b, y: b.y + b.h * 0.14, h: b.h * 0.26 }} lado={lad} txt={que} col={r.ac} alto={0.7} peso={800} /><Nombre r={{ ...b, y: b.y + b.h * 0.38, h: b.h * 0.5 }} lado={lad} txt={(f.n || k).toUpperCase()} col={r.col} letra="condensada" alto={0.9} /></>;
  };
  const dentro = (q, r, p) => {
    const { col: tx, ac } = r, plana = c.letra === 'sello' ? 'gruesa' : c.letra === 'marcador' ? 'condensada' : c.letra, som = p.piel && p.piel !== 'suelta' ? (tx === '#030304' ? '#b9b9b4' : '#030304') : C.luz(tx.slice(1)) < 0.2 ? (tx === ac ? '#b9b9b4' : ac) : undefined; // letra oscura: la sombra no puede ser negra
    if (q === 'ovr') {
      // el número de la Temporada, nunca más chico que ahí (57 px): si con esa letra no llega, va condensado
      const n = yo.ovr ? String(yo.ovr) : '—', eti = Math.min(r.h * 0.19, 17), alto = r.h - eti * 1.3, cabe = (l) => Math.min(alto * 1.16, (r.w - 8) / Math.max(anchoDe('00', tipo(l)), anchoDe(n, tipo(l)))), l = cabe(plana) < Math.max(57, cabe('condensada') * 0.8) ? 'condensada' : plana, fs = cabe(l);
      // el número y su sigla van juntos: si el lugar es más alto que lo que da el ancho, el par queda en el medio
      const y0 = r.y + Math.max(0, (r.h - fs * 0.74 - eti * 1.5) / 2);
      return <><Texto r={r} lado={p.lado} txt={n} col={tx} letra={l} som={som} eco={ac} hondo={'#' + c.a} tam={fs} y={y0 + fs * 0.38} /><Texto r={r} lado={p.lado} txt="OVR" col={ac} tam={eti} peso={800} y={y0 + fs * 0.76 + eti * 0.72} /></>;
    }
    if (q === 'rol') return rol ? <Texto r={r} lado={p.lado} txt={(C.ROL_CARTA[rol] || rol).toUpperCase()} col={tx} letra="condensada" alto={0.74} /> : null;
    if (q === 'rango') return yo.rg ? <Texto r={r} lado={p.lado} txt={yo.rg} col={tx} letra={plana} som={som} /> : null;
    if (q === 'desde') return desde ? <Texto r={r} lado={p.lado} txt={'DESDE ' + mes(desde)} col={tx} letra="condensada" alto={0.6} /> : null;
    if (q === 'pais') { const h = Math.min(r.h - 8, ((r.w - 12) * 2) / 3), w = h * 1.5; return yo.cc ? <image href={bandera(yo.cc)} x={p.lado === 'izq' ? r.x + 7 : p.lado === 'der' ? r.x + r.w - 7 - w : r.x + (r.w - w) / 2} y={r.y + (r.h - h) / 2} width={w} height={h} preserveAspectRatio="xMidYMid slice" /> : null; }
    if (q === 'hola') return <Texto r={r} lado={p.lado} txt="HOLA, SOY DE" col={tx} letra="llena" alto={0.86} />;
    // de costado, de abajo hacia arriba
    if (q === 'nombre' && p.t === 'v') { const X = r.x + r.w / 2, Y = r.y + r.h / 2; return <g transform={'rotate(-90 ' + X + ' ' + Y + ')'}><Nombre r={{ x: X - r.h / 2, y: Y - r.w / 2, w: r.h, h: r.w }} lado={p.lado} txt={nombre.toUpperCase()} col={tx} letra="llena" alto={0.92} /></g>; }
    if (q === 'rapero' && c.letra === 'marcador' && puedeMarcador((yo.n || k0).toUpperCase())) return <Marcador r={r} lado={p.lado} txt={(yo.n || k0).toUpperCase()} col={tx} id={id + 'mk'} />;
    if (q === 'nombre' || (q === 'rapero' && c.letra !== 'sello')) return <Nombre r={r} lado={p.lado} txt={(q === 'nombre' ? nombre : yo.n || k0).toUpperCase()} col={tx} letra={q === 'nombre' ? (['llena', 'marcador'].includes(c.letra) ? 'llena' : 'condensada') : c.letra} som={som} eco={ac} hondo={'#' + c.a} alto={p.piel && p.piel !== 'suelta' ? 0.74 : q === 'nombre' ? 0.8 : 0.9} />;
    if (q === 'rapero') return c.letra === 'sello'
      ? <g transform={'rotate(-3 ' + (r.x + r.w / 2) + ' ' + (r.y + r.h / 2) + ')'}><rect x={r.x + 9} y={r.y + r.h * 0.1} width={r.w - 18} height={r.h * 0.8} fill="none" stroke={tx} strokeWidth="2.5" /><Nombre r={{ x: r.x + 8, y: r.y, w: r.w - 16, h: r.h }} lado={p.lado} txt={(yo.n || k0).toUpperCase()} col={tx} alto={0.66} /></g>
      : null;
    if (q === 'sigla') return sigla ? <Texto r={r} lado={p.lado} txt={sigla} col={tx} letra={plana} som={som} /> : null;
    if (q === 'frase') return !c.frase ? null : <Frase r={r} lado={p.lado} txt={c.frase} col={tx} />;
    if (q === 'puesto') return puesto ? <><Texto r={{ ...r, y: r.y + r.h * 0.08, h: r.h * 0.62 }} lado={p.lado} txt={'#' + puesto} col={tx} letra={plana} som={som} alto={0.98} /><Texto r={{ ...r, y: r.y + r.h * 0.7, h: r.h * 0.24 }} lado={p.lado} txt="CREW" col={ac} alto={0.8} peso={800} /></> : null;
    if (q === 'figura') { const f = figuraDe(v); return f ? persona(f.k, f, 'LA FIGURA', r, p, 'pf') : null; }
    if (q === 'lider') { const k = liderDe(v); return k ? persona(k, v.filas.find((f) => f.k === k) || {}, 'LÍDER', r, p, 'pl') : null; }
    if (q === 'fundada') return v.c.creada && !v.c.oficial ? <Texto r={r} lado={p.lado} txt={'FUNDADA ' + mes(v.c.creada)} col={tx} letra="condensada" alto={0.6} /> : null;
    if (q === 'banderas' || q === 'racha') {
      // en renglón: las banderas de su gente, o una llama por cada semana unida
      const n0 = q === 'racha' ? Number((v.c.mer || [])[1]) || 0 : v.ccs.length; if (!n0) return null;
      const h = Math.min(q === 'racha' ? 26 : 22, r.h - 8), w = q === 'racha' ? h * 0.8 : h * 1.5, por = Math.floor((r.w - 12) / (w + 3)), n = Math.min(n0, n0 > por ? por - 1 : por), an = (n + (n0 > n ? 1 : 0)) * (w + 3) - 3;
      const x0 = p.lado === 'izq' ? r.x + 8 : p.lado === 'der' ? r.x + r.w - 8 - an : r.x + (r.w - an) / 2, y0 = r.y + (r.h - h) / 2;
      return <>{Array.from({ length: n }, (_, i) => (q === 'racha' ? <svg key={i} x={x0 + i * (w + 3)} y={y0} width={w} height={h} viewBox="30 20 40 58"><path d={SIMBOLOS.llama} fill={tx} /></svg>
        : <image key={i} href={bandera(v.ccs[i])} x={x0 + i * (w + 3)} y={y0} width={w} height={h} preserveAspectRatio="xMidYMid slice" />))}{n0 > n ? <Texto r={{ x: x0 + n * (w + 3) - 6, y: y0, w: w + 14, h }} lado="centro" txt={'+' + (n0 - n)} col={tx} letra="condensada" alto={0.8} /> : null}</>;
    }
    if (q === 'tier') return tier ? <><rect x={r.x + 7} y={r.y + r.h / 2 - 12} width={r.w - 14} height="24" fill={tier.color} /><Texto r={{ x: r.x + 4, y: r.y + r.h / 2 - 12, w: r.w - 8, h: 24 }} lado="centro" txt={tier.nombre.toUpperCase()} col="#0a0a0c" alto={0.56} /></> : null;
    if (q === 'gente') {
      const fs = r.h > 80 ? 2 : 1, t = r.h / fs - 10, por = Math.max(1, Math.floor((r.w - 16) / (t * 0.82))), n = Math.min(compas.length, por * fs);
      const sobra = compas.length - n;
      return !n ? null : <>{compas.slice(0, n).map((k, i) => {
        const f = Math.floor(i / por), en = Math.min(por, n - f * por), an = t + (en - 1) * t * 0.82;
        const x = (p.lado === 'izq' ? r.x + 8 : p.lado === 'der' ? r.x + r.w - 8 - an : r.x + (r.w - an) / 2) + (i % por) * t * 0.82 + t / 2, y = r.y + (r.h / fs) * (f + 0.5), url = cara ? cara(k) : '';
        const ult = sobra > 0 && i === n - 1;
        return <g key={k}><clipPath id={id + 'c' + i}><circle cx={x} cy={y} r={t / 2 - 2} /></clipPath><circle cx={x} cy={y} r={t / 2 - 1} fill={'#' + c.a} stroke={ac} strokeWidth="2" />
          {ult ? null : url ? <image href={url} x={x - t / 2} y={y - t / 2} width={t} height={t} preserveAspectRatio="xMidYMid slice" clipPath={'url(#' + id + 'c' + i + ')'} /> : null}
          {ult || !url ? <Texto r={{ x: x - t / 2, y: y - t / 2, w: t + 6, h: t }} lado="centro" txt={ult ? '+' + (sobra + 1) : k[0].toUpperCase()} col={tx} alto={0.42} /> : null}</g>;
      })}</>;
    }
    // las cifras: la que no tiene dato no deja un hueco, las demás se reparten el lugar
    const van = q === 'suyas' ? sus : cifras, blo = c[q], rotulo = (k) => C.rotulo(c, q, k), cs = blo.cuales.filter((k) => van[k]), cols = blo.forma === 'fila' ? cs.length : blo.forma === 'columna' ? 1 : blo.forma === 'tres' || blo.forma === 'doble' ? 3 : 2, fil = Math.ceil(cs.length / cols);
    if (!cs.length) return null;
    // todas del mismo tamaño, el de la que menos entra; sólo «113/113» y otras así de largas se achican solas, sin llevarse a las demás
    const cl = ['condensada', 'sombra', 'doble', 'llena', 'marcador', 'angosta', 'ancha'].includes(c.letra) ? (c.letra === 'angosta' || (c.letra === 'ancha' && r.w / cols > 80) ? c.letra : 'condensada') : r.w / cols > 60 ? 'gruesa' : 'condensada';
    // las seis en un renglón: cada una se lleva el ancho que su número pide, y así «148K» no achica a las demás
    // (y de a tres en un lugar angosto, cada columna, lo que pida su número más largo)
    const pesa = cols > 4 || (cols === 3 && r.w < 180), pesos = Array.from({ length: cols }, (_, j) => (pesa ? Math.max(3.2, ...cs.filter((k, i) => i % cols === j).map((k) => [...van[k]].length + 1)) : 1)), todo = pesos.reduce((n, x) => n + x, 0), ancho = (i) => (r.w * pesos[i % cols]) / todo, aireLetra = r.w / cols < 60 ? (p.lado === 'centro' ? 13 : 7) : 6;
    const cabe = cs.map((k, i) => entra(van[k], ancho(i) + aireLetra, cl)), cortas = cabe.filter((x, i) => [...van[cs[i]]].length < 6), tam = Math.min((r.h / fil) * (cl === 'condensada' ? 0.6 : 0.5), ...(cortas.length ? cortas : cabe));
    const rot = Math.min((r.h / fil) * 0.27, 14.5, tam * 0.8, ...cs.map((k, i) => entra(rotulo(k), ancho(i) + 8, 'gruesa')));
    return <>{cs.map((k, i) => {
      const w = ancho(i), h = r.h / fil, b = { x: r.x + pesos.slice(0, i % cols).reduce((n, x) => n + x, 0) * (r.w / todo), y: r.y + Math.floor(i / cols) * h, w, h };
      return <g key={k}><Texto r={{ ...b, h: h * 0.66 }} lado={p.lado} txt={van[k]} col={tx} letra={cl} tam={Math.min(tam, cabe[i])} /><Texto r={{ ...b, y: b.y + h * 0.6, h: h * 0.36 }} lado={p.lado} txt={rotulo(k).toUpperCase()} col={ac} tam={rot} peso={800} /></g>;
    })}</>;
  };
  // la placa de un texto mide lo que mide el texto: una más larga se veía como un renglón sin llenar
  const abraza = (q, p, r) => {
    const txt = q === 'rol' ? C.ROL_CARTA[rol] || '' : q === 'nombre' ? nombre : q === 'rapero' ? yo.n || k0 : '', letra = q === 'rapero' ? c.letra : 'condensada';
    if (!txt || !['papel', 'bloque'].includes(p.piel) || p.t === 'v' || ['llena', 'marcador', 'sello'].includes(letra)) return r;
    const w = Math.min(r.w, parte(txt.toUpperCase(), aire(r, p.lado), letra, 0.74).ancho + 24);
    return { ...r, w, x: p.lado === 'izq' ? r.x : p.lado === 'der' ? r.x + r.w - w : r.x + (r.w - w) / 2 };
  };
  const F = c.piezas.foto, retrato = <Foto c={c} p={F} r={F.t === 'fondo' ? null : caja('foto')} id={id} url={cara ? cara(k0) : ''} sil={sinFoto(yo.n || k0)} forma={esc ? esc.forma : ''} M={M} tag={rt} />;
  // la sombra va sólo detrás de la letra suelta: la que va sobre una placa ya se lee
  const letras = Object.keys(c.piezas).filter((q) => !['logo', 'tier', 'gente', 'foto', 'pais'].includes(q) && !['papel', 'bloque', 'cinta', 'pleno'].includes(c.piezas[q].piel)).map(caja).filter(Boolean);
  const piezas = Object.keys(c.piezas).filter((q) => q !== 'logo' && !(q === 'foto' && c.piezas.foto.t === 'fondo')).map((q) => {
    const r = caja(q), p = c.piezas[q];
    if (!r) return null;
    if (q === 'ovr') r.x += C.correOVR(c, M, hasta);
    if (q === 'foto') return <g key={q} transform={gira(p, r)}>{retrato}</g>;
    const pl = placa(c, p, q, abraza(q, p, r), M), x = dentro(q, { ...(q === 'ovr' && p.lado === 'centro' ? angosto(r) : aire(r, q === 'suyas' || q === 'cifras' ? 'der' : p.lado)), col: pl.col, ac: pl.ac }, p);
    // sin dato no hay pieza, ni su placa
    return x ? <g key={q} transform={gira(p, r)}>{pl.fondo}{x}</g> : null;
  });
  return (
    <svg className="crew-carta" viewBox={'0 0 ' + C.ANCHO + ' ' + C.ALTO} style={{ overflow: 'visible' }} role="img" aria-label={'La tarjeta de ' + (yo.n || k0) + ', de la crew ' + nombre}>
      <defs><clipPath id={id + 's'}><path d={d} /></clipPath></defs>
      <g clipPath={'url(#' + id + 's)'}>
        <Escena c={c} id={id} foto={foto} letras={letras} /><Textura c={c} id={id} />
        {L.t === 'fondo' ? logo : null}
        {F.t === 'fondo' ? esClara(c) ? <>{retrato}<Papel c={c} id={id + 'f'} letras={letras} /></> : <>{retrato}<filter id={id + 'wb'} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="7" /></filter><linearGradient id={id + 'wg'} gradientUnits="userSpaceOnUse" x1="0" y1="300" x2="0" y2="370"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#000" /></linearGradient><mask id={id + 'wm'} maskUnits="userSpaceOnUse" x="0" y="0" width="300" height={C.ALTO}><g filter={'url(#' + id + 'wb)'}>{letras.map((r, i) => <rect key={i} x={r.x - 8} y={r.y - 6} width={r.w + 16} height={r.h + 12} fill={'url(#' + id + 'wg)'} />)}</g></mask>
          <g mask={'url(#' + id + 'wm)'}><g opacity={C.VELO_FOTO}><Fondo c={c} id={id + 'w'} /></g></g></> : null}
        {quieta ? null : <Efecto c={c} id={id} logo={rl} />}
        {L.t === 'fondo' ? null : logo}{c.fondo === 'persiana' && c.escena === 'ninguna' ? <Lamas id={id} /> : null}{piezas}{tag}{dragon}
        <Tela c={c} id={id} /><Marco c={c} d={d} id={id} />
      </g>
      <Estilos c={c} id={id} de={ej} />
    </svg>
  );
}

const PASOS = 60;
function paso(s, a) {
  if (a.que === 'deshacer') return s.i > 0 ? { ...s, i: s.i - 1 } : s;
  if (a.que === 'rehacer') return s.i < s.h.length - 1 ? { ...s, i: s.i + 1 } : s;
  const de = a.f(s.h[s.i]);
  if (!de || de === s.h[s.i]) return s;
  const h = s.h.slice(0, s.i + 1).concat([de]).slice(-PASOS);
  return { h, i: h.length - 1 };
}
/** El editor, sin una sola decisión de cómo se ve: la tarjeta, la pieza elegida, cada cambio posible, deshacer y rehacer, y
 *  qué falta para poder mandarla. `meritos`: lo que trae `mia.meritos`. Lo que no se pudo hacer queda dicho en `aviso`. */
export function useCarta(inicial, meritos) {
  const [s, dis] = useReducer(paso, null, () => ({ h: [inicial || C.desdePlantilla('portada', 'liga')], i: 0 }));
  const [sel, ponSel] = useState(''), [aviso, decir] = useState('');
  // elegido puede estar una pieza o un hueco vacío (`h0`, `h1`…)
  const carta = s.h[s.i], elegida = carta.piezas[sel] || /^h\d$/.test(sel) ? sel : '';
  const estado = useMemo(() => {
    const r = C.cartaValida(carta);
    return { error: r.error || '', cual: r.cual || '', noSeLee: C.noSeLee(carta), cerradas: C.cerradas(carta, meritos), lista: !r.error, huecos: C.huecosDe(carta) };
  }, [carta, meritos]);
  const cambia = useMemo(() => (carta.piezas[elegida] ? C.cambiaCon(carta, elegida) : []), [carta, elegida]);
  /** Aplica un cambio; `false` si no se pudo, y lo dice. */
  const con = (nueva, no = 'En esta plantilla eso no va', si = '') => {
    // si la columna pasó al lado de los estilos, ellos se fueron al otro: se dice, que no parezca un error
    const paso2 = nueva && C.ladoCerrado(nueva, carta.estilos) ? 'Los estilos de juego pasaron ' + C.LADOS_ESTILOS[nueva.estilos].toLowerCase() + ', para no taparla' : '';
    const paso3 = nueva && nueva.tag && carta.tag && nueva.molde === carta.molde && nueva.tag.lugar !== carta.tag.lugar && C.tagCerrado(nueva, carta.tag.lugar) ? 'El TAG pasó a «' + C.LUGARES_TAG[nueva.tag.lugar] + '»: donde estaba ya no entra' : '';
    decir(nueva ? paso3 || paso2 || si : no); if (nueva && JSON.stringify(nueva) !== JSON.stringify(carta)) dis({ que: 'cambio', f: () => nueva }); return !!nueva;
  };
  return { carta, ...estado, aviso, puedeDeshacer: s.i > 0, puedeRehacer: s.i < s.h.length - 1, deshacer: () => { decir(''); dis({ que: 'deshacer' }); }, rehacer: () => { decir(''); dis({ que: 'rehacer' }); },
    // `cambia`: con cuáles puede cambiar de lugar la elegida
    elegida, cambia, elegir: (q) => { ponSel(q); decir(''); },
    intercambiar: (a, b) => con(C.intercambiar(carta, a, b), 'En esta plantilla esas dos no se cambian', 'Cambiaron de lugar'),
    /** El TAG en otro lugar o con otra forma: `{lugar}`, `{forma}` o los dos. */
    tag: (x) => con(C.ponerTag(carta, x), x.lugar ? C.tagCerrado(carta, x.lugar) || 'Ahí no va' : 'Esa forma no existe'),
    estilosA: (lado) => con(C.ladoCerrado(carta, lado) ? null : C.con1(carta, 'estilos', lado)),
    darVuelta: (q) => con(C.darVuelta(carta, q)),
    /** Llena un hueco (`''`: lo vacía) y deja elegido lo que quedó ahí. */
    llenar: (i, q, cuales) => { const ok = con(C.llenar(carta, i, q, cuales)); if (ok) ponSel(q || 'h' + i); return ok; },
    vestir: (q, x) => con(C.vestir(carta, q, x), 'Ya hay ' + C.PLACAS_MAX + ' piezas con placa: deja suelta una de ésas primero'),
    frase: (i, f) => { const n = C.con1(carta, 'frase', f); if (con(f ? C.llenar(n, i, 'frase') : C.con1(C.llenar(carta, i, 'gente') || carta, 'frase', ''))) ponSel(f ? 'frase' : 'gente'); },
    cambiar: (x) => con({ ...carta, ...x }), ponerDe: (l, k) => con(C.con1(carta, l, k)),
    plantilla: (p, col) => { ponSel(''); return con(C.desdePlantilla(p, col)); }, alAzar: () => { ponSel(''); return con(C.alAzar(meritos)); } };
}
