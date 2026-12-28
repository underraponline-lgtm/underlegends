// Votar las rimas de un video (`#/votar/<video>`), calcada de la maqueta: una rima por pantalla, del 1 al 10 o «No va en el
// video». La cañería es la de hoy (`/api/voto`, bot/voto_rimas.js), que comprueba quién entra: cada toque se guarda solo y no
// se dice de quién es la rima hasta enviar. El CSS es `votar_maq.css`, bajo `.su`.
import { useCallback, useEffect, useRef, useState } from 'react';
import { usarCss } from '../../css.js';
import maq from './votar_maq.css?inline';
import css from './votar.css?inline';
import { hora, quienMira } from '../../liga.js';
import { Foto } from '../piezas.jsx';
import { Libre, useVotos } from '../votacion.jsx';

const W = typeof window !== 'undefined' ? window : {};
const mm = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
const coma = (x) => x.toLocaleString('es', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const cuando = (ms) => { const f = new Date(ms); return f.toLocaleDateString('es', { weekday: 'long' }) + ', ' + hora(f); };
const elDia = (ms) => { const f = new Date(ms); return f.toLocaleDateString('es', { weekday: 'long' }) + ' a las ' + hora(f); };
async function pedir(ruta, cuerpo) {
  const r = await fetch('/api/voto' + ruta, cuerpo ? { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) }
    : { credentials: 'same-origin', cache: 'no-store' });
  const j = await r.json().catch(() => ({ error: 'red' }));
  return Object.assign(j, { estado: r.status });
}
const entrar = () => { if (W.urlLogin) W.location.href = W.urlLogin('s'); };

/** El audio de una rima. Al cambiar de rima se detiene (lleva `key`) */
function Sonido({ src, dur, alFallar }) {
  const a = useRef(null);
  const [va, setVa] = useState(false);
  const [t, setT] = useState(0);
  const [d, setD] = useState(dur || 1);
  const [mal, setMal] = useState(false);
  const dar = () => { const x = a.current; if (!x) return; setMal(false); if (x.paused) x.play().catch(() => { /* lo cuenta onError */ }); else x.pause(); };
  return (
    <>
      <div className="vo-p">
        <audio ref={a} src={src} preload="metadata" onPlay={() => setVa(true)} onPause={() => setVa(false)} onEnded={() => { setVa(false); setT(0); }}
          onTimeUpdate={(e) => setT(e.target.currentTime)} onLoadedMetadata={(e) => { if (isFinite(e.target.duration)) setD(e.target.duration); }}
          onError={() => { setVa(false); if (alFallar()) return; setMal(true); }} />
        <button type="button" aria-pressed={va} aria-label={va ? 'Pausar' : 'Escuchar'} onClick={dar} />
        <input type="range" min="0" max={Math.max(1, d)} step=".1" value={Math.min(t, d)} aria-label="Por dónde va el audio" aria-valuetext={mm(t) + ' de ' + mm(d)}
          onChange={(e) => { const v = Number(e.target.value); setT(v); if (a.current) a.current.currentTime = v; }} />
        <time>{mm(t)} de {mm(d)}</time>
      </div>
      {mal ? <p role="alert">No se pudo escuchar. Revisa tu conexión y toca otra vez.</p> : null}
    </>
  );
}

const Alto = ({ t, p, b, hace }) => <div className="vo-f"><h1 className="gr" id="voh">{t}</h1><p>{p}</p>{b ? <button type="button" className="bt" onClick={hace}>{b}</button> : null}</div>;

function Resultado({ d }) {
  return (
    <div className="vo-r"><h1 className="gr" id="voh">{d.cerrada ? 'Así quedó' : 'Listo, enviadas'}</h1>
      <p>{d.cerrada ? 'La votación cerró. Así la dejaron las notas de todo el staff.' : 'Así va por ahora, con las notas de todo el staff. Se cierra el ' + elDia(d.cierra) + '.'}</p>
      <ol>{d.resultado.map((x, i) => (
        <li key={i}><b className="gr">{i + 1}</b><span>{x.quien}{x.ev ? ', ' + x.ev : ''}</span><b className="gr pr">{x.nota == null ? '' : coma(x.nota)}</b><em>Tú: <b>{x.tuya == null ? 'Sin nota' : x.tuya === 0 ? 'No' : x.tuya}</b></em></li>
      ))}</ol>
    </div>
  );
}

