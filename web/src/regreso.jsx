// 🔁 LOS QUE VUELVEN, EN LA PÁGINA (28/11/2026): «¿Revancha?» en tu perfil y «Tu crew te reclama» en la página de tu crew.
// Dlx: «Me gustan todas las ideas». Quien juega ve a los rivales que le ganaron y hace 45 días o más que no juegan, y a la
// gente de su crew en la misma; con un toque, el bot les avisa UNA vez en su hilo privado de Discord (el del buzón, desde el
// 09/12/2026; antes, en el canal de-regreso). Nunca un mensaje directo.
//
// La regla vive en el Worker (bot/regreso.js): la página pide `/api/regreso` con su sesión y recibe sólo lo suyo; llamar es
// `POST /api/regreso/llamar`, y los topes (2 por día, a la misma persona una vez por semana) los cuenta el objeto.
// ⏸️ APAGADO HASTA EL SÍ DE DLX: el Worker contesta `on: false` y esto no dibuja nada («sin dato no hay pieza»). Para verlo
// antes, `?prev=regreso` (queda `lg:prev-regreso` en este navegador; `?noprev=regreso` lo saca) muestra un ejemplo que no
// llama a nadie.
// ⚠️ Clases con prefijo `rg-`: las del prototipo son globales dentro del shadow root (ver CLAUDE.md).
import { useEffect, useState } from 'react';
import { Cara } from './piezas.jsx';
import { limpio } from './liga.js';
import CSS_RG from './css/regreso.css?inline';
import { usarCss } from './css.js';

usarCss('regreso', CSS_RG);

const RONDAS = { final: 'la final', semifinales: 'la semifinal', semifinal: 'la semifinal', cuartos: 'los cuartos', octavos: 'los octavos' };
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const diaCorto = (d) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d || '')); return m ? +m[3] + ' ' + MES[+m[2] - 1] : ''; };
const RESP = {
  semana: 'A esa persona ya la llamaron esta semana.', dia: 'Ya llamaste a 2 hoy. Mañana puedes de nuevo.',
  no_es: 'Ya no está en tu lista.', activo: '¡Ya volvió a competir!', discord: 'Discord no dejó publicarlo. Prueba en un rato.',
  apagado: 'Esto todavía no está prendido.', entrar: 'Entra con Discord para llamarlo.',
};

export const enPrevia = () => { try { return localStorage.getItem('lg:prev-regreso') === '1'; } catch (e) { return false; } };

// el ejemplo de `?prev=regreso`: gente inventada, para mirar el diseño sin llamar a nadie
const EJEMPLO = { ok: true, on: { revancha: true, crew: true }, quedan: 2, previa: true,
  rev: [{ a: '1', nombre: 'Rival Uno', evento: 'LA COPA DEL SÁBADO', dia: '2026-10-12', ronda: 'final', dias: 52, ya: false },
    { a: '2', nombre: 'Rival Dos', evento: 'NOCHE DE OCTAVOS', dia: '2026-09-30', ronda: 'cuartos', dias: 61, ya: true }],
  crew: { id: 'x', nombre: 'Tu crew', gente: [{ a: '3', nombre: 'Compañero', dias: 47, ya: false }] } };

let pedido = null;
/** Lo tuyo (una vez por visita): `null` mientras llega o si no hay nada que mostrar. */
export function useRegreso(activo = true) {
  const [R, setR] = useState(null);
  useEffect(() => {
    if (!activo) return undefined;
    if (enPrevia()) { setR(EJEMPLO); return undefined; }
    let vivo = true;
    if (!pedido) {
      pedido = fetch('/api/regreso', { credentials: 'same-origin', cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null)).catch(() => null);
    }
    pedido.then((j) => { if (vivo) setR(j && j.ok && j.on && (j.on.revancha || j.on.crew) ? j : null); });
    return () => { vivo = false; };
  }, [activo]);
  return [R, setR];
}

