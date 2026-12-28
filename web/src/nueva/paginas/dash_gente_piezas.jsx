// Lo que comparten «Gente» y «A mano» del Dashboard nuevo: buscar a una persona, las fechas en palabras y elegir archivos.
// ⚠️ Las horas van siempre en la del este, como todo lo del equipo.
import { useMemo, useState } from 'react';
import { limpio, norm, siglaDe, utc } from '../../liga.js';
import { Ini } from './dash_nucleo.jsx';

export const plana = (s) => norm(s).replace(/[^\p{L}\p{N}]/gu, '');
const DIA = 864e5, ET = 'America/New_York';
export const diaET = (t = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: ET }).format(new Date(t));
const difDias = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / DIA);
/** «8 PM», «8:30 PM» */
export const horaCorta = (t) => new Intl.DateTimeFormat('en-US', { timeZone: ET, hour: 'numeric', minute: '2-digit' }).format(new Date(t)).replace(':00', '').replace(/\s/g, ' ');
/** «4 de enero», de un AAAA-MM-DD */
export const fechaLarga = (s, sem) => (s ? new Intl.DateTimeFormat('es', Object.assign({ timeZone: 'UTC', day: 'numeric', month: 'long' }, sem ? { weekday: 'long' } : {})).format(new Date(s + 'T12:00:00Z')).replace(',', '') : '');
/** «22/12», de un AAAA-MM-DD */
export const fechaCorta = (s) => (s ? Number(String(s).slice(8, 10)) + '/' + Number(String(s).slice(5, 7)) : '');
/** «hoy», «mañana», «el viernes», «el 4 de enero»: el día de ese instante, visto desde hoy */
export function diaDicho(t) {
  const d = diaET(t), n = difDias(diaET(), d);
  if (n === 0) return 'hoy';
  if (n === 1) return 'mañana';
  if (n === -1) return 'ayer';
  if (n > 1 && n < 7) return 'el ' + new Intl.DateTimeFormat('es', { timeZone: 'UTC', weekday: 'long' }).format(new Date(d + 'T12:00:00Z'));
  return 'el ' + fechaLarga(d);
}
export const mayus = (s) => String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);
/** «Mañana, 8 PM» · un evento del calendario guarda su hora sin zona: es UTC (`utc()`) */
export const cuandoDicho = (t) => { const x = +utc(t); return mayus(diaDicho(x)) + ', ' + horaCorta(x); };
export const tiene = (p, ...rs) => (p[3] || []).some((r) => rs.includes(Array.isArray(r) ? r[0] : r));

/**
 * El buscador de personas del artifact (`gente()`): escribes y salen cuatro. `dir` = `[[clave, nombre, cuenta, roles]]`, `v` la cuenta
 * elegida. Sin escribir, primero quien está elegido y después los primeros del ranking.
 */
export function Buscador({ dir, liga, v, pon, et }) {
  const [b, setB] = useState(''), q = plana(b);
  const base = useMemo(() => { const de = new Map(dir.map((p) => [p[0], p])), xs = ((liga.d || {}).tabla || []).map((f) => de.get(f.k)).filter(Boolean).slice(0, 5); return xs.length ? xs : dir.slice(0, 5); }, [dir, liga]);
  const L = useMemo(() => {
    if (q) return dir.filter((p) => plana(p[1]).includes(q)).sort((a, c) => plana(c[1]).startsWith(q) - plana(a[1]).startsWith(q) || a[1].length - c[1].length).slice(0, 4);
    const p = v && dir.find((x) => x[2] === v);
    return (p ? [p, ...base.filter((x) => x !== p)] : base).slice(0, 4);
  }, [dir, base, q, v]);
  const sv = (k) => { const f = k && liga.persona(k); return f && f.sv ? siglaDe(f.sv) : ''; };
  return (
    <div className="sf-bp"><label className="sf-in2"><span className={et ? undefined : 'ocu'}>{et || 'A quién'}</span><input type="search" value={b} placeholder="Escribe un nombre" onChange={(e) => setB(e.target.value)} /></label>
      <div className="sf-op g">{L.map((p) => <button key={p[2]} type="button" aria-pressed={v === p[2]} onClick={() => { pon(p[2]); setB(''); }}><Ini k={p[0]} n={p[1]} z={32} /><span>{limpio(p[1])}<small>{sv(p[0])}</small></span></button>)}
        {L.length ? null : <p>{dir.length ? 'Nadie con ese nombre.' : 'La lista de la gente llega en la próxima revisión.'}</p>}</div></div>
  );
}

/** Copia un texto; si el navegador no deja, `'mano'`: se muestra para copiarlo a mano */
export async function copia(t) { try { await navigator.clipboard.writeText(t); return 'si'; } catch (e) { return 'mano'; } }
export const AMano0 = ({ t, et }) => <textarea className="sf-tx dg-mano" readOnly rows={5} value={t} aria-label={et} onFocus={(e) => e.target.select()} />;

/** «2026-12-29T22:00» en la hora del este, para los campos de fecha · y de vuelta, en milisegundos */
export function paredET(ms) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: ET, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return p.year + '-' + p.month + '-' + p.day + 'T' + p.hour + ':' + p.minute;
}
export function dePared(s) {
  const q = Date.parse(s + ':00Z');
  if (Number.isNaN(q)) return NaN;
  // dos vueltas: la segunda corrige los dos días del año en que cambia la hora
  let t = q;
  for (let i = 0; i < 2; i++) t += q - Date.parse(paredET(t) + ':00Z');
  return t;
}
