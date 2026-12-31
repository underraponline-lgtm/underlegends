// LO QUE FLOTA en la página nueva, sólo para verificados y nunca en las páginas serias. Es el dibujo de la maqueta
// (final_27), con sus mismas clases: los círculos sueltos de lo que tienes ahora (`cir`), el botón que guarda el resto
// (`flo`) y la radio (`radio.jsx`). Se baja aparte (lo pide `cascara.jsx`): arrastra el escenario de los Drops.
// ⚠️ Cada círculo sale sólo si hay con qué: un Drop sin abrir, una encuesta sin votar, un sorteo abierto, una plaza cerca.
// La ruleta del día (`ruleta.jsx`, 28/12/2026) sale a quien no está en un camino. La oferta suelta de la maqueta no existe.
import { bajarPlazas } from './plazas_datos.js';
import { Libre, useVotos } from './votacion.jsx';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usarCss } from '../css.js';
import { abrirPrimero, useDrops } from '../drops.jsx';
import { hora, limpio, num, quienMira, siglaDe, utc } from '../liga.js';
import { useSorteo } from '../panel.jsx';
import { pasePost } from '../pase.js';
import { pedirRef } from '../referidos.js';
import { useAjx } from './ajustes_nueva.js';
import { Camino, Chico, useCamino, useSeAbre } from './camino.jsx';
import css from './flotantes.css?inline';
import { Ruleta, RuletaChica } from './ruleta.jsx';
import { useRacha } from '../racha.js';
import { Cara, Escudo, Foto } from './piezas.jsx';
import { gpsGuardado, km } from './paginas/plazas_util.jsx';
import { useAncha } from './paginas/comunidad_util.jsx';
import Radio from './radio.jsx';

const W = typeof window !== 'undefined' ? window : {};
const DIA = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const LARGO = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const EQUIS = 'M5.600 3.500L12 9.900l6.400-6.400 2.100 2.100L14.100 12l6.400 6.400-2.100 2.100L12 14.100l-6.400 6.400-2.100-2.100L9.900 12 3.500 5.600z';
const Equis = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={EQUIS} /></svg>;
const PIN = <svg viewBox="0 0 72 72" aria-hidden="true"><path d="M4 55l27-12 37 9-26 16z" fill="#ffd84d" /><path d="M19 49l36 9M42 45L27 61" stroke="#111" strokeWidth="2.500" /><path d="M36 3a20 20 0 0 0-20 20c0 14 20 34 20 34s20-20 20-34A20 20 0 0 0 36 3z" fill="#e41373" /><circle cx="36" cy="23" r="12.500" fill="#fff" /><g transform="rotate(38 36 23)" fill="#111"><circle cx="36" cy="17.500" r="5" /><path d="M32.500 23.500h7l-1.400 9.500h-4.200z" /></g></svg>;
const ENC = <svg viewBox="0 0 72 66" aria-hidden="true"><path d="M12 9l52-5 4 40-52 6z" fill="#29b298" /><path d="M5 13h54v36H33L22 61V49H5z" fill="#fff" /><path d="M12 21h8v8h-8zM12 34h8v8h-8z" fill="#111" /><path d="M25 21h27v8H25z" fill="#e41373" /><path d="M25 34h16v8H25z" fill="#111" /><path d="M13.500 25l2 2.300 3.700-5" fill="none" stroke="#fff" strokeWidth="2" /></svg>;
const SOL = 'M36 1l7.600 8.900 11-4.100 2.200 11.500 11.600 2-3.900 11L73 38l-8.500 7.700 3.900 11-11.600 2-2.200 11.500-11-4.100L36 75l-7.600-8.900-11 4.100-2.200-11.500-11.600-2 3.900-11L-1 38l8.500-7.700-3.900-11 11.600-2 2.200-11.500 11 4.100z';
const BOLETO = (tx) => <svg viewBox="0 0 96 76" aria-hidden="true"><path d="M15 12h70v11a7 7 0 0 0 0 14v11H15V37a7 7 0 0 0 0-14z" transform="rotate(-13 50 30)" fill="#e41373" /><g transform="rotate(5 48 46)"><path d="M6 25h84v14a8 8 0 0 0 0 16v14H6V55a8 8 0 0 0 0-16z" fill="#ffd84d" /><path d="M74 28v38" stroke="#111" strokeWidth="2.500" strokeDasharray="4 5" /><text x="41" y="55" textAnchor="middle" fontFamily="Archivo,sans-serif" fontWeight="900" fontSize="24" fill="#111" style={{ fontStretch: '76%' }}>{tx}</text></g></svg>;
const REGALO = <svg className="cr-g" viewBox="0 0 24 24" aria-hidden="true"><path fill="#fff" d="M3 10h8V8H9.500a3 3 0 1 1 2.500-4.600A3 3 0 1 1 14.500 8H13v2h8v3H3zM4 14h7v7H4zm9 0h7v7h-7z" /></svg>;
const hastaTx = (liga, t) => { const f = utc(t), d = liga.diaClave(f), hoy = liga.diaClave(liga.ahora); return (d === hoy ? 'Hoy' : 'El ' + LARGO[new Date(d + 'T12:00:00Z').getUTCDay()]) + ' a las ' + hora(f); };
const minus = (s) => s.charAt(0).toLowerCase() + s.slice(1);
const S1 = (k, v) => { try { return v === undefined ? localStorage.getItem('lg:' + k) : localStorage.setItem('lg:' + k, v); } catch (e) { return null; } };

