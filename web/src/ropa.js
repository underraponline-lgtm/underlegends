// 👕 LA ROPA DE LA LIGA, EN UN SOLO LUGAR (02/12/2026, Dlx). Es lo mismo que muestra la Tienda (`ROPA_REAL` y la lista de
// `Merch` en tienda2.jsx): lo que de verdad se vende, con su precio y dónde, y lo que sale pronto, sin precio. NADA DE ACÁ
// SE INVENTA: un precio sólo va si alguien lo publicó (la camiseta de FFA, «Compren la camisa 20$» en su chat general,
// 21/11/2026). La segunda vuelta de Dlx (02/12): la ropa va AL FINAL del Inicio, en su sección (`Merch` de abajo.jsx), y
// no en el cuadro de la Tienda del panel, que muestra las piezas de la Tienda de la página.
// ⚠️ tienda2.jsx todavía tiene su copia (otra sesión trabaja ese archivo): cuando se toque, que importe esto.
export const ROPA_REAL = {
  FFA: { foto: '/ropa/camiseta-ffa-limpia.webp', precio: '20 $', link: 'https://discord.com/channels/1468472442925092958/1468472443843776659/1573767760700514387' },
};

/** Toda la ropa, la que se vende de verdad primero: `{k, n, sub, foto | prenda | stickers, precio?, donde?, href?}`.
 *  `svs`: los servidores del lobby (para la sigla y el nombre del que la vende) */
export function ropaTodas(svs) {
  const out = [];
  for (const [sv, r] of Object.entries(ROPA_REAL)) {
    const s = (svs || {})[sv] || {};
    out.push({ k: 'real-' + sv, n: 'Camiseta ' + (s.sigla || sv), sub: s.nombre || sv, foto: r.foto, precio: r.precio, donde: s.sigla || sv, href: r.link });
  }
  out.push({ k: 'gorra', n: 'Gorra UL', sub: 'Negra, con el dragón al frente', foto: '/ropa/gorra-ul.webp' });
  out.push({ k: 'remera', n: 'Camiseta Under Legends', sub: 'Negra, con el logo al pecho', prenda: { tipo: 'remera', color: '#141414', logo: '/ul.png' } });
  out.push({ k: 'buzo', n: 'Buzo Liga Global', sub: 'Magenta, con el logo y «LIGA GLOBAL»', prenda: { tipo: 'buzo', color: '#E41373', logo: '/ul.png', texto: 'LIGA GLOBAL' } });
  out.push({ k: 'stickers', n: 'Stickers de la Liga', sub: 'Los logos de los socios', stickers: true });
  return out;
}
