// El Lobby de la página nueva: lo primero que ve cada uno. Tu nombre, tu tarjeta en el medio y lo tuyo alrededor.
// Las clases son las de la maqueta; su CSS es `lobby.css`, todo bajo `.lb`.
//
// Tres situaciones, por quién mira: nuevo (sin cuenta), sin verificar (con cuenta, sin nombre guardado) y verificado.
// ⚠️ Sin dato no hay pieza: cada bloque se apaga solo si no tiene con qué. Nada de aquí es de ejemplo.
// ⚠️ Una sola ventana sola por día (`unaPorDia()`): lo demás espera a que lo toquen.
// ✍️ la letra a mano sale de la página misma: la regla de seguridad (`font-src` de _headers) no deja traerla del R2 (28/12/2026)
import LETRA_MANO from '../letras/caveat-brush.woff2?url';
import { abrirPremium, nombreLetra, useLetraMia, useYaPremium } from '../premium.jsx';
import { cargarLetra } from '../letras/muestras.js';
import { cerrada as yaCerrada, cerrarLaDeHoy, cierra, quiereCamino, unaPorDia, useCuentaLeida } from '../una_dia.js';
import { LoQuePaso } from './lobby_paso.jsx';
import { ParaTiLobby } from './lobby_eventos.jsx';
import { useAjx } from '../ajustes_nueva.js';
import { ver } from '../../visto.js';
import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { usarCss } from '../../css.js';
import css from './lobby.css?inline';
import { PAIS, limpio, mult, num, quienMira, siglaDe, utc } from '../../liga.js';
import { cobrarRacha, useRacha } from '../../racha.js';
import { dondeEstoy, enFrase, nombreDe as nombreComp, pedirCompetencias, todasLasLigas } from '../../competencias_datos.js';
import { useCruce } from '../cruce.js';
import { avance, usePase } from '../../pase.js';
import { linksDe, useAhora } from '../../ahora_mismo.jsx';
import { abrirPrimero, useDrops } from '../../drops.jsx';
import { Boton, Cara, Escudo, Foto, Hoja, escena } from '../piezas.jsx';
import { AltoFijo } from '../alto.jsx';
import { trasAcomodar, trasLetras } from '../medida.js';
import { PorPartes, cargando } from '../partes.jsx';
import { perezosa } from '../perezosa.js';
import { faltaAnotarse } from './anotarse_estado.js';
import { callaBeat, suenaBeat } from './lobby_beat.js';
import { VentanaRapear, svDe } from './lobby_rapea.jsx';
import { Portada } from './lobby_portada.jsx';
import { useAncha } from './comunidad_util.jsx';
import { armarCal, formatoTxt, hacerEstado, idMsg, llaveEnVivo, tituloDe } from './eventos_util.jsx';
import { estadoLiga } from './ligas_util.jsx';
import { CuadroLigas, LosQueMandan, MiCrew, Noticias, Plazas, Publicaciones, Rueda, UltimaHora } from './lobby_piezas.jsx';
import { BotonAnotar, VentanaAnotar, usarCssAnotar, useAnotarse, useVueltaAnotar } from './eventos_anotar.jsx';
import { bajarPlazas, plazasListas } from '../plazas_datos.js';
import { quieto } from '../../anima.js';
import { Cifras, Graf } from '../grafiti.jsx';

// las historias se bajan aparte, con el Lobby ya dibujado; mientras tanto (o si fallan) quedan los servidores solos
const AlInicio = lazy(() => import('./lobby_promo.jsx').catch(() => ({ default: () => null })));
const Historias = perezosa(() => import('../historias.jsx').catch(() => ({ default: () => null })));

/** Al llegar desde otra página se espera (poco) lo que cambiaría la primera pantalla a la vista: tus historias y si ya te anotaste */
export const antes = () => {
  const h = Historias.falta(), a = faltaAnotarse();
  return h || a ? Promise.all([h, a && Promise.race([a, new Promise((ok) => { setTimeout(ok, 700); })])]) : null;
};

/** El nombre de una sala sin sus adornos de adelante («・ Cypher», «⌈⌋ 1vs1»). */
const canal = (n) => { const t = limpio(n); return t.replace(/^[^\p{L}\p{N}]+/u, '') || t; };
/** Y sin la explicación entre paréntesis («Freestyle Libre (Rapeas hasta que el otro pare)»): en el cuadrito y en el título no cabe */
const sala = (n) => canal(n).replace(/\s*\([^)]*\)?\s*$/, '') || canal(n);
const coma1 = (x) => (Math.round(x * 10) / 10).toFixed(1).replace('.', ',').replace(/,0$/, '');

const W = typeof window !== 'undefined' ? window : {};
const CARTAS = ['temporada', 'competitivo', 'servidor', 'pais'];
const NOMBRE_CARTA = { temporada: 'Temporada', competitivo: 'Competitiva', servidor: 'Servidor', pais: 'País' };


