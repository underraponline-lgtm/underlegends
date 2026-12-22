// 🙋 «PRESÉNTATE», LA PARTE QUE ESCUCHA (28/11/2026). En •「🙋」preséntate de DRA la gente escribe quién es: esto le
// manda cada mensaje al Worker (`/presentate`, con la clave del ciclo, como el recibidor), que decide (bot/presentate.js:
// si es una presentación de verdad, el drop, lo que va a su buzón) y devuelve qué reacción ponerle. 📬 EN EL CANAL NO SE
// PUBLICA NADA (28/11/2026, Dlx: «que este mensaje no aparezca en preséntate. La cosa es que la gente vea las presentaciones
// de los demás»): sólo la reacción (👋 a una presentación, 📌 a «hola soy nuevo»: el panel fijado lo explica). Lo suyo
// (su carta, su drop, sus próximos pasos) ya lo dejó el Worker en su buzón. Y junta los avisos para •「🚪」recibidor: de
// día y de a tandas, un aviso por minuto como mucho, igual que la bienvenida (grabador/bienvenida.js `HORAS` y `VENTANA_MS`).
//
// ⚠️ APAGADO POR DEFECTO: `PRESENTATE=1` en Railway lo prende. Pide Message Content (como el recibidor).
//
// LO QUE NI SE MIRA (barato, en este orden): otro servidor, otro canal, bots, webhooks y mensajes del sistema, vacío o de
// más de `MAX_TEXTO` letras, una respuesta a otra persona o un mensaje que menciona a alguien (eso es charla: «¡bienvenido
// @x!»), y los frenos: un mensaje por persona cada 10 min y `CANAL_HORA` por hora en el canal (el Worker además tiene los
// suyos, que sobreviven a un reinicio). El canal ya tiene modo lento de 300 s.
// ⚠️ ANTES DE REACCIONAR SE MIRAN LOS PERMISOS DEL CANAL: cada 403 cuenta contra la IP de Railway.
// ⚠️ EN EL LOG, SÓLO NÚMEROS: nunca el texto ni el nombre de nadie.
import { norma, Freno } from './recibidor.js';
// 📌 el panel de abajo, con sus dos versiones (lo arma herramientas/presentate_panel.py --abajo)
import * as PANEL from './presentate_panel.js';
import { deDia, VENTANA_MS } from './bienvenida.js';
// 🎀 la copia del grabador de bot/deco.js (el grabador se despliega sin bot/)
import * as D from './deco.js';

export const GUILD_DRA = '841017460341604382';
//: ◢◤🏴◥◣ Miembro: el verificado de DRA (= `ROL_MIEMBRO` de bot/presentate.js; bot/presentate_prueba.mjs mira que sean iguales)
export const ROL_MIEMBRO = '1101257512273055745';
export const MAX_TEXTO = 2000;
export const PERSONA_MS = 10 * 60 * 1000;
export const CANAL_HORA = 30;
//: cuántas personas de un aviso llevan sus botones (una fila cada una); con más, sólo la lista (como la bienvenida)
export const AVISO_FILAS = 4;
export const COLOR_AVISO = 0x29B298;
const API = 'https://discord.com/api/v10';
const SNOW = /^\d{15,22}$/;
const V2 = 1 << 15;
// ver el canal, reaccionar y leer el historial (para reaccionar a un mensaje); en el aviso, ver y escribir
const PERMISOS = [1n << 10n, 1n << 6n, 1n << 16n];
//: las reacciones que puede pedir el Worker (`REACCION` de bot/presentate.js): ninguna otra
export const REACCIONES = ['👋', '📌'];
const PERMISOS_AVISO = [1n << 10n, 1n << 11n];

/**
 * Los canales que importan, de la lista de canales de DRA (`[{id, name, type}]`): el que escucha (termina en
 * `presentate`), el de los recibidores, y los de los links de la respuesta. Por nombre: los emojis cambian, el final no.
 */
