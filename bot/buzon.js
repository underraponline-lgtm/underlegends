// 📬 EL BUZÓN EN HILOS PRIVADOS DE DRA (28/11/2026, paso 9 del plan del sábado). La idea es de Dlx: lo de cada uno —un
// drop para abrir, su tarjeta, su rango, «te retaron»…— llega también a Discord, SIN DM.
//
// LO DECIDIDO, Y POR QUÉ ASÍ:
//   · 🔴 NUNCA POR DM (herramientas/sin_dm.py lo vigila en CI): un HILO PRIVADO (tipo 12, `invitable: false`) en
//     #conversacion de DRA (`CANAL`), donde sólo está esa persona —y los moderadores, que ven todos los hilos—.
//   · UNA SOLA CAMPANA: el buzón NO tiene avisos propios. Lee la `bandeja` del objeto —la misma de la campana de la
//     página (`aBandeja()` / `bandeja()` de bot/avisos.js)—, así un aviso existe una vez y se ve en los dos lados:
//       - lo que ya se vio en la página (`visto = 1`) no sale en Discord;
//       - lo que salió en Discord no vuelve a salir (`buzon_enviado`, con la hora de cada aviso)… salvo que la campana
//         lo vuelva a marcar como NUEVO: `aBandeja()` pisa la misma clave para el paso siguiente (el Nivel 7 del Pase
//         es la fila del Nivel 6), y lo que la página muestra como nuevo el hilo también, en el próximo de las 24 h;
//       - «✔️ Ya lo vi» en el hilo lo marca visto también en la página.
//   · A LO SUMO UN HILO NUEVO POR PERSONA CADA 24 H (`PERSONA_MS`): todo lo que espera va junto, en un solo mensaje.
//   · EL HILO SE BORRA A LAS 48 H (`VIDA_MS`): Discord los deja de mostrar archivados, pero quedan; borrados, no se
//     apilan (hay un tope de 1.000 hilos activos por servidor).
//   · «🔕 No me avises más» en el hilo (`bzn:no`) y en la página (Ajustes → Avisos, por `/avisos/bandeja` con `buzon`):
//     la tabla `buzon_no`, del objeto. Se vuelve con «🔔 Volver a avisarme» (`bzn:si`) o desde la página.
//   · SÓLO MIEMBROS DE DRA CON DISCORD VINCULADO: la bandeja ya es por Discord ID, y se cruza con los miembros que el
//     ciclo le pasa al Pase (`paseDatos().miembros`). Sin esa lista, nadie (no se adivina).
//   · LO CORRE EL CICLO, NO EL VIGÍA (`bot/buzon.py`, paso 2b4b3): el vigía comparte 50 subpedidos por minuto con la
//     lectura de los canales y un hilo cuesta tres pedidos a Discord. Acá sólo se elige y se anota; los pedidos a
//     Discord los hace el ciclo, con su freno de 429. Una ronda por hora (`RONDA_MS`) aunque el ciclo corra cada media,
//     a lo sumo `TOPE_RONDA` hilos por ronda y nunca de noche (`HORAS`, hora del este; el ciclo de madrugada no corre).
//   · 🐉 LOS DROPS SIN ABRIR: no había aviso de la página para eso (sólo el bot después de un comando, `dropsAviso()`),
//     así que el buzón lo agrega A LA BANDEJA (una vez por semana, `bz-drops:<semana>`) y desde ahí sale en los dos
//     lados como cualquier otro: la regla de la campana única.
//
// ⏸️ PARA TODOS, APAGADO HASTA EL OK DE DLX (`ENCENDIDO`).
// 🧪 LA PRUEBA DE HOY (Dlx, 28/11/2026: «solo conmigo por hoy día y por horas, y simulemos como si fuese activo»):
// `PRUEBA` lo prende SÓLO para Dlx hasta las 11:59 PM ET del 28/11 y después se apaga solo, sin desplegar nada. Mientras
// dura no mira el horario (es una prueba: tiene que poder verse a cualquier hora). Para ver cada clase de aviso como le
// llegaría a cualquiera: `python bot/buzon.py --simular` (`simular()`), y `--limpiar-simulacion` para sacarlos.
// ⚠️ Respeta «olvidarme» (`olvidar()`) y `mudarCuenta()` (`mudar()`).
// 🎨🎁 REHECHO EL 28/11/2026 (Dlx: «¿esos mensajes planos tú crees que están bonitos?… botones que funcionen y que den
// algo… en tienda mostrar algunos objetos de la tienda en realidad… y reclama tu drop diario»): el mensaje lleva la
// franja de DRA y una imagen por aviso (bot/buzon_vista.js, imágenes de bot/buzon_img.py) y tres botones que dan algo
// —el drop del día, la vitrina de hoy y tu tarjeta— (bot/buzon_botones.js). La prueba: bot/buzon_prueba.mjs.
import * as V from './vista.js';
import { GUILD_DRA, CANAL_BIENVENIDA } from './verificar_dc.js';
// 🎨🎁 cómo se ve el mensaje del hilo (la franja, la imagen de cada aviso) y los botones que dan algo (28/11/2026)
import * as BV from './buzon_vista.js';
import * as BB from './buzon_botones.js';
// 🎁 la prueba de 14 días del Pase Premium: el hilo la ofrece (Dlx, 07/12/2026). Ver bot/premium_regalos.js
import * as PRG from './premium_regalos.js';

// ═══ ✏️ LO QUE SE PRENDE Y LOS NÚMEROS ═════════════════════════════════════════════════════════════════════════════
// ✅ PRENDIDO PARA TODOS el 28/11/2026 (Dlx: «publica los hilos para todos»), después de la prueba con él solo
export let ENCENDIDO = true;
/** 🧪 Sólo para la prueba (bot/conectar_dra_prueba.mjs): repasar cómo anda apagado, con la prueba de Dlx */
export function _prender(v) { ENCENDIDO = !!v; }
//: con algo adentro (y `ENCENDIDO`), el buzón sólo le escribe a esas cuentas
export const SOLO = [];
//: ⚠️ el ID de Dlx escrito y no importado: avisos.js importa este archivo, y al revés sería un ciclo de imports
//: (la prueba comprueba que es el mismo `DUENO`)
export const DLX = '739338101603696681';
//: 🧪 la prueba: sólo `solo`, hasta `hasta` (11:59:59 PM ET del 28/11/2026, que es hora estándar: UTC−5)
export const PRUEBA = { solo: [DLX], hasta: Date.parse('2026-11-29T04:59:59Z') };
/** Cómo está ahora: `{encendido, solo, prueba}`. La prueba sólo vale mientras `ENCENDIDO` sea `false` */
export function estado(ahora = Date.now()) {
  if (ENCENDIDO) return { encendido: true, solo: SOLO, prueba: false };
  const p = ahora < PRUEBA.hasta && PRUEBA.solo.length > 0;
  return { encendido: p, solo: p ? PRUEBA.solo : [], prueba: p, hasta: PRUEBA.hasta };
}
export const GUILD = GUILD_DRA;
export const CANAL = CANAL_BIENVENIDA;          // 💬˚┊conversacion
export const PERSONA_MS = 24 * 3600 * 1000;      // un hilo nuevo por persona cada 24 h
export const VIDA_MS = 48 * 3600 * 1000;         // y se borra a las 48 h
export const VENTANA_MS = 48 * 3600 * 1000;      // un aviso de la campana de más de 48 h ya no va a Discord
export const RONDA_MS = 55 * 60 * 1000;          // una ronda por hora (el ciclo corre cada media)
export const TOPE_RONDA = 30;                    // hilos nuevos por ronda, sumando todos los servidores
// 🌎 EN EL SERVIDOR DE CADA UNO (Dlx, 07/12/2026: «el sistema de los hilos quizá para todos», a «un solo hilo por
// persona, en su servidor»). Hasta ese día todo iba a DRA y la cola llegó a 407 esperando con 10 por hora.
//   · UN HILO POR PERSONA, CON TODO LO SUYO, EN UN SOLO LUGAR (`lugares()`): su servidor más activo, calculado sólo
//     para esto (no es «Tu servidor» ni sale en la tarjeta), y si no se puede, DRA. Nunca el mismo aviso en dos lugares.
//   · Sólo donde el ciclo dice que se puede (`op.svs`): socio con el bot, con chat general y sin el buzón apagado en su
//     panel (`buzon` de su `cfg:<guild>`). Sin `op.svs`, sólo DRA, como antes.
//   · Si la persona no está en ese servidor (Discord: 10007), el ciclo lo dice (`lejos`) y por `LEJOS_MS` se prueba el
//     siguiente lugar: así no ocupa el primer puesto de la cola cada hora.
export const TOPE_SV = 10;                       // hilos nuevos por ronda en cada servidor
export const VIVOS_SV = 300;                     // hilos vivos a la vez en cada servidor (Discord: 1.000 activos)
export const LEJOS_MS = 14 * 24 * 3600 * 1000;   // «no está en ese servidor»: se prueba el siguiente por 14 días
export const SV_DRA = 'DRA';
export const TOPE_BORRAR = 25;                   // hilos viejos que se borran por ronda
export const VIVOS_MAX = 3000;                   // hilos vivos a la vez, sumando todos (el de cada servidor: `VIVOS_SV`)
export const ITEMS_MAX = BV.ITEMS_MAX;           // avisos por mensaje (el resto: «y N más en la página»)
export const HORAS = [12, 22];                   // de 12 PM a 10 PM, hora del este
export const DROPS_RECORDAR = true;              // 🐉 los drops sin abrir, una vez por semana, a la bandeja
export const NO_PASA = ['aplauso', 'comentario', 'seguidor', 'seguido', 'organiza', 'servidor', 'flojo', 'socio', 'consejo',
  'liga', 'nuevo',
  // ⏰ el de 15 minutos antes (bot/anotado.js) entra al hilo por su cuenta, a la hora justa: acá sería un hilo tarde
  'anotado'];
