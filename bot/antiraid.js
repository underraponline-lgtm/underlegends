// 🛡️ EL ANTI-RAID (Dlx, 18/10/2026, después de que intentaran destruir DDF: «necesitamos que el bot tenga opciones anti
// raid en settings, algo opcional… pero que tenga un comando de setup solo para el propietario del servidor»). Eligió
// las cuatro partes, que AVISE con botones (decide el staff), y que mire también de madrugada.
//
// LO QUE PASÓ EN DDF (leído de su registro de auditoría, 17/10/2026): a las 22:49 ET alguien del staff le puso el rol
// «BOT» a una cuenta común que se hacía pasar por el bot de música Jockie («Jockie Music (Helper)», creada en julio);
// en cinco minutos expulsó a 49 personas y baneó a una, hasta que otro del staff la baneó. Por eso la regla más
// importante de la vigilancia no es contar expulsiones: es **avisar en el momento en que una cuenta que no es un bot
// recibe un rol con permisos de expulsar o banear**.
//
// LAS CUATRO PARTES (todas opcionales; las prende el DUEÑO del servidor con `/antiraid`):
//   1. ESCUDO: reglas de AutoMod que corre DISCORD, al instante y sin costo nuestro: menciones masivas, spam, odio y
//      links de invitación ajenos (las de los servidores de la Liga pasan). Bloquea, aísla y avisa.
//   2. OLEADA: el objeto mira cada minuto cuánta gente tiene el servidor; si entran muchos de golpe, avisa. Y desde el
//      29/11/2026, también cuando el propio Discord detecta un raid o spam por mensaje directo (`incidents_data`).
//   3. STAFF: el objeto lee cada minuto el registro de auditoría: expulsiones, baneos, aislamientos, canales creados o
//      borrados y webhooks en masa, y un rol peligroso para una cuenta que no es un bot. Avisa.
//   4. PÁNICO: pausa las invitaciones y los mensajes directos del servidor (lo trae Discord, hasta 24 h) y pone la
//      verificación al máximo; «abrir» lo deja como estaba.
// ⚠️ NUNCA ACTÚA SOLO: los avisos traen botones («Cerrar el servidor», «Sacarle los roles») y decide el staff.
//   5. 🤖 AUTOMÁTICO, EXPERIMENTAL (Dlx, 18/10/2026: «necesita una opción experimental llamada AUTOMÁTICO, el bot toma
//      decisiones si nadie está»). La única excepción a lo de arriba, y sólo si el dueño la prende: si NADIE toca un
//      botón de un aviso en `ESPERA_AUTO_MS`, el bot hace lo más seguro y reversible (`accionAuto()`): con una oleada
//      cierra el servidor; con un rol peligroso a una cuenta que no es un bot, se lo saca; con expulsiones, baneos o
//      borrados en masa o permisos peligrosos, le saca los roles a quien lo hace —y los guarda para devolverlos con un
//      botón—. Nunca expulsa ni banea, y no toca al dueño. «Alguien respondió» = el aviso ya no tiene todos sus botones.
//      🔴 Desde la pasada del 19/10/2026: un aviso BORRADO o que no se pudo mandar NO cuenta como respondido (borrarlo
//      era la forma de apagar AUTOMÁTICO), los botones no los contesta la cuenta de la que habla el aviso, y no actúa
//      sobre un bot que expulsa en masa (otro anti-raid haciendo su trabajo) ni sobre un rol que dio el dueño.
// ⚠️ NUNCA POR MENSAJE DIRECTO (el bot no manda DMs): al canal que elige el dueño.

import * as V from './vista.js';

export const API = 'https://discord.com/api/v10';
export const AR_BASE = { canal: '', escudo: [], oleada: false, staff: false, cerrado: null, auto: false, por: '',
  // 🧨 el anti-nuke, el anti-bot, la copia y la lista de confianza (29/11/2026): ver `CASTIGOS` y `panel2()`
  castigo: '', antibot: false, confianza: [], copia: false };

// 🤝 DLX TAMBIÉN (Dlx, 20/10/2026, con DDF amenazado de raid: «ponle modo automático. Y pon esto ha sido prendido por el
// socio DLX. El propietario o DLX pueden cambiar esto únicamente. O sea, ÚNICAMENTE SI ES QUE EL BOT TOMA ACCIONES»). El
// panel lo abre y lo cambia el dueño del servidor o Dlx; `por: 'dlx'` dice que AUTOMÁTICO lo prendió él, y entonces lo
// que AUTOMÁTICO hace lleva `NOTA_DLX` (sólo cuando actúa: el aviso que espera al staff no la lleva)
export const DLX = '739338101603696681';
export const NOTA_DLX = '-# 🤖 AUTOMÁTICO lo prendió el socio **Dlx**. Sólo el propietario del servidor o Dlx pueden cambiarlo.';

// 🔐 los permisos, en BigInt (el bitfield pasa de 2^53)
export const P = {
  ADMIN: 8n, EXPULSAR: 2n, BANEAR: 4n, CANALES: 16n, SERVIDOR: 32n, AUDITORIA: 128n, ROLES: 1n << 28n,
  WEBHOOKS: 1n << 29n, AISLAR: 1n << 40n, MENCIONAR: 1n << 17n,
};
//: un rol con alguno de éstos, dado a una cuenta que no es un bot, es lo que pasó en DDF
export const PELIGROSOS = P.ADMIN | P.EXPULSAR | P.BANEAR | P.CANALES | P.SERVIDOR | P.ROLES | P.WEBHOOKS;
// 🎯 LO QUE DE VERDAD DEJA DESTRUIR UN SERVIDOR (29/11/2026, Dlx con dos avisos de FFA: «¿el rol de staff realmente tiene
// esos permisos? fíjate»). No los tenía: «⚙️ ⬌ STAFF» de FFA sólo tiene **Gestionar webhooks** de esta lista, y el aviso
// decía «puede expulsar, banear o administrar» para cualquier rol de `PELIGROSOS`. AUTOMÁTICO le sacó los roles dos veces
// a un staff normal y Dlx se los devolvió dos veces. Un rol dado a una persona avisa sólo con éstos; los webhooks solos, no
// (el spam por webhook lo cuida el aviso de «webhooks en masa»). Y el aviso dice cuáles tiene
export const GRAVES = P.ADMIN | P.EXPULSAR | P.BANEAR | P.CANALES | P.SERVIDOR | P.ROLES;
const NOMBRES_P = [[P.ADMIN, 'administrar'], [P.EXPULSAR, 'expulsar'], [P.BANEAR, 'banear'], [P.CANALES, 'gestionar canales'],
  [P.SERVIDOR, 'gestionar el servidor'], [P.ROLES, 'gestionar roles'], [P.WEBHOOKS, 'gestionar webhooks'], [P.MENCIONAR, 'mencionar a todos']];
/** Los permisos de riesgo de un bitfield, en palabras: «expulsar, banear y gestionar roles». */
export const nombresPermisos = (bits) => NOMBRES_P.filter(([p]) => tieneP(String(bits || '0'), p)).map(([, n]) => n);
const enLista = (xs) => (xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' y ' + xs[xs.length - 1]);
//: cuántas expulsiones o baneos de UNA persona en `VENTANA_MS` son «en masa»; y borrados de canales o roles
export const MASIVO = 5;
export const BORRADOS = 3;
// 🧨 LA PASADA DEL 29/11/2026 (Dlx: «quiero que pruebes el sistema anti raid… y mejóralo»). Tres caminos de un raid que la
// vigilancia no miraba, y uno que mira Discord y nadie leía:
//   · WEBHOOKS en masa: el spam de @everyone por webhook es el clásico, y el escudo no lo frena (AutoMod no mira los
//     mensajes de un webhook). `WEBHOOKS` creados por la misma persona en la ventana
//   · CANALES CREADOS en masa: el «nuke» que llena el servidor de canales basura (sólo se contaban los borrados)
//   · AISLAMIENTOS en masa: un moderador comprometido puede silenciar a todos; sólo se contaban expulsiones y baneos
//   · el RAID QUE DETECTA DISCORD (`incidents_data` del servidor, que ya llegaba en el pedido de la oleada)
export const WEBHOOKS = 3;
export const CREADOS = 5;
//: un bot agregado y el rol que trae (el suyo, «manejado») van juntos en el registro: hasta tantos ms de distancia
export const BOT_ROL_MS = 30 * 1000;
//: el raid que detectó Discord se avisa si es de hace menos de esto (si no, ya pasó)
export const RAID_MS = 15 * 60 * 1000;
export const VENTANA_MS = 3 * 60 * 1000;
//: una oleada: tantas cuentas más en ~3 minutos (o el 2 % del servidor, lo que sea mayor)
export const OLEADA_MIN = 10;
//: lo mismo no se vuelve a avisar en este rato
export const REPETIR_MS = 20 * 60 * 1000;
//: el pánico dura esto si no se abre antes (Discord deja hasta 24 h)
export const PANICO_H = 6;
//: 🤖 AUTOMÁTICO: cuánto espera a que alguien toque un botón del aviso antes de actuar, y hasta cuándo lo sigue
//: intentando si Discord no contesta (después lo deja: ya pasó el momento)
export const ESPERA_AUTO_MS = 2 * 60 * 1000;
export const AUTO_TOPE_MS = 15 * 60 * 1000;
//: los roles que AUTOMÁTICO sacó se guardan esto, para «Devolver los roles»
export const DEVOLVER_MS = 7 * 24 * 3600e3;

//: 📏 cuántos pedidos a Discord van (pasada del 19/10/2026): el plan gratis deja 50 por invocación, y la vuelta del objeto
//: corta en `TOPE_PEDIDOS` y sigue al minuto siguiente desde el servidor donde cortó (ver `antiraidVuelta()`)
export const gasto = { n: 0 };
export const TOPE_PEDIDOS = 30;
//: cuántos webhooks borra de una vez el botón «Borrar sus webhooks» (cada uno es un pedido; quedan para otro toque)
export const HOOKS_MAX = 20;

// ═══ 🧨 EL ANTI-NUKE (29/11/2026). Dlx: «asegúrate que cubra muchas cosas… hay otros servidores que no tienen seguridad o
// conocimiento del tema y que confían en nosotros… activa la opción de anti-bot… la cabra podía quitar roles o banear a los
// administradores que cometan acciones muy peligrosas… cualquiera puede eliminar un canal por accidente, o quizás dos, pero
// ya más es un tema… hacer un backup de canales… quiero que cubramos todo». Lo que hacen Wick y Security Bot, a nuestra
// manera: un LÍMITE por acción en 3 minutos y otro, un poco más alto, en 10 (quien va despacio para no pasar el de 3), un
// CASTIGO al instante que elige el dueño, una LISTA DE CONFIANZA a la que nunca se castiga (sólo se avisa: a ellos también
// les roban la cuenta), el ANTI-BOT y una COPIA de canales y roles para restaurar lo borrado ═══
export const VENTANA_LARGA_MS = 10 * 60 * 1000;
//: los mismos límites, en 10 minutos
export const LENTO = { echa: 8, borra: 4, crea: 8, creaRol: 8, hooks: 4, aisla: 8 };
//: roles de staff que alguien le saca a otros (desarmar al staff antes del ataque) y emojis o stickers borrados, en 10 min
export const QUITA = 3;
export const EMOJIS = 5;
//: el castigo del anti-nuke, de menos a más. '' = sólo avisar (y AUTOMÁTICO como siempre, si está prendido)
export const CASTIGOS = ['', 'roles', 'aislar', 'expulsar', 'banear'];
export const NOMBRE_CASTIGO = { '': 'Sólo avisar', roles: 'Quitarle los roles', aislar: 'Quitarle los roles y aislarlo 7 días',
  expulsar: 'Expulsarlo del servidor', banear: 'Banearlo' };
export const AISLAR_MS = 7 * 24 * 3600e3;
//: lo que el anti-nuke castiga al instante; lo demás (un bot agregado, el nombre del servidor, emojis) avisa
export const NUKE = ['masivo', 'borra', 'crea', 'creaRol', 'webhooks', 'aisla', 'quita', 'sacaBot', 'vanity', 'baja', 'permiso', 'permisoCanal'];
//: cada cuánto se copian los canales y los roles, y cuántos se crean por vuelta al restaurar (cada uno es un pedido)
export const COPIA_MS = 6 * 3600e3;
export const RESTAURA_VUELTA = 8;
export const CONFIANZA_MAX = 25;
//: 🤝 A QUIENES EL ANTI-RAID IGNORA EN TODOS LOS SERVIDORES (Dlx, 12/12/2026: «asegúrate que el bot de antiraid y todo eso
//: ignore a Lil Drako, porque tiene problemas con eso, además que es mi cofundador»). Lo que hacen no cuenta para el
//: anti-nuke ni para AUTOMÁTICO, y para el anti-bot son de confianza: no se castiga, no se avisa y no se deshace nada
//: 🔴 EL ID ESTUVO MAL DEL 12 AL 15/12/2026: decía 1581368130352054345, que no es ninguna cuenta (Discord no la encuentra), y
//: el 15/12 AUTOMÁTICO le sacó los roles a Drako en FFA por crear 5 roles mientras rediseñaba el servidor. Su cuenta es
//: `lil_drakito`, la que figura en los avisos. Verificado con /users/<id> antes de escribirlo
export const IGNORAR = new Set(['1462602972197556237']);
//: cuánto dura una persona aceptada por el staff («Ya lo vimos» en un aviso de rol, «Devolver los roles»)
export const ACEPTADO_MS = 90 * 24 * 3600e3;
//: los botones «Borrar los canales / roles que creó»: hasta cuántos y de hace cuánto
export const LIMPIA_MAX = 20;
export const LIMPIA_MS = 60 * 60 * 1000;

// ═══ 🔎 LA AUDITORÍA DEL 29/11/2026 (Dlx: «tómate tu tiempo y asegúrate de que este sistema funcione… busca bugs y errores
// para evitar problemas y desconfianzas»). Seis revisores, cada hallazgo verificado por otros tres: 45 confirmados. Los
// números de abajo son los que esa pasada necesitó ═══
//: 📏 el techo de pedidos de la vuelta entera (el plan gratis corta en 50 por invocación): cada paso caro mira cuánto queda y,
//: si no alcanza, espera al minuto siguiente. `TOPE_PEDIDOS` decide si se empieza otro servidor; esto, hasta dónde se llega
export const TECHO_VUELTA = 44;
//: una cuenta creada hace menos de esto es «nueva»: banearla o aislarla durante un raid es limpiar, no un nuke
export const CUENTA_NUEVA_MS = 7 * 24 * 3600e3;
//: después de una oleada o de un raid que detectó Discord, durante esto los baneos y aislamientos en masa sólo avisan
export const LIMPIEZA_MS = 30 * 60 * 1000;
//: cuántas páginas del registro (de a 100) se leen por vuelta como mucho: un nuke deja cientos por minuto
export const PAGINAS_REGISTRO = 3;
//: la copia nueva no pisa a la guardada si perdió tantos canales o roles, y además el 20 %
export const COPIA_PERDIDA = 3;
//: cuántas veces se reintenta lo que falló por un error pasajero (429, 5xx, la red)
export const REINTENTOS = 3;
//: ¿un error que se arregla solo? 429 (Discord pide esperar), 5xx, o la red (599: ver `dc()`)
export const pasajero = (st) => st === 429 || Number(st) >= 500;

const dc = async (env, ruta, op = {}) => {
  gasto.n++;
  try {
    return await fetch(API + ruta, {
      ...op,
      headers: {
        authorization: 'Bot ' + env.DISCORD_TOKEN, 'content-type': 'application/json',
        'x-audit-log-reason': encodeURIComponent('Liga Global · anti-raid'), ...(op.headers || {}),
      },
    });
  } catch (e) {
    // 🔴 LA RED QUE SE CAE NO ES UNA EXCEPCIÓN (auditoría del 29/11/2026): tiraba la vuelta entera a mitad de camino —con
    // roles ya sacados y sin guardar para devolverlos—. Ahora es un 599, que todo el código ya sabe tratar como «no anduvo»
    return new Response('{}', { status: 599 });
  }
};

/** Un nombre de Discord dentro de un aviso, sin formato (pasada del 19/10/2026): un nombre visible como «**ADMIN**» o
 *  «[Soporte](https://…)» se dibujaba en negrita o como un link adentro del aviso que lee el staff (con los corchetes
 *  escapados ya no es un link: los paréntesis quedan como están) */
