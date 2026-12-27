// El Lobby de la página nueva: lo primero que ve cada uno. Tu nombre, tu tarjeta en el medio y lo tuyo alrededor.
// Las clases son las de la maqueta; su CSS es `lobby.css`, todo bajo `.lb`.
//
// Tres situaciones, por quién mira: nuevo (sin cuenta), sin verificar (con cuenta, sin nombre guardado) y verificado.
// ⚠️ Sin dato no hay pieza: cada bloque se apaga solo si no tiene con qué. Nada de aquí es de ejemplo.
// ⚠️ Una sola ventana sola por día (`unaPorDia()`): lo demás espera a que lo toquen.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { usarCss } from '../../css.js';
import css from './lobby.css?inline';
import { PAIS, limpio, mult, num, quienMira, siglaDe } from '../../liga.js';
import { cobrarRacha, useRacha } from '../../racha.js';
import { avance, usePase } from '../../pase.js';
import { linksDe, useAhora } from '../../ahora_mismo.jsx';
import { abrirPrimero, useDrops } from '../../drops.jsx';
import { Boton, Cara, Escudo, Foto, escena } from '../piezas.jsx';

const W = typeof window !== 'undefined' ? window : {};
const CARTAS = ['temporada', 'competitivo', 'servidor', 'pais'];
const NOMBRE_CARTA = { temporada: 'Temporada', competitivo: 'Competitiva', servidor: 'Servidor', pais: 'País' };
const DIA_CORTO = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MES_CORTO = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

const hoyET = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
/** ¿Le toca saltar sola a una ventana hoy? Una por día y por navegador: la primera que pregunta se la lleva */
function unaPorDia(que) {
  try {
    const hoy = hoyET();
    const g = JSON.parse(localStorage.getItem('lg:lobby-sola') || 'null');
    if (g && g.dia === hoy) return g.que === que && !g.cerrada;
    localStorage.setItem('lg:lobby-sola', JSON.stringify({ dia: hoy, que }));
    return true;
  } catch (e) { return false; }
}
function cerrarLaDeHoy() {
  try {
    const g = JSON.parse(localStorage.getItem('lg:lobby-sola') || 'null');
    if (g) localStorage.setItem('lg:lobby-sola', JSON.stringify(Object.assign(g, { cerrada: 1 })));
  } catch (e) { /* se cierra igual */ }
}

const nombreSv = (liga, sv) => ((liga.svs[sv] || {}).nombre) || siglaDe(sv);
const abrirAfuera = (u) => { if (/^https:\/\//.test(String(u || ''))) W.open(u, '_blank', 'noopener'); };
/** Baja hasta un bloque del Lobby (vive en el shadow root: un `#id` en la dirección no llega) */
function bajarA(desde, id) {
  const r = desde && desde.getRootNode ? desde.getRootNode() : null;
  const el = r && r.getElementById ? r.getElementById(id) : null;
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  return !!el;
}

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
  const [d, setD] = useState(null);
  useEffect(() => {
    let vivo = true;
    fetch('/api/plazas', { credentials: 'same-origin', headers: { accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : null)).then((j) => { if (vivo && j && Array.isArray(j.plazas)) setD(j); }).catch(() => {});
    return () => { vivo = false; };
  }, []);
  return d;
}

// ── las comunidades y cuánto valen ahí tus puntos esta semana ──
function Comunidades({ liga, ir }) {
  const svs = useMemo(() => Object.values(liga.svs || {}).map((s) => {
    const m = liga.pre ? null : liga.multEn(s.sv, liga.ahora);
    return { sv: s.sv, x: m && m.esta ? Number(m.x) || 1 : 1 };
  }).sort((a, b) => b.x - a.x || siglaDe(a.sv).localeCompare(siglaDe(b.sv))), [liga]);
  if (!svs.length) return null;
  const hayMult = svs.some((s) => s.x > 1);
  return (
    <section className="his" aria-label="Comunidades"><div className="an">
      <ul>{svs.map((s) => (
        <li key={s.sv}><button type="button" onClick={() => ir('sv/' + encodeURIComponent(siglaDe(s.sv)))} aria-label={nombreSv(liga, s.sv) + (s.x > 1 ? ', ' + mult(s.x) + ' esta semana' : '')}>
          <span className="aro"><Escudo sv={s.sv} t={46} className="lb-aro" /></span>
          {s.x > 1 ? <i>{mult(s.x)}</i> : null}
          <b>{siglaDe(s.sv)}</b>
        </button></li>
      ))}</ul>
      {hayMult ? <p>El número amarillo dice cuánto valen ahí tus puntos esta semana.</p> : null}
    </div></section>
  );
}

// ── el escenario ──
/** El nombre llena el ancho, sin pasar de un tercio de la pantalla. En dos renglones si es largo y tiene dos palabras */
function Nombre({ texto, alMedir }) {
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
    const cabe = () => {
      const S = [...nom.children];
      nom.style.fontSize = '100px';
      const w = Math.max(1, ...S.map((s) => s.offsetWidth)), Wd = nom.clientWidth;
      const t = Math.max(110, Math.min(W.innerHeight * (W.innerHeight < 680 ? 0.27 : 0.34), 400));
      const z = Math.min((100 * Wd) / w, S.length > 1 ? t * 0.62 : t);
      nom.style.fontSize = z + 'px';
      if (alMedir) alMedir(z);
    };
    cabe();
    let an = W.innerWidth;
    const f = () => { if (W.innerWidth !== an) { an = W.innerWidth; cabe(); } };
    W.addEventListener('resize', f);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(cabe).catch(() => {});
    return () => W.removeEventListener('resize', f);
  }, [lineas, alMedir]);
  return <h1 className={'nom gr' + (lineas.length > 1 ? ' dos' : '')} ref={ref}>{lineas.map((x, i) => <span key={i}>{x}</span>)}</h1>;
}

