// Cuatro ventanas del dibujo final, sobre la ventana común (`ventana.jsx`):
//   <VentanaEmblemas xs={emblemasDe(…)} …/>  los emblemas en grande, con sus niveles y lo que pide el que sigue
//   <VentanaPais …/>       «¿De qué país eres?»: manda el pedido de siempre (`/api/avisos/pedido`, tipo `pais`)
//   <VentanaRecuperar …/>  «Recupera tu cuenta»: el mismo pedido, tipo `cuenta` (o `hackeo` si se la hackearon)
//   <VentanaInstalar …/>   «Tenla en tu pantalla»: los pasos de cada aparato y el aviso de instalar del navegador
import { useEffect, useMemo, useState } from 'react';
import { usarCss } from '../css.js';
import { ROL_COLOR, Arte, TIER } from '../emblemas.jsx';
import { PAIS, limpio, norm } from '../liga.js';
import { accion } from '../piezas.jsx';
import { Bandera, Boton, Cara } from './piezas.jsx';
import { Ventana } from './ventana.jsx';
import css from './ventanas_cuenta.css?inline';

const W = window;

/* ───────── los emblemas ───────── */
// qué es y cómo se gana, dicho igual para el tuyo y el de otro
const QUE = {
  owner: ['El dueño de Under Legends', 'Hay uno solo.'], admin: ['Cuida toda la página', 'Lo da el dueño de la Liga.'],
  moderador: ['Corrige y cuida la página', 'Lo da el dueño de la Liga.'], asistente: ['Ayuda a los moderadores', 'Lo da el dueño de la Liga.'],
  socio: ['Dueño de un servidor de la Liga', 'Lo tiene quien trajo a su comunidad.'], staff: ['Staff de un servidor', 'Lo da la Liga a quien ayuda en el suyo.'],
  organizador: ['Arma eventos', 'Lo tiene quien organiza y lleva eventos hasta el campeón.'], jurado: ['Vota quién gana', 'Lo tiene quien es jurado en los eventos.'],
  host: ['Conduce los eventos', 'Lo tiene quien presenta y lleva la llamada.'],
  fundador: ['Estuvo aquí desde antes', 'Se lo llevó quien se verificó antes de que arrancara la primera temporada. Ya no se puede ganar.', 'Sólo lo tienen quienes llegaron antes que nadie.'],
  lider: ['Lleva una crew', 'Lo tiene quien lidera una crew de la Liga.'], antig: ['Tiempo en la Liga', 'Cuenta desde el primer evento, y crece solo.'],
  pase: ['El nivel más alto en el Pase', 'Se gana subiendo de nivel en el Pase de la temporada.'], racha: ['Días seguidos en la página', 'Se gana entrando cada día, sin saltarse ninguno.'],
  seguidores: ['Gente que lo sigue', 'Crece cada vez que alguien toca «Seguir» en su perfil.'], coleccion: ['Tarjetas conseguidas', 'Se gana juntando tarjetas distintas en la colección.'],
  promotor: ['Promos en los servidores', 'Se gana compartiendo batallas y temas en los canales de promociones.'], aplausos: ['Felicitaciones recibidas', 'Se gana cuando felicitan lo que sale en Publicaciones.'],
  embajador: ['Gente que trajo', 'Se gana invitando raperos que se verifican y compiten.'], voz: ['Vota en los premios del mes', 'Se gana votando, un mes tras otro.'],
};
const nomE = (e) => (e.id === 'pase' ? 'Pase Rapero' : e.n);
/** `xs`: lo que devuelve `emblemasDe()`; `mio`: quien mira es el dueño, y puede elegir cuáles muestra */
export function VentanaEmblemas({ abierta, alCerrar, xs, nombre, mio, ir }) {
  usarCss('n-ventanas-cuenta', css);
  const [i, setI] = useState(0);
  useEffect(() => { if (abierta) setI(0); }, [abierta]);
  const e = xs[i] || xs[0];
  if (!e) return null;
  const Q = QUE[e.id] || [e.n, ''], co = e.esc ? TIER[e.t][1] : ROL_COLOR[e.rol] || '#E7B622', sig = e.esc && e.esc[e.t + 1];
  // hasta seis niveles a la vez: los primeros, o los últimos si ya va por ahí
  const de = e.esc ? Math.max(0, Math.min(e.t - 2, e.esc.length - 6)) : 0, P = e.esc ? e.esc.slice(de, de + 6) : [];
  return (
    <Ventana abierta={abierta} alCerrar={alCerrar} k="n" className="eb" titulo={nomE(e)}
      v={<><span className="eb-g fd-se" key={e.id} style={{ '--ec': co }}><Arte g={e.g} t={e.t} px={230} unico={e.unico} rol={e.rol} /></span>
        <b className="gr eb-n" style={{ background: e.esc ? co : 'var(--v)' }}>{e.esc ? TIER[e.t][0] : 'Único'}</b></>}
      p={<div className="eb-t" role="group" aria-label={'Los emblemas de ' + limpio(nombre)}>{xs.map((x, n) => (
        <button key={x.id} type="button" aria-pressed={n === i} onClick={() => setI(n)}><Arte g={x.g} t={x.t} px={46} unico={x.unico} rol={x.rol} /><span>{nomE(x)}</span></button>))}</div>}>
      <p><b>{Q[0]}.</b> {Q[1]}</p>
      {e.esc ? <ol className="eb-p" aria-label="Sus niveles">{P.map(([, t], n) => { const N = de + n; return (
        <li key={N} className={N < e.t ? 'ya' : N === e.t ? 'hoy' : ''} aria-current={N === e.t ? 'step' : undefined}><i style={{ background: TIER[N][1] }} /><b>{TIER[N][0]}</b><span>{t}</span></li>); })}</ol> : null}
      {e.esc ? (sig ? <p className="eb-s">Sigue <b>{TIER[e.t + 1][0]}</b>, con {sig[1].replace(/^nivel/, 'el nivel')}.</p> : <p className="eb-s">Es el nivel más alto que hay.</p>) : Q[2] ? <p className="eb-s">{Q[2]}</p> : null}
      {mio && ir ? <button type="button" className="lk" onClick={() => { alCerrar(); ir('inventario/temporada/emblemas'); }}>Elegir los que muestro</button> : null}
    </Ventana>
  );
}

