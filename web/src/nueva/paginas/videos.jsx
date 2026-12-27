// 🎬 VIDEOS: lo que está en pantalla, las tres puertas a los cortos, el buscador de todo el catálogo, la fila de cortos,
// los minutazos, las grabaciones donde apareces y «¿Tienes otra batalla grabada?».
// Sus partes: videos_datos.jsx (el catálogo y el buscador), videos_piezas.jsx (la miniatura, el reproductor y las dos
// ventanas) y videos_tuyos.jsx (tus grabaciones y mandar un video).
//
// Qué dirección abre qué:  #/videos            la página
//                          #/videos/<id>       la página con ese video abierto (los links que ya circulan; `#/reels/…` también)
// ⚠️ El catálogo entero se baja una vez (`/videos_liga.json`) y se busca aquí, en el navegador; el de afuera
// (`/videos_fuera.json`) sólo cuando alguien elige buscar afuera.
// ⚠️ Sin dato no hay pieza: sin cortos no hay puertas ni fila; sin minutazos no hay sección. Comentar un video y votar
// quién ganó no se dibujan: todavía no tienen de dónde salir.
import { useEffect, useMemo, useRef, useState } from 'react';
import { quienMira, siglaDe } from '../../liga.js';
import { usarCss } from '../../css.js';
import css from './videos.css?inline';
import { Cara, Escudo, escena } from '../piezas.jsx';
import { BarraSonando } from './eventos_grabaciones.jsx';
import { TIPOS, buscaAfuera, esServidor, esTipo, genteDe, llano, mil, pasaTexto, quieto, subDe, useAngosta, useCatalogo, useMios } from './videos_datos.jsx';
import { Carta, DER, Flecha, IZQ, Mini, Titulo, VentanaCortos, VentanaVideo, nombreDe, videosDe } from './videos_piezas.jsx';
import { Suma, Tuyas } from './videos_tuyos.jsx';

const Equis = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg>;
/** Baja hasta una sección de la página (vive en el shadow root) */
function bajarA(id) {
  const h = document.getElementById('inicio-nuevo');
  const el = h && h.shadowRoot ? h.shadowRoot.getElementById(id) : null;
  if (el) el.scrollIntoView({ behavior: quieto() ? 'auto' : 'smooth', block: 'start' });
}

