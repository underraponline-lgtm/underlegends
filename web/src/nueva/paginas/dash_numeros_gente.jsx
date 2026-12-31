// 👥 Las vistas de «La gente» en Números: quién vuelve, qué lleva a qué, día por día, por servidor, de dónde llegan y el equipo.
import { useEffect, useState } from 'react';
import { siglaDe } from '../../liga.js';
import { AYUDA_CAMINO, META_LOBBY, hace, marcasPorSemana, masDias, useCambios, useRetencion, wilson } from '../../dashboard.jsx';
import { AVISO, HECHO, nombrePaso } from '../../camino.jsx';
import Consola from './dash_consola.jsx';
import { Barras, Bt, Cargando, Colum, Ini, Sel, Tab, cls, mil, nomSv, pide, pl, porque, useDosToques } from './dash_nucleo.jsx';
import { BarrasD, Grandes, Haz, Lista, Mas, Mayu, Nada, PrimeraIni, PrimeraSv, Quien, Tabla, cien, corto, deCuantos, elDia, haceDias, juntas, limpiaT, parte, signo, suma, veredicto } from './dash_numeros_piezas.jsx';

/** El recuadro blanco de una vista, con su titular */
export const Vista = ({ t, children }) => <section className="sf-c w sf-nm"><h3 className="gr">{t}</h3>{children}</section>;
const paso = (q) => Mayu(limpiaT(nombrePaso(q, AYUDA_CAMINO)));
const unoDeCada = (p) => (p >= 60 ? 'Vuelve más de la mitad' : p >= 45 ? 'Vuelve la mitad' : p >= 29 ? 'Vuelve uno de cada tres' : p >= 1 ? 'Vuelve uno de cada ' + Math.round(100 / p) : 'Casi nadie vuelve');

