// LIGAS, la portada: la liga de arriba (pasa sola entre las que se disputan), los nominados del mes, lo último, tu
// ascenso, todas las ligas con sus afiches, los números de todas juntas, la Clausura, los campeones y las preguntas.
// ⚠️ Sin dato no hay pieza: cada sección se apaga sola. «Ya no lo alcanzan» y «ya ganó» no se dicen por la cuenta de
// puntos: campeón es quien su servidor anunció (`fin`).
// «Ligas para ti» (PARA_TI) sale de `web/src/parati.js`: máximo tres, cada una con su porqué; sin nada que recomendar,
// la sección no sale. Nunca recomendaciones inventadas.
import { useEffect, useMemo, useRef, useState } from 'react';
import { limpio, num, siglaDe } from '../../liga.js';
import { nomTexto, useSalon } from '../../mesawards.jsx';
import { nominadoDe } from '../../mesvoto.jsx';
import { ligasPara, razonesLiga } from '../../parati.js';
import { Boton, Hoja } from '../piezas.jsx';
import Acordar from './ligas_acordar.jsx';
import { AltoFijo, useNoBaja } from '../alto.jsx';
import { escena, nombreSv, usePerfilesLiga } from './eventos_util.jsx';
import { Avisame, CIERRE, Car, Faq, Flechas, Lo, Nom, aLiga, aPerfil, cap, cartaLiga, cerradaDe, cierreDe, coma, conDetalle, cuentas, diaDe, diaSin,
  elDia, enPalabras, estadoLiga, feDia, fkDia, fondoH, herramientas, ju, ordinal, pl, quieto, ritmoDe, tituloVideo, topCierre, useAhora, useDetalle, useFila } from './ligas_util.jsx';

const INVICTO = 5;
const hayPt = (v) => v !== '' && v != null && Number.isFinite(Number(v));
const largo = (t) => (t.length > 38 ? ' xl' : t.length > 26 ? ' la' : '');
const PASOS = [['Entras a la de tu servidor', 'Te invitan, te fichan o subes compitiendo en sus eventos.'],
  ['Cada batalla suma', 'Ganar directo vale 3. Si hay que rapear de nuevo para decidir (réplica), 2 para el que gana y 1 para el que pierde.'],
  ['El primero es campeón', 'Y se lleva una temporada de Premium.']];
const faqL = (asc) => [['¿Cómo entro a una liga?', 'Cada servidor elige a los suyos: por invitación, por fichaje o por ascenso.' + (asc.length ? ' En ' + ju(asc) + ' subes compitiendo en sus eventos.' : '') + ' Abre la liga que te interese y mira «Cómo funciona».'],
  ['¿Quién pone los puntos?', 'El servidor que organiza. Nosotros leemos sus resultados y, si la liga publica su tabla, mostramos ésa. Si algo está mal, dentro de cada liga puedes avisarnos.'],
  ['¿Qué es el PTB?', 'La suma de lo que te dieron los jurados en todas tus batallas. Si dos terminan con los mismos puntos, va primero el que tiene más. En la Liga de 10, de Competencias, también desempata, pero ahí son votos: tres por batalla.']];
const FILTROS = [['', 'Todas', () => true], ['d', 'Muy parejas', (e) => e.k === 'decide'], ['a', 'En marcha', (e) => e.c === 'juego' || e.c === 'prox'],
  ['p', 'En pausa', (e) => e.c === 'quieta'], ['t', 'Terminadas', (e) => e.c === 'fin']];
const ORDEN = ['juego', 'prox', 'quieta', 'fin'];

