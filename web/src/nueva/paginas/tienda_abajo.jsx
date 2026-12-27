// La mitad de abajo de la Tienda: las colecciones, las ediciones numeradas y lo que se va con su fecha, lo de Premium,
// «Y para esto también» (ponerle precio a alguien, tu tema otra semana, fundar tu crew, cambiarte el AKA), la ropa de
// verdad y las preguntas.
//
// ⚠️ SIN DATO NO HAY PIEZA: cada sección se apaga sola si el catálogo no trae con qué. Las fechas, los precios y los
// descuentos salen de lo que manda el servidor; acá no hay ninguno escrito, salvo lo que hoy ya está escrito en la
// página (la semana de la promo, la camiseta).
// ⚠️ Premium se muestra sin precio en dinero: se dice qué da y cómo se consigue.
import { useState } from 'react';
import { limpio } from '../../liga.js';
import { ROPA_REAL } from '../../ropa.js';
import { Boton, Cara, Foto } from '../piezas.jsx';
import { Celda } from './tienda_catalogo.jsx';
import { promosMias, recompensas } from './tienda_hojas.jsx';
import { Arte, Precio, donde, fueraNav, hastaDia, menos, pl, precioCol, precioIt, pts, quedan, tiene } from './tienda_util.jsx';

const fecha = (liga, t) => liga.dia(new Date(t).toISOString());

/** «La colección entera»: juntas salen más baratas, y si ya tienes alguna pagas sólo las que faltan */
export function Colecciones({ S, X, elegir, hacer }) {
  const cols = Object.keys(S.cat.colecciones || {});
  const [cual, setCual] = useState('');
  if (!cols.length) return null;
  const id = cols.indexOf(cual) >= 0 ? cual : cols[0];
  const j = S.cat.colecciones[id];
  const tengo = new Set(S.yo.inv.map((x) => x.p));
  const r = precioCol(S, id, tengo);
  const completa = !r.falta.length;
  return (
    <section className="td-co" aria-labelledby="td-o1"><div className="td-an td-og">
      <div>
        <h2 className="td-gr" id="td-o1">La colección entera</h2>
        <p>Juntas salen <b>{menos(r.desc)}</b> menos. Si ya tienes alguna, pagas sólo las que faltan.</p>
        <div className="td-ol" role="group" aria-label="Colecciones">
          {cols.map((c) => { const x = S.cat.colecciones[c]; const n = x.piezas.filter((y) => tengo.has(y)).length; return (
            <button key={c} type="button" className="td-gr" aria-pressed={c === id} onClick={() => setCual(c)}><b>{x.n}</b><small>{n} de {x.piezas.length}</small></button>); })}
        </div>
      </div>
      <div className="td-ov">
        {j.d ? <p className="td-od">{j.d}</p> : null}
        <div className="td-oc">{j.piezas.map((p) => <Celda key={p} S={S} X={X} id={p} alTocar={(x) => elegir(x, true)} tengo={tengo} sub />)}</div>
        {completa ? <p className="td-tuya td-gr">Es tuya entera</p> : (
          <div className="td-ot0">
            <Precio n={r.p} antes={r.suma} className="td-op" />
            {S.anon ? null : <small>{r.p <= S.yo.saldo ? 'Te alcanza. Te quedarían ' + pts(S.yo.saldo - r.p) + '.' : 'Te faltan ' + pts(r.p - S.yo.saldo) + '.'}</small>}
            {S.anon ? <Boton tono="n" chico onClick={() => hacer('entrar')}>Entrar</Boton>
              : <Boton tono="n" chico disabled={r.p > S.yo.saldo} onClick={() => hacer('comprar-col', id)}>{r.falta.length === j.piezas.length ? 'Comprarla entera' : 'Comprar ' + pl(r.falta.length, 'que falta', 'que faltan')}</Boton>}
          </div>
        )}
      </div>
    </div></section>
  );
}

