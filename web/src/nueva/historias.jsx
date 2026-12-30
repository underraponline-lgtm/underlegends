// Las historias de arriba del Lobby: los círculos de la maqueta con las historias de siempre adentro. Se baja aparte,
// cuando el Lobby ya está dibujado: mientras tanto se ven los servidores solos (`Comunidades` de lobby.jsx).
//
// Lo que cuenta cada una (`gruposHistorias`) y su ventana (`Visor`) son los de la página de hoy: un solo lugar. Su CSS
// sale de `herramientas/css_historias.py`, que lo recorta de estilo.css y vivo.css y le pone `.hsv` adelante para que no
// toque nada más de esta página.
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { usarCss } from '../css.js';
import css from './historias.css?inline';
import { limpio, mult, quienMira, siglaDe } from '../liga.js';
import { CaraH, CrewCirculo, apagadoH, escenaDe, gruposHistorias, ordenHistorias } from '../arriba.jsx';
import { hayPista } from '../beats.js';
import { Visor } from '../abajo.jsx';
import { accion } from '../piezas.jsx';
import { VentanaVideo } from '../video.jsx';
import { Cara, Escudo } from './piezas.jsx';
import { HistoriaPago, usePagadas } from './historia_pago.jsx';
import { VerHistoria, borrarHistoria, fondoH, useHistorias } from './mi_historia.jsx';
import { Adelanto } from './adelanto.jsx';
import { cargando } from './partes.jsx';
import { quieto } from '../anima.js';

const Subir = lazy(() => import('./historia_nueva.jsx').catch(() => ({ default: () => null })));

const LLAVE = 'lg:historias2';
const leer = () => { try { return JSON.parse(localStorage.getItem(LLAVE)) || {}; } catch (e) { return {}; } };
const guardar = (n) => {
  const ks = Object.keys(n);
  if (ks.length > 600) ks.sort((a, b) => n[a] - n[b]).slice(0, ks.length - 600).forEach((k) => delete n[k]);
  try { localStorage.setItem(LLAVE, JSON.stringify(n)); } catch (e) { /* sin guardar */ }
  return n;
};

/** Lo visto, historia por historia: en este aparato y, con cuenta, en los demás (la misma ruta que la página de hoy). */
let vioHoy = 0, sumado = '';   // cuántas viste en esta visita, y de qué cuenta ya se sumó lo de los otros aparatos
function useVistos() {
  const [vistos, setVistos] = useState(leer);
  const cola = useRef(new Set()), reloj = useRef(0);
  const mandar = useCallback((alIrse) => {
    const ids = [...cola.current].filter((x) => x.length <= 200).slice(0, 30);
    if (!ids.length || !quienMira().dc) return;
    ids.forEach((x) => cola.current.delete(x));
    const volver = () => ids.forEach((x) => cola.current.add(x));
    fetch('/api/avisos/historias', { method: 'POST', keepalive: !!alIrse, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ids }) })
      .then((r) => { if (r.status >= 500) volver(); }).catch(volver);
  }, []);
  const visto = useCallback((id) => {
    if (!id) return;
    setVistos((v) => {
      if (v[id]) return v;
      if (!cola.current.has(id)) vioHoy += 1;
      cola.current.add(id);
      return guardar({ ...v, [id]: Date.now() });
    });
    clearTimeout(reloj.current);
    reloj.current = setTimeout(() => mandar(false), 4000);
  }, [mandar]);
  useEffect(() => {
    const f = () => { if (document.visibilityState === 'hidden') mandar(true); };
    document.addEventListener('visibilitychange', f);
    return () => { document.removeEventListener('visibilitychange', f); clearTimeout(reloj.current); mandar(true); };
  }, [mandar]);
  // al abrir con tu cuenta se suma lo que viste en los otros aparatos; la primera vez en éste sube también lo de acá (lo mismo que hace
  // la página de hoy, `web/src/App.jsx`). Una vez por visita
  const cuenta = String((quienMira().dc || {}).id || '');
  useEffect(() => {
    if (!cuenta || sumado === cuenta) return;
    sumado = cuenta;
    let ids = [];
    try { if (localStorage.getItem('lg:hv-subido') !== cuenta) ids = Object.entries(leer()).filter((x) => x[0].length <= 200).sort((a, b) => b[1] - a[1]).slice(0, 30).map((x) => x[0]); } catch (e) { /* sin guardar */ }
    fetch('/api/avisos/historias', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ids }) })
      .then((r) => (r.ok ? r.json() : null)).then((j) => {
        if (!j || !Array.isArray(j.vistas)) return;
        try { localStorage.setItem('lg:hv-subido', cuenta); } catch (e) { /* la próxima vez sube de nuevo: no pasa nada */ }
        setVistos((v) => {
          const n = { ...v };
          j.vistas.forEach((x) => { if (Array.isArray(x) && typeof x[0] === 'string' && !n[x[0]]) n[x[0]] = Number(x[1]) || Date.now(); });
          return Object.keys(n).length > Object.keys(v).length ? guardar(n) : v;
        });
      }).catch(() => { sumado = ''; });
  }, [cuenta]);
  return [vistos, visto];
}

