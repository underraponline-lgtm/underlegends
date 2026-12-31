// La barra de arriba y la de abajo, con el movimiento de la maqueta (`une.js` de final_27, 27/12/2026): la raya rosada que
// corre hasta la palabra que tocas, el menú que se abre al pasar el mouse, y en el celular el bloque blanco que se corre al
// botón de la página en la que estás, con el evento de hoy en el centro.
//
// ⚠️ Las clases `cbq1…cbq8` son las de la maqueta (la 9 y la 10 son nuestras): cuando la barra no entra, se va apretando de a un paso (menos aire, sin
// Plazas, sin Tienda, sólo el dragón, Premium sin su palabra…) hasta que entra. Allá van en `<html>`; acá, en la cabecera.
import { enIngles } from '../idioma.js';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { diaISO, hora, utc } from '../liga.js';
import { Cara, Escudo } from './piezas.jsx';
import { trasAcomodar, trasLetras } from './medida.js';
import { quieto, usePresencia } from '../anima.js';
import { useYendo } from './mueve.js';

const W = window;
const CEL = 740;

/** La raya, lo que entra y el menú al pasar el mouse. `mega`/`setMega`: qué menú está abierto (-1, ninguno) */
export function useBarra(caja, mega, setMega, marcada, pagina) {
  const abierto = useRef(-1);
  abierto.current = mega;
  const espera = useRef(0);
  const primero = useRef(null);
  const sobre = useRef(null);
  const pon = useCallback((b, corre) => {
    const cab = caja.current, ln = cab && cab.querySelector('.cbl');
    if (!ln) return;
    ln.classList.toggle('va', !!corre);
    if (!b || !b.offsetWidth) { ln.style.opacity = 0; return; }
    const c = getComputedStyle(b), p = parseFloat(c.paddingLeft), w = b.offsetWidth - p - parseFloat(c.paddingRight);
    ln.style.transform = 'translateX(' + (b.offsetLeft + p) + 'px) scaleX(' + (w / 100) + ')';
    ln.style.opacity = 1;
  }, [caja]);
  const activa = useCallback(() => {
    const cab = caja.current;
    return (cab && [...cab.querySelectorAll('#nav [aria-current]')].find((b) => b.offsetWidth)) || null;
  }, [caja]);
  const mide = useCallback(() => {
    const cab = caja.current, an = cab && cab.querySelector('.an');
    if (!an) return;
    for (let i = 1; i < 11; i++) cab.classList.remove('cbq' + i);
    // en el celular el menú no está en la barra: no hay nada que medir
    if (W.innerWidth <= CEL) { const ln = cab.querySelector('.cbl'); cab.style.removeProperty('--cbx'); if (ln) ln.style.opacity = 0; return; }
    const cabe = () => {
      const f = an.getBoundingClientRect().right - parseFloat(getComputedStyle(an).paddingRight) + 1;
      return [...an.children].every((e) => !e.offsetWidth || getComputedStyle(e).position === 'fixed' || e.getBoundingClientRect().right <= f);
    };
    for (let i = 1; i < 9 && !cabe(); i++) cab.classList.add('cbq' + i);
    // las palabras del menú Y Premium, juntas, en el medio de la pantalla: se ven como una sola cosa, y centrar sólo las palabras
    // dejaba el conjunto corrido a la derecha (Dlx, 30/12/2026). Se mide lo PINTADO —desde la primera letra hasta el borde de
    // Premium—, no las cajas con su aire. Se corre lo que haga falta sin pisar el logo ni la lupa.
    const nav = cab.querySelector('#nav');
    const centra = () => {
      cab.style.removeProperty('--cbx');
      if (!nav || !nav.offsetWidth) return 0;
      const z = nav.getBoundingClientRect().width / nav.offsetWidth || 1, a = an.getBoundingClientRect(), aire = (cab.classList.contains('cbq9') ? 6 : 12) * z;
      const pre = cab.querySelector('.nvprb'), fin = pre && pre.offsetWidth ? pre : nav;
      const L = [...nav.querySelectorAll('button,a')].filter((b) => b.offsetWidth), pad = L.length ? parseFloat(getComputedStyle(L[0]).paddingLeft) * z : 0;
      const n0 = nav.getBoundingClientRect().left + pad, n1 = fin.getBoundingClientRect().right - (fin === nav ? pad : 0);
      const vecino = (e, lado) => { let x = e[lado]; while (x && (!x.offsetWidth || getComputedStyle(x).position === 'fixed')) x = x[lado]; return x; };
      const iz = vecino(nav, 'previousElementSibling'), de = vecino(fin, 'nextElementSibling');
      const falta = (a.left + a.right) / 2 - (n0 + n1) / 2;
      const min = iz ? Math.min(0, iz.getBoundingClientRect().right + aire - n0) : falta, max = de ? Math.max(0, de.getBoundingClientRect().left - aire - n1) : falta;
      const va = Math.max(min, Math.min(max, falta));
      cab.style.setProperty('--cbx', (va / z).toFixed(1) + 'px');
      return (falta - va) / z;
    };
    // si choca antes de llegar al medio, primero se aprieta y recién al final se corre: contra el logo, el nombre se guarda y
    // queda el dragón; contra los botones, se guardan palabras (todas siguen en «Menú») y al final la de Premium
    for (let n = 0, f = centra(); n < 10 && Math.abs(f) > 3; n++) {
      const sig = (f < 0 ? [1, 4, 2, 3, 7, 8, 5, 6, 9, 10] : [1, 2, 3, 7, 8, 5, 6, 9, 10]).find((k) => !cab.classList.contains('cbq' + k));
      if (!sig) break;
      cab.classList.add('cbq' + sig);
      f = centra();
    }
    // si al guardar palabras quedó lugar, el nombre vuelve
    if (cab.classList.contains('cbq4')) {
      cab.classList.remove('cbq4');
      const ma = cab.querySelector('.ma'), b1 = [...cab.querySelectorAll('#nav button,#nav a')].find((b) => b.offsetWidth);
      const pegado = () => ma && b1 && b1.getBoundingClientRect().left - ma.getBoundingClientRect().right < 20;
      if (!cabe() || Math.abs(centra()) > 3 || pegado()) { cab.classList.add('cbq4'); centra(); }
    }
    pon(activa());
  }, [caja, pon, activa]);
  const sobreQue = useCallback((b) => {
    sobre.current = b;
    const cab = caja.current;
    if (cab) cab.querySelectorAll('#nav button,#nav a').forEach((x) => x.classList.toggle('sob', x === b));
    pon(b || activa(), true);
  }, [caja, pon, activa]);

  useLayoutEffect(() => {
    const ya = trasAcomodar(caja.current, mide);   // con la página ya acomodada: preguntarlo acá obligaba a acomodarla entera de más
    W.addEventListener('resize', mide);
    W.addEventListener('load', mide);
    // y al llegar cada letra: con la de repuesto los nombres miden otra cosa
    const F = document.fonts && document.fonts.addEventListener ? document.fonts : null;
    if (F) F.addEventListener('loadingdone', mide);
    // lo que se agrega después (la campana, ULAYA, tu cara) también ocupa lugar
    const an = caja.current && caja.current.querySelector('.an');
    const mira = an && W.MutationObserver ? new MutationObserver(mide) : null;
    if (mira) mira.observe(an, { childList: true });
    return () => { ya(); if (F) F.removeEventListener('loadingdone', mide); W.removeEventListener('resize', mide); W.removeEventListener('load', mide); if (mira) mira.disconnect(); };
  }, [mide, caja]);
  const antes = useRef(marcada);
  useLayoutEffect(() => {
    if (antes.current === marcada) return undefined;
    antes.current = marcada;
    return trasAcomodar(caja.current, () => { mide(); sobreQue(null); });
  }, [marcada, sobreQue, mide]);
  // ULAYA vive arriba en las páginas quietas y flota en las demás: entre dos que no están en el menú (Tu cuenta → Ajustes) no
  // cambia la palabra marcada pero sí lo que ocupa la barra, y el menú quedaba 37 px corrido (30/12/2026)
  const donde = useRef(pagina);
  useLayoutEffect(() => {
    if (donde.current === pagina) return undefined;
    donde.current = pagina;
    return trasAcomodar(caja.current, mide);
  }, [pagina, mide, caja]);
  useEffect(() => () => clearTimeout(espera.current), []);

  const entra = (e) => {
    if (e.pointerType !== 'mouse') return;
    const b = e.target.closest && e.target.closest('button,a');
    if (!b) return;
    sobreQue(b);
    clearTimeout(espera.current);
    // si la página abrió con el mouse ya encima de su palabra, ésa no se abre sola
    if (!primero.current) primero.current = b === activa() && performance.now() < 4000 ? b : 1;
    if (primero.current === b) return;
    primero.current = 1;
    espera.current = setTimeout(() => {
      setMega(b.dataset.m ? Number(b.dataset.m) : -1);
    }, abierto.current >= 0 ? 70 : 130);
  };
  const sale = (e) => {
    if (e.pointerType !== 'mouse') return;
    primero.current = 1;
    clearTimeout(espera.current);
    espera.current = setTimeout(() => { setMega(-1); sobreQue(null); }, 240);
  };
  const enMenu = (e) => {
    if (e.pointerType !== 'mouse') return;
    clearTimeout(espera.current);
    const cab = caja.current, a = cab && cab.querySelector('#nav [aria-expanded=true]');
    if (a) sobreQue(a);
  };
  const quieto = () => { clearTimeout(espera.current); sobreQue(null); };
  return { nav: { onPointerOver: entra, onPointerLeave: sale }, menu: { onPointerEnter: enMenu, onPointerLeave: sale }, quieto };
}

