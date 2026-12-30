// 🏆 LA PESTAÑA «LIGAS» DEL RANKING: quién gana más batallas de liga, sumando todas, o la tabla de una sola (`lig` del artifact).
//
// Las tablas son las que ya viajan en el lobby (`liga.ligas()`), las mismas de la página Ligas: si la liga publicó la suya, es ésa.
// Lo de la semana, lo último y los batacazos salen de las fechas del detalle (`/api/ligas`), que llegan un poco después.
// ⚠️ La dirección es `ranking/por-ligas`: `ranking/ligas` ya circula y lleva a la página Ligas.
import { limpio, norm } from '../../liga.js';
import { estadoLiga } from './ligas_util.jsx';

const DIA = 86400000;
// la misma persona se llama distinto en dos ligas: manda su perfil, y si no tiene, su nombre
const claveDe = (L, n, ks) => (ks && ks[n]) || (L.ks || {})[n] || '';
const quienEs = (k, n) => k || '~' + norm(limpio(n));

function fila(liga, k, n, i, x) {
  const f = k ? liga.T[k] || null : null;
  return Object.assign({}, f || {}, { k: f ? k : '', kk: 'lig:' + quienEs(k, n), n: f ? f.n : n, nn: limpio(f ? f.n : n) || 'Sin nombre', cc: (f && f.cc) || '', p: i + 1 }, x);
}

/** `{ ops, todas, de(id), nombre(id) }`: qué ligas hay, por estado, y las filas de cada tabla */
export function tablasDeLigas(liga) {
  const Ls = liga.ligas().filter((L) => (L.tabla || []).length);
  const ops = [[], [], []];
  const S = {};
  Ls.forEach((L) => {
    const c = estadoLiga(liga, L).c;
    ops[c === 'fin' ? 2 : c === 'quieta' ? 1 : 0].push(L);
    L.tabla.forEach(([n, bat, gan]) => {
      const k = claveDe(L, n), id = quienEs(k, n);
      const s = S[id] = S[id] || { k, n, lb: 0, lw: 0, lq: 0 };
      s.lb += bat || 0; s.lw += gan || 0; s.lq += 1;
    });
  });
  const todas = Object.values(S).filter((s) => s.lb).sort((a, b) => b.lw - a.lw || a.lb - b.lb || a.n.localeCompare(b.n, 'es'))
    .map((s, i) => fila(liga, s.k, s.n, i, { lb: s.lb, lw: s.lw, lq: s.lq }));
  const una = (id) => {
    const L = Ls.find((x) => x.id === id);
    return L ? L.tabla.map(([n, bat, gan, pts], i) => fila(liga, claveDe(L, n), n, i, { lb: bat || 0, lw: gan || 0, lp: pts || 0 })) : [];
  };
  return { Ls, ops, todas, una, L: (id) => Ls.find((x) => x.id === id) || null };
}

// cuándo fue esa batalla: lo dice el número de su mensaje; si no lo trae, el día de su fecha
const cuando = (b, f) => { const id = String(b[6] || ''); return /^\d{17,20}$/.test(id) ? Number(BigInt(id) >> 22n) + 1420070400000 : Date.parse(f.t || f.d) || 0; };

/** Lo que pasó: `{ sem: {persona: ganadas desde el lunes}, ult(id), bat(id, filas) }`. `det`: lo de `/api/ligas` */
export function loDeLigas(liga, tab, det) {
  if (!det) return null;
  const B = [];
  tab.Ls.forEach((L) => {
    const D = det[L.id] || {};
    (D.fechas || []).forEach((f) => (f.b || []).forEach((b) => {
      if (!b[2] || (b[2] !== b[0] && b[2] !== b[1])) return;
      const l = b[2] === b[0] ? b[1] : b[0], kw = claveDe(L, b[2], D.ks), kl = claveDe(L, l, D.ks);
      B.push({ L, kw, t: cuando(b, f), w: 'lig:' + quienEs(kw, b[2]), l: 'lig:' + quienEs(kl, l), nw: limpio(b[2]), nl: limpio(l) });
    }));
  });
  B.sort((a, b) => b.t - a.t);
  // el lunes, en la hora de quien mira
  const hoy = Date.parse(liga.diaClave(liga.ahora)), lunes = new Date(hoy - ((new Date(hoy).getUTCDay() + 6) % 7) * DIA).toISOString().slice(0, 10);
  const sem = {};
  B.forEach((b) => { if (liga.diaClave(new Date(b.t)) >= lunes) sem[b.w] = (sem[b.w] || 0) + 1; });
  return {
    sem,
    ult: (id) => B.filter((b) => b.L.id === id).slice(0, 3),
    // alguien de abajo le ganó a uno de arriba: en «Todas», lo de las dos últimas semanas; en una liga, lo de la temporada
    bat: (id, filas) => {
      const P = {};
      filas.forEach((f) => { P[f.kk] = f; });
      return B.filter((b) => (id ? b.L.id === id : liga.ahora - b.t < 14 * DIA) && P[b.w] && P[b.l] && P[b.w].p > P[b.l].p)
        .map((b) => ({ w: P[b.w], l: P[b.l], a: P[b.w].p, b: P[b.l].p, t: b.t, L: b.L }))
        .sort((x, y) => x.b - y.b || (y.a - y.b) - (x.a - x.b)).filter((z, i, A) => A.findIndex((o) => o.l === z.l || o.w === z.w) === i).slice(0, 3);
    },
  };
}
