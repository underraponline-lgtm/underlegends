// 📅 «TU PRÓXIMO EVENTO» (30/12/2026): la misma tira en Tu cuenta y en la campana. Es el evento donde te anotaste o, si no hay,
// el que sigue. «Anotarme» abre la ventana de ese evento (`eventos/anotar/<id>`), no la lista entera.
// Con él, «Mientras tanto»: lo que la campana dice cuando está vacía. Cada fila sale sólo si hay dato.
import { useMemo } from 'react';
import { limpio, utc } from '../liga.js';
import { useAnotarse } from './paginas/anotarse_estado.js';
import { armarCal, hacerEstado, idMsg, tituloDe } from './paginas/eventos_util.jsx';
import { Cara, Escudo } from './piezas.jsx';
import { useBatallas } from './tu.jsx';

const DIA = 864e5;
/** `{x, mio, vivo}`: tu evento de los próximos días o, si no te anotaste a ninguno, el que sigue. Sale del mismo calendario que el
 * Lobby (`armarCal`), sin los cancelados ni los que están en pausa. `null` si no hay */
export function useProximo(liga, k, pide = true) {
  const est = useAnotarse(pide), mios = est && est.ev;
  return useMemo(() => {
    const de = hacerEstado(liga), a = Number(liga.ahora);
    const L = armarCal(liga).map((c) => ({ c, e: de(c), t: Number(utc(de.cuando(c))) })).filter((y) => (y.e === 'vivo' || (y.e === 'prox' && y.t < a + 7 * DIA))).sort((y, z) => y.t - z.t);
    const mio = (y) => (mios || []).includes(idMsg(y.c.link)) || !!(k && liga.anotados({ link: y.c.link }).some((q) => q.f && q.f.k === k));
    const m = L.find(mio), y = m || L.find((z) => z.e === 'prox');
    return y ? { x: { sv: y.c.sv, link: y.c.link, nombre: tituloDe(liga, y.c), cuando: new Date(y.t) }, mio: !!m, vivo: y.e === 'vivo' } : null;
  }, [liga, k, mios]);
}
const cuando = (liga, x) => { const d = liga.dia(x.cuando).replace(' · ', ', '); return d[0].toUpperCase() + d.slice(1); };
const sitio = (x, mio) => (mio || !idMsg(x.link) ? 'eventos' : 'eventos/anotar/' + idMsg(x.link));

/** La tira de papel de Tu cuenta */
export function TiraEvento({ liga, k, ir }) {
  const P = useProximo(liga, k);
  if (!P) return null;
  const { x, mio } = P;
  return (
    <div className="nx-t">
      <Escudo sv={x.sv} t={48} />
      <p><small>{P.vivo ? 'Tu evento, ahora mismo' : (mio ? 'Te anotaste, ' : 'Tu próximo evento, ') + cuando(liga, x).replace(/^./, (c) => c.toLowerCase())}</small><b className="gr">{limpio(x.nombre)}</b></p>
      <button type="button" className={mio ? 'si' : undefined} onClick={() => ir(sitio(x, mio))}>{mio ? 'Verlo' : 'Anotarme'}</button>
    </div>
  );
}

/** El del pie, en computadora: el mismo evento, sobre negro y sin preguntarle nada al servidor */
export function PieEvento({ liga, k, ir, sin }) {
  const P = useProximo(liga, k, false);
  if (!P) return sin;
  const { x, mio } = P;
  return (
    <div className="px">
      <Escudo sv={x.sv} t={84} />
      <p><span>{P.vivo ? 'Ahora mismo' : (mio ? 'Te anotaste, ' : 'Lo próximo, ') + cuando(liga, x).replace(/^./, (c) => c.toLowerCase())}</span><b className="gr">{limpio(x.nombre)}</b></p>
      <button type="button" className="gr" onClick={() => ir(sitio(x, mio))}>{mio ? 'Verlo' : P.vivo ? 'Entrar' : 'Anotarme'}</button>
    </div>
  );
}

/** Lo que hay para hacer cuando la campana no tiene nada */
export function MientrasTanto({ liga, dc, va }) {
  const k = (dc && dc.clave) || '';
  const P = useProximo(liga, k), B = useBatallas(k);
  const yo = liga.yo, pos = yo && Number(yo.pos), arr = pos > 1 ? Object.values(liga.T || {}).find((f) => f && Number(f.pos) === pos - 1) : null;
  const m = P && !liga.pre ? liga.multEn(P.x.sv, P.x.cuando) : null, sv = P ? limpio((liga.svs[P.x.sv] || {}).nombre || '') : '';
  const F = [];
  if (P) F.push(['e', <Escudo key="i" sv={P.x.sv} t={56} />, limpio(P.x.nombre), (P.vivo ? 'Ahora mismo' : cuando(liga, P.x)) + (sv ? ', en ' + sv : '') + '.' + (m && m.x > 1 ? ' Da ×' + String(m.x).replace('.', ',') + '.' : ''), P.mio ? 'Verlo' : 'Anotarme', sitio(P.x, P.mio), !P.mio]);
  if (arr) F.push(['p', <Cara key="i" k={arr.k} t={56} />, limpio(arr.n) + ' va justo arriba', 'Es el puesto ' + arr.pos + '. Tú vas ' + pos + '.', 'Ver', 'r/' + encodeURIComponent(arr.k), 0]);
  if (B[0]) F.push(['b', <Cara key="i" k={B[0].r} t={56} />, 'Te toca con ' + limpio(liga.nombreDe(B[0].r)), 'Tu batalla de liga cierra ' + liga.dia(B[0].cierra).replace(' · ', ', ') + '. Falta acordar la hora.', 'Acordar', 'competencias', 1]);
  if (!F.length) return null;
  return (
    <section className="nx-m" aria-labelledby="nxm"><h3 id="nxm" className="gr">Mientras tanto</h3>
      <ul>{F.map(([id, im, t, d, b, r, fu]) => (
        <li key={id}>{im}<p><b className="gr">{t}</b>{d}</p><button type="button" className={fu ? 'fu' : undefined} aria-label={b + ': ' + t} onClick={() => va(r)}>{b}</button></li>
      ))}</ul></section>
  );
}
