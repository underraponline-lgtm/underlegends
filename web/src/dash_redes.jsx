// 📈 LAS SEIS REDES EN UN SOLO LUGAR, en el Dashboard (26/12/2026). Dlx: «que tengamos la forma de ver las estadísticas de las redes
// sociales en el dashboard, o sea que tengamos acceso a las redes sociales en el dashboard también». Cinco preguntas, en este orden:
// ¿vamos bien?, ¿qué funcionó?, ¿qué hago con eso?, ¿cuántos llegaron?, y la puerta de cada red. Los números los lee el motor una vez
// por día (redes_panel.py) y los guarda el objeto (bot/redes_panel.js). Acá no hay ninguna llave: entrar es un enlace.
//   ⚠️ SIN DATO NO ES CERO: `null` se dice con palabras, siempre.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { num } from './liga.js';
import { Ico } from './piezas.jsx';

//: [red, nombre, su perfil, su panel, cómo se llama ese panel]
const REDES = [
  ['youtube', 'YouTube', 'https://youtube.com/@underlegendsrap', 'https://studio.youtube.com', 'YouTube Studio'],
  ['instagram', 'Instagram', 'https://instagram.com/underlegendsrap/', 'https://business.facebook.com/latest/insights', 'Meta Business Suite'],
  ['tiktok', 'TikTok', 'https://tiktok.com/@underlegendsrap_', 'https://www.tiktok.com/tiktokstudio/analytics', 'TikTok Studio'],
  ['facebook', 'Facebook', 'https://facebook.com/underlegendsrap', 'https://business.facebook.com/latest/insights', 'Meta Business Suite'],
  ['x', 'X', 'https://x.com/UnderLegendsRap', 'https://publish.buffer.com', 'Buffer'],
  ['threads', 'Threads', 'https://threads.com/@underlegendsrap', 'https://www.threads.com/insights', 'las estadísticas de Threads'],
];
const NOM = Object.fromEntries(REDES.map(([r, n]) => [r, n]));
const POR_BUFFER = ['tiktok', 'facebook', 'x'];
const lista = (xs) => (xs.length > 1 ? xs.slice(0, -1).join(', ') + (/^i/i.test(xs[xs.length - 1]) ? ' e ' : ' y ') + xs[xs.length - 1] : xs[0] || '');
const corto = (iso) => { const [, m, d] = String(iso).split('-'); return Number(d) + '/' + Number(m); };
const cuantas = (n, uno, muchos) => num(n) + ' ' + (n === 1 ? uno : muchos);
const F_DIA = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' });
const F_HORA = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' });
//: «hoy a las 11:20 AM» o «el 24/12 a las 11:20 AM»
const leido = (s, hoy) => { const t = new Date(s * 1000), d = F_DIA.format(t); return (d === hoy ? 'hoy' : 'el ' + corto(d)) + ' a las ' + F_HORA.format(t); };
const signo = (n) => (n > 0 ? '+' + num(n) : n < 0 ? '−' + num(-n) : 'igual');
const minuto = (s) => (s >= 60 ? Math.floor(s / 60) + ':' + String(Math.round(s) % 60).padStart(2, '0') : Math.round(s) + ' s');
const ancla = (v) => 're-' + String(v).replace(/\W/g, '-');

