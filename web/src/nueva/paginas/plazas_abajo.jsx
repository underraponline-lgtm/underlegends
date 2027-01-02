// Lo de debajo del mapa de Plazas: «Lo que viene» (la pared de afiches), «Fechas de los pros», «Las plazas del mes»,
// «El cartel» y «¿Falta tu plaza?» con lo de Premium.
//
// ⚠️ Los dos formularios piden lo mismo que la página de hoy y van a la misma ruta (`POST /api/plazas/enviar`); lo
// que mandaste sale de `/api/plazas/mis-envios` y el aviso de Premium de `/api/plazas/aviso`. Lo escrito se guarda en
// la pestaña mientras lo escribes: si sales a entrar con tu cuenta y vuelves, sigue ahí.
// ⚠️ Sin dato no hay sección: sin fechas anunciadas, sin pros o sin plazas del mes, esa parte no se dibuja.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { PAIS, limpio } from '../../liga.js';
import { Cara, Foto, escena, useLiga } from '../piezas.jsx';
import { Afiche, Ba, Bt, Cabe, Dia, Logo, TIPO, W, agendar, cercaTx, compartir, horaDe, igUrl, km, mayus, nomPais, plural, quieto, seguidores, urlMapa } from './plazas_util.jsx';
import { trasLetras } from '../medida.js';
import { entrar } from '../entrar.js';
import { Dice } from '../pide_entrar.jsx';

const Flecha = ({ izq }) => <i className={'pl-fle' + (izq ? ' iz' : '')} />;

/** Lo que viene: un afiche por fecha anunciada, y abajo el detalle de la que tocas */
export function LoQueViene({ liga, M, r2, dice, appM, verPlaza, hayYo, voy }) {
  const [ord, setOrd] = useState('k');
  const [sel, setSel] = useState('');
  const tira = useRef(null);
  const [tope, setTope] = useState([true, false]);
  const cerca = ord === 'k' && hayYo;
  const EL = useMemo(() => {
    const L = M.EV.slice();
    if (cerca) L.sort((a, b) => Math.round((a.p.km || 0) / 40) - Math.round((b.p.km || 0) / 40) || a.f.localeCompare(b.f));
    return L;
  }, [M, cerca]);
  const medir = () => { const x = tira.current; if (x) setTope([x.scrollLeft < 8, x.scrollLeft > x.scrollWidth - x.clientWidth - 8]); };
  useEffect(() => { if (tira.current) tira.current.scrollLeft = 0; medir(); }, [EL]);
  if (!EL.length) return null;
  const e = EL.find((x) => x.id === sel) || EL[0], p = e.p, F = M.F, ho = horaDe(liga, e.h);
  const pasa = (s) => {
    const x = tira.current;
    if (!x || !x.children[0]) return;
    const a = x.children[1] ? x.children[1].offsetLeft - x.children[0].offsetLeft : 200;
    x.scrollBy({ left: s * Math.max(a, Math.floor(x.clientWidth / a) * a), behavior: quieto() ? 'auto' : 'smooth' });
  };
  return (
    <section className="pl-vi" id="pl-fechas" aria-labelledby="plvi1"><div className="an">
      <div className="pl-ti">
        <h2 className="gr" id="plvi1">Lo que viene</h2>
        <p>{plural(EL.length, 'fecha anunciada', 'fechas anunciadas')}. Toca un afiche y mira cuándo y dónde.</p>
        <div className="pl-or" role="group" aria-label="Ordenar las fechas">
          <button type="button" aria-pressed={cerca} onClick={() => { if (!hayYo) { dice('Escribe tu ciudad arriba y las ordenamos por cercanía'); return; } setOrd('k'); }}>Más cerca</button>
          <button type="button" aria-pressed={!cerca} onClick={() => setOrd('f')}>Más pronto</button>
        </div>
        <div className="pl-fl">
          <button type="button" aria-label="Afiches anteriores" disabled={tope[0]} onClick={() => pasa(-1)}><Flecha izq /></button>
          <button type="button" aria-label="Afiches siguientes" disabled={tope[1]} onClick={() => pasa(1)}><Flecha /></button>
        </div>
      </div>
      <ol className="pl-ri" ref={tira} tabIndex={-1} onScroll={medir}>
        {EL.map((x) => (
          <li key={x.id}><button type="button" aria-pressed={x === e} onClick={() => setSel(x.id)}>
            <span className="pl-ri1"><Afiche e={x} p={x.p} t={128} r2={r2} M={M} /></span>
            <b>{mayus(F.corta(x.f))}</b><span className="pl-ri2">{x.p.n}</span><span className="pl-ri3"><Ba cc={x.p.cc} />{x.p.ci}</span>
          </button></li>
        ))}
      </ol>
      <div className="pl-de" aria-live="polite">
        <Dia M={M} e={e} />
        <div className="pl-d3"><Cabe max={(W.innerWidth || 1200) < 900 ? 40 : 46} min={16}>{p.n}</Cabe><p><Ba cc={p.cc} />{p.ci}, {nomPais(p.cc)}{p.km == null ? '' : ', ' + cercaTx(p.km)}</p></div>
        <div className="pl-d4"><b>{F.en(e.f)}{ho ? ', ' + ho : ''}</b><span>{ho ? 'Hora de ' + p.ci : 'Sin hora en el anuncio'}. {e.l || 'El lugar lo dicen por Instagram'}.</span></div>
        <div className={'pl-d5' + (voy ? '' : ' sv')}>
          {voy ? <Bt className={voy.voy(e) ? 'hecho' : ''} aria-pressed={voy.voy(e)} onClick={() => voy.toca(e)}>{voy.voy(e) ? 'Vas' : 'Voy'}</Bt> : null}
          {voy ? <button type="button" className="lk" onClick={() => verPlaza(p)}>Verla en el mapa</button> : <Bt onClick={() => verPlaza(p)}>Verla en el mapa</Bt>}
          {e.l ? <a className="lk" href={urlMapa(appM, p, e.l)} target="_blank" rel="noopener noreferrer">Cómo llegar</a>
            : <a className="lk" href={igUrl(p.ig)} target="_blank" rel="noopener noreferrer">Preguntar el lugar</a>}
          <button type="button" className="lk" onClick={() => { agendar(e); dice('Se agrega a tu calendario, con aviso dos horas antes'); }}>Agendar</button>
          {e.k ? <a className="lk" href={e.k} target="_blank" rel="noopener noreferrer">El anuncio</a> : null}
          <button type="button" className="lk" onClick={() => compartir(M, p, e).then((t) => { if (t) dice(t); })}>Compartir</button>
        </div>
      </div>
    </div></section>
  );
}

