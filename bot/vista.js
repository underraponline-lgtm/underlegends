/**
 * 🧱 LAS PIEZAS DE LOS MENSAJES DEL BOT, EN COMPONENTES V2 (tanda 1 del rediseño, 20/11/2026).
 *
 * Dlx, 20/11/2026, a la maqueta de los comandos rehechos: «B» (la portada en todos), «2A» (el color de tu rango en lo tuyo,
 * el del servidor en lo del servidor, sin color en lo del bot, rojo sólo en lo que borra), «3A» (`/card` sola, como el
 * 17/09), «4A» (el versus con las dos cartas), «5A» (los errores en un recuadro chico, sin color) y «6C» (un Drop bueno se
 * puede mostrar en el canal), y «que sea más visual».
 *
 * 🔑 UN SOLO LUGAR PARA LAS PIEZAS. Vivían adentro de `bot/setup.js` (el `/setup` fue el primero en V2) y el resto del bot
 * mandaba texto suelto: lo que se arma acá lo usan el Worker, el `/setup` y el anti-raid. Si una pieza cambia, cambia acá.
 *
 * Las reglas de la forma, que prueban `bot/probar_local.mjs` y `medir()`:
 *   · todo adentro de UN recuadro (`caja()`), con la franja de su familia arriba (`portada()`), salvo `/card` (sin recuadro),
 *     `/borrar-mis-datos` (rojo y sin franja), los errores (`avisoMsg()`: sin franja ni color) y lo que ya trae su imagen
 *     (`/llave`, `/afiche`, el versus, la animación del Drop);
 *   · las FILAS de botones van debajo y afuera del recuadro (como el bot en vivo desde la 7.01). Adentro, un botón sólo al
 *     costado de lo que toca (el accesorio de una sección);
 *   · un solo botón azul por mensaje (salvo `/card` y `/versus`, que siguen la regla de su fila: la carta que miras, gris);
 *   · con el flag V2 no hay `content` ni `embeds`: Discord rechaza el mensaje entero.
 *
 * ⚠️ NADA DE ESTADO ACÁ (la regla de worker.js): son funciones puras.
 * ⚠️ Y NINGÚN COLOR DE RANGO NI DE SERVIDOR: llegan como dato (`meta.rangos.color`, `colorChat()`). Los de acá son los de
 *    la marca (el magenta y el verde de las portadas) y el rojo de lo que borra.
 */

export const V2 = 1 << 15;          // 32768 IS_COMPONENTS_V2
export const EFIMERO = 1 << 6;      // 64    sólo lo ve quien lo pidió
//: los topes de Discord para un mensaje con componentes V2
// `imagenes`: las de las galerías y las miniaturas, sumadas (28/11/2026: Discord da 400 COMPONENT_MAX_UNFURLED_MEDIA_ITEMS_EXCEEDED
// con más de 40; el mensaje de los aros de la Tienda traía 59)
export const TOPES = { componentes: 40, letras: 4000, id: 100, porFila: 5, opciones: 25, galeria: 10, imagenes: 40 };
//: la marca (los de las portadas) y el rojo de lo que no se deshace
export const COLOR = { mag: 0xE41373, verde: 0x29B298, amar: 0xF5C542, rojo: 0xDA373C };

// ── 🧱 las piezas ────────────────────────────────────────────────────────────────────────────────────────────────────
export const T = (content) => ({ type: 10, content });
export const SEP = { type: 14, divider: true, spacing: 1 };
/** Un separador; `grande`, con más aire. */
export const sep = (grande) => ({ type: 14, divider: true, spacing: grande ? 2 : 1 });
/** El recuadro. `color` null = sin color (lo del bot). Las piezas vacías se caen solas. */
export const caja = (color, comps) => Object.assign({ type: 17 }, color != null ? { accent_color: color } : {},
  { components: comps.filter(Boolean) });
