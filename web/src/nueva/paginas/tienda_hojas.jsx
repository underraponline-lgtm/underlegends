// Las ventanas de la Tienda, con la ventana de la maqueta (`../ventana.jsx`): regalar una pieza y cuál de tus temas sigue una
// semana más salen tal cual del artifact; tu combinación, deshacer, ponerle precio a alguien y cambiarte el AKA, que la maqueta
// no dibuja, van con la misma forma.
//
// ⚠️ COMPRAR SIEMPRE PIDE CONFIRMAR Y DICE CUÁNTOS PUNTOS TE QUEDAN. Ninguna de estas ventanas cobra al abrirse: cobra el
// botón de adentro, una sola vez (mientras va el pedido no se puede tocar de nuevo), y la cuenta la hace el servidor.
// El precio por cabeza y la promo usan lo de hoy: `ponerPrecio()`, `valorCabezas()`, `PR_EST` y `errorPrecio()` de
// bot/paginas/tienda.js, y `/api/avisos/promo-extender`. Copiado en chico de `Cabezas`, `Panel` y `TuPromo` de web/src/tienda2.jsx.
import { useEffect, useMemo, useState } from 'react';
import { limpio, norm, rachaDe, utc } from '../../liga.js';
import { refrescarPases } from '../../pase.js';
import { nombrePais, usePerfiles } from '../../piezas.jsx';
import { sonar } from '../../sonidos.js';
import { Cara, Foto } from '../piezas.jsx';
import { Tiras, Ventana } from '../ventana.jsx';
import { W, accionTienda, donde, entrar, errorTienda, pl, precioIt, pts, totalCombo } from './tienda_util.jsx';
import { Bt, Lk, Mon, Vis } from './tienda_vis.jsx';

const MENSAJES = ['Sin mensaje', '¡Felicitaciones!', 'Para tu próxima batalla', 'Te lo ganaste'];
const PROMO_SEMANA = 2500;
const AKA_MAL = { aka_largo: 'El nombre tiene más de 20 letras.', aka_corto: 'El nombre necesita al menos 2 letras o números.', aka_signos: 'Sólo letras, números, espacios y signos simples: sin @, #, barras ni emojis.',
  aka_link: 'El nombre no puede llevar enlaces.', aka_mismo: 'Ya te llamas así.', aka_feo: 'Ese nombre no pasa el filtro de palabras.', aka_ocupado: 'Ese nombre ya es de otra persona de la Liga.',
  aka_famoso: 'Ese nombre es de un rapero conocido: elige uno tuyo.', aka_sin_lista: 'Todavía no estás en la Lista de la Liga: compite en tu primer evento y vuelve.',
  aka_pendiente: 'Ya tienes un cambio esperando: se aplica solo, en un rato.', aka_cola: 'Hay muchos cambios esperando: prueba en un rato.', aka_con_nombre: 'Recarga la Tienda y prueba de nuevo.' };

/** Cuesta / tienes / te quedan */
const Cuenta = ({ liga, n, saldo }) => (
  <dl className="rg-c"><div><dt>Cuesta</dt><dd><Mon liga={liga} n={n} /></dd></div><div><dt>Tienes</dt><dd><Mon liga={liga} n={String(pts(saldo))} /></dd></div>
    <div className="q"><dt>{n > saldo ? 'Te faltan' : 'Te quedan'}</dt><dd><Mon liga={liga} n={String(pts(Math.abs(saldo - n)))} /></dd></div></dl>
);
const Mal = ({ children }) => (children ? <p className="tt-mal" role="alert">{children}</p> : null);
/** El botón grande de abajo de una ventana */
const BtG = ({ va, disabled, children, ...r }) => <button type="button" className={'bt' + (va ? ' nv-carga' : '')} disabled={disabled || va} aria-busy={va || undefined} {...r}>{children}</button>;
const Dibujo = ({ X, S, id }) => <div className="rg-z"><Vis X={X} S={S} id={id} g /></div>;

