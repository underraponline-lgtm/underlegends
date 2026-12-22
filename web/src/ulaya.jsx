// 💬 EL PANEL DE ULAYA (22/12/2026): se le pregunta algo y contesta con lo que la Guía ya dice. Sin IA y sin pedirle nada al
// servidor: busca (ulaya_motor.js) cuando se manda la pregunta, en los temas de ulaya_temas.js y en los datos que la página
// ya bajó. Tres salidas, y ninguna inventa:
//   · la respuesta corta, con su botón y el link a la sección de la Guía de donde sale
//   · «¿es una de estas?», cuando la pregunta se parece a más de una o no del todo
//   · «eso no lo sé», con el canal de dudas de DRA
import { useEffect, useRef, useState } from 'react';
import CSS from './css/ulaya.css?inline';
import { usarCss } from './css.js';
import { Ico } from './piezas.jsx';
import { preparar } from './ulaya_motor.js';
import { DUDAS, POR_ID, TODOS, entender, responder, sugeridas } from './ulaya_temas.js';

usarCss('ulaya', CSS);

const W = typeof window !== 'undefined' ? window : {};
let IX = null;
const indice = () => { if (!IX) IX = preparar(TODOS); return IX; };
//: lo hablado, mientras dure la visita: cerrar el panel no lo borra
let CHARLA = [];
let N = 0;

const NOSE = { nose: true, t: 'Eso no lo sé', x: 'No está en la Guía, y prefiero no inventarte nada. En el canal de dudas de Discord Rap Español te contesta una persona.',
  b: ['Canal de dudas', DUDAS], b2: ['Todavía no estoy en ese Discord', '#/cuenta/verificar'] };

/** De una pregunta escrita a lo que se dibuja */
export function contestar(texto, liga) {
  const e = entender(indice(), texto, liga);
  if (e.tipo === 'si') { const r = responder(e.ids[0], liga, e.sv); return r || NOSE; }
  if (e.tipo === 'duda') return { duda: e.ids, sv: e.sv };
  if (e.tipo === 'vacio') return { hola: true, x: '¡Hola! Pregúntame algo de la Liga, o toca una de estas.' };
  return e.per ? { ...NOSE, x: 'En su perfil están sus números, sus eventos y sus tarjetas.', b: ['Ver su perfil', '#/r/' + encodeURIComponent(e.per.k)], b2: ['Canal de dudas', DUDAS] } : NOSE;
}

const afuera = (h) => (/^https?:/.test(h) ? { target: '_blank', rel: 'noopener noreferrer' } : {});

function Boton({ b, cls, onIr }) {
  if (!b) return null;
  return <a className={cls} href={b[1]} {...afuera(b[1])} onClick={/^https?:/.test(b[1]) ? undefined : onIr}>{b[0]}</a>;
}

function Respuesta({ r, onIr, onTema, onNinguna }) {
  if (r.duda) {
    return (
      <div className="ulb-r">
        <h3>{r.duda.length > 1 ? '¿Es una de estas?' : '¿Es esto lo que preguntas?'}</h3>
        <div className="ulb-ops">
          {r.duda.map((id) => <button key={id} type="button" onClick={() => onTema(id, r.sv)}><span>{POR_ID[id].t}</span><Ico n="flecha" t={16} /></button>)}
          <button type="button" className="otra" onClick={onNinguna}><span>No, es otra cosa</span></button>
        </div>
      </div>
    );
  }
  const aGuia = () => {
    // la Guía lo lee al abrirse, o al momento si ya está abierta (guia2.jsx)
    W.__lgGuiaIr = r.guia.slice(0, 2);
    onIr();
    W.setTimeout(() => W.dispatchEvent(new Event('lg:guia-ir')), 0);
  };
  return (
    <div className={'ulb-r' + (r.nose ? ' nose' : '')}>
      {r.t ? <h3>{r.t}</h3> : null}
      <p>{r.x}</p>
      {r.filas && r.filas.length ? <ul className="ulb-ev">{r.filas.map((f, i) => (
        <li key={i}><a href={f.link || '#/eventos'} {...afuera(f.link || '')} onClick={f.link ? undefined : onIr}><b>{f.n}</b><small><i>{f.sig}</i><span>{f.cuando}</span></small></a></li>))}</ul> : null}
      {r.gente ? <ol className="ulb-ge">{r.gente.map((g) => <li key={g.h}><a href={g.h} onClick={onIr}><i>{g.k}</i><b>{g.n}</b><small>{g.v}</small></a></li>)}</ol> : null}
      {r.lista ? <ul className="ulb-li">{r.lista.map((t) => <li key={t}>{t}</li>)}</ul> : null}
      {r.chips ? <ul className="ulb-ch">{r.chips.map((c) => <li key={c.k}><b style={{ background: c.c }}>{c.k}</b><small>{c.v}</small></li>)}</ul> : null}
      {r.pares ? <div className="ulb-pa">{r.pares.map((p) => (
        <dl key={p.k}><dt>{p.k}</dt>{p.v.map(([a, n]) => <dd key={a}><span>{a}</span><b>{n}</b></dd>)}</dl>))}</div> : null}
      {r.y ? <p>{r.y}</p> : null}
      {r.b || r.b2 ? <div className="ulb-acc"><Boton b={r.b} cls="btn verde chico" onIr={onIr} /><Boton b={r.b2} cls="ulb-l" onIr={onIr} /></div> : null}
      {r.guia ? <a className="ulb-de" href={r.guia[0] === 'org' ? '#/guia/organizar' : '#/guia'} onClick={aGuia}><Ico n="guia" t={16} /><span>Verlo en la Guía</span><b>{r.guia[2]}</b></a>
        : r.de ? <p className="ulb-de"><span>Sale de</span><b>{r.de}</b></p> : null}
    </div>
  );
}