export function resolver(canales) {
  const r = { escucha: '', aviso: '', verificar: '', eventos: '', nuevos: '', primeros: '', conversacion: '', crews: '' };
  let eventos = '';
  for (const c of canales || []) {
    if (!c) continue;
    const n = norma(c.name);
    if (c.type === 2 || c.type === 13) { if (!r.primeros && n.endsWith('primerospasos')) r.primeros = String(c.id); continue; }
    if (c.type === 15) { if (!r.crews && n.endsWith('crews')) r.crews = String(c.id); continue; }
    if (c.type !== 0 && c.type !== 5) continue;
    if (!r.escucha && n.endsWith('presentate')) r.escucha = String(c.id);
    // 🔔 los avisos del bot van al canal privado del equipo (14/12/2026, Dlx: el recibidor es público y para que el staff
    // salude, «no que el bot spamee mensajes ahí»); el recibidor queda sólo si todavía no existe «avisos-nuevos»
    if (n.includes('avisosnuevos')) r.aviso = String(c.id);
    else if (!r.aviso && n.includes('recibidor')) r.aviso = String(c.id);
    if (!r.verificar && n.endsWith('verificateaqui')) r.verificar = String(c.id);
    if (!r.nuevos && (n.endsWith('eventonuevos') || n.endsWith('eventosnuevos'))) r.nuevos = String(c.id);
    if (!r.conversacion && n.endsWith('conversacion')) r.conversacion = String(c.id);
    if (!r.crews && n.endsWith('crews')) r.crews = String(c.id);
    if (!r.eventos && n.endsWith('eventoshoy')) r.eventos = String(c.id);
    if (!eventos && n.endsWith('eventos')) eventos = String(c.id);
  }
  if (!r.eventos) r.eventos = eventos;
  return r;
}

