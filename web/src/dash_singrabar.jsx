// 🎙️ LOS EVENTOS QUE ULAYA NO GRABÓ, en el Dashboard → Pendientes (26/12/2026). Dlx quiere que se graben todos. Quien compara es
// bot/auditar_grabaciones.py, a las 2 AM y al mediodía; la lista y «Listo», bot/sin_grabar.js. 🔴 No le manda un mensaje a nadie.
import { useState } from 'react';
import { limpio, siglaDe } from './liga.js';

const cuando = (t) => new Intl.DateTimeFormat('es', { timeZone: 'America/New_York', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(t)) + ' ET';

// el renglón de la bandeja: `[título, abajo]`
export const lineaSinGrabar = (x) => [siglaDe(x.sv) + ' · ' + limpio(x.n), x.por];

export function DetalleSinGrabar({ x, alCambiar }) {
  const [ocup, setOcup] = useState(false);
  const [msg, setMsg] = useState('');
  const listo = () => {
    setOcup(true); setMsg('');
    fetch('/api/avisos/dueno/sin-grabar', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ i: x.i }) })
      .then(async (r) => {
        const j = await r.json().catch(() => ({}));
        if (r.ok && j.sin_grabar) { alCambiar(j.sin_grabar); return; }
        setOcup(false);
        setMsg(j.error === 'no' ? 'No tienes permiso.' : j.error === 'no_esta' ? 'Ese evento ya no está en la lista: recarga la página.' : 'No pude: ' + (j.error || r.status));
      }).catch(() => { setOcup(false); setMsg('No pude: la red.'); });
  };
  return (
    <>
      <p className="dz-dt-tx">No hay grabación de <b>{limpio(x.n)}</b>, en <b>{siglaDe(x.sv)}</b>.</p>
      <dl className="dz-dl">
        <div><dt>Cuándo</dt><dd>{cuando(x.h)}</dd></div>
        <div><dt>Por qué</dt><dd>{x.por}</dd></div>
      </dl>
      <div className="dz-acc">
        <button type="button" className="btn verde" disabled={ocup} onClick={listo}>Listo</button>
        {x.link ? <a className="btn borde2" href={x.link} target="_blank" rel="noreferrer">Ver en Discord</a> : null}
      </div>
      <p className="dz-dt-tx">Si la grabación llega más tarde, sale solo de la lista.</p>
      {msg ? <p className="dz-dt-msg" role="status">{msg}</p> : null}
    </>
  );
}