/** «No vayas solo»: seis de la Liga del país que miras; si son menos de tres, se completa con los primeros de los demás */
export function Gente({ liga, cc, ir }) {
  const L = useMemo(() => {
    const yo = (liga.yo && liga.yo.k) || '';
    const T = (liga.d.tabla || []).filter((f) => f && f.n && f.pts && f.k !== yo && liga.avUrl(f.k, 128)).sort((a, b) => b.pts - a.pts);
    const de = T.filter((f) => String(f.cc || '').toLowerCase() === cc).slice(0, 6);
    if (de.length > 2) return [de, true];
    const v = new Set([cc]), otros = [];
    T.forEach((f) => { const c = String(f.cc || '').toLowerCase(); if (c && !v.has(c)) { v.add(c); otros.push(f); } });
    return [de.concat(otros).slice(0, 6), false];
  }, [liga, cc]);
  const [G, suyos] = L;
  if (!G.length) return null;
  return (
    <section className="pl-gen" aria-labelledby="plge1"><div className="an">
      <div><h2 className="gr" id="plge1">No vayas solo</h2><p>{suyos ? 'Raperos de ' + nomPais(cc) + ' que ya compiten en la Liga. Escríbele a uno y vayan juntos.' : 'Raperos que ya compiten en la Liga. Escríbele a uno y vayan juntos.'}</p></div>
      <ul>{G.map((f) => <li key={f.k}><button type="button" onClick={() => ir('r/' + encodeURIComponent(f.k))}><Cara k={f.k} n={f.n} t={72} className="pl-ca1" /><b>{limpio(f.n)}</b></button></li>)}</ul>
      <Bt k onClick={() => ir('ranking')}>Ver más raperos</Bt>
    </div></section>
  );
}

