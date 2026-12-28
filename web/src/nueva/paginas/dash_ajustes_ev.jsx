// 🎛️ AJUSTES, EVENTOS (`EXTRA.ev` del artifact): de qué estilo es cada evento, cuáles son de nuevos, y quién sale en los comentarios simulados.
import { useEffect, useState } from 'react';
import { clavesDe } from '../../estilo_claves.js';
import CAT from '../../estilos_juego.json';
import { limpio, siglaDe } from '../../liga.js';
import { usePerfiles } from '../../piezas.jsx';
import { Nada, guardaAj, may, normN } from './dash_ajustes_nucleo.jsx';
import { Bt, Caja, Cargando, Lo, Tab, mil, pide, pl, porque, useDosToques } from './dash_nucleo.jsx';

const EST = Object.fromEntries(CAT.estilos.map(([k, n]) => [k, n])), FAM = { ATAQUE: 'Ataque', FOCO: 'Foco', CABEZA: 'Cabeza' };
const vacioNull = (o) => (Object.keys(o).length ? o : null);
export function QueEvento({ D }) {
  const { liga, aj } = D, E = aj.eventos_estilo || {}, N = aj.eventos_nuevos || {}, todo = (liga.d || {}).calendario || [], [t, setT] = useState(todo.some((e) => e.sv === 'DRA') ? 'dra' : 'todos'), [ab, setAb] = useState(''), [q, setQ] = useState(''), [mas, setMas] = useState(5), [seg, dos] = useDosToques(), oc = D.ocup === 'eventos_estilo' || D.ocup === 'eventos_nuevos';
  const est = (e) => { const k = clavesDe(e).find((x) => E[x]); return k ? E[k] : ''; }, dicho = (e) => { const k = clavesDe(e).find((x) => N[x] !== undefined); return k === undefined ? null : N[k]; }, nuevo = (e) => { const x = dicho(e); return x === null ? !!e.nv : x === 1; };
  const L = todo.filter((e) => (t === 'todos' || e.sv === 'DRA') && (!q || normN((e.n || '') + siglaDe(e.sv)).includes(normN(q)))).sort((a, b) => (b.fut ? 1 : 0) - (a.fut ? 1 : 0) || (b.fut ? String(a.t).localeCompare(String(b.t)) : String(b.t).localeCompare(String(a.t))));
  const usadas = new Set(todo.flatMap(clavesDe)), sE = Object.keys(E).filter((k) => !usadas.has(k)), sN = Object.keys(N).filter((k) => N[k] === 1 && !usadas.has(k)), nom = (e) => limpio(e.n || '') || 'Sin título', kk = (k) => (k.startsWith('a:') ? 'Un anuncio' : 'El evento ' + k);
  const ponE = (e, v) => guardaAj(D, 'eventos_estilo', 'eventos_estilo', (o) => { const x = Object.assign({}, o || {}), ks = clavesDe(e); ks.forEach((k) => delete x[k]); if (v) x[ks[0]] = v; return vacioNull(x); }, v ? '«' + nom(e) + '» es un evento de ' + EST[v] + '.' : '«' + nom(e) + '» ya no es un evento de estilo.');
  const ponN = (e, v) => guardaAj(D, 'eventos_nuevos', 'eventos_nuevos', (o) => { const x = Object.assign({}, o || {}), ks = clavesDe(e); ks.forEach((k) => delete x[k]); if (v !== !!e.nv) x[ks[0]] = v ? 1 : 0; return vacioNull(x); }, v ? '«' + nom(e) + '» es de nuevos: quien compita ahí se lleva el Premium.' : '«' + nom(e) + '» ya no es de nuevos.');
  const saca = (cual, k) => guardaAj(D, cual, cual, (o) => { const x = Object.assign({}, o || {}); delete x[k]; return vacioNull(x); }, 'Listo: ya no está marcado.');
  return (
    <Caja t="Qué evento es de qué"><p>Competir en uno de estilo da el nivel 1 de ese estilo, y el podio sube otro. Lo puedes marcar antes de que se dispute.</p>
      <div className="sf-bu"><input type="search" value={q} placeholder="Busca un evento" aria-label="Busca un evento" onChange={(e) => setQ(e.target.value)} /><Tab L={[['dra', 'Sólo DRA'], ['todos', 'Todos']]} on={t} va={(k) => { setT(k); setMas(5); }} et="Qué eventos ver" /></div>
      {L.length ? <ul className="sf-fs">{L.slice(0, mas).map((e) => { const k = e.link || e.ll || e.t, v = est(e), n = nuevo(e), ks = clavesDe(e); return [
        <li key={k}><Lo sv={e.sv} z={40} /><div><b>{nom(e)}</b><span>{v || n ? [v && 'De estilo: ' + EST[v], n && (dicho(e) === 1 ? 'De nuevos' : 'De nuevos, se detectó solo')].filter(Boolean).join('. ') : 'Todavía sin marcar'}. {may(liga.dia(e.t))}{e.fut ? '' : /^[0-9]{1,6}$/.test(String(e.ll || '')) ? '' : e.ll ? ', no suma' : ', sin llave'}</span></div>
          <Bt k="f" disabled={!ks.length} aria-expanded={ab === k} onClick={() => setAb(ab === k ? '' : k)}>{!ks.length ? 'No se puede marcar' : ab === k ? 'Cerrar' : 'Elegir tipo'}</Bt></li>,
        ab === k ? <li key={k + 'v'} className="aj-ab"><div className="sf-fo dos"><select value={v} aria-label={'El estilo de ' + nom(e)} disabled={oc} onChange={(x) => ponE(e, x.target.value)}><option value="">No es de estilo</option>{CAT.familias.map(([f]) => <optgroup key={f} label={FAM[f] || f}>{CAT.estilos.filter((x) => x[2] === f).map(([c, x]) => <option key={c} value={c}>De estilo: {x}</option>)}</optgroup>)}</select>
          <select value={n ? 'si' : 'no'} aria-label={'Si ' + nom(e) + ' es de nuevos'} disabled={oc} onChange={(x) => ponN(e, x.target.value === 'si')}><option value="no">No es de nuevos</option><option value="si">De nuevos</option></select></div></li> : null]; })}</ul>
        : <Nada>{q ? 'Ninguno con ese nombre.' : t === 'dra' ? 'DRA no tiene eventos anunciados en estas semanas. En «Todos» están los de los demás.' : 'No hay eventos en el calendario de estas semanas.'}</Nada>}
      {L.length > mas ? <div className="sf-bs"><Bt k="f" onClick={() => setMas(mas + 20)}>Ver más</Bt></div> : null}
      {sE.length || sN.length ? <><h4>Marcados de antes, que siguen contando</h4><ul className="sf-fs aj-l">{sE.map((k) => ['eventos_estilo', k, 'De estilo: ' + (EST[E[k]] || E[k])]).concat(sN.map((k) => ['eventos_nuevos', k, 'De nuevos'])).map(([c, k, x]) => <li key={c + k}><div><b>{kk(k)}</b><span>{x}</span></div><Bt k={seg === c + k ? 'f m' : 'f'} disabled={oc} onClick={() => dos(c + k, () => saca(c, k))}>{seg === c + k ? '¿Seguro?' : 'Sacar'}</Bt></li>)}</ul></> : null}</Caja>
  );
}

