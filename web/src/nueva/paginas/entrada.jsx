// La Entrada: lo primero que ve alguien que nunca vino. Qué es la Liga, qué puede hacer, entrar con su cuenta y sus
// primeros pasos. Las clases son las de la maqueta; su CSS es `entrada.css`, todo bajo `.en`.
//
// ⚠️ Sin dato no hay pieza: cuántos rapean ahora, el evento de hoy, las noticias, las comunidades y las tarjetas salen de la
// Liga y de `/api/ahora`. Lo que no llega no se dibuja. No lleva radio ni nada flotando.
// ⚠️ Cuándo se abre sola no se decide aquí: esta página vive en su ruta (`#/entrada`).
import { videosSolos } from '../ajustes_nueva.js';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { usarCss } from '../../css.js';
import css from './entrada.css?inline';
import { limpio, normNombre, num, quienMira, utc } from '../../liga.js';
import { useAhora } from '../../ahora_mismo.jsx';
import { Boton, Cara, Escudo, Foto, Tarjeta, escena } from '../piezas.jsx';
import { Salas } from './entrada_pasos.jsx';
import { Barra, useFija, usePortada } from './entrada_portada.jsx';
import { quieto as sinMover } from '../../anima.js';
import { alMedir } from '../medida.js';
import { Enlace } from '../enlace.jsx';
import { fotoWeb } from '../../cel.js';

const W = typeof window !== 'undefined' ? window : {};

/** Las fotos y los videos de la maqueta, dentro del R2 público (`web/…`) */
const img = (liga, k) => { const r2 = liga && liga.d && liga.d.r2; return r2 ? r2 + '/web/' + k : ''; };
/** Un videíto mudo por puerta: se baja la primera vez que hace falta y corre uno solo a la vez */
const PUERTA = { rapear: ['rap', '50% 30%'], batallas: ['v-b', '42% 30%'], competir: ['v-m', '45% 30%'], plaza: ['v-p', '50% 30%'] };

const VUELTA = 'lg:en-vuelta';
/** Entrar con su cuenta. Al volver, quien ya tiene cuenta sigue al Lobby */
function entrar() {
  try { sessionStorage.setItem(VUELTA, '1'); } catch (e) { /* vuelve aquí mismo */ }
  if (W.urlLogin) location.href = W.urlLogin('s');
}

