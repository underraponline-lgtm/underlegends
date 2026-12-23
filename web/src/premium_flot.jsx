// 🎁 LA PRUEBA DEL PREMIUM, FLOTANDO EN TODA LA PÁGINA (01/12/2026, Dlx: «que los nuevos tengan desde la página web la opción
// para tener ese pase premium gratis, como un pop-up flotante que esté ahí como volando»). La prueba de 14 días vivía sólo
// en la sección Premium del Pase (premium_prueba.jsx) y en el botón de la bienvenida de DRA: quien no abría el Pase no se
// enteraba. Esto es una tarjeta chica abajo (a la izquierda en la compu, arriba de la barra en el celular) que flota.
//
// ⚠️ SÓLO A QUIEN PUEDE RECLAMARLA: lo decide el objeto (`out.prueba` de `paseDe()`, bot/premium_regalos.js) y lo lee
// `estadoPrueba()`, la misma que usa el Pase. Sale con 'puede' (reclama acá mismo, con la misma llamada que el Pase:
// `useReclamarPrueba()`), 'verificar' (le falta verificarse: es la gente nueva) y sin cuenta ('entrar'). Nunca con la prueba
// activa o usada, con el Premium, sin temporada, ni a Dlx (el objeto ya le dice 'ya_premium'; acá además, por las dudas).
// ⚠️ NO TAPA NADA: espera 4 s con la página a la vista y sin otra ventana (la pantalla de carga, la bienvenida, el tutorial,
// una historia, una carta, el ☰…); si se abre una después, se esconde al instante (`.app:has(…) .pfl` en vivo.css). Ni en el
// Pase (ya está ahí) ni al verificarte. Y es un aviso, no una ventana: no se lleva el foco ni pone velo.
// ⚠️ LA × LO GUARDA 3 DÍAS EN ESTE DISPOSITIVO (`lg:prueba-flot`); reclamarla, para siempre.
// ⚠️ SIN VENTANA AL CENTRO, a propósito: el que llega nuevo ya ve la bienvenida, el tutorial y la pista de nuevos, y el «¡Subiste!»
// y «Tu batalla ya tiene video» también son ventanas. Una más al verificarse se pisaba con esas; la tarjeta espera su turno.
// 🔑 Y SI TU SESIÓN SE CERRÓ, ESTO PRIMERO (22/12/2026, Dlx: «no se van a dar cuenta que perdieron su acceso»): la página
// recuerda tu nombre aunque la sesión ya no valga, así que parecía que seguías adentro. Sale en este mismo lugar, en vez del
// Premium y no además, también a Dlx. Su × es por un día y no toca la del Premium.
// 🧪 `?prev=prueba` (queda `lg:prev-prueba`; `?noprev=prueba` lo saca): se ve siempre, también Dlx, sin la × de 3 días y sin
// reclamar nada de verdad. Para mirarla.
import { useEffect, useRef, useState } from 'react';
import { DUENO } from './liga.js';
import { Ico, accion } from './piezas.jsx';
import { usePase } from './pase.js';
import { useTapado } from './anima.js';
import { PRUEBA_DIAS, estadoPrueba, useReclamarPrueba } from './premium_prueba.jsx';

const CLAVE = 'lg:prueba-flot';
const TRES_DIAS = 3 * 86400000;
const CLAVE_SES = 'lg:sesion-flot';
const ESPERA = 4000;
// lo que ya está encima de la página: con algo de esto, la tarjeta espera (y si sale después, el CSS la esconde)
const VENTANAS = '.rc, .rc-velo, [aria-modal="true"], dialog[open], .hv-ov, .vk,.x-menu, .tv-velo, .ps-velo, .nvp-velo, .vid-fondo, '
  + '.tb-globo, .tb-hoja, .tb-ev, .nvt, .promo-pago, .modt-esconder, .rk-lugar, .lk-barra, .ves-guardar, .iv9-guardar';
// donde no va: el Pase (la prueba ya está en su sección), la bienvenida y verificarse
const NO_VA = (pagina, sub) => pagina === 'pase' || pagina === 'bienvenida' || (pagina === 'cuenta' && sub === 'verificar');

const leer = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const poner = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* sin almacenamiento: vuelve a salir la próxima vez */ } };
const cerradaHasta = () => { const v = leer(CLAVE); return v === 'ya' ? Infinity : Number(v) || 0; };

function Regalo() {
  return (
    <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true" focusable="false">
      <path d="M5 13h22v5H5z M7 18h18v10H7z" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="miter" />
      <path d="M16 13v15" stroke="currentColor" strokeWidth="2.4" />
      <path d="M16 13c-2-4-7-6-8-3s4 3 8 3c4 0 9 0 8-3s-6-1-8 3z" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
    </svg>
  );
}

