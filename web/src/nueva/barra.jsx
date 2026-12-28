// La barra de arriba y la de abajo, con el movimiento de la maqueta (`une.js` de final_27, 27/12/2026): la raya rosada que
// corre hasta la palabra que tocas, el menú que se abre al pasar el mouse, y en el celular el bloque blanco que se corre al
// botón de la página en la que estás, con el evento de hoy en el centro.
//
// ⚠️ Las clases `cbq1…cbq8` son las de la maqueta: cuando la barra no entra, se va apretando de a un paso (menos aire, sin
// Plazas, sin Tienda, sólo el dragón, Premium sin su palabra…) hasta que entra. Allá van en `<html>`; acá, en la cabecera.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { diaISO, hora, utc } from '../liga.js';
import { Cara, Escudo } from './piezas.jsx';

const W = window;
const CEL = 740;

/** La raya, lo que entra y el menú al pasar el mouse. `mega`/`setMega`: qué menú está abierto (-1, ninguno) */
export function useBarra(caja, mega, setMega, marcada) {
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
    for (let i = 1; i < 9; i++) cab.classList.remove('cbq' + i);
    const cabe = () => {
      const f = an.getBoundingClientRect().right - parseFloat(getComputedStyle(an).paddingRight) + 1;
      return [...an.children].every((e) => !e.offsetWidth || getComputedStyle(e).position === 'fixed' || e.getBoundingClientRect().right <= f);
    };
    if (W.innerWidth > CEL) for (let i = 1; i < 9 && !cabe(); i++) cab.classList.add('cbq' + i);
    pon(activa());
  }, [caja, pon, activa]);
  const sobreQue = useCallback((b) => {
    sobre.current = b;
    const cab = caja.current;
    if (cab) cab.querySelectorAll('#nav button').forEach((x) => x.classList.toggle('sob', x === b));
    pon(b || activa(), true);
  }, [caja, pon, activa]);

  useLayoutEffect(() => {
    mide();
    W.addEventListener('resize', mide);
    W.addEventListener('load', mide);
    if (document.fonts) document.fonts.ready.then(mide).catch(() => {});
    // lo que se agrega después (la campana, ULAYA, tu cara) también ocupa lugar
    const an = caja.current && caja.current.querySelector('.an');
    const mira = an && W.MutationObserver ? new MutationObserver(mide) : null;
    if (mira) mira.observe(an, { childList: true });
    return () => { W.removeEventListener('resize', mide); W.removeEventListener('load', mide); if (mira) mira.disconnect(); };
  }, [mide, caja]);
  const antes = useRef(marcada);
  useLayoutEffect(() => {
    if (antes.current !== marcada) { antes.current = marcada; mide(); sobreQue(null); }
  }, [marcada, sobreQue, mide]);
  useEffect(() => () => clearTimeout(espera.current), []);

  const entra = (e) => {
    if (e.pointerType !== 'mouse') return;
    const b = e.target.closest && e.target.closest('button');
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
    return { t: 'Hoy ' + hora(e.c), sv: e.x.sv, di: 'Hoy a las ' + hora(e.c) + ': ' + e.x.nombre };
  } catch (x) { return null; }
}

// una ventana a toda la pantalla (los cortos) tapa la barra: mientras está abierta, la barra se dibuja adentro de ella
let hueco = null;
const oyeH = new Set();
/** `ref` de la ventana que lleva la barra adentro. Cámbialo a `null` al cerrarla */
export function ponBarraEn(el) { if (hueco === el) return; hueco = el; oyeH.forEach((f) => f()); }

/** La barra de abajo del celular. Tocar el botón de la página en la que ya estás abre lo que tiene adentro */
export function Abajo({ liga, ruta, ir, dc, onYo, menu }) {
  const p = ruta.pagina;
  const caja = useRef(null);
  const [sub, setSub] = useState('');
  const [, tic] = useState(0);
  useEffect(() => { const f = () => tic((n) => n + 1); oyeH.add(f); return () => { oyeH.delete(f); }; }, []);
  useEffect(() => { const x = setInterval(() => tic((n) => n + 1), 30000); return () => clearInterval(x); }, []);
  const B = [
    ['Lobby', '', p === '', <path key="a" d="M12 3 2 11.5h3V21h5.5v-6h3v6H19v-9.5h3z" />],
    ['Ranking', 'ranking', p === 'ranking', <path key="a" d="M3 12h5v9H3zM9.5 4h5v17h-5zM16 9h5v12h-5z" />],
    ['Rapear', 'eventos', p === 'eventos' || p === 'ligas' || p === 'competencias' || p === 'llave', <path key="a" d="M9 3h6v10a3 3 0 0 1-6 0zM5 11h2.4a4.6 4.6 0 0 0 9.2 0H19a7 7 0 0 1-5.8 6.8V22h-2.4v-4.2A7 7 0 0 1 5 11z" />],
    ['Videos', 'videos', p === 'videos', <path key="a" d="M2 5h20v14H2zm8 3.4v7.2l6-3.6z" fillRule="evenodd" />],
  ];
  const tu = p === 'cuenta' || p === 'ajustes';
  const cual = tu ? 'Tú' : ((B.find((b) => b[2]) || [''])[0]);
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
  useLayoutEffect(() => { pon(ya.current); ya.current = true; setSub(''); }, [cual, pon]);
  useLayoutEffect(() => { pon(false); }, [hueco, pon]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const f = () => pon(false);
    W.addEventListener('resize', f);
    if (document.fonts) document.fonts.ready.then(f).catch(() => {});
    return () => W.removeEventListener('resize', f);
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
    if (!m || !m[2]) { setSub(''); W.scrollTo({ top: 0, behavior: W.matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); return; }
    setSub(sub ? '' : n);
  };
  const S = sub ? menu.find((x) => x[0] === sub) : null;
  const barra = (
    <>
      {S ? (
        <div className="abh" role="group" aria-label={sub}>
          {S[2].map(([a, r]) => <button key={a} type="button" onClick={() => { setSub(''); ir(r); }}>{a}</button>)}
        </div>
      ) : null}
      <div className="aba" role="navigation" aria-label="Accesos" ref={caja}>
        {B.map(([t, r, on, d]) => (t === 'Rapear' && centro ? (
          <button key={t} type="button" data-p="lo de hoy" aria-label={centro.di} className={on ? 'on' : undefined} aria-current={on ? 'page' : undefined} aria-expanded={on ? !!sub : undefined} onClick={() => toca(t, r, on)}>
            <Escudo sv={centro.sv} t={29} /><span>{centro.vivo ? <i className="vvo" /> : null}{centro.t}</span>
          </button>
        ) : (
          <button key={t} type="button" data-p={t === 'Rapear' ? 'lo de hoy' : undefined} className={on ? 'on' : undefined} aria-current={on ? 'page' : undefined} aria-expanded={on && (t === 'Ranking' || t === 'Rapear') ? !!sub : undefined} onClick={() => toca(t, r, on)}>
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{d}</svg>{t}
          </button>
        )))}
        <button type="button" className={tu ? 'on' : undefined} aria-current={tu ? 'page' : undefined} onClick={() => { setSub(''); onYo(); }}>
          {dc && dc.clave ? <Cara k={dc.clave} n={dc.n} t={26} lazy={false} /> : <img src="/ul.png" alt="" className="nv-yo-ul" />}{dc ? 'Tú' : 'Entrar'}
        </button>
        <i className="abl" aria-hidden="true" />
      </div>
    </>
  );
  return hueco && hueco.isConnected ? createPortal(barra, hueco) : barra;
}
