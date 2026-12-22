// 🎭 TU ESTILO DE JUEGO, en el Inventario. Rehecho el 28/11/2026: «la página de los espacios».
//
// Dlx, 28/11/2026: «Hacer la página de estilos más colorida, mi hermano, y cambiar todo… Quiero que se desbloquee por
// cantidad de eventos, o sea experiencia. Digamos la primera la desbloqueas con la tarjeta competitiva a los 10 eventos, la
// segunda a 20 quizás y la tercera a 40». Y del mismo día: que sirva también para quien todavía no tiene 10 eventos (hoy, la
// mayoría): nada de un muro gris de «bloqueado», los 18 estilos a todo color como algo a lo que se aspira, cuánto te falta
// y qué hacer ahora.
//
// LO QUE MANDA (las reglas viven en bot/juegos.py, `LUGAR_EVENTOS`: esta página las lee de `juegos_reglas.json`):
//   · TRES ESPACIOS que se abren con eventos (los que cuentan para el Competitivo, `evc`, de toda tu carrera): el 1.º a los
//     10 —el mismo día que tu carta Competitiva—, el 2.º a los 20 y el 3.º a los 40. Los tres los eliges tú; cada uno tiene
//     su cambio por temporada (`juegoElige()` en bot/avisos.js, con `lugar`).
//   · LOS NIVELES 0 A 3 son del ESTILO y se ganan en los eventos de estilo: jugar uno da el 1 y el podio sube uno.
//   · 🎨 LA PÁGINA ES DE COLORES, LA CARTA NO. Cada estilo tiene su color y cada familia el suyo (`COLOR`, `FAM`): acá
//     ayudan a reconocerlos. En las cuatro cartas cada una pone su acabado y la familia es la FORMA (CLAUDE.md: el
//     rojo ya es el rango A). Por eso los colores viven sólo acá y no en el catálogo de la carta.
//   · LOS ESTADOS: sin cuenta (entra con Discord), sin verificar (verifícate), con menos de 10 eventos (lo que te falta, y
//     qué jugar hoy: con 2 o menos, los eventos para los nuevos), y con 10, 20 o 40 (los espacios abiertos). Ninguno es un
//     callejón: siempre hay un paso siguiente.
//
// Lo de antes que sigue: «Lo usan» con las caras, el estilo grande con los rayos, el próximo evento de estilo y la escalera.
import { useEffect, useId, useRef, useState } from 'react';
import CAT from './estilos_juego.json';
import REG from './juegos_reglas.json';
import { pasePost } from './pase.js';
import { limpio, siglaDe, utc } from './liga.js';
import { Cara, accion } from './piezas.jsx';

const FAMILIA = {
  ATAQUE: ['Ataque', 'Lo que le haces al rival y al público'],
  FOCO: ['Foco', 'El medio campo: cómo suena cada barra'],
  CABEZA: ['Cabeza', 'Lo que lees, piensas y contestas'],
};
const FORMA_NOMBRE = { rombo: 'Rombo', circulo: 'Círculo', escudo: 'Escudo' };
const FORMA_DE = Object.fromEntries(CAT.familias);
const ESTILO = Object.fromEntries(CAT.estilos.map(([k, n, f, d, ic]) => [k, { k, n, f, d, ic }]));
// 🎨 los colores de la página (medidos: todos dan ≥5,4:1 contra el negro de la página y contra la tinta oscura del ícono)
const FAM = { ATAQUE: '#FF4433', FOCO: '#1EC8FF', CABEZA: '#B678FF' };
const COLOR = {
  punchline: '#FF4433', burla: '#FF9A1F', agresividad: '#FF2E63', showman: '#FFD23F', delivery: '#FF5FB4', poeta: '#FF7E5F',
  flow: '#1EC8FF', doble_tempo: '#4D8DFF', metrica: '#17DDB8', estructuras: '#7C83FF', tecnicas: '#4FE37E', cazafla: '#B4E33D',
  respuesta: '#B678FF', ingenio: '#E86BFF', coherencia: '#9D8CFF', conceptos: '#CF8BFF', referencias: '#FF7AD9', frio: '#9EDCFF',
};
const colorDe = (k) => COLOR[k] || FAM[(ESTILO[k] || {}).f] || '#29B298';
const OSC = 'rgba(8,8,14,.9)';
const BORDE = 8; // el de la Competitiva (`CARTAS` en comun/estilos_juego.py)
const TINTA = '#0b0b12';
// 🐣 el canal de los eventos para los nuevos de DRA (bot/premium_nuevos.py, `CANAL_NUEVOS`; DRA es bot/paneles_dra.py `GUILD`)
const NUEVOS_URL = 'https://discord.com/channels/841017460341604382/1516285712805265519';
const UM = Array.isArray(REG.lugar_ev) && REG.lugar_ev.length === 3 ? REG.lugar_ev : [10, 20, 40];
// 🔁 cuántos eventos de un estilo jugados dan el nivel 2 sin podio (Dlx, 28/11/2026: «jugar varias veces suma»)
const J2 = Number(REG.jugar_2) || 3;

