// 🗺️ «PLAZAS CERCA DE TI» (Dlx, 04/12/2026: «agreguemos esta página a la website»). Las plazas, ligas y colectivos de
// freestyle presencial de cada país, sobre UN MAPA, con sus próximas fechas. `#/plazas`, SÓLO con la vista previa
// (`?prev=plazas`, queda `lg:prev-plazas`; `?noprev=plazas` la saca) y fuera del menú, hasta que Dlx la vea.
//
// Los datos: `/api/plazas` (bot/plazas.js). El RECORTE DEL PREMIUM VIENE HECHO del Worker: sin el Pase Premium llegan por
// país las plazas que te tocan esta semana y las demás como pin apagado (país, ciudad y el punto, nada más). Acá no se
// esconde nada: lo que no te toca no está en la respuesta.
// El mapa: las formas de los países ya proyectadas (`plazas_mapa.json`, de herramientas/plazas_mapa.py, sin teselas de
// nadie); cada punto se proyecta con la MISMA cuenta (`proy` de cada cuadro). España va en un recuadro sobre el Atlántico.
// Sin dato no hay pieza: sin fechas que vienen, «Lo que viene» no se dibuja; sin plazas bloqueadas, tampoco la llamada.
// ⏳ El sello «Socia» (`p.socia`) tiene su lugar y hoy no lo tiene nadie: no hay plazas socias todavía.
import { useEffect, useMemo, useRef, useState } from 'react';
import { DIAS, MESES, PAIS, num } from './liga.js';
import { Bandera, Ico } from './piezas.jsx';
import MAPA from './plazas_mapa.json';
import CSS_PAGINA from './css/plazas.css?inline';
import { usarCss } from './css.js';

usarCss('plazas', CSS_PAGINA);

const AM = MAPA.cuadros.am, ES = MAPA.cuadros.es;
const W = AM.proy.w, H = AM.proy.h;
// el recuadro de España, sobre el Atlántico (al este de Nueva Escocia): dónde y a qué escala va dentro del de América
const ES_X = 712, ES_Y = 16, ES_S = 0.9;
const TIPO = { plaza: 'Plaza', liga: 'Liga', colectivo: 'Colectivo', torneo: 'Torneo', productora: 'Productora' };
const PREMIUM = '#/pase/premium';

/** lat/lng → el punto del cuadro de América (España, a su recuadro) */
function punto(lat, lng) {
  const enEs = lng > -20;
  const P = (enEs ? ES : AM).proy;
  const x = (lng - P.lng0) * Math.PI / 180 * P.k;
  const y = (P.ytop - Math.log(Math.tan(Math.PI / 4 + (Math.max(-85, Math.min(85, lat)) * Math.PI) / 360))) * P.k;
  return enEs ? [ES_X + x * ES_S, ES_Y + y * ES_S] : [x, y];
}
/** La caja de un país en el cuadro de América */
function cajaPais(cc) {
  const a = AM.paises.find((p) => p.cc === cc && p.b);
  if (a && cc !== 'es') return a.b;
  const e = ES.paises.find((p) => p.cc === cc && p.b);
  return e ? [ES_X + e.b[0] * ES_S, ES_Y + e.b[1] * ES_S, ES_X + e.b[2] * ES_S, ES_Y + e.b[3] * ES_S] : null;
}
/** La transformación que acerca el mapa a una caja (con aire), sin pasar de ×7 */
function acercar(b) {
  if (!b) return { s: 1, tx: 0, ty: 0 };
  const bw = Math.max(70, b[2] - b[0]) * 1.3, bh = Math.max(70, b[3] - b[1]) * 1.3;
  const s = Math.min(7, Math.max(1, Math.min(W / bw, H / bh)));
  const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
  const tx = Math.min(0, Math.max(W - W * s, W / 2 - cx * s)), ty = Math.min(0, Math.max(H - H * s, H / 2 - cy * s));
  return { s, tx, ty };
}

