// «Tu panel» (`#/socio`), calcado de la maqueta (socios.html → «Tu panel»): la portada del servidor y sus ocho partes. El CSS es
// `panel_maq.css` (sale del artifact con un programa, no se edita a mano) y `duenos.css` (lo que viste a los formularios de siempre).
// 🔑 Lo que se MIRA se dibuja aquí con los datos del panel (`/api/avisos/panel-socio`). Lo que se TOCA (anunciar, corregir una
// llave o una liga, tu página, los ajustes de ULAYA, tu equipo) son las mismas piezas de web/src/socio2.jsx, con sus mismas
// rutas: una sola manera de guardar. Quién puede cada cosa lo decide el Worker; `p_()` sólo dice qué se dibuja.
import { useEffect, useMemo, useRef, useState } from 'react';
import { usarCss } from '../../css.js';
import { claro } from '../color.js';
import maq from './panel_maq.css?inline';
import css from './duenos.css?inline';
import { limpio, num, siglaDe } from '../../liga.js';
import { contestarFinal, puede } from '../../panelsocio.js';
import { Ajustes, AvisoUlaya, ConsejoStaff, Equipo, EstiloStaff, FondoVs, LETRAS, LigasStaff, LlavesStaff, MuroStaff, PasesPanel, PerfilBot, QuienStaff,
  RedesPanel, Representantes, SinCartaSv, TuPagina, ochoSemanas } from '../../socio2.jsx';
import { Boton, Cara, Escudo } from '../piezas.jsx';
import Anunciar from './duenos_anunciar.jsx';
import { Ayudar, CambioEv, Invitar, usePanelX } from './duenos_mas.jsx';

const W = typeof window !== 'undefined' ? window : {};
const GR = [['hoy', 'Hoy'], ['con', 'Contestar'], ['eve', 'Eventos'], ['gen', 'Estadísticas'], ['equ', 'Tu equipo'], ['pag', 'Tu página'], ['pre', 'Premios'], ['bot', 'Tu bot']];
const PT = [['actividad', 'Actividad', 35, 'Eventos por semana. Con 2 llegas al tope.'], ['alcance', 'Alcance', 25, 'Raperos por evento y gente nueva.'],
  ['calidad', 'Calidad', 25, 'Llaves que se leen solas, anuncios con su staff y pocos cancelados.'], ['comunidad', 'Comunidad', 15, 'Los nuevos que vuelven, las promos y las ligas.']];
const DIA = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const FRA = ['Madrugada', 'Mañana', 'Mediodía', 'Tarde', 'Noche'];
const SUG = { 'sp-vuelven': 'gen', 'sp-cuando': 'gen', 'sp-semanas': 'gen', 'sp-gente': 'gen', 'sp-puntaje': 'hoy', 'sp-ajustes': 'bot' };
const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0);
const pl = (n, a, b) => num(n) + ' ' + (n === 1 ? a : b);
const coma = (x) => String(Math.round((Number(x) || 0) * 10) / 10).replace('.', ',');
const may = (s) => { const x = String(s || '').toLowerCase(); return x ? x[0].toUpperCase() + x.slice(1) : ''; };
const hora = (t) => (W.fmtHora ? W.fmtHora(new Date(t)) : '');
const dia = (t, o = { weekday: 'long', day: 'numeric' }) => (W.fmtFecha ? may(W.fmtFecha(t, o)) : String(t).slice(0, 10));
const nomEv = (n) => limpio(n || '').replace(/^[^\p{L}\p{N}]+/u, '') || 'Tu evento';

const Cj = ({ t, p, k = '', children }) => <section className={'so-c ' + k}><h3 className="gr">{t}</h3>{p ? <p className="so-cp">{p}</p> : null}{children}</section>;
/** Una pieza de siempre (sus formularios), con el color de este panel */
const Pieza = ({ children }) => <div className="su"><div className="so-hoy du-in cz sx">{children}</div></div>;
const Barra = ({ t, x, w, m }) => <li className={m ? 'm' : undefined}><span>{t}</span><b>{x}</b><i style={{ '--w': Math.max(0, Math.min(1, w || 0)) }} /></li>;