/** La plaza con fecha más cerca de ti, hoy o en dos días. Sólo si ya diste tu ubicación en Plazas: aquí no se pide */
function usePlaza(liga, fuera) {
  const [d, setD] = useState(null);
  const gps = useMemo(() => gpsGuardado(), []);
  useEffect(() => {
    if (!gps || fuera) return undefined;
    let vivo = true;
    const t = setTimeout(() => bajarPlazas().then((j) => { if (vivo && j) setD(j); }), 3000);
    return () => { vivo = false; clearTimeout(t); };
  }, [gps, fuera]);
  return useMemo(() => {
    if (!d || !gps) return null;
    const hoy = liga.diaClave(liga.ahora), tope = liga.diaClave(new Date(+liga.ahora + 2 * 864e5)), por = {};
    (d.plazas || []).forEach((p) => { if (p && p.ig) por[p.ig] = p; });
    const e = (d.eventos || []).filter((x) => x && por[x.ig] && x.fecha >= hoy && x.fecha <= tope && Number.isFinite(por[x.ig].lat) && km(gps, por[x.ig]) < 60)
      .sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0))[0];
    if (!e) return null;
    const s = new Date(e.fecha + 'T12:00:00Z').getUTCDay();
    return { id: e.ig + e.fecha, et: e.fecha === hoy ? 'hoy' : DIA[s], en: e.fecha === hoy ? 'hoy' : 'el ' + LARGO[s] };
  }, [d, gps, liga]);
}

