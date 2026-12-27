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
import { ver } from '../../visto.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import { usarCss } from '../../css.js';
import css from './ranking.css?inline';
import { Boton, Cara, Vacio, Bandera, Escudo, Tarjeta, escena } from '../piezas.jsx';
import { PAIS, limpio, norm, num, quienMira, resultado, siglaDe, srcLogo } from '../../liga.js';
import { useMira } from '../../porque.jsx';
import { fondoPropio, useFondos } from '../../fondos.js';
import { conCrewsVivas } from '../../crews.js';
import { pedirLigas } from '../../ligas_datos.js';
import { bajarGlobal, globalListo } from '../../global_datos.js';
import { vigilar } from '../../ancha.js';
import { Misiones } from '../../misiones.jsx';

// 🖼️ Lo que la maqueta usa y hoy no está publicado: el escenario de arriba, la pared de la tabla, el papel de los escalones
// y el borde rasgado. Sus rutas están en la lista de escenas de ../piezas.jsx (en el R2 público) y se piden con `escena()`:
// mientras no estén subidas, el <img> no se dibuja y los fondos quedan en su color plano.
const ESCENAS = ['escena', 'muro', 'papel2', 'rasgado'];
const fondoCss = (liga, k) => { const u = ESCENAS.indexOf(k) >= 0 ? escena(liga, k) : ''; return u ? "url('" + u + "')" : 'none'; };