/** Hoy en hora del este, `YYYY-MM-DD` (las fechas de los afiches son días, sin hora) */
function hoyET() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}
const fechaDe = (s) => { const [a, m, d] = String(s).split('-').map(Number); return new Date(Date.UTC(a, m - 1, d)); };
const DIA_N = { domingo: 0, lunes: 1, martes: 2, 'miércoles': 3, jueves: 4, viernes: 5, 'sábado': 6 };
function proximoDia(dia, hoy) {
  const w = DIA_N[dia];
  if (w === undefined) return '';
  const t = fechaDe(hoy);
  t.setUTCDate(t.getUTCDate() + ((w - t.getUTCDay() + 7) % 7));
  return t.toISOString().slice(0, 10);
}
const plural = (n, uno, varios) => num(n) + ' ' + (n === 1 ? uno : varios);
const seguidores = (n) => (n >= 10000 ? Math.round(n / 1000) + ' mil' : num(n)) + ' seguidores';
const nomPais = (cc) => PAIS[cc] || String(cc || '').toUpperCase();
const fijaTx = (f) => ['Todos los ' + (f.dia === 'sábado' || f.dia === 'domingo' ? f.dia + 's' : f.dia), f.hora, f.lugar].filter(Boolean).join(' · ');

// ── el mapa ──────────────────────────────────────────────────────────────────────────────────────────────────────────
function Mapa({ grupos, cc, ciudad, onElegir }) {
  const ref = useRef(null);
  const [px, setPx] = useState(0.5);             // píxeles de pantalla por unidad del cuadro: los puntos miden lo mismo siempre
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => { const w = el.getBoundingClientRect().width; if (w) setPx(w / W); });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const z = useMemo(() => acercar(cc ? cajaPais(cc) : null), [cc]);
  const u = 1 / (px * z.s);                       // una unidad de pantalla, en el cuadro ya acercado
  const conPlazas = useMemo(() => new Set(grupos.map((g) => g.cc)), [grupos]);
  // 🏷️ el nombre de cada ciudad del país elegido, sin encimarse: a la derecha del punto, si choca a la izquierda, y si
  // choca de los dos lados no va (el número y el toque siguen). En píxeles de pantalla, con el ancho estimado del texto
  const lados = useMemo(() => {
    const out = {};
    if (!cc) return out;
    const k = px * z.s;
    const cajas = [];
    const pins = grupos.filter((g) => g.cc === cc).map((g) => { const [x, y] = punto(g.lat, g.lng); return { g, x: x * k, y: y * k }; });
    for (const p of pins) cajas.push([p.x - 14, p.y - 14, p.x + 14, p.y + 14]);
    pins.sort((a, b) => b.g.vis + b.g.bloq - (a.g.vis + a.g.bloq));
    for (const p of pins) {
      const w = p.g.ciudad.length * 7.6 + 4;
      const der = [p.x + 16, p.y - 8, p.x + 16 + w, p.y + 8], izq = [p.x - 16 - w, p.y - 8, p.x - 16, p.y + 8];
      const sinMi = cajas.filter((c) => !(c[0] === p.x - 14 && c[1] === p.y - 14));
      const libre = (b) => !sinMi.some((c) => b[0] < c[2] && b[2] > c[0] && b[1] < c[3] && b[3] > c[1]);
      const lado = libre(der) ? 'der' : libre(izq) ? 'izq' : '';
      if (lado) { cajas.push(lado === 'der' ? der : izq); out[p.g.cc + '|' + p.g.ciudad] = lado; }
    }
    return out;
  }, [grupos, cc, px, z.s]);
  const pais = (p, i, dentro) => (
    <path key={i} d={p.d} className={'plc-p' + (p.cc && p.cc === cc ? ' on' : p.cc && conPlazas.has(p.cc) ? ' hay' : '') + (dentro ? ' es' : '')} vectorEffect="non-scaling-stroke" />
  );
  return (
    <div className="plc-mapa" ref={ref}>
      <svg viewBox={'0 0 ' + W + ' ' + Math.round(H)} role="img" aria-label={cc ? 'Mapa de ' + nomPais(cc) + ' con sus plazas' : 'Mapa de América y España con las plazas'}>
        <g className="plc-z" style={{ transform: 'translate(' + z.tx + 'px,' + z.ty + 'px) scale(' + z.s + ')' }}>
          {AM.paises.map((p, i) => pais(p, i))}
          <g transform={'translate(' + ES_X + ' ' + ES_Y + ') scale(' + ES_S + ')'}>
            <rect className="plc-recuadro" x="0" y="0" width={ES.proy.w} height={ES.proy.h} vectorEffect="non-scaling-stroke" />
            {ES.paises.map((p, i) => pais(p, 'e' + i, true))}
          </g>
          {grupos.map((g) => {
            const [x, y] = punto(g.lat, g.lng);
            const n = g.vis + g.bloq;
            const solo = g.vis === 0;
            const sel = g.cc === cc && g.ciudad === ciudad;
            const r = (n >= 10 ? 15 : 13) * u;
            const elegir = () => onElegir(g.cc, sel ? '' : g.ciudad);
            return (
              <g key={g.cc + g.ciudad} className={'plc-pin' + (solo ? ' apagado' : '') + (sel ? ' sel' : '') + (cc && g.cc !== cc ? ' otro' : '')} transform={'translate(' + x + ' ' + y + ')'}
                role="button" tabIndex={0} aria-label={g.ciudad + ', ' + nomPais(g.cc) + ': ' + plural(n, 'plaza', 'plazas') + (g.bloq ? ', ' + g.bloq + ' con candado' : '')}
                onClick={elegir} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); elegir(); } }}>
                <circle r={r + 4 * u} className="plc-pin-toque" />
                <circle r={r} className="plc-pin-c" />
                {solo ? <g transform={'scale(' + (0.62 * u) + ') translate(-12 -13)'} className="plc-pin-cand"><rect x="5" y="10.5" width="14" height="10" /><path d="M8 10.5V7a4 4 0 018 0v3.5" /></g>
                  : <text className="plc-pin-n" dy={4.2 * u} style={{ fontSize: 12 * u + 'px' }}>{n}</text>}
                {g.bloq && !solo ? <g transform={'translate(' + r * 0.78 + ' ' + -r * 0.78 + ')'}><circle r={6.5 * u} className="plc-pin-b" />
                  <g transform={'scale(' + (0.36 * u) + ') translate(-12 -14)'} className="plc-pin-cand"><rect x="5" y="10.5" width="14" height="10" /><path d="M8 10.5V7a4 4 0 018 0v3.5" /></g></g> : null}
                {lados[g.cc + '|' + g.ciudad] ? <text className="plc-pin-t" x={(lados[g.cc + '|' + g.ciudad] === 'der' ? 1 : -1) * (r + 6 * u)} dy={4 * u}
                  textAnchor={lados[g.cc + '|' + g.ciudad] === 'der' ? 'start' : 'end'} style={{ fontSize: 12.5 * u + 'px', strokeWidth: 3.5 * u + 'px' }}>{g.ciudad}</text> : null}
              </g>
            );
          })}
        </g>
      </svg>
      {cc ? <button type="button" className="plc-mapa-todo" onClick={() => onElegir('', '')}><Ico n="mundo" t={16} /> Ver todo el mapa</button> : null}
    </div>
  );
}

