// Los temas de la Guía: tarjetas, puntos, Se busca y la Tienda, los TAG, página por página y organizar. El rango vive en
// guia_rangos.jsx y la semana en guia_semana.jsx.
// ⚠️ Nada empuja la página: cada cosa se muestra en un cuadro que ya tiene su lugar.
// ⚠️ Sin dato no hay pieza: si la Liga no trae los puntos, los rangos o los pesos, esa parte no se dibuja.
import { useEffect, useMemo, useRef, useState } from 'react';
import { PAIS, num } from '../../liga.js';
import { enSemanaNueva, tuto, tutoPoner } from '../../primera.js';
import { pedirNuevo } from '../../nuevos.jsx';
import PL from '../../plantilla_llave.json';
import TAGS from '../../tags_catalogo.json';
import { Cara } from '../piezas.jsx';
import { BUSCA, COMO, MIDE, NOTAS, PAGINAS, PIDE } from './guia_textos.jsx';
import { CARTAS, DURA, LLAVES, NOMBRE_CARTA, RAREZA, destino, nombreTag, puestoLargo, quienCon, rico } from './guia_util.jsx';

const W = typeof window !== 'undefined' ? window : {};
const quieto = () => !!(W.matchMedia && W.matchMedia('(prefers-reduced-motion:reduce)').matches);
const img = (liga, f) => (liga.d.r2 ? liga.d.r2 + '/web/' + f + '.webp' : '');

// ── cuatro tarjetas: se toca un número y se lee qué es ──
const RACH = 'Eventos seguidos llegando arriba de la llave: los de ahora y tu mejor marca.';
// cada número de la tarjeta: x, y, ancho y alto sobre 600 de ancho; la clave de su valor, su nombre y qué es
const PT = {
  servidor: [920, [[226, 46, 148, 150, 'sv', 'El servidor', 'Cada servidor donde compites tiene su tarjeta, con su escudo y su color.'], [434, 206, 132, 78, 'osv', 'Tu OVR ahí', 'Cuánto has hecho en ese servidor, de 40 a 99. Sólo cuenta lo de ahí.'],
    [418, 293, 146, 36, 'Nivel', 'Tu nivel ahí', 'Sube con el número de arriba. Son diez niveles, de Novato a Mito.'], [466, 344, 78, 48, 'svOro', 'Títulos', 'Eventos que ganaste en ese servidor.'],
    [466, 398, 84, 48, 'svPod', 'Podios', 'Veces que terminaste primero, segundo o tercero ahí.'], [462, 452, 92, 48, 'Racha', 'Racha', RACH],
    [442, 506, 132, 48, 'svDu', 'Duelos', 'Los que ganaste, de los que disputaste en ese servidor.'], [462, 560, 88, 48, 'svEv', 'Eventos', 'En los que participaste ahí.'],
    [130, 696, 342, 82, 'Puestos', 'Tus puestos', 'Tu puesto en tu país, en ese servidor, en tu crew y entre los de tu mismo rango.'], [192, 794, 216, 42, 'tag', 'Tu TAG', '']]],
  temporada: [876, [[38, 38, 150, 92, 'ovr', 'OVR', 'Tu número de la temporada, de 40 a 99. Mide cuánto hiciste.'], [428, 38, 138, 62, 'pos', 'Tu puesto', 'En el ranking de Temporada.'],
    [490, 112, 54, 46, 'rg', 'Tu rango', 'Sale de tu Score, y es la misma letra en todas tus tarjetas.'], [66, 170, 90, 148, 'pais', 'Tu país y tu crew', 'La bandera de tu país y, debajo, el logo de tu crew.'],
    [96, 528, 160, 48, 'pts', 'PTS', 'Los puntos que sumaste en toda la temporada.'], [362, 528, 118, 48, 'ev', 'EVT', 'Eventos en los que participaste.'],
    [118, 590, 112, 48, 'pod', 'POD', 'Podios: veces que terminaste primero, segundo o tercero.'], [366, 590, 112, 48, 'MIS', 'MIS', 'Misiones de la semana que cumpliste.'],
    [104, 652, 142, 48, 'rch', 'RCH', RACH], [354, 652, 136, 48, 'mw', 'MW', 'Se busca: a cuántos cazaste y cuántas veces te cazaron.'], [186, 794, 204, 42, 'tag', 'Tu TAG', '']]],
  competitivo: [928, [[48, 152, 140, 90, 'sc', 'Score', 'Qué tan bien compites, de 0 a 100. De aquí sale tu rango.'], [50, 245, 164, 34, 'rg', 'Tu rango', 'El signo dice si estás abajo, en medio o arriba de esa letra.'],
    [485, 165, 110, 66, 'co', 'Tu puesto', 'En el ranking Competitivo.'], [485, 235, 110, 58, 'evc', 'EV', 'Eventos que cuentan para tu Score: los de servidores Tier 1 y 2.'],
    [468, 367, 127, 62, 'du', 'D', 'Duelos que ganaste, de los que disputaste.'], [485, 432, 110, 60, 'rch', 'R', RACH], [56, 570, 66, 88, 'd0', 'EFI', 'Eficiencia: tus puntos por evento.'],
    [136, 570, 66, 88, 'd1', 'CON', 'Consistencia: qué tan seguido llegas a semifinal o más.'], [216, 570, 66, 88, 'd2', 'DOM', 'Dominancia: los eventos que ganas, de los que disputas.'],
    [298, 570, 66, 88, 'd3', 'RCH', 'Tu mejor racha de eventos seguidos en semifinal o más.'], [379, 570, 66, 88, 'd4', 'DIV', 'Diversidad: tus puntos repartidos entre varios servidores.'],
    [460, 570, 70, 88, 'wr', 'WR', 'El porcentaje de duelos que ganas.'], [254, 662, 74, 74, 'pa', 'Tu país', 'Tu puesto entre los raperos de tu país.'], [210, 747, 160, 42, 'tag', 'Tu TAG', '']]],
  pais: [799, [[32, 92, 96, 62, 'on', 'OVR Nacional', 'De 40 a 99. Sale de tu Score y del de los cinco mejores de tu país.'], [36, 178, 84, 92, 'pa', 'País', 'Tu puesto entre los raperos de tu país.'],
    [36, 281, 84, 92, 'Rango', 'Rango', 'Tu puesto entre todos los que tienen tu misma letra.'], [212, 532, 86, 40, 'EVN', 'EVN', 'Eventos en los que te cruzaste con alguien de tu país.'],
    [428, 532, 102, 40, 'EVI', 'EVI', 'Eventos en los que te cruzaste con alguien de otro país.'], [210, 586, 88, 40, 'COM', 'COM', 'Compatriotas a los que venciste.'],
    [402, 582, 154, 46, 'TOP', 'TOP', 'El mejor rival de otro país que venciste, con su puesto allá.'], [192, 638, 122, 42, 'DNA', 'DNA', 'Duelos que ganaste contra gente de tu país, de los que disputaste.'],
    [406, 634, 142, 42, 'DIN', 'DIN', 'Duelos que ganaste contra gente de otros países, de los que disputaste.'], [264, 712, 206, 46, 'tag', 'Tu TAG', '']]],
};
const corto = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '').replace('.', ',') + 'M' : n >= 1000 ? Math.floor(n / 1000) + 'K' : String(n || 0));

