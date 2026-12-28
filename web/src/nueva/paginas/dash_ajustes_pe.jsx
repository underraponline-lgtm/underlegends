// 🎛️ AJUSTES, PERMISOS (`permisos()` del artifact): qué puede hacer cada rol y quién lo tiene. Sólo del dueño, como en el servidor
// (`dueno/permisos` y `dueno/rol`). «Persona por persona» cambia uno para una sola persona, encima de su rol (`permisos_persona`).
import { useEffect, useState } from 'react';
import { hace, nombreRol } from '../../dashboard.jsx';
import { limpio, siglaDe } from '../../liga.js';
import { Buscador } from './dash_gente_piezas.jsx';
import { Nada, juntas, may, normN } from './dash_ajustes_nucleo.jsx';
import { Bt, Caja, Ini, cls, pide, porque, useDosToques } from './dash_nucleo.jsx';

const TXT = { panel: 'Entrar al Dashboard', ajustes: 'Cambiar los ajustes', ciclo: 'Pedir una revisión a mano', reportes: 'Corregir llaves', reportes_cerrar: 'Cerrar reportes y pedidos', decidir: 'Contestar «¿Quién es quién?»', videos: 'Revisar videos', fondos: 'Aprobar fondos, fotos y logos', roles: 'Dar y sacar roles' };
const COL = [['admin', 'Admin'], ['moderador', 'Mod'], ['asistente', 'Asist.']], ALTOS = COL.map((x) => x[0]);
const ROLES = [['admin', 'Admin'], ['moderador', 'Moderador de la página'], ['asistente', 'Asistente'], ['socio', 'Socio'], ['staff', 'Staff'], ['organizador', 'Organizador'], ['jurado', 'Jurado'], ['host', 'Host'], ['competidor', 'Competidor']];
const igual = (a, b) => JSON.stringify([...(a || [])].sort()) === JSON.stringify([...(b || [])].sort());

function Tabla({ D }) {
  const P = D.d.permisos_roles, [t, setT] = useState((P && P.tabla) || {}), [oc, setOc] = useState(false), [msg, setMsg] = useState(''), [seg, dos] = useDosToques();
  useEffect(() => { setT((P && P.tabla) || {}); }, [P]);
  if (!P || !P.tabla) return <Caja t="Quién puede qué"><p>La tabla todavía no llegó. Prueba en un rato.</p></Caja>;
  const tiene = (k, r) => (t[k] || []).includes(r), ed = P.editables || [], cambios = Object.fromEntries(ed.filter((k) => !igual(t[k], P.tabla[k])).map((k) => [k, t[k] || []])), hay = Object.keys(cambios).length, otra = ed.some((k) => !igual(P.tabla[k], (P.siempre || {})[k])), sin = COL.filter(([r]) => !tiene('panel', r)).map((x) => x[1].replace('Asist.', 'Asistente'));
  const manda = async (c, ok) => { setOc(true); setMsg(''); const j = await pide('dueno/permisos', c); setOc(false); if (j.ok && j.permisos) { D.cambiarD({ permisos_roles: j.permisos }); setMsg(ok); } else setMsg(porque(j)); };
  return (
    <Caja t="Quién puede qué"><p>Toca un cuadro para darlo o quitarlo. Tú puedes todo. Un dueño sólo corrige y oculta en su servidor.</p>
      <div className="sf-tw"><table className="sf-tb"><thead><tr><th><span className="ocu">Permiso</span></th>{COL.map(([r, n]) => <th key={r} scope="col">{n}</th>)}</tr></thead><tbody>{Object.keys(TXT).map((k) => <tr key={k}><th scope="row">{TXT[k]}</th>{ed.includes(k) ? COL.map(([r, n]) => <td key={r}><button type="button" aria-pressed={tiene(k, r)} aria-label={TXT[k] + ', ' + n} disabled={oc} onClick={() => { setMsg(''); setT(Object.assign({}, t, { [k]: tiene(k, r) ? t[k].filter((x) => x !== r) : (t[k] || []).concat(r) })); }}>{tiene(k, r) ? 'Sí' : 'No'}</button></td>) : <td colSpan={3}><span>Sólo tú</span></td>}</tr>)}</tbody></table></div>
      {sin.length ? <p>{juntas(sin)} no {sin.length > 1 ? 'pueden' : 'puede'} entrar al Dashboard, así que lo demás no {sin.length > 1 ? 'les' : 'le'} sirve.</p> : null}
      <div className="sf-bs">{hay ? <><Bt k="v" disabled={oc} onClick={() => manda({ cambios }, 'Guardado. Ya vale para todos.')}>Guardar</Bt><Bt k="f" disabled={oc} onClick={() => setT(P.tabla)}>Descartar</Bt></> : <span className="sf-es" role="status">{msg || 'Sin cambios.'}</span>}{hay && msg ? <span className="sf-es" role="alert">{msg}</span> : null}</div>
      {otra ? <Bt k={cls('f', seg && 'm')} disabled={oc} onClick={() => dos('s', () => manda({ siempre: true }, 'Volvió a lo de siempre.'))}>{seg ? '¿Seguro?' : 'Volver a lo de siempre'}</Bt> : null}
      {(P.hist || []).length ? <><h4>Los últimos cambios</h4><ul className="sf-fs">{P.hist.slice(0, 6).map((h) => <li key={h.t}><div><b>{juntas(ed.filter((k) => !igual((h.antes || {})[k], (h.despues || {})[k])).map((k) => TXT[k] || k)) || 'Nada'}</b><span>{h.por || 'Dlx'}, {hace(h.t)}</span></div></li>)}</ul></> : null}</Caja>
  );
}

