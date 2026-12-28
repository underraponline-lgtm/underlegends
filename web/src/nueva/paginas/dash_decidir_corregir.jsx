// ✏️ «¿QUÉ ESTABA MAL?»: corregir una llave o una liga desde su reporte, con los mismos cambios que hacía el Dashboard de antes
// (`Corregir` y `CorregirLiga`): el servidor y el ciclo no cambian. Va adentro de la tarjeta abierta, sobre blanco.
// ⚠️ Lo que ya está así no se manda: se dice y se ofrece cerrar el reporte.
import { useEffect, useRef, useState } from 'react';
import { POR_NC, POR_PTS, causaDe, esId, hoyEt, ligaDe, partes, pedirLigasDet, sinMencion } from '../../dashboard.jsx';
import { limpio, siglaDe } from '../../liga.js';
import { Bt } from './dash_nucleo.jsx';
import { useLlave } from './dash_decidir_evid.jsx';
import { elDia } from './dash_decidir_util.js';

const Op = ({ L, v, pon, et }) => <div className="sf-op" role="group" aria-label={et}>{L.filter(Boolean).map(([k, t]) => <button key={k} type="button" aria-pressed={v === k} onClick={() => pon(k)}>{t}</button>)}</div>;
const Campo = ({ t, v, pon, ph, lista, max = 60, tipo = 'text', refe }) => (
  <label className="sf-in2"><span>{t}</span><input type={tipo} ref={refe} value={v} maxLength={max} placeholder={ph} list={lista} autoComplete="off" onChange={(e) => pon(e.target.value)} />{esId(v) ? <small>Se busca por ese número en la Lista. Si no es de nadie, no se aplica.</small> : null}</label>
);
const Lista = ({ t, v, op, pon }) => <label className="sf-in2"><span>{t}</span><select value={v} onChange={(e) => pon(e.target.value)}>{op.map(([k, x]) => <option key={k} value={k}>{x}</option>)}</select></label>;
const PH = 'Su nombre o su ID';

function Pie({ nota, falta, ya, ocup, listo, aplicar, cerrar, children }) {
  return (
    <>{children}
      <p className="dd-nota" role="status">{ya || falta || nota}</p>
      <div className="sf-pf dd-pf">{ya ? <Bt k="v g" disabled={ocup} onClick={cerrar}>Cerrar el reporte</Bt> : <Bt k="v g" disabled={!listo || ocup} onClick={aplicar}>{ocup ? 'Guardando' : 'Aplicar'}</Bt>}</div></>
  );
}