/* ───────── los pedidos ───────── */
const ERR = { tope: 'Ya tienes tres pedidos esperando. Cuando se resuelvan puedes mandar otro.', perfil: 'Elige tu perfil de la lista.', pais: 'Elige tu país.', texto: 'Falta algo que sólo tú sabrías.' };
const Lista = ({ xs }) => <ul className="fd-ok">{xs.map(([a, b]) => <li key={a}><span><b>{a}</b>{b}</span></li>)}</ul>;
function usePide(alMandar) {
  const [est, setEst] = useState('');
  const manda = (d) => {
    if (typeof W.conCuenta !== 'function') return;
    setEst('va');
    W.conCuenta('/api/avisos/pedido', d, 's').then((j) => {
      if (!j) { setEst(''); return; }
      if (j.ok) { setEst('ok'); if (alMandar) alMandar(); } else setEst(j.status === 401 ? 'Tu sesión se cerró. Entra de nuevo y mándalo.' : ERR[j.error] || 'No se pudo mandar. Prueba de nuevo en un rato.');
    }).catch(() => setEst('Sin conexión: prueba de nuevo.'));
  };
  return [est, setEst, manda];
}
const Entra = ({ para }) => <><p>{para}</p><Boton onClick={() => accion.entrar()}>Entrar</Boton></>;

