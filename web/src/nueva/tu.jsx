// 👤 LO QUE TU MENÚ DICE DE TI (28/12/2026), como en el artifact: tu nivel con su ventana, tus batallas por acordar y el evento donde
// te anotaste. El nivel dice hace cuánto está la cuenta (`W.RACHA.nivel`, bot/avisos.js): no es el Pase y no da premios.
import { useEffect, useState } from 'react';
import { limpio, num } from '../liga.js';
import { useRacha } from '../racha.js';
import { Boton } from './piezas.jsx';
import { Ventana } from './ventana.jsx';

const W = typeof window !== 'undefined' ? window : {};
const Seis = ({ n }) => <i className="ft-e6" aria-hidden="true"><b className={n > 99 ? 'c3' : undefined}>{n}</b></i>;
const barra = (N) => {
  const de = Math.max(1, N.sig - N.base), va = Math.max(0, Math.min(de, N.xp - N.base));
  return <><u className="ft-b6"><s style={{ width: Math.round((va / de) * 100) + '%' }} /></u><small>{num(va)} de {num(de)} para el nivel {N.n + 1}</small></>;
};

/** Tu nivel en tu menú: abre `VentanaNivel` */
export function TuNivel({ dc, cerrar }) {
  const R = useRacha(!!dc), N = R && R.nivel;
  if (!N || !N.n) return null;
  return <button type="button" className="ft-n6" onClick={() => { cerrar(); setTimeout(() => W.dispatchEvent(new Event('lg:nivel')), 0); }}><Seis n={N.n} /><span><b>Nivel {N.n}</b>{barra(N)}</span></button>;
}

/** Qué es el nivel y qué lo sube, con lo que vale de verdad cada cosa. Escucha `lg:nivel` */
export function VentanaNivel({ dc }) {
  const R = useRacha(!!dc), N = R && R.nivel;
  const [ver, setVer] = useState(false);
  useEffect(() => { const f = () => setVer(true); W.addEventListener('lg:nivel', f); return () => W.removeEventListener('lg:nivel', f); }, []);
  const cerrar = () => setVer(false);
  if (!ver || !N) return <Ventana abierta={false} alCerrar={cerrar} titulo="" />;
  const F = R.xp_fuentes || {}, v = (k) => (F[k] || [0])[0];
  const L = [['Competir en un evento', R.xp_ev], ['Cada día que entras', R.xp_dia], ['Mirar una llave en vivo', v('vivo')], ['Avisar de un error que se arregló', v('reporte')],
    ['Votar o seguir a alguien', v('voto')], ['Felicitar a alguien', v('fel')], ['Prender la campana', v('campana'), ', una vez']].filter((x) => x[1]);
  return (
    <Ventana abierta alCerrar={cerrar} k="n" titulo={'Nivel ' + N.n} className="tm-v nv-niv" p={<Boton onClick={cerrar}>Listo</Boton>}>
      <div className="ft-nh"><Seis n={N.n} /><div><p>Dice cuánto llevas en la Liga. No es el Pase: aquí no hay premios que cobrar, se ve al lado de tu nombre.</p>{barra(N)}</div></div>
      <h3>Qué lo sube</h3>
      <ul className="ft-xp">{L.map(([t, n, x]) => <li key={t}><span>{t}</span><b>+{n}{x}</b></li>)}</ul>
    </Ventana>
  );
}

/** Tus batallas de liga por acordar: `{r: la otra persona, cierra, …}`. `k`, tu clave; vacía, no pregunta */
export function useBatallas(k) {
  const [M, setM] = useState(null);
  useEffect(() => {
    if (!k || !W.conCuenta) return undefined;
    let vivo = true;
    W.conCuenta('/api/acordar', {}).then((j) => { if (vivo && j && j.ok) setM(j.m || []); }, () => {});
    return () => { vivo = false; };
  }, [k]);
  const ahora = Date.now();
  return (M || []).filter((m) => !m.ok && m.cierra > ahora);
}

/** Tus batallas por acordar y el evento donde te anotaste. Sin dato, no hay fila */
export function TusFilas({ liga, dc, va }) {
  const k = dc && dc.clave;
  const porA = useBatallas(k), ahora = Date.now(), ns = porA.map((m) => liga.nombreDe(m.r));
  const n = porA.length, cu = n === 1 ? 'Una' : ['', '', 'Dos', 'Tres', 'Cuatro', 'Cinco'][n] || String(n);
  const lista = ns.length < 2 ? ns[0] : ns.length === 2 ? ns.join(' y ') : ns[0] + ', ' + ns[1] + (ns.length === 3 ? ' y ' + ns[2] : ' y ' + (ns.length - 2) + ' más');
  const ev = !k ? null : ((liga.d && liga.d.proximos) || []).find((x) => {
    const t = Date.parse(x.cuando);
    if (!t || t < ahora - 3600e3) return false;
    try { return liga.anotados(x).some((a) => a.f && a.f.k === k); } catch (e) { return false; }
  });
  return (
    <>
      {n ? <li><button type="button" onClick={() => va('competencias')}><b className="gr">Tus batallas</b><span>{cu} por acordar, contra {lista}</span></button></li> : null}
      {ev ? <li><button type="button" onClick={() => va('eventos')}><b className="gr">Te anotaste</b><span>{limpio(ev.nombre || '')}, {liga.dia(ev.cuando).replace(' · ', ', ').replace(/^(hoy|mañana) (?=\d)/, '$1 a las ')}</span></button></li> : null}
    </>
  );
}
