// ⚙️ AJUSTES, EN LA PÁGINA NUEVA. Un buscador, cuatro bloques con lo tuyo a la vista (Tú, Tu gente, La página, Tu cuenta)
// y, debajo, los cuadros del bloque elegido: dos columnas en la computadora; en el teléfono, una lista corta que se abre
// en el mismo sitio.
//
// 🔑 LO QUE HACE CADA AJUSTE ES LO DE HOY. Los cuadros con lógica (tu foto y tus redes, tus fondos, tu servidor, tu
// crew, a quién sigues, los avisos, la privacidad, Soporte, instalar y verificarte) dibujan `Parte` de web/src/cuenta.jsx
// tal cual, dentro de `Hoy` (cuenta_util.jsx), que les pone su CSS. Los de este dispositivo (accesibilidad, hora) y los
// que sólo llevan a otro lado están dibujados aquí con el estilo nuevo, y guardan donde guarda la cañería (`lg:ajustes`).
//
// ⚠️ NO ESTÁ EL TEMA (Clara, Noche y los colores de un servidor): la página nueva todavía no los aplica. Ver el informe.
// ⚠️ De la maqueta no se dibuja lo que hoy no existe: tu ciudad, bloqueados, retos y duplas, el orden del Lobby, la
// radio, los videos, los dispositivos abiertos y «Personaliza tu página». Sin ruta no hay botón.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Parte } from '../../cuenta.jsx';
import { limpio, siglaDe } from '../../liga.js';
import { crewDe } from '../../crews.js';
import { useCampana } from '../../piezas.jsx';
import { usePase } from '../../pase.js';
import { Cara, Escudo, Foto, escena } from '../piezas.jsx';
import cssHoy from './cuenta_hoy.css?inline';
import { Hoy, W, ajustes, guardarAjustes, leer, llano, salir, useCuentaEst } from './cuenta_util.jsx';

const CSS_HOY = ['n-cuenta-hoy', cssHoy];

// ── las piezas del estilo nuevo ────────────────────────────────────────────────────────────────────────────────────
const Sw = ({ t, d, v, alCambiar, quieto }) => (
  <label className="ct-sw"><span><b>{t}</b>{d ? <small>{d}</small> : null}</span>
    <input type="checkbox" role="switch" checked={!!v} disabled={!!quieto} onChange={(e) => alCambiar(e.target.checked)} /></label>
);
const Op = ({ t, nombre, ops, v, alCambiar, cls }) => (
  <fieldset className={'ct-ra' + (cls ? ' ' + cls : '')}><legend>{t}</legend>
    {ops.map(([val, n, extra]) => (
      <label key={String(val)}><input type="radio" name={nombre} checked={v === val} onChange={() => alCambiar(val)} /><span>{extra || null}{n}</span></label>
    ))}
  </fieldset>
);
const Ir = ({ t, d, href, onClick, peligro }) => (href
  ? <a className={'ct-ro' + (peligro ? ' ct-pel' : '')} href={href}><b>{t}</b>{d ? <small>{d}</small> : null}</a>
  : <button type="button" className={'ct-b ct-ro' + (peligro ? ' ct-pel' : '')} onClick={onClick}><b>{t}</b>{d ? <small>{d}</small> : null}</button>);

