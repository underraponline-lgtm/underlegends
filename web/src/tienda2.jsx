// 🛒 LA TIENDA, EL REMAKE (02/11/2026). Dlx: «terminar de remakear las restantes»; para todos desde el mismo día
// («Publica y haz todo»), en lugar de la de tienda.jsx. Lo mismo que hacía, ordenado como la economía de los Puntos de
// Tienda, con lo que dejó el research de 21st (scratchpad/remake2/research_tienda_salon_guia_socios.md):
// - LA BILLETERA ARRIBA, EN TRES: saldo, lo que tienes en juego (tus precios de la semana) y lo que cobraste cazando.
// - EN QUÉ SE USAN HOY: el precio por cabeza no es lo único (alargar tu promo, fundar una crew, cambiarle el nombre o el
//   escudo): las cuatro cosas con su precio, en una fila, antes de los detalles.
// - EL PRECIO POR CABEZA con lo que hacía falta abrir para ver: cada cabeza con su barra hasta el tope, por qué un monto
//   está apagado («pasa el tope», «no te alcanza») y cómo queda después; lo cobrado como un libro, no como oraciones.
// - CÓMO SE GANAN, juntos y con sus números de verdad (del payload, de las crews y del Salón: ninguno se escribe acá, salvo
//   los que ya estaban escritos en la página).
// ⚠️ LA PLATA LA SIGUE MANEJANDO bot/paginas/tienda.js, como en tienda.jsx: `BILL`, `pedirBilletera()`, `valorCabezas()`,
// `ponerPrecio()`, `errorPrecio()` y `PR_EST`. Se redibuja con `lg:precios`. Afuera se ve cuánto vale cada cabeza, nunca quién puso.
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { limpio, norm, num, utc, rachaDe } from './liga.js';
import { Alguien, Algunos, Bandera, Cara, DosToques, Ico } from './piezas.jsx';
import { Prenda, Stickers } from './abajo.jsx';
import { ROPA_REAL } from './ropa.js';
import { useCrews } from './crews.js';
import { useSalon } from './mesawards.jsx';
import CSS_PAGINA from './css/tienda2.css?inline';
import { usarCss } from './css.js';
import { Miniatura } from './video.jsx';

usarCss('tienda2', CSS_PAGINA);

const sinEtiquetas = (h) => String(h || '').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
function usePrecios() {
  const [, setV] = useState(0);
  useEffect(() => {
    const f = () => setV((x) => x + 1);
    window.addEventListener('lg:precios', f);
    return () => window.removeEventListener('lg:precios', f);
  }, []);
}
const valores = () => (typeof window.valorCabezas === 'function' ? window.valorCabezas() : {});
// 📣 una semana más de tu promo (Dlx, 16/10/2026: «1 semana más: 2.500 PdT»): el precio lo cobra el objeto
// (`promoExtender()` de bot/avisos.js); acá sólo se dice, como en tienda.jsx
const PROMO_SEMANA = 2500;
const irA = (id) => {
  const r = document.getElementById('inicio-nuevo');
  const el = r && r.shadowRoot && r.shadowRoot.getElementById(id);
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
};
// «cierra en 6 d 18 h»
function falta(liga, t) {
  const s = (utc(t) - liga.ahora) / 1000;
  if (!(s > 0)) return '';
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  return d ? d + ' D ' + h + ' H' : h ? h + ' H' : Math.max(1, Math.floor(s / 60)) + ' MIN';
}

// ── tu billetera: el saldo y, abajo, en juego y cobrado (los ves sólo tú, con tu Discord) ──
function Billetera({ liga, dc }) {
  const T = liga.d.tienda;
  const B = window.BILL;
  const ahora = Date.now();
  const pedir = () => { if (typeof window.pedirBilletera === 'function') window.pedirBilletera(true); };
  if (B && B.ok) {
    const act = (B.mios || []).filter((m) => !m.estado && m.fin > ahora);
    const enJuego = act.reduce((a, m) => a + (Number(m.monto) || 0), 0);
    return (
      <div className="tn-bill">
        <small>TUS PUNTOS DE TIENDA · PARA GASTAR</small>
        <b className="tn-saldo">{num(B.saldo)}</b>
        <dl className="tn-bill-d">
          <div><dt>En juego</dt><dd>{num(enJuego)}</dd></div>
          {/* «Cobrado cazando» mostraba TODO lo ganado (drops, misiones, cazas): `billetera()` suma la tabla `tienda` entera */}
          <div><dt>Ganado en la Liga</dt><dd>{num(B.cobrado || 0)}</dd></div>
        </dl>
        {act.length ? (
          <div className="tn-mios"><small>Tus precios de esta semana · si nadie los caza, vuelven</small>
            <ul>{act.map((m, i) => <li key={i}>{liga.aka(m.cabeza)} <b>{num(m.monto)}</b></li>)}</ul></div>
        ) : null}
      </div>
    );
  }
  if (B && B.error && B.error !== 'sin_sesion') {
    const e = (typeof window.errorCuenta === 'function' && window.errorCuenta(B.error))
      || (B.error === 'todavia' ? 'La tienda todavía no está lista: prueba en un rato.' : 'No pude leer tus Puntos. Prueba de nuevo.');
    return (
      <div className="tn-bill">
        <small>TUS PUNTOS DE TIENDA</small>
        <p className="tn-mal">{e}</p>
        <button type="button" className="btn borde chico" onClick={pedir}>Probar de nuevo</button>
      </div>
    );
  }
  // con la sesión vencida vuelve a pedir que entres, como quien nunca entró
  if (dc && !B) return <div className="tn-bill"><small>TUS PUNTOS DE TIENDA</small><p className="tn-bill-p">Buscando los tuyos…</p></div>;
  return (
    <div className="tn-bill">
      <small>TODOS ARRANCAN CON</small>
      <b className="tn-saldo">{num(T.inicial)}</b>
      <p className="tn-bill-p">Para ver los tuyos entras con Discord: los ves sólo tú.</p>
      <button type="button" className="btn verde chico" onClick={pedir}>Ver mis Puntos</button>
    </div>
  );
}