/** Los números de esa persona, los que la página ya trae. Lo que no trae queda con su sigla */
function valores(liga, P, k, carta, tags) {
  const f = liga.T[k] || {}, p = (P && P.p && P.p[k]) || {}, E = (P && P.e) || {}, v = {};
  const pon = (c, x) => { if (x != null && x !== '' && !Number.isNaN(x)) v[c] = String(x); };
  pon('sv', f.sv && ((liga.svs[f.sv] || {}).sigla || f.sv)); pon('osv', f.osv); pon('ovr', f.ovr); pon('pos', f.pos && '#' + f.pos); pon('rg', f.rg); pon('pais', PAIS[f.cc]);
  if (f.pts) pon('pts', corto(f.pts));
  pon('ev', f.ev); pon('pod', f.pod); if (Array.isArray(f.rch)) pon('rch', f.rch.join('/')); if (f.caz != null) pon('mw', (f.caz || 0) + '/' + (f.czd || 0));
  if (f.sc) pon('sc', Math.round(f.sc)); const rk = p.rk || {};
  pon('co', rk.co && '#' + rk.co[0]); pon('pa', rk.pa && '#' + rk.pa[0]); pon('evc', ((((p.req || {}).competitivo || [])[0]) || [])[0]);
  if (Array.isArray(f.du)) pon('du', f.du.join('/')); (p.dm || []).slice(0, 5).forEach((x, i) => pon('d' + i, x)); if (f.wr) pon('wr', Math.round(parseFloat(f.wr))); pon('on', f.on);
  const ahi = (p.ev || []).filter((x) => E[x[0]] && E[x[0]][1] === f.sv);
  if (ahi.length) {
    pon('svEv', ahi.length); pon('svOro', ahi.filter((x) => x[1] === 'Campeón').length); pon('svPod', ahi.filter((x) => /^(Campeón|Subcampeón|Tercero)$/.test(x[1])).length);
    const du = (p.du || []).filter((x) => E[x[0]] && E[x[0]][1] === f.sv);
    if (du.length) pon('svDu', du.filter((x) => x[2]).length + '/' + du.length);
  }
  const it = tags && tags[k] ? ((TAGS.cat || {})[carta] || [])[tags[k][['temporada', 'competitivo', 'servidor', 'pais'].indexOf(carta)]] : null;
  if (it) { const t = nombreTag(it[0]).replace(/^[^\p{L}\p{N}]+/u, '').toLowerCase(); pon('tag', t.charAt(0).toUpperCase() + t.slice(1)); v.tagD = it[2]; }
  return v;
}
const Flecha = ({ d }) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" aria-hidden="true"><path d={d ? 'M4 12h15M13 5l7 7-7 7' : 'M20 12H5M11 5l-7 7 7 7'} /></svg>;

