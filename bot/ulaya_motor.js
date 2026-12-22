// 🔎 CÓMO ENTIENDE ULAYA UNA PREGUNTA, SIN IA (22/12/2026, Dlx: «muy importante. Sí, hay que hacer eso ya»). Compara las
// palabras de la pregunta con los ejemplos de cada tema (web/src/ulaya_temas.js) y contesta sólo si se parecen mucho. Es puro: ni
// red ni pantalla, y `web/ulaya_prueba.mjs` (CI) mide cuántas contesta bien.
//
// 🔴 CONTESTAR MAL ES PEOR QUE DECIR «NO SÉ». Por eso:
//   · una palabra que ningún tema conoce RESTA («¿cuántos puntos tiene Konan?» no es «¿cuántos puntos da ganar?»)
//   · entre dos temas parecidos no elige: ofrece los dos (`duda`)
//   · hay temas que sólo existen para decir «no sé» (`nose: true`): lo que se pregunta y la Guía no dice
//
// 🔤 Las palabras salen de `palabras()` de bot/recibidor.js, la del bot de Discord: sin tildes, cómo suena («kuando»,
// «inscrivo») y la raíz. Acá se le suma lo del inglés (/en), los plurales y un error de tecla.
import { palabras, sonido } from './recibidor.js';

