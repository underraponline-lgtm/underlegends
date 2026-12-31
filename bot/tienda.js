// 🛍️ LA TIENDA DE LA LIGA GLOBAL (Dlx, 17/11/2026: «la segunda actualización más grande de la Liga Global… que subamos
// esto de golpe… hasta que todo esté listo»). El motor: comprar, deshacer, ponerse, regalar, la lista de deseos, las
// colecciones con su premio, las ediciones de 10 y el drop del día. Vive en el objeto, como las crews (bot/crews.js).
//
// 🔒 APAGADA HASTA EL LANZAMIENTO. Abre cuando el catálogo cargado dice `abierta: true`; mientras tanto sólo el dueño
// la ve (el ensayo). EL CATÁLOGO NO VIVE EN EL REPO (es público y las piezas y sus precios son una sorpresa): lo carga
// `bot/tienda_subir.py` con la clave del ciclo desde un archivo que está afuera, y el objeto lo guarda (`tienda_cat`).
// Acá sólo están las reglas, que Dlx decidió el 17/11/2026 (los precios, los descuentos y los topes los trae el catálogo):
//   · LO QUE COMPRAS ES TUYO PARA SIEMPRE, y no cambia sin ti
//   · NADA DE LO QUE COMPRAS ES AL AZAR. El drop del día es aparte, gratis y no se compra (`drop`)
//   · LOS PRECIOS NUNCA SUBEN; si uno baja, quien compró esa pieza hace poco (`baja_dias`) recibe la diferencia
//   · DESHACER: por un rato (`deshacer_h`), si no te la pusiste, una vez por pieza; una colección comprada junta se
//     deshace entera
//   · REGALOS: unos pocos por semana (`regalos_semana`), a verificados, si jugaste un evento en la temporada; quien
//     recibe acepta o rechaza, y sin respuesta a tiempo (`regalo_dias`) vuelven los Puntos. Una colección regalada cobra lo que le falta a quien la recibe. No se
//     regalan las ediciones de 10, lo sólo-Premium, el cambio de nombre ni lo gratis
//   · PREMIUM: un descuento en las piezas y otro en las colecciones (no se suman); lo sólo-Premium que compraste queda
//     tuyo
//   · COLECCIONES: cobran con descuento lo que te falta; completarla (de a una o junta) da su premio
//   · EDICIONES NUMERADAS: una por persona, para quien jugó esa temporada; la #1 es del campeón; si no se venden todas, la
//     edición se cierra con las vendidas, y no se reedita nunca. De CUALQUIER rareza, y las versiones incluidas (`inc`)
//     también (Dlx, 28/11/2026: «no sólo limitarnos a que la rareza más grande tenga diferentes ediciones, otras
//     calidades pueden tener lo mismo»): el precio es el de su rareza; cuántas copias, lo dice su edición
//   · LA VITRINA: lo que sólo pasa por ella se vende mientras está ahí
//   · TU LISTA: privada, con la opción de mostrarla en tu perfil; avisa cuando entra en la vitrina o baja de precio
//   · LOS REGALOS DE LA VITRINA (25/11/2026): cada pieza de la vitrina está tapada por un regalo; abrirlo es gratis y al
//     azar, lo que compras después NO: ves la oferta antes de pagar (ver `tiradaRegalo()`)
//
// 🔑 Quién actúa lo dice el Worker (`quien`, su Discord ID; `de`, su perfil verificado), nunca la página. La plata es la
// misma billetera de Puntos de Tienda (tabla `tienda` del objeto): cada movimiento lleva el ID adentro (`mudarCuenta()`).

export const MENSAJES = ['', '¡Felicitaciones!', 'Para tu próxima batalla', 'Te lo ganaste'];
export const CATEGORIAS = ['aro', 'deco', 'nom', 'carta', 'perfil', 'serv', 'fp', 'fv', 'fe', 'fd', 'ff', 'fr'];
/** dónde se pone cada cosa: las cuatro de tu cara y tu carta, y los seis lugares del fondo */
// `perfil` (stickers, entradas, pancartas) faltaba: se compraba y no se podía poner (tanda 3, 17/11/2026)
export const RANURAS = ['aro', 'deco', 'nom', 'carta', 'carta-comp', 'carta-sv', 'carta-pais', 'perfil', 'fp', 'fv', 'fe', 'fd', 'ff', 'fr'];
// 🃏 CADA EFECTO ES DE UNA SOLA CARTA (Dlx, 28/11/2026: «1. dale 2. dale 3. dale»). Un efecto de carta (`c: 'carta'`) trae
// `carta`: la de Temporada, la Competitiva, la de Servidor o la de País, y sólo se pone en ésa: es una skin de esa carta, y
// el mismo dibujo para otra carta es otra pieza. Cada carta tiene su ranura; la de Temporada se queda con `carta`, que es
// donde ya estaba todo lo puesto: lo que se compró antes de esto es de Temporada (Dlx: lo comprado → Temporada) y nadie
// pierde nada. Sin `carta` en el catálogo, Temporada
export const CARTAS_FX = ['temporada', 'competitivo', 'servidor', 'pais'];
export const RANURA_FX = { temporada: 'carta', competitivo: 'carta-comp', servidor: 'carta-sv', pais: 'carta-pais' };
export const esRanuraFx = (r) => Object.values(RANURA_FX).includes(r);
/** La ranura donde va una pieza: la de su carta si es un efecto, si no su categoría */
export function ranuraDe(p) {
  if (!p) return '';
  return p.c === 'carta' ? RANURA_FX[p.carta] || RANURA_FX.temporada : p.c;
}
/**
 * 🖼️ Los efectos puestos, para la firma de la foto de /card (`firmaImagen()` de avisos.js, `firma_de()` de
 * bot/con_marco.py): `t:C1,c:C30` (la inicial de cada carta con su efecto), o '' sin ninguno. `t` es `{ranura: pieza}`.
 * Con la inicial adelante, el `C1` de antes (que iba en las cuatro cartas) ya no coincide: esas fotos se rehacen
 */
export function firmaEfectos(t) {
  return CARTAS_FX.map((c) => { const x = t && t[RANURA_FX[c]]; return x ? c[0] + ':' + x : ''; }).filter(Boolean).join(',');
}
// `pronto`: se ve en la Tienda y no se vende todavía (lo que necesita algo que no está hecho: el cambio de nombre, la
// pancarta con tu texto). Se saca la marca del catálogo privado el día que funcione
// `inc` (25/11/2026): una versión que viene GRATIS con su pieza (`g`), como las de la Corona de Diamante; no se vende ni se
// regala sola, y se la pone quien tiene la pieza. Dlx: «gratis con la pieza»
export const MARCAS = ['prem', 'num', 'nav', 'rot', 'col', 'gratis', 'pronto', 'inc'];
/** las tablas con `quien`: se mudan con la cuenta (`mudarCuenta()`) y se borran con «olvidarme» */
export const TABLAS_QUIEN = ['tienda_inv', 'tienda_deshecha', 'tienda_deseo', 'tienda_pref', 'tienda_puesto', 'tienda_col', 'tienda_num', 'tienda_dia'];
const DIA_MS = 24 * 3600 * 1000;
const ID = /^[A-Z]{1,3}[0-9]{1,3}$/;
const QUIEN = /^[0-9]{5,25}$/;

const mal = (error, estado = 400, extra = {}) => Object.assign({ error, estado }, extra);
const filas = (o, sql, ...a) => o.sql.exec(sql, ...a).toArray();
const fila = (o, sql, ...a) => filas(o, sql, ...a)[0];
const num = (n) => Number(n).toLocaleString('es-AR');

export function tiendaTablas(sql) {
  // lo que tiene cada uno: de dónde vino, cuánto pagó (para deshacer y para la diferencia), si ya se lo puso y si vino
  // en una compra junta (`grupo`: la colección se deshace entera)
  sql.exec('CREATE TABLE IF NOT EXISTS tienda_inv (quien TEXT NOT NULL, pieza TEXT NOT NULL, origen TEXT NOT NULL, ' +
    "pagado INTEGER NOT NULL DEFAULT 0, t INTEGER NOT NULL, usada INTEGER NOT NULL DEFAULT 0, grupo TEXT NOT NULL DEFAULT '', " +
    'PRIMARY KEY (quien, pieza)) WITHOUT ROWID');
  // lo que ya se deshizo una vez: la segunda compra es definitiva
  sql.exec('CREATE TABLE IF NOT EXISTS tienda_deshecha (quien TEXT NOT NULL, pieza TEXT NOT NULL, t INTEGER NOT NULL, ' +
    'PRIMARY KEY (quien, pieza)) WITHOUT ROWID');
  sql.exec('CREATE TABLE IF NOT EXISTS tienda_puesto (quien TEXT NOT NULL, ranura TEXT NOT NULL, pieza TEXT NOT NULL, ' +
    't INTEGER NOT NULL, PRIMARY KEY (quien, ranura)) WITHOUT ROWID');
  sql.exec('CREATE TABLE IF NOT EXISTS tienda_deseo (quien TEXT NOT NULL, pieza TEXT NOT NULL, t INTEGER NOT NULL, ' +
    'PRIMARY KEY (quien, pieza)) WITHOUT ROWID');
  sql.exec('CREATE TABLE IF NOT EXISTS tienda_pref (quien TEXT PRIMARY KEY, deseo_publico INTEGER NOT NULL DEFAULT 0)');
  // los regalos: quién, a quién (su Discord ID y su perfil), qué piezas, cuánto se pagó, y cómo quedó
  sql.exec('CREATE TABLE IF NOT EXISTS tienda_regalo (id TEXT PRIMARY KEY, de TEXT NOT NULL, para TEXT NOT NULL, ' +
    "para_k TEXT NOT NULL, que TEXT NOT NULL, piezas TEXT NOT NULL, pagado INTEGER NOT NULL, msg INTEGER NOT NULL DEFAULT 0, " +
    "t INTEGER NOT NULL, fin INTEGER NOT NULL, estado TEXT NOT NULL DEFAULT 'pendiente', t_estado INTEGER NOT NULL DEFAULT 0)");
  sql.exec('CREATE INDEX IF NOT EXISTS tienda_regalo_de ON tienda_regalo (de, t)');
  sql.exec('CREATE INDEX IF NOT EXISTS tienda_regalo_para ON tienda_regalo (para, estado)');
  // las ediciones de 10: qué número tiene cada uno (la #1 es del campeón)
  sql.exec('CREATE TABLE IF NOT EXISTS tienda_num (pieza TEXT NOT NULL, numero INTEGER NOT NULL, quien TEXT NOT NULL, ' +
    't INTEGER NOT NULL, PRIMARY KEY (pieza, numero))');
  sql.exec('CREATE UNIQUE INDEX IF NOT EXISTS tienda_num_quien ON tienda_num (pieza, quien)');
  // las colecciones que completó cada uno (el premio se da una vez)
  sql.exec('CREATE TABLE IF NOT EXISTS tienda_col (quien TEXT NOT NULL, col TEXT NOT NULL, t INTEGER NOT NULL, ' +
    'PRIMARY KEY (quien, col)) WITHOUT ROWID');
  // ⚔️ la pelea de la vitrina cuenta ♡ y compras de dos piezas en cada pedido: por pieza, así lee sólo esas filas
  sql.exec('CREATE INDEX IF NOT EXISTS tienda_deseo_pieza ON tienda_deseo (pieza)');
  sql.exec('CREATE INDEX IF NOT EXISTS tienda_inv_pieza ON tienda_inv (pieza, origen, t)');
  // 🎁 los regalos de la vitrina que abrió cada uno, por día: qué salió (`oferta`, JSON) y si ya lo usó (comprado o dado)
  sql.exec('CREATE TABLE IF NOT EXISTS tienda_dia (quien TEXT NOT NULL, dia TEXT NOT NULL, i INTEGER NOT NULL, ' +
    'oferta TEXT NOT NULL, t INTEGER NOT NULL, usado INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (quien, dia, i)) WITHOUT ROWID');
}

