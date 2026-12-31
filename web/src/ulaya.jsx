// 💬 EL PANEL DE ULAYA (22/12/2026): se le pregunta algo y contesta con lo que la Guía ya dice. Primero sin
// pedirle nada al servidor: busca (ulaya_motor.js) cuando se manda la pregunta, en los temas de ulaya_temas.js y en los datos que la página
// ya bajó. Lo que ahí no está se lo pregunta a la IA (`preguntarIA()`, bot/ulaya_ia.js), que contesta sólo cosas de la Liga,
// con la Guía y los datos públicos, y sale marcado. Las salidas:
//   · la respuesta corta, con su botón y el link a la sección de la Guía de donde sale
//   · «¿es una de estas?», cuando la pregunta se parece a más de una o no del todo
//   · «eso no lo sé», con el canal de dudas de DRA
import { useEffect, useRef, useState } from 'react';
import CSS from './css/ulaya.css?inline';
import { usarCss } from './css.js';
import { Ico } from './piezas.jsx';
import { preparar } from '../../bot/ulaya_motor.js';
import { DUDAS, POR_ID, TODOS, dePersona, entender, responder, sugeridas } from './ulaya_temas.js';

usarCss('ulaya', CSS);

const W = typeof window !== 'undefined' ? window : {};
let IX = null;
const indice = () => { if (!IX) IX = preparar(TODOS); return IX; };
//: lo hablado, mientras dure la visita: cerrar el panel no lo borra
let CHARLA = [];
let N = 0;

const NOSE = { nose: true, t: 'Eso no lo sé', x: 'No está en la Guía, y prefiero no inventarte nada. En el canal de dudas de Discord Rap Español te contesta una persona.',
  b: ['Canal de dudas', DUDAS], b2: ['Todavía no estoy en ese Discord', '#/cuenta/verificar'] };

//: hasta cuándo está en pausa la IA para quien mira: mientras dura, no se pide
let PAUSA = 0;
const falta = (t) => {
  const m = Math.max(1, Math.ceil((t - Date.now()) / 60000));
  const n = m < 60 ? [m, 'minuto'] : m < 1440 ? [Math.round(m / 60), 'hora'] : [Math.round(m / 1440), 'día'];
  return n[0] + ' ' + n[1] + (n[0] === 1 ? '' : 's');
};
// 📖 en qué parte de la Guía de la página nueva está cada tema (`TEMAS` de nueva/paginas/guia.jsx): antes caía siempre al principio
const GUIA_NUEVA = { org: 'organizar', liga: 'empieza', palabras: 'rangos', preguntas: 'empieza', mw: 'busca' };
const enPausa = () => ({ nose: true, t: 'Mi IA está en pausa contigo', x: 'Vuelve en ' + falta(PAUSA) + '. Mientras tanto te sigo contestando lo que está en la Guía.', b: ['Ver la Guía', '#/guia'], b2: ['Canal de dudas', DUDAS] });
const afueraDelTema = (aviso) => ({ nose: true, t: 'Sólo contesto cosas de la Liga', x: 'Pregúntame por los eventos, los puntos, las tarjetas o la gente que compite.',
  y: aviso ? 'Si seguimos con otra cosa, mi IA se toma una pausa. La Guía te sigue contestando.' : '', ops: true });

/** La IA de Cloudflare, por el Worker. Lo que se dibuja; `sino`, si no supo, no hay cupo, está apagada o algo falló */
async function preguntarIA(q, sino) {
  if (PAUSA > Date.now()) return enPausa();
  const c = new AbortController();
  const t = W.setTimeout(() => c.abort(), 14000);        // el Worker corta a los 10 s
  try {
    const en = document.documentElement.classList.contains('lg-en');
    const r = await fetch('/api/avisos/ulaya', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(en ? { q, en: 1 } : { q }), signal: c.signal });
    const j = (r.ok && await r.json()) || {};
    if (j.ok && typeof j.x === 'string') return { x: j.x, ia: true, b2: ['Canal de dudas', DUDAS] };
    if (j.por === 'pausa' && j.hasta > Date.now()) { PAUSA = Number(j.hasta); return enPausa(); }
    return j.por === 'tema' ? afueraDelTema(j.aviso) : sino;
  } catch (e) { return sino; } finally { W.clearTimeout(t); }
}

