// 🎙️ CADA VOZ, UN ARCHIVO OGG OPUS QUE ARRANCA CON LA GRABACIÓN.
//
// Discord manda el audio de cada persona en paquetes Opus de 20 ms, y SÓLO mientras habla: cuando calla no llega nada.
// Si se escribieran los paquetes uno detrás del otro, los silencios desaparecerían y cada pista se iría adelantando, así
// que al juntarlas las voces no coincidirían. Por eso cada pista empieza en el segundo 0 de la grabación y los huecos se
// rellenan con paquetes de silencio de 3 bytes (`SILENCIO`): una hora callado ocupa ~0,7 MB y todas las pistas duran
// lo mismo, así que mezclarlas es sumarlas (`ffmpeg amix`), sin calcular desfasajes.
//
// ⚠️ NO SE DECODIFICA NADA: se guardan los paquetes tal como llegan. Así el grabador casi no gasta CPU (que es lo que se
// paga en Railway) y la calidad es la que mandó Discord.
//
// ⚠️ EL RELOJ ES LA LLEGADA, PERO SÓLO ENTRE RÁFAGAS. Dentro de una ráfaga (paquetes a menos de `RAFAGA_MS` uno del
// otro) se escriben seguidos aunque lleguen con saltos: un corte de red de 200 ms trae después los paquetes atrasados
// todos juntos, y si se anclaran a su llegada la pista quedaría corrida para siempre. Cada ráfaga nueva se vuelve a
// anclar a la hora de llegada, así que el error no se acumula: dura como mucho hasta la próxima pausa.
//
// 🕳️ LO QUE SE PIERDE ADENTRO DE UNA RÁFAGA DEJA SU HUECO (19/12/2026; Dlx: «alguien habla encima de otro en sí porque
// piensa que está bien, pero en realidad no está: tiene como un problema de delay»). Lo de arriba vale para los paquetes
// que llegan TARDE, no para los que no llegan nunca: escritos seguidos, cada paquete perdido le sacaba 20 ms a la pista y
// la voz se ADELANTABA al beat y al rival, más y más hasta la próxima pausa. Quien rapea 20 s sin parar, o tiene el
// micrófono abierto toda la batalla, no tiene pausas. Medido del 13 al 19/12 (la llegada contra la voz por energía de la
// pista, 128 batallas): 10 de 103 raperos se adelantaban entre un 3 y un 34 % del tiempo que rapeaban, en 19 batallas; a
// quien pierde un 7 % la voz le terminaba ~1 s antes al cabo de 15 s. Ahora:
//   · con la marca de tiempo del paquete (`p.rtp`, de recepcion.js) cada uno va en SU lugar: lo que falta se rellena y el
//     que llega tarde y desordenado ocupa su hueco (o se descarta si ya se escribió a disco)
//   · y con marca o sin ella, la llegada tiene la última palabra (si la marca salta más de `RTP_MARGEN_MS`, sólo ella): si en los últimos `DERIVA_PAQ` paquetes
//     NINGUNO llegó a menos de `DERIVA_MS` de donde la pista dice, no es un atraso de la red: falta audio, y se rellena
//   · ⏩ UN CORTE DE MÁS DE `RAFAGA_MS` NO ES UNA PAUSA si lo que sigue llega todo junto: un wifi trabado 400 ms se escribía
//     como 400 ms de silencio y la voz quedaba TARDE hasta la próxima pausa. El silencio de una pausa corta se escribe en
//     su propia página, y si lo que sigue llega `SOBRA_MS` antes de donde la pista va, se le saca lo que sobró
// `PISTA_HUECOS=0` en Railway vuelve a lo de antes.

import fs from 'node:fs';

//: un paquete Opus de 20 ms de silencio, estéreo (TOC 0xFC: CELT banda completa, 20 ms, estéreo, un cuadro)
export const SILENCIO = Buffer.from([0xfc, 0xff, 0xfe]);
//: muestras por segundo: Opus en Discord siempre va a 48 kHz
export const HZ = 48000;
//: menos que esto entre dos paquetes es la misma ráfaga (ver arriba)
export const RAFAGA_MS = 300;
//: 🕳️ ver arriba. Un atraso de la red pasa en un segundo; lo que falta de verdad no vuelve
export const DERIVA_PAQ = 50;
export const DERIVA_MS = 60;
//: la marca del paquete vale mientras su lugar quede a menos de esto de su llegada (una cuenta que salta no corre la pista)
export const RTP_MARGEN_MS = 1500;
//: ⏩ hasta este corte puede ser la red trabada; más largo ya es una pausa (y no entra en una página)
export const TRABADO_MS = 1500;
export const SOBRA_MS = 60;
const HUECOS = process.env.PISTA_HUECOS !== '0';
//: cuántos paquetes entran como mucho en una página (~1 s de audio): cada página es una escritura a disco
export const POR_PAGINA = 50;

