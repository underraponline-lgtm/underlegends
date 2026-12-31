// ✍️ LA TABLA DE LA PLUMA Y LAS IMPOESCRITAS (29/11/2026). Dlx, a «A: la tabla de puntos de las dinámicas, como el Writing
// Challenge de FFA; B: impoescritas con el bot de árbitro»: «dale, me gusta, haz las 2 y selecciona automáticamente usuarios
// interesados». Medido antes en los otros servidores (scratchpad/escritas.txt): FFA suma puntos por fecha y publica la tabla;
// Chezztyle juega «impoescritas» 1 contra 1 en vivo, escritas.
//
// LO DECIDIDO, Y POR QUÉ ASÍ:
//   · 📊 LA TABLA DE LA PLUMA (temporada): la dinámica del día da 🥇 5 · 🥈 3 · 🥉 2 y 1 por participar (bot/dinamicas.js
//     `cerrar()` llama a `sumar()`); una impoescrita, 3 al que gana y 1 al que pierde (empate, 2 cada uno). Un mensaje en
//     🎯˚┊dinamicas-y-retos que se EDITA (nunca uno nuevo), fijado, con los dos botones de la cola.
//   · ✍️ LAS IMPOESCRITAS, SIN LEER EL CHAT: cada turno se escribe en un formulario («✍️ Escribir mi turno»), así llega al
//     instante por la interacción firmada y el bot no tiene que espiar mensajes. 2 rondas, 4 barras, `TURNO_MS` por turno;
//     si se pasa el tiempo, pierde el turno. Después, `VOTO_MS` de votación con dos botones (uno por persona; los que
//     batallan no votan). Gana el de más votos; empate, empate.
//   · 🤝 «SELECCIONA AUTOMÁTICAMENTE A LOS INTERESADOS»: «✍️ Busco escrita» te pone en la cola y el bot junta solo a los dos
//     de ELO más parecido (si no hay ELO, los que esperan hace más). Si alguien espera solo `AVISO_MS`, el bot les avisa a
//     los que escriben seguido (los que sumaron en la tabla en 14 días) por su campana y su hilo 📬 —a lo sumo `AVISOS`
//     por espera y uno por persona por día—: «alguien busca una escrita».
//   · EL PREMIO: el que gana, un Dragón Drop (`dropDar`, una vez por batalla) y los dos, la XP del Pase (`paseActividad`).
//   · ⏸️ APAGADO HASTA LOS 3.000 (Dlx, 28/11: «hasta que tengamos 3k miembros, que es cuando abriremos todo»): `on`.
//   · ⚠️ Nunca DM. Las menciones que suenan van AFUERA del recuadro. Nada de lo escrito se guarda en el estado: sólo ids.
import * as V from './vista.js';