// ── los cuadros de este dispositivo ────────────────────────────────────────────────────────────────────────────────
const LETRAS = [[0, 'Normal', 26], [1, 'Grande', 36], [2, 'Muy grande', 48]];
function Accesibilidad() {
  const [, pinta] = useState(0);
  const aj = ajustes();
  const pon = (c) => { guardarAjustes(c); pinta((n) => n + 1); };
  return (
    <>
      <h4 className="ct-ajg">Ver</h4>
      <Op t="Tamaño de la letra" nombre="ct-letra" cls="ct-ajl" v={aj.letra || 0} alCambiar={(x) => pon({ letra: x || undefined })}
        ops={LETRAS.map(([val, n, z]) => [val, n, <i key="i" style={{ '--z': z + 'px' }} aria-hidden="true">Aa</i>])} />
      <Sw t="Más contraste" d="Letras y bordes más marcados" v={aj.alto} alCambiar={(x) => pon({ alto: x || undefined })} />
      <Sw t="Colores para daltonismo" d="Verde y rojo pasan a azul y naranja" v={aj.dalt} alCambiar={(x) => pon({ dalt: x || undefined })} />
      <h4 className="ct-ajg">Moverse y oír</h4>
      <Sw t="Menos movimiento" d="Quita las animaciones" v={aj.calma} alCambiar={(x) => pon({ calma: x || undefined })} />
      <Sw t="Sonidos" d="Los toques de la página, los beats y los Drops. Los videos suenan sólo si les das play" v={!aj.mudo} alCambiar={(x) => pon({ mudo: x ? undefined : true })} />
    </>
  );
}
function Hora() {
  const [, pinta] = useState(0);
  const aj = ajustes();
  const zonas = W.ZONAS || [];
  const pon = (c) => { guardarAjustes(c); pinta((n) => n + 1); };
  const h = aj.h12 === true ? '12' : aj.h12 === false ? '24' : '';
  return (
    <>
      <Op t="Reloj" nombre="ct-reloj" v={h} alCambiar={(x) => pon({ h12: x ? x === '12' : undefined })} ops={[['', 'Automático'], ['12', '12 horas'], ['24', '24 horas']]} />
      {zonas.length ? (
        <div className="ct-sel"><label htmlFor="ct-zona">Zona de las horas</label>
          <select id="ct-zona" value={aj.tz || ''} onChange={(e) => pon({ tz: e.target.value || undefined })}>
            {zonas.map(([val, n]) => <option key={n} value={val}>{n}</option>)}
          </select></div>
      ) : null}
    </>
  );
}

// ── qué hay: los bloques y sus cuadros ─────────────────────────────────────────────────────────────────────────────
const resumenAx = (aj) => {
  const xs = [aj.calma ? 'menos movimiento' : '', aj.letra === 2 ? 'letra muy grande' : aj.letra === 1 ? 'letra grande' : '', aj.dalt ? 'daltonismo' : '', aj.alto ? 'más contraste' : '', aj.mudo ? 'sin sonidos' : ''].filter(Boolean);
  return xs.length ? xs.join(', ') : 'Normal';
};
// un link de la cuenta de hoy (`#/cuenta/<parte>`), en su cuadro de ahora
const ALIAS = { fondos: 'fondo', gente: 'crew', app: 'hora', ayuda: 'guia', temas: 'accesibilidad', apariencia: 'accesibilidad',
  introduccion: 'guia', novedades: 'guia', legal: 'guia', resumen: '', cuenta: '' };

