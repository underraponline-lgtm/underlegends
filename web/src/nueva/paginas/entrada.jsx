// La Entrada: lo primero que ve alguien que nunca vino. Qué es la Liga, qué puede hacer, entrar con su cuenta y sus
// primeros pasos. Las clases son las de la maqueta; su CSS es `entrada.css`, todo bajo `.en`.
//
// ⚠️ Sin dato no hay pieza: cuántos rapean ahora, el evento de hoy, las noticias, las comunidades y las tarjetas salen de la
// Liga y de `/api/ahora`. Lo que no llega no se dibuja. No lleva radio ni nada flotando.
// ⚠️ Cuándo se abre sola no se decide aquí: esta página vive en su ruta (`#/entrada`).
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { usarCss } from '../../css.js';
import css from './entrada.css?inline';
import { limpio, normNombre, num, quienMira, utc } from '../../liga.js';
import { useAhora } from '../../ahora_mismo.jsx';
import { Boton, Cara, Escudo, Foto, Tarjeta, escena } from '../piezas.jsx';
import { Camino, Salas } from './entrada_pasos.jsx';

const W = typeof window !== 'undefined' ? window : {};

/** Los dibujos de las cuatro puertas, dentro del R2 público. ⚠️ Las fotos de la maqueta (la mano, la capucha y el micro) no van
 *  hasta saber de quién son: el micro de «Tomas el micro» es un dibujo nuestro */
export const ESCENAS = {
  rapear: 'web/ia-microfono.webp',
  batallas: 'web/ia-metro.webp',
  competir: 'web/ia-mercado.webp',
  plaza: 'web/ia-plaza.webp',
};
const img = (liga, k) => { const r2 = liga && liga.d && liga.d.r2; return r2 ? r2 + '/' + ESCENAS[k] : ''; };

const VUELTA = 'lg:en-vuelta';
/** Entrar con su cuenta. Al volver, quien ya tiene cuenta sigue al Lobby */
function entrar() {
  try { sessionStorage.setItem(VUELTA, '1'); } catch (e) { /* vuelve aquí mismo */ }
  if (W.urlLogin) location.href = W.urlLogin('s');
}

/** La letra gigante: llena el ancho, diga lo que diga. En el celular, cada palabra en su renglón */
function Letra({ a, b }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const L = ref.current;
    if (!L) return undefined;
    const cabe = () => {
      const s = Array.from(L.children);
      const an = L.clientWidth;
      if (!an) return;
      s.forEach((x) => { x.style.fontSize = ''; });
      L.style.fontSize = '100px';
      const w = s.map((x) => x.offsetWidth || 1);
      const chico = W.matchMedia && W.matchMedia('(max-width:680px)').matches;
      if (chico) {
        L.style.fontSize = '';
        s.forEach((x, i) => { x.style.fontSize = Math.min((100 * an) / w[i], W.innerHeight * 0.19) + 'px'; });
        return;
      }
      const junto = w[0] + w[1] + 22;
      L.style.fontSize = Math.max(40, Math.min((100 * an) / junto, W.innerHeight * 0.3, 330)) + 'px';
    };
    cabe();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(cabe).catch(() => {});
    W.addEventListener('resize', cabe);
    return () => W.removeEventListener('resize', cabe);
  }, [a, b]);
  return <div className="let gr" ref={ref} aria-hidden="true"><span>{a}</span><span className="tu">{b}</span></div>;
}

