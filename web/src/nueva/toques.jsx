// 🧭 LOS TRES TOQUES, dibujados. Por qué son tres y por qué se ofrecen en vez de saltar: `toques.js`.
//
// Cada paso señala una pieza de verdad del Lobby por su `data-toque` y se hace TOCÁNDOLA: suena el casete, se abre el evento. No hay
// dibujos de mentira ni una página aparte. Un paso cuya pieza hoy no está (no hay salas, no hay evento) no se cuenta: por eso el
// número sale de lo que hay y no de un 3 escrito.
// ⚠️ El velo no ataja nada (`pointer-events: none`): quien quiera irse a otra cosa toca y se va, y al volver sigue donde quedó.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { usarCss } from '../css.js';
import { contar, enSemanaNueva, tuto, tutoPoner } from '../primera.js';
import { pedirNuevo, pistaDe, useNuevo } from '../nuevos.jsx';
import { abrirPrimero } from '../drops.jsx';
import { cargaTapa } from '../tapa.js';
import { accion } from '../piezas.jsx';
import css from './toques.css?inline';
import { estado, faltan, guarda, pedido } from './toques.js';
import { unaPorDia, useCuentaLeida } from './una_dia.js';
import { quieto as sinMover } from '../anima.js';

const W = typeof window !== 'undefined' ? window : {};
const PASOS = ['sala', 'evento', 'tarjeta'];
//: tocar en cualquier parte de esto vale como hacerlo (los cuatro casetes, no sólo el que está marcado)
const VALE = { sala: '#vwsal', evento: '[data-toque=evento]', tarjeta: '[data-toque=tarjeta]' };
const NUM = ['', 'un toque', 'dos toques', 'tres toques'];
const raiz = () => { const h = document.getElementById('inicio-nuevo'); return h && h.shadowRoot; };
const blanco = (k) => { const r = raiz(); return r ? [...r.querySelectorAll('[data-toque="' + k + '"]')].find((e) => e.getClientRects().length) || null : null; };
const suma = (ev) => contar(ev, 'tres:');

/** Lo que se dice en cada paso, según lo que hay hoy en esa pieza y si ya la tocó: [título, texto] */
function dice(k, e, ya, dc, compite) {
  const que = (e && e.dataset.que) || '';
  if (k === 'sala') return ya ? ['Así suena esa sala', '«Unirme» te lleva a la llamada. Con el micro cerrado nadie te pide nada.']
    : ['Toca el casete y escucha', 'Aquí se rapea por voz. Las salas están abiertas todo el día, y puedes entrar sólo a oír.'];
  if (k === 'evento') {
    if (que === 'no') return ['Aquí sale el evento del día', 'Se anuncian con poco tiempo. Con los avisos prendidos te llega al momento.'];
    if (que === 'vivo') return ya ? ['Eso pasa ahora mismo', 'Con competir una vez ya estás en el ranking.'] : ['Hay un evento en vivo', 'Tócalo y mira quién va contra quién.'];
    const b = e && e.querySelector('button');
    if ((ya || !b || !/^Anotarme/.test(b.textContent)) && compite) return ['El próximo evento, siempre aquí', 'De cualquier servidor de la Liga. Los demás, en Eventos.'];
    if (ya || !b || !/^Anotarme/.test(b.textContent)) return ['Con uno ya estás en el ranking', 'Cada puesto suma puntos a tu temporada. Aquí sale siempre el próximo.'];
    return ['Toca «Anotarme»', 'Mira a qué hora es y cómo se compite. Hasta que confirmes, no quedas en la lista.'];
  }
  if (!dc) return ['Aquí va tu tarjeta', 'Entra gratis y verifícate: sale con tu nombre.'];
  if (!dc.clave) return ['Aquí va tu tarjeta', 'Verifícate y sale la primera, con tu nombre.'];
  return que === 'si' ? ['Tu tarjeta crece contigo', 'Se mueve con cada evento. Tócala y se abre tu perfil.'] : ['Aquí va tu tarjeta', 'La de Temporada sale con el nivel 1 del Pase.'];
}

