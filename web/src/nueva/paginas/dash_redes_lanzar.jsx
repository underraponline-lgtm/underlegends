// 🚀 LANZAR UN VIDEO, en el Dashboard nuevo (`lanza()` del artifact). Las reglas —quién puede, que nada salga dos veces, los topes, la hora— viven
// en bot/lanzar.js: aquí se elige, se confirma con dos toques y se ve cómo le fue. La subida por partes y las cuentas son las de `dash_lanzar.jsx`.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { siglaDe } from '../../liga.js';
import { Bt, Caja, Cargando, Fila, Sw, mil, useDosToques } from './dash_nucleo.jsx';
import { Mas, Nada, corto, juntas } from './dash_numeros_piezas.jsx';

export const REDES = [['youtube', 'YouTube'], ['instagram', 'Instagram'], ['tiktok', 'TikTok'], ['facebook', 'Facebook'], ['x', 'X'], ['threads', 'Threads']];
export const NOM = Object.fromEntries(REDES);
const redesTx = (rs) => juntas(REDES.filter(([r]) => rs.includes(r)).map(([, n]) => n));
/** Como cuenta X: un emoji vale dos (la misma cuenta que bot/lanzar.js) */
const letras = (t) => [...String(t || '')].reduce((a, c) => a + (c.codePointAt(0) > 0x10FF ? 2 : 1), 0);
const minutos = (n) => (n === 1 ? 'un minuto' : 'unos ' + n + ' minutos');
const dura = (s) => (s ? Math.floor(Math.round(s) / 60) + ':' + String(Math.round(s) % 60).padStart(2, '0') : '');
const F_DIA = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }), F_HORA = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' }), F_24 = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit' });
const diaET = (t) => F_DIA.format(new Date(t)), horaET = (t) => F_HORA.format(new Date(t)).replace(/\s/g, ' ').replace(':00', '');
const masDia = (iso, n) => new Date(Date.parse(iso + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const diaTx = (iso, hoy) => (iso === hoy ? 'Hoy' : iso === masDia(hoy, 1) ? 'Mañana' : iso === masDia(hoy, -1) ? 'Ayer' : 'El ' + corto(iso));
/** Un id por pedido, hecho una vez: dos toques, o un reintento de la red, son el mismo */
const nuevoId = () => 'lz-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
const errorDe = (r, j) => new Error(r.status === 401 ? 'La sesión venció: entra de nuevo.' : r.status === 403 ? 'No tienes permiso para lanzar.' : r.status === 404 && !j.error ? 'El bot todavía no se actualizó.' : j.error && j.error !== 'no existe' ? j.error : 'No se pudo. Prueba de nuevo.');
async function pedir(cuerpo) {
  let r;
  try { r = await fetch('/api/avisos/dueno/lanzar', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) }); } catch (e) { throw new Error('Se cortó la conexión. Prueba otra vez: no sale repetido.'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw errorDe(r, j);
  return j;
}
/** Sube un video en partes, y vuelve a intentar la que se corta. `alAvanzar(0..1)` */
async function subir(archivo, s, alAvanzar) {
  const i = await pedir({ op: 'subir_inicio', tam: archivo.size, dura: s });
  for (let n = 1; n <= i.partes; n++) {
    const trozo = archivo.slice((n - 1) * i.parte, n * i.parte);
    for (let va = 1; ; va++) {
      try {
        const r = await fetch('/api/avisos/dueno/lanzar-parte?id=' + i.id + '&n=' + n, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/octet-stream' }, body: trozo }), j = await r.json().catch(() => ({}));
        if (r.ok && !j.error) break;
        if (r.status < 500 && r.status !== 429) throw Object.assign(errorDe(r, j), { fin: true });
      } catch (e) { if (e.fin) throw e; }
      if (va === 4) throw new Error('Se cortó la subida. Revisa tu conexión y prueba otra vez.');
      await new Promise((ok) => { setTimeout(ok, 1500 * va); });
    }
    alAvanzar(n / i.partes);
  }
  return (await pedir({ op: 'subir_fin', subida: i.id })).v;
}
const medir = (url) => new Promise((ok, mal) => {
  const v = document.createElement('video'), no = () => mal(new Error('No se pudo abrir ese video. Prueba con un mp4.'));
  v.preload = 'metadata'; v.muted = true; v.onerror = no; v.onloadedmetadata = () => (Number.isFinite(v.duration) && v.duration > 0 ? ok(v.duration) : no()); v.src = url;
});
const Dia = ({ dia, setDia, hora, setHora, hoy, t = 'Hora del este' }) => (
  <div className="sf-lh"><label className="sf-in2"><span>Día</span><input type="date" value={dia} min={hoy} max={masDia(hoy, 14)} onChange={(e) => setDia(e.target.value)} /></label>
    <label className="sf-in2"><span>{t}</span><input type="time" value={hora} onChange={(e) => setHora(e.target.value)} /></label></div>
);

/** Los tres pasos: cuál, dónde y cuándo. Lo escrito no se pierde si falla */
function Formulario({ D, P, setP, toma }) {
  const [q, setQ] = useState(''), [ver, setVer] = useState(3), [propio, setPropio] = useState(null), [sube, setSube] = useState(0), [mal, setMal] = useState(''), [ocup, setOcup] = useState(false);
  const [cual, setCual] = useState(() => (toma.v && P.videos.some((x) => x.v === toma.v) ? toma.v : (P.videos[0] || {}).v || 'mio')), mio = cual === 'mio';
  const vivos = useMemo(() => { const k = q.trim().toLowerCase(), L = P.videos.filter((x) => !k || [x.t, x.quien, x.evento, siglaDe(x.sv)].join(' ').toLowerCase().includes(k)); return toma.v ? [...L].sort((a, b) => (b.v === toma.v) - (a.v === toma.v)) : L; }, [P.videos, q, toma.v]);
  const v = mio ? (propio && propio.v ? { v: propio.v, tipo: 'propio', dura: propio.dura } : null) : P.videos.find((x) => x.v === cual);
  const traba = (r) => (!v ? (mio && propio ? 'Subiendo' : 'Falta el video') : r in (v.ya || {}) || (v.manos || {})[r] === 'salio' ? 'Ya salió' : (v.manos || {})[r] ? 'En camino' : (v.no || {})[r] || (v.dura > ((P.redes[r] || {}).tope || 180) + 0.5 ? 'Dura ' + Math.round(v.dura) + ' s, entra hasta ' + P.redes[r].tope : ''));
  const [quita, setQuita] = useState(() => (toma.redes ? REDES.map(([r]) => r).filter((r) => !toma.redes.includes(r)) : [])), van = REDES.map(([r]) => r).filter((r) => !quita.includes(r) && !traba(r));
  const [tx, setTx] = useState({}), [titulo, setTitulo] = useState(''), [texto, setTexto] = useState(''), [cuando, setCuando] = useState('ahora'), hoy = diaET(Date.now()), [dia, setDia] = useState(hoy), [hora, setHora] = useState(() => F_24.format(new Date(Date.now() + 36e5))), [seg, dos] = useDosToques(), id = useRef(nuevoId()), viva = useRef(true);
  useEffect(() => () => { viva.current = false; }, []);
  const elige = (k) => { setCual(k); setQuita([]); setTx({}); setMal(''); id.current = nuevoId(); };
  const textoDe = (r) => (r in tx ? tx[r] : mio ? (r === 'youtube' ? titulo : texto || titulo) : ((v && v.textos) || {})[r]) || '', tope = (r) => (P.redes[r] || {}).letras || 2000;
  const falta = van.map((r) => (!textoDe(r).trim() ? 'Falta ' + (r === 'youtube' ? 'el título' : 'el texto') + ' de ' + NOM[r] + '.' : letras(textoDe(r)) > tope(r) ? 'El texto de ' + NOM[r] + ' tiene ' + letras(textoDe(r)) + ' letras y entran ' + tope(r) + '.' : '')).filter(Boolean)[0] || '';
  const okH = /^\d\d:\d\d$/.test(hora) && /^\d{4}-\d\d-\d\d$/.test(dia), tarda = mio ? P.tarda_propio : P.tarda, hTx = okH ? ((Number(hora.slice(0, 2)) + 11) % 12 + 1) + (hora.slice(3) === '00' ? '' : hora.slice(2)) + (hora < '12' ? ' AM' : ' PM') : '', cuandoTx = cuando === 'ahora' ? 'ahora' : okH ? diaTx(dia, hoy).toLowerCase() + ' a las ' + hTx : 'cuando elijas la hora';
  const arch = async (a) => {
    setMal(''); setSube(0);
    if (a.size > P.sube.mb * 1e6) { setMal('Pesa ' + Math.round(a.size / 1e6) + ' MB y entran hasta ' + P.sube.mb + '. Expórtalo en 1080p y prueba otra vez.'); return; }
    if (propio) URL.revokeObjectURL(propio.local);
    const local = URL.createObjectURL(a);
    try {
      const s = await medir(local);
      if (s > P.sube.s + 0.5) throw new Error('Dura ' + dura(s) + ' y las redes toman hasta 3 minutos.');
      setPropio({ local, dura: s }); elige('mio');
      const x = await subir(a, s, (n) => { if (viva.current) setSube(n); });
      if (viva.current) setPropio({ local, dura: s, v: x });
    } catch (e) { URL.revokeObjectURL(local); if (viva.current) { setPropio(null); setMal(e.message); } }
  };
  const lanzar = async () => {
    setOcup(true); setMal('');
    try {
      const j = await pedir(Object.assign({ op: 'crear', id: id.current, v: v.v, redes: van, textos: Object.fromEntries(van.map((r) => [r, textoDe(r)])) }, cuando === 'ahora' ? { ahora: true } : { dia, hora }));
      D.di({ t: cuando === 'ahora' ? (j.github ? 'Quedó guardado, pero GitHub no contestó: se intenta otra vez cada minuto.' : 'Listo: sale en ' + redesTx(van) + ' en ' + minutos(tarda) + '. Puedes cerrar la página.') : 'Programado para ' + cuandoTx + ' en ' + redesTx(van) + '.' });
      id.current = nuevoId(); setTx({}); setTitulo(''); setTexto(''); setQuita([]);
      if (propio) { URL.revokeObjectURL(propio.local); setPropio(null); }
      setP(j); if (mio) setCual((j.videos[0] || {}).v || 'mio');
    } catch (e) { setMal(e.message); }
    setOcup(false);
  };
  const Video = (x) => <button key={x.v} type="button" aria-pressed={cual === x.v} onClick={() => elige(x.v)}>{x.portada ? <img src={x.portada} alt="" loading="lazy" /> : <i className="gr" aria-hidden="true">{dura(x.dura) || '?'}</i>}<span><b>{x.t}</b>{[x.quien, x.sv && 'en ' + siglaDe(x.sv)].filter(Boolean).join(', ')}{x.tipo === 'especial' ? '. Especial' : x.noche ? '. Su noche es el ' + corto(x.noche) : ''}</span></button>;
  const mios = vivos.slice(0, ver), dentro = mio || mios.some((x) => x.v === cual) ? mios : [P.videos.find((x) => x.v === cual), ...mios].filter(Boolean);
  return (
    <section className="sf-c w sf-dm"><h3 className="gr">Lanzar un video</h3>
      <fieldset><legend>1. Cuál</legend>{P.videos.length > 3 ? <label className="sf-in2"><span>Buscar</span><input type="search" value={q} placeholder="Un rapero, un evento o una rima" onChange={(e) => { setQ(e.target.value); setVer(3); }} /></label> : null}
        {!P.t ? <p>La lista todavía no llegó. Se arma sola cada media hora.</p> : !vivos.length ? <p>{q ? 'Ninguno con esas palabras.' : 'Todos salieron ya en todas las redes.'}</p> : null}
        <div className="sf-lz">{dentro.map(Video)}
          <label className="nu-mio" data-on={mio || undefined}><i className="gr" aria-hidden="true">+</i><span><b>Uno mío</b>{propio ? (propio.v ? 'Subido, dura ' + dura(propio.dura) : 'Subiendo: ' + Math.round(sube * 100) + ' %. No cierres la página') : 'Desde el celular, hasta 3 minutos'}</span><input className="ocu" type="file" accept="video/mp4,video/quicktime" onChange={(e) => { const a = (e.target.files || [])[0]; e.target.value = ''; if (a) arch(a); }} /></label></div>
        {vivos.length > ver ? <Bt k="l" onClick={() => setVer(ver + 8)}>Ver más ({mil(vivos.length - ver)})</Bt> : null}
        <div className="sf-bs">{v && v.video ? <a className="sf-b l" href={v.video} target="_blank" rel="noopener noreferrer">Ver el video</a> : null}<Bt k="l" disabled={ocup} onClick={async () => { setOcup(true); try { setP(await pedir({ op: 'actualizar' })); D.di({ t: 'Pedida: la lista nueva llega en unos 3 minutos.' }); } catch (e) { D.di({ mal: true, t: e.message }); } setOcup(false); }}>Actualizar la lista</Bt></div></fieldset>
      <fieldset><legend>2. Dónde</legend><div className="sf-op">{REDES.map(([r, n]) => { const t = traba(r), on = van.includes(r); return <button key={r} type="button" aria-pressed={on} disabled={!!t || ocup} onClick={() => setQuita(on ? quita.concat(r) : quita.filter((x) => x !== r))}>{n}{t ? <small>{t}</small> : null}</button>; })}</div>
        {van.includes('youtube') ? <p>En YouTube sale público en el acto. Si pasa de un minuto, puede bloquearlo por la música.</p> : null}
        {mio && propio ? <><label className="sf-in2"><span>Título, para YouTube</span><input type="text" value={titulo} maxLength={100} placeholder="Lo que pasa en el video, en una línea" onChange={(e) => setTitulo(e.target.value)} /></label><label className="sf-in2"><span>Texto, para las demás</span><textarea rows={3} value={texto} maxLength={2000} placeholder="Si lo dejas vacío, va el título" onChange={(e) => setTexto(e.target.value)} /></label></> : null}
        {van.length ? <Mas t={mio ? 'Cambiar el texto en una sola red' : 'Ya viene escrito: revisar o cambiar'}>{van.map((r) => <label key={r} className="sf-in2"><span>{r === 'youtube' ? 'YouTube, el título' : NOM[r]}: {mil(letras(textoDe(r)))} de {mil(tope(r))} letras</span>{r === 'youtube' ? <input type="text" value={textoDe(r)} onChange={(e) => setTx({ ...tx, [r]: e.target.value })} /> : <textarea rows={4} value={textoDe(r)} onChange={(e) => setTx({ ...tx, [r]: e.target.value })} />}</label>)}</Mas> : null}</fieldset>
      <fieldset><legend>3. Cuándo</legend><div className="sf-op">{[['ahora', 'Ahora'], ['hora', 'A otra hora']].map(([k, t]) => <button key={k} type="button" aria-pressed={cuando === k} onClick={() => setCuando(k)}>{t}</button>)}</div>{cuando === 'hora' ? <Dia dia={dia} setDia={setDia} hora={hora} setHora={setHora} hoy={hoy} /> : null}</fieldset>
      <p className="sf-fz gr">{van.length ? 'Sale en ' + redesTx(van) + ', ' + cuandoTx : v ? 'Elige por lo menos una red' : 'Elige un video'}</p>
      {mal || (van.length && falta) ? <p role={mal ? 'alert' : undefined}><b>{mal || falta}</b></p> : null}
      <Bt k={(seg === 'l' ? 'm' : 'v') + ' g'} disabled={ocup || !v || !van.length || !!falta || (cuando === 'hora' && !okH)} onClick={() => dos('l', lanzar)}>{ocup ? 'Guardando' : seg === 'l' ? '¿Seguro? Es público' : cuando === 'ahora' ? 'Lanzar ahora' : 'Programar'}</Bt></section>
  );
}

function Mover({ p, hacer, ocup, cerrar }) {
  const [dia, setDia] = useState(() => diaET(p.cuando)), [hora, setHora] = useState(() => F_24.format(new Date(p.cuando)));
  return <><Dia dia={dia} setDia={setDia} hora={hora} setHora={setHora} hoy={diaET(Date.now())} /><Bt k="v" disabled={ocup} onClick={async () => { if (await hacer({ op: 'mover', id: p.id, dia, hora }, 'Cambiado.')) cerrar(); }}>Guardar la hora</Bt></>;
}
/** Lo que sale hoy y mañana: lo de uno y lo que harían los robots, en orden */
function Agenda({ P, hacer, ocup, tomar }) {
  const [toca, setToca] = useState(''), [mueve, setMueve] = useState(''), [n, setN] = useState(6), [seg, dos] = useDosToques(), hoy = diaET(P.ahora), t = Object.fromEntries(P.videos.map((x) => [x.v, x]));
  const enE = (r) => r.estado === 'espera' || r.estado === 'tomada';
  const F = P.pedidos.filter((p) => p.redes.some(enE)).map((p) => ({ k: p.id, cuando: p.cuando, p, redes: p.redes.filter(enE).map((r) => r.red) })).concat(P.plan.map((x) => ({ k: x.v + x.red + x.cuando, cuando: x.cuando, x, redes: [x.red] }))).sort((a, b) => a.cuando - b.cuando);
  const db = (k, f, x, q) => <Bt k={'f' + (seg === k ? ' m' : '')} disabled={ocup} onClick={() => dos(k, f)}>{seg === k ? q || '¿Seguro?' : x}</Bt>;
  return (
    <Caja t="Lo que sale hoy y mañana">{F.length ? <ul className="sf-fs">{F.slice(0, n).map((f) => {
      const p = f.p, sale = p && p.redes.some((r) => r.estado === 'tomada'), a = toca === f.k, port = p ? p.portada : (t[f.x.v] || {}).portada;
      return <li key={f.k} className={a ? 'nu-ab2' : undefined}>{port ? <img src={port} alt="" loading="lazy" /> : null}<div><b>{p ? p.t : (t[f.x.v] || {}).t || 'Un video de la fila'}</b><span>{diaTx(diaET(f.cuando), hoy)}, {horaET(f.cuando)}, en {redesTx(f.redes)}. {p ? (sale ? 'Saliendo ahora' : p.cuando <= P.ahora ? 'Preparándose' : 'Lo puso ' + (p.por || 'alguien del equipo')) : 'Sola'}</span>
        {a && !sale ? <div className="sf-bs">{p ? <>{p.cuando > P.ahora ? db('y' + f.k, () => hacer({ op: 'mover', id: p.id, ahora: true }, 'Sale en ' + minutos(P.tarda) + '.'), 'Sacarlo ya', '¿Seguro? Es público') : null}<Bt k="f" aria-expanded={mueve === f.k} onClick={() => setMueve(mueve === f.k ? '' : f.k)}>A otra hora</Bt>{db('c' + f.k, () => hacer({ op: 'cancelar', id: p.id }, 'Cancelado: no sale.'), 'Que no salga')}</>
          : <>{t[f.x.v] ? <Bt k="f" onClick={() => tomar(f.x.v, f.redes)}>Ahora o a otra hora</Bt> : null}{db('c' + f.k, () => hacer({ op: 'frenar', v: f.x.v, redes: f.redes }, 'No sale en ' + redesTx(f.redes) + '. En ese turno sale el que sigue.'), 'Que no salga')}</>}</div> : null}
        {a && mueve === f.k && p ? <Mover p={p} hacer={hacer} ocup={ocup} cerrar={() => { setMueve(''); setToca(''); }} /> : null}</div>
        {sale ? null : <Bt k="f" aria-expanded={a} onClick={() => { setToca(a ? '' : f.k); setMueve(''); }}>{a ? 'Cerrar' : 'Cambiar'}</Bt>}</li>;
    })}</ul> : <Nada>No hay nada programado.</Nada>}{F.length > n ? <Bt k="f" onClick={() => setN(n + 20)}>Ver las otras {mil(F.length - n)}</Bt> : null}<p className="d2">«Sola» quiere decir que sale aunque no toques nada.</p>
      {P.frenados.length ? <><h4>Los que frenaste</h4><ul className="sf-fs">{P.frenados.map((f) => <li key={f.v + f.red} className="mal"><div><b>{f.t || 'Un video de la fila'}</b><span>No sale en {NOM[f.red]}. Lo frenó {f.por || 'alguien del equipo'}</span></div><Bt k="f" disabled={ocup} onClick={() => hacer({ op: 'soltar', v: f.v, redes: [f.red] }, 'Vuelve a la fila.')}>Que salga</Bt></li>)}</ul></> : null}</Caja>
  );
}
function Fue({ P, hacer, ocup }) {
  const [n, setN] = useState(6), [seg, dos] = useDosToques(), hoy = diaET(P.ahora), L = [];
  P.pedidos.filter((p) => p.cuando < P.ahora + 6e4 || p.redes.some((r) => r.estado !== 'espera')).forEach((p) => {
    const c = diaTx(diaET(p.cuando), hoy) + ', ' + horaET(p.cuando) + (p.por ? ', lo lanzó ' + p.por : ''), de = (e) => p.redes.filter((r) => r.estado === e), ok = de('salio'), no = de('fallo'), ca = de('cancelado'), es = p.redes.filter((r) => r.estado === 'tomada' || r.estado === 'espera');
    if (ok.length) L.push([p, 'ok', <><em>Salió</em> en {ok.map((r, i) => <span key={r.red} className="nu-en">{i ? (i === ok.length - 1 ? ' y ' : ', ') : ''}{r.link ? <a href={r.link} target="_blank" rel="noopener noreferrer">{NOM[r.red]}</a> : NOM[r.red]}</span>)}. {c}{ok.some((r) => !r.link) ? '. Falta el enlace de alguna' : ''}</>, ok.length === 1 && ok[0].link ? <a className="sf-b f" href={ok[0].link} target="_blank" rel="noopener noreferrer">Verla</a> : null]);
    if (es.length) L.push([p, 'es', <>Saliendo en {redesTx(es.map((r) => r.red))}. {c}</>, null]);
    if (no.length) { const k = 'r' + p.id; L.push([p, 'no', <><em className="no">No salió</em> en {redesTx(no.map((r) => r.red))}{no[0].error ? ': ' + no[0].error : ''}. {c}</>, <Bt key="b" k={'f' + (seg === k ? ' m' : '')} disabled={ocup} onClick={() => dos(k, () => hacer({ op: 'reintentar', id: p.id }, 'Se intenta otra vez en ' + redesTx(no.map((r) => r.red)) + '.'))}>{seg === k ? '¿Seguro? Es público' : 'Reintentar'}</Bt>]); }
    if (ca.length) L.push([p, 'ca', <>Cancelado en {redesTx(ca.map((r) => r.red))}. {c}</>, null]);
    de('mirar').forEach((r) => { const k = 'n' + p.id + r.red; L.push([p, 'mi' + r.red, <><em className="no">Hay que mirarlo</em>: se cortó justo al publicar en {NOM[r.red]}. ¿Está?</>, <div key="b" className="sf-bs"><Bt k="f" disabled={ocup} onClick={() => hacer({ op: 'aclarar', id: p.id, red: r.red, salio: true }, 'Anotado: salió.')}>Sí está</Bt><Bt k={'f' + (seg === k ? ' m' : '')} disabled={ocup} onClick={() => dos(k, () => hacer({ op: 'aclarar', id: p.id, red: r.red, salio: false }, 'Sale otra vez en ' + NOM[r.red] + '.'))}>{seg === k ? '¿Seguro? Es público' : 'No está: lanzarlo'}</Bt></div>]); });
  });
  return <Caja t="Cómo les fue">{L.length ? <ul className="sf-fs">{L.slice(0, n).map(([p, k, x, b]) => <li key={p.id + k}><div><b>{p.t}</b><span>{x}</span></div>{b}</li>)}</ul> : <Nada>Aquí aparece cómo le fue a cada video que lances, red por red.</Nada>}{L.length > n ? <Bt k="f" onClick={() => setN(n + 12)}>Ver más ({mil(L.length - n)})</Bt> : null}</Caja>;
}

export default function Lanzar({ D, foco }) {
  const [P, setP] = useState(null), [mal, setMal] = useState(''), [ocup, setOcup] = useState(false), [toma, setToma] = useState({ v: foco || '', n: 0 }), [seg, dos] = useDosToques(), arriba = useRef(null);
  const cargar = useCallback(() => pedir({ op: 'ver' }).then((j) => { setP(j); setMal(''); }, (e) => setMal(e.message)), []);
  useEffect(() => { cargar(); }, [cargar]);
  // mientras algo está saliendo se mira cada 15 segundos; si no, cada dos minutos. Con la página atrás, nada
  const vivo = !!P && P.pedidos.some((p) => p.redes.some((r) => r.estado === 'tomada' || (r.estado === 'espera' && p.cuando < P.ahora + 420000) || (r.estado === 'salio' && !r.link && P.ahora - r.t < 300000)));
  useEffect(() => { const t = setInterval(() => { if (!document.hidden) cargar(); }, vivo ? 15000 : 120000); return () => clearInterval(t); }, [vivo, cargar]);
  const hacer = async (cuerpo, bien) => { setOcup(true); let ok = false; try { setP(await pedir(cuerpo)); D.di({ t: bien }); ok = true; } catch (e) { D.di({ mal: true, t: e.message }); cargar(); } setOcup(false); return ok; };
  if (!P) return mal ? <Caja t="Lanzar un video"><Nada>{mal}</Nada><Bt k="f" onClick={() => { setMal(''); cargar(); }}>Probar otra vez</Bt></Caja> : <Cargando t="Leyendo los videos" />;
  const tomar = (v, redes) => { setToma({ v, redes, n: toma.n + 1 }); requestAnimationFrame(() => { if (arriba.current) arriba.current.scrollIntoView({ block: 'start' }); }); };
  const admins = () => hacer({ op: 'admins', si: !P.admins }, P.admins ? 'Listo: ahora sólo tú puedes lanzar.' : 'Listo: los admins también pueden lanzar.');
  return (
    <div className="sf-g2 a" ref={arriba}><div className="sf-gc a">{P.github ? <Caja k="w"><p role="alert">GitHub no contesta. Lo que lances queda guardado y se intenta cada minuto.</p></Caja> : null}
      {foco && !P.videos.some((x) => x.v === foco) ? <Caja k="w"><p role="status">Ese video no está entre los que se pueden lanzar.</p></Caja> : null}
      <Formulario key={toma.n} D={D} P={P} setP={setP} toma={toma} />
      {P.nivel === 'owner' ? <Caja t="Quién puede lanzar"><ul className="sf-aj"><Fila t="Los admins también" d={seg === 'ad' ? <em className="no">Toca otra vez para cambiarlo</em> : 'Los Mods no ven esta parte'}><Sw on={P.admins} t="Los admins también pueden lanzar" ocup={ocup} pon={() => dos('ad', admins)} /></Fila></ul></Caja> : null}</div>
      <div className="sf-gc a"><Agenda P={P} hacer={hacer} ocup={ocup} tomar={tomar} /><Fue P={P} hacer={hacer} ocup={ocup} /></div></div>
  );
}
