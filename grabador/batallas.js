// ⚔️ CADA BATALLA EN LA GRABACIÓN (21/11/2026; Dlx, a «un clip por batalla, al perfil de cada MC y al organizador»:
// «dale»). El grabador sabe CUÁNDO habló cada cuenta —Discord sólo manda audio de quien está hablando, así que los
// paquetes mismos son el reloj (`Habla`)—, y el Worker sabe QUIÉN peleó con quién (`/avisos/batallas`,
// `batallasGrabacion()` en bot/avisos.js: las llaves de ese servidor con la cuenta de cada lado). Juntos, cada batalla
// es el tramo de la grabación donde los de ESA batalla se turnan para hablar (`ubicar()`).
//
// ⚠️ ES UNA APROXIMACIÓN, Y LA ENTREGA LO DICE. Un micrófono con ruido manda paquetes aunque nadie hable, y dos MCs
// charlando antes de pelear se parecen a una batalla corta. Por eso cada lado tiene que RAPEAR cerca —`RAP_S` de habla en
// `RAP_VENTANA_S` seguidos, en ±`VECINDAD_S`: el ruido de un micrófono abierto no llega, una charla casi nunca—, el tramo
// tiene que durar (`MIN_LARGO_S`) y se le deja aire antes y después. La vecindad es de un turno largo (75 s): con menos, el
// primer turno de la batalla quedaba afuera, porque el que abre rapea un minuto antes de que el otro hable.
//
// ⚠️ UN MC QUE PELEA DOS SEGUIDAS (gana y sigue) estira las dos: su último turno de una está cerca del primero de la
// otra. Cuando dos tramos se pisan, el corte va donde habló por última vez el rival de la primera (antes de que hable el
// de la segunda): ahí terminó esa batalla. Si no se puede saber, a la mitad de lo que se pisan (`ubicarTodas()`).
//
// ⚠️ UN LADO SIN CUENTA CONOCIDA no se puede ubicar por su voz: con dos lados conocidos alcanza (en un todos contra
// todos de tres, el tercero cae adentro igual); con uno solo, esa batalla no sale.
export const PASO_S = 5;
export const VECINDAD_S = 75;
export const RAP_VENTANA_S = 20;
export const RAP_S = 12;
// 🔁 EL 4x4 (25/11/2026, WOF: «0 de 10»). Con turnos de 10 s que se alternan, ningún lado junta `RAP_S` en `RAP_VENTANA_S`
// (10 de 20, siempre): la batalla de CrisZJ y Masino —2 min 20 s de turnos limpios— no se veía. Un turno así es habla casi
// sin cortes: `DENSO_S` de habla en `TURNO_DENSO` baldes seguidos (8 s de 10) también es rapear. Una charla corta de a
// ratos; un turno, no. ⚠️ Sumados y no «4 en cada uno»: un turno de 9 s cae partido entre dos baldes como 5,0 + 3,5
export const TURNO_DENSO = 2;
export const DENSO_S = 8;
/** `a` (habla por balde): ¿rapea en la ventana que arranca en el balde `k` y termina antes de `hi`? */
function rapeaDesde(a, k, w, hi) {
  const fin = Math.min(hi, k + w);
  let s = 0, denso = false;
  for (let j = k; j < fin; j++) {
    s += a[j];
    if (j + TURNO_DENSO <= fin) {
      let d = 0;
      for (let x = j; x < j + TURNO_DENSO; x++) d += a[x];
      if (d >= DENSO_S) denso = true;
    }
  }
  return s >= RAP_S || denso;
}
export const MIN_BALDE_S = 2;
export const JUNTAR_S = 40;
export const MIN_LARGO_S = 60;
export const ANTES_S = 5;
export const DESPUES_S = 10;
//: un paquete de Opus son 20 ms; un hueco de más de esto entre paquetes de la misma cuenta corta el tramo
const HUECO_MS = 300;

/** Cuándo habló cada cuenta, de los paquetes que llegan: `[desde_ms, hasta_ms]` por cuenta. */
export class Habla {
  constructor() { this.t = new Map(); }

  agregar(id, ms) {
    let l = this.t.get(id);
    if (!l) this.t.set(id, (l = []));
    const u = l[l.length - 1];
    if (u && ms - u[1] <= HUECO_MS) u[1] = ms + 20;
    else l.push([ms, ms + 20]);
  }

  /** Los segundos que habló cada cuenta, para el log. */
  segundos() {
    const out = {};
    for (const [id, l] of this.t) out[id] = Math.round(l.reduce((s, [a, b]) => s + b - a, 0) / 1000);
    return out;
  }
}

// 🔎 EL LADO SIN CUENTA, BUSCADO ENTRE QUIENES HABLARON (25/11/2026, Dlx: «que el bot grabe bien cuando deba y con calidad
// para que luego lo demás salga con calidad»). Del 22 al 24/11 se ubicaron 75 de 108 batallas (69 %): un lado cuyo nombre de
// la llave no se encontró entre la gente de la Liga llega sin cuenta (`id: ''`), y con un solo lado conocido la batalla no
// sale —ni su audio, ni su short—. Pero el grabador sabe quién estuvo EN LA LLAMADA, con sus nombres de Discord: buscar ahí
// es buscar entre 20 personas y no entre 800. Se da por esa cuenta sólo si UNA de las que hablaron coincide (dos dudosas:
// ninguna) y no es ya alguien más de esa llave con otro nombre
const PEQUENAS = { 'ᴀ': 'a', 'ʙ': 'b', 'ᴄ': 'c', 'ᴅ': 'd', 'ᴇ': 'e', 'ꜰ': 'f', 'ɢ': 'g', 'ʜ': 'h', 'ɪ': 'i', 'ᴊ': 'j', 'ᴋ': 'k',
  'ʟ': 'l', 'ᴍ': 'm', 'ɴ': 'n', 'ᴏ': 'o', 'ᴘ': 'p', 'ǫ': 'q', 'ʀ': 'r', 'ꜱ': 's', 'ᴛ': 't', 'ᴜ': 'u', 'ᴠ': 'v', 'ᴡ': 'w', 'ʏ': 'y', 'ᴢ': 'z' };

/** Un nombre de la llave o de Discord, comparable: sin el puesto de adelante («#81 | Gus»), sin letras de adorno
 *  (𝗕𝗢𝗟𝗗, ᴠᴇʀꜱᴀʟɪᴛᴀꜱ), tildes, banderas ni signos */
export function normVoz(s) {
  let x = String(s || '');
  if (x.includes('|')) x = x.split('|').filter((p) => p.trim()).pop() || '';
  return [...x.normalize('NFKD')].map((ch) => PEQUENAS[ch] || ch).join('').toLowerCase()
    .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
}

const parecido = (a, b) => {
  if (!a || !b) return false;
  if (a === b) return true;
  const [c, l] = a.length <= b.length ? [a, b] : [b, a];
  return c.length >= 4 && c.length / l.length >= 0.5 && l.includes(c);
};

// 🔤 LA MISMA PERSONA, ESCRITA DE DOS MANERAS EN LA MISMA LLAVE (25/11/2026, WOF: «0 de 10»). En octavos «Masino» (con
// cuenta) y en cuartos «Massino» (sin cuenta): el organizador escribe el nombre a mano en cada ronda. Un lado sin cuenta
// toma la de otro nombre de ESA llave que es casi igual —igual sin letras repetidas, o una letra de diferencia con 5 o
// más—, si hay uno solo así y no está ya en esa batalla
const sinRepetir = (s) => s.replace(/(.)\1+/g, '$1');
function unaLetra(a, b) {
  if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 5) return false;
  let i = 0, j = 0, dif = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++dif > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
  }
  return dif + (a.length - i) + (b.length - j) <= 1;
}
const casiIgual = (a, b) => a.length >= 3 && b.length >= 3 && (sinRepetir(a) === sinRepetir(b) || unaLetra(a, b));

/** Completa los `id` vacíos con el de un nombre casi igual de la misma llave (ver arriba). Devuelve `[[nombre, id]]`. */
export function completarDeLlave(llaves) {
  const hechos = [];
  for (const L of llaves || []) {
    const conId = new Map();   // nombre normalizado → id (sólo si ese nombre tiene un solo id en la llave)
    for (const R of L.rondas || []) for (const b of R.b || []) for (const l of b.lados || []) for (const y of l || []) {
      if (!y || !y.id) continue;
      const n = normVoz(y.n);
      if (n) conId.set(n, conId.has(n) && conId.get(n) !== String(y.id) ? null : String(y.id));
    }
    for (const R of L.rondas || []) for (const b of R.b || []) {
      const enEsta = new Set((b.lados || []).flat().filter((y) => y && y.id).map((y) => String(y.id)));
      for (const l of b.lados || []) for (const y of l || []) {
        if (!y || y.id) continue;
        const n = normVoz(y.n);
        const ids = [...new Set([...conId].filter(([m, id]) => id && m !== n && casiIgual(n, m)).map(([, id]) => id))];
        if (ids.length !== 1 || enEsta.has(ids[0])) continue;
        y.id = ids[0];
        enEsta.add(y.id);
        hechos.push([y.n, y.id]);
      }
    }
  }
  return hechos;
}

/** Completa los `id` vacíos de los lados de `llaves` con las cuentas de `voces` (`Map(id → [nombres])`, de quienes
 *  hablaron). Cambia `llaves` y devuelve `[[nombre de la llave, id]]` de lo que completó. */
export function completarIds(llaves, voces) {
  const hechos = completarDeLlave(llaves);
  if (!voces || !voces.size) return hechos;
  const de = [...voces].map(([id, ns]) => [String(id), [...new Set((ns || []).map(normVoz).filter(Boolean))]]);
  for (const L of llaves || []) {
    // quién es quién ya en esta llave: una cuenta que la llave ya le dio a OTRO nombre no se reusa
    const usada = new Map();
    for (const R of L.rondas || []) for (const b of R.b || []) for (const l of b.lados || []) for (const y of l || []) {
      if (y && y.id) usada.set(String(y.id), normVoz(y.n));
    }
    for (const R of L.rondas || []) for (const b of R.b || []) {
      const enEsta = new Set((b.lados || []).flat().filter((y) => y && y.id).map((y) => String(y.id)));
      for (const l of b.lados || []) for (const y of l || []) {
        if (!y || y.id) continue;
        const n = normVoz(y.n);
        if (n.length < 2) continue;
        const ok = de.filter(([id, ns]) => !enEsta.has(id) && (!usada.has(id) || usada.get(id) === n) && ns.some((x) => parecido(n, x)));
        if (ok.length !== 1) continue;
        y.id = ok[0][0];
        enEsta.add(y.id);
        usada.set(y.id, n);
        hechos.push([y.n, y.id]);
      }
    }
  }
  return hechos;
}