/** `cc`: su país de hoy; `pedido`: el que ya mandó y sigue en revisión (de `mis-pedidos`) */
export function VentanaPais({ abierta, alCerrar, dc, cc, nombre, pedido, alMandar }) {
  usarCss('n-ventanas-cuenta', css);
  const ya = String(cc || '').toLowerCase();
  const [cp, setCp] = useState('');
  const [est, setEst, manda] = usePide(alMandar);
  useEffect(() => { if (abierta) { setCp(''); setEst(''); } }, [abierta]); // eslint-disable-line react-hooks/exhaustive-deps
  const L = useMemo(() => Object.entries(PAIS).filter(([c]) => c !== 'ae' && c !== 'br').sort((a, b) => a[1].localeCompare(b[1])), []);
  const mando = est === 'ok' ? cp : pedido && pedido.cc;
  if (mando) {
    return (
      <Ventana abierta={abierta} alCerrar={alCerrar} k="n" className="cp ok" titulo="Ya lo pedimos" paso="ok" p={<Boton tono="v" onClick={alCerrar}>Listo</Boton>}
        v={<>{ya ? <Bandera cc={ya} className="cp-b a" /> : null}<Bandera cc={mando} className="cp-b b fd-se" /></>}>
        <p>{ya && PAIS[ya] ? 'De ' + PAIS[ya] + ' a ' : 'Pasas a '}<b>{PAIS[mando] || mando}</b>.</p>
        <Lista xs={[['Lo mira una persona del equipo', 'Mientras tanto sigues con tu bandera de ahora.'], ['Te avisamos en la campana', 'Y va quedando en «Tus pedidos», aquí en tu cuenta.'], ['Cambian tus tarjetas y tu puesto', 'Tus puntos y tu historia no se tocan.']]} />
      </Ventana>
    );
  }
  return (
    <Ventana abierta={abierta} alCerrar={alCerrar} k="n" className="cp" titulo="¿De qué país eres?"
      v={<>{cp || ya ? <Bandera cc={cp || ya} className="cp-b" /> : null}{nombre ? <b className="gr cp-n">{limpio(nombre)}</b> : null}</>}
      p={!dc ? <Entra para="Para pedirlo hace falta tu cuenta." /> : <><p aria-live="polite">{est && est !== 'va' ? est : cp ? 'Cambian tu bandera, tu tarjeta de País y tu puesto. Tus puntos se quedan.' : 'Toca el tuyo.'}</p>
        <Boton disabled={!cp} cargando={est === 'va'} onClick={() => manda({ tipo: 'pais', cc: cp, texto: '' })}>Pedir el cambio</Boton></>}>
      <p>Sale en tus tarjetas, en el Ranking y en las llaves.</p>
      <div className="cp-g" role="group" aria-label="Elige tu país">{L.map(([c, n]) => (
        <button key={c} type="button" aria-pressed={c === (cp || ya)} onClick={() => setCp(c === ya ? '' : c)}><Bandera cc={c} /><span>{n}{c === ya ? <small>Ahora</small> : null}</span></button>))}</div>
    </Ventana>
  );
}