/** ── Quién vuelve ── */
const QUE = [['evento', 'Te esperamos en el próximo evento'], ['pase', 'Tu Pase de rapero te espera'], ['crew', 'Súmate a una crew']];
const ERR = { sin_cuenta: 'No tiene cuenta en la página: no le llega.', reciente: 'Ya se le avisó esta semana.', tope: 'Ya salieron los 40 avisos de hoy. Sigue mañana.', control: 'Está en el grupo sin aviso, para comparar.' };
function Traer({ D, S, hoy, parte: ir }) {
  const P0 = D.d.primerizos || {}, V = D.d.vuelve || {}, [t, setT] = useState(ir === 'nuevos' ? 'nuevos' : 'una'), [que, setQue] = useState('evento'), [porSv, setPorSv] = useState(false), [sv, setSv] = useState(''), [q, setQ] = useState(''), [n, setN] = useState(4), [res, setRes] = useState({});
  const ss = (S && S.semanas) || [], w = ss[ss.length - 1], w2 = w && !(w.debut || []).length && ss.length > 1 ? ss[ss.length - 2] : w;
  const nuevos = w2 ? (w2.debut || []).map((x) => { const f = D.liga.quien(x), d = (w2.dias || []).find((y) => (y[3] || []).includes(x)), s = d && d[4] ? Object.entries(d[4]).find(([, y]) => (y[1] || []).includes(d[3].indexOf(x))) : null; return { n: x, k: f && f.k, sv: s ? s[0] : (f && f.sv) || '', d: d && d[0] }; }) : [];
  const L0 = t === 'nuevos' ? nuevos.map((x) => ({ ...x, tx: 'Debutó ' + (x.d ? haceDias(x.d, hoy) : 'esta semana') })) : (P0[t] || []).map((f) => ({ n: f[0], sv: f[1], k: f[f.length - 1], tx: t === 'una' ? 'Debutó ' + haceDias(f[2], hoy) : pl(f[4], 'evento', 'eventos') + ', el último ' + haceDias(f[3], hoy) }));
  const svs = [...new Set(L0.map((x) => x.sv).filter(Boolean))].sort((a, b) => siglaDe(a).localeCompare(siglaDe(b))), z = q.trim().toLowerCase(), L = L0.filter((x) => (!sv || x.sv === sv) && (!z || String(x.n).toLowerCase().includes(z)));
  const avisar = async (k) => { setRes((r) => ({ ...r, [k]: '…' })); const j = await pide('dueno/vuelve', { k, que }); if (j.ok) { D.cambiarD({ vuelve: j.avisados || {} }); D.di({ t: 'Listo: le llega a su campana.' }); } setRes((r) => ({ ...r, [k]: j.ok ? '' : ERR[j.error] || porque(j).replace('guardar', 'avisar') })); };
  return (
    <><h4>A quién traer de vuelta</h4><Tab L={[['una', 'Una sola vez', P0.n_una], ['frio', 'Se enfriaron', P0.n_frio], ['nuevos', 'Nuevos de la semana', nuevos.length]]} on={t} va={(k) => { setT(k); setSv(''); setN(4); }} et="A quiénes ver" />
      <label className="sf-in2"><span>Qué le llega</span><Sel t="Qué le llega" v={que} op={QUE} pon={setQue} /></label>
      {porSv ? <div className="sf-fo dos"><Sel t="De qué servidor" v={sv} op={[['', 'Todos los servidores'], ...svs.map((x) => [x, nomSv(D.liga, x)])]} pon={(x) => { setSv(x); setN(12); }} /><input type="search" value={q} aria-label="Buscar un nombre" placeholder="Buscar un nombre" onChange={(e) => setQ(e.target.value)} /></div> : null}
      {L.length ? <ul className="sf-fs">{L.slice(0, n).map((x, i) => { const a = V[x.k], ctl = (P0.control || []).includes(x.k), e = res[x.k]; return <li key={(x.k || x.n) + i}><Ini k={x.k} n={x.n} /><div><b><Quien D={D} n={x.n} k={x.k} /></b><span>{x.sv ? siglaDe(x.sv) + '. ' : ''}{x.tx}{a ? <>. <em>Avisado {limpiaT(hace(a[0]))}{a[2] ? ' por ' + a[2] : ''}</em></> : null}{e && e !== '…' ? <em className="no"> {e}</em> : null}</span></div>
        {!x.k ? null : ctl ? <Bt k="f" disabled title="Uno de cada siete no recibe aviso, para comparar">Sin aviso</Bt> : a ? <Bt k="f" disabled>Avisado</Bt> : <Bt k="f" disabled={e === '…'} onClick={() => avisar(x.k)}>Avisarle</Bt>}</li>; })}</ul>
        : <Nada>{q || sv ? 'Nadie con eso.' : t === 'nuevos' ? 'Todavía nadie nuevo esta semana.' : D.d.primerizos ? 'Nadie por ahora.' : 'La lista llega con la próxima revisión.'}</Nada>}
      {porSv && L.length > n ? <Bt k="f" onClick={() => setN(n + 25)}>Ver más ({mil(L.length - n)})</Bt> : null}
      {L0.length > 4 ? <Bt k="f" aria-expanded={porSv} onClick={() => { setPorSv(!porSv); setSv(''); setQ(''); setN(porSv ? 4 : 25); }}>{porSv ? 'Ver menos' : 'Ver todos, por servidor'}</Bt> : null}
      <p className="d2">Le llega a su campana de la página, una vez por semana. Nunca por mensaje directo.</p></>
  );
}
export function Vuelve({ D, S, hoy, parte: ir }) {
  const P0 = D.d.primerizos || {}, r = P0.ret || {}, tot = r.tot || {}, e = P0.embudo, pa = P0.prueba_aviso, p7 = tot[30] || tot[7] || [0, 0], p = cien(p7[1], p7[0]), con = p7[0] >= 8;
  const g = e && e.si_gano && e.no_gano && e.si_gano[0] >= 10 && e.no_gano[0] >= 10 ? [cien(e.si_gano[1], e.si_gano[0]), cien(e.no_gano[1], e.no_gano[0])] : null;
  return (
    <Vista t={con ? unoDeCada(p) : 'Todavía no se sabe quién vuelve'}>
      <div className="sf-g2 z"><div><h4>De cada 100 que entraron, cuántos volvieron</h4><Grandes L={[7, 30, 90].map((d) => [tot[d] && tot[d][0] >= 8 ? cien(tot[d][1], tot[d][0]) : tot[d] && tot[d][0] ? parte(tot[d]) : '?', 'a los ' + d + ' días'])} />
        {e && e.n ? <><h4>El camino de los nuevos</h4><BarrasD L={[['Debutaron', e.n], ['Ganaron alguna batalla', e.gano], ['Volvieron en 14 días', e.volvio], ['Llegaron a 3 eventos', e.tres], ['Llegaron a 5', e.cinco]].map(([t, n]) => [t, n || 0, mil(n) + ' (' + cien(n, e.n) + ' %)'])} /></> : null}</div>
        <div><Traer D={D} S={S} hoy={hoy} parte={ir} />
          {pa ? <><h4>¿Sirve avisar?</h4><p>{pa.aviso[0] >= 8 && pa.control[0] >= 8 ? 'Volvieron ' + cien(pa.aviso[1], pa.aviso[0]) + ' de cada 100 avisados. Sin aviso, ' + cien(pa.control[1], pa.control[0]) + '.' : 'Volvieron ' + deCuantos(pa.aviso) + ' avisados. Sin aviso, ' + deCuantos(pa.control) + '.'} {veredicto(pa.aviso, pa.control)}</p></> : null}</div></div>
      <Detalle D={D} r={r} e={e} />
      <Haz b="Ver a los nuevos" va={() => D.va('numeros/nuevos')}>{g && g[0] > g[1] + 5 ? 'Quien gana una batalla en su primer evento vuelve más: ' + g[0] + ' de cada 100, contra ' + g[1] + '. Que la primera batalla sea con alguien de su nivel.' : (P0.n_una ? mil(P0.n_una) + ' compitieron una sola vez. ' : '') + 'A quien debutó hace menos de dos semanas todavía se le puede traer: avísale del próximo evento.'}</Haz></Vista>
  );
}
function Detalle({ D, r, e }) {
  const m = r.multi, u = r.una30, tend = r.tend, co = r.cohortes || [], o = D.d.oyentes, sv = D.d.sin_verificar;
  return (
    <><Mas t="Los nuevos de cada semana">{co.length ? <Tabla et="Cuántos volvieron, según la semana en que debutaron" H={['Debutaron', 'Nuevos', '7 días', '30 días', '90 días']} L={co.slice().reverse().map((c) => [corto(c.s) + (c.a ? ', el arranque' : ''), mil(c.n), parte(c[7]), parte(c[30]), parte(c[90])])} /> : <Nada>Llega con la próxima revisión.</Nada>}
      {m ? <p>Compitieron en más de un servidor {deCuantos(m)}.{u ? ' Compitieron una sola vez y ya pasó un mes: ' + deCuantos(u) + '.' : ''}</p> : null}{tend && tend.ahora && tend.antes ? <p>Las últimas semanas vuelve el {parte(tend.ahora)}; antes, el {parte(tend.antes)}. {veredicto(tend.ahora, tend.antes)}</p> : null}</Mas>
      <Mas t="¿Vuelven más que antes?"><Vuelta D={D} /></Mas>
      {e && e.n ? <Mas t="Cómo les fue en su primera noche"><Tabla et="Cuántos volvieron según cómo les fue" H={['', 'Volvieron']} L={[['Ganó alguna batalla', e.si_gano], ['No ganó ninguna', e.no_gano], ['Cayó con uno de los fuertes', e.cayo_fuerte], ['Cayó con otro', e.cayo_otro]].map(([t, x]) => [t, <span key="x">{parte(x)}<small>{x && x[0] >= 8 ? mil(x[1]) + ' de ' + mil(x[0]) : ''}</small></span>])} />
        <p>{veredicto(e.si_gano, e.no_gano)} Los fuertes son los que compitieron en {mil(e.corte_fuerte || 0)} eventos o más.{e.sin_duelos && e.sin_duelos[0] ? ' ' + mil(e.sin_duelos[0]) + ' debutaron en eventos sin batallas leídas y no cuentan aquí.' : ''}</p></Mas> : null}
      {D.d.primerizos && D.d.primerizos.hist ? <Mas t="Cuántas veces compitió cada uno"><BarrasD L={Object.entries(D.d.primerizos.hist).map(([k, n]) => [k === '1' ? 'Una vez' : k === '10' ? '10 o más' : k + ' veces', n])} /><p>{pl(D.d.primerizos.jugadores || 0, 'persona', 'personas')} en la temporada.</p></Mas> : null}
      {o ? <Mas t="De escuchar a competir">{(o.con || [0])[0] || (o.sin || [0])[0] ? <><Tabla et="De los que escucharon, cuántos compitieron" H={['', 'Compitieron']} L={[['Donde salió la invitación', parte(o.con)], ['Donde no salió', parte(o.sin)]]} /><p>De los que escucharon 10 minutos o más sin haber competido, cuántos lo hicieron en los 13 días siguientes. {veredicto(o.con, o.sin)}</p></> : <Nada>Contando: la primera noche se cierra a los 13 días.{o.abiertas ? ' Hay ' + mil(o.abiertas) + ' en curso.' : ''}</Nada>}</Mas> : null}
      {sv ? <Mas t={'Se inscriben y no están verificados (' + mil(sv.n || 0) + ')'}><SinVerificar D={D} L={sv} /></Mas> : null}</>
  );
}
function Vuelta({ D }) {
  const r = useRetencion(true), cs = useCambios(true);
  if (r === null) return <Cargando />;
  if (!r) return <Nada>Llega con la próxima revisión.</Nada>;
  const C = (r.cohortes || []).slice().sort((a, b) => a.semana.localeCompare(b.semana)), L = C.slice(1).filter((c) => c.completa && c.nuevos), ju = (xs) => [suma(xs, (c) => c.nuevos), suma(xs, (c) => c.volvieron)], a = ju(L.slice(-4)), b = ju(L.slice(-8, -4)), ma = marcasPorSemana(cs, D.d.ajustes_hist), W = (x) => { const [p, q] = wilson(x[1], x[0]); return 'entre ' + Math.round(100 * p) + ' y ' + Math.round(100 * q) + ' %'; };
  const M = META_LOBBY, por = Object.fromEntries(C.map((c) => [c.semana, c])), pct = (xs) => { const y = xs.map((k) => por[k]).filter((c) => c && c.completa && c.nuevos); return y.length === xs.length ? cien(...ju(y).reverse()) : null; }, x = pct(M.antes), y = pct(M.despues);
  return (
    <><p>Compitieron otra vez, otro día, antes de los 14 días. {a[0] ? 'Las últimas 4 semanas, ' + cien(a[1], a[0]) + ' % (' + W(a) + ')' : 'Todavía no hay 4 semanas'}{b[0] ? '; las 4 de antes, ' + cien(b[1], b[0]) + ' %.' : '.'} {a[0] >= 30 && b[0] >= 30 ? veredicto(a, b) : 'Hacen falta 30 personas en cada lado para compararlas.'}</p>
      <Tabla et="La vuelta de cada semana y qué cambió" H={['Semana', 'Nuevos', 'Volvieron', 'Qué cambió']} L={C.slice(-8).reverse().map((c) => [corto(c.semana) + (c === C[0] ? ', el arranque' : ''), mil(c.nuevos), mil(c.volvieron) + (c.nuevos ? ' (' + cien(c.volvieron, c.nuevos) + ' %)' : '') + (c.completa ? '' : ', midiendo'), limpiaT(((ma[c.semana] || {}).corto || []).toString().replace(/✍ /g, '').replace(/,/g, ', ')) || 'nada anotado'])} />
      <h4>La meta de la página de inicio</h4><p>Escrita el {elDia(M.escrita)}, antes de mirar: que vuelvan {M.puntos} puntos más. {x == null ? 'Antes: todavía no se sabe. ' : 'Antes, ' + x + ' %. '}{y == null ? 'Con el inicio nuevo: se sabe el ' + elDia(masDias(M.despues[M.despues.length - 1], 21)) + '.' : 'Con el inicio nuevo, ' + y + ' %. ' + (x != null ? (y - x >= M.puntos ? 'Se cumplió.' : 'No llegó: ' + signo(y - x).toLowerCase() + ' puntos.') : '')}</p>
      <Tabla et="La meta, semana por semana" H={['Semana', 'Cuándo', 'Nuevos', 'Volvieron']} L={M.antes.concat(M.despues).map((k) => [corto(k), M.antes.includes(k) ? 'antes' : 'después', por[k] ? mil(por[k].nuevos) : 'sin dato', por[k] ? mil(por[k].volvieron) + (por[k].completa ? '' : ', midiendo') : 'sin dato'])} /></>
  );
}
function SinVerificar({ D, L }) {
  const [q, setQ] = useState(''), [sv, setSv] = useState(''), [n, setN] = useState(12), F = L.filas || [], svs = [...new Set([].concat(...F.map((f) => f[1] || [])))].sort(), z = q.trim().toLowerCase(), xs = F.filter((f) => (!sv || (f[1] || []).includes(sv)) && (!z || String(f[0]).toLowerCase().includes(z)));
  return (
    <><p>Se anotaron en los últimos {mil(L.dias || 0)} días y no tienen el rol. Medido {limpiaT(hace(L.cuando))}.</p><div className="sf-fo dos"><input type="search" aria-label="Buscar un nombre" placeholder="Buscar un nombre" value={q} onChange={(e) => { setQ(e.target.value); setN(12); }} /><Sel t="De qué servidor" v={sv} op={[['', 'Todos los servidores'], ...svs.map((x) => [x, nomSv(D.liga, x)])]} pon={(x) => { setSv(x); setN(12); }} /></div>
      {xs.length ? <ul className="sf-fs">{xs.slice(0, n).map((f, i) => <li key={f[0] + i}><Ini k={f[7]} n={f[0]} /><div><b><Quien D={D} n={f[0]} k={f[7]} /></b><span>{juntas((f[1] || []).map(siglaDe))}. {pl(f[2], 'inscripción', 'inscripciones')}, {pl(f[3], 'evento', 'eventos')}{f[4] ? ', la última el ' + corto(f[4]) : ''}{f[6] ? '. Ya está en la lista de raperos' : ''}</span></div>{f[5] ? <a className="sf-b f" href={'https://discord.com/users/' + f[5]} target="_blank" rel="noopener noreferrer">Escribirle</a> : null}</li>)}</ul> : <Nada>Nadie con eso.</Nada>}
      {xs.length > n ? <Bt k="f" onClick={() => setN(n + 25)}>Ver más ({mil(xs.length - n)})</Bt> : null}</>
  );
}

