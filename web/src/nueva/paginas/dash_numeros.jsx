// 📊 «NÚMEROS» DEL DASHBOARD: cuánta gente compite, si vuelve, qué hace en la página y qué hacer con eso. Traspasado del artifact (`num()`, `MAS` y
// compañía de `staff.html`): la semana en verde, la meta, comparar dos semanas, las dos filas de pestañas y una vista blanca por pestaña.
//
// Quién compitió sale de `datos/semanas.json` (público). Lo de la página, los Puntos, el Pase y las crews, de `/api/avisos/dueno`: sólo cantidades.
// Lo que lleva nombres (quién entró, el camino de cada uno) lo contesta el Worker sólo al dueño, y aquí sólo se dibuja con `D.owner`.
//   dash_numeros_gente.jsx    las vistas de «La gente»
//   dash_numeros_pagina.jsx   las de «La página y lo demás»
//   dash_numeros_ahora.jsx    quién está ahora y quién entró
import { useState } from 'react';
import { usarCss } from '../../css.js';
import { hoyET, masDias, medirSemana, movimientos, rangoSem, useSemanas } from '../../dashboard.jsx';
import css from './dash_numeros.css?inline';
import { Bt, Cargando, Sel, mil, pl, Tab } from './dash_nucleo.jsx';
import { Mas, Quien, Tabla, elDia, signo } from './dash_numeros_piezas.jsx';
import * as G from './dash_numeros_gente.jsx';
import * as P from './dash_numeros_pagina.jsx';
import * as Uso from './dash_numeros_uso.jsx';
import Ahora from './dash_numeros_ahora.jsx';

/** La meta de raperos por semana que puso Dlx (20/12/2026): la misma que la línea de «Hoy» */
const META = { n: 200, hasta: '2027-01-31', txt: 'el 31 de enero' };
/** Las vistas: [clave, nombre, quién la dibuja, si hay con qué]. Las marcadas son nuevas, como en el artifact */
const GRU = [['La gente', [['vu', 'Quién vuelve', G.Vuelve], ['qq', 'Qué lleva a qué', G.Lleva, (D) => D.owner, 1], ['di', 'Día por día', G.Dias], ['se', 'Por servidor', G.PorServidor, null, 1], ['de', 'De dónde llegan', G.Llegan, null, 1], ['eq', 'El equipo', G.Equipo, null, 1]]],
  ['La página y lo demás', [['pa', 'La página', P.Pagina], ['ac', 'Qué hace la gente', P.Hacen], ['us', 'Botón por botón', Uso.Botones, (D) => !!D.d.redes, 1], ['es', 'Lo que se escucha', Uso.Escuchan, (D) => !!D.d.redes, 1], ['bm', 'Buscados y misiones', P.Buscados, (D) => D.owner, 1], ['re', 'Las redes', P.Redes, (D) => !!D.d.redes, 1], ['ps', 'El Pase', P.Pase], ['pu', 'Los Puntos', P.Puntos], ['cr', 'Las crews', P.Crews],
    ['ch', 'Los chats', P.Chats, (D) => D.ve('reportes')], ['dr', 'Dragón Drops', P.Drops]]]];

/** Cuántos días van de esa semana, si es la de ahora; 0 si ya cerró */
const vanDias = (w, hoy) => { const n = Math.round((Date.parse(hoy + 'T12:00:00Z') - Date.parse(w.lunes + 'T12:00:00Z')) / 864e5) + 1; return n >= 1 && n < 7 ? n : 0; };

