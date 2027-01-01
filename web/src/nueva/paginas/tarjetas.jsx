// Tarjetas (`#/tarjetas`, y `#/tarjetas/<tipo>` abre en ese tipo), calcada de la maqueta: tu mano, las de toda la Liga, una
// en grande y una contra otra. El CSS es `tarjetas_maq.css`, bajo `.su`. Los números y las imágenes son los de siempre
// (`liga.d.tabla`, `/api/perfiles`, R2); lo que falta para cada una sale de los requisitos del perfil (`req`), no se escribe aquí.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useAlVolver } from '../altura.js';
import { usarCss } from '../../css.js';
import maq from './tarjetas_maq.css?inline';
import css from './tarjetas.css?inline';
import * as RQ from '../../requisitos.js';
import { PAIS, aQuienSigo, limpio, norm, num, quienMira, utc } from '../../liga.js';
import { pedirLigas } from '../../ligas_datos.js';
import { armarYCompartir } from '../../historia.js';
import { imagenTarjeta } from '../../historia_tarjeta.js';
import { Foto } from '../piezas.jsx';
import { usePerfilesLiga } from './eventos_util.jsx';
import { quieto } from '../../anima.js';

const W = typeof window !== 'undefined' ? window : {};
const TIPOS = ['temporada', 'competitivo', 'servidor', 'pais'];
const MANO = ['temporada', 'competitivo', 'servidor', 'pais', 'liga'];
const CL = { temporada: 'su-ct', competitivo: 'su-cc', servidor: 'su-cs', pais: 'su-cp' };
// [nombre, qué mide, el número que lleva, cómo se dice ese número]
const KI = {
  temporada: ['Temporada', 'Todo lo hecho en la temporada: puntos, eventos y podios.', 'ovr', 'de tarjeta'],
  competitivo: ['Competitiva', 'Qué tan bien va cada quien, no cuánto compite. De aquí sale el rango.', 'sc', 'de Score'],
  servidor: ['Servidor', 'Lo hecho en un solo servidor: aquel donde más compite cada quien.', 'osv', 'en su servidor'],
  pais: ['País', 'Los cruces contra gente del mismo país y contra los otros.', 'on', 'de nacional'],
};
// lo que se compara: [campo, cómo se llama, 1 si gana el más bajo]
const VL = {
  temporada: [['ovr', 'Tarjeta'], ['pts', 'Puntos'], ['ev', 'Eventos'], ['pod', 'Podios'], ['pos', 'Puesto', 1]],
  competitivo: [['sc', 'Score'], ['ev', 'Eventos'], ['wr', 'Duelos ganados'], ['oro', 'Títulos']],
  servidor: [['osv', 'En su servidor'], ['ev', 'Eventos'], ['oro', 'Títulos'], ['pts', 'Puntos']],
  pais: [['on', 'Nacional'], ['ev', 'Eventos'], ['pod', 'Podios'], ['pts', 'Puntos']],
};
const dec = (n) => String(n).replace('.', ',');
const val = (v) => { const n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return Number.isNaN(n) ? null : n; };
const mues = (v, c) => {
  const x = val(v);
  if (x == null) return 'Sin dato';
  if (c === 'pts') return x >= 1e6 ? dec((x / 1e6).toFixed(1)) + ' M' : x >= 1000 ? num(Math.round(x / 1000)) + ' mil' : num(x);
  if (c === 'wr') return Math.round(x) + ' %';
  if (c === 'pos') return x + 'º';
  return c === 'sc' ? dec(x) : num(Math.round(x));
};
const plural = (n, a, b) => (n === 1 ? a : b);
const Pais = ({ cc }) => (cc ? <img className="su-fl" src={'/banderas/g/' + cc + '.webp'} alt={PAIS[cc] || ''} width="33" height="22" /> : null);
const numero = (f, t) => { const v = val(f[KI[t][2]]); return v == null ? '' : dec(t === 'competitivo' ? v : Math.round(v)); };

/** Las de liga: `/api/ligas` trae qué tarjetas hay, por persona: [liga, versión, …, puesto] */
function useLigas(sello) {
  const [x, setX] = useState(null);
  useEffect(() => { let vivo = true; pedirLigas(sello).then((d) => { if (vivo) setX(d || {}); }).catch(() => {}); return () => { vivo = false; }; }, [sello]);
  return x;
}

