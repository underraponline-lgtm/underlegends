// 🎨 LOS TEMAS DE LA PÁGINA (28/12/2026), pasados del artifact: cada servidor es un lugar (escena, colores, textura y la forma de los
// botones) y cinco son de la Liga. El de la Liga y el del servidor que representas son gratis; los demás, 4.000 Puntos una vez
// (bot/extras.js guarda quién tiene cuál). Sólo lo ve quien lo elige.

/** id: [principal, de apoyo, escena, cómo se llama el lugar, textura, forma, nombre (sólo los de la Liga)] */
export const TEMAS = {
  DRA: ['#5165f1', '#40cbe4', 'ev-DRA', 'El sótano', 'zarpa', 'cinta'],
  FFA: ['#9648f2', '#fe8cc5', 'ev-FFA', 'La terraza', 'focos', 'boleto'],
  SR: ['#cb4b00', '#efa810', 'ev-SNK', 'El anfiteatro', 'escamas', 'dientes'],
  DDF: ['#7e55f0', '#41c8f6', 'ev-DDF', 'La grieta', 'rayo', 'rayo'],
  FRZ: ['#00827f', '#6ac9ce', 'ev-FRZ', 'La cueva de hielo', 'hielo', 'hielo'],
  URBF: ['#b95900', '#d6b610', 'ev-URB', 'El skatepark', 'spray', 'cinta'],
  ACAD: ['#9f6731', '#d9b255', 'ev-LCW', 'La biblioteca', 'renglon', 'hoja'],
  CH: ['#a0680a', '#e1b00a', 'ev-CYH', 'La esquina', 'ladrillo', 'cinta'],
  UFLUC: ['#cf2d9a', '#f2a359', 'ev-UFL', 'El castillo', 'pendon', 'pendon'],
  LKR: ['#256bf7', '#2ccceb', 'ev-LKR', 'La selva', 'hojas', 'corte'],
  FDS: ['#9751d7', '#db9de5', 'ev-FDS', 'Tras el telón', 'baul', 'esquina'],
  WOF: ['#e22724', '#f79e75', 'ev-WOF', 'La sala del mundo', 'globo', 'corte'],
  DDS: ['#d73366', '#e8a587', 'ev-DDS', 'El club', 'cortina', 'redondo'],
  FVS: ['#6f747b', '#bdb8a2', 'ev-FVS', 'El museo', 'greca', 'esquina'],
  CEU: ['#0778c2', '#e4ad3c', 'ev-CEU', 'El faro', 'olas', 'corte'],
  SGR: ['#5f7e05', '#9bcb00', 'ev-SGR', 'La cabina de oro', 'disco', 'redondo'],
  DW: ['#018634', '#c9bb05', 'ev-DNW', 'La refinería', 'aviso', 'corte'],
  CHZ: ['#5b7e1c', '#b8bc88', 'ev-CHZ', 'El tablero', 'tablero', 'escalon'],
  FFS: ['#6960e8', '#3bcddc', 'ev-FFS', 'La cabina', 'onda', 'esquina'],
  FMS: ['#077ab8', '#2ccceb', 'ev-FMS', 'La arena', 'haces', 'corte'],
  FRE: ['#976d01', '#d6b529', 'ev-FRE', 'El gran escenario', 'rejilla', 'escalon'],
  plaza: ['#d3298f', '#47d0bd', 'ia-plaza', 'El festival', 'haces', 'boleto', 'Plaza de noche'],
  callejon: ['#d1375c', '#3bcddc', 'ia-callejon', 'El callejón', 'ladrillo', 'cinta', 'Callejón'],
  estudio: ['#af6113', '#e6ac3d', 'ia-estudio', 'Tu cuarto', 'onda', 'redondo', 'Estudio'],
  libreta: ['#d81d8b', '#66ccba', 'ia-libreta', 'El pasillo', 'renglon', 'hoja', 'Libreta'],
  lluvia: ['#cc3498', '#3bcfcf', 'ia-lluvia', 'La avenida', 'gotas', 'corte', 'Lluvia'],
};
export const PRECIO_TEMA = 4000;
export const esDeLiga = (id) => !!(TEMAS[id] && TEMAS[id][6]);
const TEX = {
  olas: [64, 24, 't', 'M0 16c8 0 8-8 16-8s8 8 16 8 8-8 16-8 8 8 16 8M0 28c8 0 8-8 16-8s8 8 16 8 8-8 16-8 8 8 16 8M0 4c8 0 8-8 16-8s8 8 16 8 8-8 16-8 8 8 16 8'],
  tablero: [32, 32, 'r', 'M0 0h16v16H0zM16 16h16v16H16z'],
  ladrillo: [48, 32, 't', 'M0 0h48M0 16h48M0 32h48M12 0v16M36 16v16'],
  rayo: [56, 56, 't', 'M30 0 14 26h14L12 56M56 10 44 28h10L42 48'],
  cortina: [28, 60, 't', 'M4 0v60M11 0c3 20-3 40 0 60M18 0v60M25 0c-3 20 3 40 0 60'],
  aviso: [40, 40, 'r', 'M0 40 40 0H20L0 20zM40 40V20L20 40z'],
  zarpa: [96, 60, 't', 'M14 6c10 14 14 30 12 48M30 4c10 15 14 32 12 52M46 6c10 14 14 30 12 48'],
  baul: [60, 60, 't', 'M0 0h60v60H0zM0 14 14 0M46 0l14 14M60 46 46 60M14 60 0 46'],
  focos: [72, 34, 't', 'M0 4c24 22 48 22 72 0M12 12v6M36 20v6M60 12v6M12 24a4 4 0 1 1 0-8 4 4 0 0 1 0 8zM36 32a4 4 0 1 1 0-8 4 4 0 0 1 0 8zM60 24a4 4 0 1 1 0-8 4 4 0 0 1 0 8z'],
  onda: [60, 40, 't', 'M4 16v8M12 10v20M20 4v32M28 13v14M36 7v26M44 15v10M52 11v18'],
  haces: [80, 60, 't', 'M40 60 6 0M40 60 24 0M40 60V0M40 60 56 0M40 60 74 0'],
  rejilla: [44, 44, 't', 'M0 0h44v44H0zM0 0l44 44M44 0 0 44'],
  hielo: [60, 60, 't', 'M0 20 22 4l18 14 20-10M22 4l-4 30 22-16 4 30 16-14M18 34 0 44M18 34l10 26 16-12'],
  greca: [48, 28, 't', 'M0 24h40V6H12v11h16v-5H20M40 24h8M0 1h48'],
  renglon: [60, 60, 't', 'M0 14h60M0 29h60M0 44h60M0 59h60M10 0v60'],
  hojas: [56, 56, 't', 'M8 48C8 24 24 8 48 8 48 32 32 48 8 48zM8 48 40 16M20 36V24M20 36h12'],
  disco: [72, 72, 't', 'M36 4a32 32 0 1 1 0 64 32 32 0 0 1 0-64zM36 14a22 22 0 1 1 0 44 22 22 0 0 1 0-44zM36 25a11 11 0 1 1 0 22 11 11 0 0 1 0-22zM36 34a2 2 0 1 1 0 4 2 2 0 0 1 0-4z'],
  escamas: [40, 40, 't', 'M0 0a20 20 0 0 0 40 0M-20 20a20 20 0 0 0 40 0M20 20a20 20 0 0 0 40 0'],
  pendon: [56, 64, 't', 'M8 0v44l12-11 12 11V0M36 0v30l10-9 10 9V0'],
  spray: [80, 60, 'r', 'M20 18a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM18 34h3v17h-3zM24 34h2v9h-2zM54 9a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM64 22a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM42 40a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM60 44a6 6 0 1 1 0 12 6 6 0 0 1 0-12zM6 48a2 2 0 1 1 0 4 2 2 0 0 1 0-4z'],
  globo: [72, 72, 't', 'M36 4a32 32 0 1 1 0 64 32 32 0 0 1 0-64zM36 4c-22 18-22 46 0 64M36 4c22 18 22 46 0 64M4 36h64M9 20h54M9 52h54'],
  gotas: [40, 40, 't', 'M8 2 2 18M22 8l-6 16M36 4l-6 16M30 26l-4 12M10 28 6 38'],
};
const FORMA = {
  cinta: '',
  corte: 'polygon(14px 0,100% 0,calc(100% - 14px) 100%,0 100%)',
  esquina: 'polygon(12px 0,calc(100% - 12px) 0,100% 12px,100% calc(100% - 12px),calc(100% - 12px) 100%,12px 100%,0 calc(100% - 12px),0 12px)',
  pendon: 'polygon(0 0,100% 0,calc(100% - 14px) 50%,100% 100%,0 100%,14px 50%)',
  dientes: 'polygon(0 0,9px 12.5%,0 25%,9px 37.5%,0 50%,9px 62.5%,0 75%,9px 87.5%,0 100%,100% 100%,calc(100% - 9px) 87.5%,100% 75%,calc(100% - 9px) 62.5%,100% 50%,calc(100% - 9px) 37.5%,100% 25%,calc(100% - 9px) 12.5%,100% 0)',
  hielo: 'polygon(6px 0,32% 5%,62% 0,calc(100% - 3px) 7%,100% 58%,calc(100% - 12px) 100%,70% 94%,38% 100%,10px 95%,0 42%)',
  escalon: 'polygon(8px 0,calc(100% - 8px) 0,calc(100% - 8px) 8px,100% 8px,100% calc(100% - 8px),calc(100% - 8px) calc(100% - 8px),calc(100% - 8px) 100%,8px 100%,8px calc(100% - 8px),0 calc(100% - 8px),0 8px,8px 8px)',
  hoja: 'polygon(0 0,calc(100% - 17px) 0,100% 17px,100% 100%,0 100%)',
  boleto: 'polygon(0 0,100% 0,100% 32%,calc(100% - 8px) 41%,calc(100% - 8px) 59%,100% 68%,100% 100%,0 100%,0 68%,8px 59%,8px 41%,0 32%)',
  redondo: 'inset(0 round 40px)',
  rayo: 'polygon(5px 0,100% 0,calc(100% - 13px) 45%,calc(100% - 3px) 45%,calc(100% - 17px) 100%,0 100%,12px 55%,2px 55%)',
};
const textura = (id, c) => { const x = TEX[(TEMAS[id] || [])[4]]; return x ? 'url("data:image/svg+xml,' + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='" + x[0] + "' height='" + x[1] + "' viewBox='0 0 " + x[0] + ' ' + x[1] + "'><path d='" + x[3] + "' " + (x[2] === 'r' ? "fill='" + c + "'" : "fill='none' stroke='" + c + "' stroke-width='2.4'") + '/></svg>') + '")' : 'none'; };
/** Las variables de un tema: para su muestra (`mu`) o para toda la página */
export function varsTema(id, r2, mu) {
  const t = TEMAS[id], esc = 'url("' + r2 + '/web/' + (t ? t[2] : 'escena') + '.webp")', f = t ? FORMA[t[5]] : FORMA.boleto;
  if (mu) return { '--m': t ? t[0] : '#e41373', '--v': t ? t[1] : '#29b298', '--f': esc, '--tx2': textura(id, '#fff'), '--fb': f || FORMA.dientes };
  if (!t) return {};
  return Object.assign({ '--m': t[0], '--mo': 'color-mix(in srgb,' + t[0] + ' 70%,#000)', '--v': t[1], '--tx': textura(id, t[0]), '--tx2': textura(id, '#fff'), '--esc': esc }, f ? { '--fb': f } : null);
}
