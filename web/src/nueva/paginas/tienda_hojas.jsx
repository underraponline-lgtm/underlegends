// Las ventanas de la Tienda: confirmar una compra, regalar, deshacer, ponerle precio a alguien, dejar tu tema otra semana
// y cambiarte el AKA. Todas son la pieza `Hoja`: se abren encima y la página no se mueve.
//
// ⚠️ COMPRAR SIEMPRE PIDE CONFIRMAR Y DICE CUÁNTOS PUNTOS TE QUEDAN. Ninguna de estas ventanas cobra al abrirse: cobra el
// botón de adentro, una sola vez (mientras va el pedido no se puede tocar de nuevo), y la cuenta la hace el servidor.
// El precio por cabeza y la promo usan lo de hoy: `ponerPrecio()`, `valorCabezas()`, `PR_EST` y `errorPrecio()` de
// bot/paginas/tienda.js, y `/api/avisos/promo-extender`. Copiado en chico de `Cabezas`, `Panel` y `TuPromo` de web/src/tienda2.jsx.
import { useEffect, useMemo, useState } from 'react';
import { limpio, norm, rachaDe, utc } from '../../liga.js';
import { ranuraDe } from '../../puesto.js';
import { refrescarPases } from '../../pase.js';
import { sonar } from '../../sonidos.js';
import { Boton, Cara, Hoja } from '../piezas.jsx';
import { Arte, Precio, W, accionTienda, donde, entrar, errorTienda, esFondo, pl, precioCol, precioIt, pts, rzTexto, sePone, tiene, totalCombo } from './tienda_util.jsx';

const MENSAJES = ['Sin mensaje', '¡Felicitaciones!', 'Para tu próxima batalla', 'Te lo ganaste'];
const PROMO_SEMANA = 2500;
const AKA_MAL = { aka_largo: 'El nombre tiene más de 20 letras.', aka_corto: 'El nombre necesita al menos 2 letras o números.', aka_signos: 'Sólo letras, números, espacios y signos simples: sin @, #, barras ni emojis.',
  aka_link: 'El nombre no puede llevar enlaces.', aka_mismo: 'Ya te llamas así.', aka_feo: 'Ese nombre no pasa el filtro de palabras.', aka_ocupado: 'Ese nombre ya es de otra persona de la Liga.',
  aka_famoso: 'Ese nombre es de un rapero conocido: elige uno tuyo.', aka_sin_lista: 'Todavía no estás en la Lista de la Liga: compite en tu primer evento y vuelve.',
  aka_pendiente: 'Ya tienes un cambio esperando: se aplica solo, en un rato.', aka_cola: 'Hay muchos cambios esperando: prueba en un rato.', aka_con_nombre: 'Recarga la Tienda y prueba de nuevo.' };

/** «Te alcanza. Te quedarían 1.000.» o «Te faltan 3.000 Puntos.» */
export function Alcanza({ saldo, precio }) {
  if (saldo == null) return null;
  if (!(precio > 0)) return <p className="td-al">Es gratis. Sigues con {pts(saldo)} Puntos.</p>;
  return saldo >= precio ? <p className="td-al">Te alcanza. Te quedarían <b>{pts(saldo - precio)}</b>.</p> : <p className="td-al td-no">Te faltan <b>{pts(precio - saldo)}</b> Puntos.</p>;
}

/**
 * Confirmar una compra. `que`: `{ tipo: 'pieza' | 'col' | 'sorpresa', id, i, precio, dia }`.
 * Dice qué es, cuánto cuesta y cuánto te queda; el botón cobra una vez. Al terminar dice que ya es tuyo.
 */
