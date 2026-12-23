// 🛡️ EL GUARDIÁN DE LOS BOTS DE MÚSICA DE DRA (22/12/2026). Dlx: *«hay que hacer algo para que la gente no use los bots de los 24/7…
// para que no lo muevan a otro canal»*, y *«la idea es que no haya 2 bots de música en el mismo canal»*.
//
//   · 🏠 CADA BOT 24/7 EN SU SALA: si aparece en otra porque alguien lo llamó con un comando, ULAYA lo devuelve. Si lo movió una
//     PERSONA del staff, se respeta (Dlx: *«esas 27 lo moverían por alguna razón, ¿no?»*) y vuelve cuando esa sala queda sin gente.
//   · 1️⃣ UN SOLO BOT DE MÚSICA POR SALA, sólo en la categoría de los cyphers (en los eventos no se mete): queda el que llegó último,
//     que es el respaldo cuando el primero falla (Dlx: *«en caso de que uno falle… para tener backup»*).
//     En una sala 24/7 se queda siempre su bot. Al que puso el staff tampoco se lo saca.
//
// Quién lo movió sale del registro de auditoría de DRA («Mover miembro»): un comando no deja nada ahí. ⚠️ Si el registro no
// contesta, no se toca nada. ⚠️ A un bot que se DESCONECTÓ no se lo puede volver a conectar: eso es un `/play` de Dlx.
// ⚠️ Como mucho `TOPE` arreglos por bot cada `TOPE_MIN` minutos: un bot que insiste en volver no es una pelea sin fin.
// `GUARDIA=0` en Railway lo apaga.
export const GUILD_DRA = '841017460341604382';

//: el bot de cada sala 24/7 (las mismas salas que `SALAS` en bot/salas.js)
export const CASA = new Map([
  ['1307641538502725643', '1575818733174136842'],   // MusicMan · boombap
  ['1190991820637868042', '1585003420014874674'],   // Wave · doble tempo
  ['945683386100514827', '1585002446483103774'],    // Nero · drill
  ['884800931819048980', '1575818727922999296'],    // Betty · mix
]);
//: los demás bots de música que hay en DRA. ULAYA y los que graban (Craig, Giarc) no son de música: no van acá
export const MUSICA = new Set([...CASA.keys(),
  '411916947773587456', '412347257233604609', '412347553141751808', '412347780841865216',   // Jockie y sus tres copias
  '424137718961012737', '616169470293049344', '724047481561809007',                         // Kashima, NezukoChan, Scathach
  '339926969548275722', '758528269678149642', '1130157682435821678', '369208607126061057']); // Bongo, Bongo Two, Munix, 24/7
export const CYPHERS = '1498325342170120323';   // 🎤 ╣ CYPHERS Y ENTRENAMIENTO ═
export const ESPERA_MS = 5000;                  // que el registro de auditoría alcance a tener el movimiento
export const TOPE = 3;
export const TOPE_MIN = 10;
const MOVER = 26;                               // MEMBER_MOVE

/**
 * Qué hay que hacer. `bots`: [{q, canal, desde}] los de música conectados; `gente`: Map canal → cuántas personas; `cyphers`: Set de
 * canales de la categoría; `staff`: Set de «bot:canal» que puso una persona. Devuelve [{q, a, por}] (`a` null = desconectar). Pura.
 */
export function decidir({ bots, gente, cyphers, staff }) {
  const out = [];
  const puesto = (b) => staff.has(b.q + ':' + b.canal);
  const quedan = [];
  for (const b of bots) {
    const casa = CASA.get(b.q);
    if (casa && b.canal !== casa && !(puesto(b) && (gente.get(b.canal) || 0) > 0)) out.push({ q: b.q, a: casa, por: 'casa' });
    else quedan.push(b);
  }
  const duenos = new Map([...CASA].map(([q, c]) => [c, q]));
  const salas = new Map();
  for (const b of quedan) if (cyphers.has(b.canal)) salas.set(b.canal, [...(salas.get(b.canal) || []), b]);
  for (const [canal, l] of salas) {
    // si el dueño viene de vuelta en esta misma pasada, también cuenta: la visita sale igual
    const vuelve = out.some((x) => x.a === canal && x.q === duenos.get(canal));
    if (l.length + (vuelve ? 1 : 0) < 2) continue;
    const peso = (b) => (duenos.get(canal) === b.q ? 0 : puesto(b) ? 1 : 2);
    l.sort((a, b) => peso(a) - peso(b) || b.desde - a.desde);
    for (const b of vuelve ? l : l.slice(1)) if (peso(b) === 2) out.push({ q: b.q, a: null, por: 'dos' });
  }
  return out;
}

/** El registro de «Mover miembro» tal como lo da Discord. ⚠️ discord.js tira `member_id` (a quién movieron): por eso va crudo. Pura. */
export function leerRegistro(r) {
  const bots = new Set(((r && r.users) || []).filter((u) => u.bot).map((u) => String(u.id)));
  return ((r && r.audit_log_entries) || []).map((e) => ({ t: Number(BigInt(e.id) >> 22n) + 1420070400000, bot: bots.has(String(e.user_id)),
    canal: String((e.options && e.options.channel_id) || ''), miembro: String((e.options && e.options.member_id) || ''), n: Number((e.options && e.options.count) || 1) }));
}
/**
 * ¿Alguna persona movió a este bot a este canal? Discord junta varios movimientos seguidos en UNA entrada, con la hora del primero y
 * sin decir a quién: ante esa duda, fue el staff y se respeta. Pura.
 */
