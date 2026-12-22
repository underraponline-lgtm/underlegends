// 👋 LA BIENVENIDA DE DRA (28/11/2026). Dlx: «¿no te gustaría hacer eso que hace Sapphire?». Hoy, cada persona que entra a
// DRA recibe de Sapphire un mensaje en •「📮」empieza-aqui («👋 @x Eres el #2941» + un embed lleno de emojis y cinco
// botones). Esto lo hace nuestro bot: UN mensaje por persona en el mismo canal, con el texto que aprobó Dlx, el #N, y los
// botones a lo que de verdad sirve para empezar. Y a los Recibidores, una línea en •「🚪」recibidor para que la reciba una
// persona («Lo recibo yo» es el MISMO `rcb:` del recibidor, ver bot/recibidor.js `entro()`).
//
// ⚠️ SÓLO DRA (el hub), nunca un servidor socio (Dlx, 28/11/2026). Y APAGADO POR DEFECTO: `BIENVENIDA=1` en Railway lo
// prende, y va el mismo minuto en que Dlx apaga la de Sapphire (si no, dos bienvenidas). Con `BIENVENIDA` apagado el bot
// ni siquiera pide el intent de miembros.
//
// ⚠️ PIDE SERVER MEMBERS (`GatewayIntentBits.GuildMembers`, privilegiado: la app ya lo tiene, en modo «limitado», para
// las listas de miembros de bot/fotos.py y autoverificar). Con él Discord manda las entradas, salidas y CADA cambio de
// rol o apodo de los 27 servidores donde está el bot. Por eso, y por el presupuesto de Railway (Dlx: ≤ 5 USD/mes):
//   · `filtrarPaquetes()` tira ANTES de que discord.js los procese los cambios de miembros que no son del bot y las
//     entradas y salidas de otros servidores (`pasa()`): no se crea ningún objeto por ellos.
//   · `cacheMiembros()` pone tope a la memoria de miembros, usuarios y presencias (ver ahí por qué no puede ser «sólo el bot»).
//   · nunca se piden los miembros (`members.fetch()` o chunks).
//
// LOS FRENOS (una oleada de 50 no puede ser 50 mensajes en un minuto):
//   · hasta `SUELTAS_MIN` bienvenidas sueltas por minuto; las que siguen esperan y salen JUNTAS en un solo mensaje
//     («👋 Bienvenidos @a, @b, @c…», hasta `TANDA_MAX` menciones) al cerrar el minuto.
//   · 🛡️ una OLEADA —la regla del anti-raid (bot/antiraid.js `oleada()`): `OLEADA_MIN` cuentas o el 2 % del servidor en
//     ~3 minutos— apaga todo (ni bienvenidas ni avisos: no se le da la bienvenida a un raid) hasta `CALMA_MS` sin oleada.
//   · a los Recibidores, sólo de día en hora del este (`HORAS`) y juntos, un aviso por minuto como mucho.
// ⚠️ EN EL LOG, SÓLO NÚMEROS: nunca el nombre ni el ID de nadie.

import { norma } from './recibidor.js';
// 🎀 la decoración de los avisos a los Recibidores (la copia del grabador de bot/deco.js: el grabador se despliega sin bot/)
import * as D from './deco.js';

