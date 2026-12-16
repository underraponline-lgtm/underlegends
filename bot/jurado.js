// ⚖️ EL JURADO EN VIVO (13/12/2026).
//
// Dlx: «ese sistema de puntaje que sea en vivo batalla por batalla, o sea el bot da su opinión de quién gana, una breve
// explicación de por qué, y 3 botones: estoy de acuerdo, desacuerdo, y click aquí para comentar algo y abre un modal».
// Y lo que eligió después de medir: «Antes del ✅ del chat», «Reacción de la llamada» y «Directo en todos».
//
// LAS DOS MITADES. El grabador de Railway (`grabador/`) escucha la llamada y, cuando una batalla parece terminada, manda
// su opinión a `POST /avisos/jurado` (la misma clave que `/avisos/voz-vivo`):
//   {tipo, g, llave?, ronda?, i?, lados: [[ids de cada lado]], elige, conf, por: [reacciones por lado],
//    turnos: [turnos de rap por lado], t_fin, t}
//   · 'pre'   la opinión congelada (beat parado 5 s o los lados callados 10 s): TODAVÍA NO se publica, pero desde acá
//             el «✅ pasa» de esa batalla espera (hasta `JU_RETIENE` desde que se vio la marca en la llave).
//   · 'anula' volvió el rap (réplica): la 'pre' se descarta y el «✅ pasa» deja de esperar.
//   · 'fin'   confirmado (30 s sin rap ni beat, o rapea alguien de otra batalla): se publica ya.
// Esta mitad (el objeto) publica con LO PRIMERO QUE PASE: llega 'fin', o el organizador marca quién pasó en la llave
// teniendo una 'pre' viva → El Jurado primero y DESPUÉS el «✅ pasa» (en la misma vuelta del vigía). Si el «✅ pasa» ya
// salió —o venció la espera—, la opinión NO se publica: se guarda como «tardía», para el Dashboard.
//
// LO QUE NO SE NEGOCIA:
//   · Nunca dice que el organizador se equivocó: «Esta vez no, lo anoto para afinar».
//   · El conteo no se ve hasta el resultado. Los que compiten y el organizador votan, pero quedan marcados y no cuentan.
//   · Votar no da nada: ni XP ni Puntos (cada voto escribe UNA fila: medido 2 leídas, 1 escrita, 0,08 ms).
//   · Los comentarios son PRIVADOS: sólo los ve el Dashboard de Dlx, para afinar el puntaje.
//   · Cada batalla tiene a lo sumo un mensaje de El Jurado (la clave es el lugar de la batalla en su llave, y se pasa a
//     'enviando' ANTES de pedirle a Discord: dos caminos a la vez no publican dos veces).
//   · Sale en los niveles del vivo que ya hablan de cada batalla (Cada batalla · Con datos · A full) y el Dashboard lo
//     apaga por servidor (ajuste `jurado`, `{SV: false}`; sin tocar, prendido).
//
// 🧠 ULAYA APRENDE (Dlx, 13/12/2026: «la idea es que ULAYA eventualmente aprenda a votar por sí misma, que sea como un
// machine learning»). Desde ya, cada opinión puede traer `senales` (TODO lo que el grabador midió de la batalla) y `modelo`
// (con qué opinó: 'formula' o 'v<N>'); se guardan en la fila y, cuando el organizador marca quién pasó, también lo que
// dijo él (`real`) —aunque la opinión no se haya publicado—. Una vez por semana `bot/ulaya_aprende.py` las baja
// (`GET /avisos/jurado-datos`), entrena, y si la versión nueva acierta más en un examen con batallas que no vio, la sube
// (`POST /avisos/jurado-pesos`) y ULAYA la toma sola (`GET /avisos/jurado-pesos`, cada hora). La respuesta correcta es la
// del ORGANIZADOR; los votos de la gente se guardan como segunda opinión y no entrenan.
//
// ⚠️ ESTE MÓDULO NO IMPORTA bot/avisos.js (sería un ciclo): lo que necesita de allá llega en `H` (`JU_H` de avisos.js) y
// el objeto le presta `juContexto()` y `juCanal()`.

export const JU_RETIENE = 90 * 1000;
//: una 'pre' que nunca recibió ni 'fin' ni la marca del organizador se olvida a los diez minutos
export const JU_PRE_VENCE = 10 * 60 * 1000;
//: publicada y sin resultado en la llave: a la media hora se cierra sin editar (como `QG_VENCE`)
export const JU_VENCE = 30 * 60 * 1000;
//: ⏳ lo mínimo que se puede votar: si el resultado ya está en la llave cuando sale El Jurado (la marca llegó antes que el
//: 'fin'), el cierre con el resultado espera hasta dos minutos desde que se publicó, o los botones no servirían de nada
export const JU_VOTA_MIN = 2 * 60 * 1000;
//: ediciones del cierre por vuelta del vigía, y publicaciones del vigía por vuelta
export const JU_TOPE = 4;
export const JU_PUB_TOPE = 3;
//: el comentario: hasta 400 letras, y hasta un día después de la batalla
export const JU_COM_MAX = 400;
export const JU_COM_VENCE = 24 * 60 * 60 * 1000;
//: cuánto se guarda: las opiniones 120 días (para afinar el puntaje), los votos y comentarios 60
export const JU_DIAS = 120;
export const JU_VOTOS_DIAS = 60;
//: el color del recuadro (el dorado de El Jurado) y su cara, que ya está en la página
export const JU_COLOR = 0xE41373;   // el magenta de ULAYA: la opinión es suya (Dlx, 13/12: «la idea es que ULAYA lo haga»)
export const JU_IMG = 'https://underlegends.pages.dev/pj/ulaya.webp';
//: el tono de la opinión según la confianza que manda el grabador (0..1): «me inclino claro por», «para mí pasa» o
//: «está parejo, me inclino por». Con una reacción de diferencia o menos, parejo siempre
export const JU_CLARO = 0.75;
export const JU_PAREJO = 0.6;
//: 🔁 NUNCA ELIGE AL AZAR (Dlx, 15/12/2026: «nunca debería elegir al azar, el bot puede votar réplica si es que ambos
//: están dándose duro y está empatado»). La primera noche real (14/12) dos batallas quedaron 4 a 4 y 6 a 6 y ULAYA eligió
//: igual. Ahora, con los dos de arriba empatados —a lo sumo `JU_EMPATE` de diferencia, y nunca menos de una reacción—:
//:   · si los dos se están dando duro (cada uno con `JU_REPLICA_MIN` reacciones o más y, si se sabe quiénes, de
//:     `JU_REPLICA_GENTE` personas o más), dice «réplica»;
//:   · si no (la llamada casi no reaccionó), NO opina: la fila queda «calla» y no se publica nada.
//: ⚠️ Una «réplica» no cuenta como acierto ni como error (`acerto = 2`): el Dashboard las cuenta aparte.
export const JU_EMPATE = 0.15;
export const JU_REPLICA_MIN = 3;
export const JU_REPLICA_GENTE = 2;
//: 🔁 LA RÉPLICA TAMBIÉN ACIERTA (Dlx, 16/12/2026: «todas», la 4). Se sabe que hubo réplica por dos caminos: la 'anula' del
//: grabador sobre una 'pre' (volvió el rap enseguida) y su 'replica' (volvieron a rapear los mismos hasta 4 min después del
//: 'fin', sin que arrancara otra batalla). Si ULAYA había dicho «réplica» (`rep_dijo`), es un ACIERTO (`acerto = 1`) y el
//: mensaje lo dice; si dijo a alguien, se cierra como siempre, con el que pasó después de la réplica. Una «réplica» que
//: no llegó a verse sigue sin contar (`acerto = 2`): el grabador puede no verla, y eso no es que ULAYA se equivocó.
export const JU_REPLICA_ACIERTO = true;
//: 🧠 las batallas con resultado del organizador son lo que ULAYA aprende: se guardan un año (las otras, `JU_DIAS`)
export const JU_DATOS_DIAS = 365;
//: 🧠 cuánto después de su última novedad se sigue buscando el resultado de una opinión que no se publicó (tardía,
//: apagada, vencida): lo que el organizador marca, lo marca en minutos
export const JU_RES_HORAS = 3;
//: 🧠 las señales de cada lado que manda el grabador (el contrato, `senales.v = 1`) y las que puede usar un modelo: la
//: DIFERENCIA de cada una entre los dos lados, normalizada. `[min, max]` de cada una
export const JU_SENALES = { reac: [0, 1e5], reac_host: [0, 1e5], reac_rival: [0, 1e5], reac_fieles: [0, 1e5], reac_neutros: [0, 1e5],
  rap_s: [0, 86400], turnos: [0, 999], sobre_beat: [0, 1], energia: [-1e6, 1e6] };
