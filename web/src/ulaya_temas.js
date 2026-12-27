// 💬 QUÉ SABE ULAYA EN LA PÁGINA, Y DE DÓNDE LO SACA (22/12/2026). Cada tema: cómo lo pregunta la gente (español e inglés) y
// qué se contesta.
//
// 🔑 ACÁ NO SE ESCRIBE NINGUNA RESPUESTA: se traen de donde ya están. La Guía (guia.jsx, requisitos.js, plantilla_llave.json),
// el tutorial (capitulos.js), lo que ULAYA contesta en DRA (bot/recibidor.js y bot/faq_dc.js) y lo que la página ya bajó
// (`liga`). Si un texto cambia allá, cambia acá; y si una frase deja de estar, `web/ulaya_prueba.mjs` (CI) se pone rojo.
//
// ⛔ La lista `NO` es lo que se pregunta y ninguna de esas fuentes dice. ULAYA contesta «no lo sé» y manda al canal de dudas,
// en vez de ofrecer lo que más se parece. Si algún día la Guía lo dice, se saca de ahí y se le pone su fuente en `SI`.
import { MW_TIENDA, PALABRAS, PREGUNTAS, SEMANA, pideLargo, textoSemana } from './guia.jsx';
import { CAPITULOS, CORTO } from './capitulos.js';
import PL from './plantilla_llave.json';
import { PREMIUM_LISTA, SIN_PRECIO } from './premium_como.js';
import { num } from './liga.js';
import { buscar } from '../../bot/ulaya_motor.js';
import { hechos, quePide, raperosEn, servidorEn } from '../../bot/ulaya_datos.js';
import { GUILD_DRA, RESPUESTAS } from '../../bot/recibidor.js';
import { respuesta as faq } from '../../bot/faq_dc.js';
import { vuelve } from '../../bot/pretemporada.js';

const canal = (id) => 'https://discord.com/channels/' + GUILD_DRA + '/' + id;
//: 💡 el canal de dudas de DRA: adonde se manda lo que ULAYA no sabe
export const DUDAS = canal('1575818681055846420');
const NUEVOS = canal('1516285712805265519'), BUSCO = canal('1516367700648136814'), CYPHER = canal('1575818733174136842'), STAFF = canal('1498326838576156904');

// ── de dónde salen los textos ──
export const plano = (n) => (n == null || typeof n === 'boolean' ? '' : typeof n === 'string' || typeof n === 'number' ? String(n)
  : Array.isArray(n) ? n.map(plano).join('') : n.props ? plano(n.props.children) : '');