//: qué avisos de la campana van a Discord y con qué botón. Lo que no está acá, sólo en la página (los aplausos, quién
//: te sigue, los anuncios de los servidores que sigues: no son «para ti», son ruido en un hilo)
export const TIPOS = {
  personal: ['Ver en la página', '🃏'],
  drops: ['Abrir tus drops', '🐉'],
  pase: ['Tu Pase', '🎟️'],
  tienda: ['La Tienda', '🛍️'],
  libre: ['Tu batalla libre', '⚔️'],
  suplente: ['El evento', '📅'],
  calificar: ['Calificar', '⭐'],
  reporte: ['Ver la llave', '🛠️'],
  fondo: ['Tus fondos', '🖼️'],
  pedido: ['Tu pedido', '🙋'],
  ref: ['Invita y gana', '🎁'],
  crew: ['Tu crew', '👥'],
  racha: ['Tu racha', '🔥'],
  tuvideo: ['Tu video', '🎬'],
  // 🙋 te presentaste en •「🙋」preséntate escribiendo (bot/presentate.js `aSuBuzon()`): tu carta, tu drop y tus próximos
  // pasos, que ya no se publican en el canal (Dlx, 28/11/2026: «la gente vea las presentaciones de los demás»)
  presento: ['Tu presentación', '🙋'],
  // 📼 «¿Te acuerdas?» (28/11/2026, bot/regreso.py): una batalla tuya de antes, con su imagen y «Ver la batalla»
  nostalgia: ['Ver la batalla', '📼'],
  // 💼 te aceptaron en un servidor al que te postulaste (bot/postulaciones.js): «Elegir dónde tomo el rol»
  postula: ['Elegir dónde tomo el rol', '🙋'],
  // 📋 lo que te queda de la Directiva, los lunes (bot/directiva.js)
  tareas: ['Mis tareas', '📋'],
  // 🐣 «¿cómo te fue?» después de tu primer evento de nuevos (bot/nuevos.js `pedirOpinion()`): tres botones
  nuevofb: ['Tu evento', '🐣'],
  // 🌐 una pregunta de ULAYA al Staff de la página (bot/staff_web.js): los dos nombres y «No sé»
  staffweb: ['La llave', '🐉'],
  // ✍️ alguien busca una impoescrita y tú escribes seguido (bot/escritas.js `vuelta()`): «Busco escrita»
  escrita: ['Busco escrita', '✍️'],
  // 🎯 te encontramos rival, o alguien busca batalla de voz (bot/busco.js): «Ir a la batalla» (el hilo o el canal)
  busco: ['Ir a la batalla', '🎙️'],
  // 🎯 tu presa de la semana (bot/misiones.py, los lunes): «Tus misiones»
  mision: ['Tus misiones', '🎯'],
  // ⚔️ te piden la revancha o tu crew te reclama (bot/regreso.js `aSuHilo()`, 09/12/2026, Dlx: «que este tipo de cosas
  // aparezcan en tus avisos, hilos privados»): antes salía en el canal de-regreso, a la vista de todos
  llamado: ['Anotarme', '⚔️'],
  // 💰 tu cabeza tiene precio, estás en el Most Wanted, o cazaste a alguien (bot/avisos_personales.py `cabezas()`)
  cabeza: ['Se busca', '💰'],
  // 📍 una plaza que sigues anunció fecha, o tu plaza ya está en el mapa (bot/plazas.js)
  plaza: ['Ver la plaza', '📍'],
  // 🏁 tu resultado de cada evento y 📊 tu semana en la Liga, los lunes (bot/avisos_personales.py; Dlx, 09/12/2026: «el
  // sábado haremos todo»); 🎤 «mañana hay un evento a tu hora», a quien no compite hace tiempo (bot/regreso.js `push()`)
  resultado: ['Ver la llave', '🏁'],
  semana: ['Mi perfil', '📊'],
  tuhora: ['Los eventos', '🎤'],
};
export const HUB = 'https://underlegends.pages.dev';
export const URL_EVENTOS = HUB + '/freestyle-rap/eventos';
export const URL_DROPS = HUB + '/freestyle-rap/?drops=1';   // el mismo de «Ver mis drops» del bot
export const URL_AJUSTES = HUB + '/cuenta/avisos';
export const RAZON = 'Liga Global: buzón';

export const TXT = {
  // (el saludo, el pie y «…y N más» del mensaje del hilo viven en bot/buzon_vista.js desde el 28/11/2026)
  visto: '✔️ Listo: lo marcamos como visto también en la página.',
  no: '🔕 Listo: no te abrimos más hilos. Lo tuyo sigue en la campana de la página.',
  si: '🔔 Listo: te volvemos a avisar acá.',
  ajeno: 'Este hilo es de otra persona.',
  fallo: 'No pude anotarlo: prueba de nuevo en un minuto.',
  // 🙋 «Pedir ayuda» (Dlx, 28/11: «que el bot te diga al organizador si es que no entiende el bot»)
  ayuda: '🙋 Listo: ya le avisé a un organizador. Te escribe acá, en tu hilo.',
  ya_ayuda: '🙋 Ya le avisamos a un organizador hace poco: te escribe acá, en tu hilo.',
  ayuda_staff: (quien, hilo) => '### 🙋 Alguien necesita ayuda con el bot\n<@' + quien + '> no entiende algo de su buzón y pidió '
    + 'un organizador. Toca **Lo atiendo yo** y entras a su hilo privado: <#' + hilo + '>',
  atiendo_hilo: (org, quien) => '👋 <@' + quien + '>, <@' + org + '> es organizador y te va a ayudar: pregúntale lo que no se entienda.',
  atiendo_ok: '✅ Listo: ya estás en su hilo. Ahí te espera.',
  atiendo_no: 'Esto es para los organizadores y el staff de DRA.',
  drops: (n) => n === 1 ? '🐉 Tienes 1 Dragón Drop sin abrir' : '🐉 Tienes ' + n + ' Dragón Drops sin abrir',
  drops_cuerpo: 'Ábrelos en tu Inventario: cada uno trae Puntos de Tienda o un premio.',
  // 🎁 «Reclamar 14 días» de Premium, en el hilo (`bzn:prem`)
  prem: '🎁 ¡Listo! Tienes ' + PRG.PRUEBA_DIAS + ' días de Pase Premium. Tus Tareas dan más XP mientras dure: ' + PRG.URL_PASE,
  usada: '🎁 Ya usaste tu prueba del Pase Premium: es una por cuenta.',
  verificar: '🎁 Primero verifícate en la página y entra a DRA: ahí se reclaman los ' + PRG.PRUEBA_DIAS + ' días.',
  ya_premium: '💎 Ya tienes el Pase Premium.',
  ya_tuviste: '💎 Ya tuviste el Pase Premium esta temporada: la prueba es para quien no lo tuvo.',
  sin_temporada: '🎁 El Pase todavía no arrancó: la prueba se reclama cuando empiece.',
};

const SNOW = /^[0-9]{5,25}$/;
// 🙋 «Pedir ayuda»: el aviso cae en ╏🪽╏chat-staff de DRA y suena el rol 🎯 Organizador; lo atiende quien tenga alguno
// de `ROLES_ATIENDEN` (Organizador, Staff, Admins, Crew UL, el separador de STAFF). Una vez cada 12 h por persona
export const CANAL_AYUDA = '1170905321850540073';
export const ROL_ORGANIZADOR = '1504250873566597303';
export const ROLES_ATIENDEN = [ROL_ORGANIZADOR, '1222421810495098900', '1335780136099774555', '1265090643613712384', '1098666134842122351'];
export const AYUDA_MS = 12 * 3600 * 1000;
const DIA_MS = 24 * 3600 * 1000;
const fila = (o, q, ...p) => o.sql.exec(q, ...p).toArray()[0] || null;
const filas = (o, q, ...p) => o.sql.exec(q, ...p).toArray();
/** La hora del este, de 0 a 23 */
export const horaET = (ahora = Date.now()) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'America/New_York', hour: '2-digit',
  hourCycle: 'h23' }).format(new Date(ahora)));
