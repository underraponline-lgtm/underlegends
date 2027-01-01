// 🎡 LA RULETA DEL DÍA: la ventana de la maqueta (`gw`, une.js) con el premio de verdad. Quien no está en un camino gira una vez
// por día; girar cobra el día de la racha (`cobrarRacha('gira')`, `RULETA` de bot/avisos.js). La aguja cae donde dijo el servidor:
// el navegador no sortea nada. ⚠️ Las doce partes tienen que ser las del servidor: las compara bot/avisos_prueba.mjs.
import { useCallback, useEffect, useRef, useState } from 'react';
import { usarCss } from '../css.js';
import { cobrarRacha } from '../racha.js';
import camino from './camino.css?inline';
import css from './ruleta.css?inline';
import { RC, RD } from './ruleta_partes.js';
import { quieto } from '../anima.js';
import { mudo } from '../sonidos.js';
import { fotoWeb } from '../cel.js';

const pt = (a, q) => { const w = (a * Math.PI) / 180; return (128 + q * Math.sin(w)).toFixed(1) + ' ' + (128 - q * Math.cos(w)).toFixed(1); };
// con «Sonidos» apagado en Ajustes no suena, y el botón de acá lo dice
const son = () => { if (mudo()) return false; try { return localStorage.getItem('lg:rul-son') !== '0'; } catch (e) { return true; } };

