// 🧩 LA FORMA DE UNA LLAVE, para dibujarla: qué batalla va ahora y cuál sigue, quién puede llegar a cada lugar que falta, por dónde
// pasó cada uno y cómo va. Lo usan la llave en vivo (llave_viva.jsx) y la de doble eliminación (llave_doble.jsx).
// ⚠️ Cómo se completa una llave y si se puede decir «ahora» son las reglas de la página de hoy (`completar()`, `esArbol()`,
// `enOrden()`, `jugado()` y `partirDoble()` de web/src/arriba.jsx): acá se importan, no se copian.
// Un «lado» es siempre el texto de la llave («A» o «A, B» si es un equipo); `partes()` da su gente.
import { completar, enOrden, enRondas, esArbol, ganador, jugado, lados, partirDoble } from '../../arriba.jsx';
import { limpio, norm } from '../../liga.js';

const BANDERAS = /[\u{1F1E6}-\u{1F1FF}]/gu;
export const texto = (z) => (typeof z === 'string' ? z : (z || []).join(', '));
/** los integrantes de un lado: «A, B» o «A + B» es un equipo */
export const partes = (s) => String(s || '').split(/\s*[,+&]\s*/).map((x) => x.trim()).filter(Boolean);
export const idDe = (n) => norm(limpio(String(n || '').replace(BANDERAS, '')));

const PREVIAS = ['Filtros', 'Clasificatorias', 'Preliminares'];
/** El nombre de una ronda: `NR` en el encabezado de una columna, `nv()` en una frase */
export const NR = { Semifinales: 'Semifinal', Semis: 'Semifinal', '16avos': 'Dieciseisavos', 'Final de ganadores': 'Final', 'Final de perdedores': 'Final' };
export const nr = (r) => NR[r] || r;
export const nv = (r) => (r === 'Final' ? 'La final' : nr(r));
const enBaja = (r) => (r === 'Final' ? 'la final' : /^semi/i.test(r) ? 'semis' : nr(r).toLowerCase());

export const esVidas = (L) => /vidas/i.test(String((((L || {}).rondas || [])[0] || {}).r || ''));

/**
 * La llave de una eliminación: `R` las rondas, cada batalla con `lados: [{c}]` (`c`: quienes pueden estar ahí; uno solo si ya se
 * sabe), `hecho`, `pasan`, `w` (el lado que ganó, o -1) y `e` ('va' | 'sig' | ''). `arbol`: cada batalla sale de las dos de al
 * lado. `orden`: se rapea en orden, así que hay un «ahora» (`va`); si no, `falta` es la primera que se sabe que falta.
 */
