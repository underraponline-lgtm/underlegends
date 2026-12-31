// La lista de crews: la tabla de la semana, «Elige la tuya» (la ficha de cada una y por dónde se entra) y las categorías.
// Todo sale de `armarCrews()` de `web/src/crews.js` (la gente, en vivo) y de `liga.d.crews_tiers` (la semana y las reglas
// de cada categoría, del ciclo). El botón de entrar hace lo mismo que `Unirme` de `web/src/crewspagina.jsx`, que no está
// exportado: la regla es del servidor, aquí sólo se elige qué botón toca.
import { useMemo, useRef, useState } from 'react';
import { limpio, num } from '../../liga.js';
import { accionCrew, errorCrew, notaTarjeta } from '../../crews.js';
import { Boton, Cara } from '../piezas.jsx';
import { AltoFijo, useNoBaja } from '../alto.jsx';
import { Baldosa, EscudoCrew, aspectoCrew, enLetras, entrar, llano, nombreCrew, portadaCrew } from './comunidad_util.jsx';

export const ENTRADA = { abierta: ['Abierta', 'Entras al momento'], pedido: ['Con pedido', 'Le escribes al líder y te dice que sí o que no'],
  invitacion: ['Con invitación', 'Alguien de adentro te tiene que invitar'] };
const FILTROS = [['', 'Todas'], ['abierta', 'Entras al momento'], ['pedido', 'Con pedido'], ['invitacion', 'Con invitación']];
/** «Sube», «Baja» o nada: qué pasaría con su categoría si la semana cerrara ahora */
export function vaDe(T, x) {
  if (!T) return '';
  const i = x.tier;
  if ((T.sube || [])[i] && x.semPts >= T.sube[i] && x.jugaron >= ((T.juegan || [])[i + 1] || 0)) return 'Sube';
  if (i && (T.baja || [])[i] && x.semPts < T.baja[i]) return 'Baja';
  return '';
}
const pasada = (T, x) => Number((((T && T.crews) || {})[x.c.id] || [])[4] || 0);
const enlaceTexto = (e) => String(e || '').replace(/Discord Rap Español/g, 'DRA').replace(/\blinks?\b/g, (m) => (m === 'links' ? 'enlaces' : 'enlace')).replace(/con Discord/g, 'con tu cuenta').replace(/por Discord/g, 'por mensaje');

/** Entrar a una crew: el botón que toca según cómo se entra y en qué estás tú. `adentro`: ya estás en su página, así que
 *  «Verla por dentro» no va */
