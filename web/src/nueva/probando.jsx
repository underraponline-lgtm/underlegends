// 🔎 QUIEN PRUEBA LA PÁGINA NUEVA ANTES DE QUE ABRA (Dlx, 27/12/2026: él, los socios, el staff y los beta testers). Una línea arriba de
// todo, que se va al bajar: decir qué falla sin salir de donde está, y volver a la página de hoy. El día que abra para todos
// (`NUEVA_PARA_TODOS` de web/montar.py, `__lgTodos`) la línea no se dibuja más; las tareas y el examen de los probadores siguen hasta que cierra su grupo.
import { Suspense, lazy, useEffect, useState } from 'react';
import { Boton, Hoja } from './piezas.jsx';
import { Probador } from '../probador.jsx';
import { usarCss } from '../css.js';
import { useRacha } from '../racha.js';
import CSS from './probando.css?inline';
import CSS_TAREAS from './tareas.css?inline';

const W = typeof window !== 'undefined' ? window : {};
// 🎓 su examen, si le toca: sólo lo baja quien terminó las tareas con el examen prendido
const Examen = lazy(() => import('./examen.jsx'));
//: `agotado` y `cerro`: ya no hay nada que rendir, y no se le ofrece
const examenDe = (r) => { const p = r && r.prob; return p && p.e === 'listo' && p.ex && !['agotado', 'cerro'].includes(p.ex.e) ? p.ex : null; };
const PIDE = { rendir: 'Hacer el examen', va: 'Seguir el examen' };
//: prendido y todavía sin abrir: hasta ese día ve lo de siempre, con cuándo es
const cuando = (ex) => (ex && ex.e === 'pronto' ? new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(ex.d + 'T12:00:00Z')).replace(',', '') : '');
const abrirExamen = () => W.dispatchEvent(new Event('lg:examen'));
const ERROR = { tope: 'Ya mandaste varios hoy. Mañana puedes seguir, o cuéntalo a quien te invitó.', no: 'Tu cuenta ya no está en la prueba. Cuéntaselo a quien te invitó.',
  texto: 'Escribe qué pasó. Con dos palabras alcanza.', red: 'Sin conexión. Lo que escribiste sigue aquí: toca de nuevo.' };

/** A la página de hoy, en esta pestaña. Se vuelve con «Probar la nueva» o abriendo otra pestaña */
function aLaDeHoy() {
  try { sessionStorage.setItem('lg:nueva-no', '1'); } catch (e) { /* sin almacenamiento: `?nueva=0` */ }
  W.__lgRecargando = true;
  W.location.reload();
}

/** Qué falla, y dónde estaba. `donde`: la dirección, que viaja sola */
function Falla({ donde, onListo }) {
  const [t, setT] = useState('');
  const [est, setEst] = useState('');
  const mandar = () => {
    if (t.trim().length < 3) { setEst(ERROR.texto); return; }
    if (typeof W.conCuenta !== 'function') { setEst(ERROR.red); return; }
    setEst('va');
    const ancho = W.innerWidth < 760 ? 'celular' : 'computadora';
    W.conCuenta('/api/avisos/reportar', { llave: 'pagina:' + donde, que: 'pagina', texto: t.trim() + ' [' + ancho + ']' }).then((j) => {
      if (!j) { setEst(''); return; }
      if (j.status === 200) { setEst('ok'); setT(''); } else setEst(ERROR[j.error] || 'No salió. Toca de nuevo en un rato.');
    }).catch(() => setEst(ERROR.red));
  };
  if (est === 'ok') {
    return (
      <div className="pbn-f" role="status">
        <p><b>Llegó, gracias.</b> Lo miramos hoy mismo.</p>
        <div className="pbn-bs"><Boton chico onClick={onListo}>Seguir probando</Boton><button type="button" className="lk" onClick={() => setEst('')}>Contar otra cosa</button></div>
      </div>
    );
  }
  return (
    <div className="pbn-f">
      <label htmlFor="pbn-t">Qué tocaste y qué esperabas que pasara</label>
      <textarea id="pbn-t" rows={4} maxLength={280} value={t} onChange={(e) => setT(e.target.value)} placeholder="Toqué «Anotarme» y no pasó nada" />
      <p className="pbn-d">Ya sabemos en qué página estás: no hace falta que lo digas.</p>
      <p className="pbn-e" role="status">{est && est !== 'va' ? est : ''}</p>
      <Boton chico cargando={est === 'va'} onClick={mandar}>Mandarlo</Boton>
    </div>
  );
}

