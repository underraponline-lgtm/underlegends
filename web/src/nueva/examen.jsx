// 🎓 EL EXAMEN DE QUIEN PRUEBA LA PÁGINA (30/12/2026). Dlx: «al finalizar, para que obtengan el pase, la página les va a tomar como un
// examen… tienen que tener algunas respuestas acertadas, no todas… los que lo pasan obtienen el pase ahí mismo». Llega en `prob.ex` de
// `/api/avisos/racha`, sólo a quien terminó sus tareas y con el examen prendido. Las preguntas, la corrección y el premio son del
// servidor (bot/examen_probadores.js): aquí se dibujan, y al terminar se sabe cuántas acertó y nunca cuáles.
//
// 🔒 Este repo es público: aquí NO va ni una pregunta, tampoco de ejemplo.
// ⏱️ Llega una pregunta a la vez, cada una con su reloj, y el que manda es el del servidor: cerrar con la X guarda lo contestado y no para la
// que quedó abierta (Dlx: «que guarde su progreso… pero tampoco quiero que la gente haga trampa… que sea con tiempo»). Al llegar a cero se
// manda lo que estaba marcado, y la siguiente espera a que la pida.
// La franja es la misma de los tres toques (`toques.css`). «Ahora no» la quita por hoy; el examen sigue en la línea de arriba y en «Tú».
import { useEffect, useRef, useState } from 'react';
import { usarCss } from '../css.js';
import { cargaTapa } from '../tapa.js';
import { Boton } from './piezas.jsx';
import { esQuieta } from './rutas.js';
import { Tiras, Ventana } from './ventana.jsx';
import CSS_TOQUES from './toques.css?inline';
import CSS from './examen.css?inline';

const W = typeof window !== 'undefined' ? window : {};
const LETRAS = 'ABCDE', HOY_NO = 'lg:ex-no', APURO = 5;
const ERROR = { espera: 'Vas muy rápido. Espera unos minutos y sigue: lo que llevas está guardado.', no: 'Tu cuenta ya no está en la prueba. Cuéntaselo a quien te invitó.', cerrado: 'Tu turno ya cerró. Gracias por ayudar.',
  no_va: 'Este examen ya se entregó. Recarga la página para ver cómo te fue.', sin_sesion: 'Tu sesión se cerró. Entra otra vez: lo que llevas está guardado.', red: 'Sin conexión. Lo que llevas está guardado: toca de nuevo.' };
//: lo que ya ocupa el pie: la franja del tutorial y el aviso de versión
const OTRA = '.tq:not(.ex-f)', sombra = () => { const e = document.getElementById('inicio-nuevo'); return e && e.shadowRoot; };
const hoyET = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
const leer = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
const poner = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento: vuelve a salir */ } };

const mandar = (cuerpo) => fetch('/api/avisos/probador', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) })
  .then((r) => r.json()).catch(() => ({ error: 'red' }))
  .then((j) => {
    if (j.prob && W.RACHA) { W.RACHA = Object.assign({}, W.RACHA, { prob: j.prob }); try { W.dispatchEvent(new Event('lg:racha')); } catch (e) { /* sin aviso */ } }
    return j;
  });

const Numero = ({ a, pie, late }) => <div className={'ex-n' + (late ? ' late' : '')}><b className="gr" key={a}>{a}</b><span className="gr">{pie}</span></div>;
const Rayas = ({ n, i }) => <div className="ex-tk" aria-hidden="true">{Array.from({ length: n }, (_, j) => <i key={j} className={j < i ? 'si' : j === i ? 'va' : undefined} />)}</div>;

