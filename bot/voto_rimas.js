// 🗳️ LA VOTACIÓN DE LAS RIMAS DE UN VIDEO (19/12/2026). Dlx: «voy al staff de la página, o a la directiva, les voy a decir que
// ranqueen las mejores rimas, para que no sólo sea mi opinión, sino la opinión de ellos también».
//
// CÓMO ANDA:
//   1. el motor (`votar.py subir minutazos 1`) deja en R2 las candidatas con su audio recortado y su letra corta, con nombre
//      firmado: `motor/tematico/voto/<hmac>.json` y `.m4a`, y un índice para que el Dashboard sepa qué hay
//   2. Dlx la abre en el Dashboard → Votación, con fecha de cierre, y comparte el link a mano. ⚠️ Nada se escribe en Discord
//   3. cada uno vota en `/votar/<video>`: del 1 al 10, o «no la pondría». Se guarda al tocar, y al final «Enviar»
//   4. Dlx ve el resultado y toca «Usar este orden»: queda en `orden` del `decision.json` de ese video, que lee `tematico.py`.
//      ⚠️ ESO NO PUBLICA NADA, y además apaga el OK (`ok_dlx`) si estaba puesto: el video con otro orden se vuelve a mirar
//
// 🙈 EN CIEGO, Y EL SERVIDOR LO CUMPLE (la página no recibe lo que no se puede ver):
//   · el orden es al azar y distinto para cada uno, siempre el mismo para esa persona (`ficha()`: un hmac por votante y rima)
//   · no viaja ni el puesto, ni la nota de la máquina, ni de quién es, ni el id de la rima (lleva el nombre de la batalla)
//   · los votos de los demás, recién cuando envió los suyos (y ahí ya no los puede cambiar) o cuando cerró
//   · sin autovoto: la de uno no se le muestra y, si la pidiera a mano, no se guarda
// ✍️ LAS NOTAS QUE LLEGAN A MANO (19/12/2026): Dlx ya les pidió notas de los 15 primeros minutazos a la Directiva, a un amigo rapero y
// a alguien que no sabe de rap, por mensaje. Las pega tal cual (`leerNotas()`), dice quién es y si sabe de rap, y cuentan en el
// mismo ranking. El resultado se ve entero y separado: los que saben y los que no (`rv_gente.sabe`; quien vota en la página es de
// los que saben, salvo que Dlx diga otra cosa).
// QUIÉN VOTA (`puede()`): el dueño, el staff de la página (los que tienen un rol del Dashboard y los 🌐 Staff Web) y la Directiva
// de DRA (su rol en Discord, que pregunta el Worker).
import * as GR from './grabados.js';
import { DIRECTIVA } from './directiva.js';
import { firma, plegar } from './fotos_video.js';
import * as VG from './voto_gente.js';

