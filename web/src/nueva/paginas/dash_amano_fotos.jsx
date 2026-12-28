// 📸 LAS FOTOS, en «A mano» (28/12/2026): la cara que sale en los videos, los shorts y las historias. El dibujo es el del artifact; lo que hace,
// `dash_fotos.jsx` del Dashboard de hoy (elegir varias, recortar, decir de quién es, el filtro, usarla en su tarjeta, quitarla), por `/api/fotos-video`.
//
// ⚠️ La imagen sale de aquí ya cuadrada y sin datos escondidos: la dibuja un canvas. Las reglas de quién puede tener una viven en bot/fotos_video.js.
import { useEffect, useMemo, useRef, useState } from 'react';
import { aBase64 } from '../../imagen.js';
import { limpio } from '../../liga.js';
import { siluetaDe } from '../../sin_foto.js';
import { Cara, Tarjeta } from '../piezas.jsx';
import { Bt, Caja, Ini, cls, pl, useDosToques } from './dash_nucleo.jsx';
import { fechaCorta, diaET } from './dash_gente_piezas.jsx';

const LADO = 1024, TOPE = 680 * 1024, MINIMO = 240, ACEPTA = 'image/jpeg,image/png,image/webp,image/heic';
//: la misma cuenta que `plegar()` de bot/fotos_video.js
const plegar = (s) => String(s || '').normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9ñ]/g, '');
const NO = { oculta: 'Ocultó su foto: no puede tener una.', la_quito: 'Quitó la que tenía: no se le puede poner otra hasta que lo vuelva a permitir en su cuenta.', baja: 'Pidió borrar sus datos: no puede tener una.', no_se: 'Ahora no se puede saber si pidió borrar sus datos. Prueba en un rato.',
  nadie: 'Elige a alguien de la Lista.', tope: 'Ya subiste muchas hoy. Prueba mañana.', 'no es una imagen': 'Eso no es una imagen.', 'demasiado grande': 'La imagen es muy pesada.', metadatos: 'La imagen trae datos escondidos. Elígela de nuevo.', sin_tarjeta: 'No tiene cuenta, así que no tiene tarjeta.', eligio_la_suya: 'Ya eligió su propia foto en todas sus tarjetas.' };
const TIPO = { silueta: 'sale con silueta', dibujo: 'su foto es un dibujo', otra: 'en su foto no se le ve la cara' };

async function pedir(cuerpo) {
  let r, j;
  try {
    r = await fetch('/api/fotos-video', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) });
    j = await r.json().catch(() => ({}));
  } catch (e) { throw new Error('No hay conexión. Prueba de nuevo.'); }
  if (j.error === 'confirmar') return j;
  if (!r.ok || j.error) throw new Error(r.status === 401 ? 'Tu sesión se cerró. Entra de nuevo.' : r.status === 404 ? 'El servidor todavía no se actualizó.' : j.error === 'filtro' ? 'El filtro no la deja pasar: parece tener ' + j.texto + '.' : NO[j.error] || 'No se pudo: ' + (j.error || r.status) + '.');
  return j;
}
const abre = (a) => new Promise((ok, mal) => {
  const url = URL.createObjectURL(a), im = new Image();
  im.onload = () => ok({ url, im, w: im.naturalWidth, h: im.naturalHeight });
  im.onerror = () => { URL.revokeObjectURL(url); mal(new Error('tu navegador no pudo abrirla. Prueba con una JPG o PNG')); };
  im.src = url;
});
const entre = (x, a, b) => Math.max(a, Math.min(b, x));
/** El corte, en píxeles de la imagen: `z` cuánto se acerca, `x` `y` el centro de 0 a 1. Nunca se sale de la foto. */
function corte(f, c) { const s = Math.min(f.w, f.h) / c.z; return { s, x: entre(c.x * f.w - s / 2, 0, f.w - s), y: entre(c.y * f.h - s / 2, 0, f.h - s) }; }
async function cortada(f, c) {
  const k = corte(f, c), lado = Math.round(Math.min(LADO, k.s)), cv = document.createElement('canvas'), x = cv.getContext('2d');
  cv.width = lado; cv.height = lado;
  x.imageSmoothingQuality = 'high';
  x.fillStyle = '#18181e'; x.fillRect(0, 0, lado, lado);       // una con transparencia, sobre oscuro
  x.drawImage(f.im, k.x, k.y, k.s, k.s, 0, 0, lado, lado);
  for (const q of [0.93, 0.86, 0.78, 0.68]) { const b = await new Promise((ok) => { cv.toBlob(ok, 'image/jpeg', q); }); if (b && b.size <= TOPE) return aBase64(b); }
  throw new Error('La imagen quedó muy pesada.');
}
/** Dónde arranca: en la cara si el navegador sabe buscarla; si no, un poco arriba del centro */
async function inicio(f) {
  const base = { z: 1, x: 0.5, y: f.h > f.w ? 0.36 : 0.5 };
  try {
    if (!window.FaceDetector) return base;
    const [c] = await new window.FaceDetector({ maxDetectedFaces: 1 }).detect(f.im);
    if (!c) return base;
    const b = c.boundingBox;
    return { z: entre(Math.min(f.w, f.h) / (b.height * 2.1), 1, 4), x: (b.x + b.width / 2) / f.w, y: (b.y + b.height / 2) / f.h };
  } catch (e) { return base; }
}

