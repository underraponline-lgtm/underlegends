// 🔔 LOS RECORDATORIOS QUE CADA UNO PIDE, POR PRIVADO (14/12/2026).
//
// Dlx, 14/12/2026: *«me gusta más eso de los privados porque es una opción… así funcionan los bots: el único requisito es que
// el usuario tiene que haber presionado eso o activar el comando de alguna forma. Los usuarios presionan el botón recordatorio
// y le envía un mensaje al privado. Es muy sencillo. Los hilos hay que usarlos para cosas generales… el aviso será algo más
// directo»*.
//
// ⚠️ ES LA ÚNICA EXCEPCIÓN A «EL BOT NO MANDA DMs» (herramientas/sin_dm.py), Y TIENE LÍMITES:
//   · SÓLO A QUIEN LO PIDIÓ: cada DM sale de una fila de `rec_pedido`, que únicamente crea `alternar()` cuando esa persona toca
//     «🔔 Avísame» (el Worker pone quién, del clic firmado por Discord). Nadie puede pedirlo por otro.
//   · 🎤 «Avísame cuando me toque» (26/12/2026, bot/turno_boton.js) usa la misma fila y `escribir()`: hasta dos por batalla, sólo en
//     ese evento, y se saca con «Ya no me avises».
//   · UNO POR COSA: la fila queda `enviado` y no se vuelve a mandar; si la cosa cambia de hora, `reabrir()` la vuelve a poner en
//     cero (el aviso nuevo es el de la hora nueva).
//   · SI NO SE PUEDE, SE CORTA: con los privados cerrados Discord contesta 403 y la fila queda marcada igual (no se insiste).
//   · ESTE ARCHIVO ES EL ÚNICO QUE ABRE UN DM A ALGUIEN QUE NO ES DLX, y el destinatario se llama `pidio`: el chequeo de CI lo
//     exige así (cualquier otro DM a otra persona sigue en rojo).
//   · «Olvidarme» lo borra (`rec_pedido` está en `TABLAS_QUIEN` de bot/nuevos.js).

const DC = 'https://discord.com/api/v10';
const UA = 'DiscordBot (https://underlegends.pages.dev, 1)';
const QUIEN = /^[0-9]{5,25}$/;
//: cuántos DMs como mucho por cosa y por vuelta (los que falten salen en la vuelta siguiente, a los 5 minutos)
export const POR_VUELTA = 60;

export function recTablas(sql) {
  sql.exec('CREATE TABLE IF NOT EXISTS rec_pedido (clave TEXT NOT NULL, quien TEXT NOT NULL, t INTEGER NOT NULL, '
    + 'enviado INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (clave, quien)) WITHOUT ROWID');
}

/** 🔔 El botón: lo pone si no estaba y lo saca si estaba. `{estado: 'puesto' | 'quitado', n}` (n: cuántos lo pidieron). */
export function alternar(o, clave, quien, ahora = Date.now()) {
  if (!QUIEN.test(String(quien || '')) || !clave) return { error: 'faltan datos' };
  recTablas(o.sql);
  const ya = o.sql.exec('SELECT 1 AS x FROM rec_pedido WHERE clave = ? AND quien = ?', String(clave), String(quien)).toArray().length;
  if (ya) o.sql.exec('DELETE FROM rec_pedido WHERE clave = ? AND quien = ?', String(clave), String(quien));
  else o.sql.exec('INSERT INTO rec_pedido (clave, quien, t, enviado) VALUES (?, ?, ?, 0)', String(clave), String(quien), ahora);
  const n = Number((o.sql.exec('SELECT COUNT(*) AS n FROM rec_pedido WHERE clave = ?', String(clave)).toArray()[0] || {}).n) || 0;
  return { estado: ya ? 'quitado' : 'puesto', n };
}

/** ¿Lo pidió? Pura sobre la base. */
export function pidio(o, clave, quien) {
  recTablas(o.sql);
  return !!o.sql.exec('SELECT 1 AS x FROM rec_pedido WHERE clave = ? AND quien = ?', String(clave), String(quien)).toArray().length;
}

/** ¿Lo pidió y sigue esperando? (con los privados cerrados la fila queda en 2, ver `escribir()`) */
export function espera(o, clave, quien) {
  return !!o.sql.exec('SELECT 1 AS x FROM rec_pedido WHERE clave = ? AND quien = ? AND enviado = 0', String(clave), String(quien)).toArray().length;
}