export function Tarjetas({ liga, P, tags, pide }) {
  const [[tt, i], setSel] = useState(['servidor', 1]);
  useEffect(() => { if (pide) setSel([pide.v, pide.v === 'servidor' ? 1 : 0]); }, [pide]);
  const TO = useMemo(() => CARTAS.map(([c, n]) => [c, n, quienCon(liga, c)]), [liga]);
  const V = useMemo(() => { const o = {}; TO.forEach(([c, , k]) => { o[c] = k ? valores(liga, P, k, c, tags) : {}; }); return o; }, [TO, liga, P, tags]);
  // el número más cerca del dedo, aunque no se le dé justo
  const cerca = (c, e, solo) => {
    const r = e.currentTarget.getBoundingClientRect(), z = 600 / r.width, x = (e.clientX - r.left) * z, y = (e.clientY - r.top) * z;
    let m = 1e9, k = -1;
    PT[c][1].forEach((s, j) => {
      const dx = Math.max(s[0] - x, 0, x - s[0] - s[2]), dy = Math.max(s[1] - y, 0, y - s[1] - s[3]);
      const d = Math.hypot(dx, dy) + Math.hypot(x - s[0] - s[2] / 2, y - s[1] - s[3] / 2) / 40;
      if (d < m) { m = d; k = j; }
    });
    return solo && m > 14 ? -1 : k;
  };
  const [H, L] = PT[tt], s = L[i], val = V[tt][s[4]] || (/^[A-Z]/.test(s[4]) ? s[4] : s[5].replace(/^Tus? /, '').replace(/^./, (c) => c.toUpperCase()));
  const dice = s[4] === 'tag' ? 'Tu TAG, lo más grande que has hecho.' + (V[tt].tagD ? ' Éste sale por ' + V[tt].tagD.charAt(0).toLowerCase() + V[tt].tagD.slice(1) : '') : s[6];
  return (
    <>
      <div className="gu-t"><h2 className="gr">Cuatro tarjetas con tus números</h2>
        <p>Cada una mide algo distinto y se gana distinto. <b>Toca un número y mira qué es.</b> Las pides con <code>/card</code> en el chat de tu servidor.</p></div>
      <div className="gu-ch gu-cht" id="gutt" role="group" aria-label="Qué tarjeta ver">{TO.map(([c, n]) => <button key={c} type="button" aria-pressed={c === tt} onClick={() => setSel([c, c === 'servidor' ? 1 : 0])}>{n}</button>)}</div>
      <div className="gu-ta gu-tw2" id="guta">
        {TO.map(([c, n, k], j) => (
          <article key={c} className={c === tt ? 'on' : undefined} style={{ '--i': j + 1 }}>
            <figure className={c === tt ? 'hay' : undefined} style={{ '--r': '600/' + PT[c][0] }} onClick={(e) => { const b = e.target.closest('[data-j]'); setSel([c, b && !e.detail ? Number(b.dataset.j) : cerca(c, e)]); }}
              onPointerMove={(e) => { if (e.pointerType !== 'mouse') return; const x = cerca(c, e, true); if (x >= 0 && (x !== i || c !== tt)) setSel([c, x]); }}>
              {k ? <img src={liga.cartaUrl(k, c)} alt={'La tarjeta ' + (c === 'competitivo' ? '' : 'de ') + n + ' de ' + liga.nombreDe(k, '')} decoding="async" /> : null}
              {PT[c][1].map((x, q) => <button key={q} type="button" data-j={q} aria-label={x[5] + (V[c][x[4]] ? ': ' + V[c][x[4]] : '')} style={{ left: x[0] / 6 + '%', top: (x[1] / PT[c][0]) * 100 + '%', width: x[2] / 6 + '%', height: (x[3] / PT[c][0]) * 100 + '%' }} onFocus={(e) => { if (e.target.matches(':focus-visible')) setSel([c, q]); }} />)}
              <i className="gu-ar" style={c === tt ? { left: (s[0] - 7) / 6 + '%', top: ((s[1] - 5) / H) * 100 + '%', width: (s[2] + 14) / 6 + '%', height: ((s[3] + 10) / H) * 100 + '%' } : undefined} />
            </figure>
            <div><h3 className="gr">{n}</h3><p>{MIDE[c]}</p><b>Para tenerla</b><ul>{PIDE[c].map((t) => <li key={t}>{t}</li>)}</ul></div>
          </article>
        ))}
        <div className="gu-pq" id="gupq"><b className="gr" style={{ fontSize: val.length > 8 ? 'clamp(27px,2.7vw,38px)' : val.length > 5 ? 'clamp(34px,3.5vw,50px)' : undefined }}>{val}</b><div aria-live="polite"><h4>{s[5]}</h4><p>{dice}</p></div>
          <span><button type="button" aria-label="El número anterior" onClick={() => setSel([tt, (i + L.length - 1) % L.length])}><Flecha /></button><em>{i + 1} de {L.length}</em><button type="button" aria-label="El número siguiente" onClick={() => setSel([tt, (i + 1) % L.length])}><Flecha d /></button></span></div>
      </div>
      <p className="gu-t2"><b>Con la Temporada 2 llegan dos más:</b> Histórica y Prime, con todas tus temporadas juntas.</p>
    </>
  );
}

