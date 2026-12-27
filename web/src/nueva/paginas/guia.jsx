// La Guía: explica la Liga por temas, con un buscador que encuentra en todo. Sin examen.
// Las clases son las de la maqueta; su CSS es `guia.css`, todo bajo `.gu`.
//
// ⚠️ Nada se abre empujando la página: cada respuesta sale en un cuadro que ya tiene su lugar. En el celular se ve un tema
// a la vez, y la respuesta ocupa el lugar de la lista.
// ⚠️ Los números (puntos, rangos, pesos, requisitos, buscados) salen de la Liga. Los textos, de `guia_textos.jsx`.
import { useEffect, useMemo, useRef, useState } from 'react';
import { usarCss } from '../../css.js';
import css from './guia.css?inline';
import { aQuienSigo, quienMira } from '../../liga.js';
import { Boton, Foto } from '../piezas.jsx';
import { EMPIEZA } from './guia_textos.jsx';
import { Dibujo, PARTES, armarTodo, buscar, destino, hacerIndice, rico } from './guia_util.jsx';
import { Busca, Organizar, Paginas, Puntos, Rangos, Semana, Tags, Tarjetas } from './guia_temas.jsx';

const W = typeof window !== 'undefined' ? window : {};
/** El fondo de arriba, dentro del R2 público. Todavía no está subido: mientras tanto queda el fondo liso */
export const ESCENAS = { libreta: 'web/ia-libreta.webp' };
// los links de la Guía de hoy (`#/guia/<parte>`) siguen abriendo su tema
const VIEJAS = { basico: 'empieza', aprende: 'empieza', empezar: 'empieza', mw: 'busca', palabras: 'empieza', preguntas: 'empieza', org: 'organizar' };

const Lupa = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 21 21" /></svg>;

