// Servidores, la página de todos: el muro (toca uno y se abre su puerta), «Entra a los grandes», la guerra de la
// semana, qué gana cada servidor (los tres tiers), todos juntos en números, los que también conocemos y por dónde traer
// la tuya.
//
// De dónde sale cada cosa (todo del lobby, nada nuevo): `svs` (los servidores y su tier), `mult` (la guerra y el ×),
// `tiers_reglas` (qué da y qué pide cada tier: aquí sólo se le ponen palabras), `actividad`, `comunidad`, `ret` y `tambien`.
// ⚠️ El tono es «nuestras comunidades». No se separa a la gente por país.
// ⚠️ Entrar a los Tier 1 de un toque es lo de hoy (`unirmeTier1()` de bot/paginas/cuenta.js: pide el permiso una vez y
// no lo guarda); lo que contesta queda en `window.UNIRSE` y avisa con `lg:unirse`.
import { useEffect, useMemo, useRef, useState } from 'react';
import { PAIS, limpio, mult, num, quienMira, siglaDe, utc } from '../../liga.js';
import { seguirSv, useSvsSigo } from '../../svs_sigo.js';
import { Boton, Cara, Escudo, Foto, Hoja, Tarjeta, useLiga } from '../piezas.jsx';
import { claro } from '../color.js';
import { conEscena, escena } from './eventos_util.jsx';
import { entrar } from './cuenta_util.jsx';