export function PruebaFlotante({ dc, pagina, sub }) {
  const tapado = useTapado();
  const prev = leer('lg:prev-prueba') === '1';
  const dueno = !!(dc && String(dc.id) === DUENO);
  const P = usePase(!!dc);
  const real = estadoPrueba(dc, P);
  // con la vista de prueba: la de quien puede (con cuenta) o la de sin cuenta, pase lo que pase
  const que = prev ? (dc ? 'puede' : 'entrar') : P && P.sinSesion ? (dc ? 'sesion' : null) : dueno ? null : real;
  const ofrece = que === 'puede' || que === 'verificar' || que === 'entrar' || que === 'sesion';
  const dias = (P && P.prueba && P.prueba.dias) || PRUEBA_DIAS;
  const [cerrada, setCerrada] = useState(() => !prev && cerradaHasta() > Date.now());
  const [sesCerrada, setSesCerrada] = useState(() => Number(leer(CLAVE_SES)) > Date.now());
  const [lista, setLista] = useState(false);
  const [hecha, setHecha] = useState(false);
  const [aviso, setAviso] = useState('');
  const { ocup, msg, reclamar } = useReclamarPrueba();
  const marca = useRef(null);
  const fuera = NO_VA(pagina, sub);
  const quiere = ofrece && !(que === 'sesion' ? sesCerrada : cerrada) && !fuera && !tapado;

  // 👀 4 s seguidos con la página a la vista y sin otra ventana encima; si aparece una, la cuenta vuelve a empezar
  useEffect(() => {
    if (!quiere || lista) return undefined;
    let limpio = 0;
    const t = setInterval(() => {
      const raiz = marca.current && marca.current.getRootNode ? marca.current.getRootNode() : document;
      // en el celular, el aviso de «se actualizó la página» va abajo, en el mismo lugar: primero ése
      const sel = window.innerWidth < 900 ? VENTANAS + ', .aviso-version' : VENTANAS;
      const otra = document.hidden || !!(raiz.querySelector && raiz.querySelector(sel));
      limpio = otra ? 0 : limpio + 500;
      if (limpio >= ESPERA) setLista(true);
    }, 500);
    return () => clearInterval(t);
  }, [quiere, lista]);

  if (hecha) {
    return (
      <aside className="pfl hecha" data-pie-fijo aria-labelledby="pfl-t" ref={marca}>
        <span className="pfl-ic" aria-hidden="true"><Regalo /></span>
        <div className="pfl-tx">
          <b id="pfl-t" role="status">Listo: tienes el Premium {dias} días</b>
          <a className="pfl-l" href="#/pase/premium" onClick={() => setHecha(false)}>Ver mi Pase</a>
        </div>
        <button type="button" className="pfl-x" aria-label="Cerrar" onClick={() => setHecha(false)}>×</button>
      </aside>
    );
  }
  if (!quiere || !lista) return <span ref={marca} hidden />;

  if (que === 'sesion') {
    const luego = () => { poner(CLAVE_SES, String(Date.now() + 86400000)); setSesCerrada(true); };
    return (
      <aside className="pfl" data-pie-fijo data-prueba-flot="sesion" aria-labelledby="pfl-t" ref={marca}
        onKeyDown={(ev) => { if (ev.key === 'Escape') luego(); }}>
        <span className="pfl-ic" aria-hidden="true"><Ico n="candado" t={28} /></span>
        <div className="pfl-tx">
          <b id="pfl-t">Tu sesión se cerró</b>
          <small>Entra otra vez con Discord para ver lo tuyo. Desde ahora queda abierta mientras sigas viniendo.</small>
          <span className="pfl-acc"><button type="button" className="btn verde chico" onClick={accion.entrar}>Entrar con Discord</button></span>
        </div>
        <button type="button" className="pfl-x" aria-label="Cerrar: no mostrar hoy" title="No mostrar hoy" onClick={luego}>×</button>
      </aside>
    );
  }

  const cerrar = () => { if (!prev) poner(CLAVE, String(Date.now() + TRES_DIAS)); setCerrada(true); };
  const tomar = async () => {
    if (prev) { setAviso('Vista de prueba: no se activó nada.'); return; }
    if (await reclamar()) { poner(CLAVE, 'ya'); setHecha(true); }
  };
  const titulo = que === 'verificar' ? 'Verifícate y prueba el Premium ' + dias + ' días gratis'
    : que === 'entrar' ? 'Entra con Discord y prueba el Premium ' + dias + ' días gratis'
    : 'Tienes ' + dias + ' días de Premium gratis';
  const texto = que === 'verificar' ? 'Es para los verificados, una vez por cuenta.'
    : que === 'entrar' ? 'Si estás verificado, el Pase Premium es tuyo. Una vez por cuenta.'
    : 'Más XP en tus Tareas y la fila premium de tus niveles. Una vez por cuenta.';
  const e = P && P.prueba;
  return (
    <aside className="pfl" data-pie-fijo data-prueba-flot={que} aria-labelledby="pfl-t" ref={marca}
      onKeyDown={(ev) => { if (ev.key === 'Escape') cerrar(); }}>
      <span className="pfl-ic" aria-hidden="true"><Regalo /></span>
      <div className="pfl-tx">
        <span className="pfl-tag">GRATIS · {dias} DÍAS</span>
        <b id="pfl-t">{titulo}</b>
        <small>{texto}</small>
        <span className="pfl-acc">
          {que === 'puede' ? <button type="button" className="btn verde chico" disabled={ocup} onClick={tomar}>{ocup ? 'Activando…' : 'Reclamar ' + dias + ' días gratis'}</button>
            : que === 'verificar' ? <a className="btn verde chico" href={(e && e.verificar) || '#/cuenta/verificar'}>Cómo verificarme</a>
            : <button type="button" className="btn verde chico" onClick={accion.entrar}>Entrar con Discord</button>}
          <a className="pfl-l" href="#/pase/premium">Qué trae</a>
        </span>
        {msg || aviso ? <small className="pfl-mal" role="alert">{msg || aviso}</small> : null}
      </div>
      <button type="button" className="pfl-x" aria-label="Cerrar: no mostrar por 3 días" title="No mostrar por 3 días" onClick={cerrar}>×</button>
    </aside>
  );
}