// ── 1. la portada ──
function Portada({ liga, dc, ir, nombre, setNombre }) {
  const ahora = useAhora();
  const [texto, setTexto] = useState('');
  const [escribe, setEscribe] = useState(false);
  const caja = useRef(null);
  const titulo = useRef(null);
  const llamadas = (ahora && Array.isArray(ahora.ll) ? ahora.ll : []).filter((x) => x && x.p > 0);
  const rapean = llamadas.reduce((n, x) => n + (Number(x.p) || 0), 0);
  const svs = [];
  llamadas.forEach((x) => { if (x.sv && !svs.includes(x.sv) && svs.length < 2) svs.push(x.sv); });
  // el próximo evento, si es hoy. Un «Duelo» no va: son dos ya elegidos, y a quien recién llega no lo podemos invitar a eso (31/12/2026)
  const hoy = useMemo(() => {
    const t0 = liga.ahora || Date.now();
    const xs = ((liga.d && liga.d.calendario) || []).filter((e) => e && e.t && !e.jugado && e.mod !== 'Duelo' && utc(e.t) > t0).sort((p, q) => utc(p.t) - utc(q.t));
    const d = xs[0] ? liga.dia(xs[0].t) : '';
    return /^hoy /.test(d) ? d : '';
  }, [liga]);
  const fila = useMemo(() => {
    const q = normNombre(nombre);
    return q ? (liga.d.tabla || []).find((f) => normNombre(limpio(f.n)) === q) || null : null;
  }, [liga, nombre]);
  const dice = fila ? limpio(fila.n) : nombre;
  const manda = (e) => {
    e.preventDefault();
    const n = limpio(texto).trim().slice(0, 18);
    if (!n) { if (caja.current) caja.current.focus(); return; }
    setNombre(n);
    setTimeout(() => { if (titulo.current) titulo.current.focus({ preventScroll: true }); }, 0);
  };
  const otro = () => { setNombre(''); setTexto(''); setTimeout(() => { if (caja.current) caja.current.focus(); }, 0); };
  const sigue = dc ? () => ir('') : entrar;
  const ev = (n) => (n === 1 ? 'un evento' : num(n) + ' eventos');
  const P = usePortada({ liga, nombre, dice, escribe });
  return (
    <header className="bat" data-e={P.e} ref={P.caja}>
      {P.atras}
      {P.adelante}
      <Barra dc={dc} ir={ir} entrar={entrar} />
      <div className={'an pie' + (nombre ? ' ya' : '')}>
        <div>
          <h1>Aquí encuentras<br />con quién rapear</h1>
          <p className="su">Freestyle por voz, en vivo. Rapeas, compites o sólo escuchas.</p>
          {rapean || hoy ? (
            <p className="vio">
              {svs.length ? <span className="lgs" aria-hidden="true">{svs.map((s) => <Escudo key={s} sv={s} t={38} />)}</span> : null}
              <span>{rapean ? <b>{num(rapean)} rapeando ahora. </b> : null}{hoy ? <Enlace className="hh" a="eventos">Evento {hoy}</Enlace> : null}</span>
            </p>
          ) : null}
          <div className="acc"><Boton onClick={sigue}>{dc ? 'Ir al Lobby' : 'Entrar gratis'}</Boton>{P.boton}</div>
        </div>
        <div className="hoj"><i className="cin" />
          {nombre ? (
            <div className={'sal' + (fila && liga.cartaUrl(fila.k, 'temporada') ? '' : ' so')}>
              {fila ? <Tarjeta k={fila.k} chica lazy={false} /> : null}
              <div>
                <b ref={titulo} tabIndex={-1}>{dice}{fila ? ', aquí estás' : ', sigues tú'}</b>
                <p>{fila
                  ? (fila.pos ? 'Vas en el puesto ' + fila.pos + ' con ' : 'Llevas ') + ev(fila.ev || 0) + (fila.oro ? ' y ' + (fila.oro === 1 ? 'un título' : fila.oro + ' títulos') : '') + '.'
                  : 'Entra, elige una sala y rapea.' + (hoy ? ' Tu primer evento puede ser hoy.' : '')}</p>
                <Boton chico onClick={sigue}>{dc ? 'Ir al Lobby' : fila ? 'Soy yo, entrar' : 'Entrar y rapear'}</Boton>
                <button type="button" className="lk" onClick={otro}>Otro nombre</button>
              </div>
            </div>
          ) : (
            <form onSubmit={manda}>
              <label htmlFor="en-nom">¿Sigues tú? Escribe tu nombre</label>
              <div className="cam">
                <input id="en-nom" ref={caja} placeholder="Tu nombre de rapero" autoComplete="off" maxLength={18} spellCheck={false} value={texto} onFocus={() => setEscribe(true)} onBlur={() => setEscribe(false)} onChange={(e) => setTexto(e.target.value)} />
                <button type="submit">Sigo yo</button>
              </div>
            </form>
          )}
        </div>
      </div>
    </header>
  );
}

