// La ventana de Comunidad para escuchar un evento y para ver lo que subió la gente, sin salir de la página (`.cm-rep`).
// El audio es el de Eventos: la lista pública (`useLista()`), las batallas de cada evento (`useGrabados()`, `filasDe()`) y
// el reproductor único de `eventos_grabaciones.jsx` (`tocar()`, `alternar()`, `callar()`). Qué se oye entero y qué en
// adelanto lo decide el Worker. Los videos son las promos del muro: un Short de YouTube tiene imagen vertical (`oar2.jpg`).
// ⚠️ Quién pasó en cada batalla no viene con la grabación: esa línea del artifact no se dibuja.
import { useEffect, useMemo, useRef, useState } from 'react';
import { quienMira } from '../../liga.js';
import { PREVIA_S, filasDe, useGrabados } from '../../grabado.js';
import { Boton } from '../piezas.jsx';
import { escena, ladoTxt, mmss, nombreLl, nombreSv } from './eventos_util.jsx';
import { alternar, callar, enOrden, quienId, rondaTxt, tocar, useAvance, useSonando } from './eventos_grabaciones.jsx';
import { Img, cls } from './comunidad_util.jsx';

const Play = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3l15 9-15 9z" fill="currentColor" /></svg>;
const Pausa = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h5v18H5zM14 3h5v18h-5z" fill="currentColor" /></svg>;
const Equis = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" /></svg>;
const NUM = ['', 'Una batalla', 'Dos batallas', 'Tres batallas', 'Cuatro batallas', 'Cinco batallas'];

/** La ventana: se abre al montarse y avisa al cerrarse (Escape, la equis o un toque afuera) */
function Ventana({ alCerrar, children }) {
  const d = useRef(null);
  useEffect(() => {
    const el = d.current;
    if (el && !el.open && el.showModal) { try { el.showModal(); } catch (e) { /* ya estaba abierta */ } }
  }, []);
  return (
    <dialog ref={d} className="cm-rep" aria-label="Reproductor" onClose={alCerrar} onClick={(e) => { if (e.target === d.current) alCerrar(); }}>
      {children}
    </dialog>
  );
}

const largoDe = (y) => (y ? (y.previa ? y.durp : y.dur) || 0 : 0);
function Linea({ y }) {
  const t = useAvance();
  const d = largoDe(y);
  return <div className="lin"><u><i style={{ width: (d ? Math.min(100, (t / d) * 100) : 0) + '%' }} /></u><span>{mmss(t)} de {mmss(d)}</span></div>;
}

