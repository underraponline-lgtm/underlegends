// 🌎 UN FAMOSO DEL RANKING GLOBAL (`#/global/<persona>`) Y UNA COMPETENCIA GRANDE (`#/competencia/<id>`: FMS, Red Bull,
// God Level), con el dibujo nuevo. Son las vistas «g-…» y «co-…» de la maqueta de perfiles, en el mismo orden y con las
// mismas clases; el CSS es `entidad_maq.css` (lo escribe el generador). Los datos son los de hoy: `/global.json` y
// `/global_historia.json`, por global_datos.js. Las cuentas salen de perfil_global.jsx, que no las exporta.
// ⚠️ Los de la Liga tienen su perfil de la Liga: quien llegue aquí con uno de ellos, va a `#/r/<clave>`.
// ⚠️ No es la competencia entera: es lo que sabemos de los que están en el Ranking Global, y la página lo dice.
import { useEffect, useMemo, useState } from 'react';
import { usarCss } from '../../css.js';
import maq from './entidad_maq.css?inline';
import css from './entidad.css?inline';
import { Boton, Vacio, useLiga } from '../piezas.jsx';
import { MESES, capital, limpio, num, quienMira } from '../../liga.js';
import { enlace, nombrePais } from '../../piezas.jsx';
import { bajarGlobal, bajarHistoria, globalListo, historiaLista, indiceCompetencias, slugComp, urlLogo } from '../../global_datos.js';
import { useSigoGlobal } from '../../sigo_global.js';
import { Ban, Compartir, Filtro, Ico, Nomb, Paginas, Sigue, bajar } from './entidad_util.jsx';
import { AltoFijo, enPaginas, lasLargas } from '../alto.jsx';

const W = typeof window !== 'undefined' ? window : {};
const pl = (n, a, b) => num(n) + ' ' + (n === 1 ? a : b);
const dec = (x) => (Math.round((Number(x) || 0) * 10) / 10).toLocaleString('es-AR', { maximumFractionDigits: 1 });
const lim = (s) => String(s || '').replace(/ · /g, ', ');
const DS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const fch = (x) => { const [, m, d] = String(x || '').slice(0, 10).split('-'); return m && d ? Number(d) + ' de ' + MESES[Number(m) - 1] : ''; };
// el nombre como lo escribe cada uno («TATA», «GARZA MF»): sólo se arregla el que está todo en minúsculas
export const nombreG = (g) => { const t = limpio(g.n) || g.n; return t === t.toLowerCase() ? capital(t) : t; };
const evTx = (s) => { const t = limpio(s); return !t || /^\(?\s*sin t[ií]tulo\s*\)?$/i.test(t) ? 'Evento sin nombre' : t.replace(/\(\s*[^)]*HOY\s*\)/i, '').replace(/\s{2,}/g, ' ').trim(); };
const sinAnio = (s) => lim(evTx(s).replace(/ 20\d\d(\/\d\d)?/, '').replace('Red Bull Batalla', 'Red Bull').replace('Combate Mortal Freestyle Internacional', 'Combate Mortal'));

