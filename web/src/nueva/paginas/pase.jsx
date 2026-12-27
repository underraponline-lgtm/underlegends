// 🎟️ EL PASE RAPERO, EN LA PÁGINA NUEVA. Arriba tu nivel y lo que viene; después la gira con sus paradas, el drop del
// día, las Tareas, el Premium (qué da y cómo se consigue, sin precio), los que llegaron al final y las preguntas.
// `#/pase/drops` abre los Drops y `#/pase/premium` baja hasta el Premium.
//
// Los datos son los de hoy: `/api/avisos/pase` (lo tuyo) y `/api/avisos/pases` (lo público), por `usePase()` y
// `usePases()` de web/src/pase.js. Lo que cambia es el dibujo.
// ⚠️ NO SE IMPORTA `../../pase.jsx` (inyecta el CSS de hoy, con el mismo prefijo `ps-`): aquí el prefijo es `pz-`, y la
// fila de puertas, los precios y las preguntas son los de la Tienda (`td-`, tienda.css).
// ⚠️ El Pase se muestra con lo que hoy existe: las paradas y los premios de esta temporada. Nada de la que viene.
// ⚠️ Misiones e Inventario no son de esta página: sus puertas llevan a `#/ranking/misiones` y a `#/inventario`.
import { useEffect, useRef } from 'react';
import { usarCss } from '../../css.js';
import cssTienda from './tienda.css?inline';
import css from './pase.css?inline';
import { quienMira } from '../../liga.js';
import { pedirPase } from '../../pase.js';
import { PaseIcono } from '../../pase_iconos.jsx';
import { GIRA, fechaDe } from '../../pase_gira.jsx';
import { useDrops } from '../../drops.jsx';
import { Boton, escena } from '../piezas.jsx';
import { useSaldo } from './cuenta_util.jsx';
import { Preguntas } from './tienda_abajo.jsx';
import { Puertas, entrar } from './tienda_util.jsx';
import { enNuevo, premio, useMiPase, xp } from './pase_util.jsx';
import { DropDia, Gira } from './pase_gira.jsx';
import { Tareas } from './pase_tareas.jsx';
import { Llegaron, Premium } from './pase_premium.jsx';
import { Drops } from './pase_drops.jsx';

/** Lo que viene: el premio del nivel que sigue, los próximos con algo más que Puntos, y la tarea que más te acerca */
function LoQueViene({ M, alTareas }) {
  const { libres, prem, nivel, N, miembro, tiene, P } = M;
  if (!libres.length) return null;
  if (miembro && nivel >= N) return <div className="pz-lv"><span className="td-gr pz-lk">Completaste el Pase</span><div className="pz-l1"><div><p className="td-gr pz-ln">Los {N} niveles</p><p>Estás entre los que llegaron, para siempre. Y la pista sigue en el Cielo.</p></div></div></div>;
  const sigN = miembro ? Math.min(N, nivel + 1) : 1;
  const g = libres[sigN - 1];
  const pr = prem.find((x) => x[0] === sigN);
  const luego = libres.filter((p) => p && p[2] && p[0] > sigN).slice(0, 5);
  const tareas = miembro ? [].concat((P.hoy && P.hoy.tareas) || [], (P.semana && P.semana.tareas) || []).filter((x) => !x.hecha) : [];
  const cerca = tareas.sort((a, b) => (b.lleva || 0) / (b.meta || 1) - (a.lleva || 0) / (a.meta || 1))[0];
  return (
    <div className="pz-lv">
      <span className="td-gr pz-lk">{miembro ? 'Lo que viene' : 'Lo primero que ganas'}</span>
      <div className="pz-l1">
        <div><p className="td-gr pz-ln"><small>Nivel</small>{sigN}</p><p className="td-gr pz-lp">{g ? premio(g) : ''}</p>
          {pr && pr[2] ? <p>{tiene ? 'Y con tu Premium: ' : 'Con Premium, además: '}{premio(pr, true).replace(/^./, (x) => x.toLowerCase())}.</p> : null}</div>
        {g ? <PaseIcono p={g} t={130} /> : null}
      </div>
      {luego.length ? <ol className="pz-l2">{luego.map((p) => <li key={p[0]}><b className="td-gr">{p[0]}</b><span>{premio(p)}</span></li>)}</ol> : null}
      {cerca ? <p className="pz-l3"><span><b>Para subir te sirve:</b> {enNuevo(cerca.t)}{cerca.meta > 1 ? (cerca.meta - (cerca.lleva || 0) === 1 ? ' (te falta 1)' : ' (te faltan ' + Math.max(0, cerca.meta - (cerca.lleva || 0)) + ')') : ''}.</span><button type="button" className="td-lk" onClick={alTareas}>Ver tareas</button></p> : null}
    </div>
  );
}

