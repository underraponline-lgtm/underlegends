// 🎙️ «PRUEBA TU MIC» (22/12/2026): ULAYA ESPERA EN SU CANAL MEDIA HORA ANTES DE CADA EVENTO DE DRA Y PASAN DE A UNO.
//
// Dlx, 22/12/2026: *«la idea es que ahí haya un canal llamado PRUEBA TU MIC y que esté ULAYA por 30 minutos antes de que
// empiece el evento, sólo en DRA esto de momento»*. Y antes: de a una persona, dos o tres intentos como máximo.
//
// LO QUE PASA:
//   · 30 min antes de un evento con hora (`/avisos/anunciados-ciclo` + `/avisos/vivo`, lo que el grabador ya lee) entra sola
//     al canal de voz cuyo nombre diga «prueba tu mic» y se queda hasta 5 min antes. Fuera de ese rato no entra: a quien
//     llega le escribe UNA vez cuándo abre la próxima.
//   · pasan por orden de llegada. La fila, quién va y cómo salió cada uno están en UN mensaje que se edita (el panel); al que
//     le toca lo menciona otro mensaje, que se borra con el turno siguiente.
//   · 2 intentos por evento, y un tercero sólo si no espera nadie. Para repetir se sale y se vuelve a entrar (es lo que dicen
//     las frases grabadas), y vas al final de la fila. Quien no contesta pierde el turno a los pocos segundos.
//   · UNA PERSONA A LA VEZ (Dlx, 22/12/2026: «que sea sólo 1 persona de límite»): el canal tiene tope 2, porque ULAYA también ocupa
//     un lugar. Con el canal lleno, quien ya no tiene turno sale solo a los `SALIR_S`: si se queda, no entra nadie más. Con lugar
//     de sobra no se saca a nadie.
//   · el turno (saludo, beat con la cuenta, medir, decirlo en voz, el eco) es el de siempre: `Cabina` de microfono.js.
//
// 🔴 LA GRABACIÓN SIEMPRE MANDA. Un bot está en una sola llamada por servidor. Cuando `vuelta()` (index.js) ve una llamada
// para grabar llama a `ceder()`: no empieza otro turno, y a los `CEDER_S` suelta la llamada aunque haya alguien a la mitad (la
// grabación entra a los 60 s de haberla visto). Y justo antes de grabar, `soltar()`. Este archivo nunca hace esperar a nadie.
// ⚠️ Eso incluye al organizador: si está en otra llamada con una persona más dentro de la media hora, ULAYA se va a grabar y la
// prueba se corta. `cede_al_organizador: false` (en el interruptor) hace que esa entrada, y SÓLO ésa —sin llave en juego—,
// espere a que cierre la prueba, 5 min antes del evento. El arreglo de fondo es un segundo bot (`PRUEBA_TOKEN`): no se estorban.
//
// 🔘 EL INTERRUPTOR: `datos/prueba_mic.json` del repo (poner true o false y commitear; se lee cada 5 min, sin reiniciar nada).
// Sin poder leerlo al arrancar, apagada. `PRUEBA_TU_MIC=0` en Railway la saca del todo.
//
// 🔒 NO SE GUARDA NADA: la voz vive en memoria y en una carpeta temporal que se borra al terminar cada turno, y no va a ninguna
// IA. La fila vive en memoria; tras un reinicio se rearma leyendo el propio panel. El log dice cuántos, nunca quién.
// ⚠️ Sin discord.js ni @discordjs/voice acá: la llamada (`cabina`) entra por parámetro, así prueba_mic_prueba.js corre sin red y
// sin node_modules.
import { TEXTOS, NOMBRE_PROBLEMA, COLADO, creditoDe } from './calidad.js';

const MIN = 60000;
//: el canal, por su nombre (con adornos y emojis alrededor da igual)
export const CANAL = 'pruebatumic';
export const AJUSTES_URL = 'https://raw.githubusercontent.com/underraponline-lgtm/underlegends/main/datos/prueba_mic.json';
export const AJUSTES_CADA_S = 300;
//: 2 intentos, y el tercero sólo si no espera nadie
export const INTENTOS = 2, INTENTOS_MAX = 3;
//: silenciado al empezar su turno: tiene esto para abrir el micrófono; y sin nada de voz desde que entra el beat, esto
export const SILENCIADO_S = 10, SIN_VOZ_S = 8;
//: con el canal lleno, cuánto se queda quien ya no tiene turno (para leer cómo le fue, o activar el micrófono)
export const SALIR_S = 20;
//: con menos de esto para el cierre no empieza otro turno (uno largo dura cerca de 70 s), y si uno se pasa, se corta
export const TURNO_MIN_S = 80, GRACIA_S = 30;
export const AVISO_CIERRE_S = 120;
//: cuánto puede tardar en soltar la llamada cuando hay algo para grabar (la grabación espera 60 s: `ESPERA_ENTRAR`), y a los
//: cuánto se olvida si al final no se grabó
export const CEDER_S = 30, CEDER_VENCE_S = 60;
//: dos eventos pegados: desde `margen` antes del primero hasta esto después de su hora, no se abre la del segundo
export const DESPUES_MIN = 20;
//: una ventana de menos que esto no se abre
export const VENTANA_MIN = 5;
//: el aviso escrito a quien entra fuera de hora se borra solo
export const AVISO_DURA_S = 300;
const COLOR = 0xe41373;
const PAGINA = 'https://underlegends.pages.dev/freestyle-rap/eventos';

