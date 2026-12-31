// COMPETENCIAS: la Liga de 10, la Copa y la Rapid de cada semana. Tus cruces de la jornada, las tres con su tabla o su
// llave, las nueve jornadas, el equipo de la semana, los premios chicos que rotan y los que ya cobraron.
// Los datos son `/api/competencias` (`web/src/competencias_datos.js`): acá sólo se dibujan. Los montos viajan con ellos.
// ⚠️ La Copa de 16 (anotarse) no se dibuja: todavía no existe. Acordar la hora con tu
// rival es `ligas_acordar.jsx`. «Lo que puede venir» de la maqueta eran ideas sin fecha: no va.
import { useEffect, useMemo, useState } from 'react';
import { hora, limpio, num, utc } from '../../liga.js';
import { dondeEstoy, nombreDe, nombreLiga, todasLasLigas, useCompetencias } from '../../competencias_datos.js';
import { Boton } from '../piezas.jsx';
import Acordar, { AcordarLink } from './ligas_acordar.jsx';
import { Car, Faq, Flechas, aPerfil, bajarA, cap, cierraEl as cierra, coma, diaDe, enPalabras, escenaLg, fondoH, ju, ordinal, pl, useFila } from './ligas_util.jsx';

const pct = (p) => Math.round((p || 0) * 100);
const GRAD = 'linear-gradient(90deg,rgba(3,3,4,.93) 0 38%,rgba(3,3,4,.35)),linear-gradient(0deg,#030304 1%,transparent 40%)';
const FAQ = [
  ['¿Tengo que inscribirme?', 'No. Tus batallas de siempre cuentan solas: mira quién te toca y búscalo en los eventos.'],
  ['¿Qué quiere decir «pronóstico»?', 'Que no se cruzaron antes del cierre, así que nadie rapeó. El pronóstico mira el nivel de cada uno y cómo llega, y lo votan tres jurados de verdad, sorteados, como suelen votar.'],
  ['¿Se puede arreglar un pronóstico?', 'No. Lo mismo da siempre el mismo resultado, y una jornada cerrada ya no cambia.'],
  ['¿Por qué no aparezco?', 'Entra quien compitió en al menos un evento en las dos semanas antes del lunes. En la Liga de 10 empiezas en Ascenso, el primer nivel.'],
  ['¿Qué es la Élite?', 'Los 10 mejores del Competitivo que están activos y tienen su tarjeta Competitiva. La disputan además de su grupo.'],
  ['¿Qué hace falta para cobrar?', 'Haber competido en al menos un evento mientras duraba.'],
  ['¿Cuántos niveles hay?', ''],
  ['¿Y si empatan en puntos?', 'Va primero el que tiene más PTB, los votos de jurado a favor. Después cuentan las victorias de verdad y el nivel.'],
];
// los premios chicos de la semana que son una lista: qué son, y cómo se lee cada renglón
// «Lo que puede venir»: formatos sin fecha, los de la maqueta
const QV = [['La Copa de las Banderas', 'Cada país arma un equipo de cinco: son cinco batallas y pasa el país que gane tres.'],
  ['Dos contra dos', 'Rapeas con tu dupla, se turnan los minutos y el jurado vota a la dupla entera.'],
  ['Pandillas', 'Cinco contra cinco: el que pierde sale, y gana la pandilla que se quede con gente.'],
  ['El choque de servidores', 'Cada servidor manda a sus tres mejores y la victoria la suma el servidor.'],
  ['El relevo', 'Equipos de tres: en cada batalla puedes pasarle el micrófono a un compañero una sola vez.']];
const NIVEL = { oro: 'Oro', plata: 'Plata', bronce: 'Bronce', ascenso: 'Ascenso' };
const MINIS = {
  batacazo: ['Ganarle a alguien que era favorito.', (N, f) => [f[0], 'a ' + N(f[1]) + ', con ' + pct(f[2]) + ' de 100']],
  maraton: ['El que compite en más eventos.', (N, f) => [f[0], pl(f[1], 'evento', 'eventos')]],
  trotamundos: ['El que compite en más servidores distintos.', (N, f) => [f[0], pl(f[1], 'servidor', 'servidores')]],
  podios: ['El que sube más veces al podio.', (N, f) => [f[0], pl(f[1], 'podio', 'podios')]],
  jurado: ['El que se lleva más votos de los jurados.', (N, f) => [f[0], pl(f[1], 'voto', 'votos')]],
  racha: ['Victorias seguidas en la semana.', (N, f) => [f[0], pl(f[1], 'seguida', 'seguidas')]],
};

