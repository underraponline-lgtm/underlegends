// 🏠 Las tres piezas de «Tu panel» que piden servidor propio (28/12/2026, bot/panel_extras.js), calcadas de la maqueta: avisar un
// cambio del evento de hoy, a quién invitar, y abrir o cerrar las postulaciones con tu pregunta. Quién puede, lo decide el Worker.
import { useCallback, useEffect, useState } from 'react';
import { limpio } from '../../liga.js';
import { Cara } from '../piezas.jsx';

const W = typeof window !== 'undefined' ? window : {};
const CAMB = [['a', 'Se atrasa', 'se atrasa media hora'], ['p', 'En pausa', 'está en pausa'], ['c', 'Se cancela', 'se cancela']];
const ERR = { no: 'Este servidor no es tuyo.', no_rol: 'Tu rol no puede cambiar esto.', no_existe: 'Ese evento ya no se puede avisar desde aquí.', cancelado: 'Ya avisaste que se cancela.',
  pregunta: 'Hasta 90 letras y sin enlaces.', espera: 'Hiciste muchos cambios seguidos. Prueba en un rato.', entrar: 'Entra de nuevo con tu cuenta.', red: 'Sin conexión. Prueba de nuevo.' };
const INVITA = '¡Volvemos a rapear! Hay evento esta semana, te esperamos.';

export function usePanelX(sv) {
  const [D, setD] = useState(null), [m, setM] = useState('');
  const pide = useCallback((x) => (W.conCuenta ? W.conCuenta('/api/panel-extras', Object.assign({ sv }, x)).catch(() => null) : Promise.resolve(null)).then((j) => j || { error: 'red' }), [sv]);
  useEffect(() => { let vivo = true; setD(null); setM(''); pide({}).then((j) => { if (vivo) setD(j); }); return () => { vivo = false; }; }, [pide]);
  const hace = (x) => { setM(''); return pide(x).then((j) => { if (j.ok) setD(j); else setM(ERR[j.error] || 'No se guardó. Prueba de nuevo.'); return !!j.ok; }); };
  /** El id del anuncio sale de su enlace; lo que se anunció desde el panel no tiene mensaje y se corrige en Eventos */
  const idDe = (c) => (D && D.ok && (/\/channels\/\d+\/\d+\/(\d{15,22})/.exec(c.link || '') || [])[1]) || '';
  return { D, m, hace, idDe, cambios: (D && D.cambios) || {} };
}

export function CambioEv({ c, X, hora, n, futuro }) {
  const [abre, setAbre] = useState(false), [va, setVa] = useState(false), id = X.idDe(c), ya = CAMB.find((z) => z[0] === X.cambios[id]);
  const pon = (que) => { if (va) return; setVa(true); X.hace({ evento: id, que }).then(() => { setVa(false); setAbre(false); }); };
  return (
    <li><b className="gr">{hora}</b><div><b>{abre ? '¿Qué pasó?' : n}</b><span role="status">{X.m && !abre ? X.m : abre ? 'Les suena a quienes ya sabían del evento.' : ya ? 'Avisado: ' + ya[2] + '.' : futuro ? 'Todavía no empieza' : 'Sin llave todavía'}</span></div>
      <div className="so-hb">{abre ? CAMB.map((z) => <button key={z[0]} type="button" className="so-b" disabled={va} onClick={() => pon(z[0])}>{z[1]}</button>)
        : ya && ya[0] === 'c' ? null : <button type="button" className="so-b" disabled={va} onClick={() => (ya ? pon('x') : setAbre(true))}>{ya ? 'Deshacer' : 'Avisar un cambio'}</button>}</div></li>
  );
}

export function Invitar({ liga, v, Cj, pl, ir }) {
  const [ya, setYa] = useState(false), xs = (v.sin_volver || []).slice(0, 5);
  const copia = () => { try { navigator.clipboard.writeText(INVITA).then(() => { setYa(true); setTimeout(() => setYa(false), 1800); }, () => {}); } catch (e) { /* sin portapapeles */ } };
  if (v.n == null) return null;
  return (
    <Cj t="Nuevos por invitar" p={xs.length ? 'Compitieron contigo por primera vez hace poco.' + (v.sin_n > xs.length ? ' Son ' + v.sin_n + ' este mes; estos, los últimos.' : '') + ' Si hay otro evento pronto, vuelven más.' : ''}>
      {xs.length ? <><ul className="so-iv">{xs.map(([n, k, d]) => <li key={k}><Cara k={k} n={limpio(liga.nombreDe(k, n))} t={40} /><b><button type="button" onClick={() => ir('r/' + encodeURIComponent(k))}>{limpio(n)}</button></b><span>{d < 1 ? 'hoy' : d === 1 ? 'ayer' : 'hace ' + pl(d, 'día', 'días')}</span></li>)}</ul>
        <button type="button" className="so-b v" onClick={copia}>{ya ? 'Copiado' : 'Copiar un mensaje para ellos'}</button></>
        : <p className="so-va">Todos los que probaron contigo volvieron.</p>}</Cj>
  );
}

export function Ayudar({ X, alCanal }) {
  const D = X.D, [t, setT] = useState(null), [ok, setOk] = useState('');
  if (!D) return <p className="so-va">Cargando.</p>;
  if (!D.ok) return <p className="so-va">{ERR[D.error] || ERR.red}</p>;
  const txt = t == null ? D.preg || '' : t, igual = txt.trim() === (D.preg || '');
  const guarda = (e) => { e.preventDefault(); X.hace({ preg: txt }).then((b) => { if (b) { setT(null); setOk(txt.trim() ? 'Guardada' : 'Sin pregunta propia'); } }); };
  return (
    <div className="so-dosc"><div><button type="button" className="so-abre" aria-pressed={D.abre} onClick={() => X.hace({ abre: !D.abre })}><i aria-hidden="true" /><span><b>{D.abre ? 'Postulaciones abiertas' : 'Postulaciones cerradas'}</b>{D.abre ? 'Sales en la página entre los que buscan gente.' : 'No sales entre los que buscan gente.'}</span></button>
      <p className="so-cp">Llegan al canal que elijas: tú aceptas, pides una entrevista o dices que no. La entrevista y los roles son cosa tuya.</p><button type="button" className="lk" onClick={alCanal}>Elegir el canal</button></div>
      <form id="soprf" className="so-fm" onSubmit={guarda}><label><span>Tu pregunta propia</span><input type="text" maxLength={90} autoComplete="off" placeholder="Ejemplo: dinos 2 ideas de eventos que harías aquí" value={txt} onChange={(e) => { setT(e.target.value); setOk(''); }} /></label>
        <p className="so-cp" role="status">{X.m || 'A todos ya se les pregunta su experiencia, cuándo pueden y por qué quieren entrar. La tuya le sale sólo a quien te elige.'}</p>
        <button type="submit" className="so-b v" disabled={igual && !D.preg && !txt}>{ok || (igual && D.preg ? 'Guardada' : 'Guardar la pregunta')}</button></form></div>
  );
}
