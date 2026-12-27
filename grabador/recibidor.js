// 🚪 EL RECIBIDOR, LA PARTE QUE ESCUCHA (28/11/2026). Dlx: en DRA la gente nueva pregunta «¿cómo me inscribo?» en el
// chat y nadie le contesta. Esto escucha el chat general y «💡 dudas» de DRA, y lo que parece la pregunta de alguien
// nuevo se lo manda al Worker (`/recibidor`, con la clave del ciclo, como la mención). El Worker decide (bot/recibidor.js:
// sin IA primero, y la IA sólo elige una etiqueta) y devuelve la respuesta FIJA y el aviso para •「🚪」recibidor, que
// esto publica: la respuesta, contestando al mensaje; el aviso, en •「🚪」recibidor (abierto: ahí los nuevos hablan con los Recibidores).
//
// ⚠️ PIDE MESSAGE CONTENT (`GatewayIntentBits.MessageContent`), sólo con `RECIBIDOR` distinto de `0`: sin él Discord
// manda los mensajes vacíos, salvo los que mencionan al bot (ver mencion.js). La app ya lo tiene prendido en el portal
// (`bot/chats.py` lee los chats con él).
//
// LO QUE NI SE MIRA (barato, en este orden): otro servidor, otro canal, bots, webhooks y mensajes del sistema, vacío o de
// más de 300 letras, lo que no pasa el prefiltro, lo que menciona al bot (eso es de mencion.js), quien está en DRA hace
// 60 días o más, y los frenos: una consulta por persona cada 2 min y una respuesta por canal
// cada 90 s (el Worker lleva los de verdad: la misma respuesta una vez por día, y hasta 3 por persona).
// ⚠️ ANTES DE CONTESTAR SE MIRAN LOS PERMISOS DEL CANAL (como mencion.js): cada 403 cuenta contra la IP de Railway.
// ⚠️ EN EL LOG, SÓLO NÚMEROS Y LA ETIQUETA: nunca el texto ni el nombre de nadie.

export const GUILD_DRA = '841017460341604382';
export const MAX_LARGO = 300;
export const NUEVO_DIAS = 60;
export const PERSONA_MS = 2 * 60 * 1000;     // el de verdad (la misma respuesta, una por día) lo lleva el Worker
export const CANAL_MS = 90 * 1000;
export const CONSULTA_MS = 2 * 60 * 1000;
const API = 'https://discord.com/api/v10';
// ver el canal, escribir y leer el historial (para responder a un mensaje); en el aviso alcanza con los dos primeros
const PERMISOS = [1n << 10n, 1n << 11n, 1n << 16n];
const PERM_STAFF = 1n << 13n;       // gestionar mensajes: es del staff, no un nuevo que pregunta
const PERMISOS_AVISO = [1n << 10n, 1n << 11n];

/** El nombre de un canal como se compara: NFKD, minúsculas, sólo letras y números (`•「🚪」recibidor` → `recibidor`) */
export const norma = (s) => String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * Los canales que importan, de la lista de canales del servidor (`[{id, name, type}]`): dónde se escucha (los que terminan
 * en `chatgeneral`, `conversacion` —el chat general de DRA se llama así— o en `dudas`), dónde se avisa (el que tiene `recibidor`) y los tres de los links de la respuesta.
 * Sólo de texto (0) o de anuncios (5).
 */
