// ⚖️ EL JURADO, LA MITAD DEL GRABADOR (13/12/2026). Dlx: *«ese sistema de puntaje que sea en vivo batalla por batalla, o sea
// el bot da su opinión de quién gana, una breve explicación de por qué, y 3 botones»*, y eligió *«antes del resultado, pero
// esto habiendo acabado todas las rondas»*. Acá se decide QUIÉN y CUÁNDO; el mensaje, los botones y la espera del «✅ pasa»
// son del Worker (`/avisos/jurado`, bot/). El punto de encuentro es el cuerpo del POST (ver `cuerpo()`).
//
// 📣 CON QUÉ JUZGA: «REACCIÓN DE LA LLAMADA». Medido en 28 batallas con ganador conocido: contar, por cada turno de rap,
// cuántas PERSONAS de la llamada reaccionan (ráfagas de voz cortas de quien NO compite, CON el host) acertó 66 %; todo lo
// que mira la letra (rimas, remates, respuestas) dio 28–44 %, peor que una moneda. Por eso no transcribe ni usa IA: cuesta
// microsegundos de CPU, 0 neuronas y 0 memoria extra (Railway, 1 GB).
//   · una persona cuenta UNA vez por racimo (las de `PICO_ANTES_S`..`PICO_DESPUES_S` alrededor del primero), no una vez
//     por «uff»: tres «uff» del mismo amigo no son tres personas (la regla de `sala.py` del motor)
//   · ráfaga = voz de `REACCION_MAX_S` o menos (unida a `JUNTAR_RAFAGA_S`), la misma regla de `guion()` de batallas.js
//   · cuenta si cae ADENTRO de un turno (lejos de los bordes `BORDE_S`, donde el host da la entrada o cuenta el tiempo),
//     para el turno que la contiene o el que acaba de terminar (`TRAS_TURNO_S`)
//   · los que compiten NO cuentan (ni el que rapea ni su rival), y el que pone el beat tampoco: es un bot (va a `musica`)
//   · sin ninguna reacción no hay opinión que mandar (sin dato no hay pieza): esa batalla no sale
// Reproducido en vivo sobre 59 batallas grabadas (jurado_prueba.js con el set de 6 eventos): acierta 22 de 35 con ganador
// conocido (63 %); contando también al rival, 24 de 36 (67 %). `CON_RIVAL` queda en `false` porque es lo que se eligió.
//
// ⏱️ CUÁNDO: la batalla parece terminada → 'pre'; vuelve el rap → 'anula'; confirmado → 'fin'. Medido en 32 batallas: el
// organizador dice «pasa X» en la llamada a los 13 s (mediana) del último verso, y a eso no se le gana sin disparar a mitad
// de batalla. Al «✅ pasa» del chat sí: lo publica nuestro Worker, y con la 'pre' lo retiene hasta 90 s.
//   · QUÉ BATALLA: la de la llave (`/avisos/batallas`, cada `LLAVES_CADA_S`) sin ganador con TODOS sus lados rapeando
//     desde la última terminada (`rapea()`: la regla de las pistas en vivo, no una charla). Dos así a la vez: ninguna
//   · 🎵 CON BEAT, EL RAP ES LO DICHO ENCIMA DEL BEAT. El beat se corta en el último verso (−1 s de mediana) y lo que se
//     habla después —«gracias», el veredicto— no es rap: sin ese filtro la 'pre' de 59 batallas grabadas llegaba hasta
//     5 min tarde, porque los lados seguían «turnándose» al charlar. Sin beat en la batalla, toda la voz
//   · 'pre': cada lado rapeó al menos un turno y, después del último verso, el beat se paró `PRE_BEAT_S` o los lados
//     llevan `PRE_CALLADOS_S` callados. No se publica: el Worker empieza a retener su «✅ pasa» de esa batalla
//   · 'anula': hubo rap de algún lado después del verso con el que se congeló la 'pre' (una réplica, la ronda que sigue).
//     La 'pre' siguiente espera `ESPERA_ANULA_S` por cada anulada (un micrófono que va y viene no es una ráfaga de envíos)
//   · 'fin': `FIN_CALLADOS_S` sin rap de los lados ni beat, o rapea alguien de OTRA batalla de la llave, o el organizador
//     ya marcó quién pasa. El Worker publica ya
//   ⚠️ `FIN_CALLADOS_S` ES 45 Y NO 30. Con 30 s, en las 59 batallas grabadas del set de 6 eventos (05/12) dos 'fin'
//     salían a mitad de batalla —una pausa de 35 s entre rondas, otra de 30— y eso es publicar antes de que termine, lo
//     único que Dlx pidió que no pase. Con 45, ninguna (y 0 de 32 en lo medido antes). Cuesta poco: si el organizador
//     marca antes, el Worker publica con la 'pre' viva y no espera al 'fin'
//   ⚠️ Sin tope de tiempo a propósito: entre rondas el beat se para hasta 3 min (medido) y un tope publicaba a mitad de
//     batalla. Si nunca se confirma, el Worker igual publica cuando el organizador marca el resultado (la 'pre' vive)
//   🎙️ Un lado con el MICRÓFONO ABIERTO (`abiertoEn()`) no dice cuándo termina: los silencios se miden con los otros; si
//     todos lo tienen abierto, sólo con el beat y el doble de tiempo
//
// 🙈 LA OPINIÓN NO «OYE» EL VEREDICTO: se calcula sólo con lo que pasó hasta el último verso (+`CORTE_TRAS_VERSO_S`). El
// «pasa X» del host llega después y no entra. Si vuelve el rap, se descarta y se rehace con el verso nuevo.
//
// 🧯 UN ERROR ACÁ NUNCA TUMBA LA GRABACIÓN: todo va adentro de try/catch, no toca las pistas ni `habla` (sólo las lee), y
// `JURADO=0` en Railway lo apaga. 🔒 Los ids van al Worker y a ningún otro lado: el log dice cuántos, nunca quién.
import { armarTurnos, completarIds, turnosDe, rapeaVentana, REACCION_MAX_S, MUSICA_HUECO_S, ABIERTO_TRAMO_S, ABIERTO_PARTE } from './batallas.js';

