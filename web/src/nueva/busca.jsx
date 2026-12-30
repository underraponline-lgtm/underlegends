// 🔎 LA LUPA (28/12/2026): lo mismo que encuentra la de siempre (web/src/arriba.jsx) con la forma de la página nueva. Todos los que
// tienen perfil y no sólo los 200 de la tabla, sus akas, el Ranking global, servidores, países, crews, competencias, páginas,
// eventos, videos y publicaciones. Los índices grandes se bajan la primera vez que se escribe: quien no busca no los paga.
import { useEffect, useMemo, useRef, useState } from 'react';
import { bajarClips, bajarGlobal, bajarHistoria, clipsListos, globalListo, historiaLista, indiceCompetencias } from '../global_datos.js';
import { limpio, norm, siglaDe, utc } from '../liga.js';
import { EscudoCrew } from './paginas/comunidad_util.jsx';
import { Bandera, Cara, Escudo } from './piezas.jsx';
import { bajarPlazas, plazasListas } from './plazas_datos.js';

const W = typeof window !== 'undefined' ? window : {};
const TIPOS = { r: 0, g: 0.5, sv: 1, pais: 2, crew: 3, comp: 3.5, pag: 4, ev: 5, pz: 5.5, vid: 6, pub: 7 };
// los filtros del artifact: qué tipos entran en cada uno
const CH = [['', 'Todo'], ['r', 'Raperos'], ['c', 'Servidores y crews'], ['e', 'Eventos']];
const EN = { r: ['r', 'g'], c: ['sv', 'crew'], e: ['ev', 'comp', 'pz'] };
const DE = { pro: 'Pro', plaza: 'Under', liga: 'Liga' };
const PUB = { campeon: 'Campeón', podio: 'Podio', rango: 'Rango nuevo', tarjeta: 'Tarjeta nueva', racha: 'Racha', caza: 'Caza', duelo: 'Duelo', clip: 'Video', liga: 'Liga', promo: 'Promoción' };
const junto = (s) => norm(s).replace(/[^\p{L}\p{N}]/gu, '');
const NOMBRES = (d) => { const o = {}; ((d && d.plazas) || []).forEach((p) => { o[p.ig] = p; }); return o; };
let paises = null;
const nomPais = (cc) => { try { paises = paises || new Intl.DisplayNames(['es'], { type: 'region' }); return paises.of(String(cc).toUpperCase()); } catch (e) { return ''; } };

/** Trae `pide()` la primera vez que hay algo escrito */
function useAl(hay, pide, listo) {
  const [d, setD] = useState(listo || null);
  useEffect(() => {
    if (d || !hay) return undefined;
    let vivo = true;
    Promise.resolve(pide()).then((x) => { if (vivo) setD(x || {}); }, () => { if (vivo) setD({}); });
    return () => { vivo = false; };
  }, [hay, d]); // eslint-disable-line react-hooks/exhaustive-deps
  return d;
}
/** Quién es ese nombre, entre todos los que tienen perfil: `{k, n}` o null */
export const quienEs = (liga, nombre) => {
  const f = liga.fila(nombre);
  if (f && f.k) return Promise.resolve({ k: f.k, n: limpio(f.n) });
  const j = junto(nombre);
  return Promise.resolve(j && W.perfiles ? W.perfiles() : null).then((d) => {
    const L = Object.entries((d && d.p) || {}).filter(([, v]) => v && v.f && junto(v.f.n) === j);
    if (L.length === 1) return { k: L[0][0], n: limpio(L[0][1].f.n) };
    // dos con el mismo nombre: sólo si uno está escrito tal cual
    const x = L.filter(([, v]) => limpio(v.f.n) === limpio(nombre));
    return x.length === 1 ? { k: x[0][0], n: limpio(x[0][1].f.n) } : null;
  }).catch(() => null);
};