export function HojaComprar({ S, X, que, alCerrar, alHacer }) {
  const [va, setVa] = useState(false);
  const [mal, setMal] = useState('');
  const [hecho, setHecho] = useState(null);
  const [poner, setPoner] = useState(false);
  useEffect(() => { setVa(false); setMal(''); setHecho(null); setPoner(false); }, [que && que.tipo, que && que.id, que && que.i]);
  if (!que) return <Hoja abierta={false} alCerrar={alCerrar} />;
  const cat = S.cat, yo = S.yo;
  const col = que.tipo === 'col' ? cat.colecciones[que.id] : null;
  const p = col ? null : cat.piezas[que.id];
  const tengo = new Set(yo.inv.map((x) => x.p));
  const rc = col ? precioCol(S, que.id, tengo) : null;
  const precio = que.tipo === 'sorpresa' ? que.precio : col ? rc.p : precioIt(S, que.id);
  const nombre = col ? 'La colección ' + col.n : p ? p.n : '';
  const sePuedePoner = !col && sePone(p) && !tiene(p, 'num');
  const falta = precio > yo.saldo;
  const comprar = async () => {
    if (va) return;
    setVa(true); setMal('');
    const d = que.tipo === 'sorpresa' ? { accion: 'regalo-comprar', i: que.i, dia: que.dia, poner: false }
      : col ? { accion: 'comprar-col', col: que.id } : { accion: 'comprar', pieza: que.id, poner: poner && sePuedePoner };
    const j = await accionTienda(d);
    if (!j.ok) { setVa(false); setMal(errorTienda(j.error)); sonar('error'); if (alHacer) alHacer(j, false); return; }
    sonar('compra');
    let puesta = !!d.poner;
    // una sorpresa se compra sin ponerla: si lo pidió, se pone después
    if (que.tipo === 'sorpresa' && poner && sePuedePoner) { const r = await accionTienda({ accion: 'poner', ranura: ranuraDe(p), pieza: que.id }); puesta = !!r.ok; }
    if (puesta) refrescarPases();
    setVa(false); setHecho({ puesta, antes: yo.saldo });
    if (alHacer) alHacer(j, true);
  };
  return (
    <Hoja abierta alCerrar={alCerrar} titulo={hecho ? 'Ya es tuya' : precio > 0 ? 'Confirma la compra' : 'Confirma'} className="td-hj">
      <div className="td-hc">
        {p ? <Arte X={X} S={S} id={que.id} className="td-hv" /> : null}
        <div>
          <p className="td-gr td-hn">{nombre}</p>
          {p ? <p>{donde(p)}. {rzTexto(p.r)}.</p> : <p>{pl(rc.falta.length, 'pieza')} que te {rc.falta.length === 1 ? 'falta' : 'faltan'}, de {col.piezas.length}.</p>}
          {hecho ? (
            <>
              <p className="td-ok">{precio > 0 ? <>Pagaste <b>{pts(precio)}</b>. Te quedan <b>{pts(hecho.antes - precio)}</b> Puntos.</> : 'No te costó nada.'}</p>
              <p>{hecho.puesta ? 'Ya la llevas puesta. ' : 'Está en tu Inventario. '}{precio > 0 && !hecho.puesta ? 'Si te arrepientes, tienes 24 horas para deshacerla mientras no te la pongas.' : ''}</p>
            </>
          ) : (
            <>
              <Precio n={precio} antes={que.tipo === 'sorpresa' ? cat.precios[p.r] : col ? rc.suma : 0} className="td-hp" />
              <p className={'td-al' + (falta ? ' td-no' : '')}>Tienes <b>{pts(yo.saldo)}</b> Puntos. {falta ? <>Te faltan <b>{pts(precio - yo.saldo)}</b>.</> : <>Te quedarían <b>{pts(yo.saldo - precio)}</b>.</>}</p>
              {sePuedePoner && !falta ? <label className="td-ck"><input type="checkbox" checked={poner} onChange={(e) => setPoner(e.target.checked)} /><span>Dejármela puesta</span></label> : null}
            </>
          )}
          {mal ? <p className="td-mal" role="alert">{mal}</p> : null}
        </div>
      </div>
      <div className="td-hb">
        {hecho ? <Boton tono="v" chico onClick={alCerrar}>Listo</Boton>
          : <><Boton tono="m" chico cargando={va} disabled={falta} onClick={comprar}>{precio > 0 ? 'Sí, comprar' : 'Sí, la quiero'}</Boton>
            <button type="button" className="td-lk" onClick={alCerrar}>Ahora no</button></>}
      </div>
    </Hoja>
  );
}

