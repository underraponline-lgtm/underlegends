// 🇬🇧 EN QUÉ IDIOMA ESTÁ LA PÁGINA, Y CÓMO SE CAMBIA (30/12/2026, Dlx: «que se pueda activar esto manualmente»). El idioma se guarda en este
// navegador (`lg:lang`); lo lee el primer script de la página (web/montar.py), que pone `lg-en` en <html> antes de dibujar. Traduce ingles.js.
// ⚠️ Cambiarlo recarga: es la misma página, en el mismo lugar. El link `/en` hace además lo de quien llega de afuera (sin el tutorial).
export const enIngles = () => document.documentElement.classList.contains('lg-en');

export function cambiarIdioma(a) {
  try { if (a === 'en') localStorage.setItem('lg:lang', 'en'); else localStorage.removeItem('lg:lang'); } catch (e) { /* sin guardar: queda como está */ }
  location.reload();
}
