// «QUEDEN A UNA HORA»: tus batallas de la jornada de la Liga de 10, y acordar cuándo sin buscar a nadie por el chat. Uno propone
// hasta tres horas, el otro toca una (`/api/acordar`, bot/acordar.js, 28/12/2026). Sale en Ligas y en Competencias.
// ⚠️ Acordar no puntúa la batalla: vale la que se dé en un evento antes del cierre, y por eso el cuadro lo dice.
import { useEffect, useMemo, useState } from 'react';
import { hora, utc } from '../../liga.js';
import { nombreDe, nombreLiga, todasLasLigas, useCompetencias } from '../../competencias_datos.js';
import { Boton } from '../piezas.jsx';
import { usePerfilesLiga } from './eventos_util.jsx';
import { Car, cierraEl, enPalabras } from './ligas_util.jsx';

const W = typeof window === 'undefined' ? {} : window;
const HORAS = [12, 14, 17, 19, 21];
const ERR = { espera: 'Van muchos cambios seguidos. Prueba en un rato.', no_recibe: 'No puedes proponerle horas a esta persona.', sin_cuenta: 'Todavía no tiene cuenta en la página: búscalo en su próximo evento.',
  ocupada: 'A esa hora uno de los dos ya quedó con otra persona.', cambio: 'Cambió mientras mirabas. Mira de nuevo.', hora: 'Esa hora ya no sirve. Elige otra.', no_esta: 'Esa batalla ya se cerró.' };
/** la hora del reloj de quien mira, 0 a 23 */
const h24 = (t) => { const m = /(\d{1,2})(?::\d\d)?\s*([ap])?/i.exec(hora(t)) || []; const n = Number(m[1]); return m[2] ? (n % 12) + (/p/i.test(m[2]) ? 12 : 0) : n; };
const corta = (t) => hora(t).replace(':00', '');

/** Hoy y mañana, cinco horas cada uno: `[[día, [ms|0, …]], …]`; 0 es una hora que ya pasó o que cae después del cierre */
function cuadro(liga, cierra, ahora) {
  const d0 = liga.diaClave(new Date(ahora)), m0 = Math.ceil(ahora / 3600000) * 3600000 - 24 * 3600000;
  const D = new Map([['Hoy', HORAS.map(() => 0)], ['Mañana', HORAS.map(() => 0)]]);
  for (let i = 0; i < 74; i += 1) {
    const t = m0 + i * 3600000, j = HORAS.indexOf(h24(new Date(t).toISOString()));
    if (j < 0 || t < ahora + 10 * 60000 || t >= cierra) continue;
    const dia = liga.diaClave(new Date(t)), que = dia === d0 ? 'Hoy' : t < ahora + 48 * 3600000 ? 'Mañana' : '';
    if (que && !D.get(que)[j]) D.get(que)[j] = t;
  }
  // un día en el que ya no queda ninguna hora no se muestra: eran cinco tachadas seguidas
  const l = [...D], con = l.filter(([, T]) => T.some(Boolean));
  return con.length ? con : l;
}

