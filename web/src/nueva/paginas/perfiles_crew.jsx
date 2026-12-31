// 👥 LA PÁGINA DE UNA CREW (`#/crew/<id>`). Es la de la maqueta (`comunidad.html#crew-<id>`), pieza por pieza: la fila de
// Comunidad y «‹ Crews», el escudo con su lema, «Su semana» (el cofre, los puntos por día y la misión de dúo), la gente con
// su tarjeta al lado, «Lo que pasó» y las otras crews. Para quien lidera, además, «Te toca a ti» y «Manejar la crew»
// (`ManejarCrew`, en `crews_manejar.jsx`).
// Los números salen del ciclo (`liga.d.crews_tiers`: la semana, los días, los dúos y el cofre) y de la lista en vivo
// (`useCrews()`: quién está, su rol y los respetos). ⚠️ Sin dato no hay pieza: nada se inventa.
// `crew/<id>/ajustes[/<sección>]` (la dirección de antes) es esta misma página con «Manejar la crew» abierta en esa pestaña; con
// el lápiz de Mod prendido, también la de una crew ajena (30/12/2026: se veían los ajustes de la página de hoy, sin diseño).
import { useEffect, useMemo, useRef, useState } from 'react';
import { usarCss } from '../../css.js';
import cssEnt from './perfiles_entidad.css?inline';
import css from './comunidad.css?inline';
import cssCrews from './crews.css?inline';
import { Boton, Cara, Tarjeta, Vacio } from '../piezas.jsx';
import { AltoFijo } from '../alto.jsx';
import { limpio, num, quienMira } from '../../liga.js';
import { ROL_NOMBRE, accionCrew, armarCrews, crewViva, errorCrew, linkCrew, pedirCrews, useCrews } from '../../crews.js';
import { paraAbrir } from '../../crew_semana.jsx';
import { useModsEstado, useQuienMod } from '../../mods.js';
import { CrewReclama } from '../../regreso.jsx';
import { usePerfilesLiga } from './eventos_util.jsx';
import { Baldosa, EscudoCrew, Flecha, HUB, PartesComunidad, aspectoCrew, cls, enLetras, nombreCrew, portadaCrew, quieto } from './comunidad_util.jsx';
import { Entra, vaDe } from './crews_lista.jsx';
import { cierraEl } from './crews_hora.js';
import { ManejarCrew } from './crews_manejar.jsx';
import { textoCrew } from './crews_crear.jsx';
import { ConEnlace, codigoPara, pasarEnlace } from './crews_invita.jsx';

const DIA = 86400000;
/** Las secciones de los ajustes de antes, en las pestañas de `ManejarCrew` */
const AJUSTES = { consejos: 'con', crew: 'nom', entrada: 'ent', invitar: 'inv', pedidos: 'ped', gente: 'gen', reps: 'rep', tarjeta: 'tar', yo: 'sal' };
const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
/** «hoy», «ayer», «hace 4 días»… de una fecha sola (AAAA-MM-DD) */
function hace(iso, ahora) {
  const n = Math.floor((ahora - Date.parse(iso + 'T16:00:00Z')) / DIA + 0.5);
  if (!Number.isFinite(n)) return '';
  return n < 1 ? 'hoy' : n < 2 ? 'ayer' : n < 14 ? 'hace ' + n + ' días' : n < 60 ? 'hace ' + Math.round(n / 7) + ' semanas' : 'hace ' + Math.round(n / 30) + ' meses';
}
/** Un botón que hace algo de la crew y dice cómo le fue */
function useHacer() {
  const [va, setVa] = useState('');
  const [msg, setMsg] = useState('');
  const hacer = (id, cuerpo, ok) => {
    if (va) return Promise.resolve(null);
    setVa(id); setMsg('');
    return accionCrew(cuerpo).then((j) => {
      setVa('');
      if (j && j.ok) { setMsg(typeof ok === 'function' ? ok(j) || '' : ok || ''); return j; }
      if (j) setMsg(textoCrew(errorCrew(j)));
      return null;
    }).catch(() => { setVa(''); setMsg('No pude. Prueba de nuevo en un rato.'); return null; });
  };
  return { va, msg, setMsg, hacer };
}

