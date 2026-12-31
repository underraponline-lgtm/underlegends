// 👣 EL CAMINO DE CADA UNO: QUÉ ACCIÓN LLEVA A CUÁL (25/12/2026).
//
// Dlx: *«necesitamos traquear todo, toda acción que lleve a otra acción, correlación… para saber qué hace la gente, qué es lo
// que falta, qué es lo que llama la atención»*. Preguntó cuántos se verificaron y cuántos entraron a la página por un Drop
// del chat, y no se podía contestar: `clics` decía cuántas veces se toca cada botón y `acciones` quién hizo qué cosa ese DÍA,
// pero nada decía EN QUÉ ORDEN. Esto guarda el orden.
//
// QUÉ SE GUARDA (tabla `pasos`): una fila por paso, con su hora.
//   q     de quién: su Discord ID, o `s:<código al azar de la pestaña>` si no entró con su cuenta (nunca se sabe quién es)
//   n     el lugar del paso en su día
//   por   'web' (la página) o 'bot' (Discord)
//   que   el paso: «ranking:ver llave», «eventos:· abre», «llega:instagram.com», «discord:btn dc»
//   lu    en qué servidor de Discord fue, si fue ahí
// Y `confirmado`: lo que se confirma de verdad y no es un toque (ese día compitió, lo verificaron, cazó a un Buscado o cumplió
// una misión). Las Tareas del Pase no se copian: ya están en `pase_hecho`, y el resumen las lee de ahí.
//   👀 `ver:` y `toca:` (web/src/visto.js) dicen qué bloque tuvo a la vista: sólo para `embudo()`. En «qué hacen después», «dónde
//   se van» y lo demás no entran: mirar no es hacer, y taparían lo que sí.
//
// ⚠️ LO QUE NO: lo que alguien escribe (ni en un campo, ni en un chat), ni Dlx, ni los bots, ni los robots de las pruebas.
// ⚠️ Una pestaña sin cuenta que después entra con Discord NO se junta con su nombre: su camino termina en «cuenta:· entra
//    con su cuenta» y el de la persona arranca aparte. Lo de antes sigue sin decir quién era (lo promete /privacidad).
// ⚠️ «VAN JUNTOS» NO ES «LO CAUSÓ»: quien vota también es quien más compite. `correlacion()` lo compara con quien estuvo
//    activo y no lo hizo, que es lo más cerca que se llega sin una prueba A/B.
//
// 💸 Un paso es UNA fila (la clave empieza por el día: leer una semana es un tramo seguido, sin índice aparte). Los de la página
// viajan con los toques, que ya salían de a tandas: no hay un pedido por paso. El segundo índice (`pasos_q`) es para una
// persona sola: con la temporada entera, buscarla día por día eran 200 consultas.
//
// 📚 CUÁNTO DURA (25/12/2026, Dlx: «que dura 35 días… debería de durar la temporada completa. Y también algo histórico»):
//   · el camino de cada persona, mientras dura la temporada. Al cambiar de temporada quedan `CIERRE_DIAS` para pedir algo de
//     alguien, y se borra (Dlx, el mismo día: «al final de la temporada no tengamos el dato individual de cada uno… es mejor
//     que haya como un resumen, y que separemos diferentes people: con tarjeta, competitivas, que están en el top, del crew»)
//   · y para siempre, una foto de cada semana y una de la temporada (`camino_sem`), por GRUPOS de gente (`porGrupos()`):
//     sólo números, nunca de quién
//: el techo, por si una temporada no cierra: son 6 meses. Lo dice /privacidad
export const PASOS_DIAS = 200;
//: «qué va junto con qué» y los Drops del chat miran esto: lo de hace medio año ya no dice cómo es la gente hoy
export const JUNTO_DIAS = 90;
//: lo que queda después de cerrar la temporada, antes de borrar lo de cada uno (lo que miran las cuentas del Dashboard)
export const CIERRE_DIAS = 35;
//: con menos gente que esto, de un grupo se guarda sólo cuántos eran: con tres, «qué hacen» diría quién
export const MIN_GRUPO = 5;
//: la foto de la temporada mira hasta acá, de lo más nuevo para atrás: el objeto tiene 128 MB (`r.dias` dice cuántos entraron)
export const MAX_FOTO = 120000;
/** pasos por persona (o pestaña) y por día, y de todos: arriba de eso es alguien jugando con la ruta */
export const MAX_CADENA = 800;
export const MAX_DIA = 40000;
/** cuánto rato sin hacer nada corta una visita */
export const CORTE_MS = 30 * 60000;
const DIA_MS = 86400000;
const ID = /^[0-9]{5,25}$/;
const PEST = /^[a-z0-9]{10,24}$/;
/** el último paso de una pestaña sin cuenta que entró con Discord */
export const ENTRA = 'cuenta:· entra con su cuenta';

