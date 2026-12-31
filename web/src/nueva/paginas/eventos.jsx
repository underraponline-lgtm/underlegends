// EVENTOS: lo de hoy, el calendario (días, mes y semana, con buscador), los últimos campeones, los eventos grabados, cómo te
// fue, cuándo suele haber (y los avisos), cómo se compite y «Organiza el tuyo».
// Sus partes: eventos_util.jsx (las cuentas), eventos_anotar.jsx (la ventana de anotarse), eventos_grabaciones.jsx (lo
// grabado y el reproductor) y eventos_llave.jsx (la ventana de una llave).
// ⚠️ Sin dato no hay pieza: cada sección se apaga sola si no tiene con qué. «Pide un evento» y la banda de la Copa no se
// dibujan: todavía no tienen de dónde salir.
import { useEffect, useMemo, useRef, useState } from 'react';
import { DIAS, MESES, hora, limpio, norm, num, quienMira, siglaDe, utc } from '../../liga.js';
import { useAplausos } from '../../aplausos.js';
import { diaEv } from '../../perfil_datos.js';
import { usarCss } from '../../css.js';
import css from './eventos.css?inline';
import { Boton, Cara, Bandera, Escudo, Foto, Hoja, Tarjeta } from '../piezas.jsx';
import { DIAS_PLURAL, W, aDonde, armarCal, colorSv, conEscena, conPuesto, copiar, diaCorto, diaLargo, diaMas, dowDe, escena, fd, formatoClave, formatoTxt,
  gano, gcal, hacerEstado, horaDeMin, idMsg, ju, jugados, llaveDe, llaveEnVivo, lunesDe, mayus, mes3, miFila, nombreLl, nombreSv, pasaBusqueda, pl, pubsDe, quieto, suele,
  tintaSobre, tituloDe, tramoHoras, useBajarA, useLista, usePerfilesLiga } from './eventos_util.jsx';
import { BotonAnotar, VentanaAnotar, useAnotarse, useVueltaAnotar } from './eventos_anotar.jsx';
import { AltoFijo } from '../alto.jsx';
import { PorPartes, cuandoEste } from '../partes.jsx';
import { Grabaciones } from './eventos_grabaciones.jsx';
import { BarraSonando } from './reproductor.jsx';
import { VentanaLlave } from './eventos_llave.jsx';
import { Horas } from './eventos_horas.jsx';
import { useAncha } from './comunidad_util.jsx';
import { ParaTiEventos } from './lobby_eventos.jsx';

const Flecha = ({ izq }) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" aria-hidden="true"><path d={izq ? 'M15 4l-8 8 8 8' : 'M9 4l8 8-8 8'} /></svg>;
const cuposDe = (c) => (c.px ? parseInt((/\d+/.exec(String(c.px.cupos || '')) || [''])[0], 10) || 0 : 0);
const multTxt = (m) => (!m || !(m.x > 1) ? '' : m.x === 2 ? 'Tus puntos valen el doble' : m.x === 3 ? 'Tus puntos valen el triple' : 'Tus puntos valen ×' + String(m.x).replace('.', ','));
const VER = 'lg:ev-ver';
const idEv = (c) => idMsg(c.link) || c.sv + '|' + c.t + '|' + c.n;

