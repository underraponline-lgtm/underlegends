// 🎙️ LOS EVENTOS QUE ULAYA NO GRABÓ, EN PENDIENTES (26/12/2026). Dlx quiere que se graben TODOS. Quien compara los eventos con las grabaciones
// es bot/auditar_grabaciones.py; acá, la lista que ve el Dashboard, el motivo que manda el grabador y «Listo».
//
//   · EL CICLO manda `{t, dias, xs}` a las 2 AM ET (la última vuelta de la noche) y otra vez al mediodía. Lo de esos días se reemplaza entero:
//     lo que se entregó de madrugada sale solo. Lo de días anteriores queda hasta que alguien toque «Listo», o `QUEDA_DIAS`.
//   · EL GRABADOR manda `{no: {g, desde, hasta, por}}` cuando un evento terminó y nunca entró (grabador/no_entro.js). Si el ciclo no sabe la
//     causa, se muestra ésa.
//   · TODO VIVE EN UNA FILA de `estado` (`sin_grabar`): `{t, xs, no, ok}`. Abrir el Dashboard lee esa sola fila.
//   · 🔴 NADA DE ESTO MANDA UN MENSAJE: ni a un canal, ni un DM, ni una campana. Y no guarda quién estaba en la llamada.
export const ESTADO = 'sin_grabar';
export const QUEDA_DIAS = 14;
//: el motivo del grabador vale para la llave del mismo servidor publicada hasta esto antes o después de lo que él vio
const CERCA = 90 * 60000, DIA_MS = 86400000;
const DIA = /^20[0-9]{2}-[0-9]{2}-[0-9]{2}$/, SIGLA = /^[A-Z0-9]{2,8}$/, ID = /^[0-9]{15,22}$/;
const hora = (x) => Number.isInteger(x) && x > 1.6e12 && x < 4e12;
const texto = (s, n) => String(s || '').replace(/[`<>@]/g, '').replace(/[0-9]{15,}/g, '').replace(/\s+/g, ' ').trim().slice(0, n);

/** Lo que llega del ciclo, revisado; `null` si está mal. Pura. */
export function limpio(d) {
  if (!d || typeof d !== 'object' || !hora(d.t) || !Array.isArray(d.dias) || !Array.isArray(d.xs) || !d.dias.length || d.dias.length > 10
    || !d.dias.every((x) => DIA.test(String(x)))) return null;
  const xs = d.xs.filter((x) => x && ID.test(String(x.i)) && ID.test(String(x.g)) && SIGLA.test(String(x.sv)) && d.dias.includes(x.dia) && hora(x.h)).slice(0, 60)
    .map((x) => ({ i: String(x.i), sv: x.sv, g: String(x.g), c: ID.test(String(x.c)) ? String(x.c) : '', n: texto(x.n, 80), dia: x.dia, h: x.h, por: texto(x.por, 300), s: x.s === true }));
  return { t: d.t, dias: d.dias.map(String), xs };
}

/** `/avisos/sin-grabar-ciclo`: la lista del ciclo, o el motivo del grabador (`{no}`). */
export function ciclo(o, d, ahora) {
  const F = Object.assign({ t: 0, xs: [], no: [], ok: {} }, o.leer(ESTADO));
  // la auditoría pregunta los motivos: sin esto el resumen de Logs decía «sin causa conocida» con el motivo guardado acá (30/12/2026)
  if (d && d.leer === true) return { ok: true, no: F.no };
  if (d && d.no) {
    const n = d.no;
    if (!ID.test(String(n.g)) || !hora(n.desde) || !hora(n.hasta) || !texto(n.por, 200)) return { error: 'datos' };
    F.no = F.no.filter((x) => ahora - x.hasta < QUEDA_DIAS * DIA_MS).concat([{ g: String(n.g), desde: n.desde, hasta: n.hasta, por: texto(n.por, 200) }]).slice(-60);
    o.guardar(ESTADO, F);
    return { ok: true };
  }
  const x = limpio(d);
  if (!x) return { error: 'datos' };
  const nuevos = new Set(x.xs.map((y) => y.i));
  F.xs = F.xs.filter((y) => !x.dias.includes(y.dia) && !nuevos.has(y.i) && ahora - y.h < QUEDA_DIAS * DIA_MS).concat(x.xs).slice(-120);
  const hay = new Set(F.xs.map((y) => y.i));
  F.ok = Object.fromEntries(Object.entries(F.ok).filter(([i]) => hay.has(i)));
  F.t = x.t;
  o.guardar(ESTADO, F);
  return { ok: true, n: x.xs.length };
}

/** Lo que ve el Dashboard: `{t, xs}`, lo más nuevo primero, o `null` si el ciclo todavía no mandó nada. */
export function panel(o) {
  const F = o.leer(ESTADO);
  if (!F || !F.t) return null;
  const ok = F.ok || {};
  return { t: F.t, xs: (F.xs || []).filter((x) => !ok[x.i]).sort((a, b) => b.h - a.h).map((x) => {
    const no = x.s ? (F.no || []).find((y) => y.g === x.g && x.h >= y.desde - CERCA && x.h <= y.hasta + CERCA) : null;
    return { i: x.i, sv: x.sv, n: x.n, h: x.h, por: no ? no.por : x.por, link: x.c ? `https://discord.com/channels/${x.g}/${x.c}/${x.i}` : '' };
  }) };
}

/** «Listo» (`{i}`), o deshacerlo (`{i, no: true}`). `por`: el nombre de quien lo tocó. */
export function listo(o, d, por, ahora) {
  const F = o.leer(ESTADO) || {}, i = String((d && d.i) || '');
  if (!ID.test(i) || !(F.xs || []).some((x) => x.i === i)) return { error: 'no_esta' };
  F.ok = Object.assign({}, F.ok);
  if (d.no === true) delete F.ok[i];
  else F.ok[i] = { t: ahora, por: texto(por, 40) };
  o.guardar(ESTADO, F);
  return { ok: true, sin_grabar: panel(o) };
}