export const JU_FEATURES = Object.keys(JU_SENALES);
//: 🧠 cuántas versiones viejas se recuerdan para el Dashboard
export const JU_HIST = 20;
//: las tablas que llevan el Discord ID de alguien (para `olvidar()` y `mudarCuenta()` del objeto)
export const TABLAS_QUIEN = ['jurado_voto', 'jurado_com'];

const DIA = 24 * 60 * 60 * 1000;
const ID_RE = /^\d{5,25}$/;
const conY = (xs) => (xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' y ' + xs[xs.length - 1]);
const js = (s, def) => { try { const v = JSON.parse(s); return v == null ? def : v; } catch (e) { return def; } };

/**
 * Las tres tablas. `jurado` es una fila por batalla (la clave es `codigoDe(llave:ronda:i:ju)`); `vivo = 1` mientras
 * puede pasar algo (pre, enviando, publicada sin cerrar) y el índice es SÓLO de ésas, así la vuelta de cada minuto lee
 * las vivas y no la tabla. Votos y comentarios, uno por persona y batalla, `WITHOUT ROWID` y sin índices de más.
 */
export function juradoTablas(sql) {
  sql.exec("CREATE TABLE IF NOT EXISTS jurado (id TEXT PRIMARY KEY, llave TEXT NOT NULL, bat TEXT NOT NULL, g TEXT NOT NULL, " +
    "sv TEXT NOT NULL DEFAULT '', ronda TEXT NOT NULL, lados TEXT NOT NULL DEFAULT '[]', nombres TEXT NOT NULL DEFAULT '[]', " +
    "ids TEXT NOT NULL DEFAULT '[]', org TEXT NOT NULL DEFAULT '', elige INTEGER NOT NULL DEFAULT 0, conf REAL NOT NULL DEFAULT 0, " +
    "por TEXT NOT NULL DEFAULT '[]', turnos TEXT NOT NULL DEFAULT '[]', t_fin INTEGER NOT NULL DEFAULT 0, estado TEXT NOT NULL, " +
    "vivo INTEGER NOT NULL DEFAULT 1, canal TEXT NOT NULL DEFAULT '', ref TEXT NOT NULL DEFAULT '', msg TEXT NOT NULL DEFAULT '', " +
    "t_pre INTEGER NOT NULL DEFAULT 0, marca INTEGER NOT NULL DEFAULT 0, t_pub INTEGER NOT NULL DEFAULT 0, " +
    "real TEXT NOT NULL DEFAULT '[]', acerto INTEGER NOT NULL DEFAULT -1, si INTEGER NOT NULL DEFAULT 0, no INTEGER NOT NULL DEFAULT 0, " +
    "com INTEGER NOT NULL DEFAULT 0, motivo TEXT NOT NULL DEFAULT '', t_cierre INTEGER NOT NULL DEFAULT 0, t INTEGER NOT NULL) WITHOUT ROWID");
  sql.exec('CREATE INDEX IF NOT EXISTS jurado_vivo ON jurado (llave) WHERE vivo = 1');
  // 🧠 lo que ULAYA aprende (13/12/2026): las señales de la batalla y con qué opinó. ⚠️ LA TABLA YA EXISTE EN PRODUCCIÓN:
  // se agregan las columnas (si ya están, el ALTER falla y no pasa nada), nunca se rehace
  try { sql.exec("ALTER TABLE jurado ADD COLUMN senales TEXT NOT NULL DEFAULT ''"); } catch (e) { /* ya estaba */ }
  try { sql.exec("ALTER TABLE jurado ADD COLUMN modelo TEXT NOT NULL DEFAULT ''"); } catch (e) { /* ya estaba */ }
  // 🔁 ¿hubo réplica de verdad? (`rep`) y ¿ULAYA la había dicho? (`rep_dijo`): ver `JU_REPLICA_ACIERTO`
  try { sql.exec('ALTER TABLE jurado ADD COLUMN rep INTEGER NOT NULL DEFAULT 0'); } catch (e) { /* ya estaba */ }
  try { sql.exec('ALTER TABLE jurado ADD COLUMN rep_dijo INTEGER NOT NULL DEFAULT 0'); } catch (e) { /* ya estaba */ }
  // las que todavía no tienen el resultado del organizador y ya no están vivas: la vuelta las busca por la hora
  sql.exec("CREATE INDEX IF NOT EXISTS jurado_sinres ON jurado (t) WHERE vivo = 0 AND real = '[]'");
  // `marca`: '' cuenta; 'propia' (compite en esa batalla), 'org' (organiza el evento) o 'despues' (votó con el resultado)
  sql.exec("CREATE TABLE IF NOT EXISTS jurado_voto (id TEXT NOT NULL, quien TEXT NOT NULL, v TEXT NOT NULL, " +
    "marca TEXT NOT NULL DEFAULT '', t INTEGER NOT NULL, PRIMARY KEY (id, quien)) WITHOUT ROWID");
  sql.exec("CREATE TABLE IF NOT EXISTS jurado_com (id TEXT NOT NULL, quien TEXT NOT NULL, texto TEXT NOT NULL, " +
    "marca TEXT NOT NULL DEFAULT '', t INTEGER NOT NULL, PRIMARY KEY (id, quien)) WITHOUT ROWID");
}

/** Lo que manda el grabador, limpio; `{error}` si no tiene la forma del contrato. */
export function validar(d) {
  if (!d || typeof d !== 'object') return { error: 'datos' };
  const tipo = String(d.tipo || '');
  if (!['pre', 'anula', 'fin', 'replica'].includes(tipo)) return { error: 'tipo' };
  const g = String(d.g || '');
  if (!ID_RE.test(g)) return { error: 'g' };
  if (!Array.isArray(d.lados) || d.lados.length < 2 || d.lados.length > 5) return { error: 'lados' };
  const lados = d.lados.map((l) => (Array.isArray(l) ? l : [l]).map(String).filter((x) => ID_RE.test(x)).slice(0, 10));
  if (lados.some((l) => !l.length)) return { error: 'lados' };
  const n = lados.length;
  const elige = Number(d.elige);
  if (!['anula', 'replica'].includes(tipo) && !(Number.isInteger(elige) && elige >= 0 && elige < n)) return { error: 'elige' };
  const nums = (xs) => Array.from({ length: n }, (_, j) => Math.max(0, Math.min(999, Math.round(Number((xs || [])[j]) || 0))));
  const conf = Math.max(0, Math.min(1, Number(d.conf) || 0));
  const out = { tipo, g, lados, elige: Number.isInteger(elige) ? elige : -1, conf, por: nums(d.por), turnos: nums(d.turnos),
    t_fin: Math.max(0, Math.round(Number(d.t_fin) || 0)), t: Math.max(0, Math.round(Number(d.t) || 0)) };
  if (d.llave != null && ID_RE.test(String(d.llave))) out.llave = String(d.llave);
  if (d.ronda != null && String(d.ronda).trim()) out.ronda = String(d.ronda).trim().slice(0, 60);
  if (d.i != null && Number.isInteger(Number(d.i)) && Number(d.i) >= 0 && Number(d.i) < 100) out.i = Number(d.i);
  // 🧠 lo que aprende ULAYA: opcionales. Sin ellos (un grabador viejo) todo sigue igual
  const sen = senalesDe(d.senales, n);
  if (sen) out.senales = sen;
  if (d.modelo != null && /^(formula|v\d{1,6})$/.test(String(d.modelo))) out.modelo = String(d.modelo);
  return out;
}

