// ⚙️ AJUSTES, calcado de la maqueta: el buscador, los cuatro bloques con lo tuyo a la vista (Tú, Tu gente, La página, Tu cuenta)
// y los cuadros del bloque elegido, en dos columnas parejas; en el teléfono, una lista corta que se abre en el mismo sitio.
//
// 🔑 LO QUE GUARDA CADA AJUSTE ES LO DE HOY: tu frase (`guardarPerfilMio`), tus redes (`REDES` + `cuentaRedes()`), tus fondos
// (`ponerFondoLugar`), tus videos (`mis-videos`), tu servidor, tu crew (`accionCrew`), los avisos (la campana, el hilo y los 15 minutos)
// y la privacidad (`mi-foto`, `mis-batallas`, `cm-mio`, `muro-mio`). Lo que es una lista o un trámite se abre en una ventana con la
// pieza de hoy (`Parte` de web/src/cuenta.jsx). Lo de este dispositivo vive en `lg:ajustes` y en `lg:ajx` (../ajustes_nueva.js).
//
// Retos y duplas, Bloqueados, los avisos por tipo, quién te comenta y tus dispositivos: ./cuenta_gustos.jsx.
// ⚠️ De la maqueta NO se dibuja «Mostrar cuando estoy rapeando»: «¿Quién rapea ahora?» cuenta cuántos hay y nunca dice quiénes.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Parte } from '../../cuenta.jsx';
import { ParteBuzon } from '../../buzon_ajuste.jsx';
import { limpio, siglaDe, utc } from '../../liga.js';
import { accionCrew, crewDe, errorCrew, useCrews } from '../../crews.js';
import { eleccion, fondoOpcion, ponerFondoLugar, useFondos } from '../../fondos.js';
import { FRASE_MAX, errorPerfilTx, guardarPerfilMio, usePerfilExtra } from '../../perfil_extra.js';
import { useCampana, usePerfiles } from '../../piezas.jsx';
import { usePase } from '../../pase.js';
import { Bandera, Cara, Escudo, Foto, escena } from '../piezas.jsx';
import { FONDOS, ponAjx, tono, useAjx } from '../ajustes_nueva.js';
import { PRUEBA_DIAS, abrirPremium, estadoPrueba } from '../premium.jsx';
import { Ventana } from '../ventana.jsx';
import { VentanaInstalar, VentanaPais, VentanaRecuperar } from '../ventanas_cuenta.jsx';
import { FilaEstilos } from './estilos_ventana.jsx';
import { abrirTemas, temaPuesto, useExtras } from '../extras.js';
import { Muestra, mios, nomTema } from '../temas_piezas.jsx';
import { EscudoCrew } from './comunidad_util.jsx';
import { armarCal, hacerEstado, tituloDe } from './eventos_util.jsx';
import { EJEMPLOS, buscador } from './cuenta_buscar.js';
import { gpsGuardado, guardarGps, hoyET, sin } from './plazas_util.jsx';
import { AvisosPorTipo, BajarDatos, Bloqueados, Dispositivos, QuienComenta, RetosYDuplas, cuantos, resReta, useAnotado, useGustos } from './cuenta_gustos.jsx';
import cssHoy from './cuenta_hoy.css?inline';
import { cambiarIdioma, enIngles } from '../../idioma.js';
import { Hoy, W, ajustes, guardarAjustes, leer, llano, salir, useCuentaEst } from './cuenta_util.jsx';

const CSS_HOY = ['n-cuenta-hoy', cssHoy];
/** Lo que dice el botón que abre la ventana de Premium: la prueba sólo si todavía puedes pedirla */
const conPrueba = (dc) => (estadoPrueba(dc, W.PASE) === 'puede' ? 'Probar ' + PRUEBA_DIAS + ' días gratis' : 'Ver Premium');

// ── las piezas ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const Sw = ({ t, d, v, alCambiar, quieto }) => (
  <label className="zsw"><span><b>{t}</b>{d ? <small>{d}</small> : null}</span><input type="checkbox" role="switch" checked={!!v} disabled={!!quieto} onChange={(e) => alCambiar(e.target.checked)} /></label>
);
let N_OP = 0;
function Op({ t, ops, v, alCambiar, cls, quieto }) {
  const [nombre] = useState(() => 'aj' + (++N_OP));
  return (
    <fieldset className={'zra2' + (cls ? ' ' + cls : '')} disabled={!!quieto}><legend>{t}</legend>
      {ops.map(([val, n, extra, estilo]) => <label key={String(val)}><input type="radio" name={nombre} checked={v === val} onChange={() => alCambiar(val)} /><span style={estilo}>{extra || null}{n}</span></label>)}
    </fieldset>
  );
}
const Ir = ({ t, d, href, onClick, pel }) => (href
  ? <a className={'zro' + (pel ? ' pel' : '')} href={href}><b>{t}</b>{d ? <small>{d}</small> : null}</a>
  : <button type="button" className={'zro' + (pel ? ' pel' : '')} onClick={onClick}><b>{t}</b>{d ? <small>{d}</small> : null}</button>);
/** Una fila con su campo y su botón. `alMandar(texto)` contesta qué decir (o una promesa) */
function Ca({ t, ph, b, v = '', max, tipo, alMandar, fijo }) {
  const [x, setX] = useState(v);
  const [toco, setToco] = useState(false);
  const [m, setM] = useState('');
  const [va, setVa] = useState(false);
  useEffect(() => { if (!toco) setX(v); }, [v]); // eslint-disable-line react-hooks/exhaustive-deps
  const manda = (e) => {
    e.preventDefault();
    if (va) return;
    setVa(true); setM('');
    Promise.resolve(alMandar(x.trim())).then((r) => { setM(r || ''); setToco(false); }).catch(() => setM('No se pudo. Prueba de nuevo.')).then(() => setVa(false));
  };
  return <form className="zfr2" onSubmit={manda}><label>{t}<input type={tipo || 'text'} placeholder={ph} value={fijo ? v : x} maxLength={max} readOnly={fijo} autoComplete="off" onChange={(e) => { setX(e.target.value); setToco(true); }} /></label><button className="env2" disabled={va}>{va ? 'Un momento' : b}</button><p role="status">{m}</p></form>;
}

