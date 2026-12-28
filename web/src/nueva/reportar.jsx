// 🚩 REPORTAR (maqueta final_27, perfiles.html): un perfil, un resultado o un video, en la ventana común. El formulario
// siempre empieza vacío; lo lee el equipo de la Liga y nadie más se entera.
//   import { VentanaReporte } from './reportar.jsx';
//   <VentanaReporte tipo="perfil" abierta={…} alCerrar={…} de={{ k, nombre, cara }} />
//   <VentanaReporte tipo="resultado" … de={{ n, nombre, sub, cara, nombres }} />     `nombres`: los de esa llave
//   <VentanaReporte tipo="video" … de={{ k, vid, nombre, sub, cara }} />
// Las rutas son las de siempre: `/api/avisos/reportar` (llave `<n>` o `perfil:<clave>`) y `/api/avisos/video-reportar`.
// ⚠️ «Un nombre está mal» pide cuál y quién es (Dlx, 12/11/2026): sin eso llegaba algo que no se podía corregir.
import { useEffect, useState } from 'react';
import { limpio, quienMira } from '../liga.js';
import { accion } from '../piezas.jsx';
import { Boton } from './piezas.jsx';
import { Ventana } from './ventana.jsx';

const W = window;
const MO = {
  perfil: [['frase', 'Su frase'], ['foto', 'Su foto'], ['nombre', 'Su nombre'], ['publico', 'Algo que publicó']],
  resultado: [['nombre', 'Un nombre está mal'], ['ganador', 'El ganador está mal'], ['gente', 'Falta o sobra alguien'], ['otro', 'Otra cosa']],
  video: [['no', 'No es de esta persona'], ['nombre', 'El nombre está mal'], ['rep', 'Está repetido'], ['otro', 'Otra cosa']],
};
const TIT = { perfil: 'Reportar un perfil', resultado: '¿Qué está mal en esta llave?', video: '¿Qué está mal en este video?' };
const SUB = { perfil: 'El perfil que estabas mirando', resultado: '', video: '' };
const ERR = { nueva: 'Tu cuenta es muy nueva para reportar.', tope: 'Ya mandaste varios reportes hoy: prueba mañana.', sin_verificar: 'Sólo quien está verificado puede reportar un video.' };

const Bandera = () => (
  <svg className="rp-b fd-se" viewBox="0 0 200 240" aria-hidden="true"><path d="M44 14l16-3 26 222-17 2z" fill="#0b0b0d" /><path d="M58 24c34-20 58 14 124-8l10 88c-62 24-90-10-124 8z" fill="#0b0b0d" /><path d="M50 16c34-20 58 14 124-8l10 88c-62 24-90-10-124 8z" fill="#f6f6f6" /><path d="M107 28l14-2 0 34-10 1zM112 68l12-1 1 12-12 1z" fill="#e41373" /><circle cx="50" cy="12" r="11" fill="#0b0b0d" /></svg>
);

export function VentanaReporte({ tipo, abierta, alCerrar, de }) {
  const [mo, setMo] = useState('');
  const [cual, setCual] = useState('');
  const [tx, setTx] = useState('');
  const [est, setEst] = useState('');
  useEffect(() => { if (abierta) { setMo(''); setCual(''); setTx(''); setEst(''); } }, [abierta]);
  if (!de) return null;
  const dc = quienMira().dc, t = tx.replace(/\s+/g, ' ').trim();
  const nombres = tipo === 'resultado' && mo === 'nombre' ? (de.nombres || []) : [];
  const pideTexto = mo === 'otro' || (tipo === 'resultado' && mo === 'nombre') || (tipo === 'perfil' && mo === 'publico');
  const falta = !mo ? 'Elige qué está mal.' : nombres.length && !cual ? 'Elige el nombre que está mal.'
    : pideTexto && t.length < 3 ? (tipo === 'resultado' && mo === 'nombre' ? 'Escribe quién es en realidad.' : 'Cuéntanos qué pasó, aunque sea en una frase.') : '';
  const manda = () => {
    if (falta || typeof W.conCuenta !== 'function') return;
    setEst('va');
    const dice = (MO[tipo].find((x) => x[0] === mo) || [])[1];
    const p = tipo === 'video' ? W.conCuenta('/api/avisos/video-reportar', { clave: de.k, vid: de.vid })
      : tipo === 'perfil' ? W.conCuenta('/api/avisos/reportar', { llave: 'perfil:' + de.k, que: 'perfil', texto: (dice + (t ? ': ' + t : '')).slice(0, 300) })
        : W.conCuenta('/api/avisos/reportar', Object.assign({ llave: String(de.n), que: mo, texto: t }, cual ? { batalla: cual } : {}));
    p.then((j) => {
      if (!j) { setEst(''); return; }
      setEst(j.ok || j.status === 200 ? 'ok' : ERR[j.error] || 'No pudimos mandarlo. Prueba de nuevo en un rato.');
    }).catch(() => setEst('Sin conexión: prueba de nuevo.'));
  };
  if (est === 'ok') {
    return (
      <Ventana abierta={abierta} alCerrar={alCerrar} className="rp" v={<Bandera />} titulo="Gracias por avisar" paso="ok" p={<Boton onClick={alCerrar}>Listo</Boton>}>
        <p>Una persona del equipo lo mira.{tipo === 'perfil' ? ' A nadie más le avisamos.' : tipo === 'resultado' ? ' Si hay que corregirlo, se corrige y los puntos se calculan otra vez.' : ''}</p>
      </Ventana>
    );
  }
  return (
    <Ventana abierta={abierta} alCerrar={alCerrar} k="m" className="rp" v={<Bandera />} titulo={TIT[tipo]}
      p={!dc ? <><p>Para reportar hace falta tu cuenta.</p><Boton onClick={() => accion.entrar()}>Entrar</Boton></>
        : <><p aria-live="polite">{est && est !== 'va' ? est : falta || 'Lo lee el equipo de la Liga. A nadie más le avisamos.'}</p><Boton cargando={est === 'va'} disabled={!!falta} onClick={manda}>Mandar el reporte</Boton></>}>
      <div className={'fd-ju' + (tipo === 'video' ? ' an5' : '')}>{de.cara || null}<span><b>{limpio(de.nombre)}</b>{de.sub || SUB[tipo]}</span></div>
      <h3 id="rpq">¿Qué está mal?</h3>
      <div className="fd-op" role="group" aria-labelledby="rpq">{MO[tipo].map(([id, s]) => <button key={id} type="button" aria-pressed={mo === id} onClick={() => { setMo(id); setCual(''); }}>{s}</button>)}</div>
      {nombres.length ? <><h3 id="rpn">¿Qué nombre?</h3><div className="fd-op" role="group" aria-labelledby="rpn">{nombres.map((x) => <button key={x} type="button" aria-pressed={cual === x} onClick={() => setCual(x)}>{limpio(x)}</button>)}</div></> : null}
      {tipo === 'video' && mo !== 'otro' ? null : (
        <><label className="fd-la" htmlFor="rpt">{nombres.length ? '¿Quién es en realidad?' : 'Cuéntanos más'} {pideTexto ? null : <i>(si quieres)</i>}</label>
          <textarea className="fd-in" id="rpt" maxLength={260} placeholder={nombres.length ? 'Su nombre en la Liga, o «soy yo»' : 'Qué viste'} value={tx} onChange={(e) => setTx(e.target.value)} /></>
      )}
    </Ventana>
  );
}
