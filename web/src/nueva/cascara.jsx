// La cáscara de la página nueva: lo que está en todas las páginas. La cabecera con su menú, el buscador, los avisos, tu
// ventana, el pie con las redes, la barra de abajo del celular y ULAYA. Las clases son las de la maqueta (`base.css`).
//
// ⚠️ Un botón sólo se dibuja si lleva a algo que existe. Lo que la página nueva todavía no tiene abre la de hoy: el cruce
// lo resuelve el primer script de la página, con una recarga.
// ⚠️ Lo que flota abajo (`flotantes.jsx`) se dibuja sólo con dato real: un Drop por abrir, la radio si está prendida.
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Volver from './volver.jsx';
import { limpio, norm, num, siglaDe } from '../liga.js';
import { RED_NOMBRE, RED_SVG } from '../redes_ico.jsx';
import { Bandera, Boton, Cara, Escudo, Hoja, Tarjeta, escena } from './piezas.jsx';
import { RedesPremio, useRedesPremio } from './redes_premio.jsx';
import { Abajo, useBarra } from './barra.jsx';
import { esQuieta } from './rutas.js';
import { quiereCamino } from './una_dia.js';
import { burbuja } from './ulaya_burbuja.js';

const W = typeof window !== 'undefined' ? window : {};
const Equipo = lazy(() => import('./equipo.jsx'));

// ── el menú: cada palabra con sus páginas. Las rutas son las de hoy; una que no existe no se escribe ──
export const MENU = [
  ['Lobby', ''],
  ['Videos', 'videos'],
  ['Eventos', 'eventos', [
    ['Calendario', 'eventos', 'Qué hay hoy y esta semana'],
    ['Ligas', 'ligas', 'Cada una con su tabla'],
    ['Competencias', 'competencias', 'Las de la semana'],
    ['Los pros', 'pro', 'FMS, BDM y DEM, con sus fechas'],
  ]],
  ['Ranking', 'ranking', [
    ['Temporada', 'ranking/temporada', 'Todo lo que haces suma'],
    ['Competitivo', 'ranking/competitivo', 'Qué tan bien te va'],
    ['Global', 'ranking/global', 'Todo el rap en español'],
    ['ELO', 'ranking/divisiones', 'A quién le ganas'],
    ['Países', 'ranking/paises', 'Tu bandera contra las demás'],
    ['Crews', 'ranking/crews', 'Los equipos de la semana'],
    ['Servidores', 'ranking/servidores', 'Los que mandan en cada uno'],
    ['Duelos', 'ranking/duelos', 'Quién gana más uno contra uno'],
    ['Podios', 'ranking/podios', 'Campeones y finalistas'],
    ['Rachas', 'ranking/rachas', 'Quién no para de ganar'],
    ['Actividad', 'ranking/eventos', 'Quién compite más'],
    ['Ascensos', 'ranking/ascensos', 'Quién está por subir de liga'],
    ['Se busca', 'ranking/mw', 'Gánales y cobra'],
  ]],
  ['Plazas', 'plazas'],
  ['Comunidad', 'publicaciones', [
    ['Publicaciones', 'publicaciones', 'Lo que va pasando y lo que dicen'],
    ['Buscar rival', 'rival', 'Una batalla amistosa, cuando quieras'],
    ['Crews', 'crews', 'Arma la tuya o únete a una'],
    ['Servidores', 'socios', 'Los lugares donde se rapea'],
    ['Tarjetas', 'tarjetas', 'La de cada rapero'],
    ['Salón de la fama', 'salon', 'Los que ya ganaron'],
    ['Invita y gana', 'invitar', 'Trae gente y llévate premios'],
    ['Guía', 'guia', 'Cómo funciona todo'],
  ]],
  ['Tienda', 'tienda', [
    ['La Tienda', 'tienda', 'Ropa, marcos y fondos'],
    ['Pase Rapero', 'pase', 'Niveles con premio'],
    ['Misiones', 'pase/misiones', 'Misiones y Tareas, de hoy y de la semana'],
    ['Drops', 'pase/drops', 'Ábrelos y mira qué te toca'],
    ['Inventario', 'inventario', 'Todo lo que ya es tuyo'],
  ]],
];
// qué palabra del menú queda marcada en cada página
const DE_MENU = { '': 'Lobby', eventos: 'Eventos', llave: 'Eventos', ligas: 'Eventos', competencias: 'Eventos', pro: 'Eventos', ranking: 'Ranking', global: 'Comunidad', competencia: 'Comunidad',
  videos: 'Videos', plazas: 'Plazas', publicaciones: 'Comunidad', comunidad: 'Comunidad', rival: 'Comunidad', crews: 'Comunidad', crew: 'Comunidad', socios: 'Comunidad', sv: 'Comunidad',
  tarjetas: 'Comunidad', salon: 'Comunidad', invitar: 'Comunidad', guia: 'Comunidad', cambios: 'Comunidad', soporte: 'Comunidad', colabora: 'Comunidad', postula: 'Comunidad', postulaciones: 'Comunidad', tienda: 'Tienda', pase: 'Tienda', inventario: 'Tienda' };