/** Una miniatura, o nada: sin dato no hay pieza (nunca una imagen rota). */
export const mini = (url) => (url ? { type: 11, media: { url } } : null);
/** Una sección: el texto con su accesorio al costado (una miniatura o un botón). Sin accesorio, el texto solo. */
export const seccion = (texto, acc) => (acc ? { type: 9, components: [T(texto)], accessory: acc } : T(texto));
/** Una galería con hasta 10 imágenes; sin ninguna, nada. */
export const galeria = (...urls) => {
  const items = urls.flat().filter(Boolean).slice(0, TOPES.galeria)
    .map((u) => (typeof u === 'string' ? { media: { url: u } } : u));
  return items.length ? { type: 12, items } : null;
};
/** Una fila de botones (hasta cinco); vacía, nada. */
export const fila = (...c) => {
  const cs = c.flat().filter(Boolean).slice(0, TOPES.porFila);
  return cs.length ? { type: 1, components: cs } : null;
};
export const boton = (label, custom_id, style = 2, extra) => Object.assign({ type: 2, style, label, custom_id }, extra || {});
// 👣 con su marca de origen (`conOrigen()`), también en los mensajes que no pasan por `mensaje()` (25/12/2026)
export const enlace = (label, url, emoji) => Object.assign({ type: 2, style: 5, label, url: conOrigen(url, label) }, emoji ? { emoji: { name: emoji } } : {});

/** «#C77DFF» o «C77DFF» → número, o null si no es un color. */
export const deHex = (s) => {
  const h = String(s == null ? '' : s).replace('#', '');
  return /^[0-9a-f]{6}$/i.test(h) ? parseInt(h, 16) : null;
};

// ── 🖼️ LAS PORTADAS: una franja de 1200×300 por familia ──────────────────────────────────────────────────────────────
// Las dibuja `herramientas/portadas_discord.py` en `bot/paginas/discord/` y las sirve Pages (que se despliega solo al
// pushear `bot/paginas/`): no tocan R2 ni el presupuesto del Worker. ⚠️ Discord guarda las imágenes POR DIRECCIÓN: si se
// redibujan, se sube `PORTADA_V` o seguirá mostrando las de antes.
export const PAGINAS = 'https://underlegends.pages.dev';
export const PORTADA_V = '1';

// ── 🔗 EL BOTÓN PARA VINCULARTE (21/11/2026) ─────────────────────────────────────────────────────────────────────────
// Dlx: «si el embed te dice que corras el slash command vincular, que cree un botón que te diga haz clic aquí para
// vincularte, te toma menos de 1 minuto». Lo pone `mensaje()` SOLO, en todo mensaje cuyo texto pida `/vincular` (el
// comando, no la dirección `…/vincular/` de los roles vinculados): así lo lleva también el que se escriba mañana. No se
// repite si el mensaje ya trae un botón a la misma página (el propio `/vincular`), y `sinVincular` lo apaga donde
// `/vincular` es sólo un nombre en una lista (el índice de la ayuda). Va a la misma página que el comando.
export const URL_VINCULAR = PAGINAS + '/cuenta/verificar';
// ✂️ (23/11/2026) Dlx: «el botón de vincularte no se ve completo: en vez de agregar que te toma menos de 1m, simplemente
// pon el espacio y el signo de aproximación 1m». Discord corta las etiquetas largas en el celular: eran 57 letras.
export const TXT_VINCULAR = 'Haz clic aquí para vincularte ≈1m';
export const BOTON_VINCULAR = { type: 2, style: 5, label: TXT_VINCULAR, url: URL_VINCULAR, emoji: { name: '🔗' } };
/** ¿El texto le pide a alguien que corra `/vincular`? (no cuenta la dirección `pages.dev/vincular/`) */
export const pideVincular = (txt) => /(^|[^\w.\/-])\/vincular\b/.test(String(txt || ''));
export const FAMILIAS = {
  cartas: 'Tus cartas', tienda: 'Tienda', drops: 'Dragón Drops', crews: 'Crews', cuenta: 'Tu cuenta', eventos: 'Eventos',
  ajustes: 'Ajustes', ayuda: 'Liga Global', antiraid: 'Anti-raid', apodo: 'Tu apodo',
  // 🎫 los botones del Pase en Discord (28/11/2026, bot/pase_dc.js)
  pase: 'Pase de rapero',
};
export const urlPortada = (familia) => (FAMILIAS[familia] ? `${PAGINAS}/discord/portada-${familia}.png?v=${PORTADA_V}` : '');
/** La franja, como primera pieza del recuadro. */
export const portada = (familia) => {
  const u = urlPortada(familia);
  return u ? { type: 12, items: [{ media: { url: u }, description: 'Under Legends · ' + FAMILIAS[familia] }] } : null;
};

