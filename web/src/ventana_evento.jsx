// 🎙️▶ LA VENTANA DEL EVENTO GRABADO (02/12/2026): el evento entero encima de cualquier página, sin entrar a la llave. La
// abre `abrirEvento()` (eventos_grabados.jsx) y baja aparte, al primer ▶: así grabado.jsx y su CSS no van en el paquete de
// todos (su `usarCss()` necesita la página ya armada). Qué se oye lo decide el Worker (`/api/grabados`), como en la llave;
// acá sólo se muestra: el adelanto de 30 s con su cartel del Premium, tu batalla entera, o todo con el Premium. La llave
// sigue teniendo lo suyo (resultados, «Compartir este momento»): «Ver la llave» lleva ahí.
import { useEffect, useMemo, useRef, useState } from 'react';
import { limpio } from './liga.js';
import { Cara } from './piezas.jsx';
import { AudioBatalla } from './video.jsx';
import { filasDe, largo } from './grabado.js';
import { AccesoGrabado, BotonPartes, CartelPrevia, ListaPartes, MarcaFila, hayPartes } from './grabado.jsx';

// 💎 la grabación completa (Premium): el botón y sus partes, como en la llave (llave.jsx los separa desde el 02/12/2026)
function PartesEvento({ F }) {
  const [abierta, setAbierta] = useState(false);
  if (!hayPartes(F)) return null;
  return (<><BotonPartes F={F} abierta={abierta} setAbierta={setAbierta} /><ListaPartes F={F} abierta={abierta} /></>);
}
import { PAUSA_FIN, mmss, pedirGrab, rondaTxt, vs } from './eventos_grabados.jsx';

const W = typeof window !== 'undefined' ? window : {};

