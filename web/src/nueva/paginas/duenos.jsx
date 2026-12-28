// «Tu panel» (`#/socio`), calcado de la maqueta: seis partes, y lo que hay que contestar primero. El CSS es `socio_maq.css`
// (`.su`) y `duenos.css` (lo que viste a los formularios de siempre con el color de aquí).
// 🔑 Lo que se MIRA se dibuja aquí con los datos del panel (`/api/avisos/panel-socio`). Lo que se TOCA (anunciar, corregir una
// llave o una liga, tu página, los ajustes de ULAYA, tu equipo) son las mismas piezas de web/src/socio2.jsx, con sus mismas
// rutas: una sola manera de guardar. Quién puede cada cosa lo decide el Worker; `p_()` sólo dice qué se dibuja.
import { useEffect, useMemo, useRef, useState } from 'react';
import { usarCss } from '../../css.js';
import maq from './socio_maq.css?inline';
import css from './duenos.css?inline';
import { limpio, num, siglaDe, srcLogo } from '../../liga.js';
import { contestarFinal, puede } from '../../panelsocio.js';
import { AgendaStaff, Ajustes, AvisoUlaya, ConsejoStaff, Equipo, EstiloStaff, FondoVs, LETRAS, LigasStaff, LlavesStaff, MuroStaff, PasesPanel, PerfilBot, QuienStaff,
  RedesPanel, Representantes, SinCartaSv, SuGente, TuPagina, mapaDe, ochoSemanas } from '../../socio2.jsx';

const W = typeof window !== 'undefined' ? window : {};
const AR = [['hoy', 'Hoy'], ['eve', 'Eventos'], ['gen', 'Tu gente'], ['pag', 'Tu página'], ['tie', 'Tu Tier'], ['aju', 'Ajustes']];
const PARTES = [['actividad', 'Actividad', 35], ['alcance', 'Alcance', 25], ['calidad', 'Calidad', 25], ['comunidad', 'Comunidad', 15]];
const SUG = { 'sp-vuelven': 'gen', 'sp-cuando': 'gen', 'sp-semanas': 'gen', 'sp-gente': 'gen', 'sp-puntaje': 'tie', 'sp-ajustes': 'aju' };
const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0);
const coma = (x) => String(Math.round((Number(x) || 0) * 10) / 10).replace('.', ',');
const may = (s) => { const x = String(s || '').toLowerCase(); return x ? x[0].toUpperCase() + x.slice(1) : ''; };
const hora = (t) => (W.fmtHora ? W.fmtHora(new Date(t)) : '');
const dia = (t) => (W.fmtFecha ? may(W.fmtFecha(t, { weekday: 'long', day: 'numeric' })) : String(t).slice(0, 10));
const nomEv = (n) => limpio(n || '').replace(/^[^\p{L}\p{N}]+/u, '') || 'Tu evento';

const Pan = ({ k = '', t, p, children }) => <section className={'sv-p ' + k}><h2>{t}</h2>{p ? <p>{p}</p> : null}{children}</section>;
/** Una pieza de siempre (sus formularios), con el color de este panel */
const Pieza = ({ children }) => <div className="so-hoy du-in cz sx">{children}</div>;
const Fila = ({ h, b, s, children }) => <li className={h ? 'h' : ''}>{h ? <b className="gr">{h}</b> : null}<span><b>{b}</b>{s ? <small>{s}</small> : null}</span>{children || null}</li>;
const Barra = ({ t, n, m, lo }) => <div className={lo ? 'lo' : ''}><span>{t}</span><b className="gr">{n}</b><s><i style={{ width: Math.max(0, Math.min(100, m)) + '%' }} /></s></div>;
const Num = ({ n, t }) => <span><b className="gr">{n}</b>{t}</span>;