export function resolver(canales) {
  const r = { escucha: new Set(), claras: new Set(), aviso: '', eventos: '', nuevos: '', verificar: '', competencias: '' };
  let eventosHoy = '';
  for (const c of canales || []) {
    if (!c) continue;
    const n = norma(c.name);
    // 💬 el chat de las arenas y «comentarios», donde está la gente DURANTE un evento: ahí sólo lo que es una pregunta clara
    // (21/12/2026: «puedo rapear?», «donde me anoto» y «no me deja mandar msj» quedaron sin respuesta del bot)
    if ((c.type === 2 || c.type === 13) && n.startsWith('arena')) { r.claras.add(String(c.id)); continue; }
    if (c.type !== 0 && c.type !== 5) continue;
    if (n.endsWith('comentarios')) r.claras.add(String(c.id));
    if (!r.competencias && n.includes('competenciasmix')) r.competencias = String(c.id);
    // 🚪 y •「🚪」recibidor, que es para que los nuevos hablen con los recibidores (Dlx, 28/11: «es para que la gente nueva
    // interactúe con los recibidores, aparte de conversación»): ahí también se contesta, pero sin aviso (ya están ahí)
    if (n.endsWith('chatgeneral') || n.endsWith('conversacion') || n.endsWith('dudas') || n.endsWith('recibidor')) r.escucha.add(String(c.id));
    // 🔔 los avisos del bot van al canal privado del equipo (14/12/2026, Dlx: el recibidor es público y para que el staff
    // salude, «no que el bot spamee mensajes ahí»); el recibidor queda sólo si todavía no existe «avisos-nuevos»
    if (n.includes('avisosnuevos')) r.aviso = String(c.id);
    else if (!r.aviso && n.includes('recibidor')) r.aviso = String(c.id);
    if (!eventosHoy && n.endsWith('eventoshoy')) eventosHoy = String(c.id);
    if (!r.eventos && n.endsWith('eventos')) r.eventos = String(c.id);
    if (!r.nuevos && (n.endsWith('eventonuevos') || n.endsWith('eventosnuevos'))) r.nuevos = String(c.id);
    if (!r.verificar && n.endsWith('verificateaqui')) r.verificar = String(c.id);
  }
  if (eventosHoy) r.eventos = eventosHoy;
  return r;
}

// ⚠️ EL PREFILTRO ES EL DE bot/recibidor.js, COPIADO (el grabador se despliega sin bot/). `bot/recibidor_prueba.mjs`
// revienta si los dos contestan distinto. Si se toca uno, se toca el otro.
const sinTilde = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export const TEMA = /inscri[bvp]|anot[aeo]|regist|rejist|particip|partisip|\bentr[aeo]|\bun[io]r|\bme uno\b|\bjug|\bjueg|compet|compit|event|ivent|torne|batall|bataya|\bliga\b|\bcart[ai]|tarjet|\bcard\b|verifi|berifi|\brol\b|miembro|\bnuev[oa]s?\b|primer|empez|empie|\bsum[oa]r?me\b|\bsumo\b|\btir[ao]r?\b|\bcompe\b|cypher|llamada|\bcanal|\bbracket|\blista\b|\bcupo\b|perfil|\bficha\b|winrate|\brango|\bpuntos\b|\btiers?\b|formato|reglas|jurad|\bpase\b|\bnivel\b|calendario|horario|\bfinal\b|playoff|\bserver\b|servidor|under legends|ulaya|dinamica|microfono|\bstats\b|\bdrops?\b|\bpractic|\brapear\b|\brival\b|\bno me deja\b|\bme pide\b|\bescuch|\bche[ck]+s?\b|\bsello\b/;
export const PREGUNTA = /[?¿]|\bc?omo\b|\bkomo\b|\bcmo\b|\bdonde\b|\bdnd\b|\bcuando\b|\bkuando\b|\bse puede\b|\bpuedo\b|\bsabe\b|\bquiero\b|\bkiero\b|\bhay\b|\bay\b|\bque es\b|\bque hora\b|\bhago\b|\bago\b|\binfo\b|\bayuda\b|\bnunca\b|\bsoy nuev|\bprimera vez\b|\bq hay\b|\bque hay\b|\bq hora\b|\bno me deja\b|\bque trata\b|\bq\b|\bonde\b|\bquien\b|\bpasen\b|\bcuale?s?\b|\bpor que\b|\bme da\b|\balguien\b|\bnecesito\b|\bya empezo\b|\bdias de\b|\bpa ver\b|\bhoy se\b|\bahorita\b|\bahora mismo\b|\blink\b|\bformulario\b|\bno me sale\b|\bno aparece\b|\bno veo\b|\bcomando\b|\bexplica\b|\bbusco\b|\bbuscando\b|\bno me escuch|\bno se escuch|\bno puedo\b|\bme pide\b|\bno me anda\b/;
// largo y sin un «?»: está contando algo, no preguntando (21/12/2026: el bot le contestó a Banda, que explicaba)
export const explica = (texto) => { const t = String(texto || '').trim(); return t.length > 90 && !/[?¿]/.test(t); };
// 🛠️ «no me deja entrar», «no me escuchan»: eso se contesta también a quien lleva tiempo en DRA (La Apertura, 21/12/2026)
export const PROBLEMA = /\bno me deja\b|\bno puedo (?:entrar|hablar|unirme|escribir)\b|\bno (?:me|se) escuch|\bme pide\b/;
// ✅ «¿por qué mi check no brilla?» (check_insc.js) lo pregunta cualquiera, también quien lleva años
export const CHECK = /\bche[ck]+s?\b|\bsello\b/;