// 🔇 LA CUENTA DE LA LLAVE QUE NO HABLÓ NUNCA (06/12/2026; Dlx: «que estén TODOS los nombres», P10). Del 27/11 al 06/12
// salieron 62 batallas «no habló en la grabación: X»: la llave le daba a X una cuenta del padrón (`genteChat()` del Worker)
// que en ESA llamada nunca mandó un paquete, y `completarIds()` sólo busca por nombre a los lados SIN cuenta, así que esa
// cuenta trababa la búsqueda. En HEINEKEN FREE (05/12) «Snow» de la llave era una cuenta callada y el Snow que rapeó —con su
// nombre, en la llamada— quedó afuera: la batalla salió con un suplente equivocado. Ahora una cuenta que no habló en toda
// la grabación se guarda como `id_llave` y se vacía `id`: `completarIds()` la busca por nombre con su regla de UN solo
// candidato, y si no hay, la batalla sigue diciendo «no habló en la grabación»
/** Suelta las cuentas de `llaves` que no están en `habla` (`id_llave`, `id: ''`). Cambia `llaves`; devuelve `[[nombre, id]]`. */
export function soltarCallados(llaves, habla) {
  const hechos = [];
  for (const L of llaves || []) for (const R of L.rondas || []) for (const b of R.b || []) for (const l of b.lados || []) for (const y of l || []) {
    if (!y || !y.id || (habla && habla.has(String(y.id)))) continue;
    y.id_llave = String(y.id);
    y.id = '';
    hechos.push([y.n, y.id_llave]);
  }
  return hechos;
}

/** Las batallas de `llaves` que `ubicarTodas()` no ubicó, con por qué: `[{r, nombres, por}]` */
export function sinUbicar(llaves, ubicadas, habla) {
  const ya = new Set((ubicadas || []).map((b) => b.llave + '|' + b.r + '|' + b.nombres.join(' vs ')));
  const out = [];
  for (const L of llaves || []) for (const R of L.rondas || []) for (const b of R.b || []) {
    const nombres = (b.lados || []).map((l) => (l || []).map((y) => y.n).filter(Boolean).join(' + '));
    if (ya.has(L.id + '|' + R.r + '|' + nombres.join(' vs '))) continue;
    // (la cuenta de la llave que se soltó por callada —`soltarCallados()`— y nadie de la llamada se llama así: no habló)
    const sinCuenta = (b.lados || []).flat().filter((y) => y && !y.id && !y.id_llave).map((y) => y.n);
    const callados = (b.lados || []).flat().filter((y) => y && (y.id ? !habla.has(String(y.id)) : !!y.id_llave)).map((y) => y.n);
    const por = sinCuenta.length ? 'no encontré en la llamada a ' + sinCuenta.join(', ')
      : callados.length ? 'no habló en la grabación: ' + callados.join(', ')
        : 'no se los escuchó rapear turnándose (o se pisa con otra)';
    out.push({ r: R.r, nombres, por });
  }
  return out;
}

/** Los segundos de habla de unos tramos (ms), repartidos en baldes de `paso` segundos. */
export function porBalde(tramos, n, paso = PASO_S) {
  const a = new Float64Array(n);
  for (const [d, h] of tramos || []) {
    let x = d / 1000;
    const fin = Math.min(h / 1000, n * paso);
    while (x < fin) {
      const k = Math.floor(x / paso);
      const borde = Math.min(fin, (k + 1) * paso);
      a[k] += borde - x;
      x = borde;
    }
  }
  return a;
}

/**
 * Dónde está una batalla: `lados` es `[[ids], [ids], …]` y `habla` un `Map(id → tramos)`. `{desde, hasta, s}` en
 * segundos de la grabación (`s`: cuánto habló su gente ahí), o `null` si no se puede saber. `lim` (`{desde, hasta}`,
 * segundos) la busca sólo adentro de esa ventana: lo de afuera no cuenta ni como habla ni como «rapeó cerca».
 */
export function ubicar(lados, habla, durS, paso = PASO_S, lim = null) {
  const n = Math.ceil(durS / paso);
  const conocidos = (lados || []).map((l) => (l || []).filter((id) => id && habla.has(id))).filter((l) => l.length);
  if (conocidos.length < 2 || n < 1) return null;
  const kLo = lim ? Math.max(0, Math.ceil((lim.desde || 0) / paso)) : 0;
  const kHi = lim ? Math.min(n, Math.floor((lim.hasta ?? durS) / paso)) : n;
  if (kHi - kLo < 1) return null;
  const porLado = conocidos.map((l) => {
    const a = new Float64Array(n);
    for (const id of l) porBalde(habla.get(id), n, paso).forEach((v, k) => { a[k] += v; });
    return a;
  });
  const pref = porLado.map((a) => {
    const p = new Float64Array(n + 1);
    for (let k = 0; k < n; k++) p[k + 1] = p[k] + a[k];
    return p;
  });
  // ¿rapea en el balde k? `RAP_S` de habla en los `RAP_VENTANA_S` que arrancan ahí; y su suma acumulada, para preguntar
  // «¿rapeó en algún momento de esta vecindad?» sin recorrerla
  const w = Math.max(1, Math.round(RAP_VENTANA_S / paso));
  const rapea = porLado.map((a) => {
    const r = new Float64Array(n + 1);
    for (let k = 0; k < n; k++) r[k + 1] = r[k] + (k >= kLo && k < kHi && rapeaDesde(a, k, w, kHi) ? 1 : 0);
    return r;
  });
  const v = Math.round(VECINDAD_S / paso);
  const activo = new Uint8Array(n);
  for (let k = kLo; k < kHi; k++) {
    let tot = 0;
    for (const a of porLado) tot += a[k];
    if (tot < MIN_BALDE_S) continue;
    const lo = Math.max(kLo, k - v), hi = Math.min(kHi, k + v + 1);
    if (rapea.filter((r) => r[hi] - r[lo] > 0).length >= 2) activo[k] = 1;
  }
  // los tramos activos, juntando huecos cortos; gana el que más se habló
  const j = Math.round(JUNTAR_S / paso);
  let mejor = null, ini = -1, fin = -1;
  const cerrar = () => {
    if (ini < 0) return;
    let s = 0;
    for (const p of pref) s += p[fin + 1] - p[ini];
    if ((fin - ini + 1) * paso >= MIN_LARGO_S && (!mejor || s > mejor.s)) mejor = { ini, fin, s };
  };
  for (let k = 0; k < n; k++) {
    if (!activo[k]) continue;
    if (ini >= 0 && k - fin - 1 <= j) fin = k;
    else { cerrar(); ini = k; fin = k; }
  }
  cerrar();
  if (!mejor) return null;
  return { desde: Math.max(0, mejor.ini * paso - ANTES_S), hasta: Math.min(durS, (mejor.fin + 1) * paso + DESPUES_S),
    s: Math.round(mejor.s * 10) / 10 };
}

// ⚓ LAS ANCLAS DEL EVENTO (25/11/2026, Dlx: «basado en lo que están hablando en la llamada y quiénes, o puedes ver el canal
// de veredictos o resultados, llaves, etc.»). El bot en vivo publica el cruce de cada batalla cuando le toca (`v:<ronda>:<n>`
// de `chat_vivo`) y quién pasó cuando el organizador lo marca en la llave (`b:<ronda>:<n>:…`). El Worker los manda como
// `ancla: {ini, fin}` (ms de reloj) y cada batalla se busca SÓLO adentro de esa ventana: no se puede marcar un ganador
// antes de que termine la batalla (`fin` + lo que tarda el bot), y el cruce sale cerca de que arranque (con margen: a veces
// el organizador marca tarde la anterior). Sin anclas, como siempre: por quién habló cuándo en toda la grabación
export const ANCLA_ANTES_S = 600;
export const ANCLA_DESPUES_S = 150;
//: sin el cruce, la batalla se busca desde esto antes de que se publicara quién pasó
export const ANCLA_SOLO_FIN_S = 1500;

/** La ventana (segundos de la grabación) de una batalla con `ancla`; `aSeg(ms de reloj)` da su segundo en la grabación.
 *  `null` si no hay ancla o la ventana queda más corta que una batalla. */
export function ventanaAncla(ancla, aSeg, durS) {
  if (!ancla || typeof aSeg !== 'function') return null;
  const ini = Number(ancla.ini) || 0, fin = Number(ancla.fin) || 0;
  if (!ini && !fin) return null;
  const desde = Math.max(0, ini ? aSeg(ini) - ANCLA_ANTES_S : aSeg(fin) - ANCLA_SOLO_FIN_S);
  const hasta = Math.min(durS, fin ? aSeg(fin) + ANCLA_DESPUES_S : aSeg(ini) + ANCLA_SOLO_FIN_S);
  return hasta - desde >= MIN_LARGO_S ? { desde, hasta } : null;
}

// 🔁 EL SUPLENTE (25/11/2026, Dlx: «tener cuidado… hay usualmente muchos suplentes que al final reemplazan a los que ya
// estaban en la llave»). La llave dice Bea, pero rapeó Juan: Bea no rapea ahí y la batalla no se encontraba. Adentro de su
// ventana de anclas, si un lado no rapeó ahí y alguien que NO está en esa batalla rapea turnándose con el otro lado, es
// el suplente. Sin ventana no se busca (en toda la noche, cualquiera que rapee con Ana sería «su rival»), y nunca quien
// habla en la mayoría de las batallas del evento: el presentador o un jurado (`fijos`). Y sólo si hay UNO claro
const segEn = (tramos, lim) => (tramos || []).reduce((s, [d, h]) => s + Math.max(0, Math.min(h / 1000, lim.hasta) - Math.max(d / 1000, lim.desde)), 0);
/** ¿Rapea adentro de `lim`? `RAP_S` de habla en alguna ventana de `RAP_VENTANA_S`, o un turno denso (`rapeaDesde()`). */
function rapeaEn(tramos, lim) {
  const n = Math.ceil(lim.hasta / PASO_S);
  const a = porBalde(tramos, n);
  const w = Math.max(1, Math.round(RAP_VENTANA_S / PASO_S));
  for (let k = Math.floor(lim.desde / PASO_S); k + w <= n; k++) if (rapeaDesde(a, k, w, n)) return true;
  return false;
}

