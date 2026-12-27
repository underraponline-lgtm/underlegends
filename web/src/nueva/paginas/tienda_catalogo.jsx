// El catálogo de la Tienda: la pieza que tocaste puesta en ti (con su precio y lo que te queda), las seis puertas de
// «dónde se ve», la grilla de a doce y «Así lo llevan ellos».
//
// ⚠️ LO QUE YA TIENES SE VE COMO TUYO, NO SE VENDE: en vez del precio dice «Tuya», y el panel ofrece ponértela o quitártela.
// ⚠️ Probar es mirar: tocar una pieza no compra ni guarda nada. Comprar abre la ventana de confirmar (tienda_hojas.jsx).
import { useEffect, useMemo, useState } from 'react';
import { limpio } from '../../liga.js';
import { ranuraDe } from '../../puesto.js';
import { Boton, Cara } from '../piezas.jsx';
import { Alcanza } from './tienda_hojas.jsx';
import { Arte, LUGARES, Precio, compraDe, donde, esGratis, fueraNav, pl, precioIt, pts, quedan, rzTexto, sePone, seVende, tiene } from './tienda_util.jsx';

const POR_HOJA = 12;

/**
 * La pieza elegida, puesta en ti: qué es, dónde se ve, su rareza, lo que cuesta y lo que te quedaría.
 * `hacer(que, id)`: `'comprar'`, `'regalar'`, `'poner'`, `'quitar'`, `'deshacer'`, `'meta'`, `'entrar'`.
 */
export function Panel({ S, X, id, hacer, ocupado, className, compacto, combo }) {
  const p = id ? S.cat.piezas[id] : null;
  if (!p) return null;
  const yo = S.yo, ahora = Date.now();
  const fila = yo.inv.find((x) => x.p === id);
  const mia = !!fila;
  const puesta = mia && yo.puesto[ranuraDe(p)] === id;
  const base = compraDe(S, id);
  const esNum = tiene(p, 'num'), esPrem = tiene(p, 'prem');
  const ed = esNum ? (S.cat.ediciones || {})[id] : null;
  const precio = precioIt(S, base);
  const cerrada = !mia && (!!fueraNav(S.cat, base, ahora) || tiene(p, 'pronto') || (ed && (ahora < ed.venta || (ed.cierra && ahora >= ed.cierra) || !quedan(S, id))));
  const soloPrem = !mia && esPrem && !yo.prem;
  const enMeta = yo.deseos.indexOf(id) >= 0;
  const seRegala = !esNum && !esPrem && p.c !== 'serv' && !tiene(p, 'inc') && !esGratis(S.cat, id, ahora);
  return (
    <div className={'td-yo' + (className ? ' ' + className : '')}>
      <Arte X={X} S={S} id={id} className="td-yv" />
      <div className="td-yt">
        <h3 className="td-gr">{p.n}</h3>
        <p className="td-yd"><i aria-hidden="true" style={{ background: 'var(--v)' }} />{donde(p)}. {rzTexto(p.r)}.</p>
        {p.d && !compacto ? <p className="td-ys">{p.d}</p> : null}
        {mia ? (
          <>
            <p className="td-tuya td-gr">{puesta ? 'Tuya, y la llevas puesta' : 'Ya es tuya'}{yo.numeros[id] ? ', la número ' + yo.numeros[id] : ''}</p>
            <div className="td-yb">
              {sePone(p) ? <Boton tono={puesta ? 'n' : 'v'} chico cargando={ocupado === id} onClick={() => hacer(puesta ? 'quitar' : 'poner', id)}>{puesta ? 'Quitármela' : 'Ponérmela'}</Boton> : null}
              {fila.deshacer ? <button type="button" className="td-lk" onClick={() => hacer('deshacer', id)}>Deshacer la compra</button> : null}
            </div>
          </>
        ) : soloPrem ? (
          <>
            <p className="td-tuya td-gr">Sólo con Premium</p>
            <div className="td-yb"><button type="button" className="td-lk" onClick={() => hacer('premium', id)}>Ver cómo se consigue</button></div>
          </>
        ) : cerrada ? <p className="td-tuya td-gr">{ed && ahora < ed.venta ? 'Todavía no se vende' : ed && !quedan(S, id) ? 'Se agotó' : 'Ya no se vende'}</p> : (
          <>
            <Precio n={precio} antes={yo.prem && !esNum ? S.cat.precios[S.cat.piezas[base].r] : 0} className="td-yp" />
            {base !== id ? <p className="td-al">Viene gratis con {S.cat.piezas[base].n}.</p> : null}
            {S.anon ? <p className="td-al">Entra con tu cuenta para comprarla.</p> : <Alcanza saldo={yo.saldo} precio={precio} />}
            <div className="td-yb">
              {S.anon ? <Boton tono="v" chico onClick={() => hacer('entrar', id)}>Entrar</Boton>
                : precio > yo.saldo ? <Boton tono="b" chico cargando={ocupado === id} onClick={() => hacer('meta', id)}>{enMeta ? 'Quitar de mi meta' : 'Ponla de meta'}</Boton>
                  : <Boton tono="m" chico onClick={() => hacer('comprar', base)}>{precio > 0 ? 'Comprar' : 'La quiero'}</Boton>}
              {!S.anon && seRegala ? <button type="button" className="td-lk" onClick={() => hacer('regalar', id)}>Regalar</button> : null}
            </div>
          </>
        )}
      </div>
      {combo ? (
        <button type="button" className="td-cb" disabled={!combo.n} onClick={() => hacer('combo')}>
          <span><b>Tu combinación:</b> {combo.n ? pl(combo.n, 'pieza') : 'toca piezas de lugares distintos y cómpralas juntas'}</span>
          {combo.n ? <><Precio n={combo.total} /><em>Ver</em></> : null}
        </button>
      ) : null}
    </div>
  );
}