// ── lo que viene ─────────────────────────────────────────────────────────────────────────────────────────────────────
function Agenda({ items, hoy, nombre }) {
  const [todas, setTodas] = useState(false);
  if (!items.length) return null;
  const TOPE = 6;
  const ver = todas ? items : items.slice(0, TOPE);
  const manana = (() => { const t = fechaDe(hoy); t.setUTCDate(t.getUTCDate() + 1); return t.toISOString().slice(0, 10); })();
  return (
    <section className="plc-bloque" aria-labelledby="plc-viene">
      <div className="sec-t"><h2 id="plc-viene">Lo que viene</h2><span className="plc-cuenta">{plural(items.length, 'fecha', 'fechas')}</span></div>
      <ol className="plc-ag">
        {ver.map((e) => {
          const f = fechaDe(e.fecha);
          const cuando = e.fecha === hoy ? 'Hoy' : e.fecha === manana ? 'Mañana' : DIAS[f.getUTCDay()];
          return (
            <li key={e.ig + e.fecha + (e.fija ? 'f' : '')} className="plc-ag-i">
              <div className="plc-ag-d" aria-hidden="true"><b>{f.getUTCDate()}</b><span>{MESES[f.getUTCMonth()].slice(0, 3)}</span></div>
              <div className="plc-ag-tx">
                <p className="plc-ag-k">{cuando}{e.hora ? ' · ' + e.hora : ''}{e.fija ? ' · cada ' + e.fija : ''}</p>
                <h3>{nombre(e.ig)}</h3>
                <p className="plc-ag-l">{[e.ciudad, e.lugar].filter(Boolean).join(' · ')}</p>
              </div>
              {e.link ? <a className="plc-ag-a" href={e.link} target="_blank" rel="noopener noreferrer" aria-label={'El anuncio de ' + nombre(e.ig) + ' en Instagram'}>Ver anuncio</a> : null}
            </li>
          );
        })}
      </ol>
      {items.length > TOPE ? <button type="button" className="btn borde2 chico plc-mas" onClick={() => setTodas((x) => !x)}>
        {todas ? 'Ver menos' : 'Ver las ' + items.length + ' fechas'}</button> : null}
    </section>
  );
}

