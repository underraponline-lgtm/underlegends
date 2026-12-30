/** Los servidores donde ya está quien mira (códigos y siglas), o `null` si no se sabe (`DC.svs`: la lista que dio al entrar) */
export function misSvs(liga) {
  const dc = (typeof window !== 'undefined' && window.DC) || null;
  if (!dc || !Array.isArray(dc.svs) || !dc.svs.length) return null;
  const m = new Set();
  dc.svs.forEach((x) => { const X = String(x || '').toUpperCase(); m.add(X); const s = liga.svs[X]; if (s && s.sigla) m.add(String(s.sigla).toUpperCase()); });
  return m;
}
