// 🏟️ SERVIDORES: nuestras comunidades. Tres partes en una barra: Servidores (el muro, la guerra y los tiers), «Agrega el
// tuyo» y «Tu panel».
// Sus partes: servidores_muro.jsx, servidores_sumar.jsx y servidores_panel.jsx (se baja al abrirlo: trae el panel de hoy).
//
// Qué dirección abre qué (los links de hoy siguen abriendo lo mismo):
//   #/socios  (y #/mundo)     Servidores
//   #/socios/sumar            Agrega tu servidor de Discord
//   #/socio  (#/socio?sv=X)   Tu panel (el que mandan los avisos del bot)
// La página de cada servidor (`#/sv/<SIGLA>`) es de Perfiles: aquí sólo se enlaza.
import { Suspense, useEffect, useRef, useState } from 'react';
import { usarCss } from '../../css.js';
import css from './servidores.css?inline';
import TABLA from '../rutas.json';
import Muro from './servidores_muro.jsx';
import { perezosa } from '../perezosa.js';

const Sumar = perezosa(() => import('./servidores_sumar.jsx'));
const Panel = perezosa(() => import('./servidores_panel.jsx'));
const vistaDe = (ruta) => (ruta.pagina === 'socio' ? 'pa' : ruta.partes[0] === 'sumar' ? 'su' : 'sv');
/** La parte que esa dirección abre, si todavía no bajó (`perezosa.js`) */
export function antes(ruta) { const v = vistaDe(ruta); return v === 'sv' ? null : (v === 'su' ? Sumar : Panel).falta(); }

/** Las escenas de la maqueta que hoy no están publicadas: su ruta dentro del R2 público. Mientras no estén, la sección
 *  va sin fondo (la imagen que no carga no se dibuja) */
export const ESCENAS = {
  tiers: 'web/ia-metro.webp',   // maqueta: img/ia-metro.webp («Qué gana cada servidor»)
  fin: 'web/ia-plaza.webp',     // maqueta: img/ia-plaza.webp (el cierre)
};

const TITULO = { sv: 'Servidores', su: 'Agrega tu servidor', pa: 'Tu panel' };

export default function Servidores({ liga, ruta, ir }) {
  usarCss('n-servidores', css);
  const vista = vistaDe(ruta);
  useEffect(() => { document.title = TITULO[vista] + ' · Under Legends'; }, [vista]);
  // la pestaña en la que estás queda a la vista sola (en celular la barra se desliza de costado)
  const barra = useRef(null);
  useEffect(() => {
    const c = barra.current, a = c && c.querySelector('[aria-current=page]');
    if (c && a) c.scrollLeft = Math.max(0, a.offsetLeft - (c.clientWidth - a.offsetWidth) / 2);
  }, [vista]);
  const [n, setN] = useState(0); // lo que te falta contestar: lo cuenta el panel cuando llega
  const r2 = liga.d.r2 || '';
  const ESC = { tiers: r2 ? r2 + '/' + ESCENAS.tiers : '', fin: r2 ? r2 + '/' + ESCENAS.fin : '' };
  const va = (r) => (e) => { if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; e.preventDefault(); ir(r); };
  const parte = (r, v, t) => <a className="gr" href={'#/' + r} aria-current={vista === v ? 'page' : undefined} onClick={va(r)}>{t}{v === 'pa' && n ? <i role="img" aria-label={n + ' por contestar'}>{n}</i> : null}</a>;
  return (
    <main className="so" id="som">
      <nav className="so-vi" aria-label="Las partes de Servidores"><div className="an" ref={barra}>
        {TABLA.paginas.comunidad ? (
          <a className="gr so-vo" href="#/comunidad" aria-label="Volver a Comunidad" onClick={va('comunidad')}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" aria-hidden="true"><path d="M21 12H4M11 4.5 3.5 12 11 19.5" /></svg><span>Comunidad</span>
          </a>
        ) : null}
        {parte('socios', 'sv', 'Servidores')}
        {vista === 'su' ? parte('socios/sumar', 'su', 'Agrega el tuyo') : <a className="gr" href="#/colabora" onClick={va('colabora')}>Colabora</a>}
        {parte('socio', 'pa', 'Tu panel')}
      </div></nav>
      {vista === 'sv' ? <Muro liga={liga} ir={ir} ESC={ESC} /> : (
        <Suspense fallback={<p className="so-pc0" role="status">Cargando</p>}>
          {vista === 'su' ? <Sumar liga={liga} ir={ir} /> : <Panel liga={liga} ruta={ruta} ir={ir} alContar={setN} />}
        </Suspense>
      )}
    </main>
  );
}
