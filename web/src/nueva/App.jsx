// La app de la página nueva. Vive al lado de la de hoy (`web/src/App.jsx`) y se monta en su mismo lugar (`#inicio-nuevo`),
// pero NUNCA las dos a la vez: qué app baja lo decide el primer script de la página (ver `rutas.js`).
// Lee lo mismo que la de hoy —`window.D`, la sesión, los eventos `lg:*` de la cañería— y arma la misma `Liga`; lo que
// cambia es el dibujo. Cada página recibe `{ liga, ruta, ir }` y se baja al abrirla.
import { vigilarAlDia } from '../al_dia.js';
import { Component, Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { Liga, aQuienSigo, quienMira } from '../liga.js';
import { useAccesible } from '../accesible.js';
import { useCalma } from '../anima.js';
import { temaPuesto } from './extras.js';
import { varsTema } from './temas.js';
import { clasesAjx, estiloAjx, useAjx } from './ajustes_nueva.js';
import { pedirLigas } from '../ligas_datos.js';
import { pedirCalendario, juntarCalendario } from '../calendario_datos.js';
import { pedirRacha } from '../racha.js';
import { escucharErrores, reportarError } from '../errores.js';
import { esDeVersion, recargarPorVersion } from '../version.js';
// al cargar: el `?ref=` de un link de invitación, y lo de tu cuenta que te sigue entre dispositivos
import '../referidos.js';
import '../sync_cuenta.js';
import { rutaHash, tenderPuente } from './puente.js';
import { notarRuta } from '../volver.jsx';
import { PAGINAS, faltaDe, ir, leerRuta } from './rutas.js';
import { cerrada as esCerrada } from './puerta.js';
import { ENTRA } from './partes.jsx';
import { LigaCtx, escenasCss } from './piezas.jsx';
import { Cascara } from './cascara.jsx';
import { Probando } from './probando.jsx';
import PuenteAperturas from './aperturas/puente.jsx';
import { AvisoWeb } from './avisoweb.jsx';
import Version from './version.jsx';
import { VUELVE, volverAlLugar } from './altura.js';
import { Baja, Llega, sale } from './mueve.js';
import cssMueve from './mueve.css?inline';
import { usarCss } from '../css.js';
import { useDeAntes } from './de_antes.js';
import { faltan as faltanToques, pedido as pidenToques } from './toques.js';
import { LLEGADA, PRIMERA_VISITA, tuto } from '../primera.js';
import { enIngles } from '../idioma.js';
import { abrio, anotarOpciones, anotarSeccion, anotarVisita, escucharToques, estoyAqui, llego, nombresDeLaLiga, seccionDe } from './medir.js';

const Toques = lazy(() => import('./toques.jsx'));
const Llegada = lazy(() => import('./llegada.jsx'));
const Puerta = lazy(() => import('./puerta_vista.jsx'));
const W = typeof window !== 'undefined' ? window : {};
tenderPuente();
escucharErrores();

// 📦 las páginas se precargan sin correrlas, cuando la pantalla de carga ya entró (`__lgPrecargar`, web/montar.py): la
// lista sale del build (`nueva/trozos.json`: `c`, las que más se abren; `r`, las demás). Con datos medidos o conexión lenta, no.
// ⚠️ DE A UNA Y CUANDO EL NAVEGADOR NO TIENE NADA QUE HACER (30/12/2026): iban todas juntas y en un celular eso era lo que
// trababa el primer deslizar. En el celular, sólo `c`: el resto baja al abrirlo
if (typeof window !== 'undefined') {
  W.__lgPrecargar = () => {
    try { const cx = navigator.connection; if (cx && (cx.saveData || /2g/.test(cx.effectiveType || ''))) return; } catch (e) { /* sigue */ }
    fetch('/nueva/trozos.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : {})).then((p) => {
      const cola = (p.c || []).concat(W.innerWidth > 740 ? p.r || [] : []);
      const luego = (f) => (W.requestIdleCallback ? W.requestIdleCallback(f, { timeout: 5000 }) : setTimeout(f, 300));
      const otra = () => {
        const f = cola.shift();
        if (!f) return;
        if (!/^nueva-[\w.-]+\.js$/.test(f) || document.head.querySelector('link[href="/nueva/' + f + '"]')) { otra(); return; }
        const l = document.createElement('link'); l.rel = 'modulepreload'; l.href = '/nueva/' + f;
        l.onload = l.onerror = () => luego(otra);
        document.head.appendChild(l);
      };
      luego(otra);
    }).catch(() => { /* sin la lista, cada página baja al abrirla */ });
  };
}