function Votando({ v, d, setD, traer }) {
  const R = d.rimas, N = R.length;
  const [i, setI] = useState(() => Math.max(0, R.findIndex((x) => x.nota === null)));
  const [men, setMen] = useState('');
  const [dos, setDos] = useState(false);
  const [ocup, setOcup] = useState(false);
  const nuevo = useRef(0);
  const caja = useRef(null);
  const x = R[Math.min(i, N - 1)];
  const falta = R.map((_, j) => j).filter((j) => R[j].nota === null);
  const va = (j) => { setI(j); setMen(''); setDos(false); if (caja.current && caja.current.getBoundingClientRect().top < 0) caja.current.scrollIntoView({ block: 'start' }); };
  const poner = async (nota) => {
    const antes = x.nota, nueva = antes === nota ? null : nota, c = x.c;
    const dejar = (y) => setD((z) => ({ ...z, rimas: z.rimas.map((r) => (r.c === c ? { ...r, nota: y } : r)) }));
    dejar(nueva); setDos(false); setMen('Guardando');
    const j = await pedir('/votar', { v, c, nota: nueva }).catch(() => ({ error: 'red' }));
    if (j.ok) { setMen('Guardado'); return; }
    dejar(antes);
    if (j.estado === 401) { setD({ estado: 401, venc: i + 1 }); return; }
    if (j.error === 'cerrada' || j.error === 'enviada') traer();
    setMen(j.error === 'cerrada' ? 'La votación ya cerró.' : 'No se guardó. Tócala otra vez.');
  };
  // con el teclado: los números son la nota (el 0 es el 10)
  const p = useRef(poner);
  p.current = poner;
  useEffect(() => {
    const f = (e) => {
      const t = (e.composedPath && e.composedPath()[0]) || e.target;
      if (!/^\d$/.test(e.key) || e.ctrlKey || e.metaKey || e.altKey || (t.matches && t.matches('input,select,textarea'))) return;
      p.current(Number(e.key) || 10);
    };
    document.addEventListener('keydown', f);
    return () => document.removeEventListener('keydown', f);
  }, []);
  const enviar = async () => {
    if (!dos) { setDos(true); setMen('Después ya no se cambian.'); return; }
    setOcup(true);
    const j = await pedir('/enviar', { v }).catch(() => ({ error: 'red' }));
    setOcup(false); setDos(false);
    if (j.ok) { setD(j); W.scrollTo(0, 0); return; }
    if (j.error === 'faltan' || j.error === 'cerrada') await traer();
    setMen(j.error === 'faltan' ? 'Te faltan ' + j.faltan + ' rimas.' : j.error === 'cerrada' ? 'La votación ya cerró.' : 'No se pudo enviar. Tus notas están guardadas.');
  };
  const ya = x.nota !== null;
  const sig = falta.find((j) => j > i);
  const boton = !falta.length ? [dos ? 'Sí, enviar ya' : 'Enviar mis notas', enviar, '']
    : ya ? [i === N - 1 || (R[i + 1] && R[i + 1].nota !== null) ? 'La que falta' : 'Siguiente', () => va(sig === undefined ? falta[0] : sig), ''] : ['Saltarla', () => va((i + 1) % N), ' k2'];
  return (
    <>
      <div ref={caja}>
        <div className="vo-c"><h1 className="gr" id="voh">{d.nombre}</h1><p>Hasta el {cuando(d.cierra)}</p></div>
        <div className="vo-b" role="img" aria-label={(N - falta.length) + ' de ' + N + ' votadas'}>{R.map((r, j) => <i key={r.c} className={j === i ? 'a' : r.nota !== null ? 'o' : ''} />)}</div>
        <div className="vo-l"><blockquote className="gr">{x.letra || 'Escúchala: esta no tiene la letra escrita'}</blockquote><p>Rima {i + 1} de {N}.{x.ev ? ' ' + x.ev + '.' : ''}</p></div>
        {x.audio ? <Sonido key={x.c} src={x.audio} dur={x.dur} alFallar={() => {
          // el enlace del audio vence a las dos horas: se pide uno nuevo, una vez por rima
          if (nuevo.current === x.audio) return false;
          nuevo.current = x.audio; traer(); return true;
        }} /> : null}
        <div className="vo-n" role="group" aria-label="Tu nota, del 1 al 10">{Array.from({ length: 10 }, (_, k) => <button key={k} type="button" aria-pressed={x.nota === k + 1} onClick={() => poner(k + 1)}>{k + 1}</button>)}</div>
        <div className="vo-e"><span>1, floja</span><b>Ponle nota</b><span>10, abre el video</span></div>
        <div className="vo-s"><button type="button" className="vo-no" aria-pressed={x.nota === 0} onClick={() => poner(0)}>No va en el video</button><span role="status">{men}</span>
          <button type="button" className={'bt n' + boton[2]} aria-disabled={ocup || undefined} disabled={ocup} onClick={boton[1]}>{ocup ? 'Enviando' : boton[0]}</button></div>
      </div>
      <aside className="vo-t"><h2 className="gr">Tus notas</h2>
        <ol>{R.map((r, j) => (
          <li key={r.c}><button type="button" aria-current={j === i || undefined} aria-label={'Rima ' + (j + 1) + ', ' + (r.nota === 0 ? 'no va en el video' : r.nota !== null ? 'nota ' + r.nota : 'sin votar')} onClick={() => va(j)}>Rima {j + 1}<b className="gr">{r.nota === 0 ? 'No' : r.nota === null ? '' : r.nota}</b></button></li>
        ))}</ol>
        <p>Son privadas.{d.tuyas ? (d.tuyas === 1 ? ' Hay una rima tuya en la votación: esa no te sale.' : ' Hay ' + d.tuyas + ' rimas tuyas en la votación: esas no te salen.') : ''}</p></aside>
    </>
  );
}

