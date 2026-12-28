/* La burbuja de ULAYA, por página: su título y sus cuatro dudas. Las respuestas son las de siempre (`ulaya_temas.js`); acá sólo
   se elige cuáles se ofrecen. Los títulos salen de la maqueta. */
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
  return { t: T[k][0], temas: ((!entro && SIN[k]) || T[k][1]).split(' ') };
}
export const TODAS = Object.values(T).map((x) => x[1]).concat(Object.values(SIN)).flatMap((x) => x.split(' '));