export function tablas(sql) {
  sql.exec("CREATE TABLE IF NOT EXISTS pasos (dia TEXT NOT NULL, q TEXT NOT NULL, n INTEGER NOT NULL, t INTEGER NOT NULL, por TEXT NOT NULL, "
    + "que TEXT NOT NULL, lu TEXT NOT NULL DEFAULT '', PRIMARY KEY (dia, q, n)) WITHOUT ROWID");
  sql.exec('CREATE INDEX IF NOT EXISTS pasos_q ON pasos (q, dia)');
  sql.exec('CREATE TABLE IF NOT EXISTS camino_sem (sem TEXT PRIMARY KEY, j TEXT NOT NULL) WITHOUT ROWID');
  sql.exec('CREATE TABLE IF NOT EXISTS pasos_dia (dia TEXT PRIMARY KEY, n INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID');
  sql.exec('CREATE TABLE IF NOT EXISTS confirmado (dia TEXT NOT NULL, que TEXT NOT NULL, quien TEXT NOT NULL, PRIMARY KEY (dia, que, quien)) WITHOUT ROWID');
}

/** Cuántos pasos van en un día, al momento (una fila) */
export const cuantos = (o, dia) => Number((o.sql.exec('SELECT n FROM pasos_dia WHERE dia = ?', dia).toArray()[0] || {}).n) || 0;

/**
 * 👣 Anota una tanda de pasos: `{quien, k, por, lu, p: [[que, segundos atrás], …]}`. `limpia` valida cada nombre (la misma
 * regla que los toques) y `dia` da el día del este. Devuelve cuántos entraron.
 */
export function anotar(o, d, { limpia, dia, ahora = Date.now() }) {
  const quien = ID.test(String((d && d.quien) || '')) ? String(d.quien) : '';
  const k = PEST.test(String((d && d.k) || '')) ? String(d.k) : '';
  const por = d && d.por === 'bot' ? 'bot' : 'web';
  if (!quien && !k) return 0;
  const lu = /^[A-Za-z0-9 ]{1,12}$/.test(String((d && d.lu) || '')) ? String(d.lu) : '';
  const xs = [];
  for (const x of Array.isArray(d && d.p) ? d.p.slice(0, 60) : []) {
    const que = Array.isArray(x) ? limpia(x[0]) : '';
    if (que) xs.push([que, ahora - Math.max(0, Math.min(3600, Number(x[1]) || 0)) * 1000]);
  }
  if (!xs.length) return 0;
  xs.sort((a, b) => a[1] - b[1]);
  // el día es el de la tanda, no el de cada paso: una tanda que cruza la medianoche queda entera de un solo lado
  const hoy = dia(ahora);
  const total = Number((o.sql.exec('SELECT n FROM pasos_dia WHERE dia = ?', hoy).toArray()[0] || {}).n) || 0;
  if (total >= MAX_DIA) return 0;
  const poner = (q, lista) => {
    const u = o.sql.exec('SELECT n, que FROM pasos WHERE dia = ? AND q = ? ORDER BY n DESC LIMIT 1', hoy, q).toArray()[0];
    let n = u ? Number(u.n) : 0, puse = 0;
    for (const [que, t] of lista) {
      if (n >= MAX_CADENA) break;
      n += 1;
      o.sql.exec('INSERT OR IGNORE INTO pasos (dia, q, n, t, por, que, lu) VALUES (?, ?, ?, ?, ?, ?, ?)', hoy, q, n, t, por, que, lu);
      puse += 1;
    }
    return puse;
  };
  let puse = poner(quien || 's:' + k, xs);
  // 🚪 esta pestaña andaba sin cuenta y acaba de entrar: su camino sin nombre termina ahí, una sola vez
  if (quien && k) {
    const u = o.sql.exec('SELECT que FROM pasos WHERE dia = ? AND q = ? ORDER BY n DESC LIMIT 1', hoy, 's:' + k).toArray()[0];
    if (u && u.que !== ENTRA) puse += poner('s:' + k, [[ENTRA, xs[0][1]]]);
  }
  o.sql.exec('INSERT INTO pasos_dia (dia, n) VALUES (?, ?) ON CONFLICT(dia) DO UPDATE SET n = n + excluded.n', hoy, puse);
  return puse;
}

/** ✅ Algo confirmado de alguien, ese día: 'compitio', 'cazo' y 'mision' (el ciclo) o 'verifico' (entró al directorio de DRA). Una
 *  vez por día. ⚠️ De quien pidió salir, nada: el ciclo manda la temporada entera en cada vuelta y se lo volvía a anotar */