/** Lo mismo que la línea de arriba, en «Tú»: para quien la quitó (Dlx, 28/12/2026: «que se pueda quitar») */
export function DePrueba({ cerrar }) {
  const ex = examenDe(useRacha(true));
  const hay = ex && PIDE[ex.e], dia = cuando(ex);
  if (W.__lgTodos && !hay && !dia) return null;
  return (
    <p className="pie2">{hay ? <button type="button" className="lk" onClick={() => { cerrar(); abrirExamen(); }}>{PIDE[ex.e]}</button> : null}{dia ? <span>El examen abre el {dia}</span> : null}{W.__lgTodos ? null : <><button type="button" className="lk" onClick={() => { cerrar(); W.dispatchEvent(new Event('lg:falla')); }}>Algo falla</button>
      <button type="button" className="lk" onClick={aLaDeHoy}>Ver la página de hoy</button></>}</p>
  );
}

//: donde trabaja el equipo no se invita ni se dan tareas: taparían lo que están resolviendo
const EQUIPO = ['dashboard', 'mods'];
const FUERA = 'lg:prueba-no';
export function Probando({ dc, r2, ruta, seccion, ir }) {
  usarCss('n-probando', CSS + CSS_TAREAS);
  const [abre, setAbre] = useState(false);
  const [fuera, setFuera] = useState(() => { try { return !!localStorage.getItem(FUERA); } catch (e) { return false; } });
  useEffect(() => { const f = () => setAbre(true); W.addEventListener('lg:falla', f); return () => W.removeEventListener('lg:falla', f); }, []);
  const quitar = () => { setFuera(true); try { localStorage.setItem(FUERA, '1'); } catch (e) { /* se quita por esta visita */ } };
  const ex = examenDe(useRacha(!!dc));
  // sin haber entrado sólo le habla a quien abrió el link de la prueba (`?probar=1`): qué se gana y cómo entrar
  if (!dc) return W.__lgTodos && !EQUIPO.includes(ruta.pagina) ? <div className="nv-hoy"><Suspense fallback={null}><Probador dc={null} pag={seccion} /></Suspense></div> : null;
  const donde = ((ruta.pagina || 'lobby') + (ruta.partes[0] ? '/' + ruta.partes[0] : '')).toLowerCase().replace(/[^a-z0-9/_-]+/g, '-').slice(0, 60);
  return (
    <>
      {fuera || W.__lgTodos ? null : <div className={'pbn' + (ex && PIDE[ex.e] ? ' con' : '')} role="region" aria-label="Página de prueba">
        <p><b>Página nueva, de prueba.</b><span> {cuando(ex) ? 'Tu examen abre el ' + cuando(ex) + '.' : 'Lo que hagas aquí es de verdad: compras, comentarios y votos cuentan.'}</span></p>
        {ex && PIDE[ex.e] ? <button type="button" onClick={abrirExamen}>{PIDE[ex.e]}</button> : null}
        <button type="button" onClick={() => setAbre(true)}>Algo falla</button>
        <button type="button" className="pbn-h" onClick={aLaDeHoy}>Ver la de hoy</button>
        <button type="button" className="pbn-x" aria-label="Quitar este aviso" title="Quitar este aviso" onClick={quitar}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg></button>
      </div>}
      <Hoja abierta={abre} alCerrar={() => setAbre(false)} titulo="¿Qué falla?">{abre ? <Falla donde={donde} onListo={() => setAbre(false)} /> : null}</Hoja>
      {ex && ex.e !== 'pronto' ? <Suspense fallback={null}><Examen ex={ex} dc={dc} r2={r2} ir={ir} ruta={ruta} /></Suspense> : EQUIPO.includes(ruta.pagina) ? null : <div className="nv-hoy"><Suspense fallback={null}><Probador dc={dc} pag={seccion} /></Suspense></div>}
    </>
  );
}
