// 🏆 EL RANKING, EN LA PÁGINA NUEVA. Arriba los cuatro principales y los demás; al lado del podio, la pregunta que contesta
// cada uno y cómo se cuenta; abajo tu puesto, lo que cambió desde el lunes, la tabla con su cara a cara y qué dice tu tarjeta.
//
// Los datos son los de hoy: `liga.d.tabla`, `paises`, `crews`, `mw`, `div`, `rangos`, `requisitos`, `/api/semanas`,
// `/api/duelos`, `/api/ligas`, `/global.json` y `/api/avisos/fondos`. Lo que cambia es el dibujo.
//
// ⚠️ NO SE IMPORTA `../../ranking.jsx` NI `ranking_a.jsx`: al importarse inyectan el CSS de la página de hoy, que también usa
// el prefijo `rk-`, y sus piezas dibujan con las clases de hoy. De ahí se copió lo mínimo (cada copia dice de dónde sale):
// si cambia allá, cambia acá.
// ⚠️ Ningún color de rango, de división ni de servidor vive en ranking.css: salen de `liga.d.rangos`, `liga.d.div.c` y
// `liga.svs`, y se ponen en línea.
import { ver as ver_ } from '../../visto.js';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { quieto } from '../../anima.js';
import { usarCss } from '../../css.js';
import css from './ranking.css?inline';
import { Boton, Vacio, Bandera, escena } from '../piezas.jsx';
import { limpio, norm, num, quienMira, resultado, siglaDe, srcLogo } from '../../liga.js';
import { useMira } from '../../porque.jsx';
import { fondoOpcion, fondoPropio, ponerFondoLugar, useFondos } from '../../fondos.js';
import { svDicho, useElegidos } from '../../elegidos.js';
import { Escudo, escudoDe } from '../../escudo.jsx';
import { useCompetencias } from '../../competencias_datos.js';
import { enlace, usePerfiles } from '../../piezas.jsx';
import Semana from './ranking_semana.jsx';
import Sube from './sube.jsx';
import Tres from './ranking_tres.jsx';
import QueDice from './ranking_tarjeta.jsx';
import { conCrewsVivas } from '../../crews.js';
import { pedirLigas } from '../../ligas_datos.js';
import { bajarGlobal, globalListo } from '../../global_datos.js';
import { Carta, Quien, actDe, cartaDe, diaMes, coma, de, destino, duDe, evcDe, idDe, medallero, mil, nombrePais, ordenOsv, pl, rch, req, reyes, rgDe, semDe, tieneCarta, wrDe, tf } from './ranking_util.jsx';
import { vuelve } from '../../../../bot/pretemporada.js';
import { useAlVolver } from '../altura.js';
import { useAltoDe } from '../alto.jsx';
import { Enlace } from '../enlace.jsx';
import { PorPartes, useLuego } from '../partes.jsx';
import { loDeLigas, tablasDeLigas } from './ranking_ligas.js';

// 📈 semana a semana, de `/api/semanas` (`useSemanas()` de ranking.jsx): una vez por visita; lo que falla no se guarda
let SEM = null, semPidiendo = null;
function useSemanas(activo) {
  const [s, setS] = useState(SEM);
  useEffect(() => {
    if (!activo || SEM) return undefined;
    let vivo = true;
    semPidiendo = semPidiendo || fetch('/api/semanas', { headers: { accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : null)).catch(() => null)
      .then((j) => { if (!(j && j.g)) semPidiendo = null; return j; });
    semPidiendo.then((j) => { if (j && j.g) SEM = j; if (vivo) setS(SEM); });
    return () => { vivo = false; };
  }, [activo]);
  return s;
}
// ⚔️ los duelos, de `/api/duelos` (`useDuelos()` de ranking.jsx): una vez por cada lobby nuevo
let DUE = null, dueDe = null, duePidiendo = null;
function useDuelos(activo, sello) {
  const [d, setD] = useState(dueDe === sello ? DUE : null);
  useEffect(() => {
    if (!activo) return undefined;
    if (DUE && dueDe === sello) { setD(DUE); return undefined; }
    let vivo = true;
    duePidiendo = duePidiendo || fetch('/api/duelos', { headers: { accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : null)).catch(() => null)
      .then((j) => { duePidiendo = null; return j; });
    duePidiendo.then((j) => {
      const ok = j && Array.isArray(j.duelos);
      if (ok) { DUE = j.duelos; dueDe = sello; }
      if (vivo) setD(ok ? DUE : []);
    });
    return () => { vivo = false; };
  }, [activo, sello]);
  return d;
}
// ── lo propio ──────────────────────────────────────────────────────────────────────────────────────────────────────────
// 🌍 el Ranking Global: `/global.json` (135 KB comprimido) se baja al abrir ese ranking y, si no, dos segundos después de
// entrar: la puerta «Global» lleva la cara de quien va primero. Con el ahorro de datos prendido se espera a que lo abra
function useGlobal(activo) {
  const [g, setG] = useState(globalListo());
  const [mal, setMal] = useState(false);
  useEffect(() => {
    if (g || (!activo && (navigator.connection || {}).saveData)) return undefined;
    let vivo = true;
    const pide = () => bajarGlobal().then((d) => { if (vivo) setG(d); }, () => { if (vivo && activo) setMal(true); });
    const t = activo ? pide() && 0 : setTimeout(pide, 2000);
    return () => { vivo = false; clearTimeout(t); };
  }, [activo, g]);
  return [g, mal];
}
// 📈 los ascensos viajan en el detalle de las ligas (`/api/ligas`), como en `Ascensos` de ranking.jsx
function useLigas(activo, sello) {
  const [d, setD] = useState(null);
  useEffect(() => {
    if (!activo) return undefined;
    let vivo = true;
    pedirLigas(sello).then((x) => { if (vivo) setD(x || {}); });
    return () => { vivo = false; };
  }, [activo, sello]);
  return d;
}
function useAngosto(q) {
  const [m, setM] = useState(() => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(q).matches);
  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const mq = window.matchMedia(q);
    const f = () => setM(mq.matches);
    f();
    if (mq.addEventListener) mq.addEventListener('change', f); else mq.addListener(f);
    return () => { if (mq.removeEventListener) mq.removeEventListener('change', f); else mq.removeListener(f); };
  }, [q]);
  return m;
}


// el color de cada ranking: [fondo, letra]. Son los de la marca (variables de kit/base.css), no datos
const TONO = { v: ['var(--v)', '#04110e'], m: ['var(--m)', '#fff'], a: ['var(--a)', '#111'], b: ['var(--b)', '#111'] };
const CUATRO = ['tem', 'com', 'elo', 'glo'];
const MAS = ['cre', 'pai', 'ser', 'due', 'pod', 'rac', 'act', 'lig', 'asc', 'caz'];
// la dirección de cada uno es la de hoy (`#/ranking/<sub>`): son las que circulan
const RUTA = { tem: 'temporada', com: 'competitivo', elo: 'divisiones', glo: 'global', cre: 'crews', pai: 'paises', ser: 'servidores',
  due: 'duelos', pod: 'podios', rac: 'rachas', act: 'eventos', lig: 'por-ligas', asc: 'ascensos', caz: 'mw' };
const DE_RUTA = { temporada: 'tem', competitivo: 'com', divisiones: 'elo', elo: 'elo', global: 'glo', crews: 'cre', paises: 'pai',
  servidores: 'ser', duelos: 'due', podios: 'pod', rachas: 'rac', eventos: 'act', actividad: 'act', 'por-ligas': 'lig', ascensos: 'asc', mw: 'caz' };

// las personas de la tabla en el orden de este ranking, con su número (`p`): quien está fuera de concurso no lleva
function gente(fs, cmp) {
  const L = fs.map((f) => Object.assign({}, f));
  if (cmp) L.sort(cmp);
  let i = 0;
  L.forEach((f) => { f.p = f.fc ? 0 : ++i; f.nn = limpio(f.n); });
  return L;
}
const celda = (a, b) => <span>{a}{b != null ? <small>{b}</small> : null}</span>;
function Rango({ c, f }) {
  const rg = rgDe(c, f);
  if (!rg) return <span>Le falta</span>;
  return <span className="rgo" style={{ '--r': c.liga.colorRg(rg) }}>{rg}</span>;
}
function Barras({ g }) {
  const xs = (g || []).slice(-6);
  if (!xs.length) return celda('0');
  const m = Math.max(1, ...xs);
  const u = xs[xs.length - 1] || 0;
  return (
    <span>
      <span className="bar" aria-hidden="true">{xs.map((v, i) => <i key={i} style={{ '--h': Math.max(8, Math.round((100 * v) / m)) + '%' }} />)}</span>
      <small>{u ? '+' + num(u) : '0'}</small>
    </span>
  );
}

// 🌎 LOS PAÍSES, CON CADA UNO DE LOS CUATRO RANKINGS (`kch` del artifact). En la Temporada, lo de siempre: la suma de puntos de
// su gente (`liga.d.paises`). En los otros tres, el promedio de sus cinco mejores; con menos de cinco no hay puesto
const VALOR = { com: (f) => f.sc || 0, elo: (f) => f.elo || 0, glo: (f) => f.pg || 0 };
function paisesDe(c) {
  const cat = c.e.pcat;
  let i = 0;
  if (cat === 'tem') {
    return (c.liga.d.paises || []).filter((x) => x.n).slice().sort((a, b) => (b.pts || 0) - (a.pts || 0)).map((x) => {
      const m = (c.liga.d.tabla || []).find((y) => y.cc === x.cc && !y.fc);
      return { k: x.cc, bd: x.cc, n: nombrePais(x.cc), nn: nombrePais(x.cc), pts: x.pts || 0, np: x.n || 0, me: m ? limpio(m.n) : '', p: x.pts ? ++i : 0 };
    });
  }
  const G = {};
  tablaDe(R[cat], c).forEach((f) => { if (f.cc && f.p) (G[f.cc] = G[f.cc] || []).push(f); });
  return Object.keys(G).map((cc) => {
    const xs = G[cc], v = xs.map(VALOR[cat]).sort((a, b) => b - a).slice(0, 5);
    const pts = xs.length >= 5 ? v.reduce((a, b) => a + b, 0) / 5 : 0;
    return { k: cc, bd: cc, n: nombrePais(cc), nn: nombrePais(cc), pts: cat === 'elo' ? Math.round(pts) : Math.round(pts * 10) / 10, np: xs.length, me: xs[0].nn };
  }).sort((a, b) => b.pts - a.pts || b.np - a.np).map((x) => Object.assign(x, { p: x.pts ? ++i : 0 }));
}

