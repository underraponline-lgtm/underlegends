// 🤖 LOS TICKETS LOS MIRA PRIMERO ULAYA (27/12/2026). Dlx: «¿puedes hacer que los tickets intenten resolverse solos, por ULAYA? pero
// dar el botón de LLAMAR AL EQUIPO DE SOPORTE… en caso de que ULAYA no entienda».
//
//   · SÓLO «DUDAS» Y «LA PÁGINA O EL BOT» (`SOLA`). Un reporte, una sanción o una propuesta los lee una persona, como siempre.
//   · PRIMERO EL CASO DE ESA PERSONA (`caso()`): si tiene el Miembro, su país, si aceptó las reglas y si la Liga ya la cargó. «Tengo
//     un bug al verificarme» se contesta con eso y sin IA (`directa()`): los dos tickets de esos días eran gente ya verificada.
//   · LO DEMÁS, LA IA con su caso, la Guía y los eventos de ahora, comprobada igual que en el chat (bot/recibidor_ia.js). No se le
//     manda un correo, un teléfono ni un link, y acá no se guarda lo que preguntan.
//   · SI NO SABE, LLAMA ELLA AL EQUIPO: nadie tiene que tocar un botón para que lo atiendan. Si contestó, el botón queda ahí.
//   · CON ALGUIEN DEL EQUIPO ADENTRO O YA LLAMADO, SE CALLA: dos contestando a la vez confunden.
// La prueba: bot/tickets_ulaya_prueba.mjs.
import * as V from './vista.js';
import * as VD from './verificar_dc.js';
import * as RIA from './recibidor_ia.js';
import { simple } from './ulaya_datos.js';

export const SOLA = ['duda', 'web'];
export const MAX_IA = 4;                          // respuestas de ULAYA por ticket: después, el equipo
export const LLAMAR_ENTRE_MS = 60 * 60 * 1000;    // si nadie vino en una hora, se puede volver a llamar
const HUB = 'https://underlegends.pages.dev/freestyle-rap';
const URL = { verificar: HUB + '/cuenta/verificar', pase: HUB + '/pase', cuenta: HUB + '/cuenta' };
const PANEL = '1506094409438199988';              // •「✅」verificate-aqui
const API = 'https://discord.com/api/v10';
const ROLES = new Map(VD.PAISES.map(([cc, , n, rol]) => [String(rol), { cc, n }]));

