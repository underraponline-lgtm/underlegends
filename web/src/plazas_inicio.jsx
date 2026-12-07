// 📍 PLAZAS CERCA DE TI, EN EL INICIO (06/12/2026, Dlx: «asegúrate que las plazas sean visibles tanto desde el inicio y que
// tenga su ícono y todo eso, y tanto en PC y en celular»). Pide `/api/plazas` recién cuando la sección se acerca a la
// pantalla (el Inicio es la página que más se abre, y el que no baja hasta acá no gasta el pedido) y usa la ubicación del
// botón de Plazas si la diste (`lg:plazas-gps`), igual que la página. Sin plazas, no se dibuja (sin dato no hay pieza).
// 🟦 Y DESDE LA NOCHE DEL 06/12 ES SU PROPIA SECCIÓN, arriba de «Videos de la semana» y con su misma forma (Dlx: «que sea
// como así, cuadrados, paneles como videos de la semana, en su sección arriba»): el título de sección de siempre y una
// fila de fichas cuadradas con el logo de cada plaza, que se desliza en el celular. Antes era una franja dentro del panel.
// Vive aparte de plazas.jsx a propósito: así el Inicio no baja la página entera de Plazas.
import { useEffect, useRef, useState } from 'react';
import { Bandera, Ico } from './piezas.jsx';
import { DIAS, MESES, num } from './liga.js';
import COL_PAIS from './colores_pais.json';
import CSS from './css/plazas_inicio.css?inline';
import { usarCss } from './css.js';

usarCss('plazas_inicio', CSS);

const R2 = 'https://pub-70d5821d06a8432c9cffd0c102195000.r2.dev/';
//: cuántas fichas: en la compu entran las que caben en una fila; en el celular se desliza
const CUANTAS = 12;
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
  const plazas = R ? R.plazas.slice(0, CUANTAS) : [];
  const radio = (R && R.radio) || 150;
  const cerca = R ? R.plazas.filter((p) => typeof p.km === 'number' && p.km <= radio).length : 0;
  const prox = {};
  for (const e of (R ? R.eventos : [])) if (e.fecha >= hoy && (!prox[e.ig] || e.fecha < prox[e.ig])) prox[e.ig] = e.fecha;
  // ⚠️ SIN PLAZAS QUEDA UN CENTINELA DE 1 PX, no `null` ni `display:none`: el IntersectionObserver necesita algo con alto
  // para enterarse de que la sección llegó a la pantalla, y sin el pedido nunca habría plazas
  return (
    <section className={'pzr' + (plazas.length ? '' : ' vacio')} ref={ref} aria-labelledby={plazas.length ? 'pzr-t' : undefined}>
      {plazas.length ? (
        <>
          <div className="sec-t">
            <h2 id="pzr-t"><span className="pzr-ico" aria-hidden="true"><Ico n="plazas" t={20} /></span>Plazas cerca de ti</h2>
            <a href="#/plazas">Ver el mapa</a>
          </div>
          <p className="pzr-sub">{cerca ? num(cerca) + (cerca === 1 ? ' plaza' : ' plazas') + ' a ' + radio + ' km de ti' : 'Las más cerca de ti'}</p>
          <div className="pzr-rail">{plazas.map((p) => {
            const col = p.col || (COL_PAIS[p.cc] || [])[0] || '#4A4A52';
            const f = prox[p.ig];
            return (
              <a key={p.ig} className="pzr-r" href="#/plazas" style={{ '--pc': col }} aria-label={p.nombre + (p.ciudad ? ', ' + p.ciudad : '')}>
                <span className="pzr-img">
                  {p.logo ? <img alt="" loading="lazy" decoding="async" src={R2 + p.logo} /> : <span className="pzr-sin" aria-hidden="true"><Ico n="plazas" t={44} /></span>}
                  {f ? <em className={'pzr-f' + (f === hoy ? ' hoy' : '')}>{cuando(f, hoy)}</em> : null}
                </span>
                <b>{p.nombre}</b>
                <small><Bandera cc={p.cc} cls="pzr-flag" />{[p.ciudad, kmTx(p.km)].filter(Boolean).join(' · ')}</small>
              </a>
            );
          })}</div>
        </>
      ) : null}
    </section>
  );
}
