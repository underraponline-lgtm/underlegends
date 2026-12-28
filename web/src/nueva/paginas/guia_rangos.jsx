// El rango, con las barras que se mueven: la misma cuenta de `sheet/competitivo.py`, para que cada uno vea qué lo sube.
// ⚠️ Los pesos, la confianza y los cortes salen de la Liga (`liga.d.guia`, `liga.d.rangos`). Las metas de cada parte (lo que
// la llena) son las de `competitivo.py`: 6.000 por evento, semis en el 85 %, ganar el 50 %, 13 seguidas y 25 servidores.
import { useEffect, useMemo, useRef, useState } from 'react';
import { num } from '../../liga.js';
import { quienCon, rico } from './guia_util.jsx';

const W = typeof window !== 'undefined' ? window : {};
const quieto = () => !!(W.matchMedia && W.matchMedia('(prefers-reduced-motion:reduce)').matches);
const SV = 25;
const li = (x, a, b) => Math.max(a, Math.min(b, x));
const un = (n, a, b) => num(n) + ' ' + (n === 1 ? a : b);
const FI = [['pe', 0, 6000, 20, (s) => num(Math.round(s.pe)) + ' por evento'], ['sf', 0, 0, 1, (s) => un(s.sf, 'semi', 'semis') + ' de ' + s.ev],
  ['or', 0, 0, 1, (s) => un(s.or, 'ganado', 'ganados') + ' de ' + s.ev], ['ra', 0, 13, 1, (s) => un(s.ra, 'semi seguida', 'semis seguidas')],
  ['di', 1, 12, 1, (s) => (Math.round(s.di) === 1 ? 'en uno solo' : 'en ' + Math.round(s.di) + ' servidores')], ['ev', 1, 30, 1, (s) => un(s.ev, 'evento', 'eventos')]];
const partes = (s) => [s.pe / 6000, s.sf / s.ev / 0.85, s.or / s.ev / 0.5, s.ra / 13, Math.log(s.di) / Math.log(SV)].map((x) => li(x, 0, 1) * 100);
/** Cambiar una cosa arrastra lo que no puede ser: no se gana sin llegar a semis */
function ajus(s, k) {
  const c = Object.assign({}, s);
  if (k === 'ev') {
    c.sf = Math.round(c.ev * c.rs); c.or = Math.round(c.ev * c.ro); c.ra = Math.min(c.ra, c.ev);
    c.sf = Math.max(c.sf, c.or, c.ra);
    return c;
  }
  if (k === 'sf') { c.or = Math.min(c.or, c.sf); c.ra = Math.min(c.ra, c.sf); }
  else { c.or = Math.min(c.or, c.ev); c.ra = Math.min(c.ra, c.ev); c.sf = li(c.sf, Math.max(c.or, c.ra), c.ev); }
  c.rs = c.sf / c.ev; c.ro = c.or / c.ev;
  return c;
}