/** Una llave: un nombre mal leído o un ganador. `manda(cuerpos, texto)` los manda de a uno */
export function CorregirLlave({ r, D, de, hermanos, manda, cerrar, ocup }) {
  const L = useLlave(r.llave), [modo, setModo] = useState(r.que === 'ganador' ? 'ganador' : 'nombre');
  const [f, setF] = useState({ nombre: '', quien: '', es: '', nuevo: '', bat: '', gana: '', todos: false }), pon = (o) => setF((x) => Object.assign({}, x, o));
  if (L === undefined) return <p role="status">Trayendo la llave</p>;
  if (!L) return <p>La llave #{r.llave} no está en la página, así que no se puede corregir desde aquí. Puedes cerrar el reporte.</p>;
  const nombres = [], bats = [], suma = (x) => { if (x && !nombres.includes(x)) nombres.push(x); };
  (L.tabla || []).forEach((x) => suma(x[0]));
  (L.rondas || []).forEach((ro, i) => (ro.b || []).forEach((b, j) => { (b[0] || []).forEach((l) => partes(l).forEach(suma)); if ((b[0] || []).length >= 2) bats.push({ k: i + ':' + j, ronda: ro.r, lados: b[0], g: b[1] }); }));
  const b = bats.find((x) => x.k === f.bat), nom = modo === 'nombre';
  const listo = nom ? !!f.nombre && (f.quien === 'reporta' || !!(f.quien === 'es' ? f.es : f.quien === 'nuevo' ? f.nuevo : '').trim()) : !!b && !!f.gana && f.gana !== b.g;
  const ya = !nom && b && f.gana && f.gana === b.g ? 'La llave ya dice que ganó ' + limpio(f.gana) + '. No hay nada que corregir.' : '';
  // con «quien lo mandó», sólo los reportes de esa misma persona: el ciclo usa al autor de cada uno
  const mismo = (h) => (!!h.de && h.de === r.de) || (!!(h.evid && h.evid.quien) && !!(r.evid && r.evid.quien) && h.evid.quien === r.evid.quien);
  const her = nom && f.quien === 'reporta' ? hermanos.filter(mismo) : hermanos;
  const aplicar = () => {
    const c = nom ? Object.assign({ accion: 'nombre', n: r.llave, nombre: f.nombre }, f.quien === 'reporta' ? { reporta: true } : f.quien === 'es' ? { es: sinMencion(f.es.trim()) } : { nuevo: sinMencion(f.nuevo.trim()) })
      : { accion: 'ganador', n: r.llave, ronda: b.ronda, lados: b.lados, ganador: f.gana };
    const quien = f.quien === 'reporta' ? de : (f.quien === 'es' ? f.es : f.nuevo).trim();
    manda([r].concat(f.todos ? her : []).map((h) => Object.assign({ id: h.id }, c)), nom ? 'Corregido: «' + limpio(f.nombre) + '» es ' + quien : 'Corregido: ganó ' + limpio(f.gana));
  };
  return (
    <div className="w dd-form"><Op et="Qué corregir" v={modo} pon={setModo} L={[['nombre', 'Un nombre'], ['ganador', 'El ganador']]} />
      {nom ? <><h4>¿Qué nombre está mal?</h4><Op et="El nombre que está mal" v={f.nombre} pon={(nombre) => pon({ nombre })} L={nombres.map((x) => [x, limpio(x) || x])} />
        {f.nombre ? <><h4>«{limpio(f.nombre)}» era</h4><Op et="Quién era" v={f.quien} pon={(quien) => pon({ quien })} L={[['reporta', de === 'Alguien' ? 'Quien lo mandó' : de + ', que lo mandó'], ['es', 'Otro de la Lista'], ['nuevo', 'Alguien nuevo']]} />
          {f.quien === 'es' ? <><Campo t="¿Quién?" v={f.es} pon={(es) => pon({ es })} ph={PH} lista={'ddl' + r.id} /><datalist id={'ddl' + r.id}>{(D.liga.d.tabla || []).map((x) => <option key={x.n} value={x.n} />)}</datalist></> : null}
          {f.quien === 'nuevo' ? <Campo t="¿Cómo se llama?" v={f.nuevo} pon={(nuevo) => pon({ nuevo })} ph="Agustín 🇺🇾" max={40} /> : null}</> : null}</>
        : <><Lista t="¿Qué batalla?" v={f.bat} pon={(bat) => pon({ bat, gana: '' })} op={[['', 'Elige la batalla']].concat(bats.map((x) => [x.k, limpio(x.ronda) + ': ' + x.lados.map(limpio).join(' o ') + (x.g ? '. Dice que ganó ' + limpio(x.g) : '. Sin ganador')]))} />
          {b ? <><h4>¿Quién la ganó?</h4><Op et="Quién la ganó" v={f.gana} pon={(gana) => pon({ gana })} L={b.lados.map((x) => [x, limpio(x) + (x === b.g ? ', como dice hoy' : '')])} /></> : null}</>}
      <Pie ya={ya} ocup={ocup} listo={listo} aplicar={aplicar} cerrar={cerrar} falta={listo ? '' : nom ? (f.nombre ? 'Elige quién era.' : 'Elige el nombre que está mal.') : b ? 'Elige quién la ganó.' : 'Elige la batalla.'}
        nota={'Cambia sólo en la #' + r.llave + ', en la próxima vuelta. A quien lo mandó le llega a su campana.'}>
        {her.length && listo ? <div className="sf-op"><button type="button" aria-pressed={f.todos} onClick={() => pon({ todos: !f.todos })}>{her.length === 1 ? 'Y también el otro reporte de esta llave' : 'Y también los otros ' + her.length + ' de esta llave'}</button></div> : null}</Pie></div>
  );
}

const GUIA = [['Alguien no sale en la tabla', '«Falta una batalla»: cargarla es lo que lo agrega. Si el bot se la dio a otro, «Una batalla».'], ['Alguien tiene de más', '«Una batalla», y ahí «No cuenta» o que era otro.'], ['Un nombre mal escrito, o dos que son uno', '«Un nombre».'], ['Puntos sin una batalla', '«Puntos sueltos».']];