// ── Tú ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────
const REDES = [['instagram', 'Instagram', '@tuusuario'], ['youtube', 'YouTube', 'youtube.com/@tucanal'], ['tiktok', 'TikTok', '@tuusuario'], ['spotify', 'Tu música', 'Tu cuenta de Spotify']];
// la bandera, con la imagen del sitio: Windows no dibuja las de emoji
const conBanderas = (t) => String(t || '').split(/([\u{1F1E6}-\u{1F1FF}]{2})/u).map((x, i) => (i % 2 ? <Bandera key={i} cc={[...x].map((c) => String.fromCharCode(c.codePointAt(0) - 0x1F1E6 + 97)).join('')} /> : x));
/** Cómo va tu nombre en los servidores de la Liga: los seis estilos de `/apodo` (`/api/avisos/apodo`), armados con TUS piezas por el Worker */
function Apodo() {
  const [est, setEst] = useState(null);
  const [va, setVa] = useState(0);
  const pide = (estilo) => {
    if (typeof W.conCuenta !== 'function') return;
    setVa(estilo || 0);
    W.conCuenta('/api/avisos/apodo', estilo ? { estilo } : {}).then((j) => { setVa(0); if (j) setEst(j.status === 200 ? j : { error: j.error || 'mal' }); }).catch(() => { setVa(0); setEst((x) => x || { error: 'red' }); });
  };
  useEffect(() => { pide(0); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!est || est.error || !(est.estilos || []).length) return null;
  const rige = va || est.estilo || est.defecto;
  const L = est.estilos.map((x) => [x.n, <>{conBanderas(x.sale || x.ej)}{x.falta ? ' (te falta esa pieza)' : ''}</>]);
  return <><Op t="Tu nombre en los servidores" cls="aj-ap" ops={L} v={rige} alCambiar={pide} quieto={!!va} /><p>Vale para todos los servidores de la Liga. Cambia en la próxima vuelta del bot.</p></>;
}
function NombreYRedes({ k, nombre, ir, est }) {
  const ex = usePerfilExtra(k), R = est.REDES, hay = !!(R && est.token && !R.error);
  const ya = (hay && R.guardadas) || [];
  const red = ([id, t, ph]) => {
    const mia = hay ? (R.publicas || []).find((r) => r.t === id) : null, puesta = mia && ya.some((r) => r.t === id && r.n === mia.n);
    const ids = ya.map((r) => r.t + ':' + r.n);
    const manda = () => {
      if (!hay) { if (W.urlLogin) location.href = W.urlLogin(true); return ''; }
      if (!mia) return 'No la encontré. En los ajustes de tu cuenta, en Conexiones, conéctala con «Mostrar en el perfil» y vuelve.';
      const uno = id + ':' + mia.n;
      return W.cuentaRedes ? W.cuentaRedes(puesta ? ids.filter((x) => x !== uno) : ids.concat([uno])).then((m) => m || 'Guardado.') : '';
    };
    return <Ca key={id} t={t} ph={ph} v={mia ? mia.n : ''} b={puesta ? 'Quitar' : 'Agregar'} fijo alMandar={manda} />;
  };
  const frase = (x) => {
    const l = x.replace(/\s+/g, ' ').trim();
    if (/[<>@]/.test(l) || /(https?:|www\.|discord\.gg|\.(com|gg|net|org|ly|io)\b)/i.test(l)) return 'Sin enlaces ni menciones.';
    return guardarPerfilMio({ frase: l }).then((j) => (j.error ? errorPerfilTx(j.error) : j.frase ? 'Guardada. Ya sale en tu perfil.' : 'Listo: quitaste tu frase.'));
  };
  return (
    <><Ca t="Tu nombre en la Liga" v={nombre} b="Cambiar" fijo alMandar={() => { ir('tienda/aka'); }} />
      <Ca t={'Tu frase, hasta ' + FRASE_MAX + ' letras'} ph="Algo tuyo, sin enlaces" v={(ex && ex.fr) || ''} max={FRASE_MAX} b="Guardar" alMandar={frase} />
      {REDES.map(red)}
      <Apodo /></>
  );
}
function TusFondos({ liga, k, abrir, prem }) {
  const fondos = useFondos(), fo = fondos ? fondos[k] : null, yo = liga.yo || {};
  const [msg, setMsg] = useState('');
  const q = { cc: yo.cc, sv: yo.sv, cw: liga.crewDe ? liga.crewDe(liga.T[k] || yo) : null };
  const ops = (auto) => [['auto', auto], ['bandera', 'Tu bandera'], ['servidor', 'Tu servidor'], ['crew', 'Tu crew'], ['mia', 'Tu imagen']].filter(([v]) => v === 'auto' || !!fondoOpcion(fo, v, q));
  const lee = (l) => (fo && fo[3] && fo[3][l]) || 'auto';
  const pon = (l) => (v) => { setMsg(''); ponerFondoLugar(k, l, v).catch(() => setMsg('No se pudo guardar. Prueba de nuevo.')); };
  if (!fondos) return <p role="status">Cargando…</p>;
  return (
    <><p>Esto sí lo ven los demás.</p>
      <Op t="En tu perfil" ops={ops('El de la Liga')} v={lee('perfil')} alCambiar={pon('perfil')} />
      <Op t="Cuando te toca batalla" ops={ops('Automático')} v={lee('vs')} alCambiar={pon('vs')} />
      {msg ? <p role="alert">{msg}</p> : null}
      <Ir t="Subir o cambiar tu imagen" d={prem ? 'Pasa por una revisión antes de verse' : 'Es de Premium, desde el nivel 5 del Pase'} onClick={() => (prem ? abrir('fondo') : abrirPremium())} /></>
  );
}
const VID_ERR = { sin_verificar: 'Sólo los verificados pueden sumar videos.', link: 'Ese enlace no parece de YouTube. Revísalo.', muchos: 'Ya mandaste cinco hoy: prueba mañana.', espera: 'Tienes diez esperando: espera a que se revisen.', ya: 'Ese ya lo mandaste.', sin_sesion: 'Tu sesión venció: entra de nuevo.' };
function TusVideos({ abrir }) {
  const manda = (url) => (!url ? 'Pega un enlace de YouTube.' : fetch('/api/avisos/mis-videos', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ accion: 'pedir', url }) })
    .then((r) => r.json().catch(() => ({})).then((j) => (r.ok ? 'Recibido. Se revisa en la próxima media hora.' : VID_ERR[j.error] || 'No se pudo. Prueba de nuevo.'))));
  return <><Ca t="Agrega una batalla tuya" ph="Enlace de YouTube" b="Mandar el video" alMandar={manda} /><Ir t="Los que ya mandaste" d="Mira cómo quedó cada uno" onClick={() => abrir('perfil')} /><Ir t="Un video no es mío" d="Dínoslo y lo quitamos" href="#/soporte" /></>;
}

/** Tu ciudad: se busca entre las que tienen plazas y queda en este dispositivo. Prender el aviso (Premium) sí manda el punto, redondeado */
function TuCiudad({ prem }) {
  const [g, setG] = useState(gpsGuardado);
  const [av, setAv] = useState(null);
  const [msg, setMsg] = useState('');
  const manda = (c) => fetch('/api/plazas/aviso', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(c) }).then((r) => r.json().catch(() => ({})));
  useEffect(() => { let vivo = true; manda({ accion: 'ver' }).then((j) => { if (vivo && j && j.ok) setAv(!!j.on); }).catch(() => {}); return () => { vivo = false; }; }, []);
  const guarda = (x) => {
    const t = sin(x);
    if (!t) { guardarGps(null); setG(null); return 'Listo: ya no hay ninguna guardada.'; }
    return fetch('/api/plazas', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : Promise.reject(new Error('red')))).then((d) => {
      const P = ((d && d.plazas) || []).filter((p) => p.ci && Number.isFinite(Number(p.lat)));
      const p = P.find((y) => sin(y.ci) === t) || P.find((y) => sin(y.ci).startsWith(t));
      if (!p) return 'No encontré plazas ahí. Prueba con la ciudad grande más cercana.';
      guardarGps({ lat: Math.round(p.lat * 100) / 100, lng: Math.round(p.lng * 100) / 100, mano: true, nom: p.ci });
      setG(gpsGuardado());
      return 'Guardada: ' + p.ci + '. Plazas ya empieza por ahí.';
    });
  };
  const avisa = (si) => {
    setMsg('');
    if (si && !prem) { abrirPremium(); return; }
    if (si && !g) { setMsg('Primero guarda tu ciudad.'); return; }
    manda(si ? { accion: 'si', lat: g.lat, lng: g.lng } : { accion: 'no' }).then((j) => { if (j && j.ok) setAv(!!j.on); else setMsg('No se pudo. Prueba de nuevo.'); }).catch(() => setMsg('No se pudo. Prueba de nuevo.'));
  };
  return (
    <><p>Para enseñarte primero las plazas que te quedan cerca. Nadie más la ve.</p>
      <Ca t="Ciudad" ph="Escribe tu ciudad" b="Guardar" v={(g && g.nom) || ''} max={60} alMandar={guarda} />
      <Sw t="Avisarme de plazas cerca" d={prem ? 'Cuando se arme una en tu ciudad' : 'Cuando se arme una en tu ciudad. Es de Premium'} v={av} alCambiar={avisa} />
      <p role="status">{msg}</p></>
  );
}