// ── en qué se usan hoy: cuatro cosas con su precio ──
function Catalogo({ liga, todas, mia }) {
  const T = liga.d.tienda;
  const crew = (todas && todas.precio) ?? null;
  const nombre = mia && (mia.precio_nombre ?? null);
  const items = [
    ['cabeza', 'Ponle precio', num(T.min), 'Pon Puntos sobre un rapero: el primero que le gana en un evento se los lleva.', 'Ponerle precio', () => irA('tn-cabeza')],
    ['promo', 'Una semana más de tu promo', num(PROMO_SEMANA), 'Tu tema o tu video sigue una semana más en Publicaciones, tu perfil y las historias.', 'Ver mis promos', () => irA('tn-promo')],
    crew != null ? ['crew', 'Fundar una crew', num(crew), 'Tu crew, con su escudo, su lema y hasta ' + ((todas && todas.max) || 20) + ' raperos.', 'Ir a Crews', '#/crews'] : null,
    nombre != null ? ['nombre', 'Nombre o escudo nuevo', num(nombre), 'Para el Líder: cambiarle el nombre, la sigla o el escudo a tu crew.', 'Ir a Crews', '#/crews'] : null,
  ].filter(Boolean);
  return (
    <section className="sec tn-sec" aria-labelledby="tn-cat">
      <div className="sec-t"><h2 id="tn-cat">En qué se usan hoy</h2></div>
      <ul className="tn-cat">
        {items.map(([k, t, p, d, cta, ir]) => (
          <li key={k} className={'tn-item ' + k}>
            <span className="tn-precio">{k === 'cabeza' ? <small>DESDE</small> : null}<b>{p}</b><small>PUNTOS</small></span>
            <b className="tn-it">{t}</b>
            <p>{d}</p>
            {typeof ir === 'string' ? <a className="tn-a" href={ir}>{cta} <Ico n="flecha" t={14} /></a>
              : <button type="button" className="tn-a" onClick={ir}>{cta} <Ico n="flecha" t={14} /></button>}
          </li>
        ))}
      </ul>
    </section>
  );
}

// ── una cabeza: su cara, su nombre, cuánto vale y cuánto le falta al tope ──
// `f`: la fila de esa cabeza, también la de quien está fuera de las 200 (la busca `Cabezas`)
function Fila({ liga, n, f: f0, v, on, onSel, cara, info }) {
  const T = liga.d.tienda;
  const f = f0 || liga.fila(n);
  return (
    <button type="button" className={'tn-c' + (on ? ' on' : '')} aria-expanded={on} onClick={onSel}>
      <Cara liga={liga} k={f ? f.k : ''} nombre={f ? f.n : n} cls="tn-cara" />
      <span className="tn-n"><b>{limpio(f ? f.n : n)}{f && f.cc ? <Bandera cc={f.cc} cls="tn-flag" /> : null}{cara ? <em className="tn-cara-t">LA MÁS CARA</em> : null}</b>
        {v ? <i className="tn-barra" aria-hidden="true"><i style={{ width: Math.min(100, Math.round((v / T.tope) * 100)) + '%' }} /></i>
          : <small>{info && f ? (f.pos ? '#' + f.pos + ' · ' : '') + 'OVR ' + (f.ovr || '—') : 'sin precio todavía'}</small>}</span>
      <span className={'tn-v' + (v ? '' : ' sin')}>{v ? num(v) : 'ponerle precio'}</span>
    </button>
  );
}

// 🤠 EL CARTEL (29/11/2026, el remake de la Tienda; el estilo de la maqueta aprobada, Dlx: «es simplemente el estilo»): cada
// cabeza con precio es un cartel grande y un poco torcido, con la cara en blanco y negro, el nombre, lo que vale y «Puntos al
// que le gane». La más cara lleva su sello. Tocarlo abre lo mismo que la fila de antes
// 🏷️ «RECOMPENSA» Y NO «SE BUSCA» (02/12/2026, Dlx: el nombre chocaba con el Most Wanted, que ya es «Se busca»). Y el cartel
// SIN precio (`libre`): alguien del ranking que todavía no tiene, con «Ponle el primero». Llena la fila con gente de verdad
// cuando hay pocas recompensas (con una sola quedaba un cartel y dos tercios en blanco)
// `racha`: lo que puso la Liga por su racha (`rachaDe()`), que ya viene sumado en `v`
function Cartel({ liga, n, f: f0, v, on, onSel, primero, libre, racha }) {
  const f = f0 || liga.fila(n);
  const nom = limpio(f ? f.n : n);
  return (
    <button type="button" className={'tn-cartel' + (on ? ' on' : '') + (libre ? ' libre' : '')} aria-expanded={on} onClick={onSel}
      aria-label={libre ? nom + ': sin precio todavía. Ponle el primero' : 'Recompensa: ' + nom + ', ' + num(v) + ' Puntos de Tienda al que le gane' + (racha ? '. ' + num(racha.monto) + ' los pone la Liga por su racha de ' + racha.racha : '')}>
      <span className="tn-cartel-se" aria-hidden="true">{libre ? 'Sin precio' : 'Recompensa'}</span>
      <Cara liga={liga} k={f ? f.k : ''} nombre={f ? f.n : n} cls="tn-cartel-cara" grande />
      <b className="tn-cartel-n">{nom}{f && f.cc ? <Bandera cc={f.cc} cls="tn-flag" /> : null}</b>
      {libre ? <b className="tn-cartel-v tn-cartel-pon">Ponle el primero</b> : <b className="tn-cartel-v">{num(v)}</b>}
      <small className="tn-cartel-r">{libre ? (f && f.pos ? '#' + f.pos + ' de la Temporada' : 'de la Temporada') : 'Puntos al que le gane'}</small>
      {racha ? <small className="tn-cartel-ra">{racha.monto === v ? 'Los pone la Liga' : num(racha.monto) + ' de la Liga'} · racha de {racha.racha}</small> : null}
      {primero ? <em className="tn-sello">La más cara</em> : null}
    </button>
  );
}

