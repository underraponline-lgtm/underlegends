// 🧰 LO QUE COMPARTEN LAS PARTES DEL DASHBOARD NUEVO (28/12/2026): los datos (`/api/avisos/dueno`), guardar un ajuste con su «Deshacer»,
// y las piezas del artifact (`staff.html`) hechas componentes: mismas clases, mismo orden. Su CSS es `dash_maq.css`, que se GENERA del
// artifact; lo nuestro va en `dash.css`.
//
// ⚠️ La puerta de verdad es el Worker, que contesta 403: aquí `ve()` sólo decide qué se dibuja.
import { guardeAlgo } from '../../al_dia.js';
import { useEffect, useRef, useState } from 'react';
import { limpio, siglaDe } from '../../liga.js';
import { Cara, Escudo, useLiga } from '../piezas.jsx';

const W = typeof window !== 'undefined' ? window : {};
export const mil = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+$)/g, '.');
export const cls = (...xs) => xs.filter(Boolean).join(' ') || undefined;
export const pl = (n, a, b) => mil(n) + ' ' + (Number(n) === 1 ? a : b);

/** Un pedido del equipo: `/api/avisos/<ruta>`. Devuelve `{ ok, ...lo que contestó, error }`, nunca lanza */
export async function pide(ruta, cuerpo) {
  try {
    const r = await fetch('/api/avisos/' + ruta, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo || {}) });
    const j = await r.json().catch(() => ({}));
    // ⚠️ el objeto contesta sus «no» con un 200 y `error` («esa pregunta ya no está», «sin_cuenta»): sin mirarlo, la página decía «Guardado»
    // y vaciaba la lista (29/12/2026, probando rol por rol)
    const bien = r.ok && j.ok !== false && !j.error;
    // 📡 lo guardado se ve enseguida en el resto de la página (web/src/al_dia.js)
    if (bien && cuerpo && Object.keys(cuerpo).length && !/^ver$/.test(cuerpo.op || cuerpo.accion || '')) guardeAlgo();
    return Object.assign({}, j, { ok: bien, status: r.status, error: bien ? '' : String(j.error || r.status) });
  } catch (e) { return { ok: false, status: 0, error: 'red' }; }
}
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
/** Lo mismo, para una tanda: el servidor deja 180 pedidos por minuto a cada quien, y en vez de fallar espera su turno. `avisa(true)` mientras espera */
export async function pideTanda(ruta, cuerpo, avisa) {
  let j = await pide(ruta, cuerpo);
  for (let i = 0; i < 6 && j.status === 429; i++) { if (avisa) avisa(true); await espera(15000); j = await pide(ruta, cuerpo); } // eslint-disable-line no-await-in-loop
  if (avisa) avisa(false);
  return j;
}
/** Lo que contesta el servidor escrito para una persona («ya está aplicado»): se dice tal cual */
const frase = (e) => (/^[a-záéíóúñ¿«][^{}<>_]* [^{}<>_]*$/i.test(e) && e.length < 120 ? e.charAt(0).toUpperCase() + e.slice(1) + (/[.!?]$/.test(e) ? '' : '.') : '');
/** Por qué no se pudo, dicho para una persona */
export const porque = (j) => ({ red: 'No hay conexión. Prueba de nuevo.', no: 'Tu rol no puede hacer esto.', sin_cuenta: 'No vinculó su cuenta, así que no le llega.', 429: 'Vas muy rápido. Espera un minuto y sigue.', 401: 'Tu sesión venció. Entra de nuevo.', 403: 'Tu rol no puede hacer esto.', sesion: 'Tu sesión venció. Entra de nuevo.' }[(j && (j.error || j.status)) || '']
  || (j && j.status === 401 ? 'Tu sesión venció. Entra de nuevo.' : j && j.status === 403 ? 'Tu rol no puede hacer esto.' : j && j.status === 429 ? 'Vas muy rápido. Espera un minuto y sigue.' : (j && frase(String(j.error || ''))) || 'No se pudo guardar. Prueba de nuevo.'));

// 💾 EL DASHBOARD ABRE SIEMPRE (28/12/2026, Dlx: «me debería abrirlo siempre»). Lo último que se leyó bien queda en este aparato, y si el
// servidor no contesta se abre eso, con su hora. Es de una sola cuenta y se borra al salir (`cerrarSesion()` de cuenta.js) o si pierde el permiso
const CAJA = 'lg-dash';
const guardaCopia = async (id, d) => { try { await (await W.caches.open(CAJA)).put('/dash-copia', new Response(JSON.stringify({ id, t: Date.now(), d }))); } catch (e) { /* sin lugar o sin caché: sigue igual */ } };
const leeCopia = async (id) => { try { const r = await (await W.caches.open(CAJA)).match('/dash-copia'), j = r ? await r.json() : null; return j && j.id === id && j.d ? j : null; } catch (e) { return null; } };
const borraCopia = () => { try { W.caches.delete(CAJA).catch(() => {}); } catch (e) { /* no había */ } };