export function hecho(o, quien, que, dia) {
  if (o.esBaja && o.esBaja(quien)) return false;
  if (!ID.test(String(quien || '')) || !/^[a-z]{3,20}$/.test(que) || !/^\d{4}-\d{2}-\d{2}$/.test(String(dia))) return false;
  return (o.sql.exec('INSERT OR IGNORE INTO confirmado (dia, que, quien) VALUES (?, ?, ?)', String(dia), que, String(quien)).rowsWritten || 0) > 0;
}

export function limpiar(o, corte) {
  for (const t of ['pasos', 'pasos_dia', 'confirmado']) o.sql.exec('DELETE FROM ' + t + ' WHERE dia < ?', corte);
}
/** 🗑️ «olvidarme» */
export function olvidar(o, quien) {
  o.sql.exec('DELETE FROM pasos WHERE q = ?', String(quien));
  o.sql.exec('DELETE FROM confirmado WHERE quien = ?', String(quien));
}
/** 🔁 perdió su cuenta y tiene otra: su camino la sigue (los días que ya tenía la nueva, quedan los de la nueva) */
export function mudar(o, viejo, nuevo) {
  o.sql.exec('UPDATE OR IGNORE pasos SET q = ? WHERE q = ?', nuevo, viejo);
  o.sql.exec('DELETE FROM pasos WHERE q = ?', viejo);
  o.sql.exec('UPDATE OR IGNORE confirmado SET quien = ? WHERE quien = ?', nuevo, viejo);
  o.sql.exec('DELETE FROM confirmado WHERE quien = ?', viejo);
}

// ── lo que se lee ────────────────────────────────────────────────────────────────────────────────────────────────

/** Los pasos de cada quien, en orden de hora, cortados en visitas (`CORTE_MS`). Pura: `[{q, xs: [{t, que, por, lu}]}]` */
export function visitas(filas) {
  const de = new Map();
  for (const f of filas) {
    if (!de.has(f.q)) de.set(f.q, []);
    de.get(f.q).push(f);
  }
  const out = [];
  for (const [q, xs] of de) {
    xs.sort((a, b) => a.t - b.t || a.dia.localeCompare(b.dia) || a.n - b.n);
    let v = null;
    for (const x of xs) {
      if (!v || x.t - v.xs[v.xs.length - 1].t > CORTE_MS) { v = { q, xs: [] }; out.push(v); }
      v.xs.push(x);
    }
  }
  return out;
}

const pct = (a, b) => (b ? Math.round((1000 * a) / b) / 10 : 0);
const mayores = (m, n) => [...m.entries()].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0]))).slice(0, n);

/**
 * 👣 QUÉ LLEVA A QUÉ, de unas visitas (pura). Sólo números, nunca quién:
 *   siguen    los pasos más comunes, cada uno con lo que se hace JUSTO DESPUÉS y cuántas veces la visita terminó ahí
 *   llegan    de dónde llegan (un link, otra página, un botón del bot) y qué parte siguió, entró con su cuenta o abrió un Drop
 *   terminan  en qué paso se va la gente
 */
export function camino(vs, { top = 40, sigue = 5 } = {}) {
  const pasos = new Map(), llegan = new Map(), terminan = new Map();
  const gente = new Set(), sin = new Set();
  let total = 0;
  for (const v of vs) {
    (v.q.startsWith('s:') ? sin : gente).add(v.q);
    // el mismo paso varias veces seguidas es uno solo: si no, «Tap → Tap» tapa lo que viene después
    const xs = v.xs.filter((x, i) => !i || x.que !== v.xs[i - 1].que);
    total += v.xs.length;
    xs.forEach((x, i) => {
      if (!pasos.has(x.que)) pasos.set(x.que, { que: x.que, por: x.por, n: 0, qs: new Set(), va: new Map(), fin: 0 });
      const p = pasos.get(x.que);
      p.n += 1; p.qs.add(v.q);
      const s = xs[i + 1];
      if (s) p.va.set(s.que, (p.va.get(s.que) || 0) + 1); else p.fin += 1;
    });
    const u = xs[xs.length - 1];
    if (u && u.que !== ENTRA) terminan.set(u.que, (terminan.get(u.que) || 0) + 1);
    // cada llegada de la visita con lo que pasó DESPUÉS de ella
    v.xs.forEach((x, i) => {
      if (!x.que.startsWith('llega:')) return;
      const de = x.que.slice(6);
      if (!llegan.has(de)) llegan.set(de, { de, n: 0, qs: new Set(), sigue: 0, cuenta: 0, drop: 0 });
      const l = llegan.get(de), desp = v.xs.slice(i + 1);
      l.n += 1; l.qs.add(v.q);
      // siguió: tocó algo o abrió otra parte (la primera pantalla se abre sola)
      if (desp.filter((y) => !/:· abre$/.test(y.que)).length || desp.filter((y) => /:· abre$/.test(y.que)).length > 1) l.sigue += 1;
      if (!v.q.startsWith('s:') || desp.some((y) => y.que === ENTRA)) l.cuenta += 1;
      if (desp.some((y) => /drop/i.test(y.que))) l.drop += 1;
    });
  }
  return {
    personas: gente.size, sin_cuenta: sin.size, visitas: vs.length, pasos: total,
    siguen: [...pasos.values()].sort((a, b) => b.qs.size - a.qs.size || b.n - a.n).slice(0, top)
      .map((p) => ({ que: p.que, por: p.por, personas: p.qs.size, n: p.n, va: mayores(p.va, sigue).map(([q, n]) => [q, n, pct(n, p.n)]), fin: p.fin, fin_p: pct(p.fin, p.n) })),
    llegan: [...llegan.values()].sort((a, b) => b.n - a.n).slice(0, 40)
      .map((l) => ({ de: l.de, n: l.n, personas: l.qs.size, sigue: pct(l.sigue, l.n), cuenta: pct(l.cuenta, l.n), drop: pct(l.drop, l.n) })),
    terminan: mayores(terminan, 20),
  };
}

