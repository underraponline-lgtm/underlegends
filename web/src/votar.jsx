// 🗳️ VOTAR LAS RIMAS DE UN VIDEO (`#/votar/<video>`, 19/12/2026): el staff de la página y la Directiva, con el link que les pasa
// Dlx. Una rima por pantalla: se escucha, se lee y se le pone una nota del 1 al 10 o «No la pondría». Cada toque queda guardado,
// así que se puede seguir después. En ciego: el orden es distinto para cada uno y no dice de quién es la rima hasta enviar. Lo que
// no se puede ver ni llega acá (bot/voto_rimas.js, que también comprueba quién entra).
import { useCallback, useEffect, useRef, useState } from 'react';
import { hora } from './liga.js';
import { DosToques, Ico } from './piezas.jsx';
import CSS from './css/votar.css?inline';
import { usarCss } from './css.js';

const W = window;
usarCss('votar', CSS);
const NOTAS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const mmss = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
const coma = (x) => x.toLocaleString('es', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const cuando = (ms) => { const f = new Date(ms); return f.toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' }) + ' a las ' + hora(f); };
async function pedir(ruta, cuerpo) {
  const r = await fetch('/api/voto' + ruta, cuerpo ? { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) }
    : { credentials: 'same-origin', cache: 'no-store' });
  const j = await r.json().catch(() => ({ error: 'red' }));
  return Object.assign(j, { estado: r.status });
}

/** ▶ El audio de una rima: botón grande, barra y cuánto dura. Al cambiar de rima se detiene. */
function Sonido({ src, dur, alFallar }) {
  const a = useRef(null);
  const [va, setVa] = useState(false);
  const [t, setT] = useState(0);
  const [d, setD] = useState(dur);
  const [mal, setMal] = useState(false);
  const dar = () => {
    const x = a.current;
    if (!x) return;
    setMal(false);
    if (x.paused) x.play().catch(() => { /* el error lo cuenta onError */ }); else x.pause();
  };
  return (
    <div className="vt-son">
      <audio ref={a} src={src} preload="metadata" onPlay={() => setVa(true)} onPause={() => setVa(false)} onEnded={() => { setVa(false); setT(0); }}
        onTimeUpdate={(e) => setT(e.target.currentTime)} onLoadedMetadata={(e) => { if (isFinite(e.target.duration)) setD(e.target.duration); }}
        onError={() => { setVa(false); if (alFallar()) return; setMal(true); }} />
      <button type="button" className="vt-play" aria-label={va ? 'Pausar' : 'Escuchar'} onClick={dar}>
        <svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor" aria-hidden="true">{va ? <path d="M6 4h4v16H6zM14 4h4v16h-4z" /> : <path d="M7 4l13 8-13 8z" />}</svg></button>
      <input type="range" min="0" max={Math.max(1, d)} step="0.1" value={Math.min(t, d)} aria-label="Por dónde va el audio" aria-valuetext={mmss(t) + ' de ' + mmss(d)}
        onChange={(e) => { const v = Number(e.target.value); setT(v); if (a.current) a.current.currentTime = v; }} />
      <span className="vt-t">{mmss(t)} / {mmss(d)}</span>
      {mal ? <p className="vt-mal" role="alert">No se pudo escuchar. Revisa tu conexión y toca otra vez.</p> : null}
    </div>
  );
}

function Resultado({ d }) {
  const va = d.cerrada ? 'Así quedó' : 'Así va por ahora';
  return (
    <section className="vt-res">
      <h2>{va}</h2>
      <p>{d.votaron === 1 ? 'Envió sus votos 1 persona' : 'Enviaron sus votos ' + d.votaron + ' personas'}. Es la opinión de todos: el orden final del video lo decide Dlx.</p>
      <ol>{d.resultado.map((x, i) => (
        <li key={i}><b className="vt-pos">{i + 1}</b><span><b>{x.quien}</b><small>{x.ev}</small></span>
          <span className="vt-prom">{x.nota == null ? <small>sin votos</small> : <b>{coma(x.nota)}</b>}<small>{x.tuya == null ? 'no la votaste' : x.tuya === 0 ? 'tú: no la pondrías' : 'tú: ' + x.tuya}</small></span></li>
      ))}</ol>
    </section>
  );
}

const Aviso = ({ t, children }) => <section className="sec vt"><div className="vt-aviso"><h1>{t}</h1>{children}</div></section>;

export function Votar({ dc, v }) {
  const [d, setD] = useState(null);
  const [i, setI] = useState(0);
  const [msg, setMsg] = useState('');
  const [guarda, setGuarda] = useState('');
  const [ocup, setOcup] = useState(false);
  const pedidoNuevo = useRef(0);
  const caja = useRef(null);
  const traer = useCallback(async (alPrincipio) => {
    const j = await pedir('?v=' + encodeURIComponent(v)).catch(() => ({ error: 'red' }));
    // lo que falta, primero: quien vuelve sigue donde quedó
    if (j.ok && alPrincipio) setI(Math.max(0, j.rimas.findIndex((x) => x.nota === null)));
    setD((x) => (j.ok || !x || !x.ok ? j : x));
  }, [v]);
  useEffect(() => { traer(true); }, [traer, dc && dc.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!d) return <Aviso t="Votación"><p>Cargando…</p></Aviso>;
  if (d.estado === 401) {
    return <Aviso t="Votación privada"><p>Entra con Discord para votar. Es para el staff de la página y la Directiva.</p>
      <button type="button" className="btn verde" onClick={() => { if (W.urlLogin) W.location.href = W.urlLogin('s'); }}>Entrar con Discord</button></Aviso>;
  }
  if (d.estado === 403) return <Aviso t="Votación privada"><p>Esta votación es para el staff de la página y la Directiva. Si eres parte, entra con la cuenta de Discord que tiene tu rol.</p></Aviso>;
  if (d.estado === 404) return <Aviso t="No está"><p>Esa votación no existe o todavía no se abrió. Revisa el link.</p></Aviso>;
  if (!d.ok) {
    return <Aviso t="No cargó"><p>{d.error === 'discord' ? 'Discord no contestó y no pude ver tu rol.' : 'No pude traer la votación.'} Prueba en un rato.</p>
      <button type="button" className="btn verde" onClick={() => { setD(null); traer(true); }}>Probar de nuevo</button></Aviso>;
  }
  const hechas = d.rimas.filter((x) => x.nota !== null).length, n = d.rimas.length, x = d.rimas[i];
  const cab = (
    <header className="vt-cab">
      <p className="vt-kick">Votación privada</p>
      <h1>{d.nombre}</h1>
      <p>{d.enviada ? 'Ya enviaste tus votos. Gracias.' : d.cerrada ? 'Cerró el ' + cuando(d.cierra) + '.' : 'Cierra el ' + cuando(d.cierra) + '.'}</p>
    </header>
  );
  if (d.resultado) return <section className="sec vt">{cab}<Resultado d={d} /></section>;
  if (!x) return <section className="sec vt">{cab}<p>No hay rimas para que votes.</p></section>;
  const ir = (j) => {
    setI(Math.max(0, Math.min(n - 1, j))); setMsg(''); setGuarda('');
    // en el teléfono la letra larga deja los botones abajo: la rima nueva se ve desde su principio
    if (caja.current && caja.current.getBoundingClientRect().top < 0) caja.current.scrollIntoView({ block: 'start' });
  };
  const poner = async (nota) => {
    const nueva = x.nota === nota ? null : nota, antes = x.nota, c = x.c;
    const dejar = (y) => setD((z) => Object.assign({}, z, { rimas: z.rimas.map((r) => (r.c === c ? Object.assign({}, r, { nota: y }) : r)) }));
    dejar(nueva); setMsg(''); setGuarda('Guardando…');
    const j = await pedir('/votar', { v, c, nota: nueva }).catch(() => ({ error: 'red' }));
    if (j.ok) { setGuarda('Guardado'); return; }
    dejar(antes); setGuarda('');
    if (j.error === 'cerrada' || j.error === 'enviada') traer(false);
    setMsg(j.error === 'cerrada' ? 'La votación ya cerró.' : j.estado === 401 ? 'Tu sesión venció: entra de nuevo para seguir. Lo que votaste está guardado.' : 'Esa nota no se guardó. Revisa tu conexión y tócala otra vez.');
  };
  const enviar = async () => {
    setOcup(true); setMsg('');
    const j = await pedir('/enviar', { v }).catch(() => ({ error: 'red' }));
    setOcup(false);
    if (j.ok) { setD(j); if (W.scrollTo) W.scrollTo(0, 0); return; }
    if (j.error === 'faltan' || j.error === 'cerrada') await traer(j.error === 'faltan');
    setMsg(j.error === 'faltan' ? 'Te faltan ' + j.faltan + ' rimas.' : j.error === 'cerrada' ? 'La votación ya cerró.' : 'No se pudo enviar. Prueba de nuevo: tus notas están guardadas.');
  };
  return (
    <section className="sec vt">
      {cab}
      {d.tuyas ? <p className="vt-tuya">Hay {d.tuyas === 1 ? 'una rima tuya' : d.tuyas + ' rimas tuyas'} en esta votación: no te aparece, porque nadie se vota a sí mismo.</p> : null}
      <div className="vt-g">
        <article className="vt-una" ref={caja} aria-label={'Rima ' + (i + 1) + ' de ' + n}>
          <div className="vt-una-c"><h2>Rima {i + 1}<small> de {n}</small></h2><span role="status">{guarda}</span></div>
          <Sonido key={x.c} src={x.audio} dur={x.dur} alFallar={() => {
            // el link del audio vence a las 2 horas: se pide uno nuevo, una vez por rima
            if (pedidoNuevo.current === x.audio) return false;
            pedidoNuevo.current = x.audio; traer(false); return true;
          }} />
          {x.letra ? <p className="vt-letra">{x.letra}</p> : null}
          <div className="vt-notas" role="group" aria-label="Tu nota">{NOTAS.map((k) => (
            <button key={k} type="button" className={x.nota === k ? 'on' : ''} aria-pressed={x.nota === k} onClick={() => poner(k)}>{k}</button>))}</div>
          <button type="button" className={'vt-no' + (x.nota === 0 ? ' on' : '')} aria-pressed={x.nota === 0} onClick={() => poner(0)}>No la pondría</button>
          {msg ? <p className="vt-mal" role="alert">{msg}</p> : null}
          <div className="vt-nav">
            <button type="button" className="btn borde2" disabled={!i} onClick={() => ir(i - 1)}>Anterior</button>
            <button type="button" className="btn negro" disabled={i === n - 1} onClick={() => ir(i + 1)}>Siguiente <Ico n="flecha" t={18} /></button>
          </div>
          {hechas === n ? <p className="vt-ya" role="status">Ya votaste todas. Revisa tus notas y envíalas.</p> : null}
        </article>
        <aside className="vt-lado">
          <h2>Tus notas<small> {hechas} de {n}</small></h2>
          <ol>{d.rimas.map((y, j) => (
            <li key={y.c}><button type="button" className={(j === i ? 'on' : '') + (y.nota === null ? ' falta' : '')} aria-current={j === i ? 'true' : undefined}
              aria-label={'Rima ' + (j + 1) + ', ' + (y.nota === null ? 'sin nota' : y.nota === 0 ? 'no la pondrías' : 'tu nota es ' + y.nota)} onClick={() => ir(j)}>
              <small>{j + 1}</small><b>{y.nota === null ? '·' : y.nota === 0 ? 'No' : y.nota}</b></button></li>
          ))}</ol>
          {hechas === n ? <><DosToques className="btn verde" confirmar="¿Enviar? Ya no se cambian" disabled={ocup} onClick={enviar}>{ocup ? 'Enviando…' : 'Enviar mis votos'}</DosToques>
            <p>Al enviar ves cómo va la votación, y tus notas ya no se cambian.</p></>
            : <p>Cada nota se guarda sola: puedes cerrar y seguir después. Cuando estén todas, las envías.</p>}
        </aside>
      </div>
    </section>
  );
}
