// 🎚️ «HOY» DEL DASHBOARD, la consola de sonido que Dlx aprobó (artifact «Dashboard visual», 28/12/2026): cuánta gente compite, lo que te toca
// contestar, cada servidor como un canal de la consola, los días llenos, los nuevos que vuelven, los que más suman y los últimos campeones.
//
// De dónde sale: `datos/semanas.json` (bot/semanas.py, lo rehace el ciclo): cada día con sus raperos, sus servidores y quién ganó, y la foto
// del ranking de cada lunes. Todo eso ya es público. Lo que espera respuesta sale de `/api/avisos/dueno`, con el permiso de quien mira.
// El dibujo es `dash_hoy_maq.css`, generado del artifact; aquí van las mismas clases y el mismo orden.
import { useEffect, useMemo, useRef, useState } from 'react';
import { usarCss } from '../../css.js';
import { limpio, siglaDe, utc } from '../../liga.js';
import { atencion, useControlLigas } from '../../dashboard.jsx';
import maq from './dash_hoy_maq.css?inline';
import css from './dash_hoy.css?inline';
import { Bt, Cargando, Ini, Lo, cls, mil, nomSv, pide, pl } from './dash_nucleo.jsx';

const DIA = 864e5, RAW = 'https://raw.githubusercontent.com/underraponline-lgtm/underlegends/main/datos/';
const DI = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'], DL = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'], MESL = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
/** La meta de raperos por semana que puso Dlx (metas del 20/12/2026); después de esa fecha la línea se va */
const META = { n: 200, hasta: '2027-01-31', t: 'Meta del 31/1' };
const ms = (d) => Date.parse(d + 'T12:00:00Z'), iso = (t) => new Date(t).toISOString().slice(0, 10), dm = (d) => d.slice(8) + '/' + d.slice(5, 7), dsem = (d) => (new Date(ms(d)).getUTCDay() + 6) % 7;
const diaET = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
const suma = (xs, f) => xs.reduce((a, x) => a + f(x), 0);

