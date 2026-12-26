// 🎙️ LA PRUEBA DE MICRO: ENTRAS A UN CANAL, ULAYA TE ESCUCHA Y TE DICE EN VOZ QUÉ HACER (21/11/2026).
//
// Dlx, 21/11/2026: *«un canal de voz que el bot te escuche en vivo y pruebe tu mic antes del evento, y el bot te diga
// en voz qué tienes que hacer específicamente»*; a cuándo, *«Armarla ya, bot después»*; la voz, Piper con voz de
// mujer (voz/hacer_voz.py).
//
// LO QUE PASA:
//   1. entras a un canal de `PRUEBA_MICRO` y el bot entra detrás
//   2. «Hola, soy ULAYA… cuando termine la cuenta entra un bit: rapea encima» + «Tres. Dos. Uno. ¡Tiempo!» (Dlx:
//      «el bot tendría que decir 3 2 1 como una batalla real») y entra el beat
//   3. te escucha hasta `VOZ_OBJETIVO_S` de voz (o `ESCUCHAR_MAX_S`); con menos de `VOZ_MIN_S`, «no te escuché»
//   4. te mide con lo mismo que el grabador (calidad.js) y te dice el problema más grave y cómo arreglarlo, o «perfecto»
//   5. «Así te escuchan los demás» y te pone `ECO_S` de tu propia voz, tal como llegó
//   6. lo mismo por escrito en el chat del canal, con tu mención, y sale
//
// ⚠️ UN BOT ESTÁ EN UNA SOLA LLAMADA POR SERVIDOR. Con el bot de siempre, la prueba no entra si está grabando en ese
// servidor (lo dice por escrito, una vez cada `OCUPADO_CADA`) y el grabador no entra mientras hay una prueba (index.js
// pregunta `activa()`): si no, Discord movería al bot de una llamada a la otra a mitad de una grabación. Con
// `PRUEBA_TOKEN` en Railway la hace un segundo bot, con su propio grupo de conexiones, y las dos cosas van juntas.
//
// ⚠️ NO SE GUARDA NADA: lo que dijiste vive en memoria lo que dura la prueba y el .ogg del eco se borra al terminar.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import {
  joinVoiceChannel, createAudioPlayer, createAudioResource, StreamType, AudioPlayerStatus, entersState,
  VoiceConnectionStatus, EndBehaviorType, NoSubscriberBehavior,
} from '@discordjs/voice';
import { PistaOpus, muestrasDe, HZ } from './ogg.js';
import { MedidorVoz, TEXTOS, VOZ_MIN_S, COLADO, creditoDe, resumenTurno } from './calidad.js';
import { beatColado, pcmDe } from './beat_colado.js';

const VOZ = path.join(path.dirname(fileURLToPath(import.meta.url)), 'voz');
export const VOZ_OBJETIVO_S = 8;      // con esto de voz ya alcanza para medir
export const ESCUCHAR_MAX_S = 20;     // si en este tiempo no juntó `VOZ_MIN_S`, «no te escuché»
export const ECO_S = 5;               // cuánto de tu voz te devuelve
const OCUPADO_CADA = 30 * 60000;      // el «estoy grabando» por escrito, como mucho una vez cada media hora por canal
//: las frases que tiene que haber en voz/ (las revisa prueba.js)
export const FRASES = ['hola', 'hola_beat', 'cuenta', 'noteoigo', 'bien', 'bajo', 'satura', 'corta', 'telefono', 'escucha',
  'otravez', 'deauno'];
//: 🗣️ las de «PRUEBA TU MIC» (prueba_mic.js, 22/12/2026) que tienen su texto en frases.json y todavía no su .ogg: sin él, eso
//: va sólo por escrito. Se hacen con voz/hacer_voz.py --solo <clave>, y empiezan a sonar sin tocar nada más
//: (`cypher`: el saludo del cypher, cypher.js)
export const OPCIONALES = ['siguiente', 'cierro', 'cerrada', 'colado', 'cypher'];
//: buscar el beat adentro del micrófono (beat_colado.js) no puede hacer esperar a nadie: si tarda más, no se dice nada
const COLADO_TOPE_MS = 5000;
//: con menos voz que esto, todavía no contestó (un clic no es una respuesta)
const CONTESTA_S = 0.6;

