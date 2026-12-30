// 🔴 LA LLAVE EN VIVO (`#/llave/v:<id>`), la de la maqueta pieza por pieza (`vVi()` de perfiles.html): si te toca, la batalla de
// ahora con las dos tarjetas, las que siguen, quiénes quedan en pie con su camino, la llave que se va llenando y los detalles.
// Los datos son los de siempre: `window.VIVO_L`, que la página ya pide cada minuto. No hay ninguna llamada nueva.
// ⚠️ «Ahora» y «Sigue» sólo si la llave se rapea en orden (`leerViva()`): si no, se dice lo que falta y no se adivina.
// ⚠️ Un 5 vidas y una nave de funa no son un cuadro: van con la gente y la lista de batallas. La doble eliminación tiene su página.
import { Fragment, useEffect, useRef, useState } from 'react';
import { quieto } from '../../anima.js';
import { usarCss } from '../../css.js';
import maqE from './entidad_maq.css?inline';
import cssE from './entidad.css?inline';
import maq from './llave_maq.css?inline';
import css from './llave.css?inline';
import { limpio, norm, num, quienMira } from '../../liga.js';
import { accion, aDiscord } from '../../piezas.jsx';
import { vioVivo } from '../../pase.js';
import { Boton, Tarjeta, Vacio } from '../piezas.jsx';
import { AltoFijo } from '../alto.jsx';
import { VentanaReporte } from '../reportar.jsx';
import { escena, ju, nombreSv, pl } from './eventos_util.jsx';
import { Sigue, bajar } from './entidad_util.jsx';
import { Avisame } from './perfiles_sv.jsx';
import { CaraL, Caras, Columnas, Lado, Nadie, Pestana, Rondas, esMio, nomLado, useSinEncoger } from './llave_cuadro.jsx';
import { enFila, esVidas, estado, leerViva, nr, nv, partes, pasos, puntosPorPuesto, quienes, veredictosVivo } from './llave_forma.js';
import { siglaDe } from '../../liga.js';

const W = window;
const VIDAS = 5;

/** La tarjeta grande de quien se está batiendo. Sin tarjeta, su cara y «Todavía sin tarjeta»; un equipo, las dos juntas */
function Grande({ liga, s, g = '', tocar }) {
  const ps = partes(s).slice(0, 2).map((n) => ({ n, f: liga.quien(n) }));
  const n = nomLado(liga, s);
  return (
    <button type="button" className={'px-ct ' + g} onClick={() => tocar(s)} aria-label={n + (g === 'g' ? ', ganó' : '')}>
      <span className={ps.length > 1 ? 'px-dupla' : undefined}>{ps.map((p, i) => (p.f && liga.cartaUrl(p.f.k, 'temporada') ? <Tarjeta key={i} k={p.f.k} lazy={false} />
        : <i key={i} className="s"><CaraL liga={liga} n={p.n} c="g" /><em>Todavía sin tarjeta</em></i>))}</span>
      <b className="gr">{n}</b></button>
  );
}

/**
 * La portada, con los altos de la maqueta: el cuadro de la derecha llega hasta donde llegan las tarjetas con la caja de abajo en su
 * versión más corta, y lo que crezca esa caja se lo cede él. Se mide con una copia escondida: así, cuando la llave cambia, nada se corre.
 */
function Arriba({ tapa, children }) {
  const a = useRef(null), g = useRef(null), z = useRef(null);
  const [h, setH] = useState([0, 0, 0]);
  useEffect(() => {
    if (typeof ResizeObserver !== 'function') return undefined;
    const f = () => {
      const t = a.current, G = g.current, s = z.current;
      if (!t || !G || !s) return;
      const alto = Math.ceil(t.getBoundingClientRect().height), abajo = parseFloat(getComputedStyle(s).minHeight) || s.offsetHeight;
      const n = [alto, alto + Math.max(abajo, 0) + (parseFloat(getComputedStyle(G).rowGap) || 0), Math.ceil(G.children[1].getBoundingClientRect().height)];
      setH((x) => (x.join() === n.join() ? x : n));
    };
    const ro = new ResizeObserver(f);
    [a.current, g.current, z.current].forEach((e) => e && ro.observe(e));
    return () => ro.disconnect();
  }, []);
  return (
    <div className="px-vgw" style={{ '--to': h[0] + 'px', '--tot': h[1] + 'px', '--vs': h[2] + 'px' }}>
      <div className="px-vg3" ref={(e) => { z.current = e && e.querySelector('.px-zs'); }}>{children}</div>
      <div className="px-vgm" aria-hidden="true" inert=""><div className="px-vg3" ref={g}>
        <div className="px-zt" ref={a}>{tapa.map((x, i) => <Fragment key={i}>{x}</Fragment>)}</div>
        <div className="px-zv"><p className="px-ah"><b>Ahora</b> Cuartos</p><div className="px-vs"><span className="px-ct"><span /><b className="gr">A</b></span><i className="gr">vs</i><span className="px-ct"><span /><b className="gr">B</b></span></div></div>
        <div className="px-zs"><div><h3>Después</h3><p><b>Nada más</b>Con esta batalla termina la noche</p></div></div>
      </div></div>
    </div>
  );
}

