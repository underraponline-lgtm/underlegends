// 🎉 «LO QUE TE PASÓ» (maqueta final_27, el Lobby): al entrar salta UNA sola por día, la más importante, y cada cosa una vez en la
// vida. El orden: ganaste un evento o subiste de nivel, salió tu tarjeta, tu batalla ya tiene video, se acaba tu Premium.
//
// ⚠️ TODO SALE DE DATO REAL: el muro (`campeon`, `tarjeta`, `short`, con las claves de quién) y tu Pase. Lo de hace más de
// `DIAS` no se cuenta: no es noticia.
// ⚠️ Lo visto del video y del nivel se guarda donde ya lo guarda la página de hoy (`lg:tuvideo-visto`, `lg:pase-visto`), que
// sigue a tu cuenta: lo que viste en una no te vuelve a saltar en la otra. Lo demás, en `lg:paso-visto`.
// ⚠️ Quien está en sus primeros pasos ya tiene su camino, que le cuenta lo mismo (`camino.jsx`): a esa persona no le salta.
import { useEffect, useMemo, useState } from 'react';
import { limpio, num, siglaDe } from '../../liga.js';
import { PaseIcono, premioCorto } from '../../pase_iconos.jsx';
import { tusVideos } from '../../tu_video.jsx';
import { usarCss } from '../../css.js';
import { Boton, Escudo } from '../piezas.jsx';
import { Tiras, Ventana } from '../ventana.jsx';
import { cerrarLaDeHoy, quiereCamino, unaPorDia, useCuentaLeida } from '../una_dia.js';
import { cargaTapa } from '../../tapa.js';
import { pedirRef } from '../../referidos.js';
import css from './lobby_paso.css?inline';

const DIA = 864e5, DIAS = 5;
const WEB = 'https://underlegends.pages.dev';
const lee = (k, v) => { try { return JSON.parse(localStorage.getItem(k) || 'null') || v; } catch (e) { return v; } };
const guarda = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* puede volver a salir */ } };
const VISTO = 'lg:paso-visto';
const CARTA = { servidor: 'Servidor', temporada: 'Temporada', competitivo: 'Competitivo', pais: 'País' };
const RONDA = { octavos: 'Tus octavos ya tienen video', cuartos: 'Tus cuartos ya tienen video', semifinales: 'Tu semifinal ya tiene video', semifinal: 'Tu semifinal ya tiene video', final: 'Tu final ya tiene video' };

/** Lo más importante que le pasó y todavía no vio, o `null` */
export function loQuePaso({ liga, k, P }) {
  if (!k) return null;
  const ya = lee(VISTO, []), ahora = Date.now();
  const mio = (t) => liga.muro.filter((x) => x && x.tipo === t && Array.isArray(x.ks) && x.ks.includes(k) && ahora - Date.parse(x.t || 0) < DIAS * DIA && !ya.includes(x.id));
  const g = mio('campeon')[0];
  if (g) return { que: 'gano', id: g.id, x: g };
  if (P && P.listo && P.miembro) {
    const v = lee('lg:pase-visto', null);
    if (!v || v.temp !== P.temp || P.nivel < v.n) guarda('lg:pase-visto', { temp: P.temp, n: P.nivel });
    else if (P.nivel > v.n) return { que: 'nivel', id: 'nivel-' + P.temp + '-' + P.nivel, de: v.n };
  }
  const c = mio('tarjeta').find((x) => CARTA[x.carta]);
  if (c) return { que: 'tarjeta', id: c.id, x: c };
  const vs = tusVideos({ items: liga.muro }, k);
  if (vs.length) return { que: 'video', id: vs[0].rid, vs };
  const pr = P && P.premium && P.premium.prueba ? +P.premium.hasta || Date.parse(P.premium.hasta || '') : 0;
  if (pr && pr > ahora && pr - ahora < 2.5 * DIA && !ya.includes('premium-' + pr)) return { que: 'premium', id: 'premium-' + pr, hasta: pr };
  return null;
}

function Trae({ r2 }) {
  const [R, setR] = useState(null);
  const [c, setC] = useState(false);
  useEffect(() => { let vivo = true; pedirRef().then((x) => { if (vivo && x && x.ok) setR(x); }).catch(() => {}); return () => { vivo = false; }; }, []);
  if (!R || !R.k || !R.bien) return null;
  const copia = () => navigator.clipboard.writeText(WEB + '/i/' + encodeURIComponent(R.k)).then(() => setC(true), () => {});
  return (
    <div className="lb-si lb-in2"><img src={r2 + '/web/k-pdt.webp'} alt="" /><p><b>¿Conoces a alguien que rapee?</b>Tráelo y ganan {num(R.bien)} Puntos cada uno.<br />
      <button type="button" className="lk" onClick={copia}>{c ? 'Enlace copiado' : 'Copiar mi enlace'}</button></p></div>
  );
}