// ── Tu gente ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
function TuServidor({ liga, k, sv, abrir }) {
  const E = usePerfiles(), P = E && E.p && E.p[k];
  const ev = ((P && P.ev) || []).filter((x) => ((E.e || {})[x[0]] || [])[1] === sv), gan = ev.filter((x) => x[1] === 'Campeón').length;
  return (
    <>{sv ? <div className="zsa2"><Escudo sv={sv} t={72} /><p><b>{limpio(((liga.svs || {})[sv] || {}).nombre || sv)}</b>{ev.length ? 'Tu tarjeta de Servidor mide lo que haces ahí: ' + ev.length + (ev.length === 1 ? ' evento' : ' eventos') + (gan ? ', ' + gan + (gan === 1 ? ' título' : ' títulos') : '') + '.' : 'El que representas en la Liga.'}</p></div> : null}
      <p>{sv ? 'Si lo cambias, queda fijo hasta la temporada que viene.' : 'Elige el que representas: queda fijo hasta la temporada que viene.'} También puedes no tener ninguno.</p>
      <Ir t={sv ? 'Cambiar de servidor' : 'Elegir mi servidor'} d="Te preguntamos antes de confirmar" onClick={() => abrir('servidor')} /></>
  );
}
function TuCrew({ liga, k, ir, abrir, cr }) {
  const { mia } = useCrews();
  const [msg, setMsg] = useState('');
  const [seguro, setSeguro] = useState(false);
  const c = crewDe(k), M = mia && mia.crew ? mia : null;
  if (!c || !c.c) return <><p>Todavía no tienes crew. Una crew suma junta cada semana.</p><Ir t="Buscar una crew" d="Las que reciben gente ahora" href="#/crews" /><Ir t="Mis invitaciones" d="Lo que espera tu respuesta" onClick={() => abrir('crew')} /></>;
  const G = (c.c.gente || []).filter((x) => x[0] !== k), jefe = G.find((x) => x[1] === 'lider'), nom = (x) => limpio(liga.nombreDe(x[0])) + (x === jefe ? ', que manda,' : '');
  const otros = (jefe ? [jefe, ...G.filter((x) => x !== jefe)] : G).slice(0, 2).map(nom).filter(Boolean), mas = G.length - otros.length;
  const hace = (d, bien) => accionCrew(d).then((j) => { setMsg(j && j.ok ? bien : errorCrew(j)); setSeguro(false); }).catch(() => setMsg('No se pudo. Prueba de nuevo.'));
  return (
    <><div className="zsa2"><EscudoCrew logo={(cr && cr.logo) || c.c.logo} nombre={limpio(c.c.nombre)} sigla={c.c.sigla} /><p><b>{limpio(c.c.nombre)}</b>{otros.length ? ('Con ' + otros.join(mas > 0 ? ' ' : ' y ') + (mas > 0 ? ' y ' + mas + ' más' : '') + '.').replace(',.', '.') : 'Tu crew.'}</p></div>
      <Ir t="Ver la crew" d="Su semana y sus puntos" onClick={() => ir('crew/' + encodeURIComponent(c.c.id))} />
      {M ? <Sw t="Recibir invitaciones de otras crews" v={M.recibe !== false} alCambiar={(x) => hace({ accion: 'pref_inv', si: x }, x ? 'Vas a recibir invitaciones.' : 'Ya no recibes invitaciones de otras crews.')} /> : null}
      {M && M.rol !== 'lider' ? <Ir pel t={seguro ? 'Sí, salir de ' + limpio(c.c.nombre) : 'Salir de la crew'} d={seguro ? 'Por 7 días no te puedes cambiar de nuevo. Toca otra vez para confirmar' : 'Te preguntamos antes'} onClick={() => (seguro ? hace({ accion: 'salir' }, 'Listo: ya no estás en esa crew.') : setSeguro(true))} />
        : M ? <Ir t="Manejar la crew" d="Tú mandas: la gente, la portada y las reglas" onClick={() => abrir('crew')} /> : null}
      <p role="status">{msg}</p></>
  );
}

