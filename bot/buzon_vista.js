// 📬🎨 CÓMO SE VE EL BUZÓN DE DRA (28/11/2026). Dlx: «Me gusta lo de buzones, pero falta más edición, visualización,
// imágenes. ¿Esos mensajes planos tú crees que están bonitos? Usa el estilo que usamos para anunciar eventos. El buzón
// debería tener botones que funcionen y que den algo».
//
// 🎀 Y CON LA DECORACIÓN DE DRA (el mismo 28/11, Dlx: «sólo hazlo más bonito; mira cómo este mensaje, donde estoy usando
// emojis, las decoraciones de los mensajes, las líneas»): el título en cuadraditos o `## 📬 __Tu buzón__`, el saludo en
// una cita con el punto blanco y la corona, cada aviso con su punto rosa, y la línea `▬▬▬ 🐉 ▬▬▬` (bot/deco.js).
//
// 🔘 CADA AVISO CON SU BOTÓN Y SU IMAGEN DE VERDAD (Dlx, 28/11: «asegúrate que los botones estén respectivos a las
// notificaciones si hay algo para actuar» y «eso de los logos de la derecha que sean dependientes de lo que sea la
// notificación, no que sea así todo, porque es repetitivo»):
//   · debajo de cada aviso, SU acción (`accionDe()`): «⭐ Ponle nota» (un menú del 1 al 5 que califica ahí mismo, por la
//     misma ruta que la página: `calificar()` del objeto), «▶️ Ver video», «📣 Ver el anuncio», «🛠️ Ver la llave», «🏅 Ver
//     mi colección», «🐉 Abrir mis drops» (`dd:mis`, el de `/drops`), «🎫 Mi Pase» (`pse:pase`, el de #pase-rapero),
//     «🃏 Mi tarjeta» (`bzn:card`)… Ya no hay una fila de links repetidos abajo de todo.
//   · al costado, LA IMAGEN DE ESO (`imagenDe()`): tu carta en los de tu tarjeta y tu rango, el GIF del Drop, la portada
//     del short o la miniatura de YouTube de tu batalla, el afiche del evento o el logo de su servidor (calificar, cupo,
//     llave), la pieza de la Tienda o la de la colección, la pegatina del premio del Pase, el logo de tu crew, la carta de
//     quien te retó o de quien entró con tu link, tu fondo aprobado. Dlx insistió: «que sean relacionadas a lo que sea la
//     notificación, no que sea un fondo con palabras… es muy repetitivo»: los cuadritos con una palabra («TIENDA»,
//     «NOTA»…) YA NO VAN. Y si no hay nada de eso, el ÍCONO de su clase (Dlx: «si es que algo no tiene un ícono, que sí
//     aparezca eso»): una corona para el rango, un ticket para el cupo, una estrella para calificar, play para el video,
//     la llave del cuadro, la llama de la racha, el escudo de la crew… en el estilo de los íconos del staff de DRA
//     (`herramientas/buzon_iconos.py`, en bot/paginas/discord/buzon/: los sirve Pages).
//   · debajo y AFUERA del recuadro, lo que da algo (el drop del día, la vitrina; «Mi tarjeta» sólo si ningún aviso ya lo
//     trae) y «✔️ Ya lo vi» / «🔕 No me avises más».
// ⚠️ La regla de bot/vista.js es «las filas de botones van afuera del recuadro»; ACÁ NO, a propósito: el botón de cada
// aviso va debajo de ESE aviso (lo pidió Dlx). Lo mide `V.medir(m, {filasAdentro: true})`.
//
// ⚠️ NADA SE DIBUJA POR MENSAJE: las imágenes son las que ya están en R2 o en Pages. Sin una, esa pieza no va: nunca una
// imagen rota.
// ⚠️ ENTRA EN DISCORD POR CONSTRUCCIÓN: cada aviso cuesta hasta 5 componentes (sección, texto, imagen, fila y su botón); si con
// todo pasa de 40 componentes o 4.000 letras, se van sacando avisos del final (quedan «en la campana») hasta que entre.
// ⚠️ Puras: sin estado y sin red. Las usa el objeto (la ronda) y bot/buzon_botones.js.
import * as V from './vista.js';
import * as IMG from './buzon_img.js';
import * as D from './deco.js';
import { urlImg as urlPase } from './pase_dc.js';
// 🎨 los banners de arriba, que cambian según el aviso, el servidor y el día (bot/buzon_banners.py)
import * as BAN from './buzon_banners.js';
// 🎨 los banners propios de DRA (bot/banners_dra.py): acá, el del Drop y el de la Vitrina
import { BANNERS } from './banners_dra.js';