// ── las plazas ───────────────────────────────────────────────────────────────────────────────────────────────────────
function Plaza({ p, prox }) {
  return (
    <article className="plc-pl">
      <div className="plc-pl-k"><span className="plc-tipo">{TIPO[p.tipo] || 'Plaza'}</span>{p.socia ? <span className="plc-socia">Socia</span> : null}</div>
      <h3>{p.nombre}</h3>
      <p className="plc-pl-donde">{p.ciudad}, {nomPais(p.cc)}</p>
      {p.fija ? <p className="plc-pl-fija"><Ico n="reloj" t={16} /> {fijaTx(p.fija)}</p> : null}
      {prox ? <p className="plc-pl-prox">Próxima fecha: {DIAS[fechaDe(prox).getUTCDay()]} {fechaDe(prox).getUTCDate()} de {MESES[fechaDe(prox).getUTCMonth()]}</p> : null}
      <div className="plc-pl-pie">
        <span>{p.seguidores ? seguidores(p.seguidores) : ''}</span>
        <a href={'https://www.instagram.com/' + encodeURIComponent(p.ig) + '/'} target="_blank" rel="noopener noreferrer">@{p.ig}</a>
      </div>
    </article>
  );
}

function Bloqueadas({ lista, cupo, cc }) {
  if (!lista.length) return null;
  const ciudades = {};
  for (const b of lista) { const k = b.cc + '|' + b.ciudad; (ciudades[k] = ciudades[k] || { cc: b.cc, ciudad: b.ciudad, n: 0 }).n += 1; }
  const c = cc && cupo[cc];
  return (
    <div className="plc-bloq">
      <div className="plc-bloq-cab">
        <Ico n="candado" t={22} />
        <p><b>{cc ? plural(lista.length, 'plaza más', 'plazas más') + ' en ' + nomPais(cc) : plural(lista.length, 'plaza más', 'plazas más')}</b>
          {c ? ' Ves ' + c[0] + ' de ' + c[1] + '.' : ''} Sin el Pase Premium ves una parte de las plazas de cada país, y cambia cada semana.</p>
      </div>
      <ul className="plc-bloq-l">
        {Object.values(ciudades).map((x) => (
          <li key={x.cc + x.ciudad}><Ico n="candado" t={14} /> {x.ciudad}{cc ? '' : ', ' + nomPais(x.cc)}{x.n > 1 ? ' · ' + x.n : ''}</li>
        ))}
      </ul>
      <a className="btn verde plc-bloq-b" href={PREMIUM}>Desbloquéalas con el Pase Premium</a>
    </div>
  );
}

