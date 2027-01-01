// LIGAS, una liga: su portada, la tabla con sus afiches, «¿Quién la gana?», las jornadas, el plantel (las tarjetas de
// liga), los números, los videos, el ascenso, cómo funciona (con «¿Algo está mal?») y las otras ligas. Y la Clausura.
// ⚠️ LA TABLA OFICIAL MANDA: si la liga publicó la suya, es ésa y se dice de cuándo es (`of`); si no, la de los
// veredictos, y se dice que puede cambiar. Nada se vuelve a contar aquí.
// ⚠️ Corregir una liga (el equipo de su servidor y los mods) sigue en el panel de hoy: aquí no se dibuja.
import { useEffect, useMemo, useRef, useState } from 'react';
import { VUELVE, useAlVolver } from '../altura.js';
import { AltoFijo } from '../alto.jsx';
import { limpio, num, siglaDe, utc } from '../../liga.js';
import { Boton, Hoja } from '../piezas.jsx';
import { Dice } from '../pide_entrar.jsx';
import { escena, nombreSv, copiar } from './eventos_util.jsx';
import { Avisame, CIERRE, Car, Faq, Flecha, Flechas, Lo, Nom, W, aLiga, aPerfil, cap, cartaLiga, cierreDe, coma, conDetalle, diaCorto, diaDe, diaSin, estadoLiga,
  enCristiano, enPalabras, etiquetaTemp, fondoH, herramientas, ju, numerosDe, pl, tituloFecha, tituloVideo, topCierre, useAhora, useDetalle, useFila, useVotoLiga } from './ligas_util.jsx';
import { Afiche, Cuando, Marca, Punteros, bajada, titular } from './ligas_lista.jsx';

const largo = (t) => (t.length > 38 ? ' xl' : t.length > 26 ? ' la' : '');
const QUE = [['nombre', 'Un nombre está mal'], ['gente', 'Alguien no es de esta liga'], ['ganador', 'Una batalla está mal'], ['otro', 'Otra cosa']];

/** «¿Algo está mal?»: le llega a la Liga, con tu cuenta. Primero qué pasó; después, quién o qué batalla */
function Avisar({ L, h }) {
  const [que, setQue] = useState('');
  const [nombre, setNombre] = useState('');
  const [txt, setTxt] = useState('');
  const [est, setEst] = useState('');
  const [va, setVa] = useState(false);
  const [ok, setOk] = useState(false);
  if (ok) return <p className="nota" role="status">Gracias, lo revisa la Liga.</p>;
  // antes de escribir, no después: al entrar se sale de la página y lo escrito se perdía
  if (!W.DC) return <p className="nota"><Dice t="Entra con tu cuenta para avisarnos." /></p>;
  const nombres = [];
  (L.tabla || []).forEach((f) => { if (f[0] && !nombres.includes(f[0])) nombres.push(f[0]); });
  const conNombre = que === 'nombre' || que === 'gente';
  const listo = !!que && (!conNombre || !!nombre);
  const enviar = (ev) => {
    ev.preventDefault();
    const t = txt.replace(/\s+/g, ' ').trim();
    if (va) return;
    if (!listo) { setEst(que ? 'Elige el nombre.' : 'Elige qué está mal.'); return; }
    if (t.length < (que === 'gente' ? 0 : 2)) { setEst('Escribe qué está mal.'); return; }
    if (!W.conCuenta) { setEst('No pude mandarlo. Prueba de nuevo en un rato.'); return; }
    setVa(true);
    setEst('');
    // la de una temporada que terminó va con su liga: su id lleva «~» y el servidor no lo acepta
    W.conCuenta('/api/avisos/reportar', { llave: 'liga:' + (L.liga || L.id), que, texto: t, batalla: conNombre ? nombre : '' }).then((j) => {
      setVa(false);
      if (j && j.ok) { setOk(true); return; }
      const e = (j && j.error) || '';
      setEst(j && j.status === 401 ? 'Entra con tu cuenta para avisarnos.' : e === 'nueva' ? 'Tu cuenta es muy nueva para avisar.'
        : e === 'tope' ? 'Ya mandaste varios hoy: prueba mañana.' : 'No pude mandarlo. Prueba de nuevo en un rato.');
    }).catch(() => { setVa(false); setEst('No pude mandarlo. Prueba de nuevo en un rato.'); });
  };
  return (
    <form className="lg-rp" onSubmit={enviar}>
      <div className="lg-fe" role="group" aria-label="Qué está mal">
        {QUE.map(([k, t]) => <button key={k} type="button" aria-pressed={que === k} onClick={() => { setQue(k); setEst(''); }}>{t}</button>)}
      </div>
      {conNombre ? (
        <label>{que === 'gente' ? '¿Quién?' : '¿Qué nombre?'}{' '}
          <select value={nombre} onChange={(e) => setNombre(e.target.value)}>
            <option value="">Elige</option>
            {nombres.map((x) => <option key={x} value={x}>{h.ak(x)}</option>)}
          </select>
        </label>
      ) : null}
      <label htmlFor="lg-rq">Cuéntanos qué hay que corregir</label>
      <textarea id="lg-rq" rows={3} maxLength={300} value={txt} onChange={(e) => setTxt(e.target.value)} />
      <p className="nota">Lo revisa la Liga. Se guarda con tu cuenta 14 días.</p>
      <Boton tono="n" type="submit" cargando={va} aria-label="Mandar la corrección">Mandar</Boton>
      {est ? <p className="nota" role="status"><Dice t={est} /></p> : null}
    </form>
  );
}

