// La cáscara de la página nueva: lo que está en todas las páginas. La cabecera con su menú, el buscador, los avisos, tu
// ventana, el pie con las redes, la barra de abajo del celular y ULAYA. Las clases son las de la maqueta (`base.css`).
//
// ⚠️ Un botón sólo se dibuja si lleva a algo que existe. Lo que la página nueva todavía no tiene abre la de hoy: el cruce
// lo resuelve el primer script de la página, con una recarga.
// ⚠️ Lo que flota abajo (`flotantes.jsx`) se dibuja sólo con dato real: un Drop por abrir, la radio si está prendida.
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePresencia } from '../anima.js';
import Volver from './volver.jsx';
import { limpio, norm, num, siglaDe } from '../liga.js';
import { RED_NOMBRE, RED_SVG } from '../redes_ico.jsx';
import { Bandera, Boton, Cara, Escudo, Hoja, Tarjeta, escena } from './piezas.jsx';
import { TuNivel, TusFilas, VentanaNivel } from './tu.jsx';
import { VentanaPremium } from './premium.jsx';
import { RedesPremio, useRedesPremio } from './redes_premio.jsx';
import { Abajo, useBarra } from './barra.jsx';
import { useYendo } from './mueve.js';
import { DePrueba } from './probando.jsx';
import { esQuieta } from './rutas.js';
import { Enlace } from './enlace.jsx';
import { quiereCamino } from './una_dia.js';
import { useAtras } from './atras.js';
import { cambiarIdioma, enIngles } from '../idioma.js';
import { elegi } from '../sync_cuenta.js';
import { burbuja } from './ulaya_burbuja.js';
import SesionCerrada from './sesion.jsx';
import VentanaTemas, { BarraTema, PieTema, TuTema } from './temas_piezas.jsx';

const W = typeof window !== 'undefined' ? window : {};
const Equipo = lazy(() => import('./equipo.jsx'));

