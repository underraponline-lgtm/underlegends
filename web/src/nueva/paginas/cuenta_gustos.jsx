// ⚙️ LO QUE CADA QUIEN ELIGE DE SU CUENTA (28/12/2026): Retos y duplas, Bloqueados, los avisos por tipo, quién te comenta y tus
// dispositivos. Se guarda en tu cuenta (`/api/gustos`, bot/gustos.js), así vale en todos tus dispositivos, y lo cumple el servidor.
import { useEffect, useState } from 'react';
import { quienEs } from '../busca.jsx';
import { W } from './cuenta_util.jsx';

const ERR = { espera: 'Ya lo cambiaste muchas veces hoy: prueba mañana.', muchos: 'Ya tienes 100 bloqueados: quita uno para sumar otro.', tu: 'Ése eres tú.',
  perfil: 'Primero verifícate: en la lista sale tu nombre de la Liga.', sesion: 'Sal y vuelve a entrar, y prueba de nuevo.', entrar: 'Entra con tu cuenta y prueba de nuevo.' };
export const errGusto = (j) => ERR[j && j.error] || 'No se pudo guardar. Prueba de nuevo.';
const manda = (c) => fetch('/api/gustos', c ? { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(c) } : { credentials: 'same-origin' })
  .then((r) => r.json().catch(() => ({ error: 'red' }))).catch(() => ({ error: 'red' }));

/** `[lo tuyo, poner]`: `null` mientras llega, `{error}` si no se pudo leer. `poner(c)` contesta '' o qué decir */
export function useGustos(dc) {
  const [g, setG] = useState(null);
  const id = dc && dc.id;
  useEffect(() => { let vivo = true; if (id) manda().then((j) => { if (vivo) setG(j); }); return () => { vivo = false; }; }, [id]);
  return [g, (c) => manda(c).then((j) => { if (j && j.ok) { setG(j); return ''; } return errGusto(j); })];
}
const Espera = ({ g }) => <p role="status">{g && g.error ? 'No se pudo leer lo que elegiste. Recarga la página.' : 'Cargando…'}</p>;
const zona = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; } };
/** Un interruptor o una elección que cambia al tocarla y vuelve atrás si no se guardó */
export function usePon(pon) {
  const [m, setM] = useState('');
  return [m, setM, (c, v, mas) => { setM(''); return pon(Object.assign({ c, v }, mas)).then((e) => { setM(e); return e; }); }];
}
const QUIEN = [['t', 'Todos'], ['s', 'Quien yo sigo'], ['n', 'Nadie']];
export const resReta = (g) => ({ n: 'Nadie te reta', s: 'Te reta quien sigues' }[g && g.g && g.g.retan] || 'Te reta cualquiera');

export function RetosYDuplas({ G, pon, Op, Sw }) {
  const [m, , p] = usePon(pon);
  if (!G || !G.g) return <Espera g={G} />;
  const g = G.g;
  return (
    <><p>Así te encuentran en Buscar rival.</p>
      <Op t="Quién te puede retar" ops={QUIEN} v={g.retan} alCambiar={(v) => p('retan', v)} />
      <Op t="Cuándo sueles rapear" ops={[['tar', 'Tarde'], ['noc', 'Noche'], ['mad', 'Madrugada'], ['dep', 'Depende']]} v={g.hora} alCambiar={(v) => p('hora', v)} />
      <Sw t="Busco dupla" d="Sales en la lista de quien busca pareja" v={g.dupla} alCambiar={(v) => p('dupla', v)} />
      {m ? <p role="alert">{m}</p> : null}</>
  );
}

export function Bloqueados({ liga, G, pon, Ca, Ir }) {
  const [m, setM] = useState('');
  if (!G || !G.g) return <Espera g={G} />;
  const bloquea = (x) => {
    if (!x) return 'Escribe su nombre.';
    return quienEs(liga, x).then((f) => {
      if (!f) return 'No encontré a nadie con ese nombre. Escríbelo como sale en su perfil.';
      if ((G.bloq || []).some((b) => b.k === f.k)) return 'Ya lo tenías bloqueado.';
      return pon({ bloquea: f.k, n: f.n }).then((e) => e || 'Bloqueado. Lo puedes quitar cuando quieras.');
    });
  };
  return (
    <><p>No te pueden retar, comentar ni invitar. No se les avisa.</p>
      <Ca t="Bloquear a alguien" ph="Su nombre en la Liga" b="Bloquear" max={60} alMandar={bloquea} />
      {(G.bloq || []).map((b) => <Ir key={b.k} t={'Quitar a ' + b.n} d="Vuelve a poder retarte, comentarte e invitarte" onClick={() => { setM(''); pon({ suelta: b.k }).then((e) => setM(e || b.n + ' ya no está bloqueado.')); }} />)}
      {m ? <p role="status">{m}</p> : null}</>
  );
}

