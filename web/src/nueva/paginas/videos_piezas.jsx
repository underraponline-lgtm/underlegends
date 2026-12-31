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
import { ajx } from '../ajustes_nueva.js';
import { ponBarraEn } from '../barra.jsx';
import { Cara, Escudo, Hoja, useLiga } from '../piezas.jsx';
import { limpio, quienMira, siglaDe } from '../../liga.js';
import { entrar, guardaPend, sacaPend } from '../entrar.js';
import { anotaIbas, callar, ibasEn } from './sonando.js';
import { RONDAS, alternarFuego, alternarGuardado, alternarMenos, dur, enYoutube, eventoDe, fechaTxt, junta, marcarVisto, miniatura, nivel, partir, subDe, useAngosta } from './videos_datos.jsx';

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
// un título que grita («10 MINUTAZOS que NO TUVIERON PIEDAD | Batallas de Rap») se dice normal, sin lo que va después de la barra
const calma = (x) => {
  const s = x.t.split(/\s*(?:\|+|│)\s*/).filter(Boolean)[0] || x.t, l = s.replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ]/g, '');
  if (l.length < 8 || l.replace(/[^A-ZÁÉÍÓÚÑ]/g, '').length < l.length * 0.55) return s;
  let o = s.replace(/\S+/g, (w) => (/^[^AEIOUÁÉÍÓÚaeiouáéíóú]{2,4}$/.test(w) && w !== 'Y' ? w : w.toLowerCase())).replace(/[a-záéíóúñ]/, (c) => c.toUpperCase());
  x.gente.map((g) => g.n).concat('Red Bull', 'FMS', 'DEM', 'Discord', 'Liga').forEach((n) => { const i = o.toLowerCase().indexOf(n.toLowerCase()); if (n.length > 2 && i >= 0) o = o.slice(0, i) + n + o.slice(i + n.length); });
  return o;
};
export const nombreDe = (x) => { const p = partir(x.t); return p.lados.length ? p.lados.join(' vs ') : calma(x); };

/**
 * La miniatura. `alta`: vertical, la de un corto; `grande`: la de portada. Si YouTube no tiene la imagen, un cartel con
 * los nombres: nunca el cuadrito roto.
 */
