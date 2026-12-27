// Los temas de la Guía: tarjetas, puntos, rangos, la semana, Se busca y la Tienda, los TAG, página por página y organizar.
// Cada uno elige algo de una lista y lo muestra en un cuadro fijo, al lado: nada empuja la página.
// ⚠️ Sin dato no hay pieza: si la Liga no trae los puntos, los rangos o los pesos, esa parte no se dibuja.
import { useEffect, useState } from 'react';
import { num } from '../../liga.js';
import PL from '../../plantilla_llave.json';
import TAGS from '../../tags_catalogo.json';
import { Boton, Tarjeta } from '../piezas.jsx';
import { BUSCA, COMO, DICE, MIDE, NOTAS, PAGINAS, PIDE, SEMANA } from './guia_textos.jsx';
import { CARTAS, DURA, LLAVES, NOMBRE_CARTA, RAREZA, destino, nombreTag, puestoLargo, quienCon, rangoTexto, rico } from './guia_util.jsx';

const Chips = ({ ops, v, set, etiqueta, cls }) => (
  <div className={'gu-ch' + (cls ? ' ' + cls : '')} role="group" aria-label={etiqueta}>
    {ops.map(([k, n, extra]) => <button key={k} type="button" aria-pressed={k === v} onClick={() => set(k)}>{n}{extra != null ? <i>{extra}</i> : null}</button>)}
  </div>
);

// ── cuatro tarjetas ──
export function Tarjetas({ liga }) {
  const [cual, setCual] = useState('servidor');
  const [dice, setDice] = useState(0);
  const k = quienCon(liga, cual);
  const L = DICE[cual] || [];
  const s = L[Math.min(dice, L.length - 1)];
  const deQuien = k ? (liga.yo && liga.yo.k === k ? 'Es la tuya.' : 'Es la de ' + liga.nombreDe(k, '') + '.') : '';
  return (
    <>
      <div className="gu-t"><h2 className="gr">Cuatro tarjetas con tus números</h2>
        <p>Cada una mide algo distinto y se gana distinto. <b>Toca un nombre y mira qué es.</b> Las pides con <code>/card</code> en el chat de tu servidor.</p></div>
      <Chips ops={CARTAS} v={cual} set={(c) => { setCual(c); setDice(0); }} etiqueta="Qué tarjeta ver" cls="gu-cht" />
      <div className="gu-ta">
        {k ? <figure><Tarjeta k={k} carta={cual} />{deQuien ? <figcaption>{deQuien}</figcaption> : null}</figure> : null}
        <div className="gu-tq">
          <h3 className="gr">{cual === 'competitivo' ? 'La ' : 'La de '}{NOMBRE_CARTA[cual]}</h3>
          <p className="gu-tm">{MIDE[cual]}</p>
          <h4>Qué pide</h4>
          <ul className="gu-tpi">{PIDE[cual].map((t) => <li key={t}>{t}</li>)}</ul>
          <h4>Qué dice</h4>
          <div className="gu-ch gu-td" role="group" aria-label="Cada número de la tarjeta">
            {L.map(([n], i) => <button key={n} type="button" aria-pressed={i === dice} onClick={() => setDice(i)}>{n}</button>)}
          </div>
          {s ? <div className="gu-pq" aria-live="polite"><h4>{s[0]}</h4><p>{s[1]}</p></div> : null}
        </div>
      </div>
    </>
  );
}