export const sinFormato = (s, max = 60) => String(s || '').slice(0, max).replace(/[\\`*_~|>#[\]<]/g, '\\$&');

/** De quién habla un aviso: ésos no lo pueden contestar (pasada del 19/10/2026). Con el rol de administrar recién puesto,
 *  la cuenta que lo recibió —o quien expulsa en masa— tocaba «Ya lo vimos» y AUTOMÁTICO ya no hacía nada */
export function sujetosDe(r) {
  return [...new Set([r.quien, r.objetivo].filter((x) => /^\d{1,25}$/.test(String(x || ''))).map(String))];
}

/**
 * ¿Quien toca un botón puede hacerle eso a `uid`? (pasada del 19/10/2026) El bot actúa con SUS permisos, así que un admin
 * de abajo le podía sacar los roles —o devolverle los de administrar— a alguien de más arriba que él mismo no alcanza. El
 * dueño siempre; si no, su rol más alto tiene que estar por encima del más alto de esa persona y de los que se le
 * devuelven. `null` si Discord no contestó.
 */
export async function alcanza(env, gid, i, uid, devolver = [], out = {}) {
  const quien = String((i.member && i.member.user && i.member.user.id) || '');
  const rg = await dc(env, `/guilds/${gid}`);
  if (!rg.ok) return null;
  const g = await rg.json().catch(() => ({}));
  out.g = g;
  const dueno = String(g.owner_id || '');
  if (dueno && dueno === quien) return true;
  if (!dueno || dueno === String(uid)) return false;
  const pos = new Map((g.roles || []).map((r) => [String(r.id), Number(r.position) || 0]));
  const tope = (ids) => Math.max(0, ...(ids || []).map((x) => pos.get(String(x)) || 0));
  const rm = await dc(env, `/guilds/${gid}/members/${uid}`);
  // 🔴 SIN LEER SUS ROLES NO SE SABE SI LLEGA (auditoría del 29/11/2026): con un 429 o un 5xx se tomaba como «sin roles» y
  // cualquier admin con un rol alcanzaba a cualquiera. El docstring ya prometía `null`; ahora lo cumple. Un 404 sí es «no está»
  if (!rm.ok && rm.status !== 404) return null;
  const suyos = rm.ok ? (((await rm.json().catch(() => ({}))) || {}).roles || []).map(String) : [];
  out.suyos = rm.ok ? suyos : null;
  return tope((i.member && i.member.roles) || []) > tope([...suyos, ...devolver]);
}

/** El rol más alto de quien toca un botón (el dueño, infinito). Para no borrar roles que esa persona no alcanza. */
const topeDe = (g, i) => {
  const quien = String((i.member && i.member.user && i.member.user.id) || '');
  if (String((g && g.owner_id) || '') === quien) return Infinity;
  const pos = new Map(((g && g.roles) || []).map((r) => [String(r.id), Number(r.position) || 0]));
  return Math.max(0, ...((i.member && i.member.roles) || []).map((x) => pos.get(String(x)) || 0));
};

const tieneP = (bits, p) => { try { return (BigInt(bits || '0') & p) !== 0n; } catch (e) { return false; } };
export const instante = (snowflake) => Number((BigInt(snowflake) >> 22n) + 1420070400000n);

/** ¿Quien toca es el DUEÑO del servidor? Se pregunta a Discord cada vez: el panel es sólo suyo (Dlx). */
export async function esDueno(env, gid, uid) {
  const r = await dc(env, `/guilds/${gid}`);
  if (!r.ok) return null;
  const g = await r.json();
  return String(g.owner_id || '') === String(uid || '');
}

/** ¿Puede abrir y cambiar el panel? El dueño del servidor o Dlx. `null` si Discord no contestó. */
export async function puedeConfigurar(env, gid, uid) {
  if (String(uid || '') === DLX) return true;
  return esDueno(env, gid, uid);
}

/** ¿Puede responder a un aviso? El dueño o un administrador (`member.permissions`, que Discord ya calcula). */
export function puedeResponder(i) {
  return tieneP(i.member && i.member.permissions, P.ADMIN);
}

/** Lo que el bot puede hacer acá, de `app_permissions` de la interacción: qué partes andan y cuáles no. */
export function faltan(appPerms) {
  const f = [];
  if (!tieneP(appPerms, P.ADMIN)) {
    if (!tieneP(appPerms, P.SERVIDOR)) f.push('**Gestionar servidor** (el escudo y el botón de pánico)');
    if (!tieneP(appPerms, P.AUDITORIA)) f.push('**Ver el registro de auditoría** (la vigilancia del staff)');
    if (!tieneP(appPerms, P.ROLES)) f.push('**Gestionar roles** (sacarle los roles a alguien desde un aviso)');
  }
  return f;
}

// ── el panel ─────────────────────────────────────────────────────────────────────────────────────────────────────────
// 🧱 EN V2 DESDE EL 20/11/2026 (el rediseño de los comandos): la franja del anti-raid, una sección por protección con su
// estado y su botón al costado, el canal debajo y afuera. Un solo azul: lo primero apagado que se puede prender. El pánico
// en rojo, que es lo único que se cierra. `notas`: lo que dijo el último botón, al pie
const ON = (x) => (x ? '**prendido**' : 'apagado');
/** El link para darle Administrador al bot en este servidor (el mismo de bot/setup.js `linkAdmin()`) */
export const linkPermisos = (app, gid) => (app && gid ? `https://discord.com/oauth2/authorize?client_id=${app}&permissions=8&integration_type=0` +
  `&scope=bot+applications.commands&guild_id=${gid}&disable_guild_select=true` : '');
export function panel(nombre, cfg, appPerms, notas, link) {
  const c = { ...AR_BASE, ...(cfg || {}) };
  // 🔴 UN CIERRE VENCIDO QUE NO SE PUDO ABRIR SIGUE CERRADO (auditoría del 29/11/2026): el aviso decía «ábranlo con
  // /antiraid» y acá se veía «abierto», sin botón para abrir. Mientras `cerrado` exista, está cerrado
  const cerrado = !!(c.cerrado && c.cerrado.hasta);
  const vencido = cerrado && Date.parse(c.cerrado.hasta || '') <= Date.now();
  const sinCanal = !c.canal;
  const falta = faltan(appPerms);
  // 🔴 (22/11/2026) sin «Gestionar servidor» el escudo y el pánico fallan: no se ofrecen (y el azul va a lo que sí anda)
  const sinServidor = !tieneP(appPerms, P.ADMIN) && !tieneP(appPerms, P.SERVIDOR);
  const prendido = { escudo: !!(c.escudo && c.escudo.length), oleada: !!c.oleada, staff: !!c.staff, auto: !!c.auto };
  const apagado = { escudo: sinServidor && !prendido.escudo, oleada: sinCanal && !c.oleada, staff: sinCanal && !c.staff,
    auto: !c.auto && (sinCanal || !(c.oleada || c.staff)) };
  const azul = ['escudo', 'oleada', 'staff', 'auto'].find((k) => !prendido[k] && !apagado[k]) || '';
  const btn = (k, label, extra = {}) => ({ type: 2, style: k === azul ? 1 : 2, label, custom_id: 'ar:' + k, ...extra });
  const linea = (t, sub, b) => V.seccion(t + '\n-# ' + sub, b);
  const dentro = [
    V.T(`### Anti-raid de ${nombre}\n-# Sólo lo ven y lo cambian **el dueño del servidor y Dlx**. Todo es opcional y, salvo con ` +
      'AUTOMÁTICO, **nunca actúa solo**: los avisos traen botones y decide el staff. Nada va por mensaje directo.' +
      (falta.length ? '\n⚠️ **Al bot le falta:** ' + falta.join(' · ') + '. Sin eso, lo que lo necesita queda apagado.' : '')),
    V.SEP,
    linea(`**1 · Escudo de Discord** · ${ON(prendido.escudo)}`, 'Reglas de AutoMod que corre Discord, **al instante**: menciones ' +
      'masivas (5 o más), spam, insultos de odio y links de invitación a otros servidores (los de la Liga pasan). A quien ' +
      'menciona en masa o pega links lo aísla 10 minutos.', btn('escudo', prendido.escudo ? 'Apagar el escudo' : 'Prender el escudo', { disabled: apagado.escudo })),
    linea(`**2 · Alarma de oleada** · ${ON(prendido.oleada)}`, 'Si entran muchas cuentas de golpe —o el propio Discord detecta ' +
      'un raid o spam por mensaje directo—, avisa con un botón para cerrar el servidor. Mira cada minuto, de día y de noche.',
    btn('oleada', c.oleada ? 'Apagar la alarma' : 'Prender la alarma', { disabled: apagado.oleada })),
    linea(`**3 · Vigilancia del staff** · ${ON(prendido.staff)}`, 'Si alguien expulsa, banea, aísla, crea o borra canales, o crea ' +
      'webhooks en masa —o le da un rol con permisos de banear a una cuenta que **no es un bot**, como pasó en DDF—, avisa con ' +
      'un botón para sacarle los roles. Lee el registro de auditoría cada minuto.', btn('staff', c.staff ? 'Apagar la vigilancia' : 'Prender la vigilancia', { disabled: apagado.staff })),
    linea(`**4 · Botón de pánico** · ${!cerrado ? 'abierto' : vencido ? '⚠️ **cerrado**: pasó la hora y no lo pude abrir'
      : `🚨 **cerrado** hasta <t:${Math.floor(Date.parse(c.cerrado.hasta) / 1000)}:t>`}`,
      `Pausa las invitaciones y los mensajes directos del servidor (hasta ${PANICO_H} h) y pone la verificación al máximo. ` +
      '**Abrir** lo deja como estaba.', cerrado
        ? { type: 2, style: 3, label: 'Abrir el servidor', custom_id: 'ar:abrir' }
        : { type: 2, style: 4, label: 'Cerrar el servidor', custom_id: 'ar:cerrar', disabled: sinServidor }),
    linea(`**5 · AUTOMÁTICO** _(experimental)_ · ${ON(prendido.auto)}${c.auto && c.por === 'dlx' ? ' · lo prendió **Dlx**' : ''}`,
      `Si **nadie responde** un aviso en ${ESPERA_AUTO_MS / 60000} minutos, actúa: con una oleada cierra el servidor; si no, ` +
      'le saca los roles a la cuenta en peligro o a quien hace el daño (se devuelven con un botón). **Nunca expulsa ni banea**.',
    btn('auto', c.auto ? 'Apagar AUTOMÁTICO' : 'Prender AUTOMÁTICO', { disabled: apagado.auto })),
    V.SEP,
    V.T(`**Canal de los avisos** · ${c.canal ? `<#${c.canal}>` : '**elige uno abajo** (sin canal, la 2 y la 3 no pueden avisar)'}` +
      // 📭 (auditoría del 29/11/2026) un canal borrado o sin permiso dejaba al anti-raid ciego sin que nadie se enterara
      (c.canal && c.canalMal ? `\n⚠️ **No puedo escribir ahí** desde <t:${Math.floor((Number(c.canalMal.t) || Date.now()) / 1000)}:R> ` +
        '(lo borraron o me sacaron el permiso): elige otro abajo. Mientras tanto, los avisos no llegan.' : '')),
    notas && notas.length ? V.T(notas.map((x) => '> ' + x).join('\n')) : null,
  ];
  return V.mensaje({ familia: 'antiraid', efimero: true, dentro, filas: [
    { type: 1, components: [{
      type: 8, custom_id: 'ar:canal', placeholder: 'El canal de los avisos (uno que vea el staff)',
      min_values: 0, max_values: 1, channel_types: [0],
    }] },
    falta.length && link ? [V.enlace('Darle los permisos', link)] : [],
    [V.boton('Anti-nuke, anti-bot y copia ▸', 'ar:pag2')],
  ] });
}

// ── la página 2: el anti-nuke, el anti-bot, la copia y la lista de confianza (29/11/2026) ──
export function panel2(nombre, cfg, appPerms, notas, copia) {
  const c = { ...AR_BASE, ...(cfg || {}) };
  const tiene = (p) => tieneP(appPerms, P.ADMIN) || tieneP(appPerms, p);
  const falta = [[P.BANEAR, 'Banear'], [P.EXPULSAR, 'Expulsar miembros'], [P.AISLAR, 'Aislar temporalmente'], [P.ROLES, 'Gestionar roles'],
    [P.CANALES, 'Gestionar canales'], [P.AUDITORIA, 'Ver el registro de auditoría']].filter(([p]) => !tiene(p)).map(([, n]) => '**' + n + '**');
  const sinCanal = !c.canal;
  // 🔴 EL CASTIGO Y EL ANTI-BOT LEEN EL REGISTRO QUE LEE LA VIGILANCIA (auditoría del 29/11/2026): con la vigilancia apagada
  // no hacen nada, y esta página los mostraba prendidos. Apagarla ahora los apaga (`delPanel`), y acá se dice
  const ciego = !c.staff || sinCanal;
  // un solo azul, como en la página 1: lo primero apagado que se puede prender
  const azul = !sinCanal && !c.antibot ? 'antibot' : !c.copia ? 'copia' : '';
  const btn = (k, label, on, extra = {}) => ({ type: 2, style: k === azul ? 1 : 2, label, custom_id: 'ar:' + k, ...extra });
  const linea = (t, sub, b) => V.seccion(t + '\n-# ' + sub, b);
  const conf = (c.confianza || []).map((x) => (x[0] === 'r' ? `<@&${x.slice(1)}>` : `<@${x.slice(1)}>`));
  const restaurando = !!(copia && copia.restaurando);
  const dentro = [
    V.T(`### Anti-nuke de ${nombre}\n-# Lo que el bot hace **solo y al instante** cuando alguien hace algo muy peligroso. Nunca toca al **dueño** ` +
      'ni a la **lista de confianza**: con ellos sólo avisa (a ellos también les pueden robar la cuenta). Siempre deja un botón para deshacer.' +
      (sinCanal ? '\n⚠️ Primero elige el **canal de los avisos** en la página anterior.' : !c.staff && (c.castigo || c.antibot)
        ? '\n⚠️ La **vigilancia del staff** (página anterior) está apagada: el castigo y el anti-bot no ven nada hasta prenderla.' : '') +
      (falta.length ? '\n⚠️ **Al bot le falta:** ' + falta.join(' · ') + '.' : '')),
    V.SEP,
    V.T(`**6 · Castigo del anti-nuke** · ${NOMBRE_CASTIGO[c.castigo || '']}${c.castigo && ciego ? ' · ⚠️ no actúa' : ''}\n-# Para quien borra ` +
      'o crea canales y roles en masa, expulsa, banea o aísla en masa, crea webhooks en masa, le saca los roles al staff, saca un bot de ' +
      'confianza, cambia la URL del servidor, le baja la seguridad o le da **Administrador** a un rol (o algo peligroso a @everyone). ' +
      `**Uno o dos** canales borrados son un accidente: avisa desde **${BORRADOS}** en 3 minutos o **${LENTO.borra}** en 10; expulsiones y ` +
      `baneos desde **${MASIVO}** (o ${LENTO.echa} en 10). Después de un raid, banear cuentas nuevas es limpiar: eso no se castiga. A un ` +
      '**bot** agregado hace menos de 7 días lo saco del servidor: pon en la lista los de tickets, salas de voz o copias.'),
    linea(`**7 · Anti-bot** · ${ON(c.antibot)}${c.antibot && ciego ? ' · ⚠️ no actúa' : ''}`, 'Si alguien que no es el dueño ni está en la ' +
      'lista de confianza agrega un bot, lo saco al instante. Así entra el bot de un atacante, o uno con Administrador.',
    btn('antibot', c.antibot ? 'Apagar el anti-bot' : 'Prender el anti-bot', c.antibot, { disabled: sinCanal && !c.antibot })),
    linea(`**8 · Copia del servidor** · ${ON(c.copia)}`, 'Cada 6 horas guardo los canales y los roles (nombres, categorías y permisos; no ' +
      'los mensajes). Si borran algo, «Restaurar lo borrado» lo vuelve a crear.' +
      (copia && copia.t ? ` Última: <t:${Math.floor(copia.t / 1000)}:R>, ${copia.canales} canales y ${copia.roles} roles.` : ''),
    btn('copia', c.copia ? 'Apagar la copia' : 'Prender la copia', c.copia)),
    // 💾 (auditoría del 29/11/2026) la copia nueva perdió mucho: no se guardó encima de la buena hasta que el dueño lo diga
    copia && copia.sospecha ? linea(`⚠️ **La copia de <t:${Math.floor(copia.sospecha.t / 1000)}:R> perdió ${copia.sospecha.canales} canales y ` +
      `${copia.sospecha.roles} roles**`, 'No la guardé encima de la anterior. Si los borraron a propósito, confírmalo (si no, se acepta sola en 24 horas).',
    { type: 2, style: 2, label: 'Está bien así', custom_id: 'ar:copiaok' }) : null,
    copia && copia.t ? linea('**Restaurar lo borrado**', restaurando ? `Restaurando: ${copia.faltan || 0} por crear, de a ${RESTAURA_VUELTA} por minuto.`
      : `Crea de nuevo los canales y roles de la copia que ya no están, con sus permisos. De a ${RESTAURA_VUELTA} por minuto.`,
    { type: 2, style: 2, label: restaurando ? '♻️ Restaurando…' : '♻️ Restaurar', custom_id: 'ar:restaurar', disabled: restaurando }) : null,
    V.SEP,
    V.T(`**9 · Lista de confianza** · ${conf.length ? conf.join(' ') : 'nadie todavía'}\n-# Elige abajo a los admins de verdad y a **los ` +
      'otros bots** (de seguridad, de tickets, de salas de voz; o sus roles). Con ellos el anti-nuke y el anti-bot sólo avisan.'),
    notas && notas.length ? V.T(notas.map((x) => '> ' + x).join('\n')) : null,
  ];
  return V.mensaje({ familia: 'antiraid', efimero: true, dentro, filas: [
    { type: 1, components: [{ type: 3, custom_id: 'ar:castigo', placeholder: 'El castigo del anti-nuke', disabled: sinCanal,
      options: CASTIGOS.map((k) => ({ label: NOMBRE_CASTIGO[k], value: k || 'nada', default: (c.castigo || '') === k })) }] },
    { type: 1, components: [{ type: 7, custom_id: 'ar:confianza', placeholder: 'La lista de confianza (personas, bots o roles)', min_values: 0,
      max_values: CONFIANZA_MAX, default_values: (c.confianza || []).map((x) => ({ id: x.slice(1), type: x[0] === 'r' ? 'role' : 'user' })) }] },
    [V.boton('◂ Volver', 'ar:pag1')],
  ] });
}

// ── 1 · el escudo: las reglas de AutoMod ─────────────────────────────────────────────────────────────────────────────
/** Las cuatro reglas. `canal` recibe el aviso; `pasan` son las invitaciones que no se bloquean (las de la Liga). */
export function reglas(canal, pasan = [], puedeAislar = true) {
  const bloquear = { type: 1, metadata: { custom_message: 'Bloqueado por el anti-raid de la Liga Global.' } };
  const avisar = canal ? [{ type: 2, metadata: { channel_id: String(canal) } }] : [];
  // ⏱️ aislar pide «Aislar temporalmente a miembros»: sin ese permiso Discord rechaza la regla entera, así que se omite
  const aislar = puedeAislar ? [{ type: 3, metadata: { duration_seconds: 600 } }] : [];
  const base = { event_type: 1, enabled: true };
  return [
    { ...base, name: 'Liga Global · menciones masivas', trigger_type: 5,
      trigger_metadata: { mention_total_limit: 5, mention_raid_protection_enabled: true }, actions: [bloquear, ...avisar, ...aislar] },
    { ...base, name: 'Liga Global · spam', trigger_type: 3, actions: [bloquear, ...avisar] },
    { ...base, name: 'Liga Global · odio', trigger_type: 4, trigger_metadata: { presets: [3] }, actions: [bloquear, ...avisar] },
    { ...base, name: 'Liga Global · invitaciones ajenas', trigger_type: 1,
      trigger_metadata: { regex_patterns: ['(?i)discord(?:\\.gg|(?:app)?\\.com/invite)/[a-z0-9-]+'], allow_list: pasan.slice(0, 100) },
      actions: [bloquear, ...avisar, ...aislar] },
  ];
}

/** Prende el escudo: crea las reglas que puede. `{ids, ya}`: las creadas y las que el servidor ya tenía de ese tipo. */
export async function prenderEscudo(env, gid, canal, pasan, puedeAislar) {
  const ids = [], ya = [];
  for (const r of reglas(canal, pasan, puedeAislar)) {
    const res = await dc(env, `/guilds/${gid}/auto-moderation/rules`, { method: 'POST', body: JSON.stringify(r) });
    if (res.ok) ids.push(String((await res.json()).id));
    else ya.push(r.name.replace('Liga Global · ', ''));
  }
  return { ids, ya };
}

/** Apaga el escudo. Devuelve los IDs que NO se pudieron borrar (un 404 ya no está): ésos siguen andando y se recuerdan. */
export async function apagarEscudo(env, gid, ids) {
  const quedan = [];
  for (const id of ids || []) {
    const r = await dc(env, `/guilds/${gid}/auto-moderation/rules/${id}`, { method: 'DELETE' });
    if (!r.ok && r.status !== 404) quedan.push(String(id));
  }
  return quedan;
}

// ── 4 · el pánico ────────────────────────────────────────────────────────────────────────────────────────────────────
// 🔴 EL NIVEL DE ANTES, O NADA (auditoría del 29/11/2026): sin leer el servidor —un 429 en medio de un raid— `nivel` quedaba
// en 1, y al abrir la verificación BAJABA a 1 diciendo «como estaba». Ahora sin leerlo no se sube (`nivel: null`), y abrir
// sólo la toca si sabe a qué volver
export async function cerrar(env, gid, horas = PANICO_H) {
  const rg = await dc(env, `/guilds/${gid}`);
  const g = rg.ok ? await rg.json().catch(() => ({})) : {};
  const nivel = Number.isInteger(g.verification_level) ? g.verification_level : null;
  const hasta = new Date(Date.now() + horas * 3600e3).toISOString();
  const a = await dc(env, `/guilds/${gid}/incident-actions`, {
    method: 'PUT', body: JSON.stringify({ invites_disabled_until: hasta, dms_disabled_until: hasta }) });
  const v = nivel === null ? null : nivel >= 4 ? { ok: true }
    : await dc(env, `/guilds/${gid}`, { method: 'PATCH', body: JSON.stringify({ verification_level: 4 }) });
  return { ok: a.ok || !!(v && v.ok), invitaciones: a.ok, verificacion: !!(v && v.ok), hasta, nivel };
}

/** Abre. `ok` sólo si salió TODO (antes bastaba una mitad, y el nivel de antes se olvidaba con la otra a medias). */
export async function abrir(env, gid, nivel) {
  const a = await dc(env, `/guilds/${gid}/incident-actions`, {
    method: 'PUT', body: JSON.stringify({ invites_disabled_until: null, dms_disabled_until: null }) });
  const v = Number.isInteger(nivel) ? await dc(env, `/guilds/${gid}`, { method: 'PATCH', body: JSON.stringify({ verification_level: nivel }) }) : null;
  return { ok: a.ok && (!v || v.ok), invitaciones: a.ok, verificacion: v ? v.ok : null };
}
//: lo que dice un «abrí» según lo que se pudo
export const textoAbierto = (a, nivel, sinCierre = false) => (a.ok ? (Number.isInteger(nivel) ? 'invitaciones, mensajes directos y verificación como estaban'
  : sinCierre ? 'invitaciones y mensajes directos (no había un cierre del anti-raid guardado: la verificación no la toqué)'
    : 'invitaciones y mensajes directos; la verificación no la toqué, porque al cerrar no pude leer cómo estaba')
  : a.invitaciones ? 'abrí las invitaciones, pero **la verificación no la pude bajar**: lo sigo intentando cada 10 minutos' : '');

/**
 * Le saca los roles a alguien. 🪜 DE A LOS QUE ALCANZA (auditoría del 29/11/2026): un rol más alto que el del bot —o uno
 * que maneja Discord, como el de Server Booster— hacía fallar el pedido entero, y entonces no se le sacaba NINGUNO, tampoco
 * el peligroso que sí estaba debajo. Primero se prueba con todos (un pedido); si Discord dice que no, se dejan ésos y se
 * sacan los demás. `actuales`: sus roles de ahora; `yo`: el ID del bot. `{ok, estado, quedan}`
 */
export async function sacarRoles(env, gid, uid, o = {}) {
  const r = await dc(env, `/guilds/${gid}/members/${uid}`, { method: 'PATCH', body: JSON.stringify({ roles: [] }) });
  if (r.ok || !o.yo || ![400, 403].includes(r.status)) return { ok: r.ok, estado: r.status, quedan: 0, quedanIds: [] };
  const rg = await dc(env, `/guilds/${gid}`);
  const rb = rg.ok ? await dc(env, `/guilds/${gid}/members/${o.yo}`) : null;
  if (!rg.ok || !rb || !rb.ok) return { ok: false, estado: r.status, quedan: 0, quedanIds: [] };
  const g = await rg.json().catch(() => ({}));
  const pos = new Map((g.roles || []).map((x) => [String(x.id), Number(x.position) || 0]));
  const manejado = new Set((g.roles || []).filter((x) => x.managed).map((x) => String(x.id)));
  const tope = Math.max(0, ...(((await rb.json().catch(() => ({}))) || {}).roles || []).map((x) => pos.get(String(x)) || 0));
  const actuales = (o.actuales || []).map(String);
  const quedan = actuales.filter((x) => manejado.has(x) || (pos.get(x) || 0) >= tope);
  if (!actuales.length || quedan.length >= actuales.length) return { ok: false, estado: 403, quedan: quedan.length, quedanIds: quedan };
  const r2 = await dc(env, `/guilds/${gid}/members/${uid}`, { method: 'PATCH', body: JSON.stringify({ roles: quedan }) });
  return { ok: r2.ok, estado: r2.status, quedan: r2.ok ? quedan.length : 0, quedanIds: r2.ok ? quedan : [] };
}
/** Los roles que de verdad se sacaron: los que quedaron no se «devuelven» (uno más arriba que el bot haría fallar el pedido). */
const rolesSacados = (roles, s) => (roles || []).filter((x) => !((s && s.quedanIds) || []).includes(x));
//: «(M quedaron…)» para la línea de lo que se hizo
const quedaron = (s) => (s && s.quedan ? ` (${s.quedan} ${s.quedan === 1 ? 'quedó' : 'quedaron'}: están más arriba que el del bot o los maneja Discord)` : '');

/**
 * 🚪 Le saca a @everyone (o al rol que lo ganó) lo peligroso que acaba de ganar (auditoría del 29/11/2026: con @everyone
 * administrador, cualquier cuenta del raid que entrara era administradora, y ni el castigo ni AUTOMÁTICO lo deshacían).
 * `r` es un aviso 'permiso' o 'permisoCanal'. Se resta lo ganado (`gano`) de lo que hay AHORA, así no pisa otro cambio
 */
export async function quitarPeligro(env, gid, r) {
  let gano = 0n;
  try { gano = BigInt(r.gano || '0'); } catch (e) { gano = 0n; }
  if (!gano) gano = String(r.rol || r.canal) === String(gid) || r.tipo === 'permisoCanal' ? GRAVES | P.WEBHOOKS | P.MENCIONAR : 0n;
  if (!gano) return { ok: false, linea: '' };
  if (r.tipo === 'permisoCanal') {
    const rc = await dc(env, `/channels/${r.canal}`);
    if (!rc.ok) return { ok: false, linea: `⚠️ No pude leer <#${r.canal}> para sacarle el permiso a @everyone.` };
    const w = (((await rc.json().catch(() => ({}))) || {}).permission_overwrites || []).find((x) => String(x.id) === String(gid));
    if (!w) return { ok: true, linea: `🚪 @everyone ya no tiene permisos propios en <#${r.canal}>.` };
    let allow = 0n;
    try { allow = BigInt(w.allow || '0'); } catch (e) { allow = 0n; }
    // 🔴 lo que se saca es lo ganado que sigue ahí, y se nombra eso (segunda revisión del 29/11/2026: decía los ocho permisos)
    const quita = allow & gano;
    if (!quita) return { ok: true, linea: '' };
    const p = await dc(env, `/channels/${r.canal}/permissions/${gid}`, { method: 'PUT',
      body: JSON.stringify({ type: 0, allow: String(allow & ~gano), deny: String(w.deny || '0') }) });
    return p.ok ? { ok: true, linea: `🚪 Le saqué a **@everyone** ${enLista(nombresPermisos(String(quita)))} en <#${r.canal}>.` }
      : { ok: false, linea: `⚠️ No pude sacarle a @everyone los permisos en <#${r.canal}>: al bot le falta **Gestionar canales**.` };
  }
  const rr = await dc(env, `/guilds/${gid}/roles`);
  if (!rr.ok) return { ok: false, linea: '⚠️ No pude leer los roles para sacarle el permiso.' };
  const rol = ((await rr.json().catch(() => [])) || []).find((x) => String(x.id) === String(r.rol));
  if (!rol) return { ok: true, linea: '' };
  let ahora = 0n;
  try { ahora = BigInt(rol.permissions || '0'); } catch (e) { ahora = 0n; }
  if (!(ahora & gano)) return { ok: true, linea: '' };
  const p = await dc(env, `/guilds/${gid}/roles/${r.rol}`, { method: 'PATCH', body: JSON.stringify({ permissions: String(ahora & ~gano) }) });
  const quien = String(r.rol) === String(gid) ? '**@everyone**' : `el rol <@&${r.rol}>`;
  return p.ok ? { ok: true, linea: `🚪 Le saqué a ${quien} los permisos que acababa de ganar (${enLista(nombresPermisos(String(ahora & gano)))}).` }
    : { ok: false, linea: `⚠️ No pude sacarle el permiso a ${quien}: su rol está más arriba que el del bot, o le falta **Gestionar roles**.` };
}

// ── 2 y 3 · lo que mira el objeto cada minuto ────────────────────────────────────────────────────────────────────────
/** ¿Una oleada? `muestras` son `[[t, miembros]]` de los últimos minutos (la última es la de ahora). */
export function oleada(muestras, ahora = Date.now()) {
  if (!muestras || muestras.length < 2) return null;
  const [, n] = muestras[muestras.length - 1];
  const antes = muestras.filter(([t]) => ahora - t <= 4 * 60 * 1000 && ahora - t >= 2 * 60 * 1000);
  if (!antes.length) return null;
  const n0 = Math.min(...antes.map(([, x]) => x));
  const umbral = Math.max(OLEADA_MIN, Math.ceil(n0 * 0.02));
  return n - n0 >= umbral ? { entraron: n - n0, umbral } : null;
}

/**
 * Lo raro del registro de auditoría. `entradas` son las nuevas; `usuarios` los que manda Discord con ellas
 * (`{id: {bot, username, global_name}}`); `peligrosos` los IDs de roles con permisos peligrosos; `yo` el ID del bot.
 * Devuelve `[{tipo, quien, n, objetivo, rol}]`: `masivo` (expulsa o banea en masa), `borra` (canales o roles),
 * `rol` (un rol peligroso para una cuenta que no es un bot) y `bot` (se agregó un bot).
 * `o` (auditoría del 29/11/2026): `desde` {uid: t} —lo de esa persona hasta ese instante ya se castigó y no cuenta—, `minT`
 * —nada de antes cuenta—, `mios` —los roles de este bot: que se los cambien no es un ataque—, `escudo` —las reglas de AutoMod
 * del escudo— y `ahora`.
 */
export function riesgos(entradas, usuarios, peligrosos, yo, ventana = VENTANA_MS, gid = '', permisos = {}, o = {}) {
  const out = [];
  const por = {};
  // 🔴 la lista de roles peligrosos se pide cada 10 minutos, así que un rol CREADO con Administrador y dado enseguida no
  // estaba (pasada del 19/10/2026): lo que el registro trae, en orden, la agranda. 🎯 Y LA ACHICA (auditoría del 29/11/2026):
  // un rol que PERDIÓ sus permisos graves seguía en la lista, y darlo enseguida avisaba —y AUTOMÁTICO actuaba— por un rol
  // que ya no era peligroso. Los permisos de cada rol también se ponen al día, para que el aviso diga los de ahora
  const pel = new Set(peligrosos);
  const perm = { ...(permisos || {}) };
  const mios = new Set((o.mios || []).map(String));
  const escudo = new Set((o.escudo || []).map(String));
  const desde = o.desde || {};
  const minT = Number(o.minT) || 0;
  const ahora = Number(o.ahora) || Date.now();
  // 🤖 los bots agregados en esta tanda: el rol con permisos que crea Discord al agregarlos (el «manejado») no es un ataque
  // de quien lo agregó. Antes salía como «creó un rol con permisos de administrar» y, con AUTOMÁTICO, a los 2 minutos le
  // sacaba los roles al admin que agregó un bot de verdad. Ahora va adentro del aviso del bot («con permisos peligrosos»)
  const altas = (entradas || []).filter((e) => e && e.action_type === 28 && String(e.user_id) !== String(yo))
    .map((e) => ({ t: instante(e.id), q: String(e.user_id || ''), b: String(e.target_id || ''), g: !!e.g }));
  // 🔴 UN ROL POR ALTA, Y EL MÁS CERCANO (auditoría del 29/11/2026): se tomaba la PRIMERA alta a menos de 30 s, así que con
  // bots agregados cada 20 s el rol de uno marcaba al anterior, y el último —con Administrador— salía en amarillo. Y como el rol
  // juntado no se confirma acá (un rol creado A MANO con Administrador al lado de un bot pasaba por el suyo y no avisaba), va
  // como `sospecha` del aviso del bot: el objeto mira si de verdad es el rol manejado de ese bot (`antiraidUno`)
  const usadas = new Set();
  const delBot = (q, t) => {
    let m = null;
    for (const x of altas) {
      if (usadas.has(x) || !(x.q === q || x.b === q) || Math.abs(x.t - t) > BOT_ROL_MS) continue;
      if (!m || (x.b === q && m.b !== q) || ((x.b === q) === (m.b === q) && Math.abs(x.t - t) < Math.abs(m.t - t))) m = x;
    }
    if (m) usadas.add(m);
    return m;
  };
  const botPel = new Map();
  // 🧹 lo que creó cada uno en esta tanda: borrar la basura que creó OTRO no es un nuke (auditoría del 29/11/2026: el staff
  // que limpiaba los canales del atacante salía castigado como si los estuviera borrando a propósito)
  const creadoPor = new Map();
  // (lo que crea el propio bot —al restaurar— no cuenta: borrarlo sí es borrar el servidor)
  for (const e of entradas || []) {
    if (e && String(e.user_id) !== String(yo) && (e.action_type === 10 || e.action_type === 30) && e.target_id) creadoPor.set(String(e.target_id), String(e.user_id || ''));
  }
  // 🧹 y banear o aislar una cuenta de días tampoco: un nuke va contra miembros y staff de siempre
  const nueva = (id) => { try { return /^\d{5,25}$/.test(String(id || '')) && ahora - instante(String(id)) < CUENTA_NUEVA_MS; } catch (er) { return false; } };
  for (const e of entradas || []) {
    // 🤝 lo que hace alguien de `IGNORAR` (Lil Drako) no cuenta, en ningún servidor
    if (!e || String(e.user_id) === String(yo) || IGNORAR.has(String(e.user_id))) continue;
    const t = instante(e.id);
    const q = String(e.user_id || '');
    // ⏱️ lo de esa persona de antes de su corte (ya se la castigó por eso), o de antes de `minT`, no se cuenta
    const cuenta = t > (Number(desde[q]) || 0) && t >= minT;
    const tid = String(e.target_id || e.id);
    const x = por[q] = por[q] || { echa: [], borra: [], crea: [], creaRol: [], hooks: [], aisla: [], quita: [], emojis: [], escudo: [] };
    // los permisos se ponen al día con todo (también lo que no cuenta): describen cómo está el servidor
    let alta30 = null;
    if (e.action_type === 31 || e.action_type === 30) {
      const id = String(e.target_id);
      const c = (e.changes || []).find((y) => y.key === 'permissions');
      if (e.action_type === 30) alta30 = delBot(q, t);
      // 🎯 un 31 sin `permissions` (un nombre, un color) no toca nada; tampoco uno sobre el rol de este bot: al reautorizarlo
      // con más permisos (el «Darle los permisos» del panel) Discord registra un cambio de su rol, y no es un ataque
      if (c && !mios.has(id)) {
        let antes = 0n, despues = 0n;
        try { antes = BigInt(e.action_type === 30 ? '0' : c.old_value || '0'); despues = BigInt(c.new_value || '0'); } catch (er) { /* sin permisos */ }
        perm[id] = String(despues);
        if ((despues & GRAVES) !== 0n) pel.add(id); else pel.delete(id);
        const atodos = !!gid && id === String(gid);
        // lo que GANÓ: lo grave, y a @everyone también webhooks y mencionar a todos (cualquiera spamea); un rol común que gana
        // webhooks no es un ataque
        const gano = despues & ~antes & (GRAVES | (atodos ? P.WEBHOOKS | P.MENCIONAR : 0n));
        if (gano !== 0n) {
          // 🔴 UNA EDICIÓN DE RUTINA NO SE CASTIGA AL INSTANTE (auditoría del 29/11/2026): armar el rol de mods con Gestionar
          // canales saltaba como un nuke. Al instante sólo lo que entrega el servidor (`grave`): Administrador, o algo para
          // @everyone. Lo demás avisa, con AUTOMÁTICO si está prendido
          const r = { tipo: 'permiso', quien: q, rol: id, que: nombresPermisos(String(gano)), gano: String(gano),
            ...((gano & P.ADMIN) !== 0n || atodos ? { grave: true } : {}), ...(e.action_type === 30 ? { nuevo: true } : {}) };
          // (tercera revisión del 29/11/2026) con un alta guardada (`g`) su aviso ya salió y nadie miraría la sospecha: va como aviso
          if (alta30 && !alta30.g) { botPel.set(alta30.b, despues); alta30.sospecha = { ...r, tE: t }; }
          else if (cuenta) out.push(r);
        }
      }
    }
    if (!cuenta) continue;
    if (e.action_type === 20 || e.action_type === 22) {
      if (!nueva(e.target_id)) x.echa.push([t, tid]);
      // 🤖 sacar un BOT: lo primero que hace un atacante es sacar a los bots de seguridad (el anti-nuke lo castiga si el bot
      // estaba en la lista de confianza: lo decide el objeto, que la conoce)
      if ((usuarios[String(e.target_id)] || {}).bot) out.push({ tipo: 'sacaBot', quien: q, objetivo: String(e.target_id), ban: e.action_type === 22 });
    }
    if (e.action_type === 10) x.crea.push(t);
    // 🔴 el rol que trae un bot al agregarlo no es «un rol creado en masa» (auditoría del 29/11/2026: cinco bots en dos
    // minutos castigaban a quien los agregaba)
    // 🎯 ROLES CREADOS EN MASA, SÓLO CON PERMISOS GRAVES (Lil Drako, 15/12/2026: «que sólo detecte si los roles tienen
    // permisos y ahí sí advertirle, es que ya jode»). Rediseñar un servidor es crear roles de a montones; un rol sin
    // permisos no destruye nada, y uno que GANA permisos después ya avisa solo (el 'permiso' de arriba)
    if (e.action_type === 30 && !alta30) {
      const c30 = (e.changes || []).find((y) => y.key === 'permissions');
      let bits = 0n;
      try { bits = BigInt((c30 && c30.new_value) || '0'); } catch (er) { bits = 0n; }
      if ((bits & GRAVES) !== 0n) x.creaRol.push(t);
    }
    if (e.action_type === 50) x.hooks.push(t);
    if (e.action_type === 62 || e.action_type === 92) x.emojis.push(t);
    // 🔧 el servidor: robarse la URL personalizada, bajar la seguridad, cambiarle el nombre o el ícono
    if (e.action_type === 1) {
      const ch = (k) => (e.changes || []).find((c) => c.key === k);
      const v = ch('vanity_url_code');
      if (v && String(v.old_value || '') !== String(v.new_value || '')) {
        out.push({ tipo: 'vanity', quien: q, antes: String(v.old_value || ''), despues: String(v.new_value || '') });
      }
      const baja = [['verification_level', 'la verificación'], ['mfa_level', 'la verificación en dos pasos del staff'],
        ['explicit_content_filter', 'el filtro de contenido']]
        .filter(([k]) => { const c = ch(k); return c && Number(c.new_value || 0) < Number(c.old_value || 0); });
      // `vl`: si lo único que bajó es la verificación, a cuánto (el objeto no avisa si sólo se deshizo el cierre de pánico)
      if (baja.length) {
        out.push({ tipo: 'baja', quien: q, que: baja.map(([, n]) => n).join(', '),
          ...(baja.length === 1 && baja[0][0] === 'verification_level' ? { vl: Number(ch('verification_level').new_value || 0) } : {}) });
      }
      if (ch('name') || ch('icon_hash')) out.push({ tipo: 'nombre', quien: q });
    }
    // 🚪 un canal donde @everyone gana permisos peligrosos (mencionar a todos, webhooks, administrar): el atajo para un spam
    if ((e.action_type === 13 || e.action_type === 14) && gid && e.options && String(e.options.id) === String(gid)) {
      const c = (e.changes || []).find((y) => y.key === 'allow') || {};
      let antes = 0n, despues = 0n;
      try { antes = BigInt(c.old_value || '0'); despues = BigInt(c.new_value || '0'); } catch (er) { /* sin permisos */ }
      const gano = despues & (PELIGROSOS | P.MENCIONAR) & ~antes;
      if (gano !== 0n) out.push({ tipo: 'permisoCanal', quien: q, canal: String(e.target_id), gano: String(gano) });
    }
    // un aislamiento es un MEMBER_UPDATE (24) que pone `communication_disabled_until` (o uno ya marcado entre vueltas, `to`)
    if (e.action_type === 24 && (e.to || (e.changes || []).some((c) => c.key === 'communication_disabled_until' && c.new_value))
      && !nueva(e.target_id)) x.aisla.push([t, tid]);
    // la purga es UNA entrada con cuántos sacó
    if (e.action_type === 21 && Number((e.options || {}).members_removed || 0) >= MASIVO) {
      out.push({ tipo: 'masivo', quien: q, n: Number(e.options.members_removed) });
    }
    if ((e.action_type === 12 || e.action_type === 32) && !(creadoPor.has(String(e.target_id)) && creadoPor.get(String(e.target_id)) !== q)) x.borra.push(t);
    if (e.action_type === 25) {
      const u = usuarios[String(e.target_id)] || {};
      const puestos = ((e.changes || []).find((c) => c.key === '$add') || {}).new_value || [];
      const malo = puestos.find((r) => pel.has(String(r.id)));
      if (malo && !u.bot) out.push({ tipo: 'rol', quien: q, objetivo: String(e.target_id), rol: malo.name || '', rolId: String(malo.id),
        que: nombresPermisos(perm[String(malo.id)]) });
      // 🪓 sacarle un rol de staff a otro (`q` marca uno guardado entre vueltas, que ya no trae los cambios)
      const sacados = ((e.changes || []).find((c) => c.key === '$remove') || {}).new_value || [];
      if (!u.bot && String(e.target_id) !== q && (e.q || sacados.some((y) => pel.has(String(y.id))))) x.quita.push([t, tid]);
    }
    // (una alta guardada entre vueltas, `g`, está para juntar el rol del bot con su alta: su aviso ya salió)
    if (e.action_type === 28 && !e.g) out.push({ tipo: 'bot', quien: q, objetivo: String(e.target_id) });
    // 🛡️ borrar o apagar las reglas del escudo: antes de un spam de menciones o invitaciones, es lo primero que se hace
    if ((e.action_type === 142 || e.action_type === 141) && escudo.has(String(e.target_id))) {
      const apaga = e.action_type === 142 || (e.changes || []).some((c) => c.key === 'enabled' && c.new_value === false);
      if (apaga) x.escudo.push([String(e.target_id), e.action_type === 142]);
    }
  }
  // 🔴 la copia ordenada es la que se indexa (auditoría del 29/11/2026): se ordenaba una copia y se miraba el arreglo original
  const enVentana = (ts, k, v = ventana) => { const s = ts.slice().sort((a, b) => a - b); return s.some((t, i) => i + k - 1 < s.length && s[i + k - 1] - t <= v); };
  // 🔴 PERSONAS, NO ENTRADAS (auditoría del 29/11/2026): sacarle tres roles a UN moderador son tres entradas del registro, y el
  // aviso decía «a 3 personas» y castigaba al instante. Expulsar, aislar y sacar roles cuentan a quién, distinto, en la ventana
  const distintos = (xs, v) => {
    const s = xs.slice().sort((a, b) => a[0] - b[0]);
    let m = 0;
    for (let i = 0; i < s.length; i++) {
      const vis = new Set();
      for (let j = i; j < s.length && s[j][0] - s[i][0] <= v; j++) vis.add(s[j][1]);
      if (vis.size > m) m = vis.size;
    }
    return m;
  };
  // en masa: `rapido` en la ventana de 3 minutos, o `lento` en la de 10 (quien va despacio para no pasar el primero)
  const pasa = (ts, rapido, lento) => (ts.length >= rapido && enVentana(ts, rapido)) || (ts.length >= lento && enVentana(ts, lento, VENTANA_LARGA_MS));
  const pasaD = (xs, rapido, lento) => distintos(xs, ventana) >= rapido || distintos(xs, VENTANA_LARGA_MS) >= lento;
  for (const [q, x] of Object.entries(por)) {
    if (pasaD(x.echa, MASIVO, LENTO.echa)) out.push({ tipo: 'masivo', quien: q, n: distintos(x.echa, VENTANA_LARGA_MS) });
    if (pasa(x.borra, BORRADOS, LENTO.borra)) out.push({ tipo: 'borra', quien: q, n: x.borra.length });
    if (pasa(x.crea, CREADOS, LENTO.crea)) out.push({ tipo: 'crea', quien: q, n: x.crea.length });
    if (pasa(x.creaRol, CREADOS, LENTO.creaRol)) out.push({ tipo: 'creaRol', quien: q, n: x.creaRol.length });
    if (pasa(x.hooks, WEBHOOKS, LENTO.hooks)) out.push({ tipo: 'webhooks', quien: q, n: x.hooks.length });
    if (pasaD(x.aisla, MASIVO, LENTO.aisla)) out.push({ tipo: 'aisla', quien: q, n: distintos(x.aisla, VENTANA_LARGA_MS) });
    if (distintos(x.quita, VENTANA_LARGA_MS) >= QUITA) out.push({ tipo: 'quita', quien: q, n: distintos(x.quita, VENTANA_LARGA_MS) });
    if (x.emojis.length >= EMOJIS && enVentana(x.emojis, EMOJIS, VENTANA_LARGA_MS)) out.push({ tipo: 'emojis', quien: q, n: x.emojis.length });
    // reglas distintas (apagar y borrar la misma es una); `borradas` aparte: una apagada sigue existiendo y el bot la recuerda,
    // así «Apagar el escudo» la borra y prenderlo vuelve a andar (segunda revisión del 29/11/2026)
    if (x.escudo.length) {
      const ids = [...new Set(x.escudo.map(([id]) => id))];
      const borradas = [...new Set(x.escudo.filter(([, b]) => b).map(([id]) => id))];
      out.push({ tipo: 'escudo', quien: q, n: ids.length, reglas: ids, borradas, borro: borradas.length > 0 });
    }
  }
  for (const r of out) {
    if (r.tipo !== 'bot') continue;
    const b = String(r.objetivo);
    if (botPel.has(b)) {
      const bits = botPel.get(b);
      r.peligroso = (bits & GRAVES) !== 0n;
      // 🎯 lo que el bot puede de verdad (auditoría del 29/11/2026: decía «administrar, expulsar o banear» con cualquier permiso
      // grave, también el Gestionar canales de un bot de tickets)
      r.que = nombresPermisos(String(bits & GRAVES));
      if ((bits & (P.ADMIN | P.EXPULSAR | P.BANEAR)) !== 0n) r.vacia = true;
    }
    const al = altas.find((y) => y.b === b && y.sospecha);
    if (al) r.sospecha = al.sospecha;
  }
  return out;
}

/** El aviso, con sus botones. `gid` va en el botón: el aviso se contesta sólo desde su custom_id. */
export function aviso(gid, r, usuarios = {}, auto = false, o = {}) {
  const nom = (id) => {
    const u = usuarios[id] || {};
    return sinFormato(u.global_name || u.username || 'alguien') + (u.username ? ` (@${sinFormato(u.username, 40)})` : '') + ` · <@${id}>`;
  };
  // los que nombra el aviso van al final de cada botón: `ar:x:<acción>:<gid>:<uid>:<sujeto.sujeto>` (hasta 90 letras)
  const sj = sujetosDe(r);
  const fin = (uid) => (sj.length ? `:${uid || ''}:${sj.join('.')}` : (uid ? `:${uid}` : ''));
  const cerrar = { type: 2, style: 4, label: '🚨 Cerrar el servidor', custom_id: `ar:x:cerrar:${gid}${fin('')}` };
  const listo = { type: 2, style: 2, label: 'Ya lo vimos', custom_id: `ar:x:ok:${gid}${fin('')}` };
  const sacar = (uid) => ({ type: 2, style: 4, label: 'Sacarle los roles', custom_id: `ar:x:roles:${gid}${fin(uid)}` });
  const hooks = (uid) => ({ type: 2, style: 4, label: 'Borrar sus webhooks', custom_id: `ar:x:hooks:${gid}${fin(uid)}` });
  const limpia = (que, uid) => ({ type: 2, style: 2, label: que === 'C' ? 'Borrar los canales que creó' : 'Borrar los roles que creó',
    custom_id: `ar:x:limpia${que}:${gid}${fin(uid)}` });
  const restaurar = { type: 2, style: 1, label: '♻️ Restaurar lo borrado', custom_id: `ar:x:restaurar:${gid}${fin('')}` };
  // 🤖 (auditoría del 29/11/2026) a un bot no se le puede sacar el rol que trae: «Sacarle los roles» no lo desarmaba. Lo único
  // que lo saca es echarlo; y si es uno que querían, ponerlo en la lista de confianza (el dueño, desde el aviso)
  const echar = (uid) => ({ type: 2, style: 4, label: 'Sacar el bot', custom_id: `ar:x:echar:${gid}${fin(uid)}` });
  const confia = (uid) => ({ type: 2, style: 2, label: 'Es de confianza', custom_id: `ar:x:confia:${gid}${fin(uid)}` });
  // 🚪 (auditoría del 29/11/2026) @everyone con Administrador quedaba así: el aviso sólo ofrecía sacarle los roles a quien lo hizo
  // (`revertirC` es el de un canal; va también lo que ganó, `<rol o canal>~<bits>`: si no, sacaba lo que @everyone ya tenía)
  const revertir = (id, canal = false) => ({ type: 2, style: 4, label: 'Quitarle el permiso',
    custom_id: `ar:x:revertir${canal ? 'C' : ''}:${gid}${fin(id + (r.gano ? '~' + r.gano : ''))}` });
  let titulo, texto, botones;
  if (r.tipo === 'raid') {
    titulo = r.dm ? '📨 Discord detectó spam por mensaje directo' : '🚨 Discord detectó un raid';
    texto = (r.dm ? 'El propio Discord vio cuentas de este servidor mandando spam por mensaje directo.'
      : 'El propio Discord vio actividad de raid en este servidor (muchas cuentas nuevas o sospechosas de golpe).') +
      ' Cerrar pausa las invitaciones y los mensajes directos y sube la verificación.';
    botones = [cerrar, listo];
  } else if (r.tipo === 'webhooks') {
    titulo = '🪝 Webhooks creados en masa';
    texto = `${nom(r.quien)} creó **${r.n}** webhooks en pocos minutos. Por un webhook se puede mandar spam con @everyone y el escudo no lo frena.`;
    botones = [hooks(r.quien), sacar(r.quien), cerrar, listo];
  } else if (r.tipo === 'crea') {
    titulo = '🚨 Canales creados en masa';
    texto = `${nom(r.quien)} creó **${r.n}** canales en pocos minutos.`;
    botones = [limpia('C', r.quien), sacar(r.quien), cerrar, listo];
  } else if (r.tipo === 'creaRol') {
    titulo = '🚨 Roles creados en masa';
    texto = `${nom(r.quien)} creó **${r.n}** roles en pocos minutos.`;
    botones = [limpia('R', r.quien), sacar(r.quien), cerrar, listo];
  } else if (r.tipo === 'quita') {
    titulo = '🪓 Le están sacando los roles al staff';
    texto = `${nom(r.quien)} le sacó roles con permisos de moderar a **${r.n}** ${r.n === 1 ? 'persona' : 'personas'} en pocos minutos. ` +
      'Así empieza un ataque: primero se desarma al staff.';
    botones = [sacar(r.quien), cerrar, listo];
  } else if (r.tipo === 'emojis') {
    titulo = '🧽 Emojis o stickers borrados en masa';
    texto = `${nom(r.quien)} borró **${r.n}** emojis o stickers en pocos minutos.`;
    botones = [sacar(r.quien), listo];
  } else if (r.tipo === 'sacaBot') {
    titulo = '🤖 Sacaron un bot';
    texto = `${nom(r.quien)} ${r.ban ? 'baneó' : 'expulsó'} al bot ${nom(r.objetivo)}.` + (r.deConfianza
      ? ' Ese bot estaba en la **lista de confianza**: lo primero que hace un atacante es sacar a los bots de seguridad.'
      : ' Si era uno de seguridad, revisen quién fue: lo primero que hace un atacante es sacar a esos bots.');
    botones = [sacar(r.quien), cerrar, listo];
  } else if (r.tipo === 'vanity') {
    titulo = '🔗 Cambiaron la URL personalizada del servidor';
    texto = `${nom(r.quien)} la cambió de **${sinFormato(r.antes || 'ninguna', 40)}** a **${sinFormato(r.despues || 'ninguna', 40)}**. Una URL que se suelta la puede tomar otro servidor (y la gente cae ahí).`;
    botones = [sacar(r.quien), cerrar, listo];
  } else if (r.tipo === 'baja') {
    titulo = '🔓 Bajaron la seguridad del servidor';
    texto = `${nom(r.quien)} bajó ${sinFormato(r.que, 120)}.`;
    botones = [sacar(r.quien), cerrar, listo];
  } else if (r.tipo === 'nombre') {
    titulo = '✏️ Cambiaron el nombre o el ícono del servidor';
    texto = `${nom(r.quien)} cambió el nombre o el ícono del servidor. Si no lo esperaban, revisen quién tiene **Gestionar servidor**.`;
    botones = [listo];
  } else if (r.tipo === 'permisoCanal') {
    titulo = '🚪 @everyone ganó permisos peligrosos en un canal';
    const pq = r.gano ? enLista(nombresPermisos(r.gano)) : 'mencionar a todos, webhooks o administrar';
    texto = `${nom(r.quien)} le dio a **@everyone** permisos de **${pq}** en <#${r.canal}>. Con eso cualquiera puede hacer spam.`;
    botones = [revertir(r.canal, true), sacar(r.quien), cerrar, listo];
  } else if (r.tipo === 'antibot') {
    titulo = r.ok ? '🤖 Saqué un bot que agregó alguien sin permiso' : '⚠️ Un bot nuevo y no lo pude sacar';
    // (segunda revisión del 29/11/2026) un error pasajero no es «le falta el permiso», y sin saber quién es el dueño tampoco se
    // sabe si podía agregarlo: se dice cada cosa como es
    texto = r.estado === '?' ? `${nom(r.quien)} agregó a ${nom(r.objetivo)} y no pude preguntarle a Discord si es el dueño o está en la ` +
      'lista de confianza, así que el **anti-bot no lo sacó**. Si nadie lo esperaba, «Sacar el bot».'
      : `${nom(r.quien)} agregó a ${nom(r.objetivo)} y no es el dueño ni está en la lista de confianza.` + (r.ok
        ? ' El **anti-bot** lo sacó al instante. Si era un bot que querían, agreguen a quien lo suma a la lista de confianza (`/antiraid`) y vuelvan a sumarlo.'
        : pasajero(r.estado) ? ' El anti-bot quiso sacarlo y Discord no contestó. «Sacar el bot» lo vuelve a probar.'
          : ' El anti-bot quiso sacarlo y Discord no lo dejó: el bot necesita **Expulsar miembros** y un rol más alto que el del bot nuevo.');
    botones = r.ok ? [listo] : [echar(r.objetivo), listo];
  } else if (r.tipo === 'aisla') {
    titulo = '🔇 Aislamientos en masa';
    texto = `${nom(r.quien)} aisló a **${r.n}** personas en pocos minutos.`;
    botones = [sacar(r.quien), cerrar, listo];
  } else if (r.tipo === 'oleada') {
    titulo = '🌊 Están entrando muchas cuentas';
    texto = `Entraron **${r.entraron}** en los últimos minutos. Si no esperaban gente, puede ser un raid: cerrar pausa las invitaciones y los mensajes directos y sube la verificación.`;
    botones = [cerrar, listo];
  } else if (r.tipo === 'rol') {
    titulo = '⚠️ Un rol peligroso para una cuenta que no es un bot';
    // 🔴 sin saber los permisos no se inventan (auditoría del 29/11/2026: un rol recién creado caía en «expulsar, banear o
    // administrar», el mismo error de FFA)
    texto = `${nom(r.quien)} le dio el rol **${sinFormato(r.rol, 80)}** a ${nom(r.objetivo)}, que **no es un bot**: con ese rol puede ` +
      `${r.que && r.que.length ? '**' + enLista(r.que) + '**' : '**moderar** (no pude leer qué permisos tiene)'}. Si es un moderador nuevo, ` +
      'toquen «Ya lo vimos» (y por esa persona no se vuelve a avisar); si es una cuenta que se hace pasar por un bot, así empezó el raid a DDF.';
    botones = [sacar(r.objetivo), cerrar, listo];
  } else if (r.tipo === 'masivo') {
    titulo = '🚨 Expulsiones o baneos en masa';
    texto = `${nom(r.quien)} expulsó o baneó a **${r.n}** personas en pocos minutos.`;
    botones = [sacar(r.quien), cerrar, listo];
  } else if (r.tipo === 'permiso') {
    titulo = '⚠️ Un rol ganó permisos peligrosos';
    const pq = r.que && r.que.length ? enLista(r.que) : 'administrar, expulsar o banear';
    texto = r.nuevo ? `${nom(r.quien)} creó el rol <@&${r.rol}> con permisos de **${pq}**.`
      : `${nom(r.quien)} le dio permisos de **${pq}** al rol <@&${r.rol}>${r.rol === gid ? ' (**@everyone**: todo el servidor)' : ''}.`;
    botones = [revertir(r.rol), sacar(r.quien), cerrar, listo];
  } else if (r.tipo === 'borra') {
    titulo = '🚨 Borrados en masa';
    texto = `${nom(r.quien)} borró **${r.n}** canales o roles en pocos minutos.` + (o.copia ? ' Hay una copia del servidor: «Restaurar lo borrado» los vuelve a crear.' : '');
    botones = o.copia ? [sacar(r.quien), restaurar, cerrar, listo] : [sacar(r.quien), cerrar, listo];
  } else if (r.tipo === 'escudo') {
    titulo = '🛡️ Borraron o apagaron el escudo';
    texto = `${nom(r.quien)} ${r.borro ? 'borró' : 'apagó'} ${r.n === 1 ? 'una regla' : `**${r.n}** reglas`} del escudo de la Liga. ` +
      'Antes de un spam de menciones o invitaciones, eso es lo primero que se hace. Para volver a prenderlo: `/antiraid`.';
    botones = [sacar(r.quien), cerrar, listo];
  } else if (r.tipo === 'copia') {
    titulo = '💾 La copia nueva perdió canales o roles';
    texto = `Al hacer la copia de cada 6 horas faltaban **${r.canales}** canales y **${r.roles}** roles de la anterior, así que **no la guardé ` +
      'encima**. Si los borraron sin querer, «Restaurar lo borrado» los vuelve a crear. Si fue a propósito, toquen «Está bien así» en `/antiraid` ' +
      '(página 2); si no, se acepta sola en 24 horas.';
    botones = [restaurar, listo];
  } else {
    titulo = r.peligroso ? '🤖 Se agregó un bot con permisos peligrosos' : '🤖 Se agregó un bot';
    texto = `${nom(r.quien)} agregó a ${nom(r.objetivo)}` + (r.peligroso
      ? `, **con permisos de ${enLista(r.que && r.que.length ? r.que : ['administrar'])}**. Si nadie lo esperaba, sáquenlo` +
        (r.vacia ? ': un bot así puede vaciar el servidor.' : '.')
      : '. Si nadie lo esperaba, revisen qué permisos tiene.') +
      // 🧨 (auditoría del 29/11/2026) un bot agregado mientras se vigila queda 7 días bajo el anti-nuke, también el del dueño: un
      // bot de tickets o de salas temporales que borra 3 canales salía expulsado sin que nadie lo hubiera avisado
      (o.castigo ? '\n-# Por 7 días el anti-nuke lo mira: si borra o crea canales, roles o webhooks en masa, lo saco. Si es un bot de tickets, ' +
        'de salas de voz, de copias o de proxy, «Es de confianza».' : '');
    botones = r.peligroso ? [echar(r.objetivo), confia(r.objetivo), cerrar, listo] : [echar(r.objetivo), confia(r.objetivo), listo];
  }
  // lo que el bot vio tarde (el registro de auditoría estuvo cerrado un rato): se avisa igual, pero AUTOMÁTICO no actúa
  if (r.viejo) texto += '\n_Pasó hace más de seis minutos: el bot no lo vio a tiempo._';
  if (r.confianza) texto += '\n_Está en la **lista de confianza**: el anti-nuke sólo avisa (si le robaron la cuenta, sáquenlo de la lista con `/antiraid`)._';
  if (r.esDueno) texto += r.tipo === 'rol' ? '\n_Este rol lo dio el dueño del servidor: AUTOMÁTICO no lo deshace._'
    : '\n_Es el dueño del servidor: el anti-nuke y AUTOMÁTICO no lo tocan._';
  if (r.limpieza) texto += '\n_Hace poco hubo un raid: los baneos y aislamientos en masa no los castigo (puede ser el staff limpiando). Decide el staff._';
  return {
    embeds: [{ title: titulo, description: texto, color: (r.tipo === 'bot' && !r.peligroso) || r.tipo === 'copia' ? 0xE5B800 : 0xE41373,
      footer: { text: 'Anti-raid de la Liga Global · ' + (auto && accionAuto(r, usuarios)
        ? `decide el staff; si nadie responde en ${ESPERA_AUTO_MS / 60000} minutos, actúa AUTOMÁTICO` : 'decide el staff') } }],
    components: [{ type: 1, components: botones }],
    allowed_mentions: { parse: [] },
  };
}

// ── 5 · 🤖 AUTOMÁTICO ────────────────────────────────────────────────────────────────────────────────────────────────
/** Qué hace AUTOMÁTICO con un aviso que nadie respondió: lo más seguro y reversible, o `null` (un bot agregado, nada). */
export function accionAuto(r, usuarios = {}) {
  // 🔴 (auditoría del 29/11/2026) la lista de confianza, el dueño, lo que el anti-nuke ya castigó y los baneos de quien limpia
  // un raid tampoco: el aviso decía «sólo avisa» y el pie «actúa AUTOMÁTICO», y a los dos minutos actuaba
  if (!r || r.viejo || r.confianza || r.esDueno || r.yaCastigado || r.limpieza) return null;
  // el raid que detectó Discord se trata como una oleada: cerrar es lo más seguro y se abre con un botón
  if (r.tipo === 'oleada' || r.tipo === 'raid') return { que: 'cerrar' };
  // `sj`: de quién habla el aviso, para que el botón de deshacer no lo toque esa persona (auditoría del 29/11/2026)
  const sj = sujetosDe(r);
  // `de`: quién dio el rol, para no deshacer lo que hizo el dueño (lo mira `actuar()`, que sabe quién es)
  if (r.tipo === 'rol' && r.objetivo) return { que: 'roles', uid: String(r.objetivo), de: String(r.quien || ''), sj };
  // 🔴 sacar un bot cualquiera es limpieza de rutina: AUTOMÁTICO actúa sólo si ese bot era de confianza, la regla del anti-nuke.
  // Y los emojis se fueron: borrar cinco viejos no es para sacarle los roles a nadie (auditoría del 29/11/2026)
  if (r.tipo === 'sacaBot' && !r.deConfianza) return null;
  if (['masivo', 'borra', 'permiso', 'crea', 'webhooks', 'aisla', 'creaRol', 'quita', 'vanity', 'baja', 'permisoCanal', 'sacaBot', 'escudo'].includes(r.tipo) && r.quien) {
    // 🔴 un BOT que expulsa en masa es casi siempre otro anti-raid o uno de moderación haciendo su trabajo en medio de un
    // raid (pasada del 19/10/2026): sacarle los roles lo apagaba justo ahí. Se avisa y decide el staff
    if ((usuarios[String(r.quien)] || {}).bot) return null;
    // 🚪 y lo peligroso que ganó @everyone se le saca también (si no, cualquiera que entre es administrador)
    const rev = (r.tipo === 'permisoCanal' || (r.tipo === 'permiso' && r.grave)) && r.gano
      ? { tipo: r.tipo, rol: r.rol || '', canal: r.canal || '', gano: r.gano } : null;
    return { que: 'roles', uid: String(r.quien), sj, ...(rev ? { rev } : {}) };
  }
  return null;
}

/** Cuántos botones tiene un mensaje: si el aviso tiene menos que al mandarlo, alguien ya lo respondió. */
export const botonesDe = (m) => ((m && m.components) || []).reduce((n, f) => n + ((f && f.components) || []).length, 0);

/** El final de un botón de deshacer: los sujetos del aviso, para que no lo toque la persona de la que habla (`deAviso`). */
const sufijo = (sj) => (sj && sj.length ? ':' + sj.join('.') : '');

/**
 * AUTOMÁTICO actúa. Devuelve `{ok, linea, botones, cerrado?, dev?}`: la línea que se agrega al aviso, los botones para
 * deshacer («Abrir el servidor», «Devolver los roles») y lo que hay que guardar. `o.yo`: el ID del bot (para sacar los
 * roles de a los que alcanza)
 */
export async function actuar(env, gid, acc, o = {}) {
  const min = ESPERA_AUTO_MS / 60000;
  if (acc.que === 'cerrar') {
    const c = await cerrar(env, gid);
    return c.ok ? { ok: true, cerrado: { hasta: c.hasta, nivel: c.nivel },
      linea: `🤖 **AUTOMÁTICO**: nadie respondió en ${min} minutos y cerré el servidor hasta <t:${Math.floor(Date.parse(c.hasta) / 1000)}:t>` +
        (c.invitaciones ? '' : ' (⚠️ las invitaciones **no** se pudieron pausar)') + (c.verificacion ? '.' : ' (la verificación no la pude subir).'),
      botones: [{ type: 2, style: 3, label: 'Abrir el servidor', custom_id: `ar:x:abrir:${gid}` }] }
      : { ok: false, linea: '🤖 AUTOMÁTICO quiso cerrar el servidor y no pudo: el bot necesita **Gestionar servidor**.', botones: [] };
  }
  // 🔴 SIN SABER QUIÉN ES EL DUEÑO NO SE ACTÚA (pasada del 19/10/2026): con el pedido fallado el chequeo de abajo daba
  // «no es el dueño» para cualquiera. `reintentar`: la vuelta lo vuelve a probar al minuto
  const rg = await dc(env, `/guilds/${gid}`);
  const g = rg.ok ? await rg.json().catch(() => ({})) : {};
  const dueno = String(g.owner_id || '');
  if (!dueno) return { ok: false, reintentar: true, botones: [], linea: '🤖 AUTOMÁTICO no pudo preguntarle a Discord por el servidor.' };
  if (dueno === acc.uid) return { ok: false, linea: '🤖 AUTOMÁTICO no toca al dueño del servidor.', botones: [] };
  if (acc.de && acc.de === dueno) return { ok: false, linea: '🤖 AUTOMÁTICO no actuó: ese rol lo dio el dueño del servidor.', botones: [] };
  // 🚪 lo que ganó @everyone se le saca primero: es lo que deja entrar al resto. 🔴 Antes de leer a quien lo hizo (segunda
  // revisión del 29/11/2026): si ya se había ido —«pego y me voy»— @everyone quedaba administrador
  const rv = acc.rev ? await quitarPeligro(env, gid, acc.rev) : null;
  const antes = rv && rv.linea ? rv.linea + '\n' : '';
  // (tercera revisión del 29/11/2026) con un 429 en los dos, la línea de «no pude» frenaba el reintento: sólo lo frena lo hecho
  const hizo = !!(rv && rv.ok && rv.linea);
  // 🔴 Y SIN LEER SUS ROLES NO SE LOS SACA: antes los sacaba igual y guardaba «ninguno», así que no había qué devolver
  const m = await dc(env, `/guilds/${gid}/members/${acc.uid}`);
  if (!m.ok) {
    if (pasajero(m.status) && !hizo) return { ok: false, reintentar: true, botones: [], linea: '' };
    return { ok: false, botones: [], linea: antes + (m.status === 404 ? `🤖 AUTOMÁTICO no actuó: <@${acc.uid}> ya no está en el servidor.`
      : `🤖 AUTOMÁTICO no pudo leer los roles de <@${acc.uid}> y no los tocó (sin eso no se los podría devolver).`) };
  }
  const roles = ((((await m.json().catch(() => ({}))) || {}).roles) || []).map(String);
  const s = await sacarRoles(env, gid, acc.uid, { yo: o.yo, actuales: roles });
  if (!s.ok) {
    if (pasajero(s.estado) && !hizo) return { ok: false, reintentar: true, botones: [], linea: '' };
    return { ok: false, botones: [], linea: antes + `🤖 AUTOMÁTICO quiso sacarle los roles a <@${acc.uid}> y no pudo: ` +
      (s.estado === 403 ? 'su rol está más arriba que el del bot, o el bot no tiene **Gestionar roles**.' : 'Discord no lo dejó.') };
  }
  return { ok: true, dev: { uid: acc.uid, roles: rolesSacados(roles, s) },
    linea: antes + `🤖 **AUTOMÁTICO**: nadie respondió en ${min} minutos y le saqué los roles a <@${acc.uid}>` +
      (roles.length ? ` (${roles.length - s.quedan})${quedaron(s)}. Si fue un error, «Devolver los roles».` : '.'),
    botones: roles.length ? [{ type: 2, style: 2, label: 'Devolver los roles', custom_id: `ar:x:devolver:${gid}:${acc.uid}${sufijo(acc.sj)}` }] : [] };
}

/**
 * 🧨 EL CASTIGO DEL ANTI-NUKE, al instante (29/11/2026): lo que eligió el dueño (`CASTIGOS`). El dueño y la lista de confianza
 * ni llegan acá (lo filtra el objeto). Un BOT se saca del servidor, sea cual sea el castigo: a un bot no se lo aísla ni se le
 * puede sacar el rol que trae. Devuelve `{ok, estado?, linea, botones, dev?}` (lo de deshacer, como AUTOMÁTICO; `estado`, si
 * falló, para que el objeto sepa si reintentar). `o.sj`: los sujetos del aviso, para los botones de deshacer; `o.yo`, el bot
 */
export async function castigar(env, gid, uid, nivel, o = {}) {
  const quien = `<@${uid}>`;
  const suf = sufijo(o.sj);
  const motivo = (st) => (st === 403 ? 'su rol está más arriba que el del bot, o al bot le falta el permiso'
    : pasajero(st) ? 'Discord no contestó' : 'Discord no lo dejó');
  if (o.esBot) {
    const r = await dc(env, `/guilds/${gid}/members/${uid}`, { method: 'DELETE' });
    if (r.status === 404) return { ok: true, botones: [], linea: `🛡️ Anti-nuke: el bot ${quien} ya no está en el servidor.` };
    return r.ok ? { ok: true, botones: [], linea: `🛡️ **Anti-nuke**: saqué al bot ${quien} del servidor (lo agregaron hace menos de 7 días y no está en la lista de confianza).` }
      : { ok: false, estado: r.status, botones: [], linea: `🛡️ El anti-nuke quiso sacar al bot ${quien} y no pudo: ${motivo(r.status)}.` };
  }
  const m = await dc(env, `/guilds/${gid}/members/${uid}`);
  // 🔴 BANEAR NO NECESITA QUE ESTÉ (auditoría del 29/11/2026): quien hace el daño y se va —«pego y me voy»— no se baneaba,
  // porque antes de banear se exigía leer sus roles. Discord deja banear por ID; los roles sólo sirven para «Devolver»
  if (!m.ok && nivel !== 'banear') {
    return { ok: false, estado: m.status === 404 ? 404 : m.status, botones: [], linea: m.status === 404 ? `🛡️ Anti-nuke: ${quien} ya no está en el servidor.`
      : `🛡️ El anti-nuke no pudo leer los roles de ${quien} y no lo tocó.` };
  }
  const roles = m.ok ? ((((await m.json().catch(() => ({}))) || {}).roles) || []).map(String) : [];
  const dev = roles.length ? { uid: String(uid), roles } : null;
  const devB = roles.length ? [{ type: 2, style: 2, label: 'Devolver los roles', custom_id: `ar:x:devolver:${gid}:${uid}${suf}` }] : [];
  if (nivel === 'banear') {
    const r = await dc(env, `/guilds/${gid}/bans/${uid}`, { method: 'PUT', body: JSON.stringify({ delete_message_seconds: 0 }) });
    const fuera = m.status === 404 ? ' (ya se había ido del servidor; lo baneé igual para que no vuelva)' : '';
    // 🔴 el baneo deja también «Devolver los roles» (auditoría del 29/11/2026): si se lo desbanea y vuelve, no había cómo
    return r.ok ? { ok: true, dev, linea: `🛡️ **Anti-nuke**: baneé a ${quien}${fuera}.` + (roles.length ? ' Si lo desbanean y vuelve, «Devolver los roles» le devuelve los que tenía.' : ''),
      botones: [{ type: 2, style: 2, label: 'Desbanear', custom_id: `ar:x:desbanear:${gid}:${uid}${suf}` }, ...devB] }
      : { ok: false, estado: r.status, botones: [], linea: `🛡️ El anti-nuke quiso banear a ${quien} y no pudo: ${motivo(r.status)}.` };
  }
  if (nivel === 'expulsar') {
    const r = await dc(env, `/guilds/${gid}/members/${uid}`, { method: 'DELETE' });
    return r.ok ? { ok: true, dev, botones: devB, linea: `🛡️ **Anti-nuke**: expulsé a ${quien}.` + (roles.length ? ' Si vuelve, «Devolver los roles» le devuelve los que tenía.' : '') }
      : { ok: false, estado: r.status, botones: [], linea: `🛡️ El anti-nuke quiso expulsar a ${quien} y no pudo: ${motivo(r.status)}.` };
  }
  // los roles primero: sin ellos se le puede aislar (Discord no aísla a un administrador)
  const s = await sacarRoles(env, gid, uid, { yo: o.yo, actuales: roles });
  if (!s.ok) return { ok: false, estado: s.estado, botones: [], linea: `🛡️ El anti-nuke quiso sacarle los roles a ${quien} y no pudo: ${motivo(s.estado)}.` };
  let linea = `🛡️ **Anti-nuke**: le saqué los roles a ${quien}` + (roles.length ? ` (${roles.length - s.quedan})` : '') + quedaron(s);
  const botones = [...devB];
  const dev2 = rolesSacados(roles, s).length ? { uid: String(uid), roles: rolesSacados(roles, s) } : null;
  if (nivel === 'aislar') {
    const hasta = Date.now() + AISLAR_MS;
    const a = await dc(env, `/guilds/${gid}/members/${uid}`, { method: 'PATCH', body: JSON.stringify({ communication_disabled_until: new Date(hasta).toISOString() }) });
    if (a.ok) {
      linea += ` y lo aislé hasta <t:${Math.floor(hasta / 1000)}:d>`;
      botones.push({ type: 2, style: 2, label: 'Sacarle el aislamiento', custom_id: `ar:x:desaislar:${gid}:${uid}${suf}` });
    } else linea += ' (no lo pude aislar: al bot le falta **Aislar temporalmente a miembros**, o le quedó un rol de administrar)';
  }
  return { ok: true, dev: dev2, linea: linea + '.', botones };
}

/** El aviso con lo que ya hizo el anti-nuke: su línea abajo, primero los botones de deshacer y sin «Sacarle los roles». */
export function conHecho(cuerpo, x) {
  const emb = ((cuerpo && cuerpo.embeds) || []).map((e, k) => (k ? e : { ...e, description: String(e.description || '') + '\n\n' + x.linea,
    // 🔴 el pie decía «actúa AUTOMÁTICO» aunque el anti-nuke ya hubiera actuado (auditoría del 29/11/2026)
    ...(x.ok ? { footer: { text: 'Anti-raid de la Liga Global · ya actuó el anti-nuke' } } : {}) }));
  const viejos = ((((cuerpo && cuerpo.components) || [])[0] || {}).components || []).filter((b) => !x.ok || !/^ar:x:roles:/.test(String(b.custom_id || '')));
  const bs = [...x.botones, ...viejos].slice(0, 5);
  return { ...cuerpo, embeds: emb, components: bs.length ? [{ type: 1, components: bs }] : [] };
}

/** ¿Está en la lista de confianza? `lista` son 'u<id>' y 'r<id>'; `roles`, los de esa persona. */
export const deConfianza = (lista, uid, roles = []) => (lista || []).some((x) => x === 'u' + uid || (x[0] === 'r' && (roles || []).map(String).includes(x.slice(1))));

/** 💾 La copia: lo que se guarda de cada canal y de cada rol (no los mensajes ni quién tiene cada rol, como Wick). */
export function copiaDe(gid, canales, roles) {
  return {
    roles: (roles || []).filter((x) => x && String(x.id) !== String(gid) && !x.managed)
      .map((x) => ({ id: String(x.id), name: x.name, color: x.color || 0, hoist: !!x.hoist, mentionable: !!x.mentionable, permissions: String(x.permissions || '0'), position: x.position || 0 })),
    canales: (canales || []).filter((x) => x && [0, 2, 4, 5, 13, 15, 16].includes(x.type))
      .map((x) => ({ id: String(x.id), name: x.name, type: x.type, parent_id: x.parent_id ? String(x.parent_id) : null, position: x.position || 0,
        topic: x.topic || null, nsfw: !!x.nsfw, rate_limit_per_user: x.rate_limit_per_user || 0, bitrate: x.bitrate || undefined, user_limit: x.user_limit || undefined,
        permission_overwrites: (x.permission_overwrites || []).map((w) => ({ id: String(w.id), type: w.type, allow: String(w.allow || '0'), deny: String(w.deny || '0') })) })),
  };
}

/**
 * 💾 ¿La copia nueva perdió mucho de la guardada? (auditoría del 29/11/2026) La retención de 6 horas después de un ataque
 * dependía de que el ataque se hubiera visto —con la vigilancia apagada, el registro tarde o un nuke lento, no—, y pasado ese
 * rato la copia del servidor destruido pisaba la buena. Ahora la copia se mira a sí misma: si perdió `COPIA_PERDIDA` canales
 * o roles y además el 20 %, no se guarda encima
 */
export function perdidaCopia(vieja, nueva) {
  if (!vieja || !nueva) return { mucho: false, canales: 0, roles: 0 };
  const hay = (xs) => new Set((xs || []).map((x) => String(x.id)));
  const nc = hay(nueva.canales), nr = hay(nueva.roles);
  const canales = (vieja.canales || []).filter((x) => !nc.has(String(x.id))).length;
  const roles = (vieja.roles || []).filter((x) => !nr.has(String(x.id))).length;
  const mucho = (canales >= COPIA_PERDIDA && canales >= 0.2 * (vieja.canales || []).length)
    || (roles >= COPIA_PERDIDA && roles >= 0.2 * (vieja.roles || []).length);
  return { mucho, canales, roles };
}

/** ♻️ Lo que falta: los roles y canales de la copia que ya no están. Roles de arriba a abajo, categorías antes que canales. */
export function faltantes(copia, canalesAhora, rolesAhora) {
  const hayC = new Set((canalesAhora || []).map((x) => String(x.id)));
  const hayR = new Set((rolesAhora || []).map((x) => String(x.id)));
  return {
    // 🔴 de arriba a abajo (auditoría del 29/11/2026): Discord crea cada rol justo arriba de @everyone, y en orden ascendente el
    // Admin restaurado quedaba debajo de los Mods (y al alcance de cualquiera con Gestionar roles). Ver también `ordenRoles()`
    roles: (copia.roles || []).filter((x) => !hayR.has(x.id)).sort((a, b) => b.position - a.position),
    canales: (copia.canales || []).filter((x) => !hayC.has(x.id)).sort((a, b) => (a.type === 4 ? 0 : 1) - (b.type === 4 ? 0 : 1) || a.position - b.position),
  };
}

/**
 * ♻️ Lo que sobrevivió y quedó roto (auditoría del 29/11/2026): al borrar una categoría Discord saca a sus canales (quedan
 * sueltos), y al borrar un rol borra sus permisos en todos los canales. Restaurar sólo creaba lo que faltaba, así que la
 * categoría volvía vacía y «Staff: ver el canal» no volvía en los canales vivos. `padres`: los canales vivos cuya categoría
 * se restaura; `permisos`: los permisos de un rol que se restaura, en los canales vivos
 */
export function arreglosDe(copia, canalesAhora, fal) {
  const vivos = new Set((canalesAhora || []).map((x) => String(x.id)));
  const catFal = new Set((fal.canales || []).filter((x) => x.type === 4).map((x) => x.id));
  const rolFal = new Set((fal.roles || []).map((x) => x.id));
  const padres = [], permisos = [];
  for (const c of copia.canales || []) {
    if (!vivos.has(c.id)) continue;
    if (c.parent_id && catFal.has(c.parent_id)) padres.push({ id: c.id, padre: c.parent_id });
    for (const w of c.permission_overwrites || []) {
      if (w.type === 0 && rolFal.has(w.id)) permisos.push({ canal: c.id, rol: w.id, allow: w.allow, deny: w.deny });
    }
  }
  return { padres, permisos };
}

/** Lo que se le manda a Discord para crear de nuevo un canal: el padre y los permisos con los IDs de ahora. */
export function cuerpoCanal(c, mapa, existen, gid, o = {}) {
  const id = (x) => mapa[x] || x;
  const ok = new Set([...existen, ...Object.values(mapa), String(gid)]);
  const padre = c.parent_id ? id(c.parent_id) : null;
  const deRol = (c.permission_overwrites || []).filter((w) => w.type === 0 && ok.has(id(w.id))).map((w) => ({ ...w, id: id(w.id) }));
  // 🔒 (auditoría del 29/11/2026) de una persona vuelve sólo lo que le NIEGA: quien estaba bloqueado en un canal no recupera el
  // acceso al restaurar, y un permiso de más que se dio un atacante no vuelve (los IDs de las personas no cambian)
  const dePersona = o.sinPersona ? [] : (c.permission_overwrites || []).filter((w) => w.type === 1 && w.deny && w.deny !== '0')
    .map((w) => ({ id: String(w.id), type: 1, allow: '0', deny: String(w.deny) }));
  const b = { name: c.name, type: c.type, position: c.position, nsfw: c.nsfw, permission_overwrites: [...deRol, ...dePersona] };
  if (padre && ok.has(padre)) b.parent_id = padre;
  if (c.topic) b.topic = c.topic;
  if (c.rate_limit_per_user) b.rate_limit_per_user = c.rate_limit_per_user;
  if (c.type === 2 || c.type === 13) { if (c.bitrate) b.bitrate = c.bitrate; if (c.user_limit) b.user_limit = c.user_limit; }
  return b;
}

/**
 * ♻️ La copia con los IDs nuevos (auditoría del 29/11/2026): lo restaurado nace con otro ID, así que la copia lo seguía dando
 * por faltante para siempre y «Restaurar» otra vez lo duplicaba todo. Con el mapa viejo→nuevo la copia aprende lo que volvió
 */
export function remapear(copia, mapa) {
  const id = (x) => (x && mapa[x] ? String(mapa[x]) : x);
  return {
    ...copia,
    roles: (copia.roles || []).map((x) => ({ ...x, id: id(x.id) })),
    canales: (copia.canales || []).map((x) => ({ ...x, id: id(x.id), parent_id: x.parent_id ? id(x.parent_id) : null,
      permission_overwrites: (x.permission_overwrites || []).map((w) => ({ ...w, id: w.type === 0 ? id(w.id) : w.id })) })),
  };
}

/**
 * ♻️ El orden de los roles después de restaurar (auditoría del 29/11/2026): cada rol vuelve justo debajo del que tenía arriba
 * en la copia. Sólo se mueven los que están debajo del rol más alto del bot (`tope`): los demás Discord no deja tocarlos.
 * `vivos`: los roles de ahora (`{id, position}`); `orden`: los IDs de la copia de arriba a abajo; `mapa`: viejo→nuevo.
 * Devuelve lo que se le manda a Discord (`[{id, position}]`), sólo lo que cambia
 */
export function ordenRoles(vivos, orden, mapa, tope) {
  const pos = new Map((vivos || []).map((r) => [String(r.id), Number(r.position) || 0]));
  const nuevos = new Set(Object.values(mapa || {}).map(String));
  const movibles = (vivos || []).map((r) => String(r.id)).filter((id) => (pos.get(id) || 0) > 0 && (pos.get(id) || 0) < tope);
  const mov = new Set(movibles);
  const lista = movibles.filter((id) => !nuevos.has(id)).sort((a, b) => pos.get(b) - pos.get(a));
  const ord = (orden || []).map((x) => String((mapa || {})[x] || x));
  for (let k = 0; k < ord.length; k++) {
    const id = ord[k];
    if (!nuevos.has(id) || !mov.has(id) || lista.includes(id)) continue;
    let ancla = -1;
    for (let j = k - 1; j >= 0 && ancla < 0; j--) ancla = lista.indexOf(ord[j]);
    lista.splice(ancla + 1, 0, id);
  }
  for (const id of movibles) if (!lista.includes(id)) lista.push(id);
  return lista.map((id, k) => ({ id, position: lista.length - k })).filter((c) => pos.get(c.id) !== c.position);
}

/** ♻️ Cuánto le falta a una restauración: lo que hay que crear y lo que sobrevivió roto (los arreglos también tardan). */
export const faltanRest = (x) => ((x && x.roles) || []).length + ((x && x.canales) || []).length
  + (((x && x.arreglos) || {}).padres || []).length + (((x && x.arreglos) || {}).permisos || []).length;

/** El aviso después de que AUTOMÁTICO actuó: su línea abajo, sin el botón de lo que ya hizo y con el de deshacer. */
export function tras(m, acc, x) {
  const hecho = acc.que === 'cerrar' ? 'ar:x:cerrar:' : 'ar:x:roles:';
  const emb = ((m && m.embeds) || []).map((e, k) => (k ? e : { ...e, description: String(e.description || '') + '\n\n' + x.linea }));
  const viejos = ((((m && m.components) || [])[0] || {}).components || []).filter((b) => !x.ok || !String(b.custom_id || '').startsWith(hecho));
  const bs = [...x.botones, ...viejos].slice(0, 5);
  return { embeds: emb, components: bs.length ? [{ type: 1, components: bs }] : [], allowed_mentions: { parse: [] } };
}

/** Lo que hizo AUTOMÁTICO cuando el aviso ya no estaba (lo borraron, o no se pudo mandar): en un mensaje nuevo. */
export function sinAviso(x, nota = ' _(El aviso no estaba: lo borraron o no se pudo mandar.)_') {
  return { content: x.linea + nota,
    components: x.botones.length ? [{ type: 1, components: x.botones }] : [], allowed_mentions: { parse: [] } };
}

// el objeto lo usa para pedir a Discord con el mismo encabezado
export const pedir = dc;
export { tieneP };
/** El snowflake de un instante: la marca desde donde se empieza a leer el registro de auditoría. */
export const snowflakeDe = (t) => ((BigInt(Math.floor(t)) - 1420070400000n) << 22n).toString();
/** La clave de un aviso, para no repetirlo. */
export const claveAviso = (r) => [r.tipo, r.quien || '', r.objetivo || '', r.rol || r.canal || (r.tipo === 'baja' ? r.que || '' : '')].join(':');

// ═════════════════════════════════════════════════════════════════════
// LO QUE CONTESTA EL WORKER: `/antiraid` y sus botones
// ═════════════════════════════════════════════════════════════════════
// ⚠️ TODO VA DIFERIDO: preguntarle a Discord quién es el dueño y crear cuatro reglas puede pasar de los 3 segundos que
// tiene una interacción. Se contesta «pensando» (5) o «actualizo» (6) y se edita el mensaje original.
const objeto = (env) => env.AVISOS.get(env.AVISOS.idFromName('liga'));
const alObjeto = (env, ruta, cuerpo) => objeto(env).fetch('https://avisos/' + ruta, {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) });
// 🔴 SI EL OBJETO NO CONTESTA, NO HAY CONFIGURACIÓN (auditoría del 29/11/2026): se devolvía `AR_BASE` —todo apagado y sin
// canal—, el panel mostraba eso y el clic siguiente guardaba campos calculados sobre la nada (elegir el canal apagaba el
// escudo). Ahora falla, y el panel dice «algo falló». Trae también si el canal de los avisos anda (`canalMal`)
async function leerCfg(env, gid) {
  const r = await alObjeto(env, 'antiraid-leer', { gid });
  const j = r.ok ? await r.json().catch(() => null) : null;
  if (!j || !j.cfg) throw new Error('el objeto no contestó');
  return { ...AR_BASE, ...j.cfg, canalMal: j.canalMal || null };
}
// 🔴 CAMPO POR CAMPO (pasada del 19/10/2026): se leía todo, se cambiaba una cosa y se guardaba todo, así que un cierre que
// AUTOMÁTICO hizo mientras tanto —o otro botón del dueño— se pisaba con lo leído antes. Devuelve lo que quedó guardado
async function guardarCfg(env, gid, cfg, solo) {
  const r = await alObjeto(env, 'antiraid-guardar', { gid, cfg, solo });
  const j = r.ok ? await r.json().catch(() => ({})) : {};
  return j && j.cfg ? { ...AR_BASE, ...j.cfg, canalMal: cfg.canalMal || null } : null;
}
//: qué toca cada botón del panel. `pasan` (las invitaciones de la Liga) viaja con todos: la vuelta las necesita para tener al
//: día la regla de invitaciones del escudo, y así un servidor con el escudo de antes se pone al día con cualquier clic
const CAMPOS = { escudo: ['escudo'], oleada: ['oleada'], auto: ['auto', 'por'],
  // 🔴 el castigo y el anti-bot leen el registro que lee la vigilancia: apagarla (o sacar el canal) los apaga, y prenderlos la
  // prende (auditoría del 29/11/2026: apagada en silencio, la página 2 los seguía mostrando prendidos)
  staff: ['staff', 'castigo', 'antibot'],
  canal: ['canal', 'escudo', 'oleada', 'staff', 'auto', 'por', 'castigo', 'antibot'], cerrar: ['cerrado'], abrir: ['cerrado'],
  castigo: ['castigo', 'staff'], antibot: ['antibot', 'staff'], copia: ['copia'], confianza: ['confianza'] };
