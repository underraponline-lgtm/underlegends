// 👤 QUIÉN ES, SIN SALIR DEL CASO (29/12/2026). Dlx: «que pueda ver el perfil de cada uno haciendo clic… en Discord nos aparece su apodo, su
// username, en qué servidores está y su apodo en cada servidor, y su imagen». Se abre con `D.mira(g, o)` desde cualquier parte del Dashboard:
// `g` = una clave, o `{ k, n, raw, id, h, an }` de `gentesDe()`; `o.con`, las otras personas del caso, para pasar de una a otra; `o.sv`, el
// servidor del evento. Lo de Discord lo pregunta el bot al abrir (`bot/cuenta_dc.js`) y no se guarda.
// ⚠️ Son hechos, no una respuesta: quién es quién lo decide una persona (CLAUDE.md, «la identidad no se interpreta»).
import { useEffect, useMemo, useRef, useState } from 'react';
import { usarCss } from '../../css.js';
import { limpio, num, siglaDe } from '../../liga.js';
import { enlace, usePerfiles } from '../../piezas.jsx';
import { escenaDe, fondoEn, posDe, useFondos } from '../../fondos.js';
import { usePaseDe } from '../../pase.js';
import { usePerfilExtra } from '../../perfil_extra.js';
import { Bandera, escena } from '../piezas.jsx';
import { Bt, Ini, Lo, cls, pide, pl, porque } from './dash_nucleo.jsx';
import { elDia } from './dash_decidir_util.js';
import { eventosDe, llano, nombrePais, todaLaGente } from './dash_decidir_gente.js';
import { useIndice } from './dash_decidir_lado.jsx';
import css from './dash_persona.css?inline';

const urlDe = (x) => { const m = /url\("?([^")]+)"?\)/.exec(String(x || '')); return m ? m[1] : ''; };
const puesto = (p) => (p === 1 || p === '1' ? 'Campeón' : /^\d+$/.test(String(p)) ? p + '.º' : String(p || ''));
const mesDe = (t) => (t ? new Date(t).toLocaleDateString('es', { month: 'long', year: 'numeric', timeZone: 'America/New_York' }) : '');
const RV = new WeakMap(), YA = new Map();
/** Con qué otros nombres lo han escrito en las llaves: los que la Lista ya le reconoce (`alias` del payload, dado vuelta) */
export function akasDe(liga, k) {
  const A = liga.d.alias;
  if (!k || !A || typeof A !== 'object') return [];
  if (!RV.has(A)) { const m = {}; for (const [a, x] of Object.entries(A)) (m[x] = m[x] || []).push(a); RV.set(A, m); }
  const n = llano(liga.nombreDe(k));
  return (RV.get(A)[k] || []).filter((a) => llano(a) !== n && a !== k);
}
/** Su cuenta de Discord, por número o por perfil. Un rato en memoria: pasar de una persona a otra y volver no vuelve a preguntar */
function useCuenta(g, si) {
  const q = !si ? '' : g.id ? 'i' + g.id : g.k ? 'k' + g.k : '', [st, setSt] = useState({}), [vez, setVez] = useState(0);
  useEffect(() => {
    if (!q) { setSt({ q, j: { sin: true } }); return undefined; }
    const m = YA.get(q);
    if (m && Date.now() - m.t < 6e5) { setSt({ q, j: m.j }); return undefined; }
    let vivo = true;
    setSt({ q, espera: true });
    pide('dueno/cuenta-dc', g.id ? { id: g.id } : { k: g.k }).then((j) => { if (j.ok) YA.set(q, { t: Date.now(), j }); if (vivo) setSt(j.ok ? { q, j } : { q, mal: porque(j) }); });
    return () => { vivo = false; };
  }, [q, vez]); // eslint-disable-line react-hooks/exhaustive-deps
  return [st.q === q ? st : { espera: true }, () => setVez(vez + 1)];
}