// ── lo copiado de web/src/ranking.jsx (no está exportado) ──────────────────────────────────────────────────────────────
const pct = (x) => parseFloat(String(x == null ? '' : x).replace(',', '.')) || 0;
const coma = (x, d = 1) => Number(x || 0).toFixed(d).replace('.', ',');
const evcDe = (f) => (f && typeof f.evc === 'number' ? f.evc : (f && f.ev) || 0);
const medallero = (a, b) => (b.oro || 0) - (a.oro || 0) || (b.seg || 0) - (a.seg || 0) || (b.ter || 0) - (a.ter || 0) || (b.pts || 0) - (a.pts || 0);
const wrDe = (f) => Math.round(pct(f.wr) || 0);
const duDe = (f) => (f && Array.isArray(f.du) ? f.du : [0, 0]);
const actDe = (f) => (f.ev || 0) + (f.lg || 0) + (duDe(f)[1] || 0);
const rch = (f, i) => (f.rch || [0, 0])[i] || 0;
const ordenOsv = (a, b) => (b.osv || 0) - (a.osv || 0) || (a.o || a.pos || 999) - (b.o || b.pos || 999);
function req(L, id) {
  const q = (L.d.requisitos || []).find((x) => x.id === id);
  const m = q && /(\d+)/.exec((q.pide || [])[0] || '');
  return m ? Number(m[1]) : 0;
}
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
// 🌍 el Ranking Global: `/global.json` pesa medio mega y se baja sólo al abrir ese ranking
function useGlobal(activo) {
  const [g, setG] = useState(globalListo());
  const [mal, setMal] = useState(false);
  useEffect(() => {
    if (!activo || g) return undefined;
    let vivo = true;
    bajarGlobal().then((d) => { if (vivo) setG(d); }, () => { if (vivo) setMal(true); });
    return () => { vivo = false; };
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

const pl = (n, uno, varios) => num(n) + ' ' + (Number(n) === 1 ? uno : varios || uno + 's');
const mil = (n) => (n < 1000 ? num(n) : num(Math.round(n / 1000)) + ' mil');
const nombrePais = (cc) => PAIS[cc] || String(cc || '').toUpperCase();
const semDe = (sem, k) => { const g = sem && sem.g && sem.g[k]; return g && g.length ? g[g.length - 1] || 0 : 0; };
// el rango sólo se enseña a quien llegó a los eventos que pide el Competitivo
const rgDe = (c, f) => (f && f.rg && evcDe(f) >= c.pide ? f.rg : '');

// el color de cada ranking: [fondo, letra]. Son los de la marca (variables de kit/base.css), no datos
const TONO = { v: ['var(--v)', '#04110e'], m: ['var(--m)', '#fff'], a: ['var(--a)', '#111'], b: ['var(--b)', '#111'] };
const CUATRO = ['tem', 'com', 'elo', 'glo'];
const MAS = ['cre', 'pai', 'ser', 'due', 'pod', 'rac', 'act', 'asc', 'caz'];
// la dirección de cada uno es la de hoy (`#/ranking/<sub>`): son las que circulan
const RUTA = { tem: 'temporada', com: 'competitivo', elo: 'divisiones', glo: 'global', cre: 'crews', pai: 'paises', ser: 'servidores',
  due: 'duelos', pod: 'podios', rac: 'rachas', act: 'eventos', asc: 'ascensos', caz: 'mw' };
const DE_RUTA = { temporada: 'tem', competitivo: 'com', divisiones: 'elo', elo: 'elo', global: 'glo', crews: 'cre', paises: 'pai',
  servidores: 'ser', duelos: 'due', podios: 'pod', rachas: 'rac', eventos: 'act', actividad: 'act', ascensos: 'asc', mw: 'caz' };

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
  if (!rg) return <span className="rk-nada">Le falta</span>;
  return <span className="rk-rgo" style={{ background: c.liga.colorRg(rg) }}>{rg}</span>;
}
function Barras({ g }) {
  const xs = (g || []).slice(-6);
  if (!xs.length) return celda('0');
  const m = Math.max(1, ...xs);
  const u = xs[xs.length - 1] || 0;
  return (
    <span>
      <span className="rk-bar" aria-hidden="true">{xs.map((v, i) => <i key={i} style={{ height: Math.max(8, Math.round((100 * v) / m)) + '%' }} />)}</span>
      <small>{u ? '+' + num(u) : '0'}</small>
    </span>
  );
}

// 🔑 CADA RANKING CONTESTA UNA PREGUNTA. `L(c)`: sus filas en orden, cada una con `k`, `nn` (el nombre limpio) y `p` (su
// número, 0 sin puesto). `v`: el número grande; `u`: cómo se llama; `d`: la línea del podio; `m`: la del celular;
// `w`: las tres columnas del medio; `g(a, b)`: qué le falta a `a` para pasar a `b`; `s2`: cómo subir; `nu`: cómo se entra
const R = {
  tem: {
    t: 'Temporada', s: 'Quién hizo más', c: 'v', q: '¿Quién hizo más en la temporada?', carta: 'temporada',
    L: (c) => { const L = gente(c.liga.d.tabla || []); L.forEach((f) => { f.p = f.fc ? 0 : f.pos || 0; }); return L; },
    v: (f) => num(f.ovr || 0), u: 'OVR', chico: (f) => mil(f.pts || 0) + ' puntos',
    d: (f, c) => (c.sem ? (semDe(c.sem, f.k) ? '+' + num(semDe(c.sem, f.k)) : '0') + ' esta semana' : mil(f.pts || 0) + ' puntos'),
    m: (f) => pl(f.ev || 0, 'evento') + ', ' + mil(f.pts || 0) + ' puntos',
    e: (L) => 'Suma todo lo que haces. ' + L[0].nn + ' va primero: compitió en ' + pl(L[0].ev || 0, 'evento') + '.',
    h: ['Puntos por cada evento, según tu puesto y cuánta gente fue', 'Tus podios y cuánto ganas', 'Lo que cobras en Se busca'],
    w: [['Rango', (f, c) => <Rango c={c} f={f} />], ['Eventos', (f) => celda(num(f.ev || 0))], ['Esta semana', (f, c) => <Barras g={c.sem && c.sem.g && c.sem.g[f.k]} />]],
    corte: () => [16, 'Hasta aquí clasifican a la Clausura', 'ligas/clausura'],
    g: (a, b) => ((b.pts || 0) > (a.pts || 0) ? 'Te faltan ' + num(b.pts - a.pts) + ' puntos' : 'Van empatados en puntos'),
    s2: (a, b) => {
      const porEv = (a.pts || 0) / Math.max(1, a.ev || 0);
      const n = porEv ? Math.max(1, Math.ceil(((b.pts || 0) - (a.pts || 0)) / porEv)) : 0;
      return [n ? 'A tu ritmo son ' + pl(n, 'evento') + ' más' : '', 'Llegar más lejos en un evento suma más que ir a varios', 'Los eventos con más gente dan más puntos'].filter(Boolean);
    },
    nu: () => ['1 evento', 'Con tu primer evento entras a la tabla'],
  },
  com: {
    t: 'Competitivo', s: 'A quién le va mejor', c: 'm', q: '¿A quién le va mejor?', carta: 'competitivo',
    L: (c) => gente((c.liga.d.tabla || []).filter((f) => rgDe(c, f)), (a, b) => (b.sc || 0) - (a.sc || 0)),
    v: (f) => coma(f.sc), u: 'Score', d: (f) => 'con ' + pl(evcDe(f), 'evento'), m: (f) => pl(evcDe(f), 'evento') + (f.wr ? ', gana ' + wrDe(f) + '%' : ''),
    e: (L) => 'Mide cómo te va, no cuánto compites. ' + L[0].nn + ' manda con ' + pl(evcDe(L[0]), 'evento') + '.',
    h: ['Cuántos puntos sacas por evento', 'Qué tan seguido llegas a semis y cuántos ganas', 'Si te va bien en varios servidores, no en uno solo'],
    w: [['Rango', (f, c) => <Rango c={c} f={f} />], ['Eventos', (f) => celda(num(evcDe(f)))], ['Gana', (f) => celda(f.wr ? wrDe(f) + '%' : 'Sin dato')]],
    corte: () => [16, 'Hasta aquí clasifican al evento de enero', 'ligas/competitivo'],
    g: (a, b) => 'Te faltan ' + coma(Math.max(0.1, (b.sc || 0) - (a.sc || 0))) + ' de Score',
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
    v: (f) => num(f.elo), u: 'ELO', d: (f) => pl(f.bt, 'batalla'), m: (f, c) => ((c.liga.d.div.n || [])[f.dv] || '') + ', ' + pl(f.bt, 'batalla'),
    e: (L) => 'Subes si le ganas a alguien, y más si es mejor que tú. ' + L[0].nn + ' es el más alto.',
    h: (c) => ['Cada batalla uno contra uno te sube o te baja', 'Ganarle a alguien de más ELO vale más',
      (c.liga.d.div.n || []).length ? 'Hay ' + pl(c.liga.d.div.n.length, 'división', 'divisiones') + ', de ' + c.liga.d.div.n[c.liga.d.div.n.length - 1] + ' a ' + c.liga.d.div.n[0] : ''].filter(Boolean),
    w: [['División', (f, c) => <span className="rk-dv"><i style={{ background: (c.liga.d.div.c || [])[f.dv] }} />{(c.liga.d.div.n || [])[f.dv] || ''}</span>],
      ['Batallas', (f) => celda(num(f.bt))], ['Gana', (f) => celda(f.wr ? wrDe(f) + '%' : 'Sin dato')]],
    g: (a, b) => 'Te faltan ' + pl(Math.max(1, b.elo - a.elo + 1), 'punto') + ' de ELO',
    s2: () => ['Busca a alguien con más ELO que tú: ganarle vale más', 'Perder contra alguien de menos ELO es lo que más baja'],
    nu: () => ['1 batalla', 'Con tu primera batalla uno contra uno empieza tu ELO'],
  },
  glo: {
    t: 'Global', s: 'Tú contra los pros', c: 'b', q: '¿Quién manda en español?', carga: (c) => !c.G && !c.Gmal,
    L: (c) => ((c.G && c.G.g) || []).map((g, i) => {
      const f = (g.lg || g.esc === 'liga') ? c.liga.quien(g.n, g.lg) : null;
      return { k: (f && f.k) || '', kk: 'glo:' + g.k, gk: g.k, n: g.n, nn: limpio(g.n), cc: g.cc || '', esc: g.esc, pg: g.p || 0, nb: g.nb || 0, jb: g.jb || 0,
        p: g.p > 0 ? i + 1 : 0, pos: f ? f.pos : 0, c: f ? f.c : [], sv: f ? f.sv : '' };
    }),
    v: (f) => (f.pg ? coma(f.pg) : '–'), u: 'Puntos', d: (f) => coma(f.pg) + ' puntos', m: (f) => ({ pro: 'Pro', plaza: 'Plazas' })[f.esc] || 'La Liga',
    e: (L) => 'Los pros, las plazas y nosotros, en una sola tabla de ' + pl(L.length, 'rapero') + '.',
    h: ['Cuentan tus mejores batallas', 'Una final internacional vale más que una de plaza, y una de plaza más que una nuestra', 'Tus mejores títulos suman aparte'],
    w: [['Viene de', (f) => celda(({ pro: 'Los pros', plaza: 'Las plazas' })[f.esc] || 'La Liga')], ['Batallas', (f) => celda(num(f.nb), f.jb > 0 && f.nb < 3 ? 'Provisional' : null)],
      ['En la Liga', (f) => celda(f.pos ? f.pos + '.º' : 'No está')]],
    g: (a, b) => 'Te faltan ' + coma(Math.max(0.1, b.pg - a.pg)) + ' puntos',
    s2: () => ['Una victoria mejor saca a la peor de las que te cuentan', 'Un título suma aparte'],
    nu: () => ['1 batalla', 'Con tu primera victoria entras a la tabla'],
    vacio: (c) => (c.Gmal ? 'No pude cargar el ranking global. Prueba de nuevo en un rato.' : ''),
    pie: 'Tiene gente que no es de la Liga: sale de sus batallas en competencias públicas.',
  },
  cre: {
    t: 'Crews', c: 'v', q: '¿Qué crew suma más?', g0: 'crew',
    L: (c) => {
      const cs = conCrewsVivas(c.liga.d.crews || []).slice().sort((a, b) => ((b.rk !== 0) - (a.rk !== 0)) || (b.pts - a.pts) || (b.n - a.n));
      let i = 0;
      return cs.map((x) => ({ k: x.clave || x.crew, n: x.crew, nn: limpio(x.crew), cr: x, pts: x.pts || 0, np: x.n || 0, tier: x.tier || 0, me: x.mejor || '', p: x.rk === 0 ? 0 : ++i }));
    },
    v: (f) => num(f.pts), u: 'Puntos', d: (f) => pl(f.np, 'rapero'), m: (f, c) => [c.tiers[f.tier], pl(f.np, 'rapero')].filter(Boolean).join(', '),
    e: () => 'Suma lo que hace toda su gente. Con tres raperos ya tiene puesto.',
    h: ['Los puntos de cada rapero de la crew', 'Hacen falta tres para tener puesto', 'Cada lunes suben o bajan de categoría'],
    w: [['Categoría', (f, c) => celda(c.tiers[f.tier] || '–')], ['Raperos', (f) => celda(num(f.np))], ['Su mejor', (f) => celda(limpio(f.me) || 'Nadie aún')]],
    g: (a, b) => 'Les faltan ' + num(Math.max(1, b.pts - a.pts)) + ' puntos',
    s2: () => ['Todo lo que sumas tú, lo suma tu crew', 'Traer a alguien que compite suma desde su primer evento'],
    nu: () => ['', 'Únete a una o arma la tuya'], ir: ['Ver crews', 'crews'],
  },
  pai: {
    t: 'Países', c: 'm', dentro: 1,
    q: (c) => (c.e.pm ? '¿Quién manda en ' + nombrePais(c.e.pais) + '?' : '¿Qué país manda?'),
    g0: (c) => (c.e.pm ? '' : 'pais'), carta: 'pais',
    L: (c) => {
      if (c.e.pm) return gente((c.liga.d.tabla || []).filter((f) => f.cc === c.e.pais));
      let i = 0;
      return (c.liga.d.paises || []).filter((x) => x.n).slice().sort((a, b) => (b.pts || 0) - (a.pts || 0))
        .map((x) => ({ k: x.cc, bd: x.cc, n: nombrePais(x.cc), nn: nombrePais(x.cc), pts: x.pts || 0, np: x.n || 0, p: x.pts ? ++i : 0 }));
    },
    v: (f, c) => (c.e.pm ? R.tem.v(f) : num(f.pts)), u: (c) => (c.e.pm ? 'OVR' : 'Puntos'), chico: (f, c) => (c.e.pm ? R.tem.chico(f) : ''),
    d: (f, c) => (c.e.pm ? R.tem.d(f, c) : pl(f.np, 'rapero')), m: (f, c) => (c.e.pm ? R.tem.m(f) : pl(f.np, 'rapero')),
    e: () => '',
    h: (c) => (c.e.pm ? R.tem.h : ['Se suman los puntos de la temporada de toda su gente', 'Cuenta la bandera de tu cuenta']),
    w: (c) => (c.e.pm ? R.tem.w : [['Raperos', (f) => celda(num(f.np))], ['Por rapero', (f) => celda(f.np ? num(Math.round(f.pts / f.np)) : '–')],
      ['Su mejor', (f) => { const m = (c.liga.d.tabla || []).find((x) => x.cc === f.k && !x.fc); return celda(m ? limpio(m.n) : 'Nadie aún'); }]]),
    g: (a, b, c) => (c.e.pm ? R.tem.g(a, b) : 'Le faltan ' + num(Math.max(1, b.pts - a.pts)) + ' puntos'),
    s2: (a, b, c) => (c.e.pm ? R.tem.s2(a, b) : ['Cada evento tuyo suma para tu bandera', 'Traer gente de tu país es lo que más mueve esta tabla']),
    nu: (c) => (c.e.pm ? R.tem.nu() : ['', 'Tu primer evento ya suma para tu país']),
  },
  ser: {
    t: 'Servidores', c: 'a', q: '¿Quién manda?', carta: 'servidor', porSv: 1,
    hay: (c) => (c.liga.d.tabla || []).some((f) => f.osv),
    L: (c) => gente((c.liga.d.tabla || []).filter((f) => f.osv && f.sv === c.e.svr && !f.fc), ordenOsv),
    v: (f) => num(f.osv), u: 'OVR ahí', d: (f) => 'OVR ' + f.osv + ' en ' + siglaDe(f.sv), m: (f) => 'OVR ' + f.osv + ' en ' + siglaDe(f.sv),
    e: (L) => 'Sólo cuenta lo que hiciste ahí. ' + L[0].nn + ' va primero.',
    h: ['Cuenta sólo lo que hiciste en ese servidor', 'Es el número de tu tarjeta de Servidor'],
    w: [['Rango', (f, c) => <Rango c={c} f={f} />], ['Eventos', (f) => celda(num(f.ev || 0))], ['En la Liga', (f) => celda(f.pos ? f.pos + '.º' : 'Sin puesto')]],
    g: (a, b) => ((b.osv || 0) > (a.osv || 0) ? 'Te faltan ' + (b.osv - a.osv) + ' de OVR ahí' : 'Van empatados'),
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
    g: (a, b) => (b.g > a.g ? 'Te faltan ' + pl(b.g - a.g, 'duelo ganado', 'duelos ganados') : 'Van empatados'),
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
    g: (a, b) => ((b.oro || 0) > (a.oro || 0) ? 'Te faltan ' + pl(b.oro - (a.oro || 0), 'título')
      : (b.seg || 0) > (a.seg || 0) ? 'Te faltan ' + pl(b.seg - (a.seg || 0), 'segundo puesto', 'segundos puestos') : 'Van casi iguales'),
    s2: () => ['Un título pesa más que todos tus segundos puestos', 'Los eventos chicos también dan podio'],
    nu: () => ['1 podio', 'Tu primer podio te mete en la tabla'],
  },
  rac: {
    t: 'Rachas', c: 'a', q: '¿Quién aguanta más arriba?', carta: 'temporada',
    L: (c) => gente((c.liga.d.tabla || []).filter((f) => rch(f, 1) > 0), (a, b) => (rch(b, 1) - rch(a, 1)) || (rch(b, 0) - rch(a, 0)) || ((b.ev || 0) - (a.ev || 0))),
    v: (f) => num(rch(f, 1)), u: 'Seguidos', d: (f) => rch(f, 1) + ' seguidos', m: (f) => (rch(f, 0) ? 'Ahora lleva ' + rch(f, 0) : 'Ya se le cortó'),
    e: (L) => 'Eventos seguidos llegando arriba de la llave. ' + L[0].nn + ' encadenó ' + rch(L[0], 1) + '.',
    h: ['En eventos chicos hay que llegar a la final; en los más grandes alcanza con cuartos', 'Caer antes la corta y empieza otra'],
    w: [['Ahora', (f) => celda(rch(f, 0) || 'Cortada')], ['Último evento', (f) => celda((f.ult || [])[0] ? resultado(f.ult[1], true) : 'Sin dato')], ['Eventos', (f) => celda(num(f.ev || 0))]],
    g: (a, b) => (rch(b, 1) > rch(a, 1) ? 'Te faltan ' + pl(rch(b, 1) - rch(a, 1), 'seguido') : 'Van empatados'),
    s2: (a) => [rch(a, 0) ? 'Ahora llevas ' + rch(a, 0) + '. Tu mejor fue de ' + rch(a, 1) : 'Ahora empiezas de cero. Tu mejor fue de ' + rch(a, 1), 'No hace falta ganar: basta con llegar arriba'],
    nu: () => ['2 eventos', 'Con dos buenos seguidos empieza tu racha'],
  },
  act: {
    t: 'Actividad', c: 'v', q: '¿Quién compite más?', carta: 'temporada',
    L: (c) => gente((c.liga.d.tabla || []).filter((f) => actDe(f) > 0), (a, b) => (actDe(b) - actDe(a)) || ((b.ev || 0) - (a.ev || 0)) || ((b.pts || 0) - (a.pts || 0))),
    v: (f) => num(actDe(f)), u: 'En total', d: (f) => actDe(f) + ' en total', m: (f) => pl(f.ev || 0, 'evento') + ' y ' + pl(duDe(f)[1] || 0, 'duelo'),
    e: () => 'Aquí sí gana el que más aparece: eventos, batallas de liga y duelos.',
    h: ['Cada evento, cada batalla de liga y cada duelo suman uno'],
    w: [['Eventos', (f) => celda(num(f.ev || 0))], ['De liga', (f) => celda(num(f.lg || 0))], ['Duelos', (f) => celda(num(duDe(f)[1] || 0))]],
    g: (a, b) => (actDe(b) > actDe(a) ? 'Te faltan ' + (actDe(b) - actDe(a)) + ' para alcanzarlo' : 'Van empatados'),
    s2: () => ['Un evento con dos duelos ya suma tres', 'Las ligas de la semana también cuentan'],
    nu: () => ['1 evento', 'Con aparecer una vez ya estás'],
  },
  asc: {
    t: 'Ascensos', c: 'm', q: '¿Quién está por subir?', dentro: 1, carta: 'temporada', carga: (c) => !c.ligas,
    hay: (c) => !!(c.liga.d.ligas && c.liga.d.ligas.asc && Object.keys(c.liga.d.ligas.asc).length),
    L: (c) => ((c.A && c.A.filas) || []).map((x, i) => {
      const f = x[4] ? c.liga.persona(x[4]) : null;
      return Object.assign({}, f || {}, { k: x[4] || '', kk: 'asc:' + i, n: f ? f.n : x[0], nn: limpio(f ? f.n : x[0]) || 'Sin nombre', cc: (f && f.cc) || x[1] || '', pa: x[2] || 0, suma: x[3] || 0, p: i + 1 });
    }),
    v: (f) => num(f.pa), u: 'Puntos', d: (f) => num(f.pa) + ' puntos', m: (f) => (f.pos ? f.pos + '.º en la Temporada' : ''),
    e: (L, c) => (c.A && c.A.suben ? 'Los ' + c.A.suben + ' de arriba suben a la ' + c.A.n + '.' : 'Hoy esta tabla no lleva a ninguna liga.'),
    h: (c) => ['Sólo suman los eventos de ' + siglaDe(c.e.asv), 'Es su tabla oficial más lo que vino después', 'Las reglas las pone cada servidor: lo oficial lo decide su staff'],
    w: [['En la Liga', (f) => celda(f.pos ? f.pos + '.º' : 'No está')], ['Sumó', (f) => celda(f.suma ? '+' + num(f.suma) : '0')], ['Rango', (f, c) => <Rango c={c} f={f} />]],
    corte: (c) => (c.A && c.A.suben ? [c.A.suben, 'Hasta aquí suben a la ' + c.A.n, c.A.dest ? 'ligas/' + c.A.dest : ''] : null),
    g: (a, b) => 'Te faltan ' + num(Math.max(1, b.pa - a.pa)) + ' puntos',
    s2: (a, b, c) => ['Sólo cuentan los eventos de ' + siglaDe(c.e.asv), 'Llegar más lejos en uno suma más que ir a varios'],
    nu: () => ['1 evento', 'Entras con tu primer evento ahí'],
  },
  caz: {
    t: 'Cazadores', c: 'a', q: '¿Quién caza más?', carta: 'temporada',
    hay: (c) => { const mw = c.liga.d.mw; return !!(mw && ((mw.b || []).length || (c.liga.pre && (mw.caz || []).length))); },
    L: (c) => ((c.liga.d.mw && c.liga.d.mw.caz) || []).slice().sort((a, b) => (b.pts || 0) - (a.pts || 0)).map((x, i) => {
      const f = c.liga.T[x.k];
      return Object.assign({}, f || {}, { k: x.k, n: x.n, nn: limpio(x.n), cc: x.cc, sv: x.sv, cz: x.pts || 0, caz: x.caz || 0, czd: x.czd || 0, sob: x.sob || 0, p: i + 1 });
    }),
    v: (f) => num(f.cz), u: 'Cobrado', d: (f) => 'Cobró ' + num(f.cz), m: (f) => 'Cazó ' + f.caz + ', sobrevivió ' + f.sob,
    e: (L) => 'Lo que cobraron por ganarles a los de Se busca. ' + L[0].nn + ' va primero.',
    h: ['Cada buscado tiene un precio', 'Le ganas en un evento y lo cobras', 'También suma a tu Temporada'],
    w: [['Cazó', (f) => celda(num(f.caz))], ['Cazado', (f) => celda(num(f.czd))], ['Sobrevivió', (f) => celda(num(f.sob))]],
    g: (a, b) => (b.cz > a.cz ? 'Te faltan ' + num(b.cz - a.cz) + ' por cobrar' : 'Van empatados'),
    s2: () => ['Mira quién vale más en Se busca', 'Con cazar a uno solo ya pasas a varios'],
    nu: () => ['1 presa', 'Gánale a un buscado y entras'],
    vacio: () => 'Todavía nadie cazó a un buscado.',
  },
};
const de = (x, c, ...a) => (typeof x === 'function' ? x(c, ...a) : x);
const idDe = (f) => f.kk || f.k || f.nn;
const reyes = (L) => L.filter((x) => x.p);

// la cara de una fila: una bandera, el logo de una crew o la persona
function Quien({ f, t = 48 }) {
  const [mal, setMal] = useState(false);
  if (f.bd) return <span className="rk-cr rk-bd" style={{ '--s': t + 'px' }}><Bandera cc={f.bd} /></span>;
  if (f.cr) {
    // ⚠️ el escudo armado de una crew (escudo.jsx de hoy) no se trae: dibuja con las clases de hoy. Va su logo, o sus letras
    const src = f.cr.logo && !mal ? srcLogo(f.cr.logo) : '';
    return (
      <span className="rk-cr rk-sq" style={{ '--s': t + 'px' }}>
        {src ? <img alt="" src={src} loading="lazy" onError={() => setMal(true)} /> : f.nn.slice(0, 2).toUpperCase()}
      </span>
    );
  }
  if (f.k) return <span className="rk-cr" style={{ '--s': t + 'px' }}><Cara n={f.n} k={f.k} t={t} /></span>;
  return <span className="rk-cr" style={{ '--s': t + 'px' }} aria-hidden="true">{(f.nn.replace(/[^\p{L}\p{N}]/gu, '').charAt(0) || '?').toUpperCase()}</span>;
}
const tieneCarta = (f, carta) => !!(f.k && carta && (f.c || []).includes(carta));

// a dónde lleva tocar a alguien: su perfil, el de su crew, el de su país o su ficha del Global
const destino = (f) => (f.bd ? 'pais/' + f.bd : f.cr ? 'crew/' + encodeURIComponent(f.k) : f.k ? 'r/' + encodeURIComponent(f.k) : f.gk ? 'global/' + encodeURIComponent(f.gk) : '');

function Podio({ r, c, L, ir }) {
  const ref = useRef(null);
  // 🎭 las tarjetas con estilos de juego son más anchas: `vigilar()` las deja del mismo tamaño que la de al lado
  useEffect(() => { if (ref.current) vigilar(ref.current); }, []);
  const top = reyes(L).slice(0, 3);
  const carta = de(r.carta, c);
  return (
    <div className="rk-po" ref={ref}>
      {[1, 0, 2].map((n) => {
        const f = top[n];
        return (
          <div key={n} className={n ? '' : 'rk-u'}>
            {f ? (
              <button type="button" className={tieneCarta(f, carta) ? 'rk-pt' : 'rk-lo'} aria-label={(n + 1) + '.º, ' + f.nn} disabled={!destino(f)} onClick={() => ir(destino(f))}>
                {tieneCarta(f, carta) ? <Tarjeta k={f.k} carta={carta} chica={n > 0} /> : <Quien f={f} t={n ? 110 : 150} />}
              </button>
            ) : <div className="rk-vc">Libre</div>}
            <div className="rk-pl0">
              <b>{n + 1}</b>
              {f ? <span><b className={f.nn.split(/\s/).some((x) => x.length > 8) ? 'rk-lg' : ''}>{f.nn}</b>{r.d(f, c)}</span> : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// tu puesto: qué te falta y contra quién. Sin sesión, te buscas por tu nombre
function Pelea({ r, c, L, yoK, mira, ponMira, miraEst, sesion, ir, irAMiFila }) {
  const [como, setComo] = useState(false);
  const [bus, setBus] = useState('');
  useEffect(() => { setComo(false); }, [r, yoK]);
  const g0 = de(r.g0, c);
  const R0 = reyes(L);
  const i = yoK ? R0.findIndex((x) => x.k === yoK) : -1;
  const yo = i >= 0 ? R0[i] : null;
  if (miraEst === 'buscando') return null;
  if (!yoK && miraEst === 'entrar') {
    return (
      <div className="rk-pe">
        <h2>Tu sesión se cerró</h2>
        <p className="rk-cc"><span /><span>Entra de nuevo con tu cuenta para ver tu puesto.</span></p>
        <div className="rk-ac"><Boton tono="m" onClick={() => ir('cuenta')}>Entrar</Boton></div>
      </div>
    );
  }
  if (!yoK && !sesion && !g0) {
    const tabla = (c.liga.d.tabla || []).filter((f) => !f.fc && f.pos);
    const t = norm(bus.trim());
    const H = t ? tabla.filter((f) => norm(limpio(f.n)).includes(t)).sort((a, b) => norm(limpio(a.n)).indexOf(t) - norm(limpio(b.n)).indexOf(t)).slice(0, 3) : [];
    return (
      <div className="rk-pe">
        <h2>¿Ya competiste? Búscate</h2>
        <form onSubmit={(e) => { e.preventDefault(); if (H[0]) ponMira(H[0].k); }}>
          <input value={bus} onChange={(e) => setBus(e.target.value)} placeholder="Tu nombre de rapero" aria-label="Tu nombre de rapero" autoComplete="off" />
        </form>
        <div className="rk-rs">
          {t && !H.length ? <p>No hay nadie con «{bus.trim()}» entre los {num(tabla.length)} primeros. Con tu primer evento entras.</p> : null}
          {!t ? <p>Si fuiste a un evento, ya tienes puesto.</p> : null}
          {H.map((f) => (
            <button key={f.k} type="button" onClick={() => ponMira(f.k)}><Quien f={Object.assign({ nn: limpio(f.n) }, f)} t={44} /><span>{limpio(f.n)}</span><b>{f.pos}.º</b></button>
          ))}
        </div>
        <div className="rk-ac"><Boton tono="m" onClick={() => ir('cuenta')}>Entrar</Boton></div>
      </div>
    );
  }
  if (!yo) {
    const nu = de(r.nu, c) || ['', ''];
    const va = r.ir || ['Ver eventos', 'eventos'];
    return (
      <div className="rk-pe">
        <h2>{g0 === 'crew' ? 'Tu crew todavía no está' : g0 === 'pais' ? 'Tu país todavía no está' : 'Aquí todavía no estás'}</h2>
        <p className="rk-nu rk-la"><b>{nu[0] || 'Tu lugar'}</b><span>{nu[0] ? 'y entras' : 'te espera'}</span></p>
        <p className="rk-cc"><span /><span>{nu[1]}</span></p>
        <div className="rk-ac"><Boton tono="m" onClick={() => ir(va[1])}>{va[0]}</Boton></div>
      </div>
    );
  }
  const arriba = R0[i - 1];
  const detras = R0[i + 1];
  const tuyo = !mira;
  const corte = r.corte ? r.corte(c) : null;
  const mv = r === R.tem && yo.mv > 0 ? yo.mv : 0;
  const linea = mv ? (tuyo ? 'Subiste ' : 'Subió ') + pl(mv, 'puesto') + ' esta semana' : yo.p === 1 ? 'Nadie arriba' : yo.p <= 3 ? 'En el podio'
    : corte && yo.p <= corte[0] ? 'Dentro del corte' : corte ? 'A ' + (yo.p - corte[0]) + ' del corte' : 'de ' + num(R0.length);
  const persona = (t) => (tuyo ? t : t.replace(/^Te /, 'Le ').replace(/^A tu ritmo/, 'A su ritmo'));
  return (
    <div className="rk-pe">
      <h2>{g0 === 'crew' ? 'Tu crew' : g0 === 'pais' ? 'Tu país' : tuyo ? 'Tu puesto' : yo.nn}</h2>
      <p className={'rk-nu' + (yo.p > 99 ? ' rk-la' : '')}><b>{yo.p}</b><span>{linea}</span></p>
      {como && arriba ? <ul>{r.s2(yo, arriba, c).map((t) => <li key={t}>{persona(t)}</li>)}</ul> : arriba ? (
        <>
          <p className="rk-cc"><Quien f={arriba} t={56} /><span><b>{persona(r.g(yo, arriba, c))}</b>{/empatad|iguales/.test(r.g(yo, arriba, c)) ? '. ' + arriba.nn + ' va justo arriba' : ' para pasar a ' + arriba.nn}</span></p>
          {detras && !g0 ? <p className="rk-cc rk-de"><Quien f={detras} t={40} /><span><b>{detras.nn}</b>{tuyo ? ' viene detrás de ti' : ' viene justo atrás'}</span></p> : null}
        </>
      ) : R0.slice(1, 3).map((z, j) => (
        <p className="rk-cc" key={idDe(z)}><Quien f={z} t={56} /><span><b>{z.nn}</b>{j ? ' va tercero' : ' viene justo atrás'}</span></p>
      ))}
      <div className="rk-ac">
        {arriba ? <Boton tono="m" onClick={() => setComo(!como)}>{como ? 'Volver' : g0 ? '¿Cómo subimos?' : tuyo ? '¿Cómo lo paso?' : '¿Cómo lo pasa?'}</Boton> : null}
        <button type="button" className="rk-lk" onClick={irAMiFila}>{tuyo ? 'Ver mi fila' : 'Ver su fila'}</button>
        {mira ? <button type="button" className="rk-lk" onClick={() => ponMira('')}>No soy yo</button> : null}
        {mira ? <button type="button" className="rk-lk" onClick={() => ir('cuenta')}>Soy yo, entrar</button> : null}
      </div>
    </div>
  );
}

// lo que cambió desde el lunes. Sale de lo que hay: lo sumado en la semana (`/api/semanas`), los puestos que se movieron
// (`mv`, sólo la Temporada) y la pelea más cerrada de arriba (la cuenta de `peleaDe()` de ranking_a.jsx)
function Cambios({ r, c, L, ir }) {
  const [pag, setPag] = useState(0);
  const esTem = r === R.tem;
  const cartas = [];
  if (esTem && c.sem && c.sem.g) {
    const xs = L.filter((f) => semDe(c.sem, f.k) > 0).sort((a, b) => semDe(c.sem, b.k) - semDe(c.sem, a.k));
    if (xs[0]) cartas.push({ f: [xs[0]], t: '+' + num(semDe(c.sem, xs[0].k)) + ' puntos', s: xs[0].nn + ' fue quien más sumó' });
  }
  const mov = esTem ? L.filter((f) => f.mv && f.p) : [];
  const sube = mov.filter((f) => f.mv > 0).sort((a, b) => b.mv - a.mv || a.p - b.p);
  const baja = mov.filter((f) => f.mv < 0).sort((a, b) => a.mv - b.mv || a.p - b.p);
  if (sube[0]) cartas.push({ f: [sube[0]], t: 'Subió ' + pl(sube[0].mv, 'puesto'), s: sube[0].nn + ' ahora va ' + sube[0].p + '.º' });
  if (esTem) {
    const xs = reyes(L).slice(0, 30);
    let p = null;
    for (let i = 1; i < xs.length; i += 1) {
      const a = xs[i - 1], b = xs[i];
      const d = (a.ovr || 0) - (b.ovr || 0), d2 = (a.pts || 0) - (b.pts || 0);
      if (!p || d < p.d || (d === p.d && d2 < p.d2)) p = { a, b, d, d2 };
    }
    if (p) cartas.push({ f: [p.a, p.b], t: 'La pelea más cerrada', s: p.a.nn + ' y ' + p.b.nn + ', a ' + (p.d ? p.d + ' de OVR' : num(p.d2) + ' puntos') });
  }
  if (!cartas.length) return null;
  const otros = sube.slice(1).concat(baja);
  const POR = 6;
  const ver = otros.slice(pag * POR, pag * POR + POR);
  return (
    <section className="rk-sm" style={{ '--rk-rasgado': fondoCss(c.liga, 'rasgado') }}>
      <div className="rk-an">
        <h2 className="rk-gr">Lo que cambió desde el lunes</h2>
        <ul className="rk-cm">
          {cartas.map((x) => (
            <li key={x.t} className={x.f.length > 1 ? 'rk-c3' : ''}>
              <button type="button" onClick={() => ir(destino(x.f[0]))}>
                {x.f.map((f) => <Quien key={idDe(f)} f={f} t={84} />)}
                <span><b className="rk-gr">{x.t}</b><span>{x.s}</span></span>
              </button>
            </li>
          ))}
        </ul>
        {ver.length ? (
          <div className="rk-mo">
            <h3>También se movieron</h3>
            <ul>
              {ver.map((f) => (
                <li key={f.k}>
                  <button type="button" onClick={() => ir(destino(f))}>
                    <Quien f={f} t={36} /><span className="rk-nn">{f.nn}</span>
                    <span className={'rk-sub ' + (f.mv > 0 ? 'rk-s' : 'rk-b')}>{Math.abs(f.mv)}<span className="rk-ocu">{f.mv > 0 ? ' puestos arriba' : ' puestos abajo'}</span></span>
                  </button>
                </li>
              ))}
            </ul>
            {otros.length > POR ? <button type="button" className="rk-lk" onClick={() => setPag((pag + 1) * POR >= otros.length ? 0 : pag + 1)}>Ver otros</button> : null}
          </div>
        ) : null}
      </div>
      <i className="rk-ras" aria-hidden="true" />
    </section>
  );
}

// cara a cara: tú contra quien tocaste. Sin ti en la tabla, sus números solos
const EJES = [
  ['OVR', (f) => f.ovr || 0, String], ['Puntos', (f) => f.pts || 0, num], ['Score', (f, c) => (rgDe(c, f) ? f.sc || 0 : 0), (v) => (v ? coma(v) : '–')],
  ['Eventos', (f) => f.ev || 0, String], ['Gana', (f) => wrDe(f), (v) => v + '%'], ['Títulos', (f) => f.oro || 0, String],
  ['Esta semana', (f, c) => semDe(c.sem, f.k), (v) => (v ? '+' + num(v) : '0')],
];
function CaraACara({ c, f, yo, ir, carta }) {
  const t = c.liga.T[f.k];
  const dos = !!(yo && t && yo.k !== t.k);
  const de1 = t || f;
  const ejes = t ? EJES : [];
  return (
    <div className="rk-co">
      <div className="rk-hd">
        {tieneCarta(de1, carta) ? <Tarjeta k={de1.k} carta={carta} chica /> : <Quien f={f} t={124} />}
        <div><h3>{dos ? 'Tú contra ' + f.nn : f.nn}</h3><p>{[f.p ? f.p + '.º aquí' : '', de1.sv ? siglaDe(de1.sv) : ''].filter(Boolean).join(', ')}</p></div>
      </div>
      {ejes.length ? (
        <dl className={dos ? '' : 'rk-solo'}>
          {dos ? <div className="rk-hh"><dd>Tú</dd><dt /><dd>{f.nn}</dd></div> : null}
          {ejes.map(([n, val, tx]) => {
            const b = val(t, c), a = dos ? val(yo, c) : 0;
            return dos ? <div key={n}><dd className={a > b ? 'rk-g' : ''}>{tx(a)}</dd><dt>{n}</dt><dd className={b > a ? 'rk-g' : ''}>{tx(b)}</dd></div>
              : <div key={n}><dt>{n}</dt><dd>{tx(b)}</dd></div>;
          })}
        </dl>
      ) : null}
      <div className="rk-ac">{destino(f) ? <Boton tono="b" onClick={() => ir(destino(f))}>Ver su perfil</Boton> : null}</div>
    </div>
  );
}

// qué dice tu tarjeta: cada número, qué es y cuánto vale el tuyo; y la escalera de rangos, del payload
function QueDice({ c, yo, ir }) {
  const [cual, setCual] = useState('temporada');
  const f = yo || (c.liga.d.tabla || []).find((x) => !x.fc && x.pos) || null;
  const rangos = (c.liga.d.rangos || []).slice().sort((a, b) => (a.min || 0) - (b.min || 0));
  if (!f && !rangos.length) return null;
  const rg = f ? rgDe(c, f) : '';
  const PARTES = {
    temporada: ['Temporada', 'Cuenta todo lo que hiciste en la temporada.', [
      ['OVR', f && f.ovr, 'El número grande', 'Tu temporada en un solo número, de 40 a 99. Es el que ordena la tabla.'],
      ['Puntos', f && num(f.pts || 0), 'Lo que sumaste', 'Cada evento suma según tu puesto y cuánta gente compitió.'],
      ['Eventos', f && (f.ev || 0), 'Cuántas veces competiste', 'Todos los eventos de la temporada, en cualquier servidor.'],
      ['Rango', rg, 'Tu letra', 'Sale del Score, no del OVR: por eso es la misma en todas tus tarjetas.' + (c.pide ? ' Aparece con ' + pl(c.pide, 'evento') + '.' : '')],
    ]],
    competitivo: ['Competitiva', 'Mide cómo te va, no cuánto compites.', [
      ['Score', f && rg && coma(f.sc), 'El número grande', 'De 0 a 100. De ahí sale tu rango.'],
      ['Rango', rg, 'Tu letra', 'De E a SSS, la misma en todas tus tarjetas.'],
      ['Eventos', f && evcDe(f), 'Los que cuentan', c.pide ? 'Hacen falta ' + pl(c.pide, 'evento') + ' para tener esta tarjeta.' : 'Los eventos de la temporada.'],
      ['Gana', f && f.wr ? wrDe(f) + '%' : '', 'Duelos ganados', 'De cada cien duelos, cuántos te llevas.'],
    ]],
    servidor: ['Servidor', 'Sólo lo que hiciste en tu servidor.', [
      ['OVR ahí', f && f.osv, 'El número grande', 'Tu OVR contando sólo los eventos de ese servidor.'],
      ['Servidor', f && f.sv ? siglaDe(f.sv) : '', 'Dónde más sumaste', 'Tu servidor es aquél donde hiciste más puntos.'],
    ]],
  };
  const P = PARTES[cual];
  const filas = P[2].filter((x) => x[1] || x[1] === 0);
  const iYo = rg ? rangos.findIndex((x) => x.r === rg) : -1;
  return (
    <section className="rk-qu">
      <div className="rk-an">
        <div className="rk-fil2"><h2>{yo ? 'Qué dice tu tarjeta' : f ? 'Qué dice la tarjeta de ' + limpio(f.n) : 'Qué dice una tarjeta'}</h2>
          <button type="button" className="rk-lk" onClick={() => ir('guia')}>Ver la guía</button></div>
        {f ? (
          <div className="rk-tj">
            <div className="rk-tb" role="group" aria-label="Qué tarjeta explicar">
              {Object.keys(PARTES).map((id) => <button key={id} type="button" className="rk-gr" aria-pressed={id === cual} onClick={() => setCual(id)}>{PARTES[id][0]}</button>)}
            </div>
            <div className="rk-tc">{tieneCarta(f, cual) ? <Tarjeta k={f.k} carta={cual} /> : <div className="rk-vc">{yo ? 'Todavía no tienes esta tarjeta' : 'Sin esta tarjeta'}</div>}</div>
            <div className="rk-td">
              <p>{P[1]}</p>
              <ul>
                {filas.map(([n, v, t, x]) => (
                  <li key={n}><span className="rk-t1"><b className="rk-gr">{v}</b><small>{n}</small></span><span className="rk-t2"><b>{t}</b><small>{x}</small></span></li>
                ))}
              </ul>
            </div>
          </div>
        ) : null}
        {rangos.length ? (
          <div className="rk-es2">
            <h3 className="rk-gr">La escalera de rangos</h3>
            <p>Tu rango sale de tu Score{c.pide ? ' y aparece cuando llegas a ' + pl(c.pide, 'evento') : ''}.</p>
            <ol className="rk-esc">
              {rangos.map((x, i) => (
                <li key={x.r} className={i === iYo ? 'rk-tu' : ''} style={{ background: x.color, height: 86 + i * 26 + 'px', '--w': 46 + i * 7 + '%' }}>
                  {i === iYo ? <em>{yo ? 'Tú' : limpio(f.n)}</em> : null}<b>{x.r}</b><span>{x.min ? 'desde ' + x.min : 'el comienzo'}</span>
                </li>
              ))}
            </ol>
          </div>
        ) : null}
      </div>
    </section>
  );
}

function Fila({ r, c, f, i, w, mia, sel, alTocar, fondo, children }) {
  const grupo = !!(f.bd || f.cr);
  const chico = r.chico ? r.chico(f, c) : '';
  return (
    <li className={(mia ? 'rk-mia' : '')} style={{ '--i': i }} data-k={idDe(f)}>
      <button type="button" className={'rk-fl' + (fondo ? ' rk-cf' : '')} aria-pressed={grupo ? undefined : sel} onClick={alTocar}>
        {fondo ? <i className="rk-fo" style={{ backgroundImage: fondo }} aria-hidden="true" /> : null}
        <b className={f.p && f.p <= 3 ? 'rk-p' + f.p : ''}>{f.p || '–'}</b>
        <Quien f={f} t={48} />
        <span className="rk-no2">
          <span>{f.cc && !f.bd ? <Bandera cc={f.cc} /> : null}{f.nn}</span>
          <small className="rk-esq">{[f.sv && !f.cr ? siglaDe(f.sv) : '', !grupo && f.crew && c.liga.crewDe ? limpio((c.liga.crewDe(f) || {}).crew || '') : ''].filter(Boolean).join(', ')}</small>
          <small className="rk-mov">{r.m(f, c)}</small>
        </span>
        {w.map(([n, v], j) => <span key={n} className={'rk-colu' + (j === 2 ? ' rk-x3' : '')}>{v(f, c)}</span>)}
        <span className="rk-va">{r.v(f, c)}{chico ? <small>{chico}</small> : null}</span>
      </button>
      {children}
    </li>
  );
}

export default function Ranking({ liga, ruta, ir }) {
  usarCss('n-ranking', css);
  const partes = (ruta && ruta.partes) || [];
  const pag = (ruta && ruta.pagina) || 'ranking';
  const sub = pag === 'duelos' ? 'duelos' : pag === 'misiones' ? 'misiones' : String(partes[0] || 'temporada').toLowerCase();
  const pedido = DE_RUTA[sub] || 'tem';
  // `#/ranking/ligas` lleva a Ligas, como hoy
  useEffect(() => { if (sub === 'ligas') ir('ligas'); }, [sub]); // eslint-disable-line react-hooks/exhaustive-deps

  const dc = useMemo(() => quienMira(), []);
  const [miraF, miraEst] = useMira(liga, dc);
  const [mira, ponMira] = useState('');   // sin sesión: a quién elegiste mirar (no es entrar)
  const yoF = liga.yo || miraF || (mira ? liga.T[mira] : null) || null;
  const sesion = !!(liga.yo || (dc && dc.id));

  const svs = useMemo(() => {
    const n = {};
    (liga.d.tabla || []).forEach((f) => { if (f.osv && f.sv && !f.fc) n[f.sv] = (n[f.sv] || 0) + 1; });
    return Object.keys(n).sort((a, b) => n[b] - n[a]);
  }, [liga]);
  const ascSvs = useMemo(() => Object.keys((liga.d.ligas && liga.d.ligas.asc) || {}), [liga]);
  const paises = useMemo(() => Array.from(new Set((liga.d.tabla || []).map((f) => f.cc).filter(Boolean))).sort((a, b) => nombrePais(a).localeCompare(nombrePais(b), 'es')), [liga]);
  const [e, setE] = useState(() => ({ pm: 0, pais: '', svr: '', asv: '' }));
  const est = {
    pm: e.pm,
    pais: e.pais || (yoF && yoF.cc) || paises[0] || '',
    svr: svs.includes(e.svr) ? e.svr : (yoF && svs.includes(yoF.sv) ? yoF.sv : svs[0] || ''),
    asv: ascSvs.includes(e.asv) ? e.asv : ascSvs[0] || '',
  };

  const sem = useSemanas(true);
  const duelos = useDuelos(pedido === 'due', liga.d.sello);
  const [G, Gmal] = useGlobal(pedido === 'glo');
  const ligas = useLigas(pedido === 'asc', liga.d.sello);
  const fondos = useFondos();
  const angosto = useAngosto('(max-width: 900px)');

  const c = useMemo(() => {
    const dest = ((liga.d.ligas && liga.d.ligas.asc && liga.d.ligas.asc[est.asv]) || [])[1];
    const A = !ligas ? null : dest ? ((ligas.ligas || {})[dest] || {}).asc || null : (ligas.ascsv || {})[est.asv] || null;
    return { liga, sem, duelos: duelos || (liga.d.duelos || null), G, Gmal, ligas, A, e: est, pide: req(liga, 'competitivo') || 10,
      tiers: (liga.d.crews_tiers && liga.d.crews_tiers.nombres) || [] };
  }, [liga, sem, duelos, G, Gmal, ligas, est.pm, est.pais, est.svr, est.asv]); // eslint-disable-line react-hooks/exhaustive-deps

  const hay = (id) => !R[id].hay || R[id].hay(c);
  const rk = hay(pedido) ? pedido : 'tem';
  const r = R[rk];
  const L = useMemo(() => r.L(c), [r, c]);
  const tono = TONO[r.c];
  const g0 = de(r.g0, c);
  const yoK = g0 === 'crew' ? ((liga.crewDe && yoF && liga.crewDe(yoF)) || {}).clave || '' : g0 === 'pais' ? (yoF && yoF.cc) || '' : (yoF && yoF.k) || '';

  // los cuatro de arriba: quién va primero en cada uno (el Global no se baja para esto)
  const primeros = useMemo(() => {
    const o = {};
    CUATRO.forEach((id) => { if (id !== 'glo' && (!R[id].hay || R[id].hay(c))) o[id] = reyes(R[id].L(c))[0] || null; });
    return o;
  }, [c]);

  // la tabla: buscar, filtrar, cuántas se ven y a quién tocaste
  const [bus, setBus] = useState('');
  const [fsv, setFsv] = useState('');
  const [fcc, setFcc] = useState('');
  const [tope, setTope] = useState(20);
  const [sel, setSel] = useState('');
  const [cuenta, setCuenta] = useState(false);
  const [luz, setLuz] = useState(false);
  const lista = useRef(null);
  useEffect(() => { setBus(''); setFsv(''); setFcc(''); setTope(20); setSel(''); setCuenta(false); }, [rk, est.pm, est.pais, est.svr, est.asv]);
  const personas = !g0 && rk !== 'glo';
  const conSv = personas && rk !== 'ser' && rk !== 'asc' && L.some((f) => f.sv);
  const conCc = (personas || rk === 'glo') && !(rk === 'pai') && L.some((f) => f.cc);
  const t = norm(bus.trim());
  const vis = L.filter((f) => (!t || norm(f.nn).includes(t)) && (!fsv || f.sv === fsv) && (!fcc || f.cc === fcc));
  const sinFiltro = !t && !fsv && !fcc;
  const iYo = yoK ? vis.findIndex((f) => f.k === yoK) : -1;
  const ver = vis.slice(0, tope);
  const corte = sinFiltro && r.corte ? r.corte(c) : null;
  const corteK = corte ? (reyes(L)[corte[0] - 1] || {}) : null;
  const w = de(r.w, c);
  const u = de(r.u, c);
  const yoFila = yoF && liga.T[yoF.k] ? liga.T[yoF.k] : yoF;
  const selF = sel ? L.find((f) => idDe(f) === sel) : null;
  const svsTabla = useMemo(() => Array.from(new Set(L.map((f) => f.sv).filter(Boolean))).sort((a, b) => siglaDe(a).localeCompare(siglaDe(b), 'es')), [L]);
  const ccTabla = useMemo(() => Array.from(new Set(L.map((f) => f.cc).filter(Boolean))).sort((a, b) => nombrePais(a).localeCompare(nombrePais(b), 'es')), [L]);

  const irAMiFila = () => {
    setBus(''); setFsv(''); setFcc('');
    const i = L.findIndex((f) => f.k === yoK);
    if (i < 0) return;
    if (i >= tope) setTope(Math.ceil((i + 1) / 20) * 20);
    setLuz(true);
    setTimeout(() => {
      const li = lista.current && lista.current.querySelector('.rk-mia');
      if (li && li.scrollIntoView) li.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }, 60);
    setTimeout(() => setLuz(false), 2000);
  };
  const elegir = (id) => ir('ranking/' + RUTA[id]);
  const tocar = (f) => {
    if (f.bd || f.cr || !liga.T[f.k]) { if (destino(f)) ir(destino(f)); return; }
    setSel(sel === idDe(f) ? '' : idDe(f));
  };
  const fondoDe = (f) => {
    if (!personas || !f.k || !fondos) return '';
    return fondoPropio(fondos[f.k], 'fila', { cc: f.cc, sv: f.sv, cw: liga.crewDe ? liga.crewDe(f) : null }) || '';
  };

  // 🎯 las misiones de la semana siguen abriendo en su dirección de siempre: la vista es la de hoy
  if (sub === 'misiones') {
    return (
      <div className="rk-pag">
        <section {...ver('misiones')} className="rk-es rk-solo-m" style={{ '--k': TONO.v[0], '--kt': TONO.v[1] }}>
          <div className="rk-an">
            <div className="rk-fil2"><h1 className="rk-gr">Misiones de la semana</h1><button type="button" className="rk-lk" onClick={() => ir('ranking')}>Ver el Ranking</button></div>
            {liga.d.mis ? <Misiones liga={liga} /> : <Vacio titulo="Todavía no hay misiones" texto="Son cinco por semana, las mismas para todos, y se cumplen compitiendo." />}
          </div>
        </section>
      </div>
    );
  }
  if (sub === 'ligas') return null;

  const cargando = r.carga && r.carga(c);
  const R0 = reyes(L);
  const expl = !cargando && R0.length ? r.e(R0, c) : '';
  const como = de(r.h, c) || [];
  const vacioTx = !L.length ? (cargando ? 'Cargando…' : (r.vacio && r.vacio(c)) || 'Todavía no hay nadie en este ranking.') : '';

  return (
    <div className="rk-pag" style={{ '--k': tono[0], '--kt': tono[1] }}>
      <section className="rk-es" style={{ '--rk-papel': fondoCss(liga, 'papel2') }}>
        {escena(liga, 'escena') ? <img className="rk-fd" src={escena(liga, 'escena')} alt="" onError={(ev) => { ev.currentTarget.hidden = true; }} /> : null}
        <div className="rk-an">
          <div className="rk-el" role="group" aria-label="Los cuatro rankings principales">
            {CUATRO.filter(hay).map((id) => {
              const x = R[id], p = primeros[id];
              return (
                <button key={id} type="button" aria-pressed={id === rk} onClick={() => elegir(id)} style={{ '--k': TONO[x.c][0], '--kt': TONO[x.c][1] }}>
                  <b className="rk-gr">{x.t}</b>
                  <small>{p ? 'Va primero ' + p.nn : x.s}</small>
                  {p ? <i><Quien f={p} t={56} /></i> : null}
                </button>
              );
            })}
          </div>
          <div className="rk-ma" role="group" aria-label="Más rankings">
            {MAS.filter(hay).map((id) => <button key={id} type="button" aria-pressed={id === rk} onClick={() => elegir(id)}>{R[id].t}</button>)}
          </div>
          <div className="rk-grd">
            <div className={'rk-pr' + (cuenta ? ' rk-ab' : '')}>
              <h1 className="rk-gr">{de(r.q, c)}</h1>
              {rk === 'pai' ? (
                <div className="rk-pk">
                  <div className="rk-sg" role="group" aria-label="Qué comparar">
                    <button type="button" aria-pressed={!est.pm} onClick={() => setE(Object.assign({}, e, { pm: 0 }))}>Entre países</button>
                    <button type="button" aria-pressed={!!est.pm} onClick={() => setE(Object.assign({}, e, { pm: 1 }))}>Dentro de uno</button>
                  </div>
                  {est.pm ? (
                    <label className="rk-se"><span className="rk-ocu">Qué país</span>
                      <select value={est.pais} onChange={(ev) => setE(Object.assign({}, e, { pais: ev.target.value }))}>{paises.map((cc) => <option key={cc} value={cc}>En {nombrePais(cc)}</option>)}</select></label>
                  ) : null}
                </div>
              ) : null}
              {rk === 'ser' && svs.length ? (
                <label className="rk-se rk-sc"><span className="rk-ocu">Qué servidor</span>
                  <select value={est.svr} onChange={(ev) => setE(Object.assign({}, e, { svr: ev.target.value }))}>{svs.map((s) => <option key={s} value={s}>En {siglaDe(s)}</option>)}</select></label>
              ) : null}
              {rk === 'asc' && ascSvs.length > 1 ? (
                <label className="rk-se rk-sc"><span className="rk-ocu">De qué servidor</span>
                  <select value={est.asv} onChange={(ev) => setE(Object.assign({}, e, { asv: ev.target.value }))}>
                    {ascSvs.map((s) => <option key={s} value={s}>{siglaDe(s)}: {liga.d.ligas.asc[s][0]}</option>)}</select></label>
              ) : null}
              {expl ? <p>{expl}</p> : null}
              {como.length ? <h2 className="rk-cc0">Cómo se cuenta</h2> : null}
              {como.length ? <ul className={cuenta ? 'rk-ve' : ''}>{como.map((x) => <li key={x}>{x}</li>)}</ul> : null}
              {como.length ? <div className="rk-pi"><button type="button" className="rk-lk rk-cb" aria-expanded={cuenta} onClick={() => setCuenta(!cuenta)}>{cuenta ? 'Listo' : '¿Cómo se cuenta?'}</button></div> : null}
              {rk === 'ser' && est.svr ? <div className="rk-svl"><Escudo sv={est.svr} t={44} /><button type="button" className="rk-lk" onClick={() => ir('sv/' + encodeURIComponent(siglaDe(est.svr)))}>Ver {siglaDe(est.svr)}</button></div> : null}
            </div>
            {R0.length ? <Podio key={rk + est.pm + est.pais + est.svr + est.asv} r={r} c={c} L={L} ir={ir} /> : <div className="rk-po rk-po0"><p>{vacioTx}</p></div>}
            {!cargando ? <Pelea r={r} c={c} L={L} yoK={yoK} mira={!liga.yo && !miraF && mira ? mira : ''} ponMira={ponMira} miraEst={miraEst} sesion={sesion} ir={ir} irAMiFila={irAMiFila} /> : null}
          </div>
        </div>
      </section>

      <Cambios key={'c' + rk} r={r} c={c} L={L} ir={ir} />

      <section className="rk-ta" style={{ '--rk-muro': fondoCss(liga, 'muro') }}>
        <div className="rk-an">
          <div className="rk-fil2"><h2>{rk === 'ser' ? 'La tabla de ' + siglaDe(est.svr) : rk === 'pai' && est.pm ? 'La tabla de ' + nombrePais(est.pais) : 'La tabla'}</h2>
            {L.length ? <p className="rk-ac0"><span>{pl(L.length, de(r.g0, c) === 'crew' ? 'crew' : de(r.g0, c) === 'pais' ? 'país' : 'rapero', de(r.g0, c) === 'pais' ? 'países' : undefined)}</span></p> : null}</div>
          {L.length ? (
            <div className={'rk-fi' + (conSv || conCc ? '' : ' rk-no')}>
              <label className="rk-bu"><span className="rk-ocu">Buscar en la tabla</span><input value={bus} onChange={(ev) => { setBus(ev.target.value); setTope(20); }} placeholder="Busca un nombre" autoComplete="off" /></label>
              {conSv ? (
                <label className="rk-se"><span className="rk-ocu">Servidor</span>
                  <select value={fsv} onChange={(ev) => { setFsv(ev.target.value); setTope(20); }}><option value="">Todos los servidores</option>{svsTabla.map((s) => <option key={s} value={s}>{siglaDe(s)}</option>)}</select></label>
              ) : null}
              {conCc ? (
                <label className="rk-se"><span className="rk-ocu">País</span>
                  <select value={fcc} onChange={(ev) => { setFcc(ev.target.value); setTope(20); }}><option value="">Todos los países</option>{ccTabla.map((cc) => <option key={cc} value={cc}>{nombrePais(cc)}</option>)}</select></label>
              ) : null}
              <button type="button" className="rk-mi" disabled={!(yoK && L.some((f) => f.k === yoK))} onClick={irAMiFila}>Ir a mi puesto</button>
            </div>
          ) : null}
          <div className="rk-do">
            <div>
              {ver.length ? (
                <div className="rk-ca" aria-hidden="true"><span>#</span><span>{g0 === 'crew' ? 'Crew' : g0 === 'pais' ? 'País' : 'Rapero'}</span>{w.map(([n], j) => <span key={n} className={j === 2 ? 'rk-x3' : ''}>{n}</span>)}<span>{u}</span></div>
              ) : null}
              <ol className={'rk-li' + (luz ? ' rk-luz' : '')} ref={lista}>
                {ver.map((f, i) => {
                  const k = idDe(f);
                  const abierta = sel === k;
                  return (
                    <Fila key={k} r={r} c={c} f={f} i={i} w={w} mia={!!yoK && f.k === yoK} sel={abierta} alTocar={() => tocar(f)} fondo={fondoDe(f)}>
                      {abierta && angosto && selF ? <CaraACara c={c} f={selF} yo={yoFila} ir={ir} carta={de(r.carta, c)} /> : null}
                      {corteK && corteK === f ? (
                        <button type="button" className="rk-cor2" disabled={!corte[2]} onClick={() => ir(corte[2])}>{corte[1]}<span>los {corte[0]} primeros</span></button>
                      ) : null}
                    </Fila>
                  );
                })}
              </ol>
              {!ver.length ? <p className="rk-no0" role="status">{vacioTx || (t ? 'No hay nadie con «' + bus.trim() + '» en esta tabla.' : 'Nadie con ese filtro.')}
                {!sinFiltro ? <button type="button" className="rk-lk" onClick={() => { setBus(''); setFsv(''); setFcc(''); }}>Quitar filtros</button> : null}</p> : null}
              {iYo >= tope ? <p className="rk-no0">Tu fila está más abajo, en el puesto {vis[iYo].p}. <button type="button" className="rk-lk" onClick={irAMiFila}>Ir a mi puesto</button></p> : null}
              {vis.length > tope ? <div className="rk-vm"><Boton tono="b" onClick={() => setTope(tope + 20)}>Ver más</Boton></div> : null}
              {r.pie && L.length ? <p className="rk-pie">{r.pie}</p> : null}
            </div>
            {!angosto && personas && ver.length ? (
              <aside aria-label="Cara a cara" aria-live="polite">
                {selF || ver.find((x) => !yoFila || x.k !== yoFila.k) ? <CaraACara c={c} f={selF || ver.find((x) => !yoFila || x.k !== yoFila.k)} yo={yoFila} ir={ir} carta={de(r.carta, c)} />
                  : <div className="rk-co rk-co0"><h3>Cara a cara</h3><p>Toca a alguien de la tabla{yoFila ? ' y lo ves contra ti, número por número.' : ' y ves sus números.'}</p></div>}
              </aside>
            ) : null}
          </div>
        </div>
      </section>

      <QueDice c={c} yo={yoFila && liga.T[yoFila.k] ? yoFila : null} ir={ir} />
    </div>
  );
}
