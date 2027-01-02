// 🎬 VIDEOS: lo que está en pantalla, las tres puertas a los cortos, el buscador de todo el catálogo, la fila de cortos,
// los minutazos, las grabaciones donde apareces y «¿Tienes otra batalla grabada?».
// Sus partes: videos_datos.jsx (el catálogo y el buscador), videos_piezas.jsx (la miniatura, el reproductor y las dos
// ventanas) y videos_tuyos.jsx (tus grabaciones y mandar un video).
//
// Qué dirección abre qué:  #/videos            la página
//                          #/videos/finales · minutazos · cortos · tuyas   baja a esa parte (el menú de arriba)
//                          #/videos/<id>       la página con ese video abierto (los links que ya circulan; `#/reels/…` también)
// ⚠️ El catálogo entero se baja una vez (`/videos_liga.json`) y se busca aquí, en el navegador; el de afuera
// (`/videos_fuera.json`) entra solo cuando lo demás ya se ve, y ahí «Todo» mezcla los de la Liga y los de afuera, uno y uno.
// ⚠️ Sin dato no hay pieza: sin cortos no hay puertas ni fila; sin minutazos no hay sección. Comentar un video no se
// dibuja: todavía no tiene de dónde salir. Tampoco «Pro» y «Under»: el catálogo de afuera no lo dice.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { quienMira, siglaDe } from '../../liga.js';
import { usarCss } from '../../css.js';
import css from './videos.css?inline';
import { Cara, Escudo, Foto, escena } from '../piezas.jsx';
import { BarraSonando } from './reproductor.jsx';
import { RONDAS, TIPOS, buscaAfuera, esServidor, esTipo, eventoDe, faltaCatalogo, fechaTxt, genteDe, llano, mil, partir, pasaTexto, quieto, subDe, useAngosta, useCatalogo, useMios } from './videos_datos.jsx';
import { Carta, DER, Flecha, IZQ, Mini, Titulo, VentanaCortos, VentanaVideo, deFuente, nombreDe, videosDe } from './videos_piezas.jsx';
import { usePantalla } from './videos_pantalla.js';
import { Suma, Tuyas } from './videos_tuyos.jsx';
import { useBajarA } from './eventos_util.jsx';
import { usarCssAnotar } from './eventos_anotar.jsx';
import { alMedir, trasAcomodar } from '../medida.js';
import { useAtras } from '../atras.js';
import { PorPartes, cuandoEste } from '../partes.jsx';

const Equis = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg>;
const Bocina = ({ mudo }) => <svg viewBox="0 0 26 24" aria-hidden="true"><path d="M1 8h5l7-6v20l-7-6H1z" fill="currentColor" />{mudo ? <path d="M17 8l7 8M24 8l-7 8" stroke="currentColor" strokeWidth="3" fill="none" /> : <path d="M17 7q4 5 0 10M20.500 3.500q7 8.500 0 17" stroke="currentColor" strokeWidth="2.600" fill="none" />}</svg>;
/** Baja hasta una sección de la página (vive en el shadow root) */
function bajarA(id) {
  cuandoEste(() => { const h = document.getElementById('inicio-nuevo'); return h && h.shadowRoot ? h.shadowRoot.getElementById(id) : null; },
    (el) => el.scrollIntoView({ behavior: quieto() ? 'auto' : 'smooth', block: 'start' }));
}

