// 🔁 LOS QUE VUELVEN, DEL LADO DEL WORKER (28/11/2026): la REVANCHA, «TU CREW TE RECLAMA» y el PUSH de «mañana hay un
// evento a tu hora». Las otras tres ideas (el Evento de regreso, la nostalgia y la T2) las manda bot/regreso.py, que es
// también el que prende y apaga estas tres (`ENCENDIDO`): el ciclo le pasa los interruptores al objeto con los datos
// (`POST /regreso/ciclo`, clave del ciclo). ⏸️ TODO APAGADO HASTA EL SÍ DE DLX: sin eso, cada ruta contesta «apagado».
//
// Dlx, 28/11/2026: «Me gustan todas las ideas». Lo que mueve a volver no es un premio (medido el 04/11): es otro evento cerca
// y que alguien te llame. Por eso los botones de los mensajes llevan a ANOTARSE (`evn:v-comp`, el del panel «De regreso» de
// bot/nuevos.js) y a los eventos de hoy, nunca a un premio.
//
// QUÉ HACE
//   · ⚔️ REVANCHA (`rev`): quien juega ve, por cada rival que le ganó y hoy es inactivo, «X te ganó en <evento>, ¿revancha?»
//     (en su perfil de la página: web/src/regreso.jsx; en Discord: «🔁 Mis revanchas», `rg:ver`, en el post de nostalgia).
//     📬 DESDE EL 09/12/2026 LE LLEGA A SU HILO PRIVADO (Dlx: «que este tipo de cosas aparezcan en tus avisos, hilos
//     privados»): `aSuHilo()` lo deja en la campana (tipo `llamado`) y el buzón lo lleva, con la carta de quien lo llama,
//     «Anotarme» y los eventos de hoy. Sólo a quien el buzón no llega (no es Miembro de DRA) se publica como antes: UN
//     mensaje en «✦🔁・de-regreso» (lo ven el rol Inactivo y el staff) que menciona SÓLO al inactivo.
//   · 🛡️ CREW (`crew`): lo mismo con la gente de tu crew que hace 45 días no juega, «Llámalo». Va al hilo de la crew en el
//     foro de DRA si existe (bot/foros_dra.py) y si no, a de-regreso.
//   · 🔔 PUSH: la lista de bot/regreso.py (`/regreso/push`) a los dispositivos que cada inactivo YA vinculó en la página,
//     una vez cada `PUSH_DIAS` por persona. Nunca por DM. 🎤 Desde el 12/12/2026 (Dlx, 09/12: «el sábado haremos todo») va
//     también a la CAMPANA de cada uno (tipo `tuhora`), y desde ahí a su hilo privado del buzón: así le llega también a
//     quien nunca prendió los avisos del celular, que es casi todo el que dejó de competir.
//   · 📼 «¿TE ACUERDAS?» (Dlx, 28/11/2026: «muy buena idea, demasiado», a «tus avisos»): la batalla que eligió bot/regreso.py
//     (`/regreso/nostalgia`) a la CAMPANA de cada uno de los dos (la bandeja, tipo `nostalgia`); el buzón la lleva a su hilo
//     privado de DRA con la portada y sus botones (bot/buzon.js, bot/buzon_vista.js). Una cada `NOSTALGIA_DIAS` por persona.
//
// 🔔 UNA MENCIÓN ADENTRO DEL RECUADRO NO AVISA (Dlx, 28/11/2026): la que tiene que sonar va arriba, AFUERA del recuadro
// (`arriba` de `V.mensaje()`), con `allowed_mentions` que nombra sólo a esa persona. `suenaAfuera()` lo revisa.
//
// LOS TOPES (los cuenta el objeto, `rg_llamado`): `POR_DIA` llamados por persona cada 24 h (revancha y crew juntas) y la
// misma persona llamada `POR_SEMANA` vez cada 7 días, la pida quien la pida. Así un inactivo no recibe una pared de menciones.
//
// ⚠️ NUNCA UN DM: se publica en un canal (`enviar()` sólo conoce `channels/<id>/messages`), con `allowed_mentions` que
// nombra a UNA persona: el inactivo. Quien llama sale mencionado en el texto, pero no le suena (no está en la lista).
// ⚠️ LAS IMÁGENES NO SE DIBUJAN ACÁ: son los carteles fijos de bot/paginas/discord/regreso/ (bot/regreso.py --dibujar).
// ⚠️ Puras, salvo las de abajo de todo (`ruta`, `rutaObjeto`, `boton`, `enviar`), que sólo reciben y devuelven.
import * as V from './vista.js';
import * as D from './deco.js';

