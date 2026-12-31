// LA RADIO DE LA LIGA: la pieza de la maqueta (final_27), con sus mismas clases (`ulr`, `u-…`; el CSS está en
// `flotantes.css`). Una sola emisión para todos: qué suena sale de la hora del servidor, así dos personas oyen lo mismo.
// ⚠️ No se salta ni se adelanta. Entra y sale de a poco, y cede sola cuando se abre un video o una historia. Con la radio
// apagada (`on: 0` en `/api/radio`) no se dibuja nada.
// Vive siempre abajo a la izquierda y no se mueve (Dlx, 29/12/2026); el lápiz de moderador va justo encima (`--ra`).
import { alCambiar } from '../al_dia.js';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Foto } from './piezas.jsx';
import { quienMira } from '../liga.js';
import { cargaTapa } from '../tapa.js';
import { ajx, ponAjx } from './ajustes_nueva.js';
import { contarMinutos } from './medir.js';

const W = typeof window !== 'undefined' ? window : {};
const CN = { canciones: 'Temas', beats: 'Beats', rimas: 'Rimas' };
const I = { on: 'M11 2h2v10h-2zM7.3 5.4l1.3 1.8a6.2 6.2 0 1 0 6.8 0l1.3-1.8a8.4 8.4 0 1 1-9.4 0z', es: 'M4.500 7.200L12 14.700l7.500-7.500 2.100 2.100-9.600 9.600-9.600-9.600z',
  x: 'M5.600 3.500L12 9.900l6.400-6.400 2.100 2.100L14.100 12l6.400 6.400-2.100 2.100L12 14.100l-6.400 6.400-2.100-2.100L9.900 12 3.500 5.600z', so: 'M3 9h4l6-5v16l-6-5H3zM16 8.500a5 5 0 0 1 0 7l1.500 1.500a7 7 0 0 0 0-10z',
  ma: 'M10.300 3h3.400v7.300H21v3.400h-7.300V21h-3.400v-7.300H3v-3.400h7.300z', aj: 'M3 9.700h4.600v4.600H3zM9.700 9.700h4.600v4.600H9.700zM16.400 9.700H21v4.600h-4.600z',
  no: 'M8.600 4.300L21.400 1.200v14.100a3.9 3.2 -20 1 1-3-3.1V7.2L11.6 8.9v9.7a3.9 3.2 -20 1 1-3-3.1z' };
