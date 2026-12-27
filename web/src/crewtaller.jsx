// 🛠️ EL TALLER DE LA TARJETA DE CREW (27/12/2026, Dlx: «que los líderes puedan seleccionar y mover las cosas, o intercambiar
// lugares con cosas»). Es el editor entero, funcionando: su ropa está en web/src/css/crewtaller.css, y todo sale de
// estas dos cosas, `useCarta()` y `<Lienzo>`. Ninguna regla vive acá: las pone bot/crew_carta.js.
//
// ✋ CÓMO SE MUEVE: tocar una pieza la elige; arrastrarla la mueve, y si se suelta encima de otra, cambian de lugar. Sin
// arrastrar también se puede: «Cambiar de lugar» y se toca la otra, o las flechas. Con el teclado, Tab y las flechas.
import { useRef, useState } from 'react';
import { CartaCrew, liderDe, useCarta } from './crewcarta.jsx';
import * as C from '../../bot/crew_carta.js';

const pct = (c) => { const r = C.enPixeles(c); return { left: (r.x * 100) / C.ANCHO + '%', top: (r.y * 100) / C.ALTO + '%', width: (r.w * 100) / C.ANCHO + '%', height: (r.h * 100) / C.ALTO + '%' }; };
const FLECHA = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };

/** La tarjeta con sus piezas para tocar. `ed`: lo de `useCarta()`; `datos`: lo que pide `<CartaCrew>`. */
export function Lienzo({ ed, datos }) {
  const caja = useRef(null), [va, ponVa] = useState(null);
  const { carta } = ed;
  const cuadros = (e) => { const r = caja.current.getBoundingClientRect(); return C.enCuadros(((e.clientX - r.left) * C.ANCHO) / r.width, ((e.clientY - r.top) * C.ALTO) / r.height); };
  const baja = (q) => (e) => { if (e.button) return; const [x, y] = cuadros(e), c = C.caja(carta, q); e.currentTarget.setPointerCapture(e.pointerId); ponVa({ q, x0: e.clientX, y0: e.clientY, dx: x - c.x, dy: y - c.y, movio: false, r: null, c }); };
  const mueve = (e) => {
    if (!va) return;
    if (!va.movio && Math.hypot(e.clientX - va.x0, e.clientY - va.y0) < 7) return;
    const [x, y] = cuadros(e), X = x - va.dx, Y = y - va.dy;
    // el resultado se calcula una vez por cuadro, no por cada píxel
    const k = Math.round(X) + '.' + Math.round(Y);
    ponVa({ ...va, movio: true, c: { ...va.c, x: X, y: Y }, k, r: va.k === k ? va.r : C.soltar(carta, va.q, X, Y) });
  };
  const suelta = () => { if (!va) return; const { q, movio, c } = va; ponVa(null); if (movio) { ed.elegir(q); ed.soltar(q, c.x, c.y); } else ed.tocar(q); };
  const mal = new Set(ed.problemas.flatMap((p) => p.slice(1)));
  const qs = Object.keys(carta.piezas);
  // el logo de fondo no tapa a las demás: va primero
  qs.sort((a, b) => (C.caja(carta, b).h - C.caja(carta, a).h));
  const cae = va && va.r && va.r.hizo !== 'nada' && va.r.hizo !== 'cambio' ? C.caja(va.r.carta, va.q) : null;
  return (
    <div className="ct-lienzo" ref={caja}>
      <CartaCrew {...datos} carta={carta} />
      <div className="ct-capa">
        {qs.map((q) => {
          const yo = va && va.movio && va.q === q, otra = va && va.r && va.r.hizo === 'cambio' && va.r.con === q;
          return <div key={q} role="button" tabIndex={0} aria-pressed={ed.elegida === q} aria-label={C.NOMBRE_PIEZA[q]} style={pct(yo ? va.c : C.caja(carta, q))}
            className={'ct-pieza' + (ed.elegida === q ? ' ct-si' : '') + (yo ? ' ct-va' : '') + (otra ? ' ct-cambia' : '') + (mal.has(q) ? ' ct-mal' : '') + (ed.cambiando && ed.elegida !== q ? ' ct-espera' : '')}
            onPointerDown={carta.piezas[q].t === 'fondo' ? undefined : baja(q)} onPointerMove={mueve} onPointerUp={suelta} onPointerCancel={() => ponVa(null)}
            onClick={carta.piezas[q].t === 'fondo' ? () => ed.elegir(q) : undefined}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ed.tocar(q); } else if (FLECHA[e.key]) { e.preventDefault(); ed.elegir(q); ed.empujar(q, ...FLECHA[e.key]); } }} />;
        })}
        {cae ? <div className="ct-cae" style={pct(cae)} /> : null}
      </div>
    </div>
  );
}

