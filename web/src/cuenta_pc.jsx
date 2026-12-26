// 🖥️ TU CUENTA EN LA COMPU (17/11/2026, la B de la maqueta Rsok68VBzdTCvZXGX6grH4, v8). Dlx: «en celular está bien…
// en PC es muy incómodo», «me gusta B, pero sólo hazla para computadora… agrega más opciones a la izquierda», «Tus
// paneles que esté arriba… que cada bloque tenga todo lo necesario», «me gusta eso de buscar en tu cuenta» y «publícalo».
//   · un MENÚ FIJO a la izquierda, por grupos: Tus paneles (sólo a quien los tiene), Lo tuyo (con Tu cuenta, la app y
//     la ayuda, desde la 6.09), Tú y Tu gente. Antes también «Tu cuenta» y «La
//     app y ayuda, con un buscador arriba y Salir abajo
//   · cada página con la MISMA CABECERA (el grupo, el nombre, una línea y «Ver mi perfil público»): lo propio baja al cuerpo
//   · las páginas se arman con las cajas de siempre (`Parte` de cuenta.jsx): no hay dos versiones de un mismo ajuste
//   · el celular sigue con la página de antes (Dlx: «me gusta cómo se ve en celular»)
//   · los links de antes (`#/cuenta/algo-mal`, `#/cuenta/hora`…) abren la página nueva que los tiene y bajan hasta su caja
import { useEffect, useMemo, useRef, useState } from 'react';
import { limpio, num } from './liga.js';
import { Cara, Ico, accion, useCampana, usePerfiles } from './piezas.jsx';
import { CaraDc } from './arriba.jsx';
import { crewDe } from './crews.js';
import { useRacha } from './racha.js';
import { useFondos } from './fondos.js';
import { Parte, RachaNivel } from './cuenta.jsx';
import { usePerfilExtra } from './perfil_extra.js';

const W = window;
const leer = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };

// las páginas: [id, grupo, nombre, ícono, las partes que junta (las cajas de `Parte`)]
// 🧭 TÚ ARRIBA, LOS AJUSTES ABAJO (02/12/2026, Dlx: «en Mi cuenta, lo tuyo arriba y la configuración abajo… junta lo de "tú"
// que está repartido, que no se repita»). Eran «Lo tuyo» (con la app, la privacidad y la ayuda adentro) y «Tú» aparte, y tu
// perfil salía dos veces («Tu perfil» y «Mi perfil público»). Ahora: Tú (tu cuenta, tu perfil y tus cosas) · Tu gente ·
// Ajustes (los temas, la app, la privacidad y la ayuda). Tu perfil público es tu cara, arriba del menú
const PAGINAS = [
  ['resumen', 'Tú', 'Tu cuenta', 'yo', []],
  ['perfil', 'Tú', 'Tu perfil', 'perfil', ['perfil']],
  ['estilo', 'Tú', 'Tu estilo', 'micro', ['estilo']],
  ['fondos', 'Tú', 'Tus fondos', 'imagen', ['fondo']],
  ['temas', 'Ajustes', 'Tus temas', 'tema', ['apariencia']],
  // 👥 TU GENTE, UNA SOLA PÁGINA (18/11/2026, Dlx: «Yes, merge them»). Tu crew, Tu servidor y Siguiendo eran tres
  // páginas cortas al lado de un menú más alto, y debajo quedaba blanco (1.016×528 en Tu crew, medido con sesión a 1333).
  // En el menú siguen las tres (`MENU_GENTE`): cada una abre esta página y baja hasta su caja si no se ve
  ['gente', 'Tu gente', 'Tu gente', 'crews', ['crew', 'servidor', 'siguiendo']],
  ['app', 'Ajustes', 'La app', 'reloj', ['hora', 'avisos', 'accesibilidad', 'instalar']],
  ['privacidad', 'Ajustes', 'Privacidad y datos', 'candado', ['privacidad']],
  ['ayuda', 'Ajustes', 'Soporte y ayuda', 'soporte', ['algo-mal', 'introduccion', 'guia', 'novedades', 'legal']],
];
// los nombres de cada parte cuando van juntas en una página (cada una con su título)
const NOMBRE_PARTE = { hora: 'Hora y zona', avisos: 'Avisos de eventos', accesibilidad: 'Accesibilidad',
  instalar: 'Instalar la app', 'algo-mal': 'Soporte', introduccion: 'La introducción', guia: 'Guía', novedades: 'Novedades', legal: 'Términos y privacidad',
  crew: 'Tu crew', servidor: 'Tu servidor', siguiendo: 'Siguiendo' };