// ── el sonido: el tic de la aguja y el acorde de ganar, hechos aquí (nada que bajar) ──
let AC = null;
const ac = () => { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); return AC; } catch (e) { return null; } };
function tono(f, f2, d, v, en = 0, tipo = 'sine') {
  const a = ac(); if (!a || !son()) return;
  const o = a.createOscillator(), g = a.createGain(), x = a.currentTime + en;
  o.type = tipo; o.frequency.setValueAtTime(f, x); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), x + d);
  g.gain.setValueAtTime(v, x); g.gain.exponentialRampToValueAtTime(0.0001, x + d);
  o.connect(g); g.connect(a.destination); o.start(x); o.stop(x + d);
}
const tic = (v) => tono(1500, 700, 0.035, 0.05 + v * 0.07, 0, 'square');
const gana = (n) => { tono(140, 42, 0.4, 0.42); [0, 4, 7, 12, 16].slice(0, n).forEach((k, i) => tono(330 * 2 ** (k / 12), 330 * 2 ** (k / 12), 0.42, 0.11, 0.1 + i * 0.08, 'triangle')); };
function papelitos(w, x, y, n) {
  if (quieto()) return;
  for (let i = 0; i < n; i += 1) {
    const e = document.createElement('i'); e.className = 'gw-k'; e.style.cssText = `--x:${x}%;--y:${y}%;--k:${['#e41373', '#ffd84d', '#29b298', '#fff'][i % 4]}`; w.append(e);
    const a = Math.random() * 6.28, q = 120 + Math.random() * 330;
    e.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${Math.cos(a) * q}px,${Math.sin(a) * q + 160}px) rotate(${Math.random() * 720}deg)`, opacity: 0 }], { duration: 900 + Math.random() * 700, easing: 'cubic-bezier(.2,.7,.4,1)' }).onfinish = () => e.remove();
  }
}

/** `alDrop(el)`: abrir los Drops, si le tocó uno */
export function Ruleta({ liga, R, alCerrar, alDrop }) {
  usarCss('n-camino', camino);
  usarCss('n-ruleta', css);
  const d = useRef(null), disco = useRef(null), aguja = useRef(null), vivo = useRef(true);
  const hoy = (R.premios || []).find((p) => p[0] === R.hoy) || null;
  const [girando, setG] = useState(false);
  const [gi, setGi] = useState(-1);          // dónde cayó, si giró en esta ventana
  const [msg, setMsg] = useState('');
  const [so, setSo] = useState(son);
  const [luz, setLuz] = useState(0);
  const cobro = !!(hoy && hoy[2]) && !girando;
  useEffect(() => { vivo.current = true; try { d.current.showModal(); } catch (e) { d.current.setAttribute('open', ''); } const b = d.current.querySelector('.gw-b'); if (b) b.focus({ preventScroll: true }); return () => { vivo.current = false; }; }, []);
  useEffect(() => { if (quieto()) return undefined; const t = setInterval(() => setLuz((n) => n + 1), girando ? 130 : 420); return () => clearInterval(t); }, [girando]);
  const cerrar = useCallback(() => { try { d.current.close(); } catch (e) { alCerrar(); } }, [alCerrar]);
  const r2 = (liga.d && liga.d.r2) || '';
  const gira = async () => {
    if (girando || cobro) return;
    ac(); setMsg(''); setG(true);
    const j = await cobrarRacha('gira').catch(() => null);
    if (!vivo.current) return;
    if (!j || j.error || !(j.gira >= 0)) { setG(false); setMsg(j && j.error === 'ya' ? 'Hoy ya cobraste tu día. Mañana giras otra vez.' : 'No se pudo girar. Prueba de nuevo.'); return; }
    const A = 360 * 6 - j.gira * 30 + Math.round(Math.random() * 18 - 9), T = quieto() ? 10 : 5200, t0 = performance.now();
    let u = 0;
    const paso = (t) => {
      if (!vivo.current) return;
      const k = Math.min(1, (t - t0) / T), a = A * (1 - (1 - k) ** 3.4), n = Math.floor((a + 15) / 30);
      if (disco.current) disco.current.style.transform = `rotate(${a}deg)`;
      if (n !== u) { u = n; tic(1 - k); const g = aguja.current; if (g) { g.style.rotate = '-16deg'; setTimeout(() => { g.style.rotate = ''; }, 70); } }
      if (k < 1) { requestAnimationFrame(paso); return; }
      setGi(j.gira); setG(false);
      const v = RD[j.gira], ce = window.innerWidth <= 740;
      gana(!v || v >= 300 ? 5 : v >= 150 ? 4 : 3);
      papelitos(d.current, ce ? 50 : 30, ce ? 34 : 52, !v || v >= 300 ? 90 : 46);
      if (!v) window.dispatchEvent(new Event('lg:cofre'));
    };
    requestAnimationFrame(paso);
  };
  const v = gi < 0 ? null : RD[gi], n = (R.racha && R.racha.actual) || 0, h = Math.min(n, 7), H = R.hito;
  const sonido = () => {
    const x = !so;
    setSo(x);
    try { localStorage.setItem('lg:rul-son', x ? '1' : '0'); } catch (e) { /* vale para ahora */ }
    // prenderlo acá con todo en silencio en Ajustes: es lo que está pidiendo
    if (x && mudo()) import('./paginas/cuenta_util.jsx').then((m) => m.guardarAjustes({ mudo: undefined })).catch(() => {});
    if (x) { ac(); setTimeout(() => tic(0.6), 60); }
  };
  // terminado, el botón grande sirve para algo: abrir el Drop que tocó, o salir. Antes quedaba apagado en «Vuelve mañana»
  const sigue = (e) => { if (!cobro) { gira(); return; } const el = v === 0 && alDrop ? e.currentTarget : null; cerrar(); if (el) alDrop(el); };
  return (
    <dialog className="gw cnv" ref={d} aria-label="La ruleta de hoy" onClose={alCerrar} onClick={(e) => { if (e.target === d.current) cerrar(); }}>
      {r2 ? <img className="gw-f" alt="" src={fotoWeb(r2, 'escena')} /> : null}
      <div className="gw-c" style={{ gridTemplateRows: 'auto minmax(0,1fr)' }}>
        <div className="gw-h"><span />
          <button type="button" className="gw-so" aria-pressed={so} aria-label="Sonido" onClick={sonido}><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.6"><path d="M4 9v6h4l6 5V4L8 9z" fill="currentColor" stroke="none" />{so ? <path d="M17 8.500a5 5 0 0 1 0 7M19.500 6a9 9 0 0 1 0 12" /> : <path d="M17 9l5 6M22 9l-5 6" />}</svg></button>
          <button type="button" className="gw-x" aria-label="Cerrar" onClick={cerrar}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg></button></div>
        <div className="gr-dos">
          <div className="gr-d">
            <svg viewBox="0 0 256 256" aria-hidden="true">
              <circle cx="128" cy="128" r="126" fill="#0b0b0d" /><circle cx="128" cy="128" r="117" fill="none" stroke="#e41373" strokeWidth="15" />
              {Array.from({ length: 24 }, (_, i) => { const [x, y] = pt(i * 15, 117).split(' '); return <circle key={i} className={(i + luz) % 2 ? 'bo o' : 'bo'} cx={x} cy={y} r="3.6" />; })}
              <g className="gr-g" ref={disco}>
                {RD.map((x, i) => (
                  <g key={i}><path d={`M128 128L${pt(i * 30 - 15, 108)}A108 108 0 0 1 ${pt(i * 30 + 15, 108)}z`} fill={RC[i]} />
                    <g transform={`rotate(${i * 30} 128 128)`}>{x ? <text x="128" y="51" textAnchor="middle" fontFamily="Archivo,sans-serif" fontWeight="900" fontSize={x > 99 ? 24 : 26} fill={['#ffd84d', '#f6f6f6', '#29b298'].includes(RC[i]) ? '#111' : '#fff'} style={{ fontStretch: '62%' }}>{x}</text>
                      : <image href={r2 + '/web/dr-drop.webp'} x="108" y="27" width="40" height="28" />}</g></g>
                ))}
                <g fill="none" stroke="#000" opacity=".3">{[72, 64, 56, 48].map((r) => <circle key={r} cx="128" cy="128" r={r} />)}</g>
              </g>
              <circle cx="128" cy="128" r="27" fill="#fff" />
              <g className="gr-ag" ref={aguja}><path d="M112 -9h32v18l-16 24-16-24z" fill="#fff" stroke="#0b0b0d" strokeWidth="4" strokeLinejoin="round" /></g>
            </svg>
            <img src="/ul-blanco.png" alt="" />
          </div>
          <div className="gr-r" aria-live="polite">
            <h2>{girando ? 'Suena…' : cobro ? (v === null ? 'Ya giraste hoy' : v ? <>Te tocaron<em>{v}</em></> : <>Te tocó<em>un Drop</em></>) : 'Gira y gana'}</h2>
            <p>{girando ? 'A ver dónde cae la aguja.' : cobro ? (v ? 'Puntos de Tienda. Ya están contigo. ' : v === 0 ? 'Ya está con los tuyos. ' : '') + 'Mañana giras otra vez.' : 'Todas las partes son iguales y todas traen algo.'}</p>
            <button type="button" className="gw-b" disabled={girando} onClick={sigue}>{cobro ? (v === 0 && alDrop ? 'Abrir el Drop' : 'Listo') : 'Girar'}</button>
            {msg ? <p role="status">{msg}</p> : null}
            <ol className="gr-s" aria-label={n + ' días seguidos'}>{[1, 2, 3, 4, 5, 6, 7].map((k) => <li key={k} className={k <= h ? 'si' : k === h + 1 && !cobro ? 'hoy' : undefined}>{k}</li>)}</ol>
            <p style={{ fontSize: 17 }}>{n ? 'Llevas ' + n + (n === 1 ? ' día seguido.' : ' días seguidos.') : 'Hoy es tu primer día.'}{H ? ' A los ' + H[0] + ' te llevas ' + String(H[1]).replace(/\B(?=(\d{3})+$)/g, '.') + ' Puntos de golpe.' : ''}</p>
          </div>
        </div>
      </div>
    </dialog>
  );
}
/** El dibujo chico del botón que flota */
export const RuletaChica = () => <svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="31" fill="#e41373" />{RC.map((c, i) => <path key={i} d={`M32 32L${pt(i * 30 - 15, 104).split(' ').map((q) => (q / 4).toFixed(1)).join(' ')}A26 26 0 0 1 ${pt(i * 30 + 15, 104).split(' ').map((q) => (q / 4).toFixed(1)).join(' ')}z`} fill={c} />)}<circle cx="32" cy="32" r="7" fill="#fff" /><path d="M26 0h12v6l-6 9-6-9z" fill="#fff" stroke="#0b0b0d" strokeWidth="2" /></svg>;