/** Lo que dice de cada video la portada: la ronda y el evento, y cuándo salió */
const digo = (x, ahora) => { const a = [RONDAS[x.r], eventoDe(x)].filter(Boolean).join(' de '), f = fechaTxt(x.f, ahora); return [a, x.fuera || !x.canal || x.nuestro ? '' : 'En ' + x.canal, f ? 'Salió el ' + f : ''].filter(Boolean).join('. ') + '.'; };
const esLargo = (x) => { const p = partir(x.t); return (p.lados.length ? p.lados.join('') : x.t).length > 30; };
/** 1. En pantalla: cinco para elegir, y adentro de la misma escena las tres puertas a los cortos */
function EnPantalla({ liga, picks, abrir, ahora, puertas, abrirCortos, tapado }) {
  const [sel, setSel] = useState(0);
  const [tomo, setTomo] = useState(false);
  const caja = useRef(null), T = useRef(null), sc = useRef(null);
  const i = Math.min(sel, picks.length - 1), x = picks[i].x, kk = picks[i].kk;
  // el video: a los 10 s arranca, la radio baja, y a los 20 pasa al que sigue (videos_pantalla.js)
  const V = usePantalla({ x, caja: sc, tapado, sigue: () => setSel((n) => (Math.min(n, picks.length - 1) + 1) % picks.length) });
  // sin videos que arranquen solos (datos del teléfono, «Gastar menos internet») pasa la foto, hasta que tocas uno; quietos si el mouse está encima, si no se ven o si pediste menos movimiento
  useEffect(() => {
    if (V.solo || tomo || picks.length < 2 || quieto()) return undefined;
    const r = setInterval(() => {
      const el = caja.current;
      if (!el || document.hidden || el.matches(':hover') || el.matches(':focus-within')) return;
      const b = el.getBoundingClientRect();
      if (b.bottom > 200 && b.top < window.innerHeight / 2) setSel((n) => (n + 1) % picks.length);
    }, 20000);
    return () => clearInterval(r);
  }, [V.solo, tomo, picks.length]);
  // el alto se reserva para el texto más largo: cambiar de video no mueve la página
  useEffect(() => {
    const el = T.current;
    if (!el) return undefined;
    const mide = () => {
      const c = el.cloneNode(true);
      c.style.cssText = 'position:absolute;visibility:hidden;min-height:0;width:' + el.clientWidth + 'px';
      el.parentNode.appendChild(c);
      let m = 0;
      picks.forEach((p) => {
        c.className = 'vd-tx' + (esLargo(p.x) ? ' lar' : '');
        c.children[1].textContent = nombreDe(p.x); c.children[2].textContent = digo(p.x, ahora);
        m = Math.max(m, c.offsetHeight);
      });
      c.remove();
      el.style.setProperty('--al', m + 'px');
    };
    return alMedir(el, mide);
  }, [picks, ahora]);
  const fondo = escena(liga, 'escena');
  return (
    <section className="vd-es" aria-label="En pantalla" ref={caja}>
      {fondo ? <img src={fondo} alt="" /> : null}
      <div className="an">
        <div className="vd-pa">
          <div className={'vd-sc' + (V.ok ? ' corre' : '')} ref={sc} data-suena={V.so ? '' : undefined}><button type="button" aria-label={'Ver entero: ' + nombreDe(x)} onClick={() => abrir(x)}><Mini x={x} grande lazy={false} sello={false} /></button>
            {V.src ? <iframe ref={V.marco} className="vd-ps" src={V.src} title="El video de la portada" tabIndex={-1} onLoad={V.alCargar} allow="autoplay; encrypted-media" /> : null}
          </div>
          <div className={'vd-tx' + (esLargo(x) ? ' lar' : '')} ref={T}>
            <p className="kk">{kk}</p>
            <Titulo x={x} />
            <p>{digo(x, ahora)}</p>
            <div className="vd-ve"><button type="button" className="bt" onClick={() => abrir(x)}>Verlo entero</button>
              {V.solo ? <button type="button" className={'vd-so' + (V.ok ? '' : ' no')} aria-hidden={!V.ok || undefined} tabIndex={V.ok ? undefined : -1} aria-label={V.so ? 'Quitarle el sonido' : 'Oír el video'} onClick={V.cambia}><Bocina mudo={!V.so} />{V.so ? null : <b>Con sonido</b>}</button> : null}</div>
          </div>
        </div>
        {picks.length > 1 ? (
          <div className="vd-cx"><div className="vd-ca" role="group" aria-label="Cambiar lo que está en pantalla">
            {picks.map((q, n) => <button type="button" key={q.x.i} aria-pressed={n === i} onClick={() => { setSel(n); setTomo(true); }}><Mini x={q.x} sello={false} /><b>{nombreDe(q.x)}</b></button>)}
          </div></div>
        ) : null}
        {puertas.length ? (
          <div className="vd-pu">{puertas.map((p) => (
            <button type="button" key={p.k} onClick={() => abrirCortos(p.f)}>
              <i aria-hidden="true">{p.xs.slice(0, 3).map((y) => <img key={y.i} src={'https://i.ytimg.com/vi/' + encodeURIComponent(y.i) + '/mqdefault.jpg'} alt="" loading="lazy" />)}</i>
              <span><b className="gr">{p.t}</b><span>{p.d}</span></span>
              <small>{mil(p.xs.length)}<i>cortos</i></small>
            </button>
          ))}</div>
        ) : null}
      </div>
    </section>
  );
}