export function leerViva(L) {
  const rs = ((L && L.rondas) || []).filter((r) => (r.b || []).length);
  const base = rs.filter((r) => r.r !== 'Tercer puesto' && !PREVIAS.includes(r.r));
  // «Oasis, Abyssus» y «Abyssus, Oasis» son la misma dupla: se queda la primera forma en que la escribieron
  const forma = new Map();
  const una = (s) => { const k = partes(s).map(idDe).sort().join('|'); if (!forma.has(k)) forma.set(k, s); return forma.get(k); };
  const usa = (base.length ? base : rs.filter((r) => PREVIAS.includes(r.r))).map((r) => ({ r: r.r, b: r.b.map((b) => {
    const ls = lados(b).filter(Boolean).map(una), g = ganador(b), k = partes(g).map(idDe).sort().join('|');
    return [ls, g && forma.has(k) ? forma.get(k) : g].concat(b.slice(2));
  }) }));
  // las rondas de grupos del principio van aparte: de un grupo pasan uno o dos, y a los cruces los arma el organizador. De ahí en
  // adelante es un cuadro como cualquiera (medido el 29/12/2026 en 509 llaves: 173 de 200 con grupos siguen el orden; sin grupos, 174 de 221)
  let g0 = 0;
  while (g0 < usa.length && usa[g0].b.some((b) => lados(b).length > 2)) g0 += 1;
  if (g0 === usa.length) g0 = 0;
  const de2 = (X) => X.length > 1 && X[X.length - 1].b.length === 1 && X.every((r, i) => !i || r.b.length * 2 === X[i - 1].b.length);
  let resto = completar(usa.slice(g0));
  const arbol = resto.length > 0 && resto[resto.length - 1].b.length === 1 && (resto.length === 1 || de2(resto)) && esArbol(resto);
  if (!arbol) resto = enRondas(usa).slice(g0);
  const T = usa.slice(0, g0).concat(resto);
  const orden = T.length > 0 && enOrden(T);
  const R = [];
  T.forEach((r, i) => {
    const sig = new Set(T[i + 1] ? T[i + 1].b.flatMap(lados) : []);
    R.push({ r: r.r, b: r.b.map((b, j) => {
      const ls = lados(b).filter(Boolean), g = ganador(b), hecho = ls.length > 0 && jugado(T, i, b);
      const pasan = hecho ? ls.filter((n) => n === g || ((ls.length > 2 || !g) && sig.has(n))) : [];
      let L2 = ls.map((n) => ({ c: [n] }));
      if (i > g0 && arbol && ls.length < 2) {
        // el lugar vacío lo llena quien pase de su batalla de antes
        const quedan = ls.slice();
        L2 = [R[i - 1].b[2 * j], R[i - 1].b[2 * j + 1]].map((f) => {
          const k = quedan.findIndex((n) => f.todos.includes(n));
          return { c: k >= 0 ? quedan.splice(k, 1) : f.hecho ? f.pasan.slice() : f.todos.slice() };
        });
        quedan.forEach((n) => { const h = L2.findIndex((x) => x.c.length !== 1); if (h >= 0) L2[h] = { c: [n] }; });
      } else while (L2.length < 2) L2.push({ c: [] });
      const w = !hecho ? -1 : L2.findIndex((x) => x.c.length === 1 && x.c[0] === (g || pasan[0]));
      return { r: r.r, i, j, lados: L2, todos: [...new Set(L2.flatMap((x) => x.c))], hecho, pasan, w, grupo: ls.length > 2, nota: String(b[2] || ''), e: '' };
    }) });
  });
  const seq = R.flatMap((r) => r.b);
  const sabida = (b) => b.lados.every((l) => l.c.length === 1);
  let va = null, sigue = null, despues = null, falta = null;
  if (orden) {
    const k = seq.findIndex((b) => !b.hecho);
    if (k >= 0 && sabida(seq[k])) va = seq[k];
    [sigue, despues] = seq.slice(va ? k + 1 : k).filter((b) => k >= 0 && !b.hecho && b.todos.length);
    if (va) va.e = 'va';
    if (sigue) sigue.e = 'sig';
  } else falta = seq.find((b) => !b.hecho && sabida(b)) || null;
  // los grupos se dibujan frente a la batalla a la que pasó su ganador; si no se puede, las líneas se trazan de a una
  let parejo = arbol;
  if (g0 && R[g0]) {
    const A = R[g0 - 1].b, s = R[g0].b.flatMap((b) => b.lados.map((l) => (l.c.length === 1 ? l.c[0] : '')));
    const o = s.map((n) => A.find((b) => n && b.pasan[0] === n) || A.find((b) => n && b.pasan.includes(n)));
    parejo = arbol && g0 === 1 && A.length === s.length && new Set(o.filter(Boolean)).size === A.length;
    if (parejo) R[g0 - 1].b = o;
  }
  const ult = R.length ? R[R.length - 1].b : [];
  const F = ult.length === 1 && ult[0].hecho && ult[0].w >= 0 && base.length ? ult[0] : null;
  const t3 = rs.find((r) => r.r === 'Tercer puesto'), b3 = t3 ? t3.b[0] : null, g3 = b3 ? ganador(b3) : '';
  return {
    R, arbol, parejo, orden, seq, va, sigue: sigue || null, despues: despues || null, falta,
    fin: !!F, camp: F ? F.lados[F.w].c[0] : '', sub: F ? (F.lados[1 - F.w] || { c: [''] }).c[0] : '',
    ter: g3, cuarto: g3 ? lados(b3).find((n) => n !== g3) || '' : '',
    jugadas: seq.filter((b) => b.hecho).length, total: seq.length,
  };
}

