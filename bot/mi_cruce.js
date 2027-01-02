// ⚔️ «TU CRUCE AHORA MISMO» (27/12/2026): si estás en una llave en vivo, contra quién te toca y si vas ya.
//
// La página lo averiguaba sola, bajando las llaves en vivo, la tabla y los nombres para encontrarte. Acá sale hecho, con tu
// sesión, en `cruce` de `/avisos/racha`; con `{solo: 'cruce'}` viaja únicamente eso, para volver a preguntar durante el evento.
//
//   {ll, ev, sv, ronda, estado, contra: [{n, k}]}      `null` si no estás en ninguna
//     ll      el id de la llave en vivo (la página la abre con `v:<ll>`)
//     estado  'te_toca' · 'sigues' · 'esperas' (tu batalla está escrita y falta) · 'pasaste' (ganaste y la próxima no está escrita)
//     contra  cada rival con su nombre oficial y la clave de su perfil ('' si no tiene); vacío en 'pasaste'
//
// 🔑 LAS REGLAS SON LAS DE LA CAMPANA: `turnosVivo()` y el índice de nombres de la Lista (`turnos:nombres`). Si no se sabe qué batalla
// va, o un nombre es de dos personas, no se inventa: queda en 'esperas' o no sale.
// ⚠️ Una sola lectura de las llaves cada `CADA_MS` para todos: en un evento lo pregunta mucha gente a la vez.

export const CADA_MS = 20000;
const HORA = 3600000;
const partes = (lado) => String(lado || '').split(/\s*[,+&]\s*/).filter(Boolean);
const limpio = (n) => String(n || '').replace(/[\u{1F1E6}-\u{1F1FF}]/gu, '').trim();

/**
 * Los cruces de una llave: `Map(cuenta → {ronda, estado, contra: [[nombre, cuenta]]})`. `t` sale de `turnosVivo()`, `did(nombre)` da la
 * cuenta o ''. Manda la última batalla en la que aparece cada uno. Quien perdió no está: no le queda nada. Pura.
 */
export function deLlave(L, t, did) {
  const out = new Map(), es = (x, r, i) => !!x && x.r === r && x.i === i;
  for (const R of (L && L.rondas) || []) {
    (R.b || []).forEach((b, i) => {
      const lados = ((b && b[0]) || []).filter(Boolean);
      if (lados.length < 2) return;
      const gente = lados.map((l) => partes(l).map((n) => [limpio(n), String(did(n) || '')]));
      const gano = b[1] ? new Set(partes(b[1]).map((n) => String(did(n) || '')).filter(Boolean)) : null;
      const sinUno = !gano && /^pasan \d/.test(String(b[2] || ''));
      gente.forEach((lado, j) => {
        for (const [, q] of lado) {
          if (!q) continue;
          if (gano || sinUno) {
            if (gano && lado.some(([, x]) => gano.has(x)) && !/^(final|tercer puesto)$/i.test(String(R.r || ''))) out.set(q, { ronda: R.r, estado: 'pasaste', contra: [] });
            else out.delete(q);
            continue;
          }
          const estado = t && es(t.ahora, R.r, i) ? 'te_toca' : t && es(t.sigue, R.r, i) ? 'sigues' : 'esperas';
          out.set(q, { ronda: R.r, estado, contra: gente.filter((_x, m) => m !== j).flat() });
        }
      });
    });
  }
  return out;
}

/** Todas las llaves en vivo, leídas una vez cada `CADA_MS`: `Map(cuenta → {ll, ev, sv, ronda, estado, contra})`. */
export async function todos(o, H, ahora = Date.now()) {
  const m = o._cruces;
  if (m && ahora - m.t < CADA_MS && ahora >= m.t) return m.por;
  const por = new Map();
  const filas = o.sql.exec('SELECT id, canal, sv, g, autor, pub, ed, texto FROM vivo WHERE ed > ?', ahora - 3 * HORA).toArray();
  if (filas.length) {
    if (!globalThis.LlaveVivo) await import('./llave_vivo.js');
    const LV = globalThis.LlaveVivo, idx0 = await o.indiceNombres(ahora), nombres = o.leer('nombres_vivo') || {};
    const orden = { te_toca: 0, sigues: 1, esperas: 2, pasaste: 3 };
    for (const b of LV ? LV.unirPartidas(filas) : []) {
      let L = null;
      try { L = LV.sinHuecos(LV.aLlave(b)); } catch (e) { L = null; }
      if (!L || H.termino(L) || ahora - (L.ed || 0) > H.quieta) continue;
      // 🪪 con quien es cada uno en ESE servidor (`idxEn()` de avisos.js)
      const idx = o.idxEn ? o.idxEn(b.sv, idx0) : idx0;
      const did = (n) => idx[H.claveTurno(n)] || '';
      const t = H.turnosVivo(L, o.vozDe(b.g, ahora), (l) => partes(l).map(did).filter(Boolean));
      const ev = (nombres[L.id] || {}).n || L.nombre || '';
      for (const [q, x] of deLlave(L, t, did)) {
        const ya = por.get(q);
        if (!ya || orden[x.estado] < orden[ya.estado]) por.set(q, Object.assign({ ll: String(L.id), ev, sv: b.sv }, x));
      }
    }
  }
  o._cruces = { t: ahora, por };
  return por;
}

/** El de una persona, listo para la página, o `null`. */
export async function tuyo(o, H, quien, ahora = Date.now()) {
  const x = (await todos(o, H, ahora)).get(String(quien));
  if (!x) return null;
  const of = (o.indiceTurnos && o.indiceTurnos.o) || {}, contra = [];
  for (const [n, q] of x.contra.slice(0, 8)) contra.push({ n: of[q] || n, k: q ? await o.perfilDe(q, ahora) : '' });
  return { ll: x.ll, ev: x.ev, sv: x.sv, ronda: x.ronda, estado: x.estado, contra };
}
