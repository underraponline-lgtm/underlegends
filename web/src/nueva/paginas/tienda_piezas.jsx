// El probador de la Tienda (la pieza puesta en ti, con lo que toca hacer ahora), el catálogo y «Así lo llevan ellos», como en
// la maqueta. `T` es lo que comparten todas las partes: lo arma tienda.jsx.
// ⚠️ Comprar pide confirmar en el mismo botón («Comprar» → «Sí, la quiero») y dice cuántos Puntos te quedan.
// ⚠️ Lo que ya es tuyo no se vende: el botón te lo pone.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { quieto } from '../../anima.js';
import { limpio } from '../../liga.js';
import { ranuraDe } from '../../puesto.js';
import { useNoBaja } from '../alto.jsx';
import { Bandera, Cara } from '../piezas.jsx';
import { RAREZAS, colorRz, compraDe, esGratis, fueraNav, precioIt, pts, quedan, sePone, seVende, tiene } from './tienda_util.jsx';
import { Bt, Html, Lk, Mon, VCarta, VFoto, VNom, Vis, conFondo, useDibujos } from './tienda_vis.jsx';

export const LU = [['carta', 'Tu tarjeta', [['temporada', 'Temporada'], ['competitivo', 'Competitiva'], ['servidor', 'Servidor'], ['pais', 'País']]], ['nom', 'Tu nombre', []], ['foto', 'Tu foto', [['aro', 'Aros'], ['deco', 'Gorras y más']]],
  ['perfil', 'Tu perfil', [['fp', 'Portadas'], ['perfil', 'Entradas y stickers'], ['ff', 'Ficha']]], ['bat', 'Tus batallas', [['fv', 'El versus'], ['fe', 'El escenario']]], ['fila', 'Ranking y chat', [['fr', 'Tu fila'], ['fd', 'La foto que mandas']]]];
export const LC = { carta: 'carta', nom: 'nom', serv: 'nom', aro: 'foto', deco: 'foto', fp: 'perfil', perfil: 'perfil', ff: 'perfil', fv: 'bat', fe: 'bat', fr: 'fila', fd: 'fila' };
const DON = { nom: 'En tu nombre, en toda la página', serv: 'En tu nombre', aro: 'Alrededor de tu foto', deco: 'Encima de tu foto', fp: 'La portada de tu perfil', perfil: 'Al abrir tu perfil', ff: 'La ficha que sale al tocarte', fv: 'Tu lado en el versus',
  fe: 'Detrás de tu tarjeta en el escenario', fr: 'Tu fila en el ranking', fd: 'La foto de tu tarjeta en el chat' };
export const donde = (p) => (p.c === 'carta' ? 'En tu tarjeta ' + ({ pais: 'de País', servidor: 'de Servidor', competitivo: 'Competitiva' }[p.carta] || 'de Temporada') : DON[p.c] || '');
export const DS = { nom: 'Tu nombre', aro: 'Tu foto', deco: 'Tu foto', fp: 'Tu portada', perfil: 'Al abrir tu perfil', ff: 'Tu ficha', fv: 'El versus', fe: 'El escenario', fr: 'Tu fila', fd: 'Tu foto del chat', carta: 'Tu tarjeta' };
/** Los textos del catálogo todavía dicen «carta»: en la página es una tarjeta */
export const tarj = (s) => String(s || '').replace(/\b([Cc])arta(s?)\b/g, (_, c, z) => (c === 'C' ? 'T' : 't') + 'arjeta' + z);
export const cor = (n) => String(n).replace(/^(Entrada|Stickers|Pancarta) «(.+)»$/, '$2').split(' · ')[0];
export const subDe = (p) => (p.c === 'carta' ? p.carta || 'temporada' : p.c);
export const FLG = { A10: 'us', AP1: 'ar', AP2: 'cl', AP3: 'co', AP4: 've', AP5: 'pe', AP6: 'mx', AP7: 'es', AP8: 'uy', AP9: 'ec', AP10: 'pr', AP11: 'py', AP12: 'pa', AP13: 'cr', AP14: 'do', AP15: 'bo', AP16: 'hn', AP17: 'gt', AP18: 'ni', AP19: 'sv', AP20: 'cu' };
const dia31 = (t) => new Intl.DateTimeFormat('es', { timeZone: 'America/New_York', day: 'numeric' }).format(new Date(t));
export const horaEste = (t) => new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric' }).format(new Date(t));

