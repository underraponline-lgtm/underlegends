// 🪜 LO QUE SE GANA CON EL EXAMEN DE LA PRUEBA, dicho en un solo lugar: lo usan la invitación (probador_barra.jsx, también en la página de hoy), el
// examen (nueva/examen.jsx) y el Dashboard. Con cuántas se gana cada uno viene del servidor (`ex.esc` y `ex.pts`, bot/examen_probadores.js).
//: nombre · qué es · su dibujo (`/web/<x>.webp` de R2) · cómo empieza su origen, para abrirlo (`abrirOrigen()`)
export const PREMIO = {
  premium: ['Pase Premium', 'La temporada que elijas'],
  baul: ['Baúl', 'Tres Épicos o mejores', 'dr-c2', 'cofre5:2:examen'],
  nido: ['Nido', 'Puede traer un Dragón', 'dr-nido', 'nido:examen'],
  star: ['Star Dragon', 'Un Épico o mejor', 'dr-star', 'star:examen'],
};
const mil = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, '.');
export const puntos = (n) => mil(n) + ' Puntos de Tienda';
const entre = (a, b) => (a >= b ? a + ' bien' : b - a === 1 ? a + ' o ' + b + ' bien' : a + ' a ' + b + ' bien');
/** Los escalones para dibujar, de más a menos: `[{de: '9 o 10 bien', x: ['premium', 'baul']}, …, {de: 'Menos de 5', x: [], pts: 500}]` */
export function tramos(ex) {
  const E = ex.esc || [[ex.pasa, 'premium']];
  const L = E.map(([n, ...x], i) => ({ de: entre(n, i ? E[i - 1][0] - 1 : ex.n), x }));
  const piso = E[E.length - 1][0];
  return ex.pts && piso > 0 ? L.concat({ de: 'Menos de ' + piso, x: [], pts: ex.pts }) : L;
}
/** En una frase, con los números de ahora */
export function gana(ex) {
  const otros = (ex.esc || []).slice(1).map((x) => 'un ' + PREMIO[x[1]][0]);
  const lista = otros.length > 1 ? otros.slice(0, -1).join(', ') + ' o ' + otros[otros.length - 1] : otros[0] || '';
  return 'con ' + ex.pasa + ' bien te llevas un Pase Premium' + (lista ? '; con menos, ' + lista : '') + '.' + (ex.pts ? ' Nadie se va sin premio.' : '');
}
