// Las grabaciones de Eventos: la sección «Eventos grabados», el reproductor (una sola barra fija, que sigue sonando mientras
// miras lo demás) y el botón de «Bajar el audio» de tus batallas.
// Los datos: la lista pública (`GET /api/grabados?lista=1`, en eventos_util) y, por evento, `GET /api/grabados?ll=<n>`
// (`useGrabados()` y `filasDe()` de web/src/grabado.js): qué se oye entero y qué en adelanto lo decide el Worker.
// ⚠️ El link de bajar (`baja`) vence a las 2 horas: se pide al abrir y no se guarda.
import { useEffect, useMemo, useState } from 'react';
import { limpio, quienMira } from '../../liga.js';
import { PREVIA_S, filasDe, useGrabados } from '../../grabado.js';
import { Boton, Cara, Escudo, Tarjeta, useLiga } from '../piezas.jsx';
import { Escena } from './eventos_escena.jsx';
import { conEscena, conPuesto, diaCorto, gano, ladoTxt, mmss, nombreLl, nombreSv, pl } from './eventos_util.jsx';

const RONDA = { dieciseisavos: 'Dieciseisavos', octavos: 'Octavos', cuartos: 'Cuartos', semifinales: 'Semifinal', semifinal: 'Semifinal', tercer: 'Tercer puesto', final: 'Final' };
const ORDEN = { filtros: 0, clasificatorias: 0, dieciseisavos: 1, octavos: 2, cuartos: 3, semifinales: 4, semifinal: 4, tercer: 5, final: 6 };
export const rondaTxt = (r) => RONDA[String(r || '').toLowerCase()] || r || '';
/** «A vs B», con el nombre de la Liga de cada uno si se sabe quién es */
export const vsTxt = (y, liga) => (y.nombres || []).map((n) => ladoTxt(liga, n)).join(' vs ');
/** Las batallas que se pueden oír de un evento, en el orden en que se rapearon */
export const enOrden = (F) => (F ? F.xs.slice().sort((a, b) => ((ORDEN[String(a.ronda || '').toLowerCase()] == null ? 9 : ORDEN[String(a.ronda || '').toLowerCase()])
  - (ORDEN[String(b.ronda || '').toLowerCase()] == null ? 9 : ORDEN[String(b.ronda || '').toLowerCase()])) || a.k - b.k) : []);
export const quienId = () => { const q = quienMira(); return (q && q.dc && q.dc.id) || ''; };

// ── el reproductor: uno para toda la página. Lo que cambia poco (qué suena) y lo que cambia cuatro veces por segundo (por
// dónde va) se avisan por separado, para que el avance no redibuje la página
const P = { au: null, ll: '', titulo: '', xs: [], i: -1, on: false, carga: false, t: 0, desde: 0 };
const oyeE = new Set(), oyeT = new Set();
const avisa = () => oyeE.forEach((f) => f());
function audio() {
  if (P.au || typeof Audio === 'undefined') return P.au;
  const a = new Audio();
  a.preload = 'none';
  a.addEventListener('play', () => { P.on = true; P.carga = false; avisa(); });
  a.addEventListener('pause', () => { P.on = false; avisa(); });
  a.addEventListener('timeupdate', () => { P.t = a.currentTime; oyeT.forEach((f) => f()); });
  a.addEventListener('ended', () => { if (P.i < P.xs.length - 1) pon(P.i + 1); else callar(); });
  a.addEventListener('error', () => { if (P.ll) { P.carga = false; P.on = false; avisa(); } });
  P.au = a;
  return a;
}
function pon(i, desde = 0) {
  const a = audio(), y = P.xs[i];
  if (!a || !y) return;
  P.i = i; P.t = 0; P.carga = true; P.desde = desde;
  a.src = y.url;
  // un link a un momento: recién con los datos del audio se puede saltar. Si ya suena otra, no
  if (desde) a.addEventListener('loadedmetadata', () => { if (P.i === i && P.desde === desde && (!a.duration || desde < a.duration)) a.currentTime = desde; }, { once: true });
  const p = a.play();
  if (p && p.catch) p.catch(() => { P.carga = false; avisa(); });
  avisa();
  oyeT.forEach((f) => f());
}
/** Suena esa batalla (`k`) de ese evento; si ya es la que suena, pausa o sigue. Sin `k`, la primera. `desde`: el segundo */
export function tocar(ll, titulo, xs, k, desde) {
  const a = audio();
  if (!a || !xs.length) return;
  const i = k == null ? (String(P.ll) === String(ll) && P.i >= 0 ? P.i : 0) : xs.findIndex((y) => String(y.k) === String(k));
  if (i < 0) return;
  if (String(P.ll) === String(ll) && P.i === i && a.src) { if (a.paused) a.play().catch(() => {}); else a.pause(); return; }
  P.ll = String(ll); P.titulo = titulo; P.xs = xs;
  pon(i, desde);
}
export function mover(n) { if (P.xs[P.i + n]) pon(P.i + n); }
export function alternar() { const a = P.au; if (!a || !P.ll) return; if (a.paused) a.play().catch(() => {}); else a.pause(); }
export function callar() {
  const a = P.au;
  if (a) { a.pause(); a.removeAttribute('src'); }
  P.ll = ''; P.xs = []; P.i = -1; P.on = false; P.carga = false; P.t = 0; P.desde = 0;
  avisa();
}
/** Por dónde va, para «Compartir este momento» */
export const segundo = () => Math.floor(P.t || 0);
export function saltar(seg) { const a = P.au; if (a && P.ll) a.currentTime = Math.max(0, seg); }
/** Qué suena: `{ll, titulo, xs, i, on, carga, y}` (se redibuja sólo cuando cambia) */
export function useSonando() {
  const [, set] = useState(0);
  useEffect(() => { const f = () => set((n) => n + 1); oyeE.add(f); return () => { oyeE.delete(f); }; }, []);
  return { ll: P.ll, titulo: P.titulo, xs: P.xs, i: P.i, on: P.on, carga: P.carga, desde: P.desde, y: P.xs[P.i] || null };
}
/** Los segundos por los que va lo que suena (se redibuja con el avance: sólo en piezas chicas) */
export function useAvance() {
  const [t, set] = useState(P.t);
  useEffect(() => { const f = () => set(P.t); oyeT.add(f); return () => { oyeT.delete(f); }; }, []);
  return t;
}
export const largoDe = (y) => (y ? (y.previa ? y.durp : y.dur) || 0 : 0);