const SI = [['si', 'Sí'], ['pre', 'Sin preguntar'], ['no', 'No']];
export function Comentarios({ D }) {
  usePerfiles();
  const [f, setF] = useState(null), [mal, setMal] = useState(''), [q, setQ] = useState(''), [ver, setVer] = useState(12);
  useEffect(() => { let vivo = true; pide('dueno/cm-permisos').then((j) => { if (!vivo) return; if (j.ok) setF(Object.fromEntries((j.filas || []).map((x) => [x.k, x]))); else setMal(porque(j)); }); return () => { vivo = false; }; }, []);
  if (!f) return mal ? <p>{mal}</p> : <Cargando />;
  const G = ((D.liga.d || {}).tabla || []).filter((x) => x.k && x.av).slice().sort((a, b) => (b.ev || 0) - (a.ev || 0)), est = (k) => (f[k] ? f[k].estado : 'pre'), cu = { si: 0, pre: 0, no: 0 }, L = G.filter((x) => !normN(q) || normN(x.n).includes(normN(q)));
  G.forEach((x) => { cu[est(x.k)] = (cu[est(x.k)] || 0) + 1; });
  const pon = async (k, e) => {
    const antes = f[k]; setF((x) => Object.assign({}, x, { [k]: e === 'pre' ? undefined : { k, estado: e, yo: false } }));
    const j = await pide('dueno/cm-permiso', { k, estado: e });
    if (!j.ok) { setF((x) => Object.assign({}, x, { [k]: antes })); D.di({ mal: true, t: porque(j) }); }
  };
  return (
    <><p>{mil(cu.si)} dijeron que sí, {mil(cu.no)} que no y a {mil(cu.pre)} no se les preguntó.</p><div className="sf-fo aj-uno"><input type="search" value={q} placeholder="Busca a alguien" aria-label="Busca a alguien" onChange={(e) => setQ(e.target.value)} /></div>
      {L.length ? <ul className="sf-aj">{L.slice(0, q ? 60 : ver).map((x) => <li key={x.k}><div><b>{limpio(x.n)}</b><span>{siglaDe(x.sv)}, {pl(x.ev || 0, 'evento', 'eventos')}{f[x.k] && f[x.k].yo ? '. Lo apagó en su cuenta' : ''}</span></div><select value={est(x.k)} aria-label={'Si ' + limpio(x.n) + ' sale en los comentarios'} onChange={(e) => pon(x.k, e.target.value)}>{SI.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></li>)}</ul> : <Nada>Nadie con ese nombre.</Nada>}
      {!q && L.length > ver ? <div className="sf-bs"><Bt k="f" onClick={() => setVer(ver + 60)}>Ver más</Bt></div> : null}</>
  );
}
