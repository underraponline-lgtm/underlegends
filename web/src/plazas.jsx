// 🗺️ «PLAZAS CERCA DE TI» (Dlx, 04/12/2026: «agreguemos esta página a la website»). Las plazas, ligas y colectivos de
// freestyle presencial de cada país, sobre UN MAPA, con sus próximas fechas. `#/plazas`, SÓLO con la vista previa
// (`?prev=plazas`, queda `lg:prev-plazas`; `?noprev=plazas` la saca) y fuera del menú, hasta que Dlx la vea.
//
// 🎟️ EL DISEÑO ES LA «B · EL CARTEL» DE LA MAQUETA, con las ENTRADAS de la A (Dlx, 05/12/2026: «me gusta más la B pero
// más originalidad pongámosle, y quizás que nos llevemos los tickets de eventos para la B, y ahí tú ve»). La página es
// el mundo impreso de la plaza: lo que viene son ENTRADAS (la próxima grande, con su sello de HOY y el código de la
// plaza; las demás en una tira que se desliza en el celular), el país se elige en barras al lado de un mapa de papel, y
// las plazas son el LINE-UP de un festival (el nombre más grande cuantos más seguidores). Las que el Pase destapa están
// TAPADAS con cinta en el mismo cartel, donde se extrañan, y no en una lista aparte.
//
// Los datos: `/api/plazas` (bot/plazas.js). El RECORTE DEL PREMIUM VIENE HECHO del Worker: sin el Pase Premium llegan por
// país las plazas que te tocan esta semana y las demás como pin apagado (país, ciudad y el punto, nada más). Acá no se
// esconde nada: lo que no te toca no está en la respuesta.
// El mapa: las formas de los países ya proyectadas (`plazas_mapa.json`, de herramientas/plazas_mapa.py, sin teselas de
// nadie); cada punto se proyecta con la MISMA cuenta (`proy` de cada cuadro). España va en un recuadro sobre el Atlántico.
// Sin dato no hay pieza: sin fechas que vienen, las entradas no se dibujan; sin plazas tapadas, tampoco la llamada.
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
const masDias = (s, n) => { const t = fechaDe(s); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const DIA_N = { domingo: 0, lunes: 1, martes: 2, 'miércoles': 3, jueves: 4, viernes: 5, 'sábado': 6 };
function proximoDia(dia, hoy) {
  const w = DIA_N[dia];
  if (w === undefined) return '';
  return masDias(hoy, (w - fechaDe(hoy).getUTCDay() + 7) % 7);
}
const plural = (n, uno, varios) => num(n) + ' ' + (n === 1 ? uno : varios);
const seguidores = (n) => (n >= 10000 ? Math.round(n / 1000) + ' mil' : num(n));
const nomPais = (cc) => PAIS[cc] || String(cc || '').toUpperCase();
const fijaTx = (f) => ['Todos los ' + (/[ao]$/.test(f.dia) ? f.dia + 's' : f.dia), f.hora].filter(Boolean).join(' · ');
const corto = (s) => s.slice(0, 3);
/** «vie 18 dic», y con el año cuando falta más de dos meses (un «dom 4 abr» sin año confunde) */
const fechaCorta = (s, hoy) => {
  const f = fechaDe(s);
  return corto(DIAS[f.getUTCDay()]) + ' ' + f.getUTCDate() + ' ' + corto(MESES[f.getUTCMonth()]) + (s > masDias(hoy, 60) ? ' ' + f.getUTCFullYear() : '');
};
const haceTx = (s, hoy) => {
  if (!s) return '';
  const d = Math.round((fechaDe(hoy) - fechaDe(s)) / 864e5);
  return d <= 0 ? 'hoy' : d === 1 ? 'ayer' : d < 30 ? 'hace ' + d + ' días' : 'hace ' + Math.round(d / 30) + (Math.round(d / 30) === 1 ? ' mes' : ' meses');
};
// 🧹 el LUGAR que sale de un afiche a veces es una frase entera («Te esperamos el jueves 10/12»): eso no es un lugar
const lugarBueno = (l) => {
  const s = String(l || '').trim();
  return s && s.length <= 48 && !/esperamos|inscrip|premio|cupos?\b|\d{1,2}\/\d{1,2}|https?:|@/i.test(s) ? s : '';
};
const igUrl = (ig) => 'https://www.instagram.com/' + encodeURIComponent(ig) + '/';

/** la distancia entre dos puntos, en km */
function km(a, b) {
  const R = 6371, r = Math.PI / 180, dLa = (b.la - a.la) * r, dLo = (b.lo - a.lo) * r;
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(a.la * r) * Math.cos(b.la * r) * Math.sin(dLo / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
const redondo = (d) => (d < 1000 ? Math.round(d / 50) * 50 : Math.round(d / 100) * 100);

/** 🎟️ el CÓDIGO DE LA PLAZA: unas barras que salen de su @ (siempre las mismas para la misma plaza). Adorno de entrada;
 * el link de verdad es el @ que va debajo */
function Codigo({ ig }) {
  const barras = [];
  let x = 0;
  const s = String(ig || 'plaza');
  for (let i = 0; i < 26; i += 1) {
    const c = s.charCodeAt(i % s.length) + i * 7;
    const w = 1 + (c % 3), aire = 1 + ((c >> 2) % 2);
    barras.push(<rect key={i} x={x} y="0" width={w} height="34" />);
    x += w + aire;
  }
  return <svg className="plc-cod-b" viewBox={'0 0 ' + x + ' 34'} preserveAspectRatio="none" aria-hidden="true">{barras}</svg>;
}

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
                role="button" tabIndex={0} aria-label={g.ciudad + ', ' + nomPais(g.cc) + ': ' + plural(n, 'plaza', 'plazas') + (g.bloq ? ', ' + g.bloq + ' tapadas' : '')}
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
      <div className="plc-mapa-ley" aria-hidden="true"><span><i className="ab" />Abiertas</span>{grupos.some((g) => g.bloq) ? <span><i className="ta" />Tapadas</span> : null}</div>
    </div>
  );
}

// ── lo que viene: las entradas ───────────────────────────────────────────────────────────────────────────────────────
function Entrada({ e, grande, hoy, cc, nombre }) {
  const f = fechaDe(e.fecha);
  const esHoy = e.fecha === hoy, manana = e.fecha === masDias(hoy, 1);
  const cuando = esHoy ? 'Hoy' : manana ? 'Mañana' : DIAS[f.getUTCDay()];
  // 🕐 la hora es la del AFICHE, o sea la del lugar: la página la dice así y no la pasa a tu zona (no sabemos la de la plaza)
  const k = [cuando, e.hora && !grande ? e.hora + ' hora local' : e.hora, e.cada ? 'cada ' + e.cada : ''].filter(Boolean).join(' · ');
  const donde = [e.p.ciudad + (cc && !e.vecino ? '' : ', ' + nomPais(e.p.cc)), lugarBueno(e.lugar)].filter(Boolean).join(' · ');
  const mas = e.mas.length ? 'Después: ' + e.mas.slice(0, 3).map((s) => fechaCorta(s, hoy)).join(' · ') + (e.mas.length > 3 ? ' y ' + (e.mas.length - 3) + ' más' : '') : '';
  const anio = e.fecha > masDias(hoy, 60) ? f.getUTCFullYear() : '';
  return (
    <li className={'plc-en' + (grande ? ' grande' : '') + (esHoy ? ' hoy' : manana ? ' manana' : '') + (e.vecino ? ' vec' : '')}>
      <div className="plc-en-talon" aria-hidden="true">
        <span className="plc-en-dsem">{corto(DIAS[f.getUTCDay()])}</span>
        <b>{f.getUTCDate()}</b>
        <span>{corto(MESES[f.getUTCMonth()])}{anio ? ' ' + anio : ''}</span>
        {esHoy && grande ? <span className="plc-sello">Hoy</span> : null}
      </div>
      <div className="plc-en-c">
        {e.vecino ? <p className="plc-en-vec"><Ico n="mundo" t={13} />Cerca · {nomPais(e.vecino.cc)}, a unos {num(e.vecino.d)} km</p> : null}
        <p className="plc-en-k"><span className="plc-sr">{DIAS[f.getUTCDay()]} {f.getUTCDate()} de {MESES[f.getUTCMonth()]}{anio ? ' de ' + anio : ''}. </span>{k}</p>
        {grande && e.hora ? <p className="plc-en-hora" aria-hidden="true">{e.hora}<small>hora local</small></p> : null}
        <h3>{nombre(e.ig)}</h3>
        {donde ? <p className="plc-en-l">{donde}</p> : null}
        {mas ? <p className="plc-en-mas">{mas}</p> : null}
        <div className="plc-en-pie">
          {e.link ? <a className="plc-en-a" href={e.link} target="_blank" rel="noopener noreferrer" aria-label={'El anuncio de ' + nombre(e.ig) + ' en Instagram'}>Ver anuncio</a> : null}
          {grande ? (
            <a className="plc-cod" href={igUrl(e.ig)} target="_blank" rel="noopener noreferrer" aria-label={'@' + e.ig + ' en Instagram'}>
              <Codigo ig={e.ig} /><span>@{e.ig}</span></a>
          ) : !e.link ? <a className="plc-en-a" href={igUrl(e.ig)} target="_blank" rel="noopener noreferrer">@{e.ig}</a> : null}
        </div>
      </div>
      {grande ? <span className="plc-en-tipo" aria-hidden="true">{TIPO[e.p.tipo] || 'Plaza'} · {nomPais(e.p.cc)}</span> : null}
    </li>
  );
}

function Entradas({ items, hoy, cc, nombre, sinFechas }) {
  const [todas, setTodas] = useState(false);
  if (!items.length) return null;
  const TOPE = 3;
  // 🧭 si tu país no anunció nada, no hay entrada grande: la grande es «lo tuyo», y una plaza a 1.700 km no lo es
  if (sinFechas) {
    return (
      <>
        <p className="plc-sinf">Ninguna plaza {cc ? 'de ' + nomPais(cc) + ' ' : ''}anunció fecha todavía; cuando una publique, aparece acá. Mientras, lo más cerca que tiene fecha:</p>
        <ol className="plc-ens-resto">{items.map((e) => <Entrada key={e.ig + e.fecha} e={e} hoy={hoy} cc={cc} nombre={nombre} />)}</ol>
      </>
    );
  }
  const [g, ...resto] = items;
  const tira = resto.slice(0, TOPE), sobran = resto.slice(TOPE);
  return (
    <>
      <div className={'plc-ens' + (tira.length ? '' : ' solo')}>
        <ol className="plc-ens-g"><Entrada e={g} grande hoy={hoy} cc={cc} nombre={nombre} /></ol>
        {tira.length ? (
          <ol className={'plc-tira' + (tira.length + (sobran.length && !todas ? 1 : 0) > 1 ? ' desliza' : '')} aria-label="Las fechas que siguen">
            {tira.map((e) => <Entrada key={e.ig + e.fecha} e={e} hoy={hoy} cc={cc} nombre={nombre} />)}
            {sobran.length && !todas ? (
              <li className="plc-en-mas-w"><button type="button" className="plc-en plc-en-masb" onClick={() => setTodas(true)}>
                <span className="plc-en-talon" aria-hidden="true"><b>+{sobran.length}</b></span>
                <span className="plc-en-c"><span className="plc-en-k">{sobran.length === 1 ? 'Una plaza más con fecha' : sobran.length + ' plazas más con fecha'}</span>
                  <span className="plc-en-a">Verlas todas</span></span></button></li>
            ) : null}
          </ol>
        ) : null}
      </div>
      {todas && sobran.length ? (
        <ol className="plc-ens-resto">{sobran.map((e) => <Entrada key={e.ig + e.fecha} e={e} hoy={hoy} cc={cc} nombre={nombre} />)}</ol>
      ) : null}
    </>
  );
}

// ── la ficha de una plaza: una credencial ────────────────────────────────────────────────────────────────────────────
function Ficha({ p, prox, ev, hoy }) {
  if (!p) return null;
  const cuando = prox ? (prox === hoy ? 'Hoy' : prox === masDias(hoy, 1) ? 'Mañana' : fechaCorta(prox, hoy)) : '';
  const hora = ev && ev.hora ? ev.hora : p.fija && p.fija.hora && prox === proximoDia(p.fija.dia, hoy) ? p.fija.hora : '';
  const lugar = lugarBueno(ev && ev.lugar) || (p.fija ? lugarBueno(p.fija.lugar) : '');
  return (
    <div className="plc-ficha">
      <div className="plc-ficha-k"><span className="plc-tipo">{TIPO[p.tipo] || 'Plaza'}</span>{p.socia ? <span className="plc-socia">Socia</span> : null}</div>
      <h3>{p.nombre}</h3>
      <p className="plc-ficha-donde"><Bandera cc={p.cc} cls="plc-flag" />{p.ciudad}, {nomPais(p.cc)}</p>
      <dl>
        {cuando ? <><dt>Próxima</dt><dd className={prox === hoy ? 'hoy' : ''}>{cuando}{hora ? ' · ' + hora : ''}</dd></> : null}
        {p.fija && !p.conFechas ? <><dt>Siempre</dt><dd>{fijaTx(p.fija)}</dd></> : null}
        {lugar ? <><dt>Dónde</dt><dd>{lugar}</dd></> : null}
        {p.seguidores ? <><dt>Seguidores</dt><dd>{seguidores(p.seguidores)}</dd></> : null}
        {p.ultimo ? <><dt>Publicó</dt><dd>{haceTx(p.ultimo, hoy)}</dd></> : null}
      </dl>
      <div className="plc-ficha-b">
        <a className="btn blanco chico" href={igUrl(p.ig)} target="_blank" rel="noopener noreferrer">@{p.ig}</a>
        {ev && ev.link ? <a className="btn borde chico" href={ev.link} target="_blank" rel="noopener noreferrer">Ver anuncio</a> : null}
      </div>
    </div>
  );
}

/** 🎤 un nombre del cartel: se toca como un botón pero es TEXTO EN LÍNEA (un <button> es una caja: partía el renglón
 * entero y la «/» de después se iba sola al renglón de abajo o quedaba lejos, al borde de la caja) */
function Nom({ cls, activo, hacer, children }) {
  return (
    <span className={cls} role="button" tabIndex={0} aria-pressed={activo === undefined ? undefined : activo} onClick={hacer}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); hacer(); } }}>{children}</span>
  );
}