//: cada cuánto se mira cada grabación (es barato: los tramos de unas 20 personas en los últimos minutos)
export const TICK_S = 2;
//: cada cuánto se le piden al Worker las batallas de la llave (`/avisos/batallas`, lo cachea 10 min de su lado)
export const LLAVES_CADA_S = 60;
//: 'pre': silencio de los lados (sin turnos de rap) o beat parado, después del último verso
export const PRE_CALLADOS_S = 10;
export const PRE_BEAT_S = 5;
//: con el beat parado, igual tiene que haber terminado el verso (que nadie esté a mitad de un turno)
export const PRE_BEAT_CALLADOS_S = 3;
//: 'fin': silencio de los lados Y del beat
export const FIN_CALLADOS_S = 45;
//: después de cada 'anula', la 'pre' siguiente espera esto por cada anulada, como mucho `ESPERA_ANULA_MAX_S`
export const ESPERA_ANULA_S = 15;
export const ESPERA_ANULA_MAX_S = 60;
//: rap «nuevo» = un verso que termina esto después del congelado (los turnos se miden de a décimas)
export const VUELVE_S = 1;
//: una batalla no dura más que esto (la más larga medida, 854 s): hacia atrás no se mira más
export const VENTANA_MAX_S = 20 * 60;
//: el que abre rapea un turno largo antes de que el otro hable (`VECINDAD_S` de batallas.js, con aire)
export const VECINDAD_S = 90;
//: para elegir una batalla, alguno de sus lados tiene que haber rapeado hace menos que esto (no una que ya pasó)
export const RECIENTE_S = 60;
//: una batalla elegida que no llega a la 'pre' en tanto tiempo se suelta (era otra cosa)
export const SOLTAR_S = 25 * 60;
//: las reacciones (los números de sala.py del motor, los que dieron el 66 %)
export const BORDE_S = 2.0;
export const JUNTAR_RAFAGA_S = 1.0;
export const RACIMO_S = 3.0;
export const PICO_ANTES_S = 0.5;
export const PICO_DESPUES_S = 2.5;
export const TRAS_TURNO_S = 3.0;
export const CORTE_TRAS_VERSO_S = 0.5;
//: el rival que dice «uff» en el turno del otro: NO cuenta (Dlx eligió «sin los que compiten»). Se deja la puerta para
//: medirlo: con `true` cuenta como una persona más, salvo que su micrófono esté abierto (sus paquetes no dicen nada)
export const CON_RIVAL = false;
export const RAFAGA_RIVAL_S = 4.0;
export const ABIERTO_RIVAL = 0.6;
//: «me inclino claro»: el elegido tiene 1,5 veces o más que el segundo (`conf` ≥ 0,6). Lo dice el Worker; acá va el número
export const CLARO = 0.6;
//: un envío que falla se reintenta, como mucho
export const REINTENTOS = 3;