/** La ventanita del sorteo y de la encuesta (`gw gz-chi` en la maqueta) */
function Ventana({ etiqueta, alCerrar, children }) {
  const d = useRef(null);
  useEffect(() => { try { d.current.showModal(); } catch (e) { d.current.setAttribute('open', ''); } }, []);
  const cerrar = () => { try { d.current.close(); } catch (e) { alCerrar(); } };
  return (
    <dialog className="gw gz-chi" ref={d} aria-label={etiqueta} onClose={alCerrar} onClick={(e) => { if (e.target === d.current) cerrar(); }}>
      <div className="gw-c"><button type="button" className="gw-x" aria-label="Cerrar" onClick={cerrar}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg></button>{children(cerrar)}</div>
    </dialog>
  );
}
function Sorteo({ liga, S, entro, alCerrar }) {
  const [msg, setMsg] = useState('');
  const [va, setVa] = useState(false);
  const s = S.sorteo;
  const entrar = async () => {
    setVa(true); setMsg('');
    const d = await pasePost('sorteo-entrar', {});
    setVa(false);
    if (d && d._ok) entro(d);
    else if (d && d.error === 'quien') setMsg(d.mensaje || 'Este no es para tu cuenta.');
    else setMsg({ premium: 'Es para quien todavía no tiene Premium.', miembro: 'Es para verificados. Verifícate y entra.', cerrado: 'Ya cerró.' }[d && d.error] || 'No se pudo. Prueba de nuevo.');
  };
  return (
    <Ventana etiqueta={s.premio ? 'Sorteo' : 'Sorteo de Premium'} alCerrar={alCerrar}>{(cerrar) => (
      <>
        <h2>{S.mio ? 'Estás adentro' : s.premio && s.tipo !== 'premium' ? 'Sorteo abierto' : 'Sorteo de Premium'}</h2>
        <div className="gs">{liga.d.r2 ? <Foto src={liga.d.r2 + '/web/k-insignia-premium.webp'} lazy={false} /> : null}<dl>
          <div><dt>Se lleva</dt><dd>{(s.premio || 'El Pase Premium') + ', una persona'}</dd></div>
          {s.para ? <div><dt>Pueden entrar</dt><dd>{s.para}</dd></div> : null}
          <div><dt>Se sortea</dt><dd>{hastaTx(liga, new Date(s.cuando).toISOString())}</dd></div>
          {s.personas ? <div><dt>Anotados</dt><dd>{num(s.personas)}</dd></div> : null}
          {S.mio ? <div><dt>Tus boletos</dt><dd>{S.mio}</dd></div> : null}
        </dl></div>
        <p role="status">{msg || (S.mio ? 'Te avisamos en la campana si ganas, y en el Pase queda el nombre de quien ganó.' : 'Es gratis. Cierra ' + minus(hastaTx(liga, new Date(s.cierra).toISOString())) + '.')}</p>
        <div>{S.mio ? <button type="button" className="gw-b" onClick={cerrar}>Listo</button> : <button type="button" className="gw-b" disabled={va} onClick={entrar}>{va ? 'Entrando' : 'Participar'}</button>}</div>
      </>
    )}</Ventana>
  );
}
function Encuesta({ liga, E, alCerrar }) {
  const { mio, est } = useVotos();
  const x2 = E.tipo === 'x2', mi = mio[E.id], va = (est[E.id] || {}).va, mal = (est[E.id] || {}).error;
  const nombre = (op) => (x2 ? limpio((liga.svs[op] || {}).nombre || siglaDe(op)) : limpio((liga.fila(op) || {}).n || op));
  if (E.tipo === 'libre') return <Ventana etiqueta="Encuesta" alCerrar={alCerrar}>{() => <><h2>{E.t}</h2><Libre E={E} mi={mi} e={est[E.id] || {}} /></>}</Ventana>;
  // en El Elegido hay decenas: van los primeros de la lista, y el tuyo si ya votaste
  const ops = E.op.slice(0, 6), yo = quienMira().dc;
  if (mi && !ops.includes(mi)) ops.push(mi);
  return (
    <Ventana etiqueta="Encuesta" alCerrar={alCerrar}>{() => (
      <>
        <h2>{x2 ? '¿Quién da el doble la próxima semana?' : '¿A quién salimos a buscar?'}</h2>
        <div className="ge" role="group" aria-label="Elige una">{ops.map((op) => {
          const f = x2 ? null : liga.fila(op);
          return (
            <button key={op} type="button" className={mi ? 'gz-vo' : undefined} aria-pressed={mi === op} disabled={(!!mi && mi !== op) || !!va || !!(f && yo && f.k === yo.clave)} onClick={() => { if (!mi && W.votar) W.votar(E.id, op); }}>
              <i style={mi === op ? { width: '100%' } : undefined} /><span className="lb-op">{x2 ? <Escudo sv={op} t={36} /> : <Cara k={f ? f.k : ''} n={nombre(op)} t={36} />}{nombre(op)}</span><em>{va === op ? 'Guardando' : mi === op ? 'Tu voto' : ''}</em>
            </button>
          );
        })}</div>
        <p role="status">{mi ? 'Gracias. Es un voto por semana, y el tuyo ya quedó.' : mal ? String(W.errorEnc ? W.errorEnc(est[E.id]) : 'No pude guardar tu voto.').replace(/<[^>]+>/g, '') + ' Puedes probar otra vez.' : (x2 ? 'El más votado da el doble de puntos desde el lunes.' : 'El más votado entra a Se busca como El Elegido.') + ' Nadie ve a quién votaste. Cierra ' + minus(hastaTx(liga, E.hasta)) + '.'}</p>
      </>
    )}</Ventana>
  );
}