/** 1. En pantalla: cinco para elegir, que pasan solos */
function EnPantalla({ liga, picks, abrir, ahora }) {
  const [sel, setSel] = useState(0);
  const [solos, setSolos] = useState(true);
  const i = Math.min(sel, picks.length - 1);
  const p = picks[i];
  const x = p.x;
  const fondo = escena(liga, 'escena');
  return (
    <section className={'vd-es' + (solos ? ' rt' : '')} aria-label="En pantalla" id="vdes"
      onAnimationEnd={(e) => { if (e.animationName === 'vd-rt' && solos) setSel((i + 1) % picks.length); }}>
      {fondo ? <img className="vd-ef" src={fondo} alt="" /> : null}
      <div className="an">
        <div className="vd-pa">
          <div className="vd-sc">
            <button type="button" aria-label={'Ver entero: ' + nombreDe(x)} onClick={(e) => abrir(x, e.currentTarget)}><Mini x={x} grande lazy={false} sello={false} /></button>
          </div>
          <div className="vd-tx">
            <p className="kk">{p.kk}</p>
            <Titulo x={x} />
            <p>{subDe(x, ahora)}</p>
            <button type="button" className="bt" onClick={(e) => abrir(x, e.currentTarget)}>Verlo entero</button>
          </div>
          {picks.length > 1 ? <button type="button" className="vd-rb" onClick={() => setSolos((v) => !v)}>{solos ? 'Pausar' : 'Pasar solos'}</button> : null}
        </div>
        {picks.length > 1 ? (
          <div className="vd-ca" role="group" aria-label="Cambiar lo que está en pantalla">
            {picks.map((q, n) => (
              <button type="button" key={q.x.i} aria-pressed={n === i} onClick={() => { setSel(n); setSolos(false); }}>
                <Mini x={q.x} sello={false} /><b>{q.x.t}</b>
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}

/** Las tres puertas a los cortos */
function Puertas({ puertas, abrirCortos }) {
  if (!puertas.length) return null;
  return (
    <div className="vd-pz"><div className="an"><div className={'vd-pu n' + puertas.length}>
      {puertas.map((p) => (
        <button type="button" key={p.k} onClick={() => abrirCortos(p.xs, 0, p.t)}>
          <i aria-hidden="true">{p.xs.slice(0, 3).map((x) => <img key={x.i} src={'https://i.ytimg.com/vi/' + encodeURIComponent(x.i) + '/mqdefault.jpg'} alt="" loading="lazy" />)}</i>
          <span><b className="gr">{p.t}</b>{p.d}</span>
          <small>{mil(p.xs.length)}</small>
        </button>
      ))}
    </div></div></div>
  );
}

/** Una tira que se desliza de costado: se le va el fundido de la derecha al llegar al final */
function Tira({ className, children, ...resto }) {
  const ref = useRef(null);
  const [fin, setFin] = useState(false);
  const mide = () => { const el = ref.current; if (el) setFin(el.scrollLeft + el.clientWidth >= el.scrollWidth - 4); };
  useEffect(() => { mide(); });
  return <div className={'vd-des' + (fin ? ' fin' : '')}><div ref={ref} className={className} onScroll={mide} {...resto}>{children}</div></div>;
}

export default function Videos({ liga, ruta, ir }) {
  usarCss('n-videos', css);
  const cat = useCatalogo(liga);
  const mios = useMios();
  const angosta = useAngosta(640);
  const ahora = liga.ahora;
  const yo = liga.yo;
  const dc = quienMira().dc || null;
  const [q, setQ] = useState('');
  const [quien, setQuien] = useState('');
  const [ser, setSer] = useState('');
  const [tip, setTip] = useState('');
  const [ord, setOrd] = useState('n');
  const [pag, setPag] = useState(0);
  const [video, setVideo] = useState(null);
  const [cortos, setCortos] = useState(null);
  const [mz, setMz] = useState(0);
  const rodillo = useRef(null);
  useEffect(() => { document.title = 'Videos · Under Legends'; }, []);

  const L = cat.liga || [];
  const todo = useMemo(() => (cat.fuera ? L.concat(cat.fuera) : L), [L, cat.fuera]);
  useEffect(() => { videosDe(todo); }, [todo]);
  const porId = useMemo(() => { const m = {}; todo.forEach((x) => { m[x.i] = x; }); return m; }, [todo]);
  const cortosL = useMemo(() => L.filter((x) => x.co), [L]);
  const largos = useMemo(() => L.filter((x) => !x.co), [L]);

  // ── abrir ──
  const lasQueSiguen = (x) => {
    const pool = (x.fuera ? cat.fuera || [] : largos).filter((y) => !y.co && y.i !== x.i);
    const ks = new Set(x.ks);
    const a = pool.filter((y) => y.ks.some((k) => ks.has(k)));
    const b = pool.filter((y) => y.canal === x.canal && !a.includes(y));
    return a.concat(b).slice(0, 6);
  };
  const abrir = (x, lista) => {
    if (x.co) {
      const xs = (Array.isArray(lista) ? lista : x.fuera ? (cat.fuera || []) : cortosL).filter((y) => y.co);
      const n = xs.findIndex((y) => y.i === x.i);
      setVideo(null);
      setCortos(n >= 0 ? { xs, i: n, titulo: '' } : { xs: [x], i: 0, titulo: '' });
      return;
    }
    setCortos(null);
    setVideo({ x, cola: lasQueSiguen(x) });
  };
  const abrirCortos = (xs, i, titulo) => { if (xs.length) { setVideo(null); setCortos({ xs, i, titulo: titulo || '' }); } };
  const cerrarVideo = () => { setVideo(null); if (ruta.partes[0]) ir('videos'); };
  const cerrarCortos = () => { setCortos(null); if (ruta.partes[0]) ir('videos'); };

  // un link directo a un video: se abre al llegar el catálogo, mudo (nadie lo tocó). Si no es de la Liga, se busca afuera
  const pedido = ruta.partes[0] || '';
  const abierto = useRef('');
  useEffect(() => {
    if (!pedido || abierto.current === pedido || !cat.liga) return;
    const x = porId[pedido];
    if (!x) { if (!cat.fuera) cat.pedirFuera(); return; }
    abierto.current = pedido;
    if (x.co) setCortos({ xs: (x.fuera ? cat.fuera : cortosL).filter((y) => y.co), i: Math.max(0, (x.fuera ? cat.fuera : cortosL).filter((y) => y.co).findIndex((y) => y.i === x.i)), titulo: '', solo: true });
    else setVideo({ x, cola: lasQueSiguen(x), solo: true });
  }, [pedido, cat.liga, cat.fuera]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── 1. en pantalla ──
  const picks = useMemo(() => {
    const out = [], ya = new Set(), canales = new Set();
    const pon = (x, kk) => { if (x && !ya.has(x.i) && out.length < 5) { ya.add(x.i); canales.add(x.canal); out.push({ x, kk }); } };
    pon(largos[0], 'Lo más nuevo');
    pon(largos.find((x) => x.r === 7 && !ya.has(x.i)), 'Una final');
    pon(largos.find((x) => x.mz && !ya.has(x.i)), 'Un minutazo');
    largos.forEach((x) => { if (!canales.has(x.canal)) pon(x, x.sv && liga.svs[x.sv] ? 'De ' + (liga.svs[x.sv].nombre || x.canal) : 'De ' + x.canal); });
    largos.forEach((x) => pon(x, 'Para ver hoy'));
    return out;
  }, [largos, liga]);

  const puertas = useMemo(() => [
    { k: 't', t: 'Ver cortos', d: 'Uno tras otro', xs: cortosL },
    { k: 'ul', t: 'Los nuestros', d: 'De Under Legends', xs: cortosL.filter((x) => x.nuestro) },
    { k: 'ot', t: 'Otros canales', d: 'De los servidores', xs: cortosL.filter((x) => !x.nuestro) },
  ].filter((p) => p.xs.length), [cortosL]);

  // ── 2. el buscador ──
  const texto = llano(q);
  const deQuien = (x) => !quien || (quien === 'ul' ? x.nuestro : quien === 'sig' ? x.ks.some((k) => liga.sigo(k)) : quien === 'gua' ? mios.guardados.has(x.i)
    : quien === 'vis' ? mios.vistos.has(x.i) : x.ks.includes(quien));
  const base = useMemo(() => todo.filter((x) => deQuien(x) && pasaTexto(x, texto)), [todo, quien, texto, mios.guardados.size, mios.vistos.size]); // eslint-disable-line react-hooks/exhaustive-deps
  const lista = useMemo(() => { const l = base.filter((x) => esServidor(x, ser) && esTipo(x, tip)); return ord === 'a' ? l.slice().reverse() : l; }, [base, ser, tip, ord]);
  const P = angosta ? 8 : 9;
  const paginas = Math.max(1, Math.ceil(lista.length / P));
  const pg = Math.min(pag, paginas - 1);
  const filtra = (f) => (v) => { f(v); setPag(0); };
  const hayFiltro = !!(texto || quien || ser || tip);
  const limpiar = () => { setQ(''); setQuien(''); setSer(''); setTip(''); setPag(0); };

  // quiénes: lo tuyo primero, después los que más salen en lo que se está mirando
  const afuera = buscaAfuera(ser);
  const gente = useMemo(() => genteDe((afuera ? cat.fuera || [] : L), 16), [afuera, cat.fuera, L]);
  const nQ = (f) => todo.filter(f).length;
  const chips = [
    nQ((x) => x.nuestro) ? ['ul', 'Los nuestros', nQ((x) => x.nuestro), null, 'ul'] : null,
    yo && nQ((x) => x.ks.includes(yo.k)) ? [yo.k, 'Tú', nQ((x) => x.ks.includes(yo.k)), yo.k] : null,
    yo && nQ((x) => x.ks.some((k) => liga.sigo(k))) ? ['sig', 'A quién sigues', nQ((x) => x.ks.some((k) => liga.sigo(k)))] : null,
    nQ((x) => mios.guardados.has(x.i)) ? ['gua', 'Guardados', nQ((x) => mios.guardados.has(x.i))] : null,
    nQ((x) => mios.vistos.has(x.i)) ? ['vis', 'Vistos', nQ((x) => mios.vistos.has(x.i))] : null,
  ].filter(Boolean).concat(gente.filter((g) => !yo || g[0] !== yo.k).map((g) => [g[0], g[1], g[2], g[3] ? g[0] : null]));
  const nombreQuien = () => { const c = chips.find((x) => x[0] === quien); return c ? (yo && quien === yo.k ? 'ti' : c[1]) : ''; };

  // servidores: cada uno cuenta con lo demás ya elegido; el que quedaría en cero se apaga, no desaparece
  const bs = useMemo(() => base.filter((x) => esTipo(x, tip)), [base, tip]);
  const svs = useMemo(() => { const n = {}; L.forEach((x) => { if (x.sv) n[x.sv] = (n[x.sv] || 0) + 1; }); return Object.keys(n).sort((a, b) => n[b] - n[a]); }, [L]);
  const canales = useMemo(() => { const n = {}; (cat.fuera || []).forEach((x) => { n[x.canal] = (n[x.canal] || 0) + 1; }); return Object.keys(n).sort((a, b) => n[b] - n[a]).slice(0, 12); }, [cat.fuera]);
  const cuenta = (s) => bs.filter((x) => esServidor(x, s)).length;
  const filaSv = (k, n, ico, c) => (
    <button type="button" key={k || 'todo'} aria-pressed={ser === k} disabled={c === 0 && ser !== k} onClick={() => { if (buscaAfuera(k)) cat.pedirFuera(); filtra(setSer)(k); }}>
      {ico}<span>{n}</span><small>{c == null ? '' : mil(c)}</small>
    </button>
  );
  const nomSv = (s) => (liga.svs[s] && liga.svs[s].nombre) || (liga.tambien[s] && liga.tambien[s].nombre) || siglaDe(s);

  // resultados: siempre la misma cantidad de lugares. Si sobran, se llenan con algo parecido y se dice
  const visibles = lista.slice(pg * P, pg * P + P);
  const relleno = useMemo(() => {
    if (visibles.length >= P || !cat.liga) return [];
    const ya = new Set(lista.map((x) => x.i));
    const g = new Set(lista.reduce((a, x) => a.concat(x.ks), []));
    const pool = (afuera ? cat.fuera || [] : L).filter((x) => !ya.has(x.i));
    const cerca = lista.length ? pool.filter((x) => x.ks.some((k) => g.has(k) && k !== quien)) : [];
    return cerca.concat(pool.filter((x) => !cerca.includes(x))).slice(0, P - visibles.length);
  }, [visibles.length, lista, P, afuera, cat.fuera, cat.liga, L, quien]);
  const dice = [texto ? 'con «' + q.trim() + '»' : '', quien ? (quien === 'gua' ? 'guardados' : quien === 'vis' ? 'ya vistos' : quien === 'sig' ? 'de quien sigues' : quien === 'ul' ? 'de Under Legends' : 'de ' + nombreQuien()) : '',
    ser ? (ser === 'l' ? 'de la Liga' : ser === 'a' ? 'fuera de la Liga' : ser[0] === '@' ? 'de ' + ser.slice(1) : 'en ' + nomSv(ser)) : ''].filter(Boolean).join(' ');
  const que = tip === 'f' ? ['final', 'finales'] : tip === 'c' ? ['corto', 'cortos'] : tip === 'm' ? ['minutazo', 'minutazos'] : tip === 'b' ? ['batalla', 'batallas'] : ['video', 'videos'];
  const estado = !cat.liga ? (cat.fallo ? 'No pude traer los videos. Prueba de nuevo en un rato.' : 'Cargando los videos')
    : afuera && cat.cargandoFuera ? 'Buscando afuera de la Liga'
      : lista.length ? mil(lista.length) + ' ' + (lista.length === 1 ? que[0] : que[1]) + (dice ? ' ' + dice : '')
        : 'No hay ' + que[1] + (dice ? ' ' + dice : '') + '.' + (relleno.length ? ' Mira estos.' : '');

  // ── 4. minutazos ──
  const minutazos = useMemo(() => largos.filter((x) => x.mz).slice(0, 5), [largos]);
  const mzx = minutazos[Math.min(mz, minutazos.length - 1)];

  const fila = cortosL.slice(0, 14);
  const mueve = (d) => { const el = rodillo.current; if (el) el.scrollBy({ left: d * Math.max(240, el.clientWidth * 0.8), behavior: quieto() ? 'auto' : 'smooth' }); };
  const total = L.length;

  return (
    <main className="vd" id="vdm">
      <h1 className="ocu">Videos</h1>
      <div className="vd-fj"><div className="an">
        <form role="search" onSubmit={(e) => { e.preventDefault(); bajarA('vdbu'); }}>
          <label className="ocu" htmlFor="vdin">Busca un rapero, un evento o un servidor</label>
          <input id="vdin" type="text" inputMode="search" enterKeyHint="search" autoComplete="off" placeholder="Rapero, evento o servidor" value={q}
            onChange={(e) => { setQ(e.target.value); setPag(0); }} />
          {q ? <button type="button" className="vd-bx" aria-label="Borrar lo escrito" onClick={() => { setQ(''); setPag(0); }}><Equis /></button> : null}
          {q ? <button type="submit" className="vd-va">{lista.length ? 'Ver ' + mil(lista.length) : 'Ver'}</button> : null}
        </form>
      </div></div>

      {picks.length ? <EnPantalla liga={liga} picks={picks} abrir={abrir} ahora={ahora} /> : null}
      <Puertas puertas={puertas} abrirCortos={abrirCortos} />

      <section className="vd-bu" id="vdbu" aria-labelledby="vdb1"><div className="an">
        <div className="vd-ba">
          <h2 className="gr" id="vdb1">{yo ? 'Busca tu batalla o la de quien sea' : 'Busca una batalla'}</h2>
          <p className="vd-tot">{total ? mil(total) + ' videos de la Liga. Los de afuera se buscan cuando los pides.' : ''}</p>
        </div>
        {chips.length ? (
          <Tira className="vd-no" role="group" aria-label="De quién">
            {chips.map(([k, n, c, cara, ul]) => (
              <button type="button" key={k} aria-pressed={quien === k} onClick={() => filtra(setQuien)(quien === k ? '' : k)}>
                {ul ? <img className="vd-nu" src="/ul-blanco.png" alt="" /> : cara ? <Cara k={cara} n={n} t={46} /> : null}{n}<small>{mil(c)}</small>
              </button>
            ))}
          </Tira>
        ) : null}
        <div className="vd-cu">
          <Tira className="vd-sv" role="group" aria-label="Servidor">
            {filaSv('', 'Todo', <i><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg></i>, bs.length)}
            {filaSv('l', 'Toda la Liga', <i>UL</i>, cuenta('l'))}
            {svs.map((s) => filaSv(s, nomSv(s), <Escudo sv={s} t={36} />, cuenta(s)))}
            <p className="vd-fu">Fuera de la Liga</p>
            {filaSv('a', 'Todo lo de afuera', <i>+</i>, cat.fuera ? cuenta('a') : null)}
            {canales.map((c) => filaSv('@' + c, c, <i className="ca">{c.replace(/^(Los|La|El) /, '')[0]}</i>, cuenta('@' + c)))}
          </Tira>
          <div className="vd-re">
            <div className="vd-fi">
              <Tira className="vd-ti" role="group" aria-label="Qué quieres ver">
                {TIPOS.map(([k, n]) => {
                  const c = base.filter((x) => esServidor(x, ser) && esTipo(x, k)).length;
                  return <button type="button" key={k} aria-pressed={tip === k} disabled={!c && tip !== k} onClick={() => filtra(setTip)(k)}>{n}<small>{mil(c)}</small></button>;
                })}
              </Tira>
              <div className="vd-or" role="group" aria-label="Orden">
                <button type="button" aria-pressed={ord === 'n'} onClick={() => filtra(setOrd)('n')}>Nuevos</button>
                <button type="button" aria-pressed={ord === 'a'} onClick={() => filtra(setOrd)('a')}>Antiguos</button>
              </div>
            </div>
            <p className="vd-st" role="status"><span>{estado}</span>{hayFiltro ? <button type="button" className="lk" onClick={limpiar}>Quitar filtros</button> : null}</p>
            <ul className="vd-gr">
              {visibles.map((x) => <li key={x.i}><Carta x={x} visto={mios.vistos.has(x.i)} ahora={ahora} abrir={(y) => abrir(y, lista)} /></li>)}
              {relleno.map((x) => <li key={x.i}><Carta x={x} visto={mios.vistos.has(x.i)} ahora={ahora} z={'También: ' + subDe(x, ahora)} abrir={(y) => abrir(y)} /></li>)}
            </ul>
            <div className="vd-pg">
              <button type="button" aria-label="Página anterior" disabled={pg <= 0} onClick={() => setPag(pg - 1)}><Flecha d={IZQ} /></button>
              <span>{pg + 1} de {mil(paginas)}</span>
              <button type="button" aria-label="Página siguiente" disabled={pg >= paginas - 1} onClick={() => setPag(pg + 1)}><Flecha d={DER} /></button>
            </div>
          </div>
        </div>
      </div></section>

      {fila.length ? (
        <section className="vd-co" id="vdco" aria-labelledby="vdc1">
          <div className="an vd-cb">
            <div><h2 className="gr" id="vdc1">Cortos</h2><p>Lo mejor de una batalla, en vertical y al grano.</p></div>
            <button type="button" className="bt vd-em" onClick={() => abrirCortos(cortosL, 0, '')}>Verlos seguidos</button>
            <div className="vd-fl">
              <button type="button" aria-label="Cortos anteriores" onClick={() => mueve(-1)}><Flecha d={IZQ} /></button>
              <button type="button" aria-label="Más cortos" onClick={() => mueve(1)}><Flecha d={DER} /></button>
            </div>
          </div>
          <div className="vd-ro" ref={rodillo} role="group" aria-label="Cortos" tabIndex={0}>
            {fila.map((x, n) => (
              <button type="button" key={x.i} onClick={() => abrirCortos(cortosL, n, '')}>
                <Mini x={x} alta /><b>{x.t}</b><small>{subDe(x, ahora)}</small>
              </button>
            ))}
            {cortosL.length > fila.length ? (
              <button type="button" className="mas" onClick={() => abrirCortos(cortosL, fila.length, '')}>
                <span className="gr">{mil(cortosL.length - fila.length)} más</span><i>Verlos seguidos</i>
              </button>
            ) : null}
          </div>
        </section>
      ) : null}

      {mzx ? (
        <section className="vd-mi" id="vdmi" aria-labelledby="vdm1"><div className="an vd-mg">
          <div>
            <h2 className="gr" id="vdm1">Un minuto, sin parar</h2>
            <p>Eso es un minutazo: sesenta segundos y nadie te corta.</p>
            <div className="vd-ml" role="group" aria-label="Elige un minutazo">
              {minutazos.map((x, n) => <button type="button" key={x.i} aria-pressed={x === mzx} onClick={() => setMz(n)}><span>{nombreDe(x)}</span><small>{subDe(x, ahora)}</small></button>)}
            </div>
            <button type="button" className="lk" onClick={() => { limpiar(); setTip('m'); bajarA('vdbu'); }}>Ver todos los minutazos</button>
          </div>
          <div className="vd-mv"><button type="button" aria-label={'Ver: ' + nombreDe(mzx)} onClick={() => abrir(mzx)}><Mini x={mzx} grande sello={false} /></button></div>
        </div></section>
      ) : null}

      <Tuyas liga={liga} ir={ir} />
      <Suma dc={dc} />

      <VentanaVideo v={video} mios={mios} ahora={ahora} alCerrar={cerrarVideo} abrir={(y) => abrir(y)} ir={ir} />
      <VentanaCortos c={cortos} mios={mios} ahora={ahora} alCerrar={cerrarCortos} mover={(i) => setCortos((c) => (c ? Object.assign({}, c, { i }) : c))} ir={ir} />
      <BarraSonando alTitulo={(ll) => ir('llave/' + encodeURIComponent(ll))} />
    </main>
  );
}
