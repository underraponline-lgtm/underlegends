// 🛠️ EL TALLER DE LA TARJETA DE CREW (27/12/2026, Dlx: «que los líderes puedan seleccionar y mover las cosas, o intercambiar
// lugares con cosas», y después: «a menos que nosotros pongamos restricciones… que sigan como nuestra plantilla, pero no del
// todo, sino que pueden intercambiar»). Es el editor entero, funcionando: su ropa está en web/src/css/crewtaller.css, y todo
// sale de estas dos cosas, `useCarta()` y `<Lienzo>`. Ninguna regla vive acá: las pone bot/crew_carta.js.
//
// ✋ CÓMO SE USA: tocar una pieza la elige y enciende las que pueden cambiar de lugar con ella; se arrastra encima de una de
// ésas, o se toca su nombre en el panel. Soltada en cualquier otro lado, vuelve sola. Un lugar vacío se toca y se llena.
import { useEffect, useRef, useState } from 'react';
import { CartaCrew, liderDe, useCarta } from './crewcarta.jsx';
import * as C from '../../bot/crew_carta.js';

/** La tarjeta con sus piezas para tocar. `ed`: lo de `useCarta()`; `datos`: lo que pide `<CartaCrew>`. */
export function Lienzo({ ed, datos, alTag }) {
  const caja = useRef(null), [va, ponVa] = useState(null);
  const { carta } = ed, aire = C.aireDe(carta), rt = C.cajaTag(carta, aire);
  const px = (r) => ({ left: (r.x * 100) / C.ANCHO + '%', top: (r.y * 100) / C.ALTO + '%', width: (r.w * 100) / C.ANCHO + '%', height: (r.h * 100) / C.ALTO + '%' }), pct = (c) => px(C.enPixeles(c, aire));
  const cuadros = (e) => { const r = caja.current.getBoundingClientRect(); return C.enCuadros(((e.clientX - r.left) * C.ANCHO) / r.width, ((e.clientY - r.top) * C.ALTO) / r.height, aire); };
  const baja = (q) => (e) => { if (e.button) return; const [x, y] = cuadros(e), c = C.caja(carta, q); e.currentTarget.setPointerCapture(e.pointerId); ed.elegir(q); ponVa({ q, x0: e.clientX, y0: e.clientY, dx: x - c.x, dy: y - c.y, movio: false, sobre: '', c, puede: C.cambiaCon(carta, q) }); };
  const mueve = (e) => {
    if (!va || (!va.movio && Math.hypot(e.clientX - va.x0, e.clientY - va.y0) < 7)) return;
    const [x, y] = cuadros(e), q = C.queHay({ ...carta, piezas: { ...carta.piezas, [va.q]: undefined } }, x, y);
    ponVa({ ...va, movio: true, c: { ...va.c, x: x - va.dx, y: y - va.dy }, sobre: va.puede.includes(q) ? q : '' });
  };
  const suelta = () => { if (!va) return; const { q, sobre } = va; ponVa(null); if (sobre) ed.intercambiar(q, sobre); };
  // las de fondo no tapan a las demás: van primero
  const qs = Object.keys(carta.piezas).sort((a, b) => { const t = (q) => { const c = C.caja(carta, q); return c.w * c.h; }; return t(b) - t(a); });
  const toca = (q) => (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ed.elegir(q); } };
  return (
    <div className="ct-lienzo" ref={caja}>
      <CartaCrew {...datos} carta={carta} />
      <div className="ct-capa">
        {qs.map((q) => {
          const yo = va && va.movio && va.q === q, fondo = carta.piezas[q].t === 'fondo';
          return <div key={q} role="button" tabIndex={0} aria-pressed={ed.elegida === q} aria-label={C.NOMBRE_PIEZA[q]} style={{ ...pct(yo ? va.c : C.caja(carta, q)), touchAction: fondo ? 'manipulation' : undefined }}
            className={'ct-pieza' + (ed.elegida === q ? ' ct-si' : '') + (yo ? ' ct-va' : '') + (va && va.sobre === q ? ' ct-cambia' : ed.cambia.includes(q) ? ' ct-espera' : '')}
            onPointerDown={fondo ? undefined : baja(q)} onPointerMove={mueve} onPointerUp={suelta} onPointerCancel={() => ponVa(null)}
            onClick={fondo ? () => ed.elegir(q) : undefined} onKeyDown={toca(q)} />;
        })}
        {ed.huecos.filter((h) => !h.va).map((h) => <div key={h.i} role="button" tabIndex={0} aria-pressed={ed.elegida === 'h' + h.i} aria-label="Lugar vacío: elige qué va aquí" style={pct(h.caja)}
          className={'ct-pieza ct-hueco' + (ed.elegida === 'h' + h.i ? ' ct-si' : '')} onClick={() => ed.elegir('h' + h.i)} onKeyDown={toca('h' + h.i)}>+</div>)}
        {rt && alTag ? <div role="button" tabIndex={0} aria-label="El TAG: elige su lugar y su forma" className="ct-pieza ct-eltag" style={{ ...px(rt), transform: rt.giro ? 'rotate(' + rt.giro[0] + 'deg)' : undefined }} onClick={alTag} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); alTag(); } }} /> : null}
      </div>
    </div>
  );
}