/** Las ligas y los torneos oficiales, por circuito, con la próxima fecha de cada uno */
export function Pros({ liga, M, r2, ESC, raiz, dice, verCiudad, proponer }) {
  const [sel, setSel] = useState('');
  const lista = useRef(null);
  if (!M.POO.length) return null;
  const p = M.POO.find((x) => x.ig === sel) || M.POO[0], e = p.ev[0], F = M.F, ho = e && horaDe(liga, e.h);
  const c = M.CI[p.cc + '|' + p.ci], nx = M.EP[0];
  const circuitos = M.CIR.map((x, i) => [x, i]).filter(([, i]) => M.POO.some((q) => q.cir === i));
  const irA = (i) => {
    const q = M.POO.find((x) => x.cir === i);
    setSel(q.ig);
    const l = lista.current, b = l && l.querySelector('[data-po="' + q.ig + '"]');
    if (b) l.scrollTop = b.parentNode.offsetTop;
  };
  return (
    <section className="pl-pro" id="pl-pros" ref={raiz} aria-labelledby="plpro1"><div className="an">
      <div className="pl-pl">
        <h2 className="gr" id="plpro1">Fechas de los&nbsp;pros</h2>
        <p>Las ligas y los torneos oficiales del rap en español, cada uno en su ciudad.</p>
        {circuitos.length > 1 ? (
          <div className="pl-ci" role="group" aria-label="Ir a un circuito">
            {circuitos.map(([x, i]) => <button type="button" key={x[0]} aria-pressed={p.cir === i} onClick={() => irA(i)}>{x[0]}</button>)}
          </div>
        ) : null}
        <p className="pl-cx">{(M.CIR[p.cir] || M.CIR[3])[2]}</p>
        <ul className="pl-li" ref={lista} tabIndex={0} aria-label="Ligas y torneos oficiales">
          {M.POO.map((q) => (
            <li key={q.ig}><button type="button" data-po={q.ig} aria-pressed={q === p} onClick={() => setSel(q.ig)}>
              <Logo p={q} t={52} r2={r2} /><span><b className="gr">{q.n}</b>{q.ci}</span><em>{q.ev[0] ? mayus(F.corta(q.ev[0].f)) : 'Sin fecha'}</em>
            </button></li>
          ))}
        </ul>
      </div>
      <div className="pl-pd" aria-live="polite">
        {ESC.pros ? <Foto key={p.cir} className="pl-pf" src={ESC.pros.replace('ev-FMS', 'ev-' + (['FMS', 'FRE', 'CEU', 'URB'][p.cir] || 'URB'))} /> : <span className="pl-pf" />}
        <div className="pl-pc"><Logo p={p} t={128} r2={r2} lazy={false} /><div><Cabe max={(W.innerWidth || 1200) < 900 ? 44 : 60} min={24}>{p.n}</Cabe><p><Ba cc={p.cc} />{p.ci}, {nomPais(p.cc)}</p></div></div>
        <div className="pl-cu">
          <Dia M={M} e={e} />
          {e ? <div><b>{F.en(e.f)}{ho ? ', ' + ho : ''}</b><span>{ho ? 'Hora de ' + p.ci + '. ' : ''}{e.l}</span></div>
            : <div><b>Sin fecha anunciada</b><span>{p.ul ? 'Publicó ' + F.hace(p.ul) + '. ' : ''}Apenas anuncie, sale aquí.{nx ? ' La próxima de los pros: ' + nx.p.n + ', ' + F.corta(nx.f).toLowerCase() + '.' : ''}</span></div>}
        </div>
        <p className="pl-px">{p.seg ? seguidores(p.seg) + ' seguidores. ' : ''}{c && c.ps.length ? 'En ' + p.ci + ' también hay ' + plural(c.ps.length, 'plaza', 'plazas') + ' donde puedes ir a rapear.'
          : 'En ' + p.ci + ' no tenemos plazas todavía. ¿Conoces una? Mándala más abajo.'}</p>
        <div className="pl-ac">
          <Bt href={(e && e.k) || igUrl(p.ig)}>{e && e.k ? 'El anuncio' : 'Su Instagram'}</Bt>
          {c && c.ps.length ? <button type="button" className="lk" onClick={() => verCiudad(c)}>Plazas en {p.ci}</button>
            : <button type="button" className="lk" onClick={() => proponer({ ciudad: p.ci, cc: p.cc })}>Mandar una plaza</button>}
          {e ? <button type="button" className="lk" onClick={() => { agendar(e); dice('Se agrega a tu calendario, con aviso dos horas antes'); }}>Agendar</button> : null}
        </div>
      </div>
    </div></section>
  );
}

