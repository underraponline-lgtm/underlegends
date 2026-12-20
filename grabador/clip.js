// ⚔️🎚️ EL AUDIO DE CADA BATALLA, DE SUS PISTAS (06/12/2026). Dlx, el 06/12, sobre los shorts: *«que en el audio de la
// batalla SÓLO se oiga al host y a los raperos (y el beat)»* (P5) y *«el beat a su volumen normal… estoy escuchando las bases
// muy bajas»* (P2), y que ULAYA *«detecte bien quién está rapeando»* (P1).
//
// Hasta acá cada clip se cortaba de la mezcla de TODOS (`cortar()` sobre la grabación entera): el público con el micrófono
// abierto entraba en cada batalla —en 212 batallas del 27/11 al 06/12, alguien ajeno sonaba en el 22 % del tiempo de turno—,
// y cada voz iba a −19 LUFS con compresor y el beat a −27, 8 LU abajo SIEMPRE; después el motor lo volvía a bajar y en los
// shorts publicados quedó ~17 LU debajo de la voz. Ahora, antes de borrar las pistas, cada clip se mezcla de ellas:
//   · ENTRAN los MCs de esa batalla (con el suplente), el presentador (no pelea, habla `HOST_MIN_S` por energía en la
//     ventana y es fijo del evento u organizador del anuncio) y los bots de música. Si no sonó ningún bot, el beat lo pone
//     alguien por su micrófono: la pista que transmite el `BEAT_PERSONA_PARTE` de la ventana con nivel de música (ver
//     `esBeatPersona()`), y se anota. El público, nunca
//   · LA VOZ se toca sólo si su nivel está fuera de [`VOZ_MIN_DB`, `VOZ_MAX_DB`], y al borde más cercano, no al centro
//   · EL BEAT queda como llegó mientras la voz de los MCs en sus turnos le quede entre `MARGEN_MIN` y `MARGEN_MAX` LU arriba:
//     sólo se baja si la voz queda debajo de `MARGEN_MIN`, sólo se sube si queda arriba de `MARGEN_MAX`
//   · EL COMPRESOR, sólo para la voz que cambia mucho de nivel en la batalla (`COMP_RANGO_DB`: se alejó del micrófono)
//   · la voz por energía de cada MC (`vozEnergia()` de batallas.js) sale de la misma medición: `voz_e` en el guion
// Lo que se midió y lo que se aplicó va en el batallas.json (`pistas`, `niveles`): el motor sabe que ya está balanceado.
// ⚠️ SI ALGO FALLA, EL CLIP SALE COMO ANTES (cortado de la mezcla de todos) y la entrega dice por qué: nunca un evento sin
// entrega. Lo decide index.js (`entregarBatallas()`); `CLIP_PISTAS=0` en Railway lo apaga entero.
import fs from 'node:fs';
import { medirTramo, mezclarTramo, sonoridadDe, duracion, CUADRO_S, BLOQUE_S, FINO_S } from './mezcla.js';
import { vozEnergia, presentadoresDe, musicaDe, HOST_MIN_S } from './batallas.js';

