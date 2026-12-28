// 🗳️ LA VOTACIÓN QUE ABRE DLX PARA LA GENTE (28/12/2026), en su burbuja y en `#/votar/gente`: elegir, cambiar y, si quiere, decir por qué.
import { useEffect, useState } from 'react';

const W = typeof window !== 'undefined' ? window : {};
/** Los votos de esta cuenta, al día (los guarda `window.votar`) */
export function useVotos() {
  const [, setN] = useState(0);
  useEffect(() => { const f = () => setN((x) => x + 1); W.addEventListener('lg:enc', f); return () => W.removeEventListener('lg:enc', f); }, []);
  return { mio: W.ENC_MIO || {}, est: W.ENC_EST || {} };
}
export function Libre({ E, mi, e }) {
  const [t, setT] = useState(''), [ya, setYa] = useState('');
  const manda = async () => {
    setYa('Guardando');
    const r = await fetch('/api/avisos/votar', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ enc: E.id, op: mi, txt: t.trim() }) }).then((x) => x.ok, () => false);
    setYa(r ? 'Listo, gracias.' : 'No se guardó. Prueba otra vez.');
  };
  return (
    <>
      <div className="ge" role="group" aria-label="Elige una">{E.op.map((op) => (
        <button key={op} type="button" className={mi ? 'gz-vo' : undefined} aria-pressed={mi === op} disabled={!!e.va} onClick={() => { if (mi !== op && W.votar) W.votar(E.id, op); }}>
          <i style={mi === op ? { width: '100%' } : undefined} /><span>{op}</span><em>{e.va === op ? 'Guardando' : mi === op ? 'Tu voto' : ''}</em></button>
      ))}</div>
      <p role="status">{e.error ? String(W.errorEnc ? W.errorEnc(e) : 'No pude guardar tu voto.').replace(/<[^>]+>/g, '') : mi ? 'Guardado. Lo puedes cambiar hasta que cierre.' : 'Un voto por cuenta. Nadie ve por quién votaste.'}</p>
      {mi ? <div className="ge-t"><label><span>¿Por qué? Sólo lo lee el equipo</span><input type="text" value={t} maxLength={140} onChange={(x) => { setT(x.target.value); setYa(''); }} /></label><button type="button" className="bt" disabled={!t.trim() || ya === 'Guardando'} onClick={manda}>Enviar</button>{ya ? <p role="status">{ya}</p> : null}</div> : null}
    </>
  );
}
