// 🎭 «TUS ESTILOS DE JUEGO» (`ab7()` del dibujo final): los tres lugares a la izquierda y los 18 estilos a la derecha. Lo que guarda es lo de
// siempre (`juego-elige`, `juegoElige()` de bot/avisos.js), con los eventos que abren cada lugar. Como cada lugar se cambia una vez por
// temporada, tocar un estilo lo muestra puesto y se guarda recién con el botón: no hay cambio por un toque de más.
import { useEffect, useState } from 'react';
import { usarCss } from '../../css.js';
import CAT from '../../estilos_juego.json';
import REG from '../../juegos_reglas.json';
import { pasePost } from '../../pase.js';
import { Hoja, escena } from '../piezas.jsx';
import { usarCssAnotar } from './eventos_anotar.jsx';
import css from './estilos_ventana.css?inline';

const FO = { ATAQUE: 'M50 4 L96 50 L50 96 L4 50 Z', FOCO: 'M50 5 A45 45 0 1 1 49.9 5 Z', CABEZA: 'M14 6 L86 6 L86 34 Q86 60 50 97 Q14 60 14 34 Z' }, CO = { ATAQUE: '#ff5f9e', FOCO: '#4fd8bd', CABEZA: '#ffd84d' }, NO = [['ATAQUE', 'Ataque'], ['FOCO', 'Música'], ['CABEZA', 'Cabeza']];
const E = Object.fromEntries(CAT.estilos.map(([k, n, f, d, ic]) => [k, { k, n, f, d, ic }])), UM = Array.isArray(REG.lugar_ev) && REG.lugar_ev.length === 3 ? REG.lugar_ev : [10, 20, 40];
const ERR = { ya: 'Ese lugar ya se cambió esta temporada. El próximo cambio llega con la que viene.', sin_verificar: 'Para elegirlos tienes que estar verificado.', cerrado: 'Ese lugar todavía está cerrado: se abre con más eventos.', repetido: 'Ese ya está en otro de tus lugares.' };
const Ico = ({ k }) => { const e = E[k]; return <svg className="e7i" viewBox="0 0 100 100" aria-hidden="true"><path d={FO[e.f]} fill={CO[e.f]} /><image href={e.ic} x="24" y={e.f === 'CABEZA' ? 18 : 24} width="52" height="52" style={{ filter: 'brightness(0)' }} /></svg>; };

const umDe = (d) => (d && Array.isArray(d.um) && d.um.length === 3 ? d.um : UM);

/** Lo que dice la fila de Ajustes: los que llevas y lo que falta para el que sigue */
const dichoEstilos = (d) => {
  const L = ((d && d.elegidos) || []).filter((x) => E[x]).map((x) => E[x].n), a = d && typeof d.abre === 'number' ? d.abre : -1;
  return L.length ? L.join(L.length === 2 ? ' y ' : ', ').replace(/, ([^,]+)$/, ' y $1') + (a >= 0 && a < 3 ? '. El ' + ['primero', 'segundo', 'tercero'][a] + ' se abre a los ' + umDe(d)[a] + ' eventos' : '') : 'Hasta tres. Salen al costado de tu tarjeta';
};

/** La fila de Ajustes: dice los que llevas y abre la ventana */
export function FilaEstilos({ liga }) {
  const [abre, setAbre] = useState(false), [d, setD] = useState(null);
  useEffect(() => { let vivo = true; pasePost('juego-mio', {}).then((r) => { if (vivo && r && r._ok) setD(r); }); return () => { vivo = false; }; }, []);
  return <><button type="button" className="zro" onClick={() => setAbre(true)}><b>Tus estilos de juego</b><small>{dichoEstilos(d)}</small></button><VentanaEstilos liga={liga} abierta={abre} alCerrar={() => setAbre(false)} alSaber={setD} /></>;
}

