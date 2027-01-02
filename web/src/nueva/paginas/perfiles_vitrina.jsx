// La vitrina (dibujo final; Dlx, 25/12/2026: «¿no lo puedes hacer de una mejor manera? Más interactiva»): una copa de verdad en 3D
// que se gira, al costado cómo la ganó ronda por ronda, y abajo todas en su repisa. Si el teléfono no puede con el 3D (o no bajó),
// queda la copa dibujada. Se baja sólo al abrirla (`perfiles_rapero.jsx`).
import { useEffect, useMemo, useRef, useState } from 'react';
import { usarCss } from '../../css.js';
import { limpio, siglaDe } from '../../liga.js';
import { escenaCel } from '../../fondos.js';
import { tres } from '../tres.js';
import { Copa, fechaL, grande, nomEvento, tuSu } from './perfiles_util.jsx';
import { Camino } from './perfiles_abajo.jsx';
import { copa3D } from './copa3d.js';
import css from './perfiles_vitrina.css?inline';
import { quieto } from '../../anima.js';

// sin movimiento, por el teléfono o por «Menos movimiento» de Ajustes
const LLAVE = 'ul:copa';
const alFrente = () => { try { return Number(localStorage.getItem(LLAVE)) || 0; } catch (e) { return 0; } };

export default function Vitrina({ liga, D, nombre, esYo, ir }) {
  usarCss('n-perfiles-vitrina', css);
  const [orden, setOrden] = useState('g');
  // las que se ganaron en eventos que no suman van aparte: así «Títulos» dice lo mismo que el perfil
  const R = useMemo(() => [['Campeón', 'o', 'Títulos'], ['Subcampeón', 'p', 'Finales'], ['Campeón', 'o', 'En eventos que no suman', true]].map(([k, m, n, no]) => ({ n, m, L: D.evs.filter((x) => x.pu === k && !!x.no === !!no)
    .sort((a, b) => (orden === 'g' ? (b.gente || 0) - (a.gente || 0) : 0) || (b.t || 0) - (a.t || 0)) })).filter((r) => r.L.length), [D, orden]);
  const [sel, setSel] = useState(() => { const f = esYo ? alFrente() : 0, T = R.flatMap((r) => r.L); return (T.find((x) => x.n === f) || T[0] || {}).n; });
  const [frente, setFrente] = useState(() => (esYo ? alFrente() : 0));
  const e = D.evs.find((x) => x.n === sel), m = e && e.pu === 'Campeón' ? 'o' : 'p';
  const caja = useRef(null), motor = useRef(null), [con3D, setCon3D] = useState(false);
  useEffect(() => {
    let vivo = true;
    tres().then(() => (document.fonts && document.fonts.load ? document.fonts.load('900 60px Archivo') : null)).then(() => {
      if (!vivo || !caja.current) return;
      motor.current = copa3D(caja.current, { quieto: quieto(), alPerderse: () => { motor.current = null; if (vivo) setCon3D(false); } });
      setCon3D(true);
    }).catch(() => { motor.current = null; });
    return () => { vivo = false; if (motor.current) motor.current.fin(); motor.current = null; };
  }, []);
  useEffect(() => {
    if (!con3D || !motor.current || !e) return;
    const nom = nomEvento(liga, e), lo = liga.logo(e.sv);
    // `?3d`: aparte de la copia que el navegador guardó para mostrarla suelta, que no sirve para el 3D
    motor.current.pon({ t: grande(e.gente), m, nombre: limpio(nombre).toUpperCase(), linea: nom + ', ' + fechaL(e.t), logo: lo ? lo + (lo.includes('?') ? '&' : '?') + '3d' : '', sigla: siglaDe(e.sv) || e.sv });
  }, [con3D, sel]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!e) return null;
  const es = escenaCel(e.sv), nom = nomEvento(liga, e);
  const elige = (n) => {
    setSel(n);
    // en el celular la copa está arriba de la repisa: que se vea la que tocó
    const c = caja.current, h = c && c.closest('dialog');
    if (h && window.innerWidth <= 740) h.scrollTo({ top: 0, behavior: quieto() ? 'auto' : 'smooth' });
  };
  return (
    <div className="pf-vt">
      <div className="pf-vt-t"><h3 className="pf-gr">{tuSu(esYo, 'Tu vitrina', 'Su vitrina')}</h3>
        <div role="group" aria-label="Orden">{[['g', 'Las más grandes'], ['n', 'Las más nuevas']].map(([k, t]) => <button key={k} type="button" aria-pressed={orden === k} onClick={() => setOrden(k)}>{t}</button>)}</div></div>
      <div className="pf-vt-a">
        <div className={'pf-vt-e' + (con3D ? ' v3' : '')} ref={caja} tabIndex={0} role="img" aria-label={'Copa de ' + nom + '. Arrastra o usa las flechas para girarla'} style={es ? { '--f': 'url("' + es + '")' } : undefined}
          onKeyDown={(x) => { if (/^Arrow(Left|Right)$/.test(x.key) && motor.current) { x.preventDefault(); motor.current.gira(x.key === 'ArrowLeft' ? -1 : 1); } }}>
          <div className="pf-vt-s"><Copa m={m} t={3} /></div><p><b>{nom}</b><span>Gírala con el dedo o el mouse</span></p></div>
        <div className="pf-vt-c" aria-live="polite" key={sel}><Camino liga={liga} e={e} x={D.porEv[e.n]} esYo={esYo} ir={ir} />
          {esYo ? <p className="pf-vt-f">{frente === e.n ? 'Es la primera que sale en tu vitrina.' : <button type="button" className="pf-lk" onClick={() => { try { localStorage.setItem(LLAVE, String(e.n)); } catch (x) { /* sin guardar */ } setFrente(e.n); }}>Ponerla al frente</button>}</p> : null}</div>
      </div>
      {R.map((r) => (
        <div className="pf-vt-r" key={r.n}><h4 className="pf-gr">{r.n} <b>{r.L.length}</b></h4>
          <div className="pf-vt-l">{r.L.map((x) => { const nx = nomEvento(liga, x); return (
            <button key={x.n} type="button" aria-pressed={x.n === sel} aria-label={[nx, fechaL(x.t), x.gente ? x.gente + ' raperos' : ''].filter(Boolean).join(', ')} onClick={() => elige(x.n)}><Copa m={r.m} t={grande(x.gente)} /><span>{nx}</span></button>); })}</div></div>
      ))}
      <p className="pf-vt-n">Cuanta más gente había, más grande la copa.</p>
    </div>
  );
}
