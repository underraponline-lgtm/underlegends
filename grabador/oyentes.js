// 😂 LOS QUE NO RAPEAN, OÍDOS EN SU PROPIA PISTA (13/12/2026; Dlx, sobre las ideas para los shorts: «Me gustan todas»).
//
// El humor de los shorts lo decide el motor contando las risas que la transcripción escribe («jajaja») en el clip de la
// batalla. Pero ese clip lleva a los MCs, al presentador y al beat, y el PÚBLICO no está —clip.js lo saca a propósito
// (P5)—: la risa de la sala no se oía nunca, y la del rival quedaba debajo del que rapea. ULAYA graba a cada uno por
// separado, así que acá, antes de borrar las pistas, se guarda de cada uno que NO rapea en ese momento —el rival fuera de
// sus turnos, el presentador, el público— su ENVOLVENTE: el nivel (dB) y los cruces por cero de cada `PASO_S`, sólo donde
// transmite. No es audio: con esto no se puede escuchar a nadie, y pesa poco (una risa de 2 s son ~110 bytes).
//   · va APARTE, en oyentes.json, en su propio mensaje ANTES de la lista de batallas (index.js `entregarBatallas()`): si
//     no entra o falla, la entrega de siempre sale igual (batallas.json no cambia ni un campo). Antes y no después porque
//     el motor arranca cuando ve el batallas.json (bot/shorts_eventos.py): lo que llega detrás puede no estar todavía
//   · con tope de tiempo (decodificar al público cuesta: index.js `OYENTES_TOPE_S`) y de tamaño (`OYENTES_BYTES_MAX` y el
//     tope de archivo del canal): lo que no entra se deja afuera y se dice (`incompleto`, `recortado`)
//   · los MCs y el presentador ya se decodificaron para el clip (clip.js `medidas`): no se vuelven a decodificar
//   · la risa la marca el motor (el armador de shorts), no ULAYA: acá sólo se guarda lo que de otro modo se borra
// Cada fila es una batalla de batallas.json por su posición (`i`, la misma que en `batallas`) y su `clip`; cada oyente,
// `{id, n, rol: 'mc'|'host'|'publico', lado?, tramos: [[a, z, rms, zcr]]}` con `a`/`z` en segundos de SU clip (como el
// guion) y `rms`/`zcr` en base64, un byte por cuadro: dB = `db0` + byte × `db_paso`; cruces = byte / 255.
import fs from 'node:fs';
import { medirTramo, CUADRO_S } from './mezcla.js';
import { enClip } from './clip.js';

//: los cuadros: los mismos 50 ms del RMS de la voz por energía (mezcla.js), así los MCs y el presentador salen gratis
export const PASO_S = CUADRO_S;
//: el byte del nivel: −100 dBFS (y el silencio) es 0, de a medio dB
export const DB0 = -100;
export const DB_PASO = 0.5;
//: aire antes y después de lo que transmite (el arranque de una risa y su cola), y dos tramos a menos de esto son uno
export const MARGEN_S = 0.3;
export const JUNTAR_S = 1.0;
//: menos que esto no es nada que medir (un paquete suelto)
export const TRAMO_MIN_S = 0.3;
//: el turno propio de un MC, con este margen a cada lado: la cola de su verso no es «escuchar»
export const TURNO_MARGEN_S = 0.5;
//: quien transmite más de esta parte de la batalla (un micrófono abierto) o en más de estos pedazos se decodifica entero
//: de una: un ffmpeg por pedazo cuesta más que uno solo
export const ENTERA_PARTE = 0.4;
export const ENTERA_TRAMOS = 30;
//: del público, como mucho estos por batalla (los que más veces reaccionaron)
export const PUBLICO_MAX = 20;

const r2 = (x) => Math.round(x * 100) / 100;
const largo = (tr) => (tr || []).reduce((s, [a, z]) => s + Math.max(0, z - a), 0);

/** `tramos` unidos cuando están a menos de `hueco`. */
function unirCon(tramos, hueco = 0) {
  const out = [];
  for (const [a, z] of [...(tramos || [])].sort((x, y) => x[0] - y[0])) {
    const u = out[out.length - 1];
    if (u && a - u[1] <= hueco) u[1] = Math.max(u[1], z); else out.push([a, z]);
  }
  return out;
}

/** `A` menos lo que cubre `B` (los dos `[[a, z]]`). */
export function restar(A, B) {
  const quita = unirCon(B, 0);
  const out = [];
  for (const [a0, z0] of A || []) {
    let a = a0;
    for (const [x, y] of quita) {
      if (y <= a || x >= z0) continue;
      if (x > a) out.push([a, Math.min(x, z0)]);
      a = Math.max(a, y);
      if (a >= z0) break;
    }
    if (a < z0) out.push([a, z0]);
  }
  return out;
}

