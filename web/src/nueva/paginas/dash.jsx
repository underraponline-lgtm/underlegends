// 🎛️ EL DASHBOARD Y MODS, en la página nueva (28/12/2026; Dlx: «necesitamos el dashboard nuevo ahora»). El marco es el del artifact
// (`staff.html`): Dashboard | Mods arriba, las partes a la izquierda (en el celular, tres y «Más») y cada parte en su archivo `dash_*.jsx`.
// Las direcciones: `dashboard`, `dashboard/decisiones`, `dashboard/ajustes/…`, `mods`. El bot ya manda a `…/dashboard`: abre «Hoy».
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { usarCss } from '../../css.js';
import { quienMira } from '../../liga.js';
import { escena } from '../piezas.jsx';
import maq from './dash_maq.css?inline';
import css from './dash.css?inline';
// 🎨 el estilo de TODAS las partes, siempre y en este orden (30/12/2026): cada parte traía el suyo al abrirse, así que quien entraba directo a
// Ajustes veía otra cosa que quien había pasado antes por Decisiones (el menú abierto, el logo ovalado). Son 60 KB, y sólo los baja el staff
import cHoy from './dash_hoy.css?inline';
import cDec from './dash_decidir.css?inline';
import cNum from './dash_numeros.css?inline';
import cGen from './dash_gente.css?inline';
import cAju from './dash_ajustes.css?inline';
import cMano from './dash_amano.css?inline';
import cPer from './dash_persona.css?inline';
import { diaDicho, horaCorta } from './dash_gente_piezas.jsx';
import { PARTES } from './dash_partes.js';
import { Bt, Cargando, cls, cuentaCola, entrar, useDueno, useGuardar } from './dash_nucleo.jsx';

const PARTE_CSS = [['sepas', cHoy], ['decidir', cDec], ['numeros', cNum], ['gente', cGen], ['ajustes', cAju], ['amano', cMano], ['persona', cPer]];
const W = typeof window !== 'undefined' ? window : {};
const Hoy = lazy(() => import('./dash_hoy.jsx'));
const Decidir = lazy(() => import('./dash_decidir.jsx'));
const Ajustes = lazy(() => import('./dash_ajustes.jsx'));
const Numeros = lazy(() => import('./dash_numeros.jsx'));
const Redes = lazy(() => import('./dash_redes.jsx'));
const Gente = lazy(() => import('./dash_gente.jsx'));
const Sistema = lazy(() => import('./dash_sistema.jsx'));
const AMano = lazy(() => import('./dash_amano.jsx'));
const Mods = lazy(() => import('./dash_mods.jsx'));
const Busca = lazy(() => import('./dash_busca.jsx'));
const Persona = lazy(() => import('./dash_persona.jsx'));

// qué componente dibuja cada parte
const QUIEN = { hoy: Hoy, decisiones: Decidir, reportes: Decidir, ajustes: Ajustes, numeros: Numeros, redes: Redes, gente: Gente, sistema: Sistema, amano: AMano };

function Puerta({ liga, sinCuenta, ir }) {
  return (
    <section className="sf-pu"><img src={escena(liga, 'callejon') || (liga.d.r2 || '') + '/web/ia-callejon.webp'} alt="" /><div className="an"><h2 className="gr">Esta puerta es del equipo</h2>
      <p>{sinCuenta ? 'Si eres del equipo, entra con tu cuenta y se abre sola.' : 'Tu cuenta no tiene permiso para entrar aquí. Si quieres ser parte del equipo, postúlate.'}</p>
      <div>{sinCuenta ? <button type="button" className="bt" onClick={entrar}>Entrar</button> : <button type="button" className="bt" onClick={() => ir('postula')}>Postúlate</button>}<button type="button" className="lk" onClick={() => ir('')}>Volver al lobby</button></div></div></section>
  );
}