//: ⚖️ voz sobre beat, en LU: adentro de esta banda el beat no se toca. Valores de arranque (06/12/2026): los ajusta el
//: orquestador con la medición de audio de esta semana
export const MARGEN_MIN = 3;
export const MARGEN_MAX = 7;
//: 🎙️ la banda sana del nivel de una voz: RMS en dBFS de sus cuadros con voz (como `nivelDe()` de calidad.js, que avisa
//: «bajito» debajo de −32 y «satura» arriba de −10). Medido con voz sintética el 06/12: −30…−12 dBFS ≈ −27…−9 LUFS
export const VOZ_MIN_DB = -30;
export const VOZ_MAX_DB = -12;
//: ninguna ganancia pasa de esto (una voz casi muda subida 30 dB sería sólo ruido; lo mismo que `GANANCIA_MAX` de mezcla.js)
export const AJUSTE_MAX_DB = 15;
//: 🗜️ el compresor, para la voz cuyo nivel de a 3 s varía más que esto entre su p10 y su p90 (ver `rangoVoz()`)
export const COMP_RANGO_DB = 10;
export const COMP_VENTANA_S = 3;
export const COMP_DEBAJO_DB = 6;
export const COMP_MAKEUP_DB = 4;
//: 🎵 el beat por el micrófono de alguien: transmite `BEAT_PERSONA_PARTE` de la ventana, y su RMS de 50 ms (en lo que
//: transmite) tiene la mediana arriba de `BEAT_PERSONA_DB`, casi no tiene huecos (menos de `BEAT_PERSONA_HUECOS` de los
//: cuadros 15 dB debajo de la mediana: una voz respira) y se mueve (p90 − p10 de `BEAT_PERSONA_RANGO_DB` o más: un ruido no).
//: ⚠️ (12/12/2026) Era «mediana ≥ −40 y p10 ≥ −50», y medido con sintéticos por Opus (scratchpad G12/umbral_beat.mjs) eso
//: daba por beat a un ventilador a −37 dBFS (p90 − p10 = 2,3 dB) y a alguien hablando con el cuarto ruidoso (p10 −47,8),
//: y dejaba afuera un beat bajito (−20 dB: mediana −47). Medido:
//:   · 6 beats de voz/beats a 0, −10 y −20 dB: huecos 1,1–4 %, p90 − p10 8–19 dB, mediana −24…−47
//:   · ruido rosa o marrón (micrófono abierto, ventilador), de −64 a −37 dBFS: huecos 0 %, p90 − p10 2,3–2,6 dB
//:   · una voz, con o sin ruido de fondo (−45 y −30): huecos 19,5–20,6 %, p90 − p10 29–38 dB
export const BEAT_PERSONA_PARTE = 0.8;
export const BEAT_PERSONA_DB = -50;
export const BEAT_PERSONA_HUECOS = 0.08;
export const BEAT_PERSONA_RANGO_DB = 5;
//: una pista con menos paquetes que esto en la ventana no entra (un MC que no habló ahí)
export const PISTA_MIN_S = 0.5;
//: el clip tiene que durar lo que la batalla, con esta tolerancia
export const DURA_TOLERANCIA_S = 0.25;
//: con menos de esto de turnos encima del beat, se compara en todos los turnos (y si no, en la voz de los MCs)
const COMPARAR_MIN_S = 10;

// 🚪 LA COMPUERTA DEL MICRÓFONO ABIERTO (19/12/2026; Dlx: «que las voces se detecten muy bien, a pesar de que uno esté en
// micrófono encendido todo el tiempo»). Desde el 12/12 la voz por energía (`voz_e`) ya dice quién rapea —el rival que
// «sonaba» en el 80 % o más de los turnos del otro pasó de 27 batallas de 128 a ninguna—, pero su pista seguía entera en la
// mezcla: respiración, cuarto y teclado debajo de todo el verso del otro. La de quien transmite `ABIERTO_PAQ` o más de la
// batalla y habla `ABIERTO_VOZ` o menos de eso queda `COMPUERTA_DB` abajo fuera de su voz, con aire antes y después (la
// primera y la última sílaba de cada frase son bajas). Nunca se calla del todo. `CLIP_COMPUERTA=0` lo apaga
export const ABIERTO_PAQ = 0.5;
export const ABIERTO_VOZ = 0.75;
export const COMPUERTA_DB = -20;
export const AIRE_ANTES_S = 0.4;
export const AIRE_DESPUES_S = 0.6;
// 🕰️ EL DELAY, MEDIDO Y NO SUPUESTO (19/12/2026; Dlx: «poner la voz del MC que tiene delay en su parte correcta»). Cada MC
// oye el beat tarde y su voz llega tarde, así que en la grabación queda corrida su ida y vuelta. El ritmo NO alcanza para
// medirla: en 265 MC-batalla (200 palabras o más cada uno) sólo 5 caen en una fase fija del golpe, lo mismo que daría el azar, y
// la entrada al turno varía ±1 golpe por estilo. Lo que sí la mide es el beat que se cuela por su micrófono (parlante):
// suena en su pista en el instante en que ÉL lo oye. Su retraso contra la pista del bot es su ida y vuelta exacta, y rapear
// atrás del tiempo a propósito no la cambia. Se mide sólo donde no habla (`FUGA_MIN_S` o más), tiene que ganarle claro a
// cualquier otro retraso (`FUGA_CLARO`, si no es el dibujo del beat que se repite), y dar lo mismo en las dos mitades. Se
// corrige de `ATRASO_MIN_S` a `ATRASO_MAX_S`; si no hay fuga o no es clara, no se toca nada. `CLIP_DELAY=0` lo apaga
export const FUGA_MIN_S = 20;
export const FUGA_R = 0.15;
export const FUGA_CLARO = 1.3;
export const FUGA_IGUAL_S = 0.02;
export const ATRASO_MIN_S = 0.08;
export const ATRASO_MAX_S = 0.5;
//: hasta dónde se busca un retraso (la ida y vuelta, o el eco del rival por el parlante)
export const RETRASO_MAX_S = 1;
//: 🪞 y el eco del RIVAL: si lo que «dice» uno mientras rapea el otro es la voz del otro, retrasada, con esto de parecido
export const ECO_R = 0.4;
export const ECO_MIN_S = 4;
const si = (n) => process.env[n] !== '0';

