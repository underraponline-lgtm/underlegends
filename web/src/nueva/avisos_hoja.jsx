// 🔔 LA VENTANA DE AVISOS (28/12/2026), como en el artifact: los filtros, «Por hacer» arriba, lo demás por día y los botones para
// contestar ahí mismo. Lo que guarda la campana es `B` (`window.BANDEJA`); las batallas libres salen de `libres.js`, la misma lista
// que el Lobby. Cada botón hace lo que ya hacía en su página: felicitar, responder, decir quién ganó, aceptar una dupla.
import { useEffect, useState } from 'react';
import { comentar } from '../comentarios.jsx';
import { ERR_LIBRE, libreAccion, pedirLibres, useLibres } from '../libres.js';
import { limpio, utc } from '../liga.js';
import { errExtra, extra } from './extras.js';
import { Cara, Escudo } from './piezas.jsx';
import { MientrasTanto } from './proximo.jsx';
import { VentanaInstalar, yaApp } from './ventanas_cuenta.jsx';

const W = typeof window !== 'undefined' ? window : {};
const DIA = 864e5;
const FIL = [['t', 'Todos'], ['h', 'Por hacer'], ['g', 'Tu gente'], ['l', 'La Liga']];
const GENTE = ['seguido', 'seguidor', 'aplauso', 'comentario', 'tuvideo', 'ref', 'crew', 'libre', 'busco', 'escrita'];
const pideDupla = (x) => /^dup:/.test(x.clave) && /piden/i.test(x.titulo) && !!x.cara;
// «se:fin:»: una fecha de tu liga por marcar en tu panel
const de = (x) => (pideDupla(x) || x.tipo === 'calificar' || /^se:fin:/.test(x.clave) ? 'h' : GENTE.includes(x.tipo) || /^dup:/.test(x.clave) ? 'g' : 'l');
/** De qué servidor es un aviso sin cara: el de un evento lleva el id del anuncio; el de una batalla de liga y «El Inicio de un
 * servidor», su sigla adelante. Si no se sabe, el dragón de la Liga */