/** El botón que arma tu tarjeta como imagen y la comparte */
function AHistorias({ liga, k, t, className }) {
  const [est, setEst] = useState('');
  const va = () => {
    if (est === 'armando') return;
    armarYCompartir(() => imagenTarjeta(liga, k, t), 'mi-tarjeta-' + t + '-' + k + '.png', 'Mi tarjeta de ' + KI[t][0] + ' de la Liga. ' + location.origin + '/freestyle-rap/r/' + encodeURIComponent(k), setEst, 'tarjetas');
  };
  return <button type="button" className={className} aria-busy={est === 'armando'} onClick={va}>{est === 'armando' ? 'Armando la imagen' : est === 'bajada' ? 'Imagen guardada' : est === 'error' ? 'No se pudo, prueba otra vez' : 'Llevarla a mis historias'}</button>;
}

/** Qué te falta para una tarjeta: [título, [[cuánto, qué, llevas, pide]], botón, a dónde] */
function falta(t, req, entro, verificado) {
  if (t === 'servidor' || (!verificado && t !== 'competitivo' && t !== 'pais' && entro)) {
    return verificado ? ['Se está dibujando', [], '', ''] : ['Sale al verificarte', [['1 minuto', 'Entras, aceptas las reglas y dices de dónde eres', 0, 3]], 'Verificarme', 'cuenta/verificar'];
  }
  if (t === 'temporada') return ['Te falta el nivel 1 del Pase', [['0 de 1', 'Haz dos Tareas del día o una de la semana', 0, 1]], 'Ver mis Tareas', 'pase/misiones'];
  const R = (req && req[t]) || [];
  const de = (q, n) => { const x = R.find((y) => RQ.tipo(y[2]) === q); return x ? [Math.min(x[0], x[1]), x[1]] : [0, n]; };
  if (t === 'competitivo') {
    const [a, b] = de('ev', 10);
    if (a >= b) return ['Se está dibujando', [], '', ''];
    return ['Te ' + plural(b - a, 'falta 1 evento', 'faltan ' + (b - a) + ' eventos'), [[a + ' de ' + b, 'Eventos en servidores Tier 1 y 2, los más activos', a, b]], 'Ver los eventos de hoy', 'eventos'];
  }
  const n = de('dnac', 3), i = de('dint', 3);
  const f = n[1] - n[0] + i[1] - i[0];
  const bandera = R.find((y) => RQ.tipo(y[2]) === 'pais');
  if (verificado && bandera && bandera[0] < bandera[1]) return ['Te falta tu país', [['0 de 1', 'Dinos de dónde eres', 0, 1]], 'Elegir mi país', 'soporte/pais'];
  if (!f) return ['Se está dibujando', [], '', ''];
  return ['Te ' + plural(f, 'falta 1 cruce', 'faltan ' + f + ' cruces'), [[n[0] + ' de ' + n[1], 'Contra gente de tu país, en la llave de un evento', n[0], n[1]], [i[0] + ' de ' + i[1], 'Contra gente de otros países', i[0], i[1]]], 'Buscar eventos', 'eventos'];
}

/** Lo tuyo en números, según la tarjeta */
function misNumeros(liga, f, p, t) {
  const rk = (p && p.rk) || {};
  const sin = [['Sin debut', 'Tu primer evento lo quita']];
  if (!f || !f.ev) return sin;
  const L = {
    temporada: [[f.ovr, 'Tarjeta'], [f.pos ? f.pos + 'º' : null, 'de la Liga'], [f.ev, plural(f.ev, 'evento', 'eventos')], [f.oro || 0, plural(f.oro, 'título', 'títulos')]],
    competitivo: [[f.sc != null && f.sc !== '' ? dec(f.sc) : null, 'Score'], [rk.co ? rk.co[0] + 'º' : null, 'de la Liga'], [f.rg, 'rango']],
    servidor: [[f.osv, 'en ' + f.sv], [f.oro || 0, plural(f.oro, 'título', 'títulos')], [f.pod || 0, plural(f.pod, 'podio', 'podios')], [f.rch && f.rch[1] ? f.rch[1] : null, 'racha más larga']],
    pais: [[f.on, 'nacional'], [rk.pa ? rk.pa[0] + 'º' : null, 'de ' + (PAIS[f.cc] || 'tu país')], [f.du ? f.du[0] : null, 'duelos ganados']],
  }[t];
  const r = L.filter((x) => x[0] != null && x[0] !== '');
  return r.length ? r : sin;
}