const Fichas = ({ de, es, al }) => <div className="ct-fila">{Object.keys(de).map((k) => <button type="button" key={k} aria-pressed={String(es) === k} onClick={() => al(k)}>{de[k]}</button>)}</div>;
const Grupo = ({ tit, children }) => <div className="ct-grupo"><p>{tit}</p>{children}</div>;

/** Lo que se le puede hacer a la pieza elegida, o al lugar vacío: sólo lo que esa plantilla deja. */
export function Pieza({ ed }) {
  const q = ed.elegida, p = ed.carta.piezas[q], h = ed.huecos.find((x) => (x.va ? x.va === q : 'h' + x.i === q));
  if (!q || (!p && !h)) return <div className="ct-herr"><p className="ct-nombre">Toca una pieza</p><p style={{ margin: 0 }}>Se encienden las que pueden cambiar de lugar con ella. Arrástrala encima de una de ésas. Los lugares con un + están vacíos: tócalos para llenarlos.</p></div>;
  const pieles = p ? C.pielesEn(ed.carta, q) : {}, cs = ed.carta.cifras.cuales, alterna = (k) => (cs.includes(k) ? cs.filter((x) => x !== k) : cs.concat(k).slice(-h.cifras));
  return (
    <div className="ct-herr">
      <p className="ct-nombre">{p ? C.NOMBRE_PIEZA[q] : 'Lugar vacío'}</p>
      {ed.cambia.length ? <Grupo tit="Cámbiala de lugar con"><div className="ct-fila">{ed.cambia.map((k) => <button type="button" className="ct-cam" key={k} onClick={() => ed.intercambiar(q, k)}>{C.NOMBRE_PIEZA[k]}</button>)}</div></Grupo> : null}
      {p && C.bandaDe(ed.carta, q) >= 0 ? <button type="button" onClick={() => ed.darVuelta(q)}>⇄ Pasar esta parte al otro lado</button> : null}
      {h ? <Grupo tit="Aquí puede ir"><div className="ct-fila">{h.puede.filter((k) => k !== 'frase').map((k) => <button type="button" key={k} aria-pressed={h.va === k} onClick={() => ed.llenar(h.i, k, cs)}>{C.NOMBRE_PIEZA[k]}</button>)}{h.fijo ? null : <button type="button" aria-pressed={!h.va} onClick={() => ed.llenar(h.i, '')}>Nada</button>}</div>
        {h.puede.includes('frase') ? <input className="ct-frase" aria-label="La frase de la crew" maxLength={C.FRASE_MAX} defaultValue={ed.carta.frase} placeholder="O una frase: Del barrio pa’l mundo" onBlur={(e) => { const f = C.fraseCarta(e.target.value); if (f !== null && f !== ed.carta.frase) ed.frase(h.i, f); }} /> : null}</Grupo> : null}
      {h && h.va === 'cifras' ? <Grupo tit={h.cifras === 1 ? 'Cuál' : 'Cuáles, hasta ' + h.cifras}><div className="ct-fila">{Object.keys(C.CIFRAS).map((k) => <button type="button" key={k} title={C.CIFRAS[k][1]} aria-pressed={cs.includes(k)} onClick={() => { const xs = alterna(k); if (xs.length) ed.llenar(h.i, 'cifras', xs); }}>{C.CIFRAS[k][0]}</button>)}</div></Grupo> : null}
      {Object.keys(pieles).length > 1 ? <Grupo tit="Cómo va puesta"><Fichas de={p.t === 'fondo' ? { ...pieles, suelta: 'Se apaga abajo' } : pieles} es={p.piel || 'suelta'} al={(piel) => ed.vestir(q, { piel })} /></Grupo> : null}
      {!p || C.SIN_TINTA.includes(q) ? null : <Grupo tit="Color"><Fichas de={{ texto: 'El de la letra', acento: 'El de acento' }} es={p.tinta || C.tintaDe(q)} al={(tinta) => ed.vestir(q, { tinta })} /></Grupo>}
    </div>
  );
}