/** La edición numerada de una pieza, si todavía no abre / si ya cerró */
export const edDe = (S, id) => (S.cat.ediciones || {})[id] || null;
export const abreLuego = (S, id) => { const e = tiene(S.cat.piezas[id], 'num') && edDe(S, id); return !!e && Date.now() < e.venta; };
const cerrada = (S, id) => { const p = S.cat.piezas[id], e = edDe(S, id); return !!fueraNav(S.cat, id, Date.now()) || (tiene(p, 'num') && (!e || (e.cierra && Date.now() >= e.cierra) || !quedan(S, id))); };
/** Lo que cuesta sin rebajas y lo que cuesta hoy para ti (con tu Premium o con la sorpresa que destapaste) */
export const base = (S, id) => S.cat.precios[S.cat.piezas[id].r];
export const pre = (T, id) => { const o = T.ofertas[id]; const n = precioIt(T.S, compraDe(T.S, id)); return o ? Math.min(o.precio, n) : n; };

/** Qué toca ahora con una pieza: su botón, el enlace de al lado y la frase del precio */
export function accion(T, id) {
  const { S, tengo, pts: saldo, conf, setConf, hacer, va, rec } = T;
  const p = S.cat.piezas[id], yo = S.yo, n = pre(T, id), f = n - saldo, mia = tengo.has(id), anon = !!S.anon;
  const num = tiene(p, 'num'), prem = tiene(p, 'prem'), pronto = tiene(p, 'pronto'), luego = abreLuego(S, id), fuera = !mia && cerrada(S, id);
  const enMeta = yo.deseos.indexOf(id) >= 0, on = mia && yo.puesto[ranuraDe(p)] === id, fila = yo.inv.find((x) => x.p === id);
  let b = null, x = null, nota;
  if (anon) b = <Bt t="v" onClick={() => hacer('entrar')}>Entra para tenerla</Bt>;
  else if (mia) {
    b = p.c === 'serv' ? <Bt t="v" onClick={() => hacer('aka', id)}>Elegir mi nombre</Bt> : sePone(p) ? <Bt t="v" hecho={on} va={va === id} aria-pressed={on} onClick={() => hacer(on ? 'quitar' : 'poner', id)}>{on ? 'La llevas puesta' : 'Póntela'}</Bt> : null;
    if (fila && fila.deshacer) x = <Lk onClick={() => hacer('deshacer', id)}>Deshacer<span className="ocu"> la compra</span></Lk>;
  } else if (fuera) b = null;
  else if (pronto || luego) b = <Bt t="k2" hecho={enMeta} va={va === id} aria-pressed={enMeta} onClick={() => hacer('meta', id)}>{enMeta ? 'Te avisamos' : 'Avísame'}<span className="ocu"> cuando salga {p.n}</span></Bt>;
  else if (prem && !yo.prem) b = <Bt onClick={() => hacer('premium')}>Ver Premium</Bt>;
  else if (f > 0) b = <Bt t="k2" hecho={enMeta} va={va === id} aria-pressed={enMeta} onClick={() => hacer('meta', id)}>{enMeta ? 'Es tu meta' : 'Ponla de meta'}</Bt>;
  else if (num && !yo.jugo) b = <Bt t="k2" onClick={() => T.ir('eventos')}>Compite y vuelve</Bt>;
  else b = <Bt t={conf === id ? 'v' : ''} va={va === id} onClick={() => (p.c === 'serv' ? hacer('aka', id) : n && conf !== id ? setConf(id) : hacer('comprar', id))}>{!n ? 'Llévatela gratis' : conf === id ? 'Sí, la quiero' : 'Comprar'}<span className="ocu"> {p.n}</span></Bt>;
  if (!x && !anon && !mia && !fuera && !luego && !pronto && f <= 0 && n && !num && !prem && p.c !== 'serv') {
    x = conf === id ? <Lk onClick={() => setConf('')}>Mejor no</Lk> : tiene(p, 'inc') || T.ofertas[id] ? null : <Lk onClick={() => hacer('regalar', id)}>Regalar<span className="ocu"> {p.n}</span></Lk>;
  }
  if (mia) nota = fila && fila.deshacer ? (rec === id ? 'Es tuya. ' : '') + 'Tienes ' + S.cat.deshacer_h + ' horas para deshacer, mientras no te la pongas.' : on ? 'Es tuya y la llevas puesta.' : 'Ya es tuya' + (yo.numeros[id] ? ', la número ' + yo.numeros[id] : '') + '.';
  else if (fuera) nota = num && edDe(S, id) && !quedan(S, id) ? 'Se agotó.' : 'Ya no se vende.';
  else if (pronto) nota = 'Sale pronto.';
  else if (luego) nota = 'Sólo ' + edDe(S, id).copias + ' copias. Abre el ' + dia31(edDe(S, id).venta) + ' a las ' + horaEste(edDe(S, id).venta) + ' del este.';
  else if (prem && !yo.prem) nota = 'Sólo con Premium. Si se te acaba, sigue siendo tuya.';
  else if (num) nota = 'Sólo ' + ((edDe(S, id) || {}).copias || 10) + ' copias, una por persona. La número 1 es del campeón.';
  else if (anon) nota = 'Al entrar arrancas con 5.000 puntos.';
  else if (f > 0) nota = 'Te faltan ' + pts(f) + '.';
  else if (conf === id) nota = 'Te quedarían ' + pts(saldo - n) + '.';
  else nota = n ? 'Te alcanza. Te quedarían ' + pts(saldo - n) + '.' : 'Gratis por ahora.';
  return { b, x, nota, n };
}
const versiones = (S, id) => {
  const P = S.cat.piezas, g = P[id].g || id, l = [g, ...Object.keys(P).filter((k) => P[k].g === g)].filter((k) => P[k]);
  return l.length > 1 ? l : [];
};