// el inglés y los sinónimos, en la palabra que usan los ejemplos. La clave va como sale de `simple()`
const IGUAL = {
  join: 'inscribo', signup: 'inscribo', sign: 'inscribo', register: 'inscribo', participo: 'inscribo', participar: 'inscribo', participa: 'inscribo',
  anoto: 'inscribo', anotarme: 'inscribo', anotar: 'inscribo', anotarse: 'inscribo', apunto: 'inscribo', apuntar: 'inscribo', registro: 'inscribo', registrarme: 'inscribo',
  compete: 'compito', competing: 'compito', competir: 'compito', competi: 'compito', play: 'compito', jugar: 'compito', juego: 'compito', juega: 'compito', jugando: 'compito',
  battle: 'batalla', battles: 'batalla', batallar: 'batalla', batallo: 'batalla', tirar: 'compito', 
  event: 'evento', events: 'evento', torneo: 'evento', torneos: 'evento', tournament: 'evento', compe: 'evento', compes: 'evento', competencia: 'evento', evts: 'evento',
  when: 'cuando', next: 'proximo', where: 'donde', how: 'como', who: 'quien', why: 'porque', much: 'cuanto', many: 'cuanto', cuantos: 'cuanto', cuanta: 'cuanto', cuantas: 'cuanto',
  kuantos: 'cuanto', qien: 'quien', quienes: 'quien',
  card: 'tarjeta', cards: 'tarjeta', carta: 'tarjeta', cartas: 'tarjeta', point: 'puntos', points: 'puntos', punto: 'puntos', pts: 'puntos',
  photo: 'foto', picture: 'foto', pic: 'foto', avatar: 'foto', imagen: 'foto', change: 'cambio', store: 'tienda', shop: 'tienda', buy: 'compro', spend: 'gasto',
  season: 'temporada', week: 'semana', weekly: 'semana', win: 'gano', winning: 'gano', ganar: 'gano', earn: 'gano', streak: 'racha', server: 'servidor', servers: 'servidor', servidores: 'servidor', sv: 'servidor',
  country: 'pais', national: 'nacional', level: 'nivel', levels: 'nivel', lvl: 'nivel', pass: 'pase', rank: 'rango', ranks: 'rango', leaderboard: 'ranking', verified: 'verificado',
  verify: 'verifico', verification: 'verificacion', verificar: 'verifico', verificarme: 'verifico', verificacion: 'verifico', verificado: 'verifico', verificada: 'verifico',
  rol: 'verifico', miembro: 'verifico', role: 'verifico',
  updated: 'actualiza', update: 'actualiza', updates: 'actualiza', delete: 'borro', erase: 'borro', eliminar: 'borro', elimino: 'borro', borrar: 'borro', data: 'datos',
  tonight: 'hoy', today: 'hoy', tomorrow: 'manana', live: 'vivo', rules: 'reglas', league: 'liga', locked: 'bloqueada', competitive: 'calificado', competitivo: 'calificado', competitiva: 'calificado', arranca: 'empieza', arrancan: 'empieza', start: 'empieza', comienza: 'empieza',
 
  notifications: 'avisos', notification: 'avisos', notify: 'avisos', notificacion: 'avisos', notificaciones: 'avisos', aviso: 'avisos', campana: 'avisos', bell: 'avisos', alertas: 'avisos',
  missions: 'misiones', mission: 'misiones', mision: 'misiones', tasks: 'tareas', task: 'tareas', tarea: 'tareas', newbie: 'nuevo', beginner: 'nuevo', novato: 'nuevo', nueva: 'nuevo', nuevos: 'nuevo',
  bracket: 'llave', brackets: 'llave', llaves: 'llave', practice: 'practico', practicar: 'practico', entrenar: 'practico', rival: 'rival', opponent: 'rival', rivales: 'rival', contrincante: 'rival', oponente: 'rival',
  mic: 'microfono', microphone: 'microfono', mike: 'microfono', hear: 'escucha', escuchan: 'escucha', escuchar: 'escucha', escucho: 'escucha', oye: 'escucha', oyen: 'escucha',
  create: 'creo', crear: 'creo', armar: 'creo', armo: 'creo', make: 'creo', hacer: 'hago', build: 'creo', enter: 'entro', entrar: 'entro', get: 'consigo', conseguir: 'consigo', obtener: 'consigo', tengo: 'consigo', tienes: 'consigo', obtengo: 'consigo', sacar: 'consigo', saco: 'consigo',
  tener: 'consigo', sumarme: 'sumo', unirme: 'uno', unirse: 'uno', unir: 'uno', meto: 'entro', meterme: 'entro', meter: 'entro', metieron: 'entro', tabla: 'ranking', tablas: 'ranking', finde: 'semana', venden: 'compro', vende: 'compro', vender: 'compro',
  monedas: 'monedas', coins: 'monedas', ia: 'robot', bot: 'robot', robot: 'robot', ai: 'robot', esperan: 'espero', recibir: 'llega', recibo: 'llega', llegan: 'llega', avisa: 'avisos', avisan: 'avisos', avisen: 'avisos', avisame: 'avisos',
  postulo: 'postularme', postular: 'postularme', deja: 'puedo', dejan: 'puedo', anda: 'funciona', andan: 'funciona', sirven: 'sirve', campeon: 'campeon', ganador: 'campeon', ganando: 'primero', cazar: 'cazo', caza: 'cazo', rapear: 'practico', rapeo: 'rapeo', gastar: 'gasto', comprar: 'compro', compra: 'compro',
  multiplier: 'multiplicador', quests: 'misiones', bounty: 'precio', badges: 'insignias', badge: 'insignias', insignia: 'insignias', awards: 'premios', prizes: 'premios', prize: 'premios', premio: 'premios', rewards: 'premios', reward: 'premios', organize: 'organizo', host: 'organizo', organizar: 'organizo',
  subir: 'subo', suben: 'subo', sube: 'subo', raise: 'subo', improve: 'subo', cambiar: 'cambio', cambia: 'cambio', poner: 'pongo', ponerle: 'pongo', ver: 'veo', miro: 'veo', see: 'veo', find: 'encuentro', encontrar: 'encuentro', busco: 'encuentro', buscar: 'encuentro',
  siguiente: 'proximo', proxima: 'proximo', proximos: 'proximo', horario: 'hora', horarios: 'hora', horas: 'hora', time: 'hora', schedule: 'calendario',
  desbloquear: 'desbloqueo', desbloquea: 'desbloqueo', unlock: 'desbloqueo', cuesta: 'cuesta', cost: 'cuesta', price: 'cuesta', vale: 'vale', worth: 'vale', valen: 'vale', dan: 'dan', da: 'dan', give: 'dan',
  x2: 'doble', mw: 'buscados', wanted: 'buscados', buscado: 'buscados', apodo: 'nombre', aka: 'nombre', name: 'nombre', username: 'nombre', nick: 'nombre',
  dc: 'discord', disc: 'discord', significa: 'significa', mean: 'significa', means: 'significa', sirve: 'sirve', funcion: 'sirve', works: 'funciona', work: 'funciona', funcionan: 'funciona', working: 'funciona',
  noche: 'hoy', anoche: 'ayer', lugar: 'puesto', posicion: 'puesto', micro: 'microfono', recien: 'nuevo', ligas: 'liguilla', leagues: 'liguilla', tarjeta: 'tarjeta', verifique: 'verifico',
  pregunto: 'pregunta', account: 'cuenta', better: 'mejor', best: 'mejor', webpage: 'pagina', website: 'pagina', web: 'pagina', page: 'pagina', app: 'pagina', add: 'sumo', sumar: 'sumo', agregar: 'sumo', agrego: 'sumo', group: 'grupo', team: 'equipo', clan: 'crew', banda: 'crew', crews: 'crew',
  staff: 'staff', juez: 'jurado', judge: 'jurado', helper: 'staff', pay: 'pago', pagar: 'pago', cobran: 'pago', free: 'gratis', money: 'dinero', plata: 'dinero',
};
// «targeta» y «tarjeta»: la g suave es una j, en la pregunta y en estas listas
const jota = (t) => t.replace(/g(?=[ei])/g, 'j');
// …y por cómo suena: «inscrivirme», «kuantos», «holaaa»
const SUENA = {};
Object.keys(IGUAL).forEach((k) => { SUENA[sonido(jota(k))] = IGUAL[k]; });
// lo que no dice de qué se trata. En inglés, y lo que `palabras()` deja pasar porque al bot no le estorba
const RELLENO = new Set(('the is are do does did can could i you we they my your it its to of in on for and or a an at with what which this that there be am if '
  + 'que cual cuales cosa cosas quiero kiero saber decir dime explica explicame explicas explicar puedes puedo pueda poder podria hola buenas gracias please pls hey hi hello ayuda ayudame ayudas necesito '
  + 'hay ay hago hacen hace aqui ahi alla the ulaya exactamente significa sirve info informacion sobre acerca tema pregunta duda dudas sea ser son fue era tipo entonces mismo ya todo toda todos cada otra otro '
  + 'nuestro nuestra want need know tell me about help global freestyle under legends bien siempre rapero raperos  mucho muy poco vez alguna algun lado parte rapido rap aca aqui falta faltan existe existen ando onda esas esos esa ese eso esta estas toca ahorita alguien solo encuentro algo ves tan tanto quedar quedo salir necesitas').split(' '));
