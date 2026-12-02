// 🛍️ LO DE LA TIENDA, EN EL INVENTARIO (02/12/2026). Un jugador compró un estilo de nombre en Discord, tocó «Mi
// inventario» y no lo encontró: el Inventario sólo mostraba los efectos de carta, y los aros, las decos, los estilos de
// nombre, los fondos y lo del perfil no salían en ningún lado fuera de la Tienda. Acá va TODO lo que compraste,
// agrupado por tipo, cada pieza con la MISMA vista grande que su ficha de la Tienda (`vistaGrande`, tienda_vista.js) y
// con ponérsela o quitársela: la misma acción `poner` de la Tienda (`tienda-accion`, bot/tienda.js; `pieza: null` la
// saca). Cada grupo dice dónde se ve, porque casi todo es de la página: un estilo de nombre NO cambia tu apodo de
// Discord ni tu /card (eso fue lo que confundió). «Sin dato no hay pieza»: un grupo sin piezas no se dibuja.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import CSS_PAGINA from './css/inv_tienda.css?inline';
import { usarCss } from './css.js';
import { refrescarPases } from './pase.js';
import { CARTA_FX_N, cartaDeFx, ranuraDe } from './puesto.js';
import { RZ } from './tienda_rz.js';
import { FOTO_MUERTA, armarX, arteFondo, avatar, nombre, pedirArteTienda, useZoomVista, vista, vistaGrande } from './tienda_vista.js';

usarCss('inv-tienda', CSS_PAGINA);

const FONDOS = ['fp', 'fv', 'fe', 'fd', 'ff', 'fr'];
const LUGAR = { fp: 'Portada del perfil', fv: 'VS del Inicio', fe: 'Escenario de tu carta', fd: 'VS en vivo de Discord', ff: 'Tu ficha', fr: 'Tu fila del ranking' };
// los grupos, en el orden de la Tienda; `donde` es dónde se ve (y dónde NO), dicho una vez por grupo
const GRUPOS = [
  ['aro', 'Aros', 'Se ven en tu foto en la página: el ranking, tu perfil, tu ficha y los comentarios. No cambian tu foto de Discord ni tu /card.'],
  ['deco', 'Decoraciones', 'Van encima de tu foto en la página. No cambian tu foto de Discord ni tu /card.'],
  ['nom', 'Estilos de nombre', 'Se ven en tu nombre en la página: el ranking, tu perfil, tu ficha y los comentarios. No cambian tu apodo de Discord ni tu /card.'],
  ['carta', 'Efectos de carta', 'Cada efecto va en su carta: en la página al instante y en /card unos minutos después.'],
  ['perfil', 'Tu perfil', 'Se ven en tu perfil de la página.'],
  ['fondo', 'Fondos', 'Cada fondo va en su lugar de la página; el del VS en vivo de Discord, también en Discord.'],
  ['serv', 'Cambio de AKA', 'Tu nombre en toda la Liga.'],
];
const grupoDe = (p) => (FONDOS.includes(p.c) ? 'fondo' : p.c);
const sePone = (p) => !!p && p.c !== 'serv';
/** Dónde va esta pieza, en corto (la etiqueta de su cuadro) */
const lugarDe = (p) => (FONDOS.includes(p.c) ? LUGAR[p.c] : p.c === 'carta' ? 'Para tu ' + CARTA_FX_N[cartaDeFx(p)] : '');
const ERR = { no_la_tienes: 'Todavía no la tienes.', ranura: 'Esa pieza no va ahí.', modo: 'En esta vista de Mods no se guarda nada.', red: 'No hay conexión: prueba de nuevo.' };