// ── cuántos puntos da cada puesto ──
const MULT = [0.5, 1, 1.5, 2, 3, 5];
const xs = (m) => '×' + String(m).replace('.', ',');
export function Puntos({ liga }) {
  const G = (liga.d.guia && liga.d.guia.puntos) || null;
  const [llave, setLlave] = useState('16+');
  const [puesto, setPuesto] = useState('Campeón');
  const [mult, setMult] = useState(1);
  if (!G || !G.tablas || !G.tablas['16+']) return <div className="gu-t"><h2 className="gr">Cuántos puntos da cada puesto</h2><p>Ahora no pude traer la tabla de puntos. Prueba de nuevo en un rato.</p></div>;
  const val = (e, p) => { const f = (G.tablas[e] || []).find((y) => y[0] === p); return f ? f[1] : 0; };
  const p = val(llave, puesto) ? puesto : 'Cuartos';
  const v = Math.round(val(llave, p) * mult);
  const orden = G.tablas['16+'].slice().sort((a, b) => b[1] - a[1]).map((y) => y[0]);
  const tope = val('16+', 'Campeón') || 1;
  const nLlave = (LLAVES.find((y) => y[0] === llave) || [])[1];
  const notas = NOTAS.map(([t, x]) => {
    if (t === 'Walk-in' && Array.isArray(G.walkin)) return [t, 'Quien entra saltándose rondas cobra ' + G.walkin.map(([r, pc], i) => pc + ' % con ' + r + (i === G.walkin.length - 1 ? ' o más' : r === 1 ? ' ronda' : '')).join(', ') + '.'];
    if (t === 'Revivido' && G.revivido != null) return [t, 'Cobra entero su primer puesto y el ' + G.revivido + ' % del final.'];
    if (t === 'Más gente, más puntos') { const a = val('16+', 'Campeón'); const b = val('4-7', 'Campeón'); return a && b ? [t, 'Ganar una llave de 16 o más da ' + num(a) + '. Ganar una de 4 a 7, ' + num(b) + '.'] : null; }
    return [t, x];
  }).filter(Boolean);
  return (
    <>
      <div className="gu-t"><h2 className="gr">Cuántos puntos da cada puesto</h2>
        <p>Son los de tu Temporada. <b>Arma tu resultado:</b> elige la llave, hasta dónde llegaste y el multiplicador de la semana de ese servidor.</p></div>
      <div className="gu-gp">
        <div className="gu-pu">
          <h3>La llave</h3>
          <Chips ops={LLAVES.map(([e, n]) => [e, n + ' raperos'])} v={llave} set={setLlave} etiqueta="Raperos en la llave" />
          <h3>El multiplicador</h3>
          <Chips ops={MULT.map((m) => [m, xs(m)])} v={mult} set={setMult} etiqueta="Multiplicador de la semana" cls="gu-px" />
          <div className="gu-ga" aria-live="polite">
            <b className="gr">{num(v)}</b>
            <p>puntos {COMO[p]} una llave de {nLlave}{mult === 1 ? '' : ', con el ' + xs(mult)}.</p>
          </div>
        </div>
        <ol className="gu-es" aria-label="Hasta dónde llegaste">{orden.map((q) => {
          const w = val(llave, q);
          return (
            <li key={q} className={w ? undefined : 'no'}>
              <button type="button" aria-pressed={q === p} disabled={!w} onClick={() => setPuesto(q)}>
                <span>{puestoLargo(q)}{q === 'Semifinal' ? '*' : ''}</span><i style={{ '--w': ((w * mult) / (tope * 5)) * 100 + '%' }} /><b>{w ? num(Math.round(w * mult)) : 'No hay'}</b>
              </button>
            </li>
          );
        })}</ol>
      </div>
      <ul className="gu-no">{notas.map(([t, x]) => <li key={t}><b>{t}</b>{x}</li>)}</ul>
    </>
  );
}

