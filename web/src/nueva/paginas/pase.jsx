// 🎟️ EL PASE RAPERO, EN LA PÁGINA NUEVA, COMO EN LA MAQUETA. Arriba tu nivel y lo que viene; después la gira en 3D con sus
// paradas y tu gente, las Tareas, el Premium (qué da y las ocho formas de conseguirlo, sin precio), los que llegaron al
// final y las preguntas. `#/pase/misiones` y `#/pase/drops` son sus otras dos vistas; `#/pase/premium` y
// `#/pase/tareas` bajan hasta ahí.
//
// Los datos son los de hoy: `/api/avisos/pase` (lo tuyo) y `/api/avisos/pases` (lo público), por `usePase()` y
// `usePases()` de web/src/pase.js. Lo que cambia es el dibujo: las clases son las de la maqueta (`ps-`…), siempre bajo
// `.pz`, y su CSS (`pase_maq.css`) lo saca de ella `privado/remake_web/pase_real/css/genera_pase.py`.
// ⚠️ NO SE IMPORTA `../../pase.jsx` (inyecta el CSS de hoy, con el mismo prefijo `ps-`).
// ⚠️ El Pase se muestra con lo que hoy existe: las paradas y los premios de esta temporada. Nada de la que viene.
import { useEffect, useRef, useState } from 'react';
import { quieto } from '../../anima.js';
import { usarCss } from '../../css.js';
import css from './pase.css?inline';
import cssMaq from './pase_maq.css?inline';
import { quienMira } from '../../liga.js';
import { useDrops } from '../../drops.jsx';
import { useSaldo } from './cuenta_util.jsx';
import { cuenta, img, useMiPase } from './pase_util.jsx';
import { Misiones } from './pase_misiones.jsx';
import { Gira, Portada, PreguntasPase, PuertasPase, Tareas } from './pase_vista.jsx';
import { Llegaron, Premium } from './pase_premium.jsx';
import { Drops } from './pase_drops.jsx';
import { Inventario } from './pase_inventario.jsx';

const FAQ = (ir) => [
  ['¿Cómo consigo XP?', 'Con las Tareas: unas son de hoy, otras de la semana y otras de toda la temporada. Se marcan solas cuando las haces, no tienes que avisarle a nadie.'],
  ['¿Tareas y Misiones son lo mismo?', 'No. Las Tareas te suben de nivel en el Pase y casi todas se hacen en la página. Las Misiones te dan puntos para el Ranking y son compitiendo.', () => ir('pase/misiones'), 'Ver las Misiones'],
  ['¿Sin Premium también gano?', 'Sí. Todos los niveles tienen premio gratis: tu tarjeta, insignias, títulos, fondos, drops y Puntos de Tienda en cada uno. Y después está el Cielo. Premium suma otra fila.'],
  ['¿Dónde veo lo que gané?', 'En tu Inventario. Ahí le pones a tu tarjeta los títulos y los marcos, y ves tus insignias.', () => ir('inventario'), 'Ir a mi Inventario'],
  ['¿Quién puede subir?', 'Quien tenga su cuenta verificada en DRA, el servidor de Under Legends. Verificarse es gratis.'],
];
const PAPEL = ['papel', 'ia-estudio'];

export default function Pase({ liga, ruta, ir }) {
  usarCss('n-pase', css);
  usarCss('n-pase-maq', cssMaq);
  const dc = quienMira().dc;
  const M = useMiPase(dc);
  const saldo = useSaldo(dc);
  const D = useDrops(dc);
  const raiz = useRef(null);
  const gira = useRef(null);
  const [nw, setNw] = useState(0);
  const [a0 = '', a1 = ''] = ruta.partes || [];
  const parte = ruta.pagina === 'inventario' ? 'inventario' : a0;
  useEffect(() => { document.title = ({ drops: 'Drops', misiones: 'Misiones', inventario: 'Inventario' }[parte] || 'Pase Rapero') + ' · Under Legends'; }, [parte]);
  const bajar = (id) => { const el = raiz.current && raiz.current.querySelector('#' + id); if (el) el.scrollIntoView({ block: 'start' }); };
  const listo = M.estado !== 'carga' && M.libres.length > 0;
  useEffect(() => { const a = { premium: 'pspr', tareas: 'psta' }[parte]; if (a && listo) { const t = setTimeout(() => bajar(a), 60); return () => clearTimeout(t); } return undefined; }, [parte, listo]);
  const nDrops = D && D.cerrados ? D.cerrados.length : 0;
  const Q = cuenta(M);
  const fondos = Object.fromEntries(PAPEL.map((n) => ['--i-' + n, img(liga, n) ? "url('" + img(liga, n) + "')" : 'none']));
  const puertas = (a) => <PuertasPase liga={liga} aqui={a} ir={ir} dc={dc} saldo={saldo} premios={Q.pend} drops={nDrops} />;
  if (parte === 'inventario') return <main className="pz" ref={raiz} style={fondos}>{puertas(parte)}<Inventario liga={liga} dc={dc} ir={ir} carta0={a0} ranura0={a1} M={M} /></main>;
  if (parte === 'drops' || parte === 'misiones') return <main className="pz" ref={raiz} style={fondos}>{puertas(parte)}{parte === 'drops' ? <Drops liga={liga} dc={dc} M={M} ir={ir} bajar={bajar} /> : <Misiones liga={liga} dc={dc} M={M} ir={ir} />}</main>;
  // la gira arranca en tu nivel; quien no entró, en el 1
  const mira = nw || (Q.con ? Math.max(1, Q.nivT) : 1);
  const alNivel = (n) => { setNw(n); if (gira.current) gira.current.scrollIntoView({ block: 'start', behavior: quieto() ? 'auto' : 'smooth' }); };
  return (
    <main className="pz" ref={raiz} style={fondos}>
      {puertas('pase')}
      {M.dePrueba ? <div className="an pz-mod"><p role="status">Mods: tu Pase en el nivel {M.dePrueba}{M.pruebaPrem ? ', con Premium' : ''}. Es una vista: lo que cobres sigue siendo lo de tu nivel de verdad.</p></div> : null}
      <Portada liga={liga} M={M} ir={ir} bajar={bajar} alNivel={alNivel} alCielo={() => alNivel(Q.nivT + 1)} />
      {M.libres.length ? <Gira liga={liga} M={M} ir={ir} bajar={bajar} nw={mira} setNw={setNw} seccion={gira} /> : null}
      <Tareas liga={liga} M={M} ir={ir} />
      <Premium liga={liga} dc={dc} M={M} ir={ir} />
      <Llegaron liga={liga} M={M} ir={ir} />
      <PreguntasPase lista={FAQ(ir)} />
    </main>
  );
}
