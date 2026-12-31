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
import { abrirOrigen } from '../drops.jsx';
import { PREMIO, gana, puntos, tramos } from '../premios_examen.js';
import { cargaTapa } from '../tapa.js';
import { useEncuesta } from './encuesta.jsx';
import { Boton } from './piezas.jsx';
import { esQuieta } from './rutas.js';
import { Tiras, Ventana } from './ventana.jsx';
import CSS_TOQUES from './toques.css?inline';
import CSS from './examen.css?inline';

const W = typeof window !== 'undefined' ? window : {};
const LETRAS = 'ABCDE', HOY_NO = 'lg:ex-no', APURO = 5;
const ERROR = { espera: 'Vas muy rápido. Espera unos minutos y sigue: lo que llevas está guardado.', no: 'Tu cuenta ya no está en la prueba. Cuéntaselo a quien te invitó.', cerrado: 'Tu turno ya cerró. Gracias por ayudar.',
  'faltan respuestas': 'Falta contestar una. Vuelve atrás y revisa.', no_va: 'Este examen ya se entregó. Recarga la página para ver cómo te fue.', sin_sesion: 'Tu sesión se cerró. Entra otra vez: lo que llevas está guardado.', red: 'Sin conexión. Lo que llevas está guardado: toca de nuevo.' };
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

/** 💬 Lo que quiera decir al final (Dlx: «al final del examen un comentario opcional»). Se manda con su botón, o con el principal si lo dejó
 * escrito: nadie pierde lo que escribió por tocar «Seguir» */
function useDicho() {
  const [tx, setTx] = useState(''), [est, setEst] = useState(''), va = useRef(false);
  const manda = async () => {
    if (va.current || est === 'ok' || tx.trim().length < 3) return;
    va.current = true; setEst('va');
    const j = await mandar({ op: 'comentar', tx: tx.trim() });
    va.current = false; setEst(j.error ? 'mal' : 'ok');
  };
  const caja = est === 'ok' ? <p className="ex-co ya" role="status"><b>Llegó. Gracias.</b></p> : (
    <form className="ex-co" onSubmit={(e) => { e.preventDefault(); manda(); }}>
      <label htmlFor="ex-co">¿Qué le cambiarías a la página? <span>Si quieres</span></label>
      <textarea id="ex-co" rows={3} maxLength={600} value={tx} onChange={(e) => { setTx(e.target.value); if (est === 'mal') setEst(''); }} />
      <button type="submit" className="lk" disabled={tx.trim().length < 3 || est === 'va'}>{est === 'va' ? 'Mandando' : 'Mandarlo'}</button>
      {est === 'mal' ? <span role="alert">No salió. Toca otra vez.</span> : null}
    </form>);
  return [caja, manda];
}
const Numero = ({ a, pie, late }) => <div className={'ex-n' + (late ? ' late' : '')}><b className="gr" key={a}>{a}</b><span className="gr">{pie}</span></div>;
/** 🪜 Los premios, del mejor al de por entregarlo (Dlx: «acomodar mejor las recompensas… si uno no alcanza el Pase, que tenga otras») */
const Escalera = ({ ex, r2 }) => (
  <ul className="ex-es">{tramos(ex).map((t) => { const [a, b] = t.x, P = PREMIO[a], foto = a === 'premium' ? 'k-insignia-premium' : P && P[2]; return (
    <li key={t.de} className={a === 'premium' ? 'pr' : undefined}><span>{r2 && foto ? <img src={r2 + '/web/' + foto + '.webp'} alt="" width="52" height="52" /> : <i aria-hidden="true" />}</span>
      <div><b>{P ? P[0] + (b ? ' y ' + PREMIO[b][0] : '') : puntos(t.pts)}</b><small>{P ? P[1] : 'Por terminarlo'}</small></div><em className="gr">{t.de}</em></li>); })}</ul>
);
/** 📖 Qué repasar antes (Dlx, 31/12/2026: «sí, ajústalo»): los cinco primeros sacaron de 4 a 7, y ninguna de las 8 tareas lleva a estas páginas.
 * 🔒 Sólo dónde mirar, nunca qué se pregunta. Al cerrar la ventana vuelve la franja, y desde ahí se empieza */
const REPASO = [['guia', 'Guía'], ['tienda', 'Tienda'], ['competencias', 'Competencias'], ['plazas', 'Plazas'], ['pase', 'Pase'], ['crews', 'Crews']];
const Repaso = ({ t, a }) => <div className="ex-rp"><p>{t}</p>{REPASO.map(([r, n]) => <button key={r} type="button" onClick={() => a(r)}>{n}</button>)}</div>;
const Rayas = ({ n, i }) => <div className="ex-tk" aria-hidden="true">{Array.from({ length: n }, (_, j) => <i key={j} className={j < i ? 'si' : j === i ? 'va' : undefined} />)}</div>;