/** La cuenta entera, con los pesos y los cortes de la Liga */
function cuentas(RG, pesos, conf) {
  const cf = (n) => {
    const i = conf.findIndex((x) => n <= x[0]);
    if (i === 0) return conf[0][1] / 100;
    if (i < 0) return conf[conf.length - 1][1] / 100;
    const [a, pa] = conf[i - 1], [b, pb] = conf[i];
    return (pa + ((pb - pa) * (n - a)) / (b - a)) / 100;
  };
  const score = (s) => partes(s).reduce((a, x, i) => a + (x * pesos[i]) / 100, 0) * cf(s.ev);
  const ran = (v) => { const i = RG.findIndex((r) => v >= r.min); return i < 0 ? RG.length - 1 : i; };
  const signo = (v, i) => {
    const r = RG[i];
    if (!'ABCD'.includes(r.r)) return r.r;
    const t = (RG[i - 1].min - r.min) / 3;
    return r.r + (v < r.min + t ? '-' : v < r.min + 2 * t ? '' : '+');
  };
  // un ejemplo justo de esa letra, con 20 eventos
  const perfil = (i) => {
    const m = RG[i].min || 9, x = m + 0.5;
    let c = ajus({ ev: 20, pe: 0, sf: Math.round(0.17 * x), or: Math.round(0.1 * x), ra: Math.round(0.13 * x), di: li(Math.round(SV ** (x / 100)), 1, 12) }, 'or');
    c.pe = li(Math.ceil((x - score(c)) * 12) * 20, 0, 6000);
    while (score(c) < m && c.sf < 20) c = ajus(Object.assign({}, c, { sf: c.sf + 1 }), 'sf');
    return c;
  };
  const rutas = (S) => {
    if (S.ev < 10) return ['Lo primero es llegar a 10 eventos:', [{ i: 5, t: un(10 - S.ev, 'evento', 'eventos') + ' más', s: ajus(Object.assign({}, S, { ev: 10 }), 'ev') }]];
    const r = ran(score(S));
    if (!r) return ['Ya no hay nada más arriba. Así se ve un ' + RG[0].r + '.', []];
    const m = RG[r - 1], P = partes(S), L = [];
    [['pe', 100, 6000, (d) => '+' + num(d) + ' por evento'], ['sf', 1, S.ev, (d) => un(d, 'semi', 'semis') + ' más'], ['or', 1, S.ev, (d) => 'Ganar ' + d + ' más'],
      ['ra', 1, Math.min(13, S.ev), (d, x) => 'Racha de ' + x], ['di', 1, 12, (d, x) => 'En ' + x + ' servidores']].forEach(([k, st, mx, t], i) => {
      for (let x = (k === 'di' ? Math.floor(S.di) : S[k]) + st; x <= mx; x += st) {
        const s = ajus(Object.assign({}, S, { [k]: x }), k);
        if (score(s) >= m.min) { L.push({ i, t: t(x - S[k], x), s, c: partes(s)[i] - P[i] }); break; }
      }
    });
    if (S.ev < 20) for (let x = S.ev + 1; x <= 20; x += 1) { const s = ajus(Object.assign({}, S, { ev: x }), 'ev'); if (score(s) >= m.min) { L.push({ i: 5, t: un(x - S.ev, 'evento', 'eventos') + ' más', s, c: (x - S.ev) * 3 }); break; } }
    if (L.length) { const R = L.sort((a, b) => a.c - b.c).slice(0, 3); return [R.length > 1 ? 'Para llegar a ' + m.r + ' te alcanza con una de éstas:' : 'Para llegar a ' + m.r + ' te alcanza con esto:', R]; }
    return ['Para llegar a ' + m.r + ' ninguna parte sola alcanza:', [{ i: 0, t: 'Subir las cinco a la vez', s: perfil(r - 1) }]];
  };
  return { cf, score, ran, signo, perfil, rutas };
}

/** De quién salen las barras al empezar: las tuyas si ya tienes Competitiva; si no, las del mejor con tarjeta */
function deQuien(liga, P) {
  const de = (k) => {
    const p = P && P.p && P.p[k], f = liga.T[k];
    if (!p || !Array.isArray(p.dm) || p.dm.length < 5) return null;
    const ev = ((((p.req || {}).competitivo || [])[0]) || [])[0] || (f && f.ev) || 0;
    if (ev < 10) return null;
    const s = { ev, pe: Math.round((p.dm[0] * 60) / 20) * 20, sf: Math.round((p.dm[1] / 100) * 0.85 * ev), or: Math.round((p.dm[2] / 100) * 0.5 * ev), ra: Math.round((p.dm[3] / 100) * 13), di: SV ** (p.dm[4] / 100) };
    s.rs = s.sf / ev; s.ro = s.or / ev;
    return { k, s, pos: ((p.rk || {}).co || [])[0] || 0 };
  };
  const yo = liga.yo && liga.yo.k;
  const mio = yo ? de(yo) : null;
  if (mio) return Object.assign(mio, { mio: true });
  return de(quienCon(liga, 'competitivo')) || null;
}

