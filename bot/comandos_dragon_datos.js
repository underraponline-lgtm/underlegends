// 🐉 LOS COMANDOS QUE LLEVAN DATOS O IMAGEN PROPIA, EN EL ESTILO DEL DRAGÓN (27/12/2026, la tercera tanda): `/ranking` (nuevo), y el
// mensaje que envuelve la imagen de /perfil, /vitrina, /versus, /llave y /afiche. Dlx vio los dibujos y dijo «Sí, me gustan».
//
// ⚠️ LA IMAGEN CON DATOS VA PRIMERO Y SIN PORTADA: ella es la portada. `/card` no pasa por acá.
// ⚠️ TODO ES PURO: el Worker (o el objeto) lee y decide, y acá sólo se arma el mensaje.
// 👥 `/crew` no está acá: lo lleva su propio chat.
import * as V from './vista.js';
import * as DR from './dragon.js';

export const COLOR = { ranking: 0x1F6FEB, perfil: 0xD8364A, vitrina: 0xE7B622 };
//: las piezas nuevas que este archivo pide a bot/dragon_piezas.js (sin ellas el mensaje sale igual, sin esa imagen)
export const PIEZAS = ['p_ranking', 'c_ranking', 't_ranking', 't_ranking_c', 't_ranking_e', 't_perfil', 't_vitrina', 't_armando'];

// ── 📊 /ranking ───────────────────────────────────────────────────────────────────────────────────────────────────────────
//: los eventos competitivos que pide el Competitivo (`REQUISITOS` de comun/requisitos.py: la prueba compara los dos)
export const MIN_COMP = 10;
export const TOP = 10;
//: cada tabla: su letra en el botón, cómo se llama, su título, de qué se trata y dónde está en la página
export const TABLAS = {
  t: { et: 'Temporada', emo: '📅', tit: 'ranking', alt: 'Los primeros de la Liga', web: '',
    que: 'Se ordena por **OVR**, que sube con cada evento en el que compites.' },
  c: { et: 'Competitivo', emo: '⚔️', tit: 'ranking_c', alt: 'Los que mejor compiten', web: '/competitivo',
    que: 'Se ordena por **Score**: qué tan bien compites. Entras con **' + MIN_COMP + ' eventos** competitivos.' },
  e: { et: 'ELO', emo: '📈', tit: 'ranking_e', alt: 'Los de más ELO', web: '/elo',
    que: 'Sube cuando ganas una batalla y baja cuando la pierdes.' },
};
export const urlTabla = (cual) => V.PAGINAS + '/freestyle-rap/ranking' + (TABLAS[cual] || TABLAS.t).web;