/** «¿Quién se llama así en ese Discord?»: para cuando la llave trae un nombre y nadie sabe de qué cuenta es */
function Buscar({ D, n, sv0, abre }) {
  const svs = useMemo(() => (D.liga.d.svs || []).map((x) => x.sv || x.k || x[0] || x).filter((x) => typeof x === 'string'), [D.liga]);
  const [sv, setSv] = useState(sv0 || svs[0] || ''), [q, setQ] = useState(limpio(n).replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 32)), [st, setSt] = useState(null);
  const va = (e) => {
    if (e) e.preventDefault();
    if (q.trim().length < 2) { setSt({ mal: 'Escribe dos letras o más.' }); return; }
    setSt({ espera: true });
    pide('dueno/cuenta-dc', { sv, q: q.trim() }).then((j) => setSt(j.ok ? { xs: j.xs || [] } : { mal: j.error === 'sin_guild' ? 'El bot no está en ese Discord.' : porque(j) }));
  };
  return (
    <div className="dp-bu"><form onSubmit={va}><label><span>Buscar en el Discord de</span><select value={sv} onChange={(e) => { setSv(e.target.value); setSt(null); }}>{svs.map((s) => <option key={s} value={s}>{siglaDe(s)}</option>)}</select></label>
      <label className="g"><span>Empieza por</span><input type="search" value={q} maxLength={32} onChange={(e) => setQ(e.target.value)} /></label><Bt k="v" type="submit" disabled={!!(st && st.espera)}>Buscar</Bt></form>
    {!st ? null : st.espera ? <p role="status">Buscando</p> : st.mal ? <p role="status">{st.mal}</p> : st.xs.length ? <ul className="dp-ha">{st.xs.map((x) => <li key={x.id}><button type="button" onClick={() => abre({ id: x.id, k: x.k || '', n: x.nombre, raw: x.nombre })}>{x.av ? <img src={x.av} alt="" width="44" height="44" loading="lazy" /> : <Ini n={x.nombre} z={44} />}<span><b>{x.nombre}</b>{x.usuario}{x.k ? ', en la Liga es ' + D.liga.nombreDe(x.k) : ''}</span></button></li>)}</ul>
      : <p role="status">Nadie empieza por «{q.trim()}» en {siglaDe(sv)}. Prueba con las primeras letras.</p>}</div>
  );
}

function EnDiscord({ D, g, st, otra, sv, abre }) {
  const j = st.j, [bus, setBus] = useState(false);
  useEffect(() => setBus(false), [g.id, g.k, g.n]);
  if (st.espera) return <section className="dp-d"><h3>En Discord</h3><p role="status">Preguntándole a Discord</p></section>;
  if (st.mal) return <section className="dp-d"><h3>En Discord</h3><p role="status">{st.mal} <Bt k="tx" onClick={otra}>Probar de nuevo</Bt></p></section>;
  const hay = j && !j.sin && !j.no_existe && j.usuario, xs = (j && j.sv) || [], aqui = sv && xs.some((x) => x.sv === sv);
  return (
    <section className="dp-d"><h3>En Discord</h3>
      {hay ? <><div className="dp-u">{j.av ? <img src={j.av} alt={'Su foto de Discord'} width="92" height="92" /> : <Ini n={j.nombre || j.usuario} z={92} />}<div><b className="gr">{j.nombre || j.usuario}</b><span>@{j.usuario}</span>{j.creada ? <span>Cuenta creada en {mesDe(j.creada)}</span> : null}</div></div>
        {j.k && g.k && j.k !== g.k ? <p className="dp-oj">En la Liga, esta cuenta es de {D.liga.nombreDe(j.k)}.</p> : null}
        {sv && !aqui ? <p className="dp-oj">{j.mal ? 'No sale en ' + siglaDe(sv) + ', pero no todos los servidores contestaron.' : 'No está en el Discord de ' + siglaDe(sv) + ', donde fue esto.'}</p> : null}
        {xs.length ? <><h4>Está en {pl(xs.length, 'servidor nuestro', 'servidores nuestros')}</h4><ul className="dp-sl">{[...xs].sort((a, b) => (b.sv === sv) - (a.sv === sv)).map((x) => <li key={x.sv} className={x.sv === sv ? 'aq' : undefined}><Lo sv={x.sv} z={40} /><div><b>{x.n || j.nombre || j.usuario}</b><span>{siglaDe(x.sv)}{x.n ? '' : ', sin apodo'}{x.desde ? ', desde ' + mesDe(x.desde) : ''}</span></div>{x.av ? <img src={x.av} alt={'Su foto en ' + siglaDe(x.sv)} width="40" height="40" loading="lazy" /> : null}</li>)}</ul></> : <p>No está en ninguno de nuestros servidores.</p>}
        {j.mal && (!sv || aqui) ? <p>{pl(j.mal, 'servidor no contestó', 'servidores no contestaron')}. <Bt k="tx" onClick={() => { YA.clear(); otra(); }}>Probar de nuevo</Bt></p> : null}</>
        : <p>{j && j.no_existe ? 'Discord ya no conoce esa cuenta: puede que la hayan borrado.' : g.k ? 'La Liga no tiene su cuenta de Discord, así que no sé cuál es.' : 'Ese nombre viene escrito en la llave, sin su cuenta.'}</p>}
      {hay && !bus ? <Bt k="tx" onClick={() => setBus(true)}>Buscar otra cuenta parecida</Bt> : <Buscar key={g.id + g.k + g.n} D={D} n={g.raw || g.n} sv0={sv} abre={abre} />}
    </section>
  );
}