export const enHorario = (ahora = Date.now()) => { const h = horaET(ahora); return h >= HORAS[0] && h < HORAS[1]; };
/** La semana (lunes) en hora del este, para el recordatorio de los drops */
export function semanaET(ahora = Date.now()) {
  const d = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(ahora));
  const t = Date.parse(d + 'T00:00:00Z');
  const dow = (new Date(t).getUTCDay() + 6) % 7;
  return new Date(t - dow * DIA_MS).toISOString().slice(0, 10);
}
const absoluta = BV.absoluta;

// ═══ las tablas ════════════════════════════════════════════════════════════════════════════════════════════════════
export function buzonTablas(sql) {
  // cada hilo que se abrió: de quién, cuándo, qué avisos llevaba (las claves de la bandeja, para «Ya lo vi») y si ya se
  // borró. `hilo` vacío = reservado y todavía sin confirmar por el ciclo
  sql.exec('CREATE TABLE IF NOT EXISTS buzon_hilo (rid TEXT PRIMARY KEY, quien TEXT NOT NULL, hilo TEXT NOT NULL DEFAULT \'\', ' +
    "t INTEGER NOT NULL, claves TEXT NOT NULL DEFAULT '[]', borrado INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID");
  sql.exec('CREATE INDEX IF NOT EXISTS buzon_hilo_quien ON buzon_hilo (quien, t)');
  sql.exec('CREATE INDEX IF NOT EXISTS buzon_hilo_vivo ON buzon_hilo (borrado, t)');
  sql.exec('CREATE INDEX IF NOT EXISTS buzon_hilo_hilo ON buzon_hilo (hilo)');
  // qué avisos de la bandeja ya salieron en Discord: no vuelven a salir
  sql.exec('CREATE TABLE IF NOT EXISTS buzon_enviado (quien TEXT NOT NULL, clave TEXT NOT NULL, t INTEGER NOT NULL, ' +
    'PRIMARY KEY (quien, clave)) WITHOUT ROWID');
  sql.exec('CREATE INDEX IF NOT EXISTS buzon_enviado_t ON buzon_enviado (t)');
  // 🔕 quien no quiere hilos
  sql.exec('CREATE TABLE IF NOT EXISTS buzon_no (quien TEXT PRIMARY KEY, t INTEGER NOT NULL) WITHOUT ROWID');
  // 🌎 en qué servidor va cada hilo (07/12/2026). Los de antes eran todos de DRA
  try { sql.exec("ALTER TABLE buzon_hilo ADD COLUMN sv TEXT NOT NULL DEFAULT 'DRA'"); } catch (e) { /* ya estaba */ }
  // 🌎 dónde NO está esa persona (Discord dijo 10007 al sumarla): se prueba el lugar siguiente hasta `LEJOS_MS`
  sql.exec('CREATE TABLE IF NOT EXISTS buzon_lejos (quien TEXT NOT NULL, sv TEXT NOT NULL, t INTEGER NOT NULL, ' +
    'PRIMARY KEY (quien, sv)) WITHOUT ROWID');
}

// ═══ el mensaje ════════════════════════════════════════════════════════════════════════════════════════════════════
/** Los botones de link de los avisos, sin repetir el mismo link, más «Próximos eventos»: hasta 5 en una fila.
 *  ⚠️ El hilo ya NO lleva esta fila (28/11/2026, Dlx: el botón de cada aviso va debajo de ese aviso, `BV.accionDe()`):
 *  queda para quien la quiera como resumen */
export function botonesDe(items) {
  const out = [], vistos = new Set();
  for (const it of items) {
    const [txt, emoji] = TIPOS[it.tipo] || TIPOS.personal;
    const url = absoluta(it.url) || (it.tipo === 'drops' ? URL_DROPS : '');
    // ni el mismo link ni el mismo nombre dos veces (dos «Ver en la página» a lugares distintos no dicen cuál es cuál)
    if (!url || vistos.has(url) || vistos.has('t:' + txt)) continue;
    vistos.add(url);
    vistos.add('t:' + txt);
    out.push(V.enlace(txt, url, emoji));
    if (out.length >= 4) break;
  }
  if (!vistos.has(URL_EVENTOS)) out.push(V.enlace('Próximos eventos', URL_EVENTOS, '📅'));
  return out.slice(0, 5);
}

/**
 * El mensaje del hilo: la franja de DRA, los avisos de la campana juntos con su imagen y su hora del este, los tres
 * botones que dan algo (el drop del día, la vitrina, tu tarjeta), los links, «Ya lo vi» y «No me avises más». Sólo suena
 * él. Cómo se ve vive en bot/buzon_vista.js (28/11/2026, Dlx: «¿esos mensajes planos tú crees que están bonitos?»).
 * `ctx`: `{clave, cs}` de esa persona, para poner su carta al lado de los avisos de su tarjeta y su rango, y `{svs, piezas,
 * portadas}` para la imagen de verdad de los demás (`extrasDe()`). Cada aviso lleva SU botón debajo (`BV.accionDe()`).
 */
export function mensajeHilo(quien, items, ctx = {}) {
  return BV.mensajeHilo(quien, items, Object.assign({ g: GUILD }, ctx));
}
/** La carta de un perfil (la de `/card`: la Competitiva si la tiene, si no la Servidor…), de su ficha del objeto; `''` sin carta */
export function cartaDePerfil(o, k, ahora = Date.now()) {
  if (!/^[\p{L}\p{N}-]{1,60}$/u.test(String(k || ''))) return '';
  let g = {};
  try { g = JSON.parse(o.persona('p:' + k) || '{}') || {}; } catch (e) { return ''; }
  const c = ['competitivo', 'servidor', 'temporada', 'pais'].find((x) => (g.cs || []).includes(x));
  return c ? BV.R2 + '/' + encodeURIComponent(k) + '/' + c + '.webp?v=' + BV.diaSello(ahora) : '';
}
/**
 * 🖼️ Lo que hace falta para la imagen de VERDAD de cada aviso (Dlx, 28/11/2026: «que sean dependientes de lo que sea la
 * notificación», y «no que sea un fondo con palabras»), por clave de la bandeja:
 *   `svs`     el servidor del evento (calificar y la llave, de `ev_gente`; el cupo, del anuncio guardado en `avisos`)
 *   `piezas`  la pieza de la Tienda (la de `tnum:`/`tdeseo:`, y las de la colección completada, del catálogo)
 *   `imgs`    la imagen ya resuelta: el afiche del evento del cupo (`posts`), el logo de la crew (`crews`), tu fondo
 *             aprobado (`fondos`), la carta de quien te retó (su clave es la `cara` del aviso) o de quien entró con tu
 *             link (`ref:<qué>:<su cuenta>`)
 * Una lectura por aviso; sin la tabla o sin el dato, ese aviso va sin imagen (y su botón al costado).
 */
