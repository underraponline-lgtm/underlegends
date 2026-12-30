// EL SALÓN DE LA FAMA: quién ganó más títulos, los dos que van primero, la escalera de podios, los récords, las insignias
// que casi nadie tiene, las figuras de cada semana, los últimos campeones, los campeones de liga y los que terminaron
// el Pase. Los datos son los de hoy: `/api/salon` (`useSalon()`), `records` e `insignias` del lobby, `/api/perfiles`,
// `ligas.salon` y `/api/avisos/pases`. Lo que en `web/src/salon2.jsx` no está exportado (`primeros()`, `insDificiles()`,
// `filasFig()`) está copiado en chico.
// ⚠️ Sin dato no hay pieza: cada sección se apaga sola, y mientras `/api/salon` no llega no se dibuja lo que sale de ahí.
import { useState } from 'react';
import { MESES, limpio, num, siglaDe } from '../../liga.js';
import { useSalon } from '../../mesawards.jsx';
import { usePases } from '../../pase.js';
import { fondoEn, fondoPropio, useFondos } from '../../fondos.js';
import { Tarjeta } from '../piezas.jsx';
import { SIN_NOMBRE, nombreSv, usePerfilesLiga } from './eventos_util.jsx';
import { BandaNominados, Estante } from './ligas_lista.jsx';
import { Car, Flechas, aPerfil, cap, coma, cierreDe, diaCorto, diaDe, diaSin, escenaLg, feDia, ju, pl, sumaDias, useFila } from './ligas_util.jsx';

const DIFICIL = 25;
// cómo se dice cada récord (los de la maqueta), por su id
const RQ = { ovr: 'La nota más alta en su tarjeta', pts: 'Puntos de Temporada', ev: 'Eventos en una temporada', wr: 'De sus duelos, ganados', pod: 'Podios en una temporada', racha: 'Podios seguidos',
  fin: 'Finales', sem: 'Semifinales', srv: 'Servidores donde compitió', duv: 'Duelos ganados', mev: 'Puntos en un solo evento', grande: 'Raperos en una sola llave', dia: 'Eventos en un solo día', rdu: 'Duelos ganados seguidos' };
const G_SH = 'linear-gradient(90deg,rgba(3,3,4,.35),rgba(3,3,4,.72) 34%,rgba(3,3,4,.5) 70%)', G_DOS = 'linear-gradient(90deg,rgba(3,3,4,.72),rgba(3,3,4,.25))', G_AH = 'linear-gradient(90deg,rgba(3,3,4,.2),rgba(3,3,4,.66) 45%)';
const detalle = (r) => {
  if (!r.x || r.id === 'dia' || r.id === 'rdu') return '';
  if (r.id === 'grande') return siglaDe(String(r.x).replace(/^raperos\s*·\s*/, '').trim());
  return (r.id === 'mev' ? 'en ' : '') + limpio(r.x);
};
/** Las insignias que tienen pocos, de la más rara a la menos. Sin las de los MES AWARDS ni las de la gala: son una por premio */
function insDificiles(liga, perf) {
  const cat = liga.d.insignias || [];
  const P = (perf && perf.p) || null;
  if (!cat.length || !P) return [];
  const por = {};
  Object.entries(P).forEach(([k, p]) => (p.ins || []).forEach(([id, t]) => { (por[id] = por[id] || []).push([k, t]); }));
  return cat.filter(([id]) => !String(id).startsWith('mes_') && !String(id).startsWith('gala_'))
    .map(([id, , n, desc]) => ({ id, n, desc, quien: (por[id] || []).sort((a, b) => String(a[1]).localeCompare(String(b[1]))).map((x) => x[0]) }))
    .filter((x) => x.quien.length && x.quien.length <= DIFICIL)
    .sort((a, b) => a.quien.length - b.quien.length);
}
const semana = (d) => { const a = sumaDias(d, -7), b = sumaDias(d, -1); return a.slice(5, 7) === b.slice(5, 7) ? Number(a.slice(8, 10)) + ' al ' + diaCorto(b) : diaCorto(a) + ' al ' + diaCorto(b); };

