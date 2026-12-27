// Lo tuyo en Videos: las grabaciones de los eventos donde rapeaste (para escuchar tu parte) y «¿Tienes otra batalla
// grabada?», que manda un enlace de YouTube para que salga en tu perfil.
//
// Las grabaciones: la lista pública (`GET /api/grabados?lista=1`) cruzada con las llaves donde estás; qué se oye de cada
// una lo decide el servidor (`GET /api/grabados?ll=<n>`). El reproductor y «Bajar el audio» son los de Eventos.
// Mandar un video: `POST /api/avisos/mis-videos` (`ver`, `pedir`, `responder`), lo mismo que hace hoy Tu cuenta
// (web/src/cuenta.jsx, `VideosCaja`): sólo se pide y se ve cómo terminó; lo que entra lo decide la revisión.
import { useEffect, useMemo, useState } from 'react';
import { filasDe, useGrabados } from '../../grabado.js';
import { Boton, Escudo } from '../piezas.jsx';
import { diaCorto, miFila, nombreLl, nombreSv, useLista } from './eventos_util.jsx';
import { usarCssAnotar } from './eventos_anotar.jsx';
import { BajarAudio, FilaBatalla, enOrden, quienId, tocar, useSonando } from './eventos_grabaciones.jsx';
import { entrar } from './cuenta_util.jsx';
import { pl } from './videos_datos.jsx';

/** El panel de un evento grabado: tus batallas primero, y los botones */
function Panel({ liga, e, ir }) {
  const G = useGrabados(e.ll, quienId());
  const F = useMemo(() => filasDe(G, e.ll), [G, e.ll]);
  const xs = useMemo(() => { const o = enOrden(F); return o.filter((y) => y.tuya).concat(o.filter((y) => !y.tuya)); }, [F]);
  const S = useSonando();
  const ll = (liga.d.llaves || {})[e.ll] || null;
  const titulo = nombreLl(liga, ll, e.nombre);
  const esta = String(S.ll) === String(e.ll);
  const tuyas = xs.filter((y) => y.tuya).length;
  return (
    <>
      <div className="vd-gc">
        <Escudo sv={e.sv} t={64} />
        <div><h3 className="gr">{titulo}</h3><p>{nombreSv(liga, e.sv)}{tuyas ? '. ' + pl(tuyas, 'batalla tuya', 'batallas tuyas') + ', enteras' : ''}</p></div>
      </div>
      <div className="vd-gx" role="status" aria-busy={G === undefined}>
        {xs.map((y) => <FilaBatalla key={y.k} ll={e.ll} titulo={titulo} xs={xs} y={y} S={S} />)}
        {G === undefined ? <p className="vd-gv">Cargando las batallas</p> : null}
        {G !== undefined && !xs.length ? <p className="vd-gv">Esta grabación ya no se puede escuchar.</p> : null}
      </div>
      <div className="vd-gy">
        {xs.length ? <Boton tono="m" chico onClick={() => tocar(e.ll, titulo, xs)}>{esta && S.on ? 'Pausar' : esta ? 'Seguir' : 'Escuchar'}</Boton> : null}
        {ll ? <button type="button" className="lk" onClick={() => ir('llave/' + encodeURIComponent(e.ll))}>Ver la llave</button> : null}
        <BajarAudio G={G} ir={ir} />
      </div>
    </>
  );
}

