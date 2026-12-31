// La llave de un evento, por dentro: la grabación completa primero, después quién ganó, quiénes la hicieron, la llave por
// rondas, los puntos y lo que sigue. Sin grabación, lo primero es quién ganó. Es una ventana a toda la pantalla:
//   import { VentanaLlave } from './eventos_llave.jsx';   <VentanaLlave liga={liga} n={n} alCerrar={…} ir={ir} abrir={otraLlave} />
// Los datos son los de siempre: la llave viaja en el payload (`liga.d.llaves`) o se baja de R2 (`/llaves/<n>.json`, como hace
// `pedirUna()` de web/src/llave.jsx); la grabación, de `/api/grabados?ll=`.
// ⚠️ Lo que la llave no trae no se dibuja: ni la ficha, ni las notas, ni la final.
import { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { limpio, norm, num, quienMira } from '../../liga.js';
import { PREVIA_S, filasDe, useGrabados } from '../../grabado.js';
import { useAplausos } from '../../aplausos.js';
import { autorDe, comentar, delHilo, useComentarios } from '../../comentarios.jsx';
import { entrar } from './comunidad_util.jsx';
import { usarCss } from '../../css.js';
import css from './eventos.css?inline';
import { QUE as NOTAS, pedir as pedirNota } from '../../calificar.jsx';
import { Boton, Cara, Escudo, Foto, Tarjeta, Vacio } from '../piezas.jsx';
import { VentanaReporte } from '../reportar.jsx';
import { W, copiar, diaLargo, enlaceLlave, escena, formatoTxt, ju, ladoTxt, mmss, nombreLl, nombreSv, pl, pubsDe, quieto } from './eventos_util.jsx';
import { Escena } from './eventos_escena.jsx';
import { BajarAudio, BarraSonando, FilaBatalla, alternar, enOrden, largoDe, mover, quienId, saltar, segundo, tocar, useAvance, useSonando, vsTxt } from './eventos_grabaciones.jsx';
import { llano, miniatura, partir, useCatalogo } from './videos_datos.jsx';
import { esDoble } from '../../arriba.jsx';
import { useAltoDe } from '../alto.jsx';
import { alMedir } from '../medida.js';

const Moderar = lazy(() => import('../moderar.jsx'));
const Doble = lazy(() => import('./llave_doble.jsx').then((m) => ({ default: m.DobleEnVentana })));

const ORD_P = ['En pie', 'Campeón', 'Subcampeón', 'Tercero', 'Tercer puesto', 'Cuarto', 'Semifinal', 'Cuartos', 'Octavos', 'Dieciseisavos', 'R32'];
const CORTO = { Campeón: '1.º', Subcampeón: '2.º', Tercero: '3.º', 'Tercer puesto': '3.º', Cuarto: '4.º', Semifinal: 'Semi', Cuartos: 'Cua', Octavos: 'Oct' };
const TONO = { Campeón: 0, Subcampeón: 1, Tercero: 2, 'Tercer puesto': 2 };
const BANDERAS = /[\u{1F1E6}-\u{1F1FF}]/gu;
const puestoN = (x) => { const i = ORD_P.indexOf(x); return i < 0 ? 99 : i; };
const texto = (z) => (typeof z === 'string' ? z : (z || []).join(', '));
/** los integrantes de un lado: «A, B» o «A + B» es un equipo */
const partes = (s) => String(s || '').split(/\s*[,+&]\s*/).map((x) => x.trim()).filter(Boolean);
const idDe = (n) => norm(limpio(String(n || '').replace(BANDERAS, '')));
/** 📋 El formato cuando el anuncio no lo dijo: lo que dice la forma de la llave (la misma regla que `formato_evento()` de bot/subir_web.py) */
function formatoLl(ll) {
  const inf = ll.info || {}, nom = String(ll.nombre || '').normalize('NFKC'), t = llano(nom).replace(/\s+/g, ''), rs = (ll.rondas || []).map((r) => String(r.r || '').toLowerCase());
  if (ll.funa || t.includes('nave')) return 'Nave de funa';
  if (rs.some((r) => r.includes('vidas')) || t.includes('5vidas')) return 'Cinco vidas';
  if (rs.some((r) => /ganadores|perdedores/.test(r)) || t.includes('dobleeliminacion')) return 'Doble eliminación';
  const dicho = formatoTxt(inf.mod);
  if (dicho) return dicho;
  const m = /\b([23])\s*(?:vs?|x)\s*\1\b/i.exec(nom);
  if (m) return formatoTxt(m[0]);
  const r0 = ((ll.rondas || [])[0] || {}).b || [];
  if (!r0.length) return '';
  return r0.some((b) => (b[0] || []).some((l) => partes(texto(l)).length > 1)) ? 'Por equipos' : 'Uno contra uno';
}
const nota1 = (v) => Number(v).toFixed(1).replace('.', ',');

const UNA = {};
let TODAS = null;
const tapa = (l, n) => { if (l && l.nombre && W.evTapado) l.nombre = W.evTapado(l.nombre, l.n || n); return l; };
/** El respaldo de la de hoy: si el archivo de esa llave no baja, se busca en `/api/llaves`, que las trae todas. Se pide una sola vez */
const deTodas = (n) => {
  if (!TODAS) TODAS = fetch('/api/llaves', { headers: { accept: 'application/json' } }).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }).catch(() => { TODAS = null; return null; });
  return TODAS.then((t) => (t ? tapa(t[n] || null, n) : 'error'));
};
function pedirUna(n, r2) {
  if (!/^\d+$/.test(String(n)) || !r2) return deTodas(n);
  if (!UNA[n]) {
    UNA[n] = fetch(r2 + '/llaves/' + n + '.json', { headers: { accept: 'application/json' } })
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then((l) => tapa(l, n))
      .catch(() => { delete UNA[n]; return deTodas(n); });
  }
  return UNA[n];
}
// el equipo del evento (`staff:[{k, puesto}]`) viaja en el archivo de la propia llave, que ya se bajó para dibujarla
/** El equipo de la llave `n`: `[{k, puesto}]`, o `null` si no hay (o todavía no llegó) */
export function useEquipo(n, r2) {
  const [s, setS] = useState(null);
  useEffect(() => {
    setS(null);
    if (n == null || !/^\d+$/.test(String(n))) return undefined;
    let vivo = true;
    pedirUna(n, r2).then((l) => { const x = l && l.staff; if (vivo && Array.isArray(x) && x.length) setS(x); });
    return () => { vivo = false; };
  }, [n, r2]);
  return s;
}
/** La llave `n`: la del payload o la bajada. `undefined` mientras llega, `null` si no existe, `'error'` si no se pudo bajar */
export function useLlave(liga, n) {
  const dePago = n != null ? (liga.d.llaves || {})[n] || null : null;
  const [vieja, setVieja] = useState(undefined);
  const [otra, setOtra] = useState(0);
  useEffect(() => {
    if (n == null || dePago) return undefined;
    let vivo = true;
    setVieja(undefined);
    pedirUna(n, liga.d.r2).then((x) => { if (vivo) setVieja(x || null); });
    return () => { vivo = false; };
  }, [n, dePago, liga.d.r2, otra]);
  return [dePago || vieja, () => setOtra((x) => x + 1)];
}

