// 👀 «Ahora mismo»: quién está en la página, quién entró y el camino de cada uno. Lleva nombres, así que el Worker se lo contesta sólo al dueño.
import { useEffect, useState } from 'react';
import { siglaDe } from '../../liga.js';
import { AYUDA_CAMINO, durTxt, enSecc, hace, hh, quienTxt } from '../../dashboard.jsx';
import { HECHO, nombrePaso } from '../../camino.jsx';
import { Bt, Caja, Cargando, Ini, Tab, mil, pide, pl, porque } from './dash_nucleo.jsx';
import { Lista, Mas, Mayu, Nada, Tabla, corto, elDia, juntas, limpiaT } from './dash_numeros_piezas.jsx';

const nom = (x) => limpiaT(x.n || x.dn || quienTxt(x)) || 'Sin nombre';
const horaDe = (t) => new Date(t).toLocaleTimeString('es', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit', hour12: true }).replace(/\s?a\.?\s?m\.?/i, ' AM').replace(/\s?p\.?\s?m\.?/i, ' PM');
/** El camino de una persona, paso por paso */
function Camino({ D, x, cierra }) {
  const [r, setR] = useState(null);
  useEffect(() => { let v = true; pide('dueno-pasos', { quien: x.quien }).then((y) => { if (v) setR(y); }); return () => { v = false; }; }, [x.quien]);
  const P = (r && r.pasos) || [], ds = [...new Set(P.map((p) => p.dia))];
  return (
    <div className="nu-cm"><h4>El camino de {nom(x)}</h4>{!r ? <Cargando /> : !r.ok ? <Nada>{porque(r).replace('guardar', 'leer')}</Nada> : <>
      {(r.hechos || []).length ? <p>{r.hechos.map((h) => Mayu(limpiaT((HECHO[h.que] || [h.que])[0])) + ' (' + corto(h.dia) + ')').join('. ')}.</p> : null}
      {P.length ? <Lista xs={ds} n={2} k="nu-li">{(d) => <li key={d}><b>{Mayu(elDia(d))}</b><p>{P.filter((p) => p.dia === d).map((p) => horaDe(p.t) + ', ' + limpiaT(nombrePaso(p.que, AYUDA_CAMINO))).join('. ')}.</p></li>}</Lista> : <Nada>No hay pasos guardados en {pl(r.dias || 0, 'día', 'días')}.</Nada>}</>}
      <div className="sf-aa">{x.k ? <Bt k="f" onClick={() => D.ir('r/' + x.k)}>Ver su perfil</Bt> : null}<Bt k="f" onClick={cierra}>Cerrar</Bt></div></div>
  );
}
const RANGOS = [['7d', '7 días'], ['temp', 'Temporada'], ['hist', 'Desde siempre'], ['fechas', 'Elegir fechas']];
function MasActivos({ hoy, abre }) {
  const [g, setG] = useState('7d'), [a, setA] = useState(''), [b, setB] = useState(hoy), [r, setR] = useState(null), listo = g !== 'fechas' || (a && b && a <= b);
  useEffect(() => {
    if (!listo) return undefined; let v = true; setR(null);
    const t = setTimeout(() => pide('dueno-ahora', g === 'fechas' ? { rango: g, desde: a, hasta: b } : { rango: g }).then((x) => { if (v) setR(x); }), g === 'fechas' ? 500 : 0);
    return () => { v = false; clearTimeout(t); };
  }, [g, a, b, listo]);
  const L = (r && r.gente) || [], de = (r && r.desde) || {}, falta = r && r.a && [de.dias, de.min].filter(Boolean).sort().pop();
  return (
    <><Tab L={RANGOS} on={g} va={setG} et="De cuándo" />
      {g === 'fechas' ? <div className="nu-fe"><label><span>Desde</span><input type="date" value={a} max={b || hoy} onChange={(e) => setA(e.target.value)} /></label><label><span>Hasta</span><input type="date" value={b} min={a} max={hoy} onChange={(e) => setB(e.target.value)} /></label></div> : null}
      {!listo ? <Nada>Elige las dos fechas.</Nada> : !r ? <Cargando /> : !r.ok ? <Nada>{porque(r).replace('guardar', 'leer')}</Nada> : L.length ? <><p>{pl(r.total || L.length, 'persona entró', 'personas entraron')} con su cuenta.{falta && falta > r.a ? ' Los días y los minutos se guardan desde el ' + elDia(falta) + '.' : ''}</p>
        <Lista xs={L} n={20} k="sf-fs" todos>{(x, i) => <li key={(x.quien || '') + i}><Ini k={x.k} n={nom(x)} /><div><b>{nom(x)}</b><span>{pl(x.dias || 0, 'día', 'días')}{x.min ? ', ' + durTxt(x.min * 6e4) : ''}{x.acc ? ', ' + pl(x.acc, 'cosa hecha', 'cosas hechas') : ''}{x.bot ? ', el bot ' + pl(x.bot, 'día', 'días') : ''}{x.ult ? '. La última, el ' + corto(x.ult) : ''}</span></div>{x.quien ? <Bt k="f" onClick={() => abre(x)}>Su camino</Bt> : null}</li>}</Lista></> : <Nada>Nadie en esas fechas.</Nada>}</>
  );
}
export default function Ahora({ D, hoy }) {
  const [r, setR] = useState(null), [t, setT] = useState('en'), [de, setDe] = useState(null);
  useEffect(() => {
    let v = true; const f = () => { if (!document.hidden) pide('dueno-ahora').then((x) => { if (v) setR((y) => (x.ok || !y ? x : y)); }); };
    f(); const i = setInterval(f, 6e4); return () => { v = false; clearInterval(i); };
  }, []);
  if (!r || !r.ok) return <Caja t="Ahora mismo" k="dl">{r ? <Nada>{porque(r).replace('guardar', 'leer')}</Nada> : <Cargando />}</Caja>;
  const A = r.ahora || {}, con = A.con || [], sin = A.sin || 0, n = con.length + sin, H = Array.from({ length: 24 }, (_, h) => (r.horas || []).find((x) => x.h === h) || { n: 0, nc: 0 }), m = Math.max(1, ...H.map((x) => x.n)), p = H.findIndex((x) => x.n === m), dias = Math.max(1, r.horas_dias || 1), V = r.videos || {}, eq = (r.staff || []).concat(r.equipo || []), S = Object.entries(A.secc || {}).sort((a, b) => b[1] - a[1]);
  const Q = { en: [r.entraron || [], (x) => pl(x.dias || 0, 'día', 'días') + (x.visto ? ', ' + limpiaT(hace(x.visto)) : '')], eq: [eq, (x) => juntas((x.roles || []).map(([a, s]) => limpiaT(a) + (s && s.length ? ' de ' + juntas(s.map(siglaDe)) : ''))) || pl(x.web || 0, 'día', 'días')], vi: [V.con || [], (x) => pl(x.dias || 0, 'día', 'días')], ma: [(r.enganche || {}).mas_tiempo || [], (x) => durTxt(x.ms)] }[t];
  return (
    <Caja t="Ahora mismo" k="dl"><div className="sf-g2 z"><div><div className="sf-gn"><strong className="gr">{mil(n)}</strong><p>en la página. {mil(con.length)} con su cuenta y {mil(sin)} sin entrar.</p></div>
      <div className="sf-hr" role="img" aria-label={'Gente por hora, en ' + pl(dias, 'día', 'días') + '. La más llena, ' + hh(p) + ', con ' + mil(m / dias)}>{H.map((x, h) => <i key={h} className={h === p ? 'o' : undefined} style={{ '--h': (x.n / m).toFixed(3) }} />)}</div><p className="sf-ej"><span>12 AM</span><span>La hora más llena, {hh(p)}</span><span>11 PM</span></p>
      {con.length ? <ul className="sf-fs">{con.slice(0, 6).map((x, i) => <li key={x.quien + i}><Ini k={x.k} n={nom(x)} /><div><b>{nom(x)}</b><span>{Mayu(limpiaT(enSecc(x.s)))}{x.ini ? ', hace ' + durTxt(Date.now() - x.ini) : ''}{x.pest > 1 ? ', ' + mil(x.pest) + ' pestañas' : ''}</span></div><Bt k="f" onClick={() => setDe(x)}>Su camino</Bt></li>)}</ul> : null}{con.length > 6 ? <Mas t={'Los otros ' + mil(con.length - 6)}><ul className="sf-qi">{con.slice(6).map((x, i) => <li key={x.quien + i}><Ini k={x.k} n={nom(x)} z={40} /><b><button type="button" className="nu-q" onClick={() => setDe(x)}>{nom(x)}</button></b></li>)}</ul></Mas> : null}
      {S.length ? <p>Están en {juntas(S.slice(0, 4).map(([s, k]) => limpiaT(enSecc(s)).replace(/^en /i, '') + ' (' + mil(k) + ')'))}.</p> : null}</div>
      <div><Tab L={[['en', 'Entraron', r.entraron_n], ['eq', 'El equipo', (r.staff_n || 0) + (r.equipo_n || 0) || eq.length], ['vi', 'En Videos', (V.con || []).length], ['ma', 'Más rato']]} on={t} va={setT} et="Quiénes" />
        {Q[0].length ? <Lista key={t} xs={Q[0]} n={10} k="sf-qi" todos>{(x, i) => <li key={(x.quien || '') + i}><Ini k={x.k} n={nom(x)} z={40} /><b><button type="button" className="nu-q" onClick={() => setDe(x)}>{nom(x)}</button><small>{Q[1](x)}</small></b></li>}</Lista> : <Nada>Nadie en estos 7 días.</Nada>}
        <p className="d2">{t === 'en' ? 'Con su cuenta, en 7 días.' : t === 'eq' ? 'Los que entraron en 7 días. Activos, ' + mil((r.staff_activos || 0) + (r.equipo_activos || 0)) + '.' : t === 'vi' ? 'Abrieron Videos en 7 días' + (V.sin ? ', y ' + mil(V.sin) + ' sin cuenta' : '') + '.' : 'Los que más tiempo pasaron, en 7 días.'} Toca un nombre para ver su camino.</p></div></div>
      {de ? <Camino key={de.quien} D={D} x={de} cierra={() => setDe(null)} /> : null}
      <Mas t="Los más activos, por fechas"><MasActivos hoy={hoy} abre={setDe} /></Mas>
      {(r.por_dia || []).length ? <Mas t="Con cuenta y sin cuenta, día por día"><Tabla et="Con cuenta y sin cuenta" H={['', 'Con su cuenta', 'Sin entrar']} L={r.por_dia.slice().reverse().map((x) => [corto(x.dia), mil(x.con), mil(x.sin)])} /></Mas> : null}</Caja>
  );
}
