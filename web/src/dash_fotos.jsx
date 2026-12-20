// 📸 LAS FOTOS DE LOS RAPEROS, en el Dashboard (19/12/2026). Dlx: «que me deje agregar caras o imágenes, fotos de los
// freestylers, y yo asignar de quiénes son». Es la cara de los videos, los shorts y las historias: NO cambia su tarjeta.
// Las reglas (quién puede tener una, el filtro, quién la subió) viven en bot/fotos_video.js; acá se recorta, se elige de quién
// es y se ve lo que hay. La imagen sale de acá ya cuadrada y sin metadatos (la dibuja un canvas).
import { useEffect, useMemo, useRef, useState } from 'react';
import { Cara, Carta, DosToques } from './piezas.jsx';
import { siluetaDe } from './sin_foto.js';
import { aBase64 } from './imagen.js';

const LADO = 1024, TOPE = 680 * 1024, MINIMO = 240;
//: la misma cuenta que `plegar()` de bot/fotos_video.js
const plegar = (s) => String(s || '').normalize('NFKD').toLowerCase().replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9ñ]/g, '');
const NO = { oculta: 'Ocultó su foto: no puede tener una.', la_quito: 'Quitó la que tenía: no se le puede poner otra hasta que lo vuelva a permitir en su cuenta.',
  baja: 'Pidió borrar sus datos: no puede tener una.', no_se: 'Ahora no se puede saber si pidió borrar sus datos. Prueba en un rato.', nadie: 'Elige a alguien de la Lista.',
  tope: 'Ya subiste muchas hoy: prueba mañana.', 'no es una imagen': 'Eso no es una imagen.', 'demasiado grande': 'La imagen es muy pesada.',
  metadatos: 'La imagen trae datos escondidos: elígela de nuevo.', sin_tarjeta: 'No tiene cuenta, así que no tiene tarjeta.', eligio_la_suya: 'Ya eligió su propia foto en todas sus tarjetas.' };

export async function pedirFotos(cuerpo) {
  const r = await fetch('/api/fotos-video', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) });
  const j = await r.json().catch(() => ({}));
  if (j.error === 'confirmar') return j;
  if (!r.ok || j.error) {
    throw new Error(r.status === 401 ? 'La sesión venció: entra de nuevo.' : r.status === 404 ? 'El bot todavía no se actualizó.'
      : j.error === 'filtro' ? 'El filtro no la deja pasar: parece tener ' + j.texto + '.' : NO[j.error] || 'No se pudo: ' + (j.error || r.status) + '.');
  }
  return j;
}

const abrirImagen = (archivo) => new Promise((ok, mal) => {
  const url = URL.createObjectURL(archivo), im = new Image();
  im.onload = () => ok({ url, im, w: im.naturalWidth, h: im.naturalHeight });
  im.onerror = () => { URL.revokeObjectURL(url); mal(new Error('tu navegador no pudo abrirla; prueba con una JPG o PNG')); };
  im.src = url;
});
const entre = (x, a, b) => Math.max(a, Math.min(b, x));
/** El corte, en píxeles de la imagen: `z` cuánto se acerca, `x` `y` el centro de 0 a 1. Nunca se sale de la foto. */
function corte(f, c) {
  const s = Math.min(f.w, f.h) / c.z;
  return { s, x: entre(c.x * f.w - s / 2, 0, f.w - s), y: entre(c.y * f.h - s / 2, 0, f.h - s) };
}
async function cortada(f, c) {
  const k = corte(f, c), lado = Math.round(Math.min(LADO, k.s)), cv = document.createElement('canvas');
  cv.width = lado; cv.height = lado;
  const x = cv.getContext('2d');
  x.imageSmoothingQuality = 'high';
  x.fillStyle = '#18181e'; x.fillRect(0, 0, lado, lado);       // una con transparencia, sobre oscuro
  x.drawImage(f.im, k.x, k.y, k.s, k.s, 0, 0, lado, lado);
  for (const q of [0.93, 0.86, 0.78, 0.68]) {
    const b = await new Promise((ok) => cv.toBlob(ok, 'image/jpeg', q));
    if (b && b.size <= TOPE) return aBase64(b);
  }
  throw new Error('la imagen quedó muy pesada');
}
/** Dónde arranca: si el navegador sabe buscar caras (algunos teléfonos), en la cara; si no, un poco arriba del centro. */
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