/** Un estilo dibujado como en las cartas (`comun/estilos_juego.py`, de donde sale la geometría): la forma de su familia y el
 * nivel por el borde y los aros, que van hacia ADENTRO: 0 borde punteado · 1 borde entero · 2 un aro por dentro · 3 encendida
 * con el aro blanco. El cuerpo es el de la Competitiva, con `c` de color. Con `vivo`, la forma llena de su color y el ícono
 * oscuro (la grilla de la página: se reconoce de lejos) */
export function Insignia({ k, nivel = 1, tam = 52, c = '#F4F4F6', vivo = false }) {
  const id = 'ji' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const e = ESTILO[k];
  if (!e) return null;
  const forma = FORMA_DE[e.f];
  const d = CAT.formas[forma];
  const m = CAT.margen;
  const j = { d, strokeLinejoin: 'round' };
  const dentro = (w, color, i) => <path key={i} {...j} fill="none" stroke={color} strokeWidth={w} clipPath={`url(#${id}c)`} />;
  const llena = !vivo && nivel >= 3;
  const s0 = CAT.ico[forma] * (!vivo && nivel >= 2 ? CAT.ico_aro[forma] : 1);
  const cuerpo = vivo ? <path {...j} fill={c} stroke={c} strokeWidth="5" /> : (<>
    <defs><clipPath id={id + 'c'}><path d={d} /></clipPath></defs>
    <path {...j} fill={llena ? c : '#15151F'} />
    {nivel === 2 ? <path {...j} fill={c} fillOpacity=".32" /> : null}
    {nivel === 1 ? dentro(BORDE + 5, 'rgba(8,8,14,.75)') : null}
    {(CAT.aros[nivel] || []).map(([w, que], i) => dentro(2 * (BORDE + w), que === 'osc' ? OSC : que === 'claro' ? '#fff' : c, i))}
    <path {...j} fill="none" stroke={c} strokeWidth={BORDE}
      {...(nivel === 0 ? { pathLength: 100 * CAT.puntos[forma], strokeDasharray: '62 38', strokeDashoffset: 31 } : {})} />
  </>);
  const L = tam / (1 + (2 * m) / 100);            // el lado del viewBox de 100, dentro de la caja con margen
  const s = (s0 * L) / 100;
  const cx = ((50 + m) * L) / 100, cy = ((CAT.ico_y[forma] + m) * L) / 100;
  return (
    <span className="jg-ins" style={{ width: tam, height: tam }} aria-hidden="true">
      <svg viewBox={`-${m} -${m} ${100 + 2 * m} ${100 + 2 * m}`}>{cuerpo}</svg>
      <i style={{ left: cx - s / 2, top: cy - s / 2, width: s, height: s, opacity: !vivo && nivel === 0 ? 0.88 : 1, background: vivo || llena ? TINTA : '#fff',
        WebkitMaskImage: `url(${e.ic})`, maskImage: `url(${e.ic})` }} />
    </span>
  );
}

/** Los tres rombitos del nivel: llenos los que tienes */
function Pips({ n, c }) {
  return (
    <span className="jg-pips" style={{ '--c': c }} aria-label={'Nivel ' + n + ' de 3'}>
      {[1, 2, 3].map((i) => <i key={i} className={i <= n ? 'on' : ''} />)}
    </span>
  );
}

const CAND = <svg className="jg-cand" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10V7a5 5 0 0 1 10 0v3h1.5v11h-13V10H7zm2.5 0h5V7a2.5 2.5 0 0 0-5 0v3z" fill="currentColor" /></svg>;