/** La nota de la izquierda: lo que está en vivo, el próximo evento, o un día sin nada */
function Nota({ liga, ir, hayAhora }) {
  const vivo = liga.vivo()[0] || null;
  const e = vivo || liga.luego()[0] || null;
  if (vivo) {
    return (
      <div className="not ma2"><i className="cin" />
        <p className="cu">En vivo ahora, en {nombreSv(liga, vivo.sv)}</p>
        <h2 className="gr">{limpio(vivo.nombre)}</h2>
        <p>Ya empezó. Entra a mirar cómo va.</p>
        <Boton tono="n" chico onClick={() => ir('eventos')}>Ver el evento</Boton>
      </div>
    );
  }
  if (e) {
    const anotado = !!(liga.yo && liga.anotados(e).some((x) => x.f && x.f.k === liga.yo.k));
    const m = liga.pre ? null : liga.multEn(e.sv, e.cuando);
    return (
      <div className="not pap"><i className="cin" />
        <p className="cu"><Escudo sv={e.sv} t={42} alt={nombreSv(liga, e.sv)} /><span>{e.sin_hora ? 'Pronto' : liga.dia(e.cuando)}</span></p>
        <h2 className="gr">{limpio(e.nombre)}</h2>
        <p>{[e.modalidad ? limpio(e.modalidad) : '', 'En ' + nombreSv(liga, e.sv)].filter(Boolean).join('. ')}.{m && m.x > 1 ? ' Esta semana da ' + mult(m.x) + ' de puntos.' : ''}</p>
        {anotado ? <Boton chico hecho tono="v" onClick={() => ir('eventos')}>Ya estás</Boton> : <Boton chico onClick={() => ir('eventos')}>Anotarme</Boton>}
      </div>
    );
  }
  return (
    <div className="not pap"><i className="cin" />
      <p className="cu">Hoy nadie anunció evento</p>
      <h2 className="gr">Igual hay ritmo</h2>
      <p>{hayAhora ? 'Hay gente rapeando ahora mismo. Entra y suelta una.' : 'Mira lo que se viene esta semana.'}</p>
      <Boton chico onClick={(ev) => { if (!hayAhora || !bajarA(ev.currentTarget, 'lb-aho')) ir('eventos'); }}>{hayAhora ? 'Rapear ahora' : 'Ver los eventos'}</Boton>
    </div>
  );
}