/** Una lista del catálogo, cada opción dibujada en la tarjeta de la crew. */
function Opciones({ ed, datos, lista, meritos }) {
  return <div className="ct-ops">{C.opciones(lista, meritos).filter((o) => C.vaCon(ed.carta.molde, lista, o.k)).map((o) => <button type="button" className="ct-op" key={o.k} aria-pressed={ed.carta[lista] === o.k} onClick={() => ed.ponerDe(lista, o.k)}>
    <CartaCrew {...datos} carta={C.con1(ed.carta, lista, o.k)} quieta={lista !== 'efecto'} />{o.nombre}{o.abierta ? null : <small>{'Falta: ' + o.falta}</small>}</button>)}</div>;
}

const PESTANAS = { ideas: 'Ideas', plantillas: 'Plantilla', silueta: 'Forma', color: 'Colores', tag: 'TAG', escena: 'Escena', fondo: 'Fondo', textura: 'Textura', marco: 'Marco', letra: 'Letra', efecto: 'Efecto' };
const NIVEL = { 1: 'Suave', 2: 'Medio', 3: 'Fuerte' };
const JUEGO = { negra: 'Sobre negro', honda: 'Oscura', llena: 'Todo el color', papel: 'Clara' };
/** Los colores: los de la Liga, o cuatro juegos que salen del color de la crew y se leen siempre. */
function Colores({ ed, datos }) {
  const { carta } = ed, [mio, ponMio] = useState(carta.cmarco), hoy = [carta.a, carta.b, carta.texto, carta.acento, carta.cmarco].join();
  const Op = ({ p, n }) => <button type="button" className="ct-op" aria-pressed={hoy === p.join()} onClick={() => ed.cambiar(C.colores(p))}><CartaCrew {...datos} quieta carta={{ ...carta, ...C.colores(p) }} />{n || null}<span className="ct-pal">{p.map((c, i) => <i key={i} style={{ background: '#' + c }} />)}</span></button>;
  return <><section><h2 className="ct-tit">El color de tu crew</h2><label className="ct-color"><input type="color" value={'#' + mio} onChange={(e) => ponMio(e.target.value.slice(1).toLowerCase())} />Elige uno y sale en cuatro versiones que se leen bien</label>
    <div className="ct-ops" style={{ marginTop: 12 }}>{Object.entries(C.deUnColor(mio)).map(([k, p]) => <Op key={k} p={p} n={JUEGO[k]} />)}</div></section>
    <section><h2 className="ct-tit">Ya combinados</h2><div className="ct-ops">{Object.entries(C.PALETAS).map(([k, p]) => <Op key={k} p={p} />)}</div></section></>;
}

