// 🖼️ LA CARTA SOLA, CON SU MARCO (#/marco/<clave>/<carta>/<servidor>/<país>, 26/10/2026). Dlx: «pon la decoración en
// mi tarjeta». El marco se dibuja en la página (`ConMarco`, marcos.jsx), así que para meterlo en la IMAGEN —la de /card
// y la descarga— `bot/con_marco.py` abre esta ruta con Chromium, le saca una foto con fondo transparente y la sube como
// `<clave>/<carta>-m.webp`. Es la MISMA pieza que se ve en el perfil: lo que se elige y lo que sale en Discord no pueden
// ser dos dibujos distintos. Sin cabecera, sin menú y sin nada alrededor; `data-listo` le dice al fotógrafo cuándo.
import { useEffect, useRef, useState } from 'react';
import { ConMarco } from './marcos.jsx';
import { usePases } from './pase.js';
import { ConEfecto, RANURA_FX, usePuesto } from './puesto.js';
import { mascara } from './recorte.js';

export function MarcoSolo({ liga, k, cual, sv, cc }) {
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
