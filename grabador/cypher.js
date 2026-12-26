// 🎤 ULAYA EN EL CYPHER (25/12/2026): ENTRA A LA LLAMADA DEL CYPHER CENTRAL DE DRA, SALUDA Y PONE EL BEAT.
//
// Dlx, 25/12/2026, a «que ULAYA entre a la llamada del cypher, salude y ponga el beat, y al principio sólo cuando tú lo
// digas»: *«Si claro y no veo problemas en probar si sale bien o sale mal»*.
//
// LO QUE PASA:
//   · Dlx escribe en cualquier chat de DRA «@ULAYA entra» y entra al cypher central; «@ULAYA sal» y se va. Sólo a él
//     (`manda`, en el interruptor): a cualquier otra persona no le contesta nada.
//   · saluda (por escrito en el chat de la sala; en voz, cuando exista voz/cypher.ogg) y pone beats en ronda, cada uno unos
//     `minutos_por_beat`, barajados y sin repetir hasta que pasaron todos. El que suena, con su beatmaker y su enlace, va en UN
//     mensaje que se edita.
//   · se va sola: con la sala vacía `vacia_min`, a las `tope_h` horas, si la sacan o la mueven (no pelea por volver), o si entra
//     otro bot de música (dos beats a la vez no se aguantan).
//
// 🔒 NO ESCUCHA NI GRABA: entra ensordecida (Discord ni le manda las voces, y se ve en su ícono). Acá no hay nada que reciba audio.
//
// 🔴 LA GRABACIÓN SIEMPRE MANDA. Un bot está en una sola llamada por servidor. Cuando `vuelta()` (index.js) ve una llamada para
// grabar llama a `ceder()` y se va en el momento (la grabación entra a los 60 s); «PRUEBA TU MIC» también va primero. Después no
// vuelve sola: Dlx la llama de nuevo.
//
// 🔘 EL INTERRUPTOR: `datos/cypher_ulaya.json` del repo. Apagado, no le hace caso ni a Dlx (le dice que está apagado). Se lee cada
// 5 min, sin reiniciar nada; sin poder leerlo nunca, apagado. `CYPHER_ULAYA=0` en Railway la saca del todo.
//
// 🎧 LOS BEATS: los de las historias de la página (con permiso y su crédito) que se repiten limpio. voz/beats/cypher.json dice dónde da la
// vuelta cada uno (herramientas/cypher_beats.py); el sonido se baja de la página, 0,5 MB por beat, y se borra al terminar.
// ⚠️ Sin discord.js ni @discordjs/voice acá: la llamada (`cabina`) entra por parámetro, así cypher_prueba.js corre sin red.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { MUSICA } from './guardia.js';

const MIN = 60000;
export const AJUSTES_URL = 'https://raw.githubusercontent.com/underraponline-lgtm/underlegends/main/datos/cypher_ulaya.json';
export const AJUSTES_CADA_S = 300;
//: el 【🐉】cypher central de DRA (`CENTRAL` de bot/salas.js)
export const DRA = '841017460341604382', CENTRAL = '1585183717427642368';
const SONIDO = 'https://underlegends.pages.dev/beats/';
const LISTA = path.join(path.dirname(fileURLToPath(import.meta.url)), 'voz', 'beats', 'cypher.json');
//: tantos beats seguidos que no suenan y se va (la página caída, ffmpeg roto): no se queda muda en la sala
export const FALLAS_MAX = 4;
//: un beat que «terminó» antes de esto no sonó
const SONO_MIN_S = 5;
const HZ = 48000;

const num = (v, d, min, max) => (typeof v === 'number' && v >= min && v <= max ? v : d);
const ids = (v) => (Array.isArray(v) ? v : []).map(String).filter((x) => /^\d{15,22}$/.test(x));

/** El interruptor, limpio. Sólo `true` prende, y sin nadie en `manda` no la mueve nadie. */
export function ajustes(j) {
  const o = j && typeof j === 'object' ? j : {};
  return {
    prendida: o.prendida === true,
    guild: ids([o.servidor])[0] || DRA,
    canal: ids([o.canal])[0] || CENTRAL,
    manda: new Set(ids(o.manda)),
    tope: num(o.tope_h, 3, 0.1, 8) * 60 * MIN,
    vacia: num(o.vacia_min, 5, 1, 60) * MIN,
    minutos: num(o.minutos_por_beat, 3, 1, 10),
    volumen: num(o.volumen_db, -8, -30, 0),
  };
}