/** Lo que le falta a la crew para tener su tarjeta, en palabras. */
export function faltaGente(g) {
  const f = g.faltan === 1 ? 'Falta 1 miembro verificado' : 'Faltan ' + g.faltan + ' miembros verificados', d = g.hasta ? Math.ceil((g.hasta - Date.now()) / 86400000) : 0;
  if (!g.aprobada) return f + ' para mandarla: puedes ir diseñándola.';
  if (!g.prendida) return f + '. La tarjeta está apagada y el diseño, guardado: vuelve sola cuando sean ' + g.pide + '.';
  return f + '.' + (d ? ' Tienen ' + (d === 1 ? '1 día' : d + ' días') + ' antes de que la tarjeta se apague.' : '');
}
/** Seis maneras de armarla, desde la que tiene ahora: con su plantilla y sus colores. */
function Ideas({ ed, datos, meritos }) {
  const [tanda, ponTanda] = useState(0), [desde, ponDesde] = useState(ed.carta);
  const xs = C.sugerencias(desde, meritos, tanda), otras = () => { ponDesde(ed.carta); ponTanda(tanda + 1); };
  return <section><h2 className="ct-tit">Prueba así</h2><div className="ct-ops">{xs.map((x) => <button type="button" className="ct-op" key={x.nombre} aria-pressed={ed.carta === x.carta} onClick={() => ed.cambiar(x.carta)}><CartaCrew {...datos} carta={x.carta} quieta />{x.nombre}<small>{x.que}</small></button>)}</div>
    <div className="ct-fila" style={{ marginTop: 12 }}><button type="button" onClick={otras}>Otras ideas</button></div></section>;
}
/** 🎭 De qué lado van los estilos de juego de cada quien. El lado que la plantilla cierra se ve apagado, con el porqué. */
function LadoEstilos({ ed }) {
  const cerrado = Object.keys(C.LADOS_ESTILOS).map((l) => C.ladoCerrado(ed.carta, l)).find(Boolean);
  return <div className="ct-herr"><Grupo tit="Los estilos de juego"><div className="ct-fila">{Object.entries(C.LADOS_ESTILOS).map(([l, n]) => <button type="button" key={l} aria-pressed={ed.carta.estilos === l} disabled={!!C.ladoCerrado(ed.carta, l)} onClick={() => ed.estilosA(l)}>{n}</button>)}</div>
    {cerrado ? <p className="ct-porque">{'Del otro lado va «' + C.NOMBRE_PIEZA[cerrado] + '»: pasa esa parte y se abre.'}</p> : null}</Grupo></div>;
}

/** 🏷️ Dónde va el TAG y qué forma tiene, cada opción dibujada. El lugar que esta tarjeta cierra se ve apagado, con el porqué. */
function ElTag({ ed, datos }) {
  const { carta } = ed, cerrado = C.lugaresTag(carta);
  const Op = ({ x, n, si, no }) => <button type="button" className="ct-op" aria-pressed={si} disabled={!!no} onClick={() => ed.tag(x)}><CartaCrew {...datos} quieta carta={no ? carta : C.ponerTag(carta, x)} />{n}{no ? <small>{no}</small> : null}</button>;
  return <><p className="ct-nota">El texto y el color son de cada rapero: el color dice el nivel de su TAG. Tú eliges el lugar y la forma.</p>
    <section><h2 className="ct-tit">Dónde va</h2><div className="ct-ops">{Object.entries(C.LUGARES_TAG).map(([k, n]) => <Op key={k} x={{ lugar: k }} n={n} si={carta.tag.lugar === k} no={cerrado[k]} />)}</div></section>
    <section><h2 className="ct-tit">Qué forma tiene</h2><div className="ct-ops">{Object.entries(C.FORMAS_TAG).map(([k, n]) => <Op key={k} x={{ forma: k }} n={n} si={carta.tag.forma === k} />)}</div></section></>;
}

/** `gente`: `mia.carta`, que trae cuántos verificados hay, cuántos faltan y hasta cuándo (`porGente()` de bot/crew_carta.js).
 *  `datos`: lo que pide `<CartaCrew>`, sin `de`: acá se elige con quién se mira, porque el modelo es de todos.
 *  `alCambiar(carta)`: con cada cambio que se puede guardar. `noManda`: hoy no se puede mandar (quien lo usa dice por qué).
 *  `pie`: lo que va debajo de los botones (si se guardó). */
