// ✅ DECISIONES Y REPORTES del Dashboard nuevo (28/12/2026): `dec()`, `rep()` y la tarjeta de decisión del artifact, con todo lo que hoy
// espera respuesta: quién es quién, reportes de llaves y ligas, imágenes, videos, pedidos, frenados y sin grabar.
//
// · La lista es la de siempre (`itemsBandeja()`), y cada cosa se contesta por su ruta de siempre: el servidor no cambió.
// · Lo que no se puede deshacer pide dos toques; lo que sí, deja «Deshacer» arriba, donde se ve lo último que hiciste.
// · Un asistente ve sólo lo que su rol contesta: el Worker ya no le manda lo demás.
import { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { quieto } from '../../anima.js';
import { usarCss } from '../../css.js';
import { contiene, itemsBandeja, firmaDe, kViendo, sinMarcas, BANDERA_RE, planoB, CAUSAS } from '../../dashboard.jsx';
import { ARREGLOS } from '../../dash_crewcarta.jsx';
import { useCrews } from '../../crews.js';
import { limpio, siglaDe } from '../../liga.js';
import { Barras, Bt, Caja, Ini, Lo, Tab, cls, mil, pide, pideTanda, pl, porque, useDosToques } from './dash_nucleo.jsx';
import { ORDEN, SUB, TP, causaT, comunesDe, conLotes, conNombrado, cuando, deReporte, dice, diceIgual, guardaPosp, leePosp, may, mesCorto, paisDe, punto, sinIc, suya, vista } from './dash_decidir_util.js';
import { Evid, abrir, srcDe } from './dash_decidir_evid.jsx';
import { CorregirLiga, CorregirLlave } from './dash_decidir_corregir.jsx';
import { Ficha } from './dash_decidir_ficha.jsx';
import { Ventana } from './dash_consola.jsx';
import css from './dash_decidir.css?inline';

export { Ficha };
const Extra = lazy(() => import('./dash_extra.jsx'));
const MOTIVOS = ['No es apropiada para la Liga', 'Es de otra persona', 'Tiene datos personales', 'No se ve bien'], DIA = 864e5;
const TITH = { otras: 'Otras respuestas', causas: '¿Qué pasó?', motivos: '¿Por qué no va?', corregir: '¿Qué estaba mal?', lista: '¿Quién es?', nota: 'Una nota para el equipo' };
//: lo que se elige en «Qué ver» y no son casos por contestar
const OTRAS = ['hecho', 'luego', 'solas', 'vigila', 'yase'];
/** Un caso se contesta SIEMPRE en una sola pantalla (29/12/2026, Dlx: «la idea es que todo se vea en una pantalla»; 30/12: «la evidencia lo
 *  muestra abajo y es muy incómodo»). Desde 741 px, la pregunta a un lado y su prueba al otro; en el celular, a pantalla entera: la pregunta
 *  arriba, la evidencia al medio y las respuestas fijas abajo (`.dd-foco`) */
const MQ = '(min-width:741px)';
//: la lista lleva «Qué ver» en su columna sólo donde entra: en la tableta es un renglón, como en el celular
const ANCHA = '(min-width:1181px)';
function useGrande(q = MQ) {
  const [g, setG] = useState(() => window.matchMedia(q).matches);
  useEffect(() => { const m = window.matchMedia(q), f = () => setG(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, [q]);
  return g;
}
/** Dónde empieza la caja en la página: con eso el CSS le da el alto justo que queda en la pantalla */
function useCaja(si, baja, donde) {
  const r = useRef(null);
  useLayoutEffect(() => {
    const e = r.current;
    if (!e || !si) return undefined;
    // en una pantalla baja, la caja empieza debajo de la cabecera y la página se acomoda sola al entrar
    const f = () => { const y = (baja && window.innerHeight < 800 ? 82 : Math.round(e.getBoundingClientRect().top + window.scrollY)) + 'px'; if (e.style.getPropertyValue('--y') !== y) e.style.setProperty('--y', y); };
    f(); window.addEventListener('resize', f); const t = setTimeout(f, 400);
    return () => { window.removeEventListener('resize', f); clearTimeout(t); };
  });
  // después de que la página, al cambiar de dirección, vuelva arriba: si no, la última fila de respuestas quedaba cortada
  useEffect(() => {
    if (!si || !baja) return undefined;
    const t = setTimeout(() => { const e = r.current; if (e && window.innerHeight < 800) window.scrollTo(0, Math.round(e.getBoundingClientRect().top + window.scrollY) - 82); }, 60);
    return () => clearTimeout(t);
  }, [si, baja, donde]);
  return r;
}
//: el número de una cuenta de Discord no se muestra
const sinNum = (t) => String(t).replace(/\s*\(\d{15,20}\)/g, '');
/** Desde cuándo espera la más vieja de un grupo */
const desde = (xs) => { const p = xs.reduce((a, v) => ((v.viejoD || 0) > (a.viejoD || 0) ? v : a), xs[xs.length - 1]), s = p ? mesCorto(p.d) : ''; return /^(Hoy|Ayer|El )/.test(s) ? 'Desde ' + s[0].toLowerCase() + s.slice(1).replace(/,.*$/, '') : s; };
const abierto = (r) => r.estado === '' || r.estado === 'no_pude';
const ESTR = { corregir: 'Se corrige en la próxima vuelta', aplicado: 'Corregido', listo: 'Cerrado', prueba: 'Era una prueba' };

/** La prueba de cada tipo (`prueba()` del artifact) */
function Prueba({ v, liga, nota }) {
  if (v.t === 'quien') return <>{v.lados.length === 2 ? <div className="sf-ll"><span><i>{v.lados[0]}</i></span><span><i>{v.lados[1]}</i></span><b role="img" aria-label="Sin ganador">?</b>{v.final || !v.sig ? <span className="s o"><i>{v.final ? 'Campeón' : 'Sigue en la llave'}</i></span> : <span className="s"><i>{v.sig}</i></span>}</div> : v.lados.length ? <ul className="sf-pa">{v.lados.map((x) => <li key={x}><span>Compitió</span><b>{x}</b></li>)}</ul> : <ul className="sf-li"><li>{v.l[0]}</li></ul>}<p className="sf-pq0">{nota ? 'Tu aclaración: ' + nota : v.pq}</p></>;
  if (v.t === 'persona' || (v.t === 'pedido' && v.x && v.y)) {
    const ped = v.t === 'pedido', y = v.y;
    return <div className="sf-pe"><div><small>{ped ? 'Ahora' : v.et[0]}</small><b className={cls('gr', v.x.length > 14 && 'l')}>{v.x}</b></div><i className="sf-fl" aria-hidden="true" /><div><small>{ped ? 'Pide' : v.et[1]}</small><b className={cls('gr', y.length > 14 && 'l')}>{y || 'Nadie parecido'}</b></div><p>{nota ? 'Tu aclaración: ' + nota : ped ? v.ojo || (v.texto ? '«' + v.texto + '»' : '') : v.pq || v.resto[0]}</p></div>;
  }
  if (v.t === 'reporte' || v.t === 'pedido') return <div className="sf-re"><Ini k={v.t === 'pedido' ? v.cara : v.dek} n={v.de} z={52} /><div><p className="sf-gl"><b>{v.de}:</b> {v.t === 'pedido' ? v.texto || 'No escribió nada más.' : v.c}</p>{v.t === 'pedido' ? <p>{v.ojo || punto(v.sub)}</p> : v.bot ? <p>{v.bot}</p> : null}</div></div>;
  if (v.t === 'imagen') return <div className={cls('sf-im', v.cual !== 'fondo' && 'con')}>{v.src ? <img src={srcDe(v.cual, v.src)} alt={'La imagen que mandó ' + v.de} /> : <p>La tarjeta entera está en la evidencia, con su gente.</p>}</div>;
  if (v.t === 'video') return <div className="sf-im v">{v.mini ? <img src={v.mini} alt="" /> : null}<button type="button" aria-label="Ver el video" onClick={() => abrir(v.link)}><i /></button><div><b className="gr">{v.vi}</b><span>{v.vd}</span></div></div>;
  if (v.t === 'lote') return <ul className="sf-pa">{v.cada.slice(0, 4).map((p) => <li key={p.id}><span>{p.ev}{p.sv ? ', ' + siglaDe(p.sv) : ''}</span><b>{p.nom}</b></li>)}</ul>;
  return <ul className="sf-li">{v.l.slice(0, 3).map((x) => <li key={x}>{x}</li>)}{nota ? <li>Tu aclaración: {nota}</li> : null}</ul>;
}

/** «¿Quién es?»: buscar en la Lista, con los de la misma bandera primero */
function BuscaLista({ p, lista, ocup, elegir }) {
  const nom = (String(p.que || '').match(/«([^»]+)»/) || [])[1] || '', [q, setQ] = useState(() => sinMarcas(nom)), ban = (nom.match(BANDERA_RE) || [])[0] || '', k = planoB(q);
  const xs = k.length < 2 ? [] : (lista || []).filter(([n]) => planoB(n).includes(k)).sort((a, b) => (ban ? b[0].includes(ban) - a[0].includes(ban) : 0) || planoB(a[0]).indexOf(k) - planoB(b[0]).indexOf(k) || a[0].length - b[0].length).slice(0, 8);
  return (
    <><input type="search" value={q} placeholder="Escribe su nombre" aria-label="Escribe su nombre" onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && xs[0]) { e.preventDefault(); elegir(xs[0][0]); } }} />
      {xs.map(([n, pais]) => { const b = (n.match(BANDERA_RE) || [])[0] || ''; return <Bt key={n} k="k" disabled={ocup} onClick={() => elegir(n)}>{sinMarcas(n)}<small>{pais || paisDe(n) || 'Sin país'}{ban ? (b === ban ? ', misma bandera' : b ? ', otra bandera' : ', sin bandera') : ''}</small></Bt>; })}
      {xs.length ? null : <p className="sf-hp">{k.length < 2 ? 'Escribe dos letras o más.' : 'Nadie de la Lista se llama así.'}</p>}</>
  );
}