/** Un número del contrato, dentro de `[lo, hi]`, o `null` si no vino (un `null` es «no se sabe», no un cero). */
const numSen = (x, lo, hi) => (x == null || x === '' || !Number.isFinite(Number(x)) ? null
  : Math.max(lo, Math.min(hi, Math.round(Number(x) * 1000) / 1000)));

/**
 * 🧠 LAS SEÑALES DE UNA BATALLA (el contrato con el grabador, `v: 1`), limpias: `{v, dur_s, oyentes, lados: [{reac, reac_host,
 * reac_rival, reac_fieles, reac_neutros, rap_s, turnos, sobre_beat, energia, quienes}]}` con un lado por lado de `lados`.
 * Lo que no vino queda `null`; `quienes` ({idOyente: cuántas}) sólo con IDs de verdad y hasta 60 por lado. `null` si no
 * tiene la forma (y entonces la opinión se guarda sin señales, como hasta hoy).
 */
export function senalesDe(s, n) {
  if (!s || typeof s !== 'object' || !Array.isArray(s.lados) || s.lados.length !== n) return null;
  const lados = s.lados.map((l0) => {
    const l = l0 && typeof l0 === 'object' ? l0 : {};
    const o = {};
    for (const k of JU_FEATURES) o[k] = numSen(l[k], JU_SENALES[k][0], JU_SENALES[k][1]);
    const q = {};
    if (l.quienes && typeof l.quienes === 'object' && !Array.isArray(l.quienes)) {
      for (const [id, c] of Object.entries(l.quienes).slice(0, 200)) {
        if (Object.keys(q).length >= 60) break;
        const v = numSen(c, 0, 999);
        if (ID_RE.test(String(id)) && v != null) q[String(id)] = Math.round(v);
      }
    }
    o.quienes = q;
    return o;
  });
  return { v: Math.max(1, Math.round(Number(s.v) || 1)), dur_s: numSen(s.dur_s, 0, 86400), oyentes: numSen(s.oyentes, 0, 1e4), lados };
}

/**
 * De qué lado de la batalla es cada lado de lo que mandó el grabador: `map[j]` = el lado del pedido que corresponde al
 * lado `j` de la batalla, o `null` si no cuadra. Cada lado con cuentas conocidas tiene que tocar UNO solo del pedido;
 * a lo sumo un lado sin cuentas conocidas se queda con el que sobra (`parcial`), como el «débil» de `batallaVivo()`.
 */
export function emparejar(quiere, idsBat) {
  if (quiere.length !== idsBat.length) return null;
  const map = new Array(idsBat.length).fill(-1);
  const usado = new Set();
  let sinIds = -1;
  for (let j = 0; j < idsBat.length; j++) {
    const ids = (idsBat[j] || []).map(String).filter((x) => ID_RE.test(x));
    if (!ids.length) {
      if (sinIds >= 0) return null;
      sinIds = j;
      continue;
    }
    const toca = quiere.map((s, p) => (ids.some((x) => s.has(x)) ? p : -1)).filter((p) => p >= 0);
    if (toca.length !== 1 || usado.has(toca[0])) return null;
    map[j] = toca[0];
    usado.add(toca[0]);
  }
  if (sinIds >= 0) {
    const resto = quiere.map((_, p) => p).filter((p) => !usado.has(p));
    if (resto.length !== 1 || usado.size === 0) return null;
    map[sinIds] = resto[0];
  }
  return { map, parcial: sinIds >= 0 };
}

const normR = (s) => String(s || '').normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '').toLowerCase();

/**
 * 🔎 LA BATALLA DE LO QUE MANDÓ EL GRABADOR. `llaves`: `[{L, autor}]` de ese servidor, la más nueva primero; `idsDe(L, l)`
 * las cuentas de un lado. Con `llave`+`ronda`+`i` (lo que da `/avisos/batallas`) va directo; si no, por los lados, como
 * `batallaVivo()`: primero las que cuadran ENTERAS —y entre ésas la que todavía no tiene ganador, y la más nueva—, y
 * sólo si no hay ninguna, una con un lado sin cuenta. ⚠️ Lo entero antes que lo pendiente: el que acaba de ganar ya
 * está anotado en su batalla siguiente, y con un rival sin cuenta esa batalla «cuadraba» con el que perdió.
 */
export function ubicar(llaves, d, idsDe, jugada) {
  const quiere = d.lados.map((l) => new Set(l));
  let mejor = null, nota = -1;
  llaves.forEach(({ L, autor }, q) => {
    if (!L || (d.llave && String(L.id) !== d.llave)) return;
    (L.rondas || []).forEach((R, k) => (R.b || []).forEach((bt, i) => {
      const lados = (bt[0] || []).filter(Boolean);
      if (lados.length < 2) return;
      const directo = d.llave && d.ronda != null && d.i != null;
      if (directo && !(normR(R.r) === normR(d.ronda) && i === d.i)) return;
      const ids = lados.map((l) => idsDe(L, l));
      const e = emparejar(quiere, ids);
      if (!e && !directo) return;
      const decidida = !!jugada(bt);
      // la nota: entera > parcial; pendiente > decidida; ronda más avanzada; llave más nueva
      const n = (e && !e.parcial ? 8 : 0) + (decidida ? 0 : 4) + Math.min(3, k) / 4 - q / 100;
      if (n > nota) {
        nota = n;
        mejor = { L, autor: String(autor || ''), R, k, i, lados, ids, map: e ? e.map : lados.map((_, j) => j), parcial: !!(e && e.parcial), decidida };
      }
    }));
  });
  return mejor;
}

/** Quién pasó en la batalla de la fila (sus lugares en `lados`), o `null` si la llave todavía no lo dice. */
export function ganadores(L, j, H) {
  const rondas = (L && L.rondas) || [];
  const k = rondas.findIndex((R) => R.r === j.ronda);
  if (k < 0) return null;
  const lados = js(j.lados, []);
  const kl = lados.map(H.claveTurno);
  const firma = kl.slice().sort().join('|');
  const i = Number(String(j.bat).split(':').pop());
  // la del mismo lugar, si sigue siendo de la misma gente; si no, la de la misma gente en esa ronda (la llave se edita)
  let bt = (rondas[k].b || [])[i];
  const de = (b) => (b && (b[0] || []).filter(Boolean).map(H.claveTurno).sort().join('|')) || '';
  if (de(bt) !== firma) bt = (rondas[k].b || []).find((b) => de(b) === firma);
  if (!bt || !H.jugadaChat(bt)) return null;
  const pas = H.pasaronChat(rondas, k, bt).map(H.claveTurno);
  const real = kl.map((x, n) => (pas.includes(x) ? n : -1)).filter((n) => n >= 0);
  return real.length ? real : null;
}

/**
 * 🔁 QUÉ DICE ULAYA DE UNA FILA: 'elige' (pasa uno), 'replica' (empate entre dos que se dieron duro) o 'calla' (empate
 * sin reacciones que lo sostengan: no se publica). Pura: sale de `por` y, si vinieron, de las señales (`quienes`).
 */
export function veredicto(j) {
  const por = js(j.por, []).map((x) => Number(x) || 0);
  if (por.length < 2) return 'elige';
  const orden = por.map((x, k) => [x, k]).sort((a, b) => b[0] - a[0]);
  const [a, b] = [orden[0], orden[1]];
  const tope = Math.max(1, Math.round(JU_EMPATE * a[0]));
  if (a[0] - b[0] > tope) return 'elige';
  if (b[0] < JU_REPLICA_MIN) return 'calla';
  const sen = typeof j.senales === 'string' ? js(j.senales, null) : j.senales;
  const lados = sen && Array.isArray(sen.lados) ? sen.lados : null;
  const gente = (k) => {
    const l = lados && lados[k];
    if (!l) return null;
    if (l.quienes && typeof l.quienes === 'object') return Object.keys(l.quienes).length;
    return l.quienes_n == null ? null : Number(l.quienes_n);
  };
  for (const k of [a[1], b[1]]) { const g = gente(k); if (g != null && g < JU_REPLICA_GENTE) return 'calla'; }
  return 'replica';
}

/** «**Gocho 🇦🇷**», con los de un equipo juntos. */
const negrita = (n) => '**' + String(n || '?') + '**';