export function extrasDe(o, lista, ahora = Date.now()) {
  const svs = {}, piezas = {}, imgs = {};
  let cat = null;
  const https = (u) => (/^https:\/\//.test(String(u || '')) ? String(u) : '');
  for (const x of lista || []) {
    const k = String((x && x.clave) || ''), r = k.replace(/^sim:/, '');
    try {
      if (x.tipo === 'calificar' || x.tipo === 'reporte' || x.tipo === 'resultado') {
        const ev = BV.eventoDe(x);
        const f = ev ? fila(o, 'SELECT sv FROM ev_gente WHERE ev = ?', ev) : null;
        if (f && f.sv) svs[k] = String(f.sv);
      } else if (x.tipo === 'suplente') {
        const id = (r.match(/^sup:(\d{5,25}):/) || [])[1];
        const f = id ? fila(o, 'SELECT cuerpo FROM avisos WHERE id = ?', id) : null;
        const sv = f ? String((JSON.parse(f.cuerpo || '{}') || {}).sv || '') : '';
        if (sv) svs[k] = sv;
        // el afiche del anuncio, si el vigía lo copió a R2 (`copiarAfiche()` de bot/avisos.js)
        const p = id ? fila(o, 'SELECT cuerpo FROM posts WHERE id = ?', id) : null;
        const af = p ? https(((JSON.parse(p.cuerpo || '{}') || {}).vis || {}).img) : '';
        if (af) imgs[k] = af;
      } else if (x.tipo === 'tienda') {
        const m = r.match(/^(?:tnum|tdeseo):([A-Za-z0-9]{1,12})/);
        if (m) piezas[k] = m[1];
        else if (/^tcol:/.test(r)) {
          if (!cat) cat = (o.leer && o.leer('tienda_cat')) || {};
          const c = (cat.colecciones || {})[r.slice(5)];
          if (c) piezas[k] = [c.premio].concat(c.piezas || []).filter(Boolean);
        }
      } else if (x.tipo === 'crew') {
        const id = r.split(':').slice(1).join(':');
        const f = id ? fila(o, 'SELECT logo FROM crews WHERE id = ? OR nombre = ?', id, id) : null;
        if (f && https(f.logo)) imgs[k] = f.logo;
      } else if (x.tipo === 'fondo' && /fondo/i.test(String(x.titulo || '')) && !/no se|quit/i.test(String(x.titulo || ''))) {
        const f = fila(o, "SELECT url FROM fondos WHERE quien = ? AND estado = 'ok'", String(x.quien || ''));
        if (f && https(f.url)) imgs[k] = f.url;
      } else if ((x.tipo === 'libre' || x.tipo === 'llamado') && x.cara) {
        const c = cartaDePerfil(o, String(x.cara), ahora);
        if (c) imgs[k] = c;
      } else if (x.tipo === 'ref') {
        const q = (r.match(/^ref:(?:llego|cuenta|jugo):(\d{5,25})$/) || [])[1];
        const c = q && o.claveDe ? cartaDePerfil(o, o.claveDe(q), ahora) : '';
        if (c) imgs[k] = c;
      }
    } catch (e) { /* sin esa tabla: ese aviso va sin imagen */ }
  }
  return { svs, piezas, imgs };
}
/** Su clave y qué cartas tiene (el `cs` de su ficha), del objeto. Sin perfil, `{ahora}`: los avisos van sin su carta */
function fichaDe(o, quien, ahora) {
  try {
    const clave = (o.claveDe && o.claveDe(quien)) || '';
    if (!clave) return { ahora };
    let g = {};
    try { g = JSON.parse(o.persona('p:' + clave) || '{}') || {}; } catch (e) { g = {}; }
    return { clave, cs: Array.isArray(g.cs) ? g.cs : undefined, ahora };
  } catch (e) { return { ahora }; }
}

/**
 * 🌎 Dónde va el hilo de esa persona, en orden: su servidor MÁS ACTIVO, sólo para este sistema (Dlx, 07/12/2026: «no le
 * pongas que ellos han decidido su servidor… simplemente para este sistema averigua cuál es el servidor más activo»). Lo
 * calcula el ciclo (bot/buzon.py `casas()`: donde compitió más veces, entre los servidores de Discord donde está; sin
 * eventos, DRA si está, si no el primero de los suyos) y llega en `casa`. NO toca «Tu servidor» ni la tarjeta. Después,
 * DRA si es miembro. Sólo los de `svs` (donde se puede) y no los que Discord dijo que no está (`buzon_lejos`).
 */
export function lugares(o, quien, svs, miembros, ahora = Date.now(), casa = {}) {
  const out = [];
  const add = (x) => {
    const sv = String(x || '').toUpperCase();
    if (!sv || out.includes(sv) || !svs.includes(sv)) return;
    const l = fila(o, 'SELECT t FROM buzon_lejos WHERE quien = ? AND sv = ?', quien, sv);
    if (l && ahora - Number(l.t) < LEJOS_MS) return;
    out.push(sv);
  };
  for (const x of (casa && Array.isArray(casa[quien]) ? casa[quien] : [])) add(x);
  if (miembros.has(quien)) add(SV_DRA);
  return out;
}

/** 🎁 Qué le ofrece el hilo del Premium: 'reclamar' (puede, con el botón), 'verificar' (gente nueva) o '' (nada) */
export function premiumDe(o, quien, ahora = Date.now()) {
  try {
    const e = PRG.estado(o, quien, ahora, DLX);
    return e.puede ? 'reclamar' : e.por === 'verificar' ? 'verificar' : '';
  } catch (e) { return ''; }
}
/** El nombre del hilo: sin nombre ni ID (se ve en la lista de hilos de los moderadores) */
export const nombreHilo = (ahora = Date.now()) => '📬 Tus avisos · ' + new Intl.DateTimeFormat('es', { timeZone: 'America/New_York',
  day: 'numeric', month: 'short' }).format(new Date(ahora));

// ═══ la ronda (el ciclo: `/avisos/buzon` con su clave) ═══════════════════════════════════════════════════════════
const miembrosDe = (o) => { try { return o.paseDatos().miembros; } catch (e) { return new Set(); } };
const noQuiere = (o, quien) => !!fila(o, 'SELECT 1 AS x FROM buzon_no WHERE quien = ?', quien);

/**
 * 🐉 Los drops sin abrir, a la bandeja: una vez por semana por persona, a los miembros que no apagaron el buzón y tienen
 * alguno cerrado de hace más de un día. Va a la campana de la página también: es un aviso como cualquier otro.
 */
export function recordarDrops(o, ahora, miembros, solo = SOLO) {
  if (!DROPS_RECORDAR || !miembros.size) return 0;
  const sem = semanaET(ahora);
  const clave = 'bz-drops:' + sem;
  let n = 0;
  for (const r of filas(o, 'SELECT quien, COUNT(*) AS n FROM drops WHERE abierto = 0 AND t < ? GROUP BY quien', ahora - DIA_MS)) {
    const q = String(r.quien);
    if (!miembros.has(q) || (solo.length && !solo.includes(q)) || noQuiere(o, q)) continue;
    if (fila(o, 'SELECT 1 AS x FROM bandeja WHERE quien = ? AND clave = ?', q, clave)) continue;
    o.aBandeja(q, clave, 'drops', TXT.drops(Number(r.n)), TXT.drops_cuerpo, URL_DROPS, '', ahora);
    n++;
  }
  return n;
}

/**
 * 📬 Qué hacer en esta ronda: `{encendido, abrir: [{rid, quien, nombre, msg}], borrar: [{rid, hilo}], canal, guild,
 * razon}`. Lo que se abre queda RESERVADO acá (la fila del hilo sin hilo y sus avisos como enviados) antes de que el
 * ciclo lo pida a Discord: si el ciclo se corta a la mitad, no sale dos veces (se pierde el hilo, no la campana). El
 * ciclo confirma con `hecho()`; lo que falló se suelta y entra en la ronda siguiente.
 * Con `simular`, dice lo mismo sin anotar nada. `encendido`, `solo` y `prueba` salen de `estado()`; la prueba lo pasa.
 * 🔁 UN AVISO QUE LA CAMPANA VOLVIÓ A MARCAR COMO NUEVO SALE OTRA VEZ: `aBandeja()` pisa la misma clave y la vuelve a
 * «nueva» (el Nivel 7 del Pase es la misma fila que el Nivel 6, `pase:<temp>`), y lo que la página muestra como nuevo
 * el hilo también. Lo que no cambió no se repite (`buzon_enviado` guarda la hora de cada aviso que salió).
 */
export function ronda(o, ahora = Date.now(), op = {}) {
  const est = estado(ahora);
  const { simular = false, forzar = false, encendido = est.encendido, solo = est.solo, prueba = est.prueba } = op;
  // 🎬 las portadas de los shorts (`{rid: url}`, las manda el ciclo: bot/buzon.py `portadas()`), para «tu batalla ya tiene video»
  const portadas = op.portadas && typeof op.portadas === 'object' ? op.portadas : {};
  // 🌎 los servidores donde se puede abrir (los manda el ciclo: bot/buzon.py `donde()`); sin la lista, sólo DRA
  const svs = Array.isArray(op.svs) && op.svs.length ? op.svs.map((x) => String(x).toUpperCase()) : [SV_DRA];
  // 🌎 el servidor más activo de cada uno (`{discord_id: [sv, …]}`, del ciclo): sólo para elegir dónde va su hilo
  const casa = op.casa && typeof op.casa === 'object' ? op.casa : {};
  const base = { encendido, prueba, canal: CANAL, guild: GUILD, razon: RAZON, abrir: [], borrar: [] };
  if (!encendido) return base;
  const previa = o.leer('buzon_ronda') || {};
  if (!forzar && !simular && previa.t && ahora - previa.t < RONDA_MS) return Object.assign(base, { espera: true });
  // lo viejo: hilos de más de 48 h (confirmados) se borran; reservas sin confirmar de más de 2 h se sueltan
  base.borrar = filas(o, "SELECT rid, hilo, sv FROM buzon_hilo WHERE borrado = 0 AND hilo != '' AND t < ? ORDER BY t LIMIT ?",
    ahora - VIDA_MS, TOPE_BORRAR);
  if (!simular) {
    o.sql.exec("DELETE FROM buzon_hilo WHERE hilo = '' AND t < ?", ahora - 2 * 3600 * 1000);
    o.sql.exec('DELETE FROM buzon_hilo WHERE borrado = 1 AND t < ?', ahora - 30 * DIA_MS);
    o.sql.exec('DELETE FROM buzon_enviado WHERE t < ?', ahora - 30 * DIA_MS);
  }
  // 🧪 en la prueba no se mira el horario: tiene que poder verse a cualquier hora
  if (!prueba && !forzar && !enHorario(ahora)) return Object.assign(base, { fuera_de_hora: true });
  const miembros = miembrosDe(o);
  // (sin la lista de miembros igual se abre en los otros servidores; en DRA, sólo con ella: `lugares()`)
  if (!miembros.size && svs.length === 1 && svs[0] === SV_DRA) return Object.assign(base, { sin_miembros: true });
  if (!simular) recordarDrops(o, ahora, miembros, solo);
  const vivos = Number((fila(o, 'SELECT COUNT(*) AS n FROM buzon_hilo WHERE borrado = 0') || {}).n) || 0;
  const cupo = Math.max(0, Math.min(TOPE_RONDA, VIVOS_MAX - vivos));
  // 🌎 y el cupo de cada servidor: `TOPE_SV` por ronda, sin pasar `VIVOS_SV` vivos ahí
  const cupoSv = {};
  for (const sv of svs) cupoSv[sv] = TOPE_SV;
  for (const f of filas(o, 'SELECT sv, COUNT(*) AS n FROM buzon_hilo WHERE borrado = 0 GROUP BY sv')) {
    if (f.sv in cupoSv) cupoSv[f.sv] = Math.max(0, Math.min(TOPE_SV, VIVOS_SV - Number(f.n)));
  }
  // los avisos sin ver de la campana, de las últimas 48 h, de los tipos que van, que no salieron todavía
  const tipos = Object.keys(TIPOS);
  const cand = filas(o, 'SELECT b.quien, b.clave, b.t, b.tipo, b.titulo, b.cuerpo, b.url, b.cara FROM bandeja b ' +
    'WHERE b.visto = 0 AND b.t > ? AND b.tipo IN (' + tipos.map(() => '?').join(',') + ') ' +
    'AND NOT EXISTS (SELECT 1 FROM buzon_enviado e WHERE e.quien = b.quien AND e.clave = b.clave AND e.t >= b.t) ORDER BY b.t',
  ahora - VENTANA_MS, ...tipos);
  const por = new Map();
  for (const c of cand) {
    const q = String(c.quien);
    if (!por.has(q)) por.set(q, []);
    por.get(q).push(c);
  }
  const abrir = [], en24 = [];
  for (const [q, items] of por) {
    if (abrir.length >= cupo) break;
    if ((solo.length && !solo.includes(q)) || noQuiere(o, q)) continue;
    const ficha = fichaDe(o, q, ahora);
    // 🌎 su servidor: el primero de sus lugares que todavía tiene cupo en esta ronda (sin ninguno, espera)
    const sv = lugares(o, q, svs, miembros, ahora, casa).find((x) => cupoSv[x] > 0);
    if (!sv) continue;
    const ult = fila(o, 'SELECT MAX(t) AS t FROM buzon_hilo WHERE quien = ?', q);
    if (ult && ult.t && ahora - Number(ult.t) < PERSONA_MS) {
      // la regla de las 24 h: lo suyo espera y va todo junto en el próximo hilo
      if (en24.length < 20) en24.push({ n: items.length, libre: Number(ult.t) + PERSONA_MS });
      continue;
    }
    // lo más nuevo arriba en el mensaje
    const lista = items.slice().sort((a, b) => b.t - a.t);
    // 🧪 un hilo con avisos simulados lleva `sim:` en su rid: `limpiarSimulacion()` lo encuentra y lo borra
    const rid = (lista.some((x) => String(x.clave).startsWith(SIM)) ? SIM : '') + q + ':' + ahora;
    if (!simular) {
      o.sql.exec('INSERT OR REPLACE INTO buzon_hilo (rid, quien, hilo, t, claves, borrado, sv) VALUES (?, ?, \'\', ?, ?, 0, ?)',
        rid, q, ahora, JSON.stringify(lista.map((x) => x.clave)), sv);
      for (const x of lista) o.sql.exec('INSERT OR REPLACE INTO buzon_enviado (quien, clave, t) VALUES (?, ?, ?)', q, x.clave, Number(x.t));
    }
    cupoSv[sv]--;
    abrir.push({ rid, quien: q, sv, nombre: nombreHilo(ahora), msg: mensajeHilo(q, lista, Object.assign(ficha,
      extrasDe(o, lista.slice(0, ITEMS_MAX), ahora), { portadas, sv, premium: premiumDe(o, q, ahora) })), n: lista.length });
  }
  if (!simular) o.guardar('buzon_ronda', { t: ahora, abrir: abrir.length, borrar: base.borrar.length, vivos });
  return Object.assign(base, { abrir, vivos, cupo, esperan: por.size, en24, svs });
}

/**
 * ✅ Lo que hizo el ciclo: `{abiertos: [{rid, hilo}], fallidos: [rid], borrados: [rid]}`. Un fallido suelta su reserva
 * (la fila y sus avisos como enviados): vuelve en la ronda siguiente.
 */
export function hecho(o, d, ahora = Date.now()) {
  let a = 0, f = 0, b = 0;
  for (const x of (d && d.abiertos) || []) {
    if (!x || !SNOW.test(String(x.hilo || ''))) continue;
    a += o.sql.exec("UPDATE buzon_hilo SET hilo = ? WHERE rid = ? AND hilo = ''", String(x.hilo), String(x.rid || '')).rowsWritten || 0;
  }
  // 🌎 no está en ese servidor: se anota antes de soltar la reserva (viene también en `fallidos`)
  for (const x of (d && d.lejos) || []) {
    const h = x && fila(o, "SELECT quien, sv FROM buzon_hilo WHERE rid = ? AND hilo = ''", String(x.rid || x));
    if (h) o.sql.exec('INSERT OR REPLACE INTO buzon_lejos (quien, sv, t) VALUES (?, ?, ?)', h.quien, String(h.sv || SV_DRA), ahora);
  }
  for (const rid of (d && d.fallidos) || []) {
    const h = fila(o, "SELECT quien, claves FROM buzon_hilo WHERE rid = ? AND hilo = ''", String(rid));
    if (!h) continue;
    let ks = [];
    try { ks = JSON.parse(h.claves) || []; } catch (e) { ks = []; }
    for (const k of ks) o.sql.exec('DELETE FROM buzon_enviado WHERE quien = ? AND clave = ?', h.quien, String(k));
    o.sql.exec('DELETE FROM buzon_hilo WHERE rid = ?', String(rid));
    f++;
  }
  for (const rid of (d && d.borrados) || []) {
    b += o.sql.exec('UPDATE buzon_hilo SET borrado = 1 WHERE rid = ?', String(rid)).rowsWritten || 0;
  }
  return { ok: true, abiertos: a, fallidos: f, borrados: b, t: ahora };
}

// ═══ los botones del hilo y el interruptor de la página ════════════════════════════════════════════════════════════
/** `bzn:visto` · `bzn:no` · `bzn:si`, tocado en el hilo `hilo` por `quien`. El hilo tiene que ser suyo */
export function boton(o, d, ahora = Date.now()) {
  const quien = String((d && d.quien) || ''), hilo = String((d && d.hilo) || ''), accion = String((d && d.accion) || '');
  if (!SNOW.test(quien) || !SNOW.test(hilo)) return { error: 'faltan datos' };
  const h = fila(o, 'SELECT quien, claves FROM buzon_hilo WHERE hilo = ?', hilo);
  if (!h) return { error: 'vencido' };
  if (String(h.quien) !== quien) return { error: 'ajeno' };
  if (accion === 'visto') {
    let ks = [];
    try { ks = JSON.parse(h.claves) || []; } catch (e) { ks = []; }
    for (const k of ks) o.sql.exec('UPDATE bandeja SET visto = 1 WHERE quien = ? AND clave = ?', quien, String(k));
    return { ok: true, accion, n: ks.length };
  }
  if (accion === 'no' || accion === 'si') return Object.assign(pagina(o, quien, accion === 'si', ahora), { accion });
  // 🎁 «Reclamar 14 días» de Premium (07/12/2026): de quien es el hilo, una vez por cuenta (bot/premium_regalos.js)
  if (accion === 'prem') {
    const r = PRG.reclamar(o, quien, ahora, DLX);
    return r.ok ? { ok: true, accion } : { error: r.error || 'fallo' };
  }
  if (accion === 'ayuda') {
    o.sql.exec('CREATE TABLE IF NOT EXISTS buzon_ayuda (quien TEXT PRIMARY KEY, t INTEGER)');
    const ya = fila(o, 'SELECT t FROM buzon_ayuda WHERE quien = ?', quien);
    if (ya && ahora - Number(ya.t) < AYUDA_MS) return { error: 'ya_ayuda' };
    o.sql.exec('INSERT OR REPLACE INTO buzon_ayuda (quien, t) VALUES (?, ?)', quien, ahora);
    return { ok: true, accion };
  }
  return { error: 'faltan datos' };
}

/** El interruptor de la página (`/avisos/bandeja` con `buzon: true | false | 'ver'`): `{buzon: {si, encendido}}` */
export function pagina(o, quien, valor, ahora = Date.now()) {
  if (!SNOW.test(String(quien || ''))) return { error: 'faltan datos' };
  if (valor === false) o.sql.exec('INSERT OR REPLACE INTO buzon_no (quien, t) VALUES (?, ?)', String(quien), ahora);
  else if (valor === true) o.sql.exec('DELETE FROM buzon_no WHERE quien = ?', String(quien));
  // `encendido`: para ESTA persona (en la prueba, sólo para Dlx)
  const est = estado(ahora);
  const para = est.encendido && (!est.solo.length || est.solo.includes(String(quien)));
  return { ok: true, buzon: { si: !noQuiere(o, String(quien)), encendido: para } };
}

// ═══ 🧪 la simulación (Dlx, 28/11/2026: «simulemos como si fuese activo, o sea cada acción que activaría este sistema») ═
//: el prefijo de todo lo simulado: las claves de la bandeja, lo enviado y el rid de su hilo
export const SIM = 'sim:';
export const SIM_TANDA = 5;
/**
 * Un aviso de cada clase que el buzón lleva a Discord, con el texto de verdad de cada uno (copiado de donde nace: el
 * ciclo para la tarjeta y el rango, `paseNivel` para el Pase, `crews.js`, la Tienda…). `[clave, tipo, título, cuerpo,
 * url]`. Sólo existen en la bandeja (clave `sim:…`): no dan XP, ni drops, ni puntos, y no cuentan para nada.
 */
export const SIMULACION = [
  ['tarjeta', 'personal', '🃏 Desbloqueaste tu tarjeta Servidor', 'Pídela con /card en Discord o mírala en la página.', '/freestyle-rap/tarjetas'],
  ['rango', 'personal', '📈 Subiste a rango A', 'Tu letra nueva ya está en tus tarjetas y en el ranking.', '/freestyle-rap/ranking/competitivo'],
  ['drops', 'drops', TXT.drops(3), TXT.drops_cuerpo, URL_DROPS],
  ['pase', 'pase', '🎟️ Nivel 12 del Pase de rapero', '+150 Puntos de Tienda.', '/freestyle-rap/pase'],
  ['libre', 'libre', '⚔️ Te retaron a una batalla libre', 'Míralo en tu Inicio: cuando la jueguen, cada uno dice quién ganó.', '/freestyle-rap/'],
  // 🔘🖼️ las claves y los links tienen la FORMA de los de verdad (`sup:<anuncio>:…`, `cal:<evento>`, `/llave/<n>`,
  // `/videos/<short>`, `tcol:<colección>`): así el botón de cada aviso y su imagen salen como saldrían de verdad
  // (bot/buzon_vista.js `accionDe()` e `imagenDe()`; `extrasDe()` busca el servidor y la pieza en el objeto)
  ['sup:1574235120339132426:dlx', 'suplente', '🪑 Entraste a DESGRACIAS EN TOKYO VOL 30',
    'Se liberó un cupo y pasaste de suplente a titular · toca para ver el anuncio', '/freestyle-rap/eventos'],
  ['cal:512', 'calificar', '⭐ ¿Qué tal estuvo FREESTYLE ESTELAR?', 'Califícalo de 1 a 5 y te llevas un Drop. Tienes 3 días.',
    '/freestyle-rap/llave/512'],
  ['reporte:512', 'reporte', '✅ Corregimos la llave #512', 'Gracias por avisar: ya está como lo reportaste.', '/freestyle-rap/llave/512'],
  ['tv:ul-ch20261127-1', 'tuvideo', '🎬 Tu batalla en FREESTYLE ESTELAR ya tiene video', 'Semifinal · toca para verlo y compartirlo',
    '/freestyle-rap/videos/ul-ch20261127-1'],
  ['tcol:dragon', 'tienda', '🏅 Completaste «Colección Dragón»', 'Te llevas su insignia para tu perfil y su pieza exclusiva, que no se vende.', '#/tienda'],
  ['racha', 'racha', '🔥 ¡7 días seguidos!', '+300 Puntos de Tienda. Sigue así.', '/'],
  ['crew', 'crew', '🎉 Nació Dragones', 'Invita a tu gente desde la página de la crew: ahí tienes sugeridos y un link para compartir.', '#/crews'],
  ['ref', 'ref', '🎁 Bienvenida por invitación', '+500 Puntos de Tienda por entrar a la Liga con un link de invitación.', '/freestyle-rap/tienda'],
  ['fondo', 'fondo', '🖼️ Tu fondo ya se ve', 'Lo aprobamos: ya está en tu perfil.', '/cuenta/fondo'],
  ['pedido', 'pedido', '🙋 Arreglamos lo que pediste', 'Tu país ya está bien en tu perfil y en tus tarjetas.', '/cuenta/algo-mal'],
  // 🙋 te presentaste escribiendo en •「🙋」preséntate (el texto de `avisoBuzon()` de bot/presentate.js, cobrado)
  ['presentate', 'presento', '🙋 Te presentaste en DRA', '¡Gracias! Tu Dragón Drop por presentarte ya es tuyo: ábrelo con el botón.\n'
    + 'Para competir: mira los eventos de hoy de toda la Liga.', '/freestyle-rap/eventos'],
  // 📼 «¿Te acuerdas?» (bot/regreso.py): la clave dice quién la recibe (`:ar` = el que juega, con «Mis revanchas»)
  // 💼 te aceptaron en un servidor al que te postulaste (bot/postulaciones.js `avisoDe()`): «Elegir dónde tomo el rol»
  ['nuevo-fb:512', 'nuevofb', '🐣 ¿Cómo te fue en tu primer evento?', 'Cuéntanos con un toque: nos ayuda a que el próximo sea mejor.', '/freestyle-rap/llave/512'],
  ['swp:1', 'staffweb', '🐉 ULAYA te pregunta algo', 'Oye, ¿me ayudas? No me acuerdo: ¿quién ganó **Nube** vs **Zurdo** en COPA (#512)?', ''],
  ['rg:rev:demo', 'llamado', '⚔️ Molusco te pide la revancha', 'Por LA REDENCION (los octavos, 10 oct). Anótate a un evento y que se vuelvan a cruzar.',
    '/freestyle-rap/eventos'],
  ['yo:cabeza-demo', 'cabeza', '💰 Tu cabeza vale 3.100 Puntos', 'Llevas 5 duelos ganados seguidos: quien te gane se los lleva.', '/freestyle-rap/ranking/mw'],
  ['plz:demo', 'plaza', '📍 Una plaza que sigues anunció fecha', 'Este sábado a las 6 PM. Toca para verla.', '/freestyle-rap/plazas'],
  ['yo:resultado-demo', 'resultado', '🥈 Subcampeón en RED BULL ARGENTINA', 'Sumaste 7.500 puntos · ganaste 3 de 4 duelos. Mira la llave y prepárate para el próximo.', '/freestyle-rap/llave/782'],
  ['yo:semana-demo', 'semana', '📊 Tu semana en la Liga', '3 eventos · 9.000 puntos · ganaste 5 de 7 duelos. Lo mejor: Subcampeón en RED BULL ARGENTINA. Subiste 4 puestos: eres #12 de la Temporada.', '/freestyle-rap/'],
  ['rg:hora-demo', 'tuhora', '🎤 Mañana hay un evento a tu hora', 'DESGRACIAS EN TOKYO · jueves 9 PM ET en FFA. Hace 40 días que no compites: ¿te anotas?', '/freestyle-rap/eventos'],
  ['presa:2026-11-30', 'mision', '🎯 Tu presa de la semana: Zurdo', 'Te ganó un duelo en COPA: es tu revancha. Suele jugar los martes y jueves, en FFA. Quedar por encima de Zurdo en un evento: +600.', 'https://underlegends.pages.dev/freestyle-rap/misiones'],
  ['busco:1', 'busco', '🎙️ Te encontramos rival', 'Contra **Zurdo**, de nivel parecido. Vayan al cypher y batallen.', 'https://discord.com/channels/841017460341604382/1516367700648136814'],
  ['ecr-busca:1', 'escrita', '✍️ Alguien busca una impoescrita', 'Nube quiere batirse escribiendo. Toca «Busco escrita» y el bot los junta.', ''],
  ['tareas:1', 'tareas', '📋 Te quedan 2 cosas de la Directiva', 'Conseguir 2 jurados · Agendar un cypher. Si ya está, toca «Mis tareas» y márcala.', ''],
  ['pos:1', 'postula', '✅ Te aceptaron como Jurado', 'En DRA y FFA. Elige dónde tomas el rol.', ''],
  ['nos:demo:ar', 'nostalgia', '📼 ¿Te acuerdas? Tu batalla en la Liga de freestyle', '30 de septiembre de 2023. Tu rival hace 50 días que no juega: ¿le pides la revancha?', 'https://www.youtube.com/watch?v=nhGPppbr1Eg'],
];

/**
 * 🧪 Mete en la bandeja de `quien` un aviso de cada clase (o de las de `tipos`), un minuto entre uno y otro, como si
 * acabaran de pasar. SÓLO A LAS CUENTAS DE LA PRUEBA (`estado().solo`, o Dlx): a nadie más. Vuelve a «nuevo» si ya
 * estaba, así se puede repetir. `{ok, n, claves}`.
 */
export function simular(o, d, ahora = Date.now()) {
  const quien = String((d && d.quien) || DLX);
  const est = estado(ahora);
  if (quien !== DLX && !est.solo.includes(quien)) return { error: 'solo_prueba' };
  // con el buzón apagado (terminó la prueba), simular sólo dejaría avisos sueltos en la campana
  if (!est.encendido) return { error: 'apagado' };
  const tipos = Array.isArray(d && d.tipos) && d.tipos.length ? d.tipos.map(String) : null;
  // `tanda` 1, 2 o 3: de a cinco, así cada hilo los muestra enteros (un hilo trae hasta `ITEMS_MAX`)
  const n = Number(d && d.tanda) || 0;
  const base = n >= 1 ? SIMULACION.slice((n - 1) * SIM_TANDA, n * SIM_TANDA) : SIMULACION;
  const lista = base.filter(([k, t]) => !tipos || tipos.includes(k) || tipos.includes(t));
  lista.forEach(([k, tipo, titulo, cuerpo, url], i) => o.aBandeja(quien, SIM + k, tipo, titulo, cuerpo, url, '', ahora - (lista.length - i) * 60000));
  return { ok: true, n: lista.length, claves: lista.map((x) => SIM + x[0]), quien };
}

/**
 * 🧹 Saca todo lo simulado: los avisos `sim:` de la bandeja, lo enviado, sus hilos (devuelve los que hay que borrar de
 * Discord: `borrar: [{rid, hilo}]`) y su «No me avises más», si lo tocó en la prueba. Así el reloj de las 24 h vuelve a
 * cero para la próxima. `{ok, avisos, borrar}`.
 */
export function limpiarSimulacion(o, d, ahora = Date.now()) {
  const quien = String((d && d.quien) || DLX);
  const est = estado(ahora);
  if (quien !== DLX && !est.solo.includes(quien)) return { error: 'solo_prueba' };
  const avisos = o.sql.exec("DELETE FROM bandeja WHERE quien = ? AND clave LIKE 'sim:%'", quien).rowsWritten || 0;
  o.sql.exec("DELETE FROM buzon_enviado WHERE quien = ? AND clave LIKE 'sim:%'", quien);
  const hilos = filas(o, "SELECT rid, hilo FROM buzon_hilo WHERE quien = ? AND rid LIKE 'sim:%'", quien);
  o.sql.exec("DELETE FROM buzon_hilo WHERE quien = ? AND rid LIKE 'sim:%'", quien);
  o.sql.exec('DELETE FROM buzon_no WHERE quien = ?', quien);
  return { ok: true, avisos, borrar: hilos.filter((h) => SNOW.test(String(h.hilo || ''))), razon: RAZON };
}

/** Lo que entra por `/buzon` del objeto: `{fase: 'ronda' | 'hecho' | 'boton' | 'simular' | 'limpiar', …}` */
export function objeto(o, d, ahora = Date.now()) {
  const fase = String((d && d.fase) || '');
  if (fase === 'ronda') return ronda(o, ahora, { simular: !!d.simular, forzar: !!d.forzar, portadas: d.portadas, svs: d.svs, casa: d.casa });
  if (fase === 'hecho') return hecho(o, d, ahora);
  if (fase === 'boton') return boton(o, d, ahora);
  if (fase === 'simular') return simular(o, d, ahora);
  if (fase === 'de') return suHilo(o, d, ahora);
  if (fase === 'registrar') return registrar(o, d, ahora);
  if (fase === 'limpiar') return limpiarSimulacion(o, d, ahora);
  if (fase === 'numeros') return numeros(o, ahora, Number(d && d.dias) || 14);
  return { error: 'fase' };
}

/**
 * 📊 CÓMO LE VA AL BUZÓN (Dlx, 12/12/2026: «fijémonos en la cantidad de hilos… ¿está mucha gente clickeando esas cosas o
 * no?»). Sin nombres ni IDs: cuántos hilos por día, a cuánta gente, dónde, cuántos avisos llevaron y cuántos de esos se
 * vieron (en la página o con «Ya lo vi»), quién dijo «No me avises más», y los toques de cada botón del hilo (`clics`,
 * `buzon:<acción>`, que cuenta `botonWorker()` desde el 12/12). ⚠️ Los botones de link (Ver la llave, Mi perfil…) no pasan
 * por el bot: ésos no se pueden contar.
 */
export function numeros(o, ahora = Date.now(), dias = 14) {
  const desde = ahora - dias * DIA_MS;
  const diaDe = (t) => new Date(Number(t) - 5 * 3600e3).toISOString().slice(0, 10);
  const porDia = {};
  for (const f of filas(o, "SELECT t FROM buzon_hilo WHERE hilo != '' AND t >= ?", desde)) {
    const k = diaDe(f.t);
    porDia[k] = (porDia[k] || 0) + 1;
  }
  const gente = Number((fila(o, "SELECT COUNT(DISTINCT quien) AS n FROM buzon_hilo WHERE hilo != '' AND t >= ?", desde) || {}).n) || 0;
  const porSv = {};
  for (const f of filas(o, "SELECT sv, COUNT(*) AS n FROM buzon_hilo WHERE hilo != '' AND t >= ? GROUP BY sv", desde)) porSv[f.sv] = f.n;
  const env = fila(o, 'SELECT COUNT(*) AS n, SUM(CASE WHEN b.visto = 1 THEN 1 ELSE 0 END) AS v FROM buzon_enviado e ' +
    'JOIN bandeja b ON b.quien = e.quien AND b.clave = e.clave WHERE e.t >= ?', desde) || {};
  const porTipo = {};
  for (const f of filas(o, 'SELECT b.tipo AS tipo, COUNT(*) AS n, SUM(CASE WHEN b.visto = 1 THEN 1 ELSE 0 END) AS v FROM buzon_enviado e ' +
    'JOIN bandeja b ON b.quien = e.quien AND b.clave = e.clave WHERE e.t >= ? GROUP BY b.tipo', desde)) porTipo[f.tipo] = [f.n, f.v || 0];
  const no = Number((fila(o, 'SELECT COUNT(*) AS n FROM buzon_no') || {}).n) || 0;
  const noNuevos = Number((fila(o, 'SELECT COUNT(*) AS n FROM buzon_no WHERE t >= ?', desde) || {}).n) || 0;
  try { if (typeof o.clicsVolcar === 'function') o.clicsVolcar(); } catch (e) { /* los del último minuto, en la próxima */ }
  const clics = {};
  try {
    for (const f of filas(o, "SELECT dia, k, n FROM clics WHERE k LIKE 'buzon:%' AND dia >= ?", diaDe(desde))) {
      const a = f.k.slice(6);
      clics[a] = (clics[a] || 0) + f.n;
    }
  } catch (e) { /* sin la tabla, sin clics */ }
  return { ok: true, dias, hilos: Object.values(porDia).reduce((a, b) => a + b, 0), gente, porDia, porSv,
    avisos: Number(env.n) || 0, vistos: Number(env.v) || 0, porTipo, no, noNuevos, clics };
}

// ═══ 👀 el hilo de cada organizador, para «¿Lo leí bien?» (bot/lo_lei_bien.py, 07/12/2026) ═══════════════════════════
// Dlx: «mencioné por el hilo a los organizadores… en vez de cada una de las llaves»: las preguntas de sus llaves van a SU
// hilo del buzón, no a un hilo por llave.
//: un hilo con menos de esto de vida no se usa: se le abre otro (el viejo se borra a las 48 h con su pregunta adentro)
export const SU_HILO_MIN_MS = 6 * 3600 * 1000;
/** `{hilo, sv}` del hilo vivo más nuevo de esa persona (con `SU_HILO_MIN_MS` de vida por delante), o `{hilo: ''}` */
export function suHilo(o, d, ahora = Date.now()) {
  const quien = String((d && d.quien) || '');
  if (!SNOW.test(quien)) return { error: 'faltan datos' };
  const h = fila(o, "SELECT hilo, sv FROM buzon_hilo WHERE quien = ? AND borrado = 0 AND hilo != '' AND t > ? ORDER BY t DESC LIMIT 1",
    quien, ahora - (VIDA_MS - SU_HILO_MIN_MS));
  return h ? { hilo: String(h.hilo), sv: String(h.sv || SV_DRA) } : { hilo: '' };
}
/** El hilo que abrió «¿Lo leí bien?» queda como SU hilo del buzón: cuenta para «uno cada 24 h» y se borra a las 48 h */
export function registrar(o, d, ahora = Date.now()) {
  const quien = String((d && d.quien) || ''), hilo = String((d && d.hilo) || '');
  if (!SNOW.test(quien) || !SNOW.test(hilo)) return { error: 'faltan datos' };
  const sv = /^[A-Z]{2,6}$/.test(String((d && d.sv) || '')) ? String(d.sv) : SV_DRA;
  o.sql.exec("INSERT OR IGNORE INTO buzon_hilo (rid, quien, hilo, t, claves, borrado, sv) VALUES (?, ?, ?, ?, '[]', 0, ?)",
    'llb:' + quien + ':' + ahora, quien, hilo, ahora, sv);
  return { ok: true };
}

// ═══ «olvidarme» y mudar la cuenta ═════════════════════════════════════════════════════════════════════════════════
/** 🗑️ Lo suyo se va; sus hilos vivos quedan sin su ID y vencidos, así la ronda siguiente los borra de Discord */
export function olvidar(o, quien) {
  quien = String(quien || '');
  if (!SNOW.test(quien)) return;
  o.sql.exec('DELETE FROM buzon_enviado WHERE quien = ?', quien);
  o.sql.exec('DELETE FROM buzon_no WHERE quien = ?', quien);
  try { o.sql.exec('DELETE FROM buzon_ayuda WHERE quien = ?', quien); } catch (e) { /* sin la tabla: nace con el primer «ayuda» */ }
  o.sql.exec("DELETE FROM buzon_hilo WHERE quien = ? AND (hilo = '' OR borrado = 1)", quien);
  o.sql.exec("UPDATE buzon_hilo SET quien = 'borrado', claves = '[]', t = 0 WHERE quien = ?", quien);
}

/** 🔀 Para `mudarCuenta()`: lo de la vieja pasa a la nueva (si choca, queda lo de la nueva) */
export function mudar(o, viejo, nuevo) {
  viejo = String(viejo || ''); nuevo = String(nuevo || '');
  if (!SNOW.test(viejo) || !SNOW.test(nuevo) || viejo === nuevo) return;
  for (const t of ['buzon_enviado', 'buzon_no']) {
    o.sql.exec(`UPDATE OR IGNORE ${t} SET quien = ? WHERE quien = ?`, nuevo, viejo);
    o.sql.exec(`DELETE FROM ${t} WHERE quien = ?`, viejo);
  }
  o.sql.exec('UPDATE buzon_hilo SET quien = ? WHERE quien = ?', nuevo, viejo);
}

// ═══ el Worker ═════════════════════════════════════════════════════════════════════════════════════════════════════
const alObjeto = (env, cuerpo) => env.AVISOS.get(env.AVISOS.idFromName('liga')).fetch('https://avisos/buzon', {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo || {}),
}).then((r) => r.json()).catch(() => ({ error: 'red' }));
const responder = (tipo, data) => new Response(JSON.stringify(data === undefined ? { type: tipo } : { type: tipo, data }),
  { headers: { 'content-type': 'application/json' } });