/** La rayita de avance de una fila, y su reloj */
function Avance({ y }) {
  const t = useAvance();
  const d = largoDe(y);
  return <u style={{ '--pr': d ? Math.min(100, (t / d) * 100) : 0 }} />;
}
function Reloj({ y, suena }) {
  const t = useAvance();
  return <time>{mmss(suena ? t : largoDe(y))}</time>;
}

/** Una batalla para escuchar. `S`: lo de `useSonando()` */
export function FilaBatalla({ ll, titulo, xs, y, S, gano: quien = '' }) {
  const liga = useLiga();
  const esta = String(S.ll) === String(ll) && S.y && String(S.y.k) === String(y.k);
  return (
    <button type="button" className={'ev-gb' + (esta ? ' es' : '') + (esta && S.on ? ' so' : '')} aria-pressed={!!(esta && S.on)}
      onClick={() => tocar(ll, titulo, xs, y.k)}>
      <span className="pl" aria-hidden="true" />
      <span><b>{vsTxt(y, liga)}</b><small>{rondaTxt(y.ronda)}{y.tuya ? <>{rondaTxt(y.ronda) ? ', ' : ''}<mark>la tuya, entera</mark></> : y.previa ? (rondaTxt(y.ronda) ? ', ' : '') + 'un adelanto' : ''}</small>{quien ? <span className="lv-gz">Ganó {quien}</span> : null}</span>
      {esta ? <Reloj y={y} suena /> : <time>{mmss(largoDe(y))}</time>}
      {esta ? <Avance y={y} /> : <u />}
    </button>
  );
}

/** «Bajar el audio» de tus batallas de ese evento. `G`: lo que contestó `/api/grabados?ll=`. Sin `bajar`, nada */
export function BajarAudio({ G, ir }) {
  const mias = ((G && G.batallas) || []).filter((b) => b && b.bajar);
  if (!mias.length) return null;
  return mias.map((b) => {
    const que = 'Bajar el audio' + (mias.length > 1 && rondaTxt(b.r) ? ' de ' + String(rondaTxt(b.r)).toLowerCase() : '');
    if (b.bajar === 'si' && b.baja) return <a key={b.k} className="ev-lk ev-bj" href={b.baja} download>{que}</a>;
    if (b.bajar === 'premium') return <button key={b.k} type="button" className="ev-lk ev-bj" aria-label={que + ', con Premium'} onClick={() => ir('pase/premium')}>{que}<i>Premium</i></button>;
    return null;
  });
}

/** La barra de lo que está sonando: fija abajo, y dentro de la ventana de la llave si está abierta. `alTitulo`: abre ese evento */
export function BarraSonando({ alTitulo }) {
  const S = useSonando();
  const liga = useLiga();
  if (!S.ll || !S.y) return null;
  return (
    <div className={'ev-ra' + (S.on ? ' so' : '')} id="evra" role="region" aria-label="Lo que está sonando">
      <div className="ev-an">
        <button type="button" aria-label="Batalla anterior" disabled={S.i <= 0} onClick={() => mover(-1)}>
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 5h3v14H6zM20 5v14L9 12z" /></svg></button>
        <button type="button" id="evra2" aria-label={S.on ? 'Pausar' : 'Escuchar'} onClick={alternar}><span className="pl" aria-hidden="true" /></button>
        <button type="button" aria-label="Batalla siguiente" disabled={S.i >= S.xs.length - 1} onClick={() => mover(1)}>
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M15 5h3v14h-3zM4 5l11 7L4 19z" /></svg></button>
        <button type="button" id="evrn" onClick={() => alTitulo && alTitulo(S.ll)}>
          <b>{vsTxt(S.y, liga)}</b>
          <small>{S.carga ? 'Cargando' : rondaTxt(S.y.ronda) || 'Batalla'}, {S.i + 1} de {S.xs.length}. {S.titulo}</small>
        </button>
        <button type="button" aria-label="Cerrar el reproductor" onClick={callar}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" /></svg></button>
      </div>
      <Avance y={S.y} />
    </div>
  );
}