//: las palabras de pregunta pesan poco: dicen qué forma tiene, no de qué es. «Cuándo» y «cuánto», algo más
const PESO = { komo: 0.25, dond: 0.35, kuand: 0.9, kuant: 0.9, porke: 0.4, kien: 1, aser: 0.4, sak: 0.5, be: 0.3, defini: 0.4 };
const DESCONOCIDA = 1.1;      // lo que resta una palabra que ningún tema conoce, contra la más rara de las conocidas

// lo que se dice en dos palabras y es una
const JUNTAS = [[/\bpor ?q(ue)?\b/g, 'porque'], [/cuanto (sale|vale)\b/g, 'cuanto cuesta'], [/inteligencia artificial/g, 'robot'], [/primer (dia|vez)/g, 'primera vez'], [/fin de semana/g, 'semana'], [/walk in/g, 'walkin'], [/\bunder legends\b/g, 'liga'], [/que dias?\b/g, 'cuando'], [/que rango soy/g, 'que rango tengo'],
  // «¿qué es…?»: separa «qué es una crew» de «busco crew»
  [/\b(que (es|son|significan?|quiere decir)|what (is|are|does)|para que sirven?)\b/g, 'definicion'], [/most wanted/g, 'buscados']];
const simple = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/×/g, 'x').replace(/[^a-z0-9%+\s]/g, ' ');
// «puntos» y «punto», «cambio» y «cambiar»: sin su final. Los de 4 letras o menos quedan como están
const tronco = (p) => (p.length > 4 ? p.replace(/(?:ar|er|ir|[aeo]s|s|[aeo])$/, '') : p);

/** Las palabras que cuentan de un texto. `Set` */
export function claves(texto) {
  const out = new Set();
  const t = JUNTAS.reduce((a, [re, por]) => a.replace(re, por), simple(texto));
  for (const w0 of t.split(/\s+/)) {
    if (!w0) continue;
    if (RELLENO.has(w0)) continue;
    const w1 = IGUAL[w0] || SUENA[sonido(jota(w0))] || w0;
    if (RELLENO.has(w1)) continue;
    for (const p of palabras(jota(w1))) out.add(tronco(p));
  }
  return out;
}

// ¿a un error de tecla? (una letra de más, de menos, cambiada o dos dadas vuelta)
function casi(a, b) {
  if (Math.abs(a.length - b.length) > 1 || a === b) return a === b;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i += 1;
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}