const Sv = ({ d }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;
const S = (k, v) => { try { return v === undefined ? sessionStorage.getItem('ra:' + k) : sessionStorage.setItem('ra:' + k, v); } catch (e) { return null; } };
const L = (k, v) => { try { return v === undefined ? localStorage.getItem('ra:' + k) : localStorage.setItem('ra:' + k, v); } catch (e) { return null; } };
const IOS = typeof navigator !== 'undefined' && (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

// ── qué suena: en vivo e igual para todos ──
let radioP = null, radioT = 0;
function pedirRadio() {
  if (radioP && Date.now() - radioT < 120000) return radioP;
  const otra = radioP && !radioT;
  radioT = Date.now();
  radioP = fetch('/api/radio' + (otra ? '?r=' + radioT : ''), { headers: { accept: 'application/json' } }).then(async (r) => {
    if (!r.ok) return null;
    const j = await r.json().catch(() => null);
    if (!j || !j.ok) return null;
    const h = Number(r.headers.get('x-lg-ahora')) || Date.now();
    return Object.assign(j, { h, p: performance.now() });
  }).catch(() => null);
  return radioP;
}
/** Qué suena ahora en un canal: `{ id, titulo, quien, en, dura }` (`en`: segundos ya corridos de esa pista), o `null` */
export function sonando(R, canal) {
  const l = (canal && canal.l) || [];
  const T = l.reduce((s, x) => s + (Number(x[3]) || 0), 0);
  if (!R || !T) return null;
  const ahora = R.h + (performance.now() - R.p);
  let p = (((ahora - Number(canal.ep || 0)) / 1000) % T + T) % T;
  for (const x of l) {
    const s = Number(x[3]) || 0;
    if (p < s) return { id: x[0], titulo: x[1], quien: x[2], en: p, dura: s, dir: x[4] || '' };
    p -= s;
  }
  return null;
}

// ── la pista: una sola, con el volumen que sube y baja de a poco. En iPhone el volumen no se deja cambiar: va por WebAudio ──
const P = { a: null, g: null, cx: null, v: 0, t: 0, guarda: 0 };
function pista() {
  if (!P.a) { P.a = new Audio(); P.a.preload = 'none'; P.a.crossOrigin = 'anonymous'; P.a.volume = 0; }
  return P.a;
}
const pon = (x) => { P.v = Math.max(0, Math.min(1, x)); if (P.g) P.g.gain.value = P.v; else if (P.a) P.a.volume = P.v; };
function va(x, ms, fin) {
  clearInterval(P.t);
  if (!ms || Math.abs(P.v - x) < 0.004) { pon(x); if (fin) fin(); return; }
  const d = P.v, i = performance.now();
  P.t = setInterval(() => {
    const k = Math.min(1, (performance.now() - i) / ms), e = x > d ? Math.sin(k * Math.PI / 2) : 1 - Math.cos(k * Math.PI / 2);
    pon(d + (x - d) * e);
    if (k === 1) { clearInterval(P.t); if (fin) fin(); }
  }, 30);
}
function despierta() {
  if (!IOS || P.g) return;
  try {
    const AC = W.AudioContext || W.webkitAudioContext;
    P.cx = P.cx || new AC();
    P.cx.resume();
    const s = P.cx.createMediaElementSource(pista());
    P.g = P.cx.createGain(); P.g.gain.value = P.v;
    s.connect(P.g); P.g.connect(P.cx.destination);
  } catch (e) { /* suena al volumen del teléfono */ }
}

/** «Suma la tuya»: el enlace a tu tema. Lo oye una persona antes de que suene (`/api/avisos/pedido`, tipo `cancion`) */
const Q = ['Tema', 'Beat', 'Rima'];
const ERR = { enlace: 'Ese enlace no sirve. Tiene que ser de YouTube, SoundCloud o Spotify.', texto: 'Escribe cómo se llama.', tope: 'Ya mandaste varios. Espera a que los oigamos.', lleno: 'Ya mandaste varios. Espera a que los oigamos.' };
function Suma({ empieza, alCerrar }) {
  const d = useRef(null);
  const [q, setQ] = useState(empieza);
  const [er, setEr] = useState('');
  const [listo, setListo] = useState(false);
  const [va_, setVa] = useState(false);
  useEffect(() => { try { d.current.showModal(); } catch (e) { d.current.setAttribute('open', ''); } }, []);
  const mandar = (e) => {
    e.preventDefault();
    const f = e.currentTarget, t = f.elements.t.value.trim(), url = f.elements.u.value.trim();
    if (!t) { setEr('Escribe cómo se llama.'); f.elements.t.focus(); return; }
    if (!url) { setEr('Pega el enlace.'); f.elements.u.focus(); return; }
    setVa(true); setEr('');
    fetch('/api/avisos/pedido', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ tipo: 'cancion', texto: Q[q] + ': ' + t, url }) })
      .then((r) => r.json().catch(() => ({})).then((j) => ({ ...j, st: r.status }))).catch(() => ({ st: 0 }))
      .then((j) => { setVa(false); if (j.ok) setListo(true); else setEr(j.st === 401 ? 'Entra con tu cuenta para mandarla.' : ERR[j.error] || 'No se pudo mandar. Prueba de nuevo.'); });
  };
  const cerrar = () => { try { d.current.close(); } catch (e) { alCerrar(); } };
  return (
    <dialog className="ulr-d" data-zona="radio" ref={d} aria-label="Suma la tuya" onClose={alCerrar} onClick={(e) => { if (e.target === d.current) cerrar(); }}>
      <button type="button" className="u-x" aria-label="Cerrar" onClick={cerrar}><Sv d={I.x} /></button>
      {listo ? <><h2>Ya la tenemos</h2><p role="status">La oímos y, si entra, te avisamos en tu campana.</p><button type="button" className="u-en" onClick={cerrar}>Listo</button></> : (
        <><h2>Suma la tuya</h2><p>Tu tema, tu beat o una rima tuya. La oímos antes de que suene, y sale con tu nombre y tu perfil.</p>
          <form noValidate onSubmit={mandar}>
            <div className="u-qe" role="group" aria-label="Qué es">{Q.map((x, i) => <button key={x} type="button" aria-pressed={i === q} onClick={() => setQ(i)}>{x}</button>)}</div>
            <label>Cómo se llama<input type="text" name="t" maxLength={60} autoComplete="off" /></label>
            <label>El enlace<input type="url" name="u" maxLength={200} autoComplete="off" placeholder="YouTube, SoundCloud o Spotify" /></label>
            <p className="u-er" role="alert">{er}</p>
            <button type="submit" className="u-en" disabled={va_}>{va_ ? 'Mandando' : 'Mandarla'}</button>
          </form></>
      )}
    </dialog>
  );
}