function useLlamar(R, setR) {
  const [nota, setNota] = useState('');
  const [yendo, setYendo] = useState('');
  const llamar = async (a, tipo) => {
    if (!R || yendo) return;
    const marcar = (x) => (x.a === a ? Object.assign({}, x, { ya: true }) : x);
    if (R.previa) {
      setNota('Así se vería: le avisamos en su hilo privado de Discord. (Es la vista previa: no se mandó nada.)');
      setR(Object.assign({}, R, { rev: R.rev.map(marcar), crew: R.crew && Object.assign({}, R.crew, { gente: R.crew.gente.map(marcar) }) }));
      return;
    }
    setYendo(a);
    let j = null;
    try {
      const r = await fetch('/api/regreso/llamar', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ a, tipo }) });
      j = await r.json();
    } catch (e) { j = null; }
    setYendo('');
    if (j && j.ok) {
      setNota('Listo: le avisamos en Discord. Ahora que vuelva a una llave.');
      pedido = null;
      setR(Object.assign({}, R, { quedan: Math.max(0, (R.quedan || 0) - 1), rev: (R.rev || []).map(marcar),
        crew: R.crew && Object.assign({}, R.crew, { gente: R.crew.gente.map(marcar) }) }));
    } else setNota(RESP[(j && j.error) || ''] || 'No pude hacerlo ahora. Prueba en un rato.');
  };
  return { nota, yendo, llamar };
}

function Fila({ liga, x, tipo, sin, yendo, llamar }) {
  const f = liga && liga.fila ? liga.fila(x.nombre) : null;
  const k = f ? f.k : '';
  const ronda = RONDAS[String(x.ronda || '').toLowerCase()] || '';
  return (
    <li className="rg-f">
      <Cara liga={liga} k={k} nombre={x.nombre} cls="rg-cara" lazy />
      <span className="rg-t">
        {tipo === 'rev'
          ? <><b>{limpio(x.nombre)}</b> te ganó en <b>{limpio(x.evento) || 'una llave'}</b>{ronda ? ' · ' + ronda : ''}{x.dia ? ' · ' + diaCorto(x.dia) : ''}</>
          : <><b>{limpio(x.nombre)}</b> · {x.dias} días sin competir</>}
        <small>{tipo === 'rev' ? 'Hace ' + x.dias + ' días que no compite' : 'Tu crew lo espera'}</small>
      </span>
      <button type="button" className={'rg-b' + (x.ya ? ' ya' : '')} disabled={x.ya || sin || !!yendo} onClick={() => llamar(x.a, tipo)}>
        {x.ya ? 'Ya lo llamaron' : yendo === x.a ? 'Avisando…' : tipo === 'rev' ? '⚔️ ¿Revancha?' : '📣 Llámalo'}
      </button>
    </li>
  );
}

function pie(R, nota) {
  if (nota) return nota;
  if ((R.quedan || 0) <= 0) return 'Ya llamaste a 2 hoy: mañana puedes de nuevo.';
  return 'El bot le avisa en su hilo privado de Discord: sólo lo ve esa persona. Puedes llamar a ' + R.quedan + ' más hoy.';
}

/** ⚔️ En tu perfil: los rivales que te ganaron y hoy son inactivos. */
export function Revancha({ liga }) {
  const [R, setR] = useRegreso(true);
  const L = useLlamar(R, setR);
  if (!R || !R.on.revancha || !(R.rev || []).length) return null;
  const sin = (R.quedan || 0) <= 0;
  return (
    <section className="rg-caja" aria-label="Revanchas">
      {R.previa ? <span className="rg-prev">VISTA PREVIA</span> : null}
      <h3>¿Revancha?<small>Te ganaron y hace 45 días o más que no compiten</small></h3>
      <ul>{R.rev.map((x) => <Fila key={x.a} liga={liga} x={x} tipo="rev" sin={sin} yendo={L.yendo} llamar={L.llamar} />)}</ul>
      <p className="rg-pie">{pie(R, L.nota)}</p>
    </section>
  );
}

/** 🛡️ En la página de tu crew: la gente de la crew que hace 45 días no juega. */
export function CrewReclama({ liga, crewId }) {
  const [R, setR] = useRegreso(true);
  const L = useLlamar(R, setR);
  if (!R || !R.on.crew || !R.crew || !(R.crew.gente || []).length) return null;
  if (!R.previa && crewId && R.crew.id && R.crew.id !== crewId) return null;
  const n = R.crew.gente.length;
  const sin = (R.quedan || 0) <= 0;
  return (
    <section className="rg-caja rg-crew" aria-label="Tu crew te reclama">
      {R.previa ? <span className="rg-prev">VISTA PREVIA</span> : null}
      <h3>Tu crew te reclama<small>{n === 1 ? '1 de tu crew no compite' : n + ' de tu crew no compiten'} hace 45 días</small></h3>
      <ul>{R.crew.gente.map((x) => <Fila key={x.a} liga={liga} x={x} tipo="crew" sin={sin} yendo={L.yendo} llamar={L.llamar} />)}</ul>
      <p className="rg-pie">{pie(R, L.nota)}</p>
    </section>
  );
}