/** Una pieza en una grilla: su dibujo con lo tuyo, su nombre y su precio (o «Tuya») */
export function Celda({ S, X, id, sel, alTocar, tengo, sub }) {
  const p = S.cat.piezas[id];
  if (!p) return null;
  const mia = tengo.has(id);
  const gratis = esGratis(S.cat, id, Date.now());
  return (
    <button type="button" className="td-ce" aria-pressed={!!sel} onClick={() => alTocar(id)} aria-label={p.n + (mia ? ', ya es tuya' : gratis ? ', gratis' : ', ' + pts(precioIt(S, id)) + ' Puntos')}>
      <Arte X={X} S={S} id={id} />
      <b className="td-cn">{p.n}</b>
      {sub ? <small>{donde(p, true)}</small> : null}
      {mia ? <span className="td-tu">Tuya</span> : <Precio n={precioIt(S, id)} />}
    </button>
  );
}

/** «Toca y te lo pones»: las puertas, sus partes, el orden y la grilla de a doce */
export function Catalogo({ S, X, sel, elegir, hacer, ocupado, llevan, combo }) {
  const [lugar, setLugar] = useState('carta');
  const [parte, setParte] = useState('');
  const [orden, setOrden] = useState('u');
  const [hoja, setHoja] = useState(0);
  const cat = S.cat;
  const tengo = useMemo(() => new Set(S.yo.inv.map((x) => x.p)), [S.yo.inv]);
  const todas = useMemo(() => { const t = Date.now(); return Object.keys(cat.piezas).filter((id) => seVende(S, id, t)); }, [S]); // eslint-disable-line react-hooks/exhaustive-deps
  const L = LUGARES.find((x) => x[0] === lugar) || LUGARES[0];
  const deLugar = todas.filter((id) => L[2](cat.piezas[id]));
  const partes = L[3] ? [...new Set(deLugar.map((id) => L[3](cat.piezas[id])))] : [];
  const parteV = partes.indexOf(parte) >= 0 ? parte : partes[0] || '';
  const lista = (L[3] && parteV ? deLugar.filter((id) => L[3](cat.piezas[id]) === parteV) : deLugar).slice().sort((a, b) => {
    const pa = cat.piezas[a], pb = cat.piezas[b];
    if (orden === 'b') return precioIt(S, a) - precioIt(S, b) || pa.n.localeCompare(pb.n);
    if (orden === 'r') return pb.r - pa.r || pa.n.localeCompare(pb.n);
    return ((llevan[b] || []).length - (llevan[a] || []).length) || pa.r - pb.r || pa.n.localeCompare(pb.n);
  });
  const hojas = Math.max(1, Math.ceil(lista.length / POR_HOJA));
  const h = Math.min(hoja, hojas - 1);
  const ver = lista.slice(h * POR_HOJA, h * POR_HOJA + POR_HOJA);
  useEffect(() => { setHoja(0); }, [lugar, parteV, orden]);
  const puedes = S.anon ? 0 : todas.filter((id) => !tengo.has(id) && precioIt(S, id) <= S.yo.saldo).length;
  if (!todas.length) return null;
  return (
    <section className="td-ca" id="td-catalogo" aria-labelledby="td-c1"><div className="td-an">
      <div className="td-cc"><h2 className="td-gr" id="td-c1">Toca y te lo pones</h2>
        <p>Probar es gratis.{puedes ? <> Ya puedes comprar <b>{pl(puedes, 'pieza')}</b>.</> : null}</p></div>
      <div className="td-lu" role="group" aria-label="Dónde se ve">
        {LUGARES.filter((x) => todas.some((id) => x[2](cat.piezas[id]))).map((x) => (
          <button key={x[0]} type="button" className="td-gr" aria-pressed={x[0] === L[0]} onClick={() => setLugar(x[0])}>{x[1]}</button>))}
      </div>
      <div className="td-cg">
        <div className="td-iz">
          <div className="td-su">
            {partes.length > 1 ? <div role="group" aria-label="Qué parte">{partes.map((t) => <button key={t} type="button" aria-pressed={t === parteV} onClick={() => setParte(t)}>{t}</button>)}</div> : <span />}
            <label><span>Orden</span><select value={orden} onChange={(e) => setOrden(e.target.value)}>
              <option value="u">Lo más llevado</option><option value="b">Lo más barato</option><option value="r">Lo más raro</option></select></label>
          </div>
          <div className="td-gd">{ver.map((id) => <Celda key={id} S={S} X={X} id={id} sel={id === sel} alTocar={elegir} tengo={tengo} />)}</div>
          {hojas > 1 ? (
            <div className="td-pg">
              <button type="button" aria-label="Piezas anteriores" disabled={h === 0} onClick={() => setHoja(h - 1)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" aria-hidden="true"><path d="M15 4l-8 8 8 8" /></svg></button>
              <span role="status">{h * POR_HOJA + 1} a {Math.min(lista.length, h * POR_HOJA + POR_HOJA)} de {lista.length}</span>
              <button type="button" aria-label="Más piezas" disabled={h >= hojas - 1} onClick={() => setHoja(h + 1)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" aria-hidden="true"><path d="M9 4l8 8-8 8" /></svg></button>
            </div>
          ) : null}
        </div>
        {sel ? <Panel S={S} X={X} id={sel} hacer={hacer} ocupado={ocupado} className="td-pe" combo={combo} /> : null}
      </div>
    </div></section>
  );
}

/** «Así lo llevan ellos»: gente de la Liga con piezas puestas que hoy se venden; tocas una y la ves en ti */
export function Llevan({ liga, S, X, pub, elegir, hacer }) {
  const yoK = liga.yo && liga.yo.k;
  const gente = useMemo(() => {
    const t = Date.now(), out = [];
    Object.keys((pub && pub.tp) || {}).forEach((k) => {
      if (k === yoK || !liga.existe(k)) return;
      const ids = [...new Set(Object.values(pub.tp[k] || {}))].filter((id) => seVende(S, id, t));
      if (ids.length) out.push([k, ids]);
    });
    return out.sort((a, b) => b[1].length - a[1].length).slice(0, 9);
  }, [pub, S, liga, yoK]);
  const [quien, setQuien] = useState('');
  if (!gente.length) return null;
  const g = gente.find((x) => x[0] === quien) || gente[0];
  const tengo = new Set(S.yo.inv.map((x) => x.p));
  const faltan = g[1].filter((id) => !tengo.has(id));
  const total = faltan.reduce((a, id) => a + precioIt(S, id), 0);
  const nom = liga.nombreDe(g[0]);
  return (
    <section className="td-ge" aria-labelledby="td-g1"><div className="td-an">
      <div className="td-gt"><h2 className="td-gr" id="td-g1">Así lo llevan ellos</h2>
        <div className="td-gl" role="group" aria-label="Elige a alguien">
          {gente.map(([k]) => <button key={k} type="button" aria-pressed={k === g[0]} onClick={() => setQuien(k)}><Cara k={k} t={56} /><span>{liga.nombreDe(k)}</span></button>)}
        </div></div>
      <div className="td-gv">
        <div className="td-gp"><Cara k={g[0]} t={96} /><b className="td-gr">{limpio(nom)}</b><button type="button" className="td-lk" onClick={() => hacer('perfil', g[0])}>Ver su perfil</button></div>
        <div className="td-gx">
          <h3 className="td-gr">Lo de {limpio(nom)}, en ti</h3>
          <ul>{g[1].map((id) => { const p = S.cat.piezas[id]; return (
            <li key={id}><button type="button" onClick={() => elegir(id, true)}>
              <Arte X={X} S={S} id={id} /><span><b>{p.n}</b><small>{donde(p)}</small></span>{tengo.has(id) ? <span className="td-tu">Tuya</span> : <Precio n={precioIt(S, id)} />}</button></li>); })}</ul>
          {faltan.length > 1 ? <p className="td-gj"><span>Todo junto</span><Precio n={total} />{S.anon ? null : <small>{total <= S.yo.saldo ? 'Te alcanza. Te quedarían ' + pts(S.yo.saldo - total) + '.' : 'Te faltan ' + pts(total - S.yo.saldo) + '.'}</small>}</p> : null}
          <p className="td-al">Toca una y la ves puesta en ti. Se compran de a una.</p>
        </div>
      </div>
    </div></section>
  );
}