/** Lo que falta para que empiece, corriendo */
function Cuenta({ t }) {
  const [, set] = useState(0);
  useEffect(() => { const i = setInterval(() => set((n) => n + 1), 1000); return () => clearInterval(i); }, []);
  const s = Math.max(0, Math.floor((utc(t).getTime() - Date.now()) / 1000));
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
  if (h >= 48) return <div className="ev-ct"><b className="ev-tg">{Math.floor(h / 24)}</b><span>días para que empiece</span></div>;
  return <div className="ev-ct"><b className="ev-tg">{(h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0')}</b><span>para que empiece</span></div>;
}

/** Los datos de un evento, en fila: lo que no se sabe no sale */
const Datos = ({ filas }) => {
  const l = filas.filter((x) => x && x[1]);
  return l.length ? <dl className="ev-da">{l.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl> : null;
};

/** 1. Lo de hoy */
function Hoy({ liga, hoy, est, estado, abrirAnotar, abrirLlave, verQuienes, bajarA, ir, J }) {
  const hoyK = liga.diaClave(liga.ahora);
  const [sel, setSel] = useState('');
  const ultimas = useMemo(() => (hoy.length ? [] : liga.llavesPorFecha().filter((x) => liga.campeon(x).length).slice(0, 3)), [hoy.length, liga]);
  const c = hoy.find((x) => idEv(x) === sel) || hoy[0] || null;
  const fondoSv = c ? c.sv : (ultimas[0] || {}).sv;
  // lo de arriba, de cualquiera de los de hoy: los otros se dibujan escondidos y el cuadro guarda el alto del más largo
  const texto = (c) => {
  const e = c ? est(c) : '';
  let cuerpo;
  if (!c) {
    const s = suele(J(), dowDe(hoyK), 1)[0];
    cuerpo = (
      <>
        <p className="kk"><mark className="t">Hoy, nada anunciado</mark></p>
        <h2 className="ev-tg">El próximo sale en cualquier momento</h2>
        <p>Casi todos se anuncian unos quince minutos antes.{s ? ' Los ' + DIAS_PLURAL[fd(hoyK).getUTCDay()] + ' suele haber a ' + (s[0] % 12 === 1 ? 'la ' : 'las ') + horaDeMin(s[0] * 60) + '.' : ''}</p>
        <div className="ev-ac">
          <Boton className="ev-bt" onClick={() => bajarA('evav')}>Avísame cuando salga</Boton>
        </div>
      </>
    );
  } else {
    const sv = nombreSv(liga, c.sv);
    const titulo = tituloDe(liga, c);
    const px = c.px || {};
    const orgs = liga.orgsDe(px.org || px.os ? px : c).map((o) => limpio(o.f ? o.f.n : o.n));
    const anot = liga.anotados({ link: c.link });
    const cup = cuposDe(c);
    const yoK = liga.yo ? liga.yo.k : '';
    const estoy = !!yoK && anot.some((x) => x.f && x.f.k === yoK);
    const lleno = cup > 0 && anot.length >= cup;
    const cuando = est.cuando(c);
    const fmt = formatoTxt(c.mod || px.modalidad);
    const mult = multTxt(liga.multEn(c.sv, c.t));
    // tres o menos: quiénes son, con su cara; más, cuántos
    const uno = (x) => (x.f ? { k: x.f.k, n: limpio(x.f.n) } : { k: '', n: limpio(x.n || '') });
    const anotTxt = !anot.length ? '' : anot.length < 4 && anot.every((x) => uno(x).n) ? <span className="ev-aq">{anot.map((x, i) => { const u = uno(x); return <span key={i}><Cara k={u.k} n={u.n} t={34} className="ev-k" />{yoK && u.k === yoK ? 'tú' : u.n}</span>; })}</span> : anot.length + (estoy ? ', contigo' : '');
    const quienes = anot.length ? <button type="button" className="ev-lk" onClick={() => verQuienes(c)}>Quiénes van</button> : null;
    const d = aDonde(liga, c, true);
    if (e === 'vivo') {
      const L = llaveEnVivo(c);
      cuerpo = (
        <>
          <p className="kk"><mark>En vivo</mark><Escudo sv={c.sv} t={44} /><span>{sv}, desde las {hora(cuando)}</span></p>
          <h2 className="ev-tg">{titulo}</h2>
          <p>{fmt ? fmt + '. ' : ''}{L ? 'La llave ya está armada.' : 'La llave aparece aquí apenas la armen.'}</p>
          <Datos filas={[['Organiza', ju(orgs)], ['Anotados', anotTxt], ['Cupos', px.cupos ? String(px.cupos) : ''], ['Esta semana ahí', mult]]} />
          <div className="ev-ac">
            <BotonAnotar liga={liga} c={c} estado={estado} abrir={abrirAnotar} />
            {L ? <button type="button" className="ev-lk" onClick={() => ir('llave/v:' + L.id)}>Ver la llave</button> : null}
            {d ? <a className="ev-lk" href={d.url} target="_blank" rel="noopener">Entrar a escuchar</a> : null}
            {quienes}
          </div>
        </>
      );
    } else if (e === 'cancelado') {
      const otro = hoy.find((x) => x !== c && (est(x) === 'prox' || est(x) === 'vivo'));
      cuerpo = (
        <>
          <p className="kk"><mark className="xn">Cancelado</mark><Escudo sv={c.sv} t={44} /><span>{sv}, era a las {hora(c.t)}</span></p>
          <h2 className="ev-tg tach">{titulo}</h2>
          <p>El organizador avisó que se cancela. No pierdes puntos ni racha.</p>
          <Datos filas={[['Se habían anotado', anot.length ? (cup ? Math.min(anot.length, cup) + ' de ' + cup : String(anot.length)) : ''], ['Lo canceló', sv]]} />
          <div className="ev-ac">
            {otro ? <Boton className="ev-bt" onClick={() => setSel(idEv(otro))}>Ver {tituloDe(liga, otro, true)}</Boton> : <Boton className="ev-bt" onClick={() => bajarA('evav')}>Avísame del próximo</Boton>}
          </div>
        </>
      );
    } else if (e === 'prox' || e === 'pausa') {
      const tarde = est.atrasado(c);
      cuerpo = (
        <>
          <p className="kk">
            <mark className={e === 'pausa' ? 'xn' : tarde ? 'xt' : 'f'}>{e === 'pausa' ? 'En pausa' : tarde ? 'Más tarde' : c.sh ? 'Hoy' : hora(cuando)}</mark>
            <Escudo sv={c.sv} t={44} />
            <span>{sv}, {e === 'pausa' ? 'sigue otro día' : tarde && cuando !== c.t ? <><s>{hora(c.t)}</s> {hora(cuando)}</> : tarde ? 'todavía sin hora nueva' : c.sh ? 'hora sin confirmar' : 'hoy'}</span>
          </p>
          <h2 className="ev-tg">{titulo}</h2>
          {e === 'prox' && !c.sh && utc(cuando).getTime() > liga.ahora.getTime() ? <Cuenta t={cuando} /> : null}
          <Datos filas={lleno
            ? [['Lo anunció', ju(orgs)], ['Cupos', cup + ', ya están todos'], ['Suplentes', anot.length > cup ? (anot.length - cup) + (estoy ? ', contigo' : '') : 'ninguno todavía'], ['Esta semana ahí', mult]]
            : [['Lo anunció', ju(orgs)], ['Formato', fmt], ['Anotados', anotTxt], ['Cupos', px.cupos ? String(px.cupos) : ''], ['Esta semana ahí', mult]]} />
          {lleno ? <p>Si alguien se baja, entra el primer suplente.</p> : null}
          <div className="ev-ac">
            {e === 'prox' ? <BotonAnotar liga={liga} c={c} estado={estado} abrir={abrirAnotar} /> : null}
            {quienes}
            <button type="button" className="ev-lk" onClick={() => bajarA('evav')}>Avísame cuando empiece</button>
            {c.sh ? null : <a className="ev-lk" href={gcal(liga, c)} target="_blank" rel="noopener">Agendar</a>}
          </div>
        </>
      );
    } else {
      const ll = llaveDe(liga, c);
      const T = ll ? null : est.termDe(c);
      const camp = conPuesto(liga, ll, 'Campeón');
      const podio = [['Campeón', camp], ['Subcampeón', conPuesto(liga, ll, 'Subcampeón')], ['Semifinal', conPuesto(liga, ll, 'Semifinal').concat(conPuesto(liga, ll, 'Tercero'), conPuesto(liga, ll, 'Cuarto'))]];
      cuerpo = (
        <>
          <p className="kk"><mark className="t">Terminó</mark><Escudo sv={c.sv} t={44} /><span>{sv}, a las {hora(c.t)}</span></p>
          <h2 className="ev-tg">{camp.length ? gano(camp) : T && T.camp ? 'Ganó ' + T.camp : titulo}</h2>
          <p>{camp.length || (T && T.camp) ? titulo + '. ' : ''}{[[fmt, ll && ll.tabla ? pl(ll.tabla.length, 'rapero') : ''].filter(Boolean).join(', '), !c.ll && !(T && T.camp) ? 'Terminó y todavía no anunciaron campeón' : ''].filter(Boolean).map((x) => x + '.').join(' ')}</p>
          {camp.length ? <ul className="ev-pd">{podio.map(([r, l]) => l.map((x, i) => <li key={r + i}><Cara k={x.k} n={x.n} t={46} className="ev-k" /><span>{x.n}<small>{r}</small></span></li>))}</ul> : null}
          <div className="ev-ac">
            {c.ll ? <Boton className="ev-bt" onClick={() => abrirLlave(c.ll)}>Ver la llave</Boton> : T && T.L ? <Boton className="ev-bt" onClick={() => ir('llave/v:' + T.L.id)}>Ver la llave</Boton> : null}
          </div>
        </>
      );
    }
  }
  const largo = !c || (c && (est(c) === 'hecho' ? 20 : tituloDe(liga, c).length) > 17);
  return { cls: 'ev-tx' + (largo ? ' lar' : ''), con: cuerpo };
  };
  const T0 = texto(c);
  return (
    <section className="ev-h" id="arriba" aria-label="Lo de hoy">
      <div className="ev-fo" aria-hidden="true">{escena(fondoSv) ? <img className="si" alt="" src={escena(fondoSv)} /> : null}</div>
      <div className="ev-an">
        <AltoFijo justo className={T0.cls} otras={hoy.map(texto)}>{T0.con}</AltoFijo>
        <div className="ev-ho" role="group" aria-label={hoy.length ? 'Los eventos de hoy' : 'Los últimos eventos'}>
          {hoy.map((x) => {
            const ex = est(x);
            const ll = llaveDe(liga, x);
            const camp = conPuesto(liga, ll, 'Campeón');
            return (
              <button type="button" key={idEv(x)} style={conEscena(x.sv)} aria-pressed={x === c} className={ex === 'cancelado' ? 'xno' : ''} onClick={() => setSel(idEv(x))}>
                <i>{ex === 'vivo' ? 'En vivo' : ex === 'cancelado' ? <span className="ev-xc no">Cancelado</span> : ex === 'pausa' ? 'En pausa' : x.sh && ex === 'prox' ? 'Hoy' : hora(est.cuando(x))}</i>
                <b>{tituloDe(liga, x, true)}</b>
                <small>{camp.length ? gano(camp) : nombreSv(liga, x.sv) + (ex === 'prox' && est.atrasado(x) ? ', más tarde' : '')}</small>
              </button>
            );
          })}
          {ultimas.map((ll) => (
            <button type="button" key={ll.n} style={conEscena(ll.sv)} onClick={() => abrirLlave(ll.n)}>
              <i>{diaCorto(liga.diaClave(liga.fechaLlave(ll)) || hoyK, hoyK)}</i><b>{nombreLl(liga, ll)}</b><small>{gano(conPuesto(liga, ll, 'Campeón'))}</small>
            </button>
          ))}
          <button type="button" className="avi" onClick={() => bajarA('evav')}><b>Que te avise</b><small>Del próximo, apenas salga</small></button>
        </div>
      </div>
    </section>
  );
}

/** 2. El calendario */
function Calendario({ liga, cal, est, grab, mios, J, diaRuta, estado, abrirAnotar, abrirLlave, alDeHoy, bajarA }) {
  const hoyK = liga.diaClave(liga.ahora);
  const movil = () => !!(W.matchMedia && W.matchMedia('(max-width:820px)').matches);
  // 🕒 en la compu se acuerda de cómo lo miras: quien usa las horas entra directo a las horas
  const [ver, setVer] = useState(() => { let v = ''; try { v = localStorage.getItem(VER) || ''; } catch (e) { /* el mes */ } return movil() ? 'd' : ['m', 's', 'h'].includes(v) ? v : 'm'; });
  const ancha = useAncha(1181);
  const [dia, setDia] = useState(() => (/^\d{4}-\d\d-\d\d$/.test(diaRuta || '') ? diaRuta : hoyK));
  const [ym, setYm] = useState(() => dia.slice(0, 7));
  const [sem, setSem] = useState(() => lunesDe(dia));
  const [ser, setSer] = useState('');
  const [texto, setTexto] = useState('');
  const [sog, setSog] = useState(false);
  const cuRef = useRef(null);
  const bus = norm(texto).trim();
  useEffect(() => { if (/^\d{4}-\d\d-\d\d$/.test(diaRuta || '')) { setDia(diaRuta); setYm(diaRuta.slice(0, 7)); setSem(lunesDe(diaRuta)); } }, [diaRuta]);

  const porDia = useMemo(() => {
    const m = {};
    cal.forEach((c) => { const k = liga.diaClave(c.t); if (k) (m[k] = m[k] || []).push(c); });
    Object.values(m).forEach((l) => l.sort((a, b) => (a.t < b.t ? -1 : 1)));
    return m;
  }, [cal, liga]);
  const dias = Object.keys(porDia).sort();
  const primero = dias[0] || hoyK, ultimo = dias[dias.length - 1] > hoyK ? dias[dias.length - 1] : hoyK;
  const cuenta = useMemo(() => { const c = {}; cal.forEach((x) => { c[x.sv] = (c[x.sv] || 0) + 1; }); return c; }, [cal]);
  const svs = Object.keys(cuenta).sort((a, b) => cuenta[b] - cuenta[a]);
  const grabN = (c) => (c.ll != null && grab[String(c.ll)]) || 0;
  const pasa = (c) => (!ser || c.sv === ser) && (!sog || grabN(c)) && pasaBusqueda(liga, c, bus);
  const DE = (k) => porDia[k] || [];
  const sem7 = cal.filter((c) => { const k = liga.diaClave(c.t); return k >= diaMas(hoyK, -6) && k <= hoyK; }).length;

  const elegir = (k) => {
    setDia(k);
    if (texto) setTexto('');
    try { history.replaceState(history.state, '', W.urlLG ? W.urlLG('#/eventos/' + k) : '#/eventos/' + k); } catch (e) { /* queda */ }
  };
  const irDia = (k) => { elegir(k); setYm(k.slice(0, 7)); setSem(lunesDe(k)); };
  const anima = (n) => { const x = cuRef.current; if (x && x.animate && !quieto()) x.animate([{ opacity: 0.2, transform: 'translateX(' + n * 26 + 'px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.16,1,.3,1)' }); };
  const D2 = ver === 'd';
  const ymMas = (n) => { const [y, m] = ym.split('-').map(Number); const d = new Date(Date.UTC(y, m - 1 + n, 1)); return d.toISOString().slice(0, 7); };
  const puedeAtras = ver === 'm' ? ym > primero.slice(0, 7) : sem > lunesDe(primero);
  const puedeSig = ver === 'm' ? ym < ultimo.slice(0, 7) : sem < lunesDe(ultimo);
  const mueve = (n) => { if (ver === 'm') setYm(ymMas(n)); else setSem(diaMas(sem, (D2 ? 14 : 7) * n)); anima(n); };
  const cambiaVer = (v) => { if (v === ver) return; if (v === 'm') setYm((ver !== 'm' ? diaMas(sem, 3) : dia).slice(0, 7)); else if (!(/[sh]/.test(ver) && /[sh]/.test(v))) setSem(lunesDe(dia)); setVer(v); if (!movil()) try { localStorage.setItem(VER, v); } catch (e) { /* sin almacenamiento */ } };
  const rango = (a, b) => (fd(a).getUTCMonth() === fd(b).getUTCMonth() ? fd(a).getUTCDate() + ' al ' + fd(b).getUTCDate() + ' ' + mes3(b) : fd(a).getUTCDate() + ' ' + mes3(a) + ' al ' + fd(b).getUTCDate() + ' ' + mes3(b));
  const titulo = ver === 'm' ? MESES[Number(ym.slice(5)) - 1] : D2 ? rango(diaMas(sem, -7), diaMas(sem, 6)) : rango(sem, diaMas(sem, 6));

  // las celdas del mes (o las dos semanas de «Días»)
  const ini = D2 ? diaMas(sem, -7) : lunesDe(ym + '-01');
  const finMes = D2 ? '' : (() => { const [y, m] = ym.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10); })();
  const nf = D2 ? 2 : Math.ceil((Math.round((fd(finMes) - fd(ini)) / 86400000) + 1) / 7);
  const celdas = [];
  for (let i = 0; i < nf * 7; i += 1) celdas.push(diaMas(ini, i));
  const celda = (k) => {
    const otro = !D2 && k.slice(0, 7) !== ym;
    if (otro) return <button type="button" key={k} className="ev-d ot" aria-pressed={k === dia} aria-label={diaLargo(k)} onClick={() => elegir(k)}><b>{fd(k).getUTCDate()}</b></button>;
    const P = DE(k).filter(pasa);
    const y = P.some((c) => c.ll != null && mios.has(String(c.ll)));
    const G = P.reduce((a, c) => a + grabN(c), 0);
    const T = P.slice().sort((a, b) => ((y && b.ll != null && mios.has(String(b.ll))) ? 1 : 0) - ((y && a.ll != null && mios.has(String(a.ll))) ? 1 : 0) || (est(b) === 'vivo') - (est(a) === 'vivo'));
    const s = T[0] && T[0].sv;
    const n = P.length - 1;
    return (
      <button type="button" key={k} className={'ev-d' + (k > hoyK ? ' fut' : '') + (k === hoyK ? ' hoy' : '') + (s ? ' con' : '') + (y ? ' mio' : '')} aria-pressed={k === dia} style={s ? conEscena(s) : undefined}
        aria-label={diaLargo(k) + (k === hoyK ? ', hoy' : '') + ', ' + (P.length ? pl(P.length, 'evento') + ', ' + Array.from(new Set(T.map((c) => nombreSv(liga, c.sv)))).join(', ') : 'sin eventos') + (G ? ', ' + pl(G, 'batalla') + ' para escuchar' : '') + (y ? ', rapeaste tú' : '')}
        onClick={() => elegir(k)}
        onKeyDown={(e) => { const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]; if (!d) return; e.preventDefault(); const kk = diaMas(k, d); elegir(kk); const b = e.currentTarget.parentNode.querySelector('[data-d="' + kk + '"]'); if (b) b.focus(); }}
        data-d={k}>
        <b>{fd(k).getUTCDate()}</b>
        {G && !sog ? <i className="ev-g2" /> : null}
        {s ? <span className="lo">{y && liga.yo ? <Cara k={liga.yo.k} n={liga.yo.n} t={0} className="ev-k tuy" /> : <Escudo sv={s} t={40} />}{sog ? <small className="oi">{G}</small> : n ? <small>+{n}</small> : null}</span> : null}
      </button>
    );
  };

  const hBus = (c) => fd(liga.diaClave(c.t)).getUTCDate() + ' ' + mes3(liga.diaClave(c.t));
  const detalle = (c) => {
    const e = est(c), ll = llaveDe(liga, c), camp = conPuesto(liga, ll, 'Campeón'), sv = nombreSv(liga, c.sv);
    if (e === 'vivo') return sv + ', en vivo ahora';
    if (e === 'cancelado') return sv + ', se canceló';
    if (e === 'pausa') return sv + ', en pausa';
    if (e === 'prox') return sv + (est.atrasado(c) ? ', más tarde' : ', se puede anotar');
    if (camp.length) return gano(camp).replace(/^G/, 'g') + (c.n ? '' : ', en ' + siglaDe(c.sv));
    return sv + (c.ll ? '' : ', sin final cargada');
  };
  const tocar = (c) => {
    if (c.ll) { abrirLlave(c.ll); return; }
    if (liga.diaClave(c.t) === hoyK) { alDeHoy(); return; }
    if (est(c) === 'prox' && estado && estado.on && idMsg(c.link)) { abrirAnotar(c); return; }
    const d = aDonde(liga, c, false);
    if (d) W.open(d.url, '_blank', 'noopener');
  };
  const oyb = (c) => (grabN(c) ? <button type="button" className="oy" aria-label={'Escuchar ' + tituloDe(liga, c) + ', ' + pl(grabN(c), 'batalla')} onClick={() => abrirLlave(c.ll)}><span className="pl" aria-hidden="true" /><span>Escuchar</span></button> : null);
  const horaDe = (c) => (est(c) === 'vivo' ? 'En vivo' : c.sh && est(c) === 'prox' ? 'Sin hora' : hora(est.cuando(c)));
  // 🕒 la lista de un día es una línea de horas (`ln`): la hora va delante y la línea une los eventos. En el buscador, con su fecha
  const fila = (c, conFecha) => (
    <div className={'ev-fi' + (conFecha ? '' : ' ln')} key={idEv(c)}>
      <button type="button" className={est(c) === 'cancelado' ? 'xno' : ''} onClick={() => tocar(c)}>
        <Escudo sv={c.sv} t={48} className="ev-log" />
        <span>{conFecha ? null : <time>{horaDe(c)}</time>}<b>{tituloDe(liga, c, true)}</b><small>{conFecha && grabN(c) ? hBus(c) + ', ' : ''}{detalle(c)}</small></span>
        {conFecha && !grabN(c) ? <time>{hBus(c)}</time> : null}
      </button>
      {oyb(c)}
    </div>
  );
  const carta = (c, uno) => {
    const ll = llaveDe(liga, c), camp = conPuesto(liga, ll, 'Campeón');
    const conTj = camp.filter((x) => x.k && liga.cartaUrl(x.k, 'temporada')).slice(0, 3);
    return (
      <div className={'ev-pq' + (uno ? ' uno' : ' ln') + (grabN(c) ? ' gr1' : '')} key={idEv(c)} style={conEscena(c.sv)}>
        <button type="button" className={est(c) === 'cancelado' ? 'xno' : ''} onClick={() => tocar(c)}>
          <span><time>{horaDe(c)}</time><b className="ev-tg">{tituloDe(liga, c, true)}</b><small>{detalle(c)}</small></span>
          {conTj.length ? <span className="ev-tq">{conTj.map((x) => <Tarjeta key={x.k} k={x.k} chica />)}</span>
            : camp.length ? <span className="cq">{camp.slice(0, 3).map((x, i) => <Cara key={i} k={x.k} n={x.n} t={58} className="ev-k" />)}</span>
              : <Escudo sv={c.sv} t={48} className="ev-log" />}
        </button>
        {oyb(c)}
      </div>
    );
  };
  const limpiar = () => { setSer(''); setSog(false); setTexto(''); };
  // debajo de un evento solo: su podio si ya terminó; si no, a qué horas suele haber ese día
  const solo = (c) => {
    const ll = llaveDe(liga, c);
    const podio = ll ? [['Campeón', conPuesto(liga, ll, 'Campeón')], ['Subcampeón', conPuesto(liga, ll, 'Subcampeón')], ['Semifinal', conPuesto(liga, ll, 'Semifinal').concat(conPuesto(liga, ll, 'Tercero'), conPuesto(liga, ll, 'Cuarto'))]].filter((x) => x[1].length) : [];
    const k = liga.diaClave(c.t);
    const horas = k >= hoyK ? suele(J(), dowDe(k), 3, ser) : [];
    if (!podio.length && !horas.length) return null;
    return (
      <div className="na ev-so" key="solo">
        {podio.length ? <ul className="ev-pd">{podio.map(([r, l]) => l.slice(0, 2).map((x, i) => <li key={r + i}><Cara k={x.k} n={x.n} t={46} className="ev-k" /><span>{x.n}<small>{r}</small></span></li>))}</ul> : null}
        {horas.length ? <><p>Los {DIAS_PLURAL[fd(k).getUTCDay()]} suele haber a estas horas:</p>{sueleUl(k, 3)}<Boton tono="n" chico className="ev-bt" onClick={() => bajarA('evav')}>Avísame cuando salga otro</Boton></> : null}
      </div>
    );
  };
  const sueleUl = (k, n) => {
    const l = suele(J(), dowDe(k), n, ser);
    return l.length ? <ul className="ev-su">{l.map((x) => <li key={x[0]}><Escudo sv={x[1]} t={48} className="ev-log" /><b className="ev-tg">{horaDeMin(x[0] * 60)}</b><span>{nombreSv(liga, x[1])}</span></li>)}</ul> : null;
  };
  let panel;
  if (bus) {
    const L = cal.filter(pasa).sort((a, b) => (a.t < b.t ? 1 : -1));
    panel = (
      <>
        <div className="ev-pt" style={conEscena((L[0] || {}).sv)}><b className="ev-tg">«{texto.trim()}»</b><span>{L.length ? pl(L.length, 'evento') : 'No aparece en ningún evento'}</span></div>
        <div className="ev-li">{L.length ? L.slice(0, 60).map((c) => fila(c, true))
          : <div className="na"><p>Prueba con menos letras, o busca el nombre del evento.</p><button type="button" className="ev-lk" onClick={limpiar}>Volver al calendario</button></div>}</div>
      </>
    );
  } else {
    const T = DE(dia), L = T.filter(pasa);
    const vivos = L.filter((c) => est(c) !== 'cancelado');
    const gr = L.filter(grabN).length;
    const m = ser && dia === hoyK ? multTxt(liga.multEn(ser, liga.ahora)) : '';
    const s = dia > hoyK && !L.length ? 'Todavía no hay nada anunciado'
      : L.length ? pl(vivos.length, 'evento') + (gr && !sog ? ', ' + pl(gr, 'grabado') : '') + (ser ? (m ? '. ' + m + ' esta semana' : ' en ' + nombreSv(liga, ser)) : '')
        : sog ? 'Ese día no se grabó' : 'Ese día no hubo' + (ser ? ' en ' + nombreSv(liga, ser) : ' eventos');
    const dc = diaCorto(dia, hoyK);
    // «Ahora», entre lo que ya pasó y lo que falta: sólo hoy, y con algo de los dos lados
    const enLinea = (l) => {
      const o = l.map((c) => (l.length < 4 ? carta(c, l.length < 2) : fila(c)));
      const i = dia === hoyK ? l.findIndex((c) => utc(est.cuando(c)) > liga.ahora) : -1;
      if (i > 0) o.splice(i, 0, <p className="ev-ah" key="ahora"><b>Ahora</b>{hora(liga.ahora)}</p>);
      return o;
    };
    panel = (
      <>
        <div className="ev-pt" style={conEscena(ser || (L[0] || T[0] || {}).sv)}><b className="ev-tg">{/^(Hoy|Ayer|Mañana)$/.test(dc) ? dc + ', ' + fd(dia).getUTCDate() : dc}</b><span>{s}</span></div>
        <div className="ev-li">
          {L.length ? enLinea(L).concat(L.length === 1 ? [solo(L[0])] : [])
            : dia >= hoyK ? (
              <div className="na">
                <p>Casi todos se anuncian unos quince minutos antes.{sueleUl(dia, 3) ? ' Los ' + DIAS_PLURAL[fd(dia).getUTCDay()] + ' suele haber a estas horas:' : ''}</p>
                {sueleUl(dia, 3)}
                <Boton tono="n" chico className="ev-bt" onClick={() => bajarA('evav')}>Avísame cuando salga</Boton>
              </div>
            ) : (
              <div className="na">
                <p>{T.length ? 'Ese día hubo ' + pl(T.length, 'evento') + (sog ? ', sin grabar' : ' en otros servidores') + '.' : 'Un día tranquilo. Prueba con otro.'}</p>
                {T.length ? <button type="button" className="ev-lk" onClick={limpiar}>{T.length === 1 ? 'Ver ese evento' : 'Ver los ' + T.length + ' eventos'}</button> : null}
              </div>
            )}
        </div>
      </>
    );
  }
  const semana = [0, 1, 2, 3, 4, 5, 6].map((i) => {
    const k = diaMas(sem, i), L = DE(k).filter(pasa);
    return (
      <div className={'ev-sd' + (k === hoyK ? ' hoy' : '')} key={k}>
        <h3>{k === hoyK ? 'Hoy, ' + fd(k).getUTCDate() : mayus(DIAS[fd(k).getUTCDay()].slice(0, 3)) + ' ' + fd(k).getUTCDate()}</h3>
        <div>
          {L.length ? L.map((c) => {
            const e = est(c), camp = conPuesto(liga, llaveDe(liga, c), 'Campeón');
            return (
              <button type="button" key={idEv(c)} className={'ev-b' + (e === 'cancelado' ? ' xno' : '')} style={{ '--k': colorSv(liga, c.sv), '--q': tintaSobre(colorSv(liga, c.sv)) }} onClick={() => tocar(c)}>
                {grabN(c) ? <i className="gm" /> : null}
                <time>{hora(est.cuando(c))}, {siglaDe(c.sv)}</time><b>{tituloDe(liga, c, true)}</b>
                {camp.length ? <small>{ju(camp.map((x) => x.n))}</small> : e === 'vivo' ? <small>En vivo</small> : e === 'cancelado' ? <small>Cancelado</small> : e === 'prox' && est.atrasado(c) ? <small>Más tarde</small> : null}
              </button>
            );
          }) : k > hoyK && suele(J(), dowDe(k), 4, ser).length ? (
            <><p className="va">Aún nada. Suele haber:</p>{suele(J(), dowDe(k), 4, ser).map((x) => <p className="ev-gh" key={x[0]}><b className="ev-tg">{horaDeMin(x[0] * 60)}</b><Escudo sv={x[1]} t={48} className="ev-log" /><span>{siglaDe(x[1])}</span></p>)}</>
          ) : <p className="va">{ser || bus ? 'Ninguno' : 'Sin eventos'}</p>}
        </div>
      </div>
    );
  });
  const M = !/[sh]/.test(ver) || !!bus;
  return (
    <section className="ev-ca" id="evca" aria-labelledby="evc1">
      <div className="ev-an">
        <div className="ev-cc">
          <div><h2 className="ev-tg" id="evc1">Calendario</h2><p>{pl(cal.length, 'evento')} en el calendario de la temporada, {sem7} en los últimos siete días. {Object.keys(grab).length ? 'Casi todos los días tienen algo grabado: toca uno y escucha.' : 'Toca un día y mira qué hubo.'} Las horas van en tu hora.</p></div>
          <form role="search" onSubmit={(e) => e.preventDefault()}>
            <label className="ev-ocu" htmlFor="evin">Busca un rapero o un evento</label>
            <input id="evin" type="text" inputMode="search" enterKeyHint="search" autoComplete="off" placeholder="Rapero o evento" value={texto} onChange={(e) => setTexto(e.target.value)} />
            {texto ? <button type="button" aria-label="Borrar lo escrito" onClick={() => setTexto('')}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg></button> : null}
          </form>
        </div>
        <div className="ev-des"><div className="ev-sv" role="group" aria-label="Servidor">
          <button type="button" aria-pressed={!ser} onClick={() => setSer('')}><span className="td">Todo</span>Todos<small>{cal.length}</small></button>
          {svs.map((s) => <button type="button" key={s} aria-pressed={ser === s} aria-label={nombreSv(liga, s) + ', ' + pl(cuenta[s], 'evento')} onClick={() => setSer(ser === s ? '' : s)}><Escudo sv={s} t={48} />{siglaDe(s)}<small>{cuenta[s]}</small></button>)}
        </div></div>
        <div className="ev-cb">
          <div className="ev-mn">
            <button type="button" aria-label={ver === 'm' ? 'Mes anterior' : D2 ? 'Dos semanas antes' : 'Semana anterior'} disabled={!puedeAtras} onClick={() => mueve(-1)}><Flecha izq /></button>
            <b className="ev-tg" id="evmt" role="status">{titulo}</b>
            <button type="button" aria-label={ver === 'm' ? 'Mes siguiente' : D2 ? 'Dos semanas después' : 'Semana siguiente'} disabled={!puedeSig} onClick={() => mueve(1)}><Flecha /></button>
          </div>
          <div className="ev-vi" role="group" aria-label="Cómo verlo">
            {[['d', 'Días'], ['m', 'Mes'], ['s', 'Semana'], ['h', 'Horas']].map(([v, t]) => <button type="button" key={v} data-v={v} aria-pressed={ver === v} onClick={() => cambiaVer(v)}>{t}</button>)}
            {Object.keys(grab).length ? <button type="button" id="evso" aria-pressed={sog} onClick={() => setSog(!sog)}><i className="gm" aria-hidden="true" />Grabados</button> : null}
            <button type="button" data-hoy onClick={() => irDia(hoyK)}>Hoy</button>
          </div>
        </div>
        <div className={'ev-cu' + (D2 ? ' dd' : '')} ref={cuRef}>
          {M ? <div className="ev-me" id="evme" style={{ '--nf': nf }}>{['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'].map((x) => <span key={x}>{x}</span>)}{celdas.map(celda)}</div> : null}
          {M ? <div className="ev-pa" id="evpa" role="status">{panel}</div> : null}
          {M ? null : ver === 'h' ? <Horas liga={liga} sem={sem} hoyK={hoyK} J={J} ser={ser} DE={DE} pasa={pasa} est={est} tocar={tocar} grabN={grabN} ancha={ancha} /> : <div className="ev-se" id="evse">{semana}</div>}
        </div>
      </div>
    </section>
  );
}

/** 3. Los últimos campeones */
function Campeones({ liga, abrirLlave, ir, P }) {
  const A = useAplausos();
  const ro = useRef(null);
  const [fin, setFin] = useState([true, false]);
  const ls = useMemo(() => liga.llavesPorFecha().filter((x) => liga.campeon(x).length).slice(0, 9), [liga]);
  const pubs = useMemo(() => pubsDe(liga), [liga]);
  // quiénes ganaron más eventos en la temporada
  const mas = useMemo(() => Object.entries((P && P.p) || {}).map(([k, v]) => [k, (v.ev || []).filter((r) => r[1] === 'Campeón').length]).filter((x) => x[1] > 1).sort((a, b) => b[1] - a[1]).slice(0, 3), [P]);
  const hoyK = liga.diaClave(liga.ahora);
  const mide = () => { const r = ro.current; if (r) setFin([r.scrollLeft < 8, r.scrollLeft + r.clientWidth > r.scrollWidth - 8]); };
  useEffect(() => { mide(); }, [ls.length]);
  if (!ls.length) return null;
  const corre = (n) => { const r = ro.current; if (r) r.scrollBy({ left: n * r.clientWidth * 0.7, behavior: quieto() ? 'auto' : 'smooth' }); };
  return (
    <section className="ev-co" id="evco" aria-labelledby="evo1">
      <div className="ev-an ev-cb2">
        <div><h2 className="ev-tg" id="evo1">Los últimos campeones</h2></div>
        <div className="ev-fl">
          <button type="button" aria-label="Campeones anteriores" disabled={fin[0]} onClick={() => corre(-1)}><Flecha izq /></button>
          <button type="button" aria-label="Más campeones" disabled={fin[1]} onClick={() => corre(1)}><Flecha /></button>
        </div>
      </div>
      <ul className="ev-ro" ref={ro} tabIndex={0} aria-label="Campeones" onScroll={mide}>
        {ls.map((ll) => {
          const camp = conPuesto(liga, ll, 'Campeón');
          const nombres = ju(camp.map((x) => x.n));
          const conTj = camp.filter((x) => x.k && liga.cartaUrl(x.k, 'temporada'));
          const pub = pubs[String(ll.n)];
          const mio = pub ? !!A.mios[pub.id] : false;
          const tuyo = pub && liga.yo && (pub.ks || []).includes(liga.yo.k);
          const k = liga.diaClave(liga.fechaLlave(ll));
          return (
            <li key={ll.n}>
              <button type="button" className="ev-cp" aria-label={nombres + ', ver el evento'} onClick={() => abrirLlave(ll.n)}>
                <Foto src={escena(ll.sv)} />
                {conTj.length === camp.length ? <span className={'ev-tj d' + Math.min(3, conTj.length)}>{conTj.slice(0, 3).map((x) => <Tarjeta key={x.k} k={x.k} chica />)}</span>
                  : <span className="ev-cn2" style={{ '--ch': Math.max(5.3, ...camp.slice(0, 3).map((x) => x.n.length)) }}>{camp.slice(0, 3).map((x, i) => <em key={i}>{x.n}</em>)}</span>}
              </button>
              <h3>{nombres}</h3>
              <p>{nombreLl(liga, ll)}. {k ? diaCorto(k, hoyK) + ', ' : ''}{nombreSv(liga, ll.sv)}</p>
              {pub && !tuyo ? <button type="button" className="ev-lk" disabled={mio || !!A.va[pub.id]} aria-label={(mio ? 'Felicitaste a ' : 'Felicitar a ') + nombres} onClick={() => { if (W.felicitar) W.felicitar(pub.id); }}>{mio ? 'Felicitado' : 'Felicitar'}</button> : null}
            </li>
          );
        })}
      </ul>
      <div className="ev-an"><p className="ev-tt">{mas.length === 3 ? <span>Los que más ganaron esta temporada: {mas.map(([k, n], i) => <span key={k}>{i === 1 ? '; ' : i ? ' y ' : ''}<b>{liga.nombreDe(k)}</b>, {n}</span>)}.</span> : null}<button type="button" className="ev-lk" onClick={() => ir('ranking/podios')}>Ver los podios</button></p></div>
    </section>
  );
}

/** 5. Así te fue */
const NIVEL = { Cuartos: 2, Semifinal: 3, Tercero: 3, Cuarto: 3, 'Tercer puesto': 3, Subcampeón: 4, Campeón: 5 };
function AsiTeFue({ liga, P, hayHoy, abrirLlave, bajarA, ir }) {
  const [sel, setSel] = useState(-1);
  const ba = useRef(null);
  const yo = liga.yo;
  const mios = useMemo(() => {
    const ev = (yo && P && P.p && P.p[yo.k] && P.p[yo.k].ev) || [];
    const E = (P && P.e) || {};
    return ev.map((r) => ({ ll: r[0], puesto: r[1], pts: Number(r[2]) || 0, e: E[r[0]] || E[String(r[0])] || [] })).filter((x) => x.e.length)
      .sort((a, b) => diaEv(a.e) - diaEv(b.e));
  }, [P, yo]);
  useEffect(() => { const z = ba.current; if (z) z.scrollLeft = 99999; }, [mios.length]);
  if (!mios.length) {
    if (yo && !P) return null;   // todavía llegando
    return (
      <section className="ev-tu" id="evtu" aria-label="Tu historia"><div className="ev-an">
        <div className="ev-nt">
          <div><h2 className="ev-tg">Aquí va tu historia</h2><p>Cada evento en el que rapees queda en este lugar: hasta dónde llegaste, a quién le ganaste y tu nota.{hayHoy ? ' Empieza con el de hoy.' : ''}</p></div>
          <Boton className="ev-bt" onClick={() => bajarA(hayHoy ? 'arriba' : 'evav')}>{hayHoy ? 'Ver el de hoy' : 'Avísame del próximo'}</Boton>
        </div>
      </div></section>
    );
  }
  const i = sel < 0 || sel >= mios.length ? mios.length - 1 : sel;
  const x = mios[i];
  const finales = mios.filter((m) => /ampeón/.test(m.puesto)).length, ganados = mios.filter((m) => m.puesto === 'Campeón').length;
  const nom = (m) => nombreLl(liga, (liga.d.llaves || {})[m.ll], m.e[0]);
  // tu nota de esa noche, si la llave la trae (`llaves_web.notas()`)
  const dicho = (x) => {
    const Lx = (liga.d.llaves || {})[x.ll], mia = miFila(liga, Lx);
    const nota = mia && Lx.notas && Lx.notas.v ? Lx.notas.v[limpio(mia[0]).toLowerCase()] : null;
    const t = diaEv(x.e);
    const k = t ? new Date(t).toISOString().slice(0, 10) : '';
    return (k ? mayus(diaLargo(k)) + ', ' : '') + nombreSv(liga, x.e[1]) + '. ' + x.puesto + (nota ? ', con nota ' + String(nota).replace('.', ',') : '') + (x.pts ? ' y ' + num(x.pts) + ' puntos' : '') + '.';
  };
  const cuadro = (x) => (
    <>
      <Escudo sv={x.e[1]} t={48} className="ev-log" />
      <div><b>{nom(x)}</b>{dicho(x)}</div>
      <Boton tono="m" chico className="ev-bt" onClick={() => abrirLlave(x.ll)}>Ver la llave</Boton>
      <button type="button" className="ev-lk" onClick={() => ir('r/' + encodeURIComponent(yo.k))}>Todo tu historial</button>
    </>
  );
  // los tres de texto más largo alcanzan para saber cuánto puede medir
  const largos = mios.slice().sort((a, b) => (nom(b) + dicho(b)).length - (nom(a) + dicho(a)).length).slice(0, 3);
  return (
    <section className="ev-tu" id="evtu" aria-labelledby="evt1"><div className="ev-an"><div>
      <div className="ev-tc"><h2 className="ev-tg" id="evt1">Así te fue</h2><p>{pl(mios.length, 'evento')} esta temporada. Llegaste a {pl(finales, 'final', 'finales')} y ganaste {ganados}.</p></div>
      <div className="ev-tb">
        <div className="ev-ej" aria-hidden="true"><span>Campeón</span><span>Final</span><span>Semifinal</span><span>Cuartos</span><span>Antes</span></div>
        <div className="ev-ba" ref={ba} role="group" aria-label="Tus eventos, del primero al último">
          {mios.map((m, j) => <button type="button" key={m.ll} className={m.puesto === 'Campeón' ? 'ca' : ''} aria-pressed={j === i} aria-label={nom(m) + ': ' + m.puesto} onClick={() => setSel(j)}><i style={{ '--h': NIVEL[m.puesto] || 1 }} /></button>)}
        </div>
      </div>
      <p className="ev-ley">Cada barra es un evento: más alta, más lejos llegaste. En rosa, los que ganaste.</p>
      <AltoFijo className="ev-td" role="status" otras={largos.map(cuadro)}>{cuadro(x)}</AltoFijo>
    </div></div></section>
  );
}

/** Los avisos: la campana de siempre (`window.Campana`), por servidor, y el calendario para Google, Apple y Outlook */
function useCampana() {
  const leer = () => (W.Campana ? W.Campana.estado() : null);
  const [e, setE] = useState(leer);
  useEffect(() => {
    const f = () => setE(leer());
    W.addEventListener('lg:campana', f);
    const t = setTimeout(f, 600);
    return () => { W.removeEventListener('lg:campana', f); clearTimeout(t); };
  }, []);
  return e;
}
function Avisos({ liga, cal }) {
  const e = useCampana();
  const C = W.Campana;
  const [dijo, setDijo] = useState('');
  // antes de activar eliges tus servidores; se guardan recién cuando el teléfono dio permiso
  const [quiero, setQuiero] = useState(null);
  const manda = useRef(null);
  const activa = !!(e && e.activa);
  useEffect(() => { if (activa && manda.current && C) { const l = manda.current; manda.current = null; l.forEach((s) => C.elegir(s)); } }, [activa, C]);
  const deA = useMemo(() => { const n = {}; (cal || []).forEach((c) => { n[c.sv] = (n[c.sv] || 0) + 1; }); return n; }, [cal]);
  const ICS = typeof location !== 'undefined' && !/^(localhost|127\.|\[::1\])/.test(location.hostname) ? location.host + '/calendario.ics' : 'underlegends.pages.dev/calendario.ics';
  const tactil = !!(W.matchMedia && W.matchMedia('(pointer: coarse)').matches);
  const android = typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent || '');
  const dentro = (e, quiero) => {
    if (!e || !C) return null;
    let cuerpo = null;
    const prendido = (sv) => (sv === e.pruebaSv ? !!e.prueba : e.todos || e.elegidos.includes(sv));
    const tocar = (sv) => {
      if (sv === e.pruebaSv || !prendido(sv)) { C.elegir(sv); return; }
      if (e.todos) { e.svs.forEach((s) => { if (s.sv !== sv && s.sv !== e.pruebaSv) C.elegir(s.sv); }); return; }
      if (e.elegidos.length > 1) C.elegir(sv);
    };
    if (!e.soporta) cuerpo = <><h3 className="ev-tg">Que te avise</h3><p>{e.ios && !e.instalada ? 'En iPhone los avisos llegan con la página en tu pantalla de inicio: toca Compartir, «Agregar a inicio», y ábrela desde ese ícono.' : 'Este navegador no puede recibir avisos. Prueba con Chrome, Firefox o Edge.'}</p></>;
    else if (e.negado) cuerpo = <><h3 className="ev-tg">Que te avise</h3><p>Los avisos de esta página están bloqueados. Toca el candado al lado de la dirección, permite las notificaciones y recarga.</p></>;
    else if (!e.activa) {
      const ls = (e.svs.length ? e.svs.map((s) => s.sv).filter((s) => s !== e.pruebaSv) : Object.keys(deA)).sort((a, b) => (deA[b] || 0) - (deA[a] || 0)).slice(0, 8);
      const q = quiero || new Set();
      const alt = (s) => { const n = new Set(q); if (n.has(s)) n.delete(s); else n.add(s); setQuiero(n); };
      cuerpo = (
        <>
          <h3 className="ev-tg">Que te avise</h3><p>Elige tus servidores. Te suena en el celular apenas anuncien uno.</p>
          <div className="ev-as" role="group" aria-label="Servidores">{ls.map((s) => <button type="button" key={s} aria-pressed={q.has(s)} aria-label={nombreSv(liga, s)} onClick={() => alt(s)}><Escudo sv={s} t={50} />{siglaDe(s)}</button>)}</div>
          <Boton tono="n" className="ev-bt" onClick={() => { manda.current = q.size ? [...q] : null; C.activar(); }}>{q.size ? 'Activar ' + pl(q.size, 'aviso') : 'Activar todos'}</Boton>
        </>
      );
    }
    else {
      const on = e.svs.filter((s) => prendido(s.sv) && s.sv !== e.pruebaSv);
      cuerpo = (
        <>
          <h3 className="ev-tg">Listo, te avisamos</h3>
          <p>Te suena en el celular apenas anuncien uno{e.todos || !on.length ? '' : ' en ' + (on.length > 2 ? on.length + ' servidores' : ju(on.map((s) => s.n || nombreSv(liga, s.sv))))}.</p>
          {e.svs.length > 1 ? <div className="ev-as" role="group" aria-label="Servidores">{e.svs.map((s) => <button type="button" key={s.sv} aria-pressed={prendido(s.sv)} aria-label={s.n || nombreSv(liga, s.sv)} onClick={() => tocar(s.sv)}><Escudo sv={s.sv} t={34} />{siglaDe(s.sv)}</button>)}</div> : null}
          <Boton tono="v" hecho className="ev-bt" onClick={() => C.probar()}>Mandar uno de prueba</Boton>
          <button type="button" className="ev-lk" onClick={() => C.desactivar()}>Desactivar</button>
        </>
      );
    }
    return cuerpo;
  };
  const cuerpo = dentro(e, quiero);
  // los otros estados, para que elegir o activar no mueva la página: sin activar, con uno y con ocho
  const primeros = Object.keys(deA).sort((a, b) => deA[b] - deA[a]).slice(0, 8);
  const falso = (activa, elegidos) => Object.assign({}, e, { soporta: true, negado: false, activa, todos: false, elegidos, svs: activa ? primeros.map((sv) => ({ sv })) : [], msg: '' });
  const pie = (
      <div className="ev-cl">
        <b>{cuerpo ? 'O en tu calendario' : 'En tu calendario'}</b>
        {tactil ? null : <a className="ev-lk" href={'https://calendar.google.com/calendar/render?cid=' + encodeURIComponent('webcal://' + ICS)} target="_blank" rel="noopener">Google Calendar</a>}
        {android ? null : <a className="ev-lk" href={'webcal://' + ICS}>Calendario del iPhone</a>}
        <button type="button" className="ev-lk" aria-live="polite" onClick={async () => { setDijo((await copiar('https://' + ICS)) ? 'Enlace copiado' : 'No se pudo copiar'); setTimeout(() => setDijo(''), 2600); }}>{dijo || 'Copiar el enlace'}</button>
      </div>
  );
  return (
    <AltoFijo className="ev-av" id="evav" otras={C && e && !e.negado ? [falso(false, []), falso(true, [primeros[0]]), falso(true, primeros)].map((f) => <>{dentro(f, new Set(f.activa ? [] : primeros))}{pie}</>) : []}>
      {cuerpo}
      {e && e.msg ? <p role="status">{e.msg}</p> : null}
      {pie}
    </AltoFijo>
  );
}

/** 6. ¿Cuándo suele haber? */
const BLOQUES = [8, 10, 12, 14, 16, 18, 20, 22, 0];
const bloqueDe = (m) => { const h = Math.floor(m / 120) * 2; return h === 2 ? 0 : h === 4 || h === 6 ? 8 : h; };
const h2 = tramoHoras;
function Cuando({ liga, J, cal }) {
  const { C, max, mejor, semanas, desde } = useMemo(() => {
    const c = {};
    let mx = 0, pri = '';
    J().forEach((x) => { const k = fd(x.k).getUTCDay() + '-' + bloqueDe(x.m); (c[k] = c[k] || []).push(x); mx = Math.max(mx, c[k].length); if (!pri || x.k < pri) pri = x.k; });
    const hoyK = liga.diaClave(liga.ahora);
    return { C: c, max: mx, mejor: Object.keys(c).sort((a, b) => c[b].length - c[a].length)[0] || '', desde: pri,
      semanas: pri ? Math.max(1, Math.round((fd(hoyK) - fd(pri)) / (7 * 86400000))) : 0 };
  }, [J, liga]);
  const [sel, setSel] = useState('');
  const hc = sel || mejor;
  const OR = useMemo(() => {
    const o = {};
    J().forEach((x) => { const y = x.c ? x.c : x; (liga.orgsDe(y.px && (y.px.org || y.px.os) ? y.px : y) || []).forEach((p) => { const n = limpio(p.f ? p.f.n : p.n); if (n) { const s = o[x.sv] = o[x.sv] || {}; s[n] = (s[n] || 0) + 1; } }); });
    return Object.fromEntries(Object.keys(o).map((s) => [s, Object.keys(o[s]).filter((n) => o[s][n] > 1).sort((a, b) => o[s][b] - o[s][a]).slice(0, 3)]));
  }, [J, liga]);
  const dice = (hc) => {
    if (!hc) return null;
    const [d, h] = hc.split('-').map(Number), l = C[hc] || [], c = {};
    l.forEach((x) => { c[x.sv] = (c[x.sv] || 0) + 1; });
    const s = Object.keys(c).sort((a, b) => c[b] - c[a]);
    const q = OR[s[0]] || [];
    return l.length
      ? <><b>{mayus(DIAS[d])}, de {h2(h)}.</b> Hubo {pl(l.length, 'evento')} en {pl(semanas, 'semana')}, {s.length > 1 ? 'sobre todo en ' : 'en '}{nombreSv(liga, s[0])}.{q.length ? (q.length > 1 ? ' Ahí suelen organizar ' : ' Ahí suele organizar ') + ju(q) + '.' : ''}</>
      : <><b>{mayus(DIAS[d])}, de {h2(h)}.</b> A esa hora casi nunca hay. Buen momento para organizar el tuyo.</>;
  };
  const mide = Object.keys(C).sort((a, b) => C[b].length - C[a].length);
  const muestra = mide.filter((k, n) => mide.findIndex((z) => (C[z][0] || {}).sv === (C[k][0] || {}).sv) === n).slice(0, 8);
  return (
    <section className="ev-cn" id="evcn" aria-labelledby="evn1"><div className="ev-an ev-ng">
      {max ? (
        <div className="ev-nz">
          <h2 className="ev-tg" id="evn1">¿Cuándo suele haber?</h2>
          <p>Cuántos hubo a cada hora{desde ? ' desde ' + MESES[fd(desde).getUTCMonth()] : ''}. Toca una y mira en qué servidor.</p>
          <div className="ev-ma2" role="group" aria-label="Día y hora">
            <span className="z0" />{BLOQUES.map((h) => <span className="hh" key={h}>{horaDeMin(h * 60)}</span>)}
            {[1, 2, 3, 4, 5, 6, 0].map((d) => [<span key={'d' + d}>{mayus(DIAS[d].slice(0, 3))}</span>].concat(BLOQUES.map((h) => {
              const n = (C[d + '-' + h] || []).length, f = Math.sqrt(n / max) * 0.94;
              return <button type="button" key={d + '-' + h} aria-pressed={hc === d + '-' + h} aria-label={DIAS[d] + ', de ' + h2(h) + ': ' + pl(n, 'evento')} style={{ '--f': f.toFixed(2), '--q': f > 0.61 ? '#000' : '#fff' }} onClick={() => setSel(d + '-' + h)}>{n || ''}</button>;
            })))}
          </div>
          <AltoFijo como="p" className="ev-nr" role="status" otras={muestra.map(dice)}>{dice(hc)}</AltoFijo>
        </div>
      ) : <div className="ev-nz"><h2 className="ev-tg" id="evn1">Que no se te pase</h2></div>}
      <Avisos liga={liga} cal={cal} />
    </div></section>
  );
}

/** 7. ¿Cómo se compite? Los dibujos son los de la maqueta */
const FORMATOS = [
  ['1 vs 1', 'Uno contra uno', 'Pierdes y te vas. Ganas y pasas a la siguiente ronda. El de siempre.', /^1VS1$/],
  ['Pandillas', 'Pandillas', 'Rapean varios a la vez y pasa el mejor, que se lleva a su equipo a alguien que cayó. La final es equipo contra equipo.', /pandilla/i],
  ['Multiverse', 'Multiverse', 'Entras solo o con tu gente, hasta cuatro. Puede tocarte uno contra tres, y el jurado juzga igual.', /multiverse/i],
  ['2 vs 2', 'Dos contra dos', 'Vas con tu dupla de principio a fin. A veces la eligen por sorteo.', /^2VS2$/],
  ['5 vidas', 'Cinco vidas', 'Cada derrota te quita una vida. Gana el último que siga en pie.', /vidas/i],
  ['Nave de funa', 'Nave de funa', 'Todos rapean en ronda y van cayendo de a uno. Los que aguantan pasan a las batallas.', /nave/i],
];
function dibujo(f) {
  const c = (x, y, g, r = 13) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + (g === 2 ? '#ffd84d' : g ? '#29b298' : '#4a4a52') + '"/>';
  const l = (a, b, d, e) => '<path d="M' + a + ' ' + b + 'H' + (a + d) / 2 + 'V' + e + 'H' + d + '" fill="none" stroke="#6d6d76" stroke-width="3"/>';
  let o = '';
  if (f === '1 vs 1') {
    for (let i = 0; i < 8; i += 1) { const y = 24 + i * 30; o += l(40, y, 140, 39 + Math.floor(i / 2) * 60) + c(40, y, i % 2 === 0); }
    for (let i = 0; i < 4; i += 1) { const y = 39 + i * 60; o += l(140, y, 240, 69 + Math.floor(i / 2) * 120) + c(140, y, i % 2 === 0); }
    for (let i = 0; i < 2; i += 1) o += l(240, 69 + i * 120, 345, 129) + c(240, 69 + i * 120, i === 0);
    return o + c(345, 129, 2, 24);
  }
  if (f === 'Pandillas') {
    for (let i = 0; i < 4; i += 1) for (let j = 0; j < 3; j += 1) o += c(34 + j * 32, 30 + i * 66, j < 2);
    for (let i = 0; i < 4; i += 1) o += l(118, 30 + i * 66, 186, 63 + Math.floor(i / 2) * 132);
    for (let i = 0; i < 2; i += 1) for (let j = 0; j < 4; j += 1) o += c(202 + (j % 2) * 32, 46 + i * 132 + (j > 1 ? 34 : 0), j < 3);
    for (let i = 0; i < 2; i += 1) o += l(254, 63 + i * 132, 318, 129);
    for (let j = 0; j < 3; j += 1) o += c(340 + (j === 1 ? 26 : 0), 101 + j * 28, 2);
    return o;
  }
  if (f === 'Multiverse') {
    [[1, 3], [2, 2], [4, 1]].forEach(([a, b], i) => {
      const y = 48 + i * 82;
      for (let j = 0; j < a; j += 1) o += c(150 - j * 34, y, i !== 1);
      for (let j = 0; j < b; j += 1) o += c(250 + j * 34, y, i === 1);
      o += '<path d="M192 ' + (y - 9) + 'l16 18M208 ' + (y - 9) + 'l-16 18" stroke="#ffd84d" stroke-width="5"/>';
    });
    return o;
  }
  if (f === '2 vs 2') {
    for (let i = 0; i < 4; i += 1) { const y = 36 + i * 62; o += l(84, y, 190, 67 + Math.floor(i / 2) * 124) + c(40, y, i % 2 === 0) + c(72, y, i % 2 === 0); }
    for (let i = 0; i < 2; i += 1) o += l(224, 67 + i * 124, 318, 129) + c(190, 67 + i * 124, i === 0) + c(222, 67 + i * 124, i === 0);
    return o + c(326, 129, 2, 20) + c(372, 129, 2, 20);
  }
  if (f === '5 vidas') {
    [5, 3, 2, 0].forEach((v, i) => {
      const y = 40 + i * 60;
      o += c(56, y, v > 0, 20);
      for (let j = 0; j < 5; j += 1) o += '<rect x="' + (112 + j * 52) + '" y="' + (y - 13) + '" width="40" height="26" fill="' + (j < v ? (i ? '#e41373' : '#ffd84d') : '#2c2c32') + '"/>';
    });
    return o;
  }
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * 6.283 - 1.57, x = 130 + 92 * Math.cos(a), y = 130 + 92 * Math.sin(a), k = [1, 3, 4, 6, 7, 9].includes(i);
    o += c(x.toFixed(1), y.toFixed(1), !k, 16) + (k ? '<path d="M' + (x - 9).toFixed(1) + ' ' + (y - 9).toFixed(1) + 'l18 18M' + (x + 9).toFixed(1) + ' ' + (y - 9).toFixed(1) + 'l-18 18" stroke="#e41373" stroke-width="5"/>' : '');
  }
  for (let i = 0; i < 4; i += 1) o += l(284, 56 + i * 48, 336, 80 + Math.floor(i / 2) * 96) + c(284, 56 + i * 48, 1);
  return o + c(352, 80, 1) + c(352, 176, 1);
}
function Formatos({ liga, nuevo, abrirLlave }) {
  const [fs, setFs] = useState('1 vs 1');
  const cuenta = (re) => (liga.d.formatos || []).filter((x) => x && x[0] && re.test(/^\d/.test(String(x[0])) ? formatoClave(x[0]) || String(x[0]) : String(x[0]))).reduce((a, x) => a + (Number(x[1]) || 0), 0);
  const deUno = (f) => liga.llavesPorFecha().find((ll) => liga.campeon(ll).length && (ll.rondas || []).length > 1 && f[3].test(formatoClave((ll.info || {}).mod) || String((ll.info || {}).mod || '')));
  const cuadros = FORMATOS.map((f) => {
    const uno = deUno(f);
    return [f[0], (
      <>
        <div><svg viewBox="0 0 400 260" role="img" aria-label="Dibujo de cómo va una ronda" dangerouslySetInnerHTML={{ __html: dibujo(f[0]) }} /></div>
        <div><p>{f[2]}</p>{uno ? <button type="button" className="ev-lk" onClick={() => abrirLlave(uno.n)}>Mira uno: {nombreLl(liga, uno)}</button> : null}</div>
      </>
    )];
  });
  return (
    <section className="ev-fm" id="evfs" aria-labelledby="evf1"><div className="ev-an">
      <h2 className="ev-tg" id="evf1">{nuevo ? 'Tu primera vez' : '¿Cómo se compite?'}</h2>
      {nuevo ? (
        <div className="ev-pr">
          <p><b className="ev-tg">Entra</b>Escuchas todo lo que quieras sin decir una palabra.</p>
          <p><b className="ev-tg">Anótate</b>Un botón y listo. No hace falta nivel ni conocer a nadie.</p>
          <p><b className="ev-tg">Rapea</b>Te llaman por tu nombre. Un minuto, un beat y el jurado decide.</p>
        </div>
      ) : null}
      <div className="ev-fg">
        <div className="ev-fl2" role="group" aria-label="Formatos">
          {FORMATOS.map((x) => <button type="button" key={x[0]} aria-pressed={x[0] === fs} onClick={() => setFs(x[0])}>{x[1]}{cuenta(x[3]) ? <small>{pl(cuenta(x[3]), 'evento')}</small> : null}</button>)}
        </div>
        <AltoFijo className="ev-fd" otras={cuadros.map((x) => x[1])}>{cuadros.find((x) => x[0] === fs)[1]}</AltoFijo>
      </div>
    </div></section>
  );
}

