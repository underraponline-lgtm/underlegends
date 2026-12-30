// 🎨 LOS TEMAS, DIBUJADOS (28/12/2026), con las clases del artifact (`.tm-*`): la muestra de cada uno, la ventana con los 27, la de uno
// solo (probarlo, comprarlo, ponerlo, devolverlo), la barra de «Estás probando», el pie y «Tu tema» en tu menú.
import { useEffect, useState } from 'react';
import { usarCss } from '../css.js';
import css from './temas.css?inline';
import { limpio, num, siglaDe } from '../liga.js';
import { useAjx } from './ajustes_nueva.js';
import { abrirTemas, errExtra, extra, ponerTema, probando, probarTema, temaPuesto, useExtras } from './extras.js';
import { Boton, Escudo } from './piezas.jsx';
import { PRECIO_TEMA, TEMAS, esDeLiga, varsTema } from './temas.js';
import { Ventana } from './ventana.jsx';
import { riega } from './mueve.js';

const W = typeof window !== 'undefined' ? window : {};
const IDS = [''].concat(Object.keys(TEMAS));
export const nomTema = (liga, id) => (!id ? 'Under Legends' : esDeLiga(id) ? TEMAS[id][6] : limpio(((liga.svs || {})[id] || {}).nombre || siglaDe(id)));
export const lugarTema = (id) => (id ? TEMAS[id][3] : 'La terraza');
export const miSv = (liga) => (W.MISV && W.MISV.sv) || (liga.yo && liga.yo.sv) || '';
export const esMio = (liga, E, id) => !id || id === miSv(liga) || !!(E && (E.temas || []).some((t) => t.id === id));
const Bola = ({ id, liga, t }) => (!id ? <img className="ul" src="/ul-blanco.png" alt="" /> : esDeLiga(id) ? null : <Escudo sv={id} t={t} />);

/** Una muestra. `alTocar`: por defecto abre su ventana */
export function Muestra({ liga, id, E, alTocar }) {
  usarCss('n-temas', css);
  const X = useAjx(), mio = esMio(liga, E, id), on = temaPuesto() === id && !(id === '' && X.m != null);
  return (
    <button type="button" className="tm-c" aria-pressed={on} style={varsTema(id, liga.d.r2, true)} onClick={alTocar || (() => abrirTemas(id || 'liga'))}>
      <span className="tm-im"><Bola id={id} t={44} /></span><b>{id && !esDeLiga(id) ? nomTema(liga, id) : id ? TEMAS[id][6] : 'La Liga'}</b>
      <small className={mio ? 'si' : undefined}>{on ? 'Puesto' : !id ? 'Gratis' : id === miSv(liga) ? 'Tu servidor, gratis' : mio ? 'Tuyo' : num(PRECIO_TEMA)}</small></button>
  );
}
export const mios = (liga, E) => IDS.filter((id) => esMio(liga, E, id));
const Mue = ({ liga, id }) => (
  <div className="tm-mu" style={varsTema(id, liga.d.r2, true)}><div className="tm-ca">{id && !esDeLiga(id) ? <Escudo sv={id} t={36} /> : <img src="/ul-blanco.png" alt="" />}<b>{nomTema(liga, id)}</b><i /></div>
    <strong className="gr">{lugarTema(id)}</strong><p><span className="uno">Me anoto</span><span className="dos">Ver la llave</span></p></div>
);

