// La ventana de anotarse a un evento, y su botón. La abren Eventos, el Lobby y cualquier página que muestre un evento por venir:
//   import { BotonAnotar, VentanaAnotar, useAnotarse } from './eventos_anotar.jsx';
// El servidor es `bot/anotarse.js`: `GET /api/anotarse` → `{on, ev:[ids], aka, cc}` (pide sesión), `POST /api/anotarse/anotar`
// `{ev, aka?, cc?, token?}` y `POST /api/anotarse/bajar` `{ev}`. Cada `error` tiene su pantalla (`NO`).
// ⚠️ Mientras esté apagado (`on` falso), el botón lleva a donde hoy se anota la gente. Sin sesión el servidor igual dice `on`
// (con `entrar: 1`): ahí la ventana abre en «Primero, entra con tu cuenta».
// «Entrar y anotarme» de un toque es `window.anotarmeA(ev, {aka, cc})` (bot/paginas/cuenta.js): va a pedir el permiso y vuelve a
// la misma ruta; lo que pasó queda en `window.ANOTAR` y avisa con `lg:anotar`. Si esa función no está, quedan los dos pasos.
// ⚠️ El CSS de la ventana (`ev-ax-…`) está en eventos.css: quien la use desde otra página tiene que cargarlo (`usarCssAnotar()`).
import { useCallback, useEffect, useRef, useState } from 'react';
import { PAIS, hora, limpio, quienMira, utc } from '../../liga.js';
import { usarCss } from '../../css.js';
import css from './eventos.css?inline';
import { Bandera, Boton, Cara, Escudo, Hoja } from '../piezas.jsx';
import { W, aDonde, conEscena, formatoTxt, https, idMsg, nombreSv, tituloDe, useFocoPrincipal } from './eventos_util.jsx';

export const usarCssAnotar = () => usarCss('n-eventos', css);

// ── lo tuyo: si está prendido y en cuáles te anotaste desde la página. Una vez por visita, y otra después de cada cambio
let estadoP = null;
const oyentes = new Set();
let ultimo = null, reintento = null, fallas = 0;
function pedirEstado(otra) {
  if (!estadoP || otra) {
    estadoP = fetch('/api/anotarse', { credentials: 'same-origin', cache: W.DC ? 'no-store' : 'default', headers: { accept: 'application/json' } })
      .then((r) => r.json().catch(() => null))
      .catch(() => null)
      .then((j) => {
        if (j && j.ok) { fallas = 0; ultimo = { on: !!j.on, ev: (j.ev || []).map(String), aka: j.aka || '', cc: j.cc || '', entrar: !!j.entrar }; return ultimo; }
        // no contestó bien (un 502, sin red): eso no es «apagado». Queda lo que había y se vuelve a preguntar
        if (!reintento && fallas < 4) { fallas += 1; reintento = setTimeout(() => { reintento = null; pedirEstado(true); }, 15000 * fallas); }
        return ultimo || { on: false, ev: [], aka: '', cc: '', sin: (j && j.error) || 'red' };
      });
    estadoP.then((x) => oyentes.forEach((f) => f(x)));
  }
  return estadoP;
}
// lo que volvió de «Entrar y anotarme» y ya se mostró: no se vuelve a abrir solo
let vuelto = null;
const pendiente = () => { const a = W.ANOTAR; return a && a.ev && a !== vuelto ? a : null; };
/** El evento (su id) que viene de vuelta de «Entrar y anotarme», para que la página le abra la ventana. `''` si no hay */
export function useVueltaAnotar() {
  const [ev, setEv] = useState(() => { const a = pendiente(); return a ? String(a.ev) : ''; });
  useEffect(() => {
    const f = () => { const a = pendiente(); setEv(a ? String(a.ev) : ''); };
    W.addEventListener('lg:anotar', f);
    f();
    return () => W.removeEventListener('lg:anotar', f);
  }, []);
  return ev;
}
/** `null` mientras llega; después `{on, ev:[ids], aka, cc, entrar}`. Con `on` falso no se abre la ventana */
export function useAnotarse() {
  const [a, setA] = useState(null);
  useEffect(() => {
    let vivo = true;
    const f = (x) => { if (vivo) setA(x); };
    oyentes.add(f);
    pedirEstado().then(f);
    return () => { vivo = false; oyentes.delete(f); };
  }, []);
  return a;
}
// un 5xx es «se cayó algo», no una respuesta: se trata como sin conexión y se puede probar otra vez
const mandar = (ruta, d) => fetch('/api/anotarse/' + ruta, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(d) })
  .then((r) => (r.status >= 500 ? { error: 'red' } : r.json().catch(() => ({ error: 'red' })))).catch(() => ({ error: 'red' }));