export default function Buscar({ liga, ir, cerrar, menu }) {
  const [q, setQ] = useState(''), [ch, setCh] = useState('');
  const caja = useRef(null);
  useEffect(() => { const t = setTimeout(() => { if (caja.current) caja.current.focus(); }, 60); return () => clearTimeout(t); }, []);
  const hay = q.trim().length >= 2;
  const perf = useAl(hay, () => (W.perfiles ? W.perfiles() : null)), glob = useAl(hay, bajarGlobal, globalListo()), hist = useAl(hay, bajarHistoria, historiaLista()), clips = useAl(hay, bajarClips, clipsListos());
  const plz = useAl(true, bajarPlazas, plazasListas());
  // todo lo que se puede encontrar, armado una vez: `[tipo, nombre, lo que se lee abajo, ruta, extra, otras palabras]`
  const todo = useMemo(() => {
    const out = [], aka = {}, ya = new Set(), nom = new Map();
    Object.entries(liga.d.alias || {}).forEach(([a, k]) => { (aka[k] = aka[k] || []).push(a); });
    const rap = (k, f) => { if (!f || !f.n || ya.has(k)) return; ya.add(k); out.push(['r', limpio(f.n), (f.cc && nomPais(f.cc)) || (f.pos ? 'Puesto ' + f.pos : ''), 'r/' + encodeURIComponent(k), { k, cc: f.cc }, aka[k]]); };
    (liga.d.tabla || []).forEach((f) => rap(f.k, f));
    Object.entries((perf && perf.p) || {}).forEach(([k, v]) => rap(k, v && v.f));
    const G = (glob && Array.isArray(glob.g) && glob.g) || [], vis = new Set();
    const vid = (id, n, sub, mas) => { if (id && n && !vis.has(id)) { vis.add(id); out.push(['vid', limpio(n), sub, 'videos/' + id, { vid: id }, mas]); } };
    G.forEach((g) => { if (g && g.k) nom.set(g.k, limpio(g.n)); });
    G.forEach((g, i) => {
      if (!g || !g.k || !g.n) return;
      if (!((g.lg || g.esc === 'liga') && liga.quien(g.n, g.lg))) out.push(['g', limpio(g.n), [DE[g.esc] || '', g.p > 0 ? 'puesto ' + (i + 1) + ' del Ranking Global' : 'Ranking Global'].filter(Boolean).join(', '), 'global/' + encodeURIComponent(g.k), { k: g.k, cc: g.cc, ft: g.ft }]);
      (g.vs || []).forEach((v) => vid(v[0], v[3] || nom.get(g.k), 'Short', [nom.get(g.k)].concat((v[2] || []).map((k) => nom.get(k)))));
    });
    ((clips && clips.c) || []).forEach(([id, ci, ks, t]) => vid(id, t, 'Video, ' + ((clips.cs || [])[ci] || ''), (ks || []).map((k) => nom.get(k))));
    G.forEach((g) => (g.v || []).forEach((v) => { if (!v[4]) { const e = limpio(((glob.ev || [])[v[1]] || [])[1] || ''); vid(v[0], nom.get(g.k) + ' vs ' + String(v[2] || '').toUpperCase(), 'Batalla' + (e ? ', ' + e : ''), [e]); } }));
    Object.values(liga.svs || {}).forEach((x) => out.push(['sv', limpio(x.nombre || siglaDe(x.sv)), 'Servidor', 'sv/' + encodeURIComponent(siglaDe(x.sv)), { sv: x.sv }, [siglaDe(x.sv), x.sv]]));
    (liga.d.paises || []).forEach((p) => { const n = p.n && nomPais(p.cc); if (n) out.push(['pais', n, 'País', 'pais/' + p.cc, { cc: p.cc }]); });
    (liga.d.crews || []).forEach((c) => out.push(['crew', limpio(c.crew), 'Crew', 'crew/' + encodeURIComponent(c.clave || c.crew), { crew: c }]));
    if (hist && hist.p && glob && glob.g) Object.values(indiceCompetencias(hist, glob)).forEach((c) => { if (c.tit.length || c.ev.length) out.push(['comp', c.n, 'Competencia', 'competencia/' + c.id, {}]); });
    const pg = new Set();
    menu.forEach(([n, r, sub]) => [[n, r]].concat(sub || []).forEach(([t, ruta, d]) => { if (!pg.has(t + ruta)) { pg.add(t + ruta); out.push(['pag', t, d && d.length > 4 ? d : 'Página', ruta, {}, t === n ? null : [n + ' ' + t]]); } }));
    const evs = new Set();
    (liga.proximos ? liga.proximos() : []).concat((liga.d.calendario || []).map((c) => ({ nombre: c.n, sv: c.sv, cuando: c.jugado ? '' : c.t }))).forEach((e) => {
      const n = limpio(e.nombre || ''), id = (e.sv || '') + '|' + norm(n);
      if (n && !evs.has(id)) { evs.add(id); const viene = e.cuando && utc(e.cuando) > liga.ahora - 2 * 36e5; out.push(['ev', n, viene ? 'Evento, ' + liga.dia(e.cuando).replace(' · ', ', ') : 'Evento de ' + siglaDe(e.sv), 'eventos', { sv: e.sv, viene }]); }
    });
    // las plazas: primero las que tienen fecha, con su día; las demás, con su ciudad
    const PZ = NOMBRES(plz), con = new Set();
    ((plz && plz.eventos) || []).forEach((e) => {
      const p = PZ[e.ig];
      if (!p || con.has(e.ig)) return;
      con.add(e.ig);
      const d = liga.fechaLarga(e.fecha + 'T17:00:00Z').replace(/ de [a-záéíóú]+$/, (x) => (Math.abs(utc(e.fecha + 'T17:00:00Z') - liga.ahora) < 7 * 864e5 ? '' : x));
      out.push(['pz', limpio(p.nombre), 'Plaza, ' + d, 'plazas/' + encodeURIComponent(e.ig), { lo: p.logo, km: plz.geo && typeof p.km === 'number' ? p.km : null }, [p.ciudad, e.ig]]);
    });
    ((plz && plz.plazas) || []).forEach((p) => { if (!con.has(p.ig)) out.push(['pz', limpio(p.nombre), 'Plaza, ' + [p.ciudad, nomPais(p.cc)].filter(Boolean).join(', '), 'plazas/' + encodeURIComponent(p.ig), { lo: p.logo }, [p.ciudad, p.ig]]); });
    (liga.muro || []).forEach((it) => {
      if (!it || !it.id || !PUB[it.tipo]) return;
      const ns = (Array.isArray(it.quien) ? it.quien : []).map((y) => limpio(Array.isArray(y) ? y[0] : y)).filter(Boolean);
      out.push(['pub', ns.length ? PUB[it.tipo] + ': ' + ns.slice(0, 3).join(', ') : PUB[it.tipo], limpio(it.ev || it.nombre || '') || 'Publicación', 'publicaciones/' + it.id, {}, ns]);
    });
    return out.map((x) => ({ x, f: [norm(x[1]).trim(), junto(x[1])], o: (x[5] || []).filter(Boolean).map((y) => [norm(y).trim(), junto(y)]) }));
  }, [liga, perf, glob, hist, clips, menu, plz]);
  // sin escribir nada: lo tuyo y lo de hoy
  const tuyo = useMemo(() => {
    const L = [], pon = (f) => { const x = todo.find((y) => f(y.x)); if (x && !L.includes(x.x)) L.push(x.x); };
    pon((x) => x[0] === 'ev' && x[4].viene);
    const yo = liga.yo, of = liga.oficiales(), i = yo ? of.findIndex((f) => f.k === yo.k) : -1;
    const gente = (liga.sigue || []).slice(0, 3).concat(i < 0 ? of.slice(0, 3).map((f) => f.k) : [of[i - 1], of[i + 1], of[i - 2]].filter(Boolean).map((f) => f.k));
    [...new Set(gente)].filter((k) => !yo || k !== yo.k).slice(0, L.length ? 3 : 4).forEach((k) => pon((x) => x[0] === 'r' && x[4].k === k));
    const c = yo ? liga.crewDe(yo) : null, sv = (W.MISV && W.MISV.sv) || (yo && yo.sv);
    if (c) pon((x) => x[0] === 'crew' && x[1] === limpio(c.crew));
    // una plaza con fecha cerca de ti; si no hay, tu servidor
    pon((x) => x[0] === 'pz' && x[4].km != null && x[4].km <= 300);
    if (L.length < 6 && sv) pon((x) => x[0] === 'sv' && x[4].sv === sv);
    return L.slice(0, 6);
  }, [todo, liga]);
  const res = useMemo(() => {
    const t = norm(q).trim(), j = junto(q);
    const M = ch ? todo.filter((y) => EN[ch].includes(y.x[0])) : todo;
    if (t.length < 2) return ch ? M.slice(0, 8).map((y) => y.x) : tuyo;
    // igual, empieza así, lo trae adentro; y todo junto («lildrako» encuentra a «Lil Drako»), un poquito después
    const nota = ([n, c]) => Math.min(n === t ? 0 : n.startsWith(t) ? 1 : n.includes(t) ? 2 : 9, j.length < 2 ? 9 : c === j ? 0.25 : c.startsWith(j) ? 1.25 : c.includes(j) ? 2.25 : 9);
    const L = [];
    M.forEach((r) => {
      const v = r.x[0] === 'vid' || r.x[0] === 'pub' || r.x[0] === 'ev' ? 0.5 : 0, p = Math.min(nota(r.f), ...r.o.map((y) => nota(y) + 0.5));
      if (p < 9) L.push({ p: p + v, x: r.x });
    });
    L.sort((a, b) => a.p - b.p || TIPOS[a.x[0]] - TIPOS[b.x[0]] || a.x[1].length - b.x[1].length);
    // videos y publicaciones van con tope aparte: «mecha» trae decenas y se comían los lugares de la gente
    const m = (x) => x.x[0] === 'vid' || x.x[0] === 'pub', G = L.filter((x) => !m(x)).slice(0, 12);
    return G.concat(L.filter(m).slice(0, Math.max(4, 12 - G.length))).map((y) => y.x);
  }, [q, ch, todo, tuyo]);
  const va = (r) => { cerrar(); ir(r); };
  const ico = ([t, n, , , e]) => (t === 'r' ? <Cara k={e.k} n={n} t={54} /> : t === 'g' ? (e.ft ? <img className="nv-cara" src={e.ft} alt="" loading="lazy" onError={(z) => { z.currentTarget.src = '/ul-192.webp'; }} /> : <Cara k={e.k} n={n} t={54} />)
    : e.sv ? <Escudo sv={e.sv} t={54} /> : e.crew ? <EscudoCrew logo={e.crew.logo} nombre={n} sigla={e.crew.sigla} className="bu-cr" />
      : t === 'pz' && e.lo && liga.d.r2 ? <img className="nv-cara" src={liga.d.r2 + '/' + e.lo} alt="" loading="lazy" onError={(z) => { z.currentTarget.src = '/ul-blanco.png'; }} /> : t === 'pais' && e.cc ? <Bandera cc={e.cc} className="bu-pa" /> : t === 'vid' ? <img src={'https://i.ytimg.com/vi/' + e.vid + '/default.jpg'} alt="" className="cua2" loading="lazy" /> : <img src="/ul-blanco.png" alt="" className="cua2" loading="lazy" />);
  return (
    <div id="h-bus">
      <form id="bfo" role="search" onSubmit={(e) => { e.preventDefault(); if (res[0]) va(res[0][3]); }}>
        <label className="ocu" htmlFor="bin">Qué buscas</label>
        <input id="bin" ref={caja} type="text" inputMode="search" placeholder="Busca o pregunta" autoComplete="off" enterKeyHint="search" value={q} onChange={(e) => setQ(e.target.value)} />
      </form>
      <div className="chi" id="chi" role="group" aria-label="Filtrar">{CH.map(([k, t]) => <button key={k} type="button" aria-pressed={ch === k} onClick={() => setCh(k)}>{t}</button>)}</div>
      <button type="button" className="bul" onClick={() => { const t = q.trim(); cerrar(); setTimeout(() => W.dispatchEvent(new CustomEvent('lg:ulaya', { detail: t })), 0); }}>
        <img src="/pj/ulaya.webp" alt="" width="48" height="48" /><span><b>Pregúntale a ULAYA</b><small>{q.trim() ? '«' + q.trim() + '»' : 'Si tienes una duda, ella te contesta'}</small></span></button>
      <p className="gra" id="bno" role="status">{!hay ? (ch || !res.length ? '' : 'Lo tuyo y lo de hoy') : res.length ? '' : perf ? 'No hay nada con «' + q.trim() + '». Prueba con menos letras.' : 'Buscando…'}</p>
      <ul id="bre">{res.map((x) => (
        <li key={x[0] + x[3] + x[1]}><button type="button" className="fi" onClick={() => va(x[3])}>
          {ico(x)}<span><b>{x[1]}</b>{x[2]}</span>
        </button></li>
      ))}</ul>
    </div>
  );
}