/** Regalar una pieza: a quién, y confirmar. Quien la recibe la acepta o no. `mas`: abre las preguntas (cómo juntar Puntos) */
export function HojaRegalar({ liga, S, X, que, alCerrar, alHacer, mas }) {
  const [q, setQ] = useState('');
  const [para, setPara] = useState('');
  const [msg, setMsg] = useState(0);
  const [va, setVa] = useState(false);
  const [mal, setMal] = useState('');
  const [hecho, setHecho] = useState(null);
  const E = usePerfiles();
  const id = que && que.id;
  useEffect(() => { setQ(''); setPara(''); setMsg(0); setVa(false); setMal(''); setHecho(null); }, [id]);
  const yoK = liga.yo && liga.yo.k, qq = norm(q).trim();
  // con quienes más te cruzaste (tus duelos de /api/perfiles); si todavía no tienes, los que van cerca de ti en la Temporada
  const [suyos, cruces] = useMemo(() => {
    const m = new Map(), T = liga.d.tabla || [];
    (((E && E.p && E.p[yoK]) || {}).du || []).forEach(([, r]) => { const f = liga.fila(r); if (f && f.k !== yoK) m.set(f.k, (m.get(f.k) || 0) + 1); });
    const l = [...m.keys()].sort((a, b) => m.get(b) - m.get(a)).slice(0, 6);
    if (l.length) return [l.map((k) => liga.fila(k)), true];
    const i = Math.max(0, T.findIndex((f) => f.k === yoK) - 3);
    return [T.slice(i, i + 7).filter((f) => f.k !== yoK).slice(0, 6), false];
  }, [E, liga, yoK]);
  const p = id ? S.cat.piezas[id] : null;
  if (!p) return <Ventana abierta={false} alCerrar={alCerrar} />;
  const yo = S.yo, precio = hecho ? hecho.precio : precioIt(S, id), falta = precio > yo.saldo, nom = para ? limpio(liga.nombreDe(para)) : '';
  const L = qq ? (liga.d.tabla || []).filter((f) => f.k && f.k !== yoK && norm(f.n).indexOf(qq) >= 0).slice(0, 6) : suyos;
  const mandar = async () => {
    if (va || !para) return;
    setVa(true); setMal('');
    const j = await accionTienda({ accion: 'regalar', para, msg, pieza: id });
    setVa(false);
    if (!j.ok) { setMal(errorTienda(j.error)); sonar('error'); return; }
    sonar('compra'); setHecho({ precio, quedan: Math.max(0, yo.regalos_quedan - 1) });
    if (alHacer) alHacer(j, true);
  };
  const v = <>{hecho ? <Tiras /> : null}<Dibujo X={X} S={S} id={id} />{para ? <><Cara k={para} n={nom} t={0} className="rg-f fd-se" /><b className="gr rg-n">{nom}</b></> : null}</>;
  const vuelta = () => { setPara(''); setMal(''); };
  if (hecho) {
    return (
      <Ventana abierta alCerrar={alCerrar} k="v" className="rg si" paso="ok" v={v} titulo={'Va para ' + nom}
        p={<><BtG onClick={alCerrar}>Listo</BtG>{hecho.quedan ? <Lk onClick={() => { setHecho(null); setPara(''); setQ(''); }}>Regalarle a alguien más</Lk> : null}</>}>
        <p>Le llega a su campana con tu nombre, y lo acepta o no. Si en 14 días no contesta, te vuelven tus {pts(precio)} puntos.</p>
        <p>{hecho.quedan ? 'Te ' + (hecho.quedan === 1 ? 'queda' : 'quedan') + ' ' + pl(hecho.quedan, 'regalo') + ' esta semana.' : 'Era tu último regalo de la semana.'}</p></Ventana>
    );
  }
  if (para) {
    return (
      <Ventana abierta alCerrar={alCerrar} k="a" className="rg" paso={para} v={v} titulo={'¿' + p.n + ' para ' + nom + '?'}
        p={<>{falta ? <BtG onClick={() => { alCerrar(); mas(); }}>Cómo juntar más</BtG> : <BtG va={va} onClick={mandar}>Regalárselo</BtG>}<Lk onClick={vuelta}>Cambiar de persona</Lk></>}>
        <Cuenta liga={liga} n={precio} saldo={yo.saldo} />
        <p>Le llega con tu nombre, y lo acepta o no. Si en 14 días no contesta, te vuelven los puntos.</p>
        {falta ? null : <><h3>¿Le dices algo?</h3><div className="fd-op" role="group" aria-label="Tu mensaje">{MENSAJES.map((m, i) => (i ? <button type="button" key={m} aria-pressed={msg === i} onClick={() => setMsg(msg === i ? 0 : i)}>{m}</button> : null))}</div></>}
        <Mal>{mal}</Mal></Ventana>
    );
  }
  const n = yo.regalos_quedan;
  return (
    <Ventana abierta alCerrar={alCerrar} k="a" className="rg" paso="quien" v={v} titulo="¿Para quién es?"
      p={<p>{n ? 'Te ' + (n === 1 ? 'queda' : 'quedan') + ' ' + pl(n, 'regalo') + ' esta semana. Se renuevan el lunes.' : 'Ya hiciste tus ' + S.cat.regalos_semana + ' regalos de la semana. Vuelven el lunes.'}</p>}>
      <label className="ocu" htmlFor="rgb">Busca por su AKA</label><input className="fd-in" id="rgb" type="text" autoComplete="off" autoCapitalize="off" spellCheck="false" placeholder="Busca por su AKA" value={q} onChange={(e) => setQ(e.target.value)} />
      <div>{L.length ? <><h3>{qq ? (L.length === 1 ? 'Uno' : 'Con ese nombre') : cruces ? 'Con quienes más compites' : 'Los que van cerca de ti'}</h3><ul className="fd-li gr2">{L.map((f) => (
        <li key={f.k}><button type="button" onClick={() => { if (n) setPara(f.k); }}><Cara k={f.k} n={f.n} t={0} /><span><b>{limpio(f.n)}</b>{f.cc ? nombrePais(f.cc) : ''}</span></button></li>))}</ul></>
        : <p className="fd-va">No sale nadie con ese AKA. Tiene que estar verificado y haber rapeado esta temporada.</p>}</div></Ventana>
  );
}

