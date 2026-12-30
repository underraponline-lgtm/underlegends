// 🎛️ AJUSTES del Dashboard nuevo (28/12/2026): `aju()` del artifact con los ajustes de verdad. El buscador encuentra un ajuste o un servidor;
// las partes van en la dirección (`dashboard/ajustes/avisos`) y lo que se abre debajo también (`ajustes/llaves/vs`).
import { Suspense, lazy, useState } from 'react';
import { usarCss } from '../../css.js';
import css from './dash_ajustes.css?inline';
import { Comentarios, QueEvento } from './dash_ajustes_ev.jsx';
import { PARTES_AJ, filasDe } from './dash_ajustes_filas.jsx';
import { PremiosMes, Precios, Promos, TiersCrews } from './dash_ajustes_liga.jsx';
import { Entraron, FondosGente, FondosVs, LlavesCuentan } from './dash_ajustes_ll.jsx';
import { Cartel, Jurado, Montos, UlayaIA } from './dash_ajustes_mas.jsx';
import { Abierta, ponAlDia, nomDe, normN, todosSv, useGuardados } from './dash_ajustes_nucleo.jsx';
import Permisos from './dash_ajustes_pe.jsx';
import Servidores, { ParaTodosSv } from './dash_ajustes_sv.jsx';
import { siglaDe } from '../../liga.js';
import { Bt, Caja, Tab } from './dash_nucleo.jsx';

// el sorteo vive en «A mano», que es de Dlx; el servidor también se lo deja a los admins, y aquí lo encuentran
const Sorteo = lazy(() => import('./dash_amano_sorteo.jsx'));
const SECS = [['servidores', 'Servidores'], ['todos', 'Para todos'], ['bot', 'El bot'], ['avisos', 'Avisos'], ['llaves', 'Llaves'], ['liga', 'La Liga'], ['eventos', 'Eventos'], ['permisos', 'Permisos']];
const ALIAS = { pagina: 'avisos', vivo: 'bot', crews: 'liga', roles: 'permisos', fondos: 'llaves' };
const donde = { montos: 'bot', precios: 'liga', premios: 'liga', sorteo: 'liga', cuales: 'eventos', comentarios: 'eventos', vs: 'llaves', fondos: 'llaves' };

export default function Parte({ D, partes = [] }) {
  usarCss('n-dash-ajustes', css);
  ponAlDia(D.aj); useGuardados();
  const [q, setQ] = useState(''), secs = SECS.filter(([k]) => k !== 'permisos' || D.owner), p0 = ALIAS[partes[0]] || partes[0], ab = partes[1] || '', on = secs.some(([k]) => k === p0) ? p0 : 'servidores', b = normN(q);
  const abre = (x) => { setQ(''); if (x === 'cuales') { D.va('ajustes/eventos'); setTimeout(() => { const h = window.__ajCuales; if (h) h.scrollIntoView({ block: 'start' }); }, 60); } else D.va('ajustes/' + donde[x] + '/' + x); };
  const cierra = () => D.va('ajustes/' + on);
  let el;
  if (b) {
    const sv = todosSv(D).filter((s) => normN(s + siglaDe(s) + nomDe(D, s)).includes(b)).slice(0, 4), fs = PARTES_AJ.flatMap(([k, t]) => filasDe(D, k, abre).filter((f) => normN(f.t + f.q + t).includes(b))).slice(0, 9);
    el = <Caja t={sv.length || fs.length ? 'Lo que encontré' : 'Nada con ese nombre'}><ul className="sf-aj">{sv.map((s) => <li key={s}><div><b>{nomDe(D, s)}</b><span>Los ajustes de ese servidor</span></div><Bt k="f" onClick={() => { setQ(''); D.va('ajustes/servidores/' + s); }}>Ver ajustes</Bt></li>)}{fs.map((f) => f.el)}{sv.length || fs.length ? null : <li><div><span>Prueba con «avisos», «fondo» o el nombre de un servidor.</span></div></li>}</ul></Caja>;
  } else if (on === 'servidores') el = <Servidores D={D} sv={ab} parte={partes[2] || ''} />;
  else if (on === 'todos') el = <ParaTodosSv D={D} />;
  else if (on === 'permisos') el = <Permisos D={D} />;
  else {
    const caja = (k, t, x) => (ab === k ? <Abierta key={k} t={t} cerrar={cierra}>{x}</Abierta> : null);
    el = <><Caja t={PARTES_AJ.find((x) => x[0] === on)[1]}><ul className="sf-aj">{filasDe(D, on, abre).map((f) => f.el)}</ul></Caja>
      {on === 'avisos' ? (D.owner ? <div className="sf-g2"><Cartel D={D} /><UlayaIA D={D} /></div> : <Cartel D={D} />) : null}
      {on === 'bot' ? <>{caja('montos', 'Los montos para apostar', <Montos D={D} listo={cierra} />)}<Jurado D={D} /></> : null}
      {on === 'llaves' ? <>{caja('vs', 'El fondo del VS', <FondosVs D={D} />)}{D.ve('fondos') ? caja('fondos', 'Los fondos de la gente', <FondosGente D={D} />) : null}<LlavesCuentan D={D} /><Entraron D={D} /></> : null}
      {on === 'liga' ? <>{caja('precios', 'Otro precio u otro número', <Precios D={D} />)}{caja('premios', 'Los premios del mes', <PremiosMes D={D} />)}{D.owner ? null : caja('sorteo', 'El sorteo del Premium', <Suspense fallback={null}><Sorteo D={D} /></Suspense>)}<div className="sf-g2"><TiersCrews D={D} /><Promos D={D} /></div></> : null}
      {on === 'eventos' ? <>{caja('comentarios', 'Quién sale en los comentarios', <Comentarios D={D} />)}<div ref={(e) => { window.__ajCuales = e; }}><QueEvento D={D} /></div></> : null}</>;
  }
  return <div className="sf-an"><div className="sf-bu"><input type="search" value={q} placeholder="Busca un ajuste o un servidor" aria-label="Busca un ajuste o un servidor" onChange={(e) => setQ(e.target.value)} /><Tab L={secs} on={b ? '' : on} va={(k) => { setQ(''); D.va('ajustes/' + k); }} et="Partes de los ajustes" /></div>{el}</div>;
}