export const GUILD_DRA = '841017460341604382';
//: 🎁 «Reclamar premio»: el de Sapphire era un premio por entrar; el nuestro es la PRUEBA DEL PASE PREMIUM (Dlx, 28/11/2026:
//: «básicamente lo haremos con el pase premium»): 14 días, una por cuenta, sólo verificados (bot/premium_regalos.js). El
//: botón es `bvp:<canal de verificar>` y lo contesta el Worker (bot/recibidor.js `premioBoton()`), para QUIEN TOCA
//: 👋 «¿Tienes una duda?» (lo que era el menú de Sapphire): la clave (la de `DUDAS` de bot/recibidor.js), el texto y el emoji.
//: La respuesta la da el Worker (`bvd:faq`), fija y sólo para quien pregunta
export const DUDAS = [
  ['competir', 'Cómo compito en un evento', '🎤'], ['cuando', 'Cuándo hay eventos', '📅'], ['cyphers', 'Cuándo son los cyphers', '🎙️'],
  ['ligas', 'Cómo funcionan las ligas y cómo asciendo', '🏟️'], ['verificar', 'Cómo me verifico', '✅'],
  ['staff', 'Cómo me postulo al staff', '💼'], ['liga', 'Qué es la Liga', '🌎'],
];
//: el canal propio de cada respuesta, el 4.º lugar del valor (`dudaMsg()` de bot/recibidor.js)
const EXTRA = { cyphers: 'primeros', ligas: 'ligas', staff: 'postulaciones' };
//: 🐉 las piezas del dragón (22/12/2026), COPIADAS de bot/dragon_piezas.js: grabador/bienvenida_prueba.js mira que sean iguales
export const PIEZAS = {
  p_bienvenida: 'https://pub-70d5821d06a8432c9cffd0c102195000.r2.dev/dragon/p_bienvenida-37df9037.webp',
  t_bienvenida: 'https://pub-70d5821d06a8432c9cffd0c102195000.r2.dev/dragon/t_bienvenida-9ba819ff.webp',
  c_bienvenida: 'https://pub-70d5821d06a8432c9cffd0c102195000.r2.dev/dragon/c_bienvenida-ce47b190.webp',
};
export const ICONOS = { n1: '1584969952912216286', n2: '1584969954548256859', n3: '1584969955810480179', huevo_m: '1584965666908274911' };
//: la portada: `revisarBanner()` la mira al arrancar, y sin ella la bienvenida sale igual, sin imágenes
export const BANNER = PIEZAS.p_bienvenida;
export const COLOR = 0x7B3FF2;          // el violeta de la portada
export const COLOR_AVISO = 0x29B298;    // el verde de los avisos del recibidor
export const SUELTAS_MIN = 3;
export const VENTANA_MS = 60 * 1000;
export const TANDA_MAX = 20;
//: ⚠️ COPIADOS de bot/antiraid.js (`OLEADA_MIN` y el 2 % de `oleada()`): el grabador se despliega sin bot/.
//: grabador/bienvenida_prueba.js revienta si se separan
export const OLEADA_MIN = 10;
export const OLEADA_PCT = 0.02;
export const OLEADA_MS = 3 * 60 * 1000;
export const CALMA_MS = 10 * 60 * 1000;
//: de qué hora a qué hora (ET) se avisa a los Recibidores: de madrugada no hay nadie para recibir
export const HORAS = [10, 24];
//: cuántas personas de un aviso llevan sus botones (una fila cada una); con más, sólo la lista
export const AVISO_FILAS = 4;
const API = 'https://discord.com/api/v10';
const SNOW = /^\d{15,22}$/;
const V2 = 1 << 15;
// ver el canal y escribir
const PERMISOS = [1n << 10n, 1n << 11n];

// ═══ ✏️ LO QUE DICE (Dlx, 22/12/2026, al ver la muestra: «si dale, pon los cinco en DRA así») ═════════════════════════
// Antes eran cuatro párrafos y seis botones sueltos. Ahora, tres pasos y el regalo, cada uno con su botón al costado.
// ⚠️ «Compite» lleva a los EVENTOS DE HOY y no al evento de nuevos: había gente anotada ahí y ninguna fecha puesta. Cuando el
// evento de nuevos tenga quién lo conduzca y un día fijo, vuelve a llevar ahí (`c.nuevos`, que el menú de dudas ya usa).
export const SALUDO = '**Todos empezamos de cero.** Aquí se rapea en serio y sin malas vibras 🎤';
/** Las filas: `[ícono, título (hasta 15 letras: más largo se parte en el celular), qué es, botón]` */
const FILAS = (c, link) => [
  ['n1', 'Verifícate', 'Eliges tu **país** y tu **AKA**. Con eso sale tu primera **tarjeta**.', link('verificar') && enlace('Ir', link('verificar'), '✅')],
  ['n2', 'Compite', 'Mira los **eventos de hoy** y anótate en el que quieras.', link('eventos') && enlace('Ver eventos', link('eventos'), '🔥')],
  ['n3', 'Suelta la voz', 'Entra a un **cypher de voz**: hay beats **a toda hora**.', link('primeros') && enlace('Entrar', link('primeros'), '🎙️')],
  ['huevo_m', 'Tu regalo', '**14 días de Pase Premium**, gratis. Se reclama al verificarte.',
    { type: 2, style: 3, label: 'Reclamar', custom_id: 'bvp:' + (SNOW.test(String(c.verificar || '')) ? c.verificar : ''), emoji: { name: '🎁' } }],
];

