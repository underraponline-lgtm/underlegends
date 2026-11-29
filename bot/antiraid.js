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
//: cuánto dura una persona aceptada por el staff («Ya lo vimos» en un aviso de rol, «Devolver los roles»)
export const ACEPTADO_MS = 90 * 24 * 3600e3;
//: los botones «Borrar los canales / roles que creó»: hasta cuántos y de hace cuánto
export const LIMPIA_MAX = 20;
export const LIMPIA_MS = 60 * 60 * 1000;

const dc = (env, ruta, op = {}) => {
  gasto.n++;
  return fetch(API + ruta, {
    ...op,
    headers: {
      authorization: 'Bot ' + env.DISCORD_TOKEN, 'content-type': 'application/json',
      'x-audit-log-reason': encodeURIComponent('Liga Global · anti-raid'), ...(op.headers || {}),
    },
  });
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
export async function alcanza(env, gid, i, uid, devolver = []) {
  const quien = String((i.member && i.member.user && i.member.user.id) || '');
  const rg = await dc(env, `/guilds/${gid}`);
  if (!rg.ok) return null;
  const g = await rg.json().catch(() => ({}));
  const dueno = String(g.owner_id || '');
  if (dueno && dueno === quien) return true;
  if (!dueno || dueno === String(uid)) return false;
  const pos = new Map((g.roles || []).map((r) => [String(r.id), Number(r.position) || 0]));
  const tope = (ids) => Math.max(0, ...(ids || []).map((x) => pos.get(String(x)) || 0));
  const rm = await dc(env, `/guilds/${gid}/members/${uid}`);
  const suyos = rm.ok ? (((await rm.json().catch(() => ({}))) || {}).roles || []) : [];
  return tope((i.member && i.member.roles) || []) > tope([...suyos, ...devolver]);
}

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
  const cerrado = c.cerrado && Date.parse(c.cerrado.hasta || '') > Date.now();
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
    linea(`**4 · Botón de pánico** · ${cerrado ? `🚨 **cerrado** hasta <t:${Math.floor(Date.parse(c.cerrado.hasta) / 1000)}:t>` : 'abierto'}`,
      `Pausa las invitaciones y los mensajes directos del servidor (hasta ${PANICO_H} h) y pone la verificación al máximo. ` +
      '**Abrir** lo deja como estaba.', cerrado
        ? { type: 2, style: 3, label: 'Abrir el servidor', custom_id: 'ar:abrir' }
        : { type: 2, style: 4, label: 'Cerrar el servidor', custom_id: 'ar:cerrar', disabled: sinServidor }),
    linea(`**5 · AUTOMÁTICO** _(experimental)_ · ${ON(prendido.auto)}${c.auto && c.por === 'dlx' ? ' · lo prendió **Dlx**' : ''}`,
      `Si **nadie responde** un aviso en ${ESPERA_AUTO_MS / 60000} minutos, actúa: con una oleada cierra el servidor; si no, ` +
      'le saca los roles a la cuenta en peligro o a quien hace el daño (se devuelven con un botón). **Nunca expulsa ni banea**.',
    btn('auto', c.auto ? 'Apagar AUTOMÁTICO' : 'Prender AUTOMÁTICO', { disabled: apagado.auto })),
    V.SEP,
    V.T(`**Canal de los avisos** · ${c.canal ? `<#${c.canal}>` : '**elige uno abajo** (sin canal, la 2 y la 3 no pueden avisar)'}`),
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
  // un solo azul, como en la página 1: lo primero apagado que se puede prender
  const azul = !sinCanal && !c.antibot ? 'antibot' : !c.copia ? 'copia' : '';
  const btn = (k, label, on, extra = {}) => ({ type: 2, style: k === azul ? 1 : 2, label, custom_id: 'ar:' + k, ...extra });
  const linea = (t, sub, b) => V.seccion(t + '\n-# ' + sub, b);
  const conf = (c.confianza || []).map((x) => (x[0] === 'r' ? `<@&${x.slice(1)}>` : `<@${x.slice(1)}>`));
  const dentro = [
    V.T(`### Anti-nuke de ${nombre}\n-# Lo que el bot hace **solo y al instante** cuando alguien hace algo muy peligroso. Nunca toca al **dueño** ` +
      'ni a la **lista de confianza**: con ellos sólo avisa (a ellos también les pueden robar la cuenta). Siempre deja un botón para deshacer.' +
      (sinCanal ? '\n⚠️ Primero elige el **canal de los avisos** en la página anterior.' : '') +
      (falta.length ? '\n⚠️ **Al bot le falta:** ' + falta.join(' · ') + '.' : '')),
    V.SEP,
    V.T(`**6 · Castigo del anti-nuke** · ${NOMBRE_CASTIGO[c.castigo || '']}\n-# Para quien borra o crea canales y roles en masa, expulsa, ` +
      'banea o aísla en masa, crea webhooks en masa, le saca los roles al staff, saca un bot de confianza, cambia la URL del servidor, ' +
      'le baja la seguridad o le da permisos peligrosos a un rol o a @everyone. **Uno o dos** canales borrados son un accidente: avisa ' +
      `desde **${BORRADOS}** en 3 minutos o **${LENTO.borra}** en 10; expulsiones y baneos desde **${MASIVO}** (o ${LENTO.echa} en 10).`),
    linea(`**7 · Anti-bot** · ${ON(c.antibot)}`, 'Si alguien que no es el dueño ni está en la lista de confianza agrega un bot, lo saco ' +
      'al instante. Así entra el bot de un atacante, o uno con Administrador.', btn('antibot', c.antibot ? 'Apagar el anti-bot' : 'Prender el anti-bot', c.antibot, { disabled: sinCanal && !c.antibot })),
    linea(`**8 · Copia del servidor** · ${ON(c.copia)}`, 'Cada 6 horas guardo los canales y los roles (nombres, categorías y permisos; no ' +
      'los mensajes). Si borran algo, «Restaurar lo borrado» lo vuelve a crear.' +
      (copia && copia.t ? ` Última: <t:${Math.floor(copia.t / 1000)}:R>, ${copia.canales} canales y ${copia.roles} roles.` : ''),
    btn('copia', c.copia ? 'Apagar la copia' : 'Prender la copia', c.copia)),
    copia && copia.t ? linea('**Restaurar lo borrado**', 'Crea de nuevo los canales y roles de la copia que ya no están, con sus ' +
      `permisos. De a ${RESTAURA_VUELTA} por minuto.`, { type: 2, style: 2, label: '♻️ Restaurar', custom_id: 'ar:restaurar' }) : null,
    V.SEP,
    V.T(`**9 · Lista de confianza** · ${conf.length ? conf.join(' ') : 'nadie todavía'}\n-# Elige abajo a los admins de verdad y a **los ` +
      'otros bots de seguridad** (o sus roles). Con ellos el anti-nuke y el anti-bot sólo avisan.'),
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

export async function apagarEscudo(env, gid, ids) {
  for (const id of ids || []) await dc(env, `/guilds/${gid}/auto-moderation/rules/${id}`, { method: 'DELETE' });
}

// ── 4 · el pánico ────────────────────────────────────────────────────────────────────────────────────────────────────
export async function cerrar(env, gid, horas = PANICO_H) {
  const g = await (await dc(env, `/guilds/${gid}`)).json().catch(() => ({}));
  const hasta = new Date(Date.now() + horas * 3600e3).toISOString();
  const a = await dc(env, `/guilds/${gid}/incident-actions`, {
    method: 'PUT', body: JSON.stringify({ invites_disabled_until: hasta, dms_disabled_until: hasta }) });
  const v = await dc(env, `/guilds/${gid}`, { method: 'PATCH', body: JSON.stringify({ verification_level: 4 }) });
  return { ok: a.ok || v.ok, invitaciones: a.ok, verificacion: v.ok, hasta, nivel: Number.isInteger(g.verification_level) ? g.verification_level : 1 };
}

export async function abrir(env, gid, nivel) {
  const a = await dc(env, `/guilds/${gid}/incident-actions`, {
    method: 'PUT', body: JSON.stringify({ invites_disabled_until: null, dms_disabled_until: null }) });
  const v = await dc(env, `/guilds/${gid}`, { method: 'PATCH', body: JSON.stringify({ verification_level: Number.isInteger(nivel) ? nivel : 1 }) });
  return { ok: a.ok || v.ok };
}

/** Le saca todos los roles a alguien (desde un aviso). Falla si su rol está más arriba que el del bot. */
export async function sacarRoles(env, gid, uid) {
  const r = await dc(env, `/guilds/${gid}/members/${uid}`, { method: 'PATCH', body: JSON.stringify({ roles: [] }) });
  return { ok: r.ok, estado: r.status };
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
 */
export function riesgos(entradas, usuarios, peligrosos, yo, ventana = VENTANA_MS, gid = '', permisos = {}) {
  const out = [];
  const por = {};
  // 🔴 la lista de roles peligrosos se pide cada 10 minutos, así que un rol CREADO con Administrador y dado enseguida no
  // estaba (pasada del 19/10/2026): lo que el registro trae, en orden, la agranda
  const pel = new Set(peligrosos);
  // 🤖 los bots agregados en esta tanda: el rol con permisos que crea Discord al agregarlos (el «manejado») no es un ataque
  // de quien lo agregó. Antes salía como «creó un rol con permisos de administrar» y, con AUTOMÁTICO, a los 2 minutos le
  // sacaba los roles al admin que agregó un bot de verdad. Ahora va adentro del aviso del bot («con permisos peligrosos»)
  const altas = (entradas || []).filter((e) => e && e.action_type === 28 && String(e.user_id) !== String(yo))
    .map((e) => ({ t: instante(e.id), q: String(e.user_id || ''), b: String(e.target_id || '') }));
  const delBot = (q, t) => altas.find((x) => (x.q === q || x.b === q) && Math.abs(x.t - t) <= BOT_ROL_MS);
  const botPel = new Set();
  for (const e of entradas || []) {
    if (!e || String(e.user_id) === String(yo)) continue;
    const t = instante(e.id);
    const q = String(e.user_id || '');
    const x = por[q] = por[q] || { echa: [], borra: [], crea: [], creaRol: [], hooks: [], aisla: [], quita: [], emojis: [] };
    if (e.action_type === 20 || e.action_type === 22) {
      x.echa.push(t);
      // 🤖 sacar un BOT: lo primero que hace un atacante es sacar a los bots de seguridad (el anti-nuke lo castiga si el bot
      // estaba en la lista de confianza: lo decide el objeto, que la conoce)
      if ((usuarios[String(e.target_id)] || {}).bot) out.push({ tipo: 'sacaBot', quien: q, objetivo: String(e.target_id), ban: e.action_type === 22 });
    }
    if (e.action_type === 10) x.crea.push(t);
    if (e.action_type === 30) x.creaRol.push(t);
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
        .filter(([k]) => { const c = ch(k); return c && Number(c.new_value || 0) < Number(c.old_value || 0); }).map(([, n]) => n);
      if (baja.length) out.push({ tipo: 'baja', quien: q, que: baja.join(', ') });
      if (ch('name') || ch('icon_hash')) out.push({ tipo: 'nombre', quien: q });
    }
    // 🚪 un canal donde @everyone gana permisos peligrosos (mencionar a todos, webhooks, administrar): el atajo para un spam
    if ((e.action_type === 13 || e.action_type === 14) && gid && e.options && String(e.options.id) === String(gid)) {
      const c = (e.changes || []).find((y) => y.key === 'allow') || {};
      let antes = 0n, despues = 0n;
      try { antes = BigInt(c.old_value || '0'); despues = BigInt(c.new_value || '0'); } catch (er) { /* sin permisos */ }
      if ((despues & (PELIGROSOS | P.MENCIONAR) & ~antes) !== 0n) out.push({ tipo: 'permisoCanal', quien: q, canal: String(e.target_id) });
    }
    // un aislamiento es un MEMBER_UPDATE (24) que pone `communication_disabled_until` (o uno ya marcado entre vueltas, `to`)
    if (e.action_type === 24 && (e.to || (e.changes || []).some((c) => c.key === 'communication_disabled_until' && c.new_value))) x.aisla.push(t);
    // la purga es UNA entrada con cuántos sacó
    if (e.action_type === 21 && Number((e.options || {}).members_removed || 0) >= MASIVO) {
      out.push({ tipo: 'masivo', quien: q, n: Number(e.options.members_removed) });
    }
    if (e.action_type === 12 || e.action_type === 32) x.borra.push(t);
    if (e.action_type === 25) {
      const u = usuarios[String(e.target_id)] || {};
      const puestos = ((e.changes || []).find((c) => c.key === '$add') || {}).new_value || [];
      const malo = puestos.find((r) => pel.has(String(r.id)));
      if (malo && !u.bot) out.push({ tipo: 'rol', quien: q, objetivo: String(e.target_id), rol: malo.name || '', rolId: String(malo.id),
        que: nombresPermisos(permisos[String(malo.id)]) });
      // 🪓 sacarle un rol de staff a otro (`q` marca uno guardado entre vueltas, que ya no trae los cambios)
      const sacados = ((e.changes || []).find((c) => c.key === '$remove') || {}).new_value || [];
      if (!u.bot && String(e.target_id) !== q && (e.q || sacados.some((y) => pel.has(String(y.id))))) x.quita.push(t);
    }
    if (e.action_type === 28) out.push({ tipo: 'bot', quien: q, objetivo: String(e.target_id) });
    // un rol que GANA permisos peligrosos (el otro camino: darle «Administrador» a @everyone o a un rol que ya tienen), o
    // que NACE con ellos (30, pasada del 19/10/2026)
    if (e.action_type === 31 || e.action_type === 30) {
      const c = (e.changes || []).find((x) => x.key === 'permissions') || {};
      let antes = 0n, despues = 0n;
      try { antes = BigInt(e.action_type === 30 ? '0' : c.old_value || '0'); despues = BigInt(c.new_value || '0'); } catch (er) { /* sin cambio de permisos */ }
      // un rol común que gana webhooks no es un ataque; @everyone que gana webhooks o mencionar a todos, sí (cualquiera spamea)
      const atodos = gid && String(e.target_id) === String(gid) && (despues & (P.WEBHOOKS | P.MENCIONAR) & ~antes) !== 0n;
      if ((despues & GRAVES) !== 0n) pel.add(String(e.target_id));
      if ((despues & GRAVES & ~antes) !== 0n || atodos) {
        const alta = e.action_type === 30 ? delBot(q, t) : null;
        if (alta) botPel.add(alta.b);
        else out.push({ tipo: 'permiso', quien: q, rol: String(e.target_id), que: nombresPermisos(String(despues & ~antes)), ...(e.action_type === 30 ? { nuevo: true } : {}) });
      }
    }
  }
  const enVentana = (ts, k, v = ventana) => ts.slice().sort((a, b) => a - b).some((t, i) => i + k - 1 < ts.length && ts[i + k - 1] - t <= v);
  // en masa: `rapido` en la ventana de 3 minutos, o `lento` en la de 10 (quien va despacio para no pasar el primero)
  const pasa = (ts, rapido, lento) => (ts.length >= rapido && enVentana(ts, rapido)) || (ts.length >= lento && enVentana(ts, lento, VENTANA_LARGA_MS));
  for (const [q, x] of Object.entries(por)) {
    if (pasa(x.echa, MASIVO, LENTO.echa)) out.push({ tipo: 'masivo', quien: q, n: x.echa.length });
    if (pasa(x.borra, BORRADOS, LENTO.borra)) out.push({ tipo: 'borra', quien: q, n: x.borra.length });
    if (pasa(x.crea, CREADOS, LENTO.crea)) out.push({ tipo: 'crea', quien: q, n: x.crea.length });
    if (pasa(x.creaRol, CREADOS, LENTO.creaRol)) out.push({ tipo: 'creaRol', quien: q, n: x.creaRol.length });
    if (pasa(x.hooks, WEBHOOKS, LENTO.hooks)) out.push({ tipo: 'webhooks', quien: q, n: x.hooks.length });
    if (pasa(x.aisla, MASIVO, LENTO.aisla)) out.push({ tipo: 'aisla', quien: q, n: x.aisla.length });
    if (x.quita.length >= QUITA && enVentana(x.quita, QUITA, VENTANA_LARGA_MS)) out.push({ tipo: 'quita', quien: q, n: x.quita.length });
    if (x.emojis.length >= EMOJIS && enVentana(x.emojis, EMOJIS, VENTANA_LARGA_MS)) out.push({ tipo: 'emojis', quien: q, n: x.emojis.length });
  }
  for (const r of out) if (r.tipo === 'bot' && botPel.has(String(r.objetivo))) r.peligroso = true;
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
    texto = `${nom(r.quien)} le sacó roles con permisos de moderar a **${r.n}** personas en pocos minutos. Así empieza un ataque: primero se desarma al staff.`;
    botones = [sacar(r.quien), cerrar, listo];
  } else if (r.tipo === 'emojis') {
    titulo = '🧽 Emojis o stickers borrados en masa';
    texto = `${nom(r.quien)} borró **${r.n}** emojis o stickers en pocos minutos.`;
    botones = [sacar(r.quien), listo];
  } else if (r.tipo === 'sacaBot') {
    titulo = '🤖 Sacaron un bot';
    texto = `${nom(r.quien)} ${r.ban ? 'baneó' : 'expulsó'} al bot ${nom(r.objetivo)}. Lo primero que hace un atacante es sacar a los bots de seguridad.`;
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
    texto = `${nom(r.quien)} le dio a **@everyone** permisos de mencionar a todos, webhooks o administrar en <#${r.canal}>. Con eso cualquiera puede hacer spam.`;
    botones = [sacar(r.quien), cerrar, listo];
  } else if (r.tipo === 'antibot') {
    titulo = r.ok ? '🤖 Saqué un bot que agregó alguien sin permiso' : '⚠️ Un bot nuevo y no lo pude sacar';
    texto = `${nom(r.quien)} agregó a ${nom(r.objetivo)} y no es el dueño ni está en la lista de confianza.` + (r.ok
      ? ' El **anti-bot** lo sacó al instante. Si era un bot que querían, agreguen a quien lo suma a la lista de confianza (`/antiraid`) y vuelvan a sumarlo.'
      : ' El anti-bot quiso sacarlo y Discord no lo dejó: el bot necesita **Expulsar miembros** y un rol más alto que el del bot nuevo.');
    botones = [listo];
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
    texto = `${nom(r.quien)} le dio el rol **${sinFormato(r.rol, 80)}** a ${nom(r.objetivo)}, que **no es un bot**: con ese rol puede ` +
      `**${r.que && r.que.length ? enLista(r.que) : 'expulsar, banear o administrar'}**. Si es un moderador nuevo, toquen «Ya lo vimos» (y por ` +
      'esa persona no se vuelve a avisar); si es una cuenta que se hace pasar por un bot, así empezó el raid a DDF.';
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
    botones = [sacar(r.quien), cerrar, listo];
  } else if (r.tipo === 'borra') {
    titulo = '🚨 Borrados en masa';
    texto = `${nom(r.quien)} borró **${r.n}** canales o roles en pocos minutos.` + (o.copia ? ' Hay una copia del servidor: «Restaurar lo borrado» los vuelve a crear.' : '');
    botones = o.copia ? [sacar(r.quien), restaurar, cerrar, listo] : [sacar(r.quien), cerrar, listo];
  } else {
    titulo = r.peligroso ? '🤖 Se agregó un bot con permisos peligrosos' : '🤖 Se agregó un bot';
    texto = `${nom(r.quien)} agregó a ${nom(r.objetivo)}` + (r.peligroso
      ? ', **con permisos de administrar, expulsar o banear**. Si nadie lo esperaba, sáquenlo: un bot así puede vaciar el servidor.'
      : '. Si nadie lo esperaba, revisen qué permisos tiene.');
    botones = [sacar(r.objetivo), listo];
  }
  // lo que el bot vio tarde (el registro de auditoría estuvo cerrado un rato): se avisa igual, pero AUTOMÁTICO no actúa
  if (r.viejo) texto += '\n_Pasó hace más de seis minutos: el bot no lo vio a tiempo._';
  if (r.confianza) texto += '\n_Está en la **lista de confianza**: el anti-nuke sólo avisa (si le robaron la cuenta, sáquenlo de la lista con `/antiraid`)._';
  return {
    embeds: [{ title: titulo, description: texto, color: r.tipo === 'bot' && !r.peligroso ? 0xE5B800 : 0xE41373,
      footer: { text: 'Anti-raid de la Liga Global · ' + (auto && accionAuto(r, usuarios)
        ? `decide el staff; si nadie responde en ${ESPERA_AUTO_MS / 60000} minutos, actúa AUTOMÁTICO` : 'decide el staff') } }],
    components: [{ type: 1, components: botones }],
    allowed_mentions: { parse: [] },
  };
}

// ── 5 · 🤖 AUTOMÁTICO ────────────────────────────────────────────────────────────────────────────────────────────────
/** Qué hace AUTOMÁTICO con un aviso que nadie respondió: lo más seguro y reversible, o `null` (un bot agregado, nada). */
export function accionAuto(r, usuarios = {}) {
  if (!r || r.viejo) return null;
  // el raid que detectó Discord se trata como una oleada: cerrar es lo más seguro y se abre con un botón
  if (r.tipo === 'oleada' || r.tipo === 'raid') return { que: 'cerrar' };
  // `de`: quién dio el rol, para no deshacer lo que hizo el dueño (lo mira `actuar()`, que sabe quién es)
  if (r.tipo === 'rol' && r.objetivo) return { que: 'roles', uid: String(r.objetivo), de: String(r.quien || '') };
  if (['masivo', 'borra', 'permiso', 'crea', 'webhooks', 'aisla', 'creaRol', 'quita', 'emojis', 'vanity', 'baja', 'permisoCanal', 'sacaBot'].includes(r.tipo) && r.quien) {
    // 🔴 un BOT que expulsa en masa es casi siempre otro anti-raid o uno de moderación haciendo su trabajo en medio de un
    // raid (pasada del 19/10/2026): sacarle los roles lo apagaba justo ahí. Se avisa y decide el staff
    if ((usuarios[String(r.quien)] || {}).bot) return null;
    return { que: 'roles', uid: String(r.quien) };
  }
  return null;
}

/** Cuántos botones tiene un mensaje: si el aviso tiene menos que al mandarlo, alguien ya lo respondió. */
export const botonesDe = (m) => ((m && m.components) || []).reduce((n, f) => n + ((f && f.components) || []).length, 0);

/**
 * AUTOMÁTICO actúa. Devuelve `{ok, linea, botones, cerrado?, dev?}`: la línea que se agrega al aviso, los botones para
 * deshacer («Abrir el servidor», «Devolver los roles») y lo que hay que guardar.
 */
export async function actuar(env, gid, acc) {
  const min = ESPERA_AUTO_MS / 60000;
  if (acc.que === 'cerrar') {
    const c = await cerrar(env, gid);
    return c.ok ? { ok: true, cerrado: { hasta: c.hasta, nivel: c.nivel },
      linea: `🤖 **AUTOMÁTICO**: nadie respondió en ${min} minutos y cerré el servidor hasta <t:${Math.floor(Date.parse(c.hasta) / 1000)}:t>.`,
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
  // 🔴 Y SIN LEER SUS ROLES NO SE LOS SACA: antes los sacaba igual y guardaba «ninguno», así que no había qué devolver
  const m = await dc(env, `/guilds/${gid}/members/${acc.uid}`);
  if (!m.ok) {
    return { ok: false, botones: [], linea: m.status === 404 ? `🤖 AUTOMÁTICO no actuó: <@${acc.uid}> ya no está en el servidor.`
      : `🤖 AUTOMÁTICO no pudo leer los roles de <@${acc.uid}> y no los tocó (sin eso no se los podría devolver).` };
  }
  const roles = ((((await m.json().catch(() => ({}))) || {}).roles) || []).map(String);
  const s = await sacarRoles(env, gid, acc.uid);
  if (!s.ok) {
    return { ok: false, botones: [], linea: `🤖 AUTOMÁTICO quiso sacarle los roles a <@${acc.uid}> y no pudo: ` +
      (s.estado === 403 ? 'su rol está más arriba que el del bot, o el bot no tiene **Gestionar roles**.' : 'Discord no lo dejó.') };
  }
  return { ok: true, dev: { uid: acc.uid, roles },
    linea: `🤖 **AUTOMÁTICO**: nadie respondió en ${min} minutos y le saqué los roles a <@${acc.uid}>` +
      (roles.length ? ` (${roles.length}). Si fue un error, «Devolver los roles».` : '.'),
    botones: roles.length ? [{ type: 2, style: 2, label: 'Devolver los roles', custom_id: `ar:x:devolver:${gid}:${acc.uid}` }] : [] };
}

/**
 * 🧨 EL CASTIGO DEL ANTI-NUKE, al instante (29/11/2026): lo que eligió el dueño (`CASTIGOS`). El dueño y la lista de confianza
 * ni llegan acá (lo filtra el objeto). Un BOT se saca del servidor, sea cual sea el castigo: a un bot no se lo aísla ni se le
 * puede sacar el rol que trae. Devuelve `{ok, linea, botones, dev?}` (lo de deshacer, como AUTOMÁTICO)
 */
export async function castigar(env, gid, uid, nivel, o = {}) {
  const quien = `<@${uid}>`;
  const motivo = (st) => (st === 403 ? 'su rol está más arriba que el del bot, o al bot le falta el permiso' : 'Discord no lo dejó');
  if (o.esBot) {
    const r = await dc(env, `/guilds/${gid}/members/${uid}`, { method: 'DELETE' });
    return r.ok ? { ok: true, botones: [], linea: `🛡️ **Anti-nuke**: saqué al bot ${quien} del servidor (lo agregaron mientras vigilaba y no está en la lista de confianza).` }
      : { ok: false, botones: [], linea: `🛡️ El anti-nuke quiso sacar al bot ${quien} y no pudo: ${motivo(r.status)}.` };
  }
  const m = await dc(env, `/guilds/${gid}/members/${uid}`);
  if (!m.ok) {
    return { ok: false, botones: [], linea: m.status === 404 ? `🛡️ Anti-nuke: ${quien} ya no está en el servidor.`
      : `🛡️ El anti-nuke no pudo leer los roles de ${quien} y no lo tocó.` };
  }
  const roles = ((((await m.json().catch(() => ({}))) || {}).roles) || []).map(String);
  const dev = roles.length ? { uid: String(uid), roles } : null;
  const devB = roles.length ? [{ type: 2, style: 2, label: 'Devolver los roles', custom_id: `ar:x:devolver:${gid}:${uid}` }] : [];
  if (nivel === 'banear') {
    const r = await dc(env, `/guilds/${gid}/bans/${uid}`, { method: 'PUT', body: JSON.stringify({ delete_message_seconds: 0 }) });
    return r.ok ? { ok: true, dev, linea: `🛡️ **Anti-nuke**: baneé a ${quien}.`,
      botones: [{ type: 2, style: 2, label: 'Desbanear', custom_id: `ar:x:desbanear:${gid}:${uid}` }] }
      : { ok: false, botones: [], linea: `🛡️ El anti-nuke quiso banear a ${quien} y no pudo: ${motivo(r.status)}.` };
  }
  if (nivel === 'expulsar') {
    const r = await dc(env, `/guilds/${gid}/members/${uid}`, { method: 'DELETE' });
    return r.ok ? { ok: true, dev, botones: devB, linea: `🛡️ **Anti-nuke**: expulsé a ${quien}.` + (roles.length ? ' Si vuelve, «Devolver los roles» le devuelve los que tenía.' : '') }
      : { ok: false, botones: [], linea: `🛡️ El anti-nuke quiso expulsar a ${quien} y no pudo: ${motivo(r.status)}.` };
  }
  // los roles primero: sin ellos se le puede aislar (Discord no aísla a un administrador)
  const s = await sacarRoles(env, gid, uid);
  if (!s.ok) return { ok: false, botones: [], linea: `🛡️ El anti-nuke quiso sacarle los roles a ${quien} y no pudo: ${motivo(s.estado)}.` };
  let linea = `🛡️ **Anti-nuke**: le saqué los roles a ${quien}` + (roles.length ? ` (${roles.length})` : '');
  const botones = [...devB];
  if (nivel === 'aislar') {
    const hasta = Date.now() + AISLAR_MS;
    const a = await dc(env, `/guilds/${gid}/members/${uid}`, { method: 'PATCH', body: JSON.stringify({ communication_disabled_until: new Date(hasta).toISOString() }) });
    if (a.ok) {
      linea += ` y lo aislé hasta <t:${Math.floor(hasta / 1000)}:d>`;
      botones.push({ type: 2, style: 2, label: 'Sacarle el aislamiento', custom_id: `ar:x:desaislar:${gid}:${uid}` });
    } else linea += ' (no lo pude aislar: al bot le falta **Aislar temporalmente a miembros**)';
  }
  return { ok: true, dev, linea: linea + '.', botones };
}

/** El aviso con lo que ya hizo el anti-nuke: su línea abajo, primero los botones de deshacer y sin «Sacarle los roles». */
export function conHecho(cuerpo, x) {
  const emb = ((cuerpo && cuerpo.embeds) || []).map((e, k) => (k ? e : { ...e, description: String(e.description || '') + '\n\n' + x.linea }));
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

/** ♻️ Lo que falta: los roles y canales de la copia que ya no están. Roles por posición, categorías antes que canales. */
export function faltantes(copia, canalesAhora, rolesAhora) {
  const hayC = new Set((canalesAhora || []).map((x) => String(x.id)));
  const hayR = new Set((rolesAhora || []).map((x) => String(x.id)));
  return {
    roles: (copia.roles || []).filter((x) => !hayR.has(x.id)).sort((a, b) => a.position - b.position),
    canales: (copia.canales || []).filter((x) => !hayC.has(x.id)).sort((a, b) => (a.type === 4 ? 0 : 1) - (b.type === 4 ? 0 : 1) || a.position - b.position),
  };
}

/** Lo que se le manda a Discord para crear de nuevo un canal: el padre y los permisos con los IDs de ahora. */
export function cuerpoCanal(c, mapa, existen, gid) {
  const id = (x) => mapa[x] || x;
  const ok = new Set([...existen, ...Object.values(mapa), String(gid)]);
  const padre = c.parent_id ? id(c.parent_id) : null;
  const b = { name: c.name, type: c.type, position: c.position, nsfw: c.nsfw, permission_overwrites: (c.permission_overwrites || [])
    .filter((w) => w.type === 0 && ok.has(id(w.id))).map((w) => ({ ...w, id: id(w.id) })) };
  if (padre && ok.has(padre)) b.parent_id = padre;
  if (c.topic) b.topic = c.topic;
  if (c.rate_limit_per_user) b.rate_limit_per_user = c.rate_limit_per_user;
  if (c.type === 2 || c.type === 13) { if (c.bitrate) b.bitrate = c.bitrate; if (c.user_limit) b.user_limit = c.user_limit; }
  return b;
}

/** El aviso después de que AUTOMÁTICO actuó: su línea abajo, sin el botón de lo que ya hizo y con el de deshacer. */
export function tras(m, acc, x) {
  const hecho = acc.que === 'cerrar' ? 'ar:x:cerrar:' : 'ar:x:roles:';
  const emb = ((m && m.embeds) || []).map((e, k) => (k ? e : { ...e, description: String(e.description || '') + '\n\n' + x.linea }));
  const viejos = ((((m && m.components) || [])[0] || {}).components || []).filter((b) => !x.ok || !String(b.custom_id || '').startsWith(hecho));
  const bs = [...x.botones, ...viejos].slice(0, 5);
  return { embeds: emb, components: bs.length ? [{ type: 1, components: bs }] : [], allowed_mentions: { parse: [] } };
}

/** Lo que hizo AUTOMÁTICO cuando el aviso ya no estaba (lo borraron, o no se pudo mandar): en un mensaje nuevo. */
export function sinAviso(x) {
  return { content: x.linea + ' _(El aviso no estaba: lo borraron o no se pudo mandar.)_',
    components: x.botones.length ? [{ type: 1, components: x.botones }] : [], allowed_mentions: { parse: [] } };
}

// el objeto lo usa para pedir a Discord con el mismo encabezado
export const pedir = dc;
export { tieneP };
/** El snowflake de un instante: la marca desde donde se empieza a leer el registro de auditoría. */
export const snowflakeDe = (t) => ((BigInt(Math.floor(t)) - 1420070400000n) << 22n).toString();
/** La clave de un aviso, para no repetirlo. */
export const claveAviso = (r) => [r.tipo, r.quien || '', r.objetivo || '', r.rol || ''].join(':');

// ═════════════════════════════════════════════════════════════════════
// LO QUE CONTESTA EL WORKER: `/antiraid` y sus botones
// ═════════════════════════════════════════════════════════════════════
// ⚠️ TODO VA DIFERIDO: preguntarle a Discord quién es el dueño y crear cuatro reglas puede pasar de los 3 segundos que
// tiene una interacción. Se contesta «pensando» (5) o «actualizo» (6) y se edita el mensaje original.
const objeto = (env) => env.AVISOS.get(env.AVISOS.idFromName('liga'));
async function leerCfg(env, gid) {
  const r = await objeto(env).fetch('https://avisos/antiraid-leer', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ gid }) });
  const j = await r.json().catch(() => ({}));
  return { ...AR_BASE, ...(j.cfg || {}) };
}
// 🔴 CAMPO POR CAMPO (pasada del 19/10/2026): se leía todo, se cambiaba una cosa y se guardaba todo, así que un cierre que
// AUTOMÁTICO hizo mientras tanto —o otro botón del dueño— se pisaba con lo leído antes. Devuelve lo que quedó guardado
async function guardarCfg(env, gid, cfg, solo) {
  const r = await objeto(env).fetch('https://avisos/antiraid-guardar', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ gid, cfg, solo }) });
  const j = r.ok ? await r.json().catch(() => ({})) : {};
  return j && j.cfg ? { ...AR_BASE, ...j.cfg } : null;
}
//: qué toca cada botón del panel
const CAMPOS = { escudo: ['escudo'], oleada: ['oleada'], staff: ['staff'], auto: ['auto', 'por'],
  canal: ['canal', 'escudo', 'oleada', 'staff', 'auto', 'por'], cerrar: ['cerrado'], abrir: ['cerrado'],
  // el anti-nuke y el anti-bot leen el registro de auditoría: prenderlos prende la vigilancia del staff
  castigo: ['castigo', 'staff'], antibot: ['antibot', 'staff'], copia: ['copia'], confianza: ['confianza'] };
