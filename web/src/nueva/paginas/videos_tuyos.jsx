// Lo tuyo en Videos: las grabaciones de los eventos donde rapeaste (para escuchar tu parte) y «¿Tienes otra batalla
// grabada?», que manda un enlace de YouTube para que salga en tu perfil.
//
// Las grabaciones: la lista pública (`GET /api/grabados?lista=1`) cruzada con las llaves donde estás; qué se oye de cada
// una lo decide el servidor (`GET /api/grabados?ll=<n>`). El reproductor y «Bajar el audio» son los de Eventos.
// Mandar un video: `POST /api/avisos/mis-videos` (`ver`, `pedir`, `responder`), lo mismo que hace hoy Tu cuenta
// (web/src/cuenta.jsx, `VideosCaja`): sólo se pide y se ve cómo terminó; lo que entra lo decide la revisión.
import { useEffect, useMemo, useState } from 'react';
import { useGrabados } from '../../grabado.js';
import { Boton, Escudo } from '../piezas.jsx';
import { ladoTxt, miFila, nombreLl, nombreSv, useLista } from './eventos_util.jsx';
import { enOrden, quienId } from './eventos_grabaciones.jsx';
import { rondaTxt } from './eventos_util.jsx';
import { largoDe, tocar, useSonando } from './sonando.js';
import { entrar } from './cuenta_util.jsx';
import { filasDe } from '../../grabado.js';
import { dur, fechaTxt, junta } from './videos_datos.jsx';

const lados = (l) => String(l || '').split(/\s*[,+&]\s*/).filter(Boolean);
/** «Contra Neo y Oasis», «Con Bruno contra Snow y Gamma». Si no se sabe cuál es tu lado, los nombres */
function contra(y, liga, soy) {
  const N = y.nombres || [], m = y.tuya ? N.findIndex((l) => lados(l).some(soy)) : -1;
  const di = (l) => junta(lados(l).map((n) => ladoTxt(liga, n)));
  if (m < 0) return N.map(di).join(' vs ');
  const con = lados(N[m]).filter((n) => !soy(n)).map((n) => ladoTxt(liga, n)), otros = N.filter((_, i) => i !== m);
  return (con.length ? 'Con ' + junta(con) + ' contra ' : 'Contra ') + (otros.every((l) => lados(l).length < 2) ? junta(otros.map((l) => ladoTxt(liga, l))) : otros.map(di).join(', y contra '));
}
const minutos = (xs) => Math.max(1, Math.round(xs.reduce((s, y) => s + largoDe(y), 0) / 60));

/** Un evento grabado: la barra con tus partes en rosado, tus batallas primero y las demás hasta cinco */
function Panel({ liga, e, ir, dia }) {
  const G = useGrabados(e.ll, quienId());
  const xs = useMemo(() => enOrden(filasDe(G, e.ll)), [G, e.ll]);
  const S = useSonando();
  const titulo = nombreLl(liga, (liga.d.llaves || {})[e.ll], e.nombre);
  const yo = liga.yo, soy = (n) => { const f = liga.fila(n); return !!(f && yo && f.k === yo.k); };
  const mias = xs.filter((y) => y.tuya).reverse(), otras = xs.filter((y) => !y.tuya).reverse().slice(0, Math.max(0, 5 - mias.length));
  const baja = {};
  ((G && G.batallas) || []).forEach((b) => { if (b && b.bajar) baja[b.k] = b; });
  const esta = String(S.ll) === String(e.ll);
  const fila = (y) => {
    const suena = esta && S.y && String(S.y.k) === String(y.k) && S.on, b = baja[y.k], ro = rondaTxt(y.ronda);
    return (
      <li key={y.k} className={y.tuya ? 'tu' : undefined}><b>{ro || 'Batalla'}</b><span>{contra(y, liga, soy)}</span>
        {b ? <div className="bjw">{b.bajar === 'si' && b.baja ? <a className="lk bj7" href={b.baja} download>Bajar el audio</a>
          : b.bajar === 'premium' ? <button type="button" className="lk bj7" aria-label="Bajar el audio de tu batalla, con Premium" onClick={() => ir('pase/premium')}>Bajar el audio<i>Premium</i></button> : null}</div> : null}
        <button type="button" className="gb-e" aria-pressed={!!suena} onClick={() => tocar(e.ll, titulo, xs, y.k)}>
          <svg viewBox="0 0 20 22" aria-hidden="true"><path d={suena ? 'M2 1h6v20H2zM12 1h6v20h-6z' : 'M2 1l17 10L2 21z'} /></svg>
          <span className="ocu">{suena ? 'Pausar: ' : 'Escuchar: '}{ro}, </span>{dur(largoDe(y))}
        </button>
      </li>
    );
  };
  return (
    <>
      <div className="gb-c"><Escudo sv={e.sv} t={64} /><div><h3 className="gr">{titulo}</h3><p>{[nombreSv(liga, e.sv), dia].filter(Boolean).join(', ')}. Temporada {String(liga.temp || '').replace(/^T/, '')}</p></div></div>
      {xs.length ? (
        <>
          <div className="gb-l" role="img" aria-label={'La grabación dura ' + minutos(xs) + ' minutos y sales en ' + mias.length + ' de sus ' + xs.length + ' batallas'}>{xs.map((y) => <i key={y.k} style={{ flexGrow: Math.max(1, largoDe(y)) }} className={y.tuya ? 'tu' : undefined} />)}</div>
          <p className="gb-r"><b>{mias.length ? 'Lo rosado eres tú' : ''}</b><button type="button" className="lk" onClick={() => tocar(e.ll, titulo, xs)}>{esta && S.on ? 'Pausar' : 'Escuchar el evento entero, ' + minutos(xs) + ' min'}</button></p>
          <ul className="gb-t">{mias.map(fila)}{otras.map(fila)}</ul>
        </>
      ) : <p className="vd-gv" role="status">{G === undefined ? 'Cargando las batallas' : 'Esta grabación ya no se puede escuchar.'}</p>}
    </>
  );
}

