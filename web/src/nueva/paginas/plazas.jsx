// 🗺️ PLAZAS: dónde se rapea en la calle. El mapa con su buscador, la ciudad que miras y su plaza elegida; debajo, lo
// que viene (los afiches), las fechas de los pros, las plazas del mes, el cartel y «¿Falta tu plaza?».
// Sus partes: plazas_mapa.jsx (el mapa), plazas_abajo.jsx (lo de debajo del mapa) y plazas_util.jsx (cuentas y piezas).
//
// Qué dirección abre qué (los links de hoy siguen abriendo lo mismo):
//   #/plazas   la página, arriba
//   #/pro      la misma página, bajada hasta «Fechas de los pros»
//
// De dónde sale todo: `GET /api/plazas?lat=&lng=` (bot/plazas.js), el mismo pedido que la página de hoy.
// ⚠️ Lo que es gratis y lo que es de Premium lo decide el servidor: llega ya recortado y aquí no se cambia.
// ⚠️ Tu ubicación: la aproximada la pone el servidor por tu conexión; la exacta la pide el navegador sólo si tocas
// «Usar mi ubicación», se redondea a un kilómetro y queda en este aparato (`lg:plazas-gps`), siete días.
// ⚠️ Sin dato no hay pieza: «Voy» sale sólo si el servidor lo cuenta (`useVoy`); una sección sin nada que mostrar no sale.
import { useEffect, useMemo, useRef, useState } from 'react';
import { usarCss } from '../../css.js';
import css from './plazas.css?inline';
import { quienMira } from '../../liga.js';
import { escena } from '../piezas.jsx';
import { Mapa } from './plazas_mapa.jsx';
import { Cartel, DelMes, Falta, Gente, LoQueViene, Pros } from './plazas_abajo.jsx';
import { entrar } from '../entrar.js';
import { Afiche, APPS, Ba, Bt, Cabe, Dia, Logo, TIPO, W, actividad, agendar, appGuardada, armar, calidad, cercaTx, compartir, gpsGuardado, guardarApp, guardarGps,
  horaDe, hoyET, igUrl, km, kmTx, mayus, nomPais, plural, quieto, seguidores, sin, urlMapa } from './plazas_util.jsx';

/** Las escenas de la maqueta que hoy no están publicadas, con la que va mientras tanto (todas en el R2 público) */
export const ESCENAS = {
  hero: 'web/ia-metro.webp',      // maqueta: img/ia-metro.webp (detrás del mapa)
  mes: 'web/ia-callejon.webp',
  pros: 'web/ev-FMS.webp',
  sin: 'web/ia-plaza.webp',       // maqueta: img/ia-plaza.webp (cuando no cargan las plazas)
};
const MOTIVO_GPS = {
  permiso: 'Sin permiso. Escribe tu ciudad.',
  navegador: 'Tu navegador no pudo ubicarte. Escribe tu ciudad.',
  tiempo: 'Tardó demasiado. Prueba de nuevo o escribe tu ciudad.',
};
const Lupa = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 21 21" /></svg>;

/** Una fila de la lista de ciudades del panel */
function FilaCiudad({ M, c, r2, k, alTocar }) {
  const p = c.ps[0], e = p && M.prox(p);
  return (
    <li><button type="button" onClick={() => alTocar(c)}>
      {p ? <Logo p={p} t={52} r2={r2} /> : <i className="pl-lo pl-mo" aria-hidden="true" style={{ width: 52, height: 52, fontSize: 22, backgroundColor: '#111', color: '#fff' }}>{c.n}</i>}
      <span><b className="gr">{c.ci}</b>{plural(c.n, 'plaza', 'plazas')}{e ? ', ' + M.F.corta(e.f).toLowerCase() : ''}</span>
      <em>{k != null ? kmTx(k) : nomPais(c.cc)}</em>
    </button></li>
  );
}