// ── rangos, Score y OVR ──
export function Rangos({ liga }) {
  const L = liga.d.rangos || [];
  const G = liga.d.guia || {};
  const score = G.score || [];
  const mio = liga.yo && liga.yo.rg ? L.findIndex((r) => r.r === String(liga.yo.rg).replace(/[+-]$/, '')) : -1;
  const [rg, setRg] = useState(mio >= 0 ? mio : Math.min(3, L.length - 1));
  const [parte, setParte] = useState(0);
  if (L.length < 2) return <div className="gu-t"><h2 className="gr">Tu rango es una letra</h2><p>Ahora no pude traer los rangos. Prueba de nuevo en un rato.</p></div>;
  const r = L[rg] || L[0];
  const conf = Array.isArray(G.conf) && G.conf.length ? G.conf.map(([n, pc], i) => (i === G.conf.length - 1 ? 'desde ' + n + ' el ' : 'con ' + n + (n === 1 ? ' evento cuenta el ' : ' el ')) + pc + ' %').join(', ') : '';
  const partes = score.map((x) => [x[1], x[3] + ' %', x[4] || []]).concat(conf ? [['Confianza', '', ['Con pocos eventos tu Score cuenta menos: ' + conf + '.', 'Compite más: cada evento la sube hasta llegar al 100 %.']]] : []);
  const pa = partes[Math.min(parte, partes.length - 1)];
  const req = (liga.d.requisitos || []).find((q) => q.id === 'competitivo');
  const pide = req && (req.pide || []).find((t) => /^\d+ eventos/.test(t));
  const ovr = G.ovr || [];
  const mx = ovr.reduce((m, x) => Math.max(m, x[1]), 1);
  return (
    <>
      <div className="gu-t"><h2 className="gr">Tu rango es una letra, de {L[L.length - 1].r} a {L[0].r}</h2>
        <p>Sale de tu Score, el número que mide qué tan bien compites. Hay una sola letra por persona{pide ? ', y para tenerla hacen falta ' + pide + ' de servidores Tier 1 o 2 en la temporada' : ''}. <b>Toca una letra.</b></p></div>
      <div className="gu-reg" role="group" aria-label={'Los ' + L.length + ' rangos'}>
        {L.map((x, i) => [x, i]).reverse().map(([x, i]) => (
          <button key={x.r} type="button" aria-pressed={i === rg} style={{ '--c': x.color }} onClick={() => setRg(i)}><b className="gr">{x.r}</b><small>{x.min ? 'desde ' + x.min : 'hasta ' + (L[i - 1].min - 1)}</small></button>
        ))}
      </div>
      <div className="gu-rd" style={{ '--c': r.color }} aria-live="polite">
        <b className="gr">{r.r}</b>
        <p><strong>Rango {r.r}{mio === rg ? ', el tuyo' : ''}.</strong> {rangoTexto(L, rg)}{'ABCD'.includes(r.r) ? ' Lleva signo: ' + r.r + '-, ' + r.r + ' y ' + r.r + '+, según en qué tercio estés.' : ''}</p>
      </div>
      {partes.length ? (
        <div className="gu-sp">
          <div><h3 className="gr">De qué está hecho tu Score</h3>
            <div className="gu-sl" role="group" aria-label="Las partes del Score">
              {partes.map(([n, pc], i) => <button key={n} type="button" aria-pressed={i === parte} onClick={() => setParte(i)}><span>{n}</span>{pc ? <i>{pc}</i> : null}</button>)}
            </div></div>
          <div className="gu-bd" aria-live="polite"><h4>{pa[0]}</h4><p>{pa[2][0]}</p>{pa[2][1] ? <p><b>Para subirla:</b> {pa[2][1]}</p> : null}{pa[2][2] ? <p className="gu-bt">Se llena con {pa[2][2]}.</p> : null}</div>
        </div>
      ) : null}
      {ovr.length ? (
        <div className="gu-ov"><div><h3 className="gr">El OVR, de 40 a 99</h3><p>Es el otro número. Mide cuánto hiciste y ordena el ranking de Temporada. Cada parte se compara con la mejor de la temporada.</p></div>
          <ul>{ovr.map((x) => <li key={x[0]} style={{ '--w': (x[1] / mx) * 100 + '%' }}><span>{x[0] === 'Most Wanted' ? 'Se busca' : x[0]}</span><i /><b className="gr">{x[1]} %</b></li>)}</ul></div>
      ) : null}
    </>
  );
}