/** Las ediciones numeradas que siguen abiertas y lo que se va con su fecha (lo de Navidad): se dibuja lo que el catálogo tenga hoy */
export function SeVan({ liga, S, X, elegir, hacer }) {
  const c = S.cat, ahora = Date.now();
  const eds = Object.keys(c.ediciones || {}).filter((id) => c.piezas[id] && !(c.ediciones[id].cierra && ahora >= c.ediciones[id].cierra))
    .sort((a, b) => (ahora >= c.ediciones[b].venta) - (ahora >= c.ediciones[a].venta) || c.ediciones[a].venta - c.ediciones[b].venta);
  const nav = Object.keys(c.piezas).filter((id) => tiene(c.piezas[id], 'nav') && !tiene(c.piezas[id], 'pronto') && !tiene(c.piezas[id], 'inc') && !fueraNav(c, id, ahora));
  const [cual, setCual] = useState('');
  if (!eds.length && !nav.length) return null;
  const tengo = new Set(S.yo.inv.map((x) => x.p));
  const id = eds.indexOf(cual) >= 0 ? cual : eds[0];
  const e = id ? c.ediciones[id] : null, p = id ? c.piezas[id] : null;
  const abierta = e && ahora >= e.venta;
  const q = id ? quedan(S, id) : 0;
  const mia = id && tengo.has(id);
  return (
    <section className="td-sv" aria-labelledby="td-a1"><div className={'td-an td-ag' + (eds.length && nav.length ? '' : ' td-a1')}>
      {p ? (
        <div className="td-ed">
          <Arte X={X} S={S} id={id} className="td-ev" />
          <div className="td-et">
            <span className="td-gr td-ek">{e.copias} copias</span>
            <h2 className="td-gr" id={nav.length ? undefined : 'td-a1'}>{p.n}</h2>
            <p>{donde(p)}. Cada una lleva su número y no se vuelve a hacer nunca. La número 1 es del campeón de la temporada.</p>
            <Precio n={precioIt(S, id)} className="td-ep" />
            <p>{abierta ? <>{q ? <><b>{pl(q, 'queda', 'quedan')}</b>. </> : <b>Se agotó. </b>}{e.cierra ? 'Cierra ' + fecha(liga, e.cierra) + '.' : ''}</> : <>Sale a la venta <b>{fecha(liga, e.venta)}</b>.</>} Una por persona, para quien compitió esta temporada.</p>
            {mia ? <p className="td-tuya td-gr">Es tuya{S.yo.numeros[id] ? ', la número ' + S.yo.numeros[id] : ''}</p>
              : abierta && q ? (S.anon ? <Boton tono="b" chico onClick={() => hacer('entrar')}>Entrar</Boton>
                : <Boton tono="b" chico disabled={precioIt(S, id) > S.yo.saldo || !S.yo.jugo} onClick={() => hacer('comprar', id)}>{!S.yo.jugo ? 'Compite y vuelve' : precioIt(S, id) > S.yo.saldo ? 'Te faltan ' + pts(precioIt(S, id) - S.yo.saldo) : 'Comprar'}</Boton>) : null}
            {eds.length > 1 ? (
              <div className="td-e2" role="group" aria-label="Otras ediciones">{eds.map((x) => (
                <button key={x} type="button" aria-pressed={x === id} onClick={() => setCual(x)}><b>{c.piezas[x].n}</b><small>{ahora >= c.ediciones[x].venta ? pl(quedan(S, x), 'queda', 'quedan') : 'Sale ' + fecha(liga, c.ediciones[x].venta)}</small></button>))}</div>
            ) : null}
          </div>
        </div>
      ) : null}
      {nav.length ? (
        <div className="td-na">
          <h2 className="td-gr" id="td-a1">Se van con el año</h2>
          <p>Lo de Navidad se va {c.navidad ? hastaDia(c.navidad.hasta) + ' a medianoche' : 'pronto'}. Lo que compres se queda contigo.</p>
          <div className="td-nl">{nav.map((x) => <Celda key={x} S={S} X={X} id={x} alTocar={(y) => elegir(y, true)} tengo={tengo} sub />)}</div>
        </div>
      ) : null}
    </div></section>
  );
}

/** Lo de Premium: el descuento y las piezas que sólo compra quien lo tiene. Sin precio en dinero: lleva al Pase, que dice cómo se consigue */
export function ConPremium({ S, X, elegir, ir, conTag }) {
  const c = S.cat, ahora = Date.now();
  const ids = Object.keys(c.piezas).filter((id) => tiene(c.piezas[id], 'prem') && !tiene(c.piezas[id], 'inc') && !tiene(c.piezas[id], 'pronto') && !fueraNav(c, id, ahora));
  if (!ids.length && !c.desc) return null;
  const tengo = new Set(S.yo.inv.map((x) => x.p));
  return (
    <section className="td-pr" aria-labelledby="td-p1"><div className="td-an td-rg0">
      <div>
        <h2 className="td-gr" id="td-p1">Con Premium</h2>
        <p><b>{menos(c.desc.prem)}</b> menos en cada pieza, <b>{menos(c.desc.col_prem)}</b> en las colecciones{ids.length ? <>, y {pl(ids.length, 'pieza')} que nadie más puede comprar</> : null}.{S.yo.prem ? ' Ya lo tienes: los precios que ves traen el descuento.' : ''}</p>
        {conTag ? <p><b>Y tu propio tag.</b> Tu AKA dibujado en un estilo que nadie más tiene. No se regala.</p> : null}
        <div className="td-pb">
          {conTag ? <Boton tono="v" chico onClick={() => ir('tag')}>Pide tu tag</Boton> : null}
          <Boton tono="n" chico onClick={() => ir('pase/premium')}>{S.yo.prem ? 'Ver tu Premium' : 'Ver Premium'}</Boton>
        </div>
      </div>
      {ids.length ? <div className="td-rl">{ids.map((id) => <Celda key={id} S={S} X={X} id={id} alTocar={(x) => elegir(x, true)} tengo={tengo} sub />)}</div> : null}
    </div></section>
  );
}