function VentanaEstilos({ abierta, alCerrar, liga, alSaber }) {
  usarCssAnotar(); usarCss('n-estilos-ventana', css);
  const [d, setD] = useState(undefined), [lu, setLu] = useState(0), [pr, setPr] = useState(''), [oc, setOc] = useState(false), [msg, setMsg] = useState('');
  const pon = (r) => { const x = r && r._ok ? r : null; setD(x); if (x && alSaber) alSaber(x); };
  useEffect(() => { if (abierta) { setLu(0); setPr(''); setMsg(''); pasePost('juego-mio', {}).then(pon); } }, [abierta]); // eslint-disable-line react-hooks/exhaustive-deps
  const um = umDe(d), exp = Number(d && d.exp) || 0, abre = !d ? 0 : d.dueno ? 3 : typeof d.abre === 'number' ? d.abre : um.filter((u) => exp >= u).length;
  const el = [0, 1, 2].map((i) => { const x = d && (d.elegidos || [])[i]; return E[x] ? x : ''; }), puede = d && Array.isArray(d.puedeL) ? d.puedeL : [true, true, true], on = pr || el[lu], enOtro = pr && el.some((x, i) => x === pr && i !== lu);
  const toca = (k) => { setMsg(''); setPr(k === el[lu] ? '' : k); };
  const guarda = async () => {
    if (!pr) { alCerrar(); return; }
    setOc(true); setMsg('');
    const r = await pasePost('juego-elige', { juego: pr, lugar: lu + 1 }); setOc(false);
    if (r && r._ok) { pon(r); setPr(''); setMsg('Listo. ' + E[pr].n + ' sale en tus tarjetas en la próxima actualización.'); } else setMsg(ERR[r && r.error] || 'No se pudo guardar. Prueba de nuevo en un rato.');
  };
  const falta = (i) => { const n = Math.max(0, um[i] - exp); return n ? (n === 1 ? 'Te falta 1 evento' : 'Te faltan ' + n + ' eventos') : 'Cerrado'; };
  const dice = msg || (d === null ? 'No pude traer tus estilos. Prueba en un rato.' : !d ? 'Trayendo tus estilos' : !abre ? 'El primero se abre a los ' + um[0] + ' eventos. ' + falta(0) + '.' : enOtro ? ERR.repetido : pr && !puede[lu] ? ERR.ya : on ? E[on].d.replace(/\.?$/, '.') : 'Toca uno para ponerlo en ese lugar.');
  const cierra = () => { setPr(''); alCerrar(); };
  return (
    <Hoja abierta={abierta} alCerrar={cierra} fondo="papel" className="ev-ax e7w" etiqueta="Tus estilos de juego">
      <div className="ev-ax-g j">
        <div className="ev-ax-l" style={{ backgroundImage: 'url(' + escena(liga, 'muro') + ')' }}><div className="e7l">{[0, 1, 2].map((i) => { const k = i === lu && pr ? pr : el[i], ab = i < abre; return (
          <button key={i} type="button" aria-pressed={i === lu && ab} disabled={!ab || oc} onClick={() => { setLu(i); setPr(''); setMsg(''); }}>{k ? <Ico k={k} /> : <i>{um[i]}</i>}<b>{k ? E[k].n : ab ? 'Elige uno' : d ? falta(i) : 'Lugar ' + (i + 1)}</b></button>); })}</div></div>
        <div className="ev-ax-r"><h3 className="gr">¿Cómo rapeas?</h3><p className="ev-ax-x e7p" role="status">{dice}</p>
          {NO.map(([f, t]) => <div key={f} className="e7f"><p className="le">{t}</p><div className="e7g">{CAT.estilos.filter((e) => e[2] === f).map((e) => (
            <button key={e[0]} type="button" aria-pressed={pr ? e[0] === pr || (el.includes(e[0]) && e[0] !== el[lu]) : el.includes(e[0])} disabled={!abre || oc} onClick={() => toca(e[0])}><Ico k={e[0]} /><span>{e[1]}</span></button>))}</div></div>)}
          <p className="ev-ax-x">Salen al costado de tu tarjeta. Cada lugar se cambia una vez por temporada.</p>
          <button type="button" className="ev-ax-b e7b" disabled={oc || (!!pr && (enOtro || !puede[lu]))} onClick={guarda}>{oc ? 'Guardando' : pr ? 'Poner ' + E[pr].n : 'Listo'}</button></div>
      </div>
    </Hoja>
  );
}
