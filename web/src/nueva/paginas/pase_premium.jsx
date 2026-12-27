// El Premium del Pase: qué da, cómo se consigue (el sorteo, la prueba, competir, los vales de campeón) y, si ya lo
// tienes, lo tuyo. Y «Llegaron al 50»: los que completaron el Pase, en el orden en que llegaron.
//
// ⚠️ PREMIUM VA SIN PRECIO EN DINERO: se dice qué da y cómo se gana. Los números (cuántos premios, cuánta XP de más, qué
// marcos) salen de la fila Premium que manda el servidor.
// Las rutas son las de hoy: `/api/avisos/sorteo`, `sorteo-entrar`, `premium-prueba`, `vales`, `vale-usar` y `pase-color`.
// Copiado en chico de `Sorteo` y `Premium` de web/src/pase.jsx, `PruebaPremium` de web/src/premium_prueba.jsx y
// `ValesPremium` de web/src/vales.jsx: dibujan con el CSS de hoy y nombran la plataforma.
import { useEffect, useState } from 'react';
import { pasePost, pedirPase, refrescarPases } from '../../pase.js';
import { PaseIcono } from '../../pase_iconos.jsx';
import { PRUEBA_DIAS } from '../../../../bot/premium_regalos.js';
import { Boton, Cara, Tarjeta } from '../piezas.jsx';
import { premio, xp } from './pase_util.jsx';
import { entrar, pl, reloj, useSegundo } from './tienda_util.jsx';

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
function Sorteo({ liga, dc, miembro }) {
  const [S, setS] = useState(undefined);
  const [ocup, setOcup] = useState(false);
  const [msg, setMsg] = useState('');
  const [ver, setVer] = useState(false);
  const ahora = useSegundo(!!(S && S.sorteo && !S.resultado));
  const traer = () => pasePost('sorteo', {}).then((d) => setS(d && d.sorteo !== undefined ? d : null));
  useEffect(() => { traer(); }, [dc && dc.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const s = S && S.sorteo, res = S && S.resultado;
  if (!s) return <p>Cuando haya un sorteo programado, se entra desde aquí, gratis.</p>;
  const abierto = ahora < s.cierra;
  const entrarS = async () => {
    if (ocup) return;
    setOcup(true); setMsg('');
    const d = await pasePost('sorteo-entrar', {});
    setOcup(false);
    if (d && d._ok) setS(d);
    else setMsg(d && d.error === 'premium' ? 'El sorteo es para quien todavía no tiene Premium.' : d && d.error === 'miembro' ? 'Primero verifica tu cuenta.' : d && d.error === 'cerrado' ? 'Ya cerró.' : 'No se pudo: prueba de nuevo.');
  };
  if (res) {
    return (
      <div className="pz-so">
        {ver ? <p className="pz-sg"><Cara k={res.k} t={56} /><span>Ganó <b>{liga.nombreDe(res.k)}</b>{res.yo ? ': ¡eres tú! Tu Premium se prende solo en un rato.' : '.'}</span></p>
          : <Boton tono="n" chico onClick={() => setVer(true)}>Ver quién ganó</Boton>}
        <p>{pl(res.personas, 'entró', 'entraron')}, con {pl(res.boletos, 'boleto')} en total.</p>
      </div>
    );
  }
  return (
    <div className="pz-so">
      <p>{abierto ? <>Se sortea <b>{liga.dia(new Date(s.cuando).toISOString())}</b>. Cierra en <b>{reloj(s.cierra - ahora)}</b>.</>
        : ahora < s.cuando ? <>Ya cerró. Se sortea en <b>{reloj(s.cuando - ahora)}</b>.</> : !s.personas ? 'Nadie entró: este sorteo no se hizo.' : 'Sorteando…'}
        {' '}{pl(s.personas, 'entró', 'entraron')}, con {pl(s.boletos, 'boleto')}. Un boleto gratis, y uno más por cada semana que completes tus tareas, hasta tres.</p>
      {S.mio ? <p className="td-ok">Estás adentro con {pl(S.mio, 'boleto')}.</p>
        : abierto && S.premium ? <p>Ya tienes Premium: el sorteo es para quien todavía no lo tiene.</p>
          : abierto ? (dc ? <Boton tono="n" chico cargando={ocup} disabled={!miembro} onClick={entrarS}>{miembro ? 'Entrar al sorteo' : 'Verifícate para entrar'}</Boton> : <Boton tono="n" chico onClick={entrar}>Entrar con mi cuenta</Boton>) : null}
      {msg ? <p className="pz-mal" role="alert">{msg}</p> : null}
    </div>
  );
}

/** La prueba gratis: una vez por cuenta, para quien ya está verificado */
function Prueba({ dc, P, ir }) {
  const [ocup, setOcup] = useState(false);
  const [msg, setMsg] = useState('');
  const e = estadoPrueba(dc, P);
  if (!e || e === 'activa') return null;
  const pedir = async () => {
    if (ocup) return;
    setOcup(true); setMsg('');
    const r = await pasePost('premium-prueba', { si: true });
    setOcup(false);
    if (!(r && r._ok && r.ok)) setMsg((r && PRUEBA_MAL[r.error]) || 'No se pudo: prueba de nuevo.');
    pedirPase();
  };
  return (
    <div className="pz-fo"><h4>La prueba de {PRUEBA_DIAS} días</h4><p>{e === 'usada' ? 'Ya usaste la tuya.' : 'Una vez por cuenta, si ya estás verificado.'}</p>
      {e === 'entrar' ? <button type="button" className="td-lk" onClick={entrar}>Entrar con mi cuenta</button>
        : e === 'verificar' ? <button type="button" className="td-lk" onClick={() => ir('cuenta/verificar')}>Verificarme</button>
          : e === 'puede' ? <button type="button" className="td-lk" disabled={ocup} onClick={pedir}>{ocup ? 'Pidiéndola…' : 'Pedir mi prueba'}</button> : null}
      {msg ? <p className="pz-mal" role="alert">{msg}</p> : null}</div>
  );
}

/** Tus vales de campeón de liga: cada uno vale una temporada entera de Premium. Usarlo pide confirmar */
function Vales({ dc }) {
  const [d, setD] = useState(null);
  const [preg, setPreg] = useState('');
  const [ocup, setOcup] = useState('');
  const [msg, setMsg] = useState('');
  useEffect(() => { let vivo = true; if (dc) pasePost('vales', {}).then((r) => { if (vivo && r && r._ok) setD(r); }); return () => { vivo = false; }; }, [dc && dc.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const vales = (d && d.vales) || [];
  if (!vales.length) return null;
  const usar = async (id) => {
    setOcup(id); setMsg(''); setPreg('');
    const r = await pasePost('vale-usar', { vale: id });
    setOcup('');
    if (r && r._ok) { setD(r); refrescarPases(); pedirPase(); setMsg('Listo: tu Premium está prendido esta temporada.'); } else setMsg(VALE_MAL[r && r.error] || 'No se pudo usar. Prueba de nuevo.');
  };
  return (
    <div className="pz-va"><h3 className="td-gr">Tus vales de campeón</h3><p>Cada uno vale una temporada entera de Premium. Lo usas en ésta o lo guardas para otra.</p>
      <ul>{vales.map((v) => (
        <li key={v.id}><b>{v.m || 'Campeón de liga'}</b><span>{v.usado ? 'Ya usado' : d.premium ? 'Guardado: esta temporada ya tienes Premium' : 'Sin usar'}</span>
          {!v.usado && !d.premium ? (preg === v.id
            ? <span className="pz-vb"><Boton tono="n" chico cargando={ocup === v.id} onClick={() => usar(v.id)}>Sí, usarlo</Boton><button type="button" className="td-lk" onClick={() => setPreg('')}>Guardarlo</button></span>
            : <button type="button" className="td-lk" onClick={() => { setPreg(v.id); setMsg(''); }}>Usarlo ahora</button>) : null}</li>))}</ul>
      {preg ? <p>Al usarlo queda prendido hasta que termine la temporada y no se puede pasar a otra.</p> : null}
      {msg ? <p role="status"><b>{msg}</b></p> : null}</div>
  );
}

/** Si ya tienes Premium: desde cuándo, y el color de tu nombre */
function Tuyo({ liga, M }) {
  const { P, prem, nivel } = M;
  const [col, setCol] = useState((P && P.color_premium) || '');
  const [msg, setMsg] = useState('');
  const nColor = (prem.find((p) => p[2] === 'color') || [7])[0];
  const elegir = async (c) => { setMsg(''); const d = await pasePost('pase-color', { color: c }); if (d && d._ok) { setCol(c); pedirPase(); } else setMsg('No se pudo: prueba de nuevo.'); };
  const pr = P.premium || {};
  return (
    <div className="pz-ty"><h3 className="td-gr">{pr.prueba ? 'Tu prueba de Premium' : 'Tienes Premium'}</h3>
      <p>{pr.hasta ? 'Hasta ' + liga.dia(new Date(pr.hasta).toISOString()) + '.' : pr.desde ? 'Desde ' + liga.dia(new Date(pr.desde).toISOString()) + '.' : ''} Cobras las dos filas, nivel por nivel.</p>
      {nivel >= nColor && (P.colores || []).length ? (
        <div className="pz-cl" role="group" aria-label="El color de tu nombre"><span>El color de tu nombre{col ? '' : ': elige uno'}</span>
          {P.colores.map((c) => <button key={c} type="button" style={{ background: c }} aria-label={'Tu nombre en ' + c} aria-pressed={c === col} onClick={() => elegir(c)} />)}</div>
      ) : null}
      {msg ? <p className="pz-mal" role="alert">{msg}</p> : null}</div>
  );
}

export function Premium({ liga, dc, M, ir }) {
  const { P, prem, tiene, miembro, nivel } = M;
  if (!prem.length) return null;
  const esp = prem.filter((p) => p[2]);
  const marcos = prem.filter((p) => p[2] === 'marco');
  const boost = (P && P.boost) || 20;
  const pasados = miembro && !tiene ? prem.filter((p) => p[0] <= nivel).length : 0;
  return (
    <section className="pz-pr" id="pz-premium" aria-labelledby="pz-p1"><div className="td-an">
      <div className="pz-pg">
        <div>
          <h2 className="td-gr" id="pz-p1">Con Premium ganas las dos filas</h2>
          <dl className="pz-pn">
            <div><dt className="td-gr">{esp.length}</dt><dd>premios sólo para ti, repartidos por toda la gira, y Puntos de más en cada nivel.{pasados ? ' Si lo consigues ahora, cobras lo de los ' + pasados + ' niveles que ya pasaste.' : ' Si lo consigues más tarde, cobras todo lo que ya pasaste.'}</dd></div>
            <div><dt className="td-gr">+{boost} %</dt><dd>de XP en cada tarea.</dd></div>
            {marcos.length ? <div><dt className="td-gr">{marcos.length}</dt><dd>{marcos.length === 1 ? 'marco' : 'marcos'} para tus tarjetas, en {marcos.length === 1 ? 'el nivel ' : 'los niveles '}{marcos.map((p) => p[0]).join(', ').replace(/, (\d+)$/, ' y $1')}. Se ponen en tu <button type="button" className="td-lk" onClick={() => ir('inventario')}>Inventario</button>.</dd></div> : null}
          </dl>
        </div>
        <ol className="pz-pl" aria-label="Todo lo de la fila Premium">{esp.map((p) => <li key={p[0]}><PaseIcono p={p} prem t={36} /><b>{premio(p, true)}</b><small>Nivel {p[0]}</small></li>)}</ol>
      </div>
      {tiene ? <Tuyo liga={liga} M={M} /> : null}
      <Vales dc={dc} />
      <h3 className="td-gr pz-ph">{tiene ? 'Cómo lo consigue la gente' : 'Cómo se consigue'}</h3>
      <p className="pz-pp">No se compra con dinero: se gana.</p>
      <div className="pz-pv">
        <div><h4 className="td-gr">Pídelo hoy</h4>
          <div className="pz-fo"><h4>El sorteo</h4><Sorteo liga={liga} dc={dc} miembro={miembro} /></div>
          <Prueba dc={dc} P={P} ir={ir} />
        </div>
        <div><h4 className="td-gr">Gánalo compitiendo</h4>
          <div className="pz-fo"><h4>Evento de Nuevos</h4><p>Compite en uno en DRA, el servidor de Under Legends, y es tuyo toda la temporada.</p><button type="button" className="td-lk" onClick={() => ir('eventos')}>Ver los eventos</button></div>
          <div className="pz-fo"><h4>Eventos que lo regalan</h4><p>Algunos eventos de la Liga se lo dan a su campeón.</p></div>
          <div className="pz-fo"><h4>Campeón de una liga</h4><p>Una temporada por cada título. Se guarda como vale y lo usas cuando quieras.</p><button type="button" className="td-lk" onClick={() => ir('ligas')}>Ver las ligas</button></div>
        </div>
      </div>
    </div></section>
  );
}

/** «Llegaron al 50»: los primeros en completar el Pase, en el orden en que llegaron, y a quiénes les falta poco */
export function Llegaron({ liga, M, ir }) {
  const { pub, temp, N } = M;
  const todos = Object.keys((pub && pub.n) || {}).filter((k) => pub.n[k] && pub.n[k][0] > 0 && liga.existe(k));
  const llegaron = ((pub && pub.salon && pub.salon[temp]) || []).map((x) => x[0]).filter((k) => liga.existe(k)).slice(0, 5);
  const cerca = todos.filter((k) => pub.n[k][0] < N && llegaron.indexOf(k) < 0).sort((a, b) => pub.n[b][0] - pub.n[a][0]).slice(0, 5);
  if (!llegaron.length && !cerca.length) return null;
  return (
    <section className="pz-sl" aria-labelledby="pz-s1"><div className="td-an">
      {llegaron.length ? (
        <>
          <div className="pz-st"><h2 className="td-gr" id="pz-s1">Llegaron al {N}</h2><p>{llegaron.length === 1 ? 'El primero de la temporada.' : 'Los ' + llegaron.length + ' primeros de la temporada, en el orden en que llegaron.'}</p></div>
          <ol className="pz-sc">{llegaron.map((k, i) => (
            <li key={k}><Tarjeta k={k} chica onClick={() => ir('r/' + encodeURIComponent(k))} /><p><b className="td-gr">{i + 1}</b><span>{liga.nombreDe(k)}</span></p></li>))}</ol>
        </>
      ) : <div className="pz-st"><h2 className="td-gr" id="pz-s1">Nadie llegó al {N} todavía</h2><p>El primero que llegue abre esta pared.</p></div>}
      {cerca.length ? (
        <div className="pz-sf"><h3 className="td-gr">{llegaron.length ? 'Les falta poco' : 'Los que van más arriba'}</h3>
          <ul>{cerca.map((k) => <li key={k}><button type="button" onClick={() => ir('r/' + encodeURIComponent(k))}><Cara k={k} t={56} /><span><b>{liga.nombreDe(k)}</b><small>Nivel {xp(pub.n[k][0])}</small></span></button></li>)}</ul></div>
      ) : null}
    </div></section>
  );
}
