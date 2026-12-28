// Las páginas sueltas. Por ahora, una: Soporte (`#/soporte`). Eliges qué te pasó y, casi siempre, se manda desde aquí.
// Las clases son las de la maqueta; su CSS es `sueltas.css`, todo bajo `.su`.
//
// ⚠️ La cañería es la de hoy: `/api/avisos/pedido` y `/api/avisos/mis-pedidos`, con tu cuenta (`window.conCuenta`). Los
// tipos son los del servidor (`PEDIDO_TIPOS`, bot/avisos.js): aquí sólo cambia cómo se pregunta.
// ⚠️ Sólo un 401 quiere decir «entra con tu cuenta». Con cualquier otra falla se conserva lo escrito y se ofrece probar de nuevo.
import { useEffect, useMemo, useRef, useState } from 'react';
import { usarCss } from '../../css.js';
import css from './sueltas.css?inline';
import { PAIS, limpio, norm, quienMira } from '../../liga.js';
import { Foto } from '../piezas.jsx';

const W = typeof window !== 'undefined' ? window : {};
/** El fondo de arriba, dentro del R2 público. Todavía no está subido: mientras tanto queda el muro */
export const ESCENAS = { callejon: 'web/ia-callejon.webp' };

// qué te pasó: [id, título, palabras para buscar, { tipo, p, pasos, ops, t, ph, perfil, pais, video, ir }]
const TEMAS = [
  ['resultado', 'Un resultado está mal', 'puntos evento falta gane no soy yo podio llave puesto', { tipo: 'puntos', p: 'Dinos en qué evento y qué falló. Lo revisamos con la llave.', ops: ['Ese no soy yo', 'Falto yo', 'El orden está mal'], t: '¿En qué evento fue?', ph: 'El nombre del evento y el día' }],
  ['micro', 'No me escuchan en la llamada', 'micro silenciado audio voz permiso mute', { pasos: ['Entra a la llamada y mira que tu micro no esté tachado.', 'Revisa que tu navegador o tu teléfono tenga permiso para usarlo.', 'Sal de la llamada y vuelve a entrar.', '¿Sigue igual? Pídele a un mod de ese servidor que te abra el micro.'] }],
  ['premio', 'No me llegó un premio', 'drop puntos premium insignia misiones', { tipo: 'premio', p: 'Dinos cuál y lo buscamos en tu cuenta.', ops: ['Un Drop', 'Puntos de Tienda', 'Premium', 'Una insignia'], t: '¿Por qué te tocaba?', ph: 'Qué hiciste para ganarlo' }],
  ['pais', 'Mi país o mi nombre está mal', 'bandera aka apodo cambiar pais', { tipo: 'pais', pais: true, p: 'Tu nombre lo cambias tú. El país lo revisa el equipo, porque mueve tu tarjeta y el ranking de tu país.', t: 'Algo más que debamos saber (si quieres)', ph: '', ir: ['Cambiar mi nombre', 'cuenta'] }],
  ['cuenta', 'Perdí mi cuenta', 'recuperar entrar sesion otra cuenta hackeada', { tipo: 'cuenta', perfil: 'Tu nombre de antes', p: 'Entra con tu cuenta nueva y dinos cómo te llamabas. Pasamos tu historial, tus tarjetas y tus puntos.', t: '¿Cómo lo comprobamos?', ph: 'Tu cuenta de antes, quién te conoce' }],
  ['avisos', 'No me llegan los avisos', 'notificaciones campana recordatorio', { p: 'Casi siempre es un permiso apagado en el teléfono. En Avisos ves si están prendidos y te mandas uno de prueba.', ir: ['Revisar mis avisos', 'eventos/avisos'] }],
  ['video', 'Un video no es mío', 'youtube batalla quitar foto silueta', { tipo: 'video', video: true, perfil: '¿En qué perfil aparece?', p: 'Lo quitamos de tu perfil. Si sales tú y no quieres salir, también se puede.', ops: ['No soy yo', 'Soy yo, pero no quiero salir'], t: 'Algo más (si quieres)', ph: '' }],
  ['reporte', 'Quiero reportar a alguien', 'insultos acoso trampa mod', { tipo: 'otro', antes: 'Reporte', p: 'Lo lee el equipo de la Liga. A esa persona no le decimos quién la reportó.', ops: ['Me molesta', 'Hace trampa', 'Se hace pasar por otro'], t: '¿Quién es y qué pasó?', ph: 'Cuéntalo con tus palabras' }],
  ['falla', 'La página falla', 'error no carga se traba pantalla', { tipo: 'falla', nav: true, p: 'Dinos en qué parte. Mandamos con esto qué navegador usas, y nada más.', t: '¿Qué estabas haciendo?', ph: 'Qué página abriste y qué pasó' }],
  ['otro', 'Es otra cosa', 'duda idea pregunta sugerencia', { tipo: 'otro', t: 'Cuéntanos', ph: 'Lo que quieras decirnos' }],
];
// cómo se llama cada pedido tuyo y en qué va
const NOMBRE_TIPO = { cuenta: 'Perdí mi cuenta', hackeo: 'Me hackearon la cuenta', identidad: 'Mi nombre está mal', pais: 'Mi país está mal', video: 'Un video no es mío',
  premio: 'No me llegó un premio', puntos: 'Un resultado está mal', carta: 'Mi tarjeta está mal', falla: 'La página falla', otro: 'Otra cosa', colabora: 'Quiero colaborar', cancion: 'Mi tema para la radio' };