/** Quiénes van a un evento: la lista en orden, con los suplentes aparte */
function QuienesVan({ liga, c, alCerrar }) {
  if (!c) return <Hoja abierta={false} alCerrar={alCerrar} />;
  const anot = liga.anotados({ link: c.link });
  const cup = cuposDe(c);
  return (
    <Hoja abierta alCerrar={alCerrar} titulo="Quiénes van" etiqueta={'Quiénes van a ' + tituloDe(liga, c)}>
      <p className="ev-qv-t">{tituloDe(liga, c)}, en {nombreSv(liga, c.sv)}. {pl(anot.length, 'anotado')}{cup && anot.length > cup ? ', ' + pl(anot.length - cup, 'suplente') : ''}.</p>
      <ol className="ev-qv">
        {anot.map((x, i) => (
          <li key={i} className={cup && i >= cup ? 'su' : ''}><b className="ev-tg">{i + 1}</b><Cara k={x.f ? x.f.k : ''} n={x.aka} t={44} />
            <span>{x.f ? limpio(x.f.n) : x.aka}{cup && i >= cup ? ', suplente ' + (i - cup + 1) : ''}</span><Bandera cc={(x.f && x.f.cc) || x.cc} /></li>
        ))}
      </ol>
    </Hoja>
  );
}

