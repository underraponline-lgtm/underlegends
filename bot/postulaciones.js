// 💼 LAS POSTULACIONES AL STAFF, EN DRA Y EN TODA LA LIGA (29/11/2026). La idea es de Dlx:
//   «crear opciones: ¿a qué te gustaría postularte? Organizador, DJ, jurado, host… y también staff de la página web», y
//   «que el usuario tenga la opción, cuando se postule, de enviar su postulación a todos los servidores de rap, sí o no».
//
// LO DECIDIDO, Y POR QUÉ ASÍ:
//   · EL PANEL de 💼˚┊postulaciones reemplaza al de YAGPDB: la franja, el texto, el cartel «Postúlate» y un menú con los
//     cinco puestos (`PUESTOS`), más «¿Cómo postularse?» y «Beneficios» (efímeros). `panelMsg()`.
//   · EL FORMULARIO (`modalMsg()`): lo que preguntan casi todos los servidores (medido el 29/11 en los 13 que tienen canal
//     de postulaciones): experiencia y dónde, disponibilidad, por qué, y una pregunta propia del puesto (jurado: qué
//     mira al votar; DJ: qué beats; …). Y al final, «¿a dónde la mandamos?»: SOLO A DRA o A DRA Y A TODOS los servidores
//     con postulaciones abiertas. El AKA y el país salen del padrón: no se vuelven a preguntar. ⚠️ No se pregunta la edad.
//   · EN DRA la revisa nuestro staff en reportes → POSTULACIONES (`HILO_DRA`); en los otros, en su canal de postulaciones
//     (Dlx, 29/11: «A y B, B por defecto»): el público que ya tienen, o el de staff que elijan en su panel, o ninguno
//     («no» en su panel). La lista la arma el ciclo (`bot/postulaciones.py --sv`, KV `postula:sv`): sin canal activo, no
//     se incluye hasta que lo activen.
//   · ELLOS DECIDEN (Dlx, 29/11: «ellos aceptan, nosotros no»): «Aceptar» / «Rechazar» en la ficha, sólo quien puede
//     manejar roles en ese servidor (en DRA, además, el rol Staff). El rol lo dan ellos; en DRA lo da el bot.
//   · A LA PERSONA le llega a su campana (y a su hilo 📬 de DRA, la campana única de bot/buzon.js): «te aceptaron en X e
//     Y», con «Elegir dónde tomo el rol» (`eleccionMsg()`), y la advertencia de no aceptar sólo por tener el rol.
//   · Una postulación abierta por puesto; las respuestas se guardan 90 días y se van con «olvidarme».
// La prueba: bot/postulaciones_prueba.mjs.
import * as V from './vista.js';
import * as DR from './dragon.js';

import { preferencias } from './panel_extras.js';

export const GUILD_DRA = '841017460341604382';
export const CANAL_DRA = '1501046162025611285';          // 💼˚┊postulaciones
export const FORO_REPORTES = '1469848801362579529';     // 「🚨」reportes del staff: el hilo POSTULACIONES vive ahí
export const ROL_MIEMBRO = '1101257512273055745';        // verificado = Miembro de DRA (bot/presentate.js)
export const ROL_STAFF = '1222421810495098900';          // ⚙️ Staff de DRA: decide las de DRA
export const DLX = '739338101603696681';
export const ESTADO = 'postula_dc';                      // el estado del objeto: `{panel: {canal, msg}, hilo}`
export const KV_SV = 'postula:sv';                       // la lista que arma el ciclo: `[{g, n, canal}]`
export const DIA = 24 * 3600 * 1000;
export const VIDA_MS = 90 * DIA;                         // las respuestas, 90 días
export const DE_NUEVO_MS = 30 * DIA;                     // una abierta por puesto; sin respuesta, se puede otra a los 30 días
//: 🛡️ contra el abuso (Dlx, 29/11/2026: «mete cooldown o algo para evitar abuso en general»): 10 min entre una y otra de
//: la misma persona, 3 por día, y 30 por hora entre todos (cada una puede llegar a varios servidores a la vez)
export const ENTRE_MS = 10 * 60 * 1000;
export const DIA_MAX = 3;
export const HORA_MAX_TODOS = 30;
//: 💬 los canales que nombran los textos
export const CANAL_VERIFICAR = '1506094409438199988';    // •「✅」verificate-aqui
export const CANAL_TICKETS = '1498326838576156904';      // 🎟️˚┊ticket-soporte
export const R2 = 'https://pub-70d5821d06a8432c9cffd0c102195000.r2.dev';

//: los puestos: clave, nombre, emoji, de qué se trata, la pregunta propia (etiqueta ≤45, ejemplo ≤100) y el rol de DRA
export const PUESTOS = {
  org: { n: 'Organizador', e: '🏆', d: 'Arma y lleva los eventos', i: 'copa_d', t: 'Armas la compe: el **formato**, los **cupos** y la **hora**. Llevas la llave hasta el campeón.', rol: '1504250873566597303',
    q: ['¿Cómo armarías una compe?', 'Formato, cupos, horarios y qué haces si alguien no llega'] },
  jur: { n: 'Jurado', e: '⚖️', d: 'Vota las batallas', i: 'jur_a', t: 'Oyes cada batalla y votas quién ganó por su **técnica**, su **flow** y sus **respuestas**.', rol: '1504250938871906496',
    q: ['¿Qué miras al votar?', 'Qué pesa más para ti (técnica, flow, respuestas…) y cómo desempatas'] },
  host: { n: 'Host', e: '🎙️', d: 'Presenta y le da vida al evento', i: 'micro_m', t: 'Presentas a cada rapero, das los turnos y mantienes **arriba el ambiente**.', rol: '1504250934195388526',
    q: ['¿Cómo mantienes el ambiente arriba?', 'Qué haces en un momento muerto, o si dos se pelean'] },
  dj: { n: 'DJ', e: '🎧', d: 'Pone los beats', i: 'dj', t: 'Eliges el **beat** de cada batalla y lo pones a tiempo, sin cortes.', rol: '1504250936368038019',
    q: ['¿Qué beats pones?', 'Cómo eliges el beat de cada batalla y desde dónde lo pasas'] },
  // 🌐 el rol lo creó el bot el 29/11/2026 (Dlx: «sí, crea el staff web»), debajo de DJ
  web: { n: 'Staff de la página', e: '🌐', d: 'Cuida underlegends.pages.dev', i: 'web', c: 'Staff web', t: 'Cuidas las llaves y los videos de la página. Mientras ayudes, tienes el **Pase Premium** 💎', rol: '1576498304693440562',
    q: ['¿Qué harías en la página?', 'Quién es quién en las llaves, revisar videos, AKAs y banderas, errores, comentarios, difundirla'] },
};
//: lo que hace el Staff de la página (Dlx, 29/11: «me gustan todas, y promocionar la página web, claro»)
export const TAREAS_WEB = ['Confirmar quién es quién en las llaves', 'Revisar las batallas en video que sube la gente',
  'Corregir AKAs y banderas', 'Reportar errores de la página', 'Moderar los comentarios', 'Promocionar la página'];