const r1 = (x) => (x == null || !Number.isFinite(x) ? null : Math.round(x * 10) / 10);
const largo = (tr) => (tr || []).reduce((s, [a, z]) => s + Math.max(0, z - a), 0);

/** Los segundos de `tramos` (ms de la grabación) que caen entre `desde` y `hasta` (segundos). */
function segEn(tramos, desde, hasta) {
  let s = 0;
  for (const [a, z] of tramos || []) s += Math.max(0, Math.min(z / 1000, hasta) - Math.max(a / 1000, desde));
  return s;
}
/** `tramos` (ms de la grabación) en segundos del clip `[desde, hasta]`, unidos. (También lo usa oyentes.js.) */
export function enClip(tramos, desde, hasta) {
  const out = [];
  for (const [a, z] of [...(tramos || [])].sort((x, y) => x[0] - y[0])) {
    const A = Math.max(a / 1000, desde) - desde, Z = Math.min(z / 1000, hasta) - desde;
    if (Z <= A) continue;
    const u = out[out.length - 1];
    if (u && A - u[1] <= 0.3) u[1] = Math.max(u[1], Z); else out.push([A, Z]);
  }
  return out;
}
const unirTr = (tr) => {
  const out = [];
  for (const [a, z] of [...(tr || [])].sort((x, y) => x[0] - y[0])) {
    const u = out[out.length - 1];
    if (u && a <= u[1]) u[1] = Math.max(u[1], z); else out.push([a, z]);
  }
  return out;
};
const cruce = (A, B) => {
  const out = [];
  for (const [a, z] of A || []) for (const [x, y] of B || []) { const i = Math.max(a, x), f = Math.min(z, y); if (f > i) out.push([i, f]); }
  return unirTr(out);
};
const percentil = (vals, p) => {
  if (!vals.length) return null;
  const v = [...vals].sort((a, b) => a - b);
  return v[Math.min(v.length - 1, Math.floor(p * v.length))];
};
/** Los cuadros de `rms` que caen adentro de `tramos` (segundos del clip). */
function cuadrosEn(rms, tramos) {
  const out = [];
  for (const [a, z] of tramos || []) for (let j = Math.max(0, Math.floor(a / CUADRO_S)); j < Math.min(rms.length, Math.ceil(z / CUADRO_S)); j++) out.push(j);
  return [...new Set(out)];
}
const potDb = (dbs) => (dbs.length ? 10 * Math.log10(dbs.reduce((s, x) => s + 10 ** (x / 10), 0) / dbs.length) : null);

/** 🎙️ El nivel de una voz: el RMS (dBFS) de sus cuadros con voz por energía (`voz`, segundos del clip), o `null`. */
export function nivelVoz(rms, voz) {
  const j = cuadrosEn(rms, voz);
  return j.length >= 20 ? potDb(j.map((x) => rms[x])) : null;
}

/** 🎙️ La ganancia (dB) de una voz de `nivel` dBFS: 0 adentro de la banda; afuera, hasta el borde más cercano. */
export function gananciaVoz(nivel) {
  if (nivel == null) return 0;
  const g = nivel < VOZ_MIN_DB ? VOZ_MIN_DB - nivel : nivel > VOZ_MAX_DB ? VOZ_MAX_DB - nivel : 0;
  return r1(Math.max(-AJUSTE_MAX_DB, Math.min(AJUSTE_MAX_DB, g))) || 0;
}

/** 🗜️ Cuánto varía una voz: el p90 menos el p10 de su nivel de a `COMP_VENTANA_S` (sólo ventanas con un 30 % de voz). */
export function rangoVoz(rms, voz) {
  const act = new Uint8Array(rms.length);
  for (const j of cuadrosEn(rms, voz)) act[j] = 1;
  const w = Math.round(COMP_VENTANA_S / CUADRO_S), niveles = [];
  for (let j = 0; j + w <= rms.length; j += w) {
    const dbs = [];
    for (let x = j; x < j + w; x++) if (act[x]) dbs.push(rms[x]);
    if (dbs.length >= 0.3 * w) niveles.push(potDb(dbs));
  }
  return niveles.length >= 5 ? percentil(niveles, 0.9) - percentil(niveles, 0.1) : null;
}