/** ── Qué lleva a qué ── (sólo el dueño) */
export function usePasos(sem) {
  const [r, setR] = useState(null);
  useEffect(() => { let v = true; pide('dueno-pasos', sem ? { sem } : {}).then((x) => { if (v) setR(x); }); return () => { v = false; }; }, [sem]);
  return r;
}
const pc = (x) => (x == null ? 'sin dato' : Math.round(x) + ' %');
export function Lleva({ D }) {
  const [sem, setSem] = useState(''), [m, setM] = useState(''), [de, setDe] = useState(''), [gk, setGk] = useState(''), r = usePasos(sem);
  if (!r) return <Vista t="Qué lleva a qué"><Cargando /></Vista>;
  if (!r.ok) return <Vista t="Qué lleva a qué"><Nada>{porque(r).replace('guardar', 'leer')}</Nada></Vista>;
  const J = r.junto || [], x = J.find((y) => y.meta === m) || J.find((y) => /compit/.test(y.meta)) || J[0], top = x && x.mas[0], nom = (q) => Mayu(limpiaT(q.startsWith('hecho:') ? (HECHO[q.slice(6)] || [q])[0] : AYUDA_CAMINO.nombreAccion(q))), c = r.camino || {}, si = c.siguen || [], s = si.find((y) => y.que === de) || si[0], G = r.grupos || [], gc = G.filter((y) => y.hacen), g = gc.find((y) => y.k === gk) || gc[0], ch = r.chat;
  const lista = (xs) => <BarrasD tope={100} L={(xs || []).map(([q, p]) => [paso(q), p, pc(p)])} />;
  return (
    <Vista t={top ? nom(top.que) + ' es lo que más va junto con ' + x.nombre.toLowerCase() : 'Todavía falta gente para comparar'}>
      <p>De cada 100 que hicieron eso, cuántos lo lograron en la semana siguiente. Van juntos: no prueba que una cosa cause la otra.</p>
      {J.length > 1 ? <Tab L={J.map((y) => [y.meta, limpiaT(y.nombre)])} on={x.meta} va={setM} et="Qué se busca" /> : null}
      {x && x.mas.length ? <><Barras L={x.mas.slice(0, 7).map((y) => [nom(y.que), Math.round(y.si)])} /><Mas t="Compararlo con quien no lo hizo"><Tabla et={'Qué va junto con ' + x.nombre} H={['', 'Personas', 'Lo logró', 'Quien no lo hizo']} L={x.mas.concat(x.menos || []).map((y) => [nom(y.que), mil(y.personas), pc(y.si), pc(y.no)])} /></Mas></> : <Nada>Hacen falta 10 personas de cada lado.</Nada>}
      {(r.semanas || []).length ? <label className="sf-in2"><span>De cuándo es lo que sigue</span><Sel t="De cuándo" v={sem} op={[['', 'Los últimos 7 días'], ...r.semanas.map((y) => [y, /^t/.test(y) ? 'Toda la temporada ' + y.slice(1) : 'La semana del ' + corto(y)])]} pon={setSem} /></label> : null}
      {s ? <Mas t="Qué hacen justo después"><label className="sf-in2"><span>Después de</span><Sel t="Después de" v={s.que} op={si.map((y) => [y.que, paso(y.que) + ' (' + mil(y.personas) + ')'])} pon={setDe} /></label><BarrasD tope={100} L={[...s.va.map(([q, , p]) => [paso(q), p, pc(p)]), ['Se va', s.fin_p, pc(s.fin_p)]]} /><p>{pl(s.personas, 'persona', 'personas')}, {pl(s.n, 'vez', 'veces')} en {mil(r.dias)} días.</p></Mas> : null}
      {(c.llegan || []).length ? <Mas t="Qué hacen según de dónde llegan"><Tabla et="Qué hacen según de dónde llegan" H={['', 'Visitas', 'Siguió', 'Con cuenta', 'Abrió un Drop']} L={c.llegan.slice(0, 15).map((y) => [Mayu(paso('llega:' + y.de).replace(/^Llega (desde )?/, '')), mil(y.n), pc(y.sigue), pc(y.cuenta), pc(y.drop)])} /></Mas> : null}
      {G.length ? <Mas t="Cada grupo de gente"><Tabla et="Los grupos de gente" H={['', 'Personas', 'Vuelven', 'Compiten', 'Drops']} L={G.map((y) => [limpiaT(y.nombre), mil(y.personas), y.hacen ? pc(y.vuelve) : 'son pocos', y.hacen && y.compitio != null ? pc(y.compitio) : 'sin dato', y.hacen ? pc(y.drop) : 'son pocos'])} />
        {g ? <><label className="sf-in2"><span>Qué hace este grupo</span><Sel t="Qué grupo" v={g.k} op={gc.map((y) => [y.k, limpiaT(y.nombre)])} pon={setGk} /></label><h4>Lo que más usan</h4>{lista(g.hacen)}{(g.llegan || []).length ? <><h4>De dónde llegan</h4>{lista(g.llegan)}</> : null}<h4>Lo último antes de irse</h4>{lista(g.terminan)}</> : null}<p>Una persona puede estar en varios grupos. Con menos de 5 se dice sólo cuántas son.</p></Mas> : null}
      {ch ? <Mas t="Los Drops de los chats"><Barras L={[['Cayeron', ch.cayeron], ['Los reclamaron', ch.reclamados], ['Los abrieron', ch.abiertos], ['Entraron a la página', ch.pagina], ['Hicieron otra cosa', ch.siguieron], ['Se verificaron', ch.verificaron], ['Compitieron', ch.compitieron]].map(([t, n]) => [t, n || 0])} /></Mas> : null}
      {(r.avisos || []).length ? <Mas t="Después de un aviso"><BarrasD tope={100} L={r.avisos.slice(0, 10).map((y) => [(AVISO[y.tipo] || limpiaT(y.tipo)) + ' (' + mil(y.n) + ')', y.hizo, pc(y.hizo)])} /><p>Cuántos hicieron algo en las 24 horas siguientes.</p></Mas> : null}
      <Haz b="Ver a los nuevos" va={() => D.va('numeros/nuevos')}>{top ? 'De cada 100 que hicieron esto, ' + Math.round(top.si) + ' lo lograron; de quienes no, ' + Math.round(top.no) + '. Es lo primero que conviene mostrarle a alguien nuevo.' : 'Vuelve en unos días: con 10 personas de cada lado aparece la primera respuesta.'}</Haz></Vista>
  );
}