/** Si la página nueva se rompe o no carga, esta visita sigue en la de hoy: se recuerda en la pestaña y se recarga una vez */
export function volverALaDeHoy() {
  try {
    if (sessionStorage.getItem('lg:nueva-no')) return false;
    sessionStorage.setItem('lg:nueva-no', '1');
  } catch (e) { return false; }
  W.__lgRecargando = true;
  location.reload();
  return true;
}

/** La app entera: si no puede dibujarse, vuelve a la de hoy; si tampoco se puede, el aviso de la página */
export class Respaldo extends Component {
  constructor(p) { super(p); this.state = { roto: false }; }
  static getDerivedStateFromError() { return { roto: true }; }
  componentDidCatch(e) {
    if ((esDeVersion(e) && recargarPorVersion()) || W.__lgRecargando) return;
    console.error('[nueva]', e);
    reportarError('nueva', e);
    if (!volverALaDeHoy() && W.__sinPagina) W.__sinPagina('Algo de la página se rompió.');
  }
  render() { return this.state.roto ? null : this.props.children; }
}

/** Cada página, aislada: una que falla dice qué pasó y deja recargar; la cáscara sigue. Con datos nuevos prueba otra vez */
class Aislada extends Component {
  constructor(p) { super(p); this.state = { roto: false }; }
  static getDerivedStateFromError() { return { roto: true }; }
  componentDidCatch(e) {
    if ((esDeVersion(e) && recargarPorVersion()) || W.__lgRecargando) return;
    console.error('[nueva:' + this.props.n + ']', e);
    reportarError('nueva-' + this.props.n, e);
  }
  componentDidUpdate(prev, prevS) {
    if (this.state.roto && prevS.roto && prev.reinicio !== this.props.reinicio) this.setState({ roto: false });
  }
  render() {
    if (!this.state.roto) return this.props.children;
    if (!this.props.pagina) return null;
    return (
      <main className="nv-rota"><div className="an">
        <p className="gr">No pude cargar esta parte</p>
        <p>Prueba de nuevo. Si sigue igual, vuelve en un rato.</p>
        <button type="button" className="lk" onClick={() => location.reload()}>Recargar</button>
      </div></main>
    );
  }
}

const Cargando = () => <main className="nv-cargando" role="status"><span>Cargando</span><i aria-hidden="true"><i /></i></main>;

// 🔎 el título que ve Google es el que queda DESPUÉS de cargar (31/12/2026): el servidor mandaba «Batallas de rap online en español» y la
// página lo cambiaba por «Under Legends». La portada y la Entrada dicen lo que la gente escribe; el Ranking, cuál es
const TITULOS = { lobby: 'Batallas de rap online en español', eventos: 'Eventos', ranking: 'Ranking', cuenta: 'Tu cuenta', perfiles: 'Perfil', llave: 'Llave', ligas: 'Ligas',
  comunidad: 'Comunidad', crews: 'Crews', tienda: 'Tienda', pase: 'Pase', videos: 'Videos', socios: 'Servidores', plazas: 'Plazas', colabora: 'Colabora', postula: 'Postulaciones',
  entrada: 'Dónde rapear online en español', guia: 'Guía', cambios: 'Changelog', tarjetas: 'Tarjetas', votar: 'Votar', avisos: 'Avisos', sueltas: 'Soporte' };

const T_RK = { global: 'Ranking global de freestyle 2026', competitivo: 'Ranking competitivo', divisiones: 'Ranking por ELO', servidores: 'Ranking de servidores', duelos: 'Ranking de duelos', podios: 'Ranking de podios',
  rachas: 'Ranking de rachas', eventos: 'Ranking de eventos', paises: 'Ranking de países', crews: 'Ranking de crews', mw: 'Ranking Most Wanted', ascensos: 'Ascensos y descensos' };

