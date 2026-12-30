// 🐉 ABRIR VARIOS DROPS DE UNA (Dlx, 29/12/2026: «los drops, si son más de 10, tener la opción de abrir varios»). Una ventana con
// diez huevos: cada uno se abre cuando contesta el servidor, con lo que trajo, y abajo la suma. Los cofres se abren de a uno,
// porque traen drops adentro. Es la misma ruta de siempre (`/api/avisos/drop-abrir`), uno por uno: si se corta la conexión, los
// que faltan siguen cerrados.
import { useEffect, useRef, useState } from 'react';
import { num } from '../../liga.js';
import { Boton } from '../piezas.jsx';
import { Tiras, Ventana } from '../ventana.jsx';
import { W, img } from './pase_util.jsx';
import { RAREZAS } from './tienda_util.jsx';

export const DE_A = 10;
const COL = ['#c3cad6', '#29B298', '#A976FF', '#FF5C9C', '#F5C542', '#BFF4FF'];
const rz = (j) => Math.max(0, Math.min(5, Number(j.rareza) || 0));
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

/** `lote`: los que se abren ahora. `hecho(id, j)`: cada uno que se abrió. `quedan`: cuántos más hay. `mas()`: otros diez */
export default function VariosDrops({ liga, lote, quedan, hecho, mas, alCerrar }) {
  const [L, setL] = useState([]), [fin, setFin] = useState(false), [corto, setCorto] = useState(false);
  const vivo = useRef(true);
  useEffect(() => {
    vivo.current = true; setL([]); setFin(false); setCorto(false);
    (async () => {
      const calma = W.matchMedia('(prefers-reduced-motion:reduce)').matches;
      for (const x of lote) {
        const j = W.conCuenta ? await Promise.all([W.conCuenta('/api/avisos/drop-abrir', { id: x.id }).catch(() => null), espera(calma ? 0 : 230)]).then((r) => r[0]) : null;
        if (j && j.ok) hecho(x.id, j);
        if (!vivo.current) return;
        if (!j || !j.ok) { setCorto(true); break; }
        setL((a) => a.concat(j));
      }
      if (vivo.current) setFin(true);
    })();
    return () => { vivo.current = false; };
  }, [lote]); // eslint-disable-line react-hooks/exhaustive-deps
  const pts = L.reduce((s, j) => s + (Number(j.puntos) || 0), 0), tit = L.flatMap((j) => (j.titulo ? [j.titulo] : (j.premios || []).map((p) => p.titulo).filter(Boolean)));
  const mejor = L.reduce((m, j) => Math.max(m, rz(j)), 0);
  return (
    <Ventana abierta alCerrar={alCerrar} k="n" className="dvs" paso={fin ? 'fin' : 'va'}
      titulo={!fin ? 'Abriendo ' + (L.length < lote.length ? L.length + 1 : lote.length) + ' de ' + lote.length : L.length === 1 ? 'Abriste uno' : 'Abriste ' + L.length}
      v={<><img key={fin ? mejor : 'c'} className={'dvs-g' + (fin ? ' ya' : '')} src={img(liga, fin && L.length ? 'dr-r' + mejor : 'dr-drop')} alt="" />{fin && mejor > 2 ? <Tiras /> : null}</>}
      p={fin ? <>{quedan ? <Boton onClick={mas}>{quedan >= DE_A ? 'Abrir 10 más' : 'Abrir ' + quedan + ' más'}</Boton> : <Boton onClick={alCerrar}>Listo</Boton>}{quedan ? <button type="button" className="lk" onClick={alCerrar}>Ahora no</button> : null}</> : <p>Cada huevo se abre solo.</p>}>
      <ul className="dvs-l">{lote.map((x, i) => { const j = L[i]; return (
        <li key={x.id} className={j ? 'si' : i === L.length && !fin ? 'va' : ''} style={j ? { '--r': COL[rz(j)] } : undefined}>
          <span><img src={img(liga, j ? 'dr-r' + rz(j) : 'dr-' + x.tipo)} alt="" width="300" height="300" /></span>
          <b>{j ? RAREZAS[rz(j)] : ''}</b><small>{j ? (j.titulo ? '«' + j.titulo + '»' : j.puntos ? '+' + num(j.puntos) : 'Una pieza') : ''}</small></li>); })}</ul>
      <p role="status">{!fin ? '' : corto && !L.length ? 'No se pudo abrir. Siguen guardados: prueba otra vez.' : <><b>Te llevaste {[pts ? num(pts) + ' Puntos de Tienda' : '', tit.length === 1 ? 'un título' : tit.length ? tit.length + ' títulos' : ''].filter(Boolean).join(' y ') || 'piezas nuevas'}.</b>{corto ? ' Los demás siguen guardados.' : ''}</>}</p>
    </Ventana>
  );
}