/** ── Día por día ── */
const DS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const hP = (h) => (h % 12 || 12) + (h < 12 ? ' AM' : ' PM');
export function Horas({ D }) {
  const [a, setA] = useState(null);
  useEffect(() => { let v = true; if (D.owner) pide('dueno-ahora').then((x) => { if (v) setA(x); }); return () => { v = false; }; }, [D.owner]);
  if (!D.owner || !a || !a.ok || !(a.horas || []).length) return null;
  const n = Math.max(1, a.horas_dias || 1), H = Array.from({ length: 24 }, (_, h) => (a.horas.find((x) => x.h === h) || { n: 0 }).n), m = Math.max(1, ...H), T = [[0, 'Madrugada'], [6, 'Mañana'], [12, 'Tarde'], [18, 'Noche']];
  return (
    <><h4>A qué hora hay gente en la página</h4><div className="sf-tw" role="region" aria-label="Gente por hora" tabIndex={0}><table className="sf-ca"><thead><tr><th scope="col"><span className="ocu">Parte del día</span></th>{[0, 1, 2, 3, 4, 5].map((x) => <th key={x} scope="col">{['1.ª', '2.ª', '3.ª', '4.ª', '5.ª', '6.ª'][x]} hora</th>)}</tr></thead>
      <tbody>{T.map(([i, t]) => <tr key={t}><th scope="row">{t}, desde las {hP(i)}</th>{[0, 1, 2, 3, 4, 5].map((x) => { const v = H[i + x], k = 8 + (v / m) * 92; return <td key={x} className={k > 55 ? 'o' : undefined} style={{ '--k': k.toFixed(0) + '%' }}>{mil(v / n)}</td>; })}</tr>)}</tbody></table></div><p>Gente por día a cada hora, en promedio de {pl(n, 'día', 'días')}. La hora más llena, las {hP(H.indexOf(m))}.</p></>
  );
}
export function Dias({ D, S, hoy }) {
  const L = []; if (S) for (let i = 13; i >= 0; i--) { const d = masDias(hoy, -i), x = [].concat(...S.semanas.map((w) => w.dias)).find((y) => y[0] === d); L.push([d, x ? x[2] : 0, x ? x[1] : 0, x ? (x[3] || []).length : 0]); }
  const U = D.d.dias || [], ps = {}; (S ? S.semanas : []).slice(-7).forEach((w) => w.dias.forEach((d) => { const k = new Date(d[0] + 'T12:00:00Z').getUTCDay(); (ps[k] = ps[k] || []).push((d[3] || []).length); }));
  const O = Object.entries(ps).map(([k, xs]) => [DS[k], suma(xs, (x) => x) / xs.length, xs.length]).sort((a, b) => b[1] - a[1]), a = O[0], z = O[O.length - 1], pal = (x) => (/s$/.test(x) ? x : x + 's');
  return (
    <Vista t={a && a[1] ? 'El ' + a[0] + ' es el día más lleno' : 'Todavía no hay días para comparar'}>
      {L.length ? <><p>Raperos que compitieron cada día, los últimos 14.</p><Colum L={L.map((x) => [Number(x[0].slice(8)), x[3]])} /><Mas t="Ver la tabla"><Tabla et="Día por día" H={['', 'Raperos', 'Eventos']} L={L.slice().reverse().map((x) => [Mayu(DS[new Date(x[0] + 'T12:00:00Z').getUTCDay()]) + ' ' + corto(x[0]), mil(x[3]), mil(x[2])])} /></Mas></> : <Nada>No se pudieron leer los días.</Nada>}
      <Horas D={D} />
      {U.length ? <Mas t="La página y el bot, día por día"><p>Cuentas que entraron a la página, personas que usaron el bot y veces que se abrió la página.</p><Tabla et="La página y el bot, día por día" H={['', 'Con su cuenta', 'Usaron el bot', 'La abrieron']} L={U.slice().reverse().map((x) => [corto(x.dia), mil(x.web), mil(x.bot), mil(x.visitas)])} /></Mas> : null}
      <Haz b="Ver el calendario" va={() => D.ir('eventos')}>{a && z && a !== z ? 'En las últimas semanas, los ' + pal(a[0]) + ' compiten ' + mil(a[1]) + ' en promedio y los ' + pal(z[0]) + ' ' + mil(z[1]) + '. Si un evento puede elegir día, que no caiga encima de otro el ' + a[0] + '.' : 'Cuando haya un par de semanas, aquí se ve qué día conviene.'}</Haz><Consola D={D} /></Vista>
  );
}