/** «Su semana»: el cofre, los puntos de cada día y la misión de dúo */
function LaSemana({ liga, x, T, yo }) {
  const c = x.c, C = T && T.cofre;
  if (!T) return null;
  const pts = (T.gente || {})[c.id] || {};
  const verificados = (c.gente || []).filter((g) => !g[3]).map((g) => g[0]);
  const n = verificados.length, min = (C && C.min) || 2, meta = C ? paraAbrir(C, n) : 0, falta = Math.max(0, meta - x.jugaron);
  const orden = verificados.slice().sort((a, b) => (pts[b] || 0) - (pts[a] || 0));
  const D = ((T.dia || {})[c.id] || []).slice(0, 7);
  while (D.length < 7) D.push(0);
  const M = Math.max(1, ...D);
  const hoy = T.sem ? Math.floor((liga.ahora - Date.parse(T.sem + 'T05:00:00Z')) / DIA) : -1;
  const pares = (T.duos || {})[c.id] || [];
  const duo = pares.find((p) => yo && p.includes(yo)) || pares[0] || null;
  const van = (k) => Math.min((C && C.duo_ev) || 2, Number((T.ev_n || {})[k]) || 0);
  const cada = C ? 'Cada uno que compitió se lleva ' + num(C.pdt) + ' Puntos de Tienda' + (C.top ? ' y el que más sumó, ' + num(C.top) : '') + '.' : '';
  const caja = liga.d.r2 ? liga.d.r2 + '/web/k-caja.webp' : '';
  const cierra = cierraEl(liga);
  return (
    <section className="cm-n" aria-labelledby="cmu1"><div className="an">
      <div className="cm-t"><h2 className="gr" id="cmu1">{x.mia ? 'Nuestra semana' : 'Su semana'}</h2>{cierra ? <p>Cierra {cierra}.</p> : null}</div>
      <div className="cm-se">
        {C ? (
          <div className="co"><img src={caja} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} /><div>
            <h3 className="gr">{n < min ? 'Con uno solo no hay cofre' : falta ? (falta === 1 ? 'Falta uno para el cofre' : 'Faltan ' + falta + ' para el cofre') : 'Cofre abierto'}</h3>
            <p>{n < min ? 'Hacen falta dos que compitan en la semana.'
              : (!x.jugaron ? 'Nadie compitió todavía y hacen falta ' + meta + '. ' : falta ? (x.jugaron === 1 ? 'Compitió 1' : 'Compitieron ' + x.jugaron) + ' de los ' + meta + ' que hacen falta. ' : 'Ya compitieron ' + x.jugaron + '. ') + cada}</p>
            <div className="si" aria-hidden="true">{orden.slice(0, 12).map((k) => <span key={k} className={pts[k] ? 's' : undefined}><Cara className="cm-c" k={k} t={0} /></span>)}</div>
          </div></div>
        ) : null}
        <div className="di"><h3 className="gr">{num(x.semPts)} puntos</h3>
          <div className="ho">{D.map((v, i) => <div key={DIAS[i]}><b>{v ? num(v) : ''}</b><i style={{ height: (v / M) * 100 + '%' }} /><span className={i === hoy ? 'h' : undefined}>{DIAS[i]}</span></div>)}</div></div>
        {C && C.duo ? (
          <div className="du">{duo ? (
            <>
              <h3 className="gr">Misión de dúo</h3>
              <ul>{duo.map((k) => <li key={k}><Cara className="cm-q" k={k} t={0} /><b>{liga.nombreDe(k)}</b>{[1, 2].map((i) => <i key={i} className={cls('gr', van(k) >= i && 'ya')} aria-label={van(k) >= i ? 'Evento ' + i + ', hecho' : 'Evento ' + i + ', falta'}>{i}</i>)}</li>)}</ul>
              <p>Si los dos compiten en dos eventos, ganan {num(C.duo)} Puntos de Tienda cada uno.{yo && duo.includes(yo) && !duo.some((k) => van(k)) ? ' Todavía no empezaron.' : ''}</p>
            </>
          ) : <><h3 className="gr">Sin dúo todavía</h3><p>Con dos personas, cada semana sale una pareja que gana {num(C.duo)} Puntos de Tienda cada uno si los dos compiten en dos eventos.</p></>}</div>
        ) : null}
      </div>
    </div></section>
  );
}

