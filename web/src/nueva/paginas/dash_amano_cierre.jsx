// 🏁 LAS TARJETAS DEL CIERRE, en «A mano» (31/12/2026): todas, también apagadas. SÓLO DLX: antes del anuncio dirían quién ganó.
// La lista vive en el objeto (bot/cierre.js) y se carga por fuera; aquí se mira. Prenderlas es de Dlx, con `bot/estreno.py --prender cierre`.
import { useEffect, useState } from 'react';
import { limpio } from '../../liga.js';
import { Hoja } from '../piezas.jsx';
import { Caja, Cargando, Tab, pide, pl, porque } from './dash_nucleo.jsx';

const GRUPO = { campeon: 'cam', cinturon: 'cam', temporada: 'top', competitivo: 'top', staff: 'eq', ganador: 'pr', nominado: 'pr' };
const NOMBRE = [['', 'Todas'], ['cam', 'Campeones'], ['top', 'Top 5'], ['pr', 'Premios'], ['eq', 'Equipo']];

export default function Cierre({ D }) {
  const [r, setR] = useState(null), [en, setEn] = useState(''), [ver, setVer] = useState(null), liga = D.liga;
  useEffect(() => { let v = true; pide('dueno/cierre').then((x) => { if (v) setR(x); }); return () => { v = false; }; }, []);
  if (!r) return <Caja t="Tarjetas del cierre"><Cargando /></Caja>;
  if (!r.ok) return <Caja t="Tarjetas del cierre"><p>{porque(r).replace('guardar', 'leer')}</p></Caja>;
  const base = (liga && liga.d && liga.d.r2) || '', T = Object.entries(r.q || {}).flatMap(([k, xs]) => xs.map(([id, a, t]) => ({ k, id, t, g: GRUPO[id.split('-')[0]] || '', src: base + '/' + a, n: limpio(liga ? liga.nombreDe(k, k) : k) })));
  const orden = NOMBRE.map((x) => x[0]), hay = NOMBRE.filter(([g]) => !g || T.some((x) => x.g === g)), L = T.filter((x) => !en || x.g === en).sort((a, b) => orden.indexOf(a.g) - orden.indexOf(b.g) || a.id.localeCompare(b.id) || a.n.localeCompare(b.n));
  return (
    <Caja t="Tarjetas del cierre">
      <p><b>{!T.length ? 'Todavía no hay ninguna cargada.' : r.on ? 'Prendidas: ya salen en los perfiles.' : 'Apagadas: sólo tú las ves.'}</b>{T.length ? ' ' + pl(T.length, 'tarjeta', 'tarjetas') + ' para ' + pl(Object.keys(r.q).length, 'persona', 'personas') + '.' : ''}</p>
      {hay.length > 2 ? <Tab L={hay} on={en} va={setEn} et="Qué tarjetas" /> : null}
      <ul className="sf-cie">{L.map((x) => (
        <li key={x.k + x.id}><button type="button" onClick={() => setVer(x)} aria-label={x.t + ', ' + x.n}><img src={x.src.replace('.webp', '.chica.webp')} alt="" loading="lazy" onError={(e) => { if (e.target.src !== x.src) e.target.src = x.src; }} /></button><b>{x.n}</b><span>{x.t}</span></li>
      ))}</ul>
      <Hoja abierta={!!ver} alCerrar={() => setVer(null)} etiqueta={ver ? ver.t + ', ' + ver.n : ''}>{ver ? <figure className="sf-cie1"><img src={ver.src} alt={ver.t + ' de ' + ver.n} /><figcaption><b>{ver.n}</b> {ver.t}</figcaption></figure> : null}</Hoja>
    </Caja>
  );
}