// ── cuántos puntos da cada puesto ──
const MULT = [0.5, 1, 1.5, 2, 3, 5];
const xs = (m) => '×' + String(m).replace('.', ',');
/** A cuántos pasas con esos puntos: los de la tabla con su total, y los demás con lo que sumaron en sus eventos */
function puestoCon(liga, P) {
  const L = [];
  (liga.d.tabla || []).forEach((f) => L.push(f.pts || 0));
  Object.keys((P && P.p) || {}).forEach((k) => { if (!liga.T[k]) L.push((P.p[k].ev || []).reduce((a, x) => a + (Number(x[2]) || 0), 0)); });
  const T = L.filter((x) => x > 0).sort((a, b) => b - a), total = Number(liga.d.gente) || T.length;
  return P && P.p && T.length > 20 ? { total, de: (v) => { let n = 0; while (n < T.length && T[n] >= v) n += 1; return Math.max(0, total - n); } } : null;
}
export function Puntos({ liga, P }) {
  const G = (liga.d.guia && liga.d.guia.puntos) || null;
  const [llave, setLlave] = useState('16+');
  const [puesto, setPuesto] = useState('Campeón');
  const [mult, setMult] = useState(1);
  const pasa = useMemo(() => puestoCon(liga, P), [liga, P]);
  const hay = !!(G && G.tablas && G.tablas['16+']);
  const val = (e, p) => { const f = hay ? (G.tablas[e] || []).find((y) => y[0] === p) : null; return f ? f[1] : 0; };
  const p = val(llave, puesto) ? puesto : 'Cuartos';
  const v = Math.round(val(llave, p) * mult);
  const [ve, setVe] = useState(v);
  const era = useRef(v);
  useEffect(() => {
    const a = era.current;
    era.current = v;
    if (a === v || quieto()) { setVe(v); return undefined; }
    const t0 = performance.now();
    let r = 0;
    const f = (t) => { const k = Math.min(1, (t - t0) / 380), u = 1 - (1 - k) ** 4; setVe(Math.round(a + (v - a) * u)); if (k < 1) r = requestAnimationFrame(f); };
    r = requestAnimationFrame(f);
    return () => cancelAnimationFrame(r);
  }, [v]);
  if (!hay) return <div className="gu-t"><h2 className="gr">Cuántos puntos da cada puesto</h2><p>Ahora no pude traer la tabla de puntos. Prueba de nuevo en un rato.</p></div>;
  const orden = G.tablas['16+'].slice().sort((a, b) => b[1] - a[1]).map((y) => y[0]);
  const tope = val('16+', 'Campeón') || 1;
  const nLlave = (LLAVES.find((y) => y[0] === llave) || [])[1];
  const notas = NOTAS.map(([t, x]) => {
    if (t === 'Walk-in' && Array.isArray(G.walkin)) return [t, 'Quien entra saltándose rondas cobra ' + G.walkin.map(([r, pc], i) => pc + ' % con ' + r + (i === G.walkin.length - 1 ? ' o más' : r === 1 ? ' ronda' : '')).join(', ') + '.'];
    if (t === 'Revivido' && G.revivido != null) return [t, 'Cobra entero su primer puesto y el ' + G.revivido + ' % del final.'];
    if (t === 'Más gente, más puntos') { const a = val('16+', 'Campeón'); const b = val('4-7', 'Campeón'); return a && b ? [t, a === 2 * b ? 'Ganar una llave de 16 vale el doble que ganar una de 6.' : 'Ganar una llave de 16 o más da ' + num(a) + '. Ganar una de 4 a 7, ' + num(b) + '.'] : null; }
    return [t, x];
  }).filter(Boolean);
  return (
    <>
      <div className="gu-t"><h2 className="gr">Cuántos puntos da cada puesto</h2>
        <p>Son los de tu Temporada. <b>Arma tu resultado:</b> elige la llave, hasta dónde llegaste y el multiplicador de la semana de ese servidor.</p></div>
      <div className="gu-gp">
        <div className="gu-pu" style={{ display: 'block' }}>
          <h3>La llave</h3>
          <div className="gu-ch" id="gupe" role="group" aria-label="Raperos en la llave">{LLAVES.map(([e, n]) => <button key={e} type="button" aria-pressed={e === llave} onClick={() => setLlave(e)}>{n} raperos</button>)}</div>
          <h3>El multiplicador</h3>
          <div className="gu-ch gu-px" id="gupx" role="group" aria-label="Multiplicador de la semana">{MULT.map((m) => <button key={m} type="button" aria-pressed={m === mult} onClick={() => setMult(m)}>{xs(m)}</button>)}</div>
          <div className="gu-ga"><b className="gr" id="gufr">{num(ve)}</b><p id="gup1" aria-live="polite">puntos {COMO[p]} una llave de {nLlave}{mult === 1 ? '' : ', con el ' + xs(mult)}.</p>
            {pasa ? <p id="gup2">Con eso solo pasas a <b>{num(pasa.de(v))}</b> de los {num(pasa.total)} raperos de la Temporada.</p> : null}</div>
        </div>
        <ol className="gu-es" id="gues" aria-label="Hasta dónde llegaste">{orden.map((q) => {
          const w = val(llave, q);
          return (
            <li key={q} className={w ? undefined : 'no'} style={{ '--h': (w ? (w / tope) * 100 : 0) + '%' }}>
              <button type="button" aria-pressed={q === p} disabled={!w} onClick={() => setPuesto(q)}><span>{puestoLargo(q)}{q === 'Semifinal' ? '*' : ''}</span><i /><b className="gr">{w ? num(Math.round(w * mult)) : 'No hay'}</b></button>
            </li>
          );
        })}</ol>
      </div>
      <ul className="gu-no" id="guno">{notas.map(([t, x]) => <li key={t}><b>{t}</b>{x}</li>)}</ul>
    </>
  );
}