/** Las líneas que unen cada batalla con la siguiente: se miden sobre lo dibujado */
function lineas(L, sg) {
  if (!L) return;
  const vieja = L.querySelector('svg.ln');
  if (vieja) vieja.remove();
  if (L.classList.contains('ev-v5')) return;
  const o = L.getBoundingClientRect(), z = L.currentCSSZoom || 1;   // de 1520 px para arriba la página va ampliada: lo medido se divide
  const R = Array.from(L.querySelectorAll('.ev-rd'));
  const ids = (b) => String(b.dataset.q || '').split('|').filter(Boolean);
  let p = '';
  R.forEach((r, k) => {
    // la ronda que sigue de verdad: el tercer puesto no es paso de nadie hacia la final
    if (/puesto/i.test(r.dataset.r || '')) return;
    const sig = R.slice(k + 1).find((x) => !/puesto/i.test(x.dataset.r || ''));
    if (!sig) return;
    const D = Array.from(sig.querySelectorAll('.ev-m'));
    Array.from(r.querySelectorAll('.ev-m')).forEach((m) => {
      const to = new Map();
      Array.from(m.querySelectorAll('button.g')).forEach((g) => ids(g).forEach((i) => {
        const d = D.find((t) => Array.from(t.querySelectorAll('[data-q]')).some((q) => ids(q).includes(i)));
        if (d) to.set(d, to.get(d) || sg === i);
      }));
      to.forEach((si, d) => {
        const a = m.getBoundingClientRect(), b = d.getBoundingClientRect();
        const X = (a.right - o.left) / z + L.scrollLeft, Y = (a.top + a.height / 2 - o.top) / z + L.scrollTop;
        const Z = (b.left - o.left) / z + L.scrollLeft, V = (b.top + b.height / 2 - o.top) / z + L.scrollTop;
        p += '<path class="' + (si ? 'si' : '') + '" d="M' + X + ' ' + Y + 'H' + (X + Z) / 2 + 'V' + V + 'H' + Z + '"/>';
      });
    });
  });
  if (!p) return;
  const Wd = L.scrollWidth, H = L.scrollHeight;
  L.insertAdjacentHTML('beforeend', '<svg class="ln" width="' + Wd + '" height="' + H + '" viewBox="0 0 ' + Wd + ' ' + H + '" aria-hidden="true">' + p + '</svg>');
}

function Controles({ ll, titulo, xs, S }) {
  const t = useAvance();
  const esta = String(S.ll) === String(ll);
  const y = esta ? S.y : null;
  const d = y ? (y.previa ? y.durp : y.dur) || 1 : 1;
  return (
    <div className="lv-ct">
      <button type="button" aria-label="Batalla anterior" disabled={!esta || S.i <= 0} onClick={() => mover(-1)}>
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 5h3v14H6zM20 5v14L9 12z" /></svg></button>
      <button type="button" className={'lv-pl' + (esta && S.on ? ' so' : '')} aria-label={esta && S.on ? 'Pausar' : 'Escuchar'} onClick={() => (esta ? alternar() : tocar(ll, titulo, xs))}>
        <span className="pl" aria-hidden="true" /></button>
      <button type="button" aria-label="Batalla siguiente" disabled={!esta || S.i >= S.xs.length - 1} onClick={() => mover(1)}>
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M15 5h3v14h-3zM4 5l11 7L4 19z" /></svg></button>
      <input type="range" id="lvrg" min="0" max={d} step=".1" value={y ? Math.min(d, t) : 0} disabled={!y} aria-label="Avanzar o volver en esta batalla"
        style={{ '--p': (y ? Math.min(100, (t / d) * 100) : 0) + '%' }} onChange={(e) => saltar(Number(e.target.value))} />
      <time id="lvti">{y ? mmss(t) + ' / ' + mmss(d) : mmss(0)}</time>
    </div>
  );
}

/** «¿Qué te pareció?»: los comentarios de la publicación de este evento, aquí mismo */
export function Comentarios({ liga, it }) {
  useComentarios();
  const [tx, setTx] = useState('');
  const [msg, setMsg] = useState('');
  const [va, setVa] = useState(false);
  const todos = delHilo(it, Date.now());
  const manda = async (e) => {
    e.preventDefault();
    if (va) return;
    if (!tx.trim()) { const c = e.currentTarget.querySelector('input'); if (c) c.focus(); return; }
    if (!quienId()) { entrar(); return; }
    setVa(true); setMsg('');
    let r = null;
    try { r = await comentar(it, tx.trim()); } catch (x) { r = { ok: false, msg: 'Sin conexión: prueba de nuevo.' }; }
    setVa(false);
    if (r.ok) setTx(''); else setMsg(r.msg || '');
  };
  return (
    <>
      <ul id="evcu">{todos.slice(-6).map((c) => <li key={c.id}><b>{autorDe(liga, c)}{c.et === 's' ? ', simulado' : ''}</b> {c.tx}</li>)}</ul>
      <form id="evcf" onSubmit={manda}>
        <label className="ev-ocu" htmlFor="evci">Tu comentario</label>
        <input id="evci" maxLength={200} autoComplete="off" value={tx} onChange={(e) => setTx(e.target.value)} placeholder={todos.length ? 'Di algo más' : 'Sé el primero en decir algo'} />
        <button type="submit" disabled={va}>Enviar</button>
      </form>
      {msg ? <p role="status">{msg}</p> : null}
    </>
  );
}

