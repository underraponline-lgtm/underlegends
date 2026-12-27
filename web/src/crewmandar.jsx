// 🃏 LA PESTAÑA «TARJETA DE CREW» DE QUIEN LIDERA: el editor (`crewtaller.jsx`) conectado a la cuenta. El borrador se guarda
// solo mientras diseña; de ahí se manda a revisar, y si espera se puede retirar. Las reglas las mira `crewCarta()` de
// bot/crews.js: acá sólo se dicen antes de que el servidor diga que no. Todo su estado viaja en `mia.carta` (`cartaMia()`).
import { useEffect, useMemo, useRef, useState } from 'react';
import { usarCss } from './css.js';
import css from './css/crewtaller.css?inline';
import { CartaCrew, cifrasCrew, cifrasSuyas, liderDe } from './crewcarta.jsx';
import { fotoEscena } from './crewedicion.jsx';
import { TallerCrew } from './crewtaller.jsx';
import { accionCrew, armarCrews, errorCrew, ptsSemana, useCrews } from './crews.js';

usarCss('crewtaller', css);

const ESPERA_MS = 2500, DIA = 86400000;
const enDias = (ms) => { const n = Math.max(1, Math.ceil(ms / DIA)); return n === 1 ? '1 día' : n + ' días'; };
const SIN_RED = 'No se pudo. Revisa tu conexión y prueba de nuevo.';

/** El borrador, que se guarda solo: `poner(carta)` lo anota y lo manda cuando dejas de tocar. `antes()`: espera lo que está en
 *  camino y suelta lo anotado, para que un borrador viejo no llegue después de lo que se mandó a revisar. */
function useBorrador() {
  const [va, ponVa] = useState(''), r = useRef({ carta: null, reloj: 0, camino: null });
  const f = useMemo(() => {
    const guardar = () => {
      const x = r.current, carta = x.carta;
      clearTimeout(x.reloj);
      if (!carta) return x.camino || Promise.resolve();
      if (x.camino) return x.camino.then(guardar);
      x.carta = null; ponVa('va');
      x.camino = accionCrew({ accion: 'carta_guardar', carta }, true).catch(() => null).then((j) => {
        x.camino = null;
        if (j && j.ok) { if (!x.carta) ponVa('si'); return; }
        if (!x.carta) x.carta = carta;          // sigue pendiente: sale con el próximo cambio o con el botón
        ponVa('no');
      });
      return x.camino;
    };
    return {
      guardar,
      poner(carta) { const x = r.current; x.carta = carta; clearTimeout(x.reloj); x.reloj = setTimeout(guardar, ESPERA_MS); ponVa('por'); },
      antes() { const x = r.current; clearTimeout(x.reloj); x.carta = null; return x.camino || Promise.resolve(); },
    };
  }, []);
  useEffect(() => {
    // al salir de la pestaña o cambiar de app en el celular, sale lo que faltaba
    const oculta = () => { if (document.visibilityState === 'hidden') f.guardar(); };
    document.addEventListener('visibilitychange', oculta);
    return () => { document.removeEventListener('visibilitychange', oculta); f.guardar(); };
  }, [f]);
  return { va, ...f };
}

/** `liga`, y `crew`: la crew en vivo. Quién es y qué puede sale de `mia`. */
export default function EditorCrew({ liga, crew }) {
  const { todas, mia } = useCrews();
  const v = useMemo(() => (crew ? armarCrews(liga, { max: (todas && todas.max) || 20, crews: [crew] }, null, null)[0] : null), [liga, todas, crew]);
  const datos = useMemo(() => {
    if (!v) return null;
    const rk = ((liga.d.crews || []).find((x) => (x.clave || x.crew) === v.c.id) || {}).rk || 0, sem = ptsSemana(liga);
    const T = liga.d.crews_tiers && liga.d.crews_tiers.nombres ? liga.d.crews_tiers : null, de = liderDe(v) || v.ks[0];
    return { v, de, cifras: cifrasCrew(v, liga, rk), suyas: (q) => cifrasSuyas(v, q, liga, sem.get(q)), cara: (q) => liga.avUrl(q, 512), foto: fotoEscena,
      puesto: rk || undefined, tier: T ? { nombre: T.nombres[v.tier], color: T.colores[v.tier] } : undefined };
  }, [liga, v]);
  if (!mia || !datos) return <Sala><p className="ct-nota" role="status">Cargando la tarjeta de tu crew</p></Sala>;
  if (mia.rol !== 'lider') return <Sala><p className="ct-nota">La diseña quien lidera la crew. Cuando esté aprobada, cada miembro la elige en su Inventario.</p></Sala>;
  if (!mia.carta) return <Sala><p className="ct-nota">Las tarjetas de crew todavía no están abiertas.</p></Sala>;
  // el editor arranca de nuevo cuando cambia de estado (mandada, retirada), no con cada borrador que se guarda
  return mia.carta.espera ? <Esperando K={mia.carta} datos={datos} /> : <Disenar key={crew.id} K={mia.carta} datos={datos} meritos={mia.meritos} />;
}

