// 🐉 LOS COMANDOS DEL STAFF EN EL ESTILO DEL DRAGÓN (27/12/2026): `/agendar`, `/settings`, `/setup`, `/antiraid`, `/dashboard` y
// `/ping`. Sólo la ropa: quién puede tocar cada cosa, los `custom_id` y lo que viene prendido lo siguen decidiendo worker.js,
// setup.js y antiraid.js, que mandan acá todo calculado. Por eso este archivo no los importa (harían un círculo).
//
// ⚠️ Todos son privados: `DR.panel()` arma mensajes públicos, así que salen por `priv()`. Los de `/setup` no: editan un mensaje que
// ya nació privado, y como hasta hoy la edición va sin ese bit.
import * as V from './vista.js';
import * as DR from './dragon.js';

export const COLOR = { agendar: 0x2F7FD0, servidor: 0x5D9C10, antiraid: 0xC21F1F, dash: 0x4757FF, ping: 0x29B298, ojo: 0xE7B622, borra: 0xDA373C };
const priv = (m) => Object.assign(m, { flags: V.V2 | V.EFIMERO });
const panel = (color, piezas) => priv(DR.panel(color, piezas));
const canal = (id) => '<#' + id + '>';
//: el botón de algo que se prende y se apaga: verde lo prende, gris lo apaga
const llave = (on, id, disabled) => V.boton(on ? 'Apagar' : 'Prender', id, on ? 2 : 3, disabled ? { disabled: true } : {});

// ── 📅 /agendar ──────────────────────────────────────────────────────────────────────────────────────────────────────
/** Lo que se acaba de agendar. `d` = `{nombre, sv, icono, ini (ms), conTiempo}`. Pura */
export function agendadoMsg(d) {
  const s = Math.floor(d.ini / 1000);
  return panel(COLOR.agendar, [DR.im('p_agenda', 'Ya está en la agenda'), DR.titulo('agenda', 'Agendado'),
    V.seccion('## ' + d.nombre + '\nEvento de **' + d.sv + '**', V.mini(d.icono)),
    // la hora la escribe Discord, en la zona de cada quien: va entera de título, sin botón al lado
    V.T('## ' + DR.ico('reloj') + '<t:' + s + ':F>\nCada quien lo ve en su hora · <t:' + s + ':R>'),
    DR.fila('mega_o', 'Que se enteren', 'Sale en el **calendario de la Liga** en la próxima media hora.'),
    d.conTiempo ? DR.fila('estrella_p', 'Suman +10 %', 'Avisaste con **12 horas o más**: quienes compiten suman un **+10 %**.') : null,
    DR.fila('basura', '¿Se cayó?', 'Usa **/agendar** con el mismo nombre y pon **borrar** en **True**.'),
    DR.im('c_agenda')]);
}
/** Lo que se sacó con `borrar: True`. Pura */
export function desagendadoMsg(d) {
  return panel(COLOR.borra, [DR.titulo('agendafuera', 'Fuera de la agenda'),
    V.T('## ' + DR.ico('basura') + 'Lo saqué\n**' + d.nombre + '** ya no sale en el calendario de la Liga.')]);
}

// ── 🏓 /ping ─────────────────────────────────────────────────────────────────────────────────────────────────────────
/** Cuánto tardó en llegar el comando: el id de Discord trae la hora en que lo mandaron. 0 si no se puede saber. Pura */
export function msDe(id, ahora) {
  if (!/^\d{15,22}$/.test(String(id || ''))) return 0;
  const ms = ahora - Number((BigInt(id) >> 22n) + 1420070400000n);
  return ms > 0 && ms < 10000 ? ms : 0;
}
/** `d` = `{ms, guild}`. Pura */
export function pingMsg(d) {
  return panel(COLOR.ping, [DR.titulo('ping', 'Aquí estoy'),
    DR.fila('tilde_v', 'Todo anda', d.ms ? 'Contesté en **' + d.ms + ' ms**.' : 'Te leo y te contesto.'),
    V.T('-# ' + (d.guild ? 'Servidor `' + d.guild + '`' : 'Fuera de un servidor'))]);
}