// un mensaje de Discord como texto de la página: sin negritas, títulos ni el saludo del bot («¡Hola! 👋»)
export const limpio = (t) => String(t || '').split('\n').filter((l) => !/^###/.test(l)).map((l) => l.replace(/^-#?\s*/, '')).join(' ')
  .replace(/\*\*|`/g, '').replace(/^¡[^!]{2,24}!\s*[^\p{L}\p{N}¡¿«]*/u, '').replace(/\s+/g, ' ').trim();
export const frases = (t) => String(t || '').replace(/([.!?])\s+(?=[A-ZÁÉÍÓÚÑ¿¡])/g, '$1\n').split('\n').map((x) => x.trim()).filter(Boolean);
/** `cuantas` frases de un texto, desde la que dice `desde`. Sin esa frase, '' (y la prueba lo ve) */
const trozo = (t, desde, cuantas = 1) => {
  const f = frases(t);
  const i = desde ? f.findIndex((x) => desde.test(x)) : 0;
  return i < 0 ? '' : f.slice(i, i + cuantas).join(' ');
};
const LISTAS = { palabras: [PALABRAS, 'gx-pal-'], semana: [SEMANA, 'gx-sem-'], mw: [MW_TIENDA, 'gx-mw-'], preguntas: [PREGUNTAS, 'gx-faq-'] };
/** Un renglón de la Guía: su texto (o unas frases) y el link a ese renglón */
const guia = (sec, titulo, desde, cuantas) => (liga) => {
  const [L, id] = LISTAS[sec];
  const i = L.findIndex((x) => x[0] === titulo);
  if (i < 0) return null;
  let t = sec === 'semana' ? plano(textoSemana(L[i], !!(liga && liga.d && liga.d.div && liga.d.div.et))) : plano(L[i][1]);
  if (sec === 'mw') { const n = liga && liga.d && liga.d.guia && liga.d.guia.mw; t = t.replace('{MW}', n ? ' (' + n + ')' : ''); }
  return { x: cuantas || desde ? trozo(t, desde, cuantas) : t, guia: [sec, { id: id + i }, titulo] };
};
const cap = (id) => CAPITULOS.find((c) => c.id === id) || { pasos: [] };
const paso = (id, k) => ((cap(id).pasos.find((p) => p.k === k) || {}).p || '');
const bot = (id, desde, cuantas) => { const t = limpio((RESPUESTAS[id] || {}).texto); return cuantas || desde ? trozo(t, desde, cuantas) : t; };
const con = (f, mas) => (liga, sv) => { const a = f(liga, sv); return a && { ...a, ...mas }; };
const fijo = (x, mas) => () => ({ x, ...mas });
const DE_BOT = 'lo que contesto en DRA', DE_TUTO = 'el tutorial';

const VERIFICAR = ['Verificarme', '#/cuenta/verificar'];
const nombreSv = (s) => s.nombre || s.sigla || s.sv;

// ── lo que sale de los datos que la página ya tiene ──
// lo que viene: los anuncios (del payload y del vigía) y lo del calendario que todavía no arrancó
function loQueViene(liga, sv) {
  const vistos = new Set();
  const de = (n, s, t, link) => ({ n, sv: s, sig: liga.sigla(s), cuando: liga.dia(t), link, t: new Date(t).getTime() });
  const L = liga.luego().filter((e) => !e.sin_hora).map((e) => de(e.nombre, e.sv, liga.cuandoDe(e), e.link));
  (liga.d.calendario || []).filter((c) => !c.can && !c.jugado && Date.parse(c.t) > liga.ahora && !liga.canceladoCal(c)).forEach((c) => L.push(de(c.n, c.sv, c.t, c.link)));
  return L.filter((e) => {
    const k = e.link || e.n + e.t;
    if (vistos.has(k)) return false;
    vistos.add(k);
    return !sv || e.sv === sv;
  }).sort((a, b) => a.t - b.t).slice(0, 3);
}
const enVivo = (liga, sv) => liga.vivo().filter((e) => !sv || e.sv === sv).slice(0, 3).map((e) => ({ n: e.nombre, sv: e.sv, sig: liga.sigla(e.sv), cuando: 'EN VIVO', link: e.link }));
function proximo(liga, sv) {
  const v = enVivo(liga, sv);
  const filas = v.concat(loQueViene(liga, sv)).slice(0, 3);
  return { x: filas.length ? (v.length ? 'Ahora mismo hay evento:' : 'Lo próximo que está anunciado:') : 'Ahora no hay ninguno anunciado.', filas,
    y: filas.length ? '' : cap('eventos').linea, b: filas.length ? ['El calendario', '#/eventos'] : ['Activar la campana', '#/avisos'], de: 'Eventos' };
}
function vivoAhora(liga, sv) {
  const filas = enVivo(liga, sv);
  return filas.length ? { x: 'Ahora mismo hay evento:', filas, b: ['Verlo', '#/eventos'], de: 'Eventos' } : proximo(liga, sv);
}
const listaDe = (id) => (liga) => {
  const r = ((liga.d.requisitos || []).find((x) => x.id === id));
  return r ? { x: 'Esto es lo que pide:', lista: r.pide.map(pideLargo), guia: ['tarjetas', { id: 'gx-car-' + id, lomo: id }, 'Tus tarjetas'], b: ['Las tarjetas', '#/tarjetas'] } : null;
};
function rangos(liga) {
  const L = (liga.d.rangos || []).map((r) => ({ k: r.r, v: r.min ? 'desde ' + r.min : 'el resto', c: r.color }));
  return L.length ? { ...guia('palabras', 'Rango')(liga), y: guia('palabras', 'Score')(liga).x, chips: L, guia: ['rangos', { id: 'gx-rg-S' }, 'Rangos, OVR y Score'] } : null;
}
function porPuesto(liga) {
  const T = ((liga.d.guia || {}).puntos || {}).tablas || {};
  const L = ['16+', '8-15', '4-7'].filter((e) => (T[e] || []).length)
    .map((e) => ({ k: e === '16+' ? 'Llave de 16 o más' : 'Llave de ' + e.replace('-', ' a '), v: T[e].slice(0, 3).map(([p, n]) => [p, num(n)]) }));
  return L.length ? { x: 'Depende de cuántos compiten y hasta dónde llegas:', pares: L, guia: ['puntos', { id: 'gx-pts-Campeón' }, 'Puntos por puesto'] } : null;
}
// la fecha de cierre, la misma del pie de la página
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
function finTemporada(liga) {
  const f = /^\d{4}-(\d\d)-(\d\d)/.exec((liga.d.fase || {}).termina || '');
  const t = liga.d.temporada || 'T1', dia = f && Number(f[2]) + ' de ' + MESES[Number(f[1]) - 1];
  // 🌙 en pretemporada ya cerró: no hay «temporada de ahora»
  return f ? { x: liga.pre ? 'La ' + t + ' cerró el ' + dia + '. Ahora es pretemporada: vuelve con ' + vuelve(liga.d.fase) + '.' : 'La temporada de ahora, la ' + t + ', cierra el ' + dia + '.', y: guia('palabras', 'Temporada')(liga).x, b: ['El Ranking', '#/ranking'], de: 'los datos de la temporada' } : null;
}
function primeros(liga) {
  const L = liga.oficiales().slice(0, 3).map((f) => ({ k: '#' + f.pos, n: f.n, v: num(f.pts) + ' pts', h: '#/r/' + encodeURIComponent(f.k) }));
  return L.length ? { x: liga.pre ? 'Así quedó la Temporada:' : 'Así va la Temporada ahora:', gente: L, b: ['El Ranking', '#/ranking'], de: 'Ranking' } : null;
}
function servidor(liga, sv) {
  const s = sv && (liga.d.svs || []).find((x) => x.sv === sv);
  const compites = trozo(paso('eventos', 'EVENTOS'), /^Compites/);
  if (!s) return { x: 'Hoy hay ' + (liga.d.svs || []).filter((x) => x.tier).length + ' servidores en la Liga.', y: compites, b: ['Los servidores', '#/socios'], de: 'Socios' };
  return { t: nombreSv(s), x: compites, b: s.invita ? ['Entrar al servidor', s.invita] : ['Los servidores', '#/socios'], b2: s.invita ? ['Los servidores', '#/socios'] : null, de: 'Socios' };
}

// ── los temas ──  [id, título, [cómo se pregunta], respuesta(liga, sv)]
const SI = [
  // empezar
  ['verificarse', '¿Cómo me verifico?', ['cómo me verifico', 'dónde me verifico', 'para qué sirve verificarse', 'qué es estar verificado', 'cómo consigo el rol de miembro', 'cómo me verifico en el servidor',
    'no puedo verificarme', 'how do i verify', 'dónde elijo mi país', 'cómo pongo mi país bandera', 'cómo consigo el rol de mi país', 'cómo me hago miembro del servidor'],
  con(guia('palabras', 'Verificado', /Se hace una vez/), { b: VERIFICAR })],
  // ✅ el check de las inscripciones (grabador/check_insc.js): el mismo texto que ULAYA contesta en Discord
  ['check', '¿Por qué mi check no brilla?', ['por qué mi check no brilla', 'por qué mi check no se mueve', 'por qué el check de otro se mueve y el mío no', 'cómo consigo el check animado', 'cómo consigo el check que brilla',
    'qué es el check de mi inscripción', 'qué significa el sello gris', 'por qué me salió el check gris', 'quiero el check con gif'],
    fijo(bot('check'), { b: VERIFICAR, de: DE_BOT })],
  ['inscribirse', '¿Cómo me inscribo a un evento?', ['cómo me inscribo', 'cómo me inscribo a un evento', 'dónde me inscribo', 'en qué canal me inscribo', 'cómo entro a un evento', 'cómo hago para competir', 'quiero competir', 'cómo compito', 'dónde compito', 'cómo se compite',
    'cómo participo en los eventos', 'dónde son los eventos', 'where are the events', 'puedo competir'],
  fijo(bot('inscribirse', null, 1), { y: trozo(paso('eventos', 'EVENTOS'), /^Compites/), b: ['Los eventos', '#/eventos'], de: DE_BOT })],
  ['primer_evento', 'Es mi primera vez, ¿por dónde empiezo?', ['es mi primera vez', 'soy nuevo', 'soy nuevo por dónde empiezo', 'nunca competí', 'cómo empiezo', 'por dónde empiezo', 'primer evento', 'evento de nuevos', 'eventos para nuevos', 'soy nuevo cómo compito', 'where do i start',
    'soy principiante', 'recién llego no entiendo nada', 'no entiendo nada', 'nunca participé en una batalla', 'nunca rapeé puedo entrar', 'soy nuevo qué hago', 'es mi primer día qué hago', 'hay algo para principiantes', 'soy nuevo qué hago primero'],
  fijo(bot('primer_evento', null, 1), { b: ['Evento de Nuevos', NUEVOS], b2: ['Cómo empezar', '#/guia'], de: DE_BOT })],
  ['cuando', '¿Cuándo es el próximo evento?', ['cuándo es el próximo evento', 'cuándo hay evento', 'próximo evento', 'qué eventos hay hoy', 'hay evento hoy', 'evento hoy', 'a qué hora es el evento', 'a qué hora es hoy', 'cuándo hay compes en el servidor', 'próximo evento del servidor',
    'cuándo es el siguiente', 'qué evento sigue', 'eventos de esta semana', 'eventos mañana', 'calendario de eventos', 'dónde veo el calendario', 'horarios de los eventos', 'cuándo compiten', 'cuándo compito', 'when is the next event', 'qué días hay eventos', 'a qué hora empieza el evento'], proximo],
  ['en_vivo', '¿Hay algo en vivo ahora?', ['hay evento en vivo', 'hay algo en vivo', 'qué hay en vivo ahora', 'evento en vivo', 'quién está en vivo', 'dónde veo el evento en vivo', 'están compitiendo ahora'], vivoAhora],
  ['avisos', '¿Cómo me entero de los eventos?', ['cómo me entero de los eventos', 'cómo activo los avisos', 'cómo activo las notificaciones', 'avísame de los eventos', 'quiero que me avisen de los eventos', 'no me llegan los avisos', 'para qué sirve la campana', 'cómo prendo la campana', 'que me llegue un aviso cuando hay evento'],
    con(guia('preguntas', '¿Cómo me entero de los eventos?', null, 1), { b: ['La campana', '#/avisos'] })],
  ['liga', '¿Qué es la Liga Global?', ['qué es la liga', 'qué es la liga global', 'de qué trata la liga', 'cómo funciona la liga', 'cómo funciona', 'cómo funciona la página', 'qué es under legends', 'qué es esta página', 'para qué sirve esta página', 'cómo funciona esto', 'de qué trata esto', 'de qué va esta página', 'qué es esto', 'what is this', 'explícame la liga'],
    fijo(bot('como_funciona', null, 1), { b: ['La Guía', '#/guia'], de: DE_BOT })],
  // tarjetas
  ['tarjeta', '¿Cómo consigo mi tarjeta?', ['cómo consigo mi tarjeta', 'cómo pido mi tarjeta', 'dónde está mi tarjeta', 'dónde veo mi tarjeta', 'quiero mi tarjeta', 'cómo saco la tarjeta', 'no me sale mi tarjeta', 'no tengo tarjeta', 'qué son las tarjetas', 'mi tarjeta',
    'cómo desbloqueo las tarjetas', 'cuándo me dan mi tarjeta', 'para qué sirven las tarjetas'],
  con(guia('preguntas', '¿Cómo pido mi tarjeta?', null, 2), { b: ['Las tarjetas', '#/tarjetas'], b2: VERIFICAR })],
  ['t_temporada', '¿Qué pide la tarjeta de Temporada?', ['cómo consigo la tarjeta de temporada', 'qué pide la tarjeta de temporada', 'tarjeta de temporada', 'cómo desbloqueo la tarjeta de temporada', 'qué necesito para la tarjeta de temporada'], listaDe('temporada')],
  ['t_servidor', '¿Qué pide la tarjeta de Servidor?', ['cómo consigo la tarjeta de servidor', 'qué pide la tarjeta de servidor', 'tarjeta de servidor', 'tarjeta del servidor'], listaDe('servidor')],
  ['t_pais', '¿Qué pide la tarjeta de País?', ['cómo consigo la tarjeta de país', 'qué pide la tarjeta de país', 'tarjeta de país', 'cómo desbloqueo la de país', 'cómo desbloqueo la tarjeta de país', 'qué necesito para la tarjeta de país', 'tarjeta de país bloqueada', 'tarjeta nacional'], listaDe('pais')],
  ['competitiva', '¿Por qué mi Competitiva está bloqueada?', ['por qué mi competitiva está bloqueada', 'por qué mi tarjeta está bloqueada', 'cómo consigo la tarjeta competitiva', 'qué pide la competitiva', 'tarjeta competitiva', 'cómo desbloqueo la competitiva',
    'cuántos eventos necesito para la competitiva', 'cómo entro al ranking competitivo', 'cuántos eventos necesito para tener rango', 'por qué no tengo rango', 'cómo consigo mi rango'],
  con(guia('preguntas', '¿Por qué mi Competitiva está bloqueada?', null, 2), { b: ['Los servidores', '#/socios'] })],
  ['bloqueada', '¿Qué es una tarjeta bloqueada?', ['qué es una tarjeta bloqueada', 'qué es bloqueada'], guia('palabras', 'Bloqueada')],
  ['foto', '¿Cómo cambio mi foto?', ['cómo cambio mi foto', 'cambiar la foto de la tarjeta', 'cómo pongo mi foto', 'mi foto está vieja', 'actualizar mi foto', 'mi foto no sale'], guia('preguntas', '¿Cómo cambio mi foto?')],
  ['stats_pais', '¿Qué son EVN, EVI, COM y TOP?', ['qué es evn', 'qué es evi', 'qué es dna', 'qué es din', 'stats de la tarjeta de país', 'qué son los números de la tarjeta de país'], guia('palabras', 'Stats de la tarjeta de País')],
  // ranking y puntos
  ['ranking', '¿Cómo aparezco en el ranking?', ['cómo aparezco en el ranking', 'cómo entro al ranking', 'por qué no aparezco en el ranking', 'por qué no estoy en el ranking', 'no salgo en el ranking', 'qué es el ranking'], con(guia('preguntas', '¿Cómo aparezco en el ranking?'), { b: ['El Ranking', '#/ranking'] })],
  ['mi_puesto', '¿Dónde veo mi puesto?', ['dónde veo mi puesto', 'en qué puesto estoy', 'en qué puesto voy', 'cuántos puntos tengo', 'dónde veo mis puntos', 'cómo voy en el ranking', 'dónde veo mi perfil', 'cómo me encuentro en el ranking', 'qué rango soy', 'qué rango tengo', 'mis estadísticas'],
    fijo(paso('ranking', 'TU PUESTO'), { b: ['El Ranking', '#/ranking'], b2: ['Mi cuenta', '#/cuenta'], de: DE_TUTO })],
  ['primeros', '¿Quién va primero?', ['quién va primero', 'quién va ganando', 'quién es el mejor', 'quién es el número uno', 'quién lidera el ranking', 'top del ranking', 'quién está primero en el ranking', 'quién es el top 1'], primeros],
  ['puntos', '¿Cómo sumo puntos?', ['cómo sumo puntos', 'cómo gano puntos', 'cómo consigo puntos', 'cómo subo en el ranking', 'cómo subo de puesto', 'cómo funcionan los puntos', 'cómo se ganan puntos', 'puntos de temporada'],
    () => ({ x: trozo(limpio(faq('faq:puntos').texto), null, 2), guia: ['puntos', { id: 'gx-pts-Campeón' }, 'Puntos por puesto'] })],
  ['por_puesto', '¿Cuántos puntos da cada puesto?', ['cuántos puntos da ganar', 'cuántos puntos da ganar un evento', 'cuántos puntos dan', 'puntos por puesto', 'cuántos puntos da la final', 'cuántos puntos da el campeón', 'cuántos puntos da el segundo', 'cuántos puntos dan por un evento', 'cuánto vale ganar un evento',
    'cuántos puntos da la semifinal', 'tabla de puntos'], porPuesto],
  ['actualiza', '¿Cada cuánto se actualiza?', ['cada cuánto se actualiza', 'cuándo se actualiza el ranking', 'por qué no se actualiza', 'no se actualizó el ranking', 'no me sumaron los puntos', 'no me aparecen los puntos del evento', 'competí y no me sumó puntos', 'cuánto tarda en actualizarse'],
    guia('preguntas', '¿Cada cuánto se actualiza?')],
  ['rangos', '¿Cómo funcionan los rangos?', ['cómo funcionan los rangos', 'qué son los rangos', 'qué es el rango', 'cuáles son los rangos', 'cómo subo de rango', 'cuánto score necesito para el rango', 'cuánto necesito para ser rango', 'cuál es el rango más alto', 'de dónde sale mi rango', 'qué rangos hay', 'cómo llego a sss', 'qué significa sss', 'cómo llego a rango s'], rangos],
  ['ovr', '¿Qué es el OVR?', ['qué es el ovr', 'qué significa ovr', 'cómo subo mi ovr', 'cómo se calcula el ovr', 'el número de mi tarjeta'], con(guia('palabras', 'OVR'), { guia: ['rangos', { id: 'gx-ovr' }, 'De qué sale el OVR'] })],
  ['score', '¿Qué es el Score?', ['qué es el score', 'cómo se calcula el score', 'cómo subo mi score', 'qué mide el score', 'qué es el competitivo', 'qué es el ranking competitivo', 'cómo funciona el competitivo'],
    con(guia('palabras', 'Score'), { guia: ['rangos', { id: 'gx-score' }, 'De qué sale el Score'] })],
  ['ovr_nacional', '¿Qué es el OVR Nacional?', ['qué es el ovr nacional', 'ovr nacional', 'ovr de país', 'ovr de la tarjeta de país'], guia('palabras', 'OVR Nacional', null, 2)],
  ['ovr_liga', '¿Qué es el OVR de liga?', ['qué es el ovr de liga', 'ovr de liga', 'tarjeta de liga', 'qué es la tarjeta de liga'], guia('palabras', 'OVR de liga', null, 2)],
  ['racha', '¿Qué es la racha?', ['qué es la racha', 'cómo funciona la racha', 'cómo consigo racha', 'cómo pierdo la racha'], guia('palabras', 'Racha')],
  ['evento', '¿Qué cuenta como evento?', ['qué es un evento', 'qué cuenta como evento', 'qué eventos cuentan', 'qué eventos cuentan para el competitivo', 'cuentan los eventos de todos los servidores'], guia('palabras', 'Evento')],
  ['duelo', '¿Qué es un duelo?', ['qué es un duelo', 'qué cuenta como duelo', 'los triples cuentan como duelo', 'ranking duelos'], guia('palabras', 'Duelo')],
  ['cruce', '¿Qué es un cruce nacional?', ['qué es un cruce', 'qué es un cruce nacional', 'qué es un cruce internacional', 'cruces nacionales'], guia('palabras', 'Cruce nacional', null, 2)],
  ['win', '¿Qué es el Win%?', ['qué es el win%', 'qué es win', 'porcentaje de victorias'], guia('palabras', 'Win%')],
  ['podio', '¿Qué es un podio?', ['qué es un podio', 'qué cuenta como podio', 'ranking podios'], guia('palabras', 'Podio')],
  ['walkin', '¿Qué es un walk-in?', ['qué es un walkin', 'qué es walk in', 'entrar a una llave ya empezada'], guia('palabras', 'Walk-in')],
  ['revivido', '¿Qué es un revivido?', ['qué es un revivido', 'revividos', 'puedo volver después de perder', 'qué es revivir'], guia('palabras', 'Revivido')],
  ['llave', '¿Qué es una llave?', ['qué es una llave', 'qué es la llave', 'dónde veo la llave', 'cómo veo la llave', 'ver la llave'], con(guia('palabras', 'Llave'), { b: ['Los eventos', '#/eventos'] })],
  ['temporada', '¿Qué es una temporada?', ['qué es una temporada', 'qué es la temporada', 'qué es la t1', 'se reinicia el ranking', 'qué pasa cuando termina la temporada', 'se borran los puntos'], guia('palabras', 'Temporada')],
  ['fin_temporada', '¿Cuándo termina la temporada?', ['cuándo termina la temporada', 'cuándo acaba la temporada', 'cuándo termina la t1', 'cuándo cierra la temporada', 'hasta cuándo es la temporada', 'cuánto falta para que termine la temporada', 'when does the season end'], finTemporada],
  // tú en la Liga
  ['cuenta', '¿Cómo entro a mi cuenta?', ['cómo entro a mi cuenta', 'cómo creo una cuenta', 'cómo creo mi cuenta', 'cómo inicio sesión', 'login', 'entrar con discord', 'cómo entro con discord', 'cómo me hago una cuenta', 'es gratis', 'esto es gratis', 'es gratis la página', 'hay que pagar para entrar', 'log in', 'how do i create an account'],
    () => ({ x: (CORTO.find((c) => c.pSin) || {}).pSin || '', b: ['Mi cuenta', '#/cuenta'], de: DE_TUTO })],
  ['mis_redes', '¿Cómo pongo mis redes?', ['cómo pongo mis redes', 'dónde pongo mi instagram', 'agregar mis redes al perfil', 'cómo me hago ver', 'cómo me promociono', 'cómo me hago conocido', 'dónde comparto mi música', 'dónde subo mi música'],
    () => ({ x: trozo(limpio(faq('faq:promo').texto), null, 1), b: ['Mis redes', '#/cuenta'], de: DE_BOT })],
  ['tu_servidor', '¿Cómo elijo mi servidor?', ['cómo elijo mi servidor', 'cómo cambio de servidor', 'cómo cambio mi servidor', 'cómo represento a un servidor', 'quiero representar a un servidor'], con(guia('palabras', 'Tu servidor', null, 1), { b: ['Mi cuenta', '#/cuenta'] })],
  ['nivel', '¿Cómo subo de nivel?', ['qué es mi nivel', 'cómo subo de nivel en la liga', 'cómo abro los temas', 'cómo cambio el tema de la página', 'nivel de la cuenta', 'cómo subo mi nivel'], con(guia('palabras', 'Nivel', null, 1), { b: ['Mi cuenta', '#/cuenta'] })],
  ['felicitar', '¿Qué es felicitar?', ['qué es felicitar', 'cómo felicito a alguien', 'para qué sirve felicitar'], con(guia('palabras', 'Felicitar', null, 1), { b: ['Publicaciones', '#/publicaciones'] })],
  ['insignias', '¿Qué son las insignias?', ['qué son las insignias', 'cómo consigo insignias', 'dónde veo mis insignias'], guia('semana', 'Insignias')],
  ['borrar', '¿Cómo borro mis datos?', ['cómo borro mis datos', 'borrar mi cuenta', 'eliminar mi cuenta', 'quiero que borren mis datos', 'cómo me salgo de la liga', 'privacidad de mis datos', 'cómo me borro'], con(guia('preguntas', '¿Cómo borro mis datos?', null, 1), { b: ['Privacidad', '/privacidad'] })],
  // el Pase y la Tienda
  ['pase', '¿Qué es el Pase de rapero?', ['qué es el pase', 'cómo funciona el pase', 'qué es el pase de rapero', 'cuántos niveles tiene el pase', 'pase de rapero', 'qué da el pase', 'qué premios da el pase', 'para qué sirve el pase', 'cómo consigo el pase'], con(guia('semana', 'Pase de rapero', null, 2), { b: ['El Pase', '#/pase'] })],
  ['pase_nivel', '¿Cómo subo de nivel en el Pase?', ['cómo subo de nivel en el pase', 'cómo subo el pase', 'cómo gano xp', 'cómo consigo xp', 'qué es la xp', 'qué son las tareas', 'dónde están las tareas', 'dónde veo las tareas', 'cómo hago las tareas', 'cómo llego al nivel 1 del pase', 'cómo llego al nivel del pase'],
    con(guia('semana', 'Pase de rapero', /^Las Tareas/), { b: ['El Pase', '#/pase'] })],
  ['premium', '¿Qué trae el Premium?', ['qué es el premium', 'qué trae el premium', 'qué es el pase premium', 'para qué sirve el premium', 'qué da el premium', 'beneficios del premium'],
    fijo(trozo(paso('pase', 'DETRÁS DEL SHOW'), /Premium/), { y: trozo(paso('pase', 'LA GIRA'), /Premium/), b: ['El Pase', '#/pase'], de: DE_TUTO })],
  // 💎 (Dlx, 22/12/2026: «que de momento no hay precio»)
  ['premium_precio', '¿Cuánto cuesta el Premium?', ['cuánto cuesta el premium', 'precio del premium', 'cómo compro el premium', 'cómo pago el premium', 'cuánto vale el pase premium', 'cuánto cuesta el pase', 'cómo consigo el premium', 'cómo consigo el pase premium', 'premium gratis', 'cuánto sale el premium por mes',
    'how much is premium', 'how do i get premium', 'sorteo del premium', 'cómo entro al sorteo del premium', 'dónde compro el premium'],
    fijo(SIN_PRECIO + ' Hoy se consigue así:', { lista: PREMIUM_LISTA, b: ['El Pase', '#/pase'], de: 'la página del Pase' })],
  ['tienda', '¿Qué hay en la Tienda?', ['qué es la tienda', 'cómo funciona la tienda', 'qué puedo comprar', 'cómo compro en la tienda', 'qué hay en la tienda', 'en qué gasto mis puntos de tienda', 'cómo cambio el fondo de mi tarjeta', 'cómo le pongo un marco a mi tarjeta'],
    fijo(cap('tienda').linea, { b: ['La Tienda', '#/tienda'], de: DE_TUTO })],
  ['pdt', '¿Qué son los Puntos de Tienda?', ['qué son los puntos de tienda', 'cómo consigo puntos de tienda', 'cómo gano puntos de tienda', 'puntos de tienda', 'para qué sirven los puntos de tienda', 'cómo gano monedas', 'cómo consigo monedas', 'qué son los pdt', 'cómo consigo pdt'],
    con(guia('mw', 'Puntos de Tienda', null, 2), { b: ['La Tienda', '#/tienda'] })],
  ['precio', '¿Qué es Ponle precio?', ['qué es ponle precio', 'cómo le pongo precio a alguien', 'precio por cabeza', 'cómo pongo un precio a un rapero', 'quién me puso precio'], con(guia('mw', 'Ponle precio', null, 3), { b: ['La Tienda', '#/tienda'] })],
  ['most_wanted', '¿Qué es el Most Wanted?', ['qué es el most wanted', 'cómo funciona el most wanted', 'quiénes son los buscados', 'quiénes son los most wanted', 'cómo cazo a un buscado', 'qué pasa si le gano a un buscado', 'cuánto dan por un buscado', 'qué es mw'],
    con(guia('mw', 'Most Wanted', null, 2), { b: ['Los buscados', '#/ranking/mw'] })],
  ['elegido', '¿Qué es El Elegido?', ['qué es el elegido', 'cómo voto al elegido', 'votar quién es buscado'], guia('mw', 'El Elegido', null, 2)],
  // la semana
  ['multiplicador', '¿Qué es el multiplicador?', ['qué es el multiplicador', 'por qué hay x2', 'por qué el servidor da x2', 'qué significa x2', 'qué es el doble de puntos', 'multiplicadores de la semana', 'qué servidor tiene multiplicador', 'por qué un servidor da más puntos'], guia('semana', 'Multiplicador')],
  ['x2_votado', '¿Qué es el ×2 votado?', ['qué es el x2 votado', 'cómo voto el x2', 'votar el x2 del servidor', 'dónde voto'], guia('mw', 'El ×2 votado', null, 2)],
  ['dorado', '¿Qué es el evento dorado?', ['qué es el evento dorado', 'evento dorado', 'cuál es el evento dorado'], guia('semana', 'Evento dorado')],
  ['guerra', '¿Qué es la Guerra de servidores?', ['qué es la guerra de servidores', 'guerra de servidores', 'cómo funciona la guerra'], guia('semana', 'Guerra de servidores')],
  ['copa_liga', '¿Qué es la Copa de la Liga?', ['qué es la copa de la liga', 'copa de la liga'], guia('semana', 'Copa de la Liga')],
  ['semillero', '¿Qué es el Semillero?', ['qué es el semillero', 'semillero'], guia('semana', 'Semillero')],
  ['meta', '¿Qué es la meta de comunidad?', ['qué es la meta de comunidad', 'meta de comunidad', 'meta del servidor'], guia('semana', 'Meta de comunidad')],
  ['bonos', '¿Qué bonos hay?', ['qué son los bonos', 'qué bonos hay', 'hay bono por competir varios días', 'bono por el segundo evento'], guia('semana', 'Bonos', null, 2)],
  ['clasico', '¿Qué es un Clásico?', ['qué es un clásico', 'cómo se hace un clásico', 'qué son las rivalidades'], guia('semana', 'Clásico', null, 2)],
  ['misiones', '¿Qué son las Misiones?', ['qué son las misiones', 'dónde están las misiones', 'cómo cumplo las misiones', 'misiones de la semana', 'cuándo cambian las misiones'], con(guia('semana', 'Misiones', null, 1), { b: ['El Ranking', '#/ranking'] })],
  ['elo', '¿Qué es el ELO?', ['qué es el elo', 'cómo subo de elo', 'qué son las piedras', 'cómo subo de piedra', 'qué son las divisiones', 'cómo funciona el ranked', 'qué es el ranked', 'cómo subo a diamante', 'ranking elo'], guia('semana', 'Ranking ELO', null, 2)],
  ['premios', '¿Qué premios hay en la semana?', ['qué premios hay', 'qué gano por competir', 'premios de la semana', 'qué premios dan por semana', 'qué se gana', 'figura de la semana', 'qué es la revelación'], guia('semana', 'Premios de la semana')],
  ['con_tiempo', '¿Qué significa el megáfono 📣?', ['qué significa el megáfono', 'eventos anunciados con tiempo'], guia('semana', 'Con tiempo')],
  // la gente y los servidores
  ['crew', '¿Qué es una crew?', ['qué es una crew', 'qué son las crews', 'cómo funcionan las crews'], con(guia('palabras', 'Crew'), { b: ['Las crews', '#/crews'] })],
  ['crew_armar', '¿Cómo armo o me uno a una crew?', ['cómo creo una crew', 'cómo hago mi propia crew', 'cómo hago una crew', 'cómo me uno a una crew', 'cómo entro a una crew', 'cuánto cuesta una crew', 'cuánto cuesta crear una crew', 'busco crew', 'cómo invito a mi crew'],
    fijo(paso('crews', 'SÚMATE'), { b: ['Las crews', '#/crews'], de: DE_TUTO })],
  ['competencias', '¿Qué son las Competencias?', ['qué son las competencias de la página', 'qué es la copa', 'qué es la rapid', 'qué es la liga de 10', 'cómo entro a la copa', 'qué son los mini eventos', 'competencias de la semana'], fijo(cap('competencias').linea, { b: ['Competencias', '#/competencias'], de: DE_TUTO })],
  ['ligas', '¿Qué son las ligas?', ['qué son las ligas', 'cómo entro a una liga', 'cómo funcionan las ligas', 'cómo asciendo', 'cómo asciendo a la liga', 'cómo subo a la liga del servidor', 'puntos de ascenso', 'qué es el ascenso', 'ligas de los servidores', 'cómo llego a la liga del servidor'],
    fijo(bot('ligas', null, 2), { b: ['Las ligas', '#/ligas'], de: DE_BOT })],
  ['servidores', '¿Qué servidores hay?', ['qué servidores hay', 'qué servidores están en la liga', 'qué servidores participan', 'cuántos servidores hay', 'dónde veo los servidores', 'link del servidor', 'pásame el discord del servidor', 'link de discord', 'cómo entro al servidor', 'cómo me uno al servidor', 'pásame el link del servidor', 'qué es el servidor', 'qué son los socios', 'what servers are there'], servidor],
  ['sumar_sv', '¿Mi servidor se puede sumar?', ['mi servidor se puede sumar a la liga', 'cómo sumo mi servidor', 'quiero sumar mi servidor a la liga', 'cómo meto mi servidor a la liga', 'cómo agrego el bot a mi servidor', 'cómo ser socio', 'tengo un servidor y quiero entrar', 'add my server'],
    con(guia('preguntas', '¿Mi servidor se puede sumar a la Liga?'), { b: ['Los socios', '#/socios'] })],
  ['organizar', '¿Cómo escribo la llave de mi evento?', ['cómo escribo la llave', 'cómo armo una llave', 'plantilla de llave', 'cómo publico la llave', 'cómo escribo la llave de mi evento'],
    fijo(trozo(limpio(PL.intro)), { lista: PL.reglas.slice(0, 3).map(limpio), guia: ['org', { id: 'gx-org' }, 'Para organizar'] })],
  ['practicar', '¿Con quién puedo practicar?', ['con quién practico', 'dónde practico', 'busco rival', 'dónde encuentro rival', 'alguien para batallar', 'quiero una batalla', 'cómo busco batalla', 'reto a alguien', 'someone to battle'],
    fijo(bot('practicar', null, 1), { b: ['Buscar batalla', BUSCO], b2: ['El cypher', CYPHER], de: DE_BOT })],
  ['cyphers', '¿Dónde están los cyphers?', ['dónde hay cyphers', 'dónde es el cypher', 'cómo entro al cypher', 'cyphers', 'quiero entrar a un cypher', 'cypher para nuevos', 'where are the cyphers'], fijo(bot('cyphers', null, 2), { b: ['El cypher', CYPHER], de: DE_BOT })],
  ['problema', 'Tengo un problema con la llamada', ['no se me escucha', 'no me escuchan', 'no funciona mi micrófono', 'mi micrófono no funciona', 'no escucho nada en la llamada', 'no puedo entrar a la llamada', 'no puedo hablar en la llamada', 'problema con el micrófono', 'can not hear anyone'],
    fijo(bot('problema', null, 2), { b: ['Canal de dudas', DUDAS], de: DE_BOT })],
  ['staff', '¿Cómo entro al staff?', ['cómo entro al staff', 'quiero ser staff', 'quiero ser jurado', 'cómo soy jurado', 'cómo ser dj', 'cómo soy host', 'postularme al staff', 'necesitan staff', 'quiero ayudar'], fijo(bot('staff', null, 1), { b: ['Postularme', STAFF], de: DE_BOT })],
  ['invitar', '¿Dónde invito a mis amigos?', ['cómo invito a mis amigos', 'invitar a un amigo', 'link para invitar', 'qué gano por invitar', 'invita y gana'], fijo('Tu link para invitar y lo que ganas están en su página.', { b: ['Invita y gana', '#/invitar'], de: 'Invita y gana' })],
  ['plazas', '¿Hay plazas cerca de mí?', ['hay plazas cerca de mí', 'plazas cerca', 'dónde hay plazas', 'plazas de freestyle en mi ciudad', 'eventos presenciales', 'eventos en persona'], fijo('Las plazas que conocemos, por país y ciudad, están en su página.', { b: ['Las plazas', '#/plazas'], de: 'Plazas' })],
  ['ulaya', '¿Quién eres?', ['quién eres', 'qué eres', 'eres una ia', 'eres un bot', 'eres real', 'quién es ulaya', 'cómo te llamas', 'are you a bot'],
    fijo('Soy ULAYA, el bot de la Liga. Busco en la Guía y en los datos de la página. Si no está ahí, pruebo con IA y te lo marco; y si tampoco, te digo que no lo sé.', { b: ['La Guía', '#/guia'] })],
];

// ⛔ lo que no está escrito en ninguna de las fuentes
const NO = [
  ['no_gratis', ['cuánto cuesta inscribirse', 'es gratis inscribirse', 'es gratis competir', 'hay que pagar para competir', 'cuánto cobran por evento']],
  ['no_nombre', ['cómo cambio mi nombre', 'cambiar mi nombre', 'cambiar el nombre de mi tarjeta', 'mi nombre está mal', 'mi nombre está mal escrito', 'cómo cambio mi apodo', 'cambiar mi país', 'cómo cambio mi país']],
  ['no_t2', ['cuándo empieza la t2', 'cuándo empieza la próxima temporada', 'cuándo empieza la temporada', 'qué viene en la próxima temporada', 'when does the next season start']],
  ['no_quien', ['quién creó la liga', 'quién es el dueño', 'quién hizo la página', 'quién es dlx', 'quién ganó', 'quién ganó ayer', 'quién ganó el último evento', 'quién ganó el evento del servidor', 'quién ganó la copa', 'quién ganó la guerra', 'cuándo nació la liga', 'who won', 'quién es el dueño del servidor']],
  ['no_dinero', ['pagan dinero por ganar', 'hay premio en dinero', 'cuánto dinero pagan', 'pagan con dinero', 'regalan nitro', 'premios en dinero', 'cambiar puntos por dinero']],
  ['no_edad', ['qué edad hay que tener', 'edad mínima', 'puedo entrar siendo menor']],
  ['no_reglas', ['cuáles son las reglas', 'reglas del evento', 'reglas de las batallas', 'cómo votan los jurados', 'qué evalúan los jurados', 'cuánto dura una batalla', 'cuántos minutos son', 'cuántas entradas son', 'qué es una réplica', 'puedo usar letra escrita', 'puedo insultar', 'necesito micrófono para competir']],
  ['no_error', ['perdí y me pusieron mal', 'el resultado está mal', 'me pusieron mal el resultado', 'está mal mi resultado', 'tengo dos perfiles', 'mi perfil está duplicado', 'mi país está mal', 'no carga la página', 'la página no funciona', 'me banearon', 'cómo reporto a alguien', 'reportar un error', 'me falta un evento']],
  ['no_rap', ['cómo mejoro mi freestyle', 'cómo rapeo mejor', 'cómo aprendo a rapear', 'consejos para improvisar', 'cómo improviso', 'dame una rima', 'hazme una rima', 'escribe un rap', 'qué beat uso', 'dónde consigo beats']],
  ['no_eventos', ['cómo organizo un evento', 'cómo hago un evento', 'cómo creo un evento', 'quiero organizar un evento', 'cuándo hay cypher', 'cuántos puntos da participar', 'qué es un cypher', 'qué son los tiers', 'qué es tier 1', 'cuándo es la apertura', 'cuánto dura un evento', 'cuántos cupos hay']],
  ['no_otros', ['cuándo es la red bull', 'quién ganó la fms', 'quién es el campeón de la fms', 'qué hora es', 'cómo está el clima', 'cuánto es dos más dos', 'hay whatsapp', 'tienen grupo de whatsapp', 'cómo instalo la página', 'hay app para el celular', 'cuánta gente hay en la liga', 'cuántos raperos hay', 'qué es un dragón drop', 'qué es un tesoro del dragón', 'qué comandos hay']],
];

export const TEMAS = SI.map(([id, t, ej, r]) => ({ id, t, ej: ej.concat(t), r }));
//: para el motor: los que sabe y los que sabe que no sabe
export const TODOS = TEMAS.concat(NO.map(([id, ej]) => ({ id, ej, nose: true })));
export const POR_ID = Object.fromEntries(TEMAS.map((t) => [t.id, t]));

/** La respuesta de un tema, lista para dibujar: `{t, x, y, filas, lista, pares, chips, gente, b, b2, guia, de}` o `null` */
export function responder(id, liga, sv) {
  const T = POR_ID[id];
  if (!T) return null;
  let r = null;
  try { r = T.r(liga, sv); } catch (e) { r = null; }
  return r && r.x ? { id, t: T.t, ...r } : null;
}

/**
 * Lo que ULAYA entiende de una pregunta: `{tipo, ids, sv, per}` (ver `buscar()`). Si nombra a un rapero y no hay un tema
 * claro, `per` es su fila: no se sabe contestar, pero su perfil está («¿cuántos puntos tiene Konan?»)
 */
export function entender(ix, texto, liga) {
  const { sv, q } = conServidor(texto, liga);
  const r = buscar(ix, q);
  const per = r.tipo === 'si' ? null : rapero(texto, liga);
  return { ...r, ...(per ? { tipo: 'no', ids: [] } : null), sv, per };
}

/**
 * El servidor que nombra la pregunta («cuándo hay evento en FFA») y la pregunta con «servidor» en su lugar, que es como lo
 * dicen los ejemplos: así el nombre de un servidor no cuenta como una palabra desconocida
 */
export function conServidor(texto, liga) {
  const { s: x, q } = servidorEn(texto, liga && liga.d && liga.d.svs);
  return { sv: x ? x.sv : '', q };
}

/** Un rapero nombrado en la pregunta (su nombre entero) */
export const rapero = (texto, liga) => raperosEn(texto, liga && liga.d && liga.d.tabla, 1)[0] || null;

/** «¿Cuántos puntos tiene Fulano?»: sus números, de los que la página ya tiene. `null` si pide otra cosa */
export function dePersona(texto, f, liga) {
  // con dos nombrados es una comparación: no la contesta un solo perfil
  if (raperosEn(texto, liga.d.tabla, 2).length > 1) return null;
  const ids = quePide(texto, f);
  const L = ids && hechos(f, { sigla: (sv) => liga.sigla(sv) }, ids);
  return L && L.length ? { id: 'persona', t: f.n, datos: L.map(([, k, v]) => [k, v]), b: ['Ver su perfil', '#/r/' + encodeURIComponent(f.k)], de: 'el Ranking' } : null;
}

//: las sugeridas de cada página (la primera parte de su dirección). Sin página en la lista, las del Inicio
const SUG = {
  '': ['verificarse', 'cuando', 'liga', 'tarjeta'], eventos: ['cuando', 'inscribirse', 'avisos', 'primer_evento'], avisos: ['avisos', 'cuando', 'inscribirse'],
  ranking: ['puntos', 'rangos', 'mi_puesto', 'actualiza'], r: ['ovr', 'rangos', 'tarjeta', 'insignias'], tarjetas: ['tarjeta', 'competitiva', 't_pais', 'foto'],
  pase: ['pase', 'pase_nivel', 'premium', 'verificarse'], tienda: ['pdt', 'tienda', 'precio', 'crew_armar'], ligas: ['ligas', 'ovr_liga', 'inscribirse'],
  crews: ['crew', 'crew_armar', 'pdt'], socios: ['servidores', 'sumar_sv', 'multiplicador', 'tu_servidor'], competencias: ['competencias', 'elo', 'inscribirse'],
  publicaciones: ['felicitar', 'premios', 'most_wanted', 'mis_redes'], cuenta: ['verificarse', 'tu_servidor', 'mis_redes', 'borrar'], guia: ['liga', 'puntos', 'verificarse', 'organizar'],
  invitar: ['invitar', 'verificarse', 'pdt'], plazas: ['plazas', 'cuando', 'inscribirse'],
};
export const sugeridas = (pagina) => SUG[String(pagina || '')] || SUG[''];
//: las que tienen lista propia, para que la prueba las revise
export const PAGINAS_SUG = Object.keys(SUG);