/**
 * El botón `bzn:<accion>` de un hilo del buzón. El objeto puede estar dormido y Discord corta a los 3 s: «ya va» sin
 * mensaje nuevo (tipo 6, como «Lo recibo yo» del recibidor) y después la respuesta aparte, que ve sólo quien tocó. Con
 * «No me avises más», el botón para volver y el link a los ajustes de la página.
 */
/** 🙋 El aviso a los organizadores en ╏🪽╏chat-staff: suena SÓLO el rol Organizador, sin nombrar a nadie más */
export async function avisarAyuda(env, quien, hilo, pedir = fetch) {
  const m = { flags: V.V2, allowed_mentions: { roles: [ROL_ORGANIZADOR], users: [] }, components: [
    V.T('<@&' + ROL_ORGANIZADOR + '>'),
    V.caja(V.COLOR.mag, [V.T(TXT.ayuda_staff(quien, hilo))]),
    V.fila(V.boton('Lo atiendo yo', 'bzn:atiendo:' + hilo + ':' + quien, 3, { emoji: { name: '✋' } })),
  ] };
  return pedir('https://discord.com/api/v10/channels/' + CANAL_AYUDA + '/messages', {
    method: 'POST', headers: { authorization: 'Bot ' + env.DISCORD_TOKEN, 'content-type': 'application/json' },
    body: JSON.stringify(m) }).then((r) => r.ok).catch(() => false);
}