const ERROR = {
  ya: 'Ya usaste el cambio de ese espacio esta temporada: el próximo, cuando arranque la que viene.',
  sin_verificar: 'Para elegir tu estilo tienes que estar verificado (Miembro de DRA).',
  cerrado: 'Ese espacio todavía está cerrado: se abre con más eventos.',
  repetido: 'Ese estilo ya está en otro de tus espacios.',
};
const evs = (n) => n + (n === 1 ? ' evento' : ' eventos');
// la escalera: qué es cada nivel
const ESCALERA = [
  ['Elegido', 'Lo pusiste en un espacio y todavía no competiste en uno de sus eventos'],
  ['Competiste en uno', 'Un evento de estilo de ese estilo'],
  ['Podio, o ' + J2 + ' disputados', 'Un podio (1.º, 2.º o 3.º) en un evento de ese estilo, o competir en ' + J2 + ' de sus eventos'],
  ['El tope', 'Otro podio después del 2. Se queda de una temporada a la otra'],
];
// dónde cae cada número en la pista: tres tramos parejos (0–10, 10–20, 20–40), así el 10 no queda pegado al borde
const POS = (n) => {
  const [a, b, c] = UM;
  if (n <= 0) return 0;
  if (n < a) return (n / a) * 33.33;
  if (n < b) return 33.33 + ((n - a) / (b - a)) * 33.33;
  if (n < c) return 66.66 + ((n - b) / (c - b)) * 33.34;
  return 100;
};