// ── 🚦 LOS LÍMITES (Dlx, 21/11/2026: «tenemos que añadir pruebas para evitar que la gente abuse o cooldowns») ──
// Por persona: `POR_PERSONA_HORA` pruebas por hora y `ENTRE_PRUEBAS_S` entre una y otra; por servidor,
// `POR_SERVIDOR_HORA`. Pasado el límite el bot NO entra a la llamada: lo dice por escrito UNA vez por bloqueo, así
// entrar y salir no sirve para llenar el chat. Cuenta al entrar el bot, también si te vas a la mitad. Todo se cambia
// en Railway sin tocar código (`PRUEBAS_POR_HORA`, `PRUEBAS_ENTRE_S`, `PRUEBAS_SERVIDOR_HORA`). Vive en memoria: un
// reinicio lo vacía, y eso está bien (un reinicio es raro y nadie lo provoca).
const n = (v, d) => (Number.isFinite(Number(v)) && String(v ?? '').trim() !== '' ? Number(v) : d);
export const POR_PERSONA_HORA = n(process.env.PRUEBAS_POR_HORA, 3);
export const ENTRE_PRUEBAS_S = n(process.env.PRUEBAS_ENTRE_S, 60);
export const POR_SERVIDOR_HORA = n(process.env.PRUEBAS_SERVIDOR_HORA, 40);
const HORA = 3600000;

/** ¿Puede probar ahora? `null` si sí; si no, `{ por: 'seguido'|'persona'|'servidor', en: ms hasta que pueda }`. */
export function limite(mios = [], delServidor = [], ahora = Date.now()) {
  const m = mios.filter((t) => ahora - t < HORA);
  if (m.length && ahora - Math.max(...m) < ENTRE_PRUEBAS_S * 1000) {
    return { por: 'seguido', en: ENTRE_PRUEBAS_S * 1000 - (ahora - Math.max(...m)) };
  }
  if (m.length >= POR_PERSONA_HORA) return { por: 'persona', en: HORA - (ahora - Math.min(...m)) };
  const s = delServidor.filter((t) => ahora - t < HORA);
  if (s.length >= POR_SERVIDOR_HORA) return { por: 'servidor', en: HORA - (ahora - Math.min(...s)) };
  return null;
}

/** Lo que dice el bot cuando alguien llegó al límite. */
export function textoLimite(lim, id) {
  const min = Math.max(1, Math.ceil(lim.en / 60000));
  if (lim.por === 'seguido') return `🎙️ <@${id}> espera un minuto entre una prueba y otra.`;
  if (lim.por === 'persona') return `🎙️ <@${id}> ya probaste tu micro ${POR_PERSONA_HORA} veces en la última hora. `
    + `Vuelve a probar en ${min} min.`;
  return `🎙️ Hubo muchas pruebas de micro en este servidor en la última hora. Vuelve a probar en ${min} min.`;
}

// ── 🎵 EL BEAT (Dlx, 21/11/2026: «para hacerlo más real, que ULAYA reproduzca un beat para que el MC pruebe»).
// Sólo de los beatmakers de `datos/beatmakers.json` (los que dieron permiso) o de beats «Free»/«Uso libre». Cada uno
// es un recorte hecho por `voz/hacer_beat.py`, y se acredita en el mensaje del final. Sin beats, la prueba es la de
// antes («habla o rapea», con la cuenta suelta).
//
// 🥊 LA CUENTA VA ADENTRO DEL BEAT (Dlx, 21/11/2026: *«ULAYA tiene que decir 3 2 1 dentro del beat… cuando la 4.ª barra
// va a acabar»*). Cada recorte son 4 barras de beat con «¡Tres! ¡Dos! ¡Uno! ¡Tiempo!» en los 4 golpes de la 4.ª, y el
// MC entra en el 1 siguiente: `entra_s`. Se empieza a escuchar ahí, no antes: lo que alguien diga durante la intro no
// es su rapeo. Un beat sin `entra_s` (de antes de esto) no se usa.
export function beats() {
  try {
    const l = JSON.parse(fs.readFileSync(path.join(VOZ, 'beats', 'beats.json'), 'utf8')).beats || [];
    return l.filter((b) => b && b.archivo && typeof b.entra_s === 'number' && fs.existsSync(path.join(VOZ, 'beats', b.archivo)));
  } catch (e) {
    return [];
  }
}

/**
 * 🎧 LA CABINA: el bot adentro de una llamada, probando micros. La usan la prueba de siempre (`PruebaMicro`: entra detrás de
 * una persona y sale) y «PRUEBA TU MIC» (`prueba_mic.js`: se queda media hora y pasan de a uno). `salir()` se puede llamar en
 * cualquier momento, también a mitad de un turno: corta el audio, suelta la llamada en el acto y borra la voz.
 */