// ── ✉️ EL MENSAJE ENTERO ─────────────────────────────────────────────────────────────────────────────────────────────
/**
 * `{color, familia, dentro, filas, efimero, arriba, menciones}`:
 *   dentro    lo del recuadro (texto, secciones, separadores, galerías)
 *   filas     las filas de botones o menús, debajo y AFUERA del recuadro (cada una, un array de botones o una fila hecha)
 *   arriba    lo que va antes del recuadro, afuera (la mención de una invitación: así le suena)
 *   menciones el `allowed_mentions`; por defecto no suena nadie
 *   sinVincular  true = sin el botón para vincularte aunque el texto diga `/vincular` (ver BOTON_VINCULAR)
 */
/**
 * 👣 Un botón del bot a la página, con su nombre (`?de=dc-abrir-mis-drops`): sin esto no se podía saber cuántos entraron a la
 * página por un botón de Discord (Dlx, 25/12/2026). La página lo lee, lo anota y lo saca de la dirección. El que ya trae su
 * `de`, el que va a un archivo y el que va a otro sitio quedan como están. Pura.
 */
//: las pruebas que comparan direcciones la apagan (`MARCA.si = false`, o `SIN_MARCA=1` para las de grabador/, que no se
//: tocan de día); lo que marca lo mira pasos_prueba.mjs
export const MARCA = { si: !(globalThis.process && globalThis.process.env && globalThis.process.env.SIN_MARCA) };
export function conOrigen(url, label) {
  const u = String(url || '');
  if (!MARCA.si || !/^https:\/\/underlegends\.pages\.dev([/?#]|$)/.test(u) || /[?&](de|utm_source)=/.test(u) || u.startsWith(PAGINAS + '/api/') || /\.\w{2,5}([?#]|$)/.test(u.slice(PAGINAS.length))) return u;
  const s = String(label || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 26).replace(/-+$/, '');
  const i = u.indexOf('#'), base = i < 0 ? u : u.slice(0, i), h = i < 0 ? '' : u.slice(i);
  const r = base + (base === PAGINAS ? '/' : '') + (base.includes('?') ? '&' : '?') + 'de=dc-' + (s || 'boton') + h;
  return r.length <= 512 ? r : u;
}
/** La dirección de un botón sin su marca de origen, para compararla */
export const sinOrigen = (u) => String(u || '').replace(/([?&])de=dc-[a-z0-9-]*(&|#|$)/, (m, a, b) => (b === '&' ? a : b));
export function mensaje(o) {
  const x = o || {};
  const comps = [];
  for (const a of x.arriba || []) if (a) comps.push(typeof a === 'string' ? T(a) : a);
  comps.push(caja(x.color == null ? null : x.color, [x.familia ? portada(x.familia) : null].concat(x.dentro || [])));
  for (const f of x.filas || []) {
    const r = Array.isArray(f) ? fila(...f) : f;
    if (r && r.components && r.components.length) comps.push(r);
  }
  const m = { components: comps };
  if (!x.sinVincular && pideVincular(textoV2(m)) && !piezas(m, 2).some((b) => b.url === URL_VINCULAR || b.url === conOrigen(URL_VINCULAR, b.label))) {
    comps.push(fila(BOTON_VINCULAR));
  }
  for (const b of piezas(m, 2)) if (b.url) b.url = conOrigen(b.url, b.label);
  return { flags: V2 | (x.efimero ? EFIMERO : 0), components: comps, allowed_mentions: x.menciones || { parse: [] } };
}

/** 🚧 El aviso: un error, el freno al spam, «eso es de otra persona». Recuadro chico, sin color ni franja, efímero. */
export const avisoMsg = (txt, botones) => mensaje({ dentro: [T(String(txt == null ? '' : txt).slice(0, 3900))],
  filas: [botones || []], efimero: true });

/** ⏳ El primer mensaje de algo que tarda: ya en V2, para que la edición sólo reemplace piezas (la regla del `/setup`). */
export const momentoMsg = (familia, efimero = true, color = null, txt = '⏳ Un momento…') =>
  mensaje({ familia, color, dentro: [T('-# ' + txt)], efimero });

/** Un mensaje de antes (texto + filas) pasado a V2, para lo que todavía arma `{content, components}`. */
export function aV2(d, efimero = true, familia = null, color = null) {
  if (d && d.flags !== undefined && (d.flags & V2)) return d;
  const filas = ((d && d.components) || []).filter((c) => c && c.type === 1);
  const txt = String((d && d.content) || '').trim();
  return mensaje({ familia, color, dentro: txt ? [T(txt.slice(0, 3900))] : [T('-# …')], filas, efimero });
}

// ── 🖼️ /perfil Y /vitrina (20/11/2026, la tanda 2 de los comandos) ──────────────────────────────────────────────────────
// SÓLO LA IMAGEN, como `/card`: una galería sin recuadro y una fila debajo —Perfil · Vitrina · Cartas · «Abrir en la
// página»—. El que se está viendo va gris y apagado, y los otros en azul (la regla de la fila de `/card`: el contraste
// tiene que venir del color). Los botones son de quien lo pidió: `pi:<p|v|c>:<clave>:<su id>`, como los de `/card`.
// Lo arman el Worker (al contestar y al tocar un botón) y el objeto (cuando llega la imagen que se pidió): por eso acá.
//: el tipo de cada imagen, con su letra en el botón
export const IMG = { perfil: 'p', vitrina: 'v' };
/** La dirección de la imagen de alguien, con su versión (Discord guarda por dirección: sin `?v=` mostraría la vieja) */
export const urlImg = (r2, tipo, k, sello) => `${r2}/${tipo}/${k}.webp${sello ? '?v=' + sello : ''}`;
export const urlPerfilWeb = (k) => `${PAGINAS}/freestyle-rap/r/${encodeURIComponent(k)}`;
/** La fila: `cual` es el que se ve ('perfil', 'vitrina' o 'cartas'); `cartas`, si tiene alguna (sin cartas, no hay botón) */
export function filaImg(k, dueno, cual, o = {}) {
  const b = (letra, et, es) => boton(et, `pi:${letra}:${k}:${dueno || ''}`, es ? 2 : 1, { disabled: !!o.apagado || es });
  return fila(b('p', 'Perfil', cual === 'perfil'), b('v', 'Vitrina', cual === 'vitrina'),
    o.cartas ? b('c', 'Cartas', cual === 'cartas') : null, enlace('Abrir en la página', urlPerfilWeb(k)));
}
/**
 * El mensaje entero: `{tipo, k, n, url, dueno, cartas, apagado, texto}`. Con `url`, la imagen; sin ella, `texto` (o «Armando
 * …») en un recuadro chico, con la misma fila: se puede ir a la otra mientras ésta se arma. Público: es lo que se pidió.
 */
export function mensajeImg(o) {
  const x = o || {};
  const que = x.tipo === 'vitrina' ? 'La vitrina' : 'El perfil';
  const arriba = x.url
    ? { type: 12, items: [{ media: { url: x.url }, description: `${que} de ${x.n || x.k}` }] }
    : caja(null, [T(String(x.texto || `🖼️ Armando ${que.toLowerCase()} de **${x.n || x.k}**… en uno o dos minutos aparece acá.`).slice(0, 3900))]);
  return { flags: V2, components: [arriba, filaImg(x.k, x.dueno, x.tipo, x)].filter(Boolean), allowed_mentions: { parse: [] } };
}

export const respuesta = (tipo, data) => new Response(JSON.stringify(data === undefined ? { type: tipo } : { type: tipo, data }),
  { headers: { 'content-type': 'application/json' } });

// ── 📏 LO QUE SE MIDE ────────────────────────────────────────────────────────────────────────────────────────────────
/** El texto que se ve de un mensaje (los Text Display, adentro de todo), o el `content` de uno de antes. */
export function textoV2(m) {
  if (!m) return '';
  const out = [];
  if (typeof m.content === 'string' && m.content) out.push(m.content);
  const ver = (c) => {
    if (!c || typeof c !== 'object') return;
    if (c.type === 10) out.push(String(c.content || ''));
    for (const x of c.components || []) ver(x);
    if (c.accessory) ver(c.accessory);
  };
  for (const c of m.components || []) ver(c);
  for (const e of m.embeds || []) out.push([e.title, e.description].filter(Boolean).join('\n'));
  return out.join('\n');
}

/** Todos los componentes de un tipo (o de varios), en cualquier nivel. */
export function piezas(m, tipos) {
  const ts = [].concat(tipos);
  const out = [];
  const ver = (c) => {
    if (!c || typeof c !== 'object') return;
    if (ts.includes(c.type)) out.push(c);
    for (const x of c.components || []) ver(x);
    if (c.accessory) ver(c.accessory);
  };
  for (const c of (m && m.components) || []) ver(c);
  return out;
}

/**
 * Lo que Discord aguanta y lo que decidió Dlx, de un mensaje: `{componentes, letras, idMax, problemas}`. `problemas` vacío
 * es que entra. `o.azules`: cuántos botones azules se permiten (1; `/card` y `/versus` pasan `Infinity`).
 */
export function medir(m, o = {}) {
  const problemas = [];
  let componentes = 0, letras = 0, idMax = 0, imagenes = 0;
  // 🔴 dos botones con el mismo `custom_id` son un 400 (50035) y el mensaje no sale: el buzón lo hacía en 5 de cada 30
  // hilos (dos avisos del Pase, dos «Mi tarjeta») y esos volvían primeros a la cola cada hora (09/12/2026)
  const ids = new Set();
  const ver = (c, adentro) => {
    if (!c || typeof c !== 'object') return;
    componentes += 1;
    if (c.type === 10) letras += String(c.content || '').length;
    if (c.type === 12) imagenes += (c.items || []).length;
    if (c.type === 11) imagenes += 1;
    if (c.custom_id) {
      idMax = Math.max(idMax, String(c.custom_id).length);
      if (ids.has(String(c.custom_id))) problemas.push('el custom_id «' + c.custom_id + '» repetido');
      ids.add(String(c.custom_id));
    }
    if (c.type === 1) {
      // (`o.filasAdentro`: el buzón pone el botón de cada aviso debajo de ese aviso, a pedido de Dlx: bot/buzon_vista.js; y los paneles del dragón las llevan entre las filas y la cola: bot/dragon.js)
      if (adentro && !o.filasAdentro) problemas.push('una fila de botones adentro del recuadro');
      if ((c.components || []).length > TOPES.porFila) problemas.push('más de 5 en una fila');
    }
    if ((c.type === 3) && (c.options || []).length > TOPES.opciones) problemas.push('más de 25 opciones en un menú');
    if (c.type === 12 && (!(c.items || []).length || c.items.length > TOPES.galeria)) problemas.push('una galería con 0 o más de 10');
    if (c.type === 2 && c.style !== 5 && !c.custom_id) problemas.push('un botón sin custom_id');
    if (c.type === 2 && c.style === 5 && !/^https:\/\//.test(String(c.url || ''))) problemas.push('un link sin https');
    for (const x of c.components || []) ver(x, adentro || c.type === 17);
    if (c.accessory) ver(c.accessory, adentro || c.type === 17);
  };
  for (const c of (m && m.components) || []) ver(c, false);
  const v2 = !!(m && (Number(m.flags) & V2));
  if (v2 && (m.content || (m.embeds && m.embeds.length))) problemas.push('content o embeds con el flag V2');
  if (componentes > TOPES.componentes) problemas.push(componentes + ' componentes (el tope es 40)');
  if (imagenes > TOPES.imagenes) problemas.push(imagenes + ' imágenes (el tope es 40)');
  if (letras > TOPES.letras) problemas.push(letras + ' letras (el tope es 4.000)');
  if (idMax > TOPES.id) problemas.push('un custom_id de ' + idMax + ' (el tope es 100)');
  const azules = piezas(m, 2).filter((b) => b.style === 1 && !b.disabled).length;
  if (azules > (o.azules === undefined ? 1 : o.azules)) problemas.push(azules + ' botones azules');
  return { componentes, letras, idMax, azules, imagenes, problemas };
}