/** Escuchar un evento: sus batallas, seguidas. `ll`: el número de la llave */
export function OirEvento({ liga, ll, sv, nombre, alCerrar }) {
  const { dc } = quienMira();
  const G = useGrabados(ll, quienId());
  const F = useMemo(() => filasDe(G, ll), [G, ll]);
  const xs = useMemo(() => enOrden(F), [F]);
  const S = useSonando();
  const llave = (liga.d.llaves || {})[ll] || null;
  const titulo = nombreLl(liga, llave, nombre);
  const svk = sv || (F && F.ev && F.ev.sv) || '';
  const mia = String(S.ll) === String(ll);
  const arranco = useRef(false);
  // suena la primera apenas llegan (el toque que abrió la ventana es el permiso del navegador)
  useEffect(() => { if (xs.length && !arranco.current) { arranco.current = true; tocar(ll, titulo, xs); } }, [xs.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => callar(), []);
  const y = mia && S.y ? S.y : xs[0] || null;
  const on = mia && S.on;
  return (
    <Ventana alCerrar={alCerrar}>
      <div className="ev">
        <div className="ta">
          <Img src={escena(svk)} /><div className="so" />
          <button type="button" className="x" aria-label="Cerrar" onClick={alCerrar}><Equis /></button>
          <div className="ti">
            {svk ? <Img src={liga.logo(svk)} /> : null}
            <div><h2 className="gr">{titulo}</h2><p>{xs.length ? (NUM[xs.length] || xs.length + ' batallas') + ', seguidas' : svk ? nombreSv(liga, svk) : ''}</p></div>
          </div>
        </div>
        {xs.length ? (
          <>
            <div className="ctl2">
              <button type="button" className="go2" aria-label={on ? 'Pausa' : 'Escuchar'} onClick={() => (mia ? alternar() : tocar(ll, titulo, xs))}>{on ? <Pausa /> : <Play />}</button>
              <div className="ahora">{y ? <><b>{rondaTxt(y.ronda)}</b><strong className="gr">{(y.nombres || []).map((n, i) => <span key={i}>{i ? <i> contra </i> : null}{ladoTxt(liga, n)}</span>)}</strong></> : null}</div>
              <Linea y={y} />
            </div>
            <ol>
              {xs.map((b) => (
                <li key={b.k}>
                  <button type="button" aria-current={mia && S.y && String(S.y.k) === String(b.k)} onClick={() => tocar(ll, titulo, xs, b.k)}>
                    <b className="gr">{rondaTxt(b.ronda)}</b>
                    <span>{(b.nombres || []).map((n) => ladoTxt(liga, n)).join(', ')}{b.tuya ? <small>La tuya, entera</small> : b.previa ? <small>Un adelanto</small> : null}</span>
                    <em>{mmss(largoDe(b))}</em>
                  </button>
                </li>
              ))}
            </ol>
            <p className="pie">{dc ? 'Oyes los primeros ' + PREVIA_S + ' segundos de cada una. Si compites en un evento, tu batalla la oyes entera. Con Premium, todas.'
              : 'Oyes los primeros ' + PREVIA_S + ' segundos de cada una. Con tu cuenta oyes enteras las batallas en las que compitas.'}</p>
          </>
        ) : <p className="vacio" role="status">{G === undefined ? 'Cargando las batallas' : 'Esta grabación ya no se puede escuchar.'}</p>}
      </div>
    </Ventana>
  );
}

// ── los videos: si es vertical (un Short) lo dice su imagen `oar2.jpg`, que sólo existe en los Shorts ──
const FORMA = {};
const oyeF = new Set();
const horizontal = (it) => (it.vid ? 'https://i.ytimg.com/vi/' + it.vid + '/hqdefault.jpg' : it.portada || it.img || '');
/** `'v'` vertical u `'h'` horizontal. Mientras no se sabe, lo dice su título (los cortos de la Liga traen #etiquetas) */
export const formaDe = (it) => (it.mp4 ? 'v' : FORMA[it.vid] || (it.vid && it.o === 'liga' && /#/.test(String(it.tit || '')) ? 'v' : 'h'));
export const imagenDe = (it) => (it.mp4 ? it.portada || '' : it.vid && formaDe(it) === 'v' ? 'https://i.ytimg.com/vi/' + it.vid + '/oar2.jpg' : horizontal(it));
/** La imagen de un video: si la vertical no existe, es horizontal y lo recuerda */
export function ImgVideo({ it, className }) {
  const [, set] = useState(0);
  useEffect(() => { const f = () => set((n) => n + 1); oyeF.add(f); return () => { oyeF.delete(f); }; }, []);
  const src = imagenDe(it);
  if (!src) return null;
  return <img className={className} src={src} alt="" loading="lazy" decoding="async"
    onLoad={() => { if (it.vid && !FORMA[it.vid] && formaDe(it) === 'v') FORMA[it.vid] = 'v'; }}
    onError={() => { if (it.vid && FORMA[it.vid] !== 'h') { FORMA[it.vid] = 'h'; oyeF.forEach((f) => f()); } }} />;
}

/** Ver uno de los videos que subió la gente. `lista`: `[{ it, ti, p }]`; `i`: cuál; `nota`: lo que dice del premio */
export function VerVideo({ lista, i, nota, alCambiar, alCerrar }) {
  const x = lista[i];
  const fin = useRef(false);
  const [ya, setYa] = useState(false);
  useEffect(() => { fin.current = false; setYa(false); }, [i]);
  if (!x) return null;
  const it = x.it, sig = lista.length > 1 ? lista[(i + 1) % lista.length] : null;
  const u = it.url && /^https:\/\//i.test(it.url) ? it.url : it.vid ? 'https://www.youtube.com/watch?v=' + it.vid : '';
  return (
    <Ventana alCerrar={alCerrar}>
      <div className={cls('vi2', 'f-' + formaDe(it))}>
        <div className="pan">
          {it.mp4 ? <video key={it.mp4} src={it.mp4} poster={it.portada || undefined} controls playsInline preload="metadata" onEnded={() => setYa(true)} />
            : <><ImgVideo it={it} />{u ? <div className="yt"><Boton href={u}>{it.vid ? 'Verlo en YouTube' : 'Abrirlo'}</Boton></div> : null}</>}
        </div>
        <div className="lado">
          <button type="button" className="x" aria-label="Cerrar" onClick={alCerrar}><Equis /></button>
          <div><h2 className="gr">{x.ti}</h2>{x.p ? <p>{x.p}</p> : null}</div>
          {nota ? <p className="pie" role="status">{nota}</p> : null}
          {sig ? (
            <button type="button" className={cls('sig', ya && 'ya')} onClick={() => alCambiar((i + 1) % lista.length)}>
              <ImgVideo it={sig.it} /><span><small>Sigue</small><b>{sig.ti}</b></span>
            </button>
          ) : null}
        </div>
      </div>
    </Ventana>
  );
}
