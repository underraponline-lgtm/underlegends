// 🚪❔ POR QUÉ ULAYA NO ENTRÓ (25/12/2026). Sin Discord ni red: lo prueba `no_entro_prueba.js`.
//
// Dlx: «¿por qué el bot no ha grabado ciertas batallas?». Del 12 al 24/12 hubo eventos sin grabar que en la auditoría salían «sin
// causa conocida», y no era que no se supiera: es que nadie lo escribía. Las fallas AL ENTRAR (aislada, sin permiso, Discord que no conecta)
// ya van a Logs (entrada.js); en cambio «había una llave viva y sólo dos personas en la llamada» se iba con un `continue` callado.
//
// Acá se anota, mientras un servidor tiene señal de evento (una llave viva, o un anuncio de ahora), por qué no se entró en cada vuelta. Si la
// señal se apaga y nunca se entró, sale UN renglón en Logs: el servidor, la llamada, la hora y el motivo que más duró. Nunca quién estaba.
// Si en el medio entró, o la falla ya se avisó por su lado, no sale nada.
//
// 📡 Y LA LLAVE QUE EL VIGÍA NO LEE. El vigía lee los canales con «llave» en el nombre, los del /setup y donde ya hubo una; la primera llave
// en un canal nuevo no existe para él, y ULAYA no se entera (Snake Rap 21/12 y Lyrical Kings 22/12). El grabador ya recibe los mensajes de
// todos los canales que ve: `pareceLlave()` marca ese servidor como «con llave viva» sin importar el canal. Vale para cualquier servidor.
//
// ⏸️ LAS DOS COSAS NACEN APAGADAS: `NO_ENTRO=1` y `LLAVE_CHAT=1` en Railway las prenden, por separado.

/** Sin señal de evento durante esto, el evento terminó. */
export const CIERRE_MIN = 20;
/** Un evento que se vio menos que esto no se cuenta: una llave que se tocó una vez y nada más. */
export const VISTO_MIN = 3;

/** Los motivos, en palabras. `n`: la mayor cantidad de personas que hubo en la llamada mirada. */
export const MOTIVOS = {
  sin_llamada: () => 'no vi ninguna llamada de competencia con gente',
  poca_gente: (n) => `en la llamada había como mucho ${n} persona${n === 1 ? '' : 's'}`,
  otro_grabador: () => 'ya había otro bot grabando',
  sin_organizador: (n) => `quien lo anunció no estaba en la llamada y no había una llave viva (máximo ${n} personas)`,
  prueba: () => 'el bot estaba en una prueba de micro',
  lleno: () => 'ya estaba grabando el tope de llamadas a la vez',
  corto: () => 'la llamada no duró lo que espero antes de entrar',
};

export class NoEntro {
  constructor() { this.m = new Map(); }   // gid -> { desde, ultimo, senal, por: {motivo: vueltas}, max, canal, fuera }

  /** Una vuelta en la que NO se está grabando ese servidor. `senal`: 'llave', 'anuncio' o ''. `motivo`: una clave de `MOTIVOS`, o '' si entra. */
  mira(gid, { senal = '', motivo = '', n = 0, canal = '' } = {}, ahora = Date.now()) {
    let f = this.m.get(gid);
    if (!senal) return;
    if (!f) { f = { desde: ahora, ultimo: ahora, senal, por: {}, max: 0, canal: '', fuera: false }; this.m.set(gid, f); }
    f.ultimo = ahora;
    if (senal === 'llave') f.senal = 'llave';
    if (motivo && MOTIVOS[motivo]) f.por[motivo] = (f.por[motivo] || 0) + 1;
    if (n >= f.max && canal) { f.max = n; f.canal = String(canal); }
  }

  /** Entró, o la falla ya se avisó en Logs: de este evento no se dice nada (la señal puede seguir un rato, así que se recuerda). */
  fuera(gid, ahora = Date.now()) {
    const f = this.m.get(gid) || { desde: ahora, senal: '', por: {}, max: 0, canal: '' };
    f.fuera = true;
    f.ultimo = ahora;
    this.m.set(gid, f);
  }