function Hoja({ v, D, T, todas }) {
  const h = T.hoja, [libre, setLibre] = useState(''), txt = T.notas[v.id] || '';
  if (!h) return null;
  let c = null;
  if (h === 'otras') {
    c = <>{(todas ? [] : v.extras).map((r) => <Bt key={r.t} k={cls('k', T.seg === v.id + ':' + r.t && 'm')} disabled={T.ocup} onClick={() => T.toca(v, r)}>{T.seg === v.id + ':' + r.t ? '¿Seguro?' : r.t}<small>{r.d}</small></Bt>)}
      {v.x0.tipo === 'quien' && !v.x0.mal ? <input value={T.acl[v.id] || ''} maxLength={300} placeholder="Aclara tu respuesta, si hace falta" aria-label="Aclara tu respuesta" onChange={(e) => T.aclara(v.id, e.target.value)} /> : null}
      {todas ? <><Bt k="k" disabled={T.ocup} onClick={() => T.tomar(v)}>{T.mio(v.id) ? 'Soltarla' : 'La tomo yo'}<small>{T.mio(v.id) ? 'Otra persona del equipo la puede ver' : 'El equipo ve que la tienes tú'}</small></Bt><Bt k="k" onClick={() => T.ponHoja('nota')}>Dejar una nota<small>Sólo la ve el equipo</small></Bt></>
        : <p className="sf-hp"><Bt k="tx" disabled={T.ocup} onClick={() => T.tomar(v)}>{T.mio(v.id) ? 'Soltarla' : 'La tomo yo'}</Bt><Bt k="tx" onClick={() => T.ponHoja('nota')}>Dejar una nota</Bt></p>}</>;
  } else if (h === 'causas') c = CAUSAS.map(([k, t]) => <Bt key={k} k="k" disabled={T.ocup} onClick={() => T.cierra(v, k)}>{t}</Bt>);
  else if (h === 'motivos') {
    c = <>{(v.cual === 'carta' ? ARREGLOS : MOTIVOS).map((m) => <Bt key={m} k="k" disabled={T.ocup} onClick={() => T.imagen(v, false, m)}>{m}</Bt>)}
      {v.cual === 'carta' ? <><input value={libre} maxLength={120} placeholder="Otra cosa: escribe qué arreglar" aria-label="Qué tiene que arreglar" onChange={(e) => setLibre(e.target.value)} /><Bt k="v" disabled={T.ocup || !libre.trim()} onClick={() => T.imagen(v, false, libre.trim())}>Mandarlo a arreglar</Bt></> : null}</>;
  } else if (h === 'lista') c = <BuscaLista p={v.x0.p} lista={(D.d.decidir || {}).lista} ocup={T.ocup} elegir={(n) => T.decide(v, 'Es ' + sinMarcas(n))} />;
  else if (h === 'nota') c = <><textarea rows="2" value={txt} maxLength={300} placeholder="Sólo la ve el equipo" aria-label="Nota para el equipo" onChange={(e) => T.escribe(v.id, e.target.value)} /><Bt k="v" disabled={T.ocup || !txt.trim()} onClick={() => T.guardaNota(v)}>Guardar la nota</Bt></>;
  else if (h === 'corregir') {
    const P = { r: v.x0.r, D, de: v.de, ocup: T.ocup, manda: (cs, t) => T.corrige(v, cs, t), cerrar: () => T.cierra(v, 'no_corresponde') };
    c = String(v.x0.r.llave).startsWith('liga:') ? <CorregirLiga {...P} /> : <CorregirLlave {...P} hermanos={T.hermanos(v.x0.r)} />;
  }
  return <div className="sf-ho"><h3 className="gr">{todas && h === 'otras' ? 'Más' : TITH[h]}</h3><div>{c}</div></div>;
}

/** Todas las respuestas, en el orden en que se numeran. «Dejar para después» no va: para eso está «Después» */
const todasDe = (v) => v.r.concat(v.extras).filter((r) => r.op !== 'Dejar para después');
/** La tarjeta (`carta(x)`); en la lista va con `en` (`carta(x, 1)`), y contestando seguidas, con `todas` las respuestas a la vista */
function Carta({ v, D, T, ev, todas, medio }) {
  const R = todas ? todasDe(v) : v.r, mio = T.mio(v.id), mira = T.mira(v.id), acl = (T.acl[v.id] || '').trim();
  return (
    <article className={cls('sf-de t-' + v.t, T.hoja === 'corregir' && 'dd-lar')} aria-label={v.q} tabIndex={todas ? -1 : undefined}>
      <header>{v.sv ? <Lo sv={v.sv} z={40} /> : v.cara ? <Ini k={v.cara} n={v.de} z={40} /> : v.logo && v.cual === 'carta' ? <img className="sf-lo" style={{ '--z': '40px' }} src={v.logo} alt="" /> : <Lo z={40} />}
        <p><b>{v.ev}</b><span>{v.f ? v.f + '. ' : ''}{v.d ? <span className={v.v ? 'v' : undefined}>{mesCorto(v.d)}</span> : null}{mio ? '. La tienes tú' : T.toma(v.id) ? '. La tomó ' + T.toma(v.id) : mira ? '. ' + mira + ' la mira ahora' : ''}</span></p>
        {todas ? null : <Bt k="vl" onClick={() => ev.current && ev.current.scrollIntoView({ behavior: quieto() ? 'auto' : 'smooth', block: 'start' })}>Evidencia</Bt>}</header>
      <h2 className="gr">{v.q}</h2>{medio ? <div className="dd-med"><div className="sf-pr"><Prueba v={v} liga={D.liga} nota={acl} /></div>{medio}</div> : <div className="sf-pr"><Prueba v={v} liga={D.liga} nota={acl} /></div>}
      <Hoja key={T.hoja} v={v} D={D} T={T} todas={todas} />
      <div className={cls('sf-ch', v.t === 'quien' && R.length === 2 && 'dos', R.length === 3 && !todas && 'tres', R.length === 1 && 'uno', (R.length > 3 || (todas && R.length > 2)) && 'dd-muc')}>{R.length ? R.map((r, i) => { const s = T.seg === v.id + ':' + r.t, t = s ? '¿Seguro?' : r.t; return <button key={r.t} type="button" disabled={T.ocup} className={cls(r.s && 's', s && 'm', r.pel && !s && 'pel')} onClick={() => T.toca(v, r)}>{todas && i < 9 ? <kbd aria-hidden="true">{i + 1}</kbd> : null}<b className={cls('gr', t.length > 26 ? 'l xl' : t.length > 16 ? 'l' : t.length > 11 && 'm')}>{t}</b><small>{s ? 'Toca otra vez' : r.d}</small></button>; }) : <p>Ésta no trae respuestas para elegir. Déjala para después o deja una nota.</p>}</div>
      <div className="sf-pi">{T.hoja ? <span /> : <Bt k="tx" onClick={() => T.despues(v)}>Después</Bt>}<Bt k="tx" aria-expanded={!!T.hoja} onClick={() => T.ponHoja(T.hoja === 'nota' || T.hoja === 'lista' ? 'otras' : T.hoja ? '' : 'otras')}>{T.hoja ? 'Volver' : todas ? 'Más' : v.extras.length ? 'Otras respuestas' : 'Más'}</Bt></div>
    </article>
  );
}
/** Lo que ya se ve: quitarlo con dos toques y con su motivo */
function YaSeVe({ D, quita, seg, ocup }) {
  const { todas } = useCrews('todas'), [m, setM] = useState(MOTIVOS[0]), [n, setN] = useState(4), f = D.d.filtro || {}, c = f.cuenta;
  const L = (f.vivos || []).map((x) => ({ k: 'v' + (x.tipo || '') + x.quien, a: x.k ? D.liga.nombreDe(x.k) : 'Una cuenta', b: x.tipo === 'foto' ? 'Su foto de tarjeta' : 'El fondo de su perfil', src: srcDe(x.tipo === 'foto' ? 'foto' : 'fondo', x.url), va: x.tipo === 'foto' ? ['dueno/foto-carta', { quien: x.quien, si: false }] : ['dueno/fondo', { quien: x.quien, si: false }], t: x.t }))
    .concat(((D.d.crews_logos || {}).vistos || []).map((x) => ({ k: 'l' + x.id, a: x.nombre, b: 'Logo de la crew', src: x.url, va: ['dueno/crew', { que: 'logo', crew: x.id, url: x.url, si: false }], t: x.t })),
      ((todas && todas.crews) || []).filter((x) => x.carta).map((x) => ({ k: 'c' + x.id, a: x.nombre, b: 'Tarjeta de la crew', src: x.logo, va: ['dueno/crew', { que: 'carta', crew: x.id, quitar: true }], t: 0, fijo: 'La quitó la Liga' })));
  return (
    <Caja t="Lo que ya se ve">{c && c.ok + c.no + c.revisar ? <p>El filtro aprobó {mil(c.ok)}, frenó {mil(c.no)} y te pasó {mil(c.revisar)}.</p> : null}
      {L.length ? <><label className="sf-in2"><span>Si la quitas, ¿por qué?</span><select value={m} onChange={(e) => setM(e.target.value)}>{MOTIVOS.map((x) => <option key={x}>{x}</option>)}</select></label>
        <ul className="sf-fs">{L.slice(0, n).map((x) => <li key={x.k}>{x.src ? <img className="dd-mini" src={x.src} alt="" loading="lazy" /> : null}<div><b>{x.a}</b><span>{x.b}{x.t ? '. ' + cuando(x.t) : ''}</span></div><Bt k={cls('f', seg === x.k && 'm')} disabled={ocup} onClick={() => quita(x, x.fijo || m)}>{seg === x.k ? '¿Seguro?' : 'Quitar'}</Bt></li>)}</ul>{L.length > n ? <Bt k="f" onClick={() => setN(n + 10)}>Ver {Math.min(10, L.length - n)} más</Bt> : null}</> : <p>No hay imágenes nuevas a la vista.</p>}</Caja>
  );
}

