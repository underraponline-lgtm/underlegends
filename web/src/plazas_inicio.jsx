// 📍 PLAZAS CERCA DE TI, EN EL INICIO (06/12/2026, Dlx: «asegúrate que las plazas sean visibles tanto desde el inicio y que
// tenga su ícono y todo eso, y tanto en PC y en celular»). Una franja debajo del panel con las tres plazas más cerca de ti,
// su próxima fecha y la puerta a la página. Pide `/api/plazas` recién cuando la franja se acerca a la pantalla (el Inicio
// es la página que más se abre, y el que no baja hasta acá no gasta el pedido) y usa la ubicación del botón de Plazas si
// la diste (`lg:plazas-gps`), igual que la página. Sin plazas, no se dibuja (sin dato no hay pieza).
// Vive aparte de plazas.jsx a propósito: así el Inicio no baja la página entera de Plazas.
import { useEffect, useRef, useState } from 'react';
import { Bandera, Ico } from './piezas.jsx';
import { DIAS, MESES, num } from './liga.js';
import COL_PAIS from './colores_pais.json';

const R2 = 'https://pub-70d5821d06a8432c9cffd0c102195000.r2.dev/';
const hoyET = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
const masDia = (s) => { const [a, m, d] = s.split('-').map(Number); const t = new Date(Date.UTC(a, m - 1, d + 1)); return t.toISOString().slice(0, 10); };
function cuando(f, hoy) {
  if (f === hoy) return 'Hoy';
  if (f === masDia(hoy)) return 'Mañana';
  const [a, m, d] = f.split('-').map(Number);
  const t = new Date(Date.UTC(a, m - 1, d));
  return DIAS[t.getUTCDay()].slice(0, 3) + ' ' + d + ' ' + MESES[m - 1].slice(0, 3);
}
const kmTx = (x) => (typeof x === 'number' ? (x < 5 ? 'a menos de 5 km' : 'a ' + num(x < 100 ? Math.round(x) : Math.round(x / 10) * 10) + ' km') : '');
function gps() {
  try {
    const g = JSON.parse(localStorage.getItem('lg:plazas-gps') || 'null');
    return g && Date.now() - g.t < 7 * 864e5 && Number.isFinite(g.lat) && Number.isFinite(g.lng) ? g : null;
  } catch (e) { return null; }
}

export function PnPlazas() {
  const ref = useRef(null);
  const [R, setR] = useState(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    let vivo = true, pedido = false;
    const pedir = () => {
      if (pedido) return;
      pedido = true;
      const g = gps();
      fetch('/api/plazas' + (g ? '?lat=' + g.lat + '&lng=' + g.lng : ''), { credentials: 'same-origin' })
        .then((r) => (r.ok ? r.json() : null)).then((d) => { if (vivo && d && Array.isArray(d.plazas)) setR(d); }).catch(() => {});
    };
    let io = null;
    try { io = new IntersectionObserver((xs) => { if (xs.some((x) => x.isIntersecting)) { pedir(); io.disconnect(); } }, { rootMargin: '600px 0px' }); io.observe(el); } catch (e) { pedir(); }
    return () => { vivo = false; if (io) io.disconnect(); };
  }, []);
  const hoy = hoyET();
  const plazas = R ? R.plazas.slice(0, 3) : [];
  const radio = (R && R.radio) || 150;
  const cerca = R ? R.plazas.filter((p) => typeof p.km === 'number' && p.km <= radio).length : 0;
  const prox = {};
  for (const e of (R ? R.eventos : [])) if (e.fecha >= hoy && (!prox[e.ig] || e.fecha < prox[e.ig])) prox[e.ig] = e.fecha;
  return (
    <section className={'pz-ini' + (plazas.length ? '' : ' vacio')} ref={ref} aria-labelledby={plazas.length ? 'pz-ini-t' : undefined}>
      {plazas.length ? (
        <>
          <div className="pz-ini-cab">
            <span className="pz-ini-ico" aria-hidden="true"><Ico n="plazas" t={22} /></span>
            <h3 id="pz-ini-t">Plazas cerca de ti</h3>
            <small>{cerca ? num(cerca) + (cerca === 1 ? ' plaza' : ' plazas') + ' a ' + radio + ' km de ti' : 'Las más cerca de ti'}</small>
            <a className="pz-ini-ver" href="#/plazas">Ver el mapa</a>
          </div>
          <ol className="pz-ini-l">{plazas.map((p) => {
            const col = p.col || (COL_PAIS[p.cc] || [])[0] || '#4A4A52';
            return (
              <li key={p.ig}><a href="#/plazas" style={{ '--pc': col }}>
                {p.logo ? <img className="pz-ini-logo" src={R2 + p.logo} alt="" loading="lazy" decoding="async" /> : <span className="pz-ini-logo" aria-hidden="true" />}
                <span className="pz-ini-tx"><b>{p.nombre}</b>
                  <span><Bandera cc={p.cc} cls="pz-ini-flag" />{p.ciudad}{kmTx(p.km) ? ' · ' + kmTx(p.km) : ''}</span>
                  {prox[p.ig] ? <em className={prox[p.ig] === hoy ? 'hoy' : ''}>{cuando(prox[p.ig], hoy)}</em> : <em className="sin">Sin fecha anunciada</em>}</span>
              </a></li>
            );
          })}</ol>
        </>
      ) : null}
    </section>
  );
}