export function prefiltro(texto) {
  const t = sinTilde(texto);
  if (!t.trim() || t.length > MAX_LARGO || explica(texto)) return false;
  return TEMA.test(t) && PREGUNTA.test(t);
}

// 🙋 copiado de bot/recibidor.js, como el prefiltro: quien está perdido y no nombra nada de la Liga (26/12/2026)
export const PERDIDO = /\bexpli(?:ca|que|quen|can)\w*\b.{0,30}\b(?:aqui|aca|esto|server|servidor|hace|va|trata)\b|\b(?:que|q|k) (?:se )?hacen? (?:aqui|aca|en este|en el server)\b|\bde (?:que|q) (?:va|trata)\b|\bno entiendo (?:nada|como|que se)\b/;
export const pregunta = (texto) => { const t = sinTilde(texto); return prefiltro(texto) || pideRival(texto) || (t.trim().length > 0 && t.length <= MAX_LARGO && !explica(texto) && PERDIDO.test(t)); };
// 🎯 «¿alguien para rapear?» lo pide cualquiera, también quien lleva años y el staff (26/12/2026). Copiado de bot/recibidor.js
export const RIVAL = /\b(?:alguien|algien|algun[oa]?|quien|kien|nadie)\b.{0,28}\b(?:pa|para|pal|p|se (?:tira|anima|apunta|suma)|quiere|kiere|disponible|esta)\b.{0,24}\b(?:rap(?:ear|iar|eo)?|batall(?:a|as|ar|ita|itas|ear)|bat?lla|free|freestyl\w*|improvisar|practicar|entrenar|cypher|1 ?vs? ?1|(?:tirar(?:se)?|unas?|hacer) (?:barras|rimas|batall\w*|rounds?|minutos?))\b|\b(?:busco|necesito|falta|buscando)\b.{0,12}\b(?:rival|contrincante|batalla|alguien\b.{0,24}\b(?:rapear|batallar?|batallas|practicar|entrenar))\b|^\W*(?:@\w+ )?(?:quien|kien) (?:rapea|batalla|batallea|practica|entrena|free|batalla o free|free o batalla)\b/;
export const NO_RIVAL = /\bdupla\b|\bequipo\b|\b[2-5] ?vs? ?[2-5]\b|\bgan[oa]\b|\bnadie quiere\b|\bcompe\b/;
export const pideRival = (texto) => { const t = sinTilde(texto); return t.length <= 140 && RIVAL.test(t) && !NO_RIVAL.test(t); };
// 📝 cómo anotarse o cuándo hay: eso se le contesta también a quien lleva tiempo en DRA, si es una pregunta corta y clara (26/12/2026:
// «¿dónde están las inscripciones?» de alguien del Top 15 quedó sin respuesta). El Worker la mira como `estricto`: sin duda, o nada
export const ANOTARSE = /(?:\bdonde\b|\bdnd\b|\bcomo\b|\bcuando\b|\ba que hora\b|\ba q hora\b).{0,40}(?:inscri|anot|evento|torneo)/;
export const ANTES_MS = 3 * 60 * 1000;       // lo que escribió recién la misma persona, para entender las dos cosas juntas