for (const k of Object.keys(CAMPOS)) CAMPOS[k].push('pasan');
//: lo que se dibuja en la página 2
const PAG2 = new Set(['pag2', 'castigo', 'antibot', 'copia', 'confianza', 'restaurar', 'copiaok']);
async function copiaVer(env, gid) {
  const r = await alObjeto(env, 'antiraid-copia', { gid });
  return r.ok ? await r.json().catch(() => null) : null;
}
async function restaurarPedir(env, gid, quien) {
  const r = await alObjeto(env, 'antiraid-restaurar', { gid, quien });
  // 🔴 si el objeto falló, NO es «no falta nada» (auditoría del 29/11/2026): el botón se iba creyendo que ya estaba
  return r.ok ? ((await r.json().catch(() => null)) || { error: 'objeto' }) : { error: 'objeto' };
}
/** 🎯 Una persona que el staff aceptó (tocó «Ya lo vimos» en un aviso de rol, o le devolvió los roles): por ella no se avisa más. */
async function aceptar(env, gid, uid) {
  if (!/^\d{5,25}$/.test(String(uid || ''))) return;
  await alObjeto(env, 'antiraid-aceptar', { gid, uid: String(uid) }).catch(() => null);
}
/** 👀 El staff respondió un aviso de estas personas (o uno de cerrar): AUTOMÁTICO no actúa por OTRO aviso de lo mismo. */
async function visto(env, gid, uids) {
  await alObjeto(env, 'antiraid-visto', { gid, uids: (uids || []).map(String) }).catch(() => null);
}
const textoRestaurar = (j) => {
  const cuando = j.t ? ` (la copia es de <t:${Math.floor(j.t / 1000)}:R>)` : '';
  return j.error === 'sin_copia' ? '⚠️ Todavía no hay una copia del servidor: prende la copia y espera unos minutos.'
    : j.error === 'discord' ? '⚠️ No pude leer los canales y roles de ahora: prueba en un rato.'
      : j.error ? '⚠️ No pude restaurar: prueba en un rato.'
        // 🔴 (auditoría del 29/11/2026) un segundo toque, o con una restauración en curso, lo duplicaba todo
        : j.ya ? `♻️ Ya estoy restaurando: faltan **${j.faltan}**, de a ${RESTAURA_VUELTA} por minuto, y aviso al terminar.`
          : !(j.roles || j.canales) ? `♻️ No falta nada: todo lo de la copia sigue en el servidor${cuando}.`
            : `♻️ Restaurando **${j.roles}** roles y **${j.canales}** canales${cuando}: de a ${RESTAURA_VUELTA} por minuto, y aviso al terminar.`;
};
// ⚠️ una edición no cambia lo efímero: el bit va fuera del PATCH (el de V2 se queda)
// 🧱 un panel abierto ANTES del despliegue del 20/11/2026 es texto, y un mensaje sin el bit de V2 no se puede editar a V2:
// el PATCH fallaba en silencio y el dueño no veía el cambio (revisión). En ese caso va el panel nuevo aparte, efímero
const editar = (i, data) => {
  const viejo = i && i.type === 3 && i.message && !(Number(i.message.flags) & 32768) && data && (data.flags & 32768);
  if (viejo) {
    return fetch(`${API}/webhooks/${i.application_id}/${i.token}`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ allowed_mentions: { parse: [] }, ...data, flags: data.flags | 64 }) });
  }
  return fetch(`${API}/webhooks/${i.application_id}/${i.token}/messages/@original`, {
    method: 'PATCH', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ allowed_mentions: { parse: [] }, ...data, ...(data && data.flags !== undefined ? { flags: data.flags & ~64 } : {}) }) });
};
// 🧱 un aviso aparte, en el recuadro chico de los errores (V2, 20/11/2026)
const aparte = (i, txt) => fetch(`${API}/webhooks/${i.application_id}/${i.token}`, {
  method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify(V.avisoMsg(txt)) });
