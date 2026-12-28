// Los «Momentos» del perfil: la tira de círculos de la maqueta (`.zhi`) —su servidor, su crew, sus títulos, sus finales,
// sus cazas, sus videos, su rango y su debut— y la ventana donde pasan como historias, a pantalla entera (`.zvh`).
// Todo sale de lo que el perfil ya tiene (`datosV10()`, `/api/perfiles`, la tabla y las crews). Sin dato no hay círculo.
// «Tu historia» (una foto o algo tuyo, 24 horas) va de primera: `../mi_historia.jsx`.
import { useEffect, useMemo, useRef, useState } from 'react';
import { EscudoCrew } from './comunidad_util.jsx';
import { DUENO, limpio, num, quienMira, siglaDe } from '../../liga.js';
import { sinB } from '../../perfil_datos.js';
import { TEMAS } from '../ajustes_nueva.js';
import { escenaDe } from '../../fondos.js';
import { crewDe, useCrews } from '../../crews.js';
import { NuevaHistoria, borrarHistoria, fondoH, haceH, useHistorias } from '../mi_historia.jsx';
import { CaraN, Tj, cl, coma, fechaL, nomEvento, rangoDe, tuSu } from './perfiles_util.jsx';

const esVideo = (v) => Array.isArray(v) && /^[\w-]{6,20}$/.test(String(v[0] || ''));
const quieto = () => typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion:reduce)').matches;

/** La ventana: una lámina por vez; tocar la mitad derecha avanza, la izquierda vuelve, y al final pasa al círculo que sigue */
function Ventana({ M, m0, alCerrar, alAgregar, alBorrar }) {
  const ref = useRef(null);
  const [pos, setPos] = useState([m0, 0]);
  useEffect(() => {
    const d = ref.current;
    if (!d) return undefined;
    try { if (!d.open) d.showModal(); } catch (e) { d.setAttribute('open', ''); }
    const antes = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => { document.documentElement.style.overflow = antes; };
  }, []);
  const [m, s] = pos;
  const { t, L } = M[Math.min(m, M.length - 1)];
  const x = L[Math.min(s, L.length - 1)];
  const mover = (d) => {
    let mm = m, ss = s + d;
    if (ss < 0) { mm -= 1; if (mm < 0) { mm = 0; ss = 0; } else ss = M[mm].L.length - 1; } else if (ss >= M[mm].L.length) { mm += 1; ss = 0; if (mm >= M.length) { alCerrar(); return; } }
    setPos([mm, ss]);
  };
  return (
    <dialog className="pf-zvh" ref={ref} aria-label="Momentos" onClose={alCerrar} onCancel={alCerrar}
      onClick={(e) => { if (e.target === ref.current) alCerrar(); }}
      onKeyDown={(e) => { if (e.key === 'ArrowRight') mover(1); if (e.key === 'ArrowLeft') mover(-1); }}>
      <div className="pf-zvc">
        {x.f ? <img className={cl('pf-zv1', x.v && 'pf-ev', x.fo && 'pf-fo')} src={x.f} alt="" /> : null}
        <div className="pf-zv2">{L.length > 16 ? null : L.map((_, j) => <i key={j} className={j <= s ? 'pf-ya' : undefined} />)}</div>
        <p className="pf-zv3">{t}{L.length > 1 ? ', ' + (s + 1) + ' de ' + L.length : ''}</p>
        <div className="pf-zv4">{x.i}</div>
        <div className="pf-zv5">
          <h3>{x.h}</h3>
          <p>{x.x}</p>
          {x.v ? <a className="pf-bt" href={'https://www.youtube.com/watch?v=' + encodeURIComponent(x.v)} target="_blank" rel="noopener noreferrer">Ver el video</a> : null}
          {x.id && alBorrar ? <p className="pf-zv6">{alAgregar ? <button type="button" className="lk" onClick={alAgregar}>Agregar otra</button> : null}<button type="button" className="lk" onClick={() => alBorrar(x.id)}>Borrar esta</button></p> : null}
        </div>
      </div>
      <button type="button" className="pf-zvp" aria-label="Anterior" onClick={() => mover(-1)} />
      <button type="button" className="pf-zvn" aria-label="Siguiente" autoFocus onClick={() => mover(1)} />
      <button type="button" className="pf-zvx" aria-label="Cerrar" onClick={alCerrar}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" /></svg>
      </button>
    </dialog>
  );
}

