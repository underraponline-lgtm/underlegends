// 🏆 LO QUE VIENE EN LO PRO, EN EL COSTADO DEL RANKING GLOBAL (Dlx, 05/12/2026, a dónde va lo pro: «en los dos», dentro de
// Eventos y en el Ranking Global). Las próximas fechas de FMS, BDM Gold y DEM (`eventos_pro` de `/api/plazas`), con el
// logo de cada liga y el link a «Eventos pro» (plazas.jsx). Archivo aparte a propósito: el Ranking Global no baja el mapa
// ni la página de Plazas para esto. Sin fechas, no se dibuja. Sólo con `?prev=pro` hasta que Dlx la vea.
import { useEffect, useState } from 'react';
import { PAIS } from './liga.js';

const R2 = 'https://pub-70d5821d06a8432c9cffd0c102195000.r2.dev/';
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const verPro = () => { try { return localStorage.getItem('lg:prev-pro') === '1'; } catch (e) { return false; } };
const hoyET = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const corta = (s) => { const [a, m, d] = s.split('-').map(Number); const t = new Date(Date.UTC(a, m - 1, d)); return DIAS[t.getUTCDay()] + ' ' + d + ' ' + MESES[m - 1]; };

export function ProFechas() {
  const [R, setR] = useState(null);
  const ver = verPro();
  useEffect(() => {
    if (!ver) return undefined;
    let vivo = true;
    fetch('/api/plazas', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).then((d) => { if (vivo) setR(d); }).catch(() => {});
    return () => { vivo = false; };
  }, [ver]);
  if (!ver || !R || !Array.isArray(R.pros) || !Array.isArray(R.eventos_pro)) return null;
  const hoy = hoyET();
  const por = {};
  for (const p of R.pros) por[p.ig] = p;
  const visto = new Set();
  const evs = R.eventos_pro.filter((e) => e.fecha >= hoy && por[e.ig]).sort((a, b) => (a.fecha < b.fecha ? -1 : 1))
    .filter((e) => (visto.has(e.ig) ? false : visto.add(e.ig))).slice(0, 4);
  if (!evs.length) return null;
  return (
    <section className="gl-pro"><div className="gl-sec-t"><h3>Lo que viene en lo pro</h3><small>FMS, BDM Gold y DEM</small></div>
      <ul className="gl-pro-l">{evs.map((e) => { const p = por[e.ig]; return (
        <li key={e.ig + e.fecha}>{p.logo ? <img src={R2 + p.logo} alt="" loading="lazy" /> : <span className="gl-pro-i" aria-hidden="true" />}
          <div><b>{p.nombre}</b><span>{corta(e.fecha) + (e.fecha === hoy ? ' · hoy' : '') + ' · ' + (PAIS[p.cc] || p.cc.toUpperCase())}</span></div></li>); })}</ul>
      <a className="gl-lnk" href="#/pro">Ver todo lo pro</a>
    </section>
  );
}