export default function Examen({ ex, dc, ir, ruta }) {
  usarCss('n-toques', CSS_TOQUES);
  usarCss('n-examen', CSS);
  const puede = ex.e === 'rendir' || ex.e === 'va', calla = esQuieta(ruta) || ['videos', 'reels'].includes(ruta.pagina), cuenta = (dc && dc.id) || '';
  const [abre, setAbre] = useState(false), [fin, setFin] = useState(null), [ofrece, setOfrece] = useState(false), [va, setVa] = useState(false), [mal, setMal] = useState('');
  // `P`: la pregunta que tiene adelante, con la hora en que se le acaba. Sólo la que acaba de llegar: una guardada traería el reloj viejo
  const [P, setP] = useState(null), [el, setEl] = useState(-1), [seg, setSeg] = useState(0), marcada = useRef(-1), sono = useRef(false), ocup = useRef(false);
  const elige = (j) => { marcada.current = j; setEl(j); };
  const pide = async (cuerpo) => {
    if (ocup.current) return;
    ocup.current = true; setVa(true); setMal('');
    const j = await mandar(cuerpo), f = j.prob && j.prob.ex;
    ocup.current = false; setVa(false);
    // «otra»: esa pregunta ya no va (otra pestaña, o se venció en el camino). Se sigue por donde diga el servidor
    if ((j.error && j.error !== 'otra') || !f) { setMal(ERROR[j.error] || 'No salió. Toca de nuevo.'); return; }
    elige(-1); sono.current = false;
    if (f.e === 'va' && f.x) { setSeg(Math.ceil(f.q / 1000)); setP({ i: f.i, x: f.x, fin: Date.now() + f.q }); } else { setP(null); if (f.e !== 'va') setFin(f); }
  };
  const abrir = () => { setFin(null); setMal(''); setAbre(true); if (ex.e === 'va' && !P) pide({ op: 'examen' }); };
  const ab = useRef(abrir), pd = useRef(pide);
  ab.current = abrir; pd.current = pide;
  useEffect(() => { const f = () => ab.current(); W.addEventListener('lg:examen', f); return () => W.removeEventListener('lg:examen', f); }, []);
  // otra cuenta en la misma pestaña: la pregunta era de la anterior
  useEffect(() => { setP(null); setFin(null); setAbre(false); }, [cuenta]);
  // el reloj sigue también con la ventana cerrada: por la hora y no por vueltas, que un celular dormido no da
  useEffect(() => {
    if (!P) return undefined;
    const f = () => {
      const q = P.fin - Date.now();
      setSeg(Math.max(0, Math.ceil(q / 1000)));
      if (q <= 0 && !sono.current && !ocup.current) { sono.current = true; pd.current({ op: 'responder', r: [P.i, marcada.current, 1] }); }
    };
    const t = setInterval(f, 200);
    document.addEventListener('visibilitychange', f);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', f); };
  }, [P]);
  // la franja: con la página a la vista y sin otra cosa abierta, y no más por hoy si dijo «Ahora no»
  useEffect(() => {
    if (!puede || calla || abre || leer(HOY_NO) === hoyET()) { setOfrece(false); return undefined; }
    // espera unos segundos: el tutorial del Lobby también tarda en salir, y va primero
    let n = 0;
    const t = setInterval(() => {
      const r = sombra();
      if (cargaTapa() || document.hidden || !r || r.querySelector('dialog[open],#lis,.nvv' + (P ? '' : ',' + OTRA))) { setOfrece(false); return; }
      n += 1;
      // con una pregunta abierta el reloj corre: la franja vuelve enseguida
      if (n > (P ? 0 : 4)) setOfrece(true);
    }, P ? 250 : 900);
    return () => clearInterval(t);
  }, [puede, calla, abre, P]);
  useEffect(() => {
    const r = sombra(), nv = r && r.querySelector('.nv');
    if (!ofrece || !nv) return undefined;
    nv.classList.add('tq-va');
    // si la que está ahora es la del tutorial, el lugar que dejó lo que flota es suyo
    return () => { if (!r.querySelector(OTRA)) nv.classList.remove('tq-va'); };
  }, [ofrece]);

  const dicho = (t) => <p className={mal ? 'ex-mal' : undefined} role={mal ? 'alert' : undefined}>{mal || t}</p>;
  let V = null;
  if (fin) {
    const paso = fin.e === 'paso', no = fin.e === 'no', faltan = Math.max(1, (fin.pasa || 0) - fin.bien), irA = (a) => { setAbre(false); ir(a); };
    V = { k: paso ? 'v' : 'n', paso: 'fin', titulo: paso ? '¡Pasaste!' : no ? 'Esta vez no se dio' : faltan === 1 ? 'Te faltó una' : 'Te faltaron ' + faltan,
      v: <>{paso ? <Tiras /> : null}<Numero a={fin.bien} pie={'de ' + fin.n + ' bien'} /></>,
      p: paso ? <Boton chico tono="v" onClick={() => irA('inventario')}>Ver mi Premium</Boton> : no ? <Boton chico tono="b" onClick={() => setAbre(false)}>Seguir en la página</Boton> : <Boton chico tono="b" onClick={() => irA('guia')}>Abrir la Guía</Boton>,
      h: paso ? <><p><b>Ganaste un Pase Premium</b> y ya está guardado en tu Inventario. Vale una temporada entera, la que tú elijas.</p><p>Gracias por probar la página.</p></>
        : no ? <p>Se pasaba con {fin.pasa} y ya usaste tus intentos. Lo que probaste nos sirvió igual. Gracias.</p>
          : <><p>Se pasa con {fin.pasa}. <b>Mañana tienes otro intento.</b></p><p>Mientras tanto, recorre lo que no llegaste a abrir. En la Guía está lo principal de cada página.</p></> };
  } else if (P) {
    const { i, x } = P, ult = i === ex.n - 1, cero = seg <= 0;
    V = { k: seg <= APURO ? 'm' : 'a', paso: i, pre: 1, titulo: x.t,
      v: <><div role="timer" aria-label={seg + ' segundos'}><Numero a={seg} pie={seg === 1 ? 'segundo' : 'segundos'} late={seg <= APURO} /></div><Rayas n={ex.n} i={i} /></>,
      // en cero ya se mandó sola: el botón queda por si no hubo red
      p: <><Boton chico tono={ult ? 'v' : 'm'} cargando={va} disabled={!cero && el < 0} onClick={() => pide(cero ? { op: 'examen' } : { op: 'responder', r: [i, el] })}>{cero ? 'Seguir' : ult ? 'Entregar' : 'Siguiente'}</Boton>{dicho('Pregunta ' + (i + 1) + ' de ' + ex.n)}</>,
      h: <div className="ex-op" role="radiogroup" aria-label={x.t}>{x.ops.map((o, j) => (
        <label key={i + ':' + j} className={el === j ? 'si' : undefined}><input type="radio" name={'ex' + i} checked={el === j} disabled={va || cero} onChange={() => elige(j)} /><b className="gr" aria-hidden="true">{LETRAS[j]}</b><span>{o}</span></label>))}</div> };
  } else if (ex.e === 'va') {
    const ya = ex.i >= ex.n;
    V = { k: 'a', paso: 'sigue' + ex.i, titulo: ex.tarde ? 'Se acabó el tiempo' : 'Vas por la ' + (ex.i + 1), v: <><Numero a={Math.min(ex.i + 1, ex.n)} pie={'de ' + ex.n} /><Rayas n={ex.n} i={ex.i} /></>,
      p: <><Boton chico tono={ya ? 'v' : 'm'} cargando={va} onClick={() => pide({ op: 'examen' })}>{ya ? 'Ver cómo te fue' : ex.tarde ? 'Ir a la ' + (ex.i + 1) : 'Seguir'}</Boton>{dicho('')}</>,
      h: ya ? <p>Era la última. Lo que contestaste está guardado.</p>
        : ex.tarde ? <><p>Si tenías una marcada, ésa cuenta.</p><p><b>La {ex.i + 1} todavía no empieza.</b> Su reloj arranca cuando toques el botón.</p></>
          : <p>Lo que contestaste está guardado. <b>El reloj de esta pregunta sigue corriendo.</b></p> };
  } else if (ex.e === 'rendir') {
    const ultimo = ex.intento > 1, [a, b] = ex.s || [15, 25];
    V = { k: 'a', paso: 'antes', titulo: ultimo ? 'Tu último intento' : 'Lo último: el examen', v: <Numero a={ex.n} pie="preguntas" />,
      p: <><Boton chico cargando={va} onClick={() => pide({ op: 'examen' })}>Empezar</Boton>{dicho('')}</>,
      h: <><p>Son sobre la página que acabas de probar. Si aciertas {ex.pasa} o más, te llevas un <b>Pase Premium</b> en ese momento.</p>
        <ul className="fd-ok"><li><span><b>Cada pregunta tiene su reloj</b>{a === b ? a + ' segundos' : 'De ' + a + ' a ' + b + ' segundos, según lo larga que sea'}. No se vuelve a la anterior.</span></li>
          <li><span><b>Si cierras, se guarda</b>Pero el reloj de la pregunta abierta sigue corriendo.</span></li>
          <li><span><b>{ultimo ? 'No hay otro después' : 'Tienes ' + ex.de + ' intentos'}</b>{ultimo ? 'Si algo no lo recuerdas, míralo antes de empezar.' : 'El segundo, desde el día siguiente.'}</span></li></ul></> };
  }
  const aMedias = ex.e === 'va';
  return (
    <>
      {ofrece && puede && !abre ? (
        <aside className={'tq sin ex-f' + (P ? ' ex-ya' : '')} aria-label="El examen de la prueba">
          <div className="tq-t"><h2>{P ? 'Tu pregunta sigue abierta: ' + seg + ' s' : aMedias ? 'Dejaste el examen a medias' : ex.intento > 1 ? 'Te queda un intento' : 'Falta lo último: ' + ex.n + ' preguntas'}</h2>
            <p>{aMedias ? 'Vas por la ' + Math.min(ex.i + 1, ex.n) + ' de ' + ex.n + '.' : 'Son sobre la página.'} Con {ex.pasa} bien te llevas un Pase Premium.</p></div>
          <div className="tq-b">{P ? null : <button type="button" className="tq-s" onClick={() => { poner(HOY_NO, hoyET()); setOfrece(false); }}>Ahora no</button>}<button type="button" className="tq-v" onClick={abrir}>{aMedias ? 'Seguir' : 'Hacerlo'}</button></div>
        </aside>
      ) : null}
      {V ? <Ventana abierta={abre} alCerrar={() => { setAbre(false); setMal(''); }} k={V.k} className={'exw' + (V.pre ? ' pre' : '')} paso={V.paso} titulo={V.titulo} v={V.v} p={V.p}>{V.h}</Ventana> : null}
    </>
  );
}
