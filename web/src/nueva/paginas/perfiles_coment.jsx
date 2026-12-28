// 💬 LO QUE LE ESCRIBEN A ALGUIEN EN SU PERFIL (28/12/2026), con las piezas del artifact (`#zcm2`, `.zfc9`). Son los comentarios de
// siempre —mismo filtro, mismo tope, se reportan y se borran igual— sobre `p:<clave>` en vez de una publicación (bot/avisos.js).
// Quién puede escribirte se elige en Ajustes; lo que te escribieron lo puedes borrar tú.
import { useCallback, useEffect, useState } from 'react';
import { errComentario } from '../../comentarios.jsx';
import { limpio } from '../../liga.js';
import { accion } from '../../piezas.jsx';
import { tuSu } from './perfiles_util.jsx';

const W = typeof window !== 'undefined' ? window : {};
const hace = (t) => { const m = Math.max(1, Math.round((Date.now() - t) / 60000)); if (m < 2) return 'ahora'; if (m < 60) return 'hace ' + m + ' min'; const h = Math.round(m / 60); if (h < 24) return 'hace ' + h + ' h';
  const d = Math.round(h / 24); return d === 1 ? 'ayer' : d < 31 ? 'hace ' + d + ' días' : 'el ' + new Date(t).toLocaleDateString('es', { day: 'numeric', month: 'long' }); };

export function useNotas(k) {
  const [d, setD] = useState({ k: '', c: [] });
  useEffect(() => {
    let vivo = true;
    fetch('/api/comentarios-de?k=' + encodeURIComponent(k)).then((r) => (r.ok ? r.json() : null)).then((j) => {
      if (vivo && j && Array.isArray(j.c)) setD((x) => ({ k, c: (x.k === k ? x.c.filter((a) => a[6] && !j.c.some((b) => b[0] === a[0])) : []).concat(j.c) }));
    }).catch(() => {});
    return () => { vivo = false; };
  }, [k]);
  const suma = useCallback((c) => setD((x) => ({ k, c: [c].concat(x.k === k ? x.c.filter((a) => a[0] !== c[0]) : []) })), [k]);
  const saca = useCallback((id) => setD((x) => ({ k, c: x.c.filter((a) => a[0] !== id) })), [k]);
  return { c: d.k === k ? d.c : [], suma, saca };
}

/** `N`: lo de `useNotas()`, que la pestaña también usa para su número · `corto`: el de quien todavía no compitió */
export function Notas({ liga, k, n, dc, esYo, N, ir, corto, alCompartir }) {
  const [tx, setTx] = useState(''), [va, setVa] = useState(false), [msg, setMsg] = useState(''), [mas, setMas] = useState(false);
  const yo = (dc && dc.clave) || '';
  const pide = (u, c) => (W.conCuenta ? W.conCuenta(u, c, 'p').catch(() => ({ error: 'red' })) : Promise.resolve({ error: 'red' }));
  const mandar = (e) => {
    e.preventDefault();
    const v = tx.trim(), caja = e.currentTarget.querySelector('input');
    if (!v) { if (caja) caja.focus(); return; }
    setVa(true); setMsg('');
    pide('/api/avisos/comentar', { perfil: k, tx: v }).then((j) => { setVa(false); if (j && j.ok) { N.suma([j.c, j.k, j.n, j.tx, '', j.t, 1]); setTx(''); if (caja) caja.focus({ preventScroll: true }); } else setMsg(errComentario(j)); });
  };
  const quita = (c, u) => pide(u, { c: c[0] }).then((j) => { if (j && j.ok) { N.saca(c[0]); setMsg(u.endsWith('borrar') ? 'Borrado.' : 'Gracias: lo vamos a revisar.'); } else setMsg('No se pudo. Prueba de nuevo.'); });
  const L = mas ? N.c : N.c.slice(0, corto ? 4 : 8), quien = (c) => (c[1] === yo && yo ? 'Tú' : limpio(liga.nombreDe(c[1], c[2])));
  const boton = (c) => (!dc ? null : c[1] === yo || esYo ? <button type="button" className="pf-nx" onClick={() => quita(c, '/api/avisos/comentario-borrar')}>Borrar</button>
    : <button type="button" className="pf-nx" onClick={() => quita(c, '/api/avisos/comentario-reportar')}>Reportar</button>);
  const nombre = (c) => (c[1] === yo && yo ? <b>Tú{corto ? '' : ', ' + hace(c[5])}</b> : <b><button type="button" onClick={() => ir('r/' + encodeURIComponent(c[1]))}>{quien(c)}</button>{corto ? '' : ', ' + hace(c[5])}</b>);
  const id = corto ? 'pf-zc9' : 'pf-zci';
  return (
    <>
      {corto ? <h3>Comentarios</h3> : null}
      {!L.length ? <p className={corto ? undefined : 'pf-zn0'}>{corto ? 'Todavía nadie ha escrito. Puedes ser el primero.' : tuSu(esYo, 'Todavía nadie te ha escrito. Comparte tu perfil y que empiecen.', 'Todavía nadie ha escrito. Empieza tú.')}</p>
        : corto ? L.map((c) => <p key={c[0]} className="pf-zco0">{nombre(c)} {c[3]} {boton(c)}</p>)
          : <ul>{L.map((c) => <li key={c[0]}>{nombre(c)}{c[3]} {boton(c)}</li>)}</ul>}
      {N.c.length > L.length ? <button type="button" className="pf-lk" onClick={() => setMas(true)}>Ver los {N.c.length}</button> : null}
      {esYo ? (corto ? null : <p className="pf-zcm9">{alCompartir}<button type="button" className="pf-lk" onClick={() => ir('ajustes/privacidad')}>Quién puede escribirme</button></p>)
        : !dc ? <p className="pf-zpk"><b>Para escribirle entra con tu cuenta.</b><button type="button" className="pf-lk" onClick={() => accion.entrar()}>Entrar</button></p>
          : !yo ? <p className="pf-zpk"><b>Para escribirle, primero verifícate.</b><button type="button" className="pf-lk" onClick={() => ir('verificarse')}>Verificarme</button></p>
            : <form className="pf-zfc9" onSubmit={mandar}><label className="pf-ocu" htmlFor={id}>Tu comentario</label><input id={id} maxLength={140} placeholder={corto ? 'Escríbele algo' : 'Dile algo a ' + n} autoComplete="off" value={tx} onChange={(e) => setTx(e.target.value)} /><button type="submit" className="pf-env2" disabled={va}>Enviar</button></form>}
      {msg ? <p className="pf-zer9" role="status">{msg}</p> : null}
    </>
  );
}
