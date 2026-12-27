// ⏰ LA CUENTA ATRÁS DE LA TEMPORADA EN DRA (14/12/2026): el canal de voz «〢⏰〉dias restantes N» de la categoría Temporada.
//
// Dlx, 14/12/2026: *«eso debería cambiar cada día hasta que acabe la temporada. Y cuando queden horas, queda horas. Y cuando
// quede segundos, me gustaría que sea segundos, pero no sé si se pueda»*. Segundos NO se puede: Discord deja cambiarle el nombre
// a un canal 2 veces cada 10 minutos. Por eso: días (uno por día), después horas (una por hora) y la última hora en minutos,
// de a 5 (`nombreCuenta()`). Al terminar, «temporada terminada».
//
// Lo corre el vigía (cada minuto) y sólo le pide algo a Discord cuando el nombre cambia (lo último puesto, en una fila).
// Hasta el 14/12 nadie lo cambiaba: decía «32» desde por lo menos el 27/11.

export const CANAL = '1504107096159817919';
//: el fin de la T1: domingo 3/1 a la medianoche ET (comun/temporada.py, FECHAS['t1']). La prueba revienta si se separan
export const FIN = Date.parse('2027-01-04T05:00:00Z');
const PRE = '〢⏰〉';

/** El nombre que le toca al canal en `ahora`. Pura. */
export function nombreCuenta(ahora, fin = FIN) {
  const ms = fin - ahora;
  if (ms <= 0) return PRE + 'temporada terminada';
  const h = ms / 3600000;
  if (h >= 24) return PRE + 'dias restantes ' + Math.floor(h / 24);
  if (h >= 1) return PRE + 'horas restantes ' + Math.floor(h);
  return PRE + 'minutos restantes ' + Math.max(5, Math.ceil(ms / 60000 / 5) * 5);
}

/** ⏰ Desde el vigía: le pone el nombre si cambió. Devuelve el nombre puesto, o '' si no hizo falta. */
export async function vuelta(o, ahora = Date.now()) {
  o.sql.exec("CREATE TABLE IF NOT EXISTS cuenta_atras (canal TEXT PRIMARY KEY, nombre TEXT NOT NULL DEFAULT '', t INTEGER NOT NULL)");
  const n = nombreCuenta(ahora);
  const f = o.sql.exec('SELECT nombre FROM cuenta_atras WHERE canal = ?', CANAL).toArray()[0];
  if (f && f.nombre === n) return '';
  if (!o.env || !o.env.DISCORD_TOKEN) return '';
  const r = await fetch('https://discord.com/api/v10/channels/' + CANAL, { method: 'PATCH',
    headers: { Authorization: 'Bot ' + o.env.DISCORD_TOKEN, 'User-Agent': 'DiscordBot (https://underlegends.pages.dev, 1)',
      'Content-Type': 'application/json', 'X-Audit-Log-Reason': 'cuenta atras de la temporada' },
    body: JSON.stringify({ name: n }) });
  // 429 (el tope de 2 cada 10 min): no se anota, se vuelve a intentar en la vuelta siguiente
  if (!r.ok) return '';
  o.sql.exec('INSERT OR REPLACE INTO cuenta_atras (canal, nombre, t) VALUES (?, ?, ?)', CANAL, n, ahora);
  return n;
}