const decima = (x) => Math.round(x * 10) / 10;
const esId = (x) => /^\d{5,25}$/.test(String(x || ''));

/** Los tramos (ms) de `tr` que tocan `[desdeMs, hastaMs]`, recortados y en segundos desde `desdeMs`. Mira desde el final
 *  (los tramos de `Habla` van en orden), así que no recorre la noche entera. */
export function tramosEn(tr, desdeMs, hastaMs) {
  const out = [];
  for (let i = (tr || []).length - 1; i >= 0; i--) {
    const [a, b] = tr[i];
    if (b <= desdeMs) break;
    if (a < hastaMs) out.push([(Math.max(a, desdeMs) - desdeMs) / 1000, (Math.min(b, hastaMs) - desdeMs) / 1000]);
  }
  return out.reverse();
}

/** Junta los tramos a `hueco` s o menos: `[[a, z, voz]]`. */
function unir(tramos, hueco) {
  const out = [];
  for (const [a, b] of [...tramos].sort((x, y) => x[0] - y[0])) {
    const u = out[out.length - 1];
    if (u && a - u[1] <= hueco) { u[1] = Math.max(u[1], b); u[2] += b - a; } else out.push([a, b, b - a]);
  }
  return out;
}

/** ¿Micrófono abierto? Un tramo de más de `ABIERTO_TRAMO_S` o más del `ABIERTO_PARTE` de la ventana (como `esAbierto`). */
export const abiertoEn = (voz, dur) => (voz || []).some(([a, z]) => z - a > ABIERTO_TRAMO_S)
  || (dur > 60 && (voz || []).reduce((s, [a, z]) => s + z - a, 0) / dur > ABIERTO_PARTE);

const cubre = (tramos, a, z) => (tramos || []).reduce((s, [x, y]) => s + Math.max(0, Math.min(y, z) - Math.max(x, a)), 0);

/** El beat (los bots de música) en `[desdeMs, hastaMs]`: tramos en ms, unidos a `MUSICA_HUECO_S`. Vacío si no sonó. */
export function beatEn(musica, desdeMs, hastaMs) {
  const todos = [];
  for (const tr of (musica && musica.values ? musica.values() : [])) {
    for (const [a, z] of tramosEn(tr, desdeMs, hastaMs)) todos.push([desdeMs + a * 1000, desdeMs + z * 1000]);
  }
  return unir(todos.map(([a, z]) => [a / 1000, z / 1000]), MUSICA_HUECO_S).map(([a, z]) => [a * 1000, z * 1000]);
}

/** Lo de `tramos` (ms) que cae adentro de `beat` (ms, ordenados y sin pisarse). */
export function conBeat(tramos, beat) {
  const out = [];
  let j = 0;
  for (const [a, z] of tramos || []) {
    while (j < beat.length && beat[j][1] <= a) j++;
    for (let k = j; k < beat.length && beat[k][0] < z; k++) {
      const x = Math.max(a, beat[k][0]), y = Math.min(z, beat[k][1]);
      if (y > x) out.push([x, y]);
    }
  }
  return out;
}

/**
 * 🎵 La voz de un lado (todos sus ids juntos) en `[desdeMs, hastaMs]`, en ms y unida a 0,3 s como en `guion()`. Con
 * `beat` (si en esa ventana sonó un bot de música), sólo lo que se dijo ENCIMA del beat: el beat se corta en el último
 * verso (medido: −1 s de mediana) y lo que se habla después —«gracias», «buena batalla», el veredicto— no es rap.
 * Sin beat en la ventana, toda la voz.
 */
export function vozMs(ids, habla, desdeMs, hastaMs, beat = null) {
  const todos = [];
  for (const id of ids || []) for (const [a, z] of tramosEn(habla.get(String(id)), desdeMs, hastaMs)) todos.push([a, z]);
  const v = unir(todos, 0.3).map(([a, z]) => [desdeMs + a * 1000, desdeMs + z * 1000]);
  return beat && beat.length ? conBeat(v, beat) : v;
}

/** Lo mismo en segundos desde `desdeMs` (lo que usan `armarTurnos()` y `turnosDe()`). */
export function vozLado(ids, habla, desdeMs, hastaMs, beat = null) {
  return vozMs(ids, habla, desdeMs, hastaMs, beat).map(([a, z]) => [(a - desdeMs) / 1000, (z - desdeMs) / 1000]);
}