/**
 * 🕵️ ¿RAPEÓ EN LOS ÚLTIMOS SEGUNDOS? (01/12/2026, las pistas en vivo: `rapeoReciente()` de vivo.js). La misma regla que
 * `rapeaEn()` —`RAP_S` de habla en `RAP_VENTANA_S`, o un turno denso—, pero mirando sólo `[desdeMs, hastaMs]` de la
 * grabación y sin recorrer la noche entera: se llama cada minuto. Devuelve los segundos que habló ahí si rapeó, o 0.
 */
export function rapeaVentana(tramos, desdeMs, hastaMs) {
  const tr = [];
  for (let i = (tramos || []).length - 1; i >= 0; i--) {
    const [a, b] = tramos[i];
    if (b <= desdeMs) break;
    if (a < hastaMs) tr.push([Math.max(a, desdeMs) - desdeMs, Math.min(b, hastaMs) - desdeMs]);
  }
  if (!tr.length) return 0;
  const n = Math.max(1, Math.ceil((hastaMs - desdeMs) / 1000 / PASO_S));
  const a = porBalde(tr, n);
  const w = Math.max(1, Math.round(RAP_VENTANA_S / PASO_S));
  let rapea = false;
  for (let k = 0; k + Math.min(w, n) <= n && !rapea; k++) rapea = rapeaDesde(a, k, w, n);
  return rapea ? Math.round(a.reduce((s, x) => s + x, 0)) : 0;
}

/** 🎵 Los segundos que sonó la música de algún bot en `[desdeMs, hastaMs]` (`Habla.t` de la música). */
export function musicaVentana(musica, desdeMs, hastaMs) {
  let s = 0;
  for (const tr of (musica && musica.values ? musica.values() : [])) {
    for (let i = tr.length - 1; i >= 0; i--) {
      const [a, b] = tr[i];
      if (b <= desdeMs) break;
      s += Math.max(0, Math.min(b, hastaMs) - Math.max(a, desdeMs));
    }
  }
  return Math.round(s / 1000);
}

// 🎤 EL PRESENTADOR, EN UN EVENTO CORTO (25/11/2026, WOF: 28 min). Las ventanas de las anclas duran de 10 a 25 min, así que
// en una grabación corta cubren casi toda la grabación y TODOS hablaban en el 60 % de ellas: los diez quedaban «fijos» y
// nunca había suplente. Ahora cuentan sólo las ventanas de menos de la mitad de la grabación, y además es fijo quien habla
// en casi todos los minutos de la grabación (`FIJO_MINUTOS`, con 10 min o más): un MC pelea un rato; el presentador, todo
export const FIJO_MINUTOS = 0.7;

/** Quién habla en la mayoría (60 %) de las ventanas con ancla —con 3 o más, de las cortas— o en casi todos los minutos de
 *  la grabación (`durS`): el presentador, los jurados. */
export function fijosDe(ventanas, habla, durS = 0) {
  const out = new Set();
  const cortas = (ventanas || []).filter((v) => !durS || v.hasta - v.desde <= durS / 2);
  if (cortas.length >= 3) {
    for (const [id, tr] of habla) {
      const en = cortas.filter((lim) => segEn(tr, lim) >= 5).length;
      if (en / cortas.length >= 0.6) out.add(id);
    }
  }
  const mins = Math.floor((durS || 0) / 60);
  if (mins >= 10) {
    for (const [id, tr] of habla) {
      let en = 0;
      for (let m = 0; m < mins; m++) if (segEn(tr, { desde: m * 60, hasta: m * 60 + 60 }) >= 5) en++;
      if (en / mins >= FIJO_MINUTOS) out.add(id);
    }
  }
  return out;
}

// 🎤 Y EL QUE HABLA EN LA MITAD DE LAS BATALLAS (06/12/2026). `fijosDe()` mira las anclas y los minutos de la grabación, y
// en dos eventos del 05/12 no encontró al presentador: en FRZ (ajoel habla en las 4 batallas, pero no en el 70 % de los
// minutos) y en ALIENS CUP (35 min, 2 batallas). Contado sobre las batallas ya ubicadas sale en los seis eventos del set de
// prueba: quien habla `HOST_MIN_S` o más en la mitad (`FIJO_BATALLAS`) de las batallas que no pelea. Sirve para dos
// cosas: quién es el presentador de cada clip y quién NO es un rapero que la llave no anotó (`detectados()`)
export const FIJO_BATALLAS = 0.5;
export const HOST_MIN_S = 8;

/** Quién habla `minS` o más en la mitad o más de las batallas `bs` (de `ubicarTodas()`), sin contar las que pelea. */
export function fijosEnBatallas(bs, habla, minS = HOST_MIN_S) {
  const out = new Set();
  if (!bs || bs.length < 2) return out;
  const n = new Map();
  for (const b of bs) {
    const deEsta = new Set((b.ids || []).map(String));
    for (const [id, tr] of habla) {
      if (!deEsta.has(String(id)) && segEn(tr, b) >= minS) n.set(id, (n.get(id) || 0) + 1);
    }
  }
  // (y en dos batallas como mínimo: con un evento de dos, cualquiera que hable en una era «fijo»)
  for (const [id, k] of n) if (k >= 2 && k / bs.length >= FIJO_BATALLAS) out.add(id);
  return out;
}

/** Los presentadores posibles de una batalla: de `candidatos` (fijos y organizadores), los que no pelean y hablan `minS`
 *  o más en su ventana, el que más habla primero: `[{id, s}]`. */
export function presentadoresDe(b, habla, candidatos = new Set(), minS = HOST_MIN_S) {
  const deEsta = new Set([...(b.ids || []), ...((b.personas || []).flat().map((p) => p && p.id))].filter(Boolean).map(String));
  const out = [];
  for (const [id, tr] of habla) {
    if (deEsta.has(String(id)) || !candidatos.has(id)) continue;
    const s = segEn(tr, b);
    if (s >= minS) out.push({ id: String(id), s: Math.round(s * 10) / 10 });
  }
  return out.sort((x, y) => y.s - x.s);
}

// 🔁🚫 EL SUPLENTE QUE NO ERA (06/12/2026; Dlx: «que el bot detecte bien quién está rapeando», P1). Tres casos reales:
//   · ACADEMIA DE RAP (05/12) «Dios vs MCO»: «entró ❤️‍🔥예수-Jesus-예수❤️‍🔥 por Dios», que era el micrófono ABIERTO de
//     Player (212 s seguidos, 96 % de la batalla anterior). La letra dice que esa batalla no se jugó ahí
//   · HEINEKEN FREE (05/12): la misma cuenta de staff (#21 | FLB | Colesito) «entró» por Oasis y por Snow en la misma llave,
//     y #8 | DDA | Abyssus por abbysus y por Snow
//   · «Mito vs Oasis», 53 s y sin beat: un suplente en una «batalla» que no tuvo ni un turno con música
// Ahora no es suplente quien tiene el micrófono abierto en la ventana (`SUPLENTE_ABIERTO` cubierto o un tramo de más de
// `SUPLENTE_TRAMO_S`), quien es fijo o staff, quien ya entró por OTRO lado de la misma llave (`usados`), ni la cuenta que
// la llave ya le da a OTRO nombre (`cuentas`, como en `completarIds()`: sin esto, en «Dios vs MCO» entraba la cuenta de
// Makmah, que esa noche rapeaba en otra batalla de la misma llave); tiene que
// tener `SUPLENTE_TURNOS_BEAT` turnos encima del beat (si en la grabación sonó un bot de música: sin bot no hay con qué
// mirarlo) y la batalla que arma con él tiene que durar `SUPLENTE_MIN_S`
export const SUPLENTE_ABIERTO = 0.85;
export const SUPLENTE_TRAMO_S = 60;
export const SUPLENTE_TURNOS_BEAT = 2;
export const SUPLENTE_MIN_S = 90;

/** ¿El micrófono de `tramos` (ms) está abierto adentro de `lim` (segundos)? */
function abiertoEn(tramos, lim) {
  const largo = lim.hasta - lim.desde;
  if (largo > 0 && segEn(tramos, lim) / largo > SUPLENTE_ABIERTO) return true;
  const v = unir(recortar(tramos, lim.desde, lim.hasta), 0.3);
  return v.some(([a, z]) => z - a > SUPLENTE_TRAMO_S);
}

/** ¿Sonó algún bot de música en toda la grabación? */
const hayMusica = (musica) => !!musica && [...musica.values()].some((tr) => tr && tr.length);

/** Cuántos turnos de `tramos` (ms) adentro de `lim` caen encima del beat (la mitad o más con música). */
function turnosConBeat(tramos, lim, musica) {
  const mus = musicaDe(musica, lim.desde, lim.hasta);
  const v = unir(recortar(tramos, lim.desde, lim.hasta), 0.3).map(([a, z]) => [a, z]);
  return turnosDe(v).filter(([a, z]) => cubre(mus, a, z) >= 0.5 * (z - a)).length;
}

/**
 * `{lado, id}` del suplente de una batalla (ver arriba), o `null`. `lados` son ids (`''` sin cuenta). `op`: `{musica,
 * staff, usados, cuentas, nombres}` — los bots (el beat), los organizadores, `Map(id → nombre del lado)` de los que ya
 * entraron por alguien en esta llave, `Map(id → nombre)` de las cuentas que la llave ya le da a alguien y el nombre
 * normalizado de cada lado (`normVoz`).
 */
export function suplente(lados, habla, lim, fijos = new Set(), op = {}) {
  if (!lim || (lados || []).length < 2) return null;
  // ⚠️ «no rapeó ACÁ», no «no habló nunca»: el suplente suele reemplazar a alguien que ya estaba en la llave y rapeó antes
  const callados = lados.map((l, i) => ((l || []).some((id) => id && habla.has(id) && rapeaEn(habla.get(id), lim)) ? -1 : i))
    .filter((i) => i >= 0);
  if (callados.length !== 1) return null;
  const deEsta = new Set(lados.flat().filter(Boolean));
  const lado = callados[0];
  const nombre = (op.nombres || [])[lado] || '';
  const conBeat = hayMusica(op.musica);
  // con él tiene que armarse la batalla de verdad (turnándose con el otro lado), y gana el que más se turnó —no el que
  // más habló: el presentador habla mucho y entre turnos, pero no pelea—
  const cand = [];
  for (const [id, tr] of habla) {
    if (deEsta.has(id) || fijos.has(id) || (op.staff && op.staff.has(id))) continue;
    if (op.usados && op.usados.has(id) && op.usados.get(id) !== nombre) continue;
    if (op.cuentas && op.cuentas.has(id) && !op.cuentas.get(id).has(nombre)) continue;
    if (segEn(tr, lim) < 2 * RAP_S || !rapeaEn(tr, lim) || abiertoEn(tr, lim)) continue;
    if (conBeat && turnosConBeat(tr, lim, op.musica) < SUPLENTE_TURNOS_BEAT) continue;
    const u = ubicar(lados.map((l, i) => (i === lado ? [id] : l)), habla, lim.hasta + 1, PASO_S, lim);
    if (u && u.hasta - u.desde >= SUPLENTE_MIN_S) cand.push([id, u.s]);
  }
  cand.sort((a, b) => b[1] - a[1]);
  if (!cand.length || (cand[1] && cand[1][1] * 1.5 > cand[0][1])) return null;
  return { lado, id: cand[0][0] };
}