const Sala = ({ children }) => <div className="ct-sala">{children}</div>;

/** Mandada: se ve la que espera, y se puede retirar para seguir cambiándola. */
function Esperando({ K, datos }) {
  const [va, ponVa] = useState(false), [msg, decir] = useState(''), arriba = useRef(null);
  // recién mandada, la página quedaba a la mitad del editor, con esto tapado por la cabecera
  useEffect(() => { const e = arriba.current; if (e && e.getBoundingClientRect().top < 0) e.scrollIntoView({ block: 'start' }); }, []);
  const retirar = () => {
    ponVa(true); decir('');
    accionCrew({ accion: 'carta_retirar' }).then((j) => { if (!j || !j.ok) { ponVa(false); decir(errorCrew(j)); } }).catch(() => { ponVa(false); decir(SIN_RED); });
  };
  return (
    <Sala><div className="ct" ref={arriba}><div className="ct-mesa"><div className="ct-lienzo"><CartaCrew {...datos} carta={K.espera} /></div></div>
      <div className="ct-panel"><h2 className="ct-tit">La estamos revisando</h2>
        <p className="ct-nota">Te avisamos en la campana cuando esté.{K.aprobada ? ' Mientras tanto se sigue viendo la de antes.' : ''} Si quieres cambiarle algo, retírala: el diseño queda como borrador.</p>
        <div className="ct-fila"><button type="button" disabled={va} onClick={retirar}>{va ? 'Retirando' : 'Retirar y seguir diseñando'}</button></div>
        {msg ? <p className="ct-nota" role="alert">{msg}</p> : null}</div></div></Sala>
  );
}

function Disenar({ K, datos, meritos }) {
  const [inicial] = useState(K.borrador || K.aprobada || undefined), b = useBorrador(), [va, ponVa] = useState(false), [msg, decir] = useState('');
  const mandar = (carta) => {
    if (va) return;
    ponVa(true); decir('');
    b.antes().then(() => accionCrew({ accion: 'carta_enviar', carta })).then((j) => {
      // si salió bien, `mia` se vuelve a pedir y esto pasa a «La estamos revisando»
      if (!j || !j.ok) { ponVa(false); decir(errorCrew(j)); b.poner(carta); }
    }).catch(() => { ponVa(false); decir(SIN_RED); b.poner(carta); });
  };
  const dice = va ? 'Mandándola a revisar' : { por: 'Guardando el borrador', va: 'Guardando el borrador', si: 'Borrador guardado', no: 'No se guardó el borrador.' }[b.va] || 'El borrador se guarda solo.';
  const pie = <>{msg ? <p className="ct-nota" role="alert">{msg}</p> : null}
    <p className="ct-guardado" role="status">{dice}{b.va === 'no' && !va ? <button type="button" onClick={b.guardar}>Probar de nuevo</button> : null}</p></>;
  return (
    <Sala>
      {K.motivo ? <p className="ct-nota ct-arreglo"><b>Te pidieron un arreglo:</b> {K.motivo}. Cámbialo y mándala de nuevo: no gasta tu cambio del mes.</p> : null}
      {K.cambio_ms > 0 ? <p className="ct-nota">La tarjeta se cambia una vez cada 30 días. Puedes diseñar la próxima desde ya y mandarla en {enDias(K.cambio_ms)}.</p> : null}
      <TallerCrew inicial={inicial} datos={datos} meritos={meritos} gente={K} alCambiar={b.poner} alMandar={mandar} noManda={va || K.cambio_ms > 0} pie={pie} />
    </Sala>
  );
}