const PASO = ['Ya no puedo entrar', 'Me la hackearon', 'Me hice una nueva'];
export function VentanaRecuperar({ abierta, alCerrar, dc, liga, alMandar }) {
  usarCss('n-ventanas-cuenta', css);
  const [k, setK] = useState(''), [q, setQ] = useState(''), [ps, setPs] = useState(-1), [tx, setTx] = useState('');
  const [est, setEst, manda] = usePide(alMandar);
  useEffect(() => { if (abierta) { setK(''); setQ(''); setPs(-1); setTx(''); setEst(''); } }, [abierta]); // eslint-disable-line react-hooks/exhaustive-deps
  const sin = (s) => norm(s).toLowerCase(), nq = sin(q).trim();
  const res = useMemo(() => {
    if (!nq) return null;
    const M = new Map();
    (liga.d.tabla || []).concat(Object.values(liga.Fx || {})).forEach((f) => { if (f && f.k && !M.has(f.k) && !(liga.yo && liga.yo.k === f.k)) M.set(f.k, f); });
    const L = Array.from(M.values()).filter((f) => sin(limpio(f.n)).includes(nq));
    return L.sort((a, b) => sin(limpio(b.n)).startsWith(nq) - sin(limpio(a.n)).startsWith(nq)).slice(0, 3);
  }, [nq, liga]);
  const x = k ? liga.quienK(k) : null, nom = x ? limpio(x.n) : '', pais = x && x.cc ? PAIS[x.cc] || '' : '', t = tx.replace(/\s+/g, ' ').trim();
  const carta = x && liga.cartaUrl(x.k, 'temporada');
  const v = x ? (carta ? <img className="rc-t fd-se" key={k} src={carta} alt="" /> : <><Cara k={k} n={x.n} t={0} className="rc-f fd-se" lazy={false} /><b className="gr cp-n">{nom}</b></>)
    : <><img className="rc-t q" src={liga.d.r2 + '/web/tj-sin.webp'} alt="" /><b className="gr rc-q">?</b></>;
  if (est === 'ok') {
    return (
      <Ventana abierta={abierta} alCerrar={alCerrar} className="rc" v={v} titulo="Ya lo estamos mirando" paso="ok" p={<Boton onClick={alCerrar}>Listo</Boton>}>
        <p>Si todo cuadra, <b>{nom}</b> pasa solo a esta cuenta. No tienes que hacer nada más.</p>
        <Lista xs={[['Lo mira una persona del equipo', 'Compara lo que escribiste con tu historial.'], ['Te avisamos en la campana', 'Con el sí, o con lo que falte.'], ['Todo vuelve contigo', 'Tarjetas, Puntos de Tienda, Pase y a quién sigues.']]} />
      </Ventana>
    );
  }
  const falta = !x ? 'Busca tu perfil de antes.' : ps < 0 ? 'Dinos qué pasó.' : t.length < 3 ? 'Falta algo que sólo tú sabrías.' : '';
  return (
    <Ventana abierta={abierta} alCerrar={alCerrar} className="rc" v={v} titulo="Recupera tu cuenta"
      p={!dc ? <Entra para="Entra con tu cuenta nueva y pídelo desde ahí." /> : <><p aria-live="polite">{est && est !== 'va' ? est : falta || 'La persona que lo mire compara lo que escribes con tu historial.'}</p>
        <Boton disabled={!!falta} cargando={est === 'va'} onClick={() => manda({ tipo: ps === 1 ? 'hackeo' : 'cuenta', k, texto: PASO[ps] + '. ' + t })}>Recuperarla</Boton></>}>
      {x ? <div className="fd-ju"><Cara k={k} n={x.n} t={0} /><span><b>{nom}</b>{(pais ? pais + '. ' : '') + 'Vuelve con todo lo suyo'}</span><button type="button" className="lk" onClick={() => setK('')}>Cambiar</button></div>
        : <><label className="fd-la" htmlFor="rcb">¿Cómo te llamabas en la Liga?</label>
          <input className="fd-in" id="rcb" type="text" autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder="Tu AKA de antes" value={q} onChange={(e) => setQ(e.target.value)} />
          <div aria-live="polite">{!res ? null : res.length ? <ul className="fd-li">{res.map((f) => (
            <li key={f.k}><button type="button" onClick={() => setK(f.k)}><Cara k={f.k} n={f.n} t={0} /><span><b>{limpio(f.n)}</b>{f.cc ? PAIS[f.cc] || '' : ''}</span><em>Este era yo</em></button></li>))}</ul>
            : <p className="fd-va">No sale nadie con ese nombre. Prueba con el AKA que tenías antes, o sólo con las primeras letras.</p>}</div></>}
      <h3 id="rch">¿Qué pasó?</h3><div className="fd-op" role="group" aria-labelledby="rch">{PASO.map((s, i) => <button key={s} type="button" aria-pressed={i === ps} onClick={() => setPs(i)}>{s}</button>)}</div>
      {ps === 1 ? <p className="fd-va">Primero cambia tu contraseña y la de tu correo. Cuando lo aprobemos, la cuenta vieja deja de entrar aquí.</p> : null}
      <label className="fd-la" htmlFor="rct">Algo que sólo tú sabrías</label><textarea className="fd-in" id="rct" maxLength={300} placeholder="Tu primer evento, quién te invitó, contra quién perdiste una final…" value={tx} onChange={(e) => setTx(e.target.value)} />
    </Ventana>
  );
}