/** ── Por servidor ── */
export function PorServidor({ D, S }) {
  const R = ((D.d.primerizos || {}).ret || {}).por_sv || {}, C = S ? S.semanas.filter((w) => w.completa).slice(-1)[0] : null, sem = (C && C.sv) || {}, ks = [...new Set([...Object.keys(sem), ...Object.keys(R)])].filter((k) => k !== '?');
  const F = ks.map((k) => ({ k, ev: (sem[k] || [0, 0])[0], n: (sem[k] || [0, 0])[1], r: R[k] || {} })).sort((a, b) => b.n - a.n || (b.r.n || 0) - (a.r.n || 0)), con = F.filter((f) => f.r[30] && f.r[30][0] >= 8).sort((a, b) => cien(b.r[30][1], b.r[30][0]) - cien(a.r[30][1], a.r[30][0])), a = con[0], z = con[con.length - 1];
  return (
    <Vista t={a ? 'En ' + siglaDe(a.k) + ' es donde más vuelven' : 'Todavía falta gente para comparar'}><p>Quienes compitieron la última semana entera, y de los que debutaron ahí, cuántos volvieron.</p>
      {F.length ? <Tabla et="Cada servidor" H={['', 'Compiten', 'Eventos', 'Nuevos en la temporada', 'Vuelven en 7 días', 'En 30 días']} L={F.map((f) => [<PrimeraSv key="s" sv={f.k} />, mil(f.n), mil(f.ev), mil(f.r.n || 0), f.r[7] && f.r[7][0] ? parte(f.r[7]) : 'sin dato', f.r[30] && f.r[30][0] ? parte(f.r[30]) : 'sin dato'])} /> : <Nada>Todavía no hay eventos esta temporada.</Nada>}
      <Haz b={z && z !== a ? 'Abrir ' + siglaDe(z.k) : null} va={() => D.va('ajustes/servidores/' + z.k)}>{z && z !== a ? 'En ' + siglaDe(a.k) + ' vuelve el ' + parte(a.r[30]) + ' y en ' + siglaDe(z.k) + ' el ' + parte(z.r[30]) + '. Pregunta qué hace distinto el primero con los nuevos y cuéntaselo al otro.' : 'Con 8 nuevos en un servidor ya se puede comparar cuántos vuelven.'}</Haz></Vista>
  );
}