/** Un freno por clave, en memoria (se pierde con un reinicio: el del Worker no). Con tope, para no crecer sin fin. */
export class Freno {
  constructor(ms, tope = 5000) { this.ms = ms; this.tope = tope; this.m = new Map(); }
  puede(k, ahora = Date.now()) { const t = this.m.get(k); return t === undefined || ahora - t >= this.ms; }
  marcar(k, ahora = Date.now()) {
    this.m.delete(k);
    this.m.set(k, ahora);
    if (this.m.size > this.tope) this.m.delete(this.m.keys().next().value);
  }
}

/** ¿Alguien nuevo? En DRA hace menos de `NUEVO_DIAS` días. Sin la fecha (un miembro que no vino), no. */
export const esNuevo = (unido, ahora = Date.now()) => Number.isFinite(unido) && unido > 0 && ahora - unido < NUEVO_DIAS * 24 * 3600 * 1000;

/** Lo que se publica como respuesta: suena sólo a quien preguntó (es SU respuesta) y nada más */
export function cuerpoRespuesta(msg, aQue) {
  const m = Object.assign({}, msg || {});
  m.flags = (Number(m.flags) || 0) & 32768;
  delete m.tts;
  m.allowed_mentions = { parse: [], replied_user: true };
  m.message_reference = { message_id: aQue, fail_if_not_exists: false };
  return m;
}
/** Lo que se publica en el canal de los recibidores: no suena nadie */
export function cuerpoAviso(msg) {
  const m = Object.assign({}, msg || {});
  m.flags = (Number(m.flags) || 0) & 32768;
  delete m.tts;
  m.allowed_mentions = { parse: [] };
  return m;
}

export class Recibidor {
  constructor({ client, token, vigia, clave, anotar }) {
    Object.assign(this, { client, token, vigia, clave, anotar: anotar || (() => {}) });
    this.c = resolver([]);
    this.consulta = new Freno(CONSULTA_MS);
    this.persona = new Freno(PERSONA_MS);
    this.canal = new Freno(CANAL_MS);
    this.dicho = new Map();                  // `canal:persona` → {t, x}: sólo en memoria y unos minutos
    this.cuenta = { consultas: 0, respuestas: 0, avisos: 0 };
  }

  /** Vuelve a buscar los canales de DRA (al arrancar y cada vez que se crea, cambia o borra un canal) */
  canales() {
    const g = this.client.guilds && this.client.guilds.cache && this.client.guilds.cache.get(GUILD_DRA);
    if (!g) { this.c = resolver([]); return this.c; }
    this.c = resolver([...g.channels.cache.values()].map((x) => ({ id: x.id, name: x.name, type: x.type })));
    return this.c;
  }