const norma = (s) => String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
/** ¿Es un canal de «PRUEBA TU MIC»? El grabador no graba ahí, y su gente no es el público del evento. */
export const esCanalPrueba = (c) => !!c && norma(c.name).includes(CANAL);

/** El interruptor, limpio. Sólo `true` prende; los números fuera de lugar vuelven a los de Dlx. */
export function ajustes(d) {
  const n = (v, de, a, x) => (Number.isFinite(v) && v >= de && v <= a ? v : x);
  const sv = new Map(Object.entries((d && d.servidores) || {}).filter(([g, s]) => /^\d{5,25}$/.test(g) && s).map(([g, s]) => [g, String(s)]));
  return { prendida: !!d && d.prendida === true, servidores: sv, antes: n(d && d.antes_min, 10, 60, 30) * MIN,
    margen: n(d && d.margen_min, 5, 20, 5) * MIN, cede: !(d && d.cede_al_organizador === false) };
}

// ── ⏰ cuándo ──────────────────────────────────────────────────────────────

/**
 * Los eventos de un servidor con hora clara, ya con sus atrasos: `[{k, ini, n}]` por hora. `k` es la hora original en ms: no
 * cambia aunque el evento se atrase, y con ella se cuentan los intentos.
 *
 * `ev`: `[[guild, ini, autor]]` de `/avisos/anunciados-ciclo`. ⚠️ Un evento cancelado DESPUÉS de avisarse sigue saliendo ahí, y
 * uno atrasado sale con su hora vieja: por eso se cruza con `anuncios`, `cancelados` y `estados` de `/avisos/vivo`.
 */
export function eventosDe({ gid, sv, ev = [], anuncios = [], cancelados = [], estados = [] }) {
  const minuto = (t) => Math.round(Number(t) / MIN);
  const con = new Map();        // id -> {k, ini, n}
  const vistos = new Set();     // los minutos que ya explica un anuncio o una cancelación (la fila de `ev` no trae id)
  const canc = cancelados.filter((c) => c && c.sv === sv);
  const cancId = new Set(canc.map((c) => String(c.id)));
  for (const c of canc) if (c.ini) vistos.add(minuto(c.ini));
  const ultimo = new Map();     // id -> lo último que avisó el organizador de ese evento
  for (const e of estados) {
    if (!e || e.sv !== sv || !e.evento) continue;
    const y = ultimo.get(String(e.evento));
    if (!y || Number(e.pub) > Number(y.pub)) ultimo.set(String(e.evento), e);
  }
  for (const a of anuncios) {
    if (!a || a.sv !== sv || !Number(a.ini)) continue;
    vistos.add(minuto(a.ini));
    if (a.cx || cancId.has(String(a.id))) continue;
    const e = ultimo.get(String(a.id));
    let ini = Number(a.ini);
    if (e && e.tipo === 'cancelado') continue;
    if (e && e.tipo === 'pausado') { if (!Number(e.nueva)) continue; ini = Number(e.nueva); }
    if (e && e.tipo === 'atrasado') ini = Number(e.nueva) || ini + (Number(e.mas) || 0);
    con.set(String(a.id), { k: Number(a.ini), ini, n: limpio(a.n) });
  }
  for (const f of ev) {
    if (!Array.isArray(f) || String(f[0]) !== gid || !Number(f[1]) || vistos.has(minuto(f[1]))) continue;
    vistos.add(minuto(f[1]));
    con.set('ev' + f[1], { k: Number(f[1]), ini: Number(f[1]), n: '' });
  }
  return [...con.values()].sort((a, b) => a.ini - b.ini);
}

/** La ventana de ahora o, si no hay, la próxima: `{k, ini, n, abre, cierra, abierta}` o `null`. */
export function ventana(eventos, ahora, { antes, margen }) {
  for (const e of eventos) {
    let abre = e.ini - antes;
    const cierra = e.ini - margen;
    if (ahora >= cierra) continue;
    for (const o of eventos) {
      // otro que arranca antes: mientras empieza, ULAYA tiene que estar libre para grabarlo
      if (o.ini < e.ini) abre = Math.max(abre, o.ini + DESPUES_MIN * MIN);
    }
    if (cierra - abre < VENTANA_MIN * MIN) continue;
    return { ...e, abre, cierra, abierta: ahora >= abre };
  }
  return null;
}

// ── 👥 la fila ─────────────────────────────────────────────────────────────

/**
 * Quién espera, en orden. `llegadas`: `Map(id -> {t, hecho})` de los que están en el canal; `intentos`: `Map(id -> n)`.
 * Los del tercer intento van aparte: sólo pasan si no espera nadie más.
 */
export function filaDe(llegadas, intentos, turno = null) {
  const e = [...llegadas].filter(([id, x]) => !x.hecho && id !== turno).sort((a, b) => a[1].t - b[1].t).map(([id]) => id);
  const van = (id) => intentos.get(id) || 0;
  return { fila: e.filter((id) => van(id) < INTENTOS), extra: e.filter((id) => van(id) >= INTENTOS && van(id) < INTENTOS_MAX) };
}

// ── ✍️ los textos ──────────────────────────────────────────────────────────