/** El probador. `k`: `h` arriba, `c` en el catálogo, `b` abajo, para lo que tocas lejos */
export function Yo({ T, k }) {
  const { S, X, liga, sel, combo, gde, setGde } = T, caja = useRef(null);
  // el de arriba no se achica con la pieza siguiente: en el iPhone eso movía el catálogo que estabas tocando
  useNoBaja(caja, sel);
  const p = S.cat.piezas[sel];
  if (!p) return <div className="td-yo" />;
  const a = accion(T, sel), V = versiones(S, sel), f = conFondo(X, sel), en = combo[ranuraDe(p)] === sel, g = k === 'c' && gde;
  return (
    <div className={'td-yo' + (k === 'c' ? ' td-pe' : k === 'b' ? ' td-ba' : '') + (g ? ' gde' : '')} ref={k === 'h' ? caja : null} data-yo={k} {...(k === 'b' ? { id: 'tdba', role: 'group', 'aria-label': 'La pieza que tocaste, puesta en ti' } : {})}>
      <div className={'yv' + (p.c === 'carta' ? ' ycarta' : '') + (T.brilla ? ' nva' : '')}>{f ? <div className="ybk" aria-hidden="true"><Html h={f} /></div> : null}
        <div className="yv2"><Vis X={X} S={S} id={sel} g /></div>
        {V.length ? <div className="yver" role="group" aria-label="Versiones">{V.map((i) => <button type="button" key={i} aria-pressed={i === sel} onClick={() => T.elige(i)}>{FLG[i] ? <Bandera cc={FLG[i]} /> : null}{S.cat.piezas[i].n.split(' · ')[1] || 'La primera'}</button>)}</div> : null}</div>
      <div className="yt"><h3 className="gr">{p.n}</h3><p className="yd"><i style={{ '--r': colorRz(p.r) }} aria-hidden="true" />{donde(p)}. <span>Rareza {RAREZAS[p.r]}, {p.r + 1} de 6.</span></p><p className="yx">{tarj(p.d)}</p>
        <div className="ypr"><Mon liga={liga} n={a.n} v={esGratis(S.cat, sel, Date.now()) ? 0 : base(S, sel)} /><span role="status">{T.mal && T.mal[0] === sel ? T.mal[1] : a.nota}</span></div>
        <div className="yb ft-yb">{a.b}{a.x}{p.c === 'serv' || S.anon ? null : <Lk data-p="" aria-pressed={en} onClick={() => T.dejar(sel)}>{en ? 'Quitármela' : 'Dejármela puesta'}</Lk>}{k === 'b' ? <Lk onClick={() => T.abajo('')}>Cerrar</Lk> : null}</div></div>
      {k === 'c' ? <button type="button" className="yg" aria-expanded={gde} onClick={() => setGde(!gde)}>{gde ? 'Achicar' : V.length ? 'Ver las ' + V.length : 'Verla grande'}</button> : null}
    </div>
  );
}