/**
 * Tu combinación: todo lo que te estás probando, de una vez (`comprar-puesto`, como hoy). La lista con el precio de cada
 * una, quitar una, el total y lo que te queda. Al comprarlas te quedan puestas.
 */
export function HojaCombo({ liga, S, X, ids, abierta, alCerrar, quitar, alHacer, mas, sel }) {
  const [va, setVa] = useState(false);
  const [mal, setMal] = useState('');
  const [hecho, setHecho] = useState(null);
  useEffect(() => { if (!abierta) { setVa(false); setMal(''); setHecho(null); } }, [abierta]);
  if (!abierta) return <Ventana abierta={false} alCerrar={alCerrar} />;
  const yo = S.yo, R = totalCombo(S, ids, new Set(yo.inv.map((x) => x.p))), falta = R.total > yo.saldo;
  const cual = ids.find((i) => S.cat.piezas[i].c === 'carta') || ids[0] || sel;
  const v = <>{hecho ? <Tiras /> : null}<Dibujo X={X} S={S} id={cual} /></>;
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
  if (hecho) {
    return (
      <Ventana abierta alCerrar={alCerrar} k="v" paso="ok" v={v} titulo={hecho.n === 1 ? 'Ya es tuya' : 'Ya son tuyas'} p={<BtG onClick={alCerrar}>Listo</BtG>}>
        <p>Compraste {pl(hecho.n, 'pieza')} por <b>{pts(hecho.total)}</b> y ya las llevas puestas. Te quedan <b>{pts(hecho.saldo)}</b> puntos.</p></Ventana>
    );
  }
  return (
    <Ventana abierta alCerrar={alCerrar} k="a" className="rg" v={v} titulo="Tu combinación"
      p={!ids.length ? <BtG onClick={alCerrar}>Ver las piezas</BtG> : falta ? <><BtG onClick={() => { alCerrar(); mas(); }}>Cómo juntar más</BtG><Lk onClick={alCerrar}>Seguir probando</Lk></> : <><BtG va={va} onClick={comprar}>{ids.length > 1 ? 'Comprar las ' + ids.length : 'Comprarla'}</BtG><Lk onClick={alCerrar}>Seguir probando</Lk></>}>
      {ids.length ? <>
        <ul className="fd-li">{R.lineas.map(([id, precio]) => <li key={id}><div><span><b>{S.cat.piezas[id].n}</b>{donde(S.cat.piezas[id])}</span><Mon liga={liga} n={precio} /><Lk onClick={() => quitar(id)}>Quitar<span className="ocu"> {S.cat.piezas[id].n}</span></Lk></div></li>)}
          {R.rebajas.map(([n, baja]) => <li key={'c' + n}><div><span>Completas la colección {n}</span><em>{pts(baja)} menos</em></div></li>)}</ul>
        <Cuenta liga={liga} n={R.total} saldo={yo.saldo} /><p>Al comprarlas te quedan puestas.</p></>
        : <p>Todavía no te dejaste nada puesto. En cualquier pieza, toca «Dejármela puesta» y se suma aquí: una por lugar, para verlas juntas y comprarlas de una vez.</p>}
      <Mal>{mal}</Mal></Ventana>
  );
}