/** «Puntos y notas» y «Cómo se revisó»: la caja mide lo de la más larga de las dos, hasta 440, y cambiar no mueve lo de abajo */
function Detalle({ ver, como, puntos }) {
  const ref = useRef(null);
  const [h, setH] = useState(0);
  useAltoDe(ref, setH, true);
  return (
    <div className="lv-tw">
      <div className="lv-tb" id="lvtb" tabIndex={0} role="region" aria-label="Detalle" key={ver ? 'v' : 'p'} style={h ? { height: Math.min(440, h) + 'px' } : undefined}>{ver ? como : puntos}</div>
      <span className="nv-alto" ref={ref} aria-hidden="true" inert=""><span className="lv-tb">{como}</span><span className="lv-tb">{puntos}</span></span>
    </div>
  );
}

/** «Lo mejor, en corto»: los de esta llave (el catálogo dice cuál) y los que nombran el evento en su título y sale su gente */
function Cortos({ n, liga, ll, titulo, gente, ir }) {
  const C = useCatalogo(liga);
  const t = llano(titulo);
  const porNombre = t.length > 5 && !/sin (nombre|titulo)/.test(t);
  const xs = (C.liga || []).filter((x) => x.co && (x.ll ? String(x.ll) === String(n) : porNombre && (!x.sv || x.sv === ll.sv) && x.b.includes(t) && x.ks.some((k) => gente.has(k)))).slice(0, 10);
  if (!xs.length) return null;
  return (
    <section className="lv-vi" aria-label="Lo mejor, en corto"><div className="ev-an"><h3 className="ev-tg">Lo mejor, en corto</h3>
      <div className="ev-vs">{xs.map((x) => (
        <button type="button" key={x.i} onClick={() => ir('videos/' + x.i)}><img src={miniatura(x.i, 'alta')} alt="" loading="lazy" onError={(e) => { const z = e.currentTarget; const m = miniatura(x.i); if (z.src !== m) z.src = m; }} /><b>{partir(x.t).lados.join(' vs ') || x.t}</b></button>
      ))}</div></div></section>
  );
}

/** «Nadie la grabó», y si quien ganó tiene otra batalla en Videos, el enlace a la última */
function Otra({ liga, k, ir }) {
  const C = useCatalogo(liga);
  const x = k ? (C.liga || []).filter((v) => !v.co && v.gente.length > 1 && v.ks.includes(k)).sort((a, b) => (a.f < b.f ? 1 : -1))[0] : null;
  return <p className="lv-na">Nadie la grabó.{x ? <> <button type="button" className="ev-lk" onClick={() => ir('videos/' + x.i)}>Otra batalla de {liga.nombreDe(k, '')}</button></> : null}</p>;
}

/**
 * La ventana de una llave. `n`: su número, o `null` para cerrarla. `abrir(n)`: pasa a otra llave (antes, después).
 * `alCerrar()`; `ir`: el de la página.
 */