export const R2 = 'https://pub-70d5821d06a8432c9cffd0c102195000.r2.dev';
export const HUB = 'https://underlegends.pages.dev';
//: los GIF del Drop (los de `/drops`: `gifDrop()` de worker.js, `herramientas/gif_drops.py`)
export const DROP_GIF = R2 + '/drops/gif/v2/';
//: cuántos avisos con su botón entran en un mensaje (5 componentes cada uno, de los 40 de Discord)
export const ITEMS_MAX = 5;
//: los botones del buzón (bot/buzon_botones.js): los que dan algo, la nota de un evento y los del hilo
export const ID = { drop: 'bzn:drop', vitrina: 'bzn:vit', tarjeta: 'bzn:card', visto: 'bzn:visto', no: 'bzn:no', nota: 'bzn:nota', ayuda: 'bzn:ayuda',
  prem: 'bzn:prem' };
//: 🎁 la prueba del Premium (bot/premium_regalos.js): adónde lleva «Verificarme» a quien todavía no está en DRA
export const URL_VERIFICAR = 'https://underlegends.pages.dev/cuenta/verificar';
//: los días de la prueba (`PRUEBA_DIAS` de bot/premium_regalos.js: la prueba mira que sean iguales)
export const PRUEBA_DIAS = 14;
//: los logos de los servidores que sirve Pages (`bot/paginas/logos/<sv>.webp`): la prueba mira que sean los de la carpeta
export const LOGOS = ['acad', 'ceu', 'ch', 'chz', 'ddf', 'dds', 'dra', 'dw', 'efa', 'fds', 'ffa', 'ffs', 'frz', 'ftn', 'fvs', 'lkr', 'sgr',
  'sr', 'tfc', 'twr', 'ufluc', 'urbf', 'wof'];
//: las rarezas (las de los Dragón Drops y la Tienda: `RAREZA_NOMBRE` de worker.js, `web/src/tienda_rz.js`) y su color
export const RAREZAS = ['Maqueta', 'Mixtape', 'Vinilo', 'Disco de Oro', 'Micrófono de Oro', 'Disco de Diamante'];
export const RAREZA_COLOR = [0x9AA4B2, 0x29B298, 0x9B5CFF, 0xFF4F93, 0xF5C542, 0xBFF4FF];
//: las notas del 1 al 5 (el menú de «Ponle nota»)
export const NOTAS = ['Flojo', 'Más o menos', 'Bien', 'Muy bueno', 'Buenísimo'];
const SLUG = (t) => String(t || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-')
  .replace(/^-|-$/g, '');
/** La URL del GIF de un Drop (la misma regla que `gifDrop()` de worker.js: lo prueba conectar_dra_prueba.mjs) */
export function gifDrop(anim, estado, r, titulo) {
  return DROP_GIF + anim + (estado === 'titulo' ? '-titulo-' + SLUG(titulo) : '-' + estado + '-' + r) + '.gif';
}

export const TXT = {
  titulo: 'Tu buzón',
  hola: (id, g = V_DRA) => D.punto(D.saludo('¡Hola!') + ' Esto es para ti', { g, emoji: D.e('corona', g) }),
  // 🔔 la línea de afuera de la caja: la única mención del mensaje, la que suena
  ping: (id) => '<@' + id + '> 📬 tienes avisos nuevos',
  cuantos: (n) => '-# ' + (n === 1 ? '1 aviso nuevo' : n + ' avisos nuevos') + ' · lo mismo está en la campana de la página',
  mas: (n) => '…y ' + n + (n === 1 ? ' aviso más' : ' avisos más') + ' en la campana de la página.',
  pie: '-# 🙋 ¿Algo del bot no se entiende? Toca **Pedir ayuda** y te escribe un organizador acá.\n'
    + '-# 🔒 Este hilo es privado: sólo lo ves tú (y los moderadores). Se borra solo en 48 h.',
  // 🌎 fuera de DRA no hay «Pedir ayuda»: el staff que atiende es el de DRA y no puede entrar a un hilo de otro servidor
  pie_fuera: '-# 🔒 Este hilo es privado: sólo lo ves tú (y los moderadores). Se borra solo en 48 h.',
  // 🎁 la prueba del Pase Premium (Dlx, 07/12/2026: «que promocione mucho el pase premium por 14 días al entrar a DRA»)
  prem_si: (d) => '🎁 **__' + d + ' días de Pase Premium, gratis__**\n> Más XP en tus Tareas y los premios de la fila premium del Pase. '
    + 'Es una vez por cuenta: tócalo y ya es tuyo.',
  prem_verificar: (d) => '🎁 **__' + d + ' días de Pase Premium, gratis__**\n> Verifícate en la página y entra a **DRA**, el Discord '
    + 'de la Liga: ahí reclamas tus ' + d + ' días con un toque.',
};
const V_DRA = D.DRA;

// ── la hora del este ────────────────────────────────────────────────────────────────────────────────────────────────
const PARTES_ET = (t) => Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric',
  month: '2-digit', day: '2-digit', hour: 'numeric', minute: '2-digit', hour12: true }).formatToParts(new Date(t))
  .map((p) => [p.type, p.value]));