// ── la página ────────────────────────────────────────────────────────────────────────────────────────────────────────
export function Plazas({ liga, dc }) {
  const [R, setR] = useState(null);
  const [error, setError] = useState(false);
  const yoCc = (liga && liga.yo && liga.yo.cc) || '';
  const [sel, setSel] = useState({ cc: null, ciudad: '' });
  const quien = (dc && dc.id) || '';
  useEffect(() => {
    let vivo = true;
    setError(false);
    fetch('/api/plazas', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d) => { if (vivo) setR(d && Array.isArray(d.plazas) ? d : { plazas: [], bloqueadas: [], eventos: [], cupo: {} }); })
      .catch(() => { if (vivo) setError(true); });
    return () => { vivo = false; };
  }, [quien]);

  const hoy = hoyET();
  const todas = useMemo(() => (R ? R.plazas.concat(R.bloqueadas || []) : []), [R]);
  const paises = useMemo(() => {
    const n = {};
    for (const p of todas) n[p.cc] = (n[p.cc] || 0) + 1;
    return Object.keys(n).sort((a, b) => n[b] - n[a] || nomPais(a).localeCompare(nomPais(b), 'es')).map((cc) => [cc, n[cc]]);
  }, [todas]);
  // el país de quien mira, si tiene plazas; si no, todos
  const cc = sel.cc !== null ? sel.cc : paises.some(([c]) => c === yoCc) ? yoCc : '';
  const ciudad = sel.cc !== null ? sel.ciudad : '';
  const elegir = (c, ci) => setSel({ cc: c, ciudad: ci || '' });

  const enFiltro = (p) => (!cc || p.cc === cc) && (!ciudad || p.ciudad === ciudad);
  const grupos = useMemo(() => {
    const g = {};
    for (const p of todas) {
      const k = p.cc + '|' + p.ciudad;
      const x = g[k] || (g[k] = { cc: p.cc, ciudad: p.ciudad, lat: p.lat, lng: p.lng, vis: 0, bloq: 0 });
      if (p.bloqueada) x.bloq += 1; else x.vis += 1;
    }
    // los apagados abajo: un pin con candado no tapa a uno que se puede abrir
    return Object.values(g).sort((a, b) => (a.vis ? 1 : 0) - (b.vis ? 1 : 0) || b.lat - a.lat);
  }, [todas]);
  const ciudades = useMemo(() => grupos.filter((g) => g.cc === cc).sort((a, b) => b.vis + b.bloq - (a.vis + a.bloq) || a.ciudad.localeCompare(b.ciudad, 'es')), [grupos, cc]);

  const porIg = useMemo(() => { const m = {}; for (const p of (R ? R.plazas : [])) m[p.ig] = p; return m; }, [R]);
  const nombre = (ig) => (porIg[ig] ? porIg[ig].nombre : '@' + ig);
  const prox = useMemo(() => {
    const m = {};
    for (const e of (R ? R.eventos : [])) if (e.fecha >= hoy && (!m[e.ig] || e.fecha < m[e.ig])) m[e.ig] = e.fecha;
    return m;
  }, [R, hoy]);
  const agenda = useMemo(() => {
    if (!R) return [];
    const it = R.eventos.filter((e) => e.fecha >= hoy && porIg[e.ig] && enFiltro(porIg[e.ig])).map((e) => Object.assign({ ciudad: porIg[e.ig].ciudad }, e));
    // y la próxima de cada plaza fija, si no hay ya un anuncio de ese día
    for (const p of R.plazas) {
      if (!p.fija || !enFiltro(p)) continue;
      const f = proximoDia(p.fija.dia, hoy);
      if (f && !it.some((e) => e.ig === p.ig && e.fecha === f)) it.push({ ig: p.ig, fecha: f, hora: p.fija.hora, lugar: p.fija.lugar, ciudad: p.ciudad, fija: p.fija.dia, link: '' });
    }
    return it.sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : String(a.hora || '99').localeCompare(String(b.hora || '99'))));
  }, [R, hoy, cc, ciudad, porIg]); // eslint-disable-line react-hooks/exhaustive-deps
  const visibles = R ? R.plazas.filter(enFiltro).sort((a, b) => (prox[a.ig] || '9').localeCompare(prox[b.ig] || '9') || b.seguidores - a.seguidores) : [];
  const bloq = R ? (R.bloqueadas || []).filter(enFiltro) : [];
  // las fechas que vienen: las de los anuncios y la próxima de cada plaza fija (lo mismo que cuenta «Lo que viene» con «Todos»)
  const nEv = R ? R.eventos.filter((e) => e.fecha >= hoy).length
    + R.plazas.filter((p) => p.fija && !R.eventos.some((e) => e.ig === p.ig && e.fecha === proximoDia(p.fija.dia, hoy))).length : 0;
  const total = todas.length;

  return (
    <div className="plc">
      <div className="escena plc-esc">
        <section className="plc-cab">
          <div className="plc-cab-tx">
            <span className="tag">FREESTYLE EN LA CALLE</span>
            <h1 className="hero-ev plc-h1">Plazas cerca de ti</h1>
            <p className="hero-p">Las plazas, ligas y colectivos de freestyle presencial de tu país y tu ciudad, con sus próximas fechas.
              Salen de lo que cada una publica en Instagram: si una plaza no publicó nada en los últimos 4 meses, no aparece.</p>
            <p className="plc-prev">Vista previa: todavía no está en el menú. <a href="?noprev=plazas#/">Quitarla</a></p>
          </div>
          {R && total ? (
            <dl className="plc-cifras">
              <div><dt>Plazas activas</dt><dd>{total}</dd></div>
              <div><dt>Países</dt><dd>{paises.length}</dd></div>
              {nEv ? <div><dt>Fechas que vienen</dt><dd>{nEv}</dd></div> : null}
            </dl>
          ) : null}
        </section>
        {paises.length ? (
          <nav className="plc-paises" aria-label="Elige un país">
            <button type="button" className={'plc-chip' + (!cc ? ' on' : '')} aria-pressed={!cc} onClick={() => elegir('', '')}>
              <Ico n="mundo" t={16} /> Todos <span>{total}</span></button>
            {paises.map(([c, n]) => (
              <button type="button" key={c} className={'plc-chip' + (c === cc ? ' on' : '')} aria-pressed={c === cc} onClick={() => elegir(c, '')}>
                <Bandera cc={c} cls="plc-chip-f" /> {nomPais(c)} <span>{n}</span></button>
            ))}
          </nav>
        ) : null}
      </div>

      {error ? <p className="sec plc-nada" role="status">No pude cargar las plazas. Prueba de nuevo en un rato.</p>
        : !R ? <p className="sec plc-nada" role="status">Cargando las plazas…</p>
          : !total ? <p className="sec plc-nada">Todavía no hay plazas para mostrar. Cuando una plaza de tu país publique en Instagram, aparece acá.</p> : (
            <section className="sec plc-cuerpo">
              <div className="plc-grid">
                <div className="plc-izq">
                  <Mapa grupos={grupos} cc={cc} ciudad={ciudad} onElegir={elegir} />
                  <p className="plc-mapa-pie">{cc ? 'Toca una ciudad para ver sólo sus plazas.' : 'Toca un punto para ir a esa ciudad.'}
                    {(R.bloqueadas || []).length ? ' Los puntos con candado son plazas que se ven con el Pase Premium.' : ''}</p>
                </div>
                <div className="plc-der">
                  {cc && ciudades.length > 1 ? (
                    <div className="plc-ciudades" role="group" aria-label={'Ciudades de ' + nomPais(cc)}>
                      <button type="button" className={'plc-chip claro' + (!ciudad ? ' on' : '')} aria-pressed={!ciudad} onClick={() => elegir(cc, '')}>Todo {nomPais(cc)}</button>
                      {ciudades.map((g) => (
                        <button type="button" key={g.ciudad} className={'plc-chip claro' + (g.ciudad === ciudad ? ' on' : '') + (g.vis ? '' : ' apagado')}
                          aria-pressed={g.ciudad === ciudad} onClick={() => elegir(cc, g.ciudad === ciudad ? '' : g.ciudad)}>
                          {g.vis ? null : <Ico n="candado" t={14} />}{g.ciudad} <span>{g.vis + g.bloq}</span></button>
                      ))}
                    </div>
                  ) : null}
                  <Agenda items={agenda} hoy={hoy} nombre={nombre} />
                  <section className="plc-bloque" aria-labelledby="plc-lista">
                    <div className="sec-t"><h2 id="plc-lista">{ciudad ? 'Las plazas de ' + ciudad : cc ? 'Las plazas de ' + nomPais(cc) : 'Las plazas'}</h2>
                      <span className="plc-cuenta">{R.premium ? 'Todas, con tu Pase Premium' : plural(visibles.length, 'abierta', 'abiertas')}</span></div>
                    {visibles.length ? <div className="plc-lista">{visibles.map((p) => <Plaza key={p.ig} p={p} prox={prox[p.ig]} />)}</div> : null}
                    <Bloqueadas lista={bloq} cupo={R.cupo || {}} cc={cc} />
                  </section>
                </div>
              </div>
            </section>
          )}
    </div>
  );
}
