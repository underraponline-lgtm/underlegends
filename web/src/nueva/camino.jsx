// 👣 «TU CAMINO»: los primeros pasos de quien recién entra, como una calle que se prende a medida que avanza. Es la ventana
// grande de la maqueta (`gw` + `gc`), con sus seis paradas: entrar, verificarse, rapear un rato y los tres primeros eventos.
// Qué cuenta y qué paga lo decide el servidor (`POST /api/avisos/nuevo`). Dos formas, y se dibuja la que llegue:
//   · `camino`: {clase: 'nuevo'|'vuelve'|'gana', pasos: [{id, premio, ok, cobrado}]} — las seis paradas. Se cobra con
//     `{cobra: <id>}`
//   · `pista` (la de hoy): siete días con sus misiones, que el servidor paga solo. Cada día es una parada
// ⚠️ Los pedidos son de pocos: sólo se pide a quien este navegador cree nuevo o ya la tenía (`quierePista()`).
import { useCallback, useEffect, useRef, useState } from 'react';
import { usarCss } from '../css.js';
import { num } from '../liga.js';
import { pedirNuevo, pistaDe, quierePista, txtPremio, useNuevo } from '../nuevos.jsx';
import { accion } from '../piezas.jsx';
import css from './camino.css?inline';
import flo from './flotantes.css?inline';
import { Cara } from './piezas.jsx';
import { faltan as faltanToques, pedirToques } from './toques.js';
import { cerrarLaDeHoy, unaPorDia, useCuentaLeida } from './una_dia.js';

const W = typeof window !== 'undefined' ? window : {};
const min = (s) => s.charAt(0).toLowerCase() + s.slice(1);

// las seis paradas de la maqueta: lo que se dice de cada una, el botón y a dónde lleva
const PASOS = {
  entrar: ['Entraste'],
  verif: ['Tu primera tarjeta', 'Verificarme', 'cuenta/verificar', 'Sale tu tarjeta de Servidor y '],
  rapea: ['Rapea un rato', 'Rapear ahora', 'comunidad/rival', 'En una sala nadie gana ni pierde. '],
  ev1: ['Tu primer evento', 'Ver los de hoy', 'eventos', 'Entras al Ranking y '],
  ev2: ['Tu segundo evento', 'Ver los de hoy', 'eventos', ''],
  ev3: ['Tu tercer evento', 'Ver los de hoy', 'eventos', ''],
  volver: ['Volviste'],
  vev1: ['Compite en uno', 'Ver los de hoy', 'eventos', ''],
  vev2: ['Compite en otro', 'Ver los de hoy', 'eventos', ''],
  rango: ['Subiste de rango'],
  gracias: ['Contesta a quien te felicitó', 'Ver quiénes fueron', 'comunidad', ''],
  defiende: ['Compite otra vez y defiéndelo', 'Ver los de hoy', 'eventos', ''],
};
const CLASE = {
  nuevo: ['ia-callejon', 'Tus primeros pasos', 'Se hacen a tu ritmo y no se vencen.'],
  vuelve: ['ia-luna', 'Qué bueno verte', 'Tus puntos y tus tarjetas siguen aquí.'],
  gana: ['ia-plaza', 'Subiste de rango', 'Esto se celebra. Y después se defiende.'],
};
// a dónde lleva cada misión de la pista de siete días
const IR = { verif: 'cuenta/verificar', campana: 'ajustes/avisos', perfil: 'ajustes/perfil', sigue3: 'ranking', fel: 'comunidad/publicaciones',
  cm: 'comunidad/publicaciones', historia: 'comunidad/publicaciones', nivel1: 'pase', tareas2: 'misiones', cancha: 'eventos', crew: 'crews', encuesta: '', corto: 'guia', completo: 'guia' };

/** El premio, en grande: [lo que dice, qué dibujo] */
function premio(pr) {
  const [t, x] = pr || [];
  if (t === 'pdt') return [num(x) + ' Puntos', 'k-pdt'];
  if (t === 'drop') return [x > 1 ? x + ' Drops' : 'Un Drop', 'dr-drop'];
  if (t === 'star') return ['Star Dragon', 'dr-drop'];
  if (t === 'caja') return ['La Caja', 'k-caja'];
  if (t === 'cofre') return ['Un cofre', 'k-caja'];
  if (t === 'titulo') return ['Un título', 'tarjeta'];
  return ['Un premio', 'dr-drop'];
}