const ESTADO = { '': ['En revisión', ''], si: ['Aprobado', ''], hecho: ['Resuelto', 'ok'], no: ['No se aprobó', ''], no_pude: ['Falta un paso', ''] };
const ERRORES = { tope: 'Ya tienes tres pedidos esperando. Cuando se resuelvan puedes mandar otro.', perfil: 'Elige el perfil de la lista.', texto: 'Escríbelo primero, aunque sea corto.',
  pais: 'Elige tu país.', video: 'Ese enlace no es de un video de YouTube.' };
const sin = (s) => norm(s).toLowerCase();

/** ¿Pantalla angosta? Ahí lo elegido se abre debajo de su fila; en ancho, en el cuadro de al lado */
function useChico() {
  const mq = W.matchMedia ? W.matchMedia('(max-width:860px)') : null;
  const [v, setV] = useState(!!(mq && mq.matches));
  useEffect(() => {
    if (!mq) return undefined;
    const f = () => setV(mq.matches);
    if (mq.addEventListener) mq.addEventListener('change', f); else mq.addListener(f);
    return () => { if (mq.removeEventListener) mq.removeEventListener('change', f); else mq.removeListener(f); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return v;
}

/** Tus pedidos: `{ lista, estado }`, con `estado` en `''`, `'carga'`, `'entrar'` o `'falla'`. Lo que ya se ve no se borra si falla */
function usePedidos(dc) {
  const [lista, setLista] = useState(null);
  const [estado, setEstado] = useState('');
  const pedir = () => {
    if (!dc || !W.conCuenta) return;
    setEstado('carga');
    W.conCuenta('/api/avisos/mis-pedidos', {}).then((j) => {
      if (j && j.status === 401) { setEstado('entrar'); return; }
      if (j && Array.isArray(j.pedidos)) { setLista(j.pedidos); setEstado(''); } else setEstado('falla');
    }).catch(() => setEstado('falla'));
  };
  useEffect(pedir, [dc && dc.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return { lista, estado, pedir };
}

/** Lo que se hace con un tema: los pasos, o el formulario para mandarlo */
function Tema({ liga, dc, ir, x, alMandar }) {
  const d = x[3];
  const [op, setOp] = useState('');
  const [texto, setTexto] = useState('');
  const [cc, setCc] = useState('');
  const [link, setLink] = useState('');
  const [q, setQ] = useState('');
  const [k, setK] = useState(d.video && liga.yo ? liga.yo.k : '');
  const [est, setEst] = useState({});
  const caja = useRef(null);
  const res = useMemo(() => {
    const nq = sin(q).trim();
    if (!d.perfil || nq.length < 2) return [];
    const pool = new Map();
    (liga.d.tabla || []).forEach((f) => { if (f && f.k) pool.set(f.k, f); });
    Object.values(liga.Fx || {}).forEach((f) => { if (f && f.k && !pool.has(f.k)) pool.set(f.k, f); });
    return Array.from(pool.values()).filter((f) => sin(limpio(f.n)).includes(nq)).slice(0, 5);
  }, [q, liga, d.perfil]);
  const paises = useMemo(() => Object.entries(PAIS).filter(([c]) => c !== 'ae' && c !== 'br').sort((a, b) => a[1].localeCompare(b[1])), []);
  const entrar = () => { if (W.urlLogin) location.href = W.urlLogin('s'); };
  const manda = () => {
    if (d.ops && !op) return setEst({ error: 'Elige cuál es.' });
    if (d.perfil && !k) return setEst({ error: ERRORES.perfil });
    if (d.pais && !cc) return setEst({ error: ERRORES.pais });
    const vid = d.video ? ((link.match(/(?:youtu\.be\/|v=|shorts\/)([A-Za-z0-9_-]{11})/) || [])[1] || link.trim()) : '';
    if (d.video && !/^[A-Za-z0-9_-]{11}$/.test(vid)) return setEst({ error: ERRORES.video });
    const cuerpo = [d.antes, op, texto.trim()].filter(Boolean).join('. ');
    if (cuerpo.length < 3 && !d.pais) { if (caja.current) caja.current.focus(); return setEst({ error: ERRORES.texto }); }
    let nav = '';
    if (d.nav) { try { nav = ' · ' + String(navigator.userAgent || '').slice(0, 90); } catch (e) { nav = ''; } }
    if (!W.conCuenta) return setEst({ error: 'No se pudo mandar. Lo que escribiste sigue aquí.', otra: true });
    setEst({ va: true });
    W.conCuenta('/api/avisos/pedido', { tipo: d.tipo, k, texto: (cuerpo + nav).slice(0, 400), cc, vid }, 's').then((j) => {
      if (j === null) return undefined; // se fue a confirmar quién eres
      if (j && j.ok) { setEst({ ok: true }); return alMandar(); }
      if (j && j.status === 401) return setEst({ entrar: true });
      const e = (j && j.error) || '';
      return setEst({ error: ERRORES[e] || (W.errorCuenta && W.errorCuenta(e)) || 'No se pudo mandar. Lo que escribiste sigue aquí.', otra: !ERRORES[e] });
    }).catch(() => setEst({ error: 'No se pudo mandar. Lo que escribiste sigue aquí.', otra: true }));
    return undefined;
  };
  if (est.ok) {
    return (
      <div className="spt-k" role="status"><h2 className="gr">Lo recibimos</h2>
        <p>Te avisamos en la campana cuando se mueva. Mientras, lo ves abajo, en «Tus pedidos».</p>
        <button type="button" className="lk" onClick={() => { setEst({}); setTexto(''); setOp(''); setLink(''); }}>Mandar otro</button></div>
    );
  }
  const elegido = k ? liga.quienK(k) : null;
  return (
    <>
      <h2 className="gr">{x[1]}</h2>
      {d.p ? <p>{d.p}</p> : null}
      {d.pasos ? <ol>{d.pasos.map((y) => <li key={y}>{y}</li>)}</ol> : null}
      {d.tipo && !dc ? (
        <><p><b>Para mandarlo, entra con tu cuenta.</b> Así sabemos de quién es y te podemos contestar.</p><div className="spt-f"><button type="button" className="bt n" onClick={entrar}>Entrar</button></div></>
      ) : null}
      {d.tipo && dc ? (
        <>
          {d.ops ? (
            <fieldset className="spt-o"><legend>¿Cuál es?</legend>
              {d.ops.map((o) => <button key={o} type="button" aria-pressed={op === o} onClick={() => { setOp(op === o ? '' : o); setEst({}); }}>{o}</button>)}
            </fieldset>
          ) : null}
          {d.perfil ? (
            <div className="spt-c"><label htmlFor={'spt-q-' + x[0]}>{d.perfil}</label>
              {elegido ? <p className="spt-el"><b>{limpio(elegido.n)}</b><button type="button" className="lk" onClick={() => setK('')}>Cambiar</button></p> : (
                <>
                  <input id={'spt-q-' + x[0]} type="text" inputMode="search" autoComplete="off" placeholder="Escribe el nombre y elígelo" value={q} onChange={(e) => setQ(e.target.value)} />
                  <ul className="spt-re">{res.map((f) => <li key={f.k}><button type="button" onClick={() => { setK(f.k); setQ(''); setEst({}); }}>{limpio(f.n)}</button></li>)}</ul>
                </>
              )}
            </div>
          ) : null}
          {d.pais ? (
            <label>¿Cuál es tu país?
              <select value={cc} onChange={(e) => { setCc(e.target.value); setEst({}); }}><option value="">Elige uno</option>{paises.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select>
            </label>
          ) : null}
          {d.video ? <label>El enlace del video<input type="url" inputMode="url" autoComplete="off" placeholder="https://youtu.be/…" value={link} onChange={(e) => setLink(e.target.value)} /></label> : null}
          <label>{d.t}<textarea ref={caja} placeholder={d.ph} maxLength={300} value={texto} onChange={(e) => setTexto(e.target.value)} /></label>
          <p className="spt-e" role="alert">{est.entrar ? 'Tu sesión se cerró. Entra de nuevo y mándalo: lo que escribiste sigue aquí.' : est.error || ''}</p>
          <div className="spt-f">
            {est.entrar ? <button type="button" className="bt n" onClick={entrar}>Entrar</button> : <button type="button" className="bt n" aria-disabled={est.va || undefined} disabled={!!est.va} onClick={manda}>{est.otra ? 'Probar de nuevo' : 'Mandar'}</button>}
            {d.ir ? <button type="button" className="lk" onClick={() => ir(d.ir[1])}>{d.ir[0]}</button> : null}
          </div>
        </>
      ) : null}
      {!d.tipo && d.ir ? <div className="spt-f"><button type="button" className="bt n" onClick={() => ir(d.ir[1])}>{d.ir[0]}</button></div> : null}
    </>
  );
}

function Soporte({ liga, ruta, ir }) {
  const dc = quienMira().dc || null;
  const [q, setQ] = useState('');
  const pide = TEMAS.findIndex((t) => t[0] === ruta.partes[0]);
  const [ab, setAb] = useState(pide >= 0 ? pide : 0);
  const [cerrado, setCerrado] = useState(pide < 0);
  const P = usePedidos(dc);
  const chico = useChico();
  const z = sin(q).trim();
  const hay = TEMAS.map((t, i) => i).filter((i) => !z || sin(TEMAS[i][1] + ' ' + TEMAS[i][2]).includes(z));
  const lista = hay.length ? hay : [TEMAS.length - 1];
  const sel = lista.includes(ab) ? ab : lista[0];
  const fondo = liga.d && liga.d.r2 ? liga.d.r2 + '/' + ESCENAS.callejon : '';
  const abierto = (i) => i === sel && (!chico || !cerrado);
  const elige = (i) => { if (chico && i === sel && !cerrado) setCerrado(true); else { setAb(i); setCerrado(false); } };
  const panel = (i) => <Tema key={TEMAS[i][0]} liga={liga} dc={dc} ir={ir} x={TEMAS[i]} alMandar={P.pedir} />;
  return (
    <>
      <section className="spt" aria-labelledby="spth"><Foto className="su-bg" src={fondo} lazy={false} /><div className="an">
        <h1 className="gr" id="spth">¿Qué pasó?</h1>
        <p className="spt-d">Elige lo que te pasó. Casi todo se manda desde aquí.</p>
        <form className="spt-b" role="search" onSubmit={(e) => e.preventDefault()}>
          <label className="ocu" htmlFor="sptb">Buscar un problema</label>
          <input id="sptb" type="text" inputMode="search" placeholder="Busca: micro, puntos, país" autoComplete="off" value={q} onChange={(e) => { setQ(e.target.value); setCerrado(false); }} />
        </form>
        <div className="spt-g">
          <ul className="spt-l">
            {!hay.length ? <li><p className="spt-no">No encontramos «{q.trim()}». Cuéntanoslo y lo vemos.</p></li> : null}
            {lista.map((i) => (
              <li key={TEMAS[i][0]}>
                <button type="button" className="spt-i" aria-expanded={abierto(i)} onClick={() => elige(i)}>{TEMAS[i][1]}</button>
                {chico && abierto(i) ? <div className="spt-p">{panel(i)}</div> : null}
              </li>
            ))}
          </ul>
          {chico ? null : <div className="spt-p" aria-live="polite">{panel(sel)}</div>}
        </div>
      </div></section>
      {dc && (P.lista || P.estado) ? (
        <section className="su-vd su-s" aria-labelledby="sptt2"><div className="an">
          <div className="su-tt"><h2 className="gr" id="sptt2">Tus pedidos</h2></div>
          {P.lista && P.lista.length ? (
            <ul className="spt-r">{P.lista.map((p) => {
              const e = ESTADO[p.estado || ''] || [p.estado, ''];
              return <li key={p.id}><div><b>{NOMBRE_TIPO[p.tipo] || 'Un pedido'}</b>{p.nota ? <small>{p.nota}</small> : null}</div><em className={e[1] || undefined}>{e[0]}</em></li>;
            })}</ul>
          ) : null}
          {P.lista && !P.lista.length && !P.estado ? <p className="spt-v">Todavía no mandaste ninguno. Cuando mandes uno, aquí ves en qué va.</p> : null}
          {P.estado === 'carga' && !P.lista ? <p className="spt-v" role="status">Buscando tus pedidos</p> : null}
          {P.estado === 'entrar' ? <p className="spt-v">Tu sesión se cerró. <button type="button" className="lk" onClick={() => { if (W.urlLogin) location.href = W.urlLogin('s'); }}>Entrar de nuevo</button></p> : null}
          {P.estado === 'falla' ? <p className="spt-v">Ahora no se pudieron traer{P.lista ? ' los últimos cambios' : ''}. <button type="button" className="lk" onClick={P.pedir}>Probar de nuevo</button></p> : null}
        </div></section>
      ) : null}
      <section className="su-n su-s" aria-label="Otras formas de pedir ayuda"><div className="an spt-u">
        <div><h2 className="gr">Pregúntale a ULAYA</h2><p>Es nuestra asistente. Contesta al momento cómo competir, cuándo hay eventos y qué da cada cosa.</p>
          <button type="button" className="bt n" onClick={() => W.dispatchEvent(new Event('lg:ulaya'))}>Preguntarle</button></div>
        <div><h2 className="gr">¿Quieres aprender algo?</h2><p>La Guía explica las tarjetas, los puntos y los rangos con dibujos.</p>
          <button type="button" className="bt n k" onClick={() => ir('guia')}>Abrir la Guía</button></div>
      </div></section>
    </>
  );
}

export default function Sueltas({ liga, ruta, ir }) {
  usarCss('n-sueltas', css);
  return <main className="su"><Soporte liga={liga} ruta={ruta} ir={ir} /></main>;
}