/** El recorte: se arrastra con el dedo o con las flechas, y se acerca con la barra */
function Recorte({ f, c, setC }) {
  const arr = useRef(null), k = corte(f, c), mx = (k.x + k.s / 2) / f.w, my = (k.y + k.s / 2) / f.h, p = (x) => (x * 100).toFixed(3) + '%';
  const a = (x, y, z) => { const n = corte(f, { x, y, z }); setC({ z, x: (n.x + n.s / 2) / f.w, y: (n.y + n.s / 2) / f.h }); };
  const abajo = (e) => { arr.current = { x: e.clientX, y: e.clientY, mx, my, l: e.currentTarget.clientWidth || 1 }; try { e.currentTarget.setPointerCapture(e.pointerId); } catch (er) { /* sin captura */ } };
  const mueve = (e) => { const m = arr.current; if (m) a(m.mx - ((e.clientX - m.x) / m.l) * (k.s / f.w), m.my - ((e.clientY - m.y) / m.l) * (k.s / f.h), c.z); }, suelta = () => { arr.current = null; };
  const tecla = (e) => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (d) { e.preventDefault(); a(mx + d[0] * 0.02, my + d[1] * 0.02, c.z); } };
  return (
    <div><div className="df-caja" role="group" tabIndex={0} aria-label="La foto. Arrástrala, o usa las flechas, para que la cara quede en el óvalo" onPointerDown={abajo} onPointerMove={mueve} onPointerUp={suelta} onPointerCancel={suelta} onKeyDown={tecla}>
      <img alt="" src={f.url} draggable={false} style={{ width: p(f.w / k.s), height: p(f.h / k.s), left: p(-k.x / k.s), top: p(-k.y / k.s) }} /><svg viewBox="0 0 100 100" aria-hidden="true"><ellipse cx="50" cy="47" rx="23" ry="30" /></svg></div>
      <label className="df-zoom"><span>Acercar</span><input type="range" min="1" max="4" step="0.02" value={c.z} onChange={(e) => a(mx, my, Number(e.target.value))} /></label>
      {k.s < MINIMO ? <p>Así queda de {Math.round(k.s)} píxeles y se va a ver borrosa. Acércala menos o usa una más grande.</p> : null}</div>
  );
}
/** De quién es: alguien de la Lista, con su cara y su país */
function DeQuien({ gente, liga, sel, elegir }) {
  const [q, setQ] = useState(''), k = plegar(q), xs = k.length < 2 ? [] : gente.filter((g) => plegar(g.n).includes(k)).sort((a, b) => plegar(a.n).indexOf(k) - plegar(b.n).indexOf(k) || a.n.length - b.n.length).slice(0, 4);
  return (
    <div className="sf-bp"><label className="sf-in2"><span>{sel ? 'Es de otra persona' : '¿De quién es?'}</span><input type="search" value={q} maxLength={56} autoComplete="off" placeholder="Escribe un nombre" onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && xs[0]) { e.preventDefault(); elegir(xs[0]); setQ(''); } }} /></label>
      {xs.length || k.length >= 2 ? <div className="sf-op g">{xs.map((g) => <button key={g.p} type="button" onClick={() => { elegir(g); setQ(''); }}><Cara liga={liga} k={g.k} nombre={g.n} cls="df-m" sinFoto={siluetaDe(g.n)} /><span>{limpio(g.n)}<small>{[g.pais, g.k ? '' : 'sin cuenta'].filter(Boolean).join(', ') || 'En la Lista'}</small></span></button>)}{xs.length ? null : <p>Nadie con ese nombre en la Lista.</p>}</div> : null}</div>
  );
}
function PorGuardar({ x, gente, liga, fotos, cambiar, sacar, alGuardar }) {
  const [ocup, setOcup] = useState(false), [msg, setMsg] = useState(''), [duda, setDuda] = useState(null), g = x.de, foto = g && fotos.find((f) => f.p === g.p);
  const guardar = async (confirmo) => {
    setOcup(true); setMsg(''); setDuda(null);
    try { const j = await pedir({ op: 'guardar', p: g.p, img: await cortada(x.f, x.c), confirmo }); if (j.error !== 'confirmar') { alGuardar(j, x); return; } setDuda(j); } catch (e) { setMsg(e.message); }
    setOcup(false);
  };
  return (
    <li><Recorte f={x.f} c={x.c} setC={(c) => { setDuda(null); cambiar({ c }); }} /><div className="df-der">
      {g ? <div className="df-hoy">{g.k ? <span className="df-tar"><Tarjeta k={g.k} chica /></span> : null}<div><b>{limpio(g.n)}</b><p>{[g.pais, g.k ? '' : 'Sin cuenta en la página'].filter(Boolean).join('. ')}</p><ul className="df-dos"><li><Cara liga={liga} k={g.k} nombre={g.n} cls="df-c" sinFoto={siluetaDe(g.n)} /><span>Su foto de hoy</span></li>{foto ? <li><img className="df-c" alt="" src={foto.url} /><span>La de los videos</span></li> : null}</ul>{foto ? <p>Ya tiene una. Ésta la reemplaza.</p> : null}</div></div> : null}
      <DeQuien gente={gente} liga={liga} sel={g} elegir={(de) => { setMsg(''); setDuda(null); cambiar({ de }); }} />
      {duda ? <div role="alert"><p><b>El filtro no está seguro{duda.texto ? ': ' + duda.texto : ''}.</b> Mírala tú. ¿Se puede mostrar en los videos?</p></div> : null}
      <div className="sf-bs"><Bt k="v" disabled={ocup || !g} onClick={() => guardar(!!duda)}>{ocup ? 'Guardando' : duda ? 'Sí, guardarla' : g ? 'Guardar la de ' + limpio(g.n) : 'Elige de quién es'}</Bt><Bt k="f" disabled={ocup} onClick={sacar}>Descartar</Bt></div>
      {msg ? <p className="sf-es" role="alert">{msg}</p> : null}</div></li>
  );
}
const Elegir = ({ pon, varias, c = 'sf-b f', et, children }) => <label className={cls(c, 'df-el')}>{children}<input type="file" accept={ACEPTA} multiple={varias} aria-label={et} onChange={(e) => { const fs = [...(e.target.files || [])]; e.target.value = ''; if (fs.length) pon(fs); }} /></label>;
let sig = 0;

