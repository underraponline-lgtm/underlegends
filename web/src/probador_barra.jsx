// 🔎 LA BARRA DEL PROBADOR (26/12/2026): su tarea de ahora y tres respuestas, «Lo encontré», «No lo encuentro» y «Esto me trabó». Ver
// probador.jsx. Va arriba de la barra de abajo, nunca encima; se achica a una pastilla y con otra cosa abierta (una hoja, el ☰) se va.
// ⏱️ El tiempo se cuenta acá, sólo con la pestaña a la vista, y viaja con la respuesta: nadie guarda nada mientras se mira.
import { useEffect, useRef, useState } from 'react';
import { usarCss } from './css.js';
import { accion } from './piezas.jsx';
import { gana as ganaEx } from './premios_examen.js';
import { irALaNueva } from './probar_nueva.jsx';
import CSS from './css/probador.css?inline';

usarCss('probador', CSS);

const W = typeof window !== 'undefined' ? window : {};
const leer = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const poner = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* sin almacenamiento */ } };
const RELOJ = 'lg:prob-seg', CHICA = 'lg:prob-chica', CERRO = 'lg:prob-cerro';
const DIA_MS = 86400000;
const dia = (s) => new Intl.DateTimeFormat('es', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(s + 'T12:00:00Z'));

//: lo que se gana con el examen, dicho con los números de ahora (`ex` de bot/probadores.js, `invita()`)
const gana = (x) => (!x ? '' : 'Al final hay ' + x.n + ' preguntas: ' + ganaEx(x));
const mandar = (cuerpo) => fetch('/api/avisos/probador', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
  body: JSON.stringify(cuerpo) }).then((r) => r.json()).catch(() => ({ error: 'red' }));
const ERROR = { espera: 'Vas muy rápido. Espera unos minutos y sigue.', texto: 'Escribe qué pasó, con dos palabras alcanza.',
  muchas: 'Ya nos contaste mucho por hoy. Sigue con la tarea.', cerrado: 'Tu turno ya cerró. Gracias por ayudar.', no: 'Ya no estás en la lista de quienes prueban.', lleno: 'Ya entró toda la gente que podía. Muy pronto se abre para todos.', sinver: 'Falta que te verifiques. Después vuelves a este enlace.',
  sin_sesion: 'Tu sesión se cerró. Entra otra vez con Discord.', red: 'No salió. Mira tu internet y toca de nuevo.' };

// 👣 ¿abrió la parte donde está la respuesta, mientras hacía esta tarea? Sólo en esta pestaña, y sólo para preguntarle: lo que cuenta es lo
// que él diga (30/12/2026: los dos primeros contestaron las ocho en segundos sin abrir ni una llave)
const VISTO = 'lg:prob-visto';
function vio(id, pag) { try { const v = JSON.parse(sessionStorage.getItem(VISTO) || '{}'); const L = v.id === id ? v.L : []; if (!L.includes(pag)) sessionStorage.setItem(VISTO, JSON.stringify({ id, L: [...L, pag] })); } catch (e) { /* sin almacenamiento: no se pregunta */ } }
function abrioParte(p) { try { const v = JSON.parse(sessionStorage.getItem(VISTO) || 'null'); return !v || v.id !== p.id || v.L.includes(p.s); } catch (e) { return true; } }

/** Los segundos que esta tarea lleva a la vista. Se guardan cada tanto: cambiar de página o recargar no los pierde */
function useReloj(id) {
  const s = useRef(0);
  useEffect(() => {
    if (!id) return undefined;
    const g = (leer(RELOJ) || '').split('|');
    s.current = g[0] === id ? Number(g[1]) || 0 : 0;
    const guardar = () => poner(RELOJ, id + '|' + s.current);
    const t = setInterval(() => { if (document.visibilityState === 'visible') { s.current += 1; if (s.current % 5 === 0) guardar(); } }, 1000);
    document.addEventListener('visibilitychange', guardar);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', guardar); };
  }, [id]);
  return s;
}

const Cerrar = ({ onClick, que }) => <button type="button" className="prb-x" aria-label={que} title={que} onClick={onClick}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>;
const Achicar = ({ onClick }) => <button type="button" className="prb-x" aria-label="Achicar" title="Achicar" onClick={onClick}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg></button>;

/**
 * Lo que se dibuja. `hacer(op, datos)` contesta `{error}` o nada: la de verdad habla con el Worker y la vista previa del Dashboard, no.
 * `cls` es para esa vista: ahí la barra va quieta en su lugar y no pegada abajo.
 */