export const CANAL = '1366968782416904202';              // 🎯˚┊dinamicas-y-retos
export const GUILD = '841017460341604382';
export const ESTADO = 'escritas_dc';                      // `{on, tabla: msg, n}`
export const TURNO_MS = 3 * 60 * 1000;
export const VOTO_MS = 10 * 60 * 1000;
export const RONDAS = 2;
export const COLA_MS = 45 * 60 * 1000;                    // una anotación en la cola dura esto
export const AVISO_MS = 10 * 60 * 1000;                   // solo en la cola este tiempo → se avisa a los interesados
export const AVISOS = 5;
export const MAX_VIVAS = 3;
export const MAX_LETRAS = 600;
export const PTS = { oro: 5, plata: 3, bronce: 2, part: 1, gana: 3, pierde: 1, empate: 2 };
const SNOW = /^\d{15,22}$/;
const DIA = 24 * 3600 * 1000;
const fila = (o, q, ...p) => o.sql.exec(q, ...p).toArray()[0] || null;
const UA = 'DiscordBot (https://underlegends.pages.dev, 1)';
const esc = (s) => String(s == null ? '' : s).replace(/<(@[!&]?|#)\d{15,22}>/g, '').replace(/@(everyone|here)/gi, '@​$1')
  .replace(/\r/g, '').replace(/([\\*_~|`>#])/g, '\\$1').trim();

export function tablas(sql) {
  sql.exec('CREATE TABLE IF NOT EXISTS pluma (quien TEXT NOT NULL, temp TEXT NOT NULL, pts INTEGER NOT NULL DEFAULT 0, oros INTEGER NOT NULL DEFAULT 0, '
    + 'part INTEGER NOT NULL DEFAULT 0, ult INTEGER NOT NULL DEFAULT 0, aviso INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (quien, temp))');
  sql.exec('CREATE TABLE IF NOT EXISTS escrita_cola (quien TEXT PRIMARY KEY, nombre TEXT, elo INTEGER, t INTEGER NOT NULL, avisos INTEGER NOT NULL DEFAULT 0)');
  sql.exec('CREATE TABLE IF NOT EXISTS escrita (id INTEGER PRIMARY KEY AUTOINCREMENT, a TEXT NOT NULL, b TEXT NOT NULL, na TEXT, nb TEXT, hilo TEXT, '
    + "fase TEXT NOT NULL, turno INTEGER NOT NULL DEFAULT 0, hasta INTEGER, msg TEXT, votos TEXT, ganador TEXT, t INTEGER NOT NULL)");
}
export const TABLAS_QUIEN = ['pluma', 'escrita_cola'];
const tempDe = (o) => { try { const P = o.paseDatos(); return P && P.cfg && P.cfg.temp ? String(P.cfg.temp) : 't1'; } catch (e) { return 't1'; } };
const pedirDc = (o, ruta, metodo = 'GET', cuerpo) => fetch('https://discord.com/api/v10' + ruta, { method: metodo,
  headers: { Authorization: 'Bot ' + o.env.DISCORD_TOKEN, 'User-Agent': UA, 'Content-Type': 'application/json' },
  body: cuerpo ? JSON.stringify(cuerpo) : undefined });
const jsonDe = async (r) => (r && r.ok ? r.json().catch(() => ({})) : {});
export const estadoDe = (o) => Object.assign({ on: false, canal: CANAL, tabla: '' }, o.leer(ESTADO) || {});

// ═══ 📊 LA TABLA DE LA PLUMA ═══════════════════════════════════════════════════════════════════════════════════════
/** Suma puntos de la temporada: `[{quien, pts, oro?}]` (el ciclo de la dinámica o una impoescrita). */
export function sumar(o, lista, ahora = Date.now()) {
  const temp = tempDe(o);
  let n = 0;
  for (const x of lista || []) {
    if (!x || !SNOW.test(String(x.quien)) || !(x.pts > 0)) continue;
    o.sql.exec('INSERT INTO pluma (quien, temp, pts, oros, part, ult) VALUES (?, ?, ?, ?, 1, ?) ON CONFLICT(quien, temp) DO UPDATE SET '
      + 'pts = pts + excluded.pts, oros = oros + excluded.oros, part = part + 1, ult = excluded.ult', String(x.quien), temp, Number(x.pts), x.oro ? 1 : 0, ahora);
    n++;
  }
  return n;
}
/** Los puntos de la dinámica del día: `podio` como lo deja `contar()` de bot/dinamicas.js (ordenado, con `n` 🔥). Pura. */
export function puntosDinamica(podio) {
  const xs = (podio || []).filter((p) => p && SNOW.test(String(p.autor)));
  return xs.map((p, i) => ({ quien: String(p.autor), oro: i === 0 && p.n > 0,
    pts: p.n > 0 && i === 0 ? PTS.oro : p.n > 0 && i === 1 ? PTS.plata : p.n > 0 && i === 2 ? PTS.bronce : PTS.part }));
}
export function top(o, n = 15) {
  return o.sql.exec('SELECT quien, pts, oros, part FROM pluma WHERE temp = ? ORDER BY pts DESC, oros DESC, ult ASC LIMIT ?', tempDe(o), n).toArray();
}
/** El mensaje de la tabla (se edita): los que más puntos llevan y los botones de la cola. Pura. */
export function tablaMsg(xs, cola = 0) {
  const med = ['🥇', '🥈', '🥉'];
  const ls = xs.map((x, i) => (med[i] || (i + 1) + '.') + ' <@' + x.quien + '> · **' + x.pts + '** pts' + (x.oros ? ' · ' + x.oros + ' 🏆' : ''));
  return { flags: V.V2, allowed_mentions: { parse: [] }, components: [
    V.caja(V.COLOR.mag, [V.T('## ✍️ La tabla de la pluma\nLa dinámica del día da 🥇 ' + PTS.oro + ' · 🥈 ' + PTS.plata + ' · 🥉 ' + PTS.bronce
      + ' y ' + PTS.part + ' por participar. Una impoescrita, ' + PTS.gana + ' al que gana y ' + PTS.pierde + ' al que pierde.'),
    V.sep(), V.T(ls.join('\n') || 'Todavía nadie sumó esta temporada: la primera dinámica es tuya.'),
    V.T('-# ✍️ **Impoescritas:** batallas escritas 1 contra 1, en vivo. Toca «Busco escrita» y el bot te junta con alguien de tu nivel.'
      + (cola ? ' Ahora hay **' + cola + '** esperando.' : ''))]),
    V.fila(V.boton('Busco escrita', 'ecr:busco', 3, { emoji: { name: '✍️' } }), V.boton('Salir de la cola', 'ecr:salir', 2, { emoji: { name: '🚪' } })),
  ] };
}
export async function editarTabla(o) {
  const st = estadoDe(o);
  // la tabla vive mientras esté prendida cualquiera de las dos: las impoescritas o la dinámica del día
  const din = (o.leer('dinamica_dc') || {}).on;
  if ((!st.on && !din) || !o.env || !o.env.DISCORD_TOKEN) return false;
  const cola = Number((fila(o, 'SELECT COUNT(*) AS n FROM escrita_cola') || {}).n || 0);
  const m = tablaMsg(top(o), cola);
  if (st.tabla) {
    const r = await pedirDc(o, `/channels/${st.canal}/messages/${st.tabla}`, 'PATCH', m);
    if (r && r.ok) return true;
  }
  const j = await jsonDe(await pedirDc(o, `/channels/${st.canal}/messages`, 'POST', m));
  if (!j.id) return false;
  await pedirDc(o, `/channels/${st.canal}/pins/${j.id}`, 'PUT');
  o.guardar(ESTADO, Object.assign(estadoDe(o), { tabla: String(j.id) }));
  return true;
}

// ═══ 🤝 LA COLA ═══════════════════════════════════════════════════════════════════════════════════════════════════════
/** `/escrita-cola`: `{quien, nombre, elo, accion: 'busco' | 'salir'}` → `{estado}` */
export function cola(o, d, ahora = Date.now()) {
  const st = estadoDe(o);
  const quien = String(d.quien || '');
  if (!SNOW.test(quien)) return { error: 'faltan datos' };
  if (!st.on) return { estado: 'apagado' };
  if (d.accion === 'salir') {
    const ya = fila(o, 'SELECT 1 AS x FROM escrita_cola WHERE quien = ?', quien);
    o.sql.exec('DELETE FROM escrita_cola WHERE quien = ?', quien);
    return { estado: ya ? 'fuera' : 'no_estaba' };
  }
  const viva = fila(o, "SELECT id, hilo FROM escrita WHERE (a = ? OR b = ?) AND fase IN ('turno', 'voto')", quien, quien);
  if (viva) return { estado: 'batallando', hilo: viva.hilo };
  o.sql.exec('INSERT INTO escrita_cola (quien, nombre, elo, t) VALUES (?, ?, ?, ?) ON CONFLICT(quien) DO UPDATE SET t = excluded.t',
    quien, String(d.nombre || '').slice(0, 60), Number(d.elo) || null, ahora);
  const n = Number((fila(o, 'SELECT COUNT(*) AS n FROM escrita_cola') || {}).n || 0);
  return { estado: 'en_cola', n };
}
/** El par que toca: los dos de ELO más parecido (sin ELO, cuenta como el promedio), o los que esperan hace más. Pura. */
export function elegirPar(xs) {
  if (!xs || xs.length < 2) return null;
  const conElo = xs.map((x) => Object.assign({}, x, { e: Number(x.elo) || 0 }));
  const prom = conElo.filter((x) => x.e).reduce((a, x, _, arr) => a + x.e / arr.length, 0) || 1000;
  for (const x of conElo) if (!x.e) x.e = prom;
  const primero = conElo.slice().sort((a, b) => a.t - b.t)[0];   // el que espera hace más SIEMPRE juega
  const otro = conElo.filter((x) => x.quien !== primero.quien).sort((a, b) => Math.abs(a.e - primero.e) - Math.abs(b.e - primero.e) || a.t - b.t)[0];
  return [primero, otro];
}

// ═══ ✍️ LA BATALLA ═══════════════════════════════════════════════════════════════════════════════════════════════════
const nombreDe = (e, x) => (x === e.a ? e.na : e.nb) || 'alguien';
/** De quién es el turno `k` (0..3): empieza `a`, después alternan. Pura. */
export const deQuien = (e, k) => (k % 2 === 0 ? e.a : e.b);
export function turnoMsg(e, k) {
  const q = deQuien(e, k);
  return { flags: V.V2, allowed_mentions: { users: [q] }, components: [V.T('<@' + q + '>'),
    V.caja(V.COLOR.amar, [V.T('### ✍️ Ronda ' + (Math.floor(k / 2) + 1) + ' de ' + RONDAS + ' · te toca\nCuatro barras. Tienes **'
      + Math.round(TURNO_MS / 60000) + ' minutos**: si se pasa el tiempo, pierdes este turno.' + (k > 0 ? ' Contéstale a lo de arriba.' : ''))]),
    V.fila(V.boton('Escribir mi turno', 'ecr:t:' + e.id + ':' + k, 1, { emoji: { name: '✍️' } }))] };
}
export function versoMsg(e, k, texto) {
  const q = deQuien(e, k);
  return { flags: V.V2, allowed_mentions: { parse: [] }, components: [V.caja(q === e.a ? V.COLOR.mag : V.COLOR.verde, [
    V.T('**' + esc(nombreDe(e, q)) + '** · ronda ' + (Math.floor(k / 2) + 1) + '\n' + esc(texto).split('\n').map((l) => '> ' + l).join('\n'))])] };
}
export function votoMsg(e, votos = {}, cerrado = false) {
  const n = (x) => Object.values(votos).filter((v) => v === x).length;
  return { flags: V.V2, allowed_mentions: { parse: [] }, components: [
    V.caja(V.COLOR.mag, [V.T('### 🔥 ¿Quién ganó la escrita?\n**' + esc(e.na) + '** vs **' + esc(e.nb) + '**'
      + (cerrado ? '\nVotos: ' + n('a') + ' · ' + n('b') : '\nUn voto por persona; los que batallan no votan. Cierra en ' + Math.round(VOTO_MS / 60000) + ' minutos.'))]),
  ].concat(cerrado ? [] : [V.fila(V.boton(String(e.na || 'A').slice(0, 70), 'ecr:v:' + e.id + ':a', 2, { emoji: { name: '🔥' } }),
    V.boton(String(e.nb || 'B').slice(0, 70), 'ecr:v:' + e.id + ':b', 2, { emoji: { name: '🔥' } }))]) };
}
export function finMsg(e, g) {
  const txt = !g ? '🤝 **Empate.** Los dos se llevan ' + PTS.empate + ' puntos en la tabla de la pluma.'
    : '🏆 **' + esc(nombreDe(e, g)) + '** gana la escrita: +' + PTS.gana + ' en la tabla de la pluma y un Dragón Drop.';
  return { flags: V.V2, allowed_mentions: g ? { users: [g] } : { parse: [] }, components: (g ? [V.T('<@' + g + '> 🏆')] : []).concat([
    V.caja(V.COLOR.verde, [V.T('### ✍️ Terminó la escrita\n' + txt + '\n-# ¿Otra? «Busco escrita» en la tabla de la pluma.')])]) };
}
const una = (o, id) => fila(o, 'SELECT * FROM escrita WHERE id = ?', Number(id));

/** Arma una batalla con dos de la cola: el hilo público, los dos adentro y el primer turno */
async function armar(o, par, ahora) {
  const st = estadoDe(o);
  const [x, y] = Math.random() < 0.5 ? par : [par[1], par[0]];
  o.sql.exec('DELETE FROM escrita_cola WHERE quien IN (?, ?)', x.quien, y.quien);
  o.sql.exec("INSERT INTO escrita (a, b, na, nb, fase, turno, hasta, t) VALUES (?, ?, ?, ?, 'turno', 0, ?, ?)", x.quien, y.quien,
    x.nombre || '', y.nombre || '', ahora + TURNO_MS, ahora);
  const id = Number((fila(o, 'SELECT last_insert_rowid() AS id') || {}).id || 0);
  const h = await jsonDe(await pedirDc(o, `/channels/${st.canal}/threads`, 'POST', { name: ('✍️ ' + (x.nombre || 'A') + ' vs ' + (y.nombre || 'B')).slice(0, 90),
    type: 11, auto_archive_duration: 1440 }));
  if (!h.id) { o.sql.exec("UPDATE escrita SET fase = 'caida' WHERE id = ?", id); return null; }
  o.sql.exec('UPDATE escrita SET hilo = ? WHERE id = ?', String(h.id), id);
  for (const q of [x.quien, y.quien]) await pedirDc(o, `/channels/${h.id}/thread-members/${q}`, 'PUT');
  const e = una(o, id);
  await pedirDc(o, `/channels/${h.id}/messages`, 'POST', { flags: V.V2, allowed_mentions: { users: [x.quien, y.quien] }, components: [
    V.T('<@' + x.quien + '> vs <@' + y.quien + '>'),
    V.caja(V.COLOR.mag, [V.T('### ✍️ Impoescrita\n' + RONDAS + ' rondas, 4 barras por turno, ' + Math.round(TURNO_MS / 60000) + ' minutos cada uno. '
      + 'Después vota la gente. Respeto: es una batalla, no una pelea.')])] });
  await pedirDc(o, `/channels/${h.id}/messages`, 'POST', turnoMsg(e, 0));
  return id;
}
/** `/escrita-turno`: `{quien, id, k, texto}` → publica el verso y pasa el turno (o abre la votación) */
export async function turno(o, d, ahora = Date.now()) {
  const e = una(o, d.id);
  if (!e || e.fase !== 'turno') return { txt: 'Esa escrita ya terminó.' };
  const k = Number(d.k);
  if (k !== e.turno || deQuien(e, k) !== String(d.quien || '')) return { txt: 'No es tu turno.' };
  if (ahora > Number(e.hasta)) return { txt: '⏱️ Se pasó el tiempo de este turno.' };
  const texto = String(d.texto || '').trim().slice(0, MAX_LETRAS);
  if (texto.replace(/\s/g, '').length < 12) return { txt: 'Escribe tus barras: muy corto para contar.' };
  await pedirDc(o, `/channels/${e.hilo}/messages`, 'POST', versoMsg(e, k, texto));
  await siguiente(o, e, ahora);
  return { txt: '✍️ ¡Listo! Tus barras ya están en la escrita.' };
}
async function siguiente(o, e, ahora) {
  const k = e.turno + 1;
  if (k < RONDAS * 2) {
    o.sql.exec('UPDATE escrita SET turno = ?, hasta = ? WHERE id = ?', k, ahora + TURNO_MS, e.id);
    await pedirDc(o, `/channels/${e.hilo}/messages`, 'POST', turnoMsg(una(o, e.id), k));
    return;
  }
  const j = await jsonDe(await pedirDc(o, `/channels/${e.hilo}/messages`, 'POST', votoMsg(e)));
  o.sql.exec("UPDATE escrita SET fase = 'voto', hasta = ?, msg = ?, votos = '{}' WHERE id = ?", ahora + VOTO_MS, String(j.id || ''), e.id);
}
/** `/escrita-voto`: `{quien, id, lado}` → un voto por persona (los que batallan, no) */
export function votar(o, d) {
  const e = una(o, d.id);
  if (!e || e.fase !== 'voto') return { txt: 'La votación ya cerró.' };
  const q = String(d.quien || '');
  if (q === e.a || q === e.b) return { txt: 'Los que batallan no votan.' };
  if (!['a', 'b'].includes(d.lado)) return { txt: 'No pude leer tu voto.' };
  let vs = {};
  try { vs = JSON.parse(e.votos || '{}'); } catch (x) { vs = {}; }
  const ya = vs[q];
  vs[q] = d.lado;
  o.sql.exec('UPDATE escrita SET votos = ? WHERE id = ?', JSON.stringify(vs), e.id);
  return { txt: (ya ? 'Cambiaste tu voto: ' : '🔥 Votaste por ') + (d.lado === 'a' ? e.na : e.nb) + '.' };
}
async function cerrarVoto(o, e, ahora) {
  let vs = {};
  try { vs = JSON.parse(e.votos || '{}'); } catch (x) { vs = {}; }
  const na = Object.values(vs).filter((v) => v === 'a').length, nb = Object.values(vs).filter((v) => v === 'b').length;
  const g = na > nb ? e.a : nb > na ? e.b : '';
  o.sql.exec("UPDATE escrita SET fase = 'fin', ganador = ? WHERE id = ?", g, e.id);
  sumar(o, g ? [{ quien: g, pts: PTS.gana, oro: true }, { quien: g === e.a ? e.b : e.a, pts: PTS.pierde }]
    : [{ quien: e.a, pts: PTS.empate }, { quien: e.b, pts: PTS.empate }], ahora);
  if (g) { try { o.dropDar(g, 'escrita:' + e.id, 0, ahora); } catch (x) { /* el resto igual */ } }
  for (const q of [e.a, e.b]) { try { if (o.paseActividad) o.paseActividad(q, 'act:escrita:' + e.id, ahora); } catch (x) { /* sigue */ } }
  if (e.msg) await pedirDc(o, `/channels/${e.hilo}/messages/${e.msg}`, 'PATCH', votoMsg(e, vs, true));
  await pedirDc(o, `/channels/${e.hilo}/messages`, 'POST', finMsg(e, g));
  await pedirDc(o, `/channels/${e.hilo}`, 'PATCH', { locked: true, archived: true });
  return g;
}

// ═══ 🔁 LA VUELTA (cada minuto, con los juegos de ULAYA) ═══════════════════════════════════════════════════════════
export async function vuelta(o, ahora = Date.now()) {
  const st = estadoDe(o);
  if (!st.on) return { ok: true, apagado: true };
  if (!o.env || !o.env.DISCORD_TOKEN) return { ok: false };
  const out = { armadas: 0, turnos: 0, cerradas: 0, avisos: 0 };
  o.sql.exec('DELETE FROM escrita_cola WHERE t < ?', ahora - COLA_MS);
  // los turnos vencidos y las votaciones que cierran
  for (const e of o.sql.exec("SELECT * FROM escrita WHERE fase IN ('turno', 'voto') AND hasta < ?", ahora).toArray()) {
    if (e.fase === 'turno') {
      await pedirDc(o, `/channels/${e.hilo}/messages`, 'POST', { flags: V.V2, allowed_mentions: { parse: [] },
        components: [V.T('⏱️ **' + esc(nombreDe(e, deQuien(e, e.turno))) + '** no llegó a tiempo: pierde este turno.')] });
      await siguiente(o, e, ahora);
      out.turnos++;
    } else { await cerrarVoto(o, e, ahora); out.cerradas++; }
  }
  // armar con los de la cola
  let vivas = Number((fila(o, "SELECT COUNT(*) AS n FROM escrita WHERE fase IN ('turno', 'voto')") || {}).n || 0);
  while (vivas < MAX_VIVAS) {
    const par = elegirPar(o.sql.exec('SELECT quien, nombre, elo, t FROM escrita_cola').toArray());
    if (!par) break;
    if (await armar(o, par, ahora)) { out.armadas++; vivas++; } else break;
  }
  // 🤝 alguien espera solo: los que escriben seguido se enteran (campana + hilo 📬), con tope
  const solo = o.sql.exec('SELECT quien, nombre, t, avisos FROM escrita_cola').toArray();
  if (solo.length === 1 && ahora - solo[0].t > AVISO_MS && solo[0].avisos < AVISOS && o.aBandeja) {
    const temp = tempDe(o);
    const cands = o.sql.exec('SELECT quien FROM pluma WHERE temp = ? AND ult > ? AND aviso < ? AND quien <> ? ORDER BY ult DESC LIMIT ?', temp,
      ahora - 14 * DIA, ahora - DIA, solo[0].quien, AVISOS - solo[0].avisos).toArray();
    for (const c of cands) {
      o.aBandeja(c.quien, 'ecr-busca:' + Math.floor(ahora / DIA), 'escrita', '✍️ Alguien busca una impoescrita',
        (solo[0].nombre || 'Alguien') + ' quiere batirse escribiendo. Toca «Busco escrita» en la tabla de la pluma y el bot los junta.', '', '', ahora);
      o.sql.exec('UPDATE pluma SET aviso = ? WHERE quien = ? AND temp = ?', ahora, c.quien, temp);
      out.avisos++;
    }
    o.sql.exec('UPDATE escrita_cola SET avisos = avisos + ? WHERE quien = ?', cands.length, solo[0].quien);
  }
  if (out.armadas || out.cerradas) await editarTabla(o);
  return Object.assign({ ok: true }, out);
}

/** Las rutas del objeto (Worker y ciclo) */
export async function rutaObjeto(o, ruta, d, ahora = Date.now()) {
  if (ruta === '/escrita-cola') { const r = cola(o, d, ahora); if (r.estado === 'en_cola' || r.estado === 'fuera') await editarTabla(o); return r; }
  if (ruta === '/escrita-turno') return turno(o, d, ahora);
  if (ruta === '/escrita-ver') { const e = una(o, d.id); return e ? { ok: true, fase: e.fase, turno: e.turno, de: deQuien(e, e.turno), hasta: e.hasta } : { error: 'no está' }; }
  if (ruta === '/escrita-voto') return votar(o, d);
  if (ruta === '/escrita-vuelta') return vuelta(o, ahora);
  if (ruta === '/escritas') {
    const st = estadoDe(o);
    if (d.accion === 'prender') { o.guardar(ESTADO, Object.assign(st, { on: true })); await editarTabla(o); }
    if (d.accion === 'apagar') o.guardar(ESTADO, Object.assign(st, { on: false }));
    if (d.accion === 'tabla') await editarTabla(o);
    const s2 = estadoDe(o);
    return { ok: true, on: s2.on, tabla: s2.tabla, cola: Number((fila(o, 'SELECT COUNT(*) AS n FROM escrita_cola') || {}).n || 0),
      vivas: Number((fila(o, "SELECT COUNT(*) AS n FROM escrita WHERE fase IN ('turno', 'voto')") || {}).n || 0), top: top(o, 5).length };
  }
  return null;
}
export function olvidar(o, quien) {
  o.sql.exec('DELETE FROM pluma WHERE quien = ?', String(quien));
  o.sql.exec('DELETE FROM escrita_cola WHERE quien = ?', String(quien));
  // ✍️ y sus batallas (31/12/2026: no estaban): la que está abierta se cae, y en todas sale su ID, su nombre y su voto
  const q = String(quien);
  o.sql.exec("UPDATE escrita SET fase = 'caida' WHERE (a = ? OR b = ?) AND fase IN ('turno', 'voto')", q, q);
  o.sql.exec("UPDATE escrita SET a = '', na = '' WHERE a = ?", q);
  o.sql.exec("UPDATE escrita SET b = '', nb = '' WHERE b = ?", q);
  o.sql.exec("UPDATE escrita SET ganador = '' WHERE ganador = ?", q);
  for (const e of o.sql.exec('SELECT id, votos FROM escrita WHERE instr(votos, ?) > 0', q).toArray()) {
    let vs = {};
    try { vs = JSON.parse(e.votos || '{}'); } catch (x) { vs = {}; }
    delete vs[q];
    o.sql.exec('UPDATE escrita SET votos = ? WHERE id = ?', JSON.stringify(vs), e.id);
  }
}

// ═══ ⚡ EN EL WORKER ═══════════════════════════════════════════════════════════════════════════════════════════════
const alObjeto = (env, ruta, cuerpo) => env.AVISOS.get(env.AVISOS.idFromName('liga')).fetch('https://avisos/' + ruta, {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo || {}),
}).then((r) => r.json()).catch(() => ({ error: 'red' }));
const responder = (tipo, data) => new Response(JSON.stringify({ type: tipo, data }), { headers: { 'content-type': 'application/json' } });
/** ⏳ Lo que tarda (el objeto le habla a Discord): «pensando…» sólo para él, y en el fondo se edita con la respuesta */
function enElFondo(i, ctx, hacer) {
  const p = (async () => {
    let txt = 'No pude: prueba de nuevo en un rato.';
    try { txt = await hacer(); } catch (e) { /* el texto de siempre */ }
    await fetch('https://discord.com/api/v10/webhooks/' + i.application_id + '/' + i.token + '/messages/@original', { method: 'PATCH',
      headers: { 'content-type': 'application/json' }, body: JSON.stringify(V.avisoMsg(txt)) }).catch(() => {});
  })();
  if (ctx && ctx.waitUntil) ctx.waitUntil(p);
  return responder(5, { flags: V.EFIMERO });
}
const idDe = (i) => String((i.member && i.member.user && i.member.user.id) || (i.user && i.user.id) || '');
const nombreI = (i) => { const m = i.member || {}, u = m.user || i.user || {}; return String(m.nick || u.global_name || u.username || '').slice(0, 60); };
/** Lo que contesta la cola. Pura. */
export function colaTxt(r) {
  const x = r || {};
  if (x.estado === 'apagado') return 'Las impoescritas todavía no arrancan: abren con todo lo demás.';
  if (x.estado === 'batallando') return 'Ya estás en una escrita' + (x.hilo ? ': <#' + x.hilo + '>' : '') + '.';
  if (x.estado === 'en_cola') return '✍️ Estás en la cola' + (x.n > 1 ? ' (' + x.n + ' esperando): el bot los junta en menos de un minuto.' : '. Apenas alguien más toque «Busco escrita», el bot los junta. Te aviso en el hilo.');
  if (x.estado === 'fuera') return 'Saliste de la cola.';
  if (x.estado === 'no_estaba') return 'No estabas en la cola.';
  return 'No pude: prueba de nuevo en un rato.';
}
/** `ecr:busco`, `ecr:salir`, `ecr:t:<id>:<k>` (abre el formulario si es tu turno), `ecr:v:<id>:<a|b>`. `elo(id)` → número o null */
export async function componente(i, env, ctx, H = {}) {
  const p = String((i.data && i.data.custom_id) || '').split(':');
  const yo = idDe(i);
  if (p[1] === 'busco' || p[1] === 'salir') {
    return enElFondo(i, ctx, async () => {
      let elo = null;
      try { elo = p[1] === 'busco' && H.elo ? await H.elo(yo) : null; } catch (e) { elo = null; }
      return colaTxt(await alObjeto(env, 'escrita-cola', { quien: yo, nombre: nombreI(i), elo, accion: p[1] }));
    });
  }
  if (p[1] === 't') {
    const e = await alObjeto(env, 'escrita-ver', { id: Number(p[2]) });
    if (!e || e.error || e.fase !== 'turno' || String(e.turno) !== p[3]) return responder(4, V.avisoMsg('Ese turno ya pasó.'));
    if (e.de !== yo) return responder(4, V.avisoMsg('No es tu turno: espera el tuyo.'));
    return responder(9, { custom_id: 'ecr:m:' + p[2] + ':' + p[3], title: '✍️ Tu turno', components: [{ type: 18, label: 'Tus cuatro barras',
      description: 'Se publica con tu nombre en la escrita', component: { type: 4, custom_id: 'barras', style: 2, required: true, min_length: 12,
        max_length: MAX_LETRAS, placeholder: 'Una barra por renglón' } }] });
  }
  if (p[1] === 'v') return responder(4, V.avisoMsg((await alObjeto(env, 'escrita-voto', { quien: yo, id: Number(p[2]), lado: p[3] })).txt || 'No pude.'));
  return responder(4, V.avisoMsg('Ese botón ya no está.'));
}
/** El formulario del turno (`ecr:m:<id>:<k>`) */
export async function enviarModal(i, env, ctx) {
  const p = String((i.data && i.data.custom_id) || '').split(':');
  let texto = '';
  for (const f of (i.data && i.data.components) || []) {
    const c = f.component || ((f.components || [])[0]);
    if (c && c.custom_id === 'barras') texto = String(c.value || '');
  }
  return enElFondo(i, ctx, async () => ((await alObjeto(env, 'escrita-turno', { quien: idDe(i), id: Number(p[2]), k: Number(p[3]), texto })) || {}).txt
    || 'No pude publicar tus barras.');
}
