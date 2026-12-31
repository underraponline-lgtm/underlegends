// 🇬🇧 EN QUÉ IDIOMA ESTÁ LA PÁGINA, Y CÓMO SE CAMBIA (30/12/2026, Dlx: «que se pueda activar esto manualmente»). El idioma se guarda en este
// navegador (`lg:lang`); lo lee el primer script de la página (web/montar.py), que pone `lg-en` en <html> antes de dibujar. Traduce ingles.js.
// 💾 Con cuenta, el idioma va contigo (31/12/2026, Dlx: «si guardo el idioma en inglés y cierro la aplicación, que lo deje en inglés»): lo lleva
// sync_cuenta.js, y por eso el español se guarda dicho (`es`) y no borrando la marca. Si llega otro idioma con la cuenta, la página se
// recarga sola mientras está la pantalla de carga; si ya estás adentro, vale desde la próxima vez que abras.
// ⚠️ Cambiarlo recarga: es la misma página, en el mismo lugar. El link `/en` hace además lo de quien llega de afuera (sin el tutorial).
import { cargaTapa } from './tapa.js';

export const enIngles = () => document.documentElement.classList.contains('lg-en');

export function cambiarIdioma(a) {
  try { localStorage.setItem('lg:lang', a === 'en' ? 'en' : 'es'); } catch (e) { /* sin guardar: queda como está */ }
  // que llegue a la cuenta antes de recargar: la página de ahora se va
  window.dispatchEvent(new Event('lg:elegi-ya'));
  location.reload();
}
window.addEventListener('lg:ui', (e) => {
  if (!Array.isArray(e.detail) || !e.detail.includes('lg:lang') || !cargaTapa()) return;
  let en = false;
  try { en = localStorage.getItem('lg:lang') === 'en'; } catch (er) { return; }
  if (en !== enIngles()) location.reload();
});
