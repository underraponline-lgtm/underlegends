// 🤝 SOCIOS, EL REMAKE (02/11/2026). Dlx: «terminar de remakear las restantes»; para todos desde el mismo día («Publica
// y haz todo»), en lugar de socios.jsx. Lo mismo, ordenado con lo que dejó el research de 21st
// (scratchpad/remake2/research_tienda_salon_guia_socios.md):
// - EL MURO DE LOGOS EN LA PORTADA: cada servidor, con su color, lleva a su tarjeta.
// - LOS QUE YA JUGARON, EN TARJETA Y CON SU ORDEN («01, 02…», por puntos); LOS QUE TODAVÍA NO, en renglones cortos bajo
//   «Esperando su primer evento»: una tarjeta entera para decir «todavía nada» era la mitad de la lista.
// - LAS REDES COMO UN DIRECTORIO PAREJO (celdas iguales, ninguna sola en su fila), y los videos en una fila que se desliza
//   en el celular.
// - SUMAR TU SERVIDOR EN TRES PASOS, con lo que pide al lado del botón, y LO QUE HACE EL BOT Y LO QUE NUNCA HACE en dos
//   columnas: el miedo es el «bot de raid» (Dlx, 02/10/2026), y lo que ayuda es decirlo claro.
// ⚠️ LO QUE DICE TIENE QUE SER VERDAD HOY, como en socios.jsx: lo que gana cada servidor es `QUE_GANA` (sumar.jsx), lo
// que hace el bot es lo medido (lee anuncios y llaves, crea la invitación, y desde el 07/10/2026 publica el aviso de cada
// evento en el chat de los servidores que tienen prendido el bot en vivo). Lo que pide para sumarse: 300 miembros, se
// recomiendan 500 (Dlx, 18/10/2026), y escribirle a @itsdlx; lo demás se habla con él. Si algo cambia, se cambia acá.
//
// 🏁 6.77, CON LA ESTRUCTURA DE LA LLAVE (Dlx, 19/11/2026, «Haz todos» y, a la maqueta
// https://claude.ai/artifact/UZ1dJSxJT5vmZynCXfHm6Y, «A + la cartelera de B»): arriba, en la escena, la franja de
// cuatro números, LA GUERRA DE ESTA SEMANA (los pares, cada uno con su multiplicador contra el de la semana pasada, y
// quién ganó la anterior) y una columna con la tabla de servidores en barras —cada barra lleva a su cartel, como el muro
// de logos de antes— y «Unirme a los Tier 1». Abajo, en el papel, LA CARTELERA: un cartel por servidor con la carta de
// Servidor de su mejor (sin carta, su logo en su color), en pestañas por tier. Las piezas de la escena son las `rka-`
// del Ranking (ranking_a.jsx); lo de Socios, con `sk-`. Lo de más abajo (lo que publican, sumar tu servidor, la Liga en
// números) no cambió.
//
// 🧭 02/12/2026, la revisión de Dlx página por página: la guerra de la semana baja a su propio lugar, debajo de los
// servidores (arriba queda «Dónde jugar esta semana», que es lo que hace falta para elegir); los 19 socios van en la misma
// grilla (los que esperan su primer evento ya no quedan aparte, en chico: se leía como que eran 16); el cartel es más
// ancho y con fondo propio; qué da cada tier, en una tabla de ✓; y la lista se filtra por actividad, por lo que ofrece y
// por el país de su gente.
import { useState } from 'react';
import { PAIS, limpio, mult, num, siglaDe, utc } from './liga.js';
import { Algunos, Bandera, Carta, Compartir, Ico, Sec, enlace } from './piezas.jsx';
import { LaLiga } from './medio.jsx';
import { REDES } from './servidor.jsx';
import { Miniatura, abrirVideo } from './video.jsx';
import CSS_VIEJO from './css/socios.css?inline';
import CSS_PAGINA from './css/socios2.css?inline';
import { usarCss } from './css.js';
import FondoVideo from './fondovideo.jsx';
import { UnirseTier1, tier1De } from './unirse.jsx';
import { Franja } from './ranking_a.jsx';

// las cajas de «lo que gana tu servidor», su ejemplo y las redes de Under Legends son las de siempre, con su CSS
usarCss('socios', CSS_VIEJO);
usarCss('socios2', CSS_PAGINA);

const idDe = (sv) => 'sk-' + siglaDe(sv).toLowerCase();
const irA = (id) => {
  const h = document.getElementById('inicio-nuevo');
  const s = h && h.shadowRoot ? h.shadowRoot.getElementById(id) : null;
  if (s) window.scrollTo({ top: s.getBoundingClientRect().top + window.scrollY - 16, behavior: 'smooth' });
};