  /** Un mensaje del Gateway. Nunca tira: lo que falla queda anotado, sin el texto */
  async recibir(m) {
    try {
      if (!m || !m.guild || m.guild.id !== GUILD_DRA || !m.channel || !(this.c.escucha.has(m.channel.id) || this.c.claras.has(m.channel.id))) return;
      if (!m.author || m.author.bot || m.webhookId || m.system) return;
      const texto = String(m.content || '');
      if (!texto.trim() || texto.length > MAX_LARGO) return;
      const antes = this.recien(m.channel.id + ':' + m.author.id, texto, Date.now());
      if (!pregunta(texto)) return;
      const yo = this.client.user && this.client.user.id;
      if (yo && m.mentions && m.mentions.users && m.mentions.users.has(yo)) return;
      const ahora = Date.now();
      const unido = m.member && m.member.joinedTimestamp;
      // en las arenas se está en un evento: ahí no se ofrece otra batalla
      const rival = pideRival(texto) && this.c.escucha.has(m.channel.id);
      if (!rival && pideRival(texto)) return;
      const llano = sinTilde(texto), viejo = !esNuevo(unido, ahora);
      if (viejo && !(unido && (PROBLEMA.test(llano) || CHECK.test(llano) || ANOTARSE.test(llano) || rival))) return;
      // le está contestando a alguien (sin preguntar nada), o es del staff: no es una pregunta para el bot
      if (m.reference && !/[?¿]/.test(texto) && !PROBLEMA.test(sinTilde(texto))) return;
      if (!rival && m.member.permissions && m.member.permissions.has && m.member.permissions.has(PERM_STAFF)) return;
      const quien = m.author.id;
      if (!this.consulta.puede(quien, ahora) || !this.persona.puede(quien, ahora) || !this.canal.puede(m.channel.id, ahora)) return;
      const me = m.guild.members.me;
      const perm = me && m.channel.permissionsFor ? m.channel.permissionsFor(me) : null;
      if (!perm || !perm.has(PERMISOS)) return;
      this.consulta.marcar(quien, ahora);
      this.cuenta.consultas++;
      const r = await fetch(this.vigia + '/recibidor', {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-lg-ciclo': this.clave },
        body: JSON.stringify({ texto, g: m.guild.id, canal: m.channel.id, autor: quien, msg: m.id, unido,
          ...(antes ? { antes } : {}), ...(viejo ? { viejo: true } : {}),
          ...(this.c.claras.has(m.channel.id) || (viejo && ANOTARSE.test(llano)) ? { estricto: true } : {}),
          links: { eventos: this.c.eventos, nuevos: this.c.nuevos, verificar: this.c.verificar, competencias: this.c.competencias,
            // 🔴 la llamada que está grabando en DRA: es la del evento
            llamada: (me && me.voice && me.voice.channelId) || '' } }),
        signal: AbortSignal.timeout(15000),
      });
      const d = r.ok ? await r.json().catch(() => null) : null;
      if (!d || !d.ok) { this.anotar('⚠️ recibidor: el Worker no contestó', r.status); return; }
      if (!d.responder) return;
      this.persona.marcar(quien, ahora);
      this.canal.marcar(m.channel.id, ahora);
      const ok = await this.publicar(m.channel.id, cuerpoRespuesta(d.responder, m.id));
      if (ok) this.cuenta.respuestas++;
      let avisado = false;
      if (d.aviso && this.c.aviso && m.channel.id !== this.c.aviso) {
        const ca = m.guild.channels.cache.get(this.c.aviso);
        const pa = ca && ca.permissionsFor && me ? ca.permissionsFor(me) : null;
        if (pa && pa.has(PERMISOS_AVISO)) avisado = await this.publicar(this.c.aviso, cuerpoAviso(d.aviso));
        if (avisado) this.cuenta.avisos++;
      }
      this.anotar(`🚪 recibidor: contesté una pregunta (${String(d.etiqueta || '?').slice(0, 20)})${avisado ? ' y avisé a los recibidores' : ''}`
        + ` · van ${this.cuenta.respuestas} desde que arranqué`);
    } catch (e) {
      this.anotar('⚠️ recibidor:', String((e && e.message) || e).slice(0, 120));
    }
  }

  /** Anota lo que dijo y devuelve lo que había dicho recién (o ''). En memoria, con tope, y se olvida a los `ANTES_MS` */
  recien(k, texto, ahora) {
    const v = this.dicho.get(k);
    for (const [q, x] of this.dicho) { if (ahora - x.t < ANTES_MS && this.dicho.size <= 300) break; this.dicho.delete(q); }
    this.dicho.delete(k);
    this.dicho.set(k, { t: ahora, x: texto });
    return v && ahora - v.t < ANTES_MS ? v.x : '';
  }

  async publicar(canal, cuerpo) {
    const r = await fetch(`${API}/channels/${canal}/messages`, {
      method: 'POST', headers: { 'content-type': 'application/json', Authorization: 'Bot ' + this.token },
      body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(10000),
    });
    if (!r.ok) { this.anotar('⚠️ recibidor: Discord no dejó publicar', r.status); return false; }
    return true;
  }
}
