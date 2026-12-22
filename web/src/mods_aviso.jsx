// ⏸ PAUSAR EL AVISO DE UN EVENTO, DESDE EL EVENTO Y CON LOS LÁPICES DE MODS (22/12/2026). Sólo el de ese evento: la campana
// entera se pausa en el Dashboard. No sale ninguno de los suyos —el de cuando se anuncia, el de media hora antes y el de 15
// minutos antes a quien se anotó—; si se cancela o cambia de hora, eso sí se avisa. Lo hace bot/mods_accion.js
import { useEffect, useState } from 'react';
import { anotarMods } from './mods.js';
import { pedirMods } from './panelsocio.js';
import { clavesDe } from './estilo_claves.js';
import { ERR_MODS, usePuedeModerar } from './mods_persona.jsx';

const CUALES = { evento: 'el del anuncio', antes: 'el de media hora antes' };

export function AvisoMods({ e }) {
  const puede = usePuedeModerar();
  const ids = clavesDe(e).filter((x) => String(x).startsWith('a:'));
  const id = ids[0] || '';
  const [a, setA] = useState(null);
  const [paso, setPaso] = useState('');
  const [msg, setMsg] = useState('');
  useEffect(() => { setA(null); setPaso(''); setMsg(''); }, [id]);
  if (!puede || !id) return null;
  const err = (j) => ERR_MODS[j && j.error] || 'No se pudo: prueba de nuevo.';
  const pedir = (accion) => {
    setMsg(''); setPaso(accion === 'ver' ? 'mira' : 'va');
    pedirMods('aviso', accion, { ids }).then((j) => {
      if (!j || !j.ok) { setPaso(''); setMsg(err(j)); return; }
      setA(j);
      setPaso(accion === 'ver' ? 'preg' : '');
      if (accion === 'pausar') {
        anotarMods({ t: Date.now(), que: 'Pausaste el aviso de «' + String(j.n || e.n || 'un evento') + '»', donde: 'Eventos · ' + String(e.sv || ''), ruta: '#/eventos', deshacer: { tipo: 'aviso', ids } });
        setMsg('✓ En pausa: no sale ningún aviso más de este evento.');
      } else if (accion === 'reanudar') setMsg((j.esperan || []).length ? '✓ Vuelve a salir: queda ' + j.esperan.map((x) => CUALES[x]).join(' y ') + '.' : '✓ Sin pausa. Ya no quedaba ninguno por salir.');
    }).catch(() => { setPaso(''); setMsg(err(null)); });
  };
  const va = paso === 'va' || paso === 'mira';
  if (paso === 'preg' || (paso === 'va' && a)) {
    const q = a.pausado;
    return (
      <div className="md-mo-p" role="group" aria-label="El aviso de este evento (Mods)">
        <p>{q ? 'El aviso de este evento está en pausa: lo pausó ' + q.por + '. ¿Que vuelva a salir?'
          : '¿Pausar el aviso de este evento? ' + ((a.esperan || []).length ? 'Falta salir ' + a.esperan.map((x) => CUALES[x]).join(' y ') + '. ' : 'Los que salen a los celulares ya salieron. ')
            + 'Si se cancela o cambia de hora, eso sí se avisa.'}</p>
        <span className="om">
          <button type="button" className="om-b fuerte" disabled={va} onClick={() => pedir(q ? 'reanudar' : 'pausar')}>{va ? 'Un momento…' : q ? 'Reanudar' : 'Pausar'}</button>
          <button type="button" className="om-b" disabled={va} onClick={() => setPaso('')}>No</button>
        </span>
      </div>
    );
  }
  return (
    <p className="om"><button type="button" className="om-b lapiz md-av" disabled={va} onClick={() => pedir('ver')} aria-label="El aviso de este evento (Mods)">✎ {paso === 'mira' ? 'Mirando…' : a && a.pausado ? 'Aviso en pausa' : 'Su aviso'}</button>
      {msg ? <span className={msg.startsWith('✓') ? 'md-qe-ok' : 'om-err'} role="status">{msg}</span> : null}
      {a && a.pausado && !va ? <button type="button" className="om-b" onClick={() => pedir('reanudar')}>Deshacer</button> : null}</p>
  );
}
