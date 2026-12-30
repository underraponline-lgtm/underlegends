// 👥 LADO A LADO (29/12/2026, Dlx: «la idea es que sea cómodo para el staff resolver esas dudas»): las dos personas de la pregunta, o el nombre
// de la llave y quiénes pueden ser, con lo mismo de cada una en el mismo renglón. Arriba de la evidencia, para contestar sin abrir nada.
import { useEffect, useState } from 'react';
import { pedirLlaves } from '../../dashboard.jsx';
import { limpio, siglaDe } from '../../liga.js';
import { Bt, Ini, cls, pl } from './dash_nucleo.jsx';
import { elDia } from './dash_decidir_util.js';
import { useDetalle } from './ligas_util.jsx';
import { eventosDe, indice, juntos, ladosDePersona, nombrePais, ccDe, personaDe } from './dash_decidir_gente.js';

/** El índice de las llaves: `undefined` cargando, `null` no se pudo */
export function useIndice(si) {
  const [ix, setIx] = useState(undefined);
  useEffect(() => { if (!si) return undefined; let vivo = true; pedirLlaves().then((t) => { if (vivo) setIx(indice(t)); }); return () => { vivo = false; }; }, [si]);
  return ix;
}
const evT = (x) => x.nombre + (x.dia ? ', ' + elDia(x.dia) : ''), junta = (xs) => (xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' y ' + xs[xs.length - 1]);

/** Lo que se ve de los cruces entre ellos, dicho en frases. `ojo`: pesa en contra de que sean el mismo */
function cruces(L, ix, v) {
  const [a, ...bs] = L.cols, out = [];
  if (L.dos) out.push({ ojo: true, t: L.dos.replace(/^👥 ?/u, '') + '.' });
  if (!ix || L.mismo) return out;
  // lo mismo dicho de varios va en una sola frase: «A, B y C nunca han competido en LKR»
  const nunca = [], sin = [], una = new Map();
  for (const b of bs) {
    const js = juntos(ix, a.raw, b.raw), suyos = eventosDe(ix, b.raw), n = Number(v.n) || 0, ahi = n && suyos.some((x) => Number(x.n) === n), enSv = v.sv ? suyos.filter((x) => x.sv === v.sv) : [];
    if (js.length === 1 && !js[0].rival) { const e = evT(js[0]); una.set(e, (una.get(e) || []).concat(b.nombre)); } else if (js.length) out.push({ ojo: true, t: a.nombre + ' y ' + b.nombre + (js.some((x) => x.rival) ? ' ya compitieron uno contra el otro' : ' estuvieron en la misma llave') + (js.length > 1 ? ' ' + js.length + ' veces' : '') + ': ' + junta(js.slice(0, 2).map(evT)) + '.' });
    else if (ahi) out.push({ ojo: true, t: b.nombre + ' ya está en esta llave con su nombre.' });
    else if (v.x0.p.tipo === 'Alias posible' || v.x0.p.tipo === 'alta') sin.push(b.nombre);
    if (v.x0.p.tipo === 'Nombre desconocido' && v.sv && !js.length && !ahi && !enSv.length) nunca.push(b.nombre);
    else if (v.x0.p.tipo === 'Nombre desconocido' && v.sv && !js.length && !ahi) out.push({ si: true, t: b.nombre + ' ha competido ' + (enSv.length === 1 ? 'una vez' : enSv.length + ' veces') + ' en ' + siglaDe(v.sv) + ', la última en ' + evT(enSv[0]) + '.' });
  }
  for (const [e, xs] of una) out.unshift({ ojo: true, t: a.nombre + (xs.length > 1 ? ' estuvo en la misma llave que ' + junta(xs) : ' y ' + xs[0] + ' estuvieron en la misma llave') + ': ' + e + '.' });
  if (sin.length) out.push({ t: a.nombre + (sin.length > 1 ? ' nunca estuvo en la misma llave que ' + junta(sin) : ' y ' + sin[0] + ' nunca estuvieron en la misma llave') + '.' });
  if (nunca.length) out.push({ t: junta(nunca) + (nunca.length > 1 ? ' nunca han' : ' nunca ha') + ' competido en ' + siglaDe(v.sv) + '.' });
  return out;
}

