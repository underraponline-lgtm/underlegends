// La gira del Pase: las paradas de hoy (la plaza, el bar, el club, el teatro, el estadio y el Cielo), los diez niveles de
// cada una con su premio gratis y su premio Premium, tu gente en la pista, el Cielo y el drop del día.
//
// ⚠️ LAS PARADAS SON LAS QUE HOY EXISTEN (`GIRA` de web/src/pase_gira.jsx). Aquí no hay ninguna de otra temporada.
// ⚠️ Los premios de la pista se cobran solos al subir: no hay botón de reclamar, porque no existe esa ruta. Lo único que
// se cobra a mano es el Cielo (`/api/avisos/pase-cielo`) y el drop del día (`/api/avisos/pase-dia`), como hoy.
// El drop se abre con la animación de hoy (`abrirConEscenario()` de web/src/drops.jsx).
// Copiado en chico de `Cielo` (web/src/pase_cielo.jsx) y `DropDia` (web/src/pase_dia.jsx): dibujan con el CSS de hoy.
import { useEffect, useRef, useState } from 'react';
import { aQuienSigo } from '../../liga.js';
import { pasePost, pedirPase } from '../../pase.js';
import { PaseIcono } from '../../pase_iconos.jsx';
import { GIRA, fechaDe } from '../../pase_gira.jsx';
import { abrirConEscenario, pedirDrops } from '../../drops.jsx';
import { Boton, Cara } from '../piezas.jsx';
import { W, premio, premioChico, xp } from './pase_util.jsx';
import { entrar, medianocheEste, pl, reloj, useSegundo } from './tienda_util.jsx';

const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

/** Una casilla de la pista: lo que da ese nivel en una fila */
function Casilla({ p, prem, ya, cerrada }) {
  if (!p) return <div className="pz-ca pz-ca0" />;
  return (
    <div className={'pz-ca' + (prem ? ' pz-cp' : '') + (ya ? ' pz-ya' : '') + (cerrada ? ' pz-ce' : '')} title={premio(p, prem)}>
      <PaseIcono p={p} prem={prem} t={40} />
      <b>{premioChico(p, prem)}</b>
      <span className="td-ocu">{premio(p, prem)}{ya ? ', cobrado' : cerrada ? ', con Premium' : ''}</span>
    </div>
  );
}

/** Tu gente en la pista: a quién sigues, con su nivel. Tocas a alguien y la gira va a su parada */
function TuGente({ liga, pub, N, alIr }) {
  const sigo = aQuienSigo();
  const ks = (Array.isArray(sigo) ? sigo : sigo && typeof sigo.forEach === 'function' ? Array.from(sigo) : Object.keys(sigo || {}))
    .filter((k) => pub && pub.n && pub.n[k] && pub.n[k][0] > 0 && liga.existe(k)).sort((a, b) => pub.n[b][0] - pub.n[a][0]).slice(0, 12);
  if (!ks.length) return null;
  return (
    <div className="pz-tg">
      <h3 className="td-gr">Tu gente</h3><p>A quien sigues, y en qué nivel va. Toca a alguien y vas a su parada.</p>
      <ul>{ks.map((k) => <li key={k}><button type="button" onClick={() => alIr(Math.min(N, pub.n[k][0]))}><Cara k={k} t={48} /><span><b>{liga.nombreDe(k)}</b><small>Nivel {pub.n[k][0]}</small></span></button></li>)}</ul>
    </div>
  );
}

