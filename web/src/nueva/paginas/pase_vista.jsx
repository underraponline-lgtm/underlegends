// EL PASE COMO EN LA MAQUETA: la portada con «Lo que viene», la gira en 3D con los dos premios de cada nivel, tu gente y
// las paradas; las Tareas. Mismas clases y mismo orden que la maqueta (`ps-`, `ph-`, `m3-`, `mi-`, `pk-`), bajo `.pz`.
// El estilo sale de `pase_maq.css`. Los números, los premios y las tareas son los de hoy (pase_util.jsx).
//
// ⚠️ LOS PREMIOS DEL PASE SE COBRAN SOLOS AL SUBIR; lo único que se cobra a mano es el Cielo (`/api/avisos/pase-cielo`).
// Por eso «Reclamar» sale sólo cuando hay niveles del Cielo por cobrar.
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { aQuienSigo, limpio, num } from '../../liga.js';
import { multAhora, pasePost, pedirPase } from '../../pase.js';
import { pedirDrops } from '../../drops.jsx';
import { Boton, Cara, Tarjeta } from '../piezas.jsx';
import { usePerfilesLiga } from './eventos_util.jsx';
import { quieto, useAngosta } from './videos_datos.jsx';
import { entrar } from './tienda_util.jsx';
import { conLamina, laminaDe } from './pase_laminas.js';
import { Calco, PARADAS, TOPE, cuenta, enNuevo, estadoDe, falta as faltaT, img, prDe, premioDe } from './pase_util.jsx';

const mil = (n) => num(Math.max(0, Math.round(Number(n) || 0)));
const ju = (l) => (l.length < 2 ? l[0] || '' : l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1]);
const baja = (n) => n.charAt(0).toLowerCase() + n.slice(1);

const PUERTAS = [['tienda', 'Tienda', 'tienda'], ['pase', 'Pase', 'pase'], ['misiones', 'Misiones', 'pase/misiones'], ['drops', 'Drops', 'pase/drops'], ['inventario', 'Inventario', 'inventario']];
/** La fila de puertas, con cuántos premios y cuántos Drops te esperan, y tu saldo */
export function PuertasPase({ liga, aqui, ir, saldo, dc, premios = 0, drops = 0 }) {
  return (
    <div className="ps-nv"><div className="an"><nav className="gr" aria-label="La Tienda y lo tuyo">{PUERTAS.map(([k, t, a]) => {
      const n = k === 'pase' ? premios : k === 'drops' ? drops : 0;
      return <a key={k} href={'#/' + a} aria-current={k === aqui ? 'page' : undefined} onClick={(e) => { e.preventDefault(); ir(a); }}>{t}{k === 'pase' ? <span className="rr"> Rapero</span> : null}{n ? <><i className={n > 9 ? 'dd' : ''}>{n}</i><span className="ocu"> por {k === 'pase' ? 'reclamar' : 'abrir'}</span></> : null}</a>;
    })}</nav><div className="ps-sa">{saldo != null ? <><span className="ps-mo"><img src={img(liga, 'k-pdt')} alt="" width="34" height="34" /><b className="gr">{mil(saldo)}</b><span className="ocu"> Puntos de Tienda</span></span><span>para la Tienda</span></> : dc ? null : <button type="button" className="lk" onClick={entrar}>Entra a tu cuenta</button>}</div></div></div>
  );
}

/** La XP que de verdad suma una tarea ahora: con la semana doble y con tu Premium */
export const xpDe = (M, x) => Math.round((Number(x.xp) || 0) * (M.miembro ? multAhora(M.P, M.ahora).x : dobleDe(M) ? dobleDe(M)[2] : 1));
/** La semana doble que corre ahora, `[ini, fin, por]` o `null`, también para quien no entró */
export const dobleDe = (M) => ((M.cfg && M.cfg.doble) || (M.P && M.P.doble) || []).find((w) => M.ahora >= w[0] && M.ahora < w[1]) || null;
const sueltas = (xs, n) => (xs || []).slice(0, n || 99).map((t) => ({ id: t[0], t: t[1], d: t[2], meta: t[4], xp: t[5], lleva: 0, hecha: false }));
/** Las tareas de quien mira, o las de todos si no entró */
export function tareasDe(M) {
  const { P, cfg, miembro, ahora } = M;
  if (!miembro) return { hoy: sueltas(cfg.diarias, cfg.por_dia || 2), semana: sueltas(cfg.semanales), temporada: sueltas(cfg.temporada), extra: [] };
  return { hoy: (P.hoy && P.hoy.tareas) || [], semana: (P.semana && P.semana.tareas) || [], temporada: P.temporada || [],
    extra: [].concat((P.especiales || []).filter((x) => !x.ini || x.ini <= ahora).map((x) => Object.assign({ que: x.fin > ahora ? 'Especial, quedan ' + faltaT(x.fin - ahora) : 'Especial' }, x)),
      ((P.gracia && P.gracia.tareas) || []).filter((x) => !x.hecha).map((x) => Object.assign({ que: 'De la semana pasada' }, x))),
    nuevas: (P.bienvenida || []) };
}
/** Qué te falta hacer para el siguiente nivel: lo más corto, y de lo gratis primero */
function pasos(M, Q) {
  const T = tareasDe(M);
  const L = [].concat((T.nuevas || []).map((x) => [x, 0.6]), T.hoy.map((x) => [x, 0]), T.semana.map((x) => [x, 0])).filter(([x]) => !x.hecha)
    .map(([x, m]) => { const r = Math.max(1, (x.meta || 1) - (x.lleva || 0)); return { n: enNuevo(x.t), id: x.id, r, de: x.meta || 1, x: xpDe(M, x), k: r - m + (/^Entra \d/.test(x.t) ? 0.5 : 0) + (/^(Pon precio|Compite)/.test(x.t) ? 1.5 : 0) }; })
    .sort((a, b) => a.k - b.k || b.x - a.x);
  const u = L.find((x) => x.x >= Q.falta);
  if (u) return [u];
  const o = []; let q = 0;
  for (const x of L.slice().sort((a, b) => b.x - a.x)) { o.push(x); q += x.x; if (q >= Q.falta) break; }
  return o.slice(0, 3);
}
const frPaso = (L) => ju(L.map((x) => x.n + (x.de > 1 && x.r < x.de ? ' (te ' + (x.r === 1 ? 'falta 1' : 'faltan ' + x.r) + ')' : '')));