/** `tr` menos `quitar` (los dos, `[[a, z]]`). */
function restar(tr, quitar) {
  let out = unirTr(tr);
  for (const [x, y] of quitar || []) out = out.flatMap(([a, z]) => (y <= a || x >= z ? [[a, z]] : [[a, x], [y, z]].filter(([p, q]) => q - p > 0.001)));
  return out;
}
const ancho = (tr, antes, despues) => unirTr((tr || []).map(([a, z]) => [a - antes, z + despues]));

/**
 * 🕰️ ¿Cuánto después suena `fuente` en `pista`? (los `fino` de `medirTramo()`: el nivel cada `FINO_S`). Se comparan los
 * GOLPES —cuánto sube el nivel— sólo en `tramos`. `{s, r, claro}`: el retraso, el parecido (−1 a 1) y cuántas veces le gana
 * al mejor retraso lejos de ése; `null` si no hay con qué.
 */
export function retraso(fuente, pista, tramos, maxS = RETRASO_MAX_S) {
  const n = Math.min(fuente ? fuente.length : 0, pista ? pista.length : 0), M = Math.round(maxS / FINO_S);
  const sube = (f) => { const o = new Float32Array(n); for (let j = 2; j < n; j++) o[j] = Math.min(20, Math.max(0, f[j] - f[j - 2])); return o; };
  const idx = [];
  for (const [a, z] of tramos || []) for (let j = Math.max(M, Math.ceil(a / FINO_S)); j < Math.min(n, Math.floor(z / FINO_S)); j++) idx.push(j);
  if (idx.length < 100) return null;
  const F = sube(fuente), P = sube(pista);
  let mp = 0; for (const j of idx) mp += P[j]; mp /= idx.length;
  let vp = 0; for (const j of idx) vp += (P[j] - mp) ** 2;
  if (!(vp > 0)) return null;
  const c = new Float64Array(M + 1);
  for (let L = 0; L <= M; L++) {
    let mf = 0, ff = 0, pf = 0;
    for (const j of idx) { const x = F[j - L]; mf += x; ff += x * x; pf += x * (P[j] - mp); }
    const vf = ff - mf * mf / idx.length;
    c[L] = vf > 0 ? pf / Math.sqrt(vf * vp) : 0;
  }
  let k = 0; for (let L = 1; L <= M; L++) if (c[L] > c[k]) k = L;
  let otro = 0.01; for (let L = 0; L <= M; L++) if (Math.abs(L - k) > 4 && c[L] > otro) otro = c[L];
  return { s: Math.round(k * FINO_S * 1000) / 1000, r: Math.round(c[k] * 1000) / 1000, claro: Math.round(c[k] / otro * 100) / 100 };
}

/** 🕰️ La ida y vuelta de un MC por el beat que se cuela en su micrófono: `{s, r, claro, medido_s}` o `null` (ver arriba). */
export function atrasoDe({ beat, mc, paquetes, voz, suena }) {
  const libre = restar(cruce(unirTr(paquetes), unirTr(suena)), ancho(voz, 0.4, 0.8)).filter(([a, z]) => z - a >= 1);
  const s = largo(libre);
  if (s < FUGA_MIN_S) return null;
  const x = retraso(beat, mc, libre);
  if (!x || x.r < FUGA_R || x.claro < FUGA_CLARO) return null;
  const m = []; let va = 0;                              // de a 5 s: un silencio largo también tiene dos mitades
  for (const [a, z] of libre) for (let x0 = a; x0 < z; x0 += 5) { const y0 = Math.min(z, x0 + 5); m.push([x0, y0, va < s / 2]); va += y0 - x0; }
  const [p, q] = [true, false].map((l) => retraso(beat, mc, m.filter((t) => t[2] === l)));
  if (!p || !q || Math.abs(p.s - x.s) > FUGA_IGUAL_S || Math.abs(q.s - x.s) > FUGA_IGUAL_S) return null;
  return { ...x, medido_s: Math.round(s) };
}