const conPlato = (sv) => conEscena(sv, 'linear-gradient(90deg,rgba(3,3,4,.35),rgba(3,3,4,.86) 60%),');
/** El panel de un evento grabado: quién ganó, sus batallas y los botones */
function Panel({ liga, e, abrirLlave, ir }) {
  const G = useGrabados(e.ll, quienId());
  const F = useMemo(() => filasDe(G, e.ll), [G, e.ll]);
  const xs = useMemo(() => enOrden(F), [F]);
  const S = useSonando();
  const ll = (liga.d.llaves || {})[e.ll] || null;
  const titulo = nombreLl(liga, ll, e.nombre);
  const camp = conPuesto(liga, ll, 'Campeón');
  const conTj = camp.filter((x) => x.k && liga.cartaUrl(x.k, 'temporada')).slice(0, 3);
  const hoyK = liga.diaClave(liga.ahora);
  const esta = String(S.ll) === String(e.ll);
  return (
    <>
      <div className="ft-sc">{esta && S.y ? <Escena sv={e.sv} y={S.y} on={S.on} carga={S.carga} desde={S.desde} /> : null}<div className="ft-pr" style={conPlato(e.sv)}>
        {conTj.length ? <span>{conTj.map((x) => <Tarjeta key={x.k} k={x.k} chica />)}</span> : camp.length ? <span>{camp.slice(0, 3).map((x, i) => <Cara key={i} k={x.k} n={x.n} t={104} className="ev-k" />)}</span> : null}
        <div><b className="ev-tg">{titulo}</b><small>{nombreSv(liga, e.sv)}{e.dia ? ', ' + diaCorto(e.dia, hoyK).toLowerCase() : ''}</small>{camp.length ? <small>{gano(camp)}</small> : null}</div>
      </div></div>
      <div className="ev-gx" role="status" aria-busy={G === undefined}>
        {xs.map((y) => <FilaBatalla key={y.k} ll={e.ll} titulo={titulo} xs={xs} y={y} S={S} />)}
        {G === undefined ? <p className="ev-gv">Cargando las batallas</p> : null}
        {G !== undefined && !xs.length ? <p className="ev-gv">Esta grabación ya no se puede escuchar.</p> : null}
      </div>
      <div className="ev-gy">
        {xs.length ? <Boton tono="m" className="ev-bt" onClick={() => tocar(e.ll, titulo, xs)}>{esta && S.on ? 'Pausar' : esta ? 'Seguir' : 'Escuchar todo'}</Boton> : null}
        {ll ? <button type="button" className="ev-lk" onClick={() => abrirLlave(e.ll)}>Ver la llave</button> : null}
        <BajarAudio G={G} ir={ir} />
      </div>
    </>
  );
}

/** La sección. `lista`: lo de `useLista()`. Sin grabaciones, no se dibuja */
export function Grabaciones({ liga, lista, abrirLlave, ir }) {
  const [sel, setSel] = useState('');
  const xs = lista || [];
  if (!xs.length) return null;
  const hoyK = liga.diaClave(liga.ahora);
  const total = xs.reduce((a, x) => a + (Number(x.n) || 0), 0);
  const nombre = (x) => nombreLl(liga, (liga.d.llaves || {})[x.ll], x.nombre, x.sv);
  // el que se abre solo tiene nombre y algo para escuchar: «Evento sin nombre» de entrada no invita a nadie
  const e = xs.find((x) => String(x.ll) === sel) || xs.find((x) => Number(x.n) > 0 && !/^Evento (sin nombre|de )/.test(nombre(x))) || xs[0];
  const dc = !!quienId();
  return (
    <section className="ev-gr" id="evgr" aria-labelledby="evg1">
      <div className="ev-an ev-gg">
        <div>
          <h2 className="ev-tg" id="evg1">Eventos grabados</h2>
          <p>{pl(xs.length, 'evento')} y {pl(total, 'batalla')} para escuchar. Los primeros {PREVIA_S} segundos de cada una son gratis. Con Premium las oyes enteras. {dc ? 'Si rapeaste tú, la tuya la oyes entera.' : 'La tuya la oyes entera, siempre.'}</p>
          <div className="ev-gl" role="group" aria-label="Elige un evento">
            {xs.map((x) => (
              <button type="button" key={x.ll} aria-pressed={String(x.ll) === String(e.ll)} onClick={() => setSel(String(x.ll))}>
                <Escudo sv={x.sv} t={40} className="ev-log" />
                <b>{nombre(x)}</b>
                <small>{x.dia ? diaCorto(x.dia, hoyK) : ''}<br />{pl(Number(x.n) || 0, 'batalla')}</small>
              </button>
            ))}
          </div>
        </div>
        <div className="ev-gp" id="evgp"><Panel key={e.ll} liga={liga} e={e} abrirLlave={abrirLlave} ir={ir} /></div>
      </div>
    </section>
  );
}
