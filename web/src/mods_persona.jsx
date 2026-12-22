// 🔇📷💬 MODERAR A UNA PERSONA, CON LOS LÁPICES DE MODS (22/12/2026; lo que quedaba de la maqueta del 20/11, Dlx: «ok, hazlo»):
//   · en su perfil (`ModerarMods`): silenciarla por 1, 7 o 30 días, quitarle la foto y quitarle la frase;
//   · en un comentario suyo (`SilenciarMods`): silenciarla desde ahí.
// Dlx y los Admin y Moderadores de la página, los mismos que fijan una publicación. Cada cosa pide confirmar, dice qué va a
// pasar, queda en el registro con quién la hizo y se deshace: acá mismo o en «Lo que hiciste con Mods».
// ⚠️ Quién puede y a quién (nunca a Dlx, y a alguien del equipo sólo Dlx) lo decide el Worker: bot/mods_accion.js
import { useEffect, useState } from 'react';
import { limpio } from './liga.js';
import { anotarMods, useModsEstado } from './mods.js';
import { pedirMods, pedirRoles } from './panelsocio.js';

const DIAS = [[1, '1 día'], [7, '7 días'], [30, '30 días']];
export const ERR_MODS = { sin_cuenta: 'No tiene una cuenta de Discord vinculada: no hay a quién.', staff: 'Es del equipo de la página: sólo Dlx.',
  tuyo: 'Eres tú.', tope: 'Hiciste muchos cambios hoy: sigue mañana.', ya_no: 'Ya estaba hecho: ciérralo y ábrelo de nuevo.',
  otra: 'Después escribió otra frase: no se la pisamos.', no: 'Tu cuenta no puede hacer esto.', no_esta: 'El aviso de este evento ya no está.',
  empezo: 'El evento ya empezó: no queda aviso que pausar.' };