export function TallerCrew({ inicial, meritos, datos: datosCrew, alMandar, gente, alCambiar, noManda, pie }) {
  const ed = useCarta(inicial, meritos), [pes, ponPes] = useState('ideas'), [quien, ponQuien] = useState('');
  const { carta } = ed, { v } = datosCrew, de = v.ks.includes(quien) ? quien : liderDe(v) || v.ks[0], datos = { ...datosCrew, de }, hoy = [carta.a, carta.b, carta.texto, carta.acento, carta.cmarco];
  const vista = useRef(carta), mesa = useRef(null), panel = useRef(null);
  // con las pestañas fijas, la lista nueva empieza desde arriba y no por la mitad de la anterior
  const abrir = (k) => { ponPes(k); const p = panel.current; if (p && p.getBoundingClientRect().top < 0) p.scrollIntoView({ block: 'start' }); };
  useEffect(() => { if (carta === vista.current || !ed.lista) return; vista.current = carta; if (alCambiar) alCambiar(carta); }, [carta, ed.lista, alCambiar]);
  return (
    <div className="ct">
      <div className="ct-mesa" ref={mesa}>
        <label className="ct-quien">Así le queda a <select value={de} onChange={(e) => ponQuien(e.target.value)}>{v.ks.map((k) => <option key={k} value={k}>{(v.filas.find((f) => f.k === k) || {}).n || k}</option>)}</select></label>
        <Lienzo ed={ed} datos={datos} alTag={() => ponPes('tag')} />
        {gente && gente.faltan ? <p className="ct-gente">{faltaGente(gente)}</p> : null}
        <p className="ct-aviso" role="status">{ed.aviso || (ed.noSeLee.length ? 'Con esos colores la letra no se lee' : ed.cerradas.length ? 'Puedes probarlo. Para mandarla falta ganar: ' + ed.cerradas.map(([l, k]) => C.opciones(l, meritos).find((o) => o.k === k).nombre).join(', ') : '')}</p>
        <div className="ct-fila" style={{ justifyContent: 'center' }}>
          <button type="button" disabled={!ed.puedeDeshacer} onClick={ed.deshacer}>Deshacer</button><button type="button" disabled={!ed.puedeRehacer} onClick={ed.rehacer}>Rehacer</button><button type="button" onClick={ed.alAzar}>Al azar</button>
          {alMandar ? <button type="button" className="ct-cam" disabled={!ed.lista || ed.cerradas.length > 0 || !!noManda || !!(gente && gente.faltan)} onClick={() => alMandar(carta)}>Mandar a revisar</button> : null}
        </div>
        {pie}
        <Pieza ed={ed} /><LadoEstilos ed={ed} />
      </div>
      <div className="ct-panel" ref={panel}>
        {/* 📱 en celular la tarjeta queda más arriba que las opciones: esta va en chico, fija con las pestañas, para ver cómo queda al tocar */}
        <div className="ct-cab">
          <button type="button" className="ct-mini" aria-label="Ver la tarjeta en grande" onClick={() => mesa.current && mesa.current.scrollIntoView({ block: 'start' })}><CartaCrew {...datos} carta={carta} quieta /></button>
          <div className="ct-pest">{Object.keys(PESTANAS).map((k) => <button type="button" key={k} aria-pressed={pes === k} onClick={() => abrir(k)}>{PESTANAS[k]}</button>)}</div>
        </div>
        {C.avisoDe(carta, pes) ? <p className="ct-nota">{C.avisoDe(carta, pes)}</p> : null}
        {pes === 'ideas' ? <Ideas ed={ed} datos={datos} meritos={meritos} /> : pes === 'plantillas' ? <div className="ct-ops">{Object.keys(C.PLANTILLAS).map((k) => <button type="button" className="ct-op" key={k} aria-pressed={carta.molde === k} onClick={() => ed.plantilla(k, hoy)}><CartaCrew {...datos} carta={C.desdePlantilla(k, hoy)} quieta />{C.PLANTILLAS[k].nombre}</button>)}</div>
          : pes === 'color' ? <Colores ed={ed} datos={datos} /> : pes === 'tag' ? <ElTag ed={ed} datos={datos} /> : <Opciones ed={ed} datos={datos} lista={pes} meritos={meritos} />}
        {pes === 'textura' && carta.escena === 'ninguna' ? <Fichas de={NIVEL} es={carta.fuerza} al={(n) => ed.cambiar({ fuerza: Number(n) })} /> : null}
        {pes === 'escena' && carta.escena !== 'ninguna' ? <Fichas de={{ 1: 'Se ve mucho', 2: 'Medio', 3: 'Se ve poco' }} es={carta.velo} al={(n) => ed.cambiar({ velo: Number(n) })} /> : null}
      </div>
    </div>
  );
}