// ── el menú: cada palabra con sus páginas. Las rutas son las de hoy; una que no existe no se escribe ──
export const MENU = [
  ['Lobby', ''],
  ['Videos', 'videos', [
    ['Finales', 'videos/finales', 'Las batallas que definieron todo'],
    ['Minutazos', 'videos/minutazos', 'Un minuto entero sin parar'],
    ['Cortos', 'videos/cortos', 'Lo mejor, en segundos'],
    ['Tus batallas', 'videos/tuyas', 'Las que tienen grabación'],
  ]],
  ['Eventos', 'eventos', [
    ['Calendario', 'eventos', 'Qué hay hoy y esta semana'],
    ['Resultados', 'eventos/resultados', 'Quién ganó, con la llave y la grabación'],
    ['Ligas', 'ligas', 'Todas, con sus tablas'],
    ['Competencias', 'competencias', 'La Copa, la Liga de 10 y la Rapid'],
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
    ['Ligas', 'ligas', 'Las tablas de cada liga'],
    ['Ascensos', 'ranking/ascensos', 'Quién está por subir de liga'],
    ['Se busca', 'ranking/mw', 'Gánales y cobra'],
  ]],
  ['Plazas', 'plazas'],
  ['Comunidad', 'publicaciones', [
    ['Publicaciones', 'publicaciones', 'Lo que va pasando y lo que dicen'],
    ['Buscar rival', 'rival', 'Alguien de tu nivel, ahora'],
    ['Crews', 'crews', 'Arma la tuya o únete a una'],
    ['Servidores', 'socios', 'Los lugares donde se rapea'],
    ['Tarjetas', 'tarjetas', 'La de cada rapero'],
    ['Salón de la fama', 'salon', 'Los que ya ganaron'],
    ['Invita y gana', 'invitar', 'Trae gente y llévate premios'],
    ['Guía', 'guia', 'Cómo funciona todo'],
  ]],
  ['Tienda', 'tienda', [
    ['La Tienda', 'tienda', 'Ropa, marcos y fondos'],
    ['Pase Rapero', 'pase', '50 niveles con premio'],
    ['Misiones', 'pase/misiones', 'Misiones y Tareas, de hoy y de la semana'],
    ['Drops', 'pase/drops', 'Ábrelos y mira qué te toca'],
    ['Inventario', 'inventario', 'Todo lo que ya es tuyo'],
  ]],
];
// las que van en el pie y no en el menú (como en el dibujo): el buscador las encuentra igual
const DEL_PIE = [['Colabora', 'colabora', 'Hagamos algo juntos'], ['Postulaciones', 'postula', 'Únete al equipo que hace los eventos'], ['Changelog', 'cambios', 'Todo lo que cambió en la página'], ['Soporte', 'soporte', 'Cuéntanos qué pasó']];
const PARA_BUSCAR = MENU.concat(DEL_PIE.map(([t, r, d]) => [t, r, [[t, r, d]]]));
/** El dibujo de cada menú: `fo`, una foto enmarcada. En Ranking y Comunidad es la tarjeta del primero y del segundo de verdad */
function DibujoMenu({ liga, t }) {
  const r2 = liga.d && liga.d.r2 ? liga.d.r2 + '/web/' : '', L = (liga.d && liga.d.tabla) || [];
  const f = t === 'Ranking' ? L[0] : t === 'Comunidad' ? L[1] : null;
  const src = f ? liga.cartaUrl(f.k, 'temporada', true) : r2 && { Videos: r2 + 'y-min.webp', Eventos: r2 + 'l-arg.webp', Tienda: r2 + 'camiseta.webp' }[t];
  const [mal, setMal] = useState('');
  if (!src || mal === src) return <span />;
  return <img src={src} alt="" className={t === 'Videos' ? 'fo' : undefined} onError={() => setMal(src)} />;
}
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
// en estas la maqueta deja sólo el nombre, sin «Rap en español» debajo
const SIN_LEMA = ['', 'videos', 'ranking', 'cuenta', 'ajustes'];
function Cabecera({ liga, ruta, ir, dc, onAbrir, nuevas, menuAbierto, onMenu, ulaya }) {
  const [mega, setMega] = useState(-1);
  const caja = useRef(null);
  const marcada = DE_MENU[useYendo(ruta.pagina)] || '';
  const barra = useBarra(caja, mega, setMega, marcada, ruta.pagina);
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
  // al cerrarse, el menú se despide con lo que tenía
  const [verG, saleG] = usePresencia(mega >= 0, 120), ultG = useRef(null);
  if (mega >= 0) ultG.current = MENU[mega];
  const G = verG ? ultG.current : null;
  return (
    <header className="cab" ref={caja}>
      <div className="an">
        <Volver />
        <a className="ma" href="#/" aria-label="Under Legends, al Lobby">
          <img src="/ul-blanco.png" alt="" width="57" height="46" />
          <span className="ma-n">Under Legends{SIN_LEMA.includes(ruta.pagina) ? null : <b>Rap en español</b>}</span>
          <b className="mam" aria-hidden="true">Under<br />Legends</b>
        </a>
        <nav aria-label="Páginas" id="nav" {...barra.nav}>
          {/* con el mouse, el menú ya se abrió al pasar por encima: tocar la palabra lleva a su página. Con el dedo o el teclado, lo abre */}
          {MENU.map(([t, r, sub], i) => (sub
            ? <Enlace key={t} a={r} role="button" data-m={i} aria-expanded={mega === i} aria-current={marcada === t ? 'page' : undefined} onClick={(e) => { if (e.detail && e.nativeEvent.pointerType === 'mouse') va(r); else setMega(mega === i ? -1 : i); }}>{t}{t === 'Eventos' && enVivo ? <i className="vvo" title="Hay algo en vivo" /> : null}</Enlace>
            : <Enlace key={t} a={r} data-p={t} aria-current={marcada === t ? 'page' : undefined} onClick={() => va(r)}>{t === 'Lobby' && !dc ? 'Inicio' : t}</Enlace>))}
          <i className="cbl" aria-hidden="true" />
        </nav>
        {/* sin cuenta no sale Premium arriba (así está en el dibujo): lo primero es entrar */}
        {!dc ? null : <button type="button" className="nvprb" aria-haspopup="dialog" onClick={() => { barra.quieto(); setMega(-1); onAbrir('pre'); }}>{insignia ? <img src={insignia} alt="" /> : null}<span>Premium</span></button>}
        <button type="button" className="men" aria-expanded={menuAbierto} onClick={onMenu}>{menuAbierto ? 'Cerrar' : 'Menú'}</button>
        {ulaya}
        <button type="button" className="ico" aria-label="Buscar" onClick={() => onAbrir('bus')}><Lupa /></button>
        {dc ? (
          <button type="button" className="ico" aria-label={nuevas ? 'Avisos, ' + nuevas + (nuevas === 1 ? ' nuevo' : ' nuevos') : 'Avisos'} onClick={() => onAbrir('avi')}>
            <Campana />{nuevas ? <b>{nuevas > 9 ? '9+' : nuevas}</b> : null}
          </button>
        ) : null}
        {dc ? (
          <button type="button" className="yo" aria-label="Tu cuenta" onClick={() => onAbrir('yo')}>
            {dc.clave ? <Cara k={dc.clave} n={dc.n} t={42} lazy={false} /> : <img src="/ul-192.webp" alt="" className="nv-yo-ul" />}
          </button>
        ) : <button type="button" className="yo ulen" aria-current={ruta.pagina === 'verificar' ? 'page' : undefined} onClick={() => va('verificar')}>Entrar</button>}
      </div>
      {G && G[2] ? (
        <div className={'meg' + (saleG ? ' sale' : '')} id="meg" {...barra.menu}><div className="mg"><DibujoMenu key={G[0]} liga={liga} t={G[0]} /><ul>
          {G[2].map(([a, r, x]) => <li key={a + r}><Enlace a={r} onClick={() => va(r)}><b className="gr">{a}</b>{x}</Enlace></li>)}
        </ul></div></div>
      ) : null}
      <BarraTema liga={liga} />
      <span className="mv-tr" aria-hidden="true"><i /></span>
    </header>
  );
}