/** La marca de una liga: en vivo, muy pareja, terminada, en pausa */
export function Marca({ e, vivo }) {
  if (vivo) return <mark>En vivo</mark>;
  if (e.k === 'decide') return <mark className="a">Muy pareja</mark>;
  if (e.c === 'fin') return <mark className={e.sin ? 'n' : 'v'}>Terminada</mark>;
  if (e.c === 'quieta') return <mark className="n">En pausa</mark>;
  return null;
}
/** El titular de una liga, con lo que se sabe: nada que su servidor no haya dicho */
export function titular(L, e, h, vivo) {
  const t = L.tabla || [];
  if (e.campeon) return h.ak(e.campeon) + ' es el campeón';
  if (vivo) return h.ak(vivo.a) + ' contra ' + h.ak(vivo.b) + ', ahora';
  if (!t.length) return L.n;
  if (e.sin) return h.ak(t[0][0]) + ' iba primero';
  if (t.length < 2) return L.n;
  if (!L.bat && t.every((f) => !f[1])) return e.c === 'prox' ? 'Empieza el ' + diaSin(e.dia) : L.n;
  // tres o más arriba con lo mismo: nombrar a dos decía que los demás iban detrás
  const arriba = t.filter((f) => f[3] === t[0][3]).length;
  if (arriba > 2) return cap(enPalabras(arriba)) + ' empatados arriba, con ' + coma(t[0][3]);
  return e.gap > 0 ? h.ak(t[0][0]) + ' le saca ' + coma(e.gap) + ' a ' + h.ak(t[1][0]) : h.ak(t[0][0]) + ' y ' + h.ak(t[1][0]) + ', empatados';
}
/** Lo que falta saber, en una línea */
export function bajada(L, e, h) {
  const t = L.tabla || [];
  if (e.campeon) {
    const p = (L.fin.p && L.fin.p.length ? L.fin.p : t.map((f) => f[0])).filter((x) => x !== e.campeon);
    return p[0] ? 'Segundo ' + h.ak(p[0]) + (p[1] ? ', tercero ' + h.ak(p[1]) : '') + '.' : '';
  }
  if (e.sin) return e.linea + '.';
  const con = t[2] ? t.filter((f) => f[3] === t[2][3]).length : 0;
  const ar = t.length ? t.filter((f) => f[3] === t[0][3]).map((f) => h.ak(f[0])) : [];
  const tercero = !t[2] ? '' : ar.length > 2 ? ju(ar.length > 4 ? ar.slice(0, 3).concat('otros ' + enPalabras(ar.length - 3)) : ar) + '.' : con > 1 ? cap(enPalabras(con)) + ' vienen detrás con ' + coma(t[2][3]) + '.' : h.ak(t[2][0]) + ' viene tercero con ' + coma(t[2][3]) + '.';
  const pend = L.pend ? (L.pend === 1 ? 'Falta el resultado de una batalla' : 'Faltan los resultados de ' + L.pend + ' batallas') + ', así que puede cambiar.' : '';
  return [tercero, pend].filter(Boolean).join(' ');
}
/** «Lo que viene» y «Última», con lo que anunció la liga */
export function Cuando({ liga, L, e, vivo }) {
  const P = e.c === 'prox' ? L.prox : null;
  return (
    <dl className="lg-da">
      <div>
        <dt>{vivo ? 'Ahora' : 'Lo que viene'}</dt>
        <dd>{vivo ? <span className="viv">En vivo</span> : e.c === 'fin' ? 'Ya terminó' : P ? cap(e.dias === 0 ? 'hoy' : e.dias === 1 ? 'mañana' : diaDe(e.dia)) : 'Todavía sin anunciar'}
          {P && !vivo ? <small>{[P.j ? 'Jornada ' + P.j : '', P.t ? elDia(liga, P.t) : 'La hora la dice su servidor'].filter(Boolean).join('. ')}</small>
            : !vivo && e.c !== 'fin' && ritmoDe(L) > 1 ? <small>Suele haber cada {ritmoDe(L)} días</small> : null}</dd>
      </div>
      {L.ult_t && !vivo ? <div><dt>Última</dt><dd>{cap(feDia(liga, L.ult_t))}{L.bat ? <small>{pl(L.bat, 'batalla', 'batallas')} en la tabla</small> : null}</dd></div> : null}
    </dl>
  );
}
/** Las dos tarjetas de arriba de una liga (la de liga si la tienen; si no, su cara), con sus puntos */
export function Punteros({ liga, L, h, uno }) {
  const t = (L.tabla || []).slice(0, uno ? 1 : 2);
  if (!t.length) return null;
  return (
    <div className={'lg-cs' + (uno ? ' uno' : '')}>
      {t.map((f, p) => {
        const k = h.kDe(f[0]);
        const u = k ? cartaLiga(liga, L.id, k, true) : '';
        return (
          <figure key={f[0]}>
            {uno ? null : <b className="gr">{coma(f[3])}</b>}
            {u ? <img className="lg-cl-t" src={u} alt={'Tarjeta de liga de ' + h.ak(f[0])} width="520" height="694" loading="lazy" decoding="async" />
              : <span className="sc"><Car k={k} n={f[0]} z={150} /></span>}
            <figcaption>{uno ? 'Campeón' : (p + 1) + '.º ' + h.ak(f[0])}</figcaption>
          </figure>
        );
      })}
    </div>
  );
}
const estTxt = (L, e, h, vivo) => {
  const t = L.tabla || [];
  if (vivo) return 'En vivo';
  if (e.campeon) return 'Campeón: ' + h.ak(e.campeon);
  if (e.sin) return L.cancelada && !L.medias ? 'Se canceló: no tuvo campeón' : 'Terminó y no anunciaron campeón';
  return t.length > 1 ? h.ak(t[0][0]) + '\u00a0' + coma(t[0][3]) + ', ' + h.ak(t[1][0]) + '\u00a0' + coma(t[1][3]) : 'Sin tabla';
};
/** El afiche de una liga, para una fila */
export function Afiche({ liga, L, e, h, vivo }) {
  const fo = escena(L.sv);
  return (
    <li>
      <a className="lg-af" href={aLiga(L.id)}>
        <span className="pp">
          {L.fl ? <img src={L.fl} alt="" loading="lazy" decoding="async" /> : <>{fo ? <img src={fo} alt="" loading="lazy" decoding="async" /> : null}<b className="gr">{L.n}</b></>}
          <Marca e={e} vivo={vivo} />
          {(L.vids || []).length ? <i className="vi">{pl(L.vids.length, 'video', 'videos')}</i> : null}
        </span>
        <b className="t">{L.n}</b>
        <span className="d">{estTxt(L, e, h, vivo)}</span>
        <small>{siglaDe(L.sv)}, {L.ult_t ? 'última ' + fkDia(liga, L.ult_t) : 'sin empezar'}</small>
      </a>
    </li>
  );
}