/** Traer gente: qué ganan, cuántos llevas y tu enlace (`flo-p` en la maqueta). Todos los números los manda el servidor */
function Invita({ R, ir, cerrar }) {
  const [cp, setCp] = useState(false);
  const v = (R && R.hechos) || 0, metas = ((R && R.track) || []).slice(0, 4), prox = metas.find((m) => m[0] > v);
  const que = (m) => { const [t, x] = (m[1] || [])[0] || []; return t === 'drop' ? (x > 1 ? x + ' Drops' : 'Drop') : t === 'pdt' ? num(x) : t === 'titulo' ? 'Título' : t === 'marco' ? 'Marco' : ''; };
  const url = R && R.k ? 'https://underlegends.pages.dev/i/' + encodeURIComponent(R.k) : '';
  const copiar = async () => {
    if (navigator.share && W.matchMedia('(hover:none)').matches) { navigator.share({ text: 'Vente a rapear a Under Legends, es gratis.', url }).catch(() => {}); return; }
    try { await navigator.clipboard.writeText(url); setCp(true); } catch (e) { ir('comunidad/invitar'); }
  };
  return (
    <>
      <h3>{R && R.bien ? 'Ganan ' + num(R.bien) + ' cada uno' : 'Trae a alguien'}</h3>
      <p>{R && R.bien ? 'Trae a alguien nuevo. Le llegan sus ' + num(R.bien) + ' con dos Tareas; a ti, ' + num(R.pdt) + ' ese día' + (R.jugo ? ' y ' + num(R.jugo) + ' cuando compite.' : '.') : 'Trae a alguien nuevo y ganan los dos.'}</p>
      {metas.length ? <ol className="f-me" aria-label="Lo que te toca por cada persona">{metas.map((m) => <li key={m[0]} className={v >= m[0] ? 'si' : m === prox ? 'hoy' : undefined}><b>{m[0]}</b><span>{que(m)}</span></li>)}</ol> : null}
      {metas.length ? <p className="f-va">{v ? 'Llevas ' + v + (R.max ? ' de ' + R.max : '') + '.' : 'Con el primero ya te toca algo.'}</p> : null}
      {url ? <button type="button" className="f-bt" onClick={copiar}>{cp ? 'Copiado' : 'Copiar mi enlace'}</button> : null}
      <button type="button" className="f-ir" onClick={() => { cerrar(); ir('comunidad/invitar'); }}>Ver quién entró</button>
    </>
  );
}

export const Obj = ({ x, onClick }) => (
  <button type="button" data-c={x.id} aria-label={x.al} onClick={onClick}><span className="cr-d">{x.dib}</span><b>{x.et}</b>{x.n ? <i>{x.n}</i> : null}</button>
);

/** Bajando por la página, `true`: donde no hay margen (celular, tableta y laptop) lo que tienes ahora se guarda en el regalo y vuelve al subir o
 *  arriba de todo. Quietos en su columna cortaban el texto del borde derecho en 29 de 31 páginas y tapaban «Anotarme» (medido a 390×660, 30/12/2026) */