/** La gente: la lista con lo que sumó cada uno y, al lado, su tarjeta. A los de tu crew les puedes dar un empujón o tu respeto */
function Gente({ liga, x, T, mia, ir, alInvitar }) {
  const c = x.c, pts = (T && T.gente && T.gente[c.id]) || {};
  const yo = x.mia && mia ? mia.de : '';
  const roles = Object.fromEntries((c.gente || []).map(([k, r]) => [k, r]));
  const G = x.ks.slice().sort((a, b) => (pts[b] || 0) - (pts[a] || 0) || ((liga.persona(b) || {}).pts || 0) - ((liga.persona(a) || {}).pts || 0));
  const [sel, setSel] = useState('');
  const [fin, setFin] = useState(false);
  const lista = useRef(null);
  const { va, msg, setMsg, hacer } = useHacer();
  const k = G.includes(sel) ? sel : (yo && G.find((o) => o !== yo)) || G[0];
  if (!k) return null;
  const f = liga.persona(k) || {};
  const mio = (mia && mia.semana) || {}, ya = mio.resp || '';
  const elegir = (o) => { setSel(o); setMsg(''); };
  const resto = () => {
    const l = lista.current;
    if (!l) return;
    const f0 = l.scrollTop > 10 || l.scrollLeft > 10;
    l.scrollTo({ top: f0 ? 0 : l.scrollHeight, left: f0 ? 0 : l.scrollWidth, behavior: quieto() ? 'auto' : 'smooth' });
    setFin(!f0);
  };
  const tieneCarta = (f.c || []).includes('temporada');
  const s = pts[k] || 0, ult = f.ult && f.ult[0] ? 'Lo último: ' + (f.ult[1] ? f.ult[1] + ', ' : '') + hace(f.ult[0], liga.ahora) + '.' : f.ev ? '' : 'Aún no tiene eventos esta temporada.';
  // lo que le puedes hacer a cada quien: tocar a otro no mueve la página, el cuadro guarda el alto del que más botones tiene
  const botones = (o) => {
    const s = pts[o] || 0, emp = (mio.emp || []).includes(o);
    return (
      <>
        {yo && o !== yo ? (
          <>
            {s ? null : <Boton tono={emp ? 'v' : 'n'} disabled={emp} cargando={va === 'e' + o} onClick={() => hacer('e' + o, { accion: 'empujar', a: o }, '')}>{emp ? 'Le sonó la campana' : 'Darle un empujón'}</Boton>}
            <Boton tono="n" chico className="k" aria-pressed={ya === o} disabled={!!ya} cargando={va === 'r' + o} onClick={() => hacer('r' + o, { accion: 'respeto', a: o }, '')}>{ya === o ? 'Tiene tu respeto' : 'Darle mi respeto'}</Boton>
            <button type="button" className="lk" onClick={() => ir('r/' + encodeURIComponent(o))}>Ver su perfil</button>
          </>
        ) : <Boton tono="n" chico className="k" onClick={() => ir('r/' + encodeURIComponent(o))}>{yo ? 'Ver mi perfil' : 'Ver su perfil'}</Boton>}
      </>
    );
  };
  return (
    <section className="cm-b" aria-labelledby="cmu2"><div className="an">
      <div className="cm-t"><h2 className="gr" id="cmu2">{G.length === 1 ? 'Por ahora, una persona' : 'Los ' + enLetras(G.length)}</h2>
        <p>{yo ? 'El respeto es uno por semana. El empujón le suena en su campana y nada más.' : 'Toca a alguien para ver cómo le va.'}</p></div>
      <div className="cm-gn">
        <div className="li" ref={lista} role="group" aria-label="La gente">
          {G.map((o) => <button key={o} type="button" aria-pressed={o === k} onClick={() => elegir(o)}><Cara className="cm-c" k={o} t={0} /><span><b>{liga.nombreDe(o)}</b>{ROL_NOMBRE[roles[o]] || 'Miembro'}</span><b className="gr">{num(pts[o] || 0)}</b></button>)}
          {G.length < 5 && G.length < x.max ? (
            <div className="hu"><b className="gr">Caben {x.max - G.length} más</b>{x.mia ? <Boton tono="n" chico className="k" onClick={alInvitar}>Invitar a alguien</Boton>
              : c.entrada === 'abierta' ? 'Aquí entras al momento.' : c.entrada === 'pedido' ? 'Pide entrar y te contestan.' : 'Se entra con invitación.'}</div>
          ) : null}
        </div>
        <div className="de" aria-live="polite">
          <div className="ct">{tieneCarta ? <Tarjeta k={k} chica /> : <Cara className="cm-q" k={k} t={0} />}</div>
          <div className="tx"><h3 className="gr">{liga.nombreDe(k)}</h3>
            <p>{s ? 'Sumó ' + num(s) + ' puntos esta semana.' : 'Esta semana todavía no compitió.'} {ult}</p>
            <AltoFijo justo className="ac" otras={G.map(botones)}>
              {botones(k)}
              {msg ? <p className="cm-mu" role="status" style={{ minHeight: 0, margin: 0 }}>{msg}</p> : null}
            </AltoFijo></div>
        </div>
      </div>
      {G.length > 6 ? <button type="button" className="lk cm-mg" onClick={resto}>{fin ? 'Volver al principio' : 'Ver el resto de la lista'}</button> : null}
    </div></section>
  );
}