/** Tus tarjetas en abanico: la que tocas pasa al frente; la del frente abre tu perfil */
function Abanico({ liga, k, ir }) {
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
  const dato = cual === 'temporada' ? [f.pos ? 'Puesto ' + f.pos + ' de la temporada' : 'Tu tarjeta de Temporada', f.pts ? num(f.pts) + ' puntos' : '']
    : cual === 'competitivo' ? [f.rg ? 'Rango ' + f.rg : 'Tu tarjeta Competitiva', (f.evc || f.ev) ? num(f.evc || f.ev) + ' eventos' : '']
    : cual === 'servidor' ? [nombreSv(liga, f.sv), 'Tu servidor']
    : [PAIS[f.cc] || 'Tu país', pais && pais.pos ? 'Va en el puesto ' + pais.pos + ' entre los países' : ''];
  return (
    <>
      <div className="fan" ref={caja} onPointerMove={mover} onPointerLeave={soltar}>
        {tengo.map((c, i) => (
          <button key={c} type="button" className={clase(i)} tabIndex={i === frente ? 0 : -1} aria-label={i === frente ? 'Tu tarjeta de ' + NOMBRE_CARTA[c] + '. Ver tu perfil' : 'Tarjeta de ' + NOMBRE_CARTA[c]}
            onClick={() => { soltar(); if (i === frente) ir('r/' + encodeURIComponent(k)); else setN(i); }}>
            <Foto src={liga.cartaUrl(k, c)} lazy={false} />
          </button>
        ))}
      </div>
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
      <div className="fan"><div className="vac">
        <span className="gr">Tú</span>
        <svg viewBox="0 0 100 92" aria-hidden="true"><circle cx="50" cy="28" r="24" /><path d="M4 92c2-30 20-38 46-38s44 8 46 38z" /></svg>
        <b>{titulo}</b>
      </div></div>
      <p className="dat"><b>Aquí va tu tarjeta</b>{texto}</p>
    </>
  );
}

