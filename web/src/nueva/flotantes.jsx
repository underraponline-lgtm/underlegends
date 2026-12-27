// Lo que flota abajo en la página nueva, sólo para verificados y nunca en las páginas serias: el Drop por abrir, a la
// derecha, y la radio, a la izquierda. Cada uno se dibuja sólo si hay con qué: sin Drop cerrado no hay botón, y con la
// radio apagada (`on: 0`) no hay radio. Se baja aparte (lo pide `cascara.jsx`): arrastra el escenario de los Drops.
import { useEffect, useRef, useState } from 'react';
import { abrirPrimero, useDrops } from '../drops.jsx';

const W = typeof window !== 'undefined' ? window : {};
const NOMBRE_CANAL = { canciones: 'Temas', beats: 'Beats', rimas: 'Rimas' };

// ── la radio: en vivo e igual para todos. Qué suena sale de la hora del servidor, no de la de este aparato ──
let radioP = null, radioT = 0;
function pedirRadio() {
  if (radioP && Date.now() - radioT < 120000) return radioP;
  radioT = Date.now();
  radioP = fetch('/api/radio', { headers: { accept: 'application/json' } }).then(async (r) => {
    if (!r.ok) return null;
    const j = await r.json().catch(() => null);
    if (!j || !j.ok) return null;
    const h = Number(r.headers.get('x-lg-ahora')) || Date.now();
    return Object.assign(j, { h, p: performance.now() });
  }).catch(() => null);
  return radioP;
}
/** Qué suena ahora en un canal: `{ id, titulo, quien, en }` (`en`: segundos ya corridos de esa pista), o `null` */
export function sonando(R, canal) {
  const l = (canal && canal.l) || [];
  const T = l.reduce((s, x) => s + (Number(x[3]) || 0), 0);
  if (!R || !T) return null;
  const ahora = R.h + (performance.now() - R.p);
  let p = (((ahora - Number(canal.ep || 0)) / 1000) % T + T) % T;
  for (const x of l) {
    const s = Number(x[3]) || 0;
    if (p < s) return { id: x[0], titulo: x[1], quien: x[2], en: p, dura: s };
    p -= s;
  }
  return null;
}
function Radio() {
  const [R, setR] = useState(null);
  const [ci, setCi] = useState(0);
  const [suena, setSuena] = useState(false);
  const [, setTic] = useState(0);
  const audio = useRef(null);
  useEffect(() => {
    let vivo = true;
    // una respuesta que falla no apaga la radio: queda lo que había
    const pide = () => pedirRadio().then((j) => { if (vivo && j) setR(j); });
    pide();
    const t = setInterval(() => { if (!document.hidden) pide(); }, 150000);
    const vis = () => { if (!document.hidden) pide(); };
    document.addEventListener('visibilitychange', vis);
    return () => { vivo = false; clearInterval(t); document.removeEventListener('visibilitychange', vis); };
  }, []);
  const canales = R && R.on ? (R.canales || []).filter((c) => c && (c.l || []).length) : [];
  const canal = canales[Math.min(ci, canales.length - 1)] || null;
  const S = canal ? sonando(R, canal) : null;
  const src = S && R.base ? R.base + canal.c + '/' + S.id + '.mp3' : '';
  // el título cambia solo cuando termina la pista, aunque no esté sonando
  useEffect(() => {
    if (!S) return undefined;
    const t = setTimeout(() => setTic((n) => n + 1), Math.max(1000, (S.dura - S.en) * 1000 + 300));
    return () => clearTimeout(t);
  }, [src]); // eslint-disable-line react-hooks/exhaustive-deps
  // sonando: la pista de ahora, desde el punto en que va
  useEffect(() => {
    const a = audio.current;
    if (!a) return;
    if (!suena || !src) { a.pause(); return; }
    const ya = sonando(R, canal);
    if (a.getAttribute('data-src') !== src) { a.setAttribute('data-src', src); a.src = src; }
    const poner = () => { try { if (ya && Math.abs(a.currentTime - ya.en) > 3) a.currentTime = ya.en; } catch (e) { /* todavía sin datos */ } };
    a.addEventListener('loadedmetadata', poner, { once: true });
    poner();
    const q = a.play();
    if (q && q.catch) q.catch(() => setSuena(false));
  }, [suena, src]); // eslint-disable-line react-hooks/exhaustive-deps
  // una ventana abierta o un video con sonido la callan; al cerrar sigue sola
  useEffect(() => {
    if (!suena) return undefined;
    const t = setInterval(() => {
      const a = audio.current, r = a && a.getRootNode ? a.getRootNode() : null;
      const tapa = !!(r && r.querySelector && r.querySelector('dialog[open]'));
      if (a) a.muted = tapa;
    }, 700);
    return () => clearInterval(t);
  }, [suena]);
  if (!canal || !S) return null;
  return (
    <div className={'nv-radio' + (suena ? ' on' : '')}>
      <audio ref={audio} preload="none" onEnded={() => setTic((n) => n + 1)} />
      <button type="button" className="nv-radio-b" aria-pressed={suena} aria-label={suena ? 'Pausar la radio' : 'Oír la radio'} onClick={() => setSuena((v) => !v)}>
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{suena ? <path d="M6 5h4v14H6zM14 5h4v14h-4z" /> : <path d="M9 3v11.2A3.5 3.5 0 1 0 11 17V7h6V3z" />}</svg>
      </button>
      <div className="nv-radio-t">
        <b>{S.titulo}</b>
        <span>{S.quien}</span>
        {suena && canales.length > 1 ? (
          <div role="group" aria-label="Canal">
            {canales.map((c, i) => <button key={c.c} type="button" aria-pressed={c === canal} onClick={() => setCi(i)}>{NOMBRE_CANAL[c.c] || c.c}</button>)}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function Drop({ dc }) {
  const D = useDrops(dc);
  const n = D ? (D.cerrados || []).filter((c) => !(D.miembro === false && /merito/.test(String(c.origen || '')))).length : 0;
  if (!n) return null;
  return (
    <button type="button" className="nv-flo" aria-label={n === 1 ? 'Tienes un Drop por abrir' : 'Tienes ' + n + ' Drops por abrir'} onClick={(e) => abrirPrimero(e.currentTarget)}>
      <i aria-hidden="true">{n}</i>
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 9h18v3H3zM5 13h6v8H5zM13 13h6v8h-6zM8.500 3c1.800 0 3 1.400 3.500 3 .500-1.600 1.700-3 3.500-3a2.500 2.500 0 0 1 0 5h-7a2.500 2.500 0 0 1 0-5z" /></svg>
      <span>Drop</span>
    </button>
  );
}

export default function Flotantes({ dc }) {
  return (
    <>
      <Radio />
      <Drop dc={dc} />
    </>
  );
}
