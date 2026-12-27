// 🤝 COLABORA: «Hagamos algo juntos». Eliges qué traes (un evento, tu comunidad, beats, video o diseño, premios u
// otra idea), lo cuentas en dos frases y te contesta una persona de la Liga.
//
// Qué dirección abre qué:
//   #/colabora          la página, con «Hagamos un evento» elegido
//   #/colabora/<qué>    con otra cosa elegida: eve, com, bea, vid, mar u otr
// Agregar tu servidor de Discord tiene su propia página (`#/socios/sumar`, de Servidores): aquí sólo se enlaza.
//
// A dónde va: `POST /api/avisos/pedido {tipo:'colabora', que, via, con, texto}` (bot/avisos.js, `validarPedido()`).
// ⚠️ ESA RUTA PIDE TU CUENTA. Con ella, la respuesta llega a tu campana (`via: 'dc'`, sin dejar ningún dato de
// contacto). Sin ella se puede escribir todo, y al mandar se entra primero: lo escrito queda guardado en la pestaña.
// ⚠️ Sólo 401 es «entra con tu cuenta». Con cualquier otra falla lo escrito sigue ahí y se ofrece probar de nuevo.
// ⚠️ Ningún número se escribe aquí: los de «A quién le llegas» salen del lobby, y sin dato no sale ese número.
import { useEffect, useMemo, useRef, useState } from 'react';
import { usarCss } from '../../css.js';
import css from './colabora.css?inline';
import { limpio, num, quienMira, siglaDe } from '../../liga.js';
import { Boton, Cara, Escudo } from '../piezas.jsx';

const W = typeof window !== 'undefined' ? window : {};
/** Las escenas de la maqueta que hoy no están publicadas, con la que va mientras tanto (todas en el R2 público) */
export const ESCENAS = {
  eve: 'web/escena.webp',         // maqueta: img/escena.webp
  com: 'web/ia-plaza.webp',       // maqueta: img/co-gente.webp (kit: co-com.webp)
  bea: 'web/ia-microfono.webp',   // maqueta: img/co-bea.webp
  vid: 'web/ia-metro.webp',       // maqueta: img/ia-estudio.webp (kit: co-vid.webp)
  mar: 'web/ia-mercado.webp',     // maqueta: img/co-premio.webp (kit: co-mar.webp)
  otr: 'web/muro.webp',           // maqueta: img/co-otr.webp
  paso1: 'web/ia-metro.webp',     // maqueta: img/pa-1.webp
  paso2: 'web/ia-microfono.webp', // maqueta: img/ia-dragon-rosa.webp (no se usa: el dragón es de DRA)
  paso3: 'web/ia-plaza.webp',     // maqueta: img/ia-plaza.webp
  org: 'web/escena.webp',         // maqueta: img/ev-FRE.webp
  jur: 'web/ia-metro.webp',       // maqueta: img/po-jur.webp
  host: 'web/ia-microfono.webp',  // maqueta: img/po-host.webp
  dj: 'web/ia-mercado.webp',      // maqueta: img/ev-SGR.webp
  web: 'web/ia-plaza.webp',       // maqueta: img/ev-LCW.webp (kit: po-web.webp)
};