function useBajando(activo) {
  const [g, setG] = useState(false);
  useEffect(() => {
    if (!activo) { setG(false); return undefined; }
    let ancla = W.scrollY, va = false, q = 0;
    const f = () => {
      if (q) return;
      q = requestAnimationFrame(() => {
        q = 0;
        const y = W.scrollY;
        ancla = va ? Math.max(ancla, y) : Math.min(ancla, y);
        const x = y > 60 && (va ? ancla - y < 40 : y - ancla > 24);
        if (x !== va) { va = x; ancla = y; setG(x); }
      });
    };
    W.addEventListener('scroll', f, { passive: true });
    return () => { W.removeEventListener('scroll', f); cancelAnimationFrame(q); };
  }, [activo]);
  return g;
}

/** Lo que flota. En las páginas quietas (`quieta`), sólo la radio: va en todas (Dlx, 30/12/2026: «la radio quisiera que esté en todas las páginas
 *  también»). Es la misma pieza en unas y en otras para que al pasar de una página a otra no se corte */
export default function Flotantes({ liga, dc, ir, ruta, onRedes, conUlaya, quieta }) {
  usarCss('n-flotantes', css);
  const lobby = !!ruta && ruta.nombre === 'lobby', X = useAjx();
  // «Esconder los círculos flotantes» (Ajustes → Accesibilidad): nada flota. La radio también se apaga sola desde «Radio»
  if (X.sinflo) return null;
  return (
    <div className={'nv-fl' + (quieta ? ' f-qui' : lobby ? ' f-lob' : conUlaya ? ' f-ula' : '')}>
      {X.noradio ? null : <Radio liga={liga} ir={ir} conBarra={lobby} chica={quieta} />}
      {quieta ? null : <Circulos liga={liga} dc={dc} ir={ir} ruta={ruta} onRedes={onRedes} lobby={lobby} />}
    </div>
  );
}