// ── EL CATÁLOGO ─────────────────────────────────────────────────────────────────────────────────────────────────────
/** El catálogo que se puede guardar, limpio, o `{error}`. Todo lo que el objeto cobra sale de acá, nunca de la página. */
export function catalogoValido(c) {
  if (!c || typeof c !== 'object') return mal('catalogo');
  const precios = c.precios;
  if (!Array.isArray(precios) || precios.length !== 6 || !precios.every((p) => Number.isInteger(p) && p > 0 && p <= 1e6)) return mal('precios');
  if (!c.piezas || typeof c.piezas !== 'object') return mal('piezas');
  const piezas = {};
  for (const [id, p] of Object.entries(c.piezas)) {
    if (!ID.test(id) || !p || !CATEGORIAS.includes(p.c) || !Number.isInteger(p.r) || p.r < 0 || p.r > 5) return mal('pieza', 400, { id });
    const t = Array.isArray(p.t) ? p.t.filter((x) => MARCAS.includes(x)) : [];
    piezas[id] = { c: p.c, r: p.r, t, n: String(p.n || id).slice(0, 40), d: String(p.d || '').slice(0, 200) };
    // 🌎 `g`: de qué pieza es variante (25/11/2026: las banderas de País y los colores de Servidor, una pieza por país y por
    // socio). La página las junta en una ficha con selector; para comprar, cada variante es una pieza más
    if (p.g !== undefined && p.g !== '') { if (!ID.test(String(p.g)) || p.g === id) return mal('pieza', 400, { id }); piezas[id].g = String(p.g); }
    // 🃏 un efecto es de UNA carta (28/11/2026): sin decirlo, Temporada; una que no existe, no se guarda
    if (p.c === 'carta') {
      const ca = p.carta === undefined || p.carta === '' ? 'temporada' : String(p.carta);
      if (!CARTAS_FX.includes(ca)) return mal('pieza', 400, { id, carta: ca });
      piezas[id].carta = ca;
    }
    // ⏳ `hasta` (28/11/2026, «Cierre de temporada»): se vende hasta ese momento y no vuelve. Como la ventana de Navidad,
    // pero de UNA pieza: lo que ya compraste es tuyo para siempre
    if (p.hasta !== undefined) { const h = Number(p.hasta); if (!Number.isFinite(h) || h <= 0) return mal('pieza', 400, { id, hasta: p.hasta }); piezas[id].hasta = h; }
  }
  const ids = (a) => Array.isArray(a) && a.every((x) => piezas[x]);
  const v = c.vitrina || {};
  if (!ids(v.ids) || v.ids.length > 12) return mal('vitrina');
  const colecciones = {};
  // la cabeza de cada grupo existe y es de la misma ranura
  // (y de la misma carta, si es un efecto: una versión del Prisma T1 de Temporada es de Temporada)
  for (const [id, p] of Object.entries(piezas)) if (p.g && (!piezas[p.g] || piezas[p.g].c !== p.c || piezas[p.g].carta !== p.carta || piezas[p.g].g)) return mal('pieza', 400, { id });
  // y una incluida es de una pieza que existe. 🎚️ Hasta el 28/11/2026 sólo de una edición o una Premium —en el catálogo,
  // la rareza más alta y la Premium—; Dlx: «otras calidades pueden tener lo mismo». Ahora de cualquier pieza (la cabeza
  // ya es de la misma ranura y carta, y no es versión de otra: arriba)
  for (const [id, p] of Object.entries(piezas)) if (p.t.includes('inc') && !p.g) return mal('pieza', 400, { id });
  for (const [id, j] of Object.entries(c.colecciones || {})) {
    if (!ID.test(id) || !j || !ids(j.piezas) || j.piezas.length < 2 || j.piezas.length > 12) return mal('coleccion', 400, { id });
    if (j.premio && (!piezas[j.premio] || !piezas[j.premio].t.includes('col'))) return mal('premio', 400, { id });
    colecciones[id] = { n: String(j.n || id).slice(0, 40), d: String(j.d || '').slice(0, 200), piezas: j.piezas.slice(), premio: j.premio || '' };
  }
  const ediciones = {};
  for (const [id, e] of Object.entries(c.ediciones || {})) {
    if (!piezas[id] || !piezas[id].t.includes('num') || !Number.isInteger(e.copias) || e.copias < 2 || e.copias > 100) return mal('edicion', 400, { id });
    ediciones[id] = { venta: Number(e.venta) || 0, cierra: Number(e.cierra) || 0, copias: e.copias, nombre: String(e.nombre || '').slice(0, 60) };
  }
  const gratis = {};
  for (const [id, g] of Object.entries(c.gratis || {})) {
    if (!piezas[id]) return mal('gratis', 400, { id });
    gratis[id] = { desde: Number(g.desde) || 0, hasta: Number(g.hasta) || 0 };
  }
  const ventana = (w) => (w && typeof w === 'object' ? { desde: Number(w.desde) || 0, hasta: Number(w.hasta) || 0 } : null);
  const d = c.desc || {};
  const frac = (x, def) => (typeof x === 'number' && x > 0 && x <= 1 ? x : def);
  return {
    v: Number(c.v) || 1, abierta: c.abierta === true, temp: String(c.temp || '').slice(0, 10), precios: precios.slice(), piezas,
    vitrina: Object.assign({ ids: v.ids.slice(), hasta: Number(v.hasta) || 0 }, v.rota === 'dia' ? { rota: 'dia' } : {},
      ids(v.fijas) ? { fijas: v.fijas.slice(0, 2) } : {}), colecciones, ediciones, gratis, navidad: ventana(c.navidad),
    desc: { prem: frac(d.prem, 1), col: frac(d.col, 1), col_prem: frac(d.col_prem, 1) },
    regalos_semana: Number.isInteger(c.regalos_semana) ? c.regalos_semana : 0,
    regalo_dias: Number.isInteger(c.regalo_dias) ? c.regalo_dias : 14,
    deshacer_h: Number.isInteger(c.deshacer_h) ? c.deshacer_h : 24,
    baja_dias: Number.isInteger(c.baja_dias) ? c.baja_dias : 14,
  };
}
/**
 * 🔄 LA VITRINA ROTA CADA DÍA (Dlx, 28/11/2026: «la vitrina tiene que rotar cada día»). Estaba fija en el catálogo hasta
 * el 21/12, y como cada regalo va atado a la pieza de su lugar en la vitrina, los regalos daban siempre lo mismo. Con
 * `vitrina.rota: 'dia'`, las piezas de cada día salen de todo lo que se vende suelto (sin ediciones, Premium, premios de
 * colección, gratis, Navidad, «pronto» ni versiones incluidas), mezcladas con el día como semilla: iguales para todos ese
 * día y distintas al siguiente. `vitrina.fijas` va siempre primero (la ganadora de la pelea de la vitrina). Sin `rota`,
 * la de siempre.
 */
export function vitrinaDelDia(cat, dia) {
  if (!cat || !cat.vitrina || cat.vitrina.rota !== 'dia') return cat;
  const n = (cat.vitrina.ids || []).length || 8;
  const fuera = ['num', 'prem', 'col', 'gratis', 'nav', 'pronto', 'inc'];
  const pool = Object.keys(cat.piezas).filter((id) => {
    const p = cat.piezas[id];
    // (lo que se vende hasta una fecha, `hasta`, tampoco: la vitrina no sabe la hora, y no puede ofrecer lo que ya cerró)
    return p && p.c !== 'serv' && !p.hasta && !(cat.gratis || {})[id] && !(p.t || []).some((x) => fuera.includes(x));
  }).sort();
  const fijas = (cat.vitrina.fijas || []).filter((id) => cat.piezas[id]);
  const resto = pool.filter((id) => !fijas.includes(id));
  const azar = semilla('vitrina|' + dia);
  for (let i = resto.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [resto[i], resto[j]] = [resto[j], resto[i]]; }
  return Object.assign({}, cat, { vitrina: Object.assign({}, cat.vitrina, { ids: fijas.concat(resto).slice(0, n), dia }) });
}
// el día de la hora del este (la vitrina cambia a medianoche ET; con horario de verano, a la 1 AM)
const diaVitrina = (t) => new Date(t - 5 * 3600000).toISOString().slice(0, 10);
export const catalogo = (o, ahora = Date.now()) => vitrinaDelDia(o.leer('tienda_cat') || null, diaVitrina(ahora));

/** El precio de una pieza para alguien (con su Premium o sin él). Las ediciones de 10 no tienen descuento. */
export function precioPieza(cat, id, prem, ahora = Date.now()) {
  const p = cat.piezas[id];
  if (!p) return null;
  const g = cat.gratis[id];
  if (g && ahora >= g.desde && ahora < g.hasta) return 0;
  const base = cat.precios[p.r];
  return prem && !p.t.includes('num') ? Math.round(base * cat.desc.prem) : base;
}
/** Lo que cuesta completar una colección para quien ya tiene `tiene` (un Set): lo que falta, con su descuento. */
export function precioColeccion(cat, col, tiene, prem) {
  const j = cat.colecciones[col];
  if (!j) return null;
  const falta = j.piezas.filter((x) => !tiene.has(x));
  const suma = falta.reduce((a, x) => a + cat.precios[cat.piezas[x].r], 0);
  return { falta, suma, precio: Math.round(suma * (prem ? cat.desc.col_prem : cat.desc.col) / 100) * 100 };
}
/** ¿Se puede comprar ahora? `''` o el porqué. Lo de rotación sólo en la vitrina; Navidad en su ventana; lo del premio
 *  de una colección nunca; las ediciones, en su venta. */
export function vendible(cat, id, ahora = Date.now()) {
  const p = cat.piezas[id];
  if (!p) return 'no_existe';
  if (p.t.includes('pronto')) return 'pronto';
  if (p.t.includes('inc')) return 'incluida';
  if (p.t.includes('col')) return 'premio';
  if (p.t.includes('rot') && !cat.vitrina.ids.includes(id)) return 'no_esta';
  if (p.t.includes('nav') && cat.navidad && !(ahora >= cat.navidad.desde && ahora < cat.navidad.hasta)) return 'fuera_de_fecha';
  if (p.hasta && ahora >= p.hasta) return 'fuera_de_fecha';
  if (p.t.includes('gratis') || cat.gratis[id]) {
    const g = cat.gratis[id];
    if (g && !(ahora >= g.desde && ahora < g.hasta)) return 'fuera_de_fecha';
  }
  if (p.t.includes('num')) {
    const e = cat.ediciones[id];
    if (!e) return 'no_esta';
    if (ahora < e.venta) return 'todavia_no';
    if (e.cierra && ahora >= e.cierra) return 'cerrada';
  }
  return '';
}
const noSeRegala = (cat, id) => {
  const p = cat.piezas[id];
  return !p || p.c === 'serv' || p.t.some((x) => ['num', 'prem', 'col', 'gratis', 'inc'].includes(x)) || !!cat.gratis[id];
};

// ── LO DE CADA UNO ──────────────────────────────────────────────────────────────────────────────────────────────────
const tieneSet = (o, quien) => new Set(filas(o, 'SELECT pieza FROM tienda_inv WHERE quien = ?', quien).map((r) => r.pieza));
// 🔴 LA TEMPORADA DE LA TIENDA NO ES LA DE LAS TABLAS (26/11/2026, un usuario: «como tengo el Premium dice que me debería
// de valer 8mil en vez de 10mil pero no me deja comprar a 8mil, solo a 10mil»). El catálogo dice `t1`, y el Pase guarda
// el premium (`pase_premium.temp`) y el ciclo los eventos (`jugo_temp.temp`) con «prueba», que es el nombre interno de
// la T1 (`SIN_CORTE` en comun/temporada.py). Con la del catálogo nadie era Premium para la Tienda —sólo el dueño, que
// no pasa por la tabla— y nadie había jugado: la página mostraba el precio entero y el objeto cobraba el entero. Se
// pregunta con la misma temporada con que se escribió; la del catálogo queda de respaldo (y para las pruebas)
function tempPase(o, cat) {
  try { const P = o.paseDatos ? o.paseDatos() : null; if (P && P.cfg && P.cfg.temp) return String(P.cfg.temp); } catch (e) { /* respaldo */ }
  return cat.temp;
}
function tempJugo(o, cat) {
  try { const r = o.leer ? o.leer('racha_cfg') : null; if (r && r.temp) return String(r.temp); } catch (e) { /* respaldo */ }
  return cat.temp;
}
function esPremium(o, quien, cat, ahora) {
  const temp = tempPase(o, cat);
  if (!temp) return false;
  const r = o.pasePremium(quien, temp);
  return !!(r && ahora >= r[0] && (r[1] == null || ahora < r[1]));
}
function jugo(o, quien, cat) {
  const temp = tempJugo(o, cat);
  try { return !!fila(o, 'SELECT 1 AS x FROM jugo_temp WHERE quien = ? AND temp = ? AND eventos > 0', quien, temp); } catch (e) { return false; }
}
/**
 * ✅ ¿ESTÁ VERIFICADO? (27/11/2026) Verificado es ser Miembro de DRA (la lista del ciclo, `paseDatos().miembros`, la misma
 * que abre el drop del día y el Pase), o tener perfil en la Liga (`d:`, que el Worker manda como `de`). Hasta hoy se miraba
 * sólo `de`, y `d:` existe sólo para quien está en la Lista: de 2.780 Miembros, 2.334 no tenían, y a todos ellos la vitrina
 * les contestaba «Primero verifícate» mientras el drop del día, en la misma página, sí se les abría. Sin la lista del ciclo
 * (vacía) no se le abre a nadie sin perfil: comprar no se adivina
 */
function verificado(o, quien, k, dueno) {
  if (k || dueno) return true;
  try { return o.paseDatos().miembros.has(String(quien)); } catch (e) { return false; }
}
function saldoDe(o, d) {
  const ini = Number(d.inicial);
  if (!Number.isInteger(ini)) return null;
  return o.saldo(String(d.quien), Number(d.desde) || 0, ini);
}
/** 💸 un movimiento de la billetera. `id` lleva el Discord ID adentro (lo cambia `mudarCuenta()`) */
const mover = (o, id, quien, monto, ahora) => {
  if (monto) o.sql.exec('INSERT OR REPLACE INTO tienda (id, ref, quien, monto, t) VALUES (?, 0, ?, ?, ?)', id, quien, monto, ahora);
};
const dar = (o, quien, pieza, origen, pagado, ahora, grupo = '') =>
  o.sql.exec('INSERT OR IGNORE INTO tienda_inv (quien, pieza, origen, pagado, t, grupo) VALUES (?, ?, ?, ?, ?, ?)', quien, pieza, origen, pagado, ahora, grupo);