/** ¿RAPEA? `RAP_S` de voz en `RAP_VENTANA_S` (o un turno denso), la regla de `rapeaVentana()` de las pistas en vivo: una
 *  charla corta de a ratos; un turno de rap no. Con beat, sólo lo dicho encima del beat. */
export function rapea(ids, habla, desdeMs, hastaMs, beat = null) {
  return rapeaVentana(vozMs(ids, habla, desdeMs, hastaMs, beat), desdeMs, hastaMs) > 0;
}

/**
 * ⚖️ LA OPINIÓN de una batalla: `lados` = `[[ids]]`, `habla` = `Map(id → tramos ms)` (sólo personas), y lo que pasó en
 * `[desdeMs, hastaMs]`. Devuelve `{elige, conf, por, turnos, rap, R, lista}` (R = fin del último verso, s desde `desdeMs`)
 * o `null` si algún lado no tiene ni un turno. Las reacciones se cuentan sólo hasta `R + CORTE_TRAS_VERSO_S`. Con
 * `op.beat` (tramos ms del beat), los turnos son lo rapeado encima del beat (ver `vozMs()`).
 */
export function opinar(lados, habla, desdeMs, hastaMs, op = {}) {
  const conRival = op.rival ?? CON_RIVAL;
  const dur = (hastaMs - desdeMs) / 1000;
  const voz = lados.map((ids) => vozLado(ids, habla, desdeMs, hastaMs, op.beat || null));
  const lista = armarTurnos(voz, dur).filter((t) => t.f - t.i > 0);
  const turnos = lados.map((_, k) => lista.filter((t) => t.lado === k).length);
  if (!lista.length || turnos.some((n) => !n)) return null;
  const R = Math.max(...lista.map((t) => t.f));
  const corte = R + CORTE_TRAS_VERSO_S;
  const compiten = new Set(lados.flat().map(String));
  // 📣 las reacciones: [t, quién] de los que no compiten (y, si se pide, del rival)
  const ev = [];
  for (const [id, tr] of habla) {
    if (compiten.has(String(id))) continue;
    for (const [a, z] of unir(tramosEn(tr, desdeMs, desdeMs + corte * 1000), JUNTAR_RAFAGA_S)) {
      if (z - a <= REACCION_MAX_S) ev.push([a, String(id)]);
    }
  }
  if (conRival) {
    voz.forEach((tr, k) => {
      const ajenos = lista.filter((t) => t.lado !== k);
      const total = ajenos.reduce((s, t) => s + t.f - t.i, 0);
      if (total >= 20 && ajenos.reduce((s, t) => s + cubre(tr, t.i, t.f), 0) / total >= ABIERTO_RIVAL) return;
      for (const [a, z] of unir(tr, 0.6)) {
        if (z - a <= RAFAGA_RIVAL_S && a < corte && ajenos.some((t) => t.i + BORDE_S <= a && a < t.f - BORDE_S)) ev.push([a, 'lado' + k]);
      }
    });
  }
  const adentro = (t) => lista.some((x) => x.i + BORDE_S <= t && t < x.f - BORDE_S);
  const reacs = ev.filter(([t]) => t < corte && adentro(t)).sort((x, y) => x[0] - y[0]);
  const por = lados.map(() => 0);
  for (const T of lista) {
    const propio = 'lado' + T.lado;
    let ult = -1e9;
    for (const [u, q] of reacs) {
      if (u < T.i || u >= T.f + TRAS_TURNO_S || q === propio) continue;
      if (u - ult > RACIMO_S) {
        const gente = new Set(reacs.filter(([x, w]) => w !== propio && u - PICO_ANTES_S <= x && x < u + PICO_DESPUES_S).map(([, w]) => w));
        por[T.lado] += gente.size;
      }
      ult = u;
    }
  }
  const rap = lados.map((_, k) => decima(lista.filter((t) => t.lado === k).reduce((s, t) => s + t.f - t.i, 0)));
  // el elegido: más reacciones; empatados, el que más rapeó (61 % medido, lo segundo mejor sin letra)
  let elige = 0;
  for (let k = 1; k < lados.length; k++) if (por[k] > por[elige] || (por[k] === por[elige] && rap[k] > rap[elige])) elige = k;
  const segundo = Math.max(0, ...por.filter((_, k) => k !== elige));
  const conf = por[elige] + segundo > 0 ? Math.round((por[elige] / (por[elige] + segundo)) * 1000) / 1000 : 0;
  return { elige, conf, por, turnos, rap, R: decima(R), lista };
}