/** «Y para esto también»: lo demás que se paga con Puntos. Cada fila se apaga si hoy no existe */
export function Tambien({ liga, dc, S, abrir, ir }) {
  const T = liga.d.tienda;
  const top = T ? recompensas(liga)[0] : null;
  const filaTop = top ? liga.fila(top[0]) : null;
  const serv = Object.keys(S.cat.piezas).find((id) => S.cat.piezas[id].c === 'serv' && !tiene(S.cat.piezas[id], 'pronto'));
  const mias = promosMias(liga, dc).length;
  const filas = [];
  /* eslint-disable react/jsx-key */
  if (T && typeof window.ponerPrecio === 'function') {
    filas.push(['precio', top && filaTop ? <Cara k={filaTop.k} n={top[0]} t={76} /> : <span className="td-ak td-gr" aria-hidden="true">?</span>, 'Ponle precio a alguien',
      <>Pones Puntos sobre un rapero. El primero que le gane en un evento se los lleva.{top ? <> Hoy {limpio(top[0])} vale {pts(top[1])}.</> : null} Con una racha de 3 eventos o más, la primera recompensa la pone la Liga.</>,
      <span className="td-mo"><b>Desde {pts(T.min)}</b></span>, 'Elegir a quién', () => abrir('precio')]);
  }
  filas.push(['promo', <span className="td-ak td-gr" aria-hidden="true">+7</span>, 'Tu tema, una semana más',
    <>Lo que compartes sale gratis siete días. Esto lo deja otros siete.{mias ? <> Tienes {pl(mias, 'tema')} en la página.</> : null}</>,
    <Precio n={2500} />, 'Dejarlo otra semana', () => abrir('promo')]);
  filas.push(['crew', <span className="td-ak td-gr" aria-hidden="true">Crew</span>, 'Funda tu crew', 'Tu equipo, con su escudo, su lema y hasta 20 raperos.', <Precio n={2500} />, 'Fundarla', () => ir('crews')]);
  if (serv) filas.push(['aka', <span className="td-ak td-ak-m td-gr" aria-hidden="true">AKA</span>, 'Cámbiate el AKA', 'Tu nombre nuevo en la tarjeta, los rankings y las llaves. Tus puntos y tu historia siguen contigo.',
    <Precio n={precioIt(S, serv)} />, 'Cambiármelo', () => abrir('aka', serv)]);
  /* eslint-enable react/jsx-key */
  return (
    <section className="td-ot" aria-labelledby="td-t1"><div className="td-an">
      <h2 className="td-gr" id="td-t1">Y para esto también</h2>
      <ul className="td-o2">{filas.map(([k, dib, t, d, precio, boton, f]) => (
        <li key={k}>{dib}<div><h3 className="td-gr">{t}</h3><p>{d}</p></div>{precio}<button type="button" className="td-lk" onClick={f}>{boton}</button></li>))}</ul>
    </div></section>
  );
}

/** La ropa de verdad: la que vende un servidor, con el precio que publicó. No se paga con Puntos */
export function Ropa({ liga }) {
  const reales = Object.keys(ROPA_REAL).map((sv) => [sv, ROPA_REAL[sv], (liga.svs || {})[sv] || {}]);
  if (!reales.length) return null;
  return (
    <section className="td-ro" aria-labelledby="td-r1"><div className="td-an td-rp">
      {reales.map(([sv, r, s], i) => (
        <div className="td-r1" key={sv}>
          <Foto src={r.foto} alt={'La camiseta de ' + (s.sigla || sv)} />
          <div><h2 className="td-gr" id={i ? undefined : 'td-r1'}>La camiseta de {s.sigla || sv}</h2>
            <p>Una camiseta de verdad: cuesta <b>{String(r.precio).replace(/\s*\$$/, ' dólares')}</b> y la vende la gente de {s.sigla || sv} en su servidor. No se paga con Puntos.</p>
            <Boton tono="m" chico href={r.link}>Comprársela a {s.sigla || sv}</Boton></div>
        </div>
      ))}
      <div className="td-r2"><Foto src="/ropa/gorra-ul.webp" alt="La gorra de Under Legends" /><div><h3 className="td-gr">Gorra de Under Legends</h3><p>Todavía no está a la venta.</p></div></div>
    </div></section>
  );
}

/** «Lo que todos preguntan»: la respuesta se abre al lado (o debajo, en el teléfono) y la página no salta: la caja guarda su alto */
export function Preguntas({ titulo = 'Lo que todos preguntan', lista, prefijo = 'td' }) {
  const [n, setN] = useState(0);
  const xs = (lista || []).filter(Boolean);
  if (!xs.length) return null;
  const a = xs[Math.min(n, xs.length - 1)];
  return (
    <section className="td-pf" aria-labelledby={prefijo + '-f1'}><div className="td-an td-fg">
      <div><h2 className="td-gr" id={prefijo + '-f1'}>{titulo}</h2>
        <div className="td-fq" role="group" aria-label="Preguntas">{xs.map((x, i) => <button key={x[0]} type="button" aria-pressed={i === n} onClick={() => setN(i)}>{x[0]}</button>)}</div></div>
      <div className="td-fr" role="status"><h3 className="td-gr">{a[0]}</h3>{a[1]}</div>
    </div></section>
  );
}
