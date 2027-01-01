// MES AWARDS: los premios de cada mes (por servidor y de toda la Liga) y la gala de la Temporada. Votar, los nominados,
// los ganadores de cada mes y cómo se elige. Los datos son `/api/salon` (`useSalon()` de `web/src/mesawards.jsx`); se
// vota con las encuestas de siempre (`window.votar`, las que trae el lobby en `enc`): un voto por cuenta, secreto, y se
// cambia hasta que cierre.
// ⚠️ TODAS LAS FECHAS SALEN DE LOS DATOS (`abre`, `cierra`, `nominados`): aquí no hay ninguna escrita. Antes de que salgan
// los nominados de la gala, el servidor sólo manda cuándo salen: cuándo se vota aparece cuando lo manda.
// ⚠️ Mientras se vota no se ve cuántos votos lleva nadie: el reparto sale al cerrar.
// ⚠️ De los premios sólo se nombran los dos Drops que hoy muestra la Tienda (Nido de dragón y Star Dragon, cuando el
// servidor dice que los da: `drop_sv`). Lo que se gana por votar y los premios de la gala van sin nombre propio.
import { useEffect, useState } from 'react';
import { siglaDe } from '../../liga.js';
import { nomTexto, useSalon } from '../../mesawards.jsx';
import { deTemporada, nominadoDe, votosGala, votosSv } from '../../mesvoto.jsx';
import { Bandera, Boton } from '../piezas.jsx';
import { AltoFijo } from '../alto.jsx';
import { COFRES } from '../../drops.jsx';
import { nombreSv } from './eventos_util.jsx';
import { AvisameDe, Car, Faq, Lo, cap, diaSin, elDia, escenaLg, fondoH, pl, tituloVideo, useEnc } from './ligas_util.jsx';

const LIGA = '__liga';
const GRAD = 'linear-gradient(90deg,rgba(3,3,4,.9) 0 26%,rgba(3,3,4,.1) 62%),linear-gradient(0deg,#030304 1%,transparent 40%)';
const noms = (x) => (x && x.nom) || [];
/** El nombre de un ganador para un titular: la batalla, por sus dos nombres («Zeta y Rubik»); lo demás, sin lo que viene después de «/» o «|» */
const corto = (c, n, une) => (c === 'batalla' || / vs |🆚/.test(n) ? tituloVideo(n.replace(/(\S)\s+(\S+)\s*\|\|/, (m, a, b) => (/ vs |🆚/i.test(n) ? m : a + ' vs ' + b + ' ||')))[0].split(/\s*[/|]\s*/)[0].replace(' contra ', une) : String(n).split(/\s*[/|]\s*/)[0]);
/** Los números de un nominado en palabras: «275.748 puntos, 10 títulos, 14 eventos» */
// «al azar» ya lo dice la línea de arriba de la categoría
const dato = (d) => String(d || '').replace(/ · al azar$/, '').replace(/ pts\b/g, ' puntos').replace(/\s+·\s+/g, ', ');
const xDe = (md, sv, c) => (sv === LIGA ? (md.cats || {})[c] : (((md.sv || {})[sv] || {}).cats || {})[c]) || {};
const catsDe = (S, md, sv) => (!md ? [] : sv === LIGA ? (S.cats || []).filter(([c]) => noms((md.cats || {})[c]).length)
  : (md.sv || {})[sv] ? (S.cats_sv || []).filter(([c]) => noms(((md.sv[sv].cats) || {})[c]).length) : []);
const svsDe = (S, md) => Object.keys((md && md.sv) || {}).filter((sv) => catsDe(S, md, sv).length);
const nombreDeSv = (liga, sv) => (sv === LIGA ? 'Toda la Liga' : nombreSv(liga, sv));