export default function Persona({ D, k: g0, o = {}, cerrar }) {
  usarCss('n-dash-persona', css);
  const { liga } = D, pri = typeof g0 === 'string' ? { k: g0, n: liga.nombreDe(g0), id: '' } : g0, puede = ['decidir', 'reportes', 'reportes_cerrar'].some((p) => D.ve(p));
  const [g, setG] = useState(pri), [ant, setAnt] = useState([]), r = useRef(null), con = (o.con || []).filter((x) => x.k || x.n);
  const [st, otra] = useCuenta(g, puede), k = g.k || (g.id && st.j && st.j.k) || '';
  const f = liga.quienK(k) || { k, n: g.n || k }, enLiga = !!liga.quienK(k), P = usePerfiles(), per = (P && P.p && P.p[k]) || null, pa = usePaseDe(k), ex = usePerfilExtra(k), fo = (useFondos() || {})[k], ix = useIndice(true);
  useEffect(() => { const d = r.current, a = document.activeElement; if (d && !d.open) d.showModal(); return () => { if (a && a.focus) a.focus({ preventScroll: true }); }; }, []);
  useEffect(() => { if (r.current) r.current.scrollTop = 0; }, [g]);
  const abre = (x) => { setAnt(ant.concat(g)); setG(x); }, pasa = (x) => { setAnt([]); setG(x); };
  const fondo = urlDe(fondoEn(fo, 'perfil', { cc: f.cc, sv: f.sv })) || escenaDe(f.sv || o.sv) || escena(liga, 'escena'), crew = enLiga && liga.crewDe ? liga.crewDe(f) : null, cn = limpio((crew && crew.crew) || f.crew || '');
  const akas = useMemo(() => akasDe(liga, k), [liga, k]), carta = (f.c || []).includes('temporada') ? liga.cartaUrl(k, 'temporada', true) : '', nom = limpio(g.k ? f.n : g.n || f.n);
  const ev = per && (per.ev || []).length ? per.ev.map((x) => { const e = (P.e || {})[x[0]] || []; return { n: x[0], t: limpio(e[0]).replace(/^\(sin t[ií]tulo\).*$/i, '') || 'Llave sin título', sv: e[1], d: String(e[2] || '').slice(0, 10), p: puesto(x[1]) }; })
    : eventosDe(ix, g.raw || g.n).map((x) => ({ n: x.n, t: x.nombre, sv: x.sv, d: String(x.dia).slice(0, 10), p: '' }));
  const evs = ev.sort((a, b) => b.d.localeCompare(a.d)).slice(0, 5);
  const riv = useMemo(() => { const m = {}; ((per && per.du) || []).forEach(([, n, w]) => { const y = m[n] = m[n] || { n, t: 0, g: 0 }; y.t += 1; y.g += w ? 1 : 0; }); return Object.values(m).sort((a, b) => b.t - a.t).slice(0, 4); }, [per]);
  // quién más de la Liga se escribe parecido: para abrirlo y comparar, no para dar una respuesta
  const par = useMemo(() => { const q = llano(g.raw || g.n); return q.length < 3 ? [] : todaLaGente(liga).filter((x) => { const y = llano(x.n); return x.k !== k && y.length > 2 && (y.includes(q) || q.includes(y)); }).sort((a, b) => Math.abs(llano(a.n).length - q.length) - Math.abs(llano(b.n).length - q.length)).slice(0, 5); }, [g, k, liga, P]); // eslint-disable-line react-hooks/exhaustive-deps
  const N = [akas.length ? ['También lo escriben', akas.slice(0, 8).join(', ') + (akas.length > 8 ? ' y ' + (akas.length - 8) + ' más' : '')] : null, g.an ? ['Se anota', g.an] : null].filter(Boolean), url = (ruta) => enlace('#/' + ruta);
  const caraDc = !enLiga && st.j && st.j.av;
  return (
    <dialog ref={r} className="dp" aria-label={'Quién es ' + nom} onClose={cerrar} onClick={(e) => { if (e.target === r.current) r.current.close(); }}>
      <div className="dp-h"><img className="dp-f" src={fondo} alt="" style={{ objectPosition: posDe(fo) || undefined }} />
        <div className="dp-b">{ant.length ? <Bt k="n" onClick={() => { setG(ant[ant.length - 1]); setAnt(ant.slice(0, -1)); }}>Volver a {limpio(ant[ant.length - 1].n)}</Bt> : con.length > 1 ? <div className="dp-t" role="group" aria-label="Las personas de este caso">{con.map((x) => <button key={x.id + x.k + x.n} type="button" aria-pressed={x === g} onClick={() => pasa(x)}><Ini k={x.k} n={x.n} z={32} /><span>{x.n}</span></button>)}</div> : <b className="dp-c">{g.et || 'Quién es'}</b>}
          <button type="button" className="dp-x" aria-label="Cerrar" onClick={() => r.current.close()}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.6" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" /></svg></button></div>
        <div className="dp-q">{caraDc ? <img className="dp-ca2" src={st.j.av} alt="" /> : <Ini k={k} n={nom} z={112} />}<div>
          {enLiga ? <p className="dp-ch">{f.pos ? <mark>{f.pos}.º de la Temporada</mark> : <mark>Fuera de la tabla</mark>}{f.cc ? <span><Bandera cc={f.cc} />{nombrePais(f.cc)}</span> : <span>Sin país</span>}{f.rg ? <i style={{ background: liga.colorRg(f.rg) }}>Rango {f.rg}</i> : null}{pa && pa.premium ? <i className="pr">Premium</i> : null}</p> : <p className="dp-ch"><mark className="no">No está en la Liga con este nombre</mark></p>}
          <h2 className={cls('gr', nom.length > 12 && 'l')} style={pa && pa.color ? { color: pa.color } : undefined}>{nom}</h2>
          {ex && ex.fr ? <p className="dp-fr">«{ex.fr}»</p> : null}
          {enLiga ? <p className="dp-sv">{f.sv ? <span><Lo sv={f.sv} z={28} />{siglaDe(f.sv)}</span> : null}{cn ? <span>{cn}</span> : null}{f.ev ? <span>{pl(f.ev, 'evento', 'eventos')}</span> : null}{f.pts ? <span>{num(f.pts)} puntos</span> : null}</p> : null}</div>
          {carta ? <img className="dp-ta" src={carta} alt="Su tarjeta de Temporada" /> : null}</div></div>
      <div className="dp-g">
        {puede ? <EnDiscord D={D} g={g} st={st} otra={otra} sv={o.sv} abre={abre} /> : <section className="dp-d"><h3>En Discord</h3><p>Tu rol no puede ver las cuentas.</p></section>}
        <section><h3>En la Liga</h3>
          {N.length ? <dl>{N.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl> : null}
          <h4>Lo último que compitió</h4>{evs.length ? <ul className="dp-li">{evs.map((x, i) => <li key={x.n + '-' + i}><a href={url('llave/' + x.n)} target="_blank" rel="noopener noreferrer">{x.t}</a><span>{[x.p, siglaDe(x.sv), x.d ? elDia(x.d) : ''].filter(Boolean).join(', ')}</span></li>)}</ul> : <p>{!P || ix === undefined ? 'Trayendo sus eventos' : 'Nada en esta temporada con este nombre.'}</p>}
          {riv.length ? <><h4>Contra quién más</h4><ul className="dp-li">{riv.map((x) => <li key={x.n}><b>{limpio(x.n)}</b><span>{pl(x.t, 'vez', 'veces')}, ganó {x.g}</span></li>)}</ul></> : null}
          {par.length ? <><h4>Se escriben parecido</h4><div className="dp-ge">{par.map((x) => <button key={x.k} type="button" onClick={() => abre({ k: x.k, n: limpio(x.n), raw: x.n, id: '' })}><Ini k={x.k} n={x.n} z={32} /><span>{limpio(x.n)}</span></button>)}</div></> : null}
        </section>
      </div>
      <div className="dp-p">{enLiga ? <a className="sf-b v" href={url('r/' + encodeURIComponent(k))} target="_blank" rel="noopener noreferrer">Abrir su perfil</a> : null}{g.id ? <a className={cls('sf-b', enLiga ? 'f' : 'v')} href={'https://discord.com/users/' + g.id} target="_blank" rel="noopener noreferrer">Abrirlo en Discord</a> : null}
        {o.ficha && enLiga ? <Bt k="f" onClick={() => { r.current.close(); o.ficha(k); }}>Su ficha</Bt> : null}<Bt k="f vu" onClick={() => r.current.close()}>{con.length ? 'Volver al caso' : 'Cerrar'}</Bt></div>
    </dialog>
  );
}
