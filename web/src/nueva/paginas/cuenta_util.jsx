// Lo que comparten las partes de Tu cuenta en la página nueva: tu sesión leída de la cañería, tus Puntos, lo tuyo del
// Inventario en números y el envoltorio de las piezas de hoy.
//
// ⚠️ NADA DE LA SESIÓN CAMBIA ACÁ. Entrar es `urlLogin()` y salir es `cuentaSalir()`, las dos de bot/paginas/cuenta.js;
// esto sólo las llama, como hace `accion` en web/src/piezas.jsx.
// Copiado de hoy porque no está exportado (si cambia allá, cambia acá): `useCuentaEst()` y `guardarAjustes()` de
// web/src/cuenta.jsx, `useSaldo()` de web/src/lobby.jsx y la cuenta de `useMios()` de web/src/panel.jsx.
import { useEffect, useState } from 'react';
import { usarCss } from '../../css.js';
import { pasePost } from '../../pase.js';

export const W = typeof window !== 'undefined' ? window : {};
export const leer = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };

/** Entrar con tu cuenta: se va a confirmar quién eres y vuelve. `modo`: `'f'` para la foto, como hoy */
export function entrar(modo) { if (W.urlLogin) location.href = W.urlLogin(modo); }
/** Salir de tu cuenta en este dispositivo (`cuentaSalir()` de la cañería) */
export function salir() { setTimeout(() => { if (W.cuentaSalir) W.cuentaSalir(); }, 0); }

/** Lo tuyo que guarda la cañería (la foto, las redes, tu servidor), leído de nuevo cada vez que cambia */
export function useCuentaEst() {
  const [, setN] = useState(0);
  useEffect(() => {
    const f = () => setN((n) => n + 1);
    W.addEventListener('lg:cuentaest', f);
    W.addEventListener('lg:cuenta', f);
    return () => { W.removeEventListener('lg:cuentaest', f); W.removeEventListener('lg:cuenta', f); };
  }, []);
  return { MIFOTO: W.MIFOTO || null, MIFOTO_EST: W.MIFOTO_EST || {}, MISV: W.MISV || null, ENTRAR_ERR: W.ENTRAR_ERR || '' };
}

/** Tus Puntos de Tienda (`window.BILL`, que pide la cañería), o `null` si todavía no se saben */
export function useSaldo(dc) {
  const [, setN] = useState(0);
  useEffect(() => {
    const f = () => setN((n) => n + 1);
    W.addEventListener('lg:precios', f);
    if (dc && !W.BILL && typeof W.pedirBilletera === 'function') { try { W.pedirBilletera(); } catch (e) { /* sin saldo */ } }
    return () => W.removeEventListener('lg:precios', f);
  }, [dc]);
  return W.BILL && W.BILL.ok ? W.BILL.saldo : null;
}

// lo que llevas puesto y lo que ganaste: un pedido por visita, compartido por las partes
const MIO = { d: undefined, va: null, id: '' };
/**
 * Lo tuyo del Inventario: `{ tags, marcos }` tal como los contesta el servidor (`tags-mios` y `marcos`), `undefined`
 * mientras llega y `null` si no se pudo. Sin cuenta no se pide nada
 */
export function useMio(dc) {
  const id = dc && dc.id ? String(dc.id) : '';
  const [, setN] = useState(0);
  useEffect(() => {
    if (!id) return undefined;
    let vivo = true;
    if (MIO.id !== id) { MIO.id = id; MIO.d = undefined; MIO.va = null; }
    if (MIO.d === undefined && !MIO.va) {
      MIO.va = Promise.all([pasePost('tags-mios', {}), pasePost('marcos', {})]).then(([t, m]) => {
        if (MIO.id !== id) return;
        MIO.d = t && t._ok ? { tags: t, marcos: m && m._ok ? m : null } : null;
        MIO.va = null;
      });
    }
    if (MIO.va) MIO.va.then(() => { if (vivo) setN((n) => n + 1); });
    return () => { vivo = false; };
  }, [id]);
  return id && MIO.id === id ? MIO.d : undefined;
}
/** Cuántos TAGs ganaste: un número, `'Todos'` para el dueño, o `null` */
export function tagsGanados(mio) {
  const t = mio && mio.tags;
  if (!t) return null;
  if (t.dueno) return 'Todos';
  return Object.values(t.ganados || {}).reduce((s, xs) => s + Object.keys(xs || {}).length, 0);
}

