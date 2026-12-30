// El premio de la semana, dentro de la ventana de la ruleta de hoy (29/12/2026). En la maqueta «Gana algo hoy» no lleva ningún
// cobro: los dos viven en el botón que flota. De paso, ya no se le pregunta al servidor cada vez que alguien abre el Lobby.
import { useEffect, useState } from 'react';
import { num } from '../liga.js';

const W = window;

// 🎁 el premio de la semana: 50 Puntos y 50 más por cada día que entraste la semana pasada (`semanal()` de bot/avisos.js). Se
// cobra una vez por semana; cobrado, o sin cuenta, no se dibuja
export function Semana() {
  const [st, setSt] = useState(null);
  const [ocup, setOcup] = useState(false);
  const [msg, setMsg] = useState('');
  const pide = (cobrar) => fetch('/api/avisos/semanal', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ cobrar }) })
    .then((r) => r.json().then((j) => { if (!r.ok || !j.ok) throw new Error(j.error || r.status); return j; }));
  useEffect(() => {
    let vivo = true;
    pide(false).then((j) => { if (vivo) setSt(j); }).catch(() => {});
    return () => { vivo = false; };
  }, []);
  if (!st || !st.monto || (st.cobrado && !msg)) return null;
  const cobrar = async () => {
    setOcup(true); setMsg('');
    try {
      setSt(await pide(true)); setMsg('Listo: ' + num(st.monto) + ' Puntos.');
      if (typeof W.pedirBilletera === 'function') W.pedirBilletera();
    } catch (e) { setMsg('No pude cobrarlo. Prueba de nuevo.'); }
    setOcup(false);
  };
  return (
    <p className="rac">
      {st.cobrado ? null : <><span>{st.dias ? 'La semana pasada entraste ' + st.dias + (st.dias === 1 ? ' día' : ' días') : 'Tu premio de la semana'}</span>
        <button type="button" className="cmt" disabled={ocup} onClick={cobrar}>{ocup ? 'Cobrando' : 'Cobrar ' + num(st.monto)}</button></>}
      {msg ? <span role="status">{msg}</span> : null}
    </p>
  );
}