/** 🪞 La voz de uno (`mia`) sin lo que es el eco de la voz del otro que entra por su parlante. `{voz, eco_s}`. */
export function sinEco(mia, finoMio, deOtro, finoOtro) {
  const encima = cruce(mia, deOtro).filter(([a, z]) => z - a >= 0.3);
  if (largo(encima) < ECO_MIN_S) return { voz: mia, eco_s: 0 };
  const x = retraso(finoOtro, finoMio, encima);
  if (!x || x.r < ECO_R || x.claro < FUGA_CLARO || x.s < 0.05) return { voz: mia, eco_s: 0 };
  // se va el tramo entero que cae casi todo encima del otro; el que sigue solo es suyo
  const voz = mia.filter(([a, z]) => largo(cruce([[a, z]], ancho(deOtro, 0, x.s))) < 0.8 * (z - a));
  return { voz, eco_s: Math.round((largo(mia) - largo(voz)) * 10) / 10, eco_ms: Math.round(x.s * 1000) };
}

/** 🕰️ El guion con la voz y los turnos de quien llegaba tarde, corridos igual que su pista (`Map(id → segundos)`). */
export function correrGuion(g, corridas) {
  if (!g || !corridas || !corridas.size) return g;
  const d1 = (x) => Math.round(x * 10) / 10, mv = (tr, s) => (tr || []).map(([a, z]) => [d1(Math.max(0, a - s)), d1(Math.max(0, z - s))]).filter(([a, z]) => z > a);
  (g.personas || []).forEach((ps, k) => {
    const s = Math.min(...ps.map((p) => corridas.get(p.id) || 0));
    for (const p of ps) if (corridas.has(p.id)) { p.voz = mv(p.voz, corridas.get(p.id)); p.atraso_ms = Math.round(corridas.get(p.id) * 1000); }
    if (!(s > 0)) return;                               // (en un equipo, el lado se corre sólo si llegan tarde todos)
    if (g.voz) g.voz[k] = mv(g.voz[k], s);
    for (const t of g.turnos || []) if (t.lado === k) { t.i = d1(Math.max(0, t.i - s)); t.f = d1(Math.max(0, t.f - s)); }
  });
  (g.turnos || []).sort((x, y) => x.i - y.i);
  return g;
}

/** 🎵 ¿Esta pista es el beat que alguien pone por su micrófono? `{mediana, rango, huecos, parte}` o `null`. */
export function esBeatPersona(rms, paquetes, dur) {
  const parte = dur > 0 ? largo(paquetes) / dur : 0;
  if (parte < BEAT_PERSONA_PARTE) return null;
  const dbs = cuadrosEn(rms, paquetes).map((j) => rms[j]).filter(Number.isFinite);
  if (dbs.length < 20) return null;
  const mediana = percentil(dbs, 0.5), rango = percentil(dbs, 0.9) - percentil(dbs, 0.1);
  const huecos = dbs.filter((x) => x < mediana - 15).length / dbs.length;
  return mediana >= BEAT_PERSONA_DB && huecos < BEAT_PERSONA_HUECOS && rango >= BEAT_PERSONA_RANGO_DB
    ? { mediana: r1(mediana), rango: r1(rango), huecos: Math.round(huecos * 1000) / 1000, parte: r1(parte) } : null;
}

/**
 * ⚖️ Las ganancias de una batalla, de lo medido. `mcs`/`hosts`: `[{id, lado?, rms, k, voz}]` (voz = la voz por energía,
 * segundos del clip); `beats`: `[{id, k, tramos}]` (dónde suena); `turnos`: los del guion. Devuelve `{voces: Map(id →
 * {nivel_db, db, rango_db?, comp?}), beat_db, voz_lufs, beat_lufs, margen, margen_final, comparado_s}`.
 */
