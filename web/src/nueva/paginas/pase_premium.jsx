// El Premium del Pase: qué da, cómo se consigue (el sorteo, la prueba, competir, los vales de campeón) y, si ya lo
// tienes, lo tuyo. Y «Llegaron al 50»: los que completaron el Pase, en el orden en que llegaron.
//
// ⚠️ PREMIUM VA SIN PRECIO EN DINERO: se dice qué da y cómo se gana. Los números (cuántos premios, cuánta XP de más, qué
// marcos) salen de la fila Premium que manda el servidor.
// Las rutas son las de hoy: `/api/avisos/sorteo`, `sorteo-entrar`, `premium-prueba`, `vales`, `vale-usar` y `pase-color`.
// Copiado en chico de `Sorteo` y `Premium` de web/src/pase.jsx, `PruebaPremium` de web/src/premium_prueba.jsx y
// `ValesPremium` de web/src/vales.jsx: dibujan con el CSS de hoy y nombran la plataforma.
import { PRUEBA_MAL, estadoPrueba } from '../premium.jsx';
import { Fragment, useEffect, useState } from 'react';
import { num } from '../../liga.js';
import { pasePost, pedirPase, refrescarPases } from '../../pase.js';
import { PRUEBA_DIAS } from '../../../../bot/premium_regalos.js';
import { ConMarco } from '../../marcos.jsx';
import { Boton, Cara, Tarjeta } from '../piezas.jsx';
import { img } from './pase_util.jsx';
import { entrar, pl, reloj, useSegundo } from './tienda_util.jsx';
import { useAngosta } from './videos_datos.jsx';