export default function InvTienda({ liga, dc, k }) {
  const [S, setS] = useState(undefined);
  const [A, setA] = useState(null);
  const [abierta, setAbierta] = useState(null);
  const [ocup, setOcup] = useState('');
  const [msg, setMsg] = useState('');
  const [vuelta, setVuelta] = useState(0);
  const raiz = useRef(null);
  useEffect(() => {
    if (!dc || typeof window.conCuenta !== 'function') { setS(null); return undefined; }
    let vivo = true;
    Promise.resolve(window.conCuenta('/api/avisos/tienda', {})).then((j) => {
      if (!vivo) return;
      if (!j || !j.ok || !j.cat || !j.yo) { setS(null); return; }
      setS(j);
      if (j.arte_v) pedirArteTienda(j.arte_v).then((a) => { if (vivo && a) setA(a); });
    }).catch(() => { if (vivo) setS(null); });
    return () => { vivo = false; };
  }, [dc && dc.id, vuelta]); // eslint-disable-line react-hooks/exhaustive-deps
  // la vista grande se agranda al ancho de su escenario (como en la Tienda), y una cara que no carga pasa a la inicial
  useZoomVista(raiz);
  useLayoutEffect(() => {
    const el = raiz.current;
    if (!el) return undefined;
    const cambia = (t) => {
      if (!t || t.tagName !== 'IMG' || !t.dataset || !t.dataset.ini || (t.getAttribute('src') || '').startsWith('data:')) return;
      FOTO_MUERTA.add(t.getAttribute('src'));
      t.setAttribute('src', t.dataset.ini);
    };
    const f = (e) => cambia(e.target);
    el.addEventListener('error', f, true);
    el.querySelectorAll('img[data-ini]').forEach((i) => { if (i.complete && !i.naturalWidth) cambia(i); });
    return () => el.removeEventListener('error', f, true);
  });
  useEffect(() => {
    if (!abierta) return undefined;
    const f = (e) => { if (e.key === 'Escape') setAbierta(null); };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [abierta]);
  const poner = useCallback(async (id, si) => {
    const p = S && S.cat.piezas[id];
    if (!p || ocup) return;
    setOcup(id); setMsg('');
    let j = null;
    try { j = await window.conCuenta('/api/avisos/tienda-accion', { accion: 'poner', ranura: ranuraDe(p), pieza: si ? id : null }); } catch (e) { j = { error: 'red' }; }
    setOcup('');
    if (!j || !j.ok) { setMsg(ERR[j && j.error] || 'No se pudo: prueba de nuevo.'); return; }
    setMsg(si ? 'Listo: te pusiste ' + p.n + '.' : 'Listo: te sacaste ' + p.n + '.');
    // lo que te pusiste se ve en toda la página (`/pases`), y lo tuyo se vuelve a pedir
    refrescarPases();
    setVuelta((n) => n + 1);
  }, [S, ocup]);

  if (!dc) return <section className="ves-panel"><p className="ves-nota">Entra con Discord para ver lo que compraste en la Tienda.</p></section>;
  if (S === undefined || (S && S.arte_v && !A)) return <section className="ves-panel"><p className="ves-nota">Cargando lo tuyo de la Tienda…</p></section>;
  if (!S) return <section className="ves-panel"><p className="ves-nota">No pude ver lo tuyo de la Tienda.</p><a className="ves-btn" href="#/tienda">Ir a la Tienda</a></section>;

  const cat = S.cat, yo = S.yo, puesto = yo.puesto || {};
  // lo tuyo: lo comprado, regalado o ganado (`yo.inv`) y las versiones que vienen gratis con una pieza tuya (`inc`)
  const mias = new Set((yo.inv || []).map((x) => x.p));
  const ids = Object.keys(cat.piezas).filter((id) => {
    const p = cat.piezas[id];
    return mias.has(id) || ((p.t || []).includes('inc') && p.g && mias.has(p.g));
  });
  const X = A ? armarX(liga, dc, k, A.p, cat.piezas) : null;
  const esPuesta = (id) => puesto[ranuraDe(cat.piezas[id])] === id;
  const grupos = GRUPOS.map(([g, n, donde]) => [g, n, donde, ids.filter((id) => grupoDe(cat.piezas[id]) === g)]).filter((x) => x[3].length);
  // el cuadro: el aro y la deco en tu cara, el estilo con tu nombre, un fondo con su arte, y lo demás con su vista de la Tienda
  const arte = (id) => {
    const c = cat.piezas[id].c;
    return c === 'aro' ? avatar(X, id, null) : c === 'deco' ? avatar(X, null, id) : c === 'nom' ? nombre(X, id) : FONDOS.includes(c) ? arteFondo(X, id) : vista(X, id);
  };
  const boton = (id, cls) => {
    const p = cat.piezas[id];
    if (!sePone(p)) return null;
    const on = esPuesta(id);
    return (
      <button type="button" className={'ves-btn' + (on ? '' : ' blanco') + (cls ? ' ' + cls : '')} disabled={!!ocup} onClick={() => poner(id, !on)}>
        {ocup === id ? 'Guardando…' : on ? 'Quitármela' : 'Ponérmela'}</button>
    );
  };
  const P = abierta && cat.piezas[abierta];
  const grupoAb = P ? GRUPOS.find((x) => x[0] === grupoDe(P)) : null;
  return (
    <div className="ivt" ref={raiz}>
      <section className="ves-panel ivt-cab">
        <p className="ves-p">{ids.length
          ? 'Todo lo que compraste, te regalaron o ganaste en la Tienda, ' + (ids.length === 1 ? 'una pieza' : ids.length + ' piezas') + '. Tócala para verla en grande; ponértela o sacártela se guarda al instante.'
          : 'Todavía no tienes nada de la Tienda. Lo que compres aparece acá, para ponértelo y sacártelo.'}</p>
        <a className="ves-btn" href="#/tienda">Ir a la Tienda</a>
      </section>
      {msg ? <p className="ves-msg" role="status">{msg}</p> : null}
      {grupos.map(([g, n, donde, xs]) => (
        <section key={g} className="ves-panel ivt-g" aria-labelledby={'ivt-' + g}>
          <div className="ivt-gt"><h3 id={'ivt-' + g}>{n}</h3><span className="ivt-gn">{xs.length}</span></div>
          <p className="ves-nota ivt-donde">{donde}</p>
          <div className="ivt-grid">
            {xs.map((id) => {
              const p = cat.piezas[id], on = esPuesta(id);
              return (
                <article key={id} className={'ivt-q' + (on ? ' on' : '')} style={{ '--r': (RZ[p.r] || RZ[0])[1] }}>
                  <button type="button" className="ivt-v" onClick={() => setAbierta(id)} aria-label={'Ver ' + p.n + ' en grande'}
                    dangerouslySetInnerHTML={{ __html: arte(id) }} />
                  {on ? <span className="ivt-et">Puesta</span> : null}
                  <div className="ivt-i">
                    <b>{p.n}</b>
                    <small>{[lugarDe(p), (RZ[p.r] || RZ[0])[0], (p.t || []).includes('inc') ? 'Versión incluida' : ''].filter(Boolean).join(' · ')}</small>
                    <span className="ivt-b">
                      {boton(id)}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ))}
      {P ? (
        <div className="ivt-capa">
          <div className="ivt-velo" onClick={() => setAbierta(null)} aria-hidden="true" />
          <div className="ivt-hoja" role="dialog" aria-label={P.n}>
            <div className="ivt-hc" style={{ '--r': (RZ[P.r] || RZ[0])[1] }}>
              <div><b>{P.n}</b><small>{[grupoAb ? grupoAb[1] : '', lugarDe(P), (RZ[P.r] || RZ[0])[0]].filter(Boolean).join(' · ')}</small></div>
              <button type="button" className="ivt-x" aria-label="Cerrar" onClick={() => setAbierta(null)}>×</button>
            </div>
            <div className="tz-vg-stage" dangerouslySetInnerHTML={{ __html: vistaGrande(X, S, abierta) }} />
            <div className="ivt-hi">
              {P.d ? <p className="ves-p">{P.d}</p> : null}
              {grupoAb ? <p className="ves-nota">{grupoAb[2]}</p> : null}
              {P.c === 'serv' ? <p className="ves-nota">No se pone: se usa en la Tienda.</p> : null}
              <span className="ivt-b">{boton(abierta)}{esPuesta(abierta) ? <span className="ivt-ok">✓ Puesta</span> : null}</span>
              {msg ? <p className="ves-msg" role="status">{msg}</p> : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