/** «28/11 · 3:05 PM ET» */
export function fechaET(t) {
  if (!Number.isFinite(Number(t)) || !Number(t)) return '';
  const p = PARTES_ET(Number(t));
  return p.day + '/' + p.month + ' · ' + p.hour + ':' + p.minute + ' ' + String(p.dayPeriod || '').toUpperCase() + ' ET';
}
/** «3:05 PM ET» */
export function horaET(t) {
  const p = PARTES_ET(Number(t));
  return p.hour + ':' + p.minute + ' ' + String(p.dayPeriod || '').toUpperCase() + ' ET';
}
/** `AAAAMMDD` del este: el `?v=` de una carta en el hilo (Discord guarda las imágenes por dirección) */
export const diaSello = (t) => { const p = PARTES_ET(t); return p.year + p.month + p.day; };
/** La próxima medianoche del este después de `t` (cuando sale el próximo drop del día). Con horario de verano o sin él */
export function medianocheET(t = Date.now()) {
  const p = PARTES_ET(t);
  for (const h of [4, 5]) {
    const x = Date.UTC(+p.year, +p.month - 1, +p.day + 1, h);
    const q = PARTES_ET(x);
    if (q.hour === '12' && q.minute === '00' && String(q.dayPeriod).toUpperCase() === 'AM') return x;
  }
  return Date.UTC(+p.year, +p.month - 1, +p.day + 1, 5);
}
/** «en 3 h 20 min» / «en 45 min» */
export function falta(ms) {
  const m = Math.max(1, Math.ceil(ms / 60000));
  return m < 60 ? 'en ' + m + ' min' : 'en ' + Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : '');
}