// 🔑 CADA RANKING CONTESTA UNA PREGUNTA. `L(c)`: sus filas en orden, cada una con `k`, `nn` (el nombre limpio) y `p` (su
// número, 0 sin puesto). `v`: el número grande; `u`: cómo se llama; `d`: la línea del podio; `m`: la del celular;
// `w`: las tres columnas del medio; `g(a, b)`: qué le falta a `a` para pasar a `b`; `s2`: cómo subir; `nu`: cómo se entra
const R = {
  tem: {
    t: 'Temporada', s: 'Quién hizo más', c: 'v', q: (c) => '¿Quién hizo más en la ' + (c.liga.temp || 'temporada') + '?', carta: 'temporada',
    L: (c) => { const L = gente(c.liga.d.tabla || []); L.forEach((f) => { f.p = f.fc ? 0 : f.pos || 0; }); return L; },
    v: (f) => num(f.ovr || 0), u: 'OVR', chico: (f) => mil(f.pts || 0) + ' puntos',
    d: (f, c) => (c.sem && semDe(c.sem, f.k) ? '+' + num(semDe(c.sem, f.k)) + ' esta semana' : mil(f.pts || 0) + ' puntos'),
    m: (f) => pl(f.ev || 0, 'evento') + ', ' + mil(f.pts || 0) + ' puntos',
    e: (L, c) => 'Suma todo lo que haces. ' + L[0].nn + (c.liga.pre ? ' terminó' : ' va') + ' primero: compitió en ' + pl(L[0].ev || 0, 'evento') + '.',
    h: ['Puntos por cada evento, según tu puesto y cuánta gente fue', 'Tus podios y cuánto ganas', 'Lo que cobras en Se busca'],
    w: [['Rango', (f, c) => <Rango c={c} f={f} />], ['Eventos', (f) => celda(num(f.ev || 0))], ['Esta semana', (f, c) => <Barras g={c.sem && c.sem.g && c.sem.g[f.k]} />]],
    corte: (c) => [16, 'Hasta aquí entran a la Clausura', 'ligas/clausura', 'los 16 primeros' + (c.fin ? ' al ' + c.fin : ''), 'Dentro de la Clausura', 'entrar a la Clausura'],
    g: (a, b) => ((b.pts || 0) > (a.pts || 0) ? tf(b.pts - a.pts) + pl(b.pts - a.pts, 'punto') : 'Van empatados en puntos'),
    s2: (a, b, c) => {
      const porEv = (a.pts || 0) / Math.max(1, a.ev || 0);
      const n = porEv ? Math.max(1, Math.ceil(((b.pts || 0) - (a.pts || 0)) / porEv)) : 0;
      const T = Object.fromEntries((((c.liga.d.guia || {}).puntos || {}).tablas || {})['16+'] || []);
      return [n ? 'A tu ritmo son ' + pl(n, 'evento') + ' más' : '', T['Campeón'] && T.Semifinal ? 'Ganar uno de 16 raperos da ' + num(T['Campeón']) + ' puntos. Llegar a semis, ' + num(T.Semifinal) : 'Llegar más lejos en un evento suma más que ir a varios',
        'Las misiones de la semana también suman'].filter(Boolean);
    },
    nu: () => ['1 evento', 'Con tu primer evento entras a la tabla'],
  },
  com: {
    t: 'Competitivo', s: 'A quién le va mejor', c: 'm', q: '¿A quién le va mejor?', carta: 'competitivo',
    L: (c) => gente((c.liga.d.tabla || []).filter((f) => rgDe(c, f)), (a, b) => (b.sc || 0) - (a.sc || 0)),
    v: (f) => coma(f.sc), u: 'Score', d: (f) => 'con ' + pl(evcDe(f), 'evento'), m: (f) => pl(evcDe(f), 'evento') + (f.wr ? ', gana ' + wrDe(f) + '%' : ''),
    e: (L, c) => 'Mide cómo te va, no cuánto compites. ' + L[0].nn + (c.liga.pre ? ' terminó primero' : ' manda') + ' con sólo ' + pl(evcDe(L[0]), 'evento') + '.',
    h: ['Cuántos puntos sacas por evento', 'Qué tan seguido llegas a semis y cuántos ganas', 'Si te va bien en varios servidores, no en uno solo'],
    w: [['Rango', (f, c) => <Rango c={c} f={f} />], ['Eventos', (f) => celda(num(evcDe(f)))], ['Gana', (f) => celda(f.wr ? wrDe(f) + '%' : 'Sin dato')]],
    corte: () => [16, 'Hasta aquí entran al evento de enero', 'ligas/competitivo', 'los 16 primeros', 'Dentro del evento de enero', 'entrar al evento de enero'],
    g: (a, b) => { const d = coma(Math.max(0.1, (b.sc || 0) - (a.sc || 0))); return (d === '1,0' ? 'Te falta ' : 'Te faltan ') + d + ' de Score'; },
    s2: () => ['Llega a semis más seguido: caer antes te baja', 'Gana eventos: es lo que más separa a los de arriba', 'Suma en más de un servidor'],
    nu: (c) => [pl(c.pide, 'evento'), 'Entras cuando llegas a ' + pl(c.pide, 'evento') + ' de la temporada'],
    vacio: (c) => 'El Competitivo pide ' + pl(c.pide, 'evento') + ' en la temporada, y todavía no llegó nadie.',
  },
  elo: {
    t: 'ELO', s: 'A quién le ganas', c: 'a', q: '¿Quién le gana a los mejores?', carta: 'competitivo',
    hay: (c) => !!(c.liga.d.div && c.liga.d.div.m === 'elo'),
    L: (c) => {
      const D = c.liga.d.div || {};
      const out = [];
      (D.d || []).forEach((gs, di) => (gs || []).forEach((g) => (g || []).forEach((x) => {
        const f = c.liga.quien(x[0]);
        out.push(Object.assign({}, f || {}, { k: (f && f.k) || '', kk: 'elo:' + x[0], n: f ? f.n : x[0], nn: limpio(f ? f.n : x[0]), elo: x[1] || 0, bt: x[2] || 0, dv: di }));
      })));
      out.sort((a, b) => b.elo - a.elo);
      out.forEach((f, i) => { f.p = i + 1; });
      return out;
    },
    v: (f) => num(f.elo), u: 'ELO', d: (f) => pl(f.bt, 'batalla'), m: (f) => pl(f.bt, 'batalla'),
    e: (L) => 'Subes si le ganas a alguien, y más si es mejor que tú. ' + L[0].nn + ' es el más alto.',
    h: (c) => ['Cada batalla uno contra uno te sube o te baja', 'Ganarle a alguien de más ELO vale más',
      (c.liga.d.div.n || []).length ? 'Hay ' + (['', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve'][c.liga.d.div.n.length] || c.liga.d.div.n.length) + (c.liga.d.div.n.length === 1 ? ' división' : ' divisiones') + ', de ' + c.liga.d.div.n[c.liga.d.div.n.length - 1] + ' a ' + c.liga.d.div.n[0] : ''].filter(Boolean),
    w: [['División', (f, c) => <span className="dv" style={{ '--r': (c.liga.d.div.c || [])[f.dv] }}>{(c.liga.d.div.n || [])[f.dv] || ''}</span>],
      ['Batallas', (f) => celda(num(f.bt))], ['Gana', (f) => celda(f.wr ? wrDe(f) + '%' : 'Sin dato')]],
    g: (a, b) => tf(Math.max(1, b.elo - a.elo + 1)) + pl(Math.max(1, b.elo - a.elo + 1), 'punto') + ' de ELO',
    s2: (a, b) => [b.elo - a.elo < 12 ? 'Con una victoria pasas a ' + b.nn : 'Dos o tres victorias seguidas te acercan', 'Busca a alguien con más ELO que tú: ganarle vale más', 'Perder contra alguien de menos ELO es lo que más baja'],
    nu: () => ['1 duelo', 'Con tu primer duelo empieza tu ELO'],
  },
  glo: {
    t: 'Global', s: 'Tú contra los pros', c: 'b', q: '¿Quién manda en español?', carta: 'temporada', carga: (c) => !c.G && !c.Gmal,
    L: (c) => ((c.G && c.G.g) || []).map((g, i) => {
      const f = (g.lg || g.esc === 'liga') ? c.liga.quien(g.n, g.lg) : null;
      return { k: (f && f.k) || '', kk: 'glo:' + g.k, gk: g.k, n: g.n, nn: limpio(g.n), cc: g.cc || '', esc: g.esc, ft: g.ft || '', fr: g.fr || '', pg: g.p || 0, nb: g.nb || 0, jb: g.jb || 0,
        p: g.p > 0 ? i + 1 : 0, pos: f ? f.pos : 0, c: f ? f.c : [], sv: f ? f.sv : '' };
    }),
    v: (f) => (f.pg ? coma(f.pg) : '–'), u: 'Puntos', d: (f) => coma(f.pg) + ' puntos', m: (f) => ({ pro: 'Pro', plaza: 'Plazas' })[f.esc] || 'Liga',
    e: (L) => 'Los pros, las plazas y nosotros, en una sola tabla de ' + pl(L.length, 'rapero') + '.',
    h: ['Cuentan tus 10 mejores batallas', 'Una final de Red Bull o de FMS vale más que una de plaza, y una de plaza más que una nuestra', 'Tus 3 mejores títulos suman aparte'],
    w: [['Viene de', (f) => celda(({ pro: 'Los pros', plaza: 'Las plazas' })[f.esc] || 'La Liga')], ['Batallas', (f) => celda(num(f.nb), f.jb > 0 && f.nb < 3 ? 'Provisional' : null)],
      ['En la Liga', (f) => celda(f.pos ? f.pos + '.º' : 'No está')]],
    g: (a, b) => 'Te faltan ' + coma(Math.max(0.1, b.pg - a.pg)) + ' puntos',
    s2: () => ['Una victoria mejor saca a la peor de las que te cuentan', 'Un título suma aparte'],
    nu: () => ['1 batalla', 'Con tu primera victoria entras a la tabla'],
    vacio: (c) => (c.Gmal ? 'No pude cargar el ranking global. Prueba de nuevo en un rato.' : ''),
    pie: 'Tiene gente que no es de la Liga: sale de sus batallas en competencias públicas.',
  },
  cre: {
    t: 'Crews', c: 'v', q: '¿Qué crew suma más?', g0: 'crew', l: 1,
    L: (c) => {
      const cs = conCrewsVivas(c.liga.d.crews || []).slice().sort((a, b) => ((b.rk !== 0) - (a.rk !== 0)) || (b.pts - a.pts) || (b.n - a.n));
      let i = 0;
      return cs.map((x) => ({ k: x.clave || x.crew, n: x.crew, nn: limpio(x.crew), cr: x, pts: x.pts || 0, np: x.n || 0, tier: x.tier || 0, me: x.mejor || '', p: x.rk === 0 ? 0 : ++i }));
    },
    v: (f) => num(f.pts), u: 'Puntos', d: (f) => pl(f.np, 'rapero'), m: (f, c) => [c.tiers[f.tier], pl(f.np, 'rapero')].filter(Boolean).join(', '),
    e: () => 'Suma lo que hace toda su gente. Con tres raperos ya tienes puesto.',
    h: ['Los puntos de cada rapero de la crew', 'Hacen falta tres para tener puesto', 'Cada lunes suben o bajan de categoría'],
    w: [['Categoría', (f, c) => celda(c.tiers[f.tier] || '–')], ['Raperos', (f) => celda(num(f.np))], ['Su mejor', (f) => celda(limpio(f.me) || 'Nadie aún')]],
    g: (a, b) => 'Les faltan ' + num(Math.max(1, b.pts - a.pts)) + ' puntos',
    s2: () => ['Todo lo que sumas tú, lo suma tu crew', 'Traer a alguien que compite suma desde el primer evento'],
    nu: () => ['', 'Únete a una o arma la tuya'], ir: ['Ver crews', 'crews'],
  },
  pai: {
    t: 'Países', c: 'm', dentro: 1, no: 1,
    q: (c) => (c.e.pm ? '¿Quién manda?' : '¿Qué país manda?'),
    g0: (c) => (c.e.pm ? '' : 'pais'), carta: (c) => de(R[c.e.pcat].carta, c), l: (c) => !c.e.pm,
    L: (c) => {
      if (c.e.pm) { let i = 0; return tablaDe(R[c.e.pcat], c).filter((f) => f.cc === c.e.pais).map((f) => Object.assign({}, f, { p: f.fc || !f.p ? 0 : ++i })); }
      return paisesDe(c);
    },
    v: (f, c) => (c.e.pm ? R[c.e.pcat].v(f, c) : f.pts ? (c.e.pcat === 'com' || c.e.pcat === 'glo' ? coma(f.pts) : num(f.pts)) : '–'),
    u: (c) => (c.e.pm ? de(R[c.e.pcat].u, c) : c.e.pcat === 'tem' ? 'Puntos' : 'Promedio'),
    chico: (f, c) => (c.e.pm && R[c.e.pcat].chico ? R[c.e.pcat].chico(f, c) : ''),
    d: (f, c) => (c.e.pm ? R[c.e.pcat].d(f, c) : pl(f.np, 'rapero')),
    m: (f, c) => (c.e.pm ? R[c.e.pcat].m(f, c) : f.p ? num(f.np) + ' raperos' : pl(f.np, 'rapero') + (c.e.pcat === 'tem' ? '' : ': hacen falta 5')),
    e: () => '',
    h: (c) => (c.e.pm ? de(R[c.e.pcat].h, c) : c.e.pcat === 'tem' ? ['Se suman los puntos de la temporada de toda su gente', 'Cuenta la bandera de tu cuenta']
      : ['Es el promedio de los cinco mejores de cada país', 'Con menos de cinco raperos todavía no hay puesto', 'Así un país chico le puede ganar a uno grande']),
    w: (c) => (c.e.pm ? de(R[c.e.pcat].w, c) : [['Raperos', (f) => celda(num(f.np))],
      c.e.pcat === 'tem' ? ['Por rapero', (f) => celda(f.np ? num(Math.round(f.pts / f.np)) : '–')] : ['Le faltan', (f) => celda(f.np < 5 ? 5 - f.np : 'Completo')],
      ['Su mejor', (f) => celda(f.me || 'Nadie aún')]]),
    g: (a, b, c) => {
      if (c.e.pm) return R[c.e.pcat].g(a, b, c);
      const dec = c.e.pcat === 'com' || c.e.pcat === 'glo';
      return 'Le faltan ' + (dec ? coma(Math.max(0.1, b.pts - a.pts)) : num(Math.max(1, b.pts - a.pts))) + (c.e.pcat === 'tem' ? ' puntos' : ' de promedio');
    },
    s2: (a, b, c) => (c.e.pm ? R[c.e.pcat].s2(a, b, c) : c.e.pcat === 'tem' ? ['Cada evento tuyo suma para tu bandera', 'Traer gente de tu país es lo que más mueve esta tabla']
      : ['Cuentan los cinco mejores: si entras ahí, subes a tu país', 'Un rapero más arriba vale más que muchos abajo']),
    nu: (c) => (c.e.pm ? R[c.e.pcat].nu(c) : ['', 'Tu primer evento ya suma para tu país']),
    carga: (c) => !!(R[c.e.pcat].carga && R[c.e.pcat].carga(c)),
  },
  ser: {
    t: 'Servidores', c: 'a', q: '¿Quién manda?', carta: 'servidor', porSv: 1,
    hay: (c) => (c.liga.d.tabla || []).some((f) => f.osv),
    L: (c) => gente((c.liga.d.tabla || []).filter((f) => f.osv && f.sv === c.e.svr && !f.fc), ordenOsv),
    v: (f) => num(f.osv), u: 'OVR ahí', d: (f) => 'OVR ' + f.osv + ' en ' + siglaDe(f.sv), m: (f) => 'OVR ' + f.osv + ' en ' + siglaDe(f.sv),
    e: (L, c) => 'Sólo cuenta lo que hiciste ahí. ' + L[0].nn + (c.liga.pre ? ' terminó primero.' : ' va primero.'),
    h: ['Cuenta sólo lo que hiciste en ese servidor', 'Es el número de tu tarjeta de Servidor'],
    w: [['Rango', (f, c) => <Rango c={c} f={f} />], ['Eventos', (f) => celda(num(f.ev || 0))], ['En la Liga', (f) => celda(f.pos ? f.pos + '.º' : 'Sin puesto')]],
    g: (a, b) => ((b.osv || 0) > (a.osv || 0) ? tf(b.osv - a.osv) + (b.osv - a.osv) + ' de OVR ahí' : 'Van empatados'),
    s2: () => ['Compite más en este servidor: sólo eso cuenta aquí', 'Ganar ahí sube más que participar en otro lado'],
    nu: () => ['1 evento', 'Con un evento en un servidor entras a su tabla'],
  },
  due: {
    t: 'Duelos', c: 'v', q: '¿Quién gana más duelos?', carta: 'temporada', carga: (c) => !c.duelos,
    L: (c) => (c.duelos || c.liga.d.duelos || []).map((x, i) => {
      const f = c.liga.quien(x.n, x.k);
      return Object.assign({}, f || {}, { k: (f && f.k) || x.k || '', kk: 'due:' + (x.k || x.n), n: f ? f.n : x.n, nn: limpio(f ? f.n : x.n), cc: (f && f.cc) || x.cc || '', g: x.g || 0, t: x.t || 0, p: i + 1 });
    }),
    v: (f) => num(f.g), u: 'Ganados', d: (f) => f.g + ' de ' + f.t, m: (f) => f.g + ' de ' + f.t + (f.t ? ', ' + Math.round((100 * f.g) / f.t) + '%' : ''),
    e: (L) => 'Batallas de dos, sin equipos. ' + L[0].nn + ' ganó ' + L[0].g + ' de ' + L[0].t + '.',
    h: ['Sólo uno contra uno: los triples y los equipos no cuentan', 'Va por ganados, porque ganar 1 de 1 no dice mucho'],
    w: [['Compitió', (f) => celda(num(f.t))], ['Gana', (f) => celda(f.t ? Math.round((100 * f.g) / f.t) + '%' : '–')], ['Perdió', (f) => celda(num(f.t - f.g))]],
    g: (a, b) => (b.g > a.g ? tf(b.g - a.g) + pl(b.g - a.g, 'duelo ganado', 'duelos ganados') : 'Van empatados'),
    s2: () => ['Entra a eventos uno contra uno', 'Cada ronda que pasas es un duelo ganado'],
    nu: () => ['1 duelo', 'Con tu primer duelo ganado entras'],
  },
  pod: {
    t: 'Podios', c: 'm', q: '¿Quién se llevó más títulos?', carta: 'temporada',
    L: (c) => gente((c.liga.d.tabla || []).filter((f) => (f.oro || 0) + (f.seg || 0) + (f.ter || 0) > 0), medallero),
    v: (f) => num(f.oro || 0), u: 'Títulos', d: (f) => pl(f.oro || 0, 'título'), m: (f) => '2.º ×' + (f.seg || 0) + ', 3.º ×' + (f.ter || 0),
    e: (L) => 'Como un medallero: primero mandan los títulos. ' + L[0].nn + ' ya tiene ' + (L[0].oro || 0) + '.',
    h: ['Primero los títulos, después los segundos y los terceros'],
    w: [['Segundo', (f) => celda(num(f.seg || 0))], ['Tercero', (f) => celda(num(f.ter || 0))], ['Semis', (f) => celda(num(f.sem || 0))]],
    g: (a, b) => ((b.oro || 0) > (a.oro || 0) ? tf(b.oro - (a.oro || 0)) + pl(b.oro - (a.oro || 0), 'título')
      : (b.seg || 0) > (a.seg || 0) ? tf(b.seg - (a.seg || 0)) + pl(b.seg - (a.seg || 0), 'segundo puesto', 'segundos puestos') : 'Van casi iguales'),
    s2: () => ['Un título pesa más que todos tus segundos puestos', 'Los eventos chicos también dan podio'],
    nu: () => ['1 podio', 'Tu primer podio te mete en la tabla'],
  },
  // 🔥 DOS VISTAS (Dlx, 16/11/2026: «el ranking de rachas debería ser máxima, no? y quizás actual también»). `rq`: 0, la más larga; 1, la
  // que lleva ahora. Son los dos lugares de `rch` ([ahora, la más larga]), así que la otra es siempre `1 - i`
  rac: {
    t: 'Rachas', c: 'a', q: (c) => (c.e.rq ? '¿Quién viene en racha?' : '¿Quién aguanta más arriba?'), carta: 'temporada',
    L: (c) => { const i = c.e.rq ? 0 : 1; return gente((c.liga.d.tabla || []).filter((f) => rch(f, i) > 0), (a, b) => (rch(b, i) - rch(a, i)) || (rch(b, 1 - i) - rch(a, 1 - i)) || ((b.ev || 0) - (a.ev || 0))); },
    v: (f, c) => num(rch(f, c.e.rq ? 0 : 1)), u: 'Seguidos', d: (f, c) => rch(f, c.e.rq ? 0 : 1) + ' seguidos',
    m: (f, c) => (c.e.rq ? 'Su mejor fue de ' + rch(f, 1) : rch(f, 0) ? 'Ahora lleva ' + rch(f, 0) : 'Ya se le cortó'),
    e: (L, c) => (c.e.rq ? 'Eventos seguidos llegando a semis o más, sin caer todavía. ' + L[0].nn + ' lleva ' + rch(L[0], 0) + '.' : 'Eventos seguidos llegando a semis o más. ' + L[0].nn + ' encadenó ' + rch(L[0], 1) + '.'),
    h: (c) => ['En eventos chicos hay que llegar a la final; en los más grandes alcanza con cuartos', c.e.rq ? 'Caer antes la vuelve a cero' : 'Caer antes la corta y empieza otra'],
    w: (c) => [c.e.rq ? ['La más larga', (f) => celda(rch(f, 1))] : ['Ahora', (f) => celda(rch(f, 0) || 'Cortada')], ['Último evento', (f) => celda((f.ult || [])[0] ? resultado(f.ult[1], true) : 'Sin dato')], ['Eventos', (f) => celda(num(f.ev || 0))]],
    g: (a, b, c) => { const i = c.e.rq ? 0 : 1; return rch(b, i) > rch(a, i) ? tf(rch(b, i) - rch(a, i)) + pl(rch(b, i) - rch(a, i), 'seguido') : 'Van empatados'; },
    s2: (a) => [rch(a, 0) ? 'Ahora llevas ' + rch(a, 0) + '. Tu mejor fue de ' + rch(a, 1) : 'Ahora empiezas de cero. Tu mejor fue de ' + rch(a, 1), 'No hace falta ganar: basta con llegar arriba'],
    nu: () => ['2 eventos', 'Con dos buenos seguidos empieza tu racha'],
    vacio: (c) => (c.e.rq ? 'Ahora nadie lleva una racha.' : ''),
  },
  // ⚡ DOS VISTAS (Dlx, 13/11/2026: «eventos renombrados actividad… se calcula los más activos de eventos, se calcula los más activos en
  // general en la liga global»). `aq`: 0, en general; 1, sólo eventos
  act: {
    t: 'Actividad', c: 'v', q: (c) => (c.e.aq ? '¿Quién va a más eventos?' : '¿Quién compite más?'), carta: 'temporada',
    L: (c) => { const n = c.e.aq ? (f) => f.ev || 0 : actDe; return gente((c.liga.d.tabla || []).filter((f) => n(f) > 0), (a, b) => (n(b) - n(a)) || ((b.ev || 0) - (a.ev || 0)) || ((b.pts || 0) - (a.pts || 0))); },
    v: (f, c) => num(c.e.aq ? f.ev || 0 : actDe(f)), u: (c) => (c.e.aq ? 'Eventos' : 'En total'), d: (f, c) => (c.e.aq ? pl(f.ev || 0, 'evento') : actDe(f) + ' en total'),
    m: (f, c) => (c.e.aq ? num(f.pts || 0) + ' puntos' : pl(f.ev || 0, 'evento') + ' y ' + pl(duDe(f)[1] || 0, 'duelo')),
    e: (L, c) => (c.e.aq ? 'Los eventos de la temporada, en todos los servidores.' : 'Aquí sí gana el que más aparece: eventos, batallas de liga y duelos.'),
    h: (c) => (c.e.aq ? ['Cada evento en el que compites suma uno', 'A igual cantidad, va primero quien tiene más puntos'] : ['Cada evento, cada batalla de liga y cada duelo suman uno']),
    w: (c) => (c.e.aq ? [['Puntos', (f) => celda(num(f.pts || 0))], ['Último evento', (f) => celda((f.ult || [])[0] ? resultado(f.ult[1], true) : 'Sin dato')]]
      : [['Eventos', (f) => celda(num(f.ev || 0))], ['De liga', (f) => celda(num(f.lg || 0))], ['Duelos', (f) => celda(num(duDe(f)[1] || 0))]]),
    g: (a, b, c) => { const n = c.e.aq ? (b.ev || 0) - (a.ev || 0) : actDe(b) - actDe(a); return n > 0 ? tf(n) + n + ' para alcanzarlo' : 'Van empatados'; },
    s2: (a, b, c) => (c.e.aq ? ['Cada evento suma uno, ganes o pierdas', 'Vale igual en cualquier servidor'] : ['Un evento con dos duelos ya suma tres', 'Las ligas de la semana también cuentan']),
    nu: () => ['1 evento', 'Con aparecer una vez ya estás'],
  },
  lig: {
    t: 'Ligas', c: 'a', q: '¿Quién manda en las ligas?', dentro: 1, no: 1, carta: 'temporada',
    hay: (c) => !!(c.TL && c.TL.todas.length),
    L: (c) => (!c.TL ? [] : c.e.lg ? c.TL.una(c.e.lg) : c.TL.todas).map((f) => Object.assign({}, f)),
    v: (f) => num(f.lp != null ? f.lp : f.lw), u: (c) => (c.e.lg ? 'Puntos' : 'Ganadas'),
    d: (f) => (f.lp != null ? pl(f.lp, 'punto') : f.lw + ' de ' + pl(f.lb, 'batalla')),
    m: (f) => (f.lp != null ? 'Ganó ' + f.lw + ' de ' + f.lb : pl(f.lb, 'batalla') + ' en ' + pl(f.lq, 'liga')),
    e: (L, c) => {
      const x = c.e.lg ? c.TL.L(c.e.lg) : null;
      return x ? pl(x.bat || 0, 'batalla') + '. ' + (c.TL.ops[2].includes(x) || !x.ult_t ? 'Ya terminó' : 'La última fue el ' + diaMes(x.ult_t)) + '.' : 'Batallas ganadas, sumando las ' + c.TL.Ls.length + ' ligas de la temporada.';
    },
    h: ['Cada liga tiene su propia tabla y sus puntos', 'Por eso en «Todas» sólo cuentan las batallas ganadas', 'Ganar directo da más que ganar en réplica'],
    w: (c) => [['Batallas', (f) => celda(num(f.lb))], c.e.lg ? ['Ganó', (f) => celda(num(f.lw))] : ['En cuántas ligas', (f) => celda(num(f.lq))], ['Gana', (f) => celda((f.lb ? Math.round((100 * f.lw) / f.lb) : 0) + '%')]],
    g: (a, b) => {
      const una = b.lp != null, x = una ? b.lp - a.lp : b.lw - a.lw;
      return x > 0 ? 'Te ' + (x === 1 ? 'falta ' : 'faltan ') + num(x) + (una ? (x === 1 ? ' punto' : ' puntos') : x === 1 ? ' batalla ganada' : ' batallas ganadas') : 'Van empatados';
    },
    s2: () => ['Anótate en la próxima fecha de tu liga', 'Ganar sin ir a réplica da más puntos'],
    nu: () => ['1 batalla', 'Entras con tu primera batalla de liga'], ir: ['Ver las ligas', 'ligas'],
  },
  asc: {
    t: 'Ascensos', c: 'm', q: '¿Quién está por subir?', dentro: 1, no: 1, l: 1, carta: 'temporada', carga: (c) => !c.ligas,
    hay: (c) => !!(c.liga.d.ligas && c.liga.d.ligas.asc && Object.keys(c.liga.d.ligas.asc).length),
    L: (c) => ((c.A && c.A.filas) || []).map((x, i) => {
      const f = x[4] ? c.liga.persona(x[4]) : null;
      return Object.assign({}, f || {}, { k: x[4] || '', kk: 'asc:' + i, n: f ? f.n : x[0], nn: limpio(f ? f.n : x[0]) || 'Sin nombre', cc: (f && f.cc) || x[1] || '', pa: x[2] || 0, suma: x[3] || 0, p: i + 1 });
    }),
    v: (f) => num(f.pa), u: 'Puntos', d: (f) => num(f.pa) + ' puntos', m: (f) => (f.pos ? f.pos + '.º en la Temporada' : ''),
    e: (L, c) => (c.A && c.A.suben ? 'Los ' + c.A.suben + ' de arriba suben a la liga grande.' : 'Hoy esta tabla no lleva a ninguna liga.'),
    h: (c) => ['Sólo suman los eventos de ' + ((c.liga.svs[c.e.asv] || {}).nombre || siglaDe(c.e.asv)), (c.A && c.A.of ? 'Es su tabla del ' + diaMes(c.A.of) : 'Es su tabla oficial') + ' más lo que vino después', 'Las reglas las pone cada servidor'],
    w: [['En la Liga', (f) => celda(f.pos ? f.pos + '.º' : 'No está')], ['Eventos', (f) => celda(f.ev ? num(f.ev) : 'Sin dato')], ['Rango', (f, c) => <Rango c={c} f={f} />]],
    corte: (c) => (c.A && c.A.suben ? [c.A.suben, 'Hasta aquí suben a ' + c.A.n, c.A.dest ? 'ligas/' + c.A.dest : '', 'los ' + c.A.suben + ' primeros', 'Hoy subirías', 'subir'] : null),
    g: (a, b) => tf(Math.max(1, b.pa - a.pa)) + pl(Math.max(1, b.pa - a.pa), 'punto'),
    s2: (a, b, c) => ['Sólo cuentan los eventos de ' + siglaDe(c.e.asv), 'Llegar más lejos en uno suma más que ir a varios'],
    nu: () => ['1 evento', 'Entras con tu primer evento ahí'],
  },
  caz: {
    t: 'Cazadores', c: 'a', q: '¿Quién caza más?', l: 1, carta: 'temporada',
    hay: (c) => { const mw = c.liga.d.mw; return !!(mw && ((mw.b || []).length || (c.liga.pre && (mw.caz || []).length))); },
    L: (c) => ((c.liga.d.mw && c.liga.d.mw.caz) || []).slice().sort((a, b) => (b.pts || 0) - (a.pts || 0)).map((x, i) => {
      const f = c.liga.T[x.k];
      return Object.assign({}, f || {}, { k: x.k, n: x.n, nn: limpio(x.n), cc: x.cc, sv: x.sv, cz: x.pts || 0, caz: x.caz || 0, czd: x.czd || 0, sob: x.sob || 0, p: i + 1 });
    }),
    v: (f) => num(f.cz), u: 'Cobrado', d: (f) => 'Cobró ' + num(f.cz), m: (f, c) => (f.k && c.liga.T[f.k] ? 'Rango ' + (rgDe(c, f) || 'en camino') : 'En la Liga'),
    e: (L, c) => 'Lo que cobraron por ganarles a los de Se busca. ' + L[0].nn + (c.liga.pre ? ' terminó primero.' : ' va primero.'),
    h: ['Cada buscado tiene un precio', 'Le ganas en un evento y lo cobras', 'También suma a tu Temporada'],
    w: [['Rango', (f, c) => <Rango c={c} f={f} />], ['Eventos', (f) => celda(f.ev ? num(f.ev) : 'Sin dato')], ['En la Liga', (f) => celda(f.pos ? f.pos + '.º' : 'Sin puesto')]],
    g: (a, b) => (b.cz > a.cz ? tf(b.cz - a.cz) + num(b.cz - a.cz) + ' por cobrar' : 'Van empatados'),
    s2: () => ['Mira quién vale más en Se busca', 'Con cazar a uno solo ya los pasas a varios'],
    nu: () => ['1 presa', 'Gánale a un buscado y entras'],
    vacio: () => 'Todavía nadie cazó a un buscado.',
  },
};
// 🌙 CON LA TEMPORADA CERRADA ESTAS TABLAS YA NO SE MUEVEN (lo de después del cierre no suma, `comun/temporada.cuenta()`): hablan en
// pasado y no ofrecen cómo pasar a nadie. El Global, la Actividad y las de Ligas siguen vivas
const CIERRAN = [R.tem, R.com, R.elo, R.cre, R.pai, R.ser, R.due, R.pod, R.rac, R.caz];
const cerro = (r, liga) => !!liga.pre && CIERRAN.includes(r);

const PCAT = [['tem', 'Temporada'], ['com', 'Competitivo'], ['elo', 'ELO'], ['glo', 'Global']];
const SIGLA_CARTA = { temporada: 'PTS', competitivo: 'EFI', servidor: 'cada ícono' };
// ❓ los tres que la gente confunde, en una línea cada uno (ranking_tres.jsx)
const DICE3 = { tem: 'Cuánto hiciste. Cada evento te suma.', com: 'Qué tan lejos llegas cuando compites, no cuántas veces vas.', elo: 'A quién le ganas. Vencer a alguien mejor vale más.' };
const LETRA_CARTA = { temporada: 't', competitivo: 'c', servidor: 's' };

// un grupo de botones de adentro de la pregunta (`botes()` del artifact)
function Botes({ cls, L, v, al, lab }) {
  return (
    <div className={cls} role="group" aria-label={lab}>
      {L.map(([k, t]) => <button key={k} type="button" aria-pressed={k === v} onClick={() => al(k)}>{t}</button>)}
    </div>
  );
}

// la pregunta que contesta el ranking, sus selectores de adentro y cómo se cuenta (`pregunta()` del artifact)
// 🧮 la tabla de un ranking se ordena una vez por cada `c` (los datos y lo elegido): la piden la página, los cuatro de arriba y las copias
// escondidas que miden, y rehacerla en cada letra del buscador se notaba (30/12/2026)
const YA = new WeakMap();
function tablaDe(r, c) {
  let m = YA.get(c);
  if (!m) YA.set(c, m = new Map());
  if (!m.has(r)) m.set(r, r.L(c));
  return m.get(r);
}

function Pregunta({ r, rk, c, cuenta, setCuenta, pon, listas, explica, tres, sube }) {
  const L = reyes(tablaDe(r, c));
  const cargando = r.carga && r.carga(c);
  const expl = !cargando && L.length ? r.e(L, c) : '';
  const como = de(r.h, c) || [];
  const g0 = de(r.g0, c);
  const carta = de(r.carta, c);
  const e = c.e;
  let k = null;
  if (rk === 'pai') {
    k = (
      <div className="kpk">
        <Botes cls="ksg" L={[[0, 'Entre países'], [1, 'Dentro de uno']]} v={e.pm} al={(v) => pon({ pm: v })} lab="Qué comparar" />
        <Botes cls="kch" L={PCAT.filter(([id]) => !R[id].hay || R[id].hay(c))} v={e.pcat} al={(v) => pon({ pcat: v })} lab="Con qué ranking" />
        <label className={'kse ksc' + (e.pm ? '' : ' inv')}><span className="ocu">Qué país</span>
          <select value={e.pais} onChange={(ev) => pon({ pais: ev.target.value })}>{listas.paises.map((cc) => <option key={cc} value={cc}>En {nombrePais(cc)}</option>)}</select></label>
      </div>
    );
  } else if (rk === 'ser' && listas.svs.length) {
    k = (
      <label className="kse ksc"><span className="ocu">Qué servidor</span>
        <select value={e.svr} onChange={(ev) => pon({ svr: ev.target.value })}>{listas.svs.map((s) => <option key={s} value={s}>En {(c.liga.svs[s] || {}).nombre || siglaDe(s)}</option>)}</select></label>
    );
  } else if (rk === 'rac') {
    k = <div className="kpk"><Botes cls="ksg" L={[[0, 'La más larga'], [1, 'Ahora']]} v={e.rq} al={(v) => pon({ rq: v })} lab="Qué racha" /></div>;
  } else if (rk === 'act') {
    k = <div className="kpk"><Botes cls="ksg" L={[[0, 'En general'], [1, 'En eventos']]} v={e.aq} al={(v) => pon({ aq: v })} lab="Qué se cuenta" /></div>;
  } else if (rk === 'lig' && c.TL) {
    k = (
      <label className="kse ksc"><span className="ocu">Qué liga</span>
        <select value={e.lg} onChange={(ev) => pon({ lg: ev.target.value })}>
          <option value="">Todas las ligas</option>
          {['En marcha', 'En pausa', 'Terminadas'].map((t, i) => (c.TL.ops[i].length ? <optgroup key={t} label={t}>{c.TL.ops[i].map((x) => <option key={x.id} value={x.id}>{limpio(x.n) + ' (' + siglaDe(x.sv) + ')'}</option>)}</optgroup> : null))}
        </select></label>
    );
  } else if (rk === 'asc' && listas.ascSvs.length) {
    const A = (c.liga.d.ligas && c.liga.d.ligas.asc) || {};
    const con = listas.ascSvs.filter((s) => (A[s] || [])[1]), sin = listas.ascSvs.filter((s) => !(A[s] || [])[1]);
    const op = (s) => <option key={s} value={s}>{(A[s] || [])[0] || siglaDe(s)}</option>;
    k = (
      <label className="kse ksc"><span className="ocu">A qué liga se sube</span>
        <select value={e.asv} onChange={(ev) => pon({ asv: ev.target.value })}>
          {con.length ? <optgroup label="Suben a una liga">{con.map(op)}</optgroup> : null}
          {sin.length ? <optgroup label="Tabla propia, sin liga">{sin.map(op)}</optgroup> : null}
        </select></label>
    );
  }
  return (
    <div className={'kpr' + (cuenta ? ' ab' : '')}>
      <h1 className="gr">{de(r.q, c)}</h1>
      {k}
      <p hidden={!expl}>{expl}</p>
      <h2 className="kcc">{k ? '' : 'Cómo se cuenta'}</h2>
      <ul className={cuenta ? 've' : undefined}>{como.map((x) => <li key={x}>{x}</li>)}</ul>
      <div className="kpi">
        <button type="button" className="lk kcb" aria-expanded={cuenta} onClick={() => setCuenta(!cuenta)}>{cuenta ? 'Listo' : '¿Cómo se cuenta?'}</button>
        {!g0 && rk !== 'glo' && SIGLA_CARTA[carta] ? <button type="button" className={'lk' + (carta === 'temporada' && k ? ' kq2' : '') + (DICE3[rk] ? ' kq3' : '')} onClick={() => explica(LETRA_CARTA[carta])}>{'¿Qué es ' + SIGLA_CARTA[carta] + '?'}</button> : null}
        {rk === 'com' && sube ? <button type="button" className="lk" onClick={sube}>¿Cómo subo?</button> : null}
        {DICE3[rk] ? <button type="button" className="lk" onClick={tres}>¿Qué mide cada uno?</button> : null}
      </div>
    </div>
  );
}

// 📏 EL ALTO DE ARRIBA SE MIDE CON EL RANKING MÁS LARGO (`mide()` del artifact): cambiar de uno a otro no mueve nada, y el podio
// crece hasta ese alto. Todas las preguntas se dibujan escondidas en la misma casilla y su alto va a `--hp`; con «Tu puesto» se hace
// lo mismo y va a `--he` (29/12/2026: al cambiar de ranking el cuadro crecía o se achicaba y movía lo de abajo)
// las dos copias escondidas se rehacen sólo si cambian los datos o lo elegido, no con cada cosa que se toca en la página
const Medida = memo(({ c, hay, listas, al }) => {
  const ref = useRef(null);
  useAltoDe(ref, al);
  const nada = () => {};
  const V = [];
  CUATRO.concat(MAS).filter((id) => id !== 'pai' && hay(id)).forEach((id) => V.push([id, id, c]));
  // las otras vistas de Rachas y Actividad: tienen que entrar en el mismo alto
  [['rac', 'rq'], ['act', 'aq']].forEach(([id, q]) => { if (hay(id)) V.push([id + 1, id, Object.assign({}, c, { e: Object.assign({}, c.e, { [q]: 1 - c.e[q] }) })]); });
  if (hay('pai')) PCAT.filter(([id]) => hay(id)).forEach(([id]) => [0, 1].forEach((pm) => V.push(['pai' + id + pm, 'pai', Object.assign({}, c, { e: Object.assign({}, c.e, { pm, pcat: id }) })])));
  return (
    <div className="kmd" ref={ref} aria-hidden="true" inert="">
      {V.map(([key, id, cv]) => <Pregunta key={key} r={R[id]} rk={id} c={cv} cuenta={false} setCuenta={nada} pon={nada} listas={listas} explica={nada} />)}
    </div>
  );
}, (a, b) => a.c === b.c && a.al === b.al);

const MedidaPelea = memo(({ c, hay, al, yoEn, ...x }) => {
  const ref = useRef(null);
  useAltoDe(ref, al);
  const ids = CUATRO.concat(MAS).filter((id) => hay(id) && (id !== 'glo' || c.G));
  return (
    <div className="kmd kmp" ref={ref} aria-hidden="true" inert="">
      {ids.map((id) => [false, true].map((v) => <Pelea key={id + v} {...x} yoK={yoEn(de(R[id].g0, c))} c={c} r={R[id]} L={tablaDe(R[id], c)} como0={v} />))}
    </div>
  );
}, (a, b) => a.c === b.c && a.al === b.al && a.mira === b.mira && a.miraEst === b.miraEst && a.sesion === b.sesion);

function Podio({ r, c, L, ir }) {
  const [mal, setMal] = useState([]);   // los logos y las fotos que no cargaron: va su cara
  const top = reyes(L).slice(0, 3);
  const carta = de(r.carta, c);
  return (
    <div className="kpo">
      {[1, 0, 2].map((n) => {
        const f = top[n];
        const cual = f && !f.bd && !f.cr ? cartaDe(f, carta) : '';
        const arm = f && f.cr ? escudoDe(f.cr.logo, f.nn) : null;   // el escudo que armó en la página
        const logo0 = f && f.cr && f.cr.logo && !arm ? srcLogo(f.cr.logo) : '';
        const logo = logo0 && !mal.includes(logo0) ? logo0 : '';
        // los del Global no tienen tarjeta: su foto recortada, y si no hay, la entera con marco, como en el artifact
        const pro = f && !cual ? [f.fr, f.ft].find((u) => u && !mal.includes(u)) || '' : '';
        return (
          <div key={n} className={n ? undefined : 'u'}>
            {!f ? <div className="kvc">Libre</div> : (
              <button type="button" className={f.bd ? 'lo ba' : logo || arm ? 'lo' : cual ? undefined : pro ? (pro === f.fr ? 'pr' : 'lo') : 'lo av'} aria-label={(n + 1) + '.º, ' + f.nn} disabled={!destino(f)} onClick={() => ir(destino(f))}>
                {f.bd ? <img alt="" src={'/banderas/xl/' + f.bd + '.webp'} onError={(ev) => { const g = '/banderas/g/' + f.bd + '.webp'; if (!ev.currentTarget.src.endsWith(g)) ev.currentTarget.src = g; }} />
                  : arm ? <Escudo e={arm} /> : logo ? <img alt="" src={logo} onError={() => setMal(mal.concat(logo))} /> : cual ? <Carta liga={c.liga} k={f.k} carta={cual} chica={n > 0} />
                    : pro ? <img alt="" src={pro} style={pro === f.fr ? undefined : { border: '5px solid #fff', rotate: '2deg' }} onError={() => setMal(mal.concat(pro))} /> : <Quien f={f} />}
              </button>
            )}
            <div className="kpl0">
              <b>{n + 1}</b>
              {f ? <span><b className={f.nn.split(/\s/).some((x) => x.length > 8) ? 'lg' : undefined}>{f.nn}</b>{r.d(f, c)}</span> : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// tu puesto: qué te falta y contra quién (`pelea()` del artifact). Sin sesión, te buscas por tu nombre
function Pelea({ r, c, L, yoK, mira, ponMira, miraEst, sesion, ir, irAMiFila, como0 = false }) {
  const [como, setComo] = useState(como0);
  const [bus, setBus] = useState('');
  useEffect(() => { setComo(como0); }, [r, yoK]); // eslint-disable-line react-hooks/exhaustive-deps
  const g0 = de(r.g0, c);
  const R0 = reyes(L);
  const i = yoK ? R0.findIndex((x) => x.k === yoK) : -1;
  const yo = i >= 0 ? R0[i] : null;
  if (miraEst === 'buscando') return <div className="kpe" />;
  if (!yoK && miraEst === 'entrar') {
    return (
      <div className="kpe">
        <h2>Tu sesión se cerró</h2>
        <p className="cc"><span /><span>Entra de nuevo con tu cuenta para ver tu puesto.</span></p>
        <div className="ac"><Boton tono="m" onClick={() => ir('cuenta')}>Entrar</Boton></div>
      </div>
    );
  }
  if (!yoK && !sesion) {
    const tabla = (c.liga.d.tabla || []).filter((f) => !f.fc && f.pos);
    const t = norm(bus.trim());
    const H = t ? tabla.filter((f) => norm(limpio(f.n)).includes(t)).sort((a, b) => norm(limpio(a.n)).indexOf(t) - norm(limpio(b.n)).indexOf(t)).slice(0, 3) : [];
    // a quién mirar si no se te ocurre nadie: el primero y los dos que más subieron
    const s = tabla.filter((f) => f.pos > 10 && f.mv > 0).sort((a, b) => b.mv - a.mv);
    const su = [tabla[0], s[0], s[1]].filter(Boolean).sort((a, b) => a.pos - b.pos);
    const fi = (f) => <button key={f.k} type="button" onClick={() => ponMira(f.k)}><Quien f={Object.assign({ nn: limpio(f.n) }, f)} t={44} /><span>{limpio(f.n)}</span><b>{f.pos + '.º'}</b></button>;
    return (
      <div className="kpe">
        <h2>¿Ya competiste? Búscate</h2>
        <form onSubmit={(e) => { e.preventDefault(); if (H[0]) ponMira(H[0].k); }}>
          <input value={bus} onChange={(e) => setBus(e.target.value)} placeholder="Tu nombre de rapero" aria-label="Tu nombre de rapero" autoComplete="off" />
        </form>
        <div className="rs">
          {!t ? <p>Si fuiste a un evento, ya tienes puesto. O mira el de ellos:</p> : null}
          {t && !H.length ? <p>No hay nadie con «{bus.trim()}» entre los {num(tabla.length)} primeros.{c.liga.pre ? '' : ' Con tu primer evento entras.'}</p> : null}
          {(t ? (H.length ? H : su.slice(0, 2)) : su).map(fi)}
        </div>
        <div className="ac"><Boton tono="m" onClick={() => ir('cuenta')}>Entrar</Boton></div>
      </div>
    );
  }
  if (!yo && !g0 && cerro(r, c.liga)) {
    return (
      <div className="kpe">
        <h2>Esta tabla ya cerró</h2>
        <p className="cc"><span /><span>Quedó como terminó la Temporada {String(c.liga.temp || '1').replace(/\D/g, '')}. Empieza de cero con {vuelve(c.liga.d.fase)}.</span></p>
        <div className="ac"><Boton tono="m" onClick={() => ir('eventos')}>Ver eventos</Boton></div>
      </div>
    );
  }
  if (!yo) {
    const nu = de(r.nu, c) || ['', ''];
    const va = r.ir || (g0 === 'crew' ? ['Ver crews', 'crews'] : ['Ver eventos', 'eventos']);
    return (
      <div className="kpe">
        <h2>{g0 ? 'Todavía no estás aquí' : 'Aquí todavía no estás'}</h2>
        <p className="nu la"><b>{nu[0] || 'Tu lugar'}</b><span>{nu[0] ? 'y entras' : 'te espera'}</span></p>
        <p className="cc"><span /><span>{nu[1]}</span></p>
        <div className="ac"><Boton tono="m" onClick={() => ir(va[1])}>{va[0]}</Boton></div>
      </div>
    );
  }
  const ya = cerro(r, c.liga);
  const arriba = R0[i - 1];
  const detras = R0[i + 1];
  const tuyo = !mira;
  const corte = r.corte ? r.corte(c) : null;
  const mv = r === R.tem && !ya && yo.mv > 0 ? yo.mv : 0;
  const linea = mv ? (tuyo ? 'Subiste ' : 'Subió ') + mv + ' esta semana' : yo.p === 1 ? 'Nadie arriba' : yo.p <= 3 && r !== R.asc ? 'En el podio'
    : corte && yo.p <= corte[0] ? corte[4] : corte && !ya ? 'A ' + (yo.p - corte[0]) + ' de ' + corte[5] : 'de ' + num(R0.length);
  const persona = (t) => (tuyo ? t : t.replace(/^Te /, 'Le ').replace(/^A tu ritmo/, 'A su ritmo'));
  const falta = arriba ? (ya ? r.g(yo, arriba, c).replace(' faltan ', ' faltaron ').replace(' falta ', ' faltó ').replace(/^Van /, 'Quedaron ') : r.g(yo, arriba, c)) : '';
  return (
    <div className="kpe">
      <h2>{g0 === 'crew' ? 'Tu crew' : g0 === 'pais' ? 'Tu país' : tuyo ? 'Tu puesto' : yo.nn}</h2>
      <p className={'nu' + (yo.p > 99 ? ' la' : '')}><b>{yo.p}</b><span>{linea}</span></p>
      {como && arriba && !ya ? <ul>{r.s2(yo, arriba, c).map((t) => <li key={t}>{persona(t)}</li>)}</ul> : arriba ? (
        <>
          <p className="cc"><Quien f={arriba} t={56} /><span><b>{persona(falta)}</b>{/empatad|iguales/.test(falta) ? '. ' + arriba.nn + (ya ? ' quedó justo arriba' : ' va justo arriba') : ' para pasar a ' + arriba.nn}</span></p>
          {detras && !g0 ? <p className="cc de"><Quien f={detras} t={40} /><span><b>{detras.nn}</b>{ya ? (tuyo ? ' quedó detrás de ti' : ' quedó justo atrás') : tuyo ? ' viene detrás de ti' : ' viene justo atrás'}</span></p> : null}
        </>
      ) : R0.slice(1, 3).map((z, j) => {
        const d = (r.g(z, yo, c) || '').replace(/^(Te|Les?) faltan? /, '');
        return <p className="cc" key={idDe(z)}><Quien f={z} t={56} /><span><b>{z.nn}</b>{(j ? (ya ? ' quedó tercero' : ' va tercero') : ya ? ' quedó justo atrás' : ' viene justo atrás') + (/^[\d.,]+ /.test(d) ? ', a ' + d : '')}</span></p>;
      })}
      <div className="ac">
        {arriba && !ya ? <Boton tono="m" onClick={() => setComo(!como)}>{como ? 'Volver' : g0 ? '¿Cómo subimos?' : tuyo ? '¿Cómo lo paso?' : '¿Cómo lo pasa?'}</Boton> : null}
        {!arriba && !tuyo && destino(yo) ? <Boton tono="m" onClick={() => ir(destino(yo))}>Ver su perfil</Boton> : null}
        {tuyo ? (!arriba ? <Boton tono="m" onClick={irAMiFila}>Ver mi fila</Boton> : <button type="button" className="lk" onClick={irAMiFila}>Ver mi fila</button>)
          : <button type="button" className="lk" onClick={() => ponMira('')}>No soy yo</button>}
        {!tuyo ? <button type="button" className="lk" onClick={() => ir('cuenta')}>Soy yo, entrar</button> : null}
      </div>
    </div>
  );
}

// cara a cara (`cara2()` del artifact): tú contra quien tocaste. Sin ti en la tabla, sus números solos
const EJES = [
  ['OVR', (f) => f.ovr || 0, String], ['Puntos', (f) => f.pts || 0, num], ['Score', (f, c) => (rgDe(c, f) ? f.sc || 0 : 0), (v) => (v ? coma(v) : '–')],
  ['Eventos', (f) => f.ev || 0, String], ['Gana', (f) => wrDe(f), (v) => v + '%'], ['Títulos', (f) => f.oro || 0, String],
  ['Esta semana', (f, c) => semDe(c.sem, f.k), (v) => num(v)],
];
const OPCIONES = [['auto', 'Negro'], ['bandera', 'Tu bandera'], ['servidor', 'Tu servidor'], ['crew', 'Tu crew'], ['mia', 'Tu imagen']];
function CaraACara({ r, rk, c, f, yoK, mira, fondos, ir, explica, compartir, dijo }) {
  const [va, setVa] = useState('');
  const liga = c.liga;
  const g0 = de(r.g0, c);
  const t = !g0 && f.k ? liga.T[f.k] : null;
  const carta = de(r.carta, c);
  const cual = !g0 ? cartaDe(t || f, carta) : '';
  const L = tablaDe(r, c);
  const mia = yoK ? L.find((x) => x.k === yoK) : null;
  const tu = yoK ? (g0 ? mia || null : liga.T[yoK] ? Object.assign({}, liga.T[yoK], mia || {}, { nn: limpio(liga.T[yoK].n) }) : null) : null;
  const yo_ = !!tu && tu.k === f.k;
  const dos = !!tu && !yo_;
  const u = de(r.u, c);
  const base = rk === 'pai' && c.e.pm ? c.e.pcat : rk;
  let E;
  if (g0) E = [[u, (x) => x.pts || 0, (v) => (Number.isInteger(v) ? num(v) : coma(v))], ['Raperos', (x) => x.np || 0, num]].concat(u === 'Puntos' ? [['Por rapero', (x) => (x.np ? Math.round((x.pts || 0) / x.np) : 0), num]] : []);
  else if (base === 'glo') E = [['Puntos', (x) => x.pg || 0, (v) => coma(v)], ['Batallas que cuentan', (x) => x.nb || 0, num]].concat(t ? [EJES[0], EJES[2], EJES[3]] : []);
  else if (t) E = EJES;
  else if (rk === 'lig') E = [['Batallas', (x) => x.lb || 0, num], ['Ganadas', (x) => x.lw || 0, num]];
  else E = [[u, (x) => x.g || x.cz || x.elo || x.pa || 0, num]];
  const val = (g, x) => g(g0 || base === 'glo' ? x : Object.assign({}, liga.T[x.k] || {}, x), c);
  const pais = !g0 && f.cc ? nombrePais(f.cc) : '';
  const crew = t && liga.crewDe ? limpio((liga.crewDe(t) || {}).crew || '') : '';
  const fo = fondos && yoK ? fondos[yoK] : null;
  const elegido = (fo && fo[3] && fo[3].fila) || 'auto';
  const quien = t ? { cc: t.cc, sv: t.sv, cw: liga.crewDe ? liga.crewDe(t) : null } : {};
  const poner = (op) => { setVa(op); ponerFondoLugar(yoK, 'fila', op).then(() => setVa(''), () => { setVa(''); ir('cuenta/fondos'); }); };
  return (
    <aside className="kco" aria-label="Cara a cara" aria-live="polite">
      <div className="hd">
        {cual ? <Carta liga={liga} k={f.k} carta={cual} chica /> : <Quien f={f} />}
        <div>
          <h3>{f.nn}</h3>
          <p>{g0 ? r.v(f, c) + ' puntos' : (f.p ? f.p + '.º' : 'Sin puesto') + ' en ' + r.t}</p>
          {pais ? <p>{pais + (crew ? ', ' + crew : '')}</p> : null}
          {cual && LETRA_CARTA[carta] ? <button type="button" className="lk" onClick={() => explica(LETRA_CARTA[carta])}>{carta === 'servidor' ? '¿Qué es cada ícono?' : '¿Qué significan las siglas?'}</button> : null}
        </div>
      </div>
      {yo_ && !g0 && !mira && fondos ? (
        <div className="kfo">
          <h4>El fondo de tu fila</h4>
          <div className="kfg" role="group" aria-label="El fondo de tu fila">
            {OPCIONES.filter(([op]) => op === 'auto' || (op === 'mia' ? !!(fo && fo[0]) : !!fondoOpcion(fo, op, quien))).map(([op, n]) => (
              <button key={op} type="button" aria-pressed={elegido === op} disabled={!!va} onClick={() => poner(op)}>
                <i style={{ backgroundImage: op === 'auto' ? undefined : fondoOpcion(fo, op, quien) || undefined }} /><span>{n}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}
      <dl className={dos ? undefined : 'solo'}>
        {dos ? <div className="hh"><dd>{mira ? tu.nn.slice(0, 9) : g0 === 'crew' ? 'La tuya' : g0 ? 'El tuyo' : 'Tú'}</dd><dt /><dd>{f.nn.length > 9 ? f.nn.slice(0, 8) + '.' : f.nn}</dd></div> : null}
        {E.map(([n, g, tx]) => {
          const a = val(g, f), m = dos ? val(g, tu) : 0;
          const lar = a > 99999 || m > 99999 ? ' lg' : '';
          return dos ? <div key={n}><dd className={(m >= a ? 'g' : '') + lar}>{tx(m)}</dd><dt>{n}</dt><dd className={(a >= m ? 'g' : '') + lar}>{tx(a)}</dd></div>
            : <div key={n}><dt>{n}</dt><dd className={lar.trim() || undefined}>{tx(a)}</dd></div>;
        })}
      </dl>
      {f.fc ? <p className="fr">Compite, pero todavía no tiene cuenta. Por eso no ocupa puesto.</p> : null}
      <div className="ac">
        {yo_ ? <Boton tono="m" onClick={compartir}>{dijo || 'Compartir'}</Boton> : destino(f) ? <Boton tono="m" onClick={() => ir(destino(f))}>{g0 ? 'Ver su gente' : 'Ver su perfil'}</Boton> : null}
        {!yo_ && !g0 && !mira && yoK && base !== 'glo' && t ? <button type="button" className="lk" onClick={() => ir('rival')}>Invitar a rapear</button> : null}
      </div>
    </aside>
  );
}

function Fila({ r, rk, c, f, i, w, mia, tuya, sel, alTocar, fondo, eleg, children }) {
  const g0 = de(r.g0, c);
  const chico = r.chico ? r.chico(f, c) : '';
  // un toque la elige, como siempre; el enlace a su perfil es para Google y para abrirlo en otra pestaña (enlace.jsx)
  const va = destino(f), Q = va ? Enlace : 'button';
  const sv = f.cr ? '' : svDicho(eleg, f.k, f.sv);          // el que eligió, no donde más compite (Dlx, 12/10/2026)
  const quien = !f.p ? 'Todavía sin puesto' : g0 ? '' : [sv ? siglaDe(sv) : '', f.crew && c.liga.crewDe ? limpio((c.liga.crewDe(f) || {}).crew || '') : ''].filter(Boolean).join(', ');
  return (
    <li className={mia ? 'mia' : undefined} style={{ '--i': Math.min(i, 9) }} data-k={idDe(f)}>
      <Q {...(va ? { a: va, role: 'button' } : { type: 'button' })} className={'kfl' + (fondo ? ' cf' : '')} aria-pressed={sel} onClick={alTocar}>
        <b className={f.p && f.p < 4 && !mia ? 'p' + f.p : undefined}>{f.p || '–'}</b>
        <Quien f={f} />
        <span className="no2">
          <span>
            {tuya ? 'Tú, ' + f.nn : f.nn}
            {f.cc && !f.bd ? <Bandera cc={f.cc} /> : null}
            {rk === 'tem' && f.mv ? <i className={'sub ' + (f.mv > 0 ? 's' : 'b')} style={{ fontStyle: 'normal' }} aria-label={f.mv > 0 ? 'subió' : 'bajó'}>{Math.abs(f.mv)}</i> : null}
          </span>
          {quien ? <small className="es">{quien}</small> : null}
          <small className="mo">{f.p || g0 ? r.m(f, c) : 'Todavía sin puesto'}</small>
          {tuya && !fondo ? <small className="pf">Toca y ponle tu fondo</small> : null}
        </span>
        {w.map(([n, v], j) => <span key={n} className={'co x' + (j + 1)}>{v(f, c)}</span>)}
        <span className={'va' + (de(r.l, c) ? ' l' : '')}>{r.v(f, c)}{chico ? <small>{chico}</small> : null}</span>
        {fondo ? <i className={'fo' + (/gradient/.test(fondo) ? ' cw' : '')} style={{ backgroundImage: fondo }} aria-hidden="true" /> : null}
      </Q>
      {children}
    </li>
  );
}

const hace = (ms) => {
  const m = Math.round(ms / 60000);
  return m < 1 ? 'hace un momento' : m === 1 ? 'hace 1 minuto' : m < 60 ? 'hace ' + m + ' minutos' : m < 120 ? 'hace 1 hora' : 'hace ' + Math.round(m / 60) + ' horas';
};

const ALTOS = {};     // lo que midieron las copias la última vez, por ancho de pantalla

export default function Ranking({ liga, ruta, ir }) {
  usarCss('n-ranking', css);
  const partes = (ruta && ruta.partes) || [];
  const pag = (ruta && ruta.pagina) || 'ranking';
  const sub = pag === 'duelos' ? 'duelos' : String(partes[0] || 'temporada').toLowerCase();
  const pedido = DE_RUTA[sub] || 'tem';
  // `#/ranking/ligas` lleva a Ligas, como hoy
  useEffect(() => { if (sub === 'ligas') ir('ligas'); }, [sub]); // eslint-disable-line react-hooks/exhaustive-deps

  const dc = useMemo(() => quienMira(), []);
  const [miraF, miraEst] = useMira(liga, dc);
  const [mira, ponMira] = useState('');   // sin sesión: a quién elegiste mirar (no es entrar)
  const yoF = liga.yo || miraF || (mira ? liga.T[mira] : null) || null;
  const sesion = !!(liga.yo || (dc && dc.id));
  const mirando = !liga.yo && !miraF && mira ? mira : '';

  const svs = useMemo(() => {
    const n = {};
    (liga.d.tabla || []).forEach((f) => { if (f.osv && f.sv && !f.fc) n[f.sv] = (n[f.sv] || 0) + 1; });
    return Object.keys(n).sort((a, b) => siglaDe(a).localeCompare(siglaDe(b), 'es'));
  }, [liga]);
  const ascSvs = useMemo(() => Object.keys((liga.d.ligas && liga.d.ligas.asc) || {}), [liga]);
  const paises = useMemo(() => Array.from(new Set((liga.d.tabla || []).map((f) => f.cc).filter(Boolean))).sort((a, b) => nombrePais(a).localeCompare(nombrePais(b), 'es')), [liga]);
  const [e, setE] = useState(() => ({ pm: 0, pais: '', svr: '', asv: '', lg: '', pcat: 'tem', rq: 0, aq: 0 }));
  const TL = useMemo(() => tablasDeLigas(liga), [liga]);
  const est = {
    lg: TL.L(e.lg) ? e.lg : '', pm: e.pm, pcat: e.pcat, rq: e.rq, aq: e.aq,
    pais: e.pais || (yoF && yoF.cc) || paises[0] || '',
    svr: svs.includes(e.svr) ? e.svr : (yoF && svs.includes(yoF.sv) ? yoF.sv : svs[0] || ''),
    asv: ascSvs.includes(e.asv) ? e.asv : ascSvs[0] || '',
  };
  const enGlo = pedido === 'glo' || (pedido === 'pai' && est.pcat === 'glo');

  const sem = useSemanas(true);
  const duelos = useDuelos(pedido === 'due', liga.d.sello);
  const [G, Gmal] = useGlobal(enGlo);
  const ligas = useLigas(pedido === 'asc' || pedido === 'lig', liga.d.sello);
  const fondos = useFondos();
  const eleg = useElegidos();
  const C = useCompetencias();
  const perf = usePerfiles();
  const angosto = useAngosto('(max-width: 900px)');

  const lunLig = useMemo(() => (pedido === 'lig' && ligas ? loDeLigas(liga, TL, ligas.ligas || {}) : null), [liga, TL, ligas, pedido]);

  const c = useMemo(() => {
    const dest = ((liga.d.ligas && liga.d.ligas.asc && liga.d.ligas.asc[est.asv]) || [])[1];
    const A = !ligas ? null : dest ? ((ligas.ligas || {})[dest] || {}).asc || null : (ligas.ascsv || {})[est.asv] || null;
    const fase = liga.d.fase || null;
    return { liga, sem, duelos: duelos || (liga.d.duelos || null), G, Gmal, ligas, A, TL, lunLig, e: est, pide: req(liga, 'competitivo') || 10,
      fin: fase && fase.termina && !liga.pre ? diaMes(fase.termina) : '',
      tiers: (liga.d.crews_tiers && liga.d.crews_tiers.nombres) || [] };
  }, [liga, sem, duelos, G, Gmal, ligas, TL, lunLig, est.pm, est.pcat, est.pais, est.svr, est.asv, est.lg, est.rq, est.aq]); // eslint-disable-line react-hooks/exhaustive-deps

  const hay = (id) => !R[id].hay || R[id].hay(c);
  const rk = hay(pedido) ? pedido : 'tem';
  const r = R[rk];
  const L = tablaDe(r, c);
  const tono = TONO[r.c];
  const g0 = de(r.g0, c);
  // quién eres en cada ranking: tú, tu crew o tu país
  const yoEn = (g) => (g === 'crew' ? ((liga.crewDe && yoF && liga.crewDe(yoF)) || {}).clave || '' : g === 'pais' ? (yoF && yoF.cc) || '' : (yoF && yoF.k) || '');
  const yoK = yoEn(g0);

  // los cuatro de arriba: quién va primero en cada uno (el Global llega un poco después)
  const primeros = useMemo(() => {
    const o = {};
    CUATRO.forEach((id) => { if ((id !== 'glo' || c.G) && (!R[id].hay || R[id].hay(c))) o[id] = reyes(tablaDe(R[id], c))[0] || null; });
    return o;
  }, [c]);

  // la tabla: buscar, filtrar, cuántas se ven y a quién tocaste
  // (si se vuelve de un perfil, siguen como estaban: altura.js)
  const [bus, setBus] = useAlVolver('rk-bus', '');
  const [fsv, setFsv] = useAlVolver('rk-sv', '');
  const [fcc, setFcc] = useAlVolver('rk-cc', '');
  const [ftq, setFtq] = useAlVolver('rk-tq', '');
  const [tope, setTope] = useAlVolver('rk-tope', 20);
  const recien = useRef(true);
  const [sel, setSel] = useState('');
  const [cuenta, setCuenta] = useState(false);
  const [luz, setLuz] = useState(false);
  const [tj, setTj] = useState('t');
  const [dijo, setDijo] = useState('');
  const [flechas, setFlechas] = useState([false, false]);
  const lista = useRef(null);
  const grilla = useRef(null);
  const ponGrilla = useCallback((el) => { grilla.current = el; if (el) ['hp', 'he'].forEach((x) => { const h = ALTOS[window.innerWidth + x]; if (h) el.style.setProperty('--' + x, h + 'px'); }); }, []);
  // las copias que miden y las filas que no se ven, un instante después: la página aparece antes. Las medidas de la última vez, si las hay,
  // ya están puestas desde el primer dibujo
  const luego = useLuego();
  const abajo = useRef(null);
  const mas = useRef(null);
  useEffect(() => { if (recien.current) { recien.current = false; return; } setBus(''); setFsv(''); setFcc(''); setFtq(''); setTope(20); setSel(''); setCuenta(false); }, [rk, est.pm, est.pcat, est.pais, est.svr, est.asv, est.lg, est.rq, est.aq]);
  const suelta = !!(g0 || r.no);          // los que se dividen por dentro no llevan filtros
  const t = norm(bus.trim());
  const sigo = useMemo(() => new Set(liga.sigue || []), [liga]);
  const vis = L.filter((f) => (!t || norm(f.nn).includes(t)) && (suelta || ((!fsv || rk === 'ser' || f.sv === fsv) && (!fcc || f.cc === fcc)
    && (!ftq || (ftq === 's' ? sigo.has(f.k) || f.k === yoK : (f.pts || 0) > 0 && semDe(sem, f.k) >= (f.pts || 0))))));
  const filt = !!(t || (!suelta && (fcc || (fsv && rk !== 'ser') || ftq)));
  const ver = vis.slice(0, luego ? tope : angosto ? 6 : 12);
  const corte = !filt && r.corte ? r.corte(c) : null;
  const w = de(r.w, c);
  const u = de(r.u, c);
  const svsTabla = useMemo(() => Array.from(new Set((liga.d.tabla || []).map((f) => f.sv).filter(Boolean))).sort((a, b) => siglaDe(a).localeCompare(siglaDe(b), 'es')), [liga]);
  const ccTabla = paises;
  const iYo = yoK && !filt ? vis.findIndex((f) => f.k === yoK) : -1;
  // tu fila, aunque quede más abajo de lo que se ve: con la de arriba y la de abajo
  // si quedan tres o menos en el medio, salen: un aviso de «1 en el medio» ocupa más que esa fila
  const desde = luego && iYo >= tope ? (iYo - 1 - tope <= 3 ? tope : iYo - 1) : -1;
  const cola = desde >= 0 ? vis.slice(desde, iYo + 2) : [];
  const selF = sel ? L.find((f) => idDe(f) === sel) || null : null;
  const deLado = selF || (!angosto ? reyes(L).find((x) => x.k !== yoK) || null : null);

  const kf = () => { const m = mas.current; if (m) setFlechas([m.scrollLeft >= 8, m.scrollLeft + m.clientWidth <= m.scrollWidth - 8]); };
  useEffect(() => { kf(); window.addEventListener('resize', kf); return () => window.removeEventListener('resize', kf); }, []);
  const alMedir = useMemo(() => (h) => { ALTOS[window.innerWidth + 'hp'] = h; if (grilla.current) grilla.current.style.setProperty('--hp', h + 'px'); }, []);
  const alMedirE = useMemo(() => (h) => { ALTOS[window.innerWidth + 'he'] = h; if (grilla.current) grilla.current.style.setProperty('--he', h + 'px'); }, []);

  const irAMiFila = () => {
    setBus(''); setFsv(''); setFcc(''); setFtq('');
    const i = L.findIndex((f) => f.k === yoK);
    if (i < 0) return;
    if (i >= tope) setTope(Math.ceil((i + 3) / 20) * 20);
    if (!angosto && !g0) setSel(idDe(L[i]));
    setLuz(true);
    setTimeout(() => {
      const li = lista.current && lista.current.querySelector('.mia');
      if (li && li.scrollIntoView) li.scrollIntoView({ block: 'center', behavior: quieto() ? 'auto' : 'smooth' });
    }, 60);
    setTimeout(() => setLuz(false), 2000);
  };
  const pon = (x) => setE(Object.assign({}, e, x));
  const tocar = (f) => setSel(angosto && sel === idDe(f) ? '' : idDe(f));
  const [tres, setTres] = useState(false), [sube, setSube] = useState(false);
  const explica = (letra) => {
    setTj(letra);
    const va = (n) => { if (abajo.current && abajo.current.scrollIntoView) abajo.current.scrollIntoView({ block: 'start', behavior: quieto() ? 'auto' : 'smooth' }); else if (n) setTimeout(() => va(n - 1), 80); };
    setTimeout(() => va(12), 30);   // esa sección entra después que la tabla (`PorPartes`): si todavía no está, se la espera
  };
  const fondoDe = (f) => {
    if (g0 || rk === 'glo' || !f.k || !fondos) return '';
    return fondoPropio(fondos[f.k], 'fila', { cc: f.cc, sv: f.sv, cw: liga.crewDe ? liga.crewDe(f) : null }) || '';
  };
  const compartir = async () => {
    const url = enlace('#/ranking/' + RUTA[rk]);
    const tactil = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    if (navigator.share && tactil) {
      try { await navigator.share({ title: 'Under Legends', text: 'El Ranking de ' + r.t, url }); return; } catch (x) { if (x && x.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(url); setDijo('Enlace copiado'); } catch (x) { setDijo(url); }
    setTimeout(() => setDijo(''), 2600);
  };

  if (sub === 'ligas') return null;

  const cargando = r.carga && r.carga(c);
  const R0 = reyes(L);
  const listas = { paises, svs, ascSvs };
  const divs = rk === 'elo' ? L.reduce((o, f) => { o[f.dv] = (o[f.dv] || 0) + 1; return o; }, {}) : null;
  const sello = liga.d.sello ? liga.ahora - new Date(liga.d.sello) : NaN;
  const fila = (f, i) => {
    const k = idDe(f);
    const mia = !!yoK && f.k === yoK;
    const abierta = (selF ? sel : deLado && !angosto ? idDe(deLado) : '') === k;
    const ant = i > 0 ? ver[i - 1] : null;
    return [
      divs && !filt && i < tope && (!ant || ant.dv !== f.dv) ? (
        <li key={'dv' + f.dv} className="cor2" style={{ background: (liga.d.div.c || [])[f.dv] }}>{(liga.d.div.n || [])[f.dv] || ''}<span>{pl(divs[f.dv], 'rapero')}</span></li>
      ) : null,
      <Fila key={k} r={r} rk={rk} c={c} f={f} i={i} w={w} mia={mia} tuya={mia && !g0 && !mirando} sel={abierta} alTocar={() => tocar(f)} fondo={fondoDe(f)} eleg={eleg}>
        {abierta && angosto && selF ? <CaraACara r={r} rk={rk} c={c} f={selF} yoK={yoK} mira={mirando} fondos={fondos} ir={ir} explica={explica} compartir={compartir} dijo={dijo} /> : null}
      </Fila>,
      corte && f.p === corte[0] ? <li key="corte" className="cor2">{corte[1]}<span>{corte[3]}</span></li> : null,
    ];
  };

  return (
    <main id="rk" className="rk-pag">
      <section className="kes" style={{ '--k': tono[0], '--kt': tono[1] }}>
        {escena(liga, 'escena') ? <img className="kfd" src={escena(liga, 'escena')} alt="" onError={(ev) => { ev.currentTarget.hidden = true; }} /> : null}
        <div className="an">
          <div className="kel" role="group" aria-label="Los cuatro rankings principales">
            {CUATRO.filter(hay).map((id) => {
              const x = R[id], p = primeros[id];
              return (
                <Enlace key={id} role="button" a={'ranking/' + RUTA[id]} aria-pressed={id === rk} style={{ '--k': TONO[x.c][0], '--kt': TONO[x.c][1] }}>
                  <b className="gr">{x.t}</b>
                  <small>{p ? (cerro(x, liga) ? 'Terminó primero ' : 'Va primero ') + p.nn : x.s}</small>
                  <i>{p ? <Quien f={p} t={56} /> : null}</i>
                </Enlace>
              );
            })}
          </div>
          <div className="kmw">
            <button type="button" className="kfa" aria-label="Rankings de antes" tabIndex={-1} hidden={!flechas[0]} onClick={() => mas.current && mas.current.scrollBy({ left: -mas.current.clientWidth * 0.7, behavior: quieto() ? 'auto' : 'smooth' })}><i /></button>
            <div className="kma" role="group" aria-label="Más rankings" ref={mas} onScroll={kf}>
              {MAS.filter(hay).map((id) => <Enlace key={id} role="button" a={'ranking/' + RUTA[id]} aria-pressed={id === rk}>{R[id].t}</Enlace>)}
            </div>
            <button type="button" className="kfa si" aria-label="Más rankings" tabIndex={-1} hidden={!flechas[1]} onClick={() => mas.current && mas.current.scrollBy({ left: mas.current.clientWidth * 0.7, behavior: quieto() ? 'auto' : 'smooth' })}><i /></button>
          </div>
          <div className="kgr" ref={ponGrilla}>
            {luego ? <Medida c={c} hay={hay} listas={listas} al={alMedir} /> : null}
            {luego && !cargando && miraEst !== 'buscando' ? <MedidaPelea c={c} hay={hay} al={alMedirE} yoEn={yoEn} mira={mirando} ponMira={ponMira} miraEst={miraEst} sesion={sesion} ir={ir} irAMiFila={irAMiFila} /> : null}
            <Pregunta r={r} rk={rk} c={c} cuenta={cuenta} setCuenta={setCuenta} pon={pon} listas={listas} explica={explica} tres={() => setTres(true)} sube={((liga.d.guia || {}).score || []).some((x) => x[4]) ? () => setSube(true) : null} />
            {R0.length ? <Podio key={rk + est.pm + est.pcat + est.pais + est.svr + est.asv + est.lg + est.rq + est.aq} r={r} c={c} L={L} ir={ir} />
              : <div className="kpo kpo0"><p>{cargando ? 'Cargando…' : (r.vacio && r.vacio(c)) || 'Todavía no hay nadie en este ranking.'}</p></div>}
            {!cargando ? <Pelea r={r} c={c} L={L} yoK={yoK} mira={mirando} ponMira={ponMira} miraEst={miraEst} sesion={sesion} ir={ir} irAMiFila={irAMiFila} /> : <div className="kpe" />}
          </div>
        </div>
      </section>

      <Semana key={'s' + rk} r={r} rk={rk} c={c} L={L} ir={ir} C={C} perf={perf} />

      <section className={'kta' + (de(r.l, c) || r.chico ? ' lar' : '')} style={{ '--k': tono[0], '--kt': tono[1] }}>
        <div className="an">
          <div className="fil2"><h2>La tabla</h2>
            <p className="kac">{Number.isFinite(sello) && sello >= 0 ? <span>{'Actualizada ' + hace(sello)}</span> : null}<button type="button" className="lk" onClick={compartir}><span role="status">{dijo || 'Compartir'}</span></button></p></div>
          <div className={'ft-ch' + (suelta ? ' no' : '')} role="group" aria-label="A quién ver">
            {[['', 'Todos']].concat(sesion || mirando ? [['s', 'A quién sigues']] : [], [['n', 'Nuevos']]).map(([k, n]) => (
              <button key={k} type="button" aria-pressed={ftq === k} onClick={() => { setFtq(k); setTope(20); }}>{n}</button>
            ))}
          </div>
          <div className={'kfi' + (suelta ? ' no' : '')}>
            <label className="kbu"><span className="ocu">Buscar en la tabla</span><input value={bus} onChange={(ev) => { setBus(ev.target.value); setTope(20); }} placeholder={g0 === 'crew' ? 'Busca una crew' : g0 ? 'Busca un país' : 'Busca un nombre'} autoComplete="off" /></label>
            <label className="kse"><span className="ocu">Servidor</span>
              <select value={rk === 'ser' ? est.svr : fsv} onChange={(ev) => { if (rk === 'ser') pon({ svr: ev.target.value || est.svr }); else setFsv(ev.target.value); setTope(20); }}>
                <option value="" disabled={rk === 'ser'}>Servidor</option>{(rk === 'ser' ? svs : svsTabla).map((s) => <option key={s} value={s}>{siglaDe(s)}</option>)}</select></label>
            <label className="kse"><span className="ocu">País</span>
              <select value={fcc} onChange={(ev) => { setFcc(ev.target.value); setTope(20); }}><option value="">País</option>{ccTabla.map((cc) => <option key={cc} value={cc}>{nombrePais(cc)}</option>)}</select></label>
            <button type="button" className="kmi" disabled={!(yoK && L.some((f) => f.k === yoK))} onClick={irAMiFila}>{g0 === 'crew' ? 'Ir a mi crew' : g0 ? 'Ir a mi país' : mirando ? 'Ir a su puesto' : 'Ir a mi puesto'}</button>
          </div>
          <div className="kdo">
            <div>
              <div className="kca" aria-hidden="true"><span>#</span><span>{g0 === 'crew' ? 'Crew' : g0 ? 'País' : 'Rapero'}</span>{w.map(([n], j) => <span key={n} className={'x' + (j + 1)}>{n}</span>)}<span>{u}</span></div>
              <ol className={'kli' + (luz ? ' luz' : '')} ref={lista}>
                {ver.map(fila)}
                {desde > tope ? <li key="mas-abajo" className="cor2 osc">{'Más abajo, ' + (g0 || !mirando ? 'tú' : (liga.T[yoK] ? limpio(liga.T[yoK].n) : ''))}<span>{(desde - tope) + ' en el medio'}</span></li> : null}
                {cola.map((f, j) => fila(f, tope + j))}
              </ol>
              <p className="kno" role="status">
                {!vis.length ? (cargando ? 'Cargando…' : !L.length ? (r.vacio && r.vacio(c)) || 'Todavía no hay nadie en este ranking.'
                  : t ? 'Nadie con «' + bus.trim() + '» en esta tabla.' : ftq === 'n' ? 'Esta semana no entró nadie nuevo a esta tabla. El próximo sale aquí.'
                    : ftq === 's' ? 'De la gente que sigues, nadie está en esta tabla todavía.'
                      : 'Nadie' + (fcc ? ' de ' + nombrePais(fcc) : '') + (fsv ? ' de ' + siglaDe(fsv) : '') + ' en esta tabla todavía.') : null}
                {!vis.length && L.length ? <button type="button" className="lk" onClick={() => { setBus(''); setFsv(''); setFcc(''); setFtq(''); }}>Ver a todos</button> : null}
              </p>
              <button type="button" className="bt k kvm" hidden={vis.length <= tope} onClick={() => setTope(tope + 20)}>Ver más raperos</button>
            </div>
            {!angosto && deLado ? <CaraACara r={r} rk={rk} c={c} f={deLado} yoK={yoK} mira={mirando} fondos={fondos} ir={ir} explica={explica} compartir={compartir} dijo={dijo} /> : !angosto ? <aside className="kco" aria-label="Cara a cara" /> : null}
          </div>
        </div>
      </section>

      {sube ? <Sube S={liga.d.guia.score} conf={liga.d.guia.conf} dm={yoK && perf && perf.p && perf.p[yoK] && (perf.p[yoK].dm || []).some((x) => x) ? perf.p[yoK].dm : null} alCerrar={() => setSube(false)} /> : null}
      {tres ? <Tres yoK={yoK} alCerrar={() => setTres(false)} filas={['tem', 'com', 'elo'].filter(hay).map((id) => ({ id, t: R[id].t, a: 'ranking/' + RUTA[id], dice: DICE3[id], tono: TONO[R[id].c], L: reyes(tablaDe(R[id], c)) }))} /> : null}

      <PorPartes primero={0}>
        <QueDice c={c} yo={yoF && liga.T[yoF.k] ? liga.T[yoF.k] : null} tj={tj} setTj={setTj} perf={perf} ir={ir} alRef={abajo} />
      </PorPartes>
    </main>
  );
}