/** «Lo que pasó»: hasta cuatro líneas, de lo de esta semana a la temporada */
function loQuePaso(liga, x, T) {
  const c = x.c, L = [], pts = (T && T.gente && T.gente[c.id]) || {};
  const g = Object.keys(pts).filter((k) => pts[k]).sort((a, b) => pts[b] - pts[a])[0];
  if (g) L.push(['Esta semana', liga.nombreDe(g) + ' es quien más sumó, con ' + num(pts[g]) + '.']);
  const r = ((c.semana && c.semana.ult) || [])[0];
  if (r) L.push([diaDe(liga, r[2]), r[3] ? 'Entró ' + liga.nombreDe(r[1]) + ' y ' + liga.nombreDe(r[0]) + ' le dio su respeto.' : liga.nombreDe(r[0]) + ' le dio su respeto a ' + liga.nombreDe(r[1]) + '.']);
  if (!T) return L;
  const u = (T.cofre_ult || {})[c.id], pa = Number(((T.crews || {})[c.id] || [])[4] || 0);
  L.push(['La pasada', u && u[1] ? (u[1] === 1 ? 'Compitió 1' : 'Compitieron ' + u[1]) + ' de ' + u[0] + ', sumaron ' + num(pa) + ' puntos y el cofre ' + (u[2] ? 'se abrió' : 'quedó cerrado') + '.' : pa ? 'Cerró con ' + num(pa) + ' puntos.' : 'No compitió nadie.']);
  const v = vaDe(T, x);
  L.push(['Categoría', v === 'Sube' ? 'Si cerrara hoy, sube a ' + T.nombres[x.tier + 1] + '.'
    : v === 'Baja' ? 'Si cerrara hoy, baja a ' + T.nombres[x.tier - 1] + '. Le faltan ' + num(T.baja[x.tier] - x.semPts) + ' para quedarse.' : 'Está en ' + T.nombres[x.tier] + '.']);
  L.push(['Temporada', x.pts ? 'Lleva ' + num(x.pts) + ' puntos entre todos.' : 'Todavía no suma puntos.']);
  return L.slice(0, 4);
}
function diaDe(liga, ms) {
  const t = String(liga.cuando(ms) || '').replace(/^hace .*(min| h)$/, 'hoy').replace(/^anoche$/, 'ayer');
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : 'Esta semana';
}