const diferir = (tipo, efimero) => new Response(JSON.stringify(efimero ? { type: tipo, data: { flags: 64 } } : { type: tipo }),
  { headers: { 'content-type': 'application/json' } });
export async function mandar(env, canal, cuerpo) {
  return dc(env, `/channels/${canal}/messages`, { method: 'POST', body: JSON.stringify({ allowed_mentions: { parse: [] }, ...cuerpo }) });
}
/**
 * Las invitaciones que el escudo deja pasar: las del propio servidor (con su URL personalizada), en las dos formas que agarra
 * la regla. 🔴 (auditoría del 29/11/2026) sólo iba `discord.gg/<código>`, así que `discord.com/invite/<código>` del propio
 * servidor se bloqueaba —y aislaba 10 minutos a quien lo compartía—. La vuelta la vuelve a pedir cada hora (las de «Invitar
 * gente» se crean todo el tiempo). `null` si Discord no contestó
 */
export async function invitacionesPropias(env, gid) {
  const out = [];
  const r = await dc(env, `/guilds/${gid}/invites`);
  if (!r.ok) return null;
  const ponga = (code) => { if (code) out.push('discord.gg/' + code, 'discord.com/invite/' + code); };
  const g = await dc(env, `/guilds/${gid}/vanity-url`);
  if (g.ok) ponga(((await g.json().catch(() => ({}))) || {}).code);
  const xs = ((await r.json().catch(() => [])) || []).filter((x) => x && x.code)
    // las permanentes primero (son las que el servidor publica en sus redes), después las más nuevas
    .sort((a, b) => (a.max_age === 0 ? 0 : 1) - (b.max_age === 0 ? 0 : 1) || Date.parse(b.created_at || 0) - Date.parse(a.created_at || 0));
  for (const x of xs) ponga(x.code);
  return out;
}
/** La lista que deja pasar la regla de invitaciones: las de la Liga primero, después las propias (Discord deja 100). */
export const listaPasan = (liga, propias) => [...new Set([...(liga || []).flatMap((x) => [x, String(x).replace(/^discord\.gg\//, 'discord.com/invite/')]),
  ...(propias || [])])].slice(0, 100);

/** `/antiraid`: el panel, sólo para el dueño. `h` trae lo del Worker: `luego`, `idDe`, `aviso`, `nombre`, `pasan`. */
export function comando(i, env, ctx, h) {
  const gid = i.guild_id;
  if (!gid) return h.aviso('`/antiraid` va **adentro del servidor** que quieres proteger.');
  h.luego(ctx, (async () => {
    try {
      const es = await puedeConfigurar(env, gid, h.idDe(i));
      if (es === null) return editar(i, V.avisoMsg('No pude preguntarle a Discord quién es el dueño del servidor: prueba en un rato.'));
      if (!es) return editar(i, V.avisoMsg('🛡️ El anti-raid lo configuran **sólo el dueño del servidor y Dlx**.'));
      return editar(i, panel(h.nombre, await leerCfg(env, gid), i.app_permissions, null, linkPermisos(i.application_id, gid)));
    } catch (e) { return editar(i, V.avisoMsg('Algo falló al abrir el anti-raid: prueba en un rato.')); }
  })());
  // 🧱 el primer mensaje ya en V2, con la franja (la regla del `/setup`: la edición sólo reemplaza piezas)
  return V.respuesta(4, V.momentoMsg('antiraid', true));
}

/** Los botones: `ar:<acción>` del panel (sólo el dueño) y `ar:x:<acción>:<gid>[:<uid>]` de un aviso (dueño o admin). */
export function componente(i, env, ctx, h) {
  const p = String((i.data && i.data.custom_id) || '').split(':');
  return p[1] === 'x' ? deAviso(i, env, ctx, h, p) : delPanel(i, env, ctx, h, p[1]);
}

//: el botón «Abrir el servidor» de un aviso
const botonAbrir = (gid) => ({ type: 2, style: 3, label: 'Abrir el servidor', custom_id: `ar:x:abrir:${gid}` });

function delPanel(i, env, ctx, h, que) {
  const gid = i.guild_id;
  if (!gid) return h.aviso('Esto va adentro de un servidor.');
  const vals = (i.data && i.data.values) || [];
  h.luego(ctx, (async () => {
    try {
      const es = await puedeConfigurar(env, gid, h.idDe(i));
      if (!es) {
        return aparte(i, es === null ? 'No pude preguntarle a Discord quién es el dueño: prueba en un rato.'
          : '🛡️ El anti-raid lo cambian **sólo el dueño del servidor y Dlx**.');
      }
      const cfg = await leerCfg(env, gid);
      cfg.pasan = (h.pasan || []).slice(0, 60);
      const ap = i.app_permissions;
      const aisla = tieneP(ap, P.ADMIN) || tieneP(ap, P.AISLAR);
      const nota = [];
      const pasan = async () => listaPasan(h.pasan, (await invitacionesPropias(env, gid)) || []);
      // 🔴 la vigilancia y el canal son de lo que dependen el castigo y el anti-bot: sin ellos se apagan, y se dice
      const apagaNuke = () => {
        if (cfg.castigo || cfg.antibot) nota.push('También apagué el castigo del anti-nuke y el anti-bot: leen el mismo registro que la vigilancia.');
        cfg.castigo = '';
        cfg.antibot = false;
      };
      if (que === 'escudo') {
        if (cfg.escudo && cfg.escudo.length) {
          // 🔴 (auditoría del 29/11/2026) decía «borré sus reglas» sin mirar: las que Discord no dejó borrar siguen andando, y
          // se recuerdan para poder apagarlas después
          const quedan = await apagarEscudo(env, gid, cfg.escudo);
          cfg.escudo = quedan;
          nota.push(quedan.length ? `⚠️ No pude borrar ${quedan.length} ${quedan.length === 1 ? 'regla' : 'reglas'} del escudo (al bot le falta ` +
            '**Gestionar servidor**, o Discord no contestó): siguen andando. Prueba de nuevo.' : 'Escudo apagado: borré sus reglas.');
        } else if (!tieneP(ap, P.ADMIN) && !tieneP(ap, P.SERVIDOR)) {
          nota.push('⚠️ Para el escudo el bot necesita **Gestionar servidor**.');
        } else {
          const { ids, ya } = await prenderEscudo(env, gid, cfg.canal, await pasan(), aisla);
          cfg.escudo = ids;
          nota.push(`Escudo prendido: ${ids.length} ${ids.length === 1 ? 'regla' : 'reglas'} de AutoMod.` +
            (ya.length ? ` No pude crear: ${ya.join(', ')} (o el servidor ya tiene una de ese tipo —Discord deja una sola— o al bot le falta un permiso).` : ''));
        }
      } else if (que === 'oleada') {
        cfg.oleada = !cfg.oleada && !!cfg.canal;
      } else if (que === 'staff') {
        if (!cfg.staff && !tieneP(ap, P.ADMIN) && !tieneP(ap, P.AUDITORIA)) {
          nota.push('⚠️ Para vigilar al staff el bot necesita **Ver el registro de auditoría**.');
        } else {
          cfg.staff = !cfg.staff && !!cfg.canal;
          if (!cfg.staff) apagaNuke();
        }
      } else if (que === 'auto') {
        if (!cfg.auto && (!cfg.canal || !(cfg.oleada || cfg.staff))) {
          nota.push('🤖 AUTOMÁTICO actúa sobre los avisos: primero prende la alarma de oleada o la vigilancia del staff.');
        } else {
          cfg.auto = !cfg.auto;
          // quién lo prendió: si fue Dlx, lo que AUTOMÁTICO haga lo dice (`NOTA_DLX`)
          cfg.por = cfg.auto && String(h.idDe(i)) === DLX ? 'dlx' : '';
          nota.push(cfg.auto ? '🤖 AUTOMÁTICO prendido (experimental): si nadie responde un aviso en ' + (ESPERA_AUTO_MS / 60000) +
            ' minutos, el bot hace lo más seguro.' : 'AUTOMÁTICO apagado: los avisos vuelven a esperar al staff.');
        }
      } else if (que === 'canal') {
        const nuevo = String(vals[0] || '');
        // 📭 el mismo canal, con «No puedo escribir ahí»: se vuelve a probar (le arreglaron los permisos) y, si anda, se borra la marca
        if (nuevo && nuevo === cfg.canal && cfg.canalMal) {
          const r = await mandar(env, nuevo, { content: '🛡️ Probando: los avisos del **anti-raid de la Liga Global** vuelven a llegar acá.' });
          if (r.ok) {
            await alObjeto(env, 'antiraid-canal-ok', { gid }).catch(() => null);
            cfg.canalMal = null;
            nota.push('📭 Listo: ya puedo escribir en <#' + nuevo + '>.');
          } else nota.push('⚠️ Todavía no puedo escribir en <#' + nuevo + '>: dale al bot permiso de ver y escribir ahí.');
        } else if (nuevo && nuevo !== cfg.canal) {
          const r = await mandar(env, nuevo, {
            content: '🛡️ Acá van a llegar los avisos del **anti-raid de la Liga Global**. Los botones de cada aviso los puede usar el dueño o un admin.' });
          if (!r.ok) {
            nota.push('⚠️ No puedo escribir en <#' + nuevo + '>: dale al bot permiso de ver y escribir ahí, y elígelo otra vez.');
          } else {
            cfg.canal = nuevo;
            cfg.canalMal = null;
            // las reglas avisan en un canal: si cambia, se rehacen. 🔴 Sólo si las viejas se borraron (auditoría del 29/11/2026):
            // si no, la de invitaciones —que Discord deja repetir— quedaba dos veces, y las otras tres avisando en el viejo
            if (cfg.escudo && cfg.escudo.length) {
              const n0 = cfg.escudo.length;
              const quedan = await apagarEscudo(env, gid, cfg.escudo);
              if (quedan.length) {
                cfg.escudo = quedan;
                nota.push('⚠️ No pude mover el escudo a este canal: sus reglas siguen avisando en el anterior. Apágalo y préndelo otra vez.');
              } else {
                // (segunda revisión del 29/11/2026) las que no se pudieron volver a crear se decían «prendidas»
                const { ids, ya } = await prenderEscudo(env, gid, nuevo, await pasan(), aisla);
                cfg.escudo = ids;
                // (tercera revisión del 29/11/2026) lo que ya fallaba al prenderlo —el servidor tiene su propia regla de ese tipo— no
                // se perdió: se avisa sólo si quedaron menos que antes, y si no quedó ninguna, que hay que prenderlo
                if (!ids.length) nota.push('⚠️ Al mover el escudo no pude crear sus reglas: quedó **apagado**. Préndelo otra vez (o al bot le falta **Gestionar servidor**).');
                else if (ids.length < n0) nota.push(`⚠️ Al mover el escudo no pude volver a crear ${n0 - ids.length} de sus reglas (${ya.join(', ')}). Apágalo y préndelo otra vez.`);
              }
            }
          }
        } else if (!nuevo) {
          cfg.canal = '';
          cfg.oleada = false;
          cfg.staff = false;
          cfg.auto = false;
          cfg.por = '';
          apagaNuke();
        }
      } else if (que === 'castigo') {
        const v = String(vals[0] || 'nada');
        const k = v === 'nada' ? '' : v;
        if (!CASTIGOS.includes(k)) nota.push('No sé qué castigo es ése.');
        else if (k && !cfg.canal) nota.push('⚠️ Primero elige el canal de los avisos (página anterior).');
        else {
          cfg.castigo = k;
          if (k && !cfg.staff) cfg.staff = true;
          nota.push(k ? `🧨 Anti-nuke: **${NOMBRE_CASTIGO[k]}** a quien se pase del límite desde ahora (nunca al dueño ni a la lista de confianza).` : 'Anti-nuke en «sólo avisar».');
        }
      } else if (que === 'antibot') {
        if (!cfg.antibot && !cfg.canal) nota.push('⚠️ Primero elige el canal de los avisos (página anterior).');
        else {
          cfg.antibot = !cfg.antibot;
          if (cfg.antibot && !cfg.staff) cfg.staff = true;
          nota.push(cfg.antibot ? '🤖 Anti-bot prendido: un bot que agregue alguien de afuera de la lista de confianza sale al instante.' : 'Anti-bot apagado.');
        }
      } else if (que === 'copia') {
        cfg.copia = !cfg.copia;
        nota.push(cfg.copia ? '💾 Copia prendida: la primera sale en el próximo minuto, y después cada 6 horas.' : 'Copia apagada (la última que hice se queda).');
      } else if (que === 'copiaok') {
        await alObjeto(env, 'antiraid-copia-ok', { gid });
        nota.push('💾 Listo: la próxima vuelta guarda la copia como está ahora.');
      } else if (que === 'confianza') {
        const rs = (i.data && i.data.resolved && i.data.resolved.roles) || {};
        cfg.confianza = vals.map((x) => String(x)).filter((x) => /^\d{5,25}$/.test(x)).map((x) => (rs[x] ? 'r' : 'u') + x).slice(0, CONFIANZA_MAX);
        nota.push(cfg.confianza.length ? `Lista de confianza: ${cfg.confianza.length}.` : 'Lista de confianza vacía.');
      } else if (que === 'restaurar') {
        nota.push(textoRestaurar(await restaurarPedir(env, gid, h.idDe(i))));
      } else if (que === 'cerrar') {
        const c = await cerrar(env, gid);
        if (c.ok) {
          // el nivel de antes del PRIMER cierre (si ya estaba cerrado, el de ahora es el 4 que puso el bot)
          cfg.cerrado = { hasta: c.hasta, nivel: cfg.cerrado && Number.isInteger(cfg.cerrado.nivel) ? cfg.cerrado.nivel : c.nivel };
          nota.push('🚨 Servidor cerrado' + (c.invitaciones ? '' : ' (las invitaciones no se pudieron pausar)') +
            (c.verificacion ? '' : ' (la verificación no se pudo subir)') + '.');
          if (cfg.canal) {
            await mandar(env, cfg.canal, { content: `🚨 <@${h.idDe(i)}> cerró el servidor con el anti-raid: ` +
              (c.invitaciones ? 'invitaciones y mensajes directos en pausa' : '⚠️ las invitaciones **no** se pudieron pausar') +
              `${c.verificacion ? ', verificación al máximo' : ''}, hasta <t:${Math.floor(Date.parse(c.hasta) / 1000)}:t> ` +
              '(se abre con el botón, o solo a esa hora).', components: [{ type: 1, components: [botonAbrir(gid)] }] });
          }
        } else nota.push('⚠️ No pude cerrar: el bot necesita **Gestionar servidor**.');
      } else if (que === 'abrir') {
        const nivel = cfg.cerrado ? cfg.cerrado.nivel : null;
        const sinCierre = !cfg.cerrado;
        const a = await abrir(env, gid, nivel);
        if (a.ok) {
          cfg.cerrado = null;
          nota.push('Servidor abierto otra vez: ' + textoAbierto(a, nivel, sinCierre) + '.');
        } else if (a.invitaciones && cfg.cerrado) {
          // 🔴 a medias (auditoría del 29/11/2026): se olvidaba el nivel de antes con la verificación todavía arriba. Queda
          // vencido, así la vuelta lo reintenta cada 10 minutos
          cfg.cerrado = { ...cfg.cerrado, hasta: new Date().toISOString() };
          nota.push('⚠️ ' + textoAbierto(a, nivel) + '.');
        } else nota.push('⚠️ No pude abrir: el bot necesita **Gestionar servidor**.');
      }
      const guardado = (que === 'pag1' || que === 'pag2' || que === 'restaurar' || que === 'copiaok') ? cfg : await guardarCfg(env, gid, cfg, CAMPOS[que] || []);
      if (PAG2.has(que)) return editar(i, panel2(h.nombre, guardado || cfg, ap, nota, await copiaVer(env, gid)));
      return editar(i, panel(h.nombre, guardado || cfg, ap, nota, linkPermisos(i.application_id, gid)));
    } catch (e) { return aparte(i, 'Algo falló: prueba de nuevo.'); }
  })());
  return diferir(6);
}

function deAviso(i, env, ctx, h, p) {
  const [, , que, gid, uid0, sj] = p;
  // `revertir` lleva en el lugar del uid el rol y lo que ganó: `<rol>~<bits>`
  const [uid, bits] = String(uid0 || '').split('~');
  const sujetos = String(sj || '').split('.').filter(Boolean);
  if (!gid || i.guild_id !== gid) return h.aviso('Ese aviso es de otro servidor.');
  if (!puedeResponder(i)) return h.aviso('Los botones del anti-raid los usan el dueño o un admin.');
  h.luego(ctx, (async () => {
    try {
      const quien = h.idDe(i);
      const yo = String(i.application_id || '');
      // 🔴 el aviso habla de vos: lo contesta otro (pasada del 19/10/2026). El dueño, sí: AUTOMÁTICO nunca lo toca
      const dueno = sujetos.includes(String(quien)) ? await esDueno(env, gid, quien) : null;
      if (sujetos.includes(String(quien)) && !dueno) {
        return aparte(i, '🛡️ Este aviso habla de ti: lo responde otra persona del staff o el dueño del servidor.');
      }
      const noAlcanza = (al, uid2) => aparte(i, al === null ? 'No pude preguntarle a Discord por los roles: prueba en un rato.'
        : `🛡️ Eso lo hace el dueño o alguien con un rol más alto que el de <@${uid2}> (el bot no lo hace por quien no llega).`);
      const id = (x) => /^\d{5,25}$/.test(String(x || ''));
      // 👀 cualquier botón de un aviso es «el staff lo vio»: AUTOMÁTICO no actúa por OTRO aviso de las mismas personas (auditoría
      // del 29/11/2026: contestar el segundo aviso de alguien no frenaba lo que esperaba en el primero). Sin sujetos, el de cerrar
      const marcar = () => visto(env, gid, sujetos.length ? sujetos : ['cerrar']);
      // 🔴 ANTES de actuar (segunda revisión del 29/11/2026): la vuelta podía estar por actuar sobre otro aviso de lo mismo, y la
      // marca llegaba tarde. Y con los botones de deshacer el aviso queda con la misma cantidad de botones: la marca es lo que vale.
      // 🔴 Pero DESPUÉS de los chequeos (tercera revisión): un clic rechazado («no llegas») o que falló por Discord apagaba a
      // AUTOMÁTICO sin que nadie hiciera nada. `marcarYa()` marca una vez, justo antes de tocar Discord
      let marcado = false;
      const marcarYa = async () => { if (!marcado) { marcado = true; await marcar(); } };
      let linea = '', ok = true, queda = false;
      const extra = [];   // botones nuevos para el aviso (lo de deshacer lo que se acaba de hacer)
      if (que === 'cerrar') {
        const cfg = await leerCfg(env, gid);
        await marcarYa();
        const c = await cerrar(env, gid);
        ok = c.ok;
        if (ok) {
          cfg.cerrado = { hasta: c.hasta, nivel: cfg.cerrado && Number.isInteger(cfg.cerrado.nivel) ? cfg.cerrado.nivel : c.nivel };
          await guardarCfg(env, gid, cfg, ['cerrado']);
          // 🔴 con el botón para abrir ahí mismo (auditoría del 29/11/2026: mandaba a `/antiraid`, que es sólo del dueño)
          linea = `🚨 <@${quien}> cerró el servidor hasta <t:${Math.floor(Date.parse(c.hasta) / 1000)}:t>` +
            (c.invitaciones ? '' : ' (⚠️ las invitaciones **no** se pudieron pausar)') +
            (c.verificacion ? '' : ' (la verificación no se pudo subir)') + ': se abre con el botón, o solo a esa hora.';
          extra.push(botonAbrir(gid));
        } else linea = '⚠️ No pude cerrar: el bot necesita **Gestionar servidor**.';
      } else if (que === 'roles' && id(uid)) {
        const out = {};
        const al = await alcanza(env, gid, i, uid, [], out);
        if (!al) return noAlcanza(al, uid);
        // los roles que tenía, para «Devolver los roles» (auditoría del 29/11/2026: a mano no se guardaban)
        let actuales = out.suyos;
        if (!actuales) {
          const rm = await dc(env, `/guilds/${gid}/members/${uid}`);
          // 🔴 sin leerlos no se sacan (segunda revisión del 29/11/2026): se sacaban igual y no había qué devolver
          if (!rm.ok && rm.status !== 404) return aparte(i, `No pude leer los roles de <@${uid}>: prueba en un rato.`);
          actuales = rm.ok ? ((((await rm.json().catch(() => ({}))) || {}).roles) || []).map(String) : [];
        }
        await marcarYa();
        const s = await sacarRoles(env, gid, uid, { yo, actuales });
        ok = s.ok;
        if (ok && rolesSacados(actuales, s).length) {
          await alObjeto(env, 'antiraid-dev', { gid, uid, roles: rolesSacados(actuales, s) }).catch(() => null);
          extra.push({ type: 2, style: 2, label: 'Devolver los roles', custom_id: `ar:x:devolver:${gid}:${uid}${sufijo(sujetos)}` });
        }
        linea = ok ? `🧹 <@${quien}> le sacó los roles a <@${uid}>${quedaron(s)}.`
          : `⚠️ No pude sacarle los roles a <@${uid}>: ${s.estado === 403
            ? 'su rol está más arriba que el del bot, o el bot no tiene **Gestionar roles**' : 'Discord no me dejó'}.`;
      } else if ((que === 'desbanear' || que === 'desaislar') && id(uid)) {
        // 🔴 sacar un aislamiento depende de la jerarquía (auditoría del 29/11/2026): el bot no lo hace por quien no llega
        if (que === 'desaislar') {
          const al = await alcanza(env, gid, i, uid);
          if (!al) return noAlcanza(al, uid);
        }
        await marcarYa();
        const s = que === 'desbanear' ? await dc(env, `/guilds/${gid}/bans/${uid}`, { method: 'DELETE' })
          : await dc(env, `/guilds/${gid}/members/${uid}`, { method: 'PATCH', body: JSON.stringify({ communication_disabled_until: null }) });
        ok = s.ok || (s.status === 404 && que === 'desbanear');
        linea = !ok && s.status === 404 ? `⚠️ <@${uid}> no está en el servidor: el aislamiento sigue si vuelve. Cuando vuelva, toca otra vez.`
          : ok ? (que === 'desbanear' ? `↩️ <@${quien}> desbaneó a <@${uid}>.` : `↩️ <@${quien}> le sacó el aislamiento a <@${uid}>.`)
          : `⚠️ No pude ${que === 'desbanear' ? 'desbanear' : 'sacarle el aislamiento'} a <@${uid}>: Discord no me dejó.`;
      } else if ((que === 'limpiaC' || que === 'limpiaR') && id(uid)) {
        // 🧹 lo que creó esa persona desde una hora antes del AVISO (no del clic: si alguien contestaba tarde, «no queda nada»
        // con la basura todavía ahí; y a tiempo borraba también lo legítimo de antes), y sólo lo que todavía existe
        const canal = que === 'limpiaC';
        // 📚 hasta tres páginas del registro (segunda revisión del 29/11/2026): con más de 100 creados, «no queda nada» con basura ahí
        const mid0 = String((i.message && i.message.id) || '');
        const desde0 = (/^\d{5,25}$/.test(mid0) ? instante(mid0) : Date.now()) - LIMPIA_MS;
        // (tercera revisión del 29/11/2026) primero lo que existe, y se sigue para atrás mientras lo de cada página ya no exista: con
        // más de 300 creados, las tres páginas de siempre se quedaban sin nada vivo y decía «no queda nada» con basura más vieja
        const rv = await dc(env, canal ? `/guilds/${gid}/channels` : `/guilds/${gid}`);
        const vivo = rv.ok ? await rv.json().catch(() => (canal ? [] : {})) : null;
        const existe = new Set(((canal ? vivo : (vivo || {}).roles) || []).map((x) => String(x.id)));
        const entradas = [];
        let r = null, antesDe = '', masViejo = false;
        for (let pag = 0; rv.ok && pag < 8; pag++) {
          r = await dc(env, `/guilds/${gid}/audit-logs?user_id=${uid}&action_type=${canal ? 10 : 30}&limit=100${antesDe ? '&before=' + antesDe : ''}`);
          if (!r.ok) break;
          const es = (((await r.json().catch(() => ({}))) || {}).audit_log_entries || []).filter((e) => e && e.id);
          entradas.push(...es);
          if (es.length < 100) { masViejo = true; break; }
          antesDe = es.reduce((mn, e) => (!mn || BigInt(e.id) < BigInt(mn) ? String(e.id) : mn), '');
          if (instante(antesDe) < desde0) { masViejo = true; break; }
          if (entradas.filter((e) => e.target_id && existe.has(String(e.target_id))).length >= LIMPIA_MAX) break;
        }
        if (!rv.ok || !r || !r.ok) {
          ok = false;
          linea = '⚠️ No pude leer el registro de auditoría o lo que hay en el servidor.';
        } else {
          const desde = desde0;
          let ids = [...new Set(entradas.filter((e) => e.target_id && instante(e.id) >= desde).map((e) => String(e.target_id)))].filter((x) => existe.has(x));
          // 🔴 un rol de más arriba no se borra por quien no llega (auditoría del 29/11/2026): el bot lo hacía con su rango
          let altos = 0;
          if (!canal) {
            const tope = topeDe(vivo, i);
            const pos = new Map(((vivo || {}).roles || []).map((x) => [String(x.id), Number(x.position) || 0]));
            const bajos = ids.filter((x) => (pos.get(x) || 0) < tope);
            altos = ids.length - bajos.length;
            ids = bajos;
          }
          const aBorrar = ids.slice(0, LIMPIA_MAX);
          let n = 0;
          if (aBorrar.length) await marcarYa();
          for (const x of aBorrar) if ((await dc(env, canal ? `/channels/${x}` : `/guilds/${gid}/roles/${x}`, { method: 'DELETE' })).ok) n++;
          const quedan = ids.length - n;
          ok = n === aBorrar.length && !quedan && masViejo;
          queda = quedan > 0 || !masViejo;
          const que2 = (k) => (canal ? (k === 1 ? 'canal' : 'canales') : (k === 1 ? 'rol' : 'roles'));
          const resto = quedan ? ` (quedan${masViejo ? '' : ' al menos'} ${quedan}: tócalo otra vez)` : !masViejo ? ' (puede haber más de antes: tócalo otra vez)' : '';
          linea = (ids.length ? `🧹 <@${quien}> borró ${n} ${que2(n)} que creó <@${uid}>${resto}.`
            : masViejo ? `🧹 No queda nada de lo que creó <@${uid}> desde una hora antes del aviso.`
              : `🧹 En lo último del registro no queda nada vivo de lo que creó <@${uid}>, pero hay más de antes que no llegué a leer: tócalo otra vez.`) +
            (altos ? ` ${altos} ${que2(altos)} más ${altos === 1 ? 'está' : 'están'} a la altura de tu rol o más arriba: los borra el dueño o alguien más arriba.` : '');
        }
      } else if (que === 'restaurar') {
        await marcarYa();
        const j = await restaurarPedir(env, gid, quien);
        ok = !j.error;
        linea = textoRestaurar(j);
      } else if (que === 'hooks' && id(uid)) {
        // 🪝 los webhooks que creó esa persona desde una hora antes del aviso (no los de cualquier fecha: un admin tiene los de
        // sus integraciones de hace meses), y si quedan más, el botón se queda
        const r = await dc(env, `/guilds/${gid}/webhooks`);
        if (!r.ok) {
          ok = false;
          linea = '⚠️ No pude ver los webhooks: el bot necesita **Gestionar webhooks**.';
        } else {
          const mid = String((i.message && i.message.id) || '');
          const desde = (/^\d{5,25}$/.test(mid) ? instante(mid) : Date.now()) - LIMPIA_MS;
          const suyos = ((await r.json().catch(() => [])) || []).filter((w) => w && w.user && String(w.user.id) === String(uid)
            && /^\d{5,25}$/.test(String(w.id)) && instante(String(w.id)) >= desde);
          const aBorrar = suyos.slice(0, HOOKS_MAX);
          let n = 0;
          if (aBorrar.length) await marcarYa();
          for (const w of aBorrar) if ((await dc(env, `/webhooks/${w.id}`, { method: 'DELETE' })).ok) n++;
          const quedan = suyos.length - n;
          ok = n === aBorrar.length && !quedan;
          queda = quedan > 0;
          linea = suyos.length ? `🪝 <@${quien}> borró ${n} ${n === 1 ? 'webhook' : 'webhooks'} de <@${uid}>` + (quedan ? ` (quedan ${quedan}: tócalo otra vez).` : '.')
            : `🪝 <@${uid}> no tiene webhooks nuevos en el servidor.`;
        }
      } else if (que === 'echar' && id(uid)) {
        // 🤖 sacar un bot (auditoría del 29/11/2026): se confirma que ES un bot, para que el botón nunca eche a una persona
        const al = await alcanza(env, gid, i, uid);
        if (!al) return noAlcanza(al, uid);
        const rm = await dc(env, `/guilds/${gid}/members/${uid}`);
        const mb = rm.ok ? await rm.json().catch(() => ({})) : {};
        if (rm.status === 404) linea = `🤖 <@${uid}> ya no está en el servidor.`;
        else if (!rm.ok) { ok = false; linea = '⚠️ No pude leer a ese bot: prueba en un rato.'; }
        else if (!(mb.user && mb.user.bot)) { ok = false; linea = '⚠️ Esa cuenta no es un bot: este botón sólo saca bots.'; }
        else {
          await marcarYa();
          const d = await dc(env, `/guilds/${gid}/members/${uid}`, { method: 'DELETE' });
          ok = d.ok || d.status === 404;
          linea = ok ? `🤖 <@${quien}> sacó al bot <@${uid}>.` : '⚠️ No pude sacar al bot: el bot necesita **Expulsar miembros** y un rol más alto que el suyo.';
        }
      } else if (que === 'confia' && id(uid)) {
        // 🤝 ponerlo en la lista de confianza: es la lista del panel, así que sólo el dueño o Dlx
        const es = await puedeConfigurar(env, gid, quien);
        if (!es) return aparte(i, es === null ? 'No pude preguntarle a Discord quién es el dueño: prueba en un rato.' : '🤝 La lista de confianza la cambian **sólo el dueño del servidor y Dlx**.');
        const cfg = await leerCfg(env, gid);
        const lista = cfg.confianza || [];
        if (!lista.includes('u' + uid)) {
          if (lista.length >= CONFIANZA_MAX) { ok = false; linea = `⚠️ La lista de confianza ya tiene ${CONFIANZA_MAX}: saca a alguien en \`/antiraid\`.`; }
          else {
            cfg.confianza = [...lista, 'u' + uid];
            ok = !!(await guardarCfg(env, gid, cfg, ['confianza']));
          }
        }
        if (ok && !linea) linea = `🤝 <@${quien}> puso a <@${uid}> en la lista de confianza: el anti-nuke y el anti-bot ya no lo tocan.`;
      } else if ((que === 'revertir' || que === 'revertirC') && id(uid)) {
        // 🚪 sacarle a @everyone (o al rol) lo peligroso que ganó; cambiar los permisos de un rol depende de la jerarquía
        const canal = que === 'revertirC';
        let x;
        if (!canal && uid !== gid) {
          const rg = await dc(env, `/guilds/${gid}`);
          if (!rg.ok) return noAlcanza(null, uid);
          const g = await rg.json().catch(() => ({}));
          const pos = new Map(((g || {}).roles || []).map((r) => [String(r.id), Number(r.position) || 0]));
          if (topeDe(g, i) <= (pos.get(uid) || 0)) {
            return aparte(i, `🛡️ Eso lo hace el dueño o alguien con un rol más alto que <@&${uid}> (el bot no lo hace por quien no llega).`);
          }
        }
        await marcarYa();
        // (tercera revisión del 29/11/2026) lo ganado también en el de un canal: si no, sacaba lo que @everyone ya tenía ahí
        x = await quitarPeligro(env, gid, canal ? { tipo: 'permisoCanal', canal: uid, gano: bits || '' } : { tipo: 'permiso', rol: uid, gano: bits || '' });
        ok = x.ok;
        linea = x.linea ? x.linea.replace(/^🚪 /, `🚪 <@${quien}>: `) : '🚪 Ya no tenía esos permisos.';
      } else if (que === 'abrir') {
        const cfg = await leerCfg(env, gid);
        const nivel = cfg.cerrado ? cfg.cerrado.nivel : null;
        const sinCierre = !cfg.cerrado;
        await marcarYa();
        const a = await abrir(env, gid, nivel);
        ok = a.ok;
        if (ok) {
          cfg.cerrado = null;
          if (!sinCierre) await guardarCfg(env, gid, cfg, ['cerrado']);
          linea = `🔓 <@${quien}> abrió el servidor otra vez: ${textoAbierto(a, nivel, sinCierre)}.`;
        } else if (a.invitaciones && cfg.cerrado) {
          cfg.cerrado = { ...cfg.cerrado, hasta: new Date().toISOString() };
          await guardarCfg(env, gid, cfg, ['cerrado']);
          linea = '⚠️ ' + textoAbierto(a, nivel) + '.';
        } else linea = '⚠️ No pude abrir: el bot necesita **Gestionar servidor**.';
      } else if (que === 'devolver' && id(uid)) {
        // 🤖 los roles que se le sacaron (AUTOMÁTICO, el anti-nuke o el botón): los guardó el objeto
        const r = await alObjeto(env, 'antiraid-devolver', { gid, uid });
        const j = r.ok ? ((await r.json().catch(() => ({}))) || {}) : {};
        const guardados = (j.roles || []).map(String).filter((x) => id(x) && x !== gid);
        if (j.ya) {
          linea = `↩️ A <@${uid}> ya le devolvieron los roles.`;
        } else if (!guardados.length) {
          ok = false;
          linea = `⚠️ No tengo guardados los roles de <@${uid}>: hay que devolvérselos a mano.`;
        } else {
          const out = {};
          const al = await alcanza(env, gid, i, uid, guardados, out);
          if (!al) return noAlcanza(al, uid);
          // 🔴 SE SUMAN A LOS QUE TIENE (auditoría del 29/11/2026): el PATCH reemplaza la lista entera, así que borraba los
          // roles que le dieron después; y un rol manejado (Server Booster) que ya no le corresponde lo hacía fallar todo
          let actuales = out.suyos;
          if (!actuales) {
            const rm = await dc(env, `/guilds/${gid}/members/${uid}`);
            // 🔴 sin leer los de ahora, el PATCH (que reemplaza la lista) borraba los que le dieron después
            if (!rm.ok && rm.status !== 404) return aparte(i, `No pude leer los roles de <@${uid}>: prueba en un rato.`);
            actuales = rm.ok ? ((((await rm.json().catch(() => ({}))) || {}).roles) || []).map(String) : null;
          }
          if (actuales === null) {
            ok = false;
            linea = `⚠️ <@${uid}> todavía no volvió al servidor: cuando vuelva, toca otra vez.`;
          } else {
            const g = out.g || {};
            const manejado = new Set((g.roles || []).filter((x) => x.managed).map((x) => String(x.id)));
            const existe = new Set((g.roles || []).map((x) => String(x.id)));
            const roles = [...new Set([...actuales, ...guardados.filter((x) => !manejado.has(x) && (!existe.size || existe.has(x)))])];
            await marcarYa();
            const s = await dc(env, `/guilds/${gid}/members/${uid}`, { method: 'PATCH', body: JSON.stringify({ roles }) });
            ok = s.ok;
            if (ok) {
              await alObjeto(env, 'antiraid-devuelto', { gid, uid }).catch(() => null);
              // quien era sujeto del aviso no se acepta a sí mismo (llega acá sólo si es el dueño)
              if (!sujetos.includes(String(quien)) || dueno) await aceptar(env, gid, uid);
            }
            linea = ok ? `↩️ <@${quien}> le devolvió los roles a <@${uid}>.`
              : s.status === 404 ? `⚠️ <@${uid}> todavía no volvió al servidor: cuando vuelva, toca otra vez.`
                : `⚠️ No pude devolverle los roles a <@${uid}>: ${s.status === 403 ? 'alguno está más arriba que el del bot' : 'Discord no me dejó'}.`;
          }
        }
      } else if (que === 'ok') {
        linea = `✅ <@${quien}> lo vio.`;
        // 🎯 un rol dado que el staff ya vio: esa persona queda aceptada y no se vuelve a avisar por ella (29/11/2026)
        const tit = String((((i.message || {}).embeds || [])[0] || {}).title || '');
        if (/rol peligroso/.test(tit) && sujetos.length) await aceptar(env, gid, sujetos[sujetos.length - 1]);
      } else return aparte(i, 'No sé qué botón es ése.');
      await marcarYa();
      const m = i.message || {};
      // 🔴 un mensaje sin embed (lo que AUTOMÁTICO dijo cuando el aviso no estaba) lleva la línea en el texto (auditoría del
      // 29/11/2026: no quedaba quién devolvió los roles ni si salió bien)
      const conEmb = (m.embeds || []).length > 0;
      const cuerpo = conEmb ? { embeds: m.embeds.map((e, k) => (k ? e : { ...e, description: String(e.description || '') + '\n\n' + linea })) }
        : { content: String(m.content || '').slice(0, Math.max(0, 1990 - linea.length)) + '\n' + linea };
      // el botón usado se va (y todos, con «Ya lo vimos», menos los de deshacer lo que ya se hizo: «Devolver los roles», «Abrir
      // el servidor», «Desbanear» y «Sacarle el aislamiento»); si falló o quedó algo, se queda para reintentar
      const deshacer = (b) => /^ar:x:(devolver|abrir|desbanear|desaislar):/.test(String(b.custom_id || ''));
      const usado = (b) => String(b.custom_id || '').startsWith('ar:x:' + que + ':');
      const viejos = ((((m.components || [])[0] || {}).components) || [])
        .filter((b) => (que === 'ok' ? deshacer(b) : !(ok && !queda && usado(b))))
        .filter((b) => !extra.some((x) => x.custom_id === b.custom_id));
      const botones = [...extra, ...viejos].slice(0, 5);
      return editar(i, { ...cuerpo, components: botones.length ? [{ type: 1, components: botones }] : [] });
    } catch (e) { return aparte(i, 'Algo falló: prueba de nuevo.'); }
  })());
  return diferir(6);
}