/**
 * Tu combinación: todo lo que te estás probando, de una vez (`comprar-puesto`, como hoy). La lista con el precio de cada
 * una, quitar una, el total y lo que te queda. Al comprarlas te quedan puestas.
 */
export function HojaCombo({ S, X, ids, abierta, alCerrar, quitar, alHacer }) {
  const [va, setVa] = useState(false);
  const [mal, setMal] = useState('');
  const [hecho, setHecho] = useState(null);
  useEffect(() => { if (!abierta) { setVa(false); setMal(''); setHecho(null); } }, [abierta]);
  if (!abierta) return <Hoja abierta={false} alCerrar={alCerrar} />;
  const yo = S.yo;
  const tengo = new Set(yo.inv.map((x) => x.p));
  const R = totalCombo(S, ids, tengo);
  const falta = R.total > yo.saldo;
  const comprar = async () => {
    if (va || !ids.length) return;
    setVa(true); setMal('');
    const j = await accionTienda({ accion: 'comprar-puesto', piezas: ids });
    setVa(false);
    if (!j.ok) { setMal(errorTienda(j.error)); sonar('error'); if (alHacer) alHacer(j, false); return; }
    sonar('compra'); refrescarPases();
    setHecho({ n: ids.length, total: j.total != null ? j.total : R.total, saldo: j.saldo != null ? j.saldo : yo.saldo - R.total });
    if (alHacer) alHacer(j, true);
  };
  return (
    <Hoja abierta alCerrar={alCerrar} titulo={hecho ? 'Ya son tuyas' : 'Tu combinación'} className="td-hj">
      {hecho ? <p className="td-ok">Compraste {pl(hecho.n, 'pieza')} por <b>{pts(hecho.total)}</b> y ya las llevas puestas. Te quedan <b>{pts(hecho.saldo)}</b> Puntos.</p> : (
        <>
          {ids.length ? <ul className="td-cl">{R.lineas.map(([id, precio]) => { const p = S.cat.piezas[id]; return (
            <li key={id}><Arte X={X} S={S} id={id} /><div><b>{p.n}</b>{donde(p)}</div><Precio n={precio} />
              <button type="button" className="td-lk" onClick={() => quitar(id)} aria-label={'Quitar ' + p.n}>Quitar</button></li>); })}
            {R.rebajas.map(([n, baja]) => <li key={'c' + n} className="td-cd"><span /><div>Completas la colección {n}</div><span>−{pts(baja)}</span><span /></li>)}</ul>
            : <p>No te estás probando nada. Toca una pieza del catálogo y se suma aquí.</p>}
          {ids.length ? <><Precio n={R.total} className="td-hp" />
            <p className={'td-al' + (falta ? ' td-no' : '')}>Tienes <b>{pts(yo.saldo)}</b> Puntos. {falta ? <>Te faltan <b>{pts(R.total - yo.saldo)}</b>: quita alguna.</> : <>Te quedarían <b>{pts(yo.saldo - R.total)}</b>.</>} Al comprarlas te quedan puestas.</p></> : null}
        </>
      )}
      {mal ? <p className="td-mal" role="alert">{mal}</p> : null}
      <div className="td-hb">{hecho ? <Boton tono="v" chico onClick={alCerrar}>Listo</Boton>
        : <><Boton tono="m" chico cargando={va} disabled={falta || !ids.length} onClick={comprar}>{ids.length > 1 ? 'Sí, comprarlas' : 'Sí, comprar'}</Boton>
          <button type="button" className="td-lk" onClick={alCerrar}>Seguir probando</button></>}</div>
    </Hoja>
  );
}