/** Lo que te toca a ti, en palabras: `[clase, título, frase, botón]` */
function loTuyo({ liga, F, yo, gana, dc, ir, irDc, alCamino, alaLlave }) {
  const nom = (s) => nomLado(liga, s);
  const sinQuien = (l) => (l.c.length === 1 ? nom(l.c[0]) : l.c.length === 2 ? l.c.map(nom).join(' o ') : 'quien pase');
  const mia = (b) => b && b.lados.some((l) => l.c.length === 1 && l.c[0] === yo);
  const rivales = (b) => b.lados.filter((l) => !(l.c.length === 1 && l.c[0] === yo)).map(sinQuien).join(', ');
  const fase = (b) => (b.r === 'Final' ? 'Es la final' : nr(b.r));
  if (F.fin) {
    return F.camp === yo && yo ? ['fin', 'Eres el campeón', 'Le ganaste la final a ' + nom(F.sub) + '.' + (gana ? ' +' + num(gana) + ' puntos.' : ''), <Boton key="b" onClick={() => alCamino(yo)}>Ver tu camino</Boton>]
      : ['fin', 'Ganó ' + nom(F.camp), 'Le ganó la final a ' + nom(F.sub) + '. Los puntos llegan en un rato.', <Boton key="b" onClick={() => alCamino(F.camp)}>Ver su camino</Boton>];
  }
  if (!dc) return ['ent', '¿Rapeas hoy?', 'Entra y aquí te decimos cuándo te toca.', <Boton key="b" onClick={() => accion.entrar()}>Entrar</Boton>];
  if (yo) {
    if (mia(F.va)) return ['toca', 'Te toca', fase(F.va) + ', contra ' + rivales(F.va) + '. Ya puedes entrar a rapear.', irDc];
    if (mia(F.sigue)) return ['prox', 'Eres el próximo', fase(F.sigue) + ', contra ' + rivales(F.sigue) + '. Ve preparando el micro.', irDc];
    const X = pasos(F, yo, true), p = X.find((x) => x.e === 'p');
    if (p) return ['esp', 'Llegaste a ' + (p.r === 'Final' ? 'la final' : /^semi/i.test(p.r) ? 'semis' : nr(p.r).toLowerCase()), 'Te ganó ' + ju(p.t[1].map(nom)) + '. Los puntos llegan cuando termine.', <Boton key="b" onClick={() => alCamino(yo)}>Ver tu camino</Boton>];
    const m = F.seq.find((b) => !b.hecho && mia(b));
    return ['esp', X.some((x) => x.e === 'g') ? 'Ya pasaste' : 'Espera tu turno', m ? 'Esperas en ' + (m.r === 'Final' ? 'la final' : m.r.toLowerCase()) + ': te toca con ' + rivales(m) + '.' : 'Falta saber contra quién vas.', <Boton key="b" onClick={alaLlave}>Ver la llave</Boton>];
  }
  const f = F.total - F.jugadas;
  return ['esp', 'Mira cómo va', (f === 1 ? 'Falta una batalla' : 'Faltan ' + f + ' batallas') + ' para saber quién gana.', irDc];
}

const PESTANAS = [['pun', 'Qué se gana'], ['gen', 'Quiénes compiten'], ['riv', 'Tus rivales'], ['jur', 'El jurado'], ['num', 'En números'], ['ver', '¿Algo está mal?']];