/** Quién es un nominado, dibujado: su cara, el logo de su servidor, su bandera o la miniatura de la batalla */
function Quien({ liga, cat, y, z }) {
  const t = nomTexto(liga, cat, y);
  const vid = cat === 'batalla' && y.d === undefined ? y.op : y.vid;
  if (vid) return <span className="th" style={{ width: z * 1.6 }}><img src={'https://i.ytimg.com/vi/' + encodeURIComponent(vid) + '/mqdefault.jpg'} alt="" loading="lazy" decoding="async" /></span>;
  if (cat === 'servidor' && y.d === undefined) return <Lo sv={y.op} z={z} />;
  if (y.cc) return <Bandera cc={y.cc} />;
  if (y.sv && !y.q && y.d !== undefined) return <Lo sv={y.sv} z={z} />;
  return <Car k={t.k} n={t.q} z={z} />;
}
/** De cuándo a cuándo se vota, con lo que manda el servidor */
function Plazo({ liga, m }) {
  if (!m || !m.abre || !m.cierra) return null;
  return (
    <div className="lg-pz2">
      <dl><div><dt>{m.votando ? 'Abrió' : 'Abre'}</dt><dd>{cap(elDia(liga, m.abre))}</dd></div><div><dt>Cierra</dt><dd>{cap(elDia(liga, m.cierra))}</dd></div></dl>
    </div>
  );
}
const W = typeof window !== 'undefined' ? window : {};
/** Por qué no se guardó el voto, con lo que contestó el servidor. «Prueba de nuevo» sólo cuando probar de nuevo sirve */
const porQue = (liga, e) => (e.error === 'no_jugo' ? 'En ' + nombreSv(liga, e.sv) + ' vota quien compitió ahí ese mes o lo tiene como su servidor. Se elige en Tu cuenta.'
  : String(W.errorEnc ? W.errorEnc(e) : 'No pude guardar tu voto. Prueba de nuevo.').replace(/<[^>]+>/g, ''));
/** Las categorías de una boleta: con `encId` se vota tocando; sin él, se miran */
function Categorias({ liga, enc, cats, x, encId, temporada }) {
  return cats.map(([c, n, de]) => {
    const L = noms(x(c));
    const id = encId ? encId(c) : '';
    const E = id && L.length >= 2 ? ((liga.d.enc || []).find((e) => e.id === id) || null) : null;
    const mio = E ? enc.mio[E.id] : '';
    const est = (E && enc.est[E.id]) || {};
    const nombre = temporada ? deTemporada(n) : n;
    return (
      <fieldset key={c}>
        <legend className="gr">{nombre}</legend>
        {de ? <p className="nota">{/^de momento/.test(de) ? cap(temporada ? deTemporada(de) : de) : 'Por ' + (temporada ? deTemporada(de).replace('puntos de Temporada de la temporada', 'puntos de la temporada') : de)}.{L.length < 2 ? ' Un solo nominado: sin votación.' : ''}</p> : null}
        {est.error ? <p className="nota lg-er" role="status">{porQue(liga, est)}</p> : null}
        <div>
          {L.slice(0, 8).map((y) => {
            const t = nomTexto(liga, c, y);
            const cuerpo = <><Quien liga={liga} cat={c} y={y} z={96} /><b>{t.n}</b>{/^al azar entre/.test(t.d) ? null : <small>{dato(t.d)}</small>}</>;
            return E ? <button key={y.op} type="button" aria-pressed={mio === y.op} disabled={!!est.va} aria-label={(mio === y.op ? 'Tu voto: ' : 'Votar a ') + t.n} onClick={() => enc.votar(E.id, y.op)}>{cuerpo}</button>
              : <button key={y.op} type="button" disabled aria-disabled="true">{cuerpo}</button>;
          })}
        </div>
      </fieldset>
    );
  });
}
/** El ganador de una categoría cerrada: cómo se decidió y quiénes más estaban */
/** El lugar de la cara o la miniatura en las copias que sólo guardan el alto */
const Hueco = ({ cat, y, z }) => {
  const vid = cat === 'batalla' && y.d === undefined ? y.op : y.vid;
  return vid ? <span className="th" style={{ width: z * 1.6 }}><i style={{ display: 'block', aspectRatio: '16 / 9' }} /></span> : <i className="lg-k" style={{ '--z': z + 'px' }} />;
};
function Ganador({ liga, c, nombre, x, hueco }) {
  const L = noms(x);
  const w = L.find((y) => y.op === x.gana) || null;
  if (!w) return null;
  const t = nomTexto(liga, c, w);
  const cu = x.cuenta || {};
  const tot = Object.values(cu).reduce((s, n) => s + (Number(n) || 0), 0);
  const otros = L.filter((y) => y.op !== x.gana).sort((a, b) => (Number(cu[b.op]) || 0) - (Number(cu[a.op]) || 0)).slice(0, c === 'batalla' ? 1 : 3);
  return (
    <li>
      <p className="gr">{nombre}</p>
      {hueco ? <Hueco cat={c} y={w} z={132} /> : <Quien liga={liga} cat={c} y={w} z={132} />}
      <b className={'gr' + (t.n.length > 14 ? ' la' : '')}>{t.n}</b>
      <span>{dato(t.d)}</span>
      <small>{x.por === 'votos' && tot ? (Number(cu[x.gana]) || 0) + ' de ' + pl(tot, 'voto', 'votos') : 'Lo decidieron los números'}</small>
      {otros.length ? <p className="nota">También: {otros.map((y) => nomTexto(liga, c, y).n + (x.por === 'votos' && cu[y.op] ? ' (' + cu[y.op] + ')' : '')).join(', ')}.</p> : null}
    </li>
  );
}

