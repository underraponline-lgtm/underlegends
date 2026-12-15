// 🎤 LAS SALAS DE CYPHER: CADA CANAL DE VOZ CON SU PANEL (14/12/2026).
//
// Dlx, 14/12/2026: *«que cada canal de voz tenga su panel… como si el canal fuese tuyo… si la mayoría vota que quiere sacar a
// alguien del canal temporalmente, lo hace… en el cypher, si alguien se une, que se muestre su turno al rapear: el líder es el
// número 1, el segundo que se une es el 2… un botón de randomizar turnos… limitar el canal… para que la misma gente modere sus
// canales sin la necesidad de un mod… la opción de reportar, ayuda»*. El objetivo: que la gente se una y se sienta segura de
// rapear tranquila.
//
// CÓMO ANDA:
//   · EL GRABADOR (grabador/salas.js, que ya ve los estados de voz) manda quién está en cada sala y en qué orden llegó
//     (`/sala` → `ciclo()`). Acá se guarda el orden, el turno y el panel: UN mensaje por sala, en el chat del canal de voz,
//     que se EDITA (nunca uno por cambio).
//   · LOS BOTONES (`cyp:<acción>`, en bot/worker.js) llegan a `accion()`: el panel lo edita el objeto y a quien toca le
//     contesta una línea que sólo ve él.
//   · 👑 EL LÍDER ES EL PRIMERO QUE ENTRÓ: elige el límite y mezcla los turnos. «Siguiente» lo toca el líder o a quien le toca.
//     El staff (`STAFF`) puede todo.
//   · 🗳️ VOTAR PARA SACAR: cada uno de la sala vota una vez por persona; con la mayoría de los demás (y al menos `VOTOS_MIN`),
//     ULAYA la desconecta y no puede volver a ESA sala por `BAN_MIN` minutos (un permiso del canal que `vuelta()` saca solo).
//     Queda anotado en el canal de ayuda. Al staff no se lo saca por votos.
//   · 🆘 PEDIR AYUDA: avisa en el canal del staff (`AYUDA`) quién pide y quién está en la sala.
// ⚠️ Nada por DM. ⚠️ Los nombres y los IDs de la sala viven sólo acá (no van a la página ni al repo).
import * as V from './vista.js';
import { BANNERS } from './banners_dra.js';

