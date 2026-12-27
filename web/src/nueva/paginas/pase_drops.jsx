// Los Drops, en la página nueva (`#/pase/drops`): los que tienes para abrir, lo que hiciste hoy para ganar otro, qué tan
// seguido sale cada rareza y lo último que abriste.
//
// ⚠️ SE ABREN CON LA ANIMACIÓN DE HOY (`abrirConEscenario()` de web/src/drops.jsx, la pantalla completa a toques). Aquí
// no hay ninguna animación nueva.
// ⚠️ LAS PROBABILIDADES SALEN DEL SERVIDOR (`rarezas` de `/api/avisos/drops`): la página sólo saca el porcentaje de los
// pesos que llegan. Los nombres de las rarezas son los de la página nueva, en el mismo orden.
// Copiado en chico de `AbrirDrops`, `queEs()` y `filaDe()` de web/src/drops.jsx: dibujan con el CSS de hoy.
import { useRef, useState } from 'react';
import { COFRES, abrirConEscenario, pedirDrops, useDrops } from '../../drops.jsx';
import { Boton, Vacio } from '../piezas.jsx';
import { W, xp } from './pase_util.jsx';
import { RAREZAS, colorRz, entrar, pl } from './tienda_util.jsx';

/** Qué es cada cerrado: su tipo o, si no viene, lo que dice su origen */
function queEs(x) {
  const o = String(x.origen || '');
  let tipo = x.tipo, t = x.cofre;
  const m = /^cofre5:(\d+):/.exec(o);
  if (!tipo) tipo = /^star:/.test(o) ? 'star' : /^nido:/.test(o) ? 'nido' : m ? 'cofre' : 'drop';
  if (tipo === 'cofre' && (t == null || t === '')) t = m ? Number(m[1]) : 0;
  return Object.assign({}, x, { tipo, cofre: t });
}
const nombreDe = (x) => (x.tipo === 'star' ? 'Star Dragon' : x.tipo === 'nido' ? 'Nido' : x.tipo === 'cofre' ? x.nombre || COFRES[x.cofre] || 'Cofre' : 'Drop');
const deDonde = (x) => {
  const o = String(x.origen || '');
  return /pase/.test(o) ? 'Del Pase' : /^treg|^tdia/.test(o) ? 'De la Tienda' : /merito/.test(o) ? 'Lo ganaste compitiendo' : /dia/.test(o) ? 'De tu día' : /redes/.test(o) ? 'Por seguir las redes' : 'Para abrir';
};