export function loPusoAlguien(entradas, q, canal, desde) {
  return entradas.some((e) => !e.bot && e.canal === canal && (e.miembro ? e.miembro === q && e.t >= desde - 15000 : e.t >= desde - 600000));
}

export class Guardia {
  constructor({ client, anotar = () => {}, ahora = Date.now, esperar = (f, ms) => setTimeout(f, ms) }) {
    Object.assign(this, { client, anotar, ahora, esperar });
    this.desde = new Map();    // bot → {canal, t}: cuándo llegó a donde está
    this.staff = new Set();    // «bot:canal» que puso una persona
    this.mirado = new Set();   // «bot:canal» que ya se preguntó al registro
    this.hechos = new Map();   // bot → [ms] de los últimos arreglos
    this.pend = false;
    this.andando = false;
  }

  arrancar(evento) {
    this.client.on(evento, (antes, luego) => {
      try {
        const g = (luego && luego.guild) || (antes && antes.guild);
        if (!g || String(g.id) !== GUILD_DRA || (antes && luego && antes.channelId === luego.channelId)) return;
        // sólo interesa si se movió un bot de música, o si alguien se fue de donde hay un bot de visita
        if (MUSICA.has(String(luego.id)) || (antes && antes.channelId && this.haySalido(g, antes.channelId))) this.programar();
      } catch (e) { this.anotar('⚠️ guardia:', String((e && e.message) || e).slice(0, 120)); }
    });
    this.programar();
  }

  haySalido(g, canal) {
    return [...g.voiceStates.cache.values()].some((v) => v.channelId === canal && CASA.has(String(v.id)) && CASA.get(String(v.id)) !== canal);
  }

  programar() {
    if (this.pend) return;
    this.pend = true;
    this.esperar(() => { this.pend = false; this.revisar().catch((e) => this.anotar('⚠️ guardia:', String((e && e.message) || e).slice(0, 120))); }, ESPERA_MS);
  }

  foto(g) {
    const bots = [], gente = new Map(), t = this.ahora();
    for (const v of g.voiceStates.cache.values()) {
      const q = String(v.id);
      if (!v.channelId) continue;
      if (MUSICA.has(q)) {
        const d = this.desde.get(q);
        if (!d || d.canal !== v.channelId) this.desde.set(q, { canal: v.channelId, t });
        bots.push({ q, canal: v.channelId, desde: this.desde.get(q).t });
      } else if (!(v.member && v.member.user && v.member.user.bot)) gente.set(v.channelId, (gente.get(v.channelId) || 0) + 1);
    }
    // lo que ya no está ahí se olvida: si vuelve, se pregunta de nuevo
    const estan = new Set(bots.map((b) => b.q + ':' + b.canal));
    for (const s of [this.staff, this.mirado]) for (const k of [...s]) if (!estan.has(k)) s.delete(k);
    for (const q of [...this.desde.keys()]) if (!bots.some((b) => b.q === q)) this.desde.delete(q);
    const cyphers = new Set([...g.channels.cache.values()].filter((c) => String(c.parentId) === CYPHERS).map((c) => String(c.id)));
    return { bots, gente, cyphers, staff: this.staff };
  }

  async revisar() {
    if (this.andando) { this.programar(); return; }
    const g = this.client.guilds.cache.get(GUILD_DRA);
    if (!g) return;
    this.andando = true;
    try {
      let f = this.foto(g);
      const dudas = decidir(f).filter((x) => { const b = f.bots.find((y) => y.q === x.q); return b && !this.mirado.has(b.q + ':' + b.canal); });
      if (dudas.length) {
        const entradas = leerRegistro(await this.client.rest.get(`/guilds/${GUILD_DRA}/audit-logs?action_type=${MOVER}&limit=20`));   // si falla, no se toca nada
        for (const x of dudas) {
          const b = f.bots.find((y) => y.q === x.q);
          this.mirado.add(b.q + ':' + b.canal);
          if (loPusoAlguien(entradas, b.q, b.canal, b.desde)) this.staff.add(b.q + ':' + b.canal);
        }
        f = this.foto(g);   // mientras contestaba pudo cambiar
      }
      for (const x of decidir(f)) {
        const b = f.bots.find((y) => y.q === x.q);
        if (!this.mirado.has(b.q + ':' + b.canal)) { this.programar(); continue; }   // llegó recién: a la próxima pasada
        const t = this.ahora(), l = (this.hechos.get(x.q) || []).filter((y) => t - y < TOPE_MIN * 60000);
        if (l.length >= TOPE) continue;
        this.hechos.set(x.q, [...l, t]);
        const v = g.voiceStates.cache.get(x.q);
        if (!v || v.channelId !== b.canal) continue;
        const por = x.por === 'casa' ? 'Bot 24/7: vuelve a su sala' : 'Ya hay un bot de música en esta sala';
        try { await v.setChannel(x.a, por); this.anotar('🛡️ guardia:', x.q, x.por === 'casa' ? 'vuelve a su sala' : 'sale: ya había otro bot'); }
        catch (e) { this.anotar('⚠️ guardia: no pude mover', x.q, String((e && e.message) || e).slice(0, 80)); }
      }
    } finally { this.andando = false; }
  }
}
