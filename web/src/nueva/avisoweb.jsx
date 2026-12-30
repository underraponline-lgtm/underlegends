// 📣 EL AVISO DE ARRIBA, el que Dlx escribe en su Dashboard (`window.VIVO.aviso`, viaja con `/api/avisos/vivo`). El mismo de la página de
// hoy (`AvisoWeb` de ../App.jsx) y con la misma marca al cerrarlo: quien ya lo cerró en una no lo ve en la otra.
import { Suspense, lazy, useEffect, useState } from 'react';
import { usarCss } from '../css.js';
import { deCopia } from '../al_dia.js';

const W = typeof window !== 'undefined' ? window : {};
const CERRO = 'lg:aviso-cerrado';
const CSS = `.avw{display:flex;align-items:flex-start;gap:8px;padding:0 6px 0 clamp(18px,3vw,40px);background:var(--c);color:#111}
.avw p{flex:1;min-width:0;max-width:110ch;padding:13px 0;font-size:17px;line-height:1.35;font-weight:600;overflow-wrap:anywhere}
.avw button{flex:none;width:48px;height:48px;display:grid;place-items:center;font-size:20px;font-weight:900;color:#111}`;
// 🛟 con los datos de la copia de emergencia (`COPIA` de web/montar.py) manda ése: dice por qué algo no anda, y se va solo
const deHoy = () => { const c = deCopia(); if (c) return c; const a = W.VIVO && W.VIVO.aviso; return a && a.texto && Date.parse(a.hasta) > Date.now() ? a : null; };
const cerradoYa = () => { try { return localStorage.getItem(CERRO) || ''; } catch (e) { return ''; } };

// el del sorteo se baja aparte: arrastra el panel de hoy entero
const SiLeToca = lazy(() => import('./avisosorteo.jsx'));

export function AvisoWeb({ dc }) {
  usarCss('n-avisoweb', CSS);
  const [aviso, setAviso] = useState(deHoy);
  const [cerrado, setCerrado] = useState(cerradoYa);
  useEffect(() => {
    const v = () => setAviso(deHoy()), u = () => setCerrado(cerradoYa());
    W.addEventListener('lg:vivo', v); W.addEventListener('lg:copia', v); W.addEventListener('lg:ui', u);
    v();
    return () => { W.removeEventListener('lg:vivo', v); W.removeEventListener('lg:copia', v); W.removeEventListener('lg:ui', u); };
  }, []);
  const id = aviso ? aviso.texto + '|' + aviso.hasta : '';
  if (!aviso || cerrado === id) return null;
  const caja = (
    <div className="avw" role="status">
      <p>{aviso.texto}</p>
      <button type="button" aria-label="Cerrar el aviso" onClick={() => { setCerrado(id); try { localStorage.setItem(CERRO, id); } catch (e) { /* igual se cierra */ } }}>✕</button>
    </div>
  );
  return aviso.sorteo && dc && dc.id ? <Suspense fallback={null}><SiLeToca dc={dc}>{caja}</SiLeToca></Suspense> : caja;
}