export class Cabina {
  //: `sorda`: entra sin escuchar (el cypher, cypher.js: sólo pone el beat)
  constructor({ canal, grupo = 'default', alCaerse = () => {}, sorda = false }) {
    Object.assign(this, { canal, grupo, alCaerse, sorda });
    this.fuera = false;
    this.escuchando = null;
  }

  async entrar() {
    const canal = this.canal;
    const con = this.con = joinVoiceChannel({
      channelId: canal.id, guildId: canal.guild.id, adapterCreator: canal.guild.voiceAdapterCreator,
      selfDeaf: this.sorda, selfMute: false, group: this.grupo,
    });
    await entersState(con, VoiceConnectionStatus.Ready, 20000);
    if (this.fuera) throw new Error('salió mientras entraba');
    con.on('error', () => {});
    // la sacaron o la movieron: no pelea por volver, lo decide quien la abrió
    con.on(VoiceConnectionStatus.Disconnected, async () => {
      try {
        await Promise.race([entersState(con, VoiceConnectionStatus.Signalling, 5000),
          entersState(con, VoiceConnectionStatus.Connecting, 5000)]);
      } catch (e) {
        if (!this.fuera) { this.salir(); this.alCaerse(); }
      }
    });
    this.player = createAudioPlayer({ behaviors: { noSubscriber: NoSubscriberBehavior.Play } });
    this.player.on('error', () => {});
    con.subscribe(this.player);
  }

  async decir(archivo) {
    if (this.fuera) return;
    const player = this.player;
    player.play(createAudioResource(fs.createReadStream(archivo), { inputType: StreamType.OggOpus }));
    await entersState(player, AudioPlayerStatus.Playing, 5000);
    await entersState(player, AudioPlayerStatus.Idle, 30000);
  }

  /** Una corriente de Ogg Opus entera, dure lo que dure (los beats del cypher). `empezo()` cuando ya se oye. Vuelve al terminar o con `salir()`. */
  async sonar(corriente, empezo = () => {}) {
    if (this.fuera) return;
    const player = this.player;
    player.play(createAudioResource(corriente, { inputType: StreamType.OggOpus }));
    await entersState(player, AudioPlayerStatus.Playing, 15000);
    empezo();
    if (player.state.status !== AudioPlayerStatus.Idle) await new Promise((r) => { player.once(AudioPlayerStatus.Idle, r); });
  }

  /** Una frase de voz/. `false` si todavía no tiene su .ogg (las de `OPCIONALES`: entonces va sólo por escrito). */
  async frase(k) {
    const f = path.join(VOZ, k + '.ogg');
    if (this.fuera || !fs.existsSync(f)) return false;
    await this.decir(f);
    return true;
  }

  /** Suelta la llamada YA. Se puede llamar dos veces. */
  salir() {
    this.fuera = true;
    try { this.escuchando?.(); } catch (e) { /* ya estaba */ }
    try { this.player?.stop(true); } catch (e) { /* ya estaba */ }
    try { this.con?.destroy(); } catch (e) { /* ya estaba */ }
  }