// ── el menú del celular, a pantalla entera ──
function MenuEntero({ abierto, dc, ir, onCerrar, onPremium, conUlaya }) {
  const [cual, setCual] = useState('');
  useEffect(() => { if (!abierto) setCual(''); }, [abierto]);
  useAtras(abierto, onCerrar);
  useEffect(() => {
    if (!abierto) return undefined;
    const tecla = (e) => { if (e.key === 'Escape') onCerrar(); };
    W.addEventListener('keydown', tecla);
    // lo de atrás ni se mueve ni recibe el teclado (la barra de abajo sí funciona: es otra manera de salir)
    const raiz = document.documentElement, h = document.getElementById('inicio-nuevo'), R = h && h.shadowRoot;
    const atras = R ? [...R.querySelectorAll('#nv-pagina,footer')] : [], ov = raiz.style.overflow;
    atras.forEach((x) => { x.inert = true; });
    raiz.style.overflow = 'hidden';
    return () => { W.removeEventListener('keydown', tecla); atras.forEach((x) => { x.inert = false; }); raiz.style.overflow = ov; };
  }, [abierto, onCerrar]);
  const [ver, sale] = usePresencia(abierto, 140);
  if (!ver) return null;
  const va = (r) => { onCerrar(); ir(r); };
  return (
    <div className={'lis' + (sale ? ' sale' : '')} id={sale ? undefined : 'lis'} inert={sale ? '' : undefined}><nav aria-label="Menú" id="lin">
      {MENU.filter((x) => x[1]).map(([t, r, sub]) => (sub ? (
        <div key={t} className="nv-lin-g">
          <button type="button" className="gr" aria-expanded={cual === t} onClick={() => setCual(cual === t ? '' : t)}>{t}</button>
          {cual === t ? <ul>{sub.map(([a, rr]) => <li key={a}><Enlace a={rr} onClick={() => va(rr)}>{a}</Enlace></li>)}</ul> : null}
        </div>
      ) : <Enlace key={t} a={r} className="gr" onClick={() => va(r)}>{t}</Enlace>))}
      <button type="button" className="gr nv-lin-pre" aria-haspopup="dialog" onClick={onPremium}>Premium</button>
      {conUlaya ? (
        <button type="button" className="lul" onClick={() => { onCerrar(); W.dispatchEvent(new Event('lg:ulaya')); }}>
          <img src="/pj/ulaya.webp" alt="" width="48" height="48" loading="lazy" />
          <span><b>¿Tienes una duda?</b>Pregúntale a ULAYA</span>
        </button>
      ) : null}
      {dc ? <DePrueba cerrar={onCerrar} /> : null}
    </nav></div>
  );
}

