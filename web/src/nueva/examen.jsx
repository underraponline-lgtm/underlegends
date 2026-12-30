// 🎓 EL EXAMEN DE QUIEN PRUEBA LA PÁGINA (30/12/2026). Dlx: «al finalizar, para que obtengan el pase, la página les va a tomar como un
// examen… tienen que tener algunas respuestas acertadas, no todas… los que lo pasan obtienen el pase ahí mismo». Llega en `prob.ex` de
// `/api/avisos/racha`, sólo a quien terminó sus tareas y con el examen prendido. Las preguntas, la corrección y el premio son del
// servidor (bot/examen_probadores.js): aquí se dibujan, y al terminar se sabe cuántas acertó y nunca cuáles.
//
// 🔒 Este repo es público: aquí NO va ni una pregunta, tampoco de ejemplo.
// La franja es la misma de los tres toques (`toques.css`). «Ahora no» la quita por hoy; el examen sigue en la línea de arriba y en «Tú».
import { useEffect, useState } from 'react';
import { usarCss } from '../css.js';
import { cargaTapa } from '../tapa.js';
import { Boton } from './piezas.jsx';
import { esQuieta } from './rutas.js';
import { Tiras, Ventana } from './ventana.jsx';
import CSS_TOQUES from './toques.css?inline';
import CSS from './examen.css?inline';

const W = typeof window !== 'undefined' ? window : {};
const LETRAS = 'ABCDE', HOY_NO = 'lg:ex-no', LLEVO = 'lg:ex-r';
const ERROR = { espera: 'Vas muy rápido. Espera unos minutos y sigue: lo que llevas está guardado.', no: 'Tu cuenta ya no está en la prueba. Cuéntaselo a quien te invitó.', cerrado: 'Tu turno ya cerró. Gracias por ayudar.',
  no_va: 'Este examen ya se entregó. Recarga la página para ver cómo te fue.', sin_sesion: 'Tu sesión se cerró. Entra otra vez: lo que llevas está guardado.', red: 'Sin conexión. Lo que llevas está guardado: toca de nuevo.' };
//: lo que ya ocupa el pie: la franja del tutorial y el aviso de versión
const OTRA = '.tq:not(.ex-f)', sombra = () => { const e = document.getElementById('inicio-nuevo'); return e && e.shadowRoot; };
const hoyET = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
const leer = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
const poner = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento: se contesta de corrido */ } };
const quita = (k) => { try { localStorage.removeItem(k); } catch (e) { /* nada que borrar */ } };

const mandar = (cuerpo) => fetch('/api/avisos/probador', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) })
  .then((r) => r.json()).catch(() => ({ error: 'red' }))
  .then((j) => {
    if (j.prob && W.RACHA) { W.RACHA = Object.assign({}, W.RACHA, { prob: j.prob }); try { W.dispatchEvent(new Event('lg:racha')); } catch (e) { /* sin aviso */ } }
    return j;
  });

/** Lo que lleva contestado de ESTE intento: con otras preguntas u otra cuenta, se empieza de cero */
const marcaDe = (ex, yo) => yo + '|' + ex.intento + '|' + ex.xs.map((x) => x.t.length + x.ops.join('').length).join('.');
const loQueLlevo = (ex, yo) => { const g = leer(LLEVO); return g && g.m === marcaDe(ex, yo) && Array.isArray(g.r) ? ex.xs.map((x, i) => (Number.isInteger(g.r[i]) && g.r[i] < x.ops.length ? g.r[i] : null)) : ex.xs.map(() => null); };

const Numero = ({ a, pie }) => <div className="ex-n"><b className="gr" key={a}>{a}</b><span className="gr">{pie}</span></div>;