/** «Apareciste en estas grabaciones». Con cuenta y sin grabaciones, o sin cuenta, dice cómo se llega a tener una */
export function Tuyas({ liga, ir }) {
  usarCssAnotar();
  const lista = useLista();
  const [sel, setSel] = useState('');
  const yo = liga.yo;
  const mias = useMemo(() => (yo && lista ? lista.filter((e) => miFila(liga, (liga.d.llaves || {})[e.ll])) : []), [lista, liga, yo]);
  const hoyK = liga.diaClave(liga.ahora);
  if (yo && lista && mias.length) {
    const e = mias.find((x) => String(x.ll) === sel) || mias[0];
    return (
      <section className="vd-tu" id="vdtu" aria-labelledby="vdt1"><div className="an">
        <h2 className="gr" id="vdt1">Apareciste en estas grabaciones</h2>
        <p className="vd-gp">La Liga graba los eventos y busca dónde sales, por tu nombre en la llave. Elige uno y escucha tu parte.</p>
        <div className="vd-gb">
          <div className="vd-gg" role="group" aria-label="Grabaciones donde apareces">
            {mias.map((x) => (
              <button type="button" key={x.ll} aria-pressed={String(x.ll) === String(e.ll)} onClick={() => setSel(String(x.ll))}>
                <Escudo sv={x.sv} t={52} />
                <span><b>{nombreLl(liga, (liga.d.llaves || {})[x.ll], x.nombre)}</b>{x.dia ? diaCorto(x.dia, hoyK) : ''}</span>
                <em>{Number(x.n) || 0}<small>{Number(x.n) === 1 ? 'batalla' : 'batallas'}</small></em>
              </button>
            ))}
          </div>
          <div className="vd-ga"><Panel key={e.ll} liga={liga} e={e} ir={ir} /></div>
        </div>
        <button type="button" className="lk vd-tp" onClick={() => ir('r/' + encodeURIComponent(yo.k))}>Todas tus batallas están en tu perfil</button>
      </div></section>
    );
  }
  // todavía no se sabe (la lista está llegando): nada, para que no aparezca y desaparezca
  if (yo && !lista) return null;
  return (
    <section className="vd-tu" id="vdtu" aria-labelledby="vdt1"><div className="an">
      <h2 className="gr" id="vdt1">¿Y las tuyas?</h2>
      <div className="vd-nt">
        <p>Rapea en un evento. Si se graba, tu batalla aparece aquí sola.</p>
        <Boton tono="m" onClick={() => ir('eventos')}>Ver los de hoy</Boton>
      </div>
    </div></section>
  );
}

// ── mandar un video ──
const ERR = {
  sin_verificar: 'Para sumar videos tienes que estar verificado.',
  link: 'Pega el enlace de un video o de un canal de YouTube.',
  muchos: 'Ya mandaste cinco hoy. Prueba mañana.',
  espera: 'Tienes diez esperando. Espera a que se revisen.',
  ya: 'Ese ya lo mandaste.',
  sin_sesion: 'Tu sesión venció. Entra de nuevo con tu cuenta.',
  respuestas: 'Completa las tres cosas: tu nombre en el video, cómo te reconocemos y el minuto (por ejemplo 4:35).',
  pedido: 'Ese pedido ya no espera respuesta.',
};
const EST = { espera: 'En cola', ok: 'Entró', no: 'No entró', revisar: 'En revisión', preguntar: 'Falta un dato' };

/** No encontramos tu nombre en el título: tres cosas para reconocerte */
function Contanos({ p, pedir, decir }) {
  const [f, setF] = useState({ nombre: '', como: '', minuto: '' });
  const [va, setVa] = useState(false);
  const ok = f.nombre.trim().length >= 2 && f.como.trim().length >= 4 && /^(?:\d{1,2}:)?\d{1,2}:\d{2}$/.test(f.minuto.trim());
  const mandar = async (e) => {
    e.preventDefault();
    if (!ok || va) return;
    setVa(true);
    const err = await pedir({ accion: 'responder', id: p.id, nombre: f.nombre.trim(), como: f.como.trim(), minuto: f.minuto.trim() });
    setVa(false);
    decir(err || 'Gracias. Lo revisa una persona con lo que contaste y, si eres tú, sale en tu perfil.');
  };
  const campo = (k, t, ph, max) => (
    <label><span>{t}</span><input type="text" value={f[k]} maxLength={max} placeholder={ph} autoComplete="off" onChange={(e) => setF(Object.assign({}, f, { [k]: e.target.value }))} /></label>
  );
  return (
    <form className="vd-sc2" onSubmit={mandar}>
      <p>No encontramos tu nombre en el título. Cuéntanos cómo sales:</p>
      {campo('nombre', '¿Con qué nombre sales en el video?', 'Tu nombre ahí', 60)}
      {campo('como', '¿Cómo te reconocemos?', 'Lentes, buzo negro, el de la izquierda', 160)}
      {campo('minuto', '¿En qué minuto sales?', '4:35', 8)}
      <button type="submit" disabled={!ok || va}>{va ? 'Mandando' : 'Mandar'}</button>
    </form>
  );
}