/** Quién ganó: la próxima batalla que ULAYA no pudo leer. Son dos toques, porque después no se cambia */
function Quien({ x, preg, setPreg, puedo, irA }) {
  const [msg, setMsg] = useState('');
  const [ocup, setOcup] = useState(false);
  const [dos, setDos] = useState('');
  const q = puedo ? preg[0] : null;
  if (!q) {
    return (
      <section className="so-c w"><div className="so-qg ok"><h3 className="gr">Todo contestado</h3>
        <p role="status">{msg || (puedo ? 'Cuando el bot no entienda quién ganó una batalla, te lo pregunta aquí.' : 'Quién ganó lo contestan el dueño y los moderadores.')}</p>
        <button type="button" className="bt n" onClick={() => irA('eve')}>Anunciar un evento</button></div></section>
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
  const L = [];
  q.lados.forEach((l, i) => {
    const s = dos === LETRAS[i];
    if (i) L.push(<span key={'v' + i} className="gr" aria-hidden="true">VS</span>);
    L.push(<button key={i} type="button" disabled={ocup} className={'gr' + (s ? ' s' : '')} onClick={() => elige(LETRAS[i], limpio(l))}><small>{s ? '¿Seguro? Toca otra vez' : 'Lado ' + LETRAS[i].toUpperCase()}</small>{limpio(l)}</button>);
  });
  return (
    <section className="so-c w"><div className="so-qg"><p className="so-q0">{may(q.ronda)} de {nomEv(q.evento)}, {q.fecha}{q.link ? <> <button type="button" className="lk" onClick={() => W.open(q.link, '_blank', 'noopener')}>Ver la llave</button></> : null}</p>
      <h3 className="gr">¿Quién ganó?</h3><div className={'so-q2' + (q.lados.length > 2 ? ' mas' : '')}>{L}</div>
      <p className="so-q3"><span role="status">{msg || (preg.length > 1 ? (preg.length === 2 ? 'Después de esta queda 1.' : 'Después de esta quedan ' + (preg.length - 1) + '.') : 'Es la última.')}</span>{' '}
        {q.nadie ? <button type="button" className="lk" disabled={ocup} onClick={() => elige('z', 'No se rapeó')}>{dos === 'z' ? '¿Seguro? Toca otra vez' : 'No se rapeó'}</button> : null}</p></div></section>
  );
}

export default function Dueno({ liga, x, svs, alElegir, permisos, ir, ideal, alContar }) {
  usarCss('n-duenos', maq + css);
  const p = x.panel || {};
  const p_ = (que) => puede(x.rol, que, permisos);
  const dueno = x.rol === 'dueno' || x.rol === 'dlx';
  const [ar, setAr] = useState('hoy');
  const [preg, setPreg] = useState(x.preguntas || []);
  const X = usePanelX(x.sv);
  const menu = useRef(null), cuerpo = useRef(null);
  useEffect(() => { const m = menu.current, b = m && m.querySelector('[aria-current=true]'); if (b && m.scrollWidth > m.clientWidth) m.scrollLeft = b.offsetLeft - 20; }, [ar]);
  const irA = (k) => { setAr(k); const c = cuerpo.current; if (c && c.getBoundingClientRect().top < 0) W.scrollBy({ top: c.getBoundingClientRect().top - 150 }); };
  const o = ochoSemanas(x);
  const v = p.vuelven || {}, rt = p.retencion || {};
  const cal = useMemo(() => ((liga.d.calendario || []).filter((c) => c.sv === x.sv)), [liga, x.sv]);
  const hoyK = liga.diaClave(liga.ahora);
  const hoy = cal.filter((c) => liga.diaClave(c.t) === hoyK).sort((a, b) => (a.t < b.t ? -1 : 1));
  const pasados = cal.filter((c) => Date.parse(c.t) < +liga.ahora).sort((a, b) => (a.t < b.t ? 1 : -1)).slice(0, 6);
  const sem = p.semanas || [];
  const semana = sem.slice(-1)[0] || [];
  const sinT = useMemo(() => (liga.d.tabla || []).filter((f) => f.sv === x.sv && f.k && f.nv).sort((a, b) => (b.ev || 0) - (a.ev || 0)), [liga, x.sv]);
  const contesta = p_('final') ? preg.length : 0;
  useEffect(() => { if (alContar) alContar(contesta); return () => { if (alContar) alContar(0); }; }, [contesta]); // eslint-disable-line react-hooks/exhaustive-deps
  const pide = p.pide || [], sube = p.subir && p.subir.a && (p.subir.pide || []).length ? p.subir : null;
  const falta = pide.filter((r) => !r[2]);
  const sugs = (p.sugerencias || []).map((t, i) => [t, SUG[(p.sug_ir || [])[i]]]);
  const nombre = limpio(x.nombre || '') || siglaDe(x.sv);
  const raperos = p.raperos || [], crews = p.crews || [];
  const vis = x.visitas || [], tv = vis.reduce((a, d) => a + (d[1] || 0), 0);
  const grab = x.grabador && (x.grabador.tipo === 'aislada' || x.grabador.tipo === 'permiso');
  const alto = x.tier === 1 || x.tier === 2;
  const r2 = liga.d.r2, foto = r2 ? r2 + '/web/ev-' + siglaDe(x.sv) + '.webp' : '';
  const verPag = () => ir('sv/' + encodeURIComponent(siglaDe(x.sv)));
  const campeones = useMemo(() => {
    const L = liga.llaves().filter((l) => l && l.sv === x.sv);
    return L.map((l) => [l, liga.campeon(l)]).filter((c) => c[1].length).slice(0, 4);
  }, [liga, x.sv]);
  const difer = x.compara === false || x.antes == null ? 0 : (x.puntos || 0) - x.antes;
  const partes = PT.map(([k, t, de, d]) => [t, (x.partes || {})[k] || 0, de, d]);
  const floja = partes.slice().sort((a, b) => (b[2] - b[1]) - (a[2] - a[1]))[0];
  const dias = p.dias || [], mDia = Math.max(1, ...dias.map((d) => d[1] || 0)), mejor = dias.reduce((a, d, i) => (d[0] > 1 && (a < 0 || d[1] > dias[a][1]) ? i : a), -1);
  const fr = p.franjas || [], mFr = Math.max(1, ...fr.map((d) => d[1] || 0));
  const mSem = Math.max(1, ...sem.map((s) => s[1] || 0));
  const quien = <Quien x={x} preg={preg} setPreg={setPreg} puedo={p_('final')} irA={irA} />;
  const listaPide = sube ? sube.pide : pide, ok = listaPide.filter((r) => r[2]).length;
  const PGS = {
    hoy: () => (
      <>
        <div className="so-g2 a">{quien}
          <Cj t="Tu puntaje"><div className="so-pz"><p className="so-pg"><b className="gr">{x.puntos || 0}</b><span>de 100<em>{difer ? (difer > 0 ? 'Subiste ' : 'Bajaste ') + Math.abs(difer) + ' en 4 semanas' : 'Tus últimas 4 semanas'}</em></span></p>
            <ul>{partes.map(([t, n, de]) => <Barra key={t} t={t} x={n + ' de ' + de} w={n / de} />)}</ul>
            <p>Donde más te falta: <b>{floja[0].toLowerCase()}</b>. {floja[3]}</p></div></Cj></div>
        <div className="so-g2 a">
          <Cj t="Hoy en tu servidor" p={semana.length ? pl(semana[2] || 0, 'rapero', 'raperos') + ' y ' + pl(semana[3] || 0, 'persona nueva', 'personas nuevas') + ' esta semana.' : ''}>
            {hoy.length ? <ul className="so-hy">{hoy.map((c) => (
              !c.ll && p_('eventos') && X.idDe(c) ? <CambioEv key={c.t + c.n} c={c} X={X} hora={hora(c.t)} n={nomEv(c.n)} futuro={Date.parse(c.t) > +liga.ahora} />
              : <li key={c.t + c.n}><b className="gr">{hora(c.t)}</b><div><b>{nomEv(c.n)}</b><span>{c.ll ? 'La llave ya está' : Date.parse(c.t) > +liga.ahora ? 'Todavía no empieza' : 'Sin llave todavía'}</span></div>
                <div className="so-hb">{c.ll ? <button type="button" className="so-b" onClick={() => ir('llave/' + c.ll)}>Ver la llave</button> : c.link ? <a className="so-b" href={c.link} target="_blank" rel="noopener noreferrer">Ver el anuncio</a> : null}</div></li>
            ))}</ul> : <><p className="so-va">Hoy no anunciaste ninguno.</p><button type="button" className="so-b" onClick={() => irA('eve')}>Anunciar uno</button></>}</Cj>
          <Cj t="Arregla esto" k="am">{grab ? <Pieza><AvisoUlaya a={x.grabador} /></Pieza> : null}
            {falta.length ? <ul className="so-hy ar">{falta.slice(0, 2).map((r) => <li key={r[0]}><div><b>{r[0]}</b><span>{may(r[1])}{r[3] ? '. Todavía no cuenta' : ''}</span></div></li>)}</ul>
              : grab ? null : <p className="so-va">Todo funciona. Si algo se rompe, sale aquí con los pasos para arreglarlo.</p>}</Cj></div>
        <div className="so-g2">
          <Cj t="Lo que más te conviene"><ol className="so-cn">
            {sugs.slice(0, sinT.length ? 2 : 3).map(([t, a]) => <li key={t}><div><b>{t}</b></div>{a && a !== 'hoy' ? <button type="button" className="lk" onClick={() => irA(a)}>Verlo</button> : <button type="button" className="lk" onClick={() => irA('eve')}>Anunciar uno</button>}</li>)}
            {sinT.length ? <li><div><b>{pl(sinT.length, 'de tu gente no tiene', 'de tu gente no tienen')} su tarjeta</b><span>Se verifican una vez y les sale sola.</span></div><button type="button" className="lk" onClick={() => irA('gen')}>Ver quiénes</button></li> : null}
            {!sugs.length && !sinT.length ? <li><div><b>Haz tu próximo evento</b><span>Tu gente vuelve si hay otro cerca.</span></div><button type="button" className="lk" onClick={() => irA('eve')}>Anunciarlo</button></li> : null}</ol></Cj>
          <Cj t={sube ? 'Para subir al Tier ' + sube.a : 'Para seguir en el Tier ' + x.tier}>{listaPide.length ? <>
            <ul className="so-pi">{listaPide.map((r) => <li key={r[0]} className={r[2] ? 'o' : undefined}><b>{r[0]}</b><span>{r[1]}</span><em>{r[2] ? 'Hecho' : r[3] ? 'Va' : 'Falta'}</em></li>)}</ul>
            <p className="so-cp">{ok === listaPide.length ? (sube ? 'Cumples con todo. La Liga lo revisa y te avisa.' : 'Cumples con lo que pide.') : 'Te falta' + (listaPide.length - ok > 1 ? 'n ' : ' ') + (listaPide.length - ok) + ' de ' + listaPide.length + '.'}</p></> : <p className="so-va">Se mide en la próxima vuelta, cada media hora.</p>}</Cj></div>
        <Cj t="Tus eventos, semana por semana" p={sem.length ? pl(o.ev || 0, 'evento', 'eventos') + ' en 8 semanas, con ' + coma(o.pe) + ' raperos de promedio.' : ''}>
          {sem.length > 2 ? <div className="so-se" role="img" aria-label={'Eventos por semana: ' + sem.map((s) => s[1]).join(', ')}>{sem.map(([d, n], i) => <span key={d} style={{ '--h': n / mSem }} className={i === sem.length - 1 ? 'h' : undefined}><b>{n}</b><i /><em>{Number(d.slice(8))}/{Number(d.slice(5, 7))}</em></span>)}</div>
            : <p className="so-va">Con tres semanas de eventos sale tu gráfica.</p>}</Cj>
      </>
    ),
    con: () => (
      <div className="so-g2 a so-co">{quien}<div className="so-gc so-rv">
        <Cj t="¿Quién es?"><Pieza><QuienStaff sv={x.sv} rol={x.rol} permisos={permisos} /></Pieza></Cj>
        <Cj t="Lo que te reportaron"><Pieza><LlavesStaff sv={x.sv} rol={x.rol} permisos={permisos} /></Pieza></Cj></div></div>
    ),
    eve: () => (
      <>
        <Anunciar liga={liga} x={x} permisos={permisos} foto={foto}
          estilo={alto ? <Cj t="Tus eventos de estilo" p={x.tier === 2 ? 'Tu Tier pide uno por mes.' : 'Marca uno de tus próximos eventos con un estilo de juego.'}><Pieza><EstiloStaff sv={x.sv} rol={x.rol} permisos={permisos} liga={liga} /></Pieza></Cj> : null}
          ligas={<Cj t="Tus ligas"><Pieza><LigasStaff sv={x.sv} rol={x.rol} permisos={permisos} /></Pieza></Cj>} />
        <Cj t="Los que ya hiciste">{pasados.length ? <ul className="so-ya">{pasados.map((c) => {
          const d = <><b className="gr">{Number(String(liga.diaClave(c.t)).slice(-2))}</b><span><b>{nomEv(c.n)}</b>{dia(c.t, { weekday: 'long' })}, {hora(c.t)}</span></>;
          return <li key={c.t + c.n}>{d}<em className={c.ll || c.jugado ? 'o' : undefined}>{c.ll ? <button type="button" onClick={() => ir('llave/' + c.ll)}>Llave leída</button> : c.jugado ? 'Llave leída' : 'Falta la llave'}</em></li>;
        })}</ul> : <p className="so-va">Tu primer evento aparece aquí con su llave.</p>}</Cj>
      </>
    ),
    gen: () => {
      const V7 = [[7, 'Antes de una semana'], [30, 'Antes de un mes'], [90, 'Antes de tres meses']].map(([w, t]) => [w, t, rt[String(w)] || [0, 0]]).filter(([, , a]) => a[0] >= 5);
      const L = v.liga || {};
      return (
        <>
          <div className={crews.length ? 'so-g2 b' : ''}>
            <Cj t="¿Vuelven los nuevos?">{v.n >= 10 ? <p className="so-vn"><b className="gr">{pct(v.v, v.n)}%</b><span>{num(v.v)} de {num(v.n)} que debutaron contigo compitieron otra vez en 14 días.{L.n ? ' En toda la Liga, el ' + pct(L.v, L.n) + '%.' : ''}</span></p>
              : <p className="so-va">{v.n ? 'Van ' + v.n + ' con sus 14 días cumplidos.' : 'Todavía nadie cumple 14 días.'} Con 10 sale tu porcentaje.{L.n ? ' En toda la Liga vuelve el ' + pct(L.v, L.n) + '%.' : ''}</p>}
            {V7.length ? <ul className="so-br">{V7.map(([w, t, a]) => <Barra key={w} t={t} x={pct(a[1], a[0]) + '%'} w={a[1] / a[0]} />)}</ul> : null}
            {rt.consejo ? <p className="so-cp">{rt.consejo}</p> : null}</Cj>
            {crews.length ? <Cj t="Crews en tu casa"><ul className="so-cw">{crews.slice(0, 4).map(([id, n, cu]) => <li key={id}><b>{limpio(n)}</b><span>{pl(cu, 'persona', 'personas')}</span></li>)}</ul></Cj> : null}</div>
          <Invitar liga={liga} v={v} Cj={Cj} pl={pl} ir={ir} />
          <div className="so-g2">
            <Cj t="Qué día viene más gente" p={mejor >= 0 ? 'Raperos por evento, de promedio.' : ''}>{mejor >= 0 ? <ul className="so-br">{DIA.map((t, i) => { const d = dias[i] || [0, 0]; return <Barra key={t} t={t} x={d[0] ? coma(d[1]) : '0'} w={d[1] / mDia} m={i === mejor} />; })}</ul> : <p className="so-va">Sale cuando repitas un día.</p>}</Cj>
            <Cj t="A qué hora" p={fr.some((f) => f[0]) ? 'Raperos por evento, en hora del este.' : ''}>{fr.some((f) => f[0]) ? <ul className="so-br">{FRA.map((t, i) => { const d = fr[i] || [0, 0]; return d[0] ? <Barra key={t} t={t} x={coma(d[1])} w={d[1] / mFr} m={d[1] === mFr} /> : null; })}</ul> : <p className="so-va">Sale cuando repitas una hora.</p>}</Cj></div>
          <div className="so-g2 b">
            <Cj t={'Tus ' + num(p.gente_total || raperos.length) + ' raperos'}>{raperos.length ? <><ol className="so-ra">{raperos.slice(0, 8).map(([n, k, ev, pts], i) => <li key={k}><i>{i + 1}</i><Cara k={k} t={44} /><b>{limpio(n)}</b><span>{pl(ev, 'evento', 'eventos')}</span><em>{num(pts)}</em></li>)}</ol>
              <button type="button" className="lk" onClick={() => ir('sv/' + encodeURIComponent(siglaDe(x.sv)))}>Verlos a todos</button></> : <p className="so-va">Aquí salen los que más compiten en tu servidor.</p>}</Cj>
            <Cj t="Les falta su tarjeta">{sinT.length ? <><p className="so-cs">{sinT.slice(0, 8).map((f) => <Cara key={f.k} k={f.k} t={44} />)}</p>
              <p className="so-cp">{sinT.slice(0, 3).map((f) => limpio(f.n)).join(', ')}{sinT.length > 3 ? ' y ' + num(sinT.length - 3) + ' más' : ''}. Se verifican una vez y les llega sola.</p><Pieza><SinCartaSv liga={liga} xs={sinT} /></Pieza></>
              : <p className="so-va">Toda tu gente tiene su tarjeta.</p>}</Cj></div>
        </>
      );
    },
    pag: () => (
      <>
        <div className="so-g2 b">
          {p_('pagina') ? <Cj t="Tu página">{ideal ? <div className="su">{ideal}</div> : null}<Pieza><TuPagina sv={x.sv} /></Pieza><div className="so-bs"><button type="button" className="so-b" onClick={verPag}>Ver tu página</button></div></Cj> : null}
          <div className="so-gc"><Cj t="Quién la mira">{tv ? <p className="so-vn"><b className="gr">{num(tv)}</b><span>{tv === 1 ? 'visita' : 'visitas'} en 4 semanas</span></p> : <p className="so-va">Todavía no hay visitas contadas.</p>}
            <p className="so-cp">Una por persona y por día. Suben cuando compartes tu página después de un evento.{x.seguidores ? ' ' + pl(x.seguidores, 'persona te sigue', 'personas te siguen') + ' en la página.' : ''}</p></Cj>
            <Cj t="En Publicaciones"><Pieza><MuroStaff sv={x.sv} rol={x.rol} permisos={permisos} /></Pieza></Cj></div></div>
        <Cj t="Imágenes para tus redes" p={alto ? 'Cada lunes, ' + (x.tier === 1 ? 5 : 2) + ' con lo de tu semana.' : ''}>{alto ? <Pieza><RedesPanel sv={x.sv} tier={x.tier} liga={liga} /></Pieza>
          : <><p className="so-va">Desde el Tier 2 te llegan 2 por semana, y en el Tier 1 son 5. Salen solas con lo que pasó en tus eventos.</p><button type="button" className="lk" onClick={() => irA('hoy')}>Qué te falta para subir</button></>}</Cj>
        {p_('ajustes') ? <Cj t="El fondo de tus batallas"><Pieza><FondoVs sv={x.sv} rol={x.rol} permisos={permisos} /></Pieza></Cj> : null}
      </>
    ),
    pre: () => {
      const cerrado = (t, c, d) => <Cj t={t}><p className="so-vn c"><b className="gr">{c}</b></p><p className="so-cp">{d}</p><button type="button" className="lk" onClick={() => irA('hoy')}>Qué te falta</button></Cj>;
      const cons = alto ? <Cj t="El consejo de servidores"><Pieza><ConsejoStaff sv={x.sv} rol={x.rol} permisos={permisos} /></Pieza></Cj> : cerrado('Tu voto en el consejo', 'Se abre en el Tier 2', 'Opinas y votas lo que la Liga quiere cambiar.');
      const cam = campeones.length ? <Cj t="Tus últimos campeones"><ul className="so-cpn">{campeones.map(([l, g]) => <li key={l.n}>{g.slice(0, 2).map((n) => <Cara key={n} k={(liga.fila(n) || {}).k || ''} n={n} t={64} />)}<div><b>{g.map(limpio).join(' y ')}</b><span>{liga.nombreLlave(l)}</span></div></li>)}</ul></Cj> : null;
      const pas = <Cj t="Pases para regalar">{r2 ? <p className="so-pq" aria-hidden="true">{[1, 2, 3, 4, 5].map((i) => <img key={i} src={r2 + '/web/k-insignia-premium.webp'} alt="" />)}</p> : null}<Pieza><PasesPanel x={x} liga={liga} /></Pieza></Cj>;
      return x.tier === 1 ? <div className="so-g2">{pas}<div className="so-gc so-rv">{cons}{cam}</div></div>
        : <><div className="so-g2">{cons}{cerrado('Pases para tus campeones', 'Se abre en el Tier 1', 'Cada mes te damos Pases Premium. Los regalas en tus eventos.')}</div>{cam}</>;
    },
    bot: () => (
      <>{p_('ajustes') ? <Cj t="Dónde escribe y cómo se porta" p="ULAYA es nuestro bot. Todo se guarda solo."><Pieza><Ajustes sv={x.sv} tier={x.tier} /></Pieza></Cj> : null}
        <Cj t="El bot, con tu cara"><Pieza><PerfilBot sv={x.sv} puedeCambiar={p_('ajustes')} /></Pieza></Cj></>
    ),
    equ: () => (
      <div className="so-g2 b">
        <Cj t="Tu equipo" p="Entran a este panel con su propia cuenta.">{dueno ? <Pieza><Equipo sv={x.sv} /></Pieza> : <p className="so-va">Sólo el dueño suma o saca gente.</p>}
          <dl className="so-ro"><div><dt>Admin</dt><dd>Todo, menos cambiar el equipo.</dd></div><div><dt>Moderador</dt><dd>Eventos, llaves, ligas y quién ganó.</dd></div><div><dt>Asistente</dt><dd>Sugiere, y otro lo aprueba.</dd></div></dl></Cj>
        <Cj t="Quién te representa">{p_('repre') ? <Pieza><Representantes sv={x.sv} /></Pieza> : <p className="so-cp">Vota en el consejo y habla por tu gente cuando la Liga pregunta. Lo eligen el dueño y los admins.</p>}</Cj>
        {p_('ajustes') ? <Cj t="Quién quiere ayudarte" k="an2"><Ayudar X={X} alCanal={() => irA('bot')} /></Cj> : null}</div>
    ),
  };
  return (
    <div id="v-pa">
      <section className="so-cz" aria-labelledby="sopn" style={{ '--k': claro(((liga.svs || {})[x.sv] || {}).color || '#e41373') }}>{foto ? <img src={foto} alt="" onError={(e) => { e.currentTarget.style.display = 'none'; }} /> : null}<div className="an"><Escudo sv={x.sv} t={112} className="so-lo" />
        <div><h1 className="gr" id="sopn">{nombre}</h1><p>Tier {x.tier}. {p.gente_total ? pl(p.gente_total, 'rapero compitió', 'raperos compitieron') + ' contigo' : 'Recién llegas'}</p>
          {svs.length > 1 ? <label className="so-ot"><span>Cambiar a</span><select aria-label="Cambiar de servidor" value={x.sv} onChange={(e) => alElegir(e.target.value)}>{svs.map((y) => <option key={y.sv} value={y.sv}>{limpio(y.nombre || '') || siglaDe(y.sv)}</option>)}</select></label> : null}</div>
        <div className="so-bb"><Boton onClick={() => irA('eve')}>Anunciar un evento</Boton><button type="button" className="lk" onClick={verPag}>Ver tu página</button></div></div></section>
      <div className="so-pb"><div className="an"><nav className="so-na" ref={menu} aria-label="Tu panel">{GR.map(([k, t]) => <button key={k} type="button" aria-current={ar === k || undefined} onClick={() => irA(k)}>{t}{k === 'con' && contesta ? <b role="img" aria-label={contesta + ' por contestar'}>{contesta}</b> : null}</button>)}
        <button type="button" className="so-nx" onClick={verPag}>Ver página</button></nav>
        <div className="so-pc" ref={cuerpo} tabIndex={-1}>{PGS[ar]()}</div></div></div>
    </div>
  );
}