const COL_MES = ['#29b298', '#ffd84d', '#f6f6f6', '#e41373', '#137a64'];
/** Las cinco con más movimiento en treinta días */
export function DelMes({ M, r2, verPlaza }) {
  if (!M.mes.length) return null;
  const chico = (W.innerWidth || 1200) < 900;
  return (
    <section className="pl-mes" aria-labelledby="plmes1"><div className="an">
      <div className="pl-ti"><h2 className="gr" id="plmes1">Las plazas del mes</h2>
        <p>Las {M.mes.length === 5 ? 'cinco ' : ''}con más movimiento en treinta días: fechas, campeones y publicaciones juntas. Toca una y la ves en el mapa.</p></div>
      <ol>
        {M.mes.map(({ p, f, c, s }, n) => (
          <li key={p.ig}><button type="button" style={{ backgroundColor: COL_MES[n], color: n > 2 ? '#fff' : '#030304' }} onClick={() => verPlaza(p)}>
            <em className="gr">{n + 1}</em><Logo p={p} t={n ? 96 : chico ? 130 : 230} r2={r2} />
            <Cabe como="b" suelto max={n ? 34 : 58} min={18}>{p.n}</Cabe>
            <span><Ba cc={p.cc} />{p.ci}</span>
            <span>{[f && plural(f, 'fecha', 'fechas'), c && plural(c, 'campeón', 'campeones'), s && plural(s, 'publicación', 'publicaciones')].filter(Boolean).join(', ')}</span>
          </button></li>
        ))}
      </ol>
    </div></section>
  );
}