/** Arriba: tus cinco, y abajo lo que dice la que tocas */
function Tuyas({ liga, dc, ir, ten, k, P, lx, abrir }) {
  const [sel, setSel] = useState(null);
  const mano = useRef(null);
  const p = k ? P[k] || (P.p || {})[k] : null;
  const f = k ? liga.persona(k) : null;
  const mias = ((lx && lx.cartas) || {})[k] || [];
  const nomLiga = (id) => (((lx && lx.lobby && lx.lobby.ligas) || []).find((L) => L.id === id) || {}).n || '';
  const lig = mias.filter((c) => nomLiga(c[0]));
  const act = sel || TIPOS.find((t) => !ten.includes(t)) || 'temporada';
  const verificado = !!k;
  const bl = (dc && dc.bl) || [];
  useLayoutEffect(() => {
    const c = mano.current;
    const b = c && c.querySelector('[aria-pressed=true]');
    if (b && c.scrollWidth > c.clientWidth + 4) c.scrollTo({ left: b.offsetLeft - (c.clientWidth - b.offsetWidth) / 2, behavior: sel && !quieto() ? 'smooth' : 'auto' });
  }, [act, sel]);
  const si = ten.includes(act);
  let cuerpo;
  if (act === 'liga') {
    cuerpo = (
      <>
        <div><h2 className="gr">De liga</h2><p>Una por cada liga de servidor en la que compites, con tu puesto en su tabla.</p></div>
        <ul className="tj-l">{lig.length ? lig.map((c) => <li key={c[0]}><b className="gr">{c[3] ? c[3] + 'º' : ''}</b><span>{nomLiga(c[0])}</span></li>)
          : <li><b className="gr">0</b><span>Todavía no estás en ninguna liga. Hay varias abiertas y anotarse es gratis.</span></li>}</ul>
        <div className="tj-ac"><button type="button" className="bt n k" onClick={() => ir('ligas')}>Ver las ligas</button></div>
      </>
    );
  } else if (si) {
    cuerpo = (
      <>
        <div><h2 className="gr">{KI[act][0]}</h2><p>{KI[act][1]}</p></div>
        <div className="tj-nn">{misNumeros(liga, f, p, act).map((x) => <span key={x[1]}><b className="gr">{x[0]}</b>{x[1]}</span>)}</div>
        <div className="tj-ac"><button type="button" className="bt n k" onClick={() => abrir(act)}>Verla en grande</button><AHistorias liga={liga} k={k} t={act} className="lk" /><button type="button" className="lk" onClick={() => ir('inventario')}>Cambiarle el diseño</button></div>
      </>
    );
  } else {
    const F = falta(act, p && p.req, !!dc, verificado);
    cuerpo = (
      <>
        <div><h2 className="gr">{F[0]}</h2><p><b>Tarjeta de {KI[act][0]}.</b> {KI[act][1]}</p></div>
        <ul className="tj-l">{F[1].length ? F[1].map((x) => (
          <li key={x[1]}><b className="gr">{x[0]}</b><span>{x[1]}<s aria-hidden="true">{Array.from({ length: x[3] }, (_, i) => <i key={i} className={i < x[2] ? 'o' : undefined} />)}</s></span></li>
        )) : <li><b className="gr">Ya</b><span>Cumpliste todo. Sale en la próxima vuelta y te avisamos.</span></li>}</ul>
        <div className="tj-ac">{!dc ? <button type="button" className="bt n k" onClick={() => ir('cuenta/verificar')}>Entrar</button> : F[2] ? <button type="button" className="bt n k" onClick={() => ir(F[3])}>{F[2]}</button> : null}</div>
      </>
    );
  }
  const primera = lig[0];
  const imgLiga = primera ? liga.d.r2 + '/' + encodeURIComponent(k) + '/liga-' + primera[0] + '.chica.webp?v=' + primera[1] : '';
  return (
    <section className="tj" aria-labelledby="tjh">
      <Foto className="su-bg" src={liga.d.r2 ? liga.d.r2 + '/web/ia-metro.webp' : ''} lazy={false} />
      <div className="an"><h1 className="gr" id="tjh">Tus tarjetas</h1>
        <div className="tj-m" ref={mano} data-corre role="group" aria-label="Tus tarjetas">
          {MANO.map((a) => {
            const hay = a === 'liga' ? !!imgLiga : ten.includes(a);
            const nm = a === 'liga' ? 'De liga' : KI[a][0];
            return (
              <button key={a} type="button" aria-pressed={a === act} aria-label={nm + (hay ? '' : ', todavía no la tienes')} onClick={() => setSel(a)}>
                {a === 'liga' ? (imgLiga ? <img className="su-c su-ct" src={imgLiga} alt="" /> : <span className="tj-x"><b className="gr">?</b>Tarjeta de liga</span>)
                  : hay ? <img className={'su-c ' + CL[a]} src={liga.cartaUrl(k, a, true)} alt="" />
                    : bl.includes(a) ? <img className="su-c su-ct" src={liga.d.r2 + '/' + encodeURIComponent(k) + '/bloq-' + a + '.webp'} alt="" />
                      : <span className="tj-x"><b className="gr">?</b>{nm}</span>}
              </button>
            );
          })}
        </div>
      </div>
      <div className="tj-d" aria-live="polite"><div className="an">{cuerpo}</div></div>
    </section>
  );
}