// ── La página ────────────────────────────────────────────────────────────────────────────────────────────────────────────
const TONOS_M = [-1, 27, 48, 75, 145, 232, 262, 300, 330], TONOS_V = [-1, 27, 55, 90, 130, 205, 255, 295, 345];
const NOM_T = ['El de la Liga', 'Rojo', 'Naranja', 'Dorado', 'Verde', 'Celeste', 'Azul', 'Violeta', 'Rosa'];
const RUEDA = (k) => [...Array(13).keys()].map((i) => tono((i * 30) % 360, k)).join();
function Tonos({ t, k, L, v, pon }) {
  return (
    <fieldset className="zra2 mia-d"><legend>{t}</legend>
      {L.map((h, i) => <label key={h} title={NOM_T[i]}><input type="radio" name={'mia' + k} checked={v === h} onChange={() => pon(h)} /><span style={{ background: tono(h, k) }}><em className="ocu">{NOM_T[i]}</em></span></label>)}
      <div className="mia-s"><label htmlFor={'mia-' + k}>Tu tono exacto</label><input type="range" id={'mia-' + k} min="0" max="359" value={typeof v === 'string' || v < 0 ? (k === 'm' ? 0 : 178) : v} style={{ '--g': RUEDA(k) }} onChange={(e) => pon(Number(e.target.value))} /></div>
    </fieldset>
  );
}
function Personaliza({ liga, prem, dc }) {
  const X = useAjx();
  // sin Premium se prueba en el ejemplo: no se guarda ni cambia la página
  const [pru, setPru] = useState({});
  const E = prem ? X : Object.assign({}, X, pru);
  const m = E.m == null ? -1 : E.m, v = E.v == null ? -1 : E.v, f = E.f || 0;
  const pon = (c) => { if (prem) ponAjx(c); else setPru((p) => Object.assign({}, p, c)); };
  const Ex = useExtras(dc);
  const esc = (n) => liga.d.r2 + '/web/' + n + '.webp';
  const p = liga.yo || {}, P = (usePerfiles() || {}).p, D = P && P[p.k], du = (D && D.du) || [], gan = du.filter((x) => x[2]).length;
  const cal = armarCal(liga), est = hacerEstado(liga), px = cal.filter((c) => est(c) === 'vivo' || est(c) === 'prox').sort((a, b) => utc(est.cuando(a)) - utc(est.cuando(b)))[0];
  return (
    <><p>Sólo cambia para ti. Lo que ven los demás se elige en Tus fondos y en tu Inventario.</p><div className="mia"><div className="mia-o">
      <fieldset className="zra2 mia-te"><legend>Tu tema</legend><p className="mia-t0">La Liga y el del servidor que representas son gratis. Los demás, 4.000 Puntos de Tienda una vez.</p>
        <div className="mia-g"><div className="tm-g">{mios(liga, Ex).map((id) => <Muestra key={id || 'liga'} liga={liga} id={id} E={Ex} />)}</div></div><button type="button" className="bt k n" onClick={() => abrirTemas()}>Ver los 27 temas</button></fieldset>
      <h4 className="mia-h pr"><img src={esc('k-insignia-premium')} alt="" />Con Premium</h4>
      <Tonos t="Color principal" k="m" L={TONOS_M} v={m} pon={(h) => pon({ m: h < 0 ? undefined : h, tsv: undefined })} />
      <Tonos t="Color de apoyo" k="v" L={TONOS_V} v={v} pon={(h) => pon({ v: h < 0 ? undefined : h, tsv: undefined })} />
      <fieldset className="zra2 mia-f"><legend>Fondo de la página</legend>{FONDOS.map(([n, i], j) => <label key={n}><input type="radio" name="miaf" checked={f === j} onChange={() => pon({ f: j || undefined })} /><span style={i ? { backgroundImage: 'linear-gradient(rgba(0,0,0,.05),rgba(0,0,0,.8)),url("' + esc(i) + '")' } : undefined}>{n}</span></label>)}</fieldset></div>
      <div className="mia-q"><h4>Así la ves tú</h4>
        <div className="mia-p" style={{ '--pm': tono(m, 'm'), '--pv': tono(v, 'v'), '--pt': '#f6f6f6', '--pk': '#17171c', '--pf': FONDOS[f][1] ? 'linear-gradient(rgba(5,5,8,.72),rgba(5,5,8,.86)),url("' + esc(FONDOS[f][1]) + '") center/cover' : 'linear-gradient(rgba(5,5,8,.5),rgba(5,5,8,.86)),url("' + escena(liga, 'escena') + '") center/cover' }}>
          <div className="mia-c"><img src="/ul-blanco.png" alt="" /><b>Under Legends</b><i /><i /><u /></div>
          <div className="mia-l"><small>{px ? mayus(liga.dia(est.cuando(px))) : 'Hoy'}</small><strong className="gr">{px ? tituloDe(liga, px, true) : 'Tu próximo evento'}</strong><p><span className="mia-1">Unirme</span><span className="mia-2">Ver la llave</span></p></div>
          <div className="mia-t"><div><b className="gr">{p.pos || '1'}</b>Tu puesto</div><div><b className="gr">{du.length ? Math.round((100 * gan) / du.length) : 50}%</b>Duelos ganados</div><div className="mia-x"><b className="gr">3</b>Premios</div></div></div>
        <div className="mia-n" role="status">{prem ? 'Elige el tono que quieras: la página ajusta la luz para que la letra siempre se lea.' : Object.keys(pru).length ? <><b>Lo estás probando.</b> Con Premium se queda puesto en toda la página.<button type="button" className="bt n" onClick={abrirPremium}>{conPrueba(dc)}</button></> : 'Con Premium eliges tus propios colores y el fondo. Tócalos y mira cómo te quedaría.'}</div>
        <button type="button" className="bt k n" onClick={() => { setPru({}); ponAjx({ m: undefined, v: undefined, f: undefined, tsv: undefined }); }}>Volver al de la Liga</button></div></div></>
  );
}
function TuLobby() {
  const X = useAjx();
  return (
    <><Op t="Lo primero que ves" v={X.pri || ''} alCambiar={(x) => ponAjx({ pri: x })} ops={[['', 'Tu tarjeta'], ['ev', 'Eventos de hoy'], ['ah', 'Quién rapea ahora']]} />
      <Sw t="Videos y cortos" v={!X.sinvid} alCambiar={(x) => ponAjx({ sinvid: !x })} /><Sw t="Publicaciones de la gente" v={!X.sinpub} alCambiar={(x) => ponAjx({ sinpub: !x })} /><Sw t="Plazas cerca" v={!X.sinplz} alCambiar={(x) => ponAjx({ sinplz: !x })} /><Sw t="Busca rival" v={!X.sinbus} alCambiar={(x) => ponAjx({ sinbus: !x })} />
      <p className="ajp">Tu batalla de hoy y los avisos importantes salen siempre.</p></>
  );
}
/** El hilo de avisos, con la forma de aquí (la pieza de hoy pide una `Caja` para dibujarse) */
const Caja = ({ d, children }) => <div className="zhy">{children}{d ? <small>{d}</small> : null}</div>;
function Avisos({ camp, svs, dc, gu, an }) {
  const on = camp ? !!camp.activa : !!leer('campana:activada', false), irEv = () => { location.hash = '#/eventos/avisos'; };
  const cuales = on ? (svs.length ? svs.map(siglaDe).join(', ') : 'De todos los servidores') : 'Al minuto de que un servidor anuncia uno';
  return (
    <><h4 className="ajg">De qué te avisamos</h4>
      {dc ? <AvisosPorTipo G={gu[0]} pon={gu[1]} Op={Op} Sw={Sw} eventos={on} svs={cuales} irEventos={irEv} anotado={an[0]} ponAnotado={an[1]} />
        : <Ir t={on ? 'Eventos nuevos de tus servidores' : 'Prender los avisos aquí'} d={cuales + (on ? '. Toca para cambiarlos' : '')} href="#/eventos/avisos" />}
      <ParteBuzon Caja={Caja} dc={dc} /></>
  );
}
const LETRAS = [[0, 'Normal', 26], [1, 'Grande', 36], [2, 'Muy grande', 48]];
function Accesibilidad() {
  const X = useAjx(), aj = ajustes();
  const pon = (k) => (x) => guardarAjustes({ [k]: x || undefined });
  const ax = (k) => (x) => ponAjx({ [k]: x });
  return (
    <><h4 className="ajg">Ver</h4>
      <Op t="Tamaño de la letra" cls="ajm ajl" v={aj.letra || 0} alCambiar={pon('letra')} ops={LETRAS.map(([val, n, z]) => [val, n, <i key="i" style={{ '--z': z + 'px' }} data-n="Aa" aria-hidden="true" />])} />
      <Sw t="Letra más fácil de leer" d="Más ancha, más separada y sin títulos apretados" v={X.ancha} alCambiar={ax('ancha')} />
      <Sw t="Más contraste" d="Letras y bordes más marcados" v={aj.alto} alCambiar={pon('alto')} />
      <Sw t="Colores para daltonismo" d="Verde y rojo pasan a azul y naranja" v={aj.dalt} alCambiar={pon('dalt')} />
      <Sw t="Sin imágenes detrás de la letra" d="El texto queda sobre un color liso" v={X.liso} alCambiar={ax('liso')} />
      <Sw t="Subrayar los enlaces" v={X.sub} alCambiar={ax('sub')} />
      <h4 className="ajg">Moverse y tocar</h4>
      <Sw t="Menos animaciones" d="Quita las transiciones y lo que se mueve solo" v={aj.calma} alCambiar={pon('calma')} />
      <Sw t="Botones más grandes" d="Más fáciles de tocar" v={X.grande} alCambiar={ax('grande')} />
      <Sw t="Esconder los círculos flotantes" d="La radio y los premios dejan de flotar" v={X.sinflo} alCambiar={ax('sinflo')} />
      <h4 className="ajg">Oír</h4>
      <Sw t="Que nada suene solo" d="Ni la radio ni los videos" v={X.callado} alCambiar={ax('callado')} />
      <Sw t="Subtítulos en los videos" d="Cuando el video los tenga" v={X.cc} alCambiar={ax('cc')} /></>
  );
}
function Radio() {
  const X = useAjx(), aj = ajustes();
  return (
    <><Op t="Radio" v={X.noradio ? 'no' : 'si'} alCambiar={(x) => ponAjx({ noradio: x === 'no', lado: undefined })} ops={[['si', 'Prendida'], ['no', 'Apagada']]} />
      <Op t="Canal al abrir" v={X.canal || 0} alCambiar={(x) => ponAjx({ canal: x || undefined })} ops={[[0, 'Temas'], [1, 'Beats'], [2, 'Rimas']]} />
      <Op t="Volumen al empezar" v={X.vol || 30} alCambiar={(x) => ponAjx({ vol: x === 30 ? undefined : x })} ops={[[30, 'Bajito'], [50, 'A la mitad'], [80, 'Alto']]} />
      <Sw t="Sonidos" d="El de la entrada, los botones, los Drops y la ruleta" v={!aj.mudo} alCambiar={(x) => guardarAjustes({ mudo: x ? undefined : true })} /></>
  );
}
function VideosYDatos() {
  const X = useAjx();
  return (
    <><Op t="Que los videos empiecen solos" v={X.solos || 'wifi'} alCambiar={(x) => ponAjx({ solos: x === 'wifi' ? undefined : x })} ops={[['si', 'Siempre'], ['wifi', 'Con wifi'], ['no', 'Nunca']]} />
      <Sw t="Gastar menos internet" d="Sin imágenes ni videos de fondo" v={X.datos} alCambiar={(x) => ponAjx({ datos: x })} /></>
  );
}
function IdiomaYHora() {
  const aj = ajustes(), zonas = W.ZONAS || [];
  const [ver, setVer] = useState(!!aj.tz);
  return (
    <><Op t="Idioma" v={enIngles() ? 'en' : 'es'} alCambiar={(x) => { if ((x === 'en') !== enIngles()) cambiarIdioma(x); }} ops={[['es', 'Español'], ['en', 'English']]} />
      <Op t="Reloj" v={aj.h12 === false ? 24 : 12} alCambiar={(x) => guardarAjustes({ h12: x === 12 ? undefined : false })} ops={[[12, '12 horas'], [24, '24 horas']]} />
      {zonas.length ? (ver ? <div className="ct-sel"><label htmlFor="ct-zona">Zona de las horas</label><select id="ct-zona" value={aj.tz || ''} onChange={(e) => guardarAjustes({ tz: e.target.value || undefined })}>{zonas.map(([val, n]) => <option key={n} value={val}>{n}</option>)}</select></div>
        : <Ir t="Elegir otra zona" d="Tomamos la de tu teléfono o computadora" onClick={() => setVer(true)} />) : null}</>
  );
}