const ENTRA = new Set(['entra', 'entrar', 'ven', 'sube', 'unete']);
const SAL = new Set(['sal', 'salte', 'salir', 'vete', 'baja', 'bajate']);
/** «@ULAYA entra» → 'entra'; «@ULAYA sal» → 'sal'; cualquier otra cosa, null. La orden va sola: una charla que la menciona no cuenta. */
export function orden(texto, yo, rol) {
  const deBot = new RegExp(`<@!?${yo}>${rol ? `|<@&${rol}>` : ''}`, 'g');
  if (!deBot.test(String(texto || ''))) return null;
  const ps = String(texto).replace(deBot, ' ').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  // «entra», «entra al cypher», «sal del cypher»
  if (!ps.length || ps.slice(1).some((p) => !['al', 'del', 'de', 'la', 'el', 'cypher', 'central', 'sala', 'ya'].includes(p))) return null;
  return ENTRA.has(ps[0]) ? 'entra' : SAL.has(ps[0]) ? 'sal' : null;
}

/** Los beats, sin los rotos. */
export function beatsDe(texto) {
  try {
    return JSON.parse(texto).filter((b) => b && /^[a-z0-9-]+\.m4a$/.test(b.archivo) && b.titulo && b.beatmaker && b.fuente && b.fin - b.ini > 5);
  } catch (e) { return []; }
}

/** Una baraja nueva que no empieza con el último que sonó. */
export function barajar(lista, ultimo = null, azar = Math.random) {
  const v = [...lista];
  for (let i = v.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [v[i], v[j]] = [v[j], v[i]]; }
  if (v.length > 1 && v[0] === ultimo) v.push(v.shift());
  return v;
}

/** Los argumentos de ffmpeg: hasta `fin`, las vueltas `ini`→`fin` que hagan falta, y se apaga despacio. `{args, s}`. Pura. */
export function argsDe(archivo, b, { minutos, volumen }) {
  const vuelta = b.fin - b.ini;
  const n = Math.max(0, Math.round((minutos * 60 - b.fin) / vuelta));
  const s = b.fin + n * vuelta;
  const filtro = [`aresample=${HZ}`, `atrim=end_sample=${Math.round(b.fin * HZ)}`,
    `aloop=loop=${n}:size=${Math.round(vuelta * HZ)}:start=${Math.round(b.ini * HZ)}`,
    `volume=${volumen}dB`, `afade=t=out:st=${(s - 3).toFixed(2)}:d=3`].join(',');
  return { s, args: ['-v', 'error', '-nostdin', '-threads', '1', '-i', archivo, '-vn', '-af', filtro, '-ac', '2', '-ar', String(HZ),
    '-c:a', 'libopus', '-b:a', '96k', '-f', 'ogg', 'pipe:1'] };
}