/** Deshacer una compra: dice cuánto vuelve, y pide confirmar */
export function HojaDeshacer({ S, X, id, alCerrar, alHacer }) {
  const [va, setVa] = useState(false);
  const [mal, setMal] = useState('');
  const [hecho, setHecho] = useState(false);
  useEffect(() => { setVa(false); setMal(''); setHecho(false); }, [id]);
  const p = id ? S.cat.piezas[id] : null;
  if (!p) return <Hoja abierta={false} alCerrar={alCerrar} />;
  const fila = S.yo.inv.find((x) => x.p === id) || {};
  const ir = async () => {
    if (va) return;
    setVa(true); setMal('');
    const j = await accionTienda({ accion: 'deshacer', pieza: id });
    setVa(false);
    if (!j.ok) { setMal(errorTienda(j.error)); return; }
    setHecho(true);
    if (alHacer) alHacer(j, true);
  };
  return (
    <Hoja abierta alCerrar={alCerrar} titulo={hecho ? 'Deshecha' : '¿Deshacer la compra?'} className="td-hj">
      <div className="td-hc"><Arte X={X} S={S} id={id} className="td-hv" />
        <div><p className="td-gr td-hn">{p.n}</p>
          {hecho ? <p className="td-ok">Tus Puntos ya volvieron.</p>
            : <p>Te vuelven <b>{pts(fila.pagado || 0)}</b> Puntos y la pieza sale de tu Inventario. Se puede una sola vez por pieza.</p>}
          {mal ? <p className="td-mal" role="alert">{mal}</p> : null}</div></div>
      <div className="td-hb">{hecho ? <Boton tono="v" chico onClick={alCerrar}>Listo</Boton>
        : <><Boton tono="n" chico cargando={va} onClick={ir}>Sí, deshacer</Boton><button type="button" className="td-lk" onClick={alCerrar}>Me la quedo</button></>}</div>
    </Hoja>
  );
}

/** Regalar una pieza o una colección: a quién, con qué mensaje, y confirmar. Quien la recibe la acepta o no */
export function HojaRegalar({ liga, S, X, que, alCerrar, alHacer }) {
  const [q, setQ] = useState('');
  const [para, setPara] = useState('');
  const [msg, setMsg] = useState(0);
  const [va, setVa] = useState(false);
  const [mal, setMal] = useState('');
  const [hecho, setHecho] = useState(false);
  useEffect(() => { setQ(''); setPara(''); setMsg(0); setVa(false); setMal(''); setHecho(false); }, [que && que.id]);
  const qq = norm(q).trim();
  const yoK = liga.yo && liga.yo.k;
  const res = useMemo(() => (qq.length < 2 ? [] : (liga.d.tabla || []).filter((f) => f.k && f.k !== yoK && norm(f.n).indexOf(qq) >= 0).slice(0, 6)), [qq, liga, yoK]);
  if (!que) return <Hoja abierta={false} alCerrar={alCerrar} />;
  const col = que.tipo === 'col' ? S.cat.colecciones[que.id] : null;
  const p = col ? null : S.cat.piezas[que.id];
  // un regalo se paga entero: lo que la otra persona ya tenga no lo sabe esta página
  const precio = col ? precioCol(S, que.id, new Set()).p : precioIt(S, que.id);
  const yo = S.yo, falta = precio > yo.saldo;
  const mandar = async () => {
    if (va || !para) return;
    setVa(true); setMal('');
    const j = await accionTienda(Object.assign({ accion: 'regalar', para, msg }, col ? { col: que.id } : { pieza: que.id }));
    setVa(false);
    if (!j.ok) { setMal(errorTienda(j.error)); return; }
    sonar('compra'); setHecho(true);
    if (alHacer) alHacer(j, true);
  };
  return (
    <Hoja abierta alCerrar={alCerrar} titulo={hecho ? 'Regalo enviado' : 'Regalar'} className="td-hj">
      <div className="td-hc">{p ? <Arte X={X} S={S} id={que.id} className="td-hv" /> : null}
        <div><p className="td-gr td-hn">{col ? 'La colección ' + col.n : p.n}</p>
          {hecho ? <p className="td-ok">Se lo mandaste a {liga.nombreDe(para)}. Si lo acepta, es suyo; si no contesta en 14 días, te vuelven los Puntos.</p> : (
            <>
              <Precio n={precio} className="td-hp" />
              <p className={'td-al' + (falta ? ' td-no' : '')}>Tienes <b>{pts(yo.saldo)}</b> Puntos. {falta ? <>Te faltan <b>{pts(precio - yo.saldo)}</b>.</> : <>Te quedarían <b>{pts(yo.saldo - precio)}</b>.</>}</p>
              <p>Esta semana te {yo.regalos_quedan === 1 ? 'queda' : 'quedan'} {pl(yo.regalos_quedan, 'regalo')}. Es para gente verificada.</p>
            </>
          )}</div></div>
      {hecho ? null : (
        <div className="td-rg">
          <label className="td-cam"><span>¿Para quién?</span>
            <input type="search" value={q} onChange={(e) => { setQ(e.target.value); setPara(''); }} placeholder="Escribe su AKA" enterKeyHint="search" autoComplete="off" /></label>
          {res.length ? <ul className="td-rl0">{res.map((f) => (
            <li key={f.k}><button type="button" aria-pressed={para === f.k} onClick={() => setPara(f.k)}><Cara k={f.k} n={f.n} t={40} /><b>{limpio(f.n)}</b></button></li>))}</ul>
            : qq.length >= 2 ? <p className="td-al">Nadie con ese nombre entre los de la Temporada.</p> : null}
          <label className="td-cam"><span>Mensaje</span>
            <select value={msg} onChange={(e) => setMsg(Number(e.target.value))}>{MENSAJES.map((m, i) => <option key={m} value={i}>{m}</option>)}</select></label>
        </div>
      )}
      {mal ? <p className="td-mal" role="alert">{mal}</p> : null}
      <div className="td-hb">{hecho ? <Boton tono="v" chico onClick={alCerrar}>Listo</Boton>
        : <><Boton tono="m" chico cargando={va} disabled={!para || falta || !yo.regalos_quedan} onClick={mandar}>{para ? 'Regalárselo a ' + liga.nombreDe(para) : 'Elige a quién'}</Boton>
          <button type="button" className="td-lk" onClick={alCerrar}>Ahora no</button></>}</div>
    </Hoja>
  );
}