/** De dónde sale la tabla: nunca parece oficial la que no lo es */
function NotaTabla({ L }) {
  const o = L.of;
  if (o) {
    const d = utc(o.t).toLocaleDateString('es', { day: 'numeric', month: 'long', timeZone: 'America/New_York' });
    return (
      <p className="nota"><b>{o.fin ? 'Tabla final' : 'Tabla oficial'}{o.j ? ', jornada ' + o.j : ''}</b>: la que publicó la liga el {d}
        {o.link ? <> en <a className="lk" href={o.link} target="_blank" rel="noopener noreferrer">su servidor</a></> : null}.
        {o.mas ? (o.mas === 1 ? ' Ya suma la batalla' : ' Ya suma las ' + o.mas + ' batallas') + ' con ganador que leímos después.' : null}
        {o.gr ? ' Cada grupo tiene su tabla: ' + [...new Set(Object.values(o.gr))].join(', ') + '.' : null}</p>
    );
  }
  return (
    <p className="nota"><b>Tabla armada con los veredictos</b>: esta liga todavía no publicó la suya, o no pudimos leerla. Directa, 3 puntos. En réplica, 2 y 1. Sin los invitados.
      {L.pend ? ' ' + (L.pend === 1 ? 'Falta el resultado de una batalla' : 'Faltan los resultados de ' + L.pend + ' batallas') + ', así que puede cambiar.' : null}
      {L.dfc ? ' Las que se ganan porque el rival no se presentó también suman puntos, pero no cuentan como batallas.' : null}
      {L.link ? <> Lo que publica la liga está en <a className="lk" href={L.link} target="_blank" rel="noopener noreferrer">su servidor</a>.</> : null}</p>
  );
}

function Fila({ L, h, f, i }) {
  const k = h.kDe(f[0]);
  const n = h.ak(f[0]);
  const cuerpo = <><Car k={k} n={f[0]} z={48} /><span><Nom k={k} n={n} /></span></>;
  return (
    <tr className={(h.esYo(f[0]) ? 'soy' : '') + (i === 0 && L.bat ? ' u' : '')}>
      <td className="gr">{i + 1}</td>
      <th scope="row">{k ? <a className="lg-fn" href={aPerfil(k)}>{cuerpo}</a> : <span className="lg-fn">{cuerpo}</span>}</th>
      <td>{f[1]}</td><td>{f[2]}</td><td className="gr pt">{coma(f[3])}</td>
    </tr>
  );
}