/** La banda que lleva a los nominados del mes: sale de `/api/salon`, con las fechas que traen los datos */
export function BandaNominados({ liga }) {
  const S = useSalon();
  if (!S) return null;
  const ab = S.abierto && Object.keys(S.abierto.sv || {}).length ? S.abierto : null;
  const viv = !ab && S.vivo ? S.vivo : null;
  // la gala de la temporada, nominada o votándose, le gana al mes
  const g = S.gala && S.gala.cats && S.gala.abre && !S.gala.cerrado ? S.gala : null;
  if (!ab && !viv && !g) return null;
  const caras = [];
  if (g) {
    ((g.cats.rapero || {}).nom || []).slice(0, 5).forEach((y) => { const t = nomTexto(liga, 'rapero', y); if (t.k && !caras.includes(t.k)) caras.push(t.k); });
  } else if (ab) {
    Object.keys(ab.sv).forEach((sv) => ((((ab.sv[sv].cats || {}).rapero || {}).nom) || []).slice(0, 1).forEach((y) => {
      const t = nomTexto(liga, 'rapero', y);
      if (t.k && caras.length < 5 && !caras.includes(t.k)) caras.push(t.k);
    }));
  }
  const deG = g ? String(g.nombre || g.temp || '') : '';
  const texto = g ? (g.votando ? 'Ya se vota. Cierra ' + elDia(liga, g.cierra) + '.' : 'Mira quién está nominado. Se vota desde ' + elDia(liga, g.abre) + '.')
    : ab ? (ab.votando ? 'Ya se vota. Cierra ' + elDia(liga, ab.cierra) + '.' : 'Mira quién está nominado. Se vota desde ' + elDia(liga, ab.abre) + '.')
    : 'Salen ' + elDia(liga, nominadoDe(viv)) + '.';
  return (
    <a className="lg-pn" href={'#/salon/awards/' + (g ? 'gala' : ab && ab.votando ? 'votar' : 'nominados')}>
      <span className="an">
        {caras.length ? <span className="cs">{caras.map((k) => <Car key={k} k={k} z={64} />)}</span> : null}
        <span className="tt"><b className="gr">{g ? 'La gala de ' + (/^(la|el) /i.test(deG) ? deG : 'la ' + deG) : 'Los nominados de ' + (ab || viv).nombre}</b><small>{texto}</small></span>
        <span className="gr ir" aria-hidden="true">{(g ? g.votando : ab && ab.votando) ? 'Votar' : 'Ver nominados'}</span>
      </span>
    </a>
  );
}