/** Se redibuja cuando la cañería avisa que cambió algo de los precios o de tus Puntos (`lg:precios`) */
function usePrecios() {
  const [, setN] = useState(0);
  useEffect(() => { const f = () => setN((n) => n + 1); W.addEventListener('lg:precios', f); return () => W.removeEventListener('lg:precios', f); }, []);
}
const valores = () => (typeof W.valorCabezas === 'function' ? W.valorCabezas() : {});
const sinEtiquetas = (h) => String(h || '').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');

/** Lo que vale hoy cada cabeza (lo que puso la gente más lo que pone la Liga por la racha), de la más cara a la más barata: `[[nombre, total], …]` */
export function recompensas(liga) {
  const T = liga.d.tienda;
  if (!T) return [];
  const v = Object.assign({}, valores());
  (T.rachas || []).forEach((x) => { v[x[0]] = (v[x[0]] || 0) + x[2]; });
  return Object.keys(v).filter((n) => v[n] > 0 && liga.fila(n)).map((n) => [n, v[n]]).sort((a, b) => b[1] - a[1]);
}

/**
 * Ponle precio a alguien: eliges a quién y cuánto, y se confirma antes de poner. Lo que pone la Liga por la racha se dice
 * aparte («N de la Liga, racha de N»): con 3 eventos o más, la primera recompensa la pone la Liga.
 */
