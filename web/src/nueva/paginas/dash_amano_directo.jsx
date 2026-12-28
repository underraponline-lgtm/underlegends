// 📺 DÓNDE SALE EL DIRECTO, en «A mano» (28/12/2026): lo de `DirectoExtra` del Dashboard de hoy. YouTube, Twitch y Kick salen solos; Instagram
// y TikTok dan una clave por noche y se pega aquí. El servidor la guarda hasta la medianoche, una sola a la vez, y nunca la devuelve entera.
import { useEffect, useState } from 'react';
import { Bt, Caja, pide, porque, useDosToques } from './dash_nucleo.jsx';

const NOM = { instagram: 'Instagram', tiktok: 'TikTok' };
export default function Directo({ D }) {
  const [x, setX] = useState(undefined), [mal, setMal] = useState(''), [pl, setPl] = useState(''), [f, setF] = useState({ url: '', clave: '' }), [ocup, setOcup] = useState(false), [seg, dos] = useDosToques();
  const trae = () => { setMal(''); pide('dueno/directo', { op: 'ver' }).then((j) => { if (j.ok) setX(j.extra || null); else setMal(porque(j)); }); };
  useEffect(trae, []);
  const manda = async (c, t) => {
    setOcup(true);
    const j = await pide('dueno/directo', c);
    setOcup(false);
    if (!j.ok) { D.di({ mal: true, t: /^(red|\d+)$/.test(j.error) ? porque(j) : 'No se pudo: ' + j.error + '.' }); return; }
    setX(j.extra || null); setPl(''); setF({ url: '', clave: '' });
    D.di({ t });
  };
  const falta = !/^rtmps?:\/\//.test(f.url.trim()) ? 'La dirección empieza con rtmp:// o rtmps://.' : f.clave.trim().length < 6 ? 'Falta la clave.' : '';
  const fila = (k) => {
    const hay = x && x.pl === k;
    return (
      <li key={k}><div><b>{NOM[k]}</b><span>{x === undefined ? (mal ? 'No se sabe' : 'Cargando') : hay ? <em>Puesta. Se borra a medianoche. Termina en {x.fin}, en {x.host}</em> : 'Pide dirección y clave de cada noche'}</span></div>
        {hay ? <Bt k={seg === k ? 'f m' : 'f'} disabled={ocup} onClick={() => dos(k, () => manda({ op: 'borrar' }, 'Quitada. El directo sigue en YouTube, Twitch y Kick.'))}>{seg === k ? '¿Seguro?' : 'Quitarla'}</Bt>
          : <Bt k="f" disabled={x === undefined} aria-expanded={pl === k} onClick={() => setPl(pl === k ? '' : k)}>{pl === k ? 'Cerrar' : 'Poner la clave'}</Bt>}</li>
    );
  };
  return (
    <div className="sf-g2">
      <Caja t="Dónde sale el directo">
        <ul className="sf-aj">{['YouTube', 'Twitch', 'Kick'].map((n) => <li key={n} className="dg-uno"><div><b>{n}</b><span>Sale solo</span></div></li>)}{['instagram', 'tiktok'].map(fila)}</ul>
        {mal ? <><p role="alert">{mal}</p><Bt k="f" onClick={trae}>Probar de nuevo</Bt></> : null}
      </Caja>
      {pl ? (
        <Caja t={'La clave de ' + NOM[pl]} k="sf-dm">
          <p>Crea el directo en la app, en horizontal, y copia de ahí las dos cosas.{x ? ' Hoy ya hay una de ' + NOM[x.pl] + ': ésta la reemplaza.' : ''}</p>
          <label className="sf-in2 dm-ar"><span>La dirección</span><input type="text" value={f.url} placeholder="rtmps://" autoComplete="off" spellCheck={false} onChange={(e) => setF({ ...f, url: e.target.value })} /></label>
          <label className="sf-in2"><span>La clave</span><input type="password" value={f.clave} autoComplete="off" onChange={(e) => setF({ ...f, clave: e.target.value })} /></label>
          <Bt k="v g" disabled={ocup || !!falta} onClick={() => manda({ op: 'guardar', pl, url: f.url.trim(), clave: f.clave.trim() }, 'Guardada. Se suma al directo en unos minutos; si ya está en vivo, se corta unos segundos.')}>{ocup ? 'Guardando' : 'Salir también en ' + NOM[pl]}</Bt>
          {falta && (f.url || f.clave) ? <p className="sf-es">{falta}</p> : null}
        </Caja>
      ) : <Caja t="Qué noches sale"><p>Sale solo en los servidores Tier 1, día por medio, con el primer evento que arranca. Instagram y TikTok sólo salen la noche que pones su clave.</p></Caja>}
    </div>
  );
}
