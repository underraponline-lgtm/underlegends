// 👥 LO QUE SE TOCA DE LAS CREWS (Dlx, 19/10/2026; las reglas en bot/crews.js, los datos en crews.js): entrar, pedir,
// aceptar una invitación, invitar, y el panel de quien manda —los pedidos, los rangos, sacar, pasar el liderazgo, los
// representantes, cómo se entra, el nombre y cerrarla—. Y «Mi crew» en Mi cuenta, con el formulario para crear una.
// ⚠️ Lo que el rol no deja, no se muestra; y si igual se pide, el objeto dice que no (la página no decide nada).
import { useEffect, useRef, useState } from 'react';
import { limpio, norm, num, siglaDe } from './liga.js';
import { razonesCrew } from './parati.js';
import { Cara, DosToques } from './piezas.jsx';
import { aBase64, achicar } from './imagen.js';
import { crewsAbiertas, notaTarjeta, ENTRADA_NOMBRE, ROL_NOMBRE, accionCrew, armarCrews, codigoLink, crewDe, diaCrew, errorCrew, linkCrew, pedirMia, ptsSemana, quedan, useCrews } from './crews.js';
import { COLORES, Escudo, NOMBRE_BORDE, NOMBRE_DIVISION, NOMBRE_FORMA, NOMBRE_SIMBOLO, SIMBOLOS, codigoEscudo, delNombre,
  esTrazo, leerEscudo, piezasHoy, sugerirSigla } from './escudo.jsx';

// el orden de las letras para elegir el mínimo (de la mejor a la peor): sólo el orden, los umbrales viven en comun/rangos.py
const LETRAS = ['SSS', 'SS', 'S', 'A', 'B', 'C', 'D', 'E'];
// 🧑 con `liga.nombreDe()` (18/11/2026): con `liga.T` solo, quien está más allá de las 200 filas salía con su clave cruda
// en los pedidos, «Esperan respuesta», la gente, los representantes y «te invitó X». Mira también /api/perfiles si ya se
// bajó (lo piden PaginaCrew y AjustesCrew, que vuelven a dibujar el panel cuando llegan) y las filas ligeras
const nombreDe = (liga, k) => liga.nombreDe(k);
const enlaceCrew = (id) => '#/crew/' + encodeURIComponent(id);

/** Un botón que hace una acción y dice cómo le fue. `ok`: el texto, o una función de la respuesta que lo arma. */
function useAccion() {
  const [va, setVa] = useState(false);
  const [msg, setMsg] = useState('');
  const hacer = (cuerpo, ok) => {
    if (va) return Promise.resolve(null);
    setVa(true);
    setMsg('');
    return accionCrew(cuerpo).then((j) => {
      setVa(false);
      if (j === null) return null;
      if (j && j.ok) { const t = typeof ok === 'function' ? ok(j) : ok; if (t) setMsg(t); return j; }
      setMsg(errorCrew(j));
      return null;
    }).catch(() => { setVa(false); setMsg('No pude. Prueba de nuevo en un rato.'); return null; });
  };
  return { va, msg, hacer, setMsg };
}

// 🖼️ EL LOGO DE UNA CREW (Dlx, 19/10/2026: «que cuando se cree la crew se necesite un logo que pase por el auto filtro
// que tenemos»). Se achica acá a 512×512 en webp —el canvas, además, no copia la ubicación de una foto del celular— y el
// objeto lo pasa por el filtro de los fondos: limpio se ve ya, dudoso espera revisión (bot/crews.js)
const LOGO_LADO = 512, LOGO_TOPE = 300 * 1024;
function ElegirLogo({ vista, onElegido, onError, chico }) {
  const elegir = async (e) => {
    const a = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!a) return;
    if (!/^image\//.test(a.type)) { onError('Eso no es una imagen.'); return; }
    try { const b = await achicar(a, LOGO_LADO, LOGO_LADO, LOGO_TOPE); onElegido(b, URL.createObjectURL(b)); } catch (er) { onError('No pude usar esa imagen: ' + er.message); }
  };
  return (
    <span className={'cw-logo-el' + (chico ? ' chico' : '')}>
      <span className="cw-logo-v">{vista ? <img src={vista} alt="El logo elegido" /> : <span aria-hidden="true">LOGO</span>}</span>
      <label className="btn borde2 chico cw-logo-b">{vista ? 'Cambiar' : 'Elegir el logo'}
        <input type="file" accept="image/png,image/jpeg,image/webp" onChange={elegir} /></label>
    </span>
  );
}
// ⏳ CREAR UNA CREW TARDA, Y LA PÁGINA NO DECÍA NADA (Dlx, 19/10/2026, después de armar la suya: «que diga está
// cargando… por favor no cambiar la página ni salirse ni apagar el dispositivo… o una barra de progreso porque se
// demoró»). El logo pasa por la IA del filtro antes de guardarse: de 5 a 30 segundos. Cuánto falta de verdad no se
// sabe —es un solo pedido—, así que la barra avanza por etapas según el tiempo, nunca llega sola al final, y se va
// cuando el objeto contesta. Mientras tanto, salir de la página pide confirmar: si se corta, la crew puede quedar a medias.
const ETAPAS_CREAR = [[0, 'Subiendo el logo'], [2500, 'Revisando el logo con el filtro automático'], [14000, 'Armando la crew'],
  [26000, 'Ya casi: el filtro está tardando un poco más']];
const ETAPAS_LOGO = [[0, 'Subiendo el logo'], [2500, 'Revisando el logo con el filtro automático'], [20000, 'Ya casi: el filtro está tardando un poco más']];
function Cargando({ titulo, etapas }) {
  const [t, setT] = useState(0);
  useEffect(() => {
    const t0 = Date.now();
    const iv = setInterval(() => setT(Date.now() - t0), 250);
    const salir = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', salir);
    return () => { clearInterval(iv); window.removeEventListener('beforeunload', salir); };
  }, []);
  const pct = Math.min(95, Math.round(95 * (1 - Math.exp(-t / 9000))));
  const etapa = etapas.filter(([d]) => t >= d).pop()[1];
  return (
    <div className="cw-cargando" role="status" aria-live="polite">
      <b className="cw-cargando-t">{titulo}</b>
      <div className="cw-cargando-barra" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={etapa}>
        <i style={{ width: pct + '%' }} />
      </div>
      <p className="cw-cargando-e">{etapa}… <span>{pct}%</span></p>
      <p className="cw-cargando-ojo">⚠️ No cierres ni cambies la página, y no apagues el dispositivo. Puede tardar hasta medio minuto.</p>
    </div>
  );
}
const msgLogo = (j) => (j && j.logo === 'revisar' ? ' El logo lo revisa la Liga antes de mostrarse: te avisamos en la campana.' : '');

/** El rango, como pastilla. */
export function RolCrew({ rol }) {
  return rol ? <span className={'cw-rol ' + rol}>{ROL_NOMBRE[rol] || rol}</span> : null;
}

/** 🪪 Quien está en la crew sin verificarse en DRA (19/10/2026, `crewVerificar()` de bot/crews.js): hasta cuándo tiene. */
export function SinVerificar({ hasta }) {
  return hasta ? (
    <span className="cw-rol cw-sinv" title={'Tiene hasta el ' + diaCrew(hasta) + ' para verificarse en DRA; si no, sale de la crew. '
      + 'Mientras tanto no suma para el ranking ni el tier.'}>Sin verificar · hasta {diaCrew(hasta)}</span>
  ) : null;
}

// ── 🗑️ LA PRIMERA SEMANA SE FUE (Dlx, 15/11/2026: «quita eso de que la crew se elimina si no encuentra a nadie o a su
// segundo y tercero»). Una crew nueva ya no vence: en su lugar, quien manda ve los consejos de `ConsejosCrew` y los
// sugeridos para invitar ──────────────────────────────────────────────────────────────────────────────────────────────
const DIA = 86400000;
// «1 día» o «N días» para la espera entre crews, redondeado para arriba como antes (18/11/2026: decía «en 1 días»)
const enDias = (ms) => { const n = Math.ceil((Number(ms) || 0) / DIA); return n === 1 ? '1 día' : n + ' días'; };