// las partes que ya traen su título en su caja («Mi crew», «Tu servidor · …», «Sigues a 10»): sin el de la parte encima
const SIN_TITULO = ['crew', 'servidor', 'siguiendo'];
// lo que el menú muestra en «Tu gente»: las tres de antes, cada una a su caja de la misma página
const MENU_GENTE = [['crew', 'crews', 'Tu crew'], ['servidor', 'servidor', 'Tu servidor'], ['siguiendo', 'seguir', 'Siguiendo']];
// 🧱 LAS PÁGINAS DE VARIAS PARTES, EN DOS COLUMNAS PAREJAS (18/11/2026): en la grilla de a dos de antes cada fila medía
// lo que su parte más alta (medido con sesión a 1333 px: 552×736 sin nada abajo de Accesibilidad, 520×336 al lado de
// la Introducción). Repartidas por alto: en La app, Hora y zona (con las zonas de a dos, 505), Avisos y Accesibilidad
// contra Instalar (850): 931 contra 850; en Ayuda, Algo está mal (498) y la Guía contra las otras tres: 707 contra 587
// ♿ (29/11/2026) Accesibilidad creció de dos cajas a cuatro (Letra y Colores, ~+300 px): con Hora y zona a la izquierda,
// y Avisos baja con Instalar. Estimado con los altos de arriba, SIN medir con sesión: ~1.000 contra ~1.080 (las tres juntas
// a la izquierda habrían dado ~1.230 contra 850)
const COLUMNAS = { app: [['hora', 'accesibilidad'], ['avisos', 'instalar']], ayuda: [['algo-mal', 'guia'], ['introduccion', 'novedades', 'legal']] };
// en Tu gente lo que cambia el alto es a cuántos sigues: con más de tres, la lista de caras (de a dos) va sola a la derecha
// y la crew y el servidor apilados a la izquierda; con tres o menos, las tres cajas miden parecido y van de a tres
const columnasGente = (n) => (n > 3 ? [['crew', 'servidor'], ['siguiendo']] : [['crew'], ['servidor'], ['siguiendo']]);
// las de una parte con varias cajas que van en dos columnas (`cols` de `Parte`); Tu estilo, con tres cajas de alto
// parecido, va de a tres (`cpc-tres`). Siguiendo NO: su lista de caras en media columna medía el doble y al lado
// quedaba 520×568 vacío debajo de los organizadores (medido con la 6.56); apiladas, la lista va de a cinco
const EN_DOS = ['perfil', 'privacidad'];
// 🔗 los links de antes: a qué página van (y bajan hasta su caja)
const DE_ANTES = { cuenta: 'resumen', fondo: 'fondos', apariencia: 'temas', hora: 'app', accesibilidad: 'app', avisos: 'app', instalar: 'app',
  'algo-mal': 'ayuda', introduccion: 'ayuda', guia: 'ayuda', novedades: 'ayuda', legal: 'ayuda', crew: 'gente', servidor: 'gente', siguiendo: 'gente' };
export const paginaPc = (parte) => (PAGINAS.some((p) => p[0] === parte) ? parte : DE_ANTES[parte] || 'resumen');