/** Lo que se dibuja, venga de las seis paradas o de la pista de siete días. `null` si no hay camino */
export function caminoDe(D, dc) {
  const c = D && D.camino;
  if (c && Array.isArray(c.pasos) && c.pasos.length && !c.fin) {
    const [f, t, d] = CLASE[c.clase] || CLASE.nuevo;
    const P = c.pasos.map((x) => {
      const [n, bot, ir, antes] = PASOS[x.id] || [x.t || '', 'Ver', '', ''];
      const caja = (x.premio || [])[0] === 'caja' && D.cajaPremio;
      const lleva = x.premio ? 'te llevas ' + min(txtPremio(x.premio)).replace(' Puntos de Tienda', ' Puntos').replace('1 Dragón Drop', 'un Drop') : '';
      return { id: x.id, n, bot, ir, premio: premio(x.premio), carta: x.id === 'verif', ok: !!x.cobrado, cobra: !!x.ok && !x.cobrado,
        tx: caja ? 'La Caja del Nuevo trae ' + num(D.cajaPremio.puntos) + ' Puntos, ' + D.cajaPremio.star + ' Star Dragons y un título.'
          : (antes || '') + (/\. $/.test(antes || '') || !antes ? lleva.charAt(0).toUpperCase() + lleva.slice(1) : lleva) + '.' };
    });
    return { f, t: c.titulo || t, d, P };
  }
  const p = pistaDe(D, dc);
  if (!p) return null;
  const quedan = Math.max(0, p.de - p.dia);
  return {
    f: CLASE.nuevo[0], t: CLASE.nuevo[1], d: quedan ? 'Cada día se abre el que sigue. Te ' + (quedan === 1 ? 'queda 1 día.' : 'quedan ' + quedan + ' días.') : 'Hoy es el último día para completarlos.',
    P: p.dias.map((x) => {
      const m = x.mis.find((y) => !y.ok);
      return { id: 'd' + x.n, n: x.t, premio: premio(x.premio), ok: x.hecho, bot: !m ? '' : m.id === 'entrar' ? 'Entrar' : 'Hacerlo ahora', ir: m ? IR[m.id] : '', red: m && m.id === 'redes', toques: m && m.id === 'corto', cerrado: !x.abierto,
        tx: !x.abierto ? 'Se abre ' + (x.n - p.dia === 1 ? 'mañana.' : 'en ' + (x.n - p.dia) + ' días.') : m ? 'Te falta: ' + min(m.t) + '.' : '' };
    }),
  };
}
/** En qué parada va: la primera sin hacer */
const donde = (C) => { const i = C.P.findIndex((x) => !x.ok); return i < 0 ? C.P.length : i; };

// dónde va cada parada, en % (de la maqueta; la de siete se suma con el mismo vaivén)
const SITIO = {
  ce: { 3: [[22, 85], [78, 50], [24, 13]], 5: [[20, 91], [80, 71], [20, 50], [80, 30], [24, 9]], 6: [[20, 92], [80, 76], [20, 60], [80, 43], [20, 26], [72, 9]],
    7: [[20, 94], [80, 80], [20, 66], [80, 52], [20, 38], [80, 24], [30, 8]] },
  pc: { 3: [[14, 60], [49, 36], [85, 48]], 5: [[9, 62], [29, 36], [49, 62], [69, 36], [90, 48]], 6: [[8, 62], [24, 36], [41, 62], [58, 36], [75, 62], [91, 36]],
    7: [[7, 62], [21, 36], [35, 62], [49, 36], [63, 62], [77, 36], [92, 52]] },
};
const curva = (S, ce) => S.map((p, i) => {
  if (!i) return 'M' + p[0] * 10 + ' ' + p[1] * 10;
  const a = S[i - 1];
  return ce ? 'C' + [a[0] * 10, (a[1] + p[1]) * 5, p[0] * 10, (a[1] + p[1]) * 5, p[0] * 10, p[1] * 10].join(' ')
    : 'C' + [(a[0] + p[0]) * 5, a[1] * 10, (a[0] + p[0]) * 5, p[1] * 10, p[0] * 10, p[1] * 10].join(' ');
}).join('');