// ── ponerle precio: los montos, por qué alguno está apagado y cómo queda ──
function Panel({ liga, n, f: f0, dc }) {
  const T = liga.d.tienda;
  const v = valores()[n] || 0;
  const est = (window.PR_EST || {})[n] || {};
  const saldo = window.BILL && window.BILL.ok ? window.BILL.saldo : null;
  const queda = T.tope - v;
  const r = rachaDe(liga, n);
  const f = f0 || liga.fila(n);
  const esYo = !!(f && liga.yo && liga.yo.k === f.k);
  const msg = est.va ? 'Poniendo ' + num(est.va) + '…'
    : est.ok ? '✓ Pusiste ' + num(est.ok) + '. Si nadie lo caza en la semana, vuelven a ti.'
      : est.error ? sinEtiquetas(typeof window.errorPrecio === 'function' ? window.errorPrecio(est) : 'No pude ponerlo.')
        : dc ? 'Toca un monto y confírmalo.' : 'Para poner un precio entras con Discord: toca un monto.';
  return (
    <div className="tn-panel">
      <p className="tn-panel-t"><b>{limpio(f ? f.n : n)}</b>{v || r ? <> vale <b>{num(v + (r ? r.monto : 0))}</b></> : ' no tiene precio todavía'}
        {r ? <> · {v ? <b>{num(r.monto)}</b> : 'todo'} lo pone la Liga por su racha de {r.racha}: lo cobra quien se la corte en un evento de 8 o más</> : null}
        {v < T.tope ? (v ? <> · se le pueden poner {num(queda)} más</> : null) : <> · ya vale lo máximo</>}
        {saldo != null ? <> · tienes <b>{num(saldo)}</b></> : null}</p>
      {esYo ? <p className="tn-nota">Eres tú: no te puedes poner precio.</p> : (
        <>
          <div className="tn-montos">
            {[1, 2, 5, 10].map((x) => T.min * x).map((m) => {
              const tope = m > queda;
              const falta2 = saldo != null && m > saldo;
              return (
                <div key={m} className="tn-monto">
                  <DosToques className="btn borde2 chico" disabled={tope || falta2 || !!est.va}
                    confirmar={'¿' + num(m) + '? Toca de nuevo'} onClick={() => window.ponerPrecio(n, m)}>+{num(m)}</DosToques>
                  <small>{tope ? 'pasa el tope' : falta2 ? 'no te alcanza' : v || r ? '→ vale ' + num(v + (r ? r.monto : 0) + m) : ''}</small>
                </div>
              );
            })}
          </div>
          <p className={'tn-msg' + (est.error ? ' mal' : '')} aria-live="polite">{msg}</p>
        </>
      )}
      {f ? <a className="tn-a" href={'#/r/' + encodeURIComponent(f.k)}>Ver su perfil <Ico n="flecha" t={14} /></a> : null}
    </div>
  );
}

// 🧑 LAS CABEZAS DE FUERA DE LAS 200 FILAS (18/11/2026, la pasada de bugs): el objeto acepta a los 258 con número
// (`cabezas()` de bot/precios.py: los de la temporada que no son fuera de concurso) y acá sólo se podía buscar y ponerle
// precio a los 132 con número de la tabla. Los demás salen de /api/perfiles (`p[k].f`, con su `pos`), que se pide la
// primera vez que se busca o cuando una cabeza con precio no está en la tabla —no al abrir: son ~160 KB—. Por nombre,
// que es lo que el objeto valida
function useFuera(liga, activo) {
  const [P, setP] = useState(() => window.PERF || null);
  useEffect(() => {
    if (P || !activo || typeof window.perfiles !== 'function') return undefined;
    let vivo = true;
    // sin perfiles queda la tabla, como antes (y no «Buscando…» para siempre)
    Promise.resolve(window.perfiles()).then((d) => { if (vivo) setP(d || { p: {} }); }).catch(() => { if (vivo) setP({ p: {} }); });
    return () => { vivo = false; };
  }, [activo, P]);
  const filas = useMemo(() => {
    const m = new Map();
    Object.entries((P && P.p) || {}).forEach(([k, x]) => {
      const f = x && x.f;
      // un nombre que ya es de alguien de la tabla no entra (como en `Fx` de liga.js): mejor sin fila que con la de otro
      if (f && f.n && f.pos && !f.fc && !liga.T[k] && !m.has(f.n) && !liga.fila(f.n)) m.set(f.n, Object.assign({ k }, f));
    });
    return m;
  }, [P, liga]);
  return [filas, !!P || typeof window.perfiles !== 'function'];
}

// 🧱 cuántos carteles van en la pared: filas llenas en la compu (de a `cols`) y en el celular (de a 2), nunca menos de una
// fila. Lo que falta para llenarla son carteles «sin precio» de gente del ranking (ver `Cartel`)
function paredLlena(n, cols) {
  const pc = Math.max(cols, Math.ceil(n / cols) * cols);
  const cel = Math.max(2, Math.ceil(n / 2) * 2);
  return { pc, cel, total: Math.max(pc, cel) };
}