export function Drops({ dc, ir }) {
  const D = useDrops(dc);
  const caja = useRef(null);
  const hechos = useRef(new Set());
  const abierto = useRef(false);
  const [, setN] = useState(0);
  const [msg, setMsg] = useState('');
  if (!dc) return <section className="pz-dr"><div className="td-an"><Vacio titulo="Tus Drops" texto="Son cofres sorpresa: se ganan entrando, compitiendo y subiendo en el Pase. Entra con tu cuenta para ver los tuyos." boton={{ texto: 'Entrar', onClick: entrar, tono: 'v' }} /></div></section>;
  if (!D) return <section className="pz-dr"><div className="td-an"><p className="td-gr pz-es" role="status">Cargando tus Drops…</p></div></section>;
  const cerrados = (D.cerrados || []).filter((x) => x && !hechos.current.has(x.id)).map(queEs);
  const traba = (x) => D.miembro === false && /merito/.test(String((x && x.origen) || ''));
  const abrir = (i) => {
    if (traba(cerrados[i])) { setMsg('Ése lo ganaste compitiendo: se abre cuando verifiques tu cuenta. Queda guardado.'); return; }
    if (abierto.current) return;
    abierto.current = true; setMsg('');
    const x = cerrados[i];
    const pide = (id) => (W.conCuenta ? W.conCuenta('/api/avisos/drop-abrir', { id }) : Promise.resolve(null)).then((j) => { if (j && j.ok) hechos.current.add(id); return j; });
    abrirConEscenario(caja.current, x, pide, () => { abierto.current = false; setN((n) => n + 1); pedirDrops(); })
      .catch(() => { abierto.current = false; setMsg('No se pudo cargar: prueba de nuevo.'); });
  };
  const rz = D.rarezas || [];
  const tot = rz.reduce((s, x) => s + x[1], 0) || 1;
  const dia = D.dia || {};
  const marcas = dia.drops || [];
  return (
    <section className="pz-dr" ref={caja} aria-labelledby="pz-d1"><div className="td-an">
      <div className="pz-dh"><h1 className="td-gr" id="pz-d1">Drops</h1><p>Cofres sorpresa de la Liga. Se abren a toques, y lo que traen es tuyo.</p></div>
      <div className="pz-dg">
        <div>
          <h2 className="td-gr">{cerrados.length ? 'Tienes ' + pl(cerrados.length, 'para abrir', 'para abrir') : 'No tienes ninguno para abrir'}</h2>
          {cerrados.length ? (
            <ul className="pz-dl">{cerrados.map((x, i) => (
              <li key={x.id}><div><b className="td-gr">{nombreDe(x)}</b><small>{deDonde(x)}</small></div><Boton tono="v" chico onClick={() => abrir(i)}>Abrir</Boton></li>))}</ul>
          ) : <p>{marcas.length ? 'Sigue lo de hoy: hay un Drop en el paso ' + marcas.join(', ').replace(/, (\d+)$/, ' y $1') + '.' : 'Entra mañana: hay uno cada día.'}</p>}
          {msg ? <p className="pz-mal" role="alert">{msg}{cerrados.some(traba) ? <> <button type="button" className="td-lk" onClick={() => ir('cuenta/verificar')}>Verificarme</button></> : null}</p> : null}
          {(D.abiertos || []).length ? (
            <><h3 className="td-gr">Lo último que abriste</h3>
              <ul className="pz-du">{D.abiertos.slice(0, 6).map((x) => (
                <li key={x.id} style={{ '--c': colorRz(x.rareza) }}><i aria-hidden="true" /><span>{x.titulo ? 'Título «' + x.titulo + '»' : '+' + xp(x.puntos) + ' Puntos'}</span><small>{RAREZAS[x.rareza] || ''}</small></li>))}</ul></>
          ) : null}
        </div>
        <div>
          {dia.de ? (
            <><h2 className="td-gr">Hoy, {dia.pasos} de {dia.de}</h2>
              <ul className="pz-dy">{Object.keys(D.que || {}).map((k) => { const si = (dia.hechos || []).indexOf(k) >= 0; return <li key={k} className={si ? 'pz-ya' : ''}><i aria-hidden="true">{si ? '✓' : ''}</i>{D.que[k]}<span className="td-ocu">{si ? ', hecho' : ''}</span></li>; })}</ul></>
          ) : null}
          {rz.length ? (
            <><h3 className="td-gr">Qué tan seguido sale cada rareza</h3>
              <ol className="pz-rz">{rz.map((x, i) => <li key={x[0]} style={{ '--c': colorRz(i) }}><i aria-hidden="true" /><b>{RAREZAS[i] || x[0]}</b><span>{(Math.round((1000 * x[1]) / tot) / 10).toLocaleString('es')} %</span></li>)}</ol>
              {D.garantia ? <p>Cada {D.garantia} Drops sin {rz.length > 1 ? 'un ' + (RAREZAS[rz.length - 1] || '') : 'el mejor'}, el siguiente lo es seguro. Llevas <b>{D.sin}</b>.</p> : null}
              <p>Por los Drops no salen lo de Premium ni las piezas numeradas, de Navidad, ganadas compitiendo o de países y servidores que no son los tuyos.</p></>
          ) : null}
          {D.semana ? <p>Esta semana llevas <b>{xp(D.semana.cobrado)}</b> de {xp(D.semana.de)} Puntos completos. Lo que pase de ahí vale la mitad, y se renueva el lunes.</p> : null}
        </div>
      </div>
    </div></section>
  );
}
