// 🐉 LOS DROPS SALVAJES: CUÁNDO SE PRENDE UN CHAT (15/12/2026). El drop, los topes y quién lo reclama viven en el Worker
// (bot/drops_chat.js); esto sólo cuenta los mensajes del CHAT GENERAL de cada servidor y avisa cuando se prende.
//
// Dlx, 14/12/2026: *«si hay mucha actividad en un canal… suelta un drop. Y el primero que haga clic ahí lo reclama»*, y el
// 15/12: *«eso es para todos los tier 3, 2 y 1»*. El Worker descarta lo que no es de un socio.
//
// ⚠️ Sólo cuenta (quién y cuándo): no lee el texto, no guarda nada de nadie. ⚠️ El chat general se elige como en
// bot/chats.py (`chat_general()`): «general» antes que «chat» y que «charla» o «central», nunca de staff, bots ni medios.
// ⚠️ Un aviso por servidor cada `ENTRE_MS` como mucho: el Worker igual pone sus topes. `DROPS_CHAT=0` en Railway lo apaga.
import { Events } from 'discord.js';

//: se prende con `MENSAJES` mensajes de `PERSONAS` personas distintas en `VENTANA_MS`
// 🔥 25/12/2026, Dlx: «deben haber más drops de los chats activos». Eran 25 de 5: medido sobre los chats de los socios, con
// 15 de 4 caen casi el doble (17 → 30). Los topes del Worker siguen
export const MENSAJES = 15;
export const PERSONAS = 4;
export const VENTANA_MS = 10 * 60000;
export const ENTRE_MS = 60 * 60000;
const STAFF = /staff|moderat|admin|organiz/i;
const NO_CHAT = /\bbots?\b|comando|clip|meme|media|beat/;
const norm = (s) => String(s || '').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Los chats generales de un servidor: todos los que empatan en el mejor puesto. LKR tiene tres canales con «general» y se contaba
 *  sólo el primero, que no era el que se usa (25/12/2026). Cada uno se cuenta aparte, y el Drop cae en el que se prendió. Pura. */
export function chatsGenerales(canales) {
  const staff = new Set(canales.filter((c) => c.type === 4 && (STAFF.test(String(c.name || '').normalize('NFKD')) || /\bequipo\b/.test(norm(c.name)))).map((c) => String(c.id)));
  let mejores = [], puntos = 0;
  for (const c of canales) {
    if (c.type !== 0 || staff.has(String(c.parentId || c.parent_id || ''))) continue;
    const n = norm(c.name);
    if (STAFF.test(n) || NO_CHAT.test(n)) continue;
    const p = /\bgeneral\b/.test(n) ? 4 : /\bconversacion\b/.test(n) ? 3 : /\bchat\b/.test(n) ? 2 : /\bcharla\b|\bcentral\b/.test(n) ? 1 : 0;
    if (p > puntos) { mejores = [String(c.id)]; puntos = p; } else if (p && p === puntos) mejores.push(String(c.id));
  }
  return mejores;
}

/** ¿Se prendió? `eventos`: [{q, t}] de ese chat. Pura. */
export function prendido(eventos, ahora) {
  const vivos = eventos.filter((e) => ahora - e.t <= VENTANA_MS);
  return vivos.length >= MENSAJES && new Set(vivos.map((e) => e.q)).size >= PERSONAS;
}

export class DropsChat {
  constructor({ client, vigia, clave, anotar = () => {}, fetch: f = globalThis.fetch }) {
    Object.assign(this, { client, vigia, clave, anotar, fetch: f });
    this.eventos = new Map();   // canal → [{q, t}]
    this.ult = new Map();       // guild → último aviso
    this.chat = new Map();      // guild → [canales generales, cuándo se calculó]
  }

  generalesDe(guild, ahora) {
    const x = this.chat.get(guild.id);
    if (x && ahora - x[1] < 3600000) return x[0];
    let c = [];
    try { c = chatsGenerales([...guild.channels.cache.values()].map((ch) => ({ id: ch.id, type: ch.type, name: ch.name, parentId: ch.parentId }))); } catch (e) { c = []; }
    this.chat.set(guild.id, [c, ahora]);
    return c;
  }

  arrancar() {
    this.client.on(Events.MessageCreate, (m) => {
      try { this.recibir(m); } catch (e) { this.anotar('⚠️ drops del chat:', String((e && e.message) || e).slice(0, 120)); }
    });
  }

  recibir(m, ahora = Date.now()) {
    if (!m || !m.guild || !m.author || m.author.bot || m.webhookId) return;
    if (!this.generalesDe(m.guild, ahora).includes(m.channelId)) return;
    const xs = (this.eventos.get(m.channelId) || []).filter((e) => ahora - e.t <= VENTANA_MS);
    xs.push({ q: m.author.id, t: ahora });
    this.eventos.set(m.channelId, xs.slice(-200));
    if (!prendido(xs, ahora) || (this.ult.has(m.guild.id) && ahora - this.ult.get(m.guild.id) < ENTRE_MS)) return;
    this.ult.set(m.guild.id, ahora);
    this.eventos.set(m.channelId, []);
    this.avisar(m.guild.id, m.channelId).catch(() => {});
  }

  async avisar(g, c) {
    try {
      const r = await this.fetch(this.vigia + '/drop-chat', { method: 'POST', headers: { 'content-type': 'application/json', 'x-lg-ciclo': this.clave },
        body: JSON.stringify({ g, c }), signal: AbortSignal.timeout(10000) });
      const j = await r.json().catch(() => ({}));
      this.anotar('🐉 drops del chat:', j.id ? 'soltó uno (' + g + ')' : 'no: ' + (j.no || r.status));
    } catch (e) {
      this.anotar('⚠️ drops del chat: no pude avisar:', String((e && e.message) || e).slice(0, 80));
    }
  }
}