// 🏆 lo que se lleva cada ganador de la gala: lo paga `de_gala()` de bot/drops_merito.py con los cofres de `COFRES` (bot/avisos.js)
const PAGA_GALA = [['Rapero', 4, 'cuatro Drops de los buenos y 10.000 puntos'], ['Revelación y Batalla', 3, 'un Drop de los más altos y 5.000 puntos'],
  ['Las demás de personas', 2, 'tres Drops y 2.000 puntos'], ['Servidor, crew, país y liga', null, 'Su lugar en el Salón']];

/** Mientras llega. Si a los 8 segundos no llegó, lo dice: «Cargando» para siempre no se distingue de una página rota */
function Espera() {
  const [no, setNo] = useState(false);
  useEffect(() => { const t = setTimeout(() => setNo(true), 8000); return () => clearTimeout(t); }, []);
  return <section className="lg-no"><div className="an">{no ? <><h1 className="gr">No pude traer los premios</h1><p>Prueba de nuevo.</p><Boton onClick={() => location.reload()}>Reintentar</Boton></> : <p className="lg-carga" role="status">Cargando</p>}</div></section>;
}

export default function Awards({ liga }) {
  const S = useSalon();
  const enc = useEnc();
  const [svB, setSvB] = useState('');
  const [mesG, setMesG] = useState('');
  const [svG, setSvG] = useState('');
  const [luz, setLuz] = useState('');
  const [otras, setOtras] = useState(false);
  // 🏟️ «Tu servidor» (Tu cuenta) también vota, aunque ahí no haya competido: la boleta se abre en el suyo y no en el primero de la lista
  const [, setMs] = useState(0);
  useEffect(() => {
    const f = () => setMs((n) => n + 1);
    W.addEventListener('lg:cuentaest', f);
    if (W.DC && W.pedirMiServidor) W.pedirMiServidor();
    return () => W.removeEventListener('lg:cuentaest', f);
  }, []);
  if (!S) return <Espera />;
  const mios = [W.MISV && W.MISV.sv, liga.yo && liga.yo.sv].filter(Boolean);
  const ab = S.abierto && (svsDe(S, S.abierto).length || catsDe(S, S.abierto, LIGA).length) ? S.abierto : null;
  const viv = !ab && S.vivo ? S.vivo : null;
  const hist = S.hist || [];
  const g = S.gala || null;
  const galaVota = !!(g && g.cats && g.votando && !g.cerrado);
  const galaNom = !!(g && g.cats && !g.votando && !g.cerrado);
  const galaFin = !!(g && g.cats && g.cerrado);
  const premio = S.drop_sv ? 'El Rapero del mes gana un Nido de dragón y los demás un Star Dragon: son Drops con un premio adentro.' : '';
  const galaN = String((g && (g.nombre || g.temp)) || '');
  const deGala = /^(la|el) /i.test(galaN) ? galaN : 'la ' + galaN;

  // ── la boleta del mes: por servidor (el tuyo primero) y la de toda la Liga ──
  const svsB = ab ? svsDe(S, ab).concat(catsDe(S, ab, LIGA).length ? [LIGA] : []) : [];
  const miSv = mios.find((s) => svsB.includes(s)) || '';
  const sb = svsB.includes(svB) ? svB : miSv || svsB[0] || '';
  const vB = ab && sb && sb !== LIGA ? votosSv(enc, S, sb) : null;
  const encIdB = (c) => (ab && ab.votando ? 'mes:' + ab.mes + ':' + (sb === LIGA ? '' : sb + ':') + c : '');

  // ── los ganadores: mes y servidor ──
  const mg = hist.find((m) => m.mes === mesG) || hist[0] || null;
  const svsG = mg ? svsDe(S, mg) : [];
  const sg = svsG.includes(svG) ? svG : mios.find((s) => svsG.includes(s)) || svsG[0] || '';
  const ganaL = (m) => catsDe(S, m, LIGA).filter(([c]) => xDe(m, LIGA, c).gana);
  // los premios de toda la Liga: los del mes elegido; si ese mes no tuvo, los del último que sí
  const ml = mg && ganaL(mg).length ? mg : hist.find((m) => ganaL(m).length) || null;
  const ligaG = ml ? ganaL(ml) : [];
  const lz = ligaG.find(([c]) => c === luz) || ligaG[0] || null;
  const ganaEn = (l) => { const x = xDe(ml, LIGA, l[0]); return noms(x).find((y) => y.op === x.gana) || null; };
  const lzW = lz ? ganaEn(lz) : null;
  // el premio elegido, en grande: tocar otro no mueve la página
  const brilla = (l, hueco) => {
    const w = ganaEn(l), t = nomTexto(liga, l[0], w);
    return (
      <>
        {hueco ? <Hueco cat={l[0]} y={w} z={110} /> : <Quien liga={liga} cat={l[0]} y={w} z={110} />}
        <div><p>{String(l[1]).replace(/ del mes$/i, ' de ' + String(ml.nombre || 'ese mes').toLowerCase())}</p><b className="gr">{corto(l[0], t.n, ' contra ')}</b>
          <span>{cap(dato(t.d))}{xDe(ml, LIGA, l[0]).por === 'votos' ? '. Lo eligieron los votos.' : '. Lo decidieron los números del mes.'}</span></div>
      </>
    );
  };
  // los ganadores de cada servidor: en computadora la lista guarda el alto de la más larga (en celular no, quedaría un hueco)
  const deSv = (m, s, hueco) => catsDe(S, m, s).map(([c, n]) => <Ganador key={c} liga={liga} c={c} nombre={String(n).replace(/ del mes$/i, '')} x={xDe(m, s, c)} hueco={hueco} />);

  // ── la gala ──
  const vG = g && g.cats ? votosGala(enc, S) : null;
  const gx = (c) => ((g && g.cats) || {})[c] || {};
  const gPrinc = g && g.cats ? (S.cats || []).filter((c) => !c[3] && noms(gx(c[0])).length) : [];
  const gResto = g && g.cats ? (S.cats || []).filter((c) => c[3] && noms(gx(c[0])).length) : [];
  const gEnc = (c) => (galaVota ? 'mes:' + String(g.temp || '').toLowerCase() + ':' + c : '');

  // con la gala nominada o votándose, va primero: le gana al mes (los de diciembre se votan los mismos días y van debajo)
  const galaYa = galaVota || galaNom;
  const galaS = g ? (
    <section className="lg-ga" id="lgs-gala">
      <div className="an">
        <h2 className="gr">La gala de {deGala}</h2>
        <p>{galaFin ? 'Ya se votó. Estos son los ganadores de toda la Temporada.'
          : galaVota ? 'Ya salieron los nominados de toda la Temporada. Se vota hasta ' + elDia(liga, g.cierra) + '.'
            : galaNom ? 'Ya salieron los nominados de toda la Temporada. Se vota desde ' + elDia(liga, g.abre) + ' hasta ' + elDia(liga, g.cierra) + '.'
              : g.nominados ? cap(elDia(liga, g.nominados)) + ' salen los nominados de toda la Temporada.' + (g.abre && g.cierra ? ' Se vota desde ' + elDia(liga, g.abre) + ' hasta ' + elDia(liga, g.cierra) + '.' : '') : ''}
          {galaFin ? '' : ' Vota cualquiera con cuenta.'}{vG && vG.N && !galaFin ? ' Si votas las ' + vG.N + ' principales te llevas un ' + COFRES[1] + ': cuatro Drops y 1.000 Puntos de Tienda.' : ''}</p>
        {galaFin ? (
          <div className="lg-mw lg-gv"><ul>{gPrinc.concat(gResto).map(([c, n]) => <Ganador key={c} liga={liga} c={c} nombre={deTemporada(n)} x={gx(c)} />)}</ul></div>
        ) : gPrinc.length ? (
          <div className="lg-bo lg-gv">
            {galaVota && vG && vG.N ? <div className="ct"><p><b className="gr">Votaste {vG.n} de {vG.N}</b>{vG.n >= vG.N ? 'Tu cofre está listo: búscalo en tus Drops.' : ''}</p>
              <span className="bs" aria-hidden="true">{vG.cats.map((c) => <i key={c} className={vG.hechas.includes(c) ? 'si' : ''} />)}</span></div> : null}
            <Categorias liga={liga} enc={enc} cats={gPrinc} x={gx} encId={galaVota ? gEnc : null} temporada />
            {gResto.length ? <p><button type="button" className="lk" aria-expanded={otras} onClick={() => setOtras(!otras)}>{otras ? 'Esconder las otras ' + gResto.length : 'Ver las otras ' + gResto.length}</button></p> : null}
            {otras ? <Categorias liga={liga} enc={enc} cats={gResto} x={gx} encId={galaVota ? gEnc : null} temporada /> : null}
          </div>
        ) : null}
        {!galaFin && !gPrinc.length ? <ul>{PAGA_GALA.map(([t, n, d]) => <li key={t}><b className="gr">{t}</b>{n === null ? d : COFRES[n] + ': ' + d}</li>)}</ul> : null}
        {!galaYa && !galaFin ? <AvisameDe que="gala" texto="Avísame cuando salgan" tono="n" /> : null}
      </div>
    </section>
  ) : null;

  // cuántos días faltan para que abra la votación del mes, por día de calendario de quien mira
  const faltanD = viv && viv.vota ? Math.round((Date.parse(liga.diaClave(viv.vota)) - Date.parse(liga.diaClave(liga.ahora))) / 86400000) : 0;
  const titulo = galaVota ? 'Vota la gala de ' + deGala : galaNom ? 'Ya salieron los nominados de la gala de ' + deGala : ab ? (ab.votando ? 'Vota a los mejores de ' + ab.nombre : 'Ya salieron los nominados de ' + ab.nombre)
    : viv && viv.vota ? 'El ' + diaSin(liga.diaClave(viv.vota)) + ' votas a los mejores de ' + viv.nombre
      : viv ? 'Los nominados de ' + viv.nombre + ' salen ' + elDia(liga, nominadoDe(viv))
      : 'Los premios de cada mes';
  return (
    <>
      <section className="lg-h ms" style={fondoH(escenaLg(liga, 'microfono'), GRAD)}>
        <div className="an">
          <div className="lg-tx">
            <h1 className="gr la">{titulo}</h1>
            <p className="q">Cada mes, cada servidor da hasta {['', '', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho'][(S.cats_sv || []).length] || (S.cats_sv || []).length || 'cuatro'} premios{(S.cats_sv || []).length ? ': ' + S.cats_sv.map((c) => String(c[1]).replace(/ del mes$/i, '').toLowerCase()).join(', ').replace(/, ([^,]+)$/, ' y $1') : ''}.{premio ? ' ' + premio : ''}</p>
            <Plazo liga={liga} m={galaYa ? g : ab} />
            {!ab && !galaYa && viv && viv.vota ? (
              <>
                <div className="lg-pz2"><dl><div><dt>Salen los nominados</dt><dd>{cap(elDia(liga, nominadoDe(viv)).replace(/^el /, '').replace(/ a las? /, ', '))}</dd></div><div><dt>Abre</dt><dd>{cap(elDia(liga, viv.vota).replace(/^el /, '').replace(/ a las? /, ', '))}</dd></div></dl></div>
                {faltanD > 0 ? <p className="cd"><b className="gr">{faltanD}</b><span>{faltanD === 1 ? 'día' : 'días'} para que abra la votación</span></p> : null}
              </>
            ) : null}
            <div className="ac">
              {galaVota ? <Boton href="#/salon/awards/gala">Votar la gala</Boton> : null}
              {ab && ab.votando ? (galaVota ? <a className="lk" href="#/salon/awards/votar">Votar los de {ab.nombre}</a> : <Boton href="#/salon/awards/votar">Votar ahora</Boton>) : null}
              {!galaVota && !(ab && ab.votando) ? <AvisameDe que="mes" texto="Avísame cuando abra" /> : null}
              {ab && !ab.votando ? <a className="lk" href="#/salon/awards/nominados">Ver los nominados</a> : null}
              {hist.length ? <a className="lk" href="#/salon/awards/ganadores">Ver los ganadores</a> : null}
              {g && !galaVota ? <a className="lk" href="#/salon/awards/gala">La gala</a> : null}
            </div>
          </div>
        </div>
      </section>
      {galaYa ? galaS : null}
      {ab && sb ? (
        <section className="lg-bo" id={ab.votando ? 'lgs-votar' : 'lgs-nominados'}>
          <span id={ab.votando ? 'lgs-nominados' : 'lgs-votar'} />
          <div className="an">
            <h2 className="gr">{ab.votando ? 'Toca a tu favorito' : 'Los nominados de ' + ab.nombre}</h2>
            <Plazo liga={liga} m={ab} />
            <p>{ab.votando ? 'En cada servidor vota quien compitió ahí en el mes o lo tiene como suyo. Es secreto y se puede cambiar hasta que cierre.'
              : 'Todavía no se vota. La votación abre ' + elDia(liga, ab.abre) + '.'}</p>
            {svsB.length > 1 ? (
              <div className="lg-sv" role="group" aria-label="Servidor">
                {svsB.map((s) => <button key={s} type="button" aria-pressed={s === sb} aria-label={nombreDeSv(liga, s)} onClick={() => setSvB(s)}>
                  {s === LIGA ? <i className="lg-lo gr td" style={{ '--z': '48px' }}>UL</i> : <Lo sv={s} z={48} />}{s === LIGA ? 'La Liga' : siglaDe(s)}</button>)}
              </div>
            ) : null}
            <div>
              {ab.votando && vB && vB.N ? (
                <div className="ct"><p><b className="gr">Votaste {vB.n} de {vB.N}</b>{vB.n >= vB.N ? 'Tu cofre está listo: búscalo en tus Drops.' : 'Vota ' + (vB.N > 1 ? 'las ' + vB.N : 'la única') + ' y ganas un cofre de Drops.'}</p>
                  <span className="bs" aria-hidden="true">{vB.cats.map((c) => <i key={c} className={vB.hechas.includes(c) ? 'si' : ''} />)}</span></div>
              ) : null}
              <Categorias liga={liga} enc={enc} cats={catsDe(S, ab, sb)} x={(c) => xDe(ab, sb, c)} encId={ab.votando ? encIdB : null} />
            </div>
          </div>
        </section>
      ) : null}
      {mg && (svsG.length || ligaG.length) ? (
        <section className="lg-mw" id="lgs-ganadores">
          <div className="an">
            <h2 className="gr">Los ganadores de cada servidor</h2>
            <div className="lg-fe" role="group" aria-label="Mes">
              {hist.map((m) => <button key={m.mes} type="button" aria-pressed={m.mes === mg.mes} onClick={() => setMesG(m.mes)}>{cap(m.nombre || m.mes)}</button>)}
              {ab || viv ? <button type="button" disabled>{cap((ab || viv).nombre)}, {(ab || viv).cierra ? 'el ' + diaSin(liga.diaClave((ab || viv).cierra)) : 'al cerrar'}</button> : null}
            </div>
            {svsG.length ? (
              <>
                <div className="lg-sv" role="group" aria-label="Servidor">
                  {svsG.map((s) => <button key={s} type="button" aria-pressed={s === sg} aria-label={nombreSv(liga, s)} onClick={() => setSvG(s)}><Lo sv={s} z={48} />{siglaDe(s)}</button>)}
                </div>
                <p className="lg-mc lg-i-mn" aria-live="polite">{nombreSv(liga, sg)}, {mg.nombre || mg.mes}</p>
                <AltoFijo justo como="ul" className="lg-i-mw" otras={svsG.map((s) => deSv(mg, s, true))}>{deSv(mg, sg)}</AltoFijo>
              </>
            ) : null}
          </div>
        </section>
      ) : null}
      {ml && lz && lzW ? (
        <section className="lg-lu">
          <div className="an">
            <h2 className="gr">Los premios de {ml.nombre || ml.mes}</h2>
            <AltoFijo justo className="luz" aria-live="polite" otras={ligaG.filter(ganaEn).map((l) => brilla(l, true))}>{brilla(lz)}</AltoFijo>
            <ul>{ligaG.map(([c, n, , sec]) => {
              const x = xDe(ml, LIGA, c);
              const w = noms(x).find((y) => y.op === x.gana);
              return w ? <li key={c} className={sec ? '' : 'g'}><button type="button" aria-pressed={c === lz[0]} onClick={() => setLuz(c)}><small>{String(n).replace(/ del mes$/i, '')}</small><b className="gr">{corto(c, nomTexto(liga, c, w).n, ' y ')}</b></button></li> : null;
            })}</ul>
          </div>
        </section>
      ) : null}
      {galaYa ? null : galaS}
      <Faq titulo="Cómo se elige" L={[['¿De dónde salen los nominados?', 'De los números del mes: los que más hicieron en cada categoría de ese servidor.'],
        ['¿Y si votan pocos?', 'Si no alcanzan los votos, gana quien tiene los mejores números. En cada premio se dice cómo se decidió.'],
        ['¿Qué gano por votar?', 'Si votas todas las categorías de un servidor, un ' + COFRES[0] + ': tres Drops juntos. Lo abres en la página, en tus Drops.']]} />
    </>
  );
}