// ── 2. qué quieres hacer: cuatro carteles, el que miras se abre ──
function Puertas({ liga, ir }) {
  const [on, setOn] = useState(0);
  const lista = useRef(null);
  const [va, setVa] = useState({ ve: false, cen: 0 });
  const [suena, setSuena] = useState({});
  const [chico, setChico] = useState(() => !!(W.matchMedia && W.matchMedia('(max-width:740px)').matches));
  const quieto = useMemo(() => !!(sinMover() || (navigator.connection && navigator.connection.saveData)), []);
  useEffect(() => {
    const L = lista.current;
    if (quieto || !L || typeof IntersectionObserver === 'undefined') return undefined;
    const mq = W.matchMedia('(max-width:740px)');
    const cambia = () => setChico(mq.matches);
    mq.addEventListener('change', cambia);
    const cerca = new IntersectionObserver((a) => setVa((x) => ({ ...x, ve: a[0].isIntersecting })), { rootMargin: '120px' });
    cerca.observe(L);
    const medio = new IntersectionObserver((a) => { for (const x of a) if (x.isIntersecting) { const cen = Array.from(L.children).indexOf(x.target); setVa((y) => ({ ...y, cen })); } }, { rootMargin: '-46% 0px -46% 0px' });
    Array.from(L.children).forEach((x) => medio.observe(x));
    return () => { cerca.disconnect(); medio.disconnect(); mq.removeEventListener('change', cambia); };
  }, [quieto]);
  // sólo el que se mira corre; los demás se pausan donde iban
  const cual = va.ve ? (chico ? va.cen : on) : -1;
  useEffect(() => {
    if (quieto || !lista.current || !videosSolos()) return;
    Array.from(lista.current.children).forEach((li, i) => {
      const v = li.querySelector('video');
      if (!v) return;
      if (i !== cual) { v.pause(); return; }
      if (!v.src) v.src = v.dataset.src;
      v.muted = true;
      const p = v.play();
      if (p && p.catch) p.catch(() => { /* sin permiso para moverse: queda la foto */ });
    });
  }, [cual, quieto]);
  const mejor = useMemo(() => (liga.d.tabla || []).reduce((m, f) => ((f.oro || 0) > ((m && m.oro) || 0) ? f : m), null), [liga]);
  const P = [
    ['rapear', 'rival', <>Rapear</>, 'Salas con beat las 24 horas. Entras y le das.'],
    ['batallas', 'videos', <>Ver<br />batallas</>, 'Las mejores finales, con el video completo.'],
    ['competir', 'eventos', <>Competir</>, 'Eventos casi todos los días.' + (mejor && mejor.oro > 1 ? ' ' + limpio(mejor.n) + ' ya ganó ' + mejor.oro + '.' : '')],
    ['plaza', 'plazas', <>Ir a una<br />plaza</>, 'Dónde se rapea en la calle, cerca de ti.'],
  ];
  return (
    <section className="pue"><div className="an">
      <h2>¿Qué quieres hacer?</h2>
      <ul className="ops" ref={lista}>{P.map(([k, r, t, x], i) => (
        <li key={k} className={on === i ? 'on' : undefined}>
          <Enlace a={r} className="op" onPointerEnter={() => setOn(i)} onFocus={() => setOn(i)}>
            <Foto src={img(liga, PUERTA[k][0] + '.webp')} className="fo" style={{ '--p': PUERTA[k][1] }} />
            {quieto || !img(liga, 'x') ? null : <video className={suena[k] ? 've' : undefined} muted loop playsInline preload="none" tabIndex={-1} style={{ '--p': PUERTA[k][1] }} data-src={img(liga, PUERTA[k][0] + '.mp4')} onPlaying={() => setSuena((x) => (x[k] ? x : { ...x, [k]: true }))} />}
            {k === 'competir' && mejor ? <Tarjeta k={mejor.k} chica className="tar" /> : null}
            <i aria-hidden="true" />
            <span><b className="gr">{t}</b><small>{x}</small></span>
          </Enlace>
        </li>
      ))}</ul>
    </div></section>
  );
}