export function HojaPrecio({ liga, dc, abierta, alCerrar }) {
  usePrecios();
  const [q, setQ] = useState('');
  const [quien, setQuien] = useState('');
  const [monto, setMonto] = useState(0);
  useEffect(() => { if (!abierta) { setQ(''); setQuien(''); setMonto(0); } }, [abierta]);
  const T = liga.d.tienda;
  if (!abierta || !T) return <Hoja abierta={false} alCerrar={alCerrar} />;
  const saldo = W.BILL && W.BILL.ok ? W.BILL.saldo : null;
  const top = recompensas(liga);
  const qq = norm(q).trim();
  const yoK = liga.yo && liga.yo.k;
  const res = qq.length >= 2 ? (liga.d.tabla || []).filter((f) => !f.fc && f.k !== yoK && norm(f.n).indexOf(qq) >= 0).slice(0, 6).map((f) => f.n) : [];
  const lista = qq.length >= 2 ? res : top.slice(0, 6).map((x) => x[0]);
  const v = valores();
  const f = quien ? liga.fila(quien) : null;
  const r = quien ? rachaDe(liga, quien) : null;
  const puesto = quien ? v[quien] || 0 : 0;
  const total = puesto + (r ? r.monto : 0);
  const queda = T.tope - puesto;
  const est = quien ? (W.PR_EST || {})[quien] || {} : {};
  const poner = () => { if (monto && typeof W.ponerPrecio === 'function') { W.ponerPrecio(quien, monto); setMonto(0); } };
  return (
    <Hoja abierta alCerrar={alCerrar} titulo="Ponle precio a alguien" className="td-hj">
      <p>Pones Puntos sobre un rapero. El primero que le gane en un evento se los lleva. Si nadie le gana en la semana, vuelven a ti. Nadie ve quién puso.</p>
      {quien ? (
        <div className="td-pc">
          <div className="td-pc1"><Cara k={f ? f.k : ''} n={quien} t={64} /><div><p className="td-gr td-hn">{limpio(quien)}</p>
            <p>{total ? <>Hoy vale <b>{pts(total)}</b>.</> : 'Todavía no tiene precio.'}{r ? <> {r.monto === total ? 'Los pone la Liga' : pts(r.monto) + ' son de la Liga'}, por su racha de {r.racha}.</> : null}</p></div></div>
          {monto ? (
            <div className="td-pc2">
              <p>Vas a poner <b>{pts(monto)}</b> Puntos sobre {limpio(quien)}. Quedaría valiendo <b>{pts(total + monto)}</b>.{saldo != null ? <> A ti te quedarían <b>{pts(saldo - monto)}</b>.</> : null}</p>
              <div className="td-hb"><Boton tono="m" chico onClick={poner}>Sí, ponerlos</Boton><button type="button" className="td-lk" onClick={() => setMonto(0)}>Cambiar el monto</button></div>
            </div>
          ) : (
            <>
              <div className="td-pc3" role="group" aria-label="Cuánto">
                {[1, 2, 5, 10].map((x) => T.min * x).map((m) => {
                  const no = m > queda ? 'Pasa el tope' : saldo != null && m > saldo ? 'No te alcanza' : '';
                  return <button key={m} type="button" disabled={!!no || !!est.va} onClick={() => (dc ? setMonto(m) : entrar())}><b className="td-gr">+{pts(m)}</b><small>{no || 'Valdría ' + pts(total + m)}</small></button>;
                })}
              </div>
              <p className={est.error ? 'td-mal' : 'td-al'} role="status">{est.va ? 'Poniendo ' + pts(est.va) + '…' : est.ok ? 'Pusiste ' + pts(est.ok) + '. Si nadie le gana en la semana, vuelven a ti.'
                : est.error ? sinEtiquetas(typeof W.errorPrecio === 'function' ? W.errorPrecio(est) : 'No se pudo poner.')
                  : (saldo != null ? 'Tienes ' + pts(saldo) + ' Puntos. ' : '') + 'Una cabeza vale como mucho ' + pts(T.tope) + '.'}</p>
            </>
          )}
          <button type="button" className="td-lk" onClick={() => { setQuien(''); setMonto(0); }}>Elegir a otra persona</button>
        </div>
      ) : (
        <div className="td-rg">
          <label className="td-cam"><span>¿A quién?</span><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cualquiera de la Temporada" enterKeyHint="search" autoComplete="off" /></label>
          {!qq && lista.length ? <p className="td-al">Las recompensas de esta semana:</p> : null}
          {lista.length ? <ul className="td-rl0">{lista.map((n) => { const ff = liga.fila(n); const rr = rachaDe(liga, n); const t = (v[n] || 0) + (rr ? rr.monto : 0); return (
            <li key={n}><button type="button" onClick={() => setQuien(n)}><Cara k={ff ? ff.k : ''} n={n} t={40} /><b>{limpio(n)}</b>{t ? <Precio n={t} /> : <small>Sin precio</small>}</button></li>); })}</ul>
            : <p className="td-al">{qq.length >= 2 ? 'Nadie con ese nombre en la Temporada.' : 'Esta semana nadie tiene precio todavía: el primero puede ser el tuyo. Busca a alguien.'}</p>}
        </div>
      )}
    </Hoja>
  );
}

