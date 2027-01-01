// La portada de la Entrada, con los mismos números de la maqueta (Dlx, 27/12/2026: «todo tiene q ser exactamente igual al
// artifact»): su propia barra, la mano con el micro, y tres fotos que rotan con la palabra («¿Quién sigue?», «rapea?»,
// «gana?», «manda?»). Se detiene al escribir, al bajar, con el botón y con «reducir movimiento».
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { quieto } from '../../anima.js';
import { alMedir } from '../medida.js';
import { Enlace } from '../enlace.jsx';
import { fotoWeb } from '../../cel.js';

const W = typeof window !== 'undefined' ? window : {};
// el aro del botón de pausa avanza con `--q`: dentro de la raíz aparte, `@property` no se registra desde el CSS
try { if (W.CSS && W.CSS.registerProperty) W.CSS.registerProperty({ name: '--q', syntax: '<number>', inherits: false, initialValue: '0' }); } catch (e) { /* ya estaba */ }
const quiere = (q) => !!(W.matchMedia && W.matchMedia(q).matches);
/** cada escena: la palabra y quién sale en la foto */
const ESC = [['sigue?', ''], ['rapea?', 'Sol'], ['gana?', 'Velatz y Oasis'], ['manda?', 'Eucalipto']];
const MENU = [['Videos', 'videos'], ['Eventos', 'eventos'], ['Ranking', 'ranking'], ['Plazas', 'plazas']];
const TODO = MENU.concat([['Noticias', 'publicaciones'], ['Guía', 'guia']]);

/** La barra de la Entrada. En el celular, «Menú» abre la lista entera */
export function Barra({ dc, ir, entrar }) {
  const [abre, setAbre] = useState(false);
  const [baja, setBaja] = useState(false);
  const boton = useRef(null);
  const lista = useRef(null);
  useEffect(() => {
    const ve = () => setBaja(W.scrollY > 30);
    ve();
    W.addEventListener('scroll', ve, { passive: true });
    return () => W.removeEventListener('scroll', ve);
  }, []);
  useEffect(() => {
    if (!abre) return undefined;
    const d = document.documentElement;
    const era = d.style.overflow;
    d.style.overflow = 'hidden';
    const b = lista.current && lista.current.querySelector('button');
    if (b) b.focus();
    const esc = (e) => { if (e.key === 'Escape') { setAbre(false); if (boton.current) boton.current.focus(); } };
    const ancho = W.matchMedia('(min-width:981px)');
    const cierra = () => setAbre(false);
    W.addEventListener('keydown', esc);
    ancho.addEventListener('change', cierra);
    return () => { d.style.overflow = era; W.removeEventListener('keydown', esc); ancho.removeEventListener('change', cierra); };
  }, [abre]);
  const va = (r) => { setAbre(false); ir(r); };
  return (
    <>
      <div className={'an bar' + (baja || abre ? ' ll' : '')}>
        <span className="ma"><img src="/ul-blanco.png" alt="" width="57" height="46" /><span className="ma-n">Under Legends<b>Rap en español</b></span></span>
        <nav aria-label="Páginas">{MENU.map(([t, r]) => <Enlace key={r} a={r} onClick={() => va(r)}>{t}</Enlace>)}</nav>
        <button ref={boton} type="button" className="men" aria-expanded={abre} aria-controls="en-lis" onClick={() => setAbre((v) => !v)}>{abre ? 'Cerrar' : 'Menú'}</button>
        <button type="button" className="ent" onClick={dc ? () => va('') : entrar}>{dc ? 'Lobby' : 'Entrar'}</button>
      </div>
      <div className="lis" id="en-lis" ref={lista} hidden={!abre}><nav aria-label="Menú">{TODO.map(([t, r]) => <Enlace key={r} a={r} className="gr" onClick={() => va(r)}>{t}</Enlace>)}</nav></div>
    </>
  );
}

/** La letra gigante: llena el ancho diga lo que diga. `gira`: la segunda palabra rota, y el ancho se guarda para la más larga */
function Letra({ a, b, gira, pal }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const L = ref.current;
    if (!L) return undefined;
    const cabe = () => {
      const s = Array.from(L.children);
      if (!L.clientWidth || s.length < 2) return;
      s.forEach((x) => { x.style.fontSize = ''; x.style.minWidth = ''; });
      L.classList.remove('dos');
      L.style.fontSize = '100px';
      L.style.paddingBottom = '0px';
      const w = s.map((x) => x.offsetWidth || 1);
      if (gira) {
        const o = s[1].textContent;
        w[1] = Math.max(...ESC.map((e) => { s[1].textContent = e[0]; return s[1].offsetWidth; }));
        s[1].textContent = o;
      }
      const iw = document.documentElement.clientWidth;
      const ih = W.innerHeight;
      if (quiere('(max-width:680px)')) {
        s.forEach((x, i) => { x.style.fontSize = `min(${(100 * (iw - 24)) / w[i]}px,calc(35*var(--u)))`; });
        return;
      }
      const u = Math.min(iw / 100, ih * 0.0175, 19.25);
      const an = Math.min(iw, 1600) - 2 * Math.min(40, iw * 0.03);
      let z = Math.min((100 * an) / (w[0] + w[1] + 20), (ih < 710 && iw > 1099 ? 14.8 : iw < 981 && iw > 740 ? 14.9 : 16.6) * u);
      if (z < 11 * u) {
        L.classList.add('dos');
        z = Math.min((100 * an) / w[1], 10.4 * u);
        L.style.fontSize = z + 'px';
        s[0].style.fontSize = Math.min(z, 5 * u) + 'px';
        L.style.paddingBottom = 2.8 * u + 'px';
        return;
      }
      L.style.fontSize = z + 'px';
      if (gira) s[1].style.minWidth = w[1] / 100 + 'em';
      L.style.paddingBottom = Math.max(0, 0.4 * u - 0.128 * z) + 'px';
    };
    return alMedir(L, cabe);
  }, [a, b, gira]);
  return <div className="let gr" ref={ref} aria-hidden="true"><span>{a}</span><span className="tu" ref={pal}>{b}</span></div>;
}