/* ───────── la app en la pantalla ───────── */
const AP = {
  i: ['iPhone', [['Toca Compartir', 'El cuadrito con la flecha hacia arriba, en Safari.'], ['Elige «Agregar a inicio»', 'Baja un poco si no lo ves.'], ['Toca «Agregar»', 'Ya queda junto a tus otras aplicaciones.']]],
  a: ['Android', [['Toca «Instalar»', 'El botón de aquí abajo.'], ['Confirma', 'Tu teléfono te lo pregunta una vez.'], ['Búscala con su ícono', 'El dragón, junto a tus otras aplicaciones.']]],
  c: ['Computadora', [['Toca «Instalar»', 'El botón de aquí abajo. Funciona en Chrome y en Edge.'], ['Confirma', 'El navegador te lo pregunta una vez.'], ['Ábrela desde el escritorio', 'En su propia ventana, sin pestañas.']]],
};
// sin el aviso del navegador (Firefox, Samsung, o ya se cerró una vez), el botón no puede nada: van los pasos del menú
const MENU = { a: [['Abre el menú', 'Los tres puntos de arriba, en Chrome.'], ['Toca «Instalar app»', 'En algunos teléfonos dice «Agregar a la pantalla principal».'], AP.a[1][2]],
  c: [['Mira la barra de direcciones', 'A la derecha sale una pantalla con una flecha, en Chrome y en Edge.'], ['Toca «Instalar»', 'El navegador te lo pregunta una vez.'], AP.c[1][2]] };
const cual = () => { const u = navigator.userAgent || ''; return /iphone|ipad/i.test(u) || (/macintosh/i.test(u) && navigator.maxTouchPoints > 1) ? 'i' : /android/i.test(u) ? 'a' : 'c'; };
export const yaApp = () => !!((W.matchMedia && W.matchMedia('(display-mode: standalone)').matches) || navigator.standalone);
const Tel = () => <div className="in-t" aria-hidden="true"><div>{Array.from({ length: 12 }, (_, i) => (i === 5 ? <i key={i} className="ul fd-se"><img src="/ul-blanco.png" alt="" /></i> : <i key={i} />))}</div></div>;
export function VentanaInstalar({ abierta, alCerrar }) {
  usarCss('n-ventanas-cuenta', css);
  const [ap, setAp] = useState(cual), [ya, setYa] = useState(false), [ev, setEv] = useState(() => W.__instalar || null);
  useEffect(() => { const f = () => setEv(W.__instalar || null); W.addEventListener('lg:instalar', f); return () => W.removeEventListener('lg:instalar', f); }, []);
  useEffect(() => { if (abierta) { setAp(cual()); setYa(yaApp()); } }, [abierta]);
  const pide = async () => {
    try { ev.prompt(); const r = await ev.userChoice; W.__instalar = null; setEv(null); if (r && r.outcome === 'accepted') setYa(true); else alCerrar(); } catch (e) { setEv(null); }
  };
  if (ya) {
    return <Ventana abierta={abierta} alCerrar={alCerrar} className="in" v={<Tel />} titulo="Ya la tienes" paso="ya" p={<Boton onClick={alCerrar}>Listo</Boton>}><p>Búscala con su ícono, el dragón. Se actualiza sola.</p></Ventana>;
  }
  const puede = ev && ap === cual(), pasos = ap === 'i' || puede || ap !== cual() ? AP[ap][1] : MENU[ap];
  return (
    <Ventana abierta={abierta} alCerrar={alCerrar} className="in" v={<Tel />} titulo="Tenla en tu pantalla"
      p={puede ? <><Boton onClick={pide}>Instalar</Boton><button type="button" className="lk" onClick={alCerrar}>Ahora no</button></> : <Boton onClick={alCerrar}>Entendido</Boton>}>
      <p>Queda con su ícono y abre a pantalla completa. No ocupa casi nada.</p>
      <div className="fd-op" role="group" aria-label="Tu dispositivo">{Object.keys(AP).map((k) => <button key={k} type="button" aria-pressed={k === ap} onClick={() => setAp(k)}>{AP[k][0]}</button>)}</div>
      <ol className="fd-ok">{pasos.map(([a, b]) => <li key={a}><span><b>{a}</b>{b}</span></li>)}</ol>
    </Ventana>
  );
}