  /** Los eventos que terminaron sin que se entrara. Se devuelven una vez. */
  cerrados(ahora = Date.now()) {
    const out = [];
    for (const [gid, f] of this.m) {
      if (ahora - f.ultimo < CIERRE_MIN * 60000) continue;
      this.m.delete(gid);
      const motivo = Object.entries(f.por).sort((a, b) => b[1] - a[1])[0];
      // un anuncio al que no fue nadie no es una grabación perdida
      if (f.fuera || !motivo || f.ultimo - f.desde < VISTO_MIN * 60000 || (f.senal !== 'llave' && f.max < 2)) continue;
      out.push({ gid, desde: f.desde, hasta: f.ultimo, senal: f.senal, motivo: motivo[0], n: f.max, canal: f.canal });
    }
    return out;
  }
}

/** El renglón de Logs. ⚠️ Lo lee `auditar_grabaciones.leer_logs()` (`RE_NO_ENTRO`): si cambia la forma, cambia allá. */
export function textoNoEntro(x, servidor, horaET) {
  const donde = x.canal ? ` · <#${x.canal}>` : '';
  return `❔ **No entré a grabar** · ${servidor} (${x.gid})${donde} · de ${horaET(new Date(x.desde))} a ${horaET(new Date(x.hasta))}\n`
    + `Había ${x.senal === 'llave' ? 'una llave en juego' : 'un evento anunciado'}. Por qué: ${MOTIVOS[x.motivo](x.n)}.`;
}

// ── 📡 ¿este mensaje es una llave? ─────────────────────────────────────────
const RONDA = /\b(filtros?|clasificatorias?|dieciseisavos|octavos|cuartos|semi\s*-?\s*final(?:es)?|semis|tercer\s+puesto|gran\s*-?\s*final|final)\b/g;
const CON_VS = /🆚|\bvs\b|\bversus\b|<a?:\w*vs\w*:\d+>/iu;

/**
 * Lo mismo que `intentoDeLlave()` de avisos.js, más estricto porque acá el canal no ayuda: cuatro renglones con un «vs» entre dos nombres, o
 * dos con dos rondas distintas. Un cruce suelto («Fulano vs Mengano») o un cartel no son una llave.
 */
export function pareceLlave(texto) {
  const s = String(texto || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();
  if (s.length < 60 || !CON_VS.test(s)) return false;
  const vs = s.split('\n').filter((l) => CON_VS.test(l) && l.length < 160
    && (l.replace(/<a?:\w+:\d+>|\bvs\b|\bversus\b/g, ' ').match(/<@!?\d+>|\p{L}[\p{L}\p{N}]+/gu) || []).length >= 2).length;
  const rondas = new Set((s.match(RONDA) || []).map((x) => x.replace(/[^a-z]/g, '').replace(/^gran/, '').replace(/^semi.*$/, 'semi')));
  return vs >= 4 || (vs >= 2 && rondas.size >= 2);
}

/** Las llaves que el grabador vio pasar por el chat, por servidor: `{gid: cuándo}`. */
export class LlavesDelChat {
  constructor() { this.m = new Map(); }

  recibir(m, yo = '') {
    if (!m || !m.guildId || (m.author && m.author.id === yo) || !pareceLlave(m.content)) return false;
    this.m.set(String(m.guildId), Number(m.createdTimestamp) || Date.now());
    return true;
  }

  /** Suma lo visto a lo que trajo el vigía (`g`: en juego, `viva`: para entrar, `ed`: última edición). El vigía manda si sabe algo más nuevo. */
  sumar(g, viva, ed, { entrarMin, llaveH }, ahora = Date.now()) {
    for (const [gid, t] of this.m) {
      if (ahora - t > llaveH * 3600000) { this.m.delete(gid); continue; }
      ed.set(gid, Math.max(ed.get(gid) || 0, t));
      g.add(gid);
      if (ahora - t <= entrarMin * 60000) viva.add(gid);
    }
  }
}