/** 🚪 La portada fija que `portada_fija()` (web/montar.py) pinta en el celular mientras baja el código: se va cuando la de verdad ya
 *  está puesta. `true`: estaba, y entonces la de verdad entra quieta (con sus animaciones se vería dos veces lo mismo) */
export function useFija() {
  const [fija] = useState(() => !!document.getElementById('lg-por'));
  useLayoutEffect(() => {
    const p = document.getElementById('lg-por');
    if (!p) return undefined;
    let r = requestAnimationFrame(() => { r = requestAnimationFrame(() => p.classList.add('ya')); });
    const t = setTimeout(() => p.remove(), 400);
    return () => { cancelAnimationFrame(r); clearTimeout(t); p.remove(); };
  }, []);
  return fija;
}

/**
 * Las fotos y la letra. `quieta`: ya escribió su nombre (se queda la primera foto y la letra dice su nombre).
 * Devuelve lo de atrás, la figura de adelante y el botón de pausa, para que la portada los ponga en su sitio.
 */
export function usePortada({ liga, nombre, dice, escribe }) {
  const r2 = (liga && liga.d && liga.d.r2) || '';
  const de = (n) => fotoWeb(r2, n);
  const [n, setN] = useState(0);
  const [para, setPara] = useState(() => quieto());
  const [cerca, setCerca] = useState(true);
  const [oculta, setOculta] = useState(false);
  const [lista, setLista] = useState([0]);
  const caja = useRef(null);
  const pal = useRef(null);
  const gira = !nombre;
  useEffect(() => {
    if (!caja.current || typeof IntersectionObserver === 'undefined') return undefined;
    const o = new IntersectionObserver((a) => setCerca(a[0].isIntersecting), { threshold: 0.35 });
    o.observe(caja.current);
    const v = () => setOculta(document.hidden);
    document.addEventListener('visibilitychange', v);
    return () => { o.disconnect(); document.removeEventListener('visibilitychange', v); };
  }, []);
  // las otras tres fotos se bajan cuando la primera ya se ve, y entran a la vuelta sólo si llegaron enteras
  useEffect(() => {
    if (!r2 || (navigator.connection && navigator.connection.saveData)) return undefined;
    let vivo = true;
    const baja = () => [1, 2, 3].forEach((i) => {
      Promise.all(['f', 'c'].map((c) => { const m = new Image(); m.src = de('e' + i + '-' + c); return m.decode(); }))
        .then(() => { if (vivo) setLista((x) => (x.includes(i) ? x : x.concat(i).sort())); })
        .catch(() => { /* sin esa foto, la vuelta sigue con las demás */ });
    });
    const t = setTimeout(baja, 900);
    return () => { vivo = false; clearTimeout(t); };
  }, [r2]); // eslint-disable-line react-hooks/exhaustive-deps
  const pasa = useCallback(() => {
    const sig = lista[(lista.indexOf(n) + 1) % lista.length];
    const t = pal.current;
    if (!t || !t.animate || quieto()) { setN(sig); return; }
    const sale = t.animate([{ clipPath: 'inset(-20% -5% -10% -5%)', transform: 'none' }, { clipPath: 'inset(110% -5% -10% -5%)', transform: 'translateY(-60%)' }], { duration: 190, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' });
    sale.onfinish = () => {
      setN(sig);
      sale.cancel();
      t.animate([{ clipPath: 'inset(-20% -5% 110% -5%)', transform: 'translateY(60%)' }, { clipPath: 'inset(-20% -5% -10% -5%)', transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.16,1,.3,1)' });
    };
  }, [lista, n]);
  const corre = gira && !para && cerca && !oculta && !escribe && lista.length > 1;
  useEffect(() => {
    if (!corre) return undefined;
    const t = setTimeout(pasa, 5200);
    return () => clearTimeout(t);
  }, [corre, pasa]);
  const e = gira ? n : 0;
  const foto = (i, c, cl) => (lista.includes(i) ? <img key={cl + i} className={cl + ' e' + i} src={de('e' + i + '-' + c)} alt="" /> : null);
  return {
    e,
    caja,
    atras: (
      <div className="esc" aria-hidden="true">
        {r2 ? <img className="fon" src={de('mano-fondo')} alt="" /> : null}
        {[1, 2, 3].map((i) => foto(i, 'f', 'esf'))}
        <Letra a={gira ? '¿Quién' : 'Sigue'} b={gira ? ESC[n][0] : dice} gira={gira} pal={pal} />
      </div>
    ),
    adelante: (
      <>
        {r2 ? <img className="fig" fetchPriority="high" src={de('mano-corte')} alt="" /> : null}
        {[1, 2, 3].map((i) => foto(i, 'c', 'fi'))}
        <i className="vel" />
      </>
    ),
    boton: gira && lista.length > 1 ? (
      <div className="gir">
        <button key={corre ? 'v' + n : 'q'} type="button" className={'pau' + (para ? ' qu' : '') + (corre ? ' va' : '')} aria-label={para ? 'Seguir con las fotos' : 'Pausar las fotos'} onClick={() => { if (para) { setPara(false); pasa(); } else setPara(true); }}><i /></button>
        <span>{ESC[n][1] ? 'En la foto: ' + ESC[n][1] : ''}</span>
      </div>
    ) : null,
  };
}