const W = typeof window !== 'undefined' ? window : {};
const pl = (n, a, b) => num(n) + ' ' + (n === 1 ? a : b);
const https = (u) => (/^https:\/\//i.test(String(u || '')) ? String(u) : '');
const titulo = (s) => { const t = limpio(s || ''); return t && t === t.toUpperCase() && t.length > 4 ? t.toLowerCase().replace(/(^|\s)(\S)/g, (m, a, b) => a + b.toUpperCase()) : t; };
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const RD = {
  instagram: 'M3 8a5 5 0 0 1 5-5h8a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5zM16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM17.2 6.7v.1',
  tiktok: 'M14 3v11.5a3.6 3.6 0 1 1-3.6-3.6M14 3c.4 3 2.4 5 5.5 5.2',
  youtube: 'M2 8a3 3 0 0 1 3-3h14a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3zM10 9l5 3-5 3z',
  x: 'M4 4l16 16M20 4L4 20',
};
const RN = { instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', x: 'X' };
const DE_TIER = ['', 'de los principales', 'en ascenso', 'haciéndose lugar', 'hoy no suma a la Liga'];
const nombreSv = (s) => limpio(s.nombre || '') || siglaDe(s.sv);
const tagDe = (s) => { const t = limpio(s.tag || ''); return t ? t.charAt(0) + t.slice(1).toLowerCase() : ''; };

// lo que suma cada tier, en palabras: las claves son las de `tiers_reglas.da` (bot/tiers.py). Una clave sin frase no se dibuja
const DA = {
  pagina: 'Tu página, con tu gente y tus redes',
  calendario: 'Tus eventos en el calendario y en la campana',
  duelos: 'Tus duelos suman al ranking de todos',
  ligas: 'Tus ligas, con su tabla al día',
  panel: 'Tu panel, con tus números',
  carta: 'La tarjeta de tu servidor para tu gente',
  competitivo: 'Tus eventos cuentan para el rango',
  mes_awards: 'Tus propios MES AWARDS',
  estilos: 'Eventos que dan estilos de rapeo',
  redes2: '2 imágenes por semana para tus redes',
  consejo: 'Tu voto en el consejo de servidores',
  unirse: 'Sales en «Entra a los cinco grandes»',
  perfil: 'El bot con tu nombre, tu foto y tu portada',
  redes5: '5 imágenes por semana para tus redes',
  pases_t1: 'Pases Premium para regalar a tus campeones',
  tarea_t1: 'Una Tarea del Pase que lleva gente a tus eventos',
  bienvenida: 'La bienvenida a quien llega a tu servidor',
  lo_nuevo: 'Lo nuevo antes que nadie',
  prendas: 'Prendas de tu servidor en la Tienda',
};
/** Lo que pide un escalón, en pedazos: «8 eventos en 8 semanas · 8 raperos por evento» */
const pide = (t) => String(t).replace(/ de promedio/g, '').replace(/\.$/, '').split(/, con |; después, |, | y /).map((x) => mayus(x.trim()).replace(/^(\d+) puntos$/, '$1 puntos de 100')).filter(Boolean).join(' · ');
const TN = { 3: 'Entras', 2: 'Creces', 1: 'Mandas' };

/** Los eventos de cada servidor en los últimos 7 días: `{sv: n}` */
function actividadDe(liga) {
  const out = {};
  (((liga.d.actividad || {}).dias) || []).slice(-7).forEach(([, o]) => Object.keys(o || {}).forEach((sv) => { out[sv] = (out[sv] || 0) + (Number(o[sv]) || 0); }));
  return out;
}
/** De dónde es la gente de cada servidor y qué días suele tener evento: `{sv: {ps: [cc…], dd: [0-6…]}}`. Los días, de las
 *  llaves de las últimas ocho semanas: cuenta el día con tres o más, y no más de dos por servidor */
function costumbres(liga) {
  const P = {}, D = {}, out = {};
  (liga.d.tabla || []).forEach((f) => { const cc = String(f.cc || '').toLowerCase(); if (!f.sv || !cc) return; P[f.sv] = P[f.sv] || {}; P[f.sv][cc] = (P[f.sv][cc] || 0) + 1; });
  const tope = Date.now() - 56 * 864e5;
  liga.llavesPorFecha().forEach((l) => {
    const t = Date.parse(String(l.fecha || '').slice(0, 10) + 'T17:00:00Z');
    if (!l.sv || !(t > tope)) return;
    const d = new Date(t).getUTCDay();
    D[l.sv] = D[l.sv] || {}; D[l.sv][d] = (D[l.sv][d] || 0) + 1;
  });
  new Set(Object.keys(P).concat(Object.keys(D))).forEach((sv) => {
    const orden = (o) => Object.keys(o || {}).sort((a, b) => o[b] - o[a] || String(a).localeCompare(b));
    out[sv] = { ps: orden(P[sv]), dd: orden(D[sv]).filter((d) => D[sv][d] > 2).slice(0, 2).map(Number) };
  });
  return out;
}
const losDias = (d) => 'los ' + DIAS[d].replace(/([aeiou])$/, '$1s');

/** Los servidores donde ya está quien mira (códigos y siglas), o `null` si no se sabe */
function misSvs(liga) {
  const dc = W.DC || null;
  if (!dc || !Array.isArray(dc.svs) || !dc.svs.length) return null;
  const m = new Set();
  dc.svs.forEach((x) => { const X = String(x || '').toUpperCase(); m.add(X); const s = liga.svs[X]; if (s && s.sigla) m.add(String(s.sigla).toUpperCase()); });
  return m;
}

/** El logo de un servidor. Su medida va en `--z`, para que el CSS la cambie en celular; si no carga, su sigla */
function Logo({ s, z }) {
  const liga = useLiga();
  const [mal, setMal] = useState('');
  const src = liga ? liga.logo(s.sv) : '';
  if (!src || mal === src) return <span className="so-lo so-ini gr" aria-hidden="true" style={{ '--z': z + 'px' }}>{siglaDe(s.sv)}</span>;
  return <img className="so-lo" alt="" src={src} loading="lazy" decoding="async" style={{ '--z': z + 'px' }} onError={() => setMal(src)} />;
}

/** «, ayer» o «, el viernes» para la última llave, si se sabe el día */
const cuan = (liga, l) => { const f = String(l.fecha || '').slice(0, 10); if (!f) return ''; const d = Math.round((Date.parse(new Date(liga.ahora - 5 * 36e5).toISOString().slice(0, 10)) - Date.parse(f)) / 864e5); return d === 0 ? ', hoy' : d === 1 ? ', ayer' : d > 1 && d < 7 ? ', el ' + DIAS[new Date(f + 'T17:00:00Z').getUTCDay()] : ''; };

/** Las banderas de su gente, de la que más hay a la que menos */
const Banderas = ({ ps }) => <span className="so-pf">{ps.slice(0, 9).map((p) => <img key={p} src={'/banderas/g/' + p + '.webp'} alt={PAIS[p] || p} title={PAIS[p] || p} loading="lazy" decoding="async" onError={(e) => { e.currentTarget.style.display = 'none'; }} />)}<b>{ps.length > 9 ? 'y más' : ''}</b></span>;

/** 1a. La puerta del servidor elegido */
function Puerta({ liga, s, act, prox, mio, ir, dc, cos }) {
  const sigo = useSvsSigo(dc);
  const [va, setVa] = useState(false);
  const siguiendo = !!(sigo && sigo.includes(s.sv));
  const gente = useMemo(() => liga.oficiales().filter((f) => f.sv === s.sv).slice(0, 5), [liga, s.sv]);
  const mejor = gente[0] || null;
  const conTarjeta = !!(mejor && (mejor.c || []).includes('servidor'));
  const ult = prox ? null : liga.llavesPorFecha().find((l) => l.sv === s.sv);
  const d7 = act[s.sv] || 0;
  let linea;
  if (prox) linea = <><b>{prox.sin_hora ? 'Anunciado' : mayus(liga.dia(liga.cuandoDe(prox)))}</b><span>{titulo(prox.nombre) || 'Evento sin nombre'}</span></>;
  else if (ult) linea = <><b>{d7 ? pl(d7, 'evento', 'eventos') + ' en 7 días' : 'Sin eventos en 7 días'}</b><span>El último{cuan(liga, ult)}: {liga.nombreLlave(ult) || 'Evento sin nombre'}</span></>;
  else if (d7) linea = <><b>{pl(d7, 'evento', 'eventos')} en 7 días</b><span>{cos && cos.dd.length ? 'Casi siempre ' + cos.dd.map(losDias).join(' y ') : 'Mira su calendario'}</span></>;
  else if (s.tier === 4) linea = <><b>Hoy no suma a la Liga</b><span>Lo que ganaste ahí se queda contigo</span></>;
  else linea = <><b>{s.ev ? pl(s.ev, 'evento', 'eventos') + ' en la temporada' : 'Todavía no debuta'}</b><span>{s.ev ? 'Ninguno en los últimos días' : 'Su primer evento sale aquí'}</span></>;
  const nums = [s.n ? [num(s.n), s.n === 1 ? 'rapero de la casa' : 'raperos de la casa'] : null, s.miembros ? [num(s.miembros), 'miembros'] : null,
    s.ev ? [num(s.ev), s.ev === 1 ? 'evento' : 'eventos'] : null].filter(Boolean);
  const nombre = nombreSv(s);
  const seguir = async () => {
    if (!dc) { entrar(); return; }
    if (va) return;
    setVa(true);
    await seguirSv(s.sv, !siguiendo).catch(() => {});
    setVa(false);
  };
  const tag = tagDe(s);
  return (
    <div className="so-pu" id="sopu" style={{ '--k': claro(s.color || '#29b298') }} aria-live="polite">
      <div className="so-wa">
        <div className="so-cv">
          {conTarjeta ? <Tarjeta k={mejor.k} carta="servidor" lazy={false} /> : <div className="so-cg" style={conEscena(s.sv)}><Logo s={s} z={170} /></div>}
        </div>
        {conTarjeta ? <p><b>{limpio(mejor.n)}</b>, de lo mejor de la casa</p> : null}
      </div>
      <div className="so-wb">
        <h2 className={'gr' + (nombre.length > 21 ? ' l' : '') + (nombre.length > 32 ? ' ll' : '')}>{nombre}</h2>
        <p className="so-wt">{tag ? <span className="so-t1"><i>TAG</i><b>{tag}</b></span> : null}<span><b>Tier {s.tier}</b>, {mio ? 'tu servidor' : DE_TIER[s.tier] || ''}</span></p>
        <p className="so-cu">{linea}</p>
        <div className="so-bb">
          {https(s.invita) ? <a className="bt" href={s.invita} target="_blank" rel="noopener">Entrar</a> : null}
          <button type="button" className={'bt n k2' + (siguiendo ? ' hecho' : '')} disabled={va} aria-pressed={siguiendo} aria-label={'Avísame de los eventos de ' + nombre} onClick={seguir}>{siguiendo ? 'Listo' : 'Avísame'}</button>
        </div>
      </div>
      <div className="so-wc">
        <div className="so-wn">{nums.length ? nums.map(([a, b]) => <span key={b}><b className="gr">{a}</b>{b}</span>) : <span className="u">Sus números salen con su primer evento</span>}</div>
        <div className="so-wg"><h3>Su gente</h3>
          {gente.length ? (
            <div className="so-cs">{gente.map((f) => (
              <button type="button" key={f.k} className="so-pe" aria-label={'El perfil de ' + limpio(f.n)} onClick={() => ir('r/' + encodeURIComponent(f.k))}><i><Cara k={f.k} n={f.n} t={48} /><em>{limpio(f.n)}</em></i></button>
            ))}</div>
          ) : <p>Los primeros nombres salen aquí</p>}
        </div>
        <div className="so-wp"><h3>De dónde son</h3>{cos && cos.ps.length ? <Banderas ps={cos.ps} /> : <p>Rapean en español, desde donde estén</p>}</div>
        <div className="so-ot">
          <button type="button" className="lk" onClick={() => ir('sv/' + encodeURIComponent(siglaDe(s.sv)))}>Ver su página</button>
          {(s.redes || []).filter((r) => RD[r[0]] && https(r[1])).slice(0, 4).map((r) => (
            <a key={r[0]} href={r[1]} target="_blank" rel="noopener" aria-label={nombre + ' en ' + RN[r[0]]}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={RD[r[0]]} /></svg>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
/** En celular: el servidor que elegiste, abajo, mientras su ficha queda fuera de la vista y el muro sigue en pantalla (`so-fx` en el artifact) */
function Elegido({ s, prox, act, liga }) {
  const el = useRef(null);
  const [ve, setVe] = useState(false);
  useEffect(() => {
    const raiz = el.current && el.current.getRootNode();
    const mira = () => {
      const p = raiz.getElementById('sopu'), m = raiz.getElementById('somu');
      if (!p || !m) return;
      const r = p.getBoundingClientRect();
      setVe((r.bottom < 170 || r.top > W.innerHeight - 120) && m.getBoundingClientRect().bottom > 90);
    };
    mira();
    W.addEventListener('scroll', mira, { passive: true });
    W.addEventListener('resize', mira);
    return () => { W.removeEventListener('scroll', mira); W.removeEventListener('resize', mira); };
  }, []);
  const nombre = nombreSv(s), d7 = act[s.sv] || 0;
  const u = prox ? (prox.sin_hora ? 'Con evento anunciado' : mayus(liga.dia(liga.cuandoDe(prox)))) : d7 ? pl(d7, 'evento', 'eventos') + ' en 7 días' : s.ev ? pl(s.ev, 'evento', 'eventos') + ' en la temporada' : 'Todavía no debuta';
  return (
    <div className="so-fx" ref={el} hidden={!ve} style={{ '--k': claro(s.color || '#29b298') }}>
      <Logo s={s} z={52} /><span><b>{nombre}</b>{u}</span>
      <button type="button" className="so-b" aria-label={'Ver servidor: ' + nombre} onClick={() => el.current.getRootNode().getElementById('sopu').scrollIntoView({ block: 'center', behavior: W.matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' })}>Ver servidor</button>
      {https(s.invita) ? <a className="so-b v" href={s.invita} target="_blank" rel="noopener" aria-label={'Entrar a ' + nombre}>Entrar</a> : null}
    </div>
  );
}
const enLetras = (n) => ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve'][n] || String(n);
const mayus = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');

/** 2. Entra a los grandes: los Tier 1, de un toque */
function Grandes({ liga, t1, mio }) {
  const [el, setEl] = useState(() => new Set(t1.map((s) => s.sv)));
  const [U, setU] = useState(() => (W.UNIRSE ? Object.assign({}, W.UNIRSE) : null));
  useEffect(() => {
    const f = () => setU(W.UNIRSE ? Object.assign({}, W.UNIRSE) : null);
    W.addEventListener('lg:unirse', f);
    f();
    return () => W.removeEventListener('lg:unirse', f);
  }, []);
  const res = U && U.res ? U.res : null;
  // ya adentro: lo que contestó recién, o lo que Discord ya decía
  const [entro, setEntro] = useState(() => new Set());
  useEffect(() => { if (res) setEntro((x) => { const y = new Set(x); Object.keys(res).forEach((sv) => { if (res[sv] === 'ok' || res[sv] === 'ya') y.add(sv); }); return y; }); }, [res]);
  if (!t1.length || typeof W.unirmeTier1 !== 'function') return null;
  const n = el.size;
  const cambia = (sv) => setEl((x) => { const y = new Set(x); if (y.has(sv)) y.delete(sv); else y.add(sv); return y; });
  const todos = t1.length;
  const cuantos = (k) => (k === todos ? 'los ' + k : String(k));
  const evs = t1.reduce((a, s) => a + (s.ev || 0), 0), total = Object.values(liga.svs).reduce((a, s) => a + (s.ev || 0), 0);
  const ya = t1.filter((s) => entro.has(s.sv) || mio(s)), dentro = ya.length === todos ? todos : 0;
  const BIEN = { ok: 'Entraste', ya: 'Ya estabas' };
  const MAL = { lleno: 'Tu cuenta llegó al máximo de servidores', no_deja: 'Ese servidor no te deja entrar', sin_permiso: 'El bot todavía no puede invitar ahí', permiso: 'No se dio el permiso',
    espera: 'Hay que esperar un rato', no: 'No está disponible', error: 'No se pudo' };
  const ERR = { cancelado: 'Cancelaste el permiso: no te sumamos a ninguno.', espera: 'Lo probaste varias veces seguidas. Espera unos minutos.', nada: 'No llegó cuáles elegiste. Elígelos de nuevo.',
    red: 'Sin conexión. Prueba de nuevo.', bot: 'El bot no está disponible ahora. Prueba en un rato.' };
  const cerrar = () => { if (U && !U.cargando) { W.UNIRSE = null; setU(null); } };
  return (
    <section className="so-un" aria-labelledby="soun1"><i className="so-r1" aria-hidden="true" /><div className="an">
      <div className="so-c1">
        <h2 className="gr" id="soun1">{dentro ? <><span>Ya estás</span><span>en {dentro === 1 ? 'uno' : 'los ' + enLetras(dentro)}</span></> : <><span>Entra a los</span><span><i>{todos === 1 ? 'más' : enLetras(todos)}</i> grandes</span></>}</h2>
        <div className="so-c2">
          <p>{dentro ? 'El bot te saluda en cada uno. Si quieres salir, sales cuando quieras.' : 'Un toque y estás en todos, sin buscar invitaciones. Aquí es donde más se rapea.'}</p>
          <button type="button" className={'bt' + (dentro ? ' n hecho' : '')} disabled={!n || !!dentro} onClick={() => W.unirmeTier1(Array.from(el))}>{dentro ? 'Listo' : n ? 'Entrar a ' + cuantos(n) : 'Elige uno'}</button>
        </div>
      </div>
      <div className="so-c5" role="group" aria-label="A cuáles entras" style={{ '--n': todos }}>
        {t1.map((s, i) => (
          <button type="button" key={s.sv} disabled={!!dentro} aria-pressed={!!dentro || el.has(s.sv)} style={{ '--k': claro(s.color || '#29b298'), '--i': i }} onClick={() => cambia(s.sv)}>
            <span className="so-cl"><Logo s={s} z={150} />{dentro ? <em className="so-ade gr">Adentro</em> : null}</span><b className="gr">{siglaDe(s.sv)}</b><span>{tagDe(s)}</span>
          </button>
        ))}
      </div>
      <ul className="so-c6">
        {evs && total ? <li><b className="gr">{num(evs)} de {num(total)}</b>eventos de la temporada fueron en {todos === 1 ? 'éste' : 'estos ' + enLetras(todos)}</li> : null}
        <li><b className="gr">{todos === 1 ? 'Un estilo' : mayus(enLetras(todos)) + ' estilos'}</b>Cada uno tiene su TAG, así encuentras dónde encajas</li>
        <li><b className="gr">Sales cuando quieras</b>Entras, miras y te quedas donde te guste</li>
      </ul>
      <Hoja abierta={!!U} alCerrar={cerrar} titulo={U && U.cargando ? 'Entrando' : 'Cómo quedó'}>
        {U && U.cargando ? <p role="status">Te estamos sumando a {U.svs && U.svs.length === 1 ? '1 servidor' : (U.svs ? U.svs.length : '') + ' servidores'}.</p>
          : U && U.error ? <p role="alert">{ERR[U.error] || 'No se pudo. Prueba de nuevo.'}</p>
            : res ? (
              <ul className="so-ur">
                {Object.keys(res).map((sv) => {
                  const s = liga.svs[sv] || { sv };
                  const ok = !!BIEN[res[sv]];
                  return (
                    <li key={sv} className={ok ? 'o' : ''}>
                      <Escudo sv={sv} t={52} />
                      <span><b>{nombreSv(s)}</b>{BIEN[res[sv]] || MAL[res[sv]] || MAL.error}</span>
                      {!ok && https(s.invita) ? <a className="lk" href={s.invita} target="_blank" rel="noopener">Entrar</a> : null}
                    </li>
                  );
                })}
              </ul>
            ) : null}
      </Hoja>
    </div><i className="so-r2" aria-hidden="true" /></section>
  );
}

/** Cómo va tu guerra: los puntos por rapero de cada lado */
function Van({ a, b, van, mia, fin }) {
  const A = Number(van[a]) || 0, B = Number(van[b]) || 0, p = A + B ? Math.round((100 * A) / (A + B)) : 50;
  const d = fin ? Math.max(0, Math.ceil((fin - Date.now()) / 864e5)) : 0, yo = mia === a ? A - B : B - A;
  return <div className="so-va2"><b>{num(A)}</b><i style={{ '--p': p + '%' }} /><b>{num(B)}</b><span>Puntos por rapero. {yo > 0 ? 'Vas arriba' : yo < 0 ? 'Vas abajo' : 'Van iguales'}{d > 1 ? ' y quedan ' + d + ' días' : d === 1 ? ' y cierra en horas' : ''}.</span></div>;
}

/** 3. La guerra de la semana */
function Guerra({ liga, mio, ir }) {
  const M = liga.d.mult || {};
  const [todas, setTodas] = useState(false);
  const de = (sv) => liga.svs[sv] || (liga.tambien || {})[sv];
  const pares = ((M.guerra || {}).pares || []).filter((p) => p && de(p[0]) && de(p[1]));
  if (!pares.length) return null;
  const gana = new Set((((M.ant || {}).guerra || {}).gana) || []);
  const tuya = (p) => mio(de(p[0])) || mio(de(p[1]));
  const orden = pares.slice().sort((a, b) => (tuya(b) ? 1 : 0) - (tuya(a) ? 1 : 0));
  const hayMia = orden.some(tuya);
  // cuánto lleva cada uno, en puntos por rapero: `guerra.van`, cuando el servidor lo mande
  const van = (M.guerra || {}).van || null;
  const fin = M.fin ? utc(M.fin) : null;
  const cierra = fin && !isNaN(fin) ? liga.dia(M.fin) : '';
  const lado = (sv, der) => {
    const s = de(sv);
    const x = (M.sv || {})[sv] || 1;
    return (
      <button type="button" className={'so-gl' + (der ? ' d' : '')} style={conEscena(sv)} onClick={() => ir('sv/' + encodeURIComponent(siglaDe(sv)))}
        aria-label={nombreSv(s) + ', por ' + String(x).replace('.', ',') + (gana.has(sv) ? ', viene de ganar' : '')}>
        <Logo s={s} z={58} /><span><b className="gr">{siglaDe(sv)}</b><i>{mult(x)}</i></span>{gana.has(sv) ? <em>Viene de ganar</em> : null}
      </button>
    );
  };
  return (
    <section className="so-gu" aria-labelledby="sogu1"><div className="an">
      <div className="so-gx">
        <div><h2 className="gr" id="sogu1">La guerra de la semana</h2><p>Cada lunes los servidores quedan de a dos. Gana el que más puntos hace por rapero, así que uno pequeño también puede.</p></div>
        <ol>
          <li><b className="gr">Compites</b>En cualquier evento de tu servidor.</li>
          <li><b className="gr">Sumas</b>Tus puntos empujan a los tuyos.</li>
          <li><b className="gr">Te vale más</b>Si ganan, la otra semana todo vale la mitad más: 100 puntos pasan a ser 150.</li>
        </ol>
      </div>
      <p className="so-gy">El <b>×</b> dice cuánto se multiplican tus puntos esta semana en ese servidor: con ×2, 100 puntos son 200. Se sortea cada lunes.{cierra ? ' Esta guerra cierra ' + (/^(hoy|mañana)/.test(cierra) ? cierra : 'el ' + cierra) + '.' : ''}</p>
      <ul className={'so-gg' + (todas ? '' : ' corto') + (hayMia ? ' con' : '')} id="sogg">
        {orden.map(([a, b], i) => <li key={a + b} className={!i && hayMia ? 'so-mia' + (van ? '' : ' sinva') : undefined}>{lado(a)}<span className="so-vs gr" aria-hidden="true">VS</span>{lado(b, true)}{!i && hayMia && van ? <Van a={a} b={b} van={van} mia={mio(de(a)) ? a : b} fin={fin} /> : null}</li>)}
      </ul>
      {orden.length > 4 ? <button type="button" className="so-b so-gv" aria-expanded={todas} aria-controls="sogg" onClick={() => setTodas((v) => !v)}>{todas ? 'Ver menos guerras' : 'Ver las ' + orden.length + ' guerras'}</button> : null}
    </div></section>
  );
}

/** 4. Qué gana cada servidor: los tres tiers, con lo que dice `tiers_reglas` */
function Tiers({ liga, svs, alSumar, fondo }) {
  const R = liga.d.tiers_reglas || null;
  const tiers = [3, 2, 1].filter((t) => svs.some((s) => s.tier === t) && R && Array.isArray((R.da || {})[String(t)]));
  if (!tiers.length) return null;
  // el dibujo de cada escalón: el panel, tres tarjetas de su gente, y la ropa con el Premium
  const r2 = liga.d.r2 ? liga.d.r2 + '/web/' : '';
  const dibujo = (t, del) => {
    if (t === 3) return <Foto className="so-i3" src={r2 && r2 + 'pan.webp'} alt="El panel de un servidor" />;
    if (t === 2) return del.map((s) => liga.oficiales().find((f) => f.sv === s.sv && (f.c || []).includes('servidor'))).filter(Boolean).slice(0, 3).map((f) => <img key={f.k} className="so-i2" src={liga.cartaUrl(f.k, 'servidor', true)} alt="" loading="lazy" decoding="async" />);
    return <><Foto className="so-i1" src={r2 && r2 + 'camiseta-real.webp'} alt="Camiseta negra de FREESTYLE FOR ALL" /><Foto className="so-i4" src={r2 && r2 + 'k-insignia-premium.webp'} /><Foto className="so-i4" src={r2 && r2 + 'k-insignia-premium.webp'} /></>;
  };
  const min3 = ((svs.find((s) => s.tier === 3 && s.cu && s.cu.min) || {}).cu || {}).min;
  return (
    <section className="so-ti" aria-labelledby="soti1">
      <Foto className="so-tf" src={fondo} />
      <div className="an">
        <div className="so-ca"><h2 className="gr" id="soti1">Qué gana cada servidor</h2><p>Hay {tiers.length === 3 ? 'tres' : tiers.length} escalones y cada uno suma a lo del anterior. Se sube organizando.</p></div>
        <ol className="so-es">
          {tiers.map((t) => {
            const del = svs.filter((s) => s.tier === t);
            const da = Object.keys(DA).filter((k) => R.da[String(t)].includes(k)).map((k) => DA[k]);
            const sube = (R.sube || {})[String(t)];
            return (
              <li key={t} className={'t' + t}>
                <p className="so-el" role="img" aria-label={del.map((s) => siglaDe(s.sv)).join(', ')}>{del.map((s) => <Logo key={s.sv} s={s} z={t === 3 ? 52 : 66} />)}</p>
                <div className="so-ep">
                  <div className="so-eh"><b className="gr">{TN[t]}</b><span>Tier {t}</span></div>
                  <div className="so-ei">{dibujo(t, del)}</div>
                  <ul>{da.map((x) => <li key={x}>{x}</li>)}</ul>
                  <div className="so-eq"><b>Para llegar</b><span>{sube ? pide(sube) : 'Nada más que organizar eventos. El tamaño no importa.'}</span></div>
                </div>
              </li>
            );
          })}
        </ol>
        <div className="so-tc"><p><b className="gr">¿Tienes un servidor o un grupo de rap?</b>Se entra por el Tier 3. El tamaño no importa.</p><button type="button" className="bt" onClick={alSumar}>Trae tu comunidad</button></div>
      </div>
    </section>
  );
}

/** 5. Todos juntos, en números */
function Numeros({ liga, svs, ir }) {
  const com = liga.d.comunidad || {};
  const dias = (((liga.d.actividad || {}).dias) || []).slice(-14).map(([d, o]) => [d, Object.values(o || {}).reduce((a, b) => a + (Number(b) || 0), 0)]);
  const evs = svs.reduce((a, s) => a + (s.ev || 0), 0);
  const filas = [[com.personas, 'personas en los ' + svs.length + ' servidores'], [liga.d.gente, 'raperos ya compitieron'], [evs, 'eventos en la temporada'], [(liga.d.ret || {}).sem, 'raperos nuevos en 7 días']].filter((x) => x[0] > 0);
  if (!filas.length) return null;
  const m = Math.max(1, ...dias.map((a) => a[1])), t = dias.reduce((a, b) => a + b[1], 0);
  const dow = (d) => DIAS[new Date(d + 'T12:00:00Z').getUTCDay()];
  const fuerte = dias.find((a) => a[1] === m);
  return (
    <section className="so-nu" aria-labelledby="sonu1"><div className="an">
      <div className="so-nl"><h2 className="gr" id="sonu1">Todos juntos</h2>
        <dl>{filas.map(([n, x]) => <div key={x}><dt>{x}</dt><dd className="gr">{num(n)}</dd></div>)}</dl>
      </div>
      {t > 0 && dias.length > 6 ? (
        <figure className="so-ba">
          <figcaption>{num(t)} eventos en las últimas dos semanas</figcaption>
          <div role="img" aria-label={dias.map(([d, n]) => dow(d) + ' ' + Number(d.slice(8)) + ': ' + n).join(', ')}>
            {dias.map(([d, n], i) => <span key={d} className={i === dias.length - 1 ? 'h' : ''} style={{ '--h': n / m }}><b>{n || ''}</b><i /><em>{dow(d)[0].toUpperCase()}</em></span>)}
          </div>
          <p>{fuerte ? 'El día más fuerte fue un ' + dow(fuerte[0]) + ', con ' + pl(m, 'evento', 'eventos') + '. ' : ''}<button type="button" className="lk" onClick={() => ir('ranking/servidores')}>Ver la tabla de servidores</button></p>
        </figure>
      ) : null}
    </div></section>
  );
}

// por dónde empezamos: las mismas seis de Colabora, con su foto
const PUERTAS = [['com', 'Trae tu comunidad', 'Grupo, plaza, crew o canal', 'co-gente'], ['eve', 'Hagamos un evento', 'Tuyo, con nosotros', 'escena'], ['vid', 'Graba, edita o diseña', 'Que se vea lo que pasa', 'ia-estudio'],
  ['bea', 'Pon tus beats', 'Que se rapee encima de lo tuyo', 'co-bea'], ['mar', 'Apoya con premios', 'Para marcas, tiendas y amigos', 'co-premio'], ['otr', 'Otra idea', 'Cuéntanos y lo vemos', 'co-otr']];

/** La página de todos los servidores. `ESC`: las escenas de la maqueta que todavía no están publicadas (`''`: sin fondo) */
export default function Muro({ liga, ir, ESC }) {
  const svs = useMemo(() => Object.values(liga.svs).filter((s) => s && s.tier).sort((a, b) => a.tier - b.tier || (b.pts || 0) - (a.pts || 0)), [liga]);
  const act = useMemo(() => actividadDe(liga), [liga]);
  // los que sólo conocemos (Tier 4) van al final de la pared; no cuentan en los números de la Liga
  const todos = useMemo(() => svs.concat(Object.values(liga.tambien || {}).map((s) => Object.assign({ tier: 4 }, s))), [liga, svs]);
  const cos = useMemo(() => costumbres(liga), [liga]);
  const paises = useMemo(() => Array.from(new Set(Object.values(cos).flatMap((x) => x.ps))).filter((p) => PAIS[p]).sort((a, b) => PAIS[a].localeCompare(PAIS[b], 'es')), [cos]);
  const dcY = quienMira().dc;
  // «Tú»: el servidor de quien mira, uno solo; sin tarjeta todavía, no se marca ninguno
  const mia = dcY && dcY.clave && liga.T[dcY.clave] ? liga.T[dcY.clave].sv : '';
  const mio = (s) => !!mia && !!s && s.sv === mia;
  const mios = useMemo(() => misSvs(liga), [liga]);
  const estoy = (s) => !!mios && !!s && (mios.has(String(s.sv).toUpperCase()) || mios.has(String(s.sigla || '').toUpperCase()));
  const luego = useMemo(() => liga.luego(), [liga]);
  const proxDe = (sv) => luego.find((e) => e.sv === sv) || null;
  const [fil, setFil] = useState('t');
  const [di, setDi] = useState('');
  const [pais, setPais] = useState('');
  const [ftco, setFtco] = useState(false);
  const [cual, setCual] = useState('');
  const dc = quienMira().dc || null;
  const cde = (s) => cos[s.sv] || { ps: [], dd: [] };
  const pasa = (s) => (fil === 't' || act[s.sv] > 0 || !!proxDe(s.sv)) && (di === '' || cde(s).dd.includes(Number(di))) && (!pais || cde(s).ps.includes(pais)) && (!ftco || !!(s.cu && s.cu.c));
  const visibles = todos.filter(pasa);
  const libre = fil === 't' && di === '' && !pais && !ftco;
  const X = todos.find((s) => s.sv === cual && pasa(s)) || visibles.find((s) => mio(s)) || visibles.find((s) => proxDe(s.sv)) || visibles[0] || todos.find((s) => s.sv === cual) || svs[0];
  if (!X) return null;
  const elegir = (sv) => {
    setCual(sv);
    if (W.innerWidth <= 740) return;   // en celular no se mueve nada: sale la barra de abajo
    const h = document.getElementById('inicio-nuevo');
    const el = h && h.shadowRoot ? h.shadowRoot.getElementById('sopu') : null;
    if (el) { const r = el.getBoundingClientRect(); if (r.top < 80 || r.bottom > W.innerHeight) el.scrollIntoView({ behavior: 'auto', block: 'center' }); }
  };
  // «Hoy» en amarillo sólo si es hoy de verdad
  const esHoy = (sv) => { const e = proxDe(sv); return !!e && !e.sin_hora && /^hoy/i.test(liga.dia(liga.cuandoDe(e))); };
  const hayHoy = todos.some((s) => esHoy(s.sv));
  const fondo = escena(X.sv);
  return (
    <div id="v-sv">
      <section className="so-h" id="arriba" aria-labelledby="soh1">
        <div className="so-fo" aria-hidden="true">{fondo ? <i key={X.sv} style={{ backgroundImage: "url('" + fondo + "')" }} /> : null}</div>
        <div className="an so-hg">
          <Puerta liga={liga} s={X} act={act} prox={proxDe(X.sv)} mio={mio(X)} ir={ir} dc={dc} cos={cos[X.sv]} />
          <div className="so-mw">
            <div className="so-mt"><h1 className="gr" id="soh1">{todos.length} servidores</h1><p>Aquí se rapea. Cada uno tiene su gente, sus eventos y su TAG, la palabra que lo define. El Tier es su nivel: el 1 es el más alto y se sube organizando.</p></div>
            <div className="so-fi" role="group" aria-label="Encender sólo algunos">
              <button type="button" aria-pressed={fil === 't' && !ftco} onClick={() => { setFil('t'); setDi(''); setPais(''); setFtco(false); }}>Todos</button>
              <button type="button" aria-pressed={fil === 'a'} onClick={() => setFil('a')}>Con evento</button>
              <label><span className="ocu">Qué día puedes rapear</span><select value={di} onChange={(e) => setDi(e.target.value)}><option value="">Qué día</option>{[1, 2, 3, 4, 5, 6, 0].map((i) => <option key={i} value={i}>{mayus(DIAS[i])}</option>)}</select></label>
              <label><span className="ocu">De qué país es su gente</span><select value={pais} onChange={(e) => setPais(e.target.value)}><option value="">País</option>{paises.map((p) => <option key={p} value={p}>{PAIS[p]}</option>)}</select></label>
              <button type="button" aria-pressed={ftco} onClick={() => setFtco((v) => !v)}>Cuenta para el Competitivo</button>
            </div>
            <p className="so-mc" role="status">{libre ? 'Toca uno para conocerlo.' + (hayHoy ? ' En amarillo, los que tienen evento hoy.' : '')
              : !visibles.length ? 'Ninguno cumple eso. Prueba otro día o país, o quita el Competitivo.'
                : di !== '' ? mayus(losDias(Number(di))) + ' suele haber evento en ' + (visibles.length === 1 ? 'éste' : 'estos ' + visibles.length) + '. Toca uno.'
                  : (visibles.length === 1 ? 'Queda 1 encendido' : 'Quedan ' + visibles.length + ' encendidos') + '. Toca uno.'}</p>
            <div className="so-mu" id="somu" role="group" aria-label="Los servidores: toca uno para verlo">
              {todos.map((s) => {
                const px = esHoy(s.sv);
                const tag = tagDe(s);
                return (
                  <button type="button" key={s.sv} className={'so-le' + (s.tier === 1 ? ' g' : s.tier === 2 ? ' d' : '') + (pasa(s) ? '' : ' off') + (px ? ' hoy' : '')} aria-pressed={s.sv === X.sv}
                    style={Object.assign({ '--k': claro(s.color || '#29b298') }, conEscena(s.sv) || {})} onClick={() => elegir(s.sv)}
                    aria-label={nombreSv(s) + ', Tier ' + s.tier + (px ? ', evento hoy' : act[s.sv] ? ', ' + pl(act[s.sv], 'evento', 'eventos') + ' en 7 días' : '') + (mio(s) ? ', el tuyo' : '')}>
                    <Logo s={s} z={s.tier === 1 ? 76 : s.tier === 2 ? 58 : 46} /><b className="gr">{siglaDe(s.sv)}</b>
                    {s.tier === 1 && tag ? <em>{tag}</em> : null}
                    {px ? <i className="gr">Hoy</i> : mio(s) ? <i className="gr m">Tú</i> : null}
                  </button>
                );
              })}
              <button type="button" className="so-le mas" aria-label="La tuya: trae tu comunidad" onClick={() => ir('colabora/com')}><span className="gr" aria-hidden="true">+</span><b className="gr">Tuya</b></button>
            </div>
          </div>
        </div>
      </section>
      {cual === X.sv ? <Elegido s={X} prox={proxDe(X.sv)} act={act} liga={liga} /> : null}
      <Grandes liga={liga} t1={svs.filter((s) => s.tier === 1)} mio={estoy} />
      <Guerra liga={liga} mio={mio} ir={ir} />
      <Tiers liga={liga} svs={svs} alSumar={() => ir('colabora/com')} fondo={ESC.tiers} />
      <Numeros liga={liga} svs={svs} ir={ir} />
      <section className="so-fin" aria-labelledby="sofi1">
        <Foto className="so-ff" src={ESC.fin} />
        <div className="an">
          <h2 className="gr" id="sofi1">¿Quieres colaborar con nosotros?</h2>
          <p>Trae tu comunidad, un evento, tus beats o una idea. Elige por dónde empezamos.</p>
          <div className="so-fg">{PUERTAS.map(([q, t, x, f]) => <button type="button" key={q} data-q={q} style={liga.d.r2 ? { backgroundImage: "url('" + liga.d.r2 + '/web/' + f + ".webp')" } : undefined} onClick={() => ir('colabora/' + q)}><b className="gr">{t}</b><span>{x}</span></button>)}</div>
          <p className="so-fp"><b>¿Lo tuyo es organizar, votar, presentar o poner beats?</b> <button type="button" className="lk" onClick={() => ir('postula')}>Mira las postulaciones</button></p>
        </div>
      </section>
    </div>
  );
}