/** El camino en chico, para el círculo que flota: los pasos, con el de ahora en amarillo */
export function Chico({ C }) {
  const n = C.P.length, v = donde(C);
  const x = (i) => (n > 5 ? [13, 31, 49, 60, 42, 24, 48][i] : n === 5 ? [13, 32, 51, 32, 55][i] : [14, 46, 30][i]);
  const y = (i) => (n > 5 ? [66, 57, 63, 47, 38, 26, 13][i + (n === 6 && i === 5 ? 1 : 0)] : n === 5 ? [66, 54, 42, 28, 13][i] : [62, 42, 17][i]);
  const X = (i) => (n === 6 && i === 5 ? 48 : x(i));
  return (
    <svg viewBox="0 0 72 78" aria-hidden="true">
      <path d={'M' + C.P.map((_, i) => X(i) + ' ' + y(i)).join('L')} fill="none" stroke="#6a6a75" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      {C.P.map((p, i) => <circle key={p.id} cx={X(i)} cy={y(i)} r={i === n - 1 ? 11 : n > 5 ? 7 : 8} fill={i < v ? '#29b298' : i === v ? '#ffd84d' : i === n - 1 ? '#e41373' : '#3c3c47'} stroke="#0a0a0c" strokeWidth="2.5" />)}
      <path d={'M' + (X(n - 1) - 3.5) + ' ' + (y(n - 1) - 5) + 'l9 5-9 5z'} fill="#fff" />
    </svg>
  );
}
const Tarjetita = () => (
  <svg viewBox="0 0 60 80" width="54" height="66" aria-hidden="true"><path d="M3 14L30 4l27 10v50L30 77 3 64z" fill="#e41373" stroke="#fff" strokeWidth="4" strokeLinejoin="round" /><text x="30" y="55" textAnchor="middle" fontFamily="Archivo,sans-serif" fontWeight="900" fontSize="44" fill="#fff" style={{ fontStretch: '62%' }}>?</text></svg>
);

/** La ventana */
export function Camino({ liga, dc, C, ir, onRedes, alCerrar }) {
  usarCss('n-camino', css);
  const d = useRef(null);
  const [ce, setCe] = useState(() => W.innerWidth <= 740);
  const [va, setVa] = useState(false), [msg, setMsg] = useState('');
  useEffect(() => { try { d.current.showModal(); } catch (e) { d.current.setAttribute('open', ''); } const b = d.current.querySelector('.gw-b'); if (b) b.focus({ preventScroll: true }); }, []);
  useEffect(() => { const f = () => setCe(W.innerWidth <= 740); W.addEventListener('resize', f); return () => W.removeEventListener('resize', f); }, []);
  const cerrar = useCallback(() => { try { d.current.close(); } catch (e) { alCerrar(); } }, [alCerrar]);
  const r2 = (liga.d && liga.d.r2) || '', img = (n) => (r2 ? r2 + '/web/' + n + '.webp' : '');
  const n = C.P.length, v = donde(C), i = Math.min(v, n - 1), s = C.P[i];
  const S = (SITIO[ce ? 'ce' : 'pc'][n]) || C.P.map((_, k) => [8 + (84 * k) / Math.max(1, n - 1), k % 2 ? 36 : 62]);
  const D = curva(S, ce), hecho = v ? curva(S.slice(0, i + 1), ce) : '';
  const carta = dc && dc.clave ? liga.cartaUrl(dc.clave, 'servidor', true) : '';
  const cobrar = async () => {
    setVa(true); setMsg('');
    const j = W.conCuenta ? await W.conCuenta('/api/avisos/nuevo', { cuenta: true, cobra: s.id }).catch(() => null) : null;
    setVa(false);
    if (!j || !j.ok) setMsg('No se pudo cobrar. Prueba de nuevo.');
    else { W.dispatchEvent(new Event('lg:cofre')); pedirNuevo(dc, true); }
  };
  const ve = () => {
    cerrar();
    if (s.red && onRedes) onRedes();
    else if (!dc) accion.entrar();
    else if (s.toques) { pedirToques(); ir(''); }
    else ir(s.ir || '');
  };
  const dib = (p) => (p.carta && carta ? <img alt="" src={carta} /> : p.carta || p.premio[1] === 'tarjeta' ? <Tarjetita /> : <img alt="" src={img(p.premio[1])} />);
  return (
    <dialog className="gw cnv" ref={d} aria-label={C.t} onClose={alCerrar} onClick={(e) => { if (e.target === d.current) cerrar(); }}>
      {r2 ? <img className="gw-f" alt="" src={img(C.f)} /> : null}
      <div className="gw-c">
        <div className="gw-h"><span /><button type="button" className="gw-x" aria-label="Cerrar" onClick={cerrar}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg></button></div>
        <div className="gc">
          <div className="gw-t"><h2>{C.t}</h2><p>{C.d}</p></div>
          <div className="gc-m">
            <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
              <path className="a" d={D} /><path className="b" d={D} /><path className="c" d={D} />
              {hecho ? <><path className="d" d={hecho} /><path className="e" d={hecho} /></> : null}
            </svg>
            {C.P.map((p, k) => (
              <div key={p.id} className={'gc-e' + (k < v ? ' gz-si' : k === v ? ' gz-hoy' : '') + (k === n - 1 ? ' gz-fi' : '') + (ce && S[k][0] > 50 ? ' gz-iz' : '')} style={{ '--x': S[k][0] + '%', '--y': S[k][1] + '%' }} aria-current={k === v ? 'step' : undefined}>
                <span className="gc-o">{dib(p)}</span><b>{p.premio[0]}</b><small>{p.n}</small>
              </div>
            ))}
            <span className="gc-y" style={{ '--x': S[i][0] + '%', '--y': S[i][1] + '%' }}><Cara k={(dc && dc.clave) || ''} n={dc ? dc.rapero || dc.n : ''} t={null} lazy={false} /></span>
          </div>
        </div>
        <div><div className="gc-p">
          <div role="status"><b>{v >= n ? 'Lo hiciste todo' : s.n}</b><span>{msg || (v >= n ? 'Ya eres de aquí. Nos vemos en el siguiente evento.' : s.cobra ? 'Ya lo hiciste. Cóbralo.' : s.tx)}</span></div>
          {v >= n || s.cerrado ? <button type="button" className="gw-b" onClick={() => { cerrar(); ir('eventos'); }}>Ver los de hoy</button>
            : s.cobra ? <button type="button" className="gw-b" disabled={va} onClick={cobrar}>{va ? 'Cobrando' : 'Cobrar ' + s.premio[0].replace(/ Puntos$/, '')}</button>
              : <button type="button" className="gw-b" onClick={ve}>{s.bot || 'Ver'}</button>}
        </div></div>
      </div>
    </dialog>
  );
}