export function Ulaya({ liga, pagina, oculta, onOcultar, onCerrar }) {
  const [charla, setCharla] = useState(CHARLA);
  const [q, setQ] = useState('');
  const [lista, setLista] = useState(false);
  const caja = useRef(null);
  const campo = useRef(null);
  const hilo = useRef(null);

  // entra en el cuadro siguiente: la transición necesita un antes. El cursor va al campo sólo con mouse: en el celular el
  // teclado taparía las preguntas sugeridas
  useEffect(() => {
    const c = requestAnimationFrame(() => setLista(true));
    let fino = false;
    try { fino = W.matchMedia('(hover: hover) and (pointer: fine)').matches; } catch (e) { fino = false; }
    const el = fino ? campo.current : caja.current;
    if (el) el.focus({ preventScroll: true });
    return () => cancelAnimationFrame(c);
  }, []);

  useEffect(() => {
    const tecla = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onCerrar(true); } };
    const afueraDe = (e) => { const p = e.composedPath ? e.composedPath() : []; if (caja.current && !p.includes(caja.current)) onCerrar(false); };
    W.addEventListener('keydown', tecla, true);
    document.addEventListener('pointerdown', afueraDe, true);
    return () => { W.removeEventListener('keydown', tecla, true); document.removeEventListener('pointerdown', afueraDe, true); };
  }, [onCerrar]);

  // con el teclado del celular abierto, el panel va arriba del teclado (iOS no achica la página: la tapa)
  useEffect(() => {
    const v = W.visualViewport;
    if (!v) return undefined;
    const f = () => {
      if (!caja.current) return;
      const t = Math.max(0, W.innerHeight - v.height - v.offsetTop);
      caja.current.style.setProperty('--ulb-tecla', (t > 80 ? t : 0) + 'px');
      caja.current.style.setProperty('--ulb-alto', v.height + 'px');
      caja.current.classList.toggle('teclado', v.height < 520 && W.innerWidth < 900);
    };
    f();
    v.addEventListener('resize', f);
    v.addEventListener('scroll', f);
    return () => { v.removeEventListener('resize', f); v.removeEventListener('scroll', f); };
  }, []);

  // lo último, a la vista desde la pregunta (una respuesta larga se lee desde arriba)
  useEffect(() => {
    CHARLA = charla;
    const h = hilo.current;
    const u = h && charla.length ? h.querySelector('.ulb-t:last-of-type') : null;
    if (u) h.scrollTop = u.offsetTop - 12;
  }, [charla]);

  const sumar = (p, r) => { N += 1; const n = N; setCharla((c) => c.concat({ n, p, r }).slice(-12)); };
  const mandar = (e) => {
    e.preventDefault();
    const t = q.trim();
    if (!t) return;
    sumar(t, contestar(t, liga));
    setQ('');
  };
  // lo que se tocó ya dice de qué es: la respuesta no repite el título
  const tema = (id, sv) => { const r = responder(id, liga, sv); const p = POR_ID[id].t; sumar(p, r ? { ...r, t: r.t === p ? '' : r.t } : NOSE); };
  const ir = () => onCerrar(false);

  const vistas = new Set(charla.map((c) => c.r.id));
  const sug = sugeridas(pagina).filter((id) => !vistas.has(id)).slice(0, charla.length ? 2 : 4);

  return (
    <section ref={caja} tabIndex={-1} className={'ulb-p' + (lista ? ' ya' : '')} role="dialog" aria-label="Pregúntale a ULAYA">
      <header className="ulb-cab">
        <img src="/pj/ulaya.webp" alt="" width="128" height="128" />
        <div><h2>ULAYA</h2><p>Te contesto con la Guía de la Liga</p></div>
        <button type="button" className="ulb-c" aria-label="Cerrar" onClick={() => onCerrar(true)}><Ico n="cerrar" t={22} /></button>
      </header>
      <div className="ulb-h" ref={hilo}>
        {!charla.length ? <p className="ulb-hola">Pregúntame cómo funciona algo. Si no lo sé, te lo digo.</p> : null}
        <div aria-live="polite" aria-relevant="additions">
          {charla.map((c) => (
            <div className="ulb-t" key={c.n}>
              <p className="ulb-tu">{c.p}</p>
              <Respuesta r={c.r} onIr={ir} onTema={tema} onNinguna={() => sumar('No, es otra cosa', NOSE)} />
            </div>
          ))}
        </div>
        {sug.length ? (
          <div className="ulb-s">
            <h3>{charla.length ? 'También puedes preguntar' : 'Lo que más se pregunta aquí'}</h3>
            {sug.map((id) => <button key={id} type="button" onClick={() => tema(id, '')}><span>{POR_ID[id].t}</span><Ico n="flecha" t={16} /></button>)}
          </div>
        ) : null}
        <button type="button" className="ulb-oc" onClick={() => onOcultar(!oculta)}>{oculta ? 'Mostrar mi botón en todas las páginas' : 'Esconder mi botón'}</button>
      </div>
      <form className="ulb-f" onSubmit={mandar}>
        <input ref={campo} value={q} onChange={(e) => setQ(e.target.value)} maxLength={160} placeholder="Escribe tu pregunta" aria-label="Tu pregunta para ULAYA" enterKeyHint="send" autoComplete="off" />
        <button type="submit" aria-label="Preguntar" disabled={!q.trim()}><Ico n="flecha" t={22} /></button>
      </form>
    </section>
  );
}