// un nombre largo primero se aprieta y después se achica, hasta entrar entero; en las rimas, si ni así, ocupa las dos líneas
const PASOS = [[17, 86], [17, 74], [16, 66], [15, 64], [14, 64]];
function entra(e, dos) {
  if (!e || !e.parentNode.clientWidth) return;
  if (dos !== undefined) e.parentNode.classList.remove('u-2');
  for (const [z, s] of PASOS) {
    e.style.fontSize = (e.matches('.u-t') ? Math.min(z, 16) : z) + 'px'; e.style.fontStretch = s + '%';
    if (e.scrollWidth <= e.clientWidth) break;
  }
  if (dos && e.scrollWidth > e.clientWidth) {
    e.parentNode.classList.add('u-2');
    for (const z of [16, 15, 14]) { e.style.fontSize = z + 'px'; e.style.fontStretch = '66%'; if (e.scrollHeight <= e.clientHeight + 1) break; }
  }
}
const chico = () => W.innerWidth <= 740;
// laptop de pantalla baja (1366×768): con el nombre al lado tapaba el botón principal de siete páginas («Comprar», «Abrir mi
// enlace»). Ahí va como en el celular, sólo el círculo y pegada al borde; al pasar por encima sale el nombre
const bajo = () => !chico() && W.innerHeight < 820;