/** lo que se busca que la gente haga: `[clave, cómo se dice, las acciones que lo cumplen]` */
export const METAS = [
  ['compitio', 'Competir', ['hecho:compitio']],
  ['verifico', 'Verificarse', ['hecho:verifico']],
  ['drop', 'Abrir un Drop', ['web:drop-abrir', 'btn:dd', 'btn:du']],
  ['social', 'Seguir, votar o comentar', ['web:seguir', 'web:votar', 'web:comentar', 'web:felicitar', 'web:qg-votar-web']],
  ['tienda', 'Comprar en la Tienda', ['web:tienda-accion']],
  ['cazo', 'Cazar a un Buscado', ['hecho:cazo']],
  ['cumple', 'Cumplir una misión o Tarea', ['hecho:mision', 'hecho:tarea']],
  ['vuelve', 'Volver otro día', ['*']],
];
//: 👀 los bloques que se miran (`ver()` de web/src/visto.js): `[clave, cómo se dice, lo que confirma que lo logró]`
export const EMBUDOS = [['buscados', 'Los Buscados', 'hecho:cazo'], ['misiones', 'Las Misiones', 'hecho:mision'], ['tareas', 'Las Tareas del Pase', 'hecho:tarea']];
const MIRAR = /^(ver|toca):/;
/** con menos gente que esto, un porcentaje no dice nada */
export const MIN_GENTE = 10;

const numDia = (d) => Math.round(Date.parse(d + 'T12:00:00Z') / DIA_MS);
/**
 * 🔗 QUÉ VA JUNTO CON QUÉ, por día (pura): `filas` son `[quien, dia, que]` (las `acciones` y los `hechos` de `JUNTO_DIAS`). Para cada
 * meta y cada acción: de los que hicieron la acción por primera vez, cuántos hicieron la meta en los `ventana` días SIGUIENTES
 * (`si`), contra los que estuvieron activos y nunca hicieron esa acción (`no`, desde su primer día). `veces` es cuánto más.
 * Quien no tuvo todavía la ventana entera no cuenta: diría «no lo hizo» de alguien que tiene días por delante. Una Tarea no es
 * «volver»: se anota sola, a veces al otro día.
 */
export function correlacion(filas, hasta, { ventana = 7, min = MIN_GENTE, top = 12 } = {}) {
  const num = numDia, fin = num(hasta);
  const de = new Map();            // quien → Map(que → [días en orden])
  for (const [q, dia, que] of filas) {
    if (!de.has(q)) de.set(q, new Map());
    const m = de.get(q);
    if (!m.has(que)) m.set(que, []);
    m.get(que).push(num(dia));
  }
  const acciones = new Set();
  for (const m of de.values()) for (const [k, xs] of m) { xs.sort((a, b) => a - b); acciones.add(k); }
  const out = [];
  for (const [clave, nombre, cumple] of METAS) {
    const dias = new Map();        // quien → días en que cumplió la meta
    for (const [q, m] of de) {
      const s = new Set();
      for (const [k, xs] of m) if (cumple[0] === '*' ? k !== 'hecho:tarea' : cumple.includes(k)) xs.forEach((x) => s.add(x));
      dias.set(q, [...s].sort((a, b) => a - b));
    }
    const despues = (q, d) => dias.get(q).some((x) => x > d && x <= d + ventana);
    const filasM = [];
    for (const a of acciones) {
      if (cumple.includes(a)) continue;
      let si = 0, siN = 0, no = 0, noN = 0;
      for (const [q, m] of de) {
        const xs = m.get(a);
        const d0 = xs ? xs[0] : Math.min(...[...m.values()].map((v) => v[0]));
        if (d0 + ventana > fin) continue;
        if (xs) { siN += 1; if (despues(q, d0)) si += 1; } else { noN += 1; if (despues(q, d0)) no += 1; }
      }
      if (siN < min || noN < min) continue;
      const pSi = pct(si, siN), pNo = pct(no, noN);
      filasM.push({ que: a, personas: siN, si: pSi, no: pNo, veces: pNo ? Math.round((10 * pSi) / pNo) / 10 : null });
    }
    filasM.sort((a, b) => (b.si - b.no) - (a.si - a.no) || b.personas - a.personas);
    out.push({ meta: clave, nombre, mas: filasM.filter((x) => x.si > x.no).slice(0, top), menos: filasM.filter((x) => x.si < x.no).reverse().slice(0, 5) });
  }
  return out;
}