// ── Se busca, votar y la Tienda ──
const DM = ['Cada semana hay raperos con recompensa. El primero que le gana a uno en un evento de 8 o más cobra: suma a su Temporada, y un 10 % más a sus Puntos de Tienda. El buscado se salva si compite en 3 eventos y llega a cuartos en alguno: ahí se lleva la mitad.',
  'Cada semana se vota a quién buscar en la siguiente. El más votado, con 3 votos o más, es El Elegido. Vota quien tiene su cuenta hace más de 30 días, y nadie se vota a sí mismo.',
  'Se vota qué servidor se lleva el ×2. El más votado sale del sorteo del lunes con ×2 como mínimo. Puedes votar por el tuyo, y hacen falta 3 votos.',
  'Una moneda aparte, para la Tienda. Todos arrancan con 5.000. Se ganan cazando, con tu racha, subiendo de piedra y en los MES AWARDS, los premios de cada mes.',
  'Ponle Puntos de Tienda a la cabeza de un rapero. El primero que le gana en un evento de la Liga se los lleva. Si nadie lo caza en la semana, vuelven a ti. Nadie ve quién puso el precio.'];
export function Busca({ liga, ir }) {
  const [ab, setAb] = useState(-1);
  const B = (liga.d.mw && Array.isArray(liga.d.mw.b) ? liga.d.mw.b : []);
  const dos = B.filter((b) => b.e !== 'cazado').concat(B.filter((b) => b.e === 'cazado')).sort((a, b) => (a.e === 'cazado') - (b.e === 'cazado') || (b.v || 0) - (a.v || 0)).slice(0, 2);
  const enc = liga.d.enc || [];
  const e1 = enc.find((e) => /^mw:/.test(e.id || '') || e.tipo === 'elegido'), e2 = enc.find((e) => e.tipo === 'x2');
  // el del medio es el primero de la lista; los tres, los que se están votando
  const op = ((e1 && e1.op) || []).map((o) => (typeof o === 'string' ? o : (o && (o.n || o.k)) || '')).filter(Boolean), con = op.filter((n) => liga.avNombre && liga.avNombre(n)), // 🕳️ entre una votación y la otra no hay opciones: sin esto el texto se aplastaba en la columna del dibujo
    g3 = (op.length ? (con.length > 2 ? con : op) : B.slice(2).map((b) => b.n).filter((n) => liga.avNombre && liga.avNombre(n))).slice(0, 3),
    s3 = ((e2 && e2.op) || Object.keys(liga.svs)).filter((x) => liga.svs[x] && liga.logo(x)).sort((a, b) => ((liga.svs[b] || {}).pts || 0) - ((liga.svs[a] || {}).pts || 0)).slice(0, 3);
  const dib = [null,
    g3.length ? <div className="gu-mv v3">{[g3[1], g3[0], g3[2]].filter(Boolean).map((n) => <Cara key={n} n={n} t={0} />)}<b className="gr">{(e1 && e1.min) || 3} votos</b></div> : null,
    s3.length ? <div className="gu-mv v3 lg">{[s3[1], s3[0], s3[2]].filter(Boolean).map((x) => <img key={x} src={liga.logo(x)} alt="" loading="lazy" />)}<b className="gr">×2</b></div> : null,
    <div className="gu-mv mo" key="pdt"><img src={img(liga, 'k-pdt')} alt="" loading="lazy" /><b className="gr">5.000</b></div>,
    <div className="gu-mv pq" key="pp"><figure><Cara n="" t={0} /></figure><b className="gr">500 a 20.000</b></div>];
  return (
    <>
      <div className="gu-t"><h2 className="gr">Se busca, votar y la Tienda</h2></div>
      <div className="gu-mw" id="gumw">{BUSCA.map((x, i) => {
        const d = destino('p:' + x[4]);
        return (
          <article key={x[0]} className={i ? (ab === i ? 'ab' : undefined) : 'gra'}>
            {i ? dib[i] : <>{dos.length ? <div className="gu-bus">{dos.map((b) => <figure key={b.k || b.n}><Cara k={b.k} n={b.n} t={0} grande /><figcaption><b>{b.n}</b>{num(b.v || 0)}</figcaption></figure>)}</div> : null}{B.length ? <p className="gu-mf gr"><b>{B.length}</b><span>buscados esta semana</span></p> : null}</>}
            <div><h3 className="gr" onClick={i ? () => setAb((y) => (y === i ? -1 : i)) : undefined}>{x[0]}</h3><p>{DM[i]}</p>{d && d.ruta ? <button type="button" className={i ? 'lk' : 'bt n k'} onClick={() => ir(d.ruta)}>{x[5]}</button> : null}</div>
          </article>
        );
      })}</div>
    </>
  );
}