function Circulos({ liga, dc, ir, ruta, onRedes, lobby }) {
  const D = useDrops(dc);
  const [So, entro] = useSorteo(dc);
  const V = useVotos();
  const [Cam, lleva] = useCamino(dc);
  const Ra = useRacha(!!dc), diaR = Ra && !Cam && Ra.premios ? Ra.premios.find((p) => p[0] === Ra.hoy) : null;
  const plaza = usePlaza(liga, ruta && ruta.pagina === 'plazas');
  const [vista, setVista] = useState(() => S1('plaza-vista'));
  const [ven, setVen] = useState('');
  const [enc, setEnc] = useState(null);
  const [gr, setGr] = useState(false);
  const [inv, setInv] = useState(null);      // dónde va la ventanita de Invita, o `null`
  const [R, setR] = useState(null);
  const [ce, setCe] = useState(() => W.innerWidth <= 740);
  const justo = !useAncha(1520);     // sin margen a los costados: la columna cae encima de la página
  const t1x = useAncha(741), t2x = useAncha(1181), tableta = t1x && !t2x;     // en tableta van en el regalo desde el principio: sueltos tapaban la flecha de las novedades y «Únete a una crew» (30/12/2026)
  const flo = useRef(null), fijo = useRef(false), t1 = useRef(0);
  useEffect(() => { const f = () => setCe(W.innerWidth <= 740); W.addEventListener('resize', f); return () => W.removeEventListener('resize', f); }, []);
  const r2 = (liga.d && liga.d.r2) || '';
  const drop = r2 ? <Foto src={r2 + '/web/dr-drop.webp'} width="68" height="48" lazy={false} /> : null;

  // lo que tienes ahora
  const H = [];
  if (plaza && vista !== plaza.id && !(ruta && ruta.pagina === 'plazas')) H.push({ id: 'av', et: 'Plaza ' + plaza.et, al: 'Hay una plaza de rap cerca de ti ' + plaza.en, dib: PIN });
  const nd = D ? (D.cerrados || []).filter((c) => !(D.miembro === false && /merito/.test(String(c.origen || '')))).length : 0;
  // en la página de los Drops ya están todos a la vista: el círculo sobraba y tapaba uno
  if (nd && !(ruta && ruta.pagina === 'pase' && ruta.partes && ruta.partes[0] === 'drops')) H.push({ id: 'drop', et: 'Drop', al: nd > 1 ? 'Tienes ' + nd + ' Drops sin abrir' : 'Tu Drop, falta abrirlo', dib: drop, n: nd });
  if (Cam) H.push({ id: 'dia', et: 'Tu camino', al: Cam.t + ', paso ' + Math.min(lleva + 1, Cam.P.length) + ' de ' + Cam.P.length, dib: <Chico C={Cam} />, n: Cam.P.some((x) => x.cobra) ? 1 : 0 });
  // 🎡 girada, se va hasta mañana (31/12/2026, Dlx: «una vez que la ruleta fue girada debería desaparecer, porque ya está reclamada»). Los días
  // seguidos están en Tu cuenta
  else if (diaR && !diaR[2]) H.push({ id: 'dia', et: 'Gira', al: 'La ruleta de hoy', dib: <RuletaChica />, n: 1 });
  const E = liga.pre ? null : ['x2', 'elegido', 'libre'].map((t) => liga.encuesta(t)).find((e) => e && !V.mio[e.id]) || null;
  if (E) H.push({ id: 'enc', et: 'Encuesta', al: 'Encuesta: falta tu voto', dib: ENC, n: 1, E });
  const abierto = !!(So && So.sorteo && Date.now() < So.sorteo.cierra && !So.mio && !So.premium);
  if (abierto) H.push({ id: 'sor', et: 'Sorteo', al: So.sorteo.premio ? 'Sorteo abierto: ' + So.sorteo.premio : 'Sorteo de Premium abierto', dib: <span className="cr-s"><svg viewBox="0 0 72 72" aria-hidden="true"><path d={SOL} transform="translate(1.800 .1) scale(.95)" fill="#ffd84d" /></svg>{r2 ? <Foto src={r2 + '/web/k-insignia-premium.webp'} lazy={false} /> : null}</span> });
  // dónde va cada uno: en la computadora, en columna a la derecha en todas las páginas, también en el Lobby (Dlx, 30/12/2026: «el drop, gira y el
  // tercero, si es que hay un tercero, deberían estar a la derecha»); en el celular, uno solo y, si tienes Drops sin abrir, el Drop arriba
  const MIO = ['dia', 'drop', 'enc', 'sor'];
  const uno = ce ? MIO.filter((k) => k !== 'drop').map((k) => H.find((x) => x.id === k && (x.n || k !== 'dia' || Cam))).find(Boolean) || H.find((x) => x.id === 'dia') : null;
  const der = ce ? [H.find((x) => x.id === 'drop'), uno].filter(Boolean) : H.filter((x) => MIO.includes(x.id));
  const gru = H.filter((x) => !der.includes(x));

  useSeAbre(Cam, lleva, lobby, () => setVen('dia'));
  const guarda = useCallback(() => { clearTimeout(t1.current); fijo.current = false; setGr(false); setInv(null); }, []);
  const usa = (x) => (e) => {
    const el = e.currentTarget;
    if (x.id === 'av') { S1('plaza-vista', plaza.id); setVista(plaza.id); guarda(); ir('plazas'); return; }
    if (x.id === 'drop') { guarda(); abrirPrimero(el); return; }
    guarda();
    if (x.id === 'enc') setEnc(x.E);
    setVen(x.id);
  };
  const verInv = (el) => {
    if (!R) pedirRef().then((j) => { if (j && j.ok) setR(j); });
    const f = el.getBoundingClientRect();
    setInv({ right: Math.round(Math.max(14, W.innerWidth - f.right - 8)), bottom: Math.round(W.innerHeight - f.top + 24) });
  };
  // tocar afuera o Esc lo guarda
  useEffect(() => {
    if (!gr && !inv) return undefined;
    const r = flo.current.getRootNode();
    const f = (e) => { if (!e.target.closest || !e.target.closest('.flo,.flo-p')) guarda(); };
    const k = (e) => { if (e.key !== 'Escape') return; guarda(); const b = flo.current && flo.current.querySelector('.f-g'); if (b) b.focus({ preventScroll: true }); };
    r.addEventListener('pointerdown', f); W.addEventListener('keydown', k);
    return () => { r.removeEventListener('pointerdown', f); W.removeEventListener('keydown', k); };
  }, [gr, inv, guarda]);
  const raton = (f) => (e) => { if (e.pointerType === 'mouse') f(e); };
  const entraR = raton(() => { clearTimeout(t1.current); if (!gr) t1.current = setTimeout(() => setGr(true), 120); });
  const saleR = raton(() => { clearTimeout(t1.current); if (!fijo.current) t1.current = setTimeout(guarda, 340); });
  const guar = useBajando(ce || justo) || tableta, lista = guar ? der.concat(gru) : gru, cuantos = lista.length;
  return (
    <>
      {der.length ? <aside className={'cir' + (!ce ? ' fila' : '') + (guar ? ' guar' : '')} aria-label="Lo que tienes ahora">{der.map((x) => <Obj key={x.id} x={x} onClick={usa(x)} />)}</aside> : null}
      <aside ref={flo} className={'flo' + (gr ? ' f-gr' : '')} aria-label="Tus premios y traer gente" onPointerEnter={entraR} onPointerLeave={saleR}>
        <button type="button" className="f-g" aria-expanded={gr} aria-label={cuantos ? 'Tus premios de hoy, faltan ' + cuantos : 'Tus premios de hoy'}
          onClick={() => { clearTimeout(t1.current); setInv(null); if (gr && fijo.current) { guarda(); return; } fijo.current = true; setGr(true); }}>{REGALO}<Equis /><i className="f-n" hidden={!cuantos}>{cuantos}</i></button>
        <div className="f-gs"><ul>
          {lista.map((x) => <li key={x.id} className="cr-x"><Obj x={x} onClick={usa(x)} /></li>)}
          <li><button type="button" className="f-b" data-f="invita" aria-expanded={!!inv} aria-label="Invita. Trae a alguien y ganan los dos" onClick={(e) => { fijo.current = true; if (inv) setInv(null); else verInv(e.currentTarget); }}><span className="f-o">{BOLETO('+500')}</span><span className="f-l">Invita</span></button></li>
          {onRedes ? <li><button type="button" className="f-b" data-g="n" aria-label="Síguenos y abre un cofre" onClick={() => { guarda(); onRedes(); }}><span className="f-o">{drop}</span><span className="f-l">Síguenos</span></button></li> : null}
        </ul></div>
      </aside>
      {inv ? (
        <section className="flo-p" role="dialog" aria-label="Invita" style={ce ? undefined : inv} onPointerEnter={raton(() => clearTimeout(t1.current))} onPointerLeave={saleR}>
          <Invita R={R} ir={ir} cerrar={guarda} />
          <button type="button" className="f-x" aria-label="Cerrar" onClick={() => setInv(null)}><Equis /></button>
        </section>
      ) : null}
      {ven === 'sor' && So && So.sorteo ? <Sorteo liga={liga} S={So} entro={entro} alCerrar={() => setVen('')} /> : null}
      {ven === 'dia' && Cam ? <Camino liga={liga} dc={dc} C={Cam} ir={ir} onRedes={onRedes} alCerrar={() => setVen('')} /> : null}
      {ven === 'dia' && !Cam && diaR ? <Ruleta liga={liga} R={Ra} alCerrar={() => setVen('')} alDrop={abrirPrimero} /> : null}
      {ven === 'enc' && enc ? <Encuesta liga={liga} E={enc} alCerrar={() => { setVen(''); setEnc(null); }} /> : null}
    </>
  );
}