// ── las ventanas de la cabecera ──
/** Tu perfil, bajado hasta tus números: la página llega después, así que se espera hasta tres segundos */
function aNumeros(va, k) {
  va('r/' + encodeURIComponent(k));
  let n = 0;
  const t = setInterval(() => {
    const h = document.getElementById('inicio-nuevo'), x = h && h.shadowRoot && h.shadowRoot.querySelector('.pf-zst');
    if (x) x.scrollIntoView({ block: 'start' });
    if (x || (n += 1) > 30) clearInterval(t);
  }, 100);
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
  const datos = f ? [['títulos', f.oro], ['podios', f.pod], ['eventos', f.ev], ['ganados', du === null ? null : du + '%'], ['semis', f.sem], ['misiones', f.mis]].filter((x) => x[1] !== null && x[1] !== undefined).slice(0, 4) : [];
  return (
    <div id="h-yo">
      {verificado ? (
        <>
          {/* 🃏 la tarjeta al centro y tus números a los lados (Dlx, 30/12/2026: «nos quedamos con la D»); un número lleva a todos */}
          <div className="yoc yod">
            {liga.cartaDe(dc.clave) ? <Tarjeta k={dc.clave} carta={liga.cartaDe(dc.clave)} chica lazy={false} /> : <Cara k={dc.clave} n={dc.n} t={146} lazy={false} />}
            {datos.length ? <ul>{datos.map(([t, v]) => <li key={t}><button type="button" onClick={() => aNumeros(va, dc.clave)}><b>{typeof v === 'number' ? num(v) : v}</b>{t}</button></li>)}</ul> : null}
            <div>
              <h2 className="gr">{liga.nombreDe(dc.clave, dc.n)}</h2>
              <p className="gra">{[[f && f.pos ? 'Puesto ' + f.pos : '', f && f.rg ? 'rango ' + f.rg : ''].filter(Boolean).join(', '), crew ? limpio(crew.crew) : ''].filter(Boolean).map((x) => <span key={x}>{x}</span>)}</p>
              <button type="button" className="lk" onClick={() => va('r/' + encodeURIComponent(dc.clave))}>Ver mi perfil</button>
            </div>
          </div>
        </>
      ) : (
        <>
          <h2 className="gr">Hola{dc.n ? ', ' + limpio(dc.n) : ''}</h2>
          <p className="gra">Todavía no tienes tarjeta. La primera es la de Servidor y sale al verificarte.</p>
          <Boton chico onClick={() => va('cuenta/verificar')}>Verificar mi cuenta</Boton>
        </>
      )}
      <TuNivel dc={dc} cerrar={cerrar} />
      <TuTema liga={liga} dc={dc} cerrar={cerrar} />
      <ul className="gru">
        <Suspense fallback={null}><Equipo dc={dc} va={va} /></Suspense>
        <TusFilas liga={liga} dc={dc} va={va} />
        {verificado ? <li><button type="button" onClick={() => va('inventario')}><b className="gr">Inventario</b><span>Tus tarjetas, marcos y efectos</span></button></li> : null}
        <li><button type="button" onClick={() => va('ajustes')}><b className="gr">Ajustes</b><span>Tu cuenta, tu página y accesibilidad</span></button></li>
        <li><button type="button" onClick={() => va('soporte')}><b className="gr">Soporte</b><span>Algo salió mal o tienes una duda</span></button></li>
      </ul>
      <p className="pie2">
        <button type="button" className="lk" onClick={() => { cerrar(); if (W.cuentaSalir) setTimeout(() => W.cuentaSalir(), 0); }}>Salir</button>
      </p>
      <DePrueba cerrar={cerrar} />
    </div>
  );
}