const svDe = (x, liga) => {
  const ev = /^an:([0-9]{15,22})/.exec(x.clave), e = ev && (liga.d.calendario || []).find((c) => String(c.link || '').endsWith('/' + ev[1]));
  const s = e ? e.sv : (/\/(?:sv|servidor)\/([A-Za-z0-9]{2,6})(?:[/?#]|$)/.exec(x.url || '') || [])[1];
  return s && liga.logo(String(s).toUpperCase()) ? String(s).toUpperCase() : '';
};
const sinEmoji = (s) => String(s || '').replace(/^(\p{Extended_Pictographic}\uFE0F?\s*)+/u, '');
/** La publicación de un aviso de alguien que sigues (`sg:<id>`) o de un comentario (`cm:`/`cmr:<id>`) */
const pub = (x, re) => { const m = re.exec(x.clave); return m ? m[1] : ''; };

function Acciones({ x, liga, alHecho, abrir }) {
  const [abre, setAbre] = useState(false), [tx, setTx] = useState(''), [va, setVa] = useState(false), [msg, setMsg] = useState('');
  const A = W.APLAUSOS || {}, sg = pub(x, /^sg:([0-9a-f]{12})$/), cm = pub(x, /^cmr?:([0-9a-f]{12})$/);
  const n = x.cara ? limpio(liga.nombreDe(x.cara)) : '';
  const [ya, setYa] = useState(() => (sg && A.mios && A.mios[sg] ? 'Felicitaste a ' + (n || 'esa persona') : ''));
  const hecho = (t) => { setYa(t); setMsg(''); alHecho(x.clave); };
  if (ya) return <div className="av-a"><p><i aria-hidden="true" />{ya}</p></div>;
  if (sg && W.felicitar) return <div className="av-a"><button type="button" className="uno" onClick={() => { W.felicitar(sg); hecho('Felicitaste a ' + (n || 'esa persona')); }}>👏 Felicitar</button></div>;
  if (pideDupla(x)) {
    const di = async (que) => {
      setVa(true); setMsg('');
      const j = await extra({ dupla: que, k: x.cara });
      setVa(false);
      if (j && j.ok) hecho(que === 'si' ? 'Ya son dupla: pueden anotarse juntos' : 'Le dijiste que ahora no'); else setMsg(j && j.error === 'no_esta' ? 'Ese pedido ya no está.' : errExtra(j));
    };
    return <div className="av-a"><button type="button" className="uno" disabled={va} onClick={() => di('si')}>Ir juntos</button><button type="button" disabled={va} onClick={() => di('no')}>Ahora no</button>{msg ? <p role="alert">{msg}</p> : null}</div>;
  }
  // calificar el evento se hace en su página: el botón lleva ahí
  if (/^cal:/.test(x.clave) && x.url) return <div className="av-a"><button type="button" className="uno" onClick={() => abrir(x.url)}>Calificarlo</button></div>;
  if (!cm) return null;
  if (!abre) return <div className="av-a"><button type="button" className="uno" onClick={() => setAbre(true)}>Responder</button></div>;
  const manda = async (e) => {
    e.preventDefault();
    if (va || !tx.trim()) return;
    setVa(true); setMsg('');
    const r = await comentar({ id: cm }, tx.trim()).catch(() => null);
    setVa(false);
    if (r && r.ok) hecho('Respondiste: «' + tx.trim() + '»'); else setMsg((r && r.msg) || 'No se pudo. Prueba de nuevo.');
  };
  return (
    <div className="av-a"><form onSubmit={manda}><label className="ocu" htmlFor={'avr' + cm}>Tu respuesta</label>
      <input id={'avr' + cm} maxLength={140} autoComplete="off" placeholder="Tu respuesta" value={tx} autoFocus onChange={(e) => setTx(e.target.value)} />
      <button type="submit" className="uno" disabled={va || !tx.trim()}>Enviar</button></form>{msg ? <p role="alert">{msg}</p> : null}</div>
  );
}

/** Una batalla libre: el reto que viene o, pasada la hora, quién ganó */
function Libre({ x, yo, liga, abrir }) {
  const [va, setVa] = useState(false), [msg, setMsg] = useState('');
  const otro = x.a === yo ? x.b : x.a, n = limpio(liga.nombreDe(otro)), t = Number(utc(x.t)), paso = t <= liga.ahora;
  const di = async (gane) => {
    setVa(true); setMsg('');
    const j = await libreAccion('libre-resultado', { id: x.id, gane });
    setVa(false);
    if (!(j && j.ok)) setMsg((j && ERR_LIBRE[j.error]) || 'No se pudo guardar. Prueba de nuevo.');
  };
  return (
    <li><button type="button" className="fi" onClick={() => abrir('/freestyle-rap/r/' + encodeURIComponent(otro))}><Cara k={otro} t={54} />
      <span><b>{paso ? '¿Quién ganó, tú o ' + n + '?' : 'Vas contra ' + n}</b>{paso ? 'Tu reto amistoso de ' + liga.fechaLarga(new Date(t)) : 'Amistosa, ' + liga.dia(new Date(t)).replace(' · ', ', ')}</span></button>
      <div className="av-a">{paso ? <><button type="button" className="uno" disabled={va} onClick={() => di(true)}>Gané yo</button><button type="button" disabled={va} onClick={() => di(false)}>Ganó {n}</button></>
        : <button type="button" disabled={va} onClick={async () => { setVa(true); const j = await libreAccion('libre-cancelar', { id: x.id }); setVa(false); if (!(j && j.ok)) setMsg('No se pudo. Prueba de nuevo.'); }}>No puedo</button>}
        {msg ? <p role="alert">{msg}</p> : null}</div></li>
  );
}

export default function Avisos({ B, liga, dc, ir, cerrar, rutaDe }) {
  const [inst, setInst] = useState(false), [fil, setFil] = useState('t'), [leido, setLeido] = useState(false), [hechos, setHechos] = useState({});
  const LB = useLibres(dc);
  useEffect(() => { if (dc) pedirLibres(); }, [dc]);
  const abrir = (u) => { const r = rutaDe(u); cerrar(); if (r) ir(r); else W.open(String(u), '_blank', 'noopener'); };
  const libres = ((LB && LB.libres) || []).filter((x) => x.estado === 'pend' && !(utc(x.t) <= liga.ahora && x.mio));
  const mias = new Set(libres.map((x) => 'libre:' + x.id));
  const items = ((B && B.items) || []).filter((x) => !mias.has(x.clave)).slice(0, 40);
  const hacer = items.filter((x) => de(x) === 'h' && !hechos[x.clave] && liga.ahora - x.t < 3 * DIA), nH = libres.length + hacer.length;
  const ve = (x) => fil === 't' || (fil === 'h' ? hacer.includes(x) || !!hechos[x.clave] : (de(x) === 'h' ? 'g' : de(x)) === fil);
  const dias = [], hoy = liga.diaClave(liga.ahora), arriba = (x) => de(x) === 'h' && liga.ahora - x.t < 3 * DIA;
  // lo que te toca hacer va junto y primero, también después de contestarlo; lo demás, por día
  const hagan = items.filter((x) => arriba(x) && ve(x));
  items.filter((x) => ve(x) && !arriba(x)).forEach((x) => {
    const k = liga.diaClave(new Date(x.t)), viejo = liga.ahora - x.t > 7 * DIA, t = k === hoy ? 'Hoy' : viejo ? 'Antes' : k === liga.diaClave(new Date(liga.ahora - DIA)) ? 'Ayer' : 'El ' + liga.fechaLarga(new Date(x.t)).split(' ')[0];
    const g = dias.find((d) => d[0] === t); if (g) g[1].push(x); else dias.push([t, [x]]);
  });
  const listo = B && B.listo, vacio = !items.length && !libres.length;
  return (
    <div id="h-avi">
      {vacio ? null : (
        <div className="av-f" role="group" aria-label="Qué avisos ver">{FIL.map(([k, t]) => <button key={k} type="button" aria-pressed={fil === k} onClick={() => setFil(k)}>{t}{k === 'h' && nH ? <> <b>{nH}</b></> : null}</button>)}
          {!leido && items.some((x) => !x.visto) ? <button type="button" className="av-l" onClick={() => setLeido(true)}>Marcar todo como visto</button> : null}</div>
      )}
      {!listo ? <p className="gra" role="status">Cargando tus avisos</p> : vacio ? <p className="gra">Aquí te llega lo tuyo: quién te reta, cuándo te toca y qué ganaste. Por ahora no hay nada.</p> : null}
      {listo && vacio ? <MientrasTanto liga={liga} dc={dc} va={(r) => { cerrar(); ir(r); }} /> : null}
      {(hagan.length ? [['Para hacer', hagan]] : libres.length && (fil === 't' || fil === 'h') ? [['Para hacer', []]] : []).concat(dias).map(([t, L]) => (
        <div key={t}><h3>{t}</h3><ul>{t === 'Para hacer' && (fil === 't' || fil === 'h') ? libres.map((x) => <Libre key={x.id} x={x} yo={LB.yo} liga={liga} abrir={abrir} />) : null}{L.map((x) => (
          <li key={x.clave} className={hechos[x.clave] ? 'av-ok' : undefined}><button type="button" className="fi" onClick={() => abrir(x.url)}>
            {x.cara ? <Cara k={x.cara} t={54} /> : svDe(x, liga) ? <Escudo sv={svDe(x, liga)} t={54} /> : <img src="/ul-blanco.png" alt="" className="ul-b" loading="lazy" />}
            <span><b>{sinEmoji(x.titulo)}</b>{x.cuerpo || ''}</span>
            {!x.visto && !leido && !hechos[x.clave] ? <i className="nue">Nuevo</i> : null}
          </button><Acciones x={x} liga={liga} abrir={abrir} alHecho={(c) => setHechos((h) => Object.assign({}, h, { [c]: 1 }))} /></li>
        ))}</ul></div>
      ))}
      {listo && !vacio && !dias.length && !hagan.length && !(libres.length && (fil === 't' || fil === 'h')) ? <p className="gra">{fil === 'h' ? 'No te falta nada por hacer.' : 'Nada por aquí en estos días.'}</p> : null}
      {yaApp() ? null : <ul className="lb-in"><li><button type="button" className="fi" onClick={() => setInst(true)}><span className="lb-ic"><img src="/ul-blanco.png" alt="" /></span><span><b>Ten la Liga en tu pantalla</b>Con su ícono, en tu celular o tu computadora</span></button></li></ul>}
      <button type="button" className="lk" onClick={() => { cerrar(); ir('avisos'); }}>Elegir qué me avisan</button>
      <VentanaInstalar abierta={inst} alCerrar={() => setInst(false)} />
    </div>
  );
}
