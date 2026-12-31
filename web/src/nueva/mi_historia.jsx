// 📷 «TU HISTORIA» (28/12/2026, bot/mi_historia.js): la ventana para subirla (`#zhn` de la maqueta), la lista de las últimas 24 horas
// (`/api/historias-hoy`, la misma para todos) y cómo se ve la de alguien en el Lobby de quien lo sigue.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { usarCss } from '../css.js';
import css from './mi_historia.css?inline';
import hv from './hv.css?inline';
import { limpio } from '../liga.js';
import { escenaDe } from '../fondos.js';
import { achicar } from '../imagen.js';
import { Boton, Cara, Tarjeta } from './piezas.jsx';

let H = null, T = 0, P = null;
const EV = 'lg:mi-historia';
const pedir = () => { P = P || fetch('/api/historias-hoy').then((r) => (r.ok ? r.json() : null)).then((j) => { if (j && Array.isArray(j.h)) { H = juntar(j.h); T = Date.now(); window.dispatchEvent(new Event(EV)); } }).catch(() => {}).finally(() => { P = null; }); };
// lo recién subido o borrado manda aunque la lista del borde todavía sea la de hace un minuto
const nuevas = new Map(), fuera = new Set();
const juntar = (L) => [...nuevas.values()].filter((x) => !L.some((y) => y.id === x.id)).concat(L).filter((x) => !fuera.has(x.id) && Date.now() - x.t < 86400000);
export function useHistorias() {
  const [h, setH] = useState(H || []);
  useEffect(() => { const f = () => setH(H || []); window.addEventListener(EV, f); if (!H || Date.now() - T > 60000) pedir(); else f(); return () => window.removeEventListener(EV, f); }, []);
  return h;
}
const mandar = (c) => fetch('/api/avisos/mi-historia', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(c) }).then((r) => r.json()).catch(() => ({ error: 'red' }));
const DICE = { filtro: 'Esa foto no se puede poner. Prueba con otra.', duda: 'No pudimos comprobar esa foto. Prueba con otra.', imagen: 'Eso no es una imagen que podamos usar.', grande: 'La foto pesa demasiado.',
  enlace: 'Sin enlaces ni menciones, por favor.', texto: 'Escribe qué dice.', muchas: 'Ya tienes cinco. Borra una para subir otra.', tope: 'Por hoy ya subiste bastantes. Mañana puedes seguir.', perfil: 'Primero verifícate para tener tu perfil.', no_esta: 'Esa ya no está.' };
export async function borrarHistoria(id) {
  const j = await mandar({ borra: id });
  if (j.ok || j.error === 'no_esta') { fuera.add(id); nuevas.delete(id); H = juntar(H || []); window.dispatchEvent(new Event(EV)); return ''; }
  return DICE[j.error] || 'No se pudo borrar. Prueba de nuevo.';
}
export const haceH = (t) => { const m = Math.max(0, Math.round((Date.now() - t) / 60000)); return (m < 2 ? 'Hace un momento' : m < 60 ? 'Hace ' + m + ' minutos' : 'Hace ' + Math.round(m / 60) + (m < 90 ? ' hora' : ' horas')) + '. Se va en 24 horas.'; };
/** El fondo de una: su foto, la escena de ese servidor o la de siempre */
export const fondoH = (liga, h) => h.u || escenaDe(h.sv) || (liga.d && liga.d.r2 ? liga.d.r2 + '/web/escena.webp' : '');

const b64 = (b) => new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = mal; r.readAsDataURL(b); });