// 🔎 EL BUSCADOR (de la maqueta, «Buscar en tu cuenta»): palabras que la gente usa → la página y su caja
const PALABRAS = [
  ['tema temas clara noche colores apariencia modo oscuro servidor', 'temas', ''], ['hora zona horario 12 24', 'app', 'hora'],
  ['avisos notificaciones campana eventos', 'app', 'avisos'], ['animaciones accesibilidad movimiento letra grande tamaño daltónico colores contraste sonido sonidos silencio', 'app', 'accesibilidad'],
  ['instalar app pantalla de inicio', 'app', 'instalar'], ['foto avatar imagen cara', 'perfil', ''], ['frase', 'perfil', ''],
  ['redes instagram tiktok youtube', 'perfil', ''], ['videos batallas', 'perfil', ''], ['fondo portada', 'fondos', ''],
  ['estilo de juego tag marco cartas emblemas looks', 'estilo', ''], ['crew invitaciones', 'gente', 'crew'],
  ['servidor representas', 'gente', 'servidor'], ['seguir siguiendo seguidores organizadores', 'gente', 'siguiendo'],
  ['privacidad datos borrar ocultar comentarios dispositivo no publicar mis batallas grabar videos', 'privacidad', ''],
  ['perdí cuenta no soy yo país bandera video soporte ayuda', 'ayuda', 'algo-mal'], ['guía cómo funciona', 'ayuda', 'guia'],
  ['novedades changelog', 'ayuda', 'novedades'], ['introducción bienvenida', 'ayuda', 'introduccion'], ['términos', 'ayuda', 'legal'],
  ['racha nivel xp', 'resumen', ''],
];
const sinTilde = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

function Buscador() {
  const [q, setQ] = useState('');
  const n = sinTilde(q).trim();
  const res = n.length >= 2 ? PALABRAS.filter(([p]) => sinTilde(p).includes(n) || n.split(/\s+/).every((w) => sinTilde(p).includes(w))).slice(0, 5) : [];
  const ir = (pag, sec) => { setQ(''); location.hash = '#/cuenta/' + (sec || pag); };
  return (
    <div className="cpc-busca">
      <label className="cpc-busca-c"><Ico n="buscar" t={16} /><input type="search" value={q} placeholder="Buscar en tu cuenta" aria-label="Buscar en tu cuenta"
        onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && res[0]) ir(res[0][1], res[0][2]); if (e.key === 'Escape') setQ(''); }} /></label>
      {res.length ? (
        <ul className="cpc-busca-r">{res.map(([p, pag, sec]) => {
          const P = PAGINAS.find((x) => x[0] === pag);
          return <li key={p}><button type="button" onClick={() => ir(pag, sec)}><b>{sec && NOMBRE_PARTE[sec] ? NOMBRE_PARTE[sec] : P[2]}</b><small>{P[2]}</small></button></li>;
        })}</ul>
      ) : n.length >= 2 ? <p className="cpc-busca-no">Nada con «{q}».</p> : null}
    </div>
  );
}

/** ✅ «Completa tu cuenta»: lo que ya está y lo que falta, con lo que la página ya sabe (y tu frase, de perfil-extra). */
function useCompleta(liga, dc) {
  const P = usePerfiles();
  const F = useFondos();
  // 🔔 el estado de verdad de la campana (18/11/2026), como en cuenta.jsx: `campana:activada` es una marca que sólo
  // baja Desactivar, así que con el permiso quitado en el navegador seguía dando ✓ Avisos. La marca queda de respaldo
  const camp = useCampana();
  const k = (liga.yo && liga.yo.k) || (dc && dc.clave) || '';
  const p = (P && P.p && k && P.p[k]) || null;
  // 💬 LA FRASE NO VIENE EN /api/perfiles (18/11/2026): vive en el objeto y llega por perfil-extra, como en tu perfil y
  // en FraseEditor. Con `p.fr` sola, quien ya la había escrito veía «Te falta frase» para siempre. Un pedido con memo de
  // 60 s, compartido con el perfil; antes del `return` por el orden de los hooks, y sin cuenta no pide nada
  const ex = usePerfilExtra(dc ? k : '');
  if (!dc || !k) return null;
  return [
    ['verificado', 'Verificado', !!(dc.rapero || dc.clave), '#/cuenta/verificar'],
    ['frase', 'Frase', !!((ex && ex.fr) || (p && p.fr)), '#/cuenta/perfil'],
    ['redes', 'Redes', !!(p && p.redes && p.redes.length), '#/cuenta/perfil'],
    ['avisos', 'Avisos', camp ? !!camp.activa : !!leer('campana:activada', false), '#/cuenta/avisos'],
    ['crew', 'Crew', !!crewDe(k), '#/crews'],
    ['fondo', 'Fondo', !!(F && F[k]), '#/cuenta/fondos'],
  ];
}

