// ⏳ MENSAJES QUE SE APAGAN SOLOS (31/12/2026).
//
// Dlx, sobre los avisos a los dueños: *«que los mensajes se expiren, o sea, que no se pueda presionar esos botones ya. Porque hay
// botones de hace tiempazo que no deberían servir ya… que estos mensajes expiren dentro de 2 semanas»*.
//
// Quien manda un mensaje con botones de una sola vez lo anota acá con su fecha y con el mensaje que queda después (sin botones). El
// vigía mira UNA VEZ POR HORA los que ya vencieron y los edita. Guardar un botón no cuesta nada en Discord ni en Railway (lo atiende el
// Worker cuando alguien lo toca); lo que cuesta es que confunda, y eso es lo que se apaga.
//
// ⚠️ No abre mensajes privados: sólo edita uno que ya existe. Si lo borraron, la fila se va y listo.
const DC = 'https://discord.com/api/v10';
const UA = 'DiscordBot (https://underlegends.pages.dev, 1)';
const DIA = 86400000;
const ID = /^\d{15,22}$/;
//: cuántos por hora, y cuánto se insiste con uno que Discord no deja editar
export const POR_VUELTA = 20;
const INSISTIR = 2 * DIA;

export function venceTablas(sql) {
  sql.exec('CREATE TABLE IF NOT EXISTS vence (msg TEXT NOT NULL PRIMARY KEY, canal TEXT NOT NULL, t INTEGER NOT NULL, final TEXT NOT NULL) WITHOUT ROWID');
}

/** Anota mensajes: `d.mensajes` = `[{canal, msg, t (ms), final (el mensaje que queda)}]`. Repetir uno lo corrige. */
export function anotar(o, d, ahora = Date.now()) {
  const xs = d && Array.isArray(d.mensajes) ? d.mensajes : [];
  if (!xs.length || xs.length > 50) return { error: 'datos' };
  for (const x of xs) {
    if (!x || !ID.test(String(x.canal || '')) || !ID.test(String(x.msg || '')) || !Number.isInteger(x.t) || x.t <= ahora || x.t > ahora + 370 * DIA
        || !x.final || !Array.isArray(x.final.components)) return { error: 'datos' };
  }
  venceTablas(o.sql);
  for (const x of xs) {
    o.sql.exec('INSERT OR REPLACE INTO vence (msg, canal, t, final) VALUES (?, ?, ?, ?)', String(x.msg), String(x.canal), x.t, JSON.stringify(x.final));
  }
  return { ok: true, n: xs.length };
}

/** Edita los que ya vencieron. Uno que Discord no contesta queda para la hora siguiente, hasta dos días. */
export async function revisar(o, ahora = Date.now()) {
  venceTablas(o.sql);
  const xs = o.sql.exec('SELECT msg, canal, t, final FROM vence WHERE t <= ? LIMIT ?', ahora, POR_VUELTA).toArray();
  if (!xs.length || !o.env || !o.env.DISCORD_TOKEN) return { editados: 0 };
  let editados = 0;
  for (const x of xs) {
    let estado = 0;
    try {
      const r = await fetch(`${DC}/channels/${x.canal}/messages/${x.msg}`, { method: 'PATCH', body: String(x.final),
        headers: { Authorization: 'Bot ' + o.env.DISCORD_TOKEN, 'User-Agent': UA, 'Content-Type': 'application/json' } });
      estado = r.status;
    } catch (e) { estado = 0; }
    if (estado === 429) break;
    if (estado >= 200 && estado < 300) editados += 1;
    else if ((!estado || estado >= 500) && ahora - Number(x.t) < INSISTIR) continue;
    o.sql.exec('DELETE FROM vence WHERE msg = ?', String(x.msg));
  }
  return { editados };
}
