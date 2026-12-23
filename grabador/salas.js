// 🎤 LAS SALAS DE CYPHER: QUIÉN ESTÁ Y EN QUÉ ORDEN LLEGÓ (14/12/2026). El turno en el apodo, el panel y los botones viven en
// el Worker (bot/salas.js); esto sólo mira los estados de voz —que este bot ya tiene todo el día— y le cuenta al Worker, por cada sala
// que cambió, quiénes están (sin bots) y a qué hora entró cada uno: el primero que entró es el líder.
//
// Dlx, 14/12/2026: *«que cada canal de voz tenga su panel… en el cypher, si alguien se une, que se muestre su turno al rapear:
// el líder es el número 1, el segundo que se une es el 2…»*.
//
// ⚠️ SÓLO DRA y sólo sus canales de voz que se llaman «cypher» o «24/7» (`esSala()`): el 1v1, el Rey de la Pista, la charla, los de
// staff y la reunión del equipo de cyphers no son salas. ⚠️ Como mucho un envío por sala cada `ENTRE_MS` (alguien que entra y sale diez veces no son diez
// envíos), y nada que no cambió. `SALAS=0` en Railway lo apaga.
import { Events } from 'discord.js';

export const GUILD_DRA = '841017460341604382';
export const ENTRE_MS = 4000;
const TIPOS_VOZ = new Set([2, 13]);
/** ¿Es una sala de cypher? Un canal de voz de DRA con «cypher» o «24/7» en el nombre. Pura. */
//: «24/7» desde el 22/12/2026: Dlx le cambió el nombre a «cypher avanzado» por «【🔥】boombap 24/7» y la sala se quedó sin turnos
//: ⚠️ «🔊 Reunión cyphers» (la del equipo, herramientas/cyphers_area.py) NO es una sala: ahí no se tocan apodos
export const esSala = (ch) => { const n = String((ch && ch.name) || '').normalize('NFKD'); return !!ch && TIPOS_VOZ.has(ch.type) && /cypher|24\s*\/\s*7/i.test(n) && !/reuni/i.test(n); };

/** La gente de una sala (sin bots), con su hora de llegada (`llegadas`: Map id → ms). Pura sobre lo que se le pasa. */
export function genteDe(miembros, llegadas, ahora) {
  const out = [];
  for (const m of miembros) {
    if (!m || !m.id || (m.user && m.user.bot)) continue;
    if (!llegadas.has(m.id)) llegadas.set(m.id, ahora);
    // `k`: el apodo de hoy (null si no tiene), para devolvérselo al salir: el turno va en el apodo, «🎤1 · Valen» (bot/salas.js)
    out.push({ q: String(m.id), n: String((m.user && (m.user.globalName || m.user.username)) || m.displayName || 'alguien').slice(0, 40),
      k: m.nickname || '', t: llegadas.get(m.id) });
  }
  return out.sort((a, b) => a.t - b.t);
}

export class Salas {
  constructor({ client, vigia, clave, anotar = () => {}, fetch: f = globalThis.fetch }) {
    Object.assign(this, { client, vigia, clave, anotar, fetch: f });
    this.llegadas = new Map();   // canal → Map(id → ms)
    this.pendientes = new Map(); // canal → timeout
    this.ult = new Map();        // canal → lo último que se mandó
    this.envios = { ok: 0, fallas: 0 };
  }

  arrancar() {
    this.client.on(Events.VoiceStateUpdate, (antes, ahora) => {
      try {
        for (const vs of [antes, ahora]) {
          if (!vs || !vs.channelId || String(vs.guild && vs.guild.id) !== GUILD_DRA) continue;
          const ch = vs.guild.channels.cache.get(vs.channelId);
          if (esSala(ch)) this.programar(ch);
        }
        // el que se fue de una sala pierde su hora de llegada en esa sala
        if (antes && antes.channelId && antes.channelId !== (ahora && ahora.channelId)) {
          const l = this.llegadas.get(antes.channelId);
          if (l) l.delete(antes.id);
        }
      } catch (e) { this.anotar('⚠️ salas:', String((e && e.message) || e).slice(0, 120)); }
    });
    // al arrancar, las salas que ya tienen gente (el orden de antes del reinicio no se sabe: queda el que dé Discord)
    const g = this.client.guilds.cache.get(GUILD_DRA);
    if (g) for (const ch of g.channels.cache.values()) if (esSala(ch) && ch.members && ch.members.size) this.programar(ch);
  }

  programar(ch) {
    if (this.pendientes.has(ch.id)) return;
    this.pendientes.set(ch.id, setTimeout(() => { this.pendientes.delete(ch.id); this.mandar(ch).catch(() => {}); }, ENTRE_MS));
  }

  async mandar(ch) {
    const l = this.llegadas.get(ch.id) || new Map();
    this.llegadas.set(ch.id, l);
    const gente = genteDe([...(ch.members || new Map()).values()], l, Date.now());
    const cuerpo = JSON.stringify({ c: String(ch.id), n: String(ch.name || ''), gente });
    const firma = JSON.stringify(gente.map((x) => x.q));
    if (this.ult.get(ch.id) === firma) return;
    try {
      const r = await this.fetch(this.vigia + '/sala', { method: 'POST', headers: { 'content-type': 'application/json', 'x-lg-ciclo': this.clave },
        body: cuerpo, signal: AbortSignal.timeout(10000) });
      if (!r.ok) throw new Error('contestó ' + r.status);
      this.ult.set(ch.id, firma);
      this.envios.ok++;
    } catch (e) {
      this.envios.fallas++;
      this.anotar('⚠️ salas: no pude contarle al Worker de ' + ch.name + ':', String((e && e.message) || e).slice(0, 80));
    }
  }
}