/**
 * Los canales de DRA que hacen falta, de la lista del servidor (`[{id, name, type}]`), por cómo termina el nombre (como
 * recibidor.js): dónde va la bienvenida (`empiezaaqui`), el de los Recibidores, y los de los links y las menciones.
 * `primeros` es de VOZ (2) o escenario (13); los demás, de texto (0) o anuncios (5).
 */
export function resolver(canales) {
  const r = { bienvenida: '', aviso: '', verificar: '', nuevos: '', guia: '', dudas: '', primeros: '', eventos: '', ligas: '', postulaciones: '' };
  let eventos = '';
  for (const c of canales || []) {
    if (!c) continue;
    const n = norma(c.name);
    if (c.type === 2 || c.type === 13) { if (!r.primeros && n.includes('boombap')) r.primeros = String(c.id); continue; }
    if (c.type === 15) { if (!r.ligas && n.endsWith('ligas')) r.ligas = String(c.id); continue; }
    if (c.type !== 0 && c.type !== 5) continue;
    if (!r.bienvenida && n.endsWith('empiezaaqui')) r.bienvenida = String(c.id);
    // 🔔 los avisos del bot van al canal privado del equipo (14/12/2026, Dlx: el recibidor es público y para que el staff
    // salude, «no que el bot spamee mensajes ahí»); el recibidor queda sólo si todavía no existe «avisos-nuevos»
    if (n.includes('avisosnuevos')) r.aviso = String(c.id);
    else if (!r.aviso && n.includes('recibidor')) r.aviso = String(c.id);
    if (!r.verificar && n.endsWith('verificateaqui')) r.verificar = String(c.id);
    if (!r.nuevos && (n.endsWith('eventonuevos') || n.endsWith('eventosnuevos'))) r.nuevos = String(c.id);
    if (!r.guia && n.endsWith('tutorialguia')) r.guia = String(c.id);
    if (!r.dudas && n.endsWith('dudas')) r.dudas = String(c.id);
    if (!r.postulaciones && n.endsWith('postulaciones')) r.postulaciones = String(c.id);
    if (!r.eventos && n.endsWith('eventoshoy')) r.eventos = String(c.id);
    if (!eventos && n.endsWith('eventos')) eventos = String(c.id);
  }
  if (!r.eventos) r.eventos = eventos;
  return r;
}

const T = (content) => ({ type: 10, content });
const enlace = (label, url, emoji) => ({ type: 2, style: 5, label, url, emoji: { name: emoji } });
const canalUrl = (g, c) => 'https://discord.com/channels/' + g + '/' + c;
const fila = (...b) => ({ type: 1, components: b.filter(Boolean) });

/** 👋 «Saludar»: el MISMO botón del recibidor (`rsal:<nuevo>:<canal>`, bot/recibidor.js `saludarBoton()`): hasta 4 por semana */
export const botonSaludo = (nuevo, canal) => ({ type: 2, style: 3, label: 'Saludar', custom_id: 'rsal:' + nuevo + ':' + canal, emoji: { name: '👋' } });

/** 👋 El menú «¿Tienes una duda?»: cada valor lleva los canales que su respuesta necesita (`dudaMsg()` de bot/recibidor.js) */
export function menuDudas(c = {}) {
  const id = (k) => (SNOW.test(String(c[k] || '')) ? String(c[k]) : '');
  return { type: 3, custom_id: 'bvd:faq', placeholder: '¿Tienes una duda?', min_values: 1, max_values: 1,
    options: DUDAS.map(([k, label, emoji]) => ({ label, emoji: { name: emoji },
      value: [k, id('eventos'), id('nuevos'), id('verificar'), id(EXTRA[k])].join(':') })) };
}

const caja = (color, comps) => ({ type: 17, accent_color: color, components: comps.filter(Boolean) });
const imagen = (url, description) => ({ type: 12, items: [{ media: { url }, description }] });