/** Cobrar lo del Cielo: `{ ocup, msg, cobrar }` */
function useCobro() {
  const [ocup, setOcup] = useState(false);
  const [msg, setMsg] = useState('');
  const cobrar = async () => {
    if (ocup) return;
    setOcup(true); setMsg('');
    const d = await pasePost('pase-cielo', {});
    setOcup(false);
    if (d && d._ok) { setMsg('Ya es tuyo. Te espera en tus Drops.'); pedirDrops(true); } else setMsg('No se pudo reclamar: prueba de nuevo.');
    pedirPase();
  };
  return { ocup, msg, cobrar };
}

const FOT = ['mercado', 'ia-microfono', 'f-ej', 'ia-callejon', 'ia-plaza'];

function Viene({ liga, M, Q, alNivel, bajar }) {
  const { N } = M;
  const mx = Q.con && Q.niv >= N, n = Q.con ? Q.nivT : 0;
  const conAlgo = Array.from({ length: TOPE }, (_, i) => i + 1).filter((x) => { const y = premioDe(M, x, 'g'); return (y.i[0] || y.i[1]) && (mx || x <= N); });
  const R = conAlgo.filter((x) => x > n).slice(0, 6);
  if (!R.length) return null;
  const a = R[0], x = premioDe(M, a, 'g'), q = prDe(x, M), d = a - n;
  const L = Q.con && !mx ? pasos(M, Q) : [];
  const hoy = tareasDe(M).hoy;
  const um = (M.cfg.umbrales || [300])[0];
  const yo = liga.yo && liga.yo.k;
  const tj = x.i[0] === 'tarjeta';
  return (
    <div className="ph" style={{ '--c': PARADAS[Math.floor((a - 1) / 10)].c }}>
      <h2 className="gr">{mx ? 'Lo que viene en el Cielo' : 'Lo que viene'}</h2>
      <button type="button" className="ph-a" onClick={() => alNivel(a)}>
        <span className="ph-t"><span className="gr ph-n"><small>Nivel</small> {a}</span><b className="gr">{q[0]}</b><span className="ph-d">{q[1]}</span><em>{!Q.con ? 'Tu primer premio' : d === 1 ? 'Es el siguiente' : 'A ' + d + ' niveles'}</em></span>
        {tj ? <span className="ph-c">{yo && liga.cartaUrl(yo, 'temporada') ? <Tarjeta k={yo} chica /> : <><img src={img(liga, 'm-ej')} alt="" /><i>Ejemplo</i></>}</span>
          : <span className="ph-s"><Calco liga={liga} x={x} /></span>}
      </button>
      <ol className="ph-l">{R.slice(1).map((y) => <li key={y}><button type="button" onClick={() => alNivel(y)}><b className="gr">{y}</b><span>{prDe(premioDe(M, y, 'g'), M)[0].replace('Insignia Pase', 'Insignia')}</span></button></li>)}</ol>
      <div className="ph-p"><p>{mx ? <><b>Te faltan {mil(Q.falta)} de XP para el nivel {n + 1}.</b> En el Cielo cada nivel son {mil((Q.cielo && Q.cielo.de) || 1000)}.</>
        : Q.con ? (L.length ? <><b>Para el nivel {n + 1} te basta con:</b> {frPaso(L)}.</> : <b>Te faltan {mil(Q.falta)} de XP para el nivel {n + 1}.</b>)
          : hoy[0] && xpDe(M, hoy[0]) >= um ? <><b>Con tu primera tarea ya llegas al nivel 1.</b> Es entrar hoy.</> : <><b>Con dos tareas llegas al nivel 1.</b> Entrar es una de ellas.</>}</p>
      <button type="button" className="lk" onClick={() => bajar('psta')}>Ver tareas</button></div>
    </div>
  );
}