/** El Cielo: los niveles de más después del último. Cada uno da un Drop; se cobran con un botón */
function Cielo({ M, ir }) {
  const { P, cfg, miembro, N } = M;
  const c = cfg && cfg.cielo;
  const [local, setLocal] = useState(null);
  const [ocup, setOcup] = useState(false);
  const [msg, setMsg] = useState('');
  const Zp = miembro && P && P.cielo ? P.cielo : null;
  useEffect(() => { setLocal(null); }, [Zp]);
  const Z = local || Zp;
  if (!c && !Z) return <p className="pz-ci">Después del nivel {N} la pista sigue.</p>;
  const paso = Z ? Z.de : c[0], cada = Z ? Z.cada : c[1], max = Z ? Z.max : c[3];
  const desde = (Z && Z.desde) || N;
  const llego = !!(Z && miembro && P.nivel >= desde);
  const pend = llego ? Math.max(0, Z.pendientes || 0) : 0;
  const cobrar = async () => {
    if (ocup) return;
    setOcup(true); setMsg('');
    const d = await pasePost('pase-cielo', {});
    setOcup(false);
    if (d && d._ok && d.ok) {
      if (d.cielo) setLocal(d.cielo);
      setMsg('Cobrado: ' + [d.drops ? pl(d.drops, 'Drop', 'Drops') : '', d.cofres ? pl(d.cofres, 'cofre', 'cofres') : ''].filter(Boolean).join(' y ') + '. Están en tus Drops.');
      try { pedirDrops(); } catch (e) { /* sola */ }
      pedirPase();
    } else { if (d && d.cielo) setLocal(d.cielo); setMsg('No se pudo cobrar: prueba de nuevo.'); }
  };
  return (
    <div className="pz-ci">
      <h3 className="td-gr">El Cielo{llego ? ', nivel ' + (desde + Z.n) : ''}</h3>
      <p>{llego ? (Z.n >= max ? 'Llegaste al techo del Cielo: los ' + xp(max) + ' niveles.' : <>Te faltan <b>{xp(Math.max(0, paso - Z.lleva))} de XP</b> para el {desde + Z.n + 1}.</>)
        : <>La pista no termina en el {desde}: cada {xp(paso)} de XP de más es un nivel del Cielo, hasta {xp(max)}.</>}
        {' '}Cada nivel da <b>un Drop</b>{cada > 0 ? <>, y cada {cada}, también un cofre</> : null}. Igual con o sin Premium.</p>
      {llego && pend ? <Boton tono="v" chico cargando={ocup} onClick={cobrar}>{pend === 1 ? 'Cobrar 1 nivel' : 'Cobrar ' + xp(pend) + ' niveles'}</Boton> : null}
      {msg ? <p role="status"><b>{msg}</b> <button type="button" className="td-lk" onClick={() => ir('pase/drops')}>Ir a tus Drops</button></p> : null}
    </div>
  );
}

/** El drop del día del Pase: uno cada día, y el domingo uno mejor si abriste los seis de la semana */
export function DropDia({ M, dc, ir }) {
  const { P, miembro } = M;
  const d = P && P.dia;
  const [est, setEst] = useState('');
  const [res, setRes] = useState(null);
  const va = useRef(false);
  const ahora = useSegundo(!!d);
  const dia = d ? d.dia : '';
  useEffect(() => { setRes(null); setEst(''); }, [dia]);
  if (dc && miembro && !d) return null;
  const ya = !!(d && d.ya) || !!res;
  const star = d ? !!d.star : false;
  const abrir = (e) => {
    if (va.current || !d || d.ya) return;
    va.current = true; setEst('abre');
    let j0 = null;
    const item = { id: 'pdia:' + d.dia, tipo: star ? 'star' : 'drop', min: star ? 2 : 0, origen: (star ? 'star:' : '') + 'pdia:' + d.dia };
    const pedir = () => (W.conCuenta ? W.conCuenta('/api/avisos/pase-dia', {}).catch(() => null) : Promise.resolve(null)).then((j) => { j0 = j; return j; });
    const listo = () => { va.current = false; if (j0 && j0.ok) { setRes(j0); setEst(''); } else setEst('mal'); pedirPase(); try { pedirDrops(); } catch (er) { /* sola */ } };
    abrirConEscenario(e.currentTarget, item, pedir, listo).catch(() => { va.current = false; setEst('mal'); });
  };
  const a = d ? d.abierto || res : null;
  return (
    <section className="pz-d0" aria-label="El drop del día"><div className="td-an"><div className="pz-dd">
      <div><h3 className="td-gr">{star ? 'Tu Star Dragon de hoy' : 'Drop del día'}</h3>
        <p>{!dc ? 'Uno cada día, y el domingo un Star Dragon. Entra con tu cuenta para abrirlo.' : !miembro ? 'Uno cada día, y el domingo un Star Dragon. Es para quien ya está verificado.'
          : ya ? <>Ya abriste el de hoy.{a && a.nombre ? <> Te salió {a.puntos ? '+' + xp(a.puntos) + ' Puntos' : a.titulo ? 'el título «' + a.titulo + '»' : 'un premio'}.</> : null} El próximo, en <b>{reloj(medianocheEste(ahora) - ahora)}</b>.</>
            : est === 'mal' ? 'No se pudo abrir: prueba de nuevo.' : d.star_semana ? 'Abre uno cada día y el domingo sale un Star Dragon.' : 'Te espera. Ábrelo antes de la medianoche del este.'}</p></div>
      {d ? <ol aria-label="Tu semana">{DIAS.map((t, i) => { const hecho = !!d.semana[i] || (i === d.i && !!res); return <li key={t} className={(hecho ? 'pz-ya' : '') + (i === d.i ? ' pz-hoy' : '')}><span className="td-ocu">{hecho ? 'Abierto: ' : ''}</span>{t}</li>; })}</ol> : null}
      {!dc ? <Boton tono="v" chico onClick={entrar}>Entrar</Boton> : !miembro ? <Boton tono="v" chico onClick={() => ir('cuenta/verificar')}>Verificarme</Boton>
        : ya ? null : <Boton tono="v" chico cargando={est === 'abre'} onClick={abrir}>Abrir</Boton>}
    </div></div></section>
  );
}