/** Lo que va debajo de la mención: la caja con los tres pasos y el regalo, y el menú de dudas. Con `banner` vacío, sin imágenes */
export function cuerpoBienvenida(c = {}, o = {}, g = GUILD_DRA) {
  const con = (o.banner === undefined ? BANNER : o.banner) !== '';
  const link = (k) => (SNOW.test(String(c[k] || '')) ? canalUrl(g, c[k]) : '');
  return [caja(COLOR, [
    con && imagen(PIEZAS.p_bienvenida, 'Llegaste a DRA'), con && imagen(PIEZAS.t_bienvenida, 'Empieza en tres pasos'), T(SALUDO),
    ...FILAS(c, link).map(([ico, titulo, que, boton]) => {
      const t = T('## <:dr_' + ico + ':' + ICONOS[ico] + '> ' + titulo + '\n' + que);
      return boton ? { type: 9, components: [t], accessory: boton } : t;
    }),
    con && imagen(PIEZAS.c_bienvenida, 'La cola del dragón')]), fila(menuDudas(c))];
}

/** La bienvenida de UNA persona: `{id, n}` (n = el número de miembro). Suena sólo a esa persona. ⚠️ La mención va AFUERA de la
 *  caja (adentro no suena), con «Saludar» al costado: ese botón es para los demás, no para quien llega. */
export function mensajeUno(e, c = {}, o = {}) {
  const t = T('👋 <@' + e.id + '> · Eres el **#' + e.n + '**');
  const saluda = SNOW.test(String(e.id)) && SNOW.test(String(c.bienvenida || ''));
  return {
    flags: V2,
    components: [saluda ? { type: 9, components: [t], accessory: botonSaludo(e.id, c.bienvenida) } : t, ...cuerpoBienvenida(c, o)],
    allowed_mentions: { parse: [], users: [String(e.id)] },
  };
}

/** «a, b y c» */
const lista = (xs) => (xs.length <= 1 ? xs.join('') : xs.slice(0, -1).join(', ') + ' y ' + xs[xs.length - 1]);

/** La bienvenida de VARIOS (los que pasaron de `SUELTAS_MIN` en un minuto): un solo mensaje, hasta `TANDA_MAX` menciones. */
export function mensajeTanda(es, c = {}, o = {}) {
  const van = es.slice(0, TANDA_MAX);
  const resto = es.length - van.length;
  const ns = es.map((e) => Number(e.n)).filter(Number.isFinite);
  const desde = Math.min(...ns), hasta = Math.max(...ns);
  const quienes = van.map((e) => '<@' + e.id + '>').concat(resto > 0 ? ['' + resto + ' más'] : []);
  const num = ns.length ? (desde === hasta ? ' · Eres el **#' + desde + '**' : ' · Son del **#' + desde + '** al **#' + hasta + '**') : '';
  return {
    flags: V2,
    components: [T('👋 Bienvenidos ' + lista(quienes) + num), ...cuerpoBienvenida(c, o)],
    allowed_mentions: { parse: [], users: van.map((e) => String(e.id)) },
  };
}

/**
 * 🚪 El aviso a los Recibidores: quién entró y su #N, sin que suene nadie. Las primeras `AVISO_FILAS` personas llevan su
 * fila: «Lo recibo yo» (`rcb:<id>`, sólo si el Worker la anotó: `conRcb`), «Saludar» y el link a su bienvenida (`msg`).
 */