/** Las colecciones que `quien` acaba de completar: se anotan una vez, con su premio y su aviso */
function revisarColecciones(o, quien, cat, ahora) {
  const tiene = tieneSet(o, quien), hechas = [];
  for (const [id, j] of Object.entries(cat.colecciones)) {
    if (!j.piezas.every((x) => tiene.has(x))) continue;
    if (fila(o, 'SELECT 1 AS x FROM tienda_col WHERE quien = ? AND col = ?', quien, id)) continue;
    o.sql.exec('INSERT INTO tienda_col (quien, col, t) VALUES (?, ?, ?)', quien, id, ahora);
    if (j.premio) dar(o, quien, j.premio, 'coleccion', 0, ahora);
    o.aBandeja(quien, 'tcol:' + id, 'tienda', '🏅 Completaste «' + j.n + '»', 'Te llevas su insignia para tu perfil y su pieza exclusiva, que no se vende.', '#/tienda', '', ahora);
    hechas.push(id);
  }
  return hechas;
}

/**
 * 💸 LO QUE PAGARON DE MÁS LOS PREMIUM (27/11/2026). Hasta el 26/11 la Tienda no reconocía a nadie como Premium (ver
 * `tempPase()`), así que quien tenía Premium pagó el precio entero. Esto encuentra cada compra suelta hecha CON Premium
 * vigente y pagada al precio base, y con `aplicar` le devuelve la diferencia UNA vez (el id del movimiento es por pieza:
 * repetirlo no devuelve dos veces). Las compras de colección y las ofertas del día no entran: su precio no es el base
 * y no se sabe cuánto les tocaba. Sin quién compró en la respuesta: sólo cuántas y cuánto.
 */
export function sobrepagoPremium(o, aplicar = false, ahora = Date.now()) {
  const cat = catalogo(o);
  if (!cat) return { error: 'sin catálogo' };
  const out = { ok: true, compras: 0, puntos: 0, personas: 0, devueltas: 0, ya: 0, lista: [] };
  const gente = new Set();
  for (const r of filas(o, "SELECT quien, pieza, pagado, t, grupo FROM tienda_inv WHERE origen = 'compra' AND pagado > 0")) {
    const p = cat.piezas[r.pieza];
    if (!p || r.grupo || p.t.includes('num')) continue;
    const base = cat.precios[p.r];
    if (r.pagado !== base || !esPremium(o, r.quien, cat, r.t)) continue;
    const debia = precioPieza(cat, r.pieza, true, r.t);
    const dif = r.pagado - (debia == null ? r.pagado : debia);
    if (dif <= 0) continue;
    const id = 'tdevprem:' + r.quien + ':' + r.pieza;
    if (fila(o, 'SELECT 1 AS x FROM tienda WHERE id = ?', id)) { out.ya++; continue; }
    out.compras++;
    out.puntos += dif;
    gente.add(r.quien);
    out.lista.push({ pieza: r.pieza, pagado: r.pagado, debia, dif });
    if (aplicar) {
      mover(o, id, r.quien, dif, ahora);
      o.aBandeja(r.quien, id, 'tienda', '💸 Te devolvimos ' + dif.toLocaleString('es') + ' Puntos de Tienda',
        'Tenías Premium y la Tienda te cobró el precio entero por un error nuestro. Ya está arreglado.', '#/tienda', '', ahora);
      out.devueltas++;
    }
  }
  out.personas = gente.size;
  return out;
}

/** Los regalos que pasaron sus días sin respuesta: vuelven los Puntos a quien los mandó. Pocos por vez. */
export function vencerRegalos(o, ahora = Date.now()) {
  const vencidos = filas(o, "SELECT * FROM tienda_regalo WHERE estado = 'pendiente' AND fin <= ? LIMIT 50", ahora);
  for (const r of vencidos) {
    o.state.storage.transactionSync(() => {
      o.sql.exec("UPDATE tienda_regalo SET estado = 'vencido', t_estado = ? WHERE id = ?", ahora, r.id);
      mover(o, 'tregalo-vuelve:' + r.de + ':' + r.id, r.de, r.pagado, ahora);
    });
    o.aBandeja(r.de, 'tregalo-r:' + r.id, 'tienda', 'Tu regalo volvió', 'No lo aceptaron a tiempo: te volvieron ' + num(r.pagado) + ' Puntos.', '#/tienda', '', ahora);
  }
  return vencidos.length;
}

/** `/avisos/tienda`: el catálogo (sin precios inventados: los del objeto) y lo tuyo. Cerrada, sólo el dueño la ve. */
export function tiendaMia(o, d, H) {
  const ahora = Date.now();
  const cat = catalogo(o);
  const quien = String(d.quien || '');
  const dueno = quien === H.DUENO;
  if (!cat || (!cat.abierta && !dueno)) return { ok: true, abierta: false };
  vencerRegalos(o, ahora);
  const out = { ok: true, abierta: cat.abierta, ensayo: !cat.abierta && dueno, cat: publico(o, cat), ahora, arte_v: o.leer('tienda_arte_v') || '' };
  if (!QUIEN.test(quien)) return out;
  const prem = esPremium(o, quien, cat, ahora);
  const inv = filas(o, 'SELECT pieza, origen, pagado, t, usada, grupo FROM tienda_inv WHERE quien = ? ORDER BY t', quien);
  const desh = new Set(filas(o, 'SELECT pieza FROM tienda_deshecha WHERE quien = ?', quien).map((r) => r.pieza));
  const tiene = new Set(inv.map((r) => r.pieza));
  const cols = {};
  for (const [id, j] of Object.entries(cat.colecciones)) {
    const r = precioColeccion(cat, id, tiene, prem);
    cols[id] = { tiene: j.piezas.length - r.falta.length, precio: r.precio, completa: !!fila(o, 'SELECT 1 AS x FROM tienda_col WHERE quien = ? AND col = ?', quien, id) };
  }
  const semana = H.rangoDiaET(H.semanaDeDia(H.diaET(ahora))[0])[0];
  const enviados = Number((fila(o, 'SELECT COUNT(*) AS n FROM tienda_regalo WHERE de = ? AND t >= ?', quien, semana) || {}).n) || 0;
  const pref = fila(o, 'SELECT deseo_publico FROM tienda_pref WHERE quien = ?', quien);
  out.yo = {
    saldo: saldoDe(o, d), prem, jugo: jugo(o, quien, cat), verificado: verificado(o, quien, String(d.de || ''), dueno),
    inv: inv.map((r) => ({ p: r.pieza, o: r.origen, pagado: r.pagado, t: r.t, usada: !!r.usada,
      deshacer: r.origen === 'compra' && !r.usada && !desh.has(r.pieza) && r.pagado > 0 && ahora - r.t < cat.deshacer_h * 3600000 }))
      // 👑 las versiones incluidas de lo que tienes, como tuyas (origen `incluida`): así la Tienda y el vestidor las muestran
      .concat(Object.entries(cat.piezas).filter(([id, p]) => p.t.includes('inc') && p.g && tiene.has(p.g) && !tiene.has(id))
        .map(([id, p]) => ({ p: id, o: 'incluida', pagado: 0, t: (inv.find((r) => r.pieza === p.g) || {}).t || 0, usada: false, deshacer: false }))),
    puesto: Object.fromEntries(filas(o, 'SELECT ranura, pieza FROM tienda_puesto WHERE quien = ?', quien).map((r) => [r.ranura, r.pieza])),
    deseos: filas(o, 'SELECT pieza FROM tienda_deseo WHERE quien = ? ORDER BY t', quien).map((r) => r.pieza),
    deseo_publico: !!(pref && pref.deseo_publico),
    colecciones: cols,
    numeros: Object.fromEntries(filas(o, 'SELECT pieza, numero FROM tienda_num WHERE quien = ?', quien).map((r) => [r.pieza, r.numero])),
    // ✏️ el último cambio de AKA que pediste (pendiente, aplicado o rechazado), para la Tienda
    aka: akaDe(o, quien, ahora),
    regalos_quedan: Math.max(0, cat.regalos_semana - enviados),
    regalos: filas(o, "SELECT id, de, que, piezas, msg, t, fin FROM tienda_regalo WHERE para = ? AND estado = 'pendiente' ORDER BY t", quien)
      .map((r) => { const de = o.claveDe(r.de) || ''; return { id: r.id, que: r.que, piezas: JSON.parse(r.piezas), msg: MENSAJES[r.msg] || '', t: r.t, fin: r.fin, de, dn: nombreDe(o, de) }; }),
    // 🐉 si el drop del día ya se abrió (18/11/2026): la página ofrecía «Abrir» al volver y se enteraba recién con el 409
    // 'ya'. Una fila por el índice único (quien, origen): se pide cada 15 s
    drop_hoy: (() => { const dh = fila(o, 'SELECT abierto FROM drops WHERE quien = ? AND origen = ?', quien, 'tdia:' + H.diaET(ahora)); return dh && dh.abierto ? { ya: true } : null; })(),
    // 🎁 los regalos de la vitrina de hoy: cuántos hay y lo que salió en los que ya abriste (los cerrados no se dicen)
    regalos_dia: regalosDeHoy(o, quien, cat, H.diaET(ahora)),
  };
  return out;
}
/** 🧑 El nombre de una clave de perfil (18/11/2026): los regalos y su aviso mostraban la clave cruda. '' si no hay ficha */
function nombreDe(o, k) {
  if (!k) return '';
  try { return String((JSON.parse(o.persona('p:' + k) || '{}') || {}).n || '').slice(0, 40); } catch (e) { return ''; }
}
/** Lo del catálogo que ve la página: las piezas, los precios, la vitrina, las colecciones y las ediciones con sus dueños */
function publico(o, cat) {
  const ediciones = {};
  for (const [id, e] of Object.entries(cat.ediciones)) {
    const ds = filas(o, 'SELECT numero, quien FROM tienda_num WHERE pieza = ? ORDER BY numero', id)
      .map((r) => [r.numero, o.claveDe(r.quien) || '']);
    ediciones[id] = Object.assign({}, e, { duenos: ds });
  }
  return { temp: cat.temp, precios: cat.precios, piezas: cat.piezas, vitrina: cat.vitrina, colecciones: cat.colecciones, ediciones,
    gratis: cat.gratis, navidad: cat.navidad, desc: cat.desc, regalos_semana: cat.regalos_semana, deshacer_h: cat.deshacer_h,
    pelea: peleaVitrina(o, cat) };
}

// ⚔️ LA PELEA ESTELAR DE LA VITRINA (21/11/2026). Dlx eligió la disquera «con la pelea, sin voto»: *«la gente no vota
// mucho, me he dado cuenta»*. Las dos piezas más fuertes de lo que SÓLO pasa por la vitrina (`rot`), cara a cara —de la
// misma ranura si se puede, nunca dos que se llaman igual—, y vuelve en la próxima vitrina la que junte más ♡ (las listas
// de hoy) y compras (desde que entró a la vitrina, `tienda_vit_desde`). Sin voto: se mueve con lo que la gente ya hace.
// Los números son los de verdad, nunca inventados. `bot/tienda_subir.py` frena una vitrina nueva sin la ganadora.
/** `{ids: [a, b], cuenta: {id: [♡, compras]}, gana}` o `null` si en la vitrina hay menos de dos piezas que rotan */
export function peleaVitrina(o, cat) {
  const rot = cat.vitrina.ids.filter((id) => cat.piezas[id] && cat.piezas[id].t.includes('rot'));
  const a = rivales(cat, rot);
  if (!a) return null;
  const desde = Number(o.leer('tienda_vit_desde')) || 0;
  const cuenta = {};
  for (const id of a) {
    const cor = Number((fila(o, 'SELECT COUNT(*) AS n FROM tienda_deseo WHERE pieza = ?', id) || {}).n) || 0;
    const com = Number((fila(o, "SELECT COUNT(*) AS n FROM tienda_inv WHERE pieza = ? AND origen = 'compra' AND t >= ?", id, desde) || {}).n) || 0;
    cuenta[id] = [cor, com];
  }
  return { ids: a, cuenta, gana: ganaPelea(cat, a, cuenta) };
}
/** Las dos de la pelea: la más fuerte (rareza y precio; empatadas, la primera de la vitrina) y su rival */
export function rivales(cat, rot) {
  if (rot.length < 2) return null;
  const pr = (id) => cat.precios[cat.piezas[id].r] || 0;
  const orden = rot.slice().sort((x, y) => cat.piezas[y].r - cat.piezas[x].r || pr(y) - pr(x) || rot.indexOf(x) - rot.indexOf(y));
  const uno = orden[0], nom = (id) => cat.piezas[id].n || id;
  const otros = orden.slice(1).filter((id) => nom(id) !== nom(uno));
  const dos = otros.find((id) => cat.piezas[id].c === cat.piezas[uno].c) || otros[0];
  return dos ? [uno, dos] : null;
}
/** La que va ganando: más ♡ + compras; empatadas, la de más compras, y si no, la más fuerte (la primera) */
export function ganaPelea(cat, ids, cuenta) {
  const [a, b] = ids, s = (id) => cuenta[id][0] + cuenta[id][1];
  if (s(a) !== s(b)) return s(a) > s(b) ? a : b;
  if (cuenta[a][1] !== cuenta[b][1]) return cuenta[a][1] > cuenta[b][1] ? a : b;
  return a;
}