/** `chica`: sólo el círculo, sin que el nombre salga solo (páginas de trabajo: tapaba los campos) */
export default function Radio({ liga, ir, conBarra, chica, alMover }) {
  const [R, setR] = useState(null);
  // 💾 pausarla, el canal y el volumen se guardan en tus ajustes (`pausa`, `canal`, `vol` de ajustes_nueva.js): antes duraban la visita, y al
  // volver a abrir la página sonaba otra vez (31/12/2026, Dlx: «que los botones guarden esas funciones»)
  const [cn, setCn] = useState(() => ajx().canal || 0);
  const [on, setOn] = useState(() => !ajx().pausa && !(ajx().callado && S('on') !== '1'));
  const [toco, setToco] = useState(false);
  const [vo, setVo] = useState(() => ajx().vol || 30);
  const [ab, setAb] = useState(false);
  const [aj, setAj] = useState(false);
  const [vi, setVi] = useState(() => L('vista') || '');
  const [ya, setYa] = useState(false);
  const [suma, setSuma] = useState(false);
  const [cede, setCede] = useState(false);
  const [Y, setY] = useState({ y: 22, su: true });
  const [, setTic] = useState(0);
  const n = useRef(null), re = useRef(0), qui = useRef(false);
  // la que apagaste o cambiaste en otro dispositivo llega con la cuenta, un segundo después de abrir: si acá no la tocaste, manda eso
  const tocada = useRef(false);
  tocada.current = toco;
  useEffect(() => {
    const f = (e) => { if (tocada.current || !Array.isArray(e.detail) || !e.detail.includes('lg:ajx')) return; const x = ajx(); setCn(x.canal || 0); setOn(!x.pausa && !(x.callado && S('on') !== '1')); };
    W.addEventListener('lg:ui', f);
    return () => W.removeEventListener('lg:ui', f);
  }, []);

  useEffect(() => {
    let vivo = true;
    // una respuesta que falla no apaga la radio: queda lo que había
    const pide = () => pedirRadio().then((j) => { if (vivo && j) setR(j); });
    // 📡 «En vivo» del Dashboard: sacar o sumar una canción se oye enseguida
    const suelta = alCambiar(['radio'], () => { radioT = 0; pide(); });
    pide();
    const t = setInterval(() => { if (!document.hidden) pide(); }, 150000);
    const vis = () => { if (!document.hidden) pide(); };
    document.addEventListener('visibilitychange', vis);
    return () => { vivo = false; suelta(); clearInterval(t); document.removeEventListener('visibilitychange', vis); if (P.a) va(0, 400, () => P.a.pause()); };
  }, []);
  const canales = R && R.on ? (R.canales || []).filter((c) => c && (c.l || []).length) : [];
  const canal = canales[Math.min(cn, canales.length - 1)] || null;
  const s = canal ? sonando(R, canal) : null;
  const src = s && R.base ? R.base + (s.dir || canal.c) + '/' + s.id + '.mp3' : '';
  const rima = !!canal && canal.c === 'rimas';
  const hay = !!s;
  const suena = on && toco && !cede && hay;

  // cambia sola cuando termina la pista, aunque no esté sonando
  useEffect(() => {
    if (!s) return undefined;
    const t = setTimeout(() => setTic((x) => x + 1), Math.max(1000, (s.dura - s.en) * 1000 + 300));
    return () => clearTimeout(t);
  }, [src]); // eslint-disable-line react-hooks/exhaustive-deps
  // el primer toque en la página la deja arrancar; antes el navegador no la deja sonar
  useEffect(() => {
    if (toco || !hay) return undefined;
    const f = () => { despierta(); setToco(true); };
    W.addEventListener('pointerup', f, true); W.addEventListener('keyup', f, true);
    return () => { W.removeEventListener('pointerup', f, true); W.removeEventListener('keyup', f, true); };
  }, [toco, hay]);
  // un video o una historia abiertos la callan; al cerrar sigue sola
  useEffect(() => {
    if (!hay) return undefined;
    const mira = () => {
      const r = n.current && n.current.getRootNode();
      if (!r || !r.querySelectorAll) return;
      const oye = [...r.querySelectorAll('video,audio')].some((v) => !v.paused && !v.muted && v.volume > 0)
        || [...r.querySelectorAll('iframe')].some((f) => /youtube|twitch|kick|tiktok/.test(f.src) && !/[?&]mute[d]?=(1|true)/.test(f.src) && f.offsetWidth > 0)
        || !!r.querySelector('.hsv > *,[data-suena]');
      setCede(oye);
      const p = P.a && src ? sonando(R, canal) : null;
      if (n.current && (p || s)) n.current.style.setProperty('--p', ((p || sonando(R, canal) || s).en / s.dura).toFixed(4));
    };
    mira();
    const t = setInterval(mira, 500);
    return () => clearInterval(t);
  }, [src, hay]); // eslint-disable-line react-hooks/exhaustive-deps
  // sonando: la pista de ahora, desde el punto en que va
  useEffect(() => {
    if (!suena || !src) { if (P.a && !P.a.paused) va(0, on ? 1000 : 350, () => P.a.pause()); return undefined; }
    let vivo = true;
    const a = pista();
    const arranca = () => {
      if (!vivo) return;
      if (a.getAttribute('data-src') !== src) { a.pause(); pon(0); a.setAttribute('data-src', src); a.src = src; }
      const poner = () => { const z = sonando(R, canal); try { if (z && Math.abs(a.currentTime - z.en) > 0.6) a.currentTime = z.en; } catch (e) { /* todavía sin datos */ } };
      if (a.readyState) poner(); else a.addEventListener('loadedmetadata', poner, { once: true });
      // con la pantalla de carga delante arranca callada (el toque ya la deja) y sube cuando se va: si no, tapaba su sonido
      const sube = () => { if (!vivo) return; if (cargaTapa()) setTimeout(sube, 200); else va(vo / 100, 1300); };
      a.play().then(sube).catch(() => {});
    };
    if (!a.paused && P.v > 0.02 && a.getAttribute('data-src') !== src) va(0, 280, arranca); else arranca();
    return () => { vivo = false; };
  }, [suena, src]); // eslint-disable-line react-hooks/exhaustive-deps

  // 🎧 cuánto se escucha de verdad cada canal (medir.js): suena, y no está callada
  const canalSuena = useRef('');
  canalSuena.current = suena && src ? (CN[canal.c] || canal.c).toLowerCase() : '';
  useEffect(() => contarMinutos('radio', () => (P.a && !P.a.paused && P.v > 0 ? canalSuena.current : '')), []);

  // dónde va: siempre abajo a la izquierda; en el celular, encima de la barra (y en el Lobby, encima de lo tuyo)
  const acomoda = useCallback(() => {
    const e = n.current;
    if (!e) return;
    const h = e.offsetHeight, y = chico() ? 84 : bajo() ? 12 : 22, nv = e.closest('.nv');
    setY({ y, su: true });
    if (nv) nv.style.setProperty('--ra', y + h + 'px');
    if (alMover) alMover({ izq: true, y, h });
  }, [conBarra, alMover]);
  useEffect(() => { const e = n.current, nv = e && e.closest('.nv'); return nv ? () => nv.style.removeProperty('--ra') : undefined; }, [hay]);
  useLayoutEffect(() => { acomoda(); W.addEventListener('resize', acomoda); return () => W.removeEventListener('resize', acomoda); }, [acomoda, hay]);
  useEffect(() => { if (!hay) { if (alMover) alMover(null); return undefined; } const t = requestAnimationFrame(() => setYa(true)); return () => cancelAnimationFrame(t); }, [hay, alMover]);
  // el nombre sale 7 s cuando empieza una canción y se recoge: quieto al costado pisaba «Comprar» y «Compartir» también en
  // pantallas grandes. Con el mouse encima vuelve, y quien eligió «Con nombre» lo ve siempre
  const [recien, setRecien] = useState(true);
  useEffect(() => { setRecien(true); const t = setTimeout(() => setRecien(false), 7000); return () => clearTimeout(t); }, [src, hay]);
  const vista = vi || (chica || chico() || bajo() || !recien ? 'c' : 'n');
  useLayoutEffect(() => {
    const e = n.current;
    if (!e) return;
    entra(e.querySelector('.u-q'), rima); entra(e.querySelector('.u-t'));
  }, [src, vista, ab, rima, hay]);

  const abre = (v, foco) => {
    clearTimeout(re.current);
    if (ab === v) return;
    setAb(v); if (!v) setAj(false);
    if (foco) requestAnimationFrame(() => { const e = n.current && n.current.querySelector(v ? '[data-r=on]' : '.ulr-p'); if (e) e.focus({ preventScroll: true }); });
  };
  const lue = (v, t) => { clearTimeout(re.current); re.current = setTimeout(() => abre(v), t); };
  // tocar afuera la guarda
  useEffect(() => {
    if (!ab) return undefined;
    const r = n.current.getRootNode();
    const f = (e) => { if (n.current && !n.current.contains(e.target)) { setAb(false); setAj(false); } };
    r.addEventListener('pointerdown', f);
    return () => r.removeEventListener('pointerdown', f);
  }, [ab]);
  if (!s) return null;

  const tecla = (e) => {
    if (e.target.matches('input')) return;
    if (e.key === 'Escape' && ab) { e.stopPropagation(); abre(false, true); return; }
  };
  const yt = /^[\w-]{11}$/.test(s.id) ? 'https://youtu.be/' + s.id : '';
  const r2 = liga.d && liga.d.r2;
  const fila = !rima && canal.c === 'canciones' ? liga.fila(s.quien) : null;
  const perfil = () => { if (fila && fila.k) ir('r/' + encodeURIComponent(fila.k)); else if (yt) W.open(yt, '_blank', 'noopener'); };
  const prende = () => { const v = toco ? !on : true; despierta(); setToco(true); setOn(v); S('on', v ? 1 : 0); ponAjx({ pausa: v ? undefined : 1 }); };
  const elige = (j) => { despierta(); setToco(true); setCn(j); setOn(true); S('on', 1); ponAjx({ canal: j || undefined, pausa: undefined }); };
  // arrastrando se guarda al soltar, no en cada paso
  const volumen = (v) => { setVo(v); clearTimeout(P.guarda); P.guarda = setTimeout(() => ponAjx({ vol: v === 30 ? undefined : v, pausa: undefined }), 400); despierta(); setToco(true); setOn(true); S('on', 1); if (P.a && !P.a.paused) { clearInterval(P.t); pon(v / 100); } };
  const b = (r, t, c, f) => <button type="button" className={'u-k ' + c} data-r={r} data-clic={r === 'es' ? 'guardarla' : 'suma la tuya'} aria-label={t} title={t} onClick={f}><Sv d={I[r]} /></button>;
  return (
    <>
      <aside ref={n} className={'ulr' + (vista === 'c' ? ' u-vc' : '') + (Y.su ? ' u-su' : '') + (ya ? ' u-ya' : '') + (ab ? ' u-ab' : '') + (aj ? ' u-aj' : '') + (on ? '' : ' u-pa')}
        aria-label="La radio de la Liga" data-zona="radio" style={{ '--v': vo + '%', '--y': Y.y + 'px' }} onKeyDown={tecla}
        onPointerEnter={(e) => { if (e.pointerType === 'mouse' && !qui.current) lue(true, 130); }}
        onPointerLeave={(e) => { if (e.pointerType !== 'mouse') return; qui.current = false; lue(false, 320); }}
        onBlur={(e) => { if (ab && e.relatedTarget && !n.current.contains(e.relatedTarget) && !n.current.matches(':hover')) abre(false); }}>
        <div className="ulr-b" inert={ab ? undefined : ''}>
          <div className="u-le">
            <div className="u-ns">
              <button type="button" className="u-q" data-clic={fila ? 'su perfil' : 'su canal'} onClick={perfil} title={rima ? 'Ver la batalla' : fila ? 'Ver su perfil' : 'Ver su canal'}>{rima ? s.titulo : s.quien}</button>
              <a className="u-t" data-clic="oírla en youtube" target="_blank" rel="noopener" href={yt || undefined} title={rima ? 'Ver la batalla en YouTube' : 'Oírla entera en YouTube'}>{rima ? s.quien : s.titulo}</a>
            </div>
            {b('es', 'Guardar la radio', 'u-es', (e) => abre(false, e.detail === 0))}
            <i className="u-li" />
          </div>
          <div className="u-ft">
            <Foto key={s.id} src={yt ? 'https://i.ytimg.com/vi/' + s.id + '/mqdefault.jpg' : ''} className="u-ca" lazy={false} />
            {r2 && yt ? <Foto key={s.id + 'r'} src={r2 + '/web/ra-' + s.id + '.webp'} className="u-ca" lazy={false} /> : null}
            <button type="button" className="u-k" data-r="on" data-clic={on ? 'apagarla' : 'encenderla'} aria-label={on ? 'Apagar la radio' : 'Encender la radio'} title={on ? 'Apagar la radio' : 'Encender la radio'} style={on ? undefined : { opacity: 0.6 }} onClick={prende}><Sv d={I.on} /></button>
          </div>
          <span className="u-eq" aria-hidden="true"><Sv d={I.no} /></span>
        </div>
        <button type="button" className="ulr-p" data-clic="abrirla" aria-expanded={ab} aria-label={on ? 'Abrir la radio. Suena ' + s.titulo + ', ' + s.quien : 'Abrir la radio, está apagada'} onClick={(e) => { qui.current = false; abre(true, e.detail === 0); }} />
        <div className="ulr-c">
          <div className="u-cs" role="group" aria-label="Canal">{canales.map((c, j) => <button key={c.c} type="button" data-clic={'canal ' + (CN[c.c] || c.c).toLowerCase()} aria-pressed={c === canal} onClick={() => elige(j)}>{CN[c.c] || c.c}</button>)}</div>
          <div className="u-r3">
            {IOS ? <button type="button" className="u-ma" data-clic="suma la tuya" onClick={() => setSuma(true)}><Sv d={I.ma} />Suma la tuya</button> : (
              <><div className="u-vo"><Sv d={I.so} /><input type="range" min="0" max="100" step="5" aria-label="Volumen" value={vo} onChange={(e) => volumen(Number(e.target.value))} /></div>
                {b('ma', 'Suma la tuya', 'u-ma', () => { if (!quienMira().dc && W.urlLogin) { location.href = W.urlLogin(); return; } setSuma(true); })}</>
            )}
            <button type="button" className="u-pu" aria-label="Cómo la ves" title="Cómo la ves" aria-expanded={aj} aria-controls="ulr-vi" onClick={() => setAj((v) => !v)}><Sv d={I.aj} /></button>
          </div>
          <div className="u-vi" id="ulr-vi" role="group" aria-label="Cómo la ves">
            <button type="button" data-r="vi" aria-pressed={vi === 'n'} onClick={() => { setVi('n'); L('vista', 'n'); }}><i className="u-m1" />Con nombre</button>
            <button type="button" data-r="vi" aria-pressed={vi !== 'n'} onClick={() => { setVi('c'); L('vista', 'c'); }}><i />Sólo círculo</button>
          </div>
        </div>
      </aside>
      {suma ? <Suma empieza={{ canciones: 0, beats: 1, rimas: 2 }[canal.c] || 0} alCerrar={() => setSuma(false)} /> : null}
    </>
  );
}