/** Una palabra en un renglón, achicada sólo si no entra en su caja */
function Cabe({ children, className, tag: T = 'span' }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const e = ref.current;
    if (!e) return undefined;
    const cabe = () => {
      e.style.fontSize = '';
      const p = e.parentElement;
      const cs = getComputedStyle(p);
      const an = p.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      if (an > 0 && e.offsetWidth > an) e.style.fontSize = (parseFloat(getComputedStyle(e).fontSize) * an) / e.offsetWidth + 'px';
    };
    return alMedir(e, cabe);
  }, [children]);
  return <T ref={ref} className={className}>{children}</T>;
}

// ── 3. así de fácil ──
function Facil({ liga, nombre }) {
  const ahora = useAhora();
  const salas = (ahora && Array.isArray(ahora.salas) ? ahora.salas : []).filter((s) => s && s.e);
  return (
    <section className="fac"><div className="an">
      <h2>Así de fácil</h2>
      <ol className="pas">
        <li className="pcab" aria-hidden="true"><svg viewBox="0 0 1200 400" preserveAspectRatio="none" width="100%" height="100%"><path pathLength="1" d="M230 215C225 420 330 440 372 356S420 250 470 270M770 300C836 250 850 90 800 130S820 400 900 372 960 250 1010 330 1120 420 1130 470" /></svg></li>
        <li><span className="gr">Entras</span><p>Un toque y ya estás. No pagas nada.</p>
          <div className="obj"><div className="pase"><i className="cin x3" /><small>Tu entrada</small><i className="sel">Dentro</i><Cabe tag="b">{nombre || 'Tu nombre'}</Cabe><em>Gratis</em></div></div></li>
        <li><span className="gr">Eliges sala</span><p>{salas.length ? 'Suenan las 24 horas. Toca una y oye su ritmo.' : 'Hay salas con beat a toda hora. Entras a la que quieras.'}</p>
          {salas.length ? <div className="obj"><Salas salas={salas} /></div> : null}</li>
        <li><span className="gr">Tomas el micro</span><p>O te quedas a escuchar. Nadie te obliga el primer día.</p>
          <div className="obj"><Foto src={fotoWeb(liga.d.r2, 'micro-corte')} className="mi" /></div></li>
      </ol>
    </div></section>
  );
}