/** La tuya primero: un aro de países se muestra con tu bandera */
export const mia1 = (T, id) => (id === 'A10' ? Object.keys(FLG).find((x) => FLG[x] === T.cc && T.S.cat.piezas[x]) || id : id);
/** Una pieza en una grilla. `z`: además dice dónde se ve */
export function Tile({ T, id, z, toca }) {
  const { S, X, liga, sel, tengo } = T, p = S.cat.piezas[id];
  const mia = mia1(T, id);
  const t = tengo.has(id) ? 'Es tuya' : tiene(p, 'pronto') ? 'Sale pronto' : abreLuego(S, id) ? 'Abre el ' + dia31(edDe(S, id).venta) : tiene(p, 'prem') && !S.yo.prem ? 'Premium' : '';
  const q = S.cat.piezas[sel] || {};
  const on = z ? T.baja && sel === mia : sel === id || sel === mia || (!!q.g && q.g === id);
  return (
    <button type="button" className="tpz" aria-pressed={on} onClick={() => toca(mia)}><span className="pv"><Vis X={X} S={S} id={mia} /></span><b>{p.n.split(' · ')[0]}</b>{z ? <small>{DS[p.c]}</small> : null}
      <span className="pp">{t ? <em>{t}</em> : <Mon liga={liga} n={pre(T, id)} v={esGratis(S.cat, id, Date.now()) ? 0 : base(S, id)} />}</span></button>
  );
}

/** Lo que sale en el catálogo: sólo lo de ese lugar y esa parte (Dlx, 31/12/2026: «si pongo competitivo, solo será competitivo»), por el orden */
export function listaDe(T, lug, pri, ord) {
  const { S, llevan } = T, P = S.cat.piezas, t = Date.now(), u = (i) => (llevan[i] || []).length + Object.keys(P).reduce((s, x) => s + (P[x].g === i ? (llevan[x] || []).length : 0), 0);
  const l = Object.keys(P).filter((i) => LC[P[i].c] === lug && (!pri || subDe(P[i]) === pri) && P[i].c !== 'serv' && !P[i].g && !['inc', 'rot', 'col'].some((x) => tiene(P[i], x)) && !fueraNav(S.cat, i, t) && !(tiene(P[i], 'num') && cerrada(S, i) && !T.tengo.has(i)));
  return l.sort((a, b) => {
    if (ord === 'b') return base(S, a) - base(S, b);
    if (ord === 'r') return base(S, b) - base(S, a);
    return u(b) - u(a) || base(S, a) - base(S, b);
  });
}
const FL = ({ d }) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" aria-hidden="true"><path d={d} /></svg>;
//: cuántas columnas con pocas piezas: así llenan el mismo alto que las doce, sin dejar un hueco abajo
const columnas = (n, por, pri) => (por < 9 || n > 9 ? 0 : n < 7 && /^f[rdvep]$/.test(pri) ? 2 : 3);
/** «Toca y te lo pones». Lo que se elige acá (el lugar, la parte, el orden y la página) es suyo: pasar de página no dibuja la Tienda entera */
export function Catalogo({ T, pide }) {
  const { S, por } = T;
  const [{ lug, pri, ord, pag }, setC] = useState({ lug: 'carta', pri: 'temporada', ord: 'u', pag: 0 });
  const pon = (x) => setC((c) => ({ ...c, pag: 0, ...x })), setPag = (p) => pon({ pag: p });
  const setLug = (k) => { const q = (LU.find((x) => x[0] === k)[2][0] || [''])[0]; pon({ lug: k, pri: q }); T.elige(mia1(T, listaDe(T, k, q, ord)[0] || T.sel)); };
  // `#/tienda/<pieza>`: abierto en ella
  useEffect(() => {
    const p = pide && S.cat.piezas[pide];
    if (p) setC({ lug: LC[p.c], pri: subDe(p), ord: 'u', pag: Math.floor(Math.max(0, listaDe(T, LC[p.c], subDe(p), 'u').indexOf(p.g || pide)) / por) });
  }, [pide]); // eslint-disable-line react-hooks/exhaustive-deps
  const caja = useRef(null), gr = useRef(null);
  useDibujos(caja, T.movil);
  useNoBaja(gr, lug + pri + ord + pag);
  const l = listaDe(T, lug, pri, ord), nc = columnas(l.length, por, pri), N = Math.max(1, Math.ceil(l.length / por)), pg = Math.min(pag, N - 1), i0 = Math.min(pg * por, Math.max(0, l.length - por)), L = LU.find((x) => x[0] === lug);
  const P = S.cat.piezas, t = Date.now();
  const c = Object.keys(P).filter((i) => !P[i].g && !T.tengo.has(i) && P[i].c !== 'serv' && (seVende(S, i, t) || (tiene(P[i], 'prem') && S.yo.prem && !tiene(P[i], 'pronto') && !fueraNav(S.cat, i, t))) && pre(T, i) <= T.pts).length;
  return (
    <section className="td-ca" id="tdca" aria-labelledby="tdc1" ref={caja}><div className="an">
      <div className="td-cc"><h2 className="gr" id="tdc1">Toca y te lo pones</h2><p id="tdcn">{S.anon ? 'Aquí se ve en una tarjeta de ejemplo. Al entrar, en la tuya.' : !c ? 'Probar es gratis. Guarda la que quieras y ve por ella.' : <>Probar es gratis. Ya puedes comprar <b>{c}</b> piezas.</>}</p></div>
      <div className="td-lu" id="tdlu" role="group" aria-label="Dónde se ve">{LU.map(([k, n]) => <button type="button" className="gr" key={k} aria-pressed={k === lug} onClick={() => setLug(k)}>{n}</button>)}</div>
      <div className="td-cg"><Yo T={T} k="c" /><div className="td-iz"><div className="td-su"><div id="tdsu" role="group" aria-label="Qué parte">{L[2].map(([k, n]) => <button type="button" key={k} aria-pressed={k === pri} onClick={() => pon({ pri: k })}>{n}</button>)}</div>
        <label><span>Orden</span><select id="tdor" value={ord} onChange={(e) => pon({ ord: e.target.value })}><option value="u">Lo más llevado</option><option value="b">Lo más barato</option><option value="r">Lo más raro</option></select></label></div>
        <div className={'td-gd l-' + lug + (nc ? ' po' + nc : '')} id="tdgd" ref={gr}>{l.slice(i0, i0 + por).map((i) => <Tile key={i} T={T} id={i} toca={T.elige} />)}</div>
        <div className="td-pg" style={N > 1 ? undefined : { visibility: 'hidden' }}><button type="button" id="tdpa" aria-label="Piezas anteriores" disabled={!pg} onClick={() => setPag(pg - 1)}><FL d="M15 4l-8 8 8 8" /></button><span id="tdpn" role="status">{l.length ? i0 + 1 : 0} a {Math.min(l.length, i0 + por)} de {l.length}</span>
          <button type="button" id="tdps" aria-label="Más piezas" disabled={pg >= N - 1} onClick={() => setPag(pg + 1)}><FL d="M9 4l8 8-8 8" /></button></div></div></div>
    </div></section>
  );
}

