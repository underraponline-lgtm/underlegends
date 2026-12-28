// 🧪 LO QUE CAMBIA MODS → PROBAR en la Tienda y en el Pase, en un solo lugar: lo usan la página de hoy y la nueva. Son vistas, puras: no tocan nada
// del servidor. Vinieron de tienda3.jsx, pase.jsx y pase_cielo.jsx tal como estaban (28/12/2026).

const DINERO_PRUEBA = 99999999;
export function verComo(S, prueba, usuario, dinero) {
  if (!prueba && !usuario && !dinero) return S;
  const yo = Object.assign({}, S.yo);
  if (prueba) {
    yo.inv = Object.keys(S.cat.piezas).map((p) => ({ p, o: 'prueba', pagado: 0, t: 0, usada: false, deshacer: false }));
    yo.prem = true;
    yo.numeros = Object.fromEntries(Object.keys(S.cat.ediciones || {}).map((id) => [id, 1]));
  }
  if (usuario) yo.prem = false;
  if (dinero && !prueba) { yo.saldo = DINERO_PRUEBA; yo.inv = (yo.inv || []).slice(); }
  return Object.assign({}, S, { yo, ensayo: false, modo: prueba ? 'prueba' : dinero ? 'dinero' : 'usuario' });
}

/** ☁️ El CIELO dibujado en un nivel de prueba (la página Mods): `n` niveles del CIELO, sin nada cobrado. Pura */
export function cieloDePrueba(cfg, n) {
  const c = cfg && cfg.cielo;
  if (!c) return null;
  const k = Math.max(0, Math.min(c[3], n));
  return { n: k, lleva: Math.round(c[0] / 2), de: c[0], cada: c[1], cofre: c[2], nombre: cfg.cielo_cofre || 'Flight case', max: c[3],
    desde: cfg.niveles || 50, cobrados: [], pendientes: k };
}

export const NIVEL_PRUEBA_MAX = 80;
export function conNivelDePrueba(P, n, prem, cfg) {
  const u = (cfg && cfg.umbrales) || [];
  const N = (cfg && cfg.niveles) || u.length || 50;
  const premium = prem ? Object.assign({}, P.premium || {}, { hasta: null }) : null;
  if (n >= N && cfg && cfg.cielo) {
    const z = cieloDePrueba(cfg, n - N);
    return Object.assign({}, P, { nivel: N, miembro: true, desde: Number(u[N - 1]) || 0, hasta: null,
      xp: (Number(u[N - 1]) || 0) + z.n * z.de + z.lleva, cielo: z, premium });
  }
  const desde = Number(u[n]) || 0, hasta = Number(u[n + 1]) || 0;
  return Object.assign({}, P, { nivel: n, miembro: true, desde, hasta: hasta > desde ? hasta : null, xp: hasta > desde ? Math.round((desde + hasta) / 2) : desde,
    cielo: cfg && cfg.cielo ? cieloDePrueba(cfg, 0) : P.cielo, premium });
}
