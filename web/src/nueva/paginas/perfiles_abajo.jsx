// La mitad de abajo del perfil de un rapero: sus ligas y su gente, las pestañas (Publicaciones, Eventos, Videos, Insignias),
// «Sobre él» al costado y sus récords. Va en papel, como en la maqueta. Los datos son los de `/api/perfiles` (`p`) y lo
// que ya calculó `datosV10()` (`D`). Sin dato no hay pieza: una pestaña sin nada no tiene botón.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Boton, Hoja } from '../piezas.jsx';
import { VentanaReporte } from '../reportar.jsx';
import { AltoFijo, Medida } from '../alto.jsx';
import { ksDe, limpio, num, rachaDe, siglaDe } from '../../liga.js';
import { accion, nombrePais } from '../../piezas.jsx';
import { sinB } from '../../perfil_datos.js';
import { escenaCel } from '../../fondos.js';
import { TEMAS } from '../ajustes_nueva.js';
import { pedirLigas } from '../../ligas_datos.js';
import { useCompetencias } from '../../competencias_datos.js';
import { crewDe, useCrews } from '../../crews.js';
import { miReaccion, useAplausos } from '../../aplausos.js';
import { autorDe, comentar, delHilo, useComentarios } from '../../comentarios.jsx';
import { usePase, usePaseDe } from '../../pase.js';
import { EscudoCrew } from './comunidad_util.jsx';
import { SIN_NOMBRE } from './eventos_util.jsx';
import { Notas, useNotas } from './perfiles_coment.jsx';
import { CaraN, Tj, aTarjeta, cl, coma, fechaL, nomEvento, plural, corto, rangoDe, tuSu } from './perfiles_util.jsx';
import { quieto } from '../../anima.js';

const DIAS_N = ['domingos', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábados'];
const MES_L = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
// el día de la semana y la hora en hora del este (las horas de la Liga son las del este)
const PARTES = typeof Intl !== 'undefined' ? new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', hour12: false, month: 'numeric' }) : null;
const DOW = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
const enET = (t) => {
  const ps = PARTES ? PARTES.formatToParts(new Date(t)) : [];
  const v = (x) => (ps.find((y) => y.type === x) || {}).value;
  const h = Number(v('hour')) % 24;
  const dw = DOW[v('weekday')];
  return [dw == null ? new Date(t).getDay() : dw, isNaN(h) ? 0 : h, Number(v('month')) || new Date(t).getMonth() + 1];
};
const sin = (s) => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function useAncho(q) {
  const [si, setSi] = useState(() => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(q).matches);
  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const m = window.matchMedia(q);
    const f = () => setSi(m.matches);
    f();
    if (m.addEventListener) m.addEventListener('change', f); else m.addListener(f);
    return () => { if (m.removeEventListener) m.removeEventListener('change', f); else m.removeListener(f); };
  }, [q]);
  return si;
}

/* ───────── sus ligas y su gente ───────── */
// (de perfil_v10.jsx, `useSusLigas`) las ligas de los servidores donde está, la de la Liga y su ascenso
function useSusLigas(liga, k, p) {
  const [det, setDet] = useState(null);
  const sello = liga.d && liga.d.sello;
  useEffect(() => { let vivo = true; pedirLigas(sello).then((x) => { if (vivo) setDet(x); }); return () => { vivo = false; }; }, [sello]);
  const C = useCompetencias();
  return useMemo(() => {
    const xs = [];
    for (const L of ((liga.d.ligas || {}).ligas) || []) {
      const i = (L.tabla || []).findIndex(([raw]) => ((L.ks || {})[raw] || (liga.quien(raw) || {}).k) === k);
      if (i < 0) continue;
      const [, pj, pg, pts] = L.tabla[i];
      const fl = det && det.ligas && det.ligas[L.id] && det.ligas[L.id].flyer;
      xs.push({ id: L.id, n: L.n, sv: L.sv, pos: i + 1, tot: L.tabla.length, pj, pg, pts, flyer: (fl && fl.u) || '' });
    }
    let lc = null;
    for (const g of (C && C.ligas && C.ligas.g) || []) {
      const i = (g.t || []).findIndex((r) => r[0] === k);
      if (i >= 0) lc = { g: g.id, nv: g.nv || '', pos: i + 1, tot: g.t.length, pj: g.t[i][1], pg: g.t[i][2], pts: g.t[i][3] };
    }
    return { xs, lc, asc: (p && p.asc) || null };
  }, [liga, k, p, det, C]);
}

// «Con Oasis, que manda, y yinn»; con más gente, los dos primeros y cuántos más
function conQuien(liga, cv, k) {
  const g = (cv.c.gente || []).filter((x) => x[0] !== k), jefe = g.find((x) => x[1] === 'lider');
  const L = (jefe ? [jefe] : []).concat(g.filter((x) => x !== jefe)), mas = L.length - 2;
  if (!L.length) return 'Por ahora, sin nadie más';
  const n = (x) => limpio(liga.nombreDe(x[0]));
  if (L.length === 1) return 'Con ' + n(L[0]) + (jefe ? ', que manda' : '');
  return 'Con ' + n(L[0]) + (jefe ? ', que manda' : '') + (mas > 0 ? ', ' : jefe ? ', y ' : ' y ') + n(L[1]) + (mas > 0 ? ' y ' + mas + ' más' : '');
}