/** Las batallas de lo que contesta `/avisos/batallas` (`{llaves: [{id, rondas: [{r, b: [{gano, lados}]}]}]}`), planas:
 *  `[{clave, llave, r, lados: [[ids]], gano, todos}]` sólo de las que tienen 2 lados o más y una cuenta en cada lado. */
export function batallasDe(llaves) {
  const out = [];
  for (const L of llaves || []) {
    (L.rondas || []).forEach((R, j) => (R.b || []).forEach((b, i) => {
      const lados = (b.lados || []).map((l) => (l || []).map((y) => String((y && y.id) || '')).filter(esId));
      if (lados.length < 2 || lados.some((l) => !l.length)) return;
      const firma = lados.map((l) => [...l].sort().join('+')).join(' vs ');
      out.push({ clave: `${L.id}|${R.r || j}|${firma}`, llave: String(L.id || ''), r: String(R.r || ''), lados,
        gano: String(b.gano || ''), todos: new Set(lados.flat()) });
    }));
  }
  return out;
}

/**
 * ⚖️ UNA GRABACIÓN EN VIVO: qué batalla se rapea, y cuándo mandar 'pre', 'anula' y 'fin'. Sin red: `paso()` recibe la foto
 * de ahora y devuelve los cuerpos a mandar (ver `cuerpo()`). Así se prueba igual en vivo que con una grabación vieja.
 */
export class Seguidor {
  constructor(g, op = {}) {
    this.g = String(g);
    this.op = op;
    this.actual = null;        // {b (de batallasDe), desdeMs, elegidaMs, pre: {op, ms, mandada} | null}
    this.hechas = new Set();   // claves de las batallas que ya tuvieron su 'fin' (o se soltaron): no se vuelven a elegir
    this.finMs = 0;            // hasta dónde llegó la última batalla terminada: la siguiente arranca después
    this.log = [];             // lo que pasó, para la prueba y el log (sin ids)
  }

  /** Los turnos de rap (s desde `desdeMs`) de cada lado, con `beat` (ms) si sonó: ver `vozMs()`. */
  turnosDe(lados, habla, desdeMs, ms, beat = null) {
    return lados.map((ids) => turnosDe(vozLado(ids, habla, desdeMs, ms, beat)));
  }

  /**
   * La batalla que se está rapeando: la pendiente con TODOS sus lados rapeando (`rapea()`) desde la última terminada, y
   * alguno hace menos de `RECIENTE_S`. Si hay dos así casi a la vez, ninguna: no se adivina.
   */
  elegir(ms, habla, musica, bs) {
    const piso = Math.max(0, this.finMs, ms - VENTANA_MAX_S * 1000);
    const beat = beatEn(musica, piso, ms);
    const b8 = beat.length ? beat : null;
    const cands = [];
    for (const b of bs) {
      if (b.gano || this.hechas.has(b.clave)) continue;
      if (!b.lados.every((ids) => rapea(ids, habla, piso, ms, b8))) continue;
      const ts = this.turnosDe(b.lados, habla, piso, ms, b8);
      if (ts.some((t) => !t.length)) continue;
      const ult = Math.max(...ts.map((t) => t[t.length - 1][1]));
      if ((ms - piso) / 1000 - ult > RECIENTE_S) continue;
      // arranca un turno largo antes del primero del último lado en entrar: lo de antes era otra batalla del mismo MC
      const entra = Math.max(...ts.map((t) => t[0][0]));
      cands.push({ b, desdeMs: piso + Math.max(0, entra - VECINDAD_S) * 1000, ult });
    }
    if (!cands.length) return null;
    cands.sort((x, y) => y.ult - x.ult);
    if (cands.length > 1 && cands[0].ult - cands[1].ult < 5) return null;
    return cands[0];
  }

