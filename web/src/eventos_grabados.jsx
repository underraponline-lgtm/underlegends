// 🎙️▶ LOS EVENTOS GRABADOS, A LA VISTA (02/12/2026). Dlx, al revisar Eventos: la gente no sabe que los eventos se graban.
// Tres cosas, con el mismo reproductor y las mismas reglas del Premium de la llave (grabado.js / grabado.jsx, bot/grabados.js):
//   1. arriba de Eventos, los últimos eventos que tienen grabación (`GrabadosArriba`);
//   2. «Apareciste en un video»: si entraste con Discord y rapeaste en un evento grabado de estos días, te lo dice una vez
//      (`PopApareciste`, lo monta App.jsx al lado de «Tu batalla ya tiene video»);
//   3. verlo SIN ENTRAR A LA LLAVE: el ▶ de cada evento grabado abre una ventana encima de la página (`VentanaEvento`, ventana_evento.jsx, que baja aparte), con
//      las batallas una tras otra. La llave sigue teniendo lo suyo (resultados, «Compartir este momento»): el link «Ver la
//      llave» lleva ahí.
//
// ⚠️ QUÉ OYE CADA UNO LO DECIDE EL WORKER, como en la llave: `/api/grabados?ll=<n>` con tu sesión trae, por batalla, el
// adelanto de 30 s, tu batalla entera o todo (Premium). Acá no se decide nada: se muestra lo que llegó.
// ⚠️ CUÁLES ESTÁN GRABADOS: no hay una lista pública de grabaciones. Los eventos grabados son los que el robot procesó, y
// esos dejan sus shorts en `reels/archivo.json` (R2 público, el mismo que ya leen el perfil y la llave, archivo_ul.js) con
// el número de su llave. Los más nuevos (`MAX`) se preguntan al Worker EN UN SOLO PEDIDO POR VISITA, para el bloque de
// arriba, el ▶ de cada evento y el aviso juntos: `/api/grabados?ll=729,737&resumen=1` (`resumen()` de bot/grabados.js:
// cuántas batallas, qué oyes tú, cuáles son tuyas; sin audio). Cada `/api/grabados` es un pedido al objeto, y sus lecturas
// ya crecen más rápido que la Liga: con uno por evento eran hasta 8 por visita. La respuesta se guarda en sessionStorage
// para toda la visita (`lg:grab-res`, atada a la cuenta que mira). La lista entera de un evento (con su audio sellado) la
// pide sólo la ventana, al tocar ▶. Lo que el Worker dijo que no tiene grabación y ya tiene más de 3 días no se vuelve a
// preguntar en este navegador (`lg:grab-no`, una comodidad: si se borra, se vuelve a preguntar).
// ⚠️ LO YA AVISADO va en `lg:tuvideo-visto` (la lista de «Tu batalla ya tiene video», tu_video.jsx) como `gb:<evento>`: ya
// sigue a tu cuenta en todos tus dispositivos (sync_cuenta.js `REGLAS` y `UI_CLAVES` de bot/avisos.js) sin tocar el Worker.
import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { limpio, siglaDe } from './liga.js';
import { bajarArchivo } from './archivo_ul.js';
import { useTapado } from './anima.js';
import CSS from './css/eventos_grabados.css?inline';
import { usarCss } from './css.js';

// 🎨 este archivo va en el paquete de todos (App.jsx lo monta), y eso corre ANTES de que exista la página: un `usarCss()` en
// el primer renglón no encontraba dónde ponerse. Se pide al dibujar (`GrabadosGlobal`, que está siempre); la segunda vez no
// hace nada. La ventana del evento baja aparte (ventana_evento.jsx), con grabado.jsx y su CSS
const conCss = () => usarCss('eventos_grabados', CSS);
const Ventana = lazy(() => import('./ventana_evento.jsx').then((m) => ({ default: m.VentanaEvento })));