/** Lo de abajo: qué se gana, quiénes compiten, lo que va diciendo el jurado, los números y avisar de un error */
function Detalles({ liga, L, F, gente, estadoDe, anotados, dc, tocar, rivales, ir }) {
  const [, otra] = useState(0);
  const [t, setT] = useState('');
  const [rep, setRep] = useState(false);
  const pts = F ? puntosPorPuesto(liga, L.participantes) : null;
  const m0 = liga.multSv(L.sv), mult = m0 && m0 !== 1 ? m0 : 0;
  const vs = veredictosVivo(L);
  const hay = PESTANAS.filter(([k]) => (k === 'pun' ? pts : k === 'jur' ? vs.length : k === 'riv' ? rivales.length : k === 'ver' ? /^\d{15,22}$/.test(String(L.id)) : true));
  const on = hay.some((x) => x[0] === t) ? t : hay[0][0];
  const g0 = F && F.R[0] ? F.R[0].b : [], grupos = g0.some((b) => b.grupo);
  const nums = [[anotados, 'se anotaron', anotados > gente.length * 1.5 ? 'Más de los que entran' : 'Para esta llave'], [gente.length, gente.some((s) => partes(s).length > 1) ? 'equipos' : 'compiten', F ? 'En esta llave' : 'Con ' + VIDAS + ' vidas'],
    grupos ? [g0.length, 'grupos en ' + nr(F.R[0].r).toLowerCase(), 'De varios raperos'] : null,
    F ? [grupos ? F.total - g0.length : F.total, grupos && F.R[1] ? 'batallas desde ' + nr(F.R[1].r).toLowerCase() : 'batallas', 'Hasta la final'] : [L.rondas.reduce((a, r) => a + r.b.length, 0), 'batallas', 'Hasta ahora']].filter((x) => x && x[0]);
  const con = {
    pun: () => <><ol className="px-pu2 px-pj">{pts.map((p) => <li key={p[0]}><div><b className={'gr ' + p[3]}>{p[0]}</b><strong>{p[1]}</strong><em className="gr">+{num(Math.round(p[2] * (mult || 1)))}</em></div></li>)}</ol><p className="px-ay">{mult ? 'Esta semana ' + siglaDe(L.sv) + ' vale ×' + String(mult).replace('.', ',') + ' y ya está contado. ' : ''}Se suman cuando termina la llave. Es lo que dieron las últimas llaves de este tamaño.</p></>,
    gen: () => <ul className="px-qc">{gente.map((s) => { const e = estadoDe(s); return <li key={s} className={e[1]}><button type="button" onClick={() => tocar(s)}><Caras liga={liga} ls={[s]} /><span><b>{nomLado(liga, s)}</b>{e[0]}</span></button></li>; })}</ul>,
    riv: () => <ul className="px-qc px-riv">{rivales.map((f) => <li key={f.k}><button type="button" onClick={() => ir('r/' + encodeURIComponent(f.k))}><CaraL liga={liga} n={f.n} /><span><b>{liga.aka(f.n, f.k)}</b>Ver su perfil</span></button>
          <Sigue si={liga.sigo(f.k)} onClick={() => { W.alternarSigo(f.k); otra((x) => x + 1); }} /></li>)}</ul>,
    jur: () => <ul className="px-ju">{vs.slice().reverse().map((x, i) => (
          <li key={i}><em>{x.r || 'Batalla ' + (vs.length - i)}</em><p>{x.l.map((s, j) => <span key={j}>{j ? <strong className="gr"> vs </strong> : null}<b>{nomLado(liga, s)}</b></span>)}</p>
            <small>{x.g >= 0 ? 'Ganó ' + nomLado(liga, x.l[x.g]) : x.rep ? 'Réplica: se vuelve a rapear' : x.otro ? x.otro : !i ? 'Se está votando' : 'Sin resultado escrito'}.</small></li>))}</ul>,
    num: () => <dl className="px-nn">{nums.map((n) => <div key={n[1]}><dd className="gr">{num(n[0])}</dd><dt><b>{n[1]}</b>{n[2]}</dt></div>)}</dl>,
    ver: () => <div className="px-vr u"><div><h3>¿Algo está mal?</h3><div className="px-rp" role="group" aria-label="Qué está mal">{['El ganador', 'Falta o sobra alguien', 'Un nombre', 'Otra cosa'].map((r) => <button key={r} type="button" onClick={() => (dc ? setRep(true) : accion.entrar())}>{r}</button>)}</div>
          <p>{dc ? 'Toca qué es y lo revisa una persona.' : 'Con tu cuenta nos puedes avisar.'}</p></div></div>,
  };
  return (
    <section className="px-tl" aria-label="Los detalles"><div className="an">
      <div className="px-ps" role="group" aria-label="Elige qué ver">{hay.map(([k, x]) => <button key={k} type="button" aria-pressed={k === on} onClick={() => setT(k)}>{x}</button>)}</div>
      <Pestana todas={hay.map((x) => con[x[0]]())}>{con[on]()}</Pestana>
      <VentanaReporte tipo="resultado" abierta={rep} alCerrar={() => setRep(false)} de={{ n: 'v:' + L.id, nombre: tituloVivo(liga, L), sub: nombreSv(liga, L.sv), nombres: gente.flatMap(partes).slice(0, 60) }} />
    </div></section>
  );
}