/**
 * 👀 QUIÉN MIRA LOS BUSCADOS, LAS MISIONES Y LAS TAREAS, Y QUIÉN LOS CUMPLE (pura). `filas` son pasos y `hechos`, `[quien, dia, que]`.
 * De cada bloque, cuántas PERSONAS con cuenta: lo vieron; de ésas, lo tocaron, compitieron y lo lograron en los `ventana` días que
 * siguen a verlo (el mismo día cuenta: se mira a la tarde y se compite a la noche). `sin`: pestañas sin cuenta que lo vieron, que no
 * se pueden seguir. Sólo números, nunca quién.
 */
export function embudo(filas, hechos, { ventana = 7 } = {}) {
  const de = new Map();            // «quien|que» → [días]
  for (const [q, dia, que] of hechos) { const k = q + '|' + que; if (!de.has(k)) de.set(k, []); de.get(k).push(numDia(dia)); }
  return EMBUDOS.map(([k, nombre, logro]) => {
    const vio = new Map(), toco = new Set(), sin = new Set();
    for (const f of filas) {
      const toca = f.que === 'toca:' + k;
      if (!toca && f.que !== 'ver:' + k) continue;
      if (f.q.startsWith('s:')) { sin.add(f.q); continue; }
      if (!vio.has(f.q)) vio.set(f.q, new Set());
      vio.get(f.q).add(numDia(f.dia));
      if (toca) toco.add(f.q);
    }
    const luego = (que) => [...vio].filter(([q, ds]) => (de.get(q + '|' + que) || []).some((d) => [...ds].some((v) => d >= v && d <= v + ventana))).length;
    return { k, nombre, vio: vio.size, sin: sin.size, toco: toco.size, compitio: luego('hecho:compitio'), logro: luego(logro) };
  });
}

/** 📬 De cada clase de aviso del hilo: a cuántos les llegó y cuántos hicieron ALGO en las 24 horas siguientes (pura) */
export function trasAviso(envios, filas) {
  const de = new Map();
  for (const f of filas) { if (!de.has(f.q)) de.set(f.q, []); de.get(f.q).push(f); }
  for (const xs of de.values()) xs.sort((a, b) => a.t - b.t);
  const m = new Map();
  for (const e of envios) {
    if (!m.has(e.tipo)) m.set(e.tipo, { tipo: e.tipo, n: 0, hizo: 0, va: new Map() });
    const x = m.get(e.tipo);
    x.n += 1;
    const s = (de.get(e.quien) || []).find((y) => y.t > e.t && y.t <= e.t + DIA_MS);
    if (s) { x.hizo += 1; x.va.set(s.que, (x.va.get(s.que) || 0) + 1); }
  }
  return [...m.values()].sort((a, b) => b.n - a.n).map((x) => ({ tipo: x.tipo, n: x.n, hizo: pct(x.hizo, x.n), va: mayores(x.va, 3) }));
}

/** los grupos de gente, en el orden en que se leen. Una persona puede estar en varios */
export const GRUPOS = [['todos', 'Todos, con cuenta'], ['top', 'Top 50 de la Temporada'], ['competitivo', 'Competitivos (10 eventos o más)'], ['tarjeta', 'Con tarjeta'],
  ['crew', 'En una crew'], ['premium', 'Con Premium'], ['mira', 'Con tarjeta, sin competir todavía'], ['nuevo', 'Sin tarjeta todavía'], ['sin', 'Sin entrar con su cuenta']];

/**
 * 👥 Lo mismo, por grupos de gente (pura): cuántos son, cuántas visitas, cuántos volvieron otro día, compitieron o abrieron un
 * Drop, qué hacen más (en % de personas), de dónde llegan y dónde se van. `de(q)` da los grupos de alguien; `hechos` son
 * `[quien, que]`. Una pestaña sin cuenta va en `sin`.
 */
