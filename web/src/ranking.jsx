// El Ranking nuevo (`#/ranking/<sub>`). Dlx, 02/10/2026: «quiero que sigas con el remake de la página de… ranking»,
// y al ver la preview, «me encanta» (1.90). (La tabla de app.js quedó escondida debajo, de respaldo, hasta que app.js
// se borró el 27/10/2026.)
//
// 🔑 Y SUS CINCO IDEAS (Dlx, 02/10/2026: «1. me gusta … 5. listo»): las flechas de cuánto subió cada uno desde el
// lunes (`mv`, del ciclo), «NUEVO» a quien debutó esta semana (`nu`), los que tenés cerca, la fila que se abre ahí
// mismo y tu puesto como imagen para historias. La 6 —comparar— va con la página de Tarjetas.
//
// 🔑 LAS MISMAS REGLAS QUE `COL` Y `SUBS` DE app.js, porque mientras convivan tienen que decir lo mismo:
//   · cada ranking declara sus filas, su orden y sus columnas, y TODAS las columnas se ordenan
//   · lo vacío va al final, ordene como ordene: sin rango no es «el más bajo», es que no tiene el dato
//   · el número salta a quien está fuera de concurso: queda en su lugar, sin número
//   · la Temporada lleva su puesto oficial (`pos`, con empates); los demás, el lugar en ESTE ranking
// Si una regla cambia allá, cambia acá.
//
// Lo que agrega el remake (estructura, no pintura): el podio con las cartas de verdad, «tu lugar» siempre a la vista
// con «Encontrarme», los filtros de servidor, país y a quién seguís, y en el celular las columnas que entran.
import { Fragment, Suspense, lazy, startTransition, useEffect, useMemo, useRef, useState } from 'react';
import { PopCab } from './pop.jsx';
import { MESES, limpio, norm, num, resultado, siglaDe, srcLogo, utc } from './liga.js';
import { Escudo, escudoDe } from './escudo.jsx';
import { Alguien, Bandera, Cara, Carta, Chevron, Compartir, Ico, accion, enlace, nombrePais } from './piezas.jsx';
import { FondoT, NombreT, fondoTienda, usePuesto } from './puesto.js';
import { fondoPropio, ponerFondoLugar, useFondos } from './fondos.js';
import { FondoPropio } from './fondo_propio.jsx';
import { useDesliza } from './anima.js';
import { SeBusca } from './abajo.jsx';
import { W, aPng, armarYCompartir, carta, lienzo, pie } from './historia.js';
import { Divisiones, useDivSel } from './divisiones.jsx';
import { Misiones } from './misiones.jsx';
import { svElegido, useElegidos } from './elegidos.js';
import { Ascenso, ascensoSinLiga, useDetalle } from './ligas.jsx';
import { usePases } from './pase.js';
import { SelloPremium, esPremium } from './sello.jsx';
import { TierChip } from './crewpanel.jsx';
import { Porque, useMira } from './porque.jsx';
import { conCrewsVivas, useCrews } from './crews.js';
import { AUnPaso, EscaleraLetras, EstaSemana, Franja, MasPodios, Movidos, Pelea, PorServidor, franjaDe, peleaDe } from './ranking_a.jsx';
import CSS_PAGINA from './css/ranking.css?inline';
import { usarCss } from './css.js';
// 🌍 el Ranking global se baja aparte (21/11/2026): su página, su CSS y su json no los paga ninguna otra pestaña
const RankingGlobal = lazy(() => import('./global.jsx').then((m) => ({ default: m.RankingGlobal })));

// 🎨 su CSS, con su pedazo (web/src/css/ranking.css)
usarCss('ranking', CSS_PAGINA);

const pct = (x) => parseFloat(String(x == null ? '' : x).replace(',', '.')) || 0;
const coma = (x, d = 1) => Number(x || 0).toFixed(d).replace('.', ',');
const evcDe = (f) => (f && typeof f.evc === 'number' ? f.evc : (f && f.ev) || 0);
// 🔑 EL ORDEN DE UN MEDALLERO (el de app.js): oros, después platas, después bronces. Sumarlas diría que tres bronces
// valen más que un oro
const medallero = (a, b) => (b.oro || 0) - (a.oro || 0) || (b.seg || 0) - (a.seg || 0) || (b.ter || 0) - (a.ter || 0) || (b.pts || 0) - (a.pts || 0);
const NADA = <span className="rk-nada">—</span>;
const PUNTO = <span className="rk-nada">·</span>;

function fechaCorta(iso) {
  const d = new Date(String(iso || '') + 'T12:00:00');
  if (isNaN(d)) return String(iso || '');
  return d.getDate() + ' ' + MESES[d.getMonth()].slice(0, 3);
}

// ── el puesto: el 1 en verde agua, el 2 en magenta y el 3 en negro (la dirección «Calle»); sin número, «—» ──────────
function Num({ n, fc }) {
  if (!n) return <span className="rk-n sin" title={fc ? 'Fuera de concurso: todavía no es miembro de la Liga' : 'Sin puesto todavía'}>—</span>;
  return <span className={'rk-n' + (n <= 3 ? ' p' + n : '')}>{n}</span>;
}

