// 🐉 LOS DROPS SALVAJES: CUANDO UN CHAT SE PRENDE, APARECE UN DROP Y SE LO LLEVA EL PRIMERO (15/12/2026).
//
// Dlx, 14/12/2026: *«drops en los chats generales cuando están activos. Si hay mucha actividad en un canal… suelta un
// drop. Y el primero que haga clic ahí lo reclama. Y el botón que diga: ¿quieres obtener más drops? Ven acá, y te lleva a
// la página»*; y el 15/12: *«eso es para todos los tier 3, 2 y 1»*: en el chat general de cada socio de la Liga.
//
// CÓMO ANDA:
//   · EL GRABADOR (grabador/drops_chat.js) cuenta los mensajes del chat general de cada socio y, cuando se prende
//     (`RACHA`: tantos mensajes de tantas personas en pocos minutos), le avisa al Worker (`/drop-chat`, clave del ciclo).
//   · ACÁ (`aparecer()`): con los topes (`ENTRE_H` horas entre uno y otro en el mismo servidor, `POR_DIA` por servidor y
//     `TOTAL_DIA` en toda la Liga), publica el drop en ese chat: un mensaje con «🐉 Reclamar».
//   · 🐉 DESDE EL 25/12/2026 SE ABRE AHÍ MISMO, A TOQUES: de 9 reclamados se abrieron 0, porque la respuesta era un botón a la
//     página (Dlx: «cuando alguien le da a reclamar, ahí mismo tiene que aparecer… tap para ver tu drop, tap, y así»).
//     `reclamar()` devuelve el id del Drop y worker.js pone la pantalla (`dropRecienMsg()`, botón `du:<id>`).
//   · EL PRIMERO QUE TOCA (`reclamar()`): se lo lleva (UNA fila: el UPDATE sólo pasa si nadie lo reclamó, así dos toques a
//     la vez no dan dos), le cae a su cuenta como cualquier Dragón Drop (`dropDar()`, origen `chat:<id>`) y el mensaje
//     cambia a «Lo reclamó X», con «Abrir mis drops» y «¿Quieres más drops? Ven acá».
//   · Si nadie lo toca en `VENCE_MIN` minutos, se va (`vuelta()` lo marca vencido y edita el mensaje).
// ⚠️ Nada por DM. ⚠️ Nadie suena: la mención de quien lo reclamó va en el texto, con `allowed_mentions` vacío.
import * as V from './vista.js';
import { BANNERS } from './banners_dra.js';

export const ENTRE_H = 3;
export const POR_DIA = 3;
export const TOTAL_DIA = 30;
export const VENCE_MIN = 20;
const URL_DROPS = 'https://underlegends.pages.dev/freestyle-rap/?drops=1';
const DC = 'https://discord.com/api/v10';
const UA = 'DiscordBot (https://underlegends.pages.dev, 1)';
const SNOW = /^[0-9]{15,22}$/;

export function tablas(sql) {
  sql.exec("CREATE TABLE IF NOT EXISTS drop_chat (id INTEGER PRIMARY KEY AUTOINCREMENT, g TEXT NOT NULL, c TEXT NOT NULL, sv TEXT NOT NULL DEFAULT '', "
    + "msg TEXT NOT NULL DEFAULT '', t INTEGER NOT NULL, quien TEXT NOT NULL DEFAULT '', tq INTEGER NOT NULL DEFAULT 0, estado TEXT NOT NULL DEFAULT 'vivo')");
  sql.exec('CREATE INDEX IF NOT EXISTS drop_chat_g ON drop_chat (g, t)');
}
//: para «olvidarme»: quien reclamó
export const TABLAS_QUIEN = ['drop_chat'];

const pedir = (o, ruta, metodo = 'GET', cuerpo) => fetch(DC + ruta, { method: metodo,
  headers: { Authorization: 'Bot ' + o.env.DISCORD_TOKEN, 'User-Agent': UA, 'Content-Type': 'application/json' },
  body: cuerpo ? JSON.stringify(cuerpo) : undefined });

/** 🐉 El drop recién aparecido (V2, público). Pura. */
export function aparecidoMsg(id) {
  const dentro = [V.T('## 🐉 ¡Apareció un drop!\nEl chat se prendió y cayó un **Dragón Drop**. **El primero que lo toque se lo lleva.**\n-# Se va en ' + VENCE_MIN + ' minutos si nadie lo toca.')];
  if (BANNERS.drop) dentro.push(V.galeria({ media: { url: BANNERS.drop }, description: 'Dragón Drop' }));
  return V.mensaje({ color: V.COLOR.mag, efimero: false, menciones: { parse: [] }, sinVincular: true, dentro, filas: [
    [V.boton('Reclamar', 'dc:' + id, 3, { emoji: { name: '🐉' } }), V.enlace('¿Quieres más drops? Ven acá', URL_DROPS, '🎁')],
  ] });
}
/** 🎁 Ya lo reclamó alguien (o venció). Pura. */
export function cerradoMsg(quien) {
  const t = quien ? '## 🎁 <@' + quien + '> se llevó el drop\nFue el más rápido. El próximo cae cuando el chat se vuelva a prender.'
    : '## 💨 El drop se fue\nNadie lo tocó a tiempo. El próximo cae cuando el chat se vuelva a prender.';
  return V.mensaje({ color: V.COLOR.mag, efimero: false, menciones: { parse: [] }, sinVincular: true, dentro: [V.T(t)], filas: [
    [V.enlace('¿Quieres más drops? Ven acá', URL_DROPS, '🎁')],
  ] });
}

