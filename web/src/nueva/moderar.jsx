// ✏️ EL LÁPIZ DE QUIEN CUIDA LA PÁGINA (Dlx, 28/12/2026: «cuando alguien tenga los permisos de moderador o de asistente… que le
// aparezca como un lápiz, un circulito»). Un círculo rosado que flota en las páginas donde flota lo demás, sólo para quien tiene algo para hacer en Mods:
// Owner, Admin, Moderador, Asistente, y el dueño de un servidor en la página del suyo.
// - Quién lo ve y qué puede hacer en cada página sale de lo mismo que hoy (`useQuienMod()`, `herramientasDe()`): acá no hay
//   ningún permiso escrito. ⚠️ Y lo que se ve no da permisos: el Worker decide en cada pedido.
// - Corregir (los lápices de cada batalla, el muro, los perfiles) todavía vive en la página de hoy: se abre en otra pestaña, en el mismo
//   lugar y con los lápices prendidos (`?nueva=0&mods=lapices`, lo lee web/montar.py). Ésta queda donde estaba.
// - Se esconde desde Mods → Corregir (`lg:mods-boton`), como el de hoy.
import { useEffect, useState } from 'react';
import { ponerMod, prendidosMods, rolMods, tieneMods, useHistorialMods, useModsEstado, useQuienMod } from '../mods.js';
import { herramientasDe, useBotonMods, useDeLiga } from '../mods_herramientas.jsx';
import { pedirRoles } from '../panelsocio.js';
import { useRoles } from '../roles.js';
import { usarCss } from '../css.js';
import { Ventana } from './ventana.jsx';
import CSS from './moderar.css?inline';

const W = window;
const Lapiz = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 21l1.3-5.6L14.2 5.5l4.3 4.3L8.6 19.7zM15.6 4.1l1.5-1.5a1.7 1.7 0 0 1 2.4 0l1.9 1.9a1.7 1.7 0 0 1 0 2.4l-1.5 1.5z" /></svg>
);

// 👁 con «Ver como: sin cuenta» la página dibuja como si nadie hubiera entrado (`quienMira()`): el lápiz lee la cuenta de verdad, o no
// habría cómo volver
const cuentaReal = () => { try { return JSON.parse(localStorage.getItem('lg:dc') || 'null'); } catch (e) { return null; } };

/** La página de ahora con el nombre que tiene en la de hoy (es el que conoce `herramientasDe()`) */
function comoHoy(ruta) {
  const p = ruta.pagina, a = ruta.partes[0];
  if (p === 'comunidad') return ['publicaciones'];
  if (p === 'cuenta' && a === 'inventario') return ['inventario'];
  return [p, ...ruta.partes];
}

/** Abre lo mismo en la página de hoy, en otra pestaña y con `que` prendido */
function abrirHoy(partes, que) {
  W.open('/freestyle-rap/' + partes.map(encodeURIComponent).join('/') + '?nueva=0&mods=' + que, '_blank', 'noopener');
}

const VISTAS = [['', 'Tú'], ['usuario', 'Un usuario'], ['sincuenta', 'Sin cuenta']];

/** ¿Tiene algo que ver con ESTE servidor? `useQuienMod()` sólo sabe si es de alguno: el representante de uno no ve el lápiz en los demás */
function useDeEste(dc, sv) {
  const [r, setR] = useState({});
  useEffect(() => {
    if (!dc || !sv) return undefined;
    let vivo = true;
    pedirRoles().then((x) => { if (vivo) setR((x && x.roles) || {}); });
    return () => { vivo = false; };
  }, [dc && dc.id, sv]); // eslint-disable-line react-hooks/exhaustive-deps
  return !!sv && !!r[sv];
}

