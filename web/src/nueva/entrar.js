// 🚪 ENTRAR CON TU CUENTA Y VOLVER A DONDE ESTABAS (31/12/2026). `urlLogin()` (bot/paginas/cuenta.js) sin letra vuelve a «Mi
// cuenta»; con la «s», a la misma dirección. Unas quince partes la llamaban sin letra: tocabas «Felicitar», «Buscar rival» o
// «Mandar» sin haber entrado y al volver estabas en otra página, con lo que ibas a hacer perdido. La letra por defecto vive aquí.
const W = typeof window !== 'undefined' ? window : {};
/** `modo`: sólo cuando hace falta otro permiso (`'d'` verificarse, `'f'` la foto, `true` las redes) */
export function entrar(modo) {
  if (W.urlLogin) location.href = W.urlLogin(typeof modo === 'string' || modo === true ? modo : 's');
}

// EL VOTO QUE SE TOCÓ ANTES DE ENTRAR sale solo al volver. Vence a la media hora: el de un viaje que se canceló no aparece
// votado en la próxima entrada. `k`: la llave de esta pestaña; `id`: de qué liga o de qué video
const MEDIA_HORA = 1800000;
export function guardaPend(k, id, op) {
  try { sessionStorage.setItem(k, JSON.stringify({ id, op, t: Date.now() })); } catch (e) { /* vuelve y lo toca otra vez */ }
}
export function sacaPend(k, id) {
  try {
    const p = JSON.parse(sessionStorage.getItem(k) || 'null');
    if (!p || p.id !== id) return '';
    sessionStorage.removeItem(k);
    return Date.now() - p.t < MEDIA_HORA ? String(p.op || '') : '';
  } catch (e) { return ''; }
}