export function Rangos({ liga, P, pide }) {
  const RG = liga.d.rangos || [];
  const G = liga.d.guia || {};
  const score = G.score || [], ovr = G.ovr || [];
  const conf = Array.isArray(G.conf) && G.conf.length > 1 ? G.conf : null;
  const C = useMemo(() => (RG.length > 1 && score.length === 5 && conf ? cuentas(RG, score.map((x) => x[3]), conf) : null), [RG, score, conf]);
  const base = useMemo(() => deQuien(liga, P), [liga, P]);
  const de0 = useMemo(() => (base ? base.s : C ? C.perfil(Math.min(4, RG.length - 1)) : null), [base, C, RG]);
  const [S, setS] = useState(null);
  const [parte, setParte] = useState(0);
  const raf = useRef(0), visto = useRef(null);
  const s = S || de0;
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  if (!C || !s) return <div className="gu-t"><h2 className="gr">Tu rango es una letra</h2><p>Ahora no pude traer los rangos. Prueba de nuevo en un rato.</p></div>;
  const anda = (hasta) => {
    const a = Object.assign({}, s), z = ajus(Object.assign({ rs: hasta.sf / hasta.ev, ro: hasta.or / hasta.ev }, hasta), 'pe'), t0 = performance.now();
    cancelAnimationFrame(raf.current);
    if (quieto()) { setS(z); return; }
    const f = (t) => {
      const k = Math.min(1, (t - t0) / 620), u = 1 - (1 - k) ** 3;
      if (k >= 1) { setS(z); return; }
      const m = (q) => Math.round(a[q] + (z[q] - a[q]) * u);
      setS(Object.assign({}, z, { ev: Math.max(1, m('ev')), pe: m('pe'), sf: m('sf'), or: m('or'), ra: m('ra'), di: a.di + (z.di - a.di) * u }));
      raf.current = requestAnimationFrame(f);
    };
    raf.current = requestAnimationFrame(f);
  };
  const mueve = (i, v) => { cancelAnimationFrame(raf.current); const k = FI[i][0]; setS(ajus(Object.assign({}, s, { [k]: Math.round(v) }), k)); setParte(i); };
  if (pide && pide !== visto.current) { visto.current = pide; setTimeout(() => { if (typeof pide.v === 'number') anda(C.perfil(pide.v)); else setParte(Number(pide.v.slice(1))); }, 0); }
  const v = C.score(s), D = partes(s), sin = s.ev < 10, i = C.ran(v), r = RG[i], n = Math.round(v), l = sin ? '' : C.signo(v, i);
  const falta = i ? RG[i - 1].min - v : 0, mat = r.mat === 'rubi' ? 'rubí' : r.mat;
  const [titulo, R] = C.rutas(s);
  const igual = !S || ['ev', 'pe', 'sf', 'or', 'ra', 'di'].every((k) => s[k] === de0[k]);
  const f = (t) => String(t || '').replace('juegas', 'disputas');
  const baja = (t) => (t ? t[0].toLowerCase() + t.slice(1) : '');
  const cf = conf.map(([a, b], j) => (j === conf.length - 1 ? 'desde ' + a + ' el ' + b + ' %' : 'con ' + a + (a === 1 ? ' evento cuenta el ' : ' el ') + b + ' %' + (j === 0 ? ' de tu Score' : ''))).join(', ').replace(/, (desde)/, ' y $1');
  const N = score.map((x) => [x[1], x[3] + ' %']).concat([['Confianza', '×' + String(Math.round(C.cf(s.ev) * 100) / 100).replace('.', ',')]]);
  const mx = ovr.reduce((m, x) => Math.max(m, x[1]), 1);
  const r2 = liga.d.r2 ? liga.d.r2 + '/web/gx-' : '';
  return (
    <div style={{ '--rc': sin ? '#8a8a92' : r.color, display: 'contents' }}>
      <div className="gu-t"><h2 className="gr">Tu rango es una letra, de {RG[RG.length - 1].r} a {RG[0].r}</h2>
        <p>Sale de tu Score, el número que mide qué tan bien compites. Hay una sola letra por persona, y para tenerla hacen falta 10 eventos de servidores Tier 1 o 2 en la temporada. <b>Muévelo tú: toca una letra o arrastra las barras.</b></p></div>
      <div className="gu-reg" id="gureg" role="group" aria-label={'Los ' + RG.length + ' rangos'}>
        {RG.map((x, j) => [x, j]).reverse().map(([x, j]) => (
          <button key={x.r} type="button" aria-pressed={!sin && j === i} style={{ '--c': x.color, '--w': (j ? RG[j - 1].min : 100) - x.min }} aria-label={'Ver un ejemplo de rango ' + x.r + ', desde ' + x.min + ' de Score'} onClick={() => anda(C.perfil(j))}><b className="gr">{x.r}</b><small>{x.min}</small></button>
        ))}
      </div>
      <div className="gu-si">
        <div className="gu-sh">
          <figure className="gu-cv" id="gucv" role="img" aria-label="Una tarjeta Competitiva de ejemplo" style={sin ? { filter: 'grayscale(1) brightness(.72)' } : undefined}>
            {r2 ? RG.map((x) => <img key={x.r} src={r2 + x.r + '.webp'} alt="" className={x.r === (sin ? 'D' : r.r) ? 'on' : undefined} />) : null}
            <b className="n">{sin ? s.ev + '/10' : n}</b><span className="r" style={{ '--w': r.r === 'SSS' && !sin ? '29.1%' : r.r === 'SS' && !sin ? '26.5%' : '24.1%' }}>{sin ? 'EVENTOS' : 'RANGO ' + l}</span><span className="e">{s.ev}<i>EV</i></span><b className="y">TÚ</b>
            {D.map((x, j) => <b key={j} className="p" style={{ left: (35 + j * 51.6) / 3.28 + '%' }}>{Math.round(x)}</b>)}
          </figure>
          <div className="gu-rd" id="gurd">{sin ? <><b className="gr">{s.ev}/10</b><div><p>Todavía sin letra</p><p>Con menos de 10 eventos tu tarjeta Competitiva sigue bloqueada.</p></div></>
            : <><b className="gr">{l}</b><div><p>{n} de Score</p><p>Tarjeta de {mat}. {i ? 'Te falta' + (falta >= 1.95 ? 'n' : '') + ' ' + String(Math.max(0.1, Math.ceil(falta * 10) / 10)).replace('.', ',') + ' para ' + RG[i - 1].r + '.' : 'Es la letra más alta.'}</p></div></>}</div>
        </div>
        <div className="gu-sp">
          <div className="gu-ru" id="guru"><p>{titulo}</p><div>{R.map((x) => <button key={x.t} type="button" onClick={() => { anda(x.s); setParte(x.i); }}>{x.t}</button>)}</div></div>
          <div className="gu-sl" id="g-score">
            {N.map(([t, x], j) => {
              const [k, a, b0, paso, dice] = FI[j], b = j === 1 || j === 2 ? s.ev : b0, p = li((s[k] - a) / (b - a || 1), 0, 1);
              return (
                <div key={t} id={j === 5 ? 'g-conf' : undefined}><button type="button" className="gr" aria-pressed={j === parte} onClick={() => setParte(j)}>{t}<i>{x}</i></button><output>{dice(s)}</output>
                  <input type="range" min={a} max={b} step={j === 4 ? 'any' : paso} value={s[k]} aria-label={t} aria-valuetext={dice(s)} style={{ '--p': 'calc(' + p * 100 + '% + ' + (15 - 30 * p) + 'px)' }} onChange={(e) => mueve(j, Number(e.target.value))} /></div>
              );
            })}
          </div>
          <div className="gu-bd" id="gubd" aria-live="polite">
            {score.map((x, j) => <p key={x[1]} className={j === parte ? 'on' : undefined}><strong>{x[1]}.</strong> {rico(f((x[4] || [])[0]) + ' **Para subirla:** ' + baja(f((x[4] || [])[1])) + ((x[4] || [])[2] ? ' Se llena con ' + f(x[4][2]) + '.' : ''))}</p>)}
            <p className={parte === 5 ? 'on' : undefined}><strong>Confianza.</strong> Premia competir más: multiplica tu Score. {cf[0].toUpperCase() + cf.slice(1)}.</p>
          </div>
          <div className="gu-ot"><span id="guot">{!base ? 'Las barras empiezan en un ejemplo.' : base.mio ? 'Las barras empiezan en tus números.' : 'Las barras empiezan en los números de ' + liga.nombreDe(base.k, '') + (base.pos ? ', el n.º ' + base.pos + ' del Competitivo.' : '.')}</span><button type="button" className={'lk' + (igual ? ' nov' : '')} id="guov2" onClick={() => anda(de0)}>Volver a empezar</button></div>
          <p className="gu-vz" id="guvz" role="status">{sin ? s.ev + ' eventos, todavía sin letra' : 'Rango ' + l + ', ' + n + ' de Score'}</p>
        </div>
      </div>
      {ovr.length ? (
        <div className="gu-ps gu-ov" id="g-ovr"><div><h3 className="gr">El OVR, de 40 a 99</h3><p>Es el otro número. Mide cuánto hiciste y ordena el ranking de Temporada. Cada parte se compara con la mejor de la temporada.</p></div>
          <ul id="guov">{ovr.map((x) => <li key={x[0]} style={{ '--w': (x[1] / mx) * 100 + '%' }}><span>{x[0] === 'Most Wanted' ? 'Se busca' : x[0]}</span><i /><b className="gr">{x[1]} %</b></li>)}</ul></div>
      ) : null}
    </div>
  );
}