export default function Examen({ ex, dc, r2, ir, ruta }) {
  usarCss('n-toques', CSS_TOQUES);
  usarCss('n-examen', CSS);
  const puede = ex.e === 'rendir' || ex.e === 'va', calla = esQuieta(ruta) || ['videos', 'reels'].includes(ruta.pagina), cuenta = (dc && dc.id) || '';
  const [abre, setAbre] = useState(false), [fin, setFin] = useState(null), [ofrece, setOfrece] = useState(false), [va, setVa] = useState(false), [mal, setMal] = useState('');
  // `P`: la pregunta que tiene adelante, con la hora en que se le acaba. Sólo la que acaba de llegar: una guardada traería el reloj viejo
  const [P, setP] = useState(null), [el, setEl] = useState(-1), [seg, setSeg] = useState(0), marcada = useRef(-1), sono = useRef(false), ocup = useRef(false);
  const [dicho, mandaDicho] = useDicho();
  const raiz = useRef(null);
  const enc = useEncuesta({ enc: fin || P ? null : ex.enc, cuenta, mal, Numero, Rayas, manda: async (r) => { setMal(''); const j = await mandar({ op: 'encuesta', r }); if (j.error) setMal(ERROR[j.error] || 'No salió. Toca de nuevo.'); return !j.error; } });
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

  const pie = (t) => <p className={mal ? 'ex-mal' : undefined} role={mal ? 'alert' : undefined}>{mal || t}</p>;
  let V = null;
  if (fin) {
    // `dio`: lo que ganó en este intento ('baul', 'nido', 'star' o 'puntos') · `sin`: pasó y no hay Premium guardado (1, ya se repartieron; 2, se lo da Dlx)
    const paso = fin.e === 'paso', no = fin.e === 'no', faltan = Math.max(1, (fin.pasa || 0) - fin.bien), irA = (a) => { mandaDicho(); setAbre(false); ir(a); };
    const G = PREMIO[fin.dio], abre1 = () => { mandaDicho(); setAbre(false); Promise.resolve(abrirOrigen(raiz.current, G[3])).catch(() => {}); };
    const drop = !fin.dio ? null : G ? <p><b>{paso ? 'Y además, un ' + G[0] + '.' : 'Te ganaste un ' + G[0] + '.'}</b> {G[1]}{G[3].startsWith('cofre') ? ', y 2.000 Puntos' : ''}.{paso ? <> <button type="button" className="lk" onClick={abre1}>Abrirlo</button></> : ' Si lo dejas para después, queda guardado con tus Drops.'}</p>
      : <p><b>Te llevas {puntos(fin.pts)}</b> por terminarlo. Ya están en tu cuenta.</p>;
    const foto = r2 && (paso ? 'k-insignia-premium' : G && G[2]), sigue = <button type="button" className="lk" onClick={() => { mandaDicho(); setAbre(false); }}>Seguir en la página</button>;
    V = { k: paso ? 'v' : fin.dio ? 'a' : 'n', paso: 'fin', titulo: paso ? '¡Pasaste!' : G ? '¡Te ganaste un ' + G[0] + '!' : fin.dio ? '¡Te llevas ' + fin.pts + ' Puntos!' : no ? 'Esta vez no se dio' : fin.pasa ? (faltan === 1 ? 'Te faltó una' : 'Te faltaron ' + faltan) : 'El examen ya cerró',
      v: <>{paso || fin.dio ? <Tiras /> : null}{foto && fin.n ? <div className="ex-pz"><img src={r2 + '/web/' + foto + '.webp'} alt="" /><span className="gr">{fin.bien + ' de ' + fin.n + ' bien'}</span></div> : fin.n ? <Numero a={fin.bien} pie={'de ' + fin.n + ' bien'} /> : null}</>,
      p: G && !paso ? <><Boton chico tono="v" onClick={abre1}>Abrirlo ahora</Boton>{sigue}</> : paso && !fin.sin ? <Boton chico tono="v" onClick={() => irA('inventario')}>Ver mi Premium</Boton> : no || paso || !fin.n ? <Boton chico tono="b" onClick={() => { mandaDicho(); setAbre(false); }}>Seguir en la página</Boton> : <Boton chico tono="b" onClick={() => irA('guia')}>Abrir la Guía</Boton>,
      h: <>{paso ? null : drop}{paso ? (fin.sin === 1 ? <p>Los Pases Premium de esta prueba ya se habían repartido cuando entregaste. Igual quedaste entre los que mejor conocen la página.</p>
        : fin.sin ? <p><b>Ganaste un Pase Premium.</b> Dlx te lo guarda en tu Inventario.</p>
          : <p><b>Ganaste un Pase Premium</b> y ya está guardado en tu Inventario. Vale una temporada entera, la que tú elijas.</p>)
        : no ? <p>El Pase Premium era con {fin.pasa}{fin.ult ? ', y hoy era el último día.' : ', y ya usaste tus intentos.'} Lo que probaste nos sirvió igual.</p>
          : fin.n ? <p>El Pase Premium es con {fin.pasa}. <b>Mañana tienes otro intento.</b></p> : <p>Gracias por probar la página.</p>}
      {fin.e === 'manana' ? <Repaso t="Para el próximo, repasa:" a={irA} /> : null}{paso ? drop : null}{dicho}</> };
  } else if (enc) V = enc;
  else if (P) {
    const { i, x } = P, ult = i === ex.n - 1, cero = seg <= 0;
    V = { k: seg <= APURO ? 'm' : 'a', paso: i, pre: 1, titulo: x.t,
      v: <><div role="timer" aria-label={seg + ' segundos'}><Numero a={seg} pie={seg === 1 ? 'segundo' : 'segundos'} late={seg <= APURO} /></div><Rayas n={ex.n} i={i} /></>,
      // en cero ya se mandó sola: el botón queda por si no hubo red
      p: <><Boton chico tono={ult ? 'v' : 'm'} cargando={va} disabled={!cero && el < 0} onClick={() => pide(cero ? { op: 'examen' } : { op: 'responder', r: [i, el] })}>{cero ? 'Seguir' : ult ? 'Entregar' : 'Siguiente'}</Boton>{pie('Pregunta ' + (i + 1) + ' de ' + ex.n)}</>,
      h: <div className="ex-op" role="radiogroup" aria-label={x.t}>{x.ops.map((o, j) => (
        <label key={i + ':' + j} className={el === j ? 'si' : undefined}><input type="radio" name={'ex' + i} checked={el === j} disabled={va || cero} onChange={() => elige(j)} /><b className="gr" aria-hidden="true">{LETRAS[j]}</b><span>{o}</span></label>))}</div> };
  } else if (ex.e === 'va') {
    const ya = ex.i >= ex.n;
    V = { k: 'a', paso: 'sigue' + ex.i, titulo: ex.tarde ? 'Se acabó el tiempo' : 'Vas por la ' + (ex.i + 1), v: <><Numero a={Math.min(ex.i + 1, ex.n)} pie={'de ' + ex.n} /><Rayas n={ex.n} i={ex.i} /></>,
      p: <><Boton chico tono={ya ? 'v' : 'm'} cargando={va} onClick={() => pide({ op: 'examen' })}>{ya ? 'Ver cómo te fue' : ex.tarde ? 'Ir a la ' + (ex.i + 1) : 'Seguir'}</Boton>{pie('')}</>,
      h: ya ? <p>Era la última. Lo que contestaste está guardado.</p>
        : ex.tarde ? <><p>Si tenías una marcada, ésa cuenta.</p><p><b>La {ex.i + 1} todavía no empieza.</b> Su reloj arranca cuando toques el botón.</p></>
          : <p>Lo que contestaste está guardado. <b>El reloj de esta pregunta sigue corriendo.</b></p> };
  } else if (ex.e === 'rendir') {
    const ultimo = ex.intento > 1, [a, b] = ex.s || [15, 25];
    V = { k: 'a', paso: 'antes', cl: 'esc', titulo: ultimo ? 'Tu último intento' : 'Lo último: el examen', v: <Numero a={ex.n} pie="preguntas" />,
      p: <><Boton chico cargando={va} onClick={() => pide({ op: 'examen' })}>Empezar</Boton>{pie('')}</>,
      h: <><p><b>Cada pregunta tiene su reloj</b>: {a === b ? a : 'de ' + a + ' a ' + b} segundos. {ultimo ? 'Es tu último intento: suma sólo si subes de premio.' : 'Tienes ' + ex.de + ' intentos, uno por día.'}</p>
        <Repaso t="Repasa antes de empezar:" a={(r) => { setAbre(false); ir(r); }} />
        <Escalera ex={ex} r2={r2} /></> };
  }
  const aMedias = ex.e === 'va';
  return (
    <>
      <i hidden ref={raiz} />
      {ofrece && puede && !abre ? (
        <aside className={'tq sin ex-f' + (P ? ' ex-ya' : '')} aria-label="El examen de la prueba">
          <div className="tq-t"><h2>{P ? 'Tu pregunta sigue abierta: ' + seg + ' s' : aMedias ? 'Dejaste el examen a medias' : ex.intento > 1 ? 'Te queda un intento' : ex.enc ? 'Falta lo último: tu opinión y el examen' : 'Falta lo último: ' + ex.n + ' preguntas'}</h2>
            <p>{aMedias ? 'Vas por la ' + Math.min(ex.i + 1, ex.n) + ' de ' + ex.n + ': ' + gana(ex) : gana(ex).replace(/^c/, 'C')}</p></div>
          <div className="tq-b">{P ? null : <button type="button" className="tq-s" onClick={() => { poner(HOY_NO, hoyET()); setOfrece(false); }}>Ahora no</button>}<button type="button" className="tq-v" onClick={abrir}>{aMedias ? 'Seguir' : 'Hacerlo'}</button></div>
        </aside>
      ) : null}
      {V ? <Ventana abierta={abre} alCerrar={() => { setAbre(false); setMal(''); }} k={V.k} className={'exw' + (V.pre ? ' pre' : '') + (V.cl ? ' ' + V.cl : '')} paso={V.paso} titulo={V.titulo} v={V.v} p={V.p}>{V.h}</Ventana> : null}
    </>
  );
}