export function avisoRecibidores(es, c = {}, conRcb = false, g = GUILD_DRA) {
  const uno = es.length === 1;
  const dentro = uno
    ? [T('### 🚪 Entró <@' + es[0].id + '> (#' + es[0].n + ')')]
    : [T('### 🚪 Entraron ' + es.length + ' personas'), T(D.puntos(es.slice(0, TANDA_MAX).map((e) => '<@' + e.id + '> (#' + e.n + ')')
      .concat(es.length > TANDA_MAX ? ['y ' + (es.length - TANDA_MAX) + ' más'] : []), { g }))];
  dentro.push(T('-# Ya tiene' + (uno ? '' : 'n') + ' su bienvenida' + (SNOW.test(String(c.bienvenida || '')) ? ' en <#' + c.bienvenida + '>' : '')
    + '. Recíbelo' + (uno ? '' : 's') + ' tú también 🙌'));
  const filas = es.slice(0, AVISO_FILAS).map((e) => fila(
    conRcb ? { type: 2, style: 3, label: uno ? 'Lo recibo yo' : 'Recibo al #' + e.n, custom_id: 'rcb:' + e.id, emoji: { name: '✋' } } : null,
    SNOW.test(String(c.bienvenida || '')) ? botonSaludo(e.id, c.bienvenida) : null,
    SNOW.test(String(e.msg || '')) && SNOW.test(String(c.bienvenida || '')) ? enlace(uno ? 'Ver la bienvenida' : 'La del #' + e.n,
      canalUrl(g, c.bienvenida) + '/' + e.msg, '↗️') : null,
  )).filter((r) => r.components.length);
  return { flags: V2, components: [caja(COLOR_AVISO, dentro), ...filas], allowed_mentions: { parse: [] } };
}

/** La hora en el este (0 a 23) */
export const horaET = (t) => Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23' })
  .format(new Date(t))) % 24;
export const deDia = (t, h = HORAS) => { const x = horaET(t); return x >= h[0] && x < h[1]; };
/** Cuántas entradas en `OLEADA_MS` son una oleada en un servidor de `miembros` (la regla del anti-raid) */
export const umbralOleada = (miembros) => Math.max(OLEADA_MIN, Math.ceil((Number(miembros) || 0) * OLEADA_PCT));

// ═══ la memoria de discord.js ═════════════════════════════════════════════════════════════════════════════════════
/**
 * ¿Pasa este paquete del Gateway a discord.js? Con Server Members llegan los cambios de rol y de apodo de TODOS los
 * servidores: de ésos, sólo pasan los del propio bot (su apodo de «🔴 | ULAYA»); las entradas y salidas, sólo las de DRA
 * (la salida baja `memberCount`, que es el #N). Todo lo demás pasa como siempre.
 */
export function pasa(p, yo, gid = GUILD_DRA) {
  if (!p || !p.t) return true;
  if (p.t === 'GUILD_MEMBER_UPDATE') return !!(p.d && p.d.user && String(p.d.user.id) === String(yo));
  if (p.t === 'GUILD_MEMBER_ADD' || p.t === 'GUILD_MEMBER_REMOVE') return !!(p.d && String(p.d.guild_id) === gid);
  if (p.t === 'GUILD_MEMBERS_CHUNK') return false;
  return true;
}
/**
 * Pone `pasa()` delante de discord.js (`client.ws.handlePacket`, discord.js 14.28). Lo que no pasa se tira sin crear nada
 * y se cuenta en `tirados`. Si la versión de discord.js no tiene ese método, no toca nada y lo dice (`false`).
 */
export function filtrarPaquetes(client, tirados = { n: 0 }) {
  const ws = client && client.ws;
  if (!ws || typeof ws.handlePacket !== 'function') return false;
  const orig = ws.handlePacket.bind(ws);
  ws.handlePacket = (p, shard) => {
    if (pasa(p, client.user && client.user.id)) return orig(p, shard);
    tirados.n++;
    return true;
  };
  return true;
}

/**
 * Los topes de memoria para `Options.cacheWithLimits()`. Dlx pidió «sólo el bot», y para usuarios y presencias es así.
 * ⚠️ PARA MIEMBROS NO PUEDE SER SÓLO EL BOT, y no es una opinión: en discord.js 14.28 `VoiceState.member` y
 * `canal.members` de una llamada SALEN DE ESTA CACHÉ (`members.cache.get(id)`), y `message.member` también. Con sólo el bot,
 * el grabador vería cero personas en cada llamada (no entraría nunca), y el recibidor y la mención no sabrían cuándo
 * entró ni qué roles tiene quien escribe. Así que se guarda: el bot, quien está en una llamada, quien habló en una
 * grabación en curso (`recordado(gid, id)`: su nombre se busca al entregar), y el resto con un tope por servidor
 * (`MIEMBROS_MAX`, lo más viejo se va primero). Hoy la caché de miembros NO tiene tope.
 */