export function Barra({ p, hacer, cls = '' }) {
  const [abre, setAbre] = useState('');
  const [tx, setTx] = useState('');
  const [ocup, setOcup] = useState(false);
  const [msg, setMsg] = useState('');
  const [chica, setChica0] = useState(() => !cls && leer(CHICA) === '1');
  const setChica = (v) => { setChica0(v); if (!cls) poner(CHICA, v ? '1' : ''); };
  // al cambiar de tarea, la caja de escribir se cierra y la barra vuelve a mostrarse entera
  const [de, setDe] = useState(p.id);
  if (de !== p.id) { setDe(p.id); setAbre(''); setTx(''); if (chica) setChica0(false); }
  const caja = useRef(null);
  useEffect(() => { if (abre && caja.current) caja.current.focus(); }, [abre]);
  const toca = async (op, datos, bien) => {
    setOcup(true); setMsg('');
    const r = await hacer(op, datos);
    setOcup(false);
    if (r && r.error && r.error !== 'otra') { setMsg(ERROR[r.error] || 'No se pudo. Toca de nuevo.'); return; }
    if (bien) { setAbre(''); setTx(''); setMsg(bien); }
  };
  const marco = (hijo, extra = '') => <aside className={'prb ' + cls + extra} data-pie-fijo={cls ? undefined : ''} aria-label="Prueba de la página">{hijo}</aside>;
  const aviso = msg ? <p className="prb-msg" role="status">{msg}</p> : null;

  if (p.e !== 'va') {
    const [t, d] = {
      // abierta para todos (30/12/2026): el link va en un anuncio, y quien lo abre sin haber entrado tiene que ver qué se gana
      entrar: W.__lgTodos ? ['Gana un Pase Premium', 'Entra con tu cuenta de Discord y aquí mismo salen las tareas y las preguntas. Hay que estar verificado, y es gratis.'] : ['Entra con Discord para probar la página', 'La invitación es para tu cuenta.'],
      sinver: ['Falta un paso: verifícate', 'La prueba es para quien tiene su nombre en la Liga. Es rápido y es gratis.'],
      otro: W.__lgTodos ? ['La prueba ya cerró', 'Gracias por venir. La página nueva ya es de todos.'] : ['Esta invitación es para otra cuenta', 'Si te invitaron a ti, entra con el Discord al que te escribieron.'],
      cerrado: [p.d ? 'Tu turno empieza el ' + dia(p.d) : 'Tu turno todavía no abre', p.d ? 'Vuelve ese día y aquí va a estar tu primera tarea.' : 'Te avisamos cuando empiece.'],
      paso: ['Tu turno ya terminó', 'Gracias por ayudarnos con la página.'],
      salio: ['Te saliste de la prueba', 'Si quieres seguir, vuelves a la tarea donde estabas.'],
      invitado: p.pub ? [W.__lgCual === 'nueva' ? 'Gana un Pase Premium' : 'Entra ya a la página nueva', (W.__lgCual === 'nueva' ? '' : 'Antes de que se abra para todos. ') + 'Son ' + p.n + ' tareas cortas para conocer la página nueva. ' + gana(p.ex) + (p.hasta ? ' Hasta el ' + dia(p.hasta) + '.' : '') + (p.quedan ? ' Quedan ' + p.quedan + ' Pases.' : '')] : ['¿Nos ayudas a probar la página?', 'Son ' + p.n + ' tareas cortas, de a una. No hay respuestas malas: si algo no se encuentra, falla la página y no tú.'],
      listo: ['Terminaste las ' + p.n + ' tareas. Gracias', p.pub || p.ex ? 'Lo que contaste ya nos está sirviendo.' : 'Tu premio te lo da Dlx, por terminar y no por lo que respondiste.'],
    }[p.e];
    return marco(<>
      <div className="prb-cab"><b className="prb-t">{t}</b>{p.e === 'invitado' ? null : <Cerrar que="Cerrar" onClick={() => hacer('cerrar')} />}</div>
      <p className="prb-d">{d}</p>
      {p.e === 'invitado' ? <p className="prb-d chico">Guardamos lo que respondes y escribes, cuánto tardas y qué partes de la página abres mientras tanto. Lo ven sólo Dlx y los admins.</p> : null}
      {p.e === 'entrar' ? <div className="prb-b"><button type="button" className="prb-si" onClick={accion.entrar}>Entrar con Discord</button></div> : null}
      {p.e === 'sinver' ? <div className="prb-b"><button type="button" className="prb-si" onClick={() => { W.location.hash = '#/cuenta/verificar'; }}>Verificarme</button></div> : null}
      {p.e === 'invitado' || p.e === 'salio' ? <div className="prb-b">
        <button type="button" className="prb-si" disabled={ocup} onClick={() => toca('aceptar')}>{p.e === 'salio' ? 'Volver a probar' : p.pub ? (W.__lgCual === 'nueva' ? 'Empezar' : 'Entrar') : 'Quiero probar'}</button>
        {p.e === 'invitado' ? <button type="button" className="prb-no" disabled={ocup} onClick={() => hacer('cerrar')}>Ahora no</button> : null}
      </div> : null}
      {aviso}
    </>, p.e === 'invitado' ? ' inv' : '');
  }

  if (chica) return marco(<button type="button" className="prb-pas" aria-expanded="false" onClick={() => setChica(false)}><b>Tarea {p.i} de {p.n}</b><em>{p.t}</em><span>Ver</span></button>, ' chica');
  const escribe = abre === 'trabo' || abre === 'no';
  return marco(<>
    <div className="prb-cab">
      <span className="prb-n">Tarea {p.i} de {p.n}</span>
      <span className="prb-av" aria-hidden="true">{Array.from({ length: p.n }, (_, k) => <i key={k} className={k < p.i - 1 ? 'ya' : k === p.i - 1 ? 'va' : ''} />)}</span>
      <Achicar onClick={() => setChica(true)} />
    </div>
    <p className="prb-t" aria-live="polite">{p.t}</p>
    {!abre ? <div className="prb-b tres">
      <button type="button" className="prb-si" disabled={ocup} onClick={() => (p.s && !cls && !abrioParte(p) ? setAbre('otra') : toca('si'))}>Lo encontré</button>
      <button type="button" className="prb-no" disabled={ocup} onClick={() => { setMsg(''); setAbre('no'); }}>No lo encuentro</button>
      <button type="button" className="prb-no" disabled={ocup} onClick={() => { setMsg(''); setAbre('trabo'); }}>Esto me trabó</button>
    </div> : null}
    {escribe ? <form className="prb-f" onSubmit={(ev) => { ev.preventDefault(); toca(abre, { tx }, abre === 'trabo' ? 'Anotado. Sigue con la tarea.' : ''); }}>
      <label><span>{abre === 'no' ? '¿Dónde lo buscaste? Si no quieres, déjalo vacío.' : '¿Qué te trabó?'}</span>
        <textarea ref={caja} rows={2} maxLength={280} value={tx} onChange={(ev) => setTx(ev.target.value)} /></label>
      <div className="prb-b">
        <button type="submit" className="prb-si" disabled={ocup || (abre === 'trabo' && tx.trim().length < 3)}>{abre === 'no' ? 'Pasar a la siguiente' : 'Enviar'}</button>
        <button type="button" className="prb-no" disabled={ocup} onClick={() => setAbre('')}>{abre === 'no' ? 'Sigo buscando' : 'Volver'}</button>
      </div>
    </form> : null}
    {abre === 'otra' ? <div className="prb-f"><p className="prb-d">¿Lo encontraste en otra parte? Todavía no abriste donde solemos ponerlo.</p><div className="prb-b">
      <button type="button" className="prb-si" disabled={ocup} onClick={() => toca('si')}>Sí, lo encontré</button>
      <button type="button" className="prb-no" disabled={ocup} onClick={() => setAbre('')}>Sigo buscando</button></div></div> : null}
    {abre === 'salir' ? <div className="prb-f"><p className="prb-d">¿Dejas de probar? Lo que ya respondiste queda, y puedes volver con el mismo enlace.</p><div className="prb-b">
      <button type="button" className="prb-si" disabled={ocup} onClick={() => toca('salir')}>Sí, salir</button>
      <button type="button" className="prb-no" disabled={ocup} onClick={() => setAbre('')}>Sigo probando</button></div></div> : null}
    {aviso}
    {!abre ? <button type="button" className="prb-salir" onClick={() => { setMsg(''); setAbre('salir'); }}>Dejar de probar</button> : null}
  </>);
}