export function Entra({ x, mia, dc, ir, adentro = false }) {
  const [va, setVa] = useState(false);
  const [msg, setMsg] = useState('');
  const c = x.c;
  const ver = adentro ? null : <button type="button" className="lk" onClick={() => ir('crew/' + encodeURIComponent(c.id))}>Verla por dentro</button>;
  if (x.mia) return <Boton onClick={() => ir('crew/' + encodeURIComponent(c.id))}>Ver mi crew</Boton>;
  if (!dc) return <>{adentro ? <p className="q ll">Una crew es un equipo de raperos. Es gratis y se rapea por voz, desde cualquier país.</p> : null}<Boton onClick={() => entrar('s')}>Entrar con mi cuenta</Boton>{ver}</>;
  if (!mia) return ver;
  if (!mia.de) return <><Boton onClick={() => ir('cuenta/verificar')}>Verificarme para entrar</Boton>{ver}</>;
  const hacer = (cuerpo, ok) => {
    if (va) return;
    setVa(true); setMsg('');
    accionCrew(cuerpo).then((j) => { setVa(false); if (j && j.ok) setMsg(ok); else if (j) setMsg(enlaceTexto(errorCrew(j))); })
      .catch(() => { setVa(false); setMsg('No pude. Prueba de nuevo en un rato.'); });
  };
  const lid = ((c.gente || []).find((g) => g[1] === 'lider') || [])[0], jefe = lid ? x.filas.find((f) => f.k === lid) : null;
  const pedi = (mia.ped || []).some((p) => p.crew === c.id);
  let b;
  if (x.invitado) {
    const lidera = !!(mia.crew && mia.rol === 'lider'), inv = (mia.inv || []).find((i) => i.crew === c.id);
    const de = inv && inv.de ? (x.filas.find((f) => f.k === inv.de) || {}).n : '';
    b = (
      <>
        {adentro ? <p className="q ll"><b>{de ? 'Te invitó ' + limpio(de) + '.' : 'Te invitaron.'}</b>{mia.crew ? ' Estás en ' + nombreCrew(mia.crew) + ': ' + (lidera ? 'primero pásale el mando a alguien.' : 'si aceptas, la dejas y por 7 días no te puedes cambiar otra vez.') : ''}</p> : null}
        <Boton cargando={va} disabled={lidera} onClick={() => hacer({ accion: 'responder', crew: c.id, si: true }, 'Ya estás adentro.')}>{mia.crew ? 'Cambiarme' : 'Unirme'}</Boton>
        {adentro ? <button type="button" className="lk" disabled={va} onClick={() => hacer({ accion: 'responder', crew: c.id, si: false }, 'Listo, no entras.')}>No, gracias</button> : null}
      </>
    );
  } else if (mia.crew) b = <p className="q">Ya estás en {nombreCrew(mia.crew)}. Para cambiarte, sales y esperas 7 días.</p>;
  else if (pedi) b = <><p className="q"><b>Pedido enviado.</b> Si nadie contesta en 7 días, se vence solo.</p><button type="button" className="lk" disabled={va} onClick={() => hacer({ accion: 'cancelar_pedido', crew: c.id }, 'Pedido cancelado.')}>Cancelar</button></>;
  else if (mia.espera_ms > 0) b = <p className="q">Saliste de una crew hace poco: puedes entrar a otra en {Math.max(1, Math.ceil(mia.espera_ms / 86400000))} {Math.ceil(mia.espera_ms / 86400000) === 1 ? 'día' : 'días'}.</p>;
  else if (x.llena) b = <p className="q">Está llena: son {x.max} como máximo.</p>;
  else if (c.entrada === 'invitacion') b = <p className="q">Aquí sólo se entra si te invitan.{jefe && jefe.n ? ' Pídeselo a ' + jefe.n + '.' : ''}</p>;
  else if (x.falta.length) b = <p className="q">Pide {x.falta.join(' y ')}: todavía no llegas.</p>;
  else b = <Boton cargando={va} onClick={() => hacer({ accion: 'pedir', crew: c.id }, c.entrada === 'abierta' ? 'Ya estás adentro. Te esperan esta semana.' : 'Pedido enviado: te avisamos cuando te acepten.')}>{c.entrada === 'abierta' ? 'Unirme' : 'Pedir entrar'}</Boton>;
  return <>{msg ? <p className="q" role="status"><b>{msg}</b></p> : b}{ver}</>;
}

const VISTAS = { sem: ['Esta semana', (x) => x.semPts], pas: ['La semana pasada', (x, T) => pasada(T, x)], tem: ['La temporada', (x) => x.pts], gen: ['Más gente', (x) => x.ks.length] };
/** La tabla: la semana, la pasada, la temporada o la gente */
export function Semana({ xs, T, ir, cierre }) {
  const [v, setV] = useState('sem');
  const [todas, setTodas] = useState(false);
  const por = (k) => { const g = VISTAS[k][1]; return xs.filter((x) => x.ks.length).slice().sort((a, b) => g(b, T) - g(a, T) || b.pts - a.pts); };
  const L = por(v);
  if (!L.length) return null;
  const filas = (w, cuantas) => { const g = VISTAS[w][1], Lw = w === v ? L : por(w), X = Math.max(1, g(Lw[0], T)); return Lw.slice(0, cuantas).map((x, i) => {
      const va = w === 'sem' ? vaDe(T, x) : '';
      const n = g(x, T);
      return (
        <li key={x.c.id} className={x.mia ? 'mi' : undefined}>
          <a href={'#/crew/' + encodeURIComponent(x.c.id)} onClick={(e) => { if (e.button || e.ctrlKey || e.metaKey) return; e.preventDefault(); ir('crew/' + encodeURIComponent(x.c.id)); }}>
            <b className="gr">{i + 1}</b><Baldosa c={x.c} logo={x.logo} />
            <span className="nb">
              <b>{nombreCrew(x.c)}{va ? <> <em className={va === 'Sube' ? 'su' : 'bj'}>{va}</em></> : null}</b>
              <small>{T ? T.nombres[x.tier] : ''}{w === 'sem' ? <>{T ? ', ' : ''}{x.jugaron ? <span className="nw">{x.jugaron === 1 ? 'compitió uno' : 'compitieron ' + x.jugaron}</span> : T ? 'aún sin puntos' : 'Aún sin puntos'}</> : null}</small>
            </span>
            <span className="ba"><i style={{ transform: 'scaleX(' + (n / X).toFixed(4) + ')' }} /></span>
            <b className="gr pu">{n ? num(n) : '0'}</b>
          </a>
        </li>
      );
  }); };
  const vistas = Object.keys(VISTAS).filter((k) => k !== 'pas' || xs.some((x) => pasada(T, x) > 0));
  return (
    <section className="cm-b" aria-labelledby="cmc2"><div className="an">
      <div className="cm-t"><h2 className="gr" id="cmc2">La semana</h2><p>{cierre ? 'Cierra ' + cierre + '. ' : ''}«Sube» y «Baja» dicen qué pasaría si cerrara ahora.</p></div>
      <div className="cm-tt">
        <div className="cm-ch" role="group" aria-label="Qué tabla quieres ver">{vistas.map((k) => <button key={k} type="button" aria-pressed={k === v} onClick={() => setV(k)}>{VISTAS[k][0]}</button>)}</div>
        {L.length > 7 ? <button type="button" className="lk" onClick={() => setTodas(!todas)}>{todas ? 'Ver sólo las primeras' : 'Ver las ' + enLetras(L.length)}</button> : null}
      </div>
      {/* cambiar de vista no mueve la página: guarda el alto de la más larga */}
      <AltoFijo justo como="ol" className="cm-tb" otras={vistas.map((k) => filas(k, 7))}>{filas(v, todas ? L.length : 7)}</AltoFijo>
    </div></section>
  );
}