const W = typeof window !== 'undefined' ? window : {};
//: cuántos eventos del archivo se preguntan por visita (los más nuevos)
const MAX = 8;
//: desde cuándo hay grabaciones con el Premium (28/11/2026): lo de antes no tiene registro
const DESDE = '2026-11-28';
//: un sello del Worker dura 2 h (`SELLO_MIN`): pasada 1 h y media, se vuelve a pedir
const VIGENTE = 90 * 60000;
const NO = 'lg:grab-no';
const VISTO = 'lg:tuvideo-visto';
const DIAS_POP = 7;
export const PAUSA_FIN = 6000;
const RONDA = { dieciseisavos: 'Dieciseisavos', octavos: 'Octavos', cuartos: 'Cuartos', semifinales: 'Semifinal', semifinal: 'Semifinal', tercer: 'Tercer puesto', final: 'Final' };
export const rondaTxt = (r) => RONDA[String(r || '').toLowerCase()] || r || '';
export const mmss = (t) => Math.floor((t || 0) / 60) + ':' + String(Math.floor((t || 0) % 60)).padStart(2, '0');
export const vs = (y) => (y.nombres || []).map((n) => limpio(n)).join(' vs ');
const dia3 = (k) => { try { return new Date(k + 'T12:00:00Z').toLocaleDateString('es', { day: 'numeric', month: 'short', timeZone: 'UTC' }).replace('.', ''); } catch (e) { return k; } };
const leerJ = (k) => { try { const v = JSON.parse(localStorage.getItem(k) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
const viejo = (dia) => !dia || Date.now() - Date.parse(dia + 'T12:00:00Z') > 3 * 86400000;
function anotarNo(ll) {
  try { localStorage.setItem(NO, JSON.stringify(leerJ(NO).filter((x) => x !== ll).concat(ll).slice(-200))); } catch (e) { /* sin almacenamiento */ }
}
const vistos = () => leerJ(VISTO);
function marcarVisto(ids) {
  try { localStorage.setItem(VISTO, JSON.stringify(vistos().filter((x) => !ids.includes(x)).concat(ids).slice(-300))); } catch (e) { /* puede volver a salir */ }
}

// ── LOS DATOS ────────────────────────────────────────────────────────────────────────────────────────────────────────
const pedidos = new Map();
/** La lista ENTERA de un evento (con el audio sellado), para la ventana: una vez mientras el sello vale. La lista si hay,
 *  `false` si el Worker dijo que no hay, y `null` si no se pudo preguntar (eso no se guarda: se vuelve a probar). */
export function pedirGrab(ll) {
  const k = String(ll || '');
  if (!/^\d{1,9}$/.test(k)) return Promise.resolve(null);
  const p = pedidos.get(k);
  if (p && Date.now() - p.t < VIGENTE) return p.pr;
  const pr = fetch('/api/grabados?ll=' + encodeURIComponent(k), { credentials: 'same-origin', cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : null)).then((j) => (j && j.ok ? (j.hay ? j : false) : null)).catch(() => null)
    .then((x) => { if (x === null) pedidos.delete(k); return x; });
  pedidos.set(k, { t: Date.now(), pr });
  return pr;
}

/** Los eventos del archivo de shorts que tienen llave, del más nuevo al más viejo: `{ll, ev, nombre, sv, dia, portada}` */
let archivoP = null;
function eventosDelArchivo() {
  if (!archivoP) {
    archivoP = bajarArchivo().then((xs) => {
      const por = {};
      for (const x of xs) {
        const ll = String(x.ll == null ? '' : x.ll);
        if (!/^\d{1,6}$/.test(ll) || String(x.dia || '') < DESDE) continue;
        const e = por[ll] || (por[ll] = { ll, ev: x.ev || '', nombre: x.evento || '', sv: x.sv || '', dia: x.dia || '', portada: '' });
        if (!e.portada && x.portada) e.portada = x.portada;
      }
      return Object.values(por).sort((a, b) => b.dia.localeCompare(a.dia) || Number(b.ll) - Number(a.ll));
    });
  }
  return archivoP;
}

// 🗂️ el resumen, guardado para la visita: atado a quién mira (al entrar con Discord cambia lo que oyes), media hora como
// mucho, y sirve mientras cubra las llaves de ahora (si `lg:grab-no` sacó alguna, lo guardado sigue sirviendo)
const SS = 'lg:grab-res';
const RES_MIN = 30 * 60000;
const quienCache = () => { try { const d = JSON.parse(localStorage.getItem('lg:dc') || 'null'); return (d && (d.clave || d.id)) || ''; } catch (e) { return ''; } };
function resGuardado(quien, lls) {
  try {
    const x = JSON.parse(sessionStorage.getItem(SS) || 'null');
    return x && x.c === quien && Date.now() - x.t < RES_MIN && Array.isArray(x.lls) && lls.every((l) => x.lls.includes(l)) ? x.r : null;
  } catch (e) { return null; }
}
function resGuardar(quien, lls, r) { try { sessionStorage.setItem(SS, JSON.stringify({ c: quien, lls, t: Date.now(), r })); } catch (e) { /* sin guardar: se vuelve a pedir */ } }

let recientesP = null;
/** Los eventos grabados más nuevos que se pueden escuchar: lo del archivo (la portada) con su resumen (`n`, `enteras`,
 *  `previas`, `mejor`, `tuyas`) y `yo` (anon · libre · premium). UN pedido al Worker por visita; `[]` si no hay o falló. */
export function pedirRecientes() {
  if (!recientesP) {
    recientesP = eventosDelArchivo().then((es) => {
      const no = leerJ(NO);
      const cand = es.filter((e) => !no.includes(e.ll)).slice(0, MAX);
      if (!cand.length) return [];
      const lls = cand.map((e) => e.ll);
      const quien = quienCache();
      const ya = resGuardado(quien, lls);
      const pr = ya ? Promise.resolve(ya) : fetch('/api/grabados?ll=' + lls.join(',') + '&resumen=1', { credentials: 'same-origin', cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null)).then((j) => { if (j && j.ok && Array.isArray(j.eventos)) { resGuardar(quien, lls, j); return j; } return null; })
        .catch(() => null);
      return pr.then((R) => {
        if (!R) return [];
        const por = {};
        R.eventos.forEach((x) => { por[String(x.ll)] = x; });
        // ⚠️ sólo un «no está» del Worker (la respuesta llegó) cuenta para `lg:grab-no`: un corte de red no apaga nada
        cand.forEach((e) => { if (!por[e.ll] && viejo(e.dia)) anotarNo(e.ll); });
        return cand.filter((e) => por[e.ll]).map((e) => {
          const x = por[e.ll];
          return Object.assign({}, e, x, { ll: e.ll, yo: R.yo || 'anon', tuyas: Array.isArray(x.tuyas) ? x.tuyas : [],
            nombre: x.nombre || e.nombre, sv: x.sv || e.sv, dia: x.dia || e.dia });
        });
      });
    }).catch(() => []);
  }
  return recientesP;
}

/** `null` mientras llega; después, la lista (puede ser vacía) */
export function useRecientes(activo = true) {
  const [xs, setXs] = useState(null);
  useEffect(() => {
    if (!activo) return undefined;
    let vivo = true;
    pedirRecientes().then((r) => { if (vivo) setXs(r); });
    return () => { vivo = false; };
  }, [activo]);
  return xs;
}

/** ▶ Abre el evento grabado encima de la página. `k`: la batalla con la que arranca (la tuya, desde el aviso). */
export function abrirEvento(ll, k = null) {
  W.dispatchEvent(new CustomEvent('lg:ver-evento', { detail: { ll: String(ll), k } }));
}

// lo que se puede oír, dicho en una línea: «30 s de cada batalla», «Tu batalla entera», «Entero»
function queOyes(e) {
  if (!e) return '';
  if (e.yo === 'premium') return 'Entero, con el Premium';
  if (e.tuyas.length) return e.tuyas.length === 1 ? 'Tu batalla suena entera' : 'Tus batallas suenan enteras';
  return e.previas || e.enteras ? '30 s gratis de cada batalla' : 'Lo mejor de la noche';
}

// ── 1. ARRIBA DE EVENTOS ─────────────────────────────────────────────────────────────────────────────────────────────
/** Los últimos eventos grabados, en tarjetas: tocar una lo abre. Sin ninguno, no se dibuja (sin dato no hay pieza). */
export function GrabadosArriba({ liga, cls = '' }) {
  conCss();
  const xs = useRecientes();
  const [todos, setTodos] = useState(false);
  if (!xs || !xs.length) return null;
  const hoyK = liga.diaClave(liga.ahora);
  const ayerK = liga.diaClave(new Date(liga.ahora.getTime() - 86400000));
  // 📱 dos en el celular (una columna: cuatro empujaban el calendario ~500 px más abajo), cuatro en la compu
  const TOPE = W.matchMedia && W.matchMedia('(max-width: 599.98px)').matches ? 2 : 4;
  const vis = todos ? xs : xs.slice(0, TOPE);
  return (
    <section className={'egr' + (cls ? ' ' + cls : '')} aria-labelledby="egr-t">
      <div className="egr-cab">
        <h2 id="egr-t"><i className="egr-rec" aria-hidden="true" />Eventos grabados</h2>
        <p>Cada evento que graba el bot se escucha acá, batalla por batalla, sin entrar a la llave. Si rapeaste, tu batalla suena entera.</p>
      </div>
      <ul className="egr-l">
        {vis.map((e) => {
          const n = e.n || 0;
          const c = (liga.svs[e.sv] || {}).color || '#29B298';
          return (
            <li key={e.ll}>
              <button type="button" className="egr-t" style={{ '--c': c }} onClick={() => abrirEvento(e.ll)}
                aria-label={'Ver el evento grabado ' + limpio(e.nombre) + ', ' + siglaDe(e.sv) + ', ' + dia3(e.dia)}>
                <span className="egr-img">
                  {e.portada ? <img alt="" src={e.portada} loading="lazy" decoding="async" /> : null}
                  <i className="egr-play" aria-hidden="true">▶</i>
                  {e.tuyas.length ? <em className="egr-tu">TÚ</em> : null}
                </span>
                <span className="egr-tx">
                  <small><img alt="" src={liga.logo(e.sv)} />{siglaDe(e.sv)} · {e.dia === hoyK ? 'hoy' : e.dia === ayerK ? 'ayer' : dia3(e.dia)}</small>
                  <b>{limpio(e.nombre) || 'Evento grabado'}</b>
                  <span>{n ? n + (n === 1 ? ' batalla' : ' batallas') + ' · ' : ''}{queOyes(e)}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {xs.length > TOPE ? <button type="button" className="btn borde2 chico egr-mas" onClick={() => setTodos(!todos)}>{todos ? 'Ver menos' : 'Ver los ' + xs.length + ' eventos grabados'}</button> : null}
    </section>
  );
}

/** ▶ El botón del evento elegido en Eventos: sólo si está entre los grabados (`grab`, las llaves del resumen de la visita:
 *  no hace otro pedido). */
export function BotonVerEvento({ ll, grab, cls = 'btn chico egr-bt', texto = 'Ver el evento grabado' }) {
  if (!ll || !grab || !grab.has(String(ll))) return null;
  return <button type="button" className={cls} onClick={(e) => { e.stopPropagation(); abrirEvento(ll); }}><span aria-hidden="true">▶</span>{texto}</button>;
}

// ── 2. «APARECISTE EN UN VIDEO» ──────────────────────────────────────────────────────────────────────────────────────
/** Una vez por evento: si entraste con Discord y rapeaste en un evento grabado de los últimos 7 días. Sale del MISMO resumen
 *  de la visita que el bloque de Eventos (`pedirRecientes()`, un pedido): la batalla es «tuya» por tu Discord ID (`tuyas`).
 *  Sin Discord no se pregunta nada.
 *  Como «Tu batalla ya tiene video»: nunca encima de otra ventana, ni con la pantalla de carga ni con la bienvenida. */
export function PopApareciste({ liga, yo, pagina, ocupado }) {
  const tapado = useTapado();
  const [abierto, setAbierto] = useState(null);
  const marca = useRef(null);
  const caja = useRef(null);
  const dc = !!(yo && yo.dc);
  useEffect(() => {
    if (abierto || !dc || !liga || !liga.yo || tapado || ocupado || pagina === 'bienvenida') return undefined;
    let vivo = true;
    let t = 0;
    const desde = new Date(Date.now() - DIAS_POP * 86400000).toISOString().slice(0, 10);
    pedirRecientes().then((es) => {
      const vs0 = vistos();
      const e = es.find((x) => x.dia >= desde && x.tuyas.length && !vs0.includes('gb:' + x.ev));
      const r = e ? { e, y: e.tuyas[0], ev: e.ev } : null;
      if (!vivo || !r) return;
      // 👀 cuando nada más está a la vista: después de «Tu batalla ya tiene video» (2,5 s), y si hay otra ventana, espera
      const mirar = () => {
        if (!vivo) return;
        const raiz = marca.current && marca.current.getRootNode ? marca.current.getRootNode() : document;
        const otra = raiz.querySelector && raiz.querySelector('[role="dialog"][aria-modal="true"], dialog[open], .hv-ov, .vc, .tv-velo');
        if (otra) { t = setTimeout(mirar, 4000); return; }
        setAbierto(r);
      };
      t = setTimeout(mirar, 4500);
    }).catch(() => {});
    return () => { vivo = false; clearTimeout(t); };
  }, [dc, liga, tapado, ocupado, pagina, abierto]);
  // ya lo viste en otro dispositivo (llega por `lg:ui`): se cierra sola
  useEffect(() => {
    if (!abierto) return undefined;
    const f = () => { if (vistos().includes('gb:' + abierto.ev)) setAbierto(null); };
    W.addEventListener('lg:ui', f);
    return () => W.removeEventListener('lg:ui', f);
  }, [abierto]);
  useEffect(() => {
    if (!abierto) return undefined;
    const b = caja.current && caja.current.querySelector('.tv-ver');
    if (b) b.focus();
    const tecla = (e) => { if (e.key === 'Escape') { marcarVisto(['gb:' + abierto.ev]); setAbierto(null); } };
    W.addEventListener('keydown', tecla);
    return () => W.removeEventListener('keydown', tecla);
  }, [abierto]);
  if (!abierto) return <span ref={marca} hidden />;
  const { e, y } = abierto;
  const cerrar = () => { marcarVisto(['gb:' + abierto.ev]); setAbierto(null); };
  const ver = () => { cerrar(); abrirEvento(e.ll, y.k); };
  // el rival: los otros lados de la batalla. Un lado de equipo es «Oasis + Abyssus»: es tuyo si alguno de sus nombres es el
  // tuyo. Si no te encuentra en ninguno (el nombre de la llave no es el tuyo), no se nombra a nadie: mejor nada que mal
  const yoN = liga.yo ? limpio(liga.yo.n || '').toLowerCase() : '';
  const mio = (n) => !!yoN && String(n).split(/\s*\+\s*/).some((x) => limpio(x).toLowerCase() === yoN);
  const ls = y.nombres || [];
  const rival = ls.some(mio) ? ls.filter((n) => !mio(n)).map((n) => limpio(n)).join(' y ') : '';
  return (
    <div className="tv-velo" role="presentation" onClick={(ev) => { if (ev.target === ev.currentTarget) cerrar(); }}>
      <div className="tv-pop egr-pop" role="dialog" aria-modal="true" aria-labelledby="egr-pop-t" ref={caja}>
        <button type="button" className="tv-portada" onClick={ver} aria-label="Ver tu batalla">
          {e.portada ? <img src={e.portada} alt="" width="108" height="192" decoding="async" /> : null}
          <i className="tv-play" aria-hidden="true">▶</i>
        </button>
        <div className="tv-tx">
          <span className="tv-tag">EVENTO GRABADO</span>
          <h2 id="egr-pop-t">Apareciste en un video</h2>
          <p className="tv-de">{[limpio(abierto.e.nombre), rondaTxt(y.r), rival ? 'contra ' + rival : ''].filter(Boolean).join(' · ')}</p>
          <p className="tv-mas">El bot grabó el evento. Tu batalla suena entera, gratis: es tuya.</p>
          <div className="tv-bts">
            <button type="button" className="btn verde tv-ver" onClick={ver}>Verlo</button>
            <button type="button" className="tv-luego" onClick={cerrar}>Después</button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Lo que monta App.jsx: la ventana del evento (al primer ▶) y el aviso. */
export function GrabadosGlobal({ liga, yo, pagina, ocupado }) {
  conCss();
  const [p, setP] = useState(null);
  useEffect(() => {
    const abrir = (e) => setP(e.detail && e.detail.ll ? Object.assign({}, e.detail) : null);
    W.addEventListener('lg:ver-evento', abrir);
    return () => W.removeEventListener('lg:ver-evento', abrir);
  }, []);
  if (!liga) return null;
  return (
    <>
      {p ? <Suspense fallback={null}><Ventana liga={liga} p={p} cerrar={() => setP(null)} /></Suspense> : null}
      <PopApareciste liga={liga} yo={yo} pagina={pagina} ocupado={ocupado} />
    </>
  );
}
