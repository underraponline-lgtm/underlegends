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
// ⚠️ CUÁLES ESTÁN GRABADOS: no hay una lista pública de grabaciones, y no se suma ninguna ruta nueva al Worker. Los eventos
// grabados son los que el robot procesó, y esos dejan sus shorts en `reels/archivo.json` (R2 público, el mismo que ya leen
// el perfil y la llave, archivo_ul.js) con el número de su llave. Se pregunta al Worker sólo por esos (los más nuevos,
// `MAX`), una vez por visita. Lo que contestó «no hay» y ya tiene más de 3 días no se vuelve a preguntar en este
// navegador (`lg:grab-no`, una comodidad: si se borra, se vuelve a preguntar).
// ⚠️ LO YA AVISADO va en `lg:tuvideo-visto` (la lista de «Tu batalla ya tiene video», tu_video.jsx) como `gb:<evento>`: ya
// sigue a tu cuenta en todos tus dispositivos (sync_cuenta.js `REGLAS` y `UI_CLAVES` de bot/avisos.js) sin tocar el Worker.
import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { limpio, siglaDe } from './liga.js';
import { bajarArchivo } from './archivo_ul.js';
import { filasDe } from './grabado.js';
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
/** Lo que dice el Worker de la grabación de una llave, una vez por visita mientras el sello vale: la lista si hay, `false`
 *  si el Worker dijo que no hay, y `null` si no se pudo preguntar (eso no se guarda: se vuelve a probar la próxima vez).
 *  ⚠️ Sólo el «no hay» del Worker cuenta para `lg:grab-no`: un corte de red no puede apagar un evento en este navegador */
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

