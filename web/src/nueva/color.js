// El color de un servidor, legible sobre negro. Lo usan la página de cada servidor (perfiles_sv.jsx) y Servidores.
/** La luz de un color `#rrggbb`, de 0 (negro) a 1 (blanco). Sin color, 1 */
export const luz = (c) => { const m = /^#?([0-9a-f]{6})$/i.exec(c || ''); if (!m) return 1; const v = [0, 2, 4].map((k) => { const x = parseInt(m[1].slice(k, k + 2), 16) / 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
/** Ese color si ya se lee sobre negro; si es muy oscuro, aclarado hacia el blanco */
export const claro = (c) => {
  // de a poco hacia el blanco (14 % por paso) hasta que se lea sobre negro: los tonos salen iguales a los de la maqueta
  if (!/^#[0-9a-f]{6}$/i.test(c || '')) return c;
  let x = c;
  for (let i = 0; i < 8 && luz(x) < .193; i += 1) x = '#' + [1, 3, 5].map((k) => { const v = parseInt(x.slice(k, k + 2), 16); return Math.round(v + (255 - v) * .14).toString(16).padStart(2, '0'); }).join('');
  return x;
};
