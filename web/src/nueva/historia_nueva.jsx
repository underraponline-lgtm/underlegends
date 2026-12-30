// «Tu historia», desde el Lobby y desde tu perfil: qué de lo tuyo se puede contar (tu último título, tu mejor noche, a quien
// cazaste, tu tarjeta) y la ventana para subirla. Se baja recién al tocar el «+».
import { useMemo } from 'react';
import { usarCss } from '../css.js';
import css from './paginas/perfiles.css?inline';
import { limpio } from '../liga.js';
import { usePerfiles } from '../piezas.jsx';
import { datosV10, sinB } from '../perfil_datos.js';
import { NuevaHistoria } from './mi_historia.jsx';
import { Tj, nomEvento } from './paginas/perfiles_util.jsx';

/** El dibujo de cada una: tu tarjeta, o la tuya y la de tu rival */
export function arteDe(liga, k, q, r) {
  if (q === 'foto') return null;
  const u = q === 'cruce' && r ? liga.cartaUrl(r, 'temporada', true) : '', mia = <Tj liga={liga} k={k} carta="temporada" />;
  return u ? <span className="pf-zduo">{mia}<img src={u} alt={'Tarjeta de ' + limpio(liga.nombreDe(r))} /></span> : mia;
}

/** Lo tuyo que se puede contar, `[{q, et, sv, r, x}]` */
export function loTuyo(liga, f, p, D) {
  const T = D.evs.filter((e) => e.pu === 'Campeón').sort((a, b) => b.t - a.t), N = [...T].sort((a, b) => (b.gente || 0) - (a.gente || 0))[0], out = [];
  const cz = ((p && p.mu) || []).find((it) => it && it.tipo === 'caza' && it.a), rv = cz ? liga.quien(cz.a) : null;
  if (T[0]) out.push({ q: 'titulo', et: 'Tu último título', sv: T[0].sv, r: '', x: ('Gané ' + nomEvento(liga, T[0])).slice(0, 60) });
  if (N && N.gente) out.push({ q: 'noche', et: 'Tu mejor noche', sv: N.sv, r: '', x: ('Gané ' + nomEvento(liga, N) + ', entre ' + N.gente).slice(0, 60) });
  if (rv && rv.k) out.push({ q: 'cruce', et: 'Tu cruce con ' + sinB(liga.aka(cz.a)), sv: f.sv || '', r: rv.k, x: ('Le gané a ' + sinB(liga.aka(cz.a))).slice(0, 60) });
  const pos = Number(f.pos) || 0;
  out.push({ q: 'carta', et: 'Tu tarjeta', sv: '', r: '', x: pos ? 'Voy ' + pos + ' en la Temporada' : 'Mira mi tarjeta' });
  return out;
}

/** La ventana del Lobby. Quien no tiene fila en la tabla puede subir una foto igual */
export default function SubirHistoria({ liga, k, alCerrar, alSubir }) {
  usarCss('n-perfiles', css);
  const P = usePerfiles(), f = liga.T[k] || (P && P.p && P.p[k] && P.p[k].f) || null, p = (P && P.p && P.p[k]) || null, E = P && P.e;
  const O = useMemo(() => { try { return f ? loTuyo(liga, f, p, datosV10(liga, k, f, p, E)) : []; } catch (e) { return []; } }, [liga, k, f, p, E]);
  // hasta que llega el perfil no se sabe qué hay para contar: la ventana elige lo primero al abrir
  if (!P) return null;
  return <NuevaHistoria liga={liga} O={O} arte={(q, r) => arteDe(liga, k, q, r)} alCerrar={alCerrar} alSubir={alSubir} />;
}