export function Portada({ liga, M, ir, bajar, alNivel, alCielo }) {
  const Q = cuenta(M);
  const C = useCobro();
  const { N, estado, tiene } = M;
  const n = Q.niv, mx = Q.con && n >= N;
  const fondo = mx ? 'ia-plaza' : FOT[Math.min(4, Math.floor(n / 10))];
  const espera = estado === 'carga';
  const acc = estado === 'sin' ? <Boton onClick={entrar}>Entrar y empezar</Boton>
    : estado === 'vencida' ? <Boton onClick={entrar}>Entrar otra vez</Boton>
      : estado === 'mal' ? <Boton onClick={() => pedirPase()}>Probar de nuevo</Boton>
        : estado === 'afuera' ? <Boton onClick={() => ir('cuenta/verificar')}>Verificarme</Boton>
          : Q.pend ? <Boton cargando={C.ocup} onClick={C.cobrar}>Reclamar {Q.pend === 1 ? 'tu premio' : Q.pend + ' premios'}</Boton>
            : mx ? <Boton tono="v" onClick={alCielo}>Seguir en el Cielo</Boton>
              : estado === 'ok' ? <Boton tono="v" onClick={() => bajar('psta')}>{n ? 'Ver qué hacer hoy' : 'Mi primera tarea'}</Boton> : null;
  const not = C.msg ? <b>{C.msg}</b> : estado === 'sin' ? 'Es gratis. Subes haciendo cosas en la página y compitiendo.' : estado === 'vencida' ? 'Tu sesión se cerró. Entra y aparece tu nivel.'
    : estado === 'mal' ? 'No pudimos leer tu Pase.' : estado === 'espera' ? 'El Pase arranca en un rato. Vuelve pronto.' : estado === 'afuera' ? 'Verifica tu cuenta y arrancas en el nivel 1, con tu tarjeta de Temporada.'
      : espera ? 'Buscando tu Pase' : Q.pend ? 'Te esperan desde que subiste.' : n ? 'No tienes nada pendiente de reclamar.' : 'Con dos Tareas del día ya llegas al nivel 1.';
  const um = (M.cfg.umbrales || [300])[0];
  return (
    <section className="ps-h" aria-labelledby="psh1"><img className="ps-fo" src={img(liga, fondo)} alt="" /><div className="an ps-hg">
      <div className="ps-hi"><h1 className="gr" id="psh1">Pase Rapero</h1><div>
        <div className="ps-nn"><b className="gr">{Q.con ? n : N}</b><div><span className="gr">{Q.con ? 'de ' + N : 'niveles'}</span><p>{Q.con ? (n ? 'Estás en ' + baja(PARADAS[Math.min(mx ? 5 : 4, Math.floor((Math.max(1, mx ? N + 1 : n) - 1) / 10))].n) + (tiene ? ', con Premium' : '') : 'Todavía no arrancas') : 'con premio en cada uno'}</p></div></div>
        <div className="ps-ba" role="img" aria-label={Q.con ? (mx ? 'Pase completo' : Math.round(Q.frac * 100) + ' por ciento del camino al nivel ' + (n + 1)) : 'Sin empezar'}><i style={{ '--x': Q.con ? Math.max(0.02, mx ? 1 : Q.frac).toFixed(3) : 0 }} /></div>
        <p className="ps-fa">{!Q.con ? <>El primero lo consigues con {mil(um)} de XP.</> : mx ? <>Llegaste al final. Vas por el nivel <b>{Q.nivT}</b>, en el Cielo.</> : <>Te faltan <b>{mil(Q.falta)} de XP</b> para el nivel {n + 1}.</>}</p>
        <div className="ps-ac">{acc}<p role="status">{not}</p></div>
      </div></div>
      <Viene liga={liga} M={M} Q={Q} alNivel={alNivel} bajar={bajar} />
    </div></section>
  );
}