/** ✂️ El recorte: un cuadrado con la guía de la cara. Se arrastra con el dedo (o con las flechas) y se acerca con la barra. */
function Recorte({ f, c, setC }) {
  const arr = useRef(null);
  const k = corte(f, c);
  const a = (x, y, z) => { const n = corte(f, { x, y, z }); setC({ z, x: (n.x + n.s / 2) / f.w, y: (n.y + n.s / 2) / f.h }); };
  const abajo = (e) => {
    arr.current = { x: e.clientX, y: e.clientY, cx: (k.x + k.s / 2) / f.w, cy: (k.y + k.s / 2) / f.h, l: e.currentTarget.clientWidth || 1 };
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (er) { /* sin captura */ }
  };
  const mueve = (e) => {
    const m = arr.current;
    if (m) a(m.cx - ((e.clientX - m.x) / m.l) * (k.s / f.w), m.cy - ((e.clientY - m.y) / m.l) * (k.s / f.h), c.z);
  };
  const suelta = () => { arr.current = null; };
  const tecla = (e) => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (d) { e.preventDefault(); a((k.x + k.s / 2) / f.w + d[0] * 0.02, (k.y + k.s / 2) / f.h + d[1] * 0.02, c.z); }
  };
  const p = (x) => (x * 100).toFixed(3) + '%';
  return (
    <div className="fr-rec">
      <div className="fr-caja" role="img" tabIndex={0} aria-label="La foto: arrástrala para que la cara quede en el óvalo"
        onPointerDown={abajo} onPointerMove={mueve} onPointerUp={suelta} onPointerCancel={suelta} onKeyDown={tecla}>
        <img alt="" src={f.url} draggable={false} style={{ width: p(f.w / k.s), height: p(f.h / k.s), left: p(-k.x / k.s), top: p(-k.y / k.s) }} />
        <svg viewBox="0 0 100 100" aria-hidden="true"><ellipse cx="50" cy="47" rx="23" ry="30" /></svg>
      </div>
      <label className="fr-zoom"><span>Acercar</span>
        <input type="range" min="1" max="4" step="0.02" value={c.z} onChange={(e) => a((k.x + k.s / 2) / f.w, (k.y + k.s / 2) / f.h, Number(e.target.value))} /></label>
      {k.s < MINIMO ? <small className="fr-ojo">Así queda de {Math.round(k.s)} px: se va a ver borrosa. Acércala menos o usa una más grande.</small> : null}
    </div>
  );
}

/** 🔎 De quién es: alguien de la Lista, con su cara, su bandera y su país */
function DeQuien({ gente, liga, sel, elegir, id }) {
  const [q, setQ] = useState('');
  const [i, setI] = useState(0);
  const k = plegar(q);
  const xs = k.length < 2 ? [] : gente.filter((g) => plegar(g.n).includes(k)).sort((a, b) => plegar(a.n).indexOf(k) - plegar(b.n).indexOf(k) || a.n.length - b.n.length).slice(0, 7);
  const dar = (g) => { if (g) { elegir(g); setQ(''); setI(0); } };
  const tecla = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setI(entre(i + (e.key === 'ArrowDown' ? 1 : -1), 0, Math.max(0, xs.length - 1))); }
    else if (e.key === 'Enter') { e.preventDefault(); dar(xs[i]); }
  };
  return (
    <div className="dz-bus">
      <label htmlFor={id}>{sel ? 'Es de otra persona' : '¿De quién es?'}</label>
      <input id={id} type="text" value={q} autoComplete="off" maxLength={56} role="combobox" aria-expanded={xs.length > 0} aria-controls={id + '-l'}
        placeholder="Busca su nombre en la Lista" onChange={(e) => { setQ(e.target.value); setI(0); }} onKeyDown={tecla} />
      {xs.length ? <ul id={id + '-l'} role="listbox">{xs.map((g, j) => (
        <li key={g.p} role="option" aria-selected={j === i}><button type="button" className={j === i ? 'on' : ''} onClick={() => dar(g)}>
          <Cara liga={liga} k={g.k} nombre={g.n} cls="fr-mini" sinFoto={siluetaDe(g.n)} />
          <span><b>{g.n}</b><small>{[g.pais, g.k ? '' : 'sin cuenta'].filter(Boolean).join(' · ') || 'en la Lista'}</small></span></button></li>
      ))}</ul> : k.length >= 2 ? <p className="dz-bus-nada">Nadie en la Lista se llama así.</p> : null}
    </div>
  );
}

