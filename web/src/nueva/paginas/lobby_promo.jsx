// 📣 LA VENTANA DEL INICIO (Dlx, 29/12/2026: «que sea un pop-up el que aparece ahí al inicio, con las cosas promocionadas» y «que
// aparezca otro tipo de pop-ups, digamos, se están buscando postulaciones»). Un día sale el tema de alguien y otro, los
// servidores que buscan gente. Se baja aparte y sólo cuando va a salir.
//
// Quién sale: primero quien pagó por salir en las historias con su tema (4.000 Puntos de Tienda, `bot/extras.js`); si nadie pagó
// hoy, uno de los que se publicaron en los canales de promociones, distinto cada día y para cada persona. Nunca el tuyo.
// ⚠️ Una sola ventana sola por día (`unaPorDia()`), y las que hablan de ti van antes. A quien está en sus primeros pasos, ninguna.
import { useEffect, useMemo, useState } from 'react';
import { limpio, quienMira, siglaDe } from '../../liga.js';
import { cargaTapa } from '../../tapa.js';
import { Boton, Cara, Escudo } from '../piezas.jsx';
import { cerrada, cerrarLaDeHoy, cierra, quiereCamino, unaPorDia, useCuentaLeida } from '../una_dia.js';
import { Ventana } from '../ventana.jsx';
import { usePagadas } from '../historia_pago.jsx';

