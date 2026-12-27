// 🃏 LA TARJETA DE CREW EN LA PÁGINA (26/12/2026): el dibujo, las cifras y lo que un editor necesita. Las reglas, las piezas
// y qué se gana con qué viven en bot/crew_carta.js, el mismo archivo que usa el objeto para validar: acá no hay ni una.
//
// ⚠️ EL DIBUJO ES NEUTRO, A PROPÓSITO: sirve para probar que todo lo que se elige se ve. El estilo final es del remake
// (Dlx: «el estilo eso lo tiene en el otro chat»), que puede cambiar cada `case` de acá sin tocar las reglas.
//
//   <CartaCrew carta v={…de armarCrews()} cifras={cifrasCrew(v, liga)} cara={(k) => url} tier={{nombre, color}} />
//   const ed = useCarta(inicial, mia.meritos)   → ed.carta, ed.cambiar({…}), ed.mover('logo', x, y), ed.deshacer()…
import { useId, useMemo, useReducer } from 'react';
import * as C from '../../bot/crew_carta.js';
import { TEXTURAS, TEXTURA_TAM } from '../../bot/escudo_piezas.js';
import { Escudo, escudoDe } from './escudo.jsx';

export * from '../../bot/crew_carta.js';

const DIA = 86400000;
// de 100,000 para arriba, «148K»: con siete signos la cifra quedaba más chica que las de al lado
const mil = (n) => (n >= 100000 ? Math.floor(n / 1000) + 'K' : Math.round(n).toLocaleString('es-MX'));
/** Las cifras que la crew tiene HOY, ya escritas: `{puntos: '12,300'}`. Lo que no tiene dato no está, y la tarjeta no lo
 *  dibuja. `v`: su fila de `armarCrews()`; `puesto`: su lugar en el ranking de crews, si se sabe. */
export function cifrasCrew(v, liga, puesto) {
  const suma = (f) => v.filas.reduce((n, x) => n + (Number(f(x)) || 0), 0);
  const u = (v.c.mer || [])[1];
  const out = { puesto: puesto ? '#' + puesto : '', puntos: v.pts ? mil(v.pts) : '', semana: mil(v.semPts || 0), gente: String(v.ks.length), activos: v.jugaron + '/' + v.ks.length,
    unidas: u === undefined ? '' : String(u), eventos: mil(suma((f) => f.ev)), podios: mil(suma((f) => f.pod)), duelos: mil(suma((f) => (f.du || [])[0])),
    letra: v.letra || '', paises: v.ccs.length ? String(v.ccs.length) : '', dias: v.c.creada ? mil(Math.max(0, Math.floor((liga.ahora - v.c.creada) / DIA))) : '' };
  for (const k of Object.keys(out)) if (!out[k]) delete out[k];
  return out;
}