const Fichas = ({ de, es, al, nombre }) => <div className="ct-fila">{Object.keys(de).map((k) => <button type="button" key={k} aria-pressed={String(es) === k} onClick={() => al(k)}>{nombre ? nombre(k) : de[k]}</button>)}</div>;
const TALLAS = { c: 'Chica', b: 'Angosta', m: 'Mediana', a: 'Alta', l: 'Media grande', g: 'Grande', q: 'Muy grande', x: 'Enorme', v: 'De costado', fondo: 'De fondo' };
const LADOS = { izq: 'Izquierda', centro: 'Centro', der: 'Derecha' };

/** Lo que se le hace a la pieza elegida. */
export function Pieza({ ed }) {
  const q = ed.elegida, p = ed.carta.piezas[q];
  if (!p) return <div className="ct-herr"><p className="ct-nombre">Toca una pieza</p><p style={{ margin: 0 }}>Arrástrala adonde quieras. Si la sueltas encima de otra, cambian de lugar.</p></div>;
  const fondo = p.t === 'fondo', tallas = C.PIEZAS[q] ? Object.keys(C.PIEZAS[q]) : [];
  return (
    <div className="ct-herr">
      <p className="ct-nombre">{C.NOMBRE_PIEZA[q]}</p>
      {fondo ? null : <><button type="button" className="ct-cam" aria-pressed={ed.cambiando} onClick={ed.pedirCambio}>{ed.cambiando ? 'Ahora toca la otra pieza' : 'Cambiar de lugar con otra'}</button>
        <div className="ct-flechas">{[['←', 'izquierda', -1, 0], ['↑', 'arriba', 0, -1], ['↓', 'abajo', 0, 1], ['→', 'derecha', 1, 0]].map(([s, n, x, y]) => <button type="button" key={n} aria-label={'Mover a la ' + n} onClick={() => ed.empujar(q, x, y)}>{s}</button>)}</div></>}
      {tallas.length > 1 ? <Fichas de={Object.fromEntries(tallas.map((t) => [t, TALLAS[t]]))} es={p.t} al={(t) => ed.poner(q, t)} /> : null}
      {fondo ? null : <Fichas de={LADOS} es={p.lado} al={(l) => ed.alinear(q, l)} />}
      {(fondo && q !== 'foto') || Object.keys(C.pielesDe(q)).length < 2 ? null : <Fichas de={fondo ? { suelta: 'Se apaga abajo', rasgada: 'Papel roto', borde: 'Corte recto', fundida: 'Se deshace en puntos' } : C.pielesDe(q)} es={p.piel || 'suelta'} al={(piel) => ed.vestir(q, { piel })} />}
      {['logo', 'tier', 'foto', 'pais'].includes(q) ? null : <Fichas de={{ texto: 'Color de letra', acento: 'Color de acento' }} es={p.tinta || C.tintaDe(q)} al={(tinta) => ed.vestir(q, { tinta })} />}
      <div className="ct-fila">
        {fondo ? null : <button type="button" onClick={() => ed.vestir(q, { giro: C.GIROS[(C.GIROS.indexOf(p.giro || 0) + 1) % C.GIROS.length] })}>{'Inclinar' + (p.giro ? ' (' + p.giro + '°)' : '')}</button>}
        {C.OBLIGATORIAS.includes(q) ? null : <button type="button" onClick={() => ed.sacar(q)}>Sacar</button>}
      </div>
    </div>
  );
}

/** Una lista del catálogo, cada opción dibujada en la tarjeta de la crew. */
function Opciones({ ed, datos, lista, meritos }) {
  return <div className="ct-ops">{C.opciones(lista, meritos).map((o) => <button type="button" className="ct-op" key={o.k} aria-pressed={ed.carta[lista] === o.k} onClick={() => ed.ponerDe(lista, o.k)}>
    <CartaCrew {...datos} carta={C.con1(ed.carta, lista, o.k)} quieta={lista !== 'efecto'} />{o.nombre}{o.abierta ? null : <small>{'Falta: ' + o.falta}</small>}</button>)}</div>;
}

