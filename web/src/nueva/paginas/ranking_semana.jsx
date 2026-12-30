// 🏆 LA FRANJA BLANCA DEL RANKING: «Lo que cambió desde el lunes», «También se movieron» y los Batacazos. Es `semana()` del
// artifact (ranking.html), con sus mismas piezas y clases; los datos son los de hoy:
//  · lo sumado en la semana, de `/api/semanas` (lo trae ranking.jsx en `c.sem`); el lunes de cada uno es `pts − lo de la semana`
//  · los puestos que se movieron (`mv`), sólo en la Temporada
//  · los batacazos, de `/api/competencias` (`mini` → `batacazo`: `[ganador, perdedor, chance, n.º de evento]`), y el nombre y
//    la fecha de ese evento, de `/api/perfiles` (`e[n]`)
//  · las cacerías, de `liga.d.mw.b[].c.por`
// ⚠️ Fuera de la Temporada no hay foto del lunes (nadie la guarda): ahí sólo van las peleas más cerradas, que salen de hoy.
import { useState } from 'react';
import { esSinTitulo, limpio, num } from '../../liga.js';
import { Carta, Quien, cartaDe, coma, de, destino, diaMes, idDe, reyes, semDe } from './ranking_util.jsx';

// el valor de hoy de cada ranking, para medir quién está más cerca de quién
const HOY = { tem: (f) => f.pts || 0, com: (f) => f.sc || 0, elo: (f) => f.elo || 0, due: (f) => f.g || 0, rac: (f) => (f.rch || [0, 0])[1] || 0,
  act: (f) => (f.ev || 0) + (f.lg || 0) + ((f.du || [0, 0])[1] || 0), ser: (f) => f.osv || 0, cre: (f) => f.pts || 0, pai: (f) => f.pts || 0,
  asc: (f) => f.pa || 0, caz: (f) => f.cz || 0, glo: (f) => f.pg || 0, lig: (f) => f.lw || 0 };
const UN = (b, z, prom) => ({ elo: ' de ELO', com: ' de Score', due: z === 1 ? ' duelo' : ' duelos', rac: '', act: '', ser: ' de OVR', lig: z === 1 ? ' ganada' : ' ganadas' })[b] ?? (prom ? ' de promedio' : ' puntos');

// la tarjeta chica de alguien; sin tarjeta, su cara (`chica()` del artifact)
function Chica({ liga, f, carta, cls = '' }) {
  const cual = !f.bd && !f.cr ? cartaDe(f, carta) : '';
  if (cual) return <Carta liga={liga} k={f.k} carta={cual} chica className={cls || undefined} />;
  return <Quien f={f} cls={'zgr' + (cls ? ' ' + cls : '')} />;
}