/** La página de los links (la de la bio): cuántos la abrieron y qué tocaron, 7 días. `D.d.clics.links` = `{'discord instagram': [estos7, antes7]}` */
const LINK = { entrar: 'Entrar gratis', discord: 'Discord', eventos: 'Eventos', videos: 'Videos', ranking: 'Rankings', plazas: 'Plazas', tarjetas: 'Tu tarjeta', 'tienda ropa': 'Tienda de ropa', tienda: 'Tienda', youtube: 'YouTube', instagram: 'Instagram', tiktok: 'TikTok', facebook: 'Facebook', threads: 'Threads', x: 'X', twitch: 'Twitch', kick: 'Kick' };
const RED = { ...LINK, links: 'Sin saber de dónde', yt: 'YouTube', ig: 'Instagram', tt: 'TikTok', fb: 'Facebook' };
function DeLosLinks({ D }) {
  const X = (D.d.clics && D.d.clics.links) || null;
  if (!X) return null;
  const que = {}, red = {};
  Object.entries(X).forEach(([k, v]) => {
    const i = k.lastIndexOf(' '), q = k.slice(0, i), r = k.slice(i + 1), n = v[0] || 0;
    if (i < 1 || !n) return;
    if (q === 'abre') (red[r] = red[r] || [0, 0])[0] += n;
    else { que[q] = (que[q] || 0) + n; (red[r] = red[r] || [0, 0])[1] += n; }
  });
  const Q = Object.entries(que).sort((a, b) => b[1] - a[1]), R = Object.entries(red).sort((a, b) => b[1][0] - a[1][0]), ab = suma(R, (x) => x[1][0]);
  return (
    <><h4>La página de los links, en 7 días</h4>
      {ab || Q.length ? <><p>La abrieron {pl(ab, 'vez', 'veces')}{Q.length ? ' y lo que más tocan es ' + (LINK[Q[0][0]] || Mayu(Q[0][0])) + '.' : '. Nadie tocó un botón todavía.'}</p>
        {Q.length ? <Barras L={Q.slice(0, 12).map(([k, n]) => [LINK[k] || Mayu(k), n])} /> : null}
        <Tabla et="De qué red vienen" H={['', 'La abrieron', 'Toques']} L={R.map(([k, v]) => [RED[k] || Mayu(k), mil(v[0]), mil(v[1])])} /></> : <p>Todavía no la abrió nadie desde que se cuenta. Empezó el 30 de diciembre.</p>}
    </>
  );
}

