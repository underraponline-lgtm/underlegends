// 👕 LA ROPA DE LA LIGA, EN UN SOLO LUGAR (02/12/2026, Dlx: «la caja de la Tienda del Inicio está muy vacía… y 3 de la ropa
// que vendemos o vamos a vender»). Es lo mismo que muestra la Tienda (`ROPA_REAL` y la lista de `Merch` en tienda2.jsx):
// lo que de verdad se vende, con su precio y dónde, y lo que sale pronto, sin precio. NADA DE ACÁ SE INVENTA: un precio
// sólo va si alguien lo publicó (la camiseta de FFA, «Compren la camisa 20$» en su chat general, 21/11/2026).
// ⚠️ tienda2.jsx todavía tiene su copia (otra sesión trabaja ese archivo): cuando se toque, que importe esto.
export const ROPA_REAL = {
  FFA: { foto: '/ropa/camiseta-ffa-limpia.webp', precio: '20 $', link: 'https://discord.com/channels/1468472442925092958/1468472443843776659/1573767760700514387' },
};

/** Las tres del Inicio: la que se vende de verdad primero, después las de Under Legends que salen pronto. `svs`: el lobby */
export function ropaInicio(svs) {
  const out = [];
  for (const [sv, r] of Object.entries(ROPA_REAL)) {
    const s = (svs || {})[sv] || {};
    out.push({ k: 'real-' + sv, n: 'Camiseta ' + (s.sigla || sv), foto: r.foto, et: r.precio + ' en ' + (s.sigla || sv), href: r.link, real: true });
  }
  out.push({ k: 'gorra', n: 'Gorra UL', foto: '/ropa/gorra-ul.webp', et: 'Pronto' });
  out.push({ k: 'buzo', n: 'Buzo Liga Global', prenda: { tipo: 'buzo', color: '#E41373', logo: '/ul.png', texto: 'LIGA GLOBAL' }, et: 'Pronto' });
  return out.slice(0, 3);
}