// ── 🧭 /dashboard ────────────────────────────────────────────────────────────────────────────────────────────────────
/** Sólo links. `d` = `{sv, dueno, panel, todo}`: `panel`, la dirección del de su servidor; `todo`, la del Dashboard (sólo a Dlx). Pura */
export function dashboardMsg(d) {
  return panel(COLOR.dash, [DR.im('p_dash', 'Tu panel'), DR.titulo('dash', 'Ábrelo en la página'),
    DR.fila('web', d.sv ? 'Panel de ' + d.sv : 'Tu servidor', 'Tus estadísticas, tus eventos, tu página y tu bot' + (d.sv ? ' en **' + d.sv + '**.' : '.'),
      V.enlace('Abrir', d.panel, '📊')),
    d.dueno ? DR.fila('brujula_a', 'Toda la página', 'El **Dashboard** de la Liga entera.', V.enlace('Abrir', d.todo, '🐉'))
      : V.T('-# Lo ven el dueño del servidor y el equipo que suma. Entra con Discord.'),
    DR.im('c_dash')]);
}

// ── ⚙️ /settings ─────────────────────────────────────────────────────────────────────────────────────────────────────
/** El panel de ajustes, para abrirlo y para redibujarlo en cada clic. `niveles` = `NIVELES_CHAT` de avisos.js. Pura */
export function ajustesMsg(sv, cfg, niveles) {
  const cs = cfg.canales || [];
  const nivel = (niveles[cfg.vivo_nivel] || niveles.normal)[0].toLowerCase();
  const menciona = cfg.mencion !== false;
  return panel(COLOR.servidor, [DR.im('p_servidor', 'Tu servidor'), DR.titulo('settings', 'A tu gusto'),
    V.T('**Ajustes de la Liga en ' + sv + '**\n-# Los cambian los admins del servidor o quien tenga *Gestionar roles*.'),
    DR.fila('org', 'El apodo', cfg.nick
      ? '**Prendido** · #N y crew al lado del nombre. Cada quien elige el suyo con **/apodo**.'
      : '**Apagado** · su nombre solo. Quien quiera otro estilo lo elige con **/apodo**.', llave(!!cfg.nick, 'cfg:nick')),
    DR.fila('cartas_m', 'Dónde va /card', cs.length ? 'Sólo en ' + cs.map(canal).join(' ') : 'En **todos** los canales.',
      V.boton('Elegir', 'cfg:elegir:canales')),
    DR.fila('micro_v', 'ULAYA en vivo', cfg.vivo ? 'Habla **' + nivel + '** en ' + canal(cfg.vivo) + ' durante tus eventos. No menciona a nadie.'
      : '**Apagado** · cuenta cómo va tu evento en el canal que elijas. No menciona a nadie.',
    V.boton(cfg.vivo ? 'Cambiar' : 'Prender', 'cfg:elegir:vivo', cfg.vivo ? 2 : 3)),
    DR.fila('mega_o', 'Cambio de rango', cfg.avisos ? 'Avisa en ' + canal(cfg.avisos) + ' quién sube o baja de rango.'
      : '**Apagado** · avisa quién sube o baja de rango.', V.boton(cfg.avisos ? 'Cambiar' : 'Prender', 'cfg:elegir:avisos', cfg.avisos ? 2 : 3)),
    DR.fila('web', 'Si lo mencionan', (menciona ? '**Prendido** · contesta' : '**Apagado** · contesta') +
      ' a `@ULAYA card`, `@ULAYA card @alguien` y `@ULAYA vs @alguien`.', llave(menciona, 'cfg:mencion')),
    DR.fila('copa_d', 'El ascenso', (cfg.ascenso ? 'En ' + canal(cfg.ascenso) : '**Apagado**') + ' · el ranking de ascenso de tus ligas, siempre al día.',
      V.boton('Elegir', 'cfg:asc')),
    // 🎲 sin botón: van siempre que ULAYA está en vivo (ver `hayApuestas()` en avisos.js)
    DR.fila('moneda_v', 'Apuestas', '**Siempre** con ULAYA en vivo, con Puntos de Tienda. Para apagarlas, escríbele a la Liga.'),
    V.fila(V.boton('Más canales', 'cfg:mas', 2, { emoji: { name: '📣' } })),
    DR.im('c_servidor')]);
}

// ── 🧭 /setup ────────────────────────────────────────────────────────────────────────────────────────────────────────
/** Paso 0. `d` = `{nombre (ya limpio), icono, socio, medias (el paso donde quedó, o 0), nuevo, retomar, guia}`: los dos primeros
 *  botones llegan con su `custom_id`. Pura */