/** Para quien traiga el permiso de entrar al servidor (`token`): el mismo pedido que hace la ventana */
export const pedirAnotar = (d) => mandar('anotar', d).then((j) => { pedirEstado(true); return j; });

// Lo que dice cada «no se pudo». [título, texto, botón, qué hace]: ir = abre el evento · re = lo intenta otra vez · so = Soporte · x = cierra
const NO = {
  cerradas: () => ['Ya cerraron las inscripciones', 'Esta vez no llegaste, pero puedes entrar a escuchar. Si alguien se baja, el host avisa ahí.', 'Ir al evento', 'ir'],
  empezo: () => ['Este ya empezó', 'La lista se cerró cuando arrancó. Entra a escuchar y mira cuál sigue.', 'Ir al evento', 'ir'],
  sin_canal: (e) => ['Aquí te anotas en el anuncio', e + ' lleva su lista en el mismo anuncio. Te dejamos justo ahí.', 'Ir al anuncio', 'ir'],
  sin_permiso: () => ['No pudimos anotarte', 'No es culpa tuya. Te llevamos al evento y te anotas ahí tú mismo.', 'Ir a anotarme', 'ir'],
  espera: (e, r) => ['Dame unos segundos', (r && r.s ? 'Prueba otra vez en ' + r.s + ' segundos. ' : 'Hay mucha gente entrando a la vez. ') + 'Tu lugar no se pierde.', 'Probar otra vez', 're'],
  lleno: (e) => ['No te caben más servidores', 'Tu cuenta llegó al máximo. Sal de uno que ya no uses y vuelve para entrar a ' + e + '.', 'Ya salí de uno', 're'],
  no_deja: (e) => ['No puedes entrar a ' + e, 'Ese servidor no deja entrar a tu cuenta. Si crees que es un error, escríbenos.', 'Ir a Soporte', 'so'],
  permiso: (e) => ['Faltó el permiso', 'Sin eso no podemos meterte en ' + e + '. Sólo sirve para entrar ahí.', 'Probar otra vez', 're'],
  tope: () => ['Ya te anotaste seis veces hoy', 'Es el máximo por día, para que las listas no se llenen de gente que no va. Mañana puedes otra vez.', 'Entendido', 'x'],
  silenciado: (e, r, liga) => ['Hoy no puedes anotarte', (r && r.hasta && liga ? 'Tienes un silencio hasta ' + liga.dia(new Date(r.hasta)).replace(' · ', ', ') + ', en la Liga o en el servidor de este evento. ' : 'Tienes un silencio por ahora, en la Liga o en el servidor de este evento. ') + 'Después de eso, todo vuelve a la normalidad.', 'Entendido', 'x'],
  baja: () => ['Pediste salir de la Liga', 'Por eso no te anotamos en nada. Si quieres volver, escríbenos y lo arreglamos.', 'Ir a Soporte', 'so'],
  no_existe: () => ['Ese evento ya no está', 'Lo quitaron o cambió de día. Mira los que siguen.', 'Ver los eventos', 'ev'],
  alla: (e) => ['Ya estabas en la lista', 'Te anotaste tú mismo en ' + e + '. Si no vas a poder, bájate ahí para no perder tu racha.', 'Ir al evento', 'ir'],
  red: () => ['No hay conexión', 'No llegamos al servidor. Tu lugar no se perdió: prueba otra vez.', 'Probar otra vez', 're'],
};
const CON_LISTA = ['sin_permiso', 'lleno', 'espera', 'permiso', 'sin_canal', 'alla', 'red'];
const PAISES = Object.keys(PAIS || {}).map((cc) => [cc.toLowerCase(), PAIS[cc]]).filter((x) => /^[a-z]{2}$/.test(x[0]) && typeof x[1] === 'string')
  .sort((a, b) => a[1].localeCompare(b[1], 'es'));