/**
 * Los tramos (segundos del clip, en la grilla de `PASO_S`) en que una cuenta ESCUCHA: donde transmite (`paquetes`), fuera
 * de sus propios turnos (`propios`, con `TURNO_MARGEN_S`), con `MARGEN_S` de aire, juntando lo que está a menos de
 * `JUNTAR_S`, adentro de `[0, T]`.
 */
export function escuchaDe(paquetes, propios, T) {
  const fuera = restar(paquetes, (propios || []).map(([a, z]) => [a - TURNO_MARGEN_S, z + TURNO_MARGEN_S]));
  const tope = Math.floor(T / PASO_S + 1e-9) * PASO_S;
  return unirCon(fuera.map(([a, z]) => [Math.max(0, a - MARGEN_S), Math.min(tope, z + MARGEN_S)]), JUNTAR_S)
    .map(([a, z]) => [Math.floor(a / PASO_S + 1e-9) * PASO_S, Math.min(tope, Math.ceil(z / PASO_S - 1e-9) * PASO_S)])
    .filter(([a, z]) => z - a >= TRAMO_MIN_S - 1e-9)
    .map(([a, z]) => [r2(a), r2(z)]);
}

/** Los cuadros `[j0, j1)` de una medición (`rms` en dBFS, `zcr` de 0 a 1) en base64, un byte por cuadro. Lo que falta
 *  (más allá de lo medido) es silencio. Sin `zcr`, la segunda va vacía. */
export function codificar(rms, zcr, j0, j1) {
  const n = Math.max(0, j1 - j0);
  const b = Buffer.alloc(n), c = Buffer.alloc(n);
  for (let j = 0; j < n; j++) {
    const v = rms ? rms[j0 + j] : NaN;
    b[j] = Number.isFinite(v) ? Math.max(0, Math.min(255, Math.round((v - DB0) / DB_PASO))) : 0;
    const x = zcr ? zcr[j0 + j] : NaN;
    c[j] = Number.isFinite(x) ? Math.max(0, Math.min(255, Math.round(x * 255))) : 0;
  }
  return [b.toString('base64'), zcr ? c.toString('base64') : ''];
}

/** Al revés (para las pruebas y para leerlo a mano): `{rms: [dB], zcr: [0-1] | null}`. */
export function decodificar(rmsB64, zcrB64) {
  const b = Buffer.from(rmsB64 || '', 'base64'), c = zcrB64 ? Buffer.from(zcrB64, 'base64') : null;
  return { rms: [...b].map((x) => DB0 + x * DB_PASO), zcr: c ? [...c].map((x) => x / 255) : null };
}

/**
 * Quién escucha en una batalla y dónde, sin medir nada: `[{id, rol, lado, tramos, s}]`, primero los MCs (fuera de sus
 * turnos), después el presentador y al final el público (los de más reacciones primero, hasta `PUBLICO_MAX`). No entra
 * quien pone el beat por su micrófono (clip.js `pistas`, rol 'beat'): eso es música.
 */
export function quienesEscuchan(b, habla, candidatosHost = new Set()) {
  const desde = b.desde, hasta = b.hasta, T = hasta - desde;
  const turnos = (b.guion && b.guion.turnos) || [];
  const ladoDe = new Map();
  (b.lados || []).forEach((ids, k) => (ids || []).forEach((id) => { if (id) ladoDe.set(String(id), k); }));
  (b.personas || []).forEach((ps, k) => (ps || []).forEach((p) => { if (p && p.id && !ladoDe.has(String(p.id))) ladoDe.set(String(p.id), k); }));
  // 🕵️ los que rapean sin estar en la llave (batallas.js `detectados()`): sus turnos son suyos, como los de un MC
  const det = new Map((b.detectados || []).map((d) => [String(d.id), d.turnos || []]));
  const beats = new Set((b.pistas || []).filter((p) => p.rol === 'beat').map((p) => String(p.id)));
  const hosts = new Set([...(b.pistas || []).filter((p) => p.rol === 'host').map((p) => String(p.id)), ...[...candidatosHost].map(String)]);
  const out = [];
  for (const [id0, tr] of habla || []) {
    const id = String(id0);
    if (beats.has(id)) continue;
    const paq = enClip(tr, desde, hasta);
    if (!paq.length) continue;
    let rol = 'publico', lado = null, propios = [];
    if (ladoDe.has(id)) { rol = 'mc'; lado = ladoDe.get(id); propios = turnos.filter((t) => t.lado === lado).map((t) => [t.i, t.f]); }
    else if (det.has(id)) { rol = 'mc'; propios = det.get(id); }
    else if (hosts.has(id)) rol = 'host';
    const tramos = escuchaDe(paq, propios, T);
    if (tramos.length) out.push({ id, rol, lado, tramos, s: r2(largo(tramos)) });
  }
  const orden = { mc: 0, host: 1, publico: 2 };
  out.sort((x, y) => orden[x.rol] - orden[y.rol] || (x.rol === 'publico' ? y.tramos.length - x.tramos.length : 0) || y.s - x.s);
  let pub = 0;
  return out.filter((x) => x.rol !== 'publico' || ++pub <= PUBLICO_MAX);
}