let P0 = null;
function useSemanas() {
  const [s, setS] = useState(null);
  useEffect(() => {
    let vivo = true;
    P0 = P0 || fetch(RAW + 'semanas.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    P0.then((x) => { if (!x) P0 = null; if (vivo) setS(x || false); });
    return () => { vivo = false; };
  }, []);
  return s;
}

/** Los números de la consola, de `semanas.json`. `hoy` es el día del este */
export function cuentas(S, hoy) {
  const dias = [].concat(...S.semanas.map((w) => w.dias)).filter((x) => x[0] <= hoy).map((x) => ({ d: x[0], e: x[1], g: x[3], sv: x[4] || null, gana: x[5] || [] }));
  const prim = {}, ini = S.semanas[0].lunes < '2026-09-22' ? '2026-09-22' : S.semanas[0].lunes, cc = S.cc || {};
  dias.forEach((x) => x.g.forEach((n) => { if (!prim[n]) prim[n] = x.d; }));
  const tramo = (a, b) => {
    const xs = dias.filter((x) => x.d >= a && x.d <= b), g = new Set([].concat(...xs.map((x) => x.g)));
    return { g: g.size, n: [...g].filter((n) => prim[n] >= a).length, e: suma(xs, (x) => x.e), p: new Set([...g].map((n) => cc[n]).filter(Boolean)).size };
  };
  const lun = S.semanas[S.semanas.length - 1].lunes, va = Math.round((ms(hoy) - ms(lun)) / DIA), menos = (d, n) => iso(ms(d) - n * DIA);
  const per = { 7: [tramo(lun, hoy), tramo(menos(lun, 7), menos(lun, 7 - va))], 30: [tramo(menos(hoy, 29), hoy), tramo(menos(hoy, 59), menos(hoy, 30))], t: [tramo(ini, hoy), null] };
  // cada servidor: eventos y raperos de 30 días, su mejor mes, sus semanas y su último evento
  const conSv = dias.some((x) => x.sv), svs = {};
  if (conSv) dias.forEach((x) => Object.entries(x.sv || {}).forEach(([k, [e, q]]) => { (svs[k] = svs[k] || []).push({ d: x.d, e, g: q.map((i) => x.g[i]) }); }));
  else S.semanas.forEach((w) => Object.entries(w.sv).forEach(([k, [e]]) => { (svs[k] = svs[k] || []).push({ d: w.lunes, e, g: [] }); }));
  const total = Math.round((ms(hoy) - ms(ini)) / DIA) + 1;
  const sv = Object.entries(svs).map(([k, xs]) => {
    const a = menos(hoy, 29), en = xs.filter((x) => x.d >= a);
    let mejor = 0;
    for (let i = 0; i <= Math.max(0, total - 30); i++) { const b = menos(ini, -i), c = menos(b, -29); mejor = Math.max(mejor, suma(xs, (x) => (x.d >= b && x.d <= c ? x.e : 0))); }
    return { k, e: suma(en, (x) => x.e), g: new Set([].concat(...en.map((x) => x.g))).size, m: mejor, t: suma(xs, (x) => x.e), u: xs[xs.length - 1].d, w: S.semanas.map((w) => (w.sv[k] || [0])[0]) };
  }).sort((a, b) => b.t - a.t);
  // los nuevos de cada mes que volvieron en menos de 14 días; el último tramo, sólo quienes ya tuvieron sus 14 días
  const otra = {}, corte = menos(hoy, 14), mes = {};
  dias.forEach((x) => x.g.forEach((n) => { if (x.d > prim[n] && !otra[n] && ms(x.d) - ms(prim[n]) < 14 * DIA) otra[n] = 1; }));
  Object.entries(prim).forEach(([n, d]) => { if (d > corte) return; const q = (mes[d.slice(0, 7)] = mes[d.slice(0, 7)] || [0, 0]); q[0]++; if (otra[n]) q[1]++; });
  const vuelve = Object.keys(mes).sort().slice(-4).map((k) => { const m = Number(k.slice(5)) - 1, medio = k === corte.slice(0, 7) && Number(corte.slice(8)) < 28; return { t: medio ? '1 al ' + Number(corte.slice(8)) + ' ' + MES[m] : MESL[m], l: MESL[m].toLowerCase(), a: mes[k][0], b: mes[k][1] }; });
  // quién sumó más: los puntos de ahora menos los de la foto de ese lunes
  const ah = (S.ultima || {}).foto || {}, lunes = Object.keys(S.fotos || {}).sort();
  const top = (foto, desde) => {
    const gan = {}; dias.forEach((x) => { if (x.d >= desde) x.gana.forEach((n) => { gan[n] = (gan[n] || 0) + 1; }); });
    return Object.entries(ah).map(([n, [, p]]) => [n, p - ((foto[n] || [0, 0])[1])]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([n, p]) => ({ n, p, w: gan[n] || 0 }));
  };
  const l30 = lunes.filter((x) => x <= menos(hoy, 27)).pop();
  const tops = { 7: top(S.fotos[lun] || ah, lun), 30: l30 ? top(S.fotos[l30], l30) : [], t: top({}, ini) };
  return { dias, per, sv, vuelve, tops, l30, ini, sem: S.semanas.map((w) => ({ l: w.lunes, g: w.raperos, n: w.debut.length, e: w.eventos })) };
}

const est = (x) => (x >= 0.6 ? ['#29b298', 'Suena bien'] : x >= 0.3 ? ['#ffd84d', 'Bajó'] : ['#e41373', 'En silencio']);
const HE = ['#1d1d24', '#123f38', '#17695b', '#1f8f7b', '#29b298', '#8be6d3'], he = (g) => HE[g ? Math.min(5, 1 + Math.floor(g / 20)) : 0];

/** La ventana de «Ver los números» y la de un servidor */
function Ventana({ t, sv, cerrar, children }) {
  const r = useRef(null);
  useEffect(() => { const d = r.current, a = document.activeElement; if (d && !d.open) d.showModal(); return () => { if (a && a.focus) a.focus({ preventScroll: true }); }; }, []);
  return (
    <dialog ref={r} className="dh-dlg" aria-label={t} onClose={cerrar} onClick={(e) => { if (e.target === r.current) r.current.close(); }}>
      <div className="dc"><h2 className="gr">{sv ? <Lo sv={sv} z={48} /> : null}{t}</h2><button type="button" onClick={() => r.current.close()}>Cerrar</button></div><div className="dd">{children}</div></dialog>
  );
}
const Tabla = ({ c, f }) => <table><thead><tr>{c.map((x) => <th key={x} scope="col">{x}</th>)}</tr></thead><tbody>{f.map((r, i) => <tr key={i}>{r.map((x, j) => <td key={j}>{x}</td>)}</tr>)}</tbody></table>; // eslint-disable-line react/no-array-index-key

// a qué parte de ahora va cada área del Dashboard de antes, para lo que «pide atención»
const AREA = { pendientes: 'reportes', servidores: 'ajustes/servidores', web: 'ajustes', salud: 'sistema', numeros: 'numeros', historial: 'ajustes', roles: 'ajustes' };

/** 👋 Lo que hay que saber: lo que está en pausa, lo que falla y lo que está en vivo. Sin nada, no se dibuja */
function Sepas({ D }) {
  const [logs, setLogs] = useState(null), puede = D.ve('ajustes'), ctl = useControlLigas(puede);
  useEffect(() => {
    if (!puede) return undefined;
    let vivo = true;
    pide('dueno-logs').then((l) => { if (vivo) setLogs(l.ok ? l : null); });
    return () => { vivo = false; };
  }, [puede]);
  let xs = [];
  if (puede) { try { xs = atencion(D.d, D.liga, null, logs, ctl); } catch (e) { xs = []; } }
  const ET = { '🔴': ['Urgente', 'u'], '⏸': ['En pausa', 'p'], '📋': ['Revisar', 'r'] };
  if (!xs.length) return null;
  return (
    <section className="c dh-sep"><h2 className="gr">Para que lo sepas</h2><ul>{xs.map(([ic, t, s, a]) => {
      const [et, k] = ET[ic] || ['Ojo', 'p'];
      return <li key={t} className={k}><b>{et}</b><span>{t}{s ? <small>{s}</small> : null}</span>{a ? <Bt k="f" onClick={() => D.va(AREA[a] || 'hoy')}>Ver</Bt> : null}</li>;
    })}</ul></section>
  );
}

function Toca({ D, C, abreSv }) {
  const n = D.n, T = { Identidad: 'Cuentas', Nombre: 'Nombres', Evento: 'Eventos', Ligas: 'Ligas', Batalla: 'Batallas', Reporte: 'Reportes' }, q = {};
  const dec = D.d.decidir || {}, suma1 = (k, x) => { if (x) q[k] = (q[k] || 0) + x; };
  if (n.quien) (dec.preguntas || []).forEach((p) => { if (!((dec.respuestas || {})[p.id])) { const t = String(p.tipo || p.t || '').replace(/^\S*\p{Extended_Pictographic}\S*\s*/u, ''); suma1(T[t] || t || 'Nombres', 1); } });
  suma1('Reportes', n.reportes); suma1('Imágenes', n.imagenes); suma1('Videos', n.videos); suma1('Pedidos', n.pedidos); suma1('Se frenaron', n.frenados); suma1('Sin grabar', n.singrabar);
  const L = Object.entries(q).sort((a, b) => b[1] - a[1]), M = L.length ? L[0][1] : 1;
  const nuevos = C ? C.per[7][0].n : 0, baja = C ? C.sv.filter((s) => s.m >= 8 && s.e / s.m < 0.3).sort((a, b) => b.m - b.e - (a.m - a.e))[0] : null;
  return (
    <section className="c g2 toca"><h2 className="gr">{n.total ? 'Te toca a ti' : 'Estás al día'}</h2>
      <div className="gd"><strong className="gr">{mil(n.total)}</strong><p>{n.total === 1 ? 'cosa sin' : 'cosas sin'}<br />contestar</p></div>
      {L.length ? <ul className="tip">{L.slice(0, 7).map(([t, v]) => <li key={t}>{t}<i style={{ width: Math.max(3, (v / M) * 100) + '%' }} /><b>{v}</b></li>)}</ul> : <p className="dh-ya">Si llega algo, te aparece aquí y suena en tu campana.</p>}
      <div className="ot">{nuevos && D.hay.numeros ? <button type="button" onClick={() => D.va('numeros/nuevos')}><span className="gr">{nuevos}</span>{nuevos === 1 ? 'Saluda al nuevo de la semana' : 'Saluda a los nuevos de la semana'}</button> : null}
        {baja && D.hay.ajustes ? <button type="button" onClick={() => abreSv(baja.k)}><Lo sv={baja.k} z={38} /><span className="dh-tx">Escríbele a {siglaDe(baja.k)}: bajó de {baja.m} a {pl(baja.e, 'evento', 'eventos')}</span></button> : null}</div>
      <button type="button" className="bn" onClick={() => D.va(n.total ? 'decisiones' : D.hay.numeros ? 'numeros' : 'decisiones')}>{n.total ? 'Contestar la primera' : D.hay.numeros ? 'Ver los números' : 'Ver lo contestado'} <span aria-hidden="true">→</span></button></section>
  );
}

export default function Hoy({ D }) {
  usarCss('n-dash-hoy-maq', maq); usarCss('n-dash-hoy', css);
  const S = useSemanas(), hoy = diaET(), { liga } = D;
  const C = useMemo(() => { try { return S ? cuentas(S, hoy) : null; } catch (e) { return null; } }, [S, hoy]);
  const [per, setPer] = useState('7'), [win, setWin] = useState(null), [gl, setGl] = useState(null), caja = useRef(null), glr = useRef(null);
  // el globo con el detalle: sigue al mouse, y con el dedo se queda sobre lo que tocaste
  const globo = (e, dedo) => {
    const b = e.target && e.target.closest && e.target.closest('[data-g]');
    if (!b) { setGl(null); return; }
    const r = b.getBoundingClientRect();
    setGl({ t: b.dataset.g.split('|'), x: dedo ? r.left + r.width / 2 : e.clientX, y: dedo ? r.top : e.clientY });
  };
  useEffect(() => {
    const g = glr.current; if (!g || !gl) return;
    const r = g.getBoundingClientRect(), y = gl.y - r.height - 14;
    g.style.transform = 'translate(' + Math.round(Math.max(8, Math.min(innerWidth - r.width - 8, gl.x - r.width / 2))) + 'px,' + Math.round(y < 8 ? gl.y + 22 : y) + 'px)';
  }, [gl]);
  useEffect(() => { const f = () => setGl(null); window.addEventListener('scroll', f, { passive: true }); return () => window.removeEventListener('scroll', f); }, []);
  const abreSv = (k) => { setGl(null); setWin({ sv: k }); };
  const cuatro = useMemo(() => liga.llavesPorFecha().filter((ll) => liga.campeon(ll)).slice(0, 4), [liga]);
  if (S === null) return <Cargando t="Contando a la gente" />;
  if (!C) return <div className="dhc"><Toca D={D} C={null} abreSv={abreSv} /><section className="c g1"><h2 className="gr">No se pudieron traer los números</h2><p className="su">Puede ser tu conexión. Vuelve a entrar en un momento.</p></section><Sepas D={D} /></div>;
  const [a, b] = C.per[per], fl = (x, y) => (b ? (x === y ? 'Igual' : (x > y ? '▲ ' : '▼ ') + mil(Math.abs(x - y)) + (x > y ? ' más' : ' menos')) : '');
  const M = Math.max(Math.ceil((Math.max(...C.sem.map((x) => x.g)) * 1.05) / 20) * 20, META.n + 40), ejes = [0, 1, 2, 3].map((i) => i * 100).filter((v) => v <= M), conMeta = hoy <= META.hasta;
  const pico = C.sem.reduce((m, x, i) => (x.g > C.sem[m].g ? i : m), 0), nS = C.sem.length;
  const socios = new Set(((D.d.tiers || {}).servidores || []).map((x) => x.sv)), deLiga = (s) => !socios.size || socios.has(s.k) || s.e > 0;
  const CH = C.sv.filter((s) => s.m >= 5 && deLiga(s)).slice(0, 14), RE = C.sv.filter((s) => s.m < 5 && s.e > 0), callados = CH.filter((s) => est(s.e / s.m)[1] === 'En silencio').length;
  // el mapa: una fila por día de la semana y una columna por semana (las últimas 14)
  const L14 = C.sem.slice(-14).map((x) => x.l), porDia = {}; C.dias.forEach((x) => { porDia[x.d] = x; });
  const prom = DL.map((_, i) => { const xs = C.dias.filter((x) => dsem(x.d) === i); return { m: xs.length ? Math.round(suma(xs, (x) => x.g.length) / xs.length) : 0, x: Math.max(0, ...xs.map((x) => x.g.length)), e: suma(xs, (x) => x.e) }; });
  const lleno = prom.reduce((m, x, i) => (x.m > prom[m].m ? i : m), 0), cols = { gridTemplateColumns: 'var(--c0) repeat(' + L14.length + ',1fr)' };
  const V = C.vuelve, ult = V[V.length - 1], diez = (x) => Math.round((x.b / x.a) * 10), antes = [...V].reverse().find((x) => x !== ult && diez(x) !== diez(ult));
  const pT = per === '7' && !C.tops[7].length ? '30' : per, TP = C.tops[pT], tm = TP.length ? TP[0].p : 1, clave = (n) => { const f = liga.quien(n); return f && f.k ? f.k : ''; }, ve = liga.sigue && limpio(liga.sigue.nombre || '') ? liga.sigue : null;
  const sW = win && win.sv ? C.sv.find((x) => x.k === win.sv) : null, mW = sW ? Math.max(1, ...sW.w) : 1;
  return (
    <div className="dhc" ref={caja} onPointerMove={(e) => { if (e.pointerType === 'mouse') globo(e); }} onPointerLeave={() => setGl(null)} onClick={(e) => { if (window.matchMedia('(hover:none)').matches) globo(e, true); }} onFocus={(e) => { if (e.target.matches(':focus-visible')) globo(e, true); }}>
      <section className="c g1"><div className="ce"><h2 className="gr">Cuánta gente compite</h2><div className="sel" role="group" aria-label="Periodo">{[['7', 'Esta semana'], ['30', '30 días'], ['t', 'Temporada']].map(([k, t]) => <button key={k} type="button" aria-pressed={per === k} onClick={() => setPer(k)}>{t}</button>)}</div></div>
        <div className="hd"><div><strong className="gr nu">{mil(a.g)}</strong><p>{(a.g === 1 ? 'rapero compitió ' : 'raperos compitieron ') + (per === 't' ? 'en la T1' : per === '7' ? 'esta semana' : 'en 30 días')}<span>{b ? (a.g === b.g ? 'Igual que antes' : mil(Math.abs(a.g - b.g)) + (a.g > b.g ? ' más ' : ' menos ') + (per === '7' ? 'que la pasada en los mismos días' : 'que el mes anterior')) : 'Desde el ' + dm(C.ini)}</span></p></div>
          <dl className="tri">{[[a.n, 'Nuevos', b && b.n], [a.e, 'Eventos', b && b.e], [a.p, 'Países', b && b.p]].map(([x, t, y]) => <div key={t}><dd className="gr">{mil(x)}</dd><dt>{t}</dt><small>{b ? fl(x, y) : ''}</small></div>)}</dl></div>
        <div className="gra"><div className="ej">{ejes.map((v) => <span key={v} style={{ '--y': (v / M) * 100 }}><b>{v}</b></span>)}</div>{conMeta ? <div className="meta" style={{ '--mt': META.n / M }}><b>{META.t}: {META.n}</b></div> : null}
          <div className={cls('co sube', nS > 14 && 'ap')} style={{ gridTemplateColumns: 'repeat(' + nS + ',1fr)' }}>{C.sem.map((s, i) => { const v = s.g - s.n; return (
            <button key={s.l} type="button" data-g={'Semana del ' + dm(s.l) + '|' + pl(s.g, 'rapero', 'raperos') + '|' + v + ' que ya competían|' + (i ? pl(s.n, 'nuevo', 'nuevos') : 'Era la primera: todos cuentan como nuevos') + '|' + pl(s.e, 'evento', 'eventos')} aria-label={'Semana del ' + dm(s.l) + ': ' + pl(s.g, 'rapero', 'raperos') + ', ' + pl(s.n, 'nuevo', 'nuevos') + ', ' + pl(s.e, 'evento', 'eventos')}>
              {i === nS - 1 || i === pico ? <span className="va">{s.g}</span> : null}{s.n ? <i className="dh-n" style={{ '--i': i, height: 'calc(' + (s.n / M) * 100 + '% - 2px)' }} /> : null}<i style={{ '--i': i, height: (v / M) * 100 + '%', borderRadius: s.n ? undefined : '4px 4px 0 0' }} /><em>{i === nS - 1 ? 'Hoy' : dm(s.l).replace(/^0/, '')}</em></button>
          ); })}</div></div>
        <div className="ce"><div className="ley"><span><i style={{ background: 'var(--v)' }} />Ya competían</span><span><i style={{ background: '#cfcfd8' }} />Nuevos</span></div><button type="button" className="nm" style={{ marginTop: 8 }} onClick={() => setWin({ t: 'sem' })}>Ver los números</button></div></section>
      <Toca D={D} C={C} abreSv={abreSv} />
      <section className="c g3 con"><img src={(liga.d.r2 || '') + '/web/ia-estudio.webp'} alt="" /><div className="ce"><div><h2 className="gr">{callados ? callados + ' de ' + CH.length + ' servidores están en silencio' : 'Los ' + CH.length + ' servidores suenan'}</h2><p className="su">Eventos de los últimos 30 días. La barra llena es el mejor mes de cada uno.</p></div><button type="button" className="nm" onClick={() => setWin({ t: 'con' })}>Ver los números</button></div>
        <div className="can" style={{ '--sv': CH.length }}>{CH.map((s, j) => { const p = s.m ? s.e / s.m : 0, on = s.e ? Math.max(1, Math.round(p * 10)) : 0, [c, t] = est(p); return (
          <button key={s.k} type="button" style={{ '--k': c, '--j': j }} onClick={() => abreSv(s.k)} data-g={nomSv(liga, s.k) + '|' + pl(s.e, 'evento', 'eventos') + ' en 30 días|Su mejor mes: ' + s.m + '|' + t} aria-label={nomSv(liga, s.k) + ': ' + s.e + ' eventos en 30 días, su mejor mes fue ' + s.m + '. ' + t}>
            <span className="vu">{Array.from({ length: 10 }, (_, i) => <i key={i} className={10 - i <= on ? 'on' : undefined} style={{ '--i': 9 - i, '--o': 9 - i }} />)}</span><Lo sv={s.k} z={42} /><b>{siglaDe(s.k)}</b><span className="q gr">{s.e}</span><small>de {s.m}</small></button>
        ); })}</div>
        <div className="pie"><div className="ley"><span><i style={{ background: 'var(--v)' }} />Suena bien</span><span><i style={{ background: 'var(--a)' }} />Bajó</span><span><i style={{ background: 'var(--m)' }} />En silencio</span></div>{RE.length ? <p className="rec">Recién empiezan: {RE.slice(0, 8).map((s) => <button type="button" key={s.k} onClick={() => abreSv(s.k)} aria-label={nomSv(liga, s.k)} data-g={nomSv(liga, s.k) + '|' + pl(s.e, 'evento', 'eventos') + ' en 30 días'}><Lo sv={s.k} z={32} /></button>)}</p> : null}</div></section>
      <section className="c g4"><div className="ce"><div><h2 className="gr">El {DL[lleno]} es el día más lleno</h2><p className="su">{pl(prom[lleno].m, 'rapero', 'raperos')} en promedio. Cada cuadro es un día.</p></div><button type="button" className="nm" onClick={() => setWin({ t: 'dia' })}>Ver los números</button></div>
        <div className="cal" style={cols}>{DI.map((t, r) => [<span key={t}>{t}</span>].concat(L14.map((l) => { const d = iso(ms(l) + r * DIA), x = porDia[d]; return d > hoy || d < C.ini ? <button key={d} type="button" disabled style={{ '--h': 'transparent' }} aria-hidden="true" /> : <button key={d} type="button" style={{ '--h': he(x ? x.g.length : 0) }} data-g={DL[r][0].toUpperCase() + DL[r].slice(1) + ' ' + dm(d) + '|' + (x ? pl(x.g.length, 'rapero', 'raperos') + '|' + pl(x.e, 'evento', 'eventos') : 'Sin eventos')} aria-label={DL[r] + ' ' + dm(d) + ': ' + pl(x ? x.g.length : 0, 'rapero', 'raperos') + ', ' + pl(x ? x.e : 0, 'evento', 'eventos')} />; })))}
          {L14.map((l, i) => (i === 0 || l.slice(5, 7) !== L14[i - 1].slice(5, 7) ? <span key={'m' + l} className="me1" style={{ gridColumn: i + 2 }}>{MES[Number(l.slice(5, 7)) - 1]}</span> : null))}</div>
        <p className="esc"><span>0 raperos</span>{HE.map((c) => <i key={c} style={{ background: c }} />)}<span>100 o más</span></p></section>
      {ult ? <section className="c g5"><h2 className="gr">De cada 10 nuevos, {diez(ult) || 'ninguno'} {diez(ult) > 1 ? 'vuelven' : 'vuelve'}</h2><p className="su">Volvieron a competir en menos de 14 días.{antes ? ' En ' + antes.l + ' eran ' + diez(antes) + '.' : ''}</p>
        <ul className="vv">{V.map((x) => { const p = Math.round((x.b / x.a) * 100), k = Math.round(p / 10); return <li key={x.t}><b>{x.t}<small>{x.b} de {x.a}</small></b><span className="pe" role="img" aria-label={k + ' de cada 10'}>{Array.from({ length: 10 }, (_, i) => <svg key={i} viewBox="0 0 24 30" className={i < k ? 'on' : undefined}><path d="M12 1.5a5 5 0 0 1 5 5v1.2h3.2v1.8H17a5 5 0 0 1-10 0V6.5a5 5 0 0 1 5-5zM2 30c0-8.500 3-14 10-14s10 5.500 10 14z" /></svg>)}</span><strong className="gr">{p} %</strong></li>; })}</ul></section> : null}
      <section className="c g4"><div className="ce"><div><h2 className="gr">Los que más suman</h2><p className="su">{pT === '7' ? 'Puntos de esta semana' : pT === '30' ? 'Puntos desde el ' + dm(C.l30 || hoy) : 'Puntos de toda la T1'}</p></div></div>
        {TP.length ? <div className="top">{TP.map((x) => { const k = clave(x.n), n = limpio(x.n); return <button key={x.n} type="button" disabled={!k} onClick={() => D.ir('r/' + encodeURIComponent(k))} data-g={n + '|' + mil(x.p) + ' puntos|' + (x.w ? pl(x.w, 'evento ganado', 'eventos ganados') : 'Sin eventos ganados')} aria-label={n + ': ' + mil(x.p) + ' puntos'}><span className="dh-fo"><Ini k={k || undefined} n={n} z={0} /></span><span className="no">{n}</span><span className="ba" style={{ '--h': x.p / tm }}><strong className="gr">{x.p >= 1000 ? mil(x.p / 1000) + ' mil' : mil(x.p)}</strong></span></button>; })}</div> : <p className="su">Todavía nadie sumó puntos en estos días.</p>}</section>
      <section className="c g5"><h2 className="gr">Los últimos campeones</h2><ul className="ul">{cuatro.map((ll) => <li key={ll.n}><Lo sv={ll.sv} z={44} /><button type="button" onClick={() => D.ir('llave/' + encodeURIComponent(ll.n))}><b>{liga.campeon(ll)}</b><span>{liga.nombreLlave(ll) || 'Evento de ' + siglaDe(ll.sv)}</span></button><time>{ll.fecha}<br />{pl(ll.participantes, 'rapero', 'raperos')}</time></li>)}</ul>
        {ve ? <button type="button" className="vie" onClick={() => D.ir('eventos')}><span><span className="gr">{limpio(ve.nombre)}</span><span className="dh-p">En {siglaDe(ve.sv)}, {liga.dia(utc(ve.cuando))}{/M$/.test(liga.dia(utc(ve.cuando))) ? ' ET' : ''}</span></span><Lo sv={ve.sv} z={44} /></button> : null}</section>
      <Sepas D={D} />
      <p className="nota">Números reales de la T1, contados el {dm(String(S.t).slice(0, 10))}. Septiembre sale alto porque ahí cuentan los de siempre, y por eso la primera barra sale toda gris.</p>
      {gl ? <div className="gl" ref={glr} aria-hidden="true">{gl.t.map((x, i) => (i ? <span key={x}>{x}</span> : <b key={x}>{x}</b>))}</div> : null}
      {win && win.t === 'sem' ? <Ventana t="Semana por semana" cerrar={() => setWin(null)}><Tabla c={['Semana del', 'Raperos', 'Nuevos', 'Eventos']} f={[...C.sem].reverse().map((x) => [dm(x.l), x.g, x.n, x.e])} /></Ventana> : null}
      {win && win.t === 'con' ? <Ventana t="Los servidores" cerrar={() => setWin(null)}><Tabla c={['Servidor', '30 días', 'Mejor mes', 'Raperos', 'Último']} f={C.sv.map((s) => [siglaDe(s.k), s.e, s.m, s.g || '', dm(s.u)])} /></Ventana> : null}
      {win && win.t === 'dia' ? <Ventana t="Día por día" cerrar={() => setWin(null)}><Tabla c={['Día', 'Raperos, promedio', 'Su mejor día', 'Eventos en la T1']} f={DL.map((t, i) => [t[0].toUpperCase() + t.slice(1), prom[i].m, prom[i].x, prom[i].e])} /></Ventana> : null}
      {sW ? <Ventana key={sW.k} t={nomSv(liga, sW.k)} sv={sW.k} cerrar={() => setWin(null)}><dl className="da"><div><dd className="gr">{sW.e}</dd><dt>eventos en 30 días</dt></div><div><dd className="gr">{sW.m}</dd><dt>en su mejor mes</dt></div><div><dd className="gr">{sW.g || '0'}</dd><dt>raperos en 30 días</dt></div><div><dd className="gr">{dm(sW.u)}</dd><dt>último evento</dt></div></dl>
        <div className="mi" role="img" style={{ gridTemplateColumns: 'repeat(' + sW.w.length + ',1fr)' }} aria-label={'Eventos por semana: ' + sW.w.join(', ')}>{sW.w.map((x, i) => <i key={C.sem[i].l} style={{ '--h': (x / mW) * 0.84 }}>{x === mW && sW.w.indexOf(mW) === i ? <b>{x}</b> : null}</i>)}</div><p className="mx"><span>{dm(C.sem[0].l)}</span><span>Eventos por semana</span><span>Hoy</span></p>
        <div className={cls('db', !D.hay.ajustes && 'uno')}><Escribir s={sW} liga={liga} />{D.hay.ajustes ? <button type="button" onClick={() => { setWin(null); D.va('ajustes/servidores/' + sW.k); }}>Ver sus ajustes</button> : null}</div></Ventana> : null}
    </div>
  );
}

/** Un mensaje listo para copiar, con sus números: escribirles lo haces tú */
function Escribir({ s, liga }) {
  const [ya, setYa] = useState('');
  const n = nomSv(liga, s.k), t = '¡Hola, equipo de ' + n + '! En los últimos 30 días hicieron ' + pl(s.e, 'evento', 'eventos') + (s.m > s.e ? ', y en su mejor mes fueron ' + s.m : ', su mejor mes hasta ahora') + '. ¿Qué tienen en mente para las próximas semanas? Si les sirve que lo anunciemos o les armemos la llave, cuenten con nosotros.';
  const copia = () => { const p = navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(t) : Promise.reject(new Error('sin')); p.then(() => setYa('ok'), () => setYa('no')); };
  return <><button type="button" onClick={copia}>{ya === 'ok' ? 'Copiado, ya puedes pegarlo' : 'Copiar un mensaje para ellos'}</button>{ya ? <p className="dh-msj" role="status">{t}</p> : null}</>;
}
