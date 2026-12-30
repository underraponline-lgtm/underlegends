// 🪂 LA LLAVE DE DOBLE ELIMINACIÓN (`#/llave/<n>`), la de la maqueta pieza por pieza (`vDo()` de perfiles.html): quién ganó y
// cuántas ganó después de perder la primera, el camino de cada uno, ganadores, perdedores y la gran final.
// `DobleCuadro` es sólo la llave: si el evento tiene grabación, lo abre la ventana de siempre (eventos_llave.jsx) y va ahí adentro.
import { useMemo, useState } from 'react';
import { usarCss } from '../../css.js';
import maqE from './entidad_maq.css?inline';
import cssE from './entidad.css?inline';
import maq from './llave_maq.css?inline';
import css from './llave.css?inline';
import { limpio, num, quienMira } from '../../liga.js';
import { accion } from '../../piezas.jsx';
import { VentanaReporte } from '../reportar.jsx';
import { diaLargo, escena, ju, nombreLl, nombreSv } from './eventos_util.jsx';
import { AltoFijo } from '../alto.jsx';
import { Compartir, Nomb, bajar } from './entidad_util.jsx';
import { CaraL, Caras, Columnas, Lado, Rondas, esMio, nomLado } from './llave_cuadro.jsx';
import { idDe, leerDoble, partes } from './llave_forma.js';
import { Y } from './llave_viva.jsx';

const CORTO = { 'Campeón': ['1.º', 'o'], 'Subcampeón': ['2.º', 'p'], Tercero: ['3.º', 'b'], Cuarto: ['4.º', ''], Semifinal: ['Sem', ''], Cuartos: ['Cua', ''], Octavos: ['Oct', ''], Dieciseisavos: ['16v', ''] };
const nota1 = (x) => Number(x).toFixed(1).replace('.', ',');
const enG = (r) => (/^final/i.test(r) ? 'Final de ganadores' : 'Ganadores, ' + r.replace(/^Semifinales$/, 'Semifinal').toLowerCase());
const enP = (r) => (/^final/i.test(r) ? 'Final de perdedores' : 'Perdedores, ' + r.toLowerCase());

/** Ganadores, perdedores y la gran final, con las rayas. `D`: `leerDoble()`; `Q`: a quién se sigue */
export function DobleCuadro({ liga, D, Q, tocar }) {
  usarCss('n-entidad', maqE + cssE);
  usarCss('n-llave', maq + css);
  const [g, setG] = useState(D.G.length - 1);
  const [p, setP] = useState(D.P.length - 1);
  const vistos = [];
  D.P.forEach((r, i) => { vistos[i] = new Set(); r.b.forEach((b) => (b[0] || []).forEach((s) => vistos[i].add(s))); });
  const bajo = (s, i) => i > 0 && !vistos.slice(0, i).some((v) => v.has(s));
  const cruce = (de) => (b, i) => <div className="px-x">{(b[0] || []).map((s) => <Lado key={s} liga={liga} s={s} g={!b[1] ? 'n' : b[1] === s ? 'g' : 'p'} on={Q === s} tocar={tocar}>{de && bajo(s, i) ? <i className="px-ba1" role="img" aria-label="Acaba de bajar de ganadores" /> : null}</Lado>)}</div>;
  const dos = D.G.length > 1 && D.G.every((r, i) => !i || r.b.length * 2 === D.G[i - 1].b.length);
  return (
    <section className="px-ll px-l2" id="pfll" aria-label="La llave"><div className="an">
      <div className="px-tt"><h2 className="gr">La llave</h2><p>Con la primera derrota bajas a perdedores y sigues. Con la segunda, te vas. Toca a alguien y arriba sale su camino</p></div>
      <h3 className="gr">Ganadores</h3><Rondas R={D.G} on={g} poner={setG} que="Elige una ronda de ganadores" /><Columnas R={D.G} on={g} h="h4" raya={!dos} cruce={cruce(false)} />
      {D.P.length ? <><h3 className="gr">Perdedores</h3><p className="px-fl2"><i className="px-ba1" />acaba de bajar de ganadores</p><Rondas R={D.P} on={p} poner={setP} que="Elige una ronda de perdedores" /><Columnas R={D.P} on={p} h="h4" raya cruce={cruce(true)} /></> : null}
    </div>
      {D.gran && D.gran.ls.length > 1 ? <div className="px-gf"><div className="an"><h3 className="gr">La gran final</h3><div id="pfgf">{D.gran.ls.slice(0, 2).flatMap((s, i) => [i ? <i key="vs" className="gr">vs</i> : null,
        <button key={s} type="button" className={!D.gran.g ? '' : D.gran.g === s ? 'g' : 'p'} data-ql={s} aria-pressed={Q === s} onClick={() => tocar(s)}><CaraL liga={liga} n={partes(s)[0]} c="xg" />
          <span><em>{!D.gran.g ? 'Finalista' : D.gran.g === s ? 'Campeón' : 'Segundo'}</em><b className="gr">{nomLado(liga, s)}</b><small>{D.ganG === s ? 'Llegó sin perder, por ganadores' : 'Llegó por perdedores'}</small></span></button>])}</div></div></div> : null}
    </section>
  );
}