/**
 * 🗣️ LA OPINIÓN (lo de Dlx, 13/12/2026): «⚖️ **El Jurado**: para mí pasa **Gocho** — la llamada le reaccionó a 13
 * contra 1 de Cronox. ¿Estás de acuerdo?». El primer renglón es el título del recuadro.
 */
export function tonoDe(j) {
  const por = js(j.por, []);
  const e = Number(j.elige) || 0;
  const mio = Number(por[e]) || 0;
  const margen = mio - Math.max(0, ...por.map((x, k) => (k === e ? 0 : Number(x) || 0)));
  const conf = Number(j.conf) || 0;
  return margen <= 1 || conf < JU_PAREJO ? 'parejo' : conf >= JU_CLARO ? 'claro' : 'medio';
}
export function textoOpinion(j) {
  const nombres = js(j.nombres, []);
  const por = js(j.por, []);
  const e = Number(j.elige) || 0;
  const mio = Number(por[e]) || 0;
  const otros = nombres.map((n, k) => [n, Number(por[k]) || 0, k]).filter((x) => x[2] !== e);
  if (veredicto(j) === 'replica') {
    const orden = nombres.map((n, k) => [n, Number(por[k]) || 0]).sort((x, y) => y[1] - x[1]).slice(0, 2);
    return ['🎙️ ULAYA · ' + String(j.ronda || ''),
      'Para mí va a **réplica** — ' + conY(orden.map((x) => negrita(x[0]))) + ' se están dando duro: la llamada les reaccionó '
      + orden[0][1] + ' a ' + orden[1][1] + '.', Number(j.rep) ? '🔁 Se fue a réplica · ✅ Lo dije' : '¿Estás de acuerdo?'].join('\n');
  }
  const tono = tonoDe(j);
  const quien = negrita(nombres[e]);
  const arranque = tono === 'claro' ? 'Me inclino claro por ' + quien : tono === 'parejo' ? 'Está parejo, me inclino por ' + quien
    : 'Para mí pasa ' + quien;
  const porque = mio > 0
    ? ' — la llamada le reaccionó a ' + mio + ' contra ' + conY(otros.map((x) => x[1] + ' de ' + negrita(x[0]))) + '.'
    : ': la llamada casi no reaccionó.';
  return ['🎙️ ULAYA · ' + String(j.ronda || ''), arranque + porque, Number(j.rep) ? '🔁 Se fue a réplica' : '¿Estás de acuerdo?'].join('\n');
}

/** 🔁 El acierto con la réplica en cuenta (ver `JU_REPLICA_ACIERTO`): 1 acertó, 0 no, 2 no cuenta. Pura. */
export function acertoDe(j, real) {
  const dijoRep = Number(j.rep_dijo) === 1 || veredicto(j) === 'replica';
  if (dijoRep) return Number(j.rep) === 1 ? 1 : 2;
  return real.includes(Number(j.elige)) ? 1 : 0;
}

/** 🏁 El cierre, con el resultado: lo que dije, lo que dijo el organizador y lo que dijo la gente. */
export function textoFinal(j, real, c) {
  const nombres = js(j.nombres, []);
  const e = Number(j.elige) || 0;
  const pasa = real.map((k) => negrita(nombres[k]));
  if (veredicto(j) === 'replica' || Number(j.rep_dijo) === 1) {
    const linea = 'Dije **réplica**' + (Number(j.rep) ? ' · ✅ Fue a réplica, coincidimos' : '') + ' · El organizador: '
      + (pasa.length > 1 ? 'pasan ' : 'pasa ') + conY(pasa);
    const gente = c.si + ' de acuerdo · ' + c.no + ' en desacuerdo · ' + c.com + (c.com === 1 ? ' comentario' : ' comentarios');
    return ['🎙️ ULAYA · ' + String(j.ronda || ''), linea, gente].join('\n');
  }
  const acerto = real.includes(e);
  const linea = 'Dije ' + negrita(nombres[e]) + (Number(j.rep) ? ' · 🔁 hubo réplica' : '') + ' · El organizador: ' + (pasa.length > 1 ? 'pasan ' : 'pasa ') + conY(pasa) + ' · '
    + (acerto ? '✅ Coincidimos' : 'Esta vez no, lo anoto para afinar');
  const gente = c.si + ' de acuerdo · ' + c.no + ' en desacuerdo · ' + c.com + (c.com === 1 ? ' comentario' : ' comentarios');
  return ['🎙️ ULAYA · ' + String(j.ronda || ''), linea, gente].join('\n');
}

/** Los botones: ✅ De acuerdo · ❌ En desacuerdo · 💬 Comentar; cerrada, sólo Comentar (votar ya no cambia nada). */
export function botones(id, cerrada = false) {
  const b = (v, label, emoji, style) => ({ type: 2, style, label, emoji: { name: emoji }, custom_id: 'ju:' + id + ':' + v });
  return [{ type: 1, components: (cerrada ? [] : [b('s', 'De acuerdo', '✅', 3), b('n', 'En desacuerdo', '❌', 4)])
    .concat([b('c', 'Comentar', '💬', 2)]) }];
}

/** 🎨 El mensaje en Componentes V2: el recuadro dorado con la cara de El Jurado al costado, y los botones debajo. */
export function cuerpo(texto, id, cerrada = false) {
  const lineas = String(texto || '').split('\n');
  const content = ['### ' + lineas[0]].concat(lineas.slice(1)).join('\n').slice(0, 1900);
  return { flags: 32768, allowed_mentions: { parse: [] },
    components: [{ type: 17, accent_color: JU_COLOR, components: [{ type: 9, components: [{ type: 10, content }],
      accessory: { type: 11, media: { url: JU_IMG } } }] }].concat(botones(id, cerrada)) };
}

/** Las filas que todavía pueden hacer algo (`vivo = 1`, por su índice): una lectura por vuelta del vigía. */
export function vivos(o) {
  try { return o.sql.exec('SELECT * FROM jurado WHERE vivo = 1').toArray(); } catch (e) { return []; }
}

function poner(o, id, campos) {
  const ks = Object.keys(campos);
  o.sql.exec('UPDATE jurado SET ' + ks.map((k) => k + ' = ?').join(', ') + ' WHERE id = ?', ...ks.map((k) => campos[k]), id);
}

/** ¿El «✅ pasa» de esa batalla ya se dijo en ese canal? (`chat_vivo`, por su clave primaria: llave, canal, `b:<bat>:…`) */
export function resultadoDicho(o, llave, canal, bat) {
  if (!canal) return false;
  const p = 'b:' + bat + ':';
  return o.sql.exec('SELECT 1 AS x FROM chat_vivo WHERE llave = ? AND canal = ? AND m >= ? AND m < ? LIMIT 1',
    String(llave), String(canal), p, p.slice(0, -1) + ';').toArray().length > 0;
}

/**
 * 📣 PUBLICAR UNA OPINIÓN: como respuesta al mensaje del cruce de esa batalla (o al de su apuesta, si es lo que hay),
 * y desde ese momento el «¿Quién gana?» del público de esa batalla deja de aceptar votos (`qg.jc`). Devuelve
 * `{ok}` o `{error}`; si Discord falla, la fila vuelve a 'pre' y se reintenta en la vuelta siguiente (hasta la espera).
 */