  /**
   * Un turno de punta a punta. `sigue()`: si la persona sigue ahí. `saludo`: la explicación (sin ella, directo al beat).
   * `sinVozS`: a los cuántos segundos sin nada de voz se da por que no contesta. `alMedir(r, t)`: apenas se sabe, antes de
   * decirlo en voz. Devuelve `{r, beat, medida, colado}`; `r`: 'bien', un problema de calidad.js, 'silencio' o 'sefue' (se fue la
   * persona, o el bot soltó la llamada). `colado`: su micrófono agarra el beat. Va aparte de `r` a propósito: está probado sólo con
   * micrófonos simulados, así que un falso aviso agrega una frase con su porqué, y nunca cambia el «suenas bien» ni el turno.
   * 🔒 La voz vive en memoria y en una carpeta temporal que se borra acá mismo, pase lo que pase.
   */
  async probar(id, { sigue: esta, saludo = true, sinVozS = ESCUCHAR_MAX_S, alMedir = async () => {} }) {
    const sigue = () => !this.fuera && esta();
    const con = this.con, player = this.player;
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'micro-'));
    const lista = beats();
    const beat = lista.length ? lista[Math.floor(Math.random() * lista.length)] : null;
    const sale = (r, medida, colado = false) => ({ r, beat, medida, colado });
    // la voz, y aparte todo lo que mandó desde que arrancó el beat (con la intro): eso es sólo para buscar el beat adentro
    const paquetes = [], desdeBeat = [];
    let st = null, voz = 0, t0 = null, arranco = null, fin = () => {};
    const oir = () => {
      st = con.receiver.subscribe(id, { end: { behavior: EndBehaviorType.Manual } });
      st.once('error', () => fin());
      st.on('data', (p) => {
        const t = performance.now(), b = Buffer.from(p);
        if (arranco != null) desdeBeat.push({ p: b, ms: t - arranco });
        if (t0 == null) return;                      // la intro no cuenta como voz
        paquetes.push({ p: b, ms: t - t0 });
        voz += muestrasDe(b) / HZ;
        if (voz >= VOZ_OBJETIVO_S) fin();
      });
    };
    try {
      if (saludo) await this.frase(beat ? 'hola_beat' : 'hola');
      if (!sigue()) return sale('sefue');
      if (beat) {
        // el beat trae la cuenta adentro: se espera hasta el 1 donde entra el MC (250 ms antes, por si arranca justo)
        player.play(createAudioResource(fs.createReadStream(path.join(VOZ, 'beats', beat.archivo)), { inputType: StreamType.OggOpus }));
        await entersState(player, AudioPlayerStatus.Playing, 5000).catch(() => {});
        arranco = performance.now();
        oir();
        while (performance.now() - arranco < beat.entra_s * 1000 - 250) {
          if (!sigue()) { player.stop(true); return sale('sefue'); }
          await new Promise((r) => setTimeout(r, 200));
        }
      } else {
        await this.frase('cuenta');
      }
      if (!sigue()) return sale('sefue');

      // ── escuchar (con el beat sonando, si hay) ──
      if (!st) oir();
      t0 = performance.now();
      await new Promise((listo) => {
        const reloj = setInterval(() => {
          const s = (performance.now() - t0) / 1000;
          if (!sigue() || s > ESCUCHAR_MAX_S || (s > sinVozS && voz < CONTESTA_S)) fin();
        }, 250);
        fin = this.escuchando = () => { clearInterval(reloj); this.escuchando = null; fin = () => {}; st.destroy(); listo(); };
      });
      if (beat && !this.fuera) {
        player.stop(true);
        await entersState(player, AudioPlayerStatus.Idle, 3000).catch(() => {});
      }
      if (!sigue()) return sale('sefue');
      if (voz < VOZ_MIN_S) {
        await alMedir('silencio', sale('silencio'));
        await this.frase('noteoigo');
        return sale('silencio');
      }

      // ── medir: lo mismo que mide el grabador ──
      const m = new MedidorVoz(id);
      paquetes.forEach(({ p, ms }) => m.agregar(p, ms));
      const v = await m.ventana(dir);
      const t = sale(v.problema || 'bien', v.medida, !v.problema && await this.agarraElBeat(dir, beat, desdeBeat, v.medida?.db));
      if (!sigue()) return t;
      await alMedir(t.r, t);
      await this.frase(t.r);
      if (t.colado) await this.frase('colado');
      if (!sigue()) return t;

      // ── el eco: los últimos segundos de tu voz, tal como llegaron ──
      const eco = path.join(dir, 'eco.ogg');
      const pista = new PistaOpus(eco);
      let n = 0;
      const desde = Math.max(0, paquetes.length - Math.round(ECO_S * 50));
      paquetes.slice(desde).forEach(({ p }) => pista.agregar(p, (n++) * 20));
      pista.cerrar();
      await this.frase('escucha');
      await this.decir(eco);
      await this.frase('otravez');
      return t;
    } finally {
      try { st?.destroy(); } catch (e) { /* ya estaba */ }
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }

  /** ¿Su micrófono agarra el beat que puso ULAYA? Los dos audios cuentan desde que arrancó el beat. Ante cualquier duda, no. */
  async agarraElBeat(dir, beat, desdeBeat, vozDb) {
    if (!beat || !desdeBeat.length) return false;
    try {
      const f = path.join(dir, 'desde-beat.ogg');
      const pista = new PistaOpus(f);
      desdeBeat.forEach(({ p, ms }) => pista.agregar(p, ms));
      pista.cerrar();
      const mirar = async () => beatColado(await pcmDe(f), await pcmDe(path.join(VOZ, 'beats', beat.archivo)), { voz_db: vozDb ?? null });
      let tope;
      const x = await Promise.race([mirar(), new Promise((s) => { tope = setTimeout(s, COLADO_TOPE_MS, null); })]);
      clearTimeout(tope);
      return !!(x && x.colado);
    } catch (e) { return false; }
  }
}