// ── la gira en 3D ──
const THREE_U = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
const THREE_S = 'sha512-dLxUelApnYxpLt6K2iomGngnHO83iUvZytA3YjDUCjT0HDOHKXnVYdf3hU4JjM8uEhxf9nD1/ey98U3t2vZ0qQ==';
let tresP = null;
const tres = () => {
  if (window.THREE) return Promise.resolve();
  if (!tresP) tresP = new Promise((si, no) => { const s = document.createElement('script'); s.src = THREE_U; s.integrity = THREE_S; s.crossOrigin = 'anonymous'; s.onload = si; s.onerror = () => { tresP = null; no(new Error('sin 3D')); }; document.head.append(s); });
  return tresP;
};
const POR = 20, VAL = { s: 4, c: 3, b: 2 }, VINC = { s: 'Sigues', c: 'Tu crew', b: 'Ya batallaron' };
/** Quién se ve: hasta 20 por parada. Primero los tuyos, después los de tu nivel, repartidos para que ningún nivel quede solo */
function elige(L, yo, tuyos) {
  const O = [];
  for (let k = 0; k < 6; k += 1) {
    const Z = L.filter((x) => Math.min(5, Math.floor((x[0] - 1) / 10)) === k).map((x) => [x, (tuyos && VAL[x[3]]) || 0, Math.abs(x[0] - yo)]).sort((a, b) => b[1] - a[1] || a[2] - b[2]);
    const q = {}, S = new Set();
    [2, 3, 5].forEach((tope) => Z.forEach(([x]) => { if (S.size < POR && !S.has(x) && (q[x[0]] || 0) < tope) { S.add(x); q[x[0]] = (q[x[0]] || 0) + 1; } }));
    O.push(...[...S].sort((a, b) => ((tuyos && VAL[b[3]]) || 0) - ((tuyos && VAL[a[3]]) || 0)).map((x) => (tuyos ? x : [x[0], x[1], x[2], '', x[4]])));
  }
  return O;
}
/** La gente del Pase: `[nivel, nombre, foto, vínculo, clave]` */
function useGente(liga, M) {
  const PF = usePerfilesLiga();
  return useMemo(() => {
    const n = (M.pub && M.pub.n) || {};
    const yo = liga.yo && liga.yo.k;
    const sg = aQuienSigo();
    const sigo = new Set(Array.isArray(sg) ? sg : sg && typeof sg.forEach === 'function' ? Array.from(sg) : Object.keys(sg || {}));
    const mio = yo && PF && PF.p && PF.p[yo];
    const cr = (mio && mio.crew) || (liga.yo && liga.yo.crew) || '';
    const riv = new Set(((mio && mio.du) || []).map((d) => limpio(String(d[1] || '')).toLowerCase()));
    return Object.keys(n).filter((k) => k !== yo && n[k] && n[k][0] > 0 && liga.existe(k)).map((k) => {
      const nom = liga.nombreDe(k);
      const v = sigo.has(k) ? 's' : cr && PF && PF.p && PF.p[k] && PF.p[k].crew === cr ? 'c' : riv.has(limpio(nom).toLowerCase()) ? 'b' : '';
      return [n[k][0], nom, liga.avUrl(k, 256) || '', v, k];
    });
  }, [liga, M.pub, PF]);
}
const plural = { tarjeta: 'tu tarjeta', insignia: 'una insignia', titulo: 'un título', color: 'el color de tu nombre', fondo: 'un fondo', drop: 'un Drop', caja: 'una caja', brillo: 'el brillo de tu tarjeta', marco: 'un marco', emblema: 'un emblema', reaccion: 'una reacción', carta: 'una tarjeta especial' };

