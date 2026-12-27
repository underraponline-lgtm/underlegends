// LIGAS, en la página nueva: las ligas de los servidores, Competencias, el Salón de la fama y los MES AWARDS, con una
// barra para pasar de una a otra.
//   #/ligas                          la portada             (ligas_lista.jsx)
//   #/ligas/<id>[/<parte>]           una liga               (ligas_una.jsx); <parte>: tabla, jornadas, plantel, videos, ascenso, como
//   #/ligas/clausura · /competitivo  los dos eventos de 16  (ligas_una.jsx); `superliga` es el link viejo del segundo
//   #/competencias[/como]            Competencias           (ligas_competencias.jsx)
//   #/salon[/campeones]              el Salón               (ligas_salon.jsx)
//   #/salon/awards[/votar…]          los MES AWARDS         (ligas_awards.jsx); también `#/mes`
// Lo que comparten está en ligas_util.jsx. Los datos son los de hoy; lo que cambia es el dibujo.
// ⚠️ Los tags propios de cada rapero (`GET /api/tag-propio/todos`) se piden UNA vez, aquí, y bajan por contexto.
// ⚠️ La Copa de 16 no se dibuja, y «Ligas para ti» espera a `web/src/parati.js` (ver ligas_lista.jsx).
import { useEffect, useRef } from 'react';
import { usarCss } from '../../css.js';
import css from './ligas.css?inline';
import { bajarA, escenaLg } from './ligas_util.jsx';
import { TagsCtx, useTags } from '../tags.js';
import Lista from './ligas_lista.jsx';
import { Clausura, Liga } from './ligas_una.jsx';
import Competencias from './ligas_competencias.jsx';
import Salon from './ligas_salon.jsx';
import Awards from './ligas_awards.jsx';

const PARTES_LISTA = ['pasos', 'todas', 'campeones'];
const BARRA = [['ligas', 'Ligas', '#/ligas'], ['comp', 'Competencias', '#/competencias'], ['salon', 'Salón', '#/salon'], ['awards', 'MES AWARDS', '#/salon/awards']];
const TITULO = { ligas: 'Ligas', comp: 'Competencias', salon: 'Salón de la fama', awards: 'MES AWARDS' };

/** Qué se abre: `{ v, id, sub }` */
function leer(ruta) {
  const [a = '', b = ''] = ruta.partes || [];
  if (ruta.pagina === 'competencias' || ruta.pagina === 'competencia') return { v: 'comp', id: '', sub: a };
  if (ruta.pagina === 'mes' || ruta.pagina === 'awards') return { v: 'awards', id: '', sub: a };
  if (ruta.pagina === 'salon') return a === 'awards' || a === 'mes' ? { v: 'awards', id: '', sub: b } : { v: 'salon', id: '', sub: a };
  if (!a || PARTES_LISTA.includes(a)) return { v: 'ligas', id: '', sub: a };
  if (a === 'clausura') return { v: 'ligas', id: a, cual: 'temporada', sub: '' };
  if (a === 'competitivo' || a === 'superliga') return { v: 'ligas', id: a, cual: 'competitivo', sub: '' };
  return { v: 'ligas', id: a, sub: b };
}

export default function Ligas({ liga, ruta }) {
  usarCss('n-ligas', css);
  const tags = useTags();
  const raiz = useRef(null);
  const R = leer(ruta);
  // el título de la pestaña
  useEffect(() => { document.title = TITULO[R.v] + ' · Under Legends'; }, [R.v]);
  // una parte de la página (`#/ligas/<id>/jornadas`): se baja hasta ella cuando ya está dibujada
  const listas = !!liga.d.ligas;
  useEffect(() => {
    if (!R.sub) return undefined;
    let n = 0, t = 0;
    const va = () => { if (!bajarA(raiz.current, R.sub) && n++ < 12) t = setTimeout(va, 250); };
    t = setTimeout(va, 60);
    return () => clearTimeout(t);
  }, [R.v, R.id, R.sub, listas]);
  const plaza = escenaLg(liga, 'plaza');
  let cuerpo;
  if (R.v === 'comp') cuerpo = <Competencias liga={liga} sub={R.sub} />;
  else if (R.v === 'salon') cuerpo = <Salon liga={liga} />;
  else if (R.v === 'awards') cuerpo = <Awards liga={liga} />;
  else if (R.cual) cuerpo = <Clausura liga={liga} cual={R.cual} />;
  // las ligas llegan aparte del lobby: mientras no están, se espera (no «Esa liga no está»)
  else if (!listas) cuerpo = <section className="lg-no"><div className="an"><p className="lg-carga" role="status">Cargando</p></div></section>;
  else if (R.id) cuerpo = <Liga liga={liga} id={R.id} key={R.id} />;
  else cuerpo = <Lista liga={liga} />;
  return (
    <TagsCtx.Provider value={tags}>
      <main id="lgm" ref={raiz} style={plaza ? { '--lg-plaza': "url('" + plaza + "')" } : undefined}>
        <nav className="lg-nv" aria-label="Ligas, competencias y premios">
          <div className="an">{BARRA.map(([k, t, h]) => <a key={k} className="gr" href={h} aria-current={R.v === k ? 'page' : undefined}>{t}</a>)}</div>
        </nav>
        <div id="lgv">{cuerpo}</div>
      </main>
    </TagsCtx.Provider>
  );
}
