// ← VOLVER A LA PÁGINA ANTERIOR (Dlx, 25/11/2026: «necesitamos un botón de regresar a la anterior página que visitamos»).
// Sólo donde hace falta: con la página instalada en el teléfono no hay «Atrás» del navegador. En la cabecera, antes del logo.
// La pila es la de siempre (`lg:pila`, la anota App.jsx con `notarRuta()`), y el toque es `history.back()`.
import { nombreDe } from '../volver.jsx';

const instalada = () => { try { return matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true; } catch (e) { return false; } };
const parte = (h) => String(h || '').replace(/^#\/?/, '').split(/[/?]/)[0];

export default function Volver() {
  if (!instalada()) return null;
  let p = [];
  try { p = JSON.parse(sessionStorage.getItem('lg:pila') || '[]') || []; } catch (e) { /* sin pila: sin botón */ }
  const antes = p.length > 1 ? p[p.length - 2] : '';
  if (!antes || parte(antes) === parte(p[p.length - 1])) return null;
  return (
    <button type="button" className="nv-vol" aria-label={'Volver a ' + nombreDe(antes)} onClick={() => history.back()}>
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="3.4" aria-hidden="true"><path d="M15 4l-8 8 8 8" /></svg></button>
  );
}
