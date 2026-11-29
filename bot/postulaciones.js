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
export const R2 = 'https://pub-70d5821d06a8432c9cffd0c102195000.r2.dev';
//: las imágenes del panel (las dibuja `bot/postulaciones.py --imagenes`, con el estilo de los carteles de DRA)
export const IMG = { franja: 'https://pub-70d5821d06a8432c9cffd0c102195000.r2.dev/paneles/postula-franja-d707c4b72b.png', cartel: 'https://pub-70d5821d06a8432c9cffd0c102195000.r2.dev/paneles/postula-cartel-de971d69ba.png' };

//: los puestos: clave, nombre, emoji, de qué se trata, la pregunta propia (etiqueta ≤45, ejemplo ≤100) y el rol de DRA
export const PUESTOS = {
  org: { n: 'Organizador', e: '🏆', d: 'Arma y lleva los eventos', rol: '1504250873566597303',
    q: ['¿Cómo armarías una compe?', 'Formato, cupos, horarios y qué haces si alguien no llega'] },
  jur: { n: 'Jurado', e: '⚖️', d: 'Vota las batallas', rol: '1504250938871906496',
    q: ['¿Qué miras al votar?', 'Qué pesa más para ti (técnica, flow, respuestas…) y cómo desempatas'] },
  host: { n: 'Host', e: '🎙️', d: 'Presenta y le da vida al evento', rol: '1504250934195388526',
    q: ['¿Cómo mantienes el ambiente arriba?', 'Qué haces en un momento muerto, o si dos se pelean'] },
  dj: { n: 'DJ', e: '🎧', d: 'Pone los beats', rol: '1504250936368038019',
    q: ['¿Qué beats pones?', 'Cómo eliges el beat de cada batalla y desde dónde lo pasas'] },
  // 🌐 el rol lo creó el bot el 29/11/2026 (Dlx: «sí, crea el staff web»), debajo de DJ
  web: { n: 'Staff de la página', e: '🌐', d: 'Cuida underlegends.pages.dev', rol: '1576498304693440562',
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
  let x = String(s == null ? '' : s).replace(/<(@[!&]?|#)\d{15,22}>/g, '').replace(/@(everyone|here)/gi, '@​$1')
    .replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim();
  if (x.length > n) x = x.slice(0, n - 1).trimEnd() + '…';
  return x.replace(/([\\*_~|`>#])/g, '\\$1');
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
export const TXT_PANEL = '## 📋 Centro de postulaciones de DRA\n'
  + '¿Quieres ser parte del equipo que hace la Liga? Elige abajo a qué te postulas: es un formulario corto.\n\n'
  + Object.values(PUESTOS).map((p) => '- ' + p.e + ' **' + p.n + '**: ' + p.d.toLowerCase()).join('\n') + '\n\n'
  + '🌎 **Una postulación, todos los servidores.** Al final eliges si la mandas sólo a DRA o también a los servidores de la '
  + 'Liga que tienen las postulaciones abiertas. Cada uno decide la suya.';
/** El mensaje del panel: la franja, el texto, el cartel, el menú de los puestos y los dos botones. Pura. */
export function panelMsg(img = IMG) {
  return {
    flags: V.V2, allowed_mentions: { parse: [] },
    components: [
      V.caja(V.COLOR.mag, [V.galeria(img.franja), V.T(TXT_PANEL), V.galeria(img.cartel)].filter(Boolean)),
      V.fila({ type: 3, custom_id: MENU, placeholder: '✅ Elige a qué te postulas', min_values: 1, max_values: 1,
        options: Object.entries(PUESTOS).map(([k, p]) => ({ label: p.n, value: k, description: p.d, emoji: { name: p.e } })) }),
      V.fila(V.boton('¿Cómo postularse?', 'pos:como', 1, { emoji: { name: '📝' } }),
        V.boton('Beneficios', 'pos:ben', 3, { emoji: { name: '🌟' } })),
    ],
  };
}
/** «¿Cómo postularse?» (efímero). `n`: a cuántos servidores más llega hoy. Pura. */
export function comoMsg(n = 0) {
  return V.mensaje({ color: V.COLOR.mag, efimero: true, dentro: [V.T('### 📝 ¿Cómo postularse?\n'
    + '1. Verifícate en DRA (el rol Miembro): la postulación va con tu AKA y tu país del padrón.\n'
    + '2. Elige el puesto en el menú y responde el formulario: tu experiencia, tu disponibilidad, por qué quieres entrar y '
    + 'una pregunta del puesto.\n'
    + '3. Al final eliges **sólo DRA** o **DRA y ' + (n > 0 ? n + ' servidores más' : 'los demás servidores') + '** de la Liga '
    + 'con postulaciones abiertas.\n'
    + '4. El staff de cada servidor la revisa y decide. Las respuestas te llegan a tu campana y a tu hilo 📬 de avisos, '
    + 'y si te aceptan en varios, eliges dónde tomas el rol.\n'
    + '-# Una postulación abierta por puesto. Sin respuesta, puedes volver a mandarla a los 30 días.')] });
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
    '**' + P.q[0] + '**\n' + seguro(r.extra)].join('\n\n');
  const donde = p.destino === 'todos' && (p.n || 0) > 1 ? 'Se postuló desde DRA a ' + p.n + ' servidores de la Liga a la vez: cada uno decide la suya.'
    : 'Se postuló desde DRA.';
  const est = e.estado === 'a' ? '✅ **Aceptada**' + (esId(e.por) ? ' por <@' + e.por + '>' : '') + '. Le avisamos: falta que elija dónde toma el rol.'
    : e.estado === 'r' ? '❌ **Rechazada**' + (esId(e.por) ? ' por <@' + e.por + '>' : '') + '.'
      : e.estado === 't' ? '🙋 **Eligió tomar el rol acá.** ' + (dra ? (P.rol ? 'Ya tiene su rol de ' + P.n + '.' : 'Denle su rol de ' + P.n + '.')
        : 'Denle su rol de ' + P.n + '.') : '';
  const foto = /^https:\/\//.test(String(p.foto || '')) ? p.foto : '';
  return {
    flags: V.V2, allowed_mentions: { parse: [] },
    components: [
      V.caja(e.estado === 'r' ? V.COLOR.rojo : e.estado === 'a' || e.estado === 't' ? V.COLOR.verde : V.COLOR.mag, [
        foto ? V.seccion(cab, V.mini(foto)) : V.T(cab), V.sep(), V.T(cuerpo),
        V.T('-# ' + donde + (est ? '' : ' Sólo quien maneja roles en este servidor puede decidir.')),
      ].concat(est ? [V.T(est)] : [])),
    ].concat(!e.estado || e.estado === 'p' ? [V.fila(V.boton('Aceptar', 'pos:a:' + p.id, 3, { emoji: { name: '✅' } }),
      V.boton('Rechazar', 'pos:r:' + p.id, 4, { emoji: { name: '❌' } }))] : []),
  };
}

// ═══ 🙋 ELEGIR DÓNDE TOMO EL ROL ═══════════════════════════════════════════════════════════════════════════════════
export const AVISO_ROL = '⚠️ **Antes de elegir:** piensa cuánto puedes ayudar de verdad en cada uno. Tomar un rol es un '
  + 'compromiso con ese servidor y su gente; no lo tomes sólo por tenerlo en todos.';
/** El efímero de «Elegir dónde tomo el rol». `p`: `{id, puesto, envios: [{g, n, estado}]}`. Pura. */
export function eleccionMsg(p) {
  const P = PUESTOS[(p && p.puesto)] || { n: 'staff', e: '📝' };
  const es = ((p && p.envios) || []);
  const acept = es.filter((x) => x.estado === 'a' || x.estado === 't');
  if (!acept.length) {
    const pend = es.filter((x) => x.estado === 'p').length;
    return V.avisoMsg(pend ? '⏳ Tu postulación como ' + P.n + ' sigue en revisión en ' + pend + (pend === 1 ? ' servidor.' : ' servidores.')
      : 'Esta vez no te aceptaron como ' + P.n + '. Puedes volver a postularte cuando quieras.');
  }
  const bs = acept.slice(0, 20).map((x) => (x.estado === 't'
    ? V.boton(String(x.n || 'Servidor').slice(0, 70), 'pos:x:' + p.id + ':' + x.g, 2, { emoji: { name: '✅' }, disabled: true })
    : V.boton(('Tomo el rol en ' + (x.n || 'ese servidor')).slice(0, 80), 'pos:t:' + p.id + ':' + x.g, 3, { emoji: { name: '🙋' } })));
  const filas = [];
  for (let k = 0; k < bs.length; k += 5) filas.push(V.fila(...bs.slice(k, k + 5)));
  const pend = es.filter((x) => x.estado === 'p').length;
  return { flags: V.V2 | V.EFIMERO, allowed_mentions: { parse: [] }, components: [V.caja(V.COLOR.verde, [V.T('### ' + P.e + ' Te aceptaron como ' + P.n
    + '\nEn ' + lista(acept.map((x) => '**' + (x.n || 'un servidor') + '**')) + '. Elige en cuáles tomas el rol: puede ser en más de uno.'
    + (pend ? '\n-# Todavía falta la respuesta de ' + pend + (pend === 1 ? ' servidor.' : ' servidores.') : '')), V.T(AVISO_ROL)])].concat(filas) };
}
/** El aviso a su campana (y a su hilo 📬): `{titulo, cuerpo}` según cómo va su postulación. Pura. */
export function avisoDe(p) {
  const P = PUESTOS[(p && p.puesto)] || { n: 'staff', e: '📝' };
  const es = ((p && p.envios) || []);
  const si = es.filter((x) => x.estado === 'a' || x.estado === 't').map((x) => x.n || 'un servidor');
  const no = es.filter((x) => x.estado === 'r').length;
  const pend = es.filter((x) => x.estado === 'p').length;
  if (si.length) {
    return { titulo: '✅ Te aceptaron como ' + P.n, cuerpo: 'En ' + lista(si) + '. Elige dónde tomas el rol.' + (pend ? ' Faltan ' + pend + ' por responder.' : '') };
  }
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
}
const fila1 = (sql, q, ...a) => sql.exec(q, ...a).toArray()[0] || null;
function una(o, id) {
  const p = fila1(o.sql, 'SELECT * FROM postula WHERE id = ?', Number(id));
  if (!p) return null;
  let r = {};
  try { r = JSON.parse(p.r || '{}'); } catch (e) { r = {}; }
  const envios = o.sql.exec('SELECT g, n, canal, msg, estado, por, t FROM postula_envio WHERE id = ? ORDER BY t', Number(id)).toArray();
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
/** `/postula-nueva`: `{quien, puesto, r, destino, nombre, aka, pais, foto}` → `{id}` o `{ya: <id>}`. */
export function nueva(o, d, ahora = Date.now()) {
  const quien = String(d.quien || '');
  if (!esId(quien) || !esPuesto(d.puesto)) return { error: 'faltan datos' };
  const ya = abierta(o, quien, d.puesto, ahora);
  if (ya) return { ya };
  const s = (x, n) => String(x == null ? '' : x).slice(0, n);
  o.sql.exec('INSERT INTO postula (quien, puesto, r, destino, nombre, aka, pais, foto, t) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', quien, d.puesto,
    JSON.stringify(d.r || {}).slice(0, 2400), d.destino === 'todos' ? 'todos' : 'dra', s(d.nombre, 80), s(d.aka, 40), s(d.pais, 40),
    /^https:\/\//.test(String(d.foto || '')) ? s(d.foto, 300) : '', ahora);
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
/** `/postula-decidir`: `{id, g, estado: 'a'|'r', por}` → `{ok, p, e}`; si ya estaba decidida, `{ya: estado}`. */
export function decidir(o, d, ahora = Date.now()) {
  if (!Number(d.id) || !esId(d.g) || !['a', 'r'].includes(d.estado)) return { error: 'faltan datos' };
  const e = fila1(o.sql, 'SELECT estado FROM postula_envio WHERE id = ? AND g = ?', Number(d.id), String(d.g));
  if (!e) return { error: 'no está' };
  if (e.estado !== 'p') return { ya: e.estado, p: una(o, d.id) };
  o.sql.exec('UPDATE postula_envio SET estado = ?, por = ?, t = ? WHERE id = ? AND g = ?', d.estado, String(d.por || ''), ahora, Number(d.id), String(d.g));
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
  if (cid === MENU) {
    const puesto = String(((i.data && i.data.values) || [])[0] || '');
    if (!esPuesto(puesto)) return responder(4, V.avisoMsg('Elige un puesto del menú.'));
    if (String(i.guild_id) !== GUILD_DRA) return responder(4, V.avisoMsg('Las postulaciones se mandan desde DRA.'));
    const roles = ((i.member && i.member.roles) || []).map(String);
    if (!roles.includes(ROL_MIEMBRO)) {
      return responder(4, V.avisoMsg('Para postularte primero verifícate en DRA: tu postulación va con tu AKA y tu país del padrón.',
        [V.enlace('Verificarme', V.URL_VINCULAR, '🔗')]));
    }
    return responder(9, modalMsg(puesto, (await destinos(env)).length).data);
  }
  if (que === 'a' || que === 'r') {
    if (!puedeDecidir(i)) return responder(4, V.avisoMsg('Sólo quien maneja los roles de este servidor puede decidir una postulación.'));
    const r = await alObjeto(env, 'postula-decidir', { id: Number(id), g: String(i.guild_id), estado: que, por: yo });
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
      if (esId(e.canal) && esId(e.msg)) await discord(env, 'PATCH', '/channels/' + e.canal + '/messages/' + e.msg, fichaMsg(p, e, dra));
    })());
    return responder(4, eleccionMsg(p));
  }
  return responder(4, V.avisoMsg('Ese botón ya no está.'));
}

/** 📝 El formulario mandado (`pos:m:<puesto>`): «⏳ Enviando…» y en el fondo `mandar()`, que edita ese mensaje. */
export function enviarModal(i, env, ctx, H = {}, ahora = Date.now()) {
  const puesto = String((i.data && i.data.custom_id) || '').slice(ID_MODAL.length);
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

/** Lo que hace el formulario: la fila en el objeto → la ficha en DRA (el hilo POSTULACIONES) y en cada servidor → el efímero. */
export async function mandar(i, env, H, puesto, f, ahora = Date.now()) {
  const yo = idDe(i);
  let per = null;
  try { per = H && typeof H.persona === 'function' ? await H.persona(yo) : null; } catch (e) { per = null; }
  const otros = f.destino === 'todos' ? await destinos(env) : [];
  const n = await alObjeto(env, 'postula-nueva', { quien: yo, puesto, r: f.r, destino: f.destino, nombre: nombreDe(i),
    aka: (per && per.aka) || '', pais: (per && per.pais) || '', foto: fotoDe(i) });
  if (!n || n.error) return V.avisoMsg('No pude mandar tu postulación: prueba de nuevo en un minuto.');
  const P = PUESTOS[puesto];
  if (n.ya) return V.avisoMsg('Ya tienes una postulación como ' + P.n + ' esperando respuesta. Te avisamos a tu campana y a tu hilo 📬 cuando decidan.');
  const est = await alObjeto(env, 'postula-panel', {});
  const hilo = await hiloDRA(env, (est && est.estado) || {});
  const p = { id: n.id, quien: yo, puesto, r: f.r, nombre: nombreDe(i), aka: (per && per.aka) || '', pais: (per && per.pais) || '', foto: fotoDe(i),
    destino: f.destino, n: 1 + otros.length };
  const todos = (esId(hilo) ? [{ g: GUILD_DRA, n: 'DRA', canal: hilo }] : []).concat(otros);
  const llego = [];
  for (const d of todos) {
    const m = await discord(env, 'POST', '/channels/' + d.canal + '/messages', fichaMsg(p, {}, d.g === GUILD_DRA));
    if (m && esId(m.id)) {
      await alObjeto(env, 'postula-envio', { id: n.id, g: d.g, n: d.n, canal: d.canal, msg: m.id });
      llego.push(d.n);
    }
  }
  if (!llego.length) return V.avisoMsg('No pude mandar tu postulación: prueba de nuevo en un minuto.');
  return V.mensaje({ color: V.COLOR.verde, efimero: true, dentro: [V.T('### ' + P.e + ' ¡Postulación enviada!\nTu postulación como **' + P.n
    + '** llegó a ' + lista(llego.map((x) => '**' + x + '**')) + '.\nCada servidor decide la suya. Te avisamos a tu campana de la página y a tu '
    + 'hilo 📬 de avisos, y si te aceptan en varios, ahí eliges dónde tomas el rol.')] });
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