// ── lo que cambia cada semana ──
export function Semana() {
  const grupos = Object.keys(SEMANA);
  const [sel, setSel] = useState([grupos[0], 0]);
  const x = SEMANA[sel[0]][2][sel[1]];
  return (
    <>
      <div className="gu-t"><h2 className="gr">Lo que cambia cada semana</h2><p>La semana arranca el lunes a las 11 AM, hora del este. Toca algo para ver cómo funciona.</p></div>
      <div className="gu-ca">
        <div className="gu-cg">{grupos.map((g) => (
          <section key={g} className="gu-cr1"><h3 className="gr">{SEMANA[g][0]}</h3><small>{SEMANA[g][1]}</small>
            <div className="gu-ct" role="group" aria-label={SEMANA[g][0]}>
              {SEMANA[g][2].map((it, i) => <button key={it[0]} type="button" aria-pressed={sel[0] === g && sel[1] === i} onClick={() => setSel([g, i])}>{it[0]}</button>)}
            </div></section>
        ))}</div>
        <div className="gu-cd" aria-live="polite"><b className="gr">{x[1]}</b><h4>{x[0]}</h4><p>{x[2]}</p></div>
      </div>
    </>
  );
}

// ── Se busca, votar y la Tienda ──
export function Busca({ liga, ir }) {
  const [sel, setSel] = useState(0);
  const n = liga.d.mw && Array.isArray(liga.d.mw.b) ? liga.d.mw.b.length : 0;
  const x = BUSCA[sel];
  const cifra = x[0] === 'Se busca' ? (n ? [n, 'buscados esta semana'] : null) : [x[1], x[2]];
  const d = destino('p:' + x[4]);
  return (
    <>
      <div className="gu-t"><h2 className="gr">Se busca, votar y la Tienda</h2><p>Cinco cosas que mueven puntos sin estar en una llave.</p></div>
      <div className="gu-mw">
        <div className="gu-ml" role="group" aria-label="Qué ver">{BUSCA.map((it, i) => <button key={it[0]} type="button" className="gr" aria-pressed={i === sel} onClick={() => setSel(i)}>{it[0]}</button>)}</div>
        <article aria-live="polite">
          {cifra ? <p className="gu-mf"><b className="gr">{cifra[0]}</b><span>{cifra[1]}</span></p> : null}
          <div><h3 className="gr">{x[0]}</h3><p>{x[3]}</p>{d && d.ruta ? <button type="button" className="lk" onClick={() => ir(d.ruta)}>{x[5]}</button> : null}</div>
        </article>
      </div>
    </>
  );
}

// ── los TAG ──
const NIVELES = ['t1', 't2', 't3', 't4'];
export function Tags({ liga }) {
  const [cual, setCual] = useState('temporada');
  const [nv, setNv] = useState('t1');
  const [sel, setSel] = useState(0);
  const [de, setDe] = useState(null);
  useEffect(() => {
    let vivo = true;
    fetch('/api/tags', { headers: { accept: 'application/json' } }).then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (vivo) setDe((d && d.de) || null); }).catch(() => {});
    return () => { vivo = false; };
  }, []);
  const lista = ((TAGS.cat || {})[cual] || []).map((t, i) => [t, i]);
  const hay = NIVELES.filter((n) => lista.some(([t]) => t[1] === n));
  const nivel = hay.includes(nv) ? nv : hay[0];
  const vis = lista.filter(([t]) => t[1] === nivel);
  const [t, i0] = vis.find(([, i]) => i === sel) || vis[0] || [null, -1];
  const col = ['temporada', 'competitivo', 'servidor', 'pais'].indexOf(cual);
  let cuantos = null;
  if (de && i0 >= 0) { cuantos = 0; Object.values(de).forEach((v) => { if ((v || [])[col] === i0) cuantos += 1; }); }
  const mio = liga.yo && de && de[liga.yo.k] ? de[liga.yo.k][col] : -1;
  return (
    <>
      <div className="gu-t"><h2 className="gr">Los TAG</h2>
        <p>El cartel de abajo de cada tarjeta. Sale uno solo: el primero que cumples de la lista, o el que elijas entre los que ya ganaste. El mismo hecho no sale en dos tarjetas tuyas.</p></div>
      <div className="gu-tc">
        <Chips ops={CARTAS.map(([c, n]) => [c, n, ((TAGS.cat || {})[c] || []).length])} v={cual} set={(c) => { setCual(c); setSel(-1); }} etiqueta="De qué tarjeta" />
        <Chips ops={hay.map((n) => [n, RAREZA[n] || n])} v={nivel} set={(n) => { setNv(n); setSel(-1); }} etiqueta="Qué rareza" cls="gu-tr" />
      </div>
      <div className="gu-tw">
        <div className="gu-tp">{vis.map(([x, i]) => (
          <button key={x[0]} type="button" className={'gu-pi n' + x[1].slice(1) + (i === mio ? ' tuyo' : '')} aria-pressed={i === i0} onClick={() => setSel(i)}>{nombreTag(x[0])}</button>
        ))}</div>
        {t ? (
          <aside className="gu-tf" aria-live="polite">
            <small>{RAREZA[t[1]] || ''} · {NOMBRE_CARTA[cual]}</small>
            <p className="gu-tfn"><span className={'gu-pi n' + t[1].slice(1)}>{nombreTag(t[0])}</span></p>
            <p>{t[2]}</p>
            <small>{[DURA[t[3]] || '', cuantos == null ? '' : cuantos === 1 ? 'Hoy lo tiene 1' : 'Hoy lo tienen ' + cuantos, i0 === mio ? 'Es el tuyo' : ''].filter(Boolean).join(' · ')}</small>
          </aside>
        ) : null}
      </div>
    </>
  );
}