  /**
   * Un paso: `ms` = instante de la grabación, `reloj` = `Date.now()` de ese instante, `habla`/`musica` = los `Habla.t`,
   * `bs` = `batallasDe()` de la llave. Devuelve `[cuerpo]` a mandar, en orden.
   */
  paso({ ms, reloj, habla, musica, bs }) {
    const out = [];
    if (!this.actual) {
      const e = this.elegir(ms, habla, musica, bs || []);
      if (!e) return out;
      this.actual = { b: e.b, desdeMs: e.desdeMs, elegidaMs: ms, pre: null };
      this.anotar('elige', ms, { lados: e.b.lados.length });
    }
    const A = this.actual;
    const b = A.b;
    const dur = (ms - A.desdeMs) / 1000;
    // 🏁 el organizador ya marcó quién pasa: la batalla terminó, diga lo que diga el audio (lo que se rapee después no es
    // de esta batalla). Con una opinión congelada, 'fin' ya; sin ella, se suelta
    const enLlave = (bs || []).find((x) => x.clave === b.clave);
    if (enLlave && enLlave.gano) {
      if (A.pre) return this.terminar(out, A, reloj, ms, 'marcada');
      this.soltar(ms, 'marcada sin opinión');
      return out;
    }
    // 🎵 si en la batalla suena un bot de música, el rap es lo dicho encima del beat
    const beat = beatEn(musica, A.desdeMs, ms);
    const b8 = beat.length ? beat : null;
    const beatParado = b8 ? (ms - b8[b8.length - 1][1]) / 1000 : Infinity;
    // 🎙️ un lado con el micrófono abierto manda paquetes todo el tiempo: no dice cuándo termina nadie (la regla de
    // `esAbierto` de batallas.js). Los silencios se miden con los otros lados; si todos lo tienen abierto, con todos
    const crudas = b.lados.map((ids) => vozLado(ids, habla, A.desdeMs, ms));
    const abierto = crudas.map((v) => abiertoEn(v, dur));
    const miran = b.lados.map((_, k) => k).filter((k) => !abierto[k]);
    const cuales = miran.length ? miran : b.lados.map((_, k) => k);
    const ts = this.turnosDe(b.lados, habla, A.desdeMs, ms, b8);
    const sinTurnos = ts.some((t) => !t.length);
    const fines = cuales.flatMap((k) => ts[k].map(([, z]) => z));
    const R = fines.length ? Math.max(...fines) : 0;        // el último verso, s desde desdeMs
    const callados = dur - R;
    // para el 'fin': cualquier turno de voz (con o sin beat) de los lados que se pueden medir, como en lo medido (30 s)
    const crudos = miran.flatMap((k) => turnosDe(crudas[k]).map(([, z]) => z));
    const calladosCrudo = miran.length ? dur - (crudos.length ? Math.max(...crudos) : 0) : Infinity;
    // ↩️ volvió el rap después del verso congelado: se descarta la opinión
    if (A.pre && R > A.pre.op.R + VUELVE_S) {
      if (A.pre.mandada) out.push(this.cuerpo('anula', A, A.pre.op, reloj, ms));
      this.anotar('anula', ms, { R: decima(R) });
      A.anulas = (A.anulas || 0) + 1;
      A.anulaMs = ms;
      A.pre = null;
    }
    if (!A.pre) {
      if (sinTurnos) {
        if (ms - A.elegidaMs > SOLTAR_S * 1000) this.soltar(ms, 'sin todos sus turnos');
        return out;
      }
      // después de una réplica, la 'pre' siguiente espera un poco más cada vez desde la 'anula' (que un micrófono que va y
      // viene no sea una ráfaga de envíos): `ESPERA_ANULA_S` × anuladas, hasta `ESPERA_ANULA_MAX_S`
      const n = A.anulas || 0;
      const espera = n ? (ms - A.anulaMs) / 1000 >= Math.min(ESPERA_ANULA_S * n, ESPERA_ANULA_MAX_S) : true;
      const listo = espera && (callados >= PRE_CALLADOS_S || (b8 && beatParado >= PRE_BEAT_S && callados >= PRE_BEAT_CALLADOS_S));
      if (!listo) {
        if (ms - A.elegidaMs > SOLTAR_S * 1000) this.soltar(ms, 'nunca terminó');
        return out;
      }
      const op = opinar(b.lados, habla, A.desdeMs, A.desdeMs + R * 1000, Object.assign({}, this.op, { beat: b8 }));
      if (!op) return out;
      // sin ninguna reacción no hay con qué opinar: no se manda (sin dato no hay pieza), pero se sigue para saber cuándo termina
      const mandada = Math.max(...op.por) > 0;
      A.pre = { op, ms, mandada };
      this.anotar('pre', ms, { R: op.R, por: op.por, elige: op.elige, mandada, por_que: callados >= PRE_CALLADOS_S ? 'callados' : 'beat' });
      if (mandada) out.push(this.cuerpo('pre', A, op, reloj, ms));
      return out;
    }
    // ✅ confirmado: `FIN_CALLADOS_S` sin rap de los lados ni beat, u otra batalla rapea
    const otra = this.otraRapea(ms, habla, musica, bs || [], A.desdeMs + A.pre.op.R * 1000);
    // con TODOS los micrófonos abiertos la voz no dice nada: sólo el beat, y el doble (medido: un hueco de 50 s entre rondas)
    const fc = (this.op.finCallados ?? FIN_CALLADOS_S) * (miran.length ? 1 : 2);
    const quieto = calladosCrudo >= fc && callados >= fc && beatParado >= fc;
    if (quieto || otra) this.terminar(out, A, reloj, ms, otra ? 'otra batalla' : 'callados');
    return out;
  }