export function porGrupos(vs, de, hechos = []) {
  const m = new Map(GRUPOS.map(([k]) => [k, { qs: new Map(), vis: 0, pasos: 0, que: new Map(), llega: new Map(), fin: new Map(), drop: new Set() }]));
  for (const v of vs) {
    for (const g of v.q.startsWith('s:') ? ['sin'] : ['todos'].concat(de(v.q) || [])) {
      const x = m.get(g);
      if (!x) continue;
      if (!x.qs.has(v.q)) x.qs.set(v.q, new Set());
      x.vis += 1; x.pasos += v.xs.length;
      for (const p of v.xs) {
        x.qs.get(v.q).add(p.dia);
        const donde = p.que.startsWith('llega:') ? x.llega : x.que;
        if (p.que === ENTRA) continue;
        if (!donde.has(p.que)) donde.set(p.que, new Set());
        donde.get(p.que).add(v.q);
        if (/^(drops:abrir|discord:btn d[ud]\b)/.test(p.que)) x.drop.add(v.q);
      }
      const u = v.xs[v.xs.length - 1];
      if (u && u.que !== ENTRA) x.fin.set(u.que, (x.fin.get(u.que) || 0) + 1);
    }
  }
  const compitio = new Set(hechos.filter((h) => h[1] === 'compitio').map((h) => h[0]));
  return GRUPOS.map(([k, nombre]) => {
    const x = m.get(k), n = x.qs.size;
    if (n < MIN_GRUPO) return { k, nombre, personas: n };
    const tops = (mm, c) => mayores(new Map([...mm].map(([q, s]) => [q, s.size])), c).map(([q, c2]) => [q, pct(c2, n)]);
    return { k, nombre, personas: n, visitas: x.vis, pasos: x.pasos,
      vuelve: pct([...x.qs.values()].filter((d) => d.size > 1).length, n),
      compitio: k === 'sin' ? null : pct([...x.qs.keys()].filter((q) => compitio.has(q)).length, n), drop: pct(x.drop.size, n),
      hacen: tops(x.que, 8), llegan: tops(x.llega, 5), terminan: mayores(x.fin, 4).map(([q, c]) => [q, pct(c, x.vis)]) };
  });
}

const filasDe = (o, desde, hasta) => o.sql.exec('SELECT dia, q, n, t, por, que, lu FROM pasos WHERE dia > ? AND dia <= ? ORDER BY dia, q, n', desde, hasta).toArray();

/** 🐉 Los Drops del chat: cuántos cayeron, se reclamaron y se abrieron, y qué hizo después quien se los llevó. Sólo números */
export function dropsDelChat(o, filas, desdeT) {
  let xs = [];
  try { xs = o.sql.exec("SELECT id, quien, tq, estado, sv FROM drop_chat WHERE t > ? AND estado != 'fallo'", desdeT).toArray(); } catch (e) { return null; }
  const r = { cayeron: xs.length, reclamados: 0, abiertos: 0, verificaron: 0, pagina: 0, compitieron: 0, siguieron: 0 };
  for (const x of xs) {
    if (!x.quien) continue;
    r.reclamados += 1;
    const q = String(x.quien), tq = Number(x.tq);
    const d = o.sql.exec('SELECT abierto FROM drops WHERE quien = ? AND origen = ?', q, 'chat:' + x.id).toArray()[0];
    if (d && Number(d.abierto)) r.abiertos += 1;
    const dia = new Date(tq - 5 * 3600000).toISOString().slice(0, 10);
    const h = o.sql.exec('SELECT que FROM confirmado WHERE quien = ? AND dia >= ?', q, dia).toArray().map((y) => y.que);
    if (h.includes('verifico')) r.verificaron += 1;
    if (h.includes('compitio')) r.compitieron += 1;
    const desp = filas.filter((f) => f.q === q && f.t > tq);
    if (desp.some((f) => f.por === 'web')) r.pagina += 1;
    if (desp.some((f) => !/^discord:btn (dc|du|dt)\b/.test(f.que))) r.siguieron += 1;
  }
  return r;
}

