// 🏆 LO DE ABAJO DEL RANKING: «Qué dice tu tarjeta» (las tres, sigla por sigla, con lo que pesa cada cosa y lo que te da a ti) y
// la escalera de rangos. Es `tarjeta()` y `numeros()` del artifact (ranking.html), con sus mismas piezas y clases.
// Los datos son los de hoy:
//  · Temporada: los pesos de `liga.d.guia.ovr` y la cuenta de `sheet/ovr.py` (puntos, eventos y podios con raíz; cazados lineal;
//    cada cosa contra el que más tiene en la tabla). «Te da X de Y» son puntos del número, que va de 40 a 99
//  · Competitiva: las cinco fortalezas de `/api/perfiles` (`dm`, en el orden de `liga.d.guia.score`) y sus pesos
//  · Servidor: lo que hizo en su servidor, contado en `/api/perfiles` (`ev` y `du` de cada uno, y de qué servidor fue cada evento)
//  · la escalera: `liga.d.rangos` y cuántos de la tabla llevan cada letra
// ⚠️ Dónde va el marco amarillo sobre la tarjeta (`POS`) son medidas del dibujo de cada tarjeta: las del artifact.
import { useCallback, useRef, useState } from 'react';
import { limpio, num, siglaDe } from '../../liga.js';
import { Carta, coma, mil, rgDe, wrDe } from './ranking_util.jsx';
import { useAltoDe } from '../alto.jsx';

const TONO = { t: ['var(--v)', '#04110e'], c: ['var(--m)', '#fff'], s: ['var(--a)', '#111'] };
const CARTA = { t: 'temporada', c: 'competitivo', s: 'servidor' };
const ALTO = { t: 672, c: 711, s: 705 };
const NOMBRE = { t: 'Temporada', c: 'Competitiva', s: 'Servidor' };
const PODIO = /^(Campe[oó]n|Subcampe[oó]n|Tercero)/i;

// lo de un servidor, de los perfiles: eventos, podios, títulos y duelos ahí
function enServidor(perf, k, sv) {
  const P = perf && perf.p ? perf.p[k] : null, E = (perf && perf.e) || {};
  if (!P || !sv) return null;
  const ahi = (n) => { const e = E[n] || E[String(n)]; return !!e && e[1] === sv; };
  const ev = (P.ev || []).filter((x) => ahi(x[0])), du = (P.du || []).filter((x) => ahi(x[0]));
  return { ev: ev.length, pod: ev.filter((x) => PODIO.test(x[1] || '')).length, oro: ev.filter((x) => /^Campe/i.test(x[1] || '')).length,
    dg: du.filter((x) => x[2]).length, dt: du.length };
}