// ── 1. la portada ──
function Portada({ liga, dc, ir, nombre, setNombre }) {
  const ahora = useAhora();
  const [texto, setTexto] = useState('');
  const caja = useRef(null);
  const titulo = useRef(null);
  const llamadas = (ahora && Array.isArray(ahora.ll) ? ahora.ll : []).filter((x) => x && x.p > 0);
  const rapean = llamadas.reduce((n, x) => n + (Number(x.p) || 0), 0);
  const svs = [];
  llamadas.forEach((x) => { if (x.sv && !svs.includes(x.sv) && svs.length < 2) svs.push(x.sv); });
  // el próximo evento, si es hoy
  const hoy = useMemo(() => {
    const t0 = liga.ahora || Date.now();
    const xs = ((liga.d && liga.d.calendario) || []).filter((e) => e && e.t && !e.jugado && utc(e.t) > t0).sort((p, q) => utc(p.t) - utc(q.t));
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
  return (
    <header className="bat">
      <div className="esc" aria-hidden="true">
        <Foto className="fon" src={escena(liga, 'escena')} lazy={false} />
        <Letra a={nombre ? 'Sigue' : '¿Quién'} b={nombre ? dice : 'sigue?'} />
      </div>
      <div className={'an pie' + (nombre ? ' ya' : '')}>
        <div>
          <h1>Aquí encuentras<br />con quién rapear</h1>
          <p className="su">Freestyle por voz, en vivo. Rapeas, compites o sólo escuchas.</p>
          {rapean || hoy ? (
            <p className="vio">
              {svs.length ? <span className="lgs" aria-hidden="true">{svs.map((s) => <Escudo key={s} sv={s} t={38} />)}</span> : null}
              <span>{rapean ? <b>{num(rapean)} rapeando ahora. </b> : null}{hoy ? <span className="hh">Evento {hoy}</span> : null}</span>
            </p>
          ) : null}
          <div className="acc"><Boton onClick={sigue}>{dc ? 'Ir al Lobby' : 'Entrar gratis'}</Boton></div>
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
                <input id="en-nom" ref={caja} placeholder="Tu nombre de rapero" autoComplete="off" maxLength={18} spellCheck={false} value={texto} onChange={(e) => setTexto(e.target.value)} />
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
      <ul className="ops">{P.map(([k, r, t, x], i) => (
        <li key={k} className={on === i ? 'on' : undefined}>
          <button type="button" className="op" onClick={() => ir(r)} onPointerEnter={() => setOn(i)} onFocus={() => setOn(i)}>
            <Foto src={img(liga, k)} className="fo" />
            {k === 'competir' && mejor ? <Tarjeta k={mejor.k} chica className="tar" /> : null}
            <i aria-hidden="true" />
            <span><b className="gr">{t}</b><small>{x}</small></span>
          </button>
        </li>
      ))}</ul>
    </div></section>
  );
}

// ── 3. así de fácil ──
function Facil({ liga, nombre }) {
  const ahora = useAhora();
  const salas = (ahora && Array.isArray(ahora.salas) ? ahora.salas : []).filter((s) => s && s.e);
  return (
    <section className="fac"><div className="an">
      <h2>Así de fácil</h2>
      <ol className="pas">
        <li><span className="gr">Entras</span><p>Un toque y ya estás. No pagas nada.</p>
          <div className="obj"><div className="pase"><i className="cin x3" /><small>Tu entrada</small><b>{nombre || 'Tu nombre'}</b><em>Gratis</em></div></div></li>
        <li><span className="gr">Eliges sala</span><p>{salas.length ? 'Suenan las 24 horas. Toca una y oye su ritmo.' : 'Hay salas con beat a toda hora. Entras a la que quieras.'}</p>
          {salas.length ? <div className="obj"><Salas salas={salas} /></div> : null}</li>
        <li><span className="gr">Tomas el micro</span><p>O te quedas a escuchar. Nadie te obliga el primer día.</p>
          <div className="obj mic" aria-hidden="true"><div className="mq"><b className="gr">{nombre || 'Tu turno'}</b>
            <svg viewBox="0 0 120 170" fill="none"><rect x="34" y="4" width="52" height="92" rx="26" fill="currentColor" /><path d="M42 30h36M42 46h36M42 62h36" stroke="var(--m)" strokeWidth="6" strokeLinecap="round" /><path d="M14 66v8a46 46 0 0 0 92 0v-8M60 120v30M32 162h56" stroke="currentColor" strokeWidth="13" strokeLinecap="round" /></svg></div></div></li>
      </ol>
    </div></section>
  );
}

// ── 5. esto acaba de pasar ──
function Muro({ liga, ir }) {
  const filas = useMemo(() => {
    if (!liga.muroListo) return [];
    const out = [];
    for (const it of liga.muroLimpio()) {
      if (!it || ['anuncio', 'promo', 'liga', 'pase', 'svlunes', 'svchat', 'svsemana', 'svmeta'].includes(it.tipo)) continue;
      let x = null;
      try { x = liga.itemMuro(it); } catch (e) { x = null; }
      if (x && x[1]) out.push({ id: it.id || out.length, t: String(x[1]).replace(/\bcartas\b/g, 'tarjetas').replace(/\bcarta\b/g, 'tarjeta'), v: x[2] || [], c: x[3] || '', d: x[4] || null, sv: it.sv || '' });
      if (out.length >= 4) break;
    }
    return out;
  }, [liga]);
  if (filas.length < 2) return null;
  const abrir = (d) => {
    if (d && d.carta) return ir('r/' + encodeURIComponent(d.carta));
    if (d && d.perfil) return ir('r/' + encodeURIComponent(d.perfil));
    if (d && d.llave != null) return ir('llave/' + encodeURIComponent(d.llave));
    if (d && d.ruta) return ir(d.ruta);
    return ir('publicaciones');
  };
  return (
    <section className="mur"><div className="an">
      <div className="tit"><h2>Esto acaba de pasar</h2><button type="button" className="lk" onClick={() => ir('publicaciones')}>Ver todo</button></div>
      <div className={'afi afi' + filas.length}>{filas.map((f, i) => {
        const k = f.v[0] === 'carta' || f.v[0] === 'cara' ? f.v[1] : '';
        return (
          <button key={f.id} type="button" className={'af a' + (i + 1)} onClick={() => abrir(f.d)}>
            {i === 0 || i === 2 ? <i className={'cin ' + (i ? 'x1' : 'x3')} /> : null}
            <span className="gr">{f.t}</span>
            {f.c ? <small>{f.c.charAt(0).toUpperCase() + f.c.slice(1)}</small> : null}
            {f.v[0] === 'carta' && k ? <Tarjeta k={k} carta={f.v[2] || 'temporada'} chica className="cao" />
              : k ? <Cara k={k} t={0} className="car2" /> : null}
            {f.sv ? <Escudo sv={f.sv} t={58} className="lo" /> : null}
          </button>
        );
      })}</div>
    </div></section>
  );
}

// ── 6. las comunidades ──
const GIROS = [-7, 5, -3, 8, -6, 4, 9, -5, 3, -8, 6, -4, 7, -9, 5, -2, 8, -6, 3, -7, 4, -5];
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
        <li key={s.sv} style={{ '--g': GIROS[i % GIROS.length] + 'deg', '--y': ((i % 3) - 1) * 8 + 'px' }}>
          <button type="button" onClick={() => ir('sv/' + encodeURIComponent(s.sigla || s.sv))} aria-label={s.nombre || s.sigla || s.sv} title={s.nombre || undefined}>
            <Escudo sv={s.sv} t={0} />
          </button>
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
  const dc = quienMira().dc || null;
  const [nombre, setNombre] = useState('');
  // quien volvió de entrar con su cuenta ya no es nuevo: sigue al Lobby
  useEffect(() => {
    let vuelve = false;
    try { vuelve = sessionStorage.getItem(VUELTA) === '1'; if (vuelve) sessionStorage.removeItem(VUELTA); } catch (e) { vuelve = false; }
    if (vuelve && dc && dc.id) ir('');
  }, [dc && dc.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <main className="en">
      <Portada liga={liga} dc={dc} ir={ir} nombre={nombre} setNombre={setNombre} />
      <Puertas liga={liga} ir={ir} />
      <Facil liga={liga} nombre={nombre} />
      <Camino liga={liga} dc={dc} ir={ir} entrar={entrar} />
      <Muro liga={liga} ir={ir} />
      <Comunidades liga={liga} ir={ir} />
      <Tarjetas liga={liga} dc={dc} ir={ir} nombre={nombre} />
      <Preguntas />
      <section className="fin">
        <div className="an">
          <h2 className="gr">{nombre ? <><span>{nombre},</span><span>sigues tú</span></> : <><span>Te están</span><span>esperando</span></>}</h2>
          <p>El micro ya está prendido. Faltas tú.</p>
          <Boton onClick={dc ? () => ir('') : entrar}>{dc ? 'Ir al Lobby' : 'Entrar gratis'}</Boton>
        </div>
      </section>
    </main>
  );
}