export async function publicar(o, j, canal, ahora, H) {
  // ⚠️ primero se marca: dos caminos a la vez (el 'fin' del grabador y la vuelta del vigía) no publican dos veces
  const antes = o.sql.exec("SELECT estado FROM jurado WHERE id = ?", j.id).toArray()[0];
  if (!antes || antes.estado !== 'pre') return { error: 'ya' };
  // 🔁 empate sin reacciones que lo sostengan: no opina (nunca al azar). El «✅ pasa» deja de esperar
  if (veredicto(j) === 'calla') {
    poner(o, j.id, { estado: 'calla', vivo: 0, motivo: 'empate sin reacciones', t: ahora });
    return { ok: true, calla: true };
  }
  poner(o, j.id, { estado: 'enviando', t: ahora });
  const r0 = o.sql.exec("SELECT msg FROM chat_vivo WHERE llave = ? AND canal = ? AND m = ?", String(j.llave), String(canal), 'v:' + j.bat)
    .toArray()[0];
  const ref = r0 && r0.msg ? String(r0.msg) : '';
  const body = cuerpo(textoOpinion(j), j.id);
  if (ref) body.message_reference = { message_id: ref, fail_if_not_exists: false };
  let r = null;
  try {
    r = await fetch(H.DC + '/channels/' + canal + '/messages', { method: 'POST',
      headers: { Authorization: 'Bot ' + o.env.DISCORD_TOKEN, 'User-Agent': H.UA, 'content-type': 'application/json' },
      body: JSON.stringify(body) });
  } catch (e) { r = null; }
  let id = '';
  if (r && r.ok) { try { id = String((await r.json()).id || ''); } catch (e) { id = ''; } }
  // ⚠️ Discord dijo que sí pero no se pudo leer el id: salió igual. Se da por publicada (sin poder editarla después)
  // antes que arriesgar un segundo mensaje
  if (!id && !(r && r.ok)) {
    poner(o, j.id, { estado: 'pre', motivo: 'discord ' + (r ? r.status : 'red') });
    return { error: 'discord', status: r ? r.status : 0 };
  }
  poner(o, j.id, { estado: 'pub', canal: String(canal), ref, msg: id, t_pub: ahora, motivo: '' });
  // 🗳️ el «¿Quién gana?» del público de esa batalla se cierra: su id es el del cruce (`codigoDe(llave:clave:qg)`)
  try {
    const lados = js(j.lados, []);
    const qg = H.codigoDe(j.llave + ':' + j.ronda + ':' + lados.map(H.claveTurno).sort().join('|') + ':qg').slice(0, 12);
    o.sql.exec('UPDATE qg SET jc = 1 WHERE id = ?', qg);
  } catch (e) { /* sin el voto del público */ }
  return { ok: true, msg: id };
}

/** El «✅ pasa» de esa batalla ya salió, o venció la espera: la opinión no se publica y queda «tardía». */
function tarde(o, j, motivo) {
  poner(o, j.id, { estado: 'tarde', vivo: 0, motivo });
}

/**
 * 📥 LO QUE MANDA EL GRABADOR (`POST /avisos/jurado`). Ubica la batalla, guarda la opinión y, si es 'fin', la publica
 * (o la deja «tardía» si el «✅ pasa» ya salió). Idempotente: lo que llega después de publicar no cambia nada.
 */
export async function recibir(o, d, ahora, H) {
  const v = validar(d);
  if (v.error) return v;
  const ctx = await o.juContexto(v.g, ahora);
  const u = ubicar(ctx.llaves, v, ctx.idsDe, H.jugadaChat);
  if (!u) {
    o.guardar('jurado_sin', { t: ahora, n: ((o.leer('jurado_sin') || {}).n || 0) + 1 });
    return { error: 'sin batalla' };
  }
  const L = u.L;
  const bat = u.R.r + ':' + u.i;
  const id = H.codigoDe(L.id + ':' + bat + ':ju').slice(0, 12);
  const j0 = o.sql.exec('SELECT * FROM jurado WHERE id = ?', id).toArray()[0];
  // 🔁 la réplica que llega después del 'fin' (el grabador vio rapear otra vez a los mismos): se anota, y si la opinión
  // está publicada se edita para decirlo (una edición no suena)
  if (v.tipo === 'replica') {
    if (!j0 || Number(j0.rep)) return { ok: true, id, estado: j0 ? j0.estado : 'nada', ya: !!j0 };
    const dijo = veredicto(j0) === 'replica' ? 1 : 0;
    poner(o, id, { rep: 1, rep_dijo: Math.max(dijo, Number(j0.rep_dijo) || 0) });
    if (j0.estado === 'pub' && j0.msg && j0.canal) {
      const j1 = Object.assign({}, j0, { rep: 1 });
      try {
        await fetch(H.DC + '/channels/' + j0.canal + '/messages/' + j0.msg, { method: 'PATCH',
          headers: { Authorization: 'Bot ' + o.env.DISCORD_TOKEN, 'User-Agent': H.UA, 'content-type': 'application/json' },
          body: JSON.stringify(cuerpo(textoOpinion(j1), id)) });
      } catch (e) { /* queda anotado igual: el cierre lo dice */ }
    }
    return { ok: true, id, estado: j0.estado, replica: true, dijo: !!dijo };
  }
  if (v.tipo === 'anula') {
    // 🔁 volvió el rap enseguida: hubo réplica. Si la opinión que se descarta decía «réplica», se anota el acierto
    if (j0 && j0.estado === 'pre') poner(o, id, { estado: 'anulada', t: ahora, rep: 1,
      rep_dijo: Math.max(veredicto(j0) === 'replica' ? 1 : 0, Number(j0.rep_dijo) || 0) });
    return { ok: true, id, estado: j0 ? (j0.estado === 'pre' ? 'anulada' : j0.estado) : 'nada' };
  }
  // del orden del grabador al de la llave
  const pide = (xs) => u.map.map((p) => (xs || [])[p] || 0);
  const elige = u.map.indexOf(v.elige);
  const gente = u.lados.map((l) => ctx.gente(L, l));
  const op = { elige: elige < 0 ? 0 : elige, conf: v.conf, por: JSON.stringify(pide(v.por)), turnos: JSON.stringify(pide(v.turnos)),
    t_fin: v.t_fin, t: ahora };
  // 🧠 las señales, también en el orden de la llave (el lado `j` de la batalla es el `map[j]` del grabador). Sólo si
  // vinieron: una opinión sin señales no borra las que ya trajo otra
  if (v.senales) op.senales = JSON.stringify(Object.assign({}, v.senales, { lados: u.map.map((p) => v.senales.lados[p]) }));
  if (v.modelo) op.modelo = v.modelo;
  if (j0 && !['pre', 'anulada'].includes(j0.estado)) {
    // ya publicada, cerrada, tardía o apagada: no se toca lo publicado. Lo que llega tarde sí se anota, para el Dashboard
    if (j0.estado === 'tarde' && v.tipo === 'fin') poner(o, id, op);
    return { ok: true, id, estado: j0.estado, ya: true };
  }
  const sv = String(L.sv || ctx.sv || '');
  const c = await o.juCanal(v.g, sv, ahora);
  const fila = Object.assign({ llave: String(L.id), bat, g: v.g, sv, ronda: String(u.R.r || ''), lados: JSON.stringify(u.lados),
    nombres: JSON.stringify(gente.map((gs) => conY(gs.map((y) => H.escMd(y.n) + (y.fl ? ' ' + y.fl : ''))))),
    ids: JSON.stringify(u.lados.map((_, j) => [...new Set([].concat(v.lados[u.map[j]] || [], gente[j].map((y) => y.id).filter(Boolean)))])),
    org: u.autor, estado: c.canal ? 'pre' : 'apagado', vivo: c.canal ? 1 : 0, motivo: c.canal ? '' : c.motivo || '' }, op);
  if (!j0 || j0.estado === 'anulada') fila.t_pre = ahora;
  if (j0) poner(o, id, fila);
  else {
    const ks = Object.keys(fila);
    o.sql.exec('INSERT INTO jurado (id, ' + ks.join(', ') + ') VALUES (?' + ', ?'.repeat(ks.length) + ')', id, ...ks.map((k) => fila[k]));
  }
  if (!c.canal) return { ok: true, id, estado: 'apagado', motivo: c.motivo };
  // ¿ya salió el «✅ pasa»? Entonces llegó tarde, sea 'pre' o 'fin'
  const j = o.sql.exec('SELECT * FROM jurado WHERE id = ?', id).toArray()[0];
  if (resultadoDicho(o, L.id, c.canal, bat)) { tarde(o, j, 'el resultado salió antes'); return { ok: true, id, estado: 'tarde' }; }
  if (v.tipo === 'pre') return { ok: true, id, estado: 'pre' };
  if (j.marca && ahora - j.marca > JU_RETIENE) { tarde(o, j, 'venció la espera'); return { ok: true, id, estado: 'tarde' }; }
  const r = await publicar(o, j, c.canal, ahora, H);
  if (r.calla) return { ok: true, id, estado: 'calla' };
  return r.ok ? { ok: true, id, estado: 'pub' } : { ok: false, id, estado: 'pre', error: r.error };
}