// las filas de cada tarjeta: [sigla, nombre, lo tuyo, peso, fracción, qué es, dónde va el marco, si no pesa]
function filas(tj, c, f, perf) {
  const G = c.liga.d.guia || {};
  if (tj === 't') {
    const T = (c.liga.d.tabla || []).filter((x) => !x.fc);
    const tope = (g) => Math.max(1, ...T.map(g));
    const fr = (g, raiz) => { const x = Math.min(1, g(f) / tope(g)); return raiz ? Math.sqrt(x) : x; };
    const W = Object.fromEntries(G.ovr || []);
    const rc = f.rch || [0, 0];
    return [
      ['PTS', 'Puntos', mil(f.pts || 0), W.Puntos || 0, fr((x) => x.pts || 0, 1), 'Lo que ganas en cada evento. Más si llegas lejos, y más si fue mucha gente.', [13, 59, 32, 7.6]],
      ['EVT', 'Eventos', num(f.ev || 0), W.Eventos || 0, fr((x) => x.ev || 0, 1), 'En cuántos eventos competiste.', [59, 59, 26, 7.6]],
      ['POD', 'Podios', num(f.pod || 0), W.Podios || 0, fr((x) => x.pod || 0, 1), 'Cuántas veces quedaste primero, segundo o tercero.', [15.5, 66, 30, 7.6]],
      ['MW', 'Se busca', (f.caz || 0) + '/' + (f.czd || 0), W['Most Wanted'] || 0, fr((x) => x.caz || 0, 0), 'Los buscados: a cuántos cazaste, y cuántas veces te cazaron. Sólo suma lo primero.', [57, 73, 30, 7.6]],
      ['MIS', 'Misiones', '', 0, 0, 'Cuántas cumpliste. Cada una te da puntos, y esos ya están en PTS.', [59, 66, 27, 7.6], 'Va en PTS'],
      ['RCH', 'Racha', (rc[0] || 0) + '/' + (rc[1] || 0), 0, 0, 'Eventos seguidos llegando arriba: la de ahora y tu mejor.', [15, 73, 31, 7.6], 'Aquí no pesa'],
    ];
  }
  if (tj === 'c') {
    const dm = rgDe(c, f) && perf && perf.p && perf.p[f.k] ? perf.p[f.k].dm : null;
    const S = G.score || [];
    const i = (n) => S.findIndex((d) => d[1] === n);
    const fila = (sig, n, que, pos) => { const j = i(n), v = dm && j >= 0 ? dm[j] : null; return [sig, n, v == null ? '' : String(v), j >= 0 ? S[j][3] || 0 : 0, v == null ? 0 : v / 100, que, pos]; };
    return [
      fila('EFI', 'Eficiencia', 'Cuántos puntos sacas por evento. Con 6.000 de promedio llegas a 100.', [8, 60.5, 13, 11.5]),
      fila('CON', 'Consistencia', 'Qué tan seguido llegas a semis.', [21.6, 60.5, 13, 11.5]),
      fila('DOM', 'Dominancia', 'Cuántos eventos ganas. Ganar la mitad es 100.', [35, 60.5, 13, 11.5]),
      fila('DIV', 'Diversidad', 'Si sumas en varios servidores o en uno solo.', [62.2, 60.5, 12.6, 11.5]),
      fila('RCH', 'Racha', 'Tu mejor racha llegando a semis. Trece seguidos es 100.', [48.6, 60.5, 13, 11.5]),
      ['WR', 'Batallas ganadas', f.wr ? String(wrDe(f)) : '', 0, 0, 'De cada 100 batallas, cuántas ganas.', [75.6, 60.5, 12.6, 11.5], 'Se muestra, no pesa'],
    ];
  }
  const W = Object.fromEntries(G.ovr || []);
  const s = enServidor(perf, f.k, f.sv);
  const v = (x) => (s ? String(x) : '–');
  return [
    [v(s && s.ev), 'Eventos', '', W.Eventos || 0, 0, 'En cuántos competiste ahí.', [74.6, 59.7, 19.6, 6.6]],
    [v(s && s.pod), 'Podios', '', W.Podios || 0, 0, 'Primero, segundo o tercero, ahí.', [76, 42.6, 17, 6.6]],
    [s ? s.dg + '/' + s.dt : '–', 'Duelos', '', W['Win%'] || 0, 0, 'Cuántos ganaste de los que hiciste ahí.', [72.2, 53.9, 24.6, 6.6]],
    [v(s && s.oro), 'Títulos', '', 0, 0, 'Los que ganaste. Ya cuentan como podio.', [76, 36.8, 17, 6.6], 'Va en Podios'],
    ['–', 'Racha', '', 0, 0, 'La de ahora y tu mejor, en ese servidor.', [74, 48.2, 20.6, 6.6], 'No pesa'],
    ['–', 'Los círculos', '', 0, 0, 'Tu puesto entre los de tu país, el servidor, tu crew y tu rango.', [20, 75, 60, 10], 'Son puestos'],
  ];
}