/** `O`: lo tuyo que se puede contar, `[{q, et, sv, r, x}]`. `arte(q, r)`: el dibujo de cada una */
export function NuevaHistoria({ liga, O, arte, alCerrar, alSubir }) {
  usarCss('n-mi-historia', css);
  const ref = useRef(null);
  const [i, setI] = useState(0), [foto, setFoto] = useState(null), [x, setX] = useState(O[0] ? O[0].x : ''), [msg, setMsg] = useState(''), [va, setVa] = useState(false);
  useEffect(() => { const d = ref.current; try { if (!d.open) d.showModal(); } catch (e) { d.setAttribute('open', ''); } const a = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden'; return () => { document.documentElement.style.overflow = a; }; }, []);
  useEffect(() => () => { if (foto) URL.revokeObjectURL(foto.u); }, [foto]);
  const cerrar = () => { try { ref.current.close(); } catch (e) { alCerrar(); } };
  const s = O[i] || null;
  const elige = async (e) => {
    const a = e.target.files && e.target.files[0]; e.target.value = '';
    if (!a) return;
    setMsg('');
    try {
      const m = await createImageBitmap(a), w = Math.min(1080, m.width, Math.round((1920 * m.width) / m.height));
      const b = await achicar(a, w, Math.max(1, Math.round((w * m.height) / m.width)), 380 * 1024);
      setFoto({ b, u: URL.createObjectURL(b) }); setI(-1); setX('');
    } catch (er) { setMsg('No pude usar esa imagen. Prueba con una JPG o PNG.'); }
  };
  const subir = async () => {
    setVa(true); setMsg('');
    const j = await mandar(foto && i < 0 ? { q: 'foto', x, img: await b64(foto.b) } : { q: s.q, sv: s.sv, r: s.r, x });
    setVa(false);
    if (!j.ok) { setMsg(DICE[j.error] || 'No se pudo subir. Prueba de nuevo.'); return; }
    nuevas.set(j.mia.id, j.mia); H = juntar(H || []); window.dispatchEvent(new Event(EV));
    cerrar(); alSubir();
  };
  // sale de la fila de historias del Lobby: ahí adentro sus botones medían 78 px, como los círculos, y «Subir» quedaba con la flecha abajo
  const ventana = (
    <dialog className="hnv" ref={ref} aria-label="Tu historia" onClose={alCerrar} onClick={(e) => { if (e.target === ref.current) cerrar(); }}>
      <div className="hnv-v">
        <img className={'pf-zv1' + (foto && i < 0 ? ' pf-fo' : '')} src={foto && i < 0 ? foto.u : fondoH(liga, s || {})} alt="" />
        <div className="pf-zv4">{s ? arte(s.q, s.r) : null}</div><h3>{x}</h3>
      </div>
      <div className="hnv-f">
        <h2 className="gr pf-gr">Tu historia</h2>
        <p>Dura 24 horas. Sale aquí y arriba en el Inicio de quien te sigue.</p>
        <label className="pf-bt hnv-s bt">Poner una foto<input className="hnv-o" type="file" accept="image/png,image/jpeg,image/webp" onChange={elige} /></label>
        {O.length ? <><h3>O algo tuyo</h3>
          <div className="hnv-6">{O.map((o, n) => <button key={o.q} type="button" aria-pressed={n === i} onClick={() => { setI(n); setX(o.x); setMsg(''); }}><span style={{ backgroundImage: 'url(' + fondoH(liga, o) + ')' }}>{arte(o.q, o.r)}</span><b>{o.et}</b></button>)}</div></> : null}
        <label htmlFor="hnv-x"><h3>Qué dice</h3></label>
        <input id="hnv-x" className="hnv-i" maxLength={60} value={x} autoComplete="off" placeholder={i < 0 ? 'Escribe algo, si quieres' : ''} onChange={(e) => setX(e.target.value)} />
        {msg ? <p role="status">{msg}</p> : null}
        <div className="hnv-8"><Boton cargando={va} disabled={va || (!s && !foto)} onClick={subir}>Subir</Boton><button type="button" className="lk" onClick={cerrar}>Ahora no</button></div>
      </div>
    </dialog>
  );
  const host = document.getElementById('inicio-nuevo'), nv = host && host.shadowRoot && host.shadowRoot.querySelector('.nv');
  return nv ? createPortal(ventana, nv) : ventana;
}

/** La de alguien que sigues, en el Lobby: las suyas una por una y al perfil */
export function VerHistoria({ liga, k, L, ir, cerrar, otra, borrar }) {
  usarCss('n-hv', hv);
  usarCss('n-mi-historia', css);
  const ref = useRef(null), [i, setI] = useState(0), [msg, setMsg] = useState(''), h = L[Math.min(i, L.length - 1)] || {}, n = limpio(liga.nombreDe(k));
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); }, []);
  return (
    <dialog className="hpg" ref={ref} aria-label={'Historia de ' + n} onClose={cerrar} onClick={(e) => { if (e.target === ref.current) ref.current.close(); }}>
      <div className="hv"><img className={'hvf' + (h.u ? ' hnv-fo' : '')} src={fondoH(liga, h)} alt="" /><p className="hvn"><Cara k={k} n={n} t={38} /><b>{n}{L.length > 1 ? ', ' + (i + 1) + ' de ' + L.length : ''}</b></p>
        <p className="gr hvt">{h.x}</p>{h.u ? null : liga.cartaDe(k) ? <Tarjeta k={k} carta={liga.cartaDe(k)} chica /> : <Cara k={k} n={n} t={168} />}
        <button type="button" className="hpx" aria-label="Cerrar" onClick={() => ref.current.close()}>✕</button></div>
      {i < L.length - 1 ? <Boton onClick={() => setI(i + 1)}>Siguiente</Boton> : otra ? <Boton onClick={() => { ref.current.close(); otra(); }}>Subir otra</Boton>
        : <Boton onClick={() => { ref.current.close(); ir('r/' + encodeURIComponent(k)); }}>Ver su perfil</Boton>}
      {borrar && h.id ? <button type="button" className="lk hnv-bo" onClick={async () => { const e = await borrar(h.id); if (e) setMsg(e); else if (L.length < 2) ref.current.close(); else setI(0); }}>Borrar esta</button> : null}
      {msg ? <p role="status">{msg}</p> : null}
    </dialog>
  );
}