/** Deshacer una compra: dice cuánto vuelve, y pide confirmar */
export function HojaDeshacer({ S, X, id, alCerrar, alHacer }) {
  const [va, setVa] = useState(false);
  const [mal, setMal] = useState('');
  const [hecho, setHecho] = useState(false);
  useEffect(() => { setVa(false); setMal(''); setHecho(false); }, [id]);
  const p = id ? S.cat.piezas[id] : null;
  if (!p) return <Ventana abierta={false} alCerrar={alCerrar} />;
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
    <Ventana abierta alCerrar={alCerrar} k={hecho ? 'v' : 'n'} className="rg" paso={hecho} v={<Dibujo X={X} S={S} id={id} />} titulo={hecho ? 'Compra deshecha' : '¿Deshacer la compra?'}
      p={hecho ? <BtG onClick={alCerrar}>Listo</BtG> : <><BtG va={va} onClick={ir}>Sí, deshacerla</BtG><Lk onClick={alCerrar}>Me la quedo</Lk></>}>
      {hecho ? <p>Tus puntos ya volvieron.</p> : <p>Te vuelven <b>{pts(fila.pagado || 0)}</b> puntos y {p.n} sale de tu Inventario. Se puede una sola vez por pieza{fila.grupo ? ', y lo que compraste junto se deshace junto' : ''}.</p>}
      <Mal>{mal}</Mal></Ventana>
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
 * aparte: con 3 eventos o más, la primera recompensa la pone la Liga.
 */
export function HojaPrecio({ liga, dc, abierta, alCerrar }) {
  usePrecios();
  const [q, setQ] = useState('');
  const [quien, setQuien] = useState('');
  const [monto, setMonto] = useState(0);
  useEffect(() => { if (!abierta) { setQ(''); setQuien(''); setMonto(0); } }, [abierta]);
  const T = liga.d.tienda;
  if (!abierta || !T) return <Ventana abierta={false} alCerrar={alCerrar} />;
  const saldo = W.BILL && W.BILL.ok ? W.BILL.saldo : null, top = recompensas(liga), qq = norm(q).trim(), yoK = liga.yo && liga.yo.k, v = valores();
  const val = (n) => (v[n] || 0) + ((rachaDe(liga, n) || {}).monto || 0);
  if (quien) {
    const f = liga.fila(quien), r = rachaDe(liga, quien), puesto = v[quien] || 0, total = puesto + (r ? r.monto : 0), queda = T.tope - puesto, est = (W.PR_EST || {})[quien] || {}, nom = limpio(quien);
    const poner = () => { if (!dc) { entrar(); return; } if (monto && typeof W.ponerPrecio === 'function') { W.ponerPrecio(quien, monto); setMonto(0); } };
    return (
      <Ventana abierta alCerrar={alCerrar} k={est.ok ? 'v' : 'm'} className="rg" paso={quien} titulo={est.ok ? nom + ' ahora vale más' : '¿Cuánto vale ' + nom + '?'}
        v={<><Cara k={f ? f.k : ''} n={quien} t={0} className="tt-pre" /><b className="gr rg-n">{total ? pts(total) : nom}</b></>}
        p={<><BtG va={!!est.va} disabled={!monto} onClick={poner}>{monto ? 'Ponerle ' + pts(monto) : 'Elige cuánto'}</BtG><Lk onClick={() => { setQuien(''); setMonto(0); }}>Elegir a otra persona</Lk></>}>
        <p>{total ? 'Hoy vale ' + pts(total) + '.' : 'Todavía no tiene precio.'}{r ? ' ' + (r.monto === total ? 'Los pone la Liga' : pts(r.monto) + ' son de la Liga') + ', por su racha de ' + r.racha + '.' : ''} El primero que le gane en un evento se los lleva; si nadie le gana en la semana, vuelven a ti. Nadie ve quién puso.</p>
        <h3>¿Cuánto le pones?</h3>
        <div className="fd-op" role="group" aria-label="Cuánto">{[1, 2, 5, 10].map((x) => T.min * x).map((m) => <button key={m} type="button" aria-pressed={monto === m} disabled={m > queda || !!est.va || (saldo != null && m > saldo)} onClick={() => setMonto(m)}>{pts(m)}</button>)}</div>
        {est.error ? <Mal>{sinEtiquetas(typeof W.errorPrecio === 'function' ? W.errorPrecio(est) : 'No se pudo poner.')}</Mal>
          : <p role="status">{est.ok ? 'Pusiste ' + pts(est.ok) + '.' : monto ? 'Quedaría valiendo ' + pts(total + monto) + '.' + (saldo != null ? ' A ti te quedarían ' + pts(saldo - monto) + '.' : '') : (saldo != null ? 'Tienes ' + pts(saldo) + ' puntos. ' : '') + 'Una persona vale como mucho ' + pts(T.tope) + '.'}</p>}</Ventana>
    );
  }
  const L = qq ? (liga.d.tabla || []).filter((f) => !f.fc && f.k !== yoK && norm(f.n).indexOf(qq) >= 0).slice(0, 6).map((f) => f.n) : top.slice(0, 6).map((x) => x[0]);
  const uno = top.length ? liga.fila(top[0][0]) : null;
  return (
    <Ventana abierta alCerrar={alCerrar} k="m" className="rg" paso="quien" titulo="¿A quién le pones precio?" v={uno ? <><Cara k={uno.k} n={uno.n} t={0} className="tt-pre" /><b className="gr rg-n">{pts(top[0][1])}</b></> : <b className="gr tt-pre0">?</b>}
      p={<p>El primero que le gane en un evento se lleva los puntos. Si nadie le gana en la semana, vuelven a ti.</p>}>
      <label className="ocu" htmlFor="prb">Busca por su AKA</label><input className="fd-in" id="prb" type="text" autoComplete="off" autoCapitalize="off" spellCheck="false" placeholder="Busca por su AKA" value={q} onChange={(e) => setQ(e.target.value)} />
      <div>{L.length ? <><h3>{qq ? (L.length === 1 ? 'Uno' : 'Con ese nombre') : 'Los que más valen hoy'}</h3><ul className="fd-li gr2">{L.map((n) => { const f = liga.fila(n), t = val(n); return (
        <li key={n}><button type="button" onClick={() => setQuien(n)}><Cara k={f ? f.k : ''} n={n} t={0} /><span><b>{limpio(n)}</b>{t ? 'Vale ' + pts(t) : 'Sin precio'}</span></button></li>); })}</ul></>
        : <p className="fd-va">{qq ? 'No sale nadie con ese AKA en la Temporada.' : 'Esta semana nadie tiene precio todavía. Busca a alguien y pónselo tú.'}</p>}</div></Ventana>
  );
}

/** Tus temas que están ahora en la página (las promos tuyas del muro que no vencieron) */
export function promosMias(liga, dc) {
  const yo = (liga.yo && liga.yo.k) || (dc && dc.clave);
  return yo ? (liga.muro || []).filter((it) => it.tipo === 'promo' && (it.ks || []).indexOf(yo) >= 0 && it.hasta && utc(it.hasta) > liga.ahora) : [];
}
/** Cuál de tus temas sigue: lo que compartes sale gratis siete días; esto lo deja otros siete. Confirma antes de cobrar */
export function HojaPromo({ liga, dc, abierta, alCerrar, saldo, alHacer, mas }) {
  const [cual, setCual] = useState('');
  const [est, setEst] = useState({});
  useEffect(() => { if (!abierta) { setCual(''); setEst({}); } }, [abierta]);
  if (!abierta) return <Ventana abierta={false} alCerrar={alCerrar} />;
  const xs = promosMias(liga, dc), x = xs.find((i) => i.id === cual), f = saldo != null ? PROMO_SEMANA - saldo : 0, mas7 = (i) => new Date(utc(i.hasta).getTime() + 7 * 86400000).toISOString(), tit = (i) => limpio(i.tit || 'Tu tema').replace(/\s*#\S+/g, '');
  const pagar = () => {
    if (typeof W.conCuenta !== 'function' || est.va || !x) return;
    setEst({ va: true });
    Promise.resolve(W.conCuenta('/api/avisos/promo-extender', { id: x.id })).then((j) => {
      setEst(j && j.ok ? { ok: j.hasta, n: tit(x), it: x } : { error: (j && j.error) || 'error' });
      if (j && j.ok) { sonar('compra'); if (typeof W.pedirBilletera === 'function') W.pedirBilletera(false); if (alHacer) alHacer(); }
    }).catch(() => setEst({ error: 'red' }));
  };
  const mal = est.error === 'saldo' ? 'No te alcanzan los puntos.' : est.error === 'vencida' ? 'Ya salió de la página.' : est.error === 'no_es_tuya' ? 'Ese tema no es tuyo.' : est.error ? 'No se pudo: prueba de nuevo.' : '';
  const ima = (i, c) => <span className={'pq-i ' + (c || '')} key={i.id}>{i.img ? <Foto src={i.img} alt="" /> : <img src={liga.d.r2 + '/web/h-tema.webp'} alt="" />}</span>;
  const v = <div className="pq-v">{est.ok || x ? ima(est.it || x, 'uno fd-se') : xs.length ? xs.slice(0, 3).map((i, n) => ima(i, 't' + (xs.length === 1 ? 1 : n))) : <span className="pq-i t1"><img src={liga.d.r2 + '/web/h-tema.webp'} alt="" /></span>}</div>;
  if (est.ok) return <Ventana abierta alCerrar={alCerrar} k="v" className="pq" paso="ok" v={v} titulo="Otra semana más" p={<BtG onClick={alCerrar}>Listo</BtG>}><p><b>{est.n}</b> sale hasta {liga.dia(new Date(est.ok).toISOString())} en las historias, en Publicaciones y en tu perfil. Cuando venza, puedes dejarlo otra vez.</p></Ventana>;
  if (!xs.length) return <Ventana abierta alCerrar={alCerrar} k="n" className="pq" v={v} titulo="¿Cuál se queda?" p={<BtG onClick={dc ? alCerrar : entrar}>{dc ? 'Entendido' : 'Entrar con mi cuenta'}</BtG>}><p>Lo que compartes sale gratis siete días. Ahora no tienes ninguno en la página: comparte tu tema o tu video en tu servidor y aparece aquí.</p></Ventana>;
  return (
    <Ventana abierta alCerrar={alCerrar} k="n" className="pq" v={v} titulo="¿Cuál se queda?"
      p={<><p aria-live="polite">{!x ? 'Debajo de cada una dice hasta cuándo sale.' : f > 0 ? 'Te faltan ' + pts(f) + ' puntos.' : <>En vez de {liga.dia(x.hasta)}, sale hasta <b>{liga.dia(mas7(x))}</b>.{saldo != null ? ' Te quedan ' + pts(saldo - PROMO_SEMANA) + ' puntos.' : ''}</>}</p>
        {x && f > 0 ? <BtG onClick={() => { alCerrar(); mas(); }}>Cómo juntar más</BtG> : <BtG va={!!est.va} disabled={!x} onClick={pagar}>Otra semana por {pts(PROMO_SEMANA)}</BtG>}</>}>
      <p>Lo que compartes sale gratis siete días. Elige cuál sigue una semana más.</p>
      <div className="pq-g" role="group" aria-label="Tus temas de ahora">{xs.slice(0, 6).map((i) => <button type="button" key={i.id} aria-pressed={cual === i.id} onClick={() => { setCual(i.id); setEst({}); }}>{ima(i)}<b>{tit(i)}</b><span>{liga.dia(i.hasta)}</span></button>)}</div>
      <Mal>{mal}</Mal></Ventana>
  );
}

/** Cámbiate el AKA: el nombre nuevo, lo que cuesta y lo que te queda; se confirma antes de pedirlo */
export function HojaAka({ liga, S, id, alCerrar, alHacer, mas }) {
  const [nuevo, setNuevo] = useState('');
  const [paso, setPaso] = useState('');
  const [va, setVa] = useState(false);
  const [mal, setMal] = useState('');
  const [clave] = useState(() => Date.now().toString(36) + Math.random().toString(36).slice(2, 8));
  useEffect(() => { setNuevo(''); setPaso(''); setVa(false); setMal(''); }, [id]);
  const p = id ? S.cat.piezas[id] : null;
  if (!p) return <Ventana abierta={false} alCerrar={alCerrar} />;
  const precio = precioIt(S, id), saldo = S.yo.saldo, n = nuevo.trim(), falta = precio > saldo, yoK = liga.yo && liga.yo.k;
  const pedir = async () => {
    if (va) return;
    setVa(true); setMal('');
    const j = await accionTienda({ accion: 'aka', nuevo: n, clave });
    setVa(false);
    if (!j.ok) { setMal(AKA_MAL[j.error] || errorTienda(j.error)); setPaso(''); return; }
    setPaso('hecho'); sonar('compra');
    if (alHacer) alHacer(j, true);
  };
  const v = <>{paso === 'hecho' ? <Tiras /> : null}<Cara k={yoK || ''} n={(liga.yo && liga.yo.n) || '?'} t={0} className="tt-pre" /><b className="gr rg-n">{n || 'Tu AKA'}</b></>;
  if (paso === 'hecho') return <Ventana abierta alCerrar={alCerrar} k="v" className="rg" paso={paso} v={v} titulo={'Ahora eres ' + n} p={<BtG onClick={alCerrar}>Listo</BtG>}><p>Se aplica solo en un rato: en tu tarjeta, los rankings y las llaves. Tus puntos y tu historia siguen contigo.</p></Ventana>;
  if (paso) {
    return (
      <Ventana abierta alCerrar={alCerrar} k="a" className="rg" paso={paso} v={v} titulo={'¿Te llamas ' + n + '?'} p={<><BtG va={va} onClick={pedir}>Sí, cambiármelo</BtG><Lk onClick={() => setPaso('')}>Escribir otro</Lk></>}>
        <Cuenta liga={liga} n={precio} saldo={saldo} /><p>El de ahora queda guardado, así nadie te pierde.</p><Mal>{mal}</Mal></Ventana>
    );
  }
  return (
    <Ventana abierta alCerrar={alCerrar} k="a" className="rg" paso="nuevo" v={v} titulo="Cámbiate el AKA" p={falta ? <><p>Te faltan {pts(precio - saldo)} puntos.</p><BtG onClick={() => { alCerrar(); mas(); }}>Cómo juntar más</BtG></> : <><p>Cuesta {pts(precio)} puntos. Te quedarían {pts(saldo - precio)}.</p><BtG disabled={n.length < 2} onClick={() => setPaso('confirma')}>Seguir</BtG></>}>
      <p>Tu nombre nuevo en la tarjeta, los rankings y las llaves. Tus puntos y tu historia siguen contigo.</p>
      <label className="ocu" htmlFor="akn">Tu AKA nuevo</label><input className="fd-in" id="akn" type="text" value={nuevo} maxLength={20} placeholder="Escribe tu AKA nuevo" onChange={(e) => { setNuevo(e.target.value); setMal(''); }} autoComplete="off" spellCheck="false" /><Mal>{mal}</Mal></Ventana>
  );
}
