// Dos piezas de la Entrada: el camino de los nuevos (seis paradas) y las salas que suenan.
// ⚠️ El camino no escribe premios: cuánto da cada parada lo decide el servidor y aquí no llega sin cuenta.
// ⚠️ El ritmo de las salas se fabrica en el navegador (no se baja ninguna canción) y es sólo una muestra del estilo.
import { useEffect, useRef, useState } from 'react';
import { Boton } from '../piezas.jsx';

const W = typeof window !== 'undefined' ? window : {};

// ── el camino de los nuevos ──
const PARADAS = [
  ['Entra', 'Con tu cuenta, en un toque. Es gratis.'],
  ['Verifícate', 'Eliges tu país y sale tu primera tarjeta, la de Servidor.'],
  ['Escucha un evento', 'Entra a la llamada y mira cómo es. No tienes que rapear.'],
  ['Compite una vez', 'Con una participación ya estás en el ranking.'],
  ['Compite otra vez', 'Si es en los 7 días del primero, ese evento vale más.'],
  ['Abre tu caja', 'La ganas al completar tus misiones de los primeros días.'],
];

export function Camino({ liga, dc, ir, entrar }) {
  const ev = (liga.yo && liga.yo.ev) || 0;
  const hechas = [!!(dc && dc.id), !!(dc && dc.clave), ev >= 1, ev >= 1, ev >= 2, false];
  const ahora = hechas.indexOf(false);
  const sigue = !dc ? ['Entrar gratis', entrar]
    : ahora === 1 ? ['Verificarme', () => ir('cuenta/verificar')]
      : ahora < 5 ? ['Ver los eventos', () => ir('eventos')] : ['Ir al Lobby', () => ir('')];
  return (
    <section className="cam2" aria-labelledby="en-cam"><div className="an">
      <div className="tit"><div><h2 id="en-cam">Tus primeros pasos</h2><p>Seis paradas. Se hacen a tu ritmo y no se vencen.</p></div></div>
      <ol className="par">{PARADAS.map(([t, x], i) => (
        <li key={t} className={hechas[i] ? 'ya' : i === ahora ? 'si' : undefined} aria-current={i === ahora ? 'step' : undefined}>
          <b className="gr" aria-hidden="true">{i === 5 ? '' : i + 1}</b>
          <h3 className="gr">{t}{hechas[i] ? <span className="ocu"> (hecho)</span> : null}</h3>
          <p>{x}</p>
        </li>
      ))}</ol>
      <Boton tono="n" onClick={sigue[1]}>{sigue[0]}</Boton>
    </div></section>
  );
}

// ── las salas ──
const NOMBRE = { boombap: 'Boombap', tempo: 'Doble tempo', drill: 'Drill', mix: 'Mix' };
const RIT = [
  { b: 90, s: 0.17, k: [0, 7, 10], c: [4, 12], h: [0, 2, 4, 6, 8, 10, 12, 14], n: [[0, 33], [7, 33], [10, 36]], m: [[0, 57], [0, 60], [0, 64], [10, 55], [10, 59]] },
  { b: 98, s: 0, k: [0, 3, 8, 11], c: [4, 12], h: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], n: [[0, 31], [3, 31], [8, 34], [11, 29]], m: [[0, 67], [3, 70], [6, 74], [8, 70], [11, 67], [14, 65]] },
  { b: 142, s: 0, k: [0, 6, 11], c: [8, 14], h: [0, 3, 6, 8, 11, 14], n: [[0, 29], [6, 32], [11, 27]], m: [[0, 65], [4, 68], [8, 72], [12, 68]] },
];
const CUAL = { boombap: 0, tempo: 1, drill: 2 };
const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);