export const GUILD_DRA = '841017460341604382';
export const CANAL_REGRESO = '1576340209916838039';
export const PAGINAS = 'https://underlegends.pages.dev';
export const WEB_LG = PAGINAS + '/freestyle-rap';
export const IMG_V = '1';
export const IMG = (k) => `${PAGINAS}/discord/regreso/${k}.png?v=${IMG_V}`;
//: llamados por persona por día (revancha y crew, juntos)
export const POR_DIA = 2;
//: veces que se puede llamar a la misma persona cada 7 días
export const POR_SEMANA = 1;
//: el push de «mañana hay un evento a tu hora», como mucho uno cada tantos días por persona
export const PUSH_DIAS = 7;
//: cuántos se mandan en una llamada del ciclo (el resto, en la próxima)
export const PUSH_TOPE = 80;
export const CFG0 = Object.freeze({ revancha: false, crew: false, push: false, nostalgia: false });
//: «¿Te acuerdas?» a la misma persona, como mucho una cada tantos días
export const NOSTALGIA_DIAS = 30;
const CLAVE_NOS = /^nos:[\w-]{1,40}:(i|a|ar)$/;
const URL_NOS = /^https:\/\/(www\.youtube\.com\/watch\?v=[\w-]{11}|underlegends\.pages\.dev\/[\w\/?=&.%-]{0,180})$/;
export const BOTON_ANOTARME = 'evn:v-comp';
const SNOW = /^\d{15,22}$/;
const DIA = 86400000;
const API = 'https://discord.com/api/v10';
const UA = 'DiscordBot (https://underlegends.pages.dev, 1)';
const MAGENTA = 0xE41373;
const RONDAS = { final: 'la final', semifinales: 'la semifinal', semifinal: 'la semifinal', cuartos: 'los cuartos', octavos: 'los octavos' };
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