function Resumen({ liga, dc }) {
  const R = useRacha(!!dc);
  const yo = liga.yo;
  const C = useCompleta(liga, dc);
  const faltan = C ? C.filter((x) => !x[2]) : [];
  const n = R && R.nivel;
  const tramo = n ? Math.max(1, n.sig - n.base) : 1;
  const crew = crewDe((yo && yo.k) || (dc && dc.clave));
  // ⭐ a cuántos sigues, la lista entera (18/11/2026): `liga.sigue` viene filtrada por las 200 filas de la tabla, y
  // quien seguía a gente de fuera leía «Sigues a 2» con cinco caras en Siguiendo
  const nSigue = (liga.sigueTodos || liga.sigue).length;
  return (
    <>
      {/* 🫥 sin entrar, sin tira (22/11/2026, la revisión visual G6#9): eran 90 px para cuatro «—». Sin dato no hay pieza */}
      {dc ? <div className="cpc-nums">
        <div><b>{yo && yo.pos ? '#' + yo.pos : '—'}</b><small>{yo && yo.pos ? 'de la ' + liga.temp + ' · OVR ' + (yo.ovr || '—') : 'sin puesto todavía'}</small></div>
        {/* sin entrar, «—»: un «0 eventos» le habla a alguien que no se sabe quién es (21/11/2026, G6#14) */}
        <div><b>{yo ? num(yo.ev || 0) : dc ? '0' : '—'}</b><small>{(yo && yo.ev) === 1 ? 'evento esta temporada' : 'eventos esta temporada'}</small></div>
        <div><b>{R && R.racha && R.racha.actual ? R.racha.actual + (R.racha.actual === 1 ? ' día' : ' días') : '—'}</b><small>{R && R.racha ? 'seguidos · tu mejor: ' + (R.racha.maxima || 0) : 'tu racha'}</small></div>
        <div><b>{n ? 'Nivel ' + n.n : '—'}</b><small>{n ? (n.xp - n.base) + ' de ' + tramo + ' para el ' + (n.n + 1) : 'tu nivel'}</small>
          {n ? <i className="cpc-barra"><u style={{ width: Math.min(100, Math.round((100 * (n.xp - n.base)) / tramo)) + '%' }} /></i> : null}</div>
      </div> : null}
      {C && faltan.length ? (
        <div className="cpc-completa" data-tuto="cu-pasos">
          <div><small>Completa tu cuenta · {C.length - faltan.length} de {C.length}</small>
            <h3>{faltan.length === 1 ? 'Te falta ' + faltan[0][1].toLowerCase() : 'Te faltan ' + faltan.length + ': ' + faltan.map((x) => x[1].toLowerCase()).join(', ')}</h3>
            <span className="cpc-chips">{C.map(([id, t, ok, h]) => <a key={id} href={h} className={'cpc-chip' + (ok ? ' ok' : '')}>{ok ? '✓ ' : ''}{t}</a>)}</span></div>
          <a className="btn negro" href={faltan[0][3]}>Completar {faltan[0][1].toLowerCase()}</a>
        </div>
      ) : null}
      <div className="cpc-dos"><RachaNivel dc={dc} liga={liga} /></div>
      <div className="cpc-tres">
        <div className="cpc-parte" data-parte="cuenta"><Parte id="cuenta" liga={liga} dc={dc} /></div>
        <section className="cu-caja"><h3>Tu gente</h3>
          {dc ? <>
            <p className="cu-d">{crew ? 'Tu crew: ' + limpio(crew.c.nombre) + '.' : 'Todavía no estás en una crew.'} Sigues a {nSigue} {nSigue === 1 ? 'rapero' : 'raperos'}.</p>
            <div className="cu-btns"><a className="btn borde2 chico" href="#/cuenta/crew">Tu crew</a><a className="btn borde2 chico" href="#/cuenta/siguiendo">Siguiendo</a></div>
          </> : <p className="cu-d">Entra con Discord para ver tu crew y a quién sigues.</p>}</section>
        <section className="cu-caja"><h3>Soporte y ayuda</h3>
          <p className="cu-d">Si algo está mal (perdiste tu cuenta, tu país, un video que no es tuyo), o para repasar cómo funciona la Liga.</p>
          <div className="cu-btns"><a className="btn borde2 chico" href="#/cuenta/algo-mal">Pedir soporte</a><a className="btn borde2 chico" href="#/cuenta/guia">Guía</a></div></section>
      </div>
    </>
  );
}