// ── arriba: el buscador, la lista y la respuesta ──
function Arriba({ liga, ir, irParte }) {
  const { todo, nPreg, nPal } = useMemo(() => armarTodo(liga), [liga]);
  const indice = useMemo(() => hacerIndice(todo), [todo]);
  const [q, setQ] = useState('');
  const [lista, setLista] = useState('p');
  const [sel, setSel] = useState(0);
  const [abierta, setAbierta] = useState(false);
  const [todas, setTodas] = useState(false);
  const res = useMemo(() => buscar(todo, indice, q), [todo, indice, q]);
  const L = res || (lista === 'p' ? todo.slice(0, nPreg) : todo.slice(nPreg, nPal));
  const x = todo[sel] || todo[0];
  const titulo = useRef(null);
  const elige = (it) => {
    setSel(todo.indexOf(it));
    setAbierta(true);
    setTimeout(() => { if (titulo.current && W.matchMedia && W.matchMedia('(max-width:740px)').matches) titulo.current.focus({ preventScroll: true }); }, 0);
  };
  // al buscar, la primera respuesta queda a la vista
  useEffect(() => { if (res && res.length) setSel(todo.indexOf(res[0])); }, [res]); // eslint-disable-line react-hooks/exhaustive-deps
  const va = () => {
    const d = destino(x.d);
    if (!d) return;
    if (d.parte) irParte(d.parte);
    else if (d.ruta) ir(d.ruta);
    else if (d.href) location.href = d.href;
    else if (d.ulaya) W.dispatchEvent(new Event('lg:ulaya'));
  };
  const fondo = liga.d && liga.d.r2 ? liga.d.r2 + '/' + ESCENAS.libreta : '';
  return (
    <section className="gu-h"><Foto className="gu-fo" src={fondo} lazy={false} /><div className="an">
      <h1 className="gr">¿Qué quieres saber?</h1>
      <p className="gu-hp">Under Legends es la liga online de batallas de rap en español.</p>
      <form className="gu-bu" role="search" onSubmit={(e) => { e.preventDefault(); if (res && res[0]) elige(res[0]); }}>
        <Lupa />
        <input type="search" autoComplete="off" enterKeyHint="search" placeholder="Escribe: rango, tarjeta, puntos…" aria-label="Busca en toda la Guía" value={q} onChange={(e) => { setQ(e.target.value); setAbierta(false); }} />
        {q ? <button type="button" onClick={() => setQ('')}>Borrar</button> : null}
      </form>
      <div className={'gu-du' + (abierta ? ' ab' : '') + (todas || res || lista === 'w' ? ' tod' : '')}>
        <div className="gu-li2">
          {res ? (
            <p className="gu-qn" role="status"><b>{res.length ? (res.length === 30 ? 'Los 30 más parecidos' : res.length === 1 ? 'Una respuesta' : res.length + ' respuestas') : 'No está en la Guía'}</b></p>
          ) : (
            <div className="gu-qt" role="group" aria-label="Qué lista ver">
              <button type="button" aria-pressed={lista === 'p'} onClick={() => setLista('p')}>Lo más preguntado</button>
              <button type="button" aria-pressed={lista === 'w'} onClick={() => setLista('w')}>Qué significa</button>
            </div>
          )}
          {L.length ? (
            <ul className="gu-lq">{L.map((it) => (
              <li key={it.tipo + it.t}><button type="button" aria-pressed={it === x} onClick={() => elige(it)}><span>{it.t}</span>{res ? <small>{it.tipo}</small> : null}</button></li>
            ))}</ul>
          ) : (
            <div className="gu-qv"><p>Prueba con otra palabra, o pregúntale a ULAYA.</p><button type="button" className="lk" onClick={() => W.dispatchEvent(new Event('lg:ulaya'))}>Preguntarle a ULAYA</button></div>
          )}
          {!res && lista === 'p' && !todas && L.length > 4 ? <button type="button" className="gu-mas" onClick={() => setTodas(true)}>Ver todas las preguntas</button> : null}
        </div>
        {x ? (
          <article className="gu-re" aria-live="polite">
            <button type="button" className="lk gu-vo" onClick={() => setAbierta(false)}>Volver a la lista</button>
            <div className="gu-rv"><Dibujo v={x.v} liga={liga} /></div>
            <div className="gu-rt">
              <small>{x.tipo}</small>
              <h2 ref={titulo} tabIndex={-1}>{x.t}</h2>
              <p>{rico(x.x)}</p>
              {destino(x.d) && x.b ? <Boton chico tono="n" onClick={va}>{x.b}</Boton> : null}
            </div>
          </article>
        ) : null}
      </div>
    </div></section>
  );
}

// ── empieza aquí: cinco pasos, con los tuyos marcados ──
function Empieza({ liga, dc, ir }) {
  const yo = liga.yo;
  let campana = false;
  try { campana = !!localStorage.getItem('campana:activada'); } catch (e) { campana = false; }
  let sigo = 0;
  try { const s = aQuienSigo(); sigo = s ? (s.size != null ? s.size : s.length || 0) : 0; } catch (e) { sigo = 0; }
  const hechas = [!!(dc && dc.id), !!(dc && dc.clave), !!(yo && liga.cartaUrl(yo.k, 'temporada')), campana, sigo > 0];
  const ahora = hechas.indexOf(false);
  const A = [() => { if (W.urlLogin) location.href = W.urlLogin('s'); }, () => ir('cuenta/verificar'), () => ir('pase'), () => ir('eventos/avisos'), () => ir('ranking')];
  const listo = ahora < 0;
  return (
    <>
      <div className="gu-t">
        <h2 className="gr">{listo ? 'Ya hiciste lo primero' : dc ? 'Te falta poco' : 'Empieza aquí'}</h2>
        <p>{listo ? 'Los cinco pasos están hechos. Lo que sigue es competir.' : 'Cinco pasos. Los que ya hiciste quedan marcados.'}</p>
      </div>
      <ol className="gu-pa">{EMPIEZA.map(([t, x, b], i) => (
        <li key={t} className={hechas[i] ? 'ya' : i === ahora ? 'si' : undefined}>
          <b className="gr" aria-hidden="true">{i + 1}</b>
          <h3 className="gr">{t}</h3>
          <p>{x}</p>
          {hechas[i] ? <span className="gu-ok">Hecho</span> : i === ahora || (i > 0 && dc) ? <button type="button" className="lk" onClick={A[i]}>{b}</button> : null}
        </li>
      ))}</ol>
      <p className="gu-ycom"><b>¿Y competir?</b> Cuando quieras: con una participación ya estás en el ranking. <button type="button" className="lk" onClick={() => ir('eventos')}>Ver los eventos</button></p>
    </>
  );
}

