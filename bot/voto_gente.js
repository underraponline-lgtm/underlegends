// 🗳️ LA VOTACIÓN QUE ABRE DLX PARA TODA LA GENTE (28/12/2026): «Mejor batalla del mes» u otra pregunta, desde Dashboard → A mano → Votaciones.
//
//   · qué se vota: el ajuste `votacion_gente` `{id, t, op: [...], cierra: ms}`. El ciclo la suma a las encuestas (`encuestas.libre()`)
//   · el voto: el de siempre (`/avisos/votar`), uno por cuenta, y se puede cambiar hasta que cierra
//   · quien ya votó puede dejar escrito por qué (tabla `enc_texto`). 🔒 Lo lee sólo Dlx: no viaja en la página ni en el payload
export const AJ = 'votacion_gente';
const DIA = 864e5;
const plano = (x, n) => String(x || '').replace(/[<>\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);

/** El ajuste, limpio. `undefined`: no vale */
export function valida(v, ahora = Date.now()) {
  if (v === null) return null;
  if (!v || typeof v !== 'object' || !/^vg:[a-z0-9]{4,20}$/.test(String(v.id || '')) || !Array.isArray(v.op)) return undefined;
  const t = plano(v.t, 80), op = [...new Set(v.op.map((x) => plano(x, 60)).filter(Boolean))], cierra = Number(v.cierra);
  if (t.length < 4 || op.length < 2 || op.length > 8 || op.length !== v.op.length || !(cierra > ahora - 40 * DIA && cierra < ahora + 32 * DIA)) return undefined;
  return { id: String(v.id), t, op, cierra: Math.round(cierra) };
}
export const tablas = (sql) => sql.exec('CREATE TABLE IF NOT EXISTS enc_texto (enc TEXT NOT NULL, quien TEXT NOT NULL, txt TEXT NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (enc, quien)) WITHOUT ROWID');

/** Antes de guardar un voto de éstas: ¿sigue abierta? La copia de KV tarda en enterarse de que se cerró. Devuelve el error, o '' */
export function noVale(o, enc, op, ahora = Date.now()) {
  const S = (o.ajustes ? o.ajustes() : {})[AJ];
  return !S || S.id !== enc ? 'no_existe' : ahora >= S.cierra ? 'cerrada' : !S.op.includes(op) ? 'opcion' : '';
}
/** Lo que escribió quien votó (vacío lo borra) */
export function escribe(o, enc, quien, txt, ahora = Date.now()) {
  tablas(o.sql);
  const x = plano(txt, 140);
  if (!x) o.sql.exec('DELETE FROM enc_texto WHERE enc = ? AND quien = ?', enc, quien);
  else o.sql.exec('INSERT INTO enc_texto (enc, quien, txt, t) VALUES (?, ?, ?, ?) ON CONFLICT(enc, quien) DO UPDATE SET txt = excluded.txt, t = excluded.t', enc, quien, x, ahora);
}
/** Para Dlx: cómo va y lo que escribieron */
export function panel(o, ahora = Date.now()) {
  const S = (o.ajustes ? o.ajustes() : {})[AJ];
  if (!S) return null;
  tablas(o.sql);
  const n = Object.fromEntries(o.sql.exec('SELECT op, COUNT(*) AS n FROM votos WHERE enc = ? GROUP BY op', S.id).toArray().map((r) => [r.op, r.n]));
  return Object.assign({}, S, { cerrada: ahora >= S.cierra, votos: S.op.map((x) => [x, n[x] || 0]).sort((a, b) => b[1] - a[1]),
    textos: o.sql.exec('SELECT quien, txt FROM enc_texto WHERE enc = ? ORDER BY t DESC LIMIT 20', S.id).toArray().map((r) => [o.nombrePor ? o.nombrePor(r.quien) : '', r.txt]) });
}
export function olvidar(o, quien) { tablas(o.sql); o.sql.exec('DELETE FROM enc_texto WHERE quien = ?', quien); }