/** «Elige la tuya»: el buscador, cómo se entra, la ficha de la elegida y los escudos de todas */
export function Elige({ liga, xs, T, mia, dc, ir, titulo, alFundar }) {
  const [sel, setSel] = useState('');
  const [fil, setFil] = useState('');
  const [q, setQ] = useState('');
  const nq = llano(q.trim());
  const L = useMemo(() => xs.filter((x) => (!fil || x.c.entrada === fil)
    && (!nq || llano(x.c.nombre + ' ' + (x.c.sigla || '') + ' ' + x.filas.map((f) => f.n).join(' ')).includes(nq)))
    .sort((a, b) => b.reco - a.reco || b.pts - a.pts), [xs, fil, nq]);
  const x = L.find((o) => o.c.id === sel) || L.find((o) => o.mia) || L[0] || null;
  const cuadro = useRef(null);
  useNoBaja(cuadro, fil + '|' + nq + '|' + (x ? x.c.id : ''));
  const as = x ? aspectoCrew(x.c, x.logo) : {};
  const puesto = x && x.semPts ? xs.slice().sort((a, b) => b.semPts - a.semPts || b.pts - a.pts).indexOf(x) + 1 : 0;
  const orden = x ? x.ks.slice().sort((a, b) => ((x.c.reps || []).includes(b) ? 1 : 0) - ((x.c.reps || []).includes(a) ? 1 : 0)) : [];
  return (
    <section className="cm-n" id="cmpa" aria-labelledby="cmc3"><div className="an">
      <div className="cm-t"><h2 className="gr" id="cmc3">{titulo}</h2>
        <input className="cm-in1" id="cmcq" style={{ width: 290 }} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nombre, sigla o rapero" aria-label="Busca una crew" /></div>
      <div className="cm-ch" role="group" aria-label="Cómo se entra" style={{ marginBottom: 18 }}>
        {FILTROS.map(([k, t]) => { const n = xs.filter((o) => !k || o.c.entrada === k).length; return n ? <button key={k} type="button" aria-pressed={k === fil} onClick={() => setFil(k)}>{t}<i>{n}</i></button> : null; })}
      </div>
      <div className="cm-pa2" ref={cuadro}>
        {x ? (
          <div className="cm-fc">
            <div className={as.ficha ? 'es re' : 'es'} style={{ '--f': as.ficha || as.f, ...portadaCrew(liga, x.c) }}><EscudoCrew logo={x.logo} nombre={x.c.nombre} sigla={x.c.sigla} /></div>
            <div className="ar"><h3 className="gr">{nombreCrew(x.c)} {x.c.sigla ? <small>{x.c.sigla}</small> : null}</h3>{limpio(x.c.desc) ? <p>«{limpio(x.c.desc)}»</p> : null}</div>
            <dl className="nu">
              {[[puesto ? '#' + puesto : '0', 'esta semana'], [num(x.pts), 'temporada'], T ? [T.nombres[x.tier], 'categoría'] : null].filter(Boolean)
                .map((d) => <div key={d[1]}><dd className="gr">{d[0]}</dd><dt>{d[1]}</dt></div>)}
            </dl>
            <div className="ge">
              {orden.slice(0, orden.length > 6 ? 4 : 6).map((k) => <Cara key={k} className="cm-c" k={k} t={0} />)}
              {orden.length > 6 ? <b>y {orden.length - 4} más</b> : <b>{orden.length === 1 ? 'Está ' + liga.nombreDe(orden[0], '') : orden.length + ' personas'}</b>}
            </div>
            <p className="en"><b>{(ENTRADA[x.c.entrada] || ENTRADA.abierta)[0]}.</b> {(ENTRADA[x.c.entrada] || ENTRADA.abierta)[1]}.{x.req && (x.req.rg || x.req.ev) ? ' Pide ' + [x.req.rg && 'letra ' + x.req.rg + ' o más', x.req.ev && x.req.ev + ' eventos o más'].filter(Boolean).join(' y ') + '.' : ''}</p>
            <div className="bo"><Entra key={x.c.id} x={x} mia={mia} dc={dc} ir={ir} /></div>
          </div>
        ) : null}
        <div className="cm-pq2" role="group" aria-label="Las crews">
          {L.length ? (
            <>
              {L.map((o) => <button key={o.c.id} type="button" aria-pressed={!!x && o.c.id === x.c.id} onClick={() => setSel(o.c.id)}><Baldosa c={o.c} logo={o.logo} /><span>{nombreCrew(o.c)}</span></button>)}
              {alFundar ? <button type="button" className="mas" aria-label="Fundar una crew" onClick={alFundar}><span className="cm-ti"><i /></span><span>Fundar</span></button> : null}
            </>
          ) : <p className="no">Ninguna con ese nombre. Prueba con la sigla o con alguien que esté adentro.</p>}
        </div>
      </div>
    </div></section>
  );
}

