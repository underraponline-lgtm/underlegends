// 🧭 «PARA TI»: QUÉ CREW Y QUÉ LIGA RECOMENDARLE A CADA UNO, Y POR QUÉ (Dlx, 22/12/2026: «recomendarte crews de tus mismos
// servidores, sí. Y ligas también»). Hasta hoy sólo miraba TU servidor (`f.sv`), uno solo, y casi todos compiten en varios:
// ahora son TODOS los servidores donde compitió cada uno, sacados de su historial (`/api/perfiles`: `p[k].ev` trae el número
// de cada evento y `e[número]` de qué servidor fue).
//
// ⚠️ LA RAZÓN SIEMPRE SE VE («4 compiten en FFA, como tú»): una recomendación sin porqué no se cree. Y sin dato no se
// inventa: si todavía no llegaron los perfiles, queda lo de siempre (tu servidor y tu país).
// Sin React ni la página adentro: se prueba con `node herramientas/probar_parati.mjs`.
const DIA = 86400000;
export const DIAS_SV = 60;   // «donde compites» es de los últimos 60 días: el servidor que dejaste en octubre ya no es tuyo

/** Dónde compitió `k`: `Map(servidor → eventos)`, el que más primero. De los últimos `DIAS_SV` días; si no compitió en
 *  ese tiempo, de toda la temporada. `P` es lo de `usePerfiles()`. */
export function svsDe(P, k, ahora) {
  const evs = (P && P.p && P.p[k] && P.p[k].ev) || [];
  const E = (P && P.e) || {};
  const cuenta = (desde) => {
    const m = new Map();
    for (const [n] of evs) {
      const e = E[n];
      if (!e || !e[1] || (desde && new Date(e[2]).getTime() < desde)) continue;
      m.set(e[1], (m.get(e[1]) || 0) + 1);
    }
    return new Map([...m].sort((a, b) => b[1] - a[1]));
  };
  const cerca = cuenta(ahora - DIAS_SV * DIA);
  return cerca.size ? cerca : cuenta(0);
}

/** De una lista de claves, quiénes compiten donde tú: `{gente, donde: [[servidor, cuántos], …]}`, el servidor con más gente
 *  primero. `gente` son personas distintas: quien coincide contigo en tres servidores cuenta una vez. */
export function comparten(P, ks, yo, mios, ahora) {
  const por = new Map();
  let gente = 0;
  if (mios && mios.size) {
    for (const k of ks) {
      if (k === yo) continue;
      const suyos = [...svsDe(P, k, ahora).keys()].filter((s) => mios.has(s));
      if (suyos.length) gente += 1;
      suyos.forEach((s) => por.set(s, (por.get(s) || 0) + 1));
    }
  }
  return { gente, donde: [...por].sort((a, b) => b[1] - a[1] || mios.get(b[0]) - mios.get(a[0])) };
}

const n1 = (n, uno, varios) => (n === 1 ? '1 ' + uno : n + ' ' + varios);

/** Por qué esta crew, hasta dos razones cortas. `x` es una de `armarCrews()`. */
export function razonesCrew(x, sigla) {
  const r = [];
  if (x.invitado) r.push('Te invitaron');
  if (x.conozco.length) r.push(n1(x.conozco.length, 'que sigues está adentro', 'que sigues están adentro'));
  if (x.donde.length) r.push(n1(x.donde[0][1], 'compite', 'compiten') + ' en ' + sigla(x.donde[0][0]) + ', como tú');
  else if (x.deMiSv) r.push(n1(x.deMiSv, 'es de tu servidor', 'son de tu servidor'));
  if (x.deMiPais) r.push(n1(x.deMiPais, 'es de tu país', 'son de tu país'));
  return r.slice(0, 2);
}

/**
 * Las ligas para alguien: sólo las que se disputan o tienen fecha, de un servidor donde compite, y donde todavía no está.
 *   `ls`: `[{L, estado, ks}]`, con las claves de la gente de su tabla · `yo`: su fila (`k`, `cc`) · `cc(k)`: el país de otro
 * 🌎 LAS LIGAS SON DE UNA REGIÓN («FDS Perú», «FMS Argentina») y ningún dato lo dice: se mira de dónde es su gente. Con
 * cuatro o más de país conocido y ninguno del tuyo, no se recomienda, para no mandar a un chileno a la liga de Perú.
 */
export function ligasPara({ ls, yo, P, sigo, rivales, cc, ahora, max = 3 }) {
  const mios = svsDe(P, yo.k, ahora);
  const out = [];
  for (const { L, estado, ks } of ls) {
    if (!['decide', 'juego', 'prox'].includes(estado) || !mios.has(L.sv) || ks.includes(yo.k)) continue;
    const paises = ks.map(cc).filter(Boolean);
    const delMio = yo.cc ? paises.filter((c) => c === yo.cc).length : 0;
    if (yo.cc && paises.length >= 4 && !delMio) continue;
    const conozco = ks.filter((k) => sigo.has(k)).length;
    const cruzados = ks.filter((k) => rivales.has(k)).length;
    const n = mios.get(L.sv);
    out.push({ L, n, conozco, cruzados, delMio,
      nota: Math.min(n, 5) * 6 + Math.min(conozco, 3) * 10 + Math.min(cruzados, 4) * 5 + Math.min(delMio, 5) * 5 + (estado === 'prox' ? 6 : 0) });
  }
  out.sort((a, b) => b.nota - a.nota);
  // la mejor de cada servidor primero: con un servidor de siete ligas, las tres salían del mismo
  const vistos = new Set();
  const una = out.filter((x) => !vistos.has(x.L.sv) && vistos.add(x.L.sv));
  return [...una, ...out.filter((x) => !una.includes(x))].slice(0, max);
}

/** Por qué esta liga: el servidor siempre, y lo más tuyo que tenga al lado. */
export function razonesLiga(x, sigla) {
  const r = ['Compites en ' + sigla(x.L.sv)];
  if (x.conozco) r.push(n1(x.conozco, 'que sigues está aquí', 'que sigues están aquí'));
  else if (x.cruzados) r.push('ya te cruzaste con ' + x.cruzados);
  else if (x.delMio) r.push(x.delMio + ' de tu país');
  return r;
}