/** La de verdad: habla con el Worker, cuenta el tiempo y dice en qué página estaba. */
export function BarraProbador({ p, pag }) {
  const reloj = useReloj(p.e === 'va' ? p.id : '');
  // lo que se cierra con la × no vuelve: la invitación, por un día (la abierta a todos, no vuelve sola: con su enlace sí); lo demás, mientras diga lo mismo
  const marca = p.e + (p.d || '') + (p.pub ? 'todos' : '');
  useEffect(() => { if (p.e === 'va' && pag) vio(p.id, pag); }, [p.e, p.id, pag]);
  const [cerro, setCerro] = useState(() => leer(CERRO) || '');
  // cerrada en otro dispositivo: llega con la cuenta (sync_cuenta.js)
  useEffect(() => { const f = () => setCerro(leer(CERRO) || ''); window.addEventListener('lg:ui', f); return () => window.removeEventListener('lg:ui', f); }, []);
  const [m, t] = cerro.split('|');
  if (p.e !== 'va' && m === marca && (p.e !== 'invitado' || Number(t) > Date.now())) return null;
  const hacer = async (op, datos) => {
    if (op === 'cerrar') { const v = marca + '|' + (Date.now() + (p.pub ? 60 : 1) * DIA_MS); poner(CERRO, v); setCerro(v); return null; }
    const j = await mandar({ op, tarea: p.id, seg: reloj.current, pag, tx: (datos || {}).tx || '' });
    if (j.prob && W.RACHA) {
      W.RACHA = Object.assign({}, W.RACHA, { prob: j.prob });
      try { W.dispatchEvent(new Event('lg:racha')); } catch (e) { /* sin aviso */ }
    }
    // 🚪 aceptó y le toca la página nueva: las tareas se hacen ahí, así que pasa ahora y no en la próxima visita
    if (op === 'aceptar' && j.nueva && W.__lgCual !== 'nueva' && !W.__lgTodos) {
      try { localStorage.setItem('lg:nueva', JSON.stringify({ id: String(JSON.parse(localStorage.getItem('lg:dc') || '{}').id), t: Date.now() })); } catch (e) { return j; }
      irALaNueva();
    }
    return j;
  };
  return <Barra p={p} hacer={hacer} />;
}