export const tituloVivo = (liga, L) => limpio(L.nombre || '') || 'La llave de ' + nombreSv(liga, L.sv);

/** Un 5 vidas: las vidas que le quedan a cada uno; una nave de funa: quién sigue y en qué ronda cayó cada quien */
function leerLibre(L) {
  if (L.funa) {
    const g = L.funa.map((x) => x[0]), cae = new Map(L.funa.map((x) => [x[0], x[1]])), en = new Map(L.funa.map((x) => [x[0], x[2]]));
    return { gente: g, estadoDe: (s) => (cae.get(s) ? ['Fuera' + (en.get(s) ? ' en la ronda ' + en.get(s) : ''), 'x'] : ['Sigue en pie', 'v']), bats: (L.rondas || []).flatMap((r) => r.b) };
  }
  const bats = (L.rondas || []).flatMap((r) => r.b), vio = new Map(), menos = {};
  bats.forEach((b) => { (b[0] || []).forEach((s) => vio.set(norm(s), vio.get(norm(s)) || s)); if (b[1]) (b[0] || []).filter((s) => norm(s) !== norm(b[1])).forEach((s) => { menos[norm(s)] = (menos[norm(s)] || 0) + 1; }); });
  const q = (s) => Math.max(0, VIDAS - (menos[norm(s)] || 0));
  return { gente: [...vio.values()].sort((a, b) => q(b) - q(a)), estadoDe: (s) => (q(s) ? [q(s) === 1 ? 'Le queda una vida' : 'Le quedan ' + q(s) + ' vidas', 'v'] : ['Sin vidas', 'x']), bats };
}