/** ── De dónde llegan ── */
export function Llegan({ D }) {
  const L = ((D.d.uso || {}).llegadas || []).slice().sort((a, b) => b.n - a.n), t = suma(L, (x) => x.n), nom = (x) => Mayu(limpiaT(String(x).replace(/[-_]/g, ' ')));
  return (
    <Vista t={L.length ? 'La mayoría llega por ' + nom(L[0].de) : 'Todavía nadie llegó por un enlace'}><p>Visitas nuevas de los últimos 30 días, por el enlace que tocaron.</p>
      {L.length ? <><Barras L={L.slice(0, 12).map((x) => [nom(x.de), x.n])} />{L.length > 12 ? <Mas t="Ver todos"><Tabla et="De dónde llegan" H={['', 'Visitas nuevas']} L={L.map((x) => [nom(x.de), mil(x.n)])} /></Mas> : null}</> : null}<p>Sólo cuenta quien llega por un enlace con nombre, como los de cada red.</p>
      <DeLosLinks D={D} />
      <Haz b={D.d.redes ? 'Ver las redes' : null} va={() => D.va('redes')}>{L.length ? nom(L[0].de) + ' trae ' + cien(L[0].n, t) + ' de cada 100. ' + (L.length > 1 ? 'Lo que menos trae es ' + nom(L[L.length - 1].de) + ': revisa si su enlace se ve.' : 'Pon el enlace también en las otras redes.') : 'Pon el enlace de la página en el perfil de cada red.'}</Haz></Vista>
  );
}