// ── Tu cuenta ────────────────────────────────────────────────────────────────────────────────────────────────────────────
/** Un interruptor que vive en el servidor: se lee al abrir y se guarda al tocarlo */
function useRemoto(dc, ruta, lee) {
  const [st, setSt] = useState(null);
  const id = dc && dc.id;
  useEffect(() => {
    let vivo = true;
    if (dc && W.conCuenta) Promise.resolve(W.conCuenta(ruta, {})).then((j) => { if (vivo && j) setSt(j); }).catch(() => {});
    return () => { vivo = false; };
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const pon = (c) => Promise.resolve(W.conCuenta(ruta, c, 's')).then((j) => { if (j && j.ok) { setSt(j); return ''; } return j && j.error === 'espera' ? 'Ya lo cambiaste muchas veces hoy: prueba mañana.' : 'No se pudo. Prueba de nuevo.'; }).catch(() => 'No se pudo. Prueba de nuevo.');
  return [st && st.ok ? lee(st) : null, pon];
}
function Privacidad({ dc, est, abrir, gu }) {
  const id = dc && dc.id;
  useEffect(() => { if (id) { if (W.pedirMiFoto) W.pedirMiFoto(); if (W.pedirMisBatallas) W.pedirMisBatallas(); } }, [id]);
  const [cara, ponCara] = useRemoto(dc, '/api/avisos/cm-mio', (s) => s.estado !== 'no');
  const [publ, ponPubl] = useRemoto(dc, '/api/avisos/muro-mio', (s) => s.publica !== false);
  const [msg, setMsg] = useState('');
  const F = est.MIFOTO, B = est.MIBATS, e = est.MIFOTO_EST || {}, b = est.MIBATS_EST || {};
  const dice = (p) => p.then(setMsg);
  return (
    <>{B && !B.error ? <Sw t="No publicar mis batallas" d="Algunas salen en YouTube, Instagram y otras redes. Si lo enciendes, las tuyas no, y en la página sólo las oyen tú y tus rivales" v={B.no} quieto={b.va} alCambiar={(x) => { if (W.cuentaMisBatallas) W.cuentaMisBatallas(x); }} /> : null}
      <p className="zbat">Basta con que lo pida uno de los que rapearon, y vale desde que lo enciendes. Tus puntos cuentan igual. ¿Ya hay un video tuyo? <a className="lk" href="#/soporte">Escríbenos y lo sacamos</a></p>
      {F && !F.error ? <Sw t="Ocultar mi foto" d={F.mods ? 'La quitó el equipo de la Liga. Si fue un error, escríbenos' : 'Tus tarjetas salen con una silueta. Tarda unos minutos en verse'} v={F.oculta} quieto={!!F.mods || e.va} alCambiar={(x) => { if (W.cuentaMiFoto) W.cuentaMiFoto(x); }} /> : null}
      {F && F.video ? <Sw t="Usar una foto mía en los videos" d="Si lo apagas, los videos no usan la foto que te haya puesto la Liga" v={!F.video.no} quieto={e.va} alCambiar={(x) => { if (W.cuentaMiFoto) W.cuentaMiFoto(undefined, x); }} /> : null}
      {cara != null ? <Sw t="Dejar que la Liga comente con mi foto" d="Sales con la etiqueta «simulado». Si lo apagas, no apareces en ninguno" v={cara} alCambiar={(x) => dice(ponCara({ quiero: x }))} /> : null}
      {publ != null ? <Sw t="Publicar lo mío solo" d="Cuando ganas, subes o cazas a alguien" v={publ} alCambiar={(x) => dice(ponPubl({ publicar: x }))} /> : null}
      <QuienComenta G={gu[0]} pon={gu[1]} Op={Op} />
      <p role="status">{e.error || b.error || msg}</p>
      <BajarDatos Ir={Ir} />
      <Ir t="Mis datos" d="Qué guarda la Liga de ti y cómo borrarlo" href="/privacidad" /></>
  );
}
function Seguridad({ gu }) {
  const [seguro, setSeguro] = useState(false);
  return (
    <><Dispositivos G={gu[0]} pon={gu[1]} Sw={Sw} Ir={Ir} />
      <Ir t="Cerrar mi cuenta aquí" d="Vuelves a entrar cuando quieras" onClick={salir} />
      <Ir t={seguro ? 'Sí, olvidar este dispositivo' : 'Olvidar este dispositivo'} d={seguro ? 'Toca otra vez para confirmar' : 'Borra de aquí quién eres, tus ajustes y tus avisos. Tu cuenta no se toca'} onClick={() => { if (seguro && W.cuentaOlvidarTodo) W.cuentaOlvidarTodo(); else setSeguro(true); }} />
      <Ir pel t="Borrar mi cuenta" d="Borra tus tarjetas, tu foto y todo lo tuyo. No se puede deshacer" href="/privacidad" /></>
  );
}
const EST_P = { '': 'En revisión', si: 'Aprobado', hecho: 'Resuelto', no: 'No se aprobó', no_pude: 'Falta un paso' };
function Soporte({ ped, abrir, ir }) {
  const p = (ped || []).find((x) => !x.estado) || (ped || [])[0];
  return (
    <>{p ? <div className="ajs"><p><b>{EST_P[p.estado || ''] || 'En revisión'}</b>Lo último que pediste</p></div> : null}
      <Ir t="Pedir ayuda" d="Un resultado, un premio, tu país o un video" onClick={() => ir('soporte')} />
      <Ir t="Cambiar de país" d="Lo revisa el equipo" onClick={() => abrir('pais')} /><Ir t="Recuperar una cuenta de antes" d="Tu historial pasa a esta" onClick={() => abrir('recuperar')} />
      <Ir t="Cómo funciona la Liga" d="La guía completa" href="#/guia" /><Ir t="Volver a ver la introducción" d="Desde el principio" href="#/entrada" />
      <Ir t="Novedades" d="Lo que cambió en la página" href="#/cambios" /><Ir t="Términos" d="Las reglas de la página" href="/terminos" /></>
  );
}

// un link de la cuenta de hoy (`#/cuenta/<parte>`), en su cuadro de ahora
const ALIAS = { fondos: 'fondo', gente: 'crew', app: 'instalar', ayuda: 'algo-mal', temas: 'pagina', apariencia: 'pagina', introduccion: 'algo-mal', novedades: 'algo-mal', legal: 'algo-mal', guia: 'algo-mal', resumen: '', cuenta: '' };
const TIT = { fondo: 'Tu imagen', perfil: 'Tus fotos, redes y videos', servidor: 'Tu servidor', crew: 'Tu crew', siguiendo: 'Tu gente' };
const mayus = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');
const minus = (s) => s.charAt(0).toLowerCase() + s.slice(1);

export default function Ajustes({ liga, dc, abre, ir }) {
  const est = useCuentaEst(), camp = useCampana(), P = usePase(!!dc), X = useAjx();
  const [, pinta] = useState(0);
  const [ven, setVen] = useState('');
  // lo de este dispositivo cambia el resumen de su bloque al momento
  useEffect(() => { const f = () => pinta((n) => n + 1); W.addEventListener('lg:ajustes', f); return () => W.removeEventListener('lg:ajustes', f); }, []);
  useCrews();
  const dcId = dc && dc.id;
  useEffect(() => { if (dc && W.pedirMiServidor) W.pedirMiServidor(); }, [dcId]); // eslint-disable-line react-hooks/exhaustive-deps
  const chico = useAncho(820);   // el corte de la maqueta

  const yo = liga.yo, k = (yo && yo.k) || (dc && dc.clave) || '', aj = ajustes(), crew = k ? crewDe(k) : null;
  const sigue = (liga.sigueTodos || liga.sigue || []).length, me = est.ME_SIGUEN, sv = (est.MISV && est.MISV.sv) || (yo && yo.sv) || '';
  const prem = !!(P && P.listo && P.premium && (P.premium.hasta == null || P.premium.hasta > Date.now())), verificado = !!(dc && (dc.rapero || dc.clave));
  const nom = limpio((yo && yo.n) || (dc && (dc.rapero || dc.n)) || ''), nRed = ((est.REDES && est.REDES.guardadas) || []).length;
  const avisos = camp ? !!camp.activa : !!leer('campana:activada', false);
  const nAx = ['alto', 'dalt', 'calma'].filter((x) => aj[x]).length + ['ancha', 'liso', 'sub', 'grande', 'sinflo', 'callado', 'cc'].filter((x) => X[x]).length;
  const acc = nAx ? (nAx === 1 ? '1 prendido' : nAx + ' prendidos') : aj.letra ? 'Letra ' + LETRAS[aj.letra][1].toLowerCase() : 'Normal';
  const tema = temaPuesto() ? nomTema(liga, temaPuesto()) : X.m != null || X.v != null || X.f ? 'La tuya' : 'La Liga';
  const abrir = setVen;
  // lo que ya pidió: sale en «Soporte» y dice si su cambio de país sigue en revisión
  const [peds, setPeds] = useState(null);
  const verPeds = () => { if (dc && W.conCuenta) Promise.resolve(W.conCuenta('/api/avisos/mis-pedidos', {})).then((j) => { if (j && Array.isArray(j.pedidos)) setPeds(j.pedidos); }).catch(() => {}); };
  useEffect(verPeds, [dcId]); // eslint-disable-line react-hooks/exhaustive-deps
  const gu = useGustos(dc), an = useAnotado(dc), gG = gu[0] && gu[0].g, nAv = cuantos(gu[0], avisos, an[0]), nSes = ((gu[0] && gu[0].ses) || []).length, nBl = ((gu[0] && gu[0].bloq) || []).length;
  const fondos = useFondos(), fPer = { auto: 'El de la Liga', bandera: 'Tu bandera', servidor: 'Tu servidor', crew: 'Tu crew', mia: 'Tu imagen' }[eleccion(fondos && fondos[k], 'perfil')] || 'El de la Liga';
  const crL = liga.crewDe ? liga.crewDe(liga.T[k] || yo) : null;
  const G = [
    ['Tú', k ? <Cara key="c" k={k} n={nom} t={62} className="fo" lazy={false} /> : null, (nom ? nom + ', ' : '') + (nRed ? nRed + (nRed === 1 ? ' red' : ' redes') : 'sin redes todavía'), !verificado ? [] : [
      ['perfil', 'Nombre y redes', 'aka apodo bio frase descripción instagram youtube tiktok spotify enlaces', nom, () => <NombreYRedes k={k} nombre={nom} ir={ir} est={est} />],
      ['estilo', 'Tu estilo', 'estilo de juego emblemas looks titulo guardar punchline flow', 'Hasta tres', () => <><FilaEstilos liga={liga} /><Ir t="Emblemas" d="Los que muestras junto a tu nombre" href="#/inventario/temporada/emblemas" /><Ir t="Tu título" d="Los que te dio el Pase" href="#/inventario/temporada/tag" /><Ir t="Looks guardados" d="TAG, marco y fondo juntos, para cambiarlos de una" href="#/inventario" /></>],
      ['fondo', 'Tus fondos', 'imagen vs escenario perfil bandera', fPer, () => <TusFondos liga={liga} k={k} abrir={abrir} prem={prem} />],
      ['videos', 'Tus videos', 'youtube batallas canal agregar', 'Agregar', () => <TusVideos abrir={abrir} />],
      ['ciudad', 'Tu ciudad', 'plazas cerca ubicacion donde vivo', (gpsGuardado() || {}).nom || 'Sin poner', () => <TuCiudad prem={prem} />],
    ]],
    ['Tu gente', <span key="g" style={{ display: 'contents' }}>{sv ? <Escudo sv={sv} t={62} /> : null}{crL && crL.logo ? <EscudoCrew logo={crL.logo} nombre={crL.crew} /> : null}</span>,
      [sv ? siglaDe(sv) : '', crew && crew.c ? limpio(crew.c.nombre) : ''].filter(Boolean).join(', ') + (sigue ? (sv || crew ? ' y ' : '') + sigue + ' que sigues' : '') || 'Tu servidor, tu crew y a quién sigues', [
        ['servidor', 'Tu servidor', 'servidor comunidad casa representas cambiar', sv ? siglaDe(sv) : 'Sin elegir', () => <TuServidor liga={liga} k={k} sv={sv} abrir={abrir} />],
        verificado ? ['crew', 'Tu crew', 'crew equipo grupo invitaciones invitar salir', crew && crew.c ? limpio(crew.c.nombre) : 'Sin crew', () => <TuCrew liga={liga} k={k} ir={ir} abrir={abrir} cr={crL} />] : null,
        ['siguiendo', 'A quién sigues', 'seguidores siguiendo organizadores', String(sigue), () => <><Ir t={'Sigues a ' + sigue} d="Raperos, servidores y organizadores" onClick={() => abrir('siguiendo')} />{me && me.n ? <Ir t={'Te siguen ' + me.n} d="Sólo tú ves la lista" onClick={() => abrir('siguiendo')} /> : null}<Ir t="Gente que te puede gustar" d="Rivales y compañeros de tus eventos" onClick={() => abrir('siguiendo')} /></>],
        verificado ? ['retos', 'Retos y duplas', 'retar rival practicar pareja horario dupla 2vs2 disponible', resReta(gu[0]), () => <RetosYDuplas G={gu[0]} pon={gu[1]} Op={Op} Sw={Sw} />] : null,
        dc ? ['bloqueados', 'Bloqueados', 'bloquear acoso molestan molesta insulta hater quitar', nBl ? String(nBl) : 'Nadie', () => <Bloqueados liga={liga} G={gu[0]} pon={gu[1]} Ca={Ca} Ir={Ir} />] : null,
      ]],
    ['La página', <b key="a" className="gr" aria-hidden="true">Aa</b>, tema + ', ' + minus(acc).replace(/^normal$/, 'letra normal') + ', avisos ' + (avisos ? 'prendidos' : 'apagados'), [
      ['pagina', 'Personaliza tu página', 'tema oscuro claro color fondo apariencia', tema, () => <Personaliza dc={dc} liga={liga} prem={prem} />],
      ['lobby', 'Tu Lobby', 'inicio orden secciones esconder portada', X.pri === 'ev' ? 'Eventos de hoy' : X.pri === 'ah' ? 'Quién rapea ahora' : 'Tu tarjeta', () => <TuLobby />],
      ['avisos', 'Avisos', 'notificaciones eventos buzón recordatorio campana hilo resultados retar racha drops no molestar', gG ? nAv + ' de 7' : avisos ? 'Prendidos' : 'Apagados', () => <Avisos camp={camp} svs={leer('campana:svs', []) || []} dc={dc} gu={gu} an={an} />],
      ['accesibilidad', 'Accesibilidad', 'letra grande contraste colores daltónico daltonismo animaciones movimiento leer ver', acc, () => <Accesibilidad />],
      ['radio', 'Radio y sonidos', 'radio música cancion volumen sonidos silencio', X.noradio ? 'Radio apagada' : 'Radio prendida', () => <Radio />],
      ['datos', 'Videos y datos', 'videos wifi megas internet lento reproducir', X.datos ? 'Gasta menos' : { si: 'Siempre', no: 'Nunca' }[X.solos] || 'Con wifi', () => <VideosYDatos />],
      ['hora', 'Idioma y hora', 'zona horaria país reloj inglés english', 'Español, ' + (aj.h12 === false ? '24 horas' : '12 horas'), () => <IdiomaYHora />],
      ['instalar', 'Instalar la app', 'teléfono descargar celular pantalla de inicio', '', () => <Ir t="Instalarla aquí" d="Queda con su ícono y casi no ocupa" onClick={() => abrir('instalar')} />],
    ]],
    ['Tu cuenta', <Foto key="p" src={liga.d.r2 + '/web/k-insignia-premium.webp'} />, (prem ? 'Premium prendido' : 'Premium sin prender') + (chico ? '' : ', privacidad') + ' y soporte', [
      dc && !verificado ? ['verificar', 'Verificarme', 'verificar verificarme verificado tarjeta país miembro', 'Te da tu tarjeta de Servidor', () => <Ir t="Verificar mi cuenta" d="Te da tu tarjeta de Servidor y abre lo tuyo" onClick={() => ir('cuenta/verificar')} />] : null,
      dc ? ['premium', 'Premium', 'premium pase aka letra nombre', prem ? 'Prendido' : estadoPrueba(dc, P) === 'puede' ? PRUEBA_DIAS + ' días gratis' : 'Sin prender', () => (prem
        ? <><p><b>Eres Premium.</b> Tu nombre lleva su letra, cada nivel del Pase te da otro premio, ves todas las plazas, personalizas la página y subes tu propia imagen de fondo.</p><Ir t="Lo que te da" d="Todo, en una página" href="#/premium" /><Ir t="Elegir mi letra" d="La de tu nombre" href="#/inventario/temporada/nombre" /></>
        : <><p><b>Todavía no tienes Premium.</b> Con él personalizas la página, subes tu propio fondo, ves todas las plazas y ganas otro premio en cada nivel del Pase.</p><button type="button" className="bt k" onClick={abrirPremium}>{conPrueba(dc)}</button></>)] : null,
      dc ? ['privacidad', 'Privacidad y datos', 'ocultar foto comentarios datos batallas publicar grabar videos borrar', est.MIBATS && est.MIBATS.no ? 'Tus batallas no se publican' : gG ? 'Comentan: ' + { t: 'todos', s: 'quien yo sigo', n: 'nadie' }[gG.comentan] : 'Tu foto y tus batallas', () => <Privacidad dc={dc} est={est} abrir={abrir} gu={gu} />] : null,
      dc ? ['seguridad', 'Seguridad', 'dispositivos sesión cerrar celular borrar cuenta', nSes > 1 ? nSes + ' dispositivos' : 'Este dispositivo', () => <Seguridad gu={gu} />] : null,
      ['algo-mal', 'Soporte', 'ayuda país error guía novedades términos cuenta perdida introducción premio hackearon', 'Pide ayuda', () => <Soporte ped={peds} abrir={abrir} ir={ir} />],
    ]],
  ].map((g) => [g[0], g[1], g[2], g[3].filter(Boolean)]).filter((g) => g[3].length);
  const todos = G.reduce((xs, g, i) => xs.concat(g[3].map((c) => ({ id: c[0], t: c[1], pal: c[2], d: c[3], g: i, gt: g[0] }))), []);
  const pedido = abre in ALIAS ? ALIAS[abre] : abre;
  const inicial = todos.find((c) => c.id === pedido);
  const [grupo, setGrupo] = useState(inicial ? inicial.g : 0);
  const [abiertos, setAbiertos] = useState(() => (inicial ? [inicial.id] : []));
  const [marca, setMarca] = useState(inicial ? inicial.id : '');
  const lista = useRef(null);
  // llegar por un link (`#/ajustes/privacidad`, `#/cuenta/crew`): su bloque, su cuadro abierto y a la vista
  const llevar = (id) => {
    const c = todos.find((x) => x.id === id);
    if (!c) return;
    setGrupo(c.g); setAbiertos((xs) => (xs.indexOf(id) >= 0 ? xs : xs.concat(id))); setMarca(id);
  };
  useEffect(() => { if (pedido) llevar(pedido); }, [pedido, todos.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!marca || !lista.current) return undefined;
    const t = setTimeout(() => { const el = lista.current && lista.current.querySelector('[data-a="' + marca + '"]'); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' }); }, 120);
    return () => clearTimeout(t);
  }, [marca, grupo]);
  const g = G[grupo] || G[0];
  useParejo(lista, chico, grupo + '|' + g[3].map((c) => c[0]).join());

  // el buscador: las palabras con que la gente lo diría; aguanta tildes y mayúsculas
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const [foco, setFoco] = useState(false);
  const caja = useRef(null);
  const halla = useMemo(() => buscador(todos), [todos.map((c) => c.id).join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const res = useMemo(() => (q.trim().length < 2 ? null : halla(q)), [q, halla]);
  // lleva a la fila que buscaba: su cuadro abierto y ella en amarillo un momento
  const elegir = (c) => {
    setQ(''); setSel(0); setFoco(false); if (caja.current) caja.current.blur();
    if (c.ir === '!salir') { const b = lista.current && lista.current.closest('.an').querySelector('.zsl button'); if (b) { b.scrollIntoView({ block: 'center' }); b.focus(); } return; }
    if (c.ir) { ir(c.ir); return; }
    llevar(c.c);
    setTimeout(() => {
      const cu = lista.current && lista.current.querySelector('[data-a="' + c.c + '"]');
      const f = cu && [...cu.querySelectorAll('.zsw,.zra2,.zro,.zfr2')].find((r) => { const l = r.querySelector('legend,b,label'); return l && l.firstChild && String(l.firstChild.textContent).trim().indexOf(c.t) === 0; });
      if (!f) return;
      setMarca(''); f.classList.add('bus1');
      const y = f.getBoundingClientRect(); if (y.top < 140 || y.bottom > window.innerHeight - 150) f.scrollIntoView({ block: 'center' });
      const x = f.matches('button,a') ? f : f.querySelector('input:checked,input'); if (x) x.focus({ preventScroll: true });
      setTimeout(() => f.classList.remove('bus1'), 3200);
    }, 180);
  };

  // verificarse va solo, a todo el ancho: es un trámite, no un ajuste más
  if (abre === 'verificar') {
    return (
      <div className="ztu"><div id="aju"><section className="zaj" aria-labelledby="t12"><div className="an"><div className="ajx-h"><h2 id="t12">Verificarme</h2></div>
        <section className="ajc"><Hoy css={CSS_HOY}><Parte id="verificar" liga={liga} dc={dc} /></Hoy></section>
        <div className="zsl"><button type="button" className="lk" onClick={() => ir('cuenta/tuyo')}>Volver a lo tuyo</button></div></div></section></div></div>
    );
  }
  return (
    <div className="ztu"><div id="aju"><section className="zaj" id="zaj" aria-labelledby="t12"><div className="an">
      <div className="ajx-h"><h2 id="t12">Ajustes</h2>
        <form id="zab" role="search" onSubmit={(e) => { e.preventDefault(); if (res && res[sel]) elegir(res[sel]); }} onMouseDown={(e) => { if (e.target.closest('button')) e.preventDefault(); }}
          onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setFoco(false); }}><label className="ocu" htmlFor="zbu">Buscar en tus ajustes</label>
          <input id="zbu" ref={caja} type="text" inputMode="search" placeholder="Dime qué quieres cambiar" autoComplete="off" enterKeyHint="search" role="combobox" aria-expanded={foco} aria-controls="zrs" aria-autocomplete="list" value={q}
            onFocus={() => setFoco(true)} onClick={() => setFoco(true)} onChange={(e) => { setQ(e.target.value); setSel(0); setFoco(true); }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') { setFoco(false); setQ(''); }
              else if (res && res.length && e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => (s + 1) % res.length); } else if (res && res.length && e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => (s + res.length - 1) % res.length); }
            }} />
          {foco && !ven ? (
            <div id="zrs">
              {!res ? <><p>Dilo como quieras. Por ejemplo:</p><div className="bej">{EJEMPLOS.map((x) => <button type="button" key={x} onClick={() => { setQ(x); setSel(0); if (caja.current) caja.current.focus(); }}>{x}</button>)}</div></>
                : <>{res.length ? <div role="listbox" aria-label="Ajustes que encontramos">{res.map((c, i) => <button type="button" key={c.t} id={'zr' + i} role="option" aria-selected={i === sel} tabIndex={-1} onClick={() => elegir(c)}><span><b>{c.t}</b><small>{c.d}</small></span></button>)}</div>
                  : <p>No encontré un ajuste para «{q.trim()}».</p>}
                <button type="button" className="bul" onClick={() => { const t = q.trim(); setFoco(false); setTimeout(() => W.dispatchEvent(new CustomEvent('lg:ulaya', { detail: t })), 0); }}><img src="/pj/ulaya.webp" alt="" /><span><b>{res.length ? '¿No es eso?' : 'Que te ayude ULAYA'}</b><small>Pregúntale a ULAYA con esas palabras</small></span></button></>}
            </div>
          ) : null}
        </form></div>
      <div id="zix" role="group" aria-label="Qué quieres ajustar">{G.map((x, i) => <button type="button" key={x[0]} className={'ajb ajb' + ['Tú', 'Tu gente', 'La página', 'Tu cuenta'].indexOf(x[0])} aria-pressed={i === grupo} onClick={() => { setGrupo(i); setMarca(''); }}><span className="ajd">{x[1]}</span><strong className="gr">{x[0]}</strong><small>{x[2]}</small></button>)}</div>
      <div id="zpl"><div className="ajcs aj1" ref={lista} aria-live="polite" key={grupo}>
        {g[3].map(([id, t, , resumen, cuerpo]) => {
          const ab = !chico || abiertos.indexOf(id) >= 0;
          return (
            <section className={'ajc' + (id === 'pagina' ? ' anc' : '') + (marca === id ? ' ajv' : '')} data-a={id} key={id}>
              <h3>{chico ? <button type="button" className="ajh" aria-expanded={ab} aria-controls={'ajz-' + id} onClick={() => setAbiertos((xs) => (ab ? xs.filter((y) => y !== id) : xs.concat(id)))}><span>{t}</span><small>{resumen}</small></button> : t}</h3>
              <div className="ajz" id={'ajz-' + id} hidden={!ab}>{ab ? cuerpo() : null}</div>
            </section>
          );
        })}
      </div></div>
      {dc ? <div className="zsl"><button type="button" className="lk" onClick={salir}>Salir de mi cuenta</button></div> : null}
    </div></section></div>
      <VentanaInstalar abierta={ven === 'instalar'} alCerrar={() => setVen('')} />
      <VentanaPais abierta={ven === 'pais'} alCerrar={() => setVen('')} dc={dc} cc={yo && yo.cc} nombre={nom} pedido={(peds || []).find((x) => x.tipo === 'pais' && !x.estado)} alMandar={verPeds} />
      <VentanaRecuperar abierta={ven === 'recuperar'} alCerrar={() => setVen('')} dc={dc} liga={liga} alMandar={verPeds} />
      <Ventana abierta={!!TIT[ven]} alCerrar={() => setVen('')} k="a" titulo={TIT[ven] || ''}>{ven && TIT[ven] ? <Hoy css={CSS_HOY}><Parte id={ven} liga={liga} dc={dc} sinServidor /></Hoy> : null}</Ventana>
    </div>
  );
}