// 🪜 LAS RONDAS VAN EN ORDEN (23/11/2026). En la grabación de FFA del 21/11 (9:47 PM ET) salieron «Octavos · Thaniel vs LRS
// vs Colesito» DESPUÉS de «Cuartos · INHUMAN + Agente sombra vs Colesito + LRS», y dos clips vacíos. `ubicar()` busca cada
// batalla por separado donde rapea su gente, y LRS y Colesito, rivales en octavos y compañeros en cuartos, rapean en las
// dos: si en cuartos rapearon más, los octavos «se encontraban» ahí. Por eso, dentro de una llave, quien pelea una ronda
// más tarde tiene que arrancarla al menos `MIN_LARGO_S` después de la anterior. Cuando dos se contradicen se prueban los
// dos arreglos —la de antes, buscada antes de que arranque la de después; o la de después, buscada después de que
// arrancó la de antes— y gana el que deja más habla de su gente adentro de las dos (`ordenarRondas()`).
const RONDA_NOMBRE = [[/32|treinta/, 0], [/16|dieciseis/, 1], [/octav/, 2], [/cuart/, 3], [/semi/, 4], [/final|tercer|3er/, 5]];

/** El orden de las rondas de una llave: por su nombre si se reconocen todas, si no por cómo vienen en la llave. */
export function ordenRondas(rondas) {
  const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const porNombre = (rondas || []).map((R) => { const x = RONDA_NOMBRE.find(([re]) => re.test(norm(R.r))); return x ? x[1] : null; });
  return porNombre.every((x) => x !== null) ? porNombre : (rondas || []).map((_, i) => i);
}

/** Corrige `u` de las batallas de una llave (`[{rk, lados, ids, u, lim}]`) para que nadie pelee una ronda antes que la anterior. */
function ordenarRondas(bs, habla, durS) {
  for (let vuelta = 0; vuelta < 30; vuelta++) {
    let cambio = false;
    for (const e of bs) {
      for (const l of bs) {
        if (!e.u || !l.u || l.rk <= e.rk || !l.ids.some((x) => e.ids.includes(x))) continue;
        if (e.u.desde + MIN_LARGO_S <= l.u.desde) continue;
        const lim1 = { desde: e.lim.desde, hasta: Math.min(e.lim.hasta, l.u.desde) };
        const lim2 = { desde: Math.max(l.lim.desde, e.u.desde + MIN_LARGO_S + ANTES_S), hasta: l.lim.hasta };
        const u1 = ubicar(e.lados, habla, durS, PASO_S, lim1);
        const u2 = ubicar(l.lados, habla, durS, PASO_S, lim2);
        if ((u1 ? u1.s : 0) + l.u.s >= e.u.s + (u2 ? u2.s : 0)) { e.u = u1; e.lim = lim1; } else { l.u = u2; l.lim = lim2; }
        cambio = true;
      }
    }
    if (!cambio) break;
  }
}

// ✂️ UN CLIP DE MENOS DE `MIN_CLIP_S` NO SE ENTREGA (23/11/2026): en FFA salieron dos de 0,0 MB. Cuando tres tramos se
// pisaban, el segundo corte de `ubicarTodas()` podía dejar el principio de una batalla después de su final, y `cortar()`
// sacaba un archivo de 1 s. La batalla sigue en la lista, con «sin audio», para que se vea que estaba.
export const MIN_CLIP_S = 20;

/** La línea de la lista de la entrega: «`12:31` Cuartos · Ana vs Bea», y si no lleva audio, por qué. */
export function lineaBatalla(b) {
  // 🔁 con suplente, quién entró por quién, y lo demás que se anotó (`notas`, de `armarBatallas()`, y lo del audio)
  const nota = b.nota || [...(b.notas || []), ...(b.notaAudio ? [b.notaAudio] : [])].join(' · ');
  const l = `\`${mmss(b.desde)}\` ${b.r} · ${(b.nombres || []).join(' vs ')}` + (nota ? ` · _${nota}_` : '');
  if (b.corta) return l + ` · _sin audio: quedó de ${Math.max(0, Math.round(b.hasta - b.desde))} s_`;
  return b.sinAudio ? l + ` · _sin audio: ${b.sinAudio}_` : l;
}

/**
 * Todas las batallas de las llaves (`/avisos/batallas`) que se pueden ubicar, en el orden en que se jugaron:
 * `[{llave, evento, r, nombres, gano, desde, hasta, ids, lados, personas, suplente?, anclada?}]`. `op`: `{musica, staff}`
 * — los bots de música y los organizadores (para el suplente, ver `suplente()`). La lista trae además `fijos` (de
 * `fijosDe()`) y `porVoz`.
 */
export function ubicarTodas(llaves, habla, durS, aSeg = null, op = {}) {
  const out = [];
  // ⚓ las ventanas de todas las batallas con ancla, para saber quién habla en casi todas (el presentador, los jurados)
  const ventanas = [];
  for (const L of llaves || []) for (const R of L.rondas || []) for (const b of R.b || []) {
    const v = ventanaAncla(b.ancla, aSeg, durS);
    if (v) ventanas.push(v);
  }
  const fijos = fijosDe(ventanas, habla, durS);
  // 🔤 UN LADO SIN CUENTA que el suplente resolvió en una batalla con ancla (Mayeuti, 25/11 en WOF: su nombre de Discord no
  // se parece al de la llave). No se sabe si es esa persona con otra cuenta o un suplente —se sigue diciendo «entró X por
  // Mayeuti»—, pero sí que en ESA llave el nombre «Mayeuti» rapea con esa voz: va también a sus otras batallas, así sale
  // la que no tiene ancla (sus octavos)
  // 🔁 (06/12/2026) el suplente de cada batalla se busca UNA vez, de a una llave y en su orden, con la memoria de quién ya
  // entró por quién (`usados`): la misma cuenta no entra por dos lados distintos de la misma llave
  const porVoz = [], deNombre = new Map(), supDe = new Map();
  for (const L of llaves || []) {
    const dado = new Map(), usados = new Map(), cuentas = new Map();
    for (const R of L.rondas || []) for (const b of R.b || []) for (const l of b.lados || []) for (const y of l || []) {
      if (y && y.id) cuentas.set(String(y.id), (cuentas.get(String(y.id)) || new Set()).add(normVoz(y.n)));
    }
    for (const R of L.rondas || []) for (const b of R.b || []) {
      const v = ventanaAncla(b.ancla, aSeg, durS);
      if (!v) continue;
      const ls = (b.lados || []).map((l) => (l || []).map((y) => String((y && y.id) || '')));
      const nombres = (b.lados || []).map((l) => normVoz((l || []).map((y) => (y && y.n) || '').join(' ')));
      const sup = suplente(ls, habla, v, fijos, { musica: op.musica, staff: op.staff, usados, cuentas, nombres });
      if (!sup) continue;
      supDe.set(b, sup);
      usados.set(sup.id, nombres[sup.lado]);
      const lado = (b.lados || [])[sup.lado];
      if (!lado || lado.length !== 1 || lado[0].id) continue;
      const n = normVoz(lado[0].n);
      if (n.length < 2) continue;
      dado.set(n, dado.has(n) && dado.get(n) !== sup.id ? null : sup.id);
    }
    for (const [n, id] of dado) if (id) { deNombre.set(L.id + '|' + n, id); porVoz.push([n, id]); }
  }
  /** El suplente de una batalla por su nombre sin cuenta ya resuelto en la llave (ver arriba), o `null`. */
  const porNombre = (L, b) => {
    const enEsta = new Set((b.lados || []).flat().filter((y) => y && y.id).map((y) => String(y.id)));
    for (const [i, l] of (b.lados || []).entries()) {
      if ((l || []).length !== 1 || l[0].id) continue;
      const id = deNombre.get(L.id + '|' + normVoz(l[0].n));
      if (id && !enEsta.has(id)) return { lado: i, id };
    }
    return null;
  };
  for (const L of llaves || []) {
    const rk = ordenRondas(L.rondas);
    const deLlave = [];
    (L.rondas || []).forEach((R, i) => {
      for (const b of R.b || []) {
        const lados = (b.lados || []).map((l) => (l || []).map((y) => String((y && y.id) || '')).filter(Boolean));
        const v = ventanaAncla(b.ancla, aSeg, durS);
        // 🔁 un lado que no habló, con ancla: ¿rapeó un suplente en su lugar?
        const sup = supDe.get(b) || porNombre(L, b);
        if (sup) lados[sup.lado] = [sup.id];
        const lim = v || { desde: 0, hasta: durS };
        deLlave.push({ R, b, rk: rk[i], lados, ids: lados.flat(), sup, u: ubicar(lados, habla, durS, PASO_S, v), lim });
      }
    });
    ordenarRondas(deLlave, habla, durS);
    for (const { R, b, lados, ids, u, sup } of deLlave) {
      if (!u) continue;
      // 👥 TODOS LOS DE LA LLAVE, EN SU ORDEN (06/12/2026; Dlx: «en 2v2, 3 o 4 lados que estén TODOS los nombres», P3). Quien
      // no tenía cuenta se caía de acá («Gus + BTRX + xclu» llegaba como Gus y BTRX), y el motor sólo usa los ids si hay
      // tantos como nombres: perdía las cartas del lado ENTERO. Ahora va con `id: ''`, y la cuenta callada que se soltó,
      // con su `id_llave` (`soltarCallados()`)
      const personas = (b.lados || []).map((l) => (l || []).filter(Boolean).map((y) => ({ n: y.n || '', id: String(y.id || ''),
        ...(y.id_llave ? { id_llave: String(y.id_llave) } : {}) })));
      // 🔁 quien rapeó de verdad: el suplente en lugar del de la llave (su nombre lo pone index.js, que conoce la llamada)
      if (sup) personas[sup.lado] = [{ n: '', id: sup.id, suplente: true }];
      out.push({ llave: L.id, evento: L.nombre || '', r: R.r, gano: b.gano || '', desde: u.desde, hasta: u.hasta, ids,
        lados, nombres: (b.lados || []).map((l) => (l || []).map((y) => y.n).filter(Boolean).join(' + ')),
        // 👥 el nombre de cada uno por separado: en un 2vs2 el short tiene que saber CUÁL de la pareja rapea
        personas, ...(sup ? { suplente: sup } : {}), ...(b.ancla ? { anclada: !!ventanaAncla(b.ancla, aSeg, durS) } : {}) });
    }
  }
  out.sort((a, b) => a.desde - b.desde);
  // dos que se pisan (un MC que pelea dos seguidas): el corte, donde habló por última vez el rival de la primera
  const tramos = (ids) => ids.flatMap((id) => habla.get(id) || []).map(([d, h]) => [d / 1000, h / 1000]);
  for (let i = 1; i < out.length; i++) {
    const a = out[i - 1], b = out[i];
    if (b.desde >= a.hasta) continue;
    const soloA = a.ids.filter((x) => !b.ids.includes(x)), soloB = b.ids.filter((x) => !a.ids.includes(x));
    const iniB = tramos(soloB).filter(([d]) => d >= b.desde).reduce((m, [d]) => Math.min(m, d), b.hasta);
    const finA = tramos(soloA).filter(([d]) => d < iniB).reduce((m, [, h]) => Math.max(m, h), -1);
    let corte = finA >= 0 ? finA + 2 : (b.desde + Math.min(a.hasta, b.hasta)) / 2;
    corte = Math.max(a.desde, b.desde, Math.min(corte, a.hasta));
    a.hasta = corte;
    b.desde = corte;
  }
  for (const b of out) {
    b.hasta = Math.max(b.hasta, b.desde);
    b.corta = b.hasta - b.desde < MIN_CLIP_S;
  }
  // 🔁 una batalla con suplente que después del corte quedó más corta que `SUPLENTE_MIN_S` no se jugó así: no sale
  // («Mito vs Oasis» de HEINEKEN FREE quedó de 53 s, sin beat y con un suplente que no era)
  const queda = out.filter((b) => !b.suplente || b.hasta - b.desde >= SUPLENTE_MIN_S);
  queda.porVoz = porVoz;
  queda.fijos = fijos;
  return queda;
}