const juntaO = (a) => a.join(' o ');
/** Por dónde pasó `u` y qué le falta: una fila por ronda, `{r, e: 'g'|'p'|'va'|'fu'|'no', t: [texto, quiénes], o}` (`o`: es uno de ésos) */
export function pasos(F, u, esYo) {
  const si = esYo ? 'Si ganas' : 'Si gana';
  let vivo = true, entro = false;
  const out = [];
  F.R.forEach((ro) => {
    const suyas = ro.b.filter((b) => b.lados.some((l) => l.c.includes(u)));
    const b = vivo ? suyas.find((x) => x.pasan[0] === u) || suyas.find((x) => x.pasan.includes(u)) || suyas[suyas.length - 1] : null;
    if (!vivo) { out.push({ r: ro.r, e: 'no', t: ['No llegó', []] }); return; }
    if (!b) { if (entro) out.push({ r: ro.r, e: 'fu', t: ['Espera rival', []] }); return; }
    entro = true;
    const s = b.lados.findIndex((l) => l.c.includes(u)), otros = b.lados.filter((_, k) => k !== s).flatMap((l) => l.c);
    if (b.hecho) {
      const con = b.pasan.filter((x) => x !== u);
      vivo = b.pasan.includes(u);
      out.push(vivo ? { r: ro.r, e: 'g', t: con.length ? ['Pasó con', con] : [otros.length > 1 ? 'Les ganó a' : 'Le ganó a', otros] } : { r: ro.r, e: 'p', t: ['Perdió con', b.pasan] });
    } else if (b === F.va) out.push({ r: ro.r, e: 'va', t: ['Ahora, contra', otros] });
    else if (b.lados[s].c.length > 1) out.push({ r: ro.r, e: 'fu', o: 1, t: otros.length && otros.length < 3 ? [si + ', con', otros] : [si, []] });
    else out.push({ r: ro.r, e: 'fu', o: b.grupo ? 0 : 1, t: otros.length && (b.grupo || otros.length < 3) ? ['Le toca con', otros] : ['Espera rival', []] });
  });
  return out;
}
/** Cómo va: `[texto, clase]`. Las clases son las del dibujo: `c` campeón, `a` compite ahora, `v` sigue, `x` quedó fuera */
export function estado(F, u, esYo) {
  if (F.fin) {
    const p = { [F.sub]: 'Segundo', [F.ter || ' ']: 'Tercero', [F.cuarto || ' ']: 'Cuarto', [F.camp]: 'Campeón' }[u];
    if (p) return [p, p === 'Campeón' ? 'c' : ''];
  }
  const X = pasos(F, u, esYo), p = X.find((x) => x.e === 'p');
  if (p) return ['Fuera en ' + enBaja(p.r), 'x'];
  return X.some((x) => x.e === 'va') ? ['Compite ahora', 'a'] : ['Sigue en pie', 'v'];
}
export const quienes = (x, nom, ju) => (x.o ? juntaO(x.t[1].map(nom)) : ju(x.t[1].map(nom)));

/** Los de la fila de caras: los de la primera ronda con ocho o menos, o los de la ronda que se está rapeando si son más */
export function enFila(F) {
  const de = (r) => [...new Set(r.b.flatMap((b) => b.lados.filter((l) => l.c.length === 1).map((l) => l.c[0])))];
  const va = F.va || F.sigue || F.falta, hasta = va ? va.i : F.R.length - 1;
  for (let i = 0; i <= hasta; i += 1) {
    const xs = de(F.R[i]);
    if (xs.length > 1 && (xs.length <= 8 || i === hasta)) return xs;
  }
  return F.R.length ? de(F.R[0]) : [];
}

/** Cada ronda en el orden que la une con la que sigue: el que gana queda a la altura de su próxima batalla */
export function acomodar(R) {
  const out = R.map((r) => ({ r: r.r, b: r.b.slice() }));
  for (let i = out.length - 2; i >= 0; i -= 1) {
    const s = out[i + 1].b.flatMap((b) => lados(b));
    const k = (b) => { const j = s.indexOf(ganador(b)); return j < 0 ? 99 : j; };
    out[i].b.sort((a, b) => k(a) - k(b));
  }
  return out;
}

/**
 * La doble eliminación: `G` y `P` las rondas de cada llave (ya acomodadas), `gran` la última gran final. `camino(u)`: todas sus
 * batallas en orden, con la llave en la que fue. `donde(u)`: la ronda de perdedores en la que quedó.
 */
export function leerDoble(L) {
  const D = partirDoble((L && L.rondas) || []);
  const lee = (b) => { const ls = lados(b).filter(Boolean), g = ganador(b); return { ls, g, w: ls.indexOf(g) }; };
  const F = D.F.map(lee), gran = F.length ? F[F.length - 1] : null;
  const G = acomodar(D.G), P = acomodar(D.P);
  const orden = [];
  // las de perdedores van intercaladas: la caída de la ronda 2 de ganadores se rapea en la ronda 2 de perdedores
  const camino = (u) => {
    const de = (R, q) => R.flatMap((r) => r.b.map(lee).filter((b) => b.ls.includes(u)).map((b) => ({ q, r: r.r, gano: b.g === u, falta: !b.g, otros: b.ls.filter((x) => x !== u) })));
    return de(D.G, 'g').concat(de(D.P, 'p'), F.filter((b) => b.ls.includes(u)).map((b) => ({ q: 'f', r: 'Gran final', gano: b.g === u, falta: !b.g, otros: b.ls.filter((x) => x !== u) })));
  };
  const gente = [...new Set([].concat(D.G, D.P).flatMap((r) => r.b.flatMap((b) => lados(b).filter(Boolean))))];
  gente.forEach((u) => orden.push(u));
  const cayo = (u) => camino(u).filter((x) => !x.gano && !x.falta);
  const camp = gran && gran.g ? gran.g : '';
  return {
    G, P, gran, gente: orden, camino, camp, sub: camp ? gran.ls.find((x) => x !== camp) || '' : '',
    ganG: G.length ? ganador(G[G.length - 1].b[0]) : '',
    fuera: (u) => !!camp ? u !== camp : cayo(u).length > 1,
    donde: (u) => { const x = camino(u).filter((y) => y.q === 'p').pop(); return x ? x.r : (camino(u).pop() || {}).r || ''; },
    jugadas: [].concat(D.G, D.P).reduce((n, r) => n + r.b.filter((b) => ganador(b)).length, 0) + F.filter((b) => b.g).length,
    batallas: [].concat(D.G, D.P).reduce((n, r) => n + r.b.length, 0) + F.length,
  };
}