// armar los grupos cuesta, y al volver al Lobby son los mismos: valen un minuto con los mismos datos
const GRUPOS = new WeakMap();
const gruposDe = (liga) => {
  const g = GRUPOS.get(liga);
  if (g && Date.now() - g.t < 60000) return g.L;
  const L = gruposHistorias(liga);
  GRUPOS.set(liga, { t: Date.now(), L });
  return L;
};

export default function Historias({ liga, ir }) {
  usarCss('n-historias', css);
  const [vistos, visto] = useVistos();
  const [abierta, setAbierta] = useState(null);
  const base = useMemo(() => { try { return gruposDe(liga); } catch (e) { console.error('[lobby] las historias:', e); return []; } }, [liga]);
  const [paga, setPaga] = useState(null), [suya, setSuya] = useState(''), hayAbierta = abierta !== null || !!paga || !!suya;
  // lo visto pasa a la derecha recién al cerrar: los círculos no se corren mientras se mira. Y lo que llega de tus otros aparatos los
  // acomoda sólo con la pantalla de carga puesta; después se apagan en su lugar, para que no se muevan debajo del dedo
  const [fila, setFila] = useState(vistos);
  useEffect(() => { if (!hayAbierta) setFila(vistos); }, [hayAbierta]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!hayAbierta && cargando()) setFila(vistos); }, [vistos]); // eslint-disable-line react-hooks/exhaustive-deps
  const grupos = useMemo(() => {
    const L = ordenHistorias(base, fila);
    // lo tuyo primero, como en la maqueta: tu semana, tu crew y tu gente; después La Liga, Promos y los servidores
    const v = (g) => (g.tipo === 'vivo' ? 0 : apagadoH(g, fila) ? 9 : ({ yo: 1, crew: 2, gente: 3, liga: 4, promos: 5, pais: 6, sv: 7 }[g.tipo] || 8));
    return L.map((g, i) => [g, i]).sort((a, b) => v(a[0]) - v(b[0]) || a[1] - b[1]).map((x) => x[0]);
  }, [base, fila]);
  // los botones de adentro llevan a las páginas de acá
  useEffect(() => {
    const antes = { ...accion };
    Object.assign(accion, {
      carta: (k) => ir('r/' + encodeURIComponent(k)), perfil: (k) => ir('r/' + encodeURIComponent(k)),
      llave: (n) => ir('llave/' + encodeURIComponent(n)), ir: () => ir('eventos'),
    });
    return () => { Object.assign(accion, antes); };
  }, [ir]);
  const cerrar = useCallback(() => setAbierta(null), []);
  const portal = useRef(null);
  const x = (sv) => { const m = liga.pre ? null : liga.multEn(sv, liga.ahora); return m && m.esta ? Number(m.x) || 1 : 1; };
  const cara = (g) => {
    if (g.tipo === 'sv' || g.tipo === 'vivo') return <Escudo sv={g.sv} t={46} className="lb-aro" />;
    if (g.tipo === 'liga') return <img src="/ul-192.webp" alt="" className="ent" />;
    if (g.tipo === 'pais') return <img src={'/banderas/g/' + g.cc + '.webp'} alt="" />;
    if (g.tipo === 'crew') return <CrewCirculo c={g.crew} />;
    if (g.tipo === 'promos') return <img src={liga.d.r2 + '/web/ia-dragon-rosa.webp'} alt="" />;
    return <CaraH liga={liga} k={g.k} nombre={g.nom || (liga.yo ? liga.yo.n : '')} cc={g.cc} />;
  };
  const nombre = (g) => ({ yo: 'Tu semana', crew: 'Tu crew', liga: 'La Liga', promos: 'Promos', pais: 'Tu país' }[g.tipo] || (g.sv && (g.tipo === 'sv' || g.tipo === 'vivo') ? siglaDe(g.sv) : g.nom));
  const pagas = usePagadas().filter((x) => liga.quienK(x.k)), idP = (x) => 'p:' + x.k + x.t;
  // 📷 las de quien sigues, un círculo por persona
  const todas = useHistorias(), gente = [...new Set(todas.filter((h) => liga.sigo(h.k) && liga.quienK(h.k)).map((h) => h.k))].slice(0, 12);
  // ➕ la tuya, a la izquierda de todo: el «+» sube una (Dlx, 29/12/2026); con una puesta, se ve
  const yoK = String((quienMira().dc || {}).clave || ''), mias = yoK ? todas.filter((h) => h.k === yoK) : [], [sube, setSube] = useState(false);
  if (!grupos.length && !pagas.length && !gente.length && !yoK) return null;
  // ⬛ la fila: las promocionadas, la gente que sigues y los grupos. Primero lo que no viste, en ese orden; a la derecha lo ya visto, de los tres
  // (Dlx, 30/12/2026: «debería marcar las historias vistas y ponerlos a la derecha»). Lo en vivo nunca se apaga
  const deQuien = (id, k, vis, abre) => { const n = limpio(liga.nombreDe(k)); return { vis: !!fila[id], li: <li key={id.slice(0, 2) + k}><button type="button" className={vis} aria-label={'Historia de ' + n} onClick={() => { visto(id); abre(); }}><span className="aro"><Cara k={k} n={n} t={64} /></span><b>{n}</b></button></li> }; };
  const idG = (k) => 'h:' + todas.find((h) => h.k === k).id;
  const circulos = pagas.map((x) => deQuien(idP(x), x.k, vistos[idP(x)] ? 'vis' : undefined, () => setPaga(x)))
    .concat(gente.map((k) => deQuien(idG(k), k, vistos[idG(k)] ? 'vis' : undefined, () => setSuya(k))), grupos.map((g) => {
      const m = g.sv && g.tipo === 'sv' ? x(g.sv) : 1;
      return { vis: g.tipo !== 'vivo' && apagadoH(g, fila), li: (
        <li key={g.id}><button type="button" className={(apagadoH(g, vistos) ? 'vis' : '') + (g.tipo === 'vivo' ? ' viv' : '') || undefined} onClick={() => setAbierta(g.id)}
          aria-label={'Historias de ' + nombre(g) + (m > 1 ? ', ' + mult(m) + ' esta semana' : '') + (g.tipo === 'vivo' ? ', en vivo' : '')}>
          <span className={'aro' + (g.tipo === 'crew' ? ' cu' : '')}>{cara(g)}</span>
          {g.tipo === 'vivo' ? <i>En vivo</i> : m > 1 ? <i>{mult(m)}</i> : null}
          <b>{nombre(g)}</b>
        </button></li>
      ) };
    }));
  // ⏩ las que siguen, en el orden en que se van a ver: con una abierta, desde esa; si no, como están en la fila (adelanto.jsx)
  const desdeG = abierta === null ? 0 : Math.max(0, grupos.findIndex((g) => g.id === abierta));
  const siguen = (abierta === null ? pagas.filter((q) => !vistos[idP(q)]).map((q) => ({ id: idP(q), fotos: [liga.d.r2 + '/web/h-' + q.q + '.webp'] }))
    .concat(gente.filter((k) => !vistos[idG(k)]).map((k) => ({ id: idG(k), fotos: todas.filter((h) => h.k === k).map((h) => fondoH(liga, h)) }))) : [])
    .concat(grupos.slice(desdeG).flatMap((g) => g.slides.filter((q) => !vistos[q.id]).map((q) => ({
      id: q.id, circulo: g.id, cuerpo: q.cuerpo, beat: (q.sonido && hayPista(q.sonido) ? 'p:' + q.sonido : '') || q.beat || '',
      fotos: [...new Set((Array.isArray(q.esc) ? q.esc : [q.esc || g.sv || 'dra']).map(escenaDe).filter(Boolean))],
    })))).slice(0, 10);
  const host = document.getElementById('inicio-nuevo');
  const raiz = (host && host.shadowRoot) || null;
  return (
    <>
      <ul ref={portal}>{yoK ? <li key="mia"><button type="button" className="lb-mia" aria-label={mias.length ? 'Tu historia' : 'Subir tu historia'} onClick={() => (mias.length ? setSuya(yoK) : setSube(true))}><span className={'aro' + (mias.length ? '' : ' sin')}><Cara k={yoK} n={liga.nombreDe(yoK)} t={64} /></span><em aria-hidden="true">+</em><b>Tu historia</b></button></li> : null}{circulos.filter((c) => !c.vis).concat(circulos.filter((c) => c.vis)).map((c) => c.li)}</ul>
      <Adelanto L={siguen} vio={vioHoy} />
      {suya ? <VerHistoria liga={liga} k={suya} L={todas.filter((h) => h.k === suya)} ir={ir} cerrar={() => setSuya('')} otra={suya === yoK ? () => { setSuya(''); setSube(true); } : null} borrar={suya === yoK ? borrarHistoria : null} /> : null}
      {sube ? <Suspense fallback={null}><Subir liga={liga} k={yoK} alCerrar={() => setSube(false)} alSubir={() => {}} /></Suspense> : null}
      {paga ? <HistoriaPago liga={liga} x={paga} ir={ir} cerrar={() => setPaga(null)} /> : null}
      {abierta !== null && raiz ? createPortal(
        <div className={'hsv app noche' + (quieto() ? ' calma' : '')}><Visor liga={liga} grupos={grupos} abierto={Math.max(0, grupos.findIndex((g) => g.id === abierta))} onCerrar={cerrar} onVisto={visto} vistos={vistos} raiz={portal} /></div>, raiz) : null}
      {raiz ? createPortal(<div className="hsv app noche"><VentanaVideo /></div>, raiz) : null}
    </>
  );
}