const COLORES = { a: 'Fondo', b: 'Segundo fondo', texto: 'Letra', acento: 'Acento', cmarco: 'Marco' };
const PESTANAS = { plantillas: 'Para empezar', piezas: 'Piezas', silueta: 'Forma', escena: 'Escena', fondo: 'Fondo', textura: 'Textura', marco: 'Marco', letra: 'Letra', color: 'Colores', efecto: 'Efecto' };
const NIVEL = { 1: 'Suave', 2: 'Medio', 3: 'Fuerte' };

/** `datos`: lo que pide `<CartaCrew>`, sin `de`: acá se elige con quién se mira, porque el modelo es de todos. */
/** Lo que le falta a la crew para tener su tarjeta, en palabras. */
export function faltaGente(g) {
  const f = g.faltan === 1 ? 'Falta 1 miembro verificado' : 'Faltan ' + g.faltan + ' miembros verificados', d = g.hasta ? Math.ceil((g.hasta - Date.now()) / 86400000) : 0;
  if (!g.aprobada) return f + ' para mandarla: puedes ir diseñándola.';
  if (!g.prendida) return f + '. La tarjeta está apagada y el diseño, guardado: vuelve sola cuando sean ' + g.pide + '.';
  return f + '.' + (d ? ' Tienen ' + (d === 1 ? '1 día' : d + ' días') + ' antes de que la tarjeta se apague.' : '');
}
/** `gente`: `mia.carta`, que trae cuántos verificados hay, cuántos faltan y hasta cuándo (`porGente()` de bot/crew_carta.js). */
export function TallerCrew({ inicial, meritos, datos: datosCrew, alMandar, gente }) {
  const ed = useCarta(inicial, meritos), [pes, ponPes] = useState('plantillas'), [quien, ponQuien] = useState('');
  const { carta } = ed, { v } = datosCrew, de = v.ks.includes(quien) ? quien : liderDe(v) || v.ks[0], datos = { ...datosCrew, de };
  return (
    <div className="ct">
      <div className="ct-mesa">
        <label className="ct-quien">Así le queda a <select value={de} onChange={(e) => ponQuien(e.target.value)}>{v.ks.map((k) => <option key={k} value={k}>{(v.filas.find((f) => f.k === k) || {}).n || k}</option>)}</select></label>
        <Lienzo ed={ed} datos={datos} />
        {gente && gente.faltan ? <p className="ct-gente">{faltaGente(gente)}</p> : null}
        <p className="ct-aviso" role="status">{ed.aviso || (ed.noSeLee.length ? 'Con esos colores la letra no se lee' : ed.cerradas.length ? 'Puedes probarlo. Para mandarla falta ganar: ' + ed.cerradas.map(([l, k]) => C.opciones(l, meritos).find((o) => o.k === k).nombre).join(', ') : '')}</p>
        <div className="ct-fila" style={{ justifyContent: 'center' }}>
          <button type="button" disabled={!ed.puedeDeshacer} onClick={ed.deshacer}>Deshacer</button><button type="button" disabled={!ed.puedeRehacer} onClick={ed.rehacer}>Rehacer</button><button type="button" onClick={ed.alAzar}>Al azar</button>
          {alMandar ? <button type="button" className="ct-cam" disabled={!ed.lista || ed.cerradas.length > 0 || !!(gente && gente.faltan)} onClick={() => alMandar(carta)}>Mandar a revisar</button> : null}
        </div>
        <Pieza ed={ed} />
      </div>
      <div className="ct-panel">
        <div className="ct-pest">{Object.keys(PESTANAS).map((k) => <button type="button" key={k} aria-pressed={pes === k} onClick={() => ponPes(k)}>{PESTANAS[k]}</button>)}</div>
        {pes === 'plantillas' ? <div className="ct-ops">{Object.keys(C.PLANTILLAS).map((k) => { const col = Object.keys(C.PALETAS).find((x) => C.PALETAS[x].join() === [carta.a, carta.b, carta.texto, carta.acento, carta.cmarco].join()) || 'liga'; const c = C.desdePlantilla(k, col);
          return <button type="button" className="ct-op" key={k} onClick={() => ed.plantilla(k, col)}><CartaCrew {...datos} carta={c} quieta />{C.PLANTILLAS[k].nombre}</button>; })}</div> : null}
        {pes === 'piezas' ? <>
          {[['Del rapero', (q) => C.DEL_RAPERO.includes(q)], ['De la crew', (q) => !C.DEL_RAPERO.includes(q)]].map(([tit, va]) => <section key={tit}><h2 className="ct-tit">{tit}</h2><div className="ct-fila">{Object.keys(C.PIEZAS).filter((q) => va(q) && !C.OBLIGATORIAS.includes(q) && !C.BLOQUES[q] && q !== 'frase').map((q) => <button type="button" key={q} aria-pressed={!!carta.piezas[q]} onClick={() => { if (carta.piezas[q]) ed.sacar(q); else if (ed.poner(q)) ed.elegir(q); }}>{C.NOMBRE_PIEZA[q]}</button>)}</div></section>)}
          {['suyas', 'cifras'].map((que) => { const cs = carta[que], cat = C.BLOQUES[que]; return <section key={que}><h2 className="ct-tit">{que === 'suyas' ? 'Sus cifras' : 'Las cifras de la crew'}</h2>{que === 'suyas' ? <p style={{ margin: '0 0 10px' }}>Las seis de la Temporada van siempre; puedes sumar hasta dos. Los estilos de juego son de cada uno y salen en el borde derecho.</p> : null}<div className="ct-fila">{Object.keys(cat).map((k) => <button type="button" key={k} title={cat[k][1]} aria-pressed={cs.cuales.includes(k)} disabled={que === 'suyas' && C.SEIS.includes(k)} onClick={() => ed.cifras(cs.cuales.includes(k) ? cs.cuales.filter((x) => x !== k) : cs.cuales.concat(k), cs.forma, que)}>{cat[k][0]}</button>)}</div>
            {cs.cuales.length ? <div style={{ marginTop: 12 }}><Fichas de={{ fila: 'En fila', columna: 'En columna', grilla: 'De a dos', tres: 'De a tres', doble: 'De a tres, a lo ancho' }} es={cs.forma} al={(f) => ed.cifras(cs.cuales, f, que)} /></div> : null}</section>; })}
          <section><h2 className="ct-tit">Una frase</h2><input className="ct-frase" aria-label="La frase de la crew" maxLength={C.FRASE_MAX} defaultValue={carta.frase} placeholder="Del barrio pa’l mundo" onBlur={(e) => { const f = C.fraseCarta(e.target.value); if (f === null || f === carta.frase) return; const c = { ...carta, frase: f }; const n = f && !c.piezas.frase ? C.poner(c, 'frase') : c; ed.cambiar(n || c); }} /></section>
        </> : null}
        {['silueta', 'escena', 'fondo', 'textura', 'marco', 'letra', 'efecto'].includes(pes) ? <Opciones ed={ed} datos={datos} lista={pes} meritos={meritos} /> : null}
        {pes === 'textura' ? <Fichas de={NIVEL} es={carta.fuerza} al={(n) => ed.cambiar({ fuerza: Number(n) })} /> : null}
        {pes === 'escena' && carta.escena !== 'ninguna' ? <Fichas de={{ 1: 'Se ve mucho', 2: 'Medio', 3: 'Se ve poco' }} es={carta.velo} al={(n) => ed.cambiar({ velo: Number(n) })} /> : null}
        {pes === 'color' ? <><div className="ct-ops">{Object.entries(C.PALETAS).map(([k, p]) => <button type="button" className="ct-op" key={k} onClick={() => ed.cambiar({ a: p[0], b: p[1], texto: p[2], acento: p[3], cmarco: p[4] })}><CartaCrew {...datos} quieta carta={{ ...carta, a: p[0], b: p[1], texto: p[2], acento: p[3], cmarco: p[4] }} /><span className="ct-pal">{p.map((c, i) => <i key={i} style={{ background: '#' + c }} />)}</span></button>)}</div>
          <div className="ct-fila" style={{ gap: 20 }}>{Object.keys(COLORES).map((k) => <label className="ct-color" key={k}><input type="color" value={'#' + carta[k]} onChange={(e) => ed.cambiar({ [k]: e.target.value.slice(1).toLowerCase() })} />{COLORES[k]}</label>)}</div></> : null}
      </div>
    </div>
  );
}