/** las tapadas: cinta encima de los nombres que no se ven (sin el nombre, que no llega; el ancho cambia para que no
 * parezcan un patrón). Hasta 3 cintas y «+N» */
function Tapadas({ n, semilla }) {
  if (!n) return null;
  const cintas = [];
  for (let i = 0; i < Math.min(3, n); i += 1) cintas.push(<span key={i} className="plc-cinta" style={{ width: 64 + ((semilla.length * 3 + i * 5) % 6) * 13 + 'px' }} />);
  return (
    <span className="plc-tapadas" role="img" aria-label={plural(n, 'plaza tapada', 'plazas tapadas')}>
      <span className="plc-tapa1"><Ico n="candado" t={14} />{cintas[0]}</span>{cintas.slice(1)}{n > 3 ? <em>+{n - 3}</em> : null}
    </span>
  );
}

// ── la página ────────────────────────────────────────────────────────────────────────────────────────────────────────
export function Plazas({ liga, dc }) {
  const [R, setR] = useState(null);
  const [error, setError] = useState(false);
  const yoCc = (liga && liga.yo && liga.yo.cc) || '';
  const [sel, setSel] = useState({ cc: null, ciudad: '' });
  const [elegida, setElegida] = useState('');       // la plaza cuya ficha se ve
  const [todosP, setTodosP] = useState(false);      // en el celular, los países después de los 6 primeros
  const [todosC, setTodosC] = useState(false);      // en el celular, el cartel de «Todos» después de los 6 primeros países
  const [pc, setPc] = useState(() => typeof matchMedia !== 'undefined' && matchMedia('(min-width:900px)').matches);
  const quien = (dc && dc.id) || '';
  useEffect(() => {
    let vivo = true;
    setError(false);
    fetch('/api/plazas', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d) => { if (vivo) setR(d && Array.isArray(d.plazas) ? d : { plazas: [], bloqueadas: [], eventos: [], cupo: {} }); })
      .catch(() => { if (vivo) setError(true); });
    return () => { vivo = false; };
  }, [quien]);
  useEffect(() => {
    if (typeof matchMedia === 'undefined') return undefined;
    const m = matchMedia('(min-width:900px)');
    const f = () => setPc(m.matches);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);

  const hoy = hoyET();
  const todas = useMemo(() => (R ? R.plazas.concat(R.bloqueadas || []) : []), [R]);
  const paises = useMemo(() => {
    const n = {};
    for (const p of todas) n[p.cc] = (n[p.cc] || 0) + 1;
    const cupo = (R && R.cupo) || {};
    return Object.keys(n).sort((a, b) => n[b] - n[a] || nomPais(a).localeCompare(nomPais(b), 'es'))
      .map((cc) => ({ cc, n: n[cc], ve: R && R.premium ? n[cc] : (cupo[cc] || [n[cc]])[0] }));
  }, [todas, R]);
  // el país de quien mira, si tiene plazas; si no, todos
  const cc = sel.cc !== null ? sel.cc : paises.some((p) => p.cc === yoCc) ? yoCc : '';
  const ciudad = sel.cc !== null ? sel.ciudad : '';
  const elegir = (c, ci) => { setSel({ cc: c, ciudad: ci || '' }); if (c !== cc) setElegida(''); };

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

  const porIg = useMemo(() => {
    const m = {};
    const conFechas = new Set((R ? R.eventos : []).filter((e) => e.fecha >= hoy).map((e) => e.ig));
    // 📅 si la plaza ANUNCIA sus fechas, mandan las fechas y no su «todos los viernes» (Liga Inmortal: dice viernes y
    // sus afiches traen uno cada tres semanas; el viernes que sumaba la regla fija no lo anunció nadie)
    for (const p of (R ? R.plazas : [])) m[p.ig] = Object.assign({}, p, { conFechas: conFechas.has(p.ig) });
    return m;
  }, [R, hoy]);
  const nombre = (ig) => (porIg[ig] ? porIg[ig].nombre : '@' + ig);

  /** las fechas que vienen de un país (o de todos): UNA entrada por plaza, con sus fechas siguientes en «Después» */
  const agendaDe = (c) => {
    if (!R) return [];
    const it = R.eventos.filter((e) => e.fecha >= hoy && porIg[e.ig] && (!c || porIg[e.ig].cc === c)).map((e) => Object.assign({ p: porIg[e.ig] }, e));
    for (const p of Object.values(porIg)) {
      if (!p.fija || p.conFechas || (c && p.cc !== c)) continue;
      const f = proximoDia(p.fija.dia, hoy);
      if (f) it.push({ ig: p.ig, p, fecha: f, hora: p.fija.hora, lugar: p.fija.lugar, fija: p.fija.dia, link: '' });
    }
    it.sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : String(a.hora || '99').localeCompare(String(b.hora || '99'))));
    const visto = {}, out = [];
    for (const e of it) {
      if (visto[e.ig]) { visto[e.ig].mas.push(e.fecha); continue; }
      const x = Object.assign({ mas: [], cada: e.fija || '' }, e);
      visto[e.ig] = x;
      out.push(x);
    }
    out.nFechas = it.length;
    return out;
  };
  const centros = useMemo(() => {
    const c = {};
    for (const p of todas) { const x = c[p.cc] || (c[p.cc] = { la: 0, lo: 0, n: 0 }); x.la += p.lat; x.lo += p.lng; x.n += 1; }
    for (const k of Object.keys(c)) { c[k].la /= c[k].n; c[k].lo /= c[k].n; }
    return c;
  }, [todas]);
  /** los países con plazas más cerca de `c`, con la distancia redondeada */
  const cerca = (c, n) => paises.filter((p) => p.cc !== c && centros[c]).map((p) => ({ cc: p.cc, n: p.n, d: redondo(km(centros[c], centros[p.cc])) }))
    .sort((a, b) => a.d - b.d).slice(0, n);

  const agP = agendaDe(cc);
  // 🧭 «También cerca»: si tu país tiene menos de 3 plazas con fecha, la próxima de cada país vecino (hasta completar 3)
  const vecinas = [];
  if (cc && agP.length < 3) {
    for (const x of cerca(cc, 6)) { const a = agendaDe(x.cc); if (a[0]) vecinas.push(Object.assign({}, a[0], { vecino: x })); if (vecinas.length >= 3 - agP.length) break; }
  }
  const agenda = agP.concat(vecinas);

  // el cartel: las ciudades como renglones (las de más plazas primero), los nombres por la fecha más próxima
  const prox = useMemo(() => {
    const m = {};
    for (const e of (R ? R.eventos : [])) if (e.fecha >= hoy && (!m[e.ig] || e.fecha < m[e.ig])) m[e.ig] = e.fecha;
    for (const p of Object.values(porIg)) if (p.fija && !p.conFechas) { const f = proximoDia(p.fija.dia, hoy); if (f && (!m[p.ig] || f < m[p.ig])) m[p.ig] = f; }
    return m;
  }, [R, hoy, porIg]);
  const lineas = useMemo(() => {
    const g = {};
    const nP = {};
    for (const p of paises) nP[p.cc] = p.n;
    for (const p of todas) {
      if (cc && p.cc !== cc) continue;
      const k = p.cc + '|' + p.ciudad;
      const x = g[k] || (g[k] = { cc: p.cc, ciudad: p.ciudad, vis: [], bloq: 0 });
      if (p.bloqueada) x.bloq += 1; else x.vis.push(porIg[p.ig] || p);
    }
    for (const x of Object.values(g)) x.vis.sort((a, b) => (prox[a.ig] || '9').localeCompare(prox[b.ig] || '9') || b.seguidores - a.seguidores);
    return Object.values(g).sort((a, b) => nP[b.cc] - nP[a.cc] || a.cc.localeCompare(b.cc) || (b.vis.length + b.bloq) - (a.vis.length + a.bloq) || a.ciudad.localeCompare(b.ciudad, 'es'));
  }, [todas, cc, paises, porIg, prox]);
  const primera = (lineas.find((l) => l.vis.length) || { vis: [] }).vis[0];
  // la credencial abre en la plaza de la próxima fecha del país (si se ve); si no, en la primera del cartel
  const deFecha = agP[0] && porIg[agP[0].ig] && porIg[agP[0].ig].cc === cc ? agP[0].ig : '';
  const selIg = elegida && porIg[elegida] && (!cc || porIg[elegida].cc === cc) ? elegida : cc && pc ? deFecha || (primera ? primera.ig : '') : '';
  const evDe = (ig) => (R ? R.eventos.find((e) => e.ig === ig && e.fecha === prox[ig]) : null);

  // 🎯 tocar una ciudad en el mapa la marca en el cartel y la trae a la vista
  const cartelRef = useRef(null);
  useEffect(() => {
    if (!ciudad || !cartelRef.current) return;
    const el = cartelRef.current.querySelector('[data-ciudad="' + CSS.escape(ciudad) + '"]');
    if (el) el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
  }, [ciudad]);
  const irPais = (ev) => { ev.preventDefault(); const el = document.querySelector('#plc-pais') || (ev.currentTarget.getRootNode && ev.currentTarget.getRootNode().querySelector('#plc-pais')); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); };

  const total = todas.length;
  const nCiudades = new Set(todas.map((p) => p.cc + p.ciudad)).size;
  const nFechas = agendaDe('').nFechas || 0;
  const cupo = (R && R.cupo) || {};
  const ve = cc ? (R && R.premium ? (paises.find((p) => p.cc === cc) || {}).n : (cupo[cc] || [0])[0]) : (R ? R.plazas.length : 0);
  const de = cc ? (paises.find((p) => p.cc === cc) || { n: 0 }).n : total;
  const nTop = !pc && !todosP ? 6 : 99;
  let barras = paises.slice(0, nTop);
  for (const k of [yoCc, cc]) if (k && !barras.some((p) => p.cc === k)) { const q = paises.find((p) => p.cc === k); if (q) barras = [q].concat(barras.slice(0, nTop - 1)); }
  const mx = paises.length ? paises[0].n : 1;

  // el renglón de una ciudad del cartel
  const renglon = (l) => {
    const tieneSel = l.vis.some((p) => p.ig === selIg);
    return (
      <div key={l.cc + l.ciudad}>
        <p className={'plc-linea' + (l.ciudad === ciudad && l.cc === cc ? ' sel' : '')} data-ciudad={l.ciudad}>
          <span className="plc-ciu">{l.ciudad}</span>
          {l.vis.map((p, i) => {
            const f = prox[p.ig];
            const t = p.seguidores >= 20000 ? ' t1' : p.seguidores >= 5000 ? ' t2' : '';
            return (
              <span key={p.ig + i} className="plc-item">
                <Nom cls={'plc-nom' + t} activo={p.ig === selIg} hacer={() => setElegida(p.ig === selIg && !pc ? '' : p.ig)}>
                  {p.nombre}{f ? <small className={f === hoy ? 'hoy' : ''}>{f === hoy ? 'hoy' : f === masDias(hoy, 1) ? 'mañana' : fechaCorta(f, hoy).replace(/^\S+ /, '')}</small> : null}
                </Nom>
              </span>
            );
          })}
          {l.bloq ? <span className="plc-item"><Tapadas n={l.bloq} semilla={l.ciudad} /></span> : null}
        </p>
        {tieneSel && (!pc || !cc) ? <div className="plc-ficha-en"><Ficha p={porIg[selIg]} prox={prox[selIg]} ev={evDe(selIg)} hoy={hoy} /></div> : null}
      </div>
    );
  };
  // las ciudades que sólo tienen plazas tapadas van juntas en una cinta por país: no ocupan un renglón cada una
  const cintaSolas = (ls) => (ls.length ? (
    <p className="plc-linea plc-solas"><span className="plc-ciu osc"><Ico n="candado" t={12} />Tapadas</span>
      {ls.map((l) => <span key={l.ciudad} className="plc-cinta-ciu" data-ciudad={l.ciudad}>{l.ciudad} · {l.bloq}</span>)}</p>
  ) : null);
  let cartel;
  if (cc) {
    const abiertas = lineas.filter((l) => l.vis.length), solas = lineas.filter((l) => !l.vis.length);
    cartel = <>{abiertas.map((l) => renglon(l))}{cintaSolas(solas)}</>;
  } else {
    // sin país elegido: cada país con sus 2 primeras ciudades (1 en el celular) y la puerta a su cartel entero (si no, son metros de lista)
    const porPais = [];
    for (const l of lineas) { const u = porPais[porPais.length - 1]; if (u && u.cc === l.cc) u.ls.push(l); else porPais.push({ cc: l.cc, ls: [l] }); }
    const nGr = pc || todosC ? porPais.length : 6;
    cartel = porPais.slice(0, nGr).map(({ cc: c, ls }) => {
      const ab = ls.filter((l) => l.vis.length);
      const pp = paises.find((p) => p.cc === c) || { n: 0, ve: 0 };
      return (
        <div key={c} className="plc-grupo">
          <p className="plc-grupo-p"><Bandera cc={c} cls="plc-flag" />{nomPais(c)}</p>
          {ab.slice(0, pc ? 2 : 1).map((l) => renglon(l))}
          {ab.length > (pc ? 2 : 1) || ls.length > ab.length ? (
            <button type="button" className="plc-ver" onClick={() => elegir(c, '')}>Ver el cartel de {nomPais(c)}
              <span>{plural(pp.n, 'plaza', 'plazas')}{pp.n > pp.ve ? ', ' + (pp.n - pp.ve) + ' tapadas' : ''}</span></button>
          ) : null}
        </div>
      );
    });
  }
  if (!cc && !pc && !todosC) {
    const nP = new Set(lineas.map((l) => l.cc)).size;
    if (nP > 6) cartel = <>{cartel}<button type="button" className="btn borde chico plc-mas-c" onClick={() => setTodosC(true)}>Ver los {nP} países</button></>;
  }
  const nAbiertasCc = cc ? lineas.filter((l) => l.vis.length).length : 99;
  const destapar = R && !R.premium && de > ve ? (
    <div className="plc-destapa">
      <div><b>+{de - ve} tapadas{cc ? ' en ' + nomPais(cc) : ''}</b>
        <p>Esta semana ves {ve} de {de}. Sin el Pase ves una parte de cada país y cambia cada semana; con el Pase, todas y sus fechas.</p></div>
      <a className="btn verde" href={PREMIUM}>Destápalas con el Pase Premium</a>
    </div>
  ) : R && R.premium ? <p className="plc-ya">Con tu Pase Premium ves las {num(total)} plazas y todas sus fechas.</p> : null;

  return (
    <div className="plc">
      <div className="escena plc-esc">
        <header className="plc-cab">
          <div className="plc-cab-tx">
            <h1 className="plc-h1"><span>Plazas</span> <span>cerca de ti</span></h1>
            <p className="plc-sub">Las plazas, ligas y colectivos de freestyle de tu país, con sus próximas fechas.
              Salen de lo que publican en Instagram: si una no publicó en 4 meses, no aparece.</p>
            <p className="plc-prev">Vista previa: todavía no está en el menú. <a href="?noprev=plazas#/">Quitarla</a></p>
          </div>
          {R && total ? (
            <dl className="plc-cifras">
              <div><dt>Plazas</dt><dd>{total}</dd></div>
              <div><dt>Países</dt><dd>{paises.length}</dd></div>
              <div><dt>Ciudades</dt><dd>{nCiudades}</dd></div>
              {nFechas && pc ? <div><dt>Fechas que vienen</dt><dd>{nFechas}</dd></div> : null}
            </dl>
          ) : null}
        </header>
        {R && agenda.length ? (
          <section className="plc-viene" aria-labelledby="plc-v">
            <div className="plc-viene-cab"><h2 id="plc-v">Lo que viene{cc ? ' en ' + nomPais(cc) : ''}</h2>
              <a href="#plc-pais" onClick={irPais}>{cc ? 'Cambiar país' : 'Elegir país'}</a></div>
            <Entradas key={cc} items={agenda} hoy={hoy} cc={cc} nombre={nombre} sinFechas={!agP.length} />
          </section>
        ) : null}
      </div>

      {error ? <p className="sec plc-nada" role="status">No pude cargar las plazas. Prueba de nuevo en un rato.</p>
        : !R ? <p className="sec plc-nada" role="status">Cargando las plazas…</p>
          : !total ? <p className="sec plc-nada">Todavía no hay plazas para mostrar. Cuando una plaza de tu país publique en Instagram, aparece acá.</p> : (
            <>
              <section className="sec plc-pais" id="plc-pais" aria-labelledby="plc-p">
                <div className="sec-t"><h2 id="plc-p">{cc ? nomPais(cc) + ' en el mapa' : 'Elige tu país'}</h2>
                  <span className="plc-cuenta">{cc ? plural(de, 'plaza', 'plazas') + ' en ' + plural(lineas.length, 'ciudad', 'ciudades') : plural(paises.length, 'país', 'países')}</span></div>
                <div className="plc-pais-g">
                  <div>
                    <ol className="plc-bars">
                      <li><button type="button" aria-pressed={!cc} onClick={() => elegir('', '')}><Ico n="mundo" t={18} /><span>Todos</span><span /><em>{total}</em></button></li>
                      {barras.map((p) => (
                        <li key={p.cc}><button type="button" aria-pressed={p.cc === cc} onClick={() => elegir(p.cc, '')}>
                          <Bandera cc={p.cc} cls="plc-flag" /><span>{nomPais(p.cc)}</span>
                          <span className="plc-pista" style={{ width: (p.n / mx) * 100 + '%' }}><i style={{ width: (p.ve / p.n) * 100 + '%' }} /></span>
                          <em>{p.ve === p.n ? p.n : p.ve + ' de ' + p.n}</em></button></li>
                      ))}
                    </ol>
                    {!R.premium && R.bloqueadas && R.bloqueadas.length ? <p className="plc-bars-ley"><i className="ab" />Las que ves esta semana <i className="ta" />Tapadas, con el Pase</p> : null}
                    {paises.length > nTop ? <button type="button" className="btn borde2 chico plc-mas-p" onClick={() => setTodosP(true)}>Ver los {paises.length} países</button> : null}
                  </div>
                  <div className="plc-mapa-w">
                    <Mapa grupos={grupos} cc={cc} ciudad={ciudad} onElegir={elegir} />
                    <p className="plc-mapa-pie">{cc ? 'Toca una ciudad para encontrarla en el cartel.' : 'Toca un punto para ir a ese país.'}</p>
                  </div>
                </div>
              </section>

              <section className="sec negra plc-cartel" aria-labelledby="plc-c" ref={cartelRef}>
                <div className="sec-t"><h2 id="plc-c">El cartel{cc ? ' de ' + nomPais(cc) : ''}</h2>
                  <span className="plc-cuenta">{R.premium ? plural(de, 'plaza', 'plazas') : 'Ves ' + ve + ' de ' + de}</span></div>
                <div className={'plc-cartel-g' + (cc ? '' : ' todos')}>
                  <div className={'plc-lineas' + (cc ? '' : ' todos')}>
                    {cartel}
                    {cc && nAbiertasCc < 3 ? (
                      <div className="plc-cerca"><p className="plc-cerca-t">También cerca</p>
                        {cerca(cc, 3).map((x) => {
                          const L = R.plazas.filter((q) => q.cc === x.cc).slice(0, 4);
                          return (
                            <p key={x.cc} className="plc-linea">
                              <button type="button" className="plc-ciu boton" onClick={() => elegir(x.cc, '')}><Bandera cc={x.cc} cls="plc-flag" />{nomPais(x.cc)} · a unos {num(x.d)} km</button>
                              {L.map((q) => <span key={q.ig} className="plc-item"><Nom cls="plc-nom chico" hacer={() => elegir(x.cc, '')}>{q.nombre}</Nom></span>)}
                              {x.n > L.length ? <span className="plc-mas-n">+{x.n - L.length}</span> : null}
                            </p>
                          );
                        })}
                      </div>
                    ) : null}
                    {cc ? destapar : null}
                  </div>
                  {cc && pc ? <div className="plc-ficha-lado"><Ficha p={porIg[selIg]} prox={prox[selIg]} ev={evDe(selIg)} hoy={hoy} /></div> : null}
                </div>
                {cc ? null : destapar}
              </section>
            </>
          )}
    </div>
  );
}
