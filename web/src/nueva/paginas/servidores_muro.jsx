// Servidores, la página de todos: el muro (toca uno y se abre su puerta), «Entra a los grandes», la guerra de la
// semana, qué gana cada servidor (los tres tiers), todos juntos en números, los que también conocemos y por dónde traer
// la tuya.
//
// De dónde sale cada cosa (todo del lobby, nada nuevo): `svs` (los servidores y su tier), `mult` (la guerra y el ×),
// `tiers_reglas` (qué da y qué pide cada tier: aquí sólo se le ponen palabras), `actividad`, `comunidad`, `ret` y `tambien`.
// ⚠️ El tono es «nuestras comunidades». No se separa a la gente por país.
// ⚠️ Entrar a los Tier 1 de un toque es lo de hoy (`unirmeTier1()` de bot/paginas/cuenta.js: pide el permiso una vez y
// no lo guarda); lo que contesta queda en `window.UNIRSE` y avisa con `lg:unirse`.
import { useEffect, useMemo, useState } from 'react';
import { limpio, mult, num, quienMira, siglaDe, utc } from '../../liga.js';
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
const DE_TIER = ['', 'de los principales', 'en ascenso', 'haciéndose lugar'];
const nombreSv = (s) => limpio(s.nombre || '') || siglaDe(s.sv);
const tagDe = (s) => { const t = limpio(s.tag || ''); return t ? t.charAt(0) + t.slice(1).toLowerCase() : ''; };

// lo que suma cada tier, en palabras: las claves son las de `tiers_reglas.da` (bot/tiers.py). Una clave sin frase no se dibuja
const DA = {
  pagina: 'Tu página, con tu gente y tus redes',
  calendario: 'Tus eventos en el calendario y en la campana',
  duelos: 'Tus duelos suman al ranking de todos',
  ligas: 'Tus ligas, con su tabla al día',
  panel: 'Tu panel, con tus números',
  suma: (min) => 'Tus eventos' + (min ? ' de ' + min + ' o más raperos' : '') + ' suman a la Temporada',
  carta: 'La tarjeta de tu servidor para tu gente',
  competitivo: 'Tus eventos cuentan para el rango',
  mes_awards: 'Tus propios MES AWARDS',
  estilos: 'Eventos que dan estilos de rapeo',
  redes2: '2 imágenes por semana para tus redes',
  consejo: 'Tu voto en el consejo de servidores',
  unirse: 'Sales en «Entra a los grandes»',
  perfil: 'El bot con tu nombre, tu foto y tu portada',
  redes5: '5 imágenes por semana para tus redes',
  pases_t1: 'Pases Premium para regalar a tus campeones',
  tarea_t1: 'Una Tarea del Pase que lleva gente a tus eventos',
  bienvenida: 'La bienvenida a quien llega a tu servidor',
  lo_nuevo: 'Lo nuevo antes que nadie',
  prendas: 'Prendas de tu servidor en la Tienda',
};
const TN = { 3: 'Entras', 2: 'Creces', 1: 'Mandas' };

/** Los eventos de cada servidor en los últimos 7 días: `{sv: n}` */
function actividadDe(liga) {
  const out = {};
  (((liga.d.actividad || {}).dias) || []).slice(-7).forEach(([, o]) => Object.keys(o || {}).forEach((sv) => { out[sv] = (out[sv] || 0) + (Number(o[sv]) || 0); }));
  return out;
}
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

