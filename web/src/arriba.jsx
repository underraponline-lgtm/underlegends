// Lo de arriba del Inicio: la cabecera negra, las historias, el escenario (el carrusel de momentos), la Tira de
// «Esta semana» y la barra IR A. Traducido de docs/remake/reales.py (cabecera, historias, momentos, hero, semana, ir_a).
import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { MESES, capital, diaISO, hora, horaET, ksDe, limpio, mult, norm, num, raperosDe, recorte, resultado, siglaDe, srcLogo, utc } from './liga.js';
import { Escudo, escudoDe } from './escudo.jsx';
import { Alguien, Algunos, Anotados, Cara, Carta, Chevron, Compartir, Ico, Poster, aDiscord, accion, diaET, enlace, nombrePais, silueta, subirSiEsta, useCampana } from './piezas.jsx';
import { Miniatura, abrirVideo } from './video.jsx';
import { useRacha } from './racha.js';
import { YoMenu } from './yomenu.jsx';
import { BotonModsCab } from './mods_herramientas.jsx';
import { ERR_LIBRE, libreAccion, pedirLibres, useLibres } from './libres.js';
import { useAplausos } from './aplausos.js';
import { comentarAca, delHilo, useComentarios } from './comentarios.jsx';
import { usePase, usePases } from './pase.js';
import { SelloPremium, esPremium } from './sello.jsx';
import { Numero, usePresencia } from './anima.js';
import { VotoVivo } from './quiengana.jsx';
import { LuNube, LuSocial } from './medio.jsx';
import { ComentariosFlotantes } from './flotantes.jsx';
import { escenaDe } from './fondos.js';
import { PreguntaCab } from './comofunciona.jsx';
import { alExtras, cargarExtras, hayPista, precargar } from './beats.js';
import { HistoriaCtx } from './historia_ctx.js';
import { bajarClips, bajarGlobal, bajarHistoria, clipsListos, globalListo, historiaLista, indiceCompetencias } from './global_datos.js';
import { siluetaDe } from './sin_foto.js';
import { FondoPropio } from './fondo_propio.jsx';

// 🧭 EL ORDEN, EL DEL MENÚ DE ARRIBA AGRUPADO (12/11/2026, ver `GRUPOS`): lo que va suelto arriba, primero, y después lo
// de cada grupo. Era el de la tira de abajo del celular hasta la barra E (19/11/2026: cinco fijos y el resto en el ☰ en
// cuadrados, ver `Tabbar` y `TEJAS` en abajo.jsx); sigue siendo el del buscador y el de la compu. La Tienda ya no está: vive en «Tu
// cuenta» (Dlx: «Tienda me gusta en tu cuenta… ahí nos ahorramos un espacio»), en el panel del Inicio y en el ☰
export const MENU = [
  ['Inicio', '#/'], ['Ranking', '#/ranking'], ['Videos', '#/videos'], ['Eventos', '#/eventos'], ['Plazas', '#/plazas'], ['Pase rapero', '#/pase'], ['Publicaciones', '#/publicaciones'],
  ['Competencias', '#/competencias'], ['Ligas', '#/ligas'], ['Crews', '#/crews'], ['Tarjetas', '#/tarjetas'], ['Salón de la fama', '#/salon'],
  ['Socios', '#/socios'], ['Guía', '#/guia'],
];
// el ☰ sigue teniendo todas, con la Tienda
export const MENU_TODO = [...MENU, ['Tienda', '#/tienda'], ['Invita y gana', '#/invitar']];
// 🧭 EL MENÚ DE ARRIBA, AGRUPADO (Dlx, 12/11/2026: «los títulos de arriba… no se ven en todas las resoluciones», y su
// idea: «INICIO, Ranking ahí con todos sus rankings… la sección de eventos que abre Torneos, Competencias y Ligas… PASE
// RAPERO solo, Publicaciones solo y comunidad»; eligió esa, la D de la maqueta). Eran 13 en fila y medido a 1100 px no
// entraban. Seis botones entran en cualquier compu; los que llevan lista la abren al tocarlos o al pasar el mouse
// 🎨 cada ranking con su ícono (Dlx, 12/11/2026: «que cada ícono de cada ranking en ese submenú sea diferente»): eran diez
// iguales. El cuarto lugar es el ícono (`Ico` de piezas.jsx)
// 🧭 las catorce, en el orden y con el nombre de las pestañas del Ranking (`RANKINGS` de ranking.jsx; revisión 21/11: eran doce,
// sin Global ni Servidores, y decía «ELO» donde la pestaña dice «Ranking ELO»)
const RK_SUBS = [['Temporada', 'temporada', 'Los puntos y el OVR de la temporada', 'ranking'],
  ['Ranking ELO', 'divisiones', 'Las batallas uno contra uno, por divisiones', 'cruce'],
  ['Global', 'global', 'Los Pro, las plazas y la Liga, juntos', 'premio'],
  ['Competitivo', 'competitivo', 'El Score y el rango', 'escudo'],
  ['Servidores', 'servidores', 'Los que mandan en cada servidor', 'servidor'], ['Duelos', 'duelos', 'Quién gana más duelos', 'micro'],
  ['Podios', 'podios', 'Campeones y finalistas', 'copa'], ['Rachas', 'rachas', 'Eventos seguidos llegando lejos', 'fuego'],
  // ⚡📈 Actividad (lo que era Eventos) y Ascensos (Dlx, 13/11/2026: «puedes hacer que aparezca el de ascensos y eventos
  // pero eventos renombrados actividad»): estaban en las pestañas del Ranking y no en esta lista
  ['Actividad', 'eventos', 'Quién compite más: en general y en eventos', 'pulso'],
  ['Países', 'paises', 'Por los puntos de su gente', 'mundo'], ['Crews', 'crews', 'Por los puntos de sus miembros', 'crews'],
  ['Ascensos', 'ascensos', 'El ascenso de cada servidor, al día', 'subir'],
  // 🎯 sin «Misiones» (02/12/2026, Dlx: «quita Misiones del ranking»): ver `RANKINGS` de ranking.jsx
  ['Most Wanted', 'mw', 'Los buscados de la semana', 'mira']];
export const GRUPOS = [
  ['Inicio', '#/'],
  ['Ranking', '#/ranking', RK_SUBS.map(([n, s, d, i]) => [n, '#/ranking/' + s, d, i])],
  // 🎬 Reels, al lado del Ranking (24/11/2026, Dlx: «ahí al costado de rankings»)
  ['Videos', '#/videos'],
  ['Eventos', '#/eventos', [['Calendario', '#/eventos', 'Todos los torneos y la campana', 'eventos'], ['Competencias', '#/competencias', 'La Copa, la Liga de 10 y la Rapid', 'competencias'],
    ['Ligas', '#/ligas', 'Las ligas de cada servidor', 'ligas'],
    // 🗺️ Plazas cerca de ti (05/12/2026, Dlx: «1, ambos»): dentro de Eventos Y como sección propia, abajo
    ['Plazas cerca de ti', '#/plazas', 'Las plazas y ligas a menos de 150 km de ti', 'plazas'],
    ['Eventos pro', '#/pro', 'FMS, BDM Gold y DEM, con sus fechas', 'plazas']]],
  ['Plazas', '#/plazas'],
  ['Pase rapero', '#/pase'],
  ['Publicaciones', '#/publicaciones'],
  ['Comunidad', '', [['Crews', '#/crews', 'Arma la tuya o súmate a una', 'crews'], ['Tarjetas', '#/tarjetas', 'Las de cada rapero', 'tarjetas'],
    ['Salón de la fama', '#/salon', 'Los que ya ganaron', 'salon'], ['Socios', '#/socios', 'Los servidores de la Liga', 'socios'],
    // 📖 la Guía volvió a la lista (18/11/2026): su lugar de arriba es de la Tienda (ver abajo)
    ['Guía', '#/guia', 'Cómo funciona todo', 'guia']]],
  // 🛍️ LA TIENDA, EN EL LUGAR DE LA GUÍA (18/11/2026, Dlx: «en la cabecera pensaba en añadir tienda pero no sé si alcance
  // a verse bien en todas las pantallas», y a las opciones medidas, «en lugar de Guía»). Sola no entraba: medido, a
  // 1440 px quedaban 46 px libres y «Tienda» pide ~64. En el lugar de la Guía (que estaba suelta desde el 12/11: «al
  // costado de Comunidad») pide ~12 px más que ella, y entra en todos los anchos
  ['Tienda', '#/tienda'],
];
// las páginas de cada grupo, para marcarlo cuando estás adentro
const PAGINAS_DE = { Ranking: ['ranking', 'duelos'], Eventos: ['eventos', 'competencias', 'ligas', 'avisos'], Comunidad: ['crews', 'crew', 'tarjetas', 'salon', 'socios', 'mundo', 'guia'] };