// qué se puede traer: título, bajada, «tú pones», «tú ganas», el ejemplo de la idea, la pregunta de botones y la de texto
const QUE = {
  eve: ['Hagamos un evento', 'Tuyo, con nosotros', ['La idea, el día y quién lo organiza', 'Tu gente, y la nuestra también viene'],
    ['Sale en el calendario y suena en la campana', 'Cada duelo suma en el ranking de la Liga', 'La llave y el podio quedan en la página'],
    'Una compe de duplas entre tu gente y la nuestra, un viernes', ['¿Qué te imaginas?', ['Compe', 'Duplas', 'Cypher', 'En la calle', 'Otra cosa']], ['¿Cuándo te gustaría?', 'Un viernes de enero']],
  com: ['Trae tu comunidad', 'Grupo, plaza, crew o canal', ['Tu gente, tenga el tamaño que tenga', 'Alguien que hable con nosotros'],
    ['Una página con tu nombre, tu gente y tus redes', 'Tus eventos en el calendario de todos', 'Tus raperos en el ranking de la Liga'],
    'Rapeamos los sábados y queremos medirnos con gente de otros lados', ['¿Qué son?', ['Grupo de rap', 'Plaza', 'Crew', 'Canal', 'Otra cosa']], ['¿Cuántos son y de dónde?', 'Unos 40, de varias ciudades']],
  bea: ['Pon tus beats', 'Que se rapee encima de lo tuyo', ['Beats tuyos, sin samples de otros', 'Tu permiso para usarlos'],
    ['Tu crédito a la vista cada vez que suenan', 'Suenan en los eventos, en la página y en los videos', 'Quien los oye llega a tu canal'],
    'Tengo un canal de boombap y quiero que usen mis beats', ['¿Qué haces?', ['Boombap', 'Drill', 'Trap', 'Doble tempo', 'De todo']], ['¿Dónde los oímos?', 'El enlace de tu canal', 'Pon un enlace para oírlos.']],
  vid: ['Graba, edita o diseña', 'Que se vea lo que pasa', ['Grabas eventos, cortas videos o haces afiches', 'Lo que te salga bien, al ritmo que puedas'],
    ['Tu nombre en cada pieza que salga', 'Batallas nuevas todas las semanas para trabajar', 'Tu trabajo delante de nuestras comunidades'],
    'Edito videos cortos y me gustaría hacer los de los viernes', ['¿Qué haces?', ['Grabo', 'Edito', 'Diseño', 'Un poco de todo']], ['¿Dónde vemos algo tuyo?', 'Un enlace, con uno basta']],
  mar: ['Apoya con premios', 'Para marcas, tiendas y amigos', ['Un premio, un producto o tu marca', 'Lo que quieres que la gente sepa de ti'],
    ['Tu nombre en el evento donde se entrega', 'Se lo lleva un campeón de verdad, con su llave a la vista', 'Lo contamos en nuestras redes'],
    'Quiero dar una camiseta al campeón del mes', ['¿Quién eres?', ['Una marca', 'Una tienda', 'Un canal', 'Un amigo']], ['¿Qué te gustaría dar?', 'Una camiseta, un micro']],
  otr: ['Otra idea', 'Cuéntanos y lo vemos', ['Lo que se te ocurra', 'Cómo te gustaría hacerlo'],
    ['Una respuesta de una persona, no de un bot', 'Si se puede, lo armamos contigo'],
    'Se me ocurrió algo para la gente que recién empieza', ['¿Para quién es?', ['Los nuevos', 'Los que ya compiten', 'Todos', 'No sé']], ['¿Qué necesitas de nosotros?', 'Gente, difusión, una mano']],
};
const ORDEN = ['eve', 'com', 'bea', 'vid', 'mar', 'otr'];
const PUESTOS = [['org', 'Organizador', 'Arma la compe y la lleva hasta el campeón'], ['jur', 'Jurado', 'Oye cada batalla y vota quién ganó'],
  ['host', 'Host', 'Presenta a los raperos y sube el ambiente'], ['dj', 'DJ', 'Elige el beat de cada batalla'], ['web', 'Staff de la página', 'Cuida las llaves, los videos y los comentarios']];
const ERR = { que: 'Elige qué quieres traer.', contacto: 'Falta por dónde contestarte.', texto: 'Cuéntanos algo, aunque sea corto.',
  tope: 'Ya tienes tres ideas esperando respuesta. Cuando te contestemos una, manda la que sigue.' };
const BORRADOR = 'lg:borrador:colabora';
const leerBorrador = () => { try { const x = JSON.parse(sessionStorage.getItem(BORRADOR) || 'null'); return x && typeof x === 'object' ? x : {}; } catch (e) { return {}; } };