/** Qué le pasa a esa persona, de Discord y de la Liga. `m`: su ficha de miembro de DRA (null = no está). Pura. */
export function casoDe(m, cargado, ahora = Date.now()) {
  const roles = ((m && m.roles) || []).map(String);
  const h = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23' }).format(new Date(ahora)));
  return { enDra: !!m, miembro: roles.includes(VD.ROL_MIEMBRO), pendiente: !!(m && m.pending === true), cargado: !!cargado,
    paises: roles.filter((r) => ROLES.has(r)).map((r) => ROLES.get(r).n), madrugada: h >= 3 && h < 11 };
}
export async function caso(env, quien, ahora = Date.now()) {
  const [m, d] = await Promise.all([
    fetch(API + '/guilds/' + VD.GUILD_DRA + '/members/' + quien, { headers: { Authorization: 'Bot ' + env.DISCORD_TOKEN } }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    env.KV ? env.KV.get('d:' + quien).catch(() => null) : null]);
  return casoDe(m, d, ahora);
}
const listo = (c) => c.miembro && c.paises.length === 1;
/** Lo mismo, como un trozo del contexto de la IA. Pura. */
export function casoTxt(c) {
  if (!c || !c.enDra) return null;
  return { t: 'La persona que abrió el ticket', x: [
    c.miembro ? 'Ya está verificada: tiene el rol Miembro de Discord Rap Español.' : 'Todavía no está verificada: no tiene el rol Miembro.',
    c.paises.length === 1 ? 'Su país es ' + c.paises[0] + '.' : c.paises.length ? 'Tiene más de un país en sus roles y debe quedar uno solo.' : 'No tiene un país elegido.',
    c.pendiente ? 'Le falta aceptar las reglas del servidor.' : '',
    listo(c) && c.cargado ? 'La Liga ya la tiene cargada.' : listo(c) ? 'La Liga todavía la está cargando.' : ''].filter(Boolean).join(' ') };
}

const VERIF = /\bverifi\w*|\binvitad[oa]\b|\brol (de )?miembro\b/;
const CARTA = /\b(tarjetas?|cartas?|cards?)\b/;
const FALLA = /\b(bug\w*|error\w*|fall\w*|problema\w*|trab\w*|sigue\w*|raro|no (me )?(deja\w*|sale\w*|puedo|pude|funciona\w*|anda|aparece\w*|verifica\w*|carga\w*|da|reconoce\w*|tengo)|ya (me |lo |la |estoy )?\w*|como (me |se )?(verifi\w*|teng\w*|tener|consi\w*|sac\w*|ver|veo|obten\w*)|donde (me |se )?(verifi\w*|esta\w*|ve\w*))\b/;
//: 🧩 y además pregunta por otra cosa: «cómo tener mi tarjeta y cómo va esto de los eventos» no se contesta sólo con la tarjeta
const OTRO_TEMA = /\b(eventos?|torneos?|llaves?|compet\w*|compit\w*|batall\w*|anotar\w*|inscri\w*|expliq\w*|salas?|cyphers?|crews?|puntos|tienda|rango|liga|jurados?)\b/;
//: 📌 lo que ya preguntaron en un ticket y la Guía sólo dice en Privacidad, que la IA del chat no lee. `[si, no, texto, botón]`
const CUENTA_PRIV = 'Abrir mi cuenta';
export const FRECUENTES = [
  [/\b(no (quiero |se |me |que )*(publi\w*|sub\w*|sal\w*)|(quit|borr|sac)\w* .{0,20}(video|batalla|grabacion)\w*|verguenza)\b/, /\b(videos?|batallas?|grabacion\w*|youtube|redes)\b/,
    'Enciende **No publicar mis batallas** en **Tu cuenta**, en Privacidad. Alcanza con que lo pida uno de los que rapearon: desde ahí esas batallas no se publican y sólo las escuchan ustedes.'
    + '\nSi ya hay un video tuyo publicado, llama al equipo con el botón de abajo y lo sacamos.', [CUENTA_PRIV, URL.cuenta]],
  [/\b(grab\w*|sub(en|ir|ida\w*)|donde (veo|ver|esc\w*|estan?))\b/, /\b(batallas?|eventos?|grabacion\w*|videos?)\b/,
    'ULAYA graba los eventos a los que puede entrar, pero **no todos se suben** a las redes. Si rapeaste, escuchas tus batallas gratis en la página durante 30 días.'
    + '\n¿Prefieres que no se publiquen? En **Tu cuenta**, en Privacidad, está **No publicar mis batallas**.', [CUENTA_PRIV, URL.cuenta]],
];
const RECLAMO = /\b(perdi|perdio|mal|error|falta\w*|no (esta\w*|aparece\w*|sale|se (ve|oye|escucha)\w*|puedo|me deja)|desapar\w*|injust\w*|robar\w*|robo)\b/;
/** Lo que ya preguntaron. Un reclamo («no aparece mi grabación») no: eso lo mira una persona. Pura. */
export function frecuente(texto) {
  const q = simple(texto);
  if (RECLAMO.test(q)) return null;
  const x = FRECUENTES.find(([a, b]) => a.test(q) && b.test(q));
  return x ? { texto: x[2], botones: [V.enlace(x[3][0], x[3][1])] } : null;
}
const TARDA = (c) => (c.madrugada ? 'De madrugada no se carga a nadie: sale después de las 11 AM (hora del este).' : 'Tarda unos minutos, y a veces hasta una hora.');
/** Lo que se sabe sin IA: verificarse y las tarjetas, según su caso. `{texto, botones}` o null. Pura. */
export function directa(texto, c) {
  const q = simple(texto), v = VERIF.test(q), t = CARTA.test(q);
  if (!c || !c.enDra || !(v || t) || !(FALLA.test(q) || q.trim().split(/\s+/).length <= 3)) return null;
  if (c.pendiente) return { texto: 'Te falta **aceptar las reglas** del servidor. Discord te las muestra al abrirlo, es un toque. Después elige tu país en <#' + PANEL + '>.', botones: [] };
  if (!c.miembro) {
    return { texto: 'Todavía **no estás verificado**. Entra a <#' + PANEL + '>, elige tu **país** y escribe tu **AKA**. Al confirmar te sale el rol **Miembro**.'
      + '\nTambién puedes hacerlo en la página, con tu misma cuenta de Discord.', botones: [V.enlace('Verificarme en la página', URL.verificar)] };
  }
  if (!c.paises.length) return { texto: 'Tienes el rol **Miembro**, pero te falta tu **país**: sin él, la Liga no te puede cargar. Elígelo en la página o en <#' + PANEL + '>.', botones: [V.enlace('Elegir mi país', URL.verificar)] };
  if (c.paises.length > 1) return { texto: 'Estás verificado, pero tienes **' + c.paises.length + ' países** en tus roles (' + c.paises.join(', ') + '). Entra a <#' + PANEL + '> y elige el tuyo: queda uno solo.', botones: [] };
  const L = ['**Ya estás verificado** ✅ Tienes el rol **Miembro** y tu país: **' + c.paises[0] + '**.'];
  if (!c.cargado) L.push('La Liga te está cargando, y ahí salen tu perfil y tu tarjeta. ' + TARDA(c));
  else {
    L.push('Para ver tus tarjetas, escribe `/card`.');
    if (v) L.push('Si la página te sigue pidiendo que te verifiques, recárgala y entra con esta misma cuenta de Discord.');
  }
  if (t) L.push('La **Servidor** sale al verificarte, y la **Temporada** con tu primera Tarea del Pase.');
  return { texto: L.join('\n'), botones: [V.enlace(t ? 'Ver el Pase' : 'Abrir mi cuenta', t ? URL.pase : URL.cuenta)] };
}

const LLAMAR = 'Llamar al equipo';
/** Lo que escribe en el hilo, con su botón. Sin mención: ya sonó con la bienvenida. Pura. */
export function respuestaMsg(hilo, r) {
  return { flags: V.V2, allowed_mentions: { parse: [] }, components: [
    V.caja(V.COLOR.mag, [V.T(r.texto), V.sep(), V.T('-# ¿Te sirvió? Si no era eso, toca **' + LLAMAR + '** y viene una persona.')]),
    V.fila(V.boton('Sí, resuelto', 'tk:c:' + hilo, 3, { emoji: { name: '✅' } }), V.boton(LLAMAR, 'tk:eq:' + hilo, 1, { emoji: { name: '🙋' } }), ...(r.botones || []))] };
}
/** «No lo sé»: ya los llamó. Pura. */
export const noSeMsg = () => ({ flags: V.V2, allowed_mentions: { parse: [] }, components: [V.caja(V.COLOR.mag, [
  V.T('**Esto lo ve mejor una persona, y ya llamé al equipo.** 🙋\nTe va a sonar cuando alguien escriba aquí. Mientras tanto, suma lo que ayude: una captura, el link o qué estabas haciendo.')])] });
/** Lo que se dice en el hilo cuando la persona toca el botón. Pura. */
export const llamadoMsg = () => ({ flags: V.V2, allowed_mentions: { parse: [] }, components: [V.caja(V.COLOR.mag, [
  V.T('🙋 **Ya llamé al equipo.** Te va a sonar cuando alguien escriba aquí. Si puedes, cuenta qué te falta para que lo resuelvan más rápido.')])] });
/** El que le suena al staff, en su registro: la mención AFUERA de la caja (adentro no suena). Pura. */
export function avisoStaffMsg(tk, rol, guild) {
  return { flags: V.V2, allowed_mentions: { roles: [rol] }, components: [
    V.T('🙋 <@&' + rol + '>, <@' + tk.quien + '> espera a una persona en <#' + tk.hilo + '>.'),
    V.fila(V.boton('Atender', 'tk:av:' + tk.hilo, 3, { emoji: { name: '✋' } }), V.enlace('Ir al ticket', 'https://discord.com/channels/' + guild + '/' + tk.hilo, '🔗'))] };
}

const EXTRA = 'Eres ULAYA, del soporte de la Liga Global. Alguien abrió un ticket';
//: el mismo sistema del chat, dicho para un ticket: una falla que el CONTEXTO no explica es del equipo, no de la IA
export const SISTEMA = RIA.SISTEMA.replace(/^Eres ULAYA[\s\S]*?\. Usas SOLO el CONTEXTO\.\n/, EXTRA + ' de ayuda y le contestas con calma, cercana, directa y corta. Usas SOLO el CONTEXTO.\n')
  .replace('Contesta sólo este JSON', '8. Si cuenta que algo falla, que perdió algo, que un resultado está mal o que alguien le hizo algo, y el CONTEXTO no dice cómo se arregla, "sabe": false: lo ve una persona.\nContesta sólo este JSON');

/** `{texto, botones, de}` o null si no sabe. `ctx(q)`: el contexto del objeto (`/recibidor-ctx`, con su cupo del día) */
export async function contestar(env, texto, c, ctx) {
  const d = directa(texto, c);
  const solo = d && Object.assign({ de: 'caso' }, d);
  if (d && !OTRO_TEMA.test(simple(texto))) return solo;
  const f = !d && frecuente(texto);
  if (f) return Object.assign({ de: 'fija' }, f);
  const q = String(texto || '').replace(/\s+/g, ' ').trim().slice(0, 600);
  if (!RIA.sirve(q)) return solo;
  const P = await ctx(q);
  if (!P || !Array.isArray(P.C)) return solo;
  const suyo = casoTxt(c);
  const x = await RIA.escribir(env, { q, C: (suyo ? [suyo] : []).concat(P.C), botones: [LLAMAR], espera: 12000, sistema: SISTEMA });
  return x ? { texto: (d ? d.texto + '\n\n' : '') + x, botones: d ? d.botones : [], de: 'ia' } : solo;
}
/** «gracias», «ok», «dale»: ni se contesta ni gasta. Pura. */
export const esCortesia = (t) => /^((muchas |mil |ok |dale )?(gracias|grax|thanks?)( \w+){0,2}|(ok|oka?y|dale|listo|vale|perfecto|genial|de una|bueno|si|no|ya|hola|jaja\w*)( (dale|ok|listo|gracias|bro|hermano))?)$/.test(simple(t).trim());