const MAX_CARTEL = 90;
/** El cartel: todas las plazas que puedes ver, por páginas. Empieza por un país y sigue con los vecinos */
export function Cartel({ M, r2, verPlaza, paisDe }) {
  const [cp, setCp] = useState('');
  const [pilas, setPilas] = useState([0]);     // dónde empieza cada página que ya pasaste
  const [corte, setCorte] = useState(null);    // cuántas piezas entran en esta página (null: midiendo)
  const [sel, setSel] = useState('');
  const [vez, setVez] = useState(0);
  const caja = useRef(null);
  const paises = useMemo(() => M.PAO.filter((cc) => M.CL.some((c) => c.cc === cc && c.ps.length)), [M]);
  const CP = paises.includes(cp) ? cp : paises.includes(paisDe) ? paisDe : paises[0] || '';
  const CS = useMemo(() => {
    const cen = {};
    paises.forEach((cc) => { const L = M.PL.filter((p) => p.cc === cc); cen[cc] = { lat: L.reduce((a, p) => a + p.lat, 0) / L.length, lng: L.reduce((a, p) => a + p.lng, 0) / L.length }; });
    const o = [];
    paises.slice().sort((a, b) => km(cen[CP], cen[a]) - km(cen[CP], cen[b])).forEach((cc) => M.CL.filter((c) => c.cc === cc && c.ps.length)
      .sort((a, b) => b.ps.length - a.ps.length || a.ci.localeCompare(b.ci, 'es')).forEach((c) => { o.push({ c }); c.ps.forEach((p) => o.push({ p, c })); }));
    return o;
  }, [M, paises, CP]);
  const ini = pilas[pilas.length - 1];
  useEffect(() => { setPilas([0]); setCorte(null); setSel(''); }, [CS]);
  // al cambiar el ancho o llegar las fuentes, se mide de nuevo desde el principio
  useEffect(() => {
    let t = 0, ant = W.innerWidth;
    const otra = () => { setPilas([0]); setCorte(null); setVez((n) => n + 1); };
    const no = trasLetras(otra);
    const f = () => { if (W.innerWidth === ant) return; ant = W.innerWidth; clearTimeout(t); t = setTimeout(otra, 220); };
    W.addEventListener('resize', f);
    return () => { no(); clearTimeout(t); W.removeEventListener('resize', f); };
  }, []);
  // la página: si empieza a mitad de una ciudad, lleva primero su rótulo
  const piezas = useMemo(() => {
    const L = CS.slice(ini, ini + MAX_CARTEL);
    return L[0] && L[0].p ? [{ c: L[0].c, extra: true }].concat(L) : L;
  }, [CS, ini]);
  useLayoutEffect(() => {
    const B = caja.current;
    if (!B || corte !== null) return;
    const fondo = B.offsetTop + B.clientHeight - 4, H = Array.from(B.children);
    let n = H.length;
    for (let i = 1; i < H.length; i += 1) { if (H[i].offsetTop + H[i].offsetHeight > fondo) { n = i; break; } }
    while (n > 1 && !piezas[n - 1].p) n -= 1;      // una página no termina en el rótulo de una ciudad
    setCorte(Math.max(1, n));
  }, [corte, piezas, vez]);
  if (!CS.length) return null;
  const vistas = corte === null ? piezas : piezas.slice(0, corte);
  const enPagina = vistas.filter((x) => x.p);
  const fin = ini + vistas.filter((x) => !x.extra).length;
  const p = (enPagina.find((x) => x.p.ig === sel) || enPagina[0] || {}).p;
  const e = p && M.prox(p), F = M.F;
  const ccs = Array.from(new Set(enPagina.map((x) => x.p.cc))), nom = ccs.map(nomPais);
  const cuenta = !enPagina.length ? '' : ccs.length === 1 ? 'Aquí ves ' + enPagina.length + ' de las ' + M.PL.filter((x) => x.cc === ccs[0]).length + ' de ' + nom[0] + '.'
    : 'Aquí ves ' + enPagina.length + ' de las ' + M.PL.length + ': ' + (nom.length > 3 ? nom.slice(0, 2).join(', ') + ' y otros' : nom.slice(0, -1).join(', ') + ' y ' + nom[nom.length - 1]) + '.';
  return (
    <section className="pl-ca" id="pl-cartel" aria-labelledby="plca1"><div className="an">
      <div className="pl-ti">
        <h2 className="gr" id="plca1">El cartel</h2>
        <p>Todas las plazas, ligas y colectivos. El nombre es más grande cuanta más gente los sigue.</p>
        <div className="pl-cs"><label htmlFor="plcp">Empieza por</label>
          <select id="plcp" value={CP} onChange={(ev) => setCp(ev.target.value)}>
            {paises.slice().sort((a, b) => nomPais(a).localeCompare(nomPais(b), 'es')).map((cc) => <option key={cc} value={cc}>{nomPais(cc)}</option>)}
          </select></div>
        <div className="pl-fl">
          <button type="button" aria-label="Página anterior del cartel" disabled={pilas.length < 2} onClick={() => { setPilas(pilas.slice(0, -1)); setCorte(null); setSel(''); }}><Flecha izq /></button>
          <button type="button" aria-label="Página siguiente del cartel" disabled={corte === null || fin >= CS.length} onClick={() => { setPilas(pilas.concat(fin)); setCorte(null); setSel(''); }}><Flecha /></button>
        </div>
      </div>
      <div className="pl-cf" aria-live="polite">
        {p ? (
          <>
            <Logo p={p} t={76} r2={r2} />
            <div><Cabe max={(W.innerWidth || 1200) < 900 ? 32 : 42} min={18}>{p.n}</Cabe>
              <p><Ba cc={p.cc} />{p.ci}. {TIPO[p.t] || 'Plaza'}{p.seg ? ', ' + seguidores(p.seg) + ' seguidores' : ''}. {e ? 'Próxima: ' + F.corta(e.f).toLowerCase() + '.' : 'Sin fecha anunciada.'}</p></div>
            <Bt onClick={() => verPlaza(p)}>Verla en el mapa</Bt>
          </>
        ) : null}
      </div>
      <div className="pl-ln" ref={caja} style={corte === null ? { alignContent: 'flex-start' } : undefined}>
        {vistas.map((x, i) => {
          if (!x.p) return <span className="pl-lc" key={'c' + x.c.k + i}><Ba cc={x.c.cc} />{x.c.ci}</span>;
          const q = x.p, f = M.prox(q);
          return (
            <button type="button" key={q.ig} className={'gr t' + (q.seg >= 2e4 ? 1 : q.seg >= 5e3 ? 2 : q.seg >= 1500 ? 3 : 4)} aria-pressed={q === p} onClick={() => setSel(q.ig)}>
              {q.n}{f && F.dif(f.f) <= 14 ? <u>{F.corta(f.f)}</u> : null}
            </button>
          );
        })}
      </div>
      <p className="pl-cn">{cuenta}{M.tapadas ? ' Hay ' + M.tapadas + ' más que se ven con Premium.' : ''}</p>
    </div></section>
  );
}

