// 🛒 LA TIENDA, EN LA PÁGINA NUEVA. Arriba tus Puntos, las sorpresas de hoy y el drop del día; después el catálogo con la
// pieza puesta en ti, cómo lo lleva la gente, las colecciones, lo que se va con su fecha, lo de Premium, lo demás que se
// paga con Puntos, la ropa de verdad y las preguntas.
//
// Los datos y la plata son los de hoy: `/api/avisos/tienda` (el catálogo y lo tuyo), `/api/avisos/tienda-arte` (los moldes
// de cada pieza), `/api/avisos/tienda-accion` (comprar, poner, regalar, deshacer, la meta) y `/api/avisos/pases` (lo que
// lleva puesto cada quien). Lo que cambia es el dibujo.
//
// ⚠️ NO SE IMPORTA `../../tienda2.jsx` NI `tienda3.jsx`: al importarse inyectan el CSS de la página de hoy. De ahí se
// copió lo mínimo (tienda_util.jsx y tienda_hojas.jsx dicen qué). Los dibujos de las piezas sí son los de hoy
// (`../../tienda_vista.js`), y el drop se abre con la animación de hoy (`../../drops.jsx`).
// ⚠️ Comprar siempre pide confirmar y dice cuántos Puntos quedan; lo que ya es tuyo no se vende; Premium va sin precio.
// 🎨 Los temas de la página, salir en las historias y el aviso de la gorra: `../extras.js` (bot/extras.js).
// 🧥 TU COMBINACIÓN: lo que te «dejas puesto» (una pieza por lugar). Arriba dice cuántas llevas, y al tocarlo se abre la
// ventana que las compra juntas (`comprar-puesto`, como hoy).
// 🎨 El CSS sale de la maqueta, regla por regla (tienda_maq.css, lo escribe un programa); lo nuestro, en tienda.css.
// 🧩 LOS PREMIOS POR SEGUIR LAS REDES los dibuja `../redes_premio.jsx`: su lugar es `LugarRedes`, aquí abajo.
import { useEffect, useMemo, useRef, useState } from 'react';
import { usarCss } from '../../css.js';
import maq from './tienda_maq.css?inline';
import css from './tienda.css?inline';
import { quienMira } from '../../liga.js';
import { PorPartes } from '../partes.jsx';
import { ranuraDe } from '../../puesto.js';
import { refrescarPases, usePases } from '../../pase.js';
import { abrirConEscenario, pedirDrops } from '../../drops.jsx';
import { sonar } from '../../sonidos.js';
import { Cara, Vacio } from '../piezas.jsx';
import { abrirPremium } from '../premium.jsx';
import { RedesPremio, useRedesPremio } from '../redes_premio.jsx';
import { Saldo } from '../mueve.js';
import { Catalogo, LC, LU, Llevan, Yo, cor, listaDe, mia1, pre, subDe } from './tienda_piezas.jsx';
import { Colecciones, ConPremium, Preguntas, Ropa, SalHistorias, SeVan, Tambien } from './tienda_secciones.jsx';
import { HojaAka, HojaCombo, HojaDeshacer, HojaPrecio, HojaPromo, HojaRegalar } from './tienda_hojas.jsx';
import { W, accionTienda, compraDe, entrar, errorTienda, esGratis, hastaDia, medianocheEste, precioCol, pts, reloj, seCombina, seVende, sorpresas, useArte, useFotosVivas, useSegundo, useTienda, faltaTienda, useVista } from './tienda_util.jsx';
import { Bt, Lk, VFoto, Vis, armarReal, useMovil, useTiendaViva } from './tienda_vis.jsx';
import { tagPropio } from './cuenta_util.jsx';
import { quieto } from '../../anima.js';

const PUERTAS = [['Tienda', 'tienda'], ['Pase', 'pase'], ['Misiones', 'pase/misiones'], ['Drops', 'pase/drops'], ['Inventario', 'inventario']];
const PAPEL = ['mural', 'ia-lluvia', 'mercado'];

/** 🧩 El lugar de los premios por seguir las redes: la ventana y sus datos son de `../redes_premio.jsx`. Apagado, no se dibuja */
function LugarRedes({ ir }) {
  const d = useRedesPremio();
  const [abierta, setAbierta] = useState(false);
  if (!d || !d.on) return null;
  return (
    <div><span className="td-red gr" aria-hidden="true">Redes</span><p><b className="gr">Sigue las redes</b>Hay premios por seguirlas.</p>
      <Bt t="k2" onClick={() => setAbierta(true)}>Ver los premios</Bt>
      <RedesPremio abierta={abierta} alCerrar={() => setAbierta(false)} ir={ir} /></div>
  );
}