function SirveEscribir({ F: f, des, ocup }) {
  if (!f || !f.num) return null;
  const { escritos, volvieron, sin, solos } = f.num, q = (x) => (x.n ? limpio(x.n) : siglaDe(x.sv));
  return <Caja t="¿Sirve escribirles?">{escritos + sin ? <><p>Le escribieron a {pl(escritos, 'persona', 'personas')} y {volvieron === 1 ? 'volvió' : 'volvieron'} {mil(volvieron)}. A {mil(sin)} nadie le escribió, y {solos === 1 ? 'volvió' : 'volvieron'} {mil(solos)}.</p>{(f.volv || []).length ? <ul className="sf-fs">{f.volv.map((x, i) => <li key={i}><div><b>{q(x)}</b><span>Volvió {x.dias ? pl(x.dias, 'día', 'días') + ' después' : 'el mismo día'}{x.esc ? '' : ', sin que le escribieran'}</span></div></li>)}</ul> : null}</> : <p>Todavía no hay avisos para contar.</p>}
    {(f.esc || []).length ? <><h4>Ya les escribieron</h4><ul className="sf-fs">{f.esc.map((x) => <li key={x.i}><div><b>{q(x)}</b>{x.por ? <span>{x.por}</span> : null}</div><Bt k="f" disabled={ocup} onClick={() => des(x.i)}>Deshacer</Bt></li>)}</ul></> : null}<p>Salen dos por semana como mucho. A cada quien se le compara con su propio ritmo.</p></Caja>;
}