function useAncho(px) {
  const q = '(max-width:' + px + 'px)';
  const [si, setSi] = useState(() => !!(W.matchMedia && W.matchMedia(q).matches));
  useEffect(() => { const m = W.matchMedia(q), f = () => setSi(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, [q]);
  return si;
}
/** Las dos columnas parejas: prueba todos los repartos y se queda con el que deja los pies más juntos (como la maqueta). Se hace
 *  con filas de 1 px de una sola grilla, así ningún cuadro se vuelve a montar ni pierde lo que estabas escribiendo */
function useParejo(ref, chico, llave) {
  useLayoutEffect(() => {
    const z = ref.current;
    if (!z) return undefined;
    const A = [...z.querySelectorAll('.ajc')];
    const limpia = () => A.forEach((x) => { x.style.gridColumn = ''; x.style.gridRow = ''; x.querySelectorAll('.ajz > *').forEach((y) => { y.style.paddingBottom = ''; }); });
    if (chico || A.length < 2) { limpia(); return undefined; }
    let q = -1;
    const mide = () => {
      limpia();
      const alto = (x) => { const c = getComputedStyle(x); return Math.ceil([...x.children].reduce((s, y) => s + y.offsetHeight + (parseFloat(getComputedStyle(y).marginBottom) || 0), 0) + parseFloat(c.paddingTop) + parseFloat(c.paddingBottom) + parseFloat(c.borderTopWidth)) + 18; };
      let y = 1;
      const sueltos = A.filter((x) => { if (!x.classList.contains('anc')) return true; x.style.gridColumn = '1 / 3'; const h = alto(x); x.style.gridRow = y + ' / span ' + h; y += h; return false; });
      const H = sueltos.map(alto), T = H.reduce((a, b) => a + b, 0);
      // el reparto se elige una vez por bloque: después sólo se acomoda lo que crece
      if (q < 0) { let m = 1e9; for (let n = 0; n < 1 << sueltos.length; n += 2) { let s = 0; H.forEach((h, i) => { if ((n >> i) & 1) s += h; }); const d = Math.abs(T - 2 * s); if (d < m) { m = d; q = n; } } }
      const pie = [y, y], col = [[], []];
      sueltos.forEach((x, i) => { const c = (q >> i) & 1; x.style.gridColumn = String(c + 1); x.style.gridRow = pie[c] + ' / span ' + H[i]; pie[c] += H[i]; col[c].push(x); });
      const c = pie[0] < pie[1] ? 0 : 1, falta = Math.abs(pie[0] - pie[1]);
      // lo que sobra se reparte entre las filas de la columna corta, como en la maqueta
      const F = col[c].reduce((l, x) => l.concat([...x.querySelectorAll('.ajz > :is(.zsw,.zro,.zra2,.zfr2)')]), []);
      if (F.length && falta > 1 && falta < 40 * F.length) {
        F.forEach((f) => { f.style.paddingBottom = (parseFloat(getComputedStyle(f).paddingBottom) + falta / F.length) + 'px'; });
        let p = y;
        col[c].forEach((x) => { const h = alto(x); x.style.gridRow = p + ' / span ' + h; p += h; });
      }
    };
    mide();
    const t = setTimeout(() => { q = -1; mide(); }, 900);
    const o = new ResizeObserver(mide);
    z.querySelectorAll('.ajz').forEach((x) => o.observe(x));
    return () => { clearTimeout(t); o.disconnect(); };
  }, [llave, chico]); // eslint-disable-line react-hooks/exhaustive-deps
}