const TIPOS = [['av_turno', 'Cuando te toca', 'El momento de tu batalla'], ['anotado', 'Antes de cada evento', 'De los eventos donde te anotaste'], ['eventos', 'Eventos nuevos de tus servidores', ''],
  ['av_result', 'Tus resultados', 'Puntos, insignias y puesto'], ['av_reto', 'Si te retan o te contestan la hora', ''], ['av_social', 'Si alguien te comenta o te sigue', ''], ['av_drops', 'Tu racha y tus Drops', 'Antes de que pierdas la racha']];
/** Cuántos de los siete están prendidos: «Antes de cada evento» vive en el buzón y se cuenta prendido hasta saberlo */
export const cuantos = (G, eventos, anotado) => (G && G.g ? TIPOS.filter(([c]) => (c === 'eventos' ? eventos : c === 'anotado' ? anotado !== false : G.g[c])).length : 0);
export function AvisosPorTipo({ G, pon, Op, Sw, eventos, svs, irEventos, anotado, ponAnotado }) {
  const [m, setM, p] = usePon(pon);
  if (!G || !G.g) return <Espera g={G} />;
  const g = G.g;
  return (
    <>{TIPOS.map(([c, t, d]) => (c === 'eventos' ? <Sw key={c} t={t} d={svs || 'De todos los servidores'} v={eventos} alCambiar={irEventos} />
      : c === 'anotado' ? (anotado == null ? null : <Sw key={c} t={t} d={d} v={anotado} alCambiar={(v) => { setM(''); ponAnotado(v).then(setM); }} />)
        : <Sw key={c} t={t} d={d} v={g[c]} alCambiar={(v) => p(c, v)} />))}
      <h4 className="ajg">Cuándo</h4>
      <Op t="Con cuánto tiempo" ops={[[15, '15 minutos'], [30, '30 minutos'], [60, '1 hora']]} v={g.antes} alCambiar={(v) => p('antes', v)} />
      <Op t="No molestar" ops={[['n', 'Nunca'], ['noche', 'De noche'], ['toca', 'Sólo si me toca']]} v={g.callar} alCambiar={(v) => p('callar', v, { tz: zona() })} />
      {m ? <p role="alert">{m}</p> : null}</>
  );
}

export function QuienComenta({ G, pon, Op }) {
  const [m, , p] = usePon(pon);
  if (!G || !G.g) return null;
  return <><Op t="Quién puede comentarme" ops={QUIEN} v={G.g.comentan} alCambiar={(v) => p('comentan', v)} />{m ? <p role="alert">{m}</p> : null}</>;
}
export const BajarDatos = ({ Ir }) => <Ir t="Bajar mis datos" d="Todo lo que la Liga guarda de ti" href="/api/gustos/copia" />;

const hace = (t) => { const d = Math.floor((Date.now() - t) / 86400000); return d < 1 ? 'Desde hoy' : d === 1 ? 'Desde ayer' : 'Desde hace ' + d + ' días'; };
export function Dispositivos({ G, pon, Sw, Ir }) {
  const [seguro, setSeguro] = useState(false);
  const [m, setM, p] = usePon(pon);
  const S = (G && G.ses) || [], otros = S.filter((s) => !s.esta);
  return (
    <><div className="ajv2"><p><b>Este dispositivo</b>Abierta ahora</p>{otros.map((s, i) => <p key={i}><b>Otro dispositivo</b>{hace(s.t)}</p>)}</div>
      {otros.length ? <Ir t={seguro ? 'Sí, cerrarla en los demás' : 'Cerrar mi cuenta en los demás dispositivos'} d={seguro ? 'Toca otra vez para confirmar' : 'Si prestaste o perdiste uno'}
        onClick={() => { if (!seguro) { setSeguro(true); return; } pon({ cierra: true }).then((e) => { setSeguro(false); setM(e || 'Listo: sólo queda abierta aquí.'); }); }} /> : null}
      {G && G.g ? <Sw t="Avisarme si entran en otro dispositivo" v={G.g.entran} alCambiar={(v) => p('entran', v)} /> : null}
      {m ? <p role="status">{m}</p> : null}</>
  );
}
/** El interruptor de «15 minutos antes» del buzón (bot/anotado.js) */
export function useAnotado(dc) {
  const [e, setE] = useState(null);
  const id = dc && dc.id, pide = (anotado) => (W.pedirConCuenta ? W.pedirConCuenta('/api/avisos/bandeja', { anotado }, false) : Promise.resolve(null));
  useEffect(() => { let vivo = true; if (id) pide('ver').then((j) => { if (vivo && j && j.ok && j.anotado) setE(j.anotado); }).catch(() => {}); return () => { vivo = false; }; }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  return [e ? !!e.si : null, (v) => pide(v).then((j) => { if (j && j.ok && j.anotado) { setE(j.anotado); return ''; } return 'No se pudo guardar. Prueba de nuevo.'; }).catch(() => 'No se pudo guardar. Prueba de nuevo.')];
}
