// 👂 EL OÍDO EN VIVO, DEL LADO DEL GRABADOR (27/12/2026). El porqué y el camino entero, en bot/oido_vivo.js.
//
// Mientras graba, corta lo que se habla en FRASES —de cada persona, entre pausa y pausa— y las manda cifradas, cada par de
// segundos, para que la máquina de GitHub (bot/oido_vivo.py) entienda a quién llama el host. No transcribe ni decodifica nada: son los
// mismos paquetes que van a la grabación, así que casi no gasta CPU ni memoria.
//
// 🔒 SÓLO MANDA SI EL WORKER DICE QUE HAY UNA MÁQUINA ESCUCHANDO (`oido: true` en `/avisos/voz-vivo`), sólo lo que se está grabando, y
// cifrado (AES-256-GCM, la clave sale del token): donde espera unos segundos es un lugar público. El log dice cuántas, nunca de quién.
//
// 🎤 LO QUE SE RAPEA NO INTERESA: con música sonando, lo que pasa de `RAP_S` sin una pausa es una entrada, y se tira lo que falta de ella.
// Y si algo de acá falla, la frase se pierde y la grabación sigue: nada de esto se espera ni se reintenta.
import crypto from 'node:crypto';
import { pagina, muestrasDe, lazosDe, SILENCIO, HZ } from './ogg.js';

//: una pausa de este largo cierra la frase
export const PAUSA_MS = 900;
//: menos que esto es un «ajá» o un golpe del micrófono
export const MIN_MS = 500;
//: una frase más larga se corta acá y sigue en otra
export const RAP_S = 12;
//: si la música sonó hace menos que esto, hay beat
export const MUSICA_MS = 5000;
//: cada cuánto se manda lo juntado
export const TANDA_MS = 3000;
export const TANDA_MAX = 450 * 1024;
//: lo que dijo el Worker vale este rato (el latido de vivo.js es cada 60 s)
export const VALE_MS = 150 * 1000;

export const claveOido = (token) => crypto.createHash('sha256').update('lg-oido:' + String(token || '')).digest();
export function cifrar(clave, buf) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', clave, iv);
  return Buffer.concat([iv, c.update(buf), c.final(), c.getAuthTag()]);
}
/** Lo contrario (para la prueba: el de verdad lo hace bot/oido_vivo.py). */
export function descifrar(clave, buf) {
  const d = crypto.createDecipheriv('aes-256-gcm', clave, buf.subarray(0, 12));
  d.setAuthTag(buf.subarray(buf.length - 16));
  return Buffer.concat([d.update(buf.subarray(12, buf.length - 16)), d.final()]);
}

/** Los paquetes de una frase, en un ogg en memoria. */
export function oggDe(paquetes, serie = crypto.randomBytes(4).readUInt32LE(0)) {
  const cabeza = Buffer.alloc(19);
  cabeza.write('OpusHead', 0, 'latin1');
  cabeza[8] = 1; cabeza[9] = 2;
  cabeza.writeUInt32LE(HZ, 12);
  const tags = Buffer.alloc(16);
  tags.write('OpusTags', 0, 'latin1');
  const out = [pagina(serie, 0, 0, [cabeza], 2), pagina(serie, 1, 0, [tags], 0)];
  let nro = 2, m = 0, cola = [], lazos = 0;
  const volcar = (tipo) => { out.push(pagina(serie, nro++, m, cola, tipo)); cola = []; lazos = 0; };
  for (const p of paquetes) {
    const l = lazosDe(p);
    if (cola.length && (cola.length >= 50 || lazos + l > 255)) volcar(0);
    cola.push(p); lazos += l; m += muestrasDe(p);
  }
  if (cola.length) volcar(4);
  return Buffer.concat(out);
}

/** Un paquete para el Worker, sin cifrar: `[largo u32]{g, f: [{q, ms, d, n}]}[ogg][ogg]…` (`ms`: cuándo empezó, `d`: cuánto dura, `n`: bytes). */
export function paqueteDe(g, frases) {
  const oggs = frases.map((f) => oggDe(f.p));
  const cab = Buffer.from(JSON.stringify({ g: String(g), f: frases.map((f, i) => ({ q: f.q, ms: Math.round(f.ms), d: Math.round(f.d), n: oggs[i].length })) }), 'utf8');
  const largo = Buffer.alloc(4);
  largo.writeUInt32BE(cab.length);
  return Buffer.concat([largo, cab, ...oggs]);
}