export default function EstiloJuego({ liga, dc, k, Titulo }) {
  const [d, setD] = useState(dc ? undefined : null);
  const [sel, setSel] = useState('');
  const [pide, setPide] = useState(null);           // {lugar, juego}: lo que espera tu «Confirmar»
  const [ocup, setOcup] = useState(false);
  const [msg, setMsg] = useState('');
  const detR = useRef(null);
  useEffect(() => {
    if (!dc) { setD(null); return; }
    pasePost('juego-mio', {}).then((r) => setD(r && r._ok ? r : null));
  }, [dc && dc.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (d === undefined) return <p className="ves-nota">Cargando tus estilos…</p>;
  const conCuenta = !!dc;
  const dueno = !!(d && d.dueno);
  const verificado = !!(dc && dc.clave) || dueno;
  const fila = liga && k ? ((liga.T && liga.T[k]) || (liga.X && liga.X[k]) || null) : null;
  // 🔓 tus eventos: los del objeto (toda tu carrera, los manda el ciclo); si el objeto todavía no los sabe, los del Competitivo
  // de tu fila (`evc ?? ev`, la regla del Ranking)
  const conUm = !!(d && Array.isArray(d.um) && d.um.length === 3);
  const um = conUm ? d.um : UM;
  const exp = conUm ? Number(d.exp) || 0 : fila ? (typeof fila.evc === 'number' ? fila.evc : Number(fila.ev) || 0) : 0;
  // 🎟️ el objeto ya sabe quién conserva su 1.º lugar por haber elegido antes de la regla (`abre`); sin él, se cuenta acá
  const abre = dueno ? 3 : conUm && typeof d.abre === 'number' ? d.abre : um.filter((u) => exp >= u).length;
  const eleg = (d && Array.isArray(d.elegidos) ? d.elegidos : [(d && d.juego) || '', '', '']).map((x) => (ESTILO[x] ? x : ''));
  const puedeL = (d && Array.isArray(d.puedeL)) ? d.puedeL : [!!(d && d.puede), true, true];
  const niveles = (d && d.niveles) || {};
  const cuantos = (d && d.cuantos) || {};
  const nivelDe = (x) => Number(niveles[x]) || 0;
  const lugarDe = (x) => eleg.indexOf(x);           // -1 si no está en ninguno
  const e = ESTILO[sel] || ESTILO[eleg.find(Boolean)] || ESTILO.punchline;
  const ce = colorDe(e.k);
  const proxU = abre < 3 ? um[abre] : 0;
  const faltan = proxU ? Math.max(0, proxU - exp) : 0;

  // 📅 los próximos eventos: los anunciados que todavía no empezaron; los de nuevos, del calendario (`nv`)
  const ahora = liga ? liga.ahora : Date.now();
  const proximos = (liga && typeof liga.proximos === 'function' ? liga.proximos() : [])
    .filter((p) => utc(p.cuando) > ahora && !(liga.esCancelado && liga.esCancelado(p)))
    .sort((a, b) => utc(a.cuando) - utc(b.cuando)).slice(0, 3);
  const cal = (liga && liga.d && liga.d.calendario) || [];
  const nuevos = cal.filter((c) => c.nv && utc(c.t) > ahora).sort((a, b) => utc(a.t) - utc(b.t)).slice(0, 2);
  const deEstilo = cal.filter((c) => c.je && utc(c.t) > ahora).sort((a, b) => utc(a.t) - utc(b.t));
  const px = deEstilo.find((c) => limpio(c.je).toLowerCase() === e.n.toLowerCase()) || deEstilo[0] || null;
  const novato = conCuenta && verificado && exp <= 2 && !dueno;

  const ver = (x) => {
    setSel(x);
    setPide(null);
    setMsg('');
    // 📱 en el celular la grilla queda lejos del estilo grande: se sube a verlo
    const h = detR.current;
    if (h && h.getBoundingClientRect().top < 0) {
      const quieto = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      h.scrollIntoView({ block: 'start', behavior: quieto ? 'auto' : 'smooth' });
    }
  };
  const poner = (lugar, juego) => {
    if (ocup) return;
    setOcup(true);
    pasePost('juego-elige', { juego, lugar }).then((r) => {
      setOcup(false);
      setPide(null);
      if (r && r._ok) {
        setD(r);
        setMsg('Listo: ' + ESTILO[juego].n + ' va en tu espacio ' + lugar + '. Tus cartas lo muestran con la próxima corrida del ciclo.');
      } else {
        setMsg(ERROR[r && r.error] || 'No se pudo guardar. Prueba de nuevo en un rato.');
      }
    });
  };

  // ── 🛤️ LA PISTA: cuántos llevas y dónde se abre cada espacio ──────────────────────────────────────────────────────────
  let cab, sub, cta = null;
  if (!conCuenta) {
    cab = <>Tus estilos se abren <b>compitiendo</b></>;
    sub = 'A los ' + um[0] + ' eventos eliges tu primer estilo y se desbloquea tu carta Competitiva; a los ' + um[1] + ' el segundo y a los ' + um[2] + ' el tercero. Entra con Discord para ver cuántos llevas.';
    cta = <button type="button" className="ves-btn negro" onClick={accion.entrar}>Entrar con Discord</button>;
  } else if (!verificado) {
    cab = <>Primero, <b>verifícate</b></>;
    sub = 'Los estilos van en tus cuatro cartas, y las cartas son de los Miembros de DRA. Verifícate y acá vas a ver cuántos eventos llevas y cuánto te falta.';
    cta = <a className="ves-btn negro" href="#/cuenta/verificar">Cómo me verifico</a>;
  } else if (dueno) {
    cab = <>Los tres espacios, <b>abiertos</b></>;
    sub = 'Como dueño, tienes todo desbloqueado. Elige un estilo abajo y ponlo en el espacio que quieras.';
  } else if (abre === 0) {
    cab = <>Llevas <b>{exp}</b> de {um[0]} eventos</>;
    sub = 'Te faltan ' + evs(faltan) + ' para elegir tu primer estilo y desbloquear tu carta Competitiva.';
  } else if (abre < 3) {
    cab = <>Llevas <b>{exp}</b> eventos</>;
    sub = 'Tu espacio ' + (abre + 1) + ' se abre a los ' + proxU + ': te ' + (faltan === 1 ? 'falta 1 evento' : 'faltan ' + evs(faltan)) + '.';
  } else {
    cab = <>Llevas <b>{exp}</b> eventos</>;
    sub = 'Tienes los tres espacios abiertos. Ahora, a subirles el nivel en los eventos de estilo.';
  }
  const fill = dueno ? 100 : POS(exp);
  const pista = (
    <section className="jg-ruta" aria-label="Tu camino a los tres espacios">
      <div className="jg-ruta-t">
        <span className="jg-ceja">Tu camino</span>
        <h3>{cab}</h3>
        <p>{sub}</p>
        {cta}
      </div>
      <div className="jg-pista" role="img" aria-label={conCuenta && verificado ? 'Llevas ' + evs(exp) + ' de ' + um[2] : 'Los espacios se abren a los ' + um.join(', ') + ' eventos'}>
        <div className="jg-riel"><u style={{ width: (conCuenta && verificado ? fill : 0) + '%' }} /></div>
        <span className="jg-hito cero" style={{ left: '0%' }}><b>0</b></span>
        {um.map((u, i) => {
          const ok = (conCuenta && verificado && i < abre);
          const x = eleg[i];
          return (
            <span key={u} className={'jg-hito' + (ok ? ' ok' : '')} style={{ left: POS(u) + '%', '--c': ok && x ? colorDe(x) : undefined }}>
              <i className="jg-nodo">{ok ? (x ? <Insignia k={x} tam={34} vivo c={colorDe(x)} /> : <em>{i + 1}</em>) : CAND}</i>
              <b>{u}</b>
              <small>Espacio {i + 1}</small>
              {i === 0 ? <small className="jg-hito-c">+ tu Competitiva</small> : null}
            </span>
          );
        })}
        {conCuenta && verificado && !dueno && exp > 0 && exp < um[2] ? <span className="jg-yo" style={{ left: fill + '%' }}>Tú</span> : null}
      </div>
    </section>
  );

  // ── 🧭 QUÉ HACER AHORA, para quien todavía no abrió el 1.º (o no entró) ──────────────────────────────────────────────
  const evLi = (n, sv, t, link) => (
    <li key={n + t}>
      <b>{limpio(n)}</b>
      <span>{siglaDe(sv)} · {liga.dia(t)}</span>
      {link ? <a href={link} target="_blank" rel="noopener noreferrer">Ver el anuncio ↗</a> : null}
    </li>
  );
  const ahoraEl = abre === 0 || !conCuenta || !verificado ? (
    <section className="jg-ahora">
      {novato || !conCuenta || !verificado ? (
        <div className="jg-nuevos">
          <span className="jg-ceja">Para los nuevos</span>
          <b>{novato ? 'Arranca por un evento para los nuevos' : '¿Recién llegas? Hay eventos para los nuevos'}</b>
          <p>Son en DRA, con gente que también está empezando. Competir en uno te regala el Pase Premium de la temporada.</p>
          {nuevos.length ? <ol className="jg-evs">{nuevos.map((c) => evLi(c.n, c.sv, c.t, c.link))}</ol> : null}
          <a className="ves-btn blanco" href={NUEVOS_URL} target="_blank" rel="noopener noreferrer">Ir a #evento-nuevos en DRA ↗</a>
        </div>
      ) : null}
      <div className="jg-prox">
        <span className="jg-ceja">Los próximos eventos</span>
        <b>{proximos.length ? 'Cada evento que compites suma' : 'Todavía no hay uno anunciado'}</b>
        {proximos.length ? <ol className="jg-evs">{proximos.map((p) => evLi(p.nombre, p.sv, p.cuando, p.link))}</ol>
          : <p>Los eventos se anuncian todos los días en los servidores de la Liga. Activa la campana y te avisamos.</p>}
        <a className="ves-btn" href="#/eventos">Ver todos los eventos</a>
      </div>
    </section>
  ) : null;

  // ── 🃏 TUS TRES ESPACIOS ──────────────────────────────────────────────────────────────────────────────────────────────
  const espacios = (
    <section className="jg-esp" aria-label="Tus tres espacios">
      {[0, 1, 2].map((i) => {
        const abierto = conCuenta && verificado && i < abre;
        const x = eleg[i];
        const c = x ? colorDe(x) : '#3A3D45';
        if (!abierto) {
          const falta = conCuenta && verificado ? Math.max(0, um[i] - exp) : 0;
          return (
            <article key={i} className="jg-ec cerr">
              <span className="jg-ec-n">Espacio {i + 1}</span>
              <span className="jg-ec-ic">{CAND}</span>
              <b>Se abre a los {um[i]}</b>
              <small>{conCuenta && verificado ? (falta === 1 ? 'Te falta 1 evento' : 'Te faltan ' + evs(falta)) : i === 0 ? 'Junto con tu carta Competitiva' : 'Cuentan todos tus eventos'}</small>
              {x ? <small className="jg-ec-g">Guardado: {ESTILO[x].n}. Vuelve cuando se abra.</small> : null}
            </article>
          );
        }
        return (
          <article key={i} className={'jg-ec' + (x ? ' lleno' : ' vacio')} style={{ '--c': c }}>
            <span className="jg-ec-n">Espacio {i + 1}{x ? ' · nivel ' + nivelDe(x) : ''}</span>
            <button type="button" className="jg-ec-ic" onClick={() => (x ? ver(x) : null)} disabled={!x} aria-label={x ? 'Ver ' + ESTILO[x].n : 'Espacio vacío'}>
              {x ? <Insignia k={x} nivel={nivelDe(x)} tam={64} c={c} /> : <em>+</em>}
            </button>
            <b>{x ? ESTILO[x].n : 'Libre'}</b>
            {x ? <Pips n={nivelDe(x)} c={c} /> : null}
            <small>{x ? (puedeL[i] ? 'Puedes cambiarlo una vez esta temporada' : 'Ya usaste su cambio de esta temporada') : 'Elige un estilo abajo y ponlo acá'}</small>
          </article>
        );
      })}
    </section>
  );

  // ── 🎮 EL ESTILO QUE ESTÁS MIRANDO, en grande ────────────────────────────────────────────────────────────────────────
  const lg = lugarDe(e.k);
  let acciones = null;
  if (!conCuenta) {
    acciones = <button type="button" className="ves-btn blanco" onClick={accion.entrar}>Entrar con Discord para elegirlo</button>;
  } else if (!verificado) {
    acciones = <a className="ves-btn blanco" href="#/cuenta/verificar">Verifícate para elegirlo</a>;
  } else if (pide) {
    const viejo = eleg[pide.lugar - 1];
    acciones = (
      <div className="jg-conf">
        <p>{viejo ? <>Cambias <b>{ESTILO[viejo].n}</b> por <b>{e.n}</b> en tu espacio {pide.lugar}. Es el único cambio de ese espacio esta temporada.</>
          : <><b>{e.n}</b> va en tu espacio {pide.lugar}. Después lo puedes cambiar una vez por temporada.</>}</p>
        <button type="button" className="ves-btn" disabled={ocup} onClick={() => setPide(null)}>Cancelar</button>
        <button type="button" className="ves-btn blanco" disabled={ocup} onClick={() => poner(pide.lugar, e.k)}>{ocup ? 'Guardando…' : 'Confirmar'}</button>
      </div>
    );
  } else if (lg >= 0) {
    acciones = <span className="jg-es">En tu espacio {lg + 1}</span>;
  } else if (abre === 0) {
    acciones = <p className="jg-falta">{CAND}<span>Lo eliges a los {um[0]} eventos: te {faltan === 1 ? 'falta 1' : 'faltan ' + faltan}.</span></p>;
  } else {
    acciones = (
      <div className="jg-poner">
        {[0, 1, 2].slice(0, abre).map((i) => {
          const x = eleg[i];
          const bloq = !!x && !puedeL[i];
          return (
            <button key={i} type="button" className={'ves-btn' + (x ? '' : ' blanco')} disabled={bloq} title={bloq ? ERROR.ya : undefined}
              onClick={() => setPide({ lugar: i + 1, juego: e.k })}>
              {x ? 'Cambiar por ' + ESTILO[x].n : 'Ponerlo en el espacio ' + (i + 1)}
            </button>
          );
        })}
      </div>
    );
  }
  const quienes = ((d && d.quienes) || {})[e.k] || [];
  const nUsan = cuantos[e.k] || 0;
  const nombreDe = (x) => ((liga && ((liga.T && liga.T[x]) || (liga.X && liga.X[x]))) || {}).n || x;
  const nv = nivelDe(e.k);
  const detalle = (
    <section className="jg-det" ref={detR} data-fondo={e.n} style={{ '--c': ce }} aria-live="polite">
      <span className="jg-big" key={e.k}>
        <i className="jg-rayos" aria-hidden="true" />
        <Insignia k={e.k} nivel={lg >= 0 || nv ? nv : 3} tam={typeof window !== 'undefined' && window.innerWidth < 760 ? 104 : 150} c={ce} />
      </span>
      <div className="jg-det-t">
        <em style={{ color: FAM[e.f] }}>{FAMILIA[e.f][0]} · {FORMA_NOMBRE[FORMA_DE[e.f]]}</em>
        <b style={{ '--n': Math.max(7, e.n.length) }}>{e.n}</b>
        <p>{e.d}</p>
        <div className="jg-det-niv">
          <Pips n={nv} c={ce} />
          <span>{nv ? 'Tu nivel en este estilo: ' + nv + ' de 3' : conCuenta && verificado ? 'Todavía no competiste en un evento de este estilo' : 'Se sube en sus eventos de estilo'}</span>
        </div>
        {nUsan ? (
          <div className="jg-usan">
            {quienes.length ? (
              <span className="jg-caras">
                {quienes.slice(0, 5).map((x) => <Cara key={x} liga={liga} k={x} nombre={nombreDe(x)} cls="jg-cara" />)}
                {nUsan > 5 ? <em>+{nUsan - 5}</em> : null}
              </span>
            ) : null}
            <small>{nUsan === 1 ? '1 lo lleva en su carta' : nUsan + ' lo llevan en su carta'}</small>
          </div>
        ) : null}
        {acciones}
      </div>
    </section>
  );

  // ── 🗂️ LOS 18, POR FAMILIA, A TODO COLOR ─────────────────────────────────────────────────────────────────────────────
  const grilla = (
    <div className="jg-fams">
      {CAT.familias.map(([fam, forma]) => (
        <section key={fam} className={'jg-fam f-' + forma} style={{ '--f': FAM[fam] }}>
          <header>
            <b>{FAMILIA[fam][0]}</b>
            <span>{FORMA_NOMBRE[forma]} · {FAMILIA[fam][1]}</span>
          </header>
          <div className="jg-6" role="radiogroup" aria-label={'Estilos de ' + FAMILIA[fam][0]}>
            {CAT.estilos.filter((x) => x[2] === fam).map(([x, n, , desc]) => {
              const c = colorDe(x);
              const l = lugarDe(x);
              const nx = nivelDe(x);
              return (
                <button key={x} type="button" role="radio" aria-checked={e.k === x} onClick={() => ver(x)}
                  className={'jg-q' + (e.k === x ? ' on' : '') + (l >= 0 ? ' mio' : '')} style={{ '--c': c }}>
                  {l >= 0 ? <i className="jg-q-l">Espacio {l + 1}</i> : nx ? <i className="jg-q-l gan">Nivel {nx}</i> : null}
                  <Insignia k={x} tam={62} vivo c={c} />
                  <b>{n}</b>
                  <small>{desc}</small>
                  {nx ? <Pips n={nx} c={c} /> : null}
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );

  // ── 🪜 CÓMO SE SUBE, y el próximo evento de estilo ───────────────────────────────────────────────────────────────────
  const pie = (
    <div className="jg-pie">
      <section>
        <Titulo extra={<small className="ves-de">se quedan de una temporada a la otra</small>}>Cómo se sube de nivel</Titulo>
        <ol className="jg-esc" style={{ '--c': ce }}>
          {ESCALERA.map(([t, s], n) => (
            <li key={n} className={conCuenta && (lg >= 0 || nv) ? (n === nv ? 'on' : n < nv ? 'ya' : '') : ''}>
              <Insignia k={e.k} nivel={n} tam={46} c={ce} />
              <b>Nivel {n}</b><span>{t}</span><small>{s}</small>
            </li>
          ))}
        </ol>
      </section>
      <section className="jg-px" style={{ '--c': px ? colorDe((CAT.estilos.find((y) => y[1].toLowerCase() === limpio(px.je).toLowerCase()) || [])[0]) : '#29B298' }}>
        <span className="jg-ceja">Próximo evento de estilo</span>
        {px ? (<>
          <b>{limpio(px.n)}</b>
          <span>{limpio(px.je)} · {siglaDe(px.sv)} · {liga.dia(px.t)}</span>
          <a className="ves-btn" href="#/eventos">Ver en Eventos</a>
        </>) : (<>
          <b>Todavía no hay uno anunciado</b>
          <span>Cuando DRA anuncie un evento de estilo, aparece acá. Competir en él te da el nivel 1 de ese estilo, competir {J2} te da el 2 y el podio te sube uno.</span>
        </>)}
      </section>
    </div>
  );

  return (
    <div className="jg">
      {d === null && conCuenta ? <p className="ves-nota">Todavía no puedo leer tus estilos: se habilita en unas horas.</p> : null}
      {msg ? <p className="ves-msg" role="status">{msg}</p> : null}
      {pista}
      {ahoraEl}
      {espacios}
      {detalle}
      {grilla}
      {pie}
      <p className="ves-nota jg-nota">Tus estilos van en tus cuatro cartas y cada una les pone lo suyo: la Temporada su color, la Competitiva el metal de tu rango, la Servidor el fondo de tu servidor y la de País tu bandera. La familia es la forma. Los colores de esta página son para reconocerlos.</p>
    </div>
  );
}