// ── LA VENTANA ─────────────────────────────────────────────────────────────────────────────────────────
/** El reproductor del evento, encima de cualquier página. `p`: lo que pidió `abrirEvento()` ({ll, k}); `cerrar`: lo saca. */
export function VentanaEvento({ liga, p, cerrar }) {
  const [G, setG] = useState(undefined);
  const [i, setI] = useState(0);
  const [va, setVa] = useState(true);
  const [fin, setFin] = useState(-2);
  const cerrarB = useRef(null);
  const cerrarR = useRef(cerrar);
  cerrarR.current = cerrar;
  useEffect(() => {
    if (!p) return undefined;
    let vivo = true;
    setG(undefined); setFin(-2); setVa(true);
    pedirGrab(p.ll).then((g0) => {
      if (!vivo) return;
      const g = g0 || null;
      setG(g);
      const F = filasDe(g, p.ll);
      if (!F) return;
      const j = p.k != null ? F.xs.findIndex((y) => String(y.k) === String(p.k)) : -1;
      setI(j >= 0 ? j : F.xs.length ? 0 : -1);
    });
    return () => { vivo = false; };
  }, [p]);
  // como la ventana de un video: el escenario de arriba no pasa solo mientras se mira, Escape cierra, y otra página también
  useEffect(() => {
    if (!p) return undefined;
    W.dispatchEvent(new CustomEvent('lg:video-abierto', { detail: true }));
    if (cerrarB.current) cerrarB.current.focus({ preventScroll: true });
    const k = (e) => { if (e.key === 'Escape') cerrarR.current(); };
    const fuera = () => cerrarR.current();
    W.addEventListener('keydown', k);
    W.addEventListener('hashchange', fuera);
    W.addEventListener('lg:dir', fuera);
    return () => {
      W.removeEventListener('keydown', k);
      W.removeEventListener('hashchange', fuera);
      W.removeEventListener('lg:dir', fuera);
      W.dispatchEvent(new CustomEvent('lg:video-abierto', { detail: false }));
    };
  }, [p]);
  const F = useMemo(() => (p && G ? filasDe(G, p.ll) : null), [G, p]);
  const xs = F ? F.xs : [];
  // terminado un adelanto, su cartel unos segundos y sigue el próximo (como en la llave)
  useEffect(() => {
    if (fin < 0 || fin !== i || i + 1 >= xs.length) return undefined;
    const t = setTimeout(() => { setFin(-2); setVa(true); setI(i + 1); }, PAUSA_FIN);
    return () => clearTimeout(t);
  }, [fin, i, xs.length]);
  if (!p) return null;
  const ir = (j) => { setFin(-2); setVa(true); setI(j); };
  const x = i >= 0 ? xs[Math.min(i, xs.length - 1)] : null;
  const mejor = F && F.mejor;
  const nombre = limpio((G && G.ev && G.ev.nombre) || '') || 'El evento grabado';
  const sv = (G && G.ev && G.ev.sv) || '';
  const lado = (nm) => { const q = liga && liga.quien ? liga.quien(limpio(nm)) : null; return { n: limpio(nm), cara: <Cara liga={liga} k={q ? q.k : ''} nombre={limpio(nm)} cls="cara vau-cara" grande /> }; };
  const terminar = () => {
    if (x && x.previa) { setFin(i); return; }
    if (i + 1 < xs.length) ir(i + 1);
  };
  const cartel = x && fin === i && x.previa ? <CartelPrevia y={x} sigue={i + 1 < xs.length ? (xs[i + 1].previa ? 'adelanto' : 'batalla') : ''} onSiguiente={() => ir(i + 1)} /> : null;
  const total = xs.reduce((s, y) => s + (y.dur || 0), 0);
  return (
    <div className="vid-fondo egr-fondo" role="dialog" aria-modal="true" aria-label={'Evento grabado: ' + nombre} onClick={(e) => { if (e.target === e.currentTarget) cerrar(); }}>
      <div className="vid-caja egr-caja">
        <div className="vid-cab">
          {sv && liga ? <img className="egr-cab-sv" alt="" src={liga.logo(sv)} /> : null}
          <b className="vid-t">{nombre}</b>
          <a className="egr-llave" href={'#/llave/' + encodeURIComponent(p.ll)}>Ver la llave</a>
          <button type="button" ref={cerrarB} className="vid-x" onClick={cerrar} aria-label="Cerrar el evento">✕</button>
        </div>
        {G === undefined ? <p className="egr-msj">Cargando la grabación…</p>
          : !F || (!xs.length && !mejor) ? <p className="egr-msj">Esta grabación ya no está disponible. La llave sigue en su página.</p> : (
            <div className="egr-cuerpo">
              {i < 0 && mejor ? (
                <>
                  <p className="egr-ahora"><b>Lo mejor de la noche</b>{mejor.dur ? <small>{Math.max(1, Math.round(mejor.dur / 60))} min</small> : null}</p>
                  <AudioBatalla key={'mejor-' + p.ll} v={{ audio: mejor.url, tit: 'Lo mejor de la noche', sv }} auto={va} rondas={false} />
                </>
              ) : x ? (
                <>
                  <p className="egr-ahora"><b>{rondaTxt(x.ronda)}</b><span>{vs(x)}</span><small>{i + 1} de {xs.length}</small></p>
                  <AudioBatalla key={x.ev + '-' + x.k} v={{ audio: x.url, det: x.det || '', lados: (x.nombres || []).slice(0, 2).map(lado), sv: sv || x.sv, tit: vs(x) + ' · ' + rondaTxt(x.ronda) }}
                    auto={va} encima={cartel} alEmpezar={() => setVa(true)} alTerminar={terminar} rondas={false} />
                </>
              ) : null}
              {/* qué oyes tú y el camino al Premium: debajo del escenario (arriba, en el celular, lo empujaba fuera de la pantalla) */}
              <AccesoGrabado F={F} />
              <ol className="egr-caps" aria-label={xs.length ? xs.length + ' batallas · ' + largo(total) : 'El evento'}>
                {mejor ? (
                  <li><button type="button" className={i < 0 ? 'on' : ''} aria-current={i < 0 ? 'true' : undefined} onClick={() => ir(-1)}>
                    <small>Resumen</small><span>Lo mejor de la noche</span><em>{mejor.dur ? mmss(mejor.dur) : ''}</em></button></li>
                ) : null}
                {xs.map((y, j) => (
                  <li key={y.ev + '-' + y.k}>
                    <button type="button" className={j === i ? 'on' : ''} aria-current={j === i ? 'true' : undefined} onClick={() => ir(j)}>
                      <small>{rondaTxt(y.ronda)}</small><span>{vs(y)}</span><em>{mmss(y.previa ? Math.min(y.durp, y.dur || y.durp) : y.dur)}</em>
                      <MarcaFila y={y} />
                    </button>
                  </li>
                ))}
              </ol>
              <PartesEvento F={F} />
            </div>
          )}
      </div>
    </div>
  );
}