// ── el CRC de Ogg (polinomio 0x04C11DB7, sin reflejar, arranca en 0) ──
const TABLA = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let r = i << 24;
  for (let j = 0; j < 8; j++) r = r & 0x80000000 ? (r << 1) ^ 0x04c11db7 : r << 1;
  TABLA[i] = r >>> 0;
}
export function crcOgg(buf) {
  let c = 0;
  for (let i = 0; i < buf.length; i++) c = ((c << 8) ^ TABLA[((c >>> 24) ^ buf[i]) & 0xff]) >>> 0;
  return c >>> 0;
}

/** Cuántas muestras (a 48 kHz) trae un paquete Opus, leyendo su primer byte (RFC 6716 §3.1). */
export function muestrasDe(p) {
  if (!p || !p.length) return 0;
  const conf = p[0] >> 3;
  let ms;
  if (conf < 12) ms = [10, 20, 40, 60][conf % 4];        // SILK
  else if (conf < 16) ms = [10, 20][conf % 2];           // híbrido
  else ms = [2.5, 5, 10, 20][conf % 4];                  // CELT
  const c = p[0] & 3;
  const cuadros = c === 0 ? 1 : c < 3 ? 2 : (p.length > 1 ? p[1] & 0x3f : 0);
  return Math.round(cuadros * ms * HZ / 1000);
}

/** Una página Ogg. `tipo`: 2 = la primera, 4 = la última, 0 = las demás. (También la usa el directo, directo.js) */
export function pagina(serie, nro, granulo, paquetes, tipo) {
  const lazos = [];
  for (const p of paquetes) {
    let n = p.length;
    while (n >= 255) { lazos.push(255); n -= 255; }
    lazos.push(n);
  }
  const cab = Buffer.alloc(27 + lazos.length);
  cab.write('OggS', 0, 'latin1');
  cab[4] = 0;
  cab[5] = tipo;
  cab.writeBigInt64LE(BigInt(granulo), 6);
  cab.writeUInt32LE(serie >>> 0, 14);
  cab.writeUInt32LE(nro >>> 0, 18);
  cab.writeUInt32LE(0, 22);
  cab[26] = lazos.length;
  for (let i = 0; i < lazos.length; i++) cab[27 + i] = lazos[i];
  const todo = Buffer.concat([cab, ...paquetes]);
  todo.writeUInt32LE(crcOgg(todo), 22);
  return todo;
}

/** Cuántos lazos (bytes de la tabla de segmentos) ocupa un paquete. */
export const lazosDe = (p) => Math.floor(p.length / 255) + 1;

export class PistaOpus {
  /**
   * @param {string} ruta  el .ogg que se escribe
   * @param {number} serie el número de serie del flujo (cualquiera, distinto por pista)
   */
  constructor(ruta, serie = (Math.random() * 0xffffffff) >>> 0, { huecos = HUECOS } = {}) {
    this.ruta = ruta;
    this.serie = serie;
    this.fd = fs.openSync(ruta, 'w');
    this.nro = 0;
    this.muestras = 0;          // cuántas muestras hay escritas (lo que dura la pista)
    this.ultimo = -Infinity;    // ms de la llegada del último paquete de verdad
    this.cola = [];
    this.bytes = 0;
    this.paquetes = 0;          // paquetes de voz (sin contar el relleno)
    this.huecos = huecos;
    this.perdidos = 0;          // 🕳️ muestras rellenadas adentro de una ráfaga (lo que se perdió en el camino)
    this.ancla = null;          // { ssrc, ts, m }: la marca de tiempo del paquete que está en la muestra `m`
    this.relleno = [];          // [{ m, k }] los rellenos que siguen en `cola` (su muestra y su lugar), por si el suyo llega tarde
    this.pausa = null;          // ⏩ { k, n }: el silencio de la última pausa corta, si sigue en `cola`
    this.atrasos = [];          // los últimos `DERIVA_PAQ` atrasos (ms de llegada − ms de la pista)
    const cabeza = Buffer.alloc(19);
    cabeza.write('OpusHead', 0, 'latin1');
    cabeza[8] = 1;              // versión
    cabeza[9] = 2;              // canales: Discord manda estéreo
    cabeza.writeUInt16LE(0, 10);        // pre-skip: no se sabe con qué se codificó, así que nada
    cabeza.writeUInt32LE(HZ, 12);
    cabeza.writeInt16LE(0, 16);
    cabeza[18] = 0;             // mapeo 0: mono o estéreo
    this._escribir(pagina(this.serie, this.nro++, 0, [cabeza], 2));
    const vendor = Buffer.from('underlegends grabador', 'utf8');
    const tags = Buffer.alloc(8 + 4 + vendor.length + 4);
    tags.write('OpusTags', 0, 'latin1');
    tags.writeUInt32LE(vendor.length, 8);
    vendor.copy(tags, 12);
    tags.writeUInt32LE(0, 12 + vendor.length);
    this._escribir(pagina(this.serie, this.nro++, 0, [tags], 0));
  }

  _escribir(b) {
    fs.writeSync(this.fd, b);
    this.bytes += b.length;
  }

  _volcar(tipo = 0) {
    if (!this.cola.length && tipo !== 4) return;
    this._escribir(pagina(this.serie, this.nro++, this.muestras, this.cola, tipo));
    this.cola = [];
    this.relleno = [];
    this.pausa = null;
  }