/** ¿Se puede soltar uno ahora en este servidor? `{si, por}`. */
export function puede(o, g, ahora = Date.now()) {
  tablas(o.sql);
  const dia = ahora - 86400000;
  const ult = o.sql.exec('SELECT MAX(t) AS t FROM drop_chat WHERE g = ?', g).toArray()[0];
  if (ult && ult.t && ahora - Number(ult.t) < ENTRE_H * 3600000) return { si: false, por: 'hace poco' };
  const n = Number((o.sql.exec('SELECT COUNT(*) AS n FROM drop_chat WHERE g = ? AND t > ?', g, dia).toArray()[0] || {}).n) || 0;
  if (n >= POR_DIA) return { si: false, por: 'tope del servidor' };
  const total = Number((o.sql.exec('SELECT COUNT(*) AS n FROM drop_chat WHERE t > ?', dia).toArray()[0] || {}).n) || 0;
  if (total >= TOTAL_DIA) return { si: false, por: 'tope de la Liga' };
  return { si: true };
}

/** 🔁 `/drop-chat-aparece`, del grabador por el Worker: `{g, c, sv}`. Publica el drop si se puede. */
export async function aparecer(o, d, ahora = Date.now()) {
  const g = String((d && d.g) || ''), c = String((d && d.c) || '');
  if (!SNOW.test(g) || !SNOW.test(c)) return { error: 'faltan datos' };
  const p = puede(o, g, ahora);
  if (!p.si) return { ok: true, no: p.por };
  o.sql.exec('INSERT INTO drop_chat (g, c, sv, t) VALUES (?, ?, ?, ?)', g, c, String(d.sv || '').slice(0, 12), ahora);
  const id = Number((o.sql.exec('SELECT last_insert_rowid() AS id').toArray()[0] || {}).id);
  if (!o.env || !o.env.DISCORD_TOKEN) return { ok: true, id };
  const r = await pedir(o, `/channels/${c}/messages`, 'POST', aparecidoMsg(id));
  const j = r.ok ? await r.json().catch(() => ({})) : {};
  if (j.id) o.sql.exec('UPDATE drop_chat SET msg = ? WHERE id = ?', String(j.id), id);
  else o.sql.exec("UPDATE drop_chat SET estado = 'fallo' WHERE id = ?", id);
  return { ok: r.ok, id, status: r.status };
}

/**
 * 🎁 `/drop-chat-reclama`, de un toque: `{id, quien}` → `{texto}` para quien tocó, y `drop` (el id del suyo) si está para abrir. El primero se lo lleva: el UPDATE sólo
 * pasa si el drop sigue vivo y sin dueño, así que dos toques a la vez no dan dos.
 */
export async function reclamar(o, d, ahora = Date.now()) {
  tablas(o.sql);
  const id = Number(d && d.id), quien = String((d && d.quien) || '');
  if (!id || !SNOW.test(quien)) return { texto: 'Ese drop ya no está.' };
  const r = o.sql.exec("UPDATE drop_chat SET quien = ?, tq = ?, estado = 'reclamado' WHERE id = ? AND estado = 'vivo' AND quien = '' AND t > ?",
    quien, ahora, id, ahora - VENCE_MIN * 60000);
  if (!(r.rowsWritten > 0)) {
    const f = o.sql.exec('SELECT quien FROM drop_chat WHERE id = ?', id).toArray()[0];
    const mio = f && f.quien === quien;
    return Object.assign({ texto: mio ? '🎁 Ya es tuyo: ábrelo en «Mis drops».' : '💨 Llegaste tarde: alguien lo tocó primero.' }, mio ? suyo(o, id, quien) : {});
  }
  try { if (o.dropDar) o.dropDar(quien, 'chat:' + id, 0, ahora); } catch (e) { /* el drop no frena el mensaje */ }
  const f = o.sql.exec('SELECT c, msg FROM drop_chat WHERE id = ?', id).toArray()[0] || {};
  if (f.msg && o.env && o.env.DISCORD_TOKEN) await pedir(o, `/channels/${f.c}/messages/${f.msg}`, 'PATCH', cerradoMsg(quien));
  return Object.assign({ texto: '🎁 ¡Es tuyo! El Dragón Drop ya está en tu cuenta: ábrelo en la página, en «Mis drops».', ok: true }, suyo(o, id, quien));
}
/** `{drop: id}` del Drop que salió de este reclamo, si todavía está cerrado; si no, `{}` (y queda el texto de siempre) */
function suyo(o, id, quien) {
  try {
    const f = o.sql.exec('SELECT id FROM drops WHERE quien = ? AND origen = ? AND abierto = 0', quien, 'chat:' + id).toArray()[0];
    return f ? { drop: Number(f.id) } : {};
  } catch (e) { return {}; }
}

/** ⏰ Desde el vigía (cada 5 min): los que nadie tocó se van. */
export async function vuelta(o, ahora = Date.now()) {
  tablas(o.sql);
  let n = 0;
  for (const f of o.sql.exec("SELECT id, c, msg FROM drop_chat WHERE estado = 'vivo' AND t <= ?", ahora - VENCE_MIN * 60000).toArray()) {
    o.sql.exec("UPDATE drop_chat SET estado = 'vencido' WHERE id = ? AND estado = 'vivo'", f.id);
    if (f.msg && o.env && o.env.DISCORD_TOKEN) { try { await pedir(o, `/channels/${f.c}/messages/${f.msg}`, 'PATCH', cerradoMsg('')); } catch (e) { /* sigue */ } }
    n++;
  }
  return n;
}
