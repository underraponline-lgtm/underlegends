// 🃏 TU TARJETA CON LA DE TU CREW (27/12/2026): junta lo que `CartaCrew` necesita —la crew, tus cifras, las suyas, tu foto, las
// escenas— desde lo que la página ya tiene. La usan el Inventario, para verla antes de elegirla, y el visor de tarjetas
// (visor.jsx), en el lugar de la Temporada de quien la eligió. El que la elige es
// `carta_usar` (bot/crews.js) y qué muestra cada quien lo dice `edicionDe()` (crews.js). Va en su propio pedazo: el dibujo pesa
// y sólo lo baja quien está en una crew con tarjeta.
import { useMemo } from 'react';
import { CartaCrew, cifrasCrew, cifrasSuyas } from './crewcarta.jsx';
import { SEIS } from '../../bot/crew_carta.js';
import { armarCrews, ptsSemana, useCrews } from './crews.js';

/** La foto de una escena de la tarjeta (`ESCENAS` de bot/crew_carta.js). */
export const fotoEscena = (cual) => '/escenas/crew/' + cual + '.webp';

/** La tarjeta de `k` en la edición de su crew, a `ancho` (px o '100%'). `null` si su crew no la tiene a la vista. `cara`: de dónde
 *  sale la foto de cada quien, cuando no es la de la página (la foto para /card: marco_solo.jsx). */
export default function MiCartaCrew({ liga, k, ancho, quieta, cara }) {
  const { todas } = useCrews('nada');
  const v = useMemo(() => {
    const c = ((todas && todas.crews) || []).find((x) => x.carta && (x.gente || []).some((g) => g[0] === k));
    return c ? armarCrews(liga, { max: todas.max, crews: [c] }, null, null)[0] : null;
  }, [liga, todas, k]);
  const cifras = useMemo(() => {
    if (!v) return null;
    const rk = ((liga.d.crews || []).find((x) => (x.clave || x.crew) === v.c.id) || {}).rk || 0;
    return { rk, crew: cifrasCrew(v, liga, rk), sem: ptsSemana(liga) };
  }, [v, liga]);
  if (!v) return null;
  const T = liga.d.crews_tiers && liga.d.crews_tiers.nombres ? liga.d.crews_tiers : null;
  // 📸 para quien la fotografía (bot/cartas_crew.py): lo que es suyo —el diseño, su OVR y sus seis— y de qué lado asoman sus estilos
  const yo = v.filas.find((f) => f.k === k) || {}, seis = cifrasSuyas(v, k, liga);
  const foto = cara ? { 'data-propio': JSON.stringify([v.c.carta, yo.n, yo.o, yo.ej || 0, SEIS.map((q) => seis[q])]),
    'data-est': (yo.ej || []).length ? (v.c.carta.estilos === 'izq' ? 'izq' : 'der') : '' } : {};
  return (
    <span className="cce" {...foto} style={{ position: 'relative', display: 'block', flex: 'none', width: ancho, aspectRatio: '300 / 438' }}>
      <CartaCrew carta={v.c.carta} de={k} v={v} cifras={cifras.crew} suyas={(q) => cifrasSuyas(v, q, liga, cifras.sem.get(q))}
        cara={cara || ((q) => liga.avUrl(q, 512))} foto={fotoEscena} puesto={cifras.rk || undefined}
        tier={T ? { nombre: T.nombres[v.tier], color: T.colores[v.tier] } : undefined} quieta={quieta} />
    </span>
  );
}