/** Las de toda la Liga: el primero en grande y los que siguen */
function Todas({ liga, tip, setTip, por, abrir }) {
  const [fil, setFil] = useState('todas');
  const [sv, setSv] = useState('');
  const [bus, setBus] = useState('');
  const [n, setN] = useAlVolver('tj-n', 9);
  const nuevas = useMemo(() => {
    const d = liga.desdeLunes();
    return new Set((liga.muro || []).filter((it) => it.tipo === 'tarjeta' && it.carta === tip && utc(it.t) >= d).flatMap((it) => it.ks || []));
  }, [liga, tip]);
  const sigo = useMemo(() => new Set(aQuienSigo()), []);
  const svs = useMemo(() => [...new Set(Object.values(por).flat().map((f) => f.sv))].filter(Boolean).map((s) => [s, (liga.svs[s] || {}).nombre || s]).sort((a, b) => a[1].localeCompare(b[1])), [por, liga]);
  const q = norm(bus).toLowerCase().trim();
  const L = por[tip].map((f, i) => [f, i + 1]).filter(([f]) => (fil === 'todas' || (fil === 'nuevas' ? nuevas : sigo).has(f.k)) && (!sv || f.sv === sv) && (!q || norm(limpio(f.n)).toLowerCase().includes(q)));
  const hoja = L.map((x) => x[0]);
  const pon = (f) => { f(); setN(9); };
  const a = L[0];
  const R = L.slice(1, n);
  return (
    <section className="su-b su-s" id="tjg" aria-labelledby="tjgh"><div className="an">
      <div className="su-tt"><h2 className="gr" id="tjgh">Las de toda la Liga</h2><p className="tj-gm">{KI[tip][1]}</p></div>
      <div className="tj-ti" role="group" aria-label="Qué tarjeta">{TIPOS.map((t) => <button key={t} type="button" className="gr" aria-pressed={t === tip} onClick={() => pon(() => setTip(t))}>{KI[t][0]}</button>)}</div>
      <div className="tj-f">
        <div role="group" aria-label="Cuáles">{[['todas', 'Todas'], ['nuevas', 'De esta semana'], ['sigo', 'A quién sigo']].map((x) => <button key={x[0]} type="button" aria-pressed={x[0] === fil} onClick={() => pon(() => setFil(x[0]))}>{x[1]}</button>)}</div>
        <select className="su-sel" aria-label="De qué servidor" value={sv} onChange={(e) => pon(() => setSv(e.target.value))}><option value="">De todos los servidores</option>{svs.map((s) => <option key={s[0]} value={s[0]}>{s[1]}</option>)}</select>
        <label><span className="ocu">Buscar a alguien</span><input className="su-in" type="search" placeholder="Buscar a alguien" autoComplete="off" value={bus} onChange={(e) => pon(() => setBus(e.target.value))} /></label>
      </div>
      {!a ? (
        <div className="tj-na"><b className="gr">{fil === 'sigo' && !q && !sv ? 'Nadie de los que sigues la tiene' : 'No hay ninguna así'}</b>
          <p>{q ? 'Nadie con «' + bus.trim() + '» entre las mejores. Prueba con menos letras.' : 'Quita un filtro y vuelven todas.'}</p>
          <button type="button" className="bt n k" onClick={() => pon(() => { setFil('todas'); setSv(''); setBus(''); })}>Quitar los filtros</button></div>
      ) : (
        <div className="tj-gg">
          <button type="button" className="tj-1" onClick={() => abrir(hoja, 0)}><em className="gr">{a[1] + 'º'}</em><img className={'su-c ' + CL[tip]} src={liga.cartaUrl(a[0].k, tip)} alt="" /><b className="gr">{limpio(a[0].n)}</b>
            <span><Pais cc={a[0].cc} />{PAIS[a[0].cc] || ''}</span><span>{numero(a[0], tip)} {KI[tip][3]}</span></button>
          <div>
            <div className="tj-2">{R.length ? R.map(([f, i], j) => (
              <button key={f.k} type="button" onClick={() => abrir(hoja, j + 1)}><img className={'su-c ' + CL[tip]} src={liga.cartaUrl(f.k, tip, true)} alt="" loading="lazy" /><b>{limpio(f.n)}</b><span><Pais cc={f.cc} />{i + 'º'}, con {numero(f, tip)}</span></button>
            )) : <p>Es la única con esos filtros.</p>}</div>
            <div className="tj-pi">{L.length > n ? <button type="button" className="bt n k" onClick={() => setN(n + (n < 18 ? 9 : 18))}>Ver más tarjetas</button> : null}<p>Faltan dos tarjetas: Prime e Histórica. Llegan con la próxima temporada.</p></div>
          </div>
        </div>
      )}
    </div></section>
  );
}

