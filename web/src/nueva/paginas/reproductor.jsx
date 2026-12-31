// 🎧 LA BARRA DE LO QUE SUENA y LA BATALLA EN GRANDE. El motor está en `sonando.js` y los botones en `mandos.jsx`.
import { useEffect, useRef, useState } from 'react';
import { useLiga } from '../piezas.jsx';
import { Escena, useDetalle } from './eventos_escena.jsx';
import { mmss, rondaTxt, vsTxt } from './eventos_util.jsx';
import { BotonJuega, Cruz, Grande, Gustos, Linea, Pasos, Reloj, estilo } from './mandos.jsx';
import { agrandar, alternar, callar, mover, teclas, useSonando } from './sonando.js';

const abajo = (S) => (S.mal ? 'No se pudo cargar. Toca para probar de nuevo' : S.carga ? 'Cargando' : S.volvio ? 'Sigue en ' + mmss(S.volvio) : rondaTxt(S.y.ronda) || 'Batalla');

const cual = (S) => ', ' + (S.i + 1) + ' de ' + S.xs.length;

/** La batalla a toda la pantalla, con todos los mandos a mano */
function EnGrande({ S, alTitulo }) {
  const liga = useLiga(), ref = useRef(null), caja = useRef(null), sig = S.xs[S.i + 1], D = useDetalle(S.y);
  const [toda, setToda] = useState(false), puede = typeof document !== 'undefined' && document.fullscreenEnabled;
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    const f = () => setToda(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', f);
    return () => { document.removeEventListener('fullscreenchange', f); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); if (d && d.open) d.close(); };
  }, []);
  const entera = () => (document.fullscreenElement ? document.exitFullscreen() : caja.current.requestFullscreen()).catch(() => {});
  return (
    <dialog className="rp-g" data-zona="grabaciones" ref={ref} aria-label={'Escuchando ' + vsTxt(S.y, liga)} onCancel={(e) => e.stopPropagation()} onClose={(e) => { e.stopPropagation(); agrandar(false); }}>
      <div className="rp-gi" ref={caja}>
        <header><p><b className="gr">{S.titulo}</b><span>{abajo(S)}{cual(S)}</span></p>
          <button type="button" className="rp-ce" onClick={() => ref.current.close()}>Cerrar<Cruz /></button></header>
        <div className="rp-es"><Escena sv={S.y.sv} y={S.y} on={S.on} carga={S.carga} grande /></div>
        <footer>
          <div className="rp-t"><Linea y={S.y} calor={D && D.calor} /><Reloj y={S.y} /></div>
          <div className="rp-bo"><div className="rp-iz">{sig ? <button type="button" className="rp-sg" onClick={() => mover(1)}><small>Sigue</small><b>{vsTxt(sig, liga)}</b></button> : null}</div>
            <div className="rp-ce2"><Pasos S={S} medio={<BotonJuega S={S} />} /></div>
            <div className="rp-de"><Gustos S={S} />{puede ? <button type="button" className="rp-gr" aria-label={toda ? 'Salir de la pantalla completa' : 'Pantalla completa'} title="Pantalla completa" onClick={entera}><Grande sale={toda} /></button> : null}</div></div>
          {alTitulo ? <button type="button" className="rp-lk" onClick={() => { ref.current.close(); alTitulo(S.ll); }}>Ver la llave</button> : null}
        </footer>
      </div>
    </dialog>
  );
}

/** La barra de lo que está sonando: fija abajo, y dentro de la ventana de la llave si está abierta. `alTitulo`: abre ese evento */
export function BarraSonando({ alTitulo }) {
  estilo();
  const S = useSonando(), liga = useLiga(), hay = !!(S.ll && S.y);
  useEffect(() => { if (!hay) return undefined; window.addEventListener('keydown', teclas); return () => window.removeEventListener('keydown', teclas); }, [hay]);
  if (!hay) return null;
  // ⚠️ «En grande» va AL LADO de la barra y no adentro: las reglas de la barra (que en el celular esconden botones) también le pegarían
  return (
    <>
    <div className={'ev-ra' + (S.on ? ' so' : '')} id="evra" data-zona="grabaciones" role="region" aria-label="Lo que está sonando">
      <Linea y={S.y} className="rp-fi" />
      <div className="ev-an">
        <Pasos S={S} medio={<BotonJuega S={S} id="evra2" />} />
        <button type="button" id="evrn" onClick={() => (S.mal ? alternar() : alTitulo && alTitulo(S.ll))}>
          <b>{vsTxt(S.y, liga)}</b>
          <small role="status">{abajo(S)}{S.mal || S.volvio ? '' : cual(S)}{S.mal || S.volvio ? '' : '. ' + S.titulo}</small>
        </button>
        <Linea y={S.y} className="rp-ce3" /><Reloj y={S.y} />
        <Gustos S={S} grande />
        <button type="button" className="rp-x" aria-label="Cerrar el reproductor" onClick={callar}><Cruz /></button>
      </div>
    </div>
    {S.grande ? <EnGrande S={S} alTitulo={alTitulo} /> : null}
    </>
  );
}