/** Una liga: un nombre, una batalla, la que falta, un DF, puntos sueltos o el campeón */
export function CorregirLiga({ r, D, de, manda, cerrar, ocup }) {
  const lid = String(r.llave).slice(5), [det, setDet] = useState(undefined);
  useEffect(() => { let vivo = true; pedirLigasDet().then((x) => { if (vivo) setDet(x || null); }); return () => { vivo = false; }; }, []);
  const L = ligaDe(D.liga, r.llave) || (((det && det.lobby && det.lobby.ligas) || []).find((x) => x.id === lid)) || null, sv = L ? L.sv : '', nL = L ? limpio(L.n) : 'esta liga';
  const bats = ((((det && det.ligas) || {})[lid] || {}).fechas || []).flatMap((x) => (x.b || []).map((b) => ({ a: b[0], b: b[1], g: b[2], como: b[3], id: b[6], inv: b[8] || '', dia: x.d || '' }))).filter((b) => b.id);
  const nombres = [], suma = (x) => { if (x && !nombres.includes(x)) nombres.push(x); };
  suma(r.batalla); ((L && L.tabla) || []).forEach((x) => suma(x[0])); ((L && L.ult) || []).forEach((u) => u.slice(0, 2).forEach(suma)); bats.forEach((b) => { suma(b.a); suma(b.b); });
  const [modo, setModo] = useState(r.que === 'ganador' ? 'batalla' : r.que === 'otro' ? '' : 'nombre');
  const [f, setF] = useState({ nombre: r.batalla || '', quien: r.que === 'gente' && r.batalla ? 'invitado' : '', es: '', mismo: '', bat: '', acc: '', por: 'exhibicion', era: '', a: '', b: '', gana: '', como: 'directa', dia: hoyEt(), pn: '', pts: 3, pp: 1, pq: 'bono', c: '' });
  const pon = (o) => setF((x) => Object.assign({}, x, o)), refA = useRef(null), [foco, setFoco] = useState(false);
  useEffect(() => { if (foco && modo === 'falta' && refA.current) { refA.current.focus(); setFoco(false); } }, [foco, modo]);
  const b = bats.find((x) => x.id + '|' + x.a + '|' + x.b === f.bat), m = (x) => sinMencion(String(x).trim());
  const cambio = () => {
    if (modo === 'nombre') {
      if (!f.nombre) return null;
      if (f.quien === 'reporta') return { accion: 'nombre', nombre: f.nombre, reporta: true };
      if (f.quien === 'es') return f.es.trim() ? { accion: 'nombre', nombre: f.nombre, es: m(f.es) } : null;
      if (f.quien === 'mismo') return f.mismo && f.mismo !== f.nombre ? { tipo: 'nombre', nombre: f.nombre, es: f.mismo } : null;
      return f.quien === 'invitado' ? { tipo: 'invitado', quien: f.nombre } : null;
    }
    if (modo === 'batalla') {
      if (!b || !f.acc) return null;
      const par = { bat: b.id, a: b.a, b: b.b };
      if (f.acc === 'nc') return Object.assign({ tipo: 'no_cuenta', por: f.por }, par);
      const [k, lado, como] = f.acc.split(':'), n = lado === 'a' ? b.a : b.b, e2 = m(f.era);
      if (k === 'l') return e2 && e2.toLowerCase() !== n.toLowerCase() ? Object.assign({ tipo: 'lado', de: n, es: e2 }, par) : null;
      return k === 'i' ? Object.assign({ tipo: 'invitado', quien: n }, par) : Object.assign({ tipo: 'ganador', gana: n, como }, par);
    }
    if (modo === 'falta') return f.a.trim() && f.b.trim() && f.gana ? { tipo: 'cargar', a: m(f.a), b: m(f.b), gana: m(f.gana === 'a' ? f.a : f.b), como: f.como, dia: f.dia } : null;
    if (modo === 'df') return f.pn.trim() ? { tipo: 'df', nombre: m(f.pn), pts: Number(f.pts), dia: f.dia } : null;
    if (modo === 'puntos') return f.pn.trim() && Number(f.pp) ? { tipo: 'puntos', nombre: m(f.pn), pts: Number(f.pp), por: f.pq, dia: f.dia } : null;
    return modo === 'campeon' && f.c ? { tipo: 'campeon', c: f.c } : null;
  };
  const c = cambio(), id = 'ddn' + r.id, N = (x) => limpio(x) || x;
  const ya = c && c.tipo === 'ganador' && b.g === c.gana && b.como === c.como ? 'La liga ya dice que ' + N(c.gana) + ' la ganó así.' : c && c.tipo === 'invitado' && b && String(b.inv).includes(f.acc.split(':')[1]) ? 'Ya figura como invitado en esa batalla.' : '';
  const aplicar = () => manda([c.accion ? Object.assign({ id: r.id, liga: lid }, c) : { id: r.id, accion: 'cambio', liga: lid, sv, cambio: c, causa: causaDe(c) }], 'Corregido en ' + nL);
  const nota = { nombre: { reporta: 'Queda como su nombre en ' + (siglaDe(sv) || 'ese servidor') + ': en la liga y en sus llaves.', es: 'Queda como su nombre en ' + (siglaDe(sv) || 'ese servidor') + ': en la liga y en sus llaves.', mismo: 'Sólo en esta liga: los dos pasan a ser una fila.', invitado: 'Sus batallas valen para su rival, y sale de la tabla.' }[f.quien],
    batalla: f.acc === 'nc' ? 'Sale de la tabla para los dos.' : f.acc.startsWith('i') ? 'Vale para su rival, y el invitado no entra a la tabla.' : f.acc.startsWith('l') ? 'Sólo cambia en esta batalla.' : 'Cambia esa batalla, y la tabla con ella.', falta: 'La tabla lo suma con esa batalla. Si compitió varias, carga cada una.', puntos: 'Sólo puntos: no suma disputadas ni ganadas.', campeon: 'Cierra la temporada que se disputa.' }[modo] || '';
  const falta = c ? '' : modo === '' ? 'Elige qué corregir.' : modo === 'nombre' ? (f.nombre ? 'Elige quién es.' : 'Elige el nombre.') : modo === 'batalla' ? (b ? 'Elige qué pasó.' : 'Elige la batalla.') : 'Completa lo que falta.';
  const dl = <datalist id={id}>{nombres.map((x) => <option key={x} value={x} />)}</datalist>, dia = <Campo t="¿Qué día?" tipo="date" v={f.dia} pon={(x) => pon({ dia: x })} />;
  return (
    <div className="w dd-form"><Op et="Qué corregir" v={modo} pon={setModo} L={[['nombre', 'Un nombre'], ['batalla', 'Una batalla'], ['falta', 'Falta una batalla'], L && L.dfc ? ['df', 'Un DF'] : null, ['puntos', 'Puntos sueltos'], ['campeon', 'El campeón']]} />
      {modo === '' ? <ul className="sf-li dd-guia">{GUIA.map(([t, d]) => <li key={t}>{t}<small>{d}</small></li>)}</ul> : null}
      {modo === 'nombre' ? <><h4>¿Qué nombre de {nL} está mal?</h4><Op et="El nombre que está mal" v={f.nombre} pon={(nombre) => pon({ nombre })} L={nombres.map((x) => [x, N(x)])} />
        <Bt k="tx" onClick={() => { setModo('falta'); setFoco(true); }}>Falta alguien en la tabla: cargar su batalla</Bt>
        {f.nombre ? <><h4>«{N(f.nombre)}» es</h4><Op et="Quién es" v={f.quien} pon={(quien) => pon({ quien })} L={[['reporta', de === 'Alguien' ? 'Quien lo mandó' : de + ', que lo mandó'], ['es', 'Otro de la Lista'], ['mismo', 'El mismo que otro de la liga'], ['invitado', 'Un invitado']]} />
          {f.quien === 'es' ? <><Campo t="¿Quién?" v={f.es} pon={(es) => pon({ es })} ph={PH} lista={id + 'l'} /><datalist id={id + 'l'}>{(D.liga.d.tabla || []).map((x) => <option key={x.n} value={x.n} />)}</datalist></> : null}
          {f.quien === 'mismo' ? <Lista t="¿Cuál?" v={f.mismo} pon={(mismo) => pon({ mismo })} op={[['', 'Elige']].concat(nombres.filter((x) => x !== f.nombre).map((x) => [x, N(x)]))} /> : null}</> : null}</> : null}
      {modo === 'batalla' ? (det === undefined ? <p role="status">Trayendo las batallas</p> : !bats.length ? <p>No encuentro las batallas de esta liga en la página.</p>
        : <><Lista t="¿Qué batalla?" v={f.bat} pon={(bat) => pon({ bat, acc: '' })} op={[['', 'Elige la batalla']].concat(bats.map((x) => [x.id + '|' + x.a + '|' + x.b, N(x.a) + ' o ' + N(x.b) + (x.dia ? ', ' + elDia(x.dia) : '') + (x.g ? '. Ganó ' + N(x.g) + (x.como === 'replica' ? ' en réplica' : '') : '. Sin resultado') + (x.inv ? '. Con invitado' : '')]))} />
          {b ? <><h4>¿Qué pasó?</h4><Op et="Qué pasó" v={f.acc} pon={(acc) => pon({ acc })} L={[['a', b.a], ['b', b.b]].flatMap(([l, n]) => [['g:' + l + ':directa', 'Ganó ' + N(n)], ['g:' + l + ':replica', 'Ganó ' + N(n) + ' en réplica']]).concat([['a', b.a], ['b', b.b]].flatMap(([l, n]) => [['i:' + l, N(n) + ' fue invitado'], ['l:' + l, '«' + N(n) + '» era otro']]), [['nc', 'No cuenta']])} />
            {f.acc === 'nc' ? <><h4>¿Por qué no cuenta?</h4><Op et="Por qué no cuenta" v={f.por} pon={(por) => pon({ por })} L={POR_NC} /></> : null}
            {f.acc.startsWith('l:') ? <><Campo t="¿Quién era?" v={f.era} pon={(era) => pon({ era })} ph={PH} lista={id} />{dl}</> : null}</> : null}</>) : null}
      {modo === 'falta' ? <><div className="dd-dos"><Campo t="Uno" v={f.a} pon={(a) => pon({ a })} ph={PH} lista={id} refe={refA} /><Campo t="El otro" v={f.b} pon={(x) => pon({ b: x })} ph={PH} lista={id} /></div>{dl}
        {f.a.trim() && f.b.trim() ? <><h4>¿Quién ganó?</h4><Op et="Quién ganó" v={f.gana} pon={(gana) => pon({ gana })} L={[['a', f.a.trim()], ['b', f.b.trim()]]} /><Op et="Cómo" v={f.como} pon={(como) => pon({ como })} L={[['directa', 'Directo'], ['replica', 'En réplica']]} /></> : null}{dia}</> : null}
      {modo === 'df' ? <><Campo t="¿Quién?" v={f.pn} pon={(pn) => pon({ pn })} ph={PH} lista={id} />{dl}<Op et="Qué pasó" v={f.pts} pon={(pts) => pon({ pts })} L={[[3, 'Ganó por DF: 3 puntos'], [1, 'No vino nadie: 1 punto']]} />{dia}</> : null}
      {modo === 'puntos' ? <><div className="dd-dos"><Campo t="¿Quién?" v={f.pn} pon={(pn) => pon({ pn })} ph={PH} lista={id} /><Lista t="¿Cuántos?" v={f.pp} pon={(pp) => pon({ pp: Number(pp) })} op={[9, 6, 5, 4, 3, 2, 1, -1, -2, -3, -4, -5, -6, -9].map((n) => [n, (n > 0 ? 'Sumar ' : 'Restar ') + Math.abs(n)])} /></div>{dl}<h4>¿Por qué?</h4><Op et="Por qué" v={f.pq} pon={(pq) => pon({ pq })} L={POR_PTS} />{dia}</> : null}
      {modo === 'campeon' ? <Lista t="¿Quién ganó la temporada?" v={f.c} pon={(x) => pon({ c: x })} op={[['', 'Elige']].concat(((L && L.tabla) || []).map((x) => [x[0], N(x[0])]))} /> : null}
      <Pie ya={ya} falta={falta} nota={nota + (c && !c.accion ? ' Su servidor lo ve en su panel y lo puede deshacer.' : '')} ocup={ocup} listo={!!c && !ya} aplicar={aplicar} cerrar={cerrar} /></div>
  );
}
