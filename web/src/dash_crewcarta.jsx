// 🃏 LA TARJETA DE UNA CREW, PARA APROBAR (Dlx, 27/12/2026). El diseño que mandó su Líder se ve como va a quedar: con gente de
// verdad de esa crew, grande y del tamaño de las listas. Se aprueba, o se pide UN arreglo: el diseño vuelve a su borrador y le
// llega qué cambiar (`revisarCarta()` de bot/crews.js). Una ya aprobada también se puede quitar.
import { useMemo, useState } from 'react';
import { CartaCrew, cifrasCrew, cifrasSuyas, liderDe } from './crewcarta.jsx';
import { fotoEscena } from './crewedicion.jsx';
import { armarCrews, ptsSemana, useCrews } from './crews.js';

export const ARREGLOS = ['No se lee el nombre de la crew', 'No se leen bien los números', 'La frase no es apropiada para la Liga', 'Se parece demasiado a la de otra crew', 'Los colores no dejan ver el diseño'];

/** POST de lo que se decidió. Lanza con palabras si no se pudo. */
async function mandar(cuerpo) {
  const r = await fetch('/api/avisos/dueno/crew', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ que: 'carta', ...cuerpo }) });
  const j = await r.json().catch(() => ({}));
  if (j.error === 'cambio') throw new Error('la cambiaron o ya se decidió mientras la mirabas: recarga el Dashboard');
  if (!r.ok || j.error) throw new Error(r.status === 401 ? 'la sesión venció: entra de nuevo' : j.error || String(r.status));
}

/** Con quién se mira: el Líder, quien tiene el nombre más largo y quien tiene más estilos. Son los que rompen un diseño. */
export function conQuien(v) {
  const con = v.filas.filter((f) => f.o != null), mas = (xs, n) => xs.reduce((m, f) => (!m || n(f) > n(m) ? f : m), null), out = [];
  for (const f of [con.find((x) => x.k === liderDe(v)), mas(con, (x) => String(x.n || '').length), mas(con, (x) => (x.ej || []).length), ...con]) if (f && !out.includes(f) && out.length < 3) out.push(f);
  return out;
}

export function Muestra({ liga, id, carta }) {
  const { todas } = useCrews('todas');
  const v = useMemo(() => {
    const c = ((todas && todas.crews) || []).find((x) => x.id === id);
    return c ? armarCrews(liga, { max: todas.max, crews: [{ ...c, carta }] }, null, null)[0] : null;
  }, [liga, todas, id, carta]);
  if (!v) return <p className="dz-dt-tx">Cargando la crew…</p>;
  const rk = ((liga.d.crews || []).find((x) => (x.clave || x.crew) === id) || {}).rk || 0, T = liga.d.crews_tiers && liga.d.crews_tiers.nombres ? liga.d.crews_tiers : null;
  const cifras = cifrasCrew(v, liga, rk), sem = ptsSemana(liga), gente = conQuien(v);
  const una = (f, w) => (
    <span key={f.k + w} className="dcc-una" style={{ width: w }}>
      <CartaCrew carta={carta} de={f.k} v={v} cifras={cifras} suyas={(q) => cifrasSuyas(v, q, liga, sem.get(q))} cara={(q) => liga.avUrl(q, 512)} foto={fotoEscena} puesto={rk || undefined}
        tier={T ? { nombre: T.nombres[v.tier], color: T.colores[v.tier] } : undefined} quieta={w < 200} />
    </span>
  );
  if (!gente.length) return <p className="dz-dt-tx">Nadie de la crew tiene todavía la tarjeta de Temporada: no hay con quién mostrarla.</p>;
  return (
    <>
      <div className="dcc-fila">{gente.map((f) => una(f, 236))}</div>
      <div className="dcc-fila chica">{gente.map((f) => una(f, 96))}<small>Así se ve en las listas.</small></div>
    </>
  );
}

export function DetalleCartaCrew({ x, liga, alCambiar }) {
  const [ocup, setOcup] = useState(false);
  const [msg, setMsg] = useState('');
  const [motivo, setMotivo] = useState(ARREGLOS[0]);
  const [otro, setOtro] = useState('');
  const dice = motivo === 'otro' ? otro.trim() : motivo;
  const decidir = async (si) => {
    setOcup(true); setMsg('');
    // 🛡️ va con `v`, la que se está viendo: si el Líder mandó otra mientras tanto, el servidor contesta `cambio`
    try { await mandar({ crew: x.id, v: x.v, si, motivo: si ? '' : dice }); alCambiar({ _sacarCarta: x.id }); } catch (e) { setMsg('No se pudo: ' + e.message); setOcup(false); }
  };
  return (
    <>
      <Muestra liga={liga} id={x.id} carta={x.carta} />
      <p className="dz-dt-tx">La diseñó su Líder. Hasta que la apruebes no la ve nadie más; si pides un arreglo, le llega cuál y la manda de nuevo sin gastar su cambio del mes. · <a href={'#/crew/' + encodeURIComponent(x.id)}>la crew</a></p>
      <div className="dz-acc">
        <button type="button" className="btn verde" disabled={ocup} onClick={() => decidir(true)}>Aprobar <kbd>A</kbd></button>
        <select className="db-sel db-sel-corto" value={motivo} aria-label="Qué hay que arreglar" onChange={(e) => setMotivo(e.target.value)}>
          {ARREGLOS.map((m) => <option key={m}>{m}</option>)}<option value="otro">Otra cosa…</option></select>
        {motivo === 'otro' ? <input className="db-sel" value={otro} maxLength={120} placeholder="Qué tiene que cambiar" aria-label="Qué tiene que cambiar" onChange={(e) => setOtro(e.target.value)} /> : null}
        <button type="button" className="btn borde2" disabled={ocup || !dice} onClick={() => decidir(false)}>Pedir arreglo <kbd>R</kbd></button>
      </div>
      {msg ? <p className="dz-dt-msg" role="status">{msg}</p> : null}
    </>
  );
}

/** Las que ya se ven, para quitar una: vuelve al borrador de su Líder. Pide un segundo toque. */
export function CartasVivas() {
  const { todas } = useCrews('todas');
  const [fuera, setFuera] = useState([]);
  const [seguro, setSeguro] = useState('');
  const [msg, setMsg] = useState('');
  const xs = ((todas && todas.crews) || []).filter((c) => c.carta && !fuera.includes(c.id));
  if (!xs.length && !msg) return null;
  const quitar = async (c) => {
    if (seguro !== c.id) { setSeguro(c.id); return; }
    setMsg('');
    try { await mandar({ crew: c.id, quitar: true, motivo: 'La quitó la Liga' }); setFuera(fuera.concat(c.id)); } catch (e) { setMsg('No se pudo: ' + e.message); }
    setSeguro('');
  };
  return (
    <div className="db-llego"><div>
      <h3>Tarjetas de crew que ya se ven <small>si quitas una, vuelve al borrador de su Líder</small></h3>
      <ul>{xs.map((c) => (
        <li key={c.id}><div className="db-l1"><b><a href={'#/crew/' + encodeURIComponent(c.id)}>{c.nombre}</a></b></div>
          <div className="cu-btns"><button type="button" className="btn borde2 chico" onClick={() => quitar(c)}>{seguro === c.id ? 'Sí, quitarla' : 'Quitar'}</button></div></li>
      ))}</ul>
      {msg ? <small role="status">{msg}</small> : null}
    </div></div>
  );
}