/** Las ventanas: escuchan `lg:temas` */
export default function VentanaTemas({ liga, dc, ir }) {
  usarCss('n-temas', css);
  const E = useExtras(dc);
  const [ver, setVer] = useState(null);
  const [msg, setMsg] = useState('');
  const [hecho, setHecho] = useState(false);
  const [va, setVa] = useState(false);
  useEffect(() => { const f = (e) => { setVer(e.detail || 'todos'); setMsg(''); setHecho(false); }; W.addEventListener('lg:temas', f); return () => W.removeEventListener('lg:temas', f); }, []);
  const cerrar = () => setVer(null), saldo = E && E.saldo != null ? E.saldo : null;
  if (!ver) return <Ventana abierta={false} alCerrar={cerrar} titulo="" />;
  if (ver === 'todos') {
    const g = (f) => IDS.filter(f).map((id) => <Muestra key={id || 'liga'} liga={liga} id={id} E={E} alTocar={() => { setVer(id || 'liga'); setMsg(''); setHecho(false); }} />);
    return (
      <Ventana abierta alCerrar={cerrar} k="n" titulo="Los temas" paso="todos" className="tm-v">
        <p>Cada servidor es un lugar: cambia el fondo, los colores, la textura y los botones de toda la página. Sólo lo ves tú.{saldo != null ? <> Tienes <b>{num(saldo)}</b> Puntos.</> : null}</p>
        <h3>Tuyos</h3><div className="tm-g">{g((id) => esMio(liga, E, id))}{miSv(liga) ? null : <button type="button" className="tm-c tm-el" onClick={() => { cerrar(); ir('ajustes/servidor'); }}><b>Elige tu servidor</b><small className="si">Su tema te sale gratis</small></button>}</div>
        <h3>Los servidores</h3><div className="tm-g">{g((id) => id && !esDeLiga(id) && !esMio(liga, E, id))}</div>
        {Object.keys(TEMAS).some((id) => esDeLiga(id) && !esMio(liga, E, id)) ? <><h3>De la Liga</h3><div className="tm-g">{g((id) => esDeLiga(id) && !esMio(liga, E, id))}</div></> : null}
      </Ventana>
    );
  }
  const id = ver === 'liga' ? '' : ver, mio = esMio(liga, E, id), on = temaPuesto() === id && !probando(), f = saldo == null ? null : saldo - PRECIO_TEMA, dev = E && (E.temas || []).some((t) => t.id === id && t.dev);
  const hace = (c, bien) => { setVa(true); setMsg(''); extra(c).then((j) => { setVa(false); if (j && j.ok) bien(); else setMsg(errExtra(j)); }); };
  const comprar = () => { if (!dc) { if (W.urlLogin) location.href = W.urlLogin(true); return; } hace({ tema: id }, () => { ponerTema(id); setHecho(true); }); };
  const devolver = () => hace({ devolver: id }, () => { if (temaPuesto() === id) ponerTema(''); setHecho(false); setMsg('Devuelto. Te volvieron ' + num(PRECIO_TEMA) + ' Puntos.'); });
  const otros = <button type="button" className="lk" onClick={() => setVer('todos')}>Ver los demás</button>;
  return (
    <Ventana abierta alCerrar={cerrar} k="n" titulo={hecho ? 'Ya es tuyo y está puesto' : nomTema(liga, id)} paso={ver + hecho} className="tm-v">
      <Mue liga={liga} id={id} />
      {hecho || (mio && dev) ? <p>{hecho && saldo != null ? 'Te quedan ' + num(saldo) + ' Puntos. ' : ''}Tienes 24 horas para devolverlo.</p>
        : mio ? <p>{on ? 'Lo tienes puesto en toda la página.' : id && id === miSv(liga) ? 'Es el servidor que representas, así que es tuyo gratis.' : id ? 'Ya es tuyo.' : 'Es el de siempre, para todos.'}</p>
          : <><p className="ft-to"><b>{num(PRECIO_TEMA)}</b>Puntos de Tienda, una sola vez</p><p>{f == null ? (dc ? '' : 'Al entrar arrancas con 5.000 Puntos.') : f < 0 ? 'Te faltan ' + num(-f) + '. Tienes ' + num(saldo) + '.' : 'Tienes ' + num(saldo) + ' y te quedarían ' + num(f) + '.'}</p></>}
      {msg ? <p role="alert">{msg}</p> : null}
      <p className="tm-bo">
        {hecho || on ? <Boton onClick={cerrar}>Listo</Boton> : mio ? <Boton onClick={() => { ponerTema(id); cerrar(); }}>Ponerlo</Boton>
          : f != null && f < 0 ? <Boton onClick={() => { cerrar(); ir('pase/misiones'); }}>Cómo juntar más</Boton> : <Boton onClick={comprar} disabled={va}>{dc ? 'Comprarlo' : 'Entrar para comprarlo'}</Boton>}
        {mio ? null : <button type="button" className="lk" onClick={() => { probarTema(id); cerrar(); }}>Probarlo en la página</button>}
        {mio && dev ? <button type="button" className="lk" onClick={devolver} disabled={va}>Devolverlo</button> : null}{otros}</p>
    </Ventana>
  );
}
/** «Estás probando…», pegada a la cabecera */
export function BarraTema({ liga }) {
  usarCss('n-temas', css);
  useAjx();
  const id = probando();
  if (!id) return null;
  return <div className="tm-ba" role="status"><span>Estás probando <b>{nomTema(liga, id)}</b></span><button type="button" onClick={() => abrirTemas(id)}>Comprarlo</button><button type="button" onClick={() => probarTema('')}>Quitarlo</button></div>;
}
/** De quién es la página, al principio del pie: el lugar de tu tema o, sin uno, Under Legends */
export function PieTema({ liga }) {
  useAjx();
  const id = temaPuesto(), sv = id && !esDeLiga(id);
  return (
    <div className="pi-m">{sv ? <Escudo sv={id} t={58} /> : <img src="/ul-blanco.png" alt="" width="58" height="58" loading="lazy" />}
      <p><b className="gr">{id ? lugarTema(id) : 'Under Legends'}</b><span>{!id ? 'Rap en español' : sv ? 'La casa de ' + nomTema(liga, id) : 'Tema ' + TEMAS[id][6]}</span></p></div>
  );
}
/** «Tu tema» de tu menú: el puesto y, de un toque, los que ya son tuyos */
export function TuTema({ liga, dc, cerrar }) {
  usarCss('n-temas', css);
  const X = useAjx(), E = useExtras(dc), id = temaPuesto(), gusto = !id && (X.m != null || X.v != null || X.f);
  return (
    <div id="ftyo"><h3 className="gr tm-h">Tu tema</h3>
      <button type="button" className="tm-a" style={varsTema(id, liga.d.r2, true)} onClick={() => { cerrar(); setTimeout(() => abrirTemas(), 0); }}><span><b className="gr">{gusto ? 'A tu gusto' : lugarTema(id)}</b><small>{gusto ? 'Lo armaste tú' : nomTema(liga, id)}</small></span><i>Cambiar</i></button>
      <div className="tm-m" role="group" aria-label="Los que ya son tuyos">{mios(liga, E).map((x) => (
        <button type="button" key={x || 'liga'} aria-pressed={!gusto && id === x} aria-label={nomTema(liga, x)} title={nomTema(liga, x)} onClick={(e) => riega(e, () => ponerTema(x))}>{x && !esDeLiga(x) ? <Escudo sv={x} t={40} /> : <i style={{ background: 'linear-gradient(135deg,' + (x ? TEMAS[x][0] : '#e41373') + ' 50%,' + (x ? TEMAS[x][1] : '#29b298') + ' 50%)' }} />}</button>))}
        <span>{miSv(liga) ? '' : 'Elige qué servidor representas y su tema te sale gratis.'}</span></div></div>
  );
}