export default function Colabora({ liga, ruta, ir }) {
  usarCss('n-colabora', css);
  const r2 = liga.d.r2 || '';
  const img = (k) => (r2 && ESCENAS[k] ? r2 + '/' + ESCENAS[k] : '');
  const fondo = (k) => (img(k) ? { backgroundImage: "url('" + img(k) + "')" } : undefined);
  const yo = quienMira(), dc = yo.dc, con = !!(dc && dc.id);
  const nombre = con ? limpio(dc.rapero || (yo.k ? liga.nombreDe(yo.k, '') : '') || dc.n || dc.nombre || '') : '';
  const b0 = useMemo(leerBorrador, []);
  const deRuta = QUE[ruta.partes[0]] ? ruta.partes[0] : '';
  const [cb, setCb] = useState(deRuta || (QUE[b0.cb] ? b0.cb : 'eve'));
  const [resp, setResp] = useState(() => (b0.resp && typeof b0.resp === 'object' ? b0.resp : {}));   // por cada cosa: {c: el botón, t: el texto}
  const [idea, setIdea] = useState(typeof b0.idea === 'string' ? b0.idea : '');
  const [mal, setMal] = useState({});            // qué campo falta y qué decir
  const [msg, setMsg] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [lista, setLista] = useState(null);      // lo que se mandó: {cb, texto}
  const titulo = useRef(null), form = useRef(null);
  useEffect(() => { document.title = 'Colabora · Under Legends'; }, []);
  useEffect(() => { if (deRuta) setCb(deRuta); }, [deRuta]);
  useEffect(() => { try { sessionStorage.setItem(BORRADOR, JSON.stringify({ cb, resp, idea })); } catch (e) { /* sin guardar */ } }, [cb, resp, idea]);
  const c = QUE[cb], r = resp[cb] || { c: '', t: '' };
  const ponR = (o) => setResp(Object.assign({}, resp, { [cb]: Object.assign({}, r, o) }));
  const va = (x) => (e) => { if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; e.preventDefault(); ir(x); };
  const elegir = (k) => {
    setCb(k); setMal({}); setMsg(''); setLista(null);
    // si lo que se abrió no se ve, la página baja hasta ahí; si ya se ve, no se mueve
    const x = titulo.current;
    if (x) { const q = x.getBoundingClientRect(); if (q.top < 80 || q.bottom > (W.innerHeight || 800)) x.scrollIntoView({ block: 'start', behavior: W.matchMedia && W.matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }
  };
  const mandar = (ev) => {
    ev.preventDefault();
    const falta = {};
    if (c[6][2] && !r.t.trim()) falta.t = c[6][2];
    if (idea.trim().length < 3) falta.idea = 'Cuéntanos algo, aunque sea corto.';
    setMal(falta);
    const primero = falta.t ? 'cot' : falta.idea ? 'coi' : '';
    if (primero) { const x = form.current && form.current.querySelector('#' + primero); if (x) x.focus(); return; }
    if (!con) { if (W.urlLogin) location.href = W.urlLogin(); return; }
    const texto = [r.t.trim() ? c[6][0] + ' ' + r.t.trim() : '', idea.trim()].filter(Boolean).join('. ').slice(0, 400);
    setOcupado(true); setMsg('');
    fetch('/api/avisos/pedido', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ tipo: 'colabora', que: (c[0] + (r.c ? ': ' + r.c : '')).slice(0, 40), via: 'dc', con: '', texto }) })
      .then((x) => x.json().catch(() => ({})).then((d) => Object.assign({}, d, { st: x.status }))).catch(() => ({ st: 0 }))
      .then((d) => {
        setOcupado(false);
        if (d.ok) { setLista({ cb, texto: [r.c, r.t.trim(), idea.trim()].filter(Boolean) }); setIdea(''); setResp(Object.assign({}, resp, { [cb]: { c: '', t: '' } })); return; }
        setMsg(d.st === 401 ? 'Entra con tu cuenta para mandarla. Lo que escribiste sigue aquí.'
          : ERR[d.error] || 'No se pudo mandar. Lo que escribiste sigue aquí: prueba de nuevo.');
      });
  };
  const svs = Object.values(liga.svs).filter((s) => s && s.tier).sort((a, b) => a.tier - b.tier || (b.pts || 0) - (a.pts || 0));
  const com = liga.d.comunidad || {};
  const cifras = [[com.personas, 'personas en nuestras comunidades'], [liga.d.gente, 'raperos ya compitieron'], [svs.reduce((t, s) => t + (s.ev || 0), 0), 'eventos en la temporada'], [svs.length, 'comunidades']]
    .filter((x) => x[0] > 0);
  const pasos = [['Nos cuentas', 'Con dos frases alcanza. No hace falta tenerlo todo pensado.', 'paso1'],
    ['Lo hablamos', 'Suena tu campana: te contesta una persona de la Liga y ajustan juntos la idea.', 'paso2'],
    ['Sale con tu nombre', 'Tu crédito va a la vista, en la página y en donde se use.', 'paso3']];
  return (
    <main id="com" className={'co' + (con ? ' co-cta' : '')}>
      <nav className="co-vol" aria-label="Dónde estás"><div className="an">
        <a className="gr" href="#/socios" aria-label="Volver a Servidores" onClick={va('socios')}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" aria-hidden="true"><path d="M21 12H4M11 4.5 3.5 12 11 19.5" /></svg><span>Servidores</span></a>
        <b className="gr" aria-current="page">Colabora</b>
        <a className="gr" href="#/postula" onClick={va('postula')}>Postulaciones</a>
      </div></nav>

      <section className="co-sh" aria-labelledby="cosh1">
        {img(cb) ? <img className="co-sf" src={img(cb)} alt="" /> : null}
        <div className="an co-sg">
          <div className="co-st">
            <h1 className="gr" id="cosh1">Hagamos algo juntos</h1>
            <p>Es para todos: si rapeas, si tienes una marca, un canal, una plaza o sólo una idea. {con ? 'Ya entraste, así que sólo falta tu idea.' : 'Escríbela y entra con tu cuenta para mandarla.'}</p>
            <div className="co-cwy" role="group" aria-label="Cómo quieres colaborar">
              {ORDEN.map((k) => <button type="button" key={k} data-cb={k} aria-pressed={cb === k} style={fondo(k)} onClick={() => elegir(k)}><b>{QUE[k][0]}</b><span>{QUE[k][1]}</span></button>)}
            </div>
          </div>
          <div className={'co-cx' + (cb === 'com' ? ' tb' : '')}>
            <div className="co-cn"><h2 className="gr" ref={titulo} aria-live="polite">{c[0]}</h2></div>
            {cb === 'com' ? (
              <div className="co-ctb" role="group" aria-label="Qué quieres agregar">
                <button type="button" aria-pressed="true">Agregar tu comunidad</button>
                <button type="button" aria-pressed="false" onClick={() => ir('socios/sumar')}>Agregar tu servidor de Discord</button>
              </div>
            ) : null}
            <div className="co-cb">
              {lista && lista.cb === cb ? (
                <div className="co-cy">
                  <h3 className="gr">Listo{nombre ? ', ' + nombre : ''}</h3>
                  <p>Nos llegó tu idea. Te contesta una persona de la Liga y suena tu campana.</p>
                  <blockquote>{lista.texto.map((x, i) => <span key={i}>{x}{i < lista.texto.length - 1 ? <br /> : null}</span>)}</blockquote>
                  <div className="co-bb"><Boton onClick={() => ir('eventos')}>Mira qué hay hoy</Boton><button type="button" className="lk" onClick={() => setLista(null)}>Mandar otra idea</button></div>
                </div>
              ) : (
                <>
                  <div className="co-cp2">
                    <div><h3 className="gr">Tú pones</h3><ul>{c[2].map((x) => <li key={x}>{x}</li>)}</ul></div>
                    <div><h3 className="gr">Tú ganas</h3><ul>{c[3].map((x) => <li key={x}>{x}</li>)}</ul></div>
                  </div>
                  <form id="cocf" ref={form} noValidate onSubmit={mandar}>
                    {con ? (
                      <div className="co-tu"><Cara k={yo.k} n={nombre} t={64} lazy={false} />
                        <p><b>Va a tu nombre{nombre ? ', ' + nombre : ''}</b>Te contestamos aquí mismo, en tu campana. No tienes que dejar ningún dato.</p></div>
                    ) : null}
                    <div className="co-c22">
                      <label className="co-in"><span className={mal.t ? 'mal' : undefined}>{mal.t || c[6][0]}</span>
                        <input id="cot" type="text" maxLength={90} autoComplete="off" placeholder={c[6][1]} value={r.t} onChange={(e) => { ponR({ t: e.target.value }); if (mal.t) setMal({}); }} /></label>
                    </div>
                    <fieldset className="co-vc co-vq"><legend>{c[5][0]}</legend>
                      <div role="group" aria-label={c[5][0]}>
                        {c[5][1].map((x) => <button type="button" key={x} aria-pressed={r.c === x} onClick={() => ponR({ c: r.c === x ? '' : x })}>{x}</button>)}
                      </div></fieldset>
                    <label className="co-in"><span className={mal.idea ? 'mal' : undefined}>{mal.idea || 'Cuéntanos tu idea'}</span>
                      <textarea id="coi" rows={3} maxLength={300} placeholder={'Por ejemplo: ' + c[4]} value={idea} onChange={(e) => { setIdea(e.target.value); if (mal.idea) setMal({}); }} /></label>
                    <div className="co-ce">
                      <Boton type="submit" cargando={ocupado}>{con ? 'Mandar la idea' : 'Entrar y mandarla'}</Boton>
                      <p role="status">{msg || (con ? 'La lee una persona de la Liga, no un bot.' : 'Entras con tu cuenta y lo que escribiste sigue aquí.')}</p>
                    </div>
                  </form>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="co-pa co-p3" aria-labelledby="copa1"><div className="an">
        <div className="co-ca"><h2 className="gr" id="copa1">Cómo sigue</h2></div>
        <ol className="co-pp">
          {pasos.map(([a, b, k], i) => <li key={a}><figure style={fondo(k)}><b className="gr co-pn" aria-hidden="true">{i + 1}</b></figure><h3 className="gr">{a}</h3><p>{b}</p></li>)}
        </ol>
      </div></section>

      {cifras.length || svs.length ? (
        <section className="co-ya2" aria-labelledby="coya1"><div className="an">
          <div className="co-yl"><h2 className="gr" id="coya1">A quién le llegas</h2>
            {cifras.length ? <dl>{cifras.map(([n, x]) => <div key={x}><dt>{x}</dt><dd className="gr">{num(n)}</dd></div>)}</dl> : null}</div>
          {svs.length ? (
            <div><h3 className="gr">Ya están con nosotros</h3>
              <ul>{svs.map((s) => (
                <li key={s.sv}><button type="button" title={limpio(s.nombre || '') || siglaDe(s.sv)} aria-label={siglaDe(s.sv) + ', ' + (limpio(s.nombre || '') || siglaDe(s.sv)) + ': ver su página'}
                  onClick={() => ir('sv/' + encodeURIComponent(siglaDe(s.sv)))}><Escudo sv={s.sv} t={68} className="co-lo" /><b>{siglaDe(s.sv)}</b></button></li>
              ))}</ul></div>
          ) : null}
        </div></section>
      ) : null}

      <section className="co-po" aria-labelledby="copo1"><div className="an">
        <div className="co-ca"><h2 className="gr" id="copo1">¿Prefieres ser parte del equipo?</h2>
          <p>Las postulaciones van aparte. Son para organizar, votar, presentar, poner beats o cuidar la página. Si es tu primera vez, también sirve. <b>Para esto sí necesitas tu cuenta verificada: es gratis y toma un minuto.</b></p></div>
        <ul>{PUESTOS.map(([k, n, d]) => <li key={k}><a href={'#/postula/' + k} data-k={k} style={fondo(k)} onClick={va('postula/' + k)}><b className="gr">{n}</b><span>{d}</span></a></li>)}</ul>
      </div></section>
    </main>
  );
}