function armar({ liga, dc, camp, P, est }) {
  const yo = liga.yo;
  const k = (yo && yo.k) || (dc && dc.clave) || '';
  const aj = ajustes();
  const crew = k ? crewDe(k) : null;
  const nSigue = (liga.sigueTodos || liga.sigue || []).length;
  const avisos = camp ? !!camp.activa : !!leer('campana:activada', false);
  const sv = (est.MISV && est.MISV.sv) || (yo && yo.sv) || '';
  const zona = ((W.ZONAS || []).find((x) => x[0] === (aj.tz || '')) || ['', 'la de este dispositivo'])[1];
  const prem = !!(P && P.listo && P.premium && P.premium.hasta == null);
  const verificado = !!(dc && (dc.rapero || dc.clave));
  const hoy = (id, extra) => () => <Hoy css={CSS_HOY}><Parte id={id} liga={liga} dc={dc} {...(extra || {})} /></Hoy>;
  const G = [
    ['Tú', k ? <Cara key="c" k={k} t={62} className="ct-fo" lazy={false} /> : null, dc ? limpio((yo && yo.n) || dc.n || '') + ': tu foto, tus redes y tus fondos' : 'Tu foto, tus redes y tus fondos', [
      ['perfil', 'Foto y redes', 'foto avatar imagen cara frase bio redes instagram youtube tiktok spotify videos batallas agregar', 'tu foto, tu frase y tus redes', hoy('perfil', { sinServidor: true })],
      ['estilo', 'Tu estilo', 'estilo de juego punchline flow emblemas looks conjuntos tag marco tarjetas', 'estilos, emblemas y looks', () => (
        <>
          <Ir t="Tus estilos de juego" d="Hasta tres. Salen al costado de tu tarjeta" href="#/inventario/temporada/juego" />
          <Ir t="Emblemas" d="Los que muestras junto a tu nombre" href="#/inventario/temporada/emblemas" />
          <Ir t="Looks guardados" d="TAG, marco y estilo juntos, para cambiarlos de una" href="#/inventario" />
          <Ir t="Cambiar mi nombre" d="Se hace en la Tienda" href="#/tienda/aka" />
        </>
      )],
      ['fondo', 'Tus fondos', 'fondo imagen portada banner perfil versus escenario bandera', 'tu imagen y qué va en cada lugar', hoy('fondo')],
    ]],
    ['Tu gente', <span key="g" style={{ display: 'contents' }}>{sv ? <Escudo sv={sv} t={62} /> : null}{crew && crew.c && /^https:/.test(crew.c.logo || '') ? <Foto src={crew.c.logo} /> : null}</span>,
      [sv ? siglaDe(sv) : '', crew && crew.c ? limpio(crew.c.nombre) : '', nSigue ? nSigue + ' que sigues' : ''].filter(Boolean).join(', ') || 'Tu servidor, tu crew y a quién sigues', [
        ['servidor', 'Tu servidor', 'servidor comunidad casa representas cambiar', sv ? siglaDe(sv) : 'sin elegir', hoy('servidor')],
        ['crew', 'Tu crew', 'crew equipo grupo invitaciones invitar salir', crew && crew.c ? limpio(crew.c.nombre) : 'tus invitaciones', hoy('crew')],
        ['siguiendo', 'A quién sigues', 'seguir sigo siguiendo seguidores organizadores gente sugerencias', nSigue ? String(nSigue) : 'todavía nadie', hoy('siguiendo')],
      ]],
    ['La página', <b key="a" aria-hidden="true">Aa</b>, 'Letra ' + resumenAx(aj).toLowerCase() + ', avisos ' + (avisos ? 'prendidos' : 'apagados'), [
      ['avisos', 'Avisos', 'avisos notificaciones campana eventos recordatorio 15 minutos buzón hilo', avisos ? 'prendidos aquí' : 'apagados', hoy('avisos')],
      ['accesibilidad', 'Accesibilidad', 'letra grande tamaño contraste colores daltónico daltonismo animaciones movimiento sonido sonidos silencio', resumenAx(aj), () => <Accesibilidad />],
      ['hora', 'Hora y zona', 'hora zona horaria reloj 12 24 país', (aj.h12 === true ? '12 horas' : aj.h12 === false ? '24 horas' : 'automático') + ', ' + zona, () => <Hora />],
      ['instalar', 'Instalar la app', 'instalar app teléfono celular pantalla de inicio descargar', 'en tu teléfono o tu computadora', hoy('instalar')],
    ]],
    ['Tu cuenta', <Foto key="p" src={escena(liga, 'premium')} />, (prem ? 'Premium prendido, ' : '') + 'privacidad y soporte', [
      !dc || verificado ? null : ['verificar', 'Verificarme', 'verificar verificarme verificado tarjeta país miembro', 'te da tu tarjeta de Servidor', hoy('verificar')],
      dc ? ['premium', 'Premium', 'premium pase letra nombre', prem ? 'prendido' : 'sin prender', () => (
        <>
          <p>{prem ? <><b>Tienes Premium.</b> Cada nivel del Pase te da otro premio.</> : 'Con Premium cada nivel del Pase te da otro premio.'}</p>
          <Ir t="Lo que te da" d="Todo, en la página del Pase" href="#/pase" />
        </>
      )] : null,
      ['privacidad', 'Privacidad y datos', 'privacidad ocultar foto comentarios datos batallas publicar grabar videos borrar dispositivo', 'tu foto, tus batallas y tus datos', hoy('privacidad')],
      ['algo-mal', 'Soporte', 'ayuda soporte perdí cuenta país bandera error premio no soy yo video hackearon', 'pide ayuda y mira en qué va', hoy('algo-mal')],
      ['guia', 'Guía y reglas', 'guía cómo funciona introducción bienvenida novedades cambios términos privacidad reglas', 'cómo funciona la Liga', () => (
        <>
          <Ir t="Cómo funciona la Liga" d="La guía completa" href="#/guia" />
          <Ir t="Volver a ver la introducción" d="Desde el principio" href="#/bienvenida" />
          <Ir t="Novedades" d="Lo que cambió en la página" href="#/cambios" />
          <Ir t="Privacidad" d="Qué guardamos y para qué" href="/privacidad" />
          <Ir t="Términos" d="Las reglas de la página" href="/terminos" />
        </>
      )],
      dc ? ['sesion', 'Tu sesión', 'salir cerrar sesión cuenta dispositivo', 'abierta en este dispositivo', () => (
        <Ir t="Salir de mi cuenta" d="Vuelves a entrar cuando quieras" peligro onClick={salir} />
      )] : null,
    ].filter(Boolean)],
  ];
  return G;
}

