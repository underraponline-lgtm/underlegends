// La Guía: explica la Liga por temas, con un buscador que encuentra en todo. Sin examen.
// Las clases y los ids son los de la maqueta; su CSS es `guia_maq.css` (lo escribe el generador) y lo nuestro va en `guia.css`.
//
// ⚠️ Nada se abre empujando la página: cada respuesta sale en un cuadro que ya tiene su lugar. En el celular se ve un tema
// a la vez, y la respuesta ocupa el lugar de la lista.
// ⚠️ Los números (puntos, rangos, pesos, requisitos, buscados) salen de la Liga. Los textos, de `guia_textos.jsx`.
import { useEffect, useMemo, useRef, useState } from 'react';
import { usarCss } from '../../css.js';
import maq from './guia_maq.css?inline';
import css from './guia.css?inline';
import { aQuienSigo, quienMira } from '../../liga.js';
import { EMPIEZA } from './guia_textos.jsx';
import { Dibujo, PARTES, armarTodo, buscar, destino, hacerIndice, marca, quienCon, rico } from './guia_util.jsx';
import { Busca, Organizar, Paginas, Puntos, Tags, Tarjetas } from './guia_temas.jsx';
import { Rangos } from './guia_rangos.jsx';
import { Semana } from './guia_semana.jsx';
import { usePerfilesLiga } from './eventos_util.jsx';
import { pedirToques } from '../toques.js';

const W = typeof window !== 'undefined' ? window : {};
const mq = (q) => !!(W.matchMedia && W.matchMedia(q).matches);
const quieto = () => mq('(prefers-reduced-motion:reduce)');
// los links de la Guía de hoy (`#/guia/<parte>`) siguen abriendo su tema
const VIEJAS = { basico: 'empieza', aprende: 'empieza', empezar: 'empieza', mw: 'busca', palabras: 'empieza', preguntas: 'empieza', org: 'organizar' };
const ulaya = () => W.dispatchEvent(new Event('lg:ulaya'));