/** 🙋 «Lo atiendo yo»: sólo organizadores/staff; entra al hilo, le avisa a la persona y el botón queda gastado */
export function atiendo(i, env, ctx, org, pedir = fetch) {
  const partes = String((i.data && i.data.custom_id) || '').split(':');
  const hilo = partes[2], quien = partes[3];
  const roles = (i.member && i.member.roles) || [];
  if (!roles.some((r) => ROLES_ATIENDEN.includes(String(r)))) return responder(4, { content: TXT.atiendo_no, flags: 64 });
  if (!SNOW.test(String(hilo || '')) || !SNOW.test(String(quien || ''))) return responder(4, { content: TXT.fallo, flags: 64 });
  const H = { authorization: 'Bot ' + env.DISCORD_TOKEN, 'content-type': 'application/json' };
  const API = 'https://discord.com/api/v10';
  const seguir = (async () => {
    const a = await pedir(API + '/channels/' + hilo + '/thread-members/' + org, { method: 'PUT', headers: H }).catch(() => null);
    let txt = TXT.atiendo_ok;
    if (a && a.ok) {
      await pedir(API + '/channels/' + hilo + '/messages', { method: 'POST', headers: H, body: JSON.stringify({
        content: TXT.atiendo_hilo(org, quien), allowed_mentions: { users: [String(quien), String(org)] } }) }).catch(() => {});
      // el botón del aviso queda gastado: «✋ Lo atiende <nombre>», deshabilitado (otro no entra al mismo pedido)
      const msg = i.message || {};
      const comps = JSON.parse(JSON.stringify(msg.components || []).split('bzn:atiendo:' + hilo + ':' + quien).join('bzn:atendido'));
      const nombre = (i.member && i.member.user && (i.member.user.global_name || i.member.user.username)) || 'un organizador';
      const gastar = (cs) => { for (const c of cs || []) { if (c.custom_id === 'bzn:atendido') { c.disabled = true; c.label = 'Lo atiende ' + nombre; } gastar(c.components); } };
      gastar(comps);
      if (msg.id && msg.channel_id) await pedir(API + '/channels/' + msg.channel_id + '/messages/' + msg.id, { method: 'PATCH', headers: H,
        body: JSON.stringify({ components: comps, allowed_mentions: { parse: [] } }) }).catch(() => {});
    } else txt = TXT.fallo;
    await pedir(API + '/webhooks/' + i.application_id + '/' + i.token, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify(V.avisoMsg(txt, [])) }).catch(() => {});
  })();
  if (ctx && ctx.waitUntil) ctx.waitUntil(seguir); else seguir.catch(() => {});
  return responder(5, { flags: 64 });
}