function golpe(c, ruido, o, t, r, i) {
  const G = (v, d, a = 0.002) => {
    const g = c.createGain();
    g.gain.setValueAtTime(1e-4, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(1e-4, t + d);
    g.connect(o);
    return g;
  };
  const O = (ty, f, g, d) => { const x = c.createOscillator(); x.type = ty; x.frequency.setValueAtTime(f, t); x.connect(g); x.start(t); x.stop(t + d); return x; };
  const R = (f, g, d) => { const x = c.createBufferSource(); const q = c.createBiquadFilter(); x.buffer = ruido; q.type = 'highpass'; q.frequency.value = f; x.connect(q).connect(g); x.start(t, Math.random() * 0.4, d); };
  if (r.k.includes(i)) O('sine', 150, G(0.95, 0.32), 0.34).frequency.exponentialRampToValueAtTime(44, t + 0.11);
  if (r.c.includes(i)) { R(1500, G(0.42, 0.19), 0.2); O('triangle', 190, G(0.3, 0.11), 0.12); }
  if (r.h.includes(i)) R(7600, G(i % 4 ? 0.1 : 0.17, 0.05), 0.06);
  r.n.forEach(([a, n]) => { if (a === i) O('sine', hz(n) * 2, G(0.5, 0.42, 0.012), 0.44).frequency.exponentialRampToValueAtTime(hz(n), t + 0.05); });
  r.m.forEach(([a, n]) => { if (a === i) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1500; f.connect(G(0.1, 0.55, 0.006)); O('sawtooth', hz(n), f, 0.6); } });
}

/** Las salas que hay (`/api/ahora`): tocar una hace sonar un ritmo de ese estilo; tocarla otra vez lo calla */
export function Salas({ salas }) {
  const [toca, setToca] = useState(-1);
  const A = useRef({ ac: null, sale: null, reloj: 0, ruido: null });
  const caja = useRef(null);
  const calla = () => {
    const a = A.current;
    clearInterval(a.reloj); a.reloj = 0;
    if (a.sale && a.ac) { try { a.sale.gain.setTargetAtTime(0, a.ac.currentTime, 0.03); } catch (e) { /* ya callada */ } }
    a.sale = null;
    setToca(-1);
  };
  const suena = (i) => {
    calla();
    const a = A.current;
    const Ctx = W.AudioContext || W.webkitAudioContext;
    if (!Ctx) return;
    try {
      if (!a.ac) a.ac = new Ctx();
      const c = a.ac;
      c.resume();
      if (!a.ruido) {
        const b = c.createBuffer(1, Math.floor(c.sampleRate * 0.7), c.sampleRate); const d = b.getChannelData(0);
        for (let j = 0; j < d.length; j++) d[j] = Math.random() * 2 - 1;
        a.ruido = b;
      }
      const k = c.createDynamicsCompressor(); const g = c.createGain();
      g.gain.value = 0.62; g.connect(k).connect(c.destination);
      a.sale = g;
      let t = c.currentTime + 0.06; let paso = 0;
      const fijo = CUAL[salas[i].e];
      const ade = () => {
        while (t < c.currentTime + 0.16) {
          const r = RIT[fijo != null ? fijo : (paso >> 5) % 3]; const d = 15 / r.b; const n = paso % 16;
          golpe(c, a.ruido, g, t + (n % 2 ? r.s * d : 0), r, n);
          t += d; paso++;
        }
      };
      ade();
      a.reloj = setInterval(ade, 40);
      setToca(i);
    } catch (e) { calla(); }
  };
  // se calla al esconder la pestaña, al salir de la vista y al irse de la página
  useEffect(() => {
    const oculta = () => { if (document.hidden && A.current.reloj) calla(); };
    document.addEventListener('visibilitychange', oculta);
    let io = null;
    if (W.IntersectionObserver && caja.current) { io = new IntersectionObserver((x) => { if (!x[0].isIntersecting && A.current.reloj) calla(); }); io.observe(caja.current); }
    const a = A.current;
    return () => { document.removeEventListener('visibilitychange', oculta); if (io) io.disconnect(); clearInterval(a.reloj); if (a.ac) { try { a.ac.close(); } catch (e) { /* cerrada */ } } };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="sal2" ref={caja}>{salas.map((s, i) => (
      <button key={s.c || s.e} type="button" className={toca === i ? 'on' : undefined} aria-pressed={toca === i} onClick={() => (toca === i ? calla() : suena(i))}>
        {NOMBRE[s.e] || s.e}
        <u aria-hidden="true">{[0, 1, 2, 3, 4].map((k) => <s key={k} style={{ '--k': k }} />)}</u>
      </button>
    ))}</div>
  );
}