/** Lo que dice el botón del centro: lo que está en vivo, lo que empieza en menos de una hora o lo próximo de hoy */
function ahora(liga) {
  if (!liga || !liga.d) return null;
  try {
    const v = liga.vivo();
    if (v.length) return { t: 'En vivo', vivo: true, sv: v[0].sv, di: 'En vivo ahora: ' + v[0].nombre };
    const ya = Date.now();
    // el calendario también: un evento recién anunciado puede estar ahí y todavía no en los próximos
    const cal = (liga.d.calendario || []).filter((c) => c && c.t && !c.ll && !c.jugado).map((c) => ({ nombre: c.n, sv: c.sv, cuando: c.t, link: c.link, sin_hora: c.sin_hora }));
    const e = liga.proximos().concat(cal).filter((x) => !x.sin_hora && !liga.esCancelado(x) && !liga.enPausa(x))
      .map((x) => ({ x, c: liga.cuandoDe(x), t: utc(liga.cuandoDe(x)).getTime() }))
      .filter((o) => o.t > ya).sort((m, n) => m.t - n.t)[0];
    if (!e) return null;
    const min = Math.max(1, Math.round((e.t - ya) / 60000));
    if (min < 60) return { t: 'En ' + min + ' min', sv: e.x.sv, di: e.x.nombre + ' empieza en ' + min + (min === 1 ? ' minuto' : ' minutos') };
    if (diaISO(new Date(e.t)) !== diaISO(new Date(ya))) return null;
    // el botón mide 92 px en un iPhone: «Hoy 7:30 PM» son 94 y salía cortado por los dos lados
    const h = hora(e.c);
    return { t: h.length > 4 || enIngles() ? h : 'Hoy ' + h, sv: e.x.sv, di: 'Hoy a las ' + h + ': ' + e.x.nombre };
  } catch (x) { return null; }
}