/** Cómo se ve hoy esa persona: su tarjeta y su foto, para no equivocarse de cara */
function Hoy({ g, liga, foto }) {
  return (
    <div className="fr-hoy">
      {g.k ? <Carta liga={liga} k={g.k} nombre={g.n} cls="fr-carta" /> : null}
      <div>
        <b>{g.n}</b>
        <small>{[g.pais, g.k ? '' : 'sin cuenta en la página'].filter(Boolean).join(' · ')}</small>
        <span className="fr-hoy-f">
          <span><Cara liga={liga} k={g.k} nombre={g.n} cls="fr-cara" sinFoto={siluetaDe(g.n)} /><small>Su foto de hoy</small></span>
          {foto ? <span><img className="fr-cara" alt="" src={foto.url} /><small>La de los videos</small></span> : null}
        </span>
        {foto ? <small className="fr-ojo">Ya tiene una: ésta la reemplaza.</small> : null}
      </div>
    </div>
  );
}

/** Una foto elegida: el recorte, de quién es y «Guardar» */
function PorGuardar({ x, gente, liga, fotos, cambiar, sacar, alGuardar }) {
  const [ocup, setOcup] = useState(false);
  const [msg, setMsg] = useState('');
  const [duda, setDuda] = useState(null);
  const foto = x.de && fotos.find((f) => f.p === x.de.p);
  const guardar = async (confirmo) => {
    setOcup(true); setMsg(''); setDuda(null);
    try {
      const j = await pedirFotos({ op: 'guardar', p: x.de.p, img: await cortada(x.f, x.c), confirmo });
      if (j.error === 'confirmar') { setDuda(j); setOcup(false); return; }
      alGuardar(j, x);
      return;
    } catch (e) { setMsg(e.message); }
    setOcup(false);
  };
  return (
    <li className="fr-item">
      <Recorte f={x.f} c={x.c} setC={(c) => cambiar({ c })} />
      <div className="fr-der">
        {x.de ? <Hoy g={x.de} liga={liga} foto={foto} /> : null}
        <DeQuien gente={gente} liga={liga} sel={x.de} elegir={(de) => { setMsg(''); setDuda(null); cambiar({ de }); }} id={'fr-q-' + x.id} />
        {duda ? (
          <div className="fr-duda" role="alert"><p><b>El filtro no está seguro{duda.texto ? ': ' + duda.texto : ''}.</b> Mírala tú: ¿se puede mostrar en los videos?</p>
            <button type="button" className="btn verde chico" disabled={ocup} onClick={() => guardar(true)}>Sí, guardarla</button></div>
        ) : (
          <div className="fr-btns">
            <button type="button" className="btn verde chico" disabled={ocup || !x.de} onClick={() => guardar(false)}>{ocup ? 'Guardando…' : x.de ? 'Guardar' : 'Elige de quién es'}</button>
            <button type="button" className="btn borde2 chico" disabled={ocup} onClick={sacar}>Descartar</button>
          </div>
        )}
        {msg ? <p className="fr-ojo" role="alert">{msg}</p> : null}
      </div>
    </li>
  );
}