// los minutazos: de quién es y cómo es
const MZ_NOM = /^(?:el )?minutazo (?:de )?/i;
const quienMz = (x) => {
  const p = partir(x.t);
  if (p.lados[0]) return p.lados[0].replace(MZ_NOM, '');
  if (x.gente.length === 1) return x.gente[0].n;
  const m = /minutazo de (.+?)(?: en | contra | con |$)/i.exec(x.t.replace(/^.*(?:tem[aá]tica|respuesta) - /i, 'minutazo de ').split('|')[0]);
  const u = /minutazo libre/i.test(x.t) ? x.t.split('|').pop() : m ? m[1] : nombreDe(x);
  return u.trim().slice(0, 26);
};
// «10 minutazos que…» y «Los mejores minutazos» son varios: van en Minutazos del buscador, no en esta lista de uno por rapero
const esUno = (x) => !/minutazos/i.test(x.t);
const comoMz = (x) => { const p = partir(x.t); return p.lados.length ? 'contra ' + p.lados.slice(1).join(' y ') : /tem[aá]tica/i.test(x.t) ? 'con temática' : /respuesta/i.test(x.t) ? 'de respuesta' : 'libre'; };
/** Dos listas, uno y uno */
const teje = (a, b) => { const o = []; for (let i = 0; i < Math.max(a.length, b.length); i++) { if (a[i]) o.push(a[i]); if (b[i]) o.push(b[i]); } return o; };
const limpioNom = (s) => String(s || '');

/** Una tira que se desliza de costado: se le va el fundido de la derecha al llegar al final */
function Tira({ className, children, ...resto }) {
  const ref = useRef(null);
  const [fin, setFin] = useState(false);
  const mide = () => { const el = ref.current; if (el) setFin(el.scrollLeft + el.clientWidth >= el.scrollWidth - 4); };
  useEffect(() => { mide(); });
  return <div className={'vd-des' + (fin ? ' fin' : '')}><div ref={ref} className={className} onScroll={mide} {...resto}>{children}</div></div>;
}

const PARTES = { finales: 'vdbu', minutazos: 'vdmi', cortos: 'vdco', tuyas: 'vdtu' };
/** Se entra con los videos ya puestos: sin esto «En pantalla» aparecía un segundo después y empujaba la página entera para abajo */
export const antes = () => faltaCatalogo();