const ANCLA = { izq: 'start', centro: 'middle', der: 'end' };
const FUENTE = { angosta: "'Barlow Condensed',Archivo,sans-serif" };
/** Un texto que entra siempre en su caja: se achica hasta entrar (los nombres de crew llegan a 24 letras). */
const entra = (txt, w, letra) => (w - 16) / (Math.max(1, [...txt].length) * (letra === 'angosta' ? 0.47 : 0.7));
function Texto({ r, lado, txt, col, letra = 'gruesa', alto = 0.82, peso = 900, y, tam }) {
  const fs = tam || Math.min(r.h * alto, entra(txt, r.w, letra));
  const x = lado === 'izq' ? r.x + 8 : lado === 'der' ? r.x + r.w - 8 : r.x + r.w / 2, cy = y === undefined ? r.y + r.h / 2 : y;
  const hueco = letra === 'contorno';
  return <text x={x} y={cy} dy="0.35em" textAnchor={ANCLA[lado]} fontSize={fs} fontWeight={letra === 'angosta' ? 700 : peso} fill={col} fillOpacity={hueco ? 0.16 : undefined} stroke={hueco ? col : undefined}
    strokeWidth={hueco ? Math.max(1, fs * 0.045) : undefined} fontStyle={letra === 'inclinada' ? 'italic' : undefined} transform={letra === 'inclinada' ? 'translate(' + cy * 0.14 + ' 0) skewX(-8)' : undefined}
    style={{ fontFamily: FUENTE[letra] || 'Archivo,sans-serif', wordSpacing: '.1em' }}>{txt}</text>;
}
/** El nombre: en dos líneas si así sale más grande («Rimadores Internacionales» en una sola quedaba en 14 px). */
function Nombre({ r, lado, txt, col, letra, alto = 0.82 }) {
  const ps = txt.split(' ');
  let ls = [txt], fs = Math.min(r.h * alto, entra(txt, r.w, letra));
  for (let i = 1; i < ps.length; i++) {
    const dos = [ps.slice(0, i).join(' '), ps.slice(i).join(' ')], f = Math.min((r.h * alto) / 1.9, entra(dos[0], r.w, letra), entra(dos[1], r.w, letra));
    if (f > fs * 1.08) { ls = dos; fs = f; }
  }
  return ls.map((l, i) => <Texto key={i} r={r} lado={lado} txt={l} col={col} letra={letra} tam={fs} y={r.y + r.h / 2 + (i - (ls.length - 1) / 2) * fs * 0.98} />);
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
    default: return lleno(a);
  }
}
function Textura({ c, id }) {
  if (!TEXTURAS[c.textura]) return null;
  const t = TEXTURA_TAM[c.textura].split(' '), col = '#' + c.texto;
  return <><defs><pattern id={id + 't'} width={t[0]} height={t[1]} patternUnits="userSpaceOnUse" patternTransform="scale(2)">
    <path d={TEXTURAS[c.textura]} fill={col} fillRule="evenodd" /></pattern></defs>
    <rect width={C.ANCHO} height={C.ALTO} fill={'url(#' + id + 't)'} opacity={[0, 0.06, 0.12, 0.2][c.fuerza]} /></>;
}
function Marco({ c, d }) {
  const col = '#' + c.cmarco, linea = (w, x) => <path d={d} fill="none" stroke={col} strokeWidth={w} strokeLinejoin="round" {...x} />;
  const dentro = (e) => ({ transform: 'translate(150 210) scale(' + e + ' ' + (1 - ((1 - e) * 300) / 420) + ') translate(-150 -210)' });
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
    case 'brillo': return <>{css('b', 'from{transform:translateX(-420px)}45%,to{transform:translateX(460px)}')}<path d="M-40 -10 H40 L-60 430 H-140 Z" fill="#fff" opacity="0.16" {...an('b', 5)} /></>;
    case 'pulso': return <>{css('p', '0%,to{transform:scale(1);opacity:0}20%{opacity:.5}80%{transform:scale(1.35);opacity:0}')}<circle cx={logo.x + logo.w / 2} cy={logo.y + logo.h / 2} r={Math.min(logo.w, logo.h) / 2} fill="none" stroke={col} strokeWidth="5" {...an('p', 2.4, 0, { transformOrigin: '50% 50%' })} /></>;
    case 'chispas': return <>{css('c', sube)}{serie(14, (i, x) => <circle key={i} cx={x} cy={410 - (i % 4) * 40} r={1.4 + (i % 3) * 0.8} fill={col} {...an('c', 3 + (i % 5) * 0.6, i * 0.7)} />)}</>;
    case 'humo': return <>{css('h', sube)}<g opacity="0.22">{serie(8, (i, x) => <circle key={i} cx={x} cy={430} r={26 + (i % 3) * 12} fill={'#' + c.texto} {...an('h', 9 + (i % 4), i * 1.6)} />)}</g></>;
    case 'llamas': return <>{css('l', '0%,to{transform:scaleY(1)}50%{transform:scaleY(1.28)}')}<g fill={'#' + c.cmarco} opacity="0.5">{serie(10, (i) => <path key={i} opacity={i % 2 ? 0.55 : 0.85} d={'M' + (i * 32 - 8) + ' 424 q-4 -34 14 -' + (48 + (i % 3) * 16) + ' q4 22 12 26 q12 14 6 ' + (22 + (i % 3) * 16) + ' Z'} {...an('l', 1.1 + (i % 4) * 0.22, i * 0.4)} />)}</g></>;
    case 'aura': return <>{css('a', '0%,to{opacity:.15}50%{opacity:.55}')}<path d={C.SILUETAS[c.silueta].map((p, i) => (i ? 'L' : 'M') + p.join(' ')).join(' ') + ' Z'} fill="none" stroke={col} strokeWidth="46" {...an('a', 3.2)} /></>;
    case 'dragon': return <>{css('d', '0%,to{transform:translateX(-30px) scaleX(.9);opacity:.35}50%{transform:translateX(16px) scaleX(1.06);opacity:.8}')}<g fill={'#' + c.cmarco} opacity="0.55">{[0, 1, 2].map((i) => <path key={i} opacity={0.5 - i * 0.12} d={'M-20 ' + (400 - i * 34) + ' C80 ' + (330 - i * 30) + ' 170 ' + (420 - i * 30) + ' 330 ' + (330 - i * 36) + ' C230 ' + (440 - i * 24) + ' 120 ' + (400 - i * 12) + ' -20 440 Z'} {...an('d', 3.6 + i, i)} />)}</g></>;
    default: return null;
  }
}