// ── 5. esto acaba de pasar ──
/** «Heineken Free», no «HEINEKEN FREE»: el nombre del evento se lee en una frase */
const suave = (s) => { const x = limpio(s); return x === x.toUpperCase() ? x.toLowerCase().replace(/(^|[\s("'-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()) : x; };
/** La última cacería de la semana: quién, a quién y cuánto cobró */
function caceria(liga) {
  const xs = (((liga.d || {}).mw || {}).b || []).filter((b) => b && b.e === 'cazado' && b.c && (b.c.por || []).length && b.k);
  // primero el número uno; si no cayó, la de más puntos
  xs.sort((p, q) => (q.cat === 'rey') - (p.cat === 'rey') || (q.c.por[0].cobra || q.v || 0) - (p.c.por[0].cobra || p.v || 0));
  return xs[0] || null;
}
function Muro({ liga, ir }) {
  const D = useMemo(() => {
    const ll = liga.llavesPorFecha().filter((x) => x.sv && (x.participantes || 0) > 1 && liga.campeon(x).length && !/sin t[ií]tulo/i.test(liga.nombreLlave(x))).slice(0, 4);
    const v = (((liga.d || {}).feed) || []).find((x) => x && x.vid && x.tit);
    return { b: caceria(liga), ll, v };
  }, [liga]);
  const { b, ll, v } = D;
  if (!ll.length) return null;
  const evento = (x) => {
    const g = liga.campeon(x);
    const k = ((x.tabla || []).find((f) => f[1] === 'Campeón') || [])[0];
    const f = (liga.d.tabla || []).find((q) => normNombre(limpio(q.n)) === normNombre(limpio(k || '')));
    const n = x.personas || x.participantes || 0;
    return { g: g.join(' y '), dos: g.length > 1, k: f ? f.k : '', pos: f ? f.pos : 0, n, ev: suave(liga.nombreLlave(x)), sv: limpio((((liga.d || {}).svs || []).find((q) => q && (q.sv === x.sv || q.sigla === x.sv)) || {}).nombre || x.sv), dia: String(liga.dia(liga.fechaLlave(x)) || '').replace(/( ·)? \d{1,2}:\d\d.*$/, '') };
  };
  // el que tiene tarjeta va en el cartel grande, como en la maqueta; el otro, al lado
  const con = Math.max(0, ll.findIndex((x) => { const q = evento(x); return q.k && liga.cartaUrl(q.k, 'temporada'); }));
  const la = ll[con];
  const lb = ll.filter((x) => x !== la)[0];
  const A = evento(la);
  const B = lb ? evento(lb) : null;
  const caz = b ? b.c.por.map((p) => liga.aka(p.n, p.k)).join(' y ') : '';
  const pts = b ? b.c.por[0].cobra || b.v : 0;
  return (
    <section className="mur"><div className="an">
      <div className="tit"><h2>Esto acaba de pasar</h2><button type="button" className="lk" onClick={() => ir('publicaciones')}>Ver todas<span className="mas"> las noticias</span></button></div>
      <div className="afi">
        {b ? (
          <button type="button" className="af a1" onClick={() => ir('llave/' + encodeURIComponent(b.c.n))}>
            <span className="gr"><Cabe>{caz}</Cabe><Cabe>{(b.c.por.length > 1 ? 'cazaron a ' : 'cazó a ') + liga.aka(b.n, b.k)}</Cabe></span>
            <span className="bsc"><b className="gr">Se busca</b><span className="ret"><Cara k={b.k} t={0} /><em className="gr">Cazado</em></span><s className="gr">{num(pts)}</s></span>
            <span className="se"><b>{(b.c.por.length > 1 ? 'Cobraron ' : 'Cobró ') + num(pts) + ' puntos'}</b>{b.cat === 'rey' ? 'por ganarle al número uno, que tenía recompensa' : 'por ganarle a alguien con recompensa'}</span>
          </button>
        ) : null}
        <button type="button" className="af a2" onClick={() => ir('llave/' + encodeURIComponent(la.n))}>
          <span className="gr">{A.g + (A.dos ? ' se llevaron ' : ' se llevó ') + A.ev}</span>
          <span className="col">{'Fue en ' + A.sv + (A.dia ? ', ' + A.dia : '') + '.' + (A.n > 2 ? ' Entraron ' + A.n + ' raperos y sólo quedó' + (A.dos ? 'n ellos.' : ' uno.') : '') + (!A.dos && A.pos && A.pos <= 100 ? ' Va en el puesto ' + A.pos + ' del ranking.' : '')}</span>
          {A.k && liga.cartaUrl(A.k, 'temporada') ? <Tarjeta k={A.k} chica className="cao" /> : null}
          <Escudo sv={la.sv} t={58} className="lo" />
        </button>
        {v ? (
          <button type="button" className="af a3" onClick={() => ir('videos/' + encodeURIComponent(v.vid))}>
            <i className="cin x1" /><i className="cin x2" /><span className="fo"><img src={'https://i.ytimg.com/vi/' + encodeURIComponent(v.vid) + '/hqdefault.jpg'} alt="" loading="lazy" decoding="async" /></span>
            <b>{limpio(String(v.tit).split('|').slice(-1)[0].replace(/#\S+/g, '')).trim() || limpio(v.tit)}</b><small>Mírala aquí mismo</small>
          </button>
        ) : null}
        {B ? (
          <button type="button" className="af a4" onClick={() => ir('llave/' + encodeURIComponent(lb.n))}>
            <span className="gr">{B.g + (B.dos ? ' ganaron ' : ' ganó ') + B.ev}</span><b>{B.sv}</b><small>{B.n + ' raperos' + (B.dia ? ', ' + B.dia : '')}</small>
            <Escudo sv={lb.sv} t={52} className="lo" />
          </button>
        ) : null}
      </div>
    </div></section>
  );
}

// ── 6. las comunidades ──
const GIROS = [-7, 5, -3, 8, -6, 4, 9, -5, 3, -8, 6, -4, 7, -9, 5, -2, 8, -6, 3, -7, 4, -5];
/** Dónde empieza su fila: van de a `a` y de a `a - 1`, y la última queda al centro. Sólo lo lleva el primero de cada fila */
function empieza(i, n, a) {
  for (let j = 0, f = 0; j < n; f++) {
    const cabe = Math.min(a - (f % 2), n - j);
    if (i === j) return a - cabe + 1;
    if (i < j + cabe) return 'auto';
    j += cabe;
  }
  return 'auto';
}

function Comunidades({ liga, ir }) {
  const svs = ((liga.d && liga.d.svs) || []).filter((s) => s && s.sv && liga.logo(s.sv));
  if (svs.length < 3) return null;
  const com = (liga.d && liga.d.comunidad) || {};
  const gente = Number(com.lista) || 0;
  // el número, redondo hacia abajo: «más de 1.400»
  const mas = gente >= 200 ? Math.floor(gente / 100) * 100 : 0;
  return (
    <section className="ser"><i className="ras am" /><div className="an">
      <h2>{mas ? 'Más de ' + num(mas) + ' raperos de ' + svs.length + ' comunidades ya están dentro' : svs.length + ' comunidades ya están dentro'}</h2>
      <ul className="soc">{svs.map((s, i) => (
        <li key={s.sv} style={{ '--pc': empieza(i, svs.length, 11), '--ce': empieza(i, svs.length, 5), '--g': GIROS[i % GIROS.length] + 'deg', '--y': ((i % 3) - 1) * 8 + 'px' }}>
          <Enlace a={'sv/' + encodeURIComponent(s.sigla || s.sv)} aria-label={s.nombre || s.sigla || s.sv} title={s.nombre || undefined}>
            <Escudo sv={s.sv} t={0} />
          </Enlace>
        </li>
      ))}</ul>
    </div><i className="ras ab am" /></section>
  );
}

// ── 7. falta tu tarjeta ──
function Tarjetas({ liga, dc, ir, nombre }) {
  const top = liga.oficiales().filter((f) => liga.cartaUrl(f.k, 'temporada')).slice(0, 4);
  if (top.length < 4) return null;
  const yo = dc && dc.clave && liga.cartaUrl(dc.clave, 'temporada') ? dc.clave : '';
  // el orden de la maqueta: tercero, primero, tú, segundo, cuarto
  const [a, b, c, d] = top;
  const una = (f, r, cl) => <div key={f.k} className={cl} style={{ '--r': r + 'deg' }}><Tarjeta k={f.k} chica etiqueta={'Tarjeta de ' + limpio(f.n) + ', puesto ' + f.pos} onClick={() => ir('r/' + encodeURIComponent(f.k))} /></div>;
  return (
    <section className="car"><div className="an">
      <div className="in">
        <div><h2>{yo ? 'Tu tarjeta ya está' : 'Falta tu tarjeta'}</h2><p>Así van los cuatro primeros de la temporada. {yo ? 'La tuya está en el medio.' : 'Compite una vez y la tuya aparece al lado.'}</p></div>
        <button type="button" className="lk" onClick={() => ir('ranking')}>Ver el ranking</button>
      </div>
      <div className="fil">
        {una(c, -7, 'o3')}{una(a, -3, 'o1')}
        {yo ? <div className="suya" style={{ '--r': '1deg' }}><Tarjeta k={yo} chica onClick={() => ir('r/' + encodeURIComponent(yo))} /></div> : (
          <button type="button" className="mia" style={{ '--r': '1deg' }} onClick={dc ? () => ir('') : entrar}>
            <i className="cin x3" /><span className="gr">Tú</span>
            <svg viewBox="0 0 200 150" fill="currentColor" aria-hidden="true"><path d="M100 6c23 0 37 16 37 40 0 11-3 21-9 29l1 13c30 8 56 21 62 62H9c6-41 32-54 62-62l1-13c-6-8-9-18-9-29C63 22 77 6 100 6z" /></svg>
            <span><b>{nombre || 'Tu nombre'}</b><small>Compite una vez y es tuya</small></span>
          </button>
        )}
        {una(b, 4, 'o2')}{una(d, 8, 'o4')}
      </div>
    </div></section>
  );
}

// ── 8. antes de entrar ──
const NOTAS = [
  ['n', 5, -1.6, 'clamp(120px,14vw,190px)', '¿Tengo que saber rapear?', 'No', 'Hay gente que entra a escuchar, a practicar o a pasar el rato.'],
  ['m', 7, 0.9, 'clamp(120px,14vw,190px)', '¿Cuánto cuesta?', 'Nada', 'Entrar, rapear y competir es gratis.'],
  ['v', 7, -0.8, 'clamp(76px,9.6vw,130px)', '¿Qué necesito?', 'Tu celular basta', 'También sirve la computadora. Si sólo vas a escuchar, ni micrófono te hace falta.'],
  ['', 5, 1.7, 'clamp(70px,7.6vw,104px)', '¿Tengo que competir?', 'Sólo si quieres', 'Muchos entran por las salas y por la gente.'],
];
function Preguntas() {
  return (
    <section className="pre"><div className="an">
      <h2>Antes de entrar</h2>
      <div className="not">{NOTAS.map(([c, col, r, z, q, a, x], i) => (
        <div key={q} className={'no ' + c} style={{ gridColumn: 'span ' + col, '--r': r + 'deg', '--z': z }}>
          {i === 1 ? <i className="cin x3" /> : i === 3 ? <i className="cin x1" /> : null}
          <h3>{q}</h3><span className="gr">{a}</span><p>{x}</p>
        </div>
      ))}</div>
    </div></section>
  );
}

export default function Entrada({ liga, ir }) {
  usarCss('n-entrada', css);
  const fija = useFija();
  const dc = quienMira().dc || null;
  const [nombre, setNombre] = useState('');
  useEffect(() => { if (!dc && W.pasoEntrar) W.pasoEntrar('ent_ve'); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // quien volvió de entrar con su cuenta ya no es nuevo: sigue al Lobby
  useEffect(() => {
    let vuelve = false;
    try { vuelve = sessionStorage.getItem(VUELTA) === '1'; if (vuelve) sessionStorage.removeItem(VUELTA); } catch (e) { vuelve = false; }
    if (vuelve && dc && dc.id) ir('');
  }, [dc && dc.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <main className={'en' + (fija ? ' fija' : '')}>
      <Portada liga={liga} dc={dc} ir={ir} nombre={nombre} setNombre={setNombre} />
      <Puertas liga={liga} ir={ir} />
      <div className="cor"><i className="ras vd" /></div>
      <Facil liga={liga} nombre={nombre} />
      <div className="cor"><i className="ras ne" /></div>
      <Muro liga={liga} ir={ir} />
      <Comunidades liga={liga} ir={ir} />
      <Tarjetas liga={liga} dc={dc} ir={ir} nombre={nombre} />
      <Preguntas />
      <section className="fin">
        <Foto src={img(liga, 'capucha.webp')} className="ff" />
        <div className="an">
          <h2 className="gr">{nombre ? <><span>{nombre},</span><span>sigues tú</span></> : <><span>Te están</span><span>esperando</span></>}</h2>
          <p>El micro ya está prendido. Faltas tú.</p>
          <Boton onClick={dc ? () => ir('') : entrar}>{dc ? 'Ir al Lobby' : 'Entrar gratis'}</Boton>
        </div>
      </section>
    </main>
  );
}