export default function Videos({ liga, ruta, ir }) {
  usarCss('n-videos', css);
  usarCssAnotar();   // la barra de lo que suena es la de Eventos
  const cat = useCatalogo(liga);
  const mios = useMios();
  const angosta = useAngosta(640);
  const ahora = liga.ahora;
  const yo = liga.yo;
  const dc = quienMira().dc || null;
  const [q, setQ] = useState('');
  const [quien, setQuien] = useState('');
  const [ser, setSer] = useState('');
  const [tip, setTip] = useState('');
  const [ord, setOrd] = useState('n');
  const [pag, setPag] = useState(0);
  const [video, setVideo] = useState(null);
  const [cortos, setCortos] = useState(null);
  const [mz, setMz] = useState(0);
  const rodillo = useRef(null);
  useEffect(() => { document.title = 'Videos · Under Legends'; }, []);
  // lo de afuera entra solo, cuando lo de la Liga ya se ve
  const hayL = !!cat.liga;
  useEffect(() => { if (!hayL) return undefined; const r = setTimeout(cat.pedirFuera, 900); return () => clearTimeout(r); }, [hayL]); // eslint-disable-line react-hooks/exhaustive-deps

  const L = cat.liga || [];
  const todo = useMemo(() => (cat.fuera ? L.concat(cat.fuera) : L), [L, cat.fuera]);
  useEffect(() => { videosDe(todo); }, [todo]);
  const porId = useMemo(() => { const m = {}; todo.forEach((x) => { m[x.i] = x; }); return m; }, [todo]);
  const cortosL = useMemo(() => L.filter((x) => x.co), [L]);
  const largos = useMemo(() => L.filter((x) => !x.co), [L]);

  // ── abrir ──
  const cortosTodos = useMemo(() => cortosL.concat((cat.fuera || []).filter((x) => x.co)), [cortosL, cat.fuera]);
  const nomSv = (s) => limpioNom((liga.svs[s] && liga.svs[s].nombre) || (liga.tambien[s] && liga.tambien[s].nombre) || siglaDe(s));
  // lo que sigue, con su porqué: del mismo evento, de quien rapea, del mismo canal
  const lasQueSiguen = (x) => {
    const u = new Set([x.i]), o = [], ev = eventoDe(x);
    const pool = todo.filter((y) => !y.co && y.fuera === x.fuera && !mios.menos.has(y.canal));
    const mete = (l, m) => l.forEach((y) => { if (!u.has(y.i) && o.length < 6) { u.add(y.i); o.push([y, m(y)]); } });
    const gs = x.ks.slice().sort().join();
    if (ev && !x.mz) mete(pool.filter((y) => y.canal === x.canal && eventoDe(y) === ev).slice(0, 3), (y) => (gs && y.ks.slice().sort().join() === gs ? 'De esta misma batalla' : 'Del mismo evento'));
    x.gente.forEach((g) => mete(pool.filter((y) => y.ks.includes(g.k)).slice(0, 2), () => 'Otra de ' + g.n));
    const de = (y) => 'De ' + (y.sv && !y.fuera ? nomSv(y.sv) : y.canal);
    mete(pool.filter((y) => y.canal === x.canal && y.mz === x.mz), de);
    mete(pool.filter((y) => y.mz === x.mz), de);
    return o;
  };
  const abrirCorto = (x, f = '', lista = null) => {
    const base = (lista || []).filter((y) => y.co), r = cortosTodos.filter((y) => deFuente(y, f) && !mios.menos.has(y.canal));
    const xs = [...new Set((base.some((y) => y.i === x.i) ? base : [x]).concat(r))];
    setVideo(null);
    setCortos({ xs, i: xs.findIndex((y) => y.i === x.i), f });
  };
  const abrir = (x, lista) => {
    if (x.co) { abrirCorto(x, '', Array.isArray(lista) ? lista : null); return; }
    const l = (Array.isArray(lista) ? lista : []).filter((y) => !y.co), n = l.findIndex((y) => y.i === x.i);
    setCortos(null);
    setVideo({ x, cola: lasQueSiguen(x), i: n, n: n >= 0 ? l.length : 0 });
  };
  const abrirCortos = (f = '') => { const x = cortosTodos.find((y) => deFuente(y, f)); if (x) abrirCorto(x, f); };
  const otraFuente = (f) => setCortos((c) => {
    if (!c) return c;
    const x = c.xs[c.i], r = cortosTodos.filter((y) => deFuente(y, f)), xs = deFuente(x, f) ? [...new Set([x].concat(r))] : r;
    return xs.length ? { xs, i: 0, f } : c;
  });
  const pedido = PARTES[ruta.partes[0]] ? '' : ruta.partes[0] || '';
  const cerrarVideo = () => { setVideo(null); if (pedido) ir('videos'); };
  const cerrarCortos = () => { setCortos(null); if (pedido) ir('videos'); };
  // «atrás» cierra el video o el corto: uno solo para los dos. Con el link directo de un video no: ahí «atrás» vuelve a donde estabas
  useAtras(!!(video || cortos) && !pedido, () => { setVideo(null); setCortos(null); });

  // un link directo a un video: se abre al llegar el catálogo, mudo (nadie lo tocó). Si no es de la Liga, se busca afuera
  const abierto = useRef('');
  useEffect(() => {
    if (!pedido || abierto.current === pedido || !cat.liga) return;
    const x = porId[pedido];
    if (!x) { if (!cat.fuera) cat.pedirFuera(); return; }
    abierto.current = pedido;
    if (x.co) { abrirCorto(x); setCortos((c) => Object.assign({}, c, { solo: true })); }
    else setVideo({ x, cola: lasQueSiguen(x), solo: true });
  }, [pedido, cat.liga, cat.fuera]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── 1. en pantalla ──
  const picks = useMemo(() => {
    const out = [], ya = new Set(), canales = new Set();
    const pon = (x, kk) => { if (x && !ya.has(x.i) && out.length < 5) { ya.add(x.i); canales.add(x.canal); out.push({ x, kk }); } };
    pon(largos[0], 'Lo más nuevo');
    pon(largos.find((x) => x.r === 7 && !ya.has(x.i)), 'Una final');
    pon(largos.find((x) => x.mz && !ya.has(x.i)), 'Un minutazo');
    largos.forEach((x) => { if (!canales.has(x.canal)) pon(x, x.sv && liga.svs[x.sv] ? 'De ' + (liga.svs[x.sv].nombre || x.canal) : 'De ' + x.canal); });
    largos.forEach((x) => pon(x, 'Para ver hoy'));
    return out;
  }, [largos, liga]);

  const puertas = useMemo(() => [
    { k: 't', f: '', t: 'Ver cortos', d: 'Uno tras otro', xs: cortosTodos },
    { k: 'ul', f: 'ul', t: 'Los nuestros', d: 'De Under Legends', xs: cortosTodos.filter((x) => x.nuestro) },
    { k: 'ot', f: 'ot', t: 'Otros canales', d: 'De los servidores', xs: cortosTodos.filter((x) => !x.nuestro) },
  ].filter((p) => p.xs.length), [cortosTodos]);

  // ── 2. el buscador ──
  const texto = llano(q);
  const crew = yo ? liga.crewDe(yo) : null;
  const crewK = useMemo(() => new Set(((crew && crew.gente) || []).map((n) => (liga.fila(n) || {}).k).filter((k) => k && (!yo || k !== yo.k))), [crew, liga, yo]);
  const pocos = useMemo(() => { const n = {}; L.forEach((x) => { if (x.sv) n[x.sv] = (n[x.sv] || 0) + 1; }); return Object.keys(n).sort((a, b) => n[b] - n[a]); }, [L]);
  const mas = pocos.length > 12 ? pocos.slice(11) : [];
  const enSv = (x, s) => (s === 'mas' ? !x.fuera && mas.includes(x.sv) : esServidor(x, s));
  const deQuien = (x) => !quien || (quien === 'ul' ? x.nuestro : quien === 'sig' ? x.ks.some((k) => liga.sigo(k)) : quien === 'crew' ? x.ks.some((k) => crewK.has(k)) : quien === 'gua' ? mios.guardados.has(x.i)
    : quien === 'vis' ? mios.vistos.has(x.i) : x.ks.includes(quien));
  const base = useMemo(() => todo.filter((x) => deQuien(x) && pasaTexto(x, texto)), [todo, quien, texto, mios.guardados.size, mios.vistos.size]); // eslint-disable-line react-hooks/exhaustive-deps
  const lista = useMemo(() => { const l = base.filter((x) => enSv(x, ser) && esTipo(x, tip)); const v = ord === 'a' ? l.slice().sort((a, b) => (a.f || '9').localeCompare(b.f || '9')) : l; return ser ? v : teje(v.filter((x) => !x.fuera), v.filter((x) => x.fuera)); }, [base, ser, tip, ord]); // eslint-disable-line react-hooks/exhaustive-deps
  const P = angosta ? 8 : 9;
  const paginas = Math.max(1, Math.ceil(lista.length / P));
  const pg = Math.min(pag, paginas - 1);
  const filtra = (f) => (v) => { f(v); setPag(0); };
  const hayFiltro = !!(texto || quien || ser || tip);
  const limpiar = () => { setQ(''); setQuien(''); setSer(''); setTip(''); setPag(0); };

  // quiénes: lo tuyo primero, después los que más salen en lo que se está mirando
  const afuera = buscaAfuera(ser);
  const gente = useMemo(() => {
    const a = genteDe(L, 16), b = genteDe(cat.fuera || [], 16);
    return afuera ? b : ser ? a : teje(a.slice(0, 10), b.filter((g) => !a.some((x) => x[0] === g[0])).slice(0, 8));
  }, [afuera, ser, cat.fuera, L]);
  const nQ = (f) => todo.filter(f).length;
  const chips = [
    nQ((x) => x.nuestro) ? ['ul', 'Los nuestros', nQ((x) => x.nuestro), null, 'ul'] : null,
    yo && nQ((x) => x.ks.includes(yo.k)) ? [yo.k, 'Tú', nQ((x) => x.ks.includes(yo.k)), yo.k] : null,
    crewK.size && nQ((x) => x.ks.some((k) => crewK.has(k))) ? ['crew', 'Tu crew', nQ((x) => x.ks.some((k) => crewK.has(k))), [...crewK][0]] : null,
    yo && nQ((x) => x.ks.some((k) => liga.sigo(k))) ? ['sig', 'A quién sigues', nQ((x) => x.ks.some((k) => liga.sigo(k)))] : null,
    nQ((x) => mios.guardados.has(x.i)) ? ['gua', 'Guardados', nQ((x) => mios.guardados.has(x.i))] : null,
    nQ((x) => mios.vistos.has(x.i)) ? ['vis', 'Vistos', nQ((x) => mios.vistos.has(x.i))] : null,
  ].filter(Boolean).concat(gente.filter((g) => !yo || g[0] !== yo.k).map((g) => [g[0], g[1], g[2], null]));
  const nombreQuien = () => { const c = chips.find((x) => x[0] === quien); return c ? (yo && quien === yo.k ? 'ti' : c[1]) : ''; };

  // servidores: cada uno cuenta con lo demás ya elegido; el que quedaría en cero se apaga, no desaparece
  const bs = useMemo(() => base.filter((x) => esTipo(x, tip)), [base, tip]);
  const svs = mas.length ? pocos.slice(0, 11) : pocos;
  const canales = useMemo(() => { const n = {}; (cat.fuera || []).forEach((x) => { n[x.canal] = (n[x.canal] || 0) + 1; }); return Object.keys(n).sort((a, b) => n[b] - n[a]).slice(0, 6); }, [cat.fuera]);
  const cuenta = (s) => bs.filter((x) => enSv(x, s)).length;
  const filaSv = (k, n, ico, c) => (
    <button type="button" key={k || 'todo'} aria-pressed={ser === k} disabled={c === 0 && ser !== k} onClick={() => { if (buscaAfuera(k)) cat.pedirFuera(); filtra(setSer)(k); }}>
      {ico}<span>{n}</span><small>{c == null ? '' : mil(c)}</small>
    </button>
  );

  // resultados: siempre la misma cantidad de lugares. Si sobran, se llenan con algo parecido y se dice
  const visibles = lista.slice(pg * P, pg * P + P);
  const relleno = useMemo(() => {
    if (visibles.length >= P || !cat.liga) return [];
    const ya = new Set(lista.map((x) => x.i));
    const g = new Set(lista.reduce((a, x) => a.concat(x.ks), []));
    const pool = (afuera ? cat.fuera || [] : L).filter((x) => !ya.has(x.i));
    const cerca = lista.length ? pool.filter((x) => x.ks.some((k) => g.has(k) && k !== quien)) : [];
    return cerca.concat(pool.filter((x) => !cerca.includes(x))).slice(0, P - visibles.length);
  }, [visibles.length, lista, P, afuera, cat.fuera, cat.liga, L, quien]);
  const dice = [texto ? 'con «' + q.trim() + '»' : '', quien ? (quien === 'gua' ? 'guardados' : quien === 'vis' ? 'ya vistos' : quien === 'crew' ? 'de tu crew' : quien === 'sig' ? 'de quien sigues' : quien === 'ul' ? 'de Under Legends' : 'de ' + nombreQuien()) : '',
    ser ? (ser === 'mas' ? 'en otros servidores' : ser === 'l' ? 'de la Liga' : ser === 'a' ? 'fuera de la Liga' : ser === 'pr' ? 'con gente Pro' : ser === 'un' ? 'del under de afuera' : ser[0] === '@' ? 'de ' + ser.slice(1) : 'en ' + nomSv(ser)) : ''].filter(Boolean).join(' ');
  const estado = !cat.liga ? (cat.fallo ? 'No pude traer los videos. Prueba de nuevo en un rato.' : 'Cargando los videos')
    : afuera && cat.cargandoFuera ? 'Buscando afuera de la Liga'
      : lista.length ? mil(lista.length) + ' ' + (lista.length === 1 ? 'video' : 'videos') + (dice ? ' ' + dice : '')
        : <><b>No hay nada{dice ? ' ' + dice : ''}.</b>{relleno.length ? ' Mientras, mira esto.' : ''}</>;

  // ── 4. minutazos ──
  const minutazos = useMemo(() => teje(largos.filter((x) => x.mz && esUno(x) && !x.nuestro), largos.filter((x) => x.mz && esUno(x) && x.nuestro)).slice(0, 7), [largos]);
  const mzx = minutazos[Math.min(mz, minutazos.length - 1)];

  const fila = cortosL.slice(0, 14);
  const mueve = (d) => { const el = rodillo.current; if (el) el.scrollBy({ left: d * Math.max(240, el.clientWidth * 0.8), behavior: quieto() ? 'auto' : 'smooth' }); };
  const nF = (cat.fuera || []).length;
  const total = !cat.liga ? '' : nF ? mil(L.length + nF) + ' videos: ' + mil(L.length) + ' de la Liga y ' + mil(nF) + ' de afuera' : mil(L.length) + ' videos de la Liga';
  // `#/videos/cortos` y las otras tres bajan a su parte; «finales» deja puesto el filtro
  useBajarA('videos', PARTES, (p) => { setVideo(null); setCortos(null); if (p === 'finales') { limpiar(); setTip('f'); } });
  const alSv = (s) => { limpiar(); setSer(s); setTimeout(() => bajarA('vdbu'), 60); };
  // las flechas de los cortos se apagan en las puntas
  const [punta, setPunta] = useState([true, false]);
  const midePunta = () => { const el = rodillo.current; if (el) { const a = el.scrollLeft < 9, b = el.scrollLeft + el.clientWidth > el.scrollWidth - 9; setPunta((p) => (p[0] === a && p[1] === b ? p : [a, b])); } };
  useEffect(() => trasAcomodar(rodillo.current, midePunta), [fila.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const ponRodillo = useCallback((el) => { rodillo.current = el; if (el) trasAcomodar(el, midePunta); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <main className="vd" id="vdm">
      <h1 className="ocu">Videos</h1>
      <div className="vd-fj"><div className="an">
        <form role="search" onSubmit={(e) => { e.preventDefault(); bajarA('vdbu'); }}>
          <label className="ocu" htmlFor="vdin">Busca un rapero, un evento o un servidor</label>
          <input id="vdin" className="vd-in" type="text" inputMode="search" enterKeyHint="search" autoComplete="off" placeholder="Rapero, evento o servidor" value={q}
            onChange={(e) => { setQ(e.target.value); setQuien(''); setPag(0); }} />
          {q ? <button type="button" className="vd-bx" aria-label="Borrar lo escrito" onClick={() => { setQ(''); setPag(0); }}><Equis /></button> : null}
          {q ? <button type="submit" className="vd-va" disabled={!lista.length}>{lista.length ? <>Ver {mil(lista.length)}<span className="vd-lg">{lista.length === 1 ? ' video' : ' videos'}</span></> : 'Nada'}</button> : null}
        </form>
      </div></div>

      {picks.length ? <EnPantalla liga={liga} picks={picks} abrir={abrir} ahora={ahora} puertas={puertas} abrirCortos={abrirCortos} tapado={!!(video || cortos)} /> : null}

      <section className="vd-bu" id="vdbu" aria-labelledby="vdb1"><div className="an">
        <div className="vd-ba">
          <div><h2 className="gr" id="vdb1">{yo ? 'Busca tu batalla o la de quien sea' : 'Busca una batalla'}</h2><p className="vd-tot">{total}</p></div>
        </div>
        {chips.length ? (
          <Tira className="vd-no" role="group" aria-label="De quién">
            {chips.map(([k, n, c, cara, ul]) => (
              <button type="button" key={k} aria-pressed={quien === k} onClick={() => filtra(setQuien)(quien === k ? '' : k)}>
                {ul ? <img src="/ul-blanco.png" alt="" /> : cara ? <Cara k={cara} n={n} t={46} /> : null}{n}<small>{mil(c)}</small>
              </button>
            ))}
          </Tira>
        ) : null}
        <div className="vd-cu">
          <Tira className="vd-sv" role="group" aria-label="Servidor">
            {filaSv('', 'Todo', <i><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg></i>, bs.length)}
            {filaSv('l', 'Toda la Liga', <Foto src={(liga.d.r2 || '') + '/web/k-liga.webp'} />, cuenta('l'))}
            {svs.map((s) => filaSv(s, nomSv(s), <Escudo sv={s} t={36} />, cuenta(s)))}
            {mas.length ? filaSv('mas', 'Otros ' + mas.length + ' servidores', <i>+</i>, cuenta('mas')) : null}
            <p className="vd-fu">Fuera de la Liga</p>
            {filaSv('a', 'Todo lo de afuera', <i>+</i>, cat.fuera ? cuenta('a') : null)}
            {cat.fuera && cat.fuera.some((x) => x.pro) ? [filaSv('pr', 'Pro', <i>PRO</i>, cuenta('pr')), filaSv('un', 'Under', <i>UN</i>, cuenta('un'))] : null}
            {canales.map((c) => filaSv('@' + c, c, <i className="ca">{c.replace(/^(Los|La|El) /, '')[0]}</i>, cuenta('@' + c)))}
          </Tira>
          <div>
            <div className="vd-fi">
              <Tira className="vd-ti" role="group" aria-label="Qué quieres ver">
                {TIPOS.map(([k, n]) => {
                  const c = base.filter((x) => enSv(x, ser) && esTipo(x, k)).length;
                  return <button type="button" key={k} aria-pressed={tip === k} disabled={!c && tip !== k} onClick={() => filtra(setTip)(k)}>{n}<small>{mil(c)}</small></button>;
                })}
              </Tira>
              <div className="vd-or" role="group" aria-label="Orden">
                <button type="button" aria-pressed={ord === 'n'} onClick={() => filtra(setOrd)('n')}>Nuevos</button>
                <button type="button" aria-pressed={ord === 'a'} onClick={() => filtra(setOrd)('a')}>Antiguos</button>
              </div>
            </div>
            <p className="vd-st" role="status"><span>{estado}</span>{hayFiltro ? <span className="vd-sl">{tip === 'c' && lista.length ? <button type="button" className="lk" onClick={() => abrir(lista[0], lista)}>Verlos seguidos</button> : null}<button type="button" className="lk" onClick={limpiar}>Quitar filtros</button></span> : null}</p>
            <ul className="vd-gr">
              {visibles.map((x) => <li key={x.i}><Carta x={x} visto={mios.vistos.has(x.i)} ahora={ahora} abrir={(y) => abrir(y, lista)} /></li>)}
              {relleno.map((x) => <li key={x.i}><Carta x={x} visto={mios.vistos.has(x.i)} ahora={ahora} z={'También: ' + subDe(x, ahora)} abrir={(y) => abrir(y)} /></li>)}
            </ul>
            <div className="vd-pg">
              <button type="button" aria-label="Página anterior" disabled={pg <= 0} onClick={() => setPag(pg - 1)}><Flecha d={IZQ} /></button>
              <span>{pg + 1} de {mil(paginas)}</span>
              <button type="button" aria-label="Página siguiente" disabled={pg >= paginas - 1} onClick={() => setPag(pg + 1)}><Flecha d={DER} /></button>
            </div>
          </div>
        </div>
      </div></section>

      <PorPartes primero={0}>
      {fila.length ? (
        <section className="vd-co" id="vdco" aria-labelledby="vdc1">
          <div className="an vd-cb">
            <div><h2 className="gr" id="vdc1">Cortos</h2><p>Lo mejor de una batalla, en vertical y al grano.</p></div>
            <button type="button" className="bt" onClick={() => abrirCortos('')}>Verlos seguidos</button>
            <div className="vd-fl">
              <button type="button" aria-label="Cortos anteriores" disabled={punta[0]} onClick={() => mueve(-1)}><Flecha d={IZQ} /></button>
              <button type="button" aria-label="Más cortos" disabled={punta[1]} onClick={() => mueve(1)}><Flecha d={DER} /></button>
            </div>
          </div>
          <div className="vd-ro" ref={ponRodillo} role="group" aria-label="Cortos" tabIndex={0} onScroll={midePunta}>
            {fila.map((x) => (
              <button type="button" key={x.i} onClick={() => abrirCorto(x, '', fila)}>
                <Mini x={x} alta sello={false} /><b>{nombreDe(x)}</b><small>{[RONDAS[x.r], x.sv ? siglaDe(x.sv) : x.canal].filter(Boolean).join(', ')}</small>
              </button>
            ))}
            <button type="button" className="mas" onClick={() => { limpiar(); setTip('c'); bajarA('vdbu'); }}><span className="gr">Todos los cortos</span><i>Son {mil(cortosTodos.length)}</i></button>
          </div>
        </section>
      ) : null}

      {mzx ? (
        <section className="vd-mi" id="vdmi" aria-labelledby="vdm1"><div className="an vd-mg">
          <div>
            <h2 className="gr" id="vdm1">Un minuto, sin parar</h2>
            <p>Eso es un minutazo: sesenta segundos y nadie te corta.</p>
            <div className="vd-ml" role="group" aria-label="Elige un minutazo">
              {minutazos.map((x, n) => <button type="button" key={x.i} aria-pressed={x === mzx} onClick={() => setMz(n)}>{quienMz(x)}<small>{comoMz(x)}</small></button>)}
            </div>
            <button type="button" className="lk" onClick={() => { limpiar(); setTip('m'); bajarA('vdbu'); }}>Ver todos, con las mejores rimas</button>
          </div>
          <div className="vd-mv"><button type="button" aria-label={'Ver el minutazo de ' + quienMz(mzx)} onClick={() => abrir(mzx, minutazos)}><Mini x={mzx} grande sello={false} /></button></div>
        </div></section>
      ) : null}

      <Tuyas liga={liga} ir={ir} />
      <Suma dc={dc} sumadas={cat.sumadas} />
      </PorPartes>

      <VentanaVideo v={video} mios={mios} ahora={ahora} alCerrar={cerrarVideo} abrir={(y) => abrir(y)} alSv={alSv} />
      <VentanaCortos c={cortos} todo={todo} mios={mios} ahora={ahora} alCerrar={cerrarCortos} fuente={otraFuente} abrir={(y, f) => (y.co ? abrirCorto(y, f || '') : abrir(y))} alSv={alSv} mover={(i) => setCortos((c) => (c ? Object.assign({}, c, { i }) : c))} ir={ir} />
      <BarraSonando alTitulo={(ll) => ir('llave/' + encodeURIComponent(ll))} />
    </main>
  );
}