// 🎭 EL GUION DE UNA BATALLA (22/11/2026; Dlx, viendo el short de siluetas: «hay que detectar quiénes realmente se están
// enfrentando y están rapeando, para que el bot sepa quién es quién… cuándo mover las siluetas o si es el público»).
// Una vez ubicada la batalla, cada voz de la llamada es una de tres cosas:
//   · un TURNO: uno de los MCs de esa batalla rapeando seguido (`TURNO_MIN_S` o más, con huecos de respirar de hasta
//     `TURNO_HUECO_S`). Es el foco: su silueta se mueve y su carta brilla;
//   · el RIVAL que contesta, se ríe o dice «uff» en el turno del otro: está en `voz` pero no es turno, así que no le roba
//     el foco al que rapea;
//   · alguien que NO pelea: si son ráfagas cortas (`REACCION_MAX_S` o menos) es el PÚBLICO reaccionando, y las ráfagas a
//     menos de `REACCION_JUNTAR_S` de la primera son una sola reacción, con cuántas personas fueron; si habla largo es el
//     presentador (`otros`), que no mueve a nadie.
// Todo en segundos desde el principio del clip de la batalla, con una décima.
export const TURNO_HUECO_S = 2.5;
export const TURNO_MIN_S = 6;
export const TURNO_LLENO = 0.4;
export const REACCION_MAX_S = 4;
export const REACCION_JUNTAR_S = 1.5;

const decima = (x) => Math.round(x * 10) / 10;

/** Los tramos `[ms, ms]` dentro de [desde, hasta] (segundos), pasados a segundos desde `desde`. */
function recortar(tramos, desde, hasta) {
  return (tramos || []).map(([a, b]) => [Math.max(a / 1000, desde), Math.min(b / 1000, hasta)])
    .filter(([a, b]) => b > a).map(([a, b]) => [a - desde, b - desde]);
}

/** Junta los tramos que están a `hueco` segundos o menos. Cada uno lleva cuánto tiene de voz de verdad (`[a, b, voz]`). */
function unir(tramos, hueco) {
  const out = [];
  for (const [a, b] of [...tramos].sort((x, y) => x[0] - y[0])) {
    const u = out[out.length - 1];
    if (u && a - u[1] <= hueco) { u[1] = Math.max(u[1], b); u[2] += b - a; } else out.push([a, b, b - a]);
  }
  return out;
}

/** Cuántos segundos de `tramos` (`[[a, z]]`, sin pisarse entre sí) caen adentro de `[a, z]`. */
function cubre(tramos, a, z) {
  let s = 0;
  for (const [x, y] of tramos || []) s += Math.max(0, Math.min(y, z) - Math.max(x, a));
  return s;
}

/** Los turnos posibles de una voz (`[[a, z]]` ya unida a 0,3 s): unida a `TURNO_HUECO_S`, `TURNO_MIN_S` o más y
 *  `TURNO_LLENO` o más llena. `[[a, z]]`. La usan `guion()`, `suplente()` y `detectados()`: la misma regla en los tres. */
export function turnosDe(voz) {
  return unir(voz || [], TURNO_HUECO_S).filter(([a, z, v]) => z - a >= TURNO_MIN_S && v / (z - a) >= TURNO_LLENO)
    .map(([a, z]) => [a, z]);
}

// 🔁 LA PALABRA VUELVE (06/12/2026; Dlx: «que el cambio de rapero se detecte bien, sin "el mismo rapero rapeando mucho
// tiempo"», P6). Hasta acá, si un turno arrancaba antes de que terminara el anterior, el anterior se cortaba ahí
// (`turnos[k-1].f = turnos[k].i`) y lo que seguía se perdía para siempre: en ACADEMIA DE RAP (05/12) el micrófono abierto de
// Kourier (470 s seguidos) era UN turno, y cada turno de Makmah adentro le cortaba el resto: 19 turnos contra 2 en un 4x4
// que se alterna. Medido en 212 batallas: 1.001 turnos cortados así, 1.380 s de rap sin dueño en 1v1.
// Ahora es una pila: el que arranca toma la palabra, y cuando termina, la palabra VUELVE al de abajo si todavía no terminó.
// Lo que vuelve es turno si dura `TURNO_MIN_S` y está `TURNO_LLENO` (lo mismo que cualquier turno). Si los dos se pisan
// y el de abajo termina antes —el cambio de turno de siempre, con el que sale todavía hablando—, el corte es el de antes:
// donde arranca el que entra. Y una INTERRUPCIÓN —un «turno» de menos de `INTERRUPCION_S`, a ráfagas (menos de
// `INTERRUPCION_LLENO`), adentro de otro lado que sigue rapeando denso (`SIGUE_LLENO`)— no le saca la palabra a nadie:
// es el rival contestando. Salvo que el de afuera sea un micrófono abierto: ahí su densidad no dice nada.
// Medido contra la letra en las 59 batallas del set (scratchpad G/turnos_letra.mjs, adentro del beat y con letra): sin
// turno 1.304 → 115 s (laxo) y 884 → 46 s (estricto); del lado equivocado 461 → 450 s y 13 → 13 s.
// Los turnos siguen saliendo de los paquetes: la voz por energía va aparte (`voz_e`)
export const INTERRUPCION_S = 15;
export const INTERRUPCION_LLENO = 0.7;
export const SIGUE_LLENO = 0.9;

/** Los turnos de una batalla, de la voz de cada lado (`[[[a, z]]]`, unida a 0,3 s, en una batalla de `dur` s): `[{lado, i, f}]`
 *  sin pisarse. */
export function armarTurnos(voz, dur = Infinity) {
  const cand = [];
  (voz || []).forEach((tr, lado) => { for (const [a, z] of turnosDe(tr)) cand.push({ lado, i: a, f: z }); });
  cand.sort((x, y) => x.i - y.i || y.f - x.f);
  const lleno = (lado, a, z) => cubre(voz[lado], a, z) / Math.max(1e-9, z - a);
  const corta = (T) => cand.some((O) => O !== T && O.lado !== T.lado && O.i <= T.i && O.f >= T.f
    && lleno(O.lado, T.i, T.f) >= SIGUE_LLENO && !esAbierto(voz[O.lado], dur));
  for (let k = cand.length - 1; k >= 0; k--) {
    const T = cand[k];
    if (T.f - T.i < INTERRUPCION_S && lleno(T.lado, T.i, T.f) < INTERRUPCION_LLENO && corta(T)) cand.splice(k, 1);
  }
  const out = [];
  const dejar = (e, hasta) => {
    const a = e.desde, z = Math.min(hasta, e.T.f);
    if (z - a <= 0) return;
    // lo que vuelve después de que otro tomó la palabra tiene que ser un turno por sí mismo; el principio, como siempre
    if (e.vuelve ? z - a >= TURNO_MIN_S && cubre(voz[e.T.lado], a, z) / (z - a) >= TURNO_LLENO : z - a >= 1) {
      out.push({ lado: e.T.lado, i: a, f: z });
    }
  };
  const pila = [];
  const hasta = (t) => {
    // los que terminan antes de `t`: el de arriba deja su tramo y la palabra baja al primero que siga hablando
    while (pila.length && pila[pila.length - 1].T.f <= t) {
      const e = pila.pop();
      dejar(e, e.T.f);
      while (pila.length && pila[pila.length - 1].T.f <= e.T.f) pila.pop();
      if (pila.length) Object.assign(pila[pila.length - 1], { desde: e.T.f, vuelve: true });
    }
  };
  for (const T of cand) {
    hasta(T.i);
    if (pila.length) dejar(pila[pila.length - 1], T.i);
    pila.push({ T, desde: T.i, vuelve: false });
  }
  hasta(Infinity);
  return out.sort((x, y) => x.i - y.i);
}