//: lo que se dibuja en la página 2
const PAG2 = new Set(['pag2', 'castigo', 'antibot', 'copia', 'confianza', 'restaurar']);
async function copiaVer(env, gid) {
  const r = await objeto(env).fetch('https://avisos/antiraid-copia', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ gid }) });
  return r.ok ? await r.json().catch(() => null) : null;
}
async function restaurarPedir(env, gid, quien) {
  const r = await objeto(env).fetch('https://avisos/antiraid-restaurar', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ gid, quien }) });
  return r.ok ? await r.json().catch(() => ({})) : {};
}
/** 🎯 Una persona que el staff aceptó (tocó «Ya lo vimos» en un aviso de rol, o le devolvió los roles): por ella no se avisa más. */
async function aceptar(env, gid, uid) {
  if (!/^\d{5,25}$/.test(String(uid || ''))) return;
  await objeto(env).fetch('https://avisos/antiraid-aceptar', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ gid, uid: String(uid) }) }).catch(() => null);
}
const textoRestaurar = (j) => (j.error === 'sin_copia' ? '⚠️ Todavía no hay una copia del servidor: prende la copia y espera unos minutos.'
  : j.error === 'discord' ? '⚠️ No pude leer los canales y roles de ahora: prueba en un rato.'
    : j.error ? '⚠️ No pude restaurar: prueba en un rato.'
      : !(j.roles || j.canales) ? '♻️ No falta nada: todo lo de la copia sigue en el servidor.'
        : `♻️ Restaurando **${j.roles}** roles y **${j.canales}** canales de la copia de <t:${Math.floor((j.t || Date.now()) / 1000)}:R>: de a ${RESTAURA_VUELTA} por minuto, y aviso al terminar.`);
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
/** Las invitaciones que el escudo deja pasar: las de la Liga y las del propio servidor (con su URL personalizada). */
async function invitacionesPropias(env, gid) {
  const out = [];
  try {
    const r = await dc(env, `/guilds/${gid}/invites`);
    if (r.ok) for (const x of (await r.json()) || []) if (x.code) out.push('discord.gg/' + x.code);
    const g = await dc(env, `/guilds/${gid}/vanity-url`);
    if (g.ok) { const v = await g.json(); if (v.code) out.push('discord.gg/' + v.code); }
  } catch (e) { /* sin las propias, pasan las de la Liga */ }
  return out;
}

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
      const ap = i.app_permissions;
      const aisla = tieneP(ap, P.ADMIN) || tieneP(ap, P.AISLAR);
      const nota = [];
      const pasan = async () => [...new Set([...(h.pasan || []), ...(await invitacionesPropias(env, gid))])];
      if (que === 'escudo') {
        if (cfg.escudo && cfg.escudo.length) {
          await apagarEscudo(env, gid, cfg.escudo);
          cfg.escudo = [];
          nota.push('Escudo apagado: borré sus reglas.');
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
        } else cfg.staff = !cfg.staff && !!cfg.canal;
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
        if (nuevo && nuevo !== cfg.canal) {
          const r = await mandar(env, nuevo, {
            content: '🛡️ Acá van a llegar los avisos del **anti-raid de la Liga Global**. Los botones de cada aviso los puede usar el dueño o un admin.' });
          if (!r.ok) {
            nota.push('⚠️ No puedo escribir en <#' + nuevo + '>: dale al bot permiso de ver y escribir ahí, y elígelo otra vez.');
          } else {
            cfg.canal = nuevo;
            // las reglas avisan en un canal: si cambia, se rehacen
            if (cfg.escudo && cfg.escudo.length) {
              await apagarEscudo(env, gid, cfg.escudo);
              cfg.escudo = (await prenderEscudo(env, gid, nuevo, await pasan(), aisla)).ids;
            }
          }
        } else if (!nuevo) {
          cfg.canal = '';
          cfg.oleada = false;
          cfg.staff = false;
          cfg.auto = false;
          cfg.por = '';
        }
      } else if (que === 'castigo') {
        const v = String(vals[0] || 'nada');
        const k = v === 'nada' ? '' : v;
        if (!CASTIGOS.includes(k)) nota.push('No sé qué castigo es ése.');
        else if (k && !cfg.canal) nota.push('⚠️ Primero elige el canal de los avisos (página anterior).');
        else {
          cfg.castigo = k;
          if (k && !cfg.staff) cfg.staff = true;
          nota.push(k ? `🧨 Anti-nuke: **${NOMBRE_CASTIGO[k]}** a quien se pase del límite (nunca al dueño ni a la lista de confianza).` : 'Anti-nuke en «sólo avisar».');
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
      } else if (que === 'confianza') {
        const rs = (i.data && i.data.resolved && i.data.resolved.roles) || {};
        cfg.confianza = vals.map((x) => String(x)).filter((x) => /^\d{5,25}$/.test(x)).map((x) => (rs[x] ? 'r' : 'u') + x).slice(0, CONFIANZA_MAX);
        nota.push(cfg.confianza.length ? `Lista de confianza: ${cfg.confianza.length}.` : 'Lista de confianza vacía.');
      } else if (que === 'restaurar') {
        nota.push(textoRestaurar(await restaurarPedir(env, gid, h.idDe(i))));
      } else if (que === 'cerrar') {
        const c = await cerrar(env, gid);
        if (c.ok) {
          cfg.cerrado = { hasta: c.hasta, nivel: (cfg.cerrado && cfg.cerrado.nivel) ?? c.nivel };
          nota.push('🚨 Servidor cerrado' + (c.invitaciones ? '' : ' (las invitaciones no se pudieron pausar)') +
            (c.verificacion ? '' : ' (la verificación no se pudo subir)') + '.');
          if (cfg.canal) {
            await mandar(env, cfg.canal, { content: `🚨 <@${h.idDe(i)}> cerró el servidor con el anti-raid: invitaciones y mensajes ` +
              `directos en pausa y verificación al máximo, hasta <t:${Math.floor(Date.parse(c.hasta) / 1000)}:t>.` });
          }
        } else nota.push('⚠️ No pude cerrar: el bot necesita **Gestionar servidor**.');
      } else if (que === 'abrir') {
        const a = await abrir(env, gid, cfg.cerrado && cfg.cerrado.nivel);
        if (a.ok) {
          cfg.cerrado = null;
          nota.push('Servidor abierto otra vez, como estaba.');
        } else nota.push('⚠️ No pude abrir: el bot necesita **Gestionar servidor**.');
      }
      const guardado = (que === 'pag1' || que === 'pag2' || que === 'restaurar') ? cfg : await guardarCfg(env, gid, cfg, CAMPOS[que] || []);
      if (PAG2.has(que)) return editar(i, panel2(h.nombre, guardado || cfg, ap, nota, await copiaVer(env, gid)));
      return editar(i, panel(h.nombre, guardado || cfg, ap, nota, linkPermisos(i.application_id, gid)));
    } catch (e) { return aparte(i, 'Algo falló: prueba de nuevo.'); }
  })());
  return diferir(6);
}