export function setupInicioMsg(d) {
  return DR.panel(COLOR.servidor, [DR.im('p_servidor', 'Tu servidor'), DR.titulo('setup', 'Seis pasos y listo'),
    V.seccion(d.socio ? '**' + d.nombre + '** ya es de la Liga. Deja a ULAYA a tu gusto.'
      : '**Bienvenido a la Liga Global, ' + d.nombre + '**. Tu gente suma al ranking y tiene su tarjeta.', V.mini(d.icono)),
    DR.fila('n1', 'Qué leo', 'Reviso mis permisos y busco tus canales de **eventos y llaves**. Tú corriges.'),
    DR.fila('n2', 'Dónde hablo', 'Eliges **cuánto hago** aquí y el canal donde ULAYA cuenta el evento.'),
    DR.fila('n3', 'Ves y aplicas', 'Nada cambia **hasta el paso 5**. Al final ' + (d.socio ? '' : 'entras a la Liga y ') + 'compruebo que todo ande.'),
    d.medias ? V.T('Quedó uno a medias en el **paso ' + d.medias + '**: puedes retomarlo.') : null,
    d.medias ? V.fila(DR.bot('▶️', 'Retomar', d.retomar), V.boton('Empezar de cero', d.nuevo), V.enlace('Qué es la Liga', d.guia, '📖'))
      : V.fila(DR.bot('🚀', 'Empezar', d.nuevo), V.enlace('Qué es la Liga', d.guia, '📖')),
    V.T('-# Tarda unos 2 minutos.'),
    DR.im('c_servidor')]);
}
// 📨 EL RECORDATORIO A LOS DUEÑOS (31/12/2026). Dlx: «escribe a esos dueños un recordatorio… que tienen que correr el comando setup…
// un botón, ¿quieres saber cómo se hace?… y que expiren en 2 semanas». Es un privado, UNA vez, a los servidores que tienen el bot y no lo
// configuraron. El botón cambia el mismo mensaje por los pasos; vencido, por `setupVencidoMsg()`, que no tiene botones.
/** `d` = `{nombre (ya limpio), icono, como (custom_id), vence (ms)}`. Pura */
export function setupRecordarMsg(d) {
  return DR.panel(COLOR.servidor, [DR.im('p_servidor', 'Tu servidor'),
    V.seccion('## Falta un paso en ' + d.nombre + '\n¡Hola! Te escribo de parte de **Dlx**, de **Under Legends** (la Liga Global). Ya estoy en tu servidor, '
      + 'pero todavía nadie corrió **/setup**, así que tus eventos no le suman puntos a tu gente.', V.mini(d.icono)),
    V.T('La Temporada 1 cierra este **domingo 3 de enero**. Si lo dejas listo en enero, tus eventos cuentan para la **Temporada 2**, que arranca '
      + 'en febrero.\nSon unos 2 minutos, y no cambio nada en tu servidor hasta que toques **Aplicar**.'),
    V.fila(V.boton('¿Quieres saber cómo se hace?', d.como, 1, { emoji: { name: '🧭' } })),
    V.T('-# Es el único recordatorio que te mando. Los botones sirven hasta el <t:' + Math.floor(d.vence / 1000) + ':D>.'),
    DR.im('c_servidor')]);
}
/** Los pasos, resumidos. `d` = `{servidor (el link para abrirlo), guia}`. Pura */
export function setupComoMsg(d) {
  return DR.panel(COLOR.servidor, [DR.im('p_servidor', 'Tu servidor'),
    V.T('## Así se hace, en 2 minutos\n**1. Escribe /setup** en cualquier canal de tu servidor. Pueden tú o quien tenga *Gestionar servidor*.\n'
      + '**2. Mis permisos.** Te digo si me falta alguno para leer tus eventos.\n'
      + '**3. Cuánto hago.** Eliges *Liga completa*, *Lo básico* o *Sólo leer*.\n'
      + '**4. Tus canales.** Yo busco los de anuncios, inscripciones, llaves y veredictos; tú corriges.\n'
      + '**5. Toca Aplicar.** Hasta ahí no cambia nada en tu servidor.'),
    V.T('Después el equipo de la Liga lo revisa, y te aviso en tu servidor cuando tus eventos empiecen a sumar.'),
    V.fila(d.servidor ? V.enlace('Ir a mi servidor', d.servidor, '🚀') : null, V.enlace('Qué es la Liga', d.guia, '📖')),
    DR.im('c_servidor')]);
}
/** El mismo mensaje cuando venció: sin botones. Pura */
export function setupVencidoMsg(d) {
  return DR.panel(COLOR.borra, [V.T('### ⏳ Este aviso venció\nPara sumar **' + ((d && d.nombre) || 'tu servidor') + '** a la Liga, escribe **/setup** en tu servidor cuando quieras.')]);
}
/** Paso 6, la confirmación. `d` = `{nombre, icono, cabeza (la pieza «PASO 6 DE 6»), fuera, configurado, chips, nota, comp (los renglones
 *  de lo comprobado), mal (cuántas cosas fallan), panel, kit, cambiar, comprobar}`. Pura */
