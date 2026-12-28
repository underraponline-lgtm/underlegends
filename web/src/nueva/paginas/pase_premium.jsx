// El Premium del Pase: qué da, cómo se consigue (el sorteo, la prueba, competir, los vales de campeón) y, si ya lo
// tienes, lo tuyo. Y «Llegaron al 50»: los que completaron el Pase, en el orden en que llegaron.
//
// ⚠️ PREMIUM VA SIN PRECIO EN DINERO: se dice qué da y cómo se gana. Los números (cuántos premios, cuánta XP de más, qué
// marcos) salen de la fila Premium que manda el servidor.
// Las rutas son las de hoy: `/api/avisos/sorteo`, `sorteo-entrar`, `premium-prueba`, `vales`, `vale-usar` y `pase-color`.
// Copiado en chico de `Sorteo` y `Premium` de web/src/pase.jsx, `PruebaPremium` de web/src/premium_prueba.jsx y
// `ValesPremium` de web/src/vales.jsx: dibujan con el CSS de hoy y nombran la plataforma.
import { Fragment, useEffect, useState } from 'react';
import { num } from '../../liga.js';
import { pasePost, pedirPase, refrescarPases } from '../../pase.js';
import { PRUEBA_DIAS } from '../../../../bot/premium_regalos.js';
import { ConMarco } from '../../marcos.jsx';
import { Boton, Cara, Tarjeta } from '../piezas.jsx';
import { img } from './pase_util.jsx';
import { entrar, pl, reloj, useSegundo } from './tienda_util.jsx';
import { useAngosta } from './videos_datos.jsx';

/** En qué está la prueba para quien mira (copia de `estadoPrueba()` de web/src/premium_prueba.jsx) */
function estadoPrueba(dc, P) {
  if (!dc) return 'entrar';
  if (P && P.premium && P.premium.prueba) return 'activa';
  const e = P && P.prueba;
  if (!e || e.por === 'ya_premium' || e.por === 'ya_tuviste' || e.por === 'sin_temporada') return null;
  if (e.por === 'usada') return 'usada';
  if (e.por === 'verificar') return 'verificar';
  return e.puede ? 'puede' : null;
}
const PRUEBA_MAL = { verificar: 'Primero verifica tu cuenta.', usada: 'Ya usaste tu prueba.', ya_premium: 'Ya tienes Premium.', ya_tuviste: 'Ya tuviste Premium esta temporada.',
  sin_temporada: 'El Pase todavía no arrancó: prueba en un rato.', cuenta: 'Entra con tu cuenta para pedirla.' };
const VALE_MAL = { premium: 'Esta temporada ya tienes Premium: el vale queda guardado.', miembro: 'Verifica tu cuenta para poder usarlo.', usado: 'Ese vale ya se usó.' };