/** Las categorías: qué hace falta para subir a cada una y cuáles están ahí */
export function Categorias({ xs, T, mia }) {
  const [sel, setSel] = useState(-1);
  if (!T || !(T.nombres || []).length) return null;
  // de entrada, la de tu crew: lo tuyo llega después de dibujar, por eso no es el valor inicial
  const i = Math.min(sel < 0 ? (mia ? mia.tier : 0) : sel, T.nombres.length - 1), ult = T.nombres.length - 1;
  const en = (j) => xs.filter((x) => x.tier === j && x.ks.length);
  const dice = (i) => {
    const L = en(i), jj = (T.juegan || [])[i + 1] || 0;
    return (
      <>
        <h3 className="gr">{T.nombres[i]}</h3>
        <p>{i < ult && (T.sube || [])[i] ? <>Para subir a {T.nombres[i + 1]} hacen falta <b>{num(T.sube[i])} puntos</b> en la semana{jj ? ', y que compitan ' + (jj === 1 ? 'al menos uno' : 'al menos ' + jj) : ''}. </> : 'Es la última. De aquí sólo se puede bajar. '}
          {i && (T.baja || [])[i] ? <>Si la semana cierra con menos de <b>{num(T.baja[i])}</b>, baja a {T.nombres[i - 1]}.</> : i ? null : 'Todas empiezan aquí y no se baja más.'}
          {T.tarjeta === i && notaTarjeta() ? ' ' + notaTarjeta() : ''}</p>
        <p className="cm-mu">{L.length ? (L.length === 1 ? 'Está ' : 'Están ') + L.map((x) => nombreCrew(x.c)).join(', ') + '.' : 'Todavía no llegó ninguna.'}</p>
      </>
    );
  };
  return (
    <section className="cm-b" aria-labelledby="cmc5"><div className="an">
      <div className="cm-t"><h2 className="gr" id="cmc5">Las {['', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho'][T.nombres.length] || T.nombres.length} categorías</h2>
        <p>Todas empiezan en {T.nombres[0]}. Con los puntos de una semana subes una.</p></div>
      <div className="cm-ec" role="group" aria-label="Categorías de crew">
        {T.nombres.map((n, j) => {
          const C = en(j);
          return (
            <button key={n} type="button" aria-pressed={j === i} onClick={() => setSel(j)} style={{ '--h': j, '--c': (T.colores || [])[j] }}>
              {j && (T.sube || [])[j - 1] ? <small><b className="gr">{num(T.sube[j - 1])}</b>puntos</small> : null}
              <span className="pa">{C.slice(0, 3).map((x) => <Baldosa key={x.c.id} c={x.c} logo={x.logo} />)}{C.length > 3 ? <em className="g">+{C.length - 3}</em> : null}{C.length > 1 ? <em className="p">+{C.length - 1}</em> : null}</span>
              <b className="gr">{n}</b>
            </button>
          );
        })}
      </div>
      <AltoFijo justo className="cm-ed" otras={T.nombres.map((n, j) => dice(j))}>{dice(i)}</AltoFijo>
    </div></section>
  );
}