const nombreSv = (liga, sv) => ((liga.svs[sv] || {}).nombre) || siglaDe(sv);
const abrirAfuera = (u) => { if (/^https:\/\//.test(String(u || ''))) W.open(u, '_blank', 'noopener'); };

/** Lo que cada uno votó (`window.ENC_MIO`, de la cañería), al día con `lg:enc` */
function useMisVotos() {
  const [, setN] = useState(0);
  useEffect(() => {
    const f = () => setN((n) => n + 1);
    W.addEventListener('lg:enc', f);
    return () => W.removeEventListener('lg:enc', f);
  }, []);
  return { mio: W.ENC_MIO || {}, est: W.ENC_EST || {} };
}
/** El saldo de Puntos de Tienda (`window.BILL`), o `null` si no llegó o no hay cuenta */
function useSaldo(dc) {
  const [, setN] = useState(0);
  useEffect(() => {
    if (!dc) return undefined;
    const f = () => setN((n) => n + 1);
    W.addEventListener('lg:precios', f);
    if (!(W.BILL && W.BILL.ok) && typeof W.pedirBilletera === 'function') { try { W.pedirBilletera(false); } catch (e) { /* sin saldo */ } }
    return () => W.removeEventListener('lg:precios', f);
  }, [dc && dc.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return dc && W.BILL && W.BILL.ok ? Number(W.BILL.saldo) || 0 : null;
}
/** Las plazas con fecha (`/api/plazas`, sin ubicación: no se pide permiso para esto) */
function usePlazas() {
  const [d, setD] = useState(plazasListas);
  useEffect(() => {
    let vivo = true;
    bajarPlazas().then((j) => { if (vivo && j) setD(j); });
    return () => { vivo = false; };
  }, []);
  return d;
}

/**
 * La letra a mano de las misiones («Caveat Brush», la de la maqueta). Un `@font-face` dentro del shadow root no se
 * registra: se carga en el documento, una vez, desde nuestro R2 (nada de fuentes por CDN). Sin el archivo, la lista
 * sale con Archivo, como hasta ahora.
 */
let letraMano = false;
function useLetraMano() {
  const [hay, setHay] = useState(() => { try { return !!(document.fonts && document.fonts.check("27px 'Caveat Brush'")); } catch (e) { return false; } });
  useEffect(() => {
    if (letraMano || typeof FontFace === 'undefined' || !document.fonts) return;
    letraMano = true;
    try {
      const f = new FontFace('Caveat Brush', "url('" + LETRA_MANO + "') format('woff2')", { weight: '400', display: 'swap' });
      f.load().then((x) => { document.fonts.add(x); setHay(true); }).catch(() => {});
    } catch (e) { /* sin la letra, sigue con Archivo */ }
  }, []);
  return hay;
}

// ── las comunidades y cuánto valen ahí tus puntos esta semana ──
function Comunidades({ liga, ir }) {
  const svs = useMemo(() => Object.values(liga.svs || {}).map((s) => {
    const m = liga.pre ? null : liga.multEn(s.sv, liga.ahora);
    return { sv: s.sv, x: m && m.esta ? Number(m.x) || 1 : 1 };
  }).sort((a, b) => b.x - a.x || siglaDe(a.sv).localeCompare(siglaDe(b.sv))), [liga]);
  const caja = useRef(null);
  const [mas, setMas] = useState([false, false]);
  useEffect(() => {
    const c = caja.current;
    if (!c) return undefined;
    const mira = () => { const u = c.querySelector('ul'); if (!u) return; const a = u.scrollLeft > 6, b = u.scrollLeft + u.clientWidth < u.scrollWidth - 6; setMas((x) => (x[0] === a && x[1] === b ? x : [a, b])); };
    // la fila cambia cuando llegan las historias: `scroll` no burbujea, por eso va en captura
    c.addEventListener('scroll', mira, true); W.addEventListener('resize', mira);
    let no = trasAcomodar(c, mira);
    const o = new MutationObserver(() => { no(); no = trasAcomodar(c, mira); }); o.observe(c, { childList: true, subtree: true });
    return () => { c.removeEventListener('scroll', mira, true); W.removeEventListener('resize', mira); o.disconnect(); no(); };
  }, []);
  const mover = (d) => { const u = caja.current && caja.current.querySelector('ul'); if (u) u.scrollBy({ left: d * u.clientWidth * 0.7, behavior: quieto() ? 'instant' : 'smooth' }); };
  // con la pantalla de carga puesta, las historias se arman un poco después; al volver de otra página ya están bajadas y salen de una vez
  const [listo, setListo] = useState(() => !cargando() && !Historias.falta());
  useEffect(() => { if (listo) return undefined; const r = setTimeout(() => setListo(true), 600); return () => clearTimeout(r); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!svs.length) return null;
  const solos = (
    <>
      <ul>{svs.map((s) => (
        <li key={s.sv}><button type="button" onClick={() => ir('sv/' + encodeURIComponent(siglaDe(s.sv)))} aria-label={nombreSv(liga, s.sv) + (s.x > 1 ? ', ' + mult(s.x) + ' esta semana' : '')}>
          <span className="aro"><Escudo sv={s.sv} t={46} className="lb-aro" /></span>
          {s.x > 1 ? <i>{mult(s.x)}</i> : null}
          <b>{siglaDe(s.sv)}</b>
        </button></li>
      ))}</ul>
    </>
  );
  return (
    <section className="his" id="lb-his" aria-label="Historias" ref={caja}><div className="an">
      {listo ? <Suspense fallback={solos}><Historias liga={liga} ir={ir} /></Suspense> : solos}
      <button type="button" className="fle" aria-label="Historias anteriores" hidden={!mas[0]} onClick={() => mover(-1)}><i /></button>
      <button type="button" className="fle si" aria-label="Más historias" hidden={!mas[1]} onClick={() => mover(1)}><i /></button>
    </div></section>
  );
}

// ── el escenario ──
/** El nombre, sin pasar de un tercio del alto ni de la mitad del ancho de la pantalla. En dos renglones si es largo y tiene dos palabras.
 * ⚠️ En el celular hay un tope aparte: con tres letras («DLX») se comía la pantalla y no se veía lo demás (Dlx, 29/12/2026)
 * `letra`: la de su AKA, si es Premium. `tope`: el alto que no pasa (la portada del celular, donde va al lado de la tarjeta) */
function Nombre({ texto, alMedir, letra, tope }) {
  const ref = useRef(null);
  const lineas = useMemo(() => {
    const l = String(texto || '').replace(/\p{Extended_Pictographic}|\u200d|\ufe0f/gu, '').trim() || String(texto || '');
    const p = l.split(/\s+/);
    if (l.length <= 10 || p.length < 2) return [l];
    let m = 1, d = 1e9;
    for (let i = 1; i < p.length; i++) {
      const x = Math.abs(p.slice(0, i).join(' ').length - p.slice(i).join(' ').length);
      if (x < d) { d = x; m = i; }
    }
    return [p.slice(0, m).join(' '), p.slice(m).join(' ')];
  }, [texto]);
  useLayoutEffect(() => {
    const nom = ref.current;
    if (!nom) return undefined;
    let vive = true, no = () => {};
    const mira = () => {
      if (!vive) return;
      const S = [...nom.children];
      const w = Math.max(1, ...S.map((s) => s.offsetWidth)), Wd = nom.clientWidth;
      // 📱 en el celular el nombre no pasa de ahí (Dlx, 29/12: «DLX ocupa bastante espacio y no se aprecia lo demás»)
      const t = tope ? tope : W.innerWidth <= 740 ? (letra ? 76 : 88) : Math.max(110, Math.min(W.innerHeight * (W.innerHeight < 680 ? 0.27 : 0.34) * (letra ? 0.86 : 1), 400));
      // 🖥️ y en la computadora no pasa de la mitad del ancho: «DLX» respira, pero uno de siete letras llenaba la pared y ahogaba lo demás (Dlx,
      // 30/12/2026: «debería ser más pequeño… para que no sofoque todo»)
      const ancho = W.innerWidth <= 740 ? Wd : Math.min(Wd, Math.max(540, Wd * 0.46));
      const z = Math.min((100 * ancho) / w, S.length > 1 ? t * 0.62 : t);
      nom.style.fontSize = z + 'px';
      if (alMedir) alMedir(z, !!letra);
    };
    // se mide a 100 px, y recién con la página acomodada (`medida.js`): antes de pintar, así que no se ve el cambio
    const cabe = () => { nom.style.fontSize = '100px'; no(); no = trasAcomodar(nom, mira); };
    const faltaba = !letra && document.fonts && document.fonts.status !== 'loaded';
    cabe();
    if (letra) cargarLetra(letra).then(() => { if (vive) cabe(); });
    let an = W.innerWidth;
    const f = () => { if (W.innerWidth !== an) { an = W.innerWidth; cabe(); } };
    W.addEventListener('resize', f);
    const nl = faltaba ? trasLetras(cabe) : null;
    return () => { vive = false; no(); if (nl) nl(); W.removeEventListener('resize', f); };
  }, [lineas, alMedir, letra, tope]);
  const tilde = /[ÁÉÍÓÚÑáéíóúñ]/.test(lineas[0] || '');
  return <h1 className={'nom gr' + (lineas.length > 1 ? ' dos' : '') + (letra ? ' pro' : tilde ? ' lb-tilde' : '')} style={letra ? { fontFamily: "'" + letra + "',Anton,sans-serif" } : undefined} ref={ref}>{lineas.map((x, i) => <span key={i}>{x}</span>)}</h1>;
}

/** El evento que manda hoy, con la misma cuenta que la página de Eventos (agenda y anuncios juntos): lo que está en vivo
 *  y, si no, lo próximo. `{ c, vivo, cuando }` o `null` */
function eventoDeHoy(liga) {
  const cal = armarCal(liga), est = hacerEstado(liga);
  const vivos = cal.filter((c) => est(c) === 'vivo');
  const yoK = liga.yo ? liga.yo.k : '';
  const mio = (c) => !!(yoK && liga.anotados({ link: c.link }).some((x) => x.f && x.f.k === yoK));
  if (vivos.length) { const c = vivos.find(mio) || vivos[0]; return { c, vivo: true, cuando: est.cuando(c), mio: mio(c), cal }; }
  const prox = cal.filter((c) => est(c) === 'prox').sort((a, b) => utc(est.cuando(a)) - utc(est.cuando(b)));
  return prox.length ? { c: prox[0], vivo: false, cuando: est.cuando(prox[0]), mio: mio(prox[0]), cal } : { c: null, cal };
}
const mayus = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');

const CRUCE = {
  te_toca: ['Te toca ahora', 'Entra a la llamada: te están esperando.'],
  sigues: ['Eres el siguiente', 'Falta una batalla. Quédate cerca.'],
  esperas: ['Tu próxima batalla', 'Todavía falta. Te avisamos cuando te toque.'],
  pasaste: ['Pasaste de ronda', 'Falta saber contra quién vas.'],
};
/** ⚔️ Tu cruce en la llave en vivo: manda sobre cualquier otra cosa de la nota */
function NotaCruce({ liga, ir, x }) {
  const [arriba, abajo] = CRUCE[x.estado] || CRUCE.esperas;
  const yo = quienMira().dc;
  const van = (x.contra || []).slice(0, 4);
  return (
    <div className={'not ma2 lb-cru lb-' + x.estado}><i className="cin" />
      <p className="cu">{arriba}</p>
      <div className="lb-cc" aria-hidden="true"><Cara k={yo && yo.clave} t={64} />{van.length ? <><i>vs</i>{van.map((o) => <Cara key={o.k || o.n} k={o.k || undefined} n={o.n} t={64} />)}</> : null}</div>
      <h2 className="gr">{van.length ? 'Contra ' + van.map((o) => limpio(o.n)).join(' y ') : 'Ya estás en la próxima'}</h2>
      <p>{[x.ronda, x.sv ? 'en ' + nombreSv(liga, x.sv) : ''].filter(Boolean).join(', ')}. {abajo}</p>
      <Boton tono="n" chico onClick={() => ir('llave/v:' + x.ll)}>Ver la llave</Boton>
    </div>
  );
}

/** La nota de la izquierda: lo que está en vivo (y si estás tú), el próximo evento con su cuenta atrás, o un día sin nada */
function Nota({ liga, ir, hayAhora, ev, estado, abrirAnotar, cruce, rapear }) {
  const c = ev.c;
  if (cruce) return <NotaCruce liga={liga} ir={ir} x={cruce} />;
  if (c && ev.vivo) {
    const L = llaveEnVivo(c);
    return (
      <div className="not ma2" data-toque="evento" data-que="vivo"><i className="cin" />
        <p className="cu">{ev.mio ? 'Tu evento está en vivo' : 'En vivo ahora, en ' + nombreSv(liga, c.sv)}</p>
        <h2 className="gr">{tituloDe(liga, c, true)}</h2>
        <p>{ev.mio ? 'Estás en la lista. Mira la llave y entra cuando te llamen.' : 'Ya empezó. Entra a mirar cómo va.'}</p>
        <Boton tono="n" chico onClick={() => ir(L ? 'llave/v:' + L.id : 'eventos')}>{L ? 'Ver la llave' : 'Ver el evento'}</Boton>
      </div>
    );
  }
  if (c) {
    const m = liga.pre ? null : liga.multEn(c.sv, ev.cuando);
    const ms = utc(ev.cuando) - liga.ahora;
    const f = formatoTxt(c.mod);
    return (
      <div className="not pap" data-toque="evento"><i className="cin" />
        <p className="cu"><Escudo sv={c.sv} t={42} alt={nombreSv(liga, c.sv)} /><span>{c.sh ? 'Hoy' : mayus(liga.dia(ev.cuando))}</span></p>
        <h2 className="gr">{tituloDe(liga, c, true)}</h2>
        {!c.sh && ms > 0 && ms < 24 * 3600000 ? <p className="lb-cd">Empieza en {liga.falta(ev.cuando).toLowerCase()}</p> : null}
        <p>{[f, 'En ' + nombreSv(liga, c.sv)].filter(Boolean).join('. ')}.{m && m.x > 1 ? ' Esta semana da ' + mult(m.x) + ' de puntos.' : ''}</p>
        <BotonAnotar liga={liga} c={c} estado={estado} abrir={abrirAnotar} chico />
      </div>
    );
  }
  return (
    <div className="not pap" data-toque="evento" data-que="no"><i className="cin" />
      <p className="cu">Hoy nadie anunció evento</p>
      <h2 className="gr">Igual hay ritmo</h2>
      <p>{hayAhora ? 'Hay gente rapeando ahora mismo. Entra y suelta una.' : rapear ? 'Las salas están abiertas todo el día. Entra y suelta una.' : 'Mira lo que se viene esta semana.'}</p>
      <Boton chico onClick={() => (rapear ? rapear() : ir('eventos'))}>{rapear ? 'Rapear ahora' : 'Ver los eventos'}</Boton>
    </div>
  );
}

/** Tus tarjetas en abanico: la que tocas pasa al frente; la del frente abre tu perfil */
function Abanico({ liga, k, ir, tira }) {
  const f = liga.persona(k);
  const tengo = CARTAS.filter((c) => f && (f.c || []).includes(c));
  const [n, setN] = useState(0);
  const caja = useRef(null);
  const frente = Math.min(n, Math.max(0, tengo.length - 1));
  const L = tengo.length;
  const clase = (i) => { const o = (i - frente + L) % L; return o === 0 ? 'p0' : o === 1 ? 'p1' : o === L - 1 ? 'p3' : 'p2'; };
  const mover = (e) => {
    if (!caja.current || e.pointerType !== 'mouse') return;
    const r = caja.current.getBoundingClientRect(), b = caja.current.querySelector('.p0');
    if (!b) return;
    b.style.setProperty('--gx', (((e.clientX - r.left) / r.width - 0.5) * 18) + 'deg');
    b.style.setProperty('--gy', ((0.5 - (e.clientY - r.top) / r.height) * 10) + 'deg');
  };
  const soltar = () => { const b = caja.current && caja.current.querySelector('.p0'); if (b) { b.style.removeProperty('--gx'); b.style.removeProperty('--gy'); } };
  if (!L) return null;
  const cual = tengo[frente];
  const pais = cual === 'pais' && f.cc ? liga.paisDe(f.cc) : null;
  // lo que dice debajo: dónde vas y qué te falta, con los números de hoy
  const of = liga.oficiales(), arriba = alLado(liga, k).arriba;
  const comp = cual === 'competitivo' && f.rg ? of.filter((x) => x.rg).sort((a, b) => (b.sc || 0) - (a.sc || 0)).findIndex((x) => x.k === k) + 1 : 0;
  const sube = f.rg ? ((liga.d && liga.d.rangos) || []).filter((r) => r.min > (f.sc || 0)).sort((a, b) => a.min - b.min)[0] : null;
  const gano = f.oro || f.pod ? num(f.oro || 0) + (f.oro === 1 ? ' título' : ' títulos') + ' y ' + num(f.pod || 0) + (f.pod === 1 ? ' podio' : ' podios') : '';
  const enPais = cual === 'pais' && f.cc ? of.filter((x) => x.cc === f.cc).findIndex((x) => x.k === k) + 1 : 0;
  const dato = cual === 'temporada' ? [f.pos ? 'Puesto ' + f.pos + ' de la temporada' : 'Tu tarjeta de Temporada', arriba ? limpio(arriba.n) + ' va justo arriba de ti' : f.pos === 1 ? 'Nadie va arriba de ti' : f.pts ? num(f.pts) + ' puntos' : '']
    : cual === 'competitivo' ? [comp ? 'Puesto ' + comp + ' en el competitivo' : f.rg ? 'Rango ' + f.rg : 'Tu tarjeta Competitiva',
      f.rg && f.sc && sube ? 'Rango ' + f.rg + ', a ' + coma1(sube.min - f.sc) + ' puntos del rango ' + sube.r : f.rg ? 'Rango ' + f.rg + (f.sc && !sube ? ', el más alto' : '') : (f.evc || f.ev) ? num(f.evc || f.ev) + ' eventos' : '']
    : cual === 'servidor' ? [(f.osv ? f.osv + ' en ' : '') + nombreSv(liga, f.sv), gano ? gano + ' en la Liga' : 'Tu servidor']
    : [(f.on ? f.on + ' con ' : '') + (PAIS[f.cc] || 'Tu país'), enPais ? 'Vas ' + enPais + '.º entre los de tu país' : pais && pais.pos ? 'Va en el puesto ' + pais.pos + ' entre los países' : ''];
  return (
    <>
      <div className="fan" ref={caja} onPointerMove={mover} onPointerLeave={soltar}>
        {tengo.map((c, i) => (
          <button key={c} type="button" className={clase(i)} data-toque={i === frente ? 'tarjeta' : undefined} data-que="si" tabIndex={i === frente ? 0 : -1} aria-label={i === frente ? 'Tu tarjeta de ' + NOMBRE_CARTA[c] + '. Ver tu perfil' : 'Tarjeta de ' + NOMBRE_CARTA[c]}
            onClick={() => { soltar(); if (i === frente) ir('r/' + encodeURIComponent(k)); else setN(i); }}>
            <Foto src={liga.cartaUrl(k, c)} lazy={false} />
          </button>
        ))}
      </div>
      {tira}
      {L > 1 ? (
        <div className="pes" role="group" aria-label="Tus tarjetas">
          {tengo.map((c, i) => <button key={c} type="button" aria-pressed={i === frente} onClick={() => setN(i)}>{NOMBRE_CARTA[c]}</button>)}
        </div>
      ) : null}
      <div className="dcj"><p className="dat" id="dat" aria-live="polite"><b>{dato[0]}</b>{dato[1]}</p></div>
    </>
  );
}

/** Donde todavía no hay tarjeta: el lugar que va a ocupar, y qué hace falta */
function SinTarjeta({ titulo, texto }) {
  return (
    <>
      <div className="fan"><div className="vac" data-toque="tarjeta">
        <span className="gr">Tú</span>
        <svg viewBox="0 0 100 92" aria-hidden="true"><circle cx="50" cy="28" r="24" /><path d="M4 92c2-30 20-38 46-38s44 8 46 38z" /></svg>
        <b>{titulo}</b>
      </div></div>
      <p className="dat"><b>Aquí va tu tarjeta</b>{texto}</p>
    </>
  );
}

/** Tu fila y las dos de al lado, por puesto. Quien no viaja en las 200 del lobby las tiene en los perfiles, que App.jsx ya baja para él */
function alLado(liga, k) {
  let of = liga.oficiales(), i = of.findIndex((f) => f.k === k);
  if (i < 0 && W.PERF && W.PERF.p) {
    of = of.concat(Object.values(W.PERF.p).map((p) => p && p.f).filter((f) => f && f.pos && !liga.T[f.k])).sort((a, b) => a.pos - b.pos);
    i = of.findIndex((f) => f.k === k);
  }
  return i < 0 ? {} : { yo: of[i], arriba: of[i - 1], abajo: of[i + 1] };
}
/** A quién alcanzas y quién te alcanza, con los puntos que los separan */
function AlLado({ liga, ir, yo, arriba, abajo }) {
  const a = arriba || abajo;
  if (!yo || !a) return null;
  const mis = Number(yo.pts) || 0, d = Math.abs((Number(a.pts) || 0) - mis), n = limpio(a.n);
  const pts = (x) => num(x) + (x === 1 ? ' punto' : ' puntos');
  const atras = arriba && abajo ? Math.max(0, mis - (Number(abajo.pts) || 0)) : -1;
  return (
    <button type="button" className="vs crw lb-al" onClick={() => ir('r/' + encodeURIComponent(a.k))}>
      <Cara k={a.k} n={a.n} t={0} />
      <span><b>{arriba ? 'Alcanza a ' + n : 'Vas primero'}</b>
        <span className="bar2" style={{ '--w': Math.max(4, Math.min(100, Math.round((arriba ? mis / (Number(a.pts) || 1) : 1) * 100))) + '%', display: 'block' }}><i /></span>
        <small>{arriba ? (d ? 'Te lleva ' + pts(d) : 'Van iguales') : n + ' te sigue a ' + pts(d)}.{atras >= 0 ? ' ' + limpio(abajo.n) + (atras ? ' te sigue a ' + num(atras) : ' va igual que tú') + '.' : ''}</small></span>
    </button>
  );
}

/** Debajo de la nota: tu cruce de la semana («Contra…»); en un día sin evento, la gente de tu nivel */
function Debajo({ liga, ir, dc, C, hayEvento, ancha }) {
  const k = dc.clave;
  const D = C ? dondeEstoy(C, k) : null;
  const p = D && D.prox;
  if (p && p[1] && p[1].rival) {
    const rival = p[1].rival, n = nombreComp(liga, C, rival), w = Math.round(Math.max(0, Math.min(1, Number(p[1].p) || 0.5)) * 100);
    return (
      <button type="button" className="vs" onClick={() => ir('competencias')}>
        <Cara k={k} t={0} />
        <span><b>Contra {n}</b><span className="bar2" style={{ '--w': w + '%', display: 'block' }}><i /></span><small>{String(p[0]).replace(/ · /g, ', ')}{p[2] ? '. ' + mayus(enFrase(p[2], 'cierra en ')) : ''}</small></span>
        <Cara k={liga.existe(rival) ? rival : undefined} n={n} t={0} />
      </button>
    );
  }
  // con un evento cerca, quién tienes al lado en la temporada (Dlx, 30/12/2026: «abajo debería aparecer algo… el siguiente rival que tienes a tus
  // costados»): antes ahí no iba nada y quedaba el hueco
  if (hayEvento) return ancha ? <AlLado liga={liga} ir={ir} {...alLado(liga, k)} /> : null;
  const of = liga.oficiales(), i = of.findIndex((f) => f.k === k);
  const cerca = i < 0 ? [] : [of[i - 1], of[i + 1], of[i - 2], of[i + 2]].filter(Boolean).slice(0, 3);
  if (!cerca.length) return null;
  const ns = cerca.map((f) => limpio(f.n));
  return (
    <button type="button" className="vs tr" onClick={() => ir('rival')}>
      <div>{cerca.map((f) => <Cara key={f.k} k={f.k} n={f.n} t={0} />)}</div>
      <span><b>Pide una batalla</b><small>{ns.length > 1 ? ns.slice(0, -1).join(', ') + ' y ' + ns[ns.length - 1] + ' son' : ns[0] + ' es'} de tu nivel</small></span>
    </button>
  );
}

function Escenario({ liga, ir, dc, hayAhora, ev, estado, abrirAnotar, cruce, C, rapear }) {
  const sec = useRef(null), ancha = useAncha();
  const yaPremium = useYaPremium(), cualLetra = useLetraMia();
  const alMedir = useCallback((z, pro) => { if (sec.current) sec.current.style.setProperty('--en', (z * (pro ? 0.16 : W.innerWidth < 741 ? 0.05 : 0.22)).toFixed(1) + 'px'); }, []);
  const verificado = !!(dc && dc.clave);
  const f = verificado ? liga.persona(dc.clave) : null;
  const conCartas = !!(f && (f.c || []).some((c) => CARTAS.includes(c)));
  const crew = liga.yo ? liga.crewDe(liga.yo) : null;
  const nCrews = ((liga.d && liga.d.crews) || []).length;
  const nombre = verificado ? liga.nombreDe(dc.clave, dc.n) : dc && dc.n ? limpio(dc.n) : 'Sigues tú';
  const fondo = escena(liga, 'escena');
  const e = ev.c && !ev.vivo ? ev.c : null;
  const tira = cruce ? (
    <div className={'tir lb-' + cruce.estado}>
      <Escudo sv={cruce.sv} t={44} />
      <span><b>{(CRUCE[cruce.estado] || CRUCE.esperas)[0]}</b>{(cruce.contra || []).length ? 'Contra ' + cruce.contra.map((o) => limpio(o.n)).join(' y ') : cruce.ronda}</span>
      <button type="button" onClick={() => ir('llave/v:' + cruce.ll)}>Ver</button>
    </div>
  ) : e ? (
    <div className="tir" data-toque="evento">
      <Escudo sv={e.sv} t={44} />
      <span><b>{tituloDe(liga, e, true)}</b>{ev.vivo ? 'En vivo ahora' : e.sh ? 'Hoy' : mayus(liga.dia(ev.cuando))}</span>
      {estado && estado.on ? <button type="button" id="an2" onClick={() => abrirAnotar(e)}>{ev.mio ? 'Anotado' : 'Anotarme'}</button> : <button type="button" onClick={() => ir('eventos')}>Ver</button>}
    </div>
  ) : null;
  const debajo = !dc ? (
    <button type="button" className="vs tr" onClick={() => { if (W.urlLogin) location.href = W.urlLogin('s'); }}>
      <div><img src="/ul-192.webp" alt="" className="lb-ul" /></div>
      <span><b>Entra con tu cuenta</b><small>Para anotarte, votar y tener tu tarjeta</small></span>
    </button>
  ) : !verificado ? (
    <button type="button" className="vs tr" onClick={() => ir('cuenta/verificar')}>
      <div><img src="/ul-192.webp" alt="" className="lb-ul" /></div>
      <span><b>Verifica tu cuenta</b><small>Con eso guardamos tu nombre y tu tarjeta es sólo tuya</small></span>
    </button>
  ) : <Debajo liga={liga} ir={ir} dc={dc} C={C} hayEvento={!!ev.c} ancha={ancha} />;
  const lado = (
    <div className="lad">
      <Noticias liga={liga} ir={ir} />
      {crew ? (
        <MiCrew liga={liga} crew={crew} k={dc && dc.clave} ir={ir} />
      ) : nCrews ? (
        <button type="button" className="vs crw" onClick={() => ir('crews')}>
          <img src="/ul-192.webp" alt="" className="lb-ul" />
          <span><b>Únete a una crew</b><small>Ya hay {nCrews}. O arma la tuya con tus amigos</small></span>
        </button>
      ) : null}
    </div>
  );
  const tiraT2 = <Graf p="t2-tira" className="lb-t3" tx="Temporada 2, en febrero" />;
  const letra = verificado && yaPremium ? nombreLetra(cualLetra) : '';
  // 📱 hasta 740 px, la portada que eligió Dlx el 30/12/2026 (lobby_portada.jsx): la nota y las otras tres tarjetas no van
  if (!ancha) {
    return (
      <section className={'esn pd' + (verificado ? '' : ' nueva')}>
        <Portada liga={liga} ir={ir} dc={dc} f={f} nombre={<Nombre texto={nombre} letra={letra} tope={letra ? 54 : 58} />} carta={conCartas ? CARTAS.find((x) => f.c.includes(x)) : ''}
          ev={ev} estado={estado} abrirAnotar={abrirAnotar} cruce={cruce} textos={cruce ? CRUCE[cruce.estado] || CRUCE.esperas : null} rapear={rapear} hayAhora={hayAhora} debajo={debajo} />
        <div className="an">
          {tiraT2}
          <div className="tri">{lado}</div>
        </div>
      </section>
    );
  }
  return (
    <section className={'esn' + (verificado ? '' : ' nueva')} ref={sec}>
      {fondo ? <Foto className="fdo" src={fondo} lazy={false} fetchpriority="high" /> : null}
      {/* 🎨 pintado en la pared (Dlx, 29/12/2026: «hay que poner también en algún lado temporada 2, quizás estilo callejero») */}
      <Graf p="t2" className="lb-t2" tx="Temporada 2, en febrero" />
      {/* y al otro lado, tu puesto (Dlx, 30/12/2026: «solamente tu posición en la temporada así en grande, grafitero») */}
      {f && f.pos ? <button type="button" className="lb-pto" aria-label={'Vas en el puesto ' + f.pos + ' de la temporada. Ver el Ranking'} onClick={() => ir('ranking')}><Graf p="puesto" /><Cifras n={f.pos} /></button> : null}
      <div className="an">
        <Nombre texto={nombre} alMedir={alMedir} letra={letra} />
        <div className="tri">
          <div className="lad">
            <Nota liga={liga} ir={ir} hayAhora={hayAhora} ev={ev} estado={estado} abrirAnotar={abrirAnotar} cruce={cruce} rapear={rapear} />
            {debajo}
          </div>
          <div className="med">
            {conCartas ? <Abanico liga={liga} k={dc.clave} ir={ir} tira={tira} />
              : !dc ? <SinTarjeta titulo="Entra y empieza la tuya" texto="Entra con tu cuenta y verifícate: ahí sale la primera." />
              : !verificado ? <SinTarjeta titulo="Verifícate y sale la primera" texto="La de Servidor sale al verificarte. La de Temporada, con el nivel 1 del Pase." />
              : <SinTarjeta titulo="Llega al nivel 1 del Pase y es tuya" texto="Sale con el nivel 1 del Pase. Dos Tareas del día alcanzan." />}
            {tiraT2}
          </div>
          {lado}
        </div>
      </div>
    </section>
  );
}

/** Cuántos compiten esta semana: los de todas las ligas de la competencia */
const compiten = (C) => todasLasLigas(C).reduce((s, g) => s + ((g.t || []).length), 0);

// ── lo tuyo: cada papel con la cosa de verdad ──
const SEMANA = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
function LoTuyo({ liga, ir, dc, salas, P, saldo, C, rapear }) {
  const verificado = !!(dc && dc.clave);
  const f = verificado ? liga.persona(dc.clave) : null;
  const cartas = f ? CARTAS.filter((c) => (f.c || []).includes(c)) : [];
  const av = P && P.listo ? avance(P) : null;
  const a = salas[0] || null;
  const logos = Object.keys(liga.svs || {}).slice(0, 2);
  // qué día es hoy en la hora del este, con el lunes primero
  const hoy = (['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short' }).format(new Date(liga.ahora))) + 7) % 7;
  // las que están en marcha, contadas igual que en Ligas: con todas decía «33 ligas en juego» y allá, 12
  const todasL = liga.ligas(), vivasL = todasL.filter((L) => (L.tabla || []).length && ['juego', 'prox'].includes(estadoLiga(liga, L).c));
  const ligas = vivasL.length ? vivasL : todasL;
  const r2 = liga.d && liga.d.r2;
  return (
    <section className="doc" aria-label="Lo tuyo"><div className="an"><ul className={a ? 'lb-dr' : undefined}>
      {/* con gente en llamada ya lo dice «Suena ahora», con su botón: dos veces lo mismo (Dlx, 28/12/2026) */}
      {a ? null : <li className="riv"><button type="button" aria-haspopup={rapear ? 'dialog' : undefined} onClick={() => (rapear ? rapear() : ir('eventos'))}>
        <b className="gr">Rapear ahora</b>
        <span className="ob lgs">{logos.map((sv) => <Foto key={sv} src={liga.logo(sv)} />)}</span>
        <small>Nadie en llamada: empieza tú</small>
      </button></li>}
      <li className="pas2"><button type="button" onClick={() => ir('pase')}>
        <b className="gr">Pase Rapero</b>
        <span className="ob"><b className="num">{P && P.listo && dc ? P.nivel || 0 : (P && P.niveles) || 50}</b></span>
        <small>{P && P.listo && dc ? (av && av.falta ? 'Tu nivel. Faltan ' + num(av.falta) + ' para el que sigue' : 'Tu nivel, de ' + (P.niveles || 50)) : 'niveles con premio'}</small>
      </button></li>
      {liga.pre ? null : (
        <li className="sem"><button type="button" onClick={() => ir('competencias')}>
          <b className="gr">La Semana</b>
          <span className="ob">{SEMANA.map((d, i) => <i key={i} className={i === hoy ? 'hoy' : undefined}>{d}</i>)}</span>
          <small>{C && compiten(C) ? num(compiten(C)) + ' compiten. ' : ''}Cierra el lunes</small>
        </button></li>
      )}
      {ligas.length ? (
        <li className="lig"><button type="button" onClick={() => ir('ligas')}>
          <b className="gr">Ligas</b>
          <CuadroLigas liga={liga} L={ligas} />
          <small>{ligas.length === 1 ? limpio(ligas[0].n || ligas[0].nombre || 'Una liga') + (vivasL.length ? ' está en marcha' : '') : ligas.length + (vivasL.length ? ' ligas en marcha' : ' ligas en la temporada')}</small>
        </button></li>
      ) : null}
      {cartas.length ? (
        <li className="inv"><button type="button" onClick={() => ir('inventario')}>
          <b className="gr">Inventario</b>
          <span className="ob">{cartas.slice(0, 2).map((c) => <Foto key={c} src={liga.cartaUrl(dc.clave, c, true, true)} />)}</span>
          <small>Viste tu tarjeta</small>
        </button></li>
      ) : null}
      <li className="tie"><button type="button" onClick={() => ir('tienda')}>
        <b className="gr">Tienda</b>
        <span className="ob">{r2 ? <Foto src={r2 + '/web/camiseta-real.webp'} /> : null}</span>
        <small>{saldo !== null ? 'Tienes ' + num(saldo) + (saldo === 1 ? ' punto' : ' puntos') : 'Viste tu tarjeta con tus puntos'}</small>
      </button></li>
      {verificado && f ? (
        <li className="nus"><button type="button" onClick={() => ir('r/' + encodeURIComponent(dc.clave))}>
          <b className="gr">Tus números</b>
          <span className="ob"><b className="num">{num(f.oro || 0)}</b></span>
          <small>{f.ev ? (f.oro === 1 ? 'título' : 'títulos') + ' y ' + num(f.pod || 0) + (f.pod === 1 ? ' podio' : ' podios') : 'Empiezan con tu primer evento'}</small>
        </button></li>
      ) : null}
    </ul></div></section>
  );
}

// ── gana algo hoy ──
function Racha({ R }) {
  const [ocup, setOcup] = useState(false);
  const [msg, setMsg] = useState('');
  if (!R || !R.racha) return null;
  const hoy = (R.premios || []).find((x) => x[0] === R.hoy) || null;
  const dias = Number(R.racha.actual) || 0;
  const cobrar = async () => {
    setOcup(true); setMsg('');
    const j = await cobrarRacha('dia').catch(() => null);
    setOcup(false);
    setMsg(j && j.cobrado ? 'Listo. Mañana hay más.' : 'No pude cobrarlo. Prueba de nuevo.');
  };
  return (
    <p className="rac">
      <span>{dias > 1 ? 'Llevas ' + dias + ' días seguidos' : dias === 1 ? 'Primer día. Vuelve mañana' : 'Hoy empieza tu racha'}</span>
      {hoy && (hoy[3] || hoy[2]) ? <button type="button" className="cmt" disabled={ocup || !!hoy[2] || !hoy[3]} onClick={cobrar}>{hoy[2] ? 'Cobrado' : ocup ? 'Cobrando' : 'Cobrar lo de hoy'}</button> : null}
      {msg ? <span role="status">{msg}</span> : null}
    </p>
  );
}

// 🌱 «Tus primeros 7 días» (`BIENVENIDA` de bot/avisos.js, Dlx 13/10/2026: «hacer así también uno especial para los nuevos»): va en vez de
// la racha mientras dura. Un paso por día, y cada uno paga Puntos. En esta página faltaba: el servidor lo mandaba y nadie lo leía (31/12/2026)
const IR_DIAS = { seguir: 'ranking', campana: 'ajustes/avisos', llave: 'eventos', verificar: 'cuenta/verificar', anotarse: 'eventos' };
function PrimerosDias({ B, ir }) {
  const [ocup, setOcup] = useState(false);
  const [msg, setMsg] = useState('');
  const p = (B.pasos || [])[B.paso];
  if (!p) return null;
  const n = B.paso + 1, de = B.pasos.length, que = p[2].charAt(0).toLowerCase() + p[2].slice(1), va = IR_DIAS[p[1]];
  const cobrar = async () => {
    setOcup(true); setMsg('');
    const j = await cobrarRacha('bienvenida').catch(() => null);
    setOcup(false);
    setMsg(j && j.cobrado ? 'Listo: +' + num(j.cobrado) + ' Puntos.' : 'No pude cobrarlo. Prueba de nuevo.');
  };
  return (
    <p className="rac">
      <span>{'Tus primeros ' + de + ' días'}</span>
      <span className="lb-pd">{B.hoy ? 'Llevas ' + B.paso + ' de ' + de + '. Mañana viene el que sigue.' : B.hecha ? 'Paso ' + n + ': listo.' : 'Paso ' + n + ': ' + que + ' y te llevas ' + num(p[0]) + ' Puntos.'}</span>
      {B.hoy ? null : B.hecha ? <button type="button" className="cmt" disabled={ocup} onClick={cobrar}>{ocup ? 'Cobrando' : 'Cobrar ' + num(p[0])}</button>
        : va ? <button type="button" className="cmt" onClick={() => ir(va)}>Hacerlo ahora</button> : null}
      {msg ? <span role="status">{msg}</span> : null}
    </p>
  );
}

function SeBusca({ liga, ir }) {
  const sueltos = (((liga.d && liga.d.mw) || {}).b || []).filter((b) => b && b.e === 'suelto' && b.n);
  const [i, setI] = useState(0);
  if (liga.pre || !sueltos.length) return null;
  const b = sueltos[Math.min(i, sueltos.length - 1)];
  return (
    <div {...ver('buscados')} className="bus rep">
      <b className="gr">Se busca</b>
      <Cara k={b.k} n={b.n} t={0} className="lb-bi" />
      <AltoFijo justo como="p" otras={sueltos.slice(0, 5).map((x, i) => <span key={i}><b>{limpio(x.n)}</b>{x.m ? limpio(x.m).replace(/^jugó en/, 'compitió en') : ''}</span>)}><b>{limpio(b.n)}</b>{b.m ? limpio(b.m).replace(/^jugó en/, 'compitió en') : ''}</AltoFijo>
      {b.v ? <div className="ctl"><span className="gr">{num(b.v)}<small>puntos si le ganas</small></span></div> : null}
      {sueltos.length > 1 ? (
        <div className="otr" role="group" aria-label="Los otros buscados">
          {sueltos.slice(0, 5).map((x, j) => <button key={x.k || x.n} type="button" aria-pressed={j === Math.min(i, sueltos.length - 1)} aria-label={canal(x.n)} onClick={() => setI(j)}><Cara k={x.k} n={x.n} t={0} /></button>)}
        </div>
      ) : null}
      <button type="button" className="lk" onClick={() => ir('ranking/mw')}>{sueltos.length > 1 ? 'Ver los ' + sueltos.length + ' que siguen sueltos' : 'Ver cómo se le gana'}</button>
    </div>
  );
}

// en la libreta va la frase corta de la maqueta; la completa está en Misiones
const CORTA = [[/^Compite en un evento del servidor con el multiplicador más alto$/, 'Compite donde los puntos valen más'], [/^Haz podio en (\d+) eventos$/, 'Haz podio en $1'],
  [/^Gánale un duelo a (?!alguien)(.+)$/, 'Gánale al rapero $1'], [/^Gánale un duelo a /, 'Gánale a ']];
const corta = (t) => CORTA.reduce((s, [a, b]) => s.replace(a, b), limpio(t || ''));
// «lunes 28 · 11 AM» → «el lunes a las 11 AM», como en la maqueta: cierran esta misma semana, el número sobra
const hastaQue = (t) => String(t).replace(/^([a-záéíóú]+) \d+ · (.+)$/i, 'el $1 a las $2').replace(' a las 1:', ' a la 1:').replace(/ a las 1 (AM|PM)/, ' a la 1 $1');
function Misiones({ liga }) {
  const M = (liga.d && liga.d.mis) || null;
  if (liga.pre || !M || !Array.isArray(M.lista) || !M.lista.length) return null;
  const mio = liga.yo ? Object.keys(M.prog || {}).find((r) => liga.esDe(r, liga.yo.k)) : null;
  const llevo = (j) => (mio ? Number((M.prog[mio] || [])[j]) || 0 : 0);
  const lista = M.lista.slice(0, 4);
  const todas = lista.every((x, j) => llevo(j) >= x.m);
  return (
    <div {...ver('misiones')} className="lib rep" style={{ '--i': 1 }}>
      <h3 className="gr">{todas ? 'Hiciste todo' : liga.yo ? 'Tus misiones' : 'Las misiones'}</h3>
      <ul>{lista.map((x, j) => {
        const h = Math.min(llevo(j), x.m), cajas = Math.min(4, Math.max(1, Number(x.m) || 1));
        return (
          <li key={x.id || j} className={h >= x.m ? 'ok' : undefined}>
            <span className="cj" aria-label={h + ' de ' + x.m}>{Array.from({ length: cajas }, (_, q) => <i key={q} className={(x.m > 4 ? h >= x.m : q < h) ? 'si' : undefined} />)}</span>
            <span>{corta(x.t)}</span>
            {x.p ? <b>+{num(x.p)}</b> : null}
          </li>
        );
      })}</ul>
      <p className="bon">
        {todas ? (M.bono ? 'Sumaste ' + num(M.bono) + ' más. ' : '') + 'El lunes hay nuevas.' : (M.fin ? 'Hasta ' + hastaQue(liga.vence(M.fin)) + '. ' : '') + (M.bono ? 'Si haces las tres primeras, sumas ' + num(M.bono) + ' más.' : '')}
      </p>
    </div>
  );
}

function Drops({ liga, ir, dc }) {
  const D = useDrops(dc);
  const n = ((D && D.cerrados) || []).length;
  const dia = (D && D.dia) || null;
  const img = escena(liga, 'drop');
  return (
    <button type="button" className="dro rep" style={{ '--i': 2 }} onClick={(e) => { if (n) abrirPrimero(e.currentTarget); else ir(dc ? 'pase/misiones' : 'pase'); }}>
      <span className="gr" style={{ display: 'block' }}>Dragón Drops</span>
      <small>{n ? (n === 1 ? 'Tienes uno por abrir. Tócalo.' : 'Tienes ' + n + ' por abrir. Toca y abre el primero.') : dia && dia.de ? 'Cumple tus Tareas y abres uno. Van ' + (dia.pasos || 0) + ' de ' + dia.de + '.' : 'Cumple una misión y abres uno.'}</small>
      <span className="pts" id="pts">{Array.from({ length: dia && dia.de ? Math.min(8, dia.de) : 6 }, (_, q) => <i key={q} className={dia && q < (dia.pasos || 0) ? 'si' : undefined} />)}</span>
      {img ? <Foto src={img} className="cal" /> : null}
    </button>
  );
}

function VotaDoble({ liga }) {
  const E = liga.pre ? null : liga.encuesta('x2');
  const { mio, est } = useMisVotos();
  if (!E) return null;
  const mi = mio[E.id] && E.op.includes(mio[E.id]) ? mio[E.id] : '';
  const e = est[E.id] || {};
  return (
    <div className="vot rep" style={{ '--i': 3 }}>
      <b>¿Quién da el doble desde el lunes?</b>
      <div id="vot">{E.op.slice(0, 5).map((sv) => (
        <button key={sv} type="button" aria-label={nombreSv(liga, sv)} aria-pressed={mi === sv} disabled={!!mi || !!e.va} onClick={() => { if (W.votar) W.votar(E.id, sv); }}>
          <Escudo sv={sv} t={62} /><span>{siglaDe(sv)}</span>
        </button>
      ))}</div>
      <small role="status">{e.va ? 'Guardando tu voto' : mi ? 'Votaste por ' + nombreSv(liga, mi) + '. Un voto por semana: ya quedó.' : 'Toca uno para votar. Nadie ve a quién votaste.'}</small>
    </div>
  );
}

function GanaHoy({ liga, ir, dc, R, sinBus }) {
  const a = sinBus ? null : <SeBusca key="a" liga={liga} ir={ir} />;
  const b = <Misiones key="b" liga={liga} />;
  const hayA = !sinBus && !liga.pre && (((liga.d && liga.d.mw) || {}).b || []).some((x) => x && x.e === 'suelto' && x.n);
  const hayB = !liga.pre && !!(liga.d && liga.d.mis && (liga.d.mis.lista || []).length);
  const hayVoto = !liga.pre && !!liga.encuesta('x2');
  const hayC = true;
  const cols = [hayA, hayB, hayC].filter(Boolean).length;
  const hayRacha = !!(R && R.racha);
  if (!cols && !hayRacha) return null;
  return (
    <section className="gan"><div className="an">
      <div className="fil2"><h2>Gana algo hoy</h2>{dc && R && R.bienvenida ? <PrimerosDias B={R.bienvenida} ir={ir} /> : dc && dc.clave ? null : <Racha R={R} />}</div>
      {cols ? (
        <div className={'cuad lb-c' + cols + (hayA ? '' : ' lb-sin-a')}>
          {a}{b}
          {hayC ? <div className={'col' + (hayVoto ? '' : ' lb-una')}><Drops liga={liga} ir={ir} dc={dc} /><VotaDoble liga={liga} /></div> : null}
        </div>
      ) : null}
    </div></section>
  );
}

// ── suena ahora ──
const ESTILO_SALA = { boombap: 'Boombap', tempo: 'Doble tempo', drill: 'Drill', mix: 'Mix' };
function SuenaAhora({ liga, salas, fijas: F, dc }) {
  const [k, setK] = useState(0);
  const [todas, setTodas] = useState(false);
  // el título más largo manda: elegir otra sala no mueve la página
  const ati = useRef(null);
  const cinco = salas.slice(0, 5).map((s) => sala(s.n || 'Llamada') + ' en ' + nombreSv(liga, s.sv)).join('|');
  useLayoutEffect(() => {
    const m = ati.current;
    if (!m || cinco.indexOf('|') < 0) { if (m) m.style.minHeight = ''; return undefined; }
    const mide = () => {
      const c = m.cloneNode(true), g = c.querySelector('.gr');
      c.style.cssText = 'position:absolute;visibility:hidden;min-height:0;width:' + m.clientWidth + 'px';
      m.parentNode.append(c);
      const h = Math.max(...cinco.split('|').map((t) => { g.textContent = t; return c.offsetHeight; }));
      c.remove(); m.style.minHeight = h + 'px';
    };
    const no = trasAcomodar(m, mide);
    let an = W.innerWidth;
    const f = () => { if (W.innerWidth !== an) { an = W.innerWidth; mide(); } };
    W.addEventListener('resize', f);
    const nl = trasLetras(mide);
    return () => { no(); nl(); W.removeEventListener('resize', f); };
  }, [cinco]);
  if (!salas.length && !F.length) return null;
  if (!salas.length) {
    return (
      <section className="aho lb-solo-cas" id="lb-aho" aria-label="Suena ahora"><Foto className="aes" src={'/escenas/' + String(svDe(liga, F[0].g)).toLowerCase() + '.webp'} /><div className="an">
        <div className="atx"><h2>Suena ahora</h2><div className="lb-ati"><p className="gr">Falta el primero</p><p className="anu">Nadie en llamada ahora. Entra tú y se arma.</p></div>
          <Boton href={'https://discord.com/channels/' + F[0].g + '/' + F[0].c}>Unirme</Boton><small>Puedes entrar sólo a escuchar.</small></div>
        <Rueda gente={0} yo={dc} />
        <Casetes F={F} />
      </div></section>
    );
  }
  const x = salas[Math.min(k, salas.length - 1)];
  const L = linksDe(x, liga.svs[x.sv]);
  const entrar = L.canal || L.inv;
  return (
    <section className="aho" id="lb-aho" aria-label="Suena ahora">
      <Foto className="aes" src={'/escenas/' + String(x.sv).toLowerCase() + '.webp'} key={x.sv} />
      <div className="an">
        <div className="atx">
          <h2>Suena ahora</h2>
          <div className="lb-ati" ref={ati}>
            <p className="gr">{sala(x.n || 'Llamada')} en {nombreSv(liga, x.sv)}</p>
            <p className="anu"><b>{x.p}</b> en la llamada{x.m ? <>, <b>{x.m}</b> con el micro abierto</> : null}</p>
          </div>
          {entrar ? <Boton href={entrar}>Unirme</Boton> : null}
          <small>Puedes entrar sólo a escuchar.</small>
        </div>
        {salas.length > 1 ? (
          <div className="rms">
            <h3>Salas abiertas ahora</h3>
            <ul>{salas.slice(0, salas.length > 5 ? 5 : 6).map((s, i) => (
              <li key={s.g + '/' + s.c}><button type="button" className="rm" aria-pressed={i === Math.min(k, salas.length - 1)} aria-label={canal(s.n || 'Llamada') + ' en ' + nombreSv(liga, s.sv) + ', ' + s.p + ' personas'} onClick={() => setK(i)}>
                <Foto src={liga.logo(s.sv)} /><em>{s.p}</em><span>{sala(s.n || siglaDe(s.sv))}</span>
              </button></li>
            ))}{salas.length > 5 ? <li><button type="button" className="rm to" aria-haspopup="dialog" onClick={() => setTodas(true)}><b>{salas.length}</b><span>Ver todas</span></button></li> : null}</ul>
            <Hoja titulo="Salas abiertas" abierta={todas} alCerrar={() => setTodas(false)} className="lb-salas">
              <p>Cyphers, Rey de la pista y freestyle libre, de todos los servidores. Los uno contra uno, las charlas y lo privado no salen.</p>
              <ul>{salas.map((s) => { const l = linksDe(s, liga.svs[s.sv]); const u = l.canal || l.inv; return (
                <li key={s.g + '/' + s.c}><Escudo sv={s.sv} t={44} /><span><b>{canal(s.n || 'Llamada')}</b>{nombreSv(liga, s.sv)}, {s.p} en la llamada</span>{u ? <a className="un" href={u} target="_blank" rel="noopener">Unirme</a> : null}</li>
              ); })}</ul>
            </Hoja>
          </div>
        ) : null}
        <Rueda gente={x.p} hablan={x.m || 0} yo={dc} />
        <Casetes F={F} />
      </div>
    </section>
  );
}
/** Las salas que están abiertas todo el día, en casete. El casete deja oír un poco de su estilo ahí mismo (`lobby_beat.js`) y
 *  «Unirme» lleva a la llamada; se calla solo al bajar, al cambiar de pestaña o al irse. `data-suena`: la radio le hace lugar */
function Casetes({ F }) {
  const [va, setVa] = useState('');
  const caja = useRef(null);
  const corta = useCallback(() => { callaBeat(); setVa(''); }, []);
  useEffect(() => () => callaBeat(), []);
  useEffect(() => {
    if (!va) return undefined;
    const f = () => { if (document.hidden) corta(); };
    document.addEventListener('visibilitychange', f);
    const o = typeof IntersectionObserver === 'undefined' || !caja.current ? null : new IntersectionObserver((e) => { if (!e[e.length - 1].isIntersecting) corta(); });
    if (o) o.observe(caja.current);
    return () => { document.removeEventListener('visibilitychange', f); if (o) o.disconnect(); };
  }, [va, corta]);
  if (!F.length) return null;
  const toca = (e) => { if (va === e) corta(); else if (suenaBeat(e)) setVa(e); };
  return (
    <div className="cas" id="vwsal" ref={caja} data-suena={va ? '' : undefined}>
      <h3>Salas 24/7</h3>
      <p>El beat nunca para. Escúchalo aquí o únete a la llamada.</p>
      <div id="sal">{F.map((s, i) => {
        const u = 'https://discord.com/channels/' + s.g + '/' + s.c;
        return (
          <div key={s.e} data-toque={i ? undefined : 'sala'}>
            <button type="button" className={va === s.e ? 'on' : undefined} aria-pressed={va === s.e} aria-label={'Escuchar un poco de ' + ESTILO_SALA[s.e]} onClick={() => toca(s.e)}><span><b>{ESTILO_SALA[s.e]}</b><em><i /><i /></em></span></button>
            <a className="un" href={u} target="_blank" rel="noopener" aria-label={'Unirme a la sala de ' + ESTILO_SALA[s.e]}>Unirme</a>
          </div>
        );
      })}</div>
    </div>
  );
}

// ── la ventana que salta sola: una por día, y se cierra donde se abrió ──
function Sola({ ir, dc, P, espera }) {
  const [cerrada, setCerrada] = useState(false), sabe = useCuentaLeida();
  const cual = useMemo(() => {
    // 👣 quien está en sus primeros pasos tiene su camino, que ya le dice que se verifique (`camino.jsx`)
    if (!dc || quiereCamino()) return null;
    if (!dc.clave) return yaCerrada('verificar') ? null : { que: 'verificar', t: 'Verifica tu cuenta', x: 'Con eso guardamos tu nombre, sale tu tarjeta de Servidor y puedes anotarte desde aquí.', b: 'Verificarme', ir: 'cuenta/verificar' };
    // el Drop por abrir ya tiene su círculo, siempre a la vista (`flotantes.jsx`)
    const e = P && P.listo ? P.prueba : null;
    if (e && e.puede && !(P.premium && P.premium.prueba) && !yaCerrada('premium')) return { que: 'premium', t: '14 días gratis', x: 'Premium: tu AKA con su letra, más premios y todas las plazas.', b: 'Probar 14 días gratis', ir: 'pase' };
    return null;
  }, [dc, P, sabe]);
  // se decide una vez por visita: si hoy ya saltó otra cosa, esta no sale
  const [sale, setSale] = useState(null);
  // y no tapa la portada: sale al bajar de ella y se esconde al volver arriba
  const [bajo, setBajo] = useState(false), [arriba, setArriba] = useState(true);
  useEffect(() => {
    if (!cual || cerrada) return undefined;
    const f = () => {
      const r = document.getElementById('inicio-nuevo'), e = r && r.shadowRoot && r.shadowRoot.querySelector('.lb .esn');
      if (!e) return;
      const c = e.getBoundingClientRect();
      if (c.bottom < 0) setBajo(true);
      setArriba(-c.top < c.height * 0.6);
    };
    f(); W.addEventListener('scroll', f, { passive: true });
    return () => W.removeEventListener('scroll', f);
  }, [cual, cerrada]);
  useEffect(() => { if (!espera && sabe && bajo && cual && sale === null) setSale(unaPorDia(cual.que) ? cual.que : ''); }, [cual, sale, espera, bajo, sabe]);
  if (!cual || cerrada || sale !== cual.que) return null;
  const cerrar = () => { cerrarLaDeHoy(); cierra(cual.que); setCerrada(true); };
  return (
    <aside className="pop" aria-label="Aviso" style={arriba ? { visibility: 'hidden' } : undefined}>
      <button type="button" className="cer" aria-label="Cerrar" onClick={cerrar}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" /></svg></button>
      <div>
        <b className="gr">{cual.t}</b>
        <p>{cual.x}</p>
        <Boton tono="n" chico onClick={() => { cerrar(); if (cual.que === 'premium') abrirPremium(); else ir(cual.ir); }}>{cual.b}</Boton>
      </div>
    </aside>
  );
}

export default function Lobby({ liga, ruta, ir }) {
  usarCss('n-lobby', css);
  void ruta;
  const [dc, setDc] = useState(() => quienMira().dc);
  useEffect(() => {
    const f = () => setDc(quienMira().dc);
    W.addEventListener('lg:cuenta', f); W.addEventListener('lg:mods', f);
    return () => { W.removeEventListener('lg:cuenta', f); W.removeEventListener('lg:mods', f); };
  }, []);
  const R = useRacha(!!dc);
  const P = usePase(!!dc);
  const saldo = useSaldo(dc);
  const drops = useDrops(dc);
  const ahora = useAhora();
  const plazas = usePlazas();
  // 🎉 si hoy salta «lo que te pasó» (`null` mientras no se sabe)
  const [paso, setPaso] = useState(null);
  // 🏟️ la competencia de la semana: sólo con cuenta, y un rato después de cargar (no compite con la portada)
  const [C, setC] = useState(null);
  useEffect(() => {
    if (!dc || !dc.clave) return undefined;
    let vivo = true;
    const t = setTimeout(() => { pedirCompetencias().then((x) => { if (vivo && x) setC(x); }).catch(() => {}); }, 1500);
    return () => { vivo = false; clearTimeout(t); };
  }, [dc && dc.clave]); // eslint-disable-line react-hooks/exhaustive-deps
  const mano = useLetraMano();
  usarCssAnotar();
  const X = useAjx();
  const ev = useMemo(() => eventoDeHoy(liga), [liga]);
  const cruce = useCruce(R, !!(ev.vivo && ev.mio));
  const estado = useAnotarse();
  const [anotar, setAnotar] = useState(null);
  // de vuelta de «Entrar y anotarme»: la ventana de ese evento se abre sola
  const vuelta = useVueltaAnotar();
  useEffect(() => {
    if (!vuelta) return;
    const c = ev.cal.find((x) => idMsg(x.link) === vuelta);
    if (c) setAnotar(c);
  }, [vuelta, ev]);
  const salas = useMemo(() => ((ahora && ahora.ll) || []).filter((x) => x && liga.svs[x.sv] && x.p > 0).sort((a, b) => b.p - a.p), [ahora, liga]);
  const fijas = useMemo(() => ((ahora && ahora.salas) || []).filter((s) => s && ESTILO_SALA[s.e] && /^\d{15,22}$/.test(String(s.g)) && /^\d{15,22}$/.test(String(s.c))), [ahora]);
  // «Rapear ahora»: la ventana, si hay a dónde entrar
  const [rap, setRap] = useState(false);
  const rapear = salas.length || fijas.length ? () => setRap(true) : null;
  return (
    <main className={'lb' + (dc ? (dc.clave ? ' lb-ver' : ' lb-sin') : ' lb-nue') + (mano ? ' lb-mano' : '') + (X.pri === 'ev' ? ' lb-pri' : '')}>
      <Comunidades liga={liga} ir={ir} />
      {X.pri === 'ah' ? <SuenaAhora liga={liga} salas={salas} fijas={fijas} dc={dc} /> : null}
      <Escenario liga={liga} ir={ir} dc={dc} hayAhora={salas.length > 0} ev={ev} estado={estado} abrirAnotar={setAnotar} cruce={cruce} C={C} rapear={rapear} />
      <UltimaHora liga={liga} ir={ir} />
      <ParaTiLobby liga={liga} dc={dc} />
      <LoTuyo liga={liga} ir={ir} dc={dc} salas={salas} P={P} saldo={saldo} C={C} rapear={rapear} />
      <PorPartes primero={0}>
        {X.sinplz ? null : <Plazas liga={liga} ir={ir} d={plazas} />}
        <GanaHoy liga={liga} ir={ir} dc={dc} R={R} sinBus={X.sinbus} />
        {X.pri === 'ah' ? null : <SuenaAhora liga={liga} salas={salas} fijas={fijas} dc={dc} />}
        {X.sinpub && X.sinvid ? null : <Publicaciones liga={liga} ir={ir} sinVid={X.sinvid} sinGente={X.sinpub} />}
        <LosQueMandan liga={liga} ir={ir} />
      </PorPartes>
      <LoQuePaso liga={liga} ir={ir} dc={dc} P={P} alSaber={setPaso} />
      <Sola ir={ir} dc={dc} P={P} espera={paso !== false} />
      {dc && dc.clave && paso === false ? <Suspense fallback={null}><AlInicio liga={liga} ir={ir} /></Suspense> : null}
      <VentanaRapear liga={liga} ir={ir} dc={dc} salas={salas} fijas={fijas} ev={ev} estado={estado} abrirAnotar={setAnotar} abierta={rap && !!rapear} alCerrar={() => setRap(false)} />
      <VentanaAnotar liga={liga} c={anotar} estado={estado} alCerrar={() => setAnotar(null)} ir={ir} />
    </main>
  );
}