/** Guarda un ajuste de este dispositivo donde lo guarda la cañería (`AJ`, en `lg:ajustes`) y avisa. `undefined` lo borra */
export function guardarAjustes(cambio) {
  const aj = W.AJ && typeof W.AJ === 'object' ? W.AJ : (W.AJ = leer('lg:ajustes', {}) || {});
  Object.keys(cambio).forEach((k) => { if (cambio[k] === undefined) delete aj[k]; else aj[k] = cambio[k]; });
  try { if (W.guardarLS) W.guardarLS('lg:ajustes', aj); else localStorage.setItem('lg:ajustes', JSON.stringify(aj)); } catch (e) { /* sin guardar */ }
  try { if (W.aplicarCalma) W.aplicarCalma(); } catch (e) { /* nada */ }
  try { if (W.repintarHoras) W.repintarHoras(); } catch (e) { /* nada */ }
  W.dispatchEvent(new Event('lg:ajustes'));
}
export const ajustes = () => W.AJ || leer('lg:ajustes', {}) || {};

/**
 * Donde se dibuja una pieza de hoy (`Parte`, `Verificar`, `Inventario`): pone el puente de CSS que le pasan y las
 * variables que esas piezas esperan. Los links `#/…` de adentro los ataja la página, como en todas partes
 */
export function Hoy({ className, css, children }) {
  // `css` es `[id, texto]`: Ajustes trae cuenta_hoy.css y el Inventario el suyo, más corto. Cada uno baja con su parte
  if (css) usarCss(css[0], css[1]);
  return <div className={'ct-hoy' + (className ? ' ' + className : '')}>{children}</div>;
}

/** Sin tildes y en minúsculas, para buscar */
export const llano = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// ── el tag propio (`/api/tag-propio`, con tu sesión). Apagado contesta `on: 0`: entonces no se dibuja nada ──
const TAGP = { id: '', d: undefined, va: null };
/** Pide o cambia tu tag. Sin `cuerpo` lee (GET); con `cuerpo` (`{ accion, … }`) manda el cambio. Contesta lo del servidor, o `{ error: 'red' }` */
export function tagPropio(cuerpo) {
  const op = cuerpo
    ? { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(cuerpo) }
    : { headers: { accept: 'application/json' } };
  return fetch('/api/tag-propio', op)
    .then((r) => r.json().catch(() => null).then((j) => j || { error: r.status === 401 ? 'entrar' : 'red' }))
    .catch(() => ({ error: 'red' }))
    .then((j) => { if (j && j.ok) TAGP.d = j; return j; });
}
/** Tu tag, una vez por visita: `undefined` mientras llega, `null` si no se pudo o no entraste */
export function useTagPropio(dc) {
  const id = dc && dc.id ? String(dc.id) : '';
  const [, setN] = useState(0);
  useEffect(() => {
    if (!id) return undefined;
    let vivo = true;
    if (TAGP.id !== id) { TAGP.id = id; TAGP.d = undefined; TAGP.va = null; }
    if (TAGP.d === undefined && !TAGP.va) TAGP.va = tagPropio().then((j) => { if (!(j && j.ok)) TAGP.d = null; TAGP.va = null; });
    if (TAGP.va) TAGP.va.then(() => { if (vivo) setN((n) => n + 1); });
    return () => { vivo = false; };
  }, [id]);
  return [id && TAGP.id === id ? TAGP.d : undefined, () => setN((n) => n + 1)];
}