export class PruebaMicro {
  /**
   * @param {object} o
   * @param {import('discord.js').Client} o.client  el bot que hace la prueba
   * @param {string[]} o.canales                    los canales de voz de prueba
   * @param {string} o.grupo                        el grupo de conexiones de @discordjs/voice ('default' si es el bot de siempre)
   * @param {(gid: string) => boolean} o.ocupado    si ese bot está grabando en ese servidor
   * @param {Function} o.anotar                     el log
   */
  constructor({ client, canales, grupo = 'default', ocupado = () => false, anotar = console.log }) {
    Object.assign(this, { client, canales: new Set(canales), grupo, ocupado, anotar });
    this.sesiones = new Map();      // guild -> { canal, persona }
    this.avisoOcupado = new Map();  // canal -> cuándo
    this.usos = new Map();          // persona -> [cuándo probó]
    this.usosSv = new Map();        // guild -> [cuándo]
    this.avisoLimite = new Map();   // persona -> hasta cuándo no se le vuelve a decir que llegó al límite
  }

  /** ¿Hay una prueba en curso en ese servidor? (el grabador no entra mientras tanto) */
  activa(gid) { return this.sesiones.has(gid); }

  /** Lo llama `VoiceStateUpdate`. */
  async cambio(antes, ahora) {
    const canal = ahora.channel;
    if (!canal || !this.canales.has(canal.id) || ahora.member?.user?.bot || antes.channelId === canal.id) return;
    const gid = canal.guild.id;
    if (this.ocupado(gid)) {
      if (Date.now() - (this.avisoOcupado.get(canal.id) || 0) > OCUPADO_CADA) {
        this.avisoOcupado.set(canal.id, Date.now());
        await canal.send({ content: '🎙️ Ahora estoy grabando la competencia de este servidor. Prueba tu micro antes del '
          + 'próximo evento.', allowedMentions: { parse: [] } }).catch(() => {});
      }
      return;
    }
    if (this.sesiones.has(gid)) return;           // ya hay una: la de quien llegó primero
    const t = Date.now();
    const lim = limite(this.usos.get(ahora.id), this.usosSv.get(gid), t);
    if (lim) {
      if (t >= (this.avisoLimite.get(ahora.id) || 0)) {
        this.avisoLimite.set(ahora.id, t + lim.en);
        this.anotar(`🚦 prueba de micro: límite (${lim.por})`);
        await canal.send({ content: textoLimite(lim, ahora.id), allowedMentions: { users: [ahora.id] } }).catch(() => {});
      }
      return;
    }
    const recorta = (l) => (l || []).filter((x) => t - x < HORA).concat(t);
    this.usos.set(ahora.id, recorta(this.usos.get(ahora.id)));
    this.usosSv.set(gid, recorta(this.usosSv.get(gid)));
    this.sesiones.set(gid, { canal: canal.id, persona: ahora.id });
    try {
      await this.probar(canal, ahora.member);
    } catch (e) {
      this.anotar('⚠️ prueba de micro:', String(e.message || e).slice(0, 150));
    } finally {
      this.sesiones.delete(gid);
    }
  }

  async probar(canal, miembro) {
    const humanos = () => [...canal.members.values()].filter((m) => !m.user.bot);
    const sigue = () => canal.members.has(miembro.id);
    const cabina = new Cabina({ canal, grupo: this.grupo });
    try {
      await cabina.entrar();
      this.anotar(`🎙️ prueba de micro en ${canal.guild.name} / ${canal.name}`);
      if (humanos().length > 1) { await cabina.frase('deauno'); return; }
      const t = await cabina.probar(miembro.id, { sigue });
      if (t.r === 'sefue') return;
      const credito = creditoDe(t.beat);
      if (t.r === 'silencio') {
        await this.escribir(canal, `🎙️ <@${miembro.id}> no te escuché: revisa que tu micrófono no esté silenciado y que `
          + 'en Ajustes de usuario → Voz y video esté elegido el correcto.' + credito, miembro.id);
        return;
      }
      this.anotar(resumenTurno(t));
      await this.escribir(canal, (t.r !== 'bien' ? TEXTOS[t.r](miembro.id)
        : `🎙️ <@${miembro.id}> se te escucha **perfecto**. Estás listo para competir.` + (t.colado ? COLADO : '')) + credito, miembro.id);
    } finally {
      cabina.salir();
    }
  }

  async escribir(canal, texto, id) {
    await canal.send({ content: texto, allowedMentions: { users: [id] } })
      .catch((e) => this.anotar('⚠️ no pude escribir en la prueba de micro:', String(e.message || e).slice(0, 100)));
  }
}