export const ladosDe2 = (v, liga) => (v.t === 'persona' && v.x0.p ? ladosDePersona(v.x0.p, liga) : null);
/** Con una sanción en pie se ve al lado del nombre, sin abrir la ficha */
export const San = ({ D, k }) => (k && k in (D.d.sanciones || {}) ? <em className="dd-sanc">Sancionado</em> : null);
export function Lado({ L, v, D, T, mira, corto }) {
  const ix = useIndice(true), C = L.cols, a = C[0], svA = new Set((a.h && a.h.sv) || []), pais = (c) => (c.f && c.f.cc) || ccDe(c.raw);
  const en = (c) => eventosDe(ix, c.raw), una = L.mismo ? C[1] : null;
  // cada renglón: el mismo dato de cada uno. Si nadie lo tiene, el renglón no sale
  const F = [
    ['País', C.map((c, i) => { const p = L.mismo && i === 0 ? '' : pais(c); return p ? { t: nombrePais(p), si: i > 0 && !L.mismo && p === pais(a) } : null; })],
    ['Eventos', C.map((c) => { const n = c === una || !L.mismo ? Math.max((c.f && c.f.ev) || 0, (c.h && c.h.ev) || 0, en(c).length) : 0; return n ? { t: pl(n, 'evento', 'eventos') + (c.f && c.f.sv ? ', más en ' + siglaDe(c.f.sv) : '') } : null; })],
    ['Lo último', C.map((c) => { if (L.mismo && c !== una) return null; const x = en(c)[0]; return x ? { t: evT(x) + (x.sv ? ', ' + siglaDe(x.sv) : ''), n: x.n } : null; })],
    ['Se anota', C.map((c, i) => (c.an ? { t: L.una && !i ? 'La misma cuenta' : c.an } : null))],
    ['En la llave', v.x0.p.tipo === 'Nombre desconocido' ? C.map((c, i) => { const x = i ? null : en(c).find((y) => Number(y.n) === Number(v.n)) || null; return x ? { t: x.bats.map((b) => b.r + (b.gano === false ? ', perdió con ' : b.gano ? ', le ganó a ' : ', contra ') + junta(b.contra)).join('. ') } : null; }) : []],
    ['Discord', C.map((c, i) => (L.una && !i ? { t: 'La misma cuenta' } : c.h && c.h.apodos.length ? { t: c.h.apodos.join(', ') } : null))],
    ['Está en', C.map((c, i) => (L.una && !i ? { t: 'Igual' } : c.h ? { t: c.h.nada ? 'Ningún servidor nuestro' : null, sv: c.h.sv.map((s) => [s, i > 0 && svA.has(s)]) } : null))],
    // en una sola pantalla, si todos son de DRA ya se lee en «Está en»
    ['DRA', corto && C.every((c, i) => (L.una && !i) || !c.h || c.h.dra) ? [] : C.map((c, i) => (L.una && !i ? { t: 'Igual' } : c.h && (c.h.sv.length || c.h.nada) ? { t: c.h.dra ? 'Es miembro' : 'No es miembro' } : null))],
  ].filter(([, xs]) => xs.some((x) => x && (x.t || (x.sv && x.sv.length))));
  const X = cruces(L, ix, v);
  return (
    <div className={cls('dd-lado', 'n' + C.length)} style={{ '--c': C.length }}>
      {ix === undefined ? <p role="status">Buscando si se han cruzado</p> : X.length ? <ul className="dd-cru">{X.map((x) => <li key={x.t} className={x.ojo ? 'no' : x.si ? 'si' : undefined}>{x.t}</li>)}</ul> : null}
      <table><caption className="ocu">Los datos de cada uno, lado a lado</caption>
        <thead><tr><td />{C.map((c, i) => <th key={i} scope="col"><small>{c.tit}</small><button type="button" className="dp-ca" onClick={() => mira(i)}><Ini k={c.f ? c.f.k : ''} n={c.nombre} z={44} /><b className={c.nombre.length > 13 ? 'l' : undefined}>{c.nombre}</b></button><San D={D} k={c.f && c.f.k} /></th>)}</tr></thead>
        <tbody>{F.map(([t, xs]) => <tr key={t}><th scope="row">{t}</th>{C.map((c, i) => { const x = xs[i]; return <td key={i} className={x && x.si ? 'si' : undefined} title={x && x.t && x.t.length > 40 ? x.t : undefined}>{!x ? <i className="na">Sin dato</i> : <>{x.t ? (x.n ? <button type="button" className="dd-lk" onClick={() => D.ir('llave/' + x.n)}>{x.t}</button> : <span className="dd-tx">{x.t}</span>) : null}{x.sv ? <span className="dd-svs">{x.sv.map(([s, dos]) => <em key={s} className={dos ? 'si' : undefined}>{s}</em>)}</span> : null}</>}</td>; })}</tr>)}
          <tr className="dd-ir"><th scope="row">Míralo</th>{C.map((c, i) => <td key={i}><Bt k="tx" onClick={() => mira(i)}>Perfil y Discord</Bt>{c.f && T && T.ficha && !(L.mismo && i === 0) ? <Bt k="tx" onClick={() => T.ficha(c.f.k)}>Su ficha</Bt> : null}</td>)}</tr></tbody></table>
    </div>
  );
}