function Ligas({ liga, k, f, p, D, esYo, ir }) {
  const { xs, lc, asc } = useSusLigas(liga, k, p);
  useCrews();
  const cv = crewDe(k);
  const rk = (p && p.rk) || {};
  const sv = {};
  D.enT.forEach((x) => { if (x.sv) sv[x.sv] = (sv[x.sv] || 0) + 1; });
  const svs = Object.entries(sv).sort((a, b) => b[1] - a[1]);
  const plz = (p && Array.isArray(p.plz) && p.plz) || [];
  if (!xs.length && !lc && !asc && !cv && !svs.length && !plz.length) return null;
  const color = (s) => (liga.svs[s] || {}).color || '#0b0b0d';
  // el escenario de cada servidor; si no tiene, su color
  const fondoSv = (s) => { const t = TEMAS[s], r2 = liga.d && liga.d.r2; return { background: color(s) + (t && r2 ? ' url("' + r2 + '/web/' + t[2] + '.webp") center/cover' : '') }; };
  return (
    <>
      <div className="pf-zcb pf-zlh"><h2>{tuSu(esYo, 'Tus ligas y tu gente', 'Sus ligas y su gente')}</h2>
        <button type="button" className="pf-lk" onClick={() => ir('ligas')}>Ver las ligas</button></div>
      <div className="pf-zlg">
        {lc ? (
          <button type="button" onClick={() => ir('competencias')}>
            <span className="pf-zl0" style={{ background: '#0b0b0d' }}><b className="pf-gr pf-zl1">{lc.pos}.º</b></span>
            <b>Liga {lc.nv ? lc.nv.charAt(0).toUpperCase() + lc.nv.slice(1) : ''}, grupo {String(lc.g).split('-').pop()}</b>
            {lc.pos === 1 ? 'Primero' : lc.pos + '.º'} de {lc.tot}: {lc.pg} ganados de {lc.pj}, {plural(lc.pts, 'punto', 'puntos')}
          </button>
        ) : null}
        {xs.map((l) => (
          <button key={l.id} type="button" onClick={() => ir('ligas/' + encodeURIComponent(l.id))}>
            <span className="pf-zl0" style={fondoSv(l.sv)}>
              {l.flyer ? <img className="pf-zl2" alt="" src={l.flyer} loading="lazy" /> : null}
              <img className="pf-zl3 pf-zlo9" alt="" src={liga.logo(l.sv)} loading="lazy" /><b className="pf-gr pf-zl4">{l.pos}.º</b>
            </span>
            <b>{limpio(l.n)}</b>{l.pos}.º de {l.tot}: {l.pg} de {l.pj} {l.pj === 1 ? 'ganada' : 'ganadas'}, {plural(l.pts, 'punto', 'puntos')}
          </button>
        ))}
        {asc ? (
          <button type="button" onClick={() => ir('ligas/' + encodeURIComponent(asc[5] || ''))}>
            <span className="pf-zl0" style={fondoSv(asc[0])}>
              <img className="pf-zl3 pf-zlo9" alt="" src={liga.logo(asc[0])} loading="lazy" /><b className="pf-gr pf-zl4">{asc[2]}.º</b>
            </span>
            <b>Ascenso a la {limpio(asc[1])}</b>Con {num(asc[3])} puntos{asc[6] ? ', hoy sube' : asc[4] ? ', a ' + num(asc[4]) + ' de subir' : ''}
          </button>
        ) : null}
        {cv ? (
          <button type="button" onClick={() => ir('crew/' + encodeURIComponent(cv.c.id))}>
            <span className="pf-zl0" style={{ background: '#17313a' }}>
              {cv.c.logo || (liga.crewDe(f) || {}).logo ? <EscudoCrew logo={cv.c.logo || (liga.crewDe(f) || {}).logo} nombre={cv.c.nombre} sigla={cv.c.sigla} className="pf-zcwi pf-zl3" />
                : <b className="pf-gr pf-zl1">{cv.c.sigla || limpio(cv.c.nombre).charAt(0)}</b>}
              {rk.cr && rk.cr[1] > 0 ? <b className="pf-gr pf-zl4">{rk.cr[1] + '.º'}</b> : null}
            </span>
            <b>{limpio(cv.c.nombre)}</b>{conQuien(liga, cv, k)}
          </button>
        ) : null}
        {svs.length ? (
          <div>
            <span className="pf-zl0 pf-zl5">
              {svs.slice(0, 8).map(([s]) => (
                <button key={s} type="button" onClick={() => ir('sv/' + siglaDe(s))} aria-label={limpio((liga.svs[s] || {}).nombre || siglaDe(s))}>
                  <img className="pf-zlo9" alt="" src={liga.logo(s)} loading="lazy" /></button>
              ))}
            </span>
            <b>{tuSu(esYo, 'Donde rapeas', 'Donde rapea')}</b>{svs[0][1]} de {D.enT.length} veces, en {limpio((liga.svs[svs[0][0]] || {}).nombre || siglaDe(svs[0][0]))}
          </div>
        ) : null}
      </div>
      {plz.length ? (
        <div className="pf-zpz"><p><b>De plazas y otras ligas.</b> Ganó en {plz.map((x) => limpio(x[0]) + (x[1] ? ' (' + limpio(x[1]) + ')' : '')).join(', ')}.</p>
          <button type="button" className="pf-lk" onClick={() => ir('plazas')}>Ver las plazas</button></div>
      ) : (
        <div className="pf-zpz"><p><b>De plazas y otras ligas.</b> {esYo ? 'Todavía no hay ninguna tuya. ¿Rapeaste en una plaza o en otra liga?' : limpio(f.n) + ' todavía no ha sumado ninguna batalla de afuera.'}</p>
          {esYo ? <button type="button" className="pf-lk" onClick={() => ir('ajustes/videos')}>Sumar una batalla</button> : null}</div>
      )}
    </>
  );
}