/** Por dónde pasó alguien: cada batalla, en qué llave fue y qué le costó perder */
export function CaminoDoble({ liga, D, Q, sub }) {
  const nom = (s) => nomLado(liga, s);
  // el cuadro guarda el alto del camino más largo: cambiar de persona no mueve la llave
  const largos = useMemo(() => D.gente.map((s) => { const c = D.camino(s); return [s, c.length + c.filter((x) => !x.gano).length]; }).sort((a, b) => b[1] - a[1]).slice(0, 5).map((x) => x[0]), [D]);
  const uno = (Q, sub) => { const P = D.camino(Q); return <>
      <div className="px-kq"><CaraL liga={liga} n={partes(Q)[0]} c="g" /><div><h3 className="gr">{esMio(liga, Q) ? 'Tu camino' : 'El camino de ' + nom(Q)}</h3><p>{sub}</p></div></div>
      <ol className="px-kd">{P.map((x, i) => (
        <li key={i} className={x.falta ? '' : x.gano ? 'g' : 'p'}><em>{x.q === 'f' ? 'Gran final' : x.q === 'g' ? enG(x.r) : enP(x.r)}</em><Caras liga={liga} ls={x.otros} />
          <span>{x.falta ? 'Le toca con' : x.gano ? 'Le ganó a' : 'Perdió con'}<strong>{ju(x.otros.map(nom))}</strong>
            {x.gano || x.falta ? null : <small>{i < P.length - 1 ? 'Bajó a perdedores' : D.sub === Q ? 'Quedó segundo' : P.filter((y) => !y.gano).length > 1 ? 'Segunda derrota: fuera' : 'No volvió a salir'}</small>}</span></li>))}</ol></>; };
  return (
    <section className="px-pi" aria-label="El camino de cada uno"><div className="an"><AltoFijo className="px-ka" id="pfka" aria-live="polite" otras={largos.map((s) => uno(s, 'Campeón'))}>{uno(Q, sub)}</AltoFijo></div></section>
  );
}