export default function Toques({ liga, dc, ir, alCerrar }) {
  usarCss('n-toques', css);
  // 'espera' (todavía no se ofrece) | 'ofrece' | 0, 1, 2 (el paso) | 'fin'
  const [va, setVa] = useState('espera'), sabe = useCuentaLeida();
  const [L, setL] = useState([]);
  const [ya, setYa] = useState(false);
  const [caja, setCaja] = useState(null);
  const [gano, setGano] = useState(false);
  const capa = useRef(null), franja = useRef(null), movio = useRef(false);
  const T = tuto() || {}, k = typeof va === 'number' ? L[va] : '', quedo = Math.min(2, (estado() || {}).p || 0);
  // el premio de hacerlo, sólo si el servidor lo da: la misión «Haz el tutorial corto» de la primera semana
  const D = useNuevo(dc, k === 'tarjeta' && enSemanaNueva());
  const mision = ((pistaDe(D, dc) || {}).dias || []).flatMap((x) => x.mis || []).find((m) => m.id === 'corto');
  const premio = mision && !mision.ok && (mision.premio || [])[0] === 'drop' ? mision.premio[1] : 0;

  const empieza = useCallback((desde) => {
    const hay = PASOS.filter(blanco);
    if (!hay.length) { alCerrar(); return; }
    setL(hay); setYa(false); movio.current = false;
    setVa(Math.min(desde || 0, hay.length - 1));
  }, [alCerrar]);
  // cuándo sale: con el Lobby a la vista (ni detrás de la carga ni debajo de una ventana), y una sola cosa sola por día
  useEffect(() => {
    if (va !== 'espera' || !sabe) return undefined;
    // en otro dispositivo ya lo hizo o lo cerró: acaba de llegar con la cuenta
    if (!pedido() && !faltan()) { alCerrar(); return undefined; }
    const quiere = pedido(true);
    if (!quiere && !unaPorDia('toques')) { alCerrar(); return undefined; }
    let n = 0, m = 0;
    const t = setInterval(() => {
      const r = raiz();
      if (cargaTapa() || document.hidden || !r || r.querySelector('dialog[open]')) return;
      // 📋 a quien le toca probar la página (probando.jsx) no se le ofrece además esto: sus tareas ya la recorren. Se espera un rato a saberlo
      if (dc && !quiere) {
        if (r.querySelector('.prb')) { clearInterval(t); alCerrar(); return; }
        const p = W.RACHA && W.RACHA.prob;
        if ((!W.RACHA || (p && ['va', 'invitado'].includes(p.e))) && m++ < 4) return;
      }
      const hay = PASOS.filter(blanco);
      // las salas llegan un rato después que el resto: hasta 5 segundos se las espera
      if (hay.length < 3 && n++ < 5) return;
      clearInterval(t);
      if (quiere) { contar('repite'); empieza(0); return; }
      if (hay.length < 2) { alCerrar(); return; }
      setL(hay); setVa('ofrece'); suma('franja');
    }, quiere ? 300 : 900);
    return () => clearInterval(t);
  }, [va, sabe]); // eslint-disable-line react-hooks/exhaustive-deps
  // lo que flota le deja el lugar
  useEffect(() => {
    if (va === 'espera') return undefined;
    const r = raiz(), nv = r && r.querySelector('.nv');
    if (nv) nv.classList.add('tq-va');
    return () => { if (nv) nv.classList.remove('tq-va'); };
  }, [va]);

  // el marco: va pegado a la pieza en la hoja, no en la pantalla, así baja con ella sin perseguirla
  const mide = useCallback(() => {
    const e = k && blanco(k), c = capa.current;
    if (!e || !c) { setCaja(null); return; }
    const a = c.getBoundingClientRect(), b = e.getBoundingClientRect(), izq = Math.max(6, b.left - 10), der = Math.min(document.documentElement.clientWidth - 6, b.right + 10);
    const x = { x: Math.round(izq - a.left), y: Math.round(b.top - 10 - a.top), w: Math.round(der - izq), h: Math.round(b.height + 20) };
    setCaja((v) => (v && v.x === x.x && v.y === x.y && v.w === x.w && v.h === x.h ? v : x));
  }, [k]);
  const centra = useCallback((suave) => {
    const e = k && blanco(k), f = franja.current;
    if (!e || !f) return;
    const r = raiz(), cab = r && r.querySelector('.cab'), arriba = cab ? Math.max(0, cab.getBoundingClientRect().bottom) : 0, abajo = f.getBoundingClientRect().top;
    const b = e.getBoundingClientRect(), hueco = abajo - arriba, y = b.height + 60 > hueco ? b.top - arriba - 40 : b.top + b.height / 2 - (arriba + hueco / 2);
    if (Math.abs(y) < 24) return;
    const quieto = !suave || sinMover() || !!(r && r.querySelector('.nv.calma'));
    W.scrollTo({ top: W.scrollY + y, behavior: quieto ? 'auto' : 'smooth' });
  }, [k]);
  useLayoutEffect(() => { setCaja(null); mide(); }, [mide]);
  useEffect(() => {
    if (!k) return undefined;
    centra(true);
    const t = setInterval(mide, 250);
    // al bajar se cargan cosas y la pieza se corre: se vuelve a centrar, si la persona no se movió por su cuenta
    const m = () => { movio.current = true; };
    const a = [900, 1700].map((x) => setTimeout(() => { if (!movio.current) centra(true); }, x));
    W.addEventListener('wheel', m, { passive: true }); W.addEventListener('touchmove', m, { passive: true }); W.addEventListener('resize', mide);
    return () => { clearInterval(t); a.forEach(clearTimeout); W.removeEventListener('wheel', m); W.removeEventListener('touchmove', m); W.removeEventListener('resize', mide); };
  }, [k, mide, centra]);

  const termina = useCallback(() => {
    guarda({ e: 'fin', p: 0 }); tutoPoner({ corto: 'fin', tour: 'fin' }); suma('tour_fin');
  }, []);
  // tocó la pieza: ese paso está hecho
  useEffect(() => {
    if (!k) return undefined;
    const r = raiz();
    const f = (e) => {
      const x = e.target.closest && e.target.closest(VALE[k]);
      if (!x || !(e.target.closest('button,a'))) return;
      setYa(true);
      // la tarjeta abre el perfil: se va del Lobby, y con eso terminó
      if (k === 'tarjeta') { termina(); setTimeout(alCerrar, 0); }
    };
    r.addEventListener('click', f, true);
    return () => r.removeEventListener('click', f, true);
  }, [k, termina, alCerrar]);

  const salta = useCallback(() => {
    if (va === 'ofrece') guarda({ e: 'no' });
    else if (typeof va === 'number') { guarda({ e: 'no', p: 0 }); suma('salta' + va); if (!T.tour) tutoPoner({ tour: 'salto' }); }
    alCerrar();
  }, [va, alCerrar, T.tour]);
  useEffect(() => {
    if (va === 'espera') return undefined;
    const f = (e) => { const r = raiz(); if (e.key === 'Escape' && r && !r.querySelector('dialog[open]')) salta(); };
    W.addEventListener('keydown', f);
    return () => W.removeEventListener('keydown', f);
  }, [va, salta]);

  if (va === 'espera') return null;
  const camino = !!(dc && enSemanaNueva());
  const sigue = () => {
    if (va === 'ofrece') { suma('franja_si'); suma('tour'); empieza(quedo); return; }
    if (va === 'fin') {
      const el = raiz().querySelector('.nv');
      alCerrar();
      if (gano) abrirPrimero(el); else W.dispatchEvent(new Event('lg:camino'));
      return;
    }
    if (va < L.length - 1) { guarda({ p: va + 1 }); setYa(false); movio.current = false; setVa(va + 1); return; }
    termina();
    if (k === 'tarjeta' && !dc) { alCerrar(); accion.entrar(); return; }
    if (k === 'tarjeta' && !dc.clave) { pedirNuevo(dc, true); alCerrar(); ir('cuenta/verificar'); return; }
    if (!camino) { alCerrar(); return; }
    setVa('fin');
    pedirNuevo(dc, true).then((x) => { if ((((x && x.pista) || {}).recien || { mis: [] }).mis.includes('corto')) setGano(true); }).catch(() => {});
  };
  const e = k ? blanco(k) : null, ult = typeof va === 'number' && va === L.length - 1;
  let [t, x] = k ? dice(k, e, ya, dc, !!(dc && dc.clave && (liga.persona(dc.clave) || {}).ev)) : ['', ''];
  let bot = 'Siguiente', no = 'Saltar';
  if (va === 'ofrece') {
    const n = NUM[quedo ? Math.max(1, L.length - quedo) : L.length] || 'tres toques';
    [t, x] = quedo ? ['¿Seguimos?', 'Te ' + (n === 'un toque' ? 'falta ' : 'faltan ') + n + '.']
      : T.nuevo ? ['¿Primera vez aquí?', 'En ' + n + ' sabes cómo va. Un minuto' + (dc ? '.' : ', sin cuenta.')] : ['Esta página es nueva', 'Conócela en ' + n + '. Es un minuto.'];
    bot = quedo ? 'Seguir' : 'Empezar'; no = 'Ahora no';
  } else if (va === 'fin') {
    [t, x] = gano ? ['Te ganaste ' + (premio || 3) + ' Drops', 'Son tuyos por llegar hasta aquí. Ábrelos cuando quieras.'] : ['Listo, ya sabes lo básico', 'Lo que sigue está en «Tu camino», a tu ritmo.'];
    bot = gano ? 'Abrirlos' : 'Ver mi camino'; no = 'Cerrar';
  } else if (ult) {
    if (k === 'tarjeta' && premio && !(dc && dc.clave)) x += ' Y te llevas ' + premio + ' Drops.';
    bot = k !== 'tarjeta' ? 'Listo' : !dc ? 'Entrar gratis' : !dc.clave ? 'Verificarme' : 'Listo';
    no = bot === 'Listo' ? '' : 'Ahora no';
  }
  const deja = () => { if (va === 'fin') alCerrar(); else if (ult) { termina(); if (dc) pedirNuevo(dc, true); alCerrar(); } else salta(); };
  return (
    <>
      <div className="tq-capa" ref={capa} aria-hidden="true">
        {caja && k ? <div key={k} className={'tq-m' + (ya ? ' ya' : '')} style={{ transform: 'translate(' + caja.x + 'px,' + caja.y + 'px)', width: caja.w, height: caja.h }}>
          {!ya && /^(Toca|Hay)/.test(t) ? <i>Toca aquí</i> : null}</div> : null}
      </div>
      <section className={'tq' + (k ? '' : ' sin')} ref={franja} aria-label="Tutorial corto">
        {k ? <div className="tq-n" role="img" aria-label={'Paso ' + (va + 1) + ' de ' + L.length}>{L.map((q, i) => <i key={q} className={i <= va ? 'si' : undefined} />)}</div> : null}
        <div className="tq-t" aria-live="polite"><h2>{t}</h2><p>{x}</p></div>
        <div className="tq-b">
          <button type="button" className="tq-v" onClick={sigue}>{bot}</button>
          {no ? <button type="button" className="tq-s" onClick={deja}>{no}</button> : null}
        </div>
      </section>
    </>
  );
}