// 🎙️ EL MICRÓFONO ABIERTO, MARCADO (06/12/2026, P1). Discord manda paquetes mientras el micrófono transmite, y un micrófono
// abierto transmite ruido, eco o el beat por el parlante igual que si rapeara: en 18 de 59 batallas del set del 06/12 alguien
// de la batalla «hablaba» 60 s seguidos o más. Un lado cuya voz por paquetes tiene un tramo de más de `ABIERTO_TRAMO_S` o
// cubre más del `ABIERTO_PARTE` de la batalla va con `abierto: true`: el motor no tiene que creerle a esos paquetes
export const ABIERTO_TRAMO_S = 45;
export const ABIERTO_PARTE = 0.9;
const esAbierto = (voz, dur) => (voz || []).some(([a, z]) => z - a > ABIERTO_TRAMO_S)
  || (dur > 0 && (voz || []).reduce((s, [a, z]) => s + z - a, 0) / dur > ABIERTO_PARTE);

// 🎵 CUÁNDO SUENA EL BEAT (Dlx, 01/12/2026: «cuando empieza el beat, es ahí cuando la ronda empieza. Si no hay beat, ¿por
// qué grabar eso?»). La música la pone un bot (Jockie, Rythm…) y Discord sólo manda sus paquetes mientras suena, igual que
// con la voz: sus paquetes son el reloj del beat. Van aparte de `habla` (`Grabacion.musica`, que no ubica batallas) y entran
// al guion como `musica: [[a, z]]`: el motor deja de cada batalla sólo lo que se rapea con beat (`archivo_reels.tramos()`).
// Dos tramos a menos de `MUSICA_HUECO_S` son el mismo beat (un corte del bot al cambiar de pista)
export const MUSICA_HUECO_S = 2;

/** Los tramos donde suena algún bot de música adentro del clip `[desde, hasta]` (segundos del clip), o [] si no hubo. */
export function musicaDe(musica, desde, hasta) {
  if (!musica) return [];
  const todos = [...musica.values()].flatMap((tr) => recortar(tr, desde, hasta));
  return unir(todos, MUSICA_HUECO_S).filter(([a, z]) => z - a >= 1).map(([a, z]) => [decima(a), decima(z)]);
}

/** Cada lado de una batalla como `[[{id, n}]]`: de `personas` (todos los de la llave, en su orden) si las trae, con los
 *  ids de `lados` que falten; si no, de `lados`. */
function personasDe(b) {
  const lados = (b.lados || []).map((l) => (l || []).map(String));
  const ps = b.personas && b.personas.length === lados.length ? b.personas : null;
  return lados.map((ids, k) => {
    const out = ps ? (ps[k] || []).filter(Boolean).map((p) => ({ id: String(p.id || ''), n: p.n || '' })) : [];
    for (const id of ids) if (id && !out.some((p) => p.id === id)) out.push({ id, n: '' });
    return out;
  });
}

/**
 * Quién es quién en una batalla de `ubicarTodas()`: `{dur, lados: [{n, ids}], voz, turnos: [{lado, i, f}],
 * publico: [{t, n}], otros, musica}`. `habla` es el `Map(id → tramos)` de toda la grabación (sólo personas: los bots no
 * entran); `musica`, el de los bots (el beat, ver `musicaDe()`).
 */
export function guion(b, habla, musica = null) {
  const desde = b.desde, hasta = b.hasta;
  // 👥 cada lado, con TODOS los de la llave y en su orden (`id: ''` sin cuenta: ver `ubicarTodas()`); sin `personas`, los ids
  const lista = personasDe(b);
  const enBatalla = new Set(lista.flat().map((p) => p.id).filter(Boolean));
  // 👥 en un equipo, cada uno por separado: su voz, y en cada turno quién de la pareja habló más (el que brilla en el short)
  const vozDe = (id) => (id ? unir(recortar(habla.get(id), desde, hasta), 0.3).map(([a, z]) => [a, z]) : []);
  const personas = lista.map((ps) => ps.map((p) => ({ id: p.id, n: p.n, voz: vozDe(p.id) })));
  const voz = personas.map((ps) => unir(ps.flatMap((p) => p.voz), 0.3).map(([a, z]) => [a, z]));
  // los turnos de cada lado: si uno arranca adentro de otro, toma la palabra y después la devuelve (`armarTurnos()`)
  const turnos = armarTurnos(voz, hasta - desde);
  // los que no pelean: ráfagas cortas = público; largo = presentador
  const rafagas = [];
  const otros = [];
  for (const [id, tr] of habla) {
    if (enBatalla.has(String(id))) continue;
    for (const [a, z] of unir(recortar(tr, desde, hasta), 1.0)) {
      if (z - a <= REACCION_MAX_S) rafagas.push([a, id]);
      else otros.push([a, z]);
    }
  }
  rafagas.sort((x, y) => x[0] - y[0]);
  const publico = [];
  for (const [t, id] of rafagas) {
    const u = publico[publico.length - 1];
    if (u && t - u.t <= REACCION_JUNTAR_S) u.quien.add(id); else publico.push({ t, quien: new Set([id]) });
  }
  const dur = hasta - desde;
  return {
    v: 2, dur: decima(dur),
    // 🎙️ `abierto`: el micrófono de ese lado transmite casi todo el tiempo (ver `esAbierto`): sus paquetes no dicen quién rapea
    lados: personas.map((ps, k) => ({ n: (b.nombres || [])[k] || '', ids: ps.map((p) => p.id), ...(esAbierto(voz[k], dur) ? { abierto: true } : {}) })),
    personas: personas.map((ps) => ps.map((p) => ({ id: p.id, n: p.n, voz: p.voz.map(([a, z]) => [decima(a), decima(z)]),
      ...(p.id && esAbierto(p.voz, dur) ? { abierto: true } : {}) }))),
    voz: voz.map((tr) => tr.map(([a, z]) => [decima(a), decima(z)])),
    turnos: turnos.map((t) => {
      const ps = personas[t.lado] || [];
      let quien = 0, mejor = -1;
      ps.forEach((p, j) => { const c = cubre(p.voz, t.i, t.f); if (c > mejor) { mejor = c; quien = j; } });
      return { lado: t.lado, quien, i: decima(t.i), f: decima(t.f) };
    }),
    publico: publico.map((p) => ({ t: decima(p.t), n: p.quien.size })),
    otros: otros.sort((x, y) => x[0] - y[0]).map(([a, z]) => [decima(a), decima(z)]),
    ...(musica ? { musica: musicaDe(musica, desde, hasta) } : {}),
  };
}

/** Una línea para el log: quién tuvo cuántos turnos, cuántas reacciones y cuánto habló el presentador. */
export function resumenGuion(g) {
  const t = g.lados.map((l, k) => `${l.n || '?'} ${g.turnos.filter((x) => x.lado === k).length}`).join(' · ');
  const pres = Math.round(g.otros.reduce((s, [a, z]) => s + z - a, 0));
  const beat = Math.round((g.musica || []).reduce((s, [a, z]) => s + z - a, 0));
  return `turnos ${t} · ${g.publico.length} reacciones del público` + (pres ? ` · presentador ${pres} s` : '')
    + (g.musica ? ` · beat ${beat} s` : '');
}

/** «1:02:05» o «12:31». */
export function mmss(s) {
  const t = Math.max(0, Math.round(s));
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), x = t % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : String(m)) + ':' + String(x).padStart(2, '0');
}

/** El nombre del archivo de un clip: «cuartos-ana-vs-bea.ogg», sin tildes ni símbolos. */
export function nombreClip(b) {
  const slug = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return (slug(b.r) + '-' + (b.nombres || []).map(slug).filter(Boolean).join('-vs-')).slice(0, 90).replace(/-+$/, '') + '.ogg';
}

// 📛 DOS CLIPS CON EL MISMO NOMBRE (06/12/2026, P10). En DESGRACIAS EN TOKYO VOL 36 (04/12) la final estaba en dos llaves y
// las dos salieron como «final-eze-abyssus-provenza-yinn-vs-gus-zafeyn-mco-keider.ogg»: el motor bajó la segunda encima de
// la primera y la primera final no se escuchó nunca. El nombre que se repite en la misma entrega lleva «-2», «-3»…
/** Los nombres de los clips de `bs`, en su orden, sin repetirse. */
export function nombresClips(bs) {
  const usados = new Set();
  return (bs || []).map((b) => {
    const base = nombreClip(b);
    let n = base, k = 1;
    while (usados.has(n)) n = base.replace(/\.ogg$/, `-${++k}.ogg`);
    usados.add(n);
    return n;
  });
}

// 🕰️ LA HORA DE RELOJ DE CADA BATALLA (06/12/2026, P10). `desde`/`hasta` son segundos de la grabación, y después de una
// pausa (a ULAYA la sacan y vuelve, index.js `pausar()`) ya no son `inicio + desde`: lo de afuera no está en el audio. El
// motor busca el veredicto con esa cuenta (quienes.py) y caía hasta 20 min corrido. `cortes` = `[[ms de la grabación donde
// se cortó, ms que estuvo afuera]]`
/** El instante de reloj (ms) del segundo `s` de la grabación. */
export function relojDe(s, inicioMs, cortes = []) {
  const ms = s * 1000;
  let fuera = 0;
  for (const [en, d] of cortes || []) if (Number(en) < ms) fuera += Number(d) || 0;
  return Math.round(inicioMs + ms + fuera);
}

// 🏆 QUIÉN GANÓ, COMO LADO (06/12/2026; Dlx: «que estén TODOS los nombres», P3). `gano` es el texto de la llave y casi
// nunca usa los nombres de `nombres`: «Park-Ji Sung🇰🇷, abyssus 🇨🇦» es el lado «Oasis + Abyssus» (Park-Ji Sung es el
// nombre de Discord de la cuenta de Oasis), «Soul🇲🇽» es «Magic» (MAGIC SOUL LIL), «za🇺🇸» es Provenza (#31 | za). Cada
// parte (partido por «,», «+» o «&») se busca entre los nombres de la llave de cada lado y los nombres en la llamada de sus
// cuentas: igual entero o una palabra entera. Si una parte no cae en UN solo lado, no hay `gano_lados`: un ganador
// equivocado es peor que ninguno
const palabras = (s) => [...String(s || '').normalize('NFKD')].map((ch) => PEQUENAS[ch] || ch).join('').toLowerCase()
  .replace(/[̀-ͯ]/g, '').split(/[^a-z0-9]+/).filter(Boolean);
function calza(n, nombre) {
  if (!n || !nombre) return false;
  if (normVoz(nombre) === n) return true;
  const w = palabras(nombre);
  for (let i = 0; i < w.length; i++) {
    let s = '';
    for (let j = i; j < w.length && s.length < n.length; j++) { s += w[j]; if (s === n) return true; }
  }
  return false;
}

