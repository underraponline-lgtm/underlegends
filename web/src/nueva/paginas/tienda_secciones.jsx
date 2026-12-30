// Las secciones de abajo de la Tienda, como en la maqueta: las colecciones (en el teléfono, paquetes que se abren en una
// ventana), lo que se va con su fecha, lo de Premium, lo demás que se paga con Puntos, la ropa de verdad y las preguntas.
// ⚠️ La ropa de verdad no se paga con Puntos: la vende un servidor, con el precio que publicó. Premium, sin precio en dinero.
import { useEffect, useRef, useState } from 'react';
import { limpio, siglaDe } from '../../liga.js';
import { usarCss } from '../../css.js';
import hv from '../hv.css?inline';
import { ROPA_REAL } from '../../ropa.js';
import { Cara, Foto, Tarjeta } from '../piezas.jsx';
import { abrirTemas, errExtra, extra, useExtras } from '../extras.js';
import { abrirPremium } from '../premium.jsx';
import { quienMira } from '../../liga.js';
import { DS, Fila, Tile, abreLuego, accion, base, cor, donde, edDe, horaEste, pre, tarj } from './tienda_piezas.jsx';
import { promosMias, recompensas } from './tienda_hojas.jsx';
import { W, fueraNav, hastaDia, menos, pl, precioCol, precioIt, pts, quedan, tiene } from './tienda_util.jsx';
import { Bt, Html, Lk, Mon, Vis, conFondo, mide } from './tienda_vis.jsx';

const CDE = { J1: 'El dragón, en oro, en los seis lugares donde te ven.', J2: 'Neón rosa y verde, de la portada a tu fila.', J3: 'Ladrillo, aerosol y trama de afiche.', J4: 'Tu bandera: cinco efectos para tu tarjeta de País y los stickers.',
  J5: 'Los colores y el escudo de tu servidor, en su tarjeta.', J6: 'El metal de tu escudo, del color de tu rango.', J7: 'Para tu tarjeta de Temporada. Se quedan en la primera.' };
const PQ = { J1: '#0b0904', J2: '#0a0614', J3: '#1b1b22', J5: 'radial-gradient(circle at 50% 40%,#e8602f,#7a1420 78%)', J6: 'repeating-linear-gradient(115deg,#6d7681 0 3px,#59616b 3px 7px)', J7: 'linear-gradient(160deg,#E41373,#5b0a33)' };

/** El paquete de una colección (teléfono): el fondo de su primera pieza, o tres de ellas en abanico */
function Sobre({ T, c }) {
  const { S, X } = T, L = S.cat.colecciones[c].piezas, f = conFondo(X, L[0]), u = (L.length > 5 ? [2, 3, 5] : [1, 2, 4]).filter((i) => L[i]);
  const sf = c === 'J4' ? "linear-gradient(rgba(3,3,4,.18),rgba(3,3,4,.5)),url('/banderas/g/" + (T.cc || 'pa') + ".webp') center/cover" : PQ[c] || '#1b1b22';
  return <span className={'sob k-' + c} style={{ '--sf': sf }}>{f ? <><span className="sfo"><Html h={f} /></span><span className="dgl"><span className="dgn" /></span></> : <span className="aba3">{u.map((i) => <Vis key={i} X={X} S={S} id={L[i]} />)}</span>}<i /></span>;
}

/** Hasta cuándo se puede completar una colección: lo primero que se va de lo que te falta (0 si nada se va) */
const seCierra = (S, j, tengo) => {
  const f = j.piezas.filter((i) => !tengo.has(i)).map((i) => { const p = S.cat.piezas[i]; return (p && p.hasta) || (tiene(p, 'nav') && S.cat.navidad ? S.cat.navidad.hasta : 0); }).filter((t) => t > Date.now());
  return f.length ? Math.min(...f) : 0;
};