export function Gira({ liga, M, ir, bajar, nw, setNw, seccion }) {
  const Q = cuenta(M);
  const { N, tiene } = M;
  const C = useCobro();
  const caja = useRef(null), W3 = useRef(null), det = useRef(null);
  const [estado3, setEstado3] = useState('');       // '' cargando · 'ok' · 'sin' (sin 3D)
  const [cercaV, setCerca] = useState(false);
  const [lado, setLado] = useState('g');
  const gente = useGente(liga, M);
  // la foto quieta de la parada: se ve de una, y el 3D aparece encima. Con el 3D puesto ya no se cambia (no se baja otra)
  const ancha = !useAngosta(1000), quieta = useRef('');
  if (estado3 === '') quieta.current = 'gira-' + Math.floor((nw - 1) / 10) + (ancha ? 'a' : 'c');
  const tuyos = Q.con && Q.nivT > 0;
  const suya = useMemo(() => elige(gente, Math.max(1, Q.nivT), tuyos), [gente, Q.nivT, tuyos]);
  const fe = Math.floor((nw - 1) / 10), g = PARADAS[fe];
  const yo = liga.yo && liga.yo.k;
  // lo que lee el 3D siempre al día, sin volver a montarlo
  const viva = useRef({});
  viva.current = { M, setNw, setLado, suya };
  const est = useMemo(() => ({ niv: Q.nivT, frac: Q.frac, con: Q.con, prem: tiene, ej: !Q.con || !yo || !liga.cartaUrl(yo, 'temporada'), nom: liga.yo ? limpio(liga.yo.n) : 'Tú', foto: (yo && liga.avUrl(yo, 256)) || img(liga, 'm-ej') }), [Q.nivT, Q.frac, Q.con, tiene, yo, liga]);
  const listoDatos = !!(M.libres.length && M.estado !== 'carga');
  useEffect(() => {
    const el = caja.current;
    if (!el || !listoDatos) return undefined;
    let vivo = true;
    const monta = async () => {
      try {
        await tres();
        const [mod] = await Promise.all([import('./pase_mundo.js'), document.fonts ? document.fonts.ready : null]);
        if (!vivo) return;
        const D = { tarjeta: yo && liga.cartaUrl(yo, 'temporada'), ejemplo: img(liga, 'm-ej'), fondo: img(liga, 'ia-callejon'), nombre: est.nom };
        const w = await mod.abre(el, { quieto: quieto(), listo: () => { if (vivo) setEstado3('ok'); }, amb: img(liga, 'amb-c'), paradas: PARADAS.map((p) => p.n.toUpperCase()),
          premio: (n, f) => premioDe(viva.current.M, n, f).i, foto: (i) => (conLamina(i[0]) ? i.join('|') : ''),
          imagen: (k) => (k === 'm-ej' ? D.ejemplo : laminaDe(k.split('|'), D)),
          cerca: (v) => { if (vivo) setCerca(!!v); }, estado: (n, f) => ({ e: estadoDe(viva.current.M, n, f) }).e, gente: viva.current.suya,
          cambia: (n) => { if (vivo) { viva.current.setNw(n); viva.current.setLado('g'); } }, toca: (n, f) => { if (vivo) viva.current.setLado(f); }, cae: () => { if (vivo) setEstado3('sin'); } });
        if (!w) { setEstado3('sin'); return; }
        if (!vivo) { w.cierra(); return; }
        W3.current = w;
        const ini = viva.current.nw0 || 1;
        w.desde(quieto() ? ini : Math.floor((ini - 1) / 10) * 10 + 1);
        w.estado(viva.current.est);
        w.ir(ini);
      } catch (e) { if (vivo) setEstado3('sin'); }
    };
    const ob = new IntersectionObserver((xs) => { if (xs.some((x) => x.isIntersecting)) { ob.disconnect(); monta(); } }, { rootMargin: '500px' });
    ob.observe(el);
    return () => { vivo = false; ob.disconnect(); if (W3.current) { W3.current.cierra(); W3.current = null; } };
  }, [listoDatos]); // eslint-disable-line react-hooks/exhaustive-deps
  viva.current.est = est; viva.current.nw0 = nw;
  useEffect(() => { if (W3.current) W3.current.estado(est); }, [est, estado3]);
  useEffect(() => { if (W3.current && estado3 === 'ok') W3.current.gente(suya); }, [suya, estado3]);
  const va = (n) => { const z = Math.max(1, Math.min(TOPE, n)); setNw(z); setLado('g'); if (W3.current) W3.current.ir(z); };
  useEffect(() => { if (W3.current && Math.round(W3.current.u) !== nw) W3.current.ir(nw); }, [nw]);
  // en el celular los dos premios no cambian de alto: se queda con el mayor que tuvo
  useLayoutEffect(() => { const d = det.current; if (!d || window.innerWidth > 1000) return; d.style.minHeight = Math.max(parseFloat(d.style.minHeight) || 0, d.offsetHeight) + 'px'; }, [nw]);

  const a = fe * 10 + 1, z = fe * 10 + 10;
  const fin = prDe(premioDe(M, z, 'g'), M)[0], finF = /^(Un|Tres|Tu|Título|Caja|El) /.test(fin) ? baja(fin) : fin;
  const alFinal = 'Al final, ' + (/^título/.test(finF) ? 'el ' : /^(caja|insignia)/i.test(finF) ? 'la ' : '') + baja(finF) + '.';
  const hay = fe === 5 ? 'Un Drop en cada nivel.' : (() => { const s = []; for (let n = a; n <= z; n += 1) ['g', 'p'].forEach((f) => { const t = plural[premioDe(M, n, f).i[0]]; if (t && !s.includes(t)) s.push(t); }); return s.length ? 'Lo de esta parada: ' + ju(s.slice(0, 3)) + '.' : ''; })();
  const n = Q.con ? Q.nivT : 0;
  const mia = tuyos ? gente.filter((x) => x[3]).sort((p, q) => VAL[q[3]] - VAL[p[3]] || q[0] - p[0]) : [];
  const conMia = mia.length > 0;
  const quien = (conMia ? mia : Q.con ? gente.slice().sort((p, q) => p[0] - q[0]).slice(0, 8) : gente.slice().sort((p, q) => q[0] - p[0]).slice(0, 8)).slice(0, 12);
  const um = M.cfg.umbrales || [];
  const xpTuya = Q.con ? (Q.niv < N ? (um[Q.niv] || 0) - Q.falta : (um[N - 1] || 0) + ((Q.cielo && Q.cielo.n) || 0) * 1000 + Math.round(Q.frac * 1000)) : 0;
  const xpNiv = (k) => (k <= N ? um[k - 1] || 0 : (um[N - 1] || 0) + (k - N) * ((Q.cielo && Q.cielo.de) || (M.cfg.cielo && M.cfg.cielo[0]) || 1000));

  const premioDet = (f) => {
    const x = premioDe(M, nw, f), q = prDe(x, M), e = estadoDe(M, nw, f), nada = x.i[0] === 'nada', con = Q.con;
    const conM = x.i[0] || x.i[1];
    const no = nada ? '' : e === 'ya' ? 'Listo para reclamar' : e === 'ok' ? 'Ya es tuyo' : f === 'p' && !tiene ? (con && nw <= Q.nivT ? 'Te espera con Premium' : 'Con Premium') : con ? 'Te faltan ' + mil(xpNiv(nw) - xpTuya) + ' de XP' : 'Se gana en el nivel ' + nw;
    const b = nada ? null : !con ? (f === 'g' ? <Boton chico onClick={() => (M.estado === 'afuera' ? ir('cuenta/verificar') : entrar())}>{M.estado === 'afuera' ? 'Verificarme' : 'Entrar'}</Boton> : null)
      : e === 'ya' ? <Boton chico cargando={C.ocup} onClick={C.cobrar}>Reclamar</Boton>
        : e === 'ok' ? (['insignia', 'titulo', 'marco', 'tarjeta'].includes(x.i[0]) ? <button type="button" className="lk" onClick={() => ir('inventario/temporada/' + ({ insignia: 'coleccion', marco: 'marco' }[x.i[0]] || 'tag'))}>Verlo puesto</button> : null)
          : f === 'p' && !tiene ? <button type="button" className="lk" onClick={() => bajar('pspr')}>Ver Premium</button> : null;
    return (
      <div className={'m3-b ' + f + ' e-' + e + (lado === f ? ' se' : '') + (nada ? ' na' : '')}>
        <button type="button" className="cal" disabled={nada} aria-label={'Ver de cerca: ' + q[0]} onClick={() => { setLado(f); if (W3.current) W3.current.acerca(nw, f); }}><Calco liga={liga} x={x} /></button>
        <div className="m3-h"><p className="m3-r"><span>Nivel {nw}, </span>{f === 'g' ? 'gratis' : 'Premium'}</p><h3 className="gr" style={{ '--l': Math.max(6, ...String(q[0]).split(/\s+/).map((w) => w.length)) }}>{q[0]}</h3><p className="m3-t">{q[1]}{conM && x.pts ? ' Y ' + mil(x.pts) + ' Puntos.' : ''}</p></div>
        <p className="m3-n">{no}</p><div className="m3-x">{b}</div>
      </div>
    );
  };

  return (
    <section className="ps-gi" id="psgi" ref={seccion} aria-labelledby="psg1" style={{ '--c': g.c, '--f': g.f }}>
      <div className={'m3' + (estado3 === 'ok' ? ' ok' : estado3 === 'sin' ? ' sin' : '') + (cercaV ? ' ce' : '')} id="m3" ref={caja} tabIndex={0} role="group" aria-label="La gira en 3D. Arrastra de lado o usa las flechas para recorrer los niveles, con el Cielo al final"
        onKeyDown={(e) => { if (estado3 !== 'sin') return; if (e.key === 'ArrowLeft') va(nw - 1); else if (e.key === 'ArrowRight') va(nw + 1); }}>
        {estado3 === 'sin' ? null : <img className="m3-ps" src={img(liga, quieta.current)} alt="" />}
        <canvas aria-hidden="true" />
        <p className="m3-es" role="status">{estado3 === '' ? 'Montando la gira' : ''}</p>
        <div className="m3-iz"><h2 className="gr" id="psg1">La gira</h2><div>
          <p className="m3-pa gr">{g.n}</p>
          <p className="m3-q"><b>{hay}</b> {n >= z ? 'Ya pasaste sus diez niveles.' : n >= a - 1 && Q.con ? 'Te ' + (z - n === 1 ? 'falta 1 nivel' : 'faltan ' + (z - n) + ' niveles') + ' para completarla. ' + alFinal : fe === 5 ? 'Se abre al pasar el ' + N + '. ' + alFinal : 'Del ' + a + ' al ' + z + '. ' + alFinal}</p>
        </div></div>
        <div className="m3-mv">
          <button type="button" className="m3-f" aria-label="Nivel anterior" disabled={nw <= 1} onClick={() => va(nw - 1)} /><span className="gr">Nivel {nw}</span>
          <button type="button" className="m3-f s" aria-label="Nivel siguiente" disabled={nw >= TOPE} onClick={() => va(nw + 1)} />
          <button type="button" className="m3-yo" disabled={!(Q.con && n && nw !== n)} onClick={() => va(n)}>Ir a mi nivel</button>
        </div>
        <button type="button" className="m3-vo" hidden={!cercaV} onClick={() => { if (W3.current) W3.current.aleja(); }}>Volver a la gira</button>
      </div>
      <div className="m3-de" ref={det}>{premioDet('g')}{premioDet('p')}</div>
      <p className="ocu" role="status">Nivel {nw}. Gratis: {prDe(premioDe(M, nw, 'g'), M)[0]}. Premium: {prDe(premioDe(M, nw, 'p'), M)[0]}.{C.msg ? ' ' + C.msg : ''}</p>
      <div className="ps-fe gr" role="group" aria-label="Las seis paradas de la gira">{PARADAS.map((x, i) => {
        const h = Q.con ? Math.max(0, Math.min(10, n - i * 10)) : 0;
        return <button type="button" key={x.k} aria-pressed={i === fe} style={{ '--c': x.c, '--h': h * 10 + '%' }} onClick={() => va(n > i * 10 && n <= i * 10 + 10 ? n : i * 10 + 1)}>{x.n}<small>{i === 5 ? 'Extra, ' : ''}{i * 10 + 1} al {i * 10 + 10}{h === 10 ? <span className="ps-he"> listo</span> : null}</small></button>;
      })}</div>
      {quien.length ? (
        <div className="an mi">
          <div className="mi-t"><h3 className="gr">{conMia ? 'Tu gente' : Q.con ? 'Empiezan contigo' : 'Van primero'}</h3><p>{conMia ? 'Toca a alguien y vas a su nivel. En cada parada se ven hasta 20 raperos, y los tuyos van primero.' : Q.con ? 'Sigue a alguien desde su perfil y sale primero en la gira.' : 'Entra y verás por dónde va la gente que sigues y tu crew.'}</p></div>
          <ol>{quien.map((x) => <li key={x[4]}><button type="button" onClick={() => va(x[0])}><Cara k={x[4]} t={0} /><span><b>{x[1]}</b>Nivel {x[0]}{conMia ? <small>{VINC[x[3]]}</small> : null}</span></button></li>)}</ol>
        </div>
      ) : null}
    </section>
  );
}