function Fila({ n, x, cls }) {
  return (
    <li className={'ev-ax-f' + (cls ? ' ' + cls : '')}>
      <b className="ev-tg">{n}</b>
      {x ? <Cara k={x.k} n={x.n} t={40} /> : <i />}
      <span>{x ? x.n : 'Aquí vas tú'}</span>
      {x ? <Bandera cc={x.cc} /> : null}
    </li>
  );
}

/**
 * La ventana. `c`: el evento del calendario (`{n, sv, t, link, mod, px}`, como los arma `armarCal()`), o `null` para cerrarla.
 * `estado`: lo de `useAnotarse()`. `ir`: el de la página.
 */
export function VentanaAnotar({ liga, c, estado, alCerrar, ir }) {
  usarCssAnotar();
  const [p, setP] = useState({ k: '' });       // la pantalla: '', cuenta, nuevo, fuera, paso, listo, baja, no
  const [aka, setAka] = useState('');
  const [cc, setCc] = useState('');
  const [falta, setFalta] = useState('');
  const [campana, setCampana] = useState(() => !!(W.Campana && (W.Campana.estado() || {}).activa));
  const id = c ? idMsg(c.link) : '';
  const yo = quienMira();
  const dentro = !!(yo && yo.dc);
  const A = estado || {};
  const sv = c ? nombreSv(liga, c.sv) : '';
  const vivo = !!c && utc(c.t).getTime() <= liga.ahora.getTime();
  const anot = c ? liga.anotados({ link: c.link }) : [];
  const cupos = c && c.px ? parseInt((/\d+/.exec(String(c.px.cupos || '')) || [''])[0], 10) || 0 : 0;
  const yoK = liga.yo ? liga.yo.k : '';
  const sinMi = anot.filter((x) => !(x.f && yoK && x.f.k === yoK));
  const sup = cupos > 0 && sinMi.length >= cupos;

  const resultado = useCallback((j) => {
    if (j && j.cargando) { setP({ k: 'paso' }); return; }
    if (j && j.ok) { setP(j.ya && !j.web && j.web != null ? { k: 'no', e: 'alla', r: j } : { k: 'listo', r: j }); return; }
    const e = (j && j.error) || 'red';
    if (e === 'entrar') setP({ k: 'cuenta' });
    else if (e === 'nombre' || e === 'pais') { setFalta(e === 'nombre' ? 'Ese nombre no sirve. Escribe sólo el tuyo: cada quien se anota solo' : 'Falta tu país: sale al lado de tu nombre'); setP({ k: 'nuevo' }); }
    else if (e === 'afuera') setP({ k: 'fuera', r: j });
    // apagado o un pedido mal armado no se ven nunca: se cierra y el botón vuelve a llevar al evento
    else if (e === 'apagado' || e === 'faltan datos') { pedirEstado(true); if (alCerrar) alCerrar(); }
    else setP({ k: 'no', e: e === 'discord' ? 'sin_permiso' : e === 'cancelado' ? 'permiso' : NO[e] ? e : 'sin_permiso', r: j });
  }, [alCerrar]);
  const anotar = useCallback((extra) => {
    setP({ k: 'paso' });
    pedirAnotar(Object.assign({ ev: id }, extra || {})).then(resultado);
  }, [id, resultado]);
  // de vuelta de «Entrar y anotarme»: lo que contestó, en su pantalla
  const deVuelta = useCallback(() => {
    const a = pendiente();
    if (!a || !id || String(a.ev) !== id) return false;
    if (!a.cargando) { vuelto = a; pedirEstado(true); }
    resultado(a);
    return true;
  }, [id, resultado]);
  useEffect(() => {
    if (!id) return undefined;
    W.addEventListener('lg:anotar', deVuelta);
    return () => W.removeEventListener('lg:anotar', deVuelta);
  }, [id, deVuelta]);

  // al abrir: a qué pantalla va
  useEffect(() => {
    if (!c) { setP({ k: '' }); return; }
    setFalta('');
    setAka(A.aka || ''); setCc(A.cc || '');
    if (deVuelta()) return;
    if ((A.ev || []).includes(id)) setP({ k: 'listo' });
    else if (!dentro || A.entrar) setP({ k: 'cuenta' });
    else if (!(liga.yo && liga.yo.cc) && !(A.aka && A.cc)) setP({ k: 'nuevo' });
    else setP({ k: 'antes' });
  }, [c && id]); // eslint-disable-line react-hooks/exhaustive-deps

  const der = useRef(null);
  useFocoPrincipal(der, c ? p.k : '');
  if (!c) return <Hoja abierta={false} alCerrar={alCerrar} fondo="papel" className="ev-ax" />;
  const titulo = tituloDe(liga, c);
  const url = (p.r && https(p.r.url)) || https(c.link) || (aDonde(liga, c, vivo) || {}).url || '';
  const inv = https(((liga.svs || {})[c.sv] || {}).invita);
  const cerrar = () => { if (alCerrar) alCerrar(); };
  const entrar = () => { if (W.urlLogin) location.href = W.urlLogin(); };
  // un toque: pide el permiso, entra al servidor y anota (sale de la página y vuelve a esta misma ruta)
  const unToque = typeof W.anotarmeA === 'function' && !!id;
  const sinSesion = !dentro || !!A.entrar;
  const enLista = !!(liga.yo && liga.yo.cc);
  const conPermiso = (extra) => { setP({ k: 'paso' }); W.anotarmeA(id, extra || {}); };
  const datos = () => {
    const n = aka.trim();
    if (n.length < 2) { setFalta('Escribe tu nombre de rapero'); return; }
    if (/\s(y|e|&|\+|-|vs)\s/i.test(n) || /[,&+]/.test(n)) { setFalta('Escribe sólo tu nombre: cada quien se anota solo'); return; }
    if (!cc) { setFalta('Falta tu país: sale al lado de tu nombre'); return; }
    setFalta('');
    if (unToque && sinSesion) conPermiso({ aka: n, cc }); else anotar({ aka: n, cc });
  };
  const bajar = () => {
    setP({ k: 'paso' });
    mandar('bajar', { ev: id }).then((j) => {
      pedirEstado(true);
      if (j && j.ok) setP({ k: 'baja' });
      else if (j && j.error === 'no_esta') setP({ k: 'no', e: 'alla' });
      else setP({ k: 'no', e: j && j.error === 'entrar' ? 'red' : 'sin_permiso', r: j });
    });
  };
  const prender = () => { if (W.Campana && W.Campana.activar) { W.Campana.activar(); setCampana(true); } else if (ir) { cerrar(); ir('avisos'); } };
  const fila = (x) => ({ k: x.f ? x.f.k : '', n: x.f ? limpio(x.f.n) : x.aka, cc: (x.f && x.f.cc) || x.cc });
  const lista = (tu) => {
    const L = sinMi.slice(tu ? -2 : -4);
    const b = sinMi.length - L.length;
    const miFila = { k: yoK, n: liga.yo ? limpio(liga.yo.n) : aka || A.aka || 'Tú', cc: (liga.yo && liga.yo.cc) || cc || A.cc };
    return (
      <ol aria-label={sup ? 'Los suplentes' : 'Los últimos de la lista'}>
        {L.map((x, i) => <Fila key={i} n={b + i + 1} x={fila(x)} />)}
        {tu ? <Fila n={sinMi.length + 1} x={miFila} cls="tu" /> : <Fila n={sinMi.length + 1} x={null} cls="va" />}
      </ol>
    );
  };
  const Ab = ({ children }) => <div className="ev-ax-ab">{children}</div>;
  const B = (props) => <button type="button" className="ev-ax-b" {...props} />;
  const K = (props) => <button type="button" className="ev-ax-k" {...props} />;

  let cuerpo = null;
  let junta = false;
  if (p.k === 'cuenta') {
    cuerpo = (<>
      <h3 className="ev-tg">Primero, entra con tu cuenta</h3>
      <p className="ev-ax-x">{unToque ? 'Es gratis y toma un minuto. Vuelves justo aquí y te anotamos en ' + titulo + '.' : 'Es gratis y toma un minuto. Al volver, abre este evento y te anotamos en ' + titulo + '.'}</p>
      {lista()}
      <Ab>
        {unToque ? <B onClick={() => (enLista ? conPermiso() : setP({ k: 'nuevo' }))}>{enLista ? 'Entrar y anotarme' : 'Entrar'}</B> : <B onClick={entrar}>Entrar</B>}
        <K onClick={cerrar}>Ahora no</K>
      </Ab>
    </>);
  } else if (p.k === 'nuevo') {
    cuerpo = (<>
      <h3 className="ev-tg">Tu primera vez</h3>
      <p className="ev-ax-x">Así te va a llamar el host. Se pregunta una sola vez.</p>
      <label htmlFor="ev-ax-n">¿Cómo te llamas al rapear?</label>
      <input id="ev-ax-n" maxLength={24} autoComplete="off" value={aka} onChange={(e) => setAka(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); datos(); } }} />
      <label htmlFor="ev-ax-p">¿De dónde eres?</label>
      <select id="ev-ax-p" value={cc} onChange={(e) => setCc(e.target.value)}>
        <option value="">Elige tu país</option>
        {PAISES.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
      </select>
      <p className="ev-ax-e" role="alert">{falta}</p>
      {unToque && sinSesion ? <p className="ev-ax-x">Entras con tu cuenta y quedas en la lista con el mismo toque.</p> : null}
      <Ab><B onClick={datos}>{unToque && sinSesion ? 'Entrar y anotarme' : 'Anotarme'}</B><K onClick={cerrar}>Ahora no</K></Ab>
    </>);
  } else if (p.k === 'antes') {
    cuerpo = (<>
      <h3 className="ev-tg">{sup ? 'Está lleno: vas de suplente' : 'Te anotamos en la lista'}</h3>
      <p className="ev-ax-x">{sup ? 'Los ' + cupos + ' cupos ya están. Si alguien se baja, entra el primer suplente.' : 'Tu nombre y tu bandera quedan en la lista de ' + sv + '. No tienes que escribir nada en ningún lado.'}</p>
      {lista()}
      <Ab><B onClick={() => anotar()}>{sup ? 'Anotarme de suplente' : 'Anotarme'}</B><K onClick={cerrar}>Ahora no</K></Ab>
    </>);
  } else if (p.k === 'fuera') {
    const extra = enLista ? undefined : { aka: aka || A.aka, cc: cc || A.cc };
    cuerpo = (<>
      <h3 className="ev-tg">Todavía no estás en {sv}</h3>
      <p className="ev-ax-x">{unToque ? 'Con un toque entras y quedas en la lista. Te va a pedir permiso, y sólo sirve para entrar a ese servidor.' : 'Entra al servidor y vuelve: con un toque más quedas en la lista.'}</p>
      {lista()}
      {unToque ? <Ab><B onClick={() => conPermiso(extra)}>Entrar y anotarme</B><K onClick={cerrar}>Ahora no</K></Ab> : (
        <Ab>
          {inv || url ? <a className="ev-ax-b" href={inv || url} target="_blank" rel="noopener">Entrar a {sv}</a> : null}
          <K onClick={() => anotar(extra)}>Ya entré: anotarme</K>
          <K onClick={cerrar}>Ahora no</K>
        </Ab>
      )}
    </>);
  } else if (p.k === 'paso' || p.k === '') {
    junta = true;
    cuerpo = (<><h3 className="ev-tg">Un segundo</h3><p className="ev-ax-x" role="status">Te estamos anotando.</p></>);
  } else if (p.k === 'listo') {
    const n = sinMi.length + 1;
    cuerpo = (<>
      <h3 className="ev-tg">{sup ? 'Ya eres suplente' : 'Ya estás en la lista'}</h3>
      <p className="ev-ax-x">Eres el {sup ? 'suplente ' + (n - cupos) : n}. {sup ? 'Si se libera un lugar, entras y te avisamos.' : vivo ? 'Ya empezó: entra a la sala para que el host te vea.' : 'Todo listo, no tienes que escribir nada en ningún lado.'}</p>
      {lista(1)}
      <ul className="ev-ax-p">
        {vivo ? null : <li><i>1</i><span>Quince minutos antes te avisamos.</span></li>}
        <li className={campana ? 'ok' : ''}><i>{vivo ? 1 : 2}</i><span>{sup ? 'Si se libera un lugar, te avisamos al momento.' : 'Cuando te toque rapear, te avisamos al momento.'}
          <K onClick={prender}>{campana ? 'Avisos prendidos' : 'Prender mis avisos'}</K></span></li>
        <li><i>{vivo ? 2 : 3}</i><span>¿No vas a poder? Bájate antes de que te llamen y no pierdes tu racha.</span></li>
      </ul>
      <Ab>
        {vivo && url ? <a className="ev-ax-b" href={url} target="_blank" rel="noopener">Entrar a la sala</a> : <B onClick={cerrar}>Listo</B>}
        <K onClick={bajar}>Bajarme</K>
      </Ab>
    </>);
  } else if (p.k === 'baja') {
    cuerpo = (<>
      <h3 className="ev-tg">Te bajamos</h3>
      <p className="ev-ax-x">Tu lugar queda libre para otro y tu racha sigue igual. Si cambias de idea, vuelve cuando quieras.</p>
      {lista()}
      <Ab><B onClick={() => anotar()}>Anotarme otra vez</B><K onClick={cerrar}>Cerrar</K></Ab>
    </>);
  } else if (p.k === 'no') {
    const [h, x, b, q] = (NO[p.e] || NO.sin_permiso)(sv, p.r, liga);
    junta = true;
    const hace = () => {
      if (q === 're') { anotar(); return; }
      cerrar();
      if (q === 'so' && ir) ir('cuenta/soporte');
      if (q === 'ev' && ir) ir('eventos');
    };
    cuerpo = (<>
      <h3 className="ev-tg">{h}</h3>
      <p className="ev-ax-x">{x}</p>
      {CON_LISTA.includes(p.e) ? lista() : null}
      <Ab>
        {q === 'ir' && url ? <a className="ev-ax-b" href={url} target="_blank" rel="noopener" onClick={cerrar}>{b}</a> : <B onClick={hace}>{b}</B>}
        {q === 'x' || q === 'ev' ? null : <K onClick={cerrar}>Ahora no</K>}
      </Ab>
    </>);
  }
  return (
    <Hoja abierta alCerrar={alCerrar} fondo="papel" className="ev-ax" etiqueta={'Anotarte en ' + titulo}>
      <div className={'ev-ax-g' + (junta ? ' j' : '')}>
        <div className="ev-ax-l" style={conEscena(c.sv)}>
          <Escudo sv={c.sv} t={64} className="ev-ax-s" />
          <mark>{vivo ? 'En vivo' : c.sh ? 'Hoy' : hora(c.t)}</mark>
          <h2 className="ev-tg">{titulo}</h2>
          <p>{[formatoTxt(c.mod), sv].filter(Boolean).join(', en ')}.</p>
        </div>
        <div className="ev-ax-r" ref={der}>{cuerpo}</div>
      </div>
    </Hoja>
  );
}