/** Lo que piden las dos páginas: la tabla, la carrera de cada uno y las competencias. `[X, H, mal]` */
function useDatos() {
  const [D, setD] = useState(globalListo);
  const [H, setH] = useState(historiaLista);
  const [mal, setMal] = useState(false);
  useEffect(() => {
    let vivo = true;
    if (!D) bajarGlobal().then((d) => { if (vivo) setD(d); }, () => { if (vivo) setMal(true); });
    if (!H) bajarHistoria().then((d) => { if (vivo) setH(d || {}); }, () => { if (vivo) setH({}); });
    return () => { vivo = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const X = useMemo(() => {
    if (!D) return null;
    const G = (D.g || []).map((g, i) => ({ ...g, i, pos: g.p > 0 ? i + 1 : 0, b: (g.b || []).slice().sort((a, b) => b[4] - a[4]), t: g.t || [] }));
    return { D, G, ev: D.ev || [], cs: D.cs || [], porK: new Map(G.map((g) => [g.k, g])), tot: G.filter((g) => g.pos).length };
  }, [D]);
  return [X, H, mal];
}
/** Tu puesto en el Ranking Global, si estás */
function miPuesto(liga, X) {
  const yo = liga.yo;
  if (!yo || !X) return 0;
  const g = X.G.find((x) => x.pos && (x.lg || x.esc === 'liga') && (() => { const q = liga.quien(x.n, x.lg); return q && q.k === yo.k; })());
  return g ? g.pos : 0;
}

const Sil = ({ c = '' }) => (
  <span className={'px-si2 ' + c}><svg viewBox="0 0 100 100" role="img" aria-label="Todavía sin foto"><path fill="#0a0a0d" d="M50 17c12 0 20 9 20 21 0 10-4 18-10 22v6c13 3 27 9 31 34H9c4-25 18-31 31-34v-6c-6-4-10-12-10-22 0-12 8-21 20-21z" /></svg></span>
);
const Img = ({ src, alt = '', sino = null, ...r }) => { const [mal, setMal] = useState(''); return src && mal !== src ? <img src={src} alt={alt} loading="lazy" onError={() => setMal(src)} {...r} /> : sino; };
/** La cara de alguien del Global: la redonda, o la silueta */
/** Su foto: la del Ranking Global o, si es de la Liga, la de la Liga (que respeta «ocultar mi foto») */
const fotoG = (liga, g) => { if (!g) return ''; if (g.ft || g.fr) return g.ft || g.fr; const q = liga && (g.lg || g.esc === 'liga') ? liga.quien(g.n, g.lg) : null; return q ? liga.avUrl(q.k, 256) || '' : ''; };
function CaraG({ g, c = '' }) { const liga = useLiga(); return <Img className={'px-a ' + c} src={fotoG(liga, g)} sino={<Sil c={'px-a ' + c} />} />; }
// los logos que traen su propio fondo de color: llenan el círculo (los demás van sobre blanco). Medido el 28/12/2026
const LLENO = new Set('13d82cf9 14957ddb 1e935223 21f82617 2ca50f31 3e78cc66 40849959 482e32ec 4b292bd6 57f07356 5de50a76 6ed85709 6fe9461c 724f0e65 7c72c870 9723920f 9b49ba31 9e2990b9 a1011eeb a9534cf8 b545205d b9308816 bf26757a c7cd287c f26f710b f98587b2 feac3ec9 ff51afab'.split(' '));
const Logo = ({ H, n, c = '' }) => {
  const u = urlLogo(H, n);
  return <span className={'px-lc ' + (LLENO.has(((H.logos || {})[n] || '').slice(0, 8)) ? 'op ' : '') + c}><Img src={u} sino={<b className="gr">{String(n).split(/\s+/).map((w) => w[0]).join('').slice(0, 3).toUpperCase()}</b>} /></span>;
};
/** Un video de YouTube, con su miniatura */
const Vid = ({ v, t, s, corto, hueco }) => (
  <a className="px-v" href={'https://www.youtube.com/' + (corto ? 'shorts/' : 'watch?v=') + encodeURIComponent(v)} target="_blank" rel="noopener noreferrer">
    <span className="px-vi">{hueco ? <span style={{ display: 'block', aspectRatio: '16 / 9' }} /> : <img src={'https://i.ytimg.com/vi/' + encodeURIComponent(v) + '/mqdefault.jpg'} alt="" loading="lazy" width="480" height="270" />}
      <i><Ico k="play" t={30} /></i></span>
    <b>{lim(t)}</b>{s ? <small>{s}</small> : null}
  </a>
);
/** «¿Falta alguien? Avísanos»: el mismo reporte de la página */
function Falta({ de, texto = 'Avísanos' }) {
  const [abre, setAbre] = useState(false), [t, setT] = useState(''), [est, setEst] = useState('');
  const mandar = async (e) => {
    e.preventDefault();
    if (t.trim().length < 4) return;
    if (!W.conCuenta || !quienMira().dc) { W.iniciarSesion && W.iniciarSesion(); return; }
    setEst('Mandando…');
    const j = await W.conCuenta('/api/avisos/reportar', { llave: 'pagina:' + de, que: 'pagina', texto: 'Dato que falta: ' + t.trim() }).catch(() => null);
    setEst(j && j.status === 200 ? 'Gracias. Lo revisamos.' : 'No se pudo mandar. Prueba de nuevo.');
    if (j && j.status === 200) setT('');
  };
  if (!abre) return <button type="button" className="lk" onClick={() => setAbre(true)}>{texto}</button>;
  return (
    <form className="px-falta" onSubmit={mandar}>
      <label className="ocu" htmlFor="pfgfa">¿Qué falta?</label>
      <input id="pfgfa" value={t} maxLength={300} autoComplete="off" autoFocus placeholder="Quién ganó y qué año" onChange={(e) => setT(e.target.value)} />
      <button type="submit">Mandar</button><button type="button" className="lk" onClick={() => setAbre(false)}>Cerrar</button>
      <span role="status">{est}</span>
    </form>
  );
}
/** El cierre de las dos páginas: tu puesto */
function YTu({ liga, X, ir, tambien }) {
  const p = miPuesto(liga, X);
  return (
    <section className="px-gy" aria-label="¿Y tú?"><div className="an"><div className="px-yo">
      <h2 className="gr">{p ? 'Tú vas ' + p + '.º de ' + num(X.tot) : 'Tú también puedes estar aquí'}</h2>
      <p>{p ? tambien[0] : tambien[1]}</p>
      {quienMira().dc ? <Boton onClick={() => ir('ranking/global')}>{p ? 'Ver mi puesto' : 'Ver el Ranking'}</Boton> : <Boton onClick={() => W.iniciarSesion && W.iniciarSesion()}>Entrar</Boton>}
    </div></div></section>
  );
}
const irG = (X, ir, k) => { const g = X.porK.get(k); if (!g) return; ir(g.esc === 'liga' && g.lg ? 'r/' + encodeURIComponent(g.lg) : 'global/' + encodeURIComponent(k)); };

/* ───────── un famoso ───────── */
const COMUN = new Set(['antes', 'once', 'stick', 'flash', 'nano', 'punch', 'aries', 'garza', 'horus', '99']);
const ESC = { pro: 'Profesional', under: 'Under', plaza: 'Rapero de plaza', liga: 'La Liga' };
/** Por qué está: «Está en la FMS Argentina y es campeón nacional de Red Bull 2026/27. En 2027 va a la Internacional.» */
function porQue(g) {
  const L = [], fin = [];
  (g.por || []).forEach((s) => {
    if (/^FMS Internacional/.test(s)) L.push('compitió en la FMS Internacional 2026');
    else if (/^Red Bull Batalla Final Internacional/.test(s)) L.push('compitió en la Final Internacional de Red Bull 2026');
    else if (/^Campeón nacional de Red Bull/.test(s)) { L.push('es campeón nacional de Red Bull ' + ((/20\d\d\/\d\d/.exec(s) || [''])[0])); if (/Internacional 20(\d\d)/.test(s)) fin.push('En ' + /Internacional (20\d\d)/.exec(s)[1] + ' va a la Internacional.'); }
    else if (/^FMS /.test(s)) L.push('está en la ' + s.replace(/ 20\d\d.*$/, ''));
  });
  if (!L.length) return '';
  const t = L.slice(0, 2).join(' y ');
  return t.charAt(0).toUpperCase() + t.slice(1).trim() + '.' + (fin.length ? ' ' + fin[0] : '');
}
const comps = (h) => {
  const o = {};
  h.t.forEach((t) => {
    const c = t[1].replace(/ (Argentina|Internacional|México|Chile|España|Colombia|Perú)$/, '').replace(/ 5 vidas$/, '').replace(/ All Stars.*$/, '');
    (o[c] = o[c] || [0, 0, 0])[t[0] - 1] += 1;
  });
  const L = Object.entries(o).sort((a, b) => b[1][0] * 9 + b[1][1] * 3 + b[1][2] - a[1][0] * 9 - a[1][1] * 3 - a[1][2]);
  const q = L.slice(6);
  return L.slice(0, 6).concat(q.length ? [['Otros torneos', q.reduce((a, x) => a.map((v, i) => v + x[1][i]), [0, 0, 0])]] : []);
};
function Titulos({ h, C, ir }) {
  const [f, setF] = useState(0), [p, setP] = useState(0);
  const A = h.t.filter((t) => !f || t[0] === f), n = 6, t = Math.ceil(A.length / n);
  const hay = [[0, 'Todos'], [1, 'Campeón'], [2, 'Segundo'], [3, 'Tercero']].filter(([k]) => !k || h.t.some((x) => x[0] === k));
  const fila = (x, i) => (
    <li key={i}><b className={'gr ' + 'opb'[x[0] - 1]}>{x[0]}.º</b><span>
      {C && C[slugComp(x[1])] ? <button type="button" className="px-lc2" onClick={() => ir('competencia/' + slugComp(x[1]))}>{x[1]}</button> : <strong>{x[1]}</strong>}
      {[x[2], x[3]].filter(Boolean).join(', ')}{x[4] ? <>. <u>Por confirmar</u></> : null}</span></li>
  );
  // filtrar o pasar de página no mueve lo de abajo: guarda el alto de la página más larga
  const largas = lasLargas(hay.flatMap(([k]) => enPaginas(h.t.filter((x) => !k || x[0] === k), n)), (x) => [x[1], x[2], x[3], x[4] ? 'Por confirmar' : ''].join(', ').length);
  return (
    <section className="px-gz" id="px-gz" aria-label="Sus títulos"><div className="an">
      <div className="px-tt"><h2 className="gr">Sus títulos</h2><p>Los datos son de Freestylestats</p></div>
      <div className="px-gw">
        <ul className="px-cs"><li className="h"><b>Torneo</b><span>1.º</span><span>2.º</span><span>3.º</span></li>
          {comps(h).map(([c, m]) => <li key={c}><b>{c}</b><span className="o">{m[0] || ''}</span><span className="p">{m[1] || ''}</span><span className="b">{m[2] || ''}</span></li>)}</ul>
        <div>
          {hay.length > 2 ? <Filtro L={hay} on={f} poner={(k) => { setF(k); setP(0); }} /> : null}
          <AltoFijo justo como="ol" className="px-gl" otras={largas.map((L) => L.map(fila))}>{A.slice(p * n, p * n + n).map(fila)}</AltoFijo>
          <Paginas p={p} t={t} ir={setP} guarda={h.t.length > n} />
        </div>
      </div>
    </div></section>
  );
}
function Famoso({ liga, id, ir }) {
  const [X, H, mal] = useDatos();
  const [sigo, seguir] = useSigoGlobal();
  const [ver, setVer] = useState('h'), [copio, setCopio] = useState(false);
  let k = id;
  try { k = decodeURIComponent(id); } catch (e) { /* tal cual */ }
  const g = X ? X.porK.get(k) || X.G.find((x) => x.k.toLowerCase() === String(k).toLowerCase()) || null : null;
  const deLiga = g && g.lg ? liga.quien(g.n, g.lg) : null;
  useEffect(() => { if (deLiga && deLiga.k) location.replace('#/r/' + encodeURIComponent(deLiga.k)); }, [deLiga && deLiga.k]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setVer('h'); }, [k]);
  useEffect(() => { if (g) document.title = nombreG(g) + ' · Ranking Global'; }, [g]);
  const C = useMemo(() => (X && H ? indiceCompetencias(H, X.D) : null), [X, H]);
  if (mal) return <Nada titulo="No pude cargarlo" texto="Revisa tu conexión y prueba de nuevo." boton={{ texto: 'Reintentar', onClick: () => location.reload() }} />;
  if (!X || !H) return <div className="pfx"><section className="px-h px-hg2" aria-busy="true" style={{ minHeight: '70vh' }} /></div>;
  if (!g) return <Nada titulo="No está en el Ranking Global" texto="Búscalo por su nombre en el Ranking." boton={{ texto: 'Ver el Ranking', onClick: () => ir('ranking/global') }} />;
  const n = nombreG(g), h0 = (H.p || {})[g.k] || null, m = (h0 && h0.m) || [0, 0, 0], tt = m[0] + m[1] + m[2], h = tt && h0.t && h0.t.length ? h0 : null;
  const r2 = liga.d.r2 || '';
  // ⚠️ los cortos se buscan por el nombre: el de quien se llama como una palabra («Antes», «Once») trae los de otros
  const V = (g.v || []).slice(), vs = COMUN.has(String(g.k).toLowerCase()) ? [] : g.vs || [];
  const cual = !V.length ? 's' : ver;
  const clips = (que, hueco) => (que === 'h'
    ? V.slice(0, 6).map((v) => { const q = X.porK.get(v[2]); return <Vid key={v[0]} v={v[0]} corto={!!v[4]} hueco={hueco} t={n + (q ? ' contra ' + nombreG(q) : '')} s={(v[3] ? 'Ganó. ' : '') + evTx((X.ev[v[1]] || [])[1]).replace(/ · .*$/, '').replace(/^FECHA /, 'Fecha ')} />; })
    : vs.slice(0, 6).map((v) => <Vid key={v[0]} v={v[0]} corto hueco={hueco} t={v[3] || X.cs[v[1]] || 'Corto'} s="Corto" />));
  const por = porQue(g) || (g.jb < 3 ? 'Con ' + pl(g.jb, 'batalla', 'batallas') + ' su puesto se mueve mucho. Desde la tercera queda firme.' : '');
  const invitar = async () => { try { await navigator.clipboard.writeText(enlace('#/invitar')); setCopio(true); setTimeout(() => setCopio(false), 2500); } catch (e) { ir('invitar'); } };
  const gano = g.b.filter((b) => b[3] !== 'PR');
  // quién está cerca: a quién le ganó más arriba y los dos de al lado en la tabla
  const cerca = [];
  const vm = gano.find((b) => X.porK.get(b[2]));   // contra UNA persona: en el Mundial, por equipos, el rival es «México»
  const mejor = vm && X.porK.get(vm[2]);
  if (mejor) cerca.push(['Su mejor victoria', mejor, '+' + dec(vm[4]), ({ final: 'En la final de ', semifinal: 'En la semifinal de ' }[vm[1]] || 'En ') + sinAnio((X.ev[vm[0]] || [])[1]).replace(/, (Gran )?Final( Nacional)?$/i, ''), 'v']);
  if (g.pos) [X.G[g.i - 1], X.G[g.i + 1], X.G[g.i + 2]].filter((x) => x && x.pos).slice(0, 2).forEach((x, i) => {
    cerca.push(['En el puesto ' + x.pos, x, Math.abs(x.p - g.p) < 10 ? dec(Math.abs(x.p - g.p)) : num(Math.round(Math.abs(x.p - g.p))), x.pos < g.pos ? 'puntos arriba' : 'puntos abajo', i ? 'n' : 'm']);
  });
  const premio = (t) => (t[1] === 1 ? '1.º' : t[1] === 'MVP' ? 'MVP' : t[1] + '.º');
  return (
    <div className="pfx">
      <section className="px-h px-hg2" aria-label={'Quién es ' + n}>
        {r2 ? <img className="px-fo" src={r2 + '/web/' + (g.fr ? 'ia-plaza' : 'ia-metro') + '.webp'} alt="" /> : null}
        <div className="an px-gg">
          <div className={'px-rec ' + (g.fr ? '' : 'no')}>{g.fr ? <Img src={g.fr} alt={'Foto de ' + n} width="396" height="520" sino={<Sil />} /> : g.ft ? <span className="px-si2"><Img src={g.ft} alt={'Foto de ' + n} sino={<Sil />} /></span> : <Sil />}</div>
          <div className="px-gi">
            {g.pos ? <p className="px-tag">{num(g.pos) + '.º'} de {num(X.tot)} raperos en español</p> : null}
            <Nomb n={n} />
            <p className="px-ch">
              {g.cc ? <button type="button" onClick={() => ir('pais/' + g.cc)}><Ban cc={g.cc} />{nombrePais(g.cc)}</button> : null}
              {ESC[g.esc] ? <b className="ra">{ESC[g.esc]}</b> : null}{g.jb && g.jb < 3 ? <b className="ra pr">Puesto provisional</b> : null}</p>
            <p className="px-gp2">{por}</p>
            <div className="px-ac">
              {V.length || vs.length ? <Boton onClick={(e) => bajar(e, 'px-gv')}>Ver batallas</Boton> : null}
              <button type="button" className={'bt px-ib' + (V.length || vs.length ? ' n k' : '') + (copio ? ' hecho' : '')} onClick={invitar}>{copio ? 'Enlace copiado' : 'Invitar a la Liga'}</button>
              <Sigue si={sigo(g)} onClick={() => seguir(g)} />
              <Compartir ruta={'global/' + encodeURIComponent(g.k)} texto={n + ' en el Ranking Global'} />
            </div>
            <p className="px-gx">No compite en Under Legends. Si lo conoces, mándale la invitación para que se anime.</p>
          </div>
          <dl className="px-gn">{[[num(Math.round(g.p)), 'puntos esta temporada'], [num(g.jb || 0), g.jb === 1 ? 'batalla' : 'batallas']].concat(g.t.length ? [[g.t.length, g.t.length === 1 ? 'premio esta temporada' : 'premios esta temporada']] : [])
            .map((x) => <div key={x[1]}><dd className="gr">{x[0]}</dd><dt>{x[1]}</dt></div>)}</dl>
        </div>
      </section>
      {tt ? (
        <section className="px-md" aria-label="Sus podios de toda la carrera">
          {[['o', m[0], m[0] === 1 ? 'vez campeón' : 'veces campeón'], ['p', m[1], m[1] === 1 ? 'vez segundo' : 'veces segundo'], ['b', m[2], m[2] === 1 ? 'vez tercero' : 'veces tercero']].filter((x) => x[1])
            .map((x) => <div key={x[0]} className={x[0]} style={{ '--n': x[1] }}><b className="gr">{x[1]}</b><span>{x[2]}</span></div>)}
        </section>
      ) : null}
      <section className="px-g1" aria-label="Su temporada"><div className="an">
        <div className="px-tt"><h2 className="gr">Su temporada</h2><button type="button" className="lk" onClick={() => ir('ranking/global')}>Cómo se cuenta</button></div>
        <div className="px-gt">
          <div>
            {g.t.length ? <ol className="px-gl">{g.t.map((t, i) => { const e = X.ev[t[0]] || []; return <li key={i}><b className="gr">{premio(t)}</b><span><strong>{lim(evTx(e[1]))}</strong>{fch(e[3])}</span><em className="gr">+{dec(t[2])}</em></li>; })}</ol> : null}
            {h0 && h0.b && h0.v != null && h0.b > (g.jb || 0) ? (
              <><h3>De toda la carrera</h3><p className="px-gc"><b className="gr">{num(h0.v)}</b> ganadas de {pl(h0.b, 'batalla', 'batallas')}{h0.j ? ', en ' + pl(h0.j, 'jornada', 'jornadas') : ''}</p>
                <i className="px-br" style={{ '--w': (100 * h0.v) / h0.b + '%' }} /></>
            ) : !tt ? <div className="px-na"><b>Recién aparece.</b> Todavía no hay podios suyos anotados. ¿Falta alguno? <Falta de={'#/global/' + g.k} /></div> : null}
          </div>
          {gano.length ? (
            <div><h3>{gano.length === 1 ? 'Le ganó a' : 'A quién le ganó'}</h3>
              <ul className="px-gb">{gano.map((b, i) => { const q = X.porK.get(b[2]); return (
                <li key={i}><CaraG g={q} /><span><b>{q ? nombreG(q) : b[2]}</b>{sinAnio((X.ev[b[0]] || [])[1])}</span><em className="gr">+{dec(b[4])}</em></li>); })}</ul>
              <p className="px-ay">Suman sus diez mejores batallas. Vale más ganarle a alguien de arriba.</p></div>
          ) : null}
        </div>
      </div></section>
      {h ? <Titulos key={g.k} h={h} C={C} ir={ir} /> : null}
      {cerca.length === 3 ? (
        <section className="px-gr4" aria-label="Quiénes están cerca"><div className="an">
          <div className="px-tt"><h2 className="gr">Quiénes están cerca</h2><button type="button" className="lk" onClick={() => ir('ranking/global')}>Ver el Ranking Global</button></div>
          <div className="px-r4">{cerca.map(([t, q, x, s, c]) => (
            <button key={t} type="button" className={c} onClick={() => irG(X, ir, q.k)}><Img className="px-a" src={fotoG(liga, q)} sino={<Sil c="px-a" />} />
              <span><em>{t}</em><b className="gr">{nombreG(q)}</b><strong className="gr">{x}</strong><small>{s}</small></span></button>
          ))}</div>
        </div></section>
      ) : null}
      {V.length || vs.length ? (
        <section className="px-gv" id="px-gv" aria-label="Sus videos"><div className="an">
          <div className="px-tt"><h2 className="gr">Sus batallas</h2>
            {V.length && vs.length ? <div className="px-ps" role="group" aria-label="Elige qué ver">{[['h', 'Batallas', V.length], ['s', 'Cortos', vs.length]].map(([a, b, c]) => <button key={a} type="button" aria-pressed={cual === a} onClick={() => setVer(a)}>{b} <span>{c}</span></button>)}</div> : null}</div>
          <AltoFijo justo className="px-vg" otras={V.length && vs.length ? ['h', 's'].map((q) => clips(q, true)) : []}>{clips(cual)}</AltoFijo>
        </div></section>
      ) : null}
      <YTu liga={liga} X={X} ir={ir} tambien={['Lo que rapeas en los servidores también suma en el Ranking Global.', 'Cada evento que ganas en un servidor te acerca a los que ves en la tele.']} />
    </div>
  );
}

/* ───────── una competencia: FMS, Red Bull, God Level ───────── */
const TIPO = (n) => (/^FMS/i.test(n) ? 'Liga por jornadas' : /^(Red Bull|BDM)/i.test(n) ? 'Torneo por eliminación' : /^God Level|Internacional/i.test(n) ? 'Torneo internacional' : 'Competencia de freestyle');
const anio = (ed) => { const m = /(\d{4})/.exec(String(ed || '')); return m ? Number(m[1]) : 0; };
// «2026/2027» se lee «2026/27»
const ed2 = (ed) => String(ed || '').replace(/^(\d{4})\/\d{2}(\d{2})$/, '$1/$2');
// una fecha suelta o una regional no es el título de la edición
const SUEL = /^(Semifinal|Regional|La última|Última|Jornada \d+$)/;
const FAS = { '16avos': 'Dieciseisavos', octavos: 'Octavos', cuartos: 'Cuartos', semifinal: 'Semifinal', final: 'La final' };
/** Las ediciones `[[edición, [[fase, [[clave, puesto]…]]…]]…]`, la gente con sus medallas y lo último de esta temporada */
function armar(c, X) {
  const E = new Map(), T = new Map(), fms = /^FMS/.test(c.n), tit = c.tit.slice();
  // la final que leímos esta temporada trae al segundo, que Freestylestats a veces todavía no anota
  if (!fms) for (const i of c.ev) {
    const an = (/(20\d\d)(?:\/(\d\d))?/.exec((X.ev[i] || [])[1] || '') || []), ca = X.G.find((g) => g.t.some((t) => t[0] === i && t[1] === 1));
    const fin = ca && ca.b.find((b) => b[0] === i && b[1] === 'final' && b[3] !== 'PR'), de = ca && c.tit.find((t) => t[0] === ca.k && t[1] === 1 && !SUEL.test(String(t[3] || '')) && ed2(t[2]) === (an[2] ? an[1] + '/' + an[2] : an[1]));
    if (fin && de && X.porK.get(fin[2]) && !tit.some((t) => t[2] === de[2] && t[3] === de[3] && t[1] === 2)) tit.push([fin[2], 2, de[2], de[3]]);
  }
  for (const [k, p, ed, fase] of tit) {
    if (!X.porK.get(k)) continue;
    const e = E.get(ed) || new Map(), f = String(fase || 'Final').trim(), xs = e.get(f) || [];
    xs.push([k, p]); e.set(f, xs); E.set(ed, e);
    const t = T.get(k) || [k, 0, 0, 0, 0];
    t[p === 1 && SUEL.test(f) ? 4 : p] += 1;
    T.set(k, t);
  }
  const eds = [...E.entries()].map(([ed, m]) => [ed2(ed), [...m.entries()]]).sort((a, b) => anio(b[0]) - anio(a[0]) || b[0].localeCompare(a[0]));
  const top = [...T.values()].filter((t) => t[1] || t[2] || t[3] || t[4]).sort((a, b) => b[1] - a[1] || b[2] - a[2] || b[3] - a[3] || b[4] - a[4]);
  // su última noche de esta temporada, con el camino del campeón
  const t1 = c.ev.map((i) => {
    const e = X.ev[i] || [], cam = X.G.find((g) => g.t.some((t) => t[0] === i && t[1] === 1));
    let b = 0; for (const g of X.G) for (const x of g.b) if (x[0] === i && x[3] !== 'PR') b += 1;
    return { i, n: evTx(e[1]).replace(/^.* · /, ''), d: e[3] || '', c: cam ? cam.k : '', b };
  }).filter((x) => x.d).sort((a, b) => b.d.localeCompare(a.d));
  const u = t1.find((x) => x.c) || null, orden = Object.keys(FAS);
  const cam = u && !fms ? X.porK.get(u.c).b.filter((b) => b[0] === u.i && b[3] !== 'PR' && FAS[b[1]] && X.porK.get(b[2])).sort((a, b) => orden.indexOf(a[1]) - orden.indexOf(b[1])).map((b) => [b[1], b[2]]) : [];
  const vids = new Map(), dia = u ? u.d : '';
  if (u) for (const g of X.G) for (const v of g.v || []) {
    if (c.ev.includes(v[1]) && (X.ev[v[1]] || [])[3] >= dia.slice(0, 7) && !vids.has(v[0]) && X.porK.get(v[2])) vids.set(v[0], [v[0], g.k, v[2], v[3], v[4]]);
  }
  const P = {}; top.forEach((t) => { const cc = X.porK.get(t[0]).cc; if (cc) P[cc] = (P[cc] || 0) + 1; });
  c.ev.forEach((i) => { const cc = (X.ev[i] || [])[4]; if (cc) P[cc] = (P[cc] || 0) + 3; });
  const prop = [['Argentina', 'ar'], ['México', 'mx'], ['Chile', 'cl'], ['España', 'es'], ['Colombia', 'co'], ['Perú', 'pe']].find(([n]) => c.n.includes(n));
  return { n: c.n, E: eds, T: top, u, t1, cam, V: [...vids.values()], fms, cc: prop ? prop[1] : /Internacional|God Level|World/.test(c.n) ? '' : (Object.entries(P).sort((a, b) => b[1] - a[1])[0] || [''])[0] };
}
const ultimo = (A) => {
  for (const [ed, F] of A.E) for (const [f, G] of F) { if (SUEL.test(f)) continue; const g = G.find((x) => x[1] === 1); if (g) return { ed, k: g[0], s: (G.find((x) => x[1] === 2) || [])[0] }; }
  return null;
};
/** La próxima fecha de esa competencia, de las que anuncian los pros en Plazas (`eventos_pro`) */
function useProxima(n) {
  const [px, setPx] = useState(null);
  useEffect(() => {
    let vivo = true;
    setPx(null);
    fetch('/api/plazas').then((r) => (r.ok ? r.json() : null)).then((R) => {
      if (!vivo || !R) return;
      const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
      const s = (t) => slugComp(t).replace(/-(oficial|liga)$/, '');
      const p = (R.pros || []).find((x) => x && s(x.nombre) === s(n));
      const e = p && (R.eventos_pro || []).filter((x) => x && x.ig === p.ig && x.fecha >= hoy).sort((a, b) => a.fecha.localeCompare(b.fecha))[0];
      if (e) setPx([e.fecha, e.hora || '', limpio(e.lugar || '')]);
    }).catch(() => {});
    return () => { vivo = false; };
  }, [n]);
  return px;
}
const LAS = ['FMS Argentina', 'Red Bull Batalla México', 'God Level Fest', 'BDM Internacional', 'Supremacía MC Internacional', 'Gold Battle España', 'El Quinto Escalón', 'General Rap', 'Red Bull Batalla Argentina', 'FMS Chile', 'Red Bull Batalla España'];
function Competencia({ liga, id, ir }) {
  const [X, H, mal] = useDatos();
  const C = useMemo(() => (X && H ? indiceCompetencias(H, X.D) : null), [X, H]);
  let cid = id;
  try { cid = decodeURIComponent(id); } catch (e) { /* tal cual */ }
  const c = C ? C[cid] || C[slugComp(cid)] || null : null;
  const A = useMemo(() => (c && X ? armar(c, X) : null), [c, X]);
  const px = useProxima(c ? c.n : '');
  useEffect(() => { if (c) document.title = c.n + ' · Ranking Global'; }, [c]);
  if (mal) return <Nada titulo="No pude cargarla" texto="Revisa tu conexión y prueba de nuevo." boton={{ texto: 'Reintentar', onClick: () => location.reload() }} />;
  if (!X || !H) return <div className="pfx"><section className="px-h px-hc" aria-busy="true" style={{ minHeight: '60vh' }} /></div>;
  if (!c || !A) return <Nada titulo="No conocemos esa competencia" texto="Búscala en el Ranking Global." boton={{ texto: 'Ver el Ranking', onClick: () => ir('ranking/global') }} />;
  const r2 = liga.d.r2 || '', q = (k) => X.porK.get(k), no = (k) => nombreG(q(k)), va = (k) => () => irG(X, ir, k);
  const u = ultimo(A), to = A.T.filter((x) => x[1]).length;
  const med = (t) => {
    const L = [[t[1], 'título', 'títulos'], [t[2], 'vez segundo', 'veces segundo'], [t[3], 'vez tercero', 'veces tercero'], A.fms ? [t[4], 'jornada ganada', 'jornadas ganadas'] : [t[4], 'regional ganada', 'regionales ganadas']].filter((x) => x[0]);
    return [L[0], L.slice(1).map((x) => pl(...x))];
  };
  const ya = new Set(), vv = A.cam.map(([f, r]) => { const v = A.V.find((x) => (x[1] === A.u.c && x[2] === r) || (x[2] === A.u.c && x[1] === r)); if (v) ya.add(v[0]); return [f, r, v]; });
  const conV = vv.length > 0 && vv.every((x) => x[2]), ot = conV ? A.V.filter((v) => !ya.has(v[0])).slice(0, 8) : [];
  const otras = LAS.filter((n) => n !== c.n && C[slugComp(n)]).slice(0, 8);
  const edicion = ([ed, F]) => {
    const p = F.find(([f]) => !SUEL.test(f)), o = F.filter((x) => x !== p), G = p ? p[1] : o[0][1], de = (xs, n) => (xs.find((x) => x[1] === n) || [])[0];
    const a = de(G, 1), b = de(G, 2), t = de(G, 3), y = a || b || t;
    const li = ([f, xs]) => { const g1 = de(xs, 1), g2 = de(xs, 2); return f + ': ' + (g1 ? (g2 ? no(g1) + ' le ganó a ' + no(g2) : 'la ganó ' + no(g1)) : g2 ? no(g2) + ', segundo' : no(de(xs, 3)) + ', tercero'); };
    const tx = p ? (a ? (b ? (A.fms ? 'Campeón. Segundo, ' + no(b) : 'Le ganó la final a ' + no(b)) : 'Campeón') + (t ? '. Tercero, ' + no(t) : '') : b ? 'Segundo' + (t ? '. Tercero, ' + no(t) : '') + '. Falta saber quién ganó' : 'Tercero. Falta saber quién ganó')
      : (a ? 'Ganó' : b ? 'Segundo en' : 'Tercero en') + ' la ' + o[0][0];
    return (
      <li key={ed}><button type="button" onClick={va(y)}><b className={'gr ' + (p && a ? 'o' : '')}>{ed.split('/')[0]}{ed.includes('/') ? <><wbr />/{ed.split('/')[1]}</> : null}</b><CaraG g={q(y)} />
        <span><strong>{no(y)}</strong>{tx}{(p ? o : o.slice(1)).map((x) => <small key={x[0]}>{li(x)}</small>)}</span></button></li>
    );
  };
  return (
    <div className="pfx">
      <section className="px-h px-hc" aria-label="Qué competencia es">
        {r2 ? <img className="px-fo" src={r2 + '/web/' + (A.V.length ? 'ia-plaza' : 'ia-mercado') + '.webp'} alt="" /> : null}
        <div className="an px-cg">
          <div className="px-cl"><Logo H={H} n={c.n} c="xg" /></div>
          <div className="px-gi">
            <p className="px-tag">{TIPO(c.n)}</p><Nomb n={c.n} />
            <p className="px-ch">{A.cc ? <button type="button" onClick={() => ir('pais/' + A.cc)}><Ban cc={A.cc} />{nombrePais(A.cc)}</button> : null}{A.E.length ? <span>Desde {A.E[A.E.length - 1][0].slice(0, 4)}</span> : null}</p>
            {A.E.length ? <dl className="px-gn">{[[A.E.length, A.E.length === 1 ? 'edición anotada' : 'ediciones anotadas'], [to, to === 1 ? 'campeón' : 'campeones distintos'], [A.T.length, A.T.length === 1 ? 'rapero con podio' : 'raperos con podio']].map((x) => <div key={x[1]}><dd className="gr">{x[0]}</dd><dt>{x[1]}</dt></div>)}</dl> : null}
            <div className="px-ac">
              {A.cam.length ? <Boton onClick={(e) => bajar(e, 'pfcv')}>{conV ? 'Ver batallas' : 'Cómo la ganó'}</Boton> : null}
              {A.E.length ? <button type="button" className={'bt' + (A.cam.length ? ' n k' : '')} onClick={(e) => bajar(e, 'pfce')}>Quién la ganó</button> : null}
              <Compartir ruta={'competencia/' + c.id} texto={c.n + ' en Under Legends'} />
            </div>
          </div>
          {u ? <button type="button" className="px-cu" onClick={va(u.k)}><CaraG g={q(u.k)} /><span><em>{u.ed === A.E[0][0] && A.u && A.u.c === u.k ? 'El campeón de hoy' : 'El último campeón que tenemos'}</em><b className="gr">{no(u.k)}</b>
            <small>{u.s ? (A.fms ? 'Ganó la ' + u.ed + '. ' + no(u.s) + ' quedó segundo' : 'Le ganó la final ' + u.ed + ' a ' + no(u.s)) : 'Ganó la edición ' + u.ed}</small></span></button> : null}
        </div>
      </section>
      {px ? (
        <section className="px-px" aria-label="Lo que viene"><div className="an">
          <p className="d"><b className="gr">{Number(px[0].slice(8))}</b><span className="gr">{MESES[Number(px[0].slice(5, 7)) - 1]}</span></p>
          <div><h2 className="gr">La próxima fecha</h2><p>{DS[new Date(px[0] + 'T12:00').getDay()]}{px[2] ? ', en ' + px[2] : ''}.</p></div>
          {A.t1[0] ? <div className="u"><h3>La anterior</h3><p>{A.t1[0].n}, el {fch(A.t1[0].d)}. {pl(A.t1[0].b, 'batalla', 'batallas')}.</p></div> : null}
        </div></section>
      ) : null}
      {A.T.length ? (
        <section className="px-cq" aria-label="Los que más ganaron"><div className="an">
          <div className="px-tt"><h2 className="gr">Los que más ganaron</h2><p>Con lo que sabemos hasta hoy</p></div>
          <div className={'px-po4 n' + Math.min(A.T.length, 4)}>{A.T.slice(0, 4).map((x, i) => { const [m, r] = med(x), g = q(x[0]); return (
            <button key={x[0]} type="button" className={'avmn'[i]} onClick={va(x[0])}><span className={'i ' + (g.fr ? 'c' : '')}><Img src={g.fr || g.ft} sino={<Sil />} /></span>
              <span className="t"><b className="gr">{nombreG(g)}</b><span><strong className="gr">{m[0]}</strong><em>{m[0] === 1 ? m[1] : m[2]}</em></span><small>{r.length ? 'Y ' + r.join(', ') : 'Sin más podios anotados'}</small></span></button>); })}</div>
          {A.T.length > 4 ? <ul className="px-p5">{A.T.slice(4, 12).map((x) => { const [m, r] = med(x); return <li key={x[0]}><button type="button" onClick={va(x[0])}><CaraG g={q(x[0])} /><span><b>{no(x[0])}</b>{[pl(...m)].concat(r).join(', ')}</span></button></li>; })}</ul> : null}
        </div></section>
      ) : null}
      {A.E.length ? (
        <section className="px-ce" id="pfce" aria-label="Quién ganó cada edición"><div className="an">
          <div className="px-tt"><h2 className="gr">Quién ganó cada una</h2><div className="px-ttp">Los datos son de Freestylestats. ¿Falta alguien? <Falta de={'#/competencia/' + c.id} /></div></div>
          <ol className={'px-ed ' + (A.E.length < 4 ? 'u' : '')}>{A.E.map(edicion)}</ol>
        </div></section>
      ) : <section className="px-ce"><div className="an"><p>Todavía no sabemos quién la ganó. <Falta de={'#/competencia/' + c.id} /></p></div></section>}
      {A.cam.length ? (
        <section className="px-gv px-cv2" id="pfcv" aria-label="Cómo la ganó"><div className="an">
          <div className="px-tt"><h2 className="gr">Así la ganó {no(A.u.c)}</h2><p>{A.u.n.charAt(0) + A.u.n.slice(1).toLowerCase()}, {fch(A.u.d)}. {pl(A.u.b, 'batalla', 'batallas')} esa noche{ot.length ? ', y ' + (ot.length + ya.size) + ' tienen video' : ''}</p></div>
          {conV ? (
            <><div className="px-vg c4">{vv.map(([f, r, v]) => <Vid key={v[0]} v={v[0]} t={'Le ganó a ' + no(r)} s={FAS[f]} />)}</div>
              {ot.length ? <><h3>Lo demás de esa noche</h3><div className="px-vg c4">{ot.map((v) => <Vid key={v[0]} v={v[0]} t={no(v[1]) + ' contra ' + no(v[2])} s={'Ganó ' + no(v[3] ? v[1] : v[2])} />)}</div></> : null}</>
          ) : (
            <><ol className="px-cm2" style={{ '--n': A.cam.length }}>{A.cam.map(([f, r]) => <li key={f + r}><button type="button" onClick={va(r)}><em>{FAS[f]}</em><CaraG g={q(r)} /><span>Le ganó a<b className="gr">{no(r)}</b></span></button></li>)}</ol>
              <p className="px-ay">Todavía no tenemos sus videos.</p></>
          )}
        </div></section>
      ) : null}
      {otras.length ? (
        <section className="px-co2" aria-label="Otras competencias"><div className="an">
          <div className="px-tt"><h2 className="gr">Otras competencias</h2><button type="button" className="lk" onClick={() => ir('ranking/global')}>Ver el Ranking Global</button></div>
          <div className="px-cw">{otras.map((n) => <button key={n} type="button" onClick={() => ir('competencia/' + slugComp(n))}><Logo H={H} n={n} /><b>{n}</b></button>)}</div>
        </div></section>
      ) : null}
      <YTu liga={liga} X={X} ir={ir} tambien={['Lo que rapeas en los servidores suma en el mismo Ranking Global que ellos.', 'Lo que ganas en un servidor suma en el mismo Ranking Global que ellos.']} />
    </div>
  );
}

/** Un aviso en vez de la página, con los márgenes de siempre */
const Nada = (p) => <div className="an px-hay"><Vacio {...p} /></div>;

export default function Global({ liga, que, id, ir }) {
  usarCss('n-entidad-maq', maq);
  usarCss('n-entidad', css);
  return que === 'competencia' ? <Competencia key={id} liga={liga} id={id} ir={ir} /> : <Famoso key={id} liga={liga} id={id} ir={ir} />;
}