export function setupListoMsg(d) {
  const t = d.mal ? ['setuprevisa', 'Falta arreglar algo'] : d.fuera ? ['setuppedido', 'Nos llegó tu pedido'] : ['setuplisto', 'Todo quedó listo'];
  const que = d.fuera ? 'Tu pedido para sumar **' + d.nombre + '** le llegó a la Liga. El equipo lo revisa y te aviso aquí.'
    : d.configurado ? '**' + d.nombre + '** quedó configurado. Tus ajustes valen desde ahora.'
      : '**' + d.nombre + '** ya está en la Liga Global. En unos 30 minutos leo tus eventos solo, tu gente puede verificarse y tener su ' +
        'tarjeta, y tu servidor sale en la página.';
  const comp = d.comp || [];
  return DR.panel(d.mal ? COLOR.ojo : COLOR.servidor, [DR.im('p_servidor', 'Tu servidor'), DR.titulo(t[0], t[1]), d.cabeza || null,
    V.seccion(que, V.mini(d.icono)), V.T(d.chips), d.nota ? V.T(d.nota) : null,
    comp.length ? V.T('**🔎 Lo comprobé**' + (d.mal ? ' · ' + cosas(d.mal) + ' para arreglar' : '') + '\n' + comp.join('\n')) : null,
    d.mal ? V.T('-# Lo aplicado ya quedó. Arregla eso en Discord (Editar canal → Permisos) y toca «Comprobar de nuevo».') : null,
    DR.fila('web', 'Tu dashboard', 'Horario de silencio, tus ligas, el resumen semanal y tu equipo de admins.', V.enlace('Abrir', d.panel, '📊')),
    DR.fila('candado', 'El anti-raid', 'Lo prende el dueño del servidor con **/antiraid**.'),
    V.fila(d.mal ? DR.bot('🔎', 'Comprobar de nuevo', d.comprobar) : null, d.kit ? V.enlace('Mi kit', d.kit, '🎁') : null, V.boton('Cambiar algo', d.cambiar)),
    DR.im('c_servidor')]);
}
const cosas = (n) => n + (n === 1 ? ' cosa' : ' cosas');
/** «Comprobar que todo anda». `d` = `{nombre, comp, mal, ojo, panel, comprobar, volver}`. Pura */
export function setupComprobadoMsg(d) {
  const t = d.mal ? '🔎 ' + d.nombre + ': ' + cosas(d.mal) + ' para arreglar' : d.ojo ? '🔎 ' + d.nombre + ': anda, con ' + cosas(d.ojo) + ' para mirar'
    : '✅ ' + d.nombre + ': todo anda';
  return DR.panel(d.mal ? COLOR.ojo : COLOR.servidor, [DR.titulo(d.mal ? 'setuprevisa' : 'setuplisto', d.mal ? 'Falta arreglar algo' : 'Todo quedó listo'),
    V.T('### ' + t), V.T((d.comp || []).join('\n') || 'No encontré nada que comprobar.'),
    d.mal ? V.T('-# Arréglalo en Discord (los permisos de cada canal están en Editar canal → Permisos) y vuelve a comprobar.') : null,
    V.fila(DR.bot('🔎', 'Comprobar de nuevo', d.comprobar, d.mal ? 3 : 2), V.boton('Volver', d.volver), V.enlace('Abrir mi dashboard', d.panel, '📊')),
    DR.im('c_servidor')]);
}