/** Todo lo del Dashboard: `{ cargando, sinCuenta, no, error, d }` y con qué ponerlo al día */
export function useDueno(dc) {
  const [st, setSt] = useState({ cargando: true }), [vez, setVez] = useState(0);
  const id = dc && dc.id;
  useEffect(() => {
    if (!id) { setSt({ sinCuenta: true }); return undefined; }
    let vivo = true;
    // si la conexión se corta, prueba otra vez sola antes de decir que no se pudo
    pide('dueno').then((j) => (j.status === 0 || j.status >= 500 ? new Promise((r) => setTimeout(r, 1500)).then(() => (vivo ? pide('dueno') : j)) : j)).then(async (j) => {
      const cae = !j.ok && (j.status === 0 || j.status === 429 || j.status >= 500), c = cae ? await leeCopia(id) : null;
      if (!vivo) return;
      if (j.ok) { setSt({ d: j, t: Date.now() }); guardaCopia(id, j); return; }
      if (j.status === 401 || j.status === 403) borraCopia();
      setSt((x) => (x.d && cae ? Object.assign({}, x, { copia: true }) : c ? { d: c.d, t: c.t, copia: true } : x.d && j.status !== 401 && j.status !== 403 ? x : j.status === 403 ? { no: true } : j.status === 401 ? { sinCuenta: true } : { error: j.error, cae: j.status >= 500 }));
    });
    return () => { vivo = false; };
  }, [id, vez]);
  const cambiarD = (o) => setSt((x) => (x.d ? Object.assign({}, x, { d: Object.assign({}, x.d, o) }) : x));
  return { st, cambiarD, otraVez: () => setVez((n) => n + 1) };
}

/**
 * Guardar un ajuste (`dueno/ajuste`): `guarda(cual, valor, 'Listo: …')` → `true` si quedó. `hecho` es lo último que se hizo, con
 * su `deshacer()`; se va solo a los 8 segundos. El servidor lo deja en el historial con el nombre de quien lo hizo.
 */
export function useGuardar(d, cambiarD) {
  const [hecho, setHecho] = useState(null), [ocup, setOcup] = useState('');
  const tm = useRef(0), aj = useRef({});
  aj.current = (d && d.ajustes) || {};
  const di = (x) => { clearTimeout(tm.current); setHecho(x); if (x) tm.current = setTimeout(() => setHecho(null), 8000); };
  const guarda = async (cual, valor, listo, sin) => {
    const antes = aj.current[cual];
    setOcup(cual);
    const j = await pide('dueno/ajuste', sin === 'deshacer' ? { cual, valor, deshacer: true } : { cual, valor });
    setOcup('');
    if (!j.ok) { di({ mal: true, t: porque(j) }); return false; }
    cambiarD(Object.assign({ ajustes: j.ajustes || {} }, j.hist ? { ajustes_hist: j.hist } : {}));
    // un aviso que ya venció no se puede volver a poner: el servidor lo rechaza
    const vuelve = antes === undefined || (cual === 'aviso_web' && antes && Date.parse(antes.hasta) <= Date.now()) ? null : antes;
    di({ t: listo || 'Guardado.', cual, deshacer: sin ? null : () => guarda(cual, vuelve, 'Listo, volvió a como estaba.', 'deshacer') });
    return true;
  };
  return { guarda, hecho, di, ocup };
}

/** El último de tus dos toques: `const [seg, dos] = useDosToques()`; `dos('k', f)` arma en el primero y corre en el segundo */
export function useDosToques() {
  const [seg, setSeg] = useState(''), t = useRef(0);
  useEffect(() => () => clearTimeout(t.current), []);
  return [seg, (k, f) => { clearTimeout(t.current); if (seg === k) { setSeg(''); f(); } else { setSeg(k); t.current = setTimeout(() => setSeg(''), 5000); } }];
}