// ── 🏅 SU TIER Y QUÉ LE CUENTA (Dlx, 13/11/2026: «en socios especificar qué TIER son cada socio y ver qué significa eso,
// para ver si cuentan puntos para el ranking de temporada y qué sv dan puntos para el ranking competitivo»). El tier y
// `cu` (t: suma a la Temporada, c: cuenta para el Competitivo, min: los participantes que pide si suma sólo a la
// Temporada) vienen del payload, de `datos/niveles.json`: lo mismo que leen el lector de llaves y el Score. Sin dato no
// hay pieza. Lo de cada tier es el PRESET de bot/tiers.py; lo de cada servidor —que Dlx puede cambiar en el Dashboard—
// va en su tarjeta ──
const TierChip = ({ s }) => (s.tier ? <em className={'sk-tier t' + s.tier}>TIER {s.tier}</em> : null);
const sumaTx = (min) => 'Suma a la Temporada' + (min ? ' (eventos de ' + min + ' o más)' : '');
const lista = (xs) => (xs.length > 1 ? xs.slice(0, -1).join(', ') + ' y ' + xs[xs.length - 1] : xs[0] || '');
// los números del cartel, cortos: en 170 px de ancho «19.194.812» no entra, y «932,8 mil» tampoco (medido: se cortaba
// en «932,8 m»). Con «k» y «M» pegados entran los catorce
const corto = (n) => {
  const x = Number(n) || 0;
  if (x >= 1e6) return (x / 1e6).toFixed(1).replace('.', ',').replace(/,0$/, '') + 'M';
  if (x >= 1e5) return Math.round(x / 1e3) + 'k';
  if (x >= 1e4) return (x / 1e3).toFixed(1).replace('.', ',').replace(/,0$/, '') + 'k';
  return num(x);
};
// el multiplicador de la semana pasada: la entrada del historial que terminó cuando empezó ésta (`mult.hist`, de
// bot/multiplicadores.py: [inicio, fin, {sv: ×}]). Sin historial no hay contra qué comparar
function antDe(mm) {
  const h = (mm.hist || []).filter((x) => x && x[1] === mm.ini);
  return h.length ? h[h.length - 1][2] || {} : null;
}
// ×2 y, al lado, contra la semana pasada
function Mx({ x, ant, sv }) {
  const v = x || 1;
  if (!ant) return <span className="sk-mx">{mult(v)}</span>;
  const a = ant[sv];
  const cl = a == null ? 'eq' : v > a ? 'up' : v < a ? 'dn' : 'eq';
  return <span className={'sk-mx ' + cl}>{mult(v)}<small>{a == null ? 'nuevo' : v > a ? '▲ desde ' + mult(a) : v < a ? '▼ desde ' + mult(a) : 'igual'}</small></span>;
}
// 🥈 el Tier 2, todo lo del 1 menos «Unirme a los Tier 1» (Dlx, 19/11/2026; `PRESET` de bot/tiers.py), y las ligas del
// Tier 3 también son duelos desde el mismo día («que sus ligas sí cuenten si son tier 3»).
// ✅ EN UNA TABLA (02/12/2026, Dlx: «la info de Tier 1 / Tier 2… se ve fea»): eran tres renglones de frases cortadas con
// «·». Una fila por cosa y una columna por tier se lee de un vistazo. `true` ✓, `false` ✕, un texto cuando es «sí, pero»
const QUE_TIER = (min) => [
  ['Suma a la Temporada', { 1: true, 2: true, 3: min ? 'eventos de ' + min + ' o más' : true }],
  ['Cuenta para el Competitivo', { 1: true, 2: true, 3: false }],
  ['Sus ligas cuentan como duelos', { 1: true, 2: true, 3: true }],
  ['Su carta de Servidor', { 1: true, 2: true, 3: false }],
  ['Sale en «Unirme a los Tier 1»', { 1: true, 2: false, 3: false }],
  ['Calendario, campana, Publicaciones y su página', { 1: true, 2: true, 3: true }],
];
function TierTabla({ tiers, sel, min }) {
  if (!tiers.length) return null;
  return (
    <div className="sk-mt-w">
      <table className="sk-mt">
        <caption>Qué da cada tier</caption>
        <thead><tr><th scope="col"><span className="sk-mt-oc">Qué da</span></th>{tiers.map((t) => <th key={t} scope="col" className={sel === t ? 'on' : ''}><TierChip s={{ tier: t }} /></th>)}</tr></thead>
        <tbody>
          {QUE_TIER(min).map(([tx, v]) => (
            <tr key={tx}>
              <th scope="row">{tx}</th>
              {tiers.map((t) => (
                <td key={t} className={(sel === t ? 'on ' : '') + (v[t] === false ? 'no' : 'si')}>
                  {v[t] === true ? <span aria-label="Sí">✓</span> : v[t] === false ? <span aria-label="No">✕</span> : <small>✓ {v[t]}</small>}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// 📈 EVENTOS DE LOS ÚLTIMOS 7 DÍAS POR SERVIDOR: `actividad.dias` del payload (`_actividad()` de bot/subir_web.py, 14 días,
// el último es hoy). Sin el dato, vacío: nadie se recomienda por actividad
function actividadDe(liga) {
  const out = {};
  (((liga.d.actividad || {}).dias) || []).slice(-7).forEach(([, o]) => Object.entries(o || {}).forEach(([sv, n]) => { out[sv] = (out[sv] || 0) + (Number(n) || 0); }));
  return out;
}
// 🏠 los servidores donde está quien mira, medidos contra Discord (`svs` de /api/cuenta, ver `quienSoy()` de cuenta.js).
// `null` si no se sabe (sin cuenta, o una cuenta de antes de que lo guardara): ahí no se dice «donde no estás»
function misSvs(liga) {
  const dc = typeof window !== 'undefined' ? window.DC : null;
  if (!dc || !Array.isArray(dc.svs) || !dc.svs.length) return null;
  const m = new Set();
  dc.svs.forEach((x) => { const X = String(x || '').toUpperCase(); m.add(X); const s = liga.svs[X]; if (s && s.sigla) m.add(String(s.sigla).toUpperCase()); });
  return m;
}
const estoyEn = (mios, s) => !!mios && (mios.has(String(s.sv).toUpperCase()) || mios.has(String(s.sigla || '').toUpperCase()));
// 🌎 el país de su gente: de las filas de la temporada (las 200 del lobby), cuántos de cada país juegan en cada servidor.
// No es «el país del servidor» (eso no está en ningún lado): es dónde está su gente que más compite
function paisesDe(liga) {
  const out = {};
  (liga.d.tabla || []).forEach((f) => { if (f && f.sv && f.cc) { const o = out[f.sv] || (out[f.sv] = {}); o[f.cc] = (o[f.cc] || 0) + 1; } });
  return out;
}

// ── ⭐ DÓNDE JUGAR ESTA SEMANA (02/12/2026, Dlx: «arriba, recomendar a qué servidores unirse»): los más activos —eventos de
// los últimos 7 días y los anunciados para los próximos 7—, y si se sabe dónde estás, sólo donde todavía no. Sin
// actividad en ninguno, los Tier 1 por puntos ──
function ParaTi({ liga, svs, act, mios, ir }) {
  const sem = liga.ahora + 7 * 86400000;
  const luego = liga.luego();
  const proxDe = (sv) => luego.filter((e) => e.sv === sv && !e.sin_hora && utc(liga.cuandoDe(e)) < sem);
  const base = svs.filter((s) => !estoyEn(mios, s));
  let xs = base.map((s) => ({ s, a: act[s.sv] || 0, p: proxDe(s.sv) })).map((x) => Object.assign(x, { v: x.a * 2 + x.p.length * 3 }))
    .filter((x) => x.v > 0).sort((a, b) => (b.v - a.v) || ((b.s.pts || 0) - (a.s.pts || 0)));
  const porTier = !xs.length;
  if (porTier) xs = base.filter((s) => s.tier === 1).map((s) => ({ s, a: 0, p: [] }));
  xs = xs.slice(0, 4);
  if (!xs.length) return null;
  return (
    <div className="rka-caja sk-pt">
      <h2 className="rka-h">{mios ? 'Para ti: dónde competir' : 'Dónde se compite esta semana'}<small>{porTier ? 'los Tier 1' : mios ? 'donde todavía no estás' : 'por sus eventos de 7 días'}</small></h2>
      <ul className="sk-pt-l">
        {xs.map(({ s, a, p }) => (
          <li key={s.sv} style={{ '--c': s.color || '#29B298' }}>
            <button type="button" className="sk-pt-a" onClick={() => ir(s.sv)} aria-label={'Ver el cartel de ' + (s.nombre || s.sv)}>
              <img alt="" src={liga.logo(s.sv)} />
              <span><b>{s.nombre || s.sv}</b>
                <small>{[s.tier ? 'Tier ' + s.tier : '', a ? a + (a === 1 ? ' evento' : ' eventos') + ' en 7 días' : '', p.length ? 'el próximo, ' + liga.dia(liga.cuandoDe(p[0])) : '',
                  !a && !p.length ? num(s.n) + ' raperos en la ' + liga.temp : ''].filter(Boolean).join(' · ')}</small></span>
            </button>
            {s.invita ? <a className="btn verde chico sk-pt-e" href={s.invita} target="_blank" rel="noopener noreferrer">Entrar ↗</a> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

// ── ⚔️ LA GUERRA DE ESTA SEMANA: los pares (`mult.guerra.pares`), cada lado con su multiplicador, y quién ganó la pasada
// con sus puntos por rapero (`mult.ant.guerra`: `gana` y `ppp`). Cada lado lleva a su cartel ──
function Guerra({ liga, mm, ant, ir }) {
  const pares = ((mm.guerra || {}).pares || []).filter((p) => p && liga.svs[p[0]] && liga.svs[p[1]]);
  if (!pares.length) return null;
  const G = (mm.ant || {}).guerra || {};
  const gana = (G.gana || []).filter((sv) => liga.svs[sv]);
  const d = mm.fin ? liga.vence(liga.finT(mm.fin)) : '';
  const lado = (sv, der) => {
    const s = liga.svs[sv];
    const img = <img alt="" src={liga.logo(sv)} />;
    return (
      <button type="button" className={'sk-gl' + (der ? ' d' : '')} onClick={() => ir(sv)} aria-label={'Ir a ' + (s.nombre || sv)}>
        {der ? null : img}<span><b>{siglaDe(sv)}</b><Mx x={(mm.sv || {})[sv]} ant={ant} sv={sv} /></span>{der ? img : null}
      </button>
    );
  };
  return (
    <div className="rka-caja sk-guerra">
      <h2 className="rka-h">La guerra de esta semana<small>{pares.length} {pares.length === 1 ? 'par' : 'pares'}{d ? ' · cierra ' + (/^(hoy|mañana|el )/.test(d) ? d : 'el ' + d) : ''}</small></h2>
      <p className="sk-g-baj">Gana el que más puntos hace por rapero en sus eventos{liga.finT(mm.fin) !== mm.fin ? '' : ', y la semana siguiente lleva ×1,5'}.</p>
      <div className="sk-g">
        {pares.map(([a, b]) => <div className="sk-gp" key={a + b}>{lado(a)}<span className="sk-vs" aria-hidden="true">VS</span>{lado(b, true)}</div>)}
      </div>
      {gana.length ? (
        <>
          <p className="rka-pie sk-g-pie">La semana pasada {gana.length === 1 ? 'ganó' : 'ganaron'} <b>{gana.length}</b>, con sus puntos por rapero:</p>
          <div className="sk-g-gan">
            {gana.map((sv) => <span key={sv}><img alt="" src={liga.logo(sv)} />{siglaDe(sv)}<small>{num((G.ppp || {})[sv])}</small></span>)}
          </div>
        </>
      ) : null}
    </div>
  );
}

// ── 📊 la tabla de servidores, en barras por puntos de la temporada: cada barra lleva a su cartel (hacía eso el muro) ──
function TablaSv({ liga, activos, esperan, ir }) {
  if (!activos.length) return null;
  const max = Math.max(1, ...activos.map((s) => s.pts || 0));
  return (
    <div className="rka-caja sk-tabla">
      <h2 className="rka-h">La tabla de servidores<small>por puntos de la {liga.temp}</small></h2>
      <ol className="sk-barras">
        {activos.map((s, i) => (
          <li key={s.sv}>
            <button type="button" className="sk-bar" style={{ '--c': s.color || '#29B298' }} onClick={() => ir(s.sv)} aria-label={(i + 1) + '.º, ' + (s.nombre || s.sv) + ': ' + num(s.pts) + ' puntos'}>
              <span className="p">{i + 1}</span><img alt="" src={liga.logo(s.sv)} />
              <span className="tr"><i style={{ width: Math.max(3, Math.round(100 * (s.pts || 0) / max)) + '%' }} /><b>{siglaDe(s.sv)}</b></span>
              <span className="n">{num(s.pts)}</span>
            </button>
          </li>
        ))}
      </ol>
      {/* y los que todavía no jugaron, abajo con su logo: sin esto la tabla decía 16 y los socios son 19 (02/12/2026) */}
      {esperan.length ? (
        <p className="sk-bar-esp">
          <span>{esperan.length === 1 ? 'Espera su primer evento' : 'Esperan su primer evento'}</span>
          {esperan.map((s) => <button key={s.sv} type="button" onClick={() => ir(s.sv)} aria-label={s.nombre || s.sv}><img alt="" src={liga.logo(s.sv)} />{siglaDe(s.sv)}</button>)}
        </p>
      ) : null}
    </div>
  );
}

// ── 🎟️ UN CARTEL POR SERVIDOR (la cartelera de la B): la carta de Servidor de su mejor —lo que gana un servidor al
// sumarse, CLAUDE.md— y, sin carta todavía, su logo en su color. Debajo, sus números cortos, qué cuenta de sus eventos,
// el próximo o el último y su invitación ──
function Cartel({ liga, s, x }) {
  const mejor = liga.oficiales().find((f) => f.sv === s.sv);
  const conCarta = mejor && (mejor.c || []).includes('servidor');
  const prox = liga.luego().filter((e) => e.sv === s.sv)[0];
  // 🔑 la última por FECHA, no por número (18/11/2026): las de los registros en vivo llevan 9 cifras y quedaban siempre
  // primeras. Y con `nombreLlave()`, que no deja a la vista el «(sin titulo)» con que se guardan algunas
  const ll = prox ? null : liga.llavesPorFecha().find((l) => l.sv === s.sv);
  const camp = ll ? liga.campeon(ll) : [];
  const href = '#/sv/' + siglaDe(s.sv);
  const nombre = s.nombre || s.sv;
  const activo = !!(s.n || s.pts);
  return (
    <li className={'sk-ct' + (activo ? '' : ' esp')} id={idDe(s.sv)} style={{ '--c': s.color || '#29B298' }}>
      {/* 🖼️ LA PORTADA, MÁS ANCHA Y CON FONDO (02/12/2026, Dlx: «mejor un fondo propio, o “Esperando su primer evento”
          cuando no hay nada, en una forma más rectangular»): su banner si tiene, si no su color en degradé con una trama
          y su logo grande de marca de agua; encima, su logo y la carta de Servidor de su mejor */}
      <a className={'sk-af' + (conCarta ? ' con-carta' : '')} href={href} aria-label={'La página de ' + nombre}>
        <span className="sk-af-f" aria-hidden="true">
          {s.banner ? <img className="sk-af-bn" alt="" src={s.banner} loading="lazy" /> : <img className="sk-af-mg" alt="" src={liga.logo(s.sv, true)} loading="lazy" />}
        </span>
        <img className="sk-ct-lg" alt="" src={liga.logo(s.sv, true)} />
        {conCarta ? <span className="sk-ct-cw"><Carta liga={liga} k={mejor.k} cual="servidor" cls="sk-ct-carta" abre={false} /></span> : null}
        {activo ? null : <span className="sk-af-esp">Esperando su primer evento</span>}
        <span className="sk-ct-t"><TierChip s={s} /></span>
        {liga.pre ? null : <span className="sk-ct-x">{mult(x || 1)}</span>}
      </a>
      <a className="sk-ct-n" href={href}>{nombre}</a>
      <small className="sk-ct-s">{siglaDe(s.sv)}{s.tag ? ' · ' + String(s.tag).toUpperCase() : ''}{mejor ? ' · su mejor, ' + limpio(mejor.n) : ''}</small>
      <dl className="sk-ct-num">
        <div><dt>Raperos</dt><dd>{corto(s.n)}</dd></div>
        <div><dt>Puntos</dt><dd>{corto(s.pts)}</dd></div>
        <div><dt>Discord</dt><dd>{s.miembros ? corto(s.miembros) : '—'}</dd></div>
      </dl>
      {s.cu ? (
        <p className="sk-ct-cu" aria-label={'Qué cuenta de sus eventos: ' + (s.cu.t ? sumaTx(s.cu.min) : 'No suma a la Temporada') + '; ' + (s.cu.c ? 'cuenta para el Competitivo' : 'no cuenta para el Competitivo')}>
          <span className={s.cu.t ? 'si' : 'no'}>Temporada{s.cu.t && s.cu.min ? ' · ' + s.cu.min + '+' : ''}</span>
          <span className={s.cu.c ? 'si' : 'no'}>Competitivo</span>
        </p>
      ) : null}
      {/* ⏰ un sin_hora dice cuándo se anunció, no una hora de arranque que no tiene (revisión del 18/11/2026) */}
      {prox ? <p className="sk-ct-ev"><b>El próximo</b>{limpio(prox.nombre)} · {prox.sin_hora ? 'anunciado ' + liga.cuando(prox.cuando) : liga.dia(liga.cuandoDe(prox))}</p>
        // 🏆 quién ganó, en su propio renglón y sin recorte (revisión 22/11/2026): al final de una línea de tres con «…»,
        // «DESGRACIAS EN TOKYO VOL 33 PANDILLAS · ga…» se comía justo la respuesta
        : ll ? <><p className="sk-ct-ev"><b>El último</b>{liga.nombreLlave(ll)}</p>
          {camp.length ? <p className="sk-ct-gano">ganó <Algunos liga={liga} nombres={camp} /></p> : null}</> : null}
      {s.invita ? <a className="sk-ct-ent" href={s.invita} target="_blank" rel="noopener noreferrer">Entrar a su Discord ↗</a> : null}
    </li>
  );
}

// cuántas columnas: entre `lo` y `hi`, la que deja menos lugares vacíos en la última fila. Dos juegos, porque desde el
// cartel ancho (02/12/2026) entran 4 o 5 a ~1333 y 5 o 6 desde ~1600
function colsDe(n, lo, hi) {
  let mejor = hi; let hueco = 99;
  for (let c = hi; c >= lo; c -= 1) { const h = Math.ceil(n / c) * c - n; if (h < hueco) { hueco = h; mejor = c; } }
  return mejor;
}

// 🔎 LOS FILTROS (02/12/2026, Dlx: «mejor filtrado: tier, país, actividad, qué ofrecen»). Se suman entre sí (y): cada uno
// achica la lista. Sólo se ofrece el que tiene con qué medirse
const FILTROS = [
  ['act', 'Compitieron esta semana', (s, c) => (c.act[s.sv] || 0) > 0],
  ['prox', 'Con evento anunciado', (s, c) => c.prox.has(s.sv)],
  ['comp', 'Cuentan para el Competitivo', (s) => !!(s.cu && s.cu.c)],
  ['carta', 'Con carta de Servidor', (s) => s.tier === 1 || s.tier === 2],
  ['redes', 'Con redes', (s) => (s.redes || []).length > 0],
  ['nuevo', 'Donde no estás', (s, c) => !!c.mios && !estoyEn(c.mios, s)],
];
const ORDEN = [['pts', 'Puntos de la temporada', (s) => s.pts || 0], ['act', 'Más activos esta semana', (s, c) => (c.act[s.sv] || 0) * 1e12 + (s.pts || 0)],
  ['n', 'Más raperos', (s) => s.n || 0], ['miembros', 'Más miembros en Discord', (s) => s.miembros || 0], ['x', 'Multiplicador de la semana', (s, c) => (c.mm[s.sv] || 1) * 1e12 + (s.pts || 0)]];

// ── la cartelera, en pestañas: Todos, uno por tier y los que esperan su primer evento. Arriba, qué da cada tier y los
// filtros. TODOS EN LA MISMA GRILLA (02/12/2026): los que esperan iban aparte y en chico, y Dlx contaba 16 socios de 19 ──
function Cartelera({ liga, svs, esperan, tab, setTab, act, mios }) {
  const mm = (liga.d.mult || {}).sv || {};
  const [fs, setFs] = useState([]);
  const [pais, setPais] = useState('');
  const [orden, setOrden] = useState('pts');
  const tiers = [1, 2, 3].filter((t) => svs.some((s) => s.tier === t));
  const tabs = [['todos', 'Todos', svs.length], ...tiers.map((t) => ['t' + t, 'Tier ' + t, svs.filter((s) => s.tier === t).length])];
  if (esperan.length) tabs.push(['esp', 'Esperando', esperan.length]);
  const t = tabs.some((x) => x[0] === tab) ? tab : 'todos';
  const ctx = { act, mm, mios, prox: new Set(liga.luego().map((e) => e.sv)) };
  const filtros = FILTROS.filter(([id, , f]) => (id === 'nuevo' ? !!mios : svs.some((s) => f(s, ctx)) && !svs.every((s) => f(s, ctx))));
  const PS = paisesDe(liga);
  const paises = [...new Set(svs.flatMap((s) => Object.keys(PS[s.sv] || {})))].filter((cc) => PAIS[cc])
    .sort((a, b) => PAIS[a].localeCompare(PAIS[b], 'es'));
  const pz = paises.includes(pais) ? pais : '';
  const activos = fs.filter((id) => filtros.some((f) => f[0] === id));
  const val = (ORDEN.find((o) => o[0] === orden) || ORDEN[0])[2];
  const xs = (t === 'todos' ? svs : t === 'esp' ? esperan : svs.filter((s) => 't' + s.tier === t))
    .filter((s) => activos.every((id) => FILTROS.find((f) => f[0] === id)[2](s, ctx)))
    .filter((s) => !pz || (PS[s.sv] || {})[pz])
    .slice().sort((a, b) => val(b, ctx) - val(a, ctx));
  const min = (svs.find((s) => s.cu && s.cu.min) || { cu: {} }).cu.min;
  const sel = /^t\d$/.test(t) ? Number(t.slice(1)) : 0;
  const toca = (id) => setFs((v) => (v.includes(id) ? v.filter((x) => x !== id) : v.concat(id)));
  const hay = activos.length || pz;
  return (
    <>
      {tabs.length > 1 ? (
        <div className="rka-pes" role="tablist" aria-label="Qué servidores ver">
          {tabs.map(([id, tx, n]) => (
            <button key={id} type="button" role="tab" aria-selected={t === id} className={t === id ? 'on' : ''} onClick={() => setTab(id)}>{tx}<small>{n}</small></button>
          ))}
        </div>
      ) : null}
      {/* 🏅 qué da cada tier (Dlx, 13/11/2026: «especificar qué TIER son cada socio y ver qué significa eso»), en tabla
          desde el 02/12. Lo de cada servidor —que Dlx puede cambiar en el Dashboard— va en su cartel */}
      <TierTabla tiers={tiers} sel={sel} min={min} />
      <div className="sk-fil">
        {filtros.length ? (
          <div className="sk-fil-c" role="group" aria-label="Filtrar servidores">
            {filtros.map(([id, tx]) => <button key={id} type="button" aria-pressed={activos.includes(id)} className={activos.includes(id) ? 'on' : ''} onClick={() => toca(id)}>{tx}</button>)}
          </div>
        ) : null}
        <div className="sk-fil-s">
          {paises.length > 1 ? (
            <label>Con gente de
              <select className="cw-sel" value={pz} onChange={(e) => setPais(e.target.value)}>
                <option value="">Cualquier país</option>
                {paises.map((cc) => <option key={cc} value={cc}>{PAIS[cc]}</option>)}
              </select>
            </label>
          ) : null}
          <label>Ordenar
            <select className="cw-sel" value={orden} onChange={(e) => setOrden(e.target.value)}>
              {ORDEN.map(([id, tx]) => <option key={id} value={id}>{tx}</option>)}
            </select>
          </label>
          {pz ? <Bandera cc={pz} cls="sk-fil-b" /> : null}
        </div>
      </div>
      {xs.length ? (
        <ul className="sk-cart" style={{ '--cols': colsDe(xs.length, 4, 5), '--cols-xl': colsDe(xs.length, 5, 6) }}>
          {xs.map((s) => <Cartel key={s.sv} liga={liga} s={s} x={mm[s.sv]} />)}
        </ul>
      ) : (
        <p className="sk-fil-0">Ningún servidor con eso.{hay ? <> <button type="button" className="te-link" onClick={() => { setFs([]); setPais(''); }}>Quitar los filtros</button></> : null}</p>
      )}
      {pz ? <p className="sk-tleg-p">«Con gente de»: los que tienen gente de ese país entre los 200 primeros de la temporada.</p> : null}
    </>
  );
}

// ── 📺 lo que publican: el video más nuevo de cada socio con YouTube (`feed`, `_feed()` de bot/subir_web.py) y las redes
// de cada uno, en un directorio parejo. Instagram y TikTok no tienen un feed abierto: de esos van los links ──
function Publican({ liga, svs }) {
  const uno = new Map();
  (liga.d.feed || []).filter((x) => x.tipo === 'youtube' && x.vid).forEach((x) => { if (!uno.has(x.sv)) uno.set(x.sv, x); });
  const vids = [...uno.values()].slice(0, 6);
  const conRedes = svs.filter((s) => (s.redes || []).length);
  if (!vids.length && !conRedes.length) return null;
  const n = conRedes.length;
  return (
    <Sec id="sk-publican" titulo="Lo que publican"
      bajada={'Promocionamos sus eventos y también lo que suben a sus redes: lo compartimos en las de Under Legends y acá.' + (vids.length ? ' Toca un video para verlo.' : '')}>
      {vids.length ? (
        <ul className="pf-vid sk-vid" style={{ '--n': vids.length }}>
          {vids.map((v) => (
            <li key={v.vid}>
              {/* 🧹 el título por limpio(), como en el Inicio (18/11/2026): venía crudo de YouTube, con emojis, banderas y
                  dibujos de caja («• 🚇 ╎FREESTYLE LEAGUE N°3 ╎ 🚇 •»), acá y en el visor */}
              <button type="button" className="pf-vid-b" onClick={() => abrirVideo({ vid: v.vid, tit: limpio(v.tit), link: v.link })}>
                <span className="pf-vid-m"><Miniatura vid={v.vid} cls="pf-vid-img" /><i aria-hidden="true">▶</i></span>
                <b>{limpio(v.tit)}</b>
                <small>{siglaDe(v.sv)} · {liga.cuando(v.t)}</small>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {n ? (
        <>
          <h3 className="sk-st">Sus redes</h3>
          {/* en filas parejas: la cuenta de columnas sale del largo, como «los otros» de las páginas de cada servidor */}
          <ul className="sk-redes" style={{ '--cols': Math.ceil(n / Math.ceil(n / 4)), '--span': Math.ceil(n / Math.ceil(n / 4)) * Math.ceil(n / 4) - n + 1 }}>
            {conRedes.map((s) => (
              <li key={s.sv} style={{ '--c': s.color || '#29B298' }}>
                <a className="sk-redes-sv" href={'#/sv/' + siglaDe(s.sv)} aria-label={'Perfil de ' + (s.nombre || s.sv)}><img alt="" src={liga.logo(s.sv)} /><b>{siglaDe(s.sv)}</b></a>
                <nav aria-label={'Las redes de ' + (s.nombre || s.sv)}>
                  {s.redes.map(([r, u]) => <a key={r} href={u} target="_blank" rel="noopener noreferrer">{REDES[r] || r} ↗</a>)}
                </nav>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </Sec>
  );
}

// 🤝 LOS QUE TAMBIÉN CONOCEMOS (26/12/2026, Dlx: el Tier 4 «sería como reconocimiento»): una fila chica, sólo logo y nombre.
// Sin tier, sin números y sin link: no cuentan en ningún total de esta página. Sin ninguno, no hay fila
export function Tambien({ liga }) {
  const xs = Object.values(liga.tambien || {});
  if (!xs.length) return null;
  return (
    <section className="sk-tamb" id="sk-tambien" aria-labelledby="sk-tamb-t">
      <h2 id="sk-tamb-t">También los conocemos</h2>
      <ul>{xs.map((s) => <li key={s.sv}><img alt="" src={liga.logo(s.sv)} loading="lazy" decoding="async" width="28" height="28" /><span>{s.nombre || siglaDe(s.sv)}</span></li>)}</ul>
    </section>
  );
}

export function Socios({ liga }) {
  // 🔢 SÓLO LOS SOCIOS: los que tienen tier (25/11/2026, Dlx: «asegúrate de contar bien cuántos tier 1, tier 2 y tier 3
  // tenemos»). `liga.svs` trae también a Cypherhood (CH), que dejó de ser socio y sigue ahí porque lo jugado cuenta: decía
  // «Servidores 19: 4 en Tier 1, 4 en Tier 2 y 10 en Tier 3», que suman 18. Lo mismo que «El ascenso» (sumar2.jsx)
  const svs = Object.values(liga.svs).filter((s) => s && s.tier).sort((a, b) => (b.pts || 0) - (a.pts || 0));
  const enDiscord = svs.reduce((t, s) => t + (s.miembros || 0), 0);
  // ⚠️ la gente del pool (`gente`), no las filas de la tabla, que viajan hasta 200 (revisión del 03/10/2026)
  const raperos = liga.d.gente || (liga.d.tabla || []).length;
  // 🔑 los patrocinadores, cuando haya: sin dato no hay pieza (Dlx: «3. A»)
  const pat = Array.isArray(liga.d.patrocinadores) ? liga.d.patrocinadores : [];
  // «0 de 0» no es un número: quien todavía no jugó la temporada no muestra ceros, lo dice en palabras
  const activos = svs.filter((s) => s.n || s.pts);
  const esperan = svs.filter((s) => !(s.n || s.pts));
  const M = liga.d.mult || {};
  const mm = M.sv || {};
  const ant = antDe(M);
  const [tab, setTab] = useState('todos');
  // 🔁 ir a un cartel también saca los filtros (la cartelera se arma de nuevo): el que se busca tiene que estar
  const [vuelta, setVuelta] = useState(0);
  const act = actividadDe(liga);
  const mios = misSvs(liga);
  // a un cartel: con «Todos» puesto, que el que se busca esté en la lista; y recién después de dibujarla, bajar
  const ir = (sv) => {
    setTab('todos');
    setVuelta((v) => v + 1);
    requestAnimationFrame(() => requestAnimationFrame(() => irA(idDe(sv))));
  };
  // la franja: cuatro números con su porqué (las piezas de la llave, como el Ranking)
  const porTier = [1, 2, 3].map((t) => [t, svs.filter((s) => s.tier === t).length]).filter(([, n]) => n);
  const maxM = Math.max(1, ...svs.map((s) => mm[s.sv] || 1));
  const conMax = svs.filter((s) => (mm[s.sv] || 1) === maxM).map((s) => siglaDe(s.sv));
  const franja = [
    // (espacios duros: a 390, «…y 7 en / Tier 3» dejaba el «Tier 3» solo abajo)
    { l: 'Servidores', v: svs.length, c: porTier.length ? lista(porTier.map(([t, n]) => n + ' en Tier ' + t)) : 'cada uno con sus eventos' },
    // «sumados»: la misma persona en dos servidores cuenta dos veces (la Liga en números, abajo, cuenta personas)
    { l: 'En sus Discord', v: num(enDiscord), em: 'miembros', c: 'sumados: la misma persona cuenta en cada uno' },
    { l: 'Compitieron en la ' + liga.temp, v: num(raperos), em: 'raperos', c: 'de todos los servidores' },
    maxM > 1 ? { l: 'El multiplicador más alto', v: mult(maxM), em: conMax.length > 2 ? conMax.length + ' servidores' : lista(conMax), c: 'esta semana, sobre los puntos de sus eventos' } : null,
  ].filter(Boolean);
  const guerra = <Guerra liga={liga} mm={M} ant={ant} ir={ir} />;
  const hayGuerra = ((M.guerra || {}).pares || []).some((p) => p && liga.svs[p[0]] && liga.svs[p[1]]);
  const tabla = <TablaSv liga={liga} activos={activos} esperan={esperan} ir={ir} />;
  const paraTi = <ParaTi liga={liga} svs={svs} act={act} mios={mios} ir={ir} />;
  // 🤝 unirte a los Tier 1 con un toque, eligiendo a cuáles (13/11/2026, ver unirse.jsx): sin la cañería, ni la caja
  const t1 = tier1De(liga);
  const unirme = t1.length && typeof window !== 'undefined' && typeof window.unirmeTier1 === 'function' ? (
    <div className="rka-caja sk-unir">
      <h2 className="rka-h">Unirme a los Tier 1<small>{t1.length} {t1.length === 1 ? 'servidor' : 'servidores'}</small></h2>
      <p className="sk-unir-l">{t1.map((s) => <img key={s.sv} alt={siglaDe(s.sv)} title={s.nombre || s.sv} src={liga.logo(s.sv)} />)}</p>
      <p className="sk-unir-p">Entras a los que elijas con un toque, con tu cuenta de Discord.</p>
      <UnirseTier1 liga={liga} />
    </div>
  ) : null;
  return (
    <>
      {/* 🎬 «así se ve la Liga» (Dlx, 12/11/2026: «sí, las dos»): el montaje de los nuestros batallando detrás de la franja.
          Es lo que contesta el miedo de los dueños al «bot de raid»: gente real, todas las semanas */}
      <div className="escena sk-esc con-video" style={{ '--mo-c': '#29B298', '--mo-o': 0.85, '--mo-c2': '#E41373' }}>
        <FondoVideo liga={liga} />
        <section className="sk-cab rka">
          <div className="sk-cabeza">
            <div className="sk-cab-tx">
              <span className="tag">SOCIOS · {liga.temp}</span>
              <h1 className="hero-ev largo">Socios</h1>
              <p className="hero-p">Los servidores que hacen la Liga: cada uno organiza sus eventos, y todos suman para la misma tabla. Esto pasa todas las semanas en sus servidores.</p>
            </div>
            <div className="sk-acc-h">
              <a className="btn verde" href="#/socios/sumar">Suma tu servidor</a>
              <Compartir cls="btn borde" url={enlace('#/socios')} texto="Los servidores de la Liga Global" />
            </div>
          </div>
          <Franja items={franja} />
          {/* ⭐ arriba, dónde jugar (02/12/2026); la guerra bajó a su propio lugar, debajo de los servidores. Sin nada que
              recomendar, la tabla pasa a la izquierda y la columna queda para unirse */}
          <div className={'rka-dos' + (unirme ? '' : ' sk-solo')}>
            <div className="rka-izq">{paraTi}</div>
            {unirme ? <div className="rka-rail">{unirme}</div> : null}
          </div>
          {tabla}
        </section>
      </div>
      <Sec id="sk-servidores" titulo="Los servidores" extra="rka-papel sk-papel"
        bajada={'Un cartel por servidor, con la carta de Servidor de su mejor rapero; sin carta todavía, su logo. En orden por los puntos que hizo su gente en la ' + liga.temp + '.'}>
        <Cartelera key={vuelta} liga={liga} svs={svs} esperan={esperan} tab={tab} setTab={setTab} act={act} mios={mios} />
      </Sec>
      {/* ⚔️ LA GUERRA DE LA SEMANA, EN SU LUGAR (02/12/2026, Dlx: «¿hace falta mostrarla ahí?»). Arriba ocupaba la mitad
          de la portada con nueve pares; para quien llega a Socios lo primero es qué servidores hay y dónde jugar. Acá
          sigue entera, en su escena, y cada lado lleva a su cartel */}
      {hayGuerra ? (
        <div className="escena sk-esc2" style={{ '--mo-c': '#E41373', '--mo-o': 0.85, '--mo-c2': '#29B298' }}>
          <section className="sk-cab rka sk-guerra-sec" id="sk-guerra">{guerra}</section>
        </div>
      ) : null}
      <Publican liga={liga} svs={svs} />
      {pat.length ? (
        <Sec id="sk-pat" titulo="Patrocinadores">
          <ul className="sk-pat">{pat.map((p, i) => <li key={i}><a href={p.link} target="_blank" rel="noopener noreferrer"><img alt={p.nombre} src={p.logo} /></a></li>)}</ul>
        </Sec>
      ) : null}
      {/* 🏟️ «SUMA TU SERVIDOR» ES SU PROPIA PÁGINA desde el 19/11/2026 (`#/socios/sumar`, sumar2.jsx). Dlx: «que estén dentro
          de la página de socio en vez de extender todo eso, si alguien está interesado en meterlo, que haya un botón ahí».
          Acá queda la tira que lleva hasta allá, con los escudos de los que ya están */}
      <Sec id="sk-sumar" titulo="Suma tu servidor" extra="negra sk-sumar">
        <a className="sk-sumar-tira" href="#/socios/sumar">
          <span className="sk-sumar-tx">
            <b>¿Tienes un servidor de freestyle?</b>
            <span>Debuta en el Tier 3 y asciende compitiendo: tus eventos suman a la misma tabla que los de estos servidores.</span>
            <span className="sk-sumar-l" aria-hidden="true">{svs.map((s) => <img key={s.sv} alt="" src={liga.logo(s.sv)} />)}</span>
          </span>
          <span className="btn verde">Suma tu servidor →</span>
        </a>
        {(liga.d.redes || []).length ? (
          <nav className="soc-ul" aria-label="Las redes de Under Legends">
            <span>LAS REDES DE UNDER LEGENDS</span>
            {liga.d.redes.map(([r, u]) => <a key={r} href={u} target="_blank" rel="noopener noreferrer">{REDES[r] || r} ↗</a>)}
          </nav>
        ) : null}
      </Sec>
      {/* 📊 la Liga en números, que vivía en el Inicio hasta el 13/10/2026: es de todos los socios juntos */}
      <LaLiga liga={liga} />
      <Tambien liga={liga} />
    </>
  );
}

// 🤖 LO QUE HACE EL BOT Y LO QUE NUNCA HACE, en un solo lugar: lo usan Socios y el kit privado de cada servidor
// (`kit.jsx`, 17/11/2026). Si algo de eso cambia, se cambia acá
export function QueHaceElBot() {
  return (
    <div className="sk-bot">
      <div className="sk-bot-c si">
        <h3><Ico n="ok" t={18} /> Lo que hace el bot</h3>
        <ul>
          <li><b>Lee los anuncios y las llaves</b>, para cargar cada evento solo; y mientras se disputa uno, mira quién está en la llamada.</li>
          <li><b>Crea la invitación de la Liga</b>, para que la gente llegue a tu servidor y a tus inscripciones.</li>
          <li><b>Pone las marcas de la Liga en el apodo</b> de tu gente: su #N y la sigla de su crew. Lo apaga un admin para todo el servidor con /settings, y cada uno elige su estilo con /apodo.</li>
          <li><b>Si lo prendes con /settings</b>, cuenta tu evento en tu chat mientras se disputa (la llave, cada ronda, la final y el campeón) y avisa los cambios de rango en el canal que elijas. Nombra a los raperos sin hacer sonar a nadie.</li>
          <li><b>Si lo prendes con /antiraid</b> (sólo el dueño): un escudo de AutoMod contra el spam, las menciones masivas y los links de otros servidores, una alarma si entra mucha gente de golpe, la vigilancia del staff y un botón de pánico. Avisa con botones y decide tu staff.</li>
        </ul>
      </div>
      <div className="sk-bot-c no">
        <h3><Ico n="cerrar" t={18} /> Lo que nunca hace</h3>
        <ul>
          <li><b>No expulsa ni banea</b> a nadie.</li>
          <li><b>No edita ni borra los mensajes</b> de tu gente.</li>
          {/* 🔒 21/11/2026, Dlx: «corregir el texto». Decía «a nadie de tu servidor», y la Liga sí le escribe al dueño cuando
              hay algo de su panel (el DM del 04/11 y el del 21/11). A la gente del servidor, nunca: `herramientas/sin_dm.py` */}
          <li><b>No le manda mensajes privados</b> a tu gente. A ti, el dueño, sólo te escribe la Liga cuando hay algo de tu panel.</li>
        </ul>
      </div>
    </div>
  );
}