function Cuadro({ liga, m, l, n, ocupadas, suele, pide }) {
  const [pon, setPon] = useState(false);
  const [s, setS] = useState([]);
  const [va, setVa] = useState(false);
  const [msg, setMsg] = useState('');
  const ahora = Date.now();
  const dias = cuadro(liga, m.cierra, ahora);
  const dia = (t) => { const k = liga.diaClave(new Date(t)); return k === liga.diaClave(new Date(ahora)) ? 'Hoy' : k === liga.diaClave(new Date(ahora + 86400000)) ? 'Mañana' : 'El ' + new Date(k + 'T12:00:00').toLocaleDateString('es', { weekday: 'long' }); };
  const vivas = m.hs.filter((t) => t > ahora);
  const e = pon ? 'pon' : m.ok ? 'ok' : m.de === 'el' && vivas.length ? 'toca' : m.de === 'yo' && vivas.length ? 'esp' : 'pon';
  const mando = async (x) => {
    if (va) return;
    setVa(true); setMsg('');
    const j = await pide(Object.assign({ id: m.id }, x));
    setVa(false);
    if (j && j.ok) { setPon(false); setS([]); } else if (j) setMsg(ERR[j.error] || 'No pude. Prueba de nuevo en un rato.');
  };
  const abrir = () => { setMsg(''); setS([]); setPon(true); };
  const P = (t) => <>{dia(t)}<b className="gr">{corta(t)}</b></>;
  const elige = (vivo) => (
    <div className={'az-b' + (vivo ? '' : ' no')} aria-hidden={vivo ? undefined : 'true'} inert={vivo ? undefined : true}>
      <p>Marca hasta tres horas que te sirvan. {n} toca una y queda.</p>
      <div className="az-g" role="group" aria-label="Horas que te sirven">{dias.map(([d, T]) => [<span key={d}>{d}</span>].concat(T.map((t, i) => {
        const h = (HORAS[i] % 12 || 12) + (HORAS[i] < 12 ? ' AM' : ' PM');
        return <button key={d + i} type="button" aria-pressed={!!t && s.includes(t)} disabled={!t || ocupadas.includes(t)} className={suele.includes(i) ? 'az-su' : undefined} aria-label={d + ', ' + h}
          onClick={() => setS((a) => (a.includes(t) ? a.filter((x) => x !== t) : a.length < 3 ? a.concat(t) : a))}>{h}</button>;
      })))}</div>
      {suele.length ? <p className="az-l"><i />A esta hora suele rapear {n}.</p> : null}
      <div className="az-f"><Boton cargando={va} disabled={!s.length} onClick={() => mando({ hs: s })}>{s.length ? 'Proponer ' + (s.length === 1 ? 'una hora' : s.length + ' horas') : 'Proponer'}</Boton>
        {pon && (m.ok || vivas.length) ? <button type="button" className="lk" onClick={() => setPon(false)}>Dejarlo como estaba</button> : null}</div>
      {vivo && msg ? <p role="status">{msg}</p> : null}
    </div>
  );
  const gcal = () => { const f = (t) => new Date(t).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent('Batalla contra ' + n + ', ' + l) + '&dates=' + f(m.ok) + '/' + f(m.ok + 3600000); };
  return (
    <div className="az-c">
      <div className="az-q"><Car k={m.r} n={n} z={84} /><div><h3 className="gr">{n}</h3><p>{l}. Cierra el {cierraEl(liga, new Date(m.cierra).toISOString())}</p></div></div>
      {/* el estado más alto va siempre debajo, invisible: tocar no mueve la página */}
      <div className="az-v">
        {elige(e === 'pon')}
        <div className="az-b no" aria-hidden="true" inert=""><p>Le llegó a {n}. Te suena la campana cuando toque una.</p>
          <div className="az-3">{[0, 1, 2].map((i) => <span key={i}>Mañana<b className="gr">12 PM</b></span>)}</div>
          <div className="az-f"><span className="lk">Cambiar las horas</span></div></div>
        <div className="az-b ok no" aria-hidden="true"><p>{n} tocó una. Quedaron para:</p><b className="gr az-ok">Mañana, 12 PM</b>
          <p>Les avisamos media hora antes. Vale si la rapean en un evento antes del cierre.</p>
          <div className="az-f"><span className="lk">Ponerla en mi calendario</span><span className="lk">Cambiar la hora</span></div></div>
        {e === 'toca' ? (
          <div className="az-b"><p>{n} te propone {vivas.length === 1 ? 'una hora. Tócala y queda.' : enPalabras(vivas.length) + ' horas. Toca una y queda.'}</p>
            <div className="az-3">{vivas.map((t) => <button key={t} type="button" disabled={va} onClick={() => mando({ si: t })}>{P(t)}</button>)}</div>
            {msg ? <p role="status">{msg}</p> : null}
            <div className="az-f"><button type="button" className="lk" onClick={abrir}>Ninguna me sirve</button></div></div>
        ) : e === 'esp' ? (
          <div className="az-b"><p>Le llegó a {n}. Te suena la campana cuando toque una.</p>
            <div className="az-3">{vivas.map((t) => <span key={t}>{P(t)}</span>)}</div>
            <div className="az-f"><button type="button" className="lk" onClick={abrir}>Cambiar las horas</button></div></div>
        ) : e === 'ok' ? (
          <div className="az-b ok"><p>{m.de === 'yo' ? n + ' tocó una. ' : ''}Quedaron para:</p><b className="gr az-ok">{dia(m.ok)}, {corta(m.ok)}</b>
            <p>Les avisamos media hora antes. Vale si la rapean en un evento antes del cierre.</p>
            <div className="az-f"><button type="button" className="lk" onClick={() => window.open(gcal(), '_blank', 'noopener')}>Ponerla en mi calendario</button><button type="button" className="lk" onClick={abrir}>Cambiar la hora</button></div></div>
        ) : null}
      </div>
    </div>
  );
}

