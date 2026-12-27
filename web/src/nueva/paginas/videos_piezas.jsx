// Las piezas de Videos: la miniatura, el reproductor (uno solo) y las dos ventanas: un video abierto y los cortos seguidos.
//
// ⚠️ NADA NUESTRO ENCIMA DEL REPRODUCTOR DE YOUTUBE (lo piden sus reglas): el sonido, las flechas y los nombres van al
// lado o debajo, nunca delante del marco.
// ⚠️ UN SOLO REPRODUCTOR A LA VEZ: al abrir un video se calla lo que sonaba de las grabaciones (`callar()`), y cada
// ventana tiene un solo marco que cambia de video. Lo que empieza sin que nadie lo toque (un link directo) empieza mudo.
// ⚠️ Mirar videos no da nada: ni Puntos ni misiones (las reglas de YouTube). «Guardar» y «Visto» viven en este aparato.
// El reproductor habla por `postMessage` (sin el script de YouTube, que la página no deja cargar): es lo mínimo de
// `useReproductor()` de web/src/reels.jsx, copiado, porque allá no está exportado.
import { anotarMira } from '../../mira.js';
import { useEffect, useRef, useState } from 'react';
import { Cara, Escudo, Hoja } from '../piezas.jsx';
import { quienMira, siglaDe } from '../../liga.js';
import { entrar } from './cuenta_util.jsx';
import { callar } from './eventos_grabaciones.jsx';
import { RONDAS, alternarGuardado, dur, enYoutube, fechaTxt, junta, marcarVisto, miniatura, partir, subDe } from './videos_datos.jsx';

const ORIGEN_YT = 'https://www.youtube-nocookie.com';
const Flecha = ({ d }) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" aria-hidden="true"><path d={d} /></svg>;
export const IZQ = 'M15 4l-8 8 8 8', DER = 'M9 4l8 8-8 8', ARR = 'M4 15l8-8 8 8', ABA = 'M4 9l8 8 8-8';
const Bocina = ({ mudo }) => (
  <svg viewBox="0 0 26 24" aria-hidden="true"><path d="M1 8h5l7-6v20l-7-6H1z" fill="currentColor" />
    {mudo ? <path d="M17 8l7 8M24 8l-7 8" stroke="currentColor" strokeWidth="3" fill="none" /> : <path d="M17 7q4 5 0 10M20.5 3.5q7 8.5 0 17" stroke="currentColor" strokeWidth="2.6" fill="none" />}
  </svg>
);

/** El título de un video, en grande: «A vs B» si es una batalla; si no, entero */
export function Titulo({ x, como = 'h2', id }) {
  const T = como;
  const p = partir(x.t);
  const largo = (p.lados.length ? p.lados.join('') : x.t).length > 30;
  return (
    <T className={'gr' + (largo ? ' lar' : '')} id={id}>
      {p.lados.length ? p.lados.map((l, i) => <span key={i}>{i ? <i> vs </i> : null}{l}</span>) : x.t}
    </T>
  );
}
/** Cómo se dice un video en una línea (para las etiquetas) */
export const nombreDe = (x) => { const p = partir(x.t); return p.lados.length ? p.lados.join(' vs ') : x.t; };

/**
 * La miniatura. `alta`: vertical, la de un corto; `grande`: la de portada. Si YouTube no tiene la imagen, un cartel con
 * los nombres: nunca el cuadrito roto.
 */
export function Mini({ x, alta = false, grande = false, lazy = true, sello = true }) {
  const orden = alta ? ['alta', ''] : grande ? ['grande', ''] : [''];
  const [paso, setPaso] = useState({ i: x.i, n: 0 });
  const n = paso.i === x.i ? paso.n : 0;
  const sigue = () => setPaso({ i: x.i, n: n + 1 });
  const marca = sello && x.nuestro ? <span className="vd-ni ul"><img src="/ul-blanco.png" alt="Under Legends" /></span> : null;
  if (n >= orden.length) {
    const p = partir(x.t);
    const ls = p.lados.length ? p.lados.slice(0, 3) : [x.t];
    const ch = Math.max(6, ...ls.map((l) => l.length));
    return (
      <span className={'vd-t car' + (p.lados.length ? '' : ' fr') + (alta ? ' ch' : '')} style={{ '--ch': ch }}>
        {ls.map((l, i) => <em key={i}>{l}</em>)}{marca}
      </span>
    );
  }
  const src = miniatura(x.i, orden[n]);
  return (
    <span className={'vd-t' + (alta ? ' ch' : '')}>
      <img src={src} alt="" loading={lazy ? 'lazy' : undefined} decoding="async"
        onLoad={(e) => { if (e.currentTarget.naturalWidth <= 120) sigue(); }} onError={sigue} />
      {marca}
    </span>
  );
}