// ── las Tareas ──
const Cuadros = ({ a, b }) => <span className="ps-qs" aria-hidden="true">{Array.from({ length: b }, (_, i) => <i key={i} className={i < a ? 'si' : ''} />)}</span>;
function Tarea({ M, x, i, ya }) {
  const meta = x.meta || 1, a = Math.min(x.lleva || 0, meta), h = !!x.hecha;
  return (
    <li className={(h ? 'he' : '') + (ya ? ' ya' : '')}><span className="gr pk-n" aria-hidden="true">{i + 1}</span>
      <div><b>{enNuevo(x.t)}{h ? <span className="ocu">, hecha</span> : null}</b><p>{x.que ? x.que + '. ' : ''}{enNuevo(x.d)}</p>
        {M.miembro && meta > 1 && !h ? <span className="ps-pg">{meta <= 6 ? <Cuadros a={a} b={meta} /> : <span className="ps-qb" aria-hidden="true"><i style={{ width: Math.min(100, (a / meta) * 100) + '%' }} /></span>}<span>{a} de {meta}</span></span> : null}</div>
      <span className="ps-xp gr">+{mil(xpDe(M, x))}<small>XP</small></span></li>
  );
}
/** «el lunes a las 11 AM», «mañana a las 11 AM» */
const hastaCuando = (liga, ms) => liga.cuando(new Date(ms).toISOString()).replace(/ · /g, ' ').replace(/:00/, '').replace(/ (?:a las )?(\d{1,2}(?::\d\d)? [AP]M)/, (x, h) => (/^1[ :]/.test(h) ? ' a la ' : ' a las ') + h);
const LUNES = 'Cambian el lunes a las 11 AM.';

