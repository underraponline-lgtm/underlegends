// 🎤 EL ESCENARIO: mientras suena una batalla grabada, las tarjetas de los que se enfrentan, el que rapea encendido, lo que va diciendo y dónde
// reaccionó la llamada. Lo tenía la página de antes (`Escenario` de web/src/video.jsx; Dlx, 02/12/2026: «que se vean las tarjetas de los
// que están en la batalla, como el VS del vigía») y no había pasado a la nueva: ahí sólo sonaba (31/12/2026).
// Los datos vienen con cada grabación (`det`): `turnos` [[segundo, nombre]], `letra` [[segundo, texto]] y `calor` (cada 5 segundos).
// ⚠️ Quién rapea no se adivina: si el nombre del turno no es de nadie de la batalla, no se enciende nadie ni se apaga nadie.
// ⚠️ Sin rondas: en el evento entero las quitó Dlx (01/12/2026: «simplemente las batallas»).
// ⚠️ La tarjeta no sigue el volumen, como antes: para medirlo el audio tiene que pasar por WebAudio, y ahí un iPhone en silencio se queda mudo.
import { memo, useEffect, useState } from 'react';
import { usarCss } from '../../css.js';
import { quieto } from '../../anima.js';
import { norm } from '../../liga.js';
import { Cara, Tarjeta, useLiga } from '../piezas.jsx';
import { alternar, largoDe, saltar, useAvance } from './eventos_grabaciones.jsx';
import { conEscena, ladoTxt, mmss } from './eventos_util.jsx';
import css from './eventos_escena.css?inline';

const CADA = 5; // segundos de cada barrita de `calor`
const POCAS = 10; // un adelanto de 30 segundos trae seis: son bloques, no dicen nada
const YA = new Map();
const claveDe = (y) => (y && y.det ? y.ev + '-' + y.k + '-' + y.nivel : '');
/** El detalle de una grabación, una vez por visita. Los links vencen: por eso la clave no es el link */
function useDetalle(y) {
  const k = claveDe(y);
  const [d, set] = useState({ k: '', D: null });
  useEffect(() => {
    if (!k) return undefined;
    let vivo = true;
    if (!YA.has(k)) YA.set(k, fetch(y.det).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((D) => { if (!D) YA.delete(k); return D; }));
    YA.get(k).then((D) => { if (vivo) set({ k, D }); });
    return () => { vivo = false; };
  }, [k]); // eslint-disable-line react-hooks/exhaustive-deps
  return d.k === k ? d.D : null;
}
// los subtítulos, prendidos y recordados: la misma llave que la página de antes
const SUBS = 'lg:subtitulos';
const conSubs = () => { try { return localStorage.getItem(SUBS) !== '0'; } catch (e) { return true; } };
const partes = (s) => String(s || '').split(/\s*[,+&]\s*/).map((x) => x.trim()).filter(Boolean);
const ultimo = (xs, t) => { let i = -1; while (i + 1 < xs.length && xs[i + 1][0] <= t + 0.2) i += 1; return i; };

// las tarjetas se redibujan sólo al cambiar de turno, no con el reloj
const Lados = memo(({ liga, nombres, quien }) => {
  const L = nombres.slice(0, 5).map((l) => ({ l, g: partes(l) }));
  const si = (x) => !!quien && (norm(x.l) === quien || x.g.some((p) => norm(p) === quien));
  const hay = L.some(si), cuantas = L.length > 2 ? 1 : 3;
  // un equipo de tres o más no entra con todos sus nombres: el que rapea, o el primero y cuántos más
  const rotulo = (x) => (x.g.length < 3 ? ladoTxt(liga, x.l) : ladoTxt(liga, x.g.find((p) => norm(p) === quien) || '') || ladoTxt(liga, x.g[0]) + ' y ' + (x.g.length - 1) + ' más');
  return (
    <div className={'eb-q' + (hay ? ' tu' : '') + (L.length > 2 ? ' mas' : '')}>
      {L.map((x) => Object.assign(x, { r: rotulo(x) })).map((x, i) => (
        <div className={'eb-g' + (hay && si(x) ? ' si' : '')} key={i}>
          <span className="eb-t">{x.g.slice(0, cuantas).map((p, j) => { const q = liga.quien(p); return q && liga.cartaUrl(q.k, 'temporada') ? <Tarjeta key={j} k={q.k} chica lazy={false} /> : <Cara key={j} k={q ? q.k : ''} n={p} t={96} className="eb-k" />; })}</span>
          <b className={x.r.length > 15 ? 'lar' : undefined}>{x.r}</b>
        </div>
      ))}
      {L.length === 2 ? <i aria-hidden="true">VS</i> : null}
    </div>
  );
});
Lados.displayName = 'Lados';

/** `y`: la batalla que suena. `on`: está sonando. `desde`: el segundo que pidió un link. `mudo`: hay otra barra para adelantar al lado */
export function Escena({ sv, y, on, carga, desde = 0, mudo = false }) {
  usarCss('n-escena', css);
  const liga = useLiga();
  const t = useAvance();
  const D = useDetalle(y);
  const [subs, setSubs] = useState(conSubs);
  const cambia = () => setSubs((v) => { try { localStorage.setItem(SUBS, v ? '0' : '1'); } catch (e) { /* sin almacenamiento */ } return !v; });
  const turnos = (D && D.turnos) || [], letra = (D && D.letra) || [], calor = (D && D.calor) || [];
  const iT = ultimo(turnos, t), iL = ultimo(letra, t), d = largoDe(y) || 1;
  const quien = iT >= 0 ? norm(turnos[iT][1]) : '';
  // un renglón se va solo si después hay un rato sin letra
  const linea = subs && iL >= 0 && t - letra[iL][0] < 9 ? letra[iL][1] : '';
  const barras = calor.slice(0, Math.max(1, Math.ceil(d / CADA))), tope = Math.max(4, ...barras), hayB = barras.length >= POCAS;
  return (
    <div className={'ev-esc' + (on && !quieto() ? ' va' : '')} style={conEscena(sv, 'linear-gradient(rgba(3,3,4,.5),rgba(3,3,4,.84)),')}>
      <Lados liga={liga} nombres={y.nombres || []} quien={quien} />
      <p className="eb-l" aria-hidden="true">{linea ? <span>{linea}</span> : null}</p>
      {hayB || !mudo ? <div className="eb-c">
        {hayB ? <span aria-hidden="true">{barras.map((c, i) => <i key={i} className={t >= i * CADA ? 'ya' : undefined} style={{ '--h': Math.round(14 + (c / tope) * 86) + '%' }} />)}</span> : <u style={{ '--p': Math.min(100, (t / d) * 100) + '%' }} />}
        <input type="range" min="0" max={d} step=".5" value={Math.min(d, t)} aria-label="Ir a otro momento de la batalla" aria-hidden={mudo || undefined} tabIndex={mudo ? -1 : undefined}
          title={hayB ? 'Las barras altas son donde más reaccionó la llamada' : undefined} onChange={(e) => saltar(Number(e.target.value))} />
      </div> : null}
      {letra.length ? <button type="button" className="eb-cc" aria-pressed={subs} aria-label="Subtítulos automáticos" title="Subtítulos automáticos: pueden tener errores" onClick={cambia}>CC</button> : null}
      {on || carga ? null : <button type="button" className="eb-p" onClick={alternar}><span aria-hidden="true" />{desde && t < 1 ? 'Escuchar desde ' + mmss(desde) : t > 1 ? 'Seguir' : 'Escuchar'}</button>}
    </div>
  );
}