/** De una pregunta escrita a lo que se dibuja. Con `nose`, todavía falta preguntarle a la IA */
export function contestar(texto, liga) {
  const e = entender(indice(), texto, liga);
  if (e.tipo === 'si') { const r = responder(e.ids[0], liga, e.sv); return r || NOSE; }
  if (e.tipo === 'duda') return { duda: e.ids, sv: e.sv };
  if (e.tipo === 'vacio') return { hola: true, x: '¡Hola! Pregúntame algo de la Liga, o toca una de estas.' };
  const suyo = e.per ? dePersona(texto, e.per, liga) : null;
  if (suyo) return suyo;
  return e.per ? { ...NOSE, x: 'En su perfil están sus números, sus eventos y sus tarjetas.', b: ['Ver su perfil', '#/r/' + encodeURIComponent(e.per.k)], b2: ['Canal de dudas', DUDAS] } : NOSE;
}

const afuera = (h) => (/^https?:/.test(h) ? { target: '_blank', rel: 'noopener noreferrer' } : {});

function Boton({ b, cls, onIr }) {
  if (!b) return null;
  return <a className={cls} href={b[1]} {...afuera(b[1])} onClick={/^https?:/.test(b[1]) ? undefined : onIr}>{b[0]}</a>;
}

function Respuesta({ r, sug, onIr, onTema, onNinguna }) {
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
  if (r.pensando) return <div className="ulb-r ulb-va" role="status"><i aria-hidden="true" /><p>Déjame buscarlo mejor</p></div>;
  const aGuia = () => {
    // la Guía lo lee al abrirse, o al momento si ya está abierta (guia2.jsx)
    W.__lgGuiaIr = r.guia.slice(0, 2);
    onIr();
    W.setTimeout(() => W.dispatchEvent(new Event('lg:guia-ir')), 0);
  };
  return (
    <div className={'ulb-r' + (r.nose ? ' nose' : '')}>
      {r.t ? <h3>{r.t}</h3> : null}
      {r.x ? <p>{r.x}</p> : null}
      {r.ia ? <p className="ulb-ia">Contesté con IA, puedo equivocarme.</p> : null}
      {r.datos ? <div className="ulb-pa"><dl>{r.datos.map(([a, n]) => <dd key={a}><span>{a}</span><b>{n}</b></dd>)}</dl></div> : null}
      {r.filas && r.filas.length ? <ul className="ulb-ev">{r.filas.map((f, i) => (
        <li key={i}><a href={f.link || '#/eventos'} {...afuera(f.link || '')} onClick={f.link ? undefined : onIr}><b>{f.n}</b><small><i>{f.sig}</i><span>{f.cuando}</span></small></a></li>))}</ul> : null}
      {r.gente ? <ol className="ulb-ge">{r.gente.map((g) => <li key={g.h}><a href={g.h} onClick={onIr}><i>{g.k}</i><b>{g.n}</b><small>{g.v}</small></a></li>)}</ol> : null}
      {r.lista ? <ul className="ulb-li">{r.lista.map((t) => <li key={t}>{t}</li>)}</ul> : null}
      {r.chips ? <ul className="ulb-ch">{r.chips.map((c) => <li key={c.k}><b style={{ background: c.c }}>{c.k}</b><small>{c.v}</small></li>)}</ul> : null}
      {r.pares ? <div className="ulb-pa">{r.pares.map((p) => (
        <dl key={p.k}><dt>{p.k}</dt>{p.v.map(([a, n]) => <dd key={a}><span>{a}</span><b>{n}</b></dd>)}</dl>))}</div> : null}
      {r.y ? <p>{r.y}</p> : null}
      {r.ops && sug.length ? <div className="ulb-ops">{sug.map((id) => <button key={id} type="button" onClick={() => onTema(id, '')}><span>{POR_ID[id].t}</span><Ico n="flecha" t={16} /></button>)}</div> : null}
      {r.b || r.b2 ? <div className="ulb-acc"><Boton b={r.b} cls="btn verde chico" onIr={onIr} /><Boton b={r.b2} cls="ulb-l" onIr={onIr} /></div> : null}
      {r.guia ? <a className="ulb-de" href={W.__lgCual === 'nueva' ? '#/guia/' + (GUIA_NUEVA[r.guia[0]] || r.guia[0]) : r.guia[0] === 'org' ? '#/guia/organizar' : '#/guia'} onClick={aGuia}><Ico n="guia" t={16} /><span>Verlo en la Guía</span><b>{r.guia[2]}</b></a>
        : r.de ? <p className="ulb-de"><span>Sale de</span><b>{r.de}</b></p> : null}
    </div>
  );
}