  _meter(p) {
    const lazos = this.cola.reduce((n, q) => n + lazosDe(q), 0);
    if (this.cola.length >= POR_PAGINA || lazos + lazosDe(p) > 255) this._volcar();
    this.cola.push(p);
    this.muestras += muestrasDe(p);
  }

  /** Rellena con silencio hasta `ms` desde el arranque (redondeando hacia abajo a 20 ms). */
  silencioHasta(ms) {
    const meta = Math.floor(ms * HZ / 1000);
    const n = Math.floor((meta - this.muestras) / 960);
    for (let i = 0; i < n; i++) this._meter(SILENCIO);
  }

  /** 🕳️ Rellena `falta` muestras perdidas adentro de una ráfaga (de a 20 ms). */
  _tapar(falta) {
    for (let n = Math.floor(falta / 960); n > 0; n--) {
      const m = this.muestras;
      this._meter(SILENCIO);
      this.relleno.push({ m, k: this.cola.length - 1 });
      this.perdidos += 960;
    }
  }

  /** 🕳️ Antes de escribir `p` en medio de una ráfaga: ¿falta audio? `false` si `p` ya no va al final (llegó tarde). */
  _enSuLugar(p, ms) {
    const r = p.rtp, A = this.ancla;
    if (r && A && A.ssrc === r.ssrc) {
      const va = A.m + ((r.ts - A.ts) | 0);                  // la resta con vuelta de 32 bits, con signo
      if (Math.abs(ms * HZ / 1000 - va) <= RTP_MARGEN_MS * HZ / 1000) {
        if (va >= this.muestras) { this._tapar(va - this.muestras); this._deriva(ms); return true; }
        // ya pasó su lugar: si sigue siendo un relleno de la página sin escribir, es suyo; si no, se descarta
        const x = this.relleno.findIndex((h) => Math.abs(h.m - va) < 480);
        if (x < 0 || muestrasDe(p) !== 960) return va > this.muestras - 480;
        const { k } = this.relleno[x];
        const lazos = this.cola.reduce((n, q) => n + lazosDe(q), 0);
        if (lazos - 1 + lazosDe(p) <= 255) { this.cola[k] = Buffer.from(p); this.paquetes++; this.perdidos -= 960; }
        this.relleno.splice(x, 1);
        return false;
      }
      this.ancla = null;                                     // la cuenta saltó: hasta la próxima ráfaga manda la llegada
    }
    this._deriva(ms);
    return true;
  }

  /** 🕳️ La red de seguridad, con marca o sin ella: lo que ninguno de los últimos `DERIVA_PAQ` paquetes recuperó, falta. */
  _deriva(ms) {
    this.atrasos.push(ms - this.muestras * 1000 / HZ);
    if (this.atrasos.length > DERIVA_PAQ) this.atrasos.shift();
    if (this.atrasos.length < DERIVA_PAQ) return;
    const menos = Math.min(...this.atrasos);
    if (menos < DERIVA_MS) return;
    const antes = this.muestras;
    this._tapar(menos * HZ / 1000);
    if (this.ancla) this.ancla.m += this.muestras - antes;
    this.atrasos = [];
  }

  /** ⏩ La pausa que no era: si este paquete llega antes de donde va la pista, le saca a la pausa lo que sobra. */
  _sobra(ms) {
    const h = this.pausa, de = this.muestras * 1000 / HZ - ms;
    if (!h || de < SOBRA_MS) return;
    const n = Math.min(h.n, Math.floor(de / 20));
    this.cola.splice(h.k, n);
    h.n -= n;
    this.muestras -= n * 960;
    if (this.ancla) this.ancla.m -= n * 960;
    for (const x of this.relleno) { x.k -= n; x.m -= n * 960; }
    if (h.n <= 0) this.pausa = null;
  }

  /** Un paquete de Discord que llegó a los `ms` del arranque. `p.rtp` (`{ssrc, seq, ts}`), si se sabe, dice su lugar. */
  agregar(p, ms) {
    if (!p || !p.length) return;
    const nueva = ms - this.ultimo > RAFAGA_MS;
    if (nueva) {
      const corta = this.huecos && ms - this.ultimo <= TRABADO_MS;
      if (corta) this._volcar();
      this.silencioHasta(ms);
      this.pausa = corta && this.cola.length ? { k: 0, n: this.cola.length } : null;
      this.ancla = null;
      this.atrasos = [];
    }
    this.ultimo = ms;
    if (this.huecos) {
      if (!nueva) this._sobra(ms);
      if (!nueva && !this._enSuLugar(p, ms)) return;
      const r = p.rtp;
      if (r && (!this.ancla || this.ancla.ssrc !== r.ssrc) && (nueva || this.ancla)) this.ancla = { ssrc: r.ssrc, ts: r.ts, m: this.muestras };
    }
    this.paquetes++;
    this._meter(Buffer.from(p));
  }

  /** Lo que dura la pista, en segundos. */
  get segundos() {
    return this.muestras / HZ;
  }

  cerrar() {
    if (this.fd == null) return;
    this._volcar(4);
    fs.closeSync(this.fd);
    this.fd = null;
  }
}
