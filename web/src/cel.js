// 📱 EN EL CELULAR, LAS ESCENAS EN CHICO (31/12/2026). El teléfono bajaba la misma foto que una pantalla de escritorio: con
// internet de celular, uno o dos segundos sin ver nada. Las copias salen de `herramientas/fotos_cel.py`, que además revisa en
// CI que esté cada una de las que se piden acá. ⚠️ Lo que ocupa la pantalla entera o se comparte como imagen (tu historia, los
// momentos) sigue pidiendo la grande.
export const CHICA = typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(max-width:700px)').matches;
const WEB = new Set(['mano-corte', 'mano-fondo', 'micro-corte', 'muro', 'escena']);
/** Una foto de `web/` del R2 público, o su copia chica si estás en el celular y la tiene */
export const fotoWeb = (r2, n) => (CHICA && WEB.has(n) ? '/escenas/cel/' + n + '.webp' : r2 ? r2 + '/web/' + n + '.webp' : '');
/** La escena de una comunidad, por su sigla en minúsculas */
export const fotoSv = (k) => '/escenas/' + (CHICA ? 'cel/' : '') + k + '.webp';