/** El dibujo de una historia: tu tarjeta, o la tuya con la de quien cazaste. Una foto va sola */
function arteDe(liga, k, q, r) {
  if (q === 'foto') return null;
  const u = q === 'cruce' && r ? liga.cartaUrl(r, 'temporada', true) : '', mia = <Tj liga={liga} k={k} carta="temporada" />;
  return u ? <span className="pf-zduo">{mia}<img src={u} alt={'Tarjeta de ' + limpio(liga.nombreDe(r))} /></span> : mia;
}

export default function Momentos({ liga, k, f, p, D, esYo }) {
  const [abre, setAbre] = useState(-1), [nueva, setNueva] = useState(false), [dice, setDice] = useState('');
  const todas = useHistorias(), his = useMemo(() => todas.filter((h) => h.k === k), [todas, k]);
  const tira = useRef(null);
  useEffect(() => { setAbre(-1); }, [k]);
  useCrews();
  const cv = crewDe(k);
  const crew = liga.crewDe(f);
  const r2 = (liga.d && liga.d.r2) || '';
  const M = useMemo(() => {
    const o = [];
    if (his.length) {
      o.push({ t: tuSu(esYo, 'Tu historia', 'Su historia'), ico: <CaraN liga={liga} k={k} n={f.n} />, c: '#e41373', n: his.length,
        L: his.map((h) => ({ id: h.id, f: fondoH(liga, h), fo: !!h.u, i: arteDe(liga, k, h.q, h.r), h: h.x, x: haceH(h.t) })) });
    }
    const mas = (t, ico, c, n, L) => o.push({ t, ico, c, n, L });
    const fondo = escenaDe(f.sv) || (r2 ? r2 + '/web/escena.webp' : '');
    const tj = (c) => <Tj liga={liga} k={k} carta={c && liga.cartaUrl(k, c) ? c : 'temporada'} />;
    const lar = (e) => [fechaL(e.t), e.gente ? e.gente + ' raperos' : '', e.pts ? '+' + num(e.pts) : ''].filter(Boolean).join(', ');
    // su servidor
    if (f.sv && liga.logo(f.sv)) {
      const nom = limpio((liga.svs[f.sv] || {}).nombre || '') || siglaDe(f.sv);
      const ahi = D.evs.filter((e) => String(e.sv).toUpperCase() === String(f.sv).toUpperCase()).length;
      mas(tuSu(esYo, 'Mi servidor', 'Su servidor'), <img src={liga.logo(f.sv)} alt="" />, (TEMAS[f.sv] || [])[0] || (liga.svs[f.sv] || {}).color || '#7b3ff2', 0, [{
        f: fondo, i: <img className="pf-zlo" src={liga.logo(f.sv)} alt="" />, h: nom,
        x: ahi && D.evs.length ? tuSu(esYo, 'Aquí has competido ' + ahi + ' de tus ' + D.evs.length + ' veces.', 'Aquí ha competido ' + ahi + ' de sus ' + D.evs.length + ' veces.') : '',
      }]);
    }
    // su crew
    const cn = cv ? cv.c.nombre : crew ? crew.crew : '';
    const logo = (cv && cv.c && cv.c.logo) || (crew && crew.logo) || '';
    if (cn) {
      const rk = (p && p.rk && p.rk.cr) || null;
      const sg = (cv && cv.c && cv.c.sigla) || (crew && crew.sigla) || '';
      const ico = logo ? <EscudoCrew logo={logo} nombre={cn} sigla={sg} className="pf-zcwi" /> : <b className="pf-gr">{limpio(cn).charAt(0).toUpperCase()}</b>;
      mas(tuSu(esYo, 'Mi crew', 'Su crew'), ico, '#e5484d', 0, [{
        f: r2 ? r2 + '/web/escena.webp' : '', i: logo ? <EscudoCrew logo={logo} nombre={cn} sigla={sg} className="pf-zcwi pf-zlo" /> : <b className="pf-gr pf-zlo">{limpio(cn).charAt(0).toUpperCase()}</b>, h: limpio(cn),
        x: rk && rk[1] > 0 ? tuSu(esYo, 'Vas ', 'Va ') + rk[1] + '.º de ' + rk[2] + ' en la crew.' : '',
      }]);
    }
    // títulos y finales
    const T = D.evs.filter((e) => e.pu === 'Campeón').sort((a, b) => b.t - a.t);
    const F = D.evs.filter((e) => e.pu === 'Subcampeón').sort((a, b) => b.t - a.t);
    if (T.length) mas('Títulos', tj(), '#ffd84d', T.length, T.map((e) => ({ f: escenaDe(e.sv) || fondo, i: tj(), h: nomEvento(liga, e), x: 'Campeón. ' + lar(e) })));
    if (F.length) {
      mas('Finales', tj('competitivo'), '#d6dade', F.length,
        F.map((e) => ({ f: escenaDe(e.sv) || fondo, i: tj(), h: nomEvento(liga, e), x: tuSu(esYo, 'Llegaste a la final. ', 'Llegó a la final. ') + lar(e) })));
    }
    // sus cazas (de sus publicaciones: a quién, qué era y cuánto cobró)
    const CZ = ((p && p.mu) || []).filter((it) => it && it.tipo === 'caza' && it.a);
    if (CZ.length) {
      const cara = (it, c) => <CaraN liga={liga} n={it.a} className={c} />;
      mas('Cazas', cara(CZ[0]), '#e41373', CZ.length, CZ.map((it) => ({
        f: fondo, i: cara(it, 'pf-zlo'), h: tuSu(esYo, 'Cazaste', 'Cazó') + ' a ' + sinB(liga.aka(it.a)),
        x: [it.cat ? 'Era ' + it.cat + '.' : '', [it.t ? fechaL(Date.parse(it.t)) : '', it.pts ? '+' + num(it.pts) : ''].filter(Boolean).join(', ')].filter(Boolean).join(' '),
      })));
    }
    // sus videos
    const VS = ((p && p.vid) || []).concat((p && p.vp) || []).filter(esVideo);
    if (VS.length) {
      const mini = (v, q) => 'https://i.ytimg.com/vi/' + encodeURIComponent(v) + '/' + q + '.jpg';
      mas('Videos', <img src={mini(VS[0][0], 'mqdefault')} alt="" />, '#fff', VS.length,
        VS.map((v) => ({ f: mini(v[0], 'hqdefault'), i: null, h: limpio(v[1] || 'Batalla'), x: limpio(v[2] || ''), v: v[0] })));
    }
    // su rango
    const rg = rangoDe(liga, f);
    if (rg) {
      const R = liga.d.rangos || [];
      const ri = R.findIndex((x) => x.r === rg);
      const sig = ri > 0 ? R[ri - 1] : null;
      const sc = Number(f.sc) || 0;
      const col = liga.colorRg(rg);
      mas('Rango ' + rg, <b className="pf-gr pf-zra0" style={{ background: col }}>{rg}</b>, col, 0, [{
        f: r2 ? r2 + '/web/escena.webp' : '', i: <b className="pf-gr pf-zlo pf-zra0" style={{ background: col }}>{rg}</b>, h: 'Rango ' + rg,
        x: sig && sig.min > sc ? tuSu(esYo, 'Te faltan ', 'Le faltan ') + coma(sig.min - sc) + ' para la ' + sig.r + '.' : 'Con ' + coma(sc) + '.',
      }]);
    }
    // su debut
    const d0 = D.enT[0];
    if (d0) {
      mas('Debut', <CaraN liga={liga} k={k} n={f.n} />, '#29b298', 0, [{
        f: escenaDe(d0.sv) || fondo, i: tj(), h: nomEvento(liga, d0),
        x: tuSu(esYo, 'Tu primer evento, el ', 'Su primer evento, el ') + fechaL(d0.t) + (d0.pu ? tuSu(esYo, ', y saliste ', ', y salió ') + String(d0.pu).toLowerCase() : '') + '.',
      }]);
    }
    return o.filter((x) => x.L.length);
  }, [liga, k, f, p, D, esYo, cv, crew, r2, his]);
  // lo tuyo que se puede contar: tu último título, tu mejor noche, a quien cazaste y tu tarjeta
  const O = useMemo(() => {
    if (!esYo) return [];
    const T = D.evs.filter((e) => e.pu === 'Campeón').sort((a, b) => b.t - a.t), N = [...T].sort((a, b) => (b.gente || 0) - (a.gente || 0))[0], out = [];
    const cz = ((p && p.mu) || []).find((it) => it && it.tipo === 'caza' && it.a), rv = cz ? liga.quien(cz.a) : null;
    if (T[0]) out.push({ q: 'titulo', et: 'Tu último título', sv: T[0].sv, r: '', x: ('Gané ' + nomEvento(liga, T[0])).slice(0, 60) });
    if (N && N.gente) out.push({ q: 'noche', et: 'Tu mejor noche', sv: N.sv, r: '', x: ('Gané ' + nomEvento(liga, N) + ', entre ' + N.gente).slice(0, 60) });
    if (rv && rv.k) out.push({ q: 'cruce', et: 'Tu cruce con ' + sinB(liga.aka(cz.a)), sv: f.sv || '', r: rv.k, x: ('Le gané a ' + sinB(liga.aka(cz.a))).slice(0, 60) });
    const pos = Number(f.pos) || 0;
    out.push({ q: 'carta', et: 'Tu tarjeta', sv: '', r: '', x: pos ? 'Voy ' + pos + ' en la Temporada' : 'Mira mi tarjeta' });
    return out;
  }, [esYo, D, p, liga, f]);
  const subible = esYo && !his.length, jefe = String((quienMira().dc || {}).id || '') === DUENO;
  if (!M.length && !subible) return null;
  const cerrar = () => {
    const i = abre;
    setAbre(-1);
    const b = tira.current && tira.current.children[i + (subible ? 1 : 0)];
    if (b && b.focus) b.focus({ preventScroll: true });
  };
  return (
    <>
    <section className="pf-zhi" aria-label="Momentos">
      <div className="pf-an pf-zhi0" ref={tira}>
        {subible ? <button type="button" style={{ '--rc': '#77777f' }} onClick={() => setNueva(true)}><span><CaraN liga={liga} k={k} n={f.n} /></span><em className="pf-mas">+</em><b>Tu historia</b></button> : null}
        {M.map(({ t, ico, c, n }, i) => (
          <button key={t} type="button" style={{ '--rc': c }} onClick={() => setAbre(i)}><span>{ico}</span>{n ? <em>{n}</em> : null}<b>{t}</b></button>
        ))}
      </div>
    </section>
      {abre >= 0 ? <Ventana key={abre + (quieto() ? 'q' : '')} M={M} m0={abre} alCerrar={cerrar} alAgregar={esYo ? () => { setAbre(-1); setNueva(true); } : null}
        alBorrar={(esYo || jefe) ? async (id) => { const e = await borrarHistoria(id); setAbre(-1); setDice(e || 'Borrada'); } : null} /> : null}
      {nueva ? <NuevaHistoria liga={liga} O={O} arte={(q, r) => arteDe(liga, k, q, r)} alCerrar={() => setNueva(false)} alSubir={() => setDice('Subida. Toca tu círculo para verla')} /> : null}
      {dice ? <p className="pf-an" role="status">{dice}</p> : null}
    </>
  );
}
