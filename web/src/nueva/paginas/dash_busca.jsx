// 🔎 BUSCAR EN TODO (Ctrl K), en el Dashboard nuevo: partes, ajustes, números, servidores, lo que espera respuesta y las personas. El dibujo es
// el `#sfb` del artifact. Lleva a la parte: aquí no se cambia nada. Cada quien encuentra sólo lo que puede abrir.
import { useEffect, useMemo, useRef, useState } from 'react';
import { limpio, siglaDe } from '../../liga.js';
import { INDICE } from './dash_indice.js';
import { PARTES } from './dash_partes.js';
import { Bt, nomSv } from './dash_nucleo.jsx';
import { usarCss } from '../../css.js';
import css from './dash_decidir.css?inline';
import { Ficha } from './dash_decidir_ficha.jsx';
import { usePerfiles } from '../../piezas.jsx';
import { todaLaGente } from './dash_decidir_gente.js';

const sin = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export default function Busca({ D, cerrar }) {
  usarCss('n-dash-decidir', css);
  const P = usePerfiles(), r = useRef(null), [q, setQ] = useState(''), [fic, setFic] = useState('');
  useEffect(() => {
    const d = r.current, a = document.activeElement;
    if (d && !d.open) d.showModal();
    return () => { if (a && a.focus) a.focus({ preventScroll: true }); };
  }, []);
  const todo = useMemo(() => {
    const L = [], a = (t, d, f) => L.push([t, d, f]), va = (x) => () => D.va(x);
    PARTES.filter((p) => D.hay[p[0]]).forEach(([k, t]) => a(t, 'Parte del Dashboard', va(k)));
    a('Mods', 'Corregir la página', va('mods'));
    INDICE.forEach(([t, d, ruta]) => { if (D.hay[ruta.split('/')[0]]) a(t, d, va(ruta)); });
    if (D.hay.ajustes) Object.keys(D.liga.svs || {}).forEach((s) => a(nomSv(D.liga, s), 'Servidor, ' + siglaDe(s), va('ajustes/servidores/' + s)));
    if (D.ve('decidir')) { const x = D.d.decidir || {}; (x.preguntas || []).filter((p) => !((x.respuestas || {})[p.id])).forEach((p) => a(limpio(String(p.que || p.t || 'Una decisión').split('\n')[0]), 'Decisión', va('decisiones/q' + p.id))); }
    todaLaGente(D.liga).forEach((g) => a(limpio(g.n), 'Su ficha', () => setFic(g.k)));
    return L;
  }, [D.d, D.liga, P]); // eslint-disable-line react-hooks/exhaustive-deps
  const s = sin(q).trim(), primeros = ['Decisiones', 'Cómo va el día', 'Sorteos', 'Votaciones', 'Transmitir y grabar', 'Dar Puntos, insignias o país', 'Mods', 'Reportes'];
  const L = (s ? todo.filter((x) => sin(x[0] + ' ' + x[1]).includes(s)).sort((x, y) => sin(y[0]).startsWith(s) - sin(x[0]).startsWith(s)) : primeros.map((t) => todo.find((x) => x[0] === t)).filter(Boolean)).slice(0, 8);
  // la ficha se abre aquí mismo; lo demás lleva a su parte
  const abre = (x) => { if (!x) return; if (x[1] !== 'Su ficha') cerrar(); x[2](); };
  const DF = Object.assign({}, D, { ir: (x) => { cerrar(); D.ir(x); } });
  return (
    <dialog ref={r} id="sfb" aria-label="Buscar en todo" onClose={cerrar} onClick={(e) => { if (e.target === r.current) r.current.close(); }}>
      <form onSubmit={(e) => { e.preventDefault(); abre(s ? L[0] : null); }}><label className="ocu" htmlFor="sfbi">Qué buscas</label>
        <input id="sfbi" type="search" value={q} onChange={(e) => { setQ(e.target.value); setFic(''); }} placeholder="¿Qué buscas?" autoComplete="off" enterKeyHint="go" autoFocus /><button type="button" onClick={() => r.current.close()}>Cerrar</button></form>
      {fic ? <div className="sfb-f"><Bt k="f" onClick={() => setFic('')}>Volver a buscar</Bt><Ficha D={DF} k={fic} busca={false} t="Su ficha" /></div> : <ul id="sfbl">{L.map((x, i) => <li key={x[0] + x[1] + i}><button type="button" onClick={() => abre(x)}><b>{x[0]}</b><span>{x[1]}</span></button></li>)}{L.length ? null : <li><p>Nada con ese nombre. Prueba con menos letras.</p></li>}</ul>}
    </dialog>
  );
}