/** «¿Tienes otra batalla grabada?». `dc`: la cuenta de quien mira (o nada) */
export function Suma({ dc }) {
  const [ps, setPs] = useState(null);
  const [url, setUrl] = useState('');
  const [msg, setMsg] = useState('');
  const [va, setVa] = useState(false);
  const verificado = !!(dc && dc.clave);
  const pedir = async (cuerpo) => {
    let r;
    try {
      r = await fetch('/api/avisos/mis-videos', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) });
    } catch (e) { return 'Sin conexión. Prueba de nuevo.'; }
    const j = await r.json().catch(() => ({}));
    if (Array.isArray(j.pedidos)) setPs(j.pedidos);
    return r.ok ? '' : ERR[j.error] || 'No se pudo. Prueba de nuevo.';
  };
  const id = dc && dc.id, clave = dc && dc.clave;
  useEffect(() => {
    if (!clave) return;
    // cómo van los que ya mandaste; si no contesta, no se dice nada: el formulario sigue ahí
    pedir({ accion: 'ver' });
  }, [id, clave]); // eslint-disable-line react-hooks/exhaustive-deps
  const mandar = async (e) => {
    e.preventDefault();
    if (va) return;
    if (!url.trim()) { setMsg(ERR.link); return; }
    setVa(true);
    const err = await pedir({ accion: 'pedir', url: url.trim() });
    setVa(false);
    setMsg(err || 'Listo. Se revisa en la próxima media hora y, si entra, sale en tu perfil y en este buscador.');
    if (!err) setUrl('');
  };
  return (
    <section className="vd-su" aria-labelledby="vds1"><div className="an">
      <div><h2 className="gr" id="vds1">¿Tienes otra batalla grabada?</h2></div>
      <div>
        <p>De una plaza o de otro canal. Pega el enlace y, si el título es una batalla y dice tu nombre de la Liga, sale en tu perfil y en este buscador.</p>
        {verificado ? (
          <>
            <form className="vd-sf" onSubmit={mandar}>
              <label className="ocu" htmlFor="vdsl">Enlace del video en YouTube</label>
              <input id="vdsl" type="text" inputMode="url" autoComplete="off" maxLength={300} placeholder="El enlace de YouTube" value={url} onChange={(e) => setUrl(e.target.value)} />
              <button type="submit" disabled={va}>{va ? 'Mandando' : 'Mandar el video'}</button>
            </form>
            <output className="vd-so2" htmlFor="vdsl" role="status">{msg}</output>
            {ps && ps.length ? (
              <ul className="vd-sp">
                {ps.slice(0, 6).map((p) => (
                  <li key={p.id}>
                    <b>{EST[p.estado] || p.estado}{p.motivo && p.estado !== 'espera' ? ': ' + p.motivo : ''}</b>
                    <a href={p.url} target="_blank" rel="noopener">{String(p.url || '').replace(/^https?:\/\/(www\.)?/, '')}</a>
                    {p.estado === 'preguntar' ? <Contanos p={p} pedir={pedir} decir={setMsg} /> : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </>
        ) : dc ? (
          <div className="vd-sn"><p>Para sumar videos tienes que estar verificado.</p><Boton tono="n" chico href="#/cuenta/verificar">Verificarme</Boton></div>
        ) : (
          <div className="vd-sn"><p>Entra con tu cuenta para mandar el tuyo.</p><Boton tono="n" chico onClick={() => entrar()}>Entrar</Boton></div>
        )}
      </div>
    </div></section>
  );
}