// una ventana a toda la pantalla (los cortos) tapa la barra: mientras está abierta, la barra se dibuja adentro de ella
let hueco = null;
const oyeH = new Set();
/** `ref` de la ventana que lleva la barra adentro. Cámbialo a `null` al cerrarla */
export function ponBarraEn(el) { if (hueco === el) return; hueco = el; oyeH.forEach((f) => f()); }

/** La barra de abajo del celular. Tocar el botón de la página en la que ya estás abre lo que tiene adentro */
export function Abajo({ liga, ruta, ir, dc, onYo, menu }) {
  const p = useYendo(ruta.pagina);
  const caja = useRef(null);
  const [sub, setSub] = useState('');
  const [, tic] = useState(0);
  useEffect(() => { const f = () => tic((n) => n + 1); oyeH.add(f); return () => { oyeH.delete(f); }; }, []);
  useEffect(() => { const x = setInterval(() => tic((n) => n + 1), 30000); return () => clearInterval(x); }, []);
  const B = [
    ['Lobby', '', p === '', <path key="a" d="M12 3 2 11.5h3V21h5.5v-6h3v6H19v-9.5h3z" />],
    ['Ranking', 'ranking', p === 'ranking', <path key="a" d="M3 12h5v9H3zM9.5 4h5v17h-5zM16 9h5v12h-5z" />],
    ['Rapear', 'eventos', p === 'eventos' || p === 'ligas' || p === 'salon' || p === 'competencias' || p === 'llave', <path key="a" d="M9 3h6v10a3 3 0 0 1-6 0zM5 11h2.4a4.6 4.6 0 0 0 9.2 0H19a7 7 0 0 1-5.8 6.8V22h-2.4v-4.2A7 7 0 0 1 5 11z" />],
    ['Videos', 'videos', p === 'videos', <path key="a" d="M2 5h20v14H2zm8 3.4v7.2l6-3.6z" fillRule="evenodd" />],
  ];
  const tu = p === 'cuenta' || p === 'ajustes';
  const guia = !dc && p === 'guia';
  const cual = tu ? 'Tú' : guia ? 'Guía' : ((B.find((b) => b[2]) || [''])[0]);
  const centro = ahora(liga);
  const pon = useCallback((corre) => {
    const c = caja.current, cu = c && c.querySelector('.abl'), b = c && c.querySelector('.on');
    if (!cu) return;
    cu.classList.toggle('va', !!corre);
    if (!b || !b.offsetWidth) { cu.style.opacity = 0; return; }
    const ce = b.dataset.p === 'lo de hoy';
    cu.style.transform = 'translate(' + (b.offsetLeft + 3) + 'px,' + (b.offsetTop + (ce ? 0 : 4)) + 'px) scale(' + ((b.offsetWidth - 6) / 100) + ',' + ((b.offsetHeight - (ce ? 0 : 8)) / 100) + ')';
    cu.style.opacity = 1;
  }, []);
  const ya = useRef(false);
  useLayoutEffect(() => { setSub(''); return trasAcomodar(caja.current, () => { pon(ya.current); ya.current = true; }); }, [cual, pon]);
  useLayoutEffect(() => trasAcomodar(caja.current, () => pon(false)), [hueco, pon]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const f = () => pon(false);
    W.addEventListener('resize', f);
    const no = trasLetras(f);
    return () => { no(); W.removeEventListener('resize', f); };
  }, [pon]);
  useEffect(() => {
    if (!sub) return undefined;
    const afuera = (e) => { const c = e.composedPath ? e.composedPath() : []; if (!c.some((x) => x.classList && (x.classList.contains('abh') || x.classList.contains('aba')))) setSub(''); };
    const tecla = (e) => { if (e.key === 'Escape') setSub(''); };
    W.addEventListener('pointerdown', afuera);
    W.addEventListener('keydown', tecla);
    return () => { W.removeEventListener('pointerdown', afuera); W.removeEventListener('keydown', tecla); };
  }, [sub]);
  const toca = (t, r, on) => {
    if (!on) { setSub(''); ir(r); return; }
    if (hueco && hueco.isConnected) { hueco.close(); return; }   // desde los cortos, «Videos» vuelve a la página
    const n = t === 'Rapear' ? 'Eventos' : t, m = menu.find((x) => x[0] === n);
    if (!m || !m[2]) { setSub(''); W.scrollTo({ top: 0, behavior: quieto() ? 'auto' : 'smooth' }); return; }
    setSub(sub ? '' : n);
  };
  // 👆 deslizar el dedo por la barra: el bloque blanco lo sigue y al soltar se abre esa página (Dlx, 29/12/2026). Un toque sigue
  // siendo un toque: hasta los 9 px no es deslizar. Salirse hacia arriba lo cancela.
  const dedo = useRef(null);
  const suelta = useCallback(() => {
    const c = caja.current;
    dedo.current = null;
    if (!c) return;
    c.classList.remove('arr');
    c.querySelectorAll('.ba').forEach((b) => b.classList.remove('ba'));
  }, []);
  const baja = (e) => { if (e.isPrimary && e.pointerType !== 'mouse') dedo.current = { id: e.pointerId, x: e.clientX, y: e.clientY, va: false, b: null }; };
  const corre = (e) => {
    const g = dedo.current, c = caja.current, cu = c && c.querySelector('.abl');
    if (!g || g.id !== e.pointerId || !cu) return;
    if (!g.va) {
      const dx = Math.abs(e.clientX - g.x), dy = Math.abs(e.clientY - g.y);
      if (dy > 12 && dy > dx) { dedo.current = null; return; }
      if (dx < 9) return;
      g.va = true; setSub(''); c.classList.add('arr'); cu.classList.remove('va');
      try { c.setPointerCapture(g.id); } catch (x) { /* ya se soltó */ }
    }
    const r = c.getBoundingClientRect(), afuera = e.clientY < r.top - 70;
    const L = [...c.querySelectorAll('button')], x = e.clientX - r.left;
    const b = afuera ? c.querySelector('.on') : L.reduce((m, z) => (Math.abs(z.offsetLeft + z.offsetWidth / 2 - x) < Math.abs(m.offsetLeft + m.offsetWidth / 2 - x) ? z : m), L[0]);
    if (b !== g.b) {
      if (g.b) g.b.classList.remove('ba');
      if (b) b.classList.add('ba');
      if (g.b && navigator.vibrate) navigator.vibrate(7);
      g.b = b;
    }
    g.no = afuera;
    if (!b) { cu.style.opacity = 0; return; }
    const w = b.offsetWidth - 6, ce = b.dataset.p === 'lo de hoy', izq = afuera ? b.offsetLeft + 3 : Math.max(3, Math.min(r.width - w - 3, x - w / 2));
    cu.style.transform = 'translate(' + izq + 'px,' + (b.offsetTop + (ce ? 0 : 4)) + 'px) scale(' + (w / 100) + ',' + ((b.offsetHeight - (ce ? 0 : 8)) / 100) + ')';
    cu.style.opacity = 1;
  };
  const deja = (e) => {
    const g = dedo.current;
    if (!g || g.id !== e.pointerId) return;
    const b = g.b, si = g.va && !g.no && e.type === 'pointerup' && b && !b.classList.contains('on');
    suelta();
    if (!g.va) return;
    // soltar no es tocar: el clic que llega después no cuenta
    const k = (q) => { q.preventDefault(); q.stopImmediatePropagation(); };
    W.addEventListener('click', k, { capture: true, once: true });
    setTimeout(() => {
      W.removeEventListener('click', k, true);
      if (si) b.click(); else pon(true);
    }, 0);
  };
  const [verS, saleS] = usePresencia(!!sub, 120), ultS = useRef('');
  if (sub) ultS.current = sub;
  const S = verS ? menu.find((x) => x[0] === ultS.current) : null;
  const barra = (
    <>
      {S ? (
        <div className={'abh' + (saleS ? ' sale' : '')} role="group" aria-label={ultS.current}>
          {S[2].map(([a, r]) => <button key={a} type="button" onClick={() => { setSub(''); ir(r); }}>{a}</button>)}
        </div>
      ) : null}
      <div className="aba" role="navigation" aria-label="Accesos" ref={caja} onPointerDown={baja} onPointerMove={corre} onPointerUp={deja} onPointerCancel={deja}>
        {B.map(([t, r, on, d]) => (t === 'Rapear' && centro ? (
          <button key={t} type="button" data-p="lo de hoy" aria-label={centro.di} className={on ? 'on' : undefined} aria-current={on ? 'page' : undefined} aria-expanded={on ? !!sub : undefined} onClick={() => toca(t, r, on)}>
            <Escudo sv={centro.sv} t={29} /><span>{centro.vivo ? <i className="vvo" /> : null}{centro.t}</span>
          </button>
        ) : (
          <button key={t} type="button" data-p={t === 'Rapear' ? 'lo de hoy' : undefined} className={on ? 'on' : undefined} aria-current={on ? 'page' : undefined} aria-expanded={on && (t === 'Ranking' || t === 'Rapear') ? !!sub : undefined} onClick={() => toca(t, r, on)}>
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{d}</svg>{t === 'Lobby' && !dc ? 'Inicio' : t}
          </button>
        )))}
        {/* sin cuenta, «Entrar» ya está arriba: abajo va la Guía (une.js del dibujo) */}
        {dc ? (
          <button type="button" className={tu ? 'on' : undefined} aria-current={tu ? 'page' : undefined} onClick={() => { setSub(''); onYo(); }}>
            {dc.clave ? <Cara k={dc.clave} n={dc.n} t={29} lazy={false} /> : <img src="/ul-192.webp" alt="" className="nv-yo-ul" />}Tú
          </button>
        ) : (
          <button type="button" className={guia ? 'on' : undefined} aria-current={guia ? 'page' : undefined} onClick={() => { setSub(''); ir('guia'); }}>
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 4.500c3-1 6-.6 8.300 1.200v14.300C9 18.500 6 18.200 3 19zM21 4.500c-3-1-6-.6-8.300 1.200v14.300c2.300-1.500 5.300-1.800 8.300-1z" /></svg>Guía
          </button>
        )}
        <i className="abl" aria-hidden="true" />
      </div>
    </>
  );
  return hueco && hueco.isConnected ? createPortal(barra, hueco) : barra;
}