export default function PerfilCrew({ liga, id: id0, ruta, ir }) {
  usarCss('n-comunidad', css);
  usarCss('n-crews', cssCrews);
  usarCss('n-perfiles-entidad', cssEnt);
  const id = (() => { try { return decodeURIComponent(String(id0 || '')); } catch (e) { return String(id0 || ''); } })();
  const partes = (ruta && ruta.partes) || [];
  const { dc } = quienMira();
  const { mia, todas, todasNo } = useCrews();
  // 🛠️ Owner o Admin con «Entrar como su Líder» prendido en el lápiz: maneja crews ajenas
  const Q = useQuienMod(dc, (liga.yo && liga.yo.k) || (dc && dc.clave) || ''), M = useModsEstado(), comoMod = !!(Q.admin && M.crews);
  const P = usePerfilesLiga();
  const { va, msg, setMsg, hacer } = useHacer();
  const [saliendo, setSaliendo] = useState(false);
  const [cayo, setCayo] = useState(false);          // el enlace de invitación ya no sirve: se ofrece lo de siempre
  const xs = useMemo(() => armarCrews(liga, todas, mia, P), [liga, todas, mia, P]);
  const cs = liga.d.crews || [];
  const viva = crewViva(id) || (() => { const c = cs.find((o) => limpio(o.crew).toLowerCase() === limpio(id).toLowerCase()); return c ? crewViva(c.clave || c.crew) : null; })();
  const x = viva ? xs.find((o) => o.c.id === viva.id) : null;
  // 🔁 una crew recién fundada puede no estar todavía en la lista: se pide de nuevo antes de decir que no existe
  const reintento = useRef(null);
  const [esperaFin, setEsperaFin] = useState(false);
  useEffect(() => {
    if (viva || !todas || reintento.current) return undefined;
    reintento.current = todas;
    pedirCrews(true);
    const t = setTimeout(() => setEsperaFin(true), 5000);
    return () => clearTimeout(t);
  }, [viva, todas]);
  useEffect(() => { setSaliendo(false); setCayo(false); setMsg(''); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const noEsta = !!todas && !!reintento.current && (todas !== reintento.current || esperaFin);

  const volver = (
    <nav className="vol" aria-label="Dónde estás"><div className="an">
      <a className="gr" href="#/crews" onClick={(e) => { if (e.button || e.ctrlKey || e.metaKey) return; e.preventDefault(); ir('crews'); }}><Flecha izq />Crews</a>
      <b className="gr">{x ? nombreCrew(x.c) : 'Crew'}</b>
    </div></nav>
  );
  if (!x) {
    return (
      <main className="cm" id="cmm">
        <PartesComunidad en="crews" ir={ir} />{volver}
        <section className="cm-b" role="status"><div className="an">
          {noEsta ? <Vacio titulo="Esa crew no existe" texto="Puede que la hayan cerrado o que el enlace esté mal." boton={{ texto: 'Ver las crews', tono: 'v', onClick: () => ir('crews') }} />
            : todasNo ? <Vacio titulo="No pude traer la crew" texto="Puede ser la conexión." boton={{ texto: 'Probar de nuevo', tono: 'n', onClick: () => pedirCrews(true) }} /> : <p className="cm-mu">Cargando la crew</p>}
        </div></section>
      </main>
    );
  }

  const c = x.c, T = liga.d.crews_tiers && liga.d.crews_tiers.nombres ? liga.d.crews_tiers : null;
  const manda = x.mia && mia && (mia.rol === 'lider' || mia.rol === 'colider');
  const enAj = partes[1] === 'ajustes', sec = enAj ? AJUSTES[partes[2]] || 'con' : '', modAj = enAj && comoMod && !x.mia;
  const as = aspectoCrew(c, x.logo), port = portadaCrew(liga, c);
  const otras = xs.filter((o) => o !== x && o.ks.length).sort((a, b) => b.semPts - a.semPts || b.pts - a.pts);
  const pasos = loQuePaso(liga, x, T);
  // el enlace que ya tenga sin tope; si no, uno nuevo. Quien no puede invitar comparte la página de la crew
  const invitar = () => {
    if (manda) { const h = document.getElementById('inicio-nuevo'), el = h && h.shadowRoot && h.shadowRoot.getElementById('cmma'); if (el) el.scrollIntoView({ behavior: quieto() ? 'auto' : 'smooth', block: 'start' }); return; }
    if (!mia || mia.rol === 'miembro') { pasarEnlace(c, HUB + '/freestyle-rap/crew/' + encodeURIComponent(c.id)).then(setMsg); return; }
    const l = (mia.links || []).find((o) => !o.max);
    if (l) { pasarEnlace(c, linkCrew(c.id, l.cod)).then(setMsg); return; }
    hacer('inv', { accion: 'link_crear', max: 0 }, '').then((j) => { if (j && j.cod) pasarEnlace(c, linkCrew(c.id, j.cod)).then(setMsg); });
  };
  const invi = x.mia && mia && (mia.inv || [])[0];
  const cod = x.mia || cayo ? '' : codigoPara(c.id);
  const cuerpo = (
    <>
      <LaSemana liga={liga} x={x} T={T} yo={x.mia && mia ? mia.de : ''} />
      <Gente key={c.id} liga={liga} x={x} T={T} mia={mia} ir={ir} alInvitar={invitar} />
      {x.mia ? <div className="pf-hoy"><CrewReclama liga={liga} crewId={c.id} /></div> : null}
    </>
  );
  return (
    <main className="cm" id="cmm">
      <PartesComunidad en="crews" ir={ir} />
      {volver}
      <section className={cls('cm-c1', port ? 'pr' : as.clara && 'cl')} style={{ '--f': as.f, ...port }}><div className="an cm-cg">
        <div className={cls('cm-ce', (cod || x.invitado) && 'ch')}><EscudoCrew logo={x.logo} nombre={c.nombre} sigla={c.sigla} /></div>
        <div className="cm-ci2">
          {T ? <span className="cm-et ne" style={{ background: (T.colores || [])[x.tier], color: '#0b0b0d' }}>{T.nombres[x.tier]}</span> : null}
          <h1 className="gr">{nombreCrew(c)}</h1>
          <p>{limpio(c.desc) ? '«' + limpio(c.desc) + '»' : 'Todavía no escribieron su lema.'}</p>
          <div className="cm-bo">
            {x.mia ? (
              saliendo ? (
                <>
                  <p className="q"><b>¿Sales de {nombreCrew(c)}?</b> Esperas 7 días para entrar a otra.</p>
                  <Boton cargando={va === 'salir'} onClick={() => hacer('salir', { accion: 'salir' }, '').then((j) => { if (j) ir('crews'); })}>Sí, salir</Boton>
                  <button type="button" className="lk" onClick={() => setSaliendo(false)}>No, quedarme</button>
                </>
              ) : (
                <>
                  <Boton cargando={va === 'inv'} onClick={invitar}>Invitar a alguien</Boton>
                  {mia && mia.rol !== 'lider' ? <button type="button" className="lk" onClick={() => setSaliendo(true)}>Salir de la crew</button> : null}
                  {invi ? <button type="button" className="lk" onClick={() => ir('crew/' + encodeURIComponent(invi.crew))}>Tienes una invitación</button> : null}
                </>
              )
            ) : cod ? <ConEnlace x={x} mia={mia} dc={dc} ir={ir} cod={cod} alEntrar={setMsg} alCaer={(t) => { setCayo(true); setMsg(t); }} />
              : <Entra x={x} mia={mia} dc={dc} ir={ir} adentro />}
            {comoMod && !x.mia && !enAj ? <button type="button" className="lk" onClick={() => ir('crew/' + encodeURIComponent(c.id) + '/ajustes')}>Manejarla como Mod</button> : null}
          </div>
          {msg ? <p className="cm-mu" role="status">{msg}</p> : null}
        </div>
      </div></section>
      {manda || modAj ? <ManejarCrew key={c.id + sec} liga={liga} ir={ir} seccion={sec} mod={modAj ? c.id : ''}>{cuerpo}</ManejarCrew> : cuerpo}
      <section className="cm-v" aria-labelledby="cmu4"><div className="an cm-pa3">
        {pasos.length ? <div><h2 className="gr" id="cmu4">Lo que pasó</h2><ul>{pasos.map((p) => <li key={p[0]}><b>{p[0]}</b><span>{p[1]}</span></li>)}</ul></div> : null}
        {otras.length ? (
          <div><h2 className="gr">Las otras</h2><div className="cm-pq2 o">{otras.map((o) => (
            <a key={o.c.id} href={'#/crew/' + encodeURIComponent(o.c.id)} aria-label={nombreCrew(o.c)} onClick={(e) => { if (e.button || e.ctrlKey || e.metaKey) return; e.preventDefault(); ir('crew/' + encodeURIComponent(o.c.id)); }}><Baldosa c={o.c} logo={o.logo} /><span>{o.c.sigla || nombreCrew(o.c)}</span></a>
          ))}</div></div>
        ) : null}
      </div></section>
    </main>
  );
}