export default function Salon({ liga }) {
  const S = useSalon();
  const perf = usePerfilesLiga();
  const pub = usePases();
  const [todas, setTodas] = useState(false);
  const fIns = useFila();
  const FO = useFondos() || {};
  // el fondo de cada uno es el suyo (el que eligió para su perfil): sin fondo, una escena nuestra
  const fondoDe = (k, grad, otro) => { const f = liga.T && liga.T[k]; const q = f ? { cc: f.cc, sv: f.sv } : {}; const u = (k && (fondoEn(FO[k], 'perfil', q) || fondoPropio(FO[k], 'fila', q))) || (otro ? "url('" + otro + "')" : ''); return u ? { backgroundImage: grad + ',' + u } : undefined; };
  const kDe = (n) => (liga.fila(n) || liga.fila(limpio(n)) || {}).k || '';
  const camp = (S && S.campeones) || null;
  const top = ((camp && camp.top) || []).map(([n, t]) => ({ n, t, k: kDe(n) }));
  const esc = S && S.escalera && S.escalera.total ? S.escalera : null;
  const tabla = liga.d.tabla || [];
  const tem = tabla.filter((f) => f.pos && !f.fc).sort((a, b) => a.pos - b.pos)[0];
  const com = tabla.filter((f) => f.rg && !f.fc).sort((a, b) => (b.sc || 0) - (a.sc || 0))[0];
  const { fin } = cierreDe(liga);
  const recs = liga.d.records || [];
  const ins = insDificiles(liga, perf);
  const figs = S && Array.isArray(S.semanas) ? S.semanas.map(([f, fn, fp, rn, rp]) => [liga.diaClave(f), fn ? [kDe(fn), fn, fp] : null, rn ? [kDe(rn), rn, rp] : null]).filter((x) => x[0] && (x[1] || x[2])) : [];
  const ult = (camp && camp.ult) || [];
  const porT = (pub && pub.salon) || {};
  const pases = Object.keys(porT).sort().reverse().reduce((o, t) => o.concat((porT[t] || []).filter(([k]) => liga.existe(k))), []);
  const nada = S && !top.length && !tem && !com && !recs.length;
  // en qué escalón van los que más arriba están: `[nombre, podios, índice del escalón]`
  const enPaso = (j) => (esc.top || []).filter((x) => x[2] === j).slice(0, 3);
  // tu escalón: los podios de tu fila de la escalera (`top` trae a los de más arriba) o los de tu perfil, de todas las temporadas
  const miFila = esc && liga.yo ? (esc.top || []).find((x) => kDe(x[0]) === liga.yo.k) : null;
  const misPod = miFila ? miFila[1] : (liga.yo && Number(liga.yo.pod)) || 0;
  const mio = esc && misPod ? (esc.pasos || []).reduce((m, p, i) => (p[0] <= misPod ? i : m), -1) : -1;
  const fig = (x) => (x ? <><Car k={x[0]} n={x[1]} z={48} /><span><i className="n2">{x[0] ? liga.nombreDe(x[0], x[1]) : limpio(x[1])}</i>{x[2] ? <small>{num(x[2])} puntos</small> : null}</span></> : null);
  return (
    <>
      {top.length ? (
        <section className="lg-sh" style={fondoDe(top[0].k, G_SH, escenaLg(liga, 'mercado'))}>
          <div className="an">
            {top[0].k ? <Tarjeta k={top[0].k} lazy={false} /> : <Car n={top[0].n} z={236} />}
            <div>
              <h1 className="gr"><span>{top[0].k ? liga.nombreDe(top[0].k, top[0].n) : limpio(top[0].n)}</span><b>{top[0].t}</b><span>{top[0].t === 1 ? 'título' : 'títulos'}</span></h1>
              <p className="q">Nadie ganó más.{camp.total ? ' Entre todos van ' + num(camp.total) + ' desde que empezó la Temporada.' : ''}</p>
            </div>
            {top.length > 1 ? (
              <ol>{top.slice(1, 9).map((t, i) => (
                <li key={t.n} className={i ? '' : 'dos'} style={i ? undefined : fondoDe(t.k, G_DOS, escenaLg(liga, 'plaza'))}><Car k={t.k} n={t.n} z={i ? 60 : 84} /><span>{t.k ? <a href={aPerfil(t.k)}>{liga.nombreDe(t.k, t.n)}</a> : limpio(t.n)}</span><b className="gr">{t.t}</b></li>
              ))}</ol>
            ) : null}
          </div>
        </section>
      ) : (
        <section className="lg-no"><div className="an"><h1 className="gr">Salón de la fama</h1><p>{nada ? 'Todavía no hay campeones esta Temporada. Entran solos con el primero.' : 'Los que ya ganaron, y lo que hace falta para estar aquí.'}</p></div></section>
      )}
      {tem || com ? (
        <section className="lg-ah">
          <div className="an">
            <h2 className="gr">{liga.pre ? 'Los ' + (tem && com ? 'dos ' : '') + 'que terminaron primero' : 'Los ' + (tem && com ? 'dos ' : '') + 'que van primero ahora'}</h2>
            <p>{liga.pre ? 'Así cerró la Temporada.' : fin ? 'Queda escrito cuando cierre la Temporada, el ' + diaDe(fin) + '.' : 'Queda escrito cuando cierre la Temporada.'}</p>
            <ul>
              {tem ? <li style={fondoDe(tem.k, G_AH, escenaLg(liga, 'plaza'))}><Tarjeta k={tem.k} /><span><small>Temporada</small><b className="gr"><a href={aPerfil(tem.k)}>{limpio(tem.n)}</a></b>{tem.pts ? num(tem.pts) + ' puntos. ' : ''}El que más hizo.</span></li> : null}
              {com ? <li style={fondoDe(tem && com.k === tem.k ? '' : com.k, G_AH, escenaLg(liga, 'metro'))}><Tarjeta k={com.k} carta="competitivo" /><span><small>Competitivo</small><b className="gr"><a href={aPerfil(com.k)}>{limpio(com.n)}</a></b>{coma(com.sc)} de 100. El que mejor lo hizo.</span></li> : null}
            </ul>
          </div>
        </section>
      ) : null}
      <BandaNominados liga={liga} />
      {esc && (esc.pasos || []).length ? (
        <section className="lg-ec" id="lgs-escalera">
          <div className="an">
            <h2 className="gr">La escalera</h2>
            <p>Cada podio te sube.{mio >= 0 ? ' Llevas ' + misPod + ': estás en ' + esc.pasos[mio][2] + (esc.pasos[mio + 1] ? ' y te ' + (esc.pasos[mio + 1][0] - misPod === 1 ? 'falta uno' : 'faltan ' + (esc.pasos[mio + 1][0] - misPod)) + ' para ' + esc.pasos[mio + 1][2] : '') + '.' : ' Con el primero ya estás adentro.'}</p>
            <ol>{esc.pasos.map(([u, , nom, n], i) => (
              <li key={nom} style={{ '--i': i }} className={i === mio ? 'soy' : ''}>
                <span className="ca">{i === mio ? <><Car k={liga.yo.k} n={liga.yo.n} z={56} /><em>Tú</em></> : enPaso(i).map((x) => <Car key={x[0]} k={kDe(x[0])} n={x[0]} z={56} />)}</span>
                <div><b className="gr">{nom}</b><small>{pl(u, 'podio', 'podios')}</small><span>{pl(n || 0, 'rapero', 'raperos')}</span></div>
              </li>
            ))}</ol>
            <p className="nota">Vale quedar campeón, segundo o en semifinales, en cualquier temporada. La tarjeta cuenta sólo la de ahora, por eso da menos.</p>
          </div>
        </section>
      ) : null}
      {recs.length ? (
        <section className="lg-re">
          <div className="an">
            <h2 className="gr">Los récords</h2>
            <ul>{recs.filter((r) => RQ[r.id]).map((r, i) => {
              const v = typeof r.v === 'number' ? num(r.v) : r.id === 'wr' ? String(r.v).replace('.', ',') : String(r.v);
              const d = detalle(r);
              return (
                <li key={r.id} className={'r' + (i % 5)}>
                  <b className="gr">{v}</b>
                  <span>{RQ[r.id]}</span>
                  <div>{r.k ? <Car k={r.k} n={r.n} z={48} /> : null}<strong>{r.k ? <a href={aPerfil(r.k)}>{liga.nombreDe(r.k, r.n)}</a> : r.id === 'dia' && /^\d+\/\d+$/.test(String(r.n)) ? Number(String(r.n).split('/')[0]) + ' de ' + MESES[Number(String(r.n).split('/')[1]) - 1]
                    : cap(limpio(r.n || '').toLowerCase())}{d && !r.k && r.id !== 'grande' ? ', ' + d : ''}</strong></div>
                </li>
              );
            })}</ul>
          </div>
        </section>
      ) : null}
      {ins.length ? (
        <section className="lg-ig">
          <div className="an lg-cb"><div><h2 className="gr">Las insignias que casi nadie tiene</h2><p>De la más rara a la menos rara.</p></div><Flechas fila={fIns} que="Insignias" /></div>
          <ul className="lg-ro" ref={fIns}>{ins.map((x) => (
            <li key={x.id}>
              <b className="gr nn">{x.quien.length}</b><h3 className="gr">{x.n}</h3><p>{x.desc}</p>
              <div>{x.quien.slice(0, 6).map((k) => <Car key={k} k={k} z={52} />)}</div>
              <small>{x.quien.length > 2 ? x.quien.slice(0, 2).map((k) => liga.nombreDe(k, '')).join(', ') : ju(x.quien.map((k) => liga.nombreDe(k, '')))}{x.quien.length > 2 ? ' y ' + (x.quien.length - 2) + ' más' : ''}</small>
            </li>
          ))}</ul>
        </section>
      ) : null}
      {figs.length ? (
        <section className="lg-fg">
          <div className="an">
            <h2 className="gr">Las figuras de cada semana</h2>
            <p>Quien más sumó y quien más sorprendió entre los nuevos.</p>
            <table>
              <thead><tr><th scope="col">Semana</th><th scope="col">Figura</th><th scope="col">Revelación</th></tr></thead>
              <tbody>{figs.slice(0, todas ? 99 : 6).map((x) => <tr key={x[0]}><th scope="row">{semana(x[0])}</th><td>{fig(x[1])}</td><td>{fig(x[2])}</td></tr>)}</tbody>
              {figs.length > 6 ? (
                <tbody><tr className="mr"><td colSpan={3}><button type="button" className="lk" aria-expanded={todas} onClick={() => setTodas(!todas)}>{todas ? 'Ver sólo las últimas' : 'Ver las ' + figs.length + ' semanas'}</button></td></tr></tbody>
              ) : null}
            </table>
          </div>
        </section>
      ) : null}
      {ult.length ? (
        <section className="lg-ul ca" id="lgs-ultimos">
          <div className="an">
            <h2 className="gr">Los últimos campeones</h2>
            <ol>{ult.map((x) => (
              <li key={x.ll}>
                <a href={'#/llave/' + encodeURIComponent(x.ll)}>
                  {x.eq ? null : (x.camp || []).slice(0, 3).map((n) => <Car key={n} k={kDe(n)} n={n} z={56} />)}
                  <span><b>{x.eq ? 'El equipo ' + String((x.camp || [])[0] || '') : ju((x.camp || []).map((n) => limpio(n)))}</b>
                    <small>{SIN_NOMBRE.test(limpio(x.ev || '')) || !limpio(x.ev || '') ? 'Evento de ' + nombreSv(liga, x.sv) : limpio(x.ev) + ', ' + siglaDe(x.sv)}{x.dia ? ', ' + feDia(liga, x.dia) : ''}</small></span>
                  {x.n > 1 ? <em className="gr">{x.n}<small>{x.n === 1 ? 'título' : 'títulos'}</small></em> : null}
                </a>
              </li>
            ))}</ol>
          </div>
        </section>
      ) : null}
      <Estante liga={liga} titulo="Campeones de liga" id="lgs-campeones" />
      {pases.length ? (
        <section className="lg-ps5">
          <div className="an">
            <h2 className="gr">Terminaron los 50 niveles del Pase</h2>
            <ul>{pases.map(([k, cuando]) => <li key={k}><Car k={k} z={140} /><b className="gr"><a href={aPerfil(k)}>{liga.nombreDe(k, '')}</a></b><small>{cuando ? cap((() => { const d = feDia(liga, new Date(cuando).toISOString()); return d === 'hoy' || d === 'ayer' ? d : d.replace(/^\S+ /, ''); })()) : ''}</small></li>)}</ul>
            <a className="lk" href="#/pase">Ver el Pase</a>
          </div>
        </section>
      ) : null}
    </>
  );
}