/** El beat, listo para sonar: `{corriente (Ogg Opus), fin()}`. `fin` corta ffmpeg y borra lo bajado. */
export async function sonidoDe(b, aj, f = globalThis.fetch) {
  const r = await f(SONIDO + b.archivo, { signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error('la página contestó ' + r.status);
  const datos = Buffer.from(await r.arrayBuffer());
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cypher-'));
  const archivo = path.join(dir, 'beat.m4a');
  fs.writeFileSync(archivo, datos);
  const p = spawn('ffmpeg', argsDe(archivo, b, aj).args, { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true });
  p.on('error', () => { p.stdout.destroy(); });
  p.stdout.on('error', () => {});
  const borrar = () => { try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* al reiniciar se va igual */ } };
  p.on('close', borrar);
  return { corriente: p.stdout, fin: () => { try { p.kill('SIGKILL'); } catch (e) { /* ya terminó */ } borrar(); } };
}

const NO = {
  apagada: 'Todavía estoy apagada para el cypher.',
  ya: 'Ya estoy en el cypher.',
  noestoy: 'No estoy en el cypher.',
  ocupada: 'Ahora no puedo: estoy con un evento. Cuando termine, llámame de nuevo.',
  musica: 'Ya hay un bot de música en la sala. Sácalo y llámame de nuevo.',
  canal: 'No encuentro la sala del cypher.',
  permiso: 'Me falta permiso para ver, entrar, hablar o escribir en la sala del cypher.',
  falla: 'No pude entrar a la sala. Prueba de nuevo en un momento.',
};
const FIN = {
  grabar: 'Me voy: hay un evento.', musica: 'Me voy: llegó otro bot de música.', beats: 'Me voy: no pude cargar los beats.',
};

/** El mensaje de la sala: el saludo y lo que suena o, al irse, lo que sonó (el crédito queda). */
export function mensaje({ beat = null, fin = null, sonaron = [] }) {
  const cab = '🎤 **Cypher con ULAYA**';
  const de = (b) => `**${b.titulo}** de ${b.beatmaker}: <${b.fuente}>`;
  if (fin == null) return `${cab}\nEntra, espera tu turno y rapea. Yo pongo el beat.\n${beat ? `\n🎧 Suena ${de(beat)}` : ''}\n-# No escucho ni grabo esta sala.`;
  let t = `${cab}\n${FIN[fin] || 'Hasta la próxima ronda.'}`;
  if (sonaron.length) {
    t += '\n\n🎧 Sonaron:';
    for (const b of sonaron) { if (t.length > 1700) { t += '\n· y más'; break; } t += `\n· ${de(b)}`; }
  }
  return t;
}

export class CypherUlaya {
  constructor({ client, cabina, ocupado = () => false, anotar = () => {}, fetch: f = globalThis.fetch, ahora = Date.now,
    esperar = (ms) => new Promise((r) => setTimeout(r, ms)), beats = null, sonido = null, azar = Math.random }) {
    Object.assign(this, { client, cabina, ocupado, anotar, fetch: f, ahora, esperar, azar });
    this.beats = beats || beatsDe(fs.existsSync(LISTA) ? fs.readFileSync(LISTA, 'utf8') : '[]');
    this.sonido = sonido || ((b, aj) => sonidoDe(b, aj, f));
    this.aj = ajustes(null);
    this.ajT = 0;
    this.s = null;                  // la vez de ahora: {canal, cabina, adentro, desde, vacia, msg, sonaron}
  }

  arrancar() {
    const mal = (e) => this.anotar('⚠️ cypher:', String((e && e.message) || e).slice(0, 150));
    this.client.on('messageCreate', (m) => { this.recibir(m).catch(mal); });
    setInterval(() => this.vuelta().catch(mal), 5000).unref?.();
    return this.vuelta().catch(mal);
  }

  /** El interruptor. Si no contesta vale lo último que se leyó; si nunca se leyó, apagada. */
  async leerAjustes(cada = AJUSTES_CADA_S) {
    if (this.ajT && this.ahora() - this.ajT < cada * 1000) return;
    this.ajT = this.ahora();
    try {
      const r = await this.fetch(AJUSTES_URL, { signal: AbortSignal.timeout(10000) });
      if (!r.ok) throw new Error('contestó ' + r.status);
      this.aj = ajustes(await r.json());
    } catch (e) {
      this.anotar('⚠️ cypher: no pude leer el interruptor:', String((e && e.message) || e).slice(0, 100));
      this.ajT = this.ahora() - (AJUSTES_CADA_S - 30) * 1000;         // prueba de nuevo en 30 s
    }
  }

  // ── lo que pide Dlx ──

  async recibir(m) {
    const yo = this.client.user && this.client.user.id;
    if (!yo || !m || !m.guild || m.guild.id !== this.aj.guild || !m.author || m.author.bot || !this.aj.manda.has(String(m.author.id))) return;
    const rol = m.guild.roles?.botRoleFor ? m.guild.roles.botRoleFor(yo) : null;
    const que = orden(m.content, yo, rol && rol.id);
    if (!que) return;
    await this.leerAjustes(30);
    const no = que === 'entra' ? await this.entrar(m.guild) : this.sal('dlx') ? null : 'noestoy';
    try {
      if (no) await m.reply({ content: NO[no], allowedMentions: { parse: [], repliedUser: false } });
      else await m.react('✅');
    } catch (e) { this.anotar('⚠️ cypher: no pude contestar:', String((e && e.message) || e).slice(0, 100)); }
  }

  // ── entrar y salir ──

  gente(canal) { return [...canal.members.values()].filter((x) => !x.user?.bot).length; }
  otraMusica(canal) { return [...canal.members.keys()].some((id) => MUSICA.has(String(id))); }
  activa(gid) { return !!this.s && this.s.canal.guild.id === gid; }

  /** Entra, saluda y empieza la ronda. Devuelve por qué no (una clave de `NO`), o null si entró. */
  async entrar(guild) {
    if (!this.aj.prendida) return 'apagada';
    if (this.s) return 'ya';
    if (this.ocupado(guild.id)) return 'ocupada';
    const canal = guild.channels.cache.get(this.aj.canal);
    if (!canal) return 'canal';
    const yo = guild.members.me, ps = yo && canal.permissionsFor(yo);
    if (!ps || !ps.has(['ViewChannel', 'Connect', 'Speak', 'SendMessages']) || yo.communicationDisabledUntilTimestamp > this.ahora()) return 'permiso';
    if (this.otraMusica(canal)) return 'musica';
    const s = this.s = { canal, adentro: false, desde: this.ahora(), vacia: 0, msg: null, sonaron: [] };
    s.cabina = this.cabina(canal, () => { if (this.s === s) this.sal('caida'); });
    try {
      await s.cabina.entrar();
    } catch (e) {
      s.cabina.salir();
      if (this.s !== s) return 'ocupada';                 // la soltó un evento mientras entraba: no es una falla
      this.s = null;
      this.anotar('⚠️ cypher: no pude entrar:', String((e && e.message) || e).slice(0, 100));
      return 'falla';
    }
    if (this.s !== s) { s.cabina.salir(); return 'ocupada'; }
    s.adentro = true;
    this.anotar(`🎤 cypher: adentro, con ${this.beats.length} beats`);
    this.ronda(s).catch((e) => { this.anotar('⚠️ cypher:', String((e && e.message) || e).slice(0, 150)); if (this.s === s) this.sal('beats'); });
    return null;
  }

  /** Se va YA. `true` si estaba. */
  sal(porque) {
    const s = this.s;
    if (!s) return false;
    this.s = null;
    s.cabina.salir();
    this.anotar(`🎤 cypher: afuera (${porque}), sonaron ${s.sonaron.length} beats en ${Math.round((this.ahora() - s.desde) / MIN)} min`);
    s.fin = porque;
    if (s.msg) this.escribir(s);
    return true;
  }

  /** Hay algo para grabar en ese servidor, o abre «PRUEBA TU MIC»: suelta la llamada en el momento. */
  ceder(gid) { if (this.activa(gid)) this.sal('grabar'); }

  // ── la ronda ──

  /** El mensaje de la sala, uno solo que se edita. De a uno a la vez: el del final no lo pisa uno que venía atrás. */
  escribir(s) {
    s.cola = (s.cola || Promise.resolve()).then(async () => {
      const content = mensaje({ beat: s.sonaron.at(-1), fin: s.fin ?? null, sonaron: s.sonaron });
      const cuerpo = { content, allowedMentions: { parse: [] } };
      if (s.msg) await s.msg.edit(cuerpo);
      else if (!s.fin) s.msg = await s.canal.send(cuerpo);
    }).catch((e) => this.anotar('⚠️ cypher: no pude escribir en la sala:', String((e && e.message) || e).slice(0, 100)));
    return s.cola;
  }

  async ronda(s) {
    await this.escribir(s);
    if (this.s === s) await s.cabina.frase('cypher').catch(() => {});
    let mazo = [], fallas = 0;
    while (this.s === s) {
      if (!mazo.length) mazo = barajar(this.beats, s.sonaron.at(-1), this.azar);
      const b = mazo.shift();
      if (!b || fallas >= FALLAS_MAX) { this.sal('beats'); return; }
      let x = null;
      try {
        x = await this.sonido(b, this.aj);
        if (this.s !== s) return;
        const t = this.ahora(), empezo = () => { s.sonaron.push(b); this.escribir(s); };
        await s.cabina.sonar(x.corriente, empezo);
        if (this.s === s && this.ahora() - t < SONO_MIN_S * 1000) throw new Error('no sonó');
        fallas = 0;
      } catch (e) {
        fallas++;
        if (this.s === s) this.anotar(`⚠️ cypher: ${b.archivo}:`, String((e && e.message) || e).slice(0, 100));
      } finally {
        x?.fin();
      }
      if (this.s === s) await this.esperar(fallas ? 2000 : 500);
    }
  }

  /** Cada 5 s: ¿sigue teniendo que estar? */
  async vuelta() {
    await this.leerAjustes();
    const s = this.s;
    if (!s || !s.adentro) return;
    const t = this.ahora(), gid = s.canal.guild.id;
    if (!this.aj.prendida) return void this.sal('apagada');
    if (this.ocupado(gid)) return void this.sal('grabar');
    const donde = s.canal.guild.members.me?.voice?.channelId;
    if (donde && donde !== s.canal.id) return void this.sal('movida');
    if (this.otraMusica(s.canal)) return void this.sal('musica');
    if (t - s.desde >= this.aj.tope) return void this.sal('tope');
    if (this.gente(s.canal)) { s.vacia = 0; return; }
    s.vacia ||= t;
    if (t - s.vacia >= this.aj.vacia) this.sal('vacia');
  }
}