const limpio = (s) => String(s || '').replace(/<[^>]*>|[*_`~|\\\r\n]+/g, ' ').replace(/@/g, '').replace(/\s+/g, ' ').trim().slice(0, 60);
const fmt = (o) => new Intl.DateTimeFormat('es', { timeZone: 'America/New_York', ...o });
const horaET = (t) => new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' })
  .format(new Date(t)).replace(/\s/g, ' ') + ' ET';
const diaDe = (t) => fmt({ year: 'numeric', month: 'numeric', day: 'numeric' }).format(new Date(t));
/** «hoy a las 8:30 PM ET» o «el jueves 24 a las 8:30 PM ET». */
export function cuandoET(t, ahora) {
  const a = `a las ${horaET(t)}`;
  if (diaDe(t) === diaDe(ahora)) return `hoy ${a}`;
  return `el ${fmt({ weekday: 'long' }).format(new Date(t))} ${fmt({ day: 'numeric' }).format(new Date(t))} ${a}`;
}
const evento = (w) => (w.n ? `«${w.n}»` : 'el evento');
const antesDe = (w) => `${Math.round((w.ini - w.abre) / MIN)} minutos antes de ${w.n ? `«${w.n}»` : 'que empiece el evento'}`;

/** Lo que se le escribe a quien entra fuera de hora. */
export function textoFuera(id, w, ahora, { grabando = false, antes = 30 * MIN } = {}) {
  if (grabando) return `🎙️ <@${id}> ahora estoy grabando un evento.` + (w ? ` La prueba de micro abre ${cuandoET(w.abre, ahora)}.` : ' La prueba vuelve antes del próximo.');
  if (!w) return `🎙️ <@${id}> la prueba de micro abre ${antes / MIN} minutos antes de cada evento. Ahora no hay ninguno anunciado con hora.`;
  return `🎙️ <@${id}> la prueba de micro abre **${cuandoET(w.abre, ahora)}**, ${antesDe(w)}.`;
}

/** Cómo le fue, por escrito, y qué puede hacer después. */
export function textoResultado(id, r, van, beat, colado = false) {
  const t = r === 'bien' ? `🎙️ <@${id}> **suenas bien**. Estás listo para competir.${colado ? COLADO : ''}`
    : r === 'mudo' ? `🎙️ <@${id}> tu micrófono estaba silenciado y pasé al siguiente.${van < INTENTOS ? ' Actívalo y vuelves a la fila.' : ''}`
      : r === 'silencio' ? `🎙️ <@${id}> no te escuché. Revisa que en Ajustes de usuario → Voz y video esté elegido el micrófono correcto.`
        : TEXTOS[r](id);
  const queda = r === 'bien' && !colado ? '' : van < INTENTOS ? (r === 'mudo' ? '' : '\nPara probar otra vez, sal y vuelve a entrar.')
    : van < INTENTOS_MAX ? '\nYa usaste tus 2 intentos. Si no espera nadie, sal y vuelve a entrar para uno más.' : '\nYa usaste tus 3 intentos.';
  return t + queda + creditoDe(beat);
}

const RESULTADO = { bien: ['✅', 'suena bien'], silencio: ['🔇', 'no se escuchó'], mudo: ['🔇', 'micrófono silenciado'],
  sefue: ['🚪', 'se fue en su turno'] };
const resultado = (r) => RESULTADO[r] || ['🔧', NOMBRE_PROBLEMA[r] || 'por revisar'];
const lista = (l, f, tope) => l.slice(0, tope).map(f).join('\n') + (l.length > tope ? `\ny ${l.length - tope} más` : '');

/**
 * EL PANEL: un solo mensaje, que se edita. También es la memoria: `leerPanel()` rearma la fila y los intentos después de un
 * reinicio, así que lo que cambie acá se cambia allá.
 */
export function panel({ estado, w = null, k = null, ahora, turno = null, fila = [], extra = [], hechos = new Map(), intentos = new Map(),
  sinTurno = [], cerrando = false, antes = 30 * MIN }) {
  const p = ['Rapea unos segundos y te digo si tu micro está listo para competir. De a una persona, por orden de llegada.'];
  if (estado === 'abierta') {
    p.push(cerrando ? `⏳ **Cierro en 2 minutos.** ${w.n ? evento(w) : 'El evento'} empieza a las ${horaET(w.ini)}.`
      : `🟢 **Abierta** hasta las ${horaET(w.cierra)}. ${w.n ? evento(w) : 'El evento'} empieza a las ${horaET(w.ini)}.`);
    p.push(turno ? `**Ahora**\n🎤 <@${turno}>` : fila.length || extra.length ? '' : 'No espera nadie: entra y pasas enseguida.');
    if (fila.length) p.push('**En la fila**\n' + lista(fila, (id, i) => `${i + 1}. <@${id}>`, 15));
    if (extra.length) p.push('**Tercer intento, si no espera nadie**\n' + lista(extra, (id) => `· <@${id}>`, 5));
  } else {
    p.push(estado === 'cede' ? '⏸️ **En pausa.** Hay algo para grabar, y eso va primero.'
      : estado === 'apagada' ? '⚪ **Cerrada por ahora.**' : estado === 'grabando' ? '🔴 **Cerrada.** Estoy grabando el evento.' : '⚪ **Cerrada.**');
    if (sinTurno.length) p.push('Se quedaron sin turno: ' + sinTurno.slice(0, 15).map((id) => `<@${id}>`).join(', '));
    if (estado !== 'apagada') p.push(w ? `Abre **${cuandoET(w.abre, ahora)}**, ${antesDe(w)}.` : `Abre ${antes / MIN} minutos antes de cada evento con hora anunciada.`);
  }
  if (hechos.size) {
    p.push('**Ya pasaron**\n' + lista([...hechos].reverse(), ([id, r]) => `${resultado(r)[0]} <@${id}> ${resultado(r)[1]} · intento ${intentos.get(id) || 1}`, 25));
  }
  return { title: '🎙️ PRUEBA TU MIC', url: PAGINA + '#mic-' + (k || 0), color: COLOR, description: p.filter(Boolean).join('\n\n').slice(0, 4000),
    footer: { text: 'Tienes 2 intentos. Para repetir, sal y vuelve a entrar. Al terminar, sales solo para que pase el siguiente. Tu voz no se guarda.' } };
}

/** Del panel publicado, lo que había: `{k, fila: [ids], intentos, hechos}`, o `null` si ese mensaje no es el panel. */
export function leerPanel(embed) {
  const m = /#mic-(\d+)$/.exec(String((embed && embed.url) || ''));
  if (!m) return null;
  const fila = [], intentos = new Map(), hechos = new Map();
  for (const l of String(embed.description || '').split('\n')) {
    let x = /^(?:🎤|\d+\.|·) <@(\d+)>$/u.exec(l);
    if (x) { fila.push(x[1]); continue; }
    x = /^\S+ <@(\d+)> (.+) · intento (\d+)$/u.exec(l);
    if (!x) continue;
    const r = [...Object.keys(RESULTADO), ...Object.keys(NOMBRE_PROBLEMA)].find((q) => resultado(q)[1] === x[2]);
    intentos.set(x[1], Number(x[3]));
    hechos.set(x[1], r || 'silencio');
  }
  return { k: Number(m[1]), fila, intentos, hechos: new Map([...hechos].reverse()) };
}

// ── 🎧 ULAYA en el canal ───────────────────────────────────────────────────

export class PruebaTuMic {
  /**
   * @param {object} o
   * @param {import('discord.js').Client} o.client  el bot que la hace
   * @param {(canal, alCaerse) => object} o.cabina  `Cabina` de microfono.js (o una de mentira)
   * @param {() => object} o.datos                  `{ev, anuncios, cancelados, estados}`, lo último que leyó el grabador
   * @param {(gid: string) => boolean} o.ocupado    si ese bot está grabando en ese servidor
   */
  constructor({ client, cabina, datos, ocupado = () => false, anotar = console.log, fetch: f = globalThis.fetch,
    ahora = Date.now, esperar = (ms) => new Promise((r) => { setTimeout(r, ms).unref?.(); }) }) {
    Object.assign(this, { client, cabina, datos, ocupado, anotar, fetch: f, ahora, esperar });
    this.aj = ajustes(null);
    this.ajT = 0;
    this.salas = new Map();       // guild -> sala
  }

  arrancar() {
    const vuelta = () => this.vuelta().catch((e) => this.anotar('⚠️ prueba tu mic:', String((e && e.message) || e).slice(0, 150)));
    this.client.on('voiceStateUpdate', (a, b) => { try { this.cambio(a, b); } catch (e) { this.anotar('⚠️ prueba tu mic:', String(e.message || e).slice(0, 150)); } });
    setInterval(vuelta, 5000).unref?.();
    return vuelta();
  }

  /** El interruptor. Si no contesta vale lo último que se leyó; si nunca se leyó, apagada. */
  async leerAjustes() {
    if (this.ajT && this.ahora() - this.ajT < AJUSTES_CADA_S * 1000) return;
    this.ajT = this.ahora();
    try {
      const r = await this.fetch(AJUSTES_URL, { signal: AbortSignal.timeout(10000) });
      if (!r.ok) throw new Error('contestó ' + r.status);
      const n = ajustes(await r.json());
      if (n.prendida !== this.aj.prendida) this.anotar(`🎙️ prueba tu mic: ${n.prendida ? 'prendida' : 'apagada'}`);
      this.aj = n;
    } catch (e) {
      this.ajT -= (AJUSTES_CADA_S - 30) * 1000;               // de nuevo en 30 s
      this.anotar('⚠️ prueba tu mic: no pude leer el interruptor:', String(e.message || e).slice(0, 80));
    }
  }

  async vuelta() {
    await this.leerAjustes();
    for (const gid of new Set([...this.aj.servidores.keys(), ...this.salas.keys()])) await this.tic(gid);
  }

  canalDe(gid) {
    const g = this.client.guilds.cache.get(gid);
    return g ? [...g.channels.cache.values()].find((c) => c.type === 2 && esCanalPrueba(c)) || null : null;
  }

  humanos(canal) { return [...canal.members.values()].filter((m) => !m.user.bot).map((m) => m.id); }

  // ── lo que llama el grabador ──

  /** Hay una llamada para grabar en ese servidor: no empieza otro turno y suelta la llamada en `CEDER_S`. */
  ceder(gid) {
    const s = this.salas.get(gid);
    if (!s) return;
    const t = this.ahora();
    if (!s.cede || t >= s.cede.vence) {
      s.cede = { desde: t, vence: 0 };
      if (s.cabina) this.anotar('🎙️ prueba tu mic: cede la llamada, hay algo para grabar');
    }
    s.cede.vence = t + CEDER_VENCE_S * 1000;
    this.revisar(s);
  }

  /** La grabación entra AHORA: fuera de la llamada, esté como esté. */
  soltar(gid) {
    const s = this.salas.get(gid);
    if (s) this.salir(s);
  }

  /** ¿Está en la llamada de la prueba (o entrando)? El cypher (cypher.js) no entra mientras tanto. */
  adentro(gid) { return !!this.salas.get(gid)?.cabina; }

  /** ¿La entrada por organizador, sin llave en juego, espera a que cierre la prueba? Sólo con `cede_al_organizador: false`. */
  aguanta(gid) {
    const s = this.salas.get(gid);
    return !this.aj.cede && !!(s && s.cabina && s.w && s.w.abierta && this.ahora() < s.w.cierra);
  }

  // ── entradas y salidas ──

  cambio(antes, ahora) {
    const gid = (ahora.guild || antes.guild)?.id;
    const s = this.salas.get(gid);
    if (!s || !this.aj.prendida || ahora.member?.user?.bot || antes.member?.user?.bot) return;
    const id = ahora.id;
    const entro = ahora.channelId === s.canal.id && antes.channelId !== s.canal.id;
    if (entro) {
      s.llegadas.set(id, { t: this.ahora(), hecho: false });
      if (!this.abierta(s)) this.decirFuera(s, id);
    } else if (ahora.channelId !== s.canal.id) {
      if (!s.llegadas.delete(id)) return;
    } else {
      // perdió el turno por silenciado y lo activó: vuelve al final de la fila sin tener que salir
      const x = s.llegadas.get(id);
      const callado = (e) => !!(e.selfMute || e.serverMute);
      if (!x || !x.hecho || s.hechos.get(id) !== 'mudo' || !callado(antes) || callado(ahora)) return;
      s.llegadas.set(id, { t: this.ahora(), hecho: false });
    }
    this.revisar(s);
  }

  abierta(s) {
    const t = this.ahora();
    return this.aj.prendida && !!s.w && s.w.abierta && t < s.w.cierra && !this.ocupado(s.gid) && !this.cediendo(s) && !s.descansa
      && (!!s.cabina || s.w.cierra - t >= TURNO_MIN_S * 1000);      // para un turno que no cabe, no entra
  }

  cediendo(s) { return !!s.cede && this.ahora() < s.cede.vence; }

  async decirFuera(s, id) {
    if (this.cediendo(s) && !this.ocupado(s.gid)) return;     // lo dice el panel, y puede que vuelva a abrir enseguida
    if (!this.ocupado(s.gid) && s.prox && s.prox.abierta) return;
    const clave = id + ':' + (s.prox ? s.prox.k : 0);
    if (s.dicho.has(clave)) return;
    s.dicho.add(clave);
    const m = await this.escribir(s, textoFuera(id, s.prox && !s.prox.abierta ? s.prox : null, this.ahora(), { grabando: this.ocupado(s.gid), antes: this.aj.antes }), id);
    if (m) this.esperar(AVISO_DURA_S * 1000).then(() => this.borrar(m));
  }

  // ── la vuelta ──

  async tic(gid) {
    const canal = this.canalDe(gid);
    let s = this.salas.get(gid);
    const prendida = this.aj.prendida && this.aj.servidores.has(gid);
    if (!canal || !prendida) {
      if (!s) {
        if (prendida && !canal && !this.sinCanal) { this.sinCanal = true; this.anotar('🎙️ prueba tu mic: no veo el canal «PRUEBA TU MIC» en ese servidor'); }
        return;
      }
      s.w = null;
      s.prox = null;
      this.cerrar(s, false);
      if (canal) { s.candadoNo = s.estadoNo = 0; await this.candado(s); await this.pintar(s); }
      this.salas.delete(gid);
      return;
    }
    if (!s || s.canal.id !== canal.id) {
      if (s) this.salir(s);
      s = { gid, canal, k: null, w: null, prox: null, llegadas: new Map(), intentos: new Map(), hechos: new Map(), saludados: new Set(), dicho: new Set(),
        sinTurno: [], turno: null, cabina: null, cede: null, caidas: 0, descansa: 0, panel: null, pintado: '', llamado: null, aviso: null, listo: false };
      this.salas.set(gid, s);
      await this.recordar(s);
      s.listo = true;
    }
    if (!s.listo) return;
    s.canal = canal;
    const t = this.ahora();
    const d = this.datos() || {};
    const w = ventana(eventosDe({ gid, sv: this.aj.servidores.get(gid), ...d }), t, this.aj);
    s.prox = w;
    if (w && w.abierta && s.k !== w.k) this.otroEvento(s, w.k);
    // el evento se atrasó con la prueba ya abierta: si la hora nueva la abriría dentro de poco, sigue abierta en vez de salir y volver
    if (w && !w.abierta && s.w && s.k === w.k && w.abre - t <= this.aj.antes) Object.assign(w, { abre: s.w.abre, abierta: true });
    s.w = w && w.abierta ? w : null;
    if (s.descansa && t >= s.descansa) s.descansa = 0;
    // quien está en el canal y no se vio entrar (llegó con el bot apagado), y quien se fue sin que se viera
    const hay = new Set(this.humanos(canal));
    for (const id of hay) if (!s.llegadas.has(id)) s.llegadas.set(id, { t, hecho: false });
    for (const id of [...s.llegadas.keys()]) if (!hay.has(id)) s.llegadas.delete(id);
    this.revisar(s);
    await this.candado(s);
    await this.pintar(s);
  }

  /**
   * 🔒 EL CANDADO (Dlx, 22/12/2026: «que automáticamente se bloquee el canal y que se abra»): nadie entra fuera de la media
   * hora, ni mientras graba. Se mira cómo está de verdad el canal y se cambia sólo si hace falta: vale también si se reinició a
   * la mitad o si alguien lo tocó a mano. A quien ya está adentro no se lo saca, y mientras cede por un rato no se cierra. Debajo del nombre dice
   * cuándo abre, porque con candado el panel no se puede leer.
   */
  async candado(s) {
    const ow = s.canal.permissionOverwrites;
    if (!ow || !ow.edit) return;
    const t = this.ahora();
    const abre = this.aj.prendida && !!s.w && t < s.w.cierra && !this.ocupado(s.gid);
    const de = ow.cache.get(s.gid);
    const cerrado = !!(de && de.deny.has('Connect'));
    if (abre === cerrado && !(s.candadoNo > t)) {
      s.candadoNo = t + 15 * 1000;                         // lo que tarda Discord en contar el cambio
      try {
        await ow.edit(s.gid, { Connect: abre }, { reason: abre ? 'Prueba tu mic: abre' : 'Prueba tu mic: cierra' });
        this.anotar(`🎙️ prueba tu mic: canal ${abre ? 'abierto' : 'con candado'}`);
        s.candadoMal = false;
      } catch (e) {
        if (!s.candadoMal) this.anotar('⚠️ prueba tu mic: no pude mover el candado:', String((e && e.message) || e).slice(0, 100));
        s.candadoMal = true;
        s.candadoNo = t + MIN;
      }
    }
    const prox = s.prox && !s.prox.abierta ? s.prox : null;
    const dice = abre ? `🟢 Abierta hasta las ${horaET(s.w.cierra)}` : !this.aj.prendida ? '🔒 Cerrada por ahora'
      : this.ocupado(s.gid) ? '🔒 Grabando un evento' : prox ? `🔒 Abre ${cuandoET(prox.abre, t)}` : `🔒 Abre ${this.aj.antes / MIN} minutos antes de cada evento`;
    const hay = s.canal.members.size > 0;                  // Discord lo borra cuando el canal se vacía
    if ((dice === s.estadoDicho && hay === s.estadoHay) || s.estadoNo > t || !this.client.rest) return;
    s.estadoNo = t + 15 * 1000;
    try {
      await this.client.rest.put(`/channels/${s.canal.id}/voice-status`, { body: { status: dice.slice(0, 500) } });
      s.estadoDicho = dice;
      s.estadoHay = hay;
    } catch (e) {
      if (!s.estadoMal) this.anotar('⚠️ prueba tu mic: no pude poner el estado del canal:', String((e && e.message) || e).slice(0, 100));
      s.estadoMal = true;
      s.estadoNo = t + 10 * MIN;
    }
  }

  otroEvento(s, k) {
    s.k = k;
    s.intentos = new Map();
    s.hechos = new Map();
    s.saludados = new Set();
    s.dicho = new Set();
    s.sinTurno = [];
    s.caidas = 0;
    s.descansa = 0;
    s.cerrando = false;
    for (const x of s.llegadas.values()) x.hecho = false;
  }

  /** Lo que toca hacer ahora. No espera a nadie: lo que tarda corre aparte. */
  revisar(s) {
    if (!s.listo) return;
    const t = this.ahora();
    if (!this.abierta(s)) {
      if (!s.cabina) { this.pintar(s); return; }
      // un turno a la mitad termina si cabe: `GRACIA_S` al cerrar, `CEDER_S` si hay algo para grabar
      const enTurno = !!s.turno && !this.ocupado(s.gid) && this.aj.prendida;
      if (enTurno && this.cediendo(s) && t < s.cede.desde + CEDER_S * 1000) return;
      if (enTurno && !this.cediendo(s) && s.ultCierra && t >= s.ultCierra && t < s.ultCierra + GRACIA_S * 1000) return;
      this.cerrar(s, !this.cediendo(s) && !this.ocupado(s.gid) && this.aj.prendida);
      this.pintar(s);
      return;
    }
    s.ultCierra = s.w.cierra;
    if (!s.cabina) { this.abrir(s); return; }
    if (!s.adentro) return;
    if (!s.cerrando && t >= s.w.cierra - AVISO_CIERRE_S * 1000) this.avisarCierre(s);
    if (s.cerrando && t < s.w.cierra - AVISO_CIERRE_S * 1000) s.cerrando = false;      // el evento se atrasó: hay más tiempo
    if (!s.turno && !s.hablando) {
      const { fila, extra } = filaDe(s.llegadas, s.intentos);
      const id = fila[0] || extra[0];
      if (id && s.w.cierra - t >= TURNO_MIN_S * 1000) this.turno(s, id);
    }
    this.hacerLugar(s, t);
    this.pintar(s);
  }

  /** ¿Entró todo el que cabe? Sin tope (0) nunca está lleno. */
  lleno(s) { return s.canal.userLimit > 0 && s.canal.members.size >= s.canal.userLimit; }

  /** Con el canal lleno, saca a quien ya no tiene turno: tapa la entrada. Puede volver a entrar. */
  hacerLugar(s, t) {
    const lleno = this.lleno(s), { fila, extra } = filaDe(s.llegadas, s.intentos);
    for (const [id, x] of s.llegadas) {
      if (!lleno || id === s.turno || fila.includes(id) || extra.includes(id)) { x.sobra = 0; continue; }
      if (!x.sobra) { x.sobra = t; continue; }
      if (t - x.sobra < SALIR_S * 1000) continue;
      x.sobra = t;                                         // si no se pudo, prueba de nuevo en otros `SALIR_S`
      const v = s.canal.members.get(id)?.voice;
      if (v && v.disconnect) {
        Promise.resolve(v.disconnect('Prueba tu mic: deja pasar al siguiente'))
          .catch((e) => this.anotar('⚠️ prueba tu mic: no pude hacer lugar:', String((e && e.message) || e).slice(0, 100)));
      }
    }
  }

  async abrir(s) {
    const yo = s.canal.guild.members.me;
    const ps = yo && s.canal.permissionsFor(yo);
    if (!ps || !ps.has(['ViewChannel', 'Connect', 'Speak', 'SendMessages']) || yo.communicationDisabledUntilTimestamp > this.ahora()) {
      if (!s.sinPermiso) this.anotar('⚠️ prueba tu mic: no puedo ver, entrar, hablar o escribir en el canal');
      s.sinPermiso = true;
      return;
    }
    s.sinPermiso = false;
    s.sinTurno = [];
    const c = s.cabina = this.cabina(s.canal, () => this.seCayo(s, c));
    s.adentro = false;
    try {
      await c.entrar();
      if (s.cabina !== c) { c.salir(); return; }
      s.adentro = true;
      this.anotar(`🎙️ prueba tu mic: abierta hasta las ${horaET(s.w ? s.w.cierra : s.ultCierra)}`);
      this.revisar(s);
    } catch (e) {
      if (s.cabina !== c) return;                          // la soltaron mientras entraba: no es una falla
      this.anotar('⚠️ prueba tu mic: no pude entrar:', String((e && e.message) || e).slice(0, 100));
      c.salir();
      this.seCayo(s, c);
    }
  }

  /** La sacaron, la movieron o no pudo entrar: prueba una vez más al minuto; si pasa de nuevo, hasta el próximo evento. */
  seCayo(s, c) {
    if (s.cabina !== c) return;
    s.cabina = null;
    s.adentro = false;
    s.caidas += 1;
    s.descansa = s.caidas > 1 ? (s.w ? s.w.cierra : this.ahora() + 30 * MIN) : this.ahora() + MIN;
    this.anotar(`🎙️ prueba tu mic: quedé fuera del canal${s.caidas > 1 ? ', no vuelvo hasta el próximo evento' : ''}`);
    this.pintar(s);
  }

  salir(s) {
    const c = s.cabina;
    s.cabina = null;
    s.adentro = false;
    if (c) c.salir();
  }

  cerrar(s, porHora) {
    const estaba = !!s.cabina;
    if (!estaba) return;
    if (porHora) {
      const { fila } = filaDe(s.llegadas, s.intentos);
      s.sinTurno = fila;
      this.anotar(`🎙️ prueba tu mic: cerrada · pasaron ${s.hechos.size}${fila.length ? ` · ${fila.length} sin turno` : ''}`);
    }
    this.salir(s);
    s.cerrando = false;
    this.borrar(s.llamado);
    this.borrar(s.aviso);
    s.llamado = null;
    s.aviso = null;
  }

  async avisarCierre(s) {
    s.cerrando = true;
    this.escribir(s, `⏳ Cierro en 2 minutos. ${s.w.n ? evento(s.w) : 'El evento'} empieza a las ${horaET(s.w.ini)}.`).then((m) => { if (s.cabina) s.aviso = m; else this.borrar(m); });
    if (s.turno) return;                                   // no le habla encima a quien está probando
    s.hablando = true;
    try { await s.cabina.frase('cierro'); } catch (e) { /* va por escrito */ } finally { s.hablando = false; }
  }

  async turno(s, id) {
    const c = s.cabina, k = s.k;
    s.turno = id;
    s.intentos.set(id, (s.intentos.get(id) || 0) + 1);
    const van = s.intentos.get(id);
    const aca = () => s.cabina === c && s.canal.members.has(id);
    const callado = () => { const v = s.canal.members.get(id)?.voice; return !!(v && (v.selfMute || v.serverMute)); };
    let r = 'sefue', beat = null, falla = false;
    try {
      this.pintar(s);
      this.borrar(s.llamado);
      s.llamado = null;
      const m = s.llamado = await this.escribir(s, `🎤 <@${id}> es tu turno. ${callado() ? `Activa tu micrófono, tienes ${SILENCIADO_S} segundos.` : 'Espera la cuenta y rapea encima del beat.'}`, id);
      const editar = (q, b, colado) => (m ? this.editar(m, textoResultado(id, q, van, b, colado), id) : null);
      const hasta = this.ahora() + SILENCIADO_S * 1000;
      while (aca() && callado() && this.ahora() < hasta) await this.esperar(500);
      if (aca() && callado()) {
        r = 'mudo';
        editar(r, null);
      } else if (aca()) {
        // la explicación la escuchan todos: a quien ya la oyó lo llama «siguiente» (cuando exista su .ogg)
        const corto = s.saludados.has(id) && await c.frase('siguiente');
        for (const x of this.humanos(s.canal)) s.saludados.add(x);
        const x = await c.probar(id, { sigue: aca, saludo: !corto, sinVozS: SIN_VOZ_S, alMedir: async (q, t) => { editar(q, t.beat, t.colado); } });
        r = x.r;
        beat = x.beat;
        this.anotar(`🎙️ prueba tu mic: ${r}${x.medida && Number.isFinite(x.medida.db) ? ` (${x.medida.db.toFixed(1)} dB)` : ''}${x.colado ? ' · se cuela el beat' : ''}`);
      }
    } catch (e) {
      falla = true;
      this.anotar('⚠️ prueba tu mic: un turno falló:', String((e && e.message) || e).slice(0, 120));
    }
    s.turno = null;
    if (s.k !== k) return;
    // si el que se fue fue el bot (a grabar, o porque lo sacaron), o algo falló, ese intento no se le cuenta
    const bot = s.cabina !== c;
    if (falla || (bot && r === 'sefue')) {
      if (van > 1) s.intentos.set(id, van - 1); else s.intentos.delete(id);
      if (falla && !bot) { c.salir(); this.seCayo(s, c); }
    } else {
      s.hechos.delete(id);
      s.hechos.set(id, r);
      const x = s.llegadas.get(id);
      if (x && r !== 'sefue') x.hecho = true;
    }
    this.revisar(s);
  }

  // ── 💬 los mensajes ──

  escribir(s, content, id) {
    return s.canal.send({ content, allowedMentions: { parse: [], users: id ? [id] : [] } })
      .catch((e) => { this.anotar('⚠️ prueba tu mic: no pude escribir:', String(e.message || e).slice(0, 100)); return null; });
  }

  editar(m, content, id) { return m.edit({ content, allowedMentions: { parse: [], users: [id] } }).catch(() => {}); }
  borrar(m) { if (m) m.delete().catch(() => {}); }

  embed(s) {
    const { fila, extra } = filaDe(s.llegadas, s.intentos, s.turno);
    const abierta = this.abierta(s) || (!!s.cabina && !!s.turno && !this.cediendo(s) && !!s.w);
    const estado = !this.aj.prendida ? 'apagada' : abierta ? 'abierta' : this.ocupado(s.gid) ? 'grabando' : this.cediendo(s) && s.w ? 'cede' : 'cerrada';
    // fuera de la media hora, `w` es la próxima; si ésta se cerró antes (por una caída), se dice la de después cuando llegue
    const w = abierta ? s.w : s.prox && !s.prox.abierta ? s.prox : null;
    return panel({ estado, w, k: s.k, ahora: this.ahora(), turno: s.turno, fila, extra, hechos: s.hechos, intentos: s.intentos, sinTurno: s.sinTurno,
      cerrando: !!s.cerrando, antes: this.aj.antes });
  }

  /** Edita el panel si cambió, y uno a la vez. Si lo borraron, lo vuelve a poner. */
  pintar(s) {
    s.cola = (s.cola || Promise.resolve()).then(async () => {
      const e = this.embed(s);
      const j = JSON.stringify(e);
      if (j === s.pintado || this.ahora() < (s.panelNo || 0)) return;
      const cuerpo = { embeds: [e], allowedMentions: { parse: [] } };
      try {
        if (s.panel) {
          try { await s.panel.edit(cuerpo); } catch (x) {
            if (Number(x && x.code) !== 10008) throw x;
            s.panel = null;
          }
        }
        if (!s.panel) s.panel = await s.canal.send(cuerpo);
        s.pintado = j;
      } catch (x) {
        if (!s.panelMal) this.anotar('⚠️ prueba tu mic: no pude poner el panel:', String((x && x.message) || x).slice(0, 100));
        s.panelMal = true;
        s.panelNo = this.ahora() + MIN;
      }
    });
    return s.cola;
  }

  /** Al arrancar: busca su panel para no poner otro, y de él saca la fila y los intentos si el evento es el mismo. */
  async recordar(s) {
    let ms = [];
    try { ms = [...(await s.canal.messages.fetch({ limit: 50 })).values()]; } catch (e) { return; }
    const mios = ms.filter((m) => m.author && m.author.id === this.client.user.id);
    for (const m of mios) {
      const p = leerPanel(m.embeds && m.embeds[0]);
      if (!p) { if (!(m.embeds || []).length) this.borrar(m); continue; }       // un turno o un aviso que quedó de antes
      if (s.panel) { this.borrar(m); continue; }
      s.panel = m;
      s.k = p.k || null;
      s.intentos = p.intentos;
      s.hechos = p.hechos;
      const hay = new Set(this.humanos(s.canal));
      const t = this.ahora() - 1000;
      p.fila.filter((id) => hay.has(id)).forEach((id, i) => s.llegadas.set(id, { t: t + i, hecho: false }));
      for (const id of p.hechos.keys()) if (hay.has(id) && !s.llegadas.has(id)) s.llegadas.set(id, { t, hecho: true });
      if (s.llegadas.size || p.hechos.size) this.anotar(`🎙️ prueba tu mic: retomo la fila (${p.fila.length} esperando, ${p.hechos.size} ya pasaron)`);
    }
  }
}