/**
 * ⏱️ LA VUELTA DEL VIGÍA EN UNA LLAVE (`chatVivo()`, en los niveles por batalla y con El Jurado prendido): a cada 'pre'
 * viva cuya batalla el organizador ya marcó, se le publica la opinión AHORA, antes del «✅ pasa». Devuelve los lugares
 * (`<ronda>:<i>`) cuyo «✅ pasa» todavía tiene que esperar: la publicación falló y no venció `JU_RETIENE`.
 * `ms`/`hechos` son los de la charla: si el «✅ pasa» ya se dijo, la opinión llegó tarde.
 */
export async function vigiaLlave(o, L, canal, vivasL, ms, hechos, ahora, H) {
  const espera = new Set();
  let n = 0;
  for (const j of vivasL) {
    if (j.estado === 'pre' || j.estado === 'anulada') {
      if (!j.marca && ahora - (j.t_pre || j.t) > JU_PRE_VENCE) { poner(o, j.id, { estado: 'vencida', vivo: 0 }); continue; }
    }
    if (j.estado !== 'pre') continue;
    if (!ganadores(L, j, H)) continue;
    if (!j.marca) { j.marca = ahora; poner(o, j.id, { marca: ahora }); }
    const pend = ms.some((x) => x.bi === j.bat && !hechos[x.m]);
    const dicho = Object.keys(hechos).some((m) => m.startsWith('b:' + j.bat + ':'));
    if (dicho && !pend) { tarde(o, j, 'el resultado salió antes'); continue; }
    if (ahora - j.marca > JU_RETIENE) { tarde(o, j, 'venció la espera'); continue; }
    if (n >= JU_PUB_TOPE) { espera.add(j.bat); continue; }
    n++;
    const r = await publicar(o, j, canal, ahora, H);
    if (!r.ok && r.error !== 'ya') espera.add(j.bat);
  }
  return espera;
}

/** Los momentos de la charla que esperan a El Jurado: el «✅ pasa» de esos lugares y los «suma a» que cuelgan de él. */
export function sinRetenidos(ms, espera) {
  if (!espera || !espera.size) return ms;
  const bases = new Set(ms.filter((x) => x.bi && espera.has(x.bi)).map((x) => x.m));
  return ms.filter((x) => !(x.bi && espera.has(x.bi)) && !(x.de && bases.has(x.de)));
}

/** Lo que dijo la gente de una opinión, sin los marcados: los que compiten, el organizador y lo de después. */
export function cuentas(o, id) {
  const c = { si: 0, no: 0, com: 0 };
  for (const r of o.sql.exec("SELECT v, COUNT(*) AS n FROM jurado_voto WHERE id = ? AND marca = '' GROUP BY v", id).toArray()) {
    if (r.v === 's') c.si = Number(r.n) || 0;
    if (r.v === 'n') c.no = Number(r.n) || 0;
  }
  c.com = Number((o.sql.exec("SELECT COUNT(*) AS n FROM jurado_com WHERE id = ? AND marca = ''", id).toArray()[0] || {}).n) || 0;
  return c;
}

/**
 * 🏁 LAS PUBLICADAS, CADA MINUTO (después de `qgRevisar()`): cuando la llave dice quién pasó, se EDITA el mensaje con el
 * resultado y lo que dijo la gente (una edición no suena), nunca antes de `JU_VOTA_MIN` desde que salió. Sin resultado
 * a los `JU_VENCE`, se cierra sin editar. Y lo
 * que quedó colgado (una 'pre' sin marca, un envío que se cortó) se ordena acá también.
 */
export async function revisar(o, ahora, llaves, H) {
  let n = 0;
  for (const j of vivos(o)) {
    if (j.estado === 'enviando' && ahora - j.t > 2 * 60 * 1000) { poner(o, j.id, { estado: 'pre' }); continue; }
    if (j.estado === 'pre' || j.estado === 'anulada') {
      if (j.marca && ahora - j.marca > JU_RETIENE) tarde(o, j, 'venció la espera');
      else if (!j.marca && ahora - (j.t_pre || j.t) > JU_PRE_VENCE) poner(o, j.id, { estado: 'vencida', vivo: 0 });
      continue;
    }
    if (j.estado !== 'pub') continue;
    if (!j.msg) { poner(o, j.id, { estado: 'sin_res', vivo: 0, t_cierre: ahora, motivo: 'sin id del mensaje' }); continue; }
    const L = llaves.get(String(j.llave));
    const real = L ? ganadores(L, j, H) : null;
    if (!real) {
      if (ahora - j.t_pub > JU_VENCE) poner(o, j.id, { estado: 'sin_res', vivo: 0, t_cierre: ahora });
      continue;
    }
    if (ahora - j.t_pub < JU_VOTA_MIN) continue;
    if (n >= JU_TOPE) break;
    n++;
    const c = cuentas(o, j.id);
    const acerto = acertoDe(j, real);
    let r = null;
    try {
      r = await fetch(H.DC + '/channels/' + j.canal + '/messages/' + j.msg, { method: 'PATCH',
        headers: { Authorization: 'Bot ' + o.env.DISCORD_TOKEN, 'User-Agent': H.UA, 'content-type': 'application/json' },
        body: JSON.stringify(cuerpo(textoFinal(j, real, c), j.id, true)) });
    } catch (e) { r = null; }
    if (r && (r.ok || r.status === 404)) {
      poner(o, j.id, { estado: r.ok ? 'cerrada' : 'borrada', vivo: 0, real: JSON.stringify(real), acerto, si: c.si, no: c.no, com: c.com,
        t_cierre: ahora });
    }
  }
  try { anotarResultados(o, ahora, llaves, H); } catch (e) { /* lo de aprender no frena lo publicado */ }
  return n;
}

/**
 * 🧠 EL RESULTADO DE LAS QUE NO SE PUBLICARON (tardías, apagadas, vencidas, sin resultado a tiempo). ULAYA aprende de
 * TODAS las batallas en que opinó, no sólo de las que salieron en el chat: lo que necesita es qué dijo el organizador.
 * Las busca por su índice (`jurado_sinres`) y sólo las de las últimas `JU_RES_HORAS` horas cuya llave está en juego;
 * anota `real` y `acerto` sin tocar el estado (el Dashboard sigue contando como hasta hoy). Hasta 30 por vuelta.
 */
export function anotarResultados(o, ahora, llaves, H) {
  if (!llaves || !llaves.size) return 0;
  const fs = o.sql.exec("SELECT id, llave, bat, ronda, lados, elige, por, senales, rep, rep_dijo FROM jurado WHERE vivo = 0 AND real = '[]' AND t > ? LIMIT 30",
    ahora - JU_RES_HORAS * 60 * 60 * 1000).toArray();
  let n = 0;
  for (const j of fs) {
    const L = llaves.get(String(j.llave));
    const real = L ? ganadores(L, j, H) : null;
    if (!real) continue;
    poner(o, j.id, { real: JSON.stringify(real), acerto: acertoDe(j, real) });
    n++;
  }
  return n;
}

/** La marca de quien vota o comenta: compite en esa batalla, la organiza, o llega con el resultado ya dicho. */
function marcaDe(j, quien) {
  if (js(j.ids, []).flat().map(String).includes(quien)) return 'propia';
  if (j.org && String(j.org) === quien) return 'org';
  return j.estado === 'pub' ? '' : 'despues';
}

const NOTA = { propia: 'Como compites en esta batalla, tu voto queda aparte y no entra en la cuenta.',
  org: 'Como organizas este evento, tu voto queda aparte y no entra en la cuenta.',
  despues: 'El resultado ya salió: tu voto se guarda, pero ya no entra en la cuenta.' };