/**
 * La fila de oyentes de una batalla: `{fila: {i, clip, dur, oyentes}, incompleto}`. `medidas`: lo que ya se midió en la
 * ventana entera (`Map(id → {rms, zcr})`, clip.js); lo demás se decodifica con `medir(ruta, desde, dur)` mientras
 * `sigue()` diga que hay tiempo. Una pista que no se puede leer se saltea (nunca tira).
 */
export async function oyentesDeBatalla({ b, i, habla, ruta, medidas = null, candidatosHost = new Set(), nombreDe = () => '',
  medir = medirTramo, sigue = () => true }) {
  const desde = b.desde, T = b.hasta - b.desde;
  const oyentes = [];
  let incompleto = false;
  for (const c of quienesEscuchan(b, habla, candidatosHost)) {
    let x = medidas && medidas.get(c.id);
    let partes = null;
    try {
      if (!x) {
        const r = ruta(c.id);
        if (!r || !fs.existsSync(r)) continue;
        if (!sigue()) { incompleto = true; break; }
        if (c.s > ENTERA_PARTE * T || c.tramos.length > ENTERA_TRAMOS) x = await medir(r, desde, T);
        else {
          partes = [];
          for (const [a, z] of c.tramos) {
            if (!sigue()) { incompleto = true; break; }
            partes.push(await medir(r, desde + a, z - a));
          }
        }
      }
    } catch (e) { continue; }
    const tramos = [];
    c.tramos.forEach(([a, z], k) => {
      if (x) tramos.push([a, z, ...codificar(x.rms, x.zcr, Math.round(a / PASO_S), Math.round(z / PASO_S))]);
      else if (partes && partes[k]) tramos.push([a, z, ...codificar(partes[k].rms, partes[k].zcr, 0, Math.round((z - a) / PASO_S))]);
    });
    if (tramos.length) {
      oyentes.push({ id: c.id, n: nombreDe(c.id) || '', rol: c.rol, ...(c.lado != null ? { lado: c.lado } : {}), tramos });
    }
    if (incompleto) break;
  }
  return { fila: { i, clip: (b.corta || b.sinAudio) ? null : (b.clip || null), dur: r2(T), oyentes }, incompleto };
}

/**
 * 😂 El oyentes.json de una entrega: `{v, servidor, inicio, paso, db0, db_paso, batallas: [fila], incompleto?,
 * recortado?}`. Sólo las batallas con clip (las que el motor procesa). `medidasDe(b)`: lo que clip.js ya midió de esa
 * batalla. Si pasa de `bytesMax`, a esa batalla se le sacan oyentes desde el final (el público con menos reacciones).
 * `inicio` es el mismo de batallas.json: el motor junta los dos por ahí.
 */
export async function armarOyentes({ bs, habla, ruta, medidasDe = () => null, candidatosHost = new Set(), nombreDe = () => '',
  medir = medirTramo, sigue = () => true, bytesMax = 4e6, servidor = '', inicio = '' }) {
  const batallas = [];
  let bytes = 300, incompleto = null, recortado = 0;
  for (const [i, b] of (bs || []).entries()) {
    if (b.corta || b.sinAudio || !b.clip) continue;
    let r;
    try {
      r = await oyentesDeBatalla({ b, i, habla, ruta, medidas: medidasDe(b), candidatosHost, nombreDe, medir, sigue });
    } catch (e) { continue; }
    if (r.incompleto && !incompleto) incompleto = `se acabó el tiempo en ${(b.nombres || []).join(' vs ') || 'la batalla ' + i}`;
    const fila = r.fila;
    let tam = JSON.stringify(fila).length;
    while (bytes + tam > bytesMax && fila.oyentes.length) { fila.oyentes.pop(); recortado++; tam = JSON.stringify(fila).length; }
    if (!fila.oyentes.length) continue;
    batallas.push(fila);
    bytes += tam + 1;
  }
  return { v: 1, servidor, inicio, paso: PASO_S, db0: DB0, db_paso: DB_PASO, batallas,
    ...(incompleto ? { incompleto } : {}), ...(recortado ? { recortado } : {}) };
}

/** Una línea para el log. */
export function resumenOyentes(doc, seg) {
  const n = (rol) => doc.batallas.reduce((s, f) => s + f.oyentes.filter((o) => o.rol === rol).length, 0);
  return `😂 oyentes: ${doc.batallas.length} batallas · ${n('mc')} MCs, ${n('host')} presentadores, ${n('publico')} del público`
    + (seg != null ? ` · ${Math.round(seg)} s` : '') + (doc.incompleto ? ` · ${doc.incompleto}` : '')
    + (doc.recortado ? ` · ${doc.recortado} afuera por tamaño` : '');
}