/** El índice de los temas: `[{id, ej: ['cómo me verifico', …], nose}]`. Se arma una vez, al abrir */
export function preparar(temas) {
  const T = temas.map((t) => ({ id: t.id, nose: !!t.nose, ej: t.ej.map(claves).filter((s) => s.size) }));
  const df = {};
  T.forEach((t) => { new Set(t.ej.flatMap((s) => [...s])).forEach((p) => { df[p] = (df[p] || 0) + 1; }); });
  const max = Math.log(1 + T.length);
  const peso = {};
  Object.keys(df).forEach((p) => { peso[p] = PESO[p] != null ? PESO[p] : Math.log(1 + T.length / df[p]) / max; });
  // las palabras de antes de su sinónimo («tarjet» de «terjeta»): para corregir también ésas
  const alias = {};
  Object.keys(IGUAL).forEach((w) => { if (w.length > 4) { const k = [...palabras(w)].map(tronco)[0]; const v = [...claves(w)][0]; if (k && v) alias[k] = v; } });
  return { T, peso, vocab: Object.keys(df), alias };
}

/** Las palabras de la pregunta, corregidas contra lo que conocen los temas */
function corregidas(ix, texto) {
  const out = new Set();
  claves(texto).forEach((p) => {
    if (ix.peso[p] != null) { out.add(p); return; }
    if (p.length >= 5) {
      const v = ix.vocab.find((x) => x.length >= 4 && x[0] === p[0] && casi(p, x));
      if (v) { out.add(v); return; }
      const a = Object.keys(ix.alias).find((x) => x.length >= 4 && x[0] === p[0] && casi(p, x));
      if (a) { out.add(ix.alias[a]); return; }
    }
    out.add(p);
  });
  return out;
}

//: desde cuánto contesta, cuánto le tiene que sacar al segundo, y desde cuánto ofrece «¿es una de éstas?»
export const SEGURO = 0.74, MARGEN = 0.07, DUDA = 0.52;
//: con una palabra que nadie conoce («el mejor de la HISTORIA»), hace falta parecerse más, para contestar y para ofrecer
const CON_RARA = 0.84, DUDA_RARA = 0.66;

/** Todos los temas con su parecido, de más a menos: `[{id, nose, s}]` (0 a 1) */
export function puntuar(ix, texto) {
  const q = corregidas(ix, texto);
  if (!q.size) return [];
  const w = (p) => (ix.peso[p] != null ? ix.peso[p] : PESO[p] != null ? PESO[p] : DESCONOCIDA);
  const suma = (s) => { let t = 0; s.forEach((p) => { t += w(p); }); return t; };
  const wq = suma(q);
  return ix.T.map((t) => {
    let s = 0;
    t.ej.forEach((e) => {
      let c = 0;
      e.forEach((p) => { if (q.has(p)) c += w(p); });
      // con sólo un «cómo» o un «cuándo» en común no se parece a nada
      if (c >= 0.3) s = Math.max(s, (2 * c) / (wq + suma(e)));
    });
    return { id: t.id, nose: t.nose, s };
  }).sort((a, b) => b.s - a.s);
}
const hayRara = (ix, texto) => {
  for (const p of corregidas(ix, texto)) if (ix.peso[p] == null && PESO[p] == null) return true;
  return false;
};

/**
 * Qué hacer con una pregunta. `{tipo, ids}`:
 *   'si' (un tema) · 'duda' (hasta 3, para que elija) · 'no' (no sé) · 'vacio' (un saludo, o nada que buscar)
 */
export function buscar(ix, texto) {
  const r = puntuar(ix, texto);
  if (!r.length) return { tipo: 'vacio', ids: [] };
  const [a, b] = r;
  const rara = hayRara(ix, texto);
  if (a.s >= (rara ? CON_RARA : SEGURO) && a.s - (b ? b.s : 0) >= MARGEN) return a.nose ? { tipo: 'no', ids: [], de: a.id } : { tipo: 'si', ids: [a.id], s: a.s };
  // lo que se sabe que no está en la Guía gana aunque sea por poco: no se ofrecen temas que no contestan eso
  if (a.nose && a.s >= DUDA) return { tipo: 'no', ids: [], de: a.id };
  const ids = r.filter((x) => !x.nose && x.s >= (rara ? DUDA_RARA : DUDA) && x.s >= a.s - 0.25).slice(0, 3).map((x) => x.id);
  return ids.length ? { tipo: 'duda', ids, s: a.s } : { tipo: 'no', ids: [] };
}
