// Los premios por seguir las redes de la Liga: tres escalones (con 1, con 4 y con 7 redes). Pieza aparte para que
// cualquier página la abra: `useRedesPremio()` trae el estado y `<RedesPremio abierta alCerrar />` es la ventana.
// Su CSS está en `base.css` (`nv-rp-…`).
//
// ⚠️ Todo lo decide el servidor (`GET /api/redes-premio`): qué redes hay, cuáles sigues, qué da cada escalón (`que[].tx`,
// el texto ya viene listo) y en qué está. Con `on` falso no se dibuja nada. Aquí no se escribe ningún premio.
// ⚠️ Una respuesta que falla (502, sin red) no es «apagado»: queda lo que había.
import { useCallback, useEffect, useState } from 'react';
import { RED_NOMBRE } from '../redes_ico.jsx';
import { Boton, Hoja } from './piezas.jsx';
import { alCambiar } from '../al_dia.js';
import { num } from '../liga.js';

const W = typeof window !== 'undefined' ? window : {};
const E = { d: null, p: null, oyen: new Set() };
const avisar = () => E.oyen.forEach((f) => f(E.d));
const pon = (j) => { if (j && j.ok && Array.isArray(j.escalones)) { E.d = j; avisar(); } return j; };
const pedir = (cuerpo, ya) => fetch('/api/redes-premio' + (ya ? '?r=' + Date.now() : ''), cuerpo
  // `keepalive`: en el celular, tocar «Seguir» abre la app de esa red y la página queda dormida con el pedido a medias
  ? { method: 'POST', keepalive: true, credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) }
  : { credentials: 'same-origin', headers: { accept: 'application/json' } })
  .then((r) => r.json().catch(() => null)).catch(() => null);

/** El estado de los premios por redes: `null` mientras llega; después lo que contesta el servidor. Se pide una vez por visita */
export function useRedesPremio() {
  const [d, setD] = useState(E.d);
  useEffect(() => {
    E.oyen.add(setD);
    if (!E.p) E.p = pedir().then(pon);
    setD(E.d);
    return () => { E.oyen.delete(setD); };
  }, []);
  return d;
}
/** Volver a pedirlo (al entrar o salir de la cuenta) */
export function refrescarRedesPremio() { E.p = pedir(null, true).then(pon); return E.p; }
alCambiar(['ajustes'], () => { if (E.p) refrescarRedesPremio(); });

const ERRORES = {
  entrar: 'Entra con tu cuenta para llevarte los premios.',
  perfil: 'Verifica tu cuenta primero: los premios van a tu perfil.',
  apagado: 'Esto no está disponible ahora.',
  ya: 'Ese ya lo cobraste.',
  todavia: 'Todavía no se puede cobrar. Prueba en un rato.',
  no_esta: 'Eso ya no está en la lista.',
  red: 'No hay conexión con la Liga ahora. Prueba en un minuto.',
};
const CUANTAS = (n) => (n === 1 ? 'Con una red' : 'Con ' + n + ' redes');

/** Lo que tocó además del drop: la pieza asegurada, por su nombre, o los Puntos si ya las tenía todas */
const toco = (dio) => (dio && dio.pieza && dio.pieza.n ? 'Te tocó «' + dio.pieza.n + '». Está en tu Inventario.'
  : dio && dio.en_puntos ? 'Ya tenías todas las piezas: te llevaste ' + num(dio.en_puntos) + ' Puntos de Tienda.' : '');

/** La ventana. `ir`: para llevar a verificarse */
export function RedesPremio({ abierta, alCerrar, ir }) {
  const d = useRedesPremio();
  const [ocup, setOcup] = useState(0);
  const [msg, setMsg] = useState('');
  useEffect(() => { if (!abierta) setMsg(''); }, [abierta]);
  const marcar = useCallback((id) => { pedir({ accion: 'marcar', red: id }).then(pon); }, []);
  const cobrar = async (n, el) => {
    setOcup(n); setMsg('');
    const j = await pedir({ accion: 'cobrar', n });
    setOcup(0);
    if (j && j.ok) {
      pon(j);
      const esc = (j.escalones || []).find((x) => x.n === n);
      const dio = esc && esc.dio;
      if (dio && dio.drop && dio.drop.id) {
        // el cofre que acaba de llegar se abre con el escenario de los Drops, que se baja ahora
        import('../drops.jsx').then((m) => m.abrirPrimero(el)).catch(() => setMsg('Ya es tuyo: ábrelo desde tus Drops.'));
      } else setMsg('Listo, ya es tuyo.');
      return;
    }
    const e = j && j.error;
    setMsg(e === 'falta' ? 'Te faltan redes: llevas ' + (j.n || 0) + ' de ' + (j.de || n) + '.' : ERRORES[e] || 'No pude cobrarlo. Prueba de nuevo.');
  };
  if (!d || !d.on) return <Hoja abierta={false} alCerrar={alCerrar} />;
  const n = Number(d.n) || 0;
  const ultimo = d.escalones[d.escalones.length - 1];
  return (
    <Hoja abierta={abierta} alCerrar={alCerrar} titulo="Síguenos y llévate los premios" className="nv-rp">
      {abierta ? (
        <>
          <p className="gra">{ultimo ? 'Son ' + d.redes.length + ' redes. Con ' + ultimo.n + ' abres el premio grande.' : null} Llevas {n}.</p>
          <ol className="nv-rp-e">{d.escalones.map((x) => (
            <li key={x.n} className={x.estado === 'cobrado' ? 'ya' : x.estado === 'cobrar' ? 'ok' : undefined}>
              <small>{CUANTAS(x.n)}</small>
              {(x.estado === 'cobrado' && toco(x.dio) ? x.que.filter((q) => q.k !== 'pieza') : x.que || []).map((q, i) => (i ? <span key={i}>{q.tx}</span> : <b key={i}>{q.tx}</b>))}
              {x.estado === 'cobrado' ? <><em>Ya es tuyo</em>{toco(x.dio) ? <span className="nv-rp-t">{toco(x.dio)}</span> : null}</>
                : x.estado === 'cobrar' ? <button type="button" disabled={!!ocup} onClick={(e) => cobrar(x.n, e.currentTarget)}>{ocup === x.n ? 'Abriendo' : 'Cobrar'}</button>
                  : <em>{Math.min(n, x.n)} de {x.n}</em>}
            </li>
          ))}</ol>
          {msg ? <p className="nv-rp-m" role="status">{msg}</p> : null}
          {d.sin ? <Boton chico onClick={() => { if (W.urlLogin) location.href = W.urlLogin('s'); }}>Entrar</Boton>
            : !d.verificado && ir ? <Boton chico onClick={() => { alCerrar(); ir('cuenta/verificar'); }}>Verificarme</Boton> : null}
          <ul className="nv-rp-r">{d.redes.filter((r) => r && /^https:\/\//.test(String(r.url || ''))).map((r) => (
            <li key={r.id}>
              <b>{RED_NOMBRE[r.id] || r.id}</b>
              <a href={r.url} target="_blank" rel="noopener" className={r.seguida ? 'si' : undefined} onClick={() => { if (!r.seguida && !d.sin) marcar(r.id); }}>
                {r.seguida ? 'Lista' : 'Seguir'}<span className="ocu"> en {RED_NOMBRE[r.id] || r.id}</span>
              </a>
            </li>
          ))}</ul>
        </>
      ) : null}
    </Hoja>
  );
}