async function traer() {
  let r;
  try {
    r = await fetch('/api/avisos/dueno/redes', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: '{}' });
  } catch (e) { throw new Error('Se cortó la conexión.'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error(r.status === 401 ? 'La sesión venció: entra de nuevo.' : r.status === 403 ? 'No tienes permiso para ver esto.' : r.status === 404 ? 'El bot todavía no tiene esta parte.' : 'No se pudo: ' + r.status + '.');
  return j;
}

/** Sube, baja o igual, con su flecha y su palabra (nunca sólo el color) */
const Cambio = ({ d, tx }) => (d == null ? null : <span className={'re-d ' + (d > 0 ? 'sube' : d < 0 ? 'baja' : '')}>{d > 0 ? '▲ ' : d < 0 ? '▼ ' : ''}{signo(d)}{tx ? ' ' + tx : ''}</span>);

/** Los seguidores, lectura por lectura. Se toca o se pasa por encima para ver cada una */
function Linea({ serie }) {
  const P = serie.filter((x) => x[1] != null);
  const [i, setI] = useState(P.length - 1);
  if (P.length < 3) return null;
  const W = 320, H = 96, dia = (d) => Date.parse(d + 'T12:00:00Z') / 86400000, a = dia(P[0][0]), z = dia(P[P.length - 1][0]);
  const vs = P.map((p) => p[1]), lo = Math.min(...vs), hi = Math.max(...vs);
  const xy = P.map((p) => [6 + (W - 12) * (dia(p[0]) - a) / Math.max(1, z - a), 10 + (H - 20) * (1 - (p[1] - lo) / Math.max(1, hi - lo))]);
  const mover = (e) => {
    const b = e.currentTarget.getBoundingClientRect(), x = (e.clientX - b.left) * W / b.width;
    setI(xy.reduce((m, p, j) => (Math.abs(p[0] - x) < Math.abs(xy[m][0] - x) ? j : m), 0));
  };
  const s = P[Math.min(i, P.length - 1)], c = xy[Math.min(i, P.length - 1)];
  return (
    <figure className="re-linea">
      <figcaption>Seguidores, lectura por lectura<b>{corto(s[0])}: {num(s[1])}</b></figcaption>
      <svg viewBox={'0 0 ' + W + ' ' + H} role="img" aria-label={'Seguidores: ' + P.map((p) => corto(p[0]) + ', ' + num(p[1])).join('; ')} onPointerMove={mover} onPointerDown={mover} onPointerLeave={() => setI(P.length - 1)}>
        <line x1="6" x2={W - 6} y1={H - 10} y2={H - 10} className="re-eje" />
        <line x1={c[0]} x2={c[0]} y1="4" y2={H - 10} className="re-eje" />
        <polyline points={xy.map((p) => p.map((n) => n.toFixed(1)).join()).join(' ')} />
        <circle cx={c[0]} cy={c[1]} r="4.5" />
      </svg>
      <span className="re-fechas"><small>{corto(P[0][0])} · {num(P[0][1])}</small><small>{corto(P[P.length - 1][0])} · {num(P[P.length - 1][1])}</small></span>
    </figure>
  );
}

/** La gente que sigue la red, dicha entera */
function seguidoresTx(x) {
  const s = x.seg;
  if (s.hoy == null) return POR_BUFFER.includes(x.red) ? 'Seguidores: sin dato (Buffer no los da)' : 'Seguidores: sin dato todavía';
  return cuantas(s.hoy, 'seguidor', 'seguidores');
}
function Cambios({ s }) {
  if (s.hoy == null) return null;
  if (!s.desde) return <small>Se mide desde el {corto(s.primera)}: el cambio aparece en los próximos días.</small>;
  return (
    <span className="re-camb">
      {s.s7 ? <Cambio d={s.s7.d} tx={'desde el ' + corto(s.s7.de) + ' (7 días)'} /> : null}
      {s.s30 ? <Cambio d={s.s30.d} tx={'desde el ' + corto(s.s30.de) + ' (30 días)'} /> : <Cambio d={s.desde.d} tx={'desde el ' + corto(s.desde.de) + ', cuando se empezó a medir'} />}
    </span>
  );
}
const antesTx = (v) => (v.nueva ? 'Empezó el ' + corto(v.nueva) + ': no hay semana anterior' : v.antes == null ? 'Sin dato de la semana anterior' : 'La semana anterior: ' + num(v.antes));

/** Una red: cuánto se vio, contra la semana de antes, y la gente que la sigue. Se abre para ver el resto */
function Red({ x, tope, hoy }) {
  const v = x.vistas, [a, z] = x.sale;
  const pc = (n) => (n == null ? 0 : Math.max(n ? 1.2 : 0, 100 * n / tope));
  return (
    <li className="re-red">
      <details>
        <summary>
          <b className="re-nom">{NOM[x.red]}</b>
          <span className="re-v">{v.n == null ? <em>sin dato</em> : <><b>{num(v.n)}</b> {v.n === 1 ? 'vista' : 'vistas'}</>}</span>
          <span className="re-bar" title={v.n == null ? 'Sin dato' : num(v.n) + ' vistas en 7 días. ' + antesTx(v)}><i style={{ width: pc(v.n) + '%' }} />{v.antes != null ? <u style={{ left: pc(v.antes) + '%' }} /> : null}</span>
          <small className="re-s">{seguidoresTx(x)}{x.seg.s7 ? <> <Cambio d={x.seg.s7.d} /></> : x.seg.hoy != null && !x.seg.desde ? ' · se miden desde el ' + corto(x.seg.primera) : ''}</small>
          <small className="re-a">{v.n != null && v.antes != null ? <Cambio d={v.n - v.antes} tx="vistas" /> : v.nueva ? 'desde el ' + corto(v.nueva) : null}</small>
        </summary>
        <div className="re-mas">
          <p>{antesTx(v)}. {v.modo === 'salio' && v.n != null ? <>Son las vistas de los videos que salieron cada semana{v.listo ? <>; desde el {corto(v.listo)} se cuentan las de todo el canal</> : null}.</> : v.de ? <>Todas las vistas que juntó entre el {corto(v.de)} y el {corto(v.a)}.</> : null}</p>
          {a ? <p>Salieron <b>{cuantas(a[0], 'publicación', 'publicaciones')}</b> en 7 días{z && z[0] ? <>, contra {num(z[0])} en los 7 de antes</> : null}.</p> : null}
          <Cambios s={x.seg} />
          <Linea serie={x.serie} />
          <small>{x.leido ? 'Leído ' + leido(x.leido, hoy) + '.' : 'Todavía no se leyó.'}{x.red === 'facebook' || x.red === 'x' ? ' ' + NOM[x.red] + ' cuenta las veces que apareció en pantalla, no las que lo miraron.' : ''}</small>
        </div>
      </details>
    </li>
  );
}

function Bien({ P }) {
  const R = [...P.redes].sort((a, b) => (b.vistas.n == null ? -1 : b.vistas.n) - (a.vistas.n == null ? -1 : a.vistas.n));
  const con = R.filter((x) => x.vistas.n != null), total = con.reduce((a, x) => a + x.vistas.n, 0);
  const dos = con.filter((x) => x.vistas.antes != null), s = (k) => dos.reduce((a, x) => a + x.vistas[k], 0);
  const salio = con.filter((x) => x.vistas.modo === 'salio');
  const tope = Math.max(1, ...con.flatMap((x) => [x.vistas.n, x.vistas.antes || 0]));
  if (!con.length) return <p className="db-tx">Todavía no llegó la primera lectura. Llega sola una vez por día, después de las 11 AM.</p>;
  return (
    <>
      <p className="re-gran"><b>{num(total)}</b><span>vistas en 7 días{con.length === 6 ? ', sumando las seis redes' : ' en ' + lista(con.map((x) => NOM[x.red]))}</span></p>
      {dos.length ? <p className="re-frase">{lista(dos.map((x) => NOM[x.red]))}: <b>{num(s('n'))}</b> contra {num(s('antes'))} la semana anterior. <Cambio d={s('n') - s('antes')} /></p> : null}
      <ul className="re-redes">{R.map((x) => <Red key={x.red} x={x} tope={tope} hoy={P.hoy} />)}</ul>
      <p className="re-ley"><i />Estos 7 días<u />La semana anterior</p>
      <p className="db-tx">{salio.length ? 'En ' + lista(salio.map((x) => NOM[x.red])) + ' son, por ahora, las vistas de los videos que salieron cada semana. ' : ''}Facebook y X cuentan las veces que apareció en pantalla. Toca una red para ver más.</p>
    </>
  );
}

const PLAZOS = [[7, '7 días'], [30, '30 días'], [90, '90 días']];
const suma = (v) => Object.values(v.r).reduce((a, m) => (m.v == null ? a : (a || 0) + m.v), null);
/** Lo de un video en una red, en una frase. Lo que la red no da no aparece como cero: se dice */
function detalle(m, d) {
  if (m.v == null) return 'Sin leer todavía';
  const xs = [[m.l, 'me gusta', 'me gusta'], [m.c, 'comentario', 'comentarios'], [m.s, 'compartido', 'compartidos']];
  const no = xs.filter(([n]) => n == null).map((x) => x[2]).concat(m.r == null ? ['cuánto lo miran'] : []);
  return <>{xs.filter(([n]) => n != null).map(([n, uno, muchos]) => cuantas(n, uno, muchos).replace(/ /g, '\u00a0')).join(' · ')}
    {m.r != null ? <b>Lo miran {minuto(m.r)}{d ? ' de ' + minuto(d).replace(' ', '\u00a0') + ' (' + Math.min(100, Math.round(100 * m.r / d)) + '\u00a0%)' : ''}</b> : null}
    {no.length ? <small>Sin dato: {lista(no)}</small> : null}</>;
}

function Ficha({ v, red, abierta, lanzarlo }) {
  const rs = REDES.filter(([r]) => v.r[r]), n = red ? v.r[red].v : suma(v), falta = REDES.filter(([r]) => !v.r[r]);
  return (
    <li className="re-it" id={ancla(v.v)}>
      <span className="lz-por">{v.p ? <img src={v.p} alt="" loading="lazy" decoding="async" /> : <Ico d="M5 4l14 8-14 8z" />}{v.d ? <small>{Math.floor(v.d / 60) + ':' + String(v.d % 60).padStart(2, '0')}</small> : null}</span>
      <div className="re-t">
        <p className="re-n">{n == null ? <em>sin leer todavía</em> : <><b>{num(n)}</b> {n === 1 ? 'vista' : 'vistas'}{red ? ' en ' + NOM[red] : ''}</>}</p>
        <b className="re-tit">{v.n}</b>
        <small>{[v.f === 'animado' ? 'Animado' : v.f === 'largo' ? 'Video largo' : '', v.q, 'salió el ' + corto(F_DIA.format(new Date(v.t * 1000)))].filter(Boolean).join(' · ')}</small>
      </div>
      <ul className="re-chips">{rs.map(([r, nom]) => {
          const m = v.r[r], tx = <>{nom}<b>{m.v == null ? 'sin leer' : num(m.v)}</b></>;
          return <li key={r}>{m.k ? <a href={m.k} target="_blank" rel="noopener noreferrer" aria-label={'Abrir en ' + nom + (m.v == null ? '' : ', ' + num(m.v) + ' vistas')}>{tx}</a> : <span>{tx}</span>}</li>;
        })}</ul>
      <details className="lz-det" open={abierta || undefined}>
        <summary>Me gusta, comentarios y cuánto lo miran</summary>
        <dl className="re-tab">{rs.map(([r, nom]) => <div key={r}><dt>{nom}</dt><dd>{detalle(v.r[r], v.d)}</dd></div>)}</dl>
        {falta.length && lanzarlo && v.f !== 'largo' ? <p className="re-falta">Le falta {lista(falta.map(([, nom]) => nom))}. <button type="button" className="btn borde2 chico" onClick={() => lanzarlo(v.v)}>Ir a lanzarlo</button></p> : null}
      </details>
    </li>
  );
}

function Videos({ P, foco, lanzarlo }) {
  const [red, setRed] = useState(''), [dias, setDias] = useState(foco ? 90 : 7), [ver, setVer] = useState(5);
  const xs = useMemo(() => {
    const desde = P.t / 1000 - dias * 86400, n = (v) => { const m = red ? v.r[red].v : suma(v); return m == null ? -1 : m; };
    return P.videos.filter((v) => (red ? v.r[red] && v.r[red].t >= desde : Object.values(v.r).some((m) => m.t >= desde)))
      .sort((a, b) => (b.v === foco) - (a.v === foco) || n(b) - n(a));
  }, [P, red, dias, foco]);
  const elegir = (f) => (x) => { f(x); setVer(5); };
  return (
    <>
      <div className="re-filtros">
        <div className="re-seg" role="group" aria-label="De cuándo">{PLAZOS.map(([d, t]) => <button key={d} type="button" aria-pressed={dias === d} className={dias === d ? 'on' : ''} onClick={() => elegir(setDias)(d)}>{t}</button>)}</div>
        <label className="lz-campo"><span>Red</span><select value={red} onChange={(e) => elegir(setRed)(e.target.value)}><option value="">Las seis juntas</option>{REDES.map(([r, n]) => <option key={r} value={r}>{n}</option>)}</select></label>
      </div>
      {xs.length ? <p className="db-tx">{cuantas(xs.length, 'video que salió', 'videos que salieron')} {red ? 'en ' + NOM[red] : 'en alguna red'} en {dias} días, del más visto al menos visto, con todas sus vistas hasta hoy. Toca una red para abrirlo ahí.</p> : <p className="db-tx">No salió ningún video{red ? ' en ' + NOM[red] : ''} en {dias} días.</p>}
      <ul className="re-l">{xs.slice(0, ver).map((v) => <Ficha key={v.v} v={v} red={red} abierta={v.v === foco} lanzarlo={lanzarlo} />)}</ul>
      {xs.length > ver ? <button type="button" className="btn borde2 chico" onClick={() => setVer(ver + 10)}>Ver más ({xs.length - ver})</button> : null}
    </>
  );
}

const Cosa = ({ s }) => (
  <li className={'re-c ' + s.ok}><b>{s.t}</b><p>{s.x}</p><small>{s.ok === 'si' ? 'Con ' + cuantas(s.n, 'video', 'videos') : s.ok === 'pocos' ? 'Son pocos todavía: míralo como una pista' : 'Todavía no'}</small></li>
);
function Hacer({ P }) {
  const si = P.saber.filter((s) => s.ok !== 'no'), no = P.saber.filter((s) => s.ok === 'no');
  return (
    <>
      {si.length ? <ul className="re-saber">{si.map((s) => <Cosa key={s.t} s={s} />)}</ul> : <p className="db-tx">Todavía no alcanza: hacen falta más videos para decir algo sin adivinar.</p>}
      {no.length ? <details className="lz-det"><summary>Lo que todavía no se sabe ({no.length})</summary><ul className="re-saber">{no.map((s) => <Cosa key={s.t} s={s} />)}</ul></details> : null}
      <p className="db-tx">Cada video se compara con los que salieron cerca. Sólo se afirma lo que por suerte pasaría menos de 5 veces en 1.000.</p>
    </>
  );
}

function Llegan({ P }) {
  const xs = P.redes.map((x) => [x.red, x.llegan]).sort((a, b) => b[1][1] - a[1][1]), tope = Math.max(1, ...xs.map((x) => x[1][1]));
  return (
    <>
      <ul className="re-lleg">{xs.map(([r, [s, m]]) => (
        <li key={r}><b>{NOM[r]}</b><span className="re-bar" title={num(m) + ' en 30 días'}><i style={{ width: (m ? Math.max(1.2, 100 * m / tope) : 0) + '%' }} /></span><span className="re-v"><b>{num(m)}</b> <small>{s == null ? '' : s ? num(s) + ' en 7 días' : 'ninguna en 7 días'}</small></span></li>
      ))}</ul>
      <p className="db-tx">Visitas nuevas a la página en 30 días, por el enlace del perfil de cada red. Quien toca «Discord» en ese enlace va directo y no se puede contar por red.</p>
    </>
  );
}

/** La llave de cada red: conectada, vence el…, hay que renovarla */
function conexion(x, hoy) {
  const por = POR_BUFFER.includes(x.red) ? 'Conectada por Buffer' : 'Conectada';
  if (x.con === 'mal') return ['ojo', 'Hay que renovarla'];
  if (!x.con) return ['', 'Sin dato todavía'];
  if (!x.vence) return ['ok', por];
  const d = Math.round((Date.parse(x.vence) - Date.parse(hoy)) / 86400000);
  return d < 0 ? ['ojo', 'Venció el ' + corto(x.vence) + ': hay que renovarla'] : d < 15 ? ['ojo', 'Vence el ' + corto(x.vence) + ': hay que renovarla'] : ['ok', por + ', vence el ' + corto(x.vence)];
}
const Entrar = ({ P }) => (
  <>
    <ul className="re-ent">{REDES.map(([r, n, perfil, panel, como]) => {
      const x = P.redes.find((y) => y.red === r), [c, tx] = conexion(x, P.hoy);
      return (
        <li key={r}><div><b>{n}</b><small className={c}>{c === 'ojo' ? '⚠ ' : c === 'ok' ? '✓ ' : ''}{tx}</small></div>
          <a className="btn borde2 chico" href={perfil} target="_blank" rel="noopener noreferrer" aria-label={'Abrir el perfil de ' + n}>Abrir el perfil</a>
          <a className="btn borde2 chico" href={panel} target="_blank" rel="noopener noreferrer" aria-label={'Abrir el panel de ' + n + ': ' + como} title={como}>Abrir su panel</a></li>
      );
    })}</ul>
    <p className="db-tx">Se abren en otra pestaña y entras con tu cuenta de esa red: aquí no se guarda ninguna contraseña. Lo de TikTok, Facebook y X se publica con <a href="https://publish.buffer.com" target="_blank" rel="noopener noreferrer">Buffer</a>.</p>
  </>
);

/** `foco`: el video que se quiso ver desde «Lanzar». `lanzarlo(v)`: ir a lanzarlo donde falta (si puede) */
export function RedesNumeros({ sec, foco, lanzarlo }) {
  const [P, setP] = useState(null);
  const [mal, setMal] = useState('');
  const raiz = useRef(null);
  const cargar = useCallback(() => { setMal(''); return traer().then(setP, (e) => setMal(e.message)); }, []);
  useEffect(() => { cargar(); }, [cargar]);
  const listo = !!P;
  useEffect(() => {
    if (!listo || !foco) return undefined;
    const id = setTimeout(() => { const e = raiz.current && raiz.current.getRootNode().getElementById(ancla(foco)); if (e) e.scrollIntoView({ block: 'start' }); }, 120);
    return () => clearTimeout(id);
  }, [listo, foco]);
  if (!P) return sec('re-bien', '¿VAMOS BIEN?', '', mal ? <p className="lz-mal" role="alert">{mal} <button type="button" className="btn borde2 chico" onClick={cargar}>Probar otra vez</button></p> : <p className="db-tx">Cargando…</p>);
  const vieja = P.t && Date.now() - P.t > 36 * 3600000;
  return (
    <>
      <div ref={raiz} hidden />
      {vieja ? <p className="lz-mal" role="alert">Los números son del {corto(F_DIA.format(new Date(P.t)))}: hace más de un día que no llega una lectura nueva.</p> : null}
      {sec('re-bien', '¿VAMOS BIEN?', P.t ? 'leído ' + leido(P.t / 1000, P.hoy) + ' · una vez por día' : '', <Bien P={P} />)}
      {P.videos.length ? sec('re-videos', '¿QUÉ FUNCIONÓ?', 'el mismo video, sumado en todas sus redes', <Videos key={foco || ''} P={P} foco={foco} lanzarlo={lanzarlo} />) : null}
      {P.t ? sec('re-hacer', '¿QUÉ HAGO CON ESO?', '', <Hacer P={P} />) : null}
      {sec('re-llegan', '¿CUÁNTOS LLEGARON A LA PÁGINA?', '', <Llegan P={P} />)}
      {sec('re-entrar', 'ENTRAR A CADA RED', '', <Entrar P={P} />)}
    </>
  );
}