const Buscar = lazy(() => import('./busca.jsx'));
const Avisos = lazy(() => import('./avisos_hoja.jsx'));

// ── el pie ──
// el orden de la maqueta
const ORDEN_REDES = ['instagram', 'tiktok', 'youtube', 'facebook', 'threads', 'x', 'twitch', 'kick'];
// ⚠️ el ancho y el aire de abajo son los de la maqueta, página por página: 1280 en estas, 1360 en las demás; y donde flota la
// radio, el pie deja lugar debajo para que no le tape el último renglón
const PIE_ANGOSTO = ['', 'cambios', 'dashboard', 'mods', 'guia', 'plazas', 'pro', 'postula', 'postulaciones'];
const PieEvento = lazy(() => import('./proximo.jsx').then((m) => ({ default: m.PieEvento })));
const PC = '(min-width:1081px)';
/** El pie (30/12/2026, Dlx: «esto de abajo debería estar mejor organizado»): arriba quién es y la temporada; debajo, una columna con su título
 * para cada cosa. Es el mismo en todas las páginas; el próximo evento sale sólo en computadora y fuera de las páginas serias: en el celular
 * ya está en la barra de abajo */
function useCercaDelPie(si) {
  const caja = useRef(null), [ya, setYa] = useState(false), [pc, setPc] = useState(() => !!(W.matchMedia && W.matchMedia(PC).matches));
  useEffect(() => { const m = W.matchMedia && W.matchMedia(PC), f = () => setPc(m.matches); if (!m || !m.addEventListener) return undefined; m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  useEffect(() => {
    if (!si || !pc || ya || !caja.current) return undefined;
    if (!W.IntersectionObserver) { setYa(true); return undefined; }
    const o = new IntersectionObserver((L) => { if (L.some((x) => x.isIntersecting)) setYa(true); }, { rootMargin: '500px' });
    o.observe(caja.current);
    return () => o.disconnect();
  }, [si, pc, ya]);
  return [caja, si && pc, ya];
}
function Pie({ liga, ir, onRedes, ruta, quieta }) {
  const [caja, ancho, ya] = useCercaDelPie(!quieta);
  const redes = ((liga.d && liga.d.redes) || []).filter((r) => r && RED_SVG[r[0]] && /^https:\/\//.test(String(r[1] || '')))
    .slice().sort((a, b) => ORDEN_REDES.indexOf(a[0]) - ORDEN_REDES.indexOf(b[0]));
  const fase = (liga.d && liga.d.fase) || null;
  let temporada = '';
  if (fase && fase.termina && !liga.pre) {
    const t = liga.fechaLarga(/^\d{4}-\d\d-\d\d$/.test(fase.termina) ? fase.termina + 'T17:00:00Z' : fase.termina);
    // el pie dice «el 3 de enero», sin el día de la semana (así lo escribe la maqueta)
    if (t) temporada = 'Temporada ' + liga.temp.replace(/^T/, '') + ', termina ' + (t === 'hoy' || t === 'ayer' ? t : 'el ' + t.replace(/^(lunes|martes|miércoles|jueves|viernes|sábado|domingo),? /, ''));
  }
  const bo = (a, t) => <Enlace a={a}>{t}</Enlace>;
  // sin nada en los próximos días, el calendario; mientras baja, el lugar vacío del mismo alto
  const sin = <div className="px px-t"><p><b className="gr">Los eventos</b><span>Los de toda la semana</span></p><button type="button" className="gr" onClick={() => ir('eventos')}>Verlos</button></div>, espera = <div className="px" />;
  const ancha = ['dashboard', 'mods'].includes(ruta.pagina) ? ' pie-to' : PIE_ANGOSTO.includes(ruta.pagina) ? ' pie-an' : '';
  return (
    <footer ref={caja} className={'pi' + ancha + (ruta.pagina === 'entrada' ? ' pie-en' : '')}><div className="an">
      <div className="pi-q"><PieTema liga={liga} />{temporada ? <p className="tmp">{temporada}</p> : null}</div>
      <div className={'pi-g' + (ancho ? ' ev' : '')}>
        {ancho ? <section><h2 className="gr">Lo próximo</h2>{ya ? <Suspense fallback={espera}><PieEvento liga={liga} k={(liga.yo && liga.yo.k) || ''} ir={ir} sin={sin} /></Suspense> : espera}</section> : null}
        {redes.length ? (
          <nav aria-label="Nuestras redes"><h2 className="gr">Síguenos</h2><div className="red">
            {redes.map(([r, u]) => (
              <a key={r} aria-label={RED_NOMBRE[r] || r} title={RED_NOMBRE[r] || r} href={u} target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true">{RED_SVG[r]}</svg></a>
            ))}
          </div>{onRedes ? <button type="button" className="nv-leg-rp" onClick={onRedes}>Síguenos y gana</button> : null}</nav>
        ) : null}
        <nav className="leg" aria-label="La Liga"><h2 className="gr">La Liga</h2>{bo('guia', 'Guía')}{bo('postula', 'Postulaciones')}{bo('colabora', 'Colabora')}{bo('cambios', 'Changelog')}</nav>
        <nav className="leg" aria-label="Ayuda"><h2 className="gr">Ayuda</h2>{bo('soporte', 'Soporte')}<a href="/privacidad.html">Privacidad</a><a href="/terminos.html">Términos</a><button type="button" lang={enIngles() ? 'es' : 'en'} translate="no" onClick={() => cambiarIdioma(enIngles() ? 'es' : 'en')}>{enIngles() ? 'Español' : 'English'}</button></nav>
      </div>
    </div></footer>
  );
}

// ── ULAYA: su botón, y el panel de hoy (se baja al abrirla) ──
const PanelUlaya = lazy(() => import('../ulaya.jsx').then((m) => ({ default: m.Ulaya })));
function useUlaya() {
  const [oculta, setOculta] = useState(() => { try { return localStorage.getItem('lg:ulaya') === 'no'; } catch (e) { return false; } });
  const [abierta, setAbierta] = useState(false), [pide, setPide] = useState('');
  const boton = useRef(null);
  useEffect(() => {
    // desde el buscador llega con lo que se estaba escribiendo
    const f = (e) => { setPide(typeof e.detail === 'string' ? e.detail : ''); setAbierta(true); };
    const u = () => { try { setOculta(localStorage.getItem('lg:ulaya') === 'no'); } catch (e) { /* como estaba */ } };
    W.addEventListener('lg:ulaya', f); W.addEventListener('lg:ui', u);
    return () => { W.removeEventListener('lg:ulaya', f); W.removeEventListener('lg:ui', u); };
  }, []);
  const esconder = useCallback((si) => {
    try { if (si) localStorage.setItem('lg:ulaya', 'no'); else localStorage.removeItem('lg:ulaya'); } catch (e) { /* hasta recargar */ }
    elegi();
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
  return { oculta, abierta, pide, boton, esconder, cerrar, lugar,
    // tocar el botón con la burbuja abierta ya la cerró (es tocar afuera): ese mismo toque no la vuelve a abrir
    abrir: () => { if (Date.now() - cerro.current > 400) { setPide(''); setAbierta(true); } } };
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
export function Cascara({ liga, ruta, ir, dc, cerrada, children }) {
  const [hoja, setHoja] = useState('');
  const [menu, setMenu] = useState(false);
  const B = useBandeja(dc);
  const U = useUlaya();
  const RP = useRedesPremio();
  const seria = esQuieta(ruta) || !!cerrada;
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
  // «Probar 14 días gratis» del Lobby y quien la pida desde otra página
  useEffect(() => { const f = () => abrir('pre'); W.addEventListener('lg:premium', f); return () => W.removeEventListener('lg:premium', f); }, [abrir]);
  // al cambiar de página, nada queda abierto encima
  const donde = ruta.pagina + '/' + ruta.partes.join('/');
  // iPhone sólo enseña `:active` (el botón que se apaga al tocarlo) si alguien escucha los toques
  useEffect(() => { const f = () => {}; document.addEventListener('touchstart', f, { passive: true }); return () => document.removeEventListener('touchstart', f); }, []);
  useEffect(() => { setHoja(''); setMenu(false); }, [donde]);
  // el fondo de la ventana de quien eres: el muro pintado, si está publicado
  const muro = escena(liga, 'muro');
  return (
    <>
      <a className="sal0" href="#nv-pagina" onClick={(e) => { e.preventDefault(); const r = e.currentTarget.getRootNode(); const el = r.getElementById && r.getElementById('nv-pagina'); if (el) el.focus(); }}>Saltar al contenido</a>
      {/* la Entrada trae su propia barra (como en la maqueta): sin la cabecera ni la barra de abajo */}
      {sola ? null : <Cabecera liga={liga} ruta={ruta} ir={ir} dc={dc} onAbrir={abrir} ulaya={<BotonUlaya U={U} abajo={!seria} />} nuevas={(B && !B.sinCuenta && B.nuevas) || 0} menuAbierto={menu} onMenu={() => { setHoja(''); setMenu((m) => !m); }} />}
      <MenuEntero dc={dc} abierto={menu} ir={ir} onCerrar={cerrarMenu} onPremium={() => abrir('pre')} conUlaya={!U.oculta} />
      <div id="nv-pagina" tabIndex={-1}>{children}</div>
      <Pie liga={liga} ir={ir} ruta={ruta} quieta={seria} onRedes={hayRedes ? () => abrir('red') : null} />
      {sola ? null : <Abajo liga={liga} ruta={ruta} ir={ir} dc={dc} menu={MENU} onYo={() => abrir('yo')} />}
      {U.abierta ? <div className="nv-hoy"><Suspense fallback={null}><PanelUlaya pide={U.pide} liga={liga} pagina={ruta.pagina} burbuja={burbuja([ruta.pagina].concat(ruta.partes), !!(dc && dc.id))} estilo={U.lugar()} oculta={U.oculta} onOcultar={U.esconder} onCerrar={U.cerrar} /></Suspense></div> : null}
      {dc && dc.clave ? <Suspense fallback={null}><Flotantes liga={liga} dc={dc} ir={ir} ruta={ruta} quieta={seria} conUlaya={!U.oculta} onRedes={hayRedes ? () => abrir('red') : null} /></Suspense> : null}
      {dc && !dc.clave && quiereCamino() && !seria ? <Suspense fallback={null}><CaminoSolo liga={liga} dc={dc} ir={ir} ruta={ruta} onRedes={hayRedes ? () => abrir('red') : null} /></Suspense> : null}
      {!seria && entroAlguien() ? <Suspense fallback={null}><Moderar ruta={ruta} ir={ir} /></Suspense> : null}
      <Hoja abierta={hoja === 'avi'} alCerrar={cerrar} titulo="Avisos" lado="der">{hoja === 'avi' ? <Suspense fallback={<p className="gra" role="status">Cargando tus avisos</p>}><Avisos B={B} liga={liga} dc={dc} ir={ir} cerrar={cerrar} rutaDe={rutaDeAviso} /></Suspense> : null}</Hoja>
      <Hoja abierta={hoja === 'yo'} alCerrar={cerrar} etiqueta="Tu cuenta" lado="der" fondo={muro && !dc ? muro : 'negro'}>{hoja === 'yo' ? <Yo liga={liga} dc={dc} ir={ir} cerrar={cerrar} /> : null}</Hoja>
      <VentanaPremium liga={liga} dc={dc} ir={ir} abierta={hoja === 'pre'} alCerrar={cerrar} />
      <RedesPremio abierta={hoja === 'red'} alCerrar={cerrar} ir={ir} />
      {sola ? null : <SesionCerrada dc={dc} B={B} entrar={() => { if (W.urlLogin) location.href = W.urlLogin('s'); }} />}
      <VentanaNivel dc={dc} />
      <VentanaTemas liga={liga} dc={dc} ir={ir} />
      <Hoja abierta={hoja === 'bus'} alCerrar={cerrar} etiqueta="Buscar" lado="arr">{hoja === 'bus' ? <Suspense fallback={null}><Buscar liga={liga} ir={ir} cerrar={cerrar} menu={PARA_BUSCAR} /></Suspense> : null}</Hoja>
    </>
  );
}