/** Una tarjeta de video en una lista: miniatura, título y un renglón. `z`: el renglón, si no es el de siempre */
export function Carta({ x, visto, z, ahora, abrir }) {
  return (
    <button type="button" className={'vd-c' + (visto ? ' vis' : '')} onClick={(e) => abrir(x, e.currentTarget)}>
      <Mini x={x} />
      <b>{x.t}</b>
      <small className={z ? 'z' : undefined}>{z || subDe(x, ahora)}</small>
    </button>
  );
}

// ── el reproductor de YouTube: un marco, por postMessage ──
function useYT({ alTerminar }) {
  const marco = useRef(null);
  const listo = useRef(false);
  const cola = useRef([]);
  const actual = useRef('');
  const reloj = useRef(0);
  const fin = useRef(alTerminar);
  // cuánto se miró de cada uno, para el orden de los shorts y los números de la Liga (../../mira.js)
  const mira = useRef({ v: '', desde: 0, seg: 0, fin: false });
  const para = () => { const m = mira.current; if (m.desde) { m.seg += (Date.now() - m.desde) / 1000; m.desde = 0; } };
  const cierra = () => {
    para();
    const m = mira.current;
    if (m.v && (m.seg > 0 || m.fin)) anotarMira(m.v, m.seg, m.fin);
    mira.current = { v: '', desde: 0, seg: 0, fin: false };
  };
  fin.current = alTerminar;
  const [vid, setVid] = useState('');
  const [mudo, setMudo] = useState(false);
  const [nacioMudo, setNacioMudo] = useState(false);
  const manda = (func, args = []) => {
    const w = marco.current && marco.current.contentWindow;
    if (!w || !listo.current) { cola.current.push([func, args]); return; }
    w.postMessage(JSON.stringify({ event: 'command', func, args, id: 'vd', channel: 'widget' }), ORIGEN_YT);
  };
  useEffect(() => {
    const oye = (e) => {
      if (e.origin !== ORIGEN_YT || !marco.current || e.source !== marco.current.contentWindow) return;
      let d = null;
      try { d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch (x) { return; }
      if (!d) return;
      if (d.event === 'onReady' || d.event === 'initialDelivery') {
        listo.current = true;
        cola.current.splice(0).forEach(([f, a]) => manda(f, a));
      }
      const st = d.event === 'onStateChange' ? d.info : (d.event === 'infoDelivery' && d.info && typeof d.info.playerState === 'number' ? d.info.playerState : null);
      if (st === 1) {
        const v = actual.current;
        if (mira.current.v !== v) { cierra(); mira.current.v = v; }
        if (!mira.current.desde) mira.current.desde = Date.now();
        clearTimeout(reloj.current);
        reloj.current = setTimeout(() => { if (actual.current === v) marcarVisto(v); }, 3000);
      }
      if (st === 2) { para(); clearTimeout(reloj.current); }
      if (st === 0) { if (mira.current.v) mira.current.fin = true; cierra(); marcarVisto(actual.current); if (fin.current) fin.current(); }
      if (d.info && typeof d.info.muted === 'boolean') setMudo(d.info.muted);
    };
    window.addEventListener('message', oye);
    return () => { window.removeEventListener('message', oye); clearTimeout(reloj.current); cierra(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const alCargar = () => {
    const w = marco.current && marco.current.contentWindow;
    if (w) w.postMessage(JSON.stringify({ event: 'listening', id: 'vd', channel: 'widget' }), ORIGEN_YT);
  };
  const src = vid ? ORIGEN_YT + '/embed/' + encodeURIComponent(vid) + '?enablejsapi=1&autoplay=1&playsinline=1&rel=0&modestbranding=1'
    + (nacioMudo ? '&mute=1' : '') + '&origin=' + encodeURIComponent(location.origin) : '';
  return {
    mudo,
    marco: vid ? <iframe ref={marco} className="vd-yt" src={src} title="Reproductor de YouTube" onLoad={alCargar}
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen /> : null,
    /** Pone ese video. `solo`: nadie lo tocó (un link directo), así que empieza mudo */
    poner(v, solo = false) {
      callar();
      clearTimeout(reloj.current);
      if (v !== actual.current) cierra();
      actual.current = v;
      if (!vid) { listo.current = false; cola.current = []; setNacioMudo(!!solo); setMudo(!!solo); setVid(v); return; }
      manda('loadVideoById', [v]);
    },
    sonido(on) { manda(on ? 'unMute' : 'mute'); setMudo(!on); },
    quitar() { cierra(); clearTimeout(reloj.current); actual.current = ''; listo.current = false; cola.current = []; setVid(''); },
  };
}

/** El botón de sonido, afuera del reproductor */
function Sonido({ yt }) {
  return (
    <button type="button" className="vd-so" aria-pressed={!yt.mudo} aria-label={yt.mudo ? 'Ponerle sonido' : 'Quitarle el sonido'} onClick={() => yt.sonido(yt.mudo)}>
      <Bocina mudo={yt.mudo} /><b>{yt.mudo ? 'Ponerle sonido' : 'Con sonido'}</b>
    </button>
  );
}

/** Quién sale y de dónde es: caras con link a su perfil, y el servidor con link a su página */
function Gente({ x, ir, cerrar }) {
  const va = (r) => { cerrar(); ir(r); };
  if (!x.gente.length && !x.sv && !x.canal) return null;
  return (
    <div className="vd-qu">
      {x.gente.slice(0, 6).map((g) => (g.liga
        ? <button type="button" key={g.k} onClick={() => va('r/' + encodeURIComponent(g.k))}><Cara k={g.k} n={g.n} t={44} />{g.n}</button>
        : <span key={g.k}>{g.n}</span>))}
      {x.sv && !x.fuera
        ? <button type="button" onClick={() => va('sv/' + encodeURIComponent(siglaDe(x.sv)))}><Escudo sv={x.sv} t={44} />{x.canal || siglaDe(x.sv)}</button>
        : x.canal ? <span className="vd-cn">{x.canal}</span> : null}
    </div>
  );
}

function Acciones({ x, guardado }) {
  const [copio, setCopio] = useState(false);
  const enlace = (typeof location !== 'undefined' ? location.origin : '') + (window.urlLG ? window.urlLG('#/videos/' + encodeURIComponent(x.i)) : '/#/videos/' + encodeURIComponent(x.i));
  const copiar = async () => {
    let ok = false;
    try { await navigator.clipboard.writeText(enlace); ok = true; } catch (e) { ok = false; }
    setCopio(ok ? 'si' : 'no');
    setTimeout(() => setCopio(false), 1800);
  };
  return (
    <div className="vd-bo">
      <button type="button" aria-pressed={guardado} onClick={() => alternarGuardado(x.i)}>{guardado ? 'Guardado' : 'Guardar'}</button>
      <button type="button" onClick={copiar}><span aria-live="polite">{copio === 'si' ? 'Enlace copiado' : copio === 'no' ? 'No se pudo copiar' : 'Copiar el enlace'}</span></button>
      <a href={enYoutube(x)} target="_blank" rel="noopener">Verlo en YouTube</a>
    </div>
  );
}

/** ¿Es una batalla de dos, con los dos reconocidos? Sólo ésas se votan */
export const seVota = (x) => !!x && x.gente.length === 2 && partir(x.t).lados.length === 2 && x.gente[0].k !== x.gente[1].k;
const claveVoto = (g) => 'liga:' + g.k;

// ── lo que ya votaste (`POST reels-voto {mios:[id…]}`, hasta 40 por pedido): se pide con el primer video que se abre, para ése
// y los que tiene al lado, y queda en memoria lo que votes después. Sin cuenta no se pide
const VOTOS = { quien: '', k: {}, pedido: new Set() };
let aVotar = [];
/** Los videos de la página, para pedir de una vez los votos de los que se pueden votar */
export function videosDe(xs) { aVotar = xs.filter(seVota).map((x) => x.i); }
async function misVotos(vid) {
  const dc = quienMira().dc;
  if (!dc || typeof window.conCuenta !== 'function') return '';
  if (VOTOS.quien !== dc.id) { VOTOS.quien = dc.id; VOTOS.k = {}; VOTOS.pedido = new Set(); }
  if (!VOTOS.pedido.has(vid)) {
    const i = Math.max(0, aVotar.indexOf(vid));
    const mios = [vid].concat(aVotar.slice(i).filter((v) => v !== vid && !VOTOS.pedido.has(v))).slice(0, 40);
    mios.forEach((v) => VOTOS.pedido.add(v));
    let j = null;
    try { j = await window.conCuenta('/api/avisos/reels-voto', { mios }); } catch (e) { j = null; }
    // lo que votaste mientras llegaba no se pisa
    if (j && j.ok) VOTOS.k = Object.assign({}, j.mios, VOTOS.k);
    else mios.forEach((v) => VOTOS.pedido.delete(v));
  }
  return VOTOS.k[vid] || '';
}

/**
 * «¿Quién ganó?»: un voto por cuenta (`POST /api/avisos/reels-voto {v, k}`; el mismo lado otra vez lo saca). Cómo van los
 * votos (`GET /api/avisos/reels-votos?v=`) se ve después de votar, y recién con 20. Nunca se sabe quién votó qué.
 * El alto está reservado: votar, fallar o ver el resultado no mueve nada. Sin cuenta, el botón lleva a entrar.
 */
function QuienGano({ x }) {
  const vid = x.i;
  const [V, setV] = useState(null);
  const [mio, setMio] = useState('');
  const [est, setEst] = useState('');   // '' | 'va' | 'mal' | 'entrar'
  const [ult, setUlt] = useState('');
  useEffect(() => {
    let vivo = true;
    setV(null); setMio(''); setEst(''); setUlt('');
    fetch('/api/avisos/reels-votos?v=' + encodeURIComponent(vid), { headers: { accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : null)).then((j) => { if (vivo && j) setV(j); }).catch(() => {});
    misVotos(vid).then((k) => { if (vivo && k) setMio((m) => m || k); });
    return () => { vivo = false; };
  }, [vid]);
  const votar = async (k) => {
    if (est === 'va') return;
    const dc = quienMira().dc;
    if (!dc || typeof window.conCuenta !== 'function') { setUlt(k); setEst('entrar'); return; }
    setUlt(k); setEst('va');
    let j = null;
    try { j = await window.conCuenta('/api/avisos/reels-voto', { v: vid, k: mio === k ? '' : k }); } catch (e) { j = null; }
    if (j && j.status === 401) { setEst('entrar'); return; }
    // sólo una respuesta buena cuenta: con cualquier otra el voto no se da por hecho
    if (!j || !j.ok) { setEst('mal'); return; }
    setMio(j.mio || '');
    VOTOS.k[vid] = j.mio || '';
    setV({ n: j.n, r: j.r });
    setEst('');
  };
  const n = (V && V.n) || 0;
  const res = mio && V && V.r ? V.r : null;
  const dice = est === 'entrar' ? 'Para votar entra con tu cuenta. Es un voto por persona.'
    : est === 'mal' ? 'No se pudo guardar tu voto. Todavía no cuenta.'
      : est === 'va' ? 'Guardando tu voto'
        : mio ? (res ? 'Tu voto quedó. Así van los ' + n + ' votos.' : 'Tu voto quedó. Cómo van los votos se ve cuando haya 20.')
          : '¿Tú qué dices? Cómo van los votos se ve después de votar.';
  return (
    <section className="vd-qg" aria-label="Quién ganó">
      <h3>¿Quién ganó?</h3>
      <p role="status">{dice}</p>
      <ul>
        {x.gente.map((g) => {
          const k = claveVoto(g);
          const pct = res && n ? Math.round(((res[k] || 0) * 100) / n) : null;
          return (
            <li key={k}>
              <button type="button" aria-pressed={mio === k} className={mio === k ? 'el' : ''} disabled={est === 'va'} onClick={() => votar(k)}>
                <span>{g.n}</span><small>{pct != null ? pct + ' %' : mio === k ? 'Tu voto' : ''}</small>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="vd-qp">
        {est === 'entrar' ? <button type="button" className="lk" onClick={() => entrar()}>Entrar</button> : null}
        {est === 'mal' ? <button type="button" className="lk" onClick={() => votar(ult)}>Probar de nuevo</button> : null}
      </div>
    </section>
  );
}

const meta = (x, ahora) => [RONDAS[x.r], dur(x.seg), fechaTxt(x.f, ahora)].filter(Boolean).join(', ');

/**
 * Un video abierto, a toda la pantalla. `v`: `{x, solo, cola}` o `null`. `cola`: lo que sigue, ya elegido por la página.
 */
export function VentanaVideo({ v, mios, ahora, alCerrar, abrir, ir }) {
  const yt = useYT({});
  const x = v && v.x;
  const id = x ? x.i : '';
  useEffect(() => {
    if (id) yt.poner(id, !!(v && v.solo)); else yt.quitar();
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Hoja abierta={!!x} alCerrar={alCerrar} className="vd-vh" etiqueta={x ? 'Video: ' + nombreDe(x) : 'Video'}>
      {x ? (
        <div className="vd-ab">
          <div className="vd-iz">
            <div className={'vd-ma' + (x.co ? ' chi' : '')}>{yt.marco}</div>
            <p className="vd-mq"><span>{meta(x, ahora)}</span>{v.solo || yt.mudo ? <Sonido yt={yt} /> : null}</p>
            <Titulo x={x} />
            {partir(x.t).gancho ? <p className="vd-ev">{partir(x.t).gancho}</p> : null}
            <Gente x={x} ir={ir} cerrar={alCerrar} />
            <Acciones x={x} guardado={mios.guardados.has(x.i)} />
          </div>
          {(v.cola && v.cola.length) || seVota(x) ? (
            <div className="vd-de">
              {seVota(x) ? <QuienGano x={x} /> : null}
              {v.cola && v.cola.length ? (
              <section className="vd-ss" aria-label="Lo que sigue">
                <h3>Lo que sigue</h3>
                <ul>
                  {v.cola.map((y) => (
                    <li key={y.i}>
                      <button type="button" onClick={() => abrir(y)}>
                        <Mini x={y} sello={false} />
                        <span><b>{y.t}</b><small>{subDe(y, ahora)}</small></span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </Hoja>
  );
}

/**
 * Los cortos, uno tras otro. `c`: `{xs, i, titulo}` o `null`. Un solo reproductor: las flechas (y las teclas) cambian de
 * corto, y al terminar uno entra el que sigue.
 */
export function VentanaCortos({ c, mios, ahora, alCerrar, mover, ir }) {
  const total = c ? c.xs.length : 0;
  const x = c ? c.xs[c.i] : null;
  const pos = useRef({ i: 0, total: 0 });
  pos.current = { i: c ? c.i : 0, total };
  const sig = () => { const p = pos.current; if (p.i < p.total - 1) mover(p.i + 1); };
  const ant = () => { const p = pos.current; if (p.i > 0) mover(p.i - 1); };
  const yt = useYT({ alTerminar: sig });
  const id = x ? x.i : '';
  useEffect(() => {
    if (id) yt.poner(id, !!(c && c.solo)); else yt.quitar();
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const teclas = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); sig(); }
    if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); ant(); }
  };
  return (
    <Hoja abierta={!!x} alCerrar={alCerrar} className="vd-rh" etiqueta="Cortos">
      {x ? (
        <div className="vd-rl" onKeyDown={teclas}>
          <div className="vd-ri">
            <p className="vd-rn">{c.titulo ? c.titulo + ', ' : ''}{c.i + 1} de {total}</p>
            <Titulo x={x} />
            <p className="vd-ev">{[partir(x.t).gancho, meta(x, ahora)].filter(Boolean).join('. ')}</p>
            <Gente x={x} ir={ir} cerrar={alCerrar} />
            <Acciones x={x} guardado={mios.guardados.has(x.i)} />
            {seVota(x) ? <QuienGano x={x} /> : null}
          </div>
          <div className="vd-rv">{yt.marco}</div>
          <div className="vd-ud">
            <button type="button" aria-label="Corto anterior" disabled={c.i <= 0} onClick={ant}><Flecha d={ARR} /></button>
            <button type="button" aria-label="Corto siguiente" disabled={c.i >= total - 1} onClick={sig}><Flecha d={ABA} /></button>
            {c.solo || yt.mudo ? <Sonido yt={yt} /> : null}
          </div>
        </div>
      ) : null}
    </Hoja>
  );
}

export { Flecha, junta };