const TEMAS = {
  empieza: ['gu-a', Empieza], tarjetas: ['gu-n', Tarjetas], puntos: ['gu-v', Puntos], rangos: ['gu-n gu-k', Rangos], semana: ['gu-n gu-se', Semana],
  busca: ['gu-m', Busca], tags: ['gu-n gu-tg', Tags], paginas: ['gu-b gu-pp', Paginas], organizar: ['gu-v gu-or', Organizar],
};

export default function Guia({ liga, ruta, ir }) {
  usarCss('n-guia', css);
  const dc = quienMira().dc || null;
  const pide = VIEJAS[ruta.partes[0]] || (TEMAS[ruta.partes[0]] ? ruta.partes[0] : '');
  const [tema, setTema] = useState(pide || 'empieza');
  const caja = useRef(null);
  const baja = (id) => {
    const r = caja.current && caja.current.getRootNode();
    const el = r && r.getElementById ? r.getElementById('gu-' + id) : null;
    if (!el) return;
    const quieto = W.matchMedia && W.matchMedia('(prefers-reduced-motion:reduce)').matches;
    el.scrollIntoView({ behavior: quieto ? 'auto' : 'smooth', block: 'start' });
    const h = el.querySelector('h2');
    if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  };
  const irParte = (id) => { setTema(id); setTimeout(() => baja(id), 30); };
  useEffect(() => { if (pide) irParte(pide); }, [pide]); // eslint-disable-line react-hooks/exhaustive-deps
  const i = PARTES.findIndex((p) => p[0] === tema);
  const sigue = PARTES[i + 1] || null;
  return (
    <main className="gu" ref={caja}>
      <Arriba liga={liga} ir={ir} irParte={irParte} />
      <nav className="gu-ix" aria-label="Partes de la Guía"><div className="an">
        {PARTES.map(([id, n]) => <button key={id} type="button" aria-pressed={id === tema} onClick={() => irParte(id)}>{n}</button>)}
      </div></nav>
      {PARTES.map(([id]) => {
        const [cl, Tema] = TEMAS[id];
        return (
          <section key={id} id={'gu-' + id} className={cl + (id === tema ? '' : ' gu-fue')}><div className="an">
            <Tema liga={liga} dc={dc} ir={ir} />
          </div></section>
        );
      })}
      {sigue ? (
        <div className="gu-sig"><button type="button" onClick={() => irParte(sigue[0])}>
          <small>Sigue con</small><b>{sigue[1]}</b>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true"><path d="M4 12h15M13 5l7 7-7 7" /></svg>
        </button></div>
      ) : null}
      <section className="gu-m gu-ul"><div className="an">
        <img src="/pj/ulaya.webp" alt="" width="128" height="128" loading="lazy" />
        <div><h2 className="gr">¿No estaba aquí?</h2><p>Pregúntale a ULAYA, la asistente de la Liga. Contesta con lo mismo que dice esta Guía.</p></div>
        <Boton tono="n" onClick={() => W.dispatchEvent(new Event('lg:ulaya'))}>Preguntarle</Boton>
      </div></section>
      <section className="gu-n gu-sop"><div className="an">
        <div><h2 className="gr">¿Algo salió mal?</h2><p>Un resultado, un premio, tu país o tu cuenta: dinos qué pasó y lo revisamos.</p></div>
        <button type="button" className="lk" onClick={() => ir('soporte')}>Ir a Soporte</button>
      </div></section>
    </main>
  );
}