/** El panel: la ciudad que miras, sus plazas y la elegida */
function Panel({ liga, M, r2, ESC, c, p, yo, cercanas, error, zt, setZt, grande, setGrande, appM, setAppM, alPlaza, alCiudad, alProponer, alMandarFecha, alReintentar, dice, ir, voy }) {
  const fila = useRef(null);
  useEffect(() => {
    const l = fila.current, b = l && l.querySelector('[aria-pressed=true]');
    if (b && (b.offsetLeft < l.scrollLeft || b.offsetLeft + b.offsetWidth > l.scrollLeft + l.clientWidth)) l.scrollLeft = b.offsetLeft - 80;
  }, [p && p.ig]);
  if (error) {
    return (
      <div className="pl-pv">
        <h2 className="gr">No cargaron las plazas</h2>
        <p>Se cortó la conexión a mitad de camino. El mapa sigue ahí, pero sin sus puntos.</p>
        <button type="button" className="bt" onClick={alReintentar}>Probar de nuevo</button>
        {ESC.sin ? <img src={ESC.sin} alt="" /> : null}
        <p className="pl-pvn">¿Ya sabes a cuál ibas? Búscala por su nombre en Instagram, que ahí avisan si se suspende.</p>
      </div>
    );
  }
  if (!M) return <div className="pl-pv"><h2 className="gr">Cargando</h2><p role="status">Buscando las plazas.</p></div>;
  const ancho = W.innerWidth || 1200, angosto = ancho < 900 && ancho > 599;
  if (!c) {
    // sin ciudad: con dónde estás, lo más cerca; sin saberlo, las que tienen fecha pronto
    const L = yo ? cercanas.slice(0, angosto ? 3 : 5) : M.CL.filter((x) => x.f).sort((a, b) => a.f.localeCompare(b.f)).slice(0, angosto ? 4 : 6).map((x) => ({ c: x, k: null }));
    return (
      <div className="pl-pv">
        <h2 className="gr">{yo ? 'Todavía no hay una cerca' : '¿En qué ciudad estás?'}</h2>
        <p>{yo ? 'A menos de ' + M.radio + ' km de ti no tenemos ninguna plaza. Lo más cerca:' : 'Escríbela arriba. Estas tienen fecha pronto:'}</p>
        <ul className="pl-cc">{L.map((o) => <FilaCiudad key={o.c.k} M={M} c={o.c} r2={r2} k={o.k} alTocar={alCiudad} />)}</ul>
        {yo ? <div className="pl-ac"><Bt onClick={() => alProponer({})}>Proponer una</Bt><button type="button" className="lk" onClick={() => ir('comunidad/rival')}>Rapear en línea</button></div> : null}
      </div>
    );
  }
  if (!c.ps.length) {
    // una ciudad cuyas plazas son todas de Premium
    return (
      <div className="pl-pv">
        <Cabe como="h2" max={52} min={28}>{c.ci}</Cabe>
        <p className="pl-cs1"><Ba cc={c.cc} />{nomPais(c.cc)}</p>
        <p>Aquí hay {plural(c.bloq, 'plaza', 'plazas')}. Sin Premium ves las que están a menos de {M.radio} km de ti. Lo más cerca que puedes abrir:</p>
        <ul className="pl-cc">{cercanas.filter((o) => o.c.ps.length).slice(0, angosto ? 3 : 4).map((o) => <FilaCiudad key={o.c.k} M={M} c={o.c} r2={r2} k={o.k} alTocar={alCiudad} />)}</ul>
        <div className="pl-ac"><Bt onClick={() => ir('pase/premium')}>Ver Premium</Bt></div>
      </div>
    );
  }
  const F = M.F, e = M.prox(p), nf = c.ps.filter((q) => M.prox(q)).length, ho = e && horaDe(liga, e.h), lu = e && e.l, ac = actividad(M, p), ca = calidad(M, p);
  const otra = !e ? c.ps.find((q) => q !== p && M.prox(q)) || (cercanas.map((o) => o.c).find((o) => o.f && o !== c) || { ps: [] }).ps[0] : null;
  const campeon = p.h[0] && p.h[0].q === 'campeon';
  const barras = (n, t) => <span className="pl-me"><span className="pl-bar" aria-hidden="true">{[1, 2, 3].map((i) => <i key={i} className={n >= i ? 'on' : ''} />)}</span><b>{t}</b></span>;
  return (
    <>
      <div className="pl-pt"><Cabe como="h2" max={ancho < 900 && ancho > 600 ? 56 : 50} min={ancho < 360 ? 22 : 26}>{c.ci}</Cabe>
        <p className="pl-cs1"><Ba cc={c.cc} /><span>{plural(c.ps.length, 'plaza', 'plazas')}{nf ? ', ' + nf + ' con fecha' : ''}{p.km == null ? '' : ', ' + cercaTx(p.km)}{c.bloq ? '. ' + c.bloq + ' más con Premium' : ''}</span></p></div>
      <div className="pl-lg" ref={fila} role="group" aria-label={'Plazas de ' + c.ci}>
        {c.ps.map((q) => { const x = M.prox(q); return (
          <button type="button" key={q.ig} aria-pressed={q === p} aria-label={q.n + (x ? ', ' + F.corta(x.f) : '')} onClick={() => alPlaza(q)}><Logo p={q} t={52} r2={r2} />{x ? <u /> : null}</button>); })}
      </div>
      <div className={'pl-fc' + (grande ? ' gde' : '')}>
        <button type="button" className="pl-af" aria-expanded={grande} disabled={!(e && e.a)} onClick={() => setGrande(!grande)}>
          <Afiche e={e} p={p} t={112} r2={r2} M={M} lazy={false} /><span>{e && e.a ? (grande ? 'Cerrar' : 'Ver grande') : TIPO[p.t] || 'Plaza'}</span>
        </button>
        <div className="pl-fn"><p className="pl-tp">{TIPO[p.t] || 'Plaza'}</p><Cabe max={38} min={18}>{p.n}</Cabe><a className="lk" href={igUrl(p.ig)} target="_blank" rel="noopener noreferrer">Su Instagram</a></div>
        <div className="pl-t2" role="group" aria-label="Qué ver de esta plaza">
          <button type="button" aria-pressed={!zt} onClick={() => { setZt(0); setGrande(false); }}>La próxima</button>
          <button type="button" aria-pressed={!!zt} onClick={() => { setZt(1); setGrande(false); }}>Cómo es</button>
        </div>
        <div className="pl-ds">
          <div className={'pl-d1' + (zt ? ' no' : '')} inert={zt ? '' : undefined}>
            {e ? (
              <>
                <div className="pl-cu"><Dia M={M} e={e} /><div><b>{F.en(e.f)}{ho ? ', ' + ho : ''}</b>
                  <span>{ho ? 'Hora de ' + c.ci + '.' : 'La hora no está en el anuncio.'} {e.fija ? 'Se juntan todos los ' + (/[oa]$/.test(e.fija) ? e.fija + 's' : e.fija) + '.' : p.ev.length > 1 ? 'Después, ' + F.corta(p.ev[1].f).toLowerCase() + '.' : ''}</span></div></div>
                <dl><dt>Dónde</dt><dd>{lu || 'Todavía no dicen el lugar exacto. Te lo contestan por Instagram.'}</dd>
                  {voy ? <><dt>Quién va</dt><dd className="pl-qq">{voy.quien(e)}</dd></> : <><dt>Síguela</dt><dd>@{p.ig}{p.seg ? ', ' + seguidores(p.seg) + ' seguidores' : ''}</dd></>}</dl>
              </>
            ) : (
              <>
                <div className="pl-cu"><Dia M={M} e={null} /><div><b>Sin fecha anunciada</b><span>{p.ul ? 'Publicó ' + F.hace(p.ul) + '. ' : ''}Escríbele y pregunta qué día se juntan.</span></div></div>
                <dl><dt>Dónde</dt><dd>En {c.ci}. El lugar lo dicen por Instagram.</dd><dt>Mientras</dt>
                  <dd>{otra ? <button type="button" className="lk" onClick={() => alPlaza(otra)}>{otra.n}, {F.corta(M.prox(otra).f).toLowerCase()}{otra.ci === c.ci ? '' : ' en ' + otra.ci}</button> : 'Prueba con otra plaza de la fila.'}</dd></dl>
              </>
            )}
          </div>
          <div className={'pl-d2' + (zt ? '' : ' no')} inert={zt ? undefined : ''}>
            <dl><dt>Actividad</dt><dd>{barras(ac[0], ac[1])}{mayus(ac[2])}.</dd>
              <dt>Calidad</dt><dd>{barras(ca[0], ca[1])}{mayus(ca[2])}.</dd>
              <dt>Historia</dt><dd>{p.h.length ? (
                <>{mayus(F.larga(p.h[0].f))}: {campeon ? <>ganó <b>{(p.h[0].gan && p.h[0].gan.n) || 'su campeón'}</b></> : 'hubo fecha'}. {p.na > p.h.length
                  ? <button type="button" className="lk" onClick={() => ir('pase/premium')}>{p.na - p.h.length === 1 ? 'La otra, con Premium' : 'Las otras ' + (p.na - p.h.length) + ', con Premium'}</button>
                  : p.h.length > 1 ? 'Tiene ' + (p.h.length - 1) + ' más.' : ''}</>
              ) : 'Todavía no le conocemos fechas pasadas.'}</dd></dl>
          </div>
        </div>
        <div className="pl-ac">
          {e && voy ? <Bt className={voy.voy(e) ? 'hecho' : ''} aria-pressed={voy.voy(e)} onClick={() => voy.toca(e)}>{voy.voy(e) ? 'Vas' : 'Voy'}</Bt> : null}
          {lu ? <Bt k={!!voy} href={urlMapa(appM, p, lu)}>Cómo llegar</Bt> : <Bt k={!!(e && voy)} href={igUrl(p.ig)}>{e ? 'Pregúntales' : 'Escríbele'}</Bt>}
        </div>
        <div className="pl-lk">
          {lu ? <label className="pl-am"><span className="ocu">Con qué aplicación</span>
            <select value={appM} onChange={(ev) => setAppM(ev.target.value)}>{APPS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label> : null}
          {e ? <button type="button" className="lk" onClick={() => { agendar(e); dice('Se agrega a tu calendario, con aviso dos horas antes'); }}>Agendar</button> : null}
          <button type="button" className="lk" onClick={() => compartir(M, p, e).then((t) => { if (t) dice(t); })}>Compartir</button>
          {e && e.k ? <a className="lk" href={e.k} target="_blank" rel="noopener noreferrer">El anuncio</a> : null}
          {e ? null : <button type="button" className="lk" onClick={() => alMandarFecha(p)}>Mandar su fecha</button>}
        </div>
      </div>
    </>
  );
}

/** «Voy»: decir que vas a una fecha. Sale sólo si el servidor lo cuenta: `voy` de `/api/plazas`, `{n: {<id>: cuántos}, mios: [ids]}` */
function useVoy({ R, cuenta, dice }) {
  const [yo, setYo] = useState({});
  if (!R || !R.voy) return null;
  const V = R.voy, mios = V.mios || [];
  const va = (e) => (yo[e.id] === undefined ? mios.includes(e.id) : yo[e.id]);
  const otros = (e) => Math.max(0, ((V.n || {})[e.id] || 0) - (mios.includes(e.id) ? 1 : 0));
  return {
    voy: va,
    quien: (e) => { const n = otros(e); return <span>{va(e) ? (n ? 'Vas tú y ' + (n === 1 ? 'uno más' : n + ' más') + '.' : 'Vas tú.') : n ? (n === 1 ? 'Va uno.' : 'Van ' + n + '.') : 'Todavía nadie avisó. Di que vas y otros se animan.'}</span>; },
    toca: async (e) => {
      if (!cuenta || !cuenta.id) { entrar(); return; }
      const si = !va(e);
      setYo((x) => Object.assign({}, x, { [e.id]: si }));
      const j = await fetch('/api/plazas/voy', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: e.id, si }) }).then((r) => r.json()).catch(() => null);
      if (j && j.ok) dice(si ? 'Listo, dijiste que vas' : 'Ya no vas');
      else { setYo((x) => Object.assign({}, x, { [e.id]: !si })); dice({ paso: 'Esa fecha ya pasó.', muchas: 'Ya dijiste que vas a 40 fechas. Quita una para sumar otra.' }[j && j.error] || 'No se pudo guardar. Prueba de nuevo.'); }
    },
  };
}