/** Se abre sola en el Lobby la primera vez, y cada vez que avanzó una parada (una ventana por día: `unaPorDia()`) */
export function useSeAbre(C, v, lobby, abrir) {
  const hay = !!C, sabe = useCuentaLeida();
  useEffect(() => {
    if (!hay || !lobby || !sabe) return undefined;
    // 🧭 primero los tres toques (`toques.jsx`), que terminan en «Ver mi camino»: las dos cosas seguidas serían ruido
    const pide = () => abrir();
    W.addEventListener('lg:camino', pide);
    const quita = () => W.removeEventListener('lg:camino', pide);
    if (faltanToques()) return quita;
    let vio = '';
    try { vio = localStorage.getItem('lg:camino-v') || ''; } catch (e) { return quita; }
    if (vio === String(v) || !unaPorDia('camino')) return quita;
    const t = setTimeout(() => { try { localStorage.setItem('lg:camino-v', String(v)); } catch (e) { /* sin almacenamiento */ } cerrarLaDeHoy(); abrir(); }, 1400);
    return () => { clearTimeout(t); quita(); };
  }, [hay, v, lobby, sabe]); // eslint-disable-line react-hooks/exhaustive-deps
}
/** Lo de quien mira: `[camino, cuántas lleva]`, o `[null, 0]` */
export function useCamino(dc) {
  const D = useNuevo(dc, !!dc && quierePista(dc));
  const C = dc ? caminoDe(D, dc) : null;
  return [C, C ? donde(C) : 0];
}

/** Con cuenta pero sin verificar no flota nada más: sólo su camino, para que sepa qué sigue. Lo monta `cascara.jsx` */
export default function CaminoSolo({ liga, dc, ir, ruta, onRedes }) {
  usarCss('n-flotantes', flo);
  const [C, v] = useCamino(dc);
  const [ab, setAb] = useState(false);
  useSeAbre(C, v, !!ruta && ruta.nombre === 'lobby', () => setAb(true));
  if (!C) return null;
  return (
    <div className="nv-fl">
      <aside className="cir cnv-solo" aria-label="Lo que tienes ahora">
        <button type="button" data-c="dia" aria-label={C.t + ', paso ' + Math.min(v + 1, C.P.length) + ' de ' + C.P.length} onClick={() => setAb(true)}><span className="cr-d"><Chico C={C} /></span><b>Tu camino</b></button>
      </aside>
      {ab ? <Camino liga={liga} dc={dc} C={C} ir={ir} onRedes={onRedes} alCerrar={() => setAb(false)} /> : null}
    </div>
  );
}