export default function Semana({ r, rk, c, L, ir, C, perf }) {
  const [pag, setPag] = useState(0);
  const liga = c.liga;
  const g0 = de(r.g0, c);
  const base = rk === 'pai' && c.e.pm ? c.e.pcat : rk;
  const carta = de(r.carta, c);
  const X0 = reyes(L);
  const va = (f) => 'va ' + f.p + (rk === 'cre' ? '.ª' : '.º');
  // el lunes: sólo se sabe en la Temporada (los puntos de hoy menos los de la semana)
  // y en las ligas, donde cada batalla trae su día (ranking_ligas.js)
  const lg = rk === 'lig' ? c.lunLig : null, unaLiga = rk === 'lig' && c.e.lg;
  const conLunes = base === 'tem' ? !!(c.sem && c.sem.g) : !!lg && !unaLiga;
  const suma = (f) => (lg ? lg.sem[f.kk] || 0 : semDe(c.sem, f.k)), hoy = (f) => (lg ? f.lw || 0 : f.pts || 0);
  const X = X0.map((f) => ({ f, a: conLunes ? hoy(f) - suma(f) : null, g: conLunes ? suma(f) : 0 }));
  if (conLunes) {
    const V = X.filter((x) => x.a > 0).sort((x, y) => y.a - x.a || x.f.p - y.f.p);
    V.forEach((x, i) => { x.i = i + 1; });
    X.forEach((x) => {
      x.nu = !x.a && (lg ? x.g : x.f.pts || 0) > 0;
      x.d = rk === 'tem' ? x.f.mv || 0 : x.i ? x.i - x.f.p + X.filter((y) => !y.i && y.f.p < x.f.p).length : 0;
    });
  } else X.forEach((x) => { x.d = 0; x.nu = false; });

  const U = [], us = new Set();
  const mete = (f, t, s, o) => {
    if (U.length > 2 || !f || us.has(idDe(f)) || (o && us.has(idDe(o)))) return;
    us.add(idDe(f)); if (o) us.add(idDe(o));
    U.push([f, t, s, o]);
  };
  if (unaLiga && lg) lg.ult(c.e.lg).forEach((b) => mete(X0.find((f) => f.kk === b.w) || Object.assign({}, liga.T[b.kw] || {}, { kk: b.w, nn: b.nw }), 'Le ganó a ' + b.nl, <span><b>{b.nw}</b>{', ' + diaMes(new Date(b.t).toISOString())}</span>));
  if (conLunes) {
    const s = X.filter((x) => x.d > 0).sort((a, b) => b.d - a.d || a.f.p - b.f.p)[0];
    if (s) mete(s.f, 'Subió ' + s.d + (s.d === 1 ? ' puesto' : ' puestos'), <span><b>{s.f.nn}</b>{' ya ' + va(s.f)}</span>);
    const m = X.filter((x) => x.g > 0 && !us.has(idDe(x.f))).sort((a, b) => b.g - a.g || a.f.p - b.f.p)[0];
    if (m) {
      const mas = !X.some((x) => us.has(idDe(x.f)) && x.g > m.g);
      mete(m.f, '+' + num(m.g) + (lg ? (m.g === 1 ? ' ganada' : ' ganadas') : ' puntos'), <span><b>{m.f.nn}</b>{lg ? ' sumó en su liga' : mas ? ' fue quien más sumó' : ' ya ' + va(m.f)}</span>);
    }
    const n = X.filter((x) => x.nu && !us.has(idDe(x.f)))[0];
    if (n) mete(n.f, 'Recién entra', <span><b>{n.f.nn}</b>{' y ya ' + va(n.f)}</span>);
    const p = X.filter((x) => x.d > 0 && x.i && x.f.p < X.length && !us.has(idDe(x.f)))
      .map((x) => [x, X.find((y) => y.f.p > x.f.p && y.i && y.i < x.i)]).filter((y) => y[1])[0];
    if (p) mete(p[0].f, 'Pasó a ' + p[1].f.nn, <span><b>{p[0].f.nn}</b>{' ahora ' + va(p[0].f)}</span>, p[1].f);
  }
  if (base !== 'pod' && HOY[base]) {
    const h = HOY[base], prom = rk === 'pai' && !c.e.pm && c.e.pcat !== 'tem';
    const dc = base === 'com' || base === 'glo' || (rk === 'pai' && !c.e.pm && (c.e.pcat === 'com' || c.e.pcat === 'glo')) ? 1 : 0;
    const G = X.slice(0, 40).map((x, i) => (i ? [X[i - 1].f, x.f, h(X[i - 1].f) - h(x.f)] : null)).filter(Boolean)
      .filter((z) => (dc ? z[2] >= 0.05 : z[2] >= 1)).sort((a, b) => a[2] / (h(a[0]) || 1) - b[2] / (h(b[0]) || 1));
    G.forEach(([a, b, z]) => mete(a, 'Los ' + (Number(z.toFixed(dc)) === 1 ? 'separa ' : 'separan ') + (dc ? coma(z) : num(z)) + UN(base, z, prom),
      <span><b>{a.nn}</b>{' va ' + a.p + '.º y '}<b>{b.nn}</b>{' ' + b.p + '.º'}</span>, b));
  }
  if (!X.length) return null;

  // una sola línea; «Ver otros» trae a los que siguen en el mismo sitio
  const Y = X.filter((x) => x.d && !us.has(idDe(x.f))).sort((a, b) => Math.abs(b.d) - Math.abs(a.d) || a.f.p - b.f.p).slice(0, 24);
  const w = typeof window !== 'undefined' ? window.innerWidth : 1366;
  const por = w > 1240 ? 6 : w > 1000 ? 5 : w > 740 ? 3 : 6;
  const pgs = Math.max(1, Math.ceil(Y.length / por));
  const pg = pag % pgs;
  const S = Y.slice(pg * por, pg * por + por);

  // batacazos: alguien de abajo le gana a uno de arriba
  const cz = rk === 'caz', gr = rk === 'cre' || (rk === 'pai' && !c.e.pm);
  const ev = (n, t0, n0) => {
    const e = perf && perf.e ? perf.e[n] || perf.e[String(n)] : null;
    const nom = e && !esSinTitulo(e[0]) ? limpio(e[0]) : n0 ? limpio(n0) : '';
    const dia = diaMes((e && e[2]) || t0 || '');
    return [dia, nom].filter(Boolean).join(', ');
  };
  const persona = (k, n) => { const f = (k && liga.T[k]) || null; return f ? Object.assign({}, f, { nn: limpio(f.n) }) : { k: '', n: n || k, nn: limpio(n || k || '') }; };
  let Z = [];
  if (cz) {
    ((liga.d.mw && liga.d.mw.b) || []).forEach((b) => ((b.c && b.c.por) || []).forEach((p) => {
      if (p.cobra) Z.push({ w: persona(p.k, p.n), l: persona(b.k, b.n), a: p.cobra, n: b.c.n, pie: ev(b.c.n, b.c.t, b.c.ev) });
    }));
    Z.sort((a, b) => b.a - a.a);
  } else if (rk === 'lig') {
    if (lg) Z = lg.bat(c.e.lg, X0).map((z) => Object.assign(z, { va: 'ligas/' + encodeURIComponent(z.L.id), pie: [diaMes(new Date(z.t).toISOString()), limpio(z.L.n)].filter(Boolean).join(', ') }));
  } else if (C && Array.isArray(C.mini)) {
    const B = (C.mini.find((x) => x.id === 'batacazo') || {}).t || [];
    const fila = (k) => {
      if (!gr) return X0.find((f) => f.k === k) || null;
      const t = liga.T[k];
      if (!t) return null;
      const gk = rk === 'cre' ? ((liga.crewDe && liga.crewDe(t)) || {}).clave || '' : t.cc || '';
      return gk ? X0.find((f) => f.k === gk) || null : null;
    };
    B.forEach(([wk, lk, , n]) => {
      const fw = fila(wk), fl = fila(lk);
      if (!fw || !fl || !fw.p || !fl.p || fw.p <= fl.p) return;
      Z.push({ w: persona(wk), l: persona(lk), a: fw.p, b: fl.p, gw: gr ? fw.nn : '', gl: gr ? fl.nn : '', n, pie: ev(n) || 'Evento ' + n });
    });
  }
  Z = Z.slice(0, 3);
  const listo = cz || (rk === 'lig' ? !!lg : !!C);
  const ord = rk === 'cre' ? '.ª' : '.º';

  return (
    <section className="ksm">
      <div className="an">
        <h2 className="gr ksh">{unaLiga ? 'Lo último de esta liga' : 'Lo que cambió desde el lunes'}</h2>
        <ul className="kcm">
          {U.map(([f, t, s, o]) => (
            <li key={idDe(f)} className={o ? 'kc3' : undefined}>
              <button type="button" onClick={() => ir(destino(f))} disabled={!destino(f)}>
                <Chica liga={liga} f={f} carta={carta} />
                {o ? <Chica liga={liga} f={o} carta={carta} /> : null}
                <span><b className="gr">{t}</b>{s}</span>
              </button>
            </li>
          ))}
          {U.length < 3 ? (
            <li className="kc0" style={{ '--q': 3 - U.length }}>
              <button type="button" onClick={() => ir('eventos')}><span><b className="gr">Aquí entras tú</b><span>Compite esta semana y sales aquí.</span></span></button>
            </li>
          ) : null}
        </ul>
        {conLunes ? (
          <div className={'kmo' + (Y.length ? '' : ' nd')}>
            <h3>{Y.length ? 'También se movieron' : 'Nadie más cambió de puesto esta semana'}</h3>
            <ul>
              {S.map(({ f, d }) => (
                <li key={idDe(f)}>
                  <button type="button" onClick={() => ir(destino(f))}>
                    <Quien f={f} t={44} /><span className="nn">{f.nn}</span>
                    <span className={'sub ' + (d > 0 ? 's' : 'b')} aria-label={(d > 0 ? 'subió ' : 'bajó ') + Math.abs(d)}>{Math.abs(d)}</span>
                  </button>
                </li>
              ))}
            </ul>
            {pgs > 1 ? <button type="button" className="lk" onClick={() => setPag(pg + 1)}>{pg === pgs - 1 ? 'Volver' : 'Ver otros'}</button> : null}
          </div>
        ) : null}
        {listo ? (
          <div className="zbt">
            <div>
              <h3 className="gr">{cz ? 'Cacerías' : 'Batacazos'}</h3>
              <p className="kbp">{cz ? 'Las cacerías que más pagaron esta semana.' : rk === 'cre' ? 'Le ganó a alguien de una crew que va más arriba.'
                : gr ? 'Le ganó a alguien de un país que va más arriba.' : 'Nadie se lo esperaba: con el puesto que tienen hoy.'}</p>
            </div>
            <ul className={'zk' + (Z.length < 3 ? Z.length + 1 : 3)} style={{ '--n': Math.max(1, ...Z.map((z) => String(z.b).length)) + (rk === 'cre' ? 2 : 0) }}>
              {Z.map((z, i) => (
                <li key={i}>
                  <button type="button" onClick={() => ir(z.va || (z.n ? 'llave/' + encodeURIComponent(z.n) : destino(z.w)))} disabled={!z.va && !z.n && !destino(z.w)}>
                    <span className="zpa"><Chica liga={liga} f={z.l} carta={g0 ? '' : carta} cls="zat" /><Chica liga={liga} f={z.w} carta={g0 ? '' : carta} cls="zde" /></span>
                    <span className="zb2">
                      {cz ? <b className="gr">Cobró <em>{num(z.a)}</em></b>
                        : <b className="gr"><em>{z.a + ord}</em> <span className="zle">{rk === 'cre' ? 'le ganó a la ' : 'le ganó al '}<em>{z.b + ord}</em></span></b>}
                      <span><b>{z.w.nn}</b>{z.gw ? ' (' + z.gw + ')' : ''}{cz ? ' cazó a ' : ' a '}<b>{z.l.nn}</b>{z.gl ? ' (' + z.gl + ')' : ''}</span>
                      <small>{z.pie}</small>
                    </span>
                  </button>
                </li>
              ))}
              {Z.length < 3 ? (
                <li className="zv">
                  <button type="button" onClick={() => ir('eventos')}>
                    <span className="zb2">
                      <b className="gr">{Z.length ? 'El próximo, tú' : 'Todavía ninguno'}</b>
                      <span>{cz ? 'Gánale a un buscado y sales aquí.' : gr ? 'Gánale a alguien de más arriba y sales aquí.' : 'Gánale a uno que vaya mucho más arriba y sales aquí.'}</span>
                      <small>Ver eventos</small>
                    </span>
                  </button>
                </li>
              ) : null}
            </ul>
          </div>
        ) : null}
      </div>
      <i className="ras" aria-hidden="true" />
    </section>
  );
}
