// 📍 Las plazas con fecha (`/api/plazas`), una sola vez por visita: las usan «Rapea en la calle» del Lobby y el buscador. Sin
// ubicación: aquí no se pide permiso para nada. Si falla, la próxima vez prueba de nuevo.
let va = null, dato = null;
export const plazasListas = () => dato;
export function bajarPlazas() {
  if (!va) {
    va = fetch('/api/plazas', { credentials: 'same-origin', headers: { accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : null)).then((j) => { if (!j || !Array.isArray(j.plazas)) throw new Error('plazas'); dato = j; return j; })
      .catch(() => { va = null; return null; });
  }
  return va;
}