export const VIDEO = /^[a-z0-9]{2,20}-[0-9]{1,4}$/;
export const CLAVE_AUDIO = /^motor\/tematico\/voto\/[0-9a-f]{40}\.m4a$/;
export const GUILD = '841017460341604382';
export const DIA = 864e5;
export const MAX_CANDIDATAS = 40;
//: con menos notas que éstas no se sabe si alguien puntúa alto o bajo: sus votos no entran en el promedio
export const MIN_NOTAS = 3;
//: de acá para arriba, la gente no se puso de acuerdo (desvío de las notas ajustadas, en puntos)
export const DIVIDIDA = 2;
const ID = /^[0-9]{5,25}$/;
const json = (x, st = 200) => new Response(JSON.stringify(x), { status: st, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const uno = (o, q, ...p) => o.sql.exec(q, ...p).toArray()[0] || null;

export const claveDoc = async (s, v) => 'motor/tematico/voto/' + (await firma(s, 'voto:' + v)) + '.json';
export const claveIndice = (s) => claveDoc(s, 'indice');
/** El `decision.json` de ese video: la misma cuenta que `tematico.claves_r2()` */
export const claveDecision = async (s, v) => 'motor/tematico/' + (await firma(s, 'tematico:' + v + ':decision.json')) + '.json';
/** Cómo conoce a una rima UN votante: no dice cuál es, y ordenadas dan su orden al azar */
export const ficha = async (s, v, quien, id) => (await firma(s, 'voto-ficha:' + v + ':' + quien + ':' + id)).slice(0, 16);

export function tablas(sql) {
  sql.exec("CREATE TABLE IF NOT EXISTS rv (v TEXT PRIMARY KEY, doc TEXT NOT NULL, abre INTEGER NOT NULL, cierra INTEGER NOT NULL, usado INTEGER NOT NULL DEFAULT 0, "
    + "orden TEXT NOT NULL DEFAULT '')");
  // `nota`: de 1 a 10, o 0 = «no la pondría»
  sql.exec('CREATE TABLE IF NOT EXISTS rv_voto (v TEXT NOT NULL, quien TEXT NOT NULL, c TEXT NOT NULL, nota INTEGER NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (v, quien, c))');
  // ✍️ los de las notas a mano (`quien`: «m:<nombre plegado>», con su `nombre`) y lo que Dlx dijo de cada votante: si sabe de rap
  sql.exec("CREATE TABLE IF NOT EXISTS rv_gente (v TEXT NOT NULL, quien TEXT NOT NULL, nombre TEXT NOT NULL DEFAULT '', sabe INTEGER NOT NULL, t INTEGER NOT NULL, PRIMARY KEY (v, quien))");
  // quien ya envió (o, en el caso de Dlx, miró el resultado sin votar: `miro`)
  sql.exec('CREATE TABLE IF NOT EXISTS rv_listo (v TEXT NOT NULL, quien TEXT NOT NULL, t INTEGER NOT NULL, miro INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (v, quien))');
}

// ── la cuenta ────────────────────────────────────────────────────────────────────────────────────────────────────────────
const media = (xs) => xs.reduce((a, x) => a + x, 0) / (xs.length || 1);
const desvio = (xs) => { const m = media(xs); return Math.sqrt(media(xs.map((x) => (x - m) ** 2))); };
const r2 = (x) => Math.round(x * 100) / 100;
/**
 * 🧮 El ranking: `cs` `[{id}]` y `votos` `[{quien, c, nota}]` → `[{id, nota, cruda, n, no, desvio, dividida}]`, la mejor primero.
 *
 * EL PROMEDIO AJUSTADO: hay quien pone todo 10 y quien no pasa del 6, así que cada nota se mira contra las de ESA persona
 * (cuánto por encima o por debajo de su promedio) y se vuelve a la escala de todos. El desvío de cada uno se acerca al de todos
 * cuanto menos votó: el que puso 9, 9, 9 y 10 no hace que ese 10 valga como el de quien usó toda la escala, y el que puso todo
 * igual no mueve nada. «No la pondría» entra como un 0. Pura.
 */
export function ranking(cs, votos) {
  const ids = new Set(cs.map((c) => c.id)), por = {};
  for (const v of votos) if (ids.has(v.c)) (por[v.quien] = por[v.quien] || []).push(v);
  const min = Math.min(MIN_NOTAS, cs.length);
  const validos = Object.values(por).filter((xs) => xs.length >= min);
  const todas = validos.flat().map((v) => v.nota);
  const G = media(todas), S = desvio(todas), aj = {}, crudas = {};
  for (const xs of validos) {
    const ns = xs.map((v) => v.nota), m = media(ns);
    const s = Math.sqrt((ns.length * desvio(ns) ** 2 + 3 * S ** 2) / (ns.length + 3));
    for (const v of xs) {
      (aj[v.c] = aj[v.c] || []).push(Math.max(0, Math.min(10, s > 0 ? G + ((v.nota - m) / s) * S : G)));
      (crudas[v.c] = crudas[v.c] || []).push(v.nota);
    }
  }
  return cs.map((c) => {
    const a = aj[c.id] || [], k = crudas[c.id] || [], d = a.length > 1 ? desvio(a) : 0;
    return { id: c.id, nota: a.length ? r2(media(a)) : null, cruda: k.length ? r2(media(k)) : null, n: k.length, no: k.filter((x) => x === 0).length,
      desvio: r2(d), dividida: a.length >= 3 && d >= DIVIDIDA };
  }).sort((a, b) => (b.nota == null ? -1 : b.nota) - (a.nota == null ? -1 : a.nota) || a.no - b.no || (b.cruda || 0) - (a.cruda || 0));
}

/**
 * ✍️ Las notas que alguien mandó por mensaje, pegadas tal cual → `{notas: {<id>: nota}, sobra: [renglones que no se entendieron]}`.
 * Vale «1. 8», «#1: 8/10», «Minuto 1 = 8,5», «1: 8, 2: 9», «Chico 9» (por el nombre, si tiene una sola), «3: no la pondría» y la
 * lista pelada «8 9 7…», que va en el orden `alreves` (como salen en el video, del último al #1) o del #1 para abajo. `num` es el
 * número que se ve en el video. Nunca adivina: lo que no se entiende vuelve en `sobra`. Pura.
 */
export function leerNotas(texto, cs, alreves = false) {
  const porNum = new Map(cs.map((c) => [c.num, c])), notas = {}, sobra = [];
  const NO = /\bno\s+(?:la|lo)\s+pon(?:dria|dría|go)\b|\bno\s+va\b/i, N = '(\\d{1,2}(?:[.,]\\d{1,2})?)\\s*(?:\\/\\s*10)?';
  const nota = (s) => { const x = Number(String(s).replace(',', '.')); return x >= 0 && x <= 10 ? Math.round(x * 10) / 10 : null; };
  // «1: 8, 2: 9» en un renglón son dos
  const ls = String(texto || '').replace(/[,;]\s*(?=#?\d{1,2}\s*[:=)])/g, '\n').split(/[\n;]/).map((x) => x.replace(/[*_~`|]/g, '').replace(/[–—]|->|→/g, '-').trim()).filter(Boolean);
  // la lista pelada: sólo números
  const solos = ls.every((l) => /^[\d\s.,/]+$/.test(l)) ? ls : null;
  const pegados = solos && solos.length > 2 && solos.every((l, i) => new RegExp('^' + (i + 1) + '\\s*[.,]\\s*\\d{1,2}(?:[.,]\\d)?(?:\\/10)?$').test(l));
  if (solos && !pegados && !solos.some((l) => /^\d{1,2}[.,]?\s+\d/.test(l) && solos.length > 2)) {
    const t = solos.join('\n').replace(/\/\s*10\b/g, '');
    const xs = (/\s/.test(t) ? t.replace(/,(?=\s)/g, ' ').split(/\s+/) : t.split(',')).filter(Boolean);
    const orden = cs.slice().sort((a, b) => (alreves ? b.num - a.num : a.num - b.num));
    xs.forEach((x, i) => { const y = /^\d{1,2}(?:[.,]\d{1,2})?$/.test(x) ? nota(x) : null; if (orden[i] && y !== null) notas[orden[i].id] = y; else sobra.push(x); });
    return { notas, sobra, pelada: true };
  }
  for (const l of ls) {
    const no = NO.test(l), fin = new RegExp('(?:^|[^\\d.,])' + N + '\\s*(?:pts?|puntos)?\\.?\\s*$', 'i').exec(l);
    const m = /^(?:[a-záéíóúñ]+\s*)?(?:n[°º.]?\s*)?#?\s*(\d{1,2})\s*(?:[°º]\s*)?(?:[.,:=)\-]|\s)\s*(.*)$/i.exec(l);
    let c = null, y = null;
    if (m && porNum.has(Number(m[1])) && m[2]) {
      c = porNum.get(Number(m[1]));
      const solo = new RegExp('^[\\s:=)\\-.]*' + N).exec(m[2]);
      y = no ? 0 : solo ? nota(solo[1]) : fin ? nota(fin[1]) : null;
    } else {
      // por el nombre: sólo si hay una única rima de alguien que se llame así en el renglón
      const de = plegar(l.replace(/[\d.,/]+/g, ' ')), xs = cs.filter((x) => plegar(x.quien).length > 1 && de.includes(plegar(x.quien)));
      const largo = Math.max(0, ...xs.map((x) => plegar(x.quien).length)), ys = xs.filter((x) => plegar(x.quien).length === largo);
      if (ys.length === 1) { c = ys[0]; y = no ? 0 : fin ? nota(fin[1]) : null; }
    }
    if (c && y !== null) notas[c.id] = y; else sobra.push(l.slice(0, 120));
  }
  return { notas, sobra };
}

/** El documento del motor, como se guarda, o `{error}`. Pura. */
/** 📋 Una lista de rimas pegada (28/12/2026): «Norte: la rima, minuto 4:12», una por renglón. `sobra`: lo que no se entendió */
export function leerRimas(texto) {
  const rimas = [], sobra = [];
  for (const crudo of String(texto || '').slice(0, 12000).split(/\n/)) {
    const l = crudo.replace(/[*_~`|<>]/g, '').replace(/\s+/g, ' ').trim();
    if (!l) continue;
    const m = /^(?:\d{1,2}\s*[.)-]\s*)?([^:]{2,60}):\s*(.+)$/.exec(l);
    const h = m && /^(.*?)[,.;(\s]*\bmin(?:uto)?\.?\s*(\d{1,3}:\d{2})\)?\.?$/i.exec(m[2]), letra = m ? (h ? h[1] : m[2]).replace(/^["«“']+|["»”']+$/g, '').trim().slice(0, 700) : '';
    if (!letra || rimas.length >= MAX_CANDIDATAS) { if (sobra.length < 12) sobra.push(l.slice(0, 120)); continue; }
    rimas.push({ quien: m[1].trim(), letra, min: h ? h[2] : '' });
  }
  return { rimas, sobra };
}
/** Abre una votación con esa lista, sin audio. Sin `guardar` sólo dice cómo se leyó. No es de ningún video: no toca R2 */
export async function pegar(o, d, ahora = Date.now()) {
  const L = leerRimas(d.texto), dias = Number(d.dias) || 3;
  if (d.guardar !== true) return Object.assign({ ok: true }, L);
  if (L.rimas.length < 2) return { error: 'pocas_rimas' };
  if (!(dias > 0 && dias <= 30)) return { error: 'faltan datos' };
  const n = Math.max(0, ...o.sql.exec("SELECT v FROM rv WHERE v LIKE 'lista-%'").toArray().map((x) => Number(x.v.slice(6)) || 0)) + 1, v = 'lista-' + n;
  const dir = (o.leer('roles_dir') || {}).dir || [];
  const doc = { v: 1, id: v, nombre: String(d.nombre || '').replace(/[<>]/g, '').trim().slice(0, 90) || 'Rimas pegadas ' + n, t: ahora, candidatas: L.rimas.map((x, i) => {
    const q = plegar(x.quien), ids = dir.filter((y) => q && [y.n, y.k].some((z) => plegar(z) === q)).map((y) => String(y.id));
    return { id: v + ':' + (i + 1), quien: x.quien, ids: ids.length === 1 ? ids : [], ev: x.min ? 'Minuto ' + x.min : '', letra: x.letra, dur: 0, audio: '', s: 0, num: i + 1 };
  }) };
  o.sql.exec('INSERT INTO rv (v, doc, abre, cierra) VALUES (?, ?, ?, ?)', v, JSON.stringify(doc), ahora, ahora + dias * DIA);
  return { ok: true, v };
}
const pegada = (v) => String(v).startsWith('lista-');

export function limpiarDoc(d, v) {
  if (!d || typeof d !== 'object' || d.v !== 1 || d.id !== v || !Array.isArray(d.candidatas)) return { error: 'formato' };
  const cs = [], vistos = new Set();
  for (const [i, c] of d.candidatas.slice(0, MAX_CANDIDATAS).entries()) {
    const id = String((c && c.id) || '');
    if (!id || id.length > 200 || vistos.has(id) || !CLAVE_AUDIO.test(String(c.audio || '')) || !(Number(c.s) > 0)) continue;
    vistos.add(id);
    cs.push({ id, quien: String(c.quien || '').slice(0, 60), ids: (Array.isArray(c.ids) ? c.ids : []).map(String).filter((x) => ID.test(x)).slice(0, 8),
      ev: String(c.ev || '').slice(0, 120), letra: String(c.letra || '').slice(0, 700), dur: Math.max(0, Math.round(Number(c.dur) || 0)),
      audio: String(c.audio), s: Math.round(Number(c.s)), num: Number.isInteger(c.num) && c.num > 0 ? c.num : i + 1 });
  }
  return cs.length < 2 ? { error: 'vacia' } : { v: 1, id: v, nombre: String(d.nombre || v).slice(0, 90), t: Number(d.t) || 0, candidatas: cs };
}

// ── el objeto ────────────────────────────────────────────────────────────────────────────────────────────────────────────
/** ¿Puede votar? El dueño, el staff de la página o la Directiva (`dir`, lo que dijo Discord). `null`: Discord no contestó. */
export function puede(o, quien, dir, dueno) {
  if (!ID.test(String(quien || ''))) return false;
  if (quien === dueno) return true;
  if (o.rolesPanelDe && o.rolesPanelDe(quien).length) return true;
  if (((o.leer('staffweb') || {}).miembros || []).some((m) => String(m && (m.id || m)) === quien)) return true;
  return dir === true ? true : dir === false ? false : null;
}
const filaDe = (o, v) => { const f = uno(o, 'SELECT * FROM rv WHERE v = ?', v); return f ? Object.assign({}, f, { doc: JSON.parse(f.doc) }) : null; };
/** ¿es suya? Por su cuenta o, si el motor no la supo, por su nombre en la Liga */
export function esSuya(o, c, quien) {
  if ((c.ids || []).includes(quien)) return true;
  const de = plegar(c.quien);
  if (quien.startsWith('m:')) return !!de && quien === 'm:' + de;
  const k = o.claveDe ? o.claveDe(quien) : '', dir = ((o.leer('roles_dir') || {}).dir || []).find((x) => x.id === quien);
  return !!de && [k, dir && dir.k, dir && dir.n].some((x) => x && plegar(x) === de);
}
/** Los votos que cuentan. Si alguien mandó sus notas a mano y además votó en la página, valen las de la página. */
function votosDe(o, v) {
  const vs = o.sql.exec('SELECT quien, c, nota FROM rv_voto WHERE v = ?', v).toArray();
  const web = new Set([...new Set(vs.map((x) => x.quien))].filter((q) => ID.test(q)).map((q) => 'm:' + plegar(o.nombrePor ? o.nombrePor(q) : '')));
  return vs.filter((x) => !web.has(x.quien));
}
/** Quiénes no saben de rap, según Dlx */
const noSaben = (o, v) => new Set(o.sql.exec('SELECT quien FROM rv_gente WHERE v = ? AND sabe = 0', v).toArray().map((x) => x.quien));
const listoDe = (o, v, quien) => !!uno(o, 'SELECT 1 AS x FROM rv_listo WHERE v = ? AND quien = ?', v, quien);

/** Lo que ve quien vota. Con la clave de R2 del audio adentro (`a`): el Worker la sella antes de contestar. */
export async function ver(o, d, ahora = Date.now()) {
  const f = filaDe(o, d.v);
  if (!f) return { error: 'no_existe' };
  const cs = f.doc.candidatas, mias = cs.filter((c) => !esSuya(o, c, d.quien));
  const notas = Object.fromEntries(o.sql.exec('SELECT c, nota FROM rv_voto WHERE v = ? AND quien = ?', d.v, d.quien).toArray().map((x) => [x.c, x.nota]));
  const listo = listoDe(o, d.v, d.quien), cerrada = ahora >= f.cierra;
  const fs = await Promise.all(mias.map(async (c) => ({ c: await ficha(o.env.DISCORD_TOKEN, d.v, d.quien, c.id), letra: c.letra, dur: c.dur,
    nota: c.id in notas ? notas[c.id] : null, a: c.audio ? { k: c.audio, s: c.s } : null })));
  const out = { ok: true, v: d.v, nombre: f.doc.nombre, cierra: f.cierra, cerrada, enviada: listo, tuyas: cs.length - mias.length,
    rimas: fs.sort((x, y) => (x.c < y.c ? -1 : 1)) };
  if (listo || cerrada) {
    // ya no puede cambiar nada: ahora sí, de quién es cada una y cómo van, sin decir quién votó qué
    const por = Object.fromEntries(cs.map((c) => [c.id, c]));
    out.resultado = ranking(cs, votosDe(o, d.v)).map((x) => ({ quien: por[x.id].quien, ev: por[x.id].ev, nota: x.nota, n: x.n, no: x.no,
      tuya: x.id in notas ? notas[x.id] : null }));
    out.votaron = new Set(votosDe(o, d.v).map((x) => x.quien)).size;
  }
  return out;
}

/** Guarda una nota al tocarla: `{v, quien, c: la ficha, nota: 1..10 | 0 | null}` */
export async function votar(o, d, ahora = Date.now()) {
  const f = filaDe(o, d.v);
  if (!f) return { error: 'no_existe' };
  if (ahora >= f.cierra) return { error: 'cerrada' };
  if (listoDe(o, d.v, d.quien)) return { error: 'enviada' };
  if (d.nota !== null && !(Number.isInteger(d.nota) && d.nota >= 0 && d.nota <= 10)) return { error: 'nota' };
  for (const c of f.doc.candidatas) {
    if ((await ficha(o.env.DISCORD_TOKEN, d.v, d.quien, c.id)) !== d.c) continue;
    if (esSuya(o, c, d.quien)) return { error: 'tuya' };
    // entre medio pudo enviar desde otro teléfono
    if (listoDe(o, d.v, d.quien)) return { error: 'enviada' };
    if (d.nota === null) o.sql.exec('DELETE FROM rv_voto WHERE v = ? AND quien = ? AND c = ?', d.v, d.quien, c.id);
    else o.sql.exec('INSERT OR REPLACE INTO rv_voto (v, quien, c, nota, t) VALUES (?, ?, ?, ?, ?)', d.v, d.quien, c.id, d.nota, ahora);
    return { ok: true };
  }
  return { error: 'no_existe' };
}

/** «Enviar»: con todas puestas. Desde ahí no se cambian, y se ve cómo van. */
export async function enviar(o, d, ahora = Date.now()) {
  const f = filaDe(o, d.v);
  if (!f) return { error: 'no_existe' };
  if (ahora >= f.cierra) return { error: 'cerrada' };
  const si = new Set(o.sql.exec('SELECT c FROM rv_voto WHERE v = ? AND quien = ?', d.v, d.quien).toArray().map((x) => x.c));
  const faltan = f.doc.candidatas.filter((c) => !esSuya(o, c, d.quien) && !si.has(c.id)).length;
  if (faltan) return { error: 'faltan', faltan };
  o.sql.exec('INSERT OR IGNORE INTO rv_listo (v, quien, t) VALUES (?, ?, ?)', d.v, d.quien, ahora);
  return ver(o, d, ahora);
}

// ── lo del dueño ─────────────────────────────────────────────────────────────────────────────────────────────────────────
async function leerJson(o, k) {
  const x = await o.env.CARTAS.get(k);
  return x ? JSON.parse(await x.text()) : null;
}
const guardarJson = (o, k, x) => o.env.CARTAS.put(k, JSON.stringify(x), { httpMetadata: { contentType: 'application/json' } });
/** Quién votó y por dónde va, sin qué puso. `miro`: Dlx, que eligió ver el resultado sin votar, no cuenta */
const progreso = (o, v, f) => {
  const envio = new Set(o.sql.exec('SELECT quien FROM rv_listo WHERE v = ? AND miro = 0', v).toArray().map((x) => x.quien));
  const g = new Map(o.sql.exec('SELECT quien, nombre, sabe FROM rv_gente WHERE v = ?', v).toArray().map((x) => [x.quien, x]));
  return o.sql.exec('SELECT quien, COUNT(*) AS n FROM rv_voto WHERE v = ? GROUP BY quien', v).toArray()
    .map((x) => { const y = g.get(x.quien), mano = x.quien.startsWith('m:');
      return { q: x.quien, n: mano ? (y || {}).nombre || '' : o.nombrePor ? o.nombrePor(x.quien) : '', mano, sabe: !y || !!y.sabe, hechas: x.n,
        de: f.doc.candidatas.filter((c) => !esSuya(o, c, x.quien)).length, envio: mano || envio.has(x.quien) }; })
    .sort((a, b) => b.envio - a.envio || b.hechas - a.hechas);
};
export async function lista(o, dueno, ahora = Date.now()) {
  let idx = null, mal = false;
  try { idx = o.env.DISCORD_TOKEN && o.env.CARTAS ? await leerJson(o, await claveIndice(o.env.DISCORD_TOKEN)) : null; } catch (e) { mal = true; }
  const de = new Map(((idx && idx.videos) || []).filter((x) => x && VIDEO.test(String(x.id))).map((x) => [x.id, x]));
  const votaciones = o.sql.exec('SELECT v FROM rv ORDER BY abre DESC LIMIT 30').toArray().map(({ v }) => {
    const f = filaDe(o, v), m = de.get(v);
    de.delete(v);
    return { v, nombre: f.doc.nombre, n: f.doc.candidatas.length, abre: f.abre, cierra: f.cierra, cerrada: ahora >= f.cierra, usado: f.usado, pegada: pegada(v),
      votantes: progreso(o, v, f), listo: listoDe(o, v, dueno), nueva: !!(m && m.t > f.doc.t) };
  });
  return { ok: true, mal, gente: VG.panel(o, ahora), votaciones, sin_abrir: [...de.values()].sort((a, b) => (b.t || 0) - (a.t || 0)).slice(0, 12)
    .map((x) => ({ v: x.id, nombre: String(x.nombre || x.id).slice(0, 90), n: Number(x.n) || 0, t: Number(x.t) || 0 })) };
}

/** Abrirla (o moverle el cierre). `denuevo`: las candidatas cambiaron y ya había votos, se empieza de cero. */
export async function abrir(o, d, ahora = Date.now()) {
  const dias = Number(d.dias);
  if (!VIDEO.test(String(d.v || '')) || !(dias > 0 && dias <= 30)) return { error: 'faltan datos' };
  if (pegada(d.v)) {
    if (!filaDe(o, d.v)) return { error: 'no_existe' };
    o.sql.exec('UPDATE rv SET cierra = ? WHERE v = ?', ahora + dias * DIA, d.v);
    return { ok: true, cierra: ahora + dias * DIA };
  }
  let x = null;
  try { x = await leerJson(o, await claveDoc(o.env.DISCORD_TOKEN, d.v)); } catch (e) { return { error: 'no pude leer las candidatas' }; }
  if (!x) return { error: 'el motor todavía no dejó las candidatas' };
  const doc = limpiarDoc(x, d.v);
  if (doc.error) return doc;
  const f = filaDe(o, d.v), ids = (y) => y.candidatas.map((c) => c.id).sort().join('|'), hay = f ? votosDe(o, d.v).length : 0;
  if (hay && ids(f.doc) !== ids(doc)) {
    if (d.denuevo !== true) return { error: 'cambiaron', votos: hay };
    o.sql.exec('DELETE FROM rv_voto WHERE v = ?', d.v);
    o.sql.exec('DELETE FROM rv_listo WHERE v = ?', d.v);
    o.sql.exec('DELETE FROM rv_gente WHERE v = ?', d.v);
  }
  const cierra = ahora + dias * DIA;
  o.sql.exec('INSERT INTO rv (v, doc, abre, cierra) VALUES (?, ?, ?, ?) ON CONFLICT(v) DO UPDATE SET doc = excluded.doc, cierra = excluded.cierra',
    d.v, JSON.stringify(doc), ahora, cierra);
  return { ok: true, cierra };
}

/**
 * ✍️ Las notas de alguien que las mandó por mensaje: `{nombre, sabe, texto, alreves, guardar}`. Sin `guardar` sólo dice cómo se
 * leyeron, para que Dlx las mire antes. Volver a cargarlas reemplaza las de esa persona.
 */
export function aMano(o, d, ahora = Date.now()) {
  const f = filaDe(o, String(d.v));
  if (!f) return { error: 'no_existe' };
  const nombre = String(d.nombre || '').replace(/\s+/g, ' ').trim().slice(0, 40), quien = 'm:' + plegar(nombre);
  if (quien.length < 4) return { error: 'nombre' };
  const { notas, sobra, pelada } = leerNotas(String(d.texto || '').slice(0, 6000), f.doc.candidatas, d.alreves === true);
  const filas = f.doc.candidatas.slice().sort((a, b) => a.num - b.num).map((c) => ({ num: c.num, quien: c.quien, nota: c.id in notas ? notas[c.id] : null, suya: esSuya(o, c, quien), id: c.id }));
  const van = filas.filter((x) => x.nota !== null && !x.suya), leido = { ok: true, nombre, pelada: !!pelada, sobra: sobra.slice(0, 12), filas: filas.map(({ id, ...x }) => x), n: van.length };
  if (d.guardar !== true) return leido;
  if (van.length < Math.min(MIN_NOTAS, filas.length)) return { error: 'pocas' };
  if (o.sql.exec('SELECT DISTINCT quien FROM rv_voto WHERE v = ?', f.v).toArray().some((x) => ID.test(x.quien) && o.nombrePor && 'm:' + plegar(o.nombrePor(x.quien)) === quien)) return { error: 'ya_voto' };
  o.sql.exec('DELETE FROM rv_voto WHERE v = ? AND quien = ?', f.v, quien);
  for (const x of van) o.sql.exec('INSERT INTO rv_voto (v, quien, c, nota, t) VALUES (?, ?, ?, ?, ?)', f.v, quien, x.id, x.nota, ahora);
  o.sql.exec('INSERT OR REPLACE INTO rv_gente (v, quien, nombre, sabe, t) VALUES (?, ?, ?, ?, ?)', f.v, quien, nombre, d.sabe === false ? 0 : 1, ahora);
  return Object.assign(leido, { guardadas: van.length });
}
/** Si un votante sabe o no de rap (`sabe`), o sacar unas notas cargadas a mano (`quitar`) */
export function votante(o, d, ahora = Date.now()) {
  const v = String(d.v), q = String(d.q || '');
  if (!uno(o, 'SELECT 1 AS x FROM rv_voto WHERE v = ? AND quien = ?', v, q)) return { error: 'no_existe' };
  if (d.quitar === true) {
    if (!q.startsWith('m:')) return { error: 'ése votó en la página' };
    for (const t of ['rv_voto', 'rv_gente']) o.sql.exec(`DELETE FROM ${t} WHERE v = ? AND quien = ?`, v, q);
    return { ok: true };
  }
  o.sql.exec("INSERT INTO rv_gente (v, quien, sabe, t) VALUES (?, ?, ?, ?) ON CONFLICT(v, quien) DO UPDATE SET sabe = excluded.sabe", v, q, d.sabe === false ? 0 : 1, ahora);
  return { ok: true };
}

/** 📊 El resultado. También para Dlx es en ciego: si no votó, tiene que elegir verlo igual (`ver`), y ahí ya no vota. */
export function resultado(o, d, dueno, ahora = Date.now()) {
  const f = filaDe(o, String(d.v));
  if (!f) return { error: 'no_existe' };
  if (ahora < f.cierra && !listoDe(o, f.v, dueno)) {
    if (d.ver !== true) return { ok: true, ciego: true, v: f.v };
    o.sql.exec('INSERT OR IGNORE INTO rv_listo (v, quien, t, miro) VALUES (?, ?, ?, 1)', f.v, dueno, ahora);
    o.sql.exec('DELETE FROM rv_voto WHERE v = ? AND quien = ?', f.v, dueno);
  }
  const por = Object.fromEntries(f.doc.candidatas.map((c) => [c.id, c])), vs = votosDe(o, f.v);
  const antes = f.orden ? JSON.parse(f.orden) : null;
  // 🎓 el mismo ranking, separado: los que saben de rap y los que no. Cada grupo se ajusta contra sí mismo
  const no = noSaben(o, f.v), cuantos = (xs) => new Set(xs.map((x) => x.quien)).size, A = vs.filter((x) => !no.has(x.quien)), B = vs.filter((x) => no.has(x.quien));
  const grupo = (xs) => Object.fromEntries(ranking(f.doc.candidatas, xs).map((x, i) => [x.id, x.nota == null ? null : { nota: x.nota, puesto: i + 1 }]));
  const gA = grupo(A), gB = grupo(B);
  return { ok: true, v: f.v, nombre: f.doc.nombre, cerrada: ahora >= f.cierra, usado: f.usado, votaron: cuantos(vs), saben: cuantos(A), no_saben: cuantos(B),
    // de entrada queda afuera la que la mitad o más «no la pondría»
    filas: ranking(f.doc.candidatas, vs).map((x) => Object.assign(x, { quien: por[x.id].quien, ev: por[x.id].ev, letra: por[x.id].letra, dur: por[x.id].dur, sab: gA[x.id], nos: gB[x.id],
      va: antes ? antes.includes(x.id) : !(x.n && x.no * 2 >= x.n) })) };
}

/**
 * ✅ «Usar este orden»: queda en el `decision.json` de ese video. Se lee, se cambia sólo `orden` y se vuelve a guardar: la letra
 * corregida, lo tachado y las caras siguen. Si lo que hay no se puede leer, no se escribe nada (pisarlo perdería la letra).
 */
export async function usar(o, d, ahora = Date.now()) {
  const f = filaDe(o, String(d.v));
  if (!f) return { error: 'no_existe' };
  if (pegada(f.v)) return { error: 'esa lista no es de un video' };
  const hay = new Set(f.doc.candidatas.map((c) => c.id));
  const orden = [...new Set((Array.isArray(d.orden) ? d.orden : []).map(String))];
  if (!orden.length || orden.some((x) => !hay.has(x))) return { error: 'faltan datos' };
  const k = await claveDecision(o.env.DISCORD_TOKEN, f.v);
  let dec = null;
  try { dec = (await leerJson(o, k)) || {}; } catch (e) { return { error: 'no pude leer la decisión de ese video: no cambié nada' }; }
  if (dec.publicado) return { error: 'ese video ya se publicó' };
  const nueva = Object.assign({}, dec, { orden, ok_dlx: false, votacion: { t: ahora, votaron: new Set(votosDe(o, f.v).map((x) => x.quien)).size } });
  try { await guardarJson(o, k, nueva); } catch (e) { return { error: 'no pude guardarlo' }; }
  o.sql.exec('UPDATE rv SET usado = ?, orden = ? WHERE v = ?', ahora, JSON.stringify(orden), f.v);
  return { ok: true, usado: ahora, n: orden.length, tenia_ok: dec.ok_dlx === true };
}

/** 🗑️ /borrar-mis-datos: sus votos, y sus rimas (tienen su voz) salen de la votación y de R2 */
export async function olvidar(o, quien) {
  tablas(o.sql);
  o.sql.exec('DELETE FROM rv_voto WHERE quien = ?', quien);
  o.sql.exec('DELETE FROM rv_listo WHERE quien = ?', quien);
  o.sql.exec('DELETE FROM rv_gente WHERE quien = ?', quien);
  // y las que Dlx cargó a mano con su nombre
  const dir = ((o.leer('roles_dir') || {}).dir || []).find((x) => x.id === quien);
  for (const m of new Set([o.claveDe && o.claveDe(quien), dir && dir.k, dir && dir.n].map(plegar).filter(Boolean).map((x) => 'm:' + x))) {
    for (const t of ['rv_voto', 'rv_gente']) o.sql.exec(`DELETE FROM ${t} WHERE quien = ?`, m);
  }
  for (const { v } of o.sql.exec('SELECT v FROM rv').toArray()) {
    const f = filaDe(o, v), suyas = f.doc.candidatas.filter((c) => esSuya(o, c, quien));
    if (!suyas.length) continue;
    const doc = Object.assign({}, f.doc, { candidatas: f.doc.candidatas.filter((c) => !suyas.includes(c)) });
    o.sql.exec('UPDATE rv SET doc = ? WHERE v = ?', JSON.stringify(doc), v);
    for (const c of suyas) {
      o.sql.exec('DELETE FROM rv_voto WHERE v = ? AND c = ?', v, c.id);
      if (c.audio) try { await o.env.CARTAS.delete(c.audio); } catch (e) { /* queda con su nombre firmado, que ya no está escrito en ningún lado */ }
    }
    if (!pegada(v)) try { await guardarJson(o, await claveDoc(o.env.DISCORD_TOKEN, v), doc); } catch (e) { /* ídem */ }
  }
}
export function mudar(o, viejo, nuevo) {
  tablas(o.sql);
  for (const t of ['rv_voto', 'rv_listo', 'rv_gente']) {
    o.sql.exec(`UPDATE OR IGNORE ${t} SET quien = ? WHERE quien = ?`, nuevo, viejo);
    o.sql.exec(`DELETE FROM ${t} WHERE quien = ?`, viejo);
  }
  o.sql.exec('UPDATE rv SET doc = replace(doc, ?, ?)', '"' + viejo + '"', '"' + nuevo + '"');
}

// ── 🎬 LAS MEJORES RIMAS DE CADA VIDEO, PARA LA PÁGINA (27/12/2026): `GET /minutazos` ──────────────────────────────────────
// PÚBLICO Y APAGADO DE FÁBRICA (`POST /minutazos {accion: 'prender' | 'apagar' | 'estado'}`, con la clave del ciclo).
// Sale sólo `{v: el video de YouTube, ks: [el perfil de quien rapeó], t: el segundo exacto, nota}`: ni la letra, ni el nombre, ni
// el evento, ni quién votó. Y sólo lo de una votación CERRADA cuyo video ya se publicó.
// ⚠️ EL SEGUNDO LO SABE EL MOTOR: tiene que dejar en el `decision.json` de R2 `segundos: {<id de la rima>: segundo}`, al lado de
// `publicado`. Sin eso esa rima no sale, en vez de salir con un segundo inventado.
export const PUB = 'minutazos_pub';
export const PUB_VIDEOS = 12;
//: con menos votos que éstos, una nota deja adivinar qué puso cada uno
export const PUB_MIN = 3;
/** ¿Rapeó `nombre` en esa batalla? El id de la rima es `<evento>/<ronda-a-vs-b>@<segundo>`. `null`: el id no dice quiénes. Pura. */
export function enLaBatalla(id, nombre) {
  const clip = String(id).split('/').pop().split('@')[0].replace(/\.\w+$/, '').replace(/__\d+$/, '');
  const [a, b] = clip.split('-vs-').map(plegar), n = plegar(nombre);
  if (!a || !b) return null;
  return !!n && (a.endsWith(n) || b === n || (n.length > 3 && (a.includes(n) || b.includes(n))));
}
export async function publicas(o, ahora = Date.now()) {
  if (!(o.leer(PUB) || {}).on) return { on: 0 };
  const dir = (o.leer('roles_dir') || {}).dir || [], rimas = [];
  const kDe = (id) => (o.claveDe && o.claveDe(id)) || (dir.find((x) => x.id === id) || {}).k || '';
  // 🙈 quien pidió no publicar sus batallas: ni las suyas, ni las de quien rapeó contra esa persona. Si el id no dice quiénes
  // eran, no se puede saber: no sale
  const no = GR.noPublicar(o), nombres = no.flatMap((id) => [kDe(id), (dir.find((x) => x.id === id) || {}).n]).filter(Boolean);
  const privada = (c) => no.some((id) => esSuya(o, c, id)) || (no.length > 0 && enLaBatalla(c.id, '') === null) || nombres.some((n) => enLaBatalla(c.id, n));
  for (const { v } of o.sql.exec('SELECT v FROM rv WHERE cierra <= ? ORDER BY cierra DESC LIMIT ?', ahora, PUB_VIDEOS).toArray()) {
    let dec = null;
    try { dec = await leerJson(o, await claveDecision(o.env.DISCORD_TOKEN, v)); } catch (e) { dec = null; }
    const yt = String(((dec || {}).publicado || {}).id || ''), seg = (dec || {}).segundos;
    if (!/^[\w-]{11}$/.test(yt) || !seg || typeof seg !== 'object') continue;
    const f = filaDe(o, v), por = Object.fromEntries(f.doc.candidatas.map((c) => [c.id, c]));
    for (const x of ranking(f.doc.candidatas, votosDe(o, v))) {
      const c = por[x.id], t = Object.hasOwn(seg, x.id) ? seg[x.id] : null, ks = [...new Set((c.ids || []).map(kDe).filter(Boolean))];
      if (x.nota == null || x.n < PUB_MIN || typeof t !== 'number' || !(t >= 0) || !ks.length || privada(c)) continue;
      rimas.push({ v: yt, ks, t: Math.floor(t), nota: x.nota });
    }
  }
  return { on: 1, rimas };
}

/** Lo del objeto (`/rv-…`). `quien` ya lo comprobó el Worker; `dir`, lo que Discord dijo de su rol. */
export async function rutaObjeto(o, req, camino, dueno) {
  const d = await req.json().catch(() => null);
  // 🎬 lo público de los minutazos: sin nadie detrás. Los dos los pide el Worker, y el interruptor sólo con la clave del ciclo
  if (camino === '/rv-publicas') { tablas(o.sql); return json(await publicas(o)); }
  if (camino === '/rv-publicar') {
    if (d && typeof d.on === 'boolean') o.guardar(PUB, { on: d.on });
    return json({ ok: true, on: !!(o.leer(PUB) || {}).on });
  }
  if (!d || typeof d !== 'object' || !ID.test(String(d.quien || ''))) return json({ error: 'faltan datos' }, 400);
  tablas(o.sql);
  if (camino === '/rv-dueno') {
    if (d.quien !== dueno) return json({ error: 'no' }, 403);
    if (d.op === 'resultado') return json(resultado(o, d, dueno));
    if (d.op === 'a_mano' && d.guardar !== true) return json(aMano(o, d));
    if (d.op === 'pegar' && d.guardar !== true) return json(await pegar(o, d));
    let r = null;
    if (d.op === 'a_mano') r = aMano(o, d);
    else if (d.op === 'votante') r = votante(o, d);
    else if (d.op === 'pegar') r = await pegar(o, d);
    else if (d.op === 'abrir') r = await abrir(o, d);
    else if (d.op === 'usar') r = await usar(o, d);
    else if (d.op === 'cero') { ['rv_voto', 'rv_listo', 'rv_gente'].forEach((t) => o.sql.exec('DELETE FROM ' + t + ' WHERE v = ?', String(d.v))); r = filaDe(o, String(d.v)) ? { ok: true } : { error: 'no_existe' }; }
    else if (d.op === 'cerrar') { o.sql.exec('UPDATE rv SET cierra = ? WHERE v = ? AND cierra > ?', Date.now(), String(d.v), Date.now()); r = { ok: true }; }
    else if (d.op !== 'lista') return json({ error: 'faltan datos' }, 400);
    return json(r && !r.ok ? r : Object.assign(await lista(o, dueno), r || {}));
  }
  const p = puede(o, d.quien, d.dir, dueno);
  if (!p) return json({ error: p === null ? 'discord' : 'no' }, p === null ? 503 : 403);
  if (!VIDEO.test(String(d.v || ''))) return json({ error: 'no_existe' }, 404);
  const r = camino === '/rv-ver' ? await ver(o, d) : camino === '/rv-votar' ? await votar(o, d) : camino === '/rv-enviar' ? await enviar(o, d) : { error: 'ruta' };
  return json(r, r.error === 'no_existe' ? 404 : 200);
}

// ── el Worker ────────────────────────────────────────────────────────────────────────────────────────────────────────────
const _dir = new Map();
/** ¿Tiene el rol de la Directiva en DRA? Se le pregunta a Discord, con 5 minutos de memoria. `null`: no contestó. */
export async function esDirectiva(env, quien, ahora = Date.now(), pedir = fetch) {
  const m = _dir.get(quien);
  if (m && ahora - m.t < 5 * 60000) return m.si;
  if (!env.DISCORD_TOKEN) return null;
  try {
    const r = await pedir(`https://discord.com/api/v10/guilds/${GUILD}/members/${quien}`,
      { headers: { Authorization: 'Bot ' + env.DISCORD_TOKEN, 'User-Agent': 'DiscordBot (https://underlegends.pages.dev, 1)' } });
    if (!r.ok && r.status !== 404) return null;
    const si = r.ok && ((await r.json()).roles || []).map(String).includes(DIRECTIVA);
    if (_dir.size > 200) _dir.clear();
    _dir.set(quien, { t: ahora, si });
    return si;
  } catch (e) { return null; }
}
/** Para las pruebas */
export function olvidarMemo() { _dir.clear(); }

/** `GET /minutazos`, para la página; `POST`, el interruptor, con la clave del ciclo. */
export async function rutaPublica(req, env, esCiclo) {
  if (req.method !== 'GET' && req.method !== 'POST') return json({ error: 'método' }, 405);
  if (req.method === 'POST' && !esCiclo) return json({ error: 'no' }, 403);
  if (!env.AVISOS) return json({ error: 'sin objeto' }, 503);
  const al = (que, d) => env.AVISOS.get(env.AVISOS.idFromName('liga')).fetch('https://avisos/rv-' + que,
    { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(d) });
  if (req.method === 'GET') {
    const r = await al('publicas', {});
    return new Response(r.body, { status: r.status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': r.ok ? 'public, max-age=300' : 'no-store' } });
  }
  const a = String(((await req.json().catch(() => null)) || {}).accion || 'estado');
  if (!['prender', 'apagar', 'estado'].includes(a)) return json({ error: 'faltan datos' }, 400);
  return al('publicar', a === 'estado' ? {} : { on: a === 'prender' });
}

/** `GET /voto?v=` · `POST /voto/votar` · `POST /voto/enviar` · `GET /voto/a/<sello>` · `POST /voto/dueno` (sólo Dlx). */
export async function ruta(req, env, sesionDe, dueno, pedir = fetch) {
  const u = new URL(req.url), p = u.pathname;
  // el audio: el mismo sello y el mismo Range que los eventos grabados (vence a las 2 h), pero sólo lo de `voto/`
  if (p.startsWith('/voto/a/')) return GR.servir(req, env, p.slice('/voto/a/'.length), Date.now(), pedir, CLAVE_AUDIO);
  const x = { '/voto': ['GET', '/rv-ver'], '/voto/votar': ['POST', '/rv-votar'], '/voto/enviar': ['POST', '/rv-enviar'], '/voto/dueno': ['POST', '/rv-dueno'] }[p];
  if (!x) return json({ error: 'ruta' }, 404);
  if (req.method !== x[0]) return json({ error: 'método' }, 405);
  if (!env.AVISOS || !env.DISCORD_TOKEN) return json({ error: 'sin objeto' }, 503);
  let d = { v: u.searchParams.get('v') || '' };
  if (x[0] === 'POST') {
    const crudo = await req.text();
    if (crudo.length > 20000) return json({ error: 'demasiado grande' }, 413);
    try { d = JSON.parse(crudo || '{}'); } catch (e) { d = null; }
    if (!d || typeof d !== 'object') return json({ error: 'faltan datos' }, 400);
  }
  const quien = await sesionDe(env, req);
  if (!quien) return json({ error: 'sin_sesion' }, 401);
  if (p === '/voto/dueno' && quien !== dueno) {
    console.warn('[seguridad] la votación de las rimas la pidió alguien que no es el dueño');
    return json({ error: 'no' }, 403);
  }
  const va = p === '/voto/dueno'
    ? { op: String(d.op || 'lista'), v: String(d.v || ''), dias: Number(d.dias), denuevo: d.denuevo === true, ver: d.ver === true, orden: d.orden,
      nombre: String(d.nombre || ''), sabe: d.sabe !== false, texto: String(d.texto || ''), alreves: d.alreves === true, guardar: d.guardar === true,
      q: String(d.q || ''), quitar: d.quitar === true }
    : { v: String(d.v || ''), c: String(d.c || ''), nota: d.nota === null ? null : Number(d.nota), dir: quien === dueno ? false : await esDirectiva(env, quien, Date.now(), pedir) };
  const r = await env.AVISOS.get(env.AVISOS.idFromName('liga')).fetch('https://avisos' + x[1], { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify(Object.assign(va, { quien })) });
  const j = await r.json().catch(() => ({ error: 'objeto' }));
  for (const y of (j && j.rimas) || []) {
    y.audio = y.a ? '/api/voto/a/' + (await GR.sellar({ b: 'c', k: y.a.k, s: y.a.s, ct: 'audio/mp4' }, env.DISCORD_TOKEN)) : '';
    delete y.a;
  }
  return json(j, r.status);
}