export function Tareas({ liga, M, ir }) {
  const [abre, setAbre] = useState(false);
  const cel = useAngosta(740);
  const Q = cuenta(M);
  const T = tareasDe(M);
  const { N, miembro, P, ahora } = M;
  const mx = Q.con && Q.niv >= N;
  const PA = Q.con && !mx ? pasos(M, Q).map((x) => x.id) : [];
  const nuevo = (T.nuevas || []).some((x) => !x.hecha) && Q.niv === 0;
  const hoy = [].concat(T.extra, nuevo ? T.nuevas : [], T.hoy);
  if (!hoy.length && !T.semana.length && !T.temporada.length) return null;
  const he = T.semana.filter((x) => x.hecha), pe = T.semana.filter((x) => !x.hecha).sort((x, y) => (PA.includes(y.id) - PA.includes(x.id)) || (y.lleva || 0) / (y.meta || 1) - (x.lleva || 0) / (x.meta || 1));
  const A = pe[0], resto = pe.slice(1), fl = A ? (A.meta || 1) - (A.lleva || 0) : 0;
  const ord = T.temporada.slice().sort((a, b) => (!!a.hecha - !!b.hecha) || (b.lleva || 0) / (b.meta || 1) - (a.lleva || 0) / (a.meta || 1));
  const cab = cel ? 3 : 6, ves = abre ? ord : ord.slice(0, cab);
  const d = dobleDe(M);
  const finT = liga.d.fase && liga.d.fase.termina;
  const primera = T.hoy[0] && xpDe(M, T.hoy[0]) >= (M.cfg.umbrales || [300])[0];
  return (
    <section className="ps-ta pk" id="psta" aria-labelledby="pst1"><div className="an">
      <div className="ps-tt"><h2 className="gr" id="pst1">Tareas para subir</h2><p>Se cumplen solas y suben tu Pase. Para subir en el Ranking están las Misiones. {d ? <b>Hasta {hastaCuando(liga, d[1])} valen {d[2] === 2 ? 'el doble' : 'por ' + String(d[2]).replace('.', ',')}, y los números ya lo traen.</b> : null}</p></div>
      <div className="pk-g">
        {hoy.length ? (
          <div className="pk-1"><div className="pk-h uno"><div className="pk-c"><h3 className="gr">{nuevo ? 'Para empezar' : 'Hoy'}</h3><p>{nuevo ? 'Una sola vez, las primeras fáciles.' : 'Cambian a medianoche, hora del este.'}</p></div><ol>{hoy.map((x, i) => <Tarea key={x.id + i} M={M} x={x} i={i} ya={PA.includes(x.id)} />)}</ol></div>
            {!Q.con || mx ? <div className="pk-m"><h3 className="gr">{mx ? 'Vas por el Cielo' : 'Así empiezas'}</h3><p>{!Q.con ? (primera ? 'Con entrar hoy ya llegas al nivel 1 y ganas tu tarjeta de Temporada.' : 'Con entrar hoy y felicitar a alguien ya llegas al nivel 1 y ganas tu tarjeta de Temporada.') : 'Cada 1.000 de XP es un nivel más, con un premio en cada uno.'}</p>{Q.con ? null : <Boton tono="n" onClick={() => (M.estado === 'afuera' ? ir('cuenta/verificar') : entrar())}>{M.estado === 'afuera' ? 'Verificarme' : 'Entrar'}</Boton>}</div> : null}</div>
        ) : null}
        {T.semana.length ? (
          <div className="pk-h dos"><div className="pk-c"><h3 className="gr">Esta semana</h3><p>{LUNES}</p>{miembro ? <p className="pk-s"><span className="gr">{he.length} de {T.semana.length}</span><Cuadros a={he.length} b={T.semana.length} /></p> : null}</div>
            <div className={'pk-w' + (resto.length ? '' : ' sola')}>
              {A ? (
                <div className="pk-a"><p className="pk-r">{!miembro ? 'La primera' : A.lleva ? 'La que tienes más cerca' : 'Empieza por esta'}</p><h4 className="gr">{enNuevo(A.t)}</h4><p>{enNuevo(A.d)}</p>
                  <div className="pk-z">{miembro && (A.meta || 1) > 1 ? <><Cuadros a={A.lleva || 0} b={A.meta} /><p><b>{A.lleva || 0} de {A.meta}</b> {fl === 1 ? 'Te falta 1' : 'Te faltan ' + fl}</p></> : null}<span className="ps-xp gr">+{mil(xpDe(M, A))}<small>XP</small></span></div></div>
              ) : <div className="pk-a"><p className="pk-r">Semana completa</p><h4 className="gr">Todas cumplidas</h4><p>Hay nuevas el lunes a las 11 AM.</p><div className="pk-z"><span className="ps-xp gr">+{mil(he.reduce((s, x) => s + xpDe(M, x), 0))}<small>XP</small></span></div></div>}
              {resto.length ? <ol>{resto.map((x, i) => <Tarea key={x.id} M={M} x={x} i={i + 1} />)}</ol> : null}
            </div>
            {he.length ? <ul className="pk-y" aria-label="Las que ya cumpliste esta semana">{he.map((x) => <li key={x.id}><i className="ps-ok" aria-hidden="true" /><b>{enNuevo(x.t)}</b><span className="gr">+{mil(xpDe(M, x))}</span></li>)}</ul> : null}</div>
        ) : null}
        {ord.length ? (
          <div className="pk-h tre"><div className="pk-c"><h3 className="gr">Toda la temporada</h3><p>{finT ? 'Hasta el ' + new Date(finT + 'T17:00:00Z').toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).replace(',', '') + '.' : 'En cualquier orden.'}</p>
            {ord.length > cab ? <button type="button" className="lk" aria-expanded={abre} onClick={() => setAbre(!abre)}>{abre ? 'Ver sólo ' + cab : 'Ver las ' + ord.length}</button> : null}</div>
          <ol>{ves.map((x, i) => <Tarea key={x.id} M={M} x={x} i={i} />)}</ol></div>
        ) : null}
      </div>
    </div></section>
  );
}