/** Los lados que ganaron (`[k]`, ordenados), de `b.gano`; `null` si no es claro. `voces`: `Map(id → [nombres en la llamada])`. */
export function ganoLados(b, voces = new Map()) {
  const texto = String((b && b.gano) || '').trim();
  if (!texto) return null;
  const lados = (b.nombres || []).map((nm, k) => {
    const ps = ((b.personas || [])[k] || []).filter(Boolean);
    return { nombres: String(nm || '').split(/\s*\+\s*/).concat(ps.map((p) => p.n || '')).filter(Boolean),
      ids: ps.map((p) => String(p.id || '')).filter(Boolean) };
  });
  const res = new Set();
  for (const parte of texto.split(/\s*[,+&]\s*/)) {
    if (!parte.trim()) continue;
    const men = /<@!?(\d{5,25})>/.exec(parte);
    const n = normVoz(parte);
    if (!men && n.length < 2) return null;
    const ks = lados.map((l, k) => ((men ? l.ids.includes(men[1])
      : l.nombres.some((x) => calza(n, x)) || l.ids.some((id) => (voces.get(id) || []).some((x) => calza(n, x)))) ? k : -1))
      .filter((k) => k >= 0);
    if (ks.length !== 1) return null;
    res.add(ks[0]);
  }
  return res.size ? [...res].sort((x, y) => x - y) : null;
}

// 🕵️ LOS QUE RAPEAN SIN ESTAR EN LA LLAVE (06/12/2026; Dlx: «son 4 raperos batallando pero en el título solamente son 2»,
// P3). La final de HEINEKEN FREE (05/12) dice «zafeyn vs Oasis» y es una rueda de CUATRO con beat: zafeyn → Oasis → Abyssus
// → Snow, cuatro vueltas. Quien tiene `DETECTADO_TURNOS` o más turnos encima del beat, en los huecos de los turnos de la
// llave (menos de `DETECTADO_PISADO` pisado), y no es fijo ni staff (el presentador habla encima del beat en casi todas)
// va en `detectados`, con el nombre que tenía en la llamada. NO entra en `nombres`: el motor decide
export const DETECTADO_TURNOS = 3;
export const DETECTADO_PISADO = 0.3;

/** `[{id, n, voz_s, turnos: [[a, z]]}]` de una batalla con su guion `g`; `excluir`: fijos y staff. */
export function detectados(b, g, habla, excluir = new Set(), voces = new Map()) {
  const mus = (g && g.musica) || [];
  if (!mus.length) return [];
  // ⚠️ los turnos de un lado con el micrófono abierto no pisan a nadie: sus paquetes no dicen quién rapea, y con la palabra
  // que vuelve (`armarTurnos()`) cubren justo los huecos. En el FFA del 01/12 el de MCO (406 s seguidos) tapaba a Six
  const llave = (g.turnos || []).filter((t) => !((g.lados || [])[t.lado] || {}).abierto).map((t) => [t.i, t.f]);
  const deEsta = new Set([...(b.ids || []), ...((b.personas || []).flat().map((p) => p && p.id))].filter(Boolean).map(String));
  const out = [];
  for (const [id, tr] of habla) {
    if (deEsta.has(String(id)) || excluir.has(id)) continue;
    const v = unir(recortar(tr, b.desde, b.hasta), 0.3).map(([a, z]) => [a, z]);
    const ts = turnosDe(v).filter(([a, z]) => cubre(mus, a, z) >= 0.5 * (z - a) && cubre(llave, a, z) < DETECTADO_PISADO * (z - a));
    if (ts.length < DETECTADO_TURNOS) continue;
    out.push({ id: String(id), n: (voces.get(String(id)) || [])[0] || '', voz_s: decima(v.reduce((s, [a, z]) => s + z - a, 0)),
      turnos: ts.map(([a, z]) => [decima(a), decima(z)]) });
  }
  return out.sort((x, y) => y.turnos.length - x.turnos.length || y.voz_s - x.voz_s);
}

// 🔇 EL RAPERO QUE NO SE OÍA (19/12/2026; Dlx: «llegó un rapero que no sé si no se le escuchó nada, porque el beat seguía y
// el cambio de turno le llegó perfecto al otro rival»). Desde que el clip se mezcla de las pistas de SUS MCs (clip.js, 12/12),
// quien rapea sin que se sepa su cuenta queda afuera de la mezcla: en su turno se oye el beat solo. En los filtros de
// FLB del 14/12 «ihan» de la llave era «Iahn 🇲🇽» de la llamada (dos letras cambiadas) y «Number VE» se llama 𝒩ᵤₘ𝒷ₑᵣ: sus
// turnos salieron mudos en un reel publicado. Del 13 al 19/12, 14 de 128 batallas tenían a alguien así. `detectados()` no
// alcanzaba: pide tres turnos, sólo lo anota, y no lo mete en el audio. Ahora, quien tiene un TURNO DE VERDAD en un hueco:
//   · `LIBRE_MIN_S`–`LIBRE_MAX_S` de voz seguida, con el beat sonando, casi sin pisar a los MCs (`LIBRE_PISADO`) y pegado a un
//     turno de ellos (`LIBRE_PEGADO_S`): el que espera su turno entra ahí. El público y el presentador hablan en cualquier lado
//   · y no está hablando siempre (`LIBRE_PARTE`): un micrófono abierto «llena» todos los huecos
// Si la llave tiene un lado que no habló, es ése: por el nombre (`nombreCerca()`) o porque hay un solo lado y una sola persona
// así. Su cuenta entra en la batalla y sale con su nombre, su turno y su voz. Si no se sabe de qué lado es, va como
// `invitados` ({id, n, turnos}): clip.js mezcla su voz sólo en esos turnos. `LADOS_LIBRES=0` en Railway lo apaga
const LADOS_LIBRES = process.env.LADOS_LIBRES !== '0';
export const LIBRE_MIN_S = 6;
export const LIBRE_MAX_S = 75;
export const LIBRE_PISADO = 0.25;
export const LIBRE_PEGADO_S = 3;
export const LIBRE_PARTE = 0.6;

/** ¿Dos nombres son el mismo, escrito de otra manera? Lo de `completarIds()`, más dos letras cambiadas de lugar («ihan» e
 *  «Iahn»), el número del final («tho 2»),
 *  los números que son letras («Than1el») y uno adentro del otro desde 4 letras («tavo» en «Gustavoquintanaprime»). Sólo se
 *  usa entre quienes rapearon en el hueco de ESA batalla: ahí adivinar es barato, en toda la llamada no. */
export function nombreCerca(a, b) {
  const limpio = (n) => normVoz(n).replace(/(?<=[a-z]{2})\d{1,2}$/, '').replace(/[0134]/g, (c) => ({ 0: 'o', 1: 'i', 3: 'e', 4: 'a' })[c]);
  const x = limpio(a), y = limpio(b);
  if (x.length < 2 || y.length < 2) return false;
  if (x === y || casiIgual(x, y) || parecido(x, y)) return true;
  if (x.length >= 4 && x.length === y.length && [...x].sort().join('') === [...y].sort().join('')) return true;
  const [c, l] = x.length <= y.length ? [x, y] : [y, x];
  return c.length >= 4 && l.includes(c);
}

/** Los turnos de quien no es de la batalla en los huecos de los que sí: `Map(id → [[a, z]])`, en segundos del clip. */
export function turnosLibres(b, g, habla, excluir = new Set()) {
  const mus = unir((g && g.musica) || [], 1.5), dur = b.hasta - b.desde;
  const abiertos = new Set((g.lados || []).flatMap((l, k) => (l.abierto ? [k] : [])));
  // (un lado con el micrófono abierto no dice dónde rapea: sus turnos no cuentan ni para pisar ni para pegar)
  const suyos = unir((g.turnos || []).filter((t) => !abiertos.has(t.lado)).map((t) => [t.i, t.f]), 0.5);
  const out = new Map();
  if (!mus.length || !suyos.length) return out;
  const deEsta = new Set((g.personas || []).flat().map((p) => p.id).filter(Boolean).map(String));
  for (const [id, tr] of habla) {
    if (deEsta.has(String(id)) || excluir.has(String(id))) continue;
    const v = unir(recortar(tr, b.desde, b.hasta), 0.6);
    if (v.reduce((s, [a, z]) => s + z - a, 0) > LIBRE_PARTE * dur) continue;
    const ts = v.filter(([a, z]) => z - a >= LIBRE_MIN_S && z - a <= LIBRE_MAX_S && cubre(mus, a, z) >= 0.9 * (z - a)
      && cubre(suyos, a, z) <= LIBRE_PISADO * (z - a)
      && suyos.some(([x, y]) => Math.abs(a - y) <= LIBRE_PEGADO_S || Math.abs(x - z) <= LIBRE_PEGADO_S)).map(([a, z]) => [a, z]);
    if (ts.length) out.set(String(id), ts);
  }
  return out;
}

/**
 * Le da a cada lado que no habló la persona de la llamada que rapeó en su lugar, y deja en `b.invitados` a los que rapearon
 * en un hueco sin que se sepa de qué lado son. Cambia `b` (`lados`, `ids`, `personas`, `notas`) y devuelve si cambió algún
 * lado (el guion hay que rehacerlo). `fijos`: el presentador y el staff, que hablan en los huecos de todas las batallas: sólo
 * pueden ser un lado si se llaman como él.
 */
export function asignarVacios(b, g, habla, fijos = new Set(), voces = new Map()) {
  const libres = turnosLibres(b, g, habla);
  if (!libres.size) return false;
  const nombres = (id) => voces.get(String(id)) || [];
  const callado = (p, k) => !p.id || !(((g.personas[k] || []).find((q) => q.id === p.id) || {}).voz || []).length;
  const vacios = [];
  (b.personas || []).forEach((ps, k) => (ps || []).forEach((p, j) => { if (p && !p.suplente && callado(p, k)) vacios.push({ k, j, p }); }));
  let cambio = false;
  const dar = (v, id, porque) => {
    const n = nombres(id)[0] || 'alguien de la llamada';
    if (v.p.id) { v.p.id_llave = v.p.id_llave || v.p.id; b.lados[v.k] = (b.lados[v.k] || []).filter((x) => x !== v.p.id); }
    v.p.id = id;
    (b.lados[v.k] = b.lados[v.k] || []).push(id);
    b.ids = b.lados.flat();
    (b.notas = b.notas || []).push(`${v.p.n || 'el lado ' + (v.k + 1)} es ${n} de la llamada, ${porque}`);
    libres.delete(id);
    vacios.splice(vacios.indexOf(v), 1);
    cambio = true;
  };
  for (const v of [...vacios]) {
    const c = [...libres.keys()].filter((id) => nombres(id).some((n) => nombreCerca(v.p.n, n)));
    if (c.length === 1 && vacios.filter((w) => nombres(c[0]).some((n) => nombreCerca(w.p.n, n))).length === 1) dar(v, c[0], 'por el nombre y su turno');
  }
  const quedan = [...libres.keys()].filter((id) => !fijos.has(id));
  // (y un lado de una persona: en un equipo, el que no habló puede no haber entrado)
  if (vacios.length === 1 && quedan.length === 1 && (b.personas[vacios[0].k] || []).length === 1) dar(vacios[0], quedan[0], 'el único que rapeó en su turno');
  // un solo turno en una batalla donde todos los lados hablaron es casi siempre alguien comentando entre rondas: no entra
  const inv = [...libres].filter(([id, ts]) => !fijos.has(id) && (ts.length >= 2 || vacios.length));
  if (inv.length) {
    b.invitados = inv.map(([id, ts]) => ({ id, n: nombres(id)[0] || '', turnos: ts.map(([a, z]) => [decima(a), decima(z)]) }));
  } else delete b.invitados;
  return cambio;
}