/** La tarjeta. `quieta`: sin efecto (para una lista larga). Lo que no tenga dato no se dibuja. */
export function CartaCrew({ carta: c, v, cifras = {}, cara, tier, puesto, quieta }) {
  const id = 'cc' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const d = C.SILUETAS[c.silueta].map((p, i) => (i ? 'L' : 'M') + p.join(' ')).join(' ') + ' Z';
  const tx = '#' + c.texto, ac = '#' + c.acento;
  const nombre = v.c.nombre || v.c.id, sigla = v.c.sigla || '';
  const caja = (q) => { const x = C.caja(c, q); return x ? C.enPixeles(x) : null; };
  const L = c.piezas.logo, rl = L.t === 'fondo' ? { x: -45, y: 15, w: 390, h: 390 } : caja('logo');
  const lado = Math.min(rl.w, rl.h) - 10, esc = escudoDe(v.logo, nombre);
  const lx = L.lado === 'izq' ? rl.x + 5 : L.lado === 'der' ? rl.x + rl.w - lado - 5 : rl.x + (rl.w - lado) / 2, ly = rl.y + (rl.h - lado) / 2;
  const logo = <svg x={lx} y={ly} width={lado} height={lado} opacity={L.t === 'fondo' ? 0.2 : 1}>
    {esc ? <Escudo e={esc} sigla={sigla} /> : <image href={v.logo} width={lado} height={lado} preserveAspectRatio="xMidYMid meet" />}</svg>;
  const piezas = Object.keys(c.piezas).filter((q) => q !== 'logo').map((q) => {
    const r = caja(q), p = c.piezas[q];
    if (!r) return null;
    if (q === 'nombre') return c.letra === 'sello'
      ? <g key={q} transform={'rotate(-3 ' + (r.x + r.w / 2) + ' ' + (r.y + r.h / 2) + ')'}><rect x={r.x + 9} y={r.y + r.h * 0.1} width={r.w - 18} height={r.h * 0.8} fill="none" stroke={tx} strokeWidth="2.5" /><Nombre r={{ x: r.x + 8, y: r.y, w: r.w - 16, h: r.h }} lado={p.lado} txt={nombre.toUpperCase()} col={tx} alto={0.66} /></g>
      : <Nombre key={q} r={r} lado={p.lado} txt={nombre.toUpperCase()} col={tx} letra={c.letra} />;
    if (q === 'sigla') return sigla ? <Texto key={q} r={r} lado={p.lado} txt={sigla} col={ac} letra={c.letra === 'sello' ? 'gruesa' : c.letra} /> : null;
    if (q === 'frase') return <Frase key={q} r={r} lado={p.lado} txt={c.frase} col={tx} />;
    if (q === 'puesto') return puesto ? <Texto key={q} r={r} lado={p.lado} txt={'#' + puesto} col={ac} letra={c.letra === 'sello' ? 'gruesa' : c.letra} /> : null;
    if (q === 'tier') return tier ? <g key={q}><rect x={r.x + 7} y={r.y + r.h / 2 - 12} width={r.w - 14} height="24" rx="3" fill={tier.color} /><Texto r={{ x: r.x + 4, y: r.y + r.h / 2 - 12, w: r.w - 8, h: 24 }} lado="centro" txt={tier.nombre.toUpperCase()} col="#0a0a0c" alto={0.56} /></g> : null;
    if (q === 'gente') {
      const fs = r.h > 80 ? 2 : 1, t = r.h / fs - 10, por = Math.max(1, Math.floor((r.w - 16) / (t * 0.82))), n = Math.min(v.ks.length, por * fs);
      const sobra = v.ks.length - n;
      return <g key={q}>{v.ks.slice(0, n).map((k, i) => {
        const f = Math.floor(i / por), en = Math.min(por, n - f * por), an = t + (en - 1) * t * 0.82;
        const x = (p.lado === 'izq' ? r.x + 8 : p.lado === 'der' ? r.x + r.w - 8 - an : r.x + (r.w - an) / 2) + (i % por) * t * 0.82 + t / 2, y = r.y + (r.h / fs) * (f + 0.5), url = cara ? cara(k) : '';
        const ult = sobra > 0 && i === n - 1;
        return <g key={k}><clipPath id={id + 'c' + i}><circle cx={x} cy={y} r={t / 2 - 2} /></clipPath><circle cx={x} cy={y} r={t / 2 - 1} fill={'#' + c.a} stroke={ac} strokeWidth="2" />
          {ult ? null : url ? <image href={url} x={x - t / 2} y={y - t / 2} width={t} height={t} preserveAspectRatio="xMidYMid slice" clipPath={'url(#' + id + 'c' + i + ')'} /> : null}
          {ult || !url ? <Texto r={{ x: x - t / 2, y: y - t / 2, w: t + 6, h: t }} lado="centro" txt={ult ? '+' + (sobra + 1) : k[0].toUpperCase()} col={tx} alto={0.42} /> : null}</g>;
      })}</g>;
    }
    // las cifras: la que no tiene dato no deja un hueco, las demás se reparten el lugar
    const cs = c.cifras.cuales.filter((k) => cifras[k]), cols = c.cifras.forma === 'fila' ? cs.length : c.cifras.forma === 'columna' ? 1 : 2, fil = Math.ceil(cs.length / cols);
    // todas del mismo tamaño: el de la que menos entra
    const tam = Math.min((r.h / fil) * 0.5, ...cs.map((k) => entra(cifras[k], r.w / cols + 6)));
    return <g key={q}>{cs.map((k, i) => {
      const w = r.w / cols, h = r.h / fil, b = { x: r.x + (i % cols) * w, y: r.y + Math.floor(i / cols) * h, w, h };
      return <g key={k}><Texto r={{ ...b, h: h * 0.66 }} lado={p.lado} txt={cifras[k]} col={tx} tam={tam} /><Texto r={{ ...b, y: b.y + h * 0.6, h: h * 0.36 }} lado={p.lado} txt={C.CIFRAS[k][0].toUpperCase()} col={ac} alto={0.62} peso={800} /></g>;
    })}</g>;
  });
  return (
    <svg className="crew-carta" viewBox={'0 0 ' + C.ANCHO + ' ' + C.ALTO} role="img" aria-label={'La tarjeta de ' + nombre}>
      <defs><clipPath id={id + 's'}><path d={d} /></clipPath></defs>
      <g clipPath={'url(#' + id + 's)'}>
        <Fondo c={c} id={id} /><Textura c={c} id={id} />
        {L.t === 'fondo' ? logo : null}
        {quieta ? null : <Efecto c={c} id={id} logo={rl} />}
        {L.t === 'fondo' ? null : logo}{piezas}
        <Marco c={c} d={d} />
      </g>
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
/** El editor, sin una sola decisión de cómo se ve: la tarjeta, cada cambio posible, deshacer y rehacer, y qué falta para
 *  poder mandarla. `meritos`: lo que trae `mia.meritos`. */
export function useCarta(inicial, meritos) {
  const [s, dis] = useReducer(paso, null, () => ({ h: [inicial || C.desdePlantilla('clasica', 'liga')], i: 0 }));
  const carta = s.h[s.i];
  const estado = useMemo(() => {
    const r = C.cartaValida(carta);
    return { error: r.error || '', cual: r.cual || '', problemas: C.problemas(carta), noSeLee: C.noSeLee(carta), cerradas: C.cerradas(carta, meritos), lista: !r.error };
  }, [carta, meritos]);
  const con = (f) => dis({ que: 'cambio', f });
  return { carta, ...estado, puedeDeshacer: s.i > 0, puedeRehacer: s.i < s.h.length - 1, deshacer: () => dis({ que: 'deshacer' }), rehacer: () => dis({ que: 'rehacer' }),
    cambiar: (x) => con((c) => ({ ...c, ...x })), mover: (q, x, y) => con((c) => C.mover(c, q, x, y)), alinear: (q, l) => con((c) => C.alinear(c, q, l)),
    poner: (q, t) => con((c) => C.poner(c, q, t)), sacar: (q) => con((c) => C.sacar(c, q)), cifras: (xs, f) => con((c) => C.ponerCifras(c, xs, f)),
    plantilla: (p, col) => con(() => C.desdePlantilla(p, col)), alAzar: () => con(() => C.alAzar(meritos)) };
}