/** Una en grande: se pasa con las flechas, el teclado o el dedo */
function Grande({ liga, h, setH, por, ten, yoK, P, ir, comparar }) {
  const ref = useRef(null);
  const toque = useRef(null);
  const mi = !!(h && h.mia);
  const mueve = (v) => setH((x) => (!x ? x : x.mia ? { ...x, t: ten[(ten.indexOf(x.t) + v + ten.length) % ten.length] } : { ...x, i: (x.i + v + x.lista.length) % x.lista.length }));
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (h && !d.open) { try { d.showModal(); } catch (e) { d.setAttribute('open', ''); } document.documentElement.style.overflow = 'hidden'; }
    if (!h && d.open) d.close();
  }, [h]);
  useEffect(() => () => { document.documentElement.style.overflow = ''; }, []);
  const f = h ? (mi ? liga.persona(yoK) : h.lista[h.i]) : null;
  const t = h ? h.t : 'temporada';
  let N = [];
  if (f) {
    const pu = por[t].findIndex((x) => x.k === f.k) + 1;
    const rk = ((P[f.k] || (P.p || {})[f.k] || {}).rk) || {};
    const de = mi && t === 'pais' && rk.pa ? [rk.pa[0] + 'º', 'de ' + (PAIS[f.cc] || 'tu país')] : [pu ? pu + 'º' : '', 'de la Liga'];
    N = !f.ev ? [['Sin debut', 'todavía']] : [[numero(f, t), KI[t][3]], de, [f.ev, plural(f.ev, 'evento', 'eventos')], [f.oro || 0, plural(f.oro, 'título', 'títulos')]].filter((x) => x[0] !== '');
  }
  const cierra = () => { const d = ref.current; if (d && d.open) d.close(); };
  const L = h ? (mi ? ten : h.lista) : [];
  const [est, setEst] = useState('');
  const comparte = () => {
    const u = location.origin + '/freestyle-rap/r/' + encodeURIComponent(f.k);
    if (navigator.share) { navigator.share({ title: limpio(f.n), url: u }).catch(() => {}); return; }
    if (navigator.clipboard) navigator.clipboard.writeText(u).then(() => { setEst('Enlace copiado'); setTimeout(() => setEst(''), 2500); }).catch(() => {});
  };
  return (
    <dialog className="tj-h" ref={ref} aria-label="Tarjeta en grande" onClose={() => { document.documentElement.style.overflow = ''; setH(null); }} onClick={(e) => { if (e.target === ref.current) cierra(); }}
      onKeyDown={(e) => { if (L.length > 1 && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) mueve(e.key === 'ArrowRight' ? 1 : -1); }}
      onTouchStart={(e) => { toque.current = [e.touches[0].clientX, e.touches[0].clientY]; }}
      onTouchEnd={(e) => { const a = toque.current, b = e.changedTouches[0]; if (!a || L.length < 2) return; const x = b.clientX - a[0], y = b.clientY - a[1]; if (Math.abs(x) > 60 && Math.abs(x) > Math.abs(y) * 1.5) mueve(x < 0 ? 1 : -1); }}>
      {f ? (
        <div className="tj-hg">
          <div className="tj-hi"><img className={'su-c ' + CL[t]} src={liga.cartaUrl(f.k, t)} alt={'Tarjeta de ' + KI[t][0] + ' de ' + limpio(f.n)} /></div>
          <div className="tj-ht">
            <button type="button" className="tj-hx" onClick={cierra}>Cerrar</button>
            <h3 className="gr">{limpio(f.n)}</h3><span className="fl"><Pais cc={f.cc} />{PAIS[f.cc] || ''}</span>
            <div className="tj-hn">{N.map((x) => <span key={x[1]}><b className="gr">{x[0]}</b>{x[1]}</span>)}</div>
            <p>{KI[t][1]}</p>
            {mi ? <><AHistorias liga={liga} k={f.k} t={t} className="bt n" /><button type="button" className="lk" onClick={() => { cierra(); ir('inventario'); }}>Cambiarle el diseño</button></>
              : (
                <>
                  <button type="button" className="bt n" onClick={() => { cierra(); comparar(f.k, t); }}>{yoK && f.k !== yoK ? 'Compararla con la mía' : 'Compararla'}</button>
                  <button type="button" className="lk" onClick={() => { cierra(); ir('r/' + encodeURIComponent(f.k)); }}>Ver su perfil</button>
                  <button type="button" className="lk" onClick={comparte}>{est || 'Compartir su tarjeta'}</button>
                </>
              )}
            {L.length > 1 ? <div className="na"><button type="button" onClick={() => mueve(-1)}>Anterior</button><button type="button" onClick={() => mueve(1)}>Siguiente</button></div> : null}
          </div>
        </div>
      ) : null}
    </dialog>
  );
}

