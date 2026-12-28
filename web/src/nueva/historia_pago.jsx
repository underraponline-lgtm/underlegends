// ⭐ QUIEN SALE EN LAS HISTORIAS (28/12/2026, bot/extras.js): su círculo va de primero en el Lobby de todos durante 24 horas. Al
// tocarlo se ve a pantalla entera lo que eligió: su tarjeta, su tema o que busca rival.
import { useEffect, useRef, useState } from 'react';
import { usarCss } from '../css.js';
import css from './hv.css?inline';
import { limpio } from '../liga.js';
import { Boton, Cara, Tarjeta } from './piezas.jsx';

let H = null, T = 0;
export function usePagadas() {
  const [h, setH] = useState(H || []);
  useEffect(() => {
    if (H && Date.now() - T < 60000) return undefined;
    let vivo = true;
    fetch('/api/extras/historias').then((r) => (r.ok ? r.json() : null)).then(async (j) => {
      // el nombre y la cara de quien no está entre los 200 de la tabla vienen con los perfiles
      if (j && j.h && j.h.length && window.perfiles) { try { await window.perfiles(); } catch (e) { /* con lo que haya */ } }
      if (j && Array.isArray(j.h)) { H = j.h; T = Date.now(); if (vivo) setH(H); } }).catch(() => {});
    return () => { vivo = false; };
  }, []);
  return h;
}
const Q = { carta: ['Mira mi tarjeta', 'Ver su perfil'], tema: ['Escucha mi tema', 'Escucharlo'], rival: ['¿Quién se anima?', 'Retarlo desde su perfil'] };
export function HistoriaPago({ liga, x, ir, cerrar }) {
  usarCss('n-hv', css);
  const ref = useRef(null), n = limpio(liga.nombreDe(x.k)), carta = liga.cartaDe(x.k);
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); }, []);
  const suTema = (liga.muro || []).find((it) => it && it.tipo === 'promo' && (it.k === x.k || (it.ks || []).includes(x.k)));
  const a = x.q === 'tema' && suTema ? 'publicaciones/' + suTema.id : 'r/' + encodeURIComponent(x.k);
  return (
    <dialog className="hpg" ref={ref} aria-label={'Historia de ' + n} onClose={cerrar} onClick={(e) => { if (e.target === ref.current) ref.current.close(); }}>
      <div className="hv"><img className="hvf" src={liga.d.r2 + '/web/h-' + x.q + '.webp'} alt="" /><p className="hvn"><Cara k={x.k} n={n} t={38} /><b>{n}</b></p><p className="gr hvt">{Q[x.q][0]}</p>
        {x.q !== 'tema' && carta ? <Tarjeta k={x.k} carta={carta} chica /> : <Cara k={x.k} n={n} t={168} />}
        <button type="button" className="hpx" aria-label="Cerrar" onClick={() => ref.current.close()}>✕</button></div>
      <Boton onClick={() => { ref.current.close(); ir(a); }}>{x.q === 'tema' && !suTema ? 'Ver su perfil' : Q[x.q][1]}</Boton>
    </dialog>
  );
}