/** Una combinación puesta en alguien: su tarjeta, su foto y su nombre */
const Conj = ({ X, t, c }) => <div className={'cjx' + (c ? ' ' + c : '')}><div className="cjc"><VCarta X={X} id={t.carta} /></div><div className="cjf"><VFoto X={X} a={t.aro} d={t.deco} /><VNom X={X} id={t.nom} /></div></div>;
/** «Así lo llevan ellos»: gente de la Liga con piezas que hoy se venden, y lo mismo en ti */
export function Llevan({ T, pub, armar }) {
  const { S, X, liga, tengo, gsel, setGsel, conf, setConf, movil } = T, yoK = liga.yo && liga.yo.k;
  const gente = useMemo(() => {
    const t = Date.now(), out = [];
    Object.keys((pub && pub.tp) || {}).forEach((k) => {
      if (k === yoK || !liga.existe(k) || !(liga.cartaUrl && liga.cartaUrl(k, 'temporada'))) return;
      const q = pub.tp[k] || {}, m = {};
      ['carta', 'aro', 'deco', 'nom'].forEach((r) => { if (q[r] && seVende(S, q[r], t)) m[r] = q[r]; });
      if (Object.keys(m).length) out.push([k, m]);
    });
    return out.sort((a, b) => Object.keys(b[1]).length - Object.keys(a[1]).length || !!b[1].carta - !!a[1].carta || (liga.d.tabla || []).findIndex((f) => f.k === a[0]) - (liga.d.tabla || []).findIndex((f) => f.k === b[0])).slice(0, 9);
  }, [pub, S, liga, yoK]);
  const g = gente.find((x) => x[0] === gsel) || gente[0];
  // al pasar de una persona a otra el cuadro no se achica: se queda con el alto de quien más lleva, que es la primera
  const alto = useRef(null);
  useLayoutEffect(() => { const e = alto.current; if (e && !movil) e.style.minHeight = Math.max(parseFloat(e.style.minHeight) || 0, e.offsetHeight) + 'px'; else if (e) e.style.minHeight = ''; }, [g && g[0], movil]); // eslint-disable-line react-hooks/exhaustive-deps
  const G = useMemo(() => (g && X ? armar(g[0]) : null), [g && g[0], X]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!g) return null;
  const t = g[1], L = ['carta', 'aro', 'deco', 'nom'].map((r) => t[r]).filter(Boolean), f = L.filter((i) => !tengo.has(i)), s = f.reduce((a, i) => a + pre(T, i), 0), x = f.reduce((a, i) => a + base(S, i), 0), nom = limpio(liga.nombreDe(g[0]));
  const id = 'g:' + g[0], si = conf === id, meta = T.mg && T.mg.k === id;
  const boton = !f.length ? (L.every((i) => S.yo.puesto[ranuraDe(S.cat.piezas[i])] === i) ? null : <Bt t="v" va={T.va === id} onClick={() => T.hacer('ponerlas', id, L)}>Póntelo</Bt>)
    : S.anon ? <Bt t="v" onClick={() => T.hacer('entrar')}>{movil ? 'Entra' : 'Entra para tenerlo'}</Bt>
      : s <= T.pts ? <Bt t={si ? 'v' : ''} va={T.va === id} onClick={() => (si ? T.hacer('junto', id, f) : setConf(id))}>{si ? 'Sí, lo quiero' : 'Comprar todo'}</Bt>
        : <Bt t="k2" hecho={meta} aria-pressed={!!meta} onClick={() => T.setMg(meta ? null : { k: id, n: 'Lo de ' + nom, ids: L })}>{meta ? 'Es tu meta' : 'Ponlo de meta'}</Bt>;
  const cons = <><Conj X={G} t={t} c="el" /><Conj X={X} t={t} c="mio" /></>, tit = <h3 className="gr">Lo de {nom}, en ti</h3>, mal = T.mal && T.mal[0] === id ? <p role="alert">{T.mal[1]}</p> : null;
  return (
    <section className="td-ge" id="tdge" aria-labelledby="tdg1"><div className="an"><div className="td-gt"><h2 className="gr" id="tdg1">Así lo llevan ellos</h2>
      <Fila movil={movil}><div className="td-gl" id="tdgl" role="group" aria-label="Elige a alguien">{gente.map(([k]) => <button type="button" key={k} aria-pressed={k === g[0]} onClick={() => { setGsel(k); setConf(''); }}><Cara k={k} t={0} />{limpio(liga.nombreDe(k))}</button>)}</div></Fila></div>
      <div className="td-gv" id="tdgv" ref={alto}>{movil ? (
        <div className="gmi">{cons}<div className="gmt">{tit}<p>{L.map((i, n) => (n ? (L.length === 2 ? ' y ' : ', ') : '') + S.cat.piezas[i].n.split(' · ')[0]).join('')}</p>{f.length ? <Mon liga={liga} n={s} v={x} /> : <p>Ya lo tienes.</p>}{boton}{mal}</div></div>
      ) : (
        <>{cons}<div className="cjl">{tit}<ul>{L.map((i) => <li key={i}><button type="button" aria-pressed={T.baja && T.sel === i} onClick={() => T.abajo(i)}><b>{S.cat.piezas[i].n}</b><span>{donde(S.cat.piezas[i])}</span>{tengo.has(i) ? <em>Es tuya</em> : <Mon liga={liga} n={pre(T, i)} />}</button></li>)}</ul>
          <div className="cjt">{f.length ? <p>{f.length > 1 ? 'Todo junto' : 'En total'} <Mon liga={liga} n={s} v={x} /></p> : <p>Ya tienes todo esto.</p>}{boton}{mal}</div></div></>
      )}</div></div></section>
  );
}

/** Una fila que sigue de lado en el teléfono: con su flecha, que se va al llegar al final */
export function Fila({ movil, children }) {
  if (!movil) return children;
  const v = (e) => { const f = e.currentTarget.firstElementChild; if (f) e.currentTarget.classList.toggle('fin', f.scrollLeft + f.clientWidth >= f.scrollWidth - 6); };
  return <div className="fil" onScrollCapture={v}>{children}<i /><button type="button" tabIndex={-1} aria-hidden="true" onClick={(e) => { const f = e.currentTarget.parentNode.firstElementChild; f.scrollBy({ left: f.clientWidth * 0.72, behavior: quieto() ? 'auto' : 'smooth' }); }}><FL d="M9 4l8 8-8 8" /></button></div>;
}