// ── 📈 SEMANA A SEMANA (Dlx, 19/10/2026, «me gustan todas», a «Sparkline» de 21st): cuánto sumó cada uno en cada
// semana de la temporada, de `/api/semanas` (`_semanas_de()` de bot/subir_web.py: va aparte del lobby, que ya está al
// tope). Se pide una vez por sesión, en los rankings que la muestran (18/11/2026: hasta ahí sólo en la Temporada, y
// Actividad y Servidores comparaban «Esta semana» 0 contra 0); la última barra es esta semana hasta hoy ────────
let SEM = null, semPidiendo = null;
function useSemanas(activo) {
  const [s, setS] = useState(SEM);
  useEffect(() => {
    if (!activo || SEM) return undefined;
    let vivo = true;
    // ⚠️ lo que falla NO se guarda (18/11/2026, como `pedirTodas()` de llave.jsx): la promesa resuelta en null quedaba
    // para toda la visita y «Esta semana» salía vacía hasta recargar
    semPidiendo = semPidiendo || fetch('/api/semanas', { headers: { accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : null)).catch(() => null)
      .then((j) => { if (!(j && j.g)) semPidiendo = null; return j; });
    semPidiendo.then((j) => { if (j && j.g) SEM = j; if (vivo) setS(SEM); });
    return () => { vivo = false; };
  }, [activo]);
  return s;
}
// ── ⚔️ EL RANKING DE DUELOS, de `/api/duelos` (29/10/2026: el lobby se pasó de su tope por tercera vez y la lista salió
// de ahí; `CLAVE_DUELOS` de bot/subir_web.py). Se pide al abrir Duelos, una vez por cada lobby nuevo (`sello`): cambia
// cuando entra una llave. Si el lobby todavía la trae (uno viejo en caché), se usa ésa ────────
let DUE = null, dueDe = null, duePidiendo = null, dueFallo = false;
function useDuelos(activo, sello) {
  const [d, setD] = useState(dueDe === sello ? DUE : null);
  useEffect(() => {
    if (!activo) return undefined;
    if (DUE && dueDe === sello) { setD(DUE); return undefined; }
    let vivo = true;
    duePidiendo = duePidiendo || fetch('/api/duelos', { headers: { accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : null)).catch(() => null)
      .then((j) => { duePidiendo = null; return j; });
    duePidiendo.then((j) => {
      dueFallo = !(j && Array.isArray(j.duelos));
      if (!dueFallo) { DUE = j.duelos; dueDe = sello; }
      if (vivo) setD(dueFallo ? [] : DUE);
    });
    return () => { vivo = false; };
  }, [activo, sello]);
  return d;
}
function Tendencia({ g, lunes }) {
  if (!g || !g.length) return NADA;
  const max = Math.max(...g, 1);
  const tit = 'Puntos por semana: ' + g.map((v, i) => (lunes && lunes[i] ? fechaCorta(lunes[i]) + ' ' : '') + num(v)).join(' · ');
  // 🗣️ con el número de esta semana al lado (Dlx, 20/10/2026: «es difícil de entender si primera vez lo ves»): las
  // barritas solas no dicen qué miden; «+40» en magenta, sí —y es lo que ordena la columna
  const hoy = g[g.length - 1] || 0;
  // ⚠️ `rk-hoy` y no `ult` (18/11/2026): `.ult` es el bloque del Inicio (estilo.css), global en el shadow root, y le
  // ponía a la última barrita 16 px de relleno y 2 px de borde: con border-box salía siempre llena, aunque valiera 0
  return (
    <span className="rk-ten-c" title={tit} aria-label={tit}>
      <span className="rk-ten">
        {g.map((v, i) => <i key={i} className={i === g.length - 1 ? 'rk-hoy' : ''} style={{ height: Math.max(2, Math.round((16 * v) / max)) + 'px' }} />)}
      </span>
      <small className="rk-ten-n">{hoy ? '+' + num(hoy) : '0'}</small>
    </span>
  );
}

// 📈 la misma historia, con sus números y sus fechas: va en la fila abierta, donde hay lugar para explicarla
function Semanas({ g, lunes }) {
  if (!g || !g.length) return null;
  const max = Math.max(...g, 1);
  return (
    <>
      <span className="rk-det-t">SEMANA A SEMANA</span>
      <ol className="rk-det-sem" aria-label="Puntos que sumó cada semana de la temporada">
        {g.map((v, i) => (
          <li key={i} className={i === g.length - 1 ? 'rk-hoy' : ''}>{/* `rk-hoy`, no `ult`: ver `Tendencia` (18/11/2026) */}
            <b>{v ? '+' + num(v) : '0'}</b>
            <i style={{ height: Math.max(3, Math.round((34 * v) / max)) + 'px' }} />
            <small>{i === g.length - 1 ? 'esta sem.' : lunes && lunes[i] ? fechaCorta(lunes[i]) : 'sem. ' + (i + 1)}</small>
          </li>
        ))}
      </ol>
      <p className="rk-det-c">Cuánto sumó en cada semana de la temporada; la magenta es esta semana, hasta hoy.</p>
    </>
  );
}

// ── ▲▼ cuánto subió desde el lunes (`mv` del ciclo: la foto del lunes, `foto_semana()` de bot/subir_web.py). La
// flecha es un triángulo dibujado, no un carácter; el número dice cuántos puestos ──────────────────────────────────
function Mov({ mv, largo = false }) {
  if (!mv) return null;
  const n = Math.abs(mv);
  const que = (mv > 0 ? 'subió ' : 'bajó ') + n + (n === 1 ? ' puesto' : ' puestos') + ' desde el lunes';
  return (
    <span className={'rk-mv ' + (mv > 0 ? 'sube' : 'baja')} title={que}>
      <i aria-hidden="true" />{n}{largo ? ' esta semana' : null}<span className="rk-sr">{' (' + que + ')'}</span>
    </span>
  );
}

// ── quién: la cara, el nombre (el link a su perfil), la bandera y, abajo, su servidor y su crew ─────────────────────
function Quien({ x, f }) {
  const { liga } = x;
  const t = liga.T[f.k];
  const crew = limpio((t && t.crew) || f.crew || '');
  const mio = !!x.yoK && f.k === x.yoK;
  const sigo = !mio && x.sigo.has(f.k);
  // «NUEVO»: su primer evento es de esta semana (`nu`, ver `debutantes()` de bot/subir_web.py). Va en todas las
  // listas de gente: en Duelos la fila es otra, así que se mira la de la tabla
  const nuevo = !!((t || f).nu);
  const nombre = limpio(f.n);
  // 🖼️ TU FONDO DETRÁS DE TU FILA (25/11/2026, Dlx, con una captura del Ranking: «estos rectángulos que te muestran a ti…
  // no sólo cuando el mouse pasa por ahí sino de por sí, en vez de ese rectángulo negro»). Es el de «Tu ficha» en Tus
  // fondos, apagado y desvaneciéndose hacia los números. Dlx, al verlo con todos pintados: «que por default sea el negro y
  // que sólo los que tengan algo» → `fondoPropio()`: lo que eligió a propósito o su imagen; en Automático sin imagen, nada.
  // El de la Tienda, si lo tiene puesto, manda
  const fondos = useFondos();
  const P = usePuesto(f.k);
  const bgF = f.k && !fondoTienda(P, 'fila') ? fondoPropio((fondos || {})[f.k], 'fila', { cc: f.cc || (t && t.cc), sv: (t || f).sv, cw: liga.crewDe ? liga.crewDe(t || f) : null }) : '';
  return (
    <span className="rk-q">
      {bgF ? <span className="rk-fondo" style={{ backgroundImage: bgF }} aria-hidden="true" /> : null}
      {/* 🛍️ el fondo de tu fila, de la Tienda (tanda 3): detrás de la cara y el nombre, apagándose hacia los números */}
      {f.k ? <FondoT k={f.k} lugar="fila" /> : null}
      <Cara liga={liga} k={f.k} nombre={f.n} cls="cara rk-cara" lazy />
      <span className="rk-qn">
        <span className="rk-qa">
          {f.k ? <a href={'#/r/' + encodeURIComponent(f.k)}><NombreT k={f.k} n={nombre} /></a> : <b>{nombre}</b>}
          {esPremium(x.pub, f.k) ? <SelloPremium t={14} /> : null}
          <Bandera cc={f.cc} cls="rk-flag" />
        </span>
        {/* las etiquetas van ANTES del servidor y la crew: al final se las comía el «…» de una crew larga en el celular */}
        <small>{mio ? <em className="rk-vos">TÚ</em> : sigo ? <em className="rk-sigo">SIGUES</em> : null}
          {nuevo ? <em className="rk-nuevo">NUEVO</em> : null}<span className="rk-qx">{[siglaDe(svElegido(liga, x.eleg, f.k)), crew].filter(Boolean).join(' · ')}</span></small>
        {/* 📊 la barra: sus puntos contra el que más sumó (la maqueta C; se puede sacar si no convence) */}
        {x.barra && x.maxPts ? <i className="rk-bar" style={{ '--w': Math.round(1000 * (t || f).pts / x.maxPts) / 10 + '%' }} title={num((t || f).pts) + ' de ' + num(x.maxPts) + ' puntos del que más sumó'} /> : null}
      </span>
    </span>
  );
}

function Pais({ x, f }) {
  return (
    <span className="rk-q">
      <Bandera cc={f.cc} cls="rk-gflag" />
      <span className="rk-qn">
        <span className="rk-qa"><a href={'#/pais/' + f.cc}>{nombrePais(f.cc)}</a></span>
        {x.miCc === f.cc ? <small><em className="rk-vos">TU PAÍS</em></small> : null}
      </span>
    </span>
  );
}

function LogoCrew({ c, cls }) {
  const [mal, setMal] = useState(false);
  // 🛡️ el escudo armado, o el de su nombre si no tiene logo (escudo.jsx, 29/10/2026)
  const e = escudoDe(c.logo, limpio(c.crew));
  if (e) return <span className={cls + ' con-esc'}><Escudo e={e} /></span>;
  if (c.logo && !mal) return <img className={cls} alt="" src={srcLogo(c.logo)} loading="lazy" onError={() => setMal(true)} />;
  return <span className={cls + ' ini'}>{limpio(c.crew).slice(0, 2).toUpperCase()}</span>;
}

function Crew({ x, f }) {
  const mia = x.miCrew && limpio(f.crew).toLowerCase() === x.miCrew;
  return (
    <span className="rk-q">
      <LogoCrew c={f} cls="rk-clogo" />
      <span className="rk-qn">
        <span className="rk-qa"><a href={'#/crew/' + encodeURIComponent(f.clave || f.crew)}>{limpio(f.crew)}</a></span>
        {/* sólo el motivo (22/11/2026): el «—» de la columna # ya dice que no tiene puesto, y a 390 se cortaba en «FALTAN RAPER» */}
        <small>{f.rk === 0 ? 'Le faltan raperos' : ''}{mia ? <em className="rk-vos">TU CREW</em> : null}</small>
      </span>
    </span>
  );
}

// 🔑 CADA COLUMNA DICE CÓMO SE MUESTRA (`v`) Y CÓMO SE ORDENA (`s`); `tc` es su nombre corto, para el celular.
// `txt` ordena de la A a la Z; el resto, de mayor a menor (el `COL` de app.js)
const COL = {
  // ⚠️ EL `#` ORDENA POR MÉRITO (`o`), no por `pos`: quien está fuera de concurso no tiene `pos` y se iría al fondo
  pos: { t: '#', cls: 'c-pos', s: (f) => f.o || f.pos,
    v: (f) => <span className="rk-posc"><Num n={f.fc ? 0 : f.pos} fc={f.fc} />{f.mv ? <Mov mv={f.mv} /> : null}</span> },
  i: { t: '#', cls: 'c-pos', s: (f) => f._o || f._i, v: (f) => <Num n={f._i} fc={f.fc} /> },
  n: { t: 'Rapero', cls: 'c-n', txt: 1, s: (f) => norm(limpio(f.n)), v: (f, x) => <Quien x={x} f={f} /> },
  ovr: { t: 'OVR', tit: 'El número de la temporada, de 40 a 99', s: (f) => f.ovr || 0, v: (f) => (f.ovr ? f.ovr : NADA) },
  // 🏟️ «Servidores» (17/11/2026): el OVR de su carta de Servidor, su servidor y su puesto adentro de él
  osv: { t: 'OVR SV', tit: 'El número de su carta de Servidor: su OVR en su servidor', s: (f) => f.osv || 0, v: (f) => (f.osv ? f.osv : NADA) },
  isv: { t: '#', cls: 'c-pos', tit: 'Su puesto adentro de su servidor', s: (f) => f._isv || 0, v: (f) => <Num n={f._isv} /> },
  svc: { t: 'Servidor', txt: 1, s: (f) => f.sv || '', v: (f, x) => (f.sv ? <a className="rk-svc" href={'#/sv/' + encodeURIComponent(siglaDe(f.sv))}><img alt="" src={x.liga.logo(f.sv)} />{siglaDe(f.sv)}</a> : NADA) },
  // ⚠️ EL RANGO SE ORDENA POR SCORE, que es de donde sale: por letra, «SSS» quedaría abajo de «S»
  rg: { t: 'Rango', tit: 'La letra, de E a SSS: sale del Score y aparece con 10 eventos', s: (f) => (f.rg ? f.sc || 0 : ''),
    v: (f, x) => (f.rg ? <span className="rg rk-rg" style={{ background: x.liga.colorRg(f.rg) }}>{f.rg}</span> : NADA) },
  sc: { t: 'Score', tit: 'El número del Competitivo, de 0 a 100', s: (f) => f.sc || 0, v: (f) => (f.sc ? coma(f.sc) : NADA) },
  pts: { t: 'Puntos', tc: 'Pts', tit: 'Cada evento suma según el puesto y cuánta gente compitió', s: (f) => f.pts || 0, v: (f) => num(f.pts) },
  // 📈 la tendencia: se ordena por lo que sumó esta semana (la última barra)
  ten: { t: 'Esta semana', tc: 'Sem.', tit: 'Lo que sumó esta semana; las barritas, cada semana de la temporada',
    s: (f) => (((SEM && SEM.g[f.k]) || []).slice(-1)[0] || 0), v: (f, x) => <Tendencia g={x.sem && x.sem.g[f.k]} lunes={x.sem && x.sem.lunes} /> },
  ev: { t: 'Eventos', tc: 'Ev', tit: 'Eventos disputados en la temporada', s: (f) => f.ev || 0, v: (f) => f.ev || 0 },
  // ⚡ ACTIVIDAD · EN GENERAL (Dlx, 13/11/2026: «se calcula los más activos en general en la liga global» → «todo lo que
  // juegas»): eventos + batallas de liga + duelos de la temporada. `lg` lo manda el ciclo (`_lgj_de()`), sólo si jugó
  act: { t: 'Actividad', tc: 'Act.', tit: 'Todo lo que disputó en la temporada: eventos, batallas de liga y duelos', s: (f) => actDe(f), v: (f) => num(actDe(f)) },
  lgj: { t: 'Liga', tit: 'Batallas de liga disputadas en la temporada', s: (f) => f.lg || 0, v: (f) => f.lg || 0 },
  duj: { t: 'Duelos', tit: 'Duelos uno contra uno disputados en las llaves', s: (f) => duDe(f)[1] || 0, v: (f) => duDe(f)[1] || 0 },
  // 🎯 los del Competitivo: sólo los de servidores Tier 1 (`evc`, 13/11/2026; sin él son los mismos que `ev`)
  evc: { t: 'Eventos', tc: 'Ev', tit: 'Eventos en servidores Tier 1 y 2: los que cuentan para el Competitivo', s: (f) => evcDe(f), v: (f) => evcDe(f) },
  wr: { t: 'Win%', tit: 'Duelos ganados sobre duelos disputados', s: (f) => (f.wr ? pct(f.wr) : ''), v: (f) => (f.wr ? Math.round(pct(f.wr)) + '%' : NADA) },
  racha: { t: 'Racha', tit: 'La que lleva ahora / la más larga de la temporada',
    s: (f) => { const r = f.rch || [0, 0]; return r[0] * 1000 + r[1]; },
    v: (f) => { const r = f.rch || [0, 0]; return r[1] ? <span className={'rk-rch' + (r[0] ? ' viva' : '')}>{r[0]}<span>/{r[1]}</span></span> : NADA; } },
  ract: { t: 'Ahora', tit: 'Eventos seguidos que lleva ahora', s: (f) => (f.rch || [0])[0],
    v: (f) => { const r = (f.rch || [0])[0]; return r ? <span className="rk-rch viva">{r}</span> : 0; } },
  rmax: { t: 'La más larga', tc: 'Máx.', tit: 'La racha más larga de la temporada', s: (f) => (f.rch || [0, 0])[1], v: (f) => (f.rch || [0, 0])[1] },
  ult: { t: 'Último evento', tit: 'Cómo le fue la última vez que compitió, y cuándo', s: (f) => (f.ult || [])[0] || '',
    v: (f) => { const u = f.ult || []; return u[0] ? <span className="rk-ult"><b>{resultado(u[1], true)}</b><small>{fechaCorta(u[0])}</small></span> : NADA; } },
  caz: { t: 'Cazó', tit: 'Most Wanted: a cuántos cazó', s: (f) => f.caz || 0, v: (f, x) => (x.mw ? f.caz || 0 : NADA) },
  czd: { t: 'Cazado', tit: 'Most Wanted: cuántas veces lo cazaron', s: (f) => f.czd || 0, v: (f, x) => (x.mw ? f.czd || 0 : NADA) },
  sob: { t: 'Sobrevivió', tit: 'Most Wanted: cuántas veces sobrevivió', s: (f) => f.sob || 0, v: (f, x) => (x.mw ? f.sob || 0 : NADA) },
  mis: { t: 'Misiones', tit: 'Lo sumado con las misiones de la semana en la temporada', s: (f) => f.mis || 0, v: (f) => (f.mis ? num(f.mis) : NADA) },
  // ✍️ el Writing Challenge de FFA (Dlx, 14/10/2026: «cuenta para la Liga»): lo sumado por sus fechas, `bot/writing.py`
  wch: { t: 'Writing', tit: 'Lo sumado en el Writing Challenge de FFA en la temporada', s: (f) => f.wch || 0, v: (f) => (f.wch ? num(f.wch) : NADA) },
  mwp: { t: 'Cobró', tit: 'Puntos cobrados en Most Wanted', s: (f) => f.pts || 0, v: (f) => (f.pts ? num(f.pts) : NADA) },
  mwc: { t: 'Cazó', tit: 'A cuántos buscados cazó', s: (f) => f.caz || 0, v: (f) => f.caz || NADA },
  mwz: { t: 'Cazado', tit: 'Cuántas veces lo cazaron', s: (f) => f.czd || 0, v: (f) => f.czd || NADA },
  mws: { t: 'Sobrevivió', tc: 'Sobr.', tit: 'Cuántas veces sobrevivió siendo buscado', s: (f) => f.sob || 0, v: (f) => f.sob || NADA },
  g: { t: 'Ganados', tc: 'Gan.', s: (f) => f.g || 0, v: (f) => f.g || 0 },
  t: { t: 'Disputados', tc: 'Disp.', s: (f) => f.t || 0, v: (f) => f.t || 0 },
  // `tl`: su nombre en el renglón de la lista del celular (22/11/2026: «Jug. 138 · % 54%» repetía el signo)
  wrd: { t: '%', tl: 'Ganó', tit: 'Ganados sobre disputados', s: (f) => (f.t ? f.g / f.t : 0), v: (f) => (f.t ? Math.round((100 * f.g) / f.t) + '%' : NADA) },
  oro: { t: '1.º', tit: 'Primeros puestos', s: (f) => f.oro || 0, v: (f) => f.oro || PUNTO },
  seg: { t: '2.º', tit: 'Segundos puestos', s: (f) => f.seg || 0, v: (f) => f.seg || PUNTO },
  ter: { t: '3.º', tit: 'Terceros puestos', s: (f) => f.ter || 0, v: (f) => f.ter || PUNTO },
  sem: { t: 'Semis', tit: 'Semifinales disputadas', s: (f) => f.sem || 0, v: (f) => f.sem || PUNTO },
  pais: { t: 'País', cls: 'c-n', txt: 1, s: (f) => norm(nombrePais(f.cc)), v: (f, x) => <Pais x={x} f={f} /> },
  np: { t: 'Raperos', tc: 'Rap.', s: (f) => f.n || 0, v: (f) => f.n || 0 },
  prom: { t: 'Por rapero', tit: 'Puntos por cada rapero de ese país', s: (f) => (f.n ? f.pts / f.n : 0), v: (f) => (f.n ? num(Math.round(f.pts / f.n)) : NADA) },
  crew: { t: 'Crew', cls: 'c-n', txt: 1, s: (f) => norm(limpio(f.crew)), v: (f, x) => <Crew x={x} f={f} /> },
  nc: { t: 'Raperos', tc: 'Rap.', s: (f) => f.n || 0, v: (f) => f.n || 0 },
  // 🏆 el tier de la crew (19/10/2026, bot/crews_tiers.py): se ordena de Leyenda a Bronce
  tier: { t: 'Tier', s: (f) => f.tier || 0, v: (f, x) => <TierChip n={f.tier || 0} T={x.liga.d.crews_tiers} chico /> },
  mejor: { t: 'Su mejor', tit: 'El mejor de la crew en la temporada', txt: 1, cls: 'c-izq', s: (f) => norm(limpio(f.mejor)),
    // 🪪 con su cara y su nombre oficial (17/11/2026)
    v: (f, x) => (f.mejor ? <Alguien liga={x.liga} nombre={f.mejor} cls={x.liga.quien(f.mejor) ? 'rk-lnk' : ''} /> : '') },
};

// 🔑 CADA RANKING DICE SUS FILAS, SU ORDEN Y SUS COLUMNAS (el `SUBS` de app.js). `movil` son las que entran en un
// celular; `valor` es con qué se mide la distancia al de arriba en «tu lugar»; `dato`, lo que dice el podio debajo de
// la carta (lo que la carta NO dice: Dlx, 01/10/2026, «la tarjeta ya tiene esa info»)
// 📈 LOS ASCENSOS: un servidor por vez (sus chips), con la tabla del perfil de su liga (`Ascenso`, ligas.jsx). Las tablas
// viajan en el detalle de las ligas (`/api/ligas`), que se pide al abrir esta vista; el lobby sólo dice cuáles hay
function Ascensos({ liga }) {
  const mapa = (liga.d.ligas && liga.d.ligas.asc) || {};
  const svs = Object.keys(mapa);
  const [sv, setSv] = useState(svs[0] || '');
  // 🔑 con el `sello` del lobby, la misma clave con la que App.jsx y ligas.jsx piden /api/ligas (18/11/2026): con
  // `ligas.t`, que es otro instante, pasado el minuto de ligas_datos.js se volvían a bajar 168 KB y el ascenso quedaba
  // en «Cargando» mientras tanto
  const det = useDetalle(liga.d.sello);
  const elegido = mapa[sv] ? sv : svs[0];
  const dest = (mapa[elegido] || [])[1];
  // 📈 FFA no sube a ninguna liga: su tabla viaja aparte (`ascsv`) y no lleva el link a la liga
  const A = dest ? det[dest] && det[dest].asc : ascensoSinLiga(elegido);
  const miK = (window.DC && window.DC.clave) || (liga.yo && liga.yo.k) || '';
  return (
    <div className="rk-asc">
      {svs.length > 1 ? (
        <div className="rk-chips" role="group" aria-label="El servidor">
          {svs.map((s) => (
            <button key={s} type="button" className={s === elegido ? 'on' : ''} aria-pressed={s === elegido} onClick={() => setSv(s)}>
              <img alt="" src={liga.logo(s)} />{siglaDe(s)} · {mapa[s][0]}
            </button>
          ))}
        </div>
      ) : null}
      {A ? (
        <>
          <h3 className="rk-asc-t">{dest ? 'Ascenso a la ' + A.n : 'Ranking de ascenso de ' + A.n}</h3>
          <Ascenso A={A} h={{ miK }} liga={liga} />
          {dest ? <p className="rk-asc-l"><a className="te-link" href={'#/ligas/' + encodeURIComponent(dest)}>Ver la {A.n} →</a></p> : null}
        </>
      ) : <div className="cargando">Cargando…</div>}
    </div>
  );
}

// 🆙 SUBIERON DE RANGO ESTA SEMANA, arriba del Competitivo (Dlx, 15/11/2026, de la maqueta B de Publicaciones: «Subieron de
// rango → Ranking»). Sale del muro (`rango` en bot/muro.py), como en Publicaciones: uno por persona, su letra más nueva, y
// tocarlo abre esa publicación para felicitarlo. `primero` es quien sacó su primera letra (llegó a los eventos que pide).
// Sin ninguna esta semana no se dibuja
function Subieron({ liga }) {
  const xs = useMemo(() => {
    const d = liga.desdeLunes();
    const vistos = new Set();
    return liga.muroLimpio().filter((it) => it.tipo === 'rango' && it.rg && utc(it.t) >= d)
      .sort((a, b) => utc(b.t) - utc(a.t))
      .filter((it) => { const n = norm(limpio((it.quien || [])[0] || '')); if (!n || vistos.has(n)) return false; vistos.add(n); return true; });
  }, [liga]);
  if (!xs.length) return null;
  const vis = xs.slice(0, 14);
  return (
    <section className="sec rk-sub" id="rk-subieron" aria-label="Subieron de rango esta semana">
      <div className="sec-t"><h2>Subieron de rango <small>{xs.length} esta semana</small></h2></div>
      <p className="sec-baj">El rango sale del Score. Toca a uno para felicitarlo.</p>
      <ul className="rk-sub-l">
        {vis.map((it) => {
          const n0 = limpio((it.quien || [])[0] || '');
          const k = (Array.isArray(it.ks) && it.ks[0]) || (liga.fila(n0) || {}).k || '';
          return (
            <li key={it.id || it.t + n0}>
              <a href={it.id ? '#/publicaciones/' + encodeURIComponent(it.id) : '#/r/' + encodeURIComponent(k)} aria-label={n0 + ': ' + (it.primero ? 'su primer rango, ' : 'subió a ') + it.rg}>
                <span className="rk-sub-c"><Cara liga={liga} k={k} nombre={n0} cls="cara rk-sub-cara" />
                  <i className="rk-sub-rg" style={{ background: liga.colorRg(it.rg) }}>{it.rg}</i></span>
                <b>{n0}</b><small>{it.primero ? 'primer rango' : liga.cuando(it.t)}</small>
              </a>
            </li>
          );
        })}
        {xs.length > vis.length ? <li className="rk-sub-mas"><a href="#/publicaciones">+{num(xs.length - vis.length)}</a></li> : null}
      </ul>
    </section>
  );
}

// 📊 LOS NÚMEROS DE CADA RANKING, AL ABRIR UNA FILA (Dlx, 13/11/2026: «en el competitivo, cuando uno presiona un rapero
// aparece las estadísticas, pero el ranking de temporada, no del respectivo ranking»). `det` son los números de arriba,
// `vs` las categorías de «TÚ CONTRA» —cada una [título, el tuyo, el de él, cómo se escribe]— y `sinSemanas` saca las
// barritas de puntos por semana, que son de la Temporada. Un ranking sin los suyos usa los de la Temporada. `c` trae la
// liga, la fila de este ranking (`fila`: en Duelos y Most Wanted no es la de la tabla), la semana (`sem`), el perfil
// (`P`) y las cinco dimensiones del Score (`D`, `dims`)
const wrDe = (f) => Math.round(pct(f.wr) || 0);
const duDe = (f) => (f && Array.isArray(f.du) ? f.du : [0, 0]);
// ⚔️ ganados y jugados de quien viene de `/api/duelos` y no está en la tabla (18/11/2026): esa fila trae `g` y `t`, no
// `du`, y «TÚ CONTRA» le ponía 0 · 0 · 0 % a los 123 de fuera de las 200. Las de la tabla no traen `t`: siguen por `du`
const gjDe = (f) => (f && f.t != null ? [f.g || 0, f.t || 0] : duDe(f));
// ⚡ la actividad en general: cada evento, cada batalla de liga y cada duelo de la temporada
function actDe(f) { return (f.ev || 0) + (f.lg || 0) + (duDe(f)[1] || 0); }
const pctDe = (g, j) => (j ? Math.round((100 * g) / j) : 0);
const rdDe = (c, f) => ((c.P(f.k) || {}).rd || [0, 0]);
const porEv = (f) => (f.ev ? Math.round((f.pts || 0) / f.ev) : 0);
const ultDe = (f) => { const u = f.ult || []; return u[0] ? ['Último evento', resultado(u[1], true)] : null; };
const mwDe = (c, k) => ((c.liga.d.mw && c.liga.d.mw.caz) || []).find((m) => m.k === k) || {};
const SEMANA = ['Esta semana', 0, 0, (v) => (v ? '+' + num(v) : '0')];
const NUMEROS = {
  temporada: {
    // 🏁 y acá abajo lo que salió de la tabla (18/11/2026): Most Wanted, Misiones y Writing, sólo si hay algo
    det: (t) => [['OVR', t.ovr || '—'], ['Puntos', num(t.pts)], ['Eventos', t.ev || 0], ['Podios', t.pod || 0], t.wr ? ['Win%', wrDe(t) + '%'] : null,
      t.caz ? ['Cazó', t.caz] : null, t.czd ? ['Cazado', t.czd] : null, t.sob ? ['Sobrevivió', t.sob] : null,
      t.mis ? ['Misiones', num(t.mis)] : null, t.wch ? ['Writing', num(t.wch)] : null],
    vs: (a, b, c) => [['OVR', a.ovr || 0, b.ovr || 0, String], ['Puntos', a.pts || 0, b.pts || 0, num], [SEMANA[0], c.sem(a), c.sem(b), SEMANA[3]],
      ['Eventos', a.ev || 0, b.ev || 0, String], ['Win%', wrDe(a), wrDe(b), (v) => v + '%'], ['Racha', (a.rch || [0])[0], (b.rch || [0])[0], String]],
  },
  // el Score, la letra y lo que mide: «TÚ CONTRA» compara las cinco dimensiones, y sin él van sus fortalezas (`Dims`)
  competitivo: {
    sinSemanas: 1,
    det: (t, c) => [['Score', t.sc ? coma(t.sc) : '—'],
      ['Rango', t.rg ? <span className="rg rk-rg" style={{ background: c.liga.colorRg(t.rg) }}>{t.rg}</span> : '—'],
      ['Eventos', evcDe(t)], t.wr ? ['Win%', wrDe(t) + '%'] : null, duDe(t)[1] ? ['Duelos', duDe(t)[0] + ' de ' + duDe(t)[1]] : null],
    vs: (a, b, c) => {
      const sc = ['Score', a.sc || 0, b.sc || 0, (v) => (v ? coma(v) : '—')];
      const da = c.dims(a);
      const db = c.dims(b);
      if (da && db) return [sc, ...c.D.map((d, i) => [d[1], da[i] || 0, db[i] || 0, String])];
      return [sc, ['Eventos', evcDe(a), evcDe(b), String], ['Win%', wrDe(a), wrDe(b), (v) => v + '%'], ['Duelos', duDe(a)[0], duDe(b)[0], String]];
    },
  },
  duelos: {
    sinSemanas: 1,
    det: (t, c) => {
      const [g, j] = c.fila.t != null ? [c.fila.g || 0, c.fila.t || 0] : duDe(t);
      const rd = rdDe(c, t);
      return [['Ganados', g], ['Disputados', j], j ? ['Ganó el', pctDe(g, j) + '%'] : null, rd[1] ? ['Racha', rd[0]] : null, rd[1] ? ['Mejor racha', rd[1]] : null];
    },
    vs: (a, b, c) => [['Ganados', gjDe(a)[0], gjDe(b)[0], String], ['Disputados', gjDe(a)[1], gjDe(b)[1], String],
      ['% ganados', pctDe(...gjDe(a)), pctDe(...gjDe(b)), (v) => v + '%'], ['Racha', rdDe(c, a)[0], rdDe(c, b)[0], String],
      ['Mejor racha', rdDe(c, a)[1], rdDe(c, b)[1], String]],
  },
  podios: {
    det: (t) => [['1.º', t.oro || 0], ['2.º', t.seg || 0], ['3.º', t.ter || 0], ['Semis', t.sem || 0], ['Eventos', t.ev || 0]],
    vs: (a, b) => [['Primeros', a.oro || 0, b.oro || 0, String], ['Segundos', a.seg || 0, b.seg || 0, String], ['Terceros', a.ter || 0, b.ter || 0, String],
      ['Semis', a.sem || 0, b.sem || 0, String], ['Podios', a.pod || 0, b.pod || 0, String], ['Eventos', a.ev || 0, b.ev || 0, String]],
  },
  rachas: {
    det: (t) => [['Ahora', (t.rch || [0])[0]], ['La más larga', (t.rch || [0, 0])[1]], ['Semis', t.sem || 0], ['Eventos', t.ev || 0], ultDe(t)],
    vs: (a, b) => [['Ahora', (a.rch || [0])[0], (b.rch || [0])[0], String], ['La más larga', (a.rch || [0, 0])[1], (b.rch || [0, 0])[1], String],
      ['Semis', a.sem || 0, b.sem || 0, String], ['Eventos', a.ev || 0, b.ev || 0, String]],
  },
  // ⚡ Actividad: lo que jugó, en general y por tipo, y lo de los eventos
  eventos: {
    det: (t) => [['Actividad', num(actDe(t))], ['Eventos', t.ev || 0], ['Liga', t.lg || 0], ['Duelos', duDe(t)[1] || 0], ['Puntos', num(t.pts)], ultDe(t)],
    vs: (a, b, c) => [['Actividad', actDe(a), actDe(b), num], ['Eventos', a.ev || 0, b.ev || 0, String], ['Liga', a.lg || 0, b.lg || 0, String],
      ['Puntos', a.pts || 0, b.pts || 0, num], [SEMANA[0], c.sem(a), c.sem(b), SEMANA[3]],
      ['Por evento', porEv(a), porEv(b), num], ['Podios', a.pod || 0, b.pod || 0, String]],
  },
  // ⚠️ lo cobrado vive en la fila de Most Wanted (`mw.caz`), no en la de la tabla: ahí `pts` son los de la Temporada
  mw: {
    det: (t, c) => [['Cobró', num(c.fila.pts)], ['Cazó', c.fila.caz || 0], ['Cazado', c.fila.czd || 0], ['Sobrevivió', c.fila.sob || 0]],
    vs: (a, b, c) => {
      const ma = mwDe(c, a.k);
      const mb = mwDe(c, b.k);
      return [['Cobró', ma.pts || 0, mb.pts || 0, num], ['Cazó', ma.caz || 0, mb.caz || 0, String], ['Sobrevivió', ma.sob || 0, mb.sob || 0, String]];
    },
  },
};

const SUBS = {
  temporada: {
    et: 'Temporada', filas: (L) => L.d.tabla || [], orden: 'pos',
    // 🔑 LAS COLUMNAS DEL RANKING OFICIAL (Dlx, 25/09/2026: racha, último evento, cazó, cazado, sobrevivió y misiones)
    // 🏁 DE 12 COLUMNAS A 9 (Dlx, 18/11/2026, el remake A): Cazó, Cazado, Sobrevivió, Misiones y Writing se mudaron a
    // la fila abierta (`NUMEROS.temporada.det`): se mueven, no se sacan
    cols: ['pos', 'n', 'ovr', 'rg', 'pts', 'ten', 'ev', 'racha', 'ult'], movil: ['pos', 'n', 'ovr', 'pts'], tablet: ['pos', 'n', 'ovr', 'rg', 'pts', 'ten'],
    baj: <>El orden sale del <b>OVR</b>, el mismo número que lleva la carta de Temporada. Las flechas, cuántos puestos subió o bajó cada uno desde el lunes. <b>Esta semana</b>: lo que sumó desde el lunes, y en barritas cada semana de la temporada.</>,
    // ⚠️ SIN `dato`: los puntos ya están en la carta (Dlx, 02/10/2026: «quitar eso de puntos porque la tarjeta ya
    // lo dice»). El escalón lleva sólo el número
    valor: [(f) => f.ovr || 0, 'OVR'], podio: 'temporada', final: 16, porQue: 'por OVR',
  },
  competitivo: {
    et: 'Competitivo', filas: (L) => (L.d.tabla || []).filter((f) => f.rg), orden: 'sc',
    cols: ['i', 'n', 'rg', 'sc', 'evc', 'wr'], movil: ['i', 'n', 'rg', 'sc'],
    baj: <>Ordenado por <b>Score</b>, que mide la calidad y no la cantidad. De ahí sale el rango, el mismo en todas las cartas.</>,
    // sin `dato` tampoco: la carta Competitiva tiene el Score en grande
    valor: [(f) => f.sc || 0, 'de Score', 1], podio: 'competitivo', final: 16, porQue: 'por Score',
    vacio: (L) => {
      const pide = req(L, 'competitivo') || 10;
      // el más cerca, por sus eventos de Tier 1 (`evc`), no por todos: es lo que pide el Competitivo (13/11/2026)
      const c = (L.d.tabla || []).slice().sort((a, b) => evcDe(b) - evcDe(a))[0];
      return <>El Competitivo pide participar en <b>{pide} eventos</b> de servidores Tier 1 o 2 de la Liga, en la temporada, y todavía no llegó nadie.{c && evcDe(c) ? <> El más cerca: <b>{limpio(c.n)}</b>, con {evcDe(c)}.</> : null}</>;
    },
  },
  duelos: {
    // ⚔️ de `/api/duelos` (`useDuelos()`); mientras llega, «Cargando…»
    et: 'Duelos', filas: (L) => L.d.duelos || (dueDe === L.d.sello && DUE) || [], orden: 'g',
    vacio: (L) => (L.d.duelos || (dueDe === L.d.sello && DUE) ? 'Todavía no hay nadie en este ranking.'
      : dueFallo ? 'No pude traer los duelos. Prueba de nuevo en un rato.' : 'Cargando…'),
    cols: ['i', 'n', 'g', 't', 'wrd'], movil: ['i', 'n', 'g', 't', 'wrd'],
    // la regla es de Dlx (21/09, reconfirmada el 24/09): los triples no cuentan
    baj: <>Las batallas <b>uno contra uno</b> de las llaves: los triples y las de equipos no cuentan. Se ordena por <b>ganados</b>, porque un 1 de 1 da 100&nbsp;% y no dice nada.</>,
    valor: [(f) => f.g || 0, ['duelo', 'duelos']], dato: (f) => f.g + ' DE ' + f.t, porQue: 'por duelos ganados',
  },
  podios: {
    et: 'Podios', filas: (L) => (L.d.tabla || []).filter((f) => (f.oro || 0) + (f.seg || 0) + (f.ter || 0) > 0), orden: medallero,
    cols: ['i', 'n', 'oro', 'seg', 'ter', 'sem', 'pts'], movil: ['i', 'n', 'oro', 'seg', 'ter'],
    baj: <>Como un medallero: primero los oros, después las platas y después los bronces. Quien no subió al podio no aparece.</>,
    dato: (f) => (f.oro || 0) + ' · ' + (f.seg || 0) + ' · ' + (f.ter || 0), porQue: 'por medallas',
  },
  // 🔥 DOS VISTAS DESDE EL 16/11/2026 (Dlx: «el ranking de rachas debería ser máxima, no? y quizás actual también»).
  // Hasta ahí se ordenaba por la que lleva AHORA (`racha`: actual × 1000 + máxima), así que Oasis, con la más larga de
  // la temporada (13), salía 6.º detrás de rachas vivas de 4 y 7. Manda «La más larga»; «Ahora», la de antes
  rachas: {
    et: 'Rachas',
    modos: [
      ['La más larga', {
        filas: (L) => (L.d.tabla || []).filter((f) => ((f.rch || [])[1] || 0) > 0),
        orden: (a, b) => (((b.rch || [])[1] || 0) - ((a.rch || [])[1] || 0)) || (((b.rch || [])[0] || 0) - ((a.rch || [])[0] || 0)) ||
          ((b.ev || 0) - (a.ev || 0)),
        cols: ['i', 'n', 'rmax', 'ract', 'ult', 'ev'], movil: ['i', 'n', 'rmax', 'ract'],
        baj: <>La <b>más larga</b> de la temporada: eventos seguidos llegando arriba de la llave —la <b>final</b> si es de menos de 16, la <b>semifinal</b> de 16 a 31 y <b>cuartos</b> de 32 a 63—. A igual racha, el que la lleva viva.</>,
        valor: [(f) => (f.rch || [0, 0])[1], 'de racha'], dato: (f) => (f.rch || [0, 0])[1] + ' SEGUIDOS', porQue: 'por la más larga',
      }],
      ['Ahora', {
        filas: (L) => (L.d.tabla || []).filter((f) => ((f.rch || [])[0] || 0) > 0), orden: 'racha',
        cols: ['i', 'n', 'ract', 'rmax', 'ult', 'ev'], movil: ['i', 'n', 'ract', 'rmax'],
        baj: <>La que llevan <b>ahora</b>: si en su próximo evento no llegan arriba de la llave, vuelve a 0. A igual racha, la más larga de la temporada.</>,
        valor: [(f) => (f.rch || [0])[0], 'de racha'], dato: (f) => (f.rch || [0])[0] + ' SEGUIDOS', porQue: 'por la de ahora',
      }],
    ],
  },
  // 🎤 QUIÉN PARTICIPÓ MÁS (Dlx, 07/10/2026: «en Ranking agrega la sección de eventos… las personas que participaron
  // más»). Los eventos jugados en la temporada, en todos los servidores; a igual cantidad, el de más puntos
  // ⚡ Y DESDE EL 13/11/2026 SE LLAMA «ACTIVIDAD» (Dlx: «eventos renombrados actividad, donde aparte se calcula los más
  // activos de eventos, se calcula los más activos en general en la liga global»). Dos vistas (`modos`): «En general»
  // —eventos, batallas de liga y duelos— y «En eventos», la de antes. La ruta sigue siendo `#/ranking/eventos`, que
  // circula; `#/ranking/actividad` lleva ahí
  eventos: {
    et: 'Actividad',
    modos: [
      ['En general', {
        filas: (L) => (L.d.tabla || []).filter((f) => actDe(f) > 0),
        orden: (a, b) => (actDe(b) - actDe(a)) || ((b.ev || 0) - (a.ev || 0)) || ((b.pts || 0) - (a.pts || 0)),
        cols: ['i', 'n', 'act', 'ev', 'lgj', 'duj', 'ult'], movil: ['i', 'n', 'act', 'ev'],
        baj: <>Quién <b>compite más</b> en toda la Liga: cada evento, cada batalla de liga y cada duelo de la temporada suman uno. A igual cantidad, el que compitió en más eventos.</>,
        valor: [actDe, ['competida', 'competidas']], dato: (f) => num(actDe(f)) + ' COMPETIDAS', porQue: 'por competidas',
      }],
      ['En eventos', {
        filas: (L) => (L.d.tabla || []).filter((f) => (f.ev || 0) > 0),
        orden: (a, b) => ((b.ev || 0) - (a.ev || 0)) || ((b.pts || 0) - (a.pts || 0)),
        cols: ['i', 'n', 'ev', 'ult', 'pts'], movil: ['i', 'n', 'ev', 'ult'],
        baj: <>Quién <b>participó más</b> en eventos: los disputados en la temporada, en todos los servidores. A igual cantidad, el que tiene más puntos.</>,
        valor: [(f) => f.ev || 0, ['evento', 'eventos']], dato: (f) => f.ev + (f.ev === 1 ? ' EVENTO' : ' EVENTOS'), porQue: 'por eventos',
      }],
    ],
  },
  // 🏟️ LOS QUE MANDAN EN CADA SERVIDOR (Dlx, 17/11/2026: «haz un ranking de servidores, osea para ver los q mandan en cada
  // servidor con su tarjeta respectiva y servidor respectivo»): por el OVR de su carta de Servidor (`osv`, bot/subir_web.py),
  // de mayor a menor, y el puesto de cada uno adentro de su servidor. Abre en tu servidor (o el más grande) y el podio son
  // las cartas de Servidor de los tres primeros de ése. Sin `osv` en el lobby todavía, no se dibuja (`hay`)
  servidores: {
    et: 'Servidores', porSv: 1, podio: 'servidor', num: (f) => f._isv || 0,
    filas: (L) => {
      const xs = (L.d.tabla || []).filter((f) => f.osv && f.sv && !f.fc).map((f) => Object.assign({}, f)).sort(ordenOsv);
      const n = {};
      xs.forEach((f) => { n[f.sv] = (n[f.sv] || 0) + 1; f._isv = n[f.sv]; });
      return xs;
    },
    orden: ordenOsv, hay: (L) => (L.d.tabla || []).some((f) => f.osv),
    // 📱 en el celular, el OVR SV primero (18/11/2026): el primero después del puesto es el número grande de la derecha
    cols: ['isv', 'n', 'svc', 'osv', 'ovr', 'ev', 'pts'], movil: ['isv', 'n', 'osv', 'svc'],
    baj: <>Los que mandan en <b>cada servidor</b>, por el <b>OVR de su carta de Servidor</b>: el número de ese servidor, no el de la Temporada. El <b>#</b> es su puesto adentro de su servidor. Elige uno en los filtros, arriba de la tabla.</>,
    valor: [(f) => f.osv || 0, 'OVR'], dato: (f) => 'OVR ' + f.osv + ' · ' + siglaDe(f.sv), porQue: 'por OVR SV',
  },
  paises: {
    et: 'Países', grupo: 'pais', filas: (L) => L.d.paises || [], sinChips: 1, nombre: (f) => nombrePais(f.cc), orden: 'pts',
    cols: ['i', 'pais', 'np', 'pts', 'prom'], movil: ['i', 'pais', 'pts', 'np'], que: ['país', 'países'],
    baj: <>Por los puntos que hizo su gente en la temporada.</>,
    valor: [(f) => f.pts || 0, 'pts'], dato: (f) => num(f.pts) + ' PTS', porQue: 'por puntos',
  },
  crews: {
    et: 'Crews', grupo: 'crew', filas: (L) => conCrewsVivas(L.d.crews || []), sinChips: 1, nombre: (f) => limpio(f.crew),
    orden: (a, b) => ((b.rk !== 0) - (a.rk !== 0)) || (b.pts - a.pts) || (b.n - a.n), sinPuesto: (f) => f.rk === 0,
    cols: ['i', 'crew', 'tier', 'nc', 'pts', 'mejor'], movil: ['i', 'crew', 'pts', 'tier'], que: ['crew', 'crews'],
    baj: <>Por los puntos que suman. Para tener puesto una crew necesita <b>tres raperos</b> en la temporada: las que no llegan se ven, sin número. Y cada lunes, como en el fútbol, cada crew <b>sube, baja o se mantiene de tier</b> según lo que sumó en la semana. Para armar una o sumarte, <a className="te-link" href="#/crews">la página de crews</a>.</>,
    valor: [(f) => f.pts || 0, 'pts'], dato: (f) => num(f.pts) + ' PTS', porQue: 'por puntos',
  },
  mw: {
    et: 'Most Wanted', filas: (L) => (L.d.mw && L.d.mw.caz) || [], orden: 'mwp',
    hay: (L) => !!(L.d.mw && ((L.d.mw.b || []).length || (L.pre && (L.d.mw.caz || []).length))),
    // 🌙 en el descanso entre temporadas (25/12/2026): la tabla de cazadores de la que cerró, y cuándo vuelve
    bajPre: (L) => <><b>{L.mwTx}</b> Acá están los cazadores de la temporada que cerró.</>,
    siNo: <><b>Most Wanted</b>: quién cazó, quién fue cazado y quién sobrevivió. Suma a tu Temporada y arranca pronto.</>,
    cols: ['i', 'n', 'mwp', 'mwc', 'mwz', 'mws'], movil: ['i', 'n', 'mwp', 'mwc'],
    baj: <>Los <b>cazadores</b>: lo que cobraron cazando buscados y sobreviviendo. Suma a los <b>Puntos</b> de la Temporada; al Competitivo, nunca.</>,
    valor: [(f) => f.pts || 0, 'pts'], dato: (f) => num(f.pts) + ' PTS', porQue: 'por lo cobrado',
    vacio: () => <>Todavía nadie cazó a un buscado. Los de esta semana están en el <a className="te-link" href="#/">Inicio</a>.</>,
  },
  // lo que todavía no existe: arriba una línea (`corto`) y abajo qué va a ser, sin repetirlo
  // 🎯 las misiones de la semana (05/10/2026): su propia vista (`Misiones`), como las divisiones
  misiones: {
    bajPre: (L) => L.preTx,
    et: 'Misiones', propia: Misiones, filas: () => [], orden: () => 0, hay: (L) => !!L.d.mis,
    siNo: <><b>Misiones</b>: cinco por semana, las mismas para todos, que se cumplen compitiendo y suman a tu Temporada. Las primeras arrancan el lunes a las 11 AM.</>,
    baj: <>Cinco por semana, las mismas para todos: se cumplen <b>compitiendo</b> y cada una suma a tu <b>Temporada</b>. Las tres sorteadas juntas dan un bono, y cada uno tiene además <b>su presa</b>.</>,
  },
  // 📈 LOS ASCENSOS (Dlx, 17/10/2026: «quizás crear uno que diga RANKING ASCENSOS en la página de rankings»): el
  // ranking de ascenso de cada servidor, al día (`bot/ascenso.py`). Su propia vista (`Ascensos`): un servidor por vez
  ascensos: {
    et: 'Ascensos', propia: Ascensos, filas: () => [], orden: () => 0,
    hay: (L) => !!(L.d.ligas && L.d.ligas.asc && Object.keys(L.d.ligas.asc).length),
    siNo: <><b>Ascensos</b>: el ranking de ascenso de cada servidor que tiene ligas, al día.</>,
    // corto (22/11/2026, la 2.ª revisión): el detalle ya lo dice el párrafo de arriba de la tabla, a 300 px
    baj: <>El ranking de <b>ascenso</b> de cada servidor, al día.</>,
  },
  // 🌍 EL RANKING GLOBAL (21/11/2026): todos los que rapean en español, la Liga, las plazas y los Pro. Dibuja su página
  // entera (global.jsx) debajo de las pestañas: otra gente, otro json (`/global.json`) y otra cuenta
  global: {
    et: 'Global', entera: true, nuevo: '2026-12-07', filas: () => [], orden: () => 0,
    baj: <>Todos los freestylers del habla hispana en una sola tabla: los <b>Pro</b>, las <b>plazas</b> y la <b>Liga</b>.</>,
  },
  // 🏟️ las divisiones de la semana (04/10/2026): su propia vista (`Divisiones`), no la tabla de los demás
  divisiones: {
    // ⚠️ `orden` tiene que estar aunque no haya tabla: `armar()` busca su columna en `COL` y sin él revienta
    et: 'Divisiones', propia: Divisiones, filas: () => [], orden: () => 0, hay: (L) => !!L.d.div,
    siNo: <><b>Divisiones</b>: una tabla por semana, de a 30. Compites en un evento y entras en Sexta; los cinco primeros de cada grupo suben y ganan Puntos de Tienda, y los cinco últimos bajan.</>,
    baj: <>Una tabla por semana, de a 30: compites en un evento y entras. Los <b>primeros</b> de cada grupo suben de división y ganan <b>Puntos de Tienda</b>; los últimos bajan.</>,
  },
};
for (const id of Object.keys(NUMEROS)) SUBS[id].nums = NUMEROS[id];
// 📈 DESDE EL 02/11/2026 LAS DIVISIONES SON EL RANKING ELO (Dlx, 26/10/2026: «divisiones ahora serían Ranking ELO»): el
// ciclo lo avisa con `div.m === 'elo'` y acá cambian el nombre y la explicación. La ruta sigue siendo
// `#/ranking/divisiones` —es la que circula— y `#/ranking/elo` lleva ahí
const DIV_ELO = {
  et: 'Ranking ELO',
  baj: <>Como el Ranked de Brawl Stars: tu rango sale de tu <b>ELO</b>, de Hierro a Mítico, y subes o bajas con cada batalla 1v1. Se mira cada lunes; llegar por primera vez a cada rango paga <b>Puntos de Tienda</b>.</>,
};
// 🪨 DESDE LA T2 (el lobby trae `et`): el ELO de temporada (docs/elo_temporada.md). Lo destapó la prueba en sombra del
// 20/11/2026 (`?prev=elo`): este texto seguía diciendo «cada batalla 1v1»
const DIV_ELO_T2 = {
  et: 'Ranking ELO',
  baj: <>Como el Ranked de Brawl Stars: tu rango sale de tu <b>ELO de temporada</b>, que arranca en 0 cada temporada y sube o baja sólo con las batallas contra gente de tu área. Se mira cada lunes; llegar por primera vez a cada rango paga <b>Puntos de Tienda</b>.</>,
};
export const subDe = (liga, id) => (id === 'divisiones' && liga && liga.d.div && liga.d.div.m === 'elo'
  ? { ...SUBS.divisiones, ...(liga.d.div.et ? DIV_ELO_T2 : DIV_ELO) } : SUBS[id]);
// 🎯 SIN «MISIONES» (02/12/2026, Dlx: «quita Misiones del ranking, va a cambiar mucho»): fuera de las pestañas, de las
// flechas y del menú de arriba (arriba.jsx). `SUBS.misiones` queda para que un link viejo (`#/misiones`, el Pase, «Por qué
// estás ahí») siga abriendo las de la semana en vez de caer en la Temporada sin avisar
export const RANKINGS = ['temporada', 'divisiones', 'global', 'competitivo', 'servidores', 'duelos', 'podios', 'rachas', 'eventos', 'paises', 'crews', 'ascensos', 'mw'];

function req(L, id) {
  const q = (L.d.requisitos || []).find((x) => x.id === id);
  const m = q && /(\d+)/.exec((q.pide || [])[0] || '');
  return m ? Number(m[1]) : 0;
}

// ⚠️ LO VACÍO VA AL FINAL, ordene como ordene; y a igual valor manda el orden de este ranking, no el azar del `sort`
function ordenadas(fs, id, desc) {
  const c = COL[id];
  if (!c) return fs;
  const d = desc ? -1 : 1;
  return fs.map((f, i) => [f, i]).sort((A, B) => {
    let x = c.s(A[0]);
    let y = c.s(B[0]);
    x = x == null ? '' : x; y = y == null ? '' : y;
    if ((x === '') !== (y === '')) return x === '' ? 1 : -1;
    const r = (typeof x === 'string' || typeof y === 'string') ? String(x).localeCompare(String(y), 'es') : x - y;
    return r * d || A[1] - B[1];
  }).map((P) => P[0]);
}

// las filas en el orden de este ranking, con su lugar: `_o` contando a todos, `_i` el número (salta a quien está
// fuera de concurso). ⚠️ COPIAS: las filas son las de `window.D`, y app.js les escribe sus propios `_o` e `_i`
function armar(liga, cfg) {
  let base = cfg.filas(liga).map((f) => Object.assign({}, f));
  if (typeof cfg.orden === 'function') base.sort(cfg.orden);
  else base = ordenadas(base, cfg.orden, !COL[cfg.orden].txt && cfg.orden !== 'pos');
  let nro = 0;
  base.forEach((f, i) => {
    f._o = i + 1;
    f._i = (cfg.sinPuesto && cfg.sinPuesto(f)) || f.fc ? 0 : ++nro;
  });
  return base;
}
// el número que se muestra: la Temporada, el oficial; los demás, el de este ranking
const numero = (cfg, f) => (cfg.num ? cfg.num(f) : cfg.orden === 'pos' ? (f.fc ? 0 : f.pos) : f._i);
// por el OVR de su servidor; a igual OVR, el que va más arriba en la Liga
function ordenOsv(a, b) { return (b.osv || 0) - (a.osv || 0) || (a.o || a.pos || 999) - (b.o || b.pos || 999); }
const clave = (f) => f.k || f.cc || f.crew || f.n;

// ── el podio: las cartas de verdad paradas en su escalón, el 1 en el medio ─────────────────────────────────────────
function Podio({ liga, cfg, top, sem }) {
  return (
    <ol className={'rk-podio' + (cfg.grupo ? ' grupos' : '')} aria-label={'Podio de ' + cfg.et}>
      {top.map((f, i) => {
        let vis;
        let nombre = null;
        let nota = null;
        if (cfg.grupo === 'pais') {
          vis = <a className="rk-pvis" href={'#/pais/' + f.cc}><Bandera cc={f.cc} cls="rk-pflag" /></a>;
          nombre = nombrePais(f.cc);
        } else if (cfg.grupo === 'crew') {
          vis = <a className="rk-pvis" href={'#/crew/' + encodeURIComponent(f.clave || f.crew)}><LogoCrew c={f} cls="rk-plogo" /></a>;
          nombre = limpio(f.crew);
        } else if (!cfg.podio) {
          // 🪪 SIN CARTA PROPIA, LA CARA (21/11/2026, la revisión visual): Duelos, Podios, Rachas, Actividad y Most Wanted
          // ponían la carta de Temporada, y su «#22» grabado contradecía el «2» de este escalón. Como el podio del ELO
          const p = liga.T[f.k] || f;
          vis = <a href={'#/r/' + encodeURIComponent(f.k)}><Cara liga={liga} k={f.k} nombre={p.n} cls="cara rka-pcara" grande /></a>;
          nombre = limpio(p.n);
        } else {
          const t = liga.T[f.k];
          const cual = cfg.podio === 'competitivo' && t && (t.c || []).includes('competitivo') ? 'competitivo'
            : cfg.podio === 'servidor' && t && (t.c || []).includes('servidor') ? 'servidor' : 'temporada';
          vis = <Carta liga={liga} k={f.k} cual={cual} cls="rk-ci" />;
          // ⏳ mientras la carta se redibuja, su número puede no coincidir con este orden: se dice
          if (liga.cartaVieja(f.k, cual)) nota = <small className="rk-pnota"><Ico n="reloj" t={12} />redibujando</small>;
        }
        return (
          <li key={clave(f)} className={'rk-p p' + (i + 1)}>
            <div className="rk-pv">{vis}{nota}</div>
            <div className="rk-ped">
              <span className="rk-ped-n">{numero(cfg, f) || i + 1}</span>
              {nombre ? <b>{nombre}</b> : null}
              {cfg.dato ? <small>{cfg.dato(f)}</small> : null}
              {/* 📈 lo que sumó esta semana: lo único que la tarjeta no dice (Dlx, 20/10/2026: «no pongas información que
                  la tarjeta ya tiene»; el nombre y el OVR están en la tarjeta) */}
              {sem && sem.g && sem.g[f.k] ? (() => { const v = sem.g[f.k][sem.g[f.k].length - 1] || 0; return <small className={'rk-psem' + (v ? '' : ' q')}>{v ? '+' + num(v) : '0'}<span className="rk-psem-l"> esta semana</span><span className="rk-psem-c"> sem.</span></small>; })() : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

// ¿la pantalla es de celular? (el mismo corte de 900 px que el resto de la página)
// `q`: otro corte (21/11/2026: la lista de dos renglones va sólo debajo de 700 px; a 768 dejaba ~500 px vacíos en cada fila)
function useMovil(q = '(max-width: 899px)') {
  const [m, setM] = useState(() => typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(q).matches : false);
  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const mq = window.matchMedia(q);
    const f = () => setM(mq.matches);
    if (mq.addEventListener) mq.addEventListener('change', f); else mq.addListener(f);
    return () => { if (mq.removeEventListener) mq.removeEventListener('change', f); else mq.removeListener(f); };
  }, [q]);
  return m;
}

// ── 2 · LOS QUE TENÉS CERCA: el de arriba, vos y el de abajo, con cuánto los separa. Dlx, 02/10/2026: «me gusta».
// Es lo que hace volver a mirar: a quién pasás si ganás el próximo ─────────────────────────────────────────────────
function distancia(cfg, a, b) {
  if (!cfg.valor) return null;
  const [val, u, dec] = cfg.valor;
  const d = val(a) - val(b);
  if (d <= 0) return null;
  return (dec ? coma(d, dec) : num(d)) + ' ' + (Array.isArray(u) ? u[d === 1 ? 0 : 1] : u);
}
// ── 🪪 LA TIRA «TÚ», ADENTRO DEL ESCENARIO (la maqueta C v5 del Ranking, Dlx, 20/10/2026: «algo corto de vos…
// el Verme en la lista podría estar mucho mejor… un botón mejorado ahí mismo»): tu foto, tu puesto, a cuánto estás del
// de arriba, quién tienes arriba y abajo en chips, y el botón «Ver mi fila». Reemplaza a «Los que tenés cerca» (que
// vivía debajo de los filtros) y a la invitación a entrar con Discord. En tú, no en vos (Dlx: «nada argentino») ──────
// 🖤 «PONLE TU BANDERA A TU FILA» (25/11/2026, Dlx: «Todo», a invitar a ponerse un fondo: sólo 10 lo tenían). En tu tarjeta
// de «Tu lugar», si tu fila no tiene fondo y tienes país: un toque la deja puesta (`ponerFondoLugar()`, sin ir a Tus
// fondos) y la fila cambia al toque. «Ahora no» la esconde en este navegador
const L_INVITA = 'lg:fila-invita-no';
function InvitaFondo({ liga, f }) {
  const fondos = useFondos();
  const [no, setNo] = useState(() => { try { return !!localStorage.getItem(L_INVITA); } catch (e) { return false; } });
  const [est, setEst] = useState('');
  if (!f || !f.k || !f.cc || !fondos || no) return null;
  const t = (liga.T && liga.T[f.k]) || f;
  if (est !== 'listo' && fondoPropio(fondos[f.k], 'fila', { cc: f.cc, sv: t.sv, cw: liga.crewDe ? liga.crewDe(t) : null })) return null;
  if (est === 'listo') return <p className="rk-tu-fondo listo" role="status">Listo: tu fila ya lleva tu bandera. Se cambia en <a href="#/cuenta/fondos">Tus fondos</a>.</p>;
  const poner = async () => {
    setEst('va');
    try { await ponerFondoLugar(f.k, 'fila', 'bandera'); setEst('listo'); } catch (e) { setEst('mal'); }
  };
  return (
    <p className="rk-tu-fondo">
      <button type="button" className="btn borde2 chico" disabled={est === 'va'} onClick={poner}>{est === 'va' ? 'Poniendo…' : 'Ponle tu bandera a tu fila'}</button>
      {est === 'mal' ? <span>No se pudo: prueba en <a href="#/cuenta/fondos">Tus fondos</a>.</span> : null}
      <button type="button" className="rk-tu-no" onClick={() => { try { localStorage.setItem(L_INVITA, '1'); } catch (e) { /* nada */ } setNo(true); }}>Ahora no</button>
    </p>
  );
}

function TuTira({ x, cfg, sub, base, iYo, lugar, yo, dc, encontrarme, tira, miraEst }) {
  const { liga } = x;
  const nombreDe = (g) => (cfg.grupo === 'pais' ? nombrePais(g.cc) : cfg.grupo === 'crew' ? limpio(g.crew) : limpio(g.n));
  // 🧭 lo que va en «Por qué estás ahí y cómo subir» (porque.jsx): tu fila de ESTE ranking y quién tienes arriba
  const ctx = (f, n, arriba) => ({ liga, yo, f, n, arriba, base, iYo, grupo: cfg.grupo, nombreDe, numero: (g) => numero(cfg, g),
    sinPuesto: !!(f && cfg.sinPuesto && cfg.sinPuesto(f)), lugarTxt: lugar && !f ? lugar.txt : '',
    // Actividad «En general» (eventos + liga + duelos) o «En eventos»: cada una se explica con lo que la ordena
    general: !!(cfg.cols && cfg.cols.includes('act')),
    // Rachas «La más larga» o «Ahora»: la que ordena es la primera columna después del nombre
    larga: !!(cfg.cols && cfg.cols[2] === 'rmax') });
  if (!yo && !dc) {
    return (
      <div className="rk-tu invita" ref={tira}>
        <span className="rk-tu-l"><Ico n="yo" t={22} /><b>Entra con Discord y te marcamos en cada ranking.</b></span>
        <button type="button" className="btn verde chico rk-tu-btn" onClick={accion.cuenta}>Entrar</button>
      </div>
    );
  }
  if (!yo && miraEst === 'entrar') {
    // 🔑 la sesión venció (30 días) y el navegador todavía te recuerda: no es que no tengas perfil (13/11/2026)
    return (
      <div className="rk-tu invita" ref={tira}>
        <span className="rk-tu-l"><Ico n="yo" t={22} /><b>Tu sesión venció: entra de nuevo con Discord y te marcamos en cada ranking.</b></span>
        <button type="button" className="btn verde chico rk-tu-btn" onClick={accion.entrar}>Entrar</button>
      </div>
    );
  }
  if (!yo && miraEst === 'buscando') {
    return (
      <div className="rk-tu invita" ref={tira} aria-busy="true">
        <span className="rk-tu-l"><Ico n="yo" t={22} /><b>Buscando tu lugar…</b></span>
      </div>
    );
  }
  if (!yo && dc && dc.clave) {
    // verificado, pero sin fila en la temporada: todavía no jugó
    return (
      <div className="rk-tu invita" ref={tira}>
        <span className="rk-tu-l"><Ico n="yo" t={22} /><b>Todavía no estás en este ranking: compite en un evento y apareces.</b></span>
      </div>
    );
  }
  if (!yo) {
    // entraste, pero tu Discord no está atado a ningún rapero de la Liga: verificarte lo ata
    return (
      <div className="rk-tu invita" ref={tira}>
        <span className="rk-tu-l"><Ico n="yo" t={22} /><b>No encontramos tu perfil de rapero: si ya competiste, verifícate y te marcamos en cada ranking.</b></span>
        <a className="btn verde chico rk-tu-btn" href="#/cuenta/verificar">Verificarme</a>
      </div>
    );
  }
  if (!lugar) {
    return (
      <div className="rk-tu invita" ref={tira}>
        <span className="rk-tu-l"><Ico n="yo" t={22} /><b>Todavía no estás en este ranking: compite en un evento y apareces.</b></span>
        <Porque sub={sub} c={ctx(null, 0, null)} n={0} titulo={cfg.et} linea="Tu lugar · todavía no estás en este ranking" />
      </div>
    );
  }
  const f = iYo >= 0 ? base[iYo] : null;
  // ⚠️ sin fila en esta tabla (fuera de las 200 que viajan), el número es el de tu fila (`lugar.n`)
  const n = f ? numero(cfg, f) : lugar.n || 0;
  // 🏟️ en «Servidores» los vecinos son de TU servidor (18/11/2026): la base mezcla todos y el número es el de adentro de
  // cada uno, así que el #1 de DDF salía «A … de <uno de FFA>, el #7»
  const mismo = (g) => !cfg.porSv || g.sv === f.sv;
  const arriba = f && n ? base.slice(0, iYo).reverse().find((g) => mismo(g) && numero(cfg, g)) : null;
  const abajo = f && n ? base.slice(iYo + 1).find((g) => mismo(g) && numero(cfg, g)) : null;
  const dA = arriba ? distancia(cfg, arriba, f) : null;
  const dB = abajo ? distancia(cfg, f, abajo) : null;
  // la frase: a cuánto estás del de arriba (y si está a un evento, que se note)
  let frase = lugar.txt;
  if (n && arriba && dA) {
    const [val] = cfg.valor;
    const d = val(arriba) - val(f);
    frase = 'A ' + dA + ' de ' + nombreDe(arriba) + ', el #' + numero(cfg, arriba) + (d <= 2 && !cfg.grupo ? ': si ganas el próximo, lo pasas.' : '.');
  } else if (f && n && !arriba) frase = 'Eres el #1' + (abajo && dB ? ': le sacas ' + dB + ' a ' + nombreDe(abajo) + '.' : '.');
  const chip = (g, d, cls, txt) => (
    <span className={'rk-tu-chip ' + cls}><i aria-hidden="true" />
      {cfg.grupo === 'pais' ? <Bandera cc={g.cc} cls="rk-tu-flag" /> : cfg.grupo === 'crew' ? <LogoCrew c={g} cls="rk-tu-logo" /> : <Cara liga={liga} k={g.k} nombre={g.n} cls="cara rk-tu-cara" />}
      <b>{nombreDe(g)}</b>{txt ? <em>{txt}</em> : null}</span>
  );
  return (
    <div className="rk-tu" ref={tira}>
      {!cfg.grupo && (f || yo) ? <FondoPropio liga={liga} k={(f || yo).k} /> : null}
      <div className="rk-tu-l">
        {lugar.cara}
        <span className="rk-tu-n"><Num n={n} fc={f && f.fc} /></span>
        {/* «igual que el lunes» sólo en la Temporada y si ya estaba el lunes (18/11/2026): `mov` es el `mv` del ciclo, que
            mide sólo el puesto de la Temporada contra la foto del lunes; en los demás rankings la frase decía un dato que
            nadie midió, y a quien debutó esta semana (`nu`) no hay lunes con qué comparar */}
        <span className="rk-tu-t"><small>{lugar.quien}{lugar.mov ? <> · <Mov mv={lugar.mov} largo /></> : n && sub === 'temporada' && !(f || yo).nu ? ' · igual que el lunes' : ''}</small><b>{frase}</b></span>
      </div>
      {!cfg.grupo && dc && (f || yo) ? <InvitaFondo liga={liga} f={f || yo} /> : null}
      {arriba || abajo ? (
        <div className="rk-tu-chips">
          {arriba ? chip(arriba, dA, 'up', dA ? 'a ' + dA : null) : null}
          {abajo ? chip(abajo, dB, 'dn', dB ? 'le sacas ' + dB : null) : null}
        </div>
      ) : null}
      {lugar.verificar ? <a className="btn verde chico rk-tu-btn" href="#/cuenta/verificar">Verificarme</a>
        : lugar.ir ? <button type="button" className="btn verde chico rk-tu-btn" onClick={encontrarme}>Ver mi fila ↓</button> : null}
      <Porque sub={sub} c={ctx(f, n, arriba)} n={n} titulo={cfg.et} linea={'Tu lugar · ' + (n ? '#' + n + ' · ' : '') + frase} />
    </div>
  );
}

// ── 📱 LA LISTA DEL CELULAR, EN FILAS DE DOS RENGLONES (Taste, app-screens §12: «tables become lists of two-line rows»;
// la maqueta C v5). Línea 1: puesto, foto, nombre, bandera y servidor; línea 2: lo que importa de este ranking; a la
// derecha, el número que ordena. Tocar la fila la abre, como en la tabla. «Todos los datos» vuelve a la tabla entera ──
function ListaCel({ x, cfg, vis, abierta, setAbierta, miFila, corteK, directoK, sinFiltro, perf, sub, svFijo }) {
  const { liga } = x;
  // `isv` también (18/11/2026): es el puesto de «Servidores», que ya va a la izquierda; se repetía a la derecha en grande
  // y el OVR SV, que es lo que ordena, bajaba al segundo renglón
  // 🧩 el nombre es el de este ranking (21/11/2026): en Países y Crews la columna es `pais`/`crew`, no `n`, y se colaba
  // como número grande mientras `COL.n` dibujaba una persona con la fila de un grupo (un «9» en un círculo, la cara de otro)
  const nom = (cfg.movil || cfg.cols).find((id) => ['n', 'pais', 'crew'].includes(id)) || 'n';
  const ids = (cfg.movil || cfg.cols).filter((id) => !['pos', 'i', 'isv', nom].includes(id));
  const lead = ids[0];
  // 🏟️ con un servidor elegido, «Servidor FFA» en cada fila no dice nada que el filtro no diga (22/11/2026, la 2.ª revisión)
  const resto = ids.slice(1).filter((id) => !(id === 'svc' && svFijo));
  // en el renglón de la lista el servidor va como texto: un link de 43×20 adentro de una fila que se abre al tocarla
  // llevaba al servidor en vez de abrir la fila
  const dato = (id, f) => (id === 'svc' && f.sv
    ? <span className="rk-svc"><img alt="" src={x.liga.logo(f.sv)} />{siglaDe(f.sv)}</span> : COL[id].v(f, x));
  return (
    <ol className="rk-lista">
      {vis.map((f) => {
        const k = clave(f);
        const ab = abierta === k;
        const t = liga.T[f.k] || f;
        const mio = k === miFila;
        const sem = x.sem && x.sem.g && x.sem.g[f.k] ? x.sem.g[f.k][x.sem.g[f.k].length - 1] || 0 : null;
        const puede = cfg.grupo || f.k;
        const cl = ['rk-fila', mio ? 'yo' : '', f.fc ? 'fc' : '', cfg.sinPuesto && cfg.sinPuesto(f) ? 'chica' : '', ab ? 'abierta' : ''].filter(Boolean).join(' ');
        return (
          <Fragment key={k}>
            <li data-c={k} className={cl} aria-expanded={puede ? ab : undefined}
              onClick={puede ? (e) => { if (!e.target.closest('a, button')) setAbierta(ab ? null : k); } : undefined}>
              <span className="rk-fila-n">{COL[cfg.cols[0]].v(f, x)}</span>
              <span className="rk-fila-q">{COL[nom].v(f, x)}
                <small className="rk-fila-2">
                  {sub === 'temporada'
                    // «—» mientras /api/semanas no llegó (18/11/2026): «0» le decía a todos que no sumaron nada
                    // «sem.» y no «esta semana» (21/11/2026): a 390 se cortaba en la mitad de las filas («esta sema…»)
                    ? <>{num(f.pts)} pts · <em className={sem ? 'sem' : 'q'}>{sem ? '+' + num(sem) : x.sem ? '0' : '—'}</em> sem.</>
                    : resto.map((id) => <span key={id}>{COL[id].tl || COL[id].tc || COL[id].t} {dato(id, f)}</span>)}
                </small>
              </span>
              <span className="rk-fila-d">
                <b className="rk-fila-v">{lead ? COL[lead].v(f, x) : null}</b>
                {sub === 'temporada' ? <span className="rk-fila-r">{COL.rg.v(f, x)}</span> : null}
              </span>
            </li>
            {ab ? <li className="rk-fila-det"><Detalle x={x} cfg={cfg} f={f} perf={perf} /></li> : null}
            {/* corto, para que entre en un renglón a 390 (22/11/2026: «LA SUPERLIGA» quedaba sola abajo) */}
            {directoK === k && sinFiltro ? <li className="rk-fila-corte directo"><a href="#/ligas/superliga"><Ico n="copa" t={14} /> Hasta acá, directo a la Superliga</a></li> : null}
            {corteK === k && sinFiltro ? <li className="rk-fila-corte"><a href={'#/ligas/' + (sub === 'competitivo' ? 'superliga' : 'clausura')}><Ico n="copa" t={14} /> Hasta acá clasifican a la {sub === 'competitivo' ? 'Superliga' : 'Clausura'}</a></li> : null}
          </Fragment>
        );
      })}
    </ol>
  );
}

// ── ⚔️ TÚ CONTRA ÉSE, POR CATEGORÍAS (a «Us vs Them» de 21st; la maqueta C): al abrir una fila, seis categorías con una
// barra por lado y quién gana cada una. Sólo con cuenta y sobre otra persona ─────────────────────────────────────────
// `lados` (13/11/2026, Países y Crews): `[tu dibujo, el suyo, quién eres, su nombre, «ganas»]`; sin él, dos personas
function Versus({ x, a, b, cats, lados }) {
  const [visA, visB, yoT, suN, ganas] = lados || [<Cara key="a" liga={x.liga} k={a.k} nombre={a.n} cls="cara rk-vs-cara" />,
    <Cara key="b" liga={x.liga} k={b.k} nombre={b.n} cls="cara rk-vs-cara" />, 'TÚ', limpio(b.n), 'Ganas'];
  const gana = cats.filter(([, v1, v2]) => v1 > v2).length;
  const peor = cats.filter(([, v1, v2]) => v2 > v1).sort((p, q) => (q[2] - q[1]) / (q[2] || 1) - (p[2] - p[1]) / (p[2] || 1))[0];
  return (
    <div className="rk-vs">
      <div className="rk-vs-cab">{visA}<b>{yoT} CONTRA {suN.toUpperCase()}</b>{visB}</div>
      {cats.map(([t, v1, v2, fmt]) => {
        const m = Math.max(v1, v2, 1);
        return (
          <div className="rk-vs-f" key={t}>
            <b className={'rk-vs-n' + (v1 > v2 ? ' g' : '')}>{fmt(v1)}</b>
            <i className={'rk-vs-b l' + (v1 > v2 ? ' g' : '')} style={{ '--w': Math.round(100 * v1 / m) + '%' }} />
            <span className="rk-vs-t">{t}</span>
            <i className={'rk-vs-b r' + (v2 > v1 ? ' g' : '')} style={{ '--w': Math.round(100 * v2 / m) + '%' }} />
            <b className={'rk-vs-n' + (v2 > v1 ? ' g' : '')}>{fmt(v2)}</b>
          </div>
        );
      })}
      <p className="rk-det-c">{ganas} {gana} de {cats.length} categorías.{peor ? (lados ? ' Lo que más los separa: ' : ' Lo que más te separa: ') + peor[0].toLowerCase() + '.' : ''}</p>
    </div>
  );
}

// 💪 SUS FORTALEZAS EN EL COMPETITIVO: las cinco dimensiones del Score. La barra va del color de su rango, que sale del
// payload. Y desde el 13/11/2026 (Dlx: «a veces la gente no sabe cómo mejorar la eficiencia, consistencia, dominancia,
// racha o diversidad… crea un botón ahí, cómo mejorar mis fortalezas») cada una dice cómo se sube: el texto y su vara
// vienen en la Guía del payload (`_como_subir()` de subir_web.py, desde `competitivo.ANCLAS`)
// 🪟 Y SE ABRE COMO POP-UP, NO DESPLEGADO (Dlx, el mismo día: «que no sea algo que agrande la página… que sea un pop up
// así como lo que hicimos con lo otro»): el `dialog` de los pop-ups del panel (`pn-pop` + `PopCab`)
// 🎨 Y CADA UNA EN SU TARJETA (Dlx, al verlo: «que sea mejor visto y explicado… que se vea estético»): su ícono y su
// color, cuánto pesa en el Score, qué mide, cómo se sube y qué pide el 100; con cuenta, tu número, con «tu fuerte» y
// «a trabajar» marcados. El color es de esa fortaleza, no de un rango
const COLOR_DIM = { Eficiencia: '#F5B700', Consistencia: '#29B298', Dominancia: '#E41373', Racha: '#E0703A', Diversidad: '#4C8DFF' };
function Dims({ D, val, color, tuyas, conf, mias }) {
  const dlg = useRef(null);
  const hay = D.some((d) => Array.isArray(d[4]) && d[4].length === 3);
  const mx = mias ? mias.indexOf(Math.max(...mias)) : -1;
  const mn = mias ? mias.indexOf(Math.min(...mias)) : -1;
  const pesoMax = Math.max(1, ...D.map((d) => d[3] || 0));
  return (
    <div className="rk-dims-c">
      <span className="rk-det-t">{tuyas ? 'TUS FORTALEZAS' : 'SUS FORTALEZAS'}</span>
      <ul className="rk-dims">
        {D.map((d, i) => (
          <li key={d[1]} title={d[2]}>
            <span>{d[0]} {d[1]}</span>
            <i><u style={{ width: Math.max(2, Math.min(100, val[i] || 0)) + '%', background: color || undefined }} /></i>
            <b>{val[i] || 0}</b>
          </li>
        ))}
      </ul>
      {hay ? <button type="button" className="rk-dims-como" aria-haspopup="dialog" onClick={() => dlg.current && dlg.current.showModal()}>¿Cómo mejorar mis fortalezas?</button> : null}
      {hay ? (
        <dialog className="pn-pop rk-dims-pop" ref={dlg} aria-label="Cómo mejorar tus fortalezas" onClick={(e) => { e.stopPropagation(); if (e.target === dlg.current) dlg.current.close(); }}>
          <PopCab ico="escudo" t={mias ? 'Tus fortalezas' : 'Las fortalezas'} sub="Qué mide cada una y cómo subirla" cerrar={() => dlg.current.close()} />
          <div className="fz-pop">
            <p className="fz-intro">El <b>Score</b> sale de estas cinco, cada una de 0 a 100. Las que más pesan son las que más lo mueven.</p>
            <ul className="fz-l">
              {D.map((d, i) => {
                const [mide, sube, cien] = Array.isArray(d[4]) ? d[4] : ['', '', ''];
                const v = mias ? Math.max(0, Math.min(100, mias[i] || 0)) : null;
                return (
                  <li key={d[1]} className="fz-c" style={{ '--fz': COLOR_DIM[d[1]] || '#E41373' }}>
                    <div className="fz-cab">
                      <span className="fz-ic" aria-hidden="true">{d[0]}</span>
                      <b>{d[1]}</b>
                      {mias && i === mx && mx !== mn ? <em className="fz-tag bien">Tu fuerte</em> : null}
                      {mias && i === mn && mx !== mn ? <em className="fz-tag mal">A trabajar</em> : null}
                      <span className="fz-peso" title="Cuánto pesa en el Score"><i><u style={{ width: Math.round(100 * (d[3] || 0) / pesoMax) + '%' }} /></i>{d[3]} %</span>
                    </div>
                    <p className="fz-mide">{mide}</p>
                    <p className="fz-sube"><small>CÓMO SUBIRLA</small>{sube}</p>
                    <div className="fz-pie">
                      <span className="fz-cien"><small>PARA EL 100</small>{cien}</span>
                      {v !== null ? (
                        <span className="fz-tuyo" aria-label={'Tú: ' + v + ' de 100'}>
                          <small>TÚ</small><i><u style={{ width: Math.max(2, v) + '%' }} /></i><b>{v}</b>
                        </span>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="fz-notas">
              <p><b>Tier 1 y 2</b>Sólo cuentan los eventos de servidores Tier 1 y 2.</p>
              {conf ? <p><b>Confianza</b>Hasta los {conf} eventos el Score se multiplica por menos de 1: competir más también lo sube.</p> : null}
            </div>
          </div>
        </dialog>
      ) : null}
    </div>
  );
}

// 🏆 LA GRAN FINAL DE LA T1 (Dlx, 12/10/2026): clasifican los 16 primeros CON NÚMERO de Temporada y de Competitivo,
// dos torneos, y quien está en los dos juega los dos. Desde el 16/10/2026 tienen nombre: la del Competitivo es la
// SUPERLIGA y la de la Temporada la CLAUSURA, cada una con su página en Ligas (ligas.jsx, `topCierre()` los cuenta igual). Fecha y nombre los anuncia Dlx: hasta entonces, sólo con la
// vista previa `?prev=fin` (`lg:prev-fin`).
// ✅ PARA TODOS DESDE EL 13/10/2026 (Dlx, a «¿la muestro a todos?»: «mostrarla ya a todos»)
function verFinal() {
  return true;
}
function clasificados(cfg, base) {
  if (!cfg.final || !verFinal()) return null;
  const out = [];
  for (const f of base) {
    if (out.length >= cfg.final) break;
    if (numero(cfg, f)) out.push(f);
  }
  return out;
}

// ── 4 · LA FILA QUE SE ABRE AHÍ MISMO: sus números, sus últimos eventos y de dónde salen sus puntos, sin salir del
// ranking (Dlx, 02/10/2026: «me gusta»). El historial es el de `/api/perfiles`, el mismo que usa su perfil: se pide
// una vez, con `perfiles()` de app.js, la primera vez que se abre una fila ──────────────────────────────────────────
function Detalle({ x, cfg, f, perf }) {
  const { liga } = x;
  const pub = usePases();
  if (cfg.grupo) {
    const gente = cfg.grupo === 'pais' ? ((liga.paisDe(f.cc) || {}).gente || [])
      : (f.gente || []).map((n) => liga.fila(n)).filter(Boolean).sort((a, b) => (a.o || 999) - (b.o || 999));
    const href = cfg.grupo === 'pais' ? '#/pais/' + f.cc : '#/crew/' + encodeURIComponent(f.clave || f.crew);
    // 🆚 TU PAÍS / TU CREW CONTRA (Dlx, 13/11/2026: «cuando uno presiona… debería aparecer una comparativa… para cada
    // ranking»): las personas ya la tenían; acá, tu fila de esta misma tabla contra la que abriste
    const esPais = cfg.grupo === 'pais';
    const mia = (x.base || []).find((g) => (esPais ? x.miCc && g.cc === x.miCc : x.miCrew && limpio(g.crew).toLowerCase() === x.miCrew));
    const T = liga.d.crews_tiers;
    const prom = (g) => Math.round((g.pts || 0) / (g.n || 1));
    const cats = !mia || mia === f || (esPais ? mia.cc === f.cc : mia.crew === f.crew) ? null : [
      ['Puntos', mia.pts || 0, f.pts || 0, num], ['Raperos', mia.n || 0, f.n || 0, String], ['Por rapero', prom(mia), prom(f), num],
    ].concat(!esPais && T && T.nombres ? [['Tier', mia.tier || 0, f.tier || 0, (n) => T.nombres[n] || '—']] : []);
    const lados = cats ? (esPais
      ? [<Bandera key="a" cc={mia.cc} cls="rk-vs-flag" />, <Bandera key="b" cc={f.cc} cls="rk-vs-flag" />, 'TU PAÍS', nombrePais(f.cc), 'Tu país gana']
      : [<LogoCrew key="a" c={mia} cls="rk-clogo rk-vs-logo" />, <LogoCrew key="b" c={f} cls="rk-clogo rk-vs-logo" />, 'TU CREW', limpio(f.crew), 'Tu crew gana']) : null;
    return (
      <div className="rk-det-in">
        <div className="rk-det-l">
          {/* ⬆️ el link, ARRIBA (02/12/2026, Dlx: «la opción "Ver su perfil" tiene que estar arriba, no abajo») */}
          <div className="rk-det-acc rk-det-arriba"><a className="btn negro chico" href={href}>Ver {cfg.grupo === 'pais' ? nombrePais(f.cc) : limpio(f.crew)}</a></div>
          {cats ? <Versus x={x} a={mia} b={f} cats={cats} lados={lados} /> : null}
          <span className="rk-det-t">SU GENTE{gente.length ? ' · ' + gente.length : ''}</span>
          {gente.length ? (
            <ol className="rk-det-g">
              {gente.slice(0, 6).map((g) => (
                <li key={g.k}><a href={'#/r/' + encodeURIComponent(g.k)}><Num n={g.fc ? 0 : g.pos} fc={g.fc} />
                  <Cara liga={liga} k={g.k} nombre={g.n} cls="cara rk-det-cara" /><b>{limpio(g.n)}</b><small>{num(g.pts)} pts</small></a></li>
              ))}
            </ol>
          ) : <p className="rk-det-c">Nadie con puesto todavía.</p>}
        </div>
      </div>
    );
  }
  const t = liga.T[f.k] || f;
  const P = perf && perf.p ? perf.p[f.k] : null;
  const E = (perf && perf.e) || {};
  const evs = perf ? ((P && P.ev) || []).map(([n, puesto, pts]) => ({ n, puesto, pts, e: E[n] || E[String(n)] || [] }))
    .sort((a, b) => String(b.e[2] || '').localeCompare(String(a.e[2] || ''))) : null;
  // 🃏 LA CARTA DE ESTE RANKING (26/10/2026: «cada página con su carta»): el Competitivo y los Duelos abren la Competitiva,
  // la Temporada la de Temporada; en los demás, la carta principal que eligió, y si no eligió, la Temporada
  const tiene = (c) => (t.c || []).includes(c);
  const deAca = cfg.podio || (cfg.et === 'Duelos' ? 'competitivo' : '');
  const cp = pub && pub.cp ? pub.cp[f.k] : '';
  const cual = deAca && tiene(deAca) ? deAca : cp && tiene(cp) ? cp : tiene('temporada') ? 'temporada' : (t.c || [])[0];
  // 📊 los números de ESTE ranking (`NUMEROS`); las cinco dimensiones, sólo con la Competitiva desbloqueada, como en
  // el perfil (Dlx, 07/10/2026: «para q te muestre sus fortalezas necesita tener desbloqueada la tarjeta competitiva»)
  const nums = cfg.nums || NUMEROS.temporada;
  const D = (liga.d.guia || {}).score || [];
  const c = {
    liga, fila: f, D,
    P: (k) => (perf && perf.p ? perf.p[k] : null),
    sem: (g) => (x.sem && x.sem.g && x.sem.g[g.k] ? x.sem.g[g.k][x.sem.g[g.k].length - 1] || 0 : 0),
    dims: (g) => { const dm = ((perf && perf.p && perf.p[g.k]) || {}).dm; return D.length && dm && (g.c || []).includes('competitivo') ? dm : null; },
  };
  const yo = x.yoK && x.yoK !== f.k ? liga.T[x.yoK] : null;
  const vs = yo && !cfg.grupo;
  return (
    <div className="rk-det-in">
      {cual ? <div className="rk-det-carta"><Carta liga={liga} k={f.k} cual={cual} cls="rk-det-ci" /></div> : null}
      <div className="rk-det-l">
        {/* ⬆️ «Ver su perfil», ARRIBA (02/12/2026, Dlx: «tiene que estar arriba, no abajo»): abajo había que pasar sus
            números, la comparación, las semanas y sus eventos para encontrarlo */}
        <div className="rk-det-acc rk-det-arriba"><a className="btn negro chico" href={'#/r/' + encodeURIComponent(f.k)}>Ver su perfil</a></div>
        <dl className="rk-det-n">
          {nums.det(t, c).filter(Boolean).map(([dt, dd]) => <div key={dt}><dt>{dt}</dt><dd>{dd}</dd></div>)}
        </dl>
        {/* 💪 EN EL COMPETITIVO, SUS FORTALEZAS SIEMPRE Y LAS TUYAS CONTRA LAS SUYAS AL COSTADO (Dlx, 13/11/2026: «al
            costado, si es que fuese competitivo, aparecería mis estadísticas, comparándome»). Antes una tapaba a la otra */}
        {nums === NUMEROS.competitivo && c.dims(t) ? (
          <div className={'rk-dims-par' + (vs ? ' con-vs' : '')}>
            <Dims D={c.D} val={c.dims(t)} color={t.rg ? liga.colorRg(t.rg) : ''} tuyas={!!x.yoK && x.yoK === f.k}
              mias={x.yoK === f.k ? c.dims(t) : yo ? c.dims(yo) : null}
              conf={((liga.d.guia || {}).conf || [])[2] ? liga.d.guia.conf[2][0] : 0} />
            {vs ? <Versus x={x} a={yo} b={t} cats={nums.vs(yo, t, c)} /> : null}
          </div>
        ) : vs ? <Versus x={x} a={yo} b={t} cats={nums.vs(yo, t, c)} /> : null}
        {!nums.sinSemanas && x.sem && x.sem.g[f.k] ? <Semanas g={x.sem.g[f.k]} lunes={x.sem.lunes} /> : null}
        <span className="rk-det-t">SUS EVENTOS{evs && evs.length ? ' · ' + evs.length : ''}</span>
        {evs === null ? <p className="rk-det-c">Cargando…</p> : !evs.length ? <p className="rk-det-c">Todavía no compitió en la temporada.</p> : (
          <ol className="rk-det-e">
            {evs.slice(0, 5).map((ev) => (
              <li key={ev.n}>
                <button type="button" className="sin-boton" onClick={() => accion.llave(ev.n)}>
                  <span className="rk-det-ev"><b>{limpio(ev.e[0] || 'Evento ' + ev.n)}</b><small>{[ev.e[1] ? siglaDe(ev.e[1]) : '', ev.e[4]].filter(Boolean).join(' · ')}</small></span>
                  <span className={'rk-det-r' + (ev.puesto === 'Campeón' ? ' campeon' : '')}>{resultado(ev.puesto, true)}<small>+{num(ev.pts)} pts</small></span>
                </button>
              </li>
            ))}
          </ol>
        )}
        {evs && evs.length > 5 ? <div className="rk-det-acc"><a className="rk-det-mas" href={'#/r/' + encodeURIComponent(f.k)}>y {evs.length - 5} eventos más en su perfil</a></div> : null}
      </div>
    </div>
  );
}

// ── 5 · TU PUESTO COMO IMAGEN PARA HISTORIAS (Dlx, 02/10/2026: «listo»): 1080×1920, con tu carta de verdad parada en
// su escalón, y el menú de compartir del celular (Instagram, WhatsApp…) o, en la compu, el archivo. El marco, la carta
// y el compartir viven en historia.js, que también usa el campeón de Eventos ─────────────────────────────────────────
async function imagenPuesto(liga, cfg, f, n) {
  const { c, g, letra } = await lienzo();
  letra(700, 34, true); g.fillStyle = '#A5A5A0';
  g.fillText(('LIGA GLOBAL · ' + liga.temp + ' · RANKING').toUpperCase(), 72, 132);
  let px = 116;
  letra(900, px, false);
  while (px > 60 && g.measureText(cfg.et.toUpperCase()).width > W - 144) { px -= 6; letra(900, px, false); }
  g.fillStyle = '#F6F6F6'; g.fillText(cfg.et.toUpperCase(), 72, 132 + 24 + px * 0.9);
  // la carta: la de esta categoría si la tiene (la Competitiva en el Competitivo), si no la de Temporada
  const t = liga.T[f.k] || {};
  const cual = cfg.podio === 'competitivo' && (t.c || []).includes('competitivo') ? 'competitivo'
    : cfg.podio === 'servidor' && (t.c || []).includes('servidor') ? 'servidor' : 'temporada';
  const y0 = 330;
  const ch = await carta(g, letra, liga, f.k, f.n, cual, W / 2, y0, 600, 900);
  // el escalón con el puesto: el 1 en verde agua, el 2 en magenta, el resto en blanco
  const ye = y0 + ch + 28;
  const col = n === 1 ? ['#29B298', '#030304'] : n === 2 ? ['#E41373', '#FFFFFF'] : ['#F6F6F6', '#030304'];
  g.fillStyle = col[0]; g.fillRect((W - 600) / 2, ye, 600, 250);
  letra(900, n > 99 ? 150 : 190, false); g.fillStyle = col[1]; g.textAlign = 'center';
  g.fillText('#' + n, W / 2, ye + 195);
  // cuánto subió esta semana (sólo la Temporada lo sabe)
  if (cfg.podio === 'temporada' && t.mv) {
    const sube = t.mv > 0;
    const txt = (sube ? 'SUBIÓ ' : 'BAJÓ ') + Math.abs(t.mv) + (Math.abs(t.mv) === 1 ? ' PUESTO' : ' PUESTOS') + ' ESTA SEMANA';
    letra(700, 36, true); g.textAlign = 'left';
    const w = g.measureText(txt).width + 44;
    const xm = (W - w) / 2;
    const ym = ye + 250 + 78;
    g.fillStyle = sube ? '#29B298' : '#E41373';
    g.beginPath();
    if (sube) { g.moveTo(xm, ym - 4); g.lineTo(xm + 28, ym - 4); g.lineTo(xm + 14, ym - 28); } else { g.moveTo(xm, ym - 28); g.lineTo(xm + 28, ym - 28); g.lineTo(xm + 14, ym - 4); }
    g.closePath(); g.fill();
    g.fillStyle = '#F6F6F6'; g.fillText(txt, xm + 44, ym);
  }
  await pie(g, letra);
  return aPng(c);
}
function BotonHistoria({ liga, cfg, f, n }) {
  const [est, setEst] = useState('');
  const hacer = () => {
    if (est === 'armando') return;
    armarYCompartir(() => imagenPuesto(liga, cfg, f, n), 'mi-puesto-' + (f.k || 'liga') + '.png',
      'Estoy #' + n + ' en ' + cfg.et + ' de la Liga Global. ' + enlace('#/ranking'), setEst, 'ranking');
  };
  const txt = est === 'armando' ? 'Armando la imagen…' : est === 'bajada' ? 'Imagen guardada' : est === 'error' ? 'No pude armarla' : 'Mi puesto para historias';
  return (
    <button type="button" className="btn verde chico rk-hist" onClick={hacer} aria-busy={est === 'armando'} aria-live="polite">
      <Ico n="compartir" t={18} /><span>{txt}</span>
    </button>
  );
}

const VER = 50;
// 📱 EN EL TELÉFONO, DE A POCAS (25/11/2026, Dlx: «all of them», el #2): cada tarjeta de la lista lleva cara, fondo (8.31) y
// sus números, y las 50 de una se armaban de entrada aunque en la pantalla entran 6. Ahora salen `CEL_PRIMERO` y se suman
// `CEL_PASO` antes de que llegues al final (un observador con margen, `crece`): el «Ver todos» de abajo sigue igual
const CEL_PRIMERO = 20;
const CEL_PASO = 20;

// `ver`: lo que va después del ranking en la dirección: qué abre su vista propia (lo usaban las Ligas, que desde el
// 16/10/2026 son su propia sección: `#/ranking/ligas` lleva a `#/ligas`, en App.jsx)
export function Ranking({ liga, sub: subRuta, ver: abre = '', dc, raiz }) {
  const ruta = subRuta === 'elo' ? 'divisiones' : subRuta === 'actividad' ? 'eventos' : subRuta;
  const [sub, setSub] = useState(SUBS[ruta] ? ruta : 'temporada');
  // ⚡ LA PESTAÑA SE ENCIENDE AL TOQUE Y LA TABLA LLEGA DESPUÉS (25/11/2026, Dlx: «improve it»): en el celular cambiar de
  // ranking tardaba en pintar (Cloudflare, INP p75: 432 ms en el Competitivo, 272 en la Temporada; medido acá con la CPU
  // ×4: 1.016 ms). Dibujar la tabla nueva entera iba en el mismo cuadro que el toque. Ahora `tocada` enciende la pestaña
  // en ese cuadro y la tabla se arma en una transición de React, que no traba el toque
  const [tocada, setTocada] = useState(sub);
  useEffect(() => { setTocada(sub); }, [sub]);
  const deslizaRk = useDesliza(sub, RANKINGS);
  useEffect(() => { setSub(SUBS[ruta] ? ruta : 'temporada'); }, [ruta]);
  const [orden, setOrden] = useState(null);
  const [q, setQ] = useState('');
  const [sv, setSv] = useState('');
  const [cc, setCc] = useState('');
  // 🏟️ «Servidores» abre en tu servidor (o el de más gente en la tabla), una vez por entrada: «Todos» sigue andando
  // ⚠️ `svAuto` guarda EL SERVIDOR que puso la vista, y al salir se saca sólo ése (18/11/2026): quedaba puesto y Duelos,
  // Podios o la Temporada abrían filtrados a un servidor que nadie eligió. Uno que eligió la persona se queda
  const svAuto = useRef('');
  useEffect(() => {
    if (sub !== 'servidores') {
      if (svAuto.current && sv === svAuto.current) setSv('');
      svAuto.current = '';
      return;
    }
    if (svAuto.current || !liga) return;
    const xs = (liga.d.tabla || []).filter((f) => f.osv && f.sv);
    if (!xs.length) return;
    const cuenta = {};
    xs.forEach((f) => { cuenta[f.sv] = (cuenta[f.sv] || 0) + 1; });
    const mio = liga.yo && cuenta[liga.yo.sv] ? liga.yo.sv : Object.keys(cuenta).sort((a, b) => cuenta[b] - cuenta[a])[0];
    svAuto.current = mio || '';
    setSv(mio || '');
  }, [sub, liga, sv]);
  const [soloSigo, setSoloSigo] = useState(false);
  const [soloNuevos, setSoloNuevos] = useState(false);
  const [abierta, setAbierta] = useState(null);
  const [perf, setPerf] = useState(() => (typeof window !== 'undefined' && window.PERF) || null);
  const [ver, setVer] = useState(VER);
  const [crece, setCrece] = useState(CEL_PRIMERO);
  const [centinela, setCentinela] = useState(null);
  const [todas, setTodas] = useState(false);
  // 🏁 la pestaña del papel de la Temporada: «La tabla», «Esta semana» o «Por servidor» (el remake A, 18/11/2026)
  const [pap, setPap] = useState('tabla');
  // 🏁 la división elegida del Ranking ELO: la comparten la escalera de arriba y las pestañas de abajo (tanda 2)
  const [divSel, setDivSel] = useDivSel(liga);
  const [irA, setIrA] = useState(null);
  const [yoVisible, setYoVisible] = useState(false);
  const [tiraVisible, setTiraVisible] = useState(false);
  // 🪪 la tira «TÚ», con una ref de función (18/11/2026): con `useRef` el observador se enganchaba sólo al cambiar de
  // ranking, y en Duelos la tira se monta DESPUÉS (cuando llega /api/duelos): no observaba nada y la barra «Tu lugar»
  // quedaba a la vista repitiendo lo mismo. Ahora cada tira nueva que se monta vuelve a engancharlo
  const [tiraEl, tira] = useState(null);
  const [tb, setTb] = useState(0);
  const movil = useMovil();
  // 📱 la lista de dos renglones, sólo en el teléfono: en la tablet va la tabla con las columnas del celular (`cfg.movil`)
  const enLista = useMovil('(max-width: 699px)');
  const nav = useRef(null);
  const tabla = useRef(null);
  const tabs = useRef(null);

  // 🏠 de dónde es cada uno, sólo si lo eligió (Dlx, 12/10/2026). Ver elegidos.js
  const eleg = useElegidos();
  // 💎 lo público del Pase, UNA vez para toda la tabla: el sello Premium de cada fila sale de acá (`x.pub`)
  const pub = usePases();
  // ⚡ un ranking con dos vistas (Actividad): la elegida pisa filas, orden, columnas y la explicación
  const [modo, setModo] = useState(0);
  const cfg0 = subDe(liga, sub) || SUBS.temporada;
  const cfg = cfg0.modos ? { ...cfg0, ...(cfg0.modos[modo] || cfg0.modos[0])[1] } : cfg0;
  const pronto = cfg.pronto || (cfg.hay && !cfg.hay(liga) ? (liga.pre && cfg.bajPre ? cfg.bajPre(liga) : cfg.siNo) : null);
  const mwOn = !!((liga.d.mw && (liga.d.mw.b || []).length) || (liga.d.tabla || []).some((f) => f.caz || f.czd || f.sob));
  // 👀 tú: el verificado (`liga.yo`) o, si no lo estás, el perfil al que te ata tu Discord (`useMira`, 13/11/2026)
  const [miraF, miraEst] = useMira(liga, dc);
  const yo = liga.yo || miraF;
  const miCrewF = yo ? liga.crewDe(yo) : null;
  // 📈 en todo ranking cuyos números las usan (18/11/2026): Actividad y Servidores comparan «Esta semana» en «TÚ CONTRA»,
  // y sin esto, quien entraba directo leía 0 contra 0. Los grupos y las vistas propias no abren filas de gente
  const sem = useSemanas(!pronto && !cfg.propia && !cfg.grupo && !(cfg.nums || NUMEROS.temporada).sinSemanas);
  const due = useDuelos(sub === 'duelos' && !liga.d.duelos, liga.d.sello);
  // 📊 la barra bajo cada nombre, sólo en la Temporada: sus puntos contra el que más sumó
  const maxPts = useMemo(() => (liga.d.tabla || []).reduce((m, f) => Math.max(m, f.pts || 0), 0), [liga]);
  const x = {
    liga, mw: mwOn, yoK: yo ? yo.k : '', sigo: new Set(liga.sigue || []), eleg, sem,
    miCc: yo ? yo.cc : '', miCrew: miCrewF ? limpio(miCrewF.crew).toLowerCase() : '',
    barra: sub === 'temporada', maxPts, pub,
  };

  // 🆕 las crews recién fundadas, sin esperar al ciclo (`conCrewsVivas()`): la lista pública, sólo en esta pestaña
  const { todas: crewsVivas } = useCrews(sub === 'crews' ? 'todas' : 'nada');
  const base = useMemo(() => (pronto ? [] : armar(liga, cfg)), [liga, sub, modo, pronto, due, crewsVivas]); // eslint-disable-line react-hooks/exhaustive-deps
  x.base = base; // tu fila de esta tabla, para «TU PAÍS / TU CREW CONTRA» del detalle
  // 🏆 los que clasifican al torneo de cierre (ver `clasificados()`), y la fila después de la cual va la línea
  const clas = useMemo(() => clasificados(cfg, base), [base, sub]); // eslint-disable-line react-hooks/exhaustive-deps
  const corteK = clas && clas.length === cfg.final ? clave(clas[clas.length - 1]) : null;
  // 🏆 Y EN EL COMPETITIVO, DESPUÉS DEL 4º, LOS QUE VAN DIRECTO A LA SUPERLIGA (Dlx, 16/10/2026: «crear una línea donde
  // dice clasifica directo a la superliga… después del top 4»): del 5º al 16º van al duelo a muerte
  const directoK = sub === 'competitivo' && clas && clas.length > 4 ? clave(clas[3]) : null;

  // al cambiar de ranking: orden, búsqueda y «ver más» vuelven a cero (los filtros de servidor y país se quedan:
  // quien mira «sólo FFA» quiere seguir viendo FFA en Duelos)
  useEffect(() => { setOrden(null); setVer(VER); setCrece(CEL_PRIMERO); setTodas(false); setAbierta(null); setModo(0); setPap('tabla'); }, [sub]);
  // al cambiar de vista, el orden vuelve al de esa vista
  useEffect(() => { setOrden(null); setVer(VER); setCrece(CEL_PRIMERO); setAbierta(null); }, [modo]);
  // 📱 la próxima tanda, antes de llegar al final de la lista (800 px de margen: no se llega a ver el corte)
  useEffect(() => {
    if (!centinela || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting)) startTransition(() => setCrece((n) => n + CEL_PASO));
    }, { rootMargin: '800px 0px' });
    io.observe(centinela);
    return () => io.disconnect();
  }, [centinela]);
  // el historial de cada uno (`/api/perfiles`), la primera vez que se abre una fila: lo pide app.js y lo guarda
  useEffect(() => {
    if (!abierta || perf || typeof window.perfiles !== 'function') return undefined;
    let vivo = true;
    window.perfiles().then((d) => { if (vivo && d) setPerf(d); });
    return () => { vivo = false; };
  }, [abierta, perf]);

  // los servidores y países que hay en ESTE ranking: un filtro que no filtra nada no se dibuja
  const svs = useMemo(() => [...new Set(base.map((f) => f.sv).filter(Boolean))].sort(), [base]);
  const ccs = useMemo(() => [...new Set(base.map((f) => f.cc).filter(Boolean))].sort((a, b) => nombrePais(a).localeCompare(nombrePais(b), 'es')), [base]);
  const filtros = !cfg.sinChips;
  const qn = norm(q).trim();
  const fs0 = base.filter((f) => {
    if (filtros) {
      if (sv && f.sv !== sv) return false;
      if (cc && f.cc !== cc) return false;
      if (soloSigo && !x.sigo.has(f.k)) return false;
      if (soloNuevos && !(liga.T[f.k] || f).nu) return false;
    }
    if (qn && norm(cfg.nombre ? cfg.nombre(f) : limpio(f.n)).indexOf(qn) < 0) return false;
    return true;
  });
  const fs = orden ? ordenadas(fs0, orden.col, orden.desc) : fs0;
  const filtrando = !!(qn || (filtros && (sv || cc || soloSigo || soloNuevos)));
  // 3 · cuántos debutaron esta semana en ESTE ranking: con alguno, su chip
  const nuevos = filtros ? base.filter((f) => (liga.T[f.k] || f).nu).length : 0;
  const vis = filtrando ? fs : fs.slice(0, ver);
  // 📟 en la tablet (700–899) la tabla resumida era la del celular: `# · Rapero · OVR · PTS` con ~450 px vacíos en el medio
  // y sin el rango ni la semana, que la lista del celular sí muestra (22/11/2026, la 2.ª revisión). Ahí va `cfg.tablet`
  // o todas menos «Último evento»
  const resumen = movil && !enLista ? (cfg.tablet || (cfg.cols || []).filter((id) => id !== 'ult')) : cfg.movil;
  const cols = (movil && !todas ? resumen : cfg.cols) || [];
  const act = orden ? orden.col : cols[0];
  const desc = orden ? orden.desc : false;
  const ordenar = (id) => {
    const c = COL[id];
    startTransition(() => setOrden((o) => (o && o.col === id ? { col: id, desc: !o.desc } : { col: id, desc: !c.txt && id !== 'pos' && id !== 'i' })));
  };

  // el podio: los tres primeros con número (la Temporada, por su puesto oficial)
  const top = cfg.porSv ? (sv ? base.filter((f) => f.sv === sv).slice(0, 3) : []) : base.filter((f) => numero(cfg, f)).slice(0, 3);
  // 🏁 EL REMAKE A (Dlx, 18/11/2026, «A + piezas de B»): la Temporada y el Competitivo llevan la franja de cuatro números,
  // el podio en su caja con una pieza abajo (la pelea más cerrada / la escalera de letras) y la columna de al lado (tu
  // lugar y «Se movieron» / «A un paso de la letra»). Los demás rankings siguen como estaban hasta la tanda 2
  // ⚠️ tanda 2 (19/11/2026): también Duelos, Podios, Rachas, Actividad, Most Wanted, Países y Crews. Y tanda 3 (Dlx,
  // «Haz todos»): Servidores, con un servidor elegido —su podio son las cartas de ESE servidor; con «Todos» no hay
  // podio y queda como estaba—. Ascensos y Misiones son vistas propias
  const dosCols = !pronto && !cfg.propia && base.length > 0 && (['temporada', 'competitivo', 'duelos', 'podios', 'rachas', 'eventos', 'mw', 'paises', 'crews'].includes(sub)
    || (sub === 'servidores' && !!sv && top.length > 0));
  const eloA = sub === 'divisiones' && !pronto && !!liga.d.div && liga.d.div.m === 'elo';
  // cómo se dibuja y adónde lleva cada uno en la pelea: gente, país o crew
  const nombreDe = (g) => (cfg.grupo === 'pais' ? nombrePais(g.cc) : cfg.grupo === 'crew' ? limpio(g.crew) : limpio(g.n));
  const visDe = (g, cls) => (cfg.grupo === 'pais' ? <Bandera cc={g.cc} cls={cls + ' rka-pflag'} /> : cfg.grupo === 'crew' ? <LogoCrew c={g} cls={cls} />
    : <Cara liga={liga} k={g.k} nombre={g.n} cls={'cara ' + cls} />);
  const hrefDe = (g) => (cfg.grupo === 'pais' ? '#/pais/' + g.cc : cfg.grupo === 'crew' ? '#/crew/' + encodeURIComponent(g.clave || g.crew) : '#/r/' + encodeURIComponent(g.k));
  const valTxt = (v) => { if (!cfg.valor) return ''; const [, u, d] = cfg.valor; return (d ? coma(v, d) : num(v)) + ' ' + (Array.isArray(u) ? u[v === 1 ? 0 : 1] : u); };
  const franja = dosCols ? franjaDe({ sub, liga, cfg, base, clas, sem, numero, pide: req(liga, 'competitivo'), nombreDe, valTxt, sv }) : null;
  // en Servidores, la pelea es adentro del servidor elegido (el número es el de adentro de cada uno)
  const pel = dosCols ? peleaDe({ cfg, base: sub === 'servidores' ? base.filter((f) => f.sv === sv) : base, numero }) : null;
  // las flechas de arriba: el ranking de al lado en la tira, salteando los que todavía no existen (Misiones, Ligas) o
  // no tienen con qué (Most Wanted sin buscados); al final vuelve al principio
  const vivos = RANKINGS.filter((id) => !SUBS[id].pronto && !(SUBS[id].hay && !SUBS[id].hay(liga)));
  const ix = RANKINGS.indexOf(sub);
  const vecino = (d) => {
    for (let k = 1; k < RANKINGS.length; k += 1) {
      const id = RANKINGS[(ix + d * k + 2 * RANKINGS.length) % RANKINGS.length];
      if (vivos.includes(id)) return id;
    }
    return null;
  };
  const antes = vecino(-1);
  const despues = vecino(1);

  // ── tu lugar ──
  let lugar = null;
  let miFila = null;
  let iYo = -1;
  if (!pronto && yo) {
    const esMio = cfg.grupo === 'pais' ? (f) => yo.cc && f.cc === yo.cc
      : cfg.grupo === 'crew' ? (f) => x.miCrew && limpio(f.crew).toLowerCase() === x.miCrew
        : (f) => f.k === yo.k;
    const i = base.findIndex(esMio);
    // sin país, tu cara y «TU LUGAR», como sin crew (18/11/2026: salía «TU PAÍS · » sin bandera)
    const cara = cfg.grupo === 'pais' && yo.cc ? <Bandera cc={yo.cc} cls="rk-lflag" /> : cfg.grupo === 'crew' && miCrewF ? <LogoCrew c={miCrewF} cls="rk-llogo" />
      : <Cara liga={liga} k={yo.k} nombre={yo.n} cls="cara rk-lcara" />;
    const quien = cfg.grupo === 'pais' && yo.cc ? 'TU PAÍS · ' + nombrePais(yo.cc).toUpperCase() : cfg.grupo === 'crew' && miCrewF ? 'TU CREW · ' + limpio(miCrewF.crew).toUpperCase() : 'TU LUGAR · ' + limpio(yo.n).toUpperCase();
    if (i >= 0) {
      const f = base[i];
      miFila = clave(f);
      iYo = i;
      const n = numero(cfg, f);
      let txt;
      if (!n) {
        txt = f.fc ? 'Fuera de concurso: verifícate en Discord Rap Español y tienes número'
          : cfg.grupo === 'crew' ? 'Sin puesto: una crew necesita tres raperos en la temporada' : 'Sin puesto todavía';
      } else {
        // el de arriba con número (la Temporada tiene empates: con el mismo número, «empatado»). 🏟️ En «Servidores», el de
        // TU servidor (18/11/2026): la base los mezcla a todos y el número es el de adentro de cada uno, así que el #1 de
        // DDF leía «Empatado con el #7» por uno de FFA
        const arriba = base.slice(0, i).reverse().find((g) => (!cfg.porSv || g.sv === f.sv) && numero(cfg, g));
        if (!arriba) txt = 'Estás primero';
        else if (numero(cfg, arriba) === n) txt = 'Empatado en el #' + n;
        else if (cfg.valor) {
          const [val, u, dec] = cfg.valor;
          const d = val(arriba) - val(f);
          // la unidad, en singular si es uno: «a 1 duelo», no «a 1 duelos»
          const unidad = Array.isArray(u) ? u[d === 1 ? 0 : 1] : u;
          txt = d > 0 ? 'A ' + (dec ? coma(d, dec) : num(d)) + ' ' + unidad + ' del #' + numero(cfg, arriba) : 'Empatado con el #' + numero(cfg, arriba);
        } else txt = '1.º ×' + (f.oro || 0) + ' · 2.º ×' + (f.seg || 0) + ' · 3.º ×' + (f.ter || 0);
      }
      lugar = { cara, quien, n, txt, ir: true, verificar: !n && f.fc, mov: sub === 'temporada' ? f.mv || 0 : 0 };
    } else if (sub === 'temporada' && (yo.pos || yo.fc)) {
      // 🙋 fuera de las 200 filas que viajan (Dlx es #228): tu puesto oficial viene en tu fila
      lugar = { cara, quien, n: yo.fc ? 0 : yo.pos, txt: yo.fc ? 'Fuera de concurso: verifícate en Discord Rap Español y tienes número'
        : 'Estás más abajo de lo que muestra la tabla', verificar: !!yo.fc, mov: yo.mv || 0 };
    } else if (!cfg.grupo && sub !== 'duelos' && sub !== 'mw' && !(liga.d.tabla || []).some((r) => r.k === yo.k)
      && cfg.filas({ d: { tabla: [yo] } }).length) {
      // 🙋 y en los demás: estás en este ranking, pero más abajo de las 200 filas que viajan
      lugar = { cara, quien, n: 0, txt: 'Estás más abajo de los que muestra la tabla' };
    } else if (sub === 'competitivo' && !yo.rg) {
      // 🎯 los eventos del Competitivo son los de Tier 1 (`evc`, 13/11/2026): con `ev` contaba también los de Tier 3
      const falta = Math.max(0, (req(liga, 'competitivo') || 10) - (typeof yo.evc === 'number' ? yo.evc : yo.ev || 0));
      lugar = { cara, quien, n: 0, txt: falta ? 'Te ' + (falta === 1 ? 'falta 1 evento' : 'faltan ' + falta + ' eventos') + ' en servidores Tier 1 o 2 para tu letra' : 'Tu letra llega con la próxima corrida' };
    } else if (sub === 'duelos') {
      // ⚔️ (18/11/2026) /api/duelos trae los primeros 300, y quien jugó y quedó más abajo leía «Todavía no jugaste un
      // duelo»: con duelos en su fila (`du`), está más abajo. Y mientras la lista no llegó, nada: no se sabe todavía
      if (base.length) lugar = { cara, quien, n: 0, txt: duDe(yo)[1] ? 'Estás más abajo de los que muestra la tabla' : 'Todavía no competiste en un duelo uno contra uno' };
    } else if (cfg.grupo === 'crew' && !miCrewF) {
      // 👥 (18/11/2026) sin crew, lo que falta es una crew, no jugar: decía «juega un evento y apareces»
      lugar = { cara, quien, n: 0, txt: 'Todavía no estás en una crew: súmate a una o arma la tuya' };
    } else if (cfg.grupo === 'pais' && !yo.cc) {
      // 🏳️ (18/11/2026) sin país, igual: el país se elige al verificarse. Quien ya es miembro y no tiene (su país no
      // cuenta en la Liga: hoy son dos de la tabla) no tiene nada que verificar
      lugar = { cara, quien, n: 0, txt: yo.fc ? 'Todavía no elegiste tu país: verifícate y apareces' : 'Todavía no tienes país en la Liga', verificar: !!yo.fc };
    } else if (!cfg.grupo) {
      // 🏟️ «Servidores» saca a los fuera de concurso (18/11/2026): leían «juega un evento y apareces» habiendo jugado
      const no = { podios: 'Todavía no subiste a un podio', rachas: 'Todavía sin racha', mw: 'Todavía no cazaste a ningún buscado',
        servidores: yo.fc ? 'Fuera de concurso: verifícate en Discord Rap Español y tienes número' : 'Todavía no tienes carta de Servidor' }[sub];
      if (no) lugar = { cara, quien, n: 0, txt: no, verificar: sub === 'servidores' && !!yo.fc };
    }
  }

  // «tu lugar» se esconde mientras tu fila está a la vista. ⚠️ Se vuelve a mirar cuando cambia QUÉ filas se dibujan
  // (no en cada dibujo: el observador avisa al empezar, y con eso de dependencia era un bucle)
  const vistas = vis.map(clave).join('|') + '#' + cols.join(',');
  useEffect(() => {
    if (!miFila || !tabla.current || !window.IntersectionObserver) { setYoVisible(false); return undefined; }
    const tr = tabla.current.querySelector('[data-c="' + String(miFila).replace(/["\\]/g, '') + '"]');
    if (!tr) { setYoVisible(false); return undefined; }
    const io = new IntersectionObserver((es) => setYoVisible(es.some((e) => e.isIntersecting)), { threshold: 0.6 });
    io.observe(tr);
    return () => io.disconnect();
  }, [miFila, vistas]);
  useEffect(() => {
    if (!tiraEl || !window.IntersectionObserver) { setTiraVisible(false); return undefined; }
    const io = new IntersectionObserver((es) => setTiraVisible(es.some((e) => e.isIntersecting)), { threshold: 0.3 });
    io.observe(tiraEl);
    return () => io.disconnect();
  }, [tiraEl]);

  // el alto de la barra de abajo del celular: «tu lugar» va justo encima
  useEffect(() => {
    const medir = () => {
      const r = raiz && raiz.current;
      const b = r && r.querySelector('.tabbar');
      setTb(b && b.offsetParent !== null ? b.offsetHeight : 0);
    };
    medir();
    window.addEventListener('resize', medir);
    return () => window.removeEventListener('resize', medir);
  }, [raiz]);

  // «Encontrarme»: saca los filtros que te esconden, muestra hasta tu fila, baja hasta ella y la marca
  const encontrarme = () => {
    if (!miFila) return;
    if (!base.some((f) => clave(f) === miFila)) return;
    const visible = fs.findIndex((f) => clave(f) === miFila);
    if (visible < 0) { setQ(''); setSv(''); setCc(''); setSoloSigo(false); setSoloNuevos(false); }
    const idx = (visible < 0 ? (orden ? ordenadas(base, orden.col, orden.desc) : base) : fs).findIndex((f) => clave(f) === miFila);
    setVer((v) => Math.max(v, idx + 10));
    setCrece((n) => Math.max(n, idx + 10));
    setIrA(miFila + ':' + Date.now());
  };
  useEffect(() => {
    if (!irA || !tabla.current) return undefined;
    const k = irA.slice(0, irA.lastIndexOf(':'));
    const tr = tabla.current.querySelector('[data-c="' + k.replace(/["\\]/g, '') + '"]');
    if (!tr) return undefined;
    tr.scrollIntoView({ behavior: 'smooth', block: 'center' });
    tr.classList.remove('brilla');
    void tr.offsetWidth; // eslint-disable-line no-void
    tr.classList.add('brilla');
    const t = setTimeout(() => tr.classList.remove('brilla'), 2200);
    return () => clearTimeout(t);
  }, [irA]);

  // cambiar de ranking: como app.js, con `replaceState` (es un filtro de la vista, no otra vista: «atrás» no recorre
  // las pestañas). Si la tira ya estaba pegada arriba —estabas lejos, en la tabla—, se vuelve al podio del nuevo
  // 🔴 Y SE AVISA `lg:ruta` (18/11/2026, como `irSinHistoria()` de primera.js): sin aviso, la ruta de App.jsx se quedaba en
  // el ranking de entrada, y una flecha o el «Ranking» del menú que volvía a ése cambiaba la dirección y no la página
  // (la prop `sub` salía igual y el efecto de `ruta` no corría)
  const elegir = (id) => {
    setTocada(id);
    startTransition(() => setSub(id));
    try { history.replaceState(history.state, '', window.urlLG ? window.urlLG('#/ranking/' + id) : '#/ranking/' + id); } catch (e) { /* queda la dirección */ }
    // el aviso también va en la transición: App.jsx vuelve a armar la página con lo que escucha (`setYo`, `setHash`), y
    // adentro del toque eso era otra pasada entera antes de pintar
    startTransition(() => { try { window.dispatchEvent(new Event('lg:ruta')); } catch (e) { /* nada */ } });
    const n = nav.current;
    if (n && n.getBoundingClientRect().top <= 1 && window.scrollY > 0) window.scrollTo({ top: 0, behavior: 'auto' });
  };
  // la pestaña elegida, a la vista en la tira
  useEffect(() => {
    const t = tabs.current;
    const b = t && t.querySelector('a.on');
    if (b && t.scrollWidth > t.clientWidth) t.scrollTo({ left: Math.max(0, b.offsetLeft - (t.clientWidth - b.offsetWidth) / 2), behavior: 'smooth' });
  }, [sub]);

  // la fase de la temporada: lo que dice la página de hoy en su cabecera (`pintaFase()` de app.js)
  const fase = liga.d.fase || {};
  const ar = fase.arranca ? utc(fase.arranca + 'T12:00:00Z') : null;
  const te = fase.termina ? utc(fase.termina + 'T12:00:00Z') : null;
  let estado = '';
  // ⏳ `termina` es el último día ENTERO en hora del este (como `cuentaT1()` de lobby.jsx): se compara por día ET
  // (18/11/2026). Contra el mediodía UTC, el 31/12 desde las 7 AM ET la cabecera perdía «T1 en juego · termina el…»
  const hoyET = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(liga.ahora));
  if (ar && liga.ahora < ar && !isNaN(ar)) estado = 'Fase de prueba · la ' + liga.temp + ' arranca el ' + ar.getUTCDate() + ' de ' + MESES[ar.getUTCMonth()];
  else if (fase.termina && te && !isNaN(te) && hoyET <= fase.termina) estado = liga.temp + ' en juego · termina el ' + te.getUTCDate() + ' de ' + MESES[te.getUTCMonth()];
  const hace = liga.d.sello ? liga.cuando(liga.d.sello) : '';
  const que = cfg.que || ['rapero', 'raperos'];
  const fcs = base.filter((f) => f.fc).length;
  // 🏁 las pestañas del papel de la Temporada (el remake A, 18/11/2026)
  const pesPap = (
    <div className="rka-pes" role="tablist" aria-label="Qué ver de la Temporada">
      {[['tabla', 'La tabla', base.length], ['semana', 'Esta semana', 0], ['sv', 'Por servidor', 0]].map(([id, t, n]) => (
        <button key={id} type="button" role="tab" aria-selected={pap === id} className={pap === id ? 'on' : ''} onClick={() => setPap(id)}>
          {t}{n ? <small>{n}</small> : null}
        </button>
      ))}
    </div>
  );
  const vacioTxt = cfg.vacio ? cfg.vacio(liga)
    : !(liga.d.tabla || []).length ? <>La temporada recién arranca: el ranking se llena con el primer evento. Los próximos están en el <a className="te-link" href="#/eventos">calendario</a>.</>
      : 'Todavía no hay nadie en este ranking.';

  return (
    <>
      <nav data-tuto="rk-tablas" className="rk-subs" aria-label="Rankings" ref={nav}>
        <div className="rk-subs-in" ref={tabs}>
          {/* 🧹 SÓLO LAS QUE TIENEN DATOS (Dlx, 12/10/2026, el research «página sencilla»: «hacé todo menos los dos
              puntos que chocan»): las «PRONTO» sumaban opciones sin nada detrás, contra la regla de no dibujar nada
              vacío. Aparecen solas con su primer dato. La que se abrió por un link se ve igual, con su explicación */}
          {RANKINGS.filter((id) => id === sub || !(SUBS[id].pronto || (SUBS[id].hay && !SUBS[id].hay(liga)))).map((id) => {
            const s = subDe(liga, id);
            const pr = s.pronto || (s.hay && !s.hay(liga));
            return (
              <a key={id} href={'#/ranking/' + id} className={(id === tocada ? 'on' : '') + (pr ? ' pronto' : '')} aria-current={id === tocada ? 'page' : undefined}
                onClick={(e) => { e.preventDefault(); elegir(id); }}>
                {s.et}{pr ? <i>{s.cuando || 'PRONTO'}</i> : s.nuevo && +new Date(liga.ahora) < Date.parse(s.nuevo) ? <i>NUEVO</i> : null}
              </a>
            );
          })}
        </div>
      </nav>
      {cfg.entera ? <Suspense fallback={<section className="escena rk-cab" aria-busy="true"><p className="hero-p">Cargando el ranking global…</p></section>}><RankingGlobal liga={liga} dc={dc} movil={movil} /></Suspense> : <>
      <div className="escena rk-esc" style={{ '--mo-c': '#E41373', '--mo-o': 0.9 }}>
        {/* las flechas, como las del escenario del Inicio (Dlx, 02/10/2026: «arrows… in the black space like we have in
            INICIO»): al ranking de al lado, salteando los que todavía no existen. Sólo en la compu */}
        {antes && despues && antes !== sub ? <>
          <a className="mo-fl izq rk-flecha" href={'#/ranking/' + antes} aria-label={'Ranking anterior: ' + subDe(liga, antes).et} title={subDe(liga, antes).et}><Chevron /></a>
          <a className="mo-fl der rk-flecha" href={'#/ranking/' + despues} aria-label={'Ranking siguiente: ' + subDe(liga, despues).et} title={subDe(liga, despues).et}><Chevron /></a>
        </> : null}
        <section className={'rk-cab' + (dosCols || eloA ? ' rka' : '') + (dosCols && !eloA && top.length ? ' con-podio' : '')} id="rk-cab" ref={deslizaRk}>
          <div className="rk-tx" data-tuto="rk-cab">
            <span className="tag">RANKING · {liga.temp}</span>
            <h1 className="hero-ev largo">{cfg.et}</h1>
            <p className="hero-p">{pronto ? cfg.corto || 'Arranca pronto.' : liga.pre && cfg.bajPre ? cfg.bajPre(liga) : cfg.baj}</p>
            {!pronto && (estado || hace) ? <p className="rk-meta">{estado}{estado && hace ? <br /> : null}{hace ? 'Actualizado ' + hace : ''}</p> : null}
            {!pronto && base.length ? <div className="hero-acc"><Compartir cls="btn borde chico" url={enlace('#/ranking/' + sub)} texto={'El ranking de ' + cfg.et + ' de la Liga Global'} etiqueta="Compartir el ranking" /></div> : null}
          </div>
          {eloA ? <Divisiones liga={liga} parte="escena" sel={divSel} setSel={setDivSel} dc={dc} /> : dosCols ? (
            <>
              {/* 🏆 EL PODIO, AL LADO DEL TÍTULO OTRA VEZ (25/11/2026, Dlx: «el podio vuelve a ponerlo donde estaba hace tiempo,
                  al costado de donde dice Temporada, para que no esté vacío»). Desde el remake A vivía en una caja debajo de
                  la franja y el costado del título quedaba vacío; vuelve como antes, sin caja (`.con-podio` en rka.css) */}
              {top.length ? <div className="rka-pod-cab"><Podio liga={liga} cfg={cfg} top={top} sem={sub === 'temporada' ? sem : null} /></div> : null}
              <Franja items={franja} />
              {/* 🧱 LAS CAJAS EN UNA FILA A LO ANCHO (02/12/2026, Dlx: «debajo de la pelea más cerrada hay un espacio muy vacío»
                  y, del Competitivo, «otra vez un espacio gigante vacío»). Eran dos columnas —la de la izquierda con la pelea
                  sola (o nada, en el Competitivo) y la de la derecha con tres cajas apiladas—, así que la izquierda quedaba
                  vacía 400 px. Ahora cada caja es una columna de la misma fila, todas del mismo alto, y «Se movieron» de la
                  Temporada baja a lo ancho en tres columnas (`Movidos cols`). En el celular, una debajo de la otra, como antes */}
              <div className={'rka-fila' + (sub === 'temporada' ? ' rka-fila-t' : '')}>
                {sub === 'temporada' && pel ? (
                  <Pelea liga={liga} p={pel} va={'#' + numero(cfg, pel.a) + ' · ' + num(pel.a.pts) + ' pts'} vb={'#' + numero(cfg, pel.b) + ' · ' + num(pel.b.pts) + ' pts'}
                    pie={pel.d ? <>Separados por <b>{pel.d} de OVR</b>.</> : <>Los dos con <b>{pel.a.ovr} de OVR</b>; los separan <b>{num(pel.d2)} pts</b>.</>} />
                ) : null}
                <div className="rka-caja rka-tu">
                  <TuTira x={x} cfg={cfg} sub={sub} base={base} iYo={iYo} lugar={lugar} yo={yo} dc={dc} encontrarme={encontrarme} tira={tira} miraEst={miraEst} />
                </div>
                {sub === 'competitivo' ? <AUnPaso liga={liga} base={base} yoK={x.yoK} /> : null}
                {sub === 'podios' ? <MasPodios liga={liga} base={base} yoK={x.yoK} /> : null}
                {!['temporada', 'competitivo', 'podios'].includes(sub) && pel ? (
                  <Pelea liga={liga} p={pel} vis={visDe} href={hrefDe} nombre={nombreDe} va={'#' + numero(cfg, pel.a) + ' · ' + valTxt(cfg.valor[0](pel.a))} vb={'#' + numero(cfg, pel.b) + ' · ' + valTxt(cfg.valor[0](pel.b))}
                    pie={pel.d ? <>Separados por <b>{valTxt(pel.d)}</b>.</> : <><b>Empatados</b>: los ordena el desempate de este ranking.</>} />
                ) : null}
                {sub === 'competitivo' && pel ? (
                  <Pelea liga={liga} p={pel} va={'#' + numero(cfg, pel.a) + ' · ' + coma(pel.a.sc, pel.d < 0.1 ? 2 : 1)} vb={'#' + numero(cfg, pel.b) + ' · ' + coma(pel.b.sc, pel.d < 0.1 ? 2 : 1)}
                    pie={pel.d >= 0.005 ? <>Separados por <b>{coma(pel.d, pel.d < 0.1 ? 2 : 1)} de Score</b>: el próximo evento decide quién queda arriba.</> : <><b>Empatados</b> en el Score: el próximo evento los separa.</>} />
                ) : null}
              </div>
              {sub === 'temporada' ? <Movidos liga={liga} base={base} yoK={x.yoK} cols={movil ? 1 : 3} /> : null}
              {/* la escalera de letras, a lo ancho: adentro de la columna del podio dejaba la de al lado vacía */}
              {sub === 'competitivo' ? <EscaleraLetras liga={liga} base={base} yoK={x.yoK} movil={movil} /> : null}
            </>
          ) : (
            <>
              {top.length ? <Podio liga={liga} cfg={cfg} top={top} sem={sub === 'temporada' ? sem : null} /> : null}
              {!pronto && base.length ? <TuTira x={x} cfg={cfg} sub={sub} base={base} iYo={iYo} lugar={lugar} yo={yo} dc={dc} encontrarme={encontrarme} tira={tira} miraEst={miraEst} /> : null}
            </>
          )}
        </section>
      </div>
      {/* 🎯 los buscados de esta semana, arriba de quién cazó a quién (vivían en el Inicio hasta el 13/10/2026) */}
      {sub === 'mw' ? <SeBusca liga={liga} aca /> : null}
      {sub === 'competitivo' ? <Subieron liga={liga} /> : null}
      <section data-tuto="rk-tabla" className={'sec rk-sec' + (dosCols || eloA ? ' rka-papel' : '')} id="rk-tabla">
        {pronto ? (
          <div className="rk-pronto"><span className="tag-pronto">{cfg.cuando ? 'TEMPORADA 2' : 'PRÓXIMAMENTE'}</span><p>{pronto}</p>
            {cfg.ejemplos ? <ul className="rk-ej" aria-label="Por ejemplo">{cfg.ejemplos.map(([ic, t]) => <li key={t}><Ico n={ic} t={22} /><b>{t}</b><small>suma a tu Temporada</small></li>)}</ul> : null}
          </div>
        ) : cfg.propia ? <cfg.propia liga={liga} ver={abre} parte={eloA ? 'papel' : undefined} sel={divSel} setSel={setDivSel} /> : sub === 'temporada' && base.length && pap !== 'tabla' ? (
          <>
            {pesPap}
            {pap === 'semana' ? <EstaSemana liga={liga} base={base} sem={sem} yoK={x.yoK} /> : <PorServidor liga={liga} base={base} numero={numero} cfg={cfg} yoK={x.yoK} />}
          </>
        ) : (
          <>
            {sub === 'temporada' && base.length ? pesPap : null}
            {/* con el ranking vacío (el día que arranca la temporada) no hay qué buscar ni qué filtrar */}
            {base.length ? <div className="rk-fil">
              {/* ⚡ las dos vistas de Actividad, en su propia fila: adentro de la del buscador se pisaban */}
              {cfg0.modos ? (
                <div className="rk-seg rk-modos" role="group" aria-label="Qué medir">
                  {cfg0.modos.map(([et], i) => (
                    <button key={et} type="button" className={modo === i ? 'on' : ''} aria-pressed={modo === i} onClick={() => setModo(i)}>{et}</button>
                  ))}
                </div>
              ) : null}
              <div className="rk-fil-top">
              <label className="rk-buscar" data-tuto="rk-buscar"><Ico n="buscar" t={18} />
                <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={'Buscar ' + que[0]} aria-label={'Buscar ' + que[0]} enterKeyHint="search" />
              </label>
              {/* 📱 Resumen · Todos los datos (Dlx, 20/10/2026: «en el celular agregar una opción ahí arriba para ver todos
                  los datos»): vivía abajo de todo como «Todas las columnas» */}
              {movil && resumen && cfg.cols.length > resumen.length ? (
                <div className="rk-seg" role="group" aria-label="Qué ver">
                  <button type="button" className={!todas ? 'on' : ''} aria-pressed={!todas} onClick={() => setTodas(false)}>Resumen</button>
                  <button type="button" className={todas ? 'on' : ''} aria-pressed={todas} onClick={() => setTodas(true)}>Todos los datos</button>
                </div>
              ) : null}
              </div>
              {filtros && (svs.length > 1 || ccs.length > 1 || x.sigo.size || nuevos) ? (
                <div className="rk-chips" role="group" aria-label="Filtrar">
                  <button type="button" className={!sv && !cc && !soloSigo && !soloNuevos ? 'on' : ''} aria-pressed={!sv && !cc && !soloSigo && !soloNuevos}
                    onClick={() => { setSv(''); setCc(''); setSoloSigo(false); setSoloNuevos(false); }}>Todos</button>
                  {nuevos ? <button type="button" className={'rk-chip-nuevo' + (soloNuevos ? ' on' : '')} aria-pressed={soloNuevos}
                    onClick={() => setSoloNuevos(!soloNuevos)} title="Los que compitieron en su primer evento esta semana">Nuevos · {nuevos}</button> : null}
                  {x.sigo.size ? <button type="button" className={soloSigo ? 'on' : ''} aria-pressed={soloSigo} onClick={() => setSoloSigo(!soloSigo)}>A quién sigues</button> : null}
                  {svs.length > 1 ? svs.map((s) => (
                    <button type="button" key={s} className={sv === s ? 'on' : ''} aria-pressed={sv === s} onClick={() => setSv(sv === s ? '' : s)}>
                      <img alt="" src={liga.logo(s)} />{siglaDe(s)}
                    </button>
                  )) : null}
                  {ccs.length > 1 ? (
                    <label className={'rk-sel' + (cc ? ' on' : '')}>
                      <select value={cc} onChange={(e) => setCc(e.target.value)} aria-label="País">
                        <option value="">País</option>
                        {ccs.map((c) => <option key={c} value={c}>{nombrePais(c)}</option>)}
                      </select>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
                    </label>
                  ) : null}
                </div>
              ) : null}
            </div> : null}
            {/* ❔ qué es cada columna (Dlx, 12/10/2026, el research «página sencilla»): los títulos de `COL`, que
                en la compu se ven al pasar el mouse y en el celular no se veían nunca */}
            {base.length && fs.length && cols.some((id) => COL[id].tit) ? (
              <details className="rk-qe">
                <summary>¿Qué es cada columna?</summary>
                <dl>{cols.filter((id) => COL[id].tit).map((id) => <div key={id}><dt>{COL[id].t}</dt><dd>{COL[id].tit}</dd></div>)}</dl>
              </details>
            ) : null}
            {!base.length ? <p className="rk-vacio">{vacioTxt}</p>
              : !fs.length ? (
                <p className="rk-vacio">Nadie con ese filtro. <button type="button" className="rk-lnk" onClick={() => { setQ(''); setSv(''); setCc(''); setSoloSigo(false); setSoloNuevos(false); }}>Sacar los filtros</button></p>
              ) : (
                <div className={'rk-tw' + (todas && movil ? ' todas' : '') + (enLista && !todas ? ' lista' : '')} ref={tabla}>
                  {enLista && !todas ? (
                    <>
                    <ListaCel x={x} cfg={cfg} vis={vis.slice(0, crece)} abierta={abierta} setAbierta={setAbierta} miFila={miFila} corteK={corteK} directoK={directoK}
                      sinFiltro={!orden && !q && !sv && !cc && !soloSigo && !soloNuevos} perf={perf} sub={sub} svFijo={!!sv} />
                    {vis.length > crece ? <div ref={setCentinela} className="rk-mas-cel" style={{ height: 1 }} aria-hidden="true" /> : null}
                    </>
                  ) : (
                  <table className="rk-t">
                    <thead>
                      <tr>
                        {cols.map((id) => {
                          const c = COL[id];
                          const on = id === act;
                          return (
                            <th key={id} scope="col" className={(c.cls || '') + (on ? ' on ' + (desc ? 'desc' : 'asc') : '')} aria-sort={on ? (desc ? 'descending' : 'ascending') : undefined}>
                              <button type="button" title={c.tit || undefined} onClick={() => ordenar(id)}>{movil && c.tc ? c.tc : c.t}<i className="rk-fl" aria-hidden="true" /></button>
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody className="aparece">
                      {vis.map((f) => {
                        const k = clave(f);
                        const sinFiltro = !orden && !q && !sv && !cc && !soloSigo && !soloNuevos;
                        const esCorte = corteK === k && sinFiltro;
                        const esDirecto = directoK === k && sinFiltro;
                        const ab = abierta === k;
                        const cl = [k === miFila ? 'yo' : '', f.fc ? 'fc' : '', cfg.sinPuesto && cfg.sinPuesto(f) ? 'chica' : '', ab ? 'abierta' : ''].filter(Boolean).join(' ');
                        const puede = cfg.grupo || f.k;
                        return (
                          <Fragment key={k}>
                            {/* 4 · tocar la fila la abre ahí mismo; el nombre sigue siendo el link a su perfil (teclado, otra pestaña) */}
                            <tr data-c={k} className={cl || undefined} aria-expanded={puede ? ab : undefined}
                              onClick={puede ? (e) => { if (!e.target.closest('a, button')) setAbierta(ab ? null : k); } : undefined}>
                              {cols.map((id) => <td key={id} className={((COL[id].cls || '') + (id === act && id !== 'pos' && id !== 'i' ? ' on' : '')).trim() || undefined}>{COL[id].v(f, x)}</td>)}
                            </tr>
                            {ab ? (
                              <tr className="rk-det"><td colSpan={cols.length}><Detalle x={x} cfg={cfg} f={f} perf={perf} /></td></tr>
                            ) : null}
                            {esDirecto ? (
                              <tr className="rk-corte directo"><td colSpan={cols.length}><a href="#/ligas/superliga"><Ico n="copa" t={14} /> Hasta acá clasifican directo a la Superliga · del 5º al 16º, al duelo a muerte</a></td></tr>
                            ) : null}
                            {esCorte ? (
                              <tr className="rk-corte"><td colSpan={cols.length}><a href={'#/ligas/' + (sub === 'competitivo' ? 'superliga' : 'clausura')}><Ico n="copa" t={14} /> Hasta acá clasifican a la {sub === 'competitivo' ? 'Superliga' : 'Clausura'} de la {liga.temp || 'T1'}</a></td></tr>
                            ) : null}
                          </Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                  )}
                </div>
              )}
            {base.length ? (
              <div className="rk-pie">
                <span>{fs.length === base.length ? base.length + ' ' + (base.length === 1 ? que[0] : que[1]) : fs.length + ' de ' + base.length}
                  {fcs ? ' · ' + (base.length - fcs) + ' en concurso' : ''}</span>
                <span className="rk-pie-acc">
                  {!filtrando && fs.length > vis.length ? <button type="button" className="btn borde2 chico" onClick={() => setVer(fs.length)}>Ver {fs.length === base.length ? 'los ' + fs.length : 'todos'}</button> : null}
                </span>
              </div>
            ) : null}
            {fcs ? (
              <p className="rk-nota">En el <b>#</b>, <b>—</b> es <b>fuera de concurso</b>: todavía no es miembro de la Liga (tiene que estar en Discord Rap Español y verificarse). Sus puntos cuentan igual; el número es de los miembros.
                {/* 🏁 Most Wanted y Misiones ya no son columnas (18/11/2026): están en la fila abierta, y sólo si hay algo */}
                {sub === 'temporada' ? ' Al abrir cada fila ves también su Most Wanted, sus Misiones y su Writing.' : ''}</p>
            ) : null}
          </>
        )}
      </section>
      {/* 🏁 la tira a la vista la esconde SIEMPRE (18/11/2026): con la caja «Tu lugar» del remake A, quien está fuera de
          las 200 filas (`ir` en falso) veía las dos a la vez, con lo mismo */}
      {lugar ? (
        <aside className={'rk-lugar' + (tiraVisible || (lugar.ir && yoVisible) ? ' oculto' : '')} style={{ '--rk-tb': tb + 'px' }} aria-label="Tu lugar">
          {lugar.cara}
          <span className="rk-ln"><Num n={lugar.n} /></span>
          <span className="rk-lt"><small>{lugar.quien}{lugar.mov ? <> · <Mov mv={lugar.mov} largo /></> : null}</small><b>{lugar.txt}</b></span>
          {lugar.verificar ? <a className="btn verde chico" href="#/cuenta/verificar">Verificarme</a>
            : lugar.ir ? <button type="button" className="btn verde chico" onClick={encontrarme}>Encontrarme</button> : null}
        </aside>
      ) : null}
      </>}
    </>
  );
}