const Reloj = () => { const t = useSegundo(); return <b className="gr" id="tdre" aria-hidden="true">{reloj(medianocheEste(t) - t)}</b>; };

/** Las sorpresas de hoy: ocho fundas de disco. Lo que sale ya es tuyo (una pieza, Puntos o un Drop) o es una oferta con descuento, que se compra en el probador */
function Fundas({ T, G, abriendo, destapar }) {
  const { S, X, liga, sel } = T, P = S.cat.piezas;
  // el dragón del mural va de cuatro en cuatro. Con cinco, seis o siete, la última ocupa lo que sobra de su fila: sin esto quedaba un hueco y el
  // dragón cortado (con tu cuenta son cinco, y la maqueta dibuja ocho)
  const an = G.n > 4 && G.n < 8 ? 9 - G.n : 1;
  return (
    <>
      <div className="td-tt"><div><h2 className="gr">{G.n === 1 ? 'La sorpresa de hoy' : 'Las ' + G.n + ' sorpresas de hoy'}</h2><p>Destápalas gratis. Casi todas traen descuento.</p></div><div className="td-re"><Reloj /><span>para que cambien</span></div></div>
      <div className="td-fu" id="tdfu" role="group" aria-label="Las fundas de hoy">{Array.from({ length: G.n }, (_, k) => {
        const of = G.ab[k], p = of && of.p ? P[of.p] : null, w = an > 1 && k === G.n - 1, wc = w ? ' ancha' : '', ws = w ? { gridColumn: 'span ' + an } : undefined;
        if (!of) return <button type="button" key={k} className={'fu' + wc + (abriendo === k ? ' sale' : '')} style={ws} disabled={abriendo != null} onClick={() => destapar(k)} aria-label={'Destapar la funda ' + (k + 1)}><span className="di" aria-hidden="true" /><span className="ta" style={w ? { backgroundSize: 400 / an + '% 200%', backgroundPosition: '100% 100%' } : { backgroundPosition: ((k % 4) * 100) / 3 + '% ' + (k > 3 ? 100 : 0) + '%' }} /></button>;
        if (!p) {
          const drop = of.k === 'drop';
          return <button type="button" key={k} className={'fu ab nace' + wc} style={ws} disabled={!drop} onClick={() => T.ir('pase/drops')} aria-label={'Funda ' + (k + 1) + ': ' + (drop ? 'un Drop, ábrelo' : pts(of.n) + ' puntos, ya son tuyos')}><span className="fv"><span className="fx"><img src={liga.d.r2 + '/web/' + (drop ? 'k-drop' : 'k-pdt') + '.webp'} alt="" /><b className="gr">{drop ? 'Un Drop' : '+' + pts(of.n)}</b></span></span><span className="ft"><b>{drop ? 'Ábrelo' : 'Ya son tuyos'}</b></span></button>;
        }
        const tuya = T.tengo.has(of.p) || of.k === 'gratis';
        return <button type="button" key={k} className={'fu ab nace' + wc} style={ws} aria-pressed={sel === of.p} onClick={() => T.elige(of.p)} aria-label={p.n + (tuya ? ', es tuya' : ', ' + of.desc + ' por ciento menos, ' + pts(of.precio) + ' puntos')}><span className="fv"><Vis X={X} S={S} id={of.p} /></span>{tuya ? null : <b className="gr fd">-{of.desc}%</b>}<span className="ft"><b>{cor(p.n)}</b><i className="gr">{tuya ? 'Tuya' : pts(of.precio)}</i></span></button>;
      })}</div>
    </>
  );
}

const leeMeta = () => { try { return JSON.parse(localStorage.getItem('lg:tienda-meta') || 'null'); } catch (e) { return null; } };

/** Lo que le falta para salir entera: se pide mientras se va la otra página (App.jsx) */
export const antes = () => faltaTienda(quienMira().dc);