  /** El 'fin' de la batalla de ahora (con su opinión congelada), y queda hecha. */
  terminar(out, A, reloj, ms, por) {
    if (A.pre.mandada) out.push(this.cuerpo('fin', A, A.pre.op, reloj, ms));
    this.anotar('fin', ms, { por_que: por, mandada: A.pre.mandada });
    this.hechas.add(A.b.clave);
    this.finMs = A.desdeMs + A.pre.op.R * 1000;
    this.actual = null;
    return out;
  }

  /** ¿Rapea (`rapea()`) alguien de otra batalla pendiente, después de `desdeMs`? */
  otraRapea(ms, habla, musica, bs, desdeMs) {
    const mios = this.actual ? this.actual.b.todos : new Set();
    const ids = new Set();
    for (const b of bs) if (b.clave !== (this.actual && this.actual.b.clave) && !b.gano) for (const id of b.todos) if (!mios.has(id)) ids.add(id);
    const beat = beatEn(musica, desdeMs, ms);
    for (const id of ids) if (rapea([id], habla, desdeMs, ms, beat.length ? beat : null)) return true;
    return false;
  }

  soltar(ms, por) {
    if (!this.actual) return;
    this.anotar('suelta', ms, { por });
    this.hechas.add(this.actual.b.clave);
    this.actual = null;
  }

  anotar(que, ms, x = {}) { this.log.push(Object.assign({ que, s: decima(ms / 1000) }, x)); if (this.log.length > 200) this.log.shift(); }

  /**
   * 📨 EL CUERPO DEL POST (el contrato con el Worker, `/avisos/jurado`): `{tipo, g, llave, ronda, lados: [[ids]], elige,
   * conf, por, turnos, t_fin, t}`. `t_fin` = la hora (epoch ms) del último verso con que se juzgó, `t` = la de este envío.
   * Sin `i`: `/avisos/batallas` no trae el lugar de la batalla en su ronda, y un lugar equivocado es peor que ninguno (el
   * Worker la ubica por los lados). `conf` = reacciones del elegido / (las suyas + las del segundo): 0,5 es parejo,
   * `CLARO` (0,6) o más es 1,5 veces o más.
   */
  cuerpo(tipo, A, op, reloj, ms) {
    const finMs = A.desdeMs + op.R * 1000;
    const c = { tipo, g: this.g, lados: A.b.lados.map((l) => [...l]), elige: op.elige, conf: op.conf, por: [...op.por],
      turnos: [...op.turnos], t_fin: Math.round(reloj - (ms - finMs)), t: Math.round(reloj) };
    if (A.b.llave) c.llave = A.b.llave;
    if (A.b.r) c.ronda = A.b.r;
    return c;
  }
}

/**
 * ⚖️ EL JURADO DE TODAS LAS GRABACIONES EN CURSO. `grabaciones()` = `[{g, sv, habla, musica, ms, inicio, voces}]` de
 * las que están grabando ahora (sin pausa; `voces` puede ser una función: se llama sólo al pedir las llaves);
 * `pedir(ruta, cuerpo)` = el fetch al Worker con la clave del ciclo. Cada `TICK_S` mira cada una; cada `LLAVES_CADA_S`
 * pide sus batallas. Los envíos van en orden por servidor y se reintentan.
 */
export class JuradoVivo {
  constructor({ grabaciones, pedir, anotar = console.log, op = {} }) {
    Object.assign(this, { grabaciones, pedir, anotar, op });
    this.seg = new Map();      // g -> Seguidor
    this.llaves = new Map();   // g -> {t, bs}
    this.cola = new Map();     // g -> [{c, n}]
    this.enviando = new Set();
    this.envios = { pre: 0, anula: 0, fin: 0, fallas: 0 };
    this.calladoHasta = 0;     // si el Worker contesta que no existe la ruta, se deja de insistir un rato
  }