/** 📊 Todo junto, sólo números (lo guarda media hora quien llama): lo piden el Dashboard y `herramientas/que_lleva_a_que.py` */
/** 🎧 Cuánta gente escucha, y hasta dónde (31/12/2026): personas con cuenta y pestañas sin cuenta que oyeron la radio o lo grabado */
export function oyentes(filas) {
  const out = {};
  for (const f of filas) {
    const m = /^(radio|grabaciones):· (suena (.+)|(\d+) minutos)$/.exec(f.que);
    if (!m) continue;
    const z = out[m[1]] || (out[m[1]] = { con: new Set(), sin: new Set(), que: {}, min: {} });
    (ID.test(f.q) ? z.con : z.sin).add(f.q);
    const k = m[4] ? z.min : z.que, n = m[4] || m[3];
    (k[n] = k[n] || new Set()).add(f.q);
  }
  const cu = (x) => Object.fromEntries(Object.entries(x).map(([k, s]) => [k, s.size]));
  return Object.fromEntries(Object.entries(out).map(([k, z]) => [k, { con: z.con.size, sin: z.sin.size, que: cu(z.que), min: cu(z.min) }]));
}
export function resumen(o, { dia, ahora = Date.now(), dias = 7 }) {
  const hoy = dia(ahora), d7 = dia(ahora - dias * DIA_MS), dJ = dia(ahora - JUNTO_DIAS * DIA_MS);
  const todas = filasDe(o, dJ, hoy), haciendo = (f) => !MIRAR.test(f.que);
  const filas = filasDe(o, d7, hoy).filter(haciendo);
  const vs = visitas(filas);
  const ids = [...new Set(filas.map((f) => f.q).filter((q) => ID.test(q)))];
  const de = o.pasosGrupos ? o.pasosGrupos(ids, ahora) : new Map();
  const hechosSem = o.sql.exec('SELECT quien, que FROM confirmado WHERE dia > ? AND dia <= ?', d7, hoy).toArray().map((f) => [String(f.quien), f.que]);
  let envios = [];
  try {
    // la hora es la del HILO (cuándo le llegó), no la del aviso
    for (const h of o.sql.exec("SELECT quien, t, claves FROM buzon_hilo WHERE t > ? AND t < ? AND hilo != '' AND rid NOT LIKE 'sim:%'", ahora - 8 * DIA_MS, ahora - DIA_MS).toArray()) {
      const tipos = new Set();
      for (const c of JSON.parse(h.claves || '[]').slice(0, 12)) {
        const b = o.sql.exec('SELECT tipo FROM bandeja WHERE quien = ? AND clave = ?', h.quien, String(c)).toArray()[0];
        if (b && b.tipo) tipos.add(String(b.tipo));
      }
      for (const tipo of tipos) envios.push({ quien: String(h.quien), t: Number(h.t), tipo });
    }
  } catch (e) { envios = []; }
  // un aviso de antes de que se guardaran los pasos diría «no hizo nada»: sólo los de después
  const t0 = (o.sql.exec('SELECT t FROM pasos ORDER BY dia, q, n LIMIT 1').toArray()[0] || {}).t || ahora;
  // 🎟️ las Tareas cumplidas, de la tabla del Pase, sin las que se cumplen con sólo entrar, ni la XP de jugar una actividad o de
  // invitar. El día, con la hora del este de invierno: en verano, lo de 11 PM a medianoche cae un día antes
  const tareas = o.sql.exec("SELECT quien, date(t / 1000 - 18000, 'unixepoch') AS dia, 'tarea' AS que FROM pase_hecho WHERE t > ? AND t <= ? AND sem NOT IN ('act', 'ref') "
    + "AND tarea NOT IN ('entrar', 'dias', 'dias30') GROUP BY 1, 2", ahora - JUNTO_DIAS * DIA_MS, ahora).toArray();
  const hechos = o.sql.exec('SELECT quien, dia, que FROM confirmado WHERE dia > ? AND dia <= ?', dJ, hoy).toArray().concat(tareas).map((f) => [String(f.quien), f.dia, 'hecho:' + f.que]);
  const junto = o.sql.exec('SELECT quien, dia, que FROM acciones WHERE dia > ? AND dia <= ?', dJ, hoy).toArray().map((f) => [String(f.quien), f.dia, f.que]).concat(hechos);
  return { t: ahora, desde: t0, dias, oyen: oyentes(filas), camino: camino(vs), grupos: porGrupos(vs, (q) => de.get(q), hechosSem), avisos: trasAviso(envios.filter((e) => e.t >= t0), filas),
    embudo: embudo(todas, hechos), chat: dropsDelChat(o, todas.filter(haciendo), ahora - JUNTO_DIAS * DIA_MS), junto: correlacion(junto, hoy), junto_dias: JUNTO_DIAS };
}

// ── 📚 el histórico: una foto por semana, para siempre ──────────────────────────────────────────────────────────────
/** El lunes de la semana de un día «2026-12-25». Pura. */
export function lunesDe(d) {
  const t = Date.parse(d + 'T12:00:00Z');
  return new Date(t - ((new Date(t).getUTCDay() + 6) % 7) * DIA_MS).toISOString().slice(0, 10);
}
/**
 * La semana que terminó el domingo, guardada una sola vez: el `resumen()` de esos siete días, más corto. Son números de todos
 * juntos, sin un solo ID, así que se quedan cuando los pasos se borran. La corre la limpieza de cada hora: un pedido de una
 * fila, y el lunes a la madrugada, el resumen. Devuelve la semana si la guardó.
 */