function Equipo({ D }) {
  const R = D.d.roles || {}, dir = R.dir || [], man = R.manual || {}, T = (D.d.permisos_roles || {}).tabla, [q, setQ] = useState(''), [id, setId] = useState(''), [rol, setRol] = useState('asistente'), [val, setVal] = useState('si'), [esc, setEsc] = useState(''), [oc, setOc] = useState(false), [seg, dos] = useDosToques(), [mas, setMas] = useState(false);
  if (!dir.length) return <Caja t="El equipo"><p>La lista de la gente llega con la próxima revisión.</p></Caja>;
  const rs = (p) => (p[3] || []).map((r) => r[0]), eq = dir.filter((p) => rs(p).some((r) => ALTOS.includes(r))).sort((a, b) => ALTOS.findIndex((r) => rs(a).includes(r)) - ALTOS.findIndex((r) => rs(b).includes(r)));
  const h = normN(q).length > 1 && !id ? dir.filter((p) => normN(p[1]).includes(normN(q))).slice(0, 8) : [], p = dir.find((x) => x[2] === id), nR = (r) => (ROLES.find((x) => x[0] === r) || [r, nombreRol(r)])[1], alto = ALTOS.includes(rol), m = p ? (man[id] || {})[rol] : undefined, act = m === 1 ? 'si' : m === 0 ? 'no' : 'auto', solo = p && p[4] && p[4][rol];
  const abre = Object.keys(TXT).filter((k) => ((T || {})[k] || []).includes(rol)).map((k) => TXT[k].toLowerCase());
  const manda = async (x, r, si, listo) => { setOc(true); const j = await pide('dueno/rol', { id: x[2], rol: r, si }); setOc(false); if (j.ok && j.roles) D.cambiarD({ roles: j.roles }); D.di(j.ok ? { t: listo } : { mal: true, t: porque(j) }); return j.ok; };
  const elige = (x) => { setId(x[2]); setQ(limpio(x[1])); setEsc(''); };
  const dar = async () => { const n = limpio(p[1]); if (await manda(p, rol, val === 'si' ? true : val === 'no' ? false : null, val === 'si' ? n + ' ahora es ' + nR(rol) + '.' : val === 'no' ? n + ' ya no es ' + nR(rol) + ', aunque salga solo.' : n + ': ' + nR(rol) + ' queda como sale solo.')) { setQ(''); setId(''); setEsc(''); setVal('si'); } };
  const op = alto ? [['si', 'Darle el rol'], ['auto', 'Sacárselo']] : [['si', 'Darle el rol'], ['auto', 'Como sale solo'], ['no', 'No, aunque salga solo']], freno = alto && val === 'si' && act !== 'si', mano = dir.filter((x) => man[x[2]] && Object.keys(man[x[2]]).length);
  return (
    <Caja t="El equipo">{eq.length ? <ul className="sf-fs">{eq.slice(0, mas ? 60 : 8).map((x) => { const n = limpio(x[1]), al = rs(x).filter((r) => ALTOS.includes(r)), qt = al.filter((r) => (man[x[2]] || {})[r] === 1); return <li key={x[2]}><Ini k={x[0]} n={n} z={44} /><div><b>{x[0] ? <a href={'#/r/' + x[0]}>{n}</a> : n}</b><span>{juntas(al.map(nR))}</span></div>
      {qt.length ? <Bt k={cls('f', seg === x[2] && 'm')} disabled={oc} aria-label={'Sacarle ' + nR(qt[0]) + ' a ' + n} onClick={() => dos(x[2], () => manda(x, qt[0], null, n + ' ya no es ' + nR(qt[0]) + '.'))}>{seg === x[2] ? '¿Seguro?' : 'Sacar'}</Bt> : null}</li>; })}</ul> : <Nada>Todavía nadie tiene un rol del Dashboard.</Nada>}
      {eq.length > 8 ? <Bt k="f" onClick={() => setMas(!mas)}>{mas ? 'Ver menos' : 'Ver los ' + eq.length}</Bt> : null}
      <div className="sf-fo tres"><input value={q} placeholder="Nombre de la persona" aria-label="Nombre de la persona" onChange={(e) => { setQ(e.target.value); setId(''); setEsc(''); }} /><select value={rol} aria-label="Qué rol" onChange={(e) => { setRol(e.target.value); setVal('si'); setEsc(''); }}>{ROLES.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>{p ? <select value={val} aria-label="Qué hacer con el rol" onChange={(e) => { setVal(e.target.value); setEsc(''); }}>{op.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select> : <Bt k="w" disabled>Dar el rol</Bt>}</div>
      {h.length ? <div className="sf-op">{h.map((x) => <button key={x[2]} type="button" onClick={() => elige(x)}>{limpio(x[1])}</button>)}</div> : normN(q).length > 1 && !id ? <p className="sf-es">Nadie con ese nombre en la Lista.</p> : null}
      {p ? <><p>{rs(p).length ? 'Hoy: ' + juntas(p[3].map((r) => nR(r[0]) + (r[1] ? ' en ' + r[1].map(siglaDe).join(', ') : ''))) + '.' : 'Hoy no tiene ningún rol.'}{solo ? ' ' + nR(rol) + ' le sale solo' + (solo.length ? ', por ' + solo.map(siglaDe).join(', ') : '') + '.' : ''}{alto ? ' ' + nR(rol) + ' puede: ' + (juntas(abre) || 'nada todavía') + '.' : ''}</p>
        {freno ? <label className="sf-in2"><span>Escribe {limpio(p[1])} para confirmar</span><input value={esc} autoComplete="off" onChange={(e) => setEsc(e.target.value)} /></label> : null}
        <div className="sf-bs"><Bt k="v" disabled={oc || val === act || (freno && normN(esc) !== normN(p[1]))} onClick={dar}>{val === act ? 'Ya está así' : val === 'si' ? 'Dar el rol' : 'Guardar'}</Bt><Bt k="f" onClick={() => { setQ(''); setId(''); setEsc(''); }}>Cancelar</Bt></div></> : null}
      {mano.length ? <><h4>Puestos a mano</h4><ul className="sf-fs aj-l">{mano.map((x) => <li key={x[2]}><div><b>{limpio(x[1])}</b><span>{may(juntas(Object.entries(man[x[2]]).map(([r, si]) => (si ? '' : 'sin ') + nR(r))))}</span></div><Bt k="f" onClick={() => elige(x)}>Cambiar</Bt></li>)}</ul></> : null}
      {(R.hist || []).length ? <><h4>Los últimos cambios</h4><ul className="sf-fs aj-l">{R.hist.slice(0, 8).map((x) => <li key={x.t + x.rol + x.id}><div><b>{limpio(x.n || x.id)}</b><span>{x.si === null ? nR(x.rol) + ', como sale solo' : x.si ? 'Ahora es ' + nR(x.rol) : 'Ya no es ' + nR(x.rol)}, {hace(x.t)}</span></div></li>)}</ul></> : null}</Caja>
  );
}
//: qué se le cambia a una sola persona: cada fila mueve uno o dos permisos de la tabla. `roles` no está: darlo es sólo tuyo
const PP = [['Dashboard', 'Entrar y ver los números', ['panel']], ['Escudo de Mods', 'Corregir, ocultar y silenciar', ['reportes', 'reportes_cerrar']], ['Quién es quién', 'Contestar las decisiones', ['decidir']], ['Videos y fondos', 'Revisar lo que sube la gente', ['videos', 'fondos']], ['La página y el bot', 'Prender y apagar cosas', ['ajustes', 'ciclo']]];
const lunes = () => { const d = new Date(); d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7)); d.setHours(0, 0, 0, 0); return d.getTime(); };
function PorPersona({ D }) {
  const P = D.d.permisos_roles || {}, dir = ((D.d.roles || {}).dir || []).filter((x) => x[2]), L = P.personas || {}, T = P.tabla || {}, [id, setId] = useState(''), [bus, setBus] = useState(false), [oc, setOc] = useState(false), [seg, dos] = useDosToques();
  const rs = (p) => (p[3] || []).map((r) => r[0]).filter((r) => ALTOS.includes(r)), nR = (p) => { const x = (p[3] || []).map((r) => r[0]), a = ALTOS.find((r) => x.includes(r)) || ['socio', 'staff'].find((r) => x.includes(r)); return a ? (ROLES.find((r) => r[0] === a) || [])[1] : 'Rapero'; };
  const eq = dir.filter((p) => rs(p).length || L[p[2]]).sort((a, b) => ALTOS.findIndex((r) => rs(a).includes(r)) - ALTOS.findIndex((r) => rs(b).includes(r))), elegida = dir.find((p) => p[2] === id), gente = elegida && !eq.includes(elegida) ? eq.concat([elegida]) : eq, p = elegida || gente[0];
  if (!P.tabla || !dir.length) return null;
  const x = (p && L[p[2]]) || { si: [], no: [], hasta: null }, porRol = (ks) => ks.every((k) => (T[k] || []).some((r) => rs(p).includes(r))), est = (ks) => (ks.every((k) => x.si.includes(k)) ? 'si' : ks.every((k) => x.no.includes(k)) ? 'no' : 'rol');
  const manda = async (n, t) => { setOc(true); const j = await pide('dueno/permisos', { persona: { id: p[2], si: n.si, no: n.no, hasta: n.hasta || null } }); setOc(false); if (j.ok && j.permisos) D.cambiarD({ permisos_roles: j.permisos }); D.di(j.ok ? { t } : { mal: true, t: porque(j) }); };
  const pon = (ks, v) => { const sin = (l) => l.filter((k) => !ks.includes(k)); manda({ si: v === 'si' ? sin(x.si).concat(ks) : sin(x.si), no: v === 'no' ? sin(x.no).concat(ks) : sin(x.no), hasta: x.hasta }, 'Guardado. Ya vale para ' + limpio(p[1]) + '.'); };
  const fin = Date.parse(((D.liga.d || {}).fase || {}).termina || '') + 28 * 36e5, cuando = [['', 'Siempre'], ['l', 'Hasta el lunes'], ['m', 'Un mes'], ...(fin > Date.now() ? [['t', 'Hasta que termine la temporada']] : []), ...(x.hasta ? [['x', 'Hasta el ' + new Date(x.hasta).toLocaleDateString('es', { day: 'numeric', month: 'long' })]] : [])];
  const V = p ? PP.filter(([, , ks]) => { const e = est(ks); return e === 'si' || (e === 'rol' && porRol(ks)); }) : [], cambia = x.si.length || x.no.length;
  return (
    <Caja t="Persona por persona" k="pp"><p>El rol da lo de siempre. Aquí cambias un panel para una sola persona, sin tocar a los demás.</p>
      <div className="pp-g"><div className="pp-l" role="group" aria-label="Personas">{gente.slice(0, 12).map((g) => <button key={g[2]} type="button" aria-pressed={!!p && g[2] === p[2]} onClick={() => setId(g[2])}><b>{limpio(g[1])}</b><span>{nR(g)}{L[g[2]] ? ', con cambios' : ''}</span></button>)}<button type="button" aria-expanded={bus} onClick={() => setBus(!bus)}><b>Otra persona</b><span>{bus ? 'Cerrar' : 'Búscala por su nombre'}</span></button></div>
        {bus ? <div className="pp-b"><Buscador dir={dir} liga={D.liga} v={id} pon={(v) => { setId(v); setBus(false); }} /></div> : !p ? <p>Todavía nadie tiene un rol.</p> : <><ul className="pp-f">{PP.map(([t, d, ks]) => <li key={t}><div><b>{t}</b><span>{d}. Su rol dice que {porRol(ks) ? 'sí' : 'no'}.</span></div><div role="group" aria-label={t}>{[['rol', 'Su rol'], ['si', 'Sí'], ['no', 'No']].map(([v, n]) => <button key={v} type="button" disabled={oc} aria-pressed={est(ks) === v} onClick={() => { if (est(ks) !== v) pon(ks, v); }}>{n}</button>)}</div></li>)}</ul>
          <div className="pp-v" aria-live="polite"><h4>Lo que {limpio(p[1])} puede usar</h4><p>{V.length ? V.map((v) => <b key={v[0]}>{v[0]}</b>) : 'Ningún panel. Ve la página como cualquiera.'}</p>
            <label>Por cuánto tiempo<select value={x.hasta ? 'x' : ''} disabled={oc || !cambia} onChange={(e) => { const v = e.target.value; if (v !== 'x') manda({ ...x, hasta: v === 'l' ? lunes() : v === 'm' ? Date.now() + 30 * 864e5 : v === 't' ? fin : null }, 'Guardado.'); }}>{cuando.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
            <Bt k={cls('f', seg && 'm')} disabled={oc || !V.length} onClick={() => dos('q', () => manda({ si: [], no: P.editables || [], hasta: x.hasta }, limpio(p[1]) + ' ya no puede usar ningún panel.'))}>{seg ? '¿Seguro?' : 'Quitarle todos'}</Bt></div></>}</div></Caja>
  );
}
export default function Permisos({ D }) { return <div className="sf-g2 a"><Tabla D={D} /><Equipo D={D} /><PorPersona D={D} /></div>; }