/** «¿Quién la gana?»: un voto por cuenta, se cambia hasta que termine. Mientras se vota no se ven los números de otros hasta que votas */
function Vota({ liga, L, h }) {
  const V = useVotoLiga(liga, L);
  if (!V.abierta) return null;
  const T = (L.tabla || []).slice(0, 6);
  if (T.length < 2) return null;
  return (
    <section className="lg-vo">
      <div className="an">
        <h2 className="gr">¿Quién la gana?</h2>
        <p aria-live="polite">{V.err === 'entrar' ? <>Entra con tu cuenta y tu voto queda. <button type="button" className="lk" onClick={V.entra}>Entrar</button></> : V.err ? V.err
          : V.mio ? 'Votaste a ' + h.ak(V.mio) + '. Puedes cambiarlo hasta que termine.' : 'Toca a uno. Se puede cambiar hasta que termine.'}</p>
        <ul className={'n' + T.length}>
          {T.map((f) => {
            const c = Number(V.cuenta[f[0]]) || 0;
            return (
              <li key={f[0]}>
                <button type="button" aria-pressed={V.mio === f[0]} disabled={!!V.va} onClick={() => V.votar(f[0])}>
                  <Car k={h.kDe(f[0])} n={f[0]} z={84} /><b>{h.ak(f[0])}</b>
                  <small>{V.mio ? pl(c, 'voto', 'votos') : coma(f[3]) + ' puntos'}</small>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/** Una batalla de una jornada */
function Batalla({ b, h, vivo, alVer, hueco }) {
  const [a, c, g, como, pa, pb, , vid] = b;
  const w = g ? (g === a ? 1 : 2) : 0;
  const hay = pa !== '' && pa != null && pb !== '' && pb != null;
  const lado = (raw, n) => {
    const k = h.kDe(raw);
    const nombre = <b><Nom k={k} n={h.ak(raw)} /></b>;
    return <span className={w ? (w === n ? 'g' : 'p') : ''}>{hueco ? <i className="lg-k" style={{ '--z': '60px' }} /> : <Car k={k} n={raw} z={60} />}{k ? <a href={aPerfil(k)}>{nombre}</a> : nombre}</span>;
  };
  return (
    <li className={vivo ? 'vv' : ''}>
      {lado(a, 1)}
      <div className="r">
        {w ? (
          <>
            {hay ? <em className="gr">{coma(pa)}<i>a</i>{coma(pb)}</em> : <em className="gr">Ganó {h.ak(g)}</em>}
            <small>{como === 'replica' ? 'En réplica' : como === 'directa' ? 'Directa' : hay ? '' : 'Sin puntaje publicado'}</small>
          </>
        ) : vivo ? <><em className="gr">Ahora</em><small>Se está rapeando</small></>
          : <><em className="gr">Contra</em><small>Falta el resultado</small></>}
        {vid ? <button type="button" className="lk" aria-label={'Mirarla: ' + h.ak(a) + ' contra ' + h.ak(c)} onClick={() => alVer(vid, h.ak(a) + ' contra ' + h.ak(c))}>Mirarla</button> : null}
      </div>
      {lado(c, 2)}
    </li>
  );
}

function Jornadas({ L, h, ahora, alVer }) {
  const fs = L.fechas || [];
  const [j, setJ] = useState(0);
  const tira = useRef(null);
  useEffect(() => { setJ(0); }, [L.id]);
  const n = Math.min(j, Math.max(0, fs.length - 1));
  // la jornada elegida siempre se ve en la tira, y correrla no mueve la página
  useEffect(() => {
    const q = tira.current, x = q && q.querySelector('[aria-pressed=true]');
    if (x && (x.offsetLeft < q.scrollLeft || x.offsetLeft + x.offsetWidth > q.scrollLeft + q.clientWidth)) q.scrollTo({ left: x.offsetLeft - q.clientWidth / 2 + x.offsetWidth / 2, behavior: 'instant' });
  }, [n, L.id]);
  if (!fs.length) return null;
  const F = fs[n];
  const frase = (f) => { const con = f.b.filter((b) => b[2]).length; return tituloFecha(f) + (f.j && f.d ? ', ' + diaDe(f.d) : '') + '. ' + (con === f.b.length ? pl(con, 'batalla', 'batallas') : con + ' de ' + f.b.length + ' con resultado'); };
  const bats = (f, hueco) => <ol className={'lg-bt jn' + Math.min(f.b.length, 5)}>{f.b.map((b, z) => <Batalla key={z} b={b} h={h} vivo={!hueco && enVivo(b)} alVer={alVer} hueco={hueco} />)}</ol>;
  const corta = (f) => (f.j ? ['Jornada ' + f.j, f.d ? diaCorto(f.d) : ''] : [f.s ? diaCorto(f.s) : cap(diaCorto(f.d)), '']);
  const enVivo = (b) => n === 0 && ahora.some((x) => x.e !== 'terminada' && ((x.a === b[0] && x.b === b[1]) || (x.a === b[1] && x.b === b[0])));
  return (
    <section className="lg-jo" id="lgs-jornadas">
      <div className="an">
        <div className="lg-cb">
          <div><h2 className="gr">Jornadas</h2>
            <AltoFijo justo como="p" aria-live="polite" otras={fs.map(frase)}>{frase(F)}</AltoFijo></div>
          <div className="lg-fl">
            <button type="button" aria-label="Jornada anterior" disabled={n >= fs.length - 1} onClick={() => setJ(n + 1)}><Flecha /></button>
            <button type="button" aria-label="Jornada siguiente" disabled={n <= 0} onClick={() => setJ(n - 1)}><Flecha der /></button>
          </div>
        </div>
        {fs.length > 1 ? (
          <div className="lg-jl" role="group" aria-label="Todas las jornadas" ref={tira}>
            {fs.map((f, i) => { const [x, y] = corta(f); return <button key={(f.j || '') + (f.s || f.d) + i} type="button" aria-pressed={i === n} onClick={() => setJ(i)}><b>{x}</b>{y ? <small>{y}</small> : null}</button>; }).reverse()}
          </div>
        ) : null}
        <AltoFijo justo className="lg-i-jo" otras={fs.filter((f) => f.b.length <= 6).map((f) => bats(f, true))}>{bats(F)}</AltoFijo>
        {fs.some((f) => !f.j) ? <p className="nota">Donde sólo hay fecha, la liga no le puso número a la jornada: van por la semana en que se cerraron.</p> : null}
      </div>
    </section>
  );
}

/** Los números de la liga, de sus jornadas */
function numeros(L, h) {
  const N = numerosDe(L);
  const R = [];
  if (!N.n) return R;
  if (N.alto) R.push([coma(N.alto[0]), 'El puntaje más alto', h.ak(N.alto[1]) + ' contra ' + h.ak(N.alto[2])]);
  if (N.pareja && N.n > 2) R.push([coma(Math.round(N.pareja[0] * 10) / 10) || '0', 'La más pareja, por esos puntos', h.ak(N.pareja[1]) + ' contra ' + h.ak(N.pareja[2])]);
  const inv = (L.tabla || []).filter((t) => t[1] === t[2] && t[1] > 1).sort((a, b) => b[1] - a[1]);
  if (inv[0]) R.push([inv[0][2] + ' de ' + inv[0][1], 'Sin perder ninguna', ju(inv.filter((t) => t[1] === inv[0][1]).slice(0, 3).map((t) => h.ak(t[0])))]);
  if (N.directas && N.directas[1] > 1) R.push([N.directas[1], 'Más victorias directas', h.ak(N.directas[0])]);
  if (N.rep) R.push([N.rep, N.rep === 1 ? 'Batalla que fue a réplica' : 'Batallas que fueron a réplica', 'de ' + N.n]);
  return R.slice(0, 4);
}

export function Liga({ liga, id }) {
  const { det, comp, listo } = useDetalle(liga.d.sello);
  const ahora = useAhora(id);
  const ls = liga.ligas();
  const [grande, setGrande] = useState(null);
  const [video, setVideo] = useState(null);
  const [todos, setTodos] = useAlVolver('li-todos', false);
  const [copiado, setCopiado] = useState(false);
  const fPlantel = useFila(), fVid = useFila(), fOtras = useFila();
  useEffect(() => { if (VUELVE.a === null) setTodos(false); setCopiado(false); }, [id]);
  const C = ls.find((x) => x.id === id) ? null : comp[id];
  const vieja = !!C;
  const L = useMemo(() => (C ? Object.assign({}, C, { info: (det[C.liga] || {}).info }) : conDetalle(ls.find((x) => x.id === id), det)), [C, ls, id, det]);
  const est = useMemo(() => { const o = {}; ls.forEach((x) => { o[x.id] = estadoLiga(liga, x); }); return o; }, [liga, ls]);
  const hs = useMemo(() => { const o = {}; ls.forEach((x) => { o[x.id] = herramientas(liga, x); }); return o; }, [liga, ls]);
  if (!L) {
    // una temporada vieja vive en el detalle: mientras no llega, se espera
    if (id.indexOf('~') > 0 && !listo) return <section className="lg-no"><div className="an"><p className="lg-carga" role="status">Cargando</p></div></section>;
    return (
      <section className="lg-no"><div className="an"><h1 className="gr">Esa liga no está</h1><p>Puede que haya cambiado de nombre o que ya no se haga.</p>
        <Boton href="#/ligas">Ver todas las ligas</Boton></div></section>
    );
  }
  const h = herramientas(liga, L);
  const e = estadoLiga(liga, L);
  const vivo = vieja ? null : (ahora.find((x) => x.e !== 'terminada') || null);
  const t = L.tabla || [];
  const tit = titular(L, e, h, vivo);
  const et = etiquetaTemp(L, liga);
  const fin = e.c === 'fin';
  const album = t.map((f) => { const k = h.kDe(f[0]); return [f, k, k ? cartaLiga(liga, L.id, k) : '']; }).filter((x) => x[2]);
  const Q = numeros(L, h);
  const flyers = (L.flyers || []).length ? L.flyers : L.flyer ? [L.flyer] : [];
  const A = L.asc && (L.asc.filas || []).length ? L.asc : null;
  const inf = L.info || {};
  const hist = [...(inf.hist || [])];
  const ya = (n) => !!n && hist.some((x) => new RegExp('\\b' + n + '\\b').test(String(x[0])));
  (L.temps || []).forEach((x) => { if (x.c && !ya(x.lt)) hist.push([x.lt ? 'Temporada ' + x.lt : 'Hasta el ' + diaSin(((comp[x.id] || {}).ult_t ? liga.diaClave(comp[x.id].ult_t) : x.h)), x.c, '', x.id]); });
  if (L.fin && L.fin.c && !ya(L.lt)) hist.push([L.lt ? 'Temporada ' + L.lt : vieja ? 'Esa temporada' : 'Esta temporada', L.fin.c, 'campeón']);
  const staff = (L.staff || []).filter((x) => x[2] >= 2 || x[3] >= 3);
  const otras = ls.filter((x) => x.id !== L.id).sort((a, b) => (b.sv === L.sv) - (a.sv === L.sv) || String(b.ult_t || '').localeCompare(String(a.ult_t || ''))).slice(0, 9);
  const hayFechas = (L.fechas || []).some((f) => f.b.length);
  const sec = [['tabla', 'La tabla'], hayFechas && ['jornadas', 'Jornadas'], album.length > 3 && ['plantel', 'Plantel'], (L.vids || []).length && ['videos', 'Videos'],
    A && ['ascenso', 'Ascenso'], ['como', 'Cómo funciona']].filter(Boolean);
  const verN = t.length > 13 && !todos ? 10 : t.length;
  const compartir = () => copiar(location.origin + (W.urlLG ? W.urlLG(aLiga(L.id)) : '/' + aLiga(L.id))).then(() => setCopiado(true)).catch(() => {});
  const sv = nombreSv(liga, L.sv);
  return (
    <>
      <section className="lg-h li" style={fondoH(escena(L.sv))}>
        <div className="an">
          <div className="lg-tx">
            <a className="lk vo" href="#/ligas">Todas las ligas</a>
            {vieja && ls.some((x) => x.id === L.liga) ? <a className="lk vo" href={aLiga(L.liga)}>La temporada de ahora</a> : null}
            <p className={'kk' + (et ? ' et' : '')}><Lo sv={L.sv} /><span>{L.n}{et ? ', ' + et : ''}<small>{sv}</small></span><Marca e={e} vivo={vivo} /></p>
            <h1 className={'gr' + largo(tit)}>{tit}</h1>
            <p className="q">{vivo ? vivo.txt || '' : bajada(L, e, h)}</p>
            <Cuando liga={liga} L={L} e={e} vivo={vivo} />
            <div className="ac">
              {fin || vieja ? <Boton href={aLiga(L.id, 'tabla')}>Ver cómo quedó</Boton> : <Avisame id={L.id} clase="bt" />}
              <button type="button" className="lk" onClick={compartir}>{copiado ? 'Enlace copiado' : 'Compartir'}</button>
            </div>
          </div>
          <div className="lg-cc">
            {e.campeon ? <Punteros liga={liga} L={Object.assign({}, L, { tabla: [[e.campeon, 0, 0, 0]] })} h={h} uno /> : <Punteros liga={liga} L={L} h={h} />}
          </div>
        </div>
      </section>
      <nav className="lg-in" aria-label="Partes de la liga"><div className="an">{sec.map((s) => <a key={s[0]} href={aLiga(L.id, s[0])}>{s[1]}</a>)}</div></nav>
      <section className="lg-tb" id="lgs-tabla">
        <div className="an">
          <div>
            <h2 className="gr">{fin ? 'Así quedó la tabla' : 'La tabla'}</h2>
            {t.length ? (
              <table>
                <thead><tr><th scope="col"><span className="ocu">Puesto</span></th><th scope="col">Rapero</th><th scope="col"><abbr title="Batallas">Bat.</abbr></th>
                  <th scope="col"><abbr title="Ganadas">Gan.</abbr></th><th scope="col">Puntos</th></tr></thead>
                <tbody>{t.slice(0, verN).map((f, i) => <Fila key={f[0]} L={L} h={h} f={f} i={i} />)}</tbody>
                {t.length > 13 ? (
                  <tbody><tr className="mr"><td colSpan={5}><button type="button" className="lk" aria-expanded={todos} onClick={() => setTodos(!todos)}>{todos ? 'Ver sólo los 10 primeros' : 'Ver los ' + t.length}</button></td></tr></tbody>
                ) : null}
              </table>
            ) : <p className="nota">Todavía no tiene tabla: aparece con la primera batalla.</p>}
            <NotaTabla L={L} />
          </div>
          <div className="lg-fy">
            {flyers.length ? flyers.slice(0, 3).map((f, i) => (
              <button key={f.u} type="button" className={f.w > f.h * 1.05 ? 'ap' : ''} aria-label={'Ver el afiche ' + (i + 1) + ' en grande'} onClick={() => setGrande(f)}>
                <img src={f.u} alt={'Afiche de ' + L.n} width={f.w || undefined} height={f.h || undefined} loading="lazy" decoding="async" />
              </button>
            )) : (
              <div className="cre">{escena(L.sv) ? <img src={escena(L.sv)} alt="" loading="lazy" /> : null}<b className="gr">{L.n}</b><span>{sv}</span></div>
            )}
          </div>
        </div>
      </section>
      {fin || vieja ? null : <Vota liga={liga} L={L} h={h} />}
      {hayFechas ? <Jornadas L={L} h={h} ahora={vieja ? [] : ahora} alVer={(vid, tt) => setVideo({ vid, tt })} /> : null}
      {album.length > 3 ? (
        <section className="lg-pl" id="lgs-plantel">
          <div className="an lg-cb"><h2 className="gr">El plantel</h2><Flechas fila={fPlantel} que="Tarjetas" /></div>
          <ul className="lg-ro" ref={fPlantel}>
            {album.map(([f, k, u]) => (
              <li key={k}><a href={aPerfil(k)}><img src={u} alt={'Tarjeta de liga de ' + h.ak(f[0])} loading="lazy" decoding="async" /><b>{h.ak(f[0])}</b>
                <small>{f[1] ? pl(f[2], 'ganada', 'ganadas') + ' de ' + f[1] : ''}</small></a></li>
            ))}
          </ul>
        </section>
      ) : null}
      {Q.length > 1 ? (
        <section className="lg-nm"><div className="an"><h2 className="gr">En números</h2>
          <ul>{Q.map((q) => <li key={q[1]}><b className="gr">{q[0]}</b><span>{q[1]}</span><small>{q[2]}</small></li>)}</ul></div></section>
      ) : null}
      {(L.vids || []).length ? (
        <section className="lg-vd" id="lgs-videos">
          <div className="an lg-cb"><h2 className="gr">Para mirar</h2><Flechas fila={fVid} que="Videos" /></div>
          <ul className="lg-ro" ref={fVid}>
            {L.vids.map(([vid, cruda]) => {
              const [tt, de] = tituloVideo(cruda, h.ak);
              return (
                <li key={vid}>
                  <button type="button" onClick={() => setVideo({ vid, tt })}>
                    <span className="th"><img src={'https://i.ytimg.com/vi/' + encodeURIComponent(vid) + '/hqdefault.jpg'} alt="" loading="lazy" decoding="async" width="480" height="360" /></span>
                    <b>{tt}</b><small>{de || L.n}</small>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
      {A ? (
        <section className="lg-tu as" id="lgs-ascenso">
          <div className="an">
            <div>
              <h2 className="gr">Quién está por subir</h2>
              <p>{A.suben ? (A.suben === 1 ? 'Sube el primero' : 'Suben los ' + enPalabras(A.suben) + ' primeros') + ' de este ranking.' : ''}{A.po ? ' ' + (A.po === 1 ? 'El siguiente va' : 'Los ' + enPalabras(A.po) + ' siguientes van') + ' a un repechaje.' : ''} Se
                suma compitiendo en los eventos de {sv}. Es la tabla oficial de {siglaDe(A.sv || L.sv)}{A.of ? ' del ' + diaSin(A.of) : ''} más lo que se disputó después.</p>
              <Boton tono="n" href={'#/sv/' + encodeURIComponent(siglaDe(L.sv))}>Ver sus eventos</Boton>
              {A.dest && A.dest !== L.id ? <a className="lk" href={aLiga(A.dest)}>Ver la {A.n}</a> : null}
            </div>
            <ol>{A.filas.slice(0, 8).map((f, i) => (
              <li key={i + f[0]} className={f[4] && f[4] === h.miK ? 'soy' : ''}>
                <b className="gr">{i + 1}</b><Car k={f[4]} n={f[0]} z={52} />
                <span>{f[4] && liga.T[f[4]] ? limpio(liga.T[f[4]].n) : limpio(f[0]) || 'Sin nombre todavía'}<small>{i < (A.suben || 0) ? 'Sube' : i < (A.suben || 0) + (A.po || 0) ? 'Repechaje' : ''}</small></span>
                <em className="gr">{num(f[2])}</em>
              </li>
            ))}</ol>
          </div>
        </section>
      ) : null}
      <Faq titulo="Cómo funciona" id="lgs-como" className="lg-i-como">
        <details open>
          <summary>El formato</summary>
          {(inf.fmt || []).length ? inf.fmt.map((p) => <p key={p}>{enCristiano(p)}</p>)
            : <p>{sv} todavía no publicó su reglamento. Lo que se ve en la tabla: 3 puntos por ganar directo, 2 y 1 si va a réplica.</p>}
          {inf.fuente ? <p className="nota">{enCristiano(inf.fuente)}. Si algo cambió, vale lo que diga su servidor.</p> : null}
        </details>
        {hist.length ? (
          <details><summary>Los campeones</summary>
            {hist.slice().reverse().map(([tt, c, nota, cid]) => <p key={tt + c}><b>{h.ak(c)}</b>, {cid ? <a className="lk" href={aLiga(cid)}>{tt}</a> : tt}{nota ? '. ' + cap(enCristiano(nota)) : ''}.</p>)}
          </details>
        ) : null}
        {staff.length ? (
          <details><summary>Quién la hace</summary>
            {staff.map(([n, k, an, ver]) => <p key={n + k}><b>{k ? liga.aka(n, k) : liga.aka(n)}</b>{[an ? pl(an, 'anuncio', 'anuncios') : '', ver ? pl(ver, 'veredicto', 'veredictos') : ''].filter(Boolean).map((x) => ', ' + x).join('')}</p>)}
            <p className="nota">Sale de quién publica en sus canales de anuncios y de veredictos de los últimos dos meses.</p>
          </details>
        ) : null}
        <details><summary>¿Algo está mal?</summary><Avisar key={L.id} L={L} h={h} /></details>
      </Faq>
      {otras.length ? (
        <section className="lg-ot">
          <div className="an lg-cb"><h2 className="gr">Otras ligas</h2><Flechas fila={fOtras} que="Otras ligas" /></div>
          <ul className="lg-ro" ref={fOtras}>{otras.map((x) => <Afiche key={x.id} liga={liga} L={x} e={est[x.id]} h={hs[x.id]} vivo={null} />)}</ul>
        </section>
      ) : null}
      <Hoja abierta={!!grande} alCerrar={() => setGrande(null)} titulo={L.n} className="lg-hoja">
        {grande ? <><img src={grande.u} alt={'Afiche de ' + L.n} />{grande.t ? <p className="nota">{liga.cuando(grande.t)}</p> : null}</> : null}
      </Hoja>
      <Hoja abierta={!!video} alCerrar={() => setVideo(null)} titulo={video ? video.tt : ''} className="lg-hoja">
        {video ? (
          <div className="lg-yt">
            <img src={'https://i.ytimg.com/vi/' + encodeURIComponent(video.vid) + '/hqdefault.jpg'} alt="" />
            <Boton href={'https://www.youtube.com/watch?v=' + encodeURIComponent(video.vid)}>Mirarla en YouTube</Boton>
          </div>
        ) : null}
      </Hoja>
    </>
  );
}

// ── los dos eventos de 16 del cierre: la Clausura (Temporada) y el del Competitivo. Sin fecha todavía: no se inventa ──
const DEL = {
  temporada: { t: 'La Clausura', rk: 'Temporada', dato: (f) => 'nota ' + (f.ovr || '—'), v: (f) => f.ovr || 0, u: 'de nota (OVR)', otra: 'competitivo' },
  competitivo: { t: 'El evento del Competitivo', rk: 'Competitivo', dato: (f) => (f.rg || '') + ', ' + coma(f.sc), v: (f) => f.sc || 0, u: 'de Score', otra: 'temporada' },
};
const PARES = [[0, 15], [7, 8], [3, 12], [4, 11], [1, 14], [6, 9], [2, 13], [5, 10]];

export function Clausura({ liga, cual = 'temporada' }) {
  const D = DEL[cual];
  const comp = cual === 'competitivo';
  const top = topCierre(liga, cual);
  const { fin, dias } = cierreDe(liga);
  const yo = liga.yo;
  const i = yo ? top.findIndex((f) => f.k === yo.k) : -1;
  let tu = null;
  if (yo) {
    // con la Temporada cerrada la lista es la que quedó: ya no hay a quién alcanzar
    if (liga.pre) tu = i >= 0 ? <><b>{'Terminaste ' + (i + 1) + '.º.'}</b> Compites.</> : null;
    else if (i >= 0) tu = <><b>Vas {i + 1}.º.</b> Si la Temporada terminara hoy, compites.</>;
    else if (yo.fc) tu = <><b>Hoy compites fuera de concurso.</b> Para entrar tienes que verificarte.</>;
    else if (comp && !yo.rg) tu = <><b>Todavía no tienes rango.</b> El Competitivo pide 10 eventos en la Temporada.</>;
    else if (top.length === CIERRE) {
      const c = top[CIERRE - 1];
      const d = Math.round((D.v(c) - D.v(yo)) * 10) / 10;
      tu = d > 0 ? <><b>Te faltan {coma(d)} {D.u}.</b> {limpio(c.n)}, el último que entra, tiene {coma(D.v(c))}.</> : <><b>Estás pegado al 16.º.</b></>;
    }
  }
  const queda = dias > 1 ? 'Quedan ' + dias + ' días' : dias === 1 ? 'Queda un día' : dias === 0 ? 'Hoy es el último día' : '';
  return (
    <>
      <section className="lg-ch">
        <div className="an">
          <a className="lk vo" href="#/ligas">Todas las ligas</a>
          <h1 className="gr">{D.t}</h1>
          <p className="q">{liga.pre ? 'La Temporada ya cerró y la lista es ésta. ' : fin ? 'El ' + diaDe(fin) + ' se cierra la Temporada. ' : ''}{comp ? 'Los ' + CIERRE + ' primeros del Competitivo compiten entre ellos.' : 'Los ' + CIERRE + ' primeros van a una llave desde octavos y el que gana cuatro batallas es el campeón.'} Es en enero y la fecha está por anunciarse.</p>
          <p className="tu">{tu || (queda ? <><b>{queda}</b> para meterse entre los {CIERRE}.</> : null)}</p>
          <div className="ac"><Boton tono="n" href="#/eventos">Ver eventos</Boton><a className="lk" href={'#/ranking/' + cual}>Ver {comp ? 'el Competitivo' : 'la Temporada'}</a></div>
        </div>
      </section>
      {top.length === CIERRE && !comp ? (
        <section className="lg-oc">
          <div className="an">
            <h2 className="gr">{liga.pre ? 'Así quedan los octavos' : 'Si cerrara hoy, estos serían los octavos'}</h2>
            <p>El primero contra el 16, el segundo contra el 15, y así. El puesto es el de la Temporada{liga.pre ? '.' : ' y cambia con cada evento.'} Quien compite fuera de concurso no cuenta.</p>
            <ol>{PARES.map((p) => (
              <li key={p[0]}>
                {p.map((n, x) => (
                  <span key={n} style={{ order: x * 2 }}><Car k={top[n].k} n={top[n].n} z={76} /><b>{limpio(top[n].n)}</b><small>{n + 1 + '.º'}, {D.dato(top[n])}</small></span>
                ))}
                <i className="gr" style={{ order: 1 }}>contra</i>
              </li>
            ))}</ol>
          </div>
        </section>
      ) : top.length ? (
        <section className="lg-oc">
          <div className="an">
            <h2 className="gr">{liga.pre ? 'Entran estos' : 'Si cerrara hoy, entrarían estos'}</h2>
            <p>Por su {comp ? 'Score' : 'puesto'}. Quien compite fuera de concurso no cuenta.</p>
            <ol>{top.map((f, n) => <li key={f.k}><span><Car k={f.k} n={f.n} z={76} /><b>{limpio(f.n)}</b><small>{n + 1 + '.º'}, {D.dato(f)}</small></span></li>)}</ol>
          </div>
        </section>
      ) : null}
      <section className="lg-pz">
        <div className="an">
          <h2 className="gr">Qué se llevan</h2>
          {comp ? (
            <ul><li><b className="gr">Primero del Competitivo</b><p>Premium de la próxima temporada, gane o no el evento.</p></li>
              <li><b className="gr">Los del evento</b><p>Se anuncian junto con la fecha.</p></li></ul>
          ) : (
            <ul><li><b className="gr">Campeón</b><p>Premium de la próxima temporada y su emblema.</p></li>
              <li><b className="gr">Segundo y tercero</b><p>También Premium, con su propio emblema.</p></li>
              <li><b className="gr">Primero de la Temporada</b><p>Premium, gane o no la Clausura.</p></li>
              <li><b className="gr">Los {CIERRE}</b><p>Quedan guardados en el Salón de la fama.</p></li></ul>
          )}
        </div>
      </section>
      <Faq titulo="Lo que suelen preguntar" L={[['¿Cómo entro?', 'Quedando entre los ' + CIERRE + ' primeros ' + (comp ? 'del Competitivo' : 'de la Temporada') + ' cuando cierre' + (fin ? ', el ' + diaDe(fin) : '') + '. Cada evento suma.'],
        ['¿Cuándo son las batallas?', 'En enero. La fecha se anuncia cuando cierre la Temporada.'],
        [comp ? '¿Y la Clausura?' : '¿Y el del Competitivo?', comp ? 'Es el otro evento de 16: los primeros de la Temporada, en una llave desde octavos. Quien está entre los 16 de los dos rankings compite en los dos.'
          : 'Es el otro evento de 16: los primeros del Competitivo compiten entre ellos. Quien está entre los 16 de los dos rankings compite en los dos.']]}>
        <p style={{ marginTop: 18 }}><a className="lk" href={'#/ligas/' + (comp ? 'clausura' : 'competitivo')}>{comp ? 'Ver la Clausura' : 'Ver el evento del Competitivo'}</a></p>
      </Faq>
    </>
  );
}