export function decidirNiveles({ turnos = [], mcs = [], hosts = [], beats = [] }) {
  const voces = new Map();
  for (const v of [...mcs, ...hosts]) {
    const nivel = nivelVoz(v.rms, v.voz);
    const db = gananciaVoz(nivel);
    const rango = rangoVoz(v.rms, v.voz);
    const comp = rango != null && rango > COMP_RANGO_DB && nivel != null
      ? { umbral_db: r1(nivel + db - COMP_DEBAJO_DB), makeup_db: COMP_MAKEUP_DB } : null;
    voces.set(v.id, { nivel_db: r1(nivel), db, ...(rango != null ? { rango_db: r1(rango) } : {}), ...(comp ? { comp } : {}) });
  }
  // dónde se comparan: los turnos encima del beat; si son poco, todos los turnos; si no hay turnos, la voz de los MCs
  const T = turnos.map((t) => [t.i, t.f]);
  const beatTr = unirTr(beats.flatMap((b) => b.tramos || []));
  const TB = cruce(T, beatTr);
  const sel = largo(TB) >= COMPARAR_MIN_S ? TB : largo(T) >= COMPARAR_MIN_S ? T : unirTr(mcs.flatMap((m) => m.voz || []));
  const adentro = (tr) => (a, z) => tr.some(([x, y]) => a >= x - 0.05 && z <= y + 0.05);
  // la voz de los MCs en sus turnos: en cada bloque, la del lado que tiene el turno (no el ruido del rival), con su ganancia
  const n = Math.max(0, ...mcs.map((m) => m.k.length));
  const kv = new Float64Array(n);
  const ladoEn = (t) => { const x = turnos.find((u) => u.i <= t && t < u.f); return x ? x.lado : null; };
  for (let j = 0; j < n; j++) {
    const lado = sel === TB || sel === T ? ladoEn((j + 0.5) * BLOQUE_S) : null;
    for (const m of mcs) if (j < m.k.length && (lado == null || m.lado == null || m.lado === lado)) kv[j] += m.k[j] * 10 ** (voces.get(m.id).db / 10);
  }
  const vozL = mcs.length ? sonoridadDe(kv, adentro(sel)) : null;
  // el beat como llegó, donde suena (y si alcanza, en los mismos tramos que la voz)
  const nb = Math.max(0, ...beats.map((b) => b.k.length));
  const kb = new Float64Array(nb);
  for (const b of beats) for (let j = 0; j < b.k.length; j++) kb[j] += b.k[j];
  const BS = cruce(beatTr, sel);
  const beatL = beats.length ? sonoridadDe(kb, adentro(largo(BS) >= COMPARAR_MIN_S ? BS : beatTr)) : null;
  let beat_db = 0, margen = null;
  if (vozL != null && beatL != null) {
    margen = r1(vozL - beatL);
    if (margen < MARGEN_MIN) beat_db = margen - MARGEN_MIN;
    else if (margen > MARGEN_MAX) beat_db = margen - MARGEN_MAX;
    beat_db = r1(Math.max(-AJUSTE_MAX_DB, Math.min(AJUSTE_MAX_DB, beat_db))) || 0;
  }
  return { voces, beat_db, voz_lufs: vozL, beat_lufs: beatL, margen, margen_final: margen == null ? null : r1(margen - beat_db),
    comparado_s: r1(largo(sel)) };
}

/**
 * Qué pistas pueden entrar en una batalla (sin medir nada): `{mcs: [{id, lado}], hosts: [{id, s}], bots: [id],
 * candidatosBeat: [id]}`. `ruta(id)` es el .ogg de esa cuenta (o nada); `candidatosHost`: fijos y organizadores.
 */
export function elegirPistas({ b, habla, musica, ruta, candidatosHost = new Set() }) {
  const desde = b.desde, hasta = b.hasta, T = hasta - desde;
  const hay = (id) => { const r = ruta(id); return !!(r && fs.existsSync(r)); };
  const mcs = [];
  (b.lados || []).forEach((ids, lado) => {
    for (const id of ids || []) if (id && hay(id) && segEn(habla.get(id), desde, hasta) >= PISTA_MIN_S) mcs.push({ id: String(id), lado });
  });
  const inv = new Set((b.invitados || []).map((x) => String(x.id)));
  const hosts = presentadoresDe(b, habla, candidatosHost).filter((h) => hay(h.id) && !inv.has(String(h.id)));
  const bots = [...(musica ? musica.keys() : [])].filter((id) => hay(id) && segEn(musica.get(id), desde, hasta) >= 1);
  const deEsta = new Set(mcs.map((m) => m.id));
  // 🔇 quien rapeó en un hueco sin que se sepa de qué lado es (batallas.js `asignarVacios()`): entra, sólo en sus turnos
  const invitados = (b.invitados || []).filter((x) => hay(x.id) && !deEsta.has(String(x.id)))
    .map((x) => ({ id: String(x.id), n: x.n || '', turnos: x.turnos }));
  for (const x of invitados) deEsta.add(x.id);
  const candidatosBeat = bots.length ? [] : [...habla.keys()].filter((id) => !deEsta.has(String(id)) && hay(id)
    && segEn(habla.get(id), desde, hasta) >= BEAT_PERSONA_PARTE * T);
  return { mcs, hosts, bots, candidatosBeat, invitados };
}