export default function Moderar({ ruta, ir, dentro }) {
  usarCss('n-moderar', CSS);
  const [ab, setAb] = useState(false);
  const [dc, setDc] = useState(cuentaReal);
  useEffect(() => { const f = () => setDc(cuentaReal()); W.addEventListener('lg:cuenta', f); return () => W.removeEventListener('lg:cuenta', f); }, []);
  const partes = comoHoy(ruta), donde = partes.join('/');
  const sv = partes[0] === 'sv' ? partes[1] : '', Q0 = useQuienMod(dc, (dc && dc.clave) || '', sv), deEste = useDeEste(dc, sv);
  const Q = Q0.socio && !deEste ? Object.assign({}, Q0, { socio: false }) : Q0;
  const deLiga = useDeLiga(dc);
  // el asistente entra al Dashboard y a Mods, pero corregir es de Moderador para arriba (`LIGA_STAFF` y `PERMISOS`, en el Worker)
  const suyos = ((useRoles() || {})[(dc && dc.clave) || ''] || []).map((x) => x[0]);
  const asis = !Q.admin && suyos.includes('asistente') && !suyos.includes('moderador');
  const M = useModsEstado(), H = useHistorialMods(), visible = useBotonMods();
  useEffect(() => { setAb(false); }, [donde]);
  if (!dc || !tieneMods(Q) || !visible) return null;

  const xs = herramientasDe(partes, Q, deLiga), on = prendidosMods(M), ult = H.find((x) => !x.deshecha), vista = M.vista || '';
  const cierra = () => setAb(false);
  // «Tener todo» ya funciona en el Inventario nuevo; lo demás que se prueba y lo que se corrige, en la de hoy
  const aca = (x) => !!x.mod && x.mod[0] === 'prueba' && partes[0] === 'inventario';
  const usar = (x) => {
    if (aca(x)) { ponerMod('prueba', !M.prueba); return; }
    cierra();
    if (x.ir) ir(x.ir.replace(/^#\/?/, '')); else abrirHoy(partes, x.mod ? x.mod[0] : 'lapices');
  };
  const va = (r) => { cierra(); ir(r); };
  const casas = [
    Q.mod ? ['dashboard', 'Dashboard', 'Lo que espera respuesta'] : null,
    ['mods', 'Mods', asis ? 'Lo que puedes hacer con tu rol' : 'Todo lo que se puede corregir'],
    ult ? ['mods/registro', 'Lo último que hiciste', ult.que] : null,
  ].filter(Boolean);
  const fila = (k, t, d, fn, marca) => (
    <li key={k}><button type="button" onClick={fn} aria-pressed={marca}><b className="gr">{t}</b><span>{d}</span>{marca === undefined ? null : <i aria-hidden="true">{marca ? 'Prendido' : 'Apagado'}</i>}</button></li>
  );
  return (
    <div className={'mdz' + (dentro ? ' dentro' : '')}>
      <button type="button" className={'mdz-b' + (on ? ' on' : '')} aria-haspopup="dialog" aria-expanded={ab} title="Moderar"
        aria-label={'Moderar esta página' + (xs.length ? ', ' + xs.length + (xs.length === 1 ? ' cosa' : ' cosas') : '') + (on ? '. Hay algo prendido' : '')} onClick={() => setAb(true)}>
        <Lapiz />{xs.length ? <i aria-hidden="true">{xs.length}</i> : null}
      </button>
      <Ventana abierta={ab} alCerrar={cierra} k="m" className="mdz-v" titulo="Moderar" v={<span className="mdz-d"><Lapiz /><b>{asis ? 'Asistente' : rolMods(Q)}</b></span>}
        p={on ? <button type="button" className="bt n k2" onClick={() => ponerMod(null)}>Apagar todo</button> : null}>
        <h3>En esta página</h3>
        {xs.length ? <ul className="mdz-l">{xs.map((x) => fila(x.t, x.t, x.d, () => usar(x), aca(x) ? !!M.prueba : undefined))}</ul>
          : <p>{asis ? 'Aquí corrige un moderador. Lo tuyo está en el Dashboard y en Mods.' : 'Aquí no hay nada para corregir. En las llaves, las ligas, los perfiles y Publicaciones sí.'}</p>}
        {Q.admin ? (
          <><h3>Ver la página como</h3>
            <div className="mdz-t" role="group" aria-label="Ver la página como">{VISTAS.map(([v, t]) => <button key={v} type="button" aria-pressed={vista === v} onClick={() => ponerMod('vista', v)}>{t}</button>)}</div></>
        ) : null}
        <h3>Todo lo demás</h3>
        <ul className="mdz-l">{casas.map(([r, t, d]) => fila(r, t, d, () => va(r)))}</ul>
      </Ventana>
    </div>
  );
}