// 🚪 POR QUÉ NO ENTRASTE (18/11/2026): si al volver de Discord `/api/cuenta` falló (Discord ocupado, un 401, sin red),
// cuenta.js lo deja en `ENTRAR_ERR` y avisa con `lg:cuentaest`. Antes el menú volvía a «Entrar con Discord» sin decir
// nada. Aparte, para que el aviso no redibuje la página entera (y exportado: el celular lo usa en `Quien` de cuenta.jsx)
export function EntrarError() {
  const [, setN] = useState(0);
  useEffect(() => {
    const f = () => setN((n) => n + 1);
    W.addEventListener('lg:cuentaest', f);
    return () => W.removeEventListener('lg:cuentaest', f);
  }, []);
  return W.ENTRAR_ERR ? <p className="cu-d" role="alert">{W.ENTRAR_ERR}</p> : null;
}

/** La cara de arriba del menú: con clave, el link a tu perfil público */
function Yo({ k, children }) {
  return k ? <a className="cpc-yo" data-tuto="cu-quien" href={'#/r/' + encodeURIComponent(k)}>{children}</a>
    : <div className="cpc-yo" data-tuto="cu-quien">{children}</div>;
}

export function CuentaPC({ liga, dc, parte, tema, onTema, temaSv, onTemaSv, socio, dueno }) {
  const pag = paginaPc(parte || 'resumen');
  const P = PAGINAS.find((x) => x[0] === pag);
  const yo = liga.yo;
  const k = (yo && yo.k) || (dc && dc.clave) || '';
  const R = useRacha(!!dc);
  const caja = useRef(null);
  const crew = crewDe(k);
  // ⭐ la lista entera de a quién sigues (18/11/2026, ver `Resumen`): con `liga.sigue` la línea de Tu gente contaba sólo
  // a los de las 200 filas, y las columnas se armaban para menos caras de las que dibuja Siguiendo
  const nSigue = (liga.sigueTodos || liga.sigue).length;
  // ⤵️ un link de antes (`#/cuenta/hora`) baja hasta su caja, si no se ve entera: en Tu gente las tres entran en la
  // primera pantalla, y bajar escondía la cabecera sin mostrar nada nuevo
  useEffect(() => {
    const id = parte && DE_ANTES[parte] && parte !== pag ? parte : '';
    if (!id || !caja.current) return undefined;
    const t = setTimeout(() => {
      const el = caja.current && caja.current.querySelector('[data-parte="' + id + '"]');
      if (!el || !el.scrollIntoView) return;
      const r = el.getBoundingClientRect();
      if (r.top >= 0 && r.bottom <= W.innerHeight) return;
      el.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }, 60);
    return () => clearTimeout(t);
  }, [parte, pag]);
  const sub = useMemo(() => ({
    resumen: [dc && (dc.rapero || dc.clave) ? 'Verificado' : dc ? 'Con Discord' : 'Sin entrar', yo && yo.rg ? 'Rango ' + yo.rg : yo ? 'Sin rango todavía' : '',
      yo && liga.svs[yo.sv] ? limpio(liga.svs[yo.sv].nombre || yo.sv) : ''].filter(Boolean).join(' · '),
    perfil: 'tu foto, tu frase, tus redes y tus videos', temas: 'Clara o Noche, y los colores de un servidor de la Liga', fondos: 'qué va detrás de ti en tu perfil, el VS, tu carta, Discord y tu ficha', estilo: 'tu estilo de juego y cómo se ven tus cartas',
    gente: [crew ? 'tu crew: ' + limpio(crew.c.nombre) : 'tus invitaciones de crew', 'el servidor que representas',
      nSigue ? 'sigues a ' + nSigue : 'a quién sigues'].join(' · '),
    app: 'la hora, los avisos, las animaciones y la app en tu pantalla',
    privacidad: 'tu foto, lo que guardamos y este dispositivo', ayuda: 'algo está mal, la guía, la introducción y lo nuevo',
  }), [dc, yo, liga, crew, nSigue]);
  const nItems = (R && R.nivel) ? R.nivel.n : null;
  const cols = pag === 'gente' ? columnasGente(nSigue) : COLUMNAS[pag] || [P[4]];
  const grupos = [
    socio || dueno ? ['Tus paneles', [socio ? ['#/socio', 'servidor', 'Panel del servidor', 'las estadísticas de tus servidores'] : null,
      dueno ? ['#/dashboard', 'tablero', 'Dashboard', 'lo que espera que decidas'] : null].filter(Boolean)] : null,
    // 🧺 TÚ, ARRIBA Y CON TODO (Dlx, 17/11/2026: «tu cuenta encima de inventario»; 02/12/2026: «lo tuyo arriba, la
    // configuración abajo»): tu cuenta, tu perfil, tus cosas (Inventario, estilo, fondos) y donde se ganan y se gastan
    ['Tú', [['#/cuenta/resumen', 'yo', 'Tu cuenta', '', 'resumen'], ['#/cuenta/perfil', 'perfil', 'Tu perfil', 'foto, frase, redes y videos', 'perfil'],
      ['#/inventario', 'mochila', 'Inventario', 'tus TAGs, marcos y cartas'],
      // ✏️ el cambio de AKA, que se compra en la Tienda (02/12/2026): abre su ficha
      ...(dc ? [['#/tienda/aka', 'lapiz', 'Cambiar mi AKA', 'tu nombre en toda la Liga']] : []),
      ...PAGINAS.filter((x) => x[1] === 'Tú' && x[0] !== 'resumen' && x[0] !== 'perfil').map(([id, , n, ico]) => ['#/cuenta/' + id, ico, n, '', id]),
      ['#/pase', 'pase', 'Pase rapero', 'tu nivel y tus premios'], ['#/tienda', 'tienda', 'Tienda', 'tus Puntos de Tienda']]],
    ['Tu gente', MENU_GENTE.map(([id, ico, n]) => ['#/cuenta/' + id, ico, n, id === 'crew' && crew ? limpio(crew.c.nombre) : '', id])],
    ['Ajustes', PAGINAS.filter((x) => x[1] === 'Ajustes').map(([id, , n, ico]) => ['#/cuenta/' + id, ico, n, '', id])],
  ].filter(Boolean);
  // en el menú se marca la que se abrió: en Tu gente, la de las tres que se tocó (la crew si se entró por `#/cuenta/gente`)
  const activo = pag === 'gente' ? (MENU_GENTE.some((x) => x[0] === parte) ? parte : 'crew') : pag;
  return (
    <div className="cpc">
      <aside data-tuto="cu-nav" className="cpc-menu" aria-label="Tu cuenta">
        {/* 🪪 TU PERFIL, ARRIBA DE TODO (02/12/2026, Dlx: «mi perfil arriba de lo tuyo»): tu cara lleva a tu perfil público
            (era «Mi perfil público», una fila más adentro de «Lo tuyo») */}
        <Yo k={k} liga={liga} yo={yo} dc={dc}>
          {yo ? <Cara liga={liga} k={yo.k} nombre={yo.n} cls="cpc-cara" /> : dc ? <CaraDc dc={dc} cls="cpc-cara" /> : <span className="cpc-cara"><Ico n="yo" t={22} /></span>}
          <span><b>{limpio(yo ? yo.n : dc ? dc.n : 'Sin entrar')}</b>
            {/* (18/11/2026) «1 día», no «1 días»: el singular, como en el Resumen */}
            <small>{[yo && yo.pos ? '#' + yo.pos : '', nItems ? 'nivel ' + nItems : '', R && R.racha && R.racha.actual ? R.racha.actual + (R.racha.actual === 1 ? ' día' : ' días') : ''].filter(Boolean).join(' · ') || 'tu cuenta'}</small>
            {k ? <em className="cpc-yo-ver">Ver mi perfil público ›</em> : null}</span>
        </Yo>
        <Buscador />
        {grupos.map(([g, xs]) => {
          const lista = (
            <ul>{xs.map(([h, ico, n, s, id]) => (
              <li key={h}><a href={h} className={id === activo ? 'on' : ''} aria-current={id === activo ? 'page' : undefined}>
                <i aria-hidden="true"><Ico n={ico} t={16} /></i><span><b>{n}</b>{s ? <small>{s}</small> : null}</span></a></li>
            ))}</ul>
          );
          // 🔒 SIN ENTRAR, «TÚ» Y «TU GENTE» PLEGADOS (21/11/2026, la revisión visual G6#14): todo lo de adentro pide entrar,
          // y abiertos estiraban el menú 380 px más abajo que la página. Se abren con un toque (o solos si estás en una)
          if (!dc && g === 'Tu gente') {
            return (
              <details className="cpc-g cpc-plega" key={g} open={xs.some((x) => x[4] === activo) || undefined}>
                <summary className="cpc-gt"><span>{g}</span><small>{xs.length}</small><i aria-hidden="true">›</i></summary>
                {lista}</details>
            );
          }
          return <div className="cpc-g" key={g}><span className="cpc-gt">{g}</span>{lista}</div>;
        })}
        {dc ? <button type="button" className="cpc-salir" onClick={accion.salir}><Ico n="salir" t={16} />Salir de tu cuenta</button>
          : <><EntrarError /><button type="button" className="btn verde chico" data-tuto="cu-entrar" onClick={accion.entrar}>Entrar con Discord</button></>}
      </aside>
      <div className="cpc-pag">
        {/* 🧱 LA MISMA CABECERA EN TODAS LAS PÁGINAS (Dlx, v7 de la maqueta): el grupo, el nombre, una línea y tu perfil */}
        <section className="escena cpc-cab">
          <div className="cpc-cab-t"><span className="tag">{P[1]}</span><h1 className="hero-ev">{P[2]}</h1><p>{sub[pag]}</p></div>
          {k ? <a className="btn verde" href={'#/r/' + encodeURIComponent(k)}>Ver mi perfil público</a> : null}
        </section>
        <div data-tuto="cu-parte" className="cpc-cuerpo" ref={caja}>
          {pag === 'resumen' ? <Resumen liga={liga} dc={dc} />
            : P[4].length > 1 ? (
              // 🧱 dos columnas que bajan cada una a su ritmo (ver `DosCol` en cuenta.jsx), con las partes repartidas
              <div className={'cpc-2c' + (cols.length === 3 ? ' tres' : '')}>{cols.map((ids) => (
                <div key={ids[0]}>{ids.map((id) => (
                  <section key={id} className="cpc-parte" data-parte={id}>{SIN_TITULO.includes(id) ? null : <h2 className="cpc-pt">{NOMBRE_PARTE[id] || id}</h2>}
                    <Parte id={id} liga={liga} dc={dc} tema={tema} onTema={onTema} temaSv={temaSv} onTemaSv={onTemaSv} /></section>
                ))}</div>
              ))}</div>
            ) : (
              <div className={'cpc-una' + (pag === 'estilo' ? ' cpc-tres' : '')} data-parte={P[4][0]}>
                <Parte id={P[4][0]} liga={liga} dc={dc} tema={tema} onTema={onTema} temaSv={temaSv} onTemaSv={onTemaSv} sinServidor cols={EN_DOS.includes(pag)} />
              </div>
            )}
        </div>
      </div>
    </div>
  );
}