// ── los TAG ──
const nivelDe = (t) => Number(String(t[1]).replace(/\D/g, '')) || 0;
const TM = () => W.innerWidth < 641;
export function Tags({ liga, tags, pide }) {
  const [cual, setCual] = useState('temporada');
  const [nv, setNv] = useState(() => (TM() ? 1 : 0));
  const [sel, setSel] = useState(0);
  useEffect(() => {
    if (!pide) return;
    const [c, i] = pide.v, t = ((TAGS.cat || {})[c] || [])[i];
    setCual(c); setSel(i); setNv(TM() && t ? nivelDe(t) : 0);
  }, [pide]);
  const lista = ((TAGS.cat || {})[cual] || []).map((t, i) => [t, i]);
  const m = [0, 0, 0, 0, 0];
  lista.forEach(([t]) => { m[nivelDe(t)] += 1; });
  const vis = lista.filter(([t]) => !nv || nivelDe(t) === nv).sort((a, b) => nivelDe(a[0]) - nivelDe(b[0]) || a[1] - b[1]);
  const [t, i0] = vis.find(([, i]) => i === sel) || vis[0] || [null, -1];
  const col = ['temporada', 'competitivo', 'servidor', 'pais'].indexOf(cual);
  let n = null;
  if (tags && i0 >= 0) { n = 0; Object.values(tags).forEach((v) => { if ((v || [])[col] === i0) n += 1; }); }
  const k = quienCon(liga, cual);
  const otra = (c) => { const L = (TAGS.cat || {})[c] || []; setCual(c); setSel(0); setNv(TM() && L[0] ? nivelDe(L[0]) : 0); };
  return (
    <>
      <div className="gu-t"><h2 className="gr">Los TAG</h2>
        <p>El cartel de abajo de cada tarjeta. Sale uno solo: el primero que cumples de la lista, o el que elijas entre los que ya ganaste. El mismo hecho no sale en dos tarjetas tuyas, y en la de Servidor «Visitante ilustre» y «De visita» van antes que todos.</p></div>
      <div className="gu-tc">
        <div className="gu-ch" id="gutc" role="group" aria-label="De qué tarjeta">{[CARTAS[1], CARTAS[2], CARTAS[0], CARTAS[3]].map(([c, x]) => <button key={c} type="button" aria-pressed={c === cual} onClick={() => otra(c)}>{x} <i>{((TAGS.cat || {})[c] || []).length}</i></button>)}</div>
        <div className="gu-ch gu-tr" id="gutr" role="group" aria-label="Qué rareza">{['Todos', RAREZA.t1, RAREZA.t2, RAREZA.t3, RAREZA.t4].map((r, j) => <button key={r} type="button" className={'n' + j} aria-pressed={nv === j} onClick={() => { setNv(j); if (j) { const y = lista.find(([z]) => nivelDe(z) === j); if (y) setSel(y[1]); } }}>{r}{j ? <> <i>{m[j]}</i></> : null}</button>)}</div>
      </div>
      <div className="gu-tw">
        <div className={'gu-tp ' + (vis.length < 11 ? 'c1' : vis.length < 19 ? 'c2' : 'c3')} id="gutp">{vis.map(([x, i]) => <button key={x[0]} type="button" className={'n' + nivelDe(x)} aria-pressed={i === i0} onClick={() => setSel(i)}>{nombreTag(x[0])}</button>)}</div>
        {t ? (
          <aside className="gu-tf" id="gutf" aria-live="polite">{k ? <img src={liga.cartaUrl(k, cual, true)} alt="" loading="lazy" /> : null}
            <div><p className={'gu-pi n' + nivelDe(t)}>{nombreTag(t[0])}</p><b>{RAREZA[t[1]]}, en la tarjeta {cual === 'competitivo' ? 'Competitiva' : 'de ' + NOMBRE_CARTA[cual]}</b><p>{t[2]}</p><small>{DURA[t[3]] || ''}. {n == null ? '' : n === 1 ? 'Una persona lo tiene hoy.' : n ? n + ' personas lo tienen hoy.' : 'Hoy nadie lo tiene.'}</small></div></aside>
        ) : null}
      </div>
    </>
  );
}