const PAISES_LIGA = ['ar', 'bo', 'cl', 'co', 'cr', 'cu', 'do', 'ec', 'es', 'gt', 'hn', 'mx', 'ni', 'pa', 'pe', 'pr', 'py', 'sv', 'us', 'uy', 've'].filter((c) => PAIS[c]);
const QUE = ['plaza', 'liga', 'colectivo', 'torneo', 'productora'];
const ERR_ENVIO = { tope: 'Ya mandaste cinco hoy. Vuelve mañana.', cuenta: 'Esa cuenta de Instagram no parece válida.', pais: 'Elige un país de la lista.',
  ciudad: 'Escribe la ciudad.', link: 'Pega el enlace de la publicación, instagram.com/p/…' };
const BORRADOR = 'lg:borrador:plaza';
const VACIO = { ig: '', cc: '', ciudad: '', que: 'plaza', nombre: '', plaza: '', link: '' };
const leerBorrador = () => { try { const x = JSON.parse(sessionStorage.getItem(BORRADOR) || 'null'); return x && typeof x === 'object' ? x : null; } catch (e) { return null; } };
const pedir = (ruta, cuerpo) => fetch('/api/plazas/' + ruta, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo || {}) })
  .then((r) => r.json().catch(() => ({})).then((d) => Object.assign({}, d, { st: r.status }))).catch(() => ({ st: 0, error: 'red' }));

