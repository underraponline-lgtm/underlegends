// 🗂️ LA FICHA DE ALGUIEN (`ficha()` del artifact): quién es, su cuenta, sus eventos, lo que reportó o pidió y las notas del equipo. Se
// abre desde Reportes, desde una decisión, y desde donde haga falta: `<Ficha D={D} k="konan" />`.
import { useEffect, useMemo, useState } from 'react';
import { usePerfiles } from '../../piezas.jsx';
import { QUE_REP, etiquetaRep, nombreRol } from '../../dashboard.jsx';
import { limpio, norm, siglaDe } from '../../liga.js';
import { Bt, Caja, Ini, cls, mil, pide, pl, porque, useDosToques } from './dash_nucleo.jsx';
import { PEDT, cuando, may } from './dash_decidir_util.js';
import { todaLaGente } from './dash_decidir_gente.js';

const min = (s) => s.charAt(0).toLowerCase() + s.slice(1);
const plano = (s) => norm(limpio(s)).replace(/[^\p{L}\p{N}]/gu, '');
/** `gente()`: escribes y salen cuatro. `v`: la clave de quien está elegido */
export function Gente({ D, v, pon, t = '¿De quién?' }) {
  const [q, setQ] = useState('');
  const P = usePerfiles(), T = useMemo(() => todaLaGente(D.liga), [D.liga, P]), k = plano(q); // eslint-disable-line react-hooks/exhaustive-deps
  const L = useMemo(() => {
    if (!k) { const el = v && T.find((x) => x.k === v); return (el ? [el] : []).concat(T.filter((x) => x.k !== v)).slice(0, 4); }
    return T.map((x) => [plano(x.n).indexOf(k), x]).filter(([i]) => i >= 0).sort((a, b) => a[0] - b[0] || a[1].n.length - b[1].n.length).slice(0, 4).map((x) => x[1]);
  }, [T, k, v]);
  return (
    <div className="sf-bp"><label className="sf-in2"><span>{t}</span><input type="search" value={q} placeholder="Escribe un nombre" onChange={(e) => setQ(e.target.value)} /></label>
      <div className="sf-op g">{L.length ? L.map((x) => <button key={x.k} type="button" aria-pressed={v === x.k} onClick={() => pon(x.k)}><Ini k={x.k} n={x.n} z={32} /><span>{limpio(x.n)}<small>{siglaDe(x.sv)}</small></span></button>) : <p>Nadie con ese nombre.</p>}</div></div>
  );
}

const ET = [['nota', 'Nota'], ['ayuda', 'Ayuda'], ['aviso', 'Aviso'], ['sancion', 'Sanción']], DUR = [[0, 'Sin fecha'], [1, 'Un día'], [3, 'Tres días'], [7, 'Una semana'], [30, 'Un mes']];
const EST = { '': 'esperando', no_pude: 'no se pudo', corregir: 'en la próxima vuelta', aplicado: 'corregido', listo: 'cerrado', prueba: 'era una prueba', si: 'aprobado', hecho: 'hecho', no: 'no' };
const PUESTO = (p) => (p === 1 || p === '1' ? 'campeón' : /^\d+$/.test(String(p)) ? p + '.º' : String(p || '').toLowerCase());