const PARTES = { resultados: 'evco', avisos: 'evav' };
export default function Eventos({ liga, ruta, ir }) {
  usarCss('n-eventos', css);
  const raiz = useRef(null);
  const partes = (ruta && ruta.partes) || [];
  const diaRuta = /^\d{4}-\d\d-\d\d$/.test(partes[0] || '') ? partes[0] : '';
  const hoyK = liga.diaClave(liga.ahora);
  const cal = useMemo(() => armarCal(liga), [liga]);
  const est = useMemo(() => hacerEstado(liga), [liga]);
  // a qué hora suele haber: se cuenta recién cuando alguien lo pregunta (con evento hoy, la primera pantalla no lo usa)
  const J = useMemo(() => { let x = null; return () => x || (x = jugados(liga, cal)); }, [liga, cal]);
  const lista = useLista();
  const grab = useMemo(() => { const m = {}; (lista || []).forEach((x) => { m[String(x.ll)] = Number(x.n) || 0; }); return m; }, [lista]);
  const P = usePerfilesLiga();
  const mios = useMemo(() => new Set(((liga.yo && P && P.p && P.p[liga.yo.k] && P.p[liga.yo.k].ev) || []).map((r) => String(r[0]))), [P, liga]);
  const estado = useAnotarse();
  const [anotar, setAnotar] = useState(null);
  const [quienes, setQuienes] = useState(null);
  // de vuelta de «Entrar y anotarme»: la ventana de ese evento se abre sola, con lo que pasó
  const vuelta = useVueltaAnotar();
  useEffect(() => {
    if (!vuelta) return;
    const c = cal.find((x) => idMsg(x.link) === vuelta);
    if (c) setAnotar(c);
  }, [vuelta, cal]);
  // `#/eventos/anotar/<id>` (la tira de «Tu próximo evento»): la ventana de ese evento, una vez y sólo si se puede anotar aquí
  const pideA = partes[0] === 'anotar' ? String(partes[1] || '') : '', abrioA = useRef('');
  useEffect(() => {
    if (!pideA || abrioA.current === pideA || !(estado && estado.on)) return;
    const c = cal.find((x) => idMsg(x.link) === pideA);
    if (c && est(c) === 'prox') { abrioA.current = pideA; setAnotar(c); }
  }, [pideA, estado, cal, est]);
  const [llave, setLlave] = useState(null);
  const dc = quienMira().dc;

  const hoy = useMemo(() => {
    const orden = { vivo: 0, prox: 1, pausa: 2, cancelado: 3, hecho: 4 };
    return cal.filter((c) => liga.diaClave(c.t) === hoyK || est(c) === 'vivo')
      .sort((a, b) => orden[est(a)] - orden[est(b)] || (est(a) === 'hecho' ? (a.t < b.t ? 1 : -1) : (a.t < b.t ? -1 : 1))).slice(0, 6);
  }, [cal, est, liga, hoyK]);

  const bajarA = (id) => cuandoEste(() => raiz.current && raiz.current.querySelector('#' + id), (x) => x.scrollIntoView({ behavior: quieto() ? 'auto' : 'smooth', block: id === 'evav' ? 'center' : 'start' }));
  // `#/eventos/resultados` (el menú de arriba) baja a los últimos campeones; `#/eventos/avisos` (y el viejo `#/avisos`), a los avisos
  useBajarA('eventos', PARTES);

  // la ventana de la llave: «atrás» la cierra
  const abrirLlave = (n) => {
    if (n == null) return;
    if (llave == null) { try { history.pushState({ ulLlave: 1 }, ''); } catch (e) { /* sin historial */ } }
    setLlave(String(n));
  };
  useEffect(() => {
    const f = () => setLlave(null);
    W.addEventListener('popstate', f);
    return () => W.removeEventListener('popstate', f);
  }, []);
  const abierta = useRef(null);
  abierta.current = llave;
  const cerrarLlave = () => {
    if (abierta.current == null) return;
    abierta.current = null;
    setLlave(null);
    if (history.state && history.state.ulLlave) { try { history.back(); } catch (e) { /* queda */ } }
  };

  return (
    <main id="evm" ref={raiz}>
      <h1 className="ev-ocu">Eventos</h1>
      <Hoy liga={liga} hoy={hoy} est={est} estado={estado} abrirAnotar={setAnotar} abrirLlave={abrirLlave} verQuienes={setQuienes} bajarA={bajarA} ir={ir} J={J} />
      <ParaTiEventos liga={liga} dc={dc} />
      <Calendario liga={liga} cal={cal} est={est} grab={grab} mios={mios} J={J} diaRuta={diaRuta} estado={estado} abrirAnotar={setAnotar} abrirLlave={abrirLlave}
        alDeHoy={() => bajarA('arriba')} bajarA={bajarA} />
      <PorPartes primero={partes[0] === 'resultados' ? 9 : 0}>
      <Campeones liga={liga} abrirLlave={abrirLlave} ir={ir} P={P} />
      <Grabaciones liga={liga} lista={lista} abrirLlave={abrirLlave} ir={ir} />
      {dc || liga.yo ? <AsiTeFue liga={liga} P={P} hayHoy={hoy.some((c) => est(c) === 'vivo' || est(c) === 'prox')} abrirLlave={abrirLlave} bajarA={bajarA} ir={ir} /> : null}
      <Cuando liga={liga} J={J} cal={cal} />
      <Formatos liga={liga} nuevo={!dc} abrirLlave={abrirLlave} />
      <section className="ev-or" aria-labelledby="evr1">
        <Foto src={escena('ch')} />
        <div className="ev-an">
          <h2 className="ev-tg" id="evr1">Organiza el tuyo</h2>
          <p>Tú pones el nombre, el formato y la hora. La llave, los resultados y los puntos se cargan solos.</p>
          <Boton className="ev-bt" onClick={() => ir('guia/organizar')}>Quiero organizar</Boton>
        </div>
      </section>
      </PorPartes>
      {llave == null ? <BarraSonando alTitulo={abrirLlave} /> : null}
      <VentanaLlave liga={liga} n={llave} alCerrar={cerrarLlave} abrir={(n) => setLlave(String(n))} ir={ir} aSuSitio={(r) => {
        // la doble eliminación tiene su página: se deshace la entrada de esta ventana y se va para allá
        abierta.current = null; setLlave(null);
        if (history.state && history.state.ulLlave) { W.addEventListener('popstate', () => setTimeout(() => ir(r), 0), { once: true }); history.back(); } else ir(r);
      }} />
      <VentanaAnotar liga={liga} c={anotar} estado={estado} alCerrar={() => setAnotar(null)} ir={ir} />
      <QuienesVan liga={liga} c={quienes} alCerrar={() => setQuienes(null)} />
    </main>
  );
}