/** El estante de campeones de liga. `n`: cuántos (sin `n`, todos y con flechas) */
export function Estante({ liga, titulo, n, id }) {
  const fila = useFila();
  // las tarjetas de liga vienen con el detalle: se pide aquí también, porque el Salón no pasa por la portada
  useDetalle(liga.d.sello);
  const xs = ((liga.d.ligas || {}).salon) || [];
  if (!xs.length) return null;
  return (
    <section className={'lg-es' + (n ? ' po' : '')} id={id}>
      <div className="an lg-cb">
        <div><h2 className="gr">{titulo}</h2><p>Ganar tu liga vale una temporada de Premium y tu nombre queda en el Salón.</p></div>
        {n ? <a className="lk" href="#/salon/campeones">Ver a todos en el Salón</a> : <Flechas fila={fila} que="Campeones" />}
      </div>
      <ol className="lg-ro" ref={fila}>
        {xs.slice(0, n || 99).map((x) => {
          const k = (x.ks || {})[x.c] || (liga.quien(x.c) || {}).k || '';
          const [cid, ut] = cerradaDe(liga, x);
          const u = k ? cartaLiga(liga, cid, k) : '';
          const t = ut || (x.ult ? x.ult + 'T12:00:00Z' : '');
          return (
            <li key={x.id + x.ult}>
              <a href={aLiga(cid)}>
                <span className="tr">{u ? <img src={u} alt="" loading="lazy" decoding="async" /> : <span className="sc"><Car k={k} n={x.c} z={170} /></span>}</span>
                <b className={'gr' + (liga.aka(x.c, k).length > 14 ? ' xl' : liga.aka(x.c, k).length > 9 ? ' la' : '')}>{liga.aka(x.c, k)}</b>
                <span>{x.n}{x.lt ? ', Temporada ' + x.lt : ''}</span>
                {t ? <small>{diaSin(liga.diaClave(t))}</small> : null}
              </a>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** La banda de la Clausura: los 16 que entrarían hoy. La fecha de las batallas todavía no está: no se dice */
function BandaClausura({ liga }) {
  const top = topCierre(liga, 'temporada');
  if (top.length < 2) return null;
  const { fin } = cierreDe(liga);
  const yo = liga.yo;
  const i = yo ? top.findIndex((f) => f.k === yo.k) : -1;
  return (
    <section className="lg-cl">
      <div className="an">
        <div>
          <h2 className="gr">La Clausura: los {CIERRE} mejores de la Temporada, a matar o morir</h2>
          <p>{liga.pre ? 'La Temporada ya cerró. Los ' : fin ? 'El ' + diaDe(fin) + ' se cierra la Temporada y los ' : 'Los '}{CIERRE} primeros van a octavos.
            {i >= 0 ? (liga.pre ? ' Compites como ' : ' Hoy entrarías como ') + (i + 1) + '.º.'
              : yo && yo.pos && !yo.fc && !liga.pre ? ' Tú vas ' + yo.pos + 'º' + (yo.ovr ? ', con ' + yo.ovr + ' de nota (OVR)' : '') + '.' + (top[CIERRE - 1] && top[CIERRE - 1].ovr ? ' El ' + CIERRE + ' tiene ' + top[CIERRE - 1].ovr + '.' : '') : ''}</p>
          <a className="bt k" href="#/ligas/clausura">Ver los cruces</a>
        </div>
        <ul>{top.map((f, n) => <li key={f.k}><Car k={f.k} n={f.n} z={92} /><b><i>{n + 1}</i> {limpio(f.n)}</b></li>)}</ul>
      </div>
    </section>
  );
}

/** PARA_TI · «Ligas para ti»: las que se disputan donde compites y donde todavía no estás, con su porqué (parati.js).
 *  Sin cuenta, sin perfiles o sin ninguna que sirva, no hay sección */
function LigasParaTi({ liga, ld, hs, est }) {
  const P = usePerfilesLiga();
  const yo = liga.yo;
  const xs = useMemo(() => {
    if (!P || !P.p || !yo) return [];
    const du = (P.p[yo.k] && P.p[yo.k].du) || [];
    return ligasPara({
      ls: ld.map((L) => ({ L, estado: est[L.id].k, ks: [...new Set((L.tabla || []).map(([raw]) => (hs[L.id].esYo(raw) ? yo.k : hs[L.id].kDe(raw))).filter(Boolean))] })),
      yo, P, ahora: liga.ahora, sigo: new Set(liga.sigueTodos || []),
      rivales: new Set(du.map(([, n]) => (liga.quien(n) || {}).k).filter(Boolean)),
      cc: (k) => (liga.persona(k) || {}).cc || '',
    });
  }, [liga, ld, P]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!xs.length) return null;
  return (
    <section className="lg-pt"><div className="an">
      <h2 className="gr">Ligas para ti</h2>
      <p>Se disputan donde tú compites y todavía no estás. Cada servidor elige a los suyos: pregunta en el suyo.</p>
      <ul>{xs.map((x) => (
        <li key={x.L.id}>
          <a href={aLiga(x.L.id)}>
            <span className="fo" style={fondoH(escena(x.L.sv), 'linear-gradient(rgba(3,3,4,.35),rgba(3,3,4,.6))')}><img src={liga.logo(x.L.sv)} alt="" loading="lazy" /></span>
            <span className="tx"><b className="gr">{x.L.n}</b><strong>{razonesLiga(x, (sv) => nombreSv(liga, sv)).join(', ')}</strong><small>{pl((x.L.tabla || []).length, 'rapero', 'raperos')}. {estTxt(x.L, est[x.L.id], hs[x.L.id], null)}</small></span>
          </a>
        </li>
      ))}</ul>
    </div></section>
  );
}

export default function Lista({ liga, falta }) {
  const ls = liga.ligas();
  const { det } = useDetalle(liga.d.sello);
  const ahora = useAhora('');
  const ld = useMemo(() => ls.map((L) => conDetalle(L, det)), [ls, det]);
  const hs = useMemo(() => { const o = {}; ld.forEach((L) => { o[L.id] = herramientas(liga, L); }); return o; }, [liga, ld]);
  const est = useMemo(() => { const o = {}; ld.forEach((L) => { o[L.id] = estadoLiga(liga, L); }); return o; }, [liga, ld]);
  const vivoDe = (id) => ahora.find((x) => x.l === id && x.e !== 'terminada') || null;
  const nuevo = (a, b) => String(b.ult_t || '').localeCompare(String(a.ult_t || ''));
  // las que se disputan: primero la que está en vivo, después las tuyas, después la más reciente
  const vivas = useMemo(() => ld.filter((L) => (est[L.id].c === 'juego' || est[L.id].c === 'prox') && (L.tabla || []).length).sort((a, b) => {
    const v = (L) => (ahora.some((x) => x.l === L.id && x.e !== 'terminada') ? 2 : 0) + ((L.tabla || []).some((f) => hs[L.id].esYo(f[0])) ? 1 : 0);
    return v(b) - v(a) || nuevo(a, b);
  }), [ld, est, hs, ahora]);
  const sinCuenta = !liga.yo && !(typeof window !== 'undefined' && window.DC);

  // ── la de arriba: pasa sola cada 7 s hasta que eliges una, pasas el puntero o entras con el teclado ──
  const [sel, setSel] = useState('');
  const [quieta, setQuieta] = useState(false);
  const [encima, setEncima] = useState(false);
  const tira = useFila();
  const L0 = vivas.find((L) => L.id === sel) || vivas[0] || null;
  const intro = sinCuenta && !sel;
  useEffect(() => {
    if (quieta || encima || intro || vivas.length < 2 || quieto()) return undefined;
    const t = setInterval(() => {
      if (document.hidden) return;
      const i = vivas.findIndex((L) => L.id === (L0 ? L0.id : ''));
      setSel(vivas[(i + 1) % vivas.length].id);
    }, 7000);
    return () => clearInterval(t);
  }, [quieta, encima, intro, vivas, L0]);
  const elegir = (id) => { setSel(id); setQuieta(true); };

  // ── todas las ligas, con sus filtros ──
  const [fe, setFe] = useState('');
  const [fs, setFs] = useState('');
  const muro = useFila();
  const todas = useMemo(() => ld.slice().sort((a, b) => ORDEN.indexOf(est[a.id].c) - ORDEN.indexOf(est[b.id].c) || nuevo(a, b)), [ld, est]);
  const pasa = (L, f) => f[2](est[L.id]) && (!fs || L.sv === fs);
  const F = FILTROS.find((f) => f[0] === fe) || FILTROS[0];
  const R = todas.filter((L) => pasa(L, F));
  const svs = useMemo(() => [...new Set(ld.map((L) => L.sv))], [ld]);
  useEffect(() => { if (muro.current) muro.current.scrollLeft = 0; }, [fe, fs, muro]);
  useNoBaja(muro, fe + '|' + fs + '|' + ld.length);

  // ── lo último, los videos y las cuentas ──
  // lo último: las batallas de la última fecha de cada liga (con su puntaje si la liga lo publicó); sin el detalle, la última de cada una
  const ultimas = useMemo(() => {
    const o = [];
    ld.forEach((L) => {
      const f = (L.fechas || [])[0];
      const bs = f ? f.b.filter((b) => b[2]) : [];
      if (bs.length) bs.forEach((b) => o.push({ L, b, t: f.t || L.ult_t || f.d }));
      else if ((L.ult || []).length && L.ult_t) o.push({ L, b: L.ult[0].slice(0, 4), t: L.ult_t });
    });
    return o.sort((x, y) => String(y.t).localeCompare(String(x.t))).slice(0, 6);
  }, [ld]);
  const [video, setVideo] = useState(null);
  const fvid = useFila();
  const vids = [];
  ld.forEach((L) => (L.vids || []).slice(0, 2).forEach((v) => { if (vids.length < 12) vids.push([L, v]); }));
  const svVid = [...new Set(vids.map(([L]) => L.sv))];
  // los servidores donde se sube compitiendo: los que publican su ranking de ascenso
  const svAsc = [...new Set(ld.filter((L) => L.asc && L.asc.suben).map((L) => nombreSv(liga, L.asc.sv || L.sv)))];
  const carr = useMemo(() => cuentas(liga, ld, hs, det), [liga, ld, hs, det]);
  const invictos = [];
  ld.forEach((L) => (L.tabla || []).forEach(([raw, pj, pg]) => { if (pg >= INVICTO && pg === pj) invictos.push({ raw, pg, L }); }));
  invictos.sort((a, b) => b.pg - a.pg);

  // ── tu ascenso: de las ligas (y servidores) donde estás en el ranking para subir ──
  const miK = (ld[0] && hs[ld[0].id].miK) || (liga.yo && liga.yo.k) || '';
  let asc = null;
  if (miK) {
    ld.some((L) => {
      const A = L.asc;
      const m = A ? (A.filas || []).findIndex((f) => f[4] === miK) : -1;
      if (m < 0) return false;
      asc = { L, A, m };
      return true;
    });
  }
  const refHero = useRef(null);
  const h0 = L0 ? hs[L0.id] : null;
  // lo que dice la portada de una liga: las otras van escondidas detrás y el cuadro guarda el alto de la más larga
  const heroe = (L) => {
    const e = est[L.id], h = hs[L.id], v = vivoDe(L.id), t = titular(L, e, h, v);
    return (
      <>
        <p className="kk"><Lo sv={L.sv} /><span>{L.n}<small>{nombreSv(liga, L.sv)}</small></span><Marca e={e} vivo={v} /></p>
        <h1 className={'gr' + largo(t)}>{t}</h1>
        <p className="q">{v ? v.txt || '' : bajada(L, e, h)}</p>
        <Cuando liga={liga} L={L} e={e} vivo={v} />
        <div className="ac">
          <a className="bt" href={aLiga(L.id)}>Ver la tabla</a>
          <Avisame id={L.id} />
        </div>
      </>
    );
  };

  return (
    <>
      {falta ? <section className="lg-no"><div className="an"><h1 className="gr">Esa liga no está</h1><p>Puede que haya cambiado de nombre o que ya no se haga. Aquí están todas.</p></div></section> : null}
      {L0 ? (
        <section className={'lg-h lg-i-lh' + (intro ? ' in' : '')} ref={refHero} style={fondoH(escena(L0.sv))}
          onPointerEnter={(e) => { if (e.pointerType === 'mouse') setEncima(true); }} onPointerLeave={() => setEncima(false)}
          onFocus={() => setEncima(true)} onBlur={() => setEncima(false)}>
          <div className="an">
            <AltoFijo justo className="lg-tx lg-i-lt" otras={intro ? [] : vivas.map(heroe)}>
              {intro ? (
                <>
                  <h1 className="gr la">Cada servidor arma su propia liga</h1>
                  <p className="q">Compiten entre todos durante semanas y gana el que más puntos suma. Ahora hay {vivas.length} en marcha.</p>
                  <div className="ac"><a className="bt" href="#/ligas/pasos">Cómo entro</a><a className="lk" href="#/ligas/todas">Ver las ligas</a></div>
                </>
              ) : (
                heroe(L0)
              )}
            </AltoFijo>
            <div className="lg-cc lg-i-lc">
              {intro ? <p className="asi">Así va {L0.n}</p> : null}
              <Punteros liga={liga} L={L0} h={h0} />
            </div>
          </div>
          {vivas.length > 1 ? (
            <>
              <div className="an lg-cb s">
                <p><b>{vivas.length} ligas en marcha.</b> Toca una y mira cómo va.</p>
                <div className="lg-fl">
                  {quieto() ? null : <button type="button" className="rt-b" onClick={() => setQuieta(!quieta)}>{quieta ? 'Pasar solas' : 'Pausar'}</button>}
                </div>
                <Flechas fila={tira} que="Ligas en marcha" />
              </div>
              <ul className="lg-ro lg-ti lg-i-lr" ref={tira}>
                {vivas.map((L) => (
                  <li key={L.id}>
                    <button type="button" aria-pressed={!intro && L.id === L0.id} onClick={() => elegir(L.id)}
                      style={fondoH(escena(L.sv), 'linear-gradient(0deg,rgba(3,3,4,.94) 12%,rgba(3,3,4,.28))')}>
                      <b className="gr">{L.n}</b><small>{estTxt(L, est[L.id], hs[L.id], vivoDe(L.id))}</small>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </section>
      ) : (
        <section className="lg-no"><div className="an"><h1 className="gr">Ahora no se disputa ninguna liga</h1><p>Abajo están todas, con su última tabla.</p></div></section>
      )}
      <BandaNominados liga={liga} />
      {sinCuenta ? (
        <section className="lg-pa" id="lgs-pasos">
          <div className="an"><h2 className="gr">Una liga, en tres pasos</h2>
            <ol>{PASOS.map((p, i) => <li key={p[0]}><b className="gr">{i + 1}</b><h3>{p[0]}</h3><p>{p[1]}</p></li>)}</ol></div>
        </section>
      ) : null}
      {ultimas.length ? (
        <section className="lg-ul pb">
          <div className="an">
            <h2 className="gr">Lo último</h2>
            <ol>{ultimas.map(({ L, b: [a, b, g, como, pa, pb], t }, n) => {
              const h = hs[L.id];
              const pg = g === a ? pa : pb, pp = g === a ? pb : pa;
              return (
                <li key={L.id + n}>
                  <a href={aLiga(L.id)}>
                    <Car k={h.kDe(g)} n={g} z={56} />
                    <span><b>{h.ak(g)} le ganó a {h.ak(g === a ? b : a)}</b><small>{L.n}, {feDia(liga, t)}{como === 'replica' ? ', en réplica' : ''}</small></span>
                    {hayPt(pg) && hayPt(pp) && Number(pg) > Number(pp) ? <em className="gr">{coma(pg)}<small>a {coma(pp)}</small></em> : null}
                  </a>
                </li>
              );
            })}</ol>
          </div>
        </section>
      ) : null}
      {asc ? (
        <section className="lg-tu">
          <div className="an">
            <div>
              <h2 className="gr">{asc.m < (asc.A.suben || 0) ? 'Hoy estarías entrando a la ' + asc.A.n
                : asc.A.suben ? 'Estás a ' + num(asc.A.filas[asc.A.suben - 1][2] - asc.A.filas[asc.m][2]) + ' puntos de entrar a la ' + asc.A.n : 'Vas ' + ordinal(asc.m + 1) + ' en el ascenso a la ' + asc.A.n}</h2>
              <p>Vas {ordinal(asc.m + 1)} en el ascenso de {nombreSv(liga, asc.A.sv || asc.L.sv)} ({siglaDe(asc.A.sv || asc.L.sv)}).{asc.A.suben ? ' ' + (asc.A.suben === 1 ? 'Sube el primero' : 'Suben los ' + enPalabras(asc.A.suben) + ' primeros')
                + (asc.A.po ? (asc.m >= asc.A.suben && asc.m < asc.A.suben + asc.A.po ? ' y tú irías a un repechaje' : ' y ' + (asc.A.po === 1 ? 'el siguiente va' : 'los ' + enPalabras(asc.A.po) + ' siguientes van') + ' a un repechaje') : '') + '.' : ''}</p>
              <a className="bt k" href={aLiga(asc.A.dest || asc.L.id, 'ascenso')}>Ver el ascenso</a>
            </div>
            <ol>{asc.A.filas.slice(0, Math.max(5, Math.min(asc.m + 1, 8))).map((f, i) => (
              <li key={i + f[0]} className={f[4] === miK ? 'soy' : ''}>
                <b className="gr">{i + 1}</b><Car k={f[4]} n={f[0]} z={52} />
                <span>{f[4] && liga.T[f[4]] ? limpio(liga.T[f[4]].n) : limpio(f[0])}<small>{i < (asc.A.suben || 0) ? 'Sube' : i < (asc.A.suben || 0) + (asc.A.po || 0) ? 'Repechaje' : ''}</small></span>
                <em className="gr">{num(f[2])}</em>
              </li>
            ))}</ol>
          </div>
        </section>
      ) : null}
      <LigasParaTi liga={liga} ld={ld} hs={hs} est={est} />
      <Acordar liga={liga} />
      {ld.length ? (
        <section className="lg-mu" id="lgs-todas">
          <div className="an">
            <div className="lg-cb"><h2 className="gr">Todas las ligas</h2><Flechas fila={muro} que="Afiches" /></div>
            <div className="lg-fe" role="group" aria-label="Por estado">
              {FILTROS.map((f) => <button key={f[0]} type="button" aria-pressed={f[0] === fe} onClick={() => setFe(f[0])}>{f[1]} <b>{todas.filter((L) => pasa(L, f)).length}</b></button>)}
            </div>
            {svs.length > 1 ? (
              <div className="lg-sv" role="group" aria-label="Por servidor">
                <button type="button" aria-pressed={!fs} onClick={() => setFs('')}><i className="lg-lo gr td" style={{ '--z': '48px' }}>{ld.length}</i>Todos</button>
                {svs.map((s) => <button key={s} type="button" aria-pressed={s === fs} aria-label={nombreSv(liga, s)} onClick={() => setFs(s)}><Lo sv={s} z={48} />{siglaDe(s)}</button>)}
              </div>
            ) : null}
            <p className="lg-mc" aria-live="polite">{fs ? nombreSv(liga, fs) : svs.length > 1 ? 'Toca un servidor para ver sólo las suyas' : ''}</p>
          </div>
          <ul className="lg-ro lg-mr" ref={muro}>
            {R.length ? R.map((L) => <Afiche key={L.id} liga={liga} L={L} e={est[L.id]} h={hs[L.id]} vivo={vivoDe(L.id)} />) : (
              <li className="va"><p className="gr">Ninguna así</p><p>{fs ? nombreSv(liga, fs) + ' no tiene ligas' : 'No hay ligas'} con ese filtro ahora.</p>
                <button type="button" className="lk" onClick={() => { setFe(''); setFs(''); }}>Ver todas</button></li>
            )}
          </ul>
          {vids.length ? (
            <>
              <div className="an lg-cb mv"><h3 className="gr">Videos de {svVid.length && svVid.length < 4 ? ju(svVid.map((sv) => nombreSv(liga, sv))) : 'las ligas'}</h3><Flechas fila={fvid} que="Videos" /></div>
              <ul className="lg-ro lg-vv" ref={fvid}>
                {vids.map(([L, v]) => {
                  const [tt, de] = tituloVideo(v[1], hs[L.id].ak);
                  return (
                    <li key={v[0]}>
                      <button type="button" onClick={() => setVideo({ vid: v[0], tt })}>
                        <span className="th"><img src={'https://i.ytimg.com/vi/' + encodeURIComponent(v[0]) + '/mqdefault.jpg'} alt="" loading="lazy" decoding="async" width="480" height="270" /></span>
                        <b>{tt}</b><small>{L.n}{de ? ', ' + de : ''}</small>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : null}
        </section>
      ) : null}
      {carr.length ? (
        <section className="lg-nu">
          <div className="an">
            <div>
              <h2 className="gr">Nadie ganó más batallas de liga que {hs[carr[0].L.id].ak(carr[0].raw)}</h2>
              <ol className="lg-ca">{carr.map((c, i) => (
                <li key={c.raw + i}>
                  <Car k={c.k} n={c.raw} z={i ? 48 : 72} />
                  <b><a href={aPerfil(c.k)}><Nom k={c.k} n={hs[c.L.id].ak(c.raw)} /></a></b>
                  <span><i style={{ width: (100 * c.g) / carr[0].g + '%' }} /></span>
                  <em className="gr">{c.g}</em>
                  <small>de {c.j}, en {pl(c.ls.size, 'liga', 'ligas')}</small>
                </li>
              ))}</ol>
            </div>
            {invictos.length ? (
              <div>
                <h3 className="gr">Sin perder ninguna</h3>
                <ul className="lg-iv">{invictos.slice(0, 8).map((x) => (
                  <li key={x.L.id + x.raw}>
                    <Car k={hs[x.L.id].kDe(x.raw)} n={x.raw} z={52} />
                    <span><b>{hs[x.L.id].ak(x.raw)}</b><small>{x.L.n}</small></span>
                    <em className="gr">{x.pg} de {x.pg}</em>
                  </li>
                ))}</ul>
              </div>
            ) : null}
          </div>
        </section>
      ) : null}
      <BandaClausura liga={liga} />
      <Estante liga={liga} titulo="Los que ya salieron campeones" n={6} id="lgs-campeones" />
      <Faq titulo="Cómo funcionan las ligas" L={faqL(svAsc)} />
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