/** `burbuja` (`{t, temas}`) es la de la página nueva: el título de donde estás, sus cuatro dudas y una respuesta a la vez */
export function Ulaya({ liga, pagina, oculta, onOcultar, onCerrar, burbuja, estilo, pide = '' }) {
  const [charla, setCharla] = useState(CHARLA);
  const [q, setQ] = useState(pide);
  const [lista, setLista] = useState(false);
  const [casa, setCasa] = useState(true);      // en la burbuja: las dudas, o la última respuesta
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

  const sumar = (p, r) => { N += 1; const n = N; setCasa(false); setCharla((c) => c.concat({ n, p, r }).slice(-12)); return n; };
  // lo que la Guía no supo: a la IA, con la pregunta de verdad (`q0`) aunque en el hilo diga «No, es otra cosa»
  const aIA = async (p, q0, sino) => {
    const n = sumar(p, { pensando: true });
    const r = await preguntarIA(q0, sino);
    const poner = (c) => c.map((y) => (y.n === n ? { ...y, r } : y));
    CHARLA = poner(CHARLA);            // si se cerró el panel mientras tanto, la respuesta queda igual
    setCharla(poner);
  };
  const pensando = charla.some((c) => c.r.pensando);
  const mandar = (e) => {
    e.preventDefault();
    const t = q.trim();
    if (!t && campo.current) campo.current.focus(); // sin nada escrito, el botón te lleva a escribir
    if (!t || pensando) return;
    const r = contestar(t, liga);
    if (r.nose) aIA(t, t, r); else sumar(t, r);
    setQ('');
  };
  // lo que se tocó ya dice de qué es: la respuesta no repite el título
  const tit = (id) => (burbuja && burbuja.tit && burbuja.tit[id]) || POR_ID[id].t;
  const tema = (id, sv) => { const r = (burbuja && burbuja.mio && burbuja.mio(id, liga)) || responder(id, liga, sv); const p = tit(id); sumar(p, r ? { ...r, t: r.t === p ? '' : r.t } : NOSE); };
  const ir = () => onCerrar(false);

  // con «Sólo contesto cosas de la Liga», las sugeridas ya van en la respuesta
  const conOps = charla.length && charla[charla.length - 1].r.ops;
  const vistas = new Set(charla.map((c) => c.r.id));
  const sug = sugeridas(pagina).filter((id) => !vistas.has(id)).slice(0, charla.length ? 2 : 4);

  if (burbuja) {
    const u = !casa && charla.length ? charla[charla.length - 1] : null;
    const otra = u && !u.r.pensando && !u.r.duda && !u.r.ops ? burbuja.temas.find((id) => id !== u.r.id && !vistas.has(id)) : '';
    return (
      <section ref={caja} tabIndex={-1} className={'ulb-p ulb-bu' + (lista ? ' ya' : '') + (u ? ' con' : '')} style={estilo} data-zona="ulaya" role="dialog" aria-label="Pregúntale a ULAYA">
        <h2>{u ? u.p : burbuja.t}</h2>
        <button type="button" className="ulb-x" aria-label="Cerrar" onClick={() => onCerrar(true)}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="3.6" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" /></svg></button>
        <div className="ulb-bh" ref={hilo} aria-live="polite">
          {u ? (
            <>
              <Respuesta r={u.r.t === u.p ? { ...u.r, t: '' } : u.r} sug={burbuja.temas.slice(0, 3)} onIr={ir} onTema={tema} onNinguna={() => { if (!pensando) aIA('No, es otra cosa', u.p, NOSE); }} />
              {pensando ? null : <div className="ulb-pi">
                {otra ? <button type="button" className="ulb-q" onClick={() => tema(otra, '')}>{tit(otra)}</button> : null}
                <button type="button" className="ulb-ot" onClick={() => setCasa(true)}>Otras dudas</button>
                <button type="button" className="ulb-oc" onClick={() => onOcultar(!oculta)}>{oculta ? 'Mostrar mi botón' : 'Esconder mi botón'}</button>
              </div>}
            </>
          ) : burbuja.temas.map((id) => <button key={id} type="button" className="ulb-q" onClick={() => tema(id, '')}>{tit(id)}</button>)}
        </div>
        {u ? null : <form className="ulb-bf" onSubmit={mandar}>
          <input ref={campo} value={q} onChange={(e) => setQ(e.target.value)} maxLength={160} placeholder="O escribe tu duda" aria-label="Escríbele tu duda a ULAYA" enterKeyHint="send" autoComplete="off" />
          <button type="submit" aria-label="Preguntar" disabled={pensando}><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 12h15M13 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="3.5" /></svg></button>
        </form>}
      </section>
    );
  }
  return (
    <section ref={caja} tabIndex={-1} className={'ulb-p' + (lista ? ' ya' : '')} data-zona="ulaya" role="dialog" aria-label="Pregúntale a ULAYA">
      <header className="ulb-cab">
        <img src="/pj/ulaya.webp" alt="" width="128" height="128" />
        <div><h2>ULAYA</h2><p>Te contesto con la Guía y los datos de la Liga</p></div>
        <button type="button" className="ulb-c" aria-label="Cerrar" onClick={() => onCerrar(true)}><Ico n="cerrar" t={22} /></button>
      </header>
      <div className="ulb-h" ref={hilo}>
        {!charla.length ? <p className="ulb-hola">Pregúntame cómo funciona algo. Si no lo sé, te lo digo.</p> : null}
        <div aria-live="polite" aria-relevant="additions text">
          {charla.map((c) => (
            <div className="ulb-t" key={c.n}>
              <p className="ulb-tu">{c.p}</p>
              <Respuesta r={c.r} sug={sugeridas(pagina).slice(0, 3)} onIr={ir} onTema={tema} onNinguna={() => { if (!pensando) aIA('No, es otra cosa', c.p, NOSE); }} />
            </div>
          ))}
        </div>
        {sug.length && !conOps && !pensando ? (
          <div className="ulb-s">
            <h3>{charla.length ? 'También puedes preguntar' : 'Lo que más se pregunta aquí'}</h3>
            {sug.map((id) => <button key={id} type="button" onClick={() => tema(id, '')}><span>{POR_ID[id].t}</span><Ico n="flecha" t={16} /></button>)}
          </div>
        ) : null}
        <button type="button" className="ulb-oc" onClick={() => onOcultar(!oculta)}>{oculta ? 'Mostrar mi botón en todas las páginas' : 'Esconder mi botón'}</button>
      </div>
      <form className="ulb-f" onSubmit={mandar}>
        <input ref={campo} value={q} onChange={(e) => setQ(e.target.value)} maxLength={160} placeholder="Escribe tu pregunta" aria-label="Tu pregunta para ULAYA" enterKeyHint="send" autoComplete="off" />
        <button type="submit" aria-label="Preguntar" disabled={!q.trim() || pensando}><Ico n="flecha" t={22} /></button>
      </form>
    </section>
  );
}
