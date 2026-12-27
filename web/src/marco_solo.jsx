// 🖼️ LA CARTA SOLA, CON SU MARCO (#/marco/<clave>/<carta>/<servidor>/<país>, 26/10/2026). Dlx: «pon la decoración en
// mi tarjeta». El marco se dibuja en la página (`ConMarco`, marcos.jsx), así que para meterlo en la IMAGEN —la de /card
// y la descarga— `bot/con_marco.py` abre esta ruta con Chromium, le saca una foto con fondo transparente y la sube como
// `<clave>/<carta>-m.webp`. Es la MISMA pieza que se ve en el perfil: lo que se elige y lo que sale en Discord no pueden
// ser dos dibujos distintos. Sin cabecera, sin menú y sin nada alrededor; `data-listo` le dice al fotógrafo cuándo.
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { edicionDe, pedirCrews, useCrews } from './crews.js';
import { usePerfiles } from './piezas.jsx';
import { ConMarco } from './marcos.jsx';
import { usePases } from './pase.js';
import { ConEfecto, RANURA_FX, usePuesto } from './puesto.js';
import { mascara } from './recorte.js';

const MiCartaCrew = lazy(() => import('./crewedicion.jsx'));

/**
 * 🃏 LA TARJETA DE SU CREW, PARA LA FOTO (`#/marco/<clave>/crew/-/-`, 27/12/2026; la saca bot/cartas_crew.py). La misma pieza que
 * se ve en la página. `crew` es la tarjeta pelada, la de las listas: ahí la página le pone encima el marco y el efecto de cada uno,
 * como a cualquier otra. `crew-m` los lleva puestos y es la que manda /card. `data-vestida`: si tiene algo que ponerle.
 * ⚠️ LAS CARAS LAS TRAE EL FOTÓGRAFO (`window.__lgCaras`, `{clave: data:… | ''}`): la foto de la temporada está congelada en una
 * dirección que la página no conoce, y quien la ocultó va con su silueta. `data-justo`: cuánto asoman sus estilos por cada lado,
 * así la foto se recorta en el cuerpo exacto. `data-mal`: las imágenes que no cargaron; con una, la foto no sirve.
 */
function MarcoCrew({ liga, k, vestida }) {
  // 🛍️ su marco y el arte de su efecto, también antes de dibujar
  const pub = usePases(), puesto = usePuesto(k), va = !!pub && (!(pub.tp && pub.tp[k]) || !!puesto);
  const { todas } = useCrews('nada');
  // los perfiles, antes de dibujar: quien está más allá de las 200 filas de la tabla (o un compañero suyo) saldría sin números
  const P = usePerfiles();
  const caja = useRef(null);
  const [listo, setListo] = useState(null);
  useEffect(() => { pedirCrews(); }, []);
  const e = todas && P && va ? edicionDe(k) : null, esta = !!(e && e.prendida);
  useEffect(() => {
    if (!esta) return undefined;
    let vivo = true;
    (async () => {
      let svg = null;
      while (vivo && !(svg = caja.current && caja.current.querySelector('svg.crew-carta'))) await new Promise((r) => setTimeout(r, 60));
      if (!vivo) return;
      const urls = [...new Set([...svg.querySelectorAll('image')].map((x) => x.getAttribute('href')).filter(Boolean))];
      const mal = (await Promise.all(urls.map((u) => { const im = new Image(); im.src = u; return im.decode().then(() => 0, () => 1); }))).reduce((a, b) => a + b, 0);
      await document.fonts.ready;
      const est = (caja.current && caja.current.querySelector('.cce') || { dataset: {} }).dataset.est;
      if (vivo) setListo({ mal, v: (caja.current.querySelector('.cce') || { dataset: {} }).dataset.vestida, justo: est === 'izq' ? '30,0' : est ? '0,30' : '0,0' });
    })();
    return () => { vivo = false; };
  }, [esta]);
  const cara = (q) => { const c = window.__lgCaras; return c && q in c ? c[q] : liga.avUrl(q, 512); };
  return (
    <div className="ms" ref={caja} data-k={k} data-listo={todas && P && va && (listo || !esta) ? '1' : ''} data-marco={esta ? '1' : '0'}
      data-vestida={listo ? listo.v : undefined} data-justo={listo && !vestida ? listo.justo : undefined} data-mal={listo ? listo.mal : undefined}>
      <div className="ms-img" style={{ width: 300, height: 438 }}>
        {esta ? <Suspense fallback={null}><MiCartaCrew liga={liga} k={k} ancho={300} cara={cara} pelada={!vestida} /></Suspense> : null}
      </div>
    </div>
  );
}

export function MarcoSolo(p) { return p.cual === 'crew' || p.cual === 'crew-m' ? <MarcoCrew key={p.k} liga={p.liga} k={p.k} vestida={p.cual === 'crew-m'} /> : <MarcoCarta {...p} />; }

function MarcoCarta({ liga, k, cual, sv, cc }) {
  const pub = usePases();
  const [ok, setOk] = useState(false);
  const [t] = useState(() => Date.now().toString(36));
  const mk = pub && pub.m ? pub.m[k] || null : undefined;
  const svc = sv && liga.svs && liga.svs[sv] ? liga.svs[sv].color : '';
  // la carta recién subida, sin la copia del navegador
  const src = liga.d.r2 + '/' + k + '/' + cual + '.webp?m=' + t;
  // 🃏 el efecto de carta de la Tienda (tanda 3b): va en la misma foto que el marco, así /card lo muestra. Se espera al arte
  const P = usePuesto(k);
  // 🃏 el de ESTA carta (28/11/2026: cada efecto es de una sola carta)
  const tc = pub && pub.tp && pub.tp[k] ? pub.tp[k][RANURA_FX[cual] || 'carta'] || '' : '';
  // 🎭 con insignias, el efecto lleva su máscara recortada (recorte.js): la foto la espera, o saldría con la de antes
  const caja = useRef(null);
  const [listo, setListo] = useState(false);
  const va = ok && mk !== undefined && (!tc || !!P);
  useEffect(() => {
    const im = va && caja.current && caja.current.querySelector('.ms-img');
    if (!im) return undefined;
    let vivo = true;
    im.decode().catch(() => {}).then(() => mascara(im)).then(() => { if (vivo) setListo(true); });
    return () => { vivo = false; };
  }, [va]);
  const img = <img className="ms-img" src={src} alt="" onLoad={() => setOk(true)} />;
  // `sv`/`cc` de la ruta: los mismos que dibujan su marco (y los que leen los efectos de Servidor y de País)
  const fx = <ConEfecto P={P} src={src} cual={cual} sv={sv} cc={cc}>{img}</ConEfecto>;
  return (
    <div className="ms" ref={caja} data-listo={va && listo ? '1' : ''} data-marco={mk || tc ? '1' : '0'}>
      {mk ? <ConMarco m={mk} cual={cual} ancho={300} svColor={svc} cc={cc} src={src}>{fx}</ConMarco> : fx}
    </div>
  );
}