/* ───────── publicaciones: lo que la Liga publicó de él ───────── */
// (de perfil_v10.jsx, `pubsDe`) sin anuncios, y sin el mismo rango dos veces seguidas
function pubsDe(p) {
  const mu = ((p && p.mu) || []).filter((it) => it.tipo !== 'anuncio');
  const fuera = new Set();
  let previo = null;
  [...mu].reverse().forEach((m) => { if (m.tipo !== 'rango') return; if (previo === m.rg) fuera.add(m.id); previo = m.rg; });
  return mu.filter((m) => !fuera.has(m.id));
}
const capital = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : '');
/** Lo que publicó, en primera persona, y la línea de abajo: `['Cacé a Inku y cobré 5.250', 'Desgracias en Tokyo 36']` */
export function dicho(liga, it, v) {
  // «Gané (Sin Titulo)» no dice nada: sin nombre, es un evento de su servidor
  const ev = !it.ev ? '' : SIN_NOMBRE.test(limpio(it.ev)) ? 'un evento' + (it.sv ? ' de ' + limpio(((liga.svs || {})[it.sv] || {}).nombre || it.sv) : '') : corto(limpio(it.ev)), sv = limpio(((liga.svs || {})[it.sv] || {}).nombre || '');
  const con = (it.quien || []).slice(1).map(sinB), y = con.length === 1 ? ' con ' + con[0] : con.length === 2 ? ' con ' + con.join(' y ') : con.length ? ' con ' + con[0] + ' y ' + (con.length - 1) + ' más' : '';
  if (it.tipo === 'racha' && it.racha) return ['Llevo ' + (['', '', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez'][it.racha] || it.racha) + ' eventos seguidos', ''];
  if (it.tipo === 'caza' && it.a) return ['Cacé a ' + limpio(liga.aka ? liga.aka(it.a) : it.a) + y + (y ? ' y cobramos ' : ' y cobré ') + num(it.pts), [it.cat ? 'Era ' + limpio(it.cat) + '.' : '', ev ? 'En ' + ev : ''].filter(Boolean).join(' ')];
  if (it.tipo === 'campeon' && ev) return ['Gané ' + ev + y, [it.part ? it.part + ' raperos' : '', sv].filter(Boolean).join(', ')];
  if (it.tipo === 'subio' && it.de > it.a) return ['Subí ' + (it.de - it.a) + ' puestos en la semana', ''];
  if (it.tipo === 'podio' && ev) return ['Hice mi primer podio en ' + ev, sv];
  if (it.tipo === 'top10' && it.pos) return ['Entré al top 10 del Ranking ' + (it.rk === 'competitivo' ? 'Competitivo' : 'de Temporada'), 'En el puesto ' + it.pos];
  if (it.tipo === 'crewunion' && it.nombre) return ['Me uní a ' + limpio(it.nombre), ''];
  if (it.tipo === 'rango' && it.rg) return ['Pasé a rango ' + it.rg, ''];
  if (it.tipo === 'pase' && it.nivel) return ['Llegué al nivel ' + it.nivel + ' del Pase', ''];
  return [aTarjeta(v[1]), ''];
}
const TIPOS = [['campeon', 'Campeón'], ['caza', 'Se busca'], ['rango', 'Rango'], ['pase', 'Pase'], ['tarjeta', 'Tarjetas']];
const sinD = (t) => aTarjeta(String(t || '').replace(/ (con|de) Discord/g, ''));

// el pie de una publicación: felicitar, reaccionar y comentar, con lo mismo de hoy (`felicitar()` de la cañería,
// `comentar()` de comentarios.jsx). En lo tuyo, sólo cuántos te felicitaron. Lo que se abre, se abre y se cierra ahí mismo
function Pie({ liga, it, A, P, dc, destino }) {
  const [modo, setModo] = useState('');
  const [tx, setTx] = useState('');
  const [msg, setMsg] = useState('');
  const [va, setVa] = useState(false);
  const id = it.id;
  if (!id) return null;
  const n = Number(A.cu[id] || 0);
  const mio = !!A.mios[id];
  const mia = miReaccion(A, id);
  const propio = !!(liga.yo && ksDe(it).includes(liga.yo.k));
  const hilo = delHilo(it, Date.now());
  const mias = (P && Array.isArray(P.reacciones) && P.reacciones.length > 1) ? P.reacciones : [];
  const err = A.err[id] && window.errorAplauso ? sinD(window.errorAplauso(A.err[id])) : '';
  const llave = destino ? <button type="button" className="pf-zlx" onClick={destino}>La llave</button> : null;
  const mandar = (e) => {
    e.preventDefault();
    if (va) return;
    if (!tx.trim()) { const c = e.currentTarget.querySelector('input'); if (c) c.focus(); return; }
    if (!dc) { accion.entrar(); return; }
    setVa(true);
    comentar(it, tx.trim()).then((r) => { setVa(false); if (r && r.ok) { setTx(''); setMsg(''); setModo(''); } else setMsg(sinD((r && r.msg) || 'No se pudo: prueba de nuevo.')); });
  };
  const comentarios = hilo.length ? hilo.slice(-2).map((c) => <p key={c.id} className="pf-zco0"><b>{autorDe(liga, c)}</b> {c.tx}</p>) : null;
  if (propio) {
    return (
      <>
        {comentarios}
        {n || llave ? <div className="pf-zpi0">{n ? <span>{n === 1 ? 'Una persona te felicitó' : n + ' te felicitaron'}</span> : null}{llave}</div> : null}
      </>
    );
  }
  return (
    <>
      {comentarios}
      {modo === 'r' ? (
        <div className="pf-zpi0" role="group" aria-label="Reacciona">
          {mias.map((x) => <button key={x} type="button" className="pf-zre9" aria-label={'Reaccionar con ' + x} onClick={() => { if (window.felicitar) window.felicitar(id, x); setModo(''); }}>{x}</button>)}
          <button type="button" className="pf-zlx" onClick={() => setModo('')}>Volver</button>
        </div>
      ) : modo === 'c' ? (
        <form className="pf-zpi0" onSubmit={mandar}>
          <label className="pf-ocu" htmlFor={'pf-zk' + id}>Tu comentario</label>
          <input id={'pf-zk' + id} maxLength={140} placeholder="Escribe algo" autoComplete="off" value={tx} onChange={(e) => setTx(e.target.value)} />
          <button type="submit" className="pf-env2" disabled={va}>Enviar</button>
          <button type="button" className="pf-zlx" onClick={() => { setModo(''); setMsg(''); }}>Volver</button>
        </form>
      ) : (
        <div className="pf-zpi0">
          <button type="button" className="pf-zfe" aria-pressed={mio} disabled={mio || !!A.va[id]} onClick={() => { if (!dc) accion.entrar(); else if (window.felicitar) window.felicitar(id); }}>
            {mio ? 'Lo felicitaste' : 'Felicitar'}{n ? <b>{n}</b> : null}</button>
          {mias.length && !mio ? <button type="button" className="pf-zlx" onClick={() => setModo('r')}>Reaccionar</button> : mia && mia !== '👏' ? <span aria-label="Tu reacción">{mia}</span> : null}
          <button type="button" className="pf-zlx" onClick={() => (dc ? setModo('c') : accion.entrar())}>{hilo.length ? plural(hilo.length, 'comentario', 'comentarios') : 'Comentar'}</button>
          {llave}
        </div>
      )}
      {err || msg ? <p className="pf-zer9" role="status">{msg || err}</p> : null}
    </>
  );
}

// En «Tu perfil» (la maqueta de la cuenta): una sola tanda en dos columnas, de la más nueva a la más vieja; las primeras
// cinco que tienen con qué (un título, una caza, un rango) llevan su cartel, y las demás van en texto
const CON_ARTE = 5;
function Publicaciones({ liga, k, pubs, dc, ir, mio }) {
  const movil = useAncho('(max-width:900px)');   // el corte de la maqueta
  const [fil, setFil] = useState('');
  const [pag, setPag] = useState(0);
  const A = useAplausos();
  useComentarios();
  const P = usePase(!!dc);
  const PQ = mio ? (movil ? 5 : 10) : movil ? (fil ? 3 : 4) : 6;
  // lo que sale con un filtro: los carteles fijos (G) y las demás (L), en hojas de PQ
  const parte = (f) => {
    const L0 = pubs.filter((x) => !f || x.it.tipo === f);
  // en el perfil de otro, los carteles van fijos a la izquierda: sus títulos y sus cazas más nuevos
    const G0 = mio ? [] : L0.filter((x) => (x.it.tipo === 'campeon' || x.it.tipo === 'caza')).slice(0, movil ? 2 : 4);
    return [G0, L0.filter((x) => !G0.includes(x))];
  };
  const [G, L] = parte(fil);
  const n = Math.max(1, Math.ceil(L.length / PQ));
  const pg = Math.min(pag, n - 1);
  const hay = TIPOS.filter(([t]) => pubs.some((x) => x.it.tipo === t));
  const va = (v) => { const d = v[4]; return d && d.llave ? () => ir('llave/' + encodeURIComponent(d.llave)) : null; };
  const carteles = (g) => new Set(!mio ? g.map((x) => x.it) : pubs.filter((x) => ['campeon', 'caza', 'rango'].indexOf(x.it.tipo) >= 0).slice(0, CON_ARTE).map((x) => x.it));
  const arte = (it) => {
    if (it.tipo === 'rango') return <b className="pf-gr pf-zrs">{it.rg}</b>;
    const es = escenaCel(liga.svDe(it) || '');
    const fondo = es ? <img className="pf-zpf" alt="" src={es} loading="lazy" /> : null;
    if (it.tipo === 'caza') {
      const q = it.a ? liga.quien(it.a) : null;
      if (q) return <>{fondo}<CaraN liga={liga} k={q.k} n={q.n} className="pf-zpa0" /></>;
      return <b className="pf-gr pf-zwa">{sinB(liga.aka(it.a || '?')).charAt(0).toUpperCase()}<small>Se busca</small></b>;
    }
    return <>{fondo}<Tj liga={liga} k={k} carta="temporada" /></>;
  };
  // `hueco`: la misma, sin las fotos (la caja del cartel mide igual); van escondidas para guardar el alto de la hoja más larga
  const una = (conArte, hueco) => ({ it, v }) => {
          const d = va(v);
          const cab = <small>{(TIPOS.find(([t]) => t === it.tipo) || [0, { racha: 'Racha', crewunion: 'Crew' }[it.tipo] || capital(aTarjeta(v[0]))])[1].replace('Tarjetas', 'Tarjeta')}{v[3] ? ', ' + String(v[3]).replace(/^el /, '') : ''}</small>, [tit, sub] = dicho(liga, it, v);
          if (!conArte.has(it)) {
            return <article key={it.id || v[1]} className="pf-zpr1">{cab}<h3>{tit}</h3>{sub ? <p>{sub}</p> : null}<Pie liga={liga} it={it} A={A} P={P} dc={dc} destino={d} /></article>;
          }
          return (
            <article key={it.id || v[1]} className="pf-zg">
              {d ? <button type="button" className="pf-zga" onClick={d}>{hueco ? null : arte(it)}<u>Ver la llave</u></button> : <div className="pf-zga">{hueco && it.tipo !== 'rango' ? null : arte(it)}</div>}
              <div className="pf-zgt">{cab}<h3 className="pf-gr">{tit}</h3>{sub ? <p>{sub}</p> : null}<Pie liga={liga} it={it} A={A} P={P} dc={dc} /></div>
            </article>
          );
  };
  const pie = (h, de) => (de > 1 ? (
          <div className="pf-zpg"><button type="button" disabled={!h} onClick={() => setPag(h - 1)}>Más nuevas</button>
            <span role="status">{h + 1} de {de}</span><button type="button" disabled={h >= de - 1} onClick={() => setPag(h + 1)}>Más viejas</button></div>
        ) : null);
  const hoja = ([g, l], h, hueco) => {
    const u = una(carteles(g), hueco), de = Math.max(1, Math.ceil(l.length / PQ)), S = l.slice(h * PQ, h * PQ + PQ);
    if (mio) return { cls: 'pf-zpb', con: <>{S.map(u)}{pie(h, de)}</> };
    return { cls: cl('pf-zpb', (!l.length || !g.length) && 'pf-zpb1'), con: <>{g.length ? <div>{g.map(u)}</div> : null}{l.length ? <div className="pf-zpr0">{S.map(u)}{pie(h, de)}</div> : null}</> };
  };
  // las hojas que se comparan son las del dibujo: las primeras de «Todo», y la primera de sus títulos y de sus cazas
  const todo = parte('');
  const hojas = [0, 1, 2, 3].slice(0, mio ? (movil ? 3 : 2) : movil ? 2 : 4).filter((h) => h * PQ < todo[1].length).map((h) => [todo, h])
    .concat(['campeon', 'caza'].filter((t) => hay.some((x) => x[0] === t)).map((t) => [parte(t), 0]));
  const esta = hoja([G, L], pg);
  return (
    <div className="pf-zpn2 pf-p-pub" role="tabpanel" aria-label="Publicaciones">
      {hay.length > 1 ? (
        <div className="pf-zfl pf-zfp" role="group" aria-label="Filtrar publicaciones">
          <button type="button" aria-pressed={!fil} onClick={() => { setFil(''); setPag(0); }}>Todo {pubs.length}</button>
          {hay.map(([t, n2]) => <button key={t} type="button" aria-pressed={fil === t} onClick={() => { setFil(t); setPag(0); }}>{n2} {pubs.filter((x) => x.it.tipo === t).length}</button>)}
        </div>
      ) : null}
      <AltoFijo justo className={esta.cls} otras={hojas.length > 1 ? hojas.map(([p, h]) => hoja(p, h, true)) : []}>{esta.con}</AltoFijo>
    </div>
  );
}

/* ───────── eventos: la temporada semana por semana, la lista y el camino ───────── */
const PP = 6;
const FI = [['', 'Todos'], ['g', 'Ganados'], ['p', 'Podios']];
const lunesDe = (t) => { const d = new Date(t); const dw = (d.getUTCDay() + 6) % 7; return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - dw); };

export function Camino({ liga, e, x, esYo, ir }) {
  const pasos = (x ? x.gano.map((n) => [n, 1]) : []).concat(x && x.cayo ? [[x.cayo, 0]] : []);
  return (
    <>
      <div className="pf-zc0"><h3>{nomEvento(liga, e)}</h3>
        <p>{[fechaL(e.t), e.gente ? e.gente + ' raperos' : '', limpio((liga.svs[e.sv] || {}).nombre || siglaDe(e.sv) || '')].filter(Boolean).join(', ')}</p></div>
      {pasos.length ? (
        <ol>{pasos.map(([n, w], i) => (
          <li key={i} className={w ? 'pf-zsi9' : 'pf-zno9'}><b>Cruce {i + 1}</b><span>contra <strong>{sinB(n)}</strong></span><i>{w ? tuSu(esYo, 'Ganaste', 'Ganó') : tuSu(esYo, 'Perdiste', 'Perdió')}</i></li>
        ))}</ol>
      ) : <ol><li><span>{e.pu}{e.pts ? ', +' + num(e.pts) + ' puntos' : ''}</span></li></ol>}
      <div className="pf-zc9"><button type="button" className="pf-lk" onClick={() => ir('llave/' + e.n)}>Toda la llave</button></div>
    </>
  );
}

function Eventos({ liga, k, D, esYo, ir }) {
  const movil = useAncho('(max-width:900px)');
  const evs = useMemo(() => D.evs.slice().sort((a, b) => (b.t || 0) - (a.t || 0)), [D]);
  const [fil, setFil] = useState('');
  const [bus, setBus] = useState('');
  const [pag, setPag] = useState(0);
  const [sel, setSel] = useState(evs[0] ? evs[0].n : null);
  const [hoja, setHoja] = useState(null);
  // la temporada por semanas: las últimas 14 que tienen algo que contar
  const sems = useMemo(() => {
    const m = new Map();
    D.enT.forEach((e) => { const l = lunesDe(e.t); const s = m.get(l) || { l, p: 0, L: [] }; s.p += e.pts || 0; s.L.push(e); m.set(l, s); });
    if (!m.size) return [];
    const ls = [...m.keys()].sort((a, b) => a - b);
    const out = [];
    for (let l = ls[0]; l <= ls[ls.length - 1]; l += 7 * 864e5) out.push(m.get(l) || { l, p: 0, L: [] });
    return out.slice(-14);
  }, [D]);
  const mx = Math.max(1, ...sems.map((s) => s.p));
  const [sem, setSem] = useState(-1);
  const si = sem < 0 || sem >= sems.length ? sems.findIndex((s) => s.p === mx) : sem;
  const S = sems[si];
  const texto = (e) => e._t || (e._t = sin([e.nom, e.sv, siglaDe(e.sv), (liga.svs[e.sv] || {}).nombre, e.t ? fechaL(e.t) : '', e.pu,
    ...((D.porEv[e.n] || { gano: [] }).gano), (D.porEv[e.n] || {}).cayo].join(' ')));
  const pasa = (e) => (!fil || (fil === 'g' && e.pu === 'Campeón') || (fil === 'p' && /Camp|Subc|Terc/.test(e.pu)))
    && sin(bus).split(' ').every((w) => texto(e).includes(w));
  const L = evs.filter(pasa);
  // cada renglón mide lo que el más largo, y la lista guarda el lugar de los seis: pasar de hoja o filtrar no mueve los botones
  const lista = useRef(null);
  const renglon = (e) => <span><strong>{nomEvento(liga, e)}</strong><small>{e.t ? fechaL(e.t) : 'Sin fecha'}<s className="pf-zlsv">, {siglaDe(e.sv)}</s>{e.gente ? ', ' + e.gente + ' raperos' : ''}</small></span>;
  const largos = useMemo(() => evs.slice().sort((a, b) => nomEvento(liga, b).length - nomEvento(liga, a).length).slice(0, 5), [evs, liga]);
  // lo que se lee de una semana
  const leer = (s) => { const m = s.L.slice().sort((a, b) => b.pts - a.pts)[0]; return (<><b>Semana del {fechaL(s.l + 43200e3)}: {s.p ? num(s.p) + ' puntos' : 'sin puntos'}</b>
              {s.p === mx && s.p ? 'La mejor de todas. ' : ''}
              {m ? (s.L.length === 1 ? 'Un evento: ' : s.L.length + ' eventos. El que más dio: ') + nomEvento(liga, m) + ', ' + String(m.pu).toLowerCase() + '.' : tuSu(esYo, 'No competiste.', 'No compitió.')}</>); };
  const n = Math.max(1, Math.ceil(L.length / PP));
  const pg = Math.min(pag, n - 1);
  const elegido = L.find((e) => e.n === sel) || L[0] || null;
  // los atajos: sus servidores y sus meses
  const cu = (fn) => evs.reduce((o, e) => { const v = fn(e); if (v) o[v] = (o[v] || 0) + 1; return o; }, {});
  const porSv = Object.entries(cu((e) => e.sv)).sort((a, b) => b[1] - a[1]);
  const porMes = Object.entries(cu((e) => (e.t ? enET(e.t)[2] : 0))).sort((a, b) => b[0] - a[0]);
  const atajo = (t) => { setBus(sin(bus) === sin(t) ? '' : t); setPag(0); };
  return (
    <div className="pf-zpn2 pf-p-eve" role="tabpanel" aria-label="Eventos">
      {sems.length > 1 ? (
        <div className="pf-zte">
          <div className="pf-zgr pf-rep pf-ya" role="group" aria-label="Puntos por semana" style={{ gridTemplateColumns: 'repeat(' + sems.length + ',minmax(0,1fr))' }}>
            {sems.map((s, i) => (
              <button key={s.l} type="button" aria-pressed={i === si} className={s.p === mx ? 'pf-mx' : undefined}
                aria-label={'Semana del ' + fechaL(s.l + 43200e3) + ': ' + num(s.p) + ' puntos'} onClick={() => setSem(i)}>
                <i style={{ '--h': ((100 * s.p) / mx).toFixed(1) + '%' }} /><small>{i % 2 ? '' : new Date(s.l).getUTCDate() + '/' + (new Date(s.l).getUTCMonth() + 1)}</small></button>
            ))}
          </div>
          <div className="pf-zpg pf-zsm"><button type="button" disabled={!si} onClick={() => setSem(si - 1)}>Semana anterior</button>
            <button type="button" disabled={si >= sems.length - 1} onClick={() => setSem(si + 1)}>Siguiente</button></div>
          {S ? (
            <AltoFijo justo como="p" className="pf-zle" aria-live="polite" otras={sems.map(leer)}>{leer(S)}</AltoFijo>
          ) : null}
        </div>
      ) : null}
      {evs.length > PP ? (
        <>
          <form className="pf-zbe" role="search" onSubmit={(e) => e.preventDefault()}>
            <label className="pf-ocu" htmlFor="pf-zbi">Buscar un evento</label>
            <input id="pf-zbi" className="pf-zbi" type="text" inputMode="search" placeholder="Busca un evento, un rival o un mes" autoComplete="off" value={bus} onChange={(e) => { setBus(e.target.value); setPag(0); }} />
          </form>
          <div className="pf-zfl" role="group" aria-label="Filtrar eventos">
            {FI.map(([v, t]) => <button key={v} type="button" aria-pressed={fil === v} onClick={() => { setFil(v); setPag(0); }}>{t}</button>)}
          </div>
          <div className="pf-zfl pf-zfs" role="group" aria-label="Por servidor y por mes">
            {porSv.map(([s, c]) => { const t = siglaDe(s); return <button key={s} type="button" aria-pressed={sin(bus) === sin(t)} onClick={() => atajo(t)}><img className="pf-zlo9" alt="" src={liga.logo(s)} />{t} {c}</button>; })}
            {porMes.map(([m, c]) => { const t = MES_L[m - 1]; return <button key={m} type="button" aria-pressed={sin(bus) === sin(t)} onClick={() => atajo(t)}>{t.charAt(0).toUpperCase() + t.slice(1)} {c}</button>; })}
          </div>
        </>
      ) : null}
      <div className="pf-zhi2">
        <div>
          <ul className="pf-zli" ref={lista} style={evs.length > PP ? { minHeight: 'calc(var(--li,86px)*' + PP + ')' } : undefined}>
            {L.slice(pg * PP, pg * PP + PP).map((e) => {
              const es = escenaCel(e.sv);
              return (
                <li key={e.n}>
                  <button type="button" aria-pressed={!movil && elegido && elegido.n === e.n} className={e.pu === 'Campeón' ? 'pf-or' : /Subc|Terc/.test(e.pu) ? 'pf-pl' : undefined}
                    onClick={() => (movil ? setHoja(e) : setSel(e.n))}>
                    <b className="pf-gr">{e.pu}</b>
                    <u className="pf-zth">{es ? <img alt="" src={es} loading="lazy" /> : <i />}
                      {e.pu === 'Campeón' && liga.cartaUrl(k, 'temporada') ? <Tj liga={liga} k={k} carta="temporada" /> : <img className="pf-zts0 pf-zlo9" alt="" src={liga.logo(e.sv)} loading="lazy" />}</u>
                    {renglon(e)}
                    <i>{e.pts ? '+' + num(e.pts) : e.no ? 'No suma' : ''}</i>
                  </button>
                </li>
              );
            })}
            {evs.length > 1 ? <Medida al={(h) => { if (lista.current) lista.current.style.setProperty('--li', h + 'px'); }} style={{ '--li': '86px' }} otras={largos.map((e) => (
              <li key={e.n}><button type="button"><b className="pf-gr">{e.pu}</b><u className="pf-zth"><i /></u>{renglon(e)}<i>{e.pts ? '+' + num(e.pts) : e.no ? 'No suma' : ''}</i></button></li>))} /> : null}
            {!L.length ? <li className="pf-zna"><b>No hay ninguno{bus ? ' con «' + bus.trim() + '»' : ''}.</b> Prueba con un rival, un servidor o un mes.</li> : null}
          </ul>
          <div className="pf-zpg"><button type="button" disabled={!pg} onClick={() => setPag(pg - 1)} aria-label="Los más nuevos">Más nuevos</button>
            <span role="status">{n > 1 ? pg + 1 + ' de ' + n : L.length + ' en total'}</span>
            <button type="button" disabled={pg >= n - 1} onClick={() => setPag(pg + 1)} aria-label="Los de antes">Más viejos</button></div>
        </div>
        {!movil ? (
          <AltoFijo como="aside" className={'pf-zcm' + (evs.length > PP ? '' : ' pf-zcmp')} aria-live="polite" aria-label="El camino en la llave"
            otras={evs.length > PP ? [] : evs.map((e) => <Camino key={e.n} liga={liga} e={e} x={D.porEv[e.n]} esYo={esYo} ir={ir} />)}>
            {elegido ? <Camino liga={liga} e={elegido} x={D.porEv[elegido.n]} esYo={esYo} ir={ir} />
              : <div className="pf-zc0"><h3>Aquí sale el camino en la llave</h3><p>En cuanto elijas un evento.</p></div>}
          </AltoFijo>
        ) : null}
      </div>
      <Hoja lado="abajo" abierta={!!hoja} alCerrar={() => setHoja(null)} etiqueta="El camino en la llave">
        {hoja ? <Camino liga={liga} e={hoja} x={D.porEv[hoja.n]} esYo={esYo} ir={ir} /> : null}
      </Hoja>
    </div>
  );
}

/* ───────── videos e insignias ───────── */
// `propios`: los que sumó él o la gente (de plazas y otras ligas), los únicos que se pueden reportar (`videos_propios.py`)
function Videos({ vs, propios, k, esYo }) {
  const [rep, setRep] = useState(null);
  return (
    <div className="pf-zpn2 pf-p-vid" role="tabpanel" aria-label="Videos">
      <div className="pf-zvg">
        {vs.map(([v, t, d], i) => (
          <div key={v} className={'pf-vc pf-v' + i}><a href={'https://www.youtube.com/watch?v=' + encodeURIComponent(v)} target="_blank" rel="noopener noreferrer">
            <span><img alt="" src={'https://i.ytimg.com/vi/' + encodeURIComponent(v) + '/' + (i ? 'mqdefault' : 'hqdefault') + '.jpg'} loading={i ? 'lazy' : undefined} /></span>
            <b>{limpio(t || 'Batalla')}</b>{d ? <small>{limpio(d)}</small> : null}
          </a>
            {!esYo && propios.has(v) ? <button type="button" className="pf-lk pf-nos" onClick={() => setRep({ k, vid: v, nombre: t || 'Batalla', sub: limpio(d || ''), cara: <img alt="" src={'https://i.ytimg.com/vi/' + encodeURIComponent(v) + '/mqdefault.jpg'} /> })}>Esto no es suyo</button> : null}</div>
        ))}
      </div>
      <VentanaReporte tipo="video" abierta={!!rep} alCerrar={() => setRep(null)} de={rep} />
    </div>
  );
}
function Insignias({ ins }) {
  const [i, setI] = useState(0);
  const x = ins[Math.min(i, ins.length - 1)];
  const dice = (y) => <><i aria-hidden="true">{y[1]}</i><p><b>{y[2]}{y[4] ? ', ' + fechaL(y[4]) : ''}</b> {aTarjeta(y[3])}</p></>;
  return (
    <div className="pf-zpn2 pf-p-ins" role="tabpanel" aria-label="Insignias">
      <AltoFijo justo className="pf-zdi" aria-live="polite" otras={ins.length > 1 ? ins.map(dice) : []}>{dice(x)}</AltoFijo>
      <div className="pf-zpi">
        {ins.map((y, j) => <button key={y[0]} type="button" aria-pressed={j === i} onClick={() => setI(j)} style={{ '--g': ((j % 5) - 2) * 0.7 + 'deg' }}><i aria-hidden="true">{y[1]}</i><b className="pf-gr">{y[2]}</b></button>)}
      </div>
    </div>
  );
}

/* ───────── al costado: sobre él ───────── */
function usePrecios() {
  const [, setV] = useState(0);
  useEffect(() => {
    const f = () => setV((x) => x + 1);
    window.addEventListener('lg:precios', f);
    return () => window.removeEventListener('lg:precios', f);
  }, []);
}
const sinEtiquetas = (h) => String(h || '').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');

// (de perfil.jsx, `Precio`) el precio por su cabeza: el valor, y ponerle más con tu cuenta. Se confirma en un segundo toque
function Recompensa({ liga, f, dc, esYo }) {
  usePrecios();
  const [m, setM] = useState(0);
  const T = liga.d.tienda;
  if (!T || f.fc || !f.pos || typeof window.ponerPrecio !== 'function') return null;
  const v = (typeof window.valorCabezas === 'function' ? window.valorCabezas() : {})[f.n] || 0;
  const r = rachaDe(liga, f.n);
  const est = (window.PR_EST || {})[f.n] || {};
  const saldo = window.BILL && window.BILL.ok ? window.BILL.saldo : null;
  const queda = T.tope - v;
  const vale = v + (r ? r.monto : 0);
  const msg = est.va ? 'Poniendo ' + num(est.va) + '…'
    : est.ok ? 'Pusiste ' + num(est.ok) + '. Si nadie lo caza en la semana, vuelven a ti.'
      : est.error ? aTarjeta(sinEtiquetas(typeof window.errorPrecio === 'function' ? window.errorPrecio(est) : 'No pude ponerlo.')).replace(/con Discord/g, 'con tu cuenta')
        : m ? 'Serían ' + num(m) + ' de tus Puntos de Tienda.' : queda > 0 ? 'Hasta ' + num(T.tope) + ' en total.' : 'Ya vale lo máximo.';
  return (
    <section className="pf-zre0">
      <h3>{tuSu(esYo, 'Tu recompensa', 'Su recompensa')}</h3>
      <p>{vale ? <>Vale <b>{num(vale)}</b>. </> : tuSu(esYo, 'Nadie te ha puesto precio. ', 'Vale 0. ')}
        {tuSu(esYo, 'El primero que te gane en un evento se lo lleva.', 'Ponle precio: el primero que le gane en un evento se lo lleva, en Puntos de Tienda' + (liga.pre ? '.' : ' y en su Temporada.'))}</p>
      {esYo ? null : (
        <>
          <div className="pf-zmo" role="group" aria-label="Cuánto le pones">
            {[1, 2, 5, 10].map((x) => T.min * x).map((x) => (
              <button key={x} type="button" aria-pressed={m === x} disabled={x > queda || (saldo != null && x > saldo) || !!est.va} onClick={() => setM(m === x ? 0 : x)}>+{num(x)}</button>
            ))}
          </div>
          <p className="pf-zmx" role="status">{msg}</p>
          {m && !est.va ? (
            dc ? <Boton chico className="pf-bt pf-n" onClick={() => { window.ponerPrecio(f.n, m); setM(0); }}>Ponerle {num(m)}</Boton>
              : <Boton chico className="pf-bt pf-n" onClick={accion.entrar}>Entrar para ponerlo</Boton>
          ) : null}
        </>
      )}
    </section>
  );
}

function Sobre({ liga, k, f, p, D, dc, esYo, ver, pubs }) {
  const ev = D.enT;
  const C = useCompetencias(), ju = C && C.jur && C.jur[k];
  const c = [0, 0, 0, 0, 0, 0, 0];
  ev.forEach((x) => { c[enET(x.t)[0]] += 1; });
  const mx = Math.max(1, ...c);
  const orden = [1, 2, 3, 4, 5, 6, 0];
  const filas = [];
  if (ev.length >= 3) {
    const dias = c.map((v, i) => [v, i]).filter(([v]) => v >= Math.max(2, mx * 0.8)).sort((a, b) => b[0] - a[0]).slice(0, 2);
    const fr = {};
    ev.forEach((x) => { const h = enET(x.t)[1]; const kk = h < 6 ? 'de madrugada' : h < 12 ? 'por la mañana' : h < 19 ? 'por la tarde' : 'por la noche'; fr[kk] = (fr[kk] || 0) + 1; });
    const [fra, nf] = Object.entries(fr).sort((a, b) => b[1] - a[1])[0];
    if (dias.length) filas.push(['Suele competir', 'Los ' + dias.map((d) => DIAS_N[d[1]]).join(' y los ') + (nf * 2 > ev.length ? ' ' + fra : '') + ', hora del este']);
  }
  if (ev[0]) filas.push([tuSu(esYo, 'Debutaste', 'Debutó'), fechaL(ev[0].t) + ', en ' + nomEvento(liga, ev[0])]);
  if (ev.length > 1) { const u = ev[ev.length - 1]; filas.push(['Último evento', fechaL(u.t) + ', ' + nomEvento(liga, u)]); }
  if (f.mis) filas.push(['Misiones', '+' + num(f.mis) + ' puntos']);
  // su rango: dónde está y qué pide el que sigue (los umbrales y los colores vienen en `rangos`)
  const rg = rangoDe(liga, f);
  const R = (liga.d.rangos || []);
  const ri = R.findIndex((x) => x.r === rg);
  const sig = ri > 0 ? R[ri - 1] : null;
  const act = ri >= 0 ? R[ri] : null;
  const sc = Number(f.sc) || 0;
  // su tarjeta de País, si todavía no la tiene: bandera, cruces contra su país y contra otros (`req.pais`)
  const rp = !(f.c || []).includes('pais') && p && p.req && Array.isArray(p.req.pais) && p.req.pais.length === 3 ? p.req.pais : null;
  const fl = rp ? [1, 2].map((i) => [(Number(rp[i][1]) || 0) - (Number(rp[i][0]) || 0), i - 1]).find((x) => x[0] > 0) : null;
  const faltaPa = fl && !(fl[1] === 0 && !f.cc) ? fl : null;
  // el rango más alto que tuvo, si era mejor que el de hoy (sale de sus publicaciones)
  const tuvo = (pubs || []).filter(({ it }) => it.tipo === 'rango' && ri >= 0 && R.findIndex((x) => x.r === it.rg) >= 0 && R.findIndex((x) => x.r === it.rg) < ri)
    .map(({ it }) => ({ r: it.rg, t: it.t, c: (R.find((x) => x.r === it.rg) || {}).color })).sort((a, b) => R.findIndex((x) => x.r === a.r) - R.findIndex((x) => x.r === b.r))[0] || null;
  const eq = p && p.eq;
  const hay = filas.length || ev.length >= 3 || act || rp || eq;
  const rec = <Recompensa liga={liga} f={f} dc={dc} esYo={esYo} />;
  if (!hay && !ju && !liga.d.tienda) return null;
  const nomJ = (n) => { const q = liga.quien(sinB(n)); return sinB((q && q.n) || n); };
  return (
    <aside className={cl('pf-zas', 'pf-p-sob', ver && 'pf-ver')} aria-label="Más de este rapero">
      {filas.length || ev.length >= 3 ? (
        <section>
          <h3>{tuSu(esYo, 'Sobre ti', 'Sobre él')}</h3>
          {ev.length >= 3 ? (
            <div className="pf-zdy" role="img" aria-label={'Eventos por día: ' + orden.map((i) => DIAS_N[i] + ' ' + c[i]).join(', ')}>
              {orden.map((i) => <span key={i} className={c[i] === mx ? 'pf-mx' : undefined}><i style={{ '--h': (100 * c[i]) / mx + '%' }} />{'DLMMJVS'[i]}</span>)}
            </div>
          ) : null}
          {filas.length ? <dl className="pf-zdl">{filas.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl> : null}
        </section>
      ) : null}
      {act ? (
        <section data-sb="rg">
          <h3>{tuSu(esYo, 'Tu rango', 'Su rango')}</h3>
          <ol className="pf-zrg">
            {tuvo ? <li style={{ background: tuvo.c, color: '#111' }}><b className="pf-gr">{tuvo.r}</b>{fechaL(tuvo.t)}</li> : null}
            <li style={{ background: act.color, color: '#111' }}><b className="pf-gr">{act.r}</b>Hoy, con {coma(sc)}</li>
            {sig ? <li className="pf-pr2"><b className="pf-gr">{sig.r}</b>Pide {sig.min}</li> : null}
          </ol>
          {sig && sig.min > sc ? (
            <>
              <i className="pf-zba0" style={{ '--v': Math.max(0, Math.min(100, (100 * (sc - act.min)) / Math.max(1, sig.min - act.min))).toFixed(0) + '%' }} />
              <p>{tuSu(esYo, 'Te faltan', 'Le faltan')} <b>{coma(sig.min - sc)}</b> para {tuvo && tuvo.r === sig.r ? 'volver a la' : 'la'} {sig.r}.</p>
            </>
          ) : null}
        </section>
      ) : null}
      {rp ? (
        <section data-sb="pa">
          <h3>{tuSu(esYo, 'Tu tarjeta de País', 'Su tarjeta de País')}</h3>
          <p>Está cerrada.{faltaPa ? <> {tuSu(esYo, 'Te faltan', 'Le faltan')} <b>{['', 'un cruce', 'dos cruces', 'tres cruces'][faltaPa[0]] || faltaPa[0] + ' cruces'}</b> contra {faltaPa[1] ? 'gente de otros países' : 'gente de ' + nombrePais(f.cc)}.</> : null}</p>
          <ul className="pf-zfa0">
            {[['Bandera', rp[0]], ['Contra ' + (f.cc ? nombrePais(f.cc) : 'gente de su país'), rp[1]], ['Contra otros países', rp[2]]].map(([t, q]) => {
              const a = Math.min(Number(q[0]) || 0, Number(q[1]) || 0), b = Number(q[1]) || 1;
              return <li key={t}><i className={cl('pf-zba0', a < b && 'pf-zma9')} style={{ '--v': (100 * a) / b + '%' }} />{b === 1 ? (a ? t + ' lista' : 'Falta la bandera') : t + ': ' + a + ' de ' + b}</li>;
            })}
          </ul>
        </section>
      ) : null}
      {ju && ju.v ? (
        <section data-sb="ju">
          <h3>Como jurado</h3>
          <dl className="pf-zdl">{[ju.nota != null ? ['Nota de jurado, del 1 al 10', coma(ju.nota)] : null, ['Votos', num(ju.v)], ju.nota != null && ju.co != null ? ['Coincide con el resultado', Math.round(ju.co * 100) + ' %'] : null,
            ju.nota != null && ju.fa != null ? ['Vota al favorito', Math.round(ju.fa * 100) + ' %'] : null, ju.nota != null && ju.pr != null ? ['Con gente de su servidor', Math.round(ju.pr * 100) + ' %'] : null,
            ju.mas ? ['A quien más votó', nomJ(ju.mas[0]) + ' (' + ju.mas[1] + ')'] : null].filter(Boolean).map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
        </section>
      ) : null}
      {rec}
    </aside>
  );
}
function Equipo({ liga, p, esYo, ir }) {
  const eq = p && p.eq;
  if (!eq || !eq[1]) return null;
  return (
    <section className="pf-zeq">
      <h3>{tuSu(esYo, 'Tu mejor equipo', 'Su mejor equipo')}</h3>
      <div><CaraN liga={liga} n={eq[1]} /><p><b>Con {sinB(eq[1])}</b>{eq[2]} cruces ganados de {eq[3]}.</p></div>
      {liga.quien(eq[1]) ? <button type="button" className="pf-lk" onClick={() => ir('r/' + encodeURIComponent(liga.quien(eq[1]).k))}>Ver a {sinB(eq[1])}</button> : null}
    </section>
  );
}
// «Lo que llevas puesto» y «Tu mejor equipo», debajo de las pestañas (en «Tu perfil»). Lo puesto sale de lo público del Pase
const MARCO = { premium: 'Premium', plata: 'Plata', oro: 'Oro', embajador: 'Embajador' };
/** Lo que lleva puesto, en filas (`[qué, cuál]`), o `[]` si no hay qué mostrar o no tiene su tarjeta */
export function useLleva(liga, k, f) {
  const pa = usePaseDe(k);
  const tiene = (f.c || []).includes('temporada') && liga.cartaUrl(k, 'temporada');
  const marco = pa && pa.marco ? MARCO[String(pa.marco).split(':').pop()] || '' : '';
  const filas = [];
  // el TAG es el que se lee en su tarjeta (`tg`, sólo viaja el de quien está en una crew); sin ese, el título del Pase, con su nombre
  const tag = f.tg && String(f.tg[0] || '').replace(/^[^\p{L}\p{N}]+/u, '').trim();
  if (tag) filas.push(['TAG', capital(tag)]);
  else if (pa && pa.titulo) filas.push(['Título', capital(limpio(pa.titulo))]);
  if (marco) filas.push(['Marco', marco]);
  if (pa && pa.nivel) filas.push(['Pase', (pa.premium ? 'Premium, nivel ' : 'Nivel ') + pa.nivel]);
  return tiene ? filas : [];
}
export const Lleva = ({ liga, k, filas }) => <div><Tj liga={liga} k={k} carta="temporada" /><ul>{filas.map(([a, b]) => <li key={a}><b>{a}</b>{b}</li>)}</ul></div>;
function Puesto({ liga, k, f, p, esYo, ir }) {
  const filas = useLleva(liga, k, f), eq = p && p.eq && p.eq[1];
  if (!filas.length && !eq) return null;
  return (
    <div className="pf-zas pf-zas2">
      {filas.length ? (
        <section className="pf-zpt0">
          <h3>{tuSu(esYo, 'Lo que llevas puesto', 'Lo que lleva puesto')}</h3>
          <Lleva liga={liga} k={k} filas={filas} />
        </section>
      ) : null}
      <Equipo liga={liga} p={p} esYo={esYo} ir={ir} />
    </div>
  );
}

/* ───────── sus récords ───────── */
// (de perfil_bandas.jsx, `SusRecords`)
const LEJOS = ['Octavos', 'Cuartos', 'Semifinal', 'Cuarto', 'Tercero', 'Subcampeón', 'Campeón'];
function Records({ liga, f, p, D, esYo }) {
  const { evs, du } = D;
  if (!evs.length) return null;
  const xs = [];
  const masPts = evs.reduce((a, b) => (b.pts > a.pts ? b : a), evs[0]);
  if (masPts.pts) xs.push([num(masPts.pts), 'Más puntos en una noche', nomEvento(liga, masPts)]);
  const cuenta = {};
  du.filter((d) => d[2]).forEach((d) => { cuenta[d[0]] = (cuenta[d[0]] || 0) + 1; });
  const nmax = Object.keys(cuenta).sort((a, b) => cuenta[b] - cuenta[a])[0];
  const emax = nmax && evs.find((x) => String(x.n) === nmax);
  if (nmax && cuenta[nmax] > 1) xs.push([cuenta[nmax], 'Duelos ganados en una noche', emax ? nomEvento(liga, emax) : '']);
  const mayor = evs.reduce((a, b) => (b.gente > a.gente ? b : a), evs[0]);
  if (mayor.gente) xs.push([mayor.gente, tuSu(esYo, 'Raperos en tu evento más grande', 'Raperos en su evento más grande'), nomEvento(liga, mayor) + ', ' + String(mayor.pu).toLowerCase()]);
  // lo más lejos entre 20 o más, si no es la misma noche de arriba (un texto largo aquí pisaba al de al lado)
  const grandes = evs.filter((x) => x.gente >= 20 && LEJOS.includes(x.pu));
  if (grandes.length) {
    const l = grandes.sort((a, b) => LEJOS.indexOf(b.pu) - LEJOS.indexOf(a.pu) || b.gente - a.gente)[0];
    if (l.n !== mayor.n) xs.push([l.gente, tuSu(esYo, 'Raperos donde llegaste más lejos', 'Raperos donde llegó más lejos'), nomEvento(liga, l) + ', ' + String(l.pu).toLowerCase()]);
  }
  const rd = p && p.rd;
  if (rd && rd[1]) xs.push([rd[1], 'Duelos ganados seguidos', 'Hoy, ' + rd[0]]);
  const rch = Array.isArray(f.rch) ? f.rch : null;
  if (rch && rch[1]) xs.push([rch[1], 'Eventos seguidos en semis o más', 'Hoy, ' + rch[0]]);
  // su cobro más grande: la caza que más le dejó (de sus publicaciones)
  const cz = ((p && p.mu) || []).filter((it) => it && it.tipo === 'caza' && it.pts > 0).sort((a, b) => b.pts - a.pts)[0];
  if (cz) xs.push([num(cz.pts), tuSu(esYo, 'Tu cobro más grande', 'Su cobro más grande'), tuSu(esYo, 'Cazaste a ', 'Cazó a ') + sinB(liga.aka(cz.a))]);
  if (!xs.length) return null;
  // la fila es de seis: con siete quedaba uno solo abajo. Sale el que casi repite al de su evento más grande
  if (xs.length > 6) xs.splice(xs.findIndex((x) => /más lejos$/.test(x[1])), 1);
  return (
    <section className="pf-zrd" aria-label="Récords"><div className="pf-an">
      <h2>{tuSu(esYo, 'Tus récords', 'Sus récords')}</h2>
      <dl className="pf-zrd0">{xs.map(([n, t, d]) => <div key={t}><dd className="pf-gr">{n}</dd><dt>{t}{d ? <small>{d}</small> : null}</dt></div>)}</dl>
    </div></section>
  );
}

/* ───────── todo junto ───────── */
// los links de antes (`#/r/x/eventos`, `#/r/x/insignias`) abren su pestaña
const TAB0 = { publicaciones: 'pub', eventos: 'eve', duelos: 'eve', insignias: 'ins', videos: 'vid', comentarios: 'com' };
export default function Abajo({ liga, k, f, p, D, dc, esYo, mio, sob, ir, tab0, compartir }) {
  const N = useNotas(k);
  const caja = useRef(null);
  const lat = useAncho('(max-width:1240px)');
  const pubs = useMemo(() => pubsDe(p).map((it) => { try { return { it, v: liga.itemMuro(it) }; } catch (e) { return null; } }).filter((x) => x && x.v && x.v[1]), [liga, p]);
  const vs = useMemo(() => ((p && p.vid) || []).concat((p && p.vp) || []).filter((v) => Array.isArray(v) && /^[\w-]{6,20}$/.test(String(v[0] || ''))), [p]);
  const propios = useMemo(() => new Set(((p && p.vp) || []).map((v) => v && v[0])), [p]);
  const ins = useMemo(() => {
    const tiene = new Map(((p && p.ins) || []).map((x) => [x[0], x[1]]));
    return (liga.d.insignias || []).filter((x) => tiene.has(x[0])).map((x) => [x[0], x[1], x[2], x[3], tiene.get(x[0])]);
  }, [liga, p]);
  const T = [];
  if (pubs.length) T.push(['pub', 'Publicaciones', pubs.length]);
  if (D.evs.length) T.push(['eve', 'Eventos', D.evs.filter((e) => !e.no).length || D.evs.length]);
  if (vs.length) T.push(['vid', 'Videos', vs.length]);
  if (ins.length) T.push(['ins', 'Insignias', ins.length]);
  T.push(['com', 'Comentarios', N.c.length]);
  if (lat) T.push(['sob', tuSu(esYo, 'Sobre ti', 'Sobre él'), 0]);
  const [tab, setTab] = useState(TAB0[tab0] || '');
  let t = T.some((x) => x[0] === tab) ? tab : (T[0] || [''])[0];
  if (t === 'sob' && !lat) t = (T[0] || [''])[0];
  // desde arriba piden ver su rango o su tarjeta de País: se abre «Sobre ti» y se baja hasta ahí
  useEffect(() => {
    if (!sob) return undefined;
    if (lat) setTab('sob');
    const id = setTimeout(() => {
      const x = caja.current && (caja.current.querySelector('.pf-p-sob [data-sb="' + sob.q + '"]') || caja.current.querySelector('.pf-p-sob'));
      if (x) x.scrollIntoView({ behavior: quieto() ? 'auto' : 'smooth', block: 'start' });
    }, 60);
    return () => clearTimeout(id);
  }, [sob]); // eslint-disable-line react-hooks/exhaustive-deps
  const tecla = (e) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d || !T.length) return;
    const i = (T.findIndex((x) => x[0] === t) + d + T.length) % T.length;
    setTab(T[i][0]);
    const b = e.currentTarget.children[i];
    if (b && b.focus) b.focus();
  };
  return (
    <>
      <section className="pf-zbl"><div className="pf-an">
        <Ligas liga={liga} k={k} f={f} p={p} D={D} esYo={esYo} ir={ir} />
        <div className="pf-zgg" ref={caja}>
          <div className="pf-zma">
            {T.length > 1 ? (
              <div className="pf-zts" role="tablist" aria-label="Lo que hay en el perfil" onKeyDown={tecla}>
                {T.map(([id, n, c]) => <button key={id} type="button" role="tab" aria-selected={id === t} tabIndex={id === t ? 0 : -1} onClick={() => setTab(id)}>{n}{c ? <> <small>{c}</small></> : null}</button>)}
              </div>
            ) : null}
            {t === 'pub' ? <Publicaciones liga={liga} k={k} pubs={pubs} dc={dc} ir={ir} mio={mio} /> : null}
            {t === 'eve' ? <Eventos liga={liga} k={k} D={D} esYo={esYo} ir={ir} /> : null}
            {t === 'vid' ? <Videos vs={vs} propios={propios} k={k} esYo={esYo} /> : null}
            {t === 'ins' ? <Insignias ins={ins} /> : null}
            {t === 'com' ? <div className="pf-zpn2 pf-zcc pf-zcm2" role="tabpanel" aria-label="Comentarios"><Notas liga={liga} k={k} n={limpio(f.n)} dc={dc} esYo={esYo} N={N} ir={ir} alCompartir={compartir} /></div> : null}
            <Puesto liga={liga} k={k} f={f} p={p} esYo={esYo} ir={ir} />
          </div>
          <Sobre liga={liga} k={k} f={f} p={p} D={D} dc={dc} esYo={esYo} ver={t === 'sob'} ir={ir} pubs={pubs} />
        </div>
      </div></section>
      <Records liga={liga} f={f} p={p} D={D} esYo={esYo} />
    </>
  );
}