/** Tus temas que están ahora en la página (las promos tuyas del muro que no vencieron) */
export function promosMias(liga, dc) {
  const yo = (liga.yo && liga.yo.k) || (dc && dc.clave);
  return yo ? (liga.muro || []).filter((it) => it.tipo === 'promo' && (it.ks || []).indexOf(yo) >= 0 && it.hasta && utc(it.hasta) > liga.ahora) : [];
}
/** Tu tema, una semana más: lo que compartes sale gratis siete días; esto lo deja otros siete. Confirma antes de cobrar */
export function HojaPromo({ liga, dc, abierta, alCerrar, saldo, alHacer }) {
  const [cual, setCual] = useState('');
  const [est, setEst] = useState({});
  useEffect(() => { if (!abierta) { setCual(''); setEst({}); } }, [abierta]);
  if (!abierta) return <Hoja abierta={false} alCerrar={alCerrar} />;
  const xs = promosMias(liga, dc);
  const alargar = (it) => {
    if (typeof W.conCuenta !== 'function' || est.va) return;
    setEst({ va: true });
    Promise.resolve(W.conCuenta('/api/avisos/promo-extender', { id: it.id })).then((j) => {
      setEst(j && j.ok ? { ok: j.hasta } : { error: (j && j.error) || 'error' });
      if (j && j.ok) { setCual(''); if (typeof W.pedirBilletera === 'function') W.pedirBilletera(false); if (alHacer) alHacer(); }
    }).catch(() => setEst({ error: 'red' }));
  };
  const mal = est.error === 'saldo' ? 'No te alcanzan los Puntos.' : est.error === 'vencida' ? 'Ya salió de la página.' : est.error === 'no_es_tuya' ? 'Ese tema no es tuyo.' : est.error ? 'No se pudo: prueba de nuevo.' : '';
  return (
    <Hoja abierta alCerrar={alCerrar} titulo="Tu tema, una semana más" className="td-hj">
      <p>Lo que compartes en el canal de promoción de tu servidor sale gratis siete días en Publicaciones, en tu perfil y en las historias. Esto lo deja otros siete.</p>
      {!dc ? <div className="td-hb"><Boton tono="v" chico onClick={entrar}>Entrar con mi cuenta</Boton></div>
        : !xs.length ? <p className="td-al">Ahora no tienes ninguno en la página. Comparte tu tema o tu video en tu servidor y aparece aquí.</p> : (
          <ul className="td-pm">{xs.map((it) => {
            const hasta = utc(it.hasta).getTime();
            return (
              <li key={it.id}>
                <div><b>{limpio(it.tit || it.url || 'Tu tema')}</b><small>Sale {liga.dia(it.hasta)}. Con una semana más, {liga.dia(new Date(hasta + 7 * 86400000).toISOString())}.</small></div>
                {cual === it.id ? (
                  <div className="td-pc2"><p>Son <b>{pts(PROMO_SEMANA)}</b> Puntos.{saldo != null ? <> Te quedarían <b>{pts(saldo - PROMO_SEMANA)}</b>.</> : null}</p>
                    <div className="td-hb"><Boton tono="m" chico cargando={!!est.va} disabled={saldo != null && saldo < PROMO_SEMANA} onClick={() => alargar(it)}>Sí, dejarlo</Boton>
                      <button type="button" className="td-lk" onClick={() => setCual('')}>Ahora no</button></div></div>
                ) : <button type="button" className="td-lk" onClick={() => { setCual(it.id); setEst({}); }}>Dejarlo otra semana</button>}
              </li>
            );
          })}</ul>
        )}
      {est.ok ? <p className="td-ok" role="status">Listo: sigue en la página hasta {liga.dia(new Date(est.ok).toISOString())}.</p> : null}
      {mal ? <p className="td-mal" role="alert">{mal}</p> : null}
    </Hoja>
  );
}