// ── los links de cada aviso ─────────────────────────────────────────────────────────────────────────────────────────
/** El link de un aviso, entero (los de la bandeja vienen `/freestyle-rap/…` o `#/tienda`); `''` si no es uno */
export const absoluta = (u) => {
  const s = String(u || '');
  if (/^https:\/\//.test(s)) return s;
  if (s.startsWith('/')) return HUB + s;
  // los links viejos `#/tienda`: la página los lleva a su lugar (`limpiar()` del script del principio)
  if (s.startsWith('#/')) return HUB + '/' + s;
  return '';
};
/** El ID de un video de YouTube en un link (watch, youtu.be, shorts, embed); `''` si no es de YouTube */
export function youtubeId(u) {
  const m = String(u || '').match(/(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : '';
}
/** La clave de la bandeja sin el `sim:` de la simulación (así un aviso simulado se ve igual que el de verdad) */
const claveReal = (it) => String((it && it.clave) || '').replace(/^sim:/, '');
/** El número de evento de un aviso de calificar o de la llave: del link (`/llave/512`) o de la clave (`cal:512`) */
export function eventoDe(it) {
  const u = String((it && it.url) || '').match(/\/llave\/(\d{1,7})(?:\b|$)/);
  if (u) return u[1];
  const c = claveReal(it).match(/^cal:(\d{1,7})$/);
  if (c) return c[1];
  const t = String((it && it.titulo) || '').match(/#(\d{1,7})\b/);
  return t ? t[1] : '';
}
/** El short de «tu batalla ya tiene video» (`…/videos/<rid>`) */
const ridDe = (it) => (String((it && it.url) || '').match(/\/(?:videos|reels)\/(ul-[a-z0-9-]{3,60})/) || [])[1] || '';

// ── las imágenes de cada aviso ──────────────────────────────────────────────────────────────────────────────────────
const CARTAS = [['temporada', /temporada/i], ['competitivo', /competitiv/i], ['servidor', /servidor/i], ['pais', /pa[ií]s/i]];
/** Qué carta va al costado de un aviso de tu tarjeta o tu rango: la que nombra, o la que abriría `/card` (la Competitiva
 *  si la tiene, si no la Servidor). `''` si no tiene ninguna */
export function cartaDeAviso(it, cs) {
  const tiene = (c) => !Array.isArray(cs) || cs.includes(c);
  const txt = String((it && it.titulo) || '') + ' ' + String((it && it.cuerpo) || '');
  for (const [c, re] of CARTAS) if (re.test(txt) && tiene(c)) return c;
  if (/rango/i.test(txt) && tiene('competitivo')) return 'competitivo';
  if (!Array.isArray(cs)) return 'servidor';
  return ['competitivo', 'servidor', 'temporada', 'pais'].find((c) => cs.includes(c)) || '';
}
/** El logo del servidor `sv` (el de Pages), o `''` si no hay */
export const logoSv = (sv) => (LOGOS.includes(String(sv || '').toLowerCase()) ? HUB + '/logos/' + String(sv).toLowerCase() + '.webp' : '');
/** La pieza de la Tienda dibujada (`tienda/piezas/<v>/<id>.png`, bot/buzon_img.js), o `''` si no está */
export function piezaImg(id, img = IMG) {
  const P = (img && img.PIEZAS) || {};
  return id && P.base && (P.ids || []).includes(String(id)) ? P.base + encodeURIComponent(String(id)) + '.png' : '';
}
//: 🔣 el ícono de cada clase, cuando no hay una imagen de ESO (herramientas/buzon_iconos.py los dibuja; si se redibujan,
//: se sube `ICONO_V`: Discord guarda las imágenes por dirección). Los drops no: siempre tienen su GIF
export const ICONOS = { personal: 'tarjeta', pase: 'pase', tienda: 'tienda', libre: 'libre', suplente: 'cupo', calificar: 'calificar',
  reporte: 'llave', fondo: 'fondo', pedido: 'pedido', ref: 'regalo', crew: 'crew', racha: 'racha', tuvideo: 'video',
  // 🙋 tu presentación (bot/presentate.js): su imagen es tu carta; sin carta, el de la tarjeta
  presento: 'tarjeta',
  // ⚔️ te piden la revancha o tu crew te reclama (bot/regreso.js); 💰 tu cabeza tiene precio; 📍 una plaza que sigues
  llamado: 'libre', cabeza: 'racha', plaza: 'cupo',
  // 🗳️ una encuesta abierta (bot/sorteos_dc.js `aBandejaEncuestas()`): el ícono del pedido
  encuesta: 'pedido',
  // 🏁 tu resultado (el logo del servidor del evento, si se sabe), 📊 tu semana (tu carta) y 🎤 un evento a tu hora
  resultado: 'llave', semana: 'rango', tuhora: 'cupo' };
export const ICONO_V = '1';
/** El ícono de la clase de un aviso (el del rango, una corona); `''` si la clase no tiene */
export function iconoDe(it) {
  const tipo = String((it && it.tipo) || '');
  const k = tipo === 'personal' && /rango/i.test(String((it && it.titulo) || '')) ? 'rango' : ICONOS[tipo];
  return k ? HUB + '/discord/buzon/' + k + '.png?v=' + ICONO_V : '';
}
/** La pegatina del premio de un aviso que da Puntos o el Premium (las del Pase: bot/pase_dc.js, servidas por Pages) */
function premioImg(it) {
  const txt = String((it && it.titulo) || '') + ' ' + String((it && it.cuerpo) || '');
  if (/premium/i.test(txt)) return urlPase('insignia-premium');
  if (/puntos de tienda/i.test(txt)) return urlPase('pdt');
  return '';
}
/** Tu carta (la que nombra el aviso, o la de `/card`), si tienes: `''` si no */
export function tuCarta(it, ctx = {}) {
  if (!/^[\p{L}\p{N}-]{1,60}$/u.test(String(ctx.clave || ''))) return '';
  const c = cartaDeAviso(it, ctx.cs);
  return c ? R2 + '/' + encodeURIComponent(ctx.clave) + '/' + c + '.webp?v=' + diaSello(ctx.ahora || Date.now()) : '';
}
/**
 * La imagen al costado de un aviso: LA DE ESO (ver arriba), y si no hay, el ícono de su clase (`iconoDe()`). Nunca un
 * cuadrito con una palabra. `''` sólo para una clase sin ícono (al costado va su botón). `ctx`: `{clave, cs, ahora, imgs, svs, piezas, portadas}` —`imgs` (la imagen ya resuelta
 * en el objeto: el logo de la crew, el fondo, la carta de otra persona, el afiche), `svs` y `piezas`, por clave de la
 * bandeja (`extrasDe()` de bot/buzon.js); `portadas`, por short—; `img`: el mapa de bot/buzon_img.js (las piezas)
 */
export function imagenDe(it, ctx = {}, img = IMG) {
  return imagenPropia(it, ctx, img) || iconoDe(it);
}
/** Sólo la imagen de ESO (la carta, el afiche, la pieza…), sin el ícono: `''` si no hay */
export function imagenPropia(it, ctx = {}, img = IMG) {
  const tipo = String((it && it.tipo) || '');
  const k = String((it && it.clave) || '');
  const ya = ((ctx.imgs || {})[k]) || '';
  if (/^https:\/\//.test(ya)) return ya;
  const sv = ((ctx.svs || {})[k]) || '';
  // 🙋 te presentaste: tu carta, la de `/card` (la misma que iba en la respuesta del canal)
  if (tipo === 'presento') return tuCarta(it, ctx);
  // 💰 lo que vale tu cabeza: tu carta (la de quien te pide la revancha llega en `ctx.imgs`, como la de quien te retó)
  if (tipo === 'cabeza' || tipo === 'semana') return tuCarta(it, ctx);
  // 🏁 tu resultado: el logo del servidor donde fue (`extrasDe()` lo busca por la llave), si no tu carta
  if (tipo === 'resultado') return logoSv(sv) || tuCarta(it, ctx);
  if (tipo === 'personal' || (tipo === 'fondo' && /tarjeta|carta/i.test(String(it.titulo || '')))) return tuCarta(it, ctx);
  if (tipo === 'drops') return gifDrop('drop', 'entra', 0);
  if (tipo === 'tuvideo') {
    const yt = youtubeId(it.url);
    return (yt ? 'https://i.ytimg.com/vi/' + yt + '/hqdefault.jpg' : '') || ((ctx.portadas || {})[ridDe(it)]) || logoSv(sv) || tuCarta(it, ctx);
  }
  if (tipo === 'calificar' || tipo === 'suplente' || tipo === 'reporte') return logoSv(sv);
  // 📼 «¿Te acuerdas?» (bot/regreso.py): la portada de la batalla en YouTube; si es de un evento grabado, su cartel fijo
  if (tipo === 'nostalgia') {
    const yt = youtubeId(it.url);
    return yt ? 'https://i.ytimg.com/vi/' + yt + '/hqdefault.jpg' : HUB + '/discord/regreso/nostalgia.png?v=1';
  }
  if (tipo === 'tienda') return [].concat((ctx.piezas || {})[k] || []).map((id) => piezaImg(id, img)).find(Boolean) || premioImg(it);
  if (tipo === 'pase' || tipo === 'racha' || tipo === 'ref') return premioImg(it);
  return '';
}
/** (el nombre de antes: lo usan las pruebas viejas y bot/buzon.js) */
export const miniDe = imagenDe;
// 🎨 el Drop y la Vitrina tienen su banner propio desde el 14/12/2026 (bot/banners_dra.py); el resto, la franja de siempre
const PROPIAS = new Set(['drop', 'vitrina']);
export const franja = (k, img = IMG) => String((img === IMG && PROPIAS.has(k) && BANNERS[k]) || ((img && img.FRANJAS) || {})[k] || '');

// ── 🎨 el banner de arriba (09/12/2026, Dlx: «usar siempre el mismo aburre también») ──────────────────────────────────
/** El tema del banner que pide un aviso (`TEMAS` de bot/buzon_banners.js), o `''` */
export function temaDe(it) {
  const tipo = String((it && it.tipo) || ''), t = String((it && it.titulo) || '');
  if (tipo === 'llamado') return /^rg:crw:/.test(claveReal(it)) ? 'crew' : 'revancha';
  if (tipo === 'cabeza') return /cazaste/i.test(t) ? 'caza' : 'cabeza';
  if (tipo === 'personal') return /tarjeta|rango|carta/i.test(t) ? 'carta' : '';
  return { libre: 'libre', busco: 'busco', nostalgia: 'nostalgia', tuvideo: 'tuvideo', mision: 'mision', plaza: 'plaza', drops: 'drops',
    pase: 'pase', calificar: 'nota', resultado: 'resultado', semana: 'semana', tuhora: 'tuhora' }[tipo] || '';
}
//: los que mandan aunque el hilo traiga otras cosas, del más fuerte al menos; los demás, sólo si todo el hilo es de eso
export const TEMAS_FUERTES = ['revancha', 'crew', 'cabeza', 'caza', 'libre', 'busco', 'tuhora', 'resultado', 'nostalgia', 'tuvideo', 'semana'];
/**
 * El banner del hilo: el de su aviso más fuerte; si no trae ninguno, el de lo que sea todo el hilo; y si es de varias cosas,
 * el de la escena del servidor donde está (`ctx.sv`). Entre las versiones, una distinta cada día para cada persona. `''` si
 * no hay ninguno dibujado (va la franja de siempre).
 */
export function bannerDe(quien, lista, ctx = {}, ban = BAN) {
  const T = (ban && ban.TEMAS) || {}, G = (ban && ban.GENERALES) || {};
  const temas = (lista || []).map(temaDe);
  const fuerte = TEMAS_FUERTES.find((x) => temas.includes(x) && (T[x] || []).length);
  const tema = fuerte || (temas[0] && temas.every((x) => x === temas[0]) ? temas[0] : '');
  const xs = (tema && T[tema]) || G[String(ctx.sv || 'DRA').toLowerCase()] || G.dra || [];
  if (!xs.length) return '';
  let h = 0;
  for (const c of String(quien || '')) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return xs[(h + Math.floor(((ctx.ahora || Date.now()) - 5 * 3600e3) / 86400e3)) % xs.length];
}

// ── la acción de cada aviso ─────────────────────────────────────────────────────────────────────────────────────────
//: lo que dice el botón de link de cada clase (el de «Ver mi colección», «Ver el regalo»… se elige por la clave)
const LINK = {
  personal: ['Ver en la página', '🃏'], busco: ['Ir a la batalla', '🎙️'], mision: ['Tus misiones', '🎯'], tienda: ['La Tienda', '🛍️'], libre: ['Ver el reto', '⚔️'], suplente: ['Ver el anuncio', '📣'],
  reporte: ['Ver la llave', '🛠️'], fondo: ['Mi perfil', '🖼️'], pedido: ['Mi perfil', '🙋'], ref: ['Invita y gana', '🎁'],
  cabeza: ['Se busca', '💰'], plaza: ['Ver la plaza', '📍'], resultado: ['Ver la llave', '🏁'], semana: ['Mi perfil', '📊'],
  crew: ['Mi crew', '👥'], racha: ['Mi racha', '🔥'], tuvideo: ['Ver video', '▶️'], pase: ['Mi Pase', '🎫'],
};
/** El menú «⭐ Ponle nota» de un evento: 1 a 5, y califica ahí mismo (`bzn:nota:<ev>`, bot/buzon_botones.js) */
export const menuNota = (ev) => ({ type: 3, custom_id: ID.nota + ':' + ev, placeholder: '⭐ Ponle nota a este evento (1 a 5)',
  min_values: 1, max_values: 1, options: NOTAS.map((n, i) => ({ label: (i + 1) + ' · ' + n, value: String(i + 1),
    emoji: { name: '⭐' }, description: '★'.repeat(i + 1) + '☆'.repeat(4 - i) })) });
/**
 * El botón (o el menú) de UN aviso, o `null` si no hay nada que hacer con él. Los que se contestan en Discord van por su
 * botón de siempre (la carta, los drops, el Pase, la nota); los demás, un link a ESO (el anuncio, el video, la llave).
 */
export function accionDe(it) {
  const tipo = String((it && it.tipo) || '');
  const k = claveReal(it);
  // 🙋 tu presentación: sin verificarte, «Verificarme» (el drop te espera); verificado, «Abrir mi drop» (el `dd:` de
  // siempre: con dueño si el aviso dice de quién es, si no tus drops)
  if (tipo === 'presento') {
    if (/verif[ií]cate/i.test(String(it.cuerpo || ''))) return V.enlace('Verificarme', V.URL_VINCULAR, '🔗');
    const q = String((it && it.quien) || '');
    return V.boton('Abrir mi drop', /^\d{15,22}$/.test(q) ? 'dd:drop:x:' + q : 'dd:mis', 3, { emoji: { name: '🎁' } });
  }
  if (tipo === 'personal' && /tarjeta|rango|carta/i.test(String(it.titulo || '') + ' ' + String(it.cuerpo || ''))) {
    return V.boton('Mi tarjeta', ID.tarjeta, 2, { emoji: { name: '🃏' } });
  }
  if (tipo === 'drops') return V.boton('Abrir mis drops', 'dd:mis', 2, { emoji: { name: '🐉' } });
  // ⚔️ te piden la revancha, o tu crew te reclama (bot/regreso.js): anotarte a una competencia, y lo que hay hoy
  if (tipo === 'llamado') {
    return [V.boton('Anotarme', 'evn:v-comp', 3, { emoji: { name: '⚔️' } }), V.enlace('Los eventos de hoy', HUB + '/freestyle-rap/eventos', '📅')];
  }
  // 🎤 mañana hay un evento a tu hora (bot/regreso.js): anotarte, y el calendario
  if (tipo === 'tuhora') {
    return [V.boton('Anotarme', 'evn:v-comp', 3, { emoji: { name: '⚔️' } }), V.enlace('Los eventos', HUB + '/freestyle-rap/eventos', '📅')];
  }
  // 🌐 una pregunta de ULAYA al Staff de la página (bot/staff_web.js): los dos nombres salen del texto, y «No sé»
  if (tipo === 'staffweb') {
    const id = (k.match(/^swp:([0-9]{1,9})$/) || [])[1];
    const m = String(it.cuerpo || '').match(/\*\*(.+?)\*\* vs \*\*(.+?)\*\*/);
    return id && m ? [V.boton(m[1].slice(0, 70), 'sw:' + id + ':0', 2), V.boton(m[2].slice(0, 70), 'sw:' + id + ':1', 2),
      V.boton('No sé', 'sw:' + id + ':9', 2, { emoji: { name: '🤷' } })] : null;
  }
  // 🐣 «¿cómo te fue?» (bot/nuevos.js): 😃 · 😐 · 😞, con la llave en la clave (`nuevo-fb:<llave>`)
  if (tipo === 'nuevofb') {
    const ll = (k.match(/^nuevo-fb:([0-9]{1,6})$/) || [])[1];
    return ll ? [3, 2, 1].map((n) => V.boton(['', 'Mal', 'Más o menos', 'Bien'][n], 'evn:fb-' + ll + '-' + n, n === 3 ? 3 : 2,
      { emoji: { name: ['', '😞', '😐', '😃'][n] } })) : null;
  }
  // 💼 tu postulación al staff (bot/postulaciones.js): con alguien que te aceptó, elegir dónde tomas el rol (la clave es `pos:<id>`)
  if (tipo === 'postula') {
    const pid = (k.match(/^pos:(\d{1,12})$/) || [])[1];
    return pid && /aceptaron/i.test(String(it.titulo || '')) ? V.boton('Elegir dónde tomo el rol', 'pos:e:' + pid, 3, { emoji: { name: '🙋' } }) : null;
  }
  // ✍️ alguien busca una impoescrita (bot/escritas.js): entrar a la cola desde el buzón, el mismo botón de la tabla
  if (tipo === 'escrita') return V.boton('Busco escrita', 'ecr:busco', 3, { emoji: { name: '✍️' } });
  // 📋 lo que te queda de la Directiva, los lunes (bot/directiva.js `recordar()`)
  if (tipo === 'tareas') return V.boton('Mis tareas', 'dr:mias', 3, { emoji: { name: '📝' } });
  if (tipo === 'pase') return V.boton('Mi Pase', 'pse:pase', 2, { emoji: { name: '🎫' } });
  // 🗳️ una encuesta abierta (Dlx, 15/12/2026: «que sea en tus avisos, y que de esta forma llega a todos»): «Votar» abre las
  // encuestas abiertas con su menú (`enc:ver`, el mismo voto que la página)
  if (tipo === 'encuesta') return [V.boton('Votar', 'enc:ver', 1, { emoji: { name: '🗳️' } }), V.enlace('En la página', HUB + '/freestyle-rap/', '🌐')];
  if (tipo === 'calificar') { const ev = eventoDe(it); return ev ? menuNota(ev) : null; }
  // 📼 «¿Te acuerdas?» (bot/regreso.py): «Ver la batalla» y, según quién la recibe (la clave `nos:<id>:<i|a|ar>`), «Anotarme»
  // al que no juega hace 45 días (el botón del panel De regreso) o «Mis revanchas» al que juega (con la revancha prendida)
  if (tipo === 'nostalgia') {
    const yt = youtubeId(it.url);
    const ver = yt ? 'https://www.youtube.com/watch?v=' + yt : absoluta(it.url);
    const rol = (k.match(/^nos:[\w-]{1,40}:(i|a|ar)$/) || [])[1] || '';
    const xs = [ver ? V.enlace('Ver la batalla', ver, '▶️') : null,
      rol === 'i' ? V.boton('Anotarme', 'evn:v-comp', 2, { emoji: { name: '⚔️' } })
        : rol === 'ar' ? V.boton('Mis revanchas', 'rg:ver', 2, { emoji: { name: '🔁' } }) : null].filter(Boolean);
    return xs.length ? xs : null;
  }
  const url = tipo === 'tuvideo' && youtubeId(it.url) ? 'https://www.youtube.com/watch?v=' + youtubeId(it.url) : absoluta(it.url);
  if (tipo === 'tienda' && /^tcol:/.test(k)) return V.enlace('Ver mi colección', HUB + '/freestyle-rap/inventario', '🏅');
  if (tipo === 'tienda' && /^tregalo:/.test(k) && url) return V.enlace('Ver el regalo', url, '🎁');
  // un link a la portada sola (`/`, `/freestyle-rap/`) no lleva a nada en particular: sin botón. Salvo el reto de una
  // batalla libre, que se contesta justo ahí (en el Inicio)
  if (!url || (tipo !== 'libre' && /^https:\/\/underlegends\.pages\.dev\/(freestyle-rap\/?)?$/.test(url))) return null;
  const [txt, emoji] = LINK[tipo] || LINK.personal;
  return V.enlace(txt, url, emoji);
}

// ── el mensaje del hilo ─────────────────────────────────────────────────────────────────────────────────────────────
/** La fila de lo que da algo: un solo azul, el drop. Sin «Mi tarjeta» si un aviso ya lo trae (`sinTarjeta`) */
export const filaRegalos = (sinTarjeta = false) => [
  V.boton('Reclama tu drop diario', ID.drop, 1, { emoji: { name: '🎁' } }),
  V.boton('La vitrina de hoy', ID.vitrina, 2, { emoji: { name: '🛍️' } }),
  sinTarjeta ? null : V.boton('Mi tarjeta', ID.tarjeta, 2, { emoji: { name: '🃏' } }),
].filter(Boolean);

//: el emoji de DRA de cada clase, delante del título (en vez del unicode con que nace el aviso). Las que no están (calificar,
//: la Tienda, las invitaciones) se quedan con el suyo: la estrella de DRA es un pentagrama negro y el billete se ve diminuto
export const EMOJI = { personal: 'ul', drops: 'dragon', pase: 'corona', libre: 'vs', suplente: 'anuncio', reporte: 'checkb',
  fondo: 'checkb', pedido: 'checkb', crew: 'usuario', racha: 'fuego', tuvideo: 'mic', nostalgia: 'vs', presento: 'hurra' };
const EMO_INICIO = /^(?:\p{Extended_Pictographic}|\p{Regional_Indicator})(?:\uFE0F|\u200D|\p{Extended_Pictographic}|\p{Emoji_Modifier})*\s*/u;
/** Lo que vale de un cuerpo, en **__negrita subrayada__**: los Puntos, los Drops, «Nivel N», «N de M» */
export const resaltar = (t) => String(t || '').replace(/(\+[\d.]+ Puntos(?: de Tienda)?|un Drop\b|Pase (?:p|P)remium|\b\d+ de \d+\b)/g, (m) => D.fuerte(m));
/**
 * El texto de un aviso, con la decoración de DRA: su emoji de DRA y el título en **__negrita subrayada__**, el cuerpo en
 * una cita (con lo que vale resaltado) y la hora del este chiquita
 */
export function textoAviso(it, g = V_DRA) {
  const tipo = String((it && it.tipo) || '');
  const crudo = String(it.titulo || '').slice(0, 120);
  // con un emoji de DRA para su clase, ése en lugar del suyo; si no, el suyo (y si no trae ninguno, el punto rosa)
  const propio = (crudo.match(EMO_INICIO) || [''])[0].trim();
  const emo = EMOJI[tipo] ? D.e(EMOJI[tipo], g) : propio || D.e('rosa', g);
  const sinEmo = crudo.replace(EMO_INICIO, '') || crudo;
  const linea = String(it.cuerpo || '').split('\n')[0].slice(0, 200);
  const cuando = fechaET(it.t);
  return (emo ? emo + ' ' : '') + D.fuerte(sinEmo) + (linea ? '\n> ' + resaltar(linea) : '') + (cuando ? '\n-# ' + cuando : '');
}

function armar(quien, items, n, ctx, img) {
  const g = ctx.g || V_DRA;
  const lista = items.slice(0, n);
  const ban = bannerDe(quien, lista, ctx) || franja('avisos', img);
  const dentro = [ban ? V.galeria({ media: { url: ban }, description: 'Under Legends · tu buzón' }) : null,
    V.T(D.titulo(TXT.titulo, { g, emoji: '📬' }) + '\n' + TXT.hola(quien, g) + '\n' + TXT.cuantos(items.length) + '\n' + D.linea(g))];
  const acciones = [];
  const usados = new Set();
  for (const it of lista) {
    const foto = imagenDe(it, ctx, img);
    // 🔴 EL MISMO BOTÓN, UNA SOLA VEZ: dos avisos del Pase llevaban los dos «Mi Pase» y Discord rechaza el mensaje entero
    // por el `custom_id` repetido (09/12/2026: 5 de cada 30 hilos no salían nunca). Lo lleva el primero
    const xs = [].concat(accionDe(it) || []).filter((b) => !(b.custom_id && usados.has(b.custom_id)));
    for (const b of xs) if (b.custom_id) usados.add(b.custom_id);
    const a = xs.length > 1 ? xs : xs[0] || null;
    acciones.push(...xs);
    if (foto) {
      // la imagen de ESO al costado, y su botón justo debajo
      dentro.push(V.seccion(textoAviso(it, g), V.mini(foto)));
      if (a) dentro.push(V.fila(a));
    } else if (a && a.type === 2) {
      // sin imagen: su botón al costado (el accesorio de la sección)
      dentro.push(V.seccion(textoAviso(it, g), a));
    } else {
      dentro.push(V.T(textoAviso(it, g)));
      if (a) dentro.push(V.fila(a));
    }
  }
  // 🎁 la prueba del Premium, al final de los avisos: con el botón si puede reclamarla, o el camino si le falta verificarse
  if (ctx.premium === 'reclamar') {
    dentro.push(V.seccion(TXT.prem_si(PRUEBA_DIAS), V.boton('Reclamar ' + PRUEBA_DIAS + ' días', ID.prem, 3, { emoji: { name: '🎁' } })));
  } else if (ctx.premium === 'verificar') {
    dentro.push(V.seccion(TXT.prem_verificar(PRUEBA_DIAS), V.enlace('Verificarme', URL_VERIFICAR, '✅')));
  }
  const enDra = !ctx.sv || ctx.sv === 'DRA';
  dentro.push(V.T((items.length > n ? TXT.mas(items.length - n) + '\n' : '') + D.linea(g) + '\n' + (enDra ? TXT.pie : TXT.pie_fuera)));
  const yaTarjeta = acciones.some((a) => a.custom_id === ID.tarjeta);
  return {
    flags: V.V2,
    // 🔔 la mención va AFUERA de la caja (Dlx, 28/11: «si la mención está dentro del embed, no menciona a la persona»)
    components: [V.T(TXT.ping(quien)), V.caja(V.COLOR.mag, dentro), V.fila(filaRegalos(yaTarjeta)),
      V.fila(...[V.boton('Ya lo vi', ID.visto, 3, { emoji: { name: '✔️' } }), V.boton('No me avises más', ID.no, 2, { emoji: { name: '🔕' } }),
        enDra ? V.boton('Pedir ayuda', ID.ayuda, 2, { emoji: { name: '🙋' } }) : null].filter(Boolean))]
      .filter(Boolean),
    allowed_mentions: { users: [String(quien)] },
  };
}

/**
 * 📬 El mensaje del hilo: los avisos de la campana juntos (lo más nuevo arriba, como los pasa la ronda), cada uno con su
 * imagen y su acción, y los botones que dan algo. `ctx`: `{clave, cs, ahora, svs, piezas, portadas, g}`. Siempre entra
 * en Discord: si no, muestra menos avisos.
 */
export function mensajeHilo(quien, items, ctx = {}, img = IMG) {
  let n = Math.min(items.length, ITEMS_MAX);
  let m = armar(quien, items, n, ctx, img);
  while (n > 1 && V.medir(m, { filasAdentro: true }).problemas.some((p) => /componentes|letras/.test(p))) m = armar(quien, items, --n, ctx, img);
  return m;
}