const Lupa = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 21 21" /></svg>;
const Campana = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><path d="M5 17h14l-1.8-2.6V10a5.2 5.2 0 0 0-10.4 0v4.4zM10 20.5h4" /></svg>;

/** Lo que guarda la campana (`window.BANDEJA`, bot/paginas/social.js), al día con `lg:bandeja` */
function useBandeja(dc) {
  const [, setN] = useState(0);
  useEffect(() => {
    const f = () => setN((n) => n + 1);
    W.addEventListener('lg:bandeja', f);
    if (typeof W.pedirBandeja === 'function') { try { W.pedirBandeja(false); } catch (e) { /* sin campana */ } }
    return () => W.removeEventListener('lg:bandeja', f);
  }, [dc && dc.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return W.BANDEJA || null;
}

/** A dónde lleva un aviso: un `#/…` de la página, o `''` si es de afuera */
function rutaDeAviso(u) {
  const s = String(u || '');
  if (/^https?:\/\//.test(s) && !/^https:\/\/underlegends\.pages\.dev(\/|$)/.test(s)) return '';
  return '#/' + s.replace(/^https:\/\/underlegends\.pages\.dev/, '').replace(/^\/?#?\/?/, '').replace(/^freestyle-rap\/?/, '');
}

// ── la cabecera ──
function Cabecera({ liga, ruta, ir, dc, onAbrir, nuevas, menuAbierto, onMenu, ulaya }) {
  const [mega, setMega] = useState(-1);
  const caja = useRef(null);
  const marcada = DE_MENU[ruta.pagina] || '';
  const barra = useBarra(caja, mega, setMega, marcada);
  const enVivo = !!(liga.d && liga.vivo().length);
  const insignia = liga.d && liga.d.r2 ? liga.d.r2 + '/web/k-insignia-premium.webp' : '';
  useEffect(() => { setMega(-1); }, [ruta.pagina, ruta.partes.join('/')]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (mega < 0) return undefined;
    const tecla = (e) => { if (e.key === 'Escape') setMega(-1); };
    const afuera = (e) => { const p = e.composedPath ? e.composedPath() : []; if (caja.current && !p.includes(caja.current)) setMega(-1); };
    W.addEventListener('keydown', tecla);
    W.addEventListener('pointerdown', afuera);
    return () => { W.removeEventListener('keydown', tecla); W.removeEventListener('pointerdown', afuera); };
  }, [mega]);
  const va = (r) => { barra.quieto(); setMega(-1); ir(r); };
  const G = mega >= 0 ? MENU[mega] : null;
  return (
    <header className="cab" ref={caja}>
      <div className="an">
        <Volver />
        <a className="ma" href="#/" aria-label="Under Legends, al Lobby">
          <img src="/ul-blanco.png" alt="" width="57" height="46" />
          <span className="ma-n">Under Legends{ruta.pagina ? <b>Rap en español</b> : null}</span>
          <b className="mam" aria-hidden="true">Under<br />Legends</b>
        </a>
        <nav aria-label="Páginas" id="nav" {...barra.nav}>
          {/* con el mouse, el menú ya se abrió al pasar por encima: tocar la palabra lleva a su página. Con el dedo o el teclado, lo abre */}
          {MENU.map(([t, r, sub], i) => (sub
            ? <button key={t} type="button" data-m={i} aria-expanded={mega === i} aria-current={marcada === t ? 'page' : undefined} onClick={(e) => { if (e.detail && e.nativeEvent.pointerType === 'mouse') va(r); else setMega(mega === i ? -1 : i); }}>{t}{t === 'Eventos' && enVivo ? <i className="vvo" title="Hay algo en vivo" /> : null}</button>
            : <button key={t} type="button" data-p={t} aria-current={marcada === t ? 'page' : undefined} onClick={() => va(r)}>{t}</button>))}
          <i className="cbl" aria-hidden="true" />
        </nav>
        <button type="button" className="prb" onClick={() => va('pase')}>{insignia ? <img src={insignia} alt="" /> : null}<span>Premium</span></button>
        <button type="button" className="men" aria-expanded={menuAbierto} onClick={onMenu}>{menuAbierto ? 'Cerrar' : 'Menú'}</button>
        {ulaya}
        <button type="button" className="ico" aria-label="Buscar" onClick={() => onAbrir('bus')}><Lupa /></button>
        {dc ? (
          <button type="button" className="ico" aria-label={nuevas ? 'Avisos, ' + nuevas + (nuevas === 1 ? ' nuevo' : ' nuevos') : 'Avisos'} onClick={() => onAbrir('avi')}>
            <Campana />{nuevas ? <b>{nuevas > 9 ? '9+' : nuevas}</b> : null}
          </button>
        ) : null}
        <button type="button" className="yo" aria-label={dc ? 'Tu cuenta' : 'Entrar'} onClick={() => onAbrir('yo')}>
          {dc && dc.clave ? <Cara k={dc.clave} n={dc.n} t={42} lazy={false} /> : <img src="/ul.png" alt="" className="nv-yo-ul" />}
        </button>
      </div>
      {G && G[2] ? (
        <div className="meg" id="meg" {...barra.menu}><div className="mg"><ul>
          {G[2].map(([a, r, x]) => <li key={a}><button type="button" onClick={() => va(r)}><b className="gr">{a}</b>{x}</button></li>)}
        </ul></div></div>
      ) : null}
    </header>
  );
}

// ── el menú del celular, a pantalla entera ──
function MenuEntero({ abierto, ir, onCerrar, conUlaya }) {
  const [cual, setCual] = useState('');
  useEffect(() => { if (!abierto) setCual(''); }, [abierto]);
  useEffect(() => {
    if (!abierto) return undefined;
    const tecla = (e) => { if (e.key === 'Escape') onCerrar(); };
    W.addEventListener('keydown', tecla);
    return () => W.removeEventListener('keydown', tecla);
  }, [abierto, onCerrar]);
  if (!abierto) return null;
  const va = (r) => { onCerrar(); ir(r); };
  return (
    <div className="lis" id="lis"><nav aria-label="Menú" id="lin">
      {MENU.map(([t, r, sub]) => (sub ? (
        <div key={t} className="nv-lin-g">
          <button type="button" className="gr" aria-expanded={cual === t} onClick={() => setCual(cual === t ? '' : t)}>{t}</button>
          {cual === t ? <ul>{sub.map(([a, rr]) => <li key={a}><button type="button" onClick={() => va(rr)}>{a}</button></li>)}</ul> : null}
        </div>
      ) : <button key={t} type="button" className="gr" onClick={() => va(r)}>{t}</button>))}
      <button type="button" className="gr nv-lin-pre" onClick={() => va('pase')}>Premium</button>
      {conUlaya ? (
        <button type="button" className="lul" onClick={() => { onCerrar(); W.dispatchEvent(new Event('lg:ulaya')); }}>
          <img src="/pj/ulaya.webp" alt="" width="48" height="48" loading="lazy" />
          <span><b>Pregúntale a ULAYA</b>Cómo funciona todo, en una respuesta</span>
        </button>
      ) : null}
    </nav></div>
  );
}

// ── las ventanas de la cabecera ──
function Avisos({ B, ir, cerrar }) {
  const items = (B && B.items) || [];
  const abrir = (u) => {
    const r = rutaDeAviso(u);
    cerrar();
    if (r) ir(r); else W.open(String(u), '_blank', 'noopener');
  };
  return (
    <div id="h-avi">
      {!B || !B.listo ? <p className="gra" role="status">Cargando tus avisos</p> : null}
      {B && B.listo && !items.length ? <p className="gra">Aquí te llega lo tuyo: quién te reta, cuándo te toca y qué ganaste. Por ahora no hay nada.</p> : null}
      {items.length ? (
        <ul>{items.slice(0, 40).map((x) => (
          <li key={x.clave}><button type="button" className="fi" onClick={() => abrir(x.url)}>
            {x.cara ? <Cara k={x.cara} t={54} /> : <img src="/ul.png" alt="" className="cua2" loading="lazy" />}
            <span><b>{x.titulo}</b>{x.cuerpo || ''}</span>
            {!x.visto ? <i className="nue">Nuevo</i> : null}
          </button></li>
        ))}</ul>
      ) : null}
      <button type="button" className="lk" onClick={() => { cerrar(); ir('avisos'); }}>Elegir qué me avisan</button>
    </div>
  );
}

function Yo({ liga, dc, ir, cerrar }) {
  const va = (r) => { cerrar(); ir(r); };
  const f = liga.yo;
  if (!dc) {
    return (
      <div id="h-yo">
        <h2 className="gr">Hola</h2>
        <p className="gra">Entra con tu cuenta para tener tu tarjeta, anotarte a los eventos y ganar premios.</p>
        <Boton chico onClick={() => { if (W.urlLogin) location.href = W.urlLogin('s'); }}>Entrar</Boton>
        <p className="pie2"><button type="button" className="lk" onClick={() => va('guia')}>Ayuda</button></p>
      </div>
    );
  }
  const verificado = !!dc.clave;
  const crew = f ? liga.crewDe(f) : null;
  const du = f && Array.isArray(f.du) && f.du[1] ? Math.round((f.du[0] / f.du[1]) * 100) : null;
  const datos = f ? [['títulos', f.oro], ['podios', f.pod], ['eventos', f.ev], ['duelos ganados', du === null ? null : du + '%']].filter((x) => x[1] !== null && x[1] !== undefined) : [];
  return (
    <div id="h-yo">
      {verificado ? (
        <>
          <div className="yoc">
            {liga.cartaDe(dc.clave) ? <Tarjeta k={dc.clave} carta={liga.cartaDe(dc.clave)} chica lazy={false} /> : <Cara k={dc.clave} n={dc.n} t={118} lazy={false} />}
            <div>
              <h2 className="gr">{liga.nombreDe(dc.clave, dc.n)}</h2>
              <p className="gra">
                {f && f.pos ? 'Puesto ' + f.pos : null}{f && f.pos && f.rg ? ', ' : null}{f && f.rg ? 'rango ' + f.rg : null}
                {crew ? <><br />{limpio(crew.crew)}</> : null}
              </p>
              <Boton chico onClick={() => va('r/' + encodeURIComponent(dc.clave))}>Ver mi perfil</Boton>
            </div>
          </div>
          {datos.length ? <dl>{datos.map(([t, v]) => <div key={t}><dt>{t}</dt><dd>{typeof v === 'number' ? num(v) : v}</dd></div>)}</dl> : null}
        </>
      ) : (
        <>
          <h2 className="gr">Hola{dc.n ? ', ' + limpio(dc.n) : ''}</h2>
          <p className="gra">Todavía no tienes tarjeta. La primera es la de Servidor y sale al verificarte.</p>
          <Boton chico onClick={() => va('cuenta/verificar')}>Verificar mi cuenta</Boton>
        </>
      )}
      <ul className="gru">
        {verificado ? <li><button type="button" onClick={() => va('inventario')}><b className="gr">Inventario</b><span>Tus tarjetas, marcos y efectos</span></button></li> : null}
        <li><button type="button" onClick={() => va('pase')}><b className="gr">Pase Rapero</b><span>Niveles con premio</span></button></li>
        {crew ? <li><button type="button" onClick={() => va('crew/' + encodeURIComponent(crew.clave || crew.crew))}><b className="gr">Tu crew</b><span>Tu gente y su semana</span></button></li> : null}
        <li><button type="button" onClick={() => va('cuenta')}><b className="gr">Ajustes</b><span>Tu nombre, tu país y tus avisos</span></button></li>
        <Suspense fallback={null}><Equipo dc={dc} va={va} /></Suspense>
      </ul>
      <p className="pie2">
        <button type="button" className="lk" onClick={() => va('guia')}>Ayuda</button>
        <button type="button" className="lk" onClick={() => { cerrar(); if (W.cuentaSalir) setTimeout(() => W.cuentaSalir(), 0); }}>Salir</button>
      </p>
    </div>
  );
}

/** El buscador: raperos de la tabla, servidores y crews, por nombre. Sin texto no lista nada */
function Buscar({ liga, ir, cerrar }) {
  const [q, setQ] = useState('');
  const caja = useRef(null);
  useEffect(() => { const t = setTimeout(() => { if (caja.current) caja.current.focus(); }, 60); return () => clearTimeout(t); }, []);
  const res = useMemo(() => {
    const s = norm(q).toLowerCase().trim();
    if (s.length < 2) return [];
    const da = (n) => { const x = norm(limpio(n)).toLowerCase(); return x.startsWith(s) ? 2 : x.includes(s) ? 1 : 0; };
    const out = [];
    (liga.d.tabla || []).forEach((f) => { const p = da(f.n); if (p) out.push({ p, tipo: 'r', k: f.k, n: limpio(f.n), cc: f.cc, sub: f.pos ? 'Puesto ' + f.pos : '', ruta: 'r/' + encodeURIComponent(f.k) }); });
    Object.values(liga.svs || {}).forEach((x) => { const p = Math.max(da(x.nombre || ''), da(siglaDe(x.sv))); if (p) out.push({ p, tipo: 'sv', sv: x.sv, n: x.nombre || siglaDe(x.sv), sub: 'Servidor', ruta: 'sv/' + encodeURIComponent(siglaDe(x.sv)) }); });
    (liga.d.crews || []).forEach((c) => { const p = da(c.crew); if (p) out.push({ p, tipo: 'crew', n: limpio(c.crew), sub: 'Crew', ruta: 'crew/' + encodeURIComponent(c.clave || c.crew) }); });
    return out.sort((a, b) => b.p - a.p || a.n.length - b.n.length).slice(0, 12);
  }, [q, liga]);
  const va = (r) => { cerrar(); ir(r); };
  return (
    <div id="h-bus">
      <form id="bfo" role="search" onSubmit={(e) => { e.preventDefault(); if (res[0]) va(res[0].ruta); }}>
        <label className="ocu" htmlFor="bin">Qué buscas</label>
        <input id="bin" ref={caja} type="text" inputMode="search" placeholder="Un rapero, una crew, un servidor" autoComplete="off" enterKeyHint="search" value={q} onChange={(e) => setQ(e.target.value)} />
      </form>
      <p className="gra" id="bno" role="status">{q.trim().length >= 2 && !res.length ? 'No encontré a nadie con ese nombre.' : ''}</p>
      <ul id="bre">{res.map((x) => (
        <li key={x.tipo + x.ruta}><button type="button" className="fi" onClick={() => va(x.ruta)}>
          {x.tipo === 'r' ? <Cara k={x.k} n={x.n} t={54} /> : x.tipo === 'sv' ? <Escudo sv={x.sv} t={54} /> : <img src="/ul.png" alt="" className="cua2" loading="lazy" />}
          <span><b>{x.n}</b>{x.sub}</span>
          {x.tipo === 'r' ? <Bandera cc={x.cc} /> : null}
        </button></li>
      ))}</ul>
    </div>
  );
}

// ── el pie ──
// el orden de la maqueta
const ORDEN_REDES = ['instagram', 'tiktok', 'youtube', 'facebook', 'threads', 'x', 'twitch', 'kick'];
function Pie({ liga, ir, onRedes }) {
  const redes = ((liga.d && liga.d.redes) || []).filter((r) => r && RED_SVG[r[0]] && /^https:\/\//.test(String(r[1] || '')))
    .slice().sort((a, b) => ORDEN_REDES.indexOf(a[0]) - ORDEN_REDES.indexOf(b[0]));
  const fase = (liga.d && liga.d.fase) || null;
  let temporada = '';
  if (fase && fase.termina && !liga.pre) {
    const t = liga.fechaLarga(/^\d{4}-\d\d-\d\d$/.test(fase.termina) ? fase.termina + 'T17:00:00Z' : fase.termina);
    if (t) temporada = 'Temporada ' + liga.temp.replace(/^T/, '') + ', termina ' + (t === 'hoy' || t === 'ayer' ? t : 'el ' + t);
  }
  return (
    <footer><div className="an">
      {redes.length ? (
        <nav className="red" aria-label="Nuestras redes">
          {redes.map(([r, u]) => (
            <a key={r} aria-label={RED_NOMBRE[r] || r} title={RED_NOMBRE[r] || r} href={u} target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true">{RED_SVG[r]}</svg></a>
          ))}
        </nav>
      ) : null}
      <div className="leg">
        {onRedes ? <button type="button" className="nv-leg-rp" onClick={onRedes}>Síguenos y gana</button> : null}
        <button type="button" onClick={() => ir('guia')}>Guía</button>
        <button type="button" onClick={() => ir('soporte')}>Soporte</button>
        <a href="/privacidad.html">Privacidad</a>
        <a href="/terminos.html">Términos</a>
        <button type="button" onClick={() => ir('postula')}>Postulaciones</button>
        <button type="button" onClick={() => ir('colabora')}>Colabora</button>
        <button type="button" onClick={() => ir('cambios')}>Changelog</button>
        {temporada ? <p className="tmp">{temporada}</p> : null}
      </div>
    </div></footer>
  );
}

// ── ULAYA: su botón, y el panel de hoy (se baja al abrirla) ──
const PanelUlaya = lazy(() => import('../ulaya.jsx').then((m) => ({ default: m.Ulaya })));
function useUlaya() {
  const [oculta, setOculta] = useState(() => { try { return localStorage.getItem('lg:ulaya') === 'no'; } catch (e) { return false; } });
  const [abierta, setAbierta] = useState(false);
  const boton = useRef(null);
  useEffect(() => {
    const f = () => setAbierta(true);
    W.addEventListener('lg:ulaya', f);
    return () => W.removeEventListener('lg:ulaya', f);
  }, []);
  const esconder = useCallback((si) => {
    try { if (si) localStorage.setItem('lg:ulaya', 'no'); else localStorage.removeItem('lg:ulaya'); } catch (e) { /* hasta recargar */ }
    setOculta(si);
  }, []);
  const cerro = useRef(0);
  const cerrar = useCallback((volver) => {
    cerro.current = Date.now();
    setAbierta(false);
    if (volver) requestAnimationFrame(() => { if (boton.current) boton.current.focus({ preventScroll: true }); });
  }, []);
  // dónde sale la burbuja: a la izquierda del botón cuando flota abajo, debajo de él cuando va en la cabecera (medido al abrir)
  const lugar = () => {
    const x = boton.current && boton.current.getBoundingClientRect(), an = document.documentElement.clientWidth;
    if (!x || !x.width) return undefined;
    return x.top > W.innerHeight / 2 ? { '--ubr': Math.round(an - x.left + 12) + 'px', '--ubb': Math.round(W.innerHeight - x.bottom) + 'px' }
      : { '--ubr': Math.round(Math.max(14, an - x.right - 60)) + 'px', '--ubt': Math.round(x.bottom + 12) + 'px', '--ubb': 'auto' };
  };
  return { oculta, abierta, boton, esconder, cerrar, lugar,
    // tocar el botón con la burbuja abierta ya la cerró (es tocar afuera): ese mismo toque no la vuelve a abrir
    abrir: () => { if (Date.now() - cerro.current > 400) setAbierta(true); } };
}
/** El botón de ULAYA: en la computadora flota abajo a la derecha; donde no flota nada, arriba junto al buscador (en el celular vive en el Menú) */
function BotonUlaya({ U, abajo }) {
  if (U.oculta) return null;
  return (
    <div className={'ula' + (abajo ? ' ula-lob' : '')} id="ula">
      <button type="button" id="ulb" ref={U.boton} aria-label="Pregúntale a ULAYA" aria-haspopup="dialog" aria-expanded={U.abierta} onClick={U.abrir}>
        <img src="/pj/ulaya.webp" alt="" width="128" height="128" decoding="async" /><i aria-hidden="true">?</i>
      </button>
    </div>
  );
}

// ── los flotantes de abajo (el Drop por abrir, la radio): sólo para verificados, y se bajan aparte ──
const Flotantes = lazy(() => import('./flotantes.jsx'));
// quien entró y no se verificó todavía: sólo su camino (`Tus primeros pasos`)
const CaminoSolo = lazy(() => import('./camino.jsx'));
// el lápiz de Mods: sólo para quien entró, y se dibuja si tiene permisos (moderar.jsx)
const Moderar = lazy(() => import('./moderar.jsx'));
const entroAlguien = () => { try { return !!localStorage.getItem('lg:dc'); } catch (e) { return false; } };

/** Todo lo que rodea a una página. `children` es la página */
export function Cascara({ liga, ruta, ir, dc, children }) {
  const [hoja, setHoja] = useState('');
  const [menu, setMenu] = useState(false);
  const B = useBandeja(dc);
  const U = useUlaya();
  const RP = useRedesPremio();
  const seria = esQuieta(ruta);
  const hayRedes = !!(RP && RP.on && !seria);
  const sola = ruta.pagina === 'entrada';
  const cerrar = useCallback(() => setHoja(''), []);
  const cerrarMenu = useCallback(() => setMenu(false), []);
  const abrir = useCallback((h) => {
    setMenu(false);
    setHoja(h);
    // abrir los avisos los da por vistos
    if (h === 'avi' && typeof W.pedirBandeja === 'function') { try { W.pedirBandeja(true); } catch (e) { /* sin campana */ } }
  }, []);
  // al cambiar de página, nada queda abierto encima
  const donde = ruta.pagina + '/' + ruta.partes.join('/');
  useEffect(() => { setHoja(''); setMenu(false); }, [donde]);
  // el fondo de la ventana de quien eres: el muro pintado, si está publicado
  const muro = escena(liga, 'muro');
  return (
    <>
      <a className="sal0" href="#nv-pagina" onClick={(e) => { e.preventDefault(); const r = e.currentTarget.getRootNode(); const el = r.getElementById && r.getElementById('nv-pagina'); if (el) el.focus(); }}>Saltar al contenido</a>
      {/* la Entrada trae su propia barra (como en la maqueta): sin la cabecera ni la barra de abajo */}
      {sola ? null : <Cabecera liga={liga} ruta={ruta} ir={ir} dc={dc} onAbrir={abrir} ulaya={<BotonUlaya U={U} abajo={!seria} />} nuevas={(B && !B.sinCuenta && B.nuevas) || 0} menuAbierto={menu} onMenu={() => { setHoja(''); setMenu((m) => !m); }} />}
      <MenuEntero abierto={menu} ir={ir} onCerrar={cerrarMenu} conUlaya={!U.oculta} />
      <div id="nv-pagina" tabIndex={-1}>{children}</div>
      <Pie liga={liga} ir={ir} onRedes={hayRedes ? () => abrir('red') : null} />
      {sola ? null : <Abajo liga={liga} ruta={ruta} ir={ir} dc={dc} menu={MENU} onYo={() => abrir('yo')} />}
      {U.abierta ? <div className="nv-hoy"><Suspense fallback={null}><PanelUlaya liga={liga} pagina={ruta.pagina} burbuja={burbuja([ruta.pagina].concat(ruta.partes), !!(dc && dc.id))} estilo={U.lugar()} oculta={U.oculta} onOcultar={U.esconder} onCerrar={U.cerrar} /></Suspense></div> : null}
      {dc && dc.clave && !seria ? <Suspense fallback={null}><Flotantes liga={liga} dc={dc} ir={ir} ruta={ruta} conUlaya={!U.oculta} onRedes={hayRedes ? () => abrir('red') : null} /></Suspense> : null}
      {dc && !dc.clave && quiereCamino() && !seria ? <Suspense fallback={null}><CaminoSolo liga={liga} dc={dc} ir={ir} ruta={ruta} onRedes={hayRedes ? () => abrir('red') : null} /></Suspense> : null}
      {!seria && entroAlguien() ? <Suspense fallback={null}><Moderar ruta={ruta} ir={ir} /></Suspense> : null}
      <Hoja abierta={hoja === 'avi'} alCerrar={cerrar} titulo="Avisos" lado="der">{hoja === 'avi' ? <Avisos B={B} ir={ir} cerrar={cerrar} /> : null}</Hoja>
      <Hoja abierta={hoja === 'yo'} alCerrar={cerrar} etiqueta="Tu cuenta" lado="der" fondo={muro && !dc ? muro : 'negro'}>{hoja === 'yo' ? <Yo liga={liga} dc={dc} ir={ir} cerrar={cerrar} /> : null}</Hoja>
      <RedesPremio abierta={hoja === 'red'} alCerrar={cerrar} ir={ir} />
      <Hoja abierta={hoja === 'bus'} alCerrar={cerrar} etiqueta="Buscar" lado="arr">{hoja === 'bus' ? <Buscar liga={liga} ir={ir} cerrar={cerrar} /> : null}</Hoja>
    </>
  );
}