export default function Plazas({ liga, ruta, ir }) {
  usarCss('n-plazas', css);
  const r2 = liga.d.r2 || '';
  const ESC = useMemo(() => { const o = {}; Object.keys(ESCENAS).forEach((k) => { o[k] = r2 ? r2 + '/' + ESCENAS[k] : ''; }); return o; }, [r2]);
  const cuenta = quienMira().dc;
  const quien = (cuenta && cuenta.id) || '';
  const [gps, setGps] = useState(gpsGuardado);
  const [R, setR] = useState(null);
  const [falla, setFalla] = useState('');      // '' bien · 'red' no cargó · 'ocupado' el servidor está ocupado (503)
  const [vuelta, setVuelta] = useState(0);
  const [gpsE, setGpsE] = useState('');          // '' · 'pide' · el motivo por el que no se pudo
  const [selK, setSelK] = useState(undefined);   // la ciudad elegida (su clave); undefined: la tuya
  const [selIg, setSelIg] = useState('');
  const [pais, setPais] = useState(undefined);   // el país marcado en el mapa; undefined: el de tu ciudad
  const [fil, setFil] = useState(0);
  const [zt, setZt] = useState(0);
  const [grande, setGrande] = useState(false);
  const [vista, setVista] = useState({ modo: 'yo', n: 0, ya: true });
  const [appM, setAppM0] = useState(appGuardada);
  const [aviso, setAviso] = useState('');
  const [q, setQ] = useState('');
  const [abierta, setAbierta] = useState(false);
  const [pre, setPre] = useState({ n: 0 });
  const mapa = useRef(null), panel = useRef(null), lista = useRef(null), entrada = useRef(null), pros = useRef(null), tAv = useRef(0);
  // los círculos flotantes van a la izquierda del panel blanco, no encima de sus botones (igual que en la maqueta)
  useEffect(() => {
    const raiz = document.documentElement, mide = () => {
      const x = panel.current && panel.current.getBoundingClientRect();
      if (x && x.width) raiz.style.setProperty('--pzr', Math.round(raiz.clientWidth - x.left + 22) + 'px');
    };
    mide();
    const t = setTimeout(mide, 600);
    window.addEventListener('resize', mide);
    return () => { clearTimeout(t); window.removeEventListener('resize', mide); raiz.style.removeProperty('--pzr'); };
  }, [R]);
  const dice = (t) => { setAviso(t); clearTimeout(tAv.current); tAv.current = setTimeout(() => setAviso(''), 2600); };
  useEffect(() => () => clearTimeout(tAv.current), []);
  useEffect(() => { document.title = (ruta.pagina === 'pro' ? 'Fechas de los pros' : 'Plazas cerca de ti') + ' · Under Legends'; }, [ruta.pagina]);

  useEffect(() => {
    let vivo = true;
    const p = gps ? '?lat=' + gps.lat + '&lng=' + gps.lng : '';
    fetch('/api/plazas' + p, { credentials: 'same-origin', headers: { accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d) => { if (!vivo) return; setFalla(''); setR(d && Array.isArray(d.plazas) ? d : { plazas: [] }); })
      .catch((st) => { if (vivo) setFalla(st === 503 ? 'ocupado' : 'red'); });
    return () => { vivo = false; };
  }, [quien, gps, vuelta]);

  const hoy = hoyET();
  const M = useMemo(() => (R ? armar(R, hoy) : null), [R, hoy]);
  // dónde estás y qué te queda cerca
  const yoP = M && M.geo ? M.geo : null;
  const cercanas = useMemo(() => (M && yoP ? M.CL.map((c) => ({ c, k: km(yoP, c) })).sort((a, b) => a.k - b.k) : []), [M, yoP]);
  const mia = cercanas[0] && cercanas[0].k <= (M ? M.radio : 150) ? cercanas[0].c : null;
  const c = !M ? null : selK === undefined ? mia : M.CI[selK] || null;
  const p = c && c.ps.length ? c.ps.find((x) => x.ig === selIg) || c.ps[0] : null;
  const paisV = pais !== undefined ? pais : c ? c.cc : mia ? mia.cc : '';
  const yoM = useMemo(() => (yoP ? { lat: yoP.lat, lng: yoP.lng, enCiudad: !!(cercanas[0] && cercanas[0].k < 5) } : null), [yoP, cercanas]);
  const ve = (modo, ya) => setVista((v) => ({ modo, n: v.n + 1, ya: !!ya }));
  const elige = (ci, pl, modo, ya) => {
    setSelK(ci ? ci.k : null); setSelIg(pl ? pl.ig : ''); setZt(0); setGrande(false);
    if (ci) setPais(ci.cc);
    if (modo) ve(modo, ya);
  };
  const subir = () => {
    const x = (W.innerWidth || 1200) < 900 ? panel.current : mapa.current;
    if (x) x.scrollIntoView({ block: 'start', behavior: quieto() ? 'auto' : 'smooth' });
  };
  const verPlaza = (pl) => { elige(M.CI[pl.cc + '|' + pl.ci], pl, 'ciu', true); subir(); };
  const verCiudad = (ci) => { elige(ci, null, 'ciu', true); subir(); };
  const setAppM = (v) => { setAppM0(v); guardarApp(v); };
  const proponer = (o) => setPre((x) => ({ n: x.n + 1, modo: 'plaza', ciudad: o.ciudad || (c ? c.ci : ''), cc: o.cc || (c ? c.cc : '') }));
  const mandarFecha = (pl) => setPre((x) => ({ n: x.n + 1, modo: 'fecha', plaza: pl.ig }));

  // `plazas/<cuenta>`: abre esa plaza (viene del buscador o de «Rapea en la calle»)
  const pedida = ruta.pagina === 'plazas' ? decodeURIComponent(ruta.partes[0] || '') : '';
  useEffect(() => {
    const pl = M && pedida && M.PL.find((x) => x.ig === pedida);
    if (pl) elige(M.CI[pl.cc + '|' + pl.ci], pl, 'ciu', true);
  }, [!!M, pedida]); // eslint-disable-line react-hooks/exhaustive-deps

  // tu ubicación
  const ponGps = (g) => { guardarGps(g); setGpsE(''); setSelK(undefined); setSelIg(''); setPais(undefined); setGps(g); ve('yo'); };
  const pedirGps = () => {
    if (W.isSecureContext === false || !navigator.geolocation) { setGpsE('navegador'); return; }
    setGpsE('pide');
    const bien = (pos) => ponGps({ lat: Math.round(pos.coords.latitude * 100) / 100, lng: Math.round(pos.coords.longitude * 100) / 100 });
    const mal = (err) => setGpsE(err && err.code === 1 ? 'permiso' : err && err.code === 3 ? 'tiempo' : 'navegador');
    navigator.geolocation.getCurrentPosition(bien, (err) => {
      if (err && err.code === 1) { mal(err); return; }
      navigator.geolocation.getCurrentPosition(bien, mal, { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
    }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 });
  };
  const dondeTx = gpsE === 'pide' ? 'Buscando dónde estás…' : MOTIVO_GPS[gpsE] ? MOTIVO_GPS[gpsE]
    : !M ? '' : gps && gps.mano ? 'Desde ' + gps.nom + '. Sólo tú lo ves.' : gps ? 'Con la ubicación de este aparato. Sólo tú lo ves.'
      : yoP && cercanas[0] && cercanas[0].k <= 40 ? 'Por tu conexión: cerca de ' + cercanas[0].c.ci + '.'
        : yoP ? 'Por tu conexión, más o menos.' : 'No sabemos dónde estás. Escribe tu ciudad.';

  // el buscador: ciudades con plazas y plazas por su nombre o su cuenta
  const t = sin(q.trim().replace(/^@/, ''));
  const sale = useMemo(() => {
    if (!M || t.length < 2) return [];
    const Rr = M.CL.filter((x) => sin(x.ci).includes(t)).sort((a, b) => (sin(b.ci).startsWith(t) - sin(a.ci).startsWith(t)) || b.n - a.n).slice(0, 4).map((x) => [x, null]);
    M.PL.filter((x) => sin(x.n).includes(t) || x.ig.toLowerCase().includes(t)).sort((a, b) => (sin(b.n).startsWith(t) - sin(a.n).startsWith(t)) || b.seg - a.seg)
      .slice(0, 6 - Rr.length).forEach((x) => Rr.push([M.CI[x.cc + '|' + x.ci], x]));
    return Rr;
  }, [M, t]);
  const usar = (i) => {
    const r = sale[i];
    if (!r) return;
    const [ci, pl] = r;
    setAbierta(false); setQ('');
    if (pl) { elige(ci, pl, 'ciu'); return; }
    // una ciudad escrita a mano pasa a ser «donde estás»: las distancias se miden desde ahí
    guardarGps({ lat: Math.round(ci.lat * 100) / 100, lng: Math.round(ci.lng * 100) / 100, mano: true, nom: ci.ci });
    setGpsE(''); setGps(gpsGuardado()); setSelK(ci.k); setSelIg(''); setPais(ci.cc); ve('ciu');
  };
  const opciones = () => (lista.current ? Array.from(lista.current.querySelectorAll('button')) : []);
  useEffect(() => {
    if (!abierta) return undefined;
    const f = (e) => { const cam = e.composedPath ? e.composedPath() : []; if (entrada.current && !cam.includes(entrada.current.form)) setAbierta(false); };
    document.addEventListener('pointerdown', f);
    return () => document.removeEventListener('pointerdown', f);
  }, [abierta]);

  // #/pro baja hasta las fechas de los pros, cuando ya están dibujadas
  const hayPros = !!(M && M.PO.length);
  useEffect(() => {
    if (ruta.pagina !== 'pro' || !hayPros) return undefined;
    const x = setTimeout(() => { if (pros.current) pros.current.scrollIntoView({ block: 'start' }); }, 80);
    return () => clearTimeout(x);
  }, [ruta.pagina, hayPros]);

  // la fila de países baja sola hasta el que miras
  const tiraP = useRef(null);
  useEffect(() => {
    const x = tiraP.current, b = x && x.querySelector('[aria-pressed=true]');
    if (!b || x.scrollWidth <= x.clientWidth + 4) return;
    const l = b.offsetLeft;
    if (l < x.scrollLeft || l + b.offsetWidth > x.scrollLeft + x.clientWidth) x.scrollLeft = l - 60;
  }, [paisV, M]);

  const error = !R && falla;
  const e0 = p && M.prox(p);
  const franja = error ? ['Se cortó', 'Prueba de nuevo'] : !M ? ['Cargando', 'Buscando las plazas'] : !c ? (cercanas[0] && cercanas[0].c.f ? [mayus(M.F.corta(cercanas[0].c.f)), 'En ' + cercanas[0].c.ci] : ['Hoy', 'Mira dónde hay fecha'])
    : !p ? ['Con Premium', c.ci] : e0 ? [mayus(M.F.corta(e0.f)) + (horaDe(liga, e0.h) ? ', ' + horaDe(liga, e0.h) : ''), p.n] : ['Sin fecha', p.n];
  const estilo = { '--pl-hero': ESC.hero ? "url('" + ESC.hero + "')" : 'none', '--pl-mes': ESC.mes ? "url('" + ESC.mes + "')" : 'none' };
  const voy = useVoy({ R, cuenta, dice });
  const comun = { liga, M, r2, ir, dice, appM, verPlaza, verCiudad, voy };
  return (
    <main id="plm" style={estilo}>
      <section className="pl-h" aria-label="El mapa de las plazas" ref={mapa}>
        <Mapa M={M} r2={r2} papel={escena(liga, 'papel2')} sel={c} yo={yoM} pais={paisV} fil={fil} vista={vista} error={!!error}
          alCiudad={(ci) => elige(ci, null)} alPais={(cc) => setPais(cc)}
          alTuZona={() => { if (!yoP) { if (entrada.current) entrada.current.focus({ preventScroll: true }); return; } setSelK(undefined); setSelIg(''); setPais(undefined); ve('yo'); }} />
        <div className="an pl-g">
          <div className="pl-iz">
            <h1 className="gr">Plazas cerca de&nbsp;ti</h1>
            <p className="pl-que">Una plaza es un punto de la calle donde se juntan a rapear. Busca tu ciudad y mira cuándo es la próxima.</p>
            <form className="pl-bu" role="search" onSubmit={(ev) => { ev.preventDefault(); if (sale.length) usar(0); else if (entrada.current) entrada.current.focus(); }}>
              <label className="ocu" htmlFor="plbi">Tu ciudad o una plaza</label>
              <input id="plbi" ref={entrada} type="search" placeholder="Ciudad o plaza" autoComplete="off" role="combobox" aria-expanded={abierta && t.length >= 2} aria-controls="plbl"
                value={q} onChange={(ev) => { setQ(ev.target.value); setAbierta(true); }} onFocus={() => setAbierta(true)}
                onKeyDown={(ev) => { if (ev.key === 'Escape') setAbierta(false); if (ev.key === 'ArrowDown' && opciones().length) { ev.preventDefault(); opciones()[0].focus(); } }} />
              <button type="submit" aria-label="Buscar"><Lupa /></button>
              {abierta && M && t.length >= 2 ? (
                <ul id="plbl" className="pl-bl" ref={lista} onKeyDown={(ev) => {
                  const O = opciones(), i = O.indexOf(ev.target);
                  if (ev.key === 'ArrowDown') { ev.preventDefault(); O[Math.min(O.length - 1, i + 1)].focus(); }
                  if (ev.key === 'ArrowUp') { ev.preventDefault(); if (i > 0) O[i - 1].focus(); else entrada.current.focus(); }
                  if (ev.key === 'Escape') { setAbierta(false); entrada.current.focus(); }
                }}>
                  {sale.length ? sale.map(([ci, pl], i) => (
                    <li key={pl ? 'p' + pl.ig : 'c' + ci.k}><button type="button" onClick={() => usar(i)}>
                      {pl ? <Logo p={pl} t={40} r2={r2} lazy={false} /> : <i className="pl-lo pl-mo" aria-hidden="true" style={{ width: 40, height: 40, fontSize: 17, backgroundColor: '#111', color: '#fff' }}>{ci.n}</i>}
                      <span><b>{pl ? pl.n : ci.ci}</b>{pl ? ci.ci + ', ' + nomPais(ci.cc) : nomPais(ci.cc) + ', ' + plural(ci.n, 'plaza', 'plazas')}</span></button></li>
                  )) : (
                    <li className="pl-bn"><p>No encontramos «{q.trim().slice(0, 40)}». Prueba con la ciudad grande más cercana.</p>
                      <button type="button" onClick={() => { const v = q.trim(); setAbierta(false); setQ(''); proponer({ ciudad: v }); }}>Proponer una plaza ahí</button></li>
                  )}
                </ul>
              ) : null}
            </form>
            <div className="pl-uu">
              <p className="pl-ub" role="status">{dondeTx}</p>
              <div className="pl-ubb">
                {gps ? <button type="button" className="lk" onClick={() => ponGps(null)}>Usar la aproximada</button>
                  : <button type="button" className="lk" disabled={gpsE === 'pide'} onClick={pedirGps}>Usar mi ubicación</button>}
              </div>
            </div>
            <button type="button" className="pl-fr" onClick={() => { if (panel.current) panel.current.scrollIntoView({ block: 'start', behavior: quieto() ? 'auto' : 'smooth' }); }}>
              <b>{franja[0]}</b><span>{franja[1]}</span><i className="pl-fle" />
            </button>
            <div className="pl-fi" role="group" aria-label="Qué mostrar en el mapa">
              {[['Todas'], ['Con fecha', 1], ['Este finde']].map(([x, punto], i) => <button type="button" key={x} aria-pressed={fil === i} onClick={() => setFil(i)}>{punto ? <i /> : null}{x}</button>)}
            </div>
          </div>
          <div className="pl-pa" ref={panel} aria-live="polite">
            <Panel liga={liga} M={M} r2={r2} ESC={ESC} c={c} p={p} yo={yoP} cercanas={cercanas} error={error} zt={zt} setZt={setZt} grande={grande} setGrande={setGrande}
              appM={appM} setAppM={setAppM} alPlaza={(pl) => { if (pl.ci === c.ci && pl.cc === c.cc) { setSelIg(pl.ig); setZt(0); setGrande(false); } else elige(M.CI[pl.cc + '|' + pl.ci], pl, 'ciu'); }}
              alCiudad={(ci) => elige(ci, null, 'ciu')} alProponer={proponer} alMandarFecha={mandarFecha} alReintentar={() => setVuelta((v) => v + 1)} dice={dice} ir={ir} voy={voy} />
          </div>
        </div>
        {M && M.PAO.length > 1 ? (
          <div className="an pl-pw"><div className="pl-ps" ref={tiraP} role="group" aria-label="Mover el mapa a un país">
            <button type="button" aria-pressed={!paisV} onClick={() => { setPais(''); ve('todo'); }}><i className="pl-tod" /><b>Todo</b><span>{M.total}</span></button>
            {M.PAO.map((cc) => (
              <button type="button" key={cc} aria-pressed={paisV === cc} onClick={() => {
                const ci = M.CL.filter((x) => x.cc === cc && x.ps.length).sort((a, b) => (a.f || '9').localeCompare(b.f || '9') || b.n - a.n)[0];
                if (ci) elige(ci, null, 'pais'); else { setPais(cc); ve('pais'); }
              }}><i className="pl-fl1" style={{ backgroundImage: "url('/banderas/g/" + cc + ".webp')" }} /><b>{nomPais(cc)}</b><span>{M.PA[cc]}</span></button>
            ))}
          </div></div>
        ) : null}
      </section>
      {R && falla ? (
        <p className="pl-re0" role="status">{falla === 'ocupado' ? 'El servidor está ocupado. Lo que ves es lo último que cargó.' : 'No se pudo actualizar. Lo que ves es lo último que cargó.'}
          <button type="button" className="lk" onClick={() => setVuelta((v) => v + 1)}>Probar de nuevo</button></p>
      ) : null}
      {M ? (
        <>
          <Gente liga={liga} cc={paisV || (mia ? mia.cc : '')} ir={ir} />
          <LoQueViene {...comun} hayYo={!!yoP} />
          <Pros {...comun} ESC={ESC} raiz={pros} proponer={proponer} />
          <DelMes {...comun} />
          <Cartel {...comun} paisDe={paisV || (M.PAO[0] || '')} />
          <Falta {...comun} cuenta={cuenta} pre={pre} geo={yoP} />
        </>
      ) : null}
      {aviso ? <p className="pl-av" role="status">{aviso}</p> : null}
    </main>
  );
}