  arrancar() {
    const t = setInterval(() => { this.vuelta().catch((e) => this.anotar('⚠️ jurado:', String(e.message || e).slice(0, 150))); }, TICK_S * 1000);
    if (t.unref) t.unref();
  }

  async batallas(g, ahora, voces, inicio) {
    const x = this.llaves.get(g);
    if (x && ahora - x.t < LLAVES_CADA_S * 1000) return x.bs;
    this.llaves.set(g, { t: ahora, bs: x ? x.bs : [] });
    const q = new URLSearchParams({ g, desde: String(inicio || ahora - 6 * 3600000), hasta: String(ahora) });
    const d = await this.pedir('/avisos/batallas?' + q);
    const llaves = (d && d.llaves) || [];
    // 🔎 el lado sin cuenta, buscado entre quienes hablaron en esta llamada (la misma regla que al entregar)
    try { completarIds(llaves, (typeof voces === 'function' ? voces() : voces) || new Map()); } catch (e) { /* sin completar */ }
    const bs = batallasDe(llaves);
    this.llaves.set(g, { t: ahora, bs });
    return bs;
  }

  async vuelta(ahora = Date.now()) {
    let gs = [];
    try { gs = this.grabaciones() || []; } catch (e) { gs = []; }
    const vivas = new Set(gs.map((x) => String(x.g)));
    for (const g of [...this.seg.keys()]) if (!vivas.has(g)) { this.seg.delete(g); this.llaves.delete(g); }
    for (const x of gs) {
      const g = String(x.g);
      try {
        if (!(x && x.habla && Number(x.ms) > 0)) continue;
        let bs = [];
        try { bs = await this.batallas(g, ahora, x.voces, x.inicio); } catch (e) { bs = (this.llaves.get(g) || {}).bs || []; }
        if (!bs.length && !(this.seg.get(g) || {}).actual) continue;
        if (!this.seg.has(g)) this.seg.set(g, new Seguidor(g, this.op));
        const s = this.seg.get(g);
        const n0 = s.log.length;
        const cs = s.paso({ ms: Number(x.ms), reloj: ahora, habla: x.habla, musica: x.musica, bs });
        for (const l of s.log.slice(n0)) {
          if (l.que === 'pre') this.anotar(`⚖️ jurado ${x.sv || g}: la batalla parece terminada (${l.por_que}) · ${l.por.join(' contra ')}${l.mandada ? '' : ' · sin reacciones, no se manda'}`);
          else if (l.que === 'anula') this.anotar(`⚖️ jurado ${x.sv || g}: volvió el rap, opinión descartada`);
          else if (l.que === 'fin') this.anotar(`⚖️ jurado ${x.sv || g}: terminó (${l.por_que})`);
        }
        for (const c of cs) this.encolar(g, c);
      } catch (e) {
        this.anotar('⚠️ jurado:', String(e.message || e).slice(0, 150));
      }
      this.vaciar(g).catch(() => {});
    }
  }

  encolar(g, c) {
    if (!this.cola.has(g)) this.cola.set(g, []);
    this.cola.get(g).push({ c, n: 0 });
  }

  /** Manda lo encolado de un servidor, en orden. Lo que falla queda adelante para la próxima vuelta (hasta `REINTENTOS`). */
  async vaciar(g) {
    if (this.enviando.has(g) || Date.now() < this.calladoHasta) return;
    const q = this.cola.get(g);
    if (!q || !q.length) return;
    this.enviando.add(g);
    try {
      while (q.length) {
        const x = q[0];
        try {
          await this.pedir('/avisos/jurado', Object.assign({}, x.c, { t: Date.now() }));
          q.shift();
          this.envios[x.c.tipo] = (this.envios[x.c.tipo] || 0) + 1;
        } catch (e) {
          this.envios.fallas++;
          const m = String(e.message || e);
          // la ruta todavía no está arriba: no se insiste (un minuto) y no se llena el log
          if (/ 404$/.test(m)) { this.calladoHasta = Date.now() + 60000; q.length = 0; break; }
          if (++x.n >= REINTENTOS) { q.shift(); this.anotar(`⚠️ jurado: no pude mandar '${x.c.tipo}':`, m.slice(0, 100)); }
          break;
        }
      }
    } finally {
      this.enviando.delete(g);
    }
  }
}