export const GUILD = '841017460341604382';
//: quién puede todo en una sala: Directiva, Admins, Jefe de Área y Host (el equipo de cyphers, cuando exista, se suma acá)
export const STAFF = ['858495852610715679', '1335780136099774555', '1517215992772694166', '1504250934195388526'];
//: adónde llegan «Pedir ayuda» y los que salen por votos (╏🪽╏chat-staff de DRA, hasta que exista el control del equipo de cyphers)
export const AYUDA = '1170905321850540073';
//: ⏸️ apagado hasta el OK de Dlx (14/12/2026): el grabador ya manda, pero ningún panel se publica. Se prende acá y se despliega el Worker
export const PRENDIDO = { si: false };
export const BAN_MIN = 15;
export const VOTOS_MIN = 3;
export const LIMITES = [0, 4, 6, 8, 10];
const DC = 'https://discord.com/api/v10';
const UA = 'DiscordBot (https://underlegends.pages.dev, 1)';
const SNOW = /^[0-9]{15,22}$/;
const CONECTAR = 1 << 20;
const esc = (s) => String(s || '').replace(/([\\*_~|`>])/g, '\\$1');

export function tablas(sql) {
  sql.exec("CREATE TABLE IF NOT EXISTS sala (canal TEXT PRIMARY KEY, nombre TEXT NOT NULL DEFAULT '', msg TEXT NOT NULL DEFAULT '', "
    + "orden TEXT NOT NULL DEFAULT '[]', nombres TEXT NOT NULL DEFAULT '{}', turno INTEGER NOT NULL DEFAULT 0, limite INTEGER NOT NULL DEFAULT 0, t INTEGER NOT NULL)");
  sql.exec('CREATE TABLE IF NOT EXISTS sala_voto (canal TEXT NOT NULL, contra TEXT NOT NULL, quien TEXT NOT NULL, t INTEGER NOT NULL, '
    + 'PRIMARY KEY (canal, contra, quien)) WITHOUT ROWID');
  sql.exec('CREATE TABLE IF NOT EXISTS sala_ban (canal TEXT NOT NULL, quien TEXT NOT NULL, hasta INTEGER NOT NULL, PRIMARY KEY (canal, quien)) WITHOUT ROWID');
}
//: para «olvidarme» (las tres tienen `quien`)
export const TABLAS_QUIEN = ['sala_voto', 'sala_ban'];

const leerJ = (s, d) => { try { return JSON.parse(s); } catch (e) { return d; } };
const pedir = (o, ruta, metodo = 'GET', cuerpo) => fetch(DC + ruta, { method: metodo,
  headers: { Authorization: 'Bot ' + o.env.DISCORD_TOKEN, 'User-Agent': UA, 'Content-Type': 'application/json' },
  body: cuerpo ? JSON.stringify(cuerpo) : undefined });
/** El nombre del canal sin la decoración («【🎧】cypher intermedio» → «cypher intermedio»). Pura. */
export const limpio = (n) => String(n || 'sala').replace(/^[^\p{L}\p{N}]+/u, '').trim() || 'sala';

/**
 * 🔢 El orden nuevo: los que siguen, en el orden que tenían; los que llegaron, al final, por hora de llegada. Y el turno sigue
 * con la misma persona si todavía está (si se fue, le toca al que estaba después). Pura.
 */
export function reordenar(antes, turno, gente) {
  const hay = new Set(gente.map((g) => String(g.q)));
  const quedan = (antes || []).filter((q) => hay.has(String(q)));
  const nuevos = gente.slice().sort((a, b) => Number(a.t) - Number(b.t)).map((g) => String(g.q)).filter((q) => !quedan.includes(q));
  const orden = quedan.concat(nuevos);
  let t = 0;
  const actual = (antes || [])[turno];
  if (actual && orden.includes(actual)) t = orden.indexOf(actual);
  else {
    // el que tenía el turno se fue: el siguiente de los de antes que siga acá
    for (let k = 1; k <= (antes || []).length; k++) {
      const x = antes[(turno + k) % antes.length];
      if (orden.includes(x)) { t = orden.indexOf(x); break; }
    }
  }
  return { orden, turno: orden.length ? Math.min(t, orden.length - 1) : 0 };
}

/** 🎛️ El panel de una sala (V2). `s`: la fila (`orden` y `nombres` ya leídos). Pura. */
export function panelMsg(s) {
  const orden = s.orden || [];
  const nom = (q) => esc((s.nombres || {})[q] || 'alguien');
  const dentro = [V.T('## 🎤 ' + esc(limpio(s.nombre)) + '\n-# ' + (s.limite ? '👥 Hasta ' + s.limite + ' en la sala' : '👥 Sin límite') + ' · ' + (s.orden || []).length + ' adentro')];
  if (!orden.length) {
    dentro.push(V.T('-# Nadie en la sala. Entra y arranca el cypher: el primero que entra es el 👑 líder.'));
  } else {
    const t = Math.min(Number(s.turno) || 0, orden.length - 1);
    const sig = orden.length > 1 ? orden[(t + 1) % orden.length] : '';
    dentro.push(V.T('### 🎙️ Le toca a **' + nom(orden[t]) + '**' + (sig ? '\n-# Después: ' + nom(sig) : '')));
    dentro.push(V.sep());
    dentro.push(V.T(orden.slice(0, 20).map((q, k) => (k === t ? '▶️ ' : '') + '**' + (k + 1) + '.** ' + (k === 0 ? '👑 ' : '') + nom(q)).join('\n')
      + (orden.length > 20 ? '\n-# y ' + (orden.length - 20) + ' más' : '')));
    dentro.push(V.T('-# 👑 El líder (el primero que entró) elige el límite y mezcla los turnos. Si alguien molesta, voten: con la mayoría sale '
      + BAN_MIN + ' minutos de la sala.'));
  }
  if (BANNERS['sala-cypher']) dentro.push(V.galeria({ media: { url: BANNERS['sala-cypher'] }, description: 'Sala de cypher' }));
  const filas = !orden.length ? [] : [
    [V.boton('Siguiente', 'cyp:sig', 1, { emoji: { name: '⏭️' } }), V.boton('Aleatorio', 'cyp:mez', 2, { emoji: { name: '🔀' } }),
      V.boton('Saltar mi turno', 'cyp:sal', 2, { emoji: { name: '✋' } }), V.boton('Pedir ayuda', 'cyp:ayu', 4, { emoji: { name: '🆘' } })],
    { type: 1, components: [{ type: 3, custom_id: 'cyp:lim', placeholder: '👥 Límite de la sala (el líder)', min_values: 1, max_values: 1,
      options: LIMITES.map((n) => ({ label: n ? 'Hasta ' + n : 'Sin límite', value: String(n), default: Number(s.limite) === n })) }] },
    { type: 1, components: [{ type: 3, custom_id: 'cyp:vot', placeholder: '🗳️ Votar para sacar a…', min_values: 1, max_values: 1,
      options: orden.slice(0, 25).map((q) => ({ label: String((s.nombres || {})[q] || 'alguien').slice(0, 100), value: q })) }] },
  ];
  return V.mensaje({ color: V.COLOR.mag, efimero: false, menciones: { parse: [] }, sinVincular: true, dentro, filas });
}

function leer(o, canal) {
  tablas(o.sql);
  const f = o.sql.exec('SELECT * FROM sala WHERE canal = ?', String(canal)).toArray()[0];
  return f ? Object.assign({}, f, { orden: leerJ(f.orden, []), nombres: leerJ(f.nombres, {}) }) : null;
}
function guardar(o, s, ahora = Date.now()) {
  o.sql.exec('INSERT INTO sala (canal, nombre, msg, orden, nombres, turno, limite, t) VALUES (?, ?, ?, ?, ?, ?, ?, ?) '
    + 'ON CONFLICT(canal) DO UPDATE SET nombre = excluded.nombre, msg = excluded.msg, orden = excluded.orden, nombres = excluded.nombres, '
    + 'turno = excluded.turno, limite = excluded.limite, t = excluded.t', String(s.canal), String(s.nombre || ''), String(s.msg || ''),
  JSON.stringify(s.orden || []), JSON.stringify(s.nombres || {}), Number(s.turno) || 0, Number(s.limite) || 0, ahora);
}

/** ✏️ Pone el panel al día: lo edita, o lo publica si no hay (o si lo borraron). */
async function pintar(o, s) {
  if (!o.env || !o.env.DISCORD_TOKEN) return 0;
  const m = panelMsg(s);
  if (s.msg) {
    const r = await pedir(o, `/channels/${s.canal}/messages/${s.msg}`, 'PATCH', m);
    if (r.status !== 404) return r.status;
  }
  if (!(s.orden || []).length) return 0;            // una sala vacía sin panel no publica uno
  const r = await pedir(o, `/channels/${s.canal}/messages`, 'POST', m);
  const j = r.ok ? await r.json().catch(() => ({})) : {};
  if (j.id) { s.msg = String(j.id); guardar(o, s); }
  return r.status;
}

/**
 * 🔁 `/sala-ciclo`, del grabador: `{c, n, gente: [{q, n, t}]}` (sin bots, con la hora de llegada). Guarda el orden y el turno,
 * borra los votos de los que ya no están y pone el panel al día.
 */
export async function ciclo(o, d, ahora = Date.now()) {
  const c = String((d && d.c) || '');
  if (!SNOW.test(c)) return { error: 'faltan datos' };
  if (!PRENDIDO.si) return { ok: true, apagado: true };
  const gente = (Array.isArray(d.gente) ? d.gente : []).filter((g) => g && SNOW.test(String(g.q))).slice(0, 99);
  const s = leer(o, c) || { canal: c, nombre: '', msg: '', orden: [], nombres: {}, turno: 0, limite: 0 };
  s.nombre = String(d.n || s.nombre || '').slice(0, 100);
  const r = reordenar(s.orden, Number(s.turno) || 0, gente);
  s.orden = r.orden;
  s.turno = r.turno;
  s.nombres = Object.fromEntries(gente.map((g) => [String(g.q), String(g.n || 'alguien').replace(/\s+/g, ' ').slice(0, 40)]));
  if (!s.orden.length) s.limite = s.limite || 0;
  o.sql.exec('DELETE FROM sala_voto WHERE canal = ? AND (contra NOT IN (SELECT value FROM json_each(?)) OR quien NOT IN (SELECT value FROM json_each(?)))',
    c, JSON.stringify(s.orden), JSON.stringify(s.orden));
  guardar(o, s, ahora);
  const st = await pintar(o, s);
  return { ok: true, gente: s.orden.length, panel: st };
}

const esStaff = (roles, dueno) => !!dueno || (roles || []).some((r) => STAFF.includes(String(r)));

/**
 * 🎛️ `/sala-accion`, del Worker: `{accion, canal, quien, roles, valor, dueno}` → `{texto}` para quien tocó (el panel lo edita
 * esto). Acciones: `sig` · `mez` · `sal` · `lim` (valor) · `vot` (valor: a quién) · `ayu`.
 */
export async function accion(o, d, ahora = Date.now()) {
  const s = leer(o, String((d && d.canal) || ''));
  const quien = String((d && d.quien) || '');
  if (!s || !(s.orden || []).length) return { texto: 'Esta sala está vacía: entra al canal de voz y el panel se arma solo.' };
  const staff = esStaff(d.roles, d.dueno);
  const adentro = s.orden.includes(quien);
  const lider = s.orden[0] === quien;
  const nom = (q) => (s.nombres || {})[q] || 'alguien';
  const a = String(d.accion || '');
  if (!adentro && !staff) return { texto: '🎤 Entra al canal de voz para usar el panel de esta sala.' };
  if (a === 'sig') {
    if (!lider && !staff && s.orden[s.turno] !== quien) return { texto: '⏭️ «Siguiente» lo toca el 👑 líder o a quien le toca.' };
    s.turno = (Number(s.turno) + 1) % s.orden.length;
    guardar(o, s, ahora); await pintar(o, s);
    return { texto: '⏭️ Ahora le toca a **' + nom(s.orden[s.turno]) + '**.' };
  }
  if (a === 'mez') {
    if (!lider && !staff) return { texto: '🔀 Mezclar los turnos es del 👑 líder de la sala.' };
    const ord = s.orden.slice();
    for (let k = ord.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [ord[k], ord[j]] = [ord[j], ord[k]]; }
    s.orden = ord; s.turno = 0;
    guardar(o, s, ahora); await pintar(o, s);
    return { texto: '🔀 Turnos mezclados: arranca **' + nom(s.orden[0]) + '**.' };
  }
  if (a === 'sal') {
    if (!adentro) return { texto: 'No estás en la sala.' };
    const era = s.orden[s.turno] === quien;
    const k = s.orden.indexOf(quien);
    s.orden.splice(k, 1); s.orden.push(quien);
    if (k < s.turno) s.turno -= 1;
    if (era) s.turno = s.turno % s.orden.length;
    guardar(o, s, ahora); await pintar(o, s);
    return { texto: '✋ Listo: pasaste al final de la fila.' };
  }
  if (a === 'lim') {
    const n = Number(d.valor);
    if (!LIMITES.includes(n)) return { texto: 'Ese límite no existe.' };
    if (!lider && !staff) return { texto: '👥 El límite lo elige el 👑 líder de la sala.' };
    const r = await pedir(o, `/channels/${s.canal}`, 'PATCH', { user_limit: n });
    if (!r.ok) return { texto: '⚠️ No pude cambiar el límite (' + r.status + ').' };
    s.limite = n; guardar(o, s, ahora); await pintar(o, s);
    return { texto: n ? '👥 La sala queda para ' + n + ' como mucho.' : '👥 La sala queda sin límite.' };
  }
  if (a === 'vot') {
    const contra = String(d.valor || '');
    if (!adentro) return { texto: '🗳️ Para votar tienes que estar en la sala.' };
    if (contra === quien) return { texto: 'No puedes votarte a ti.' };
    if (!s.orden.includes(contra)) return { texto: 'Esa persona ya no está en la sala.' };
    // 🛡️ al staff no se lo saca por votos: sus roles, de Discord (el Worker sólo sabe los de quien toca)
    const mc = await pedir(o, `/guilds/${GUILD}/members/${contra}`).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
    if (esStaff(mc.roles || [], false)) return { texto: '🛡️ Al staff no se lo saca por votos: toca «Pedir ayuda».' };
    o.sql.exec('INSERT OR IGNORE INTO sala_voto (canal, contra, quien, t) VALUES (?, ?, ?, ?)', s.canal, contra, quien, ahora);
    const votos = Number((o.sql.exec('SELECT COUNT(*) AS n FROM sala_voto WHERE canal = ? AND contra = ?', s.canal, contra).toArray()[0] || {}).n) || 0;
    const hace = Math.max(VOTOS_MIN, Math.floor((s.orden.length - 1) / 2) + 1);
    if (votos < hace) return { texto: '🗳️ Tu voto cuenta: **' + votos + ' de ' + hace + '** para sacar a ' + nom(contra) + '.' };
    // la mayoría: afuera por BAN_MIN minutos
    await pedir(o, `/guilds/${GUILD}/members/${contra}`, 'PATCH', { channel_id: null });
    await pedir(o, `/channels/${s.canal}/permissions/${contra}`, 'PUT', { type: 1, allow: '0', deny: String(CONECTAR) });
    o.sql.exec('INSERT OR REPLACE INTO sala_ban (canal, quien, hasta) VALUES (?, ?, ?)', s.canal, contra, ahora + BAN_MIN * 60000);
    o.sql.exec('DELETE FROM sala_voto WHERE canal = ? AND contra = ?', s.canal, contra);
    try {
      await pedir(o, `/channels/${AYUDA}/messages`, 'POST', V.mensaje({ color: V.COLOR.rojo, efimero: false, menciones: { parse: [] }, dentro: [
        V.T('### 🗳️ Salió por votos de una sala\n<@' + contra + '> salió de <#' + s.canal + '> por ' + BAN_MIN + ' minutos: lo votaron '
          + votos + ' de ' + (s.orden.length - 1) + '.')] }));
    } catch (e) { /* sigue */ }
    return { texto: '🗳️ Con tu voto se llegó a la mayoría: ' + nom(contra) + ' sale de la sala ' + BAN_MIN + ' minutos.' };
  }
  if (a === 'ayu') {
    const gente = s.orden.map((q) => '<@' + q + '>').join(' ');
    const r = await pedir(o, `/channels/${AYUDA}/messages`, 'POST', V.mensaje({ color: V.COLOR.amar, efimero: false, menciones: { parse: [] }, dentro: [
      V.T('### 🆘 Piden ayuda en una sala\n<@' + quien + '> en <#' + s.canal + '>\n-# En la sala (' + s.orden.length + '): ' + gente)] }));
    return { texto: r.ok ? '🆘 Listo: le avisé al staff. Alguien va a pasar por la sala.' : '⚠️ No pude avisar: prueba de nuevo.' };
  }
  return { texto: 'Ese botón ya no anda.' };
}

/** ⏰ Desde el vigía (cada 5 min): los que salieron por votos vuelven a poder entrar cuando se cumple su tiempo. */
export async function vuelta(o, ahora = Date.now()) {
  tablas(o.sql);
  let n = 0;
  for (const b of o.sql.exec('SELECT canal, quien FROM sala_ban WHERE hasta <= ?', ahora).toArray()) {
    try { await pedir(o, `/channels/${b.canal}/permissions/${b.quien}`, 'DELETE'); } catch (e) { continue; }
    o.sql.exec('DELETE FROM sala_ban WHERE canal = ? AND quien = ?', b.canal, b.quien);
    n++;
  }
  return n;
}