/** Un cruce: los dos, quién ganó o la chance de cada uno, y si fue de verdad o por pronóstico */
function Cruce({ liga, C, m, yo }) {
  const [a, b, g, como, p] = m;
  const lado = (k, i) => (
    <span className={(g ? (g === k ? 'g' : 'p') : '') + (yo && k === yo ? ' soy' : '')}>
      <Car k={k} n={k ? nombreDe(liga, C, k) : ''} z={40} />
      <b>{k ? nombreDe(liga, C, k) : como === 'pase' ? 'Pasa solo' : 'Por definir'}</b>
      <em>{g ? (g === k ? 'Ganó' : '') : a && b && como === 'pend' ? pct(i ? 1 - p : p) + ' %' : ''}</em>
    </span>
  );
  return (
    <li>
      {lado(a, 0)}{lado(b, 1)}
      {g && como !== 'pase' ? <small className={como === 'real' ? 're' : ''}>{como === 'real' ? 'De verdad' : 'Pronóstico'}{m[6] ? ', en réplica' : ''}</small> : null}
    </li>
  );
}

/** Una de las ligas de 10: su tabla y su jornada */
function Grupo({ liga, C, g, yo }) {
  const L = C.ligas;
  const n = g.t.length;
  const elite = g.id === 'elite';
  const sube = !elite && g.nv !== 'oro', baja = !elite && g.nv !== 'ascenso' && n >= 6;
  const zona = (i) => (sube && i < 2 ? 'su' : baja && i >= n - 2 ? 'ba' : !sube && i < 3 ? 'su' : '');
  const conPtb = g.t.some((f) => f[4] != null);
  const jor = (g.j || []).find((j) => j.n === L.jornada) || (g.j || [])[0] || null;
  const P = ((C.premios && C.premios.m && C.premios.m.liga) || {})[elite ? 'elite' : g.nv];
  const cie = jor ? (L.cierres || [])[jor.n - 1] : '';
  const nJ = (L.cierres || []).length;
  return (
    <div className="lg-c2">
      <div>
        <table>
          <thead><tr><th scope="col"><span className="ocu">Puesto</span></th><th scope="col">Rapero</th><th scope="col"><abbr title="Batallas">Bat.</abbr></th><th scope="col"><abbr title="Ganadas">Gan.</abbr></th>
            {conPtb ? <th scope="col"><abbr title="Votos de jurado a favor">PTB</abbr></th> : null}<th scope="col">Puntos</th></tr></thead>
          <tbody>{g.t.map((f, i) => {
            const cuerpo = <><Car k={f[0]} n={nombreDe(liga, C, f[0])} z={44} /><span>{nombreDe(liga, C, f[0])}</span></>;
            return (
              <tr key={f[0]} className={(yo && f[0] === yo ? 'soy ' : '') + zona(i)}>
                <td className="gr">{i + 1}</td>
                <th scope="row">{liga.existe(f[0]) ? <a className="lg-fn" href={aPerfil(f[0])}>{cuerpo}</a> : <span className="lg-fn">{cuerpo}</span>}</th>
                <td>{f[1]}</td><td>{f[2]}</td>{conPtb ? <td>{f[4]}</td> : null}<td className="gr pt">{f[3]}</td>
              </tr>
            );
          })}</tbody>
        </table>
        <p className="nota">{elite ? 'Los 10 mejores del Competitivo. En verde, los tres que cobran.' : !sube ? 'Es el nivel más alto. En verde, los tres que cobran.' + (baja ? ' En negro, los dos que bajan.' : '')
          : 'En verde, los dos que suben' + (baja ? '; en negro, los dos que bajan' : '') + '. Cobran los tres primeros.'}{P && P.length ? ' Son ' + ju(P.map(num)) + ' Puntos de Tienda.' : ''}</p>
      </div>
      {jor ? (
        <div>
          <h3 className="gr">Jornada {jor.n}{nJ ? ' de ' + nJ : ''}</h3>
          <p>{cie ? 'Cierra el ' + cierra(liga, cie) + '. ' : ''}El número es la chance de cada uno.</p>
          <ol className="lg-cz">{jor.p.map((m, i) => <Cruce key={i} liga={liga} C={C} m={m} yo={yo} />)}</ol>
        </div>
      ) : null}
    </div>
  );
}