/** Los puntos de cada puesto en las últimas llaves de ese tamaño: el valor que más se repite. `null` si no alcanza para decirlo */
export function puntosPorPuesto(liga, participantes) {
  const esc = participantes >= 16 ? '16+' : participantes >= 8 ? '8-15' : '';
  const ll = Object.values(liga.d.llaves || {}).filter((l) => l && !l.ns && l.escala === esc && !esVidas(l));
  const C = {};
  ll.forEach((l) => (l.tabla || []).forEach((t) => { if (Number(t[2])) { const c = (C[t[1]] = C[t[1]] || {}); c[t[2]] = (c[t[2]] || 0) + 1; } }));
  const v = (p) => { const x = Object.entries(C[p] || {}).sort((a, b) => b[1] - a[1])[0]; return x ? Number(x[0]) : 0; };
  if (!esc || !v('Campeón') || !v('Subcampeón')) return null;
  return [['1.º', 'Campeón', v('Campeón'), 'o'], ['2.º', 'Segundo', v('Subcampeón'), 'p'], ['3.º', 'Tercero', v('Tercero'), 'b'], ['4.º', 'Cuarto', v('Cuarto'), ''],
    ['Semi', 'Llegar a semifinales', v('Tercero') ? 0 : v('Semifinal'), ''], ['Cua', 'Llegar a cuartos', v('Cuartos'), ''], ['Oct', 'Octavos', v('Octavos'), '']].filter((x) => x[2]);
}

// 🗳️ Los veredictos de una llave en vivo: lo que el jurado va escribiendo en el canal de veredictos de su servidor (viaja con
// `/api/avisos/vivo`). Es `veredictosVivo()` de web/src/llave.jsx, línea por línea.
const RONDA_V = /^\[?\s*((?:octavos|cuartos|semis|semifinal(?:es)?|final|tercer\w*|16avos|dieciseisavos|32avos|primera ronda|segunda ronda)[^\]]*)\]?$/i;
const sinMenciones = (t) => limpio(String(t || '').replace(/<a?:\w+:\d+>|<@[!&]?\d+>|<#\d+>/g, ' ').replace(/[*_~`>#]/g, ' '));
const sinCor = (x) => limpio(String(x || '').replace(/[[\]()]/g, ' ')).trim();
export function veredictosVivo(L) {
  const V = typeof window !== 'undefined' ? window.VIVO : null;
  if (!L || !L.vivo || !V || !Array.isArray(V.veredictos)) return [];
  const desde = (L.pub || 0) - 30 * 60000;
  const ms = V.veredictos.filter((m) => m && m.sv === L.sv && (m.pub || 0) >= desde).sort((a, b) => (a.pub || 0) - (b.pub || 0));
  const out = [];
  let ronda = '', cur = null;
  ms.forEach((m) => {
    const ls = String(m.texto || '').split(/\n+/).map((x) => sinMenciones(x).trim()).filter(Boolean);
    if (ls.filter((x) => /\bvs\.?\b/i.test(x)).length > 1) return;
    ls.forEach((x) => {
      const r = RONDA_V.exec(x);
      if (r && !/\bvs\b/i.test(x)) { const s = sinCor(r[1]).toLowerCase(); ronda = s.charAt(0).toUpperCase() + s.slice(1); return; }
      if (/\bvs\.?\b/i.test(x)) {
        const l = sinCor(x).split(/\s+vs\.?\s+/i).map((y) => y.trim()).filter(Boolean);
        if (l.length >= 2) { cur = { r: ronda, l, g: -1, rep: 0 }; out.push(cur); }
        return;
      }
      if (!cur || cur.g >= 0 || cur.rep) return;
      const v = sinCor(x), nv2 = idDe(v);
      if (/^(x\s*)+$/i.test(v)) { cur.rep = 1; return; }
      const i = cur.l.findIndex((y) => { const ny = idDe(y); return ny && nv2 && (ny === nv2 || ny.startsWith(nv2) || nv2.startsWith(ny)); });
      if (i >= 0) cur.g = i; else cur.otro = v;
    });
  });
  return out;
}