const Elegir = ({ alElegir, children, varias, cls = 'btn verde' }) => (
  <label className={cls + ' fr-elegir'}>{children}
    <input type="file" accept="image/jpeg,image/png,image/webp,image/heic" multiple={varias}
      onChange={(e) => { const fs = [...(e.target.files || [])]; e.target.value = ''; if (fs.length) alElegir(fs); }} /></label>
);
const TIPO = { silueta: 'sale con silueta', dibujo: 'su foto es un dibujo', otra: 'en su foto no se le ve la cara' };
let sig = 0;

/**
 * 📸 El área «Fotos». `sec`: cómo dibuja el Dashboard una sección; `dir` la gente con cuenta (`[clave, nombre, id, …]`) y
 * `lista` toda la Lista (`[nombre, país]`).
 */
export function FotosRaperos({ liga, dir, lista, sec }) {
  const [d, setD] = useState(null);
  const [mal, setMal] = useState('');
  const [cola, setCola] = useState([]);
  const [msg, setMsg] = useState('');
  const [ocup, setOcup] = useState('');
  const [mirando, setMirando] = useState(false);
  const arriba = useRef(null);
  const gente = useMemo(() => {
    const pais = new Map((lista || []).map((x) => [plegar(x[0]), x[1]])), ya = new Set();
    const xs = (dir || []).filter((x) => x[2]).map((x) => { const f = plegar(x[1]); ya.add(f); return { p: x[2], k: x[0], n: x[1], pais: pais.get(f) || '' }; });
    for (const [n, ps] of lista || []) { const f = plegar(n); if (f && !ya.has(f)) { ya.add(f); xs.push({ p: 'n:' + f, k: '', n, pais: ps || '' }); } }
    return xs;
  }, [dir, lista]);
  const deP = (p, n, k) => gente.find((g) => g.p === p) || { p, n, k, pais: '' };
  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        let j = await pedirFotos({ op: 'ver' });
        if (!vivo) return;
        setD(j);
        // 👁️ las fotos de la Liga que todavía no se miraron (¿cara o dibujo?): de a seis, y cada una una sola vez
        for (let i = 0; i < 4 && j.sin_mirar && vivo; i++) {
          setMirando(true);
          const antes = j.sin_mirar;
          j = await pedirFotos({ op: 'mirar' });
          if (!vivo) return;
          setD(j);
          if (j.sin_mirar >= antes) break;
        }
      } catch (e) { if (vivo) setMal((x) => x || e.message); }
      if (vivo) setMirando(false);
    })();
    return () => { vivo = false; };
  }, []);
  const sumar = async (fs, de) => {
    setMsg('');
    for (const a of fs.slice(0, 20)) {
      try {
        const f = await abrirImagen(a), c = await inicio(f), id = (sig += 1);
        setCola((xs) => [...xs, { id, f, c, de: de || null }]);
      } catch (e) { setMsg('No pude usar ' + (a.name || 'esa imagen') + ': ' + e.message + '.'); }
    }
    if (de && arriba.current) arriba.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const sacar = (x) => { URL.revokeObjectURL(x.f.url); setCola((xs) => xs.filter((y) => y.id !== x.id)); };
  const hacer = async (cuerpo, dijo) => {
    setOcup(cuerpo.p); setMsg('');
    try { setD(await pedirFotos(cuerpo)); setMsg(dijo); } catch (e) { setMsg(e.message); }
    setOcup('');
  };
  if (mal && !d) return sec('fo-subir', 'FOTOS DE LOS RAPEROS', null, <p className="db-tx" role="alert">No pude leerlas. {mal}</p>);
  const fotos = (d && d.fotos) || [], faltan = (d && d.faltan) || [];
  const fecha = (t) => new Date(t).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' });
  return (
    <>
      <div ref={arriba} />
      {sec('fo-subir', 'SUBIR FOTOS', 'la cara que sale en los videos, los shorts y las historias', <>
        <p className="db-tx">Elige una o varias, deja la cara en el óvalo y di de quién es. <b>Su tarjeta no cambia</b>: esa foto la elige cada uno.
          Quien ocultó su foto o borró sus datos no puede tener una, y cualquiera puede quitar la suya en su cuenta.</p>
        <div><Elegir varias alElegir={(fs) => sumar(fs)}>Elegir fotos</Elegir></div>
        {msg ? <p className="db-ok" role="status">{msg}</p> : null}
        {cola.length ? <ul className="fr-cola">{cola.map((x) => (
          <PorGuardar key={x.id} x={x} gente={gente} liga={liga} fotos={fotos} sacar={() => sacar(x)}
            cambiar={(y) => setCola((xs) => xs.map((z) => (z.id === x.id ? Object.assign({}, z, y) : z)))}
            alGuardar={(j, y) => { setD(j); sacar(y); setMsg('Guardada: los próximos videos de ' + y.de.n + ' salen con esta foto.'); }} />
        ))}</ul> : null}
      </>)}
      {sec('fo-faltan', 'A QUIÉN LE HACE MÁS FALTA', 'salen seguido en las batallas grabadas y no se les ve la cara', !d ? <p className="db-tx">Cargando…</p> : <>
        {faltan.length ? <ul className="fr-faltan">{faltan.map((x) => {
          const g = deP(x.p, x.n, x.k);
          return (
            <li key={x.p}>
              <Cara liga={liga} k={x.tipo === 'silueta' ? '' : x.k} nombre={x.tipo === 'silueta' ? '' : x.n} cls="fr-cara" lazy sinFoto={siluetaDe(x.n)} />
              <span><b>{x.n}</b><small>{x.veces === 1 ? '1 batalla grabada' : x.veces + ' batallas grabadas'} · {TIPO[x.tipo]}</small></span>
              <Elegir cls="btn borde2 chico" alElegir={(fs) => sumar(fs.slice(0, 1), g)}>Subir</Elegir>
            </li>
          );
        })}</ul> : !mirando ? <p className="db-tx">Nadie: a todos los que salen seguido se les ve la cara.</p> : null}
        {mirando ? <p className="db-tx" role="status">Mirando quién tiene un dibujo en vez de su cara…</p> : null}
      </>)}
      {fotos.length ? sec('fo-hay', 'LAS QUE YA SUBISTE', fotos.length === 1 ? 'una foto' : fotos.length + ' fotos', (
        <ul className="fr-hay">{fotos.map((f) => {
          const g = deP(f.p, f.n, f.k);
          return (
            <li key={f.p}>
              <img alt={'La foto de ' + f.n} src={f.url} loading="lazy" />
              <div>
                <b>{f.n}</b>
                <small>La subió {f.por || 'Dlx'} el {fecha(f.t)}{f.filtro === 'confirmada' ? ' · el filtro dudó y la aprobaste' : ''}</small>
                {g.k ? <label className="fr-tar"><input type="checkbox" checked={f.tarjeta} disabled={!!ocup}
                  onChange={(e) => hacer({ op: 'tarjeta', p: f.p, si: e.target.checked }, e.target.checked ? 'Su tarjeta se dibuja con esta foto en unos minutos.' : 'Su tarjeta vuelve a la foto de antes en unos minutos.')} />
                  Usarla también en su tarjeta</label> : null}
                <span className="fr-btns">
                  <Elegir cls="btn borde2 chico" alElegir={(fs) => sumar(fs.slice(0, 1), g)}>Cambiar</Elegir>
                  <DosToques className="btn borde2 chico" confirmar="¿Quitarla?" disabled={!!ocup} onClick={() => hacer({ op: 'quitar', p: f.p }, 'Quitada: la foto de ' + f.n + ' se borró.')}>Quitar</DosToques>
                </span>
              </div>
            </li>
          );
        })}</ul>)) : null}
    </>
  );
}