/** Una llave a eliminación (la Copa o la Rapid), una columna por ronda */
function Llave({ liga, C, r, yo }) {
  const i0 = r.r.length > 4 ? 1 : 0;
  const R = r.r.slice(i0);
  return (
    <>
      <div className="lg-br" tabIndex={0} role="group" aria-label={'Llave ' + r.id}>
        {R.map((rd) => (
          <div key={rd.r}><h3>{rd.r}{rd.hasta ? <small>{cap(cierra(liga, rd.hasta))}</small> : null}</h3>
            <ol>{rd.p.map((m, i) => <Cruce key={i} liga={liga} C={C} m={m} yo={yo} />)}</ol></div>
        ))}
      </div>
      {r.campeon ? <p className="nota"><b>Campeón: {nombreDe(liga, C, r.campeon)}.</b></p> : null}
      {i0 ? <details className="lg-ra"><summary>La ronda anterior</summary><ol className="lg-cz">{r.r[0].p.map((m, i) => <Cruce key={i} liga={liga} C={C} m={m} yo={yo} />)}</ol></details> : null}
    </>
  );
}

export default function Competencias({ liga, sub }) {
  const [otra, setOtra] = useState(0);
  const C = useCompetencias(otra);
  const yo = (liga.yo && liga.yo.k) || (typeof window !== 'undefined' && window.DC && window.DC.clave) || '';
  const donde = useMemo(() => dondeEstoy(C, yo), [C, yo]);
  const [cual, setCual] = useState('l');
  const [sel, setSel] = useState({ l: '', c: '', r: '' });
  const fGr = useFila(), fCo = useFila();
  useEffect(() => { if (sub === 'ligas') setCual('l'); }, [sub]);
  if (C === false) {
    return <section className="lg-no"><div className="an"><h1 className="gr">No pude traer las competencias</h1><p>Prueba de nuevo.</p><Boton onClick={() => setOtra((n) => n + 1)}>Reintentar</Boton></div></section>;
  }
  if (!C) return <section className="lg-no"><div className="an"><p className="lg-carga" role="status">Cargando</p></div></section>;
  if (!C.ligas) return <section className="lg-no"><div className="an"><h1 className="gr">Se están armando</h1><p>Las competencias de esta semana todavía no salieron. Vuelve en un rato.</p></div></section>;
  const L = C.ligas;
  const todas = todasLasLigas(C);
  const dl = donde && (donde.liga || donde.elite);
  const pend = (donde && donde.pend) || [];
  const mias = todas.filter((g) => yo && (g.t || []).some((f) => f[0] === yo));
  const M = (C.premios && C.premios.m) || {};
  const nJ = (L.cierres || []).length;
  const listas = { l: todas, c: C.copa || [], r: C.rapid || [] };
  const mio = { l: dl ? dl.g.id : '', c: donde && donde.copa ? donde.copa.r.id : '', r: donde && donde.rapid ? donde.rapid.r.id : '' };
  const elegido = (k) => listas[k].find((x) => x.id === (sel[k] || mio[k])) || listas[k][0] || null;
  const E = elegido(cual);
  const PZ = [
    ['l', String((todas[0] || { t: [] }).t.length || 10), 'La Liga de 10', 'Diez de tu nivel, todos contra todos. Los dos primeros suben.',
      M.liga && M.liga.elite ? (M.liga.ascenso ? num(M.liga.ascenso[0]) + ' para el campeón en el primer nivel, ' + num(M.liga.elite[0]) + ' en la Élite' : num(M.liga.elite[0]) + ' para el campeón de la Élite') : ''],
    ['c', String(((listas.c[0] || { r: [{ p: [] }] }).r[0].p.length * 2) || ''), 'La Copa', 'Una llave. Pierdes una y sales.',
      M.copa ? num(M.copa[0]) + ' para el campeón' + (M.copa[1] ? ', ' + num(M.copa[1]) + ' para el segundo' : '') : ''],
    ['r', String(((listas.r[0] || { r: [{ p: [] }] }).r[0].p.length * 2) || ''), 'La Rapid', 'Ocho de tu nivel. Tres batallas y eres campeón.', M.rapid ? num(M.rapid) + ' para el campeón' : ''],
  ].filter((p) => listas[p[0]].length);
  const nomOp = (k, x) => (k === 'l' ? nombreLiga(C, x) + (mias.includes(x) ? ', estás aquí' : '') : (k === 'c' ? 'Copa ' : 'Rapid ') + x.id + (x.id === mio[k] ? ', estás aquí' : ''));
  // la tabla está más arriba: sin llevarte, tocar un grupo no se notaba (31/12/2026)
  const irGrupo = (e, id) => { const raiz = e.currentTarget.getRootNode(); setCual('l'); setSel((s) => Object.assign({}, s, { l: id })); setTimeout(() => bajarA(raiz, 'cp'), 60); };
  const minis = (C.mini || []).filter((x) => (MINIS[x.id] && (x.t || []).length) || x.id === 'revancha');
  // los jurados con mejor nota, como hoy (la nota sale sólo con suficientes votos); a igual nota, el que más votó.
  // ⚠️ No por «votó como la mayoría»: quien vota solo coincide siempre, y la lista daba 100 de 100 a todos
  const jurados = Object.entries(C.jur || {}).filter(([, f]) => f && f.nota != null && f.v).sort((a, b) => b[1].nota - a[1].nota || b[1].v - a[1].v).slice(0, 4);
  const cobro = (C.premios && C.premios.u) || [];
  const N = (k) => nombreDe(liga, C, k);
  // «¿Cuántos niveles hay?»: contado de los grupos de esta temporada, con sus cierres
  const porNv = {};
  todas.forEach((g) => { if (g.id !== 'elite' && g.nv) porNv[g.nv] = (porNv[g.nv] || 0) + 1; });
  const dC = [...new Set((L.cierres || []).map((d) => diaDe(liga.diaClave(d)).split(' ')[0]))];
  const niveles = Object.keys(NIVEL).some((nv) => porNv[nv]) ? Object.keys(NIVEL).filter((nv) => porNv[nv]).map((nv) => NIVEL[nv] + ', ' + (porNv[nv] === 1 ? 'un grupo' : enPalabras(porNv[nv]) + ' grupos')).join('. ')
    + '. Cada uno tiene unos 10 raperos' + (nJ ? ' y ' + nJ + ' jornadas' + (dC.length && dC.length < 4 ? ', que cierran ' + ju(dC) + ' a las ' + hora(L.cierres[0]) : '') : '') + '.' : '';
  return (
    <>
      <section className="lg-h lg-hco" style={fondoH(escenaLg(liga, 'mercado'), GRAD)}>
        <div className="an">
          <div className="lg-tx">
            <h1 className="gr la">{dl ? 'Vas ' + ordinal(dl.pos) + ' en ' + (dl.g.id === 'elite' ? 'la Élite' : nombreLiga(C, dl.g)) : 'Entras solo, con rapear en un evento'}</h1>
            <p className="q">{dl ? 'Si te cruzas con tu rival uno contra uno en cualquier evento antes del cierre, vale esa batalla. Si no, se decide por pronóstico.'
              : 'La Liga de 10, la Copa y la Rapid se disputan solas con tus batallas de siempre.' + (C.activos ? ' Hoy compiten ' + num(C.activos) + '.' : '')}</p>
            <div className="ac"><Boton href="#/eventos">Ver eventos</Boton><a className="lk" href="#/competencias/como">Cómo funciona</a></div>
          </div>
          {pend.length ? (
            <div className="lg-du">
              <h2 className="gr">Te tocan esta jornada</h2>
              <ul>{pend.slice(0, 3).map(([et, cr, cie]) => {
                const p = pct(cr.p);
                return (
                  <li key={et}>
                    <p>{et.replace(/ · /g, ', ')}</p>
                    <div><Car k={yo} n={N(yo)} z={96} /><b className="gr">{p}<i>a</i>{100 - p}</b><Car k={cr.rival} n={N(cr.rival)} z={96} /></div>
                    <p className="n"><b>Tú</b><b>{N(cr.rival)}</b></p>
                    {cie ? <small>Cierra el {cierra(liga, cie)}</small> : null}
                    <AcordarLink />
                  </li>
                );
              })}</ul>
              <p>Los números son la chance de cada uno si se decide por pronóstico.</p>
            </div>
          ) : null}
        </div>
      </section>
      <Acordar liga={liga} />
      {PZ.length ? (
        <section className="lg-pu" aria-label="Las tres competencias">
          {PZ.map(([k, n, t, x, pr]) => (
            <button key={k} type="button" className={'p-' + k} aria-pressed={cual === k} onClick={() => setCual(k)}>
              <b className="gr">{n}</b><span><strong className="gr">{t}</strong>{x}{pr ? <small>{pr}</small> : null}</span>
            </button>
          ))}
        </section>
      ) : null}
      {E ? (
        <section className={'lg-cp p-' + cual} id="lgs-cp">
          <div className="an">
            <div className="lg-ph">
              <div><h2 className="gr">{(PZ.find((p) => p[0] === cual) || [])[2]}</h2>
                <p>{cual === 'l' ? pl(todas.length, 'grupo', 'grupos') + ' por nivel.' + (mias.length > 1 ? ' Estás en ' + enPalabras(mias.length) + ': ' + ju(mias.map((g) => (g.id === 'elite' ? 'la Élite' : nombreLiga(C, g)))) + '.'
                  : L.jornada ? ' Va la jornada ' + L.jornada + (nJ ? ' de ' + nJ : '') + '.' : '')
                  : pl(listas[cual].length, 'llave', 'llaves') + ' en marcha esta semana.' + (mio[cual] ? '' : yo ? ' En éstas no estás.' : '')}</p></div>
              {listas[cual].length > 1 ? (
                <label><span>{cual === 'l' ? 'Elige el grupo' : cual === 'c' ? 'Elige la copa' : 'Elige la rapid'}</span>
                  <select value={E.id} onChange={(e) => { const v = e.target.value; setSel((s) => Object.assign({}, s, { [cual]: v })); }}>
                    {listas[cual].map((x) => <option key={x.id} value={x.id}>{nomOp(cual, x)}</option>)}
                  </select>
                </label>
              ) : null}
            </div>
            {cual === 'l' ? <Grupo liga={liga} C={C} g={E} yo={yo} /> : <Llave liga={liga} C={C} r={E} yo={yo} />}
          </div>
        </section>
      ) : null}
      {nJ ? (
        <section className="lg-cj">
          <div className="an">
            <h2 className="gr">Las {enPalabras(nJ, true)} jornadas</h2>
            <ol>{L.cierres.map((d, i) => {
              const n = i + 1;
              return (
                <li key={d} className={n < L.jornada ? 'ya' : n === L.jornada ? 'va' : ''}>
                  <b className="gr">{n}</b><span>{cap(diaDe(liga.diaClave(d)).replace(/ de \S+$/, ''))}</span>
                  <small>{n < L.jornada ? 'Cerrada' : n === L.jornada ? 'Es esta' : n === nJ ? 'La última' : ''}</small>
                </li>
              );
            })}</ol>
            <div className="lg-cb"><h3 className="gr">El primero de cada grupo</h3><Flechas fila={fGr} que="Grupos" /></div>
          </div>
          <ul className="lg-ro" ref={fGr}>
            {todas.filter((g) => (g.t || []).length).map((g) => (
              <li key={g.id}><button type="button" onClick={(e) => irGrupo(e, g.id)}><Car k={g.t[0][0]} n={N(g.t[0][0])} z={72} />
                <span><small>{nombreLiga(C, g)}</small><b>{N(g.t[0][0])}</b><small>{g.t[0][3]} puntos</small></span></button></li>
            ))}
          </ul>
        </section>
      ) : null}
      {(C.equipo || []).length ? (
        <section className="lg-eq">
          <div className="an">
            <div>
              <h2 className="gr">El equipo de la semana</h2>
              <ol>{C.equipo.slice(0, 5).map((e, i) => <li key={e[0]}><Car k={e[0]} n={N(e[0])} z={i ? 160 : 236} /><b className="gr">{coma(Number(e[1]).toFixed(1))}</b><span>{N(e[0])}</span></li>)}</ol>
              <p className="nota">La nota va de 0 a 10 y sale de sus batallas de la semana.</p>
            </div>
            {jurados.length ? (
              <div>
                <h3 className="gr">Los jurados con mejor nota</h3>
                <ul className="lg-iv">{jurados.map(([k, f]) => (
                  <li key={k}><Car k={liga.existe(k) ? k : ''} n={f.n || N(k)} z={52} /><span><b>{liga.existe(k) ? N(k) : limpio(f.n || N(k)).replace(/^#\d+\s*\|\s*/, '') || N(k)}</b><small>Nota {coma(Number(f.nota).toFixed(1))} de 10, en {pl(f.v, 'voto', 'votos')}</small></span></li>
                ))}</ul>
              </div>
            ) : null}
          </div>
        </section>
      ) : null}
      {minis.length ? (
        <section className="lg-mi">
          <div className="an">
            <h2 className="gr">Además, {enPalabras(minis.length)} {minis.length === 1 ? 'premio' : 'premios'}{M.mini ? ' de ' + num(M.mini) : ''} por semana</h2>
            <ul>
              {minis.map((x) => (x.id === 'revancha' ? (
                <li key={x.id}><h3 className="gr">{x.nombre}</h3><p>Ganarle a alguien que te había ganado.</p>
                  <p className="g"><b className="gr">{x.pendientes || 0}</b> {x.pendientes === 1 ? 'revancha pendiente' : 'revanchas pendientes'} esta semana.{(x.hechas || []).length ? ' Ya la cobraron: ' + ju(x.hechas.slice(0, 3).map(([a, b]) => N(a) + ' a ' + N(b))) + '.' : ' Nadie la cobró todavía.'}</p></li>
              ) : (
                <li key={x.id}><h3 className="gr">{x.nombre}</h3><p>{MINIS[x.id][0]}</p>
                  <ol>{x.t.slice(0, 3).map((f, i) => { const [k, d] = MINIS[x.id][1](N, f); return <li key={i}><Car k={k} n={N(k)} z={44} /><span><b>{N(k)}</b><small>{d}</small></span></li>; })}</ol></li>
              )))}
            </ul>
            {(C.proxima || []).length ? <p className="nota">Los de la semana que viene: {ju(C.proxima.map((p) => p[2]))}.</p> : null}
          </div>
        </section>
      ) : null}
      <section className="lg-qv">
        <div className="an">
          <div className="cb"><h2 className="gr">Lo que puede venir</h2><p>Todavía sin fecha.</p></div>
          <ul>{QV.map((q, i) => <li key={q[0]} className={'q' + i}><div><h3 className="gr">{q[0]}</h3><p>{q[1]}</p></div></li>)}</ul>
        </div>
      </section>
      {cobro.length ? (
        <section className="lg-co pb">
          <div className="an lg-cb"><div><h2 className="gr">Ya cobraron</h2><p>Puntos de Tienda del último cierre.</p></div><Flechas fila={fCo} que="Los que cobraron" /></div>
          <ul className="lg-ro" ref={fCo}>
            {cobro.map(([k, m, por]) => <li key={k + por}><Car k={k} n={N(k)} z={120} /><b className="gr">{num(m)}</b><span>{N(k)}</span><small>{String(por || '').replace(/ · /g, ', ')}</small></li>)}
          </ul>
        </section>
      ) : null}
      <div id="lgs-como" className="lg-i-como"><Faq titulo="Lo que hay que saber" L={FAQ.map((q) => (q[1] ? q : [q[0], niveles])).filter((q) => q[1])} /></div>
    </>
  );
}