export default function Dash({ liga, ruta, ir }) {
  usarCss('n-dash-maq', maq); usarCss('n-dash', css); PARTE_CSS.forEach(([k, c]) => usarCss('n-dash-' + k, c));
  const { dc } = quienMira(), { st, cambiarD, otraVez } = useDueno(dc), d = st.d;
  const G = useGuardar(d, cambiarD), [mas, setMas] = useState(false), [bus, setBus] = useState(false), [per, setPer] = useState(null), [pen, setPen] = useState([]);
  const m = ruta.pagina === 'mods', quiere = m ? '' : ruta.partes[0] || 'hoy', arriba = useRef(null);
  const D = useMemo(() => {
    if (!d) return null;
    const pm = d.permisos || ['panel', 'ajustes', 'ciclo', 'reportes', 'reportes_cerrar', 'decidir', 'videos', 'fondos', 'roles'], roles = d.mis_roles || ['owner'];
    const ve = (k) => pm.includes(k), owner = !!d.a_mano, jefe = roles.some((x) => x === 'owner' || x === 'admin');
    const hay = { hoy: true, decisiones: ['decidir', 'fondos', 'videos', 'reportes_cerrar', 'reportes'].some(ve), reportes: ve('reportes') || ve('reportes_cerrar'), ajustes: ve('ajustes'), numeros: ve('ajustes'),
      redes: !!d.redes || !!d.lanzar, gente: jefe, sistema: ve('ajustes') || ve('ciclo'), amano: owner };
    return { d, liga, dc, ve, owner, jefe, roles, hay, n: cuentaCola(d, ve), aj: d.ajustes || {} };
  }, [d, liga, dc && dc.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const va = (a) => ir(a === 'mods' || a.indexOf('mods/') === 0 ? a : a === 'hoy' ? 'dashboard' : 'dashboard/' + a);
  // ⌨️ Ctrl+K (o Cmd+K) busca en todo
  useEffect(() => {
    const f = (e) => { if ((e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === 'k' && d) { e.preventDefault(); setBus((b) => !b); } else if (e.key === 'Escape') setMas(false); };
    W.addEventListener('keydown', f);
    return () => W.removeEventListener('keydown', f);
  }, [!!d]); // eslint-disable-line react-hooks/exhaustive-deps
  // 🔄 «Hoy» y «Sistema» se ponen al día solos cada 2 minutos, con la pestaña a la vista. Donde se escribe, no: pisaría lo que llevas
  useEffect(() => {
    if (!d || m || (quiere !== 'hoy' && quiere !== 'sistema')) return undefined;
    const id = setInterval(() => { if (document.visibilityState === 'visible') otraVez(); }, 120000);
    return () => clearInterval(id);
  }, [quiere, m, !!d]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setMas(false); setPen([]); }, [quiere, m]);
  if (st.no || st.sinCuenta) return <div id="sfm"><Puerta liga={liga} sinCuenta={!!st.sinCuenta} ir={ir} /></div>;
  const en = D && D.hay[quiere] ? quiere : 'hoy', P = PARTES.find((x) => x[0] === en), Parte = QUIEN[en];
  // 📌 lo que mueve a todos no se guarda al primer toque: `pendiente({ k, t, de, a, guarda })` y abajo sale la barra con Guardar
  const pendiente = (x) => setPen((xs) => xs.filter((y) => y.k !== x.k).concat(x.a === x.de ? [] : x));
  const guardaTodo = async () => { const xs = pen; setPen([]); for (const x of xs) await x.guarda(); }; // eslint-disable-line no-await-in-loop
  const T = D ? Object.assign({}, D, { cambiarD, otraVez, guarda: G.guarda, hecho: G.hecho, di: G.di, ocup: G.ocup, va, ir, pen, pendiente, t: st.t, mira: (k, o) => setPer({ k, o: o || {} }) }) : null;
  // una dirección que existe pero no es de su rol: se dice, en vez de abrir «Hoy» sin explicar
  const ajena = D && quiere && !D.hay[quiere] ? PARTES.find((x) => x[0] === quiere) : null;
  const vis = D ? PARTES.filter((x) => D.hay[x[0]]) : [], pr = vis.slice(0, 3), ot = vis.slice(3);
  const bo = ([k, t]) => <button key={k} type="button" aria-current={!m && k === en ? 'page' : undefined} onClick={() => va(k)}>{t}{k === 'decisiones' && D.n.total ? <b>{D.n.total}</b> : null}</button>;
  const lupa = <button type="button" className="sf-lp" onClick={() => { setMas(false); setBus(true); }}>Buscar <kbd>Ctrl K</kbd></button>;
  return (
    <div id="sfm" ref={arriba}>
      <div className="sf-vi"><div className="an"><h1 className="ocu">{m ? 'Mods: corregir la página' : 'Dashboard: lo que hay que contestar hoy'}</h1>
        <div role="group" aria-label="Las dos herramientas del equipo"><button type="button" className="gr" aria-pressed={!m} onClick={() => va('hoy')}>Dashboard{D && D.n.total && m ? <i>{D.n.total}</i> : null}</button><button type="button" className="gr" aria-pressed={m} onClick={() => va('mods')}>Mods</button></div>
        {D ? (D.owner ? <span className="sf-yo d"><b>{d.yo || 'Dlx'}</b><i>, ves todo</i></span> : <span className="sf-yo"><b>{d.yo || 'Equipo'}</b><i>, ves lo del equipo</i></span>) : null}</div></div>
      {D && st.copia ? <div className="sf-copia" role="status"><div className="an"><p><b>Sin servidor ahora.</b> Ves lo guardado {diaDicho(st.t)} a las {horaCorta(st.t)}. Puedes mirar, pero no guardar cambios.</p><Bt k="n" onClick={otraVez}>Probar de nuevo</Bt></div></div> : null}
      {!D ? <div className="sf-pb"><div className="an sf-solo">{st.error ? <div className="sf-c"><h3 className="gr">No se pudo abrir</h3><p>{st.cae ? 'El servidor no contesta. Si llegó a su tope del día, vuelve solo a las ' + horaCorta((Math.floor(Date.now() / 864e5) + 1) * 864e5) + '.' : 'Puede ser tu conexión. Prueba de nuevo.'}</p><Bt k="v" onClick={otraVez}>Probar de nuevo</Bt></div> : <Cargando t="Abriendo el Dashboard" />}</div></div>
        : m ? <Suspense fallback={<div className="an"><Cargando /></div>}><Mods D={T} partes={ruta.partes} /></Suspense>
          : (
            <div className="sf-pb"><div className="an">
              <nav className={cls('sf-na', mas && 'mas', ot.some((x) => x[0] === en) && 'ot')} aria-label="Partes del Dashboard">{pr.map(bo)}
                {ot.length ? <><button type="button" className="sf-ms" aria-expanded={mas} aria-current={ot.some((x) => x[0] === en) ? 'page' : undefined} onClick={() => setMas(!mas)}>{mas ? 'Cerrar' : (ot.find((x) => x[0] === en) || [0, 'Más'])[1]}<u /></button><div>{ot.map(bo)}{lupa}</div></>
                  : <>{lupa}<p>Ajustes, Números y Sistema son de los admins. A mano, sólo de Dlx.</p></>}</nav>
              {ajena ? <p className="sf-c dh-aj" role="status"><b>{ajena[1]} no es de tu rol.</b> Esto es lo de hoy.</p> : null}
              <div className={cls('sf-pc', P[2])}><Suspense fallback={<Cargando />}><Parte D={T} area={en} partes={ruta.partes.slice(1)} q={ruta.q} /></Suspense></div>
              {ot.length ? null : <p className="sf-pn">Ajustes, Números y Sistema son de los admins. A mano, sólo de Dlx.</p>}</div>
              {pen.length ? <div className="sf-gu" role="alert"><div><p><b>{pen[pen.length - 1].t}: antes {String(pen[pen.length - 1].de)}, ahora {String(pen[pen.length - 1].a)}</b><span>{pen.length > 1 ? 'Y ' + (pen.length - 1) + ' más sin guardar.' : pen[0].d || 'Cambia para todos. Todavía no se guarda.'}</span></p><Bt k="f" onClick={() => setPen([])}>No</Bt><Bt k="a" onClick={guardaTodo}>Guardar</Bt></div></div> : null}</div>
          )}
      {G.hecho ? <p className={cls('sf-hecho', G.hecho.mal && 'mal')} role="status">{G.hecho.t}{G.hecho.deshacer ? <button type="button" onClick={G.hecho.deshacer}>Deshacer</button> : null}</p> : null}
      {bus && T ? <Suspense fallback={null}><Busca D={T} cerrar={() => setBus(false)} /></Suspense> : null}
      {per && T ? <Suspense fallback={null}><Persona D={T} k={per.k} o={per.o} cerrar={() => setPer(null)} /></Suspense> : null}
    </div>
  );
}