// ── 🏆 el tier (Dlx, 19/10/2026: «como los equipos de fútbol: pueden bajar de división, subir y mantenerse») ─────
// Las reglas y los colores viajan en el payload (`liga.d.crews_tiers`, de bot/crews_tiers.py): acá no se escribe ninguno
const TINTA_OSCURA = '#030304';
function tintaSobre(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return '#fff';
  const n = parseInt(m[1], 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? TINTA_OSCURA : '#fff';
}
export function TierChip({ n = 0, T, chico }) {
  if (!T || !T.nombres) return null;
  const c = (T.colores || [])[n] || '#888';
  return <span className={'tier-chip' + (chico ? ' chico' : '')} style={{ background: c, color: tintaSobre(c) }}>{T.nombres[n]}</span>;
}

export function TierCrew({ T, id }) {
  if (!T || !T.crews) return null;
  const [n, pts, jug, antes] = T.crews[id] || [0, 0, 0, null];
  const sig = n + 1 < T.nombres.length ? n + 1 : null;
  const sube = sig !== null ? T.sube[n] : null, juegan = sig !== null ? T.juegan[sig] : 0, baja = T.baja[n];
  const pct = sube ? Math.min(100, Math.round((100 * pts) / sube)) : 100;
  const vino = antes === null || antes === undefined || antes === n ? '' : antes < n ? 'Subió la semana pasada' : 'Bajó la semana pasada';
  return (
    <div className="tier-caja" style={{ '--tier': T.colores[n] }}>
      <div className="tier-arriba">
        <TierChip n={n} T={T} />
        {vino ? <small className="tier-vino">{vino}</small> : null}
      </div>
      <p className="tier-sem">Esta semana: <b>{num(pts)} puntos</b> · {jug === 1 ? 'compitió 1' : 'compitieron ' + jug} de la crew</p>
      {sube ? (
        <>
          <div className="tier-barra" role="img" aria-label={pct + '% de lo que pide ' + T.nombres[sig]}><i style={{ width: pct + '%' }} /></div>
          <p className="cw-nota">Para subir a <b>{T.nombres[sig]}</b>: {num(sube)} puntos en la semana{juegan > 1 ? ' y que compitan ' + juegan + ' de la crew' : ''}.
            {baja ? <> Con menos de {num(baja)}, baja a {T.nombres[n - 1]}.</> : null}</p>
        </>
      ) : <p className="cw-nota">El tier más alto.{baja ? <> Con menos de {num(baja)} puntos en la semana, baja a {T.nombres[n - 1]}.</> : null}</p>}
      <p className="cw-nota">La semana cierra el lunes a las 11 AM (hora del este). {notaTarjeta()}</p>
    </div>
  );
}

/** Todos los que tienen perfil (`/api/perfiles`, `p[k].f`): se piden la primera vez que se busca, como en el buscador
 *  de arriba (`Buscar` de arriba.jsx). La tabla de la temporada sola dejaba afuera a quien no jugó la T1 (Dlx, 19/10/2026:
 *  «quiero invitar a mi admin Lil Drako pero no aparece»). */
function usePerfiles(activo) {
  const [todos, setTodos] = useState(null);
  useEffect(() => {
    if (todos || !activo || typeof window.perfiles !== 'function') return undefined;
    let vivo = true;
    Promise.resolve(window.perfiles()).then((d) => { if (vivo && d && d.p) setTodos(d.p); }).catch(() => {});
    return () => { vivo = false; };
  }, [activo, todos]);
  return todos;
}
// «lildrako» encuentra a «Lil Drako»: también se compara todo junto, sin espacios ni signos
const junto = (s) => norm(s).replace(/[^\p{L}\p{N}]/gu, '');

// ── entrar: lo que ve quien no está en esa crew ──────────────────────────────────────────────────────────────────────
export function EntrarCrew({ c }) {
  const { mia, todas } = useCrews();
  const { va, msg, hacer } = useAccion();
  if (!c) return null;
  const yo = mia && mia.crew;
  if (yo && yo.id === c.id) return null;
  const inv = mia && (mia.inv || []).find((x) => x.crew === c.id);
  const pedi = mia && (mia.ped || []).find((x) => x.crew === c.id);
  // 🔗 llegó con un link de invitación (`?u=…`, Dlx 19/10/2026: «con ese link entrás sí o sí»)
  const cod = codigoLink();
  let cuerpo;
  if (cod) {
    const lider = !!(yo && mia.rol === 'lider');
    const sacar = () => { try { history.replaceState(history.state, '', window.urlLG ? window.urlLG(enlaceCrew(c.id)) : enlaceCrew(c.id)); } catch (e) { /* queda */ } };
    cuerpo = (
      <div className="cw-entrar">
        <p className="cw-nota">🔗 Te pasaron un link para entrar a <b>{limpio(c.nombre)}</b>: entras directo, sin pedir permiso.
          {yo ? <> Estás en <a href={enlaceCrew(yo.id)}>{limpio(yo.nombre)}</a>: si entras, la dejas, y por 7 días no te puedes cambiar de nuevo.</> : null}</p>
        <div className="cw-fila">
          <button type="button" className="btn verde" disabled={va || lider}
            onClick={() => hacer({ accion: 'link_unirse', cod }, (j) => { sacar(); return '¡Entraste!' + (j.dejo ? ' Dejaste ' + limpio(j.dejo) + '.' : ''); })}>
            Entrar con el link</button>
        </div>
        {lider ? <small className="cw-nota">Eres Líder de tu crew: primero pásale el liderazgo a alguien.</small> : null}
      </div>
    );
  } else if (yo && inv) {
    // 📨 invitado estando en otra crew (19/10/2026): aceptar es cambiarse
    cuerpo = (
      <div className="cw-entrar">
        <p className="cw-nota">Te invitaron. Estás en <a href={enlaceCrew(yo.id)}>{limpio(yo.nombre)}</a>: si aceptas, la dejas{mia.rol === 'lider'
          ? ', pero antes tienes que pasarle el liderazgo a alguien' : ''}, y por 7 días no te puedes cambiar de nuevo.</p>
        <div className="cw-fila">
          <button type="button" className="btn verde" disabled={va || mia.rol === 'lider'}
            onClick={() => hacer({ accion: 'responder', crew: c.id, si: true }, (j) => '¡Entraste!' + (j.dejo ? ' Dejaste ' + limpio(j.dejo) + '.' : ''))}>Aceptar y cambiarme</button>
          <button type="button" className="btn borde2" disabled={va} onClick={() => hacer({ accion: 'responder', crew: c.id, si: false })}>No, gracias</button>
        </div>
      </div>
    );
  } else if (yo) cuerpo = <p className="cw-nota">Estás en <a href={enlaceCrew(yo.id)}>{limpio(yo.nombre)}</a>: para entrar a otra, primero sal de esa (o que te inviten).</p>;
  else if (inv) {
    cuerpo = (
      <div className="cw-fila">
        <button type="button" className="btn verde" disabled={va} onClick={() => hacer({ accion: 'responder', crew: c.id, si: true }, '¡Entraste!')}>Aceptar la invitación</button>
        <button type="button" className="btn borde2" disabled={va} onClick={() => hacer({ accion: 'responder', crew: c.id, si: false })}>No, gracias</button>
      </div>
    );
  } else if (pedi) {
    cuerpo = (
      <div className="cw-fila"><span className="cw-nota">Pediste entrar: falta que te acepten.</span>
        <button type="button" className="btn borde2 chico" disabled={va} onClick={() => hacer({ accion: 'cancelar_pedido', crew: c.id })}>Cancelar el pedido</button></div>
    );
  } else if (c.entrada === 'invitacion') cuerpo = <p className="cw-nota">A esta crew se entra sólo si te invitan.</p>;
  else if ((c.gente || []).length >= ((todas && todas.max) || 20)) cuerpo = <p className="cw-nota">La crew está llena.</p>;
  else {
    cuerpo = (
      <button type="button" className="btn verde" disabled={va}
        onClick={() => hacer({ accion: 'pedir', crew: c.id }, c.entrada === 'abierta' ? '¡Entraste!' : 'Listo: te avisamos cuando te acepten.')}>
        {c.entrada === 'abierta' ? 'Unirme a la crew' : 'Pedir entrar'}</button>
    );
  }
  return <div className="cw-entrar">{cuerpo}{msg ? <small role="status" className="cw-msg">{msg}</small> : null}</div>;
}

// ── 🔗 los links de invitación (Dlx, 19/10/2026: «links de invitación para unirse a crew únicos, o sea con ese link
// entrás sí o sí»). Los arma quien puede invitar; duran 7 días y sirven para 1, 5, 10 o hasta que se llene ──────────
const USOS_LINK = [[1, 'Para 1 persona'], [5, 'Para 5'], [10, 'Para 10'], [0, 'Hasta que se llene']];
function LinksCrew({ c, mia, va, hacer }) {
  const [max, setMax] = useState(1);
  const [copiado, setCopiado] = useState('');
  const links = mia.links || [];
  const copiar = async (cod) => {
    try { await navigator.clipboard.writeText(linkCrew(c.id, cod)); setCopiado(cod); setTimeout(() => setCopiado(''), 2500); } catch (e) { setCopiado('no'); }
  };
  return (
    <div className="cw-bloque">
      <h3 className="cw-h">Links de invitación</h3>
      <p className="cw-nota">Quien entra con el link queda adentro sin pedir permiso ni cumplir los requisitos. Cada link dura 7 días.</p>
      <div className="cw-fila">
        <select className="cw-sel" value={max} onChange={(e) => setMax(Number(e.target.value))} aria-label="Para cuántos sirve el link">
          {USOS_LINK.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
        </select>
        <button type="button" className="btn verde chico" disabled={va}
          onClick={() => hacer({ accion: 'link_crear', max }, (j) => { copiar(j.cod); return 'Link armado: cópialo y pásaselo.'; })}>Armar link</button>
      </div>
      {links.length ? (
        <ul className="cw-lista cw-links">{links.map((l) => (
          <li key={l.cod}>
            <span className="cw-link-u"><b>{linkCrew(c.id, l.cod).replace(/^https:\/\//, '')}</b>
              <small>{(l.max ? l.usos + ' de ' + l.max : (l.usos === 1 ? '1 entró' : l.usos + ' entraron')) + ' · vence el ' + diaCrew(l.vence)}</small></span>
            <span className="cw-acc">
              <button type="button" className="btn borde2 chico" onClick={() => copiar(l.cod)}>{copiado === l.cod ? 'Copiado' : 'Copiar'}</button>
              <DosToques className="btn borde2 chico" confirmar="¿Borrarlo?" disabled={va} onClick={() => hacer({ accion: 'link_borrar', cod: l.cod })}>Borrar</DosToques>
            </span>
          </li>
        ))}</ul>
      ) : null}
      {copiado === 'no' ? <p className="cw-nota">No pude copiarlo solo: mantén apretado el link de arriba para copiarlo.</p> : null}
    </div>
  );
}

// ── 🤝 CREWS QUE TE ACEPTAN (Dlx, 19/10/2026, «me gusta todo», a «a quien juega su primer evento, sugerirle crews que
// lo aceptan»: el 42 % juega una sola vez, y una crew es una razón para volver). A quien está verificado y no tiene crew:
// las mejores de «Para vos» de la página de Crews (`armarCrews()`, la misma cuenta) que lo aceptan y están vivas ──────
export function CrewsParaVos({ liga, max = 3, seccion = '' }) {
  const { todas, mia } = useCrews();
  // 🧑 los perfiles, para la gente de cada crew más allá de las 200 filas (18/11/2026): con la tabla sola, una crew así
  // salía «sin actividad» y no se recomendaba, y no contaba a los de tu servidor. De ahí sale también dónde compite cada
  // uno, para la razón que se ve (parati.js)
  const todos = usePerfiles(!!(todas && mia && mia.de && !mia.crew));
  if (!todas || !mia || !mia.de || mia.crew) return null;
  const ab = crewsAbiertas();
  const xs = armarCrews(liga, todas, mia, todos ? (ab ? window.PERF : { p: todos }) : null).filter((x) => x.puede && x.act > 0).sort((a, b) => b.reco - a.reco).slice(0, max);
  if (!xs.length) return null;
  // `seccion`: envuelta en su sección sólo cuando hay algo (en el perfil, una sección vacía dejaba un hueco)
  const bloque = (
    <div className="cw-bloque cw-paravos">
      <h3 className="cw-h">{ab ? 'Crews para ti' : 'Recomendadas para ti'}</h3>
      <ul className="cw-lista">{xs.map((x) => (
        <li key={x.c.id}>
          <a href={enlaceCrew(x.c.id)}><b>{limpio(x.c.nombre)}</b></a>
          {ab && razonesCrew(x, siglaDe).length ? <span className="cw-porque">{razonesCrew(x, siglaDe).join(' · ')}</span> : null}
          {/* «1 rapero», no «1 raperos» (18/11/2026): una crew con sólo su fundador también sale acá */}
          <small>{x.ks.length === 1 ? '1 rapero' : x.ks.length + ' raperos'}{ab ? (x.jugaron ? ' · ' + x.jugaron + (x.jugaron === 1 ? ' compitió' : ' compitieron') + ' esta semana' : '')
            : (x.conozco.length ? ' · ' + x.conozco.length + ' que sigues' : '') + (x.deMiSv ? ' · ' + x.deMiSv + ' de tu servidor' : '')}
            {' · '}{x.invitado ? (ab ? 'entras directo' : 'te invitaron') : x.c.entrada === 'abierta' ? 'entras directo' : 'pides entrar'}</small>
        </li>
      ))}</ul>
      <a className="btn borde2 chico" href="#/crews">Ver todas las crews</a>
    </div>
  );
  return seccion ? <section className={seccion}>{bloque}</section> : bloque;
}

// ── 💡 LOS CONSEJOS PARA QUIEN MANDA (Dlx, 15/11/2026: «si la crew tiene problemas ya sea que no haya miembros, que falta
// actividad, etc., que aparezcan tips para ayudar al líder»). Salen de lo que ya se sabe de la crew —su gente, quién jugó
// y hace cuánto, lo que espera respuesta, cómo se entra, el tier— y cada uno trae lo que hay que hacer, con su botón. Se
// ven los tres más urgentes; los demás con «Ver más». Ninguno inventa un número: sin dato, no hay consejo ─────────────
export function consejosCrew(liga, c, mia, T, todas) {
  const out = [];
  const gente = c.gente || [];
  const n = gente.length;
  const max = (todas && todas.max) || 20;
  const rol = mia.rol;
  const manda = rol === 'lider' || rol === 'colider';
  // 🧑 `persona()` y no `liga.T` (18/11/2026): con la tabla sola, una crew de gente más allá del #200 le decía al Líder
  // «Nadie de la crew jugó todavía» aunque hubieran jugado ayer
  const filas = gente.map((g) => liga.persona(g[0])).filter(Boolean);
  const ult = filas.map((f) => (f.ult && f.ult[0]) || '').filter(Boolean).sort().pop() || '';
  const dias = ult ? Math.max(0, Math.floor((liga.ahora - new Date(ult + 'T16:00:00Z')) / DIA)) : null;
  const [tier, , jug, antes] = (T && T.crews && T.crews[c.id]) || [0, 0, 0, null];
  const pend = gente.filter((g) => g[3]);
  const ped = (mia.pedidos || []).length;
  const viejas = (mia.invitados || []).filter((x) => liga.ahora - x.t > 2 * DIA);
  const req = c.req || {};
  const mitad = Math.ceil(n / 2);
  if (manda && ped) out.push({ p: 100, ico: '📨', t: ped === 1 ? 'Alguien quiere entrar' : ped + ' quieren entrar', d: 'Respóndeles: el pedido vence a la semana y se van a otra crew.', b: ['Ver los pedidos', 'pedidos'] });
  if (n === 1) out.push({ p: 95, ico: '🫂', t: 'Estás solo en la crew', d: 'Las crews que crecen arrancan invitando a gente de su servidor. Abajo tienes sugeridos y tu link para compartir.', b: ['Invitar', 'invitar'] });
  else if (n < 5 && n < max) out.push({ p: 70, ico: '➕', t: 'Son ' + n + ': inviten a más', d: 'Con 5 o más que compitan, la crew sube de tier más rápido y no depende de uno solo.', b: ['Invitar', 'invitar'] });
  // 🔓 sólo el Líder (18/11/2026): cambiar cómo se entra es suyo (`puede()` de bot/crews.js), y con `manda` el Colíder
  // veía «Abrirla» y le salía «Tu rango en la crew no te deja hacer eso.»
  if (rol === 'lider' && c.entrada === 'invitacion' && n < 8) out.push({ p: 80, ico: '🔓', t: 'Sólo entran invitados', d: 'Abierta, cualquiera entra en un toque desde la página de Crews. La puedes volver a cerrar cuando quieras.', b: ['Abrirla', 'abrir'] });
  else if (rol === 'lider' && c.entrada === 'pedido' && !ped && n < 5) out.push({ p: 40, ico: '🔓', t: 'Con pedido, cada uno espera tu sí', d: 'Si la abres, entran sin esperar: quien busca crew se suele unir a una abierta.', b: ['Abrirla', 'abrir'] });
  if (rol === 'lider' && (req.rg || req.ev) && n < 8) {
    out.push({ p: 60, ico: '🎯', t: 'Tus requisitos dejan afuera a mucha gente', d: 'Pides ' + [req.rg ? 'letra ' + req.rg + ' o más' : '', req.ev ? req.ev + ' eventos' : ''].filter(Boolean).join(' y ')
      + '. Bajarlos es gratis, y a quien invitas entra igual.', b: ['Cambiarlos', 'req'] });
  }
  if (n > 1 && dias === null) out.push({ p: 85, ico: '🎤', t: 'Nadie de la crew compitió todavía', d: 'Elijan un evento y entren juntos: lo que suma la crew es lo que compite su gente.', b: ['Ver los eventos', 'eventos'] });
  else if (dias !== null && dias > 7) out.push({ p: 90, ico: '💤', t: 'Nadie compitió en ' + dias + ' días', d: 'Una crew quieta baja de tier. Armen una fecha juntos y avísenles por Discord.', b: ['Ver los eventos', 'eventos'] });
  // «Falta 1», no «Faltan 1» (18/11/2026): con 3 o 4 en la crew y uno que jugó, falta uno solo
  else if (n >= 3 && T && jug < mitad) out.push({ p: 50, ico: '📣', t: 'Esta semana ' + (jug === 1 ? 'compitió 1' : 'compitieron ' + jug) + ' de ' + n, d: (mitad - jug === 1 ? 'Falta 1' : 'Faltan ' + (mitad - jug)) + ' para que compita la mitad. La semana cierra el lunes a las 11 AM (hora del este).', b: ['Ver los eventos', 'eventos'] });
  if (T && T.nombres && antes !== null && antes !== undefined && antes > tier && T.sube[tier]) out.push({ p: 75, ico: '📉', t: 'Bajaron a ' + T.nombres[tier], d: 'Con ' + num(T.sube[tier]) + ' puntos en una semana vuelven a subir.', b: null });
  if (pend.length) out.push({ p: 65, ico: '🪪', t: pend.length === 1 ? 'Uno sin verificar' : pend.length + ' sin verificar', d: 'Si no se verifican en Discord Rap Español antes de su fecha, salen de la crew, y mientras tanto no suman. Pásales cómo verificarse.', b: ['Copiar cómo se verifican', 'verificar'] });
  // 🔗 «Ir a tu link» y no «Copiar el link» (18/11/2026): el botón lleva a «Invitar», donde está el que copia de verdad
  // (`LinkRapido`); decía «Copiar» y no tocaba el portapapeles, y quien pegaba en Discord pegaba lo que tenía antes
  if (viejas.length) out.push({ p: 45, ico: '⏳', t: viejas.length === 1 ? 'Una invitación espera hace días' : viejas.length + ' invitaciones esperan hace días', d: 'Escríbeles por Discord, o mándales el link: con el link entran en un toque.', b: ['Ir a tu link', 'link'] });
  const modo = todas && todas.ranking && todas.ranking.modo;
  if (manda && modo === 'reps' && !(c.reps || []).length && n > 1) out.push({ p: 72, ico: '🏅', t: 'Elijan a sus representantes', d: 'El ranking de crews de esta temporada cuenta sólo los puntos de los representantes.', b: ['Elegirlos', 'reps'] });
  return out.sort((a, b) => b.p - a.p);
}

function ConsejosCrew({ xs, ir }) {
  const [todos, setTodos] = useState(false);
  if (!xs.length) return <p className="cw-tips-ok">✓ La crew está al día: nadie espera respuesta y la gente compite.</p>;
  const ver = todos ? xs : xs.slice(0, 3);
  return (
    <div className="cw-tips" role="region" aria-label="Consejos para tu crew">
      <h3 className="cw-h">Consejos para tu crew</h3>
      <ul>{ver.map((x) => (
        <li key={x.t}>
          <span className="cw-tip-i" aria-hidden="true">{x.ico}</span>
          <span className="cw-tip-t"><b>{x.t}</b><small>{x.d}</small></span>
          {x.b ? <button type="button" className="btn borde2 chico" onClick={(e) => ir(x.b[1], e)}>{x.b[0]}</button> : null}
        </li>
      ))}</ul>
      {xs.length > 3 ? <button type="button" className="te-link" onClick={() => setTodos(!todos)}>{todos ? 'Ver menos' : 'Ver ' + (xs.length - 3) + ' más'}</button> : null}
    </div>
  );
}

// 🎯 A QUIÉN INVITAR (15/11/2026, Dlx: «mejores cómo la opción de invitar»): antes había que saber el nombre y escribirlo.
// Sugiere a quien puede entrar —verificado (tiene la carta de Servidor, que llega al verificarse) y sin crew— y le
// importa a la crew: de su servidor, de su país, que el que invita sigue, que jugó hace poco. El objeto vuelve a mirar
// todo al invitar: esto sólo ordena
export function sugeridosCrew(liga, c, mia, n = 6) {
  // 🧑 `persona()` (18/11/2026): con `liga.T` solo, a quien invita desde más allá del #200 le quedaba `liga.yo`, que es la
  // fila de quien mira y no siempre está (o no es la del Líder, como mod): sin servidor ni país, nadie «de tu servidor»
  const yo = liga.persona(mia.de) || liga.yo || {};
  const en = new Set((c.gente || []).map((g) => g[0]));
  const inv = new Set((mia.invitados || []).map((x) => x.k));
  const sigo = new Set(liga.sigue || []);
  return Object.values(liga.T).filter((f) => f && f.k && f.k !== mia.de && !en.has(f.k) && !inv.has(f.k) && (f.c || []).includes('servidor') && !crewDe(f.k))
    .map((f) => {
      const dias = f.ult && f.ult[0] ? Math.max(0, Math.floor((liga.ahora - new Date(f.ult[0] + 'T16:00:00Z')) / DIA)) : 99;
      const porque = [];
      let p = 0;
      if (yo.sv && f.sv === yo.sv) { p += 30; porque.push('de tu servidor'); }
      if (yo.cc && f.cc === yo.cc) { p += 20; porque.push('de tu país'); }
      if (sigo.has(f.k)) { p += 25; porque.push('lo sigues'); }
      if (dias <= 7) { p += 20; porque.push(dias === 0 ? 'compitió hoy' : dias === 1 ? 'compitió ayer' : 'compitió hace ' + dias + ' días'); } else if (dias <= 21) p += 8;
      p += Math.min(f.ev || 0, 20) / 2;
      return { f, p, porque };
    }).filter((x) => x.p >= 20).sort((a, b) => b.p - a.p).slice(0, n);
}

// 🔗 EL LINK, EN UN TOQUE (15/11/2026): copiar el de la crew (el que sirve «hasta que se llene»; si no hay, se arma) o
// compartirlo con lo que tenga el teléfono. Los de 1, 5 o 10 personas siguen en «Más links»
function LinkRapido({ c, mia, va, hacer }) {
  const [txt, setTxt] = useState('');
  const abierto = (mia.links || []).find((l) => !l.max);
  const usar = async (compartir) => {
    let cod = abierto && abierto.cod;
    if (!cod) { const j = await hacer({ accion: 'link_crear', max: 0 }); if (!j) return; cod = j.cod; }
    const u = linkCrew(c.id, cod);
    if (compartir && navigator.share) {
      try { await navigator.share({ title: 'Únete a ' + limpio(c.nombre), text: 'Entra a ' + limpio(c.nombre) + ' en la Liga Global con este link:', url: u }); } catch (e) { /* lo cerró */ }
      return;
    }
    try { await navigator.clipboard.writeText(u); setTxt('Copiado: pásalo por Discord o WhatsApp. Quien entra con él queda adentro.'); } catch (e) { setTxt(u); }
  };
  return (
    <div className="cw-link-r">
      <span className="cw-link-rt"><b>Tu link de invitación</b><small>{abierto ? 'Sirve hasta que se llene la crew · vence el ' + diaCrew(abierto.vence) : 'Quien entra con él queda adentro, sin pedir permiso. Dura 7 días.'}</small></span>
      <span className="cw-acc">
        <button type="button" className="btn verde chico" disabled={va} onClick={() => usar(false)}>Copiar el link</button>
        {typeof navigator !== 'undefined' && navigator.share ? <button type="button" className="btn borde2 chico" disabled={va} onClick={() => usar(true)}>Compartir</button> : null}
      </span>
      {txt ? <small className="cw-link-ok" role="status">{txt}</small> : null}
    </div>
  );
}

// ── el panel de los de adentro ───────────────────────────────────────────────────────────────────────────────────────
// 🧩 `solo`: una sección suelta, para la página de Ajustes (el remake del 16/11/2026: «consejos», «yo», «pedidos»,
// «invitar», «gente», «reps», «crew» o «entrada»). Sin `solo`, todo apilado como antes. `onIr(seccion)`: adónde lleva un
// consejo cuando cada sección es su propia pantalla
export function PanelCrew({ liga, c, solo, onIr, mod = false }) {
  const { mia: mia0, miaMod, todas } = useCrews();
  // 🛠️ como mod (mods.js): lo que ve el Líder de esa crew
  const mia = mod ? miaMod : mia0;
  const { va, msg, hacer, setMsg } = useAccion();
  const [q, setQ] = useState('');
  const busca = useRef(null);
  const todos = usePerfiles(q.trim().length >= 2);
  // 🏅 los representantes que devolvió el objeto, hasta que llegue la lista nueva (18/11/2026): entre la respuesta y la
  // de `pedirCrews(true)` los botones ya estaban prendidos con `c.reps` viejo, y un segundo clic mandaba la lista de
  // antes y deshacía el primero. Vuelve a `c.reps` cuando cambia
  const [repsYa, setRepsYa] = useState(null);
  useEffect(() => setRepsYa(null), [c && c.reps]);
  if (!c || !mia || !mia.crew || mia.crew.id !== c.id) return null;
  const rol = mia.rol;
  const manda = rol === 'lider' || rol === 'colider';
  const invita = manda || rol === 'veterano';
  const maxReps = (todas && todas.ranking && todas.ranking.n) || 5;
  const reps = repsYa || c.reps || [];
  const gente = c.gente || [];
  const nq = norm(q).trim(), nqc = junto(q);
  // 📨 TODOS LOS QUE TIENEN PERFIL, TAMBIÉN LOS QUE ESTÁN EN OTRA CREW (19/10/2026): antes sólo la tabla de la temporada y
  // sin crew, y el buscador decía «nadie» de Velatz (Líder de otra) y de Lil Drako (no jugó la T1)
  const pool = new Map();
  Object.values(liga.T).forEach((f) => { if (f && f.k) pool.set(f.k, f); });
  Object.values(todos || {}).forEach((x) => { if (x && x.f && x.f.k && !pool.has(x.f.k)) pool.set(x.f.k, x.f); });
  const deMiCrew = new Set(gente.map((g) => g[0]));
  const candidatos = nq.length >= 2 ? [...pool.values()].filter((f) => f.k !== mia.de && !deMiCrew.has(f.k)
    && (norm(f.n).includes(nq) || (nqc.length >= 2 && junto(f.n).includes(nqc)))).slice(0, 8) : [];
  const yaInvitados = new Set((mia.invitados || []).map((x) => x.k));
  const llena = gente.length >= ((todas && todas.max) || 20);
  const sug = invita && !llena ? sugeridosCrew(liga, c, mia) : [];
  // 💡 adónde lleva cada consejo: a su bloque (en el shadow root, por eso se busca desde el botón) o la acción directa
  const ve = (x) => !solo || solo === x;
  const ir = (a, e) => {
    const SEC = { invitar: 'invitar', link: 'invitar', pedidos: 'pedidos', reps: 'reps', req: 'entrada' };
    if (onIr && SEC[a]) { onIr(SEC[a]); if (a === 'invitar') setTimeout(() => { if (busca.current) busca.current.focus({ preventScroll: true }); }, 300); return; }
    const raiz = e && e.currentTarget ? e.currentTarget.getRootNode() : document;
    const a_ = (id) => { const el = raiz.getElementById ? raiz.getElementById(id) : null; if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); return el; };
    if (a === 'invitar') { a_('cw-invitar'); setTimeout(() => { if (busca.current) busca.current.focus({ preventScroll: true }); }, 400); }
    else if (a === 'pedidos') a_('cw-pedidos');
    else if (a === 'reps') a_('cw-reps');
    else if (a === 'req') a_('cw-req');
    else if (a === 'link') a_('cw-invitar');
    else if (a === 'abrir') hacer({ accion: 'entrada', entrada: 'abierta' }, 'Listo: la crew está abierta. Entra quien quiera, en un toque.');
    else if (a === 'eventos') location.hash = '#/eventos';
    else if (a === 'verificar') {
      const u = 'https://underlegends.pages.dev' + (window.urlLG ? window.urlLG('#/cuenta/verificar') : '/cuenta/verificar');
      navigator.clipboard.writeText('Para quedarte en ' + limpio(c.nombre) + ' tienes que verificarte en Discord Rap Español: ' + u)
        .then(() => setMsg('Copiado: pégaselo por Discord a los que no se verificaron.'), () => setMsg('Pásales esto: ' + u));
    }
  };
  return (
    <section className="cw-panel" aria-label="Tu crew">
      {manda && ve('consejos') ? <ConsejosCrew xs={consejosCrew(liga, c, mia, liga.d.crews_tiers && liga.d.crews_tiers.nombres ? liga.d.crews_tiers : null, todas)} ir={ir} /> : null}
      {ve('yo') ? <div className="cw-yo">
        <span>Eres <RolCrew rol={rol} /> de <b>{limpio(c.nombre)}</b></span>
        {rol === 'lider' && gente.length > 1 ? <small>Para irte, primero pásale el liderazgo a alguien.</small> : (
          <DosToques className="btn borde2 chico" confirmar={rol === 'lider' ? '¿Cerrar la crew?' : '¿Seguro? Esperas 7 días para otra'}
            disabled={va} onClick={() => hacer({ accion: 'salir' }, rol === 'lider' ? 'La crew se cerró.' : 'Saliste de la crew.')}>
            {rol === 'lider' ? 'Cerrar la crew' : 'Salir de la crew'}</DosToques>
        )}
      </div> : null}
      {msg ? <p role="status" className="cw-msg">{msg}</p> : null}

      {manda && solo === 'pedidos' && !(mia.pedidos || []).length ? <p className="cw-nota">Nadie pidió entrar. Cuando alguien lo pida, aparece acá y te llega a la campana.</p> : null}
      {manda && ve('pedidos') && (mia.pedidos || []).length ? (
        <div className="cw-bloque" id="cw-pedidos">
          <h3 className="cw-h">Quieren entrar · {mia.pedidos.length}</h3>
          <ul className="cw-lista">{mia.pedidos.map((p) => (
            <li key={p.k}>
              <Cara liga={liga} k={p.k} nombre={nombreDe(liga, p.k)} cls="cara cw-cara" />
              <a href={'#/r/' + encodeURIComponent(p.k)}>{nombreDe(liga, p.k)}</a>
              <span className="cw-acc">
                <button type="button" className="btn verde chico" disabled={va} onClick={() => hacer({ accion: 'decidir', a: p.k, si: true })}>Aceptar</button>
                <button type="button" className="btn borde2 chico" disabled={va} onClick={() => hacer({ accion: 'decidir', a: p.k, si: false })}>No</button>
              </span>
            </li>
          ))}</ul>
        </div>
      ) : null}

      {invita && ve('invitar') ? (
        <div className="cw-bloque" id="cw-invitar">
          <h3 className="cw-h">Invitar</h3>
          {llena ? <p className="cw-nota">La crew está llena.</p> : (
            <>
              <LinkRapido c={c} mia={mia} va={va} hacer={hacer} />
              {sug.length ? (
                <div className="cw-sug">
                  <span className="cw-sug-t">Te sugerimos · pueden entrar y no tienen crew</span>
                  <ul>{sug.map(({ f, porque }) => (
                    <li key={f.k}>
                      <a href={'#/r/' + encodeURIComponent(f.k)} className="cw-sug-q"><Cara liga={liga} k={f.k} nombre={f.n} cls="cara cw-sug-c" lazy /><b>{limpio(f.n)}</b></a>
                      <small>{porque.slice(0, 2).join(' · ') || 'activo'}</small>
                      <button type="button" className="btn verde chico" disabled={va} onClick={() => hacer({ accion: 'invitar', a: f.k }, 'Invitación enviada a ' + limpio(f.n) + ': le llega a la campana.')}>Invitar</button>
                    </li>
                  ))}</ul>
                </div>
              ) : null}
              <input ref={busca} type="search" className="cw-busca" value={q} onChange={(e) => setQ(e.target.value)} placeholder="O busca a alguien por su nombre"
                aria-label="Buscar a quién invitar a la crew" enterKeyHint="search" />
              {candidatos.length ? (
                <ul className="cw-lista">{candidatos.map((f) => (
                  <li key={f.k}>
                    <Cara liga={liga} k={f.k} nombre={f.n} cls="cara cw-cara" />
                    <span>{limpio(f.n)}{crewDe(f.k) ? <small className="cw-en"> · en {limpio(crewDe(f.k).c.nombre)}</small> : null}</span>
                    <span className="cw-acc">{yaInvitados.has(f.k) ? <small>Invitado</small>
                      : <button type="button" className="btn verde chico" disabled={va} onClick={() => hacer({ accion: 'invitar', a: f.k }, 'Invitación enviada a ' + limpio(f.n) + '.')}>Invitar</button>}</span>
                  </li>
                ))}</ul>
              ) : nq.length >= 2 ? <p className="cw-nota">{todos ? 'Nadie con ese nombre.' : 'Buscando…'}</p> : null}
              <small className="cw-nota">A quien ya está en otra crew también lo puedes invitar: si acepta, se cambia a la tuya. Sólo pueden entrar los verificados en Discord Rap Español.</small>
            </>
          )}
          {/* 📨 las que esperan respuesta, con cancelar (`desinvitar` existía en el objeto y la página no tenía el botón) */}
          {(mia.invitados || []).length ? (
            <>
              <span className="cw-sug-t">Esperan respuesta · {mia.invitados.length}</span>
              <ul className="cw-lista">{mia.invitados.map((x) => {
                const d = Math.floor((liga.ahora - x.t) / DIA);
                // ⏳ cuánto le queda, con `quedan()` (18/11/2026): decía «vence en 1 días» el último día, y «vence en 7 días»
                // el primero aunque quedaran 6 y pico. Vence a los 7 días de mandarla (VENCE_MS de bot/crews.js)
                const vence = quedan(Math.max(0, x.t + 7 * DIA - liga.ahora)).replace(/^Quedan? /, '');
                return (
                  <li key={x.k}>
                    <Cara liga={liga} k={x.k} nombre={nombreDe(liga, x.k)} cls="cara cw-cara" />
                    <span>{nombreDe(liga, x.k)}<small className="cw-en"> · {d <= 0 ? 'hoy' : d === 1 ? 'hace 1 día' : 'hace ' + d + ' días'}{x.de && x.de !== mia.de ? ' · invitó ' + nombreDe(liga, x.de) : ''} · vence en {vence}</small></span>
                    <span className="cw-acc"><DosToques className="btn borde2 chico" confirmar="¿Cancelarla?" disabled={va} onClick={() => hacer({ accion: 'desinvitar', a: x.k }, 'Invitación cancelada.')}>Cancelar</DosToques></span>
                  </li>
                );
              })}</ul>
            </>
          ) : null}
        </div>
      ) : null}

      {invita && ve('invitar') ? <details className="cw-mas-links"><summary>Más links: para 1, 5 o 10 personas</summary><LinksCrew c={c} mia={mia} va={va} hacer={hacer} /></details> : null}

      {manda && ve('gente') ? (
        <div className="cw-bloque">
          <h3 className="cw-h">La gente</h3>
          {/* «Pásale», con tú (18/11/2026): decía «Pasale» */}
          {gente.some((g) => g[3]) ? (
            <p className="cw-nota">Quien dice «Sin verificar» todavía no es Miembro de Discord Rap Español: tiene hasta esa fecha para
              verificarse o sale de la crew, y mientras tanto no suma. Pásale el link: <a href="#/cuenta/verificar">cómo verificarse</a>.</p>
          ) : null}
          <ul className="cw-lista">{gente.filter((g) => g[0] !== mia.de).map(([k, r, , pend]) => {
            const puedeTocar = rol === 'lider' || r === 'veterano' || r === 'miembro';
            return (
              <li key={k}>
                <Cara liga={liga} k={k} nombre={nombreDe(liga, k)} cls="cara cw-cara" />
                <span>{nombreDe(liga, k)} <RolCrew rol={r} /><SinVerificar hasta={pend} /></span>
                {puedeTocar ? (
                  <span className="cw-acc">
                    <select className="cw-sel" value={r} disabled={va || r === 'lider'} aria-label={'El rango de ' + nombreDe(liga, k)}
                      onChange={(e) => hacer({ accion: 'rol', a: k, rol: e.target.value })}>
                      {(rol === 'lider' ? ['colider', 'veterano', 'miembro'] : ['veterano', 'miembro']).map((x) => <option key={x} value={x}>{ROL_NOMBRE[x]}</option>)}
                      {r === 'lider' ? <option value="lider">{ROL_NOMBRE.lider}</option> : null}
                    </select>
                    {rol === 'lider' ? <DosToques className="btn borde2 chico" confirmar="¿Seguro?" disabled={va} onClick={() => hacer({ accion: 'lider', a: k }, 'Ahora el Líder es ' + nombreDe(liga, k) + '.')}>Hacer Líder</DosToques> : null}
                    <DosToques className="btn borde2 chico" confirmar="¿Sacarlo?" disabled={va} onClick={() => hacer({ accion: 'sacar', a: k })}>Sacar</DosToques>
                  </span>
                ) : null}
              </li>
            );
          })}</ul>
        </div>
      ) : null}

      {manda && ve('reps') ? (
        <div className="cw-bloque" id="cw-reps">
          <h3 className="cw-h">Quiénes los representan · hasta {maxReps}</h3>
          <p className="cw-nota">Cuando el ranking de crews se arma con los representantes, cuentan sólo los puntos de estos.</p>
          <div className="cw-reps">{gente.map(([k]) => {
            const on = reps.includes(k);
            return (
              <label key={k} className={'cw-rep' + (on ? ' on' : '')}>
                <input type="checkbox" checked={on} disabled={va || (!on && reps.length >= maxReps)}
                  onChange={() => hacer({ accion: 'reps', reps: on ? reps.filter((x) => x !== k) : reps.concat(k) },
                    (j) => { if (Array.isArray(j.reps)) setRepsYa(j.reps); })} />
                {nombreDe(liga, k)}
              </label>
            );
          })}</div>
        </div>
      ) : null}

      {rol === 'lider' && (!solo || solo === 'crew' || solo === 'entrada') ? <AjustesLider c={c} va={va} hacer={hacer} setMsg={setMsg} pend={mia.logo_pend} mia={mia} parte={solo} /> : null}
    </section>
  );
}

// 💸 cambiar el nombre (o la sigla) y el logo cuesta Puntos de Tienda; la descripción y los requisitos, gratis y cuando
// quieras (Dlx, 19/10/2026). Los precios los pone el Dashboard y llegan con la crew (`crewMia()`)
function Cuesta({ precio, saldo }) {
  if (!precio) return null;
  return <>Cuesta <b>{num(precio)} Puntos de Tienda</b>{typeof saldo === 'number' ? <> (tienes {num(saldo)})</> : null}.</>;
}

function AjustesLider({ c, va, hacer, setMsg, pend, mia, parte }) {
  const pNombre = (mia && mia.precio_nombre) || 0, pLogo = (mia && mia.precio_logo) || 0;
  const saldo = mia && typeof mia.saldo === 'number' ? mia.saldo : null;
  const corto = (p) => saldo !== null && p > saldo;
  const [nombre, setNombre] = useState(c.nombre);
  const [sigla, setSigla] = useState(c.sigla || '');
  const [desc, setDesc] = useState(c.desc || '');
  const [logo, setLogo] = useState(null);
  const [subiendo, setSubiendo] = useState(false);
  // la pestaña abre en lo que la crew usa hoy: una imagen, «Subir mi logo»; un escudo (o nada), «Armar escudo»
  const [armarEsc, setArmarEsc] = useState(() => !/^https:/.test(c.logo || ''));
  const [esc, setEsc] = useState(() => leerEscudo(c.logo) || delNombre(c.nombre));
  const [rg, setRg] = useState((c.req && c.req.rg) || '');
  const [ev, setEv] = useState(String((c.req && c.req.ev) || 0));
  const verE = !parte || parte === 'entrada', verC = !parte || parte === 'crew';
  return (
    <div className="cw-bloque">
      {verE ? <>
      <h3 className="cw-h">Cómo se entra</h3>
      <div className="cw-reps">{Object.entries(ENTRADA_NOMBRE).map(([k, t]) => (
        <label key={k} className={'cw-rep' + (c.entrada === k ? ' on' : '')}>
          <input type="radio" name="cw-entrada" checked={c.entrada === k} disabled={va} onChange={() => hacer({ accion: 'entrada', entrada: k })} />{t}
        </label>
      ))}</div>
      {/* 🎯 lo que pide para entrar, como los trofeos mínimos de un clan (19/10/2026): se mira al pedir o al unirse a una
          abierta, no al aceptar una invitación (bot/crews.js `faltaReq()`) */}
      <h3 className="cw-h" id="cw-req">Qué pide para entrar</h3>
      <form className="cw-fila" onSubmit={(e) => { e.preventDefault(); hacer({ accion: 'req', req: { rg, ev: Number(ev) || 0 } }, 'Listo: así se ve en la página de crews.'); }}>
        <label className="cw-req-l">Letra mínima
          <select className="cw-sel" value={rg} onChange={(e) => setRg(e.target.value)}>
            <option value="">Ninguna</option>
            {LETRAS.map((x) => <option key={x} value={x}>{x} o más</option>)}
          </select>
        </label>
        <label className="cw-req-l">Eventos en la temporada
          <input className="cw-busca cw-req-n" type="number" min={0} max={100} inputMode="numeric" value={ev} onChange={(e) => setEv(e.target.value)} />
        </label>
        <button type="submit" className="btn borde2 chico" disabled={va}>Guardar</button>
      </form>
      <small className="cw-nota">Se mira cuando alguien pide entrar o se une a una abierta. A quien invitas, entra igual. Cambiarlo es gratis.</small>
      </> : null}
      {verC ? <>
      <h3 className="cw-h">El nombre</h3>
      <form className="cw-fila" onSubmit={(e) => {
        e.preventDefault();
        hacer({ accion: 'nombre', nombre, sigla }, (r) => (r && r.precio ? 'Listo: se cobraron ' + num(r.precio) + ' Puntos de Tienda.' : 'Listo.'));
      }}>
        <input className="cw-busca" value={nombre} maxLength={24} onChange={(e) => setNombre(e.target.value)} aria-label="El nombre de la crew" />
        <input className="cw-busca cw-sigla" value={sigla} maxLength={4} required minLength={2} onChange={(e) => setSigla(e.target.value)} placeholder="Sigla" aria-label="La sigla" />
        <button type="submit" className="btn borde2 chico" disabled={va || ((nombre !== c.nombre || sigla.toUpperCase() !== (c.sigla || '')) && corto(pNombre))}>
          {pNombre ? 'Guardar · ' + num(pNombre) : 'Guardar'}</button>
      </form>
      <small className="cw-nota"><Cuesta precio={pNombre} saldo={saldo} /> El nombre se cambia una vez cada 30 días. La sigla es obligatoria.</small>
      <h3 className="cw-h">El logo</h3>
      {/* 🗂️ las dos maneras, al mismo nivel (16/11/2026): la imagen propia era un enlace chico y casi nadie la encontraba */}
      <ModoLogo modo={armarEsc ? 'armar' : 'subir'} setModo={(m) => setArmarEsc(m === 'armar')} />
      {armarEsc ? (
        <div className="cw-bloque ae-lider">
          <ArmarEscudo e={esc} setE={setEsc} sigla={c.sigla} />
          <div className="cw-fila">
            <button type="button" className="btn verde chico" disabled={va || corto(pLogo)}
              onClick={async () => { await hacer({ accion: 'logo', escudo: codigoEscudo(esc) }, 'Listo: ya se ve el escudo nuevo.'); }}>
              {pLogo ? 'Usar este escudo · ' + num(pLogo) : 'Usar este escudo'}</button>
          </div>
        </div>
      ) : (
        <div className="cw-fila">
          <ElegirLogo vista={logo ? logo[1] : (/^https:/.test(c.logo || '') ? c.logo : '')} chico onElegido={(b, u) => setLogo([b, u])} onError={setMsg} />
          {logo && !subiendo ? <button type="button" className="btn verde chico" disabled={va || corto(pLogo)}
            onClick={async () => {
              setSubiendo(true);
              const j = await hacer({ accion: 'logo', img: await aBase64(logo[0]) }, (r) => 'Listo.' + msgLogo(r));
              setSubiendo(false);
              if (j) setLogo(null);
            }}>{pLogo ? 'Subir el logo · ' + num(pLogo) : 'Subir el logo'}</button> : null}
        </div>
      )}
      {pLogo ? <small className="cw-nota"><Cuesta precio={pLogo} saldo={saldo} /> Si la Liga no aprueba una imagen, te la devolvemos.</small> : null}
      {subiendo ? <Cargando titulo="Subiendo el logo de la crew" etapas={ETAPAS_LOGO} /> : null}
      {pend ? <small className="cw-nota">Tu logo nuevo espera que lo revise la Liga.</small> : null}
      <h3 className="cw-h">La descripción <small className="cw-en">· gratis</small></h3>
      <form className="cw-crear" onSubmit={(e) => { e.preventDefault(); hacer({ accion: 'desc', desc: desc.trim() }, 'Listo.'); }}>
        <textarea className="cw-busca cw-desc-in" value={desc} maxLength={160} minLength={10} required rows={2} onChange={(e) => setDesc(e.target.value)}
          aria-label="La descripción de la crew" />
        <button type="submit" className="btn borde2 chico" disabled={va}>Guardar</button>
      </form>
      </> : null}
    </div>
  );
}

// ── en un perfil: «Invitar a mi crew» ───────────────────────────────────────────────────────────────────────────────
export function InvitarACrew({ k, nombre }) {
  const { mia } = useCrews();
  const { va, msg, hacer } = useAccion();
  const suya = crewDe(k);
  if (!mia || !mia.crew || !['lider', 'colider', 'veterano'].includes(mia.rol) || k === mia.de || (suya && suya.c.id === mia.crew.id)) return null;
  const ya = (mia.invitados || []).some((x) => x.k === k);
  return (
    <span className="cw-inv-b">
      <button type="button" className="btn borde chico" disabled={va || ya}
        onClick={() => hacer({ accion: 'invitar', a: k }, 'Invitación enviada.')}>{ya ? 'Invitado a ' + limpio(mia.crew.nombre) : 'Invitar a mi crew'}</button>
      {msg ? <small role="status" className="cw-msg">{msg}</small> : null}
    </span>
  );
}

// ── Mi cuenta → Mi crew ──────────────────────────────────────────────────────────────────────────────────────────────
/**
 * 🧱 ARMAR UNA CREW: el formulario, con su precio y qué sigue después (invitar; la primera semana se fue el 15/11/2026). Vive en la página de Crews (Dlx,
 * 19/10/2026: «la gente no sabe dónde crear crews… quizás necesite estar en crews») y Mi crew manda ahí: hasta ese día
 * estaba sólo en Mi cuenta → Mi crew, detrás de las pestañas, y el botón de Crews te mandaba a otra página. `mia` viene
 * verificado y sin crew (quien llama ya lo miró).
 */
// 🧱 FUNDAR UNA CREW EN UNA PANTALLA (el remake de las crews, Dlx 29/10/2026: «Me gusta todo»). De los cuatro frenos que
// tenía fundar —verificarse, 2.500 PdT, subir un logo que pase el filtro y escribir la descripción—, los dos últimos se
// vuelven un toque: el ESCUDO ARMADO es el logo (escudo.jsx; la imagen propia sigue, opcional) y el LEMA es la
// descripción, elegido o escrito. La sigla se sugiere del nombre y la entrada viene en «abierta» (28 de 29 crews pedían
// aprobación: nadie entraba en un toque). Las reglas no cambian: las mira bot/crews.js
const LEMAS = ['Del barrio pa’l mundo', 'Pura calle, puro flow', 'Nadie nos regala nada', 'Rimas que pesan', 'La tarima es nuestra casa'];
export const ENTRADA_CORTA = { abierta: 'Cualquiera, en un toque', pedido: 'Con pedido', invitacion: 'Sólo invitados' };
const ETAPAS_ESCUDO = [[0, 'Armando la crew'], [6000, 'Ya casi']];

/** 🗂️ Las dos maneras de tener logo, como pestañas: armarlo con las piezas de la Liga o subir una imagen propia. */
function ModoLogo({ modo, setModo }) {
  return (
    <div className="ae-modo" role="tablist" aria-label="Cómo armar el logo">
      {[['armar', '🛡️ Armar escudo'], ['subir', '🖼️ Subir mi logo']].map(([k, t]) => (
        <button key={k} type="button" role="tab" aria-selected={modo === k} className={modo === k ? 'on' : ''} onClick={() => setModo(k)}>{t}</button>
      ))}
    </div>
  );
}

/** 🛡️ Armar el escudo: forma, símbolo, división, borde y tres colores. `e` y `setE` los lleva quien lo usa (la vista
 *  grande, también). `sigla`: la de la crew, para el símbolo de la sigla. */
export function ArmarEscudo({ e, setE, sigla }) {
  const HOY = piezasHoy(crewsAbiertas());
  const otro = () => {
    const r = (xs) => xs[Math.floor(Math.random() * xs.length)];
    const a = r(COLORES);
    let b = r(COLORES);
    while (b === a) b = r(COLORES);
    let c = r(COLORES);
    while (c === a || c === b) c = r(COLORES);
    setE({ forma: r(HOY.forma), simb: r(HOY.simb), a, b, c, div: r(HOY.div), borde: r(HOY.borde) });
  };
  const div = e.div || 'liso';
  // ⚠️ el tercer color no puede ser el del símbolo ni el del fondo: el símbolo desaparecía sobre la mitad dividida
  // (medido el 16/11/2026: un escudo sin nombre traía el tercero igual al símbolo). Se corrige solo al elegir
  const arreglar = (x) => {
    if (((x.div || 'liso') !== 'liso' || x.borde === 'doble') && (!x.c || x.c === x.a || x.c === x.b)) {
      return { ...x, c: ['0e0e10', 'f6f6f6', 'c9a227', ...COLORES].find((k) => k !== x.a && k !== x.b) };
    }
    return x;
  };
  const elegir = (x) => setE(arreglar(x));
  const color = (cual, t, aria) => (
    <div className="ae-fila" role="radiogroup" aria-label={aria}>
      <span className="ae-t">{t}</span>
      <span className="ae-sw">{COLORES.map((c) => (
        <button key={c} type="button" role="radio" aria-checked={(e[cual] || e.b) === c} aria-label={'#' + c} className={(e[cual] || e.b) === c ? 'on' : ''}
          style={{ background: '#' + c }} disabled={(cual === 'a' && e.b === c) || (cual === 'b' && e.a === c) || (cual === 'c' && (e.a === c || e.b === c))}
          onClick={() => elegir({ ...e, [cual]: c })} />
      ))}</span>
    </div>
  );
  // cada botón muestra el escudo de ahora con esa pieza cambiada: se elige mirando el resultado, no la pieza suelta
  const grilla = (campo, t, claves, nombres, cls) => (
    <div className="ae-fila" role="radiogroup" aria-label={'El ' + t.toLowerCase()}>
      <span className="ae-t">{t}</span>
      <span className={'ae-grilla ' + cls}>{claves.map((k) => (
        <button key={k} type="button" role="radio" aria-checked={(e[campo] || '') === k} title={nombres[k]} className={(e[campo] || '') === k ? 'on' : ''}
          onClick={() => elegir({ ...e, [campo]: k })}><Escudo e={arreglar({ ...e, [campo]: k })} sigla={sigla} titulo={nombres[k]} /></button>
      ))}</span>
    </div>
  );
  // el símbolo, solo y grande: dentro de un escudo chico no se distinguía (medido: 55 px de botón, el dibujo en ~25)
  const glifo = (x) => (x === 'sigla'
    ? <svg viewBox="0 0 100 100" role="img" aria-label={NOMBRE_SIMBOLO[x]}><text x="50" y="50" dy="0.35em" textAnchor="middle" fill="currentColor"
      fontSize={String(sigla || 'ABC').length > 3 ? 30 : 38} fontWeight="900" style={{ fontFamily: 'inherit' }}>{(sigla || 'ABC').slice(0, 4)}</text></svg>
    : <svg viewBox="0 0 100 100" role="img" aria-label={NOMBRE_SIMBOLO[x]}><path d={SIMBOLOS[x]} fill={esTrazo(x) ? 'none' : 'currentColor'}
      fillRule={x === 'vinilo' || x === 'dado' ? 'evenodd' : undefined} stroke="currentColor" strokeWidth={esTrazo(x) ? 7 : 2}
      strokeLinecap="round" strokeLinejoin="round" /></svg>);
  return (
    <div className="ae">
      {grilla('forma', 'Forma', HOY.forma, NOMBRE_FORMA, 'f')}
      <div className="ae-fila" role="radiogroup" aria-label="El símbolo">
        <span className="ae-t">Símbolo</span>
        <span className="ae-grilla s">{HOY.simb.map((x) => (
          <button key={x} type="button" role="radio" aria-checked={e.simb === x} title={NOMBRE_SIMBOLO[x]} className={e.simb === x ? 'on' : ''}
            onClick={() => elegir({ ...e, simb: x })}>{glifo(x)}</button>
        ))}</span>
      </div>
      {grilla('div', 'División', HOY.div, NOMBRE_DIVISION, 'd')}
      {grilla('borde', 'Borde', HOY.borde, NOMBRE_BORDE, 'b')}
      {color('a', 'Fondo', 'El color del fondo')}
      {div !== 'liso' || e.borde === 'doble' ? color('c', div !== 'liso' ? 'División' : 'Ribete', 'El color de la división y el ribete') : null}
      {color('b', 'Símbolo', 'El color del símbolo')}
      {e.simb === 'sigla' ? <small className="cw-nota">La sigla del escudo cambia sola si cambias la de la crew.</small> : null}
      <button type="button" className="btn borde2 chico ae-otro" onClick={otro}>🎲 Otro al azar</button>
    </div>
  );
}

export function CrearCrew({ mia }) {
  const { va, msg, hacer, setMsg } = useAccion();
  const [nombre, setNombre] = useState('');
  const [sigla, setSigla] = useState('');
  const [siglaTocada, setSiglaTocada] = useState(false);
  const [lema, setLema] = useState(LEMAS[0]);
  const [propio, setPropio] = useState(false);
  const [esc, setEsc] = useState(null);
  const [logo, setLogo] = useState(null);
  const [conImagen, setConImagen] = useState(false);
  const [entrada, setEntrada] = useState('abierta');
  const [armando, setArmando] = useState(false);
  const precio = mia.precio ?? 2500;
  const espera = mia.espera_ms > 0;
  // el escudo sigue al nombre hasta que se toca: es el mismo que la crew tendría sin logo (`delNombre()`)
  const e = esc || delNombre(nombre.trim() || 'crew');
  const sg = siglaTocada ? sigla : sugerirSigla(nombre);
  const usaImagen = conImagen && logo;
  return (
    <div className="cw-bloque cw-armar">
      <h3 className="cw-h">Funda tu crew</h3>
      {/* la vista previa: así se va a ver en la página de crews */}
      <div className="ae-vista">
        <span className="ae-vista-e">{usaImagen ? <img src={logo[1]} alt="" /> : <Escudo e={e} sigla={sg} />}</span>
        <span className="ae-vista-t">
          <b>{nombre.trim() || 'Tu crew'}</b>
          <small>{sg ? '[' + sg + '] · ' : ''}{ENTRADA_CORTA[entrada]} · 1/{mia.max || 20}</small>
          {lema.trim() ? <i>«{lema.trim()}»</i> : null}
        </span>
      </div>
      {/* «en 1 día», no «en 1 días» (18/11/2026): el último día de la espera de 7 */}
      {espera ? <p className="cw-nota">Saliste de una crew hace poco: puedes fundar la tuya en {enDias(mia.espera_ms)}.</p> : null}
      <form className="cw-crear" onSubmit={async (ev) => {
        ev.preventDefault();
        if (armando) return;
        if (conImagen && !logo) { setMsg('Elige la imagen, o vuelve al escudo armado.'); return; }
        setArmando(true);
        const base = { accion: 'crear', nombre: nombre.trim(), sigla: sg.trim(), desc: lema.trim(), entrada };
        await hacer(usaImagen ? { ...base, img: await aBase64(logo[0]) } : { ...base, escudo: codigoEscudo(e) },
          (j) => '¡Nació tu crew! Ahora invita a tu gente: en su página tienes sugeridos y un link para compartir.' + msgLogo(j));
        setArmando(false);
      }}>
        <fieldset className="cw-campos" disabled={armando}>
          <div className="ae-dos">
            <label>Nombre<input className="cw-busca" value={nombre} maxLength={24} required minLength={3} onChange={(ev) => setNombre(ev.target.value)} placeholder="Los del Sur" /></label>
            <label>Sigla<input className="cw-busca cw-sigla" value={sg} maxLength={4} required minLength={2} pattern="[\p{L}\p{N}]{2,4}" title="De 2 a 4 letras o números"
              onChange={(ev) => { setSiglaTocada(true); setSigla(ev.target.value); }} placeholder="LDS" /></label>
          </div>
          {siglaTocada ? null : <small className="cw-nota ae-ayuda">La sigla sale sola del nombre; puedes cambiarla.</small>}
          <fieldset className="cw-reps ae-bloque"><legend>Logo</legend>
            <ModoLogo modo={conImagen ? 'subir' : 'armar'} setModo={(m) => setConImagen(m === 'subir')} />
            {conImagen ? (
              <div className="cw-logo-campo">
                <ElegirLogo vista={logo && logo[1]} onElegido={(b, u) => setLogo([b, u])} onError={setMsg} />
                <small>Cuadrado, se ve en un círculo. Pasa por el filtro automático: nada de desnudos, sangre, odio ni datos personales.</small>
              </div>
            ) : <ArmarEscudo e={e} setE={setEsc} sigla={sg} />}
          </fieldset>
          <fieldset className="cw-reps ae-bloque"><legend>Lema <small>(lo que se lee de la crew)</small></legend>
            <span className="ae-chips">
              {LEMAS.map((l) => <button key={l} type="button" className={!propio && lema === l ? 'on' : ''} aria-pressed={!propio && lema === l}
                onClick={() => { setPropio(false); setLema(l); }}>«{l}»</button>)}
              <button type="button" className={propio ? 'on' : ''} aria-pressed={propio} onClick={() => { setPropio(true); setLema(''); }}>✏️ Escribir el mío</button>
            </span>
            {propio ? <textarea className="cw-busca cw-desc-in" value={lema} maxLength={160} minLength={10} required rows={2} autoFocus
              onChange={(ev) => setLema(ev.target.value)} placeholder="Quiénes son, de dónde, qué buscan (10 a 160 letras, sin links)" aria-label="Tu lema" /> : null}
          </fieldset>
          <fieldset className="cw-reps ae-bloque"><legend>¿Quién entra?</legend>
            <span className="ae-chips">{Object.entries(ENTRADA_CORTA).map(([k, t]) => (
              <button key={k} type="button" className={entrada === k ? 'on' : ''} aria-pressed={entrada === k} onClick={() => setEntrada(k)}>{t}</button>
            ))}</span>
            <small className="cw-nota">{ENTRADA_NOMBRE[entrada]}. Lo cambias cuando quieras.</small>
          </fieldset>
        </fieldset>
        <p className="cw-nota cw-aviso-semana">Después invitas a tu gente: en la página de la crew tienes sugeridos de tu servidor y un link para compartir. La crew no vence.</p>
        {armando ? <Cargando titulo="Armando tu crew" etapas={usaImagen ? ETAPAS_CREAR : ETAPAS_ESCUDO} /> : (
          <button type="submit" className="btn verde ae-fundar" disabled={va || espera || (typeof mia.saldo === 'number' && mia.saldo < precio)}>
            Fundar · {num(precio)} Puntos de Tienda</button>
        )}
        {typeof mia.saldo === 'number' ? <small className="cw-nota">Tienes {num(mia.saldo)}. Hasta {mia.max || 20} raperos; tú eres el Líder.</small> : null}
      </form>
      {msg ? <p role="status" className="cw-msg">{msg}</p> : null}
    </div>
  );
}

/** ⭕ El anillo de la semana: qué parte de la crew ya jugó. `pct` de 0 a 100; lo de adentro, `children`. */
export function Anillo({ pct, tam = 120, grosor = 11, children }) {
  const r = (tam - grosor) / 2 - 1, L = 2 * Math.PI * r, p = Math.max(0, Math.min(100, pct || 0));
  return (
    <span className="anillo" style={{ width: tam, height: tam }}>
      <svg width={tam} height={tam} viewBox={'0 0 ' + tam + ' ' + tam} aria-hidden="true">
        <circle className="anillo-f" cx={tam / 2} cy={tam / 2} r={r} fill="none" strokeWidth={grosor} />
        {p ? <circle cx={tam / 2} cy={tam / 2} r={r} fill="none" stroke="#F2B705" strokeWidth={grosor} strokeDasharray={(L * p) / 100 + ' ' + L}
          transform={'rotate(-90 ' + tam / 2 + ' ' + tam / 2 + ')'} /> : null}
      </svg>
      <span className="anillo-in">{children}</span>
    </span>
  );
}

/**
 * 🏠 LA CASA DE LA CREW (el remake, 29/10/2026): lo que hace volver cada semana, arriba de todo en su página. Cuántos de
 * la crew ya jugaron esta semana —en grande, como la meta compartida de los clanes de Brawl Stars y Clash Royale— y
 * quién sumó y quién falta, con su cara (Ren y otros, 2012: ver la actividad de tu grupo duplica las visitas).
 * Los puntos de cada uno salen de las divisiones de la semana (`ptsSemana()`), los mismos que suma el tier.
 */
export function CasaCrew({ liga, c, T }) {
  const pts = ptsSemana(liga);
  const ks = (c.gente || []).map((g) => g[0]);
  if (!ks.length) return null;
  const jugT = ((T && T.crews && T.crews[c.id]) || [0, 0, 0])[2];
  const sumaron = ks.filter((k) => (pts.get(k) || 0) > 0).sort((a, b) => (pts.get(b) || 0) - (pts.get(a) || 0));
  const faltan = ks.filter((k) => !((pts.get(k) || 0) > 0));
  // sin divisiones en el payload, el número de la crew (bot/crews_tiers.py)
  const jug = pts.size ? sumaron.length : jugT;
  const pct = Math.round((100 * jug) / ks.length);
  const mitad = Math.ceil(ks.length / 2);
  return (
    <div className="casa">
      {c.desc ? <p className="casa-lema">«{c.desc}»</p> : null}
      <div className="casa-sem">
        <Anillo pct={pct}><b>{pct}%</b><small>compitió</small></Anillo>
        <p className="casa-t"><b>{jug} de {ks.length}</b> ya {jug === 1 ? 'compitió' : 'compitieron'} esta semana.{' '}
          {/* «Falta 1», no «Faltan 1» (18/11/2026): cada lunes, en una crew de 1 o 2 */}
          {jug >= mitad ? <span className="casa-ok">Ya compitió la mitad de la crew.</span>
            : <>{mitad - jug === 1 ? 'Falta' : 'Faltan'} <b className="casa-n">{mitad - jug}</b> para que compita la mitad.</>}
          <small>La semana cierra el lunes a las 11 AM (hora del este).</small></p>
      </div>
      {pts.size ? (
        <div className="casa-caras">
          {sumaron.length ? <div><span className="casa-et">Sumaron</span><span className="casa-fila">{sumaron.map((k) => (
            <a key={k} href={'#/r/' + encodeURIComponent(k)} title={nombreDe(liga, k) + ' · ' + num(pts.get(k)) + ' pts'}>
              <Cara liga={liga} k={k} nombre={nombreDe(liga, k)} cls="cara casa-cara" lazy /><small>{num(pts.get(k))}</small></a>))}</span></div> : null}
          {faltan.length ? <div><span className="casa-et">Todavía no</span><span className="casa-fila">{faltan.map((k) => (
            <a key={k} href={'#/r/' + encodeURIComponent(k)} title={nombreDe(liga, k)}>
              <Cara liga={liga} k={k} nombre={nombreDe(liga, k)} cls="cara casa-cara apagada" lazy /></a>))}</span></div> : null}
        </div>
      ) : null}
    </div>
  );
}

/** 🔑 La sesión de Discord venció (13/11/2026): el navegador recuerda quién eres, pero hay que volver a entrar. */
export function EntrarDeNuevo() {
  return (
    <div className="cw-bloque">
      <p className="cu-d">Tu sesión de Discord venció: entra de nuevo para ver tu crew, fundar una o aceptar una invitación.</p>
      <button type="button" className="btn verde" onClick={() => { if (window.urlLogin) location.href = window.urlLogin('s'); }}>Entrar con Discord</button>
    </div>
  );
}

export function MiCrew({ liga, dc }) {
  const { mia, miaNo, miaFallo } = useCrews();
  const { va, msg, hacer, setMsg } = useAccion();
  if (!dc) return <p className="cu-d">Entra con Discord para armar tu crew o aceptar una invitación.</p>;
  if (!mia && miaNo) return <EntrarDeNuevo />;
  // ⚠️ si el pedido falló por algo que no es la sesión (un 429, un 500, Discord ocupado, sin red), se dice y se reintenta
  // (18/11/2026): `miaNo` es sólo la sesión vencida, y esto se quedaba en «Mirando tu crew…» para siempre
  if (!mia && miaFallo) {
    return <p className="cu-d">{(window.errorCuenta && window.errorCuenta(miaFallo)) || 'No pude traer tu crew.'}{' '}
      <button type="button" className="btn borde2 chico" onClick={() => pedirMia(true)}>Probar de nuevo</button></p>;
  }
  if (!mia) return <p className="cu-d">Mirando tu crew…</p>;
  if (!mia.de) return <p className="cu-d">Las crews son de los Miembros de Discord Rap Español: <a href="#/cuenta/verificar">verifícate</a> y arma la tuya o súmate a una.</p>;
  if (mia.crew) {
    return (
      <div className="cw-mia">
        {msg ? <p role="status" className="cw-msg cw-listo">{msg}</p> : null}
        <p className="cu-d">Eres <RolCrew rol={mia.rol} /> de <a href={enlaceCrew(mia.crew.id)}><b>{limpio(mia.crew.nombre)}</b></a> · {mia.crew.gente.length} de {mia.max}.</p>
        {mia.logo_pend ? <p className="cu-d">🖼️ El logo de tu crew espera que lo revise la Liga: te avisamos en la campana cuando se vea.</p> : null}
        {(mia.inv || []).length ? (
          <div className="cw-bloque">
            <h3 className="cw-h">Te invitaron a otra crew</h3>
            <ul className="cw-lista">{mia.inv.map((x) => (
              <li key={x.crew}>
                <a href={enlaceCrew(x.crew)}><b>{limpio(x.nombre)}</b></a>
                <small>te invitó {nombreDe(liga, x.de)}</small>
                <span className="cw-acc">
                  <button type="button" className="btn verde chico" disabled={va || mia.rol === 'lider'}
                    onClick={() => hacer({ accion: 'responder', crew: x.crew, si: true }, '¡Te cambiaste a ' + limpio(x.nombre) + '!')}>Aceptar y cambiarme</button>
                  <button type="button" className="btn borde2 chico" disabled={va} onClick={() => hacer({ accion: 'responder', crew: x.crew, si: false })}>No</button>
                </span>
              </li>
            ))}</ul>
            <small className="cw-nota">{mia.rol === 'lider' ? 'Eres Líder: para cambiarte, primero pásale el liderazgo a alguien de tu crew.'
              : 'Si aceptas, dejas ' + limpio(mia.crew.nombre) + ' y por 7 días no te puedes cambiar de nuevo.'}</small>
          </div>
        ) : null}
        <label className="cw-pref">
          <input type="checkbox" checked={mia.recibe !== false} disabled={va}
            onChange={(e) => hacer({ accion: 'pref_inv', si: e.target.checked }, e.target.checked ? 'Vas a recibir invitaciones de otras crews.' : 'Ya no vas a recibir invitaciones de otras crews.')} />
          Recibir invitaciones de otras crews
        </label>
        <a className="btn verde chico" href={enlaceCrew(mia.crew.id)}>Ir a la crew</a>
      </div>
    );
  }
  const espera = mia.espera_ms > 0;
  return (
    <div className="cw-mia">
      {(mia.inv || []).length ? (
        <div className="cw-bloque">
          <h3 className="cw-h">Te invitaron</h3>
          <ul className="cw-lista">{mia.inv.map((x) => (
            <li key={x.crew}>
              <a href={enlaceCrew(x.crew)}><b>{limpio(x.nombre)}</b></a>
              <small>te invitó {nombreDe(liga, x.de)}</small>
              <span className="cw-acc">
                <button type="button" className="btn verde chico" disabled={va || espera} onClick={() => hacer({ accion: 'responder', crew: x.crew, si: true }, '¡Entraste!')}>Aceptar</button>
                <button type="button" className="btn borde2 chico" disabled={va} onClick={() => hacer({ accion: 'responder', crew: x.crew, si: false })}>No</button>
              </span>
            </li>
          ))}</ul>
        </div>
      ) : null}
      {(mia.ped || []).length ? <p className="cu-d">Pediste entrar a {mia.ped.map((x) => limpio(x.nombre)).join(', ')}: falta que te acepten.</p> : null}
      {espera ? <p className="cu-d">Saliste de una crew hace poco: puedes entrar a otra o armar la tuya en {enDias(mia.espera_ms)}.</p> : null}
      {!espera ? <CrewsParaVos liga={liga} /> : null}
      {/* 🧱 el formulario se mudó a la página de Crews (Dlx, 19/10/2026: «la gente no sabe dónde crear crews»): acá, el camino */}
      <div className="cw-bloque">
        <h3 className="cw-h">Arma tu crew</h3>
        <p className="cu-d">Las crews se arman y se buscan en la página de Crews. Armar una cuesta <b>{num(mia.precio ?? 2500)} Puntos de Tienda</b>{typeof mia.saldo === 'number' ? <> (tienes {num(mia.saldo)})</> : null}.</p>
        <div className="cw-fila"><a className="btn verde" href="#/crews?armar=1">Armar mi crew</a><a className="btn borde2" href="#/crews">Ver las crews</a></div>
      </div>
      {msg ? <p role="status" className="cw-msg">{msg}</p> : null}
    </div>
  );
}