// 🫨 UNA LISTA ABIERTA POR VEZ (26/11/2026, «la barra parece que tiene un terremoto al seleccionar categorías»): cada grupo
// tenía su propio abierto, así que al pasar de Ranking a Eventos la de Ranking seguía 160 ms abierta y 120 ms más yéndose
// mientras la otra bajaba: dos paneles moviéndose en sentidos contrarios debajo de la barra. Ahora el estado es de
// `MenuArriba` (`est.ab`, el nombre del abierto): abrir uno cierra el otro en el acto, y si ya había uno abierto el cambio
// es seco (`cambia`: sin entrada ni salida), como un menú que ya estaba desplegado
function Grupo({ n, items, on, pagina, est, setEst }) {
  const abierto = est.ab === n;
  // acepta un valor o una función (como el setState de antes); cerrar sólo cierra si el abierto sigue siendo éste
  const setAbierto = (v) => setEst((s) => {
    const nv = typeof v === 'function' ? v(s.ab === n) : v;
    const ab = nv ? n : (s.ab === n ? '' : s.ab);
    return ab === s.ab ? s : { ab, cambia: !!(ab && s.ab) };
  });
  const caja = useRef(null);
  const t = useRef(null);
  // se cierra tocando afuera (dentro del shadow root: por `composedPath`, como el buscador), con Escape y al cambiar de página
  useEffect(() => {
    if (!abierto) return undefined;
    const fuera = (e) => { const p = e.composedPath ? e.composedPath() : []; if (caja.current && !p.includes(caja.current)) setAbierto(false); };
    const tecla = (e) => { if (e.key === 'Escape') { setAbierto(false); const b = caja.current && caja.current.querySelector('button'); if (b) b.focus(); } };
    const cambio = () => setAbierto(false);
    document.addEventListener('pointerdown', fuera, true);
    window.addEventListener('keydown', tecla);
    window.addEventListener('lg:dir', cambio);
    return () => { document.removeEventListener('pointerdown', fuera, true); window.removeEventListener('keydown', tecla); window.removeEventListener('lg:dir', cambio); };
  }, [abierto]);
  // con el mouse se abre al pasar por encima; se cierra con un respiro, así cruzar el hueco hasta la lista no la cierra
  const entra = (e) => { if (e.pointerType !== 'mouse') return; clearTimeout(t.current); setAbierto(true); };
  const sale = (e) => { if (e.pointerType !== 'mouse') return; clearTimeout(t.current); t.current = setTimeout(() => setAbierto(false), 160); };
  useEffect(() => () => clearTimeout(t.current), []);
  // 🖱️ con el mouse el clic sólo abre (18/11/2026): el pointerenter ya la había abierto y el clic la cerraba en el acto. El
  // dedo y el teclado siguen alternando (Enter no trae pointerdown). Se recuerda en pointerdown: Safari viejo no trae
  // `pointerType` en el click
  const tipo = useRef('');
  const [verP, despide] = usePresencia(abierto, 120);
  // si se fue porque se abrió otro, se va sin despedirse: dos paneles a la vez era el temblor (y queda «cedido» hasta que
  // se vuelva a abrir, así no reaparece despidiéndose si el otro se cierra enseguida)
  const cedio = useRef(false);
  if (abierto) cedio.current = false;
  else if (est.ab) cedio.current = true;
  const ver = abierto || (verP && !cedio.current);
  const id = 'grp-' + norm(n).replace(/[^a-z]/g, '');
  return (
    <div className={'grp' + (abierto ? ' abierto' : '')} data-tuto={'menu-' + norm(n).replace(/[^a-z]/g, '')} ref={caja} onPointerEnter={entra} onPointerLeave={sale}>
      <button type="button" className={'grp-b' + (on ? ' on' : '')} aria-expanded={abierto} aria-controls={id}
        onPointerDown={(e) => { tipo.current = e.pointerType; }}
        onClick={() => { const m = tipo.current === 'mouse'; tipo.current = ''; setAbierto((v) => (m ? true : !v)); }}>
        {n}<Chevron /></button>
      {ver ? (
        // 🔔 CON EL ESTILO DE LA CAMPANA (Dlx, 13/11/2026: «me gusta bastante el estilo de notificaciones… al abrir cada
        // categoría como rankings»): el título en Anton arriba y cada sección en una fila con su ícono en un círculo
        <div className={'grp-lista' + (items.length > 6 ? ' dos' : '') + (despide && !abierto ? ' sale' : '') + (abierto && est.cambia ? ' cambia' : '')} id={id}>
          <p className="grp-h"><b>{n}</b><small>{items.length} {n === 'Ranking' ? 'tablas' : 'secciones'}</small></p>
          <div className="grp-items">
            {items.map(([nn, h, d, k]) => (
              <a key={h} href={h} onClick={(e) => { subirSiEsta(h)(e); setAbierto(false); }}
                className={pagina && h === '#/' + pagina ? 'on' : ''}>
                <span className="grp-ico"><Ico n={k} t={18} /></span><span><b>{nn}</b><small>{d}</small></span></a>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

// 📰 «N NUEVAS» EN PUBLICACIONES (12/11/2026, la maqueta: «Publicaciones · 3 nuevas»): lo que salió desde la última vez que
// la abriste (`lg:pub-visto`, lo anota publicaciones2.jsx). La primera vez, nada: si no, a quien nunca entró le saldrían
// cien. Con tope en 99
export function pubNuevas(liga, pagina) {
  if (!liga || pagina === 'publicaciones') return 0;
  let visto = 0;
  try { visto = Number(localStorage.getItem('lg:pub-visto')) || 0; } catch (e) { visto = 0; }
  if (!visto) return 0;
  return Math.min(99, (liga.muro || []).filter((it) => { const t = Date.parse(it.t || ''); return t > visto; }).length);
}

function MenuArriba({ pagina, nuevas }) {
  // qué grupo está abierto ('' ninguno) y si se llegó desde otro abierto (ver `Grupo`)
  const [est, setEst] = useState({ ab: '', cambia: false });
  return (
    <nav className="menu" aria-label="Secciones">
      {GRUPOS.map(([n, r, items]) => {
        if (!items) {
          const on = n === 'Inicio' ? !pagina : pagina && r === '#/' + pagina;
          const badge = r === '#/publicaciones' && nuevas ? <i className="m-nuevas" aria-label={nuevas + ' nuevas'}>{nuevas}</i> : null;
          return <a key={n} href={r} title={QUE_ES[r]} onClick={subirSiEsta(r)} className={on ? 'on' : ''}>{n}{badge}</a>;
        }
        return <Grupo key={n} n={n} items={items} pagina={pagina} est={est} setEst={setEst} on={!!pagina && (PAGINAS_DE[n] || []).includes(pagina)} />;
      })}
    </nav>
  );
}
// «Socios» es lo que era «Mundo» (Dlx, 03/10/2026: «1. A»); `#/mundo` sigue abriéndolo (App.jsx). «Ligas», al lado de
// Tarjetas desde el 16/10/2026 (Dlx: «que ligas tenga su propio espacio aparte de ranking… al costado de tarjetas»)
// Y «Pase rapero» y «Publicaciones», intercambiados el mismo día (Dlx: «intercambiá eso»), y Ligas a la IZQUIERDA de
// Tarjetas (Dlx: «Ligas tiene que estar al lado izquierdo de tarjetas»). Y el Salón de la fama, una sección más (Dlx, el
// mismo día, a «¿dónde va?»: «en el menú, como sección»)
// 🗣️ QUÉ ES CADA UNA, en palabras comunes (Dlx, 12/10/2026, el research «página sencilla»: «hacé todo menos los dos
// puntos que chocan»). Los nombres se quedan —«Pase rapero» y «Socios» son de la Liga— y llevan al lado lo que son: en
// el menú ☰ debajo del nombre, y arriba en la compu al pasar el mouse
export const QUE_ES = {
  '#/': 'Lo que pasa ahora en la Liga', '#/eventos': 'Cuándo se compite, y la campana para enterarte',
  '#/ranking': 'Las tablas de la temporada', '#/videos': 'Los momentos de las batallas, cortos y largos', '#/competencias': 'La Copa, la Liga de 10 y la Rapid de la semana', '#/publicaciones': 'Campeones, rangos nuevos y anuncios',
  '#/plazas': 'Las plazas y ligas a 150 km de ti', '#/pro': 'FMS, BDM Gold y DEM, con sus fechas', '#/tarjetas': 'Las tarjetas de cada rapero', '#/ligas': 'Las ligas de los servidores, con su tabla',
  '#/crews': 'Arma tu crew o súmate a una, con su tier',
  '#/salon': 'Los campeones, los récords y lo más difícil de la Liga',
  '#/pase': 'Premios por participar en la temporada',
  '#/tienda': 'Tus Puntos de Tienda, y Ponle precio', '#/invitar': 'Tu link de invitación, tu track y tus invitados', '#/socios': 'Los servidores que forman la Liga',
  '#/guia': 'Cómo funciona todo',
};

function Marca({ liga }) {
  return (
    <a className="marca" href="#/">
      <img alt="" src="/ul.png" />
      <span className="lockup"><b>DISCORD RAP</b> <b>EN ESPAÑOL</b><small className="lg">LIGA GLOBAL · {liga.temp}</small></span>
    </a>
  );
}

// ── el buscador: raperos, y también servidores, países y crews (Dlx, 01/10/2026: «sí», la E). Primero lo que es
// exactamente lo buscado, después lo que empieza así y al final lo que lo contiene; a igual coincidencia, raperos
// primero. Vive arriba en la computadora y en el menú ☰ en el celular, donde arriba no entra
const TIPOS = { rapero: 0, global: 0.5, servidor: 1, pais: 2, crew: 3, competencia: 3.5, pagina: 4, evento: 5, video: 6, pub: 7 };
const ETIQUETA_TIPO = { rapero: 'rapero', global: 'rapero', servidor: 'servidor', pais: 'país', crew: 'crew', competencia: 'competencia', pagina: 'página', evento: 'evento', video: 'video', pub: 'publicación' };
// 📰 EL TÍTULO DE CADA PUBLICACIÓN DEL MURO, para buscarla (25/11/2026, Dlx: «que me deje buscar videos que estén ahí, publicaciones
// etc»). Lo que dice la tarjeta en Publicaciones, corto: qué pasó; quién y dónde van en el texto que se busca
const PUB_TIT = { campeon: 'Campeón', podio: (it) => it.puesto || 'Podio', rango: (it) => 'Rango ' + (it.rg || ''), tarjeta: (it) => 'Tarjeta de ' + (it.carta || ''),
  caza: 'Cacería', pase: (it) => 'Pase · nivel ' + (it.nivel || ''), racha: (it) => 'Racha de ' + (it.racha || ''), crewnueva: 'Crew nueva', crewunion: 'Se unió a una crew',
  anuncio: 'Anuncio', promo: 'Promo', liga: 'La Liga', svnuevo: 'Servidor nuevo', svtier: 'Sube de tier', svrecord: 'Récord del servidor', svtop: 'El mejor del servidor',
  svsemana: 'La semana del servidor', svlunes: 'El lunes del servidor', svmeta: 'La meta del servidor', svchat: 'El chat del servidor', resnoche: 'La noche' };
const nombresPub = (it) => (Array.isArray(it.quien) ? it.quien : []).map((q) => limpio(Array.isArray(q) ? q[0] : q)).filter(Boolean);
// 🌎 el grupo de cada uno en el Ranking global (los mismos nombres que global.jsx)
const GRUPO_GLOBAL = { pro: 'Pro', plaza: 'Under', liga: 'Liga' };  // «Under» (Dlx, 25/11/2026), como GRUPO de global.jsx
// 🔎 «QUE TE DEJE BUSCAR CUALQUIER COSA» (Dlx, 13/11/2026): también las páginas (las del menú, cada ranking y lo de tu
// cuenta) y los eventos (los que vienen y los de las últimas semanas)
// ⚙️ «Ajustes» abre «La app» (18/11/2026): `#/ajustes` caía en el resumen de Tu cuenta, igual que el resultado de al lado.
// En el celular `enMovil` (cuenta.jsx) pasa 'app' a «Hora y zona»
const PAGINAS_EXTRA = [['Tienda', '#/tienda', 'tienda'], ['Inventario', '#/inventario', 'tarjetas'], ['Tu cuenta', '#/cuenta', 'perfil'],
  ['Ajustes', '#/cuenta/app', 'engranaje'], ['Novedades de la página', '#/cambios', 'novedades']];
// 🔑 Y POR SUS AKAS (Dlx, 07/10/2026: «cuando buscan a alguien con cualquiera de sus akas, que le aparezca el mismo
// rapero… si alguien busca vice, que aparezca el nombre principal»). El payload ya trae `alias` —{aka: clave}, los de
// quien tiene perfil; lo arma `subir_web._alias()` y lo usa la llave en vivo—, con la clave como `respaldo._norm()`:
// minúsculas, sin tildes y sólo letras y números. Un aka cuenta medio punto menos que el nombre: si alguien SE LLAMA así,
// sale primero
const normAka = (s) => norm(s).replace(/[^\p{L}\p{N}]/gu, '');
// 🔎 EL BUSCADOR CON EJEMPLOS (Dlx, 19/10/2026, «me gustan todas», a «Command Search» de 21st): mientras está vacío, el
// placeholder va mostrando qué se puede buscar, uno por vez. Sin tipeo letra por letra: en el celular cansa, y con
// «Menos animaciones» se queda en el primero
const EJEMPLOS = ['Busca un rapero…', 'Busca un servidor…', 'Busca una crew…', 'Busca un video…', 'Busca una publicación…', 'Buscar en la Liga'];
function useEjemplo(activo) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!activo) return undefined;
    const app = document.querySelector('#inicio-nuevo');
    const calma = !!(app && app.shadowRoot && app.shadowRoot.querySelector('.app.calma'));
    if (calma || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return undefined;
    const t = setInterval(() => setI((x) => (x + 1) % EJEMPLOS.length), 2800);
    return () => clearInterval(t);
  }, [activo]);
  return EJEMPLOS[i];
}

// 🕘 LO ÚLTIMO QUE ABRISTE DESDE EL BUSCADOR (13/11/2026, Dlx: «que por default te muestre recomendaciones»): sólo en este
// navegador, los cinco últimos, con lo justo para dibujarlos
const REC_K = 'lg:busca-rec';
const leerRec = () => { try { const v = JSON.parse(localStorage.getItem(REC_K) || '[]'); return Array.isArray(v) ? v.slice(0, 5) : []; } catch (e) { return []; } };
const guardarRec = (r) => {
  const x = { tipo: r.tipo, id: r.id, n: r.n, href: r.href, k: r.k, cc: r.cc, logo: r.logo, ico: r.ico, sub: r.sub, ft: r.ft,
    crew: r.crew ? { crew: r.crew.crew, clave: r.crew.clave, logo: r.crew.logo } : undefined };
  try { localStorage.setItem(REC_K, JSON.stringify([x].concat(leerRec().filter((y) => y.id !== x.id)).slice(0, 5))); } catch (e) { /* sin guardar */ }
};
// los atajos de abajo del panel: las páginas que más se abren
const ATAJOS_BUSCA = [['Ranking', '#/ranking'], ['Eventos', '#/eventos'], ['Pase rapero', '#/pase'], ['Crews', '#/crews'], ['Publicaciones', '#/publicaciones'], ['Tienda', '#/tienda']];

export function Buscar({ liga, onIr, sugerencias = false }) {
  const [q, setQ] = useState('');
  // 💎 lo público del Pase, UNA vez para todo el buscador: el sello Premium de cada rapero (sólo raperos)
  const pub = usePases();
  const [rec, setRec] = useState(leerRec);
  const ejemplo = useEjemplo(!q);
  // 🔴 TODOS LOS QUE TIENEN PERFIL, NO SÓLO LOS 200 DE LA TABLA (13/10/2026, Dlx: «a pesar de que existe Lil Drako no
  // aparece en el buscador»). Desde la 2.97 tiene perfil todo el que jugó, pero los que no están en el top 200 viajan en
  // `/api/perfiles` (`p[k].f`) y el buscador sólo miraba la tabla del lobby. Se piden la primera vez que se escribe
  // (`window.perfiles()`, la misma copia que usan el perfil y Tarjetas): quien no busca no los baja
  const [todos, setTodos] = useState(null);
  useEffect(() => {
    if (todos || q.trim().length < 2 || typeof window.perfiles !== 'function') return undefined;
    let vivo = true;
    Promise.resolve(window.perfiles()).then((d) => { if (vivo && d && d.p) setTodos(d.p); }).catch(() => {});
    return () => { vivo = false; };
  }, [q, todos]);
  // 🌎 Y LA GENTE DEL RANKING GLOBAL (24/11/2026, Dlx: «asegúrate que todos tengan perfiles buscables, incluso los del
  // ranking global»): los pros, las plazas y los de la Liga que no tienen perfil acá. Cada uno abre su perfil
  // (`#/global/<k>`, `PerfilGlobal` de global.jsx; Dlx: «que todos ellos tengan un perfil como …/r/dlx»). `/global.json` se pide la primera vez que se escribe, como `todos`, y es el
  // mismo pedido que usa la página del Ranking global (global_datos.js). Los de la Liga con perfil no se repiten: ya salen
  // como raperos, con su perfil de la Liga
  const [glob, setGlob] = useState(globalListo);
  useEffect(() => {
    if (glob || q.trim().length < 2) return undefined;
    let vivo = true;
    bajarGlobal().then((d) => { if (vivo && d && Array.isArray(d.g)) setGlob(d); }, () => {});
    return () => { vivo = false; };
  }, [q, glob]);
  // 🎞️ los videos de los canales (cortos y largos), la primera vez que se escribe: el mismo pedido que usa Reels
  const [clips, setClips] = useState(clipsListos);
  useEffect(() => {
    if (clips || q.trim().length < 2) return undefined;
    let vivo = true;
    bajarClips().then((d) => { if (vivo && d && Array.isArray(d.c)) setClips(d); });
    return () => { vivo = false; };
  }, [q, clips]);
  // 🎬 TODOS LOS VIDEOS, PARA BUSCARLOS (25/11/2026): los shorts de cada uno (`vs` de /global.json), los videos de los canales
  // (/global_clips.json) y las batallas enteras del Ranking global (`v`). Cada uno abre Reels con ese video
  // (`#/reels/<id>`): un short, en su lugar del feed; lo demás, en el centro en horizontal
  const videos = useMemo(() => {
    const out = [];
    const ya = new Set();
    const nom = new Map();
    const pone = (vid, n, sub, extra) => {
      if (!vid || ya.has(vid) || !n) return;
      ya.add(vid);
      out.push({ tipo: 'video', id: 'v' + vid, vid, n: limpio(n), sub, href: '#/videos/' + vid, busca: extra });
    };
    if (glob && Array.isArray(glob.g)) {
      const cs = glob.cs || [];
      glob.g.forEach((g) => { if (g && g.k) nom.set(g.k, limpio(g.n)); });
      glob.g.forEach((g) => {
        (g.vs || []).forEach((v) => pone(v[0], v[3] || nom.get(g.k), 'Short · ' + (cs[v[1]] || ''), [nom.get(g.k), ...(v[2] || []).map((k) => nom.get(k))].join(' ')));
      });
    }
    if (clips && Array.isArray(clips.c)) {
      const cs = clips.cs || [];
      const corte = clips.corte || 300;
      clips.c.forEach(([vid, ci, ks, t, seg]) => {
        const m = Math.floor(seg / 60) + ':' + String(seg % 60).padStart(2, '0');
        pone(vid, t, (seg > corte ? 'Video largo' : 'Video') + ' · ' + m + ' · ' + (cs[ci] || ''), (ks || []).map((k) => nom.get(k)).join(' ') + ' ' + (cs[ci] || ''));
      });
    }
    if (glob && Array.isArray(glob.g)) {
      const ev = glob.ev || [];
      glob.g.forEach((g) => {
        (g.v || []).forEach((v) => {
          if (v[4]) return;
          const e = ev[v[1]] || [];
          pone(v[0], nom.get(g.k) + ' vs ' + String(v[2] || '').toUpperCase(), 'Batalla · ' + limpio(e[1] || ''), limpio(e[1] || ''));
        });
      });
    }
    return out;
  }, [glob, clips]);
  // 📰 las publicaciones del muro (las mismas de la página Publicaciones), cada una con su link
  const pubs = useMemo(() => (liga.muro || []).filter((it) => it && it.id && PUB_TIT[it.tipo] !== undefined).map((it) => {
    const tit = typeof PUB_TIT[it.tipo] === 'function' ? PUB_TIT[it.tipo](it) : PUB_TIT[it.tipo];
    const ns = nombresPub(it);
    const donde = limpio(it.ev || it.nombre || it.tit || it.de || '');
    const n = ns.length ? tit + ': ' + ns.slice(0, 3).join(', ') : (it.tipo === 'liga' || it.tipo === 'promo' ? limpio(it.tit || tit) : tit);
    return { tipo: 'pub', id: 'b' + it.id, n, sub: [donde !== n ? donde : '', it.sv ? siglaDe(it.sv) : ''].filter(Boolean).join(' · ') || 'Publicación',
      href: '#/publicaciones/' + it.id, busca: [ns.join(' '), donde, it.sv || '', it.sv ? siglaDe(it.sv) : '', it.crew || '', it.a || ''].join(' ') };
  }), [liga]);
  // 🏆 y las competencias (24/11/2026): FMS España, Red Bull Batalla Chile… de la carrera de cada uno (global_datos.js)
  const [hist, setHist] = useState(historiaLista);
  useEffect(() => {
    if (hist || q.trim().length < 2) return undefined;
    let vivo = true;
    bajarHistoria().then((d) => { if (vivo && d && d.p && Object.keys(d.p).length) setHist(d); });
    return () => { vivo = false; };
  }, [q, hist]);
  const comps = useMemo(() => {
    if (!glob || !hist) return [];
    return Object.values(indiceCompetencias(hist, glob)).filter((c) => c.tit.length || c.ev.length).map((c) => ({
      tipo: 'competencia', id: 'm' + c.id, n: c.n, href: '#/competencia/' + c.id,
      sub: 'Competencia' + (c.tit.length ? ' · ' + c.tit.length + (c.tit.length === 1 ? ' podio' : ' podios') : '') + (c.ev.length ? ' · en la T1' : ''),
    }));
  }, [glob, hist]);
  const deGlobal = useMemo(() => {
    if (!glob || !Array.isArray(glob.g)) return [];
    const out = [];
    glob.g.forEach((g, i) => {
      if (!g || !g.k || !g.n) return;
      if ((g.lg || g.esc === 'liga') && liga.quien && liga.quien(g.n, g.lg)) return;
      const pos = g.p > 0 ? i + 1 : 0;
      out.push({ tipo: 'global', id: 'g' + g.k, n: limpio(g.n), href: '#/global/' + encodeURIComponent(g.k), cc: g.cc || '',
        ft: g.ft || '', sub: [GRUPO_GLOBAL[g.esc] || '', pos ? '#' + pos + ' del Ranking global' : 'Ranking global'].filter(Boolean).join(' · ') });
    });
    return out;
  }, [glob, liga]);
  const akas = useMemo(() => {
    const m = {};
    Object.entries(liga.d.alias || {}).forEach(([a, k]) => { (m[k] = m[k] || []).push(a); });
    return m;
  }, [liga]);
  const res = useMemo(() => {
    const t = norm(q).trim();
    if (!t) return [];
    // 🔴 Y SIN ESPACIOS: «lildrako» no encontraba a «Lil Drako». Se compara también todo junto (`normAka`), con un
    // poquito menos de puntaje que lo escrito igual
    const tc = normAka(q);
    const nota = (...xs) => Math.min(...xs.map((x) => {
      const n = norm(x).trim(), c = normAka(x);
      const a = n === t ? 0 : (n.startsWith(t) ? 1 : (n.includes(t) ? 2 : 9));
      const b = tc.length < 2 ? 9 : c === tc ? 0.25 : (c.startsWith(tc) ? 1.25 : (c.includes(tc) ? 2.25 : 9));
      return Math.min(a, b);
    }));
    const ta = normAka(q);
    const porAka = (k) => {
      let mejor = [9, ''];
      if (ta.length >= 2) {
        (akas[k] || []).forEach((a) => {
          const x = a === ta ? 0.5 : a.startsWith(ta) ? 1.5 : a.includes(ta) ? 2.5 : 9;
          if (x < mejor[0]) mejor = [x, a];
        });
      }
      return mejor;
    };
    const todo = [];
    (liga.d.tabla || []).forEach((f) => {
      const x = nota(f.n), [xa, a] = porAka(f.k);
      todo.push({ tipo: 'rapero', id: 'r' + f.k, n: limpio(f.n), href: '#/r/' + encodeURIComponent(f.k), k: f.k,
        x: Math.min(x, xa), aka: xa < x ? a : '' });
    });
    // los que tienen perfil y no están en la tabla (ver `todos`, arriba)
    if (todos) {
      const ya = new Set((liga.d.tabla || []).map((f) => f.k));
      Object.entries(todos).forEach(([k, v]) => {
        const f = v && v.f;
        if (!f || !f.n || ya.has(k)) return;
        const x = nota(f.n), [xa, a] = porAka(k);
        todo.push({ tipo: 'rapero', id: 'r' + k, n: limpio(f.n), href: '#/r/' + encodeURIComponent(k), k, x: Math.min(x, xa), aka: xa < x ? a : '' });
      });
    }
    deGlobal.forEach((r) => { const x = nota(r.n); if (x < 9) todo.push({ ...r, x }); });
    comps.forEach((r) => { const x = nota(r.n); if (x < 9) todo.push({ ...r, x }); });
    // los videos y las publicaciones: después de la gente y los lugares con la misma coincidencia (+0.5), y por lo que dice
    // su título o por quién sale
    if (t.length >= 2) {
      videos.forEach((r) => { const x = nota(r.n, r.busca || ''); if (x < 9) todo.push({ ...r, x: x + 0.5 }); });
      pubs.forEach((r) => { const x = nota(r.n, r.busca || ''); if (x < 9) todo.push({ ...r, x: x + 0.5 }); });
    }
    Object.values(liga.svs).forEach((s) => todo.push({ tipo: 'servidor', id: 's' + s.sv, n: limpio(s.nombre || siglaDe(s.sv)), sub: siglaDe(s.sv), href: '#/sv/' + siglaDe(s.sv), logo: liga.logo(s.sv),
      x: nota(s.sv, siglaDe(s.sv), s.nombre || '') }));
    (liga.d.paises || []).filter((p) => p.n).forEach((p) => todo.push({ tipo: 'pais', id: 'p' + p.cc, n: nombrePais(p.cc), href: '#/pais/' + p.cc, cc: p.cc, x: nota(nombrePais(p.cc)) }));
    (liga.d.crews || []).forEach((c) => todo.push({ tipo: 'crew', id: 'c' + (c.clave || c.crew), n: limpio(c.crew), href: '#/crew/' + encodeURIComponent(c.clave || c.crew), crew: c, x: nota(c.crew) }));
    // las páginas: las del menú de arriba (con lo de adentro de cada grupo) y lo de tu cuenta
    const vistas = new Set();
    const pagina = (n, href, ico, sub) => {
      if (!href || vistas.has(href + n)) return;
      vistas.add(href + n);
      todo.push({ tipo: 'pagina', id: 'g' + href + n, n, href, ico, sub, x: nota(n, sub ? sub + ' ' + n : n) });
    };
    GRUPOS.forEach(([n, href, sub]) => {
      if (href) pagina(n, href, sub ? (sub[0] || [])[3] : 'inicio');
      (sub || []).forEach(([sn, sh, , si]) => pagina(n === 'Ranking' ? 'Ranking ' + sn : sn, sh, si, n === 'Ranking' ? '' : n));
    });
    PAGINAS_EXTRA.forEach(([n, href, ico]) => pagina(n, href, ico));
    // los eventos: los que vienen y los que pasaron hace poco, por su nombre
    const evVistos = new Set();
    (liga.proximos ? liga.proximos() : []).concat((liga.d.calendario || []).map((c) => ({ nombre: c.n, sv: c.sv, cuando: c.t })))
      .forEach((e) => {
        const n = limpio(e.nombre || '');
        const id = (e.sv || '') + '|' + norm(n);
        if (!n || evVistos.has(id)) return;
        evVistos.add(id);
        todo.push({ tipo: 'evento', id: 'e' + id, n, sub: siglaDe(e.sv), href: '#/eventos', logo: e.sv ? liga.logo(e.sv) : '', x: nota(n) + 0.5 });
      });
    // ⚠️ el tope va POR TIPO de los videos y publicaciones: «mecha» trae decenas de videos, y con un tope común se comían
    // los cupos de los servidores, crews y páginas
    const orden = todo.filter((r) => r.x < 9).sort((a, b) => (a.x - b.x) || (TIPOS[a.tipo] - TIPOS[b.tipo]) || a.n.localeCompare(b.n));
    const tope = sugerencias ? 40 : 8;
    const resto = orden.filter((r) => r.tipo !== 'video' && r.tipo !== 'pub');
    const extra = sugerencias ? orden.filter((r) => r.tipo === 'video').slice(0, 30).concat(orden.filter((r) => r.tipo === 'pub').slice(0, 20))
      : orden.filter((r) => r.tipo === 'video' || r.tipo === 'pub').slice(0, Math.max(2, tope - resto.length));
    return resto.slice(0, tope).concat(extra).sort((a, b) => (a.x - b.x) || (TIPOS[a.tipo] - TIPOS[b.tipo]) || a.n.localeCompare(b.n)).slice(0, sugerencias ? 90 : tope);
  }, [q, liga, todos, deGlobal, comps, videos, pubs, sugerencias]);
  const ir = (r) => { if (r && r.href) guardarRec(r); setQ(''); if (onIr) onIr(); };
  // 🔔 en la barra de arriba, los resultados con el estilo de la campana: filtros por tipo y una fila por resultado
  const [cat, setCat] = useState('todo');
  const catR = (r) => (r.tipo === 'global' ? 'rapero' : r.tipo === 'rapero' || r.tipo === 'servidor' || r.tipo === 'crew' || r.tipo === 'video' || r.tipo === 'pub' ? r.tipo : 'mas');
  const cuentaR = { todo: res.length };
  res.forEach((r) => { cuentaR[catR(r)] = (cuentaR[catR(r)] || 0) + 1; });
  // en «Todo», diez; en un filtro, todo lo de ese tipo (hasta 30 videos y 20 publicaciones)
  const resVer = sugerencias ? res.filter((r) => cat === 'todo' || catR(r) === cat).slice(0, cat === 'todo' ? 10 : 30) : res;
  // ⚠️ se cierra al tocar afuera y al cambiar de página: quedaba abierto encima de la siguiente (revisión del 03/10/2026)
  const caja = useRef(null);
  useEffect(() => {
    if (!q) return undefined;
    const fuera = (e) => { const p = e.composedPath ? e.composedPath() : []; if (caja.current && !p.includes(caja.current)) setQ(''); };
    const cambio = () => setQ('');
    document.addEventListener('pointerdown', fuera, true);
    window.addEventListener('lg:dir', cambio);
    return () => { document.removeEventListener('pointerdown', fuera, true); window.removeEventListener('lg:dir', cambio); };
  }, [q]);
  const icono = (r) => {
    if (r.tipo === 'rapero') return <Cara liga={liga} k={r.k} nombre={r.n} cls={'cara' + (esPremium(pub, r.k) ? ' sp-prem-aro' : '')} />;
    if (r.tipo === 'servidor') return <span className="cara"><img alt="" src={r.logo} /></span>;
    if (r.tipo === 'pais') return <span className="cara"><img alt="" src={'/banderas/g/' + r.cc + '.webp'} /></span>;
    if (r.tipo === 'competencia') return <span className="cara br-ico"><Ico n="copa" t={16} /></span>;
    if (r.tipo === 'video') return <span className="cara bs-vid"><img alt="" loading="lazy" src={'https://i.ytimg.com/vi/' + r.vid + '/mqdefault.jpg'} /></span>;
    if (r.tipo === 'pub') return <span className="cara br-ico"><Ico n="novedades" t={16} /></span>;
    // 🎤 los del Ranking global sin foto, con la silueta de rapero de las cartas (sin_foto.js, 25/11/2026)
    if (r.tipo === 'global') return <span className={'cara' + (r.ft ? '' : ' sil')}><img alt="" src={r.ft || siluetaDe(r.n)} loading="lazy" /></span>;
    if (r.tipo === 'pagina') return <span className="cara br-ico"><Ico n={r.ico || 'flecha'} t={16} /></span>;
    if (r.tipo === 'evento') return r.logo ? <span className="cara"><img alt="" src={r.logo} /></span> : <span className="cara br-ico"><Ico n="eventos" t={16} /></span>;
    return <CrewCirculo c={r.crew} cls="cara" />;
  };
  return (
    <div className="buscar-w" ref={caja}>
      <label className="buscar">
        <Ico n="buscar" t={18} />
        <input type="search" placeholder={ejemplo} aria-label="Buscar raperos, servidores, países, crews, páginas, eventos, videos y publicaciones" value={q} onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && resVer[0]) { location.hash = resVer[0].href; ir(resVer[0]); } if (e.key === 'Escape') setQ(''); }} />
      </label>
      {res.length && sugerencias ? (
        <div className="nt-p bs-panel">
          {Object.keys(cuentaR).length > 2 ? (
            <div className="nt-chips" role="group" aria-label="Filtrar resultados">{FILTROS_BUSCA.filter(([k]) => k === 'todo' || cuentaR[k]).map(([k, t]) => (
              <button key={k} type="button" className={'nt-chip' + (cat === k ? ' on' : '')} aria-pressed={cat === k} onClick={() => setCat(k)}>{t}<em>{cuentaR[k] || 0}</em></button>
            ))}</div>
          ) : null}
          <ul>{(resVer.length ? resVer : res.slice(0, 10)).map((r) => <li key={r.id}><FilaBusca liga={liga} r={r} icono={icono} ir={ir} pub={pub} /></li>)}</ul>
          <p className="nt-pie bs-pie"><span>Enter abre el primero</span><span className="bs-esc">Esc cierra</span></p>
        </div>
      ) : res.length ? (
        <ul className="busca-res">
          {res.map((r) => <li key={r.id}><a href={r.href} onClick={() => ir(r)}>{r.tipo === 'rapero' && r.k ? <FondoPropio liga={liga} k={r.k} /> : null}{icono(r)}<span>{r.n}{r.tipo === 'rapero' && esPremium(pub, r.k) ? <SelloPremium t={13} cls="sp-prem-in" /> : null}{r.aka ? <small className="br-aka">aka «{r.aka}»</small> : null}</span><small className="br-t">{ETIQUETA_TIPO[r.tipo]}{r.sub && r.sub !== r.n ? ' · ' + r.sub : ''}</small></a></li>)}
        </ul>
      ) : sugerencias && !q.trim() ? <Sugerencias liga={liga} rec={rec} icono={icono} ir={ir} pub={pub} borrar={() => { try { localStorage.removeItem(REC_K); } catch (e) { /* nada */ } setRec([]); }} />
        : sugerencias && q.trim() ? <div className="nt-p bs-panel"><p className="bs-nada">Nada con «{q.trim()}». Prueba con otro nombre o un aka.</p></div> : null}
    </div>
  );
}

// 💡 LO QUE MUESTRA EL BUSCADOR ANTES DE ESCRIBIR (13/11/2026, Dlx: «que por default te muestre recomendaciones sobre lo de
// abajo, o sea un panel semi transparente»): lo último que abriste, lo de hoy en la Liga, raperos (los que sigues o los de
// arriba de la Temporada) y atajos. Cada parte se apaga sola si no tiene con qué
// 🔔 CON EL ESTILO DE LA CAMPANA (13/11/2026, Dlx: «me gusta bastante el estilo de notificaciones, ¿podrías hacer que eso
// tenga la barra de búsqueda algo así?»): las mismas piezas `.nt-*` —la tira de lo de hoy, los títulos de sección y una
// fila por resultado con su cara, la esquinita de qué es y lo que dice al costado—
const FILTROS_BUSCA = [['todo', 'Todo'], ['rapero', 'Raperos'], ['video', 'Videos'], ['pub', 'Publicaciones'], ['servidor', 'Servidores'], ['crew', 'Crews'], ['mas', 'Más']];
const ICO_TIPO = { servidor: 'servidor', pais: 'mundo', crew: 'crews', pagina: 'flecha', evento: 'eventos' };
function subBusca(liga, r) {
  if (r.tipo === 'rapero') {
    const f = liga.T[r.k];
    const xs = [r.aka ? 'aka «' + r.aka + '»' : '', f && f.pos ? '#' + f.pos + ' Temporada' : '', f && f.rg ? 'Rango ' + f.rg : ''].filter(Boolean);
    return xs.length ? xs.join(' · ') : 'Rapero';
  }
  if (r.tipo === 'servidor') return r.sub && r.sub !== r.n ? r.sub + ' · servidor' : 'Servidor';
  if (r.tipo === 'crew') return 'Crew' + (r.crew && r.crew.n ? ' · ' + r.crew.n + (r.crew.n === 1 ? ' rapero' : ' raperos') : '');
  if (r.tipo === 'evento') return 'Evento' + (r.sub ? ' · ' + r.sub : '');
  if (r.tipo === 'pais') return 'País';
  if (r.tipo === 'global') return r.sub || 'Ranking global';
  if (r.tipo === 'competencia') return r.sub || 'Competencia';
  return r.sub ? r.sub : 'Página';
}
function FilaBusca({ liga, r, icono, ir, pub }) {
  return (
    <a className="nt-f bs-f" href={r.href} onClick={() => ir(r)}>
      {r.tipo === 'rapero' && r.k ? <FondoPropio liga={liga} k={r.k} /> : null}
      <span className="nt-cara bs-c">{icono(r)}{ICO_TIPO[r.tipo] ? <i className="nt-badge"><Ico n={ICO_TIPO[r.tipo]} t={10} /></i> : null}</span>
      <span className="nt-t"><b>{r.n}{r.tipo === 'rapero' && esPremium(pub, r.k) ? <SelloPremium t={13} cls="sp-prem-in" /> : null}</b><small>{subBusca(liga, r)}</small></span>
      <span className="nt-hora">{ETIQUETA_TIPO[r.tipo]}</span>
    </a>
  );
}
function Sugerencias({ liga, rec, icono, ir, borrar, pub }) {
  const hoy = liga.diaClave(liga.ahora);
  const vivos = liga.vivo();
  const hoyEv = vivos.concat(liga.luego().filter((x) => liga.diaClave(x.cuando) === hoy && !vivos.includes(x))).slice(0, 3);
  // 🧑 los que sigues aunque no estén en las 200 de la tabla (18/11/2026): con `liga.sigue` y `liga.T` no salían
  const sigo = (liga.sigueTodos || []).filter((k) => liga.quienK(k)).slice(0, 5);
  const raperos = (sigo.length ? sigo.map((k) => liga.quienK(k)) : liga.oficiales().slice(0, 5)).filter(Boolean);
  return (
    <div className="nt-p bs-panel">
      {hoyEv.length ? (
        <section>
          <p className="nt-s">Hoy en la Liga</p>
          {hoyEv.map((x, i) => {
            const v = vivos.includes(x);
            return (
              <a key={'ev' + i} className={'nt-vivo' + (v ? '' : ' luego')} href="#/eventos" onClick={() => ir()}>
                <span className="nt-pt" aria-hidden="true" />
                <b>{limpio(x.nombre)}<small>{siglaDe(x.sv)}{v ? ' · se está disputando' : ''}</small></b>
                {/* 🔑 sin hora que se pueda leer (`sin_hora`, 18/11/2026): su «cuando» es el de publicación, no una hora de inicio */}
                <em>{v ? 'EN VIVO' : x.sin_hora ? ('anunciado ' + liga.cuando(x.cuando)).toUpperCase() : liga.dia(x.cuando).replace(/^hoy /, '').toUpperCase()}</em>
              </a>
            );
          })}
        </section>
      ) : null}
      {rec.length ? (
        <section>
          <p className="nt-s">Lo último que abriste <button type="button" className="bs-borrar" onClick={borrar}>Borrar</button></p>
          <ul>{rec.map((r) => <li key={r.id}><FilaBusca liga={liga} r={r} icono={icono} ir={ir} pub={pub} /></li>)}</ul>
        </section>
      ) : null}
      {raperos.length ? (
        <section>
          <p className="nt-s">{sigo.length ? 'Los que sigues' : 'Arriba en la Temporada'}</p>
          <ul className="bs-caras">{raperos.map((f) => (
            <li key={f.k}><a href={'#/r/' + encodeURIComponent(f.k)} onClick={() => ir({ tipo: 'rapero', id: 'r' + f.k, n: limpio(f.n), href: '#/r/' + encodeURIComponent(f.k), k: f.k })}>
              <Cara liga={liga} k={f.k} nombre={f.n} cls={'cara' + (esPremium(pub, f.k) ? ' sp-prem-aro' : '')} /><span>{limpio(f.n)}{esPremium(pub, f.k) ? <SelloPremium t={12} cls="sp-prem-in" /> : null}</span>{f.pos ? <small>#{f.pos}</small> : null}</a></li>
          ))}</ul>
        </section>
      ) : null}
      <section>
        <p className="nt-s">Ir a</p>
        <div className="nt-chips bs-atajos">{ATAJOS_BUSCA.map(([n, h]) => <a key={h} className="nt-chip" href={h} onClick={() => ir()}>{n}</a>)}</div>
      </section>
      <p className="nt-pie bs-pie"><span>Raperos (también por su aka y los del Ranking global), servidores, países, crews, páginas y eventos</span><span className="bs-esc">Ctrl K · Esc</span></p>
    </div>
  );
}

// la cara de la cuenta de Discord con la que entraste (`lg:dc`), aunque no seas rapero: Dlx, 30/09/2026, «arriba
// debería estar el círculo de mi cuenta conectada con Discord». El `av` es `id/hash`, como el de la tabla.
export function CaraDc({ dc, cls = 'cara' }) {
  const [mal, setMal] = useState(null);
  if (dc && dc.av && mal !== dc.av) {
    return <span className={cls}><img alt="" src={'https://cdn.discordapp.com/avatars/' + dc.av + '.webp?size=128'} onError={() => setMal(dc.av)} /></span>;
  }
  return <span className={cls + ' ini'}>{(limpio(dc && dc.n).slice(0, 1) || '?').toUpperCase()}</span>;
}

// 🔎 EL BUSCADOR EN EL CELULAR, CON SU LUPA ARRIBA (Dlx, 16/10/2026: «agrega el ícono de búsqueda para celulares»): hasta
// ahora vivía sólo adentro del menú ☰. La lupa abre el mismo buscador solo, con el teclado listo
// 🔝 Y SE ABRE ENCIMA DEL MENÚ, EN LA MISMA LÍNEA (13/11/2026, Dlx: «para que no alargue la línea de la nada, o sea esa
// búsqueda aparezca sobre el menú»): en la compu tapa justo el menú (se mide dónde está); en el celular, la fila entera.
// Las sugerencias y los resultados bajan en un panel por encima de la página
function BarraBuscar({ liga, onCerrar }) {
  const caja = useRef(null);
  const [lugar, setLugar] = useState(null);
  useEffect(() => {
    const medir = () => {
      const el = caja.current, cab = el && el.parentElement;
      const nav = cab && cab.querySelector('nav.menu');
      const r = nav && nav.getBoundingClientRect(), rc = cab && cab.getBoundingClientRect();
      setLugar(r && r.width > 120 && rc ? { left: Math.round(r.left - rc.left), width: Math.round(r.width) } : null);
    };
    medir();
    window.addEventListener('resize', medir);
    return () => window.removeEventListener('resize', medir);
  }, []);
  useEffect(() => {
    const t = setTimeout(() => { const i = caja.current && caja.current.querySelector('input'); if (i) i.focus(); }, 30);
    const esc = (e) => { if (e.key === 'Escape') onCerrar(); };
    // 👆 tocar en cualquier otro lado de la página lo cierra (Dlx, 13/11/2026: «si se presiona en cualquier lado de la página
    // se quita el buscador»). La lupa no cuenta: ella misma abre y cierra. Por `composedPath`: vive en el shadow root
    const fuera = (e) => {
      const p = e.composedPath ? e.composedPath() : [];
      if (caja.current && p.includes(caja.current)) return;
      if (p.some((n) => n && n.classList && n.classList.contains('lupa-b'))) return;
      onCerrar();
    };
    window.addEventListener('keydown', esc);
    window.addEventListener('lg:dir', onCerrar);
    document.addEventListener('pointerdown', fuera, true);
    return () => {
      clearTimeout(t); window.removeEventListener('keydown', esc); window.removeEventListener('lg:dir', onCerrar);
      document.removeEventListener('pointerdown', fuera, true);
    };
  }, [onCerrar]);
  return (
    <div className={'cab-busca sobre' + (lugar ? '' : ' fila')} role="search" ref={caja} style={lugar || undefined}>
      <Buscar liga={liga} onIr={onCerrar} sugerencias />
      <button className="btn-ico cab-busca-x" type="button" aria-label="Cerrar el buscador" onClick={onCerrar}><Ico n="cerrar" t={18} /></button>
    </div>
  );
}

/** 📏 Lo que la cabecera prueba, en orden, hasta que el menú entre sin pisar nada (ver `Cabecera`). El último siempre entra. */
const PASOS_CAB = [[], ['sin-regalo'], ['sin-regalo', 'junto'], ['sin-titulo'], ['sin-titulo', 'sin-regalo'], ['sin-titulo', 'sin-regalo', 'junto'], ['sin-menu']];

export function Cabecera({ liga, dc, onMenu, pagina = '', sv = '' }) {
  const yo = liga.yo;
  const [busca, setBusca] = useState(false);
  // 👤 tu cara abre el menú de lo tuyo, con el Inventario primero (yomenu.jsx)
  const [yoM, setYoM] = useState(false);
  const [verYo, saleYo] = usePresencia(yoM, 120);
  const cara = yo ? <Cara liga={liga} k={yo.k} nombre={yo.n} /> : (dc ? <CaraDc dc={dc} /> : null);
  const nombre = yo ? limpio(yo.n) : (dc ? limpio(dc.n) : '');
  // 🔥 tu racha diaria: ya NO va acá (Dlx, 17/11/2026: «esa de racha diaria está abajo ya te dije»), pero pedirla es lo que
  // cuenta el día y trae tu nivel
  const R = useRacha(!!dc);
  // 💎 en su lugar, la insignia PREMIUM si tienes el Pase de rapero premium (Dlx: «en vez de ese 9 pon ahí PREMIUM… si
  // uno lo tiene, y si no, no»). Sale de lo público del Pase, como el sello de al lado del nombre (sello.jsx)
  const pases = usePases();
  const prem = !!yo && esPremium(pases, yo.k);
  // ⭐ tu nivel (el general: el de entrar, jugar y lo que hacés en la Liga; no el del Pase), con su barra hasta el siguiente
  // (Dlx, 13/11/2026: «al costado del círculo de perfil una barra… no de Pase de rapero sino nivel de XP en general»)
  const nv = R && R.nivel && R.nivel.n ? R.nivel : null;
  const nvPct = nv && nv.sig > nv.base ? Math.max(0, Math.min(100, Math.round((100 * (nv.xp - nv.base)) / (nv.sig - nv.base)))) : 0;
  // ⌨️ Ctrl K (o ⌘ K, o «/» fuera de un campo) abre el buscador, como la paleta de 21st que se tomó de referencia
  useEffect(() => {
    const tecla = (e) => {
      const enCampo = /^(INPUT|TEXTAREA|SELECT)$/.test((e.composedPath ? e.composedPath()[0] : e.target).tagName || '');
      if (((e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === 'k') || (e.key === '/' && !enCampo)) { e.preventDefault(); setBusca(true); }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, []);
  // 📏 EL MENÚ NUNCA PISA LA MARCA NI LOS BOTONES (Dlx, 18/11/2026: «make sure the cabecera is always like the second
  // image»). Va centrado en una columna que puede quedar más angosta que él, y entonces se desbordaba para los dos lados:
  // «LIGA GLOBAL · T1INICIO» y Tienda pegada a la lupa, a 1607 px en la Tienda (con MODS y tu chip con nivel y Premium). Se
  // MIDE, no se calcula (cambian el chip, los números del menú, las fuentes): si sus palabras no entran en su columna, se
  // prueba, en orden, hasta que entren (`PASOS`): sin el 🎁 (está en tu menú y en el ☰, y debajo de 1280 ya no iba), además
  // el menú apenas más junto, sin el título (queda el logo, como de 900 a 1199) y, último, el ☰. Con el chip de Dlx le
  // faltaban 37–74 px de 1200 a 1440; juntar solo lo dejaba apretado («INICIO RANKING» pegados, medido a 1280)
  const cabRef = useRef(null);
  useEffect(() => {
    const h = cabRef.current;
    if (!h || typeof ResizeObserver === 'undefined') return undefined;
    const pisa = () => {
      const nav = h.querySelector('nav.menu');
      if (!nav || !nav.getClientRects().length || getComputedStyle(nav).display === 'none') return false;
      const items = [...nav.children].filter((e) => e.getClientRects().length);
      if (!items.length) return false;
      const n = nav.getBoundingClientRect();
      const izq = Math.min(...items.map((e) => e.getBoundingClientRect().left));
      const der = Math.max(...items.map((e) => e.getBoundingClientRect().right));
      return izq < n.left - 1 || der > n.right + 1;
    };
    let cuadro = 0;
    const medir = () => {
      cancelAnimationFrame(cuadro);
      cuadro = requestAnimationFrame(() => {
        const todas = ['sin-regalo', 'junto', 'sin-titulo', 'sin-menu'];
        for (const paso of PASOS_CAB) {
          h.classList.remove(...todas);
          h.classList.add(...paso);
          if (!pisa()) break;
        }
      });
    };
    const ro = new ResizeObserver(medir);
    ro.observe(h);
    for (const s of ['nav.menu', '.cab-der']) { const e = h.querySelector(s); if (e) ro.observe(e); }
    // un número nuevo en Publicaciones, tu nivel o el Premium que llegan después: cambian el ancho sin cambiar la ventana
    // 🫨 pero NO lo que se abre y cierra encima (26/11/2026): las listas del menú, tu menú y la campana flotan, no cambian el
    // ancho de nada, y cada vez que bajaba una el `medir()` hacía hasta cuatro layouts forzados (6–8 ms medidos) justo en el
    // primer cuadro de su animación
    const PANELES = '.grp-lista,.yo-menu,.nt-campana';
    const enPanel = (nd) => {
      const el = nd && (nd.nodeType === 1 ? nd : nd.parentElement);
      return !!(el && (el.matches(PANELES) || el.closest(PANELES)));
    };
    const mo = new MutationObserver((rs) => {
      // un cambio adentro de un panel, o un panel entero que aparece o se va
      const soloPaneles = rs.every((r) => enPanel(r.target) ||
        (r.type === 'childList' && [...r.addedNodes, ...r.removedNodes].every((x) => x.nodeType === 1 && x.matches(PANELES))));
      if (!soloPaneles) medir();
    });
    mo.observe(h, { childList: true, subtree: true, characterData: true });
    medir();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(medir);
    return () => { ro.disconnect(); mo.disconnect(); cancelAnimationFrame(cuadro); };
  }, []);
  return (
    // 🅰 UNA FILA (13/11/2026, la A de la maqueta; Dlx: «la A, pero asegúrate de que se vea bien en todas las pantallas»):
    // marca, menú y lo tuyo en una sola línea en la compu (de 131 a ~62 px), y en el celular una línea con botones
    // livianos. El título es LIGA GLOBAL · T1; el buscador, una lupa que abre el mismo buscador. Ver `.cab.una` en vivo.css
    <header className="cab negra una" ref={cabRef}>
      <Marca liga={liga} />
      <MenuArriba pagina={pagina} nuevas={pubNuevas(liga, pagina)} />
      <div className="cab-der">
        <Buscar liga={liga} />
        {/* ❓ en el teléfono, el «¿Cómo funciona?» de la página (17/11/2026): el flotante tapaba títulos y pestañas */}
        <PreguntaCab pagina={pagina} />
        <button className={'btn-ico lupa-b' + (busca ? ' on' : '')} type="button" aria-label={busca ? 'Cerrar el buscador' : 'Buscar (Ctrl K)'} aria-expanded={busca}
          title="Buscar · Ctrl K" onClick={() => setBusca((v) => !v)}><Ico n="buscar" t={20} /></button>
        {/* 🛠️ MODS VUELVE ACÁ, SÓLO EN LA COMPU (21/11/2026, Dlx: «un botón sobresaliente en el menú también en la PC que tendrá
            mods tools… dependiendo de la página»): sólo para quien tiene Mods, y con lo de esta página (mods_herramientas.jsx).
            Se fue el 18/11 porque el menú no entraba: ahora es el ícono solo hasta 1440 px (medido en vivo.css) */}
        <BotonModsCab dc={dc} k={yo ? yo.k : (dc && dc.clave) || ''} />
        {/* 🎁 INVITA Y GANA (17/11/2026, Dlx: «una nueva opción con el ícono de regalo… al costado de notificaciones»). Desde
            1280 px: más angosta no entra sin pisar el menú (medido); ahí está en tu menú y en el ☰ */}
        <a className={'btn-ico rf-b' + (pagina === 'invitar' ? ' on' : '')} href="#/invitar" aria-label="Invita y gana" title="Invita y gana"><Ico n="regalo" t={20} /></a>
        <Campanita liga={liga} />
        {/* ⚙️ SIN EL ENGRANAJE (Dlx, 12/11/2026: «quitar eso del ícono de ajustes porque se puede entrar desde tu cuenta»):
            los ajustes están en Tu cuenta, que abre tu cara arriba y «Tu cuenta» abajo en el celular, y en el ☰ */}
        {cara ? (
          <span className="yo-envol">
            <button type="button" className="yo-chip" data-tuto="cuenta" aria-haspopup="menu" aria-expanded={yoM} onClick={() => setYoM((v) => !v)}
              aria-label={'Lo tuyo: inventario, perfil y cuenta' + (prem ? ' · Pase de rapero premium' : '')}>
              {cara}<span>{nombre}</span>
              {nv ? <span className="yo-nv" title={'Nivel ' + nv.n + ' · ' + num(nv.sig - nv.xp) + ' XP para el ' + (nv.n + 1)} aria-hidden="true">
                <b><Ico n="xp" t={12} />Nivel {nv.n}</b><i><u style={{ width: nvPct + '%' }} /></i></span> : null}
              {/* la misma en todas las páginas: lo que cambia de ancho a un costado corre el menú (17/11/2026) */}
              {/* ⚠️ el rombo solo, sin la palabra: con «PREMIUM» el chip crecía 73 px y desde ~1300 px la cabecera tiene ancho fijo
                  (el contenido de 1200 + los costados): el menú quedaba a 7 px de la marca a 1550 y a 0 a 1920 */}
              {prem ? <span className="yo-prem" title="Pase de rapero premium" aria-hidden="true"><SelloPremium t={17} /></span> : null}</button>
            {verYo ? <YoMenu k={yo ? yo.k : (dc && dc.clave) || ''} dc={dc} nombre={nombre} cara={cara} sale={saleYo} onCerrar={() => setYoM(false)} /> : null}
          </span>
        ) : (
          <button type="button" className="btn verde chico entrar" data-tuto="cuenta" onClick={accion.entrar}>Entrar</button>
        )}
        {/* 📰 con la barra E (19/11/2026) Publicaciones vive en el ☰: su «N nuevas» se ve como un punto magenta en el ☰ */}
        <button className="btn-ico hamb" type="button" aria-label={'Menú' + (pubNuevas(liga, pagina) ? ': hay publicaciones nuevas' : '')} onClick={onMenu}>
          <Ico n="menu" t={22} />{pubNuevas(liga, pagina) ? <i className="hamb-pto" aria-hidden="true" /> : null}</button>
      </div>
      {/* 🔎 EL BUSCADOR, UNA BARRA DEBAJO DE LA CABECERA (Dlx, 13/11/2026: «que no aparezca un pop up sino que aparezca una
          barra abajo de eso y te deje buscar cualquier cosa»): la lupa (o Ctrl K) la abre con el teclado listo; se cierra con
          la ✕, con Escape o al elegir algo */}
      {busca ? <BarraBuscar liga={liga} onCerrar={() => setBusca(false)} /> : null}
    </header>
  );
}

// ── 🔔 la campana: el panel de notificaciones ───────────────────────────────────────────────────────
// Dlx, 02/10/2026: «que en esa campanita, aparte de activar tus notificaciones, sea como un panel de notificaciones
// recientes, quizás algo como Instagram», y a «¿también los eventos del día?», «A». Arriba lo de hoy en la Liga (para
// todos); después lo tuyo, «Nuevas» y «Antes» (la bandeja de app.js: `BANDEJA`, `pedirBandeja()`); abajo, la campana
// del teléfono. Para todos desde la 2.02 (Dlx, 03/10/2026: «3. a»); `#/avisos` sigue abriendo la campana de Eventos
// 🛟 `pedirBandeja` SÓLO CON `BANDEJA` ARMADA (23/11/2026, el registro de errores: «Cannot set properties of undefined
// (setting 'sinCuenta')», `social.js:166`, cuatro veces). Si social.js se corta antes de su línea 157 (no bajó o no corrió
// comun.js), su función existe —se declara al leer el archivo— y su `var BANDEJA` no: llamarla tiraba la CABECERA entera,
// porque el primer pedido sale de un efecto. La 7.26 ya pone «No pude cargar» cuando comun.js no baja; esto es que la
// campana no se lleve el resto de arriba con ella
const bandejaLista = () => !!(window.pedirBandeja && window.BANDEJA);
function useBandeja() {
  const leer = () => Object.assign({ items: [], nuevas: 0, listo: false }, window.BANDEJA || {});
  const [b, setB] = useState(leer);
  useEffect(() => {
    const f = () => setB(leer());
    const pedir = () => { if (bandejaLista() && document.visibilityState === 'visible') window.pedirBandeja(false); };
    window.addEventListener('lg:bandeja', f);
    window.addEventListener('lg:cuenta', pedir);
    pedir();
    // lo nuevo, cada diez minutos con la pestaña a la vista, y en cuanto se vuelve a ella (`pedirBandeja()` no pide dos
    // veces en un minuto). ⚡ Eran tres (10/11/2026): un POST sin caché —el Worker y dos pedidos al objeto— cada tres
    // minutos por cada pestaña con cuenta, lo mire alguien o no. Abrir la campana pide igual en el momento
    const t = setInterval(pedir, 600000);
    document.addEventListener('visibilitychange', pedir);
    return () => {
      window.removeEventListener('lg:bandeja', f); window.removeEventListener('lg:cuenta', pedir); clearInterval(t);
      document.removeEventListener('visibilitychange', pedir);
    };
  }, []);
  return b;
}
const ICONO_AVISO = { seguidor: '⭐', aplauso: '👏', seguido: '★', personal: '🔔' };
// la dirección de un aviso (`https://underlegends.pages.dev/freestyle-rap/r/x`, `/cuenta/siguiendo`) como ruta `#/…`
const rutaDe = (u) => {
  const p = String(u || '').replace(/^https:\/\/underlegends\.pages\.dev/, '').replace(/^\/freestyle-rap(?=\/|$)/, '').replace(/^#/, '');
  return '#' + (p || '/');
};

function Campanita({ liga }) {
  const B = useBandeja();
  const [abierta, setAbierta] = useState(false);
  const caja = useRef(null);
  useEffect(() => {
    if (!abierta) return undefined;
    // afuera del panel lo cierra (adentro del shadow root el evento llega con su camino entero)
    const fuera = (e) => { if (caja.current && !e.composedPath().includes(caja.current)) setAbierta(false); };
    const esc = (e) => { if (e.key === 'Escape') setAbierta(false); };
    document.addEventListener('pointerdown', fuera);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', fuera); document.removeEventListener('keydown', esc); };
  }, [abierta]);
  const [ver, despide] = usePresencia(abierta, 140);
  const abrir = () => {
    const v = !abierta;
    setAbierta(v);
    // al abrirlo, lo nuevo queda visto (el panel todavía muestra cuáles eran)
    if (v && bandejaLista()) window.pedirBandeja(true);
  };
  return (
    <div className="nt" ref={caja}>
      <button type="button" className={'btn-ico nt-b' + (abierta ? ' on' : '')} data-tuto="campana" aria-expanded={abierta}
        aria-label={'Notificaciones' + (B.nuevas ? ', ' + B.nuevas + (B.nuevas === 1 ? ' nueva' : ' nuevas') : '')} onClick={abrir}>
        <Ico n="campana" t={20} />{B.nuevas ? <span className="nt-n">{B.nuevas > 9 ? '9+' : B.nuevas}</span> : null}
      </button>
      {ver ? <PanelAvisos liga={liga} B={B} sale={despide} onCerrar={() => setAbierta(false)} /> : null}
    </div>
  );
}

// 🔔 EL PANEL, REHECHO (Dlx, 13/11/2026, a la maqueta https://claude.ai/artifact/APL7sTvmkpADw1GyMqupHJ: «A pero que
// aparezca todo, y que si alguien te reta que aparezca ahí pues también»; y después, «que sea igual al de la maqueta así
// exactamente»: las piezas y las medidas son las de la opción A —`.nt-*` en vivo.css copia su CSS—). Arriba lo de hoy en
// la Liga como tira; después «Para hacer» —lo que pide algo de ti y se contesta ahí: quién ganó tu batalla libre, la
// batalla que espera ganador en tu panel—; y lo demás por día (Hoy, Ayer, Esta semana, Antes), con filtros por tipo.
// 🗂️ CUATRO FILTROS Y NO SEIS (Dlx, 13/11/2026: «creo que sólo debería haber 4 categorías… renombra alguna para meter a las
// que quedan fuera»): la gente por un lado, y tu ranking, el Pase, los eventos y las correcciones juntos en «Liga»
const CAT_AVISO = { seguidor: 'gente', aplauso: 'gente', comentario: 'gente', seguido: 'gente', organiza: 'gente' };
const FILTROS_AVISO = [['todo', 'Todo'], ['hacer', 'Para hacer'], ['gente', 'Gente'], ['liga', 'Liga']];
const catDe = (x) => CAT_AVISO[x.tipo] || 'liga';
const DIA_MS_AV = 86400000;
// «+150 Puntos de Tienda» del cuerpo pasa a una pastilla: el número se ve de un vistazo
const PDT_RE = /\s*\+\s?([\d.]+)\s+Puntos de Tienda\.?/;
// lo que pide una respuesta del dueño o su equipo: vence a las 48 h (`finales.py`), después lo cierra la Liga
const esFinal = (x) => /^se:fin:/.test(String(x.clave || ''));
const sinEmoji = (t) => String(t || '').replace(/^\p{Extended_Pictographic}️?\s*/u, '');
// el color de la esquina de la cara, por lo que dice el emoji (en la maqueta: rojo si bajaste, magenta lo de la gente)
const TINTE_AVISO = { '📉': '#E5484D', '📈': '#29B298', '⭐': '#E41373', '★': '#E41373', '👏': '#E41373', '💬': '#E41373', '⚔️': '#F2B705', '🏁': '#F2B705' };

function PanelAvisos({ liga, B, sale, onCerrar }) {
  const e = useCampana();
  const C = window.Campana;
  const [fil, setFil] = useState('todo');
  const [ocup, setOcup] = useState(0);
  const [msg, setMsg] = useState('');
  // «Marcar leídas»: abrir ya las da por vistas (`pedirBandeja(true)`); esto apaga el resaltado de las que eran nuevas
  const [leidas, setLeidas] = useState(false);
  const dc = !B.sinCuenta && !!window.DC;
  const LBd = useLibres(dc);
  // lo de las batallas libres se vuelve a preguntar al abrir: pudo cambiar desde que se bajó
  useEffect(() => { if (dc) pedirLibres(); }, [dc]);
  const ahora = liga.ahora;
  const hoy = liga.diaClave(ahora);
  const ayer = liga.diaClave(new Date(ahora - DIA_MS_AV));
  // 📅 lo de hoy en la Liga, para todos: lo que se está jugando y lo que viene hoy
  const vivos = liga.vivo();
  const hoyEv = vivos.concat(liga.luego().filter((x) => liga.diaClave(x.cuando) === hoy && !vivos.includes(x))).slice(0, 4);
  const ir = (ruta) => { onCerrar(); location.hash = ruta; };
  // 🔗 lo que lleva fuera del hub (18/11/2026: el «📣 X organiza Y · toca para ver el anuncio» trae el link del mensaje de
  // Discord, y `rutaDe()` lo volvía un hash que no abría nada: el toque sólo cerraba el panel) se abre en otra pestaña
  const abrir = (u) => {
    u = String(u || '');
    if (/^https?:\/\//.test(u) && !/^https:\/\/underlegends\.pages\.dev(\/|$)/.test(u)) { onCerrar(); window.open(u, '_blank', 'noopener'); } else ir(rutaDe(u));
  };

  // ⚔️ PARA HACER: tus batallas libres pendientes (libres.js, la misma lista que el Inicio) y lo que espera ganador
  const yoK = LBd && LBd.yo;
  const libres = ((LBd && LBd.libres) || []).filter((x) => x.estado === 'pend' && !(utc(x.t) <= ahora && x.mio));
  const pendientes = new Set(libres.map((x) => 'libre:' + x.id));
  const items = (B.items || []).filter((x) => !pendientes.has(x.clave));
  const finales = items.filter((x) => esFinal(x) && ahora - x.t < 2 * DIA_MS_AV);
  const resto = items.filter((x) => !esFinal(x));
  const nHacer = libres.length + finales.length;
  // «Todo» cuenta también los eventos de hoy, que dibuja (18/11/2026: quedaba por debajo de «Liga»)
  const cuenta = { todo: resto.length + nHacer + hoyEv.length, hacer: nHacer, liga: hoyEv.length };
  for (const x of resto) cuenta[catDe(x)] = (cuenta[catDe(x)] || 0) + 1;
  const ver = (c) => fil === 'todo' || fil === c;
  const decir = async (id, gane) => {
    setOcup(id); setMsg('');
    const j = await libreAccion('libre-resultado', { id, gane });
    setOcup(0);
    setMsg(j && j.ok ? (j.estado === 'hecha' ? 'Listo: los dos dijeron lo mismo.' : j.estado === 'sin_acuerdo' ? 'Cada uno dijo otro ganador: queda sin acuerdo.' : 'Listo: falta que tu rival lo diga.')
      : (j && ERR_LIBRE[j.error]) || 'No se pudo guardar: prueba de nuevo.');
  };
  // 🧑 también quien no está en las 200 de la tabla (18/11/2026): un reto de alguien de fuera decía su clave y salía sin cara
  const nombre = (k) => liga.nombreDe(k);
  const nueva = (x) => !x.visto && !leidas;

  // la cara con su esquinita, o el ícono solo en el círculo cuando no hay cara
  const cara = (k, ico) => {
    const f = k ? liga.quienK(k) : null;
    if (!f) return <span className="nt-cara nt-ico" aria-hidden="true">{ico}</span>;
    return (
      <span className="nt-cara">
        <Cara liga={liga} k={f.k} nombre={f.n} cls="nt-c" />
        {ico ? <i className="nt-badge" style={TINTE_AVISO[ico] ? { background: TINTE_AVISO[ico] } : null} aria-hidden="true">{ico}</i> : null}
      </span>
    );
  };
  const fila = (x) => {
    const emoji = /^(\p{Extended_Pictographic}️?)\s*/u.exec(String(x.titulo || ''));
    const tit = emoji ? x.titulo.slice(emoji[0].length) : x.titulo;
    const ico = emoji ? emoji[1] : ICONO_AVISO[x.tipo] || '🔔';
    const pdt = PDT_RE.exec(String(x.cuerpo || ''));
    const cuerpo = pdt ? x.cuerpo.replace(PDT_RE, '').trim() : x.cuerpo;
    return (
      <li key={x.clave}>
        <button type="button" className={'nt-f' + (nueva(x) ? ' nueva' : '')} onClick={() => abrir(x.url)}>
          {cara(x.cara, ico)}
          <span className="nt-t"><b>{tit}{pdt ? <span className="nt-pdt">+{pdt[1]} PdT</span> : null}</b>{cuerpo ? <small>{cuerpo}</small> : null}</span>
          <span className="nt-hora">{liga.cuando(new Date(x.t))}</span>
        </button>
      </li>
    );
  };
  // lo demás, por día
  const grupos = [['Hoy', []], ['Ayer', []], ['Esta semana', []], ['Antes', []]];
  for (const x of resto) {
    if (!ver(catDe(x))) continue;
    const d = liga.diaClave(new Date(x.t));
    grupos[d === hoy ? 0 : d === ayer ? 1 : ahora - x.t < 7 * DIA_MS_AV ? 2 : 3][1].push(x);
  }
  // la campana del teléfono, al pie: lo que falta para que también llegue ahí
  let pie = null;
  if (e && C) {
    if (e.activa && e.yo && e.yo.id) pie = <><span><b className="nt-ok-p">●</b> También te llega al teléfono</span><a href="#/avisos" onClick={onCerrar}>Ajustes</a></>;
    else if (!e.soporta || e.negado) pie = <><span>No te llega al teléfono</span><a href="#/avisos" onClick={onCerrar}>Cómo hacerlo</a></>;
    else if (!e.activa) pie = <><span>Que también te llegue al teléfono</span><button type="button" className="nt-btn v" onClick={() => C.activar()}>Activar avisos</button></>;
    else pie = <><span>Para que te lleguen también los tuyos</span><button type="button" className="nt-btn" onClick={() => C.vincular()}>Vincular Discord</button></>;
  }
  const filtros = FILTROS_AVISO.filter(([k]) => k === 'todo' || cuenta[k]);
  const hayNuevas = !leidas && (B.items || []).some((x) => !x.visto);
  return (
    <div className={'nt-p nt-campana' + (sale ? ' sale' : '')} role="dialog" aria-label="Notificaciones">
      <div className="nt-arr">
        <div className="nt-h">
          <h2>Notificaciones</h2>
          {hayNuevas ? <button type="button" className="nt-lnk" onClick={() => setLeidas(true)}>Marcar leídas</button> : null}
          <a className="nt-ib" href="#/avisos" aria-label="Ajustes de avisos" onClick={onCerrar}>⚙</a>
          <button type="button" className="nt-ib" aria-label="Cerrar" onClick={onCerrar}><Ico n="cerrar" t={16} /></button>
        </div>
        {filtros.length > 2 ? (
          <div className="nt-chips" role="group" aria-label="Filtrar">{filtros.map(([k, t]) => (
            <button key={k} type="button" className={'nt-chip' + (fil === k ? ' on' : '')} aria-pressed={fil === k} onClick={() => setFil(k)}>
              {t}<em>{cuenta[k] || 0}</em></button>
          ))}</div>
        ) : null}
      </div>
      <div className="nt-cuerpo">
      {hoyEv.length && ver('liga') ? hoyEv.map((x, i) => {
        const v = vivos.includes(x);
        return (
          <button key={'ev' + i} type="button" className={'nt-vivo' + (v ? '' : ' luego')} onClick={() => ir('#/eventos')}>
            <span className="nt-pt" aria-hidden="true" />
            <b>{limpio(x.nombre)}<small>{siglaDe(x.sv)}{v ? ' · se está disputando' : ''}</small></b>
            {/* 🔑 sin hora que se pueda leer (`sin_hora`, 18/11/2026): su «cuando» es el de publicación */}
            <em>{v ? 'EN VIVO' : x.sin_hora ? ('anunciado ' + liga.cuando(x.cuando)).toUpperCase() : liga.dia(x.cuando).replace(/^hoy /, '').toUpperCase()}</em>
          </button>
        );
      }) : null}
      {nHacer && ver('hacer') ? (
        <>
          <p className="nt-s hacer">Para hacer <span>{nHacer}</span></p>
          <ul>
            {libres.map((x) => {
              const otro = x.a === yoK ? x.b : x.a;
              const ya = utc(x.t) <= ahora;
              return (
                <li key={'lb' + x.id} className="nt-f nueva">
                  {cara(otro, '⚔️')}
                  <span className="nt-t">
                    <b>{ya ? '¿Quién ganó tu batalla libre con ' + nombre(otro) + '?' : nombre(otro) + (x.a === yoK ? ': tu batalla libre' : ' te retó a una batalla libre')}</b>
                    <small>{ya ? (x.suyo ? nombre(otro) + ' ya lo dijo: falta que lo digas tú' : 'Si los dos dicen lo mismo, queda en su cara a cara')
                      : 'Es ' + liga.dia(x.t).replace(/^hoy /, 'hoy a las ') + '. Cuando la disputen, dicen quién ganó'}</small>
                    {ya ? (
                      <span className="nt-vs">
                        <button type="button" className="nt-btn" disabled={!!ocup} onClick={() => decir(x.id, true)}>Yo</button>
                        <span>VS</span>
                        <button type="button" className="nt-btn" disabled={!!ocup} onClick={() => decir(x.id, false)}>{nombre(otro)}</button>
                      </span>
                    ) : <span className="nt-acc"><button type="button" className="nt-btn" onClick={() => ir('#/')}>Ver</button></span>}
                  </span>
                  <span className="nt-hora">{ya ? 'ya' : liga.cuando(x.t)}</span>
                </li>
              );
            })}
            {finales.map((x) => (
              <li key={x.clave} className={'nt-f' + (nueva(x) ? ' nueva' : '')}>
                {cara('', '🏁')}
                <span className="nt-t"><b>{sinEmoji(x.titulo)}</b><small>{String(x.cuerpo || '').replace(/\s*Márcalo en tu panel\.?$/, '')}</small>
                  <span className="nt-acc"><button type="button" className="nt-btn v" onClick={() => abrir(x.url)}>Marcarlo en tu panel</button></span></span>
                <span className="nt-hora">{liga.cuando(new Date(x.t))}</span>
              </li>
            ))}
          </ul>
          {msg ? <p className="nt-msg" role="status">{msg}</p> : null}
        </>
      ) : null}
      {B.sinCuenta ? (
        <div className="nt-vacio">
          <p>Entra con Discord y acá te llega lo tuyo: quién te sigue, quién te felicita, quién te reta, tus rangos y tus cartas, y cuando gana alguien que sigues.</p>
          <button type="button" className="nt-btn v" onClick={() => { onCerrar(); accion.entrar(); }}>Entrar con Discord</button>
        </div>
      ) : !B.listo ? <p className="nt-vacio">Cargando…</p> : resto.length || nHacer ? (
        grupos.filter(([, xs]) => xs.length).map(([t, xs]) => <div key={t}><p className="nt-s">{t}</p><ul>{xs.map(fila)}</ul></div>)
      ) : <p className="nt-vacio">Todavía no te llegó nada. Cuando alguien te siga, te felicite, te rete o subas de rango, aparece acá.</p>}
      </div>
      {pie ? <div className="nt-pie">{pie}</div> : null}
    </div>
  );
}

// ── las historias: lo que se abre al tocar cada círculo de arriba ─────────────────────────────────────
// un título de video de 70 letras ocupaba seis renglones del escenario: pasado de 42, un cuerpo menos
const largo = (t) => 'hero-ev largo' + (String(t || '').length > 42 ? ' muy-largo' : '');
// «RAP EXHIBITION 2 8» (el «/» se pierde en el dato) partía el 8 solo en el tercer renglón: los números van juntos
// ✍️ una FRASE con mayúscula sólo al principio (revisión 21/11): `capital()` es para nombres —inicial en cada palabra y
// las de una o dos letras en mayúsculas—, y sobre «lo votó la gente: 1 de 3 votos» daba «LO Votó LA Gente: 1 DE 3 Votos».
// Si viene todo en mayúsculas o todo en minúsculas se baja entera; si viene mezclada se respeta como la escribieron
const frase = (t) => {
  const s = String(t || '').trim();
  const letras = s.replace(/[^\p{L}]/gu, '');
  const b = letras && (letras === letras.toUpperCase() || letras === letras.toLowerCase()) ? s.toLowerCase() : s;
  return b.charAt(0).toUpperCase() + b.slice(1);
};
const juntos = (t) =>String(t || '').replace(/(\d) (\d)/g, '$1' + String.fromCharCode(160) + '$2');
// 🔴 EL TÍTULO DEL ESCENARIO NO PARTE PALABRAS (Dlx, 02/10/2026, con una captura: «GENERACION / ES UN DESTINO»).
// `.mo-txt h1` tiene `overflow-wrap:anywhere`, así que una palabra más ancha que la columna se partía donde caía. Ahora
// el tamaño lo manda la palabra más larga: `--pal` son sus letras, y `.ev-pal` (vivo.css) achica la letra hasta que
// entra. Partir queda sólo para una palabra imposible, por debajo de los 20 px
const texto = (x) => (typeof x === 'string' || typeof x === 'number' ? String(x)
  : Array.isArray(x) ? x.map(texto).join('') : (x && x.props ? texto(x.props.children) : ''));
function Tit({ c, children }) {
  const pal = Math.max(1, ...texto(children).split(/\s+/).map((w) => [...w].length));
  return <h1 className={c}><span className="ev-pal" style={{ '--pal': pal }}>{children}</span></h1>;
}
// `id`: lo que se marca como visto, historia por historia (ver `Visor`); `t`: la hora de lo que cuenta, para el orden
// 🎬 LAS HISTORIAS COMO PÓSTER (Dlx, 14/11/2026, a la maqueta https://claude.ai/artifact/HYTVodxBymHZ3kgyMhQ9R8: «Todas tal
// cual»). `ex` trae lo nuevo de cada una: `esc`, la escena de fondo (el servidor; dos para el clásico); `tono`, el color de
// su etiqueta; `lento`, que es de las fuertes y se queda 12 s, como en el escenario; y `pub`, su publicación del muro, para
// reaccionar y responder desde el visor (`Visor` de abajo.jsx)
// 🔊 y `sonido` (22/11/2026): el id del video de una promo; si tiene su recorte en R2, la historia suena con su canción
export function Slide(tag, cuerpo, cuando, cta, ir, id, t, ex) { return Object.assign({ tag, cuerpo, cuando, cta, ir, id, t: t || '' }, ex || {}); }
/**
 * 🎬 EL VIDEO DE UNA PROMO, ADENTRO DE SU HISTORIA (22/11/2026, Dlx: «las 2 juntas»). Una promo que todavía no tiene su
 * recorte —`herramientas/sonidos_promos.py` lo baja desde una PC cada 6 horas— se puede mirar y escuchar igual: ▶ abre el
 * reproductor ahí mismo, y la historia espera mientras está abierto (`onFoco`). Con recorte, la miniatura sola: suena su
 * canción. ⚠️ El reproductor se carga RECIÉN CON EL TOQUE: es la regla de video.jsx («nada de YouTube antes de tocar
 * play», por la privacidad), así que no arranca solo al abrir la historia. En la historia de al lado, que se dibuja
 * escondida (`activa` en falso), nunca
 */
function PromoVideo({ vid, tit }) {
  const ctx = useContext(HistoriaCtx);
  const [ver, setVer] = useState(false);
  // la lista de R2 puede llegar después: el cuerpo de la historia es el mismo objeto y no se vuelve a dibujar solo
  const [, setX] = useState(0);
  useEffect(() => { cargarExtras(); return alExtras(() => setX((n) => n + 1)); }, []);
  const onFoco = ctx.onFoco;
  useEffect(() => {
    if (!ver || !onFoco) return undefined;
    onFoco(true);
    return () => onFoco(false);
  }, [ver, onFoco]);
  if (!ctx.activa || hayPista(vid)) return <Miniatura vid={vid} cls="st-promo" />;
  const parar = (e) => e.stopPropagation();
  if (ver) {
    return (
      <div className="st-pv" onPointerDown={parar} onPointerUp={parar} onClick={parar}>
        <iframe title={tit || 'Video de YouTube'} src={'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(vid) + '?autoplay=1&rel=0&playsinline=1'}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
      </div>
    );
  }
  return (
    <div className="st-pv">
      <Miniatura vid={vid} cls="st-promo" />
      <button type="button" className="st-pv-play" aria-label={'Mirar y escuchar aquí: ' + (tit || 'el video')} title="Mirar y escuchar aquí"
        onPointerDown={parar} onPointerUp={parar} onClick={(e) => { e.stopPropagation(); setVer(true); }}>
        <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor" /></svg>
      </button>
    </div>
  );
}
// los logros que se felicitan (los de `LOGROS` de publicaciones.jsx que tienen historia)
const FELICITABLE = { campeon: 1, rango: 1, caza: 1 };
// 🎧 QUÉ HISTORIAS LLEVAN BEAT (21/11/2026, Dlx: «que algunas historias tengan como instrumentales, beats, sonidos»): los
// títulos y lo que se festeja, boom bap; lo que es pelea —desafíos, cara a cara, polémica, cazas—, drill; el chat que
// explota, el raid y el rango, trap. Las demás (cartas, anuncios, flyers, promos con su video) van sin. Ver beats.js
// 🔥 Y desde el 21/11/2026 (Dlx: «pon beats también en las historias de clásico y racha»): EL CLÁSICO, drill (es pelea), y
// EN RACHA, trap. Ésas no salen de `slidesDe()`: llevan su `beat` donde se arman, en `historiasLiga()`. Y el cartel de
// SE BUSCA · MOST WANTED, drill como la caza (Dlx, el mismo día: «pon beats también en las historias de Se busca»)
const BEAT_DE = { campeon: 'boombap', caza: 'drill', rango: 'trap' };
const BEAT_CHAT = { reto: 'drill', cara: 'drill', polemica: 'drill', raid: 'trap', pico: 'trap', tema: 'trap',
  elogio: 'boombap', favorito: 'boombap', retiro: 'boombap', regreso: 'boombap' };
export const beatDe = (it) => (it.tipo === 'svchat' ? BEAT_CHAT[it.que] || '' : BEAT_DE[it.tipo] || '');
// 🃏 la carta de Temporada de alguien, si la tiene; si no, su cara. La carta es lo que más llama en una historia
function CartaO({ liga, k, nombre, cls = '' }) {
  const f = k ? liga.T[k] : null;
  if (f && (f.c || []).includes('temporada')) return <Carta liga={liga} k={k} cual="temporada" cls={'hx-carta ' + cls} abre={false} />;
  return <Cara liga={liga} k={k || ''} nombre={nombre || (f && f.n) || ''} cls={'cara hx-cara ' + cls} grande />;
}
const svDeK = (liga, k) => ((k && liga.T[k]) || {}).sv || '';

function slidesDe(liga, items) {
  const grupos = [];
  items.forEach((it) => {
    const g = grupos[grupos.length - 1];
    if (g && it.tipo === 'tarjeta' && g[0].tipo === 'tarjeta' && g[0].t === it.t) g.push(it);
    else grupos.push([it]);
  });
  const out = [];
  grupos.forEach((g) => {
    const it = g[0];
    // cada historia lleva la hora de lo que cuenta: el visor abre en la primera que no viste (ver `Visor`)
    const n0 = out.length;
    const ks = ksDe(it);
    // 🪪 con el nombre oficial de cada uno (17/11/2026): el muro trae el que escribió el organizador
    const q = (it.quien || []).map((x, i) => liga.aka(x, ks[i]));
    const c = liga.cuando(it.t);
    if (it.tipo === 'tarjeta' && g.length > 1) {
      const quienes = [];
      g.forEach((o) => { const x = liga.aka((o.quien || [])[0], ksDe(o)[0]); if (x && !quienes.includes(x)) quienes.push(x); });
      const txt = quienes.length > 1 ? quienes.slice(0, -1).join(', ') + ' y ' + quienes[quienes.length - 1] : quienes[0];
      // 🃏 una sola persona con varias cartas a la vez (lo normal al verificarse), en singular (18/11/2026: decía «Valen ya
      // tienen sus cartas» y «Ver sus perfiles»)
      const uno = quienes.length === 1;
      out.push(Slide('CARTAS NUEVAS', <><h3 className="st-h">{uno ? txt + ' ya tiene ' + g.length + ' cartas nuevas' : txt + ' ya tienen sus cartas'}</h3><div className="st-minis">{g.slice(0, 4).map((o, i) => <Carta key={i} liga={liga} k={(o.ks || [])[0]} cual={o.carta} cls="st-mini-c hx-carta" abre={false} />)}</div></>,
        c, uno ? 'Ver su perfil' : 'Ver sus perfiles', { perfil: ks[0] }, undefined, undefined, { esc: svDeK(liga, ks[0]) || it.sv, tono: 'verde' }));
    } else if (it.tipo === 'tarjeta') {
      const nombre = { pais: 'de País', temporada: 'de Temporada', servidor: 'de Servidor', competitivo: 'Competitiva' }[it.carta];
      out.push(Slide('CARTA NUEVA', <><h3 className="st-h">{q[0]} ya tiene su carta {nombre}</h3><Carta liga={liga} k={ks[0]} cual={it.carta} cls="st-carta hx-carta" abre={false} /></>,
        c, 'Ver su carta', { carta: ks[0], cual: it.carta }, undefined, undefined, { esc: svDeK(liga, ks[0]) || it.sv, tono: 'verde' }));
    } else if (it.tipo === 'rango') {
      const f = ks.length ? liga.T[ks[0]] : null;
      const vis = f && (f.c || []).includes('competitivo') ? <Carta liga={liga} k={ks[0]} cual="competitivo" cls="st-carta hx-carta" abre={false} />
        : <span className="st-rg" style={{ background: liga.colorRg(it.rg) }}>{it.rg}</span>;
      // 🅢 la letra alta se queda 12 s, como en el escenario
      out.push(Slide('RANGO', <><h3 className="st-h">{it.primero ? q[0] + ' consigue su primera letra: ' + it.rg : q[0] + ' pasa a rango ' + it.rg}</h3>{vis}</>,
        c, 'Ver su perfil', { perfil: ks[0] }, undefined, undefined, { esc: (f && f.sv) || it.sv, tono: 'oro', lento: ['S', 'SS', 'SSS'].includes(it.rg) }));
    } else if (it.tipo === 'campeon') {
      const ll = (liga.d.llaves || {})[String(it.ll)] || {};
      const k = ks[0] || '';
      const f = liga.T[k];
      // 🏆 EL RESUMEN DEL EVENTO: EL PODIO CON LAS TRES CARTAS (Dlx, 18/10/2026, a las ideas de historias: «todas»). El 1º
      // al medio y más alto; sin carta, la cara. Sin llave cargada queda la carta del campeón sola, como antes
      // 🔴 POR PUESTO, NO POR RENGLÓN (pasada del 19/10/2026): la tabla tiene un renglón por persona, y en un evento de
      // equipos los tres campeones salían 1º, 2º y 3º y el subcampeón no salía. Uno por puesto, con todos sus nombres
      const lugares = [['Campeón', 1], ['Subcampeón', 2], ['Tercero', 3]].map(([p, m]) => {
        const rs = (ll.tabla || []).filter((r) => r[1] === p);
        return rs.length ? { z: rs[0], m, n: rs.map((r) => liga.aka(r[0], r[3])).join(' · ') } : null;
      });
      const top = lugares.filter(Boolean);
      const kDe = (z) => z[3] || (liga.quien(z[0]) || {}).k || '';
      const pieza = (x) => {
        if (!x) return null;
        const kz = kDe(x.z);
        const cz = kz ? liga.cartaDe(kz, { sv: it.sv }) : null;
        return (
          <li key={x.m} className={'p' + x.m}>
            {cz ? <Carta liga={liga} k={kz} cual={cz} cls="st-p3-c" abre={false} />
              : <Cara liga={liga} k={kz} nombre={x.z[0]} cls="st-p3-cara" />}
            <b>{x.m}º</b><span>{x.n}</span>
          </li>
        );
      };
      // 📰 UN CAMPEÓN SOLO: EL MISMO TITULAR QUE EL ESCENARIO (Dlx, 14/11/2026, a la maqueta: «Todas tal cual»). Su carta con
      // la corona, «×N» si esa noche ganó más de una, y debajo sus llaves o el resto del podio. En equipos, el podio de antes
      if (ks.length === 1 && ll.n) {
        const yo0 = limpio(q[0]).toLowerCase();
        const dia = liga.diaClave(liga.fechaLlave(ll));
        const misma = liga.llavesPorFecha().filter((x) => liga.diaClave(liga.fechaLlave(x)) === dia
          && liga.campeon(x).length === 1 && limpio(liga.campeon(x)[0]).toLowerCase() === yo0);
        const n = misma.length;
        const T = f ? titularCampeon(liga, ll, n ? misma : [ll], f, q[0]) : { tit: limpio(it.ev) };
        const filas = n > 1 ? misma.map((x) => [limpio(x.nombre), 'CAMPEÓN'])
          : lugares.slice(1).filter(Boolean).map((x) => [x.n, x.m === 2 ? 'SUBCAMPEÓN' : 'TERCERO']);
        out.push(Slide(T.sello ? String(T.sello).toUpperCase() : 'CAMPEÓN · ' + siglaDe(it.sv), <><h3 className="st-h">{T.tit || limpio(it.ev)}</h3>
          <div className="hx-camp"><CoronaCampeon /><CartaO liga={liga} k={k} nombre={q[0]} />{n > 1 ? <span className="hx-xn">×{n}</span> : null}</div>
          {filas.length ? <ul className="hx-evs">{filas.map(([a, b], i) => <li key={i}><span>{a}</span><b>{b}</b></li>)}</ul> : null}
          <small className="st-s">{limpio(it.ev)} · {it.part || 0} raperos</small></>, c, 'Ver la llave', { llave: it.ll }, undefined, undefined,
        { esc: it.sv, tono: 'oro', lento: (T.peso || 0) >= 80 }));
      } else {
        const vis = top.length >= 2 ? <ol className="st-podio3" aria-label="El podio">{[pieza(lugares[1]), pieza(lugares[0]), pieza(lugares[2])]}</ol>
          : f && (f.c || []).includes('temporada') ? <Carta liga={liga} k={k} cual="temporada" cls="st-carta hx-carta" abre={false} /> : <Cara liga={liga} k={k} nombre={q[0]} cls="st-cara" grande />;
        out.push(Slide('CAMPEÓN · ' + siglaDe(it.sv), <><h3 className="st-h">{limpio(it.ev)}</h3>{vis}
          <small className="st-s">{top.length >= 2 ? 'Campeón: ' + q.join(' y ') + ' · ' : ''}{it.part || 0} raperos</small></>, c, 'Ver la llave', { llave: it.ll },
        undefined, undefined, { esc: it.sv, tono: 'oro' }));
      }
    } else if (it.tipo === 'caza') {
      // 🎯 la presa en su cartel de buscado, el sello que cae, el cazador en la esquina y lo que cobró, contando
      const a = liga.quien(it.a);
      out.push(Slide('SE BUSCA · CAZADO', <><h3 className="st-h">¡{q[0]} cazó a {liga.aka(it.a)}!</h3>
        <div className="hx-caza"><div className="hx-cartel"><span>SE BUSCA</span><Cara liga={liga} k={a ? a.k : ''} nombre={it.a} cls="hx-cartel-f" grande /><b>{liga.aka(it.a)}</b></div>
          <span className="hx-sello">CAZADO</span>
          <span className="hx-cazador"><Cara liga={liga} k={ks[0] || ''} nombre={q[0]} cls="cara" /><small>cazador</small></span></div>
        <span className="hx-cobra">+<Numero v={Number(it.pts) || 0} f={num} /><small>PTS</small></span>
        {it.cat ? <small className="st-s">{it.cat}</small> : null}</>, c, 'Ver Se busca', { ancla: 'sebusca' }, undefined, undefined, { esc: it.sv, lento: true }));
    } else if (it.tipo === 'anuncio') {
      const e = liga.proximos().find((x) => limpio(x.nombre) === limpio(it.ev));
      let cu = '';
      if (e) {
        // 🕘 la hora sola (18/11/2026): `dia()` de un evento que empezó antes de tu medianoche da «martes 17 · 11:00 p. m.», y
        // salía «en vivo desde las martes 17 · …». Y sin hora que se pueda leer (`sin_hora`), «anunciado …»: su «cuando» es
        // el de publicación, no el de inicio
        cu = liga.vivo().includes(e) ? (e.sin_hora ? 'en vivo' : 'en vivo desde las ' + hora(e.cuando))
          : e.sin_hora ? 'anunciado ' + liga.cuando(e.cuando) : liga.dia(e.cuando);
        if (e.modalidad) cu += ' · ' + e.modalidad;
      }
      out.push(Slide('ANUNCIÓ · ' + siglaDe(it.sv), <><img className="st-logo" alt="" src={liga.logo(it.sv)} /><h3 className="st-h">{limpio(it.ev)}</h3>
        {liga.esDorado(it.ev, it.sv) ? <span className="st-dor">EVENTO DORADO ×3</span> : null}<small className="st-s">{cu || c}</small></>,
        c, 'Quiero aviso', { ruta: '#/avisos' }, undefined, undefined, { esc: it.sv, tono: 'verde' }));
    } else if (it.tipo === 'svchat') {
      // 💬 EL DÍA FUERTE DEL CHAT GENERAL (17/11/2026, bot/chats.py): cuántos mensajes, cuántas veces un día normal, la
      // forma del día (una barra por hora, la del pico encendida) y de quién se habló. Sólo números: lo que alguien
      // escribió no viaja. ⚠️ En una polémica, ni caras ni evento
      const ct = liga.chatTexto(it);
      if (ct) {
        // 🧑 también los de fuera de las 200 de la tabla (18/11/2026): quedaban sin cara y sin nombre
        const fs = it.que === 'raid' ? [] : (ct.ks.length ? ct.ks : it.hablan || []).filter((k) => liga.quienK(k)).slice(0, 3);
        // 🗨️ tanda 4: la frase que la armó, con quien la escribió
        const cita = ct.cita ? <blockquote className="st-cita"><p>«{ct.cita.txt}»</p>{ct.cita.n ? <cite>{ct.cita.n}</cite> : null}</blockquote> : null;
        const hs = Array.isArray(it.hs) && it.hs.length === 24 ? it.hs : null;
        const mx = hs ? Math.max(1, ...hs) : 1;
        // 🗞️ tanda 3: una historia con nombre es un titular con sus caras; las de números siguen como estaban
        if (ct.ks.length) {
          out.push(Slide(liga.chatEtq(it) + ' · ' + siglaDe(it.sv), <><h3 className="st-h">{ct.tit}</h3>{cita}
            <ul className="st-gente">{fs.map((k) => <li key={k}><Cara liga={liga} k={k} nombre={liga.nombreDe(k)} cls="st-mini" /><span>{liga.nombreDe(k)}</span></li>)}</ul>
            <small className="st-s">{ct.sub}{ct.ev ? ' · la noche de ' + ct.ev : ''}</small></>,
          c, 'Ver ' + siglaDe(it.sv), { ruta: '#/sv/' + encodeURIComponent(siglaDe(it.sv)) }, undefined, undefined,
          { esc: it.sv, tono: ['reto', 'cara', 'polemica'].includes(it.que) ? 'vivo' : 'verde' }));
        } else
        out.push(Slide(liga.chatEtq(it) + ' · ' + siglaDe(it.sv), <><h3 className="st-h">{ct.tit}</h3>{cita}
          <div className="hx-chat-n"><span className="hx-total"><Numero v={Number(it.msgs) || 0} f={num} /><small>MENSAJES EN UN DÍA</small></span>
            {it.x >= 2 ? <span className="hx-mv sube">{mult(it.x)} UN DÍA NORMAL</span> : null}</div>
          {hs ? <div className="hx-horas" aria-hidden="true">{hs.map((n, i) => <i key={i} className={i === it.h ? 'on' : ''} style={{ height: Math.max(4, Math.round((n / mx) * 100)) + '%' }} />)}</div> : null}
          {fs.length ? <ul className="st-gente">{fs.map((k) => <li key={k}><Cara liga={liga} k={k} nombre={liga.nombreDe(k)} cls="st-mini" /><span>{liga.nombreDe(k)}</span></li>)}</ul> : null}
          {/* 🕘 el pico en tu zona y tu formato (18/11/2026): `horaET(it.h)` escribía la hora del este sin decirlo. `t` es h:30
              ET en UTC (bot/chats.py), así que media hora antes es el comienzo de la hora del pico */}
          <small className="st-s">{it.que === 'raid' ? ct.sub : <>{num(it.gente)} personas · el pico, a las {it.t ? hora(new Date(utc(it.t).getTime() - 30 * 60000)) : horaET(it.h)}{ct.ev ? ' · la noche de ' + ct.ev : ''}</>}</small></>,
        c, 'Ver ' + siglaDe(it.sv), { ruta: '#/sv/' + encodeURIComponent(siglaDe(it.sv)) }, undefined, undefined,
        { esc: it.sv, tono: it.que === 'polemica' || it.que === 'raid' ? 'vivo' : 'verde' }));
      }
    } else if (it.tipo === 'flyer') {
      // 🖼️ el flyer de una liga de ese servidor (Dlx, 14/10/2026: «Flyers en Publicaciones e Historias»): el afiche
      // entero, y a su liga
      out.push(Slide('LIGA · ' + siglaDe(it.sv), <><img className="st-flyer" alt="" src={it.img} /><h3 className="st-h">{limpio(it.ln)}</h3>
        {it.tit ? <small className="st-s">{limpio(it.tit)}</small> : null}</>,
      c, 'Ver la liga', { ruta: '#/ligas/' + encodeURIComponent(it.liga || '') }, undefined, undefined, { esc: it.sv }));
    }
    // la identidad de la historia es la de su publicación (`id` del muro, ver bot/muro.py); las cartas juntas, la de todas
    // 🔴 CORTO (pasada del 19/10/2026): las cartas nuevas juntas armaban un id con TODOS los suyos —69 cartas del 29/09, ~900
    // letras—, que no entraba en lo visto de la cuenta y llenaba lo del navegador. La primera y cuántas son
    const id0 = (o) => o.id || o.tipo + (o.t || '') + (o.quien || []).join(',');
    const id = 'm:' + (g.length > 1 ? id0(g[0]) + '+' + g.length : id0(g[0]));
    const bt = beatDe(it);
    for (let i = n0; i < out.length; i++) {
      out[i].t = String(it.t || '');
      out[i].id = id;
      if (bt && !out[i].beat) out[i].beat = bt;
      // 👏 los logros se felicitan desde la historia (Dlx, 18/10/2026: «reaccionar desde la historia y que le llegue a la
      // persona, como Felicitar»): los mismos que en Publicaciones (`LOGROS`), por el id de su publicación del muro
      if (g.length === 1 && it.id && FELICITABLE[it.tipo]) out[i].fel = { id: it.id, ks };
      // 💬 y se responde: el comentario va a su publicación, como en Publicaciones
      if (g.length === 1 && it.id) out[i].pub = it;
    }
  });
  return out;
}

// 🔁 DE LA MÁS VIEJA A LA MÁS NUEVA, COMO INSTAGRAM (Dlx, 04/10/2026: «el orden… está invertido, fijate cómo lo hace
// Instagram»). El 02/10 había pedido «lo más reciente PRIMERO» porque el visor le volvía a pasar lo ya visto: eso lo
// resuelve abrir en la primera que no viste (ver `Visor`), no dar vuelta el orden. Lo que no tiene hora, al final
const masViejo = (a, b) => (!a.t - !b.t) || String(a.t || '').localeCompare(String(b.t || ''));

/** La fila de círculos como Instagram: lo en vivo primero, después lo que tiene algo sin ver y al final lo ya visto
 * (gris), cada parte en su orden de siempre. `vistos` es una foto de cuando el visor estaba cerrado (ver App.jsx): así
 * los círculos no se corren mientras mirás. */
// 🎞️ LA TIRA, OPCIÓN A (Dlx, 13/11/2026, de la maqueta https://claude.ai/artifact/YH2C21cWzGMPVaFL1sxUev: «La A»). Dos
// estados y no tres: aro magenta = tienes algo sin ver; aro gris fino y logo apagado = nada (ya lo viste, o el servidor,
// tu país, tu crew o alguien que sigues no tiene nada nuevo). Antes el aro verde estaba en casi todos y se leía como
// adorno, y SNK, CYH y FVS sin novedades quedaban en un tercer estado, ni verdes ni grises, en el medio de la tira
export const apagadoH = (g, vistos) => g.slides.every((s) => vistos[s.id])
  || (['sv', 'pais', 'crew', 'gente'].includes(g.tipo) && !g.nuevo && !g.espera);
// y lo tuyo adelante: tu país y tu crew justo después de La Liga, Promos y Tu semana. Iban después de los trece
// servidores, o sea detrás de la flecha a 1333 px, y son lo único de la tira que es tuyo
const TRAMO_H = { vivo: 0, liga: 1, yo: 1, promos: 1, pais: 2, crew: 2, sv: 3, gente: 4 };
export const tramoH = (g) => (g.tipo in TRAMO_H ? TRAMO_H[g.tipo] : 3);
// los nombres que no entran en el círculo: «Estados Un…» se cortaba (el de la crew sale de su sigla, si tiene)
const PAIS_CORTO = { us: 'EE. UU.', do: 'R. Dominicana', gb: 'R. Unido', ae: 'EAU' };
// logos con mucho borde vacío alrededor: el de la Academia es un escudo chico sobre negro y se veía la mitad que los demás
const ZOOM_LOGO = { ACAD: 1.2 };
export function ordenHistorias(grupos, vistos) {
  const vivo = grupos.filter((g) => g.tipo === 'vivo');
  const resto = grupos.filter((g) => g.tipo !== 'vivo');
  const conAlgo = resto.filter((g) => !apagadoH(g, vistos)).sort((a, b) => tramoH(a) - tramoH(b));
  return vivo.concat(conAlgo, resto.filter((g) => apagadoH(g, vistos)));
}

// las caras de una lista de filas de la tabla, con lo que dice debajo de cada una
const Gente = ({ liga, fs, txt }) => (
  <ul className="st-gente">{fs.map((f) => <li key={f.k}><Cara liga={liga} k={f.k} nombre={f.n} cls="st-mini" /><span>{txt(f)}</span></li>)}</ul>
);

/** Las historias de «Tu semana»: lo que jugaste desde el lunes y tu próximo evento. Ver `gruposHistorias`. */
function historiasTuyas(liga, mm) {
  const yo = liga.yo;
  if (!yo) return [];
  const desde = utc(mm.ini || '');
  // `[llave, puesto, pts, instante]`
  const mios = liga.semanaDe(yo.k).map(([ll, p, n]) => [ll, p, n, liga.fechaLlave(ll)])
    .filter((x) => !isNaN(desde) && utc(x[3]) >= desde);
  // 📅 EL LOBBY TRAE SÓLO LAS ~12 LLAVES MÁS NUEVAS (18/11/2026, `LLAVES_WEB` de bot/subir_web.py): de jueves en adelante las
  // del lunes ya no están, y a quien jugó sólo ese día le decía «Esta semana todavía no jugaste». Si tu perfil ya se bajó
  // (`window.PERF`, otra página lo pidió: el Inicio no lo baja) se suman de ahí; si no, `cubre` dice si el lobby llega
  // hasta el lunes, y sin eso no se afirma la semana: tu último evento (`ult`) dice si jugaste
  const P = typeof window !== 'undefined' ? window.PERF : null;
  const pp = P && P.p && P.e && P.p[yo.k];
  if (pp && !isNaN(desde)) {
    const ya = new Set(mios.map((x) => String(x[0].n)));
    (pp.ev || []).forEach(([n, p, pt]) => {
      const e = P.e[n] || P.e[String(n)];
      if (!e || !e[2] || ya.has(String(n)) || utc(e[2]) < desde) return;
      ya.add(String(n));
      mios.push([(liga.d.llaves || {})[String(n)] || { n, nombre: e[0], sv: e[1] }, p, pt, e[2]]);
    });
  }
  mios.sort((a, b) => utc(a[3]) - utc(b[3]));
  const cubre = !!pp || isNaN(desde) || liga.llaves().some((ll) => utc(liga.fechaLlave(ll)) <= desde);
  const jugo = mios.length > 0 || (!cubre && !!(yo.ult && yo.ult[0] && yo.ult[0] >= diaET(desde)));
  const pts = mios.reduce((t, x) => t + (Number(x[2]) || 0), 0);
  const mv = yo.mv || 0;
  const mueve = mv > 0 ? '▲ subiste ' + mv + (mv === 1 ? ' puesto' : ' puestos') : mv < 0 ? '▼ bajaste ' + (-mv) + (mv === -1 ? ' puesto' : ' puestos') : '';
  const out = [];
  const ultimo = mios.length ? mios[mios.length - 1][3] : String(mm.ini || '');
  // «PTS EN TUS ÚLTIMOS» sólo con eventos a la vista (18/11/2026): sin ninguno decía «0 PTS EN TUS ÚLTIMOS» debajo de
  // «Esta semana todavía no jugaste»
  out.push(Slide('TU SEMANA', <><h3 className="st-h">{mios.length ? (cubre ? 'Competiste en ' + mios.length + (mios.length === 1 ? ' evento' : ' eventos') : 'Tus últimos eventos')
    : jugo ? 'Esta semana ya competiste' : 'Esta semana todavía no competiste'}</h3>
    <div className="hx-tusem"><CartaO liga={liga} k={yo.k} nombre={yo.n} />
      <div className="hx-tusem-d">{!liga.pre && (mios.length || !jugo) ? <span className="hx-total">{mios.length ? <>+<Numero v={pts} f={num} /></> : '0'}<small>{cubre || !mios.length ? 'PTS ESTA SEMANA' : 'PTS EN TUS ÚLTIMOS'}</small></span> : null}
        {mueve ? <span className={'hx-mv ' + (mv > 0 ? 'sube' : 'baja')}>{mueve}{yo.pos ? ' · #' + yo.pos : ''}</span> : yo.pos ? <span className="hx-mv">#{yo.pos} en el Ranking</span> : null}</div></div>
    {mios.length ? <ul className="hx-evs">{mios.slice(-4).map(([ll, p, n], i) => <li key={i}><span>{limpio(ll.nombre)}</span><b>{limpio(String(p || '')).toUpperCase()} · {num(Number(n) || 0)}</b></li>)}</ul>
      : jugo ? null : <small className="st-s">{liga.pre ? liga.preCorto : 'Compite en uno y sumas para tu Temporada'}</small>}</>,
  'esta semana', 'Ver tu perfil', { perfil: yo.k }, 'yo:sem:' + (mm.ini || '') + ':' + mios.length, ultimo, { esc: yo.sv, tono: 'oro' }));
  // tu próximo evento: el primero de un servidor donde jugaste; si no, el primero que viene
  const svs = new Set(liga.semanaDe(yo.k).map(([ll]) => ll.sv));
  const prox = liga.luego();
  const e = prox.find((x) => svs.has(x.sv)) || prox[0];
  if (e) {
    const m = liga.multSv(e.sv);
    // 🔑 sin hora que se pueda leer (`sin_hora`, 18/11/2026): no hay cuenta atrás, y su «cuando» es el de publicación
    out.push(Slide('TU PRÓXIMO EVENTO', <><h3 className="st-h">{limpio(e.nombre)}</h3><img className="st-logo grande" alt="" src={liga.logo(e.sv)} />
      {e.sin_hora ? null : <span className="hx-cuenta"><small>EMPIEZA EN</small><b>{liga.falta(liga.cuandoDe(e))}</b></span>}
      <small className="st-s">{e.sin_hora ? 'anunciado ' + liga.cuando(e.cuando) : liga.dia(liga.cuandoDe(e))} · {siglaDe(e.sv)}{m ? ' · ' + mult(m) + ' esta semana' : ''}</small></>,
    'lo que viene', 'Quiero aviso', { ruta: '#/avisos' }, 'yo:prox:' + e.sv + ':' + limpio(e.nombre) + ':' + liga.cuandoDe(e), ultimo, { esc: e.sv, tono: 'verde' }));
  }
  return out;
}

/** Las historias del círculo «La Liga», en este orden. Ver `gruposHistorias`. */
function historiasLiga(liga, mm) {
  const out = [];
  const T = liga.d.tabla || [];
  const hoy = liga.diaClave(liga.ahora);
  const semana = String(mm.ini || '');
  // 📅 lo que se juega hoy y todavía no empezó
  const hoyEv = liga.luego().filter((e) => liga.diaClave(e.cuando) === hoy);
  // 🏟️ y la fecha de hoy de cada liga de los servidores (Dlx, 14/10/2026: «Ligas en el Inicio», como un evento más)
  const hoyLg = liga.fechasHoy();
  if (hoyEv.length || hoyLg.length) {
    const n = hoyEv.length + hoyLg.length;
    const cuantos = n === 1 ? (hoyEv.length ? 'Un evento hoy' : 'Una liga hoy')
      : n + (!hoyLg.length ? ' eventos hoy' : !hoyEv.length ? ' ligas hoy' : ' fechas hoy');
    out.push(Slide('HOY SE COMPITE', <><h3 className="st-h">{cuantos}</h3>
      <ul className="st-l">{hoyEv.slice(0, 5).map((e, i) => <li key={i}><b>{e.sin_hora ? 'anunciado ' + liga.cuando(e.cuando) : liga.dia(e.cuando).replace(/^hoy /, '')} · {siglaDe(e.sv)}</b>{limpio(e.nombre)}</li>)}
        {hoyLg.slice(0, Math.max(0, 6 - Math.min(hoyEv.length, 5))).map((x) => <li key={x.L.id}><b>{x.t ? liga.dia(x.t).replace(/^hoy /, '') + ' · ' : ''}{siglaDe(x.L.sv)} · LIGA</b>
          {x.L.n}{x.j ? ', jornada ' + x.j : ''}</li>)}</ul></>,
    'hoy', hoyEv.length ? 'Ver Eventos' : 'Ver las ligas', { ruta: hoyEv.length ? '#/eventos' : '#/ligas' },
    'hoy:' + hoy + ':' + hoyEv.length + ':' + hoyLg.length, '', { esc: hoyEv.length ? hoyEv[0].sv : hoyLg[0].L.sv, tono: 'verde' }));
  }
  // 🎯 los buscados del Most Wanted que siguen sueltos
  const mw = liga.d.mw || {};
  const sueltos = (mw.b || []).filter((b) => b.e === 'suelto');
  if (sueltos.length) {
    // 🪧 el cartel de buscados: la foto de cada uno en su papel y el precio en sticker; de fondo, el servidor de la mayoría
    const cuenta = {};
    sueltos.forEach((b) => { cuenta[b.sv] = (cuenta[b.sv] || 0) + 1; });
    const svMas = Object.keys(cuenta).sort((a, b) => cuenta[b] - cuenta[a])[0] || 'DRA';
    out.push(Slide('SE BUSCA · MOST WANTED', <><h3 className="st-h">{sueltos.length === 1 ? 'Un buscado suelto' : sueltos.length + ' buscados sueltos'}</h3>
      <ul className="hx-buscados">{sueltos.slice(0, 6).map((b) => <li key={b.k || b.n}><Cara liga={liga} k={b.k || ''} nombre={b.n} cls="hx-busc-f" /><b>{limpio(b.n)}</b><span className="hx-precio">{num(b.v)}</span></li>)}</ul>
      <small className="st-s">{sueltos.length > 6 ? 'Y ' + (sueltos.length - 6) + ' más. ' : ''}Gánale a uno en un evento y cobras su precio.</small></>,
    'hasta ' + liga.vence(mw.fin), 'Ver Se busca', { ancla: 'sebusca' }, 'mw:' + mw.id + ':' + sueltos.length, '', { esc: svMas, tono: 'oro', beat: 'drill' }));
  }
  // ▲ los que más subieron en el Ranking desde el lunes
  const suben = T.filter((f) => (f.mv || 0) > 0).sort((a, b) => b.mv - a.mv).slice(0, 3);
  if (suben.length) {
    // 🏆 un podio con sus cartas: el que más subió, al medio y más alto; las flechas cuentan los puestos
    out.push(Slide('ESTA SEMANA · SUBIERON', <><h3 className="st-h">{limpio(suben[0].n)} subió {suben[0].mv} {suben[0].mv === 1 ? 'puesto' : 'puestos'}</h3>
      <ol className="hx-podio">{[suben[1], suben[0], suben[2]].map((f, i) => (f ? <li key={f.k} className={f === suben[0] ? 'p1' : ''}><CartaO liga={liga} k={f.k} nombre={f.n} />
        <span className="hx-sube">▲<Numero v={f.mv} /></span><b>{limpio(f.n)}</b><span className="hx-esc">#{f.pos}</span></li> : <li key={'v' + i} aria-hidden="true" />))}</ol>
      <small className="st-s">desde el lunes, en el Ranking de la Temporada</small></>,
    // 🔑 POR SEMANA, NO POR DÍA (18/10/2026, Dlx: «al reiniciar el día… me sale como si todo fuese nuevo»): es lo de
    // «desde el lunes», y con el día en el id volvía a salir sin ver cada mañana aunque dijera lo mismo
    'esta semana', 'Ver el Ranking', { ruta: '#/ranking' }, 'subio:' + semana + ':' + suben[0].k, '', { esc: suben[0].sv || 'DRA', tono: 'verde' }));
  }
  // 🆕 los que jugaron su primer evento esta semana
  const nuevos = T.filter((f) => f.nu);
  if (nuevos.length) {
    out.push(Slide('ESTA SEMANA · DEBUTARON', <><h3 className="st-h">{nuevos.length === 1 ? 'Un debut' : nuevos.length + ' debutaron'}</h3>
      <Gente liga={liga} fs={nuevos.slice(0, 8)} txt={(f) => limpio(f.n)} />
      <small className="st-s">compitieron en su primer evento en la Liga{nuevos.length > 8 ? ' · y ' + (nuevos.length - 8) + ' más' : ''}</small></>,
    'esta semana', 'Ver el Ranking', { ruta: '#/ranking' }, 'debut:' + semana + ':' + nuevos.length, '', { esc: nuevos[0].sv || 'DRA', tono: 'verde' }));
  }
  // 🔥 la racha más larga de las que siguen vivas
  const r = (liga.d.rachas || []).filter((x) => x.r >= 2)[0];
  if (r) {
    out.push(Slide('EN RACHA', <><h3 className="st-h">{limpio(r.n)} lleva {r.r} seguidos</h3><CartaO liga={liga} k={r.k} nombre={r.n} />
      <small className="st-s">eventos seguidos llegando arriba de la llave</small></>,
    'ahora', 'Ver las rachas', { ruta: '#/ranking/rachas' }, 'racha:' + r.k + ':' + r.r, '', { esc: svDeK(liga, r.k), beat: 'trap' }));
  }
  // ⚔️ el cruce que más se repitió en la temporada
  let cl = null;
  Object.entries(liga.d.rivales || {}).forEach(([par, c]) => {
    const [a, b] = par.split('|');
    const n = (c[a] || 0) + (c[b] || 0);
    if (n >= 2 && (!cl || n > cl.n || (n === cl.n && Math.abs(c[a] - c[b]) < Math.abs(cl.ga - cl.gb)))) cl = { a, b, ga: c[a] || 0, gb: c[b] || 0, n };
  });
  const fa = cl ? liga.T[cl.a] : null;
  const fb = cl ? liga.T[cl.b] : null;
  if (fa && fb) {
    // ⚔️ las dos cartas, el historial contando y quién es el favorito para el próximo (por el OVR, como el escenario); de
    // fondo, la escena de cada uno partida al medio
    const pa = probGana(fa, fb);
    out.push(Slide('EL CLÁSICO', <><h3 className="st-h">Se cruzaron {cl.n} veces</h3>
      <div className="hx-vs"><span className="hx-vs-l"><CartaO liga={liga} k={fa.k} nombre={fa.n} /><b>{limpio(fa.n)}</b></span><span className="hx-vs-x">VS</span>
        <span className="hx-vs-l"><CartaO liga={liga} k={fb.k} nombre={fb.n} /><b>{limpio(fb.n)}</b></span></div>
      <span className="hx-marcador"><Numero v={cl.ga} /><i>–</i><Numero v={cl.gb} /></span>
      {pa != null ? <span className="hx-fav" title="Por el OVR de la Temporada de cada uno"><span style={{ width: Math.max(18, Math.min(82, pa)) + '%' }}>{limpio(fa.n)} {pa}%</span><span>{100 - pa}%</span></span> : null}
      <small className="st-s">en la temporada{pa != null ? ' · el favorito para el próximo, por el OVR' : ''}</small></>,
    'esta temporada', 'Ver a ' + limpio(fa.n), { perfil: fa.k }, 'clasico:' + cl.a + '|' + cl.b + ':' + cl.n, '', { esc: [fa.sv, fb.sv], beat: 'drill' }));
  }
  // 🥇 los premios de la semana que cerró (del muro)
  const pr = (liga.muro || []).find((it) => it.tipo === 'premios' && liga.ahora - utc(it.t) < 7 * 86400000);
  if (pr) {
    const kp = pr.ks && !Array.isArray(pr.ks) && typeof pr.ks === 'object' ? pr.ks : {};
    const fila = (rol, et) => (pr[rol] ? <li key={rol}><b>{et}</b>{rol === 'servidor' ? siglaDe(String(pr[rol][0])) : liga.aka(String(pr[rol][0]), kp[rol])}{rol !== 'servidor' && pr[rol][1] ? ' · ' + num(pr[rol][1]) : ''}</li> : null);
    out.push(Slide('PREMIOS DE LA SEMANA', <><h3 className="st-h">Los premios de la semana</h3>
      <ul className="st-l">{fila('figura', 'FIGURA')}{fila('revelacion', 'REVELACIÓN')}{fila('cazador', 'CAZADOR')}{fila('servidor', 'SERVIDOR')}</ul></>,
    liga.cuando(pr.t), 'Ver Publicaciones', { ruta: '#/publicaciones' }, 'm:' + (pr.id || 'premios' + pr.t), '', { esc: pr.servidor ? String(pr.servidor[0]) : 'DRA', tono: 'oro' }));
  }
  return out;
}

function claveCrew(n) {
  return limpio(n).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

// 🛡️ sin logo, el escudo de su nombre; con el escudo armado, ése (escudo.jsx). Nunca las iniciales (29/10/2026)
export function CrewCirculo({ c, cls = 'h-c' }) {
  const e = escudoDe(c.logo, limpio(c.crew || c.nombre || ''));
  if (e) return <span className={cls + ' con-esc'}><Escudo e={e} /></span>;
  return <span className={cls}><img alt="" src={srcLogo(c.logo)} /></span>;
}

const firma = (items, resto = '') => items.reduce((m, it) => (String(it.t) > m ? String(it.t) : m), '') || resto;

export function gruposHistorias(liga) {
  // 🖼️ y los flyers de las ligas (14/10/2026): van al círculo de su servidor (`svDe()`: el flyer trae su `sv`)
  // 💬 y el día fuerte del chat general de cada servidor (17/11/2026, `svchat`): a su círculo
  const muro = liga.muroLimpio().filter((it) => ['campeon', 'anuncio', 'caza', 'tarjeta', 'rango', 'flyer', 'svchat'].includes(it.tipo));
  const grupos = [];
  // ⏳ mientras el muro no llega, «no tiene nada nuevo» no se sabe todavía: nadie se apaga por eso (`apagadoH`)
  const espera = !liga.muroListo;
  liga.vivo().forEach((e) => {
    const m = liga.multSv(e.sv);
    const dd = aDiscord(liga, e, true);
    // 🎮 un toque a la llave, cuando ya está (13/10/2026, el research de los lobbies: «en vivo primero, y un toque te
    // lleva a la llave», como el aro de Instagram o de Twitch); si todavía no, a Discord como antes
    const L = llaveEnVivo(e, typeof window !== 'undefined' ? window.VIVO_L : null);
    // 🔴 EN VIVO DE VERDAD (Dlx, 18/10/2026, a las ideas de historias: «todas»): con la llave ya cargada, la ronda que
    // se juega, quién acaba de pasar y quién sigue (`momentosLlave()`, lo mismo que la llave corta)
    let mo = null;
    try { mo = L ? momentosLlave(L) : null; } catch (err) { mo = null; }
    const sinB = (x) => String(x || '').replace(/[\u{1F1E6}-\u{1F1FF}]/gu, '').trim();
    // ⚔️ EN VIVO, CARA A CARA (Dlx, 14/11/2026, a la maqueta: «Todas tal cual»): las dos cartas de la batalla de ahora y,
    // si es la final y el voto está abierto, «¿Quién gana?» (el mismo voto de Publicaciones); si no, el favorito por el OVR
    let enVivo = null;
    if (mo && mo.ahora && mo.ahora.lados.length === 2) {
      const na = primero(sinB(mo.ahora.lados[0])), nb = primero(sinB(mo.ahora.lados[1]));
      const fa = liga.quien(na), fb = liga.quien(nb);
      const pa = probGana(fa, fb);
      // 🪪 con su nombre oficial (17/11/2026): la llave en vivo trae el que escribió el organizador
      const lado = (n, todo, f) => <span className="hx-vs-l"><CartaO liga={liga} k={f ? f.k : ''} nombre={n} /><b>{liga.akaVivo(todo)}</b></span>;
      const fav = pa != null ? <span className="hx-fav" title="Por el OVR de la Temporada de cada uno"><span style={{ width: Math.max(18, Math.min(82, pa)) + '%' }}>{liga.aka(na)} {pa}%</span><span>{100 - pa}%</span></span> : null;
      enVivo = (
        <div className="hx-vivo">
          <span className="hx-vs-r">{String(mo.ahora.r).toUpperCase()} · SE DISPUTA AHORA</span>
          <div className="hx-vs">{lado(na, mo.ahora.lados[0], fa)}<span className="hx-vs-x">VS</span>{lado(nb, mo.ahora.lados[1], fb)}</div>
          <VotoVivo liga={liga} sv={e.sv} a={na} b={nb} otro={fav} />
          <small className="st-s">{mo.sigue ? 'Sigue: ' + mo.sigue.lados.map((x) => liga.akaVivo(x)).join(' vs ') + ' · ' : ''}{mo.jugados} de {mo.total} batallas</small>
        </div>
      );
    } else if (mo && mo.ahora) {
      enVivo = (
        <div className="st-vivo">
          <p className="ahora"><b>AHORA · {String(mo.ahora.r).toUpperCase()}</b>{mo.ahora.lados.map((x) => liga.akaVivo(x)).join(' vs ')}</p>
          {mo.sigue ? <p><b>SIGUE</b>{mo.sigue.lados.map((x) => liga.akaVivo(x)).join(' vs ')}</p> : null}
          <small>{mo.jugados} de {mo.total} batallas</small>
        </div>
      );
    }
    grupos.push({
      id: 'vivo-' + e.sv + '-' + limpio(e.nombre).toLowerCase(), tipo: 'vivo', sv: e.sv, nombre: 'En vivo · ' + siglaDe(e.sv), logo: liga.logo(e.sv), nom: limpio(e.nombre), firma: 'vivo:' + e.nombre + e.cuando,
      slides: [Slide('EN VIVO AHORA · ' + siglaDe(e.sv), <><img className={'st-logo' + (enVivo ? '' : ' grande')} alt="" src={liga.logo(e.sv, true)} /><h3 className={'st-h' + (enVivo ? '' : ' grande')}>{limpio(e.nombre)}</h3>
        {/* 🕘 la hora sola (18/11/2026): `dia()` de algo que empezó antes de tu medianoche daba «Empezó a las martes 17 · …».
            Sin hora que se pueda leer (`sin_hora`), su «cuando» es el de publicación: «Anunciado …» */}
        {enVivo || <small className="st-s">{e.sin_hora ? 'Anunciado ' + liga.cuando(e.cuando) : 'Empezó a las ' + hora(e.cuando)}{m ? ' · ' + mult(m) + ' esta semana' : ''}.{L ? (L.enJuego ? ' ' + L.enJuego + ' en juego.' : '') : ' La llave aparece acá apenas la carguen.'}</small>}</>,
      'ahora', L ? 'Ver la llave' : dd ? dd.txt : 'Mirar en Discord', L ? { llave: 'v:' + L.id } : { link: dd ? dd.url : e.link },
      'vivo:' + e.sv + ':' + limpio(e.nombre) + ':' + e.cuando, '', { esc: e.sv, tono: 'vivo' })],
    });
  });
  const mm = liga.d.mult || {};
  // 🙋 «TU SEMANA» (Dlx, 18/10/2026, a las ideas de historias: «todas»): un círculo tuyo, primero después de lo en vivo,
  // con lo que jugaste desde el lunes, cómo te movió el Ranking y tu próximo evento. Sólo con tu cuenta y si estás en la
  // tabla; cambia cuando jugás (su id lleva cuántos eventos van)
  const yoS = historiasTuyas(liga, mm);
  if (yoS.length) {
    grupos.push({ id: 'yo', tipo: 'yo', nombre: 'Tu semana', k: liga.yo.k, cc: liga.yo.cc, nom: 'Tu semana', nuevo: true, firma: 'yo', slides: yoS });
  }
  // 🔑 «LA LIGA»: lo de toda la Liga en un círculo propio, el primero después de lo en vivo. Dlx, 02/10/2026, a «más
  // variedad en las historias»: «sí» (y a los rumores del chat general, «C»: nada). Todo sale de lo que el payload ya
  // trae; cada historia se ve una vez (por día, por semana o hasta que cambie lo que cuenta) y sin dato no hay historia
  const ligaS = historiasLiga(liga, mm);
  if (ligaS.length) {
    grupos.push({ id: 'liga', tipo: 'liga', nombre: 'La Liga', nom: 'La Liga', nuevo: true, firma: 'liga', slides: ligaS });
  }
  // 📣 «PROMOS»: lo que los raperos compartieron en el canal de promoción de su servidor (Dlx, 16/10/2026: «podríamos
  // hacer una historia, o sea un círculo para promociones») y los videos de nuestros participantes que promociona la
  // Liga (`o: 'liga'`: «nosotros promocionar los videos de nuestros participantes»). Cada una está hasta su `hasta` —una
  // semana, o más si se alargó en la Tienda—, y el círculo está SIEMPRE (*«que siempre esté ahí»*: si en la semana no
  // hubo, el ciclo deja las más nuevas, `bot/promos.py`). Hasta doce; el video se mira acá
  const PL = { yt: 'YouTube', sp: 'Spotify', sc: 'SoundCloud', ig: 'Instagram', tt: 'TikTok', dc: 'Discord', web: 'la página' };
  const proms = (liga.muro || []).filter((it) => it.tipo === 'promo' && (it.hasta ? utc(it.hasta) > liga.ahora : liga.ahora - utc(it.t) < 7 * 86400000)).slice(0, 12);
  if (proms.length) {
    const slides = proms.map((it) => {
      const qs = (it.quien || []).map((x, i) => liga.aka(x, ksDe(it)[i])).filter(Boolean);
      const q = qs[0] || '';
      // 🔎 la miniatura grande (1280×720, `Miniatura`): la historia va a pantalla completa y la de 480×360 se veía borrosa
      const vis = it.vid ? <PromoVideo vid={it.vid} tit={limpio(it.tit || '')} />
        : it.img ? <img className="st-promo" alt="" src={it.img} /> : <Cara liga={liga} k={ksDe(it)[0] || ''} nombre={q} cls="st-cara" grande />;
      // ✋ las que agrega Dlx a mano (`o: 'mano'`) se presentan como las de la Liga
      const deLiga = it.o === 'liga' || it.o === 'mano';
      // 📏 los títulos de YouTube vienen largos y sin espacios («MAKMA VS TRUST/SEMIFINAL/LIGA…»): se cortan en las barras
      // (un espacio invisible después de cada una) y, pasados los 48 caracteres, van más chicos
      const tit = it.tit ? limpio(it.tit).replace(/([/|·_])/g, '$1\u200b') : q + ' en ' + (PL[it.plat] || 'su link');
      return Slide(deLiga ? 'LA LIGA PROMOCIONA' : 'PROMO · ' + siglaDe(it.sv), <>{vis}<h3 className={'st-h' + (tit.length > 48 ? ' largo' : '')}>{tit}</h3>
        <small className="st-s">{deLiga ? <>{qs.join(' y ')}{it.de ? ' · ' + limpio(it.de) : ''}</> : <>Lo comparte {q} · {PL[it.plat] || ''}</>}</small></>,
      liga.cuando(it.t), it.vid ? 'Mirar el video' : (it.plat === 'sp' || it.plat === 'sc' ? 'Escuchar en ' : 'Ver en ') + (PL[it.plat] || 'su link'),
      it.vid ? { video: { vid: it.vid, tit: limpio(it.tit || ''), link: it.url }, promo: it.id } : { link: it.url, promo: it.id },
      'promo:' + (it.pid || it.url), String(it.t || ''), { esc: it.sv || 'DRA', sonido: it.vid || '' });
    });
    slides.sort(masViejo);
    // el círculo es un orbe que gira (`Orbe`), no la tapa de la más nueva: Dlx, «que el icono sea como ese círculo de
    // Siri, algo como una galaxia o un vórtice»
    grupos.push({ id: 'promos', tipo: 'promos', nombre: 'Promos', nom: 'Promos', nuevo: true, firma: firma(proms), slides });
  }
  // 🗓️ el anuncio «Lunes de la Liga» de esta semana, para el botón de cada servidor (18/11/2026): con `{ ancla: 'semana' }`
  // no hacía nada fuera del Inicio (la Tira sólo existe ahí, y el perfil del servidor abre estas mismas historias)
  const iniSem = utc(mm.ini || '').getTime();
  const novLunes = (liga.d.novedades || []).filter((x) => /lunes de la liga/i.test(x.tit || '') && x.link
    && !(utc(x.t).getTime() < iniSem - 12 * 3600000)).sort((a, b) => utc(b.t) - utc(a.t))[0];
  // 🎮 tu servidor primero (13/10/2026, el research de los lobbies: «las historias por cercanía»), y después por tamaño
  const miSv = liga.yo ? liga.yo.sv : '';
  // (sólo los socios de hoy: uno sin `tier` sigue en `svs` por lo que ya se compitió ahí, y no publica historias nuevas)
  Object.values(liga.svs).filter((s) => s.tier).sort((a, b) => (Number(b.sv === miSv) - Number(a.sv === miSv)) || b.n - a.n).forEach((s) => {
    const sv = s.sv;
    const slides = [];
    const m = (mm.sv || {})[sv];
    const lineas = [];
    const g = liga.doradoVigente();
    if (g && g.sv === sv) lineas.push(<li key="d"><b>DORADO ×3</b>{limpio(g.n)}, {utc(g.t) <= liga.ahora ? 'se disputa ahora' : liga.dia(g.t)}</li>);
    const par = ((mm.guerra || {}).pares || []).find((p) => p.includes(sv));
    if (par) lineas.push(<li key="g"><b>GUERRA</b>contra {siglaDe(par[0] === sv ? par[1] : par[0])}: gana el que más puntos hace por persona</li>);
    const meta = (mm.metas || {})[sv];
    if (meta) {
      const va = (mm.meta_va || {})[sv] || 0;
      lineas.push(<li key="m"><b>META</b>{va} de {meta} personas{va >= meta ? ' · cumplida' : ''}</li>);
    }
    if (m || lineas.length) {
      // la de la semana es una historia más: se ve una vez por semana, con la hora del lunes en que empezó
      slides.push(Slide('ESTA SEMANA · ' + siglaDe(sv), <><img className="st-logo" alt="" src={liga.logo(sv)} />
        {m ? <b className={'st-mult ' + (m > 1 ? 'sube' : 'baja')}>{mult(m)}</b> : null}<ul className="st-l">{lineas}</ul></>, 'lunes', 'Lunes de la Liga', novLunes ? { link: novLunes.link } : { ancla: 'semana' },
      'sem:' + sv + ':' + (mm.ini || ''), String(mm.ini || ''), { esc: sv, tono: 'verde' }));
    }
    const propios = muro.filter((it) => liga.svDe(it) === sv);
    // las seis más nuevas; en el círculo, de la más vieja a la más nueva (`masViejo`), y el visor abre en la primera que
    // no viste (Dlx, 02/10/2026: «no skipea las que ya vi»; 04/10/2026: «fijate cómo lo hace Instagram»)
    slidesDe(liga, propios).slice(0, 6).forEach((x) => slides.push(x));
    if (!propios.length) {
      slides.push(Slide(String(s.nombre || sv).toUpperCase(), <><img className="st-logo grande" alt="" src={liga.logo(sv, true)} /><h3 className="st-h">Todavía sin eventos en la {liga.temp}</h3>
        <small className="st-s">{String(s.tag || '').charAt(0) + String(s.tag || '').slice(1).toLowerCase()}</small></>, '', s.invita ? 'Entrar al servidor' : '', { link: s.invita },
      'vacio:' + sv, '', { esc: sv }));
    }
    slides.sort(masViejo);
    grupos.push({ id: 'sv-' + sv.toLowerCase(), tipo: 'sv', sv, nombre: s.nombre, logo: liga.logo(sv), nom: siglaDe(sv), espera, nuevo: propios.length > 0, firma: firma(propios, 'sem:' + (mm.ini || '')), slides });
  });
  // ── después, lo tuyo: tu país, tu crew y la gente que seguís. Dlx, 30/09/2026: «no hay necesidad de seguir a
  // todos… que ahí arriba aparezca simplemente tu país, tu crew si estás en una y las personas que tú sigues». Antes
  // iban las seis crews más grandes y cualquiera con una carta nueva, muchos sin foto.
  const yo = liga.yo;
  const pa = yo ? liga.paisDe(yo.cc) : null;
  if (pa) {
    const ks = new Set(pa.gente.map((f) => f.k));
    ks.delete(yo.k);
    const propios = muro.filter((it) => ksDe(it).some((k) => ks.has(k)));
    const nom = nombrePais(pa.cc);
    const top = pa.gente.slice(0, 6);
    const slides = [Slide('TU PAÍS', <><span className="st-bandera"><img alt="" src={'/banderas/g/' + pa.cc + '.webp'} /></span><h3 className="st-h">{nom}</h3>
      <small className="st-s">{pa.pos ? '#' + pa.pos + ' de la Liga · ' : ''}{pa.n} {pa.n === 1 ? 'rapero' : 'raperos'}{pa.pts ? ' · ' + num(pa.pts) + ' pts' : ''}</small>
      {top.length ? <ul className="st-gente">{top.map((f) => <li key={f.k}><Cara liga={liga} k={f.k} nombre={f.n} cls="st-mini" /><span>#{f.pos} {limpio(f.n)}</span></li>)}</ul> : null}</>,
    'esta temporada', 'Ver ' + nom, { ruta: '#/pais/' + pa.cc }, 'pais:' + pa.cc + ':' + (mm.ini || ''), String(mm.ini || ''), { esc: yo.sv, tono: 'verde' })];
    slidesDe(liga, propios).slice(0, 3).forEach((x) => slides.push(x));
    slides.sort(masViejo);
    grupos.push({ id: 'pais-' + pa.cc, tipo: 'pais', nombre: nom, cc: pa.cc, nom: PAIS_CORTO[pa.cc] || nom, espera, nuevo: propios.length > 0, firma: firma(propios, 'pais'), slides });
  }
  const c = yo ? liga.crewDe(yo) : null;
  if (c) {
    const ks = new Set(c.gente.map((n) => liga.quien(n)).filter(Boolean).map((f) => f.k));
    ks.delete(yo.k);
    // «el mejor», sólo si lo hay (18/11/2026): una crew recién creada llega sin fila del ciclo (`mejor: ''`) y terminaba
    // en «· el mejor: »
    const slides = [Slide('TU CREW', <><CrewCirculo c={c} cls="st-crew" /><h3 className="st-h">{limpio(c.crew).toUpperCase()}</h3>
      <small className="st-s">{c.n} {c.n !== 1 ? 'raperos' : 'rapero'} · {num(c.pts)} pts{c.mejor && liga.aka(c.mejor) ? ' · el mejor: ' + liga.aka(c.mejor) : ''}</small>
      <ul className="st-gente">{c.gente.slice(0, 8).map((n, i) => { const f = liga.quien(n); return <li key={i}><Cara liga={liga} k={f ? f.k : ''} nombre={n} cls="st-mini" /><span>{liga.aka(n)}</span></li>; })}</ul></>,
    'esta temporada', 'Ver la crew', { ruta: '#/crew/' + encodeURIComponent(c.clave || c.crew) }, 'crew:' + claveCrew(c.crew) + ':' + (mm.ini || ''),
    String(mm.ini || ''), { esc: yo.sv, tono: 'verde' })];
    const propios = muro.filter((it) => ksDe(it).some((k) => ks.has(k)));
    slidesDe(liga, propios).slice(0, 3).forEach((x) => slides.push(x));
    slides.sort(masViejo);
    grupos.push({ id: 'crew-' + claveCrew(c.crew), tipo: 'crew', nombre: limpio(c.crew), crew: c, nom: c.sigla ? limpio(c.sigla) : limpio(c.crew), espera, nuevo: propios.length > 0, firma: firma(propios, 'crew'), slides });
  }
  const ETIQUETA = { tarjeta: 'carta nueva', campeon: 'campeón', caza: 'cazó' };
  const sig = liga.sigue.map((k) => {
    const f = liga.T[k];
    const propios = muro.filter((it) => ksDe(it).includes(k));
    // las cuatro más nuevas, y en el círculo de la más vieja a la más nueva como los demás (el muro viene al revés)
    let slides = slidesDe(liga, propios).slice(0, 4).sort(masViejo);
    // alguien que seguís y no hizo nada nuevo igual tiene su círculo: su carta y cómo va (una vez por semana)
    if (!slides.length) {
      slides = [Slide('SIGUES A', <><Carta liga={liga} k={k} cual="temporada" cls="st-carta" abre={false} /><h3 className="st-h">{limpio(f.n)}</h3>
        <small className="st-s">{f.pos ? '#' + f.pos + ' · ' : ''}OVR {f.ovr || '—'} · {num(f.pts)} pts · {f.ev || 0} {f.ev === 1 ? 'evento' : 'eventos'}</small></>,
      'esta temporada', 'Ver su perfil', { perfil: k }, 'seg:' + k + ':' + (mm.ini || ''), String(mm.ini || ''))];
    }
    const u = propios[0];
    const et = u ? (u.tipo === 'rango' ? 'rango ' + (u.rg || '') : ETIQUETA[u.tipo] || '') : (f.pos ? '#' + f.pos : '');
    return { id: 'p-' + k, tipo: 'gente', nombre: limpio(f.n), k, cc: f.cc, nom: limpio(f.n), et, espera, nuevo: !!u, t: u ? String(u.t) : '', pos: f.pos || 1e9, firma: firma(propios, 'perfil'), slides };
  });
  // primero los que tienen algo nuevo, lo más reciente adelante; después por el ranking
  sig.sort((a, b) => (Number(b.nuevo) - Number(a.nuevo)) || b.t.localeCompare(a.t) || (a.pos - b.pos));
  sig.slice(0, 15).forEach((g) => grupos.push(g));
  return grupos.filter((g) => g.slides.length);
}

// 📸 LAS HISTORIAS DE UNA PERSONA, PARA SU PERFIL (Dlx, 17/11/2026: «que en perfil se pueda ver las historias que la página
// sube por los usuarios mismos»): las mismas que arma el Inicio con lo suyo —campeón, caza, carta nueva, rango y sus
// promos—, pero de TODAS sus publicaciones (`p.mu` del perfil) y no sólo de las del muro de hoy. Un grupo como el de la
// gente que sigues, para el mismo visor (`window.lgVerHistorias`, App.jsx). Sin ninguna, no hay grupo
const DE_PERSONA = { campeon: 1, caza: 1, tarjeta: 1, rango: 1, promo: 1 };
export function historiasDePersona(liga, k, items) {
  const f = liga.T[k];
  // las subidas de rango seguidas con la misma letra son una sola historia: la del día que llegó (como «Su muro»)
  const repetidas = new Set();
  let previo = null;
  [...(items || [])].reverse().forEach((it) => { if (it.tipo !== 'rango') return; if (previo === it.rg) repetidas.add(it.id); previo = it.rg; });
  const xs = (items || []).filter((it) => DE_PERSONA[it.tipo] && ksDe(it).includes(k) && !repetidas.has(it.id));
  if (!xs.length) return null;
  // las promos van por su lado (slidesDe no las arma): la miniatura del video, como el círculo de Promos
  const otras = xs.filter((it) => it.tipo !== 'promo');
  const slides = slidesDe(liga, otras).slice(0, 12);
  xs.filter((it) => it.tipo === 'promo' && it.vid).slice(0, 4).forEach((it) => {
    const tit = it.tit ? limpio(it.tit).replace(/([/|·_])/g, '$1​') : '';
    slides.push(Slide('PROMO · ' + siglaDe(it.sv), <><PromoVideo vid={it.vid} tit={limpio(it.tit || '')} /><h3 className={'st-h' + (tit.length > 48 ? ' largo' : '')}>{tit}</h3></>,
      liga.cuando(it.t), 'Mirar el video', { video: { vid: it.vid, tit: limpio(it.tit || ''), link: it.url }, promo: it.id },
      'promo:' + (it.pid || it.url), String(it.t || ''), { esc: it.sv || 'DRA', sonido: it.vid || '' }));
  });
  if (!slides.length) return null;
  slides.sort(masViejo);
  const nom = limpio((f && f.n) || (xs[0].quien || [])[0] || k);
  return { id: 'perfil-' + k, tipo: 'gente', nombre: nom, k, cc: f ? f.cc : '', nom, firma: firma(xs, 'perfil'), slides };
}

// 📸 LAS HISTORIAS DE LA GENTE DE UNA CREW, PARA SU PÁGINA (17/11/2026, la crew en bandas): las mismas de la persona
// —campeón, caza, carta nueva, rango— de cualquiera de sus miembros (`ks`), como un grupo de crew para el mismo visor.
// Sin ninguna, no hay grupo
export function historiasDeGente(liga, ks, items, id, nombre, crew) {
  const S = new Set(ks || []);
  const repetidas = new Set();
  const previo = {};
  [...(items || [])].reverse().forEach((it) => {
    if (it.tipo !== 'rango') return;
    const k = ksDe(it)[0] || '';
    if (previo[k] === it.rg) repetidas.add(it.id);
    previo[k] = it.rg;
  });
  const xs = (items || []).filter((it) => DE_PERSONA[it.tipo] && it.tipo !== 'promo' && ksDe(it).some((k) => S.has(k)) && !repetidas.has(it.id));
  if (!xs.length) return null;
  const slides = slidesDe(liga, xs).slice(0, 12);
  if (!slides.length) return null;
  slides.sort(masViejo);
  const nom = limpio(nombre || id);
  return { id: 'crewp-' + id, tipo: 'crew', nombre: nom, crew: crew || { crew: nom }, nom, firma: firma(xs, 'crew'), slides };
}

// la cara de alguien en un círculo: su foto o, si no tiene, la inicial sobre su bandera (una inicial sobre negro,
// fila tras fila, era lo que se veía «sin avatar»)
export function CaraH({ liga, k, nombre, cc, cls = 'h-c' }) {
  const [mal, setMal] = useState(null);
  // la de la tabla; si no está (corta en 200), la que viene aparte por nombre (`avNombre()`)
  const src = (k && liga.avUrl(k)) || (liga.avNombre ? liga.avNombre(nombre) : null);
  if (src && mal !== src) return <span className={cls}><img alt="" src={src} onError={() => setMal(src)} /></span>;
  const ini = (limpio(nombre).slice(0, 1) || '?').toUpperCase();
  return (
    <span className={cls + ' ini' + (cc ? ' con-bandera' : '')} style={cc ? { backgroundImage: 'url(/banderas/g/' + cc + '.webp)' } : undefined}>
      <b>{ini}</b>
    </span>
  );
}

// 🔵 EL ORBE DE LAS PROMOS (Dlx, 16/10/2026: «que el icono del círculo sea como ese círculo de Siri, o sea algo como una
// galaxia o un ícono de vórtice», y a la pregunta, «gira despacio»). Tres capas que giran a distinto ritmo sobre un fondo
// casi negro, un remolino y un centro de luz. ⚠️ Es el ÚNICO lugar de la página con degradé, a propósito: el remake los
// prohíbe en todo lo demás. Quieto para quien apagó las animaciones (`prefers-reduced-motion`, en vivo.css)
export function Orbe() {
  return <span className="orbe" aria-hidden="true"><i /><i /><i /><i /></span>;
}

// 🎠 LA TIRA DE LOS CÍRCULOS (12/11/2026, Dlx: «arreglar esos de los círculos de arriba y hacer que se pueda jalar y mover y
// agregar flechitas. Mover el círculo de agregar o seguir a alguien a la izquierda y que todo sea de izquierda a
// derecha»): se arrastra con el mouse (en el celular ya se deslizaba con el dedo), lleva flechas a los costados cuando hay
// más para un lado, y «+ Sigue a alguien» va primero, siempre
function useTira() {
  const ref = useRef(null);
  const [lados, setLados] = useState([false, false]);
  const arr = useRef(null);
  const medir = () => {
    const el = ref.current;
    if (!el) return;
    const n = [el.scrollLeft > 4, el.scrollLeft + el.clientWidth < el.scrollWidth - 4];
    setLados((v) => (v[0] === n[0] && v[1] === n[1] ? v : n));
  };
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    medir();
    el.addEventListener('scroll', medir, { passive: true });
    window.addEventListener('resize', medir);
    const t = setTimeout(medir, 800);
    return () => { el.removeEventListener('scroll', medir); window.removeEventListener('resize', medir); clearTimeout(t); };
  });
  const mover = (dir) => { const el = ref.current; if (el) el.scrollBy({ left: dir * Math.max(200, el.clientWidth * 0.7), behavior: sinMovimiento() ? 'auto' : 'smooth' }); };
  // arrastrar con el mouse: el dedo ya lo hace el navegador. Si se movió, el clic de soltar no abre la historia
  const handlers = {
    onPointerDown: (e) => { if (e.pointerType !== 'mouse' || e.button !== 0) return; arr.current = { x: e.clientX, s: ref.current.scrollLeft, movio: false }; },
    onPointerMove: (e) => {
      const a = arr.current;
      if (!a) return;
      const dx = e.clientX - a.x;
      if (!a.movio && Math.abs(dx) > 6) { a.movio = true; ref.current.classList.add('arrastra'); }
      if (a.movio) ref.current.scrollLeft = a.s - dx;
    },
    onPointerUp: () => { const a = arr.current; if (a && a.movio) setTimeout(() => { arr.current = null; }, 0); else arr.current = null; if (ref.current) ref.current.classList.remove('arrastra'); },
    onPointerLeave: () => { if (arr.current && !arr.current.movio) arr.current = null; if (ref.current) ref.current.classList.remove('arrastra'); },
    onClickCapture: (e) => { if (arr.current && arr.current.movio) { e.preventDefault(); e.stopPropagation(); arr.current = null; } },
  };
  return { ref, lados, mover, handlers };
}
const sinMovimiento = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

export function Historias({ liga, grupos, vistos, onAbrir }) {
  const tira = useTira();
  const partes = [];
  // ➕ seguir a alguien, primero (Dlx: «mover el círculo de agregar o seguir a alguien a la izquierda»): se sigue desde el
  // perfil de cada uno, así que lleva al Ranking
  if ((liga.d.tabla || []).length) {
    // 🎞️ opción A (13/11/2026): chico, punteado y una sola palabra. Era lo más fuerte de la tira (aro blanco y dos
    // líneas) y sólo lleva al Ranking
    partes.push(<a key="sumar" className="h sumar" href="#/ranking" title="Sigue a alguien desde su perfil" aria-label="Seguir a alguien: se hace desde su perfil">
      <span className="h-c mas" aria-hidden="true">+</span><small>Seguir</small></a>);
  }
  let antes = null;
  let antesApagado = false;
  grupos.forEach((g, i) => {
    // gris cuando ya viste TODAS sus historias (se cuenta historia por historia: ver `Visor`) o cuando no tiene nada
    // nuevo (`apagadoH`). Los apagados van al final (`ordenHistorias`): una raya antes de ellos y ninguna entre ellos,
    // que ahí ya se mezclan los tipos. Entre los que tienen algo, una raya por tramo: La Liga, lo tuyo, los servidores
    const apag = apagadoH(g, vistos);
    if ((antes != null && (apag !== antesApagado || (!apag && tramoH(g) !== antes))) || (i === 0 && partes.length)) partes.push(<span key={'s' + i} className="h-sep" aria-hidden="true" />);
    antes = tramoH(g);
    antesApagado = apag;
    const visto = apag ? ' visto' : '';
    const abrir = () => onAbrir(i);
    // ⏭️ con el mouse encima o el dedo apoyado, el beat de su primera historia sin ver que traiga uno ya empieza a bajar
    // (beats.js, tanda 3): el toque llega 100 ms después y el mouse, mucho más
    const pre = () => { const s = g.slides.find((x) => !vistos[x.id] && x.beat) || g.slides.find((x) => x.beat); if (s) precargar(s.beat, g.id); };
    if (g.tipo === 'vivo') {
      partes.push(<button type="button" key={g.id} className={'h en-vivo' + visto} onClick={abrir} onPointerEnter={pre} onPointerDown={pre}><span className="h-w"><span className="h-c"><img alt="" src={g.logo} /></span>
        <span className="h-badge vivo-late">EN VIVO</span></span><small>{g.nom}</small></button>);
    } else if (g.tipo === 'liga') {
      partes.push(<button type="button" key={g.id} className={'h liga nuevo' + visto} onClick={abrir} onPointerEnter={pre} onPointerDown={pre}><span className="h-c"><img alt="" src="/ul.png" /></span><small>La Liga</small></button>);
    } else if (g.tipo === 'yo') {
      partes.push(<button type="button" key={g.id} className={'h yo nuevo' + visto} onClick={abrir} onPointerEnter={pre} onPointerDown={pre}><CaraH liga={liga} k={g.k} nombre={liga.yo ? liga.yo.n : ''} cc={g.cc} /><small>Tu semana</small></button>);
    } else if (g.tipo === 'promos') {
      partes.push(<button type="button" key={g.id} className={'h promos nuevo' + visto} onClick={abrir} onPointerEnter={pre} onPointerDown={pre}><span className="h-c"><Orbe /></span><small>Promos</small></button>);
    } else if (g.tipo === 'sv') {
      partes.push(<button type="button" key={g.id} className={'h sv' + (g.nuevo ? ' nuevo' : '') + visto} onClick={abrir} onPointerEnter={pre} onPointerDown={pre}><span className="h-c"><img alt="" src={g.logo} style={ZOOM_LOGO[g.sv] ? { transform: 'scale(' + ZOOM_LOGO[g.sv] + ')' } : undefined} /></span><small>{g.nom}</small></button>);
    } else if (g.tipo === 'pais') {
      partes.push(<button type="button" key={g.id} className={'h pais' + (g.nuevo ? ' nuevo' : '') + visto} onClick={abrir} onPointerEnter={pre} onPointerDown={pre}>
        <span className="h-c bandera"><img alt="" src={'/banderas/g/' + g.cc + '.webp'} /></span><small>{g.nom}</small><em>tu país</em></button>);
    } else if (g.tipo === 'crew') {
      partes.push(<button type="button" key={g.id} className={'h crew' + (g.nuevo ? ' nuevo' : '') + visto} onClick={abrir} onPointerEnter={pre} onPointerDown={pre}><CrewCirculo c={g.crew} /><small>{g.nom}</small><em>tu crew</em></button>);
    } else {
      partes.push(<button type="button" key={g.id} className={'h gente' + (g.nuevo ? ' nuevo' : '') + visto} onClick={abrir} onPointerEnter={pre} onPointerDown={pre}>
        <CaraH liga={liga} k={g.k} nombre={g.nom} cc={g.cc} /><small>{g.nom}</small><em>{g.et}</em></button>);
    }
  });
  if (!partes.length) return null;
  return (
    <div className={'h-tira' + (tira.lados[0] ? ' hay-izq' : '') + (tira.lados[1] ? ' hay-der' : '')}>
      <nav className="historias" data-tuto="historias" ref={tira.ref} aria-label="Historias: en vivo, servidores, tu país, tu crew y a quién sigues" {...tira.handlers}>{partes}</nav>
      {tira.lados[0] ? <button type="button" className="h-fl izq" aria-label="Ver los anteriores" onClick={() => tira.mover(-1)}><Chevron /></button> : null}
      {tira.lados[1] ? <button type="button" className="h-fl der" aria-label="Ver más" onClick={() => tira.mover(1)}><Chevron /></button> : null}
    </div>
  );
}

// ── el cuadro de cruces: cuartos, semis, final y el campeón, con líneas ─────────────────────────────
// 🔴 TODOS LOS LADOS, NO DOS. Dlx, 01/10/2026, «check the llaves», con la del Desgracias en Tokyo: los Octavos eran
// TRIANGULARES (CRK vs O.E.P vs ELSOLAR) y esto se quedaba con los dos primeros, así que ELSOLAR y ZIGNOS —que
// ganaron y pasaron a Cuartos— no aparecían, y esos cruces quedaban sin ganador. «Ver la llave» ya los dibujaba
// (los dos los usa también el botón del lobby, para «¡Te toca!»)
export const lados = (b) => (b[0] || []).map((z) => limpio(typeof z === 'string' ? z : z.join(' & ')));
export const ganador = (b) => limpio(typeof b[1] === 'string' ? b[1] : (b[1] || []).join(' & '));

// 🔑 `previa`: la llave en vivo que todavía sólo tiene la fase previa —el CYPHER de POESÍA CRUDA (URBF, 01/10/2026),
// grupos de tres y los cuartos vacíos—. Sin esto no se veía nada: los filtros no van en el cuadro.
const PREVIAS = ['Filtros', 'Clasificatorias', 'Preliminares'];
// 📏 EL CUADRO POR RONDAS NO TENÍA TOPE DE ALTO (19/11/2026, Dlx con una captura del Inicio: la GRISELDA TIME de FFA, en
// vivo, con Cuartos de cinco y de tres). El cuadro con caras ya se cuidaba (`ALTO_LLAVE`) y éste crecía lo que midiera: ~700
// px, y como el escenario apoya el texto abajo, el título quedaba debajo de la tira de historias. En el escenario (`onResto`)
// va con el mismo tope que la llave grande —`.cm-tope`, el desvanecido y «Ver el resto de la llave»—; en Eventos, entero
const FILA_CR = 36;
const altoRondas = (rondas) => 70 + Math.max(0, ...rondas.map((r) => 22 + (r.b || []).reduce((s, b) => s + Math.max(2, lados(b).length) * FILA_CR + 10, 0)));
const TOPE_CR = 400;
function CuadroRondas({ liga, ll, previa, onResto }) {
  // 🔑 LA DOBLE, SÓLO EL FINAL (Dlx, 08/10/2026, con la Doble Eliminación Vol. 2 en la portada: «esto está así»):
  // entera son once columnas y la mitad quedaba cortada a la derecha. Acá van la última de ganadores, las dos últimas
  // de perdedores y la gran final; la llave entera está a un botón
  const d = esDoble(ll.rondas) ? partirDoble(ll.rondas) : null;
  const rondas = d ? d.G.slice(-1).map((R) => ({ r: /^final/i.test(R.r) ? R.r : 'Ganadores · ' + R.r, b: R.b }))
    .concat(d.P.slice(-2).map((R) => ({ r: /^final/i.test(R.r) ? R.r : 'Perdedores · ' + R.r, b: R.b })),
      d.F.length ? [{ r: 'Gran final', b: d.F }] : [])
    : (ll.rondas || []).filter((r) => r.r !== 'Tercer puesto' && (previa || r.r !== 'Filtros'));
  const tope = !!onResto && altoRondas(rondas) > TOPE_CR;
  return (
    <div className={tope ? 'cm-tope cr' : 'cr'}>
      <div className="llave-cab"><span>{d ? 'DOBLE ELIMINACIÓN' : 'CUADRO'}</span><span className="apag">{d ? 'LAS FINALES' : 'POR RONDAS'}</span></div>
      <div className="llave-wrap"><div className="llave" style={{ gridTemplateColumns: 'repeat(' + rondas.length + ',150px)' }}>
        {rondas.map((r, ri) => (
          <div className="ronda" key={ri}><h4>{r.r}</h4>
            {/* sin ganador todavía nadie va apagado: tachado se lee como que perdió */}
            {/* un cruce de un solo lado espera a su rival (`⌞Geoka⌝ 🆚 ⌞⌝`): «por definir» en su lugar */}
            {/* 🪪 con el nombre oficial (17/11/2026); el que vino sigue decidiendo quién ganó */}
            {(r.b || []).map((b, bi) => { const g = ganador(b); const ls = lados(b); return <div className={'m' + (g ? ' hecho' : '')} key={bi}>{ls.map((x, xi) => <span key={xi} className={g ? (x === g ? 'g' : 'x') : undefined}>{liga ? liga.aka(x) : x}</span>)}{ls.length === 1 && !g ? <span className="m-espera">por definir</span> : null}</div>; })}
          </div>
        ))}
      </div></div>
      {tope ? <button type="button" className="cm-tope-b" onClick={onResto}>Ver el resto de la llave</button> : null}
    </div>
  );
}

// ── el cuadro chico del escenario. Dlx, 30/09/2026: «estas llaves hay que hacerlas más bonitas». Va con la cara de
// cada uno, el ganador de cada cruce en blanco, el camino del campeón en verde y el perdedor apagado (sin tachar:
// tachado se leía como un error). En el celular y en pantallas medianas, semis y final: con los cuartos, el campeón
// quedaba afuera de la pantalla. La llave entera está a un botón.
const MEDIDAS = {
  // 📱 114 y no 104 (14/11/2026): sin las flechas del escenario el celular gana 64 px, y con 114 las dos rondas y el
  // campeón siguen entrando a 360 (2·114 + 12 + 88 = 328, lo que queda con 16 px a cada lado)
  movil: { rondas: 2, W: 114, G: 12, CAMP: 88 },
  medio: { rondas: 2, W: 116, G: 16, CAMP: 96 },
  pc: { rondas: 3, W: 106, G: 14, CAMP: 96 },
  // en una pantalla ancha, cuatro rondas: con Octavos entra la llave entera de 16 (Dlx, 01/10: «mostrar todas las
  // llaves»). Desde 1280: debajo, cuatro rondas no entran al lado del texto
  ancho: { rondas: 4, W: 116, G: 14, CAMP: 96 },
};
function useMedida() {
  const q = (m) => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(m).matches : false);
  const leer = () => (q('(max-width: 599.98px)') ? 'movil' : (q('(max-width: 1099.98px)') ? 'medio'
    : (q('(max-width: 1279.98px)') ? 'pc' : 'ancho')));
  const [m, setM] = useState(leer);
  useEffect(() => {
    const f = () => setM(leer());
    window.addEventListener('resize', f);
    return () => window.removeEventListener('resize', f);
  }, []);
  return MEDIDAS[m];
}

// ── la llave completa: las rondas que faltan y los cruces que todavía no se jugaron, vacíos ──────────────────────
// Dlx, 01/10/2026, con la llave en vivo de «Desgracias en Tokyo»: «para mostrar todas las llaves». Con los Cuartos a
// medio jugar (2 de 4) la llave no daba «regular» y caía al cuadro por rondas: sin caras, sin líneas y sin Semis ni
// Final. Se completa desde la primera ronda —cada una con la mitad de cruces que la anterior, hasta la Final— y cada
// cruce jugado va en SU lugar, el de los ganadores que lo forman, no en el orden en que llegó.
// ⚠️ Sólo si la primera ronda es potencia de 2 y ninguna trae más cruces de los que caben: si no, no se inventa la forma.
const NOMBRE_RONDA = { 1: 'Final', 2: 'Semis', 4: 'Cuartos', 8: 'Octavos', 16: '16avos' };
// hasta dónde puede crecer de alto la llave del escenario (los Octavos de 16 en 1 contra 1 miden 524)
const ALTO_LLAVE = 540;
// 🔴 CUÁNTOS CRUCES TIENE UNA RONDA LO DICE SU NOMBRE, NO CUÁNTOS YA SE CARGARON. POESÍA CRUDA (URBF, 01/10/2026) cargó
// el primer cruce de Cuartos y el escenario lo dibujó como una Final: un cruce y el «?» del campeón al lado.
const CRUCES = { 'Dieciseisavos': 16, '16avos': 16, 'Octavos': 8, 'Cuartos': 4, 'Semifinales': 2, 'Semis': 2, 'Final': 1 };
export function completar(todas) {
  const n0 = todas.length ? Math.max(todas[0].b.length, CRUCES[todas[0].r] || 0) : 0;
  if (!n0 || (n0 & (n0 - 1))) return todas;
  const out = [{ r: todas[0].r, b: todas[0].b.concat(new Array(n0 - todas[0].b.length).fill([[], ''])) }];
  for (let n = n0 / 2, i = 1; n >= 1; n /= 2, i += 1) {
    const r = todas[i];
    if (r && r.b.length > n) return todas;
    const previa = out[i - 1].b;
    const lugar = new Array(n).fill(null);
    (r ? r.b : []).forEach((b) => {
      const ls = lados(b);
      let k = previa.findIndex((p) => { const g = ganador(p); return !!g && ls.includes(g); });
      k = k >= 0 ? Math.floor(k / 2) : -1;
      if (k < 0 || lugar[k]) k = lugar.indexOf(null);
      if (k >= 0) lugar[k] = b;
    });
    out.push({ r: (r && r.r) || NOMBRE_RONDA[n] || 'Ronda ' + (i + 1), b: lugar.map((b) => b || [[], '']) });
  }
  return todas.length > out.length ? todas : out;
}

// 🔴 UNA LLAVE NO SIEMPRE SE ARMA COMO UN ÁRBOL. Dlx, 01/10/2026: «a veces se hacen batallas de otras llaves antes que la
// anterior». Dos Generaciones Vol 2 (FFA) armó sus Cuartos con los ganadores a medida que llegaban —el del grupo 2 contra
// el del 6, y del grupo 2 pasaron dos— y el árbol unía cada cruce con los grupos de al lado, que no eran los suyos. Si un
// cruce no está en el lugar de los grupos de donde salen sus lados, el árbol mentiría: el mismo cuadro, con cada cruce
// en el orden en que lo escribieron (`enRondas()`) y sin líneas
export function esArbol(todas) {
  for (let i = 1; i < todas.length; i += 1) {
    const previa = todas[i - 1].b;
    for (let j = 0; j < todas[i].b.length; j += 1) {
      const ks = lados(todas[i].b[j]).map((x) => previa.findIndex((p) => !!ganador(p) && ganador(p) === x));
      if (ks.some((k) => k >= 0 && Math.floor(k / 2) !== j)) return false;
    }
  }
  return true;
}
// …y por lo mismo, «AHORA» sólo si se juega en orden: con un cruce de más adelante ya decidido antes que uno de más
// atrás, no se sabe cuál se está jugando, y no se adivina
export function enOrden(todas) {
  let pendiente = false;
  for (let i = 0; i < todas.length; i += 1) {
    for (const b of todas[i].b) {
      if (jugado(todas, i, b)) { if (pendiente) return false; } else if (lados(b).length >= 2) pendiente = true;
    }
  }
  return true;
}
// 🔑 UN CRUCE SE JUGÓ SI TIENE GANADOR… O SI ALGUNO DE SUS LADOS YA ESTÁ EN LA RONDA SIGUIENTE (LA REDENCION, FFA,
// 03/10/2026). En un grupo de tres pueden pasar dos —Park Ji Sung + Yinn y Blitz, los dos a Cuartos— y la llave no marca
// un ganador: ese cruce quedaba «por jugarse» detrás de tres ya jugados, `enOrden()` daba que no, no había AHORA en
// ningún lado y la llave corta no salía. `i` es la ronda de `b` dentro de `todas`
export function jugado(todas, i, b) {
  if (ganador(b)) return true;
  const ls = new Set(lados(b));
  const sig = todas[i + 1];
  return !!sig && ls.size > 0 && sig.b.some((x) => lados(x).some((n) => ls.has(n)));
}

// la llave completa SIN reacomodar: cada ronda con sus cruces en el orden en que vienen y los lugares que faltan, vacíos,
// al final. Es la de una llave que no se arma como árbol (`esArbol()`): reacomodarla por los ganadores le inventaba la forma.
// ⚠️ Antes iba al cuadro por rondas, y se perdían las caras, los colores y el tope de alto (Dlx, 01/10: «se desactualizó»)
export function enRondas(todas) {
  const n0 = todas.length ? Math.max(todas[0].b.length, CRUCES[todas[0].r] || 0) : 0;
  if (!n0 || (n0 & (n0 - 1))) return todas;
  const out = [];
  for (let n = n0, i = 0; n >= 1; n /= 2, i += 1) {
    const r = todas[i];
    const bs = r ? r.b : [];
    if (bs.length > n) return todas;
    out.push({ r: (r && r.r) || NOMBRE_RONDA[n] || 'Ronda ' + (i + 1), b: bs.concat(new Array(n - bs.length).fill([[], ''])) });
  }
  return todas.length > out.length ? todas : out;
}

// 🔑 LA DOBLE ELIMINACIÓN, EN SUS TRES PARTES (Dlx, 08/10/2026: «sí, dale», a dibujarla como doble): la llave de
// ganadores, la de perdedores y la gran final. El lector junta cada llave en una ronda —«Llave de perdedores» trae
// todas sus batallas, en el orden de la llave— y FFA escribe la de ganadores por rondas (OCTAVOS, CUARTOS) con su
// final aparte («Winner's Final» → «Llave de ganadores»). Las rondas que faltan salen de POR DÓNDE APARECE CADA UNO:
// quien ya peleó en esta ronda, pelea en la siguiente. Funciona con la llave procesada y con la en vivo (`b[0]` de
// textos o de listas)
export const esDoble = (rs) => (rs || []).some((R) => /perdedores/i.test(R.r || ''));
const genteDe = (z) => String(typeof z === 'string' ? z : (z || []).join(',')).split(/[,+&]/)
  .map((s) => s.replace(/[\u{1F1E6}-\u{1F1FF}]/gu, '').trim().toLowerCase()).filter(Boolean);
// ⚠️ Y POR DE DÓNDE BAJÓ (FFA, Doble Eliminación Vol. 2): la segunda ronda de perdedores arrancó con NC vs LitKunai,
// los dos recién caídos de Cuartos, y como ninguno había peleado en la primera, quedaba en la primera. Quien baja de una
// ronda de ganadores más honda que los de la ronda que se arma, abre la siguiente. `cae`: en qué ronda de ganadores
// perdió cada uno
function porAparicion(bs, cae) {
  const out = [];
  let vistos = null;
  let tope = -1;
  const antes = new Set();
  bs.forEach((b) => {
    const ms = (b[0] || []).flatMap(genteDe);
    const bajan = cae ? ms.filter((m) => !antes.has(m) && cae[m] != null).map((m) => cae[m]) : [];
    const mas = bajan.length && tope >= 0 && Math.max(...bajan) > tope;
    if (!out.length || ms.some((m) => vistos.has(m)) || mas) { out.push([]); vistos = new Set(); tope = -1; }
    out[out.length - 1].push(b);
    ms.forEach((m) => { vistos.add(m); antes.add(m); });
    bajan.forEach((x) => { tope = Math.max(tope, x); });
  });
  return out;
}
const DESDE_EL_FIN = ['Final de ganadores', 'Semifinales', 'Cuartos', 'Octavos', 'Dieciseisavos'];
// ⚠️ LA LLAVE GUARDADA PONE «Llave de ganadores» ANTES QUE OCTAVOS (`llaves_web` ordena las rondas que conoce y las
// demás van primero): la final de ganadores salía como «Octavos», a la izquierda de todo. Las rondas con nombre van por
// su orden, y lo que viene de «Llave de ganadores», después
const ORDEN_G = ['Dieciseisavos', '16avos', 'Octavos', 'Cuartos', 'Semifinales', 'Semis'];
export function partirDoble(rs) {
  const G = [];
  const Gx = [];
  const P = [];
  const F = [];
  (rs || []).forEach((R) => {
    const bs = (R.b || []).filter((b) => (b[0] || []).length);
    if (!bs.length) return;
    if (/perdedores/i.test(R.r)) P.push(...bs);
    else if (/^(gran )?final$/i.test(R.r)) F.push(...bs);
    else if (/ganadores/i.test(R.r)) porAparicion(bs).forEach((x) => Gx.push({ r: '', b: x }));
    else G.push({ r: R.r, b: bs });
  });
  G.sort((a, b) => ORDEN_G.indexOf(a.r) - ORDEN_G.indexOf(b.r));
  const GG = G.concat(Gx);
  GG.forEach((R, i) => { if (!R.r) R.r = DESDE_EL_FIN[GG.length - 1 - i] || 'Ronda ' + (i + 1); });
  const cae = {};
  GG.forEach((R, i) => R.b.forEach((b) => {
    if (!b[1]) return;
    const g = new Set(genteDe(b[1]));
    (b[0] || []).forEach((z) => { const ms = genteDe(z); if (!ms.some((m) => g.has(m))) ms.forEach((m) => { cae[m] = i; }); });
  }));
  const ps = porAparicion(P, cae);
  return {
    G: GG,
    // la última de perdedores es su final sólo si ya hay gran final: en vivo puede ser una ronda de dos que se juega
    P: ps.map((b, i) => ({ r: i === ps.length - 1 && i && b.length === 1 && F.length ? 'Final de perdedores' : 'Ronda ' + (i + 1), b })),
    F,
  };
}

// `lugar` (opcional): el ancho que tiene, medido. Con él la llave LO LLENA —las casillas se estiran hasta 220 y entran
// hasta cuatro rondas— en vez de quedarse con la medida de la pantalla: en Eventos, en la compu, la llave abierta usaba
// la mitad de la tarjeta y la otra mitad quedaba en blanco (Dlx, 02/10/2026: «too much white»). Sin `lugar`, como siempre
function medidaPara(lugar) {
  const G = 14;
  const CAMP = 96;
  return { rondas: Math.max(2, Math.min(4, Math.floor((lugar - CAMP + G) / (104 + G)))), G, CAMP, lugar };
}
// 🔑 UN LADO PUEDE SER UN EQUIPO, Y CADA UNO SE LEE POR SU AKA PRINCIPAL (Dlx, 03/10/2026, con LA REDENCION en vivo:
// «aquí no aparece que es el equipo de Oasis.. solo Park Ji Sung.. que debería aparecer el AKA principal»). Se parte
// por `+`, `&` y `,` —la llave en vivo escribe «A + B» y la procesada «A, B»— y cada integrante va con su cara y su
// nombre de la tabla: «Park Ji Sung» es un alias de Oasis. La lógica de quién pasó sigue con el texto de la llave
export const integrantes = (n) => String(n || '').split(/\s*[+&,]\s*/).map((x) => x.trim()).filter(Boolean);
function LadoCm({ liga, n, W }) {
  const ms = integrantes(n);
  const fs = ms.map((m) => liga.quien(m));
  const ns = ms.map((m, i) => capital(fs[i] ? limpio(fs[i].n) : m));
  const nom = ns.join(' + ');
  const caras = ms.slice(0, 3).map((m, i) => <Cara key={i} liga={liga} k={fs[i] ? fs[i].k : ''} nombre={fs[i] ? fs[i].n : m} cls="cm-av" />);
  if (ms.length < 2) return <>{caras}<em title={nom}>{nom || n}</em></>;
  // ⚠️ SI LOS NOMBRES NO ENTRAN, EL PRIMERO Y CUÁNTOS MÁS: «Abyssus +1», con las caras de todos al lado y el nombre
  // entero al pasar el mouse. Medido con LA REDENCION en una casilla de 128 px: «Six + ERIKDANIEL» pedía 115 y había 65.
  // La cuenta es la del ancho de la casilla, a ~7 px por letra (12 px, Archivo 800)
  // ⚠️ El «+1» va SOBRE las caras y no en el renglón: en el renglón le comía 20 px al nombre («Abyss… +1»)
  const lugar = (W || 116) - 22 - (18 + 11 * (Math.min(3, ms.length) - 1));
  const entra = nom.length * 6.5 <= lugar;
  return (
    <><span className="cm-eq" title={nom}>{caras}{entra ? null : <b className="cm-mas">+{ms.length - 1}</b>}</span>
      <em title={nom}>{entra ? nom : ns[0]}</em></>
  );
}
export function CuadroMini({ liga, ll, lugar, onResto }) {
  const M0 = useMedida();
  const M = lugar ? medidaPara(lugar) : M0;
  // la doble no es un árbol: tiene dos llaves y una gran final (`partirDoble()`)
  if (esDoble(ll.rondas)) return <CuadroRondas liga={liga} ll={ll} onResto={onResto} />;
  const base = (ll.rondas || []).filter((r) => !['Tercer puesto', ...PREVIAS].includes(r.r));
  let todas = completar(base);
  if (!todas.length && (ll.rondas || []).some((r) => PREVIAS.includes(r.r))) return <CuadroRondas liga={liga} ll={ll} previa onResto={onResto} />;
  const arbol = esArbol(todas);
  if (!arbol) todas = enRondas(base);
  // quién pasó de cada cruce: el ganador, o —si pasan varios, como en un grupo de tres donde siguen dos— los que aparecen
  // en la ronda de al lado
  const enLaSiguiente = (i) => new Set((todas[i + 1] ? todas[i + 1].b : []).flatMap((b) => lados(b)));
  // 🔑 QUÉ RONDAS SE VEN: con la llave completa, las últimas de una llave en vivo son lugares vacíos —en el celular
  // eran Semis y Final sin nadie—. Se ven desde la que SE ESTÁ JUGANDO, sin pasarse del final; terminada, las últimas.
  // Y la primera que se ve no puede tener más de 8 cruces: más alto no entra en el escenario
  // el alto de cada casilla sale de cuántos lados tiene (un triangular son tres), y con más de dos las filas son más
  // bajas: un triangular no puede estirar el escenario (Dlx, 01/10/2026: «tampoco hagas que se expanda demasiado en
  // altura innecesariamente, porque se ve algo raro»). El alto de cada lugar sale del cruce más alto de su ronda
  const TOP = 28;
  const nLados = (b) => Math.max(2, lados(b).length);
  const masLados = (r) => Math.max(...r.b.map(nLados));
  const filaDe = (r) => (masLados(r) >= 4 ? 19 : (masLados(r) === 3 ? 20 : 26));
  const mitad = (r) => Math.max(31, (filaDe(r) * masLados(r) + 8) / 2);
  const altoDesde = (i) => 2 * todas[i].b.length * mitad(todas[i]) + TOP;
  const decidida = (r) => r.b.every((b) => !!ganador(b));
  const enJuego = todas.findIndex((r, i) => r.b.some((b) => !jugado(todas, i, b) && lados(b).length >= 2));
  let desde = Math.max(0, todas.length - M.rondas);
  if (enJuego >= 0) desde = Math.min(enJuego, desde);
  while (desde < todas.length - 1 && todas[desde].b.length > 8) desde += 1;
  // y si así no entra de alto, la primera ronda que ya terminó queda para «Ver la llave»: lo que se mira en vivo es
  // lo que se está jugando (los Octavos triangulares terminados llevaban la llave a 814 px)
  while (desde < todas.length - 1 && altoDesde(desde) > ALTO_LLAVE && decidida(todas[desde])) desde += 1;
  const rondas = todas.slice(desde, desde + M.rondas);
  const conFinal = desde + rondas.length === todas.length;
  const regular = rondas.length && rondas.every((r, i) => i === rondas.length - 1 || rondas[i + 1].b.length * 2 === r.b.length);
  if (!regular) return <CuadroRondas liga={liga} ll={ll} onResto={onResto} />;
  const { G } = M;
  // el campeón sólo si se ve la Final: si no, el «campeón» sería el ganador de otra ronda
  // 📐 y si con su columna las casillas quedan más angostas que 104, el campeón no entra: en el teléfono, adentro de la
  // tarjeta abierta de Eventos (~280 px), salía cortado a la derecha (Dlx, 25/10/2026: «que todo esté bien
  // posicionado»). Ahí el podio de arriba ya dice quién ganó
  const entra = !M.lugar || (M.lugar - M.CAMP - rondas.length * G) / rondas.length >= 104;
  const CAMP = conFinal && entra ? M.CAMP : 0;
  const W = M.lugar ? Math.max(104, Math.min(220, Math.floor((M.lugar - CAMP - rondas.length * G) / rondas.length))) : M.W;
  const R = mitad(rondas[0]);
  const n0 = rondas[0].b.length;
  const campeon = conFinal ? ganador(rondas[rondas.length - 1].b[0]) : '';
  // 🔴 UNA LLAVE QUE YA TERMINÓ NO TIENE NADA «POR JUGARSE» (Dlx, 02/10/2026, con una captura de la Dos Generaciones
  // Vol 2): un lugar vacío es «—», y una batalla sin ganador —la que espera respuesta— dice «SIN GANADOR», no «AHORA»
  const cerrada = !ll.vivo || !!ll.terminada;
  // «AHORA» y «SIGUE» sólo en cruces con los dos lados: un lugar vacío todavía no se juega
  const pend = [];
  if (!cerrada && enOrden(todas)) rondas.forEach((r, ci) => r.b.forEach((b, j) => { if (!jugado(todas, desde + ci, b) && lados(b).length >= 2) pend.push(ci + ':' + j); }));
  const cajas = []; const lineas = []; const etiquetas = [];
  const alto = 2 * n0 * R + TOP;
  rondas.forEach((r, ci) => {
    const x = ci * (W + G);
    etiquetas.push(<b key={'e' + ci} className="cm-r" style={{ left: x, width: W }}>{String(r.r).toUpperCase()}</b>);
    const F = filaDe(r);
    const pasan = enLaSiguiente(desde + ci);
    r.b.forEach((b, j) => {
      const y = TOP + R * (2 ** ci) * (2 * j + 1);
      const g = ganador(b);
      // un lado solo: pasa directo si ya ganó, y si no, falta definir el otro
      const ls = lados(b);
      const est = pend[0] === ci + ':' + j ? 'ahora' : (pend[1] === ci + ':' + j ? 'sigue'
        : (cerrada && !jugado(todas, desde + ci, b) && ls.length >= 2 ? 'singan' : ''));
      const filas = ls.length >= 2 ? ls : [ls[0] || null, null];
      const falta = !ls.length ? (cerrada ? '—' : 'por disputarse') : (g ? 'pasa directo' : 'por definir');
      cajas.push(
        <div key={ci + '-' + j} className={'cm-m ' + est + (ls.length ? '' : ' vacio')}
          style={{ left: x, top: y - F * filas.length / 2, width: W, height: F * filas.length, gridTemplateRows: 'repeat(' + filas.length + ',1fr)' }}>
          {filas.map((n, i) => {
            if (!n) return <span key={i} className="vac"><em>{falta}</em></span>;
            const f = liga.quien(n);
            const cls = (g ? (n === g ? 'g' : 'x') : (pasan.has(n) ? 'g' : '')) + (g && n === campeon ? ' camino' : '');
            return <span key={i} className={cls}><LadoCm liga={liga} n={n} W={W} /></span>;
          })}
          {est ? <i>{est === 'ahora' ? 'AHORA' : est === 'sigue' ? 'SIGUE' : 'SIN GANADOR'}</i> : null}
        </div>,
      );
      const x1 = x + W; const x2 = x + W + G / 2;
      let yp; let x3;
      if (ci < rondas.length - 1) { yp = TOP + R * (2 ** (ci + 1)) * (2 * Math.floor(j / 2) + 1); x3 = x + W + G; } else { yp = y; x3 = x + W + G; }
      // sin árbol, sin líneas: unirían cada cruce con grupos que no son los suyos
      if (arbol) lineas.push(<path key={ci + '-' + j} className={g && g === campeon ? 'camino' : ''} d={'M' + x1 + ' ' + y + 'H' + x2 + 'V' + yp + 'H' + x3} />);
    });
  });
  const xc = rondas.length * (W + G);
  const yc = TOP + n0 * R;
  const f = liga.quien(campeon);
  const ancho = xc + CAMP;
  // la cara del campeón, a la altura de la línea de la final; abajo, el sello y el nombre
  const altoCamp = 124;
  const top = Math.max(0, yc - 32);
  const total = conFinal && CAMP ? Math.max(alto + 8, top + altoCamp) : alto + 8;
  return (
    <div className="cm" style={{ width: ancho, height: total }}>
      <svg className="cm-l" width={ancho} height={total} aria-hidden="true">{lineas}</svg>
      {etiquetas}{cajas}
      {conFinal && CAMP ? (
        <div className="cm-camp" style={{ left: xc, top, width: CAMP }}>
          {campeon ? <Cara liga={liga} k={f ? f.k : ''} nombre={campeon} cls="cm-cara" /> : <span className="cm-cara ini">?</span>}
          <small>{campeon ? 'CAMPEÓN' : 'EN JUEGO'}</small>{campeon ? <b>{liga.aka(campeon)}</b> : null}
        </div>
      ) : null}
    </div>
  );
}

// ── ⚡ LA LLAVE CORTA: la batalla que se acaba de jugar, la de AHORA y la que SIGUE ─────────────────────────────────
// Dlx, 03/10/2026, con LA REDENCION en vivo (Octavos de 16, en grupos de tres): «hacer una previa de la anterior llave a
// la actual, la actual y la siguiente, y dejar la opción de VER LAS LLAVES completas… si es que es octavos, para no hacer
// el espacio tan grande en el celular ni en la pc… queremos que sea estético y bonito». Con Octavos el cuadro pasaba los
// 500 px de alto; con Cuartos o menos entra entero y se queda. Va en el escenario del Inicio y en la tarjeta «En vivo
// ahora» de Eventos, adentro de lo negro (Dlx: «prefiero que esté dentro del espacio negro como estaba antes»).
// ⚠️ Las mismas reglas que el cuadro: «AHORA» sólo si se juega en orden (`enOrden()`) y sólo en un cruce con dos lados o
// más. Si no se sabe cuál va —o ya se jugaron todas—, `null`, y va el cuadro
export function momentosLlave(ll) {
  // ⚠️ con la misma vuelta que el cuadro (`CuadroMini`) y la página de la llave: si reacomodar por los ganadores no da un
  // árbol, se usa el orden en que lo escribieron. Sin esto, «Ahora» y «Sigue» salían en otro orden que el del organizador
  // y, con el primer ganador, la vista corta desaparecía (revisión del 04/10/2026)
  // ⚠️ en la doble no se sabe cuál va: las dos llaves se juegan intercaladas y la llave no dice en qué orden
  if (esDoble(ll && ll.rondas)) return null;
  const base = ((ll && ll.rondas) || []).filter((r) => !['Tercer puesto', ...PREVIAS].includes(r.r));
  let todas = completar(base);
  if (!esArbol(todas)) todas = enRondas(base);
  if (!enOrden(todas)) return null;
  const seq = [];
  let jugados = 0;
  todas.forEach((r, ri) => r.b.forEach((b) => {
    const hecho = jugado(todas, ri, b);
    if (hecho) jugados += 1;
    if (lados(b).length < 2) return;
    // quién pasó: el ganador o, si pasaron varios, los que están en la ronda siguiente (`jugado()`)
    const g = ganador(b);
    const sig = new Set(todas[ri + 1] ? todas[ri + 1].b.flatMap((x) => lados(x)) : []);
    seq.push({ r: r.r, lados: lados(b), hecho, pasan: g ? [g] : lados(b).filter((n) => sig.has(n)) });
  }));
  const i = seq.findIndex((x) => !x.hecho);
  if (i < 0) return null;
  return {
    antes: seq.slice(0, i).reverse().find((x) => x.hecho) || null,
    ahora: seq[i],
    sigue: seq.slice(i + 1).find((x) => !x.hecho) || null,
    jugados,
    total: todas.reduce((t, r) => t + r.b.length, 0),
  };
}
// «si es que es octavos»: la primera ronda con 8 cruces o más, por su nombre o por los que trae
export function llaveGrande(ll) {
  const base = ((ll && ll.rondas) || []).filter((r) => !['Tercer puesto', ...PREVIAS].includes(r.r));
  return !!base.length && Math.max(base[0].b.length, CRUCES[base[0].r] || 0) >= 8;
}
// la llave corta de una llave en vivo, o `null` si va el cuadro entero
export const cortaDe = (ll) => (ll && llaveGrande(ll) ? momentosLlave(ll) : null);
// las casillas son las del cuadro —la misma trama, el que pasó en blanco, «ahora» en magenta—, en una línea de tiempo.
// `W` es el ancho con el que LadoCm decide si los nombres de un equipo entran: el de la casilla en un celular
export function LlaveCorta({ liga, m }) {
  const items = [['antes', 'Antes', m.antes], ['ahora', 'Ahora', m.ahora], ['sigue', 'Sigue', m.sigue]].filter((x) => x[2]);
  return (
    <div className="lc">
      <ol className="lc-l">
        {items.map(([c, et, x]) => (
          <li key={c} className={'lc-b ' + c}>
            <small className="lc-t"><b>{et}</b>{x.r}</small>
            <div className="lc-m">
              {x.lados.map((n, i) => (
                <span key={i} className={x.hecho ? (x.pasan.includes(n) ? 'g' : 'x') : undefined}>
                  <LadoCm liga={liga} n={n} W={c === 'ahora' ? 210 : 240} />
                  {x.hecho && x.pasan.includes(n) ? <small className="lc-ok">PASA</small> : null}
                </span>
              ))}
            </div>
          </li>
        ))}
      </ol>
      <div className="lc-n"><span>{m.jugados} de {m.total} batallas</span>
        <i><b style={{ width: Math.round((100 * m.jugados) / Math.max(1, m.total)) + '%' }} /></i></div>
    </div>
  );
}

// ── el escenario: un carrusel de momentos. Siempre hay algo: la llave de anoche no falta nunca ─────
export function gcal(e) {
  const t = utc(e.cuando);
  const f = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const fin = new Date(t.getTime() + 2 * 3600000);
  return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(limpio(e.nombre) + ' · ' + siglaDe(e.sv)) +
    '&dates=' + f(t) + '/' + f(fin) + '&details=' + encodeURIComponent(e.link || 'https://underlegends.pages.dev/freestyle-rap/eventos');
}

// 🎯 EL EVENTO DEL BOTÓN GRANDE DEL LOBBY (`ElBoton` de lobby.jsx): en el que estás anotado o, si no, el próximo para
// anotarte —el de tu servidor primero, en las próximas 36 h—. `e: null` si estás jugando uno en vivo (ahí el botón dice tu
// turno). Vive acá para que el escenario no lo repita (Dlx, 13/10/2026: «evitar que se repitan las cosas»)
export function eventoDelBoton(liga) {
  const yo = liga.yo;
  const estoy = (e) => !!(yo && liga.anotados(e).some((x) => x.f && x.f.k === yo.k));
  if (liga.vivo().some(estoy)) return { e: null, anotado: null };
  const luego = liga.luego();
  const anotado = luego.find(estoy) || null;
  // 🔑 lo anunciado sin hora que se pueda leer (`sin_hora`, 18/11/2026) viene en `luego()` con la hora de publicación, que
  // ya pasó: entraba siempre en «las próximas 36 h» y le ganaba al de tu servidor. No es «el próximo» si no se sabe cuándo
  const conHora = luego.filter((x) => !x.sin_hora);
  // ⏰ con la hora que vale (`cuandoDe()`, 18/11/2026): con un atraso avisado, la anunciada lo daba «en las próximas 36 h»
  // aunque ya se hubiera corrido más allá, y le ganaba al de tu servidor. `luego()` ya filtra y ordena así, y el escenario también
  const cerca = conHora.filter((x) => utc(liga.cuandoDe(x)) - liga.ahora < 36 * 3600000);
  // …pero si es lo único anunciado, va (18/11/2026): sin él el botón decía «TODAVÍA NO ANUNCIARON EL PRÓXIMO» con el
  // escenario al lado en «PRÓXIMO · ANUNCIADO HACE 20 MIN». El botón ya dice «anunciado …» (lobby.jsx)
  return { e: anotado || (yo && cerca.find((x) => x.sv === yo.sv)) || cerca[0] || conHora[0] || luego[0] || null, anotado };
}

export function llaveEnVivo(e, vivoL) {
  if (!vivoL || !window.llaveDeEvento) return null;
  try { return window.llaveDeEvento(e, Object.values(vivoL)); } catch (err) { return null; }
}

// ═══ 🎬 EL ESCENARIO, REHECHO (Dlx, 14/11/2026, a la maqueta https://claude.ai/artifact/DwKrMgHnYwurWExsTwjwrU: «este es lo
// más importante»; eligió «principalmente A pero dependiendo de lo que se quiera mostrar… variedad»). Tres formas con la
// misma tira, las mismas flechas y el mismo reloj: A (cartelera) casi siempre, B (póster) para lo que es un cartel, C
// (bento) con dos o más en vivo. Alto fijo en la compu: medido antes, «Anoche» con la llave entera medía 1.081 px y «La
// Liga» 503, y la página saltaba al cambiar ═══
// 🌆 las escenas de cada servidor (las de los banners, sin textos: `herramientas/banners_eventos.py` las deja en
// `bot/paginas/escenas/`). Sin la suya, el fondo de antes
// La lista vive en fondos.js desde el 17/11/2026: «Tus fondos» también usa la escena de tu servidor
export { escenaDe };

// 👑 LA CORONA DEL CAMPEÓN, CON EL ESTILO DE LA PÁGINA (Dlx, 14/11/2026: «diferente al del intro»; y después, «pon una corona
// que quede más con el estilo»). Como los stickers y los sellos de acá: color plano, contorno negro grueso y la sombra dura
// corrida en magenta (la de las flechas viejas y los botones), sin brillos ni piedras. La de la bienvenida es sólo el contorno
const CORONA_D = 'M12 70 L8 22 L36 44 L60 10 L84 44 L112 22 L108 70 Z';
function CoronaCampeon() {
  return (
    <svg className="es-corona" viewBox="0 0 128 96" aria-hidden="true">
      <g transform="translate(6 8)">
        <path d={CORONA_D} fill="#E41373" stroke="#E41373" strokeWidth="7" strokeLinejoin="round" />
        <rect x="8" y="68" width="104" height="16" fill="#E41373" stroke="#E41373" strokeWidth="7" strokeLinejoin="round" />
      </g>
      <path d={CORONA_D} fill="#FFD024" stroke="#030304" strokeWidth="7" strokeLinejoin="round" />
      <rect x="8" y="68" width="104" height="16" fill="#FFD024" stroke="#030304" strokeWidth="7" strokeLinejoin="round" />
      {[[8, 18], [60, 6], [112, 18]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="7" fill="#FFD024" stroke="#030304" strokeWidth="5" />)}
    </svg>
  );
}
// 👏 lo social de un momento: las reacciones (las del Pase incluidas) y el último comentario de su publicación
function Social({ liga, it, ctx, hilo }) {
  if (!it || !it.id || !ctx || !ctx.A) return null;
  const h = hilo || delHilo(it, liga.ahora);
  // 💬 con dos o más comentarios, flotando (17/11/2026); con uno, la nube de siempre
  // 💬 y comentar abre la hoja encima del Inicio, sin ir a Publicaciones (21/11/2026)
  // 💬 DE A DOS, COMO EN LAS HISTORIAS (revisión 22/11/2026, G1#1 y G6#3): el héroe mide 400 px fijos en la compu y con tres
  // filas (150 px) la de abajo —la más nueva— quedaba 23 px debajo de la tira de momentos
  return <div className="es-soc"><LuSocial liga={liga} it={it} A={ctx.A} hilo={h} P={ctx.P} aca />{h.length >= 2 ? <ComentariosFlotantes liga={liga} it={it} hilo={h} cls="cfl-es" max={2} onAbrir={() => comentarAca(it)()} /> : <LuNube liga={liga} it={it} hilo={h} aca />}</div>;
}
// ⚔️ EN VIVO, CARA A CARA (Dlx, 14/11/2026, a las mejoras: «todas»): la batalla de ahora con las dos cartas (o las caras), el
// favorito por el OVR de la Temporada —una cuenta simple, y lo dice— y la que sigue debajo
const probGana = (fa, fb) => (fa && fb && fa.ovr && fb.ovr ? Math.round(100 / (1 + Math.pow(10, (fb.ovr - fa.ovr) / 15))) : null);
function VsVivo({ liga, m }) {
  const [a, b] = m.ahora.lados;
  const na = primero(a), nb = primero(b);
  const fa = liga.quien(na), fb = liga.quien(nb);
  // 💎 el sello Premium al lado del nombre y, cuando va la cara (sin carta), el aro dorado
  const pub = usePases();
  const lado = (n, todo, f) => {
    const prem = !!f && esPremium(pub, f.k);
    return (
      <span className="es-vs-l">
        {f && (f.c || []).includes('temporada') ? <Carta liga={liga} k={f.k} cual="temporada" cls="es-carta" />
          : <Cara liga={liga} k={f && f.k} nombre={n} cls={'cara es-cara-g' + (prem ? ' sp-prem-aro-g' : '')} grande />}
        <b><Alguien liga={liga} nombre={todo} cara={false} />{prem ? <SelloPremium t={14} cls="sp-prem-in" /> : null}</b>
      </span>
    );
  };
  const p = probGana(fa, fb);
  return (
    <div className="es-vs">
      <span className="es-vs-r"><i className="es-pt" aria-hidden="true" />{m.ahora.r} · se disputa ahora</span>
      <span className="es-vs-c">{lado(na, a, fa)}<span className="es-vs-x">VS</span>{lado(nb, b, fb)}</span>
      {p != null ? (
        <span className="es-vs-p" title="Por el OVR de la Temporada de cada uno">
          <span style={{ width: Math.max(18, Math.min(82, p)) + '%' }}>{liga.aka(na)} {p}%</span><span>{100 - p}%</span>
        </span>
      ) : null}
      {m.sigue ? <span className="es-paso"><span className="es-r">Sigue</span><span className="es-q"><span>{m.sigue.lados.map((x) => liga.akaVivo(x)).join(' vs ')}</span></span><span className="es-ok">{m.sigue.r}</span></span> : null}
      <small className="es-vs-n">{m.jugados} de {m.total} batallas</small>
    </div>
  );
}

// 📰 EL TITULAR DEL CAMPEÓN: cada historia con su fuerza; gana la más fuerte. `{tit, sub, sello, hora}` (vacío = el de siempre)
//  · ganó dos o más esa noche · tres o más en la semana · su primer título · le ganó la final a uno de arriba (batacazo) ·
//  ganó una llave grande (30 o más)
function titularCampeon(liga, ll, misma, f, g0) {
  const op = [];
  const nombre = g0;
  const n = misma.length;
  if (n > 1) op.push([100, { peso: 82, tit: nombre + ' ganó las ' + (n === 2 ? 'dos' : n), sello: 'Campeón ×' + n, hora: 'Campeón ×' + n }]);
  if (f) {
    const yo0 = limpio(nombre).toLowerCase();
    const desde = utc(liga.fechaLlave(ll)) - 7 * 86400000;
    const semana = liga.llaves().filter((x) => utc(liga.fechaLlave(x)) >= desde && utc(liga.fechaLlave(x)) <= utc(liga.fechaLlave(ll))
      && liga.campeon(x).length === 1 && limpio(liga.campeon(x)[0]).toLowerCase() === yo0).length;
    if (semana >= 3) {
      op.push([90, { peso: 80, tit: nombre + ': ' + semana + ' títulos en una semana', sub: 'Ganó ' + limpio(ll.nombre) + ' y suma ' + semana + ' campeonatos en siete días. Nadie compite así esta semana.',
        sello: semana + ' en 7 días', hora: semana + ' títulos' }]);
    }
    if (Number(f.oro) === 1 && n === 1) {
      op.push([80, { peso: 76, tit: 'Primera corona para ' + nombre, sub: 'Ganó ' + limpio(ll.nombre) + ' (' + raperosDe(ll) + ' raperos): es su primer campeonato en la Liga.',
        sello: 'Primer título', hora: 'Primer título' }]);
    }
    // la final: ¿a quién le ganó?
    const fin = (ll.rondas || []).slice(-1)[0];
    // (con `esDe()`: en la llave puede estar escrito con su alias)
    const suyo = (x) => primero(x).toLowerCase() === yo0 || liga.esDe(primero(x), f.k);
    const bf = fin && /final/i.test(fin.r || '') ? (fin.b || []).find((b) => (b[0] || []).some(suyo)) : null;
    const riv = bf ? primero((bf[0] || []).find((x) => !suyo(x))) : '';
    const fr = riv ? liga.quien(riv) : null;
    if (fr && fr.pos && fr.pos <= 15 && (!f.pos || f.pos - fr.pos >= 20)) {
      op.push([85, { peso: 84, tit: nombre + ' derribó al #' + fr.pos, sub: 'Le ganó la final de ' + limpio(ll.nombre) + ' a ' + limpio(fr.n) + ', #' + fr.pos + ' de la Temporada' + (f.pos ? ', siendo #' + f.pos + '.' : '.'),
        sello: 'Batacazo', hora: 'Batacazo' }]);
    }
  }
  // sólo con UN campeón con su fila: con un equipo salía «<el primero del equipo> se impuso…» (revisión del 16/11)
  if (raperosDe(ll) >= 30 && n === 1 && f && nombre) {
    op.push([60, { peso: 72, tit: nombre + ' se impuso entre ' + raperosDe(ll), sub: 'La llave más grande de la noche: ' + limpio(ll.nombre) + ', ' + siglaDe(ll.sv) + '.', hora: raperosDe(ll) + ' raperos' }]);
  }
  op.sort((a, b) => b[0] - a[0]);
  return op.length ? op[0][1] : { tit: limpio(ll.nombre) };
}

// 🔢 EL CUADRITO DE ABAJO (Dlx: «abajo digamos cuántos puntos suma, o sea qué diferencia va a hacer»): lo que sumó y dónde
// quedó: a cuánto del de arriba, o cuánto le saca al #2 si es el #1
function PtsCampeon({ liga, k, sumo, x, fuera }) {
  const f = k ? liga.T[k] : null;
  // 🌙 un evento de pretemporada no mueve la tabla
  if (fuera) return <span className="es-pts"><b>Pretemporada</b><span>este evento no suma a la Temporada</span></span>;
  const T = liga.d.tabla || [];
  const arriba = f && f.pos > 1 ? T.find((t) => t.pos === f.pos - 1) : null;
  const abajo = f && f.pos === 1 ? T.find((t) => t.pos === 2) : null;
  const dif = arriba ? 'a ' + num(arriba.pts - f.pts) + ' del #' + arriba.pos + ' (' + limpio(arriba.n) + ')' : abajo ? 'le saca ' + num(f.pts - abajo.pts) + ' al #2' : '';
  return (
    <span className="es-pts"><b>+{num(sumo)} pts</b><span>a su Temporada{x && x !== 1 ? ' · ' + mult(x) + ' esa semana' : ''}</span>
      {f && f.pos ? <small>Va #{f.pos}{dif ? ' · ' + dif : ''}</small> : null}</span>
  );
}
// la carta del campeón: con su marco (lo pone `Carta`) y, desde el nivel 8 del Pase, el brillo dorado que ya tiene en las llaves
function CampeonVis({ liga, k, nombre, n, sumo, x, sello, corona = true, fuera }) {
  const f = k ? liga.T[k] : null;
  const conCarta = !!(f && (f.c || []).includes('temporada'));
  return (
    <div className={'es-cw' + (corona ? '' : ' sin-corona')}>
      {corona ? <CoronaCampeon /> : null}
      <span className={'es-cimg' + (liga.brilla(k) ? ' brilla' : '')}>
        {conCarta ? <Carta liga={liga} k={k} cual="temporada" cls="es-carta" /> : <Cara liga={liga} k={k} nombre={nombre} cls="cara es-cara-g" grande />}
        <span className="es-sello">{sello || (n > 1 ? 'Campeón ×' + n : 'Campeón')}</span>
      </span>
      <PtsCampeon liga={liga} k={k} sumo={sumo} x={x} fuera={fuera} />
    </div>
  );
}
// 🛤️ EL CAMINO DEL CAMPEÓN: una fila por ronda con la cara de cada rival (de «Knockout Bracket», una ronda por vez). Reemplaza a
// la llave entera, que en FFA no entraba (grupos de hasta 6 por lado)
const primero = (x) => limpio(String(x || '').split(',')[0]);
// ✂️ el nombre corto de la ronda, para el celular (revisión 22/11/2026, G1#2): «SEMIFINALES» mide ~70 px en una columna de 58
// y su última letra quedaba debajo de la cara del rival. Las de dos palabras se parten solas en dos renglones
const RONDA_CORTA = { semifinales: 'Semis', clasificatorias: 'Clasif.' };
function Ronda({ r }) {
  const c = RONDA_CORTA[String(r || '').toLowerCase()];
  return <span className="es-r">{c ? <><span className="es-r-l">{r}</span><span className="es-r-c">{c}</span></> : r}</span>;
}
// ✂️ LA FECHA CORTA DE LA TIRA DE MOMENTOS (revisión 22/11/2026, G1#16): en un botón de ~105 px de texto «EL 19 DE OCTUB…» y
// «VENCE MAÑANA…» perdían justo la parte que informa. La fecha entera sigue en el momento al abrirlo
function tiraCorta(h) {
  const s = String(h || '');
  const m = s.match(/^el (\d+) de ([a-zé]{3})[a-zé]*(?: de (\d{4}))?$/i);
  if (m) return m[1] + ' ' + m[2] + (m[3] ? ' ' + m[3] : '');
  return s.replace(/^(Vence (?:hoy|mañana)) .+$/i, '$1').replace(/ · .+$/, '');
}
// 🪪 `k`: quién es, para encontrarlo aunque la llave lo tenga escrito con su alias (17/11/2026)
function Camino({ liga, ll, nombre, k }) {
  const yo = limpio(nombre).toLowerCase();
  const es = (x) => primero(x).toLowerCase() === yo || (!!k && liga.esDe(primero(x), k));
  const pasos = [];
  (ll.rondas || []).forEach((r) => (r.b || []).forEach((b) => {
    const lados = b[0] || [];
    if (!lados.some(es)) return;
    pasos.push({ r: r.r, rivales: lados.filter((x) => !es(x)).map(primero).filter(Boolean), n: lados.length,
      gano: es(b[1]) });
  }));
  const ps = pasos.slice(-4);
  if (!ps.length) return null;
  return (
    <div className="es-camino">
      <div className="es-camino-h"><b>{limpio(ll.nombre)}</b><small>{raperosDe(ll)} raperos</small></div>
      {ps.map((p, i) => {
        const fin = i === ps.length - 1 && p.gano;
        return (
          <div key={i} className={'es-paso' + (fin ? ' fin' : '')}>
            <Ronda r={p.r} />
            <span className="es-q">{p.rivales.slice(0, 3).map((x, j) => <Cara key={j} liga={liga} k={(liga.quien(x) || {}).k} nombre={x} cls="cara es-c" />)}
              <span>{p.rivales.length ? <>a <Algunos liga={liga} nombres={p.rivales} cara={false} /></> : 'sin rival'}{p.n > 2 ? ' · grupo de ' + p.n : ''}</span></span>
            <span className="es-ok">{fin ? 'CAMPEÓN' : p.gano ? 'GANÓ' : 'PASÓ'}</span>
          </div>
        );
      })}
    </div>
  );
}

// ── lo tuyo, primero (Dlx, 30/09/2026: «me gustan todas», la B): si hoy te buscan y tu último evento, si fue en los
// últimos dos días. «Jugás esta noche» espera a que el payload traiga las inscripciones
function momentosTuyos(liga) {
  const yo = liga.yo;
  if (!yo) return [];
  const out = [];
  const b = liga.buscado(yo.k);
  const mw = liga.d.mw || {};
  if (b) {
    out.push({
      tipo: 'tebuscan', et: 'Te buscan', sv: yo.sv, lay: 'B', gig: 'SE BUSCA', hora: 'Hoy', peso: 88,
      txt: <><div className="hero-t"><span className="tag">HOY TE BUSCAN</span></div>
        <Tit c="hero-ev largo">{num(b.v)} PTS POR TU CABEZA</Tit>
        <p className="hero-p">{b.cn}{b.m ? ' · ' + b.m : ''}. Quien te gane, cobra. Vence {liga.vence(mw.fin)}.</p>
        <div className="hero-acc"><button type="button" className="btn verde" onClick={() => accion.ir('sebusca')}>Ver Se busca</button>
          <Compartir cls="btn borde" url={enlace('#/r/' + encodeURIComponent(yo.k))} texto={'Hoy me buscan en la Liga Global: ' + num(b.v) + ' pts por mi cabeza'} /></div></>,
      vis: <div className="mo-poster"><Poster liga={liga} b={b} /></div>,
    });
  }
  const ult = liga.semanaDe(yo.k)[0];
  if (ult && (liga.ahora - utc(liga.fechaLlave(ult[0]))) / 3600000 < 48) {
    const [ll, res, pts] = ult;
    const carta = liga.cartaUrl(yo.k, 'temporada');
    // 🧾 con tu carta y el cuadrito, como el del campeón (Dlx, 14/11/2026, a las mejoras: «todas»): lo que sumaste con el
    // multiplicador de esa semana y dónde quedaste. La corona, sólo si ganaste
    const mx = (liga.multEn(ll.sv, liga.fechaLlave(ll)) || {}).x || 1;
    const gano = res === 'Campeón';
    out.push({
      tipo: 'tuevento', et: 'Tu evento', sv: ll.sv, hora: liga.cuando(liga.fechaLlave(ll)), peso: 75,
      txt: <><div className="hero-t"><span className="tag tg-seguis">TU ÚLTIMO EVENTO · {liga.cuando(liga.fechaLlave(ll)).toUpperCase()}</span></div>
        <Tit c="hero-ev">{resultado(res)}</Tit>
        <p className="hero-p">{limpio(ll.nombre)} · {siglaDe(ll.sv)} · {raperosDe(ll)} raperos.</p>
        <Camino liga={liga} ll={ll} nombre={yo.n} k={yo.k} />
        <div className="hero-acc"><button type="button" className="btn verde" onClick={() => accion.llave(ll.n)}>Ver la llave</button>
          {carta ? <Compartir cls="btn borde" url={carta} texto="Mi carta de la Liga Global" etiqueta="Compartir mi carta" /> : null}</div></>,
      vis: <div className="es-camp es-solo"><CampeonVis liga={liga} k={yo.k} nombre={yo.n} n={1} sumo={(Number(pts) || 0) * mx} x={mx} fuera={!liga.cuentaT(liga.fechaLlave(ll))} corona={gano} sello={gano ? 'Campeón' : resultado(res)} /></div>,
    });
  }
  // ── «Tu próximo» (Dlx, 01/10/2026, la B) vivía acá hasta el 13/10/2026: desde el lobby lo dice su botón grande, con
  // «Anotarme», y Dlx pidió «evitar que se repitan las cosas». El escenario se queda con lo que ya pasó
  return out;
}

// 🔢 LOS NÚMEROS GRANDES AL LADO DE UNA CARTA (15/11/2026, Dlx: «add more stuff to make the empty space less empty» y «asegúrate
// en que cada caso esté así… no sólo en celular sino en pc»): `[valor, qué es, color]`; lo que no hay, no va
function Numeros({ ns }) {
  return <span className="es-sig-n">{ns.filter(Boolean).map(([v, t, c]) => <span key={t}><b style={c ? { color: c } : undefined}>{v}</b><small>{t}</small></span>)}</span>;
}
// 🎯 las caras de los que siguen libres en Se busca, con lo que vale cada uno (en Se busca y en una caza de recién)
function Libres({ liga, libres, otros }) {
  if (!otros.length) return null;
  return (
    <div className="es-buscados">
      <span className="es-bus-h">{libres.length} {libres.length === 1 ? 'sigue libre' : 'siguen libres'} esta semana</span>
      <span className="es-bus-l">{otros.map((x) => (
        <a key={x.k || x.n} className="es-bus" href={x.k ? '#/r/' + encodeURIComponent(x.k) : '#/'} title={limpio(x.n) + ' · ' + num(x.v) + ' pts'}
          onClick={(e) => { if (!x.k) { e.preventDefault(); accion.ir('sebusca'); } }}>
          <Cara liga={liga} k={x.k} nombre={x.n} cls="cara es-bus-c" /><small>{num(x.v)}</small></a>
      ))}</span>
    </div>
  );
}

// 🏆 a quién hay que ganarle: los tres de ese servidor que más suman en la Temporada (el próximo y el en vivo sin llave)
function MasSuman({ liga, sv }) {
  const tops = (liga.d.tabla || []).filter((t) => t.sv === sv && t.pos && t.k).sort((a, b) => a.pos - b.pos).slice(0, 3);
  if (!tops.length) return null;
  return (
    <span className="es-mas">
      <span className="es-mas-h">Los que más suman en {siglaDe(sv)}</span>
      {tops.map((t) => (
        <a key={t.k} className="es-mas-i es-top" href={'#/r/' + encodeURIComponent(t.k)}>
          <span className="es-top-q"><Cara liga={liga} k={t.k} nombre={t.n} cls="cara es-top-c" /><b>{limpio(t.n)}</b></span>
          <small>#{t.pos} · OVR {t.ovr || '—'}</small></a>
      ))}
    </span>
  );
}

function momentos(liga, vivoL, ctx = {}) {
  const out = momentosTuyos(liga);
  // 🔴 TODOS LOS QUE SE ESTÁN JUGANDO, NO SÓLO EL PRIMERO (hasta tres). El 01/10/2026 a las 8 PM se jugaban a la vez
  // POESÍA CRUDA (URBF) y la VOL 21 2v2 (FFA), y el escenario mostraba uno: Dlx creyó que el de URBF había desaparecido
  const vivos = liga.vivo().slice(0, 3);
  const enVivo = [];
  vivos.forEach((e, iv) => {
    const m = liga.multSv(e.sv);
    const L = e._L || llaveEnVivo(e, vivoL);
    // con Octavos o más, la llave corta (ver `momentosLlave()`)
    const corta = cortaDe(L);
    // 📏 una llave grande que no se juega en orden no tiene llave corta (no se sabe cuál va) y salía ENTERA: con «QUE RAPEEN 17»
    // (octavos de cinco) el momento medía más de 1.700 px en el celular, y como el escenario mide lo del más alto, todos los
    // demás quedaban con un hueco enorme (Dlx, 16/11/2026, con las capturas: «espacios raros»). Va con tope y «Ver la llave completa»
    const tope = !!(L && !corta && llaveGrande(L));
    // ⚔️ la batalla de ahora, si es un mano a mano y se sabe cuál va (`momentosLlave()`): cara a cara
    const ml = L ? momentosLlave(L) : null;
    const mano = !!(ml && ml.ahora && ml.ahora.lados.length === 2);
    const n = limpio(e.nombre);
    const dd = aDiscord(liga, e, true);
    // 🔑 LO BÁSICO DEL ANUNCIO, TAMBIÉN EN VIVO (Dlx, 03/10/2026, con LA REDENCION: «es MULTIVERSE… debería decirlo
    // ahí… no todo pero lo básico»): la modalidad, los cupos y el premio, como en el Próximo
    const det = [e.modalidad, e.cupos ? 'cupos ' + String(e.cupos).toLowerCase() : ''].filter(Boolean).join(' · ');
    enVivo.push({
      tipo: 'vivo', clave: iv ? 'vivo-' + e.sv + '-' + iv : 'vivo', et: 'En vivo', sv: e.sv, hora: 'Ahora', peso: 100,
      _n: n, _ir: L ? () => accion.llave('v:' + L.id) : null, _href: !L && dd ? dd.url : '',
      txt: <><div className="hero-t"><img className="hv-logo" alt="" src={liga.logo(e.sv)} /><span className="tag vivo-late">EN VIVO AHORA</span>
        {/* 🔑 sin hora que se pueda leer (`sin_hora`, 18/11/2026): su «cuando» es el de publicación, no el de inicio */}
        <span className="hero-meta">{siglaDe(e.sv)} · {e.sin_hora ? 'ANUNCIADO ' + liga.cuando(e.cuando) : 'EMPEZÓ ' + liga.dia(e.cuando).replace(/^hoy /, '')}{m ? ' · ' + mult(m) + ' ESTA SEMANA' : ''}</span></div>
        <Tit c={'hero-ev' + (n.length > 16 ? ' largo' : '')}>{n}</Tit>
        {/* ✂️ `60`: el largo al que el ciclo corta el premio (18/11/2026): «3 pt» salía «3…» */}
        {det || e.premios ? <p className="hero-p">{det}{e.premios ? (det ? '. ' : '') + 'Premio: ' + recorte(e.premios, 70, 60) : ''}</p> : null}
        {/* 📱 en el celular, con la llave a la vista, esta línea y «Quiero aviso» no van: el en vivo era el momento más alto (630 px)
            y todos los demás quedaban con su hueco. La campana sigue arriba, en la cabecera */}
        <p className={'hero-p' + (L ? ' es-pc' : '')}>{L ? 'La llave, cruce por cruce, mientras se disputa.' : 'La llave aparece acá apenas la carguen, cruce por cruce. Mientras, se mira en Discord.'}</p>
        {L ? null : <Anotados liga={liga} e={e} />}
        <div className="hero-acc">
          {L ? <button type="button" className="btn verde" onClick={() => accion.llave('v:' + L.id)}>{corta || tope ? 'Ver la llave completa' : 'Ver la llave'}</button> : null}
          {dd ? <a className={'btn ' + (L ? 'borde' : 'verde')} href={dd.url} target="_blank" rel="noopener noreferrer">{dd.txt} ↗</a> : null}
          <a className={'btn borde' + (L ? ' es-pc' : '')} href="#/avisos"><Ico n="campana" t={18} />Quiero aviso</a>
        </div></>,
      vis: L ? (mano ? <VsVivo liga={liga} m={ml} /> : corta ? <LlaveCorta liga={liga} m={corta} />
        : tope ? <div className="cm-tope"><div className="cm-wrap"><CuadroMini liga={liga} ll={L} /></div>
          <button type="button" className="cm-tope-b" onClick={() => accion.llave('v:' + L.id)}>Ver el resto de la llave</button></div>
          : <div className="cm-wrap"><CuadroMini liga={liga} ll={L} onResto={() => accion.llave('v:' + L.id)} /></div>)
        : <div className="es-prox-w"><div className="mo-logo vivo"><img alt="" src={liga.logo(e.sv, true)} /></div><MasSuman liga={liga} sv={e.sv} /></div>,
    });
  });
  // 🍱 DOS O MÁS EN VIVO A LA VEZ: un solo momento con la forma C (Dlx, 14/11/2026, a la mezcla: «principalmente A pero
  // dependiendo de lo que se quiera mostrar… variedad»): el primero grande y los demás al costado, siempre a la vista
  if (enVivo.length > 1) {
    const [p, ...resto] = enVivo;
    out.push(Object.assign(p, { lay: 'C', et: 'En vivo ×' + enVivo.length, otros: resto }));
  } else out.push(...enVivo);
  // el próximo de la Liga, si no es el mismo que ya muestra el botón grande del lobby (`eventoDelBoton()`)
  const delBoton = eventoDelBoton(liga).e;
  // ⏰ con la hora que vale (`cuandoDe()`, 18/11/2026): `luego()` ya trae el atrasado por su hora nueva, y acá se contaba
  // desde la anunciada —«EMPIEZA EN -1 H -10 MIN» y la hora vieja en la etiqueta—. Lo anunciado sin hora que se pueda leer
  // (`sin_hora`) no tiene cuenta atrás: su «cuando» es el de publicación, y se dice «anunciado …»
  liga.luego().filter((x) => (utc(liga.cuandoDe(x)) - liga.ahora) / 1000 < 36 * 3600 && x !== delBoton).slice(0, 1).forEach((e) => {
    const cu = liga.cuandoDe(e);
    const sh = !!e.sin_hora;
    const cuTxt = sh ? 'anunciado ' + liga.cuando(e.cuando) : liga.dia(cu);
    const dor = liga.esDorado(e.nombre, e.sv);
    const det = [siglaDe(e.sv), e.modalidad, e.cupos ? 'cupos ' + String(e.cupos).toLowerCase() : '', e.org ? 'organiza ' + e.org : ''].filter(Boolean).join(' · ');
    const n = limpio(e.nombre);
    // «Inscribite ya» primero, si el evento tiene su canal de inscripciones (Dlx, 03/10/2026: «2. A»)
    const dd = aDiscord(liga, e, false);
    const ins = dd && e.ins ? dd : null;
    out.push({
      tipo: 'prox', et: 'Próximo', sv: e.sv, hora: cuTxt,
      txt: <><div className="hero-t"><img className="hv-logo" alt="" src={liga.logo(e.sv)} /><span className="tag tg-prox">PRÓXIMO · {cuTxt.toUpperCase()}</span></div>
        <Tit c={'hero-ev' + (n.length > 16 ? ' largo' : '')}>{n}</Tit>
        {/* ✂️ el premio llega cortado a 60 (bot/subir_web.py): más corto vino entero y no se le come la palabra del final */}
        <p className="hero-p">{det}{e.premios ? '. Premio: ' + recorte(e.premios, 70, 60) : ''}</p>
        <Anotados liga={liga} e={e} />
        <div className="hero-acc">{ins ? <a className="btn verde" href={ins.url} target="_blank" rel="noopener noreferrer">{ins.txt} ↗</a> : null}
          <a className={'btn ' + (ins ? 'borde' : 'verde')} href="#/avisos"><Ico n="campana" t={18} />Quiero aviso</a>
          {ins || sh ? null : <a className="btn borde" href={gcal(e)} target="_blank" rel="noopener noreferrer">+ Calendario</a>}</div></>,
      // ⏳ la cuenta atrás grande, al lado del logo (Dlx, 14/11/2026, a las mejoras: «todas»)
      // 🏆 y a quién hay que ganarle: los tres de ese servidor que más suman en la Temporada (15/11/2026, Dlx: «add more stuff»)
      vis: (
        <div className="es-prox-w">
          <div className="es-prox"><span className="mo-logo"><img alt="" src={liga.logo(e.sv, true)} />{dor ? <span className="mo-sello">DORADO ×3</span> : null}</span>
            {sh ? null : <span className="es-cuenta"><small>Empieza en</small><b>{liga.falta(cu)}</b><small>{liga.dia(cu)}</small></span>}</div>
          <MasSuman liga={liga} sv={e.sv} />
        </div>
      ),
      peso: !sh && utc(cu) - liga.ahora < 3 * 3600000 ? 92 : 60,
    });
  });
  // 🏟️ LA FECHA DE HOY DE CADA LIGA, COMO UN EVENTO MÁS (Dlx, 14/10/2026: «Ligas en el Inicio»). Hoy es lo que la liga
  // anunció para hoy o una jornada con veredictos de hoy (`fechasHoy()` de liga.js). Con su flyer, si lo tiene; la cuenta
  // atrás sólo si el anuncio dijo la hora (sin dato no hay pieza). Hasta dos, para no tapar los eventos
  liga.fechasHoy().slice(0, 2).forEach((x) => {
    const L = x.L;
    const fl = L.fl;
    const ir = '#/ligas/' + encodeURIComponent(L.id);
    const futuro = !!(x.t && utc(x.t) > liga.ahora);
    const n = limpio(L.n);
    const ya = x.juega ? (x.n === 1 ? 'Una batalla ya tiene veredicto' : x.n + ' batallas ya tienen veredicto')
      + (x.j ? ' en la jornada ' + x.j + '. ' : '. ') : 'La liga anunció su fecha para hoy. ';
    out.push({
      tipo: 'ligahoy', clave: 'ligahoy-' + L.id, et: 'Liga · ' + siglaDe(L.sv), sv: L.sv, hora: futuro ? liga.dia(x.t) : 'Hoy', peso: 55,
      txt: <><div className="hero-t"><img className="hv-logo" alt="" src={liga.logo(L.sv)} /><span className="tag tg-prox">{futuro ? 'HOY · ' + liga.dia(x.t).replace(/^hoy /, '').toUpperCase() : 'HOY SE COMPITE'}</span>
        <span className="hero-meta">LIGA · {siglaDe(L.sv)}{x.j ? ' · JORNADA ' + x.j : ''}</span></div>
        <Tit c={'hero-ev' + (n.length > 16 ? ' largo' : '')}>{n}</Tit>
        <p className="hero-p">{ya}Sus batallas suman a tus duelos.</p>
        {futuro ? <div className="mo-cuenta"><small>EMPIEZA EN</small><b>{liga.falta(x.t)}</b></div> : null}
        <div className="hero-acc"><a className="btn verde" href={ir}>Ver la liga</a>
          {x.link ? <a className="btn borde" href={x.link} target="_blank" rel="noopener noreferrer">El anuncio ↗</a> : null}</div></>,
      // 📊 y cómo viene la tabla: los tres de arriba (15/11/2026, Dlx: «add more stuff to make the empty space less empty»)
      vis: (
        <div className={'es-prox-w' + (fl ? ' es-con-flyer' : '')}>
          {fl ? <a className="mo-flyer" href={ir} aria-label={'Ver ' + n}><img alt={'El flyer de ' + n} src={fl} /></a>
            : <div className="mo-logo"><img alt="" src={liga.logo(L.sv, true)} /></div>}
          {(L.tabla || []).length ? (
            <span className="es-mas">
              <span className="es-mas-h">La tabla</span>
              {L.tabla.slice(0, 3).map(([raw, pj, , pts], i) => {
                const f = liga.quien(raw);
                return (
                  <a key={raw} className="es-mas-i es-top" href={f && f.k ? '#/r/' + encodeURIComponent(f.k) : ir}>
                    <span className="es-top-q"><small className="es-top-p">{i + 1}</small><Cara liga={liga} k={f ? f.k : ''} nombre={raw} cls="cara es-top-c" /><b>{liga.aka(raw)}</b></span>
                    <small>{num(pts)} pts · {pj} PJ</small></a>
                );
              })}
            </span>
          ) : null}
        </div>
      ),
    });
  });
  // la última llave CON campeón: una a medias no corona a nadie
  const ll = liga.llavesPorFecha().find((x) => liga.campeon(x).length);
  if (ll) {
    const gana = liga.campeon(ll);
    const cu = liga.cuando(liga.fechaLlave(ll));
    const dia = liga.diaClave(liga.fechaLlave(ll));
    const g0 = gana[0] || '';
    const yo0 = limpio(g0).toLowerCase();
    const f = gana.length === 1 ? liga.quien(g0) : null;
    const k = f ? f.k : '';
    // 🏆 LAS QUE GANÓ ESA NOCHE: si el mismo se quedó con dos (Oasis el 13/11), es «ganó las dos»
    const misma = gana.length === 1 ? liga.llavesPorFecha().filter((x) => liga.diaClave(liga.fechaLlave(x)) === dia
      && liga.campeon(x).length === 1 && limpio(liga.campeon(x)[0]).toLowerCase() === yo0) : [ll];
    const varias = misma.length > 1;
    // lo que sumó: su fila de cada llave por el multiplicador de su semana
    let sumo = 0;
    const xs = new Set();
    misma.forEach((x) => {
      // (con su clave: la fila puede estar escrita con su alias)
      const r = (x.tabla || []).find((t) => (k ? (t[3] ? t[3] === k : liga.esDe(t[0], k)) : limpio(t[0]).toLowerCase() === yo0));
      const m = liga.multEn(x.sv, liga.fechaLlave(x));
      const mx = m ? m.x : 1;
      xs.add(mx);
      sumo += (r ? Number(r[2]) || 0 : 0) * mx;
    });
    const it = liga.muroLimpio().find((i) => i.tipo === 'campeon' && String(i.ll) === String(ll.n));
    const hilo = it && it.id ? delHilo(it, liga.ahora) : [];
    // 📰 EL TITULAR, SEGÚN LO QUE PASÓ (Dlx, 14/11/2026: «que haya anuncios más variados, como este que dice Oasis doble
    // campeón y eso de se busca a OG, más variaciones e inteligencia para detectarlo y aplicarlo»). Se mira la noche y la
    // semana del campeón, y gana la historia más fuerte; si no hay ninguna, el nombre del evento, como antes
    const T = titularCampeon(liga, ll, misma, f, g0);
    const tit = T.tit;
    out.push({
      tipo: 'llave', et: cu.charAt(0).toUpperCase() + cu.slice(1), sv: ll.sv, lay: 'A', peso: T.peso || 70,
      hora: T.hora || (varias ? 'Campeón ×' + misma.length : g0 ? 'Campeón: ' + g0 : ''),
      txt: <><div className="hero-t"><span className="tag tg-llave">{cu.toUpperCase()} · {siglaDe(ll.sv)}</span></div><Tit c={largo(tit)}>{juntos(tit)}</Tit>
        <p className="hero-p">{T.sub || (varias ? misma.map((x) => limpio(x.nombre) + ' (' + raperosDe(x) + ' raperos)').join(' y ') + '. Nadie le ganó en toda la noche.'
          : <>{siglaDe(ll.sv) + ' · ' + raperosDe(ll) + ' raperos. ' + (gana.length > 1 ? 'Campeones: ' : 'Campeón: ')}<Algunos liga={liga} nombres={gana} cara={false} />.</>)}</p>
        {f ? <div className="es-datos">{f.pos ? <span>#{f.pos} <b>Temporada</b></span> : null}{f.rg ? <span>Rango <b style={{ color: f.rgc || undefined }}>{f.rg}</b></span> : null}{f.ovr ? <span>OVR <b>{f.ovr}</b></span> : null}</div> : null}
        <div className="hero-acc">{k ? <button type="button" className="btn verde" onClick={() => accion.carta(k, 'temporada')}>Ver su carta</button> : null}
          <button type="button" className={'btn ' + (k ? 'borde' : 'verde')} onClick={() => accion.llave(ll.n)}>{varias ? 'Ver la llave' : 'Ver la llave entera'}</button>
          {k ? null : <Compartir cls="btn borde" url={enlace('#/llave/' + ll.n)} texto={'La llave de ' + limpio(ll.nombre) + ' en la Liga Global'} />}</div>
        <Social liga={liga} it={it} ctx={ctx} hilo={hilo} /></>,
      vis: <div className={'es-camp' + (!f && gana.length > 1 ? ' es-team' : '')}>
        {f ? <CampeonVis liga={liga} k={k} nombre={g0} n={misma.length} sumo={sumo} x={xs.size === 1 ? [...xs][0] : 1} fuera={!liga.cuentaT(liga.fechaLlave(ll))} sello={T.sello} />
          : <div className="es-cw"><CoronaCampeon /><span className="es-equipo">{gana.slice(0, 3).map((x) => <Cara key={x} liga={liga} k={(liga.quien(x) || {}).k} nombre={x} cls="cara es-cara-g" />)}</span><span className="es-sello">{gana.length > 1 ? 'Campeones' : 'Campeón'}</span></div>}
        <div className="es-caminos">{misma.slice(0, 2).map((x) => <Camino key={x.n} liga={liga} ll={x} nombre={g0} k={k} />)}</div>
      </div>,
    });
  }
  // 🎯 SE BUSCA, PARA TODOS (la forma B: es un cartel). El que más vale todavía vivo; si ya cazaron a todos, el que más valía
  const mwb = (liga.d.mw || {}).b || [];
  if (mwb.length && !out.some((m) => m.tipo === 'tebuscan')) {
    const porV = (a, c) => (Number(c.v) || 0) - (Number(a.v) || 0);
    const b = mwb.filter((x) => x.e !== 'cazado').sort(porV)[0] || mwb.slice().sort(porV)[0];
    const caz = b.e === 'cazado';
    const porL = (b.c || {}).por || [];
    const por = porL.length ? <Algunos liga={liga} nombres={porL.map((p) => p.n)} ks={porL.map((p) => p.k)} /> : null;
    const fin = (liga.d.mw || {}).fin;
    // 🆕 «¡NUEVOS BUSCADOS!» (Dlx, 14/11/2026: «en OG buscado, ¿por qué no pones nuevos buscados?»): los primeros tres días de
    // la semana el cartel lo grita; después dice cuántos siguen libres. Y abajo, las caras de los otros que siguen libres
    const ini = (liga.d.mw || {}).ini;
    const nuevos = !!(ini && liga.ahora - utc(ini) < 3 * 86400000);
    const libres = mwb.filter((x) => x.e !== 'cazado').sort(porV);
    const otros = libres.filter((x) => x !== b).slice(0, 6);
    // 🎯 y si alguien acaba de cobrar una cabeza (las últimas 24 h), ESA es la noticia: el cazador en el cartel
    const caza = liga.muroLimpio().find((it) => it.tipo === 'caza' && liga.ahora - utc(it.t) < 86400000);
    const ultimo = !!(fin && utc(fin) - liga.ahora < 86400000 && utc(fin) > liga.ahora);
    if (caza) {
      const kc = ksDe(caza)[0] || (liga.quien((caza.quien || [])[0]) || {}).k || '';
      const qc = liga.aka((caza.quien || [])[0], kc);
      out.push({
        tipo: 'caza', et: 'Cazado', sv: caza.sv, lay: 'B', gig: 'CAZADO', hora: liga.cuando(caza.t), peso: 90,
        txt: <><div className="hero-t"><span className="tag">SE BUSCA · CAZADO</span><span className="hero-meta">{String(caza.cat || '').toUpperCase()}</span></div>
          <Tit c="hero-ev largo">{'¡' + qc + ' cazó a ' + liga.aka(caza.a) + '!'}</Tit>
          <p className="hero-p">{'Le ganó en ' + limpio(caza.ev || 'un evento') + ' y cobró ' + num(caza.pts) + ' pts por su cabeza.' + (libres.length ? '' : ' Ya no queda nadie libre esta semana.')}</p>
          <Libres liga={liga} libres={libres} otros={libres.slice(0, 6)} />
          <div className="hero-acc"><button type="button" className="btn verde" onClick={() => accion.ir('sebusca')}>Ver los buscados</button>
            {kc ? <a className="btn borde" href={'#/r/' + encodeURIComponent(kc)}>Su perfil</a> : null}</div>
          <Social liga={liga} it={caza} ctx={ctx} /></>,
        vis: <div className="es-b-carta">{kc && liga.T[kc] && (liga.T[kc].c || []).includes('temporada') ? <Carta liga={liga} k={kc} cual="temporada" cls="es-carta" />
          : <Cara liga={liga} k={kc} nombre={qc} cls="cara es-cara-g" grande />}<span className="es-sello oro">Cazador</span></div>,
      });
    }
    out.push({
      tipo: 'sebusca', et: 'Se busca', sv: b.sv, lay: 'B', gig: 'SE BUSCA', peso: nuevos || ultimo ? 80 : 50, hora: caz ? 'Cazado' : fin ? 'Vence ' + liga.vence(fin) : '',
      txt: <><div className="hero-t"><span className={'tag' + (nuevos || ultimo ? ' es-nuevos' : '')}>{nuevos ? '¡NUEVOS BUSCADOS!' : ultimo ? '¡ÚLTIMO DÍA!' : 'SE BUSCA · ' + String(b.cn || '').toUpperCase()}</span>
          {nuevos || ultimo ? <span className="hero-meta">{String(b.cn || '').toUpperCase()}</span> : null}</div>
        <Tit c="hero-ev largo">{num(b.v) + ' PTS POR ' + limpio(b.n).toUpperCase()}</Tit>
        <p className="hero-p">{caz ? <>Lo cazó {por || 'alguien'}{((b.c || {}).ev ? ' en ' + limpio(b.c.ev) : '') + ' y cobró ' + num(b.v) + '.'}</>
          : (b.m ? frase(b.m) + '. ' : '') + 'Quien le gane, cobra.' + (fin ? ' Vence ' + liga.vence(fin) + '.' : '')}</p>
        <Libres liga={liga} libres={libres} otros={otros} />
        <div className="hero-acc"><button type="button" className="btn verde" onClick={() => accion.ir('sebusca')}>{nuevos ? 'Ver los buscados' : 'Ver Se busca'}</button>
          {b.k ? <a className="btn borde" href={'#/r/' + encodeURIComponent(b.k)}>Su perfil</a> : null}</div></>,
      vis: <div className="es-b-carta">{b.k ? <Carta liga={liga} k={b.k} cual="temporada" cls="es-carta" /> : <Cara liga={liga} nombre={b.n} cls="cara es-cara-g" grande />}
        <span className={'es-sello' + (caz ? '' : ' oro')}>{caz ? 'Cazado' : nuevos ? '¡Nuevo!' : 'Se busca'}</span></div>,
    });
  }
  // 🅰️ UNA LETRA ALTA NUEVA (las últimas 36 h): S, SS o SSS. Las de abajo están en Lo último; ésta es para el escenario
  const rgAlto = liga.muroLimpio().find((it) => it.tipo === 'rango' && ['S', 'SS', 'SSS'].includes(it.rg) && liga.ahora - utc(it.t) < 36 * 3600000);
  if (rgAlto) {
    const kr = ksDe(rgAlto)[0] || (liga.quien((rgAlto.quien || [])[0]) || {}).k || '';
    const qr = liga.aka((rgAlto.quien || [])[0], kr);
    const fr = kr ? liga.T[kr] : null;
    const pocos = (liga.d.tabla || []).filter((t) => t.rg === rgAlto.rg).length;
    out.push({
      tipo: 'rangoalto', et: 'Rango ' + rgAlto.rg, sv: fr ? fr.sv : '', hora: liga.cuando(rgAlto.t), peso: rgAlto.rg === 'SSS' ? 86 : 66,
      txt: <><div className="hero-t"><span className="tag">RANGO NUEVO · {liga.cuando(rgAlto.t).toUpperCase()}</span></div>
        <Tit c="hero-ev largo">{qr + (rgAlto.primero ? ' estrena su letra: ' : ' llega a rango ') + rgAlto.rg}</Tit>
        <p className="hero-p">{pocos > 1 ? 'Son ' + pocos + ' en toda la Liga con ' + rgAlto.rg + '.' : 'Es el único de la Liga con ' + rgAlto.rg + '.'} La letra sale del Competitivo.</p>
        <div className="hero-acc">{kr ? <button type="button" className="btn verde" onClick={() => accion.carta(kr, 'competitivo')}>Ver su carta</button> : null}
          <a className={'btn ' + (kr ? 'borde' : 'verde')} href="#/ranking/competitivo">El Competitivo</a></div>
        <Social liga={liga} it={rgAlto} ctx={ctx} /></>,
      // 🔢 la letra con su color y, al lado, lo que la explica: el Score del que sale, el OVR y su puesto (15/11/2026)
      vis: kr && fr ? (
        <div className="es-sig">
          <span className="es-sig-c">{(fr.c || []).includes('competitivo') ? <Carta liga={liga} k={kr} cual="competitivo" cls="es-carta" />
            : <Cara liga={liga} k={kr} nombre={qr} cls="cara es-cara-g" grande />}</span>
          <Numeros ns={[[rgAlto.rg, 'Rango', liga.colorRg(rgAlto.rg)], fr.sc ? [String(fr.sc).replace('.', ','), 'Score'] : null,
            fr.ovr ? [fr.ovr, 'OVR'] : null, fr.pos ? ['#' + fr.pos, 'Temporada'] : null]} />
        </div>
      ) : <div className="es-camp es-rg-vis"><span className="es-letra" style={{ background: liga.colorRg(rgAlto.rg) }}>{rgAlto.rg}</span></div>,
    });
  }
  const video = (liga.d.feed || []).find((x) => x.tipo === 'youtube');
  if (video) {
    const d = utc(video.t);
    out.push({
      tipo: 'video', et: 'Video', color: '#E41373', hora: liga.cuando(video.t), esc: 'DRA', peso: 30,
      txt: <><div className="hero-t"><span className="tag tg-video">ÚLTIMO VIDEO · {limpio(video.canal || '').toUpperCase()}</span></div><Tit c={largo(limpio(video.tit))}>{limpio(video.tit)}</Tit>
        {/* en la zona de quien mira (Ajustes), no la del aparato (revisión del 04/10/2026) */}
        <p className="hero-p">Subido el {Number(diaISO(d).split('-')[2])} de {MESES[Number(diaISO(d).split('-')[1]) - 1]}.</p>
        <div className="hero-acc">{video.vid ? <button type="button" className="btn verde" onClick={() => abrirVideo({ vid: video.vid, tit: limpio(video.tit), link: video.link })}>▶ Mirar acá</button> : null}
          <a className={'btn ' + (video.vid ? 'borde' : 'verde')} href={video.link} target="_blank" rel="noopener noreferrer">En YouTube ↗</a></div></>,
      // 🔑 se mira acá, en la ventana de `video.jsx`; la miniatura es la grande (era la de 320×180, estirada)
      vis: video.vid ? (
        <button type="button" className="mo-yt" onClick={() => abrirVideo({ vid: video.vid, tit: limpio(video.tit), link: video.link })} aria-label="Mirar el video acá">
          <Miniatura vid={video.vid} /><span className="mo-play">▶</span></button>
      ) : null,
    });
  }
  const nov = (liga.d.novedades || [])[0];
  if (nov) {
    out.push({
      tipo: 'liga', et: 'La Liga', color: '#29B298', hora: liga.cuando(nov.t), esc: 'DRA', peso: 20,
      txt: <><div className="hero-t"><span className="tag tg-liga">LA LIGA · {liga.cuando(nov.t).toUpperCase()}</span></div><Tit c={largo(limpio(nov.tit))}>{limpio(nov.tit)}</Tit>
        <p className="hero-p">{recorte(nov.tx || '', 180)}</p>
        {nov.link ? <div className="hero-acc"><a className="btn verde" href={nov.link} target="_blank" rel="noopener noreferrer">Leer en Discord ↗</a></div> : null}</>,
      // 📰 Y LO DE ANTES DE LA LIGA (Dlx, 15/11/2026: «add more stuff to make the empty space less empty»): el logo solo dejaba
      // 100 px vacíos en el celular. Abajo, los tres anuncios anteriores, cada uno a su mensaje en Discord
      vis: (() => {
        const mas = (liga.d.novedades || []).slice(1, 4).filter((o) => o && o.tit);
        if (!mas.length) return <div className="mo-logo ul"><img alt="" src="/ul.png" /></div>;
        return (
          <div className="es-liga">
            <span className="mo-logo ul"><img alt="" src="/ul.png" /></span>
            <span className="es-mas">
              <span className="es-mas-h"><img alt="" src="/ul.png" />Más de la Liga</span>
              {mas.map((o, i) => (
                <a key={i} className="es-mas-i" href={o.link || '#/publicaciones'} target={o.link ? '_blank' : undefined} rel="noopener noreferrer">
                  <b>{limpio(o.tit)}</b><small>{liga.cuando(o.t)}</small></a>
              ))}
            </span>
          </div>
        );
      })(),
    });
  }
  if (liga.sigue.length) {
    const sig = new Set(liga.sigue);
    for (const it of liga.muroLimpio()) {
      const ks = ksDe(it).filter((k) => sig.has(k));
      if (!ks.length || !['campeon', 'caza', 'rango', 'tarjeta'].includes(it.tipo) || (ll && it.ll === ll.n)) continue;
      const x = liga.itemMuro(it);
      if (!x) continue;
      const k = ks.sort()[0];
      const fk = liga.T[k];
      // alguien que sigues y no está en la tabla de la página: sin su fila no hay ficha (antes se rompía el escenario entero)
      if (!fk) continue;
      // 🃏 SU CARTA Y SUS NÚMEROS, NO SÓLO LA CARA (Dlx, 15/11/2026, con capturas del celular: «position everything better, add
      // more stuff to make the empty space less empty»): la cara sola dejaba 160 px vacíos abajo. Ahora su carta de Temporada
      // (si la tiene) y al lado su puesto, su letra, su OVR y sus títulos; y si fue campeón, a la llave. Sin dato no hay pieza
      const nums = [fk.pos ? ['#' + fk.pos, 'Temporada'] : null, fk.rg ? [fk.rg, 'Rango', fk.rgc] : null, fk.ovr ? [fk.ovr, 'OVR'] : null,
        Number(fk.oro) ? [fk.oro, Number(fk.oro) === 1 ? 'Título' : 'Títulos'] : null].filter(Boolean);
      const llaveDe = (x[4] || {}).llave;
      out.push({
        tipo: 'seguis', et: 'Sigues', sv: fk.sv, hora: x[3], peso: 45,
        txt: <><div className="hero-t"><span className="tag tg-seguis">DE LOS QUE SIGUES · {x[3].toUpperCase()}</span></div><Tit c={largo(x[1])}>{x[1]}</Tit>
          <p className="hero-p">{x[0].split(' · ').map((t, i) => (i ? t : t.charAt(0) + t.slice(1).toLowerCase())).join(' · ')}.</p>
          <div className="hero-acc"><a className="btn verde" href={'#/r/' + encodeURIComponent(k)}>Ver su perfil</a>
            {llaveDe ? <button type="button" className="btn borde" onClick={() => accion.llave(llaveDe)}>Ver la llave</button> : null}</div></>,
        vis: nums.length ? (
          <div className="es-sig">
            {(fk.c || []).includes('temporada') ? <span className="es-sig-c"><Carta liga={liga} k={k} cual="temporada" cls="es-carta" /></span>
              : <span className="es-sig-c"><Cara liga={liga} k={k} nombre={fk.n} cls="cara es-cara-g" grande /></span>}
            <Numeros ns={nums} />
          </div>
        ) : <div className="mo-cara"><Cara liga={liga} k={k} nombre={fk.n} cls="st-cara" grande /></div>,
      });
      break;
    }
  }
  // 📊 LO MÁS FUERTE, PRIMERO (Dlx, 14/11/2026, a las mejoras: «todas»): lo que se está jugando, una caza de recién, un
  // evento que empieza en menos de 3 h, el campeón según su titular… y lo de la Liga al final. A igual peso, el orden de
  // arriba. Lo de 80 o más se queda 12 s en pantalla; lo demás, 8
  return out.map((m, i) => [m, i]).sort((a, b) => ((b[0].peso || 50) - (a[0].peso || 50)) || (a[1] - b[1])).map(([m]) => m);
}

// ── el fondo de cada momento. Dlx, 30/09/2026: «que haya diferentes fondos para ese apartado» y «usa los colores de
// los servidores que habíamos acordado y los logos actuales». El color es el acordado (`svs.color`, de
// datos/colores_sv_marca.json) oscurecido para que el texto blanco se lea; el logo, el de hoy (`liga.logo()`).
// ⚠️ EL FONDO SIGUE NEGRO: la primera versión teñía todo el escenario con el color oscurecido, y el naranja de Snake
// Rap oscurecido es MARRÓN (Dlx: «¿por qué el fondo es marrón o naranja?»). El color va en el círculo grande y el
// logo abajo, casi opaco: a media transparencia sobre negro el naranja volvía a dar marrón
function fondoDe(liga, m) {
  const s = m && m.sv ? liga.svs[m.sv] : null;
  const col = (s && s.color) || (m && m.color) || '#29B298';
  const logo = m && m.sv ? liga.logo(m.sv, true) : '/ul.png';
  const x = /^#?([0-9a-f]{6})$/i.exec(col);
  const n = x ? parseInt(x[1], 16) : 0;
  const luz = (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
  // lo de la Liga (La Liga, el video) va con la escena de DRA, su casa: `esc`
  const esc = escenaDe(m && (m.esc || m.sv));
  return { '--mo-c': col, '--mo-o': luz < 0.2 ? 1 : 0.82, '--mo-logo': 'url("' + logo + '")', ...silueta(m && m.sv, col),
    ...(esc ? { '--es-img': 'url("' + esc + '")' } : {}) };
}

// El escenario y «Esta semana» son un solo panel (Dlx, 30/09: «hazla como si estuviese dentro de ese panel»): la
// Tira entra como `children`, sin la línea que la separaba, y los círculos del fondo ya no se cortan entre los dos.
// ⏸️ YA NO PASA SOLO (13/10/2026). Pasaba cada 15 segundos (Dlx, 30/09: «después de 15 segundos»); con el Inicio
// hecho lobby (Dlx: «hacé lo que consideres mejor»), lo de arriba se queda quieto en lo más importante y se pasa con
// las flechas o las pestañas: algo que se mueve solo mientras leés es de lo que más confunde a quien llega.
export function Hero({ liga, vivoL, children, solo }) {
  // las reacciones y el comentario del campeón (los mismos de Lo último)
  const A = useAplausos();
  useComentarios();
  const P = usePase(typeof window !== 'undefined' && !!window.DC);
  const mo = momentos(liga, vivoL, { A, P }).filter((m) => !solo || solo.includes(m.tipo));
  // ⚠️ el momento que se mira se sigue por su TIPO, no por su lugar: si empieza un evento en vivo, el suyo entra
  // adelante y corría a todos un lugar, y lo que estabas leyendo cambiaba solo (revisión del 01/10/2026)
  const [tipo, setTipo] = useState(null);
  const quieto = useRef(false);
  const x0 = useRef(null);
  const n = mo.length;
  // cada momento se sigue por su clave: dos en vivo a la vez son dos momentos (`clave`), con el mismo `tipo`
  const idDe = (m) => m.clave || m.tipo;
  const j = Math.max(0, mo.findIndex((m) => idDe(m) === tipo));
  const ver = (k) => setTipo(idDe(mo[((k % n) + n) % n]));
  // ⏩ PASA SOLO OTRA VEZ (Dlx, 14/11/2026: «que se cambie automáticamente, que eso siga»; desde el 13/10 estaba quieto).
  // Cada 8 s: la barrita de la pestaña es el reloj, y al terminar pasa al siguiente. Se frena con el mouse o el foco
  // adentro, con un video abierto y fuera de la vista; con «Menos animaciones» o el movimiento reducido no corre
  const [pausa, setPausa] = useState(false);
  const [enVideo, setEnVideo] = useState(false);
  // fuera de la vista, en el estado y no a mano en la clase: React reescribía la clase al cambiar `pausa` y borraba la
  // marca, y el escenario seguía pasando solo sin que nadie lo mirara (revisión del 16/11)
  const [fuera, setFuera] = useState(false);
  const sec = useRef(null);
  useEffect(() => {
    const f = (e) => setEnVideo(!!e.detail);
    window.addEventListener('lg:video-abierto', f);
    return () => window.removeEventListener('lg:video-abierto', f);
  }, []);
  useEffect(() => {
    const el = sec.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([e]) => setFuera(!e.isIntersecting), { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, [n > 0]);
  if (!n) return children ? <div className="escena hero-ini" data-tuto="hoy" style={fondoDe(liga, null)}>{children}</div> : null;
  const m0 = mo[j];
  const cuerpo = (m) => {
    if (m.lay === 'B') return <><div className="es-gig" aria-hidden="true">{m.gig}</div><div className="mo-txt">{m.txt}</div><div className="mo-vis">{m.vis}</div></>;
    if (m.lay === 'C') {
      return (
        <><div className="es-grande"><div className="mo-txt">{m.txt}</div><div className="mo-vis">{m.vis}</div></div>
          <div className="es-otros">{(m.otros || []).map((o, i) => {
            const adentro = <><img alt="" src={liga.logo(o.sv)} /><span><span className="tag vivo-late">EN VIVO · {siglaDe(o.sv)}</span><b>{o._n}</b><small>{o._ir ? 'Ver la llave' : 'En Discord'}</small></span></>;
            const st = escenaDe(o.sv) ? { backgroundImage: 'url("' + escenaDe(o.sv) + '")' } : undefined;
            return o._ir ? <button key={i} type="button" className="es-otro" style={st} onClick={o._ir}>{adentro}</button>
              : <a key={i} className="es-otro" style={st} href={o._href || '#/eventos'} target={o._href ? '_blank' : undefined} rel="noopener noreferrer">{adentro}</a>;
          })}</div></>
      );
    }
    return <><div className="mo-txt">{m.txt}</div><div className="mo-vis">{m.vis}</div></>;
  };
  return (
    <div className={'escena hero-ini es2' + (escenaDe(m0.esc || m0.sv) ? ' es-sv-fondo' : '')} data-tuto="hoy" style={fondoDe(liga, m0)}>
      <section ref={sec} className={'hero carrusel' + (pausa || enVideo ? ' quieto' : '') + (fuera ? ' fuera' : '')} id="envivo" aria-roledescription="carrusel" aria-label="Lo de ahora"
        onPointerEnter={(e) => { if (e.pointerType === 'mouse') setPausa(true); }}
        onFocus={() => setPausa(true)}
        onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setPausa(false); }}
        onPointerDown={(e) => { if (e.pointerType === 'touch') return; x0.current = e.clientX; quieto.current = true; }}
        onPointerLeave={(e) => { if (e.pointerType === 'mouse') setPausa(false); if (e.pointerType === 'touch') return; x0.current = null; quieto.current = false; }}
        onPointerUp={(e) => {
          if (e.pointerType === 'touch') return;
          if (x0.current !== null && Math.abs(e.clientX - x0.current) > 40 && !e.target.closest('.cm-wrap')) ver(j + (e.clientX < x0.current ? 1 : -1));
          x0.current = null; quieto.current = false;
        }}
        // 📱 EN EL CELULAR, CON EL DEDO (Dlx, 14/11/2026, al remake del celular: «Haz todo»): cuenta sólo un gesto de
        // costado (más ancho que alto), así bajar por la página no cambia el momento
        onTouchStart={(e) => { const t = e.touches[0]; x0.current = t ? [t.clientX, t.clientY] : null; quieto.current = true; }}
        onTouchEnd={(e) => {
          const t = e.changedTouches[0]; const a = x0.current;
          // ⚠️ no en lo que se desliza solo: la tira de momentos y «los otros» en vivo (antes, deslizar la tira para ver el
          // de más allá también cambiaba de momento; revisión del 16/11)
          if (t && Array.isArray(a) && !e.target.closest('.cm-wrap, .es-tira, .mo-tabs, .es-otros')) {
            const dx = t.clientX - a[0]; const dy = t.clientY - a[1];
            if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) ver(j + (dx < 0 ? 1 : -1));
          }
          x0.current = null; quieto.current = false;
        }}
        onTouchCancel={() => { x0.current = null; quieto.current = false; }}>
        {/* todos en la misma celda, uno encima del otro: el escenario mide lo del más alto y no salta al cambiar */}
        <div className="hero-in">
          {mo.map((m, k) => (
            <article key={idDe(m)} className={'mo mo-' + m.tipo + ' lay-' + (m.lay || 'A') + (k === j ? ' on' : '')} aria-hidden={k !== j}>{cuerpo(m)}</article>
          ))}
        </div>
        {n > 1 ? <>
          <button type="button" className="mo-fl izq" aria-label="Momento anterior" onClick={() => ver(j - 1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4 L7 12 L15 20" /></svg></button>
          <button type="button" className="mo-fl der" aria-label="Momento siguiente" onClick={() => ver(j + 1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4 L17 12 L9 20" /></svg></button>
        </> : null}
        {/* 🎞️ la tira de momentos (de «Hero Carousel»): la escena chiquita, el logo, qué es y cuándo; el que miras, más ancho */}
        <nav className="mo-tabs es-tira" data-tuto="hoy-tira" aria-label="Momentos">
          {mo.map((m, k) => {
            const e0 = escenaDe(m.esc || m.sv);
            return (
              <button type="button" key={idDe(m)} className={(k === j ? 'on' : '') + (m.tipo === 'vivo' ? ' vivo' : '')} onClick={() => ver(k)}
                style={e0 ? { backgroundImage: 'url("' + e0 + '")' } : undefined} aria-current={k === j ? 'true' : undefined}>
                <img alt="" src={m.sv ? liga.logo(m.sv) : '/ul.png'} />
                <span><b>{m.et}</b>{m.hora ? <small>{tiraCorta(m.hora)}</small> : null}</span>
                {/* 🔴 SÓLO SI DE VERDAD DURÓ (16/11/2026, Trelok y Dlx: «se mueve muy rápido y sola», «pasa en algunos
                    dispositivos pero en otros no»): con «reducir movimiento» del sistema, la regla general acorta toda
                    animación a 0,01 ms y la que apagaba este reloj perdía por especificidad, así que terminaba al instante
                    y pasaba al siguiente sin parar (medido: 33 cambios en 4 s). Un final de menos de 1 s no es el reloj */}
                {k === j && n > 1 ? <i key={idDe(m)} className="es-reloj" style={{ animationDuration: (m.peso || 50) >= 80 ? '12s' : '8s' }}
                  onAnimationEnd={(e) => { if (e.elapsedTime >= 1) ver(j + 1); }} /> : null}
              </button>
            );
          })}
        </nav>
      </section>
      {children}
    </div>
  );
}

// 🧪 LA VISTA DE PRUEBA DEL ESCENARIO (`?prev=escenario`; Dlx, 14/11/2026, a las mejoras: «todas»): cada titular y cada forma
// que hoy no se dio, armados con gente de verdad de la tabla y llaves inventadas, para verlos antes de que pasen. Sólo en el
// navegador que abrió el link; `?noprev=escenario` la apaga
export function EscenarioPrueba({ liga }) {
  const vs = useMemo(() => variantesPrueba(liga), [liga]);
  return (
    <section className="es-prueba" aria-label="Prueba del escenario">
      <p className="es-prueba-h">🧪 Prueba del escenario · cada caso con gente de verdad y llaves inventadas · <a href="?noprev=escenario">quitar</a></p>
      {vs.map(([t, L, solo]) => <div key={t}><p className="es-prueba-t">{t}</p><Hero liga={L} vivoL={null} solo={solo} /></div>)}
    </section>
  );
}
function variantesPrueba(liga) {
  const T = (liga.d.tabla || []).filter((t) => t.k && (t.c || []).includes('temporada'));
  if (T.length < 12) return [];
  const H = 3600000;
  const hace = (h) => new Date(liga.ahora.getTime() - h * H).toISOString();
  const por = (pos) => T.find((t) => t.pos >= pos) || T[T.length - 1];
  const top = por(3), bajo = por(45), medio = por(12), otro = por(20), debut = T.find((t) => Number(t.oro) === 1) || por(30);
  const fechas = new Map();
  const llave = (n, nombre, sv, camp, rival, h, part = 16) => {
    const ll = { n, nombre, sv, participantes: part, dia: hace(h).slice(0, 10), rondas: [
      { r: 'Cuartos', b: [[[camp.n, por(60).n], camp.n, '', []]] },
      { r: 'Semifinales', b: [[[camp.n, por(25).n], camp.n, '', []]] },
      { r: 'Final', b: [[[camp.n, rival.n], camp.n, '', []]] }],
      tabla: [[camp.n, 'Campeón', 10000], [rival.n, 'Subcampeón', 7500]] };
    fechas.set(ll, hace(h));
    return ll;
  };
  const v = (over) => {
    const x = Object.create(liga);
    const lls = over.lls || [];
    Object.assign(x, { yo: null, sigue: [], vivo: () => [], luego: () => [], fechasHoy: () => [], muroLimpio: () => [],
      llaves: () => lls, llavesPorFecha: () => lls, fechaLlave: (ll) => fechas.get(ll) || liga.fechaLlave(ll), buscado: () => null }, over);
    x.d = Object.assign({}, liga.d, { mw: {}, feed: [], novedades: [] }, over.d || {});
    return x;
  };
  const sv = (f) => f.sv || 'FFA';
  const out = [];
  out.push(['Batacazo: el #' + bajo.pos + ' le gana la final al #' + top.pos, v({ lls: [llave(99001, 'Prueba · batacazo', sv(bajo), bajo, top, 10)] }), ['llave']]);
  out.push(['Tres títulos en una semana', v({ lls: [llave(99002, 'Prueba · tercera', sv(medio), medio, otro, 10), llave(99003, 'Prueba · segunda', sv(medio), medio, otro, 60), llave(99004, 'Prueba · primera', sv(medio), medio, otro, 110)] }), ['llave']]);
  out.push(['Primer título', v({ lls: [llave(99005, 'Prueba · debut', sv(debut), debut, por(debut.pos + 2), 10)] }), ['llave']]);
  out.push(['Llave grande (34)', v({ lls: [llave(99006, 'Prueba · la grande', sv(otro), otro, por(otro.pos + 1), 10, 34)] }), ['llave']]);
  out.push(['Letra alta (SS)', v({ muroLimpio: () => [{ tipo: 'rango', rg: 'SS', primero: false, quien: [top.n], ks: [top.k], t: hace(2), id: '' }] }), ['rangoalto']]);
  out.push(['Caza de recién', v({ muroLimpio: () => [{ tipo: 'caza', quien: [medio.n], ks: [medio.k], a: top.n, cat: 'El Imparable', ev: 'Prueba', sv: 'SR', pts: 9500, t: hace(3), id: '' }],
    d: { mw: Object.assign({}, liga.d.mw || {}) } }), ['caza']]);
  const mw = liga.d.mw || {};
  if ((mw.b || []).length) {
    out.push(['¡Nuevos buscados! (primeros días)', v({ d: { mw: Object.assign({}, mw, { ini: hace(10) }) } }), ['sebusca']]);
    out.push(['¡Último día!', v({ d: { mw: Object.assign({}, mw, { fin: new Date(liga.ahora.getTime() + 6 * H).toISOString() }) } }), ['sebusca']]);
  }
  // en vivo: una llave a medio jugar, con la batalla de ahora y la que sigue
  const enJuego = (id, nombre, sv0, a, b, c, d) => ({ id, nombre, rondas: [
    { r: 'Cuartos', b: [[[a.n, por(70).n], a.n, '', []], [[b.n, por(71).n], b.n, '', []], [[c.n, por(72).n], '', '', []], [[d.n, por(73).n], '', '', []]] }] });
  const ev = (nombre, sv0, L) => ({ nombre, sv: sv0, cuando: hace(0.5), modalidad: '1v1', _L: L });
  const e1 = ev('Prueba · en vivo', sv(top), enJuego('p1', 'Prueba · en vivo', sv(top), top, medio, otro, bajo));
  const e2 = ev('Prueba · otro en vivo', 'SR', enJuego('p2', 'Prueba · otro en vivo', 'SR', medio, otro, top, debut));
  out.push(['En vivo, cara a cara', v({ vivo: () => [e1] }), ['vivo']]);
  out.push(['Dos en vivo a la vez (forma C)', v({ vivo: () => [e1, e2] }), ['vivo']]);
  const yo = medio;
  const tuya = llave(99007, 'Prueba · tu evento', sv(yo), otro, yo, 20);
  out.push(['Tu evento (si competiste)', v({ yo, lls: [tuya], semanaDe: () => [[tuya, 'Subcampeón', 7500]] }), ['tuevento']]);
  const prox = (h, nombre) => ({ nombre, sv: 'SR', cuando: new Date(liga.ahora.getTime() + h * H).toISOString(), modalidad: '1v1', cupos: '16' });
  // ⚠️ la misma lista siempre: el escenario saca el del botón grande comparando el objeto (`eventoDelBoton()`)
  const proxs = [prox(1, 'Prueba · el del botón'), prox(2.5, 'Prueba · el dorado')];
  out.push(['El próximo, dorado', v({ luego: () => proxs, esDorado: () => true }), ['prox']]);
  // 📺 los que faltaban para ver «cada caso» (Dlx, 15/11/2026: «asegúrate en que cada caso esté así… no sólo en celular sino en pc»)
  const nov = (liga.d.novedades || []).length ? liga.d.novedades
    : [{ t: hace(30), tit: 'Prueba · un anuncio de la Liga', tx: 'El texto del anuncio, para ver cómo queda en el escenario.', link: '' }];
  out.push(['La Liga (un anuncio)', v({ d: { novedades: nov } }), ['liga']]);
  out.push(['El último video', v({ d: { feed: [{ tipo: 'youtube', vid: 'NWO5AIKRzHw', tit: 'Prueba · el último video de la Liga', canal: 'Under Legends',
    t: hace(20), link: 'https://www.youtube.com/watch?v=NWO5AIKRzHw' }] } }), ['video']]);
  out.push(['De los que sigues', v({ sigue: [top.k], muroLimpio: () => [{ tipo: 'campeon', quien: [top.n], ks: [top.k], ev: 'Prueba · seguido',
    sv: sv(top), ll: 99008, t: hace(30), id: '' }] }), ['seguis']]);
  out.push(['La fecha de hoy de una liga', v({ fechasHoy: () => [{ L: { id: 'prueba', n: 'Prueba · la liga', sv: sv(top),
    tabla: [[top.n, 5, 4, 12], [medio.n, 5, 3, 9], [otro.n, 5, 2, 6]] }, j: 3, t: '', n: 2, juega: true, link: '' }] }), ['ligahoy']]);
  out.push(['En vivo, sin llave todavía', v({ vivo: () => [ev('Prueba · sin llave', 'SR', null)] }), ['vivo']]);
  const tri = { id: 'p3', nombre: 'Prueba · de a tres', rondas: [{ r: 'Cuartos', b: [[[top.n, medio.n, otro.n], '', '', []], [[bajo.n, debut.n, por(30).n], '', '', []]] }] };
  out.push(['En vivo, una batalla de a tres', v({ vivo: () => [ev('Prueba · de a tres', sv(top), tri)] }), ['vivo']]);
  // 📏 una llave grande que no se juega en orden (como «QUE RAPEEN 17», 15/11/2026: octavos de cinco): no tiene llave corta y
  // va con tope. Sin tope, el momento medía más de 1.700 px en el celular y dejaba un hueco en todos los demás
  const N = (i) => (T[i % T.length] || T[0]).n;
  const grupos = [0, 1, 2, 3, 4, 5, 6, 7].map((g) => [[N(g * 5), N(g * 5 + 1), N(g * 5 + 2), N(g * 5 + 3), N(g * 5 + 4)], [0, 1, 3].includes(g) ? N(g * 5) : '', '', []]);
  const enDesorden = { id: 'p4', nombre: 'Prueba · la grande fuera de orden', rondas: [{ r: 'Octavos', b: grupos },
    { r: 'Cuartos', b: [[[N(0), N(5)], '', '', []], [[N(15)], '', '', []]] }] };
  out.push(['En vivo, una llave grande fuera de orden', v({ vivo: () => [ev('Prueba · la grande fuera de orden', sv(top), enDesorden)] }), ['vivo']]);
  return out;
}

// ── instalar la página como app (Dlx, 01/10/2026: «ok…», la C). En Android, cuando Chrome dice que se puede
// (`beforeinstallprompt`, que se guarda en index.html antes de que monte esto); en el iPhone no hay botón posible y va
// cómo se hace a mano —y ahí instalarla es lo que habilita los avisos—. Una vez: con la ✕ no vuelve (`lg:instalar`)
// 💻 Y TAMBIÉN EN LA COMPU (29/11/2026, con el Tesoro): hasta acá era sólo en pantallas táctiles. Ahora sale donde el
// navegador dice que se puede instalar (`beforeinstallprompt`: Chrome y Edge en la compu también lo avisan); sin ese
// aviso, sólo en el iPhone, como antes. La ✕ vale igual en los dos, así que no insiste
// 🐉 Y PROMOCIONA EL TESORO DEL DRAGÓN (Dlx, 20/11/2026: «promocionar eso de la app… ganarán algo grande, un cofre
// legendario», y «Tesoro del Dragón por las dos»): la app instalada y la campana prendida, uno por cuenta. Lo da el
// objeto (`appTesoro()` en bot/avisos.js) cuando lo pide la campana desde la app (`premioApp()` en campana.js)
export function Instalar() {
  const [ev, setEv] = useState(() => window.__instalar || null);
  const [no, setNo] = useState(() => { try { return localStorage.getItem('lg:instalar') === 'no'; } catch (e) { return false; } });
  const [noC, setNoC] = useState(() => { try { return localStorage.getItem('lg:instalar-campana') === 'no'; } catch (e) { return false; } });
  const camp = useCampana();
  useEffect(() => {
    const f = () => setEv(window.__instalar || null);
    window.addEventListener('lg:instalar', f);
    return () => window.removeEventListener('lg:instalar', f);
  }, []);
  const mm = (q) => !!(window.matchMedia && window.matchMedia(q).matches);
  const app = mm('(display-mode: standalone)') || navigator.standalone === true;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  // 🔔 YA INSTALADA, FALTA LA OTRA MITAD: la campana. Con su propia ✕ (`lg:instalar-campana`), y nunca a quien ya la
  // tiene prendida o ya cobró
  if (app) {
    if (noC || !camp || camp.activa || camp.tesoro || !(camp.soporta || camp.ios)) return null;
    const cerrarC = () => { setNoC(true); try { localStorage.setItem('lg:instalar-campana', 'no'); } catch (e) { /* igual */ } };
    return (
      <aside className="instalar" aria-label="Prender la campana de avisos">
        <img alt="" src="/ul-192.png" />
        <span className="inst-tx"><b>Te falta la campana</b>
          <small>Prende los avisos en la app y te llevas un Tesoro del Dragón.</small></span>
        <a className="btn verde chico" href="#/avisos">Prender</a>
        <button type="button" className="btn-ico inst-x" aria-label="No mostrar más" onClick={cerrarC}><Ico n="cerrar" t={18} /></button>
      </aside>
    );
  }
  if (no || (!ev && !ios)) return null;
  const tactil = mm('(pointer: coarse)');
  const cerrar = () => { setNo(true); try { localStorage.setItem('lg:instalar', 'no'); } catch (e) { /* igual */ } };
  const instalar = async () => {
    const e = ev;
    window.__instalar = null;
    setEv(null);
    try { e.prompt(); const r = await e.userChoice; if (r && r.outcome === 'accepted') cerrar(); } catch (err) { /* el navegador no quiso */ }
  };
  return (
    <aside className="instalar" aria-label="Instalar la página como app">
      <img alt="" src="/ul-192.png" />
      {/* «Instálala», con tú (18/11/2026: decía «Instalala», el imperativo del vos; NOVEDADES 3.81) */}
      <span className="inst-tx"><b>{tactil || ios ? 'La Liga en tu celular' : 'La Liga como app'}</b>
        <small>{ev ? 'Instálala como app y prende la campana de avisos: te llevas un Tesoro del Dragón.'
          : 'En el iPhone se instala desde Safari. Instálala y prende la campana de avisos: te llevas un Tesoro del Dragón.'}</small></span>
      {ev ? <button type="button" className="btn verde chico" onClick={instalar}>{tactil || ios ? 'Instalar' : 'Instalar en la PC'}</button>
        // los pasos, con un dibujo por paso, viven en Ajustes (Dlx, 01/10/2026: «sé más específico»)
        : <a className="btn verde chico" href="#/cuenta/instalar">Ver cómo</a>}
      <button type="button" className="btn-ico inst-x" aria-label="No mostrar más" onClick={cerrar}><Ico n="cerrar" t={18} /></button>
    </aside>
  );
}

// ── Esta semana: la Tira (Dlx, 29/09 ~7 PM: «me gusta 3»). La votación del ×2 se mudó a Encuestas (30/09) ──
export function Tira({ liga }) {
  const m = liga.d.mult || {};
  const xs = m.sv || {};
  const svs = Object.keys(xs).sort((a, b) => (xs[b] - xs[a]) || (a < b ? -1 : 1));
  if (!svs.length) return null;
  const g = liga.doradoVigente();
  const nov = (liga.d.novedades || []).find((x) => /lunes de la liga/i.test(x.tit || ''));
  return (
    <section className="tira-s" id="semana" aria-label="Esta semana">
      <div className="ts-cab"><b className="ts-t">ESTA SEMANA</b>
        {nov && nov.link ? <a className="ts-a" href={nov.link} target="_blank" rel="noopener noreferrer">Lunes de la Liga <Ico n="flecha" t={14} /></a> : null}
      </div>
      {/* 🎞️ UNA TIRA QUE CORRE (Dlx, 12/11/2026: «la fila esa que dice esta semana se veía bien cuando había pocos
          servidores pero ahora que son varios…», y a las opciones, «me gusta una tira que corre… queda más visual»). Del
          más alto al más bajo, dos veces seguidas para que la vuelta no se note (la segunda, escondida para el lector de
          pantalla y el teclado). Se frena al pasar el mouse o con el foco adentro; con «Menos animaciones» o el
          movimiento reducido del teléfono, quieta y se desliza a mano.
          🐢 6 s por servidor (Dlx, 16/11/2026: «se mueve rapidísimo»): con 3 s eran ~55 px por segundo —14 servidores,
          2.300 px en 42 s—; ahora ~27, la mitad. Por servidor y no fijo, para que la velocidad no cambie con cuántos son */}
      <div className="ts-corre" style={{ '--ts-dur': Math.max(36, svs.length * 6) + 's' }}>
        <ul className="ts-l ts-pista">
          {[0, 1].map((vuelta) => svs.map((sv) => {
            const x = xs[sv];
            return <li key={vuelta + sv} className={(x > 1 ? 'sube' : (x < 1 ? 'baja' : '')) + (vuelta ? ' ts-eco' : '')} aria-hidden={vuelta ? 'true' : undefined}>
              <a className="ts-sv" href={'#/sv/' + siglaDe(sv)} aria-label={'Perfil de ' + siglaDe(sv)} tabIndex={vuelta ? -1 : undefined}>
                <span className="ts-id"><img alt="" src={liga.logo(sv)} /><b>{siglaDe(sv)}</b></span><span className="ts-x">{mult(x)}</span></a></li>;
          }))}
        </ul>
      </div>
      {g ? <p className="ts-dor"><b>DORADO ×3</b><span>{limpio(g.n)} · {siglaDe(g.sv)} · {utc(g.t) <= liga.ahora ? 'se disputa ahora' : liga.dia(g.t)}</span></p> : null}
    </section>
  );
}

// ── IR A: una barra negra pegada arriba que aparece cuando pasaste el escenario ─────────────────────
const SECCIONES = [['envivo', 'Ahora'], ['semana', 'Esta semana'], ['fechas', 'Fechas'], ['sebusca', 'Se busca'],
  ['noticias', 'Lo último'], ['encuestas', 'Encuestas'], ['raperos', 'Los que mandan'], ['panel', 'Misiones'], ['merch', 'La ropa'],
  ['numeros', 'La Liga']];

// 🔔 IR A, CON EL ESTILO DE LA CAMPANA (Dlx, 15/11/2026: «cuando uno arrastra hacia abajo aparece como un menú de opciones
// arriba y la flechita para irte arriba, ¿puedes mejorar eso también al estilo de notificaciones?»). En la compu, las
// secciones como los filtros de la campana (con su ícono) y una línea magenta abajo que dice cuánto bajaste. En el
// celular, en vez del selector del sistema, «Estás en …» abre un panel como el de las notificaciones: cada sección con
// su ícono y qué tiene, la de ahora marcada, y «Volver arriba» al pie
const IR_INFO = {
  envivo: ['🔴', 'El escenario: lo que pasa ahora'], semana: ['📈', 'Cuánto vale cada servidor esta semana'],
  fechas: ['🗓️', 'Lo que viene y lo que terminó'], sebusca: ['🎯', 'Los buscados y lo que vale cada uno'],
  noticias: ['📰', 'Cartas, logros y lo que pasa en la Liga'], encuestas: ['🗳️', 'Lo que se vota y tus eventos'],
  raperos: ['👑', 'Los cinco primeros de cada ranking'], panel: ['🎟️', 'Tus misiones y tu Pase'],
  merch: ['👕', 'La ropa de Under Legends'], numeros: ['📊', 'La Liga en números'],
};
export function IrA({ raiz }) {
  const barra = useRef(null);
  const caja = useRef(null);
  const prog = useRef(null);
  const [ver, setVer] = useState(false);
  const [act, setAct] = useState('envivo');
  const [abierto, setAbierto] = useState(false);
  const fijo = useRef(0);
  // qué secciones hay se mira en la página, después de dibujarla: una que se apaga por no tener datos no va. La de
  // las encuestas se llama como su título («Encuestas» o «Tus eventos», si no hay ninguna abierta)
  const [hay, setHay] = useState(SECCIONES);
  useEffect(() => {
    const r = raiz.current;
    if (!r) return;
    const nuevo = SECCIONES.filter(([id]) => r.querySelector('#' + id)).map(([id, n]) => {
      const h = id === 'encuestas' ? r.querySelector('#encuestas > .sec-t h2') : null;
      return [id, h ? h.textContent : n];
    });
    if (JSON.stringify(nuevo) !== JSON.stringify(hay)) setHay(nuevo);
  });
  useEffect(() => {
    // la línea de abajo se mueve directo, sin pasar por React (una vez por cuadro de scroll)
    const mostrar = () => {
      if (barra.current) setVer(barra.current.getBoundingClientRect().top <= 1);
      const d = document.documentElement;
      const h = d.scrollHeight - window.innerHeight;
      if (prog.current) prog.current.style.width = (h > 0 ? Math.min(100, Math.max(0, (100 * (window.scrollY || d.scrollTop)) / h)) : 0) + '%';
    };
    window.addEventListener('scroll', mostrar, { passive: true });
    mostrar();
    let io = null;
    if ('IntersectionObserver' in window && raiz.current) {
      io = new IntersectionObserver((es) => {
        if (Date.now() < fijo.current) return;
        es.forEach((e) => { if (e.isIntersecting) setAct(e.target.id); });
      }, { rootMargin: '-60px 0px -70% 0px' });
      SECCIONES.forEach(([id]) => { const s0 = raiz.current.querySelector('#' + id); if (s0) io.observe(s0); });
    }
    return () => { window.removeEventListener('scroll', mostrar); if (io) io.disconnect(); };
    // 🔴 con [raiz] solo, una sección que aparece después de montar —Lo último llega con el muro— no se miraba
    // nunca, y IR A no la marcaba al pasar (revisión del 30/09/2026)
  }, [raiz, hay.map((h) => h[0]).join()]);
  // el panel se cierra al tocar afuera, con Escape y cuando la barra se esconde (volviste arriba del todo)
  useEffect(() => {
    if (!abierto) return undefined;
    const fuera = (e) => { const p0 = e.composedPath ? e.composedPath() : []; if (caja.current && !p0.includes(caja.current)) setAbierto(false); };
    const esc = (e) => { if (e.key === 'Escape') setAbierto(false); };
    document.addEventListener('pointerdown', fuera, true);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', fuera, true); document.removeEventListener('keydown', esc); };
  }, [abierto]);
  useEffect(() => { if (!ver) setAbierto(false); }, [ver]);
  const ir = (id) => {
    setAbierto(false);
    const s0 = raiz.current && raiz.current.querySelector('#' + id);
    if (s0) { fijo.current = Date.now() + 900; s0.scrollIntoView({ behavior: 'smooth', block: 'start' }); setAct(id); }
    // sin momentos no hay escenario al que volver: «volver arriba» igual vuelve
    else if (id === 'envivo') window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const nomAct = (hay.find(([id]) => id === act) || hay[0] || ['', ''])[1];
  const ico = (id) => (IR_INFO[id] || ['•'])[0];
  return (
    <nav className={'ir-a' + (ver ? ' ver' : '') + (abierto ? ' abierto' : '')} aria-label="Ir a" ref={barra}>
      <div className="ir-in" ref={caja}>
        <span className="ir-t">IR A</span>
        <span className="ir-l">{hay.map(([id, n]) => (
          <a key={id} href={'#' + id} className={'ir-ch' + (act === id ? ' on' : '')} aria-current={act === id ? 'location' : undefined}
            onClick={(e) => { e.preventDefault(); ir(id); }}><span aria-hidden="true">{ico(id)}</span>{n}</a>
        ))}</span>
        <button type="button" className="ir-b" aria-expanded={abierto} aria-haspopup="true" onClick={() => setAbierto((v) => !v)}>
          <span className="ir-b-i" aria-hidden="true">{ico(act)}</span>
          <span className="ir-b-t"><small>Estás en</small><b>{nomAct}</b></span>
          <span className="ir-b-c" aria-hidden="true"><Chevron /></span>
        </button>
        <a className="ir-arr" href="#envivo" aria-label="Volver arriba" title="Volver arriba" onClick={(e) => { e.preventDefault(); ir('envivo'); }}><Ico n="flecha" t={16} /></a>
        <span className="ir-prog" aria-hidden="true"><i ref={prog} /></span>
        {abierto ? (
          <div className="ir-p" role="menu" aria-label="Secciones del Inicio">
            <div className="ir-p-h"><b>Ir a</b><small>{hay.length} secciones del Inicio</small></div>
            <ul>{hay.map(([id, n]) => (
              <li key={id}>
                <button type="button" role="menuitem" className={'ir-f' + (act === id ? ' on' : '')} onClick={() => ir(id)}>
                  <span className="ir-f-i" aria-hidden="true">{ico(id)}</span>
                  <span className="ir-f-t"><b>{n}</b><small>{(IR_INFO[id] || ['', ''])[1]}</small></span>
                  {act === id ? <em>AQUÍ</em> : null}
                </button>
              </li>
            ))}</ul>
            <button type="button" className="ir-p-pie" onClick={() => ir('envivo')}><span>Volver arriba</span><b>↑</b></button>
          </div>
        ) : null}
      </div>
    </nav>
  );
}