// ── LAS ACCIONES ────────────────────────────────────────────────────────────────────────────────────────────────────
/** `/avisos/tienda-accion`: comprar, deshacer, ponerse, regalar, responder un regalo, la lista y el drop del día. */
export function tiendaAccion(o, d, H) {
  const ahora = Date.now();
  const quien = String(d.quien || ''), k = String(d.de || '');
  if (!QUIEN.test(quien)) return mal('faltan datos');
  const cat = catalogo(o);
  const dueno = quien === H.DUENO;
  if (!cat || (!cat.abierta && !dueno)) return mal('cerrada', 404);
  if (!verificado(o, quien, k, dueno)) return mal('verificate', 403);
  vencerRegalos(o, ahora);
  const a = String(d.accion || '');
  const prem = esPremium(o, quien, cat, ahora);
  const tiene = tieneSet(o, quien);

  if (a === 'comprar' || a === 'comprar-col' || a === 'comprar-puesto') {
    // qué se compra y cuánto cuesta, todo calculado acá
    let lineas = [];   // [pieza, precio, grupo]
    let versiones = []; // 👑 lo que te probabas que era una versión incluida: se compra su pieza y se pone la versión
    if (a === 'comprar') {
      const id = String(d.pieza || '');
      const no = vendible(cat, id, ahora);
      if (no) return mal(no);
      // ✏️ el cambio de AKA no se compra como pieza: se pide con el nombre nuevo (`aka`). Una página vieja lo cobraría sin
      // cambiar nada
      if (cat.piezas[id].c === 'serv') return mal('aka_con_nombre');
      if (tiene.has(id)) return mal('ya_la_tienes');
      const p = cat.piezas[id];
      if (p.t.includes('prem') && !prem) return mal('premium', 403);
      if (p.t.includes('num')) return comprarNumerada(o, d, cat, id, ahora, H);
      lineas = [[id, precioPieza(cat, id, prem, ahora), '']];
    } else if (a === 'comprar-col') {
      const id = String(d.col || '');
      const r = precioColeccion(cat, id, tiene, prem);
      if (!r) return mal('no_existe');
      if (!r.falta.length) return mal('ya_la_tienes');
      for (const x of r.falta) { const no = vendible(cat, x, ahora); if (no) return mal(no, 400, { pieza: x }); }
      lineas = repartir(cat, r.falta, r.precio, 'tcol:' + id + ':' + ahora);
    } else {
      // lo que te estás probando: si completa una colección, esa parte se cobra como colección
      const pedidas = Array.isArray(d.piezas) ? [...new Set(d.piezas.map(String))].slice(0, 12) : [];
      if (!pedidas.length) return mal('faltan datos');
      // 👑 una versión incluida no se vende sola (28/11/2026): probártela y «Comprar todo» compra su pieza y te pone la
      // versión. Antes el pedido entero volvía con «incluida»
      const esVer = (x) => { const p = cat.piezas[x]; return !!(p && p.g && p.t.includes('inc') && cat.piezas[p.g]); };
      versiones = pedidas.filter(esVer);
      // (la pieza que ya tienes no se vuelve a comprar: sólo se pone la versión)
      const ids = [...new Set(pedidas.map((x) => (esVer(x) ? cat.piezas[x].g : x)))]
        .filter((x) => !(tiene.has(x) && versiones.some((v) => cat.piezas[v].g === x)));
      for (const x of ids) {
        const no = vendible(cat, x, ahora);
        if (no) return mal(no, 400, { pieza: x });
        if (tiene.has(x)) return mal('ya_la_tienes', 400, { pieza: x });
        if (cat.piezas[x].t.includes('num')) return mal('numerada', 400, { pieza: x });
        if (cat.piezas[x].c === 'serv') return mal('aka_con_nombre', 400, { pieza: x });
        if (cat.piezas[x].t.includes('prem') && !prem) return mal('premium', 403, { pieza: x });
      }
      let sueltas = ids.slice();
      for (const [cid, j] of Object.entries(cat.colecciones)) {
        if (!j.piezas.every((x) => tiene.has(x) || ids.includes(x)) || !j.piezas.some((x) => sueltas.includes(x))) continue;
        const r = precioColeccion(cat, cid, tiene, prem);
        lineas.push(...repartir(cat, r.falta, r.precio, 'tcol:' + cid + ':' + ahora));
        sueltas = sueltas.filter((x) => !j.piezas.includes(x));
      }
      for (const x of sueltas) lineas.push([x, precioPieza(cat, x, prem, ahora), '']);
    }
    const total = lineas.reduce((s, l) => s + l[1], 0);
    const saldo = saldoDe(o, d);
    if (saldo === null) return mal('todavia', 503);
    if (total > saldo) return mal('saldo', 409, { saldo, precio: total });
    const poner = a === 'comprar-puesto' || d.poner === true;
    let hechas = [];
    o.state.storage.transactionSync(() => {
      for (const [x, pr, g] of lineas) {
        dar(o, quien, x, 'compra', pr, ahora, g);
        mover(o, 'tcompra:' + quien + ':' + x + ':' + ahora, quien, -pr, ahora);
        o.sql.exec('DELETE FROM tienda_deseo WHERE quien = ? AND pieza = ?', quien, x);
        // la pieza de una versión que te probabas no se pone: se pone la versión (abajo)
        if (poner && !versiones.some((v) => cat.piezas[v].g === x)) ponerUna(o, quien, cat, x, ahora);
      }
      for (const v of versiones) ponerUna(o, quien, cat, v, ahora);
      hechas = revisarColecciones(o, quien, cat, ahora);
    });
    return { ok: true, piezas: lineas.map((l) => l[0]), total, saldo: saldo - total, colecciones: hechas };
  }

  // ✏️ el cambio de AKA: no es una pieza que se guarda, es un pedido al ciclo (ver `pedirAka()`)
  if (a === 'aka') return pedirAka(o, d, cat, quien, prem, ahora);

  if (a === 'deshacer') {
    const id = String(d.pieza || '');
    const r = fila(o, 'SELECT * FROM tienda_inv WHERE quien = ? AND pieza = ?', quien, id);
    if (!r || r.origen !== 'compra' || r.pagado <= 0) return mal('no_se_puede');
    // una colección comprada junta se deshace entera, y sólo si no te pusiste ninguna de sus piezas
    const grupo = r.grupo ? filas(o, 'SELECT * FROM tienda_inv WHERE quien = ? AND grupo = ?', quien, r.grupo) : [r];
    for (const g of grupo) {
      if (g.usada) return mal('usada');
      if (ahora - g.t >= cat.deshacer_h * 3600000) return mal('tarde');
      if (fila(o, 'SELECT 1 AS x FROM tienda_deshecha WHERE quien = ? AND pieza = ?', quien, g.pieza)) return mal('ya_deshecha');
    }
    const vuelve = grupo.reduce((s, g) => s + g.pagado, 0);
    o.state.storage.transactionSync(() => {
      for (const g of grupo) {
        o.sql.exec('DELETE FROM tienda_inv WHERE quien = ? AND pieza = ?', quien, g.pieza);
        o.sql.exec('INSERT OR REPLACE INTO tienda_deshecha (quien, pieza, t) VALUES (?, ?, ?)', quien, g.pieza, ahora);
        o.sql.exec('DELETE FROM tienda_puesto WHERE quien = ? AND pieza = ?', quien, g.pieza);
      }
      mover(o, 'tdeshacer:' + quien + ':' + (r.grupo || id) + ':' + ahora, quien, vuelve, ahora);
      // si esa compra completó una colección, el premio se va con ella (todavía no se pudo usar)
      for (const [cid, j] of Object.entries(cat.colecciones)) {
        if (!grupo.some((g) => j.piezas.includes(g.pieza))) continue;
        if (!fila(o, 'SELECT 1 AS x FROM tienda_col WHERE quien = ? AND col = ?', quien, cid)) continue;
        o.sql.exec('DELETE FROM tienda_col WHERE quien = ? AND col = ?', quien, cid);
        if (j.premio) {
          o.sql.exec("DELETE FROM tienda_inv WHERE quien = ? AND pieza = ? AND origen = 'coleccion'", quien, j.premio);
          o.sql.exec('DELETE FROM tienda_puesto WHERE quien = ? AND pieza = ?', quien, j.premio);
        }
      }
    });
    return { ok: true, vuelve, piezas: grupo.map((g) => g.pieza) };
  }

  if (a === 'poner') {
    const ranura = String(d.ranura || ''), id = d.pieza == null ? '' : String(d.pieza);
    if (!RANURAS.includes(ranura)) return mal('ranura');
    if (!id) {
      o.sql.exec('DELETE FROM tienda_puesto WHERE quien = ? AND ranura = ?', quien, ranura);
      if (esRanuraFx(ranura) && o.pedirRedibujo) o.pedirRedibujo(quien);
      return { ok: true };
    }
    // 👑 una versión incluida se la pone quien tiene su pieza
    const pz = cat.piezas[id];
    if (!pz) return mal('no_existe');
    if (!tiene.has(id) && !(pz.t.includes('inc') && pz.g && tiene.has(pz.g))) return mal('no_la_tienes');
    // 🃏 un efecto va sólo en SU carta (28/11/2026): uno de Temporada, en la ranura de la Temporada
    if (ranuraDe(pz) !== ranura) return mal('ranura', 400, pz.c === 'carta' ? { carta: pz.carta || 'temporada' } : {});
    o.state.storage.transactionSync(() => ponerUna(o, quien, cat, id, ahora));
    return { ok: true };
  }

  if (a === 'regalar') return regalar(o, d, cat, prem, ahora, H);
  if (a === 'regalo') return responderRegalo(o, d, cat, ahora);

  if (a === 'deseo') {
    const id = String(d.pieza || '');
    if (!cat.piezas[id]) return mal('no_existe');
    if (d.si === false) o.sql.exec('DELETE FROM tienda_deseo WHERE quien = ? AND pieza = ?', quien, id);
    else {
      const n = Number((fila(o, 'SELECT COUNT(*) AS n FROM tienda_deseo WHERE quien = ?', quien) || {}).n) || 0;
      if (n >= 60) return mal('lista_llena');
      o.sql.exec('INSERT OR IGNORE INTO tienda_deseo (quien, pieza, t) VALUES (?, ?, ?)', quien, id, ahora);
    }
    return { ok: true };
  }
  if (a === 'deseo-publico') {
    o.sql.exec('INSERT OR REPLACE INTO tienda_pref (quien, deseo_publico) VALUES (?, ?)', quien, d.si ? 1 : 0);
    return { ok: true };
  }

  if (a === 'regalo-abrir') return abrirRegalo(o, d, cat, quien, tiene, prem, dueno, ahora, H);
  if (a === 'regalo-comprar') return comprarRegalo(o, d, cat, quien, tiene, ahora, H);

  // 🐉 el drop del día: gratis, uno por día (a la medianoche, hora del este), con las chances de los Dragón Drops. Como
  // el del Pase, para los Miembros de DRA. No se compra: la Tienda sigue sin azar en lo que vende
  if (a === 'drop') {
    const P = o.paseDatos();
    if (!P.miembros.has(quien) && !dueno) return mal('no_miembro', 403);
    const origen = 'tdia:' + H.diaET(ahora);
    const ya = fila(o, 'SELECT id, abierto FROM drops WHERE quien = ? AND origen = ?', quien, origen);
    if (ya && ya.abierto) return mal('ya', 409);
    if (!ya) o.dropDar(quien, origen, 0);
    const f = fila(o, 'SELECT id FROM drops WHERE quien = ? AND origen = ?', quien, origen);
    if (!f) return mal('no_existe');
    const r = o.dropAbrir(quien, f.id);
    return r.error ? mal(r.error) : Object.assign({ ok: true }, r);
  }

  // 🏆 la #1 de una edición, para el campeón: la da el dueño
  if (a === 'num-campeon') {
    if (!dueno) return mal('no', 403);
    const id = String(d.pieza || ''), para = String(d.para || '');
    if (!cat.ediciones[id] || !QUIEN.test(para)) return mal('faltan datos');
    if (fila(o, 'SELECT 1 AS x FROM tienda_num WHERE pieza = ? AND numero = 1', id)) return mal('ya');
    o.state.storage.transactionSync(() => {
      o.sql.exec('INSERT INTO tienda_num (pieza, numero, quien, t) VALUES (?, 1, ?, ?)', id, para, ahora);
      dar(o, para, id, 'campeon', 0, ahora);
    });
    o.aBandeja(para, 'tnum:' + id, 'tienda', '🏆 La #1 es tuya', 'Por campeón: la #1 de la edición de 10 ya está en tu Inventario.', '#/tienda', '', ahora);
    return { ok: true };
  }
  return mal('accion');
}