export function Ficha({ D, k: k0, pon, t = 'La ficha de alguien', busca = true }) {
  const [k1, setK1] = useState(k0 || ''), k = pon ? k0 || '' : k1, elige = pon || setK1;
  const [st, setSt] = useState({}), [vez, setVez] = useState(0), [n, setN] = useState({ et: 'nota', texto: '', dias: 0 }), [msg, setMsg] = useState(''), [ocup, setOcup] = useState(false), [seg, dos] = useDosToques();
  const P = usePerfiles(), puede = D.ve('reportes_cerrar'), f = k ? D.liga.persona(k) : null, per = (P && P.p && P.p[k]) || null, ev = (per && per.ev) || [];
  useEffect(() => { if (!pon && k0) setK1(k0); }, [k0, pon]);
  useEffect(() => {
    setMsg('');
    if (!k || !puede) { setSt({}); return undefined; }
    let vivo = true;
    setSt({ k, espera: true });
    pide('dueno/ficha', { k }).then((j) => { if (vivo) setSt(j.ok ? { k, j } : { k, mal: porque(j) }); });
    return () => { vivo = false; };
  }, [k, puede, vez]);
  const duel = (n0) => { const d = ((per && per.du) || []).filter((y) => y[0] === n0); return d.length ? '. ' + d.filter((y) => y[2]).length + ' de ' + pl(d.length, 'duelo', 'duelos') : ''; };
  const nota = (cuerpo, listo) => {
    setOcup(true); setMsg('');
    pide('dueno/nota', cuerpo).then((j) => {
      setOcup(false);
      if (!j.ok) { setMsg(porque(j)); return; }
      setSt((x) => (x.j ? { k: x.k, j: Object.assign({}, x.j, { notas: j.notas || [] }) } : x)); setMsg(listo);
      if (cuerpo.texto) setN({ et: 'nota', texto: '', dias: 0 });
    });
  };
  const j = st.k === k ? st.j : null, C = [];
  if (j) {
    C.push(j.cuenta ? 'Su cuenta está vinculada desde ' + (min(cuando(j.cuenta.desde)) || 'hace tiempo') + '.' : 'No vinculó su cuenta.');
    if ((j.roles || []).length) C.push('En la página es ' + j.roles.map(nombreRol).join(', ') + '.');
    if (Number.isFinite(j.saldo)) C.push('Tiene ' + mil(j.saldo) + ' PdT.');
    if (j.vuelve) C.push((j.vuelve.por || 'El equipo') + ' le avisó que vuelva ' + min(cuando(j.vuelve.t)) + '.');
  }
  const cosas = j ? (j.reportes || []).map((r) => ['r' + r.id, may(etiquetaRep(r, D.liga)) + ': ' + (QUE_REP[r.que] || r.que), r.texto, EST[r.estado] || r.estado, r.t]).concat((j.pedidos || []).map((p) => ['p' + p.id, PEDT(p.tipo), p.texto, EST[p.estado] || p.estado, p.t])).sort((a, b) => b[4] - a[4]).slice(0, 6) : [];
  return (
    <Caja t={t}>{busca ? <Gente D={D} v={k} pon={elige} /> : null}
      {!k ? <p>Su temporada, sus eventos, sus reportes y las notas del equipo.</p> : <>
        <div className="sf-fc"><Ini k={k} n={f ? f.n : k} z={64} /><div><b className="gr">{f ? limpio(f.n) : k}</b><span>{f ? [siglaDe(f.sv), f.rg ? 'rango ' + f.rg + (f.sc ? ' con ' + String(f.sc).replace('.', ',') : '') : '', f.pos ? f.pos + '.º de la temporada' : ''].filter(Boolean).join(', ') : 'No compitió en esta temporada'}</span>{f ? <span>{pl(f.pts, 'punto', 'puntos')} en {pl(f.ev, 'evento', 'eventos')}</span> : null}</div></div>
        {j && (j.notas || []).some((x) => x.et === 'sancion' && (!x.hasta || x.hasta > Date.now())) ? <p className="dd-san"><b>Tiene una sanción.</b> Mira las notas.</p> : null}
        {!puede ? <p>Tu rol no puede ver su cuenta ni sus notas.</p> : st.espera ? <p role="status">Trayendo su ficha</p> : st.mal ? <p>{st.mal} <Bt k="tx" onClick={() => setVez(vez + 1)}>Probar de nuevo</Bt></p> : C.length ? <p>{C.join(' ')}</p> : null}
        <h4>Sus últimos eventos</h4>{ev.length ? <ul className="sf-hl">{ev.slice(0, 4).map((x, i) => { const e = (P.e || {})[x[0]] || []; return <li key={x[0] + '-' + i}><b>#{x[0]}</b><span>{limpio(e[0]) || 'Evento'}, {PUESTO(x[1])}{x[2] ? ', ' + pl(x[2], 'punto', 'puntos') : ''}{duel(x[0])}</span></li>; })}</ul> : <p>{P ? 'Todavía no tiene eventos esta temporada.' : 'Trayendo sus eventos'}</p>}
        {cosas.length ? <><h4>Lo que reportó o pidió</h4><ul className="sf-fs">{cosas.map((c) => <li key={c[0]}><div><b>{c[1]}</b><span>{c[2] ? '«' + c[2] + '». ' : ''}{cuando(c[4])}, {c[3]}</span></div></li>)}</ul></> : null}
        {j ? <><h4>Notas del equipo</h4><div className="sf-nn"><select aria-label="Tipo de nota" value={n.et} onChange={(e) => setN(Object.assign({}, n, { et: e.target.value }))}>{ET.map(([a, b]) => <option key={a} value={a}>{b}</option>)}</select>
          <input value={n.texto} maxLength={300} placeholder="Qué pasó" aria-label="Qué pasó" onChange={(e) => setN(Object.assign({}, n, { texto: e.target.value }))} /><Bt k="v" disabled={ocup || !n.texto.trim()} onClick={() => nota(Object.assign({ k, et: n.et, texto: n.texto.trim() }, n.et === 'sancion' ? { dias: Number(n.dias) } : {}), 'Nota guardada.')}>Guardar</Bt></div>
          {n.et === 'sancion' ? <div className="sf-op dd-dur" role="group" aria-label="Cuánto dura">{DUR.map(([a, b]) => <button key={a} type="button" aria-pressed={Number(n.dias) === a} onClick={() => setN(Object.assign({}, n, { dias: a }))}>{b}</button>)}</div> : null}
          {(j.notas || []).length ? <ul className="sf-fs">{j.notas.map((x) => <li key={x.id}><div><b>{x.texto}</b><span>{(ET.find((e) => e[0] === x.et) || [0, 'Nota'])[1]} de {x.por}, {min(cuando(x.t))}{x.hasta ? (x.hasta > Date.now() ? '. Vence ' : '. Venció ') + min(cuando(x.hasta)) : ''}</span></div>{D.ve('ajustes') || x.por === D.d.yo ? <Bt k={cls('f', seg === 'n' + x.id && 'm')} disabled={ocup} onClick={() => dos('n' + x.id, () => nota({ borrar: x.id }, 'Nota borrada.'))}>{seg === 'n' + x.id ? '¿Seguro?' : 'Borrar'}</Bt> : null}</li>)}</ul> : <p>Todavía no hay notas. Sólo las ve el equipo.</p>}</> : null}
        {msg ? <p role="status">{msg}</p> : null}
        {f ? <Bt k="f" onClick={() => (D.mira ? D.mira(k) : D.ir('r/' + encodeURIComponent(k)))}>{D.mira ? 'Su perfil y su Discord' : 'Ver su perfil'}</Bt> : null}</>}
    </Caja>
  );
}