export default function Decidir({ D, area, partes = [], despues: abajo = null }) {
  usarCss('n-dash-decidir', css);
  const { d, liga, ve, di, cambiarD } = D, rep = area === 'reportes', enHoy = area === 'hoy', yo = d.yo, p1 = partes[0] ? decodeURIComponent(partes[0]) : '', grande = useGrande(), ancha = useGrande(ANCHA), segu = !enHoy && (p1 === 'seguidas' || (!!p1 && !SUB[p1] && (!rep || /^r/.test(p1)))), p0 = p1 === 'seguidas' ? '' : p1, grupo = p1 === 'seguidas' && TP[partes[1]] ? partes[1] : '';
  const [fil, setFil] = useState(SUB[p0] || grupo), [q, setQ] = useState(''), [ab, setAb] = useState(!SUB[p0] && p0 ? p0 : null), [hoja, setHoja] = useState(''), [sel, setSel] = useState(null), [vis, setVis] = useState(20);
  const [ul, setUl] = useState(null), [mias, setMias] = useState([]), [posp, setPosp] = useState(leePosp), [sueltas, setSueltas] = useState(() => new Set()), [sueltos, setSueltos] = useState(() => new Set()), [fuera, setFuera] = useState(() => new Set());
  const [notas, setNotas] = useState({}), [acl, setAcl] = useState({}), [ocup, setOcup] = useState(false), [seg, dos] = useDosToques(), [fic, setFic] = useState(''), [nLote, setNLote] = useState(''), [solasN, setSolasN] = useState(20), [cer, setCer] = useState(p0 === 'cerrados'), [van, setVan] = useState(0);
  const caja = useCaja(grande && !enHoy, segu, area + partes.join('/')), evH = useRef(null), cabH = useRef(null), bus = useRef(null), dec = d.decidir || {}, resp = dec.respuestas || {}, edita = ve('reportes'), dA = useRef(d); dA.current = d;
  useEffect(() => { setAb(!SUB[p0] && p0 ? p0 : null); setHoja(''); setSel(null); }, [rep]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (grupo) { setFil(grupo); setAb(null); } }, [grupo]);

  const ver = { quien: ve('decidir'), llave: ve('reportes') || ve('reportes_cerrar'), imagen: ve('fondos'), video: ve('videos') || ve('fondos'), pedido: ve('reportes_cerrar'), freno: edita && !!d.frenado, grab: edita && !!d.sin_grabar };
  const todo = useMemo(() => conLotes(itemsBandeja(d.decidir ? { ...d, decidir: { ...d.decidir, preguntas: (d.decidir.preguntas || []).map((p) => conNombrado(p, d.decidir.lista)) } } : d, ver, sueltas, liga), sueltos, !/^viejo:/.test(ab || '')).map((x) => vista(x, liga, ve)), [d.decidir, d.reportes, d.fondos, d.fotos_carta, d.crews_logos, d.crews_cartas, d.videos, d.pedidos, d.frenado, d.sin_grabar, sueltas, sueltos, liga, segu && !/^viejo:/.test(ab || '')]); // eslint-disable-line react-hooks/exhaustive-deps
  // 🔎 la que se busca con Ctrl K o llega en un enlace puede estar dentro de un montón: ese montón se abre de a una
  useEffect(() => { const m = /^q/.test(p1) && !todo.some((v) => v.id === p1) && todo.find((v) => v.t === 'lote' && v.x0.ps.some((p) => 'q' + p.id === p1)); if (m) setSueltos((s) => new Set(s).add(m.x0.tp)); if (/^q/.test(p1)) setAb(p1); }, [p1]); // eslint-disable-line react-hooks/exhaustive-deps
  const dormida = (v) => { const y = posp[v.id]; return !!y && y.hasta > Date.now() && y.f === firmaDe(v.x0); };
  const Q = todo.filter((v) => !dormida(v)), pd = todo.filter(dormida), cs = d.casos || {}, kv = kViendo;
  const toma = (k) => { const t = (cs[kv(k)] || {}).tomo; return t && t.por !== yo ? t.por : ''; }, mio = (k) => { const t = (cs[kv(k)] || {}).tomo; return !!t && !!yo && t.por === yo; };
  const mira = (k) => { const m = (d.viendo || []).find((x) => x.k === kv(k) && x.por !== yo && Date.now() - x.t < 6e5); return m ? m.por : ''; };
  const cu = (v) => (v.t === 'lote' || v.x0.mal ? v.x0.ps.length : 1), suma = (L) => L.reduce((a, v) => a + cu(v), 0);
  const QR = Q.filter((v) => v.t === 'reporte'), pan = !rep && !segu && OTRAS.includes(fil), L0 = rep ? QR : pan ? [] : fil === 'viejo' ? Q.filter((v) => v.v) : fil === 'mio' ? Q.filter((v) => mio(v.id)) : TP[fil] ? Q.filter((v) => v.t === fil) : Q;
  const L = q.trim() ? L0.filter((v) => contiene([v.nom, v.sub, v.ev, v.q, v.sv, siglaDe(v.sv), ((liga.svs || {})[v.sv] || {}).nombre].concat(v.busca).filter(Boolean), q)) : L0;
  const abK = segu && !L.some((v) => v.id === ab) ? (L[0] || {}).id : ab;
  // en el celular ocupa la pantalla entera: lo de atrás no se desliza
  useEffect(() => { if (!segu || grande) return undefined; const e = document.documentElement, y = e.style.overflow; e.style.overflow = 'hidden'; return () => { e.style.overflow = y; }; }, [segu, grande]);
  // la que se ve queda fija: si entra otra mientras la lees, no te la cambia
  useEffect(() => { if (segu && abK && abK !== ab) setAb(abK); }, [segu, abK]); // eslint-disable-line react-hooks/exhaustive-deps

  // 👀 quién lo está mirando: se avisa si te quedas en él un segundo y medio, y cada 30 segundos mientras se ve. Pasar de largo (la J, o
  // contestar rápido) no avisa: era un pedido por caso, y el servidor deja 180 por minuto a cada quien
  useEffect(() => {
    if (!abK || sel || !segu) return undefined;
    let vivo = true;
    const f = () => { if (document.visibilityState === 'visible') pide('dueno/viendo', { k: kv(abK) }).then((j) => { if (vivo && j.ok && j.viendo) cambiarD({ viendo: j.viendo }); }); };
    const t0 = setTimeout(f, 1500), id = setInterval(f, 30000);
    return () => { vivo = false; clearTimeout(t0); clearInterval(id); };
  }, [abK, !!sel, segu]); // eslint-disable-line react-hooks/exhaustive-deps

  const abre = (k) => { setAb(k); setHoja(''); if (k && !segu) D.va(area + '/seguidas'); };
  const alaLista = () => { setHoja(''); D.va(area); };
  // al contestar una, se abre la que sigue, así no hay que buscarla
  const sigue = (id) => { const i = L.findIndex((v) => v.id === id), n = L[i + 1] || L[i - 1]; if (abK === id) { setHoja(''); setAb(n && n.id !== id ? n.id : null); } };
  const listo = (v, t, des, extra) => {
    const u = { id: v ? v.id : 'g' + Date.now(), t, des, sv: v ? v.sv : '', nom: v && v.t !== 'quien' ? '' : v ? v.nom : '', ev: v ? v.ev : '', c: Date.now() };
    setUl(u); setVan((n) => n + 1); setMias((xs) => (extra === 'srv' ? xs : [u].concat(xs.filter((x) => x.id !== u.id)).slice(0, 40)));
    if (v) sigue(v.id);
  };
  // el pedido: una vez a la vez, y si falla lo escrito queda donde estaba
  const corre = async (f) => { if (ocup) return; setOcup(true); try { await f(); } finally { setOcup(false); } };
  const mal = (j, e) => di({ mal: true, t: (e && e[j.error]) || porque(j) });
  const deshecho = (t = 'Listo, volvió a la lista.') => { setUl(null); setVan((n) => Math.max(0, n - 1)); di({ t }); };

  const desR = (id) => corre(async () => { const j = await pide('dueno/decidir', { id, borrar: true }); if (!j.ok) { mal(j); return; } cambiarD({ decidir: j.decidir }); deshecho(); if (segu) { setHoja(''); setAb('q' + id); } });
  const decide = (v, r) => corre(async () => {
    const j = await pide('dueno/decidir', { id: v.x0.p.id, r, nota: (acl[v.id] || '').trim() });
    // la que el bot cerró solo mientras la leías: sale de la lista y entra la que sigue
    if (/ya no está/.test(j.error)) { cambiarD({ decidir: Object.assign({}, dA.current.decidir, { preguntas: ((dA.current.decidir || {}).preguntas || []).filter((p) => p.id !== v.x0.p.id) }) }); sigue(v.id); di({ t: 'Esa ya se resolvió sola. Va la que sigue.' }); return; }
    if (!j.ok) { mal(j); return; }
    cambiarD({ decidir: j.decidir }); listo(v, dice(r), () => desR(v.x0.p.id), 'srv');
  });
  const lento = (si) => { if (si) di({ t: 'Van muchas seguidas: el servidor pide esperar unos segundos. No cierres.' }); };
  // de a una, como si se tocaran a mano: el objeto y el ciclo no saben que fueron juntas
  const lote = async (ps, r, nota) => {
    let u = null, bien = [], no = 0;
    for (const p of ps) { const j = await pideTanda('dueno/decidir', { id: p.id, r: typeof r === 'function' ? r(p) : r || p.sug, nota }, lento); if (j.ok) { u = j.decidir; bien.push(p.id); } else no += 1; } // eslint-disable-line no-await-in-loop
    if (u) cambiarD({ decidir: u });
    return { bien, no };
  };
  const desLote = (ids) => corre(async () => { let u = null, no = 0; for (const id of ids) { const j = await pideTanda('dueno/decidir', { id, borrar: true }, lento); if (j.ok) u = j.decidir; else no += 1; } if (u) cambiarD({ decidir: u }); if (no) di({ mal: true, t: pl(no, 'no se pudo deshacer', 'no se pudieron deshacer') + '.' }); else deshecho('Listo, volvieron a la lista.'); }); // eslint-disable-line no-await-in-loop
  const reportes = (j) => cambiarD(Object.assign({ reportes: j.reportes || [] }, j.reportes_causas ? { reportes_causas: j.reportes_causas } : {}));
  const corrige = (v, cuerpos, t) => corre(async () => {
    let u = null, no = null;
    for (const c of cuerpos) { const j = await pide('dueno/reporte', c); if (j.ok) u = j; else no = j; } // eslint-disable-line no-await-in-loop
    if (u) reportes(u);
    if (no) { mal(no); if (!u) return; }
    listo(v, t || 'Corregido');
  });
  const cierra = (v, causa) => corrige(v, [{ id: v.x0.r.id, accion: causa === 'prueba' ? 'prueba' : 'listo', causa }], 'Cerrado. ' + causaT(causa));
  const aplicaSug = (r) => { const s = r.evid.sugerencia; return Object.assign({ id: r.id, accion: 'nombre', n: r.llave, nombre: s.nombre }, s.reporta ? { reporta: true } : { es: s.es }); };
  const saca = (v) => { const { cual, f, x } = v.x0.img, D0 = dA.current; return cual === 'fondo' ? { fondos: (D0.fondos || []).filter((y) => y.quien !== f.quien) } : cual === 'foto' ? { fotos_carta: (D0.fotos_carta || []).filter((y) => y.quien !== f.quien) } : cual === 'logo' ? { crews_logos: Object.assign({}, D0.crews_logos, { pend: D0.crews_logos.pend.filter((y) => y.id !== x.id) }) } : { crews_cartas: D0.crews_cartas.filter((y) => y.id !== x.id) }; };
  const delSrv = (j) => ['fondos', 'fotos_carta', 'filtro'].reduce((o, k) => (j[k] ? Object.assign(o, { [k]: j[k] }) : o), {});
  const imagen = (v, si, motivo) => corre(async () => {
    const { cual, f, x } = v.x0.img, m = si ? '' : motivo;
    const j = await (cual === 'logo' ? pide('dueno/crew', { que: 'logo', crew: x.id, url: x.url, si, motivo: m }) : cual === 'carta' ? pide('dueno/crew', { que: 'carta', crew: x.id, v: x.v, si, motivo: m }) : pide(cual === 'foto' ? 'dueno/foto-carta' : 'dueno/fondo', { quien: f.quien, si, motivo: m }));
    if (!j.ok) { mal(j, { cambio: 'Mandaron otra mientras la mirabas. Actualiza la página.' }); return; }
    cambiarD(Object.assign(saca(v), delSrv(j))); listo(v, si ? 'Aprobada: ' + v.f.toLowerCase() : 'No va. ' + motivo);
  });
  const quita = (x, motivo) => dos(x.k, () => corre(async () => {
    const j = await pide(x.va[0], Object.assign({}, x.va[1], { motivo }));
    if (!j.ok) { mal(j, { cambio: 'Ya la cambiaron. Actualiza la página.' }); return; }
    cambiarD(Object.assign(delSrv(j), x.k[0] === 'l' ? { crews_logos: Object.assign({}, dA.current.crews_logos, { vistos: dA.current.crews_logos.vistos.filter((y) => 'l' + y.id !== x.k) }) } : {}));
    listo(null, 'Quitada: ' + x.a + '. ' + motivo); if (x.k[0] === 'c') D.otraVez();
  }));
  const freno = (i, no) => pide('dueno/frenado', no ? { i, no: true } : { i }), grab = (i, no) => pide('dueno/sin-grabar', no ? { i, no: true } : { i });
  const NOESTA = { no_esta: 'Ya no está en la lista. Actualiza la página.' };
  const desF = (i) => corre(async () => { const j = await freno(i, true); if (!j.ok) { mal(j, NOESTA); return; } cambiarD({ frenado: j.frenado }); deshecho(); });

  const hace = (v, r) => {
    const x = v.x0, k = r.k || '';
    if (r.op !== undefined && k !== 'lote') { decide(v, r.op); return; }
    if (k === 'lote') { const ps = x.ps.filter((p) => !fuera.has(p.id)); corre(async () => { const { bien, no } = await lote(ps, r.op, (acl[v.id] || '').trim() || 'Cerrado en lote: evento de hace más de 14 días'); if (no) di({ mal: true, t: pl(no, 'no se pudo contestar', 'no se pudieron contestar') + '.' }); if (bien.length) listo(v, dice(r.op) + ', en ' + mil(bien.length), () => desLote(bien), 'srv'); }); return; }
    if (k === 'sueltas') { setSueltos((s) => new Set(s).add(x.tp)); setAb(null); return; }
    if (k === 'malsi') { setSueltas((s) => new Set(s).add(x.p.sec)); setAb(null); return; }
    if (k === 'malno') { corre(async () => { const n = (String(x.p.sec).match(/#(\d+)/) || [])[1] || ''; const j = await pide('dueno/llave-cuenta', { clave: String(x.p.sec).split(' · ').slice(0, 3).join(' · '), n, cuenta: false, motivo: 'la llave se leyó mal: ' + x.ps.length + ' batallas en «Final»' }); if (!j.ok) { mal(j); return; } if (j.llaves_cuenta) cambiarD({ llaves_cuenta: j.llaves_cuenta }); setPosp((o) => { const y = Object.assign({}, o, { [v.id]: { f: firmaDe(x), hasta: Date.now() + DIA } }); guardaPosp(y); return y; }); listo(v, 'No cuenta: sale en la próxima vuelta'); }); return; }
    if (k === 'sug') { corrige(v, [aplicaSug(x.r)], 'Corregido: ' + r.t); return; }
    if (k.startsWith('causa:')) { cierra(v, k.slice(6)); return; }
    if (k === 'nocuenta') { corrige(v, [{ id: x.r.id, accion: 'no_cuenta', causa: 'organizador', n: x.r.llave }], 'La llave #' + x.r.llave + ' no cuenta'); return; }
    if (k === 'frase') { corre(async () => { const kk = String(x.r.llave).slice(7), j = await pide('dueno/frase', { k: kk }); if (!j.ok) { mal(j); return; } try { window.dispatchEvent(new CustomEvent('lg:perfil-extra', { detail: kk })); } catch (e) { /* sin aviso */ } di({ t: j.quitadas ? 'Listo, su frase ya no se ve. Ahora cierra el reporte.' : 'Ese perfil no tiene frase. Puedes cerrar el reporte.' }); setHoja('causas'); }); return; }
    if (x.tipo === 'pedido') { corre(async () => { const j = await pide('dueno-pedido', { id: x.ped.id, si: k === 'si' }); if (!j.ok) { mal(j); return; } cambiarD({ pedidos: j.pedidos }); listo(v, k === 'si' ? r.t : 'No, y se le avisó'); }); return; }
    if (x.tipo === 'imagen') { imagen(v, true); return; }
    if (x.tipo === 'video') { corre(async () => { const j = await pide('dueno/video', { id: x.v[0], si: k === 'si' }); if (!j.ok) { mal(j); return; } cambiarD({ videos: (dA.current.videos || []).filter((y) => y[0] !== x.v[0]) }); listo(v, r.t + ': ' + v.vi); }); return; }
    if (k === 'copiar') { (navigator.clipboard ? navigator.clipboard.writeText(x.x.msg) : Promise.reject(new Error('no'))).then(() => di({ t: 'Copiado. Cámbiale lo que quieras antes de mandarlo.' }), () => di({ mal: true, t: 'No se pudo copiar. Está en la evidencia: cópialo a mano.' })); return; }
    if (k === 'escribi') { corre(async () => { const j = await freno(x.x.i); if (!j.ok) { mal(j, NOESTA); return; } cambiarD({ frenado: j.frenado }); listo(v, 'Ya le escribiste a ' + v.nom, () => desF(x.x.i), 'srv'); }); return; }
    if (k === 'listo') { corre(async () => { const j = await grab(x.x.i); if (!j.ok) { mal(j, NOESTA); return; } cambiarD({ sin_grabar: j.sin_grabar }); listo(v, 'Listo: ' + v.nom, () => corre(async () => { const j2 = await grab(x.x.i, true); if (!j2.ok) { mal(j2, NOESTA); return; } cambiarD({ sin_grabar: j2.sin_grabar }); setMias((xs) => xs.filter((y) => y.id !== v.id)); deshecho(); })); }); return; }
    if (k === 'link') abrir(v.link);
  };
  const toca = (v, r) => { if (r.hoja) { setHoja(r.hoja); return; } if (r.dos) dos(v.id + ':' + r.t, () => hace(v, r)); else hace(v, r); };
  const caso = (v, cuerpo, luego) => corre(async () => { const j = await pide('dueno/caso', Object.assign({ k: kv(v.id) }, cuerpo)); if (!j.ok) { mal(j); return; } cambiarD({ casos: j.casos }); luego(); });
  const despues = (v) => { const o = Object.assign({}, posp, { [v.id]: { f: firmaDe(v.x0), hasta: Date.now() + DIA } }); setPosp(o); guardaPosp(o); sigue(v.id); di({ t: 'Queda para mañana.', deshacer: () => vuelve(v.id) }); };
  const vuelve = (k) => { setPosp((o) => { const y = Object.assign({}, o); delete y[k]; guardaPosp(y); return y; }); di(null); };
  const sugi = (v) => v.sug || null, puedeSug = (v) => !!sugi(v) && (v.t === 'reporte' ? edita : ve('decidir'));
  const T = { hoja, ponHoja: setHoja, ocup, seg, toca, decide, cierra, imagen, corrige, mio, toma, mira, kv, notas, acl, fuera, abre, despues, sug: sugi, escribe: (k, t) => setNotas((o) => Object.assign({}, o, { [k]: t })), aclara: (k, t) => setAcl((o) => Object.assign({}, o, { [k]: t })),
    saca: (id) => setFuera((s) => { const o = new Set(s); if (o.has(id)) o.delete(id); else o.add(id); return o; }), hermanas: (p) => (dec.preguntas || []).filter((x) => x.sec === p.sec && !resp[x.id]), hermanos: (r) => (d.reportes || []).filter((x) => x.id !== r.id && x.llave === r.llave && abierto(x)),
    abreP: (p, sec) => { if (sec) setSueltas((s) => new Set(s).add(sec)); setFil(''); setQ(''); abre('q' + p.id); }, aplica: (v, s) => hace(v, s), tomar: (v) => { const s = mio(v.id); caso(v, { tomo: !s }, () => { setHoja(''); di({ t: s ? 'La soltaste.' : 'La tienes tú. Queda en «Las tuyas».' }); }); }, guardaNota: (v) => caso(v, { nota: (notas[v.id] || '').trim() }, () => { T.escribe(v.id, ''); setHoja(''); di({ t: 'Nota guardada. Está en la evidencia.' }); }),
    fichaDe: (v) => (v.x0.r ? v.x0.r.de : v.x0.ped ? v.x0.ped.k : v.x0.img && v.x0.img.f ? v.x0.img.f.k : ''), ficha: setFic };

  // ⌨️ J y K para moverse, A y R para imágenes y videos, H para dejarla, / para buscar
  const tec = useRef(null);
  tec.current = (e) => {
    const de = (e.composedPath && e.composedPath()[0]) || e.target;
    if (e.ctrlKey || e.metaKey || e.altKey || sel || fic || /^(INPUT|TEXTAREA|SELECT)$/.test((de && de.tagName) || '')) return;
    const k = e.key.toLowerCase(), i = L.findIndex((v) => v.id === abK), v = L[i], va = (n) => { if (L[n]) { e.preventDefault(); abre(L[n].id); } };
    if (segu && !ocup && k === 'z' && ul && ul.des) { e.preventDefault(); ul.des(); return; }
    if (segu && !ocup && v && !hoja && /^[1-9]$/.test(k)) { const r = todasDe(v)[Number(k) - 1]; if (r) { e.preventDefault(); toca(v, r); } return; }
    if (segu && k === 'escape') { e.preventDefault(); if (hoja) setHoja(''); else alaLista(); return; }
    if (segu && k === 'e' && caja.current) { const bs = [...caja.current.querySelectorAll('.dd-tabs button')], n = bs.findIndex((x) => x.getAttribute('aria-pressed') === 'true'); if (bs.length) { e.preventDefault(); bs[(n + 1) % bs.length].click(); } return; }
    if (k === 'j') va(i + 1); else if (k === 'k') va(i < 0 ? 0 : i - 1); else if (k === '/' && bus.current) { e.preventDefault(); bus.current.focus(); }
    else if (v && !hoja && k === 'h') { e.preventDefault(); despues(v); } else if (v && !hoja && (v.t === 'imagen' || v.t === 'video') && (k === 'a' || k === 'r')) { e.preventDefault(); toca(v, v.r[k === 'a' ? 0 : 1]); }
  };
  useEffect(() => { const f = (e) => tec.current(e); window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, []);
  useEffect(() => { if (!abK) return; const h = document.getElementById('inicio-nuevo'), r = (h && h.shadowRoot) || document, e = r.querySelector('.sf-rs li.ab'); if (e) { const t = e.getBoundingClientRect(); if (t.top < 70 || t.top > innerHeight * 0.7) e.scrollIntoView({ block: 'start' }); } }, [abK]);

  // contestando seguidas: al pasar a la que sigue, la tarjeta queda arriba y el lector de pantalla cae en ella
  useEffect(() => { const c = caja.current; if (!segu || !c || !abK) return; const a = c.querySelector('article'); if (a) a.focus({ preventScroll: true }); if (c.getBoundingClientRect().top < 60) c.scrollIntoView({ block: 'start' }); }, [segu, abK]);

  // ── juntas: lo sugerido, y las elegidas ──
  const conSug = L.filter((v) => puedeSug(v) && v.t !== 'lote'), elegidas = sel ? L.filter((v) => sel.has(v.id)) : [], aplicables = sel ? elegidas.filter(puedeSug) : conSug;
  const aplicaTodo = (vs, r, dicha) => corre(async () => {
    const pq = vs.filter((v) => v.x0.p), rr = vs.filter((v) => v.x0.r), { bien, no } = await lote(pq.map((v) => v.x0.p), r, sel ? nLote.trim() : ''); let u = null, n = 0, m = no;
    for (const v of rr) { const j = await pideTanda('dueno/reporte', aplicaSug(v.x0.r), lento); if (j.ok) { u = j; n += 1; } else m += 1; } // eslint-disable-line no-await-in-loop
    if (u) reportes(u);
    if (m) di({ mal: true, t: pl(m, 'no se pudo contestar', 'no se pudieron contestar') + '. Siguen en la lista.' });
    if (bien.length + n) listo(null, pl(bien.length + n, 'contestada', 'contestadas') + (r ? ' con «' + (dicha || dice(r)) + '»' : ' con lo sugerido'), bien.length ? () => desLote(bien) : null, n ? '' : 'srv');
    setSel(null); setNLote(''); setAb(null); setHoja('');
  });
  const ePreg = elegidas.filter((v) => v.x0.p), comunes = elegidas.length && ePreg.length === elegidas.length ? comunesDe(ePreg.map((v) => v.x0.p)) : [];
  const puedeJunta = (v) => v.t !== 'lote' && !v.x0.mal && (v.x0.p || (v.x0.r && puedeSug(v)));
  const juntables = L.filter(puedeJunta), tapa = seg === 'todo';
  const varias = !pan && L.length > 1 && (juntables.length > 1 || sel) ? (
    <div className="sf-va"><Bt k="f" aria-pressed={!!sel} onClick={() => { setSel(sel ? null : new Set()); setAb(null); setHoja(''); }}>{sel ? 'Terminar' : 'Elegir varias'}</Bt>
      {sel && juntables.length > sel.size ? <Bt k="f" onClick={() => setSel(new Set(juntables.slice(0, vis).map((v) => v.id)))}>{'Elegir las ' + Math.min(vis, juntables.length) + ' que se ven'}</Bt> : null}
      {sel || (conSug.length && !q.trim() && !fil) ? <Bt k={cls('f', tapa && 'm')} disabled={!aplicables.length || ocup} onClick={() => dos('todo', () => aplicaTodo(aplicables))}>{tapa ? '¿Seguro?' : sel ? 'Aplicar lo sugerido en ' + aplicables.length : 'Aplicar todo lo sugerido, ' + aplicables.length}</Bt> : null}
      {sel && elegidas.length ? <div className="dd-jun">{comunes.length ? <div className="sf-op" role="group" aria-label="La misma respuesta para las elegidas">{comunes.map((o) => <button key={o} type="button" className={seg === 'c' + o ? 'dd-m' : undefined} disabled={ocup} onClick={() => dos('c' + o, () => aplicaTodo(ePreg, (p) => suya(p, o), diceIgual(o)))}>{seg === 'c' + o ? '¿Seguro?' : diceIgual(o) + ', en ' + elegidas.length}</button>)}</div> : <p>Las elegidas no tienen una respuesta en común.</p>}
        {ePreg.length ? <input value={nLote} maxLength={300} placeholder="Una aclaración para todas, si hace falta" aria-label="Una aclaración para todas" onChange={(e) => setNLote(e.target.value)} /> : null}</div> : null}</div>
  ) : null;

  const renglon = (v) => {
    const s = sugi(v);
    if (sel) { const on = sel.has(v.id), ok = puedeJunta(v); return <li key={v.id}><button type="button" className="sf-rg sf-mk" aria-pressed={on} disabled={!ok} onClick={() => setSel((x) => { const o = new Set(x); if (o.has(v.id)) o.delete(v.id); else o.add(v.id); return o; })}><i className="mk" aria-hidden="true" /><span><b>{v.nom}</b>{v.sub}</span><small>{!ok ? 'Hay que abrirla' : s ? 'Sugiere: ' + s.t : 'Sin sugerencia'}</small></button></li>; }
    const on = abK === v.id, quien = mio(v.id) ? 'La tienes tú' : toma(v.id) ? 'La tomó ' + toma(v.id) : mira(v.id) ? 'La mira ' + mira(v.id) : '';
    return <li key={v.id} className={on ? 'ab' : undefined}><button type="button" className="sf-rg" onClick={() => abre(v.id)}>{v.sv ? <Lo sv={v.sv} z={44} /> : v.cara ? <Ini k={v.cara} n={v.de} z={44} /> : <Lo z={44} />}<span><b>{v.nom}</b>{v.sub}</span><small className={v.v ? 'v' : undefined}>{v.d}{quien ? (v.d ? '. ' : '') + quien : ''}</small><i aria-hidden="true" /></button></li>;
  };
  const tira = (n, t, s, dia) => <div className="sf-ti" aria-live="polite"><strong className="gr">{mil(n)}</strong><p><b>{t}</b><span>{ocup ? 'Guardando' : ul ? <><em>Guardado.</em> {ul.t}</> : n ? s : 'No te espera nadie'}</span></p>{ul && ul.des ? <Bt k="a" disabled={ocup} onClick={ul.des}>Deshacer</Bt> : dia || null}</div>;
  const lista = (na) => <ul className="sf-rs">{L.length ? L.slice(0, Math.max(vis, L.findIndex((v) => v.id === abK) + 1)).map(renglon) : <li className="na"><b className="gr">{na[0]}</b><span>{na[1]}</span></li>}</ul>;
  const mas = L.length > vis ? <Bt k="f g" onClick={() => setVis(vis + 40)}>{'Ver ' + Math.min(40, L.length - vis) + ' más de ' + L.length}</Bt> : null;
  const ficha = fic ? <div className="dhc dd-ven"><Ventana t="Su ficha" cerrar={() => setFic('')}><Ficha D={D} k={fic} pon={setFic} busca={false} /></Ventana></div> : null;

  const alDia = <article className="sf-de ya"><img src={(liga.d.r2 || '') + '/web/ia-luna.webp'} alt="" /><div><h2 className="gr">Estás al día</h2><p>Si llega algo, te aparece aquí y suena en tu campana.</p><Bt k="v g" onClick={() => (D.hay.numeros ? D.va('numeros') : enHoy ? D.va('decisiones/hecho') : setFil('hecho'))}>{D.hay.numeros ? 'Ver los números' : 'Ver lo contestado'}</Bt></div></article>;

  const hay = ORDEN.map((t) => [t, suma(Q.filter((v) => v.t === t))]).filter((x) => x[1]), nV = suma(Q.filter((v) => v.v)), nM = Q.filter((v) => mio(v.id)).length, n = suma(Q);
  const ops = [['', 'Todo', n], ...hay.map(([t, c]) => [t, TP[t], c]), nV || fil === 'viejo' ? ['viejo', 'De ayer o antes', nV] : null, nM || fil === 'mio' ? ['mio', 'Las tuyas', nM] : null].filter(Boolean);
  // ── Seguidas (29/12/2026, Dlx: «son como cientos… tiene que ser cómodo»): una pregunta con todas sus respuestas y su prueba al lado;
  // al contestar entra la que sigue. Con el teclado, el número de la respuesta
  const unaSola = () => {
    const i = L.findIndex((x) => x.id === abK), v = L[i], sig = L[i + 1], f = OTRAS.includes(fil) ? '' : fil, pasa = (m) => <Bt k="f fl" aria-label={m < 0 ? 'La anterior' : 'La que sigue, sin contestar ésta'} disabled={!L[i + m]} onClick={() => abre(L[i + m].id)}><i aria-hidden="true" className={m < 0 ? 'iz' : undefined} /></Bt>;
    const cuales = rep ? null : <select aria-label="Cuáles quieres contestar" value={f} onChange={(e) => { setFil(e.target.value); setAb(null); setHoja(''); setQ(''); }}>{ops.map(([k, t, c]) => <option key={k} value={k}>{t}, {mil(c)}</option>)}</select>;
    const llevas = <div className="dd-av" role="progressbar" aria-label="Las que llevas" aria-valuemin={0} aria-valuemax={van + L.length} aria-valuenow={van}><i style={{ '--p': van / Math.max(1, van + L.length) }} /></div>;
    if (!grande) {
      return (
        <div className="sf-pc hoy dd-segu"><div className="dd-foco" ref={caja}>
          <div className="dd-fto"><Bt k="f" onClick={alaLista}>Salir</Bt>{cuales || <b>{mil(L.length)} por contestar</b>}{pasa(-1)}{pasa(1)}</div>{llevas}
          {v ? <Carta key={v.id} v={v} D={D} T={T} ev={evH} todas medio={<Evid key={v.id} v={v} D={D} T={T} refe={evH} una foco />} /> : alDia}
          {ul ? <p className="dd-gua" role="status" key={ul.c}><span><b>Guardado.</b> {ul.t}</span>{ul.des ? <Bt k="a" disabled={ocup} onClick={ul.des}>Deshacer</Bt> : null}</p> : null}</div>{ficha}</div>
      );
    }
    return (
      <div className="sf-pc hoy dd-segu"><div className="dd-una" ref={caja}>
        <div className="dd-bar"><div className="sf-ti" aria-live="polite"><strong className="gr">{mil(suma(L))}</strong><p><b>{L.length ? 'por contestar' : 'Terminaste'}</b><span>{ocup ? 'Guardando' : ul ? <><em>Guardado.</em> {ul.t}</> : van ? 'Llevas ' + mil(van) : 'Al contestar entra la que sigue'}</span></p>{ul && ul.des ? <Bt k="a" disabled={ocup} onClick={ul.des}>Deshacer</Bt> : null}</div>
          <div className="dd-gru">{cuales}{pasa(-1)}{pasa(1)}<Bt k="f" onClick={alaLista}>Ver la lista</Bt></div>
          {llevas}</div>
        <div className="sf-ma">{v ? <Carta key={v.id} v={v} D={D} T={T} ev={evH} todas /> : alDia}</div>
        {v ? <Evid key={v.id} v={v} D={D} T={T} refe={evH} una /> : null}</div>
        <p className="dd-tec">{sig ? <>Después viene <b>{sig.nom}</b>. </> : null}<span>Con el teclado: el <kbd>número</kbd> contesta, <kbd>E</kbd> cambia la evidencia, <kbd>Z</kbd> deshace, <kbd>H</kbd> la deja para mañana, <kbd>J</kbd> y <kbd>K</kbd> pasan sin contestar.</span></p>{ficha}</div>
    );
  };
  // ── Hoy (30/12/2026, Dlx: «que sea sencillo, cómodo y organizado»): no repite un caso suelto con su evidencia; dice cuánto te espera de cada
  // cosa, y tocar un grupo abre esas preguntas en la pantalla de contestar, que es una sola ──
  if (enHoy) {
    return (
      <>{n ? <section className="dd-te"><header><strong className="gr">{mil(n)}</strong><div><h2 className="gr">Por contestar</h2><p>Toca un grupo para contestar sólo ésas.</p></div><Bt k="m" onClick={() => D.va('decisiones/seguidas')}>Contestar todas</Bt></header>
        <ul>{hay.map(([t, c]) => { const xs = Q.filter((v) => v.t === t), p = { v: xs.some((v) => v.v), d: t === 'lote' ? 'Más de 14 días. Varias a la vez' : desde(xs) }; return <li key={t}><button type="button" onClick={() => D.va('decisiones/seguidas/' + t)}><strong className="gr">{mil(c)}</strong><span><b>{TP[t]}</b>{p && p.d ? <small className={p.v ? 'v' : undefined}>{p.d}</small> : null}</span></button></li>; })}</ul></section> : alDia}{abajo}{ficha}</>
    );
  }
  if (segu) return unaSola();
  if (rep) {
    const cr = (d.reportes || []).filter((r) => !abierto(r)).map((r) => ({ r, v: deReporte(r, liga, edita) })), ss = QR.filter(puedeSug), causas = (d.reportes_causas || []).filter((c) => c.n30 && c.causa !== 'prueba' && c.causa !== 'ya_arreglado').sort((a, b) => b.n30 - a.n30);
    return (
      <><div className="sf-ma wi">{tira(QR.length, QR.length === 1 ? 'reporte por contestar' : 'reportes por contestar', 'También están en Decisiones')}
        <Tab et="Qué reportes ver" on={cer ? 'cer' : 'por'} va={(k) => { setCer(k === 'cer'); setAb(null); setHoja(''); }} L={[['por', 'Por contestar', QR.length], ['cer', 'Cerrados']]} />
        {cer ? (cr.length ? <ul className="sf-rp">{cr.map(({ r, v }) => <li key={r.id}><Ini k={r.de} n={v.de} z={46} /><div><p className="sf-gl"><b>{v.de}:</b> {v.c}</p><span>{v.ev}. {may(r.resultado || ESTR[r.estado] || 'Cerrado')}{r.por ? ', por ' + r.por : ''}. {v.d}</span>
          {['corregir', 'listo', 'prueba'].includes(r.estado) && edita && /^(\d+$|liga:)/.test(r.llave) ? (abK === 'r' + r.id && hoja === 'corregir' ? <div className="sf-c w dd-cam"><h3 className="gr">{r.estado === 'corregir' ? 'Cambiar la corrección' : '¿Qué estaba mal?'}</h3>{String(r.llave).startsWith('liga:') ? <CorregirLiga r={r} D={D} de={v.de} ocup={ocup} manda={(c, t) => corrige(Object.assign({ id: 'r' + r.id, x0: { r } }, v), c, t)} cerrar={() => cierra({ id: 'r' + r.id, x0: { r } }, 'no_corresponde')} /> : <CorregirLlave r={r} D={D} de={v.de} hermanos={[]} ocup={ocup} manda={(c, t) => corrige(Object.assign({ id: 'r' + r.id, x0: { r } }, v), c, t)} cerrar={() => cierra({ id: 'r' + r.id, x0: { r } }, 'no_corresponde')} />}<Bt k="tx" onClick={() => { setAb(null); setHoja(''); }}>{r.estado === 'corregir' ? 'Dejarla como está' : 'Dejarlo cerrado'}</Bt></div> : <Bt k="f" onClick={() => { setAb('r' + r.id); setHoja('corregir'); }}>{r.estado === 'corregir' ? 'Cambiar la corrección' : 'Corregirlo'}</Bt>) : null}</div></li>)}</ul> : <ul className="sf-rs"><li className="na"><b className="gr">Ninguno</b><span>No se cerró ninguno en los últimos tres días.</span></li></ul>)
          : <>{ss.length > 1 ? <Bt k={cls('f g', tapa && 'm')} disabled={ocup} onClick={() => dos('todo', () => aplicaTodo(ss))}>{tapa ? '¿Seguro?' : 'Aplicar lo sugerido en los ' + ss.length}</Bt> : null}{lista(['Ninguno', 'Nadie ha reportado nada más.'])}{mas}</>}</div>
        <div className="sf-la">{causas.length ? <Caja t="Qué falló en 30 días">{causas[0].causa === 'nombre_bot' ? <p>Casi siempre es un nombre mal leído.</p> : null}<Barras L={causas.map((c) => [causaT(c.causa), c.n30])} /></Caja> : null}{edita && !D.hay.ajustes ? <Suspense fallback={null}><Extra D={D} que="llaves" /></Suspense> : null}</div>{ficha}</>
    );
  }

  // ── Decisiones ──
  const hechas = Object.entries(resp).map(([id, r]) => { const p = (dec.preguntas || []).find((x) => x.id === id), v = p ? vista({ k: 'q' + id, tipo: 'quien', p }, liga, ve) : null; return { id: 'q' + id, t: dice(r.r) + (r.nota ? '. ' + r.nota : ''), sv: v ? v.sv : '', nom: v ? v.nom : '', ev: v ? v.ev : '', por: r.por, c: Number(r.t) || 0, des: () => desR(id) }; })
    .concat(((d.frenado || {}).esc || []).map((x) => ({ id: 'o' + x.i, t: 'Ya le escribieron', sv: x.sv, nom: x.n ? limpio(x.n) : siglaDe(x.sv), ev: siglaDe(x.sv), por: x.por, c: 0, des: () => desF(x.i) })), mias).sort((a, b) => b.c - a.c);
  const so = dec.solas || [], vig = (dec.vigila || []).filter((x) => x.estado === 'pregunta' || x.estado === 'mira');
  const deshSolas = (s) => corre(async () => { const j = await pide('dueno/decidir', Object.assign({ id: s.id, deshacer: true }, s.k ? { k: s.k } : {})); if (!j.ok) { mal(j); return; } cambiarD({ decidir: j.decidir }); di({ t: 'Listo. La pregunta vuelve en la próxima vuelta.' }); });
  const nYa = (((d.filtro || {}).vivos || []).length + ((d.crews_logos || {}).vistos || []).length), qv = [...ops, ['hecho', 'Contestadas', hechas.length], ['luego', 'Para después', pd.length], ve('decidir') && so.length ? ['solas', 'ULAYA resolvió', so.length] : null, ve('decidir') ? ['vigila', 'ULAYA vigila', vig.length] : null, ve('fondos') ? ['yase', 'Imágenes a la vista', nYa] : null].filter(Boolean);
  // dos grupos y no una fila de quince: lo que espera respuesta y lo que ya se vio
  const vaQ = (k) => { setFil(k); setAb(null); setHoja(''); setSel(null); setVis(20); }, ya = qv.filter((x) => OTRAS.includes(x[0]));
  // en el celular, un solo renglón que abre los dos grupos: la fila de quince se salía de la pantalla
  const op1 = (x) => <option key={x[0]} value={x[0]}>{x[1]}{x[2] ? ', ' + mil(x[2]) : ''}</option>;
  const queVer = !ancha ? <select className="dd-qs" aria-label="Qué ver" value={fil} onChange={(e) => vaQ(e.target.value)}><optgroup label="Por contestar">{qv.filter((x) => !OTRAS.includes(x[0])).map(op1)}</optgroup>{ya.length ? <optgroup label="Ya vistas">{ya.map(op1)}</optgroup> : null}</select> : <><h4 className="dd-qt">Por contestar</h4><Tab et="Por contestar" on={fil} va={vaQ} L={qv.filter((x) => !OTRAS.includes(x[0]))} />{ya.length ? <><h4 className="dd-qt">Ya vistas</h4><Tab et="Ya vistas" on={fil} va={vaQ} L={ya} /></> : null}</>;
  const panel = {
    hecho: () => <div className="sf-c">{hechas.length ? <ul className="sf-fs">{hechas.slice(0, vis + 10).map((y) => <li key={y.id}><Lo sv={y.sv} z={38} /><div><b>{y.t}</b><span>{[y.nom, y.ev && y.ev !== y.nom ? y.ev : '', y.por && y.por !== yo ? y.por : '', y.c ? cuando(y.c) : ''].filter(Boolean).join('. ')}</span></div>{y.des ? <Bt k="f" disabled={ocup} onClick={y.des}>Deshacer</Bt> : null}</li>)}</ul> : <p>Todavía no contestas ninguna.</p>}{hechas.length > vis + 10 ? <Bt k="f" onClick={() => setVis(vis + 40)}>Ver más</Bt> : null}</div>,
    luego: () => <Caja t="Para después">{pd.length ? <ul className="sf-fs">{pd.map((v) => <li key={v.id}><div><b>{v.t === 'quien' || v.t === 'persona' ? v.nom : v.q}</b><span>Vuelve mañana. {v.ev}</span></div><Bt k="f" onClick={() => { vuelve(v.id); setFil(''); setQ(''); abre(v.id); }}>Contestarla</Bt></li>)}</ul> : <p>Lo que dejes para después vuelve solo a las 24 horas, o antes si algo cambia.</p>}</Caja>,
    solas: () => <Caja t={'ULAYA resolvió ' + mil(so.length)}><p>Las que tenían una sola respuesta posible.</p><ul className="sf-fs">{so.slice(0, solasN).map((s) => { const no = (dec.deshacer || []).some((y) => (y.id || y) === s.id); return <li key={s.id + (s.k || '')}><div><b>{sinMarcas(limpio(sinIc(String(s.que).split('\n')[0]))).slice(0, 110)}</b><span>{dice(s.r)}. {sinNum(may(s.porque || s.regla || ''))}</span>{s.sec ? <span>{String(s.sec).split(' · ').slice(0, 2).map((y, i) => (i ? siglaDe(y) : sinMarcas(y))).join(', ')}</span> : null}</div>{no ? <span>Vuelve en la próxima vuelta</span> : <Bt k="f" disabled={ocup} onClick={() => deshSolas(s)}>Deshacer</Bt>}</li>; })}</ul>{so.length > solasN ? <Bt k="f" onClick={() => setSolasN(solasN + 20)}>{'Ver las otras ' + mil(so.length - solasN)}</Bt> : null}</Caja>,
    vigila: () => <Caja t="Nombres que vigila ULAYA">{vig.length ? <ul className="sf-fs">{vig.slice(0, vis + 10).map((x) => { const p = Q.find((v) => v.x0.p && v.x0.p.id === x.id); return <li key={x.id}><div><b>«{sinMarcas(limpio(x.nombre)) || x.nombre}»</b><span>{x.veces > 1 ? 'Salió ' + x.veces + ' veces. ' : ''}{x.falta ? 'Falta ' + punto(x.falta) : ''}{(x.visto || []).length ? ' Lo último: ' + punto(sinIc(String(x.visto[x.visto.length - 1])).replace(' · ', ', ')) : ''}</span></div>{p ? <Bt k="f" onClick={() => { setFil(''); setQ(''); abre(p.id); }}>Decidir ya</Bt> : null}</li>; })}</ul> : <p>Ninguno por ahora.</p>}{vig.length > vis + 10 ? <Bt k="f" onClick={() => setVis(vis + 40)}>Ver más</Bt> : null}</Caja>,
    yase: () => <><YaSeVe D={D} quita={quita} seg={seg} ocup={ocup} />{D.hay.ajustes ? null : <Suspense fallback={null}><Extra D={D} que="fondos" /></Suspense>}</>,
  };
  return (
    <div className="dd-lis" ref={caja}><div className="sf-ma wi">{tira(n, 'por contestar', 'Los reportes van primero', L.length > 1 ? <Bt k="m" onClick={() => { setAb(null); setHoja(''); setSel(null); setQ(''); setVan(0); setUl(null); D.va('decisiones/seguidas'); }}>Contestar<span className="dd-sg"> todas</span></Bt> : null)}
      <div className="sf-fi">{pan ? null : <input type="search" ref={bus} value={q} placeholder={grande ? 'Busca un nombre o un evento' : 'Busca'} aria-label="Busca un nombre o un evento" onChange={(e) => { setQ(e.target.value); setVis(20); }} />}
        {ancha ? null : queVer}</div>
      <div className="dd-rol">{pan ? panel[fil]() : <>{varias}{L.length || Q.length ? lista(['Nada por aquí', fil === 'mio' ? 'Las que tomes con «La tomo yo» quedan en esta lista.' : 'Prueba con otro grupo.']) : alDia}{mas}{fil === 'freno' && d.frenado ? <SirveEscribir F={d.frenado} des={desF} ocup={ocup} /> : null}</>}</div>
      </div>{ancha ? <div className="sf-la dd-que"><Caja t="Qué ver">{queVer}</Caja></div> : null}{ficha}</div>
  );
}