const TITULOS_EN = { 'Batallas de rap online en español': 'Online rap battles in Spanish', 'Dónde rapear online en español': 'Rap online in Spanish', 'Ranking global de freestyle 2026': 'Global freestyle ranking 2026', 'Ranking competitivo': 'Competitive ranking', 'Ranking por ELO': 'ELO ranking',
  'Ranking de servidores': 'Server ranking', 'Ranking de duelos': 'Duels ranking', 'Ranking de podios': 'Podium ranking', 'Ranking de rachas': 'Streak ranking', 'Ranking de eventos': 'Events ranking', 'Ranking de países': 'Country ranking', 'Ranking de crews': 'Crew ranking', 'Ranking Most Wanted': 'Most Wanted ranking', 'Ascensos y descensos': 'Promotions and relegations', Eventos: 'Events', 'Tu cuenta': 'Your account', Perfil: 'Profile', Llave: 'Bracket', Ligas: 'Leagues', Comunidad: 'Community', Tienda: 'Store', Pase: 'Pass', Servidores: 'Servers', Plazas: 'Cyphers',
  Colabora: 'Collaborate', Postulaciones: 'Applications', 'Guía': 'Guide', Tarjetas: 'Cards', Votar: 'Vote', Avisos: 'Notifications', Soporte: 'Support' };

