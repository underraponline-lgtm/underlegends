// 🔥 LA RACHA DIARIA Y LOS NIVELES (Dlx, 04/10/2026: «¿un daily streak? al conectarse en cualquier parte de la Liga
// Global» y «¿quizás hasta niveles? para ver qué tan antiguo eres»). La cuenta la hace el servidor (`rachaDe()` y
// `niveles()` en bot/avisos.js; las reglas, en bot/racha.py): acá sólo se pide y se muestra.
//
// ⚠️ PEDIR TU RACHA YA CUENTA EL DÍA: va con tu sesión y el Worker anota que entraste. Por eso se pide una vez al
// abrir la página y no en cada vista.
import { esperaTrasFallo } from './espera.js';
import { useEffect, useState } from 'react';
import { alCambiar } from './al_dia.js';

const W = typeof window !== 'undefined' ? window : {};

// 🔁 SI EL SERVIDOR TROPIEZA, SE VUELVE A PEDIR SOLA (27/12/2026): con una sola falla te quedabas sin racha hasta recargar.
// Sólo ante un 5xx o un corte de red, tres veces y no más; un 401 es que no hay sesión, y volver a pedir no la trae.
// `turno`: si mientras espera cambias de cuenta o cobras, lo que estaba en camino ya no vale
const ESPERAS = [3000, 8000, 20000];
let pidiendo = null, turno = 0, deQuien = '', RACHA_DE = '';
const yoId = () => String((W.DC && W.DC.id) || '');
const avisar = () => { try { W.dispatchEvent(new Event('lg:racha')); } catch (e) { /* sin aviso */ } };

async function leerRacha(mio) {
  for (let i = 0; ; i++) {
    let r = null;
    try {
      r = await fetch('/api/avisos/racha', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
      if (r.ok) return await r.json();
    } catch (e) { r = null; }
    if (mio !== turno || i >= ESPERAS.length || (r && r.status < 500)) return null;
    // la de otra cuenta no se queda a la vista mientras se espera
    if (W.RACHA && RACHA_DE !== deQuien) { W.RACHA = undefined; avisar(); }
    await new Promise((f) => setTimeout(f, ESPERAS[i]));
    if (mio !== turno || yoId() !== deQuien) return null;
  }
}

/** Tu racha y tu nivel (`W.RACHA`), o `null` si no entraste. Avisa `lg:racha` cuando llega */
export function pedirRacha() {
  if (pidiendo && deQuien === yoId()) return pidiendo;
  deQuien = yoId();
  const mio = ++turno;
  pidiendo = leerRacha(mio).then((d) => {
    if (mio !== turno) return W.RACHA;
    W.RACHA = d && d.racha && d.nivel ? d : null;
    RACHA_DE = deQuien;
    // 🚪 si a esta cuenta le toca la página nueva: la marca que lee el primer script de la página (web/montar.py)
    try {
      const id = W.DC && W.DC.id;
      if (d && d.racha && id) {
        if (d.nueva) {
          // la primera vez esta pestaña ya abrió la de hoy: se le ofrece pasar (web/src/probar_nueva.jsx), sin recargar a ciegas dos veces
          let m = null;
          try { m = JSON.parse(localStorage.getItem('lg:nueva') || 'null'); } catch (e) { /* mal escrita: como si no estuviera */ }
          if (W.__lgCual !== 'nueva' && (!m || String(m.id) !== String(id) || Date.now() - m.t > 7 * 864e5)) W.__lgRecien = 1;
          localStorage.setItem('lg:nueva', JSON.stringify({ id: String(id), t: Date.now() }));
        }
        else localStorage.removeItem('lg:nueva');
      }
    } catch (e) { /* sin almacenamiento */ }
    pidiendo = null;
    avisar();
    return W.RACHA;
  });
  return pidiendo;
}

// 📡 los interruptores que viajan con la racha (la prueba, los premios, la página nueva): al cambiar desde el Dashboard
alCambiar(['ajustes'], () => { if (yoId() && W.RACHA !== undefined) pedirRacha(); });

/** 🔥 Cobrar el premio de hoy de la racha (`que: 'dia'`, o `'gira'` con la ruleta) o el paso de la bienvenida (`'bienvenida'`). Devuelve la racha
 * nueva (y la deja en `W.RACHA`, con `lg:racha`), con `cobrado` o `error` */
export async function cobrarRacha(que) {
  const r = await fetch('/api/avisos/racha', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ cobrar: que }) });
  const d = await r.json().catch(() => null);
  if (d && d.racha && d.nivel) {
    W.RACHA = d;
    // lo que estuviera pidiéndose es de antes de cobrar
    turno++;
    pidiendo = null;
    RACHA_DE = yoId();
    avisar();
    // el saldo de tu barra se actualiza (avisa `lg:precios`)
    if (typeof W.pedirBilletera === 'function') { try { W.pedirBilletera(); } catch (e) { /* sin saldo */ } }
  }
  return d;
}

/** Tu racha, si `activo` (entraste con Discord). Se vuelve a pedir si cambia quién sos */
export function useRacha(activo) {
  const [d, setD] = useState(() => W.RACHA || null);
  useEffect(() => {
    if (!activo) return undefined;
    const f = () => setD(W.RACHA || null);
    const otra = () => { pedirRacha(); };
    W.addEventListener('lg:racha', f);
    W.addEventListener('lg:cuenta', otra);
    if (W.RACHA === undefined) pedirRacha(); else f();
    return () => { W.removeEventListener('lg:racha', f); W.removeEventListener('lg:cuenta', otra); };
  }, [activo]);
  return activo ? d : null;
}

let niveles = null, nivelesT = 0, nivelesP = null;
const nivelesE = esperaTrasFallo();
/** `{clave: [nivel, racha]}` de todos los perfiles, cinco minutos en memoria. Público: es por clave, nunca por cuenta */
export function useNiveles() {
  const [n, setN] = useState(niveles);
  useEffect(() => {
    if ((niveles && Date.now() - nivelesT < 300000) || (!nivelesP && !nivelesE.puede())) return undefined;
    let vivo = true;
    nivelesP = nivelesP || fetch('/api/avisos/niveles').then((r) => (r.ok ? r.json() : null)).catch(() => null)
      .then((d) => { nivelesP = null; if (d && d.n) { niveles = d.n; nivelesT = Date.now(); nivelesE.bien(); } else nivelesE.mal(); return niveles; });
    nivelesP.then((x) => { if (vivo) setN(x); });
    return () => { vivo = false; };
  }, []);
  return n;
}