/** Los TAG de cada quien (`/api/tags`), para decir cuánta gente tiene cada uno */
function useTags() {
  const [t, setT] = useState(null);
  useEffect(() => {
    let vivo = true;
    fetch('/api/tags').then((r) => (r.ok ? r.json() : null)).then((d) => { if (vivo && d && d.de) setT(d.de); }).catch(() => {});
    return () => { vivo = false; };
  }, []);
  return t;
}
/** ¿Es un celular? Ahí se ve un tema a la vez */
function useCel() {
  const [c, setC] = useState(() => mq('(max-width:740px)'));
  useEffect(() => {
    const m = W.matchMedia('(max-width:740px)'), f = () => setC(m.matches);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);
  return c;
}

// ── arriba: el buscador, la lista y la respuesta ──
function Arriba({ liga, irA }) {
  const { todo, nPreg, nPal } = useMemo(() => armarTodo(liga), [liga]);
  const indice = useMemo(() => hacerIndice(todo), [todo]);
  const [q, setQ] = useState('');
  const [lista, setLista] = useState('p');
  const [elegida, setElegida] = useState(null);
  const [abierta, setAbierta] = useState(false);
  const [todas, setTodas] = useState(false);
  const caja = useRef(null), volver = useRef(null), ul = useRef(null), txt = useRef(null);
  const res = useMemo(() => buscar(todo, indice, q), [todo, indice, q]);
  const L = res || (lista === 'p' ? todo.slice(0, nPreg) : todo.slice(nPreg, nPal));
  const x = (elegida != null && todo[elegida]) || (res && res[0]) || (lista === 'p' ? todo[0] : todo[nPreg]);
  useEffect(() => { if (ul.current) ul.current.scrollTop = 0; }, [q, lista]);
  useEffect(() => { if (txt.current) txt.current.scrollTop = 0; }, [x]);
  const elige = (it, foco) => {
    setElegida(todo.indexOf(it));
    setAbierta(true);
    if (foco && W.innerWidth < 900) setTimeout(() => { if (volver.current) volver.current.focus({ preventScroll: true }); }, 0);
  };
  const cierra = () => { setAbierta(false); setTimeout(() => { const b = ul.current && ul.current.querySelector('[aria-pressed=true]'); if (b) b.focus({ preventScroll: true }); }, 0); };
  const escribe = (v) => { setQ(v); setElegida(null); setAbierta(false); };
  const cambia = (l) => { setLista(l); setElegida(null); };
  const input = useRef(null);
  const r2 = liga.d.r2 ? liga.d.r2 + '/web/' : '';
  return (
    <section className="gu-h">{r2 ? <img className="gu-fo" src={r2 + 'ia-libreta.webp'} alt="" /> : null}<div className="an" ref={caja}>
      <h1 className="gr">¿Qué quieres saber?</h1><p className="gu-hp">Under Legends es la liga online de batallas de rap en español.</p>
      <form className="gu-bu" id="gubu" role="search" onSubmit={(e) => { e.preventDefault(); if (res && res.length) { elige(res[0]); if (input.current) input.current.blur(); } }}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 21 21" /></svg>
        <input id="guq" ref={input} type="search" autoComplete="off" enterKeyHint="search" placeholder="Escribe: rango, tarjeta, puntos…" aria-label="Busca en toda la Guía" value={q} onChange={(e) => escribe(e.target.value)} />
        <button type="button" id="gubx" hidden={!q} onClick={() => { escribe(''); if (input.current) input.current.focus(); }}>Borrar</button>
      </form>
      <div className={'gu-du' + (abierta ? ' ab' : '') + (todas ? ' tod' : '')} id="gudu">
        <div className="gu-li2">
          <div className="gu-qt" id="guqt" role="group" aria-label="Qué lista ver" hidden={!!res}>
            <button type="button" data-ql="p" aria-pressed={lista === 'p'} onClick={() => cambia('p')}>Lo más preguntado</button><button type="button" data-ql="w" aria-pressed={lista === 'w'} onClick={() => cambia('w')}>Qué significa</button>
          </div>
          <p className="gu-qn" id="guqn" role="status" hidden={!res}>{res ? <b>{res.length === 30 ? 'Los 30 más parecidos' : res.length === 1 ? 'Una respuesta' : res.length ? res.length + ' respuestas' : 'No está «' + q.trim() + '»'}</b> : null}</p>
          <ul id="gulq" ref={ul}>{L.length ? L.map((it) => (
            <li key={it.tipo + it.t + (it.s || '')}><button type="button" aria-pressed={it === x} onClick={() => elige(it, true)}><span>{res ? marca(it.t, q) : it.t}</span>{res ? <small>{it.tipo}</small> : null}</button></li>
          )) : <li className="gu-qv">Prueba con menos letras o con otra palabra. <button type="button" className="lk" id="guqu" onClick={ulaya}>Pregúntale a ULAYA</button></li>}</ul>
          {todas ? null : <button type="button" id="gumas" onClick={() => setTodas(true)}>Ver todas las preguntas</button>}
        </div>
        <article className="gu-re" id="gure" aria-live="polite">{x ? <>
          <button type="button" className="lk gu-vo" id="guvo" ref={volver} onClick={cierra}>Volver a la lista</button>
          <div className="gu-rv"><Dibujo v={x.v} liga={liga} /></div>
          <div className="gu-rt" tabIndex={0} role="group" aria-label="Respuesta" ref={txt}><h2 className="gr">{x.t}</h2><p>{rico(x.x)}</p>{destino(x.d) && x.b ? <button type="button" className="bt n k" onClick={() => irA(x)}>{x.b}</button> : null}</div>
        </> : null}</article>
      </div>
    </div></section>
  );
}

// ── empieza aquí: cinco pasos, con los tuyos marcados ──
function Empieza({ liga, dc, ir }) {
  const [ver, setVer] = useState(false);
  const yo = liga.yo;
  let campana = false;
  try { campana = !!localStorage.getItem('campana:activada'); } catch (e) { campana = false; }
  let sigo = 0;
  try { const s = aQuienSigo(); sigo = s ? (s.size != null ? s.size : s.length || 0) : 0; } catch (e) { sigo = 0; }
  const hechas = [!!(dc && dc.id), !!(dc && dc.clave), !!(yo && liga.cartaUrl(yo.k, 'temporada')), campana, sigo > 0];
  const h = hechas.filter(Boolean).length, ahora = hechas.indexOf(false), li = h === 5 && !ver;
  const A = [() => { if (W.urlLogin) location.href = W.urlLogin('s'); }, () => ir('cuenta/verificar'), () => ir('pase'), () => ir('avisos'), () => ir('ranking')];
  const foto = (c) => { const k = quienCon(liga, c); const u = k ? liga.cartaUrl(k, c) : ''; return u ? <img src={u} alt="" loading="lazy" /> : null; };
  return (
    <>
      <div className="gu-t"><h2 className="gr" id="guemh">{h === 5 ? 'Los cinco pasos, hechos' : h ? 'Empezaste: ' + h + ' de 5' : 'Empieza aquí'}</h2>
        <p id="guemp">{h === 5 ? <button type="button" className="lk" id="guev" aria-expanded={ver} onClick={() => setVer((v) => !v)}>{ver ? 'Ocultar los pasos' : 'Volver a verlos'}</button> : h ? 'Ninguno te pide competir.' : 'Cinco pasos, y ninguno te pide competir.'}</p></div>
      <ol className="gu-pa" id="gupa" hidden={li}>{EMPIEZA.map(([t, x, b], i) => (
        <li key={t} className={hechas[i] ? 'ya' : i === ahora ? 'si' : undefined}><b className="gr">{i + 1}</b><h3 className="gr">{t}</h3><p>{x}</p>{i === 1 ? foto('servidor') : i === 2 ? foto('temporada') : null}
          {hechas[i] ? <span className="gu-ok">Hecho</span> : <button type="button" className={i === ahora ? 'bt n' : 'lk'} onClick={A[i]}>{b}</button>}</li>
      ))}</ol>
      <p className="gu-ycom"><b>¿Y competir?</b> Cuando quieras: con una participación ya estás en el ranking. <button type="button" className="lk" onClick={() => { pedirToques(); ir(''); }}>Ver el tutorial corto, 1 minuto</button></p>
    </>
  );
}

const TEMAS = {
  empieza: ['gu-a', Empieza], tarjetas: ['gu-n', Tarjetas, 'ia-plaza'], puntos: ['gu-v', Puntos], rangos: ['gu-n gu-k', Rangos], semana: ['gu-n gu-se', Semana, 'ia-mercado'],
  busca: ['gu-m', Busca], tags: ['gu-n gu-tg', Tags], paginas: ['gu-b gu-pp', Paginas], organizar: ['gu-v gu-or', Organizar],
};

export default function Guia({ liga, ruta, ir }) {
  usarCss('n-guia-maq', maq);
  usarCss('n-guia', css);
  const dc = quienMira().dc || null;
  const P = usePerfilesLiga(), tags = useTags(), cel = useCel();
  const parte = VIEJAS[ruta.partes[0]] || (TEMAS[ruta.partes[0]] ? ruta.partes[0] : '');
  const [tema, setTema] = useState(parte || 'empieza');   // el que se ve en el celular
  const [mira, setMira] = useState('');                    // el que se está leyendo en la computadora
  const [pide, setPide] = useState(null);                  // lo que pidió una respuesta del buscador
  const caja = useRef(null), indice = useRef(null);
  const raiz = () => caja.current && caja.current.getRootNode();
  const altos = () => { const r = raiz(), c = r && r.querySelector('.cab'); return [c ? c.offsetHeight : 0, indice.current ? indice.current.offsetHeight : 0]; };
  const baja = (id) => {
    const r = raiz(), el = r && r.getElementById ? r.getElementById(id) : null;
    if (!el) return;
    const [a, b] = altos();
    W.scrollTo({ top: el.getBoundingClientRect().top + W.scrollY - (el.tagName === 'SECTION' ? a + b - 2 : a + b + 18), behavior: quieto() ? 'auto' : 'smooth' });
  };
  const irParte = (id, ancla) => { setTema(id); setTimeout(() => baja(ancla || 'g-' + id), 30); };
  // en el celular, cambiar de tema no mueve la página si el índice todavía no llegó arriba
  const cambia = (id) => {
    if (!cel) { baja('g-' + id); return; }
    setTema(id);
    setTimeout(() => { const [a, b] = altos(), n = indice.current, s = raiz().getElementById('g-' + id); if (s && n.getBoundingClientRect().top <= a + 2) W.scrollTo({ top: s.getBoundingClientRect().top + W.scrollY - a - b + 2, behavior: 'instant' }); }, 0);
  };
  const irA = (x) => {
    const d = destino(x.d);
    if (!d) return;
    if (d.parte) { if (x.s != null) setPide({ p: d.parte, v: x.s, t: Date.now() }); irParte(d.parte, x.d); }
    else if (d.ruta) ir(d.ruta);
    else if (d.href) location.href = d.href;
    else if (d.ulaya) ulaya();
  };
  useEffect(() => { if (parte) irParte(parte); }, [parte]); // eslint-disable-line react-hooks/exhaustive-deps
  // qué tema se está leyendo
  useEffect(() => {
    if (cel || !caja.current) return undefined;
    const S = Array.from(caja.current.querySelectorAll('section[id^=g-]'));
    const io = new IntersectionObserver((L) => L.forEach((x) => { if (x.isIntersecting) setMira(x.target.id.slice(2)); }), { rootMargin: '-30% 0px -65%' });
    S.forEach((s) => io.observe(s));
    let rf = 0;
    const f = () => { if (!rf) rf = requestAnimationFrame(() => { rf = 0; if (S[0] && S[0].getBoundingClientRect().top > W.innerHeight * 0.35) setMira(''); }); };
    W.addEventListener('scroll', f, { passive: true });
    return () => { io.disconnect(); W.removeEventListener('scroll', f); cancelAnimationFrame(rf); };
  }, [cel]);
  const on = cel ? tema : mira;
  useEffect(() => {
    const p = indice.current && indice.current.firstElementChild, b = p && p.querySelector('.on');
    if (p) p.scrollTo({ left: b ? b.offsetLeft - p.clientWidth / 2 + b.offsetWidth / 2 : 0, behavior: quieto() ? 'auto' : 'smooth' });
  }, [on]);
  const sigue = PARTES[PARTES.findIndex((p) => p[0] === tema) + 1] || PARTES[0];
  const r2 = liga.d.r2 ? liga.d.r2 + '/web/' : '';
  const va = (r) => (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); ir(r); };
  return (
    <main className="gu" id="gum" ref={caja} tabIndex={-1}>
      <nav className="vol" id="guvl" aria-label="Dónde estás"><div className="an">
        <a className="gr" href="#/" aria-label="Volver a Lobby" onClick={va('')}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" aria-hidden="true"><path d="M21 12H4M11 4.5 3.5 12 11 19.5" /></svg><span>Lobby</span></a>
        <b className="gr" aria-current="page">Guía</b><a className="gr" href="#/cambios" onClick={va('cambios')}>Changelog</a>
      </div></nav>
      <div className="gu-pg gu-gu">
        <Arriba liga={liga} irA={irA} />
        <nav className="gu-ix" aria-label="Partes de la Guía" ref={indice}><div className="an" id="guix">
          {PARTES.map(([id, n]) => <button key={id} type="button" className={id === on ? 'on' : undefined} aria-current={id === on ? 'true' : undefined} onClick={() => cambia(id)}>{n}</button>)}
        </div></nav>
        {PARTES.map(([id]) => {
          const [cl, Tema, fo] = TEMAS[id];
          return (
            <section key={id} id={'g-' + id} className={cl + (cel && id !== tema ? ' fue' : '')}>{fo && r2 ? <img className="gu-fo" src={r2 + fo + '.webp'} alt="" loading="lazy" /> : null}<div className="an">
              <Tema liga={liga} dc={dc} ir={ir} P={P} tags={tags} pide={pide && pide.p === id ? pide : null} />
            </div></section>
          );
        })}
        <div className="gu-sig"><button type="button" id="gusi" onClick={() => cambia(sigue[0])}><small>Sigue con</small><b>{sigue[1]}</b>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true"><path d="M4 12h15M13 5l7 7-7 7" /></svg></button></div>
        <section className="gu-m gu-ul"><div className="an"><img src="/pj/ulaya.webp" alt="" width="128" height="128" loading="lazy" />
          <div><h2 className="gr">¿No estaba aquí?</h2><p>Pregúntale a ULAYA, la asistente de la Liga. Contesta con lo mismo que dice esta Guía.</p></div>
          <button type="button" className="bt k" id="guul" onClick={ulaya}>Preguntarle</button></div></section>
      </div>
    </main>
  );
}