function Semana({ ss, hoy }) {
  const u = ss.length - 1, [i0, setI] = useState(null), i = i0 == null ? (ss[u].raperos || !u ? u : u - 1) : i0, w = ss[i], k = vanDias(w, hoy);
  const a = medirSemana(ss, i, k), b = i ? medirSemana(ss, i - 1, k) : null, h = u - i;
  const L = [['raperos', 'Compitieron'], ['volvieron', 'Volvieron'], ['debut', 'Nuevos'], ['batallas', 'Batallas'], ['eventos', 'Eventos']];
  return (
    <section className="sf-sm"><header><h3 className="gr">{h === 0 ? 'Esta semana' : h === 1 ? 'Semana pasada' : h === 2 ? 'Hace dos semanas' : 'Hace ' + h + ' semanas'}</h3><div><Bt k="f" disabled={!i} onClick={() => setI(i - 1)}>Antes</Bt><Bt k="f" disabled={i === u} onClick={() => setI(i + 1)}>Después</Bt></div></header>
      <ul>{L.map(([c, t], j) => { const d = b ? a[c] - b[c] : null; return <li key={c} className={j ? undefined : 'o'}><strong className="gr">{mil(a[c])}</strong><b>{t}</b><span>{d == null ? 'Es la primera' : d === 0 ? 'Igual que la anterior' : signo(d) + ' que la anterior'}{k && !j ? ' a estas alturas' : ''}</span></li>; })}</ul>
      <p className="nu-sm">{rangoSem(w.lunes)}{k ? '. Va por el día ' + k + ' de 7: se compara con los mismos días.' : ''}</p></section>
  );
}
function Meta({ ss, hoy }) {
  const C = ss.filter((w) => w.completa), w = C[C.length - 1];
  if (!w || hoy > META.hasta) return null;
  const n = w.raperos, x = C.slice(-5), paso = x.length > 1 ? (n - x[0].raperos) / (x.length - 1) : 0, falta = META.n - n, sem = paso > 0 ? Math.ceil(falta / paso) : 0, ant = C[C.length - 2], d = ant ? n - ant.raperos : 0;
  return (
    <section className="sf-met"><div><h3 className="gr">La meta: {META.n} por semana</h3><p>Personas que compiten, para {META.txt}. {falta > 0 ? 'La última semana entera compitieron ' + mil(n) + ' y faltan ' + mil(falta) + '.' : 'La última semana entera compitieron ' + mil(n) + ': ya se llegó.'}</p></div>
      <i role="img" aria-label={mil(n) + ' de ' + META.n} style={{ '--w': Math.min(1, n / META.n) }} /><p><b>{d ? signo(d) + ' que la semana anterior.' : 'Igual que la semana anterior.'}</b> {falta <= 0 ? '' : sem && sem < 27 ? 'A este paso llegas el ' + elDia(masDias(w.lunes, 7 * sem)) + '.' : paso <= 0 ? 'En el último mes no viene subiendo: a este paso no se llega.' : 'A este paso falta más de medio año.'}</p></section>
  );
}
function Comparar({ D, S, ss, hoy }) {
  const C = ss.map((w, i) => i).filter((i) => ss[i].completa), [a, setA] = useState(C.length ? C[C.length - 1] : ss.length - 1), [b, setB] = useState(Math.max(0, a - 1)), [ig, setIg] = useState(true);
  const k = ig ? vanDias(ss[a], hoy) || vanDias(ss[b], hoy) : 0, x = medirSemana(ss, a, k), y = medirSemana(ss, b, k), U = D.d.uso_semanas || [], pag = (i) => { const w = U.find((z) => z.lunes === ss[i].lunes); return w ? (k ? (vanDias(ss[i], hoy) ? w : w.k) : w) || {} : {}; }, px = pag(a), py = pag(b), m = movimientos(S, a);
  const op = ss.map((w, i) => [i, 'Del ' + rangoSem(w.lunes).replace('–', ' al ') + (vanDias(w, hoy) ? ', va' : '')]).reverse(), cu = (p, q) => (p == null || q == null ? 'sin dato' : signo(p - q));
  const F = [['Compitieron', 'raperos'], ['Volvieron', 'volvieron'], ['Nuevos', 'debut'], ['Batallas', 'batallas'], ['Eventos', 'eventos'], ['Veces que se compitió', 'part'], ['No volvieron más', 'fuera']].map(([t, c]) => [t, x[c], y[c]])
    .concat([['En la página o el bot', px.personas, py.personas], ['Con su cuenta en la página', px.web, py.web], ['Usaron el bot', px.bot, py.bot], ['Hicieron algo', px.hacen, py.hacen]]).filter((f) => f[1] != null || f[2] != null);
  const v = (n) => (n == null ? 'sin dato' : mil(n)), nom = (L) => (L.length ? L.map((n, i) => <span key={n + i}>{i ? ', ' : ''}<Quien D={D} n={n} /></span>) : 'Nadie');
  const w = ss[a], top = m && m.sumaron[0];
  return (
    <details className="sf-cmp"><summary>Comparar dos semanas</summary><div className="sf-fo dos"><Sel t="Una semana" v={a} op={op} pon={(z) => setA(Number(z))} /><Sel t="La otra semana" v={b} op={op} pon={(z) => setB(Number(z))} /></div>
      {vanDias(ss[a], hoy) || vanDias(ss[b], hoy) ? <label className="nu-ck"><input type="checkbox" checked={ig} onChange={(e) => setIg(e.target.checked)} />Contar los mismos días en las dos</label> : null}
      <Tabla et="Las dos semanas, lado a lado" H={['', 'Una', 'Otra', 'Cambio']} L={F.map(([t, p, q]) => [t, v(p), v(q), cu(p, q)])} />
      {top ? <p>El que más sumó en la primera: <Quien D={D} n={top.n} />, {pl(top.dPts, 'punto', 'puntos')}.</p> : null}
      <Mas t="Quiénes, en la primera semana">{m ? <><h4>Los que más sumaron</h4><Tabla et="Los que más sumaron" H={['', 'Puntos', 'Puesto']} L={m.sumaron.map((f) => [<Quien key="q" D={D} n={f.n} />, '+' + mil(f.dPts), f.pos ? '#' + f.pos : 'sin puesto'])} />
        {m.subieron.length ? <><h4>Los que más subieron</h4><Tabla et="Los que más subieron" H={['', 'Subió', 'Puesto']} L={m.subieron.map((f) => [<Quien key="q" D={D} n={f.n} />, '+' + f.dPos, '#' + f.pos])} /></> : null}
        {m.bajaron.length ? <><h4>Los que más bajaron</h4><Tabla et="Los que más bajaron" H={['', 'Bajó', 'Puesto']} L={m.bajaron.map((f) => [<Quien key="q" D={D} n={f.n} />, '−' + Math.abs(f.dPos), '#' + f.pos])} /></> : null}</> : null}
        <h4>Compitieron por primera vez ({mil((w.debut || []).length)})</h4><p className="nu-n">{nom(w.debut || [])}</p><h4>Volvieron después de faltar ({mil((w.regreso || []).length)})</h4><p className="nu-n">{nom(w.regreso || [])}</p>
        {w.completa ? <><h4>No volvieron más ({mil((w.fuera || []).length)})</h4><p className="nu-n">{nom(w.fuera || [])}</p></> : null}</Mas></details>
  );
}