/** «Acordar la hora», debajo de cada cruce: baja al cuadro. Sin cuadro en la página no se dibuja */
export function AcordarLink() {
  const [n, setN] = useState(HAY.n);
  useEffect(() => { HAY.oyen.add(setN); return () => { HAY.oyen.delete(setN); }; }, []);
  return n ? <button type="button" className="lk" onClick={(e) => { const x = e.currentTarget.getRootNode().getElementById('acordar'); if (x) x.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth' }); }}>Acordar la hora</button> : null;
}
const HAY = { n: 0, oyen: new Set() };

export default function Acordar({ liga }) {
  const C = useCompetencias(0);
  const [M, setM] = useState(null);
  const PF = usePerfilesLiga();
  const dc = !!W.DC;
  const pide = (x) => (W.conCuenta ? W.conCuenta('/api/acordar', x).catch(() => ({ error: 'red' })) : Promise.resolve({ error: 'red' })).then((j) => { if (j && j.ok) setM(j.m || []); return j; });
  useEffect(() => { if (dc) pide({}); }, [dc]);
  const suele = useMemo(() => {
    const out = {};
    for (const m of M || []) {
      const c = HORAS.map(() => 0), ev = ((PF && PF.p && PF.p[m.r]) || {}).ev || [];
      for (const x of ev) { const f = PF.e[Array.isArray(x) ? x[0] : x]; if (f && f[2] && !isNaN(utc(f[2]))) { const i = HORAS.findIndex((h) => Math.abs(h - h24(f[2])) <= 1); if (i >= 0) c[i] += 1; } }
      out[m.id] = c.map((n, i) => [n, i]).filter((y) => y[0] >= 2).sort((a, b) => b[0] - a[0]).slice(0, 2).map((y) => y[1]);
    }
    return out;
  }, [M, PF]);
  const V = C && C.ligas && M ? M.filter((m) => m.ok || cuadro(liga, m.cierra, Date.now()).some((d) => d[1].some(Boolean))) : [];
  const hay = V.length;
  useEffect(() => { HAY.n = hay; HAY.oyen.forEach((f) => f(hay)); return () => { HAY.n = 0; }; }, [hay]);
  if (!V.length) return null;
  const L = todasLasLigas(C);
  return (
    <section className="lg-az" id="acordar" aria-labelledby="azt"><div className="an">
      <div className="hd"><h2 className="gr" id="azt">Queden a una hora</h2><p>Tienes {V.length === 1 ? 'una batalla' : enPalabras(V.length) + ' batallas'} esta jornada. Acuerda la hora aquí, sin buscar a nadie por el chat.</p></div>
      <div className="az2" style={V.length === 1 ? { gridTemplateColumns: 'minmax(0,1fr)' } : undefined}>{V.map((m) => <Cuadro key={m.id} liga={liga} m={m} l={nombreLiga(C, L.find((g) => g.id === m.l)) || 'Liga de 10'} n={nombreDe(liga, C, m.r)}
        ocupadas={M.filter((x) => x.id !== m.id && x.ok).map((x) => x.ok)} suele={suele[m.id] || []} pide={pide} />)}</div>
    </div></section>
  );
}