// ── 🎁 LOS REGALOS DE LA VITRINA ─────────────────────────────────────────────────────────────────────────────────────
// Dlx, 25/11/2026: «haz q las piezas de las vitrinas estén como tapados por regalos y al hacer click se desbloquea
// ofertas de diferentes cosas… pueden ser gratis pero la probabilidad es baja, así como lo hace brawl stars». Decidido con
// AskUserQuestion el mismo día: «Pieza + otras cosas», «Cada día», «2 % por regalo». Como el Night Market de VALORANT
// (cartas tapadas, una tirada por persona que no se vuelve a tirar) y el «Tap to Reveal» de Brawl Stars.
//   · uno por pieza de la vitrina (las primeras `REGALOS_MAX`), y se renuevan a la medianoche, hora del este
//   · lo que sale se decide AL ABRIR y se guarda: volver a entrar no vuelve a tirar
//   · las chances (`REGALO_CHANCES`): la pieza GRATIS 2 %, un Dragón Drop 4 % (los Miembros de DRA, como el del día; si no,
//     Puntos), Puntos de Tienda 6 %, y si no la pieza con un descuento (`REGALO_DESC`: los chicos salen más). La pieza es
//     casi siempre la de ese lugar de la vitrina; a veces otra del catálogo (`REGALO_OTRA`), y otra siempre que ésa ya sea
//     tuya o no se pueda vender
//   · comprar una oferta es una compra como las otras (se deshace igual, devuelve lo que pagaste), sólo hasta la medianoche
// ⚠️ La XP del Pase quedó afuera: sale de las Tareas, que calcula el ciclo; un regalo no tiene cómo sumarle sin tocar el Pase
// Dlx, 25/11/2026, al ver la 8.38 con ocho: «que hayan menos, son demasiados, quizás unos 5». Las otras piezas de la
// vitrina se ven como siempre
// ── ✏️ EL CAMBIO DE AKA, COMPRADO (02/12/2026) ──────────────────────────────────────────────────────────────────────
// Dlx: «haz que el cambio de AKA de la tienda esté disponible». La pieza de la ranura `serv` («Cambio de nombre», S1) no
// se guarda en el inventario: es un PEDIDO. Se compra con el nombre nuevo, que se revisa acá con lo que el ciclo mandó
// (`a_mano_opc.aka`: los nombres y alias que ya son de alguien, y los famosos), se cobra al pedirlo y queda en la cola
// de «A mano» (tabla `a_mano`, tipo `aka`). El ciclo (`bot/a_mano.py`, paso 2d de `escuchar`) lo vuelve a revisar con la
// Lista de verdad, lo aplica —la Lista, el alias viejo → nuevo y el apodo de DRA— y avisa; si lo rechaza, o Dlx lo
// cancela desde el Dashboard, los Puntos vuelven solos (`akaCerrar()`). Las veces que quieras: cada vez cuesta lo mismo.
// ⚠️ Las reglas del nombre están dos veces a propósito, acá y en bot/filtro_nombres.py: acá para no cobrar algo que
// seguro se rechaza; allá, la que manda. El self-check de Python compara las dos listas.
export const AKA_MIN = 2;
export const AKA_MAX = 20;
//: cuántos cambios de AKA pueden esperar al ciclo a la vez, de todos (uno por persona)
export const AKA_EN_COLA = 40;
//: cuántos días se muestra el resultado del último pedido en la Tienda
export const AKA_DIAS = 30;
//: las palabras que no van en un nombre (enteras, después de pasar el «leet» a letras). La misma lista que
//: `FEAS` de bot/filtro_nombres.py
export const AKA_FEAS = ['puta', 'puto', 'putita', 'mierda', 'verga', 'vrga', 'pendejo', 'pendeja', 'marica', 'maricon',
  'culero', 'culera', 'cabron', 'cabrona', 'chingada', 'chingado', 'pinga', 'zorra', 'perra', 'coño', 'cono', 'concha',
  'conchatumadre', 'malparido', 'malparida', 'gonorrea', 'hijueputa', 'hijodeputa', 'idiota', 'imbecil', 'estupido',
  'retrasado', 'mongolico', 'subnormal', 'sudaca', 'negrata', 'violador', 'pedofilo', 'porno', 'sexo', 'pene', 'vagina',
  'fuck', 'fucker', 'shit', 'bitch', 'cunt', 'dick', 'pussy', 'whore', 'slut', 'nigga', 'nigger', 'faggot', 'retard',
  'nazi', 'hitler', 'kkk'];
//: y las que no van ni siquiera pegadas a otra palabra (`FEAS_DENTRO` de bot/filtro_nombres.py)
export const AKA_FEAS_DENTRO = ['hijodeputa', 'hijueputa', 'conchatumadre', 'malparido', 'nigger', 'nigga', 'faggot',
  'maricon', 'pedofil', 'violador', 'hitler'];
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's' };
const BANDERA = /[\u{1F1E6}-\u{1F1FF}]/gu;
/** La clave de una persona, como `comun/claves.clave()`: NFD, minúsculas, y todo lo alfanumérico de cualquier alfabeto */
export const claveAka = (s) => String(s == null ? '' : s).replace(BANDERA, '').replace(/❓/g, '').normalize('NFD').toLowerCase()
  .replace(/[^\p{L}\p{N}]/gu, '');
/** Como `famosos.plano()`: sin tildes, sin signos ni espacios, en minúsculas, sólo a-z y 0-9 */
export const planoAka = (s) => String(s == null ? '' : s).normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]/g, '');
/** Como `famosos._sin_adornos()`: el número del final, las letras repetidas y un «MC», «el», «real»… pegado */
export function sinAdornosAka(n) {
  const out = new Set();
  for (const x of [n, n.replace(/\d+$/, '')]) {
    for (const y of [x, x.replace(/(.)\1+/g, '$1')]) {
      for (const z of [y, y.replace(/^(?:mc|el|the|real|elreal)/, ''), y.replace(/(?:mc|oficial|official|real|rap)$/, '')]) {
        if (z.length >= 2) out.add(z);
      }
    }
  }
  return out;
}
/** ¿Lleva una palabra fea? Por palabra entera (con el «leet» pasado a letras) y, las peores, también pegadas */
export function feoAka(nombre) {
  const base = String(nombre || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[013457@$]/g, (c) => LEET[c] || c);
  const palabras = base.split(/[^a-zñ]+/).filter(Boolean);
  if (palabras.some((w) => AKA_FEAS.includes(w) || AKA_FEAS.includes(w.replace(/(.)\1+/g, '$1')))) return true;
  const junto = base.replace(/[^a-zñ]/g, '');
  return AKA_FEAS_DENTRO.some((w) => junto.includes(w) || junto.replace(/(.)\1+/g, '$1').includes(w));
}
/**
 * ¿Vale este nombre? `{nuevo}` (limpio) o `{error}`. `ctx`: `actual` (su nombre de hoy), `yo` (su clave), `ocupados`
 * (`{clave: clave de su dueño}`: los nombres de la Lista y los alias) y `famosos` (los planos con adornos de
 * `famosos._CON_ADORNOS`). Pura: la usan el objeto y sus pruebas
 */