/** Lo que escribió la persona (el AKA, el país), sin que pueda mencionar a nadie ni romper el markdown */
export const limpio = (s, n = 32) => String(s || '').replace(/[<>@#]/g, '').replace(/\s+/g, ' ').trim().slice(0, n)
  .replace(/([\\*_~|`])/g, '\\$1');
const QUE_BUSCA = { competir: 'competir', aprender: 'aprender', cypher: 'cypher', comunidad: 'comunidad' };
const canalUrl = (g, c) => 'https://discord.com/channels/' + g + '/' + c;
const T = (content) => ({ type: 10, content });

/**
 * 🙋 El aviso para •「🚪」recibidor, de una o de varias presentaciones (`[{nuevo, msg, canal, aka, pais, busca}]`): quién, su
 * AKA, su país y qué busca, y por persona (hasta `AVISO_FILAS`) «Lo recibo yo» (`rcb:<mensaje>`, el del recibidor),
 * «Saludar» (`rsal:`) e «Ir al mensaje». No suena nadie.
 */
export function avisoMsg(es, g = GUILD_DRA) {
  const xs = (es || []).filter((e) => e && SNOW.test(String(e.nuevo)) && SNOW.test(String(e.msg)) && SNOW.test(String(e.canal)));
  if (!xs.length) return null;
  const titulo = xs.length === 1 ? '### 🙋 Se presentó <@' + xs[0].nuevo + '>' : '### 🙋 Se presentaron ' + xs.length + ' personas';
  const linea = (e) => ['<@' + e.nuevo + '>', e.aka ? 'AKA **' + limpio(e.aka) + '**' : '', e.pais ? limpio(e.pais, 24) : '',
    (e.busca || []).length ? 'busca ' + e.busca.map((b) => QUE_BUSCA[b]).filter(Boolean).join(', ') : ''].filter(Boolean).join(' · ');
  const dentro = [T(titulo), T(D.puntos(xs.map(linea), { g })),
    T('-# El bot ya ' + (xs.length === 1 ? 'le' : 'les') + ' contestó en <#' + xs[0].canal + '>. ' + (xs.length === 1 ? 'Recíbelo' : 'Recíbelos')
      + ' tú también 🙌')];
  // con varios, cada «Lo recibo yo» dice a quién: su AKA, o su lugar en la lista (una etiqueta no puede mencionar)
  const filas = xs.slice(0, AVISO_FILAS).map((e, i) => ({ type: 1, components: [
    { type: 2, style: 3, label: xs.length === 1 ? 'Lo recibo yo' : 'Recibo a ' + (limpio(e.aka, 20).replace(/\\/g, '') || 'la ' + (i + 1) + '.ª'),
      custom_id: 'rcb:' + e.msg, emoji: { name: '✋' } },
    { type: 2, style: 1, label: 'Saludar', custom_id: 'rsal:' + e.nuevo + ':' + (SNOW.test(String(e.saludo || '')) ? e.saludo : e.canal), emoji: { name: '👋' } },
    { type: 2, style: 5, label: 'Ir al mensaje', url: canalUrl(g, e.canal) + '/' + e.msg, emoji: { name: '↗️' } },
  ] }));
  return { flags: V2, components: [{ type: 17, accent_color: COLOR_AVISO, components: dentro }, ...filas], allowed_mentions: { parse: [] } };
}

/** ¿Es charla y no una presentación? Una respuesta a otra persona, o un mensaje que menciona a alguien (que no sea el bot) */
export function esCharla(m, yo) {
  const r = m && m.mentions && m.mentions.repliedUser;
  if (r && String(r.id) !== String(yo)) return true;
  const us = m && m.mentions && m.mentions.users;
  if (us && typeof us.some === 'function') return us.some((u, id) => String(id || (u && u.id)) !== String(yo));
  if (us && typeof us.keys === 'function') return [...us.keys()].some((id) => String(id) !== String(yo));
  return false;
}

export class Presentate {
  /** `programar(fn, ms)` y `ahora()` se pueden cambiar en la prueba */
  constructor({ client, token, vigia, clave, anotar, programar, ahora }) {
    Object.assign(this, { client, token, vigia, clave, anotar: anotar || (() => {}) });
    this.programar = programar || ((fn, ms) => { const t = setTimeout(fn, ms); if (t.unref) t.unref(); return t; });
    this.ahora = ahora || (() => Date.now());
    this.c = resolver([]);
    this.persona = new Freno(PERSONA_MS);
    this.horas = [];         // las horas de lo que se le mandó al Worker en la última hora (el tope del canal)
    this.porAvisar = [];
    this.tAviso = null;
    this.cuenta = { consultas: 0, respuestas: 0, avisos: 0, fallas: 0 };
  }

  /** Vuelve a buscar los canales de DRA (al arrancar y cada vez que se crea, cambia o borra un canal) */
  canales() {
    const g = this.client.guilds && this.client.guilds.cache && this.client.guilds.cache.get(GUILD_DRA);
    this.c = g ? resolver([...g.channels.cache.values()].map((x) => ({ id: x.id, name: x.name, type: x.type }))) : resolver([]);
    return this.c;
  }

  /** Un mensaje del Gateway. Nunca tira: lo que falla queda anotado, sin el texto */
  async recibir(m) {
    try {
      if (!m || !m.guild || m.guild.id !== GUILD_DRA || !m.channel || !this.c.escucha || m.channel.id !== this.c.escucha) return;
      if (!m.author || m.author.bot || m.webhookId || m.system) return;
      const texto = String(m.content || '');
      if (!texto.trim() || texto.length > MAX_TEXTO) return;
      const yo = this.client.user && this.client.user.id;
      if (esCharla(m, yo)) return;
      const t = this.ahora();
      const quien = String(m.author.id);
      if (!this.persona.puede(quien, t)) return;
      while (this.horas.length && t - this.horas[0] >= 3600000) this.horas.shift();
      if (this.horas.length >= CANAL_HORA) return;
      const me = m.guild.members && m.guild.members.me;
      const perm = me && m.channel.permissionsFor ? m.channel.permissionsFor(me) : null;
      if (!perm || !perm.has(PERMISOS)) return;
      this.persona.marcar(quien, t);
      this.horas.push(t);
      this.cuenta.consultas++;
      const roles = m.member && m.member.roles && m.member.roles.cache;
      const miembro = !!(roles && typeof roles.has === 'function' && roles.has(ROL_MIEMBRO));
      const r = await fetch(this.vigia + '/presentate', {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-lg-ciclo': this.clave },
        body: JSON.stringify({ g: GUILD_DRA, canal: m.channel.id, autor: quien, msg: m.id, texto, miembro,
          links: { verificar: this.c.verificar, eventos: this.c.eventos, nuevos: this.c.nuevos, primeros: this.c.primeros,
            conversacion: this.c.conversacion, crews: this.c.crews } }),
        signal: AbortSignal.timeout(15000),
      });
      const d = r.ok ? await r.json().catch(() => null) : null;
      if (!d || !d.ok) { this.cuenta.fallas++; this.anotar('⚠️ preséntate: el Worker no contestó', r.status); return; }
      if (!REACCIONES.includes(d.reaccion)) return;
      if (await this.reaccionar(m.channel.id, m.id, d.reaccion)) this.cuenta.respuestas++;
      if (d.aviso && this.c.aviso && deDia(t)) {
        this.porAvisar.push(d.aviso);
        if (!this.tAviso) this.tAviso = this.programar(() => { this.tAviso = null; this.avisar().catch(() => {}); }, VENTANA_MS);
      }
      this.anotar(`🙋 preséntate: reaccioné a una (${String(d.estado || '?').slice(0, 12)}${d.pago ? ' · drop ' + String(d.pago).slice(0, 12) : ''})`
        + ` · van ${this.cuenta.respuestas} desde que arranqué`);
    } catch (e) {
      this.cuenta.fallas++;
      this.anotar('⚠️ preséntate:', String((e && e.message) || e).slice(0, 120));
    }
  }

  /** El aviso a los Recibidores: los que se juntaron en el último minuto, en uno (25 como mucho; los otros, al siguiente) */
  async avisar() {
    const es = this.porAvisar.splice(0, 25);
    if (this.porAvisar.length && !this.tAviso) this.tAviso = this.programar(() => { this.tAviso = null; this.avisar().catch(() => {}); }, VENTANA_MS);
    const msg = avisoMsg(es);
    if (!msg || !this.c.aviso) return;
    if (await this.publicar(this.c.aviso, msg, PERMISOS_AVISO)) this.cuenta.avisos++;
  }

  /** Le pone la reacción `emo` a su mensaje (lo único que el bot hace en el canal) y devuelve si se pudo */
  async reaccionar(canal, msg, emo) {
    if (!SNOW.test(String(canal || '')) || !SNOW.test(String(msg || ''))) return false;
    try {
      const r = await fetch(`${API}/channels/${canal}/messages/${msg}/reactions/${encodeURIComponent(emo)}/@me`, {
        method: 'PUT', headers: { Authorization: 'Bot ' + this.token }, signal: AbortSignal.timeout(10000) });
      if (!r.ok) { this.cuenta.fallas++; this.anotar('⚠️ preséntate: Discord no dejó reaccionar', r.status); return false; }
      return true;
    } catch (e) {
      this.cuenta.fallas++;
      this.anotar('⚠️ preséntate:', String((e && e.message) || e).slice(0, 120));
      return false;
    }
  }

  /** Publica y devuelve si se pudo. Mira los permisos antes: cada 403 cuenta contra la IP. */
  async publicar(canal, cuerpo, permisos) {
    if (!SNOW.test(String(canal || ''))) return false;
    const g = this.client.guilds && this.client.guilds.cache && this.client.guilds.cache.get(GUILD_DRA);
    const ch = g && g.channels.cache.get(canal);
    const me = g && g.members.me;
    const perm = ch && me && ch.permissionsFor ? ch.permissionsFor(me) : null;
    if (!perm || !perm.has(permisos)) { this.cuenta.fallas++; this.anotar('⚠️ preséntate: no tengo permiso para escribir en un canal'); return false; }
    try {
      const r = await fetch(`${API}/channels/${canal}/messages`, {
        method: 'POST', headers: { 'content-type': 'application/json', Authorization: 'Bot ' + this.token },
        body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(10000),
      });
      if (!r.ok) { this.cuenta.fallas++; this.anotar('⚠️ preséntate: Discord no dejó publicar', r.status); return false; }
      return true;
    } catch (e) {
      this.cuenta.fallas++;
      this.anotar('⚠️ preséntate:', String((e && e.message) || e).slice(0, 120));
      return false;
    }
  }
}

// ═══ 📌 EL PANEL SIEMPRE ABAJO (28/11/2026) ═════════════════════════════════════════════════════════════════════════
// Dlx: «Eso de preséntate que sea un sticky message, y no pongas la imagen o borra el texto, estoy pensando en cuál». El
// fijado se queda (está en los fijados); además, después de cada mensaje del canal —una presentación escrita o la que publica
// el formulario— el bot vuelve a poner el panel al final y BORRA EL SUYO DE ANTES (sólo los suyos: nunca toca uno ajeno ni
// el fijado). Así lo primero que ve quien entra es cómo presentarse, debajo de lo que escribieron los demás.
// · Las dos versiones y cuál sale (`MODO`) vienen de grabador/presentate_panel.js (herramientas/presentate_panel.py --abajo).
// · Espera `ABAJO_ESPERA_MS` sin mensajes nuevos y baja uno por `ABAJO_ENTRE_MS` como mucho: una oleada no es un panel por
//   mensaje. El canal tiene modo lento de 300 s, así que casi siempre es uno por presentación.
// · No necesita leer el texto (no pide Message Content): sólo mira que hubo un mensaje. Prendido salvo `PANEL_ABAJO=0`.
// · Sin memoria entre reinicios: antes de publicar mira los últimos `ABAJO_MIRA` mensajes y borra los paneles suyos que
//   haya (los reconoce por «Presentarme», `prs:modal`), así un reinicio no deja dos.
export const ABAJO_ESPERA_MS = 15 * 1000;
export const ABAJO_ENTRE_MS = 60 * 1000;
export const ABAJO_MIRA = 30;
const PERMISOS_ABAJO = [1n << 10n, 1n << 11n, 1n << 16n];
/** ¿Es un panel de abajo del bot? (suyo, con «Presentarme» y no fijado: el fijado es el original y se queda). Pura. */
export function esPanelAbajo(m, yo) {
  if (!m || !yo) return false;
  const autor = m.author && (m.author.id || m.author);
  if (String(autor) !== String(yo) || m.pinned) return false;
  try { return JSON.stringify(m.components || []).includes('"prs:modal"'); } catch (e) { return false; }
}
/** El cuerpo que se publica: la versión de `MODO`, o la de texto si ésa no está. `null` sin panel. Pura. */
export function cuerpoAbajo(P = PANEL) {
  const vs = (P && P.VERSIONES) || {};
  return vs[P && P.MODO] || vs.sin_imagen || null;
}

export class PanelAbajo {
  constructor({ client, token, anotar, programar, ahora, panel }) {
    Object.assign(this, { client, token, anotar: anotar || (() => {}) });
    this.programar = programar || ((fn, ms) => { const t = setTimeout(fn, ms); if (t.unref) t.unref(); return t; });
    this.ahora = ahora || (() => Date.now());
    this.cuerpo = cuerpoAbajo(panel || PANEL);
    this.canal = '';
    this.t = null;
    this.ultima = 0;
    this.yendo = false;
    this.cuenta = { bajados: 0, borrados: 0, fallas: 0 };
  }

  /** El canal que termina en `presentate` (por nombre, como `resolver()`) */
  canales() {
    const g = this.client.guilds && this.client.guilds.cache && this.client.guilds.cache.get(GUILD_DRA);
    this.canal = g ? resolver([...g.channels.cache.values()].map((x) => ({ id: x.id, name: x.name, type: x.type }))).escucha : '';
    return this.canal;
  }

  /** Un mensaje del Gateway: si es del canal y no es un panel suyo, programa bajar el panel. Nunca tira */
  recibir(m) {
    try {
      if (!this.cuerpo || !m || !m.guild || m.guild.id !== GUILD_DRA || !m.channel || !this.canal || m.channel.id !== this.canal) return;
      const yo = this.client.user && this.client.user.id;
      if (esPanelAbajo(m, yo) || m.system) return;
      if (this.t) clearTimeout(this.t);
      const falta = Math.max(ABAJO_ESPERA_MS, this.ultima + ABAJO_ENTRE_MS - this.ahora());
      this.t = this.programar(() => { this.t = null; this.bajar().catch(() => {}); }, falta);
    } catch (e) {
      this.cuenta.fallas++;
    }
  }

  async pedir(ruta, op = {}) {
    return fetch(API + ruta, Object.assign({ signal: AbortSignal.timeout(10000) }, op, {
      headers: Object.assign({ Authorization: 'Bot ' + this.token }, op.body ? { 'content-type': 'application/json' } : {}) }));
  }

  /** Publica el panel al final y borra los suyos de antes. Si lo último del canal ya es su panel, nada */
  async bajar() {
    if (this.yendo || !this.cuerpo || !SNOW.test(String(this.canal || ''))) return false;
    this.yendo = true;
    try {
      const g = this.client.guilds && this.client.guilds.cache && this.client.guilds.cache.get(GUILD_DRA);
      const ch = g && g.channels.cache.get(this.canal);
      const me = g && g.members.me;
      const perm = ch && me && ch.permissionsFor ? ch.permissionsFor(me) : null;
      if (!perm || !perm.has(PERMISOS_ABAJO)) { this.cuenta.fallas++; this.anotar('⚠️ panel de preséntate: sin permiso en el canal'); return false; }
      const yo = this.client.user && this.client.user.id;
      const r = await this.pedir(`/channels/${this.canal}/messages?limit=${ABAJO_MIRA}`);
      if (!r.ok) { this.cuenta.fallas++; this.anotar('⚠️ panel de preséntate: no pude leer el canal', r.status); return false; }
      const ms = await r.json().catch(() => []);
      const viejos = (Array.isArray(ms) ? ms : []).filter((m) => esPanelAbajo(m, yo));
      // lo último del canal ya es su panel: no se repite (y se limpian los de más arriba, si quedó alguno)
      if (ms[0] && esPanelAbajo(ms[0], yo)) {
        for (const v of viejos.slice(1)) await this.borrar(v.id);
        return false;
      }
      const p = await this.pedir(`/channels/${this.canal}/messages`, { method: 'POST', body: JSON.stringify(this.cuerpo) });
      if (!p.ok) { this.cuenta.fallas++; this.anotar('⚠️ panel de preséntate: Discord no dejó publicar', p.status); return false; }
      this.ultima = this.ahora();
      this.cuenta.bajados++;
      for (const v of viejos) await this.borrar(v.id);
      this.anotar(`📌 panel de preséntate: abajo otra vez · van ${this.cuenta.bajados} desde que arranqué`);
      return true;
    } catch (e) {
      this.cuenta.fallas++;
      this.anotar('⚠️ panel de preséntate:', String((e && e.message) || e).slice(0, 120));
      return false;
    } finally {
      this.yendo = false;
    }
  }

  /** Borra UN panel suyo (sólo se llama con los que `esPanelAbajo()` reconoció como del bot) */
  async borrar(id) {
    if (!SNOW.test(String(id || ''))) return false;
    const r = await this.pedir(`/channels/${this.canal}/messages/${id}`, { method: 'DELETE' }).catch(() => null);
    if (r && (r.ok || r.status === 404)) { this.cuenta.borrados++; return true; }
    this.cuenta.fallas++;
    return false;
  }
}