/** Un nombre que se toca y muestra quién es, sin salir de aquí */
export const De = ({ D, n, sv }) => <button type="button" className="dp-no" onClick={() => { const f = personaDe(D.liga, n); D.mira({ k: f ? f.k : '', n: limpio(n) || n, raw: n, id: '' }, { sv }); }}>{limpio(n) || n}</button>;

/** 🏟️ La liga de la que se pregunta: su tabla y sus últimas batallas, para saber si terminó y quién la ganó sin salir de aquí */
export function LadoLiga({ L, D, parte = 0 }) {
  const { det } = useDetalle((D.liga.d.ligas || {}).t), F = ((det[L.id] || {}).fechas) || [], filas = (L.tabla || []).slice(0, 6);
  const ult = F.flatMap((f) => (f.b || []).map((b) => ({ f, b }))).filter(({ b }) => b[0] && b[1]).slice(0, 5);
  return (
    <div className="dd-lado dd-liga">
      {parte === 2 ? null : <><ul className="dd-cru">
        <li>{pl(L.bat || 0, 'batalla', 'batallas')} en {pl(F.length || 1, 'fecha', 'fechas')}{F[0] ? ', la última el ' + elDia(F[0].d) : ''}.</li>
        {L.pend ? <li className="no">{L.pend === 1 ? 'Le queda una batalla anunciada sin resultado.' : 'Le quedan ' + L.pend + ' batallas anunciadas sin resultado.'}</li> : null}
      </ul>
      <table><caption className="ocu">La tabla de {L.n}</caption><thead><tr><th scope="col">Tabla</th><th scope="col">Batallas</th><th scope="col">Ganó</th><th scope="col">Puntos</th></tr></thead>
        <tbody>{filas.map((x, i) => <tr key={x[0]}><th scope="row">{i + 1}. <De D={D} n={x[0]} sv={L.sv} /></th><td>{x[1]}</td><td>{x[2]}</td><td><b>{x[3]}</b></td></tr>)}</tbody></table></>}
      {ult.length && parte !== 1 ? <table><caption className="ocu">Sus últimas batallas</caption><thead><tr><th scope="col">Lo último</th><th scope="col" /></tr></thead>
        <tbody>{ult.map(({ f, b }, i) => <tr key={i}><td>{elDia(f.d)}</td><td>{b[2] ? <><b><De D={D} n={b[2]} sv={L.sv} /></b> le ganó a <De D={D} n={b[2] === b[0] ? b[1] : b[0]} sv={L.sv} /></> : <><De D={D} n={b[0]} sv={L.sv} /> contra <De D={D} n={b[1]} sv={L.sv} />, sin resultado</>}</td></tr>)}</tbody></table> : null}
    </div>
  );
}