export function validarAka(nuevo0, ctx = {}) {
  const nuevo = String(nuevo0 == null ? '' : nuevo0).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(BANDERA, '').replace(/\s+/g, ' ').trim();
  const largo = [...nuevo].length;
  if (largo > AKA_MAX) return { error: 'aka_largo' };
  if (/https?|www\.|discord|\.gg\b|\.(com|net|org|io|xyz|ly|me|tv|gg)\b/i.test(nuevo)) return { error: 'aka_link' };
  if (!/^[\p{L}\p{M}\p{N} .\-_'!?&+*~^()]+$/u.test(nuevo)) return { error: 'aka_signos' };
  const k = claveAka(nuevo);
  if (largo < AKA_MIN || k.length < AKA_MIN) return { error: 'aka_corto' };
  if (nuevo === String(ctx.actual || '').replace(BANDERA, '').trim()) return { error: 'aka_mismo' };
  if (feoAka(nuevo)) return { error: 'aka_feo' };
  const due = ctx.ocupados && Object.prototype.hasOwnProperty.call(ctx.ocupados, k) ? ctx.ocupados[k] : null;
  if (due != null && due !== String(ctx.yo || '')) return { error: 'aka_ocupado' };
  const fam = new Set(ctx.famosos || []);
  const p = planoAka(nuevo);
  if (p && [...sinAdornosAka(p)].some((x) => fam.has(x))) return { error: 'aka_famoso' };
  return { nuevo };
}
const akaPieza = (cat) => Object.keys(cat.piezas).find((id) => cat.piezas[id].c === 'serv') || null;
/** El último cambio de AKA de esa persona (de los últimos `AKA_DIAS`), para la Tienda: `null` si no pidió ninguno */
export function akaDe(o, quien, ahora = Date.now()) {
  let r = null;
  try {
    r = fila(o, "SELECT id, datos, estado, creado, aplicado, error FROM a_mano WHERE tipo = 'aka' AND quien = ? AND creado > ? " +
      'ORDER BY creado DESC LIMIT 1', 'tienda:' + quien, ahora - AKA_DIAS * DIA_MS);
  } catch (e) { return null; }   // (un objeto sin la tabla de «A mano», como el de algunas pruebas)
  if (!r) return null;
  let x = {};
  try { x = JSON.parse(r.datos) || {}; } catch (e) { x = {}; }
  return { id: r.id, estado: r.estado, nuevo: x.nuevo || '', viejo: x.n || '', precio: x.precio || 0, error: r.error || '', creado: r.creado, aplicado: r.aplicado || 0 };
}
function pedirAka(o, d, cat, quien, prem, ahora) {
  const id = akaPieza(cat);
  if (!id) return mal('no_existe');
  const no = vendible(cat, id, ahora);
  if (no) return mal(no);
  // sólo quien está en la Lista tiene un AKA que cambiar (`roles_dir`: cada persona de la Lista con su Discord)
  const yo = ((o.leer('roles_dir') || {}).dir || []).find((x) => x && String(x.id) === quien);
  if (!yo) return mal('aka_sin_lista', 403);
  // 🔁 una clave por toque de la página: tocar dos veces, o reintentar, no pide (ni cobra) dos veces
  const clave = /^[a-z0-9]{8,32}$/.test(String(d.clave || '')) ? String(d.clave) : ahora.toString(36) + Math.random().toString(36).slice(2, 10);
  const rid = 'am-' + clave;
  if (fila(o, "SELECT 1 AS x FROM a_mano WHERE id = ? AND quien = ?", rid, 'tienda:' + quien)) return { ok: true, ya: true, aka: akaDe(o, quien, ahora) };
  if (fila(o, "SELECT 1 AS x FROM a_mano WHERE tipo = 'aka' AND quien = ? AND estado = 'pendiente'", 'tienda:' + quien)) return mal('aka_pendiente', 409);
  const cola = Number((fila(o, "SELECT COUNT(*) AS n FROM a_mano WHERE tipo = 'aka' AND estado = 'pendiente'") || {}).n) || 0;
  if (cola >= AKA_EN_COLA) return mal('aka_cola', 503);
  const ak = (o.leer('a_mano_opc') || {}).aka || {};
  const v = validarAka(d.nuevo, { actual: yo.n, yo: claveAka(yo.n), ocupados: ak.ocupados || {}, famosos: ak.famosos || [] });
  if (v.error) return mal(v.error);
  const precio = precioPieza(cat, id, prem, ahora);
  const saldo = saldoDe(o, d);
  if (saldo === null) return mal('todavia', 503);
  if (precio > saldo) return mal('saldo', 409, { saldo, precio });
  const datos = { id: quien, k: String(yo.k || '').slice(0, 60), n: String(yo.n || '').slice(0, 60), nuevo: v.nuevo, precio, pieza: id,
    motivo: 'Lo compró en la Tienda' };
  o.state.storage.transactionSync(() => {
    o.sql.exec('INSERT INTO a_mano (id, tipo, datos, estado, creado, quien) VALUES (?, ?, ?, ?, ?, ?)', rid, 'aka', JSON.stringify(datos),
      'pendiente', ahora, 'tienda:' + quien);
    mover(o, 'taka:' + quien + ':' + rid, quien, -precio, ahora);
  });
  return { ok: true, aka: akaDe(o, quien, ahora), precio, saldo: saldo - precio };
}
/**
 * Cuando un cambio de AKA se cierra (lo llaman `aManoEstados()` y `duenoAMano()` de bot/avisos.js): `aplicado` avisa
 * en la campana; `error` o `cancelado` devuelven los Puntos (una vez: el id del movimiento es el del pedido). Y si el
 * ciclo lo aplicó después de cancelado, el nombre ya cambió: la devolución se saca (se cobró por algo que pasó).
 */
export function akaCerrar(o, rid, estado, motivo = '', ahora = Date.now(), antes = 'pendiente') {
  const r = fila(o, "SELECT datos FROM a_mano WHERE id = ? AND tipo = 'aka'", rid);
  if (!r) return;
  let x = {};
  try { x = JSON.parse(r.datos) || {}; } catch (e) { x = {}; }
  const quien = String(x.id || '');
  if (!QUIEN.test(quien)) return;
  const dev = 'taka-dev:' + quien + ':' + rid;
  if (estado === 'aplicado') {
    if (antes === 'cancelado') o.sql.exec('DELETE FROM tienda WHERE id = ?', dev);
    o.aBandeja(quien, 'taka:' + rid, 'tienda', '✏️ Ya te llamas ' + x.nuevo, '«' + (x.n || '') + '» queda como tu alias.', '#/tienda/aka', '', ahora);
    return;
  }
  if (fila(o, 'SELECT 1 AS x FROM tienda WHERE id = ?', dev)) return;
  mover(o, dev, quien, Number(x.precio) || 0, ahora);
  o.aBandeja(quien, 'taka:' + rid, 'tienda', '↩️ Tu cambio de AKA no se hizo', (motivo ? motivo + '. ' : '') + 'Te devolvimos los ' +
    num(Number(x.precio) || 0) + ' Puntos.', '#/tienda/aka', '', ahora);
}

export const REGALOS_MAX = 5;
export const REGALO_CHANCES = { gratis: 0.02, drop: 0.04, pdt: 0.06 };
export const REGALO_DESC = [[10, 18], [15, 16], [20, 14], [25, 12], [30, 10], [35, 9], [40, 8], [45, 7], [50, 6]];
export const REGALO_PDT = [[200, 30], [300, 25], [500, 22], [800, 15], [1200, 8]];
export const REGALO_OTRA = 0.5;   // 28/11/2026: de 0.3 a 0.5, para que los regalos varíen más
const DIA_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Un número de 32 bits estable para un texto (FNV-1a), y de ahí una secuencia (mulberry32): la tirada de un regalo */
function semilla(txt) {
  let h = 0x811c9dc5;
  for (const ch of String(txt)) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return () => { h = (h + 0x6D2B79F5) >>> 0; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const porPeso = (azar, xs) => { const tot = xs.reduce((a, x) => a + x[1], 0); let r = azar() * tot; for (const x of xs) { r -= x[1]; if (r < 0) return x[0]; } return xs[xs.length - 1][0]; };
/** ¿Puede salir esta pieza en un regalo para alguien? Lo que se vende ahora, que no es tuyo, y nada especial */
function regalable(cat, id, tiene, prem, ahora) {
  const p = cat.piezas[id];
  if (!p || tiene.has(id) || vendible(cat, id, ahora)) return false;
  if (p.c === 'serv' || cat.gratis[id] || p.t.some((x) => ['num', 'gratis', 'col', 'nav', 'pronto', 'inc'].includes(x))) return false;
  return !p.t.includes('prem') || prem;
}
/**
 * 🎲 Lo que sale en el regalo `i` de hoy para `quien`. Determinístico con la sal del objeto (que la página no conoce), así
 * que dos aperturas del mismo regalo dan lo mismo aunque la primera no se haya guardado. `miembro`: si puede recibir un Drop.
 */
export function tiradaRegalo(cat, sal, quien, dia, i, tiene, prem, miembro, ahora = Date.now()) {
  const azar = semilla(sal + '|' + quien + '|' + dia + '|' + i);
  const r = azar();
  const ids = cat.vitrina.ids || [];
  const propia = ids[i];
  const otras = Object.keys(cat.piezas).filter((x) => x !== propia && regalable(cat, x, tiene, prem, ahora)).sort();
  const elegir = () => {
    if (regalable(cat, propia, tiene, prem, ahora) && !(azar() < REGALO_OTRA && otras.length)) return propia;
    return otras.length ? otras[Math.floor(azar() * otras.length)] : null;
  };
  const C = REGALO_CHANCES;
  if (r < C.gratis) { const p = elegir(); if (p) return { k: 'gratis', p }; }
  if (r < C.gratis + C.drop && miembro) return { k: 'drop' };
  if (r < C.gratis + C.drop + C.pdt || (r < C.gratis + C.drop && !miembro)) return { k: 'pdt', n: porPeso(azar, REGALO_PDT) };
  const p = elegir();
  if (!p) return { k: 'pdt', n: porPeso(azar, REGALO_PDT) };
  const desc = porPeso(azar, REGALO_DESC);
  const base = precioPieza(cat, p, prem, ahora);
  return { k: 'pieza', p, desc, base, precio: Math.max(50, Math.round(base * (100 - desc) / 100 / 50) * 50) };
}
const salDe = (o) => { let x = o.leer('tienda_sal'); if (!x) { x = crypto.randomUUID(); o.guardar('tienda_sal', x); } return x; };
/** `{dia, n, ab: {i: oferta + usado}}`: los regalos de hoy de alguien (lo de los cerrados no sale del objeto) */
function regalosDeHoy(o, quien, cat, dia) {
  const n = Math.min(REGALOS_MAX, (cat.vitrina.ids || []).length);
  const ab = {};
  for (const r of filas(o, 'SELECT i, oferta, usado FROM tienda_dia WHERE quien = ? AND dia = ?', quien, dia)) {
    try { ab[r.i] = Object.assign(JSON.parse(r.oferta), { usado: !!r.usado }); } catch (e) { /* una fila rota no se muestra */ }
  }
  return { dia, n, ab };
}
function abrirRegalo(o, d, cat, quien, tiene, prem, dueno, ahora, H) {
  const dia = H.diaET(ahora), i = Number(d.i);
  const n = Math.min(REGALOS_MAX, (cat.vitrina.ids || []).length);
  if (!Number.isInteger(i) || i < 0 || i >= n) return mal('regalo');
  const ya = fila(o, 'SELECT oferta, usado FROM tienda_dia WHERE quien = ? AND dia = ? AND i = ?', quien, dia, i);
  if (ya) return { ok: true, i, oferta: Object.assign(JSON.parse(ya.oferta), { usado: !!ya.usado }), ya: true };
  let miembro = dueno;
  try { miembro = miembro || o.paseDatos().miembros.has(quien); } catch (e) { /* sin datos del Pase: sin Drop */ }
  const of = tiradaRegalo(cat, salDe(o), quien, dia, i, tiene, prem, miembro, ahora);
  const usado = of.k !== 'pieza' ? 1 : 0;
  let hechas = [];
  o.state.storage.transactionSync(() => {
    o.sql.exec('INSERT INTO tienda_dia (quien, dia, i, oferta, t, usado) VALUES (?, ?, ?, ?, ?, ?)', quien, dia, i, JSON.stringify(of), ahora, usado);
    if (of.k === 'gratis') {
      dar(o, quien, of.p, 'regalo-dia', 0, ahora);
      o.sql.exec('DELETE FROM tienda_deseo WHERE quien = ? AND pieza = ?', quien, of.p);
      hechas = revisarColecciones(o, quien, cat, ahora);
    } else if (of.k === 'pdt') mover(o, 'tregdia:' + quien + ':' + dia + ':' + i, quien, of.n, ahora);
    else if (of.k === 'drop') o.dropDar(quien, 'treg:' + dia + ':' + i, 0, ahora);
  });
  return { ok: true, i, oferta: Object.assign({}, of, { usado: !!usado }), colecciones: hechas };
}
function comprarRegalo(o, d, cat, quien, tiene, ahora, H) {
  const dia = H.diaET(ahora), i = Number(d.i);
  if (d.dia && (!DIA_RE.test(String(d.dia)) || String(d.dia) !== dia)) return mal('vencido', 409);
  const r = Number.isInteger(i) ? fila(o, 'SELECT oferta, usado FROM tienda_dia WHERE quien = ? AND dia = ? AND i = ?', quien, dia, i) : null;
  if (!r) return mal('regalo');
  const of = JSON.parse(r.oferta);
  if (of.k !== 'pieza') return mal('regalo');
  if (r.usado || tiene.has(of.p)) return mal('ya_la_tienes');
  const no = vendible(cat, of.p, ahora);
  if (no) return mal(no);
  const saldo = saldoDe(o, d);
  if (saldo === null) return mal('todavia', 503);
  if (of.precio > saldo) return mal('saldo', 409, { saldo, precio: of.precio });
  let hechas = [];
  o.state.storage.transactionSync(() => {
    dar(o, quien, of.p, 'compra', of.precio, ahora);
    mover(o, 'tcompra:' + quien + ':' + of.p + ':' + ahora, quien, -of.precio, ahora);
    o.sql.exec('UPDATE tienda_dia SET usado = 1 WHERE quien = ? AND dia = ? AND i = ?', quien, dia, i);
    o.sql.exec('DELETE FROM tienda_deseo WHERE quien = ? AND pieza = ?', quien, of.p);
    if (d.poner === true) ponerUna(o, quien, cat, of.p, ahora);
    hechas = revisarColecciones(o, quien, cat, ahora);
  });
  return { ok: true, piezas: [of.p], total: of.precio, saldo: saldo - of.precio, colecciones: hechas };
}

/** Reparte el precio de una compra junta entre sus piezas (para deshacer y para la diferencia), sumando justo. */
function repartir(cat, piezas, precio, grupo) {
  const base = piezas.map((x) => cat.precios[cat.piezas[x].r]);
  const suma = base.reduce((a, b) => a + b, 0) || 1;
  const out = piezas.map((x, i) => [x, Math.floor(precio * base[i] / suma), grupo]);
  out[0][1] += precio - out.reduce((a, l) => a + l[1], 0);
  return out;
}
/** Ponerse una pieza: queda en su ranura y ya no se puede deshacer («usar» es ponérsela, aunque sea sólo en la página) */
function ponerUna(o, quien, cat, id, ahora) {
  // 🃏 la ranura de un efecto es la de SU carta (28/11/2026)
  const c = ranuraDe(cat.piezas[id]);
  if (!RANURAS.includes(c)) return;
  o.sql.exec('INSERT OR REPLACE INTO tienda_puesto (quien, ranura, pieza, t) VALUES (?, ?, ?, ?)', quien, c, id, ahora);
  // 🃏 un efecto de carta va también en la foto de /card (tanda 3b): se pide el redibujo, con el mismo freno que el marco
  if (esRanuraFx(c) && o.pedirRedibujo) { try { o.pedirRedibujo(quien); } catch (e) { /* sin redibujo: la de antes */ } }
  o.sql.exec('UPDATE tienda_inv SET usada = 1 WHERE quien = ? AND pieza = ?', quien, id);
  // 👑 ponerse una versión incluida es usar su pieza (28/11/2026): sin esto, la pieza se deshacía con la versión puesta,
  // y la versión quedaba puesta sin pieza. Con las versiones de cualquier pieza (no sólo las ediciones, que no se deshacen)
  const pz = cat.piezas[id];
  if (pz && pz.g && pz.t.includes('inc')) o.sql.exec('UPDATE tienda_inv SET usada = 1 WHERE quien = ? AND pieza = ?', quien, pz.g);
}

//: lo que un Drop no da: las variantes de un país o de un servidor («País · Chile», «Servidor · SNK»), porque la de otro no sirve, y las de campeón
const NO_EN_DROP = /^(País|Servidor) · |^Campeón del /;
// ── 🎁 UNA PIEZA ASEGURADA (27/12/2026, bot/redes_premio.js) ─────────────────────────────────────────────────────────
/**
 * Qué pieza le toca a alguien que tiene asegurada una de rareza `min` a `max` y le salió `r`. Siempre una que no tiene y que hoy se puede tener
 * (`regalable()`: ni ediciones, ni premios de colección, ni Navidad, ni gratis, ni fuera de fecha; y ninguna sólo-Premium, tampoco a quien
 * lo tiene). Si de `r` no le falta ninguna, otra de las aseguradas; si las tiene todas, '' (nunca sale de `min`–`max`). Las variantes de una misma pieza
 * (`g`: la bandera de cada país) cuentan como UNA al elegir: si no, saldrían casi siempre banderas. Pura.
 */
export function elegirAsegurada(cat, tiene, min, max, r, azar, ahora = Date.now(), { antes = '', ajenas = true } = {}) {
  const orden = [];
  for (let x = r; x <= max; x++) orden.push(x);
  for (let x = r - 1; x >= min; x--) orden.push(x);
  for (const rz of orden) {
    const grupos = {};
    for (const id of Object.keys(cat.piezas).sort()) {
      if (cat.piezas[id].r === rz && regalable(cat, id, tiene, false, ahora) && (ajenas || !NO_EN_DROP.test(cat.piezas[id].n))) (grupos[cat.piezas[id].g || id] = grupos[cat.piezas[id].g || id] || []).push(id);
    }
    let gs = Object.values(grupos);
    // `antes`: si queda alguna de esa clase, sale de ahí (el Star Dragon trae efectos de tarjeta)
    if (antes && gs.some((g) => cat.piezas[g[0]].c === antes)) gs = gs.filter((g) => cat.piezas[g[0]].c === antes);
    if (gs.length) { const g = gs[Math.floor(azar() * gs.length)]; return g[Math.floor(azar() * g.length)]; }
  }
  return '';
}
/** La da: `{pieza: {id, n, r, c}, colecciones}`; `{puntos}`, un cuarto del precio de `min`, si ya las tiene todas (los paga quien llama); o `{error: 'todavia'}` con la Tienda cerrada. Va adentro de una transacción */
export function darAsegurada(o, quien, { min, max, r, azar, origen, antes, ajenas }, ahora = Date.now()) {
  const cat = catalogo(o, ahora);
  if (!cat || !cat.abierta) return { error: 'todavia' };
  const id = elegirAsegurada(cat, tieneSet(o, quien), min, max, r, azar, ahora, { antes, ajenas });
  if (!id) return { puntos: Math.round(cat.precios[min] / 4) };
  dar(o, quien, id, origen, 0, ahora);
  o.sql.exec('DELETE FROM tienda_deseo WHERE quien = ? AND pieza = ?', quien, id);
  const p = cat.piezas[id];
  return { pieza: { id, n: p.n, r: p.r, c: p.c }, colecciones: revisarColecciones(o, quien, cat, ahora) };
}

/** Las ediciones de 10: una por persona, para quien jugó en la temporada; el número más bajo libre (la #1 es del campeón) */
function comprarNumerada(o, d, cat, id, ahora, H) {
  const quien = String(d.quien);
  const e = cat.ediciones[id];
  if (!jugo(o, quien, cat) && quien !== H.DUENO) return mal('no_jugaste', 403);
  if (fila(o, 'SELECT 1 AS x FROM tienda_num WHERE pieza = ? AND quien = ?', id, quien)) return mal('ya_la_tienes');
  const usados = new Set(filas(o, 'SELECT numero FROM tienda_num WHERE pieza = ?', id).map((r) => r.numero));
  let n = 0;
  for (let i = 2; i <= e.copias; i++) if (!usados.has(i)) { n = i; break; }
  if (!n) return mal('agotada', 409);
  const precio = precioPieza(cat, id, false, ahora);
  const saldo = saldoDe(o, d);
  if (saldo === null) return mal('todavia', 503);
  if (precio > saldo) return mal('saldo', 409, { saldo, precio });
  o.state.storage.transactionSync(() => {
    o.sql.exec('INSERT INTO tienda_num (pieza, numero, quien, t) VALUES (?, ?, ?, ?)', id, n, quien, ahora);
    // las numeradas no se deshacen: con deshacer, alguien podría guardarse una copia 24 horas sin decidirse
    dar(o, quien, id, 'numerada', precio, ahora);
    mover(o, 'tcompra:' + quien + ':' + id + ':' + ahora, quien, -precio, ahora);
    o.sql.exec('DELETE FROM tienda_deseo WHERE quien = ? AND pieza = ?', quien, id);
  });
  return { ok: true, piezas: [id], numero: n, total: precio, saldo: saldo - precio };
}

/** Regalar una pieza o una colección (lo que le falta a quien la recibe). Le llega a la campana; la acepta o la rechaza. */
function regalar(o, d, cat, prem, ahora, H) {
  const quien = String(d.quien);
  const para_k = String(d.para || '');
  if (!H.claveValida(para_k) || para_k === String(d.de || '')) return mal('para');
  const quienes = o.quienesDeClave(para_k);
  if (!quienes.length) return mal('no_verificado', 400);
  if (quienes.includes(quien)) return mal('para');
  if (!jugo(o, quien, cat) && quien !== H.DUENO) return mal('no_jugaste', 403);
  const semana = H.rangoDiaET(H.semanaDeDia(H.diaET(ahora))[0])[0];
  const enviados = Number((fila(o, 'SELECT COUNT(*) AS n FROM tienda_regalo WHERE de = ? AND t >= ?', quien, semana) || {}).n) || 0;
  if (enviados >= cat.regalos_semana) return mal('tope', 429, { tope: cat.regalos_semana });
  const suyo = new Set();
  for (const q of quienes) for (const x of tieneSet(o, q)) suyo.add(x);
  let piezas, precio, que;
  if (d.col) {
    que = 'col:' + String(d.col);
    const r = precioColeccion(cat, String(d.col), suyo, prem);
    if (!r) return mal('no_existe');
    if (!r.falta.length) return mal('ya_lo_tiene');
    for (const x of r.falta) { const no = vendible(cat, x, ahora) || (noSeRegala(cat, x) ? 'no_se_regala' : ''); if (no) return mal(no, 400, { pieza: x }); }
    piezas = r.falta; precio = r.precio;
  } else {
    const id = String(d.pieza || '');
    que = id;
    const no = vendible(cat, id, ahora);
    if (no) return mal(no);
    if (noSeRegala(cat, id)) return mal('no_se_regala');
    if (suyo.has(id)) return mal('ya_lo_tiene');
    piezas = [id]; precio = precioPieza(cat, id, prem, ahora);
  }
  const saldo = saldoDe(o, d);
  if (saldo === null) return mal('todavia', 503);
  if (precio > saldo) return mal('saldo', 409, { saldo, precio });
  const msg = Number.isInteger(d.msg) && d.msg >= 0 && d.msg < MENSAJES.length ? d.msg : 0;
  const id = 'r' + ahora.toString(36) + Math.floor(Math.random() * 1e6).toString(36);
  const para = quienes[0];
  o.state.storage.transactionSync(() => {
    o.sql.exec('INSERT INTO tienda_regalo (id, de, para, para_k, que, piezas, pagado, msg, t, fin) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      id, quien, para, para_k, que, JSON.stringify(piezas), precio, msg, ahora, ahora + cat.regalo_dias * DIA_MS);
    mover(o, 'tregalo:' + quien + ':' + id, quien, -precio, ahora);
  });
  // 🧑 con su nombre (18/11/2026): decía la clave del perfil
  const kq = o.claveDe(quien);
  const de = nombreDe(o, kq) || kq || 'Alguien';
  o.aBandeja(para, 'tregalo:' + id, 'tienda', '🎁 ' + de + ' te mandó un regalo', (MENSAJES[msg] ? '«' + MENSAJES[msg] + '» · ' : '') +
    'Acéptalo o recházalo en la Tienda: tienes ' + cat.regalo_dias + ' días.', '#/tienda', '', ahora);
  return { ok: true, id, total: precio, saldo: saldo - precio, quedan: cat.regalos_semana - enviados - 1 };
}
function responderRegalo(o, d, cat, ahora) {
  const quien = String(d.quien);
  const r = fila(o, "SELECT * FROM tienda_regalo WHERE id = ? AND estado = 'pendiente'", String(d.id || ''));
  if (!r || r.para !== quien) return mal('no_existe', 404);
  const piezas = JSON.parse(r.piezas);
  if (d.si) {
    // lo que ya tenía cuando lo acepta (lo compró en el medio) le vuelve a quien regaló, en proporción
    const tiene = tieneSet(o, quien);
    const base = piezas.map((x) => cat.precios[(cat.piezas[x] || { r: 0 }).r]);
    const suma = base.reduce((a, b) => a + b, 0) || 1;
    const vuelve = Math.round(piezas.reduce((s, x, i) => s + (tiene.has(x) ? r.pagado * base[i] / suma : 0), 0));
    let hechas = [];
    o.state.storage.transactionSync(() => {
      o.sql.exec("UPDATE tienda_regalo SET estado = 'aceptado', t_estado = ? WHERE id = ?", ahora, r.id);
      for (const x of piezas) dar(o, quien, x, 'regalo', 0, ahora);
      if (vuelve) mover(o, 'tregalo-vuelve:' + r.de + ':' + r.id, r.de, vuelve, ahora);
      hechas = revisarColecciones(o, quien, cat, ahora);
    });
    o.aBandeja(r.de, 'tregalo-r:' + r.id, 'tienda', '🎁 Aceptaron tu regalo', (o.claveDe(quien) || 'Lo') + ' ya lo tiene en su Inventario.', '#/tienda', '', ahora);
    return { ok: true, piezas, colecciones: hechas };
  }
  o.state.storage.transactionSync(() => {
    o.sql.exec("UPDATE tienda_regalo SET estado = 'rechazado', t_estado = ? WHERE id = ?", ahora, r.id);
    mover(o, 'tregalo-vuelve:' + r.de + ':' + r.id, r.de, r.pagado, ahora);
  });
  o.aBandeja(r.de, 'tregalo-r:' + r.id, 'tienda', 'Tu regalo volvió', 'No lo aceptaron: te volvieron ' + num(r.pagado) + ' Puntos.', '#/tienda', '', ahora);
  return { ok: true };
}

// ── CARGAR EL CATÁLOGO (la clave del ciclo, desde `bot/tienda_subir.py`) ─────────────────────────────────────────────
/**
 * Guarda el catálogo nuevo. Los precios nunca suben: si una pieza baja, quien la compró en los últimos `baja_dias` días
 * recibe la diferencia (en proporción a lo que pagó). Y la lista de deseos avisa lo que entra en la vitrina o baja.
 */
export function catalogoGuardar(o, d) {
  const nuevo = catalogoValido(d && d.catalogo);
  if (nuevo.error) return nuevo;
  // el GUARDADO, no el de `catalogo()`: con `rota: 'dia'` ése trae la vitrina de hoy, que nunca es la del archivo, y cada subida parecía
  // un cambio de vitrina (30/12/2026: al mover una fecha salieron avisos de la lista de deseos que no tocaban)
  const viejo = o.leer('tienda_cat') || null;
  const ahora = Date.now();
  const sube = [], baja = [];
  if (viejo) {
    for (const [id, p] of Object.entries(nuevo.piezas)) {
      const pv = viejo.piezas[id];
      if (!pv) continue;
      const a = viejo.precios[pv.r], b = nuevo.precios[p.r];
      if (b > a) sube.push(id); else if (b < a) baja.push([id, a, b]);
    }
    if (sube.length && !d.forzar) return mal('sube', 409, { piezas: sube });
  }
  o.guardar('tienda_cat', nuevo);
  // ⚔️ desde cuándo cuentan las compras de la pelea: desde que cambió la vitrina
  if (!viejo || viejo.vitrina.ids.join() !== nuevo.vitrina.ids.join()) o.guardar('tienda_vit_desde', ahora);
  let devueltos = 0, avisos = 0;
  for (const [id, a, b] of baja) {
    const compras = filas(o, "SELECT quien, pagado, t FROM tienda_inv WHERE pieza = ? AND origen = 'compra' AND t >= ? AND pagado > 0",
      id, ahora - nuevo.baja_dias * DIA_MS);
    for (const c of compras) {
      const dif = Math.round(c.pagado * (a - b) / a);
      if (!dif) continue;
      mover(o, 'tbaja:' + c.quien + ':' + id + ':' + ahora, c.quien, dif, ahora);
      o.aBandeja(c.quien, 'tbaja:' + id, 'tienda', 'Bajó de precio algo que compraste', 'Te devolvimos ' + num(dif) + ' Puntos.', '#/tienda', '', ahora);
      devueltos++;
    }
  }
  // la lista de deseos: lo que entra en la vitrina y lo que baja, una vez por pieza y por semana de vitrina
  const entra = viejo ? nuevo.vitrina.ids.filter((x) => !viejo.vitrina.ids.includes(x)) : nuevo.vitrina.ids;
  // y lo que salía «pronto» y ya se vende (la ficha promete que la campana avisa)
  const sale = viejo ? Object.keys(nuevo.piezas).filter((x) => viejo.piezas[x] && viejo.piezas[x].t.includes('pronto') && !nuevo.piezas[x].t.includes('pronto')) : [];
  const avisar = [...new Set([...entra, ...baja.map((x) => x[0]), ...sale])];
  if (nuevo.abierta && avisar.length) {
    for (const r of filas(o, 'SELECT quien, pieza FROM tienda_deseo WHERE pieza IN (' + avisar.map(() => '?').join(',') + ') LIMIT 2000', ...avisar)) {
      const enVit = entra.includes(r.pieza), yaSale = sale.includes(r.pieza);
      o.aBandeja(r.quien, 'tdeseo:' + r.pieza + ':' + (yaSale ? 'sale' : nuevo.vitrina.hasta), 'tienda',
        yaSale ? '♥ Algo de tu lista ya se vende' : enVit ? '♥ Algo de tu lista está en la vitrina' : '♥ Algo de tu lista bajó de precio',
        yaSale ? 'Ya está a la venta en la Tienda.' : enVit ? 'Pasa por la Tienda antes de que cambie el lunes.' : 'Mira el precio nuevo en la Tienda.', '#/tienda', '', ahora);
      avisos++;
    }
  }
  return { ok: true, piezas: Object.keys(nuevo.piezas).length, abierta: nuevo.abierta, devueltos, avisos };
}

// ── EL ARTE (lo que se ve de cada pieza) ────────────────────────────────────────────────────────────────────────────
// Tampoco vive en el repo: son MOLDES de HTML ya dibujados (los arma el archivo privado), con tres huecos que la página
// llena —__FOTO__, __CARTA__ y __N__— porque la página no puede ejecutar código que llegue del servidor (CSP
// `script-src 'self'`). Sus clases llevan `ta-` y su CSS va debajo de `.ta-raiz`: no choca con las de la página.
/** Guarda el arte (`bot/tienda_subir.py --arte`, con la clave del ciclo). La versión va aparte: se mira en cada pedido. */
export function arteGuardar(o, d) {
  const a = d && d.arte;
  if (!a || typeof a !== 'object' || typeof a.css !== 'string' || !a.p || typeof a.p !== 'object' || !/^[0-9a-f]{6,40}$/.test(String(a.v || ''))) return mal('arte');
  for (const [id, x] of Object.entries(a.p)) if (!ID.test(id) || !x || typeof x.v !== 'string') return mal('arte', 400, { id });
  o.guardar('tienda_arte', { v: a.v, css: a.css, p: a.p });
  o.guardar('tienda_arte_v', a.v);
  o.guardar('tienda_uso', arteLiviano(a));
  return { ok: true, v: a.v, piezas: Object.keys(a.p).length };
}
// 👀 LO QUE SE PONE, EN TODA LA PÁGINA (tanda 3, 17/11/2026): cada página dibuja el aro, el nombre, la carta, la capa del
// perfil y los fondos de quien los tiene puestos, así que necesita el arte —pero no las vistas previas de la Tienda (`v`,
// `lugar`), que son casi todo el peso—. Se arma una vez al guardar y sale por `/avisos/tienda-uso`, guardada en el borde
const USO = ['aro', 'deco', 'nom', 'letras', 'carta', 'capa', 'fondo'];
function arteLiviano(a) {
  const p = {};
  for (const [id, x] of Object.entries(a.p || {})) {
    const y = {};
    for (const c of USO) if (x[c]) y[c] = x[c];
    if (Object.keys(y).length) p[id] = y;
  }
  return { v: a.v, css: a.css, p };
}
/** El arte liviano, abierta la Tienda: para cualquiera (es lo que ya se ve en ella) */
export function arteUso(o) {
  const cat = catalogo(o);
  if (!cat || !cat.abierta) return mal('cerrada', 404);
  let u = o.leer('tienda_uso');
  if (!u) { const a = o.leer('tienda_arte'); if (!a) return mal('sin_arte', 404); u = arteLiviano(a); o.guardar('tienda_uso', u); }
  return Object.assign({ ok: true }, u);
}
/**
 * Qué tiene puesto cada perfil: `{clave: {ranura: pieza}}`, para `/avisos/pases`. Por clave, NUNCA por cuenta (quien no
 * tiene perfil no sale). Sólo con la Tienda abierta, y sólo lo que sigue en el catálogo
 */
/**
 * 🃏 Los efectos de carta que tienen puestos esas cuentas, para la firma de la foto de /card (`firmaImagen()`):
 * `t:C1,c:C30` (ver `firmaEfectos()`), o ''. Desde el 28/11/2026 cada carta lleva el suyo; con varias cuentas, por carta
 * el último que se puso. Uno que quedó en la ranura de otra carta (el catálogo lo cambió de carta) no cuenta
 */
export function cartaPuestaDe(o, quienes) {
  const cat = catalogo(o);
  const qs = (quienes || []).map(String).filter((x) => QUIEN.test(x));
  if (!cat || !cat.abierta || !qs.length) return '';
  const rs = Object.values(RANURA_FX);
  const t = {};
  for (const r of filas(o, 'SELECT ranura, pieza FROM tienda_puesto WHERE ranura IN (' + rs.map(() => '?').join(',') + ') AND quien IN (' +
    qs.map(() => '?').join(',') + ') ORDER BY t', ...rs, ...qs)) {
    const p = cat.piezas[r.pieza];
    if (p && ranuraDe(p) === r.ranura) t[r.ranura] = r.pieza;
  }
  return firmaEfectos(t);
}
export function puestosPublicos(o) {
  const cat = catalogo(o);
  if (!cat || !cat.abierta) return {};
  const out = {};
  for (const r of filas(o, 'SELECT quien, ranura, pieza FROM tienda_puesto')) {
    // 🃏 sólo lo que sigue yendo ahí: un efecto que el catálogo pasó a otra carta no se dibuja en la de antes
    if (!cat.piezas[r.pieza] || ranuraDe(cat.piezas[r.pieza]) !== r.ranura) continue;
    const k = o.claveDe(r.quien);
    if (k) (out[k] = out[k] || {})[r.ranura] = r.pieza;
  }
  return out;
}
/** El arte para la página: abierta, a cualquiera; cerrada, sólo al dueño. Si ya tiene esa versión, no se manda de nuevo. */
export function arteMio(o, d, H) {
  const cat = catalogo(o);
  if (!cat || (!cat.abierta && String(d.quien || '') !== H.DUENO)) return mal('cerrada', 404);
  const v = o.leer('tienda_arte_v');
  if (!v) return mal('sin_arte', 404);
  if (d.v && d.v === v) return { ok: true, v, igual: true };
  return Object.assign({ ok: true }, o.leer('tienda_arte'));
}

// ── 🃏 LOS EFECTOS, UNO POR CARTA (28/11/2026) ──────────────────────────────────────────────────────────────────────
/**
 * `/avisos/tienda-efectos` (con la clave del ciclo, SÓLO LEE): cuántos tienen cada efecto, cómo les llegó y cuántos lo
 * llevan puesto, y en qué carta. Con `duenos`, también quiénes (su clave y su nombre): eso es para los ojos de Dlx, lo
 * imprime `bot/tienda_efectos.py --duenos` y no se guarda en ningún lado. Trae lo que haría `efectosAcomodar()`, sin hacerlo
 */
export function efectosConteo(o, duenos = false) {
  const cat = catalogo(o);
  if (!cat) return mal('sin catálogo', 404);
  const ids = Object.keys(cat.piezas).filter((id) => cat.piezas[id].c === 'carta');
  const out = { ok: true, efectos: {}, por_carta: Object.fromEntries(CARTAS_FX.map((c) => [c, 0])), personas: 0, puestos: 0 };
  for (const id of ids) {
    const p = cat.piezas[id];
    out.efectos[id] = { n: p.n, carta: p.carta || 'temporada', r: p.r, t: p.t, g: p.g || '', tienen: 0, por: {}, puesto: 0 };
    out.por_carta[p.carta || 'temporada']++;
  }
  const qs = ids.map(() => '?').join(',');
  const gente = new Set();
  const inv = ids.length ? filas(o, 'SELECT quien, pieza, origen FROM tienda_inv WHERE pieza IN (' + qs + ')', ...ids) : [];
  for (const r of inv) {
    const e = out.efectos[r.pieza];
    e.tienen++;
    e.por[r.origen] = (e.por[r.origen] || 0) + 1;
    gente.add(r.quien);
  }
  const rs = Object.values(RANURA_FX);
  const pu = filas(o, 'SELECT quien, ranura, pieza FROM tienda_puesto WHERE ranura IN (' + rs.map(() => '?').join(',') + ')', ...rs);
  for (const r of pu) if (out.efectos[r.pieza]) { out.efectos[r.pieza].puesto++; out.puestos++; }
  out.personas = gente.size;
  out.acomodar = efectosAcomodar(o, false);
  if (duenos) {
    const lugar = new Map(pu.map((r) => [r.quien + '|' + r.pieza, r.ranura]));
    out.duenos = {};
    for (const r of inv) {
      const k = o.claveDe(r.quien) || '';
      (out.duenos[r.pieza] = out.duenos[r.pieza] || []).push({ k, n: nombreDe(o, k), origen: r.origen, puesto: lugar.get(r.quien + '|' + r.pieza) || '' });
    }
  }
  return out;
}

/**
 * 🔧 LA MUDANZA DE LOS EFECTOS A SU CARTA (28/11/2026), idempotente y sin aplicar por defecto. Lo comprado no se mueve:
 * es de quien lo compró y su carta la dice el catálogo (sin decirlo, Temporada: lo de antes queda de Temporada, Dlx). Lo
 * que sí se acomoda es lo PUESTO: un efecto que está en la ranura de otra carta —porque el catálogo lo pasó de carta, o
 * porque se puso antes de esto en una que ya no es la suya— se saca de ahí. Y como la firma de la foto de /card cambió de
 * forma (`firmaEfectos()`), quien tiene un efecto puesto necesita la foto nueva: con `aplicar`, se le pide el redibujo
 * (con el freno de siempre). Correrla dos veces no hace nada la segunda, salvo volver a pedir esas fotos si hiciera falta.
 * `{ok, sacar: [{quien, ranura, pieza, va}], fotos: n, aplicado}`
 */
export function efectosAcomodar(o, aplicar = false) {
  const cat = catalogo(o);
  if (!cat) return mal('sin catálogo', 404);
  const rs = Object.values(RANURA_FX);
  const pu = filas(o, 'SELECT quien, ranura, pieza FROM tienda_puesto WHERE ranura IN (' + rs.map(() => '?').join(',') + ')', ...rs);
  const sacar = [];
  const conFoto = new Set();
  for (const r of pu) {
    const p = cat.piezas[r.pieza];
    // una pieza que ya no está en el catálogo se deja: `puestosPublicos()` no la dibuja y vuelve si vuelve la pieza
    if (!p) continue;
    if (ranuraDe(p) !== r.ranura) sacar.push({ quien: r.quien, ranura: r.ranura, pieza: r.pieza, va: ranuraDe(p) });
    else conFoto.add(r.quien);
  }
  for (const s of sacar) conFoto.add(s.quien);
  if (aplicar) {
    o.state.storage.transactionSync(() => {
      for (const s of sacar) o.sql.exec('DELETE FROM tienda_puesto WHERE quien = ? AND ranura = ? AND pieza = ?', s.quien, s.ranura, s.pieza);
    });
    if (o.pedirRedibujo) for (const q of conFoto) { try { o.pedirRedibujo(q); } catch (e) { /* sin redibujo: la de antes */ } }
  }
  return { ok: true, sacar: sacar.map((s) => ({ k: o.claveDe(s.quien) || '', ranura: s.ranura, pieza: s.pieza, va: s.va })), fotos: conFoto.size, aplicado: !!aplicar };
}

// ── 🔎 LO DE UNA PERSONA, PARA SOPORTE (02/12/2026) ──────────────────────────────────────────────────────────────────
// Dlx, 02/12/2026: «XUBARU me dijo que compró algo en la tienda pero no le funciona». Lo que alguien compró vivía sólo en
// el objeto, y lo único que lo leía era su propia sesión (`tiendaMia()`) o el «Ver como alguien» de Mods, que da cuántas
// piezas y no cuáles. Con la clave del ciclo, SÓLO LEE, y sólo lo de esa persona:
//   · lo que tiene (pieza, de dónde vino, cuánto pagó y cuándo), lo que lleva puesto, lo que deshizo
//   · los regalos pendientes que mandó o le mandaron, SIN la otra persona (ni su Discord ID ni su clave)
//   · sus últimos movimientos de la billetera; las referencias pierden cualquier Discord ID que tengan adentro (los de un
//     referido, `refj:<de>:<quien>`, son de otro)
// Topes por cuenta (`TIENDA_DE_MAX`) y como mucho `TIENDA_DE_MAX.cuentas` cuentas de una clave.
export const TIENDA_DE_MAX = { cuentas: 5, inv: 300, deshechas: 100, regalos: 20, mov: 20 };
const SIN_IDS = (s) => String(s == null ? '' : s).replace(/\d{15,25}/g, '…');
/**
 * `/avisos/tienda-de-ciclo` (con la clave del ciclo): `d.k` (la clave de su perfil: todas sus cuentas) o `d.id` (una
 * cuenta de Discord). Con `d.inicial`/`d.desde` (la billetera de la temporada, la pone el Worker), también su saldo.
 * `{ok, k, n, abierta, cuentas: [{id, saldo, inv, puesto, deshechas, regalos: {recibidos, enviados}, mov}]}`
 */
export function tiendaDe(o, d, ahora = Date.now()) {
  const id = String((d && d.id) || ''), k0 = String((d && d.k) || '').toLowerCase();
  let quienes;
  if (id) {
    if (!QUIEN.test(id)) return mal('faltan datos');
    quienes = [id];
  } else if (k0) {
    if (k0.length > 60 || !/^[\p{L}\p{N}][\p{L}\p{N}-]*$/u.test(k0)) return mal('faltan datos');
    quienes = o.quienesDeClave(k0).map(String).filter((q) => QUIEN.test(q)).slice(0, TIENDA_DE_MAX.cuentas);
  } else return mal('faltan datos');
  const k = k0 || o.claveDe(id) || '';
  const cat = catalogo(o, ahora);
  const pieza = (x) => {
    const p = cat && cat.piezas[x];
    return p ? Object.assign({ n: p.n, c: p.c, r: p.r }, p.carta ? { carta: p.carta } : {}) : { fuera: true };
  };
  const ini = Number(d && d.inicial);
  const cuentas = quienes.map((q) => {
    const inv = filas(o, 'SELECT pieza, origen, pagado, t, usada, grupo FROM tienda_inv WHERE quien = ? ORDER BY t DESC LIMIT ?', q, TIENDA_DE_MAX.inv)
      .map((r) => Object.assign({ p: r.pieza }, pieza(r.pieza), { origen: r.origen, pagado: r.pagado, t: r.t, usada: !!r.usada },
        r.grupo ? { grupo: SIN_IDS(r.grupo) } : {}));
    const puesto = Object.fromEntries(filas(o, 'SELECT ranura, pieza, t FROM tienda_puesto WHERE quien = ? ORDER BY ranura', q)
      .map((r) => [r.ranura, { p: r.pieza, t: r.t, dibuja: !!(cat && cat.piezas[r.pieza] && ranuraDe(cat.piezas[r.pieza]) === r.ranura) }]));
    const deshechas = filas(o, 'SELECT pieza, t FROM tienda_deshecha WHERE quien = ? ORDER BY t DESC LIMIT ?', q, TIENDA_DE_MAX.deshechas)
      .map((r) => ({ p: r.pieza, t: r.t }));
    // los regalos pendientes, sin la otra punta
    const regalo = (r) => ({ id: r.id, que: r.que, piezas: (() => { try { return JSON.parse(r.piezas); } catch (e) { return []; } })(),
      pagado: r.pagado, t: r.t, fin: r.fin });
    const recibidos = filas(o, "SELECT id, que, piezas, pagado, t, fin FROM tienda_regalo WHERE para = ? AND estado = 'pendiente' ORDER BY t DESC LIMIT ?",
      q, TIENDA_DE_MAX.regalos).map(regalo);
    const enviados = filas(o, "SELECT id, que, piezas, pagado, t, fin FROM tienda_regalo WHERE de = ? AND estado = 'pendiente' ORDER BY t DESC LIMIT ?",
      q, TIENDA_DE_MAX.regalos).map(regalo);
    const mov = filas(o, 'SELECT id, monto, t FROM tienda WHERE quien = ? ORDER BY t DESC LIMIT ?', q, TIENDA_DE_MAX.mov)
      .map((r) => ({ ref: SIN_IDS(r.id), monto: r.monto, t: r.t }));
    return { id: q, saldo: Number.isInteger(ini) ? o.saldo(q, Number(d.desde) || 0, ini) : null, inv, puesto, deshechas,
      regalos: { recibidos, enviados }, mov };
  });
  return { ok: true, k, n: nombreDe(o, k), abierta: !!(cat && cat.abierta), cuentas };
}

// ── MUDARSE Y OLVIDARSE ─────────────────────────────────────────────────────────────────────────────────────────────
/** Lo de la Tienda que no tiene `quien` (los regalos), a la cuenta nueva. Lo demás se muda en la lista de `mudarCuenta()`. */
export function tiendaMudar(o, viejo, nuevo) {
  o.sql.exec('UPDATE tienda_regalo SET de = ? WHERE de = ?', nuevo, viejo);
  o.sql.exec('UPDATE tienda_regalo SET para = ? WHERE para = ?', nuevo, viejo);
}
/** «Olvidarme»: lo suyo de la Tienda. Las ediciones que tenía vuelven a quedar libres (su número no se reasigna). */
export function tiendaOlvidar(o, quien) {
  for (const t of TABLAS_QUIEN) { try { o.sql.exec(`DELETE FROM ${t} WHERE quien = ?`, quien); } catch (e) { /* sigue */ } }
  try { o.sql.exec('DELETE FROM tienda_regalo WHERE de = ? OR para = ?', quien, quien); } catch (e) { /* sigue */ }
}