/** El sorteo de Premium: entrar es gratis, y el resultado se ve aquí */
function Sorteo({ liga, dc, miembro, tiene, ir }) {
  const [S, setS] = useState(undefined);
  const [ocup, setOcup] = useState(false);
  const [msg, setMsg] = useState('');
  const [ver, setVer] = useState(false);
  const ahora = useSegundo(!!(S && S.sorteo && !S.resultado));
  useEffect(() => { let vivo = true; pasePost('sorteo', {}).then((d) => { if (vivo) setS(d && d.sorteo !== undefined ? d : null); }); return () => { vivo = false; }; }, [dc && dc.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const s = S && S.sorteo, res = S && S.resultado;
  const abierto = !!s && ahora < s.cierra;
  const mete = async () => {
    if (ocup) return;
    setOcup(true); setMsg('');
    const d = await pasePost('sorteo-entrar', {});
    setOcup(false);
    if (d && d._ok) setS(d);
    else setMsg(d && d.error === 'premium' ? 'El sorteo es para quien todavía no tiene Premium.' : d && d.error === 'miembro' ? 'Primero verifica tu cuenta.' : d && d.error === 'cerrado' ? 'Ya cerró.' : 'No se pudo: prueba de nuevo.');
  };
  const frase = tiene ? 'No entras: ya lo tienes.' : 'Un boleto gratis y uno más por cada semana que completes tus tareas, hasta tres.';
  const cuando = !s ? (S === undefined ? '' : ' Ahora no hay ninguno abierto.') : res ? ' ' + pl(res.personas, 'entró', 'entraron') + '.'
    : abierto ? ' Cierra en ' + reloj(s.cierra - ahora) + (S.mio ? ' y tienes ' + pl(S.mio, 'boleto') : '') + '.' : ahora < s.cuando ? ' Ya cerró. Se sortea en ' + reloj(s.cuando - ahora) + '.' : !s.personas ? ' El último no se hizo: nadie entró.' : ' Sorteando.';
  return (
    <li><b>El sorteo</b><p>{frase}{tiene ? '' : cuando}</p>
      {msg ? <p role="alert"><b>{msg}</b></p> : null}
      {res ? (ver ? <p className="pz-sg"><Cara k={res.k} t={56} /><span>Ganó <b>{liga.nombreDe(res.k)}</b>{res.yo ? ': ¡eres tú! Tu Premium se prende solo en un rato.' : '.'}</span></p>
        : <button type="button" className="lk" onClick={() => setVer(true)}>Ver quién ganó</button>)
        : tiene || !s || !abierto ? (!dc ? <Boton tono="n" chico onClick={entrar}>Entrar</Boton> : null)
          : !dc ? <Boton tono="n" chico onClick={entrar}>Entrar</Boton>
            : S.mio ? <Boton tono="n" chico hecho disabled>Estás en el sorteo</Boton>
              : miembro ? <Boton tono="n" chico cargando={ocup} onClick={mete}>Entrar al sorteo</Boton>
                : <button type="button" className="lk" onClick={() => ir('cuenta/verificar')}>Verificarme para entrar</button>}</li>
  );
}

/** La prueba gratis: una vez por cuenta, para quien ya está verificado */
function Prueba({ dc, P, ir }) {
  const [ocup, setOcup] = useState(false);
  const [msg, setMsg] = useState('');
  const e = estadoPrueba(dc, P);
  const pedir = async () => {
    if (ocup) return;
    setOcup(true); setMsg('');
    const r = await pasePost('premium-prueba', { si: true });
    setOcup(false);
    if (!(r && r._ok && r.ok)) setMsg((r && PRUEBA_MAL[r.error]) || 'No se pudo: prueba de nuevo.');
    pedirPase();
  };
  return (
    <li><b>La prueba de {PRUEBA_DIAS} días</b><p>{e === 'usada' ? 'Ya usaste la tuya.' : e === 'activa' ? 'La tienes prendida ahora.' : 'Una vez por cuenta, si ya estás verificado.'}</p>
      {msg ? <p role="alert"><b>{msg}</b></p> : null}
      {e === 'entrar' ? <button type="button" className="lk" onClick={entrar}>Entrar para pedirla</button>
        : e === 'verificar' ? <button type="button" className="lk" onClick={() => ir('cuenta/verificar')}>Verificarme</button>
          : e === 'puede' ? <button type="button" className="lk" disabled={ocup} onClick={pedir}>{ocup ? 'Pidiéndola' : 'Pedir mi prueba'}</button> : null}</li>
  );
}

/** Campeón de una liga; y si ya ganaste alguna, tus vales: cada uno vale una temporada entera. Usarlo pide confirmar */
function DeLiga({ dc, ir }) {
  const [d, setD] = useState(null);
  const [preg, setPreg] = useState(false);
  const [ocup, setOcup] = useState(false);
  const [msg, setMsg] = useState('');
  useEffect(() => { let vivo = true; if (dc) pasePost('vales', {}).then((r) => { if (vivo && r && r._ok) setD(r); }); return () => { vivo = false; }; }, [dc && dc.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const libres = ((d && d.vales) || []).filter((v) => !v.usado), v = libres[0];
  const usar = async () => {
    setOcup(true); setMsg(''); setPreg(false);
    const r = await pasePost('vale-usar', { vale: v.id });
    setOcup(false);
    if (r && r._ok) { setD(r); refrescarPases(); pedirPase(); setMsg('Listo: tu Premium está prendido esta temporada.'); } else setMsg(VALE_MAL[r && r.error] || 'No se pudo usar. Prueba de nuevo.');
  };
  return (
    <li><b>Campeón de una liga</b><p>Una temporada por cada título. Se guarda en tu Inventario y la usas cuando quieras.</p>
      {v ? <p><b>Tienes {pl(libres.length, 'guardada', 'guardadas')}{v.m ? ', por ' + v.m : ''}.</b>{preg ? ' Al usarla queda prendida hasta que termine la temporada y no se puede pasar a otra.' : ''}</p> : null}
      {msg ? <p role="status"><b>{msg}</b></p> : null}
      {v && !d.premium ? (preg ? <span className="pz-vb"><Boton tono="n" chico cargando={ocup} onClick={usar}>Sí, usarla</Boton><button type="button" className="lk" onClick={() => setPreg(false)}>Guardarla</button></span>
        : <button type="button" className="lk" disabled={ocup} onClick={() => { setPreg(true); setMsg(''); }}>Usarla ahora</button>)
        : <button type="button" className="lk" onClick={() => ir('ligas')}>Ver las ligas</button>}</li>
  );
}

/** Si ya tienes Premium: hasta cuándo, y el color de tu nombre */
function Tuyo({ liga, M }) {
  const { P, prem, nivel } = M;
  const [col, setCol] = useState((P && P.color_premium) || '');
  const [msg, setMsg] = useState('');
  const nColor = (prem.find((p) => p[2] === 'color') || [7])[0];
  const elegir = async (c) => { setMsg(''); const d = await pasePost('pase-color', { color: c }); if (d && d._ok) { setCol(c); pedirPase(); } else setMsg('No se pudo: prueba de nuevo.'); };
  const pr = P.premium || {};
  return (
    <div className="pz-ty">
      {pr.hasta ? <p>{pr.prueba ? 'Es tu prueba: dura' : 'Lo tienes'} hasta el <b>{liga.dia(new Date(pr.hasta).toISOString())}</b>.</p> : null}
      {nivel >= nColor && (P.colores || []).length ? (
        <div className="pz-cl" role="group" aria-label="El color de tu nombre"><span>El color de tu nombre{col ? '' : ': elige uno'}</span>
          {P.colores.map((c) => <button key={c} type="button" style={{ background: c }} aria-label={'Tu nombre en ' + c} aria-pressed={c === col} onClick={() => elegir(c)} />)}</div>
      ) : null}
      {msg ? <p role="alert"><b>{msg}</b></p> : null}</div>
  );
}

/** Tres marcos puestos, en las tarjetas de quien mira. Si no tiene las tres, en las del primero que completó el Pase */
function Marcos({ liga, M }) {
  const yo = liga.yo && liga.yo.k;
  const tres = ['temporada', 'competitivo', 'servidor'];
  const salon = ((M.pub && M.pub.salon && M.pub.salon[M.temp]) || []).map((x) => x[0]);
  const k = [yo].concat(salon).find((x) => x && liga.existe(x) && tres.every((c) => liga.cartaUrl(x, c)));
  return (
    <div className="ps-p2">{[['temporada', 'premium', 'Marco Premium'], ['competitivo', 'plata', 'Marco Plata'], ['servidor', 'oro', 'Marco Oro']].map(([c, t, n]) => {
      const src = k ? liga.cartaUrl(k, c) : img(liga, 'm-ej');
      return <figure key={c}><span className="ps-mz"><ConMarco m={['t1:' + t, 'camiseta', 0]} cual={c} ancho={300} src={src}><img src={src} alt="" loading="lazy" /></ConMarco></span><figcaption>{n}</figcaption></figure>;
    })}</div>
  );
}
const masVeces = (L) => { const q = {}; L.forEach((x) => { q[x] = (q[x] || 0) + 1; }); return Number(Object.keys(q).sort((a, b) => q[b] - q[a])[0]) || 0; };

export function Premium({ liga, dc, M, ir }) {
  const { P, prem, tiene, miembro, N } = M;
  const cel = useAngosta(740);
  // en el celular son tres títulos que se abren; el primero, lo que se pide hoy, ya viene abierto
  const [abre, setAbre] = useState(() => new Set([0]));
  if (!prem.length) return null;
  const esp = prem.filter((p) => p[2]).length;
  const marcos = prem.filter((p) => p[2] === 'marco');
  const boost = (P && P.boost) || (M.cfg && M.cfg.boost) || 20;
  const mas = masVeces(prem.map((p) => p[1] || 0));
  const K = (n, d, t, a) => <li key={n}><b>{n}</b><p>{d}</p><button type="button" className="lk" onClick={() => ir(a)}>{t}</button></li>;
  const G = [
    ['Pídelo hoy', 2, <Fragment key="a"><Sorteo liga={liga} dc={dc} miembro={miembro} tiene={tiene} ir={ir} /><Prueba dc={dc} P={P} ir={ir} /></Fragment>],
    ['Gánalo compitiendo', 4, <Fragment key="b">{K('Evento de Nuevos', 'Compite en uno en DRA, el servidor de Under Legends, y es tuyo toda la temporada.', 'Ver los eventos', 'eventos')}<DeLiga dc={dc} ir={ir} />
      {K('Eventos que regalan Pase', 'Algunos eventos de los servidores Tier 1 se lo dan a su campeón.', 'Ver los eventos', 'eventos')}
      {K('Cierra la temporada arriba', 'El #1 del Competitivo, el #1 de la Temporada y los tres primeros de la Superliga y de la Clausura ganan el Premium de la próxima temporada.', 'Ver la Superliga', 'ligas')}</Fragment>],
    ['Ayuda a la Liga', 2, <Fragment key="c">{K('Staff de la web', 'Es tuyo mientras sigas activo ayudando en la página.', 'Postularme', 'postula')}{K('Recibidor de DRA', 'Recibe a tres personas nuevas que compitan en los 14 días siguientes.', 'Postularme', 'postula')}</Fragment>],
  ];
  return (
    <section className="ps-pr" id="pspr" aria-labelledby="psp1"><div className="an">
      <div className="ps-p1"><h2 className="gr" id="psp1">{tiene ? 'Ya tienes Premium' : 'Con Premium ganas las dos filas'}</h2>
        <ul className="ps-pl">
          <li><b className="gr">{esp}</b><span>premios sólo para ti, repartidos por toda la gira{mas ? ', y ' + num(mas) + ' Puntos más en cada nivel hasta el ' + N : ''}. {tiene ? 'Cobras también lo de los niveles que ya pasaste.' : 'Si lo consigues más tarde, cobras todo lo que ya pasaste.'}</span></li>
          <li><b className="gr">+{boost} %</b><span>de XP en cada tarea.</span></li>
          {marcos.length ? <li><b className="gr">{marcos.length}</b><span>{marcos.length === 1 ? 'marco para tus tarjetas, en el nivel ' : 'marcos para tus tarjetas, en los niveles '}{marcos.map((p) => p[0]).join(', ').replace(/, (\d+)$/, ' y $1')}.</span></li> : null}
        </ul>{tiene ? <Tuyo liga={liga} M={M} /> : null}</div>
      <Marcos liga={liga} M={M} />
      <div className="ps-p3"><h3 className="gr">{tiene ? 'Cómo lo consigue la gente' : 'Ocho formas de conseguirlo'}</h3><div className="pv">{G.map(([t, n, L], j) => {
        const no = cel && !abre.has(j);
        return <section key={t} className={no ? 'cerr' : ''}><h4 className="gr">{cel ? <button type="button" aria-expanded={!no} onClick={() => { const q = new Set(abre); if (q.has(j)) q.delete(j); else q.add(j); setAbre(q); }}>{t}<small>{n}</small></button> : t}</h4><ul hidden={no}>{L}</ul></section>;
      })}</div></div>
    </div></section>
  );
}

const CINCO = ['', '', 'Los dos primeros', 'Los tres primeros', 'Los cuatro primeros', 'Los cinco primeros'];
/** «Llegaron al 50»: los primeros en completar el Pase, en el orden en que llegaron, y a quiénes les falta poco */
export function Llegaron({ liga, M, ir }) {
  const { pub, temp, N } = M;
  const todos = Object.keys((pub && pub.n) || {}).filter((k) => pub.n[k] && pub.n[k][0] > 0 && liga.existe(k));
  const salon = ((pub && pub.salon && pub.salon[temp]) || []).map((x) => x[0]).filter((k) => liga.existe(k));
  const llegaron = salon.filter((k) => liga.cartaUrl(k, 'temporada')).slice(0, 5);
  const cerca = todos.filter((k) => pub.n[k][0] < N && salon.indexOf(k) < 0).sort((a, b) => pub.n[b][0] - pub.n[a][0]).slice(0, 5);
  if (!llegaron.length && !cerca.length) return null;
  const va = (k) => ir('r/' + encodeURIComponent(k));
  return (
    <section className="ps-sl" aria-labelledby="pss1"><div className="an">
      <div className="ps-st"><h2 className="gr" id="pss1">{llegaron.length ? 'Llegaron al ' + N : 'Nadie llegó al ' + N + ' todavía'}</h2><p>{llegaron.length > 1 ? CINCO[llegaron.length] + ' de la temporada, en el orden en que llegaron.' : llegaron.length ? 'El primero de la temporada.' : 'El primero que llegue abre esta pared.'}</p></div>
      {llegaron.length ? <ol className="ps-sc">{llegaron.map((k, i) => <li key={k}><button type="button" onClick={() => va(k)}><Tarjeta k={k} /><span className="gr">{i + 1}</span><b>{liga.nombreDe(k)}</b></button></li>)}</ol> : null}
      {cerca.length ? <div className="ps-sf"><h3 className="gr">{llegaron.length ? 'Les falta poco' : 'Los que van más arriba'}</h3><ul>{cerca.map((k) => <li key={k}><button type="button" onClick={() => va(k)}><Cara k={k} t={0} /><span><b>{liga.nombreDe(k)}</b>Nivel {pub.n[k][0]}</span></button></li>)}</ul></div> : null}
    </div></section>
  );
}