export function Mini({ x, alta = false, grande = false, lazy = true, sello = true, niv = false }) {
  const liga = useLiga();
  const orden = alta ? ['alta', ''] : grande ? ['grande', ''] : [''];
  const [paso, setPaso] = useState({ i: x.i, n: 0 });
  const n = paso.i === x.i ? paso.n : 0;
  const sigue = () => setPaso({ i: x.i, n: n + 1 });
  const marca = sello && x.nuestro ? <span className="vd-ni ul"><img src="/ul-blanco.png" alt="Under Legends" /></span> : niv && x.fuera ? <span className={'vd-ni' + (x.pro ? ' p' : '')}>{nivel(x)}</span> : null;
  if (n >= orden.length) {
    const p = partir(x.t);
    // con uno o dos que tienen tarjeta, el cartel es el de sus tarjetas, como en la maqueta
    const cs = x.gente.length < 3 && x.gente.length && x.gente.every((g) => g.liga) ? x.gente.map((g) => liga.cartaUrl(g.k, 'temporada', true)).filter(Boolean) : [];
    const lo = !x.fuera && x.sv ? liga.logo(x.sv) ? <img className="vd-lo" src={liga.logo(x.sv)} alt="" loading="lazy" onError={(e) => { e.currentTarget.hidden = true; }} /> : null : null;
    if (cs.length && cs.length === x.gente.length) {
      return (
        <span className={'vd-t car cs' + (alta ? ' ch' : '')}>
          <span className={'vd-cs' + (cs.length < 2 ? ' un' : '')}>{cs.map((u) => <img key={u} src={u} alt="" loading="lazy" />)}{cs.length < 2 ? lo : null}</span>{marca}
        </span>
      );
    }
    const ls = p.lados.length ? p.lados.slice(0, 3) : [x.t];
    const ch = Math.max(6, ...ls.map((l) => l.length));
    return (
      <span className={'vd-t car' + (p.lados.length ? '' : ' fr') + (alta ? ' ch' : '')} style={{ '--ch': ch }}>
        {ls.map((l, i) => <em key={i}>{l}</em>)}{ls.length < 3 ? lo : null}{marca}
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
      <Mini x={x} niv />
      <b>{nombreDe(x)}</b>
      <small className={z ? 'z' : undefined}>{z || subDe(x, ahora)}</small>
    </button>
  );
}

// ── el reproductor de YouTube: un marco, por postMessage ──
function useYT({ alTerminar, recuerda = false }) {
  const marco = useRef(null);
  const listo = useRef(false);
  const cola = useRef([]);
  const actual = useRef('');
  const reloj = useRef(0);
  // por dónde va, según YouTube: para seguir donde quedaste y para las teclas
  const va = useRef({ t: 0, d: 0, on: false, anoto: 0 });
  const anota = () => { if (recuerda && actual.current && va.current.t) anotaIbas('yt-' + actual.current, va.current.t, va.current.d); };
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
      const f = d.info || {};
      if (typeof f.duration === 'number' && f.duration) va.current.d = f.duration;
      if (typeof f.currentTime === 'number') { va.current.t = f.currentTime; if (va.current.on && Date.now() - va.current.anoto > 5000) { va.current.anoto = Date.now(); anota(); } }
      if (st != null) { va.current.on = st === 1; if (st === 2) anota(); }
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
  const iba = useRef(0);
  const src = vid ? ORIGEN_YT + '/embed/' + encodeURIComponent(vid) + '?enablejsapi=1&autoplay=1&playsinline=1&rel=0&modestbranding=1' + (iba.current ? '&start=' + iba.current : '')
    + (nacioMudo ? '&mute=1' : '') + (ajx().cc ? '&cc_load_policy=1&cc_lang_pref=es' : '') + '&origin=' + encodeURIComponent(location.origin) : '';
  return {
    mudo,
    marco: vid ? <iframe ref={marco} className="vd-yt" src={src} title="Reproductor de YouTube" onLoad={alCargar}
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen /> : null,
    /** Pone ese video. `solo`: nadie lo tocó (un link directo), así que empieza mudo */
    poner(v, solo = false) {
      callar();
      clearTimeout(reloj.current);
      if (v !== actual.current) { anota(); cierra(); }
      actual.current = v; va.current = { t: 0, d: 0, on: false, anoto: 0 };
      const sigue = recuerda ? ibasEn('yt-' + v) : 0;
      if (!vid) { iba.current = sigue; listo.current = false; cola.current = []; setNacioMudo(!!solo); setMudo(!!solo); setVid(v); return; }
      manda('loadVideoById', sigue ? [v, sigue] : [v]);
    },
    alternar() { manda(va.current.on ? 'pauseVideo' : 'playVideo'); },
    brinca(s) { const t = Math.max(0, va.current.t + s); va.current.t = t; manda('seekTo', [t, true]); },
    volumen(n) { manda('setVolume', [n]); if (n) { manda('unMute'); setMudo(false); } else { manda('mute'); setMudo(true); } },
    sonido(on) { manda(on ? 'unMute' : 'mute'); setMudo(!on); },
    quitar() { anota(); cierra(); clearTimeout(reloj.current); actual.current = ''; listo.current = false; cola.current = []; setVid(''); },
  };
}

const Cruz = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg>;
const cierraYa = (e) => { const d = e.currentTarget.closest('dialog'); if (d) d.close(); };
/** Cómo se llama el servidor (o el canal) de un video */
function deDonde(x, liga) { const s = !x.fuera && x.sv ? liga.svs[x.sv] || liga.tambien[x.sv] : null; return limpio((s && s.nombre) || '') || x.canal || siglaDe(x.sv); }
/** El renglón del evento. `corto`: el de los cortos seguidos, con el escudo */
function Evento({ x, ahora, alSv, corto }) {
  const liga = useLiga();
  const ev = eventoDe(x), de = deDonde(x, liga), f = fechaTxt(x.f, ahora), ro = RONDAS[x.r];
  const boton = <button type="button" onClick={(e) => { cierraYa(e); alSv(x.fuera ? '@' + x.canal : x.sv); }}>{de}</button>;
  if (corto) {
    return (
      <div className="rl-ev">{x.sv && !x.fuera ? <Escudo sv={x.sv} t={48} /> : null}
        <p>{ev ? <b>{ev}</b> : null}<span>{[x.fuera ? de : '', ro, f].filter(Boolean).join(', ')}</span>{boton}</p>
      </div>
    );
  }
  const a = [ro, ev].filter(Boolean).join(' de ');
  return <p className="vd-ev">{a ? a + '. ' : ''}{boton}{f ? ', ' + f : ''}{x.seg ? '. Dura ' + dur(x.seg) : ''}</p>;
}

/** Los botones de un video. `corta`: en el celular, los cortos llevan «Darle fuego» y «Guardar» en su barra */
function Acciones({ x, mios, alSv, corta, enCorto }) {
  const liga = useLiga();
  const [copio, setCopio] = useState('');
  const [, otra] = useState(0);
  useEffect(() => { setCopio(''); }, [x.i]);
  const enlace = (typeof location !== 'undefined' ? location.origin : '') + (window.urlLG ? window.urlLG('#/videos/' + encodeURIComponent(x.i)) : '/#/videos/' + encodeURIComponent(x.i));
  const copiar = async () => {
    let ok = false;
    try { await navigator.clipboard.writeText(enlace); ok = true; } catch (e) { ok = false; }
    setCopio(ok ? 'si' : 'no');
    setTimeout(() => setCopio(''), 1800);
  };
  const fue = mios.fuegos.has(x.i), gua = mios.guardados.has(x.i), men = mios.menos.has(x.canal), yo = quienMira().dc;
  const copia = <button type="button" onClick={copiar}><span aria-live="polite">{copio === 'si' ? 'Enlace copiado' : copio === 'no' ? 'No se pudo copiar' : 'Copiar enlace'}</span></button>;
  const ver = <a href={enYoutube(x)} target="_blank" rel="noopener">{enCorto && !corta ? 'YouTube' : 'Verlo en YouTube'}</a>;
  const menos = x.nuestro ? null : <button type="button" aria-pressed={men} onClick={() => alternarMenos(x.canal)}>{men ? 'Verás menos. Deshacer' : 'Menos de este canal'}</button>;
  if (corta) return <div className="vd-bo">{copia}{ver}{menos}<button type="button" onClick={(e) => { cierraYa(e); alSv(x.fuera ? '@' + x.canal : x.sv); }}>Todo lo de {deDonde(x, liga)}</button></div>;
  const quienes = typeof window.alternarSigo === 'function' ? x.gente.filter((g) => !(yo && g.k === yo.clave)).slice(0, 2) : [];
  return (
    <div className="vd-bo">
      <button type="button" aria-pressed={fue} onClick={() => alternarFuego(x.i)}>{fue ? 'Con tu fuego' : 'Darle fuego'}</button>
      <button type="button" aria-pressed={gua} onClick={() => alternarGuardado(x.i)}>{gua ? 'Guardado' : 'Guardar'}</button>
      {copia}
      {quienes.map((g) => { const s = liga.sigo(g.k); return <button type="button" key={g.k} aria-pressed={s} onClick={() => { window.alternarSigo(g.k); otra((n) => n + 1); }}>{(s ? 'Sigues a ' : 'Seguir a ') + g.n}</button>; })}
      {ver}{menos}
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
  const sale = useRef(null);
  useEffect(() => {
    let vivo = true;
    setV(null); setMio(''); setEst(''); setUlt('');
    fetch('/api/avisos/reels-votos?v=' + encodeURIComponent(vid), { headers: { accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : null)).then((j) => { if (vivo && j) setV(j); }).catch(() => {});
    misVotos(vid).then((k) => { if (vivo && k) setMio((m) => m || k); });
    // el voto que se tocó antes de entrar con la cuenta
    const f = () => { const k = quienMira().dc ? sacaPend('lg:pend-video', vid) : ''; if (vivo && k) sale.current(k); };
    f();
    window.addEventListener('lg:cuenta', f);
    return () => { vivo = false; window.removeEventListener('lg:cuenta', f); };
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
  sale.current = votar;
  // el video abierto no está en la dirección: se pone antes de irse, así al volver es el mismo
  const irse = () => {
    guardaPend('lg:pend-video', vid, ult);
    try { history.replaceState(null, '', window.urlLG('#/videos/' + encodeURIComponent(vid))); } catch (e) { /* vuelve a Videos */ }
    entrar();
  };
  const n = (V && V.n) || 0;
  const res = mio && V && V.r ? V.r : null;
  const dice = est === 'entrar' ? 'Entra con tu cuenta y tu voto queda. Es uno por persona.'
    : est === 'mal' ? 'No se pudo guardar tu voto. Todavía no cuenta.'
      : est === 'va' ? 'Guardando tu voto'
        : mio ? (res ? 'Tu voto quedó. Así van los ' + n + ' votos.' : 'Tu voto quedó. Cómo van los votos se ve cuando haya 20.')
          : 'Vota antes de mirar el resultado.';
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
                {g.n}{pct != null ? <small>{pct} %</small> : mio === k ? <small>Tu voto</small> : null}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="vd-qp">
        {est === 'entrar' ? <button type="button" className="lk" onClick={irse}>Entrar</button> : null}
        {est === 'mal' ? <button type="button" className="lk" onClick={() => votar(ult)}>Probar de nuevo</button> : null}
      </div>
    </section>
  );
}

/**
 * Un video abierto, a toda la pantalla. `v`: `{x, solo, cola, i, n}` o `null`. `cola`: lo que sigue, `[[video, por qué]]`, ya
 * elegido por la página. `alSv`: qué hacer al tocar el servidor (buscar todo lo suyo).
 */
export function VentanaVideo({ v, mios, ahora, alCerrar, abrir, alSv }) {
  const yt = useYT({ recuerda: true });
  const x = v && v.x;
  const id = x ? x.i : '';
  useEffect(() => {
    if (id) yt.poner(id, !!(v && v.solo)); else yt.quitar();
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  // las teclas de siempre, fuera del marco de YouTube (adentro ya tiene las suyas)
  const mando = useRef(yt); mando.current = yt;
  useEffect(() => {
    if (!id) return undefined;
    const f = (e) => {
      const n = (e.composedPath && e.composedPath()[0]) || e.target, k = e.key.toLowerCase(), y = mando.current;
      if (e.ctrlKey || e.metaKey || e.altKey || (n && n.closest && n.closest(k === ' ' ? 'input,textarea,select,button,a' : 'input,textarea,select'))) return;
      const h = { ' ': y.alternar, k: y.alternar, arrowleft: () => y.brinca(-5), arrowright: () => y.brinca(5), j: () => y.brinca(-10), l: () => y.brinca(10), m: () => y.sonido(y.mudo) }[k];
      if (h) { e.preventDefault(); h(); }
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [id]);
  return (
    <Hoja abierta={!!x} alCerrar={alCerrar} className="vd-vh" etiqueta={x ? 'Video: ' + nombreDe(x) : 'Video'}>
      {x ? (
        <>
          <div className="vd-to"><div className="an"><b>{x.mz ? 'Minutazo' : x.fuera ? 'Fuera de la Liga, ' + nivel(x).toLowerCase() : 'Batalla'}{v.n > 1 ? ', ' + (v.i + 1) + ' de ' + v.n : ''}</b>
            <button type="button" className="vd-x" aria-label="Cerrar el video" onClick={cierraYa}>Cerrar<Cruz /></button></div></div>
          <div className="an vd-ab">
            <div className="vd-iz">
              <div className={'vd-ma' + (x.co ? ' chi' : '')}>{yt.marco}</div>
              {v.solo && yt.mudo ? <p className="vd-mq"><button type="button" className="lk" onClick={() => yt.sonido(true)}>Ponerle sonido</button></p> : null}
              <Titulo x={x} />
              <Evento x={x} ahora={ahora} alSv={alSv} />
              <Acciones x={x} mios={mios} alSv={alSv} />
            </div>
            <div className="vd-de">
              {seVota(x) ? <QuienGano x={x} /> : null}
              {v.cola && v.cola.length ? (
                <section className="vd-ss"><h3>Lo que sigue</h3><ul>
                  {v.cola.map(([y, m]) => (
                    <li key={y.i}><button type="button" onClick={() => abrir(y)}><Mini x={y} sello={false} /><span><small className="z">{m}</small><b>{nombreDe(y)}</b><small>{subDe(y, ahora)}</small></span></button></li>
                  ))}
                </ul></section>
              ) : null}
            </div>
          </div>
        </>
      ) : null}
    </Hoja>
  );
}

const DE_QUIEN = [['', 'Todos'], ['ul', 'Nuestros'], ['ot', 'Otros']];
export const deFuente = (x, f) => !f || (f === 'ul') === x.nuestro;
/**
 * Los cortos, uno tras otro. `c`: `{xs, i, f}` o `null` (`f`: de quién son). `todo`: el catálogo, para lo que sugiere. Un
 * solo reproductor: las flechas, las teclas y la rueda a los lados cambian de corto, y al terminar uno entra el que sigue.
 */
export function VentanaCortos({ c, todo, mios, ahora, alCerrar, mover, fuente, abrir, alSv, ir }) {
  const angosta = useAngosta(1000);
  const [hoja, setHoja] = useState('');
  const [vol, setVol] = useState(80);
  const total = c ? c.xs.length : 0;
  const x = c ? c.xs[c.i] : null;
  const pos = useRef({ i: 0, total: 0 });
  pos.current = { i: c ? c.i : 0, total };
  const paso = (d) => { const p = pos.current, n = p.i + d; if (n >= 0 && n < p.total) mover(n); };
  const caja = useRef(null);
  const abierta = !!x;
  useEffect(() => { ponBarraEn(abierta && caja.current ? caja.current.closest('dialog') : null); return () => ponBarraEn(null); }, [abierta]);
  const yt = useYT({ alTerminar: () => paso(1) });
  const id = x ? x.i : '';
  useEffect(() => {
    setHoja('');
    if (id) yt.poner(id, !!(c && c.solo)); else yt.quitar();
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const teclas = (e) => {
    if (e.target.matches('input') || e.ctrlKey || e.metaKey || e.altKey) return;
    const d = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }[e.key];
    if (d) { e.preventDefault(); paso(d); }
    else if (/^m$/i.test(e.key)) yt.sonido(yt.mudo);
    else if (/^f$/i.test(e.key) && x) alternarFuego(x.i);
  };
  const giro = useRef(0);
  const rueda = (e) => {
    const p = e.target.closest('.rl-p,.rl-i');
    if ((p && p.scrollHeight > p.clientHeight + 2) || Math.abs(e.deltaY) < 8 || Date.now() - giro.current < 420) return;
    giro.current = Date.now(); paso(Math.sign(e.deltaY));
  };
  if (!x) return <Hoja abierta={false} alCerrar={alCerrar} className="vd-rh" etiqueta="Cortos">{null}</Hoja>;
  const ks = new Set(x.ks), trae = (y) => y.ks.some((k) => ks.has(k)), uno = (...l) => [...new Set([].concat(...l))].filter((y) => y.i !== x.i);
  const A = todo.filter((y) => !y.co && y.fuera === x.fuera), B = todo.filter((y) => y.co && y.fuera === x.fuera && deFuente(y, c.f));
  const largas = uno(A.filter(trae), A.filter((y) => y.sv === x.sv && y.canal === x.canal), A).slice(0, 2);
  const otros = uno(B.filter(trae), B.filter((y) => y.canal === x.canal), B).slice(0, 3);
  const fuentes = (
    <div className="rl-fe" role="group" aria-label="De quién son los cortos">{DE_QUIEN.map(([k, n]) => (
      <button type="button" key={k} aria-pressed={(c.f || '') === k} onClick={() => fuente(k)}>{n}<small>{todo.filter((y) => y.co && deFuente(y, k)).length}</small></button>
    ))}</div>
  );
  const sigue = (
    <div className="rl-su">
      {x.gente.length ? <><h3>Quiénes rapean</h3><div className="rl-qu">{x.gente.slice(0, 4).map((g) => <button type="button" key={g.k} onClick={(e) => { cierraYa(e); ir((g.liga ? 'r/' : 'global/') + encodeURIComponent(g.k)); }}><Cara k={g.liga ? g.k : ''} n={g.n} t={44} />{g.n}</button>)}</div></> : null}
      {largas.length ? <><h3>Batallas enteras</h3><ul className="rl-la">{largas.map((y) => <li key={y.i}><button type="button" onClick={() => abrir(y)}><Mini x={y} sello={false} /><span><b>{nombreDe(y)}</b>{subDe(y, ahora)}</span></button></li>)}</ul></> : null}
      {otros.length ? <><h3>Más cortos</h3><ul className="rl-co">{otros.map((y) => <li key={y.i}><button type="button" aria-label={nombreDe(y)} onClick={() => abrir(y, c.f)}><Mini x={y} alta sello={false} /></button></li>)}</ul></> : null}
    </div>
  );
  const fue = mios.fuegos.has(x.i), gua = mios.guardados.has(x.i), vota = seVota(x);
  const abre = (k) => setHoja((h) => (h === k ? '' : k));
  return (
    <Hoja abierta alCerrar={alCerrar} className="vd-rh yt" etiqueta={'Cortos: ' + nombreDe(x)}>
      <div className="rl-f" tabIndex={0} role="group" aria-label="Cortos. Usa las flechas para cambiar" onKeyDown={teclas} ref={(el) => { caja.current = el; if (el && !el.visto) { el.visto = 1; el.focus({ preventScroll: true }); } }}><article className="rl-a"><div className="rl-l rl-yt">{yt.marco}</div></article></div>
      <div className="rl-to">
        <b className="rl-n" role="status"><span className="rl-pa">Corto </span>{c.i + 1} de {total}</b>
        <button type="button" data-mo aria-pressed={yt.mudo} aria-label={yt.mudo ? 'Poner sonido' : 'Quitar sonido'} onClick={() => yt.sonido(yt.mudo)}><Bocina mudo={yt.mudo} /></button>
        <input className="rl-vo" type="range" min="0" max="100" step="5" aria-label="Volumen" value={yt.mudo ? 0 : vol} style={{ '--v': (yt.mudo ? 0 : vol) + '%' }} onChange={(e) => { const n = Number(e.target.value); if (n) setVol(n); yt.volumen(n); }} />
        <button type="button" className="vd-x" aria-label="Cerrar los cortos" onClick={cierraYa}>Cerrar<Cruz /></button>
      </div>
      <div className="rl-i" onWheel={rueda}>
        {angosta && vota ? <button type="button" className="rl-g" aria-expanded={hoja === 'g'} onClick={() => abre('g')}>¿Quién ganó?</button> : null}
        <Titulo x={x} />
        <Evento x={x} ahora={ahora} alSv={alSv} corto />
        {angosta ? null : <><Acciones x={x} mios={mios} alSv={alSv} enCorto />{sigue}</>}
      </div>
      <div className="rl-ud" onWheel={rueda}>
        <button type="button" aria-label="Corto anterior" disabled={c.i <= 0} onClick={() => paso(-1)}><Flecha d={ARR} /></button>
        <button type="button" aria-label="Corto siguiente" disabled={c.i >= total - 1} onClick={() => paso(1)}><Flecha d={ABA} /></button>
      </div>
      <div className="rl-b">
        <button type="button" className="rl-fu" aria-pressed={fue} onClick={() => alternarFuego(x.i)}>{fue ? 'Con tu fuego' : 'Darle fuego'}</button>
        <button type="button" aria-pressed={gua} onClick={() => alternarGuardado(x.i)}>{gua ? 'Guardado' : 'Guardar'}</button>
        <button type="button" aria-expanded={hoja === 'm'} aria-label="Más opciones" onClick={() => abre('m')}>Más</button>
      </div>
      {angosta ? (hoja ? (
        <div className="rl-p"><button type="button" className="vd-x" onClick={() => setHoja('')}>Cerrar<Cruz /></button>
          {hoja === 'g' ? <QuienGano x={x} /> : <><Acciones x={x} mios={mios} alSv={alSv} corta />{fuentes}{sigue}</>}
        </div>
      ) : null) : <div className="rl-p" onWheel={rueda}>{fuentes}{vota ? <QuienGano x={x} /> : null}</div>}
    </Hoja>
  );
}

export { Flecha, junta };
