// La página de un país (`#/pais/<cc>`), calcada de la maqueta: su bandera de fondo con tres tarjetas, los que mandan, contra
// qué países ganó y perdió, lo último de su gente y sus crews. El CSS es `pais_maq.css`, bajo `.su`.
// Los números: `liga.d.paises` (el puesto y los puntos), la tabla (200) y los duelos de `/api/perfiles`.
import { useMemo, useState } from 'react';
import { useAlVolver } from '../altura.js';
import { usarCss } from '../../css.js';
import maq from './pais_maq.css?inline';
import { MESES, PAIS as NOMBRES, limpio, num, srcLogo } from '../../liga.js';
import { usePerfilesLiga } from './eventos_util.jsx';

// los de la Liga, con su nombre entero
const PAIS = Object.assign({}, NOMBRES, { do: 'República Dominicana' });
['ae', 'br', 'no'].forEach((c) => delete PAIS[c]);
const OR = [['pts', 'Puntos'], ['ovr', 'Tarjeta de Temporada'], ['ev', 'Eventos']];
const dec = (n) => String(n).replace('.', ',');
const corto = (n) => (n >= 1e6 ? dec((n / 1e6).toFixed(1)) + ' M' : n >= 1000 ? num(Math.round(n / 1000)) + ' mil' : num(n || 0));
const dia = (s) => { const [, m, d] = String(s).split('-'); return Number(d) + ' de ' + MESES[m - 1]; };
const FUE = { Campeón: 'Campeonato', Cuarto: 'Cuarto puesto', Tercero: 'Tercer puesto', Tercer: 'Tercer puesto', Subcampeón: 'Segundo puesto' };
const ban = (c) => '/banderas/g/' + c + '.webp';
const cual = (f) => ['pais', 'competitivo', 'temporada', 'servidor'].find((c) => (f.c || []).includes(c));

/** Los que mandan: la tabla, que se ordena tocando su columna, o repartidos por servidor */
function Mandan({ liga, gente, nom, ir }) {
  const [tb, setTb] = useState('r');
  const [or, setOr] = useState('pts');
  const [todos, setTodos] = useAlVolver('pa-todos', false);
  const g = useMemo(() => [...gente].sort((a, b) => (b[or] || 0) - (a[or] || 0)), [gente, or]);
  const logo = (s) => srcLogo((liga.svs[s] || {}).logo);
  const nomSv = (s) => (liga.svs[s] || {}).nombre || s;
  const menos = (e) => {
    // al volver a los primeros, el botón se queda donde lo tocaste
    const b = e.currentTarget, y = b.getBoundingClientRect().top;
    setTodos(!todos);
    if (todos) requestAnimationFrame(() => window.scrollBy({ top: b.getBoundingClientRect().top - y, behavior: 'instant' }));
  };
  const porSv = useMemo(() => {
    const m = new Map();
    gente.forEach((f) => { if (f.sv) { if (!m.has(f.sv)) m.set(f.sv, []); m.get(f.sv).push(f); } });
    return [...m.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, 9);
  }, [gente]);
  return (
    <section className="su-b su-s"><div className="an">
      <div className="su-tt"><h2 className="gr">Los que mandan</h2>
        {gente.length > 4 ? <div className="pa-ta" role="group" aria-label="Cómo verlos"><button type="button" aria-pressed={tb === 'r'} onClick={() => setTb('r')}>Uno por uno</button><button type="button" aria-pressed={tb === 's'} onClick={() => setTb('s')}>Por servidor</button></div> : null}</div>
      <div>{tb === 's' ? (
        <div className="pa-sv">{porSv.map(([s, L]) => (
          <div key={s}><img src={logo(s)} alt="" loading="lazy" /><b>{nomSv(s)}</b><span>{L.slice(0, 3).map((f) => limpio(f.n)).join(', ')}{L.length > 3 ? ' y más' : ''}</span></div>
        ))}</div>
      ) : (
        <>
          <select className="su-sel pa-or" aria-label="Ordenar" value={or} onChange={(e) => setOr(e.target.value)}>{OR.map((x) => <option key={x[0]} value={x[0]}>Por {x[1].toLowerCase()}</option>)}</select>
          <table className="pa-t">
            <thead><tr><th scope="col"><span className="ocu">Puesto</span></th><th scope="col">Rapero</th><th scope="col" className="oc">En la Liga</th>
              {OR.map((x) => <th key={x[0]} scope="col" className={x[0] !== or ? 'oc' : undefined}><button type="button" aria-pressed={x[0] === or} onClick={() => setOr(x[0])}>{x[1]}</button></th>)}</tr></thead>
            <tbody>{(todos ? g : g.slice(0, 8)).map((f, i) => (
              <tr key={f.k}><td className="gr">{i + 1}</td>
                <td><button type="button" className="no" onClick={() => ir('r/' + encodeURIComponent(f.k))}>{f.sv ? <img src={logo(f.sv)} alt={nomSv(f.sv)} loading="lazy" /> : null}{limpio(f.n)}</button></td>
                <td className="oc">{f.pos ? f.pos + 'º' : 'Sin puesto'}</td>
                {OR.map((x) => <td key={x[0]} className={'gr ca' + (x[0] !== or ? ' oc' : '')}>{x[0] === 'pts' ? corto(f.pts) : f[x[0]] || 0}</td>)}</tr>
            ))}</tbody>
          </table>
          {g.length > 8 ? <div className="pa-tf"><button type="button" className="bt n k" onClick={menos}>{todos ? 'Ver sólo los primeros' : 'Ver más raperos'}</button><button type="button" className="lk" onClick={() => ir('ranking')} aria-label={'Ver el Ranking completo, con los demás de ' + nom}>Ver el Ranking completo</button></div> : null}
        </>
      )}</div>
    </div></section>
  );
}

