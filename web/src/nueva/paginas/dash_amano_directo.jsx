// 📺 DÓNDE SALE EL DIRECTO, en «A mano» (28/12/2026): lo de `DirectoExtra` del Dashboard de hoy. YouTube, Twitch y Kick salen solos; Instagram
// y TikTok dan una clave por noche y se pega aquí. El servidor la guarda hasta la medianoche, una sola a la vez, y nunca la devuelve entera.
import { useEffect, useState } from 'react';
import { siglaDe } from '../../liga.js';
import { Bt, Caja, Lo, nomSv, pide, porque, Sw, useDosToques } from './dash_nucleo.jsx';
import { diaDicho, horaCorta, mayus } from './dash_gente_piezas.jsx';

const NOM = { instagram: 'Instagram', tiktok: 'TikTok' };
const hace = (t) => { const m = Math.max(1, Math.round((Date.now() - t) / 6e4)); return m < 90 ? 'hace ' + m + (m === 1 ? ' minuto' : ' minutos') : 'hace ' + Math.round(m / 60) + ' horas'; };

/** 🎙️ Qué graba ahora, y mandarlo o pararlo. Lo cumple el grabador (grabador/mando.js), que pregunta una vez por minuto */
function Ahora({ D }) {
  const [g, setG] = useState(((D.d && D.d.mando) || {}).grabar || null), svs = Object.keys(D.liga.svs || {}).filter((s) => /^[A-Z0-9]{2,6}$/.test(s)).sort((a, b) => siglaDe(a).localeCompare(siglaDe(b)));
  const [sv, setSv] = useState(svs.includes('FFA') ? 'FFA' : svs[0]), [ocup, setOcup] = useState(false), [seg, dos] = useDosToques();
  useEffect(() => {
    const f = () => { if (!document.hidden) pide('dueno/mando', { op: 'ver' }).then((j) => { if (j.ok) setG(j.grabar); }); };
    f(); const r = setInterval(f, 30000); return () => clearInterval(r);
  }, []);
  const manda = async (op, s) => {
    setOcup(true);
    const j = await pide('dueno/mando', { op, sv: s });
    setOcup(false);
    if (j.ok) { setG(j.grabar); D.di({ t: op === 'parar' ? 'Pedido. Para en un minuto y entrega lo grabado.' : 'Pedido. Entra en un minuto a la llamada con más gente.' }); } else D.di({ mal: true, t: 'No se pudo. ' + porque(j) });
  };
  const x = g && g.grabando[0], p = g && g.pedido, espera = p && !p.parar && !x;
  return (
    <section className={'sf-sor gr2 ' + (x ? 'ab' : 'no')}><div>
      <h3 className="gr">{x ? 'Grabando ' + siglaDe(x[0]) : 'Nada grabando ahora'}</h3>
      <p>{x ? nomSv(D.liga, x[0]) + '. Empezó ' + hace(x[1]) + '. Queda en Videos.' + (g.grabando.length > 1 ? ' También graba ' + g.grabando.slice(1).map((y) => siglaDe(y[0])).join(', ') + '.' : '') : <>Entra solo cuando empieza un evento de la Liga. También puedes mandarlo tú. <em className="sf-nue">Nuevo</em></>}</p>
      <div className="sf-bs">{x ? <><Bt k={'n g' + (seg === 'grp' ? ' m' : '')} disabled={ocup || (p && p.parar)} onClick={() => dos('grp', () => manda('parar', x[0]))}>{p && p.parar ? 'Parando' : seg === 'grp' ? '¿Seguro?' : 'Parar'}</Bt><Bt k="f" onClick={() => D.ir('#/videos')}>Ver el directo</Bt></>
        : <><label className="sf-inl"><span>Dónde</span><select value={sv} aria-label="En qué servidor" onChange={(e) => setSv(e.target.value)}>{svs.map((s) => <option key={s} value={s}>{siglaDe(s)}</option>)}</select></label><Bt k="n g" disabled={ocup || !!espera} onClick={() => manda('grabar', sv)}>{espera ? 'Entrando a ' + siglaDe(p.sv) : 'Grabar ahora'}</Bt></>}</div>
      <p className="sf-es" aria-live="polite">{espera ? 'Si no hay nadie en ninguna llamada de ' + siglaDe(p.sv) + ', no entra. Lo intenta 15 minutos.' : g && !g.visto && !x ? 'El grabador todavía no aprendió esto: empieza con su próxima actualización, de madrugada.' : ''}</p>
    </div>{x ? <Lo sv={x[0]} z={150} /> : null}</section>
  );
}

/** Los servidores que vienen, con su próximo evento. Se apaga el servidor, no sólo esa noche */
function Solo({ D }) {
  const no = D.aj.grabar_no || [], L = [], t = Date.now();
  D.liga.proximos().filter((e) => Date.parse(e.cuando) > t - 3 * 36e5 && !D.liga.esCancelado(e)).sort((a, b) => Date.parse(a.cuando) - Date.parse(b.cuando)).forEach((e) => { if (!L.some((x) => x.sv === e.sv)) L.push(e); });
  const filas = L.slice(0, 6).map((e) => [e.sv, D.liga.titulo ? D.liga.titulo(e) : e.nombre, mayus(diaDicho(Date.parse(e.cuando))) + ', ' + horaCorta(Date.parse(e.cuando))]).concat(no.filter((s) => !L.slice(0, 6).some((e) => e.sv === s)).map((s) => [s, nomSv(D.liga, s), 'Sin eventos por ahora']));
  const pon = (sv, v) => { const q = v ? no.filter((x) => x !== sv) : no.concat([sv]); D.guarda('grabar_no', q.length ? q : null, v ? 'Vuelve a grabar ' + siglaDe(sv) + '.' : 'Ya no graba los eventos de ' + siglaDe(sv) + ', hasta que lo prendas.'); };
  return (
    <Caja t="Lo que graba solo"><p>Apaga el que no quieras que grabe. <em className="sf-nue">Nuevo</em></p>
      {filas.length ? <ul className="sf-aj">{filas.map(([sv, n, c]) => <li key={sv} className="lg"><Lo sv={sv} z={44} /><div><b>{n}</b><span>{c}</span></div><Sw on={!no.includes(sv)} t={'Grabar ' + n} pon={(v) => pon(sv, v)} ocup={!!D.ocup} /></li>)}</ul> : <p>No hay eventos anunciados.</p>}</Caja>
  );
}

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
  const no = D.aj.redes_no || [], red = (n, v) => { const k = n.toLowerCase(), q = v ? no.filter((y) => y !== k) : no.concat([k]); D.guarda('redes_no', q.length ? q : null, v ? 'Vuelve a salir en ' + n + '.' : 'El próximo directo ya no sale en ' + n + '.'); };
  return (
    <><Ahora D={D} /><div className="sf-g2">
      <Solo D={D} />
      <Caja t="Dónde sale el directo">
        <ul className="sf-aj">{['YouTube', 'Twitch', 'Kick'].map((n) => <li key={n}><div><b>{n}</b><span>{no.includes(n.toLowerCase()) ? 'Apagado' : 'Sale solo'}</span></div><Sw on={!no.includes(n.toLowerCase())} t={'Transmitir en ' + n} pon={(v) => red(n, v)} ocup={!!D.ocup} /></li>)}{['instagram', 'tiktok'].map(fila)}</ul>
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
      ) : null}
    </div></>
  );
}