/**
 * ⚔️🎚️ El clip de una batalla de `ubicarTodas()` (con su `guion`), mezclado de sus pistas en `salida`. `ruta(id)`: la
 * pista de esa cuenta; `nombreDe(id)`: su nombre en la llamada. Devuelve `{pistas, niveles, energia: Map(id → voz_e),
 * nota, medidas}`. Si algo no se puede, TIRA un error (index.js corta entonces de la mezcla de todos, como antes).
 * 😂 `medidas` (13/12/2026): lo que ya se decodificó de cada pista en la ventana (`Map(id → {rms, k, zcr})`), para que
 * oyentes.js no vuelva a decodificar a los MCs ni al presentador.
 */
export async function clipDeBatalla({ b, habla, musica, ruta, nombreDe = () => '', candidatosHost = new Set(), salida,
  medir = medirTramo, mezclar = mezclarTramo }) {
  const desde = b.desde, hasta = b.hasta, T = hasta - desde;
  const sel = elegirPistas({ b, habla, musica, ruta, candidatosHost });
  if (!sel.mcs.length) throw new Error('ningún MC tiene pista con voz en la ventana');
  const med = new Map();
  const medida = async (id) => { if (!med.has(id)) med.set(id, await medir(ruta(id), desde, T)); return med.get(id); };
  const energia = new Map(), mcs = [], hosts = [], beats = [];
  for (const m of sel.mcs) {
    const x = await medida(m.id);
    const e = vozEnergia(x.rms, enClip(habla.get(m.id), desde, hasta));
    energia.set(m.id, e.tramos);
    mcs.push({ ...m, rms: x.rms, k: x.k, voz: e.tramos, fino: x.fino, paq: enClip(habla.get(m.id), desde, hasta) });
  }
  // 🪞 lo que entra por el parlante de uno mientras rapea el otro no es su voz
  if (si('CLIP_COMPUERTA')) for (const m of mcs) {
    for (const o of mcs) if (o !== m && o.lado !== m.lado) {
      const x = sinEco(m.voz, m.fino, o.voz, o.fino);
      if (x.eco_s) { m.voz = x.voz; m.eco_s = r1((m.eco_s || 0) + x.eco_s); energia.set(m.id, x.voz); }
    }
  }
  const invitados = [];
  for (const v of sel.invitados) {
    const x = await medida(v.id);
    invitados.push({ ...v, rms: x.rms, k: x.k, voz: v.turnos });
  }
  // 🎤 el presentador entra si de verdad habla: `HOST_MIN_S` de voz por ENERGÍA (un micrófono abierto con ruido, no)
  const sinVoz = [];
  for (const h of sel.hosts) {
    const x = await medida(h.id);
    const e = vozEnergia(x.rms, enClip(habla.get(h.id), desde, hasta));
    if (e.s >= HOST_MIN_S) hosts.push({ id: h.id, rms: x.rms, k: x.k, voz: e.tramos }); else sinVoz.push(h.id);
  }
  for (const id of sel.bots) beats.push({ id, k: (await medida(id)).k, tramos: musicaDe(new Map([[id, musica.get(id)]]), desde, hasta) });
  // 🎵 sin bot de música: ¿alguien pone el beat por su micrófono?
  let porMic = null;
  for (const id of sel.candidatosBeat) {
    const x = await medida(id);
    const tr = enClip(habla.get(id), desde, hasta);
    const r = esBeatPersona(x.rms, tr, T);
    if (r && (!porMic || r.mediana > porMic.r.mediana)) porMic = { id: String(id), r, k: x.k, tr };
  }
  if (porMic) {
    beats.push({ id: porMic.id, k: porMic.k, tramos: porMic.tr, persona: true });
    const i = hosts.findIndex((h) => h.id === porMic.id);
    if (i >= 0) hosts.splice(i, 1);
  }
  // 🕰️ cuánto tarde llega cada MC, si el beat se le cuela (`atrasoDe()`); y 🚪 la compuerta del micrófono abierto
  const corridas = new Map(), B = beats.length === 1 && !beats[0].persona ? await medida(beats[0].id) : null;
  for (const m of mcs) {
    if (B && B.fino && m.fino && si('CLIP_DELAY')) {
      m.fuga = atrasoDe({ beat: B.fino, mc: m.fino, paquetes: m.paq, voz: m.voz, suena: beats[0].tramos });
      if (m.fuga && m.fuga.s >= ATRASO_MIN_S && m.fuga.s <= ATRASO_MAX_S) corridas.set(m.id, m.fuga.s);
    }
    if (si('CLIP_COMPUERTA') && largo(m.paq) >= ABIERTO_PAQ * T && largo(m.voz) <= ABIERTO_VOZ * largo(m.paq)) m.abierto = true;
  }
  const corre = (tr, s) => (s ? tr.map(([a, z]) => [a - s, z - s]).filter(([, z]) => z > 0).map(([a, z]) => [Math.max(0, r1(a)), r1(z)]) : tr);
  const niv = decidirNiveles({ turnos: (b.guion && b.guion.turnos) || [], mcs, hosts: [...hosts, ...invitados], beats });
  const entradas = [
    ...mcs.map((m) => ({ ruta: ruta(m.id), db: niv.voces.get(m.id).db, comp: niv.voces.get(m.id).comp || null,
      ...(corridas.has(m.id) ? { atraso: corridas.get(m.id) } : {}),
      ...(m.abierto ? { compuerta: { tramos: corre(ancho(m.voz, AIRE_ANTES_S, AIRE_DESPUES_S), corridas.get(m.id)), piso_db: COMPUERTA_DB } } : {}) })),
    ...invitados.map((v) => ({ ruta: ruta(v.id), db: niv.voces.get(v.id).db, comp: null,
      compuerta: { tramos: ancho(v.turnos, 0.3, 0.3), piso_db: -90 } })),
    ...hosts.map((h) => ({ ruta: ruta(h.id), db: niv.voces.get(h.id).db, comp: niv.voces.get(h.id).comp || null })),
    ...beats.map((x) => ({ ruta: ruta(x.id), db: niv.beat_db, musica: true })),
  ];
  await mezclar(entradas, desde, T, salida);
  const d = duracion(salida);
  if (!(Math.abs(d - T) <= DURA_TOLERANCIA_S)) throw new Error(`el clip salió de ${d.toFixed(2)} s y la batalla dura ${T.toFixed(2)} s`);
  const voz = (id) => { const v = niv.voces.get(id); return { db: v.db, nivel_db: v.nivel_db, ...(v.comp ? { comp: true } : {}) }; };
  const pistas = [
    ...mcs.map((m) => ({ id: m.id, rol: 'mc', lado: m.lado, n: nombreDe(m.id), ...voz(m.id),
      ...(m.abierto ? { abierto: true } : {}), ...(m.eco_s ? { eco_s: m.eco_s } : {}),
      ...(m.fuga ? { fuga: m.fuga } : {}), ...(corridas.has(m.id) ? { atraso_ms: Math.round(corridas.get(m.id) * 1000) } : {}) })),
    ...invitados.map((v) => ({ id: v.id, rol: 'invitado', n: nombreDe(v.id) || v.n, ...voz(v.id), turnos: v.turnos })),
    ...hosts.map((h) => ({ id: h.id, rol: 'host', n: nombreDe(h.id), ...voz(h.id), voz_e: h.voz })),
    ...beats.map((x) => ({ id: x.id, rol: 'beat', n: nombreDe(x.id), db: niv.beat_db, ...(x.persona ? { por_mic: true } : {}) })),
  ];
  const niveles = { v: 1, voz_lufs: niv.voz_lufs, beat_lufs: niv.beat_lufs, margen: niv.margen, beat_db: niv.beat_db,
    margen_final: niv.margen_final, comparado_s: niv.comparado_s, margen_min: MARGEN_MIN, margen_max: MARGEN_MAX,
    banda_db: [VOZ_MIN_DB, VOZ_MAX_DB], voces: Object.fromEntries([...niv.voces].map(([id, v]) => [id, v])) };
  const notas = [];
  if (porMic) notas.push(`🎵 beat por el micrófono de ${nombreDe(porMic.id) || 'alguien de la llamada'}`);
  if (!beats.length) notas.push('🎵 sin beat en la ventana');
  for (const [id, seg] of corridas) {
    energia.set(id, corre(energia.get(id), seg));
    notas.push(`🕰️ la voz de ${nombreDe(id) || 'un MC'} llegaba ${Math.round(seg * 1000)} ms tarde: puesta en su lugar`);
  }
  return { corridas, pistas, niveles, energia, nota: notas.join(' · '), sinVoz, medidas: med };
}