export function botonWorker(i, env, ctx, H = {}) {
  // 🎁 los que dan algo (el drop del día, la vitrina, tu tarjeta, bot/buzon_botones.js): de quien toca, sea o no su hilo
  const acc = String(((i.data && i.data.custom_id) || '').split(':')[1] || '');
  // 📊 cada toque se cuenta (`buzon:<acción>` en `clics`, sin quién): para saber si la gente usa el hilo (`numeros()`)
  if (/^[a-z]{1,20}$/.test(acc)) {
    const c = env.AVISOS.get(env.AVISOS.idFromName('liga')).fetch('https://avisos/clics', { method: 'POST',
      headers: { 'content-type': 'application/json' }, body: JSON.stringify({ c: { ['buzon:' + acc]: 1 } }) }).catch(() => null);
    if (ctx && ctx.waitUntil) ctx.waitUntil(c);
  }
  if (BB.ACCIONES.includes(acc)) return BB.botonWorker(i, env, ctx, H);
  const id = (i.member && i.member.user && i.member.user.id) || (i.user && i.user.id) || '';
  const accion = String(((i.data && i.data.custom_id) || '').split(':')[1] || '');
  const hilo = String(i.channel_id || '');
  // 🙋 «Lo atiendo yo» en ╏🪽╏chat-staff (`bzn:atiendo:<hilo>:<quien>`): entra al hilo privado de esa persona
  if (accion === 'atiendo') return atiendo(i, env, ctx, id);
  const seguir = (async () => {
    const j = await alObjeto(env, { fase: 'boton', accion, quien: id, hilo });
    if (j && j.ok && accion === 'ayuda') await avisarAyuda(env, id, hilo);
    const txt = j && j.ok ? TXT[accion] || TXT.fallo : (j && TXT[j.error]) || TXT.fallo;
    const botones = j && j.ok && accion === 'no' ? [V.boton('Volver a avisarme', 'bzn:si', 2, { emoji: { name: '🔔' } }),
      V.enlace('Ajustes de la página', URL_AJUSTES, '⚙️')] : [];
    await fetch(`https://discord.com/api/v10/webhooks/${i.application_id}/${i.token}`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(V.avisoMsg(txt, botones)),
    }).catch(() => {});
  })();
  if (ctx && ctx.waitUntil) ctx.waitUntil(seguir); else seguir.catch(() => {});
  return responder(6);
}