export default function Fotos({ D }) {
  const { liga } = D, dir = (D.d.roles || {}).dir, lista = (D.d.decidir || {}).lista, [d, setD] = useState(null), [mal, setMal] = useState(''), [cola, setCola] = useState([]), [msg, setMsg] = useState(''), [ocup, setOcup] = useState(false), [mira, setMira] = useState(false), [vez, setVez] = useState(0), [n, setN] = useState(6), [m, setM] = useState(12), [seg, dos] = useDosToques(), arriba = useRef(null), vivas = useRef([]);
  const gente = useMemo(() => {
    const pais = new Map((lista || []).map((x) => [plegar(x[0]), x[1]])), ya = new Set(), xs = (dir || []).filter((x) => x[2]).map((x) => { const f = plegar(x[1]); ya.add(f); return { p: x[2], k: x[0], n: x[1], pais: pais.get(f) || '' }; });
    for (const [nn, ps] of lista || []) { const f = plegar(nn); if (f && !ya.has(f)) { ya.add(f); xs.push({ p: 'n:' + f, k: '', n: nn, pais: ps || '' }); } }
    return xs;
  }, [dir, lista]);
  const deP = (x) => gente.find((g) => g.p === x.p) || { p: x.p, n: x.n, k: x.k, pais: '' };
  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        let j = await pedir({ op: 'ver' });
        if (vivo) setD(j);
        // las que todavía no se miraron (¿cara o dibujo?): de a pocas, y cada una una sola vez
        for (let i = 0; i < 4 && j.sin_mirar && vivo; i++) { setMira(true); const antes = j.sin_mirar; j = await pedir({ op: 'mirar' }); if (vivo) setD(j); if (j.sin_mirar >= antes) break; }
      } catch (e) { if (vivo) setMal(e.message); }
      if (vivo) setMira(false);
    })();
    return () => { vivo = false; };
  }, [vez]);
  vivas.current = cola;
  useEffect(() => () => { vivas.current.forEach((x) => URL.revokeObjectURL(x.f.url)); }, []);
  const sumar = async (fs, de) => {
    setMsg('');
    for (const a of fs.slice(0, 20)) try { const f = await abre(a), c = await inicio(f), id = (sig += 1); setCola((xs) => [...xs, { id, f, c, de: de || null }]); } catch (e) { setMsg('No se pudo usar ' + (a.name || 'esa imagen') + ': ' + e.message + '.'); }
    if (fs.length > 20) setMsg('Entran 20 a la vez. Las demás, después de guardar éstas.');
    if (de && arriba.current) arriba.current.scrollIntoView({ block: 'start' });
  };
  const sacar = (x) => { URL.revokeObjectURL(x.f.url); setCola((xs) => xs.filter((y) => y.id !== x.id)); };
  const hacer = async (c, t) => { setOcup(true); try { setD(await pedir(c)); D.di({ t }); } catch (e) { D.di({ mal: true, t: e.message }); } setOcup(false); };
  if (mal && !d) return <Caja t="Fotos"><p role="alert">{mal}</p><Bt k="v" onClick={() => { setMal(''); setVez(vez + 1); }}>Probar de nuevo</Bt></Caja>;
  const fotos = (d && d.fotos) || [], faltan = (d && d.faltan) || [];
  return (
    <>
      <div className="sf-g2" ref={arriba}><Caja t="Subir fotos"><Elegir varias c="sf-su" pon={(fs) => sumar(fs)} et="Elegir fotos"><b className="gr">Elige las fotos</b><span>Varias a la vez. Después recortas y dices de quién es cada una.</span></Elegir>
        {msg ? <p className="sf-es" role="alert">{msg}</p> : null}<p>Es la cara que sale en los videos, los shorts y las historias. Su tarjeta no cambia hasta que tocas «Usarla». Quien ocultó su foto o borró sus datos no puede tener una.</p></Caja>
      <Caja t="Les falta la foto"><p>Salen seguido en las batallas grabadas y no se les ve la cara.</p>{!d ? <p role="status">Cargando</p> : faltan.length ? <ul className="sf-fs">{faltan.slice(0, n).map((x) => <li key={x.p}><Ini k={x.tipo === 'silueta' ? undefined : x.k} n={x.n} z={44} /><div><b>{limpio(x.n)}</b><span>{pl(x.veces, 'batalla grabada', 'batallas grabadas')}, {TIPO[x.tipo]}</span></div><Elegir pon={(fs) => sumar(fs.slice(0, 1), deP(x))} et={'Elegir la foto de ' + limpio(x.n)}>Elegir foto</Elegir></li>)}</ul> : mira ? null : <p>Nadie. A todos los que salen seguido se les ve la cara.</p>}
        {faltan.length > n ? <Bt k="f" onClick={() => setN(n + 12)}>Ver {Math.min(12, faltan.length - n)} más</Bt> : null}{mira ? <p className="sf-es" role="status">Mirando quién tiene un dibujo en vez de su cara.</p> : null}</Caja></div>
      {cola.length ? <Caja t={cola.length === 1 ? 'Recórtala' : 'Recorta las ' + cola.length}><ul className="df-cola">{cola.map((x) => <PorGuardar key={x.id} x={x} gente={gente} liga={liga} fotos={fotos} sacar={() => sacar(x)} cambiar={(y) => setCola((xs) => xs.map((z) => (z.id === x.id ? Object.assign({}, z, y) : z)))} alGuardar={(j, y) => { setD(j); sacar(y); D.di({ t: 'Guardada. Los próximos videos de ' + limpio(y.de.n) + ' salen con esta foto.' }); }} />)}</ul></Caja> : null}
      {d ? <Caja t="Las que subiste">{fotos.length ? <ul className="sf-fs df-hay">{fotos.slice(0, m).map((f) => { const g = deP(f), q = limpio(f.n), k = 'q' + f.p; return (
        <li key={f.p}><img className="df-v" alt="" src={f.url} loading="lazy" /><div><b>{q}</b><span>{f.tarjeta ? 'La usa su tarjeta' : 'Guardada, sin usar en su tarjeta'}. {f.por && f.por !== 'Dlx' ? 'La subió ' + limpio(f.por) + ' el ' : 'Subida el '}{fechaCorta(diaET(f.t))}{f.filtro === 'confirmada' ? '. El filtro dudó y la aprobaste' : ''}</span></div>
          <div className="dg-bs">{g.k ? <Bt k="f" disabled={ocup} onClick={() => hacer({ op: 'tarjeta', p: f.p, si: !f.tarjeta }, f.tarjeta ? 'Su tarjeta vuelve a la foto de antes en unos minutos.' : 'Su tarjeta sale con esta foto en unos minutos.')}>{f.tarjeta ? 'No usarla' : 'Usarla'}</Bt> : null}<Elegir pon={(fs) => sumar(fs.slice(0, 1), g)} et={'Cambiar la foto de ' + q}>Cambiar foto</Elegir>
            <Bt k={seg === k ? 'f m' : 'f'} disabled={ocup} onClick={() => dos(k, () => hacer({ op: 'quitar', p: f.p }, 'Quitada. La foto de ' + q + ' se borró.'))}>{seg === k ? '¿Seguro? Se borra' : 'Quitar'}</Bt></div></li>); })}</ul> : <p>Todavía no subiste ninguna.</p>}
        {fotos.length > m ? <Bt k="f" onClick={() => setM(m + 24)}>Ver más</Bt> : null}</Caja> : null}
    </>
  );
}
