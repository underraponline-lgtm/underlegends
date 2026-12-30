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
import { CaraH, CrewCirculo, apagadoH, gruposHistorias, ordenHistorias } from '../arriba.jsx';
import { Visor } from '../abajo.jsx';
import { accion } from '../piezas.jsx';
import { VentanaVideo } from '../video.jsx';
import { Cara, Escudo } from './piezas.jsx';
import { HistoriaPago, usePagadas } from './historia_pago.jsx';
import { VerHistoria, borrarHistoria, useHistorias } from './mi_historia.jsx';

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
  return [vistos, visto];
}

export default function Historias({ liga, ir }) {
  usarCss('n-historias', css);
  const [vistos, visto] = useVistos();
  const [abierta, setAbierta] = useState(null);
  const base = useMemo(() => { try { return gruposHistorias(liga); } catch (e) { console.error('[lobby] las historias:', e); return []; } }, [liga]);
  // lo visto pasa al final recién al cerrar: los círculos no se corren mientras se mira
  const [fila, setFila] = useState(vistos);
  useEffect(() => { if (abierta === null) setFila(vistos); }, [abierta, vistos]);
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
  const pagas = usePagadas().filter((x) => liga.quienK(x.k)), [paga, setPaga] = useState(null);
  // 📷 las de quien sigues, un círculo por persona
  const todas = useHistorias(), [suya, setSuya] = useState(''), gente = [...new Set(todas.filter((h) => liga.sigo(h.k) && liga.quienK(h.k)).map((h) => h.k))].slice(0, 12);
  // ➕ la tuya, a la izquierda de todo: el «+» sube una (Dlx, 29/12/2026); con una puesta, se ve
  const yoK = String((quienMira().dc || {}).clave || ''), mias = yoK ? todas.filter((h) => h.k === yoK) : [], [sube, setSube] = useState(false);
  if (!grupos.length && !pagas.length && !gente.length && !yoK) return null;
  const host = document.getElementById('inicio-nuevo');
  const raiz = (host && host.shadowRoot) || null;
  return (
    <>
      <ul ref={portal}>{yoK ? <li key="mia"><button type="button" className="lb-mia" aria-label={mias.length ? 'Tu historia' : 'Subir tu historia'} onClick={() => (mias.length ? setSuya(yoK) : setSube(true))}><span className={'aro' + (mias.length ? '' : ' sin')}><Cara k={yoK} n={liga.nombreDe(yoK)} t={64} /></span><em aria-hidden="true">+</em><b>Tu historia</b></button></li> : null}{pagas.map((x) => { const n = limpio(liga.nombreDe(x.k)); return <li key={'p' + x.k}><button type="button" className={vistos['p:' + x.k + x.t] ? 'vis' : undefined} aria-label={'Historia de ' + n} onClick={() => { visto('p:' + x.k + x.t); setPaga(x); }}><span className="aro"><Cara k={x.k} n={n} t={64} /></span><b>{n}</b></button></li>; })}{gente.map((k) => { const n = limpio(liga.nombreDe(k)), u = 'h:' + todas.find((h) => h.k === k).id; return <li key={'h' + k}><button type="button" className={vistos[u] ? 'vis' : undefined} aria-label={'Historia de ' + n} onClick={() => { visto(u); setSuya(k); }}><span className="aro"><Cara k={k} n={n} t={64} /></span><b>{n}</b></button></li>; })}{grupos.map((g, i) => {
        const m = g.sv && g.tipo === 'sv' ? x(g.sv) : 1;
        return (
          <li key={g.id}><button type="button" className={(apagadoH(g, vistos) ? 'vis' : '') + (g.tipo === 'vivo' ? ' viv' : '') || undefined} onClick={() => setAbierta(g.id)}
            aria-label={'Historias de ' + nombre(g) + (m > 1 ? ', ' + mult(m) + ' esta semana' : '') + (g.tipo === 'vivo' ? ', en vivo' : '')}>
            <span className={'aro' + (g.tipo === 'crew' ? ' cu' : '')}>{cara(g)}</span>
            {g.tipo === 'vivo' ? <i>En vivo</i> : m > 1 ? <i>{mult(m)}</i> : null}
            <b>{nombre(g)}</b>
          </button></li>
        );
      })}</ul>
      {suya ? <VerHistoria liga={liga} k={suya} L={todas.filter((h) => h.k === suya)} ir={ir} cerrar={() => setSuya('')} otra={suya === yoK ? () => { setSuya(''); setSube(true); } : null} borrar={suya === yoK ? borrarHistoria : null} /> : null}
      {sube ? <Suspense fallback={null}><Subir liga={liga} k={yoK} alCerrar={() => setSube(false)} alSubir={() => {}} /></Suspense> : null}
      {paga ? <HistoriaPago liga={liga} x={paga} ir={ir} cerrar={() => setPaga(null)} /> : null}
      {abierta !== null && raiz ? createPortal(
        <div className="hsv app noche"><Visor liga={liga} grupos={grupos} abierto={Math.max(0, grupos.findIndex((g) => g.id === abierta))} onCerrar={cerrar} onVisto={visto} vistos={vistos} raiz={portal} /></div>, raiz) : null}
      {raiz ? createPortal(<div className="hsv app noche"><VentanaVideo /></div>, raiz) : null}
    </>
  );
}