/** «¿Falta tu plaza?»: mandar una plaza o una fecha, lo que ya mandaste y lo que suma Premium */
export function Falta({ M, cuenta, pre, geo, ir }) {
  const liga = useLiga();
  const b0 = useMemo(leerBorrador, []);
  const [modo, setModo] = useState((b0 && b0.modo) || 'plaza');
  const [f, setF] = useState(() => Object.assign({}, VACIO, (b0 && b0.f) || {}));
  const [msg, setMsg] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [mis, setMis] = useState(null);
  const [st, setSt] = useState(null);           // {premium, on} del aviso, o null mientras no se sabe
  const [stMsg, setStMsg] = useState('');
  const raiz = useRef(null), form = useRef(null);
  const con = !!(cuenta && cuenta.id);
  const verMis = () => pedir('mis-envios').then((d) => { if (d && d.ok && Array.isArray(d.envios)) setMis(d.envios); });
  useEffect(() => {
    if (!con) { setMis(null); setSt(null); return; }
    verMis();
    pedir('aviso', { accion: 'ver' }).then((d) => { if (d && d.st === 200 && !d.error) setSt({ premium: !!d.premium, on: !!d.on }); });
  }, [con]); // eslint-disable-line react-hooks/exhaustive-deps
  // lo escrito se queda en la pestaña
  useEffect(() => { try { sessionStorage.setItem(BORRADOR, JSON.stringify({ modo, f })); } catch (e) { /* sin guardar */ } }, [modo, f]);
  // «Proponer una» y «Mandar su fecha», desde otras partes de la página
  useEffect(() => {
    if (!pre.n) return;
    setModo(pre.modo); setMsg('');
    setF((x) => (pre.modo === 'fecha' ? Object.assign({}, x, { plaza: pre.plaza || '' }) : Object.assign({}, x, { ciudad: pre.ciudad || x.ciudad, cc: PAISES_LIGA.includes(pre.cc) ? pre.cc : x.cc })));
    if (raiz.current) raiz.current.scrollIntoView({ block: 'start', behavior: quieto() ? 'auto' : 'smooth' });
  }, [pre.n]); // eslint-disable-line react-hooks/exhaustive-deps
  const pon = (k) => (ev) => setF(Object.assign({}, f, { [k]: ev.target.value }));
  const mal = (t, campo) => { setMsg(t); const x = form.current && form.current.elements[campo]; if (x) x.focus({ preventScroll: true }); };
  const mandar = (ev) => {
    ev.preventDefault();
    let cuerpo;
    if (modo === 'plaza') {
      const g = f.ig.trim().replace(/^.*instagram\.com\//, '').replace(/[@/]/g, '');
      if (!/^[\w.]{2,30}$/.test(g)) return mal('Escribe su cuenta de Instagram, como @laplazadetubarrio.', 'ig');
      if (!f.ciudad.trim()) return mal('Escribe la ciudad.', 'ciudad');
      if (!f.cc) return mal('Elige el país.', 'cc');
      const ya = M.PL.find((p) => p.ig.toLowerCase() === g.toLowerCase());
      if (ya) return mal(ya.n + ' ya está en el mapa, en ' + ya.ci + '.', 'ig');
      cuerpo = { tipo: 'plaza', ig: f.ig, cc: f.cc, ciudad: f.ciudad, que: f.que, nombre: f.nombre };
    } else {
      if (!f.plaza) return mal('Elige la plaza.', 'plaza');
      if (!/instagram\.com\/(p|reel)\/[\w-]+/.test(f.link)) return mal('Pega el enlace de la publicación, instagram.com/p/…', 'link');
      cuerpo = { tipo: 'fecha', ig: f.plaza, link: f.link };
    }
    if (!con) { entrar(); return undefined; }
    setOcupado(true); setMsg('');
    return pedir('enviar', cuerpo).then((d) => {
      setOcupado(false);
      if (d && d.ok) {
        setMsg(d.ya ? 'Ya la tenemos en la fila. La revisamos esta madrugada.' : 'Gracias. La revisamos esta madrugada y te avisamos en la campana.');
        setF(Object.assign({}, f, { ig: '', ciudad: '', nombre: '', link: '' }));
        verMis();
      } else if (d.st === 401 || d.error === 'sin_sesion') setMsg('Entra con tu cuenta para mandarla. Lo que escribiste sigue aquí.');
      else setMsg(ERR_ENVIO[d.error] || 'No se pudo mandar. Lo que escribiste sigue aquí: prueba de nuevo.');
    });
  };
  const aviso = (si) => {
    if (si && !geo) { setStMsg('Primero dinos dónde estás: toca «Usar mi ubicación», arriba.'); return; }
    setOcupado(true); setStMsg('');
    pedir('aviso', si ? { accion: 'si', lat: geo.lat, lng: geo.lng } : { accion: 'no' }).then((d) => {
      setOcupado(false);
      if (d && d.st === 200 && !d.error) setSt({ premium: !!d.premium, on: !!d.on });
      else setStMsg(d.st === 401 ? 'Entra con tu cuenta para prenderlo.' : d.error === 'premium' ? 'Esto viene con Premium.' : 'No se pudo. Prueba de nuevo.');
    });
  };
  const plazas = useMemo(() => {
    const g = {};
    M.PL.forEach((p) => { (g[p.cc] = g[p.cc] || []).push(p); });
    return Object.keys(g).sort((a, b) => nomPais(a).localeCompare(nomPais(b), 'es')).map((cc) => [cc, g[cc].sort((a, b) => a.n.localeCompare(b.n, 'es'))]);
  }, [M]);
  const insignia = escena(liga, 'premium');
  return (
    <section className="pl-fa" id="pl-falta" ref={raiz} aria-labelledby="plfa1"><div className="an">
      <div className="pl-f1">
        <h2 className="gr" id="plfa1">¿Falta tu&nbsp;plaza?</h2>
        <p>Mándala y sale en el mapa. También sirve para una fecha que no aparece.</p>
        <div className="pl-ta" role="group" aria-label="Qué quieres mandar">
          <button type="button" aria-pressed={modo === 'plaza'} onClick={() => { setModo('plaza'); setMsg(''); }}>Una plaza</button>
          <button type="button" aria-pressed={modo === 'fecha'} onClick={() => { setModo('fecha'); setMsg(''); }}>Una fecha</button>
        </div>
        <form id="plfo" ref={form} noValidate onSubmit={mandar}>
          <div className={'pl-fx' + (modo === 'plaza' ? '' : ' no')} id="plf-plaza" inert={modo === 'plaza' ? undefined : ''}>
            <label>Su Instagram<input name="ig" value={f.ig} onChange={pon('ig')} placeholder="@laplazadetubarrio" maxLength={120} autoCapitalize="none" autoCorrect="off" /></label>
            <label>Ciudad<input name="ciudad" value={f.ciudad} onChange={pon('ciudad')} placeholder="Ciudad" maxLength={60} /></label>
            <label>País<select name="cc" value={f.cc} onChange={pon('cc')}><option value="">Elige</option>
              {PAISES_LIGA.slice().sort((a, b) => nomPais(a).localeCompare(nomPais(b), 'es')).map((cc) => <option key={cc} value={cc}>{nomPais(cc)}</option>)}</select></label>
            <label>Qué es<select name="que" value={f.que} onChange={pon('que')}>{QUE.map((x) => <option key={x} value={x}>{TIPO[x]}</option>)}</select></label>
            <label className="pl-an">Nombre, si quieres<input name="nombre" value={f.nombre} onChange={pon('nombre')} placeholder="Como se llama" maxLength={60} /></label>
          </div>
          <div className={'pl-fx' + (modo === 'fecha' ? '' : ' no')} id="plf-fecha" inert={modo === 'fecha' ? undefined : ''}>
            <label className="pl-an">La plaza<select name="plaza" value={f.plaza} onChange={pon('plaza')}><option value="">Elige la plaza</option>
              {plazas.map(([cc, L]) => <optgroup key={cc} label={nomPais(cc)}>{L.map((p) => <option key={p.ig} value={p.ig}>{p.n}, {p.ci}</option>)}</optgroup>)}</select></label>
            <label className="pl-an">El enlace de la publicación con la fecha<input name="link" value={f.link} onChange={pon('link')} placeholder="https://www.instagram.com/p/…" maxLength={200} inputMode="url" autoCapitalize="none" /></label>
            <p className="pl-an">Si el afiche dice la hora y el lugar, salen solos en la página.</p>
          </div>
          <p className="pl-er" role="status">{msg}</p>
          <button type="submit" className="bt k" disabled={ocupado}>{ocupado ? 'Mandando' : !con ? 'Entrar y mandarla' : modo === 'plaza' ? 'Mandar la plaza' : 'Mandar la fecha'}</button>
        </form>
      </div>
      <div className="pl-f2">
        <div className="pl-re">
          <h3 className="gr">Entra si cumple esto</h3>
          <ol><li>Su Instagram se puede ver sin pedir permiso.</li><li>Publicó algo en los últimos cuatro meses.</li><li>Es de freestyle.</li></ol>
          <p>La revisamos de madrugada y te avisamos en la campana.</p>
          {mis && mis.length ? (
            <div><h3 className="gr">Lo que mandaste</h3>
              <ul className="pl-mi">{mis.slice(0, 3).map((x) => (
                <li key={x.id} className={x.estado === 'ok' ? 'e1' : x.estado === 'no' ? 'e2' : ''}><b>@{x.ig}</b>
                  {x.estado === 'ok' ? 'Entró al mapa' : x.estado === 'no' ? 'No entró' + (x.motivo ? ': ' + x.motivo : '') : (x.tipo === 'fecha' ? 'Fecha por revisar' : 'La revisamos') + ' esta madrugada'}</li>
              ))}</ul></div>
          ) : (
            <div><h3 className="gr">¿No hay ninguna cerca?</h3>
              <p>Armen la primera. Elige un parque o una plaza con techo, un día fijo de la semana, y ábrele un Instagram. Con eso ya puede entrar al mapa.</p></div>
          )}
        </div>
        <div className="pl-pr">
          {insignia ? <Foto className="pl-in" src={insignia} /> : null}
          <h3 className="gr">Con Premium</h3>
          <ul>
            <li><b>Aviso al momento.</b> Una plaza a menos de {M.radio} km anuncia fecha y te suena el celular.</li>
            <li><b>La historia completa</b> de cada plaza, con todas sus fechas y campeones.</li>
            <li><b>Descuento en plazas socias</b> y <b>sellos de plaza</b>, muy pronto.</li>
          </ul>
          <div className="pl-pb">
            {st && st.premium ? (
              <>
                <Bt k className={st.on ? 'hecho' : ''} aria-pressed={st.on} disabled={ocupado} onClick={() => aviso(!st.on)}>{st.on ? 'Aviso prendido' : 'Prender el aviso'}</Bt>
                <p role="status">{stMsg ? <Dice t={stMsg} /> : (st.on ? 'Tócalo otra vez para apagarlo y borramos tu zona.' : 'Guardamos sólo tu zona, a unos 11 km. Si lo apagas, se borra.')}</p>
              </>
            ) : (
              <>
                <Bt k onClick={() => ir('pase/premium')}>Ver Premium</Bt>
                <p>{M.tapadas ? 'Sin Premium ves las plazas a menos de ' + M.radio + ' km de ti.' : 'El mapa y las fechas son gratis para todos.'}</p>
              </>
            )}
          </div>
        </div>
      </div>
    </div></section>
  );
}
