// El color de un servidor, legible sobre negro. Lo usan la página de cada servidor (perfiles_servidor.jsx) y Servidores.
/** La luz de un color `#rrggbb`, de 0 (negro) a 1 (blanco). Sin color, 1 */
export const luz = (c) => { const m = /^#?([0-9a-f]{6})$/i.exec(c || ''); if (!m) return 1; const v = [0, 2, 4].map((k) => { const x = parseInt(m[1].slice(k, k + 2), 16) / 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
/** Ese color si ya se lee sobre negro; si es muy oscuro, aclarado hacia el blanco */
export const claro = (c) => { const l = luz(c); return l >= .25 ? c : 'color-mix(in srgb,' + c + ' ' + (l < .08 ? 45 : 65) + '%,#fff)'; };