const limpio = (s, n = 24) => {
  const t = String(s || '').replace(/[`*_~|<>@#\\]/g, '').replace(/\s+/g, ' ').trim();
  return t.length > n ? t.slice(0, n - 1).trim() + '…' : t;
};
/** 1159734 → «1.159.734»; 81.8 → «81,8». Pura */
export const num = (x) => {
  const [a, b] = String(Math.round((Number(x) || 0) * 10) / 10).split('.');
  return a.replace(/\B(?=(\d{3})+$)/g, '.') + (b ? ',' + b : '');
};
/** «ar» → 🇦🇷. Pura */
export const bandera = (cc) => (/^[a-z]{2}$/i.test(cc || '') ? String.fromCodePoint(...[...cc.toUpperCase()].map((c) => 127397 + c.charCodeAt(0))) : '');
const igual = (s) => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

/**
 * Lo que `/ranking` usa del lobby (`web:lobby`, el json de la página), achicado para guardarlo en memoria: `{t, c, e, lugar}`.
 * ⚡ Del texto entero (220 KB) se parsean sólo dos pedazos, `tabla` y `div`: la mitad del trabajo. Si el lobby cambió de forma y
 * los cortes no dan, se parsea entero. `null` si no es un lobby. Pura
 */
export function tablas(txt) {
  const s = String(txt || '');
  let tabla = null, div = null;
  try {
    const a = s.indexOf('"tabla":['), z = s.indexOf(',"caras_v":', a), c = s.indexOf('"div":{"sem"'), d = s.indexOf(',"mis":', c);
    if (a >= 0 && z > a && c >= 0 && d > c) { tabla = JSON.parse(s.slice(a + 8, z)); div = JSON.parse(s.slice(c + 6, d)); }
  } catch (e) { tabla = null; }
  if (!Array.isArray(tabla) || !div) {
    try { const L = JSON.parse(s); tabla = L.tabla; div = L.div; } catch (e) { return null; }
  }
  if (!Array.isArray(tabla)) return null;
  const t = tabla.map((f) => ({ k: f.k || '', n: f.n, cc: f.cc || '', v: Number(f.ovr) || 0, pts: Number(f.pts) || 0,
    pos: f.fc ? 0 : Number(f.pos) || 0, fc: !!f.fc, sc: Number(f.sc) || 0, rg: f.rg || '', evc: Number(f.evc === undefined ? f.ev : f.evc) || 0 }));
  // ⚔️ con letra y diez eventos COMPETITIVOS (`evc`, que sólo viaja cuando no es igual a `ev`). El número salta a quien está fuera de
  // concurso, como en la página
  let p = 0;
  const c = t.filter((f) => f.rg && f.sc > 0 && f.evc >= MIN_COMP).sort((a, b) => b.sc - a.sc)
    .map((f) => Object.assign({}, f, { v: f.sc, pos: f.fc ? 0 : ++p }));
  // 📈 `div.d[división][grupo][fila]`, con la fila `[nombre, elo, batallas, división de su ELO]`. Con menos de `pv` batallas el ELO
  // es provisional: no lleva puesto, y se le dice cuántas le faltan
  const D = div || {}, pv = Number(D.pv) || 0, cc = new Map(t.map((f) => [f.n, f.cc])), e = [];
  if (D.m === 'elo') {
    (D.d || []).forEach((gs, i) => (gs || []).forEach((g) => (g || []).forEach((f) => e.push({ n: f[0], cc: cc.get(f[0]) || '',
      v: Number(f[1]) || 0, bat: Number(f[2]) || 0, div: (D.n || [])[Number.isInteger(f[3]) ? f[3] : i] || '' }))));
  }
  e.sort((a, b) => b.v - a.v);
  p = 0;
  for (const f of e) f.pos = f.bat < pv ? 0 : ++p;
  return { t, c, e, pv };
}

const valor = (cual, f) => (cual === 't' ? '**' + num(f.v) + '** de OVR · ' + num(f.pts) + ' puntos'
  : cual === 'c' ? '**' + num(f.v) + '** de Score · rango ' + f.rg : '**' + num(f.v) + '** de ELO' + (f.div ? ' · ' + f.div : ''));
const quien = (f) => limpio(f.n) + (f.cc ? ' ' + bandera(f.cc) : '');

/** Tu lugar en esa tabla, en una o dos líneas: `yo` = `{k, g}` (tu clave y tu ficha `p:`), o `null` si no estás en la Liga. Pura */
export function tuLugar(T, cual, yo) {
  if (!yo || !yo.g) return { txt: '**¿Y tú?** Verifícate con **/verificar**, compite en tu primer evento y apareces aquí.', pos: 0 };
  const g = yo.g, vs = g.vs || {}, enT = T.t.find((f) => f.k && f.k === yo.k);
  const si = (f) => ({ txt: '### Vas ' + f.pos + '.º\n' + valor(cual, f), pos: f.pos });
  const FC = 'Hoy compites **fuera de concurso**: para tener puesto, verifícate en Discord Rap Español.';
  if (cual === 'e') {
    const f = T.e.find((x) => x.n === g.n) || T.e.find((x) => igual(x.n) === igual(g.n));
    if (!f) return { txt: 'Todavía no tienes ELO: sale de tu primera batalla 1 contra 1.', pos: 0 };
    if (f.pos) return si(f);
    const faltan = T.pv - f.bat;
    return { txt: 'Tu ELO es **' + num(f.v) + '**, todavía provisional: con **' + faltan + (faltan === 1 ? ' batalla' : ' batallas') + '** más tienes puesto.', pos: 0 };
  }
  if (cual === 'c') {
    const f = T.c.find((x) => x.k && x.k === yo.k);
    if (f) return f.pos ? si(f) : { txt: FC + '\n' + valor(cual, f), pos: 0 };
    const n = parseInt(vs.c && vs.c.n, 10);
    if (n > 0 && vs.c.sc) return { txt: '### Vas ' + n + '.º\n**' + num(vs.c.sc) + '** de Score', pos: n };
    if (enT && enT.evc > 0 && enT.evc < MIN_COMP) {
      const faltan = MIN_COMP - enT.evc;
      return { txt: 'Te falta' + (faltan === 1 ? ' **1 evento** competitivo' : 'n **' + faltan + ' eventos** competitivos') + ' para entrar en esta tabla.', pos: 0 };
    }
    return { txt: 'Todavía no entras en esta tabla: pide **' + MIN_COMP + ' eventos** competitivos.', pos: 0 };
  }
  if (enT) return enT.pos ? si(enT) : { txt: FC + '\n' + valor(cual, enT), pos: 0 };
  const pts = Number(vs.t && vs.t.pts) || 0;
  return { txt: pts ? 'Todavía no entras en los **' + T.t.length + ' primeros**. Llevas **' + num(pts) + ' puntos**: cada evento suma.'
    : 'Todavía no compites esta temporada: con tu primer evento empiezas a subir.', pos: 0 };
}

/**
 * El mensaje de `/ranking`. `d`: `{T, cual, yo, did}`; los botones de las tablas (`rk:<t|c|e>:x:<did>`) cambian ESTE mensaje y son de
 * quien lo pidió. Es público, así que tu lugar va con tu mención (sin que suene). Pura
 */
export function rankingMsg(d) {
  const cual = TABLAS[d.cual] ? d.cual : 't', X = TABLAS[cual], T = d.T, xs = T[cual].filter((f) => f.pos).slice(0, TOP);
  const med = ['🥇', '🥈', '🥉'];
  const yo = tuLugar(T, cual, d.yo);
  return DR.panel(COLOR.ranking, [DR.im('p_ranking', '¿Quién va primero?'), DR.titulo(X.tit, X.alt), V.T(X.que),
    xs.length ? V.T(xs.slice(0, 3).map((f, i) => '## ' + med[i] + ' ' + quien(f) + '\n' + valor(cual, f)).join('\n')) : V.T('Todavía no hay nadie en esta tabla.'),
    xs.length > 3 ? V.T(xs.slice(3).map((f) => '**' + f.pos + '.** ' + quien(f) + ' · **' + num(f.v) + '**').join('\n')) : null,
    V.SEP, V.T((d.did && yo.pos ? '<@' + d.did + '>\n' : '') + yo.txt),
    V.fila(Object.entries(TABLAS).map(([k, t]) => V.boton(t.et, 'rk:' + k + ':x:' + (d.did || ''), k === cual ? 1 : 2, { emoji: { name: t.emo }, disabled: k === cual }))),
    V.fila(V.enlace('Ver completa', urlTabla(cual), '🌎')), DR.im('c_ranking')]);
}
export const rankingNoMsg = () => V.avisoMsg('Ahora no puedo abrir el ranking: prueba en un minuto, o míralo en la página.', [V.enlace('Ver el ranking', urlTabla('t'), '🌎')]);

// ── 🖼️ /perfil y /vitrina ───────────────────────────────────────────────────────────────────────────────────────────────────
/**
 * El mensaje de `/perfil` o `/vitrina`: `{tipo, k, n, url, dueno, cartas, apagado, texto}`, lo mismo que recibía `V.mensajeImg()`. Con
 * `url`, la imagen arriba; sin ella, `texto` o «Armando…», con las mismas filas: se puede ir a la otra mientras ésta se arma. Los
 * botones son los de siempre (`pi:<p|v|c>:<clave>:<dueño>`); el de la vista que ya estás mirando no va. Pura
 */
export function imagenMsg(o) {
  const x = o || {}, vit = x.tipo === 'vitrina', de = x.n || x.k;
  const b = (letra, emoji, estilo) => V.boton('Ver', 'pi:' + letra + ':' + x.k + ':' + (x.dueno || ''), estilo, { emoji: { name: emoji }, disabled: !!x.apagado });
  return DR.panel(vit ? COLOR.vitrina : COLOR.perfil, [
    x.url ? V.galeria({ media: { url: x.url }, description: (vit ? 'La vitrina de ' : 'El perfil de ') + de }) : null,
    x.url ? DR.titulo(vit ? 'vitrina' : 'perfil', vit ? 'Todo lo que ganó' : 'Su temporada completa') : x.texto ? null : DR.titulo('armando', 'Ya casi está'),
    x.url ? null : V.T(String(x.texto || '🖼️ Armando ' + (vit ? 'la vitrina' : 'el perfil') + ' de **' + de + '**… en uno o dos minutos aparece aquí.').slice(0, 1500)),
    x.cartas ? DR.fila('cartas_m', 'Sus tarjetas', 'Cada una, sola y en grande.', b('c', '🃏', 1)) : null,
    vit ? DR.fila('estrella_p', 'Su perfil', 'Su récord, su forma y su mejor noche.', b('p', '📊', 2))
      : DR.fila('copa_d', 'Su vitrina', 'Sus trofeos y sus insignias.', b('v', '🏆', 2)),
    DR.fila('brujula_a', 'Todo lo suyo', 'Cada batalla y cada rival, en la página.', V.enlace('Abrir', V.urlPerfilWeb(x.k), '🌎')),
    DR.im(vit ? 'c_pase' : 'c_batalla')]);
}
/**
 * Qué se está viendo en un mensaje de `/perfil` o `/vitrina`: 'perfil', 'vitrina', 'cartas' (la tarjeta con su fila debajo) o `''` si no
 * es uno de ésos. En los de antes lo decía el botón apagado de la fila; en los nuevos, el botón que falta. Pura
 */
export function vistaDeImg(msg) {
  const bs = V.piezas(msg, 2).filter((c) => String(c.custom_id || '').startsWith('pi:'));
  const letras = bs.map((c) => c.custom_id.split(':')[1]);
  if (!bs.length) return '';
  if (letras.includes('p') && letras.includes('v')) {
    const a = bs.find((c) => c.disabled);
    return a ? { p: 'perfil', v: 'vitrina', c: 'cartas' }[a.custom_id.split(':')[1]] || '' : '';
  }
  return letras.includes('v') ? 'perfil' : letras.includes('p') ? 'vitrina' : '';
}

// ── ⚔️ /versus ───────────────────────────────────────────────────────────────────────────────────────────────────────────
/**
 * El mensaje de `/versus`. `d`: `{t, imgs, color, tabs}`: `t` es la cuenta de `tablaVs()` (worker.js), `imgs` las dos tarjetas y `tabs` los
 * botones de `botonesVs()`, con sus ids. Las tarjetas van arriba y sin nada que les quite lugar; el color, el del rango de quien gana. Pura
 */
export function versusMsg(d) {
  const t = d.t;
  const gana = t.ganador === 'a' ? t.na : t.ganador === 'b' ? t.nb : '';
  const cab = t.sinNumeros ? '## ' + t.na + ' contra ' + t.nb : gana ? '## 🏆 Gana ' + gana : '## 🤝 Empatan';
  return DR.panel(d.color, [V.galeria(...d.imgs),
    V.T(cab + '\n' + (t.sinNumeros ? t.et : t.na + ' contra ' + t.nb + ' · ' + t.et)),
    t.sinNumeros ? V.T('No tengo números de **' + t.quien + '** en esta categoría, así que no puedo decir quién gana.')
      : V.T('```\n' + t.lineas.join('\n') + '\n```' + (t.marcador ? '\n' + t.marcador : '') + t.nota),
    V.fila((d.tabs || []).map((b) => Object.assign({}, b, { style: b.disabled ? 1 : 2 }))), DR.im('c_hoy')]);
}

// ── 🧰 /llave y /afiche ───────────────────────────────────────────────────────────────────────────────────────────────────
/** El primer mensaje: «ya casi está». `color` es el del servidor. Pura */
export const kitArmandoMsg = (tipo, sigla, color) => DR.panel(color, [DR.titulo('armando', 'Ya casi está'),
  V.T('🧰 Armando ' + (tipo === 'afiche' ? 'el afiche del último anuncio' : 'la última llave') + ' de **' + sigla + '**… en unos segundos aparece aquí.')]);
export const kitNoMsg = (color) => DR.panel(color, [V.T('Ahora no puedo armarla: prueba en un rato.')]);
/** El que lleva la imagen (`img`: el adjunto o la de R2). La llave, con el link a la página y la plantilla (`pl:ver`). Pura */
export const kitListoMsg = (tipo, img, texto, color) => DR.panel(color, [
  img ? V.galeria({ media: { url: img }, description: tipo === 'llave' ? 'La llave' : 'El afiche' }) : null, V.T(texto),
  tipo === 'llave' ? V.fila(V.enlace('En la página', V.PAGINAS + '/freestyle-rap/eventos', '🌎'), DR.bot('📋', 'Plantilla', 'pl:ver', 2)) : null,
  DR.im('c_batalla')]);