// ── página por página ──
const RUTA_PAG = { ranking: 'ranking', eventos: 'eventos', tarjetas: 'tarjetas', pase: 'pase', tienda: 'tienda', crews: 'crews', competencias: 'competencias', publicaciones: 'publicaciones', cuenta: 'cuenta' };
export function Paginas({ ir }) {
  const [sel, setSel] = useState(0);
  const c = PAGINAS[sel];
  return (
    <>
      <div className="gu-t"><h2 className="gr">Página por página</h2><p>{c[2]}</p></div>
      <div className="gu-pg9">
        <div className="gu-pl" role="group" aria-label={'Las ' + PAGINAS.length + ' páginas'}>
          {PAGINAS.map((p, i) => <button key={p[0]} type="button" className="gr" aria-pressed={i === sel} onClick={() => setSel(i)}>{p[1]}</button>)}
        </div>
        <div className="gu-pv" aria-live="polite">
          <ol>{c[3].map(([t, x], i) => <li key={t}><b className="gr" aria-hidden="true">{i + 1}</b><div><h3>{t}</h3><p>{x}</p></div></li>)}</ol>
          {RUTA_PAG[c[0]] ? <Boton chico onClick={() => ir(RUTA_PAG[c[0]])}>Abrir {c[1]}</Boton> : null}
        </div>
      </div>
    </>
  );
}

// ── organizas: copia esta llave ──
export function Organizar() {
  const [copiado, setCopiado] = useState(false);
  const copiar = () => {
    try { navigator.clipboard.writeText(PL.ejemplo).then(() => { setCopiado(true); setTimeout(() => setCopiado(false), 2000); }, () => {}); } catch (e) { /* se puede seleccionar a mano */ }
  };
  return (
    <div className="gu-org">
      <div><h2 className="gr">¿Organizas? Copia esta llave</h2>
        <p>Si escribes tu llave así, el bot la lee solo y tus resultados entran al ranking sin preguntarte nada. Es una recomendación: tu llave cuenta igual.</p>
        <ol>{PL.reglas.map((r, i) => <li key={i}>{rico(r)}</li>)}</ol>
        <p>{PL.cierre}</p></div>
      <div className="gu-oe">
        <div className="gu-oh"><b>Ejemplo</b><Boton chico tono="n" hecho={copiado} onClick={copiar} aria-live="polite">{copiado ? 'Copiado' : 'Copiar'}</Boton></div>
        <pre tabIndex={0} aria-label="Ejemplo de llave">{PL.ejemplo}</pre>
      </div>
    </div>
  );
}