const err = (j) => ERR_MODS[j && j.error] || 'No se pudo: prueba de nuevo.';
const dia = (t) => new Date(t).toLocaleString('es', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** ¿Los lápices están prendidos y esta cuenta puede moderar? */
export function usePuedeModerar() {
  const M = useModsEstado();
  const [si, setSi] = useState(false);
  useEffect(() => {
    if (!M.lapices) { setSi(false); return undefined; }
    let vivo = true;
    pedirRoles().then((r) => { if (vivo) setSi(!!(r && (r.dlx || r.liga))); });
    return () => { vivo = false; };
  }, [M.lapices]);
  return !!M.lapices && si;
}

/** Una fila: qué es, cómo está, y su botón con la confirmación en el lugar */
function Fila({ t, d, ojo, boton, preg, si, va, onSi, children }) {
  const [ab, setAb] = useState(false);
  useEffect(() => { setAb(false); }, [d]);
  return (
    <li className="md-mo-f">
      <span className="md-mo-t"><b>{t}</b><small className={ojo ? 'ojo' : ''}>{d}</small></span>
      {!boton ? null : !ab ? <button type="button" className="om-b" disabled={va} onClick={() => setAb(true)}>{boton}</button> : (
        <div className="md-mo-p" role="group" aria-label={boton}>
          <p>{preg}</p>
          {children}
          <span className="om">
            <button type="button" className="om-b fuerte" disabled={va} onClick={onSi}>{va ? 'Un momento…' : si}</button>
            <button type="button" className="om-b" disabled={va} onClick={() => setAb(false)}>No</button>
          </span>
        </div>
      )}
    </li>
  );
}
function Dias({ dias, setDias }) {
  return (
    <span className="md-qe-modos" role="radiogroup" aria-label="Por cuánto tiempo">
      {DIAS.map(([n, tx]) => <button key={n} type="button" role="radio" aria-checked={dias === n} className={'om-b' + (dias === n ? ' fuerte' : '')} onClick={() => setDias(n)}>{tx}</button>)}
    </span>
  );
}

export function ModerarMods({ k, nombre }) {
  const puede = usePuedeModerar();
  const [abierto, setAbierto] = useState(false);
  const [e, setE] = useState(null);
  const [dias, setDias] = useState(7);
  const [va, setVa] = useState(false);
  const [msg, setMsg] = useState('');
  useEffect(() => { setAbierto(false); setE(null); setMsg(''); }, [k]);
  useEffect(() => {
    if (!abierto || e || !puede) return undefined;
    let vivo = true;
    pedirMods('persona', 'ver', { k }).then((j) => { if (vivo) setE(j || { error: 'red' }); });
    return () => { vivo = false; };
  }, [abierto, e, k, puede]);
  if (!puede || !nombre) return null;
  const n = limpio(nombre);
  const hacer = (que, accion, tx, hecho, extra) => {
    setVa(true); setMsg('');
    pedirMods(que, accion, Object.assign({ k }, extra || {})).then((j) => {
      setVa(false);
      if (!j || !j.ok) { setMsg(err(j)); return; }
      setE(j);
      setMsg('✓ ' + tx);
      if (hecho) anotarMods({ t: Date.now(), que: hecho, donde: 'Perfil · ' + n, ruta: '#/r/' + encodeURIComponent(k), deshacer: { tipo: 'persona', que, k } });
    }).catch(() => { setVa(false); setMsg(err(null)); });
  };
  if (!abierto) {
    return (
      <section className="sec pf-sec md-qe" aria-label="Moderar (Mods)">
        <p className="om"><button type="button" className="om-b lapiz md-mo-abre" onClick={() => setAbierto(true)}>✎ Moderar</button>
          <span className="md-qe-d">Silenciar a {n}, o quitarle la foto o la frase.</span></p>
      </section>
    );
  }
  const s = e && e.silencio, fo = (e && e.foto) || {}, fr = (e && e.frase) || {};
  return (
    <section className="sec pf-sec md-qe" aria-labelledby="md-mo-t">
      <div className="md-qe-c"><h3 id="md-mo-t">✎ Moderar a {n}</h3><button type="button" className="om-b" onClick={() => { setAbierto(false); setE(null); setMsg(''); }}>Cerrar</button></div>
      {!e ? <p className="md-qe-d">Cargando…</p> : e.error ? <p className="om-err" role="alert">{err(e)}</p> : e.staff ? <p className="md-qe-d">{ERR_MODS.staff}</p> : (
        <ul className="md-mo">
          {s ? <Fila t="Comentarios" ojo d={'En silencio hasta el ' + dia(s.hasta) + ' · lo puso ' + s.por} boton="Levantar" va={va} si="Sí, levantarlo"
            preg={n + ' vuelve a poder comentar y cambiar su frase ahora mismo.'} onSi={() => hacer('silencio', 'quitar', 'Ya puede comentar.')} />
            : <Fila t="Comentarios" d="Puede comentar" boton="Silenciar" va={va} si={'Silenciar ' + (DIAS.find((x) => x[0] === dias) || [])[1]}
              preg={n + ' no podrá comentar en Publicaciones ni cambiar su frase. Competir, votar y todo lo demás le sigue igual. No le llega ningún mensaje: lo ve si intenta comentar.'}
              onSi={() => hacer('silencio', 'poner', 'En silencio.', 'Silenciaste a ' + n, { dias })}><Dias dias={dias} setDias={setDias} /></Fila>}
          {fo.mods ? <Fila t="Su foto" ojo d={'La quitó ' + fo.mods.por + ' el ' + dia(fo.mods.t)} boton="Devolver" va={va} si="Sí, devolverla"
            preg="Vuelve a verse en la página y en sus tarjetas en unos minutos." onSi={() => hacer('foto', 'poner', 'Su foto vuelve en unos minutos.')} />
            : <Fila t="Su foto" d={fo.oculta ? 'La tiene oculta' : 'Se ve en la página y en sus tarjetas'} boton="Quitar foto" va={va} si="Sí, quitarla"
              preg={'La página y sus tarjetas muestran su inicial en unos minutos. No se borra, y ' + n + ' no puede volver a mostrarla: sólo el equipo.'}
              onSi={() => hacer('foto', 'quitar', 'Su foto se va en unos minutos.', 'Quitaste la foto de ' + n)} />}
          {fr.mods ? <Fila t="Su frase" ojo d={'«' + fr.mods.txt + '» · la quitó ' + fr.mods.por} boton="Devolver" va={va} si="Sí, devolverla"
            preg="Vuelve la misma frase a su perfil." onSi={() => hacer('frase', 'poner', 'Su frase volvió.')} />
            : <Fila t="Su frase" d={fr.txt ? '«' + fr.txt + '»' : 'No tiene'} boton={fr.txt ? 'Quitar frase' : ''} va={va} si="Sí, quitarla"
              preg={'Sale de su perfil ahora mismo. ' + n + ' puede escribir otra, salvo que esté en silencio.'}
              onSi={() => hacer('frase', 'quitar', 'Su frase salió del perfil.', 'Quitaste la frase de ' + n)} />}
        </ul>
      )}
      {msg ? <p className={msg.startsWith('✓') ? 'md-qe-ok' : 'om-err'} role="status">{msg}</p> : null}
    </section>
  );
}

/** «Silenciar» en un comentario de verdad: el mismo silencio, sin ir a su perfil */
export function SilenciarMods({ com, nombre }) {
  const puede = usePuedeModerar();
  const [paso, setPaso] = useState('');
  const [dias, setDias] = useState(7);
  const [msg, setMsg] = useState('');
  if (!puede || !com) return null;
  const n = limpio(nombre);
  const pedir = (accion) => {
    setPaso('va'); setMsg('');
    pedirMods('silencio', accion, accion === 'poner' ? { com, dias } : { com }).then((j) => {
      if (!j || !j.ok) { setPaso('preg'); setMsg(err(j)); return; }
      if (accion === 'poner') {
        anotarMods({ t: Date.now(), que: 'Silenciaste a ' + n, donde: 'Publicaciones · un comentario', ruta: '#/publicaciones', deshacer: { tipo: 'persona', que: 'silencio', com } });
        setPaso('hecho');
      } else setPaso('');
    }).catch(() => { setPaso('preg'); setMsg(err(null)); });
  };
  if (!paso) return <button type="button" className="md-sil" onClick={() => setPaso('preg')} aria-label={'Silenciar a ' + n + ' (Mods)'}>✎ Silenciar</button>;
  if (paso === 'hecho') return <span className="om" role="status"><span className="md-qe-ok">✓ {n} no comenta por {(DIAS.find((x) => x[0] === dias) || [])[1]}.</span>
    <button type="button" className="om-b" onClick={() => pedir('quitar')}>Deshacer</button></span>;
  return (
    <span className="md-mo-p en-cm" role="group" aria-label={'Silenciar a ' + n}>
      <p>¿Silenciar a {n}? No podrá comentar ni cambiar su frase.</p>
      <Dias dias={dias} setDias={setDias} />
      <span className="om">
        <button type="button" className="om-b fuerte" disabled={paso === 'va'} onClick={() => pedir('poner')}>{paso === 'va' ? 'Un momento…' : 'Silenciar ' + (DIAS.find((x) => x[0] === dias) || [])[1]}</button>
        <button type="button" className="om-b" disabled={paso === 'va'} onClick={() => { setPaso(''); setMsg(''); }}>No</button>
        {msg ? <span className="om-err" role="status">{msg}</span> : null}
      </span>
    </span>
  );
}