/** «La colección entera» */
export function Colecciones({ T }) {
  const { S, X, liga, tengo, conf, setConf, movil } = T, C = S.cat.colecciones || {}, ks = Object.keys(C);
  const [cual, setCual] = useState('');
  const [cp, setCp] = useState('');
  const dlg = useRef(null), [abierta, setAbierta] = useState(false);
  useEffect(() => { const d = dlg.current; if (!d) return; if (abierta && !d.open) { d.showModal(); d.scrollTop = 0; } if (!abierta && d.open) d.close(); if (abierta) mide(d); });
  if (!ks.length) return null;
  const c = C[cual] ? cual : C.J2 ? 'J2' : ks[0], j = C[c], r = precioCol(S, c, tengo), f = r.falta, dd = menos(r.desc), id = 'c:' + c, si = conf === id, meta = T.mg && T.mg.k === id;
  const mal = T.mal && T.mal[0] === id ? <span role="alert">{T.mal[1]}</span> : null;
  const boton = !f.length ? null : S.anon ? <Bt t="k" onClick={() => T.hacer('entrar')}>{movil ? 'Entra' : 'Entra para tenerla'}</Bt>
    : r.p <= T.pts ? <Bt t="k" va={T.va === id} onClick={() => (si ? T.hacer('col', id, c) : setConf(id))}>{si ? 'Sí, la quiero' : f.length < j.piezas.length ? 'Completarla' : movil ? 'Comprarla' : 'Comprar la colección'}</Bt>
      : <Bt t="k" hecho={meta} aria-pressed={!!meta} onClick={() => T.setMg(meta ? null : { k: id, n: 'Colección ' + j.n, ids: j.piezas })}>{meta ? 'Es tu meta' : 'Ponla de meta'}</Bt>;
  const desc = CDE[c] || tarj(j.d);
  if (movil) {
    const v = j.piezas.includes(cp) ? cp : j.piezas[0], P = S.cat.piezas;
    return (
      <section className="td-co" id="tdco" aria-labelledby="tdo1"><div className="an td-og"><div><div className="cok"><h2 className="gr" id="tdo1">La colección entera</h2><p>Toca un paquete y ve todo lo que trae. Entero sale <b>{dd}</b> menos, y si ya tienes algo pagas sólo lo que falta.</p></div>
        <div className="td-ol" id="tdol" role="group" aria-label="Colecciones">{ks.map((x) => { const t = C[x].piezas.filter((i) => tengo.has(i)).length, n = C[x].piezas.length, fin = seCierra(S, C[x], tengo); return (
          <button type="button" className="pq gr" key={x} aria-pressed="false" aria-haspopup="dialog" onClick={() => { setCual(x); setCp(''); setConf(''); setAbierta(true); }}><Sobre T={T} c={x} /><b>{C[x].n}</b><small>{t === n ? 'Completa' : t ? t + ' de ' + n : n + ' piezas'}</small>{fin ? <small>Se completa hasta {hastaDia(fin - 1000)}</small> : null}</button>); })}</div></div></div>
        <dialog className="cop" id="tdcp" ref={dlg} aria-labelledby="cpt" onClose={() => setAbierta(false)} onClick={(e) => { if (e.target === e.currentTarget) setAbierta(false); }}><button type="button" className="cer" aria-label="Cerrar" onClick={() => setAbierta(false)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" /></svg></button>
          {abierta ? <><div className="cph" id="cph"><Sobre T={T} c={c} /><div><h2 className="gr" id="cpt">{j.n}</h2><p>{desc}</p></div></div>
            <div className="td-ov" id="tdov"><div className="cpv">{f.length ? <span className="cpd gr">{dd}<small>menos</small></span> : null}<Vis X={X} S={S} id={v} /></div><div className="cpn" role="status"><b>{cor(P[v].n)}</b><span>{donde(P[v])}</span>{tengo.has(v) ? <em>Es tuya</em> : <Mon liga={liga} n={base(S, v)} />}</div>
              <div className="cpg" style={{ '--n': j.piezas.length > 5 ? 3 : 5 }} role="group" aria-label="Lo que trae">{j.piezas.map((i) => <button type="button" key={i} aria-pressed={i === v} aria-label={cor(P[i].n)} onClick={() => setCp(i)}><Vis X={X} S={S} id={i} /></button>)}</div>
              <div className="oct">{f.length ? <><Mon liga={liga} n={r.p} /><span>{f.length < j.piezas.length ? (f.length > 1 ? 'Las ' + f.length + ' que te faltan' : 'La que te falta') : 'Las ' + f.length + ' juntas'}: <s>{pts(r.suma)}</s>. Ahorras <b>{pts(r.suma - r.p)}</b>.</span></> : <b>La tienes completa.</b>}{mal}{boton}</div></div></> : null}</dialog>
      </section>
    );
  }
  return (
    <section className="td-co" id="tdco" aria-labelledby="tdo1"><div className="an td-og"><div><h2 className="gr" id="tdo1">La colección entera</h2><p>Juntas salen <b id="tdod">{dd}</b> menos. Si ya tienes alguna, pagas sólo las que faltan.</p>
      <div className="td-ol" id="tdol" role="group" aria-label="Colecciones">{ks.map((x) => <button type="button" className="gr" key={x} aria-pressed={x === c} onClick={() => { setCual(x); setConf(''); }}>{C[x].n}<small><span className="ocu">Tienes </span>{C[x].piezas.filter((i) => tengo.has(i)).length} de {C[x].piezas.length}</small></button>)}</div></div>
      <div className="td-ov" id="tdov"><p className="ocd">{desc}</p><div className={'ocg g' + j.piezas.length}>{j.piezas.map((i) => <button type="button" key={i} className={S.cat.piezas[i].c === 'carta' ? 'oc' : ''} aria-pressed={T.baja && T.sel === i} onClick={() => T.abajo(i)}><span className="pv"><Vis X={X} S={S} id={i} /></span><b>{cor(S.cat.piezas[i].n)}</b><small>{DS[S.cat.piezas[i].c]}</small></button>)}</div>
        <div className="oct">{f.length ? <Mon liga={liga} n={r.p} v={r.suma} /> : <b>La tienes completa.</b>}<span>{mal || (!f.length || S.anon ? '' : r.p <= T.pts ? 'Te quedarían ' + pts(T.pts - r.p) + '.' : 'Te faltan ' + pts(r.p - T.pts) + '.')}</span>{boton}</div></div></div></section>
  );
}

const NUM = ['', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis'];
const num0 = (n) => NUM[n] || String(n);
const diaEste = (t) => Math.floor((t - 18e6) / 864e5);
const dNum = (t) => new Intl.DateTimeFormat('es', { timeZone: 'America/New_York', day: 'numeric' }).format(new Date(t));
const cierraEn = (t) => { const d = Math.max(0, diaEste(t) - diaEste(Date.now())); return d > 1 ? 'Cierra en ' + d + ' días' : d ? 'Cierra mañana' : 'Cierra hoy'; };
const cuando = (t) => 'el ' + new Intl.DateTimeFormat('es', { timeZone: 'America/New_York', day: 'numeric', month: 'long' }).format(new Date(t)) + ' a las ' + horaEste(t) + ' del este';
const EDI = { CK6: 'Tu escudo en facetas de diamante, con tu número. La 1 es del campeón de la temporada.', A8: 'Un aro de prisma con corona y tu número de serie.', C5: 'Un halo de prisma y el sello «T1», con tu número.' };
/** Las ediciones numeradas y lo que se va con su fecha: se dibuja lo que el catálogo tenga hoy */
export function SeVan({ T }) {
  const { S, X, liga, tengo, movil } = T, c = S.cat, P = c.piezas, ahora = Date.now();
  const eds = Object.keys(c.ediciones || {}).filter((i) => P[i] && ahora < c.ediciones[i].cierra).sort((a, b) => c.ediciones[a].venta - c.ediciones[b].venta);
  const nav = Object.keys(P).filter((i) => tiene(P[i], 'nav') && !tiene(P[i], 'pronto') && !tiene(P[i], 'inc') && !fueraNav(c, i, ahora));
  const nav6 = ['D7', 'C16', 'N7', 'A9', 'FP7', 'FR6'].filter((i) => nav.includes(i)).concat(nav.filter((i) => ['D7', 'C16', 'N7', 'A9', 'FP7', 'FR6'].indexOf(i) < 0));
  const [ed, setEd] = useState(''), [ver, setVer] = useState('');
  if (!eds.length && !nav.length) return null;
  const id = eds.includes(ed) && movil ? ed : eds[0], e = id && c.ediciones[id], otras = eds.filter((i) => i !== id), inc = (i) => Object.keys(P).filter((x) => P[x].g === i && tiene(P[x], 'inc'));
  const nadie = (x) => (!(x.duenos || []).length ? 'Nadie la tiene todavía.' : '');
  const estado = (i) => { const n = quedan(S, i); return abreLuego(S, i) ? <><b>{'Abre ' + cuando(c.ediciones[i].venta)}</b>. {nadie(c.ediciones[i])}</> : <><b>{cierraEn(c.ediciones[i].cierra)}</b>, {cuando(c.ediciones[i].cierra)}. {n ? nadie(c.ediciones[i]) || (n === 1 ? 'Queda una.' : 'Quedan ' + n + '.') : 'Se agotó.'}</>; };
  const boton = (i) => { const a = accion(T, i); return <>{a.b}{T.mal && T.mal[0] === i ? <p role="alert">{T.mal[1]}</p> : null}</>; };
  let edh = null;
  if (id && movil) {
    const V = inc(id), o = V.includes(ver) ? ver : id;
    edh = (
      <div className="td-ed" id="tded"><h2 className="gr">Sólo hay {e.copias} de cada una</h2><p>Cada copia lleva su número y no se vuelve a hacer. Toca una para verla.</p>
        <div className="edq" role="group" aria-label="Las ediciones">{eds.map((i) => <button type="button" key={i} aria-pressed={i === id} onClick={() => { setEd(i); setVer(''); }}><Vis X={X} S={S} id={i} /><span><span className="gr">{P[i].n.split(' ')[0]}</span>{abreLuego(S, i) ? 'Abre el ' + dNum(c.ediciones[i].venta) : 'Abierta'}</span></button>)}</div>
        <div className="edm"><div className="edg"><Vis X={X} S={S} id={o} /></div><div><h3 className="gr">{P[id].n}</h3><p><b>{donde(P[id]).replace(/^En t/, 'T')}.</b> {EDI[id] || tarj(P[id].d)}</p><Mon liga={liga} n={precioIt(S, id)} /><p>{estado(id)}</p></div>
          {V.length ? <div className="edx"><b>Trae {num0(V.length)} versiones más, sin pagar aparte:</b><div role="group" aria-label="Versiones">{[id, ...V].map((i) => <button type="button" key={i} aria-pressed={i === o} onClick={() => setVer(i)}><Vis X={X} S={S} id={i} /><span>{i === id ? 'Original' : P[i].n.split(' · ')[1]}</span></button>)}</div></div>
            : <div className="edx"><b>{quedan(S, id) === e.copias - 1 ? 'Quedan las ' + e.copias + ' copias. La 1 está guardada para el campeón:' : 'Las que tienen dueño salen apagadas. La 1 es del campeón:'}</b><ol className="edn1" aria-hidden="true">{Array.from({ length: e.copias }, (_, i) => <li key={i} className="gr" style={(e.duenos || []).some((x) => x[0] === i + 1) ? { opacity: 0.35 } : undefined}>{i + 1}</li>)}</ol></div>}
          {boton(id)}</div></div>
    );
  } else if (id) {
    edh = (
      <div className="td-ed" id="tded"><div className="edv"><Vis X={X} S={S} id={id} /></div><div className="edt"><span className="gr">{e.copias} copias</span><h2 className="gr">{P[id].n}</h2><p>{'Para ' + donde(P[id]).replace(/^En t/, 't')}. Cada una lleva su número y no se vuelve a hacer nunca. La número 1 es del campeón de la temporada.</p>
        <Mon liga={liga} n={precioIt(S, id)} /><p className="edc">{estado(id)}</p>{boton(id)}
        {otras.length ? <div className="ed2"><b>{abreLuego(S, otras[0]) ? 'El ' + dNum(c.ediciones[otras[0]].venta) + (otras.length > 1 ? ' abren ' + num0(otras.length) + ' más' : ' abre una más') : 'También abiertas'}, también de {c.ediciones[otras[0]].copias}:</b>{otras.map((i) => <button type="button" key={i} aria-pressed={T.baja && T.sel === i} onClick={() => T.abajo(i)}><Vis X={X} S={S} id={i} /><span>{P[i].n}{inc(i).length ? <small className="edn" style={{ display: 'block', fontSize: 16, fontWeight: 500, lineHeight: 1.2, marginTop: 4 }}>{inc(i).length} versiones gratis</small> : null}</span></button>)}</div> : null}</div></div>
    );
  }
  return (
    <section className="td-an" id="tdan" aria-labelledby="tda1"><div className="an td-ag" style={edh && nav.length ? undefined : { gridTemplateColumns: 'minmax(0,1fr)' }}>{edh}
      {nav.length ? <div className="td-na"><h2 className="gr" id="tda1">Se van con el año</h2><p>Lo de Navidad se va {c.navidad ? hastaDia(c.navidad.hasta - 1000) + ' a medianoche' : 'pronto'}. Lo que compres se queda contigo.</p><Fila movil={movil}><div className="td-nl" id="tdnl">{nav6.slice(0, 6).map((i) => <Tile key={i} T={T} id={i} z toca={T.abajo} />)}</div></Fila></div> : <h2 className="ocu" id="tda1">Ediciones numeradas</h2>}</div></section>
  );
}

/** Lo de Premium: el descuento y las piezas que sólo compra quien lo tiene */
export function ConPremium({ T, conTag }) {
  const { S, X, liga, ir } = T, c = S.cat, P = c.piezas, orden = ['C3', 'A6', 'D5', 'N5'];
  const L = Object.keys(P).filter((i) => tiene(P[i], 'prem') && !['inc', 'pronto'].some((x) => tiene(P[i], x)) && !P[i].g && !fueraNav(c, i, Date.now())).sort((a, b) => (orden.indexOf(a) + 1 || 9) - (orden.indexOf(b) + 1 || 9)).slice(0, 4);
  return (
    <section className="td-pr" id="tdpr" aria-labelledby="tdp1"><div className="an td-rg"><div><img src={liga.d.r2 + '/web/k-insignia-premium.webp'} alt="" width="104" height="104" loading="lazy" /><h2 className="gr" id="tdp1">Con Premium</h2>
      <p id="tdpt">{S.yo.prem ? 'Ya lo tienes: ' : ''}<b>{menos(c.desc.prem)}</b> menos en cada pieza, <b>{menos(c.desc.col_prem)}</b> en las colecciones{L.length ? S.yo.prem ? <>, y estas {num0(L.length)} son sólo para ti</> : <>, y {num0(L.length)} piezas que nadie más puede comprar</> : null}.</p>
      {conTag ? <p className="tg5"><b>Y tu propio tag.</b> Tu AKA dibujado en un estilo que nadie más tiene. No se regala, y puedes pedir uno nuevo cada mes.</p> : null}
      <div className="tg6">{conTag ? <Bt t="v" onClick={() => ir('tag')}>Pide tu tag</Bt> : null}<button type="button" className="bt k" onClick={abrirPremium}>{S.yo.prem ? 'Ver tu Premium' : 'Ver Premium'}</button></div></div>
      {L.length ? <Fila movil={T.movil}><div className="td-rl" id="tdrl">{L.map((i) => <button type="button" key={i} aria-pressed={T.baja && T.sel === i} onClick={() => T.abajo(i)}><span className="pv"><Vis X={X} S={S} id={i} /></span><b className="gr">{P[i].n}</b><span>{donde(P[i])}</span>{T.tengo.has(i) ? <em>Es tuya</em> : <Mon liga={liga} n={pre(T, i)} v={base(S, i)} />}</button>)}</div></Fila> : null}</div></section>
  );
}

/** «Y para esto también»: lo demás que se paga con Puntos. En el teléfono, también la ropa. Cada fila se apaga si hoy no existe */
export function Tambien({ T, dc, abrir, vhi, setVhi }) {
  const { S, liga, movil, ir } = T, D = liga.d.tienda, top = D ? recompensas(liga)[0] : null, ft = top ? liga.fila(top[0]) : null, g = (n) => <img src={liga.d.r2 + '/web/' + n + '.webp'} alt="" loading="lazy" />;
  const serv = Object.keys(S.cat.piezas).find((i) => S.cat.piezas[i].c === 'serv' && !tiene(S.cat.piezas[i], 'pronto'));
  const hoy = top ? ' Hoy ' + limpio(top[0]) + ' vale ' + pts(top[1]) + '.' : '', mias = promosMias(liga, dc).length;
  /* eslint-disable react/jsx-key */
  const O = [
    D && typeof W.ponerPrecio === 'function' ? [ft ? <Cara k={ft.k} n={top[0]} t={0} /> : <span className="gr ak">?</span>, 'Ponle precio a alguien', (movil ? 'El primero que le gane se los lleva.' : 'Pones puntos sobre un rapero. El primero que le gane en un evento se los lleva.') + hoy, 'Desde ' + pts(D.min), 'Elegir a quién', () => abrir('precio')] : null,
    movil ? [g('ia-callejon'), 'Un tema para la página', 'Un lugar entero: fondo, colores y botones en todas las páginas. Se paga una vez.', '4.000', 'Elegir tema', () => abrirTemas()] : null,
    movil ? [g('h-tema'), 'Tu tema, otra semana', 'Compartirlo es gratis y dura siete días. Esto suma otros siete.', '2.500', 'Dejarlo otra semana', () => abrir('promo')] : [g('a3-crew'), 'Funda tu crew', 'Tu equipo, con su escudo, su lema y hasta 20 raperos.', '2.500', 'Fundarla', () => ir('crews')],
    movil ? [g('a3-crew'), 'Funda tu crew', 'Con su escudo, su lema y hasta 20 raperos.', '2.500', 'Fundarla', () => ir('crews')] : [g('h-tema'), 'Tu tema, una semana más', 'Lo que compartes sale gratis siete días. Esto lo deja otros siete.' + (mias ? ' Tienes ' + pl(mias, 'tema') + ' en la página.' : ''), '2.500', 'Dejarlo otra semana', () => abrir('promo')],
    serv ? [<span className="gr ak">AKA</span>, 'Cámbiate el AKA', movil ? 'En tu tarjeta, los rankings y las llaves. Tus puntos siguen.' : 'Tu nombre nuevo en la tarjeta, los rankings y las llaves. Tus puntos y tu historia siguen contigo.', pts(precioIt(S, serv)), 'Cambiármelo', () => abrir('aka', serv)] : null,
  ].filter(Boolean);
  if (movil && O.length > 1 && O[1][1] === 'Un tema para la página') O.unshift(O.splice(1, 1)[0]);   // en el teléfono el tema va primero, como en la maqueta
  /* eslint-enable react/jsx-key */
  const ropa = movil ? Object.keys(ROPA_REAL).map((sv) => [sv, ROPA_REAL[sv], ((liga.svs || {})[sv] || {}).sigla || sv]) : [];
  return (
    <section className="td-ot" id="tdot" aria-labelledby="tdt1"><div className="an"><h2 className="gr" id="tdt1">Y para esto también</h2><ul id="tdol2">
      {O.map(([i, t, d, p, b, f]) => <li key={t}>{i}<div><h3 className="gr">{t}</h3><p>{d}</p></div><Mon liga={liga} n={p} /><Lk onClick={f}>{b}</Lk></li>)}
      {ropa.map(([sv, r, s]) => <li key={sv}><img className="lim" src={sv === 'FFA' ? liga.d.r2 + '/web/camiseta-ffa-limpia.webp' : r.foto} alt="" loading="lazy" /><div><h3 className="gr">La camiseta de {s}</h3><p>De verdad. La vende la gente de {s} y no se paga con puntos.</p></div><span className="td-mo"><b className="gr">{String(r.precio).replace(/\s*\$$/, ' dólares')}</b></span><a className="lk" href={r.link} target="_blank" rel="noopener">Comprarla</a></li>)}
      {movil ? <li><img className="lim" src={liga.d.r2 + '/web/gorra-ul.webp'} alt="" loading="lazy" /><div><h3 className="gr">Gorra Under Legends</h3><p>Todavía no está a la venta.</p></div><span className="td-mo"><b className="gr">Pronto</b></span><Gorra dc={dc} corto /></li> : null}
      {movil ? <li><Cara k={(dc && dc.clave) || ''} n={(dc && dc.n) || ''} t={68} className="hi7" /><div><h3 className="gr">Sal en las historias</h3><p>Tu cara de primero en el lobby de todos, 24 horas.</p></div><Mon liga={liga} n="4.000" /><button type="button" className="lk" aria-expanded={vhi} onClick={() => setVhi(!vhi)}>{vhi ? 'Cerrar' : 'Elegir qué muestra'}</button></li> : null}
    </ul></div></section>
  );
}

/** «Avísame cuando salga»: queda en tu cuenta y te llega a la campana y al celular */
function Gorra({ dc, corto }) {
  const E = useExtras(dc), si = !!(E && E.quiere.includes('gorra')), [m, setM] = useState('');
  const toca = () => { if (!dc) { if (W.urlLogin) location.href = W.urlLogin('t'); return; } extra({ quiere: 'gorra', si: !si }).then((j) => setM(j && j.ok ? '' : errExtra(j))); };
  return <button type="button" className="lk" aria-pressed={si} onClick={toca}>{m || (si ? (corto ? 'Te avisamos' : 'Te avisamos cuando salga') : corto ? 'Avísame' : 'Avísame cuando salga')}</button>;
}
const HS = { carta: ['Tu tarjeta', 'Mira mi tarjeta'], tema: ['Tu tema', 'Escucha mi tema'], rival: ['Busco rival', '¿Quién se anima?'] };
/** «Sal en las historias»: tu círculo de primero en el Lobby de todos, 24 horas */
export function SalHistorias({ T, dc, vhi, ini }) {
  usarCss('n-hv', hv);
  const { liga, movil } = T, E = useExtras(dc), [q, setQ] = useState(ini ? 'tema' : 'carta'), [seguro, setSeguro] = useState(false), [m, setM] = useState('');
  const w = liga.d.r2 + '/web/', k = (dc && dc.clave) || '', yo = liga.yo || {}, n = limpio(yo.n || (dc && dc.n) || 'Tú'), carta = k && liga.cartaDe(k), f = E && E.saldo != null ? 4000 - E.saldo : null, enMeta = !!(T.mg && T.mg.k === 'h');
  if (movil && !vhi) return null;
  const otros = (liga.d.tabla || []).filter((x) => x.k !== k).slice(0, 2), svs = ['FRZ', 'DRA', 'SR'];
  const sale = () => { if (!seguro) { setSeguro(true); return; } setSeguro(false); extra({ historia: q }).then((j) => { if (j && j.ok && enMeta) T.setMg(null); setM(j && j.ok ? '' : errExtra(j)); }); };
  return (
    <section className="td-hi" aria-labelledby="tdt0"><div className="an td-hh" id="tdhi">
      <div className="hv"><img className="hvf" src={w + 'h-' + q + '.webp'} alt="" loading="lazy" /><span className="hvb" aria-hidden="true"><i /></span><p className="hvn"><Cara k={k} n={n} t={38} /><b>{n}</b></p><p className="gr hvt">{HS[q][1]}</p>{q === 'carta' && carta ? <Tarjeta k={k} carta={carta} chica /> : null}</div>
      <div className="hd"><ul className="hc" aria-hidden="true"><li className="hyo"><span><Cara k={k} n={n} t={64} /></span><b>{n}</b></li>
        {otros.map((x) => <li key={x.k}><span><Cara k={x.k} n={x.n} t={64} /></span><b>{limpio(x.n)}</b></li>)}<li><span><img src="/ul-192.webp" alt="" /></span><b>La Liga</b></li>
        {svs.filter((s) => (liga.svs || {})[s]).map((s) => <li key={s}><span><img src={liga.logo(s)} alt="" /></span><b>{siglaDe(s)}</b></li>)}</ul>
        <h2 className="gr" id="tdt0">Sal en las historias</h2><p>Un círculo con tu cara, de primero en el lobby de todos, durante 24 horas. {q === 'tema' ? 'Y tu tema sale en la ventana del inicio.' : 'Tú eliges qué muestra.'}</p>
        <div className="hq" role="group" aria-label="Qué muestra tu historia">{Object.keys(HS).map((x) => <button type="button" key={x} aria-pressed={x === q} onClick={() => { setQ(x); setSeguro(false); }}>{HS[x][0]}</button>)}</div>
        <div className="hp"><Mon liga={liga} n="4.000" />{!dc ? <Bt t="v" onClick={() => { if (W.urlLogin) location.href = W.urlLogin('t'); }}>Entra para salir</Bt> : E && E.historia ? <b className="hok">Ya estás en las historias</b>
          : f > 0 ? <Bt t="k2" hecho={enMeta} aria-pressed={enMeta} onClick={() => T.setMg(enMeta ? null : { k: 'h', n: 'Salir en las historias' })}>{enMeta ? 'Es tu meta' : 'Ponla de meta'}</Bt> : <Bt t={seguro ? 'v' : ''} onClick={sale} disabled={!E}>{seguro ? 'Sí, quiero salir' : 'Quiero salir'}</Bt>}
          <span role="status">{m || (!dc ? 'Al entrar arrancas con 5.000 puntos.' : E && E.historia ? 'Hasta ' + new Date(E.historia.hasta).toLocaleString('es', { weekday: 'long', hour: 'numeric', minute: '2-digit', hour12: true }).replace(/\.$/, '') + '.' : f == null ? '' : f > 0 ? 'Te faltan ' + pts(f) + '.' : 'Te quedarían ' + pts(-f) + '.')}</span></div></div>
    </div></section>
  );
}

/** La ropa de verdad */
export function Ropa({ T }) {
  const { liga } = T, L = Object.keys(ROPA_REAL).map((sv) => [sv, ROPA_REAL[sv], ((liga.svs || {})[sv] || {}).sigla || sv]);
  if (!L.length) return null;
  return (
    <section className="td-ro" id="tdro" aria-labelledby="tdr1"><div className="an td-rp">
      {L.map(([sv, r, s], i) => <div className="td-r1" key={sv}>{sv === 'FFA' ? <img src={liga.d.r2 + '/web/camiseta-ffa-limpia.webp'} alt={'La camiseta de ' + s} loading="lazy" /> : <Foto src={r.foto} alt={'La camiseta de ' + s} />}<div><h2 className="gr" id={i ? undefined : 'tdr1'}>La camiseta de {s}</h2><p>Una camiseta de verdad: cuesta <b>{String(r.precio).replace(/\s*\$$/, ' dólares')}</b> y la vende la gente de {s} en su servidor. No se paga con puntos.</p><a className="bt n" href={r.link} target="_blank" rel="noopener">Comprársela a {s}</a></div></div>)}
      <div className="td-r2"><img src={liga.d.r2 + '/web/gorra-ul.webp'} alt="La gorra de Under Legends" loading="lazy" /><div><h3 className="gr">Gorra de Under Legends</h3><p>Todavía no está a la venta.</p><Gorra dc={quienMira().dc} /></div></div></div></section>
  );
}

/** «Lo que todos preguntan». `n`: la elegida; en el teléfono se abre y se cierra en su sitio */
export function Preguntas({ T, lista, n, setN }) {
  const { movil } = T, [ab, setAb] = useState(false), i = Math.min(n, lista.length - 1), a = lista[i];
  const R = <div className="td-fr" id="tdfr" role="status"><h3 className="gr">{a[0]}</h3>{a[1]}</div>;
  return (
    <section className="td-pf" id="tdpf" aria-labelledby="tdf1"><div className="an td-fg"><div><h2 className="gr" id="tdf1">Lo que todos preguntan</h2><div className="td-fq" id="tdfq" role="group" aria-label="Preguntas">
      {lista.map((x, k) => [<button type="button" key={x[0]} aria-pressed={movil ? ab && k === i : k === i} aria-expanded={movil ? ab && k === i : undefined} onClick={() => { if (movil && ab && k === i) setAb(false); else { setAb(true); setN(k); } }}>{x[0]}</button>, movil && ab && k === i ? <div key="r" className="td-fr" id="tdfr" role="status">{a[1]}</div> : null])}</div></div>{movil ? null : R}</div></section>
  );
}