/** 1a. La puerta del servidor elegido */
function Puerta({ liga, s, act, prox, mio, ir, dc }) {
  const sigo = useSvsSigo(dc);
  const [va, setVa] = useState(false);
  const siguiendo = !!(sigo && sigo.includes(s.sv));
  const gente = useMemo(() => liga.oficiales().filter((f) => f.sv === s.sv).slice(0, 6), [liga, s.sv]);
  const mejor = gente[0] || null;
  const conTarjeta = !!(mejor && (mejor.c || []).includes('servidor'));
  const ult = prox ? null : liga.llavesPorFecha().find((l) => l.sv === s.sv);
  const d7 = act[s.sv] || 0;
  let linea;
  if (prox) linea = <><b>{prox.sin_hora ? 'Anunciado' : mayus(liga.dia(liga.cuandoDe(prox)))}</b><span>{titulo(prox.nombre) || 'Evento sin nombre'}</span></>;
  else if (ult) linea = <><b>{d7 ? pl(d7, 'evento', 'eventos') + ' en 7 días' : 'Sin eventos en 7 días'}</b><span>El último: {liga.nombreLlave(ult) || 'Evento sin nombre'}</span></>;
  else if (d7) linea = <><b>{pl(d7, 'evento', 'eventos')} en 7 días</b><span>Mira su calendario</span></>;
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
        <p className="so-wt">{tag ? <span className="so-t1"><i>TAG</i><b>{tag}</b></span> : null}<span><b>Tier {s.tier}</b>, {mio ? 'el tuyo' : DE_TIER[s.tier] || ''}</span></p>
        <p className="so-cu">{linea}</p>
        <div className="so-bb">
          {https(s.invita) ? <Boton tono="m" href={s.invita}>Entrar</Boton> : null}
          <Boton tono="n" chico hecho={siguiendo} cargando={va} aria-pressed={siguiendo} aria-label={'Avísame de los eventos de ' + nombre} onClick={seguir}>{siguiendo ? 'Te avisamos' : 'Avísame'}</Boton>
        </div>
      </div>
      <div className="so-wc">
        <div className="so-wn">{nums.length ? nums.map(([a, b]) => <span key={b}><b className="gr">{a}</b>{b}</span>) : <span className="u">Sus números salen con su primer evento</span>}</div>
        {gente.length ? (
          <div className="so-wg"><h3>Su gente</h3>
            <div className="so-cs">{gente.map((f) => (
              <button type="button" key={f.k} className="so-pe" aria-label={'El perfil de ' + limpio(f.n)} onClick={() => ir('r/' + encodeURIComponent(f.k))}><i><Cara k={f.k} n={f.n} t={48} /><em>{limpio(f.n)}</em></i></button>
            ))}</div>
          </div>
        ) : null}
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
const mayus = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');

/** 2. Entra a los grandes: los Tier 1, de un toque */
function Grandes({ liga, t1 }) {
  const [el, setEl] = useState(() => new Set(t1.map((s) => s.sv)));
  const [U, setU] = useState(() => (W.UNIRSE ? Object.assign({}, W.UNIRSE) : null));
  useEffect(() => {
    const f = () => setU(W.UNIRSE ? Object.assign({}, W.UNIRSE) : null);
    W.addEventListener('lg:unirse', f);
    f();
    return () => W.removeEventListener('lg:unirse', f);
  }, []);
  if (!t1.length || typeof W.unirmeTier1 !== 'function') return null;
  const n = el.size;
  const cambia = (sv) => setEl((x) => { const y = new Set(x); if (y.has(sv)) y.delete(sv); else y.add(sv); return y; });
  const todos = t1.length;
  const cuantos = (k) => (k === todos ? 'los ' + k : String(k));
  const evs = t1.reduce((a, s) => a + (s.ev || 0), 0), total = Object.values(liga.svs).reduce((a, s) => a + (s.ev || 0), 0);
  const res = U && U.res ? U.res : null;
  const BIEN = { ok: 'Entraste', ya: 'Ya estabas' };
  const MAL = { lleno: 'Tu cuenta llegó al máximo de servidores', no_deja: 'Ese servidor no te deja entrar', sin_permiso: 'El bot todavía no puede invitar ahí', permiso: 'No se dio el permiso',
    espera: 'Hay que esperar un rato', no: 'No está disponible', error: 'No se pudo' };
  const ERR = { cancelado: 'Cancelaste el permiso: no te sumamos a ninguno.', espera: 'Lo probaste varias veces seguidas. Espera unos minutos.', nada: 'No llegó cuáles elegiste. Elígelos de nuevo.',
    red: 'Sin conexión. Prueba de nuevo.', bot: 'El bot no está disponible ahora. Prueba en un rato.' };
  const cerrar = () => { if (U && !U.cargando) { W.UNIRSE = null; setU(null); } };
  return (
    <section className="so-un" aria-labelledby="soun1"><div className="an">
      <div className="so-c1">
        <h2 className="gr" id="soun1"><span>Entra a los</span><span><i>{todos === 1 ? 'más' : todos}</i> grandes</span></h2>
        <div className="so-c2">
          <p>Un toque y estás en todos, sin buscar invitaciones. Aquí es donde más se rapea.</p>
          <Boton tono="m" disabled={!n} onClick={() => W.unirmeTier1(Array.from(el))}>{n ? 'Entrar a ' + cuantos(n) : 'Elige uno'}</Boton>
        </div>
      </div>
      <div className="so-c5" role="group" aria-label="A cuáles entras" style={{ '--n': todos }}>
        {t1.map((s, i) => (
          <button type="button" key={s.sv} aria-pressed={el.has(s.sv)} style={{ '--k': s.color || '#29b298', '--i': i }} onClick={() => cambia(s.sv)}>
            <span className="so-cl"><Logo s={s} z={150} /></span><b className="gr">{siglaDe(s.sv)}</b><span>{tagDe(s)}</span>
          </button>
        ))}
      </div>
      <ul className="so-c6">
        {evs && total ? <li><b className="gr">{num(evs)} de {num(total)}</b>eventos de la temporada fueron en {todos === 1 ? 'éste' : 'estos ' + todos}</li> : null}
        <li><b className="gr">Cada uno, su estilo</b>Cada uno tiene su TAG, así encuentras dónde encajas</li>
        <li><b className="gr">Sales cuando quieras</b>Entras, miras y te quedas donde te guste</li>
      </ul>
      <p className="so-c7">Te pedirá permiso para sumarte a servidores. Se usa una vez, para estos, y no se guarda.</p>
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
    </div></section>
  );
}

/** 3. La guerra de la semana */
function Guerra({ liga, mio, ir }) {
  const M = liga.d.mult || {};
  const [todas, setTodas] = useState(false);
  const pares = ((M.guerra || {}).pares || []).filter((p) => p && liga.svs[p[0]] && liga.svs[p[1]]);
  if (!pares.length) return null;
  const gana = new Set((((M.ant || {}).guerra || {}).gana) || []);
  const orden = pares.slice().sort((a, b) => (mio(liga.svs[b[0]]) || mio(liga.svs[b[1]]) ? 1 : 0) - (mio(liga.svs[a[0]]) || mio(liga.svs[a[1]]) ? 1 : 0));
  const fin = M.fin ? utc(M.fin) : null;
  const cierra = fin && !isNaN(fin) ? liga.dia(M.fin) : '';
  const lado = (sv, der) => {
    const s = liga.svs[sv];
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
      <ul className={'so-gg' + (todas ? '' : ' corto')} id="sogg">
        {orden.map(([a, b]) => <li key={a + b}>{lado(a)}<span className="so-vs gr" aria-hidden="true">VS</span>{lado(b, true)}</li>)}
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
  const min3 = ((svs.find((s) => s.tier === 3 && s.cu && s.cu.min) || {}).cu || {}).min;
  return (
    <section className="so-ti" aria-labelledby="soti1">
      <Foto className="so-tf" src={fondo} />
      <div className="an">
        <div className="so-ca"><h2 className="gr" id="soti1">Qué gana cada servidor</h2><p>Hay {tiers.length === 3 ? 'tres' : tiers.length} escalones y cada uno suma a lo del anterior. Se sube organizando.</p></div>
        <ol className="so-es">
          {tiers.map((t) => {
            const del = svs.filter((s) => s.tier === t);
            const da = R.da[String(t)].map((k) => (typeof DA[k] === 'function' ? DA[k](min3) : DA[k])).filter(Boolean);
            const sube = (R.sube || {})[String(t)];
            return (
              <li key={t} className={'t' + t}>
                <p className="so-el" role="img" aria-label={del.map((s) => siglaDe(s.sv)).join(', ')}>{del.map((s) => <Logo key={s.sv} s={s} z={t === 3 ? 52 : 66} />)}</p>
                <div className="so-ep">
                  <div className="so-eh"><b className="gr">{TN[t]}</b><span>Tier {t}</span></div>
                  <ul>{da.map((x) => <li key={x}>{x}</li>)}</ul>
                  <div className="so-eq"><b>Para llegar</b><span>{sube ? mayus(String(sube)) + '.' : 'Nada más que organizar eventos. El tamaño no importa.'}</span></div>
                </div>
              </li>
            );
          })}
        </ol>
        <div className="so-tc"><p><b className="gr">¿Tienes un servidor o un grupo de rap?</b>Se entra por el Tier 3. El tamaño no importa.</p><Boton tono="m" onClick={alSumar}>Trae tu comunidad</Boton></div>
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

/** Los que también conocemos: hoy no suman, y lo que ganaste ahí se queda contigo */
function Tambien({ liga }) {
  const xs = Object.values(liga.tambien || {});
  if (!xs.length) return null;
  return (
    <section className="so-tb" aria-labelledby="sotb1"><div className="an">
      <h2 id="sotb1">También los conocemos</h2>
      <p>Hoy no suman a la Liga. Lo que ganaste ahí se queda contigo.</p>
      <ul>{xs.map((s) => <li key={s.sv}><Escudo sv={s.sv} t={44} /><span>{limpio(s.nombre || '') || siglaDe(s.sv)}</span></li>)}</ul>
    </div></section>
  );
}

/** La página de todos los servidores. `ESC`: las escenas de la maqueta que todavía no están publicadas (`''`: sin fondo) */
export default function Muro({ liga, ir, ESC }) {
  const svs = useMemo(() => Object.values(liga.svs).filter((s) => s && s.tier).sort((a, b) => a.tier - b.tier || (b.pts || 0) - (a.pts || 0)), [liga]);
  const act = useMemo(() => actividadDe(liga), [liga]);
  const mios = useMemo(() => misSvs(liga), [liga]);
  const mio = (s) => !!mios && !!s && (mios.has(String(s.sv).toUpperCase()) || mios.has(String(s.sigla || '').toUpperCase()));
  const luego = useMemo(() => liga.luego(), [liga]);
  const proxDe = (sv) => luego.find((e) => e.sv === sv) || null;
  const [fil, setFil] = useState('t');
  const [cual, setCual] = useState('');
  const dc = quienMira().dc || null;
  const pasa = (s) => (fil === 't' || (fil === 'a' && (act[s.sv] > 0 || proxDe(s.sv))) || (fil === 'c' && s.cu && s.cu.c));
  const visibles = svs.filter(pasa);
  const X = svs.find((s) => s.sv === cual && pasa(s)) || visibles.find((s) => mio(s)) || visibles.find((s) => proxDe(s.sv)) || visibles[0] || svs[0];
  if (!X) return null;
  const elegir = (sv) => {
    setCual(sv);
    const h = document.getElementById('inicio-nuevo');
    const el = h && h.shadowRoot ? h.shadowRoot.getElementById('sopu') : null;
    if (el) { const r = el.getBoundingClientRect(); if (r.top < 80 || r.bottom > W.innerHeight) el.scrollIntoView({ behavior: 'auto', block: 'center' }); }
  };
  const hayHoy = svs.some((s) => proxDe(s.sv));
  const FILTROS = [['t', 'Todos'], ['a', 'Con evento'], ['c', 'Cuenta para el Competitivo']].filter(([k]) => k === 't' || svs.some((s) => (k === 'a' ? act[s.sv] > 0 || proxDe(s.sv) : s.cu && s.cu.c)));
  const fondo = escena(X.sv);
  return (
    <div id="v-sv">
      <section className="so-h" id="arriba" aria-labelledby="soh1">
        <div className="so-fo" aria-hidden="true">{fondo ? <i key={X.sv} style={{ backgroundImage: "url('" + fondo + "')" }} /> : null}</div>
        <div className="an so-hg">
          <Puerta liga={liga} s={X} act={act} prox={proxDe(X.sv)} mio={mio(X)} ir={ir} dc={dc} />
          <div className="so-mw">
            <div className="so-mt"><h1 className="gr" id="soh1">{svs.length} servidores</h1><p>Aquí se rapea. Cada uno tiene su gente, sus eventos y su TAG, la palabra que lo define. El Tier es su nivel: el 1 es el más alto y se sube organizando.</p></div>
            {FILTROS.length > 1 ? (
              <div className="so-fi" role="group" aria-label="Encender sólo algunos">
                {FILTROS.map(([k, t]) => <button type="button" key={k} aria-pressed={fil === k} onClick={() => setFil(k)}>{t}</button>)}
              </div>
            ) : null}
            <p className="so-mc" role="status">{fil === 't' ? 'Toca uno para conocerlo.' + (hayHoy ? ' En amarillo, los que tienen evento anunciado.' : '') : visibles.length ? (visibles.length === 1 ? 'Queda 1 encendido' : 'Quedan ' + visibles.length + ' encendidos') + '. Toca uno.' : 'Ninguno cumple eso.'}</p>
            <div className="so-mu" role="group" aria-label="Los servidores: toca uno para verlo">
              {svs.map((s) => {
                const px = proxDe(s.sv);
                const tag = tagDe(s);
                return (
                  <button type="button" key={s.sv} className={'so-le' + (s.tier === 1 ? ' g' : s.tier === 2 ? ' d' : '') + (pasa(s) ? '' : ' off') + (px ? ' hoy' : '')} aria-pressed={s.sv === X.sv}
                    style={Object.assign({ '--k': s.color || '#29b298' }, conEscena(s.sv) || {})} onClick={() => elegir(s.sv)}
                    aria-label={nombreSv(s) + ', Tier ' + s.tier + (px ? ', con evento anunciado' : act[s.sv] ? ', ' + pl(act[s.sv], 'evento', 'eventos') + ' en 7 días' : '') + (mio(s) ? ', el tuyo' : '')}>
                    <Logo s={s} z={s.tier === 1 ? 76 : s.tier === 2 ? 58 : 46} /><b className="gr">{siglaDe(s.sv)}</b>
                    {s.tier === 1 && tag ? <em>{tag}</em> : null}
                    {px ? <i className="gr">Evento</i> : mio(s) ? <i className="gr m">Tú</i> : null}
                  </button>
                );
              })}
              <button type="button" className="so-le mas" aria-label="La tuya: trae tu comunidad" onClick={() => ir('socios/sumar')}><span className="gr" aria-hidden="true">+</span><b className="gr">Tuya</b></button>
            </div>
          </div>
        </div>
      </section>
      <Grandes liga={liga} t1={svs.filter((s) => s.tier === 1)} />
      <Guerra liga={liga} mio={mio} ir={ir} />
      <Tiers liga={liga} svs={svs} alSumar={() => ir('socios/sumar')} fondo={ESC.tiers} />
      <Numeros liga={liga} svs={svs} ir={ir} />
      <Tambien liga={liga} />
      <section className="so-fin" aria-labelledby="sofi1">
        <Foto className="so-ff" src={ESC.fin} />
        <div className="an">
          <h2 className="gr" id="sofi1">¿Traes a tu comunidad?</h2>
          <p>Un grupo, una plaza, una crew o un servidor. El tamaño no importa: se entra por el Tier 3 y se sube organizando.</p>
          <div className="so-bb"><Boton tono="m" onClick={() => ir('socios/sumar')}>Agrega tu servidor de Discord</Boton></div>
        </div>
      </section>
    </div>
  );
}
