// 🤝 BUSCAR DUPLA (28/12/2026), con las piezas del artifact (`.cm-du`): te ven los que también buscan (`/api/gustos/duplas`), se lo
// pides a uno y si acepta quedan juntos (`/api/extras`, bot/extras.js). La lista es pública y se cae sola a los 30 días.
import { useCallback, useEffect, useState } from 'react';
import { limpio, siglaDe, utc } from '../../liga.js';
import { errExtra, extra, useExtras } from '../extras.js';
import { Bandera, Boton, Cara } from '../piezas.jsx';
import { entrar } from './comunidad_util.jsx';
import { useGustos } from './cuenta_gustos.jsx';

const HORA = { tar: 'Por la tarde', noc: 'De noche', mad: 'De madrugada', dep: 'A cualquier hora' };
const ERR = { no_esta: 'Ya no está en la lista.', no_recibe: 'No se lo puedes pedir a esa persona.', ya_dupla: 'Ya tienes dupla. Suéltala para buscar otra.' };

export function useDupla(dc) {
  const E = useExtras(dc), [G, pon] = useGustos(dc), [L, setL] = useState([]), [m, setM] = useState('');
  const trae = useCallback(() => fetch('/api/gustos/duplas').then((r) => (r.ok ? r.json() : null)).then((j) => { if (j && Array.isArray(j.duplas)) setL(j.duplas); }).catch(() => {}), []);
  useEffect(() => { trae(); }, [trae]);
  const D = (E && E.dupla) || { con: '', pedi: [], piden: [] };
  const hace = (que, k) => { setM(''); return extra({ dupla: que, k }).then((j) => { if (!j || !j.ok) setM(ERR[j && j.error] || errExtra(j)); else trae(); return !!(j && j.ok); }); };
  const zona = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; } };
  const busca = (si) => { setM(''); return pon({ c: 'dupla', v: si, tz: zona() }).then((e) => { setM(e || ''); if (!e) trae(); return !e; }); };
  return { D, L, m, setM, hace, busca, enLista: !!(G && G.g && G.g.dupla) && !D.con, listo: !dc || !!E };
}

export function BuscanDupla({ liga, dc, U, P, ir }) {
  const yo = (dc && dc.clave) || '', d = liga.d.div || {}, L = U.L.filter((x) => x.k !== yo && liga.quienK(x.k)), ped = U.D.piden.filter((k) => liga.quienK(k));
  if (!L.length && !ped.length) return null;
  const donde = (k) => { let r = ''; (d.d || []).forEach((gs, i) => (gs || []).forEach((g) => (g || []).forEach((x) => { const q = liga.quien(x[0]); if (q && q.k === k) r = (d.n || [])[i] || ''; }))); return r; };
  const ult = (k) => { const p = P && P.p && P.p[k], T = p ? (p.ev || []).map((e) => (P.e && P.e[e[0]] ? P.e[e[0]][2] : '')).filter(Boolean).sort() : [], t = T[T.length - 1];
    if (!t) return ''; const n = Math.round((liga.ahora - utc(t).getTime()) / 864e5); return ' Su último evento fue ' + (n < 1 ? 'hoy' : n < 2 ? 'ayer' : 'hace ' + n + ' días') + '.'; };
  const pide = (k) => { if (!dc) { entrar(); return; } if (!yo) { U.setM('Primero verifícate: así sale tu nombre.'); return; } U.hace(U.D.pedi.includes(k) ? 'quita' : 'pide', k); };
  const fila = (k, h, me) => { const f = liga.quienK(k), si = U.D.pedi.includes(k), dv = donde(k); return (
    <li key={k}><Cara className="cm-q" k={k} n={limpio(f.n)} t={0} /><div><h3 className="gr"><button type="button" onClick={() => ir('r/' + encodeURIComponent(k))}>{limpio(f.n)}</button></h3><p><Bandera cc={f.cc} />{[dv, f.sv ? 'en ' + siglaDe(f.sv) : ''].filter(Boolean).join(', ')}</p></div>
      <p>{me ? 'Quiere ir contigo a los eventos por parejas.' : (HORA[h] || HORA.dep) + '.' + ult(k)}</p>
      {me ? <div className="cm-dub"><Boton chico className="n" onClick={() => U.hace('si', k)}>Ir juntos</Boton><button type="button" className="lk" onClick={() => U.hace('no', k)}>Ahora no</button></div>
        : <Boton tono={si ? 'v' : 'm'} chico className={'n' + (si ? ' hecho' : '')} aria-pressed={si} onClick={() => pide(k)} disabled={!!U.D.con}>{si ? 'Se lo pediste' : 'Ir juntos'}</Boton>}</li>); };
  return (
    <section className="cm-b" aria-labelledby="cmr6"><div className="an">
      <div className="cm-t"><h2 className="gr" id="cmr6">{ped.length ? 'Te piden ir en dupla' : 'Buscan dupla'}</h2><p role="status">{U.m || (ped.length ? 'Si aceptas, van juntos.' : 'Toca a uno y se lo pedimos. Si acepta, van juntos.')}</p></div>
      <ul className="cm-du" id="cmdu">{ped.map((k) => fila(k, '', true))}{L.filter((x) => !ped.includes(x.k)).slice(0, 12).map((x) => fila(x.k, x.h))}</ul>
    </div></section>
  );
}