export function guardarSemana(o, { dia, ahora = Date.now() }) {
  const lunes = Date.parse(lunesDe(dia(ahora)) + 'T12:00:00Z');
  const sem = new Date(lunes - 7 * DIA_MS).toISOString().slice(0, 10), dom = new Date(lunes - DIA_MS).toISOString().slice(0, 10);
  if (o.sql.exec('SELECT 1 AS x FROM camino_sem WHERE sem = ?', sem).toArray().length) return '';
  if (!o.sql.exec('SELECT 1 AS x FROM pasos_dia WHERE dia >= ? AND dia <= ? LIMIT 1', sem, dom).toArray().length) return '';
  // el domingo a las 7 PM del este: `dia()` da ese domingo, en invierno y en verano
  const r = resumen(o, { dia, ahora: Date.parse(dom + 'T23:30:00Z') });
  r.camino.siguen = r.camino.siguen.slice(0, 25);
  r.camino.llegan = r.camino.llegan.slice(0, 25);
  r.camino.terminan = r.camino.terminan.slice(0, 10);
  r.junto = r.junto.map((m) => Object.assign({}, m, { mas: m.mas.slice(0, 8), menos: m.menos.slice(0, 3) }));
  o.sql.exec('INSERT OR IGNORE INTO camino_sem (sem, j) VALUES (?, ?)', sem, JSON.stringify(r));
  return sem;
}
/**
 * 🏁 El cambio de temporada: la foto de la que terminó (`t1`), y desde ese día se cuentan los `CIERRE_DIAS`. Devuelve desde qué
 * día se puede borrar lo de cada persona, o ''. `temp` es la temporada en curso.
 */
export function cerrarTemporada(o, { dia, ahora = Date.now(), temp }) {
  const st = o.leer('pasos_temp');
  if (!st || !st.temp) { o.guardar('pasos_temp', { temp }); return ''; }
  if (st.temp !== temp) {
    let suma = 0, dias = 0;
    for (const f of o.sql.exec('SELECT dia, n FROM pasos_dia ORDER BY dia DESC').toArray()) {
      suma += Number(f.n) || 0;
      if (suma > MAX_FOTO) break;
      dias = Math.round((Date.parse(dia(ahora) + 'T12:00:00Z') - Date.parse(f.dia + 'T12:00:00Z')) / DIA_MS) + 1;
    }
    const r = resumen(o, { dia, ahora, dias: Math.max(1, dias) });
    r.avisos = [];
    o.sql.exec('INSERT OR IGNORE INTO camino_sem (sem, j) VALUES (?, ?)', String(st.temp), JSON.stringify(r));
    o.guardar('pasos_temp', { temp, corte: dia(ahora), t: ahora });
    return '';
  }
  return st.corte && ahora > Number(st.t) + CIERRE_DIAS * DIA_MS ? String(st.corte) : '';
}
/** Las fotos guardadas: las temporadas primero, después las semanas, de la más nueva a la más vieja */
export const semanas = (o) => o.sql.exec('SELECT sem FROM camino_sem ORDER BY sem DESC LIMIT 300').toArray().map((f) => String(f.sem));
/** La foto de una semana, o null */
export function semana(o, sem) {
  const f = /^(\d{4}-\d{2}-\d{2}|t\d{1,3})$/.test(String(sem || '')) ? o.sql.exec('SELECT j FROM camino_sem WHERE sem = ?', String(sem)).toArray()[0] : null;
  return f ? Object.assign(JSON.parse(f.j), { sem: String(sem) }) : null;
}

/** 🔎 El camino de UNA persona, para Dlx (lo dice /privacidad): sus últimos pasos, del más nuevo al más viejo, y lo confirmado */
export function persona(o, quien, { dia, ahora = Date.now(), tope = 400 } = {}) {
  if (!ID.test(String(quien || ''))) return { error: 'faltan datos' };
  const pasos = o.sql.exec('SELECT dia, t, por, que, lu FROM pasos WHERE q = ? ORDER BY dia DESC, n DESC LIMIT ?', String(quien), tope).toArray();
  const d35 = dia(ahora - 35 * DIA_MS);
  return { ok: true, pasos: pasos.slice(0, tope),
    // lo de antes de que se guardara el orden: qué hizo cada día
    dias: o.sql.exec('SELECT dia, que, por FROM acciones WHERE quien = ? AND dia > ? ORDER BY dia DESC, que', String(quien), d35).toArray().slice(0, 600),
    hechos: o.sql.exec('SELECT dia, que FROM confirmado WHERE quien = ? AND dia > ? ORDER BY dia DESC', String(quien), d35).toArray() };
}
