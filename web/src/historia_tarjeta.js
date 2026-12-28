// 🃏 TU TARJETA PARA HISTORIAS: la imagen vertical de una carta con el marco de la Liga (Dlx, 03/10/2026). Estaba en
// tarjetas.jsx; se sacó el 28/12/2026 para que la use también la página nueva (nueva/paginas/tarjetas.jsx)
import { W, aPng, carta, lienzo, pie } from './historia.js';
import { nombrePais } from './piezas.jsx';

const NOMBRE = { temporada: 'Temporada', competitivo: 'Competitiva', servidor: 'Servidor', pais: 'País' };

function datoDe(liga, f, c) {
  if (c === 'temporada') return (f.pos ? '#' + f.pos + ' DE LA TEMPORADA' : 'FUERA DE CONCURSO') + (f.ovr ? ' · OVR ' + f.ovr : '');
  if (c === 'competitivo') return [f.rg ? 'RANGO ' + f.rg : '', f.sc ? 'SCORE ' + String(f.sc).replace('.', ',') : ''].filter(Boolean).join(' · ');
  if (c === 'servidor') return f.sv ? String((liga.svs[f.sv] || {}).nombre || f.sv).toUpperCase() : '';
  if (c === 'pais') return f.cc ? nombrePais(f.cc).toUpperCase() : '';
  return '';
}
export async function imagenTarjeta(liga, k, c) {
  // 🧑 (18/11/2026) la fila de quien no está en la tabla también (el staff `solo`, un perfil abierto): con `liga.T` sola el
  // título y el dato salían con la clave en minúsculas
  const f = liga.persona(k) || {};
  const { c: lz, g, letra } = await lienzo();
  letra(700, 34, true); g.fillStyle = '#A5A5A0';
  g.fillText(('LIGA GLOBAL · ' + liga.temp + ' · MI TARJETA').toUpperCase(), 72, 132);
  const tit = NOMBRE[c].toUpperCase();
  let px = 116;
  letra(900, px, false);
  while (px > 60 && g.measureText(tit).width > W - 144) { px -= 6; letra(900, px, false); }
  g.fillStyle = '#F6F6F6'; g.fillText(tit, 72, 132 + 24 + px * 0.9);
  const y0 = 330;
  const ch = await carta(g, letra, liga, k, f.n || k, c, W / 2, y0, 700, 1120);
  // debajo, en verde agua, lo que dice esa carta: el puesto, el rango, el servidor o el país
  const dato = datoDe(liga, f, c);
  if (dato) {
    const ye = y0 + ch + 36;
    let pd = 40;
    letra(700, pd, true);
    while (pd > 24 && g.measureText(dato).width > 760 - 60) { pd -= 2; letra(700, pd, true); }
    g.fillStyle = '#29B298'; g.fillRect((W - 760) / 2, ye, 760, 104);
    g.fillStyle = '#030304'; g.textAlign = 'center';
    g.fillText(dato, W / 2, ye + 52 + Math.round(pd * 0.36));
  }
  await pie(g, letra);
  return aPng(lz);
}