// 🔊 LA VOZ POR ENERGÍA (06/12/2026; Dlx: «que el bot detecte bien quién está rapeando», P1). «Habla» era «llegan
// paquetes», y un micrófono abierto con ruido o el beat por el parlante manda paquetes igual que alguien rapeando. Al
// entregar, cada pista de la batalla se decodifica en su ventana (clip.js) y da su RMS cada `ENERGIA_PASO_S`; con eso:
//   · piso de esa pista = el p10 de los cuadros con paquetes; su voz = el p90
//   · voz es lo que pasa max(piso + `ENERGIA_SOBRE_PISO_DB`, voz − `ENERGIA_BAJO_VOZ_DB`) y `ENERGIA_MIN_DB`
// Relativo a cada pista (un MC bajito no se borra) y con el piso de ESA pista (el ruido de un micrófono abierto no pasa).
// Los dos números salen de medir con pistas sintéticas (prueba.js): con +10/−18, ruido a −45 dB todo el tiempo y rap a
// −20 dB de 60 a 120 s da voz sólo de 60 a 120, y un MC a −38 dB con piso de −60 sigue entero. Va APARTE de `voz`
// (`voz_e`): el motor lo prefiere cuando está, y así se comparan las dos antes de pasar los turnos a energía
export const ENERGIA_PASO_S = 0.05;
export const ENERGIA_SOBRE_PISO_DB = 10;
export const ENERGIA_BAJO_VOZ_DB = 18;
export const ENERGIA_MIN_DB = -60;
//: un tramo de voz más corto que esto (un golpe suelto) no cuenta
export const ENERGIA_TRAMO_MIN_S = 0.15;

/** La voz por energía de una pista: `rms` (dB cada `paso`, desde el principio del clip) y `paquetes` (`[[a, z]]` en
 *  segundos del clip). `{tramos: [[a, z]], piso, voz, umbral, s}`. */
export function vozEnergia(rms, paquetes, paso = ENERGIA_PASO_S) {
  const n = (rms && rms.length) || 0;
  const vals = [];
  for (const [a, z] of paquetes || []) {
    for (let j = Math.max(0, Math.floor(a / paso)); j < Math.min(n, Math.ceil(z / paso)); j++) if (Number.isFinite(rms[j])) vals.push(rms[j]);
  }
  if (vals.length < 20) return { tramos: [], piso: null, voz: null, umbral: null, s: 0 };
  vals.sort((x, y) => x - y);
  const q = (p) => vals[Math.min(vals.length - 1, Math.floor(p * vals.length))];
  const piso = q(0.1), voz = q(0.9);
  const umbral = Math.max(piso + ENERGIA_SOBRE_PISO_DB, voz - ENERGIA_BAJO_VOZ_DB, ENERGIA_MIN_DB);
  // ⚠️ los cuadros se miran todos, no sólo los que tienen paquetes: el relleno de silencio decodifica a cero y nunca pasa,
  // y la pista y `habla` pueden diferir en un paquete (`PistaOpus` escribe cada ráfaga seguida)
  const act = [];
  for (let j = 0; j < n; j++) if (rms[j] >= umbral) act.push([j * paso, (j + 1) * paso]);
  const tramos = unir(act, 0.3).filter(([a, z]) => z - a >= ENERGIA_TRAMO_MIN_S).map(([a, z]) => [decima(a), decima(z)]);
  return { tramos, piso: decima(piso), voz: decima(voz), umbral: decima(umbral),
    s: decima(tramos.reduce((s, [a, z]) => s + z - a, 0)) };
}

/** Le agrega al guion `g` la voz por energía (`porId`: `Map(id → [[a, z]])`): `voz_e` por lado y por persona. */
export function conEnergia(g, porId) {
  if (!g || !porId || !porId.size) return g;
  let alguno = false;
  for (const ps of g.personas || []) for (const p of ps) if (p.id && porId.has(p.id)) { p.voz_e = porId.get(p.id); alguno = true; }
  if (alguno) {
    g.voz_e = (g.personas || []).map((ps) => unir(ps.flatMap((p) => p.voz_e || []), 0.3).map(([a, z]) => [decima(a), decima(z)]));
  }
  return g;
}

// 🧰 LO MISMO PARA ULAYA Y PARA REARMAR (06/12/2026, P10). index.js (`entregarBatallas()`) y bot/rearmar_batallas.mjs
// armaban el batallas.json cada uno a su manera, y el rearmado perdía la música, `personas`, `nota` y `anclada`. Ahora
// los dos pasan por acá: las cuentas calladas sueltas (`soltarCallados()`), los nombres de la llamada (`completarIds()`),
// la ubicación (`ubicarTodas()`), el guion, quién ganó, los detectados, los nombres de los clips y las notas. El audio de
// cada batalla (clip.js) lo pone index.js después, porque sólo ULAYA tiene las pistas
/**
 * `{bs, faltan, completos, soltados, fijos}` con todo lo que va al batallas.json menos el audio. `voces`: `Map(id →
 * [nombres en la llamada])`; `staff`: los organizadores; `aSeg(ms de reloj)` → segundo de la grabación; `reloj(s)` → ms
 * de reloj del segundo `s` (ver `relojDe()`).
 */
export function armarBatallas({ llaves, habla, musica = null, seg, aSeg = null, voces = new Map(), staff = new Set(), reloj = null }) {
  const soltados = soltarCallados(llaves, habla);
  const completos = completarIds(llaves, voces);
  const bs = ubicarTodas(llaves, habla, seg, aSeg, { musica, staff });
  const nombreDe = (id) => (voces.get(String(id)) || [])[0] || '';
  for (const b of bs) {
    b.notas = [];
    // 🔁 el suplente, con el nombre que tenía en la llamada
    if (b.suplente) {
      const n = nombreDe(b.suplente.id) || 'alguien de la llamada';
      const p = (b.personas[b.suplente.lado] || [])[0];
      if (p) p.n = n;
      b.notas.push(`entró ${n} por ${b.nombres[b.suplente.lado] || 'el de la llave'}`);
    }
    // 🔇 la cuenta de la llave que no habló y quién de la llamada se llama así (`soltarCallados()`)
    for (const ps of b.personas) for (const p of ps) {
      if (!p.id_llave) continue;
      b.notas.push(p.id ? `la cuenta de ${p.n} en la llave no habló: es ${nombreDe(p.id) || 'otra cuenta'} de la llamada, por el nombre`
        : `la cuenta de ${p.n} en la llave no habló en la grabación`);
    }
    if (reloj) b.reloj = [reloj(b.desde), reloj(b.hasta)];
  }
  const faltan = sinUbicar(llaves, bs, habla);
  // 🎤 los fijos del evento (presentador, jurado): por los minutos de la grabación y por las batallas ya ubicadas. ⚠️ NO por
  // las anclas (`bs.fijos`, lo que usa el suplente): sus ventanas duran 15 min y en un evento apretado se pisan, así que en
  // HEINEKEN FREE salían «fijos» Snow, Oasis, tadeo y Crk, que son MCs
  const fijos = new Set([...fijosDe([], habla, seg), ...fijosEnBatallas(bs, habla)]);
  const excluir = new Set([...fijos, ...staff]);
  for (const b of bs) {
    try { b.guion = guion(b, habla, musica); } catch (e) { b.guion = null; b.guionError = String(e.message || e).slice(0, 100); }
    // 🔇 quién rapeó en el lugar de un lado sin cuenta (`asignarVacios()`); si falla, la batalla queda como estaba
    if (LADOS_LIBRES && b.guion) {
      try { if (asignarVacios(b, b.guion, habla, excluir, voces)) b.guion = guion(b, habla, musica); } catch (e) { b.guionError = 'lados libres: ' + String(e.message || e).slice(0, 80); }
    }
    const gl = ganoLados(b, voces);
    if (gl) b.gano_lados = gl;
    const det = b.guion ? detectados(b, b.guion, habla, excluir, voces) : [];
    if (det.length) {
      b.detectados = det;
      b.notas.push(`rapean sin estar en la llave: ${det.map((d) => d.n || d.id).join(', ')}`);
    }
  }
  nombresClips(bs).forEach((n, i) => { bs[i].clip = n; });
  return { bs, faltan, completos, soltados, fijos };
}

/** La fila de una batalla en el batallas.json (la misma en ULAYA y en el rearmado). */
export function filaBatalla(b) {
  const nota = [...(b.notas || []), ...(b.notaAudio ? [b.notaAudio] : [])].join(' · ');
  return {
    clip: (b.corta || b.sinAudio) ? null : (b.clip || nombreClip(b)), r: b.r, llave: b.llave, evento: b.evento,
    nombres: b.nombres, gano: b.gano, ...(b.gano_lados ? { gano_lados: b.gano_lados } : {}),
    desde: decima(b.desde), hasta: decima(b.hasta), ...(b.reloj ? { reloj: b.reloj } : {}),
    guion: b.guion || null, personas: b.personas,
    ...(b.detectados ? { detectados: b.detectados } : {}), ...(b.invitados ? { invitados: b.invitados } : {}),
    ...(b.pistas ? { pistas: b.pistas } : {}), ...(b.niveles ? { niveles: b.niveles } : {}),
    ...(b.mezcla ? { mezcla: b.mezcla } : {}), ...(b.mezcla_por ? { mezcla_por: b.mezcla_por } : {}),
    ...(nota ? { nota } : {}), ...(b.anclada ? { anclada: true } : {}),
  };
}