// ── página por página ──
const RUTA_PAG = { ranking: 'ranking', eventos: 'eventos', tarjetas: 'inventario', pase: 'pase', tienda: 'tienda', crews: 'crews', competencias: 'competencias', publicaciones: 'publicaciones', cuenta: 'cuenta' };
const VISTAS = 'lg:guia-vistas';
const leeVistas = () => { try { const x = JSON.parse(localStorage.getItem(VISTAS)); return Array.isArray(x) ? x : []; } catch (e) { return []; } };
export function Paginas({ liga, dc, ir, pide }) {
  const [sel, setSel] = useState(0);
  const [vi, setVi] = useState(leeVistas);
  const todas = PAGINAS.length;
  const elige = (i) => {
    setSel(i);
    const k = PAGINAS[i][0];
    if (vi.includes(k)) return;
    // la primera también cuenta: es la que ya estaba abierta
    const x = Array.from(new Set(vi.concat([PAGINAS[sel][0], k]))).filter((y) => PAGINAS.some((q) => q[0] === y));
    setVi(x);
    try { localStorage.setItem(VISTAS, JSON.stringify(x)); } catch (e) { /* sin almacenamiento */ }
    // verlas todas vale lo mismo que terminar el tutorial completo: el cofre de la primera semana, que lo paga el servidor
    if (x.length === todas && enSemanaNueva() && !(tuto() || {}).completo) { tutoPoner({ completo: 1 }); if (dc && dc.id) pedirNuevo(dc, true); }
  };
  useEffect(() => { if (pide) elige(pide.v); }, [pide]); // eslint-disable-line react-hooks/exhaustive-deps
  const n = Math.max(1, vi.length), nuevo = enSemanaNueva();
  return (
    <>
      <div className="gu-t"><h2 className="gr">Página por página</h2><p id="gupr">Lo mismo que abre el botón <b className="gu-in">?</b> de cada página. {n === todas ? (nuevo ? <b>Las {todas} vistas: el Cofre de Madera, un cofre con tres Drops, es tuyo.</b> : <b>Ya viste las {todas}.</b>) : <>Llevas <b>{n} de {todas}</b>. En tu primera semana, verlas todas te da un Cofre de Madera.</>}</p></div>
      <div className="gu-pg9">
        <div className="gu-pl" id="gupl" role="group" aria-label={'Las ' + todas + ' páginas'}>{PAGINAS.map((p, i) => <button key={p[0]} type="button" className={'gr' + (vi.includes(p[0]) || i === sel ? ' ya' : '')} aria-pressed={i === sel} onClick={() => elige(i)}>{p[1]}</button>)}</div>
        <div className="gu-pv" id="gupv" aria-live="polite">{PAGINAS.map((c, i) => (
          <article key={c[0]} className={i === sel ? 'on' : undefined}>
            {liga.d.r2 ? <picture><source media="(max-width:640px)" srcSet={img(liga, 'pm-' + c[0])} /><img src={img(liga, 'pg-' + c[0])} alt={'Cómo se ve ' + c[1]} loading="lazy" /></picture> : null}
            <p className="gu-pv1">{c[2]}</p><ol>{c[3].map(([t, x]) => <li key={t}><b>{t}</b>{x}</li>)}</ol>
            <button type="button" className="bt n" onClick={() => ir(RUTA_PAG[c[0]])}>Verlo en la página</button>
          </article>
        ))}</div>
      </div>
    </>
  );
}