const SNOW = /^\d{15,22}$/;
export const esId = (x) => SNOW.test(String(x || ''));
const esPuesto = (k) => Object.prototype.hasOwnProperty.call(PUESTOS, k);
/** Lo que escribió, para mostrarlo: sin menciones, sin @everyone ni markdown que rompa el mensaje, cortado. Pura. */
export const seguro = (s, n = 400) => {
  // sin `https://` y con los corchetes escapados: «[discord.com](https://otro)» no sale como un enlace disfrazado
  let x = String(s == null ? '' : s).replace(/https?:\/\//gi, '').replace(/<(@[!&]?|#)\d{15,22}>/g, '').replace(/@(everyone|here)/gi, '@​$1')
    .replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim();
  if (x.length > n) x = x.slice(0, n - 1).trimEnd() + '…';
  return x.replace(/([\\*_~|`>#[\]])/g, '\\$1');
};
const lista = (xs) => (xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' y ' + xs[xs.length - 1]);
/** ¿Puede decidir en ese servidor? Quien maneja roles, administra o gestiona el servidor; en DRA, además, el Staff y Dlx. Pura. */
export function puedeDecidir(i) {
  const m = (i && i.member) || {};
  const id = String((m.user && m.user.id) || '');
  let p = 0n;
  try { p = BigInt(m.permissions || '0'); } catch (e) { p = 0n; }
  if ((p & 0x8n) || (p & 0x20n) || (p & 0x10000000n)) return true;
  return String(i && i.guild_id) === GUILD_DRA && (id === DLX || (m.roles || []).map(String).includes(ROL_STAFF));
}

// ═══ 🖼️ EL PANEL ═══════════════════════════════════════════════════════════════════════════════════════════════════
export const MENU = 'pos:p';
/** El panel, con el dragón (22/12/2026): la portada, un puesto por fila con su botón (`pos:p:<puesto>`) y los dos de saber más. Pura. */
export function panelMsg() {
  return DR.panel(DR.COL.postulaciones, [DR.im('p_postulaciones', 'Únete al equipo'),
    DR.titulo('postulaciones', '¿Qué te gustaría hacer?'), V.T('Es un formulario corto. Si es tu primera vez, dilo: **también buscamos gente nueva** 🙌'),
    ...Object.entries(PUESTOS).map(([k, p]) => DR.fila(p.i, p.c || p.n, p.t, DR.bot('🙋', 'Postularme', MENU + ':' + k))),
    DR.im('c_postulaciones'),
    V.fila(DR.bot('💡', '¿Cómo funciona?', 'pos:como', 1), DR.bot('🎁', 'Beneficios', 'pos:ben', 2)),
    V.T('-# Al final eliges si va sólo a DRA o a todos los servidores que buscan staff. Primero verifícate en <#' + CANAL_VERIFICAR + '>. ¿Dudas? <#' + CANAL_TICKETS + '>.')]);
}
/** «¿Cómo postularse?» (efímero). `n`: a cuántos servidores más llega hoy. Pura. */
export function comoMsg(n = 0) {
  return V.mensaje({ color: V.COLOR.mag, efimero: true, dentro: [V.T('### 📝 ¿Cómo postularse?\n'
    + '1. Verifícate en <#' + CANAL_VERIFICAR + '> (el rol Miembro): la postulación va con tu AKA y tu país del padrón.\n'
    + '2. Toca «Postularme» en tu puesto y responde el formulario: tu experiencia, tu disponibilidad, por qué quieres entrar y '
    + 'una pregunta del puesto.\n'
    + '3. Al final eliges **sólo DRA** o **DRA y ' + (n > 0 ? n + ' servidores más' : 'los demás servidores') + '** de la Liga '
    + 'con postulaciones abiertas.\n'
    + '4. El staff de cada servidor la revisa y decide. Las respuestas te llegan a tu campana y a tu hilo 📬 de avisos, '
    + 'y si te aceptan en varios, eliges dónde tomas el rol.\n'
    + '-# Una postulación abierta por puesto, hasta ' + DIA_MAX + ' por día. ¿Dudas? Abre un ticket en <#' + CANAL_TICKETS + '>.')] });
}
/** «Beneficios» (efímero). ⚠️ Lo que dice tiene que ser cierto hoy. Pura.
 *  🌐 El Staff de la página tiene MÁS que el resto (Dlx, 29/11/2026: «que los de la página web tengan más beneficios que
 *  los staff, así tenemos más staff en la página web… tener el premium sería una buena recompensa e incentivo para que la
 *  gente esté activa, ayudando»): el Pase Premium mientras esté activo. */
export function beneficiosMsg() {
  return V.mensaje({ color: V.COLOR.verde, efimero: true, dentro: [V.T('### 🌟 Beneficios\n'
    + '- Tu rol del puesto en DRA y entrar al equipo que hace los eventos de la Liga.\n'
    + '- Las herramientas de la Liga: el bot en vivo, el Dashboard de los eventos y las llaves.\n'
    + '- Que tu trabajo se vea: los eventos que organizas, juras, presentas o musicalizas quedan en la página.\n'
    + '- Con una sola postulación, que te conozcan todos los servidores de la Liga que buscan staff.\n'
    + '### 🌐 Staff de la página: todo eso y más\n'
    + '- **El Pase Premium** mientras estés activo ayudando.\n'
    + '- Lo que haces: ' + TAREAS_WEB.map((t) => t.charAt(0).toLowerCase() + t.slice(1)).join(', ') + '.')] });
}

// ═══ 📝 EL FORMULARIO ══════════════════════════════════════════════════════════════════════════════════════════════
export const ID_MODAL = 'pos:m:';
/** El formulario de un puesto (tipo 9). `n`: a cuántos servidores más llegaría con «a todos». Pura. */
export function modalMsg(puesto, n = 0) {
  const p = PUESTOS[puesto];
  const texto = (id, et, ph, estilo, max, req = true) => ({ type: 18, label: et,
    component: { type: 4, custom_id: id, style: estilo, min_length: req ? 3 : 0, max_length: max, required: req, placeholder: ph } });
  return { type: 9, data: { custom_id: ID_MODAL + puesto, title: (p.e + ' Postulación · ' + p.n).slice(0, 45), components: [
    texto('exp', 'Tu experiencia', 'Dónde y cuánto tiempo: servidores, plazas, ligas. Si es tu primera vez, dilo', 2, 400),
    texto('disp', 'Tu disponibilidad', 'Días y horas, con tu zona horaria', 1, 120),
    texto('porq', '¿Por qué quieres entrar?', 'Qué le aportarías al equipo', 2, 400),
    texto('extra', p.q[0], p.q[1], 2, 400),
    { type: 18, label: '¿A dónde la mandamos?', description: 'Cada servidor decide la suya',
      component: { type: 3, custom_id: 'destino', min_values: 1, max_values: 1, required: true, options: [
        { label: 'Sólo a DRA', value: 'dra', emoji: { name: '🏠' }, default: n <= 0 },
        { label: n > 0 ? 'A DRA y a ' + n + ' servidores más' : 'A DRA y a los demás servidores', value: 'todos', emoji: { name: '🌎' },
          description: 'Los de la Liga con postulaciones abiertas', default: n > 0 },
      ] } },
  ] } };
}
/** Lo que vino en el formulario: `{exp, disp, porq, extra, destino}`. Lee el Label (tipo 18) y las filas. Pura. */
export function leerModal(i) {
  const out = {};
  const uno = (c) => {
    if (!c || !c.custom_id) return;
    out[c.custom_id] = Array.isArray(c.values) ? String(c.values[0] || '') : String(c.value == null ? '' : c.value);
  };
  for (const f of (i && i.data && i.data.components) || []) {
    if (f && f.component) uno(f.component);
    for (const c of (f && f.components) || []) uno(c);
  }
  return out;
}
/** ¿Está completo? `{ok, r: {exp, disp, porq, extra}, destino, falta}`. Pura. */
export function deModal(f) {
  const x = f || {};
  const lleno = (v) => /[a-z0-9áéíóúñ].*[a-z0-9áéíóúñ]/i.test(String(v || '').trim());
  const r = { exp: String(x.exp || '').trim().slice(0, 400), disp: String(x.disp || '').trim().slice(0, 120),
    porq: String(x.porq || '').trim().slice(0, 400), extra: String(x.extra || '').trim().slice(0, 400) };
  const falta = Object.keys(r).filter((k) => !lleno(r[k]));
  return { ok: !falta.length, r, destino: x.destino === 'todos' ? 'todos' : 'dra', falta };
}

// ═══ 🗂️ LA FICHA, PARA EL STAFF DE CADA SERVIDOR ═══════════════════════════════════════════════════════════════════
/**
 * La ficha de una postulación (V2, sin sonar a nadie). `p`: `{id, quien, puesto, r, nombre, aka, pais, foto, destino, n}`
 * (`n`: a cuántos servidores fue en total). `e`: lo que pasó acá `{estado: 'p'|'a'|'r'|'t', por}`; pendiente, con
 * «Aceptar» y «Rechazar». `dra`: si es la de DRA (ahí el rol lo da el bot). Pura.
 */
export function fichaMsg(p, e = {}, dra = false) {
  const P = PUESTOS[p.puesto] || { n: p.puesto, e: '📝', q: ['', ''] };
  const quien = (p.aka || p.nombre) ? '**' + seguro(p.aka || p.nombre, 40) + '**' + (p.aka && p.nombre && p.nombre !== p.aka ? ' (' + seguro(p.nombre, 40) + ')' : '')
    : 'Alguien';
  const cab = '### ' + P.e + ' Postulación · ' + P.n + '\n' + quien + ' · <@' + p.quien + '>' + (p.pais ? ' · ' + seguro(p.pais, 30) : '');
  const r = p.r || {};
  const cuerpo = ['**Experiencia**\n' + seguro(r.exp), '**Disponibilidad**\n' + seguro(r.disp, 120), '**¿Por qué quiere entrar?**\n' + seguro(r.porq),
    '**' + P.q[0] + '**\n' + seguro(r.extra)].concat(r.sv && Array.isArray(r.sv[e.g]) ? ['**' + seguro(r.sv[e.g][0], 90) + '**\n' + seguro(r.sv[e.g][1], 200)] : []).join('\n\n');
  const de = p.web ? 'Se postuló desde la página' : 'Se postuló desde DRA';
  const donde = p.destino === 'todos' && (p.n || 0) > 1 ? de + ' a ' + p.n + ' servidores de la Liga a la vez: cada uno decide la suya.'
    : de + '.';
  const est = e.estado === 'e' ? '📅 **En entrevista**' + (esId(e.por) ? ' con <@' + e.por + '>' : '') + '. Le avisamos que le van a escribir.'
    : e.estado === 'a' ? '✅ **Aceptada**' + (esId(e.por) ? ' por <@' + e.por + '>' : '') + '. Le avisamos: falta que elija dónde toma el rol.'
    : e.estado === 'r' ? '❌ **Rechazada**' + (esId(e.por) ? ' por <@' + e.por + '>' : '') + '.'
      : e.estado === 't' ? '🙋 **Eligió tomar el rol acá.** ' + (dra ? (P.rol ? 'Ya tiene su rol de ' + P.n + '.' : 'Denle su rol de ' + P.n + '.')
        : 'Denle su rol de ' + P.n + '.') : '';
  const foto = /^https:\/\//.test(String(p.foto || '')) ? p.foto : '';
  return {
    flags: V.V2, allowed_mentions: { parse: [] },
    components: [
      V.caja(e.estado === 'r' ? V.COLOR.rojo : e.estado === 'a' || e.estado === 't' ? V.COLOR.verde : e.estado === 'e' ? V.COLOR.amar : V.COLOR.mag, [
        foto ? V.seccion(cab, V.mini(foto)) : V.T(cab), V.sep(), V.T(cuerpo),
        V.T('-# ' + donde + (est ? '' : ' Sólo quien maneja roles en este servidor puede decidir.')),
      ].concat(est ? [V.T(est)] : [])),
    ].concat(filasFicha(p.id, e.estado || 'p')),
  };
}

/**
 * Los botones de la ficha (Dlx, 29/11/2026, con la estructura de las postulaciones de antes: «entrevista», «decisión
 * final», «información del usuario» y «notas»): pendiente, «Aceptar» · «Entrevista» · «Rechazar»; en entrevista, «Aceptar»
 * · «Rechazar»; y siempre «Ver a la persona» y «Nota» (efímeros, sólo quien decide: las notas NO van en la ficha, que en
 * otros servidores está en su canal público). Pura.
 */
export function filasFicha(id, estado) {
  const b = (t, k, st, em) => V.boton(t, 'pos:' + k + ':' + id, st, { emoji: { name: em } });
  const decide = estado === 'p' ? [b('Aceptar', 'a', 3, '✅'), b('Entrevista', 'i', 1, '📅'), b('Rechazar', 'r', 4, '❌')]
    : estado === 'e' ? [b('Aceptar', 'a', 3, '✅'), b('Rechazar', 'r', 4, '❌')] : [];
  const ver = [b('Ver a la persona', 'v', 2, '👤'), b('Nota', 'n', 2, '📝')];
  return decide.length ? [V.fila(...decide), V.fila(...ver)] : [V.fila(...ver)];
}

// ═══ 🙋 ELEGIR DÓNDE TOMO EL ROL ═══════════════════════════════════════════════════════════════════════════════════
export const AVISO_ROL = '⚠️ **Antes de elegir:** piensa cuánto puedes ayudar de verdad en cada uno. Tomar un rol es un '
  + 'compromiso con ese servidor y su gente; no lo tomes sólo por tenerlo en todos.';
/** El efímero de «Elegir dónde tomo el rol». `p`: `{id, puesto, envios: [{g, n, estado}]}`. Pura. */
export function eleccionMsg(p) {
  const P = PUESTOS[(p && p.puesto)] || { n: 'staff', e: '📝' };
  const es = ((p && p.envios) || []);
  const acept = es.filter((x) => x.estado === 'a' || x.estado === 't');
  // ❌ las razones del rechazo, sólo para la persona (nunca en la ficha ni en un canal)
  const razones = es.filter((x) => x.estado === 'r' && x.razon).map((x) => '-# ❌ ' + (x.n || 'Un servidor') + ': ' + seguro(x.razon, 200)).join('\n');
  if (!acept.length) {
    const pend = es.filter((x) => x.estado === 'p').length;
    const entre = es.filter((x) => x.estado === 'e').map((x) => '**' + (x.n || 'un servidor') + '**');
    return V.avisoMsg((entre.length ? '📅 Te quieren entrevistar como ' + P.n + ' en ' + lista(entre) + ': te van a escribir por Discord.'
      : pend ? '⏳ Tu postulación como ' + P.n + ' sigue en revisión en ' + pend + (pend === 1 ? ' servidor.' : ' servidores.')
        : 'Esta vez no te aceptaron como ' + P.n + '. Puedes volver a postularte cuando quieras.') + (razones ? '\n' + razones : ''));
  }
  const bs = acept.slice(0, 20).map((x) => (x.estado === 't'
    ? V.boton(String(x.n || 'Servidor').slice(0, 70), 'pos:x:' + p.id + ':' + x.g, 2, { emoji: { name: '✅' }, disabled: true })
    : V.boton(('Tomo el rol en ' + (x.n || 'ese servidor')).slice(0, 80), 'pos:t:' + p.id + ':' + x.g, 3, { emoji: { name: '🙋' } })));
  const filas = [];
  for (let k = 0; k < bs.length; k += 5) filas.push(V.fila(...bs.slice(k, k + 5)));
  const pend = es.filter((x) => x.estado === 'p').length;
  return { flags: V.V2 | V.EFIMERO, allowed_mentions: { parse: [] }, components: [V.caja(V.COLOR.verde, [V.T('### ' + P.e + ' Te aceptaron como ' + P.n
    + '\nEn ' + lista(acept.map((x) => '**' + (x.n || 'un servidor') + '**')) + '. Elige en cuáles tomas el rol: puede ser en más de uno.'
    + (pend ? '\n-# Todavía falta la respuesta de ' + pend + (pend === 1 ? ' servidor.' : ' servidores.') : '') + (razones ? '\n' + razones : '')),
  V.T(AVISO_ROL)])].concat(filas) };
}
/** El aviso a su campana (y a su hilo 📬): `{titulo, cuerpo}` según cómo va su postulación. Pura. */
export function avisoDe(p) {
  const P = PUESTOS[(p && p.puesto)] || { n: 'staff', e: '📝' };
  const es = ((p && p.envios) || []);
  const si = es.filter((x) => x.estado === 'a' || x.estado === 't').map((x) => x.n || 'un servidor');
  const no = es.filter((x) => x.estado === 'r').length;
  const pend = es.filter((x) => x.estado === 'p').length;
  const entre = es.filter((x) => x.estado === 'e').map((x) => x.n || 'un servidor');
  if (si.length) {
    return { titulo: '✅ Te aceptaron como ' + P.n, cuerpo: 'En ' + lista(si) + '. Elige dónde tomas el rol.' + (pend + entre.length ? ' Faltan ' + (pend + entre.length) + ' por responder.' : '') };
  }
  if (entre.length) return { titulo: '📅 Te quieren entrevistar como ' + P.n, cuerpo: 'En ' + lista(entre) + '. Te van a escribir por Discord para coordinarla.' };
  if (!pend) return { titulo: '📝 Tu postulación como ' + P.n, cuerpo: 'Esta vez no quedaste' + (no > 1 ? ' en ninguno de los ' + no + ' servidores' : '') + '. Puedes volver a postularte.' };
  return null;
}

// ═══ 🗄️ EN EL OBJETO ═══════════════════════════════════════════════════════════════════════════════════════════════
export function tablas(sql) {
  sql.exec('CREATE TABLE IF NOT EXISTS postula (id INTEGER PRIMARY KEY AUTOINCREMENT, quien TEXT NOT NULL, puesto TEXT NOT NULL, '
    + 'r TEXT, destino TEXT, nombre TEXT, aka TEXT, pais TEXT, foto TEXT, t INTEGER NOT NULL)');
  sql.exec('CREATE INDEX IF NOT EXISTS postula_quien ON postula (quien, puesto)');
  sql.exec('CREATE TABLE IF NOT EXISTS postula_envio (id INTEGER NOT NULL, g TEXT NOT NULL, n TEXT, canal TEXT, msg TEXT, '
    + "estado TEXT NOT NULL DEFAULT 'p', por TEXT, t INTEGER, PRIMARY KEY (id, g))");
  // 📅📝 (29/11/2026) lo que trae la persona de la Liga, y la razón del rechazo y las notas del staff de cada servidor
  for (const q of ['ALTER TABLE postula ADD COLUMN ev INTEGER', 'ALTER TABLE postula ADD COLUMN rg TEXT', 'ALTER TABLE postula ADD COLUMN clave TEXT', 'ALTER TABLE postula ADD COLUMN web INTEGER',
    'ALTER TABLE postula_envio ADD COLUMN razon TEXT', 'ALTER TABLE postula_envio ADD COLUMN notas TEXT']) {
    try { sql.exec(q); } catch (e) { /* ya estaba */ }
  }
}
const fila1 = (sql, q, ...a) => sql.exec(q, ...a).toArray()[0] || null;
function una(o, id) {
  const p = fila1(o.sql, 'SELECT * FROM postula WHERE id = ?', Number(id));
  if (!p) return null;
  let r = {};
  try { r = JSON.parse(p.r || '{}'); } catch (e) { r = {}; }
  const envios = o.sql.exec('SELECT g, n, canal, msg, estado, por, t, razon, notas FROM postula_envio WHERE id = ? ORDER BY t', Number(id)).toArray()
    .map((x) => { let ns = []; try { ns = JSON.parse(x.notas || '[]'); } catch (e) { ns = []; } return Object.assign({}, x, { notas: ns }); });
  return Object.assign({}, p, { r, envios, n: envios.length });
}
/** ¿Tiene una abierta para ese puesto? (sin respuesta de nadie y de menos de 30 días) */
function abierta(o, quien, puesto, ahora) {
  const xs = o.sql.exec('SELECT id, t FROM postula WHERE quien = ? AND puesto = ? AND t > ? ORDER BY t DESC', String(quien), String(puesto),
    ahora - DE_NUEVO_MS).toArray();
  for (const x of xs) {
    const pend = fila1(o.sql, "SELECT COUNT(*) AS n FROM postula_envio WHERE id = ? AND estado = 'p'", x.id);
    const dec = fila1(o.sql, "SELECT COUNT(*) AS n FROM postula_envio WHERE id = ? AND estado <> 'p'", x.id);
    if (pend && pend.n > 0 && !(dec && dec.n > 0)) return x.id;
  }
  return 0;
}
/** 🛡️ Los topes contra el abuso: `{espera: ms}`, `{dia: n}` o `{lleno: true}`; null si puede. */
export function topes(o, quien, ahora = Date.now()) {
  const ult = fila1(o.sql, 'SELECT MAX(t) AS t FROM postula WHERE quien = ?', String(quien));
  if (ult && ult.t && ahora - ult.t < ENTRE_MS) return { espera: ENTRE_MS - (ahora - ult.t) };
  const dia = fila1(o.sql, 'SELECT COUNT(*) AS n FROM postula WHERE quien = ? AND t > ?', String(quien), ahora - DIA);
  if (dia && dia.n >= DIA_MAX) return { dia: dia.n };
  const hora = fila1(o.sql, 'SELECT COUNT(*) AS n FROM postula WHERE t > ?', ahora - 3600 * 1000);
  if (hora && hora.n >= HORA_MAX_TODOS) return { lleno: true };
  return null;
}
/** El «no» de los topes en palabras. Pura. */
export function porQueNo(t) {
  if (!t) return '';
  if (t.espera) return '⏳ Acabas de postularte: espera ' + Math.ceil(t.espera / 60000) + ' min para mandar otra.';
  if (t.dia) return 'Ya mandaste ' + t.dia + ' postulaciones hoy: vuelve mañana.';
  return 'Hay muchas postulaciones en esta hora: prueba en un rato.';
}
/** `/postula-nueva`: `{quien, puesto, r, destino, nombre, aka, pais, foto}` → `{id}` o `{ya: <id>}`. */
export function nueva(o, d, ahora = Date.now()) {
  const quien = String(d.quien || '');
  if (!esId(quien) || !esPuesto(d.puesto)) return { error: 'faltan datos' };
  const ya = abierta(o, quien, d.puesto, ahora);
  if (ya) return { ya };
  const tope = topes(o, quien, ahora);
  if (tope) return tope;
  const s = (x, n) => String(x == null ? '' : x).slice(0, n);
  o.sql.exec('INSERT INTO postula (quien, puesto, r, destino, nombre, aka, pais, foto, t, ev, rg, clave, web) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    quien, d.puesto, JSON.stringify(d.r || {}).slice(0, 9000), d.destino === 'todos' ? 'todos' : 'dra', s(d.nombre, 80), s(d.aka, 40), s(d.pais, 40),
    /^https:\/\//.test(String(d.foto || '')) ? s(d.foto, 300) : '', ahora, Number(d.ev) || 0, s(d.rg, 4), s(d.clave, 60), d.web ? 1 : 0);
  const id = Number((fila1(o.sql, 'SELECT last_insert_rowid() AS id') || {}).id || 0);
  return { id };
}
/** `/postula-envio`: dónde quedó su ficha en un servidor `{id, g, n, canal, msg}` (o `{id, g, fallo: true}` si no se pudo). */
export function envio(o, d, ahora = Date.now()) {
  if (!Number(d.id) || !esId(d.g)) return { error: 'faltan datos' };
  if (d.fallo) { o.sql.exec('DELETE FROM postula_envio WHERE id = ? AND g = ?', Number(d.id), String(d.g)); return { ok: true }; }
  o.sql.exec("INSERT INTO postula_envio (id, g, n, canal, msg, estado, t) VALUES (?, ?, ?, ?, ?, 'p', ?) ON CONFLICT(id, g) DO UPDATE SET "
    + 'canal = excluded.canal, msg = excluded.msg', Number(d.id), String(d.g), String(d.n || '').slice(0, 40), String(d.canal || ''),
  String(d.msg || ''), ahora);
  return { ok: true };
}
/** El aviso de su campana, al día con cómo va (una fila por postulación: `pos:<id>`) */
function avisar(o, p, ahora) {
  const a = avisoDe(p);
  if (!a || typeof o.aBandeja !== 'function') return;
  o.aBandeja(p.quien, 'pos:' + p.id, 'postula', a.titulo, a.cuerpo, '', '', ahora);
}
/**
 * `/postula-decidir`: `{id, g, estado: 'e'|'a'|'r', por, razon?}` → `{ok, p, e}`; si ya estaba decidida, `{ya: estado}`.
 * Pendiente → entrevista, aceptada o rechazada; en entrevista → aceptada o rechazada. La razón (opcional) sólo al rechazar.
 */
export function decidir(o, d, ahora = Date.now()) {
  if (!Number(d.id) || !esId(d.g) || !['e', 'a', 'r'].includes(d.estado)) return { error: 'faltan datos' };
  const e = fila1(o.sql, 'SELECT estado FROM postula_envio WHERE id = ? AND g = ?', Number(d.id), String(d.g));
  if (!e) return { error: 'no está' };
  if (!(e.estado === 'p' || (e.estado === 'e' && d.estado !== 'e'))) return { ya: e.estado, p: una(o, d.id) };
  o.sql.exec('UPDATE postula_envio SET estado = ?, por = ?, t = ?, razon = ? WHERE id = ? AND g = ?', d.estado, String(d.por || ''), ahora,
    d.estado === 'r' ? String(d.razon || '').trim().slice(0, 300) : null, Number(d.id), String(d.g));
  const p = una(o, d.id);
  avisar(o, p, ahora);
  return { ok: true, p, e: p.envios.find((x) => x.g === String(d.g)) };
}
/** `/postula-tomar`: `{id, g, quien}` → `{ok, p, e}` (sólo la persona, y sólo donde la aceptaron). */
export function tomar(o, d, ahora = Date.now()) {
  const p = una(o, d.id);
  if (!p || String(p.quien) !== String(d.quien || '')) return { error: 'no es tuya' };
  const e = p.envios.find((x) => x.g === String(d.g || ''));
  if (!e || (e.estado !== 'a' && e.estado !== 't')) return { error: 'no te aceptaron ahí' };
  if (e.estado === 'a') o.sql.exec("UPDATE postula_envio SET estado = 't' WHERE id = ? AND g = ?", Number(d.id), String(d.g));
  const p2 = una(o, d.id);
  return { ok: true, ya: e.estado === 't', p: p2, e: p2.envios.find((x) => x.g === String(d.g)) };
}
/** `/postula-ver`: `{id, quien}` → la postulación de esa persona (para «Elegir dónde tomo el rol») */
export function ver(o, d) {
  const p = una(o, d.id);
  if (!p || String(p.quien) !== String(d.quien || '')) return { error: 'no es tuya' };
  return { ok: true, p };
}
/** `/postula-mias`: las de una persona, para la página: sin las notas del staff, sin la razón y sin quién decidió */
export function mias(o, d) {
  if (!esId(d.quien)) return { error: 'faltan datos' };
  return { ok: true, mias: o.sql.exec('SELECT id, puesto, t FROM postula WHERE quien = ? ORDER BY id DESC LIMIT 12', String(d.quien)).toArray()
    .map((x) => ({ id: x.id, puesto: x.puesto, t: x.t, donde: o.sql.exec('SELECT g, n, estado FROM postula_envio WHERE id = ? ORDER BY t', x.id).toArray() })) };
}
/** `/postula-nota`: `{id, g, por, txt}`: una nota del staff de ESE servidor (hasta 10; sólo la ven ellos, en «Ver a la persona») */
export function nota(o, d, ahora = Date.now()) {
  const e = fila1(o.sql, 'SELECT notas FROM postula_envio WHERE id = ? AND g = ?', Number(d.id), String(d.g || ''));
  const txt = String(d.txt || '').trim().slice(0, 300);
  if (!e || !txt) return { error: 'no está' };
  let ns = [];
  try { ns = JSON.parse(e.notas || '[]'); } catch (x) { ns = []; }
  ns = ns.concat([{ por: String(d.por || ''), t: ahora, txt }]).slice(-10);
  o.sql.exec('UPDATE postula_envio SET notas = ? WHERE id = ? AND g = ?', JSON.stringify(ns), Number(d.id), String(d.g));
  return { ok: true, n: ns.length };
}
/** `/postula-staff`: `{id, g}` → la postulación, lo de ESE servidor (con sus notas) y las otras postulaciones de esa persona */
export function staff(o, d) {
  const p = una(o, d.id);
  if (!p) return { error: 'no está' };
  const e = p.envios.find((x) => x.g === String(d.g || ''));
  if (!e) return { error: 'no está' };
  const otras = o.sql.exec('SELECT id, puesto, t FROM postula WHERE quien = ? AND id <> ? ORDER BY t DESC LIMIT 5', p.quien, Number(d.id)).toArray()
    .map((x) => Object.assign({}, x, { estados: o.sql.exec('SELECT estado FROM postula_envio WHERE id = ?', x.id).toArray().map((y) => y.estado) }));
  return { ok: true, p, e, otras };
}
/**
 * `/postula-borrar`: `{quien, puesto?}` → borra sus postulaciones (las de prueba: Dlx, 29/11/2026, «borra su postulación
 * de prueba»), sus fichas y el aviso de su campana. Devuelve dónde estaban las fichas: los mensajes los borra Dlx.
 */
export function borrar(o, d) {
  if (!esId(d.quien)) return { error: 'faltan datos' };
  const ids = o.sql.exec('SELECT id FROM postula WHERE quien = ?' + (esPuesto(d.puesto) ? ' AND puesto = ?' : ''), String(d.quien),
    ...(esPuesto(d.puesto) ? [d.puesto] : [])).toArray().map((x) => x.id);
  const fichas = [];
  for (const id of ids) {
    fichas.push(...o.sql.exec('SELECT g, canal, msg FROM postula_envio WHERE id = ?', id).toArray());
    o.sql.exec('DELETE FROM postula_envio WHERE id = ?', id);
    o.sql.exec('DELETE FROM postula WHERE id = ?', id);
    try { o.sql.exec('DELETE FROM bandeja WHERE quien = ? AND clave = ?', String(d.quien), 'pos:' + id); } catch (e) { /* sin campana */ }
  }
  return { ok: true, borradas: ids.length, fichas };
}
/** Una vuelta por día: lo de más de 90 días se va */
export function limpiar(o, ahora = Date.now()) {
  const viejas = o.sql.exec('SELECT id FROM postula WHERE t < ?', ahora - VIDA_MS).toArray().map((x) => x.id);
  for (const id of viejas) o.sql.exec('DELETE FROM postula_envio WHERE id = ?', id);
  o.sql.exec('DELETE FROM postula WHERE t < ?', ahora - VIDA_MS);
  return viejas.length;
}
export function olvidar(o, quien) {
  const ids = o.sql.exec('SELECT id FROM postula WHERE quien = ?', String(quien)).toArray().map((x) => x.id);
  for (const id of ids) o.sql.exec('DELETE FROM postula_envio WHERE id = ?', id);
  o.sql.exec('DELETE FROM postula WHERE quien = ?', String(quien));
}
export function mudar(o, viejo, nuevo) {
  o.sql.exec('UPDATE postula SET quien = ? WHERE quien = ?', String(nuevo), String(viejo));
}
/** Las rutas del objeto (sólo del Worker) */
export function rutaObjeto(o, ruta, d, ahora = Date.now()) {
  if (ruta === '/postula-nueva') return nueva(o, d, ahora);
  if (ruta === '/postula-envio') return envio(o, d, ahora);
  if (ruta === '/postula-decidir') return decidir(o, d, ahora);
  if (ruta === '/postula-tomar') return tomar(o, d, ahora);
  if (ruta === '/postula-ver') return ver(o, d);
  if (ruta === '/postula-mias') return mias(o, d);
  if (ruta === '/postula-topes') return topes(o, d.quien, ahora) || { ok: true };
  if (ruta === '/postula-borrar') return borrar(o, d);
  // la que no llegó a ningún servidor
  if (ruta === '/postula-anular') { o.sql.exec('DELETE FROM postula WHERE id = ? AND NOT EXISTS (SELECT 1 FROM postula_envio e WHERE e.id = postula.id)', Number(d.id) || 0); return { ok: true }; }
  if (ruta === '/postula-nota') return nota(o, d, ahora);
  if (ruta === '/postula-staff') return staff(o, d);
  // 🚚 las fichas de DRA que están en `canal` (para mudarlas al hilo de reportes)
  if (ruta === '/postula-en-canal') {
    const ids = o.sql.exec('SELECT id FROM postula_envio WHERE g = ? AND canal = ?', GUILD_DRA, String(d.canal || '')).toArray().map((x) => x.id);
    return { ok: true, fichas: ids.map((id) => { const p = una(o, id); return { p, e: p.envios.find((x) => x.g === GUILD_DRA) }; }) };
  }
  if (ruta === '/postula-panel') {
    if (d.guardar) o.guardar(ESTADO, Object.assign({}, o.leer(ESTADO) || {}, d.guardar));
    return { ok: true, estado: o.leer(ESTADO) || {} };
  }
  return null;
}

/**
 * 👤 «Ver a la persona» (efímero, sólo quien decide): su cuenta, si está en este servidor, lo suyo en la Liga, sus otras
 * postulaciones y las notas del staff de ESTE servidor. Sin género ni edad. `x`: `{p, e, otras}` del objeto; `m`: el
 * miembro de Discord en este servidor (o null); `ahora` para los «hace». Pura.
 */
export function personaMsg(x, m, hub = V.PAGINAS) {
  const p = x.p, e = x.e || {};
  const P = PUESTOS[p.puesto] || { n: p.puesto, e: '📝' };
  const t = (ms) => '<t:' + Math.floor(ms / 1000) + ':R>';
  const creada = (() => { try { return Number((BigInt(p.quien) >> 22n) + 1420070400000n); } catch (z) { return 0; } })();
  const unio = m && m.joined_at ? Date.parse(m.joined_at) : 0;
  const nombre = { p: 'pendiente', e: 'en entrevista', a: 'aceptada', r: 'rechazada', t: 'tomó el rol' };
  const ls = ['### 👤 ' + seguro(p.aka || p.nombre || 'Alguien', 40) + ' · <@' + p.quien + '>',
    '🆔 `' + p.quien + '`' + (creada ? ' · cuenta creada ' + t(creada) : ''),
    unio ? '📥 En este servidor desde ' + t(unio) : '📥 No está en este servidor',
    (p.pais ? '🌎 ' + seguro(p.pais, 30) + ' · ' : '') + '🎤 En la Liga: ' + (p.ev ? p.ev + (p.ev === 1 ? ' evento' : ' eventos') : 'todavía sin eventos')
      + (p.rg ? ' · rango ' + p.rg : '') + (p.clave ? ' · [su perfil](' + hub + '/freestyle-rap/r/' + encodeURIComponent(p.clave) + ')' : ''),
    '📋 Se postuló como ' + P.n + ' ' + t(p.t) + ' a ' + (p.n || 1) + (p.n === 1 ? ' servidor' : ' servidores') + '.'];
  if ((x.otras || []).length) {
    ls.push('**Antes:** ' + x.otras.map((o) => ((PUESTOS[o.puesto] || {}).n || o.puesto) + ' ' + t(o.t) + ' (' + (o.estados.includes('t') || o.estados.includes('a') ? 'aceptada'
      : o.estados.includes('e') ? 'en entrevista' : o.estados.every((z) => z === 'r') ? 'rechazada' : 'pendiente') + ')').join(' · '));
  }
  ls.push('**Acá:** ' + (nombre[e.estado] || 'pendiente') + (esId(e.por) ? ' · <@' + e.por + '>' : ''));
  const ns = (e.notas || []).slice(-5);
  ls.push(ns.length ? '**📝 Notas del staff de este servidor**\n' + ns.map((n) => '- ' + seguro(n.txt, 300) + ' · ' + (esId(n.por) ? '<@' + n.por + '> ' : '') + t(n.t)).join('\n')
    : '-# 📝 Sin notas. Sólo las ve el staff de este servidor.');
  return { flags: V.V2 | V.EFIMERO, allowed_mentions: { parse: [] }, components: [V.caja(V.COLOR.mag, [V.T(ls.join('\n'))]),
    V.fila(V.boton('Nota', 'pos:n:' + p.id, 2, { emoji: { name: '📝' } }))] };
}
/** El formulario de rechazar (razón opcional, le llega sólo a la persona) y el de la nota. Puras. */
export const rechazoModal = (id) => ({ custom_id: 'pos:rm:' + id, title: '❌ Rechazar la postulación', components: [{ type: 18,
  label: 'Razón (opcional)', description: 'Le llega sólo a la persona, nunca a un canal',
  component: { type: 4, custom_id: 'razon', style: 2, required: false, max_length: 300, placeholder: 'Qué le faltó, o qué podría mejorar para la próxima' } }] });
export const notaModal = (id) => ({ custom_id: 'pos:nm:' + id, title: '📝 Nota del staff', components: [{ type: 18,
  label: 'La nota', description: 'Sólo la ve el staff de este servidor',
  component: { type: 4, custom_id: 'nota', style: 2, required: true, min_length: 2, max_length: 300, placeholder: 'Cómo le fue en la entrevista, qué se habló…' } }] });
/** 🎉 La bienvenida pública cuando toma el rol en DRA (sólo lo bueno es público: el rechazo, nunca). La mención afuera. Pura. */
export function bienvenidaMsg(p) {
  const P = PUESTOS[p.puesto] || { n: 'staff', e: '📝' };
  return { flags: V.V2, allowed_mentions: { users: [String(p.quien)] }, components: [V.T('🎉 <@' + p.quien + '>'),
    V.caja(V.COLOR.verde, [V.T('### ' + P.e + ' ¡Bienvenido al staff de DRA!\n**' + seguro(p.aka || p.nombre || 'Alguien', 40) + '** entra como **' + P.n
      + '**. ¿Tú también quieres? Toca «Postularme» en el panel de arriba.'
      + (p.puesto === 'jur' ? '\n-# 📋 Para juzgar: la hoja oficial de puntuación de Under Legends (seis patrones por ronda y réplica).' : ''))])]
    // 📋 al Jurado, la hoja de Krish (29/11/2026, Dlx: «que alguna funcionalidad nuestra lleve a eso»): no guarda nada, es su planilla
    .concat(p.puesto === 'jur' ? [V.fila(V.enlace('Hoja de puntuación', HOJA_JURADO, '📋'))] : []) };
}
/** 📋 La hoja oficial de puntuación de Under Legends (la hizo Krish, 29/11/2026). La misma de bot/busco.js `HOJA` */
export const HOJA_JURADO = 'https://krishbjaswani-svg.github.io/under-legend-votaciones/';

// ═══ ⚡ EN EL WORKER ═══════════════════════════════════════════════════════════════════════════════════════════════
const API = 'https://discord.com/api/v10';
const alObjeto = (env, ruta, cuerpo) => env.AVISOS.get(env.AVISOS.idFromName('liga')).fetch('https://avisos/' + ruta, {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo || {}),
}).then((r) => r.json()).catch(() => ({ error: 'red' }));
const responder = (tipo, data) => new Response(JSON.stringify(data === undefined ? { type: tipo } : { type: tipo, data }),
  { headers: { 'content-type': 'application/json' } });
const luego = (ctx, p) => { if (ctx && ctx.waitUntil) ctx.waitUntil(p); else p.catch(() => {}); };
const idDe = (i) => String((i.member && i.member.user && i.member.user.id) || (i.user && i.user.id) || '');
async function discord(env, metodo, ruta, cuerpo) {
  try {
    const r = await fetch(API + ruta, { method: metodo, headers: { 'content-type': 'application/json', Authorization: 'Bot ' + env.DISCORD_TOKEN },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) });
    if (r.status === 204) return {};
    return r.ok ? await r.json().catch(() => ({})) : null;
  } catch (e) { return null; }
}
/** Los servidores que reciben postulaciones hoy (los arma el ciclo): `[{g, n, canal}]`, sin DRA */
export async function destinos(env) {
  try {
    const xs = JSON.parse((env.KV && (await env.KV.get(KV_SV))) || '[]');
    return Array.isArray(xs) ? xs.filter((x) => x && esId(x.g) && esId(x.canal) && x.g !== GUILD_DRA) : [];
  } catch (e) { return []; }
}
/** 🚪 Los que buscan gente hoy: quien cerró las suyas en «Tu panel» no sale, pero si lo eligen igual le llega */
const abiertos = async (env) => { const p = await preferencias(env); return (await destinos(env)).filter((x) => !p[x.g] || p[x.g].abre).map((x) => Object.assign({}, x, { preg: (p[x.g] || {}).preg || '' })); };
const nombreDe = (i) => {
  const m = (i && i.member) || {}, u = m.user || (i && i.user) || {};
  return String(m.nick || u.global_name || u.username || '').slice(0, 80);
};
const fotoDe = (i) => {
  const m = (i && i.member) || {}, u = m.user || (i && i.user) || {};
  const id = String(u.id || '');
  if (m.avatar && esId(id)) return 'https://cdn.discordapp.com/guilds/' + GUILD_DRA + '/users/' + id + '/avatars/' + m.avatar + '.png?size=256';
  if (u.avatar && esId(id)) return 'https://cdn.discordapp.com/avatars/' + id + '/' + u.avatar + '.png?size=256';
  return '';
};

/** `pos:p` (el menú), `pos:como`, `pos:ben`, `pos:a|r:<id>`, `pos:e:<id>`, `pos:t:<id>:<g>`. `H.persona(id)` → `{aka, pais}` */
export async function componente(i, env, ctx, H = {}) {
  const cid = String((i.data && i.data.custom_id) || '');
  const [, que, id, g] = cid.split(':');
  const yo = idDe(i);
  if (que === 'como') return responder(4, comoMsg((await destinos(env)).length));
  if (que === 'ben') return responder(4, beneficiosMsg());
  // el botón de cada puesto (`pos:p:jur`), o el menú de antes si alguien todavía lo tiene abierto
  if (que === 'p') {
    const puesto = String(id || ((i.data && i.data.values) || [])[0] || '');
    if (!esPuesto(puesto)) return responder(4, V.avisoMsg('Elige un puesto en el panel.'));
    if (String(i.guild_id) !== GUILD_DRA) return responder(4, V.avisoMsg('Las postulaciones se mandan desde DRA.'));
    const roles = ((i.member && i.member.roles) || []).map(String);
    if (!roles.includes(ROL_MIEMBRO)) {
      return responder(4, V.avisoMsg('Para postularte primero verifícate en <#' + CANAL_VERIFICAR + '>: tu postulación va con tu AKA y tu país del padrón.',
        [V.enlace('Verificarme', V.URL_VINCULAR, '🔗')]));
    }
    // 🛡️ los topes, antes de que llene el formulario para nada
    const tp = await alObjeto(env, 'postula-topes', { quien: yo });
    if (tp && !tp.ok && !tp.error) return responder(4, V.avisoMsg(porQueNo(tp)));
    return responder(9, modalMsg(puesto, (await destinos(env)).length).data);
  }
  if (['a', 'i', 'r', 'v', 'n'].includes(que) && !puedeDecidir(i)) {
    return responder(4, V.avisoMsg('Sólo quien maneja los roles de este servidor puede decidir una postulación.'));
  }
  if (que === 'r') return responder(9, rechazoModal(id));
  if (que === 'n') return responder(9, notaModal(id));
  if (que === 'v') {
    const x = await alObjeto(env, 'postula-staff', { id: Number(id), g: String(i.guild_id) });
    if (!x || x.error) return responder(4, V.avisoMsg('No encontré esa postulación.'));
    const m = await discord(env, 'GET', '/guilds/' + i.guild_id + '/members/' + x.p.quien);
    return responder(4, personaMsg(x, m && m.joined_at ? m : null));
  }
  if (que === 'a' || que === 'i') {
    const r = await alObjeto(env, 'postula-decidir', { id: Number(id), g: String(i.guild_id), estado: que === 'i' ? 'e' : 'a', por: yo });
    if (!r || r.error) return responder(4, V.avisoMsg('No encontré esa postulación.'));
    const p = r.p;
    const e = (p.envios || []).find((x) => x.g === String(i.guild_id)) || { estado: r.ya || que, por: yo };
    return responder(7, fichaMsg(p, e, String(i.guild_id) === GUILD_DRA));
  }
  if (que === 'e') {
    const r = await alObjeto(env, 'postula-ver', { id: Number(id), quien: yo });
    if (!r || r.error) return responder(4, V.avisoMsg('Esa postulación no es tuya.'));
    return responder(4, eleccionMsg(r.p));
  }
  if (que === 't') {
    const r = await alObjeto(env, 'postula-tomar', { id: Number(id), g, quien: yo });
    if (!r || r.error) return responder(4, V.avisoMsg(r && r.error === 'no te aceptaron ahí' ? 'Ahí todavía no te aceptaron.' : 'Esa postulación no es tuya.'));
    const p = r.p, e = r.e;
    luego(ctx, (async () => {
      const dra = e.g === GUILD_DRA;
      const P = PUESTOS[p.puesto] || {};
      if (dra && P.rol && !r.ya) await discord(env, 'PUT', '/guilds/' + GUILD_DRA + '/members/' + p.quien + '/roles/' + P.rol);
      // 🎉 y la bienvenida pública, en el canal del panel (una vez)
      if (dra && !r.ya) await discord(env, 'POST', '/channels/' + CANAL_DRA + '/messages', bienvenidaMsg(p));
      if (esId(e.canal) && esId(e.msg)) await discord(env, 'PATCH', '/channels/' + e.canal + '/messages/' + e.msg, fichaMsg(p, e, dra));
    })());
    return responder(4, eleccionMsg(p));
  }
  return responder(4, V.avisoMsg('Ese botón ya no está.'));
}

/** 📝 El formulario mandado (`pos:m:<puesto>`): «⏳ Enviando…» y en el fondo `mandar()`, que edita ese mensaje. */
export function enviarModal(i, env, ctx, H = {}, ahora = Date.now()) {
  const cid = String((i.data && i.data.custom_id) || '');
  // 📅📝 los formularios del staff: rechazar (con razón) y la nota
  if (/^pos:(rm|nm):\d+$/.test(cid)) return modalStaff(i, env, cid);
  const puesto = cid.slice(ID_MODAL.length);
  const yo = idDe(i);
  if (String(i.guild_id) !== GUILD_DRA || !esId(yo) || !esPuesto(puesto)) return responder(4, V.avisoMsg('Las postulaciones se mandan desde DRA.'));
  const f = deModal(leerModal(i));
  if (!f.ok) return responder(4, V.avisoMsg('Te faltó responder ' + f.falta.length + (f.falta.length === 1 ? ' pregunta' : ' preguntas') + '. Vuelve a elegir el puesto en el menú.'));
  const editar = (data) => fetch(`${API}/webhooks/${i.application_id}/${i.token}/messages/@original`, {
    method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) }).catch(() => {});
  luego(ctx, (async () => {
    let data;
    try { data = await mandar(i, env, H, puesto, f, ahora); } catch (e) { data = V.avisoMsg('No pude mandar tu postulación: prueba de nuevo en un minuto.'); }
    await editar(data);
  })());
  return responder(4, V.momentoMsg(null, true, null, '⏳ Mandando tu postulación…'));
}

/**
 * 🗂️ EL HILO POSTULACIONES DE REPORTES (Dlx, 29/11/2026: «te dije que esto aparecería en reportes → postulaciones; si no
 * existe, créalo»). El guardado en el objeto; si no está, el que ya existe en el foro (activo o archivado: adoptarlo, no
 * duplicarlo); si no hay, se crea. ⚠️ La ficha de DRA NUNCA va al canal público del panel: el 29/11 la primera fue ahí
 * porque el objeto todavía corría el código viejo cuando se guardó el hilo, y quedó sin hilo. Sin hilo, no hay ficha de DRA.
 */
export async function hiloDRA(env, est) {
  if (esId(est && est.hilo)) return String(est.hilo);
  const esEse = (t) => t && String(t.parent_id) === FORO_REPORTES && /^postulaciones$/i.test(String(t.name || '').trim());
  const act = await discord(env, 'GET', '/guilds/' + GUILD_DRA + '/threads/active');
  let t = ((act && act.threads) || []).find(esEse);
  if (!t) {
    const arch = await discord(env, 'GET', '/channels/' + FORO_REPORTES + '/threads/archived/public?limit=100');
    t = ((arch && arch.threads) || []).find(esEse);
  }
  if (!t) {
    // el foro pide una etiqueta (herramientas/dra_staff_foros.py): «Registro fijo», como TICKETS y TRANSCRIPCIONES
    const foro = await discord(env, 'GET', '/channels/' + FORO_REPORTES);
    const tag = ((foro && foro.available_tags) || []).find((x) => /registro fijo/i.test(String(x.name || '')));
    t = await discord(env, 'POST', '/channels/' + FORO_REPORTES + '/threads', { name: 'POSTULACIONES',
      applied_tags: tag ? [tag.id] : [], message: {
        content: '📌 **Postulaciones al staff de DRA.** Cada postulación del panel de <#' + CANAL_DRA + '> llega acá como una ficha con '
          + '«Aceptar» y «Rechazar». Al aceptar, le avisamos a la persona; el rol se lo da el bot cuando elige tomarlo acá.',
        allowed_mentions: { parse: [] } } });
  }
  if (!t || !esId(t.id)) return '';
  await alObjeto(env, 'postula-panel', { guardar: { hilo: String(t.id) } });
  return String(t.id);
}

/** ❌ «Rechazar» con su razón (actualiza la ficha) y 📝 la nota (efímero). Sólo quien decide. */
async function modalStaff(i, env, cid) {
  if (!puedeDecidir(i)) return responder(4, V.avisoMsg('Sólo quien maneja los roles de este servidor puede decidir una postulación.'));
  const [, k, id] = cid.split(':');
  const f = leerModal(i);
  if (k === 'nm') {
    const r = await alObjeto(env, 'postula-nota', { id: Number(id), g: String(i.guild_id), por: idDe(i), txt: f.nota });
    return responder(4, V.avisoMsg(r && r.ok ? '📝 Nota guardada (' + r.n + '). Sólo la ve el staff de este servidor, en «Ver a la persona».' : 'No pude guardar la nota.'));
  }
  const r = await alObjeto(env, 'postula-decidir', { id: Number(id), g: String(i.guild_id), estado: 'r', por: idDe(i), razon: f.razon || '' });
  if (!r || r.error) return responder(4, V.avisoMsg('No encontré esa postulación.'));
  const e = (r.p.envios || []).find((x) => x.g === String(i.guild_id)) || { estado: r.ya };
  return responder(7, fichaMsg(r.p, e, String(i.guild_id) === GUILD_DRA));
}

/**
 * 📤 Guarda la postulación y manda su ficha a cada servidor. `x`: `{quien, puesto, r, nombre, foto, per, todos: [{g, n, canal}], web}`.
 * `{ok, id, llego: [nombres]}`, `{ya: id}`, un tope (`{espera|dia|lleno}`) o `{error}`. La usan el formulario de Discord y la página.
 */
async function enviar(env, x) {
  const per = x.per || {}, destino = x.todos.length > 1 ? 'todos' : 'dra';
  const base = { quien: x.quien, puesto: x.puesto, r: x.r, destino, nombre: x.nombre, aka: per.aka || '', pais: per.pais || '', foto: x.foto, web: x.web ? 1 : 0 };
  const n = await alObjeto(env, 'postula-nueva', Object.assign({ ev: per.ev || 0, rg: per.rg || '', clave: per.clave || '' }, base));
  if (!n || n.error) return { error: 'red' };
  if (!n.id) return n;
  const p = Object.assign({ id: n.id, n: x.todos.length }, base);
  const llego = [];
  for (const d of x.todos) {
    const m = await discord(env, 'POST', '/channels/' + d.canal + '/messages', fichaMsg(p, { g: d.g }, d.g === GUILD_DRA));
    if (m && esId(m.id)) {
      await alObjeto(env, 'postula-envio', { id: n.id, g: d.g, n: d.n, canal: d.canal, msg: m.id });
      llego.push(d.n);
    }
  }
  if (llego.length) return { ok: true, id: n.id, llego };
  // no llegó a ninguno: la fila se saca, para que reintentar no diga «ya» ni «espera»
  await alObjeto(env, 'postula-anular', { id: n.id });
  return { error: 'red' };
}
/** La de DRA: su hilo POSTULACIONES, como un destino más (o nada, si no se pudo) */
async function destinoDRA(env, est) {
  const hilo = await hiloDRA(env, est || ((await alObjeto(env, 'postula-panel', {})) || {}).estado || {});
  return esId(hilo) ? [{ g: GUILD_DRA, n: 'DRA', canal: hilo }] : [];
}

/** Lo que hace el formulario: la fila en el objeto → la ficha en DRA (el hilo POSTULACIONES) y en cada servidor → el efímero. */
export async function mandar(i, env, H, puesto, f, ahora = Date.now()) {
  const yo = idDe(i);
  let per = null;
  try { per = H && typeof H.persona === 'function' ? await H.persona(yo) : null; } catch (e) { per = null; }
  const otros = f.destino === 'todos' ? await destinos(env) : [];
  const n = await enviar(env, { quien: yo, puesto, r: f.r, nombre: nombreDe(i), foto: fotoDe(i), per, todos: (await destinoDRA(env)).concat(otros) });
  if (n.error) return V.avisoMsg('No pude mandar tu postulación: prueba de nuevo en un minuto.');
  const P = PUESTOS[puesto];
  if (n.ya) return V.avisoMsg('Ya tienes una postulación como ' + P.n + ' esperando respuesta. Te avisamos a tu campana y a tu hilo 📬 cuando decidan.');
  if (!n.ok) return V.avisoMsg(porQueNo(n));
  return V.mensaje({ color: V.COLOR.verde, efimero: true, dentro: [V.T('### ' + P.e + ' ¡Postulación enviada!\nTu postulación como **' + P.n
    + '** llegó a ' + lista(n.llego.map((x) => '**' + x + '**')) + '.\nCada servidor decide la suya. Te avisamos a tu campana de la página y a tu '
    + 'hilo 📬 de avisos, y si te aceptan en varios, ahí eliges dónde tomas el rol.')] });
}

/**
 * 🌐 POSTULARSE DESDE LA PÁGINA (27/12/2026), con tu sesión. Lo mismo que el panel de DRA, eligiendo a qué servidores va:
 *   · `GET /postular` → `{on, dra, destinos: [{g, n}], mias: [{id, puesto, t, donde: [{g, n, estado}]}]}` (`estado`: p espera · e entrevista
 *     · a aceptada · r no · t tomaste el rol). Ni las notas del staff ni quién decidió.
 *   · `POST /postular {puesto, r: {exp, disp, porq, extra}, sv: [g]}` → `{ok, id, llego}` o `{error}`: apagado, dra, miembro, faltan
 *     (`falta`), servidores, ya, espera (`s`), dia, lleno, red. El Staff de la página va sólo a DRA.
 * ⚠️ APAGADO (`web` en el estado) hasta la página nueva: lo prende el ciclo con `{accion: 'web', on: true}`.
 */
export async function rutaWeb(req, env, sesionDe, H = {}, ctx = null) {
  const json = (x, st = 200) => new Response(JSON.stringify(x), { status: st, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
  if (!env.AVISOS) return json({ error: 'sin objeto' }, 503);
  if (req.method !== 'GET' && req.method !== 'POST') return json({ error: 'método' }, 405);
  const quien = await sesionDe(env, req);
  if (!esId(quien)) return json({ error: 'entrar' }, 401);
  const est = ((await alObjeto(env, 'postula-panel', {})) || {}).estado || {}, on = est.web === true;
  if (req.method === 'GET') {
    const mias = ((await alObjeto(env, 'postula-mias', { quien })) || {}).mias || [];
    return json({ ok: true, on, dra: GUILD_DRA, destinos: on ? (await abiertos(env)).map((x) => Object.assign({ g: x.g, n: x.n }, x.preg ? { q: x.preg } : null)) : [], mias });
  }
  if (!on) return json({ error: 'apagado' }, 409);
  const crudo = await req.text();
  let d = null;
  try { d = crudo.length > 6000 ? null : JSON.parse(crudo || '{}'); } catch (e) { d = null; }
  if (!d || typeof d !== 'object' || !esPuesto(d.puesto)) return json({ error: 'faltan datos' }, 400);
  const f = deModal(d.r);
  if (!f.ok) return json({ error: 'faltan', falta: f.falta }, 400);
  const pide = new Set(d.puesto === 'web' ? [GUILD_DRA] : (Array.isArray(d.sv) ? d.sv : []).map(String).slice(0, 40));
  const todosD = (await destinos(env)), pref = await preferencias(env), otros = todosD.filter((x) => pide.has(x.g));
  // ✍️ la pregunta propia de cada servidor: la contesta quien lo eligió, y sólo la ve ese servidor
  const suyas = d.suyas && typeof d.suyas === 'object' ? d.suyas : {}, sv = {};
  for (const g of [GUILD_DRA].concat(otros.map((x) => x.g))) {
    const q = pref[g] && pref[g].preg, a = String(suyas[g] || '').trim().slice(0, 200);
    if (q && a && pide.has(g) && Object.keys(sv).length < 12) sv[g] = [q, a];
  }
  if (!pide.has(GUILD_DRA) && !otros.length) return json({ error: 'servidores' }, 400);
  const tp = await alObjeto(env, 'postula-topes', { quien });
  const tope = (t) => json(t.espera ? { error: 'espera', s: Math.ceil(t.espera / 1000) } : { error: t.dia ? 'dia' : 'lleno' }, 429);
  if (tp && (tp.espera || tp.dia || tp.lleno)) return tope(tp);
  // la misma compuerta del panel: Miembro de DRA. De ahí salen también su nombre y su foto
  const m = await discord(env, 'GET', '/guilds/' + GUILD_DRA + '/members/' + quien);
  if (!m || !m.user) return json({ error: 'dra' }, 403);
  if (!(m.roles || []).includes(ROL_MIEMBRO)) return json({ error: 'miembro' }, 403);
  let per = null;
  try { per = typeof H.persona === 'function' ? await H.persona(quien) : null; } catch (e) { per = null; }
  const yendo = (pide.has(GUILD_DRA) ? destinoDRA(env, est) : Promise.resolve([])).then((dra) => enviar(env, { quien, puesto: d.puesto, r: Object.keys(sv).length ? Object.assign({ sv }, f.r) : f.r, nombre: nombreDe({ member: m }), foto: fotoDe({ member: m }), per, web: true,
    todos: dra.concat(otros) }));
  // aunque cierre la pestaña, llega a todos los que eligió
  luego(ctx, yendo);
  const n = await yendo;
  if (n.ya) return json({ error: 'ya', id: n.ya }, 409);
  return n.ok ? json(n) : n.error ? json({ error: 'red' }, 502) : tope(n);
}

/**
 * 🔁 `/postulaciones` (sólo con la clave del ciclo: `bot/postulaciones.py`). `{accion}`:
 *   · 'panel': publica o edita el panel en 💼˚┊postulaciones y lo guarda en el objeto
 *   · 'hilo': crea (una vez) el hilo POSTULACIONES en reportes del staff
 *   · 'estado': lo que hay
 */
export async function ruta(req, env) {
  let d = {};
  try { d = await req.json(); } catch (e) { d = {}; }
  const json = (x, st = 200) => new Response(JSON.stringify(x), { status: st, headers: { 'content-type': 'application/json; charset=utf-8' } });
  const est = ((await alObjeto(env, 'postula-panel', {})) || {}).estado || {};
  // 🌐 postularse desde la página: `{accion: 'web', on}`
  if (d.accion === 'web') return json(await alObjeto(env, 'postula-panel', { guardar: { web: d.on === true } }));
  if (d.accion === 'estado') return json({ ok: true, estado: est, destinos: await destinos(env) });
  if (d.accion === 'panel') {
    const cuerpo = panelMsg();
    let m = null;
    if (est.panel && esId(est.panel.msg)) m = await discord(env, 'PATCH', '/channels/' + CANAL_DRA + '/messages/' + est.panel.msg, cuerpo);
    if (!m) m = await discord(env, 'POST', '/channels/' + CANAL_DRA + '/messages', cuerpo);
    if (!m || !esId(m.id)) return json({ error: 'no pude publicar el panel' }, 502);
    await alObjeto(env, 'postula-panel', { guardar: { panel: { canal: CANAL_DRA, msg: m.id } } });
    return json({ ok: true, msg: m.id, nuevo: !(est.panel && est.panel.msg === m.id) });
  }
  // 🗑️ borrar la postulación de alguien (`{quien, puesto?}`): las filas y su aviso; los mensajes, Dlx
  if (d.accion === 'borrar') return json(await alObjeto(env, 'postula-borrar', { quien: d.quien, puesto: d.puesto }));
  if (d.accion === 'hilo') {
    const ya = esId(est.hilo);
    const h = await hiloDRA(env, est);
    return h ? json({ ok: true, hilo: h, ya }) : json({ error: 'no pude crear el hilo' }, 502);
  }
  // 🚚 las fichas de DRA que quedaron en el canal público (el 29/11, la primera): una copia al hilo, con cómo está, y su
  // fila apunta ahí. Las viejas NO se borran acá (borrar lo hace Dlx): se devuelven para su comando
  if (d.accion === 'mudar') {
    const h = await hiloDRA(env, est);
    if (!h) return json({ error: 'no pude crear el hilo' }, 502);
    const xs = ((await alObjeto(env, 'postula-en-canal', { canal: CANAL_DRA })) || {}).fichas || [];
    const viejas = [];
    for (const x of xs) {
      const m = await discord(env, 'POST', '/channels/' + h + '/messages', fichaMsg(x.p, x.e, true));
      if (!m || !esId(m.id)) continue;
      await alObjeto(env, 'postula-envio', { id: x.p.id, g: GUILD_DRA, n: 'DRA', canal: h, msg: m.id });
      viejas.push(x.e.msg);
    }
    return json({ ok: true, hilo: h, movidas: viejas.length, viejas, canal: CANAL_DRA });
  }
  return json({ error: 'acción desconocida' }, 400);
}