/** Quién ganó: la próxima batalla que ULAYA no pudo leer. Son dos toques, porque después no se cambia */
function Pregunta({ x, preg, setPreg, puedo, irA }) {
  const [msg, setMsg] = useState('');
  const [ocup, setOcup] = useState(false);
  const [dos, setDos] = useState('');
  const q = puedo ? preg[0] : null;
  if (!q) {
    return (
      <section className="sv-p w o sv-q"><h2>No te queda nada por contestar</h2><p role="status">{msg || (puedo ? 'Los resultados de tu servidor están al día. Cuando una llave quede sin ganador, la pregunta sale aquí.' : 'Quién ganó lo contestan el dueño y los moderadores.')}</p>
        <div className="sv-qf" style={{ marginTop: 'auto' }}><button type="button" className="sv-bn" onClick={() => irA('eve')}>Anunciar un evento</button></div></section>
    );
  }
  const elige = (v, nombre) => {
    if (dos !== v) { setDos(v); return; }
    setOcup(true); setDos('');
    contestarFinal(x.sv, q.k, v).then((j) => {
      setOcup(false);
      if (j && j.ok) { setPreg(j.preguntas || []); setMsg('Guardado: ' + (j.ya || nombre) + '. Entra al Ranking en la próxima media hora.'); }
      else if (j && j.error === 'ya no está') { setPreg(preg.filter((y) => y.k !== q.k)); setMsg('Esa ya la había contestado alguien.'); }
      else setMsg('No se guardó. Prueba otra vez.');
    });
  };
  const seguro = (v) => dos === v;
  return (
    <section className="sv-p w o sv-q"><h2>¿Quién ganó?</h2><p>{may(q.ronda)} de «{nomEv(q.evento)}», {q.fecha}. La llave quedó sin marcar.</p>
      <div className={'sv-r' + (q.lados.length > 2 ? ' mas' : '')}>{q.lados.map((l, i) => (
        <button key={i} type="button" disabled={ocup} onClick={() => elige(LETRAS[i], limpio(l))}><b className="gr">{seguro(LETRAS[i]) ? '¿Seguro?' : limpio(l)}</b><small>{seguro(LETRAS[i]) ? 'Toca otra vez: ganó ' + limpio(l) : 'Toca si ganó'}</small></button>
      ))}</div>
      <div className="sv-qf">{q.nadie ? <button type="button" className="lk" disabled={ocup} onClick={() => elige('z', 'No se compitió')}>{seguro('z') ? '¿Seguro? Toca otra vez' : 'No se compitió'}</button> : null}
        {q.link ? <button type="button" className="lk" onClick={() => W.open(q.link, '_blank', 'noopener')}>Ver la llave</button> : null}
        <span role="status">{msg || (preg.length > 1 ? 'Quedan ' + preg.length : 'Es la última')}</span></div>
    </section>
  );
}

/** Cuándo viene la gente: de mediodía a 11 de la noche, hora del este */
function Cuando({ cal, sv }) {
  const mp = useMemo(() => mapaDe(cal, sv), [cal, sv]);
  if (!mp) return null;
  const mx = Math.max(1, ...mp.m.map((r) => Math.max(...r.slice(12))));
  return (
    <Pan t="Cuándo viene la gente" p={'De mediodía a 11 de la noche, hora del este. Más fuerte, más eventos. ' + mp.fuerte + mp.resto}>
      <div className="sv-h" role="img" aria-label={mp.fuerte}><span />{['12', '', '', '3', '', '', '6', '', '', '9', '', '11'].map((t, i) => <span key={i}>{t}</span>)}
        {mp.m.map((r, d) => [<span key={'d' + d}>{['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'][d]}</span>, ...r.slice(12).map((n, i) => <i key={d + '-' + i} style={{ opacity: (0.12 + (0.88 * n) / mx).toFixed(2) }} />)])}</div>
    </Pan>
  );
}