/** Tarjeta contra tarjeta */
function Contra({ liga, por, yoK, c, setC, refe }) {
  const G = por[c.t];
  const en = (k) => G.find((f) => f.k === k);
  const A = en(c.a) || (yoK && c.b !== yoK && en(yoK)) || G.find((f) => f.k !== c.b) || null;
  const B = (c.b !== (A && A.k) && en(c.b)) || G.find((f) => !A || f.k !== A.k) || null;
  if (!A || !B) return null;
  let a = 0, b = 0;
  const filas = VL[c.t].map(([campo, t, menos]) => {
    const x = val(A[campo]), y = val(B[campo]);
    const g = x == null || y == null || x === y ? 0 : (x > y) !== !!menos ? 1 : 2;
    if (g === 1) a += 1; if (g === 2) b += 1;
    return <div className="tj-vr" key={campo}><b className={'gr' + (g === 1 ? ' g' : '')}>{mues(A[campo], campo)}</b><span>{t}</span><b className={'gr' + (g === 2 ? ' g' : '')}>{mues(B[campo], campo)}</b></div>;
  });
  const ops = (otro) => { const yo = en(yoK); return (yo ? [yo, ...G.filter((f) => f !== yo)] : G).filter((f) => f.k !== otro).map((f) => <option key={f.k} value={f.k}>{limpio(f.n)}</option>); };
  const lado = (f, otro, cual, tx) => (
    <div className="tj-vc"><img className={'su-c ' + CL[c.t]} src={liga.cartaUrl(f.k, c.t)} alt="" loading="lazy" /><label>{tx}<select className="su-sel" value={f.k} onChange={(e) => setC({ ...c, a: A.k, b: B.k, [cual]: e.target.value })}>{ops(otro)}</select></label></div>
  );
  return (
    <section className="tj-v" ref={refe} aria-labelledby="tjvh">
      <Foto className="su-bg" src={liga.d.r2 ? liga.d.r2 + '/web/ia-plaza.webp' : ''} />
      <div className="an">
        <div className="su-tt"><h2 className="gr" id="tjvh">Tarjeta contra tarjeta</h2><div className="tj-vt" role="group" aria-label="Qué tarjeta comparas">{TIPOS.map((t) => <button key={t} type="button" aria-pressed={t === c.t} onClick={() => setC({ a: A.k, b: B.k, t })}>{KI[t][0]}</button>)}</div></div>
        <div className="tj-vg">
          {lado(A, B.k, 'a', 'Una tarjeta')}
          <div className="tj-vl"><div className="tj-vd" aria-live="polite"><b className="gr">{a === b ? 'Van parejos' : limpio((a > b ? A : B).n) + ' va adelante'}</b><p>{a === b ? a + ' a ' + b : 'Gana en ' + Math.max(a, b) + ' de ' + VL[c.t].length}</p></div>{filas}</div>
          {lado(B, A.k, 'b', 'Contra')}
        </div>
      </div>
    </section>
  );
}

