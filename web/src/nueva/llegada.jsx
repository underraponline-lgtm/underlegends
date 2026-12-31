// 👋 QUIEN LLEGA POR UN LINK SIN SABER DÓNDE ESTÁ (31/12/2026). La pidió Dlx el 12/10/2026 para el tutorial («D me gusta así atrapamos
// la atracción»), vivía en ../tutorial.jsx y se perdió al pasar a la página nueva: sólo quedó el recorrido del Lobby. Y tres de cada
// cuatro personas sin cuenta entran por un reel, un perfil, una llave o una crew, no por el Lobby. El 29/12 un solo link de una crew
// trajo unas 40 visitas en una hora, de cuatro países, y la página no les decía qué es esto.
//
// Una vez por navegador, en la página donde aterrizó (o en la primera sin video, si llegó por un reel), y sin tapar un reproductor: las
// reglas de YouTube. Lleva a la Entrada, que ya lo cuenta. Pasa a otra página y no vuelve.
import { useEffect, useRef, useState } from 'react';
import { usarCss } from '../css.js';
import { LLEGADA, PRIMERA_VISITA, contar, tuto, tutoPoner } from '../primera.js';
import { cargaTapa } from '../tapa.js';
import { ir } from './rutas.js';
import cssToques from './toques.css?inline';

const DICE = {
  r: 'Así se consigue una tarjeta como ésta.',
  tarjetas: 'Así se consigue la tuya.',
  llave: 'Así funciona cada evento.',
  eventos: 'Así funciona cada evento.',
  crew: 'Aquí se compite solo o con tu crew. Mira cómo.',
  crews: 'Aquí se compite solo o con tu crew. Mira cómo.',
};
//: donde alguien vino a hacer algo puntual, o ya está la bienvenida
const NO = ['', 'lobby', 'entrada', 'cuenta', 'ajustes', 'dashboard', 'mods', 'cambios', 'guia', 'postula', 'postulaciones', 'colabora', 'soporte'];
const VIDEO = ['reels', 'videos'];
const raiz = () => { const h = document.getElementById('inicio-nuevo'); return h && h.shadowRoot; };

// más baja que la de los tres toques: aquí la página es lo que vino a ver
const CSS = `.tq.lle{width:max-content;max-width:min(720px,calc(100vw - 48px));min-width:0;padding:14px 12px 14px 26px;gap:4px 22px}
.tq.lle h2{font-size:27px}
.tq.lle p{margin-top:2px;font-size:17px}
.tq.lle .x{flex:none;width:46px;padding:0;display:grid;place-items:center;background:none;border:0}
.tq.lle .tq-v{order:0;border:0}
@media(max-width:740px){.tq.lle{width:auto;max-width:none;grid-template-columns:minmax(0,1fr) auto;gap:2px 4px;padding:12px 6px 22px 16px}
.tq.lle .tq-t{grid-column:1;grid-row:1}
.tq.lle h2{font-size:23px}
.tq.lle p{font-size:16px;line-height:1.3}
.tq.lle .tq-b{grid-row:1;grid-column:2;gap:0}
.tq.lle .tq-v{padding:0 16px;font-size:18px;min-height:48px}
.tq.lle .x{width:44px;min-height:48px}}
@media(max-width:360px){.tq.lle .tq-b{align-items:flex-end}}`;

export default function Llegada({ ruta, dc, alCerrar }) {
  usarCss('n-toques', cssToques);
  usarCss('n-llegada', CSS);
  const pag = ruta.pagina || '', donde = pag + '/' + (ruta.partes || []).join('/');
  const [sale, setSale] = useState('');
  const visto = useRef('');
  const fin = () => { tutoPoner({ franja: 'no' }); alCerrar(); };
  useEffect(() => {
    if (dc || !PRIMERA_VISITA || (tuto() || {}).franja === 'no') { alCerrar(); return undefined; }
    // ya salió y se fue a otra parte: está mirando, no hace falta decírselo de nuevo
    if (visto.current && visto.current !== donde) { fin(); return undefined; }
    if (NO.includes(pag) || VIDEO.includes(pag)) return undefined;
    const t0 = Date.now();
    const t = setInterval(() => {
      const r = raiz();
      if (!r || document.hidden || cargaTapa() || Date.now() - t0 < 2500) return;
      if (r.querySelector('dialog[open], [aria-modal="true"], iframe, .tq, .prb, .nvv')) return;
      clearInterval(t);
      visto.current = donde;
      setSale(donde); contar('llega');
    }, 500);
    return () => clearInterval(t);
  }, [donde, !!dc]); // eslint-disable-line react-hooks/exhaustive-deps
  const si = !!sale && sale === donde;
  useEffect(() => {
    if (!si) return undefined;
    const r = raiz(), nv = r && r.querySelector('.nv');
    if (nv) nv.classList.add('tq-va');
    return () => { if (nv) nv.classList.remove('tq-va'); };
  }, [si]);
  if (!si) return null;
  return (
    <aside className="tq sin lle" aria-label="¿Primera vez en la Liga?">
      <div className="tq-t"><h2>¿Primera vez en la Liga?</h2><p>{DICE[LLEGADA] || 'Se rapea por voz, desde cualquier país. Mira cómo.'}</p></div>
      <div className="tq-b">
        <button type="button" className="tq-v" onClick={() => { contar('llega_si'); fin(); ir('entrada'); }}>Ver cómo</button>
        <button type="button" className="x" aria-label="Cerrar" onClick={fin}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="3.4" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" /></svg></button>
      </div>
    </aside>
  );
}