export default function App() {
  const [D, setD] = useState(() => W.D || null);
  const [muro, setMuro] = useState(null);
  const [ahora, setAhora] = useState(() => new Date());
  const [yo, setYo] = useState(quienMira);
  const [hash, setHash] = useState(rutaHash);
  notarRuta(hash); // ← la pila de «Volver» (volver.jsx)
  const [sigoV, setSigoV] = useState(0);
  const [perfV, setPerfV] = useState(0);
  const [, setUiN] = useState(0);
  usarCss('n-mueve', cssMueve);
  const calma = useCalma();
  const axCls = useAccesible(), X = useAjx();

  useEffect(() => {
    const datos = () => { setD(W.D || null); setAhora(new Date()); setYo(quienMira()); };
    const pon = () => { espera = false; setYo(quienMira()); setHash(rutaHash()); };
    let donde = rutaHash(), turno = 0, espera = false, primera = true;
    // 🚪 al ir a otra página: el trazo de arriba sale ya (mueve.js), la de antes se queda a la vista mientras la nueva se baja, y
    // cambian de una sola vez. Así no hay un «Cargando» en negro en medio; sólo sale si tarda más de 2,5 s
    const ruta = () => {
      const h = rutaHash(), r = leerRuta(h), otra = r.pagina !== leerRuta(donde).pagina;
      donde = h;
      const falta = faltaDe(r);
      if (!otra && (primera || !falta)) { primera = false; if (!espera) pon(); return; }
      primera = false;
      const t = ++turno, va = sale(), esta = () => { if (t === turno) pon(); };
      const sigue = () => { if (document.hidden) esta(); else requestAnimationFrame(() => setTimeout(esta, 0)); };
      espera = true;
      ENTRA.hasta = performance.now() + 2600;
      if (otra) W.dispatchEvent(new CustomEvent('lg:va', { detail: r.pagina }));
      if (!falta) { if (va) sigue(); else esta(); return; }
      Promise.race([falta, new Promise((ok) => setTimeout(ok, 2500))]).then(sigue, sigue);
    };
    const cuenta = () => setYo(quienMira());
    const sigo = () => setSigoV((v) => v + 1);
    const ajustes = () => setAhora(new Date());
    const ui = () => setUiN((n) => n + 1);
    let visto = null;
    const perf = () => { const p = W.PERF || null; if (p && p !== visto) { visto = p; setPerfV((v) => v + 1); } };
    const oyentes = [['lg:datos', datos], ['lg:ruta', ruta], ['hashchange', ruta], ['lg:dir', ruta], ['storage', ruta],
      ['lg:cuenta', cuenta], ['lg:verif', cuenta], ['lg:mods', cuenta], ['lg:sigo', sigo], ['lg:ajustes', ajustes], ['lg:ui', ui], ['lg:perfiles', perf]];
    oyentes.forEach(([e, f]) => W.addEventListener(e, f));
    // la cañería pudo pintar entre que se envolvió y este efecto: se lee una vez lo que haya
    ruta();
    if (W.D) datos();
    perf();
    // si los datos no llegan nunca, el aviso de la página
    const t0 = Date.now();
    const plazo = setInterval(() => {
      if (W.D || W.__sinDatos) { clearInterval(plazo); return; }
      if (Date.now() - t0 > 15000) {
        clearInterval(plazo);
        W.__sinPorPlazo = true;
        if (W.__sinPagina) W.__sinPagina('El servidor no contestó.');
      }
    }, 400);
    // el reloj, sólo con la pestaña a la vista
    let ultTic = Date.now();
    const tic = () => { ultTic = Date.now(); setAhora(new Date()); };
    const reloj = setInterval(() => { if (!document.hidden) tic(); }, 60000);
    const alVolver = () => { if (!document.hidden && Date.now() - ultTic >= 60000) tic(); };
    document.addEventListener('visibilitychange', alVolver);
    return () => {
      oyentes.forEach(([e, f]) => W.removeEventListener(e, f));
      document.removeEventListener('visibilitychange', alVolver);
      clearInterval(plazo); clearInterval(reloj);
    };
  }, []);

  useEffect(() => { anotarVisita(); vigilarAlDia(); }, []);

  // el muro, cada 5 minutos con la pestaña a la vista
  useEffect(() => {
    let vivo = true;
    const pedir = () => fetch('/api/muro', { headers: { accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : null)).then((m) => { if (vivo && m) setMuro(m); }).catch(() => {});
    pedir();
    const t = setInterval(() => { if (document.visibilityState === 'visible') pedir(); }, 300000);
    return () => { vivo = false; clearInterval(t); };
  }, []);

  // 🚪 LA PUERTA: pedir tu racha cuenta el día y trae si esta cuenta ve la página nueva (`nueva: 1`). Con una respuesta
  // buena se guarda o se borra la marca que lee el primer script; si la respuesta falla, no se toca nada
  const cuentaId = yo && yo.dc && yo.dc.id ? String(yo.dc.id) : '';
  useEffect(() => {
    if (!cuentaId) return undefined;
    const f = () => {
      const R = W.RACHA;
      if (!R || !R.racha) return;
      try {
        if (R.nueva) localStorage.setItem('lg:nueva', JSON.stringify({ id: cuentaId, t: Date.now() }));
        else localStorage.removeItem('lg:nueva');
      } catch (e) { /* sin almacenamiento */ }
    };
    W.addEventListener('lg:racha', f);
    if (W.RACHA === undefined) pedirRacha(); else f();
    return () => W.removeEventListener('lg:racha', f);
  }, [cuentaId]);

  const ruta = useMemo(() => leerRuta(hash), [hash]);
  // un link viejo: se abre lo de ahora y la barra queda con la dirección de ahora
  useEffect(() => {
    if (!ruta.vieja) return;
    try { history.replaceState(history.state, '', W.urlLG ? W.urlLG(ruta.vieja) : ruta.vieja); } catch (e) { /* queda la dirección */ }
  }, [ruta.vieja]);

  // 🔑 lo que es para verificados (puerta.js): a quien no tiene cuenta, el Lobby es la portada; lo demás, la puerta
  const cerrada = esCerrada(ruta, yo);
  const aLaPortada = cerrada && !ruta.pagina && !yo.dc;
  useEffect(() => {
    if (!aLaPortada) return;
    try { history.replaceState(history.state, '', W.urlLG ? W.urlLG('#/entrada') : '#/entrada'); } catch (e) { return; }
    W.dispatchEvent(new Event('lg:ruta'));
  }, [aLaPortada]);

  // las ligas y el calendario entero llegan aparte, como hoy
  const [ligasL, setLigasL] = useState(null);
  useEffect(() => {
    if (!D || D.ligas) return undefined;
    let vivo = true, t = 0, espera = 30000;
    const pide = () => pedirLigas(D.sello).then((x) => {
      if (!vivo) return;
      if (x && x.lobby) setLigasL(x.lobby);
      else if (!x) { t = setTimeout(pide, espera); espera = Math.min(espera * 2, 300000); }
    });
    pide();
    return () => { vivo = false; clearTimeout(t); };
  }, [D && D.sello]); // eslint-disable-line react-hooks/exhaustive-deps
  const [calE, setCalE] = useState(null);
  const pideCal = ruta.pagina === 'eventos' || ruta.pagina === 'llave';
  useEffect(() => {
    if (!D || !D.cal_desde || (!pideCal && !calE)) return undefined;
    let vivo = true;
    pedirCalendario(D.sello).then((x) => { if (vivo && x) setCalE(x); });
    return () => { vivo = false; };
  }, [D && D.sello, pideCal]); // eslint-disable-line react-hooks/exhaustive-deps
  const D2 = useMemo(() => {
    const d = D && !D.ligas && ligasL ? Object.assign({}, D, { ligas: ligasL }) : D;
    return juntarCalendario(d, calE);
  }, [D, ligasL, calE]);

  // tu fila, si no estás entre las 200 del lobby: viene en tu perfil
  const [yoFila, setYoFila] = useState(null);
  const fueraDe200 = !!(D2 && yo.k && !(D2.tabla || []).some((r) => r.k === yo.k));
  useEffect(() => {
    if (!fueraDe200 || typeof W.perfiles !== 'function') return undefined;
    let vivo = true;
    Promise.resolve(W.perfiles()).then((d) => {
      const pp = d && d.p && d.p[yo.k];
      const f = pp && pp.f;
      const ue = ((pp && pp.ev) || []).slice().sort((a, b) => (b[0] || 0) - (a[0] || 0))[0] || null;
      if (vivo && f && !f.solo) setYoFila(Object.assign({ k: yo.k, rk: pp.rk || null, ue }, f));
    }).catch(() => {});
    return () => { vivo = false; };
  }, [fueraDe200, yo.k]); // eslint-disable-line react-hooks/exhaustive-deps

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const liga = useMemo(() => (D2 ? new Liga(D2, muro, ahora, yo.k, aQuienSigo(), yoFila) : null), [D2, muro, ahora, yo, sigoV, yoFila, perfV]);

  // con los datos, se va la pantalla de carga (`#lg-carga`)
  useEffect(() => {
    if (!liga) return;
    const c = document.documentElement.classList;
    c.add('lg-listo');
    if (c.contains('sin-pagina') && W.__sinPorPlazo && !W.__sinDatos) { c.remove('sin-pagina'); c.add('lg-sale', 'lg-fuera'); }
  }, [!!liga]); // eslint-disable-line react-hooks/exhaustive-deps

  // la portada fija de la Entrada (web/montar.py), si se terminó abriendo otra página
  useLayoutEffect(() => { const p = ruta.pagina === 'entrada' ? null : document.getElementById('lg-por'); if (p) p.remove(); }, [ruta.pagina]);

  // cada página abre arriba (el perfil va a su lugar solo)
  const lugar = ruta.pagina + '/' + (ruta.pagina === 'r' || ruta.pagina === 'ranking' || ruta.pagina === 'eventos' ? '' : ruta.partes[0] || '');
  // ⚠️ `instant`: la página lleva `scroll-behavior: smooth`, y viniendo de abajo se veía subir rodando la que recién entraba (30/12/2026)
  useLayoutEffect(() => { if (VUELVE.a === null) W.scrollTo({ top: 0, behavior: 'instant' }); }, [lugar]);
  // ↩️ y si se volvió atrás, donde estaba (altura.js)
  useLayoutEffect(() => { volverAlLugar(); }, [hash]);

  // qué se abre, una vez por día; y «estoy en la página»
  const seccion = (cerrada ? 'puerta-' : '') + seccionDe(ruta);
  const [aqui] = useState(() => ({ s: seccion, o: null }));
  aqui.s = seccion;
  const suSv = ruta.pagina === 'sv' ? String(ruta.partes[0] || '').toUpperCase() : '';
  useEffect(() => { anotarSeccion(seccion); if (suSv) anotarSeccion('sv-' + suSv); }, [seccion, suSv]);
  // el orden importa: primero de dónde llegó, después qué abrió
  useEffect(() => { llego(); }, []);
  useEffect(() => { abrio(seccion); }, [seccion]);
  useEffect(() => escucharToques(() => aqui.s), []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (liga) nombresDeLaLiga(liga); }, [liga]);
  // qué opciones hay en esta parte, cuando ya está dibujada y quieta
  useEffect(() => { if (!liga) return undefined; const t = setTimeout(() => (W.requestIdleCallback || setTimeout)(() => anotarOpciones(aqui.s)), 7000); return () => clearTimeout(t); }, [seccion, !liga]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { aqui.o = estoyAqui(() => aqui.s); return () => { if (aqui.o) aqui.o.parar(); aqui.o = null; }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const t = setTimeout(() => { if (aqui.o) aqui.o.avisar(30000); }, 3000); return () => clearTimeout(t); }, [seccion]); // eslint-disable-line react-hooks/exhaustive-deps

  // 🧭 los tres toques (toques.jsx): se baja sólo si falta ofrecérselo o si lo pidieron desde la Guía
  const [toques, setToques] = useState(() => faltanToques() || pidenToques());
  useEffect(() => { const f = () => setToques(true); W.addEventListener('lg:toques', f); return () => W.removeEventListener('lg:toques', f); }, []);
  const sinToques = useCallback(() => setToques(false), []);
  // 👋 «¿Primera vez en la Liga?», para quien aterriza en un link (llegada.jsx)
  const [aterriza, setAterriza] = useState(() => PRIMERA_VISITA && !!LLEGADA && (tuto() || {}).franja !== 'no');
  const sinLlegada = useCallback(() => setAterriza(false), []);
  useDeAntes();

  // el título de la pestaña (un perfil pone el suyo)
  // el título de la pestaña vive fuera de lo que traduce ingles.js
  useEffect(() => { const t = (ruta.nombre === 'ranking' && T_RK[ruta.partes[0]]) || TITULOS[ruta.nombre]; if (t) document.title = ((enIngles() && TITULOS_EN[t]) || t) + ' · Under Legends'; }, [ruta.nombre, ruta.partes[0]]);

  // una ruta que la página nueva todavía no tiene: la abre la de hoy. Normalmente lo resuelve el primer script antes de
  // llegar aquí; esto es la red por si se llegó igual
  const Pagina = ruta.nombre ? PAGINAS[ruta.nombre] : null;
  useEffect(() => {
    if (Pagina || !D) return;
    if (!volverALaDeHoy() && W.__sinPagina) W.__sinPagina('Esa parte todavía no está en esta versión.');
  }, [!Pagina, !!D]); // eslint-disable-line react-hooks/exhaustive-deps

  // ♿ lo de Tu cuenta → La app: letra grande, alto contraste, modo daltónico y «menos animaciones». Las mismas clases que hoy
  const ax = (calma ? ' calma' : '') + axCls + clasesAjx(X), tema = temaPuesto();
  if (!liga) return null;
  const reinicio = ((D && D.sello) || '') + '|' + lugar + '|' + perfV;
  return (
    <LigaCtx.Provider value={liga}>
      <div className={'nv' + ax + (tema ? ' tm' : '')} data-tema={tema || undefined} style={Object.assign({}, X.datos ? null : escenasCss(liga), estiloAjx(X, (liga.d && liga.d.r2) || ''), tema ? varsTema(tema, (liga.d && liga.d.r2) || '') : null)} data-pagina={ruta.nombre || undefined}>
        {liga ? <Aislada n="aperturas" reinicio={reinicio}><PuenteAperturas liga={liga} k={yo.k} ir={ir} /></Aislada> : null}
        <Aislada n="probando" reinicio={reinicio}><Probando dc={yo.dc} r2={(liga && liga.d && liga.d.r2) || ''} ruta={ruta} seccion={seccion} ir={ir} /></Aislada>
        {/* la Entrada no lleva la barra de aviso: taparía la suya */}
        {ruta.pagina === 'entrada' ? null : <Aislada n="avisoweb" reinicio={reinicio}><AvisoWeb dc={yo.dc} /></Aislada>}
        <Aislada n="cascara" reinicio={reinicio}>
          <Cascara liga={liga} ruta={ruta} ir={ir} dc={yo.dc} cerrada={cerrada}>
            {aLaPortada ? <Cargando /> : cerrada ? (
              <Aislada n="puerta" pagina reinicio={reinicio} key="puerta">
                <Suspense fallback={<Cargando />}><Puerta liga={liga} ruta={ruta} dc={yo.dc} ir={ir} /></Suspense>
              </Aislada>
            ) : Pagina ? (
              <Aislada n={ruta.nombre} pagina reinicio={reinicio} key={ruta.nombre}>
                <Suspense fallback={<><Baja /><Cargando /></>}><Pagina liga={liga} ruta={ruta} ir={ir} /><Llega ruta={ruta} lugar={lugar} /></Suspense>
              </Aislada>
            ) : <Cargando />}
          </Cascara>
        </Aislada>
        {toques && !cerrada && ruta.nombre === 'lobby' && (!X.sinflo || pidenToques()) ? <Aislada n="toques" reinicio={reinicio}><Suspense fallback={null}><Toques liga={liga} dc={yo.dc} ir={ir} alCerrar={sinToques} /></Suspense></Aislada> : null}
        {aterriza && !cerrada && !X.sinflo ? <Aislada n="llegada" reinicio={reinicio}><Suspense fallback={null}><Llegada ruta={ruta} dc={yo.dc} alCerrar={sinLlegada} /></Suspense></Aislada> : null}
        <Aislada n="version" reinicio={reinicio}><Version ruta={ruta} ir={ir} /></Aislada>
      </div>
    </LigaCtx.Provider>
  );
}