// ⭐ calificar el evento, de 1 a 5: sólo a quien compitió y durante 3 días. Quién puede y el Drop los decide el servidor
// (`/api/avisos/calificar`); acá se pregunta y se muestra
export function Nota({ n, nombre, ir }) {
  const dc = quienMira().dc;
  const [d, setD] = useState(null);
  const [msg, setMsg] = useState('');
  const [va, setVa] = useState(false);
  useEffect(() => {
    let vivo = true;
    setD(null); setMsg('');
    if (dc && /^\d{1,7}$/.test(String(n || ''))) pedirNota({ accion: 'ver', ev: String(n) }).then((j) => { if (vivo) setD(j); });
    return () => { vivo = false; };
  }, [n, dc && dc.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!d || d.error || !d.puede) return null;
  const poner = async (nota) => {
    setVa(true); setMsg('');
    const j = await pedirNota({ ev: String(n), nota });
    setVa(false);
    if (j.error) { setMsg(j.error === 'cerrado' ? 'Ya pasaron los 3 días para calificarlo.' : 'No se pudo. Prueba de nuevo.'); return; }
    setD({ ...d, nota: j.nota }); setMsg(j.drop ? 'drop' : 'Listo, cambiaste tu nota.');
  };
  return (
    <section className="lv-no" aria-label={'Califica ' + nombre}><div className="ev-an">
      <div><h3 className="ev-tg">¿Qué tal estuvo?</h3><p>Competiste aquí: califícalo{d.nota ? '' : ' y te llevas un Drop'}. Tu nota no la ve nadie, al servidor le llega el promedio.</p></div>
      <div className="lv-es" role="radiogroup" aria-label="Tu nota">
        {[1, 2, 3, 4, 5].map((i) => (
          <button key={i} type="button" role="radio" aria-checked={d.nota === i} aria-label={i + ', ' + NOTAS[i]} title={NOTAS[i]} disabled={va} className={i <= (d.nota || 0) ? 'on' : undefined} onClick={() => poner(i)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.8l3 6.6 7.2.9-5.3 4.9 1.4 7.1L12 17.7l-6.3 3.6 1.4-7.1L1.8 9.3 9 8.4z" /></svg></button>
        ))}
      </div>
      <p role="status">{msg === 'drop' ? <><b>Gracias, te ganaste un Drop.</b> <button type="button" className="ev-lk" onClick={() => ir('drops')}>Abrirlo</button></> : msg || (d.nota ? NOTAS[d.nota] : '')}</p>
    </div></section>
  );
}

/** `momento`: `{k, s}`, la batalla y el segundo de un link de «Compartir este momento» (`?t=<k>-<segundo>`, como los de la página de antes) */
export function VentanaLlave({ liga, n, alCerrar, abrir, ir, enPagina = false, aSuSitio, momento = null }) {
  usarCss('n-eventos', css);
  const [rep, setRep] = useState(false);
  const ref = useRef(null);
  const [quienGano, setQuienGano] = useState(false);
  const llRef = useRef(null);
  const antes = useRef(null);
  const [L, otraVez] = useLlave(liga, n);
  const equipo = useEquipo(n, liga.d.r2);
  const lista = n != null && /^\d+$/.test(String(n));
  const G = useGrabados(lista ? n : '', quienId());
  const F = useMemo(() => filasDe(G, n), [G, n]);
  const xs = useMemo(() => enOrden(F), [F]);
  const S = useSonando();
  const A = useAplausos();
  const [sg, setSg] = useState('');
  const [mas, setMas] = useState(false);
  const [ver, setVer] = useState(false);
  const [ronda, setRonda] = useState(0);
  const [dijo, setDijo] = useState('');
  const [dijoM, setDijoM] = useState('');
  const yaMo = useRef('');
  // el momento de un link: suena esa batalla desde ahí. Si el navegador no deja sin un toque, el escenario dice «Escuchar desde 1:23»
  useEffect(() => {
    const y = momento && xs.find((x) => String(x.k) === String(momento.k));
    const m = y ? n + '-' + momento.k + '-' + momento.s : '';
    if (!y || yaMo.current === m) return;   // una vez: volver a tocar la que suena la pausa
    yaMo.current = m;
    tocar(n, nombreLl(liga, (liga.d.llaves || {})[n]), xs, y.k, momento.s < largoDe(y) ? momento.s : 0);
  }, [xs]); // eslint-disable-line react-hooks/exhaustive-deps

  // abrir y cerrar: es un <dialog> a toda la pantalla; el foco vuelve a donde estaba
  useLayoutEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (n != null && !d.open) {
      let a = document.activeElement;
      while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement;
      antes.current = a;
      try { d.showModal(); } catch (e) { d.setAttribute('open', ''); }
      // el foco va a la ventana, no a «Cerrar»: abriendo con el ratón no sale el anillo
      try { d.focus({ preventScroll: true }); } catch (e) { /* sin foco */ }
    } else if (n == null && d.open) {
      try { d.close(); } catch (e) { d.removeAttribute('open'); }
    }
    if (n != null) d.scrollTop = 0;
  }, [n]);
  useEffect(() => { setSg(''); setMas(false); setVer(false); setRonda(0); }, [n]);
  useEffect(() => {
    const d = ref.current;
    if (!d) return undefined;
    const f = () => {
      const a = antes.current;
      antes.current = null;
      if (a && a.isConnected && a.focus) { try { a.focus({ preventScroll: true }); } catch (e) { /* sin foco */ } }
      if (alCerrar) alCerrar();
    };
    d.addEventListener('close', f);
    return () => d.removeEventListener('close', f);
  }, [alCerrar]);

  const ll = L && L !== 'error' ? L : null;
  // la doble eliminación sin grabación tiene su página (llave_doble.jsx): se cierra esta ventana y se va para allá
  const aSuPagina = !enPagina && !!ll && G === null && esDoble(ll.rondas);
  useEffect(() => { if (aSuPagina) (aSuSitio || ir)('llave/' + n); }, [aSuPagina]); // eslint-disable-line react-hooks/exhaustive-deps
  const D = useMemo(() => {
    if (!ll) return null;
    const rondas = (ll.rondas || []).filter((r) => (r.b || []).length).map((r) => ({
      r: r.r || '',
      b: r.b.map((b) => {
        const lados = (b[0] || []).map(texto).filter((x) => limpio(x));
        const g = texto(b[1]);
        const gs = partes(g).map(idDe);
        const gana = (s) => !!g && (limpio(g) === limpio(s) || partes(s).map(idDe).some((x) => gs.includes(x)));
        return { lados: lados.map((s) => ({ s, ids: partes(s).map(idDe), g: gana(s) })) };
      }).filter((b) => b.lados.length),
    }));
    const tabla = (ll.tabla || []).slice().sort((a, b) => puestoN(a[1]) - puestoN(b[1]) || (Number(b[2]) || 0) - (Number(a[2]) || 0));
    const de = (p) => tabla.filter((x) => x[1] === p);
    const enLlave = new Set();
    rondas.forEach((r) => r.b.forEach((b) => b.lados.forEach((l) => l.ids.forEach((i) => enLlave.add(i)))));
    const final = (rondas.find((r) => /^final$/i.test(r.r)) || { b: [] }).b[0];
    const sub = de('Subcampeón');
    const riv = sub.length ? sub.map((x) => [x[0], x[3]]) : final ? final.lados.filter((l) => !l.g).reduce((a, l) => a.concat(partes(l.s).map((s) => [s, ''])), []) : [];
    const bats = rondas.reduce((a, r) => a + r.b.filter((b) => b.lados.length > 1).length, 0);
    return { rondas, tabla, camp: de('Campeón').map((x) => [x[0], x[3]]), riv, enLlave, bats, fuera: tabla.filter((x) => !partes(x[0]).some((s) => enLlave.has(idDe(s)))) };
  }, [ll]);

  // quién soy en esta llave: mi camino viene marcado
  const yoId = useMemo(() => {
    if (!D || !liga.yo) return '';
    const r = D.tabla.find((x) => (x[3] ? x[3] === liga.yo.k : ((liga.quien(x[0]) || {}).k === liga.yo.k)));
    return r ? idDe(r[0]) : '';
  }, [D, liga]);
  useEffect(() => { if (yoId) setSg(yoId); }, [yoId, n]);
  // el nombre del campeón entra en su renglón: si no cabe, se achica lo justo
  useLayoutEffect(() => {
    const f = () => {
      const p = ref.current && ref.current.querySelector('.lv-nb p');
      if (!p) return;
      p.style.setProperty('--k', 1);
      const w = p.clientWidth, s = p.scrollWidth;
      if (s > w && w > 0) p.style.setProperty('--k', Math.floor((w / s) * 990) / 1000);
    };
    return n == null ? undefined : alMedir(ref.current, f);
  }, [n, L]);
  useLayoutEffect(() => {
    const f = () => lineas(llRef.current, sg);
    f();
    W.addEventListener('resize', f);
    return () => W.removeEventListener('resize', f);
  });

  const cerrar = () => { const d = ref.current; if (d && d.open) { try { d.close(); } catch (e) { if (alCerrar) alCerrar(); } } };
  const q = (nombre, k) => liga.quien(nombre, k);
  const nom = (nombre, k) => liga.aka(nombre, k);
  const sonandoAca = !!S.ll;
  let cuerpo = null;

  if (n == null) cuerpo = null;
  else if (L === undefined) cuerpo = <div className="ev-an ev-nada" role="status"><p>Cargando la llave</p></div>;
  else if (!ll) {
    cuerpo = (
      <div className="ev-an ev-nada">
        <Vacio titulo={L === 'error' ? 'No pudimos bajar esta llave' : 'Esa llave no está'} texto={L === 'error' ? 'Revisa tu conexión y prueba otra vez.' : 'Puede que el enlace esté mal copiado.'}
          boton={L === 'error' ? { texto: 'Probar otra vez', onClick: otraVez } : { texto: 'Ver los eventos', onClick: cerrar }} />
      </div>
    );
  } else {
    const inf = ll.info || {};
    const cal = (liga.d.calendario || []).find((c) => String(c.ll) === String(n)) || null;
    const titulo = nombreLl(liga, ll);
    const fecha = liga.fechaLlave(ll);
    const diaK = fecha ? liga.diaClave(fecha) : '';
    const orgs = liga.orgsDe(inf).map((o) => ({ n: limpio(o.f ? o.f.n : o.n), k: o.f ? o.f.k : '' }));
    const st = inf.st || {};
    const gente = (xsN) => (Array.isArray(xsN) ? xsN : xsN ? [xsN] : []).map((x) => { const f = q(x); return { n: f ? limpio(f.n) : limpio(x), k: f ? f.k : '' }; }).filter((x) => x.n);
    // el equipo que guardó el servidor (`staff`) manda; si no vino, lo que dice la propia llave
    const del = (p) => (equipo || []).filter((x) => x && x.k && x.puesto === p).map((x) => ({ k: x.k, n: liga.nombreDe(x.k, '') })).filter((x) => x.n);
    const organ = equipo && del('organizador').length ? del('organizador') : orgs;
    // cuántos se anotaron: sólo si la lista vino y no son menos que los que compitieron
    const anot = ((ll.gente || {}).ins || []).length;
    const papeles = (equipo ? [['Organizó', 'Organizaron', del('organizador')], ['Presentó', 'Presentaron', del('host')], ['Fue jurado', 'Fueron jurado', del('jurado')], ['Puso los beats', 'Pusieron los beats', del('dj')]]
      : [['Organizó', 'Organizaron', orgs], ['Presentó', 'Presentaron', gente(st.h)], ['Fue jurado', 'Fueron jurado', gente(st.j)], ['Puso los beats', 'Pusieron los beats', gente(st.d)]])
      .map((x) => [x[2].length > 1 ? x[1] : x[0], x[2]]).filter((x) => x[1].length);
    // la misma gente con dos papeles va en un solo renglón
    const U = [];
    papeles.forEach(([t, l]) => { const k = l.map((x) => x.n).join('|'); const u = U.find((z) => z[2] === k); if (u) u[0].push(t); else U.push([[t], l, k]); });
    const junta = (T) => { const l = T.map((t, i) => (i ? t[0].toLowerCase() + t.slice(1) : t)); return l.length < 2 ? l[0] : l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1]; };
    const N = ll.notas || {};
    const notaDe = (s) => { const v = N.v ? N.v[String(partes(s)[0] || '').replace(BANDERAS, '').trim().toLowerCase()] : null; return v == null ? null : v; };
    const mvp = N.mvp && N.v && N.v[N.mvp] != null ? D.tabla.find((x) => String(x[0]).replace(BANDERAS, '').trim().toLowerCase() === N.mvp) : null;
    const c = D.camp.length;
    const campN = D.camp.map((x) => nom(x[0], x[1]));
    const pts = (D.tabla.find((x) => x[1] === 'Campeón') || [])[2];
    const g = xs.length ? xs : null;
    const pub = pubsDe(liga)[String(n)];
    const felicite = pub ? !!A.mios[pub.id] : false;
    const mioPub = pub && liga.yo && (pub.ks || []).includes(liga.yo.k);
    const v5 = /vidas/i.test(String((D.rondas[0] || {}).r || '')) || D.rondas.length === 1;
    const caras = (l, t) => {
      const fs = l.map((x) => q(x[0], x[1]));
      if (l.length && fs.every((f) => f && liga.cartaUrl(f.k, 'temporada'))) {
        return <span className={'lv-tj d' + Math.min(3, l.length)}>{fs.slice(0, 3).map((f) => <Tarjeta key={f.k} k={f.k} chica />)}</span>;
      }
      return <span className="lv-cc">{l.slice(0, 4).map((x, i) => <Cara key={i} k={(fs[i] || {}).k} n={x[0]} t={t || 92} className="ev-k" />)}</span>;
    };
    const kk = <p className="kk"><Escudo sv={ll.sv} t={44} className="ev-log" /><span>{[nombreSv(liga, ll.sv), diaK ? diaLargo(diaK) : '', fecha && cal ? liga.dia(fecha).split(' · ').pop().replace(/^(hoy|mañana) /, '') : ''].filter(Boolean).join(', ')}</span></p>;
    const su = <p className="lv-su">{[formatoLl(ll), D.tabla.length ? pl(D.tabla.length, 'rapero') : ''].filter(Boolean).join(', ')}{organ.length ? ', organizó ' + ju(organ.map((o) => o.n)) : ''}</p>;
    const cabeza = <div className="lv-t">{kk}<h2 className={'ev-tg' + (titulo.length > 22 ? ' lar' : '')}>{titulo}</h2>{su}</div>;
    const sgFila = sg ? D.tabla.find((x) => partes(x[0]).map(idDe).includes(sg)) : null;
    const sgBats = sg ? D.rondas.reduce((a, r) => a + r.b.filter((b) => b.lados.some((l) => l.ids.includes(sg))).length, 0) : 0;
    const sgQ = sgFila ? q(sgFila[0], sgFila[3]) : null;
    const toca = (l) => { const i = l.ids.indexOf(sg); setSg(l.ids.length > 1 ? (l.ids[i + 1] || (i < 0 ? l.ids[0] : '')) : sg === l.ids[0] ? '' : l.ids[0]); };
    const lado = (l, j) => (
      <button type="button" key={j} className={(l.g ? 'g' : '') + (sg && l.ids.includes(sg) ? ' si' : '')} data-q={l.ids.join('|')} onClick={() => toca(l)}>
        <span className="k2">{partes(l.s).slice(0, 3).map((s, i) => <Cara key={i} k={(q(s) || {}).k} n={s} t={0} className="ev-k" />)}</span>
        <span>{ju(partes(l.s).map((s) => nom(s)))}</span>
        {notaDe(l.s) != null ? <i className={'lvn' + (N.mvp && partes(l.s).some((s) => String(s).replace(BANDERAS, '').trim().toLowerCase() === N.mvp) ? ' f' : '')} title="Su nota">{nota1(notaDe(l.s))}</i> : null}
      </button>
    );
    // 🎧 Qué batalla de la llave es cada grabada: los mismos nombres; y si a uno le corrigieron el nombre después de grabar
    // («Force» en la grabación, «ForceGP» en la llave), la única de esa ronda donde está el otro
    const idsY = (z) => (z.nombres || []).reduce((o, s) => o.concat(partes(s).map(idDe)), []);
    const idsB = (z) => z.lados.reduce((o, l) => o.concat(l.ids), []);
    const deY = new Map(), deB = new Map();
    const une = (y, b) => { deY.set(y, b); if (!deB.has(b)) deB.set(b, y); };
    (g || []).forEach((y) => { const a = idsY(y).sort().join('|'); const b = a && D.rondas.reduce((o, r) => o.concat(r.b), []).find((z) => a === idsB(z).sort().join('|')); if (b) une(y, b); });
    (g || []).filter((y) => !deY.has(y) && y.ronda).forEach((y) => {
      const a = idsY(y), c1 = D.rondas.filter((r) => norm(String(r.r || '')) === norm(String(y.ronda))).reduce((o, r) => o.concat(r.b), []).filter((z) => !deB.has(z) && idsB(z).some((i) => a.includes(i)));
      if (c1.length === 1) une(y, c1[0]);
    });
    const ganoDe = (y) => { const b = deY.get(y); return b ? ju(b.lados.filter((l) => l.g).reduce((o, l) => o.concat(partes(l.s).map((s) => nom(s))), [])) : ''; };
    const batalla = (b, j, conPliegue) => {
      const gs = b.lados.filter((l) => l.g), ps = b.lados.filter((l) => !l.g);
      const y = deB.get(b) || null;
      const esta = y && String(S.ll) === String(n) && S.y && String(S.y.k) === String(y.k);
      return (
        <li className="ev-m" key={j}>
          {conPliegue && b.lados.length > 5 && gs.length && ps.length > 2 ? <>{gs.map(lado)}<details open={!!sg && ps.some((l) => l.ids.includes(sg))}><summary>{ps.length} no pasaron</summary>{ps.map(lado)}</details></>
            : b.lados.map(lado)}
          {y ? <button type="button" className={'ob' + (esta && S.on ? ' so' : '')} onClick={() => tocar(n, titulo, xs, y.k)}><span className="pl" aria-hidden="true" />{esta && S.on ? 'Pausar' : 'Escuchar esta'}<u /></button> : null}
        </li>
      );
    };
    const delDia = diaK ? (liga.d.calendario || []).filter((x) => x.ll && liga.diaClave(x.t) === diaK).sort((a, b) => (a.t < b.t ? -1 : 1)) : [];
    const kDia = delDia.findIndex((x) => String(x.ll) === String(n));
    const nomCal = (x) => nombreLl(liga, (liga.d.llaves || {})[x.ll], x.n);
    const compartir = async (cual) => {
      const mo = cual === 'momento' && S.y;
      const u = enlaceLlave(n) + (mo ? '?t=' + S.y.k + '-' + segundo() : ''), di = mo ? setDijoM : setDijo;
      if (navigator.share && W.matchMedia && W.matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ title: titulo, url: u }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
      di((await copiar(u)) ? 'Enlace copiado' : 'No se pudo copiar');
      setTimeout(() => di(''), 2600);
    };
    const bajaA = (id) => { const x = ref.current && ref.current.querySelector('#' + id); if (x) x.scrollIntoView({ behavior: quieto() ? 'auto' : 'smooth', block: 'start' }); };
    const ultima = g ? g[g.length - 1] : null;

    cuerpo = (
      <>
        <div className="ev-to"><div className="ev-an">
          <button type="button" className="ev-x" onClick={cerrar}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" /></svg>Cerrar</button>
          <b>{titulo}</b>
          <button type="button" className="ev-x" onClick={() => compartir()} aria-live="polite">{dijo || 'Compartir'}</button>
        </div></div>

        {g ? (
          <section className="lv-g" aria-label="La grabación">
            <Foto src={escena(ll.sv)} />
            <div className="ev-an">
              {cabeza}
              <div className="lv-re">
                <div className="lv-pa">
                  <div className="ft-sc" id="evsc">
                    {String(S.ll) === String(n) && S.y ? <Escena sv={ll.sv} y={S.y} on={S.on} carga={S.carga} desde={S.desde} mudo /> : null}
                    <button type="button" className="lv-po" aria-label="Escuchar las batallas" onClick={() => tocar(n, titulo, xs)}
                      style={{ backgroundImage: 'linear-gradient(rgba(3,3,4,.3),rgba(3,3,4,.86))' + (escena(ll.sv) ? ",url('" + escena(ll.sv) + "')" : '') }}>
                      <span className="ft-la">{(ultima.nombres || []).slice(0, 3).map((l, i) => (
                        <span className="lv-pn" key={i}><span>{partes(l).slice(0, 2).map((s, j) => <Cara key={j} k={(q(s) || {}).k} n={s} t={88} className="ev-k" />)}</span><b>{ladoTxt(liga, l)}</b></span>
                      ))}</span>
                      <i aria-hidden="true" />
                      <span className="lv-pt"><b className="ev-tg">Escuchar las batallas</b>
                        <small>{pl(g.length, 'batalla')}{F.previas ? '. Gratis, ' + PREVIA_S + ' segundos de cada una' : ''}</small></span>
                    </button>
                  </div>
                  <Controles ll={n} titulo={titulo} xs={xs} S={S} />
                </div>
                <div className="lv-ls">
                  <div className="lv-lh"><h3 className="ev-tg">{g.length >= D.bats ? 'La grabación completa' : 'La grabación'}</h3>
                    <p id="lvah">{String(S.ll) === String(n) && S.y ? vsTxt(S.y, liga) : g.length < D.bats ? 'Se ' + (g.length > 1 ? 'grabaron ' : 'grabó ') + g.length + ' de sus ' + D.bats + ' batallas' : g.length > 1 ? g.length + ' batallas, de la primera a la última' : 'La batalla entera'}</p></div>
                  <div className="lv-lb">
                    {g.slice(0, 4).map((y) => <FilaBatalla key={y.k} ll={n} titulo={titulo} xs={xs} y={y} S={S} gano={quienGano ? ganoDe(y) : ''} />)}
                    {g.length > 4 ? <button type="button" className="lv-mas" aria-expanded={mas} onClick={() => setMas(!mas)}>{mas ? 'Mostrar menos' : 'Mostrar ' + (g.length - 4) + ' más'}</button> : null}
                    {g.length > 4 && mas ? <div className="lv-rs">{g.slice(4).map((y) => <FilaBatalla key={y.k} ll={n} titulo={titulo} xs={xs} y={y} S={S} gano={quienGano ? ganoDe(y) : ''} />)}</div> : null}
                  </div>
                  <div className="lv-2b">
                    {g.some(ganoDe) ? <button type="button" className="ev-lk" aria-pressed={quienGano} onClick={() => setQuienGano(!quienGano)}>{quienGano ? 'Esconder quién ganó' : 'Mostrar quién ganó'}</button> : null}
                    <button type="button" className="ev-lk" disabled={!(String(S.ll) === String(n) && S.y)} aria-live="polite" onClick={() => compartir('momento')}>{dijoM || 'Compartir este momento'}</button>
                  </div>
                  <BajarAudio G={G} ir={(r) => { cerrar(); ir(r); }} />
                </div>
              </div>
            </div>
          </section>
        ) : null}

        <section className={'lv-w' + (g ? ' am' : '')} aria-label="Quién ganó">
          {g ? null : <Foto src={escena(ll.sv)} />}
          <div className="ev-an">
            <div className="lv-iz">
              {g ? null : cabeza}
              {c ? (
                <>
                  <p className="lv-gan ev-tg">{c > 1 ? 'Ganaron' : 'Ganó'}</p>
                  <div className="lv-nb"><p className="ev-tg" style={{ '--l': Math.max(5, Math.min(18, campN[0].length + (c > 1 ? campN[1].length + 3 : 0))) }}>{c > 3 ? ju(campN.slice(0, 2)) + ' y ' + (c - 2) + ' más' : ju(campN)}</p></div>
                  <div className="lv-fi">{caras(D.camp)}{D.riv.length ? <><b className="ev-tg">vs</b><div className="lv-ri">{caras(D.riv)}</div></> : null}</div>
                  <p className="lv-wq">{D.riv.length ? <>En la final {c > 1 ? 'les ganaron' : 'le ganó'} a <b>{ju(D.riv.slice(0, 4).map((x) => nom(x[0], x[1])))}</b>. </> : null}
                    {pts ? <strong>+{num(pts)} puntos{c > 1 ? ' cada uno' : ''}</strong> : null}</p>
                </>
              ) : (
                <><p className="lv-gan ev-tg">Sin final</p><p className="lv-wq">La final de esta llave todavía no está cargada.</p></>
              )}
              <div className="ev-ac">
                {c && pub && !mioPub ? <Boton tono={felicite ? 'v' : 'm'} hecho={felicite} chico className="ev-bt" disabled={felicite || !!A.va[pub.id]} onClick={() => { if (W.felicitar) W.felicitar(pub.id); }}>{felicite ? 'Felicitado' : 'Felicitar'}</Boton> : null}
                {D.rondas.length ? <button type="button" className="ev-lk" onClick={() => bajaA('evll')}>Ver la llave</button> : null}
                {yoId ? <button type="button" className="ev-lk" onClick={() => { setSg(yoId); bajaA('evsg'); }}>Ver mi camino</button> : null}
              </div>
              {G === null && lista ? <Otra liga={liga} k={c ? (q(D.camp[0][0], D.camp[0][1]) || {}).k : ''} ir={(r) => { cerrar(); ir(r); }} /> : null}
            </div>
            <div className="lv-ka">
                <>
                  <h3 className="ev-tg">Quiénes la hicieron</h3>
                  <ul className="lv-fs">{!U.length ? <li><Escudo sv={ll.sv} t={46} className="ev-log" /><p><small>Organizó</small><b>El staff de {nombreSv(liga, ll.sv)}</b></p></li> : U.map(([t, l], i) => (
                    <li key={i}><span className="lv-mc">{l.slice(0, 3).map((x, j) => <Cara key={j} k={x.k} n={x.n} t={46} className="ev-k" />)}</span>
                      <p><small>{junta(t)}</small><b>{l.map((x, j) => [j ? (j === l.length - 1 ? ' y ' : ', ') : '', x.k
                        ? <a key={j} href={'#/r/' + encodeURIComponent(x.k)} onClick={(e) => { e.preventDefault(); cerrar(); ir('r/' + encodeURIComponent(x.k)); }}>{x.n}</a> : x.n])}</b></p></li>
                  ))}</ul>
                </>
              <dl className="lv-fn">
                {[anot >= (D.enLlave.size || D.tabla.length) ? [anot, anot === 1 ? 'anotado' : 'anotados'] : null, [D.enLlave.size || D.tabla.length, (D.enLlave.size || D.tabla.length) === 1 ? 'compitió' : 'compitieron'], D.bats ? [D.bats, D.bats === 1 ? 'batalla' : 'batallas'] : null,
                  g && g.length <= D.bats ? [g.length, g.length === 1 ? 'grabada' : 'grabadas'] : null].filter((x) => x && x[0]).map((x, i) => <div key={i}><dd className="ev-tg">{x[0]}</dd><dt>{x[1]}</dt></div>)}
              </dl>
              {mvp ? (
                <button type="button" className="lv-ff" onClick={() => { setSg(idDe(mvp[0])); bajaA('evsg'); }}>
                  <Cara k={(q(mvp[0], mvp[3]) || {}).k} n={mvp[0]} t={46} className="ev-k" />
                  <span><small>La figura</small><b>{nom(mvp[0], mvp[3])}</b></span><em className="ev-tg">{nota1(N.v[N.mvp])}</em>
                </button>
              ) : null}
            </div>
          </div>
        </section>

        {esDoble(ll.rondas) ? <Suspense fallback={null}><Doble liga={liga} ll={ll} /></Suspense> : <section className="lv-ll" aria-label="La llave">
          <div className="ev-an ev-ve">
            <div className="lv-tt"><h3 className="ev-tg">{v5 ? 'Todas las batallas' : 'La llave'}</h3>
              <div className="ev-sg" id="evsg" role="status">
                {sgFila ? (
                  <><p><b>{nom(sgFila[0], sgFila[3])}</b>: {pl(sgBats, 'batalla')}, {/ampeón|puesto|Tercero|Cuarto$/.test(sgFila[1]) ? 'terminó ' + (sgFila[1] === 'Tercer puesto' ? 'tercero' : String(sgFila[1]).toLowerCase()) : 'llegó a ' + String(sgFila[1]).toLowerCase().replace(/^semifinal$/, 'semifinales')}.</p>
                    {sgQ && sgQ.k ? <button type="button" className="ev-lk" onClick={() => { cerrar(); ir('r/' + encodeURIComponent(sgQ.k)); }}>Ver su perfil</button> : null}</>
                ) : <p>{D.rondas.length ? 'Toca un nombre y mira por dónde pasó.' : ''}</p>}
              </div>
            </div>
            {D.rondas.length > 1 ? (
              <div className="ev-rt" role="group" aria-label="Rondas">{D.rondas.map((r, i) => (
                <button type="button" key={i} aria-pressed={ronda === i} onClick={() => { setRonda(i); const Lr = llRef.current; if (Lr && Lr.children[i]) Lr.scrollTo({ left: Lr.children[i].offsetLeft - Lr.children[0].offsetLeft, behavior: quieto() ? 'auto' : 'smooth' }); }}>{r.r || 'Ronda ' + (i + 1)}</button>
              ))}</div>
            ) : null}
            <div className={'ev-ll' + (v5 ? ' ev-v5' : '') + (sg ? ' sig' : '') + (D.rondas.some((r) => r.b.length > 8) ? ' alta' : '')} id="evll" ref={llRef} tabIndex={0} role="region" aria-label="Llave, por rondas"
              onToggle={() => lineas(llRef.current, sg)}>
              {D.rondas.length ? D.rondas.map((r, i) => (
                <div className="ev-rd" key={i} data-r={r.r}><h4>{/vidas/i.test(r.r) ? pl(r.b.length, 'batalla') : r.r || 'Ronda ' + (i + 1)}</h4>
                  <ol>{r.b.map((b, j) => batalla(b, j, !v5))}</ol></div>
              )) : <p>Este evento no tiene la llave cargada.</p>}
            </div>
            {D.fuera.length && D.rondas.length ? <p className="ev-tb2">{/nave/i.test(String(inf.mod || '') + titulo) ? 'Cayeron en la nave' : 'También estuvieron'}: {ju(D.fuera.slice(0, 24).map((x) => nom(x[0], x[3])))}{D.fuera.length > 24 ? ' y ' + (D.fuera.length - 24) + ' más' : ''}.</p> : null}
          </div>
        </section>}

        {D.tabla.length ? (
          <section className="lv-tl" aria-label="Los detalles">
            <div className="ev-an">
              <div className="lv-ps" role="group" aria-label="Qué ver">
                <button type="button" aria-pressed={!ver} onClick={() => setVer(false)}>Puntos y notas</button>
                <button type="button" aria-pressed={ver} onClick={() => setVer(true)}>Cómo se revisó</button>
              </div>
              <Detalle ver={ver} como={(
                  <div className="lv-ve"><ul>{[cal && cal.link && !(ll.links || []).includes(cal.link) ? 'La anunciaron antes en el servidor' : '', orgs.length ? (orgs.some((o) => D.tabla.some((x) => partes(x[0]).map(idDe).includes(idDe(o.n)))) ? 'Quien la organizó también compitió' : 'Quien la organizó no compitió') : '', g ? 'Quedó' + (g.length === 1 ? ' grabada una batalla' : ' con ' + g.length + ' batallas grabadas') : '', 'No es copia de otra llave'].filter(Boolean).map((x) => <li key={x}>{x}</li>)}</ul><div><h3>¿Algo está mal?</h3><p>Dinos qué es y lo revisa una persona. Si tienes razón, se corrige y los puntos se calculan otra vez.</p>
                    <Boton tono="n" chico className="ev-bt" onClick={() => setRep(true)}>Avisar</Boton></div></div>
                )} puntos={(
                  <ol className="lv-pu">{D.tabla.map((t, i) => {
                    const f = q(t[0], t[3]);
                    const nt = notaDe(t[0]);
                    return (
                      <li key={i} className={yoId && partes(t[0]).map(idDe).includes(yoId) ? 'yo' : ''}>
                        <button type="button" onClick={() => { setSg(idDe(partes(t[0])[0])); bajaA('evsg'); }}>
                          <b className={'ev-tg p' + (TONO[t[1]] == null ? 9 : TONO[t[1]])}>{CORTO[t[1]] || 'Part'}</b>
                          <Cara k={f ? f.k : ''} n={t[0]} t={44} className="ev-k" />
                          <span><strong>{nom(t[0], t[3])}</strong>{nt != null ? 'Nota ' + nota1(nt) : t[1]}{mvp && mvp === t ? ', la figura' : ''}</span>
                          <em className="ev-tg">{Number(t[2]) ? '+' + num(t[2]) : '0'}</em>
                        </button>
                      </li>
                    );
                  })}</ol>
                )} />
            </div>
          </section>
        ) : null}

        <VentanaReporte tipo="resultado" abierta={rep} alCerrar={() => setRep(false)} de={{ n, nombre: titulo, sub: nombreSv(liga, ll.sv), cara: <Escudo sv={ll.sv} t={64} />, nombres: [...new Set(D.tabla.reduce((o, x) => o.concat(partes(x[0])), []))].slice(0, 60) }} />
        <Cortos n={n} liga={liga} ll={ll} titulo={titulo} gente={new Set(D.tabla.reduce((o, x) => o.concat(partes(x[0]).map((s) => (q(s) || {}).k)), []).filter(Boolean))} ir={(r) => { cerrar(); ir(r); }} />

        <Nota n={n} nombre={titulo} ir={(r) => { cerrar(); ir(r); }} />

        <div className="ev-cm"><div className="ev-an lv-co">
          {pub ? <div><h3 className="ev-tg">¿Qué te pareció?</h3><Comentarios liga={liga} it={pub} /></div> : null}
          <div className="lv-px"><Escudo sv={ll.sv} t={48} className="ev-log" /><h3 className="ev-tg">¿Vas a la próxima de {nombreSv(liga, ll.sv)}?</h3><p>Te suena la campana cuando la anuncien.</p>
            <button type="button" className="ev-lk" onClick={() => { cerrar(); ir('avisos'); }}>Avísame cuando organicen otro</button></div>
          {delDia.length > 1 && kDia >= 0 && abrir ? (
            <div className="ev-ac lv-ad">
              {kDia > 0 ? <button type="button" className="ev-lk" onClick={() => abrir(delDia[kDia - 1].ll)}>Antes: {nomCal(delDia[kDia - 1])}</button> : null}
              {kDia < delDia.length - 1 ? <button type="button" className="ev-lk" onClick={() => abrir(delDia[kDia + 1].ll)}>Después: {nomCal(delDia[kDia + 1])}</button> : null}
            </div>
          ) : null}
        </div></div>
      </>
    );
  }
  return (
    <dialog id="evv" ref={ref} className={sonandoAca ? 'ev-rad' : ''} tabIndex={-1} aria-label={ll ? nombreLl(liga, ll) : 'Evento'}
      onCancel={(e) => { e.preventDefault(); cerrar(); }}>
      {cuerpo}
      {n != null ? <BarraSonando alTitulo={(x) => { if (String(x) !== String(n) && abrir) abrir(x); }} /> : null}
      {/* el lápiz de Mods, adentro: esta ventana tapa el de la página */}
      {ll && localStorage.getItem('lg:dc') ? <Suspense fallback={null}><Moderar ruta={{ pagina: 'llave', partes: [String(n)] }} ir={ir} dentro /></Suspense> : null}
    </dialog>
  );
}