const compartir = async (texto, url, listo) => {
  try { if (navigator.share) { await navigator.share({ text: texto, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); listo(); } catch (e) { /* sin portapapeles */ }
};

function usePuntos(k, ll) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!k || !ll) return undefined;
    let vivo = true;
    fetch('/api/perfiles?k=' + encodeURIComponent(k)).then((r) => (r.ok ? r.json() : null))
      .then((j) => { const p = j && j.p && j.p[k], e = ((p && p.ev) || []).find((x) => x[0] === ll); if (vivo && e) setN(e[2] || 0); }).catch(() => {});
    return () => { vivo = false; };
  }, [k, ll]);
  return n;
}

export function VentanaPaso({ liga, ir, dc, P, d, alCerrar }) {
  usarCss('n-lobby-paso', css);
  const [cp, setCp] = useState(false);
  const k = dc.clave, r2 = liga.d.r2;
  // los puntos de esa llave, de tu perfil: `[llave, puesto, puntos]`
  const pts = usePuntos(d.que === 'gano' ? k : '', d.x && d.x.ll);
  const cerrar = () => {
    if (d.que === 'video') guarda('lg:tuvideo-visto', lee('lg:tuvideo-visto', []).filter((x) => !d.vs.some((v) => v.rid === x)).concat(d.vs.map((v) => v.rid)).slice(-300));
    else if (d.que === 'nivel') guarda('lg:pase-visto', { temp: P.temp, n: P.nivel });
    else guarda(VISTO, lee(VISTO, []).concat(d.id).slice(-60));
    cerrarLaDeHoy();
    alCerrar();
  };
  const va = (r) => () => { cerrar(); ir(r); };
  const copiado = () => setCp(true);
  const sv = (s) => (liga.svs[s] && liga.svs[s].nombre) || siglaDe(s);
  const logo = (s) => (s && liga.svs[s] ? <Escudo sv={s} t={70} /> : null);
  const base = { abierta: true, alCerrar: cerrar };
  if (d.que === 'gano') {
    const x = d.x, t = liga.cartaUrl(k, 'temporada') || liga.cartaUrl(k, 'servidor');
    return (
      <Ventana {...base} k="a" className="gn" titulo={'Ganaste ' + limpio(x.ev)} v={<><Tiras /><div className="lb-t">{t ? <img src={t} alt="Tu tarjeta" /> : logo(x.sv)}<i className="gr">Campeón</i></div></>}
        p={<><Boton onClick={va('llave/' + x.ll)}>Ver la llave</Boton><button type="button" className="lk" onClick={() => compartir('Gané ' + limpio(x.ev) + ' en Under Legends', WEB + '/freestyle-rap/llave/' + x.ll, copiado)}>{cp ? 'Enlace copiado' : 'Compartir'}</button></>}>
        <p>{x.part > 2 ? 'Entraron ' + num(x.part) + ' raperos y el último en pie fuiste tú.' : 'El último en pie fuiste tú.'}</p>
        {pts ? <div className="lb-pr">{logo(x.sv)}<p><b className="gr">+{num(pts)}</b><span>puntos, en {sv(x.sv)}</span></p></div> : <div className="lb-pr">{logo(x.sv)}<p><b className="gr">Campeón</b><span>en {sv(x.sv)}</span></p></div>}
        <Trae r2={r2} />
      </Ventana>
    );
  }
  if (d.que === 'nivel') {
    const n = P.nivel, de = P.niveles || 50, hay = (P.premios || []).filter((p) => p[0] > d.de && p[0] <= n && (p[1] || p[2]));
    const pdt = hay.reduce((s, p) => s + (p[1] || 0), 0), sig = (P.premios || []).find((p) => p[0] > n && (p[1] || p[2]));
    return (
      <Ventana {...base} k="v" titulo="Subiste de nivel" v={<div className="lb-n"><b className={'gr' + (n > 99 ? ' lg3' : '')}>{n}</b><i className="gr">Nivel nuevo</i></div>}
        p={<><Boton onClick={va('pase')}>Ver mi Pase</Boton><button type="button" className="lk" onClick={cerrar}>Listo</button></>}>
        <p>Vas en el {n} de {de} de tu Pase Rapero.</p>
        {pdt ? <div className="lb-pr"><img src={r2 + '/web/k-pdt.webp'} alt="" /><p><b className="gr">+{num(pdt)}</b><span>Puntos de Tienda</span></p></div> : null}
        {sig ? <div className="lb-si"><PaseIcono p={sig} t={58} /><p><b>En el {sig[0]} te toca {premioCorto(sig, false, true)}</b>Sigue con tus Tareas de hoy</p></div> : null}
      </Ventana>
    );
  }
  if (d.que === 'tarjeta') {
    const cual = d.x.carta, u = liga.cartaUrl(k, cual);
    return (
      <Ventana {...base} k="a" className="gn" titulo="Ya salió tu tarjeta" v={<><Tiras /><div className="lb-t">{u ? <img src={u} alt={'Tu tarjeta de ' + CARTA[cual]} /> : null}<i className="gr">Es tuya</i></div></>}
        p={<><Boton onClick={va('cuenta/tuyo')}>Ver mi tarjeta</Boton><button type="button" className="lk" onClick={() => compartir('Mi tarjeta de ' + CARTA[cual] + ' en Under Legends', WEB + '/freestyle-rap/r/' + encodeURIComponent(k), copiado)}>{cp ? 'Enlace copiado' : 'Compartir'}</button></>}>
        <p>La de {CARTA[cual]}. Cambia sola cada vez que compites.</p>
        <Trae r2={r2} />
      </Ventana>
    );
  }
  if (d.que === 'video') {
    const x = d.vs[0], ri = (x.quien || []).filter((_, i) => (x.ks || [])[i] !== k).filter(Boolean).map(limpio).join(' y '), mas = d.vs.length - 1;
    const abre = va('videos/' + x.rid);
    return (
      <Ventana {...base} k="n" className="fvi" titulo={RONDA[String(x.ronda || '').toLowerCase()] || 'Tu batalla ya tiene video'}
        v={<button type="button" className="lb-v" aria-label={'Ver tu batalla' + (ri ? ' contra ' + ri : '')} onClick={abre}>{x.portada ? <img src={x.portada} alt="" /> : null}<i className="fd-se" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M7 4.5v15L20 12z" /></svg></i></button>}
        p={<><Boton onClick={abre}>Verla</Boton><button type="button" className="lk" onClick={() => compartir('Mi batalla' + (ri ? ' contra ' + ri : ''), WEB + '/freestyle-rap/videos/' + x.rid, copiado)}>{cp ? 'Enlace copiado' : 'Compartir'}</button></>}>
        <p>{'La de ' + limpio(x.ev || 'tu evento') + (x.sv ? ', en ' + sv(x.sv) : '') + (ri ? ', contra ' + ri : '') + '.' + (mas > 0 ? ' Y tienes ' + (mas === 1 ? 'otro video' : mas + ' videos más') + ' en Videos.' : '')}</p>
      </Ventana>
    );
  }
  const q = Math.max(1, Math.round((d.hasta - Date.now()) / DIA)), cuando = new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric' }).format(new Date(d.hasta));
  return (
    <Ventana {...base} k="m" className="pr" titulo={q === 1 ? 'Te queda un día de Premium' : 'Te quedan dos días de Premium'} v={<div className="lb-e fd-se"><img src={r2 + '/web/k-insignia-premium.webp'} alt="" /></div>}
      p={<><Boton onClick={va('pase')}>Ver mis premios</Boton><button type="button" className="lk" onClick={va('pase/premium')}>¿Y después?</button></>}>
      <p>Tu prueba termina el {cuando}. Lo que ganaste se queda contigo y nadie te cobra nada.</p>
      <h3>Úsalo antes</h3>
      <ul className="lb-u"><li>Reclama la segunda fila de premios de tu Pase.</li>{P.boost ? <li>Haz tus Tareas: suben {P.boost} % más.</li> : null}<li>Entra a cualquier plaza del mapa.</li></ul>
    </Ventana>
  );
}

/**
 * La ventana del Lobby. `P`: tu Pase (`undefined` mientras llega). `alSaber(hay)`: avisa si hoy salta una de éstas, para que
 * la otra que salta sola (`Sola`) no le gane el turno del día
 */
export function LoQuePaso({ liga, ir, dc, P, alSaber }) {
  const k = dc && dc.clave;
  const [d, setD] = useState(undefined);
  const [abre, setAbre] = useState(false);
  const sabe = useCuentaLeida(), listo = !!liga.muroListo && P !== undefined && sabe;
  const que = useMemo(() => (k && listo && !quiereCamino() ? loQuePaso({ liga, k, P }) : null), [liga, k, P, listo]);
  // se decide una vez por visita, con todo en la mano; si algo no llega en 6 segundos, hoy no salta
  useEffect(() => {
    if (d !== undefined) return undefined;
    if (listo || !k) { const x = que && unaPorDia('paso-' + que.que) ? que : null; setD(x); alSaber(!!x); return undefined; }
    const t = setTimeout(() => { setD(null); alSaber(false); }, 6000);
    return () => clearTimeout(t);
  }, [listo, k, que, d]); // eslint-disable-line react-hooks/exhaustive-deps
  // detrás de la pantalla de carga no se abre, ni encima de otra ventana
  useEffect(() => {
    if (!d || abre) return undefined;
    const t = setInterval(() => {
      const h = document.getElementById('inicio-nuevo'), r = h && h.shadowRoot;
      if (!cargaTapa() && !document.hidden && r && !r.querySelector('dialog[open]')) setAbre(true);
    }, 700);
    return () => clearInterval(t);
  }, [d, abre]);
  return d && abre ? <VentanaPaso liga={liga} ir={ir} P={P} dc={dc} d={d} alCerrar={() => { setD(null); }} /> : null;
}