export default function QueDice({ c, yo, tj, setTj, perf, ir, alRef }) {
  const [ti, setTi] = useState(0);
  const caja = useRef(null), oculta = useRef(null);
  useAltoDe(oculta, useCallback((h) => { if (caja.current) caja.current.style.setProperty('--ht', h + 'px'); }, []));
  const liga = c.liga;
  const tabla = (liga.d.tabla || []).filter((x) => !x.fc && x.pos);
  // de quién es la tarjeta que se explica: la tuya; si no tienes ésa (o no hay sesión), la del primero que la tenga
  const tiene = (x) => !!x && (x.c || []).includes(CARTA[tj]);
  const f = tiene(yo) ? yo : tabla.find(tiene) || yo || tabla[0] || null;
  const mio = !!yo && f === yo;
  const rangos = (liga.d.rangos || []).slice().sort((a, b) => (a.min || 0) - (b.min || 0));
  if (!f && !rangos.length) return null;
  const nom = f ? limpio(f.n) : '';
  const F = f ? filas(tj, c, f, perf) : [];
  const i = Math.min(ti, Math.max(0, F.length - 1));
  const x = F[i] ? F[i][6] : null;
  const P = {
    t: (mio ? 'Tu número es ' + (f ? f.ovr || 0 : 0) + '. ' : '') + 'Va de 40 a 99: todos arrancan en 40 y suben con lo de abajo.',
    c: (mio && f && rgDe(c, f) ? 'Tu número es ' + coma(f.sc) + '. ' : '') + 'Va de 0 a 100 y de ahí sale tu rango, de E a SSS.',
    s: (mio && f && f.osv ? 'Tu número es ' + f.osv + '. ' : '') + 'Es como el de Temporada, pero sólo con lo que hiciste en ese servidor.',
  };
  const Z = {
    t: 'Falta un 16 % que no se ve en la tarjeta: cuántas batallas ganas de cada 100. Cada cosa se mide contra el que más tiene en la temporada.',
    c: 'Con pocos eventos el número baja: con 8 cuenta el 80 %, y desde los 20 cuenta entero. Al costado van tu puesto, tus eventos (EV), tus duelos (D) y tu racha (R).',
    s: 'El resto del número son los puntos que hiciste ahí (36 %) y los buscados que cazaste (12 %). La palabra debajo, como «Maestro», sube con el número.',
  };
  const rg = yo ? rgDe(c, yo) : f ? rgDe(c, f) : '';
  const cuenta = {};
  (liga.d.tabla || []).forEach((t) => { const r = rgDe(c, t); if (r) cuenta[r] = (cuenta[r] || 0) + 1; });
  const arriba = rangos.length ? rangos[rangos.length - 1] : null;
  // lo de la derecha, de cualquiera de las tres: se dibujan las tres escondidas para saber cuál es la más alta
  const detalle = (t, cual) => {
    const tope = t === 't' ? 59 : t === 'c' ? 100 : 0;
    return (
      <>
        <p>{(mio ? '' : 'El ejemplo es la de ' + nom + (t === 's' && f.sv ? ', en ' + siglaDe(f.sv) : '') + '. ') + P[t]}</p>
        <ul>
          {filas(t, c, f, perf).map((r, j) => (
            <li key={r[1]}>
              <button type="button" aria-pressed={j === cual} onClick={() => setTi(j)} onFocus={() => setTi(j)} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setTi(j); }}>
                <span className="kt1"><b className="gr">{r[0]}</b>{r[2] ? <small>{r[2]}</small> : null}</span>
                <span className="kt2"><b>{r[1]}</b><small>{r[5]}</small></span>
                <span className="kt3">
                  {r[3] ? (
                    <>
                      <b>{'Pesa ' + r[3] + ' %'}</b>
                      <span className="kbr" style={{ '--w': (r[3] / 36) * 100 + '%' }}><i style={{ '--w': (r[4] || 1) * 100 + '%' }} /></span>
                      {tope && (t === 't' || r[2]) ? <small>{(mio ? 'Te' : 'Le') + ' da ' + Math.round((r[3] / 100) * tope * r[4]) + ' de ' + Math.round((r[3] / 100) * tope)}</small> : null}
                    </>
                  ) : <small>{r[7]}</small>}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <p className="ktn">{Z[t]}</p>
      </>
    );
  };
  return (
    <section className="kqu" ref={alRef} style={{ '--k': TONO[tj][0], '--kt': TONO[tj][1] }}>
      <div className="an">
        <div className="fil2"><h2>{yo ? 'Qué dice tu tarjeta' : 'Qué dice cada tarjeta'}</h2><button type="button" className="lk" onClick={() => ir('guia')}>Ver la guía</button></div>
        {f ? (
          <div className="ktj">
            <div className="ktb" role="group" aria-label="Qué tarjeta explicar">
              {Object.keys(NOMBRE).map((k) => (
                <button key={k} type="button" className="gr" aria-pressed={k === tj} style={{ '--k': TONO[k][0], '--kt': TONO[k][1] }} onClick={() => { setTj(k); setTi(0); }}>{NOMBRE[k]}</button>
              ))}
            </div>
            <div className={'ktc ' + tj}>
              {tiene(f) ? <Carta liga={liga} k={f.k} carta={CARTA[tj]} alt={'Tarjeta de ' + NOMBRE[tj] + ' de ' + nom} /> : <div className="kvc">{yo ? 'Todavía no tienes esta tarjeta' : 'Sin esta tarjeta'}</div>}
              {tiene(f) && x ? <i style={{ translate: x[0] + 'cqw ' + ((x[1] * ALTO[tj]) / 460).toFixed(2) + 'cqw', width: x[2] + '%', height: x[3] + '%' }} /> : null}
            </div>
            <div className="ktd" ref={caja}>
              {detalle(tj, i)}
              <div className="ktm" ref={oculta} aria-hidden="true" inert="">{Object.keys(NOMBRE).map((k) => <div className="ktd" key={k}>{detalle(k, 0)}</div>)}</div>
            </div>
          </div>
        ) : null}
        {rangos.length ? (
          <div className="kes2">
            <h3 className="gr">La escalera de rangos</h3>
            <p>{(yo || !f ? '' : 'El ejemplo es ' + nom + '. ') + 'Mientras más alto, más difícil. En cada letra va cuánta gente hay hoy.' + (arriba && !cuenta[arriba.r] ? ' En ' + arriba.r + ' todavía no llegó nadie.' : '')}</p>
            <ol className="kpl">
              {rangos.map((r, j) => (
                <li key={r.r} className={r.r === rg ? 'tu' : undefined} style={{ '--r': r.color, '--h': 96 + j * 24 + 'px', '--w': 46 + j * 3 + '%' }}>
                  <b>{r.r}</b><span>{cuenta[r.r] === 1 ? '1 rapero' : cuenta[r.r] ? num(cuenta[r.r]) + ' raperos' : 'Nadie aún'}</span>
                  {r.r === rg ? <em>{yo ? 'Aquí estás tú' : nom}</em> : null}
                </li>
              ))}
            </ol>
          </div>
        ) : null}
      </div>
    </section>
  );
}