/** 🗳️ UN VOTO (`ju:<id>:s|n`): uno por persona y batalla, que se puede cambiar. La respuesta la ve sólo quien vota. */
export function votar(o, d, ahora = Date.now()) {
  const quien = String((d && d.quien) || ''), id = String((d && d.id) || ''), v = String((d && d.v) || '');
  if (!ID_RE.test(quien) || !/^[0-9a-f]{12}$/.test(id) || !['s', 'n'].includes(v)) return { error: 'datos', txt: 'Ese botón ya no anda.' };
  const j = o.sql.exec('SELECT id, estado, ids, org, t_pub FROM jurado WHERE id = ?', id).toArray()[0];
  if (!j || !j.t_pub) return { error: 'no existe', txt: 'Esa opinión de ULAYA ya no existe.' };
  const marca = marcaDe(j, quien);
  const antes = o.sql.exec('SELECT v FROM jurado_voto WHERE id = ? AND quien = ?', id, quien).toArray()[0];
  const que = v === 's' ? 'de acuerdo' : 'en desacuerdo';
  const cola = marca ? ' ' + NOTA[marca] : ' Puedes cambiarlo hasta que el organizador diga quién pasa; lo que dijo la gente se ve con el resultado.';
  if (antes && antes.v === v) return { ok: true, igual: true, v, marca, txt: 'Ya lo tenías así: estás **' + que + '** con ULAYA.' + cola };
  o.sql.exec('INSERT OR REPLACE INTO jurado_voto (id, quien, v, marca, t) VALUES (?, ?, ?, ?, ?)', id, quien, v, marca, ahora);
  const pre = antes ? '🔁 Cambiaste tu voto: ahora estás **' + que + '**' : (v === 's' ? '✅' : '❌') + ' Anotado: estás **' + que + '**';
  const com = v === 'n' && !marca ? ' Si quieres, cuéntanos por qué con 💬 Comentar: sólo lo lee la Liga.' : '';
  return { ok: true, v, marca, cambio: !!antes, txt: pre + ' con ULAYA.' + cola + com };
}

/** 💬 UN COMENTARIO (el modal `jm:<id>`): privado, uno por persona y batalla (el último reemplaza), hasta un día después. */
export function comentar(o, d, ahora = Date.now()) {
  const quien = String((d && d.quien) || ''), id = String((d && d.id) || '');
  const texto = String((d && d.texto) || '').replace(/\s+/g, ' ').trim().slice(0, JU_COM_MAX);
  if (!ID_RE.test(quien) || !/^[0-9a-f]{12}$/.test(id)) return { error: 'datos', txt: 'Ya no pude leer eso: prueba de nuevo.' };
  if (texto.length < 3) return { error: 'corto', txt: 'Cuéntanos qué viste: con unas palabras alcanza.' };
  const j = o.sql.exec('SELECT id, estado, ids, org, t_pub FROM jurado WHERE id = ?', id).toArray()[0];
  if (!j || !j.t_pub) return { error: 'no existe', txt: 'Esa opinión de ULAYA ya no existe.' };
  if (ahora - j.t_pub > JU_COM_VENCE) return { error: 'vencido', txt: 'Ya pasó mucho desde esa batalla: no pude anotarlo.' };
  const antes = o.sql.exec('SELECT 1 AS x FROM jurado_com WHERE id = ? AND quien = ?', id, quien).toArray().length > 0;
  o.sql.exec('INSERT OR REPLACE INTO jurado_com (id, quien, texto, marca, t) VALUES (?, ?, ?, ?, ?)', id, quien, texto, marcaDe(j, quien), ahora);
  return { ok: true, cambio: antes, txt: '💬 ¡Gracias! ' + (antes ? 'Cambié tu comentario. ' : '') + 'Lo lee la Liga para afinar a ULAYA: nadie más lo ve.' };
}

/** 🧹 Una vez por día (la limpieza de cada hora lo pide): lo viejo de las tres tablas. */
export function limpiar(o, ahora, dia) {
  if (o.leer('jurado_limpio') === dia) return;
  o.guardar('jurado_limpio', dia);
  // 🧠 las que tienen el resultado del organizador son lo que ULAYA aprende: un año; las otras, `JU_DIAS`
  o.sql.exec("DELETE FROM jurado WHERE t < ? AND real = '[]'", ahora - JU_DIAS * DIA);
  o.sql.exec('DELETE FROM jurado WHERE t < ?', ahora - JU_DATOS_DIAS * DIA);
  o.sql.exec('DELETE FROM jurado_voto WHERE t < ?', ahora - JU_VOTOS_DIAS * DIA);
  o.sql.exec('DELETE FROM jurado_com WHERE t < ?', ahora - JU_VOTOS_DIAS * DIA);
}

/** 🚪 «Olvidarme»: sus votos y sus comentarios llevan su Discord ID. */
export function olvidar(o, quien) {
  o.sql.exec('DELETE FROM jurado_voto WHERE quien = ?', String(quien));
  o.sql.exec('DELETE FROM jurado_com WHERE quien = ?', String(quien));
  // 🧠 y de las señales: quién reaccionó a quién lleva su Discord ID (los números de cada lado quedan, sin su nombre)
  const q = String(quien);
  if (!ID_RE.test(q)) return;
  for (const f of o.sql.exec('SELECT id, senales FROM jurado WHERE senales LIKE ?', '%"' + q + '"%').toArray()) {
    const s = js(f.senales, null);
    if (!s || !Array.isArray(s.lados)) continue;
    for (const l of s.lados) if (l && l.quienes) delete l.quienes[q];
    o.sql.exec('UPDATE jurado SET senales = ? WHERE id = ?', JSON.stringify(s), f.id);
  }
}

/**
 * 📊 PARA EL DASHBOARD DE DLX (`/avisos/dueno-jurado`, sólo al abrir la sección): cuántas opinó y cuántas acertó, por
 * servidor y por tono, lo que dijo la gente, las tardías, las últimas batallas y los comentarios (privados) con su
 * batalla. Lee las filas de `dias` días una vez; nada se calcula en cada voto.
 */