export class OidoVivo {
  constructor({ token, vigia, claveCiclo, anotar = () => {}, fetch: f = (...a) => fetch(...a), ahora = () => Date.now() }) {
    Object.assign(this, { vigia, anotar, fetch: f, ahora });
    this.clave = claveOido(token);
    this.ciclo = claveCiclo;
    this.hasta = 0;            // hasta cuándo vale el «hay alguien escuchando»
    this.abiertas = new Map(); // 'g:id' -> la frase que se está diciendo
    this.listas = new Map();   // g -> las que esperan la tanda
    this.musica = new Map();   // g -> cuándo sonó
    this.n = { frases: 0, tandas: 0, fallas: 0 };
    this.avisado = 0;
  }

  get prendido() { return this.ahora() < this.hasta; }

  /** Lo que contestó `/avisos/voz-vivo`. */
  segun(r) {
    const antes = this.prendido;
    this.hasta = r && r.oido === true ? this.ahora() + VALE_MS : 0;
    if (this.prendido !== antes) this.anotar(this.prendido ? '👂 hay una máquina escuchando: mando lo que se habla' : `👂 nadie escucha: dejo de mandar (${this.n.frases} frases, ${this.n.fallas} fallas)`);
    if (!this.prendido) { this.abiertas.clear(); this.listas.clear(); }
  }

  /** Cada paquete de voz de la grabación. `musica`: lo mandó un bot de música. */
  paquete(g, id, p, musica) {
    const t = this.ahora();
    if (t >= this.hasta) return;
    if (musica) { this.musica.set(g, t); return; }
    const k = g + ':' + id;
    let f = this.abiertas.get(k);
    if (f && t - f.ult > PAUSA_MS) { this.cerrar(k, f); f = null; }
    if (!f) { f = { g, q: String(id), ms: t, ult: t, d: 0, p: [], rap: false, largo: 0 }; this.abiertas.set(k, f); }
    // el hueco de media palabra se rellena: pegadas, dos sílabas suenan a otra cosa
    const hueco = Math.min(PAUSA_MS, t - f.ms - f.d);
    const dur = (muestrasDe(p) * 1000) / HZ;
    f.ult = t;
    if (f.rap) return;
    if (hueco > 60) for (let h = 0; h + 20 <= hueco; h += 20) { f.p.push(SILENCIO); f.d += 20; }
    f.p.push(p);
    f.d += dur;
    if (f.d >= RAP_S * 1000) {
      const rap = t - (this.musica.get(g) || -Infinity) < MUSICA_MS;
      if (rap) { f.p = []; f.rap = true; return; }
      this.cerrar(k, f);
    }
  }

  cerrar(k, f) {
    this.abiertas.delete(k);
    if (f.rap || f.d < MIN_MS) return;
    if (!this.listas.has(f.g)) this.listas.set(f.g, []);
    this.listas.get(f.g).push(f);
  }

  /** Cada `TANDA_MS`: cierra las frases que ya terminaron y manda lo juntado de cada servidor. */
  async tanda() {
    if (!this.prendido) return;
    const t = this.ahora();
    for (const [k, f] of [...this.abiertas]) if (t - f.ult > PAUSA_MS) this.cerrar(k, f);
    const listas = [...this.listas];
    this.listas.clear();
    await Promise.all(listas.map(async ([g, fs]) => {
      // con un atasco se queda lo último: lo viejo ya no sirve para avisar
      let peso = 0;
      const van = [];
      for (const f of fs.reverse()) { peso += f.p.reduce((s, x) => s + x.length + 1, 0); if (peso > TANDA_MAX) break; van.unshift(f); }
      if (!van.length) return;
      try {
        const r = await this.fetch(this.vigia + '/avisos/oido-trozo', { method: 'POST', body: cifrar(this.clave, paqueteDe(g, van)),
          headers: { 'content-type': 'application/octet-stream', 'x-lg-ciclo': this.ciclo }, signal: AbortSignal.timeout(6000) });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        this.n.frases += van.length;
        this.n.tandas++;
      } catch (e) {
        this.n.fallas++;
        if (t - this.avisado > 5 * 60000) { this.avisado = t; this.anotar('⚠️ el oído en vivo no pudo mandar:', String(e.message || e).slice(0, 80)); }
      }
    }));
  }

  arrancar() { this.reloj = setInterval(() => { this.tanda().catch(() => {}); }, TANDA_MS); this.reloj.unref?.(); }
  parar() { clearInterval(this.reloj); this.hasta = 0; this.abiertas.clear(); this.listas.clear(); }
}