/**
 * El botón de un evento por venir. Prendido, abre la ventana (`abrir(c)`, de quien tiene la `VentanaAnotar`); apagado, lleva a
 * donde hoy se anota la gente. Sin ningún lugar a dónde ir, no se dibuja.
 */
export function BotonAnotar({ liga, c, estado, abrir, chico }) {
  const id = idMsg(c.link);
  const vivo = utc(c.t).getTime() <= liga.ahora.getTime();
  const yoK = liga.yo ? liga.yo.k : '';
  const anot = liga.anotados({ link: c.link });
  const pos = yoK ? anot.findIndex((x) => x.f && x.f.k === yoK) : -1;
  const mio = pos >= 0 || !!(estado && (estado.ev || []).includes(id));
  const cupos = c.px ? parseInt((/\d+/.exec(String(c.px.cupos || '')) || [''])[0], 10) || 0 : 0;
  const sup = cupos > 0 && (pos >= 0 ? pos >= cupos : anot.length >= cupos);
  const texto = mio ? (sup ? (pos >= 0 ? 'Eres suplente ' + (pos - cupos + 1) : 'Eres suplente') : 'Estás en la lista') : sup ? 'Anotarme de suplente' : 'Anotarme';
  if (estado && estado.on && id && abrir) {
    return <Boton tono={mio ? 'v' : 'm'} hecho={mio} chico={chico} className="ev-bt" onClick={() => abrir(c)}>{texto}</Boton>;
  }
  const d = aDonde(liga, c, vivo);
  if (!d) return null;
  if (mio) return <Boton tono="v" hecho chico={chico} className="ev-bt" href={d.url}>{texto}</Boton>;
  return <Boton tono="m" chico={chico} className="ev-bt" href={d.url}>{d.que === 'ins' ? (sup ? 'Anotarme de suplente' : 'Anotarme') : d.que === 'sv' ? 'Entrar al servidor' : 'Ver el anuncio'}</Boton>;
}
