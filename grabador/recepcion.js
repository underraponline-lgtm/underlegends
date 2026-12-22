// 📡 LO QUE LLEGA DE CADA PERSONA, ANTES DE SER AUDIO (19/12/2026). Dlx: *«llegó un rapero que no sé si no se le escuchó
// nada porque el beat seguía y el cambio de turno le llegó perfecto al otro rival»*. La causa de casi todos era del clip
// (batallas.js `asignarVacios()`), pero quedaban turnos sin un solo paquete de quien rapeaba, y la grabación no guardaba con
// qué saber si se silenció, si Discord no lo mandó o si llegó y no se pudo abrir. `@discordjs/voice` tira las dos cosas que
// lo dicen: el encabezado de cada paquete y los que no se pueden descifrar. Esto las toma, sin tocar la librería:
//   · `p.rtp = {ssrc, seq, ts}` en cada paquete: ogg.js pone cada uno en su lugar aunque se pierdan otros
//   · 🛟 UN PAQUETE QUE NO SE ABRE NO CORTA LA VOZ. La librería destruía el flujo de esa persona con el error, y se volvía a
//     abrir recién con el próximo «empezó a hablar», que sólo suena después de 100 ms de silencio: quien tiene el
//     micrófono siempre abierto, o rapea sin respirar, quedaba mudo hasta su próxima pausa. Ahora se descarta ESE paquete
//   · la cuenta, por persona: `{paq, rotos, tramos: [[ms, ms, n]]}`. Va en habla.json (`recepcion`), sin audio
// `RECEPCION=0` en Railway lo apaga.

//: dos paquetes rotos a menos de esto son el mismo tramo
export const ROTO_JUNTO_MS = 1000;
//: y como mucho estos tramos por persona (una noche entera rota no llena el habla.json)
export const ROTO_TRAMOS = 200;

/** El encabezado RTP de un mensaje de voz: `{ssrc, seq, ts}`. */
export function rtpDe(b) {
  return { seq: b.readUInt16BE(2), ts: b.readUInt32BE(4), ssrc: b.readUInt32BE(8) };
}

/** La cuenta de una grabación: qué llegó de cada uno y cuándo no se pudo abrir. */
export class Recepcion {
  constructor() { this.t = new Map(); }

  _de(id) {
    let x = this.t.get(String(id));
    if (!x) this.t.set(String(id), (x = { paq: 0, rotos: 0, tramos: [] }));
    return x;
  }

  bien(id) { this._de(id).paq++; }

  /** Un paquete de `id` que no se pudo abrir, a los `ms` de la grabación. `true` si es el primero de un tramo. */
  roto(id, ms) {
    const x = this._de(id), u = x.tramos[x.tramos.length - 1];
    x.rotos++;
    if (u && ms - u[1] <= ROTO_JUNTO_MS) { u[1] = Math.round(ms); u[2]++; return false; }
    if (x.tramos.length < ROTO_TRAMOS) x.tramos.push([Math.round(ms), Math.round(ms), 1]);
    return true;
  }

  /** Lo que va a habla.json: sólo de quien no se pudo abrir algo (`{id: {paq, rotos, tramos}}`). */
  json() { return Object.fromEntries([...this.t].filter(([, x]) => x.rotos)); }
}

/**
 * Le pone a `receiver` (el `VoiceReceiver` de @discordjs/voice) la marca de cada paquete y el salvavidas. `ms()`: la hora de
 * la grabación; `avisar(id, error)`: una vez por tramo. Si la librería cambió por dentro no hace nada y devuelve `false`.
 */
export function escucharConMarca(receiver, rec, ms, avisar = () => {}) {
  if (!receiver || typeof receiver.parsePacket !== 'function' || receiver._conMarca) return false;
  const abrir = receiver.parsePacket;
  receiver._conMarca = true;
  receiver.parsePacket = function conMarca(b, ...r) {
    const id = r[3];
    let p = null, error = null;
    try { p = abrir.call(this, b, ...r); } catch (e) { error = e; }
    try {
      if (p) {
        p.rtp = rtpDe(b);
        rec.bien(id);
      } else if (rec.roto(id, ms())) avisar(id, error);
    } catch (e) { /* la cuenta es un extra: el audio sigue */ }
    return p;                      // (sin audio: la librería no manda nada y el flujo queda abierto)
  };
  return true;
}