const W = window, DIA = 86400000;
const https = (u) => (/^https:\/\//i.test(String(u || '')) ? u : '');
const enlaceDe = (it) => https(it.url) || (it.vid ? 'https://www.youtube.com/watch?v=' + it.vid : '');
const semilla = (s) => [...String(s || 'a')].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
const dia = () => Math.floor((Date.now() - 5 * 3600000) / DIA);

/** La promo de hoy, `{it, k, n, paga}` o `null` */
export function promoDeHoy(liga, pagas, yo) {
  const L = liga.muroLimpio().filter((it) => it.tipo === 'promo' && !cerrada('promo:' + it.id) && enlaceDe(it) && (it.vid || https(it.img)) && !(it.ks || []).includes(yo));
  const de = (it, paga) => { const k = (it.ks || [])[0] || ''; return { it, k: k && liga.quienK(k) ? k : '', n: limpio((it.quien || [])[0] || it.de || ''), paga }; };
  const P = (pagas || []).filter((x) => x.q === 'tema').map((x) => L.find((it) => (it.ks || []).includes(x.k))).filter(Boolean), n = dia() + semilla(yo);
  if (P.length) return de(P[n % P.length], true);
  return L.length ? de(L[n % L.length], false) : null;
}

function Promo({ liga, ir, p, alCerrar }) {
  const { it, k, n } = p, [ya, setYa] = useState(''), [chica, setChica] = useState(false);
  const img = it.vid ? 'https://i.ytimg.com/vi/' + it.vid + '/' + (chica ? 'hqdefault' : 'maxresdefault') + '.jpg' : it.img;
  const abre = () => {
    if (!W.conCuenta || !W.DC || !it.id) return;
    Promise.resolve(W.conCuenta('/api/avisos/promo-vio', { id: it.id })).then((j) => { if (j && j.ok && j.pago) setYa('Ganaste ' + j.pago + ' Puntos de Tienda.'); }).catch(() => {});
  };
  return (
    <Ventana abierta alCerrar={alCerrar} k="n" className="fpr" titulo={limpio(it.tit) || 'Tema nuevo'}
      v={<a className="lb-pv" href={enlaceDe(it)} target="_blank" rel="noopener" aria-label={'Escuchar ' + (limpio(it.tit) || 'el tema')} onClick={abre}>
        <img src={img} alt="" onLoad={(e) => { if (it.vid && !chica && e.target.naturalWidth < 200) setChica(true); }} onError={() => { if (!chica) setChica(true); }} />
        <i aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M7 4.5v15L20 12z" fill="currentColor" /></svg></i></a>}
      p={<><Boton href={enlaceDe(it)} target="_blank" onClick={abre}>Escucharlo</Boton><button type="button" className="lk" onClick={() => { alCerrar(); ir('publicaciones'); }}>Ver los demás</button></>}>
      <p className="lb-pq">{k ? <Cara k={k} n={n} t={46} /> : it.sv ? <Escudo sv={it.sv} t={46} /> : null}<span><b>{n}</b>{it.sv ? 'De ' + siglaDe(it.sv) : 'De la Liga'}</span></p>
      <p role="status">{ya || (W.DC ? 'Escúchalo y ganas 50 Puntos de Tienda.' : 'Un tema de la gente de la Liga.')}</p>
      <h3>¿Tienes un tema?</h3>
      <p>Sal aquí 24 horas por 4.000 Puntos de Tienda. <button type="button" className="lk" onClick={() => { alCerrar(); ir('tienda/historias'); }}>Promocionar el mío</button></p>
    </Ventana>
  );
}

const PUESTOS = [['org', 'Organizador'], ['jur', 'Jurado'], ['host', 'Host'], ['dj', 'DJ']];
function Buscan({ liga, ir, L, alCerrar }) {
  const va = (r) => () => { alCerrar(); ir(r); };
  return (
    <Ventana abierta alCerrar={alCerrar} k="v" className="fpr" titulo={L.length === 1 ? 'Un servidor busca gente' : L.length + ' servidores buscan gente'}
      v={<div className="lb-ps">{L.slice(0, 9).map((s) => <Escudo key={s} sv={s} t={84} />)}</div>}
      p={<><Boton onClick={va('postula')}>Postularme</Boton><p>Son 500 Puntos de Tienda cada lunes y Premium.</p></>}>
      <p>{L.slice(0, 9).map(siglaDe).join(', ').replace(/, ([^,]*)$/, ' y $1')} necesitan equipo para sus eventos. Eliges a cuáles va tu pedido.</p>
      <h3>¿Qué te gustaría hacer?</h3>
      <div className="fd-op">{PUESTOS.map(([k, t]) => <button key={k} type="button" onClick={va('postula/' + k)}>{t}</button>)}</div>
    </Ventana>
  );
}

export default function AlInicio({ liga, ir }) {
  const dc = quienMira().dc, yo = String((dc && dc.clave) || ''), pagas = usePagadas();
  const [que, setQue] = useState(''), [svs, setSvs] = useState(null), [abre, setAbre] = useState(false);
  // un día de cada tres, los servidores que buscan gente (a quien ya ayuda en uno, no)
  const toca = dia() % 3 === semilla(yo) % 3;
  const sabe = useCuentaLeida(), lista = !!liga.muroListo && sabe, p = useMemo(() => (lista ? promoDeHoy(liga, pagas, yo) : null), [liga, lista, pagas, yo]);
  useEffect(() => {
    if (!toca || !dc) { setSvs([]); return undefined; }
    let vivo = true;
    fetch('/api/postular', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).then((j) => {
      const G = {};   // de qué servidor es cada uno: el número va en la dirección de su logo, como en postula.jsx
      Object.values(liga.svs || {}).forEach((s) => { const x = /\/icons\/(\d+)\//.exec((s && s.logo) || ''); if (x) G[x[1]] = s.sv; });
      const L = j && j.on && !(j.mias || []).length ? [j.dra].concat((j.destinos || []).map((d) => d.g)).map((g) => G[String(g)]).filter(Boolean) : [];
      if (vivo) setSvs([...new Set(L)]);
    }).catch(() => { if (vivo) setSvs([]); });
    return () => { vivo = false; };
  }, [toca, liga]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (que || !lista || svs === null || quiereCamino()) return;
    const x = toca && svs.length && !cerrada('buscan:' + [...svs].sort().join()) ? 'buscan' : p ? 'promo' : '';
    if (x && unaPorDia(x)) setQue(x);
  }, [lista, svs, p, toca, que]);
  // detrás de la pantalla de carga no se abre, ni encima de otra ventana
  useEffect(() => {
    if (!que || abre) return undefined;
    const t = setInterval(() => {
      const h = document.getElementById('inicio-nuevo'), r = h && h.shadowRoot;
      if (!cargaTapa() && !document.hidden && r && !r.querySelector('dialog[open]')) setAbre(true);
    }, 900);
    return () => clearInterval(t);
  }, [que, abre]);
  if (!abre) return null;
  // la ✕ vale para siempre, no por esta visita: volvía a salir cada vez que se abría la página ese día (31/12/2026)
  const cerrar = () => { cierra(que === 'buscan' ? 'buscan:' + [...svs].sort().join() : 'promo:' + p.it.id); cerrarLaDeHoy(); setAbre(false); setQue('ya'); };
  return que === 'buscan' ? <Buscan liga={liga} ir={ir} L={svs} alCerrar={cerrar} /> : que === 'promo' && p ? <Promo liga={liga} ir={ir} p={p} alCerrar={cerrar} /> : null;
}