export default function Dueno({ liga, x, svs, alElegir, permisos, ir, ideal }) {
  usarCss('n-duenos', maq + css);
  const p = x.panel || {};
  const p_ = (que) => puede(x.rol, que, permisos);
  const dueno = x.rol === 'dueno' || x.rol === 'dlx';
  const [ar, setAr] = useState('hoy');
  const [preg, setPreg] = useState(x.preguntas || []);
  const [todos, setTodos] = useState(false);
  const menu = useRef(null);
  useEffect(() => { const m = menu.current, b = m && m.querySelector('[aria-pressed=true]'); if (b && m.scrollWidth > m.clientWidth) m.scrollLeft = b.offsetLeft - 20; }, [ar]);
  const irA = (k) => { setAr(k); const m = menu.current; if (m && m.getBoundingClientRect().top < 0) W.scrollBy({ top: m.getBoundingClientRect().top - 90 }); };
  const o = ochoSemanas(x);
  const v = p.vuelven || {}, rt = p.retencion || {};
  const cal = useMemo(() => ((liga.d.calendario || []).filter((c) => c.sv === x.sv)), [liga, x.sv]);
  const hoyK = liga.diaClave(liga.ahora);
  const hoy = cal.filter((c) => liga.diaClave(c.t) === hoyK).sort((a, b) => (a.t < b.t ? -1 : 1));
  const pasados = cal.filter((c) => Date.parse(c.t) < +liga.ahora).sort((a, b) => (a.t < b.t ? 1 : -1)).slice(0, 6);
  const semana = (p.semanas || []).slice(-1)[0] || [];
  const sinT = useMemo(() => (liga.d.tabla || []).filter((f) => f.sv === x.sv && f.k && f.nv).sort((a, b) => (b.ev || 0) - (a.ev || 0)), [liga, x.sv]);
  const contesta = p_('final') ? preg.length : 0;
  const pide = p.pide || [], sube = p.subir;
  const falta = pide.filter((r) => !r[2]);
  const sugs = (p.sugerencias || []).map((t, i) => [t, SUG[(p.sug_ir || [])[i]]]);
  const nombre = limpio(x.nombre || '') || siglaDe(x.sv);
  const raperos = p.raperos || [];
  const vis = x.visitas || [], tv = vis.reduce((a, d) => a + (d[1] || 0), 0), mejorV = vis.reduce((a, d) => (d[1] > a[1] ? d : a), ['', 0]);
  const grab = x.grabador && (x.grabador.tipo === 'aislada' || x.grabador.tipo === 'permiso');
  const alto = x.tier === 1 || x.tier === 2;
  const V = {
    hoy: () => (
      <>
        <Pregunta x={x} preg={preg} setPreg={setPreg} puedo={p_('final')} irA={irA} />
        <Pan k="g q" t="Cómo va el día"><div className="sv-kp"><Num n={hoy.length} t={hoy.length === 1 ? 'evento hoy' : 'eventos hoy'} /><Num n={num(semana[2] || 0)} t="compitieron esta semana" /><Num n={num(semana[3] || 0)} t="nuevas esta semana" /><Num n={contesta} t="por contestar" /></div></Pan>
        <Pan t="Hoy en tu servidor">{hoy.length ? <ul className="sv-l">{hoy.map((c) => (
          <Fila key={c.t + c.n} h={hora(c.t)} b={nomEv(c.n)} s={c.ll ? 'La llave ya está' : Date.parse(c.t) > +liga.ahora ? 'Todavía no empieza' : 'Sin llave todavía'}>
            <span className="sv-bs">{c.link ? <a className="sv-bn" href={c.link} target="_blank" rel="noopener noreferrer" aria-label={'Ver el anuncio: ' + nomEv(c.n)}>Ver el anuncio</a> : null}</span></Fila>
        ))}</ul> : <><p>Hoy no anunciaste ninguno.</p><div className="sv-bs" style={{ marginTop: 16 }}><button type="button" className="sv-bn" onClick={() => irA('eve')}>Anunciar uno</button></div></>}</Pan>
        <Pan k="y" t={grab || falta.length ? 'Arregla esto' : 'Lo que más conviene'}>
          {grab ? <Pieza><AvisoUlaya a={x.grabador} /></Pieza> : null}
          <ul className="sv-l">
            {falta.slice(0, 2).map((r) => <Fila key={r[0]} b={r[0]} s={may(r[1]) + (r[3] ? '. Todavía no cuenta' : '')}><button type="button" className="sv-bn" aria-label={'Ver: ' + r[0]} onClick={() => irA('tie')}>Ver</button></Fila>)}
            {sugs.slice(0, falta.length ? 1 : 3).map(([t, a]) => <Fila key={t} b={t}>{a ? <button type="button" className="sv-bn" aria-label={'Ver: ' + t} onClick={() => irA(a)}>Ver</button> : null}</Fila>)}
            {!falta.length && !sugs.length ? <Fila b="Todo en orden" s="Cumples lo que pide tu Tier y no hay nada que arreglar." /> : null}
          </ul></Pan>
        <Pan k="t" t="Tus últimas ocho semanas"><div className="sv-n"><Num n={x.puntos || 0} t={'puntos de 100' + (x.compara === false || x.antes == null ? '' : ', eran ' + x.antes)} /><Num n={o.ev} t="eventos" />
          <Num n={coma(o.pe)} t={'raperos por evento' + (o.lpe ? ', la Liga tiene ' + coma(o.lpe) : '')} /><Num n={num(o.nue)} t="personas debutaron aquí" />{v.n >= 8 ? <Num n={Math.round((10 * v.v) / v.n) + ' de 10'} t="vuelven a otro evento" /> : null}</div>
        <div className="sv-bs" style={{ marginTop: 16 }}><button type="button" className="sv-bn" onClick={() => irA('gen')}>Ver a tu gente</button><button type="button" className="sv-bn" onClick={() => irA('tie')}>{x.tier === 1 ? 'Ver lo que pide tu Tier' : 'Ver qué te falta para subir'}</button></div></Pan>
      </>
    ),
    eve: () => (
      <>
        <Pan t="Anunciar un evento" p="Sale en Eventos y en la campana de la Liga, aunque ULAYA no lea el anuncio de tu canal."><Pieza><AgendaStaff sv={x.sv} rol={x.rol} permisos={permisos} liga={liga} /></Pieza></Pan>
        <Pan t="Ya terminados">{pasados.length ? <ul className="sv-l">{pasados.map((c) => (
          <Fila key={c.t + c.n} b={nomEv(c.n)} s={dia(c.t) + ', ' + hora(c.t) + (c.ll || c.jugado ? '. Llave completa' : '. Sin llave todavía')}>
            {c.ll ? <button type="button" className="sv-bn" aria-label={'Ver la llave: ' + nomEv(c.n)} onClick={() => ir('llave/' + c.ll)}>Ver la llave</button> : null}</Fila>
        ))}</ul> : <p>Aquí salen tus eventos cuando terminan.</p>}</Pan>
        <Pan t="Corregir una llave" p="Lo que reportó la gente y lo que sugirió tu equipo."><Pieza><LlavesStaff sv={x.sv} rol={x.rol} permisos={permisos} /></Pieza></Pan>
        <Pan t="¿Quién es quién?" p="Los nombres de tus eventos que ULAYA no reconoce."><Pieza><QuienStaff sv={x.sv} rol={x.rol} permisos={permisos} /></Pieza></Pan>
        <Pan k="t" t="Tu liga" p="Ganador, nombre, invitado, puntos sueltos, una batalla que no cuenta o que faltó cargar."><Pieza><LigasStaff sv={x.sv} rol={x.rol} permisos={permisos} /></Pieza></Pan>
        {alto ? <Pan k="t" t="Tus eventos de estilo" p={x.tier === 2 ? 'Tu Tier pide uno por mes.' : 'Marca uno de tus próximos eventos con un estilo de juego.'}><Pieza><EstiloStaff sv={x.sv} rol={x.rol} permisos={permisos} liga={liga} /></Pieza></Pan> : null}
      </>
    ),
    gen: () => {
      const V7 = [[7, 'antes de una semana'], [30, 'antes de un mes'], [90, 'antes de tres meses']].map(([w, t]) => [w, t, rt[String(w)] || [0, 0]]).filter(([, , a]) => a[0] >= 5);
      const pr = (rt.prom || {})['30'];
      return (
        <>
          <Pan k="g" t="¿Vuelven?">{V7.length || v.n >= 8 ? <div className="sv-kp">{V7.map(([w, t, a]) => <Num key={w} n={pct(a[1], a[0]) + ' %'} t={'vuelve ' + t} />)}
            {!V7.length ? <Num n={pct(v.v, v.n) + ' %'} t="vuelve en 14 días" /> : null}{pr != null ? <Num n={pr + ' %'} t="es lo normal en la Liga, a un mes" /> : v.liga && v.liga.n ? <Num n={pct(v.liga.v, v.liga.n) + ' %'} t="es lo normal en la Liga, a 14 días" /> : null}</div>
            : <p>Todavía debutaron pocos en tu servidor para medir si vuelven.</p>}</Pan>
          <Pan k="y" t="Lo que más conviene"><ul className="sv-l">{rt.consejo ? <Fila b={rt.consejo} /> : null}{sugs.map(([t]) => <Fila key={t} b={t} />)}
            {sinT.length ? <Fila b={num(sinT.length) + (sinT.length === 1 ? ' todavía no tiene su tarjeta' : ' todavía no tienen su tarjeta')} s="Con verificarse les sale sola." /> : null}
            {!rt.consejo && !sugs.length && !sinT.length ? <Fila b="Nada por ahora" s="Con más eventos sale aquí lo que dicen tus números." /> : null}</ul></Pan>
          <Cuando cal={liga.d.calendario} sv={x.sv} />
          <Pan t="Tus raperos">{raperos.length ? <ul className="sv-l">{raperos.slice(0, 4).map(([n, k, ev, , oro], i) => (
            <Fila key={k} h={i + 1 + 'º'} b={limpio(n)} s={ev + (ev === 1 ? ' evento' : ' eventos') + (oro ? ', ' + oro + (oro === 1 ? ' título' : ' títulos') : '')}><button type="button" className="sv-bn" aria-label={'Ver a ' + limpio(n)} onClick={() => ir('r/' + encodeURIComponent(k))}>Ver</button></Fila>
          ))}</ul> : <p>Aquí salen los que más compiten en tu servidor.</p>}
          {raperos.length > 4 ? <button type="button" className="sv-bn" aria-expanded={todos} onClick={() => setTodos(!todos)}>{todos ? 'Ver menos' : 'Ver más y sus crews'}</button> : null}</Pan>
          {todos ? <Pan k="t" t="Los que más compiten"><Pieza><SuGente p={p} /></Pieza></Pan> : null}
          {sinT.length ? <Pan k="t" t="Sin tarjeta todavía" p="Compiten en tu servidor y no se verificaron. Mándales el mensaje."><Pieza><SinCartaSv liga={liga} xs={sinT} /></Pieza></Pan> : null}
        </>
      );
    },
    pag: () => (
      <>
        {p_('pagina') ? <Pan t="Lo que se lee de tu servidor">{ideal}<Pieza><TuPagina sv={x.sv} /></Pieza>
          <div className="sv-bs" style={{ marginTop: 14 }}><button type="button" className="sv-bn" onClick={() => ir('sv/' + encodeURIComponent(siglaDe(x.sv)))}>Ver mi página</button></div></Pan> : null}
        <Pan t="Cuánta gente la mira">{tv ? <><div className="sv-n"><Num n={num(tv)} t="visitas en cuatro semanas" /><Num n={num(mejorV[1])} t={'el mejor día, ' + dia(mejorV[0] + 'T17:00:00Z').toLowerCase()} />{x.seguidores ? <Num n={num(x.seguidores)} t={x.seguidores === 1 ? 'te sigue en la página' : 'te siguen en la página'} /> : null}</div>
          <div className="sv-ba">{vis.slice().sort((a, b) => b[1] - a[1]).slice(0, 4).map(([d, n]) => <Barra key={d} t={dia(d + 'T17:00:00Z')} n={num(n)} m={(100 * n) / mejorV[1]} />)}</div></> : <p>Todavía no hay visitas contadas.</p>}</Pan>
        {p_('ajustes') ? <Pan t="Fondo del «quién contra quién»" p="Sale en la imagen que anuncia cada batalla de tu servidor."><Pieza><FondoVs sv={x.sv} rol={x.rol} permisos={permisos} /></Pieza></Pan> : null}
        <Pan t="Imágenes de la semana" p={alto ? 'Listas para tus redes, con tu logo.' : 'Se abren en Tier 2, con dos por semana. En Tier 1, cinco.'}>{alto ? <Pieza><RedesPanel sv={x.sv} tier={x.tier} liga={liga} /></Pieza> : null}</Pan>
        <Pan k="t" t="Publicaciones de tu servidor" p="Salen solas. Si una no te gusta, la escondes y deja de verse."><Pieza><MuroStaff sv={x.sv} rol={x.rol} permisos={permisos} /></Pieza></Pan>
      </>
    ),
    tie: () => (
      <>
        <Pan t="Tu puntaje" p={(x.puntos || 0) + ' de 100.' + (sube && sube.a ? ' Para subir a Tier ' + sube.a + ' mira la lista de abajo.' : '')}><div className="sv-ba">{PARTES.map(([k, t, de]) => { const n = (x.partes || {})[k] || 0; return <Barra key={k} t={t + ', vale ' + de} n={n} m={(100 * n) / de} lo={n < de / 2} />; })}</div></Pan>
        <Pan k="g" t={'Para seguir en Tier ' + x.tier}>{pide.length ? <div className="sv-kp">{pide.map((r) => <span key={r[0]}><b className="gr">{r[2] ? 'Listo' : r[3] ? 'Va' : 'Falta'}</b>{r[0]}, {r[1]}</span>)}</div> : <p>Se mide en la próxima vuelta, cada media hora.</p>}</Pan>
        {sube && sube.a && (sube.pide || []).length ? <Pan k="t" t={'Para subir a Tier ' + sube.a}><ul className="sv-l">{sube.pide.map((r) => <Fila key={r[0]} b={r[0]} s={may(r[1])}><b className="du-si">{r[2] ? 'Listo' : 'Falta'}</b></Fila>)}</ul></Pan> : null}
        {alto ? <Pan k={x.tier === 1 ? '' : 't'} t="El Consejo pregunta" p="Un voto por servidor de Tier 1 o 2, durante siete días."><Pieza><ConsejoStaff sv={x.sv} rol={x.rol} permisos={permisos} /></Pieza></Pan> : null}
        {x.tier === 1 ? <Pan t="Pases para regalar" p="Se los llevan los campeones de los eventos elegidos."><Pieza><PasesPanel x={x} liga={liga} /></Pieza></Pan> : null}
      </>
    ),
    aju: () => (
      <>
        {p_('ajustes') ? <Pan k="t" t="ULAYA en tu servidor" p="ULAYA es nuestro bot: dónde escribe y cómo se porta. Todo se guarda solo."><Pieza><Ajustes sv={x.sv} tier={x.tier} /></Pieza></Pan> : null}
        <Pan k="t" t="Cómo se ve ULAYA aquí"><Pieza><PerfilBot sv={x.sv} puedeCambiar={p_('ajustes')} /></Pieza></Pan>
        {dueno ? <Pan t="Quién más entra a este panel" p="Hasta diez personas, y tú eliges qué puede hacer cada una."><Pieza><Equipo sv={x.sv} /></Pieza></Pan> : null}
        {p_('repre') ? <Pan t="Representantes" p="Quienes hablan por tu servidor en la Liga."><Pieza><Representantes sv={x.sv} /></Pieza></Pan> : null}
      </>
    ),
  };
  return (
    <>
      <div className="sv-c"><img src={srcLogo(((liga.svs || {})[x.sv] || (liga.tambien || {})[x.sv] || {}).logo)} alt="" /><div><h1 className="gr">{nombre}</h1><p>Tier {x.tier}{x.tier === 1 ? ', el más alto' : ''}</p></div>
        {svs.length > 1 ? <select className="su-sel" aria-label="Cambiar de servidor" value={x.sv} onChange={(e) => alElegir(e.target.value)}>{svs.map((y) => <option key={y.sv} value={y.sv}>{limpio(y.nombre || '') || siglaDe(y.sv)}</option>)}</select> : null}</div>
      <div className="sv-g"><nav className="sv-m" ref={menu} data-corre="" aria-label="Partes del panel">{AR.map(([k, t]) => (
        <button key={k} type="button" aria-pressed={ar === k} onClick={() => irA(k)}>{t}{k === 'hoy' && contesta ? <i role="img" aria-label={contesta + ' por contestar'}>{contesta}</i> : null}</button>
      ))}</nav><div className="sv-v">{V[ar]()}</div></div>
    </>
  );
}