// los errores de `valeUsar()` (bot/avisos.js)
const VALE_MAL = { ya_premium: 'Esta temporada ya tienes Premium: éste queda guardado.', no_miembro: 'Verifícate y vuelve a usarlo. Mientras tanto, queda guardado.', usado: 'Ese ya se usó.', no_es_tuyo: 'Ese Premium es de otro perfil.',
  sin_temporada: 'La temporada todavía no arrancó. Queda guardado.' };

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
    else setMsg(d && d.error === 'quien' ? d.mensaje : d && d.error === 'premium' ? 'El sorteo es para quien todavía no tiene Premium.' : d && d.error === 'miembro' ? 'Primero verifica tu cuenta.' : d && d.error === 'cerrado' ? 'Ya cerró.' : 'No se pudo: prueba de nuevo.');
  };
  const otro = !!(s && s.premio && s.tipo !== 'premium'), libre = !tiene || (otro && s.para !== 'Quien no tiene Premium');
  const frase = otro ? 'Se sortea: ' + s.premio + '. Pueden entrar: ' + s.para.toLowerCase() + '.' : tiene ? 'No entras: ya lo tienes.' : 'Un boleto gratis y uno más por cada semana que completes tus tareas, hasta tres.';
  const cuando = !s ? (S === undefined ? '' : ' Ahora no hay ninguno abierto.') : res ? ' ' + pl(res.personas, 'entró', 'entraron') + '.'
    : abierto ? ' Cierra en ' + reloj(s.cierra - ahora) + (S.mio ? ' y tienes ' + pl(S.mio, 'boleto') : '') + '.' : ahora < s.cuando ? ' Ya cerró. Se sortea en ' + reloj(s.cuando - ahora) + '.' : !s.personas ? ' El último no se hizo: nadie entró.' : ' Sorteando.';
  return (
    <li><b>El sorteo</b><p>{frase}{libre ? cuando : ''}</p>
      {msg ? <p role="alert"><b>{msg}</b></p> : null}
      {res ? (ver ? <p className="pz-sg"><Cara k={res.k} t={56} /><span>Ganó <b>{liga.nombreDe(res.k)}</b>{res.yo ? ': ¡eres tú! ' + (otro ? 'Ya es tuyo.' : 'Tu Premium se prende solo en un rato.') : '.'}</span></p>
        : <button type="button" className="lk" onClick={() => setVer(true)}>Ver quién ganó</button>)
        : !libre || !s || !abierto ? (!dc ? <Boton tono="n" chico onClick={entrar}>Entrar</Boton> : null)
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

/**
 * 🎁 Los Premium que ganaste y no usaste: el de campeón de una liga, el del examen de quien probó la página… Cada uno vale una temporada
 * entera. Sale en el Inventario (ahí manda el aviso de que lo ganaste) y en Premium. Sin ninguno, no se dibuja.
 * ⚠️ Usarlo pide confirmar y dice cuánto le queda a la temporada: a cuatro días del cierre es tirarlo.
 */
export function PremiumGuardado({ liga, dc, ir }) {
  const [d, setD] = useState(null), [preg, setPreg] = useState(false), [ocup, setOcup] = useState(false), [msg, setMsg] = useState('');
  useEffect(() => { let vivo = true; setD(null); if (dc) pasePost('vales', {}).then((r) => { if (vivo && r && r._ok) setD(r); }); return () => { vivo = false; }; }, [dc && dc.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const libres = ((d && d.vales) || []).filter((v) => !v.usado), v = libres[0];
  if (!v && !msg) return null;
  const T = 'Temporada ' + String(liga.temp || '').replace(/^T/i, ''), fin = Date.parse(String(((liga.d || {}).fase || {}).termina || '').slice(0, 10) + 'T23:59:00-05:00'), quedan = fin ? Math.ceil((fin - Date.now()) / 864e5) : null;
  const usar = async () => {
    setOcup(true); setMsg('');
    const r = await pasePost('vale-usar', { vale: v.id });
    setOcup(false); setPreg(false);
    if (r && r._ok) { setD(r); refrescarPases(); pedirPase(); setMsg('Listo: tu Premium está prendido en la ' + T + '.'); } else setMsg(VALE_MAL[r && r.error] || 'No se pudo usar. Prueba de nuevo.');
  };
  // ya cerró, o ya lo tienes: no hay nada que tocar, queda para la que viene
  const espera = !v ? '' : d.premium ? 'Esta temporada ya tienes Premium: éste te queda para otra.' : quedan != null && quedan < 1 ? 'La ' + T + ' ya cerró: lo usas cuando arranque la próxima.' : d.miembro === false ? 'Para usarlo, primero verifícate.' : '';
  return (
    <section className="pz-gu" aria-label="Tu Premium guardado">
      <div><h2 className="gr">{!v ? 'Tu Premium' : libres.length === 1 ? 'Tienes un Premium guardado' : 'Tienes ' + num(libres.length) + ' Premium guardados'}</h2>
        <p role={msg ? 'status' : undefined}>{msg ? <b>{msg}</b> : preg ? (quedan != null && quedan <= 21 ? <><b>A la {T} {quedan === 1 ? 'le queda un día' : 'le quedan ' + quedan + ' días'}.</b> Te conviene guardarlo para la que viene.</> : 'Queda prendido hasta que termine la ' + T + ' y no se puede pasar a otra.')
          : <>{v.m ? String(v.m).replace(/\.$/, '') + '. ' : ''}Vale una temporada entera. {espera}</>}</p></div>
      {!v || (espera && d.miembro !== false) ? null : d.miembro === false ? <Boton tono="n" chico onClick={() => ir('cuenta/verificar')}>Verificarme</Boton>
        : preg ? <span className="pz-vb"><Boton tono="n" chico onClick={() => setPreg(false)}>Guardarlo</Boton><button type="button" className="lk" disabled={ocup} onClick={usar}>{ocup ? 'Prendiéndolo' : 'Usarlo igual'}</button></span>
          : <span className="pz-vb"><Boton tono="n" chico onClick={() => { setPreg(true); setMsg(''); }}>Usarlo</Boton></span>}
    </section>
  );
}

/** Hasta cuándo es tuyo el Premium, si tiene fecha */
function Tuyo({ liga, M }) {
  const pr = M.P.premium || {};
  return pr.hasta ? <div className="pz-ty"><p>{pr.prueba ? 'Es tu prueba: dura' : 'Lo tienes'} hasta el <b>{liga.dia(new Date(pr.hasta).toISOString())}</b>.</p></div> : null;
}

/** Los colores de tu nombre, para elegir (en el Inventario, «Mi nombre»): `null` si todavía no lo tienes */
export function ColorNombre({ M }) {
  const { P, prem, nivel, tiene } = M;
  const [col, setCol] = useState((P && P.color_premium) || '');
  const [msg, setMsg] = useState('');
  const nColor = (prem.find((p) => p[2] === 'color') || [7])[0];
  if (!P || !tiene || nivel < nColor || !(P.colores || []).length) return null;
  const elegir = async (c) => { setMsg(''); const d = await pasePost('pase-color', { color: c }); if (d && d._ok) { setCol(c); pedirPase(); setMsg('Listo: ya se ve así.'); } else setMsg('No se pudo: prueba de nuevo.'); };
  return (
    <><div className="pz-cl" role="group" aria-label="El color de tu nombre">
      {P.colores.map((c) => <button key={c} type="button" style={{ background: c }} aria-label={'Tu nombre en ' + c} aria-pressed={c === col} onClick={() => elegir(c)} />)}</div>
    <p className="pz-cm" role="status">{msg || (col ? 'Toca otro para cambiarlo.' : 'Toca el que quieras.')}</p></>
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
      // la liviana: acá la tarjeta se ve a 102 px (150 en una computadora) y la entera ocupa 9 MB cada una. Si no existe, la entera
      const src = k ? liga.cartaUrl(k, c, true) : img(liga, 'm-ej'), entera = k ? liga.cartaUrl(k, c) : src;
      const sinLiviana = (e) => { const i = e.currentTarget; if (i.getAttribute('src') !== entera) i.setAttribute('src', entera); };
      return <figure key={c}><span className="ps-mz"><ConMarco m={['t1:' + t, 'camiseta', 0]} cual={c} ancho={300} src={src}><img src={src} alt="" loading="lazy" onError={sinLiviana} /></ConMarco></span><figcaption>{n}</figcaption></figure>;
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
    ['Gánalo compitiendo', 4, <Fragment key="b">{K('Evento de Nuevos', 'Compite en uno en DRA, el servidor de Under Legends, y es tuyo toda la temporada.', 'Ver los eventos', 'eventos')}{K('Campeón de una liga', 'Una temporada por cada título. Se guarda en tu Inventario y la usas cuando quieras.', 'Ver las ligas', 'ligas')}
      {K('Eventos que regalan Pase', 'Algunos eventos de los servidores Tier 1 se lo dan a su campeón.', 'Ver los eventos', 'eventos')}
      {K('Cierra la temporada arriba', 'El #1 del Competitivo, el #1 de la Temporada y los tres primeros de la Clausura ganan el Premium de la próxima temporada.', 'Ver la Clausura', 'ligas/clausura')}</Fragment>],
    ['Ayuda a la Liga', 2, <Fragment key="c">{K('Staff de la web', 'Es tuyo mientras sigas activo ayudando en la página.', 'Postularme', 'postula/web')}{K('Recibidor de DRA', 'Recibe a tres personas nuevas que compitan en los 14 días siguientes.', 'Postularme', 'postula')}</Fragment>],
  ];
  return (
    <section className="ps-pr" id="pspr" aria-labelledby="psp1"><div className="an">
      <PremiumGuardado liga={liga} dc={dc} ir={ir} />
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
  const cel = useAngosta(740);
  const todos = Object.keys((pub && pub.n) || {}).filter((k) => pub.n[k] && pub.n[k][0] > 0 && liga.existe(k));
  const salon = ((pub && pub.salon && pub.salon[temp]) || []).map((x) => x[0]).filter((k) => liga.existe(k));
  const llegaron = salon.filter((k) => liga.cartaUrl(k, 'temporada')).slice(0, 5);
  const cerca = todos.filter((k) => pub.n[k][0] < N && salon.indexOf(k) < 0).sort((a, b) => pub.n[b][0] - pub.n[a][0]).slice(0, 5);
  if (!llegaron.length && !cerca.length) return null;
  const va = (k) => ir('r/' + encodeURIComponent(k));
  return (
    <section className="ps-sl" aria-labelledby="pss1"><div className="an">
      <div className="ps-st"><h2 className="gr" id="pss1">{llegaron.length ? 'Llegaron al ' + N : 'Nadie llegó al ' + N + ' todavía'}</h2><p>{llegaron.length > 1 ? CINCO[llegaron.length] + ' de la temporada, en el orden en que llegaron.' : llegaron.length ? 'El primero de la temporada.' : 'El primero que llegue abre esta pared.'}</p></div>
      {llegaron.length ? <ol className="ps-sc">{llegaron.map((k, i) => <li key={k}><button type="button" onClick={() => va(k)}><Tarjeta k={k} chica={cel && i > 1} /><span className="gr">{i + 1}</span><b>{liga.nombreDe(k)}</b></button></li>)}</ol> : null}
      {cerca.length ? <div className="ps-sf"><h3 className="gr">{llegaron.length ? 'Les falta poco' : 'Los que van más arriba'}</h3><ul>{cerca.map((k) => <li key={k}><button type="button" onClick={() => va(k)}><Cara k={k} t={0} /><span><b>{liga.nombreDe(k)}</b>Nivel {pub.n[k][0]}</span></button></li>)}</ul></div> : null}
    </div></section>
  );
}