export default function LlaveViva({ liga, id, ir }) {
  usarCss('n-entidad', maqE + cssE);
  usarCss('n-llave', maq + css);
  const [, otra] = useState(0);
  useEffect(() => { const f = () => otra((x) => x + 1); W.addEventListener('lg:vivo', f); return () => W.removeEventListener('lg:vivo', f); }, []);
  const [ql, setQl] = useState('');
  const [rl, setRl] = useState(null);
  const L = (W.VIVO_L || {})[id] || null;
  const dc = quienMira().dc;
  const seRapea = !!L && !L.terminada;
  // 🎟️ «Mirá una llave en vivo», la Tarea del Pase: con tu cuenta y después de 20 segundos con la llave abierta
  const [conto, setConto] = useState(false);
  useEffect(() => {
    setConto(false);
    if (!dc || !seRapea) return undefined;
    const t = setTimeout(() => vioVivo(id).then((r) => { if (r && r.cuenta) setConto(true); }), 20000);
    return () => clearTimeout(t);
  }, [dc && dc.id, seRapea, id]);
  const kaR = useRef(null), p8R = useSinEncoger(id), arR = useSinEncoger(id);
  if (!L) {
    return <div className="pfx px-hay"><Vacio titulo="Esa llave ya no se está rapeando" texto="Terminó o la borraron. Cuando se revise, sale en Eventos con sus puntos." boton={{ texto: 'Ver los eventos', onClick: () => ir('eventos') }} /></div>;
  }
  const libre = esVidas(L) || (L.funa && !(L.rondas || []).some((r) => /cuartos|semi|octavos/i.test(r.r))) ? leerLibre(L) : null;
  const F = libre ? null : leerViva(L);
  const nom = (s) => nomLado(liga, s);
  const todos = libre ? libre.gente : [...new Set(F.R.flatMap((r) => r.b.flatMap((b) => b.lados.filter((l) => l.c.length === 1).map((l) => l.c[0]))))];
  const yo = todos.find((s) => esMio(liga, s)) || '';
  const fila = libre ? libre.gente : enFila(F);
  if (yo && !fila.includes(yo)) fila.push(yo);
  const estadoDe = libre ? libre.estadoDe : (s) => estado(F, s, s === yo);
  const Q = todos.includes(ql) ? ql : yo || (F && F.camp) || (F && F.va && F.va.lados[0].c[0]) || fila[0] || '';
  const sv = L.sv, ev = liga.anuncioDeLlave(L);
  const orgs = ev ? liga.orgsDe(ev).map((o) => ({ k: o.f ? o.f.k : '', n: limpio(o.f ? o.f.n : o.n) })).filter((o) => o.n) : [];
  const anot = ev ? liga.anotados(ev).length : 0;
  const dd = aDiscord(liga, ev ? { sv, link: ev.link } : { sv, link: (L.links || [])[0] }, true);
  const irDc = dd ? <Boton href={dd.url}>{'Ir a ' + siglaDe(sv)}</Boton> : null;
  const alCamino = (s) => { setQl(s); const e = kaR.current; if (e) e.scrollIntoView({ block: 'nearest', behavior: quieto() ? 'auto' : 'smooth' }); };
  const alaLlave = (e) => bajar(e, 'pfll');
  const fin = libre ? !!L.terminada : F.fin;
  const ultV = libre && libre.bats.length ? libre.bats[libre.bats.length - 1] : null;
  const T = libre ? (fin ? ['fin', 'Ya terminó', 'Los puntos llegan en un rato.', <Boton key="b" onClick={alaLlave}>Ver las batallas</Boton>]
    : !dc ? ['ent', '¿Rapeas hoy?', 'Entra y aquí te decimos cómo vas.', <Boton key="b" onClick={() => accion.entrar()}>Entrar</Boton>]
      : ['esp', yo ? estadoDe(yo)[0] : 'Mira cómo va', yo ? 'Estás en esta llave.' : pl(fila.filter((s) => estadoDe(s)[1] !== 'x').length, 'rapero') + ' en pie.', irDc])
    : loTuyo({ liga, F, yo, gana: F.fin && F.camp === yo ? ((puntosPorPuesto(liga, L.participantes) || [])[0] || [0, 0, 0])[2] * (liga.multSv(L.sv) || 1) : 0, dc, ir, irDc, alCamino, alaLlave });
  // 📏 los cuadros guardan el alto de lo que les puede tocar más tarde: la llave cambia sola cada minuto y nada se corre
  const panel = (t) => <div className={t[0]}><p className="gr">{t[1]}</p><span>{t[2]}</span>{t[3]}</div>;
  const nL = (s) => (s ? nom(s) : ''), larga = todos.map(nL).sort((a, b) => b.length - a.length);
  const luego = [['fin', 'Ganó ' + (larga[0] || ''), 'Le ganó la final a ' + (larga[1] || '') + '. Los puntos llegan en un rato.', <Boton key="b">Ver su camino</Boton>]]
    .concat(yo ? [['prox', 'Eres el próximo', 'Semifinal, contra ' + (larga[0] || '') + ' o ' + (larga[1] || '') + '. Ve preparando el micro.', irDc], ['fin', 'Eres el campeón', 'Le ganaste la final a ' + (larga[0] || '') + '.', <Boton key="b">Ver tu camino</Boton>]] : []);
  // la batalla grande: la de ahora; sin orden, la primera que falta; al terminar, la final
  const b0 = libre ? null : F.fin ? F.R[F.R.length - 1].b[0] : F.va || F.falta || F.sigue || null;
  const conGrupos = !libre && F.R[0] && F.R[0].b.some((b) => b.grupo) && b0 && b0.i > 0 ? F.R[0].b.length : 0;
  const cual = b0 ? (b0.grupo ? nr(b0.r) + ', grupo ' + (b0.j + 1) + ' de ' + F.R[b0.i].b.length : nv(b0.r) + ', batalla ' + (F.seq.indexOf(b0) + 1 - conGrupos) + ' de ' + (F.total - conGrupos)) : '';
  const chica = (t, b) => {
    const cs = b.lados.map((l) => (l.c.length > 2 ? 'quien pase' : l.c.map(nom).join(' o '))), ls = b.todos.length > 3 ? b.lados.map((l) => l.c[0]).filter(Boolean) : b.todos;
    return <div key={t}><h3>{t}</h3>{ls.length ? <Caras liga={liga} ls={ls} /> : null}<p><b>{b.lados.some((l) => !l.c.length) ? 'Falta saber quiénes' : cs.join(' contra ')}</b>{nv(b.r)}</p></div>;
  };
  const chicas = libre ? [] : F.fin ? [F.ter ? <div key="t"><h3>Tercero</h3><Caras liga={liga} ls={[F.ter]} /><p><b>{nom(F.ter)}</b>{F.cuarto ? nom(F.cuarto) + ' quedó cuarto' : ''}</p></div> : null]
    : F.sigue && F.sigue !== b0 ? [chica('Sigue', F.sigue), F.despues ? chica('Después', F.despues) : null]
      : F.va ? [<div key="u"><h3>Después</h3><p><b>Nada más</b>Con esta batalla termina la noche</p></div>] : [];
  const faltan = libre || F.fin ? [] : F.seq.filter((b) => !b.hecho && b !== b0 && b.todos.length);
  const tres = todos.map((s) => [nL(s), s]).sort((a, b) => b[0].length - a[0].length).slice(0, 3);
  const casi = tres.length > 2 && F && F.R.length > 1 ? <><h3>Sigue</h3><Caras liga={liga} ls={tres.map((x) => x[1])} /><p><b>{tres[0][0]} contra {tres[1][0]} o {tres[2][0]}</b>Semifinal</p></> : null;
  const pares = faltan.length && casi ? [[<div key="a">{casi}</div>, <div key="b">{casi}</div>]] : [];
  const enPie = fila.filter((s) => estadoDe(s)[1] !== 'x').length;
  const camino = (Q) => {
    const X = F ? pasos(F, Q, Q === yo) : [];
    const suyas = libre ? libre.bats.filter((b) => (b[0] || []).some((s) => norm(s) === norm(Q))) : [];
    return (
      <>
          <div className="px-kq"><CaraL liga={liga} n={partes(Q)[0]} c="g" /><div><h3 className="gr">{Q === yo && yo ? 'Tu camino' : 'El camino de ' + nom(Q)}</h3><p>{estadoDe(Q)[0]}</p></div></div>
          <ol className="px-k4" style={{ '--nk': Math.max(3, Math.min(5, X.length || 4)) }}>
            {X.map((x, i) => <li key={i} className={x.e}><em>{nv(x.r)}</em>{x.t[1].length ? <Caras liga={liga} ls={x.t[1]} /> : <Nadie />}<span>{x.t[0]}{x.t[1].length ? <strong>{quienes(x, nom, ju)}</strong> : null}</span></li>)}
            {suyas.map((b, i) => { const g = b[1] && norm(b[1]) === norm(Q), o = b[0].filter((s) => norm(s) !== norm(Q)); return <li key={'v' + i} className={!b[1] ? 'va' : g ? 'g' : 'p'}><em>Batalla {i + 1}</em><Caras liga={liga} ls={o} /><span>{!b[1] ? 'Sin resultado, contra' : g ? 'Le ganó a' : 'Perdió con'}<strong>{ju(o.map(nom))}</strong></span></li>; })}
          </ol>
      </>
    );
  };
  const ronda = rl == null ? (b0 ? b0.i : F ? F.R.length - 1 : 0) : rl;
  const lado = (b, l, j) => (l.c.length === 1 ? <Lado key={j} liga={liga} s={l.c[0]} g={!b.hecho ? 'n' : b.pasan.includes(l.c[0]) ? 'g' : 'p'} on={Q === l.c[0]} tocar={setQl} />
    : <span key={j} className="px-l n q">{l.c.length === 2 ? <Caras liga={liga} ls={l.c} /> : <Nadie />}<span>{l.c.length === 2 ? l.c.map(nom).join(' o ') : 'Por definir'}</span></span>);
  const cruce = (b) => (b.grupo && b.hecho ? (
    <div className="px-x gp">{b.pasan.slice(0, 1).map((s) => <Lado key={s} liga={liga} s={s} g="g" on={Q === s} tocar={setQl} />)}
      <p>{b.pasan.length > 1 ? 'Pasó también ' + ju(b.pasan.slice(1).map(nom)) + '. ' : ''}Fuera: {ju(b.todos.filter((s) => !b.pasan.includes(s)).map(nom)) || 'nadie'}</p></div>
  ) : (
    <div className={'px-x ' + (F.R[b.i].b.length < 3 ? 'gr ' : '') + b.e}>{b.e ? <em>{b.e === 'va' ? 'Ahora' : 'Sigue'}</em> : null}{b.lados.map((l, j) => lado(b, l, j))}</div>
  ));
  // 🎯 un buscado suelto que sigue en pie: quien le gane cobra la recompensa
  const busca = fin ? null : ((liga.d.mw || {}).b || []).map((y) => ({ y, s: y.e === 'suelto' ? todos.find((s) => partes(s).some((n) => n === y.n || (y.k && (liga.quien(n) || {}).k === y.k))) : '' })).find((z) => z.s && estadoDe(z.s)[1] !== 'x') || null;
  // tus rivales de esta noche, para seguirlos: con los que ya te cruzaste y el que te toca
  const cruces = !yo ? [] : F ? F.seq.filter((b) => b.lados.some((l) => l.c.length === 1 && l.c[0] === yo)).flatMap((b) => b.lados.filter((l) => l.c.length === 1 && l.c[0] !== yo).map((l) => l.c[0])) : libre.bats.filter((b) => (b[0] || []).some((s) => norm(s) === norm(yo))).flatMap((b) => b[0]);
  const rivales = [...new Map(cruces.flatMap(partes).map((n) => liga.quien(n)).filter((f) => f && !f.nv && f.k !== liga.yo.k).map((f) => [f.k, f])).values()];
  const st = (ev && ev.st) || {}, hace = [];
  if (orgs.length) { const es = (xs) => (xs || []).some((n) => { const f = liga.quien(n); return f ? f.k === orgs[0].k : norm(n) === norm(orgs[0].n); }); if (es(st.j)) hace.push('el jurado'); if (es(st.h)) hace.push('quien presenta'); if (es(st.d)) hace.push('quien pone los beats'); }
  const esc = escena(sv);
  return (
    <div className="pfx px-llv">
      <section className="px-h px-hv" aria-label="Qué pasa ahora">{esc ? <img className="px-fo" src={esc} alt="" /> : null}<div className="an">
        <div className="px-l1"><button type="button" onClick={() => ir('sv/' + sv)} aria-label={nombreSv(liga, sv)}><img className="px-lo" src={liga.logo(sv)} alt="" width="256" height="256" /></button>
          <span><b>{tituloVivo(liga, L)}</b>{orgs.length ? 'Organiza ' + ju(orgs.map((o) => o.n)) + '. ' : ''}{pl(todos.flatMap(partes).length, 'rapero')}{todos.every((s) => partes(s).length === 1) ? ', uno contra uno' : todos.every((s) => partes(s).length === 2) ? ', en duplas' : ''}</span>
          <p className="px-lv"><b className={fin ? 'z' : ''}>{fin ? 'Terminó' : 'En vivo'}</b><span>{fin ? 'Ya no va a cambiar' : conto ? 'Te contó para tu Tarea del Pase' : 'Se actualiza sola cada minuto'}</span></p></div>
        <Arriba tapa={[panel(T)].concat(luego.map(panel))}>
          <div className="px-zt" aria-live="polite">{panel(T)}</div>
          <div className="px-zv">
            {b0 ? <><p className={'px-ah' + (fin ? ' z' : '')}><b>{fin ? 'Terminó' : F.va === b0 ? 'Ahora' : F.sigue === b0 ? 'Sigue' : 'Falta'}</b> {cual}</p>
              {b0.grupo ? <div className="px-vs px-va3">{b0.lados.map((l) => <Grande key={l.c[0]} liga={liga} s={l.c[0]} tocar={alCamino} />)}</div>
                : b0.lados.every((l) => l.c.length === 1) ? <div className="px-vs"><Grande liga={liga} s={b0.lados[0].c[0]} g={fin ? (b0.w === 0 ? 'g' : 'p') : ''} tocar={alCamino} /><i className="gr">vs</i><Grande liga={liga} s={b0.lados[1].c[0]} g={fin ? (b0.w === 1 ? 'g' : 'p') : ''} tocar={alCamino} /></div> : null}</> : null}
            {ultV ? <><p className="px-ah"><b>{ultV[1] ? 'La última' : 'Ahora'}</b> Batalla {libre.bats.length}</p>
              <div className="px-vs">{(ultV[0] || []).slice(0, 2).flatMap((s, i) => [i ? <i key="vs" className="gr">vs</i> : null, <Grande key={s} liga={liga} s={s} g={ultV[1] ? (norm(ultV[1]) === norm(s) ? 'g' : 'p') : ''} tocar={alCamino} />])}</div></> : null}
          </div>
          <AltoFijo className="px-zs" otras={pares}>{chicas}</AltoFijo>
        </Arriba></div></section>
      {fila.length ? <section className="px-pi" aria-label="Quiénes siguen"><div className="an">
        <div className="px-tt"><h2 className="gr">{fin ? 'Así quedaron' : enPie === 1 ? 'Queda uno en pie' : 'Siguen ' + enPie + ' en pie'}</h2><p>{libre ? 'Toca a alguien y mira sus batallas' : 'Toca a alguien y mira por dónde viene y con quién le toca'}</p></div>
        <div className="px-p8" ref={p8R}>{fila.map((s) => { const e = estadoDe(s); return <button key={s} type="button" className={e[1]} aria-pressed={Q === s} onClick={() => setQl(s)}><Caras liga={liga} ls={[s]} /><b>{nom(s)}</b><span>{e[0]}</span></button>; })}</div>
        <div ref={kaR}><AltoFijo className="px-ka" aria-live="polite" otras={F ? fila.map((s) => camino(s)) : []}>{camino(Q)}</AltoFijo></div></div></section> : null}
      <section className="px-ll" id="pfll" aria-label="La llave"><div className="an">
        <div className="px-tt"><h2 className="gr">{libre ? 'Las batallas' : 'La llave'}</h2><p>{libre ? 'En el orden en que se rapearon' : fin ? 'Toca a alguien y arriba sale su camino' : 'Se va llenando sola. Lo que falta también está'}</p></div>
        {libre ? <ol className="px-vb">{libre.bats.map((b, i) => <li key={i} className="px-x"><em>{i + 1}</em>{b[0].map((s) => <Lado key={s} liga={liga} s={s} g={!b[1] ? 'n' : norm(b[1]) === norm(s) ? 'g' : 'p'} on={norm(Q) === norm(s)} tocar={setQl} />)}</li>)}</ol>
          : <><Rondas R={F.R} on={ronda} poner={setRl} que="Elige una ronda" /><div ref={arR}><Columnas R={F.R} on={ronda} raya={!F.parejo} cruce={cruce} /></div></>}
      </div></section>
      <Detalles liga={liga} L={L} F={F} gente={todos} estadoDe={estadoDe} anotados={anot} dc={dc} tocar={alCamino} rivales={rivales} ir={ir} />
      {busca || orgs.length ? <section className="px-xt" aria-label="Lo que también pasa"><div className="an">
        {busca ? <div className="m"><CaraL liga={liga} n={partes(busca.s)[0]} /><p><b className="gr">Se busca a {nom(busca.s)}</b>{busca.y.cn ? limpio(busca.y.cn) + '. ' : ''}Quien le gane aquí se lleva {num(busca.y.v)} puntos de recompensa.</p></div> : null}
        {orgs.length ? <div className="v"><CaraL liga={liga} n={orgs[0].n} /><p><b className="gr">Organiza {ju(orgs.map((o) => o.n))}</b>{hace.length ? 'También es ' + ju(hace) + '.' : 'En ' + nombreSv(liga, sv) + '.'}</p></div> : null}
      </div></section> : null}
      <Y liga={liga} sv={sv} dc={dc} />
    </div>
  );
}

/** «¿Vas a la próxima de FFA?»: la campana de ese servidor */
export function Y({ liga, sv, dc }) {
  return (
    <section className="px-sig" aria-label="¿Y ahora?"><div className="an"><div className="px-yo">
      <h2 className="gr">{dc ? '¿Vas a la próxima de ' + siglaDe(sv) + '?' : 'La próxima puede tener tu nombre'}</h2>
      <p>{dc ? 'Toca y te suena la campana cuando la anuncien.' : 'Entra, elige un servidor y anótate. No pide experiencia.'}</p>
      {dc ? <Avisame sv={sv} c="m" /> : <Boton onClick={() => accion.entrar()}>Entrar</Boton>}
    </div></div></section>
  );
}