const FAQ = (M) => [
  ['¿Cómo consigo XP?', <p key="a">Con las Tareas: unas son de hoy, otras de la semana y otras de toda la temporada. Se marcan solas cuando las haces, no tienes que avisarle a nadie.</p>],
  ['¿Tareas y Misiones son lo mismo?', <p key="a">No. Las Tareas suben tu Pase y casi todas se hacen sin competir. Las Misiones se cumplen compitiendo y suben tu puesto en el Ranking.</p>],
  ['¿Sin Premium también gano?', <p key="a">Sí. La fila de arriba es gratis en los {M.N} niveles. Premium suma la segunda fila y más XP en cada tarea.</p>],
  ['¿Dónde veo lo que gané?', <p key="a">Los Puntos entran solos a tu saldo. Los marcos, los títulos y las insignias están en tu Inventario, y los Drops en su puerta, arriba.</p>],
  ['¿Quién puede subir?', <p key="a">Quien ya verificó su cuenta. Con el nivel 1 llega tu tarjeta de Temporada.</p>],
];

export default function Pase({ liga, ruta, ir }) {
  usarCss('n-tienda', cssTienda);
  usarCss('n-pase', css);
  const dc = quienMira().dc;
  const M = useMiPase(dc);
  const saldo = useSaldo(dc);
  const D = useDrops(dc);
  const raiz = useRef(null);
  const parte = (ruta.partes && ruta.partes[0]) || '';
  useEffect(() => { document.title = (parte === 'drops' ? 'Drops' : 'Pase Rapero') + ' · Under Legends'; }, [parte]);
  const bajar = (id) => { const el = raiz.current && raiz.current.querySelector('#' + id); if (el) el.scrollIntoView({ block: 'start' }); };
  const listo = M.estado !== 'carga';
  useEffect(() => { if (parte === 'premium' && listo) { const t = setTimeout(() => bajar('pz-premium'), 60); return () => clearTimeout(t); } return undefined; }, [parte, listo]);
  const nDrops = D && D.cerrados ? D.cerrados.length : 0;
  if (parte === 'drops') return <main className="td-pag pz-pag" ref={raiz}><Puertas aqui="drops" ir={ir} saldo={saldo} drops={nDrops} /><Drops dc={dc} ir={ir} /></main>;

  const { nivel, N, miembro, a, estado, tiene } = M;
  const fondo = escena(liga, 'muro');
  const parada = GIRA[fechaDe(Math.max(1, nivel))];
  return (
    <main className="td-pag pz-pag" ref={raiz}>
      <Puertas aqui="pase" ir={ir} saldo={saldo} drops={nDrops} />
      <section className="pz-h" aria-labelledby="pz-h1" style={fondo ? { '--pz-fo': "url('" + fondo + "')" } : undefined}><div className="td-an pz-hg">
        <div className="pz-hi">
          <h1 className="td-gr" id="pz-h1">Pase Rapero</h1>
          {estado === 'ok' ? (
            <>
              <p className="pz-nv"><b className="td-gr">{nivel}</b><span><span className="td-gr">de {N}</span>{nivel >= N ? 'Lo completaste' : parada ? 'Estás en ' + parada.n.toLowerCase() : ''}{tiene ? ', con Premium' : ''}</span></p>
              {a ? <><i className="pz-xb" role="img" aria-label={xp(a.lleva) + ' de ' + xp(a.de) + ' de XP'}><i style={{ width: Math.round((100 * a.lleva) / a.de) + '%' }} /></i>
                <p>Te faltan <b>{xp(a.falta)} de XP</b> para el nivel {nivel + 1}.</p></> : null}
              <div className="pz-hb"><Boton tono="m" onClick={() => bajar('pz-tareas')}>Ver mis tareas</Boton>{tiene ? null : <button type="button" className="td-lk" onClick={() => bajar('pz-premium')}>Qué da Premium</button>}</div>
            </>
          ) : estado === 'carga' ? <p className="pz-hx" role="status">Buscando tu Pase…</p>
            : estado === 'sin' ? <><p className="pz-hx">{N} niveles, cada uno con premio. Subes con tareas cortas, sin necesidad de competir.</p><div className="pz-hb"><Boton tono="v" onClick={entrar}>Entrar</Boton></div></>
              : estado === 'vencida' ? <><p className="pz-hx">Tu sesión se cerró. Entra otra vez y aparece tu nivel.</p><div className="pz-hb"><Boton tono="v" onClick={entrar}>Entrar otra vez</Boton></div></>
                : estado === 'mal' ? <><p className="pz-hx">No pude leer tu Pase.</p><div className="pz-hb"><Boton tono="b" chico onClick={() => pedirPase()}>Probar de nuevo</Boton></div></>
                  : estado === 'espera' ? <p className="pz-hx">El Pase arranca en un rato. Vuelve pronto.</p>
                    : <><p className="pz-hx">Verifica tu cuenta y tu Pase arranca en el nivel 1, con tu tarjeta de Temporada.</p><div className="pz-hb"><Boton tono="v" onClick={() => ir('cuenta/verificar')}>Verificarme</Boton></div></>}
        </div>
        <LoQueViene M={M} alTareas={() => bajar('pz-tareas')} />
      </div></section>
      <Gira liga={liga} M={M} ir={ir} />
      <DropDia M={M} dc={dc} ir={ir} />
      <Tareas M={M} ir={ir} />
      <Premium liga={liga} dc={dc} M={M} ir={ir} />
      <Llegaron liga={liga} M={M} ir={ir} />
      <Preguntas lista={FAQ(M)} prefijo="pz" />
    </main>
  );
}
