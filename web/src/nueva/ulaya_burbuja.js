/* La burbuja de ULAYA, por página: su título y sus cuatro dudas. Las respuestas son las de siempre (`ulaya_temas.js`); acá sólo
   se elige cuáles se ofrecen. Los títulos salen de la maqueta. */
import { limpio, num as miles } from '../liga.js';

const LIBRE = 'Pregúntame lo que quieras';
const T = {
  '': [LIBRE, 'cuando inscribirse practicar mi_puesto'],
  videos: ['Dudas de Videos', 'en_vivo cuando avisos primer_evento'],
  ranking: ['Dudas del Ranking', 'mi_puesto rangos actualiza most_wanted'],
  cuenta: ['Dudas de tu cuenta', 'tarjeta foto mis_redes nivel'],
  ajustes: ['Dudas de tu cuenta', 'mis_redes tu_servidor borrar foto'],
  socios: ['Dudas de los servidores', 'multiplicador servidores tu_servidor sumar_sv'],
  socio: ['Dudas de tu comunidad', 'organizar sumar_sv multiplicador llave'],
  eventos: ['Dudas de los eventos', 'cuando inscribirse walkin primer_evento'],
  llave: ['Dudas de los eventos', 'llave puntos revivido actualiza'],
  tienda: ['Dudas de la Tienda', 'pdt tienda precio premium'],
  ligas: ['Dudas de las ligas', 'ligas ovr_liga inscribirse avisos'],
  competencias: ['Dudas de las ligas', 'competencias copa_liga elo inscribirse'],
  competencia: ['Dudas de las ligas', 'competencias copa_liga elo inscribirse'],
  salon: ['Dudas de las ligas', 'premios insignias ligas temporada'],
  comunidad: ['Dudas de Comunidad', 'felicitar practicar crew invitar'],
  publicaciones: ['Dudas de Comunidad', 'felicitar premios most_wanted mis_redes'],
  rival: ['Dudas de Buscar rival', 'practicar elo cyphers problema'],
  crews: ['Dudas de las crews', 'crew crew_armar pdt meta'],
  crew: ['Dudas de las crews', 'crew crew_armar pdt meta'],
  invitar: ['Dudas de Invita y gana', 'invitar verificarse pdt pase_nivel'],
  pase: ['Dudas del Pase', 'pase_nivel premium misiones pase'],
  'pase/misiones': ['Dudas de las Misiones', 'misiones pase_nivel most_wanted multiplicador'],
  'pase/drops': ['Dudas de los Drops', 'pdt pase racha tienda'],
  inventario: ['Dudas de tu Inventario', 'tienda pdt foto tarjeta'],
  plazas: ['Dudas de las plazas', 'plazas cuando premium inscribirse'],
  pro: ['Dudas de las plazas', 'plazas cuando premium inscribirse'],
  guia: [LIBRE, 'liga puntos verificarse organizar'],
  'cuenta/verificar': [LIBRE, 'verificarse tarjeta tu_servidor check'],
  tarjetas: ['Dudas de tus tarjetas', 'tarjeta competitiva t_pais foto'],
  avisos: ['Dudas de los avisos', 'avisos cuando inscribirse borrar'],
  pais: ['Dudas de tu país', 't_pais ovr_nacional rangos mi_puesto'],
  sv: ['Dudas de los servidores', 'multiplicador servidores tu_servidor cuando'],
  votar: ['Dudas de la votación', 'premios cuando ulaya duelo'],
  colabora: ['Dudas de tu comunidad', 'sumar_sv organizar servidores multiplicador'],
  postula: ['Dudas para postularte', 'staff verificarse organizar primer_evento'],
  postulaciones: ['Dudas para postularte', 'staff verificarse organizar primer_evento'],
  r: ['Dudas de los perfiles', 'practicar felicitar ovr insignias'],
  global: ['Dudas de los perfiles', 'liga ovr elo practicar'],
};
// quien no entró: por dónde se empieza
const SIN = { '': 'primer_evento cuando verificarse liga', ranking: 'puntos tarjeta rangos primer_evento', eventos: 'primer_evento inscribirse cuando avisos',
  cuenta: 'verificarse tarjeta foto tu_servidor', tienda: 'pdt tienda verificarse premium', r: 'liga primer_evento tarjeta practicar', socios: 'liga servidores multiplicador tu_servidor' };

/** `{t, temas}` de la página en que estás. `partes` son las de la dirección */
export function burbuja(partes, entro) {
  const a = String((partes || [])[0] || ''), b = String((partes || [])[1] || '');
  const k = T[a + '/' + b] ? a + '/' + b : T[a] ? a : '';
  return { t: T[k][0], mio: entro ? mio : null, tit: entro ? TITULO : { most_wanted: TITULO.most_wanted }, temas: ((!entro && SIN[k]) || T[k][1]).split(' ') };
}
export const TODAS = Object.values(T).map((x) => x[1]).concat(Object.values(SIN)).flatMap((x) => x.split(' '));

/* LO TUYO (así contesta en el dibujo): con tu cuenta y tu puesto, dos dudas del Ranking se contestan con tus números. Sin
   eso, `null`, y ULAYA contesta como siempre. `t` es cómo se pregunta en la burbuja. */
const N1 = (n) => Number(n).toLocaleString('es', { maximumFractionDigits: 1 });
export const TITULO = { mi_puesto: '¿Cuánto me falta para subir?', rangos: '¿Cómo subo de rango?', most_wanted: '¿Quiénes son los buscados?' };
export function mio(id, liga) {
  const f = liga && liga.yo;
  if (!f || !f.pos) return null;
  if (id === 'mi_puesto') {
    const of = liga.oficiales(), i = of.findIndex((x) => x.k === f.k), de = of[i - 1];
    if (i < 0) return null;
    const x = !i ? 'Vas primero en la Temporada' + (of[1] ? ', con ' + miles(f.pts - of[1].pts) + ' puntos más que ' + limpio(of[1].n) : '') + '.'
      : 'Vas ' + miles(f.pos) + '.º en la Temporada. ' + (de.pts > f.pts ? 'Te faltan ' + miles(de.pts - f.pts) + ' puntos para alcanzar a ' + limpio(de.n) + '.' : 'Vas empatado en puntos con ' + limpio(de.n) + '.');
    return { id, x, b: ['Verme en el Ranking', '#/ranking'] };
  }
  if (id === 'rangos') {
    const R = liga.d.rangos || [], i = R.findIndex((x) => x.r === f.rg), sc = Number(f.sc) || 0;
    if (i < 0 || !sc) return null;
    const sube = 'Sube quien llega a semis más seguido y gana eventos: cuenta cómo te va, no cuántos haces.';
    if (!i) return { id, x: 'Estás en ' + f.rg + ', el rango más alto. ' + sube, b: ['Ver el Competitivo', '#/ranking/competitivo'] };
    const falta = Math.max(0.1, R[i - 1].min - sc);
    // el signo es el de su tarjeta Competitiva: cada tramo de A a D, en tercios (`subrango()` de 02_Competitivo/v2/gencomp.py)
    const t = (sc - (R[i].min || 0)) / (R[i - 1].min - (R[i].min || 0)), signo = 'ABCD'.includes(f.rg) && f.rg.length === 1 ? (t < 1 / 3 ? '−' : t < 2 / 3 ? '' : '+') : '';
    return { id, x: 'Estás en ' + f.rg + signo + ', a ' + N1(falta) + (N1(falta) === '1' ? ' punto' : ' puntos') + ' del rango ' + R[i - 1].r + '. ' + sube, b: ['Ver el Competitivo', '#/ranking/competitivo'] };
  }
  return null;
}
