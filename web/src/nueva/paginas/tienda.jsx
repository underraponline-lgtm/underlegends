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
// ⚠️ Lo que no tiene ruta todavía no se dibuja: salir en las historias pagando y el aviso de la gorra.
// 🧥 TU COMBINACIÓN: cada pieza que tocas y no es tuya queda «probada» en su lugar (una por lugar). El renglón del panel
// dice cuántas llevas y el total, y abre la ventana que las compra juntas (`comprar-puesto`, como hoy).
// 🧩 LOS PREMIOS POR SEGUIR LAS REDES los dibuja `../redes_premio.jsx`: su lugar es `LugarRedes`, aquí abajo.
import { useEffect, useMemo, useRef, useState } from 'react';
import { usarCss } from '../../css.js';
import css from './tienda.css?inline';
import { quienMira } from '../../liga.js';
import { ranuraDe } from '../../puesto.js';
import { refrescarPases, usePases } from '../../pase.js';
import { armarX } from '../../tienda_vista.js';
import { abrirConEscenario, pedirDrops } from '../../drops.jsx';
import { sonar } from '../../sonidos.js';
import { Boton, Cara, Vacio, escena } from '../piezas.jsx';
import { RedesPremio, useRedesPremio } from '../redes_premio.jsx';
import { Catalogo, Llevan, Panel } from './tienda_catalogo.jsx';
import { Colecciones, ConPremium, Preguntas, Ropa, SeVan, Tambien } from './tienda_abajo.jsx';
import { HojaAka, HojaCombo, HojaComprar, HojaDeshacer, HojaPrecio, HojaPromo, HojaRegalar } from './tienda_hojas.jsx';
import { Arte, Moneda, Precio, Puertas, W, accionTienda, colorRz, entrar, errorTienda, esGratis, hastaDia, medianocheEste, pl, precioIt, pts, reloj, seCombina, seVende, sorpresas, totalCombo,
  useArte, useFotosVivas, useSegundo, useTienda } from './tienda_util.jsx';
import { tagPropio } from './cuenta_util.jsx';

/** 🧩 El lugar de los premios por seguir las redes: la ventana y sus datos son de `../redes_premio.jsx`. Apagado, no se dibuja */
function LugarRedes({ ir }) {
  const d = useRedesPremio();
  const [abierta, setAbierta] = useState(false);
  if (!d || !d.on) return null;
  return (
    <div className="td-dd td-rd"><span className="td-ak td-gr" aria-hidden="true">Redes</span><div><h3 className="td-gr">Sigue las redes</h3><p>Hay premios por seguirlas.</p></div>
      <Boton tono="b" chico onClick={() => setAbierta(true)}>Ver los premios</Boton>
      <RedesPremio abierta={abierta} alCerrar={() => setAbierta(false)} ir={ir} /></div>
  );
}

const CINTAS = ['#8f3df0', '#ffb020', '#ff7a1a', '#1e8fe8', '#f0428f', '#f6f6f6', '#c8232c', '#2a3fd0'];