/** La gira: las paradas y los niveles de la elegida. `irA`: un nivel pedido desde afuera (lo que viene, tu gente) */
export function Gira({ liga, M, ir }) {
  const { libres, prem, nivel, N, tiene, miembro, a, pub, cfg } = M;
  const sigN = Math.min(N, nivel + 1);
  const hayCielo = !!((cfg && cfg.cielo) || (M.P && M.P.cielo));
  const paradas = GIRA.slice(0, Math.max(1, Math.ceil(N / 10)));
  const [parada, setParada] = useState(() => fechaDe(sigN));
  const caja = useRef(null);
  useEffect(() => { setParada(miembro && nivel >= N && hayCielo ? paradas.length : fechaDe(sigN)); }, [sigN, miembro]); // eslint-disable-line react-hooks/exhaustive-deps
  // en el teléfono la fila se pasa con el dedo: arranca en tu nivel
  const fila = useRef(null);
  useEffect(() => { const c = fila.current; const el = c && c.querySelector('.pz-si'); if (el && c.scrollWidth > c.clientWidth) c.scrollLeft = Math.max(0, el.offsetLeft - 90); }, [parada, sigN]);
  const premDe = {};
  prem.forEach((p) => { premDe[p[0]] = p; });
  const enCielo = parada >= paradas.length;
  const v = paradas[Math.min(parada, paradas.length - 1)];
  const desde = parada * 10 + 1, hasta = Math.min(N, parada * 10 + 10);
  const niveles = [];
  for (let n = desde; n <= hasta && !enCielo; n++) niveles.push(n);
  const faltan = Math.max(0, hasta - nivel);
  const ultimo = libres[hasta - 1];
  const irNivel = (n) => { setParada(fechaDe(n)); const el = caja.current; if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' }); };
  if (!libres.length) return null;
  return (
    <section className="pz-gi" aria-labelledby="pz-g1" style={{ '--pz-c': enCielo ? '#bff4ff' : v.c, '--pz-f': enCielo ? '#0d1a24' : v.f }} ref={caja}><div className="td-an">
      <div className="pz-gt"><h2 className="td-gr" id="pz-g1">La gira</h2>
        <p className="td-gr pz-gn">{enCielo ? 'El Cielo' : v.n}</p>
        {enCielo ? null : <p className="pz-gd">{v.d}. {miembro ? (faltan ? <>Te faltan <b>{pl(faltan, 'nivel', 'niveles')}</b> para completarla.</> : <b>La completaste.</b>) : 'Niveles ' + desde + ' al ' + hasta + '.'}
          {ultimo && ultimo[2] ? <> Al final, {premio(ultimo).replace(/^./, (x) => x.toLowerCase())}.</> : null}</p>}
      </div>
      {enCielo ? <Cielo M={M} ir={ir} /> : (
        <div className="pz-pi" ref={fila} role="group" aria-label={'Niveles ' + desde + ' al ' + hasta}>
          <div className="pz-pf"><span className="pz-fg">Gratis</span><span /><span className="pz-fp">Premium{tiene ? '' : ', con candado'}</span></div>
          {niveles.map((n) => {
            const ya = miembro && n <= nivel, sig = miembro && n === nivel + 1;
            return (
              <div key={n} className={'pz-co' + (ya ? ' pz-ya' : '') + (sig ? ' pz-si' : '')}>
                <Casilla p={libres[n - 1]} ya={ya} />
                <b className="pz-nn td-gr">{n}{sig && a ? <small>Faltan {xp(a.falta)} de XP</small> : null}</b>
                <Casilla p={premDe[n]} prem ya={ya && tiene} cerrada={!tiene} />
              </div>
            );
          })}
        </div>
      )}
      <div className="pz-pa" role="group" aria-label="Las paradas de la gira">
        {paradas.map((x, i) => { const d0 = i * 10 + 1, h0 = Math.min(N, i * 10 + 10); return (
          <button key={x.k} type="button" aria-pressed={i === parada} style={{ '--pz-c': x.c }} onClick={() => setParada(i)}>
            <b className="td-gr">{x.n}</b><small>{d0} al {h0}{miembro && nivel >= h0 ? ', listo' : ''}</small></button>); })}
        {hayCielo ? <button type="button" aria-pressed={enCielo} style={{ '--pz-c': '#bff4ff' }} onClick={() => setParada(paradas.length)}><b className="td-gr">El Cielo</b><small>Después del {N}</small></button> : null}
      </div>
      <TuGente liga={liga} pub={pub} N={N} alIr={irNivel} />
    </div></section>
  );
}