/** Cámbiate el AKA: el nombre nuevo, lo que cuesta y lo que te queda; se confirma antes de pedirlo */
export function HojaAka({ S, id, alCerrar, alHacer }) {
  const [nuevo, setNuevo] = useState('');
  const [paso, setPaso] = useState('');
  const [va, setVa] = useState(false);
  const [mal, setMal] = useState('');
  const [clave] = useState(() => Date.now().toString(36) + Math.random().toString(36).slice(2, 8));
  useEffect(() => { setNuevo(''); setPaso(''); setVa(false); setMal(''); }, [id]);
  const p = id ? S.cat.piezas[id] : null;
  if (!p) return <Hoja abierta={false} alCerrar={alCerrar} />;
  const precio = precioIt(S, id), saldo = S.yo.saldo, n = nuevo.trim();
  const falta = precio > saldo;
  const pedir = async () => {
    if (va) return;
    setVa(true); setMal('');
    const j = await accionTienda({ accion: 'aka', nuevo: n, clave });
    setVa(false);
    if (!j.ok) { setMal(AKA_MAL[j.error] || errorTienda(j.error)); setPaso(''); return; }
    setPaso('hecho');
    if (alHacer) alHacer(j, true);
  };
  return (
    <Hoja abierta alCerrar={alCerrar} titulo={paso === 'hecho' ? 'Cambio pedido' : 'Cámbiate el AKA'} className="td-hj">
      {paso === 'hecho' ? <p className="td-ok">Tu nombre nuevo, {n}, se aplica solo en un rato: en tu tarjeta, los rankings y las llaves. Tus puntos y tu historia siguen contigo.</p> : (
        <>
          <p>Tu nombre nuevo en la tarjeta, los rankings y las llaves. El de ahora queda como alias, así nadie te pierde.</p>
          <label className="td-cam"><span>Tu AKA nuevo</span><input type="text" value={nuevo} maxLength={20} onChange={(e) => { setNuevo(e.target.value); setPaso(''); }} autoComplete="off" /></label>
          <Precio n={precio} className="td-hp" />
          <p className={'td-al' + (falta ? ' td-no' : '')}>Tienes <b>{pts(saldo)}</b> Puntos. {falta ? <>Te faltan <b>{pts(precio - saldo)}</b>.</> : <>Te quedarían <b>{pts(saldo - precio)}</b>.</>}</p>
          {paso === 'confirma' ? <p>¿Seguro? Vas a llamarte <b>{n}</b>.</p> : null}
        </>
      )}
      {mal ? <p className="td-mal" role="alert">{mal}</p> : null}
      <div className="td-hb">{paso === 'hecho' ? <Boton tono="v" chico onClick={alCerrar}>Listo</Boton>
        : paso === 'confirma' ? <><Boton tono="m" chico cargando={va} onClick={pedir}>Sí, cambiármelo</Boton><button type="button" className="td-lk" onClick={() => setPaso('')}>Volver</button></>
          : <Boton tono="m" chico disabled={n.length < 2 || falta} onClick={() => setPaso('confirma')}>Seguir</Boton>}</div>
    </Hoja>
  );
}

/** Lo que es de un fondo se ve ancho; lo demás, cuadrado: la clase de la caja del dibujo en una ventana */
export const cajaDe = (p) => (p && esFondo(p.c) ? 'td-hv td-hv-f' : 'td-hv');