/**
 * Las grabaciones donde sales: `[{…evento, tu: cuántas batallas}]`, o `null` mientras no se sabe. Con tu sesión lo dice el Worker
 * (`&resumen=1` trae `tuyas`: por tu cuenta, no por el nombre), de a tandas y de lo más nuevo a lo más viejo hasta juntar
 * cuatro. Si no contesta, las llaves del día donde está tu nombre.
 */
const TANDA = 10, TANDAS = 6;
function useMias(liga, lista) {
  const [M, setM] = useState(null);
  const yo = liga.yo ? liga.yo.k : '';
  useEffect(() => {
    if (!yo || !lista) return undefined;
    let vivo = true;
    (async () => {
      const o = [];
      let algo = false;
      for (let n = 0; n < TANDAS && o.length < 4 && n * TANDA < lista.length; n += 1) {
        const es = lista.slice(n * TANDA, (n + 1) * TANDA);
        let j = null;
        try { const r = await fetch('/api/grabados?ll=' + es.map((e) => e.ll).join(',') + '&resumen=1', { credentials: 'same-origin', cache: 'no-store' }); j = r.ok ? await r.json() : null; } catch (e) { j = null; }
        if (!vivo) return;
        if (!j || !Array.isArray(j.eventos) || j.yo === 'anon') break;
        algo = true;
        const por = {};
        j.eventos.forEach((x) => { por[String(x.ll)] = x; });
        es.forEach((e) => { const x = por[String(e.ll)], tu = x && Array.isArray(x.tuyas) ? x.tuyas.length : 0; if (tu) o.push(Object.assign({}, e, { tu })); });
      }
      setM(algo ? o : lista.filter((e) => miFila(liga, (liga.d.llaves || {})[e.ll])));
    })();
    return () => { vivo = false; };
  }, [yo, lista]); // eslint-disable-line react-hooks/exhaustive-deps
  return M;
}

/** «Apareciste en estas grabaciones». Con cuenta y sin grabaciones, o sin cuenta, dice cómo se llega a tener una */
export function Tuyas({ liga, ir }) {
  const lista = useLista();
  const [sel, setSel] = useState('');
  const yo = liga.yo;
  const mias = useMias(liga, lista);
  if (yo && mias && mias.length) {
    const e = mias.find((x) => String(x.ll) === sel) || mias[0];
    return (
      <section className="vd-tu" id="vdtu" aria-labelledby="vdt1"><div className="an">
        <h2 className="gr" id="vdt1">Apareciste en estas grabaciones</h2>
        <p className="gb-p"><b className="gb-te">Temporada {String(liga.temp || '').replace(/^T/, '')}</b> La Liga graba los eventos y busca dónde sales: por tu nombre en la llave y por tu cuenta cuando hablas. Elige uno y escucha tu parte.</p>
        <div className="gb">
          <div className="gb-g" role="group" aria-label="Grabaciones donde apareces">
            {mias.slice(0, 4).map((x) => { const n = Number(x.tu) || 0; return (
              <button type="button" key={x.ll} aria-pressed={String(x.ll) === String(e.ll)} onClick={() => setSel(String(x.ll))}>
                <Escudo sv={x.sv} t={52} />
                <span><b>{nombreLl(liga, (liga.d.llaves || {})[x.ll], x.nombre)}</b>{x.dia ? fechaTxt(x.dia, liga.ahora) : ''}</span>
                {n ? <em>{n}<small>{n === 1 ? 'vez' : 'veces'}</small></em> : null}
              </button>
            ); })}
          </div>
          <div className="gb-a"><Panel key={e.ll} liga={liga} e={e} ir={ir} dia={e.dia ? fechaTxt(e.dia, liga.ahora) : ''} /></div>
        </div>
        <button type="button" className="lk" style={{ marginTop: 18 }} onClick={() => ir('r/' + encodeURIComponent(yo.k))}>Todas tus batallas están en tu perfil</button>
      </div></section>
    );
  }
  // todavía no se sabe (la lista está llegando): nada, para que no aparezca y desaparezca
  if (yo && !mias) return null;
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
export function Suma({ dc, sumadas = 0 }) {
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
        <p>De una plaza o de otro canal. Pega el enlace y sale en tu perfil y en este buscador.{sumadas > 1 ? ' La gente ya sumó ' + sumadas + '.' : ''}</p>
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