/** Las sorpresas de hoy: se destapan gratis. Lo que sale ya es tuyo (una pieza, Puntos o un Drop) o es una oferta con descuento, que se compra confirmando */
function Sorpresas({ S, X, G, abriendo, destapar, comprar, ir }) {
  const ahora = useSegundo();
  const cat = S.cat;
  return (
    <div className="td-so">
      <div className="td-tt"><div><h2 className="td-gr">{G.n === 1 ? 'La sorpresa de hoy' : 'Las ' + G.n + ' sorpresas de hoy'}</h2><p>Destápalas gratis. Casi todas traen descuento.</p></div>
        <div className="td-re"><b className="td-gr" aria-hidden="true">{reloj(medianocheEste(ahora) - ahora)}</b><span>para que cambien</span></div></div>
      <div className="td-fu" role="group" aria-label="Las sorpresas de hoy">
        {Array.from({ length: G.n }, (_, i) => {
          const of = G.ab[i];
          const c = CINTAS[i % CINTAS.length];
          if (!of) {
            return <button key={i} type="button" className={'td-f0' + (abriendo === i ? ' td-va' : '')} style={{ '--c': c }} disabled={abriendo != null} onClick={() => destapar(i)} aria-label={'Destapar la sorpresa ' + (i + 1)}>
              <b className="td-gr" aria-hidden="true">{i + 1}</b><span>{abriendo === i ? 'Abriendo…' : 'Destapar'}</span></button>;
          }
          const p = of.p ? cat.piezas[of.p] : null;
          if (of.k === 'pdt') return <div key={i} className="td-f1"><Moneda /><b className="td-gr">+{pts(of.n)}</b><span>Puntos, ya sumados</span></div>;
          if (of.k === 'drop') return <div key={i} className="td-f1"><b className="td-gr">Un Drop</b><button type="button" className="td-lk" onClick={() => ir('pase/drops')}>Abrirlo</button></div>;
          if (!p) return <div key={i} className="td-f1"><span>Ya la destapaste</span></div>;
          return (
            <div key={i} className="td-f1" style={{ '--c': colorRz(p.r) }}>
              <Arte X={X} S={S} id={of.p} />
              <b className="td-cn">{p.n}</b>
              {of.k === 'gratis' ? <span className="td-tu">Gratis: ya es tuya</span>
                : of.usado ? <span className="td-tu">Tuya</span>
                  : <><Precio n={of.precio} antes={of.base} /><button type="button" className="td-lk" onClick={() => comprar(i, of)}>Comprar con {of.desc} % menos</button></>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function Tienda({ liga, ir }) {
  usarCss('n-tienda', css);
  const dc = quienMira().dc;
  const k = (liga.yo && liga.yo.k) || (dc && dc.clave) || '';
  const [S, pedir, reintentar] = useTienda(dc);
  const A = useArte(S && S.ok ? S.arte_v : '', !!(S && S.anon));
  const pub = usePases();
  const raiz = useRef(null);
  useFotosVivas(raiz);
  const [sel, setSel] = useState('');
  const [hoja, setHoja] = useState(null);   // { tipo: 'comprar' | 'regalar' | 'deshacer' | 'precio' | 'promo' | 'aka', … }
  const [ocupado, setOcupado] = useState('');
  const [aviso, setAviso] = useState('');
  const [loc, setLoc] = useState({});        // las sorpresas recién destapadas: { día: { i: oferta } }
  const [abriendo, setAbriendo] = useState(null);
  const [dropVa, setDropVa] = useState(false);
  const [conTag, setConTag] = useState(false);
  const [prob, setProb] = useState({});      // tu combinación: { lugar: pieza que te estás probando }
  useEffect(() => { document.title = 'Tienda · Under Legends'; }, []);
  useEffect(() => { let vivo = true; if (dc) tagPropio().then((j) => { if (vivo && j && j.on) setConTag(true); }); return () => { vivo = false; }; }, [dc && dc.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const lista = S && S.ok && S.cat && S.yo && (S.abierta || S.ensayo);
  const X = useMemo(() => (lista && A ? armarX(liga, dc, k, A.p, S.cat.piezas) : null), [lista, A, liga, k]); // eslint-disable-line react-hooks/exhaustive-deps
  const llevan = useMemo(() => {
    const m = {};
    Object.keys((pub && pub.tp) || {}).forEach((kk) => { [...new Set(Object.values(pub.tp[kk] || {}))].forEach((id) => { (m[id] = m[id] || []).push(kk); }); });
    return m;
  }, [pub]);
  // la primera pieza a la vista: la más llevada de las que se venden
  const primera = useMemo(() => {
    if (!lista) return '';
    const t = Date.now();
    const ids = Object.keys(S.cat.piezas).filter((id) => seVende(S, id, t) && S.cat.piezas[id].c === 'carta');
    return ids.sort((a, b) => (llevan[b] || []).length - (llevan[a] || []).length || S.cat.piezas[a].r - S.cat.piezas[b].r)[0] || '';
  }, [lista && S.cat, llevan]); // eslint-disable-line react-hooks/exhaustive-deps
  const saldo = lista && !S.anon ? S.yo.saldo : null;

  if (!S) return <main className="td-pag" ref={raiz}><Puertas aqui="tienda" ir={ir} /><div className="td-an td-esp" role="status"><p className="td-gr">Cargando la Tienda…</p></div></main>;
  if (!lista) {
    return (
      <main className="td-pag" ref={raiz}><Puertas aqui="tienda" ir={ir} /><div className="td-an td-esp">
        {S.ok ? <Vacio titulo="La Tienda está cerrada" texto="Vuelve en un rato: cuando abra, aquí están las piezas para tu tarjeta, tu foto y tu perfil." />
          : <Vacio titulo="No pude cargar la Tienda" texto="El servidor no contestó, o no hay conexión." boton={{ texto: 'Probar de nuevo', onClick: reintentar }} />}
      </div></main>
    );
  }

  const cat = S.cat, yo = S.yo, ahora = Date.now();
  const elegida = sel && cat.piezas[sel] ? sel : primera;
  const G = sorpresas(S, loc);
  const tengo = new Set(yo.inv.map((x) => x.p));
  const gratis = Object.keys(cat.gratis || {}).filter((id) => cat.piezas[id] && esGratis(cat, id, ahora) && !tengo.has(id));
  const meta = yo.deseos.filter((id) => cat.piezas[id] && !tengo.has(id))[0] || '';
  const precioMeta = meta ? precioIt(S, meta) : 0;

  // la combinación: sólo lo que hoy se puede comprar y todavía no es tuyo
  const comboIds = Object.keys(prob).map((r) => prob[r]).filter((id) => seCombina(S, id, ahora, tengo));
  const combo = S.anon ? null : { n: comboIds.length, total: totalCombo(S, comboIds, tengo).total };
  const elegir = (id, bajar) => {
    setSel(id); setAviso('');
    if (seCombina(S, id, Date.now(), tengo)) setProb((m) => Object.assign({}, m, { [ranuraDe(cat.piezas[id])]: id }));
    if (bajar) { const el = raiz.current && raiz.current.querySelector('#td-catalogo'); if (el && W.innerWidth > 740) el.scrollIntoView({ block: 'start' }); }
  };
  const despues = (j, ok) => { if (ok || (j && j.error === 'saldo')) pedir(); };
  const hacer = async (que, id) => {
    setAviso('');
    if (que === 'entrar' || (S.anon && que !== 'perfil' && que !== 'premium')) { entrar(); return; }
    if (que === 'perfil') { ir('r/' + encodeURIComponent(id)); return; }
    if (que === 'premium') { ir('pase/premium'); return; }
    if (que === 'comprar') { setHoja({ tipo: 'comprar', que: { tipo: 'pieza', id } }); return; }
    if (que === 'comprar-col') { setHoja({ tipo: 'comprar', que: { tipo: 'col', id } }); return; }
    if (que === 'regalar') { setHoja({ tipo: 'regalar', que: { tipo: 'pieza', id } }); return; }
    if (que === 'deshacer') { setHoja({ tipo: 'deshacer', id }); return; }
    if (que === 'combo') { setHoja({ tipo: 'combo' }); return; }
    if (ocupado) return;
    const p = cat.piezas[id];
    setOcupado(id);
    const j = que === 'meta' ? await accionTienda({ accion: 'deseo', pieza: id, si: yo.deseos.indexOf(id) < 0 })
      : await accionTienda({ accion: 'poner', ranura: ranuraDe(p), pieza: que === 'poner' ? id : null });
    setOcupado('');
    if (!j.ok) { setAviso(errorTienda(j.error)); return; }
    if (que !== 'meta') refrescarPases();
    setAviso(que === 'meta' ? (yo.deseos.indexOf(id) < 0 ? 'Listo: ' + p.n + ' es tu meta.' : 'Ya no es tu meta.') : que === 'poner' ? 'Listo: te pusiste ' + p.n + '.' : 'Listo: te quitaste ' + p.n + '.');
    pedir();
  };
  const destapar = async (i) => {
    if (S.anon) { entrar(); return; }
    if (abriendo != null) return;
    setAbriendo(i); setAviso(''); sonar('sacude');
    const j = await accionTienda({ accion: 'regalo-abrir', i });
    setAbriendo(null);
    if (!j.ok) { setAviso(errorTienda(j.error)); return; }
    if (!j.ya) sonar('premio', j.oferta && j.oferta.k);
    setLoc((m) => Object.assign({}, m, { [G.dia]: Object.assign({}, m[G.dia], { [i]: j.oferta }) }));
    pedir();
    if (j.oferta && j.oferta.k === 'drop') { try { pedirDrops(); } catch (e) { /* se pone al día sola */ } }
  };
  const comprarSorpresa = (i, of) => setHoja({ tipo: 'comprar', que: { tipo: 'sorpresa', id: of.p, i, precio: of.precio, dia: G.dia } });
  const alComprar = (j, ok) => {
    despues(j, ok);
    const q = hoja && hoja.que;
    if (ok && q && q.tipo === 'sorpresa') setLoc((m) => Object.assign({}, m, { [q.dia]: Object.assign({}, m[q.dia], { [q.i]: Object.assign({}, G.ab[q.i], { usado: true }) }) }));
  };
  // el drop del día: lo cobra la Tienda y se abre con la animación de siempre
  const abrirDrop = async () => {
    if (S.anon) { entrar(); return; }
    if (dropVa) return;
    setDropVa(true); setAviso('');
    const j = await accionTienda({ accion: 'drop' });
    setDropVa(false);
    if (!j.ok) { setAviso(errorTienda(j.error)); if (j.error === 'ya') pedir(); return; }
    const item = { id: 'tdia', tipo: 'drop', min: 0, origen: 'tdia' };
    abrirConEscenario(raiz.current, item, () => Promise.resolve(j), () => { try { pedirDrops(); } catch (e) { /* sola */ } pedir(); }).catch(() => { setAviso('Tu drop ya se abrió: lo que trajo está en tus Puntos.'); pedir(); });
  };
  const regalo = async (r, si) => {
    if (ocupado) return;
    setOcupado('r' + r.id);
    const j = await accionTienda({ accion: 'regalo', id: r.id, si });
    setOcupado('');
    if (!j.ok) { setAviso(errorTienda(j.error)); return; }
    pedir();
  };
  const fondo = escena(liga, 'escena');
  const FAQ = [
    ['¿Cómo junto Puntos?', <p key="a">Compitiendo, entrando cada día, con las Tareas del Pase, ganándole a alguien que tenga precio y con los Drops. No suman a tu ranking ni a tu nivel: son sólo para gastar.</p>],
    ['¿Y si me arrepiento?', <p key="a">Tienes {cat.deshacer_h} horas para deshacer una compra, mientras no te hayas puesto la pieza, y una sola vez por pieza. Una colección comprada junta se deshace entera.</p>],
    ['¿Se me vence?', <p key="a">No. Lo que compras es tuyo para siempre. Si mejoramos el dibujo de algo que tienes, te llega la versión nueva sin pagar.</p>],
    ['¿Suben los precios?', <p key="a">Nunca. Y si uno baja, quien lo compró hace poco recibe la diferencia.</p>],
    ['¿Puedo regalar?', <p key="a">Sí: {pl(cat.regalos_semana, 'regalo')} por semana, a gente verificada. Quien lo recibe lo acepta o no; si no contesta en 14 días, te vuelven los Puntos. No se regalan las ediciones numeradas, lo de Premium ni el cambio de AKA.</p>],
    ['¿Es al azar?', <p key="a">Lo que compras, nunca: ves exactamente lo que te llevas. Las sorpresas del día y los Drops sí son al azar, y son gratis. Por ahí no salen lo de Premium ni las piezas numeradas, de Navidad, ganadas compitiendo o de países y servidores que no son los tuyos.</p>],
  ];
  return (
    <main className="td-pag" ref={raiz}>
      <Puertas aqui="tienda" ir={ir} saldo={saldo} />
      <section className="td-h" aria-labelledby="td-h1" style={fondo ? { '--td-fo': "url('" + fondo + "')" } : undefined}><div className="td-an td-hg">
        {elegida ? <Panel S={S} X={X} id={elegida} hacer={hacer} ocupado={ocupado} className="td-yh" compacto /> : <span />}
        <div className="td-de">
          <div className="td-dt"><h1 className="td-gr" id="td-h1">Tienda</h1>
            {S.anon ? <div className="td-pu"><p>Entra con tu cuenta para ver tus Puntos y comprar.</p><Boton tono="v" chico onClick={entrar}>Entrar</Boton></div> : (
              <div className="td-pu"><p className="td-ps"><b className="td-gr">{pts(yo.saldo)}</b><span>Puntos de Tienda{yo.prem ? ', con Premium' : ''}</span></p>
                {meta ? <div className="td-me"><p>Tu meta: <b>{cat.piezas[meta].n}</b></p><i aria-hidden="true"><i style={{ width: Math.min(100, Math.round((100 * yo.saldo) / Math.max(1, precioMeta))) + '%' }} /></i>
                  <p>{yo.saldo >= precioMeta ? <button type="button" className="td-lk" onClick={() => elegir(meta, true)}>Ya te alcanza: mírala</button> : 'Te faltan ' + pts(precioMeta - yo.saldo)}</p></div> : null}
              </div>
            )}
          </div>
          {aviso ? <p className="td-av" role="status">{aviso}</p> : null}
          {yo.regalos.length ? <ul className="td-rr">{yo.regalos.map((r) => (
            <li key={r.id}>{r.de ? <Cara k={r.de} n={r.dn} t={44} /> : null}<p><b>{r.dn || 'Alguien'}</b> te regaló {(r.piezas || []).map((id) => (cat.piezas[id] || {}).n).filter(Boolean).join(', ') || 'una pieza'}.{r.msg && r.msg !== 'Sin mensaje' ? ' «' + r.msg + '»' : ''}</p>
              <Boton tono="v" chico cargando={ocupado === 'r' + r.id} onClick={() => regalo(r, true)}>Aceptar</Boton><button type="button" className="td-lk" onClick={() => regalo(r, false)}>No, gracias</button></li>))}</ul> : null}
          {G.n ? <Sorpresas S={S} X={X} G={G} abriendo={abriendo} destapar={destapar} comprar={comprarSorpresa} ir={ir} /> : null}
          <div className="td-gr0">
            <div className="td-dd"><span className="td-dc" aria-hidden="true" /><div><h3 className="td-gr">Drop del día</h3><p>{yo.drop_hoy && yo.drop_hoy.ya ? 'Ya abriste el de hoy. Mañana hay otro.' : 'Un regalo gratis cada día.'}</p></div>
              {yo.drop_hoy && yo.drop_hoy.ya ? null : <Boton tono="v" chico cargando={dropVa} onClick={abrirDrop}>Abrir</Boton>}</div>
            {gratis.map((id) => (
              <div className="td-dd" key={id}><Arte X={X} S={S} id={id} /><div><h3 className="td-gr">{cat.piezas[id].n}</h3><p>Gratis hasta {hastaDia(cat.gratis[id].hasta)}.</p></div>
                <Boton tono="v" chico onClick={() => hacer('comprar', id)}>Lo quiero</Boton></div>))}
            <LugarRedes ir={ir} />
          </div>
        </div>
      </div></section>

      <Catalogo S={S} X={X} sel={elegida} elegir={elegir} hacer={hacer} ocupado={ocupado} llevan={llevan} combo={combo} />
      <Llevan liga={liga} S={S} X={X} pub={pub} elegir={elegir} hacer={hacer} />
      <Colecciones S={S} X={X} elegir={elegir} hacer={hacer} />
      <SeVan liga={liga} S={S} X={X} elegir={elegir} hacer={hacer} />
      <ConPremium S={S} X={X} elegir={elegir} ir={ir} conTag={conTag} />
      <Tambien liga={liga} dc={dc} S={S} ir={ir} abrir={(tipo, id) => { if (!dc && tipo !== 'precio') { entrar(); return; } setHoja({ tipo, id }); }} />
      <Ropa liga={liga} />
      <Preguntas lista={FAQ} />

      <HojaComprar S={S} X={X} que={hoja && hoja.tipo === 'comprar' ? hoja.que : null} alCerrar={() => setHoja(null)} alHacer={alComprar} />
      <HojaCombo S={S} X={X} ids={comboIds} abierta={!!(hoja && hoja.tipo === 'combo')} alCerrar={() => setHoja(null)} quitar={(id) => setProb((m) => { const o = {}; Object.keys(m).forEach((r) => { if (m[r] !== id) o[r] = m[r]; }); return o; })}
        alHacer={(j, ok) => { if (ok) setProb({}); despues(j, ok); }} />
      <HojaRegalar liga={liga} S={S} X={X} que={hoja && hoja.tipo === 'regalar' ? hoja.que : null} alCerrar={() => setHoja(null)} alHacer={despues} />
      <HojaDeshacer S={S} X={X} id={hoja && hoja.tipo === 'deshacer' ? hoja.id : ''} alCerrar={() => setHoja(null)} alHacer={despues} />
      <HojaPrecio liga={liga} dc={dc} abierta={!!(hoja && hoja.tipo === 'precio')} alCerrar={() => setHoja(null)} />
      <HojaPromo liga={liga} dc={dc} saldo={saldo} abierta={!!(hoja && hoja.tipo === 'promo')} alCerrar={() => setHoja(null)} alHacer={pedir} />
      <HojaAka S={S} id={hoja && hoja.tipo === 'aka' ? hoja.id : ''} alCerrar={() => setHoja(null)} alHacer={despues} />
    </main>
  );
}