/** La votación que abre Dlx para toda la gente (`#/votar/gente`): los votos son los de las encuestas de siempre */
function DeGente({ liga, ini }) {
  const { mio, est } = useVotos(), E = liga.encuesta('libre');
  if (!E) return <Alto t="No hay nada para votar" p="La votación ya cerró, o todavía no sale. Prueba en un rato." b="Ir al inicio" hace={ini} />;
  return <div className="vo-f vo-g"><h1 className="gr" id="voh">{E.t}</h1><p>Cierra el {elDia(Date.parse(E.hasta))}.</p><Libre E={E} mi={mio[E.id]} e={est[E.id] || {}} /></div>;
}

export default function Votar({ liga, ruta, ir }) {
  usarCss('n-votar', maq);
  usarCss('n-votar-ge', css);
  const v = ruta.partes[0] || '';
  const dc = quienMira().dc;
  const [d, setD] = useState(null);
  const traer = useCallback(async () => {
    const j = await pedir('?v=' + encodeURIComponent(v)).catch(() => ({ error: 'red' }));
    setD((x) => (j.ok || !x || !x.ok ? j : x));
  }, [v]);
  const id = dc && dc.id;
  useEffect(() => { if (v !== 'gente') traer(); }, [traer, id, v]);
  const ini = () => ir('');
  let c;
  if (v === 'gente') c = <DeGente liga={liga} ini={ini} />;
  else if (!d) c = <Alto t="Las rimas" p="Buscando las que te tocan." />;
  else if (d.estado === 401) {
    c = d.venc ? <Alto t="Se cerró tu sesión" p={'Entra otra vez y sigues en la rima ' + d.venc + '. Tus notas están guardadas.'} b="Entrar y seguir" hace={entrar} />
      : <Alto t="Entra para votar" p="Esta votación es del staff. Con tu cuenta sabemos que eres tú y guardamos cada nota." b="Entrar" hace={entrar} />;
  } else if (d.estado === 403) c = <Alto t="Es sólo para el staff" p="Tu cuenta no está en la lista. Si te pasaron el enlace, pídele a quien te lo mandó que te sume." b="Ir al inicio" hace={ini} />;
  else if (d.estado === 404) c = <Alto t="Esta votación ya no está" p="El enlace está mal o se borró. Pide el nuevo a quien te lo mandó." b="Ir al inicio" hace={ini} />;
  else if (!d.ok) c = <Alto t="No cargaron las rimas" p="Puede ser tu conexión. Las notas que ya pusiste están guardadas." b="Probar otra vez" hace={() => { setD(null); traer(); }} />;
  else if (d.resultado) c = <Resultado d={d} />;
  else if (!d.rimas.length) c = <Alto t="Todavía no hay rimas" p="La votación está armada, pero falta cargar las rimas. Vuelve en un rato." b="Ir al inicio" hace={ini} />;
  else c = <Votando key={v} v={v} d={d} setD={setD} traer={traer} />;
  return (
    <main className="su"><section className="vo" aria-labelledby="voh"><Foto className="su-bg" src={liga.d.r2 ? liga.d.r2 + '/web/ia-microfono.webp' : ''} lazy={false} /><div className="an" id="vog">{c}</div></section></main>
  );
}