// ── organizas: copia esta llave ──
export function Organizar() {
  const [copiado, setCopiado] = useState(false);
  const caja = useRef(null);
  const marcar = () => { try { const r = document.createRange(); r.selectNodeContents(caja.current); const s = getSelection(); s.removeAllRanges(); s.addRange(r); } catch (e) { /* se puede seleccionar a mano */ } };
  const copiar = () => {
    const ok = () => { setCopiado(true); setTimeout(() => setCopiado(false), 2200); };
    if (navigator.clipboard) navigator.clipboard.writeText(PL.ejemplo).then(ok, marcar); else marcar();
  };
  return (
    <>
      <div><h2 className="gr">¿Organizas? Copia esta llave</h2>
        <p id="guoi">{rico(String(PL.intro || '').replace('el bot de la **Liga Global** la lee solo', 'ULAYA, el bot de la Liga, la lee sola'))}</p>
        <ol id="guor">{PL.reglas.map((r, i) => <li key={i}>{rico(r.replace('entró de walk-in', 'entró saltándose rondas'))}</li>)}</ol>
        <p id="guoc">{rico(PL.cierre + ' `/llave` te muestra cómo la leyó el bot, y al terminar cada llave te lo pregunta.')}</p></div>
      <div className="gu-oe">
        <div className="gu-oh"><b>Ejemplo</b><button type="button" className={'bt n' + (copiado ? ' hecho' : '')} id="guco" onClick={copiar} aria-live="polite">{copiado ? 'Copiada' : 'Copiar'}</button></div>
        <pre id="guoe" ref={caja} tabIndex={0} aria-label="Ejemplo de llave">{PL.ejemplo}</pre>
      </div>
    </>
  );
}