export default function Tarjetas({ liga, ruta, ir }) {
  usarCss('n-tarjetas', maq + css);
  const dc = quienMira().dc || null;
  const yoK = (liga.yo && liga.yo.k) || (dc && dc.clave) || '';
  const P = usePerfilesLiga() || {};
  const lx = useLigas(liga.d.sello);
  const pide = TIPOS.includes(ruta.partes[0]) ? ruta.partes[0] : '';
  const [tip, setTip] = useState(pide || 'temporada');
  const [h, setH] = useState(null);
  const [c, setC] = useState({ t: 'temporada', a: (ruta.q && ruta.q.a) || '', b: (ruta.q && ruta.q.b) || '' });
  const contra = useRef(null);
  // cada tipo, con quien la tiene y su cara, ordenado por el número que lleva
  const por = useMemo(() => {
    const con = (liga.d.tabla || []).filter((f) => (f.c || []).length && f.fo !== 0);
    return Object.fromEntries(TIPOS.map((t) => [t, con.filter((f) => f.c.includes(t) && val(f[KI[t][2]]) != null)
      .sort((a, b) => (t === 'temporada' ? (a.pos || 999) - (b.pos || 999) : val(b[KI[t][2]]) - val(a[KI[t][2]]) || (a.o || 999) - (b.o || 999)))]));
  }, [liga]);
  const yo = yoK ? liga.persona(yoK) : null;
  const ten = TIPOS.filter((t) => yo && (yo.c || []).includes(t));
  useEffect(() => { if (ruta.q && ruta.q.a && ruta.q.b && contra.current) contra.current.scrollIntoView(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const comparar = (k, t) => { setC({ t, a: yoK && k !== yoK ? yoK : '', b: k }); setTimeout(() => { if (contra.current) contra.current.scrollIntoView({ behavior: quieto() ? 'auto' : 'smooth' }); }, 60); };
  return (
    <main className="su" style={liga.d.r2 ? { '--i-ia-metro': "url('" + liga.d.r2 + "/web/ia-metro.webp')" } : undefined}>
      <Tuyas liga={liga} dc={dc} ir={ir} ten={ten} k={yoK} P={P} lx={lx} abrir={(t) => setH({ mia: true, t })} />
      <Todas key={pide} liga={liga} tip={tip} setTip={setTip} por={por} abrir={(lista, i) => setH({ t: tip, lista, i })} />
      <Contra liga={liga} por={por} yoK={yoK} c={c} setC={setC} refe={contra} />
      <Grande liga={liga} h={h} setH={setH} por={por} ten={ten} yoK={yoK} P={P} ir={ir} comparar={comparar} />
    </main>
  );
}