export default function Examen({ ex, dc, ir, ruta }) {
  usarCss('n-toques', CSS_TOQUES);
  usarCss('n-examen', CSS);
  const yo = (dc && dc.id) || '', puede = ex.e === 'rendir' || ex.e === 'va', calla = esQuieta(ruta) || ['videos', 'reels'].includes(ruta.pagina), marca = ex.e === 'va' ? marcaDe(ex, yo) : '';
  const [abre, setAbre] = useState(false), [fin, setFin] = useState(null), [ofrece, setOfrece] = useState(false);
  const [va, setVa] = useState(false), [mal, setMal] = useState(''), [H, setH] = useState({ m: '', r: [], i: 0 });
  // las respuestas de este intento: al empezar (o al recargar a medias) se sigue en la primera sin contestar
  let h = H;
  if (marca && H.m !== marca) { const r = loQueLlevo(ex, yo), x = r.indexOf(null); h = { m: marca, r, i: x < 0 ? ex.n - 1 : x }; setH(h); }
  const pide = async (cuerpo, bien) => {
    setVa(true); setMal('');
    const j = await mandar(cuerpo), f = j.prob && j.prob.ex;
    setVa(false);
    if (j.error || !f) setMal(ERROR[j.error] || 'No salió. Toca de nuevo.'); else bien(f);
  };
  useEffect(() => { const f = () => { setFin(null); setMal(''); setAbre(true); }; W.addEventListener('lg:examen', f); return () => W.removeEventListener('lg:examen', f); }, []);
  // la franja: con la página a la vista y sin otra cosa abierta, y no más por hoy si dijo «Ahora no»
  useEffect(() => {
    if (!puede || calla || abre || leer(HOY_NO) === hoyET()) { setOfrece(false); return undefined; }
    // espera unos segundos: el tutorial del Lobby también tarda en salir, y va primero
    let n = 0;
    const t = setInterval(() => {
      const r = sombra();
      if (cargaTapa() || document.hidden || !r || r.querySelector('dialog[open],#lis,.nvv,' + OTRA)) { setOfrece(false); return; }
      n += 1;
      if (n > 4) setOfrece(true);
    }, 900);
    return () => clearInterval(t);
  }, [puede, calla, abre]);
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
  } else if (marca) {
    const { r, i } = h, p = ex.xs[i], ult = i === ex.n - 1;
    const pon = (x) => { setH(x); setMal(''); }, elige = (o) => { const n = r.map((x, j) => (j === i ? o : x)); pon({ m: marca, r: n, i }); poner(LLEVO, { m: marca, r: n }); };
    const sigue = () => {
      const falta = r.indexOf(null);
      if (!ult) pon({ m: marca, r, i: i + 1 }); else if (falta >= 0) { pon({ m: marca, r, i: falta }); setMal('Te faltaba ésta.'); } else pide({ op: 'responder', r }, (f) => { quita(LLEVO); setFin(f); });
    };
    V = { k: 'a', paso: i, titulo: p.t,
      v: <><Numero a={i + 1} pie={'de ' + ex.n} /><div className="ex-tk" aria-hidden="true">{ex.xs.map((_, j) => <i key={j} className={(r[j] != null ? 'si' : '') + (j === i ? ' va' : '')} />)}</div></>,
      p: <><Boton chico tono={ult ? 'v' : 'm'} cargando={va} disabled={r[i] == null} onClick={sigue}>{ult ? 'Entregar' : 'Siguiente'}</Boton>
        {i ? <button type="button" className="lk" disabled={va} onClick={() => pon({ m: marca, r, i: i - 1 })}>Atrás</button> : null}{dicho(ult && r[i] != null ? 'Al entregar ya no se cambia.' : '')}</>,
      h: <div className="ex-op" role="radiogroup" aria-label={p.t}>{p.ops.map((o, j) => (
        <label key={i + ':' + j} className={r[i] === j ? 'si' : undefined}><input type="radio" name={'ex' + i} checked={r[i] === j} disabled={va} onChange={() => elige(j)} /><b className="gr" aria-hidden="true">{LETRAS[j]}</b><span>{o}</span></label>))}</div> };
  } else if (ex.e === 'rendir') {
    const ultimo = ex.intento > 1;
    // empezar no gasta el intento: lo gasta entregar
    V = { k: 'a', paso: 'antes', titulo: ultimo ? 'Tu último intento' : 'Lo último: el examen', v: <Numero a={ex.n} pie="preguntas" />,
      p: <><Boton chico cargando={va} onClick={() => pide({ op: 'examen' }, () => {})}>Empezar</Boton>{dicho('')}</>,
      h: <><p>Son sobre la página que acabas de probar. Si aciertas {ex.pasa} o más, te llevas un <b>Pase Premium</b> en ese momento.</p>
        <ul className="fd-ok"><li><span><b>Sin reloj</b>Tómate lo que quieras en cada una.</span></li>
          <li><span><b>Puedes cerrar y seguir después</b>Lo que lleves contestado queda guardado.</span></li>
          <li><span><b>{ultimo ? 'No hay otro después' : 'Tienes ' + ex.de + ' intentos'}</b>{ultimo ? 'Si algo no lo recuerdas, míralo antes de empezar.' : 'El segundo, desde el día siguiente.'}</span></li></ul></> };
  }
  const llevo = marca ? h.r.filter((x) => x != null).length : 0;
  return (
    <>
      {ofrece && puede && !abre ? (
        <aside className="tq sin ex-f" aria-label="El examen de la prueba">
          <div className="tq-t"><h2>{marca ? 'Dejaste el examen a medias' : ex.intento > 1 ? 'Te queda un intento' : 'Falta lo último: ' + ex.n + ' preguntas'}</h2>
            <p>{!marca ? 'Son sobre la página.' : llevo ? 'Llevas ' + llevo + ' de ' + ex.n + '.' : 'Son ' + ex.n + ' preguntas.'} Con {ex.pasa} bien te llevas un Pase Premium.</p></div>
          <div className="tq-b"><button type="button" className="tq-s" onClick={() => { poner(HOY_NO, hoyET()); setOfrece(false); }}>Ahora no</button><button type="button" className="tq-v" onClick={() => setAbre(true)}>{marca ? 'Seguir' : 'Hacerlo'}</button></div>
        </aside>
      ) : null}
      {V ? <Ventana abierta={abre} alCerrar={() => { setAbre(false); setMal(''); }} k={V.k} className={'exw' + (marca && !fin ? ' pre' : '')} paso={V.paso} titulo={V.titulo} v={V.v} p={V.p}>{V.h}</Ventana> : null}
    </>
  );
}