/** Lo que todos preguntan: en la computadora la respuesta al lado, siempre del mismo alto; en el celular se abren */
export function PreguntasPase({ lista }) {
  const [cual, setCual] = useState(0);
  const [abi, setAbi] = useState(() => new Set([0]));
  const cel = useAngosta(740);
  const R = (q) => <><p>{q[1]}</p>{q[2] ? <Boton chico onClick={q[2]}>{q[3]}</Boton> : null}</>;
  return (
    <section className="ps-pf" aria-labelledby="psf1"><div className="an ps-fg">
      <div><h2 className="gr" id="psf1">Lo que todos preguntan</h2><div className="ps-fq" role="group" aria-label="Preguntas">{lista.map((q, i) => (cel
        ? <Fragment key={q[0]}><button type="button" aria-expanded={abi.has(i)} onClick={() => { const n = new Set(abi); if (n.has(i)) n.delete(i); else n.add(i); setAbi(n); }}>{q[0]}</button>{abi.has(i) ? <div className="ps-fa1">{R(q)}</div> : null}</Fragment>
        : <button type="button" key={q[0]} aria-pressed={i === cual} onClick={() => setCual(i)}>{q[0]}</button>))}</div></div>
      <div className="ps-fr" role="status" style={{ display: cel ? 'none' : 'grid' }}>{lista.map((q, i) => <div key={q[0]} style={{ gridArea: '1/1', visibility: i === cual ? 'visible' : 'hidden' }} aria-hidden={i !== cual}><h3 className="gr">{q[0]}</h3>{R(q)}</div>)}</div>
    </div></section>
  );
}