// ── 🛡️ /antiraid ─────────────────────────────────────────────────────────────────────────────────────────────────────
/** La página 1. Las cuentas las hace `panel()` de antiraid.js y llegan hechas: `d` = `{nombre, c (la config), cerrado, vencido, falta
 *  (permisos), sinServidor, prendido, apagado (qué botón va apagado), notas, link, horas, minutos}`. Pura */
export function antiraidMsg(d) {
  const { c, prendido: on, apagado: no } = d;
  const est = (k, fem) => '**' + (on[k] ? (fem ? 'Prendida' : 'Prendido') : (fem ? 'Apagada' : 'Apagado')) + '** · ';
  const hora = (t, f) => '<t:' + Math.floor(t / 1000) + ':' + f + '>';
  const btn = (k) => llave(on[k], 'ar:' + k, no[k]);
  return panel(COLOR.antiraid, [DR.im('p_antiraid', 'Aquí nadie entra'), DR.titulo('antiraid', 'Cuida tu servidor'),
    V.T('**Anti-raid de ' + d.nombre + '** · Sólo lo ven y lo cambian **el dueño del servidor y Dlx**. Los avisos traen botones y decide tu staff.' +
      (d.falta.length ? '\n⚠️ **Al bot le falta:** ' + d.falta.join(' · ') + '. Sin eso, lo que lo necesita queda apagado.' : '')),
    DR.fila('candado', 'Escudo', est('escudo') + 'corta spam, insultos de odio, menciones masivas y links a otros servidores.', btn('escudo')),
    DR.fila('campana_a', 'Alarma', est('oleada', 1) + 'avisa si entran muchas cuentas de golpe, de día y de noche.', btn('oleada')),
    DR.fila('mira_m', 'Vigila al staff', est('staff') + 'avisa si alguien banea, expulsa o borra canales en masa.', btn('staff')),
    d.cerrado ? DR.fila('rep', 'Está cerrado', d.vencido ? '⚠️ Pasó la hora y **no lo pude abrir**. Ábrelo tú y queda como estaba.'
      : 'Hasta las ' + hora(Date.parse(c.cerrado.hasta), 't') + '. **Abrir** lo deja como estaba.', DR.bot('🔓', 'Abrir', 'ar:abrir'))
      : DR.fila('rep', '¿Te atacan?', 'Corta invitaciones y mensajes directos hasta **' + d.horas + ' horas**, con la verificación al máximo.',
        V.boton('Cerrar todo', 'ar:cerrar', 4, Object.assign({ emoji: { name: '🚨' } }, d.sinServidor ? { disabled: true } : {}))),
    DR.fila('web', 'AUTOMÁTICO', est('auto') + (c.auto && c.por === 'dlx' ? 'lo prendió **Dlx** · ' : '') + 'si nadie contesta un aviso en **' + d.minutos +
      ' minutos**, actúa. Nunca expulsa ni banea.', btn('auto')),
    V.T('-# Salvo con AUTOMÁTICO, nunca actúo solo. El escudo actúa al instante y aísla 10 minutos a quien menciona en masa o pega links; los de la Liga pasan. ' +
      'La alarma también salta si Discord detecta un raid. La vigilancia también avisa si alguien crea ' +
      'webhooks o canales en masa, o le da permisos de banear a una cuenta que no es un bot. AUTOMÁTICO es experimental: con una oleada cierra el ' +
      'servidor; si no, saca los roles a quien hace el daño, y se devuelven con un botón. Nada va por mensaje directo.'),
    V.T('**Canal de los avisos** · ' + (c.canal ? canal(c.canal) : '**elige uno** (sin canal, la alarma y la vigilancia no pueden avisar)') +
      (c.canal && c.canalMal ? '\n⚠️ **No puedo escribir ahí** desde ' + hora(Number(c.canalMal.t) || Date.now(), 'R') +
        ': lo borraron o me sacaron el permiso. Elige otro; mientras tanto, los avisos no llegan.' : '')),
    V.fila({ type: 8, custom_id: 'ar:canal', placeholder: 'El canal de los avisos (uno que vea el staff)', min_values: 0, max_values: 1, channel_types: [0] }),
    d.notas && d.notas.length ? V.T(d.notas.map((x) => '> ' + x).join('\n')) : null,
    V.fila(d.falta.length && d.link ? V.enlace('Darle los permisos', d.link, '🔑') : null, V.boton('Anti-nuke, anti-bot y copia ▸', 'ar:pag2')),
    DR.im('c_antiraid')]);
}