function deAviso(i, env, ctx, h, p) {
  const [, , que, gid, uid, sj] = p;
  const sujetos = String(sj || '').split('.').filter(Boolean);
  if (!gid || i.guild_id !== gid) return h.aviso('Ese aviso es de otro servidor.');
  if (!puedeResponder(i)) return h.aviso('Los botones del anti-raid los usan el dueño o un admin.');
  h.luego(ctx, (async () => {
    try {
      const quien = h.idDe(i);
      // 🔴 el aviso habla de vos: lo contesta otro (pasada del 19/10/2026). El dueño, sí: AUTOMÁTICO nunca lo toca
      if (sujetos.includes(String(quien)) && !(await esDueno(env, gid, quien))) {
        return aparte(i, '🛡️ Este aviso habla de ti: lo responde otra persona del staff o el dueño del servidor.');
      }
      const noAlcanza = (al, uid2) => aparte(i, al === null ? 'No pude preguntarle a Discord por los roles: prueba en un rato.'
        : `🛡️ Eso lo hace el dueño o alguien con un rol más alto que el de <@${uid2}> (el bot no lo hace por quien no llega).`);
      let linea = '', ok = true;
      if (que === 'cerrar') {
        const cfg = await leerCfg(env, gid);
        const c = await cerrar(env, gid);
        ok = c.ok;
        if (ok) {
          cfg.cerrado = { hasta: c.hasta, nivel: (cfg.cerrado && cfg.cerrado.nivel) ?? c.nivel };
          await guardarCfg(env, gid, cfg, ['cerrado']);
          linea = `🚨 <@${quien}> cerró el servidor hasta <t:${Math.floor(Date.parse(c.hasta) / 1000)}:t> (se abre con \`/antiraid\`).`;
        } else linea = '⚠️ No pude cerrar: el bot necesita **Gestionar servidor**.';
      } else if (que === 'roles' && /^\d{5,25}$/.test(uid || '')) {
        const al = await alcanza(env, gid, i, uid);
        if (!al) return noAlcanza(al, uid);
        const s = await sacarRoles(env, gid, uid);
        ok = s.ok;
        linea = ok ? `🧹 <@${quien}> le sacó los roles a <@${uid}>.`
          : `⚠️ No pude sacarle los roles a <@${uid}>: ${s.estado === 403
            ? 'su rol está más arriba que el del bot, o el bot no tiene **Gestionar roles**' : 'Discord no me dejó'}.`;
      } else if ((que === 'desbanear' || que === 'desaislar') && /^\d{5,25}$/.test(uid || '')) {
        const s = que === 'desbanear' ? await dc(env, `/guilds/${gid}/bans/${uid}`, { method: 'DELETE' })
          : await dc(env, `/guilds/${gid}/members/${uid}`, { method: 'PATCH', body: JSON.stringify({ communication_disabled_until: null }) });
        ok = s.ok;
        linea = ok ? (que === 'desbanear' ? `↩️ <@${quien}> desbaneó a <@${uid}>.` : `↩️ <@${quien}> le sacó el aislamiento a <@${uid}>.`)
          : `⚠️ No pude ${que === 'desbanear' ? 'desbanear' : 'sacarle el aislamiento'} a <@${uid}>: Discord no me dejó.`;
      } else if ((que === 'limpiaC' || que === 'limpiaR') && /^\d{5,25}$/.test(uid || '')) {
        // 🧹 lo que creó esa persona en la última hora, del registro de auditoría (sólo lo que todavía existe)
        const canal = que === 'limpiaC';
        const r = await dc(env, `/guilds/${gid}/audit-logs?user_id=${uid}&action_type=${canal ? 10 : 30}&limit=100`);
        if (!r.ok) {
          ok = false;
          linea = '⚠️ No pude leer el registro de auditoría.';
        } else {
          const desde = Date.now() - LIMPIA_MS;
          const ids = [...new Set(((await r.json().catch(() => ({}))).audit_log_entries || [])
            .filter((e) => e && e.target_id && instante(e.id) >= desde).map((e) => String(e.target_id)))].slice(0, LIMPIA_MAX);
          let n = 0;
          for (const x of ids) {
            const d = await dc(env, canal ? `/channels/${x}` : `/guilds/${gid}/roles/${x}`, { method: 'DELETE' });
            if (d.ok || d.status === 404) n++;
          }
          ok = n === ids.length;
          linea = ids.length ? `🧹 <@${quien}> borró ${n} ${canal ? (n === 1 ? 'canal' : 'canales') : (n === 1 ? 'rol' : 'roles')} que creó <@${uid}>` + (ok ? '.' : ` (${ids.length - n} no se pudieron).`)
            : `🧹 No queda nada de lo que creó <@${uid}> en la última hora.`;
        }
      } else if (que === 'restaurar') {
        const j = await restaurarPedir(env, gid, quien);
        ok = !j.error;
        linea = textoRestaurar(j);
      } else if (que === 'hooks' && /^\d{5,25}$/.test(uid || '')) {
        // 🪝 los webhooks que creó esa persona (29/11/2026): se buscan entre los del servidor por su creador y se borran
        const r = await dc(env, `/guilds/${gid}/webhooks`);
        if (!r.ok) {
          ok = false;
          linea = '⚠️ No pude ver los webhooks: el bot necesita **Gestionar webhooks**.';
        } else {
          const suyos = ((await r.json().catch(() => [])) || []).filter((w) => w && w.user && String(w.user.id) === String(uid)).slice(0, HOOKS_MAX);
          let n = 0;
          for (const w of suyos) if ((await dc(env, `/webhooks/${w.id}`, { method: 'DELETE' })).ok) n++;
          ok = n === suyos.length;
          linea = suyos.length ? `🪝 <@${quien}> borró ${n} ${n === 1 ? 'webhook' : 'webhooks'} de <@${uid}>` + (ok ? '.' : ` (${suyos.length - n} no se pudieron).`)
            : `🪝 <@${uid}> ya no tiene webhooks en el servidor.`;
        }
      } else if (que === 'abrir') {
        const cfg = await leerCfg(env, gid);
        const a = await abrir(env, gid, cfg.cerrado && cfg.cerrado.nivel);
        ok = a.ok;
        if (ok) {
          cfg.cerrado = null;
          await guardarCfg(env, gid, cfg, ['cerrado']);
          linea = `🔓 <@${quien}> abrió el servidor otra vez.`;
        } else linea = '⚠️ No pude abrir: el bot necesita **Gestionar servidor**.';
      } else if (que === 'devolver' && /^\d{5,25}$/.test(uid || '')) {
        // 🤖 los roles que sacó AUTOMÁTICO: los guardó el objeto
        const r = await objeto(env).fetch('https://avisos/antiraid-devolver', {
          method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ gid, uid }) });
        const roles = (((await r.json().catch(() => ({}))) || {}).roles || []).map(String).filter((x) => /^\d{5,25}$/.test(x) && x !== gid);
        if (!roles.length) {
          ok = false;
          linea = `⚠️ No tengo guardados los roles de <@${uid}>: hay que devolvérselos a mano.`;
        } else {
          const al = await alcanza(env, gid, i, uid, roles);
          if (!al) return noAlcanza(al, uid);
          const s = await dc(env, `/guilds/${gid}/members/${uid}`, { method: 'PATCH', body: JSON.stringify({ roles }) });
          ok = s.ok;
          if (ok) await aceptar(env, gid, uid);
          linea = ok ? `↩️ <@${quien}> le devolvió los roles a <@${uid}>.`
            : `⚠️ No pude devolverle los roles a <@${uid}>: ${s.status === 403 ? 'alguno está más arriba que el del bot' : 'Discord no me dejó'}.`;
        }
      } else if (que === 'ok') {
        linea = `✅ <@${quien}> lo vio.`;
        // 🎯 un rol dado que el staff ya vio: esa persona queda aceptada y no se vuelve a avisar por ella (29/11/2026)
        const tit = String((((i.message || {}).embeds || [])[0] || {}).title || '');
        if (/rol peligroso/.test(tit) && sujetos.length) await aceptar(env, gid, sujetos[sujetos.length - 1]);
      } else return aparte(i, 'No sé qué botón es ése.');
      const m = i.message || {};
      const emb = (m.embeds || []).map((e, k) => (k ? e : { ...e, description: String(e.description || '') + '\n\n' + linea }));
      // el botón usado se va (y todos, con «Ya lo vimos», menos los de deshacer lo que hizo AUTOMÁTICO: «Devolver los
      // roles» y «Abrir el servidor» se quedan, pasada del 19/10/2026); si falló, queda para reintentar
      const deshacer = (b) => /^ar:x:(devolver|abrir):/.test(String(b.custom_id || ''));
      const botones = ((((m.components || [])[0] || {}).components) || [])
        .filter((b) => (que === 'ok' ? deshacer(b) : !ok || !String(b.custom_id || '').startsWith('ar:x:' + que + ':')));
      return editar(i, { embeds: emb, components: botones.length ? [{ type: 1, components: botones }] : [] });
    } catch (e) { return aparte(i, 'Algo falló: prueba de nuevo.'); }
  })());
  return diferir(6);
}