/** ✏️ La cosa cambió de hora: los que lo pidieron vuelven a esperar su aviso. Con `quien`, sólo esa persona. */
export function reabrir(o, clave, quien) {
  recTablas(o.sql);
  if (quien) return void o.sql.exec('UPDATE rec_pedido SET enviado = 0 WHERE clave = ? AND quien = ?', String(clave), String(quien));
  o.sql.exec('UPDATE rec_pedido SET enviado = 0 WHERE clave = ?', String(clave));
}

/**
 * 📨 Manda el aviso a cada uno que lo pidió y todavía no lo recibió (hasta `POR_VUELTA`). `msg` es el mensaje (V2, sin
 * menciones). Devuelve `{enviados, cerrados}`. Cada fila queda marcada ANTES de mandar: mejor un aviso de menos que dos.
 */
export async function mandar(o, clave, msg) {
  recTablas(o.sql);
  if (!o.env || !o.env.DISCORD_TOKEN) return { enviados: 0, cerrados: 0 };
  const filas = o.sql.exec('SELECT quien FROM rec_pedido WHERE clave = ? AND enviado = 0 LIMIT ?', String(clave), POR_VUELTA).toArray();
  const h = { Authorization: 'Bot ' + o.env.DISCORD_TOKEN, 'User-Agent': UA, 'Content-Type': 'application/json' };
  let enviados = 0, cerrados = 0;
  for (const f of filas) {
    const pidio = String(f.quien);
    o.sql.exec('UPDATE rec_pedido SET enviado = 1 WHERE clave = ? AND quien = ?', String(clave), pidio);
    try {
      const r = await fetch(DC + '/users/@me/channels', { method: 'POST', headers: h, body: JSON.stringify({ recipient_id: pidio }) });
      const c = r.ok ? await r.json().catch(() => ({})) : {};
      if (!c.id) { cerrados++; continue; }
      const m = await fetch(DC + '/channels/' + c.id + '/messages', { method: 'POST', headers: h,
        body: JSON.stringify(Object.assign({}, msg, { allowed_mentions: { parse: [] } })) });
      if (m.ok) enviados++; else cerrados++;
    } catch (e) { cerrados++; }
  }
  return { enviados, cerrados };
}

/**
 * 🎤 Un privado a UNA persona que lo pidió, y puede haber más después («Eres el próximo» y «¡Te toca!», bot/turno_boton.js).
 * `'ok'` · `'cerrado'` (no deja que le escriban: la fila queda en 2 y no se insiste) · `'red'` (falló: se puede probar de nuevo)
 * · `'no'` (no lo pidió, y no se le escribe).
 */
export async function escribir(o, clave, quien, msg) {
  if (!o.env || !o.env.DISCORD_TOKEN || !espera(o, clave, quien)) return 'no';
  const pidio = String(quien);
  const h = { Authorization: 'Bot ' + o.env.DISCORD_TOKEN, 'User-Agent': UA, 'Content-Type': 'application/json' };
  const mal = (r) => {
    if (r.status === 429 || r.status >= 500) return 'red';
    o.sql.exec('UPDATE rec_pedido SET enviado = 2 WHERE clave = ? AND quien = ?', String(clave), pidio);
    return 'cerrado';
  };
  try {
    const r = await fetch(DC + '/users/@me/channels', { method: 'POST', headers: h, body: JSON.stringify({ recipient_id: pidio }) });
    if (!r.ok) return mal(r);
    const c = await r.json().catch(() => ({}));
    if (!c.id) return 'red';
    const m = await fetch(DC + '/channels/' + c.id + '/messages', { method: 'POST', headers: h,
      body: JSON.stringify(Object.assign({}, msg, { allowed_mentions: { parse: [] } })) });
    return m.ok ? 'ok' : mal(m);
  } catch (e) { return 'red'; }
}

/** Lo que contesta el botón, efímero. Pura. */
export function avisameTxt(j) {
  if (!j || j.error) return 'No pude anotarte el aviso: prueba de nuevo.';
  if (j.estado === 'no_esta') return 'Ese evento ya no está agendado.';
  if (j.estado === 'quitado') return '🔕 Listo, ya no te aviso de este.';
  return '🔔 **Listo:** te escribo por privado ' + (j.min || 30) + ' minutos antes.\n'
    + '-# Si no te llega, revisa que tengas abiertos los mensajes directos de DRA: toca el nombre del servidor → Privacidad → Mensajes directos.';
}