const angosto = () => typeof matchMedia === 'function' && matchMedia('(max-width:740px)').matches;

export default function Pais({ liga, cc, ir }) {
  usarCss('n-pais', maq);
  const c = String(cc || '').toLowerCase();
  const D = usePerfilesLiga();
  const [ok, setOk] = useState('');
  const nom = PAIS[c] || c.toUpperCase();
  const ps = useMemo(() => (liga.d.paises || []).filter((p) => p.n), [liga]);
  const i = ps.findIndex((p) => String(p.cc).toLowerCase() === c);
  const p = i >= 0 ? ps[i] : null;
  const gente = useMemo(() => (liga.d.tabla || []).filter((f) => String(f.cc).toLowerCase() === c).sort((a, b) => (b.pts || 0) - (a.pts || 0)), [liga, c]);
  // batallas entre países: las de su gente contra alguien de la tabla que es de otro lado
  const X = useMemo(() => {
    const m = {};
    const P = (D && D.p) || {};
    gente.forEach((f) => ((P[f.k] || {}).du || []).forEach((d) => {
      const r = liga.fila(d[1]);
      const o = r && String(r.cc || '').toLowerCase();
      if (!o || o === c || !PAIS[o]) return;
      if (!m[o]) m[o] = [o, 0, 0];
      m[o][d[2] ? 1 : 2] += 1;
    }));
    return Object.values(m).sort((a, b) => b[1] + b[2] - a[1] - a[2]);
  }, [D, gente, liga, c]);
  const U = useMemo(() => gente.filter((f) => f.ult && /^(Camp|Subc|Semi|Cuarto$|Terc)/.test(f.ult[1])).sort((a, b) => (b.ult[0] < a.ult[0] ? -1 : 1)).slice(0, 6), [gente]);
  const crews = useMemo(() => (liga.d.crews || []).map((w) => [w, (w.gente || []).map((x) => liga.fila(x)).filter((f) => f && String(f.cc).toLowerCase() === c)]).filter((w) => w[1].length > 1).sort((a, b) => b[1].length - a[1].length).slice(0, 3), [liga, c]);
  const K = gente.filter((f) => (f.c || []).includes('pais') && f.fo !== 0).slice(0, 3);
  gente.forEach((f) => { if (K.length < 3 && !K.includes(f) && f.fo !== 0 && cual(f)) K.push(f); });
  // en el orden del ranking de países, y al final los que todavía no tienen puntos
  const otros = ps.map((x) => String(x.cc).toLowerCase()).filter((x) => PAIS[x]);
  Object.keys(PAIS).forEach((x) => { if (!otros.includes(x)) otros.push(x); });
  const manda = gente[0];
  const comparte = () => {
    const url = location.origin + '/freestyle-rap/pais/' + c;
    if (navigator.share) { navigator.share({ title: nom + ' en Under Legends', url }).catch(() => {}); return; }
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => { setOk('Enlace copiado'); setTimeout(() => setOk(''), 2500); }).catch(() => {});
  };
  const cruce = ([o, a, b]) => <div key={o}><img className="su-fl" src={ban(o)} alt="" width="33" height="22" /><span><b className="gr">{PAIS[o]}</b><small>{a === b ? 'Van parejos' : a > b ? 'Gana ' + nom : 'Gana ' + PAIS[o]}</small></span><b className={'gr rs' + (a > b ? ' g' : '')}>{a} a {b}</b></div>;
  const ultimo = (f) => <li key={f.k}><b className="gr">{limpio(f.n)}</b><span>{FUE[f.ult[1]] || f.ult[1]}, el {dia(f.ult[0])}</span></li>;
  // ⚔️ lo que la página de hoy ya decía de cada país: los dos seguidos que están más cerca, y quién se movió desde el lunes
  const pel = gente.length >= 5 ? gente.filter((f) => f.pos && !f.fc).sort((a, b) => a.pos - b.pos).slice(0, 30).map((f, j, L) => (j ? [[L[j - 1], j], [f, j + 1], Math.abs((L[j - 1].ovr || 0) - (f.ovr || 0)), Math.abs((L[j - 1].pts || 0) - (f.pts || 0))] : null)).filter(Boolean).sort((a, b) => a[2] - b[2] || a[3] - b[3])[0] : null;
  const mv = gente.filter((f) => f.mv && f.pos), movs = mv.filter((f) => f.mv > 0).sort((a, b) => b.mv - a.mv || a.pos - b.pos).slice(0, 2).concat(mv.filter((f) => f.mv < 0).sort((a, b) => a.mv - b.mv || a.pos - b.pos).slice(0, 1));
  const pocos = gente.length < 6 && (X.length || U.length);
  return (
    <main className="su">
      <section className="pa" aria-labelledby="pat">
        <img className="fo" src={liga.d.r2 ? liga.d.r2 + '/web/bg-' + c + '.webp' : ban(c)} alt="" onError={(e) => { if (!e.currentTarget.src.endsWith(ban(c))) e.currentTarget.src = ban(c); }} />
        <div className="an">
          <div><h1 className={'gr' + (nom.length > 10 ? ' la' : '')} id="pat">{nom}</h1>
            {manda ? (
              <div className="pa-n">{p ? <span><b className="gr">{i + 1 + 'º'}</b>entre los países</span> : null}<span><b className="gr">{corto(p ? p.pts : gente.reduce((a, f) => a + (f.pts || 0), 0))}</b>puntos de su gente</span><span><b className="gr">{limpio(manda.n)}</b>es quien manda</span></div>
            ) : <p>{p ? 'Tiene gente compitiendo, pero todavía nadie entre los 200 mejores. ' : ''}Ese lugar está libre.</p>}
            <div className="ax-b">{manda ? <button type="button" className="bt" onClick={comparte}>{ok || 'Compartir'}</button> : <button type="button" className="bt" onClick={() => ir('eventos')}>Ver los eventos de hoy</button>}
              <button type="button" className="lk" onClick={() => ir('plazas')}>Plazas de {nom}</button></div></div>
          <div className="pa-c">{K.length ? K.map((f) => <img key={f.k} src={liga.cartaUrl(f.k, cual(f))} alt={'Tarjeta de ' + limpio(f.n)} />) : <img src={liga.d.r2 + '/web/tj-sin.webp'} alt="" />}</div>
        </div>
      </section>
      {gente.length > 1 ? <Mandan key={c} liga={liga} gente={gente} nom={nom} ir={ir} /> : (
        <section className="su-am su-s"><div className="an pa-so"><h2 className="gr">{manda ? limpio(manda.n) + ' no tiene contra quién' : 'El primero puedes ser tú'}</h2>
          <div><p>{manda ? 'La tarjeta de País pide tres cruces contra gente de tu mismo país. Hace falta alguien más de ' + nom + ': si conoces a alguien que rapee, invítalo.' : 'Los 200 mejores salen del Ranking, y se entra compitiendo. En cuanto alguien de ' + nom + ' llegue, su tarjeta sale aquí arriba.'}</p>
            <div className="ax-b"><button type="button" className="bt n k" onClick={() => ir('invitar')}>Invitar a alguien</button><button type="button" className="lk" onClick={() => ir('tarjetas/pais')}>Cómo se gana la tarjeta de País</button></div></div></div></section>
      )}
      {pocos ? (
        <section className="su-n su-s"><div className="an pa-2" style={X.length && U.length ? undefined : { gridTemplateColumns: 'minmax(0,1fr)' }}>
          {X.length ? <div><h2 className="gr">Contra otros países</h2><div className="pa-x">{X.slice(0, 3).map(cruce)}</div></div> : null}
          {U.length ? <div><h2 className="gr">Lo último de su gente</h2><ul className="pa-u">{U.slice(0, 3).map(ultimo)}</ul></div> : null}</div></section>
      ) : X.length ? (
        <section className="su-n su-s"><div className="an"><div className="su-tt"><div><h2 className="gr">{nom} contra…</h2><p>Batallas ganadas de un lado y del otro, entre los 200 mejores.</p></div></div><div className="pa-x">{X.slice(0, 6).map(cruce)}</div></div></section>
      ) : null}
      {!pocos && U.length ? (
        <section className={(gente.length > 1 ? 'su-am' : 'su-b') + ' su-s'}><div className="an"><div className="su-tt"><h2 className="gr">Lo último de su gente</h2><button type="button" className="lk" onClick={() => ir('eventos')}>Ver los eventos</button></div><ul className="pa-u">{U.map(ultimo)}</ul></div></section>
      ) : null}
      {pel || movs.length ? (
        <section className="su-n su-s"><div className="an pa-2" style={pel && movs.length ? undefined : { gridTemplateColumns: 'minmax(0,1fr)' }}>
          {pel ? <div><h2 className="gr">La pelea más cerrada</h2><ul className="pa-u" style={movs.length || angosto() ? undefined : { gridTemplateColumns: 'repeat(2,minmax(0,1fr))' }}>{pel.slice(0, 2).map(([f, j]) => <li key={f.k}><b className="gr">{limpio(f.n)}</b><span>{j + 'º'} de {nom}, con {f.ovr} de OVR y {num(f.pts || 0)} puntos</span></li>)}</ul><p className="pa-pe" style={{ marginTop: 18, fontSize: 19, fontWeight: 700 }}>{pel[2] ? 'Los separan ' + pel[2] + ' de OVR.' : pel[3] ? 'Tienen el mismo OVR: los separan ' + num(pel[3]) + ' puntos.' : 'Van iguales en todo.'}</p></div> : null}
          {movs.length ? <div><h2 className="gr">Se movieron</h2><ul className="pa-u">{movs.map((f) => <li key={f.k}><b className="gr">{limpio(f.n)}</b><span>{f.mv > 0 ? 'Subió ' : 'Bajó '}{Math.abs(f.mv)} {Math.abs(f.mv) === 1 ? 'puesto' : 'puestos'} desde el lunes. Va {f.pos + 'º'}</span></li>)}</ul></div> : null}</div></section>
      ) : null}
      {crews.length ? (
        <section className="su-vd su-s"><div className="an"><div className="su-tt"><h2 className="gr">Sus crews</h2><button type="button" className="lk" onClick={() => ir('crews')}>Ver todas</button></div>
          <ul className="pa-u">{crews.map(([w, L]) => <li key={w.clave || w.crew}><b className="gr">{limpio(w.crew)}</b><span>{L.slice(0, 4).map((f) => limpio(f.n)).join(', ')}</span></li>)}</ul></div></section>
      ) : null}
      <section className="su-n su-s pa-o" aria-labelledby="pao"><div className="an"><h2 className="gr" id="pao">Mira otro país</h2>
        <div className="pa-ol">{otros.map((x) => <button key={x} type="button" aria-pressed={x === c} onClick={() => { ir('pais/' + x); window.scrollTo(0, 0); }}><img src={ban(x)} alt="" loading="lazy" />{PAIS[x]}</button>)}</div></div></section>
    </main>
  );
}
