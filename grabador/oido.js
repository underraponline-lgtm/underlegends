// 🔇 ¿ULAYA SIGUE OYENDO? (26/12/2026)
//
// En la FFA del 25/12 («HEINEKEN FREE») ULAYA estuvo en la llamada de 10:20 a 11:51 PM y grabó 19 minutos: a las 10:39:22
// PM se cortaron TODAS las voces en el mismo segundo, y no llegó un paquete más en 71 minutos. La gente seguía ahí —sus
// micrófonos se abrieron 105 veces en ese rato y la llave se siguió llenando—, nadie la había ensordecido (el registro de
// auditoría del servidor no lo tiene) y no hubo un solo aviso: la entrega salió como «1 h 30 min». Pasó igual el 16/12
// (94 min), el 17/12 (UFLUC, 34), el 19/12 (WOF, 44) y el 22/12 (FFA, 57): el audio se perdió para siempre.
//
// ⚠️ POR QUÉ NO SE ENTERABA. El audio llega por UDP y el resto por otro lado. `@discordjs/voice` 0.19 manda un «sigo acá»
// cada 5 s y NO mira si vuelve algo (`VoiceUDPSocket.keepAlive()`: «keep alive messages are no longer tracked»): si ese
// camino se corta, la conexión sigue diciendo «lista». index.js sólo miraba `Disconnected`. Qué lo corta no se sabe todavía;
// por eso al volver a entrar se anota en qué estado estaba la conexión.
//
// 🔑 EL ARREGLO: si hace `SORDA_S` que no llega NADA de NADIE (ni la música) y hay dos o más con el micrófono abierto, se
// vuelve a conectar a la misma llamada y sigue la MISMA grabación. En 48 grabaciones, un silencio total de más de 2 min con
// el evento andando se vio 5 veces: volver a entrar de más cuesta un segundo de silencio; no hacerlo costó una hora de audio.
// `SORDA_S=0` en Railway lo apaga. Funciones puras: las prueba oido_prueba.js, sin red.
const num = (s, d) => (Number.isFinite(Number(s)) && String(s ?? '').trim() !== '' ? Number(s) : d);

//: cuántos segundos sin un solo paquete de nadie para darse por sorda
export const SORDA_S = num(process.env.SORDA_S, 120);
//: con cuántos micrófonos abiertos (sin bots): con uno solo, esperando, el silencio es normal
export const SORDA_CON = 2;
//: si volver a entrar no alcanzó, la próxima espera el doble, hasta esto
export const SORDA_TOPE_S = 900;

/**
 * ¿Toca volver a conectarse? `callada`: segundos desde el último paquete de cualquiera (o desde que entró) · `abiertos`:
 * personas en la llamada con el micrófono abierto · `intentos`: cuántas veces seguidas ya probó sin oír nada ·
 * `desde`: segundos desde el último intento.
 */
export function tocaReconectar({ callada = 0, abiertos = 0, intentos = 0, desde = Infinity }, cada = SORDA_S) {
  if (!(cada > 0) || abiertos < SORDA_CON || callada < cada) return false;
  return !intentos || desde >= Math.min(SORDA_TOPE_S, cada * 2 ** intentos);
}

//: 🎤 «siguen rapeando»: en los últimos `RAPEAN_MIN` sonó un beat y dos o más hablaron `RAPEAN_VOZ_S` cada uno
export const RAPEAN_MIN = 10;
export const RAPEAN_VOZ_S = 30;
export const RAPEAN_BEAT_S = 30;
const enVentana = (tramos, a, b) => {
  let s = 0;
  for (let i = (tramos || []).length - 1; i >= 0 && tramos[i][1] > a; i--) s += Math.max(0, Math.min(b, tramos[i][1]) - Math.max(a, tramos[i][0]));
  return s / 1000;
};
/** `habla` y `musica`: `Map(id → [[ms, ms]])` de la grabación (batallas.js `Habla`), `ms`: ahora, en la grabación. */
export function siguenRapeando(habla, musica, ms) {
  const a = ms - RAPEAN_MIN * 60000;
  const beat = Math.max(0, ...[...musica.values()].map((l) => enVentana(l, a, ms)));
  return beat >= RAPEAN_BEAT_S && [...habla.values()].filter((l) => enVentana(l, a, ms) >= RAPEAN_VOZ_S).length >= 2;
}

/** El renglón de la entrega: cuánto no se oyó. `sordas`: `[[ms, ms]]`. '' si nada. */
export function textoSorda(sordas, largo) {
  if (!sordas || !sordas.length) return '';
  const s = sordas.reduce((t, [a, b]) => t + b - a, 0) / 1000;
  return `\n🔇 Dejó de llegarme el audio ${sordas.length === 1 ? '1 vez' : sordas.length + ' veces'}: `
    + `${s < 60 ? Math.round(s) + ' s' : largo(s)} sin nada (volví a entrar para seguir).`;
}