/** ── El equipo ── */
const ms = (x) => (x == null ? 'Sin dato' : x < 36e5 ? pl(Math.max(1, Math.round(x / 6e4)), 'minuto', 'minutos') : x < 1728e5 ? pl(Math.round(x / 36e5), 'hora', 'horas') : pl(Math.round(x / 864e5), 'día', 'días'));
const nMs = (x) => (x == null ? '?' : x < 36e5 ? Math.max(1, Math.round(x / 6e4)) + ' min' : x < 1728e5 ? Math.round(x / 36e5) + ' h' : Math.round(x / 864e5) + ' d');
export function Equipo({ D }) {
  const M = D.d.dash_med || {}, r = M.reportes || {}, p = M.pedidos || {}, [a, setA] = useState(null), F = D.d.frenado || {}, [seg, dos] = useDosToques(), [msg, setMsg] = useState(''), num = F.num || {};
  useEffect(() => { let v = true; if (D.owner) pide('dueno-ahora').then((x) => { if (v) setA(x); }); return () => { v = false; }; }, [D.owner]);
  const E = ((a && a.staff) || []).concat((a && a.equipo) || []).filter((x, i, xs) => xs.findIndex((y) => y.quien === x.quien) === i).sort((x, y) => y.corr - x.corr || y.web - x.web);
  const quita = async (i) => { const j = await pide('dueno/frenado', { i, no: true }); if (j.ok) { D.cambiarD({ frenado: j.frenado }); setMsg(''); } else setMsg(porque(j)); };
  return (
    <Vista t={r.n ? 'Un reporte se contesta en ' + ms(r.mitad) : 'Todavía no hay reportes contestados'}><p>Lo que tardan en contestar, en los últimos 30 días.</p>
      <Grandes L={[[nMs(r.mitad), 'un reporte'], [nMs(p.mitad), 'un pedido'], [mil(M.deshacer || 0), 'veces se deshizo algo, en 7 días']]} />
      {r.n || p.n ? <p>La mitad tarda menos que eso. {r.p90 ? 'Los reportes más lentos, ' + ms(r.p90) + '. ' : ''}{p.p90 ? 'Los pedidos más lentos, ' + ms(p.p90) + '. ' : ''}Son {pl(r.n || 0, 'reporte', 'reportes')} y {pl(p.n || 0, 'pedido', 'pedidos')}.{M.doble ? ' ' + pl(M.doble, 'vez', 'veces') + ' dos personas contestaron lo mismo.' : ''}</p> : null}
      {D.owner ? <><h4>Quién hizo qué, en 7 días</h4>{!a ? <Cargando /> : E.length ? <Lista xs={[0]} n={1} k="nu-li">{() => <li key="t"><Tabla et="El equipo" H={['', 'Correcciones', 'Días en la página', 'Días con el bot']} L={E.slice(0, 40).map((x) => [<PrimeraIni key="i" k={x.k} n={limpiaT(x.n || x.dn) || 'Sin nombre'} />, mil(x.corr), mil(x.web), mil(x.bot)])} /></li>}</Lista> : <Nada>Nadie del equipo entró en estos 7 días.</Nada>}</> : null}
      {F.num || (F.volv || []).length || (F.esc || []).length ? <Mas t="Los organizadores que dejaron de publicar"><p>Se le escribió a {mil(num.escritos || 0)} y volvieron {mil(num.volvieron || 0)}. Volvieron solos, {mil(num.solos || 0)}. Sin escribirles todavía, {mil(num.sin || 0)}.</p>
        {(F.volv || []).length ? <ul className="sf-fs">{F.volv.map((x, i) => <li key={x.n + i}><Ini n={x.n} /><div><b>{limpiaT(x.n)}</b><span>{siglaDe(x.sv)}. <em>Volvió</em>{x.dias != null ? ' a los ' + pl(x.dias, 'día', 'días') : ''}{x.esc ? ', después de escribirle' : ''}</span></div></li>)}</ul> : null}
        {(F.esc || []).length ? <ul className="sf-fs">{F.esc.map((x) => <li key={x.i}><Ini n={x.n} /><div><b>{limpiaT(x.n)}</b><span>{siglaDe(x.sv)}. Le escribió {x.por || 'alguien del equipo'}</span></div><Bt k={cls('f', seg === x.i && 'm')} onClick={() => dos(x.i, () => quita(x.i))}>{seg === x.i ? '¿Seguro?' : 'Deshacer'}</Bt></li>)}</ul> : null}{msg ? <p role="alert">{msg}</p> : null}</Mas> : null}
      <Haz b="Ver los reportes" va={() => D.va('reportes')}>{D.n.reportes ? 'Hay ' + pl(D.n.reportes, 'reporte', 'reportes') + ' sin cerrar. ' : 'No hay reportes sin cerrar. '}{r.p90 && r.p90 > 1728e5 ? 'Algunos esperan más de dos días: que alguien los mire cada mañana.' : 'Mientras se conteste el mismo día, la gente sigue avisando.'}</Haz></Vista>
  );
}