const json = (x, st = 200) => new Response(JSON.stringify(x), { status: st, headers: {
  'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const jp = (s, d) => { try { return s ? JSON.parse(s) : d; } catch (e) { return d; } };
const limpio = (s, n = 60) => String(s == null ? '' : s).replace(/[`*_~|<>@#]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
/** «12 oct» de un 'AAAA-MM-DD' */
export const diaCorto = (d) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d || '')); return m ? `${+m[3]} ${MESES[+m[2] - 1]}` : ''; };
export const rondaTxt = (r) => RONDAS[String(r || '').toLowerCase()] || limpio(r, 20);

// ── LAS TABLAS ────────────────────────────────────────────────────────────────────────────────────────────────────────
export function regresoTablas(sql) {
  // lo del ciclo: por cada persona que juega, sus revanchas y su crew (JSON); y los inactivos que se pueden llamar
  sql.exec("CREATE TABLE IF NOT EXISTS rg_datos (quien TEXT PRIMARY KEY, rev TEXT NOT NULL DEFAULT '[]', crew TEXT NOT NULL DEFAULT '') WITHOUT ROWID");
  sql.exec("CREATE TABLE IF NOT EXISTS rg_inact (quien TEXT PRIMARY KEY, nombre TEXT NOT NULL DEFAULT '', dias INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID");
  // cada llamado (para los topes): quién llamó a quién, de qué tipo y cuándo
  sql.exec("CREATE TABLE IF NOT EXISTS rg_llamado (de TEXT NOT NULL, a TEXT NOT NULL, tipo TEXT NOT NULL, t INTEGER NOT NULL)");
  sql.exec('CREATE INDEX IF NOT EXISTS rg_llamado_de ON rg_llamado (de, t)');
  sql.exec('CREATE INDEX IF NOT EXISTS rg_llamado_a ON rg_llamado (a, t)');
  // el último push de «a tu hora» de cada uno
  sql.exec('CREATE TABLE IF NOT EXISTS rg_push (quien TEXT PRIMARY KEY, t INTEGER NOT NULL) WITHOUT ROWID');
}

export function cfgDe(o) {
  let c = null;
  try { c = o.leer('rg_cfg'); } catch (e) { c = null; }
  return Object.assign({}, CFG0, (c && c.on) || {});
}

// ── LO PURO ───────────────────────────────────────────────────────────────────────────────────────────────────────────
/** Limpia lo que manda el ciclo. `{on, inact: {did: [nombre, días]}, rev: {did: [[a, evento, ll, día, ronda]]}, crew: {did:
 *  [id, nombre, hilo, [[a, días]]]}}` → lo mismo sin nada raro, o `{error}`. */
export function limpiarCiclo(d) {
  if (!d || typeof d !== 'object' || !d.on || typeof d.on !== 'object') return { error: 'datos' };
  const on = { revancha: d.on.revancha === true, crew: d.on.crew === true, push: d.on.push === true, nostalgia: d.on.nostalgia === true };
  const inact = {}, rev = {}, crew = {};
  for (const [k, v] of Object.entries(d.inact || {}).slice(0, 3000)) {
    if (SNOW.test(k) && Array.isArray(v)) inact[k] = [limpio(v[0], 40), Math.max(0, Math.min(9999, Number(v[1]) || 0))];
  }
  for (const [k, v] of Object.entries(d.rev || {}).slice(0, 3000)) {
    if (!SNOW.test(k) || !Array.isArray(v)) continue;
    const xs = v.filter((x) => Array.isArray(x) && SNOW.test(String(x[0])) && inact[String(x[0])] && String(x[0]) !== k)
      .slice(0, 5).map((x) => [String(x[0]), limpio(x[1], 60), Number(x[2]) || 0, /^\d{4}-\d{2}-\d{2}$/.test(String(x[3])) ? String(x[3]) : '', limpio(x[4], 20)]);
    if (xs.length) rev[k] = xs;
  }
  for (const [k, v] of Object.entries(d.crew || {}).slice(0, 3000)) {
    if (!SNOW.test(k) || !Array.isArray(v) || !Array.isArray(v[3])) continue;
    const g = v[3].filter((x) => Array.isArray(x) && SNOW.test(String(x[0])) && inact[String(x[0])] && String(x[0]) !== k)
      .slice(0, 20).map((x) => [String(x[0]), Math.max(0, Number(x[1]) || 0)]);
    if (g.length) crew[k] = [limpio(v[0], 40), limpio(v[1], 40), SNOW.test(String(v[2] || '')) ? String(v[2]) : '', g];
  }
  return { on, inact, rev, crew };
}

/** ¿Puede `de` llamar a `a` ahora? `ts`: `{de: [t…] de las últimas 24 h, a: [t…] de los últimos 7 días}`. */
export function cupo(ts, ahora = Date.now()) {
  const dia = (ts.de || []).filter((t) => ahora - t < DIA).length;
  const sem = (ts.a || []).filter((t) => ahora - t < 7 * DIA).length;
  if (sem >= POR_SEMANA) return { ok: false, no: 'semana' };
  if (dia >= POR_DIA) return { ok: false, no: 'dia' };
  return { ok: true, quedan: POR_DIA - dia - 1 };
}

/**
 * El mensaje del llamado, en de-regreso (o en el hilo de la crew). `x`: `{tipo: 'rev'|'crew', de, a, evento, ll, dia, ronda,
 * crew, dias}`. La mención de arriba es la que suena (`allowed_mentions.users = [a]`); la de quien llama, en el texto, no.
 */
export function msgLlamado(x, g = GUILD_DRA) {
  const rev = x.tipo !== 'crew';
  const de = `<@${x.de}>`;
  const lineas = rev
    ? [`${de} quiere la ${D.fuerte('revancha')} de ${D.fuerte(limpio(x.evento) || 'su batalla')}${x.ronda ? ' (' + rondaTxt(x.ronda) + (x.dia ? ', ' + diaCorto(x.dia) : '') + ')' : x.dia ? ' (' + diaCorto(x.dia) + ')' : ''}.`,
      'Hay eventos todos los días en la Liga: anótate a uno y que se vuelvan a cruzar.']
    : [`${de} y la gente de ${D.fuerte(limpio(x.crew, 40) || 'tu crew')} te están esperando${x.dias ? ': hace ' + x.dias + ' días que no compites' : ''}.`,
      'Vuelve a una llave con ellos: hay eventos todos los días en la Liga.'];
  const dentro = [
    V.galeria({ media: { url: IMG(rev ? 'revancha' : 'crew') }, description: rev ? 'Under Legends · Revancha' : 'Under Legends · Tu crew te reclama' }),
    V.T(D.titulo(rev ? 'Revancha' : 'Tu crew te reclama', { g, emoji: rev ? '⚔️' : '🛡️' }) + '\n' + D.saludo('¡Te buscan!')),
    V.T(D.puntos(lineas, { g })),
    V.T(D.linea(g)),
    V.T(`-# ${de} tocó «${rev ? 'Revancha' : 'Llámalo'}». A cada uno lo llamamos una vez por semana como mucho.`),
  ];
  return V.mensaje({ color: MAGENTA, arriba: [`<@${x.a}>`], dentro,
    filas: [[V.boton('Anotarme', BOTON_ANOTARME, 2, { emoji: { name: '⚔️' } }), V.enlace('Los eventos de hoy', WEB_LG + '/eventos', '📅')]],
    menciones: { parse: [], users: [String(x.a)] }, sinVincular: true });
}

/** Lo que ve cada uno (la página y «Mis revanchas»): `op` es lo de `opciones()`. Efímero, con un botón por persona. */
export function panelMsg(op, g = GUILD_DRA) {
  if (!op || op.error) return V.avisoMsg('No pude ver tus revanchas ahora. Prueba en un rato.');
  if (!op.on || (!op.on.revancha && !op.on.crew)) return V.avisoMsg('🔁 Esto todavía no está prendido.');
  const dentro = [V.T(D.titulo('Tus revanchas', { g, emoji: '🔁' }) + '\n' + D.suave('Llama a quien hace 45 días o más que no compite'))];
  const sin = op.quedan <= 0;
  const btn = (tipo, x) => V.boton(x.ya ? 'Ya lo llamaron' : tipo === 'rev' ? 'Revancha' : 'Llámalo', `rg:${tipo === 'rev' ? 'rev' : 'crw'}:${x.a}`,
    x.ya || sin ? 2 : 1, Object.assign({ emoji: { name: tipo === 'rev' ? '⚔️' : '📣' } }, x.ya || sin ? { disabled: true } : {}));
  if (op.on.revancha && (op.rev || []).length) {
    for (const x of op.rev) {
      dentro.push({ type: 9, components: [V.T(`${D.e('punto', g)} ${D.fuerte(limpio(x.nombre, 40))} te ganó en ${D.fuerte(limpio(x.evento) || 'una llave')}`
        + `${x.ronda ? ' · ' + rondaTxt(x.ronda) : ''}${x.dia ? ' · ' + diaCorto(x.dia) : ''}. ¿Revancha?`)], accessory: btn('rev', x) });
    }
  }
  if (op.on.crew && op.crew && (op.crew.gente || []).length) {
    dentro.push(V.sep(), V.T(`### 🛡️ __${op.crew.gente.length} de ${limpio(op.crew.nombre, 40)} no compiten hace 45 días__`));
    for (const x of op.crew.gente) {
      dentro.push({ type: 9, components: [V.T(`${D.e('punto', g)} ${D.fuerte(limpio(x.nombre, 40))} · ${x.dias} días sin jugar`)], accessory: btn('crew', x) });
    }
  }
  if (dentro.length === 1) dentro.push(V.T('Por ahora nadie para llamar: ninguno de tus rivales ni de tu crew está inactivo.'));
  dentro.push(V.T(`-# ${sin ? 'Ya llamaste a ' + POR_DIA + ' hoy: mañana puedes de nuevo.' : 'Puedes llamar a ' + op.quedan + ' más hoy.'} Le llega a su hilo privado: sólo lo ve esa persona.`));
  return V.mensaje({ color: MAGENTA, dentro, efimero: true, sinVincular: true });
}

/** La respuesta a un llamado (`llamar()`), sólo para quien tocó. */
export function respuestaTxt(r) {
  if (r && r.ok && r.privado) return '✅ Listo: le llega a su hilo privado, con sus avisos. Ahora que vuelva a una llave.';
  if (r && r.ok) return `✅ Listo: le avisamos en ${r.canal ? '<#' + r.canal + '>' : 'de-regreso'}. Ahora que vuelva a una llave.`;
  const no = (r && r.error) || '';
  return ({ apagado: '🔁 Esto todavía no está prendido.', semana: '⏳ A esa persona ya la llamaron esta semana. Prueba en unos días.',
    dia: `⏳ Ya llamaste a ${POR_DIA} hoy. Mañana puedes de nuevo.`, no_es: 'Esa persona ya no está en tu lista (volvió a jugar o cambió algo).',
    activo: '🎉 Esa persona ya volvió a jugar.', yo: 'Eso no se puede.', discord: 'Discord no me dejó publicar el mensaje. Prueba en un rato.' })[no]
    || 'No pude hacerlo ahora. Prueba en un rato.';
}

// ── EL OBJETO ─────────────────────────────────────────────────────────────────────────────────────────────────────────
/** ✍️ Deja una tabla igual a `nuevas` (`{quien: [valores]}`) tocando sólo lo distinto. Borrar todo y volver a escribirlo eran
 *  ~500 filas escritas para cambiar cinco, varias veces por día (medido el 31/12/2026). */
function igualar(o, tabla, cols, nuevas) {
  const falta = new Map(Object.entries(nuevas));
  for (const f of o.sql.exec(`SELECT quien, ${cols.join(', ')} FROM ${tabla}`).toArray()) {
    const x = falta.get(f.quien);
    if (!x) o.sql.exec(`DELETE FROM ${tabla} WHERE quien = ?`, f.quien);
    else if (cols.every((c, i) => f[c] === x[i])) falta.delete(f.quien);
  }
  for (const [k, x] of falta) o.sql.exec(`INSERT OR REPLACE INTO ${tabla} (quien, ${cols.join(', ')}) VALUES (?, ${cols.map(() => '?').join(', ')})`, k, ...x);
}

/** 📥 Lo del ciclo: los interruptores y las listas. Quedan iguales a lo que llega (son unos cientos de filas, y llega sólo si cambió). */
export function ciclo(o, d, ahora = Date.now()) {
  const R = limpiarCiclo(d);
  if (R.error) return R;
  o.guardar('rg_cfg', { on: R.on, t: ahora });
  igualar(o, 'rg_inact', ['nombre', 'dias'], R.inact);
  const ks = new Set([...Object.keys(R.rev), ...Object.keys(R.crew)]);
  igualar(o, 'rg_datos', ['rev', 'crew'], Object.fromEntries([...ks].map((k) => [k, [JSON.stringify(R.rev[k] || []), R.crew[k] ? JSON.stringify(R.crew[k]) : '']])));
  o.sql.exec('DELETE FROM rg_llamado WHERE t < ?', ahora - 30 * DIA);
  return { ok: true, on: R.on, personas: ks.size, inactivos: Object.keys(R.inact).length };
}

const tiemposDe = (o, de, a, ahora) => ({
  de: o.sql.exec('SELECT t FROM rg_llamado WHERE de = ? AND t > ?', de, ahora - DIA).toArray().map((f) => f.t),
  a: o.sql.exec('SELECT t FROM rg_llamado WHERE a = ? AND t > ?', a, ahora - 7 * DIA).toArray().map((f) => f.t),
});

/** 👀 Lo que puede hacer `quien`: sus revanchas y su crew, cada inactivo con su nombre y si ya lo llamaron esta semana. */
export function opciones(o, d, ahora = Date.now()) {
  const on = cfgDe(o);
  const quien = String((d && d.quien) || '');
  if (!on.revancha && !on.crew) return { ok: true, on };
  if (!SNOW.test(quien)) return { ok: true, on, rev: [], crew: null, quedan: 0 };
  const f = o.sql.exec('SELECT rev, crew FROM rg_datos WHERE quien = ?', quien).toArray()[0];
  const usados = o.sql.exec('SELECT COUNT(*) AS n FROM rg_llamado WHERE de = ? AND t > ?', quien, ahora - DIA).toArray()[0].n || 0;
  const out = { ok: true, on, rev: [], crew: null, quedan: Math.max(0, POR_DIA - usados) };
  if (!f) return out;
  const inact = (a) => o.sql.exec('SELECT nombre, dias FROM rg_inact WHERE quien = ?', a).toArray()[0];
  const ya = (a) => (o.sql.exec('SELECT COUNT(*) AS n FROM rg_llamado WHERE a = ? AND t > ?', a, ahora - 7 * DIA).toArray()[0].n || 0) >= POR_SEMANA;
  if (on.revancha) {
    for (const x of jp(f.rev, [])) {
      const i = inact(x[0]);
      if (i) out.rev.push({ a: x[0], nombre: i.nombre, dias: i.dias, evento: x[1], ll: x[2], dia: x[3], ronda: x[4], ya: ya(x[0]) });
    }
  }
  const c = on.crew ? jp(f.crew, null) : null;
  if (c) {
    const gente = c[3].map((x) => { const i = inact(x[0]); return i ? { a: x[0], nombre: i.nombre, dias: i.dias, ya: ya(x[0]) } : null; }).filter(Boolean);
    if (gente.length) out.crew = { id: c[0], nombre: c[1], gente };
  }
  return out;
}

/**
 * 📬 El llamado, a la campana de esa persona (y de ahí a su hilo privado: bot/buzon.js). `false` si el buzón no le llega
 * —no es Miembro de DRA—: entonces va al canal. Si apagó los hilos, queda en la campana de la página y nada más.
 */
export function aSuHilo(o, x, ahora = Date.now()) {
  try {
    if (!o.paseDatos().miembros.has(String(x.a))) return false;
    const k = o.claveDe(x.de) || '';
    const n = limpio((jp(k ? o.persona('p:' + k) : '', {}) || {}).n, 40);
    const rev = x.tipo !== 'crew', crew = limpio(x.crew, 40) || 'Tu crew';
    const cuando = [x.ronda ? rondaTxt(x.ronda) : '', diaCorto(x.dia)].filter(Boolean).join(', ');
    o.aBandeja(String(x.a), 'rg:' + (rev ? 'rev' : 'crw') + ':' + x.de, 'llamado',
      rev ? '⚔️ ' + (n || 'Un rival') + ' te pide la revancha' : '🛡️ ' + crew + ' te reclama',
      rev ? 'Por ' + (limpio(x.evento) || 'su batalla') + (cuando ? ' (' + cuando + ')' : '') + '. Anótate a un evento y que se vuelvan a cruzar.'
        : (n ? n + ' y tu gente te esperan' : 'Tu gente te espera') + (x.dias ? ': hace ' + x.dias + ' días que no compites' : '') + '. Vuelve a una llave con ellos.',
      WEB_LG + '/eventos', k, ahora);
    return true;
  } catch (e) { return false; }
}

/** 📣 El llamado: revisa todo, anota primero (dos clics no son dos mensajes), publica y, si Discord no quiso, lo desanota. */
export async function llamar(o, d, ahora = Date.now(), mandar = enviar) {
  const tipo = d && d.tipo === 'crew' ? 'crew' : d && d.tipo === 'rev' ? 'rev' : '';
  const quien = String((d && d.quien) || ''), a = String((d && d.a) || '');
  if (!tipo || !SNOW.test(quien) || !SNOW.test(a)) return { error: 'datos' };
  const on = cfgDe(o);
  if (!on[tipo === 'rev' ? 'revancha' : 'crew']) return { error: 'apagado' };
  if (quien === a) return { error: 'yo' };
  const f = o.sql.exec('SELECT rev, crew FROM rg_datos WHERE quien = ?', quien).toArray()[0];
  if (!o.sql.exec('SELECT quien FROM rg_inact WHERE quien = ?', a).toArray()[0]) return { error: f ? 'activo' : 'no_es' };
  let x = null, hilo = '';
  if (f && tipo === 'rev') {
    const r = jp(f.rev, []).find((y) => y[0] === a);
    if (r) x = { tipo, de: quien, a, evento: r[1], ll: r[2], dia: r[3], ronda: r[4] };
  } else if (f) {
    const c = jp(f.crew, null);
    const y = c && c[3].find((z) => z[0] === a);
    if (y) { x = { tipo, de: quien, a, crew: c[1], dias: y[1] }; hilo = c[2] || ''; }
  }
  if (!x) return { error: 'no_es' };
  const cu = cupo(tiemposDe(o, quien, a, ahora), ahora);
  if (!cu.ok) return { error: cu.no };
  o.sql.exec('INSERT INTO rg_llamado (de, a, tipo, t) VALUES (?, ?, ?, ?)', quien, a, tipo, ahora);
  if (aSuHilo(o, x, ahora)) return { ok: true, privado: true, quedan: cu.quedan };
  const msg = msgLlamado(x);
  let canal = SNOW.test(hilo) ? hilo : CANAL_REGRESO;
  let ok = await mandar(o.env || {}, canal, msg);
  if (!ok && canal !== CANAL_REGRESO) { canal = CANAL_REGRESO; ok = await mandar(o.env || {}, canal, msg); }
  if (!ok) {
    o.sql.exec('DELETE FROM rg_llamado WHERE de = ? AND a = ? AND t = ?', quien, a, ahora);
    return { error: 'discord' };
  }
  return { ok: true, canal, quedan: cu.quedan };
}

/** 🔔 La cola de «mañana hay un evento a tu hora»: `[[did, título, cuerpo, url, etiqueta]]`. A la campana (y de ahí al
 *  hilo del buzón) de todos los de la lista; al celular, a quien tiene un dispositivo vinculado. Una vez cada `PUSH_DIAS`.
 *  `ay`: `{empujar, cuerpoPersonal, MUERTA}` de bot/avisos.js. */
export async function push(o, d, ay, ahora = Date.now()) {
  if (!cfgDe(o).push) return { error: 'apagado' };
  const L = (Array.isArray(d && d.lista) ? d.lista : []).filter((x) => Array.isArray(x) && SNOW.test(String(x[0])));
  let enviados = 0, sinSub = 0, tope = 0, n = 0, enBandeja = 0;
  for (const x of L) {
    if (n >= PUSH_TOPE) break;
    const did = String(x[0]);
    const ya = o.sql.exec('SELECT t FROM rg_push WHERE quien = ?', did).toArray()[0];
    if (ya && ahora - ya.t < PUSH_DIAS * DIA) { tope++; continue; }
    let subs = [];
    try { subs = o.sql.exec('SELECT id, endpoint, p256dh, auth FROM subs WHERE quien = ?', did).toArray(); } catch (e) { subs = []; }
    n++;
    const tag = String(x[4] || 'rg').replace(/[^\w-]/g, '').slice(0, 24);
    // 🎤 a su campana y a su hilo del buzón, tenga o no el celular vinculado
    try {
      o.aBandeja(did, 'rg:hora:' + tag, 'tuhora', limpio(x[1], 120), limpio(x[2], 240), String(x[3] || WEB_LG + '/eventos').slice(0, 200), '', ahora);
      enBandeja++;
    } catch (e) { /* sin bandeja: el celular igual */ }
    o.sql.exec('INSERT OR REPLACE INTO rg_push (quien, t) VALUES (?, ?)', did, ahora);
    if (!subs.length) { sinSub++; continue; }
    const cuerpo = ay.cuerpoPersonal({ id: tag + did.slice(-6), titulo: limpio(x[1], 120), cuerpo: limpio(x[2], 240), url: String(x[3] || WEB_LG + '/eventos').slice(0, 200) });
    const estados = await Promise.all(subs.map((s) => ay.empujar(s, cuerpo, { ttl: 20 * 3600, topic: tag.slice(0, 32) }, o.env, new Map())));
    let alguno = false;
    estados.forEach((e, i) => {
      if (e >= 200 && e < 300) alguno = true;
      else if (ay.MUERTA(e)) o.sql.exec('DELETE FROM subs WHERE id = ?', subs[i].id);
    });
    if (alguno) enviados++;
  }
  o.sql.exec('DELETE FROM rg_push WHERE t < ?', ahora - 60 * DIA);
  return { ok: true, enviados, en_bandeja: enBandeja, sin_sub: sinSub, tope, quedan: Math.max(0, L.length - n - tope) };
}

/** 📼 «¿Te acuerdas?» a la campana: `{items: [[did, clave, título, cuerpo, url]]}` (bot/regreso.py `avisos_nostalgia()`).
 *  A quien ya recibió uno en los últimos `NOSTALGIA_DIAS`, no. `o.aBandeja()` es la del objeto (bot/avisos.js). */
export function nostalgia(o, d, ahora = Date.now()) {
  if (!cfgDe(o).nostalgia) return { error: 'apagado' };
  let puestos = 0, tope = 0, malos = 0;
  for (const x of (Array.isArray(d && d.items) ? d.items : []).slice(0, 4)) {
    if (!Array.isArray(x) || !SNOW.test(String(x[0])) || !CLAVE_NOS.test(String(x[1])) || !URL_NOS.test(String(x[4] || ''))) { malos++; continue; }
    let ya = null;
    try {
      ya = o.sql.exec("SELECT t FROM bandeja WHERE quien = ? AND clave LIKE 'nos:%' AND t > ? LIMIT 1", String(x[0]), ahora - NOSTALGIA_DIAS * DIA).toArray()[0];
    } catch (e) { ya = null; }
    if (ya) { tope++; continue; }
    o.aBandeja(String(x[0]), String(x[1]), 'nostalgia', limpio(x[2], 120), String(x[3] || '').replace(/[`<>@]/g, '').slice(0, 240), String(x[4]), '', ahora);
    puestos++;
  }
  return { ok: true, puestos, tope, malos };
}

/** 🔔 ¿Las menciones que suenan van AFUERA del recuadro? `[]` si sí; si no, cuáles quedaron adentro (o no van). */
export function suenaAfuera(m) {
  const am = (m && m.allowed_mentions) || {};
  const quieren = [...(am.users || []).map((u) => '<@' + u + '>'), ...(am.roles || []).map((r) => '<@&' + r + '>')];
  const afuera = ((m && m.components) || []).filter((c) => c && c.type === 10).map((c) => String(c.content || '')).join(' ');
  return quieren.filter((q) => !afuera.includes(q));
}

/** 🙈 «Olvidarme»: fuera de todas las tablas. */
export function olvidar(o, quien) {
  const q = String(quien || '');
  if (!SNOW.test(q)) return;
  o.sql.exec('DELETE FROM rg_datos WHERE quien = ?', q);
  o.sql.exec('DELETE FROM rg_inact WHERE quien = ?', q);
  o.sql.exec('DELETE FROM rg_llamado WHERE de = ? OR a = ?', q, q);
  o.sql.exec('DELETE FROM rg_push WHERE quien = ?', q);
}

/** Las rutas del objeto: `/regreso-opciones`, `-llamar`, `-ciclo`, `-push`, `-nostalgia`. `ay`: lo que presta bot/avisos.js. */
export async function rutaObjeto(o, req, ruta, ay) {
  const d = await req.json().catch(() => null);
  const ahora = Date.now();
  if (ruta === '/regreso-opciones') return json(opciones(o, d || {}, ahora));
  if (ruta === '/regreso-llamar') { const r = await llamar(o, d || {}, ahora); return json(r); }
  if (ruta === '/regreso-ciclo') { const r = ciclo(o, d, ahora); return json(r, r.error ? 400 : 200); }
  if (ruta === '/regreso-push') { const r = await push(o, d || {}, ay || {}, ahora); return json(r); }
  if (ruta === '/regreso-nostalgia') return json(nostalgia(o, d || {}, ahora));
  return json({ error: 'ruta' }, 404);
}

/** Publica en un canal (o en un hilo). ⚠️ Sólo `channels/<id>/messages`: esto no sabe mandar un DM. */
export async function enviar(env, canal, msg) {
  if (!SNOW.test(String(canal)) || !env.DISCORD_TOKEN) return false;
  try {
    const r = await fetch(`${API}/channels/${canal}/messages`, { method: 'POST', body: JSON.stringify(msg),
      headers: { Authorization: 'Bot ' + env.DISCORD_TOKEN, 'content-type': 'application/json', 'User-Agent': UA } });
    return r.status === 200 || r.status === 201;
  } catch (e) { return false; }
}

// ── EL WORKER ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const alObjeto = (env, ruta, cuerpo) => env.AVISOS.get(env.AVISOS.idFromName('liga')).fetch('https://avisos/' + ruta,
  { method: 'POST', body: JSON.stringify(cuerpo || {}), headers: { 'content-type': 'application/json' } });

/** `/regreso` (GET, con la sesión: lo de quien mira), `/regreso/llamar` (POST, con la sesión) y lo del ciclo. */
export async function ruta(req, env, ctx, esCiclo, sesionDe) {
  const p = new URL(req.url).pathname;
  if (!env.AVISOS) return json({ error: 'sin objeto' }, 503);
  if (p === '/regreso') {
    if (req.method !== 'GET') return json({ error: 'método' }, 405);
    const quien = sesionDe ? await sesionDe(env, req) : '';
    const r = await alObjeto(env, 'regreso-opciones', { quien: quien || '' });
    return new Response(r.body, { status: r.status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
  }
  if (p === '/regreso/llamar') {
    if (req.method !== 'POST') return json({ error: 'método' }, 405);
    const quien = sesionDe ? await sesionDe(env, req) : '';
    if (!quien) return json({ error: 'entrar' }, 401);
    const d = await req.json().catch(() => null);
    const r = await alObjeto(env, 'regreso-llamar', { quien, a: String((d && d.a) || ''), tipo: String((d && d.tipo) || '') });
    return new Response(r.body, { status: r.status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
  }
  const del = { '/regreso/ciclo': 'regreso-ciclo', '/regreso/push': 'regreso-push', '/regreso/nostalgia': 'regreso-nostalgia' }[p];
  if (del) {
    if (req.method !== 'POST') return json({ error: 'método' }, 405);
    if (!esCiclo) return new Response('', { status: 403 });
    const crudo = await req.text();
    if (crudo.length > 600000) return json({ error: 'demasiado grande' }, 413);
    const r = await env.AVISOS.get(env.AVISOS.idFromName('liga')).fetch('https://avisos/' + del,
      { method: 'POST', body: crudo || '{}', headers: { 'content-type': 'application/json' } });
    return new Response(r.body, { status: r.status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
  }
  return json({ error: 'ruta' }, 404);
}

/**
 * Los botones `rg:ver` (tus revanchas), `rg:rev:<a>` y `rg:crw:<a>` (llamar). `a`: lo que presta el Worker —`{aviso,
 * alObjeto, pensandoYEditar, actualizarLuego, esEfimero, idDe}`—. El freno de clics lo pone el Worker antes.
 */
export function boton(i, env, ctx, a) {
  const [, que, x] = String((i && i.data && i.data.custom_id) || '').split(':');
  const yo = a.idDe(i);
  if (!yo) return a.aviso('No sé quién eres: tócalo de nuevo.');
  const g = String((i && i.guild_id) || '');
  let trabajo = null;
  if (que === 'ver') trabajo = async () => panelMsg(await a.alObjeto(env, 'regreso-opciones', { quien: yo }), g);
  else if ((que === 'rev' || que === 'crw') && SNOW.test(String(x || ''))) {
    trabajo = async () => {
      const r = await a.alObjeto(env, 'regreso-llamar', { quien: yo, a: x, tipo: que === 'rev' ? 'rev' : 'crew' });
      if (!r || !r.ok) return V.avisoMsg(respuestaTxt(r));
      const op = await a.alObjeto(env, 'regreso-opciones', { quien: yo });
      const m = panelMsg(op, g);
      m.components.unshift(V.T(respuestaTxt(r)));
      return m;
    };
  }
  if (!trabajo) return a.aviso('Ese botón ya no anda.');
  return a.esEfimero(i) ? a.actualizarLuego(i, ctx, trabajo, null) : a.pensandoYEditar(i, ctx, trabajo, null);
}