export const MIEMBROS_MAX = 100;
export function cacheMiembros(yo, recordado = () => false) {
  const enVoz = (m) => !!(m && m.guild && m.guild.voiceStates && m.guild.voiceStates.cache.get(m.id)?.channelId);
  return {
    GuildMemberManager: { maxSize: MIEMBROS_MAX, keepOverLimit: (m) => m.id === yo() || enVoz(m) || !!recordado(m.guild && m.guild.id, m.id) },
    UserManager: { maxSize: 0, keepOverLimit: (u) => u.id === yo() },
    PresenceManager: 0,
  };
}

// ═══ la parte que escucha ═════════════════════════════════════════════════════════════════════════════════════════
export class Bienvenida {
  /** `programar(fn, ms)` y `ahora()` se pueden cambiar en la prueba; `banner` también (vacío = sin imagen) */
  constructor({ client, token, vigia, clave, anotar, programar, ahora, banner }) {
    Object.assign(this, { client, token, vigia, clave, anotar: anotar || (() => {}) });
    this.programar = programar || ((fn, ms) => { const t = setTimeout(fn, ms); if (t.unref) t.unref(); return t; });
    this.ahora = ahora || (() => Date.now());
    this.banner = banner;
    this.c = resolver([]);
    this.entradas = [];      // las horas de las últimas entradas (para la oleada)
    this.sueltas = [];       // las horas de las bienvenidas sueltas del último minuto
    this.tanda = [];         // los que esperan la de varios
    this.porAvisar = [];     // los que esperan el aviso a los Recibidores
    this.tTanda = null;
    this.tAviso = null;
    this.oleadaHasta = 0;
    this.cuenta = { bienvenidas: 0, tandas: 0, avisos: 0, oleada: 0, fallas: 0 };
  }

  canales() {
    const g = this.client.guilds && this.client.guilds.cache && this.client.guilds.cache.get(GUILD_DRA);
    this.c = g ? resolver([...g.channels.cache.values()].map((x) => ({ id: x.id, name: x.name, type: x.type }))) : resolver([]);
    return this.c;
  }