/** El botón del artifact (`bt()`): `k` son sus clases (`f` gris, `a` amarillo, `v` verde, `w` blanco, `m` rosa, `g` grande) */
export const Bt = ({ k = '', onClick, children, ...x }) => <button type="button" className={cls('sf-b', k)} onClick={onClick} {...x}>{children}</button>;
export const Caja = ({ t, k, children, ...x }) => <section className={cls('sf-c', k)} {...x}>{t ? <h3 className="gr">{t}</h3> : null}{children}</section>;
/** Las pestañas (`tab()`): `L` es `[[clave, texto, número]]` */
export const Tab = ({ L, on, va, et }) => (
  <div className="sf-ta" role="group" aria-label={et}>{L.filter(Boolean).map(([k, t, n]) => <button key={k} type="button" aria-pressed={k === on} onClick={() => va(k)}>{t}{n ? <> <b>{n}</b></> : null}</button>)}</div>
);
/** El interruptor (`sw()`) */
export const Sw = ({ on, t, pon, ocup }) => <button type="button" className="sf-sw" role="switch" aria-checked={!!on} aria-label={t} disabled={ocup} onClick={() => pon(!on)}><i /></button>;
/** Elegir de una lista (`sel()`): `op` es `[[valor, texto]]` */
export const Sel = ({ v, op, t, pon, ocup }) => <select aria-label={t} value={v} disabled={ocup} onChange={(e) => pon(e.target.value)}>{op.map(([k, x]) => <option key={k} value={k}>{x}</option>)}</select>;
/** Una fila de ajuste (`fila()`): qué es, qué hace y su control. `est`: 'ok' «Guardado», 'pen' «Sin guardar» */
export const Fila = ({ t, d, est, children }) => <li><div><b>{t}</b><span>{est === 'pen' ? <em className="no">Sin guardar</em> : est === 'ok' ? <em>Guardado</em> : d}</span></div>{children}</li>;
/** El logo de un servidor en círculo (`lo()`); sin servidor, el de Under Legends */
export const Lo = ({ sv, z = 44 }) => (sv ? <span className="sf-lo" style={{ '--z': z + 'px' }}><Escudo sv={sv} t={z} alt={siglaDe(sv)} /></span> : <img className="sf-lo" style={{ '--z': z + 'px' }} src="/ul-192.webp" alt="Under Legends" width={z} height={z} />);
/** La cara de alguien en círculo (en el artifact es una inicial de color: aquí va su foto) */
export const Ini = ({ k, n, z = 44 }) => <span className="sf-in" style={{ '--z': z + 'px' }} aria-hidden="true"><Cara k={k} n={n} t={z} /></span>;
/** Las columnas (`colum()`): `L` = `[[etiqueta, número]]`; con `ul`, la resaltada es la última */
export function Colum({ L, ul }) {
  const m = Math.max(1, ...L.map((x) => x[1]));
  return <div className="sf-cl" style={{ '--n': L.length }}>{L.map((x, i) => <div key={x[0] + i} style={{ '--h': x[1] / m }} className={(ul ? i === L.length - 1 : x[1] === m) ? 'o' : undefined}><b>{mil(x[1])}</b><i /><span>{x[0]}</span></div>)}</div>;
}
/** Las barras acostadas (`barras()`) */
export function Barras({ L }) {
  const m = Math.max(1, ...L.map((x) => x[1]));
  return <ul className="sf-br">{L.map((x, i) => <li key={x[0] + i} className={i ? undefined : 'o'}><span>{x[0]}</span><b>{mil(x[1])}</b><i style={{ '--w': x[1] / m }} /></li>)}</ul>;
}
export const Cargando = ({ t = 'Cargando' }) => <p className="sf-carg" role="status">{t}</p>;
export const entrar = () => { if (W.urlLogin) location.href = W.urlLogin(); };
export { useLiga };

/** Los servidores, como los nombra la gente */
export const nomSv = (liga, sv) => limpio(((liga.svs || {})[sv] || {}).nombre || '') || siglaDe(sv);

/** Lo que espera respuesta, contado como lo cuenta el servidor. `ve` = el permiso */
export function cuentaCola(d, ve) {
  const dec = (d.decidir || {}), c = d.crews_logos || {}, abierto = (x) => x.estado === '' || x.estado === 'no_pude';
  const n = {
    quien: ve('decidir') ? (dec.preguntas || []).filter((p) => !((dec.respuestas || {})[p.id])).length : 0,
    reportes: ve('reportes') || ve('reportes_cerrar') ? (d.reportes || []).filter(abierto).length : 0,
    imagenes: ve('fondos') ? (d.fondos || []).length + (d.fotos_carta || []).length + (c.pend || []).length + (d.crews_cartas || []).length : 0,
    videos: ve('videos') ? (d.videos || []).length : 0,
    pedidos: ve('reportes_cerrar') ? (d.pedidos || []).filter((x) => x.estado === '').length : 0,
    frenados: ve('reportes') ? ((d.frenado || {}).xs || []).length : 0,
    singrabar: ve('reportes') ? ((d.sin_grabar || {}).xs || []).length : 0,
  };
  n.total = Object.values(n).reduce((a, b) => a + b, 0);
  return n;
}
