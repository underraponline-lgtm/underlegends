// TU INVENTARIO, COMO EN LA MAQUETA (`#/inventario`): a la izquierda, cómo se ve; a la derecha, ocho partes (TAG, Marco,
// Efecto, Nombre, Foto, Fondos, Batallas y Entrada). Primero lo tuyo; abajo, «¿Quieres más?», que lleva a la Tienda.
//
// Tocar algo TUYO se lo pone y queda guardado (con «Deshacer»); tocar algo que no tienes es sólo probárselo. Guarda en los
// mismos lugares que el Inventario de hoy (web/src/tags_inv.jsx): `tag-elige`, `marco-elige`, `carta-principal`, los looks y
// `tienda-accion`. La tarjeta es la de verdad (`CartaViva`), y cada pieza de la Tienda, con tu foto y tu nombre (`armarX`).
// ⚠️ La frase, los emblemas, el estilo de juego, la foto de la tarjeta y la colección no van aquí (Dlx, 25/12/2026: viven en
// Tu cuenta): sus direcciones de siempre (`#/inventario/temporada/juego`…) abren el de hoy, ver cuenta.jsx.
import { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import CAT from '../../tags_catalogo.json';
import { CartaViva, useArmable } from '../../cartaviva.jsx';
import { accionCrew, edicionDe, errorCrew, useCrews } from '../../crews.js';
import { DUENO, limpio, num } from '../../liga.js';
import { marcarVisto } from '../../inv_nuevos.js';
import { useModsEstado } from '../../mods.js';
import { pasePost, refrescarPases, usePases } from '../../pase.js';
import { RANURA_FX, cartaDeFx, pedirArte } from '../../puesto.js';
import { armarX, arteFondo, avatar, nombre, vista } from '../../tienda_vista.js';
import { Boton, Cara } from '../piezas.jsx';
import { W, img } from './pase_util.jsx';
import { YO_VACIO, accionTienda, entrar, errorTienda, seVende, tiene, useArte, useFotosVivas } from './tienda_util.jsx';

const MiCartaCrew = lazy(() => import('../../crewedicion.jsx'));

const CN = { temporada: 'Temporada', competitivo: 'Competitiva', servidor: 'Servidor', pais: 'País' };
const CK = Object.keys(CN);
const RR = { t1: 'Legendaria', t2: 'Épica', t3: 'Rara', t4: 'Común' };
const NIV = Object.keys(RR);
const MARCOS = [['premium', 1, 'Premium'], ['plata', 15, 'Plata'], ['oro', 25, 'Oro'], ['embajador', 0, 'Embajador']];
const RAN = [['tag', 'TAG'], ['marco', 'Marco'], ['fx', 'Efecto']];
const PARTES = [['nom', 'Nombre'], ['foto', 'Foto'], ['fondos', 'Fondos'], ['bat', 'Batallas'], ['ent', 'Entrada']];
const SUB = { nom: ['nom'], foto: ['aro', 'deco'], fondos: ['fp', 'fr', 'fd', 'ff'], bat: ['fv', 'fe'], ent: ['perfil'] };
const VACIAS = { nom: 'El normal', foto: 'Sin aro', fondos: 'Los de siempre', bat: 'Lo de siempre', ent: 'Sin entrada' };
const LUGAR = { aro: 'Aros', deco: 'Gorras y más', fp: 'Tu perfil', fr: 'Tu fila', fd: 'El chat', ff: 'Tu ficha', fv: 'El versus', fe: 'El escenario' };
const DICE = { nom: 'Se ve en toda la página, donde salga tu nombre.', aro: 'Va alrededor de tu foto, en toda la página.', deco: 'Va encima de tu foto, en toda la página.', fp: 'Se ve arriba de tu perfil.',
  fr: 'Se ve detrás de tu nombre en el Ranking.', fd: 'Va detrás de tu tarjeta cuando la mandas al chat.', ff: 'Es la ficha que sale cuando alguien toca tu nombre.', fv: 'Es tu lado de la pantalla en cada versus.',
  fe: 'Va detrás de tu tarjeta cuando la abres grande.', perfil: 'Se ve cuando alguien abre tu perfil.' };
const NADA = { nom: ['El normal', 'nombres'], aro: ['Sin aro', 'aros'], deco: ['Sin nada', 'gorras y adornos'], fp: ['El de siempre', 'fondos de perfil'], fr: ['El de siempre', 'fondos para tu fila'],
  fd: ['El de siempre', 'fondos para el chat'], ff: ['La de siempre', 'fichas'], fv: ['El de tu bandera', 'versus'], fe: ['El de siempre', 'escenarios'], perfil: ['Sin entrada', 'entradas y stickers'], fx: ['Sin efecto', 'efectos'] };
const TIT = { nuevo: 'Es el título de tu semana de nuevo.', drop: 'Sale de un Dragón Drop.', ref: 'Es el título de invitar a tres amigos.' };
const llano = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
/** «🌐 IMPERIO» → «Imperio» */
const nTag = (t) => String(t || '').replace(/^pase:/, '').replace(/^[^\p{L}\p{N}]+/u, '').replace(' x%d', '').replace(' DE %d', '').toLowerCase().replace(/^./, (x) => x.toUpperCase());

/** Los TAGs de una tarjeta, los tuyos primero: `[{v, n, d, r, mio}]` (lo mismo que `opciones()` del Inventario de hoy) */
function tagsDe(c, yo) {
  const out = [];
  for (const [t, r, d, g] of (CAT.cat && CAT.cat[c]) || []) {
    if (g !== 'siempre' && g !== 'temporada') continue;
    const x = ((yo.ganados || {})[c] || {})[t];
    out.push({ v: t, n: nTag(x ? x[0] : t), d, r, mio: !!(yo.dueno || (x && (g === 'siempre' || x[1] === yo.temp))) });
  }
  const tc = yo.titulo_carta || {}, tuyos = new Set(yo.titulos || []);
  for (const t of Object.keys(tc).length ? Object.keys(tc).filter((x) => tc[x] === c) : yo.titulos || []) {
    out.push({ v: 'pase:' + t, n: t, d: TIT[(yo.titulo_de || {})[t]] || 'Es un título del Pase Rapero.', r: 't1', mio: !!(yo.dueno || tuyos.has(t)) });
  }
  return out.sort((a, b) => NIV.indexOf(a.r) - NIV.indexOf(b.r));
}
const Html = ({ c, h }) => <span className={c} dangerouslySetInnerHTML={{ __html: h }} />;

export function Inventario({ liga, dc, carta0, ranura0, ir }) {
  const pub = usePases();
  const con = !!dc;
  // quien no entró se prueba todo con la tarjeta del primero de la temporada
  const muestra = (liga.d.tabla || [])[0];
  const k = con ? (liga.yo && liga.yo.k) || dc.clave || '' : (muestra && muestra.k) || '';
  const Mm = useModsEstado(), esDueno = con && String(dc.id) === DUENO, todo = esDueno && !!Mm.prueba && Mm.vista !== 'usuario';
  const [yo0, setYo] = useState(undefined);
  const [mk, setMk] = useState(null);
  const [looks, setLooks] = useState(null);
  const [S, setS] = useState(null);
  const [arte, setArte] = useState(null);
  const [car, setCar] = useState(CN[carta0] ? carta0 : 'temporada');
  const [pes, setPes] = useState({ marco: 'marco', efecto: 'fx', fx: 'fx', tienda: 'nom', nombre: 'nom' }[ranura0 || carta0] || 'tag');
  const [sub, setSub] = useState({ nom: 'nom', foto: 'aro', fondos: 'fp', bat: 'fv', ent: 'perfil' });
  const [pru, setPru] = useState(null);      // lo que te estás probando sin tenerlo: `{c, k, v}`
  const [ant, setAnt] = useState(null);      // lo último que cambiaste, para deshacerlo
  const [fil, setFil] = useState('');
  const [busca, setBusca] = useState('');
  const [mas, setMas] = useState(false);
  const [ced, setCed] = useState(false);
  const [msg, setMsg] = useState('');
  const [vuelta, setVuelta] = useState(0);
  const raiz = useRef(null), esc = useRef(null);
  const [z, setZ] = useState(0);
  const dcId = dc && dc.id;

  useEffect(() => {
    let vivo = true;
    if (con) {
      setYo(undefined);
      pasePost('tags-mios', {}).then((d) => { if (!vivo) return; setYo(d && d._ok ? d : null); if (d && d._ok) marcarVisto(d); });
      pasePost('marcos', {}).then((d) => { if (vivo) setMk(d && d._ok ? d : null); });
      pasePost('looks', {}).then((d) => { if (vivo) setLooks(d && d._ok && Array.isArray(d.looks) ? d : null); });
    } else setYo({});
    const p = con && W.conCuenta ? W.conCuenta('/api/avisos/tienda', {}) : fetch('/api/avisos/tienda', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"anon":1}' }).then((r) => r.json());
    Promise.resolve(p).then((j) => { if (vivo) setS(j && j.ok && j.cat && (j.abierta || j.ensayo) ? Object.assign({}, j, { yo: Object.assign({}, YO_VACIO, j.yo || {}) }) : null); }).catch(() => {});
    return () => { vivo = false; };
  }, [dcId, vuelta]); // eslint-disable-line react-hooks/exhaustive-deps
  const A = useArte(S ? S.arte_v : '', !con);
  useEffect(() => { let vivo = true; if (S && S.arte_v) pedirArte(S.arte_v).then((a) => { if (vivo && a) setArte(a); }); return () => { vivo = false; }; }, [S && S.arte_v]); // eslint-disable-line react-hooks/exhaustive-deps
  const X = useMemo(() => (S && A ? armarX(liga, con ? dc : null, k, A.p, S.cat.piezas) : null), [S, A, liga, k]); // eslint-disable-line react-hooks/exhaustive-deps
  useFotosVivas(raiz);
  useCrews(con ? 'todas' : 'nada');
  const EC = con ? edicionDe(k) : null;
  const [edL, setEdL] = useState(null);
  const deCrew = !!EC && EC.prendida && (edL === null ? EC.usa : edL) && car === 'temporada' && RAN.some(([r]) => r === pes);

  const fila = (liga.T && liga.T[k]) || (liga.X && liga.X[k]) || {};
  const tienes = useMemo(() => { const c = new Set([...(fila.c || []), ...((con && dc.cs) || [])]); return CK.filter((x) => c.has(x)); }, [fila, dcId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (tienes.length && !tienes.includes(car)) setCar(tienes[0]); }, [tienes]); // eslint-disable-line react-hooks/exhaustive-deps
  const viva = useArmable(liga, k, car);
  const dibTag = (v) => (viva && viva.piezas && viva.piezas.tag && viva.piezas.tag[v || 'auto']) || '';

  // el tamaño de la tarjeta (`--z`, del CSS de la maqueta) y lo que se ajusta a su casilla: miniaturas, TAGs y nombres
  useLayoutEffect(() => {
    const mide = () => {
      const h = raiz.current;
      if (!h) return;
      const t = esc.current;
      if (t) setZ(+W.getComputedStyle(t).getPropertyValue('--z') || 1);
      h.querySelectorAll('.mz').forEach((m) => { if (m.clientWidth) m.style.setProperty('--e', (m.clientWidth / 320).toFixed(4)); });
      h.querySelectorAll('.itc').forEach((x) => { const b = x.firstElementChild, w = x.parentElement.clientWidth; if (b && w) x.style.setProperty('--ic', Math.min(1.75, (w - 18) / (b.offsetWidth || 90)).toFixed(3)); });
      h.querySelectorAll('.vn').forEach((v) => {
        const n = v.querySelector('.ta-nom');
        if (!n) return;
        n.style.fontSize = '';
        const w = v.clientWidth - 4;
        if (w > 0 && n.scrollWidth > w) n.style.fontSize = Math.max(9, (parseFloat(W.getComputedStyle(n).fontSize) * w) / n.scrollWidth).toFixed(1) + 'px';
      });
    };
    mide();
    W.addEventListener('resize', mide);
    return () => W.removeEventListener('resize', mide);
  });

  const yo = yo0 ? (esDueno && !todo ? Object.assign({}, yo0, { dueno: false }) : yo0) : {};
  const ids = ((mk && mk.tienes) || []).map(([id]) => id), temp = yo.temp || 't1';
  const cat = S ? S.cat.piezas : {}, puesto = S ? S.yo.puesto || {} : {};
  const inv = useMemo(() => new Set(((S && S.yo.inv) || []).map((x) => x.p)), [S]);
  const tengo = (id) => con && (todo || inv.has(id) || (tiene(cat[id], 'inc') && inv.has(cat[id].g)));
  const lleva = {
    tag: (yo.elegidos || {})[car] === 'auto' ? '' : (yo.elegidos || {})[car] || '',
    marco: ids.length ? (mk && mk.elegido) || '' : 'ninguno',
    fx: puesto[RANURA_FX[car]] || '',
  };
  const est = (mk && mk.estilo) || 'camiseta';
  const deCarta = pes === 'tag' || pes === 'marco' || pes === 'fx';
  const cual = deCarta ? pes : sub[pes];
  const ya = (q) => (q in lleva ? lleva[q] : puesto[q] || '');
  const pr = pru && pru.k === cual && (!deCarta || pru.c === car) ? pru : null;
  const v = pr ? pr.v : ya(cual);

  // ── guardar ──
  const guarda = async (q, c, val, e2) => {
    setMsg('');
    let mal = '';
    if (q === 'tag') {
      const antes = yo0;
      setYo((y) => Object.assign({}, y, { elegidos: Object.assign({}, y.elegidos, { [c]: val || 'auto' }) }));
      const d = await pasePost('tag-elige', { carta: c, tag: val || 'auto' });
      if (d && d._ok) setYo(d); else { setYo(antes); mal = 'No se pudo poner ese TAG. Prueba de nuevo.'; }
    } else if (q === 'marco') {
      const antes = mk;
      setMk((m) => Object.assign({}, m, { elegido: val, estilo: e2 || est }));
      const d = await pasePost('marco-elige', { marco: val, estilo: e2 || est });
      if (d && d._ok) setMk(d); else { setMk(antes); mal = 'No se pudo poner ese marco. Prueba de nuevo.'; }
    } else {
      if (todo && val && !inv.has(val)) return 'Es de prueba: se ve puesto, pero no se guarda.';
      const r = q === 'fx' ? RANURA_FX[c] : q;
      const d = await accionTienda({ accion: 'poner', ranura: r, pieza: val || null });
      if (d.ok) setS((s) => Object.assign({}, s, { yo: Object.assign({}, s.yo, { puesto: Object.assign({}, s.yo.puesto, { [r]: val || '' }) }) })); else mal = errorTienda(d.error);
    }
    if (!mal) refrescarPases();
    return mal;
  };
  const elige = async (val, mio) => {
    if (val === ya(cual)) { setPru(null); return; }
    if (!con || !mio) { setPru({ c: car, k: cual, v: val }); setMsg(''); return; }
    const a = { c: car, k: cual, v: ya(cual) };
    setPru(null); setAnt(a);
    const mal = await guarda(cual, car, val);
    if (mal) { setMsg(mal); setAnt(null); }
  };
  const deshace = async () => { const a = ant; setAnt(null); const mal = await guarda(a.k, a.c, a.v); if (mal) setMsg(mal); };

  // ── lo que hay en cada parte ──
  const quien = con ? limpio(fila.n || dc.rapero || dc.n || 'Tú') : limpio((muestra && muestra.n) || 'Tú');
  const opc = (() => {
    if (cual === 'tag') {
      const au = String(dibTag('')).replace(/<[^>]*>/g, '');
      return [{ v: '', n: au ? nTag(au) : 'Automático', au: 1, d: 'Elegido solo: tu tarjeta lleva siempre el mejor que tengas.', mio: 1 }, ...tagsDe(car, yo)];
    }
    if (cual === 'marco') {
      return [...(ids.length ? [{ v: '', n: 'El mejor', d: 'Elegido solo: el mejor marco que tengas.', mio: 1 }] : []), { v: 'ninguno', n: 'Sin marco', d: 'Tu tarjeta como es.', mio: 1 },
        ...MARCOS.map(([t, nv, n]) => { const id = ids.find((x) => x.split(':')[1] === t) || temp + ':' + t; return { v: id, t, n: 'Marco ' + n, d: nv ? 'Es del nivel ' + nv + ' del Pase, en la fila Premium.' : 'Se gana invitando a diez amigos.', como: nv ? 'Nivel ' + nv + ' del Pase, con Premium' : 'Invita a diez amigos', mio: ids.includes(id) }; })];
    }
    const L = Object.keys(cat).filter((id) => { const p = cat[id]; return cual === 'fx' ? p.c === 'carta' && cartaDeFx(p) === car : p.c === cual; });
    return [{ v: '', n: NADA[cual][0], d: cual === 'fx' ? 'Tu tarjeta quieta.' : DICE[cual], mio: 1 }, ...L.map((id) => ({ v: id, n: cat[id].n, d: cual === 'fx' ? (tengo(id) ? 'Se mueve en tu tarjeta de ' + CN[car] + '.' : 'Se compra en la Tienda.') : DICE[cual], mio: tengo(id) }))];
  })();
  const act = opc.find((x) => x.v === v) || opc[0];
  const M = opc.filter((x) => x.mio || x.v === ''), N = opc.filter((x) => !x.mio && x.v !== '');
  const llevan = useMemo(() => { const m = {}; Object.values((pub && pub.tp) || {}).forEach((o) => new Set(Object.values(o || {})).forEach((id) => { m[id] = (m[id] || 0) + 1; })); return m; }, [pub]);
  const venta = S && !deCarta || cual === 'fx' ? N.filter((x) => cat[x.v] && !tiene(cat[x.v], 'num') && !tiene(cat[x.v], 'inc') && seVende(S, x.v)) : [];
  const cuatro = venta.slice().sort((a, b) => (llevan[b.v] || 0) - (llevan[a.v] || 0) || cat[a.v].r - cat[b.v].r).slice(0, 4);

  // ── los dibujos ──
  // el arte trae un puesto de muestra («#228 · Temporada»): va el de quien mira
  const puestoDe = (h) => h.replace('#228 · Temporada', (fila.pos ? '#' + fila.pos + ' · ' : '') + 'Temporada');
  const Mini = ({ id }) => <span className="mz"><Html h={X ? puestoDe(vista(X, id)) : ''} /></span>;
  const Foto = ({ a, d }) => <Html c="va" h={X ? avatar(X, a || null, d || null) : ''} />;
  const Nom = ({ id }) => <Html c="vn" h={X ? nombre(X, id || null) : ''} />;
  const base = (liga.cartaUrl && liga.cartaUrl(k, car, true, true)) || img(liga, 'm-ej');
  const dibuja = (x) => {
    if (cual === 'tag') return x.v ? <Html c="itc" h={dibTag(x.v) || '<b class="c-band ' + x.r + '">' + x.n.toUpperCase().replace(/[<&]/g, '') + '</b>'} /> : <span className="gr">Auto</span>;
    if (cual === 'marco') return <i className={'ps-mm' + (x.t ? ' m-' + x.t : '')}><img src={base} alt="" loading="lazy" /></i>;
    if (cual === 'fx') return x.v ? <Html c={'vc k-' + car} h={X ? vista(X, x.v) : ''} /> : <i className="ps-mm"><img src={base} alt="" loading="lazy" /></i>;
    if (cual === 'nom') return <Nom id={x.v} />;
    if (cual === 'aro') return <Foto a={x.v} />;
    if (cual === 'deco') return <Foto d={x.v} />;
    if (cual === 'fp') return x.v ? <span className="ps-fv" dangerouslySetInnerHTML={{ __html: X ? arteFondo(X, x.v) : '' }} /> : <span className="ps-fv"><img src={img(liga, 'ia-metro')} alt="" loading="lazy" /></span>;
    return x.v ? <Mini id={x.v} /> : <span className="ps-fv li" />;
  };
  const celda = (x, pie, cl) => (
    <button type="button" key={x.v || 'nada'} className={'ps-q' + (cl ? ' ' + cl : '') + (x.mio || !con || pie === 'Probar' ? '' : ' fa')} aria-pressed={x.v === v} onClick={() => elige(x.v, x.mio && pie !== 'Probar')}>
      <span className="ps-qv">{dibuja(x)}</span><b>{x.au ? 'El mejor que tengas' : x.n}</b><span>{pie}</span></button>
  );
  const buscado = (x) => !busca || llano(x.n + ' ' + (x.d || '')).includes(llano(busca).trim());
  const cl = (x) => (x.v && cat[x.v] ? 't-' + cat[x.v].c : '');
  const pieMia = (x) => (!con ? 'Para probar' : x.v === ya(cual) ? 'En uso' : x.r ? RR[x.r] : 'Tuyo');

  const nPuesto = (q) => (puesto[q] && cat[puesto[q]] ? cat[puesto[q]].n : '');
  const resumen = { tag: lleva.tag ? nTag(lleva.tag) : nTag(String(dibTag('')).replace(/<[^>]*>/g, '')) || 'Automático',
    marco: lleva.marco === 'ninguno' ? 'Sin marco' : lleva.marco ? (MARCOS.find(([t]) => t === lleva.marco.split(':')[1]) || [0, 0, 'Puesto'])[2] : 'El mejor', fx: lleva.fx && cat[lleva.fx] ? cat[lleva.fx].n : 'Sin efecto' };
  const abre = (p) => { setPes(p); setPru(null); setAnt(null); setMsg(''); setBusca(''); setMas(false); };
  const ancho = Math.round(300 * (z || 0.9));
  const marcoV = cual === 'marco' && pr ? (v === 'ninguno' ? null : [v, est, (mk && mk.serie) || 0]) : undefined;
  const tarjeta = <CartaViva liga={liga} k={k} cual={car} ancho={ancho} cls="ps-cc0" piezas={{ tag: (cual === 'tag' ? v : lleva.tag) || 'auto' }} marco={con ? marcoV : marcoV || null}
    efecto={cual === 'fx' && pr ? v : undefined} arte={arte || undefined} />;
  const vecinos = () => {
    const T = liga.d.tabla || [], i = Math.max(0, T.findIndex((f) => f.k === k)), a = Math.max(0, Math.min(i - 2, T.length - 5));
    return T.slice(a, a + 5);
  };
  const rk = (f, cls) => <div key={f.k} className={cls || 'rw'}><b className="gr">#{f.pos}</b><Cara k={f.k} t={0} /><strong>{limpio(f.n)}</strong><span className="gr">{f.ovr}</span></div>;
  const usoAro = cual === 'aro' ? v : puesto.aro, usoDeco = cual === 'deco' ? v : puesto.deco, usoNom = cual === 'nom' ? v : puesto.nom;

  const nadie = con && yo0 !== undefined && !tienes.length;
  const izq = () => {
    if (nadie) return <div className="ps-ta0"><img src={img(liga, 'm-ej')} alt="La tarjeta que te espera" width="560" height="818" /></div>;
    if (deCarta) {
      return (
        <>
          {EC && EC.prendida && car === 'temporada' ? <div className="ps-e7" role="group" aria-label="Qué Temporada enseñas">{[[false, 'Normal'], [true, 'De mi crew']].map(([si, t]) => <button type="button" key={t} aria-pressed={deCrew === si} onClick={() => usaCrew(si)}>{t}</button>)}</div> : null}
          <div ref={esc} className={'ps-ta0 z-' + car + (lleva.marco !== 'ninguno' || (cual === 'marco' && v !== 'ninguno') ? ' mar' : '')}>{deCrew ? <Suspense fallback={tarjeta}><MiCartaCrew liga={liga} k={k} ancho={ancho} /></Suspense> : tarjeta}</div>
          <div className="ps-cs0" role="group" aria-label="Tus tarjetas">{(con ? tienes : CK.filter((c) => (fila.c || []).includes(c))).map((c) => <button type="button" key={c} aria-pressed={c === car} onClick={() => { setCar(c); setPru(null); setAnt(null); setMsg(''); }}>{CN[c]}</button>)}</div>
        </>
      );
    }
    if (pes === 'nom' || pes === 'foto') {
      const V = vecinos(), i = V.findIndex((f) => f.k === k);
      const mio = <div className="rw mia" key="yo"><b className="gr">{fila.pos ? '#' + fila.pos : '#?'}</b><Foto a={usoAro} d={usoDeco} /><Nom id={usoNom} /><span className="gr">{fila.ovr || ''}</span></div>;
      return (
        <div className="iv-pg"><div className="iv-pf"><small>En tu perfil</small><Foto a={usoAro} d={usoDeco} /><div><Nom id={usoNom} /><p>{fila.pos ? 'Puesto ' + fila.pos + (fila.rg ? ', rango ' + fila.rg : '') : 'Todavía sin puesto'}</p></div></div>
          <div className="iv-rk"><small>En el Ranking</small>{i > 0 ? rk(V[i - 1]) : null}{mio}{(i < 0 ? V.slice(0, 2) : V.slice(i + 1, i + (i > 0 ? 2 : 3))).map((f) => rk(f))}</div>
          <div className="iv-co"><small>Cuando comentas</small><div><Foto a={usoAro} d={usoDeco} /><div><Nom id={usoNom} /><p>Ese cierre estuvo durísimo.</p></div></div></div></div>
      );
    }
    if (cual === 'fr') return <div className="ps-rf">{vecinos().map((f) => (f.k === k ? <div key={f.k} className="mia">{v && X ? <Html h={arteFondo(X, v)} /> : null}<b className="gr">#{f.pos}</b><Cara k={k} t={0} /><strong>{quien}</strong><span className="gr">{f.ovr}</span></div> : rk(f, ' ')))}</div>;
    return <div className={'iv-gr t-' + cual}>{v ? <Mini id={v} /> : <p className="gr">{NADA[cual][0]}</p>}</div>;
  };
  async function usaCrew(si) {
    if (deCrew === si) return;
    setEdL(si);
    const d = await accionCrew({ accion: 'carta_usar', si }).catch(() => null);
    if (!(d && d.ok)) { setEdL(!si); setMsg(errorCrew(d)); }
  }
  const dicho = nadie ? <><h2 className="gr">Tu tarjeta te espera</h2><p>Todavía no tiene números: se llenan cuando compites.</p></>
    : deCrew && deCarta ? <><h2 className="gr">La de tu crew</h2><p>La diseña el Líder de tu crew. Lleva tu foto, tu OVR y tus estadísticas, y se ve en tu Temporada.</p><div className="ps-ib"><span className="ps-si gr">En uso</span></div></>
      : (
        <><h2 className="gr">{act.n}</h2><p>{msg ? <b>{msg} </b> : null}{pr ? 'Sólo lo estás probando. ' : ''}{!pr && cual === 'tag' && act.v && con ? 'Lo ganaste: ' : ''}{act.d}</p>
          <div className="ps-ib">{!con ? <Boton chico onClick={entrar}>Entrar</Boton>
            : pr ? <><Boton chico tono="b" onClick={() => setPru(null)}>Volver a lo mío</Boton>{cat[v] ? <button type="button" className="lk" onClick={() => ir('tienda/' + v)}>Verlo en la Tienda</button> : cual === 'marco' && act.t !== 'embajador' ? <button type="button" className="lk" onClick={() => ir('pase')}>Ver el Pase</button> : null}</>
              : <><span className="ps-si gr">En uso</span>{ant ? <button type="button" className="lk" onClick={deshace}>Deshacer</button> : null}</>}</div></>
      );

  // ── tus conjuntos (los looks de hoy) ──
  const L = looks ? looks.looks : [];
  const ahora = () => ({ tags: Object.fromEntries(tienes.map((c) => [c, (yo.elegidos || {})[c] || 'auto'])), marco: ids.length ? (mk && mk.elegido) || '' : '', estilo: est });
  const guardaLook = async (d) => { const r = await pasePost('look-guardar', d); if (r && r._ok) setLooks(r); else setMsg(r && r.error === 'lleno' ? 'Ya tienes cinco: borra uno para guardar otro.' : 'No se pudo guardar. Prueba de nuevo.'); };
  const ponLook = async (l) => {
    setPru(null); setAnt(null);
    for (const c of tienes) { const t = ((l.look || {}).tags || {})[c]; if (t && t !== ((yo.elegidos || {})[c] || 'auto')) await guarda('tag', c, t === 'auto' ? '' : t); }
    if (ids.length && typeof l.look.marco === 'string' && (l.look.marco !== lleva.marco || (l.look.estilo && l.look.estilo !== est))) await guarda('marco', car, l.look.marco, l.look.estilo);
  };
  const principal = yo.principal || 'temporada';
  const hazPrincipal = async () => { const d = await pasePost('carta-principal', { carta: car }); if (d && d._ok) { setYo(d); refrescarPases(); } else setMsg('No se pudo. Prueba de nuevo.'); };
  const conjuntos = con && deCarta ? (
    <div className="ps-lo"><p className="vw-pr">{principal === car ? <><b>Esta es tu tarjeta principal.</b> Es la que sale primero en tu perfil.</> : <Boton chico tono="n" onClick={hazPrincipal}>Hacerla mi tarjeta principal</Boton>}</p>
      {looks ? (
        <><h3 className="gr">Tus conjuntos</h3><p>Guarda cómo dejaste tu tarjeta y vuelve a ponértela con un toque. Hasta cinco.</p>
          <div>{L.length < (looks.max || 5) ? <button type="button" className="nu" onClick={() => guardaLook({ nombre: 'Conjunto ' + (L.length + 1), look: ahora() })}><b>Guardar este</b><span>Como está ahora</span></button> : null}
            {L.map((l, i) => (ced ? <span key={l.n} className="vw-cj"><input maxLength={24} aria-label={'Nombre del conjunto ' + (i + 1)} defaultValue={l.nombre} onBlur={(e) => { const n = e.target.value.trim(); if (n && n !== l.nombre) guardaLook({ n: l.n, nombre: n, look: l.look }); }} />
              <button type="button" className="lk" onClick={async () => { const d = await pasePost('look-borrar', { n: l.n }); if (d && d._ok) setLooks(d); }}>Borrar</button></span>
              : <button type="button" key={l.n} onClick={() => ponLook(l)}><b>{l.nombre}</b><span>TAGs y marco</span></button>))}</div>
          {L.length ? <button type="button" className="lk" onClick={() => setCed((x) => !x)}>{ced ? 'Listo' : 'Cambiar el nombre o borrar'}</button> : null}</>
      ) : null}</div>
  ) : null;

  const quieres = cuatro.length ? (
    <section className="iv-ma"><h3 className="gr">¿Quieres más?</h3><p>{venta.length === 1 ? 'Queda una pieza más' : 'Hay ' + venta.length + ' ' + NADA[cual][1] + ' más'} en la Tienda.{con ? ' Tienes ' + num(Math.max(0, Math.round(S.yo.saldo || 0))) + ' Puntos.' : ''} Toca una y mírala puesta.</p>
      <div className={'ps-gr r-' + cual + ' t0'}>{cuatro.map((x) => celda(x, 'Probar', cl(x)))}</div><Boton chico onClick={() => ir('tienda/' + cuatro[0].v)}>Ir a la Tienda</Boton></section>
  ) : null;
  const verN = mas || !!busca || !!fil || !con;
  const cuerpo = () => (
    <>
      {!deCarta && SUB[pes].length > 1 ? <div className="ps-fl" role="group" aria-label="Dónde va"><span aria-hidden="true">Dónde va</span>{SUB[pes].map((s) => <button type="button" key={s} aria-pressed={s === cual} onClick={() => { setSub((x) => Object.assign({}, x, { [pes]: s })); setPru(null); setAnt(null); }}>{LUGAR[s]}</button>)}</div> : null}
      {con ? (
        <div className="ft-fi"><div className="ps-fl" role="group" aria-label="Qué ver"><button type="button" aria-pressed={!fil} onClick={() => setFil('')}>Todo</button><button type="button" aria-pressed={fil === 'n'} onClick={() => setFil('n')}>Lo que no tengo</button></div>
          {cual === 'tag' ? <><label className="ocu" htmlFor="ftb">Buscar un TAG</label><input id="ftb" type="text" inputMode="search" autoComplete="off" placeholder="Busca un TAG" value={busca} onChange={(e) => setBusca(e.target.value)} /><span id="ftbn" role="status">{busca ? ((n) => (n ? n + (n === 1 ? ' encontrado' : ' encontrados') : 'Ninguno se llama así'))(opc.filter(buscado).length) : ''}</span></> : null}</div>
      ) : null}
      {fil === 'n' && con ? null : <div className={'ps-gr r-' + cual + (deCarta ? ' k-' + car[0] : ' t0')}>{M.filter(buscado).map((x) => celda(x, pieMia(x), cl(x)))}</div>}
      {cual === 'marco' && car === 'servidor' && ids.length ? <p className="ps-es1"><b>Forma del marco:</b> {[['camiseta', 'Camiseta'], ['cadena', 'Cadena']].map(([e, t]) => <button type="button" key={e} aria-pressed={est === e} onClick={async () => { const m = await guarda('marco', car, (mk && mk.elegido) || '', e); if (m) setMsg(m); }}>{t}</button>)}</p> : null}
      {cual === 'tag' ? (N.length ? (
        <section className="iv-ma tg"><h3 className="gr">Los TAGs se ganan</h3><p>No se compran: salen compitiendo.{con ? ' Te faltan ' + N.length + ' en esta tarjeta.' : ''}</p><Boton chico aria-expanded={verN} onClick={() => { if (verN) { setMas(false); setBusca(''); setFil(''); } else setMas(true); }}>{verN ? 'Cerrar la lista' : 'Ver cómo se ganan'}</Boton>
          {verN ? <div className={'ps-gr r-tag k-' + car[0]}>{N.filter(buscado).map((x) => celda(x, String(x.d || '').replace(/\.$/, ''), ''))}</div> : null}</section>
      ) : null) : cual === 'marco' ? (N.length ? (
        <section className="iv-ma"><h3 className="gr">¿Quieres más?</h3><p>Los marcos se ganan. Toca uno y míralo puesto.</p><div className="ps-gr r-marco">{N.map((x) => celda(x, x.como, ''))}</div><Boton chico onClick={() => ir('pase')}>Ir al Pase</Boton></section>
      ) : null) : quieres}
      {pes === 'nom' ? <section className="iv-ma"><h3 className="gr">El color de tu nombre</h3><p>Se ve en tu perfil, en el Ranking y cuando comentas. Es del nivel 23 del Pase, con Premium.</p><Boton chico onClick={() => ir('pase/premium')}>Elegir el color</Boton></section> : null}
      {conjuntos}
    </>
  );
  const falla = con && yo0 === null;
  return (
    <section className="ps-in" id="psin" aria-labelledby="psi1" ref={raiz}><h1 className="gr" id="psi1">Inventario</h1>
      <div className="ps-iz"><div className="ps-is"><div className="ps-ix">{izq()}</div><div className="ps-iy" role="status">{dicho}</div></div></div>
      <div className="ps-id"><div>
        {falla ? <p className="ps-pv"><b>No pude traer lo tuyo.</b> <button type="button" className="lk" onClick={() => setVuelta((n) => n + 1)}>Probar de nuevo</button></p>
          : nadie ? (
            <><p className="ps-ii">Aquí queda todo lo que te pones. Está vacío porque acabas de llegar: con dos pasos ya tienes tus dos primeras tarjetas.</p>
              <ol className="ps-v2"><li><span className="gr">1</span><div><h2 className="gr">Verifícate</h2><p>Te da tu tarjeta de Servidor. Es gratis y se hace una vez.</p><Boton chico onClick={() => ir('cuenta/verificar')}>Verificarme</Boton></div></li>
                <li><span className="gr">2</span><div><h2 className="gr">Llega al nivel 1 del Pase</h2><p>Con una o dos tareas ya llegas, y te da tu tarjeta de Temporada.</p><Boton chico tono="v" onClick={() => ir('pase/tareas')}>Ver mis Tareas</Boton></div></li></ol></>
          ) : (
            <>{con ? null : <p className="ps-pv"><b>Estás probando con la tarjeta de {quien}.</b> <button type="button" className="lk" onClick={entrar}>Entra y usa la tuya</button></p>}
              <div className="ps-pt" role="group" aria-label="Partes de tu inventario">{RAN.map(([q, n]) => <button type="button" key={q} aria-pressed={pes === q} onClick={() => abre(q)}><b className="gr">{n}</b><span>{resumen[q]}</span></button>)}
                {PARTES.map(([q, n]) => <button type="button" key={q} aria-pressed={pes === q} onClick={() => abre(q)}><b className="gr">{n}</b><span>{SUB[q].map(nPuesto).find(Boolean) || VACIAS[q]}</span></button>)}</div>
              <div className="ps-pc">{con && yo0 === undefined ? <p role="status">Cargando lo tuyo…</p> : cuerpo()}</div></>
          )}
      </div></div></section>
  );
}