export default function Ajustes({ liga, dc, abre, ir }) {
  const est = useCuentaEst();
  const camp = useCampana();
  const P = usePase(!!dc);
  const [, pinta] = useState(0);
  // lo de este dispositivo cambia el resumen de su bloque al momento
  useEffect(() => {
    const f = () => pinta((n) => n + 1);
    W.addEventListener('lg:ajustes', f);
    return () => W.removeEventListener('lg:ajustes', f);
  }, []);
  const dcId = dc && dc.id;
  useEffect(() => { if (dc && W.pedirMiServidor) W.pedirMiServidor(); }, [dcId]); // eslint-disable-line react-hooks/exhaustive-deps

  const G = armar({ liga, dc, camp, P, est });
  const todos = G.reduce((xs, g, i) => xs.concat(g[3].map((c) => ({ id: c[0], t: c[1], pal: c[2], g: i, gt: g[0] }))), []);
  const pedido = abre in ALIAS ? ALIAS[abre] : abre;
  const inicial = todos.find((c) => c.id === pedido);
  const [grupo, setGrupo] = useState(inicial ? inicial.g : 0);
  const [abiertos, setAbiertos] = useState(() => (inicial ? [inicial.id] : []));
  const [marca, setMarca] = useState(inicial ? inicial.id : '');
  const lista = useRef(null);
  // llegar por un link (`#/ajustes/privacidad`, `#/cuenta/crew`): su bloque, su cuadro abierto y a la vista
  const llevar = (id) => {
    const c = todos.find((x) => x.id === id);
    if (!c) return;
    setGrupo(c.g);
    setAbiertos((xs) => (xs.indexOf(id) >= 0 ? xs : xs.concat(id)));
    setMarca(id);
  };
  useEffect(() => { if (pedido) llevar(pedido); }, [pedido]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!marca || !lista.current) return undefined;
    const t = setTimeout(() => {
      const el = lista.current && lista.current.querySelector('[data-a="' + marca + '"]');
      if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
    }, 80);
    return () => clearTimeout(t);
  }, [marca, grupo]);

  // el buscador: las palabras con que la gente lo diría; aguanta tildes y mayúsculas
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const res = useMemo(() => {
    const n = llano(q).trim();
    if (n.length < 2) return null;
    const ws = n.split(/\s+/);
    return todos.filter((c) => { const p = llano(c.t + ' ' + c.pal); return ws.every((w) => p.indexOf(w) >= 0); }).slice(0, 6);
  }, [q, todos.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const elegir = (c) => { setQ(''); setSel(0); llevar(c.id); };

  // verificarse va solo, a todo el ancho: es un trámite, no un ajuste más
  if (abre === 'verificar') {
    return (
      <section className="ct-aj" aria-labelledby="ct-t12"><div className="ct-an">
        <div className="ct-ajh"><h2 id="ct-t12">Verificarme</h2></div>
        <div className="ct-ajc"><div className="ct-ajz"><Hoy css={CSS_HOY}><Parte id="verificar" liga={liga} dc={dc} /></Hoy></div></div>
        <div className="ct-sl"><button type="button" className="ct-lk" onClick={() => ir('cuenta/tuyo')}>Volver a lo tuyo</button></div>
      </div></section>
    );
  }
  const g = G[grupo] || G[0];
  return (
    <section className="ct-aj" aria-labelledby="ct-t12"><div className="ct-an">
      <div className="ct-ajh">
        <h2 id="ct-t12">Ajustes</h2>
        <form className="ct-ab" role="search" onSubmit={(e) => { e.preventDefault(); if (res && res[sel]) elegir(res[sel]); }}>
          <label className="ct-ocu" htmlFor="ct-bu">Buscar en tus ajustes</label>
          <input id="ct-bu" type="text" inputMode="search" placeholder="Dime qué quieres cambiar" autoComplete="off" enterKeyHint="search"
            role="combobox" aria-expanded={!!res} aria-controls="ct-rs" aria-autocomplete="list" value={q}
            onChange={(e) => { setQ(e.target.value); setSel(0); }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setQ('');
              else if (res && res.length && e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => (s + 1) % res.length); }
              else if (res && res.length && e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => (s + res.length - 1) % res.length); }
            }} />
          {res ? (
            <div className="ct-rs" id="ct-rs" role="listbox" aria-label="Lo que encontré">
              {res.length ? res.map((c, i) => (
                <button type="button" key={c.id} className="ct-b" role="option" aria-selected={i === sel} onClick={() => elegir(c)}><span><b>{c.t}</b></span><em>{c.gt}</em></button>
              )) : <p>No encontré nada con eso. Prueba con otra palabra.</p>}
            </div>
          ) : null}
        </form>
      </div>
      <div className="ct-ix" role="group" aria-label="Qué quieres ajustar">
        {G.map((x, i) => (
          <button type="button" key={x[0]} className={'ct-b ct-ajb ct-ajb' + i} aria-pressed={i === grupo} onClick={() => { setGrupo(i); setMarca(''); }}
            style={i === 2 && escena(liga, 'escena') ? { '--ct-esc2': "url('" + escena(liga, 'escena') + "')" } : undefined}>
            <span className="ct-ajd">{x[1]}</span><strong className="ct-gr">{x[0]}</strong><small>{x[2]}</small>
          </button>
        ))}
      </div>
      <div className="ct-pl" ref={lista} aria-live="polite">
        {g[3].map(([id, t, , resumen, cuerpo]) => {
          const ab = abiertos.indexOf(id) >= 0;
          return (
            <section className={'ct-ajc' + (marca === id ? ' ct-ajv' : '')} data-a={id} key={id}>
              <h3><span>{t}</span>
                <button type="button" className="ct-b ct-ajx" aria-expanded={ab} aria-controls={'ct-z-' + id}
                  onClick={() => setAbiertos((xs) => (ab ? xs.filter((y) => y !== id) : xs.concat(id)))}><span>{t}</span><small>{resumen}</small></button>
              </h3>
              <div className={'ct-ajz' + (ab ? '' : ' ct-cer')} id={'ct-z-' + id}>{cuerpo()}</div>
            </section>
          );
        })}
      </div>
      {dc ? <div className="ct-sl"><button type="button" className="ct-lk" onClick={salir}>Salir de mi cuenta</button></div> : null}
    </div></section>
  );
}
