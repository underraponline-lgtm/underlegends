// El beat de los casetes de «Salas 24/7»: suena aquí mismo, hecho en el momento (sin bajar ningún archivo), para saber a qué suena
// cada sala antes de entrar. Es el de la maqueta: `RIT` son los tres ritmos y la sala mezclada va pasando por los tres.
// ⚠️ Es una muestra, no lo que está sonando en la llamada: por eso el botón dice «Escuchar un poco de…».
const RIT = [
  { b: 90, s: 0.17, k: [0, 7, 10], c: [4, 12], h: [0, 2, 4, 6, 8, 10, 12, 14], n: [[0, 33], [7, 33], [10, 36]], m: [[0, 57], [0, 60], [0, 64], [10, 55], [10, 59]] },
  { b: 98, s: 0, k: [0, 3, 8, 11], c: [4, 12], h: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], n: [[0, 31], [3, 31], [8, 34], [11, 29]], m: [[0, 67], [3, 70], [6, 74], [8, 70], [11, 67], [14, 65]] },
  { b: 142, s: 0, k: [0, 6, 11], c: [8, 14], h: [0, 3, 6, 8, 11, 14], n: [[0, 29], [6, 32], [11, 27]], m: [[0, 65], [4, 68], [8, 72], [12, 68]] },
];
const CUAL = { boombap: 0, tempo: 1, drill: 2, mix: 3 };
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
let ac = null, sale = null, reloj = 0, ruido = null;

function golpe(c, o, t, r, i) {
  const G = (v, d, a = 0.002) => { const g = c.createGain(); g.gain.setValueAtTime(1e-4, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(1e-4, t + d); g.connect(o); return g; };
  const O = (ty, f, g, d) => { const x = c.createOscillator(); x.type = ty; x.frequency.setValueAtTime(f, t); x.connect(g); x.start(t); x.stop(t + d); return x; };
  const R = (f, ty, g, d) => { const x = c.createBufferSource(), q = c.createBiquadFilter(); x.buffer = ruido; q.type = ty; q.frequency.value = f; x.connect(q).connect(g); x.start(t, Math.random() * 0.4, d); };
  if (r.k.includes(i)) O('sine', 150, G(0.95, 0.32), 0.34).frequency.exponentialRampToValueAtTime(44, t + 0.11);
  if (r.c.includes(i)) { R(1500, 'highpass', G(0.42, 0.19), 0.2); O('triangle', 190, G(0.3, 0.11), 0.12); }
  if (r.h.includes(i)) R(7600, 'highpass', G(i % 4 ? 0.1 : 0.17, 0.05), 0.06);
  for (const [a, n] of r.n) if (a === i) { const x = O('sine', hz(n) * 2, G(0.5, 0.42, 0.012), 0.44); x.frequency.exponentialRampToValueAtTime(hz(n), t + 0.05); }
  for (const [a, n] of r.m) if (a === i) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1500; f.connect(G(0.1, 0.55, 0.006)); O('sawtooth', hz(n), f, 0.6); }
}
function mesa(c) {
  const k = c.createDynamicsCompressor(), g = c.createGain();
  g.gain.value = 0.62; g.connect(k).connect(c.destination);
  if (!ruido) { ruido = c.createBuffer(1, c.sampleRate * 0.7, c.sampleRate); const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  return g;
}
export function callaBeat() {
  clearInterval(reloj); reloj = 0;
  if (sale && ac) { const g = sale; sale = null; g.gain.setTargetAtTime(0, ac.currentTime, 0.03); setTimeout(() => { try { g.disconnect(); } catch (e) { /* ya suelto */ } }, 900); }
}
/** Suena el estilo `e` (boombap, tempo, drill, mix) hasta que se lo calle. Devuelve si el navegador puede */
export function suenaBeat(e) {
  callaBeat();
  const A = window.AudioContext || window.webkitAudioContext;
  if (!A) return false;
  ac = ac || new A(); ac.resume();
  const o = mesa(ac), n = CUAL[e] === undefined ? 0 : CUAL[e];
  sale = o;
  let t = ac.currentTime + 0.06, paso = 0;
  const ade = () => {
    while (t < ac.currentTime + 0.16) {
      const r = RIT[n < 3 ? n : (paso >> 5) % 3], d = 15 / r.b, i = paso % 16;
      golpe(ac, o, t + (i % 2 ? r.s * d : 0), r, i); t += d; paso += 1;
    }
  };
  ade(); reloj = setInterval(ade, 40);
  return true;
}