export default function Numeros({ D, partes }) {
  usarCss('n-dash-numeros', css);
  const S = useSemanas(true), hoy = hoyET(), ss = S && S.semanas && S.semanas.length ? S.semanas : null, k0 = partes[0] === 'nuevos' ? 'vu' : partes[0] === 'co' ? 'di' : partes[0];
  const G2 = GRU.map(([t, L]) => [t, L.filter((x) => !x[3] || x[3](D))]), todas = [].concat(...G2.map((x) => x[1])), en = todas.find((x) => x[0] === k0), Vista = en && en[2], gr = en ? G2.findIndex((x) => x[1].includes(en)) : -1, aho = k0 === 'ahora' && D.owner;
  // 30/12/2026, Dlx: «muy importante, organizado». Primero el resumen; cada grupo muestra sólo sus vistas
  const TS = [['', 'Resumen'], ...G2.map(([t, L]) => [L[0][0], t]), D.owner ? ['ahora', 'Ahora mismo'] : null].filter(Boolean), on = aho ? 'ahora' : en ? G2[gr][1][0][0] : '';
  return (
    <div className="sf-an"><Tab L={TS} on={on} va={(k) => D.va('numeros' + (k ? '/' + k : ''))} et="Partes de los números" />
      {on ? null : ss ? <><Semana ss={ss} hoy={hoy} /><Meta ss={ss} hoy={hoy} /><Comparar D={D} S={S} ss={ss} hoy={hoy} /></> : S === null ? <Cargando t="Leyendo las semanas" /> : <section className="sf-sm"><header><h3 className="gr">Sin las semanas</h3></header><p>No se pudieron leer los números de los eventos. Vuelve a entrar en un momento.</p></section>}
      {en ? <><div className="sf-ta nu-su" role="group" aria-label={G2[gr][0]}>{G2[gr][1].map(([k, n, , , nu]) => <button key={k} type="button" aria-pressed={k === en[0]} onClick={() => D.va('numeros/' + k)}>{n}{nu ? <> <b>Nuevo</b></> : null}</button>)}</div>
        <Vista key={partes[0] || en[0]} D={D} S={ss ? S : null} hoy={hoy} parte={partes[0]} /></> : null}
      {aho ? <Ahora D={D} hoy={hoy} /> : null}</div>
  );
}