export default function Tienda({ liga, ruta, ir }) {
  usarCss('n-tienda-maq', maq);
  usarCss('n-tienda', css);
  const dc = quienMira().dc;
  const yoK = (liga.yo && liga.yo.k) || (dc && dc.clave) || '';
  const muestra = (liga.d.tabla || [])[0];
  // sin cuenta, todo se ve en la tarjeta del primero de la temporada
  const k = yoK || (!dc && muestra ? muestra.k : '');
  const [S0, pedir, reintentar] = useTienda(dc), S = useVista(S0, dc);
  const A0 = useArte(S && S.ok ? S.arte_v : '', !!(S && S.anon)), A = A0 && !A0.mal ? A0 : null;
  const pub = usePases();
  const raiz = useRef(null), movil = useMovil();
  useFotosVivas(raiz);
  useTiendaViva(raiz, movil);
  const [sel0, setSel] = useState('');
  const aHist = !!(ruta && ruta.partes && ruta.partes[0] === 'historias'), [vhi, setVhi] = useState(aHist);
  const [hoja, setHoja] = useState(null);   // { tipo: 'combo' | 'regalar' | 'deshacer' | 'precio' | 'promo' | 'aka', … }
  const [va, setVa] = useState('');
  const [mal, setMal] = useState(null);     // [de qué, qué pasó]
  const [dicho, setDicho] = useState('');
  const [conf, setConf0] = useState('');
  const [rec, setRec] = useState('');
  const [loc, setLoc] = useState({});        // las sorpresas recién destapadas: { día: { i: oferta } }
  const [abriendo, setAbriendo] = useState(null);
  const [conTag, setConTag] = useState(false);
  const [combo, setCombo] = useState({});    // tu combinación: { ranura: pieza }
  const [mg, setMg0] = useState(leeMeta);    // una colección o lo de alguien, de meta (de este dispositivo)
  const [cat0, setCat0] = useState({ lug: 'carta', pri: 'temporada', ord: 'u', pag: 0 });
  const [baja, setBaja] = useState(false);
  const [gde, setGde] = useState(false);
  const [gsel, setGsel] = useState('');
  const [preg, setPreg] = useState(0);
  const [brilla, setBrilla] = useState(false);
  const [, setPuestas] = useState(0);       // con todas las secciones ya puestas se dibuja una vez más: ahí se miden y se congelan las suyas
  useEffect(() => { document.title = 'Tienda · Under Legends'; }, []);
  useEffect(() => { let vivo = true; if (dc) tagPropio().then((j) => { if (vivo && j && j.on) setConTag(true); }); return () => { vivo = false; }; }, [dc && dc.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!dicho) return undefined; const t = setTimeout(() => setDicho(''), 2600); return () => clearTimeout(t); }, [dicho]);

  const lista = S && S.ok && S.cat && S.yo && (S.abierta || S.ensayo);
  const X = useMemo(() => (lista && A ? armarReal(liga, dc, k, A.p, S.cat.piezas) : null), [lista, A, liga, k]); // eslint-disable-line react-hooks/exhaustive-deps
  const llevan = useMemo(() => {
    const m = {};
    Object.keys((pub && pub.tp) || {}).forEach((kk) => { [...new Set(Object.values(pub.tp[kk] || {}))].forEach((id) => { (m[id] = m[id] || []).push(kk); }); });
    return m;
  }, [pub]);
  const tengo = useMemo(() => {
    const s = new Set(((lista && S.yo.inv) || []).map((x) => x.p)), P = lista ? S.cat.piezas : {};
    Object.keys(P).forEach((id) => { if (P[id].g && s.has(P[id].g) && (P[id].t || []).includes('inc')) s.add(id); });
    return s;
  }, [S]); // eslint-disable-line react-hooks/exhaustive-deps
  // el panel de abajo se va solo al volver al probador de arriba o al catálogo
  useEffect(() => {
    const h = raiz.current;
    if (!baja || !h || !W.IntersectionObserver) return undefined;
    const o = new IntersectionObserver((l) => { if (l.some((e) => e.isIntersecting)) setBaja(false); }, { rootMargin: '-45% 0px -45% 0px' });
    h.querySelectorAll('#arriba,#tdca').forEach((x) => o.observe(x));
    return () => o.disconnect();
  }, [baja]);
  // `#/tienda/<pieza>`: el catálogo abierto en ella, puesta en ti
  const pide = (ruta && ruta.partes && ruta.partes[0]) || '', G = lista ? sorpresas(S, loc) : null;
  const listo = !!(lista && X);
  useEffect(() => {
    if (!listo || !S.cat.piezas[pide]) return undefined;
    const p = S.cat.piezas[pide], lug = LC[p.c], pri = subDe(p), l = listaDe({ S, llevan, tengo }, lug, pri, 'u');
    setCat0({ lug, pri, ord: 'u', pag: Math.floor(Math.max(0, l.indexOf(p.g || pide)) / (movil ? 6 : 12)) }); setSel(pide);
    const t = setTimeout(() => { const e = raiz.current && raiz.current.querySelector('#tdca'); if (e) e.scrollIntoView({ block: 'start' }); }, 80);
    return () => clearTimeout(t);
  }, [listo, pide]); // eslint-disable-line react-hooks/exhaustive-deps
  // `tienda/historias` (de la ventana del inicio): baja hasta «Sal en las historias»
  useEffect(() => { if (!listo || !aHist) return undefined; const t = setTimeout(() => bajar('tdhi'), 250); return () => clearTimeout(t); }, [listo, aHist]); // eslint-disable-line react-hooks/exhaustive-deps

  const fondos = Object.fromEntries(PAPEL.map((n) => ['--i-' + n, "url('" + liga.d.r2 + '/web/' + n + ".webp')"]));
  if (A0 && A0.mal) return <main className="tt" id="tdm" ref={raiz} style={fondos}><div className="an tt-esp"><Vacio titulo="No pude cargar la Tienda" texto="El servidor no contestó, o no hay conexión." boton={{ texto: 'Probar de nuevo', onClick: () => W.location.reload() }} /></div></main>;
  if (!S || (lista && !X)) return <main className="tt" id="tdm" ref={raiz} style={fondos}><div className="an tt-esp" role="status"><p className="gr">Cargando la Tienda…</p></div></main>;
  if (!lista) {
    return (
      <main className="tt" id="tdm" ref={raiz} style={fondos}><div className="an tt-esp">
        {S.ok ? <Vacio titulo="La Tienda está cerrada" texto="Vuelve en un rato: cuando abra, aquí están las piezas para tu tarjeta, tu foto y tu perfil." />
          : <Vacio titulo="No pude cargar la Tienda" texto="El servidor no contestó, o no hay conexión." boton={{ texto: 'Probar de nuevo', onClick: reintentar }} />}
      </div></main>
    );
  }

  const cat = S.cat, yo = S.yo, P = cat.piezas, ahora = Date.now();
  const ofertas = {};
  Object.keys(G.ab).forEach((i) => { const o = G.ab[i]; if (o && o.p && o.precio != null && !o.usado && o.k !== 'gratis' && P[o.p] && !tengo.has(o.p)) ofertas[o.p] = { i: Number(i), precio: o.precio, dia: G.dia }; });
  const por = movil ? 6 : (W.innerWidth < 1000 ? 3 : 4) * 3;
  const setConf = (x) => { setConf0(x); setMal(null); };
  const T = { S, X, liga, ir, movil, tengo, llevan, ofertas, pts: S.anon ? 0 : yo.saldo, conf, setConf, rec, va, mal, combo, mg, baja, gde, setGde, gsel, setGsel, brilla, por, cc: String((liga.yo && liga.yo.cc) || '').toLowerCase(), ...cat0 };
  // la primera pieza a la vista: la más llevada que hoy se vende y no es tuya
  const prim = listaDe(T, 'carta', 'temporada', 'u');
  T.sel = P[sel0] ? sel0 : prim.find((i) => seVende(S, i, ahora) && !tengo.has(i)) || prim[0] || '';
  T.elige = (id) => { setSel(id); setConf(''); };
  T.abajo = (id) => { if (!id || (baja && T.sel === id)) { setBaja(false); setConf(''); return; } setBaja(true); T.elige(id); };
  T.setLug = (lug) => { const pri = (LU.find((x) => x[0] === lug)[2][0] || [''])[0]; setCat0((c) => ({ ...c, lug, pri, pag: 0 })); T.elige(mia1(T, listaDe(T, lug, pri, cat0.ord)[0] || T.sel)); };
  T.setPri = (pri) => setCat0((c) => ({ ...c, pri, pag: 0 }));
  T.setOrd = (ord) => setCat0((c) => ({ ...c, ord, pag: 0 }));
  T.setPag = (pag) => setCat0((c) => ({ ...c, pag }));
  T.setMg = (m) => { setMg0(m); try { if (m) localStorage.setItem('lg:tienda-meta', JSON.stringify(m)); else localStorage.removeItem('lg:tienda-meta'); } catch (e) { /* sólo en esta visita */ } };
  T.dejar = (id) => {
    const r = ranuraDe(P[id]), ya = combo[r] === id;
    if (!ya && !seCombina(S, id, Date.now(), tengo)) { setDicho(tengo.has(id) ? 'Ya es tuya: tócala en «Póntela».' : 'Ésta se compra sola.'); return; }
    const m = { ...combo };
    if (ya) delete m[r]; else m[r] = id;
    setCombo(m);
    const n = Object.keys(m).length;
    setDicho(ya ? 'Quitada' : 'Te la dejaste puesta. ' + (n === 1 ? 'Pruébate otra' : 'Llevas ' + n));
  };
  const despues = (j, ok) => { if (ok || (j && j.error === 'saldo')) pedir(); };
  /** Todo lo que cobra, pone o guarda. `que`: la acción; `id`: la pieza (o de qué parte es); `x`: las piezas o la colección */
  T.hacer = async (que, id, x) => {
    if (que === 'entrar' || (S.anon && que !== 'premium')) { entrar(); return; }
    if (que === 'premium') { abrirPremium(); return; }
    if (que === 'aka') { setHoja({ tipo: 'aka', id }); return; }
    if (que === 'regalar') { setHoja({ tipo: 'regalar', que: { tipo: 'pieza', id } }); return; }
    if (que === 'deshacer') { setHoja({ tipo: 'deshacer', id }); return; }
    if (va) return;
    setVa(id); setMal(null);
    const p = P[id], of = ofertas[id], quiere = yo.deseos.indexOf(id) < 0;
    let j;
    if (que === 'ponerlas') { j = { ok: true }; for (const i of x) { j = await accionTienda({ accion: 'poner', ranura: ranuraDe(P[i]), pieza: i }); if (!j.ok) break; } } else {
      j = await accionTienda(que === 'meta' ? { accion: 'deseo', pieza: id, si: quiere }
        : que === 'junto' ? { accion: 'comprar-puesto', piezas: x } : que === 'col' ? { accion: 'comprar-col', col: x }
          : que === 'comprar' ? of ? { accion: 'regalo-comprar', i: of.i, dia: of.dia, poner: false } : { accion: 'comprar', pieza: compraDe(S, id), poner: false }
            : { accion: 'poner', ranura: ranuraDe(p), pieza: que === 'poner' ? id : null });
    }
    setVa(''); setConf0('');
    if (!j.ok) { setMal([id, errorTienda(j.error)]); sonar('error'); if (j.error === 'saldo') pedir(); return; }
    if (que === 'comprar' || que === 'junto' || que === 'col') {
      sonar('compra'); setBrilla(true); setTimeout(() => setBrilla(false), 900);
      if (of) setLoc((m) => Object.assign({}, m, { [of.dia]: Object.assign({}, m[of.dia], { [of.i]: Object.assign({}, G.ab[of.i], { usado: true }) }) }));
      if (mg && mg.k === id) T.setMg(null);
      setRec(que === 'comprar' ? id : ''); setDicho(que === 'comprar' ? p.n + ' ya es tuya' : que === 'junto' ? 'Todo tuyo, y puesto' : 'La colección es tuya');
    } else setDicho(que === 'meta' ? (quiere ? 'Listo: es tu meta' : 'Ya no es tu meta') : que === 'quitar' ? 'Te la quitaste' : 'Así te ven todos desde ahora');
    if (que !== 'meta') refrescarPases();
    pedir();
  };
  const destapar = async (i) => {
    if (S.anon) { entrar(); return; }
    if (abriendo != null) return;
    setAbriendo(i); setMal(null); sonar('sacude');
    const j = await accionTienda({ accion: 'regalo-abrir', i });
    setAbriendo(null);
    if (!j.ok) { setDicho(errorTienda(j.error)); return; }
    if (!j.ya) sonar('premio', j.oferta && j.oferta.k);
    setLoc((m) => Object.assign({}, m, { [G.dia]: Object.assign({}, m[G.dia], { [i]: j.oferta }) }));
    if (j.oferta && j.oferta.p && P[j.oferta.p]) T.elige(j.oferta.p); else if (j.oferta) setDicho(j.oferta.k === 'drop' ? 'Te salió un Drop' : 'Te salieron ' + pts(j.oferta.n) + ' puntos');
    pedir();
    if (j.oferta && j.oferta.k === 'drop') { try { pedirDrops(); } catch (e) { /* se pone al día sola */ } }
  };
  // el drop del día: lo cobra la Tienda y se abre con la animación de siempre
  const abrirDrop = async () => {
    if (S.anon) { entrar(); return; }
    if (va) return;
    setVa('drop');
    const j = await accionTienda({ accion: 'drop' });
    setVa('');
    if (!j.ok) { setDicho(errorTienda(j.error)); if (j.error === 'ya') pedir(); return; }
    const item = { id: 'tdia', tipo: 'drop', min: 0, origen: 'tdia' };
    abrirConEscenario(raiz.current, item, () => Promise.resolve(j), () => { try { pedirDrops(); } catch (e) { /* sola */ } pedir(); }).catch(() => { setDicho('Tu drop ya se abrió: lo que trajo está en tus puntos.'); pedir(); });
  };
  const regalo = async (r, si) => {
    if (va) return;
    setVa('r' + r.id);
    const j = await accionTienda({ accion: 'regalo', id: r.id, si });
    setVa('');
    if (!j.ok) { setDicho(errorTienda(j.error)); return; }
    pedir();
  };
  const comboIds = Object.keys(combo).map((r) => combo[r]).filter((id) => seCombina(S, id, ahora, tengo));
  const gratis = Object.keys(cat.gratis || {}).filter((id) => P[id] && esGratis(cat, id, ahora));
  // tu meta: una colección o lo de alguien, o la más barata de las piezas que marcaste
  const des = yo.deseos.filter((id) => P[id] && !tengo.has(id) && (P[id].t || []).every((t) => t !== 'pronto')).sort((a, b) => pre(T, a) - pre(T, b));
  const faltaMg = mg && Array.isArray(mg.ids) ? mg.ids.filter((id) => P[id] && !tengo.has(id)) : [];
  const meta = mg && mg.k === 'h' ? { n: mg.n, t: '', p: 4000, f: () => { setVhi(true); setTimeout(() => bajar('tdhi'), 60); } } : faltaMg.length ? { n: mg.n, t: '', p: mg.k[0] === 'c' && cat.colecciones[mg.k.slice(2)] ? precioCol(S, mg.k.slice(2), tengo).p : faltaMg.reduce((a, i) => a + pre(T, i), 0), f: () => bajar(mg.k[0] === 'c' ? 'tdco' : 'tdge') }
    : des.length ? { n: P[des[0]].n, t: des.length > 1 ? ' y ' + (des.length - 1) + ' más' : '', p: pre(T, des[0]), on: T.sel === des[0], f: () => T.elige(des[0]) } : null;
  // las de más abajo entran un momento después que la portada: si todavía no está, se la espera
  const bajar = (id, n = 20) => { const e = raiz.current && raiz.current.querySelector('#' + id); if (e) e.scrollIntoView({ behavior: quieto() ? 'auto' : 'smooth' }); else if (n && raiz.current) setTimeout(() => bajar(id, n - 1), 80); };
  const mas = () => { setPreg(0); bajar('tdpf'); };
  const D = liga.d.div, DT = liga.d.tienda;
  const FAQ = [
    ['¿Cómo junto puntos?', <div key="a"><ul className="fl">
      {D && D.m === 'elo' && D.p ? <li><b className="gr">{pts(D.p)}</b>La primera vez que llegas a cada piedra, que es tu nivel en las batallas.{D.ps ? ' Y ' + pts(D.ps) + ' por cada paso.' : ''}</li> : null}
      <li><b className="gr">150</b>Al día, si abres tres promos de la gente. Son 50 cada una.</li>
      {DT && DT.tope ? <li><b className="gr">Hasta {pts(DT.tope)}</b>Ganarle a alguien que tenga precio.</li> : null}
      <li><b className="gr">Cada día</b>Tu racha por entrar, y el domingo un cofre. A veces el drop del día también trae puntos.</li></ul><p>No suman a tu ranking ni a tu nivel: son sólo para gastar.</p></div>],
    ['¿Y si me arrepiento?', <p key="a">Tienes {cat.deshacer_h} horas para deshacer la compra, mientras no te la hayas puesto. Una vez por pieza. Si compraste una colección junta, se deshace entera.</p>],
    ['¿Se me vence?', <p key="a">No. Es tuya para siempre, aunque cambie la temporada. Si mejoramos el dibujo, te llega la versión nueva sin pagar.</p>],
    ['¿Suben los precios?', <p key="a">Nunca. Y si uno baja, a quien la compró hace poco le devolvemos la diferencia.</p>],
    ['¿Puedo regalar?', <p key="a">Hasta {cat.regalos_semana} por semana, si estás verificado y rapeaste en algún evento esta temporada. Quien lo recibe decide si lo acepta; si en 14 días no contesta, te vuelven los puntos. No se regalan las de 10 copias, las de Premium ni el cambio de AKA.</p>],
    ['¿Es al azar?', <p key="a">Lo que compras, nunca: ves exactamente lo que te llevas. Las fundas tapadas y el drop del día sí son sorpresa, y son gratis.</p>],
  ];
  const w = liga.d.r2 + '/web/', dropYa = yo.drop_hoy && yo.drop_hoy.ya;
  return (
    <main className="tt" id="tdm" ref={raiz} style={fondos}>
      {S.modo ? <div className="an tt-mod"><p role="status">{S.modo === 'prueba' ? 'Mods: lo tienes todo, de mentira. Póntelo para verlo; no se compra ni se guarda nada.' : S.modo === 'dinero' ? 'Mods: dinero de prueba. Lo que compres es de mentira y se va cuando lo apagues.' : 'Mods: ves la Tienda como alguien sin Premium. Aquí no se compra nada.'}</p></div> : null}
      {/* en el celular, las mismas puertas que Pase, Misiones, Drops e Inventario: al venir de una de ellas desaparecían. En computadora
          están en el menú de arriba (30/12/2026) */}
      <nav className="td-nv gr" aria-label="La Tienda y lo tuyo">{PUERTAS.map(([t, a]) => <a key={a} href={'#/' + a} aria-current={a === 'tienda' ? 'page' : undefined} onClick={(e) => { e.preventDefault(); if (a !== 'tienda') ir(a); }}>{t}</a>)}</nav>
      <section className="td-h" id="arriba" aria-labelledby="tdh1"><img className="td-fo" src={w + 'mercado.webp'} alt="" /><div className="an td-hg"><Yo T={T} k="h" /><div className="td-de">
        <div className="td-dt"><h1 className="gr" id="tdh1">Tienda</h1><div className="td-pu" id="tdpu">{S.anon ? <><p><b>5.000 puntos</b> de regalo al entrar. Pruébate todo sin cuenta.</p><Lk onClick={entrar}>Entrar con tu cuenta</Lk></> : (
          <><span className="td-sa"><img src={w + 'k-pdt.webp'} alt="" width="52" height="52" /><b className="gr"><Saldo v={yo.saldo} f={pts} /></b><span>Puntos<br />de Tienda</span></span>
            {meta ? <button type="button" className="td-me" aria-pressed={meta.on} onClick={meta.f}><span>Tu meta: <b>{meta.n}</b>{meta.t}</span><i><u style={{ width: Math.min(100, (yo.saldo / Math.max(1, meta.p)) * 100) + '%' }} /></i><span>{yo.saldo >= meta.p ? 'Ya te alcanza' : 'Te faltan ' + pts(meta.p - yo.saldo)}</span></button> : (
              // sin meta se dice cómo ponerla, y la portada no cambia de alto al elegir una
              <button type="button" className="td-me" onClick={() => bajar('tdca')}><span>Tu meta: <b>elige una</b></span><i><u style={{ width: 0 }} /></i><span>Marca la que quieras</span></button>)}
            <Lk onClick={mas}>Cómo juntar más</Lk><span className="ft-tl"><button type="button" onClick={() => setHoja({ tipo: 'combo' })}>Tu combinación<b>{comboIds.length}</b></button></span></>)}</div></div>
        {yo.regalos.length ? <ul className="tt-rr">{yo.regalos.map((r) => (
          <li key={r.id}>{r.de ? <Cara k={r.de} n={r.dn} t={44} /> : null}<p><b>{r.dn || 'Alguien'}</b> te regaló {(r.piezas || []).map((id) => (P[id] || {}).n).filter(Boolean).join(', ') || 'una pieza'}.{r.msg && r.msg !== 'Sin mensaje' ? ' «' + r.msg + '»' : ''}</p>
            <Bt t="v" va={va === 'r' + r.id} onClick={() => regalo(r, true)}>Aceptar</Bt><Lk onClick={() => regalo(r, false)}>No, gracias</Lk></li>))}</ul> : null}
        {G.n ? <Fundas T={T} G={G} abriendo={abriendo} destapar={destapar} /> : null}
        <div className="td-gr" id="tdgr"><div><img src={w + 'k-caja.webp'} alt="" width="76" height="76" /><p><b className="gr">Drop del día</b>{dropYa ? 'Ya abriste el de hoy. El próximo, a medianoche.' : 'Un regalo gratis cada día.'}</p>{dropYa ? null : <Bt t="v" va={va === 'drop'} onClick={abrirDrop}>Abrir<span className="ocu"> el drop del día</span></Bt>}</div>
          {gratis.map((id) => <div key={id}>{P[id].c === 'deco' ? <VFoto X={X} d={id} /> : <Vis X={X} S={S} id={id} />}<p><b className="gr">{P[id].n}</b>{tengo.has(id) ? 'Ya es tuyo.' : 'Gratis hasta ' + hastaDia(cat.gratis[id].hasta - 1000) + '.'}</p>{tengo.has(id) ? null : <Bt t="v" va={va === id} onClick={() => T.hacer('comprar', id)}>Lo quiero<span className="ocu">, {P[id].n}</span></Bt>}</div>)}
          <LugarRedes ir={ir} /></div>
      </div></div></section>

      <PorPartes primero={pide || aHist ? 99 : movil ? 0 : 1} alPoner={() => setPuestas((v) => v + 1)}>
      <Catalogo T={T} />
      <Llevan T={T} pub={pub} armar={(q) => armarReal(liga, null, q, A.p, P)} />
      <Colecciones T={T} />
      <SeVan T={T} />
      <ConPremium T={T} conTag={conTag} />
      {movil ? null : <SalHistorias T={T} dc={dc} vhi={vhi} ini={aHist} />}
      <Tambien T={T} dc={dc} vhi={vhi} setVhi={setVhi} abrir={(tipo, id) => { if (!dc && tipo !== 'precio') { entrar(); return; } setHoja({ tipo, id }); }} />
      {movil ? <SalHistorias T={T} dc={dc} vhi={vhi} ini={aHist} /> : null}
      <Ropa T={T} />
      <Preguntas T={T} lista={FAQ} n={preg} setN={setPreg} />
      </PorPartes>
      {baja ? <Yo T={T} k="b" /> : null}
      {dicho ? <p className="tt-di" role="status">{dicho}</p> : null}

      <HojaCombo sel={T.sel} liga={liga} mas={mas} S={S} X={X} ids={comboIds} abierta={!!(hoja && hoja.tipo === 'combo')} alCerrar={() => setHoja(null)} quitar={(id) => setCombo((m) => { const o = {}; Object.keys(m).forEach((r) => { if (m[r] !== id) o[r] = m[r]; }); return o; })}
        alHacer={(j, ok) => { if (ok) setCombo({}); despues(j, ok); }} />
      <HojaRegalar mas={mas} liga={liga} S={S} X={X} que={hoja && hoja.tipo === 'regalar' ? hoja.que : null} alCerrar={() => setHoja(null)} alHacer={despues} />
      <HojaDeshacer S={S} X={X} id={hoja && hoja.tipo === 'deshacer' ? hoja.id : ''} alCerrar={() => setHoja(null)} alHacer={despues} />
      <HojaPrecio liga={liga} dc={dc} abierta={!!(hoja && hoja.tipo === 'precio')} alCerrar={() => setHoja(null)} />
      <HojaPromo mas={mas} liga={liga} dc={dc} saldo={S.anon ? null : yo.saldo} abierta={!!(hoja && hoja.tipo === 'promo')} alCerrar={() => setHoja(null)} alHacer={pedir} />
      <HojaAka liga={liga} mas={mas} S={S} id={hoja && hoja.tipo === 'aka' ? hoja.id : ''} alCerrar={() => setHoja(null)} alHacer={despues} />
    </main>
  );
}