/** La hoja de noticias: lo que anunció la Liga, de a una */
function Noticias({ liga, ir }) {
  const N = ((liga.d && liga.d.novedades) || []).filter((x) => x && (x.tit || x.tx));
  const [i, setI] = useState(0);
  if (!N.length) return null;
  const x = N[Math.min(i, N.length - 1)];
  const abrir = () => {
    const u = String(x.link || '');
    if (/^#\//.test(u)) ir(u); else if (u) abrirAfuera(u); else ir('publicaciones');
  };
  return (
    <div className="dia nti">
      <div className="hj"><button type="button" onClick={abrir}>
        <span className="gr">{limpio(x.tit || '')}</span>
        {x.tx ? <p>{limpio(x.tx)}</p> : null}
      </button></div>
      {N.length > 1 ? (
        <div className="ctl">
          <span className="lb-cta">{Math.min(i, N.length - 1) + 1} de {N.length}</span>
          <button type="button" id="na" aria-label="Noticia anterior" onClick={() => setI((v) => (Math.min(v, N.length - 1) - 1 + N.length) % N.length)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" aria-hidden="true"><path d="M15 4 7 12l8 8" /></svg></button>
          <button type="button" id="ns" aria-label="Noticia siguiente" onClick={() => setI((v) => (Math.min(v, N.length - 1) + 1) % N.length)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" aria-hidden="true"><path d="m9 4 8 8-8 8" /></svg></button>
        </div>
      ) : null}
    </div>
  );
}

function Escenario({ liga, ir, dc, hayAhora }) {
  const sec = useRef(null);
  const alMedir = useCallback((z) => { if (sec.current) sec.current.style.setProperty('--en', (z * 0.22).toFixed(1) + 'px'); }, []);
  const verificado = !!(dc && dc.clave);
  const f = verificado ? liga.persona(dc.clave) : null;
  const conCartas = !!(f && (f.c || []).some((c) => CARTAS.includes(c)));
  const crew = liga.yo ? liga.crewDe(liga.yo) : null;
  const nCrews = ((liga.d && liga.d.crews) || []).length;
  const nombre = verificado ? liga.nombreDe(dc.clave, dc.n) : dc && dc.n ? limpio(dc.n) : 'Sigues tú';
  const fondo = escena(liga, 'escena');
  const e = !liga.vivo()[0] ? liga.luego()[0] || null : null;
  return (
    <section className={'esn' + (verificado ? '' : ' nueva')} ref={sec}>
      {fondo ? <Foto className="fdo" src={fondo} lazy={false} fetchpriority="high" /> : null}
      <div className="an">
        <Nombre texto={nombre} alMedir={alMedir} />
        <div className="tri">
          <div className="lad">
            <Nota liga={liga} ir={ir} hayAhora={hayAhora} />
            {!dc ? (
              <button type="button" className="vs tr" onClick={() => { if (W.urlLogin) location.href = W.urlLogin('s'); }}>
                <div><img src="/ul.png" alt="" className="lb-ul" /></div>
                <span><b>Entra con tu cuenta</b><small>Para anotarte, votar y tener tu tarjeta</small></span>
              </button>
            ) : !verificado ? (
              <button type="button" className="vs tr" onClick={() => ir('cuenta/verificar')}>
                <div><img src="/ul.png" alt="" className="lb-ul" /></div>
                <span><b>Verifica tu cuenta</b><small>Con eso guardamos tu nombre y tu tarjeta es sólo tuya</small></span>
              </button>
            ) : null}
          </div>
          <div className="med">
            {conCartas ? <Abanico liga={liga} k={dc.clave} ir={ir} />
              : !dc ? <SinTarjeta titulo="Entra y empieza la tuya" texto="Entra con tu cuenta y verifícate: ahí sale la primera." />
              : !verificado ? <SinTarjeta titulo="Verifícate y sale la primera" texto="La de Servidor sale al verificarte. La de Temporada, con el nivel 1 del Pase." />
              : <SinTarjeta titulo="Llega al nivel 1 del Pase y es tuya" texto="Sale con el nivel 1 del Pase. Dos Tareas del día alcanzan." />}
            {e ? (
              <div className="tir">
                <Escudo sv={e.sv} t={44} />
                <span><b>{limpio(e.nombre)}</b>{e.sin_hora ? 'Pronto' : liga.dia(e.cuando)}</span>
                <button type="button" onClick={() => ir('eventos')}>Anotarme</button>
              </div>
            ) : null}
          </div>
          <div className="lad">
            <Noticias liga={liga} ir={ir} />
            {crew ? (
              <button type="button" className="vs crw" onClick={() => ir('crew/' + encodeURIComponent(crew.clave || crew.crew))}>
                <img src="/ul.png" alt="" className="lb-ul" />
                <span><b>{limpio(crew.crew)}</b><small>Tu crew{crew.rk ? ', puesto ' + crew.rk : ''}{crew.gente ? '. Son ' + crew.gente : ''}</small></span>
              </button>
            ) : nCrews ? (
              <button type="button" className="vs crw" onClick={() => ir('crews')}>
                <img src="/ul.png" alt="" className="lb-ul" />
                <span><b>Únete a una crew</b><small>Ya hay {nCrews}. O arma la tuya con tus amigos</small></span>
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}

// ── lo tuyo: cada papel con la cosa de verdad ──
function LoTuyo({ liga, ir, dc, salas, P, saldo }) {
  const verificado = !!(dc && dc.clave);
  const f = verificado ? liga.persona(dc.clave) : null;
  const cartas = f ? CARTAS.filter((c) => (f.c || []).includes(c)) : [];
  const av = P && P.listo ? avance(P) : null;
  const papeles = [];
  if (salas.length) {
    const a = salas[0];
    papeles.push(
      <li className="riv" key="riv"><button type="button" onClick={(e) => { if (!bajarA(e.currentTarget, 'lb-aho')) ir('eventos'); }}>
        <b className="gr">Rapear ahora</b>
        <span className="ob lgs">{salas.slice(0, 2).map((x, i) => <Foto key={i} src={liga.logo(x.sv)} />)}</span>
        <small>{a.p} en {limpio(a.n || 'la llamada')} de {nombreSv(liga, a.sv)}</small>
      </button></li>,
    );
  }
  if (P && P.listo && P.niveles) {
    papeles.push(
      <li className="pas2" key="pas"><button type="button" onClick={() => ir('pase')}>
        <b className="gr">Pase Rapero</b>
        <span className="ob"><b className="num">{P.nivel || 0}</b></span>
        <small>{av && av.falta ? 'Tu nivel. Faltan ' + num(av.falta) + ' para el que sigue' : 'Tu nivel, de ' + P.niveles}</small>
      </button></li>,
    );
  }
  if (cartas.length) {
    papeles.push(
      <li className="inv" key="inv"><button type="button" onClick={() => ir('inventario')}>
        <b className="gr">Inventario</b>
        <span className="ob">{cartas.slice(0, 2).map((c) => <Foto key={c} src={liga.cartaUrl(dc.clave, c, true)} />)}</span>
        <small>Viste tu tarjeta</small>
      </button></li>,
    );
  }
  if (saldo !== null) {
    papeles.push(
      <li className="tie" key="tie"><button type="button" onClick={() => ir('tienda')}>
        <b className="gr">Tienda</b>
        <span className="ob"><b className="num lb-num">{num(saldo)}</b></span>
        <small>Tus Puntos de Tienda</small>
      </button></li>,
    );
  }
  if (verificado && f) {
    papeles.push(
      <li className="nus" key="nus"><button type="button" onClick={() => ir('r/' + encodeURIComponent(dc.clave))}>
        <b className="gr">Tus números</b>
        <span className="ob"><b className="num">{num(f.oro || 0)}</b></span>
        <small>{f.ev ? (f.oro === 1 ? 'título' : 'títulos') + ' y ' + num(f.pod || 0) + (f.pod === 1 ? ' podio' : ' podios') : 'Empiezan con tu primer evento'}</small>
      </button></li>,
    );
  }
  if (!papeles.length) return null;
  return <section className="doc" aria-label="Lo tuyo"><div className="an"><ul>{papeles}</ul></div></section>;
}

// ── rapea en la calle ──
function Plazas({ liga, ir }) {
  const d = usePlazas();
  const filas = useMemo(() => {
    if (!d) return [];
    const hoy = liga.diaClave(liga.ahora);
    const por = {};
    (d.plazas || []).forEach((p) => { if (p && p.ig) por[p.ig] = p; });
    return (d.eventos || []).filter((e) => e && /^\d{4}-\d{2}-\d{2}$/.test(String(e.fecha || '')) && e.fecha >= hoy && por[e.ig])
      .sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0)).slice(0, 6).map((e) => ({ e, p: por[e.ig], hoy: e.fecha === hoy }));
  }, [d, liga]);
  if (!filas.length) return null;
  return (
    <section className="pla pap cla" aria-label="Rapea en la calle">
      <i className="ras" style={{ top: -43 }} />
      <div className="an">
        <div className="fil2"><h2>Rapea en la calle</h2><button type="button" className="lk" onClick={() => ir('plazas')}>Ver el mapa</button></div>
        <ul id="plz">{filas.map(({ e, p, hoy }) => {
          const [a, m, dd] = e.fecha.split('-').map(Number);
          const sem = new Date(Date.UTC(a, m - 1, dd)).getUTCDay();
          return (
            <li key={e.ig + e.fecha}><button type="button" onClick={() => ir('plazas')}>
              <span className={'fec' + (hoy ? ' ya' : '')}>{hoy ? <b>Hoy</b> : <>{DIA_CORTO[sem]}<b>{dd}</b>{MES_CORTO[m - 1]}</>}</span>
              <span className="inf"><b>{limpio(p.nombre || '')}</b><small>{[e.hora, e.lugar || p.ciudad].filter(Boolean).map((x) => limpio(String(x))).join(', ')}</small></span>
              {/^https:\/\//.test(String(p.logo || '')) ? <Foto className="log" src={p.logo} /> : null}
            </button></li>
          );
        })}</ul>
      </div>
      <i className="ras ab" style={{ bottom: -43 }} />
    </section>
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

function SeBusca({ liga, ir }) {
  const sueltos = (((liga.d && liga.d.mw) || {}).b || []).filter((b) => b && b.e === 'suelto' && b.n);
  const [i, setI] = useState(0);
  if (liga.pre || !sueltos.length) return null;
  const b = sueltos[Math.min(i, sueltos.length - 1)];
  return (
    <div className="bus rep">
      <b className="gr">Se busca</b>
      <Cara k={b.k} n={b.n} t={0} className="lb-bi" />
      <p><b>{limpio(b.n)}</b>{b.m ? limpio(b.m) : ''}</p>
      {b.v ? <div className="ctl"><span className="gr">{num(b.v)}<small>puntos si le ganas</small></span></div> : null}
      {sueltos.length > 1 ? (
        <div className="otr" role="group" aria-label="Los otros buscados">
          {sueltos.slice(0, 5).map((x, j) => <button key={x.k || x.n} type="button" aria-pressed={j === Math.min(i, sueltos.length - 1)} aria-label={limpio(x.n)} onClick={() => setI(j)}><Cara k={x.k} n={x.n} t={0} /></button>)}
        </div>
      ) : null}
      <button type="button" className="lk" onClick={() => ir('ranking/mw')}>{sueltos.length > 1 ? 'Ver los ' + sueltos.length + ' que siguen sueltos' : 'Ver cómo se le gana'}</button>
    </div>
  );
}

function Misiones({ liga, ir }) {
  const M = (liga.d && liga.d.mis) || null;
  if (liga.pre || !M || !Array.isArray(M.lista) || !M.lista.length) return null;
  const mio = liga.yo ? Object.keys(M.prog || {}).find((r) => liga.esDe(r, liga.yo.k)) : null;
  const llevo = (j) => (mio ? Number((M.prog[mio] || [])[j]) || 0 : 0);
  const lista = M.lista.slice(0, 4);
  const todas = lista.every((x, j) => llevo(j) >= x.m);
  return (
    <div className="lib rep">
      <h3 className="gr">{todas ? 'Hiciste todo' : liga.yo ? 'Tus misiones' : 'Las misiones'}</h3>
      <ul>{lista.map((x, j) => {
        const h = Math.min(llevo(j), x.m), cajas = Math.min(4, Math.max(1, Number(x.m) || 1));
        return (
          <li key={x.id || j} className={h >= x.m ? 'ok' : undefined}>
            <span className="cj" aria-label={h + ' de ' + x.m}>{Array.from({ length: cajas }, (_, q) => <i key={q} className={(x.m > 4 ? h >= x.m : q < h) ? 'si' : undefined} />)}</span>
            <span>{limpio(x.t || '')}</span>
            {x.p ? <b>+{num(x.p)}</b> : null}
          </li>
        );
      })}</ul>
      <p className="bon">
        {M.fin ? 'Hasta ' + liga.vence(M.fin) + '. ' : ''}{M.bono ? 'Con las tres primeras sumas ' + num(M.bono) + ' más. ' : ''}
        <button type="button" className="lk" onClick={() => ir('ranking/misiones')}>Ver todas</button>
      </p>
    </div>
  );
}

function Drops({ liga, ir, dc }) {
  const D = useDrops(dc);
  if (!dc || !D) return null;
  const n = (D.cerrados || []).length;
  const dia = D.dia || null;
  const img = escena(liga, 'drop');
  return (
    <button type="button" className="dro rep" onClick={(e) => { if (n) abrirPrimero(e.currentTarget); else ir('ranking/misiones'); }}>
      <span className="gr">Dragón Drops</span>
      <small>{n ? (n === 1 ? 'Tienes uno por abrir. Tócalo.' : 'Tienes ' + n + ' por abrir. Toca y abre el primero.') : dia && dia.de ? 'Cumple tus Tareas y abres uno. Van ' + (dia.pasos || 0) + ' de ' + dia.de + '.' : 'Cumple una misión y abres uno.'}</small>
      {dia && dia.de ? <span className="pts">{Array.from({ length: Math.min(8, dia.de) }, (_, q) => <i key={q} className={q < (dia.pasos || 0) ? 'si' : undefined} />)}</span> : null}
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
    <div className="vot rep">
      <b>¿Quién da el doble desde el lunes?</b>
      <div>{E.op.slice(0, 5).map((sv) => (
        <button key={sv} type="button" aria-label={nombreSv(liga, sv)} aria-pressed={mi === sv} disabled={!!mi || !!e.va} onClick={() => { if (W.votar) W.votar(E.id, sv); }}>
          <Escudo sv={sv} t={62} /><span>{siglaDe(sv)}</span>
        </button>
      ))}</div>
      <small role="status">{e.va ? 'Guardando tu voto' : mi ? 'Votaste por ' + nombreSv(liga, mi) + '. Un voto por semana: ya quedó.' : 'Toca uno para votar. Nadie ve a quién votaste.'}</small>
    </div>
  );
}

function GanaHoy({ liga, ir, dc, R, drops }) {
  const a = <SeBusca key="a" liga={liga} ir={ir} />;
  const b = <Misiones key="b" liga={liga} ir={ir} />;
  const hayA = !liga.pre && (((liga.d && liga.d.mw) || {}).b || []).some((x) => x && x.e === 'suelto' && x.n);
  const hayB = !liga.pre && !!(liga.d && liga.d.mis && (liga.d.mis.lista || []).length);
  const hayVoto = !liga.pre && !!liga.encuesta('x2');
  const hayC = !!(dc && drops) || hayVoto;
  const cols = [hayA, hayB, hayC].filter(Boolean).length;
  const hayRacha = !!(R && R.racha);
  if (!cols && !hayRacha) return null;
  return (
    <section className="gan"><div className="an">
      <div className="fil2"><h2>Gana algo hoy</h2><Racha R={R} /></div>
      {cols ? (
        <div className={'cuad lb-c' + cols + (hayA ? '' : ' lb-sin-a')}>
          {a}{b}
          {hayC ? <div className="col"><Drops liga={liga} ir={ir} dc={dc} /><VotaDoble liga={liga} /></div> : null}
        </div>
      ) : null}
    </div></section>
  );
}

// ── suena ahora ──
function SuenaAhora({ liga, salas }) {
  const [k, setK] = useState(0);
  if (!salas.length) return null;
  const x = salas[Math.min(k, salas.length - 1)];
  const L = linksDe(x, liga.svs[x.sv]);
  const entrar = L.canal || L.inv;
  return (
    <section className="aho" id="lb-aho" aria-label="Suena ahora">
      <Foto className="aes" src={'/escenas/' + String(x.sv).toLowerCase() + '.webp'} key={x.sv} />
      <div className="an">
        <div className="atx">
          <h2>Suena ahora</h2>
          <div className="lb-ati">
            <p className="gr">{limpio(x.n || 'Llamada')} en {nombreSv(liga, x.sv)}</p>
            <p className="anu"><b>{x.p}</b> en la llamada{x.m ? <>, <b>{x.m}</b> con el micro abierto</> : null}</p>
          </div>
          {entrar ? <Boton href={entrar}>Unirme</Boton> : null}
          <small>Puedes entrar sólo a escuchar.</small>
        </div>
        {salas.length > 1 ? (
          <div className="rms">
            <h3>Salas abiertas ahora</h3>
            <ul>{salas.slice(0, 6).map((s, i) => (
              <li key={s.g + '/' + s.c}><button type="button" className="rm" aria-pressed={i === Math.min(k, salas.length - 1)} aria-label={limpio(s.n || 'Llamada') + ' en ' + nombreSv(liga, s.sv) + ', ' + s.p + ' personas'} onClick={() => setK(i)}>
                <Foto src={liga.logo(s.sv)} /><em>{s.p}</em><span>{limpio(s.n || siglaDe(s.sv))}</span>
              </button></li>
            ))}</ul>
          </div>
        ) : null}
      </div>
    </section>
  );
}

// ── los que mandan ──
function LosQueMandan({ liga, ir }) {
  const [n, setN] = useState(0);
  const yo = liga.yo;
  const tablas = useMemo(() => {
    const of = liga.oficiales();
    const comp = of.filter((f) => f.rg).sort((a, b) => (b.sc || 0) - (a.sc || 0));
    return [
      ['Temporada', 'Todo lo que haces suma: eventos, podios y cabezas cobradas.', of.map((f) => [f, f.pos, num(f.pts || 0)]), 'ranking/temporada', 'temporada'],
      ['Competitivo', 'Qué tan bien te va. Se entra con 10 eventos.', comp.map((f, i) => [f, i + 1, f.rg]), 'ranking/competitivo', 'competitivo'],
    ].filter((t) => t[2].length);
  }, [liga]);
  if (!tablas.length) return null;
  const T = tablas[Math.min(n, tablas.length - 1)];
  const filas = T[2].slice(0, 5);
  const mia = yo ? T[2].find((x) => x[0].k === yo.k) : null;
  if (mia && !filas.includes(mia)) filas.push(mia);
  const rey = T[2][0][0];
  const carta = (rey.c || []).includes(T[4]) ? T[4] : liga.cartaDe(rey.k);
  const src = carta ? liga.cartaUrl(rey.k, carta, true) : null;
  return (
    <section className="ran"><div className={'an' + (src ? '' : ' lb-sin-rey')}>
      {src ? <button type="button" className="rey" aria-label={'El perfil de ' + limpio(rey.n) + ', en el primer puesto'} onClick={() => ir('r/' + encodeURIComponent(rey.k))}><Foto src={src} /></button> : null}
      <div>
        <div className="fil2"><h2>Los que mandan</h2><button type="button" className="lk" onClick={() => ir('ranking')}>Ver todos</button></div>
        {tablas.length > 1 ? (
          <div className="cua" role="group" aria-label="Qué ranking">
            {tablas.map((t, i) => <button key={t[0]} type="button" aria-pressed={i === Math.min(n, tablas.length - 1)} onClick={() => setN(i)}>{t[0]}</button>)}
          </div>
        ) : null}
        <p className="exp">{T[1]}</p>
        <ol className="tab">{filas.map(([f, p, v]) => (
          <li key={f.k} className={yo && f.k === yo.k ? 'mio' : undefined}>
            <b>{p}</b>
            <Cara k={f.k} n={f.n} t={0} />
            <span><button type="button" className="lb-nom" onClick={() => ir('r/' + encodeURIComponent(f.k))}>{limpio(f.n)}</button>{yo && f.k === yo.k ? <small>Aquí vas tú</small> : null}</span>
            <b>{v}</b>
          </li>
        ))}</ol>
      </div>
    </div></section>
  );
}

// ── la ventana que salta sola: una por día, y se cierra donde se abrió ──
function Sola({ ir, dc, drops, P }) {
  const [cerrada, setCerrada] = useState(false);
  const cual = useMemo(() => {
    if (!dc) return null;
    if (!dc.clave) return { que: 'verificar', t: 'Verifica tu cuenta', x: 'Con eso guardamos tu nombre, sale tu tarjeta de Servidor y puedes anotarte desde aquí.', b: 'Verificarme', ir: 'cuenta/verificar' };
    if (drops && (drops.cerrados || []).length) return { que: 'drop', t: 'Tienes un Drop', x: 'Está esperando que lo abras.', b: 'Abrirlo', drop: 1 };
    const e = P && P.listo ? P.prueba : null;
    if (e && e.puede && !(P.premium && P.premium.prueba)) return { que: 'premium', t: '14 días gratis', x: 'Premium: más premios en cada nivel del Pase y todas las plazas.', b: 'Probar 14 días gratis', ir: 'pase' };
    return null;
  }, [dc, drops, P]);
  // se decide una vez por visita: si hoy ya saltó otra cosa, esta no sale
  const [sale, setSale] = useState(null);
  useEffect(() => { if (cual && sale === null) setSale(unaPorDia(cual.que) ? cual.que : ''); }, [cual, sale]);
  if (!cual || cerrada || sale !== cual.que) return null;
  const cerrar = () => { cerrarLaDeHoy(); setCerrada(true); };
  return (
    <aside className="pop" aria-label="Aviso">
      <button type="button" className="cer" aria-label="Cerrar" onClick={cerrar}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" /></svg></button>
      <div>
        <b className="gr">{cual.t}</b>
        <p>{cual.x}</p>
        <Boton tono="n" chico onClick={(e) => { const el = e.currentTarget; cerrar(); if (cual.drop) abrirPrimero(el); else ir(cual.ir); }}>{cual.b}</Boton>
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
  const salas = useMemo(() => ((ahora && ahora.ll) || []).filter((x) => x && liga.svs[x.sv] && x.p > 0).sort((a, b) => b.p - a.p), [ahora, liga]);
  return (
    <main className={'lb' + (dc ? (dc.clave ? ' lb-ver' : ' lb-sin') : ' lb-nue')}>
      <Comunidades liga={liga} ir={ir} />
      <Escenario liga={liga} ir={ir} dc={dc} hayAhora={salas.length > 0} />
      <LoTuyo liga={liga} ir={ir} dc={dc} salas={salas} P={P} saldo={saldo} />
      <Plazas liga={liga} ir={ir} />
      <GanaHoy liga={liga} ir={ir} dc={dc} R={R} drops={drops} />
      <SuenaAhora liga={liga} salas={salas} />
      <LosQueMandan liga={liga} ir={ir} />
      <Sola ir={ir} dc={dc} drops={drops} P={P} />
    </main>
  );
}