export function panel(o, ahora = Date.now(), dias = 30) {
  const fs = o.sql.exec('SELECT id, sv, ronda, nombres, elige, conf, por, senales, estado, real, acerto, si, no, com, motivo, t, t_pub FROM jurado ' +
    'WHERE t > ? ORDER BY t DESC LIMIT 1500', ahora - dias * DIA).toArray();
  const vacio = () => ({ opino: 0, cerradas: 0, acerto: 0, replicas: 0, tardias: 0, si: 0, no: 0, com: 0 });
  const tot = Object.assign(vacio(), { sin_res: 0, apagadas: 0, vencidas: 0, calladas: 0, sin_batalla: (o.leer('jurado_sin') || {}).n || 0 });
  const porSv = {}, porTono = { claro: vacio(), medio: vacio(), parejo: vacio(), replica: vacio() };
  const por = new Map();
  for (const f of fs) {
    por.set(f.id, f);
    const s = (porSv[f.sv || '?'] = porSv[f.sv || '?'] || vacio());
    // 🔁 una «réplica» que se vio (acerto 1) cuenta como acierto; la que no se vio, aparte
    const esRep = veredicto(f) === 'replica';
    const rep = esRep && f.acerto !== 1;
    const tono = esRep ? 'replica' : tonoDe(f);
    const suma = (x, k, v = 1) => { x[k] += v; };
    for (const x of [tot, s, porTono[tono]]) {
      if (['pub', 'cerrada', 'sin_res', 'borrada'].includes(f.estado)) suma(x, 'opino');
      // 🔁 una «réplica» no es acierto ni error: se cuenta aparte y no entra en «acertó X de Y»
      if (f.estado === 'cerrada' && rep) { suma(x, 'replicas'); suma(x, 'si', f.si); suma(x, 'no', f.no); suma(x, 'com', f.com); }
      else if (f.estado === 'cerrada') { suma(x, 'cerradas'); if (f.acerto === 1) suma(x, 'acerto'); suma(x, 'si', f.si); suma(x, 'no', f.no); suma(x, 'com', f.com); }
      if (f.estado === 'tarde') suma(x, 'tardias');
    }
    if (f.estado === 'sin_res') tot.sin_res++;
    if (f.estado === 'apagado') tot.apagadas++;
    if (f.estado === 'vencida') tot.vencidas++;
    if (f.estado === 'calla') tot.calladas++;
  }
  // los nombres sin el escape de Markdown del chat («Ana\_X» → «Ana_X»): esto lo lee una página
  const resumen = (f) => {
    const n = js(f.nombres, []).map((x) => String(x).replace(/\\([\\*_~|`>])/g, '$1'));
    return { id: f.id, sv: f.sv, ronda: f.ronda, lados: n, dijo: n[Number(f.elige) || 0] || '', real: js(f.real, []).map((k) => n[k] || ''),
      acerto: f.acerto, replica: veredicto(f) === 'replica', estado: f.estado, conf: Math.round((Number(f.conf) || 0) * 100) / 100, por: js(f.por, []),
      si: f.si, no: f.no, com: f.com, motivo: f.motivo, t: f.t_pub || f.t };
  };
  const coms = o.sql.exec('SELECT id, quien, texto, marca, t FROM jurado_com WHERE t > ? ORDER BY t DESC LIMIT 80', ahora - dias * DIA).toArray()
    .map((c) => {
      const f = por.get(c.id);
      const voto = (o.sql.exec('SELECT v FROM jurado_voto WHERE id = ? AND quien = ?', c.id, c.quien).toArray()[0] || {}).v || '';
      return { quien: c.quien, texto: c.texto, marca: c.marca, t: c.t, voto, bat: f ? resumen(f) : null };
    });
  return { t: ahora, dias, total: tot, sv: porSv, tono: porTono, ultimas: fs.slice(0, 40).map(resumen), comentarios: coms,
    reglas: { retiene_s: JU_RETIENE / 1000, claro: JU_CLARO, parejo: JU_PAREJO }, aprende: aprendePanel(o) };
}

// ── 🧠 ULAYA APRENDE ─────────────────────────────────────────────────────────────────────────────────────────────────

/** Los pesos vigentes (`GET /avisos/jurado-pesos`), o `null`: sin pesos, ULAYA opina con la fórmula. */
export function pesosLeer(o) {
  const p = o.leer('jurado_pesos');
  return p && typeof p === 'object' && p.version ? p : null;
}

const finito = (x) => typeof x === 'number' && Number.isFinite(x);
const featureOk = (f) => JU_FEATURES.includes(f) || (/^falta_/.test(f) && JU_FEATURES.includes(f.slice(6)));

/**
 * 🧠 UNA VERSIÓN NUEVA (`POST /avisos/jurado-pesos`, con la clave del ciclo: la sube `bot/ulaya_aprende.py` sólo si acertó
 * más en el examen). `{features, pesos, b, normal: {media, desv}, examen, n_entreno}`; el número de versión lo pone el
 * objeto (`v<N>`, nunca se repite aunque se vuelva a la fórmula). `{formula: true}` vuelve a la fórmula.
 */
export function pesosSubir(o, d, ahora = Date.now()) {
  if (!d || typeof d !== 'object') return { error: 'datos' };
  const hist = Array.isArray(o.leer('jurado_pesos_hist')) ? o.leer('jurado_pesos_hist') : [];
  if (d.formula === true) {
    o.guardar('jurado_pesos', null);
    o.guardar('jurado_pesos_hist', hist.concat([{ version: 'formula', t: ahora }]).slice(-JU_HIST));
    return { ok: true, version: 'formula' };
  }
  const fs = Array.isArray(d.features) ? d.features.map(String) : [];
  const n = fs.length;
  if (!n || n > 24 || new Set(fs).size !== n || !fs.every(featureOk)) return { error: 'features' };
  const lista = (xs) => (Array.isArray(xs) && xs.length === n && xs.every(finito) ? xs.map(Number) : null);
  const pesos = lista(d.pesos);
  if (!pesos || pesos.some((x) => Math.abs(x) > 1000)) return { error: 'pesos' };
  const b = Number(d.b || 0);
  if (!Number.isFinite(b) || Math.abs(b) > 1000) return { error: 'b' };
  const nm = d.normal || {};
  const media = lista(nm.media), desv = lista(nm.desv);
  if (!media || !desv || desv.some((x) => !(x > 0))) return { error: 'normal' };
  const e = d.examen && typeof d.examen === 'object' ? d.examen : {};
  const frac = (x) => Math.max(0, Math.min(1, Number(x) || 0));
  const examen = { acierto: frac(e.acierto), n: Math.max(0, Math.round(Number(e.n) || 0)), base: /^(formula|v\d{1,6})$/.test(String(e.base)) ? String(e.base) : 'formula',
    base_acierto: frac(e.base_acierto), formula_acierto: frac(e.formula_acierto) };
  const num = (Number(o.leer('jurado_pesos_n')) || 0) + 1;
  const version = 'v' + num;
  const p = { version, features: fs, pesos, b, normal: { media, desv }, examen, n_entreno: Math.max(0, Math.round(Number(d.n_entreno) || 0)),
    lambda: Number.isFinite(Number(d.lambda)) ? Number(d.lambda) : null, t: ahora };
  o.guardar('jurado_pesos_n', num);
  o.guardar('jurado_pesos', p);
  o.guardar('jurado_pesos_hist', hist.concat([{ version, acierto: examen.acierto, n: examen.n, base: examen.base, base_acierto: examen.base_acierto,
    n_entreno: p.n_entreno, t: ahora }]).slice(-JU_HIST));
  return { ok: true, version };
}

/**
 * 🧠 LO QUE ULAYA APRENDE (`GET /avisos/jurado-datos`, con la clave del ciclo): las batallas con el resultado del
 * organizador, de la más vieja a la más nueva (por la hora en que llegó la opinión: el examen son las más nuevas), con sus
 * señales, lo que eligió, con qué modelo y lo que dijo la gente (segunda opinión: no entrena). ⚠️ Sin nombres y sin
 * `quienes` (los Discord IDs de quién reaccionó): esto pasa por un runner de un repo público; va sólo cuántos fueron.
 */
export function datos(o) {
  const fs = o.sql.exec("SELECT id, sv, lados, elige, conf, modelo, senales, por, turnos, real, estado, si, no, com, rep, rep_dijo, t_pre, t FROM jurado " +
    "WHERE real != '[]' ORDER BY t_pre, t LIMIT 20000").toArray();
  const filas = fs.map((f) => {
    const s = js(f.senales, null);
    let senales = null;
    if (s && Array.isArray(s.lados)) {
      senales = Object.assign({}, s, { lados: s.lados.map((l) => {
        const c = Object.assign({}, l || {});
        c.quienes_n = Object.keys((l && l.quienes) || {}).length;
        delete c.quienes;
        return c;
      }) });
    }
    return { id: f.id, sv: f.sv, n: js(f.lados, []).length, elige: Number(f.elige) || 0, conf: Number(f.conf) || 0, modelo: f.modelo || '',
      senales, por: js(f.por, []), turnos: js(f.turnos, []), real: js(f.real, []), estado: f.estado,
      gente: { si: Number(f.si) || 0, no: Number(f.no) || 0, com: Number(f.com) || 0 },
      rep: Number(f.rep) || 0, rep_dijo: Number(f.rep_dijo) || 0, t: Number(f.t_pre) || Number(f.t) || 0 };
  });
  return { ok: true, n: filas.length, features: JU_FEATURES, filas };
}

/** 🧠 Para el Dashboard: la versión vigente, su examen, con cuántas se entrenó, qué pesa, y cuánto falta para la primera. */
export function aprendePanel(o) {
  const p = pesosLeer(o);
  let con = 0, conSen = 0;
  try {
    const r = o.sql.exec("SELECT COUNT(*) AS n, SUM(CASE WHEN senales != '' THEN 1 ELSE 0 END) AS s FROM jurado WHERE real != '[]'").toArray()[0] || {};
    con = Number(r.n) || 0;
    conSen = Number(r.s) || 0;
  } catch (e) { /* sin la tabla */ }
  const hist = Array.isArray(o.leer('jurado_pesos_hist')) ? o.leer('jurado_pesos_hist') : [];
  return { vigente: p ? { version: p.version, examen: p.examen, n_entreno: p.n_entreno, t: p.t,
    pesos: p.features.map((f, i) => [f, Math.round(p.pesos[i] * 1000) / 1000]) } : null,
  con_resultado: con, con_senales: conSen, minimo: 100, historia: hist.slice(-6).reverse() };
}