let recientesP = null;
/** Los eventos grabados más nuevos que se pueden escuchar: lo del archivo con lo que dijo el Worker (`G`). */
export function pedirRecientes() {
  if (!recientesP) {
    recientesP = eventosDelArchivo().then((es) => {
      const no = leerJ(NO);
      const cand = es.filter((e) => !no.includes(e.ll)).slice(0, MAX);
      return Promise.all(cand.map((e) => pedirGrab(e.ll).then((G) => {
        if (!G) { if (G === false && viejo(e.dia)) anotarNo(e.ll); return null; }
        const F = filasDe(G, e.ll);
        if (!F || (!F.xs.length && !F.mejor)) return null;
        return Object.assign({}, e, { G, F, nombre: (G.ev && G.ev.nombre) || e.nombre, sv: (G.ev && G.ev.sv) || e.sv, dia: (G.ev && G.ev.dia) || e.dia });
      }))).then((xs) => xs.filter(Boolean));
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

/** La grabación de UNA llave (la del evento abierto en Eventos): `undefined` mientras llega, `null` si no hay. Sólo se pregunta
 *  por lo que pudo grabarse: desde el 28/11, de hasta 90 días y que no haya dicho «no hay» antes en este navegador. */
export function useGrabLlave(ll, diaK) {
  const ok = !!ll && /^\d{1,6}$/.test(String(ll)) && String(diaK || '') >= DESDE && !leerJ(NO).includes(String(ll))
    && Date.now() - Date.parse(String(diaK) + 'T12:00:00Z') < 90 * 86400000;
  const [G, setG] = useState(undefined);
  useEffect(() => {
    if (!ok) { setG(null); return undefined; }
    let vivo = true;
    setG(undefined);
    pedirGrab(ll).then((g) => {
      if (!vivo) return;
      if (g === false && viejo(diaK)) anotarNo(String(ll));
      setG(g || null);
    });
    return () => { vivo = false; };
  }, [ll, diaK, ok]);
  return ok ? G : null;
}

/** ▶ Abre el evento grabado encima de la página. `k`: la batalla con la que arranca (la tuya, desde el aviso). */
export function abrirEvento(ll, k = null) {
  W.dispatchEvent(new CustomEvent('lg:ver-evento', { detail: { ll: String(ll), k } }));
}

// lo que se puede oír, dicho en una línea: «30 s de cada batalla», «Tu batalla entera», «Entero»
function queOyes(F) {
  if (!F) return '';
  if (F.yo === 'premium') return 'Entero, con el Premium';
  if (F.tuyas) return F.tuyas === 1 ? 'Tu batalla suena entera' : 'Tus batallas suenan enteras';
  return F.xs.length ? '30 s gratis de cada batalla' : 'Lo mejor de la noche';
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
          const F = e.F;
          const n = F.xs.length + F.cerradas.length;
          const c = (liga.svs[e.sv] || {}).color || '#29B298';
          return (
            <li key={e.ll}>
              <button type="button" className="egr-t" style={{ '--c': c }} onClick={() => abrirEvento(e.ll)}
                aria-label={'Ver el evento grabado ' + limpio(e.nombre) + ', ' + siglaDe(e.sv) + ', ' + dia3(e.dia)}>
                <span className="egr-img">
                  {e.portada ? <img alt="" src={e.portada} loading="lazy" decoding="async" /> : null}
                  <i className="egr-play" aria-hidden="true">▶</i>
                  {F.tuyas ? <em className="egr-tu">TÚ</em> : null}
                </span>
                <span className="egr-tx">
                  <small><img alt="" src={liga.logo(e.sv)} />{siglaDe(e.sv)} · {e.dia === hoyK ? 'hoy' : e.dia === ayerK ? 'ayer' : dia3(e.dia)}</small>
                  <b>{limpio(e.nombre) || 'Evento grabado'}</b>
                  <span>{n ? n + (n === 1 ? ' batalla' : ' batallas') + ' · ' : ''}{queOyes(F)}</span>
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

/** ▶ El botón de un evento de la lista o del calendario: sólo si ese evento tiene grabación. */
export function BotonVerEvento({ ll, G, cls = 'btn chico egr-bt', texto = 'Ver el evento grabado' }) {
  if (!G) return null;
  const F = filasDe(G, ll);
  if (!F || (!F.xs.length && !F.mejor)) return null;
  return <button type="button" className={cls} onClick={(e) => { e.stopPropagation(); abrirEvento(ll); }}><span aria-hidden="true">▶</span>{texto}</button>;
}

// ── 2. «APARECISTE EN UN VIDEO» ──────────────────────────────────────────────────────────────────────────────────────
// tu fila en una llave del lobby: por la clave cuando viene, si no por el nombre (como `miFila()` de eventos.jsx)
function estoyEn(liga, ll) {
  const yo = liga && liga.yo;
  if (!yo || !ll) return false;
  return (ll.tabla || []).some((r) => (r[3] ? r[3] === yo.k : ((liga.quien(r[0]) || {}).k === yo.k)));
}

/** Una vez por evento: si entraste con Discord y rapeaste en un evento grabado de los últimos 7 días. Se pregunta al Worker
 *  sólo por las llaves donde estás (según el lobby), y la batalla es «tuya» por tu Discord ID (`tuya` de /api/grabados).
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
    eventosDelArchivo().then((es) => {
      const vs0 = vistos();
      const mios = es.filter((e) => e.dia >= desde && !vs0.includes('gb:' + e.ev) && estoyEn(liga, (liga.d.llaves || {})[e.ll])).slice(0, 3);
      return Promise.all(mios.map((e) => pedirGrab(e.ll).then((G) => {
        const F = G ? filasDe(G, e.ll) : null;
        const y = F && F.xs.find((b) => b.tuya);
        return y ? { e, F, y, ev: (G.ev && G.ev.ev) || e.ev } : null;
      })));
    }).then((rs) => {
      const r = (rs || []).filter(Boolean)[0];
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
          <p className="tv-de">{[limpio(abierto.e.nombre), rondaTxt(y.ronda), rival ? 'contra ' + rival : ''].filter(Boolean).join(' · ')}</p>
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