function Cabezas({ liga, dc }) {
  // 🔁 se redibuja con `lg:precios` (18/11/2026): adentro de la Tienda nueva llega como `partes.cabezas`, un elemento que
  // React no vuelve a dibujar cuando ella se repinta, y después de confirmar no salía ni «Poniendo…» ni «✓ Pusiste»: el
  // botón seguía prendido y se podía pagar dos veces
  usePrecios();
  const T = liga.d.tienda;
  const [sel, setSel] = useState({ n: '', d: '' });
  const [q, setQ] = useState('');
  const busca = useRef(null);
  // lo que puso la gente y, encima, lo que pone la Liga sobre quien viene en racha (22/12/2026)
  const v = Object.assign({}, valores());
  (T.rachas || []).forEach(([n, , m]) => { v[n] = (v[n] || 0) + m; });
  const qq = norm(q).trim();
  const enTabla = (n) => (liga.d.tabla || []).some((x) => x.n === n);
  const [fuera, fueraListo] = useFuera(liga, !!qq || Object.keys(v).some((c) => v[c] > 0 && !enTabla(c)));
  const puede = (n) => (liga.d.tabla || []).some((x) => x.n === n && !x.fc) || fuera.has(n);
  const fila = (n) => liga.fila(n) || fuera.get(n) || null;
  const top = Object.keys(v).filter((c) => v[c] > 0 && puede(c)).sort((a, b) => v[b] - v[a]);
  const res = qq ? (liga.d.tabla || []).filter((x) => !x.fc && norm(x.n).includes(qq))
    .concat([...fuera.values()].filter((x) => norm(x.n).includes(qq))).slice(0, 8) : [];
  // los primeros del ranking que todavía no tienen precio (quien no sabe a quién, empieza por ahí): primero llenan la pared,
  // y los que sobran van en la lista de abajo del buscador
  const yo = liga.yo && liga.yo.k;
  const libres = liga.oficiales().filter((x) => !x.fc && !v[x.n] && x.k !== yo).slice(0, 12);
  // 🧱 LA PARED SIN HUECOS (02/12/2026, Dlx: «hay sólo una cabeza y un espacio blanco gigante a la derecha»): de a 3 en la
  // compu (de a 4 con muchas) y de a 2 en el celular, y lo que falta para llenar la fila, con carteles «sin precio»
  const muchas = top.length > 6;
  const P = paredLlena(top.length, muchas ? 4 : 3);
  const enPared = libres.slice(0, Math.max(0, P.total - top.length));
  const sug = qq ? [] : libres.slice(enPared.length, enPared.length + 4);
  const elegir = (n, d) => setSel((s) => (s.n === n && s.d === d ? { n: '', d: '' } : { n, d }));
  const lista = (ns, d) => ns.map((n) => (
    <li key={n}>
      <Fila liga={liga} n={n} f={fila(n)} v={v[n] || 0} on={sel.n === n && sel.d === d} onSel={() => elegir(n, d)} info={d === 'sug'} />
      {sel.n === n && sel.d === d ? <Panel liga={liga} n={n} f={fila(n)} dc={dc} /> : null}
    </li>
  ));
  // 🧮 las cazas repetidas, juntas (21/11/2026, la revisión visual G5#18): cada precio puesto sobre la misma cabeza se cobra
  // aparte, y «Yeyox le ganó a Erian» salía 5 veces seguidas. Misma cabeza, mismo evento y los mismos que cobraron = una
  // fila, con el total y «×5»
  const cazas = [];
  (T.cazas || []).slice().reverse().forEach((x) => {
    const clave = [x.cabeza, x.ev, (x.por || []).map((y) => y[0]).sort().join('|')].join('·');
    const ant = cazas.length ? cazas[cazas.length - 1] : null;
    if (ant && ant.clave === clave) { ant.monto += Number(x.monto) || 0; ant.veces += 1; return; }
    cazas.push(Object.assign({}, x, { clave, monto: Number(x.monto) || 0, veces: 1 }));
  });
  // 👉 «Elige a quién»: baja al buscador y lo deja listo para escribir
  const irBuscar = () => {
    const el = busca.current;
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => { try { el.focus({ preventScroll: true }); } catch (e) { /* igual */ } }, 350);
  };
  const cierra = falta(liga, T.fin);
  const pared = [...top.map((n) => [n, false]), ...enPared.map((x) => [x.n, true])];
  return (
    <section data-tuto="tn-precio" className="sec tn-sec tn-pp" id="tn-cabeza" aria-labelledby="tn-cab-t">
      {/* 🏷️ «PONLE PRECIO» (02/12/2026, Dlx: «necesita otro nombre, choca con el Most Wanted… y promociónalo más»). Era
          «Precio por cabeza», y en la Liga «Se busca» ya es el Most Wanted. Cambia sólo lo que se lee: las claves, el
          `#tn-cabeza` y la ruta siguen iguales, así los links de antes llegan acá */}
      <div className={'tn-pp-top' + (muchas ? ' muchas' : '')}>
        <div className="tn-pp-intro">
          <div className="sec-t"><h2 id="tn-cab-t">Ponle precio</h2>
            <span className="tn-cierra">{cierra ? 'CIERRA EN ' + cierra : 'CERRADA'}<small>{liga.dia(T.fin)}</small></span></div>
          <p className="tn-pp-lead">Elige a un rapero y pon Puntos de Tienda sobre él. <b>El primero que le gane en un evento de la Liga se los lleva</b>{liga.pre ? '. En pretemporada no suma a la Temporada.' : ', y lo mismo suma a su Temporada.'}</p>
          <ol className="tn-pasos">
            <li><b>1</b><span>Eliges a quién y cuánto: desde <b>{num(T.min)}</b> Puntos de Tienda.</span></li>
            <li><b>2</b><span>Sale en la pared con su recompensa, y todos saben que ganarle paga.</span></li>
            <li><b>3</b><span>Si nadie le gana en la semana, tus Puntos vuelven a ti. Una cabeza vale como mucho <b>{num(T.tope)}</b>, y nadie ve quién puso.</span></li>
          </ol>
          <div className="tn-pp-cta">
            <button type="button" className="btn negro tn-pp-b" onClick={irBuscar}>Elige a quién</button>
            <small>{top.length ? (top.length === 1 ? 'Una recompensa' : top.length + ' recompensas') + ' esta semana' : 'Esta semana nadie tiene precio todavía: el primero puede ser el tuyo'}</small>
          </div>
        </div>
        {pared.length ? (
          <div className="tn-pp-muro">
            <h3 className="tn-h">{top.length ? 'Las recompensas de esta semana' : 'Los primeros del ranking, sin precio'}{top.length ? <small>{top.length}</small> : null}</h3>
            <ul className={'tn-buscados' + (muchas ? ' de4' : '')}>
              {pared.map(([n, libre], i) => (
                // lo que no entra en una fila llena del celular o de la compu, no va ahí
                <li key={n} className={i >= P.pc ? 'solo-cel' : i >= P.cel ? 'solo-pc' : undefined}>
                  <Cartel liga={liga} n={n} f={fila(n)} v={v[n] || 0} on={sel.n === n && sel.d === 'muro'} onSel={() => elegir(n, 'muro')}
                    primero={!libre && i === 0 && top.length > 1} libre={libre} racha={libre ? null : rachaDe(liga, n)} />
                </li>
              ))}
            </ul>
            {sel.d === 'muro' && sel.n && pared.some(([n]) => n === sel.n) ? <Panel liga={liga} n={sel.n} f={fila(sel.n)} dc={dc} />
              : <p className="tn-pp-pista">Toca un cartel para ponerle precio o subirle la recompensa. Con una racha de 3 eventos o más, la primera la pone la Liga.</p>}
          </div>
        ) : null}
      </div>
      <div className={'tn-dos' + (cazas.length ? ' con-cobros' : '')}>
        <div>
          <h3 className="tn-h">Busca a quién ponerle precio</h3>
          <input ref={busca} type="search" className="tn-busca" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cualquiera de la temporada"
            aria-label="Buscar un rapero para ponerle precio" enterKeyHint="search" />
          {qq ? (res.length ? <ul className="tn-lista">{lista(res.map((x) => x.n), 'res')}</ul>
            : <p className="tn-nota">{fueraListo ? 'No hay nadie con ese nombre en la temporada.' : 'Buscando…'}</p>)
            : sug.length ? <><small className="tn-sug">Otros del ranking sin precio</small><ul className="tn-lista">{lista(sug.map((x) => x.n), 'sug')}</ul></> : null}
        </div>
      {cazas.length ? (
        <div className="tn-cobros">
          <h3 className="tn-h">Recompensas cobradas</h3>
          <ul className="tn-libro">
            {cazas.map((x, i) => (
              <li key={i}>
                <span className="tn-libro-c">{x.por.slice(0, 2).map((y) => { const g = liga.quien(y[0]); return <Cara key={y[0]} liga={liga} k={g ? g.k : ''} nombre={y[0]} cls="tn-lc" />; })}</span>
                {/* 🪪 con su perfil (17/11/2026): las caras de quienes cobraron ya están a la izquierda; la de la cabeza, en el texto */}
                <span className="tn-libro-t"><span><b><Algunos liga={liga} nombres={x.por.map((y) => y[0])} cara={false} /></b>{x.por.length > 1 ? ' le ganaron a ' : ' le ganó a '}
                  <b><Alguien liga={liga} nombre={x.cabeza} /></b>{x.veces > 1 ? ' ×' + x.veces : ''}</span><small>{limpio(x.ev)}{x.t ? ' · ' + liga.cuando(x.t) : ''}</small></span>
                <b className="tn-mas">+{num(x.monto)}{x.por.length > 1 ? <small> entre {x.por.length}</small> : null}</b>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      </div>
    </section>
  );
}

// ── tu promo, una semana más: con la fecha nueva antes de pagar ──
function TuPromo({ liga, dc }) {
  // 🔁 lo mismo que `Cabezas` (18/11/2026): en la Tienda nueva es `partes.promo`, y el saldo que apaga «+1 semana» se quedaba viejo
  usePrecios();
  const [est, setEst] = useState({});
  // ⚠️ con la clave de la cuenta: quien no entra en la tabla no tiene `liga.yo`, y leía «no tienes ninguna» con la suya al aire
  const yo = (liga.yo && liga.yo.k) || (dc && dc.clave);
  const xs = yo ? (liga.muro || []).filter((it) => it.tipo === 'promo' && (it.ks || []).includes(yo) && it.hasta && utc(it.hasta) > liga.ahora) : [];
  const saldo = window.BILL && window.BILL.ok ? window.BILL.saldo : null;
  const alargar = (it) => {
    if (!window.conCuenta) return;
    setEst((e) => ({ ...e, [it.id]: { va: true } }));
    window.conCuenta('/api/avisos/promo-extender', { id: it.id }).then((j) => {
      setEst((e) => ({ ...e, [it.id]: j && j.ok ? { ok: j.hasta } : { error: (j && j.error) || 'error', saldo: j && j.saldo } }));
      if (j && j.ok && typeof window.pedirBilletera === 'function') window.pedirBilletera(false);
    }).catch(() => setEst((e) => ({ ...e, [it.id]: { error: 'error' } })));
  };
  const msg = (e) => (e.va ? 'Alargando…' : e.ok ? '✓ Sigue en la página hasta el ' + liga.dia(new Date(e.ok).toISOString()) + '.'
    : e.error === 'saldo' ? 'Te faltan Puntos de Tienda' + (e.saldo != null ? ': tienes ' + num(e.saldo) + '.' : '.')
      : e.error === 'vencida' ? 'Ya salió de la página.' : e.error === 'no_es_tuya' ? 'Esta promo no es tuya.'
        : e.error === 'todavia' ? 'La tienda todavía no está lista: prueba en un rato.' : e.error ? 'No pude alargarla. Prueba de nuevo.' : '');
  const dia = (ms) => liga.dia(new Date(ms).toISOString()).replace(/ · .*$/, '');
  // 📣 LAS PROMOS DE AHORA, DE EJEMPLO (02/12/2026, Dlx: «Tu promo: promociónalo más»). Quien no sabe qué es una promo la
  // entiende viendo tres: las que están en la página ahora (las de otros), con su miniatura y de quién son. Sin ninguna,
  // no va (sin dato no hay pieza)
  const vivas = (liga.muro || []).filter((it) => it.tipo === 'promo' && it.hasta && utc(it.hasta) > liga.ahora && !(yo && (it.ks || []).includes(yo)));
  const ejemplos = vivas.slice().sort((a, b) => (b.img || b.vid ? 1 : 0) - (a.img || a.vid ? 1 : 0)).slice(0, 3);
  const deQuien = (it) => (it.quien || []).map(limpio).filter(Boolean).join(' y ') || limpio(it.tit || '');
  return (
    <section className="sec tn-sec" id="tn-promo" aria-labelledby="tn-promo-t">
      <div className="sec-t"><h2 id="tn-promo-t">Tu promo, una semana más</h2></div>
      {/* sin rayas largas: lo de adentro de «—…—» va entre comas (es texto público) */}
      <p className="tn-nota">Comparte tu tema o tu video en el canal de promoción de tu servidor y sale <b>gratis una semana</b> en la página.
        Si es tuya, la alargas <b>una semana más por {num(PROMO_SEMANA)} Puntos de Tienda</b>, y de nuevo cada vez que vuelva a vencer.</p>
      <ul className="tn-promo-donde" aria-label="Dónde sale tu promo">
        <li><Ico n="publicaciones" t={16} />Publicaciones</li>
        <li><Ico n="perfil" t={16} />Tu perfil</li>
        <li><Ico n="reels" t={16} />Las historias</li>
      </ul>
      {ejemplos.length ? (
        <div className="tn-promo-ej">
          <span className="tn-promo-ej-t"><small>En la página ahora · {vivas.length === 1 ? '1 promo' : vivas.length + ' promos'}</small>
            <a className="tn-a" href="#/publicaciones">Ver las promos <Ico n="flecha" t={14} /></a></span>
          <ul>{ejemplos.map((it) => (
            <li key={it.id}><a href="#/publicaciones" aria-label={'Promo de ' + deQuien(it) + ', en Publicaciones'}>
              {it.img ? <img alt="" src={it.img} loading="lazy" /> : <span className="tn-promo-sin" aria-hidden="true">▶</span>}
              <span>{deQuien(it)}</span></a></li>
          ))}</ul>
        </div>
      ) : null}
      {!dc ? <p className="tn-nota fuerte">Entra con Discord para ver las tuyas.
        <button type="button" className="btn verde chico" onClick={() => { if (typeof window.pedirBilletera === 'function') window.pedirBilletera(true); }}>Entrar con Discord</button></p>
        : !xs.length ? <p className="tn-nota fuerte">Ahora no tienes ninguna en la página: comparte tu tema o tu video en el canal de promoción de tu servidor y aparece acá.</p>
          : (
            <ul className="tn-promos">
              {xs.map((it) => {
                const e = est[it.id] || {};
                // 🔎 de un video, la miniatura grande (`Miniatura`, 1280×720); la de 320×180 se veía borrosa
                const img = it.vid ? '' : it.img || '';
                const hasta = utc(it.hasta).getTime();
                return (
                  <li key={it.id}>
                    {it.vid ? <Miniatura vid={it.vid} /> : img ? <img alt="" src={img} loading="lazy" /> : <span className="tn-promo-sin" aria-hidden="true">▶</span>}
                    <div>
                      <b>{limpio(it.tit || it.url)}</b>
                      <small>{it.alargada ? 'Alargada · ' : ''}sale {dia(hasta)} → con una semana más, {dia(hasta + 7 * 86400000)}</small>
                      <p className={'tn-msg' + (e.error ? ' mal' : '')} aria-live="polite">{msg(e)}</p>
                    </div>
                    <DosToques className="btn borde2 chico" disabled={!!e.va || (saldo != null && saldo < PROMO_SEMANA)}
                      confirmar={'¿' + num(PROMO_SEMANA) + '? Toca de nuevo'} onClick={() => alargar(it)}>+1 semana · {num(PROMO_SEMANA)}</DosToques>
                  </li>
                );
              })}
            </ul>
          )}
    </section>
  );
}

// ── cómo se ganan: lo que ya paga hoy, con sus números de verdad ──
function SeGanan({ liga }) {
  const T = liga.d.tienda;
  const S = useSalon();
  const P = S && S.premio;
  // [clave, título, la cifra, lo que dice, adónde lleva]
  const items = [
    ['caza', 'Cazando', ['hasta', num(T.tope)], <>El precio entero de la cabeza que le ganas{T.mw && !liga.pre ? <>, y el <b>{Math.round(T.mw * 100)} %</b> de lo que pagan los buscados del Most Wanted</> : null}.</>, '#/ranking/mw'],
    ['racha', 'Entrando cada día', ['', 'Cada día'], <>Tu racha paga cada día que entras —el que no se cobra ese día, no se cobra después— y el domingo es un cofre.</>, '#/'],
    ['promos', 'Abriendo promos', ['', '50'], <>Cada promo que abres con tu cuenta te da <b>50</b>, hasta 3 por día.</>, '#/publicaciones'],
    // 🏟️ desde noviembre los MES AWARDS son de cada servidor (`sv_desde`, 17/11/2026): lo de toda la Liga va a la gala
    // 🐉 y desde el 17/11/2026 se pagan en Dragón Drops (`drop_sv`, «4: A»): ya no dan Puntos, dan drops que los dan
    S && S.sv_desde && S.drop_sv ? ['mes', 'Ganando un MES AWARD', ['', 'Cada mes'], <>Cada mes, el Rapero del mes de cada servidor se lleva un <b>Nido de dragón</b>, y la Revelación, la Batalla (a cada lado) y el Staff un <b>Star Dragon</b>. Y votar todas las de tu servidor da un <b>Cajón de discos</b>.</>, '#/salon']
      : S && S.sv_desde && S.premio_sv ? ['mes', 'Ganando un MES AWARD', ['', num(S.premio_sv.rapero)], <>Cada mes, el Rapero, la Revelación, la Batalla (a cada lado) y el Staff del mes de cada servidor se llevan <b>{num(S.premio_sv.rapero)}</b>. Y votar todas las de tu servidor da un Cajón de discos.</>, '#/salon']
      : P ? ['mes', 'Ganando un MES AWARD', ['hasta', num(P.rapero)], <>El Rapero del mes se lleva <b>{num(P.rapero)}</b>, la Revelación <b>{num(P.revelacion)}</b>, la Batalla <b>{num(P.batalla)}</b>{P.otra ? <> y las demás <b>{num(P.otra)}</b></> : null}.</>, '#/salon']
      : ['mes', 'Ganando un MES AWARD', ['', 'Cada mes'], <>Cada ganador del mes se lleva Puntos de Tienda y su insignia.</>, '#/salon'],
    // 💎 el Ranked (bot/divisiones.py): `p` una piedra nueva, `ps` un subnivel, una vez cada uno; viajan en `div`
    liga.d.div && liga.d.div.m === 'elo' && liga.d.div.p ? ['ranked', 'Subiendo en el Ranked', ['', num(liga.d.div.p)], <>Llegar por primera vez a una piedra paga <b>{num(liga.d.div.p)}</b>{liga.d.div.ps ? <> y a cada subnivel <b>{num(liga.d.div.ps)}</b></> : null}.</>, '#/ranking/divisiones'] : null,
    ['nuevo', 'Tus primeros 7 días', ['', '7 pasos'], <>Si llegaste hace poco, cada paso de tu primera semana (seguir a alguien, activar la campana, verificarte…) tiene premio.</>, '#/'],
  ].filter(Boolean);
  return (
    <section data-tuto="tn-gana" className="sec tn-sec" aria-labelledby="tn-gan">
      <div className="sec-t"><h2 id="tn-gan">Cómo se ganan</h2></div>
      <p className="tn-nota">Todos arrancan la temporada con <b>{num(T.inicial)}</b>. Van aparte del ranking: no suman a tu OVR ni a tu Score.</p>
      <ul className="tn-gana">
        {items.map(([k, t, [pre, cifra], d, href]) => (
          <li key={k}><a href={href}>
            <span className="tn-precio">{pre ? <small>{pre.toUpperCase()}</small> : null}<b>{cifra}</b></span>
            <b className="tn-gt">{t} <Ico n="flecha" t={14} /></b><p>{d}</p></a></li>
        ))}
      </ul>
    </section>
  );
}

// 👕 LA CAMISETA DE FFA, DE VERDAD (21/11/2026, Dlx: «usa la foto de la camiseta de FFA en la tienda»). Se vende en el chat
// general de FFA («Compren la camisa 20$», con foto): va primera, con su foto en vez del dibujo y el link a ese mensaje, y
// el dibujo de FFA se va de los socios. La venden ellos, no la Tienda: se compra en su Discord, no con Puntos
// 🧼 (29/11/2026, el remake) la foto limpia: sin fondo, más negra y con su borde de sticker (la de antes, camiseta-ffa.webp, queda)
// 🧵 desde el 02/12/2026 `ROPA_REAL` vive en ropa.js: un solo lugar para la Tienda y el Inicio
// ── la ropa de ejemplo (la de abajo.jsx), con «EJEMPLO» una sola vez ──
function Merch({ liga }) {
  const svs = Object.values(liga.svs || {}).filter((s) => s.tier && s.color && s.sv);
  const socios = svs.filter((s) => s.logo && !ROPA_REAL[s.sv]).slice(0, 4);
  /* eslint-disable react/jsx-key */
  const reales = Object.entries(ROPA_REAL).map(([sv, r]) => {
    const s = (liga.svs || {})[sv] || {};
    return ['real-' + sv, 'Camiseta ' + (s.sigla || sv), (s.nombre || sv) + ' · ' + r.precio + ', en su Discord',
      <img src={r.foto} alt={'La camiseta de ' + (s.nombre || sv)} loading="lazy" decoding="async" width="720" height="720" />, r.link];
  });
  const items = [
    ...reales,
    ['remera', 'Camiseta Under Legends', 'Negra, con el logo al pecho', <Prenda tipo="remera" color="#141414" logo="/ul.png" />],
    ['buzo', 'Buzo Liga Global', 'Magenta, con el logo y «LIGA GLOBAL»', <Prenda tipo="buzo" color="#E41373" logo="/ul.png" texto="LIGA GLOBAL" />],
    // 🧢 la gorra de verdad (29/11/2026, la foto de Dlx, limpia): negra, con el dragón al frente
    ['gorra', 'Gorra UL', 'Negra, con el dragón al frente', <img src="/ropa/gorra-ul.webp" alt="La gorra de Under Legends" loading="lazy" decoding="async" width="846" height="900" />],
    ...socios.map((s) => ['sv-' + s.sv, 'Camiseta ' + (s.sigla || s.sv), s.nombre + ', socio de la Liga',
      <Prenda tipo="remera" color={s.color} logo={liga.logo(s.sv)} texto={String(s.sigla || s.sv).toUpperCase()} />]),
    ...(svs.length ? [['stickers', 'Stickers de la Liga', 'Los logos de los socios',
      <Stickers logos={['/ul.png', ...svs.filter((s) => s.logo).map((s) => liga.logo(s.sv))]} />]] : []),
  ];
  /* eslint-enable react/jsx-key */
  return (
    <section className="sec negra tn-merch" aria-labelledby="tn-merch-t">
      <div className="sec-t"><h2 id="tn-merch-t">La ropa de UL llega pronto</h2><span className="tag-pronto">EJEMPLOS · NO ESTÁ A LA VENTA</span></div>
      <div className="tn-merch-cab">
        <p className="tn-merch-p">Acá vas a poder canjear tus Puntos de Tienda. Así podría ser la ropa de Under Legends y de sus socios: <b>todavía no se vende
          nada</b> acá. La de FFA sí existe: se compra en su Discord. Cuando abra se anuncia en la Liga y, con los avisos, te llega al teléfono.</p>
        <a className="btn borde chico" href="#/avisos">Activar los avisos</a>
      </div>
      <div className="tn-merch-rail">
        {items.map(([k, n, d, dibujo, link]) => (
          <article className={'tn-prenda' + (link ? ' real' : '')} key={k}>
            <div className="tn-prenda-img">{dibujo}{link ? <span className="tn-prenda-real">DE VERDAD</span> : null}</div>
            <b>{n}</b>
            <small>{d}</small>
            {link ? <a className="tn-prenda-a" href={link} target="_blank" rel="noopener noreferrer">Verla en su Discord <Ico n="flecha" t={14} /></a> : null}
          </article>
        ))}
      </div>
    </section>
  );
}

// 🛍️ LA TIENDA NUEVA (etapa 4, 17/11/2026, tienda3.jsx): apagada hasta el lanzamiento. Se monta sólo si el objeto dice
// que está abierta, o que quien mira es el dueño (el ensayo); cerrada, sigue la de hoy, tal cual. Si el objeto no contesta
// al abrir, «No pude cargar la Tienda» con «Reintentar» (`TiendaEspera`, 22/11/2026; con la nueva ya abierta, un refresco
// que falla no la cambia: `useTiendaNueva`). Lo que ya se pagaba (el precio por cabeza, la promo, la ropa) entra en su «Más con tus Puntos».
const TiendaNueva = lazy(() => import('./tienda3.jsx'));
// 👀 Sin cuenta también se mira (17/11/2026, Dlx: «súbela completa para todos»): se pide `anon` y llega el catálogo sin
// nada tuyo; la página se arma con una billetera vacía y comprar, regalar o la lista te mandan a entrar con Discord
export const YO_VACIO = { saldo: 0, prem: false, jugo: false, verificado: false, inv: [], puesto: {}, deseos: [], deseo_publico: false,
  colecciones: {}, numeros: {}, regalos_quedan: 0, regalos: [] };
//: 😴 cuánto sin tocar la Tienda para pedir el saldo cada minuto y no cada 15 s
const QUIETA_MS = 5 * 60000;
function useTiendaNueva(dc) {
  const [S, setS] = useState(null);
  const id = (dc && dc.id) || '';
  // 🛟 UN REFRESCO QUE FALLA NO TIRA LA TIENDA ABIERTA (18/11/2026, la pasada de bugs). El sondeo de 15 s, el de volver a
  // la pestaña y el `recargar()` de después de comprar pisaban el último estado bueno con `{ ok: false }` ante cualquier
  // fallo —la red al volver de Discord en el teléfono, un 5xx, el Worker viejo recién desplegado—, y `Tienda` cambiaba la
  // nueva por la vieja («abre pronto»): se perdían la ficha abierta, el probador y la compra en curso. Ahora un fallo deja
  // lo último bueno si es de la misma persona (`de`: después de «Salir» no queda a la vista la billetera de quien salió).
  // Una Tienda que se cierra de verdad llega con `ok: true, abierta: false`, así que se sigue respetando. Y cada pedido
  // lleva su número (`n`): una respuesta que llega después de otra más nueva no la pisa (el saldo de antes de comprar)
  const de = useRef(null);
  const n = useRef(0);
  // `ya`: el número de la última respuesta buena que se aplicó (18/11/2026, revisión): se tira sólo la que es más vieja
  // que ésa. Con «hay un pedido más nuevo» a secas, si cada respuesta tardaba más que el sondeo de 15 s (red lenta) todas
  // llegaban con otro pedido ya salido, se tiraban todas y la Tienda nueva no se montaba nunca
  const ya = useRef(0);
  // 🔒 LA SESIÓN VENCIDA NO ES «LA TIENDA ABRE PRONTO» (21/11/2026, la revisión visual G5#18/G6#16): con `dc` en el
  // navegador y la cookie vencida, `conCuenta` contesta 401 y la página caía en la vieja, y el sondeo de 15 s repetía el
  // 401. Ahora, sin nada bueno antes, se pide el catálogo `anon` (lo mismo que ve quien no entró) y no se sondea más
  // hasta que la cuenta vuelva a contestar: comprar o la lista mandan a entrar con Discord, como sin cuenta
  const vencida = useRef(false);
  const pedir = useCallback(() => {
    const este = ++n.current;
    const falla = () => {
      if (este < ya.current) return;
      setS((prev) => (prev && prev.ok && de.current === id ? prev : { ok: false }));
    };
    const listo = (j) => {
      if (este < ya.current) return;
      if (!(j && j.ok)) { falla(); return; }
      ya.current = este;
      de.current = id;
      // 🛟 LO QUE FALTE DE `yo`, CON SU VACÍO (23/11/2026, el registro: «reading 'length'» en `S.yo.regalos.length` de
      // tienda3.jsx). La página se publica sola en cada push y el Worker a mano (`desplegar.py`): un campo nuevo de `yo`
      // puede llegar a la página antes que al objeto, y tienda3.jsx lee `regalos`, `deseos` e `inv` sin preguntar. Lo que
      // manda el objeto gana siempre; sólo se llena lo que no vino
      setS(j.yo ? Object.assign({}, j, { yo: Object.assign({}, YO_VACIO, j.yo) }) : Object.assign({}, j, { yo: YO_VACIO, anon: true }));
    };
    const anon = (luego) => fetch('/api/avisos/tienda', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"anon":1}' })
      .then((r) => r.json()).then(listo).catch(luego);
    if (!dc) return anon(falla);
    if (typeof window.conCuenta !== 'function') return anon(falla);
    return window.conCuenta('/api/avisos/tienda', {}).then((j) => {
      if (j && j.ok) { vencida.current = false; listo(j); return undefined; }
      if (j && j.status === 401) vencida.current = true;
      // sin una Tienda buena de esta misma persona a la vista, la de todos en vez de la vieja
      if (!(de.current === id && ya.current)) return anon(falla);
      falla();
      return undefined;
    }).catch(() => anon(falla));
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { pedir(); }, [pedir]);
  // 🔁 «Reintentar» del estado de error: vuelve a «Cargando la Tienda…» mientras va el pedido, así el toque se nota
  const reintentar = useCallback(() => { setS(null); pedir(); }, [pedir]);
  // 💰 EL SALDO NO SE QUEDA VIEJO (17/11/2026, Dlx: «acabo de apostar y perdí todo mi dinero pero la página no se
  // actualizó… y me dejó comprar»). La apuesta se cobra en Discord, en el mismo objeto, y la página seguía mostrando lo de
  // antes: se pedía una sola vez, al abrir. Ahora se vuelve a pedir AL INSTANTE al volver a la pestaña o a la ventana
  // (Dlx: «points must be instant»), y cada 15 s mientras se ve: con Discord al lado no cambia el foco.
  // ⚠️ El que manda es el objeto: cada compra mira el saldo de verdad (`saldoDe()` en bot/tienda.js) y se niega si no
  // alcanza; esto es para que la página no muestre un número que ya no tienes
  useEffect(() => {
    if (!dc) return undefined;
    // ⚠️ volver dispara `focus` y `visibilitychange` juntos: un pedido, no dos
    let ult = 0, toque = Date.now();
    const ver = () => { if (document.hidden || vencida.current || Date.now() - ult < 2000) return; ult = Date.now(); pedir(); };
    // 😴 CINCO MINUTOS SIN TOCARLA, CADA MINUTO (27/12/2026): una Tienda olvidada a la vista eran 240 pedidos por hora, los más
    // de toda la página. En cuanto mueves el mouse, tocas o bajas, se pide al instante y vuelve a cada 15 s
    const quieta = () => Date.now() - toque > QUIETA_MS;
    const t = setInterval(() => { if (!quieta() || Date.now() - ult >= 59000) ver(); }, 15000);
    const vuelve = () => { const q = quieta(); toque = Date.now(); if (q) ver(); };
    const vio = () => { toque = Date.now(); ver(); };
    const TOCA = ['pointerdown', 'pointermove', 'keydown', 'scroll', 'touchstart'];
    for (const e of TOCA) window.addEventListener(e, vuelve, { passive: true, capture: true });
    document.addEventListener('visibilitychange', vio);
    window.addEventListener('focus', vio);
    return () => {
      clearInterval(t);
      for (const e of TOCA) window.removeEventListener(e, vuelve, { capture: true });
      document.removeEventListener('visibilitychange', vio);
      window.removeEventListener('focus', vio);
    };
  }, [pedir, dc && dc.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return [S, pedir, reintentar];
}
// 🛟 SI LA TIENDA NO CONTESTA, SE DICE (22/11/2026, la revisión visual G5#6). Mientras cargaba, o si el pedido fallaba sin
// nada bueno antes, salía la Tienda vieja diciendo «La tienda de verdad abre pronto» con la Tienda abierta para todos: una
// página que contradice a la de verdad. Ahora «Cargando la Tienda…» mientras va, y «No pude cargar la Tienda» con
// «Reintentar» si falla (las mismas palabras que el arte de tienda3.jsx). La vieja queda sólo para una Tienda que el objeto
// dice cerrada (`ok: true, abierta: false`)
function TiendaEspera({ reintentar }) {
  return (
    <section className="sec tn-sec tn-espera" aria-live="polite">
      <div className="sec-t"><h2>Tienda</h2></div>
      {reintentar
        ? <p className="pronto-p">No pude cargar la Tienda.{' '}<button type="button" className="btn borde2 chico" onClick={reintentar}>Reintentar</button></p>
        : <p className="pronto-p">Cargando la Tienda…</p>}
    </section>
  );
}
export function Tienda({ liga, dc }) {
  const [S, pedir, reintentar] = useTiendaNueva(dc);
  if (!S) return <TiendaEspera />;
  if (!S.ok) return <TiendaEspera reintentar={reintentar} />;
  if ((S.abierta || S.ensayo) && S.yo) {
    const partes = { cabezas: <Cabezas liga={liga} dc={dc} />, promo: <TuPromo liga={liga} dc={dc} />, ropa: <Merch liga={liga} /> };
    return <Suspense fallback={<TiendaEspera />}><TiendaNueva liga={liga} dc={dc} S={S} recargar={pedir} partes={partes} /></Suspense>;
  }
  return <TiendaVieja liga={liga} dc={dc} />;
}
function TiendaVieja({ liga, dc }) {
  usePrecios();
  const T = liga.d.tienda;
  const { todas, mia } = useCrews();
  useEffect(() => {
    if (dc && !window.BILL && typeof window.pedirBilletera === 'function') window.pedirBilletera(false);
  }, [dc && dc.id]);
  if (!T || typeof window.ponerPrecio !== 'function') {
    return (
      <section className="sec tn-sec">
        <div className="sec-t"><h2>La tienda</h2></div>
        <p className="pronto-p">La tienda todavía no está lista: prueba en un rato.</p>
      </section>
    );
  }
  return (
    <>
      <div data-tuto="tn-cab" className="escena tn-esc" style={{ '--mo-c': '#E41373', '--mo-o': 0.9, '--mo-c2': '#29B298' }}>
        <section className="tn-cab">
          <div className="tn-cab-tx">
            <span className="tag">LA TIENDA · {liga.temp}</span>
            <h1 className="hero-ev">Tienda</h1>
            <p className="hero-p">Los Puntos de Tienda van aparte del ranking: se ganan compitiendo y entrando, y se usan acá —para ponerle precio a una cabeza,
              alargar tu promo o fundar tu crew—. La tienda de verdad abre pronto.</p>
          </div>
          <Billetera liga={liga} dc={dc} />
        </section>
      </div>
      <Catalogo liga={liga} todas={todas} mia={mia} />
      <Cabezas liga={liga} dc={dc} />
      <TuPromo liga={liga} dc={dc} />
      <SeGanan liga={liga} />
      <Merch liga={liga} />
    </>
  );
}