  /**
   * ¿El cartel ya está en Pages? Una vez al arrancar: si la dirección no da una imagen (Pages contesta 200 con el HTML de
   * la página cuando el archivo no está), la bienvenida va sin imagen en vez de con una rota.
   */
  async revisarBanner() {
    const url = this.banner === undefined ? BANNER : this.banner;
    if (!url) return false;
    try {
      const r = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(10000) });
      if (r.ok && /^image\//.test(r.headers.get('content-type') || '')) { this.banner = url; return true; }
    } catch (x) { /* abajo */ }
    this.banner = '';
    this.anotar('⚠️ bienvenida: el cartel todavía no está en la página: va sin imagen');
    return false;
  }

  /** ¿Está en oleada? Cuenta esta entrada y lo decide con la regla del anti-raid */
  oleada(t, miembros) {
    this.entradas.push(t);
    while (this.entradas.length && t - this.entradas[0] > OLEADA_MS) this.entradas.shift();
    if (this.entradas.length >= umbralOleada(miembros)) {
      if (t >= this.oleadaHasta) this.anotar(`🛡️ bienvenida: ${this.entradas.length} entradas en 3 min, parece una oleada: no doy la bienvenida`
        + ` por ${CALMA_MS / 60000} min (la regla del anti-raid)`);
      this.oleadaHasta = t + CALMA_MS;
      this.tanda = []; this.porAvisar = [];
    }
    return t < this.oleadaHasta;
  }

  /** Alguien entró (`GuildMemberAdd`). Nunca tira. Lo de otro servidor y los bots se tiran acá mismo. */
  entro(m) {
    try {
      if (!m || !m.guild || m.guild.id !== GUILD_DRA || !m.user || m.user.bot) return;
      const t = this.ahora();
      if (this.oleada(t, m.guild.memberCount)) { this.cuenta.oleada++; return; }
      const e = { id: String(m.id), n: Number(m.guild.memberCount) || 0, msg: '' };
      if (deDia(t)) {
        this.porAvisar.push(e);
        if (!this.tAviso) this.tAviso = this.programar(() => { this.tAviso = null; this.avisar().catch(() => {}); }, VENTANA_MS);
      }
      while (this.sueltas.length && t - this.sueltas[0] >= VENTANA_MS) this.sueltas.shift();
      if (this.sueltas.length < SUELTAS_MIN && !this.tanda.length) {
        this.sueltas.push(t);
        this.darUna(e).catch(() => {});
        return;
      }
      this.tanda.push(e);
      if (!this.tTanda) this.tTanda = this.programar(() => { this.tTanda = null; this.darTanda().catch(() => {}); }, VENTANA_MS);
    } catch (x) {
      this.anotar('⚠️ bienvenida:', String((x && x.message) || x).slice(0, 120));
    }
  }

  async darUna(e) {
    const id = await this.publicar(this.c.bienvenida, mensajeUno(e, this.c, { banner: this.banner }));
    if (!id) return;
    e.msg = id;
    this.cuenta.bienvenidas++;
    this.anotar(`👋 bienvenida: di una (#${e.n}) · van ${this.cuenta.bienvenidas + this.cuenta.tandas} desde que arranqué`);
  }

  async darTanda() {
    const es = this.tanda.splice(0);
    if (!es.length || this.ahora() < this.oleadaHasta) return;
    const id = await this.publicar(this.c.bienvenida, mensajeTanda(es, this.c, { banner: this.banner }));
    if (!id) return;
    for (const e of es) e.msg = id;
    this.cuenta.tandas++;
    this.anotar(`👋 bienvenida: di una a ${es.length} juntos (más de ${SUELTAS_MIN} en un minuto)`);
  }

  /** El aviso a los Recibidores: primero el Worker anota a cada uno (para «Lo recibo yo»); si no contesta, va sin ese botón */
  async avisar() {
    const es = this.porAvisar.splice(0, 25);
    // más de 25 en un minuto (sin ser oleada): los otros, al minuto siguiente
    if (this.porAvisar.length && !this.tAviso) this.tAviso = this.programar(() => { this.tAviso = null; this.avisar().catch(() => {}); }, VENTANA_MS);
    if (!es.length || !this.c.aviso || this.ahora() < this.oleadaHasta) return;
    let conRcb = false;
    try {
      const r = await fetch(this.vigia + '/recibidor-entro', {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-lg-ciclo': this.clave },
        body: JSON.stringify({ g: GUILD_DRA, canal: this.c.bienvenida, nuevos: es.map((e) => e.id) }), signal: AbortSignal.timeout(10000),
      });
      const d = r.ok ? await r.json().catch(() => null) : null;
      conRcb = !!(d && d.ok);
      if (!conRcb) this.anotar('⚠️ bienvenida: el Worker no anotó a los que entraron (el aviso va sin «Lo recibo yo»)', r.status);
    } catch (x) { this.anotar('⚠️ bienvenida: el Worker no contestó'); }
    if (await this.publicar(this.c.aviso, avisoRecibidores(es, this.c, conRcb))) this.cuenta.avisos++;
  }

  /** Publica y devuelve el ID del mensaje ('' si no se pudo). Mira los permisos antes: cada 403 cuenta contra la IP. */
  async publicar(canal, cuerpo) {
    if (!SNOW.test(String(canal || ''))) return '';
    const g = this.client.guilds && this.client.guilds.cache && this.client.guilds.cache.get(GUILD_DRA);
    const ch = g && g.channels.cache.get(canal);
    const me = g && g.members.me;
    const perm = ch && me && ch.permissionsFor ? ch.permissionsFor(me) : null;
    if (!perm || !perm.has(PERMISOS)) { this.cuenta.fallas++; this.anotar('⚠️ bienvenida: no tengo permiso para escribir en un canal'); return ''; }
    try {
      const r = await fetch(`${API}/channels/${canal}/messages`, {
        method: 'POST', headers: { 'content-type': 'application/json', Authorization: 'Bot ' + this.token },
        body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(10000),
      });
      if (!r.ok) { this.cuenta.fallas++; this.anotar('⚠️ bienvenida: Discord no dejó publicar', r.status); return ''; }
      const d = await r.json().catch(() => ({}));
      return String((d && d.id) || 'ok');
    } catch (x) {
      this.cuenta.fallas++;
      this.anotar('⚠️ bienvenida:', String((x && x.message) || x).slice(0, 120));
      return '';
    }
  }
}