export default function LlaveDoble({ liga, n, ll, ir, children }) {
  usarCss('n-entidad', maqE + cssE);
  usarCss('n-llave', maq + css);
  const D = useMemo(() => leerDoble(ll), [ll]);
  const yo = D.gente.find((s) => esMio(liga, s)) || '';
  const [ql, setQl] = useState('');
  const [t, setT] = useState('pun');
  const [rep, setRep] = useState(false);
  const dc = quienMira().dc;
  const Q = ql || D.camp || yo || D.gente[0] || '';
  const nom = (s) => nomLado(liga, s);
  const N = ll.notas || {}, notaDe = (s) => (N.v ? N.v[String(partes(s)[0] || '').replace(/[\u{1F1E6}-\u{1F1FF}]/gu, '').trim().toLowerCase()] : null);
  // la tabla trae el nombre a su manera: se junta con el de la llave por la persona
  const deLlave = (s, k) => D.gente.find((x) => idDe(x) === idDe(s)) || D.gente.find((x) => k && partes(x).some((y) => (liga.quien(y) || {}).k === k)) || s;
  const nR = (r) => Number((/^Ronda (\d+)/.exec(r) || [0, 0])[1]);
  const T = (ll.tabla || []).map((x) => {
    const s = deLlave(x[0], x[3] || (liga.quien(x[0]) || {}).k), fijo = /^(Campeón|Subcampeón|Tercero|Cuarto)$/.test(x[1]);
    return { s, p: fijo ? x[1] : D.camino(s).length ? D.donde(s) : x[1], pts: Number(x[2]) || 0, nota: notaDe(x[0]) };
  }).sort((a, b) => b.pts - a.pts || (nR(a.p) && nR(b.p) ? nR(b.p) - nR(a.p) : 0));
  const de = (s) => T.find((x) => x.s === s) || { p: '', pts: 0 };
  const res = (p) => CORTO[p] || (nR(p) ? ['R' + nR(p), ''] : ['Cua', '']);
  const q = de(Q);
  const sub = [nR(q.p) ? 'Fuera en la ' + q.p.toLowerCase() + ' de perdedores' : q.p, q.pts ? '+' + num(q.pts) + ' puntos' : ''].filter(Boolean).join(', ');
  const cam = D.camp ? D.camino(D.camp) : [], cae = cam.findIndex((x) => !x.gano), tras = cae >= 0 ? cam.slice(cae + 1) : [];
  const fecha = liga.fechaLlave(ll), titulo = nombreLl(liga, ll), inf = ll.info || {};
  const orgs = liga.orgsDe(inf).map((o) => limpio(o.f ? o.f.n : o.n)).filter(Boolean);
  const mvp = N.mvp && N.v && N.v[N.mvp] != null ? T.find((x) => partes(x.s).some((y) => idDe(y) === idDe(N.mvp))) : null;
  const ins = ((ll.gente || {}).ins || []).length, esc = liga.d.r2 ? liga.d.r2 + '/web/ia-callejon.webp' : escena(ll.sv);
  const nums = [mvp ? [nota1(N.v[N.mvp]), 'La figura: ' + nom(mvp.s), 'La nota más alta de la noche'] : null, [ll.participantes || D.gente.length, 'raperos', D.gente.some((s) => partes(s).length > 1) ? 'En equipos' : 'Uno contra uno'],
    [D.batallas, 'batallas', D.jugadas < D.batallas ? 'Con ganador, ' + D.jugadas : 'Todas con ganador'], ins ? [ins, 'se anotaron', 'Compitieron ' + (ll.participantes || D.gente.length)] : null].filter(Boolean);
  const revisado = [inf.link ? 'La anunciaron antes en el servidor' : '', orgs.length ? (orgs.some((o) => D.gente.some((s) => partes(s).map(idDe).includes(idDe(o)))) ? 'Quien la organizó también compitió' : 'Quien la organizó no compitió') : '', ''].filter(Boolean);
  if (revisado.length) revisado.push('No es copia de otra llave');
  const PES = [['pun', 'Puntos'], ['num', 'En números'], ['ver', revisado.length ? 'Cómo se revisó' : '¿Algo está mal?']].filter((x) => x[0] !== 'pun' || T.length);
  const on = PES.some((x) => x[0] === t) ? t : PES[0][0];
  const ver = (s) => { setQl(s); };
  return (
    <div className="pfx px-lld">
      <section className="px-h px-hl px-hd" aria-label="Quién ganó">{esc ? <img className="px-fo" src={esc} alt="" /> : null}<div className="an px-lg2">
        <div className="px-l0"><p className="px-l1"><button type="button" onClick={() => ir('sv/' + ll.sv)} aria-label={nombreSv(liga, ll.sv)}><img className="px-lo" src={liga.logo(ll.sv)} alt="" width="256" height="256" /></button>
          <span><b>{titulo}</b>{dc ? '' : 'Torneo de rap improvisado, '}{fecha ? diaLargo(liga.diaClave(fecha)).replace(/^\S+ /, '') + '. ' : ''}{ll.participantes || D.gente.length} raperos</span></p>
          {D.camp ? <>
            <div className="px-w"><div className="px-wf">{partes(D.camp).slice(0, 2).map((x) => <CaraL key={x} liga={liga} n={x} c="xg" />)}</div><div><p className="px-gan gr">{partes(D.camp).length > 1 ? 'Ganaron' : 'Ganó'}</p><Nomb n={nom(D.camp)} /></div></div>
            <p className="px-wq"><Caras liga={liga} ls={[D.sub]} /><span>En la gran final le ganó a <b>{nom(D.sub)}</b>. {de(D.camp).pts ? <strong>+{num(de(D.camp).pts)} puntos</strong> : null}</span></p>
          </> : <p className="px-wq"><span>La gran final todavía no está cargada.</span></p>}
          <div className="px-ac"><button type="button" className="bt" onClick={(e) => bajar(e, 'pfll')}>Ver la llave</button><Compartir ruta={'llave/' + n} texto={titulo} /></div></div>
        {tras.length > 1 ? <div className="px-o8"><p><b className="gr">{tras.length}</b><span className="gr">seguidas después de perder la primera</span></p>
          <div style={{ '--n': tras.length }}>{tras.map((x, i) => <span key={i}><CaraL liga={liga} n={partes(x.otros[0])[0]} />{nom(x.otros[0])}</span>)}</div></div> : null}
      </div></section>
      <CaminoDoble liga={liga} D={D} Q={Q} sub={sub} />
      <DobleCuadro liga={liga} D={D} Q={Q} tocar={ver} />
      <section className="px-tl" aria-label="Los detalles"><div className="an">
        <div className="px-ps" role="group" aria-label="Elige qué ver">{PES.map(([k, x]) => <button key={k} type="button" aria-pressed={k === on} onClick={() => setT(k)}>{x}</button>)}</div>
        <div className="px-pn">
          {on === 'pun' ? <><ol className="px-pu2">{T.map((x) => (
            <li key={x.s} className={yo && x.s === yo ? 'px-yoo' : ''}><button type="button" onClick={() => ver(x.s)}><b className={'gr ' + res(x.p)[1]}>{res(x.p)[0]}</b><Caras liga={liga} ls={[x.s]} />
              <span><strong>{nom(x.s)}</strong>{yo && x.s === yo ? 'Tú. ' : ''}{CORTO[x.p] && CORTO[x.p][1] === '' && x.p !== 'Cuarto' ? x.p + '. ' : nR(x.p) ? x.p + '. ' : ''}{x.nota != null ? 'Nota ' + nota1(x.nota) : ''}</span><em className="gr">{x.pts ? '+' + num(x.pts) : '0'}</em></button></li>))}</ol>
            <p className="px-ay">La nota va del 1 al 10. Sube con cada batalla que ganas, y más si el otro venía mejor.</p></> : null}
          {on === 'num' ? <dl className="px-nn">{nums.map((x) => <div key={x[1]}><dd className="gr">{typeof x[0] === 'number' ? num(x[0]) : x[0]}</dd><dt><b>{x[1]}</b>{x[2]}</dt></div>)}</dl> : null}
          {on === 'ver' ? <div className={'px-vr' + (revisado.length ? '' : ' u')}>{revisado.length ? <ul>{revisado.map((x) => <li key={x}>{x}</li>)}</ul> : null}<div><h3>¿Algo está mal?</h3><div className="px-rp" role="group" aria-label="Qué está mal">{['El ganador', 'Falta o sobra alguien', 'Un nombre', 'Otra cosa'].map((r) => <button key={r} type="button" onClick={() => (dc ? setRep(true) : accion.entrar())}>{r}</button>)}</div>
            <p>{dc ? 'Toca qué es y lo revisa una persona.' : 'Con tu cuenta nos puedes avisar.'}</p>
            {(ll.links || [])[0] ? <a className="lk" href={ll.links[0]} target="_blank" rel="noopener">Ver la imagen original</a> : null}</div></div> : null}
        </div>
        <VentanaReporte tipo="resultado" abierta={rep} alCerrar={() => setRep(false)} de={{ n, nombre: titulo, sub: nombreSv(liga, ll.sv), nombres: D.gente.flatMap(partes).slice(0, 60) }} />
      </div></section>
      {children}
      <Y liga={liga} sv={ll.sv} dc={dc} />
    </div>
  );
}

/** La llave doble adentro de la ventana de un evento con grabación: el camino y el cuadro, sin la portada */
export function DobleEnVentana({ liga, ll }) {
  const D = useMemo(() => leerDoble(ll), [ll]);
  const [ql, setQl] = useState('');
  const Q = ql || D.gente.find((s) => esMio(liga, s)) || D.camp || D.gente[0] || '';
  return <div className="pfx"><CaminoDoble liga={liga} D={D} Q={Q} sub={Q === D.camp ? 'Campeón' : Q === D.sub ? 'Segundo' : ''} /><DobleCuadro liga={liga} D={D} Q={Q} tocar={setQl} /></div>;
}
