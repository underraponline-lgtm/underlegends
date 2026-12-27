// 🃏 TU TARJETA CON LA DE TU CREW (27/12/2026): junta lo que `CartaCrew` necesita —la crew, tus cifras, las suyas, tu foto, las
// escenas— desde lo que la página ya tiene. La usan el Inventario, para verla antes de elegirla, y el visor de tarjetas
// (visor.jsx), en el lugar de la Temporada de quien la eligió. El que la elige es
// `carta_usar` (bot/crews.js) y qué muestra cada quien lo dice `edicionDe()` (crews.js). Va en su propio pedazo: el dibujo pesa
// y sólo lo baja quien está en una crew con tarjeta.
import { useMemo } from 'react';
import { CartaCrew, cifrasCrew, cifrasSuyas } from './crewcarta.jsx';
import { SEIS } from '../../bot/crew_carta.js';
import { armarCrews, ptsSemana, useCrews } from './crews.js';
import { BrilloCrew, conEfectoPropio, EfectoVivo } from './crew_encima.jsx';
import { SILUETAS } from './crewcarta.jsx';
import { ConMarco } from './marcos.jsx';
import { usePases } from './pase.js';
import { usePuesto } from './puesto.js';

/** La foto de una escena de la tarjeta (`ESCENAS` de bot/crew_carta.js). */
export const fotoEscena = (cual) => '/escenas/crew/' + cual + '.webp';

/** La tarjeta de `k` en la edición de su crew, a `ancho` (px o '100%'). `null` si su crew no la tiene a la vista. `cara`: de dónde
 *  sale la foto de cada quien, cuando no es la de la página (la foto para /card: marco_solo.jsx).
 *
 *  🛍️ LLEVA LO MISMO QUE SU TEMPORADA (Dlx, 27/12/2026: «los efectos… y todo lo demás que va para las tarjetas de Temporada»): el
 *  marco del Pase, por fuera del de la crew, y el efecto de la Tienda, que va en el lugar del que eligió el Líder. Sin decir nada,
 *  lo que tiene puesto; `marco`, `efecto` (la pieza, con su molde en `arte`) y `tg` (`[texto, nivel]`; `null`, sin ninguno) son para probárselo en el
 *  Inventario, como en `CartaViva`. `pelada`: sin eso encima, para la imagen que la página viste sola. */
export default function MiCartaCrew({ liga, k, ancho, quieta, cara, marco, efecto, arte, tg, pelada }) {
  const pub = usePases(), puesto = usePuesto(k);
  const P = efecto === undefined ? puesto : efecto ? { k, t: { carta: efecto }, A: arte || (puesto && puesto.A) } : null;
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
  const conFx = conEfectoPropio(P), mk = marco !== undefined ? marco : pub && pub.m && pub.m[k], carta = v.c.carta;
  const vv = tg !== undefined ? { ...v, filas: v.filas.map((f) => (f.k === k ? { ...f, tg } : f)) } : v, svc = liga.svs && liga.svs[(liga.T[k] || {}).sv];
  // 📸 para quien la fotografía (bot/cartas_crew.py): lo que es suyo —el diseño, su OVR y sus seis— de qué lado asoman sus estilos, y si lleva algo encima
  const yo = v.filas.find((f) => f.k === k) || {}, seis = cifrasSuyas(v, k, liga);
  const foto = cara ? { 'data-propio': JSON.stringify([v.c.carta, yo.n, yo.o, yo.ej || 0, yo.tg || 0, SEIS.map((q) => seis[q]), conFx ? P.t.carta : 0, mk || 0]),
    'data-vestida': conFx || mk ? '1' : '', 'data-est': (yo.ej || []).length ? (v.c.carta.estilos === 'izq' ? 'izq' : 'der') : '' } : {};
  const dib = <CartaCrew carta={carta} de={k} v={vv} cifras={cifras.crew} suyas={(q) => cifrasSuyas(v, q, liga, cifras.sem.get(q))}
    cara={cara || ((q) => liga.avUrl(q, 512))} foto={fotoEscena} puesto={cifras.rk || undefined}
    tier={T ? { nombre: T.nombres[v.tier], color: T.colores[v.tier] } : undefined} quieta={quieta || conFx} />;
  const cce = (
    <span className="cce" {...foto} style={{ position: 'relative', display: 'block', flex: 'none', width: ancho, aspectRatio: '300 / 438' }}>
      {conFx && !pelada ? <EfectoVivo P={P} k={k} carta={carta} ej={yo.ej}>{dib}</EfectoVivo> : dib}
    </span>
  );
  return mk && !pelada && ancho > 0 ? <ConMarco m={mk} cual="temporada" ancho={ancho} svColor={svc ? svc.color : ''} forma={SILUETAS[carta.silueta]}
    brillo={<BrilloCrew carta={carta} ej={yo.ej} />}>{cce}</ConMarco> : cce;
}
