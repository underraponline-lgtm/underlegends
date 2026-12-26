// 🚀 LANZAR VIDEOS A LAS REDES, en el Dashboard (26/12/2026). Dlx: «esto para mí y a los admins, de cuándo lanzar los reels… quiero
// lanzarlo ya manualmente como lo hago, sin la necesidad de ti». Las reglas —quién puede, que nada salga dos veces, los topes, la
// hora— viven en bot/lanzar.js, y lo que publica es el motor. Acá se elige, se confirma y se ve cómo le fue.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { num, siglaDe } from './liga.js';
import { DosToques, Ico } from './piezas.jsx';

const REDES = [['youtube', 'YouTube'], ['instagram', 'Instagram'], ['tiktok', 'TikTok'], ['facebook', 'Facebook'], ['x', 'X'], ['threads', 'Threads']];
const NOM = Object.fromEntries(REDES);
//: lo que hay que saber antes, dicho donde se elige
const AVISO = { youtube: 'Sale como Short, público en el acto. Si pasa de un minuto, YouTube puede bloquearlo por la música.' };
const EST = { espera: ['En espera', ''], tomada: ['Saliendo', ''], salio: ['Salió', 'ok'], fallo: ['No salió', 'ojo'], mirar: ['Hay que mirarlo', 'ojo'], cancelado: ['Cancelado', ''] };
const lista = (xs) => (xs.length > 1 ? xs.slice(0, -1).join(', ') + (/^i/i.test(xs[xs.length - 1]) ? ' e ' : ' y ') + xs[xs.length - 1] : xs[0] || '');
const redesTx = (rs) => lista(REDES.filter(([r]) => rs.includes(r)).map(([, n]) => n));
//: como cuenta X: un emoji vale dos. La misma cuenta que bot/lanzar.js
const letras = (t) => [...String(t || '')].reduce((a, c) => a + (c.codePointAt(0) > 0x10FF ? 2 : 1), 0);
const minutos = (n) => (n === 1 ? 'un minuto' : 'unos ' + n + ' minutos');
const dura = (s) => (s ? Math.floor(Math.round(s) / 60) + ':' + String(Math.round(s) % 60).padStart(2, '0') : '');

const F_DIA = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' });
const F_HORA = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' });
const F_24 = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit' });
const diaET = (t) => F_DIA.format(new Date(t));
const horaET = (t) => F_HORA.format(new Date(t)).replace(/\s/g, ' ');
const corto = (iso) => { const [, m, d] = String(iso).split('-'); return Number(d) + '/' + Number(m); };
function diaTx(iso, hoy) {
  const x = new Date(hoy + 'T12:00:00Z');
  x.setUTCDate(x.getUTCDate() + 1);
  return iso === hoy ? 'Hoy' : iso === x.toISOString().slice(0, 10) ? 'Mañana' : corto(iso);
}
//: un id por pedido, hecho una vez: dos toques, o un reintento de la red, son el mismo
const nuevoId = () => 'lz-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);

const errorDe = (r, j) => new Error(r.status === 401 ? 'La sesión venció: entra de nuevo.' : r.status === 403 ? 'No tienes permiso para lanzar.' : r.status === 404 && !j.error ? 'El bot todavía no se actualizó.'
  : j.error && j.error !== 'no existe' ? j.error : 'No se pudo: ' + r.status + '.');
async function pedir(cuerpo) {
  let r;
  try {
    r = await fetch('/api/avisos/dueno/lanzar', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) });
  } catch (e) { throw new Error('Se cortó la conexión. Prueba otra vez: no sale repetido.'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw errorDe(r, j);
  return j;
}

/** 📱 Sube un video en partes, y vuelve a intentar la que se corta. `alAvanzar(0..1)` */
async function subir(archivo, s, alAvanzar) {
  const i = await pedir({ op: 'subir_inicio', tam: archivo.size, dura: s });
  for (let n = 1; n <= i.partes; n++) {
    const trozo = archivo.slice((n - 1) * i.parte, n * i.parte);
    for (let va = 1; ; va++) {
      let r = null;
      try {
        r = await fetch('/api/avisos/dueno/lanzar-parte?id=' + i.id + '&n=' + n, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/octet-stream' }, body: trozo });
        const j = await r.json().catch(() => ({}));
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
  const v = document.createElement('video');
  const no = () => mal(new Error('No pude abrir ese video. Prueba con un mp4.'));
  v.preload = 'metadata'; v.muted = true;
  v.onloadedmetadata = () => (Number.isFinite(v.duration) && v.duration > 0 ? ok(v.duration) : no());
  v.onerror = no;
  v.src = url;
});

const Portada = ({ v }) => (
  <span className="lz-por">{v.portada ? <img src={v.portada} alt="" loading="lazy" decoding="async" /> : v.local ? <video src={v.local + '#t=0.5'} muted playsInline preload="metadata" /> : <Ico d="M5 4l14 8-14 8z" />}
    {v.dura ? <small>{dura(v.dura)}</small> : null}</span>
);

/** En qué redes está cada video: ya salió, en camino, o le falta */
function Donde({ v }) {
  return (
    <ul className="lz-don" aria-label="En qué redes salió">{REDES.map(([r, n]) => {
      const m = (v.manos || {})[r], ya = r in (v.ya || {}) || m === 'salio';
      const tx = ya ? 'ya salió' : m ? 'en camino' : (v.no || {})[r] ? 'no va' : 'falta';
      const dentro = <>{n}<small>{tx}</small></>;
      return <li key={r} className={ya ? 'ya' : m ? 'va' : (v.no || {})[r] ? 'no' : ''}>{ya && (v.ya || {})[r] ? <a href={v.ya[r]} target="_blank" rel="noopener noreferrer">{dentro}</a> : <span>{dentro}</span>}</li>;
    })}</ul>
  );
}

/** 🚀 El camino entero de un video: redes, texto, cuándo y dos toques */
function Lanzar({ v, P, redes0, alLanzar, cerrar }) {
  const propio = v.tipo === 'propio';
  const traba = (r) => (r in (v.ya || {}) || (v.manos || {})[r] === 'salio' ? 'Ya salió' : (v.manos || {})[r] ? 'Ya está en camino' : (v.no || {})[r]
    || (v.dura > ((P.redes[r] || {}).tope || 180) + 0.5 ? 'Dura ' + Math.round(v.dura) + ' s y toma hasta ' + P.redes[r].tope : ''));
  const [van, setVan] = useState(() => REDES.map(([r]) => r).filter((r) => !traba(r) && (!redes0 || redes0.includes(r))));
  const [tx, setTx] = useState(() => (propio ? {} : Object.assign({}, v.textos)));
  const [titulo, setTitulo] = useState('');
  const [texto, setTexto] = useState('');
  const [cuando, setCuando] = useState('ahora');
  const [dia, setDia] = useState(() => diaET(Date.now()));
  const [hora, setHora] = useState(() => F_24.format(new Date(Date.now() + 3600000)));
  const [ocup, setOcup] = useState(false);
  const [msg, setMsg] = useState('');
  const id = useRef(nuevoId());
  const textoDe = (r) => (r in tx ? tx[r] : r === 'youtube' ? titulo : texto || titulo) || '';
  const tope = (r) => (P.redes[r] || {}).letras || 2000;
  const mal = van.map((r) => (!textoDe(r).trim() ? 'Falta ' + (r === 'youtube' ? 'el título' : 'el texto') + ' de ' + NOM[r] + '.'
    : letras(textoDe(r)) > tope(r) ? 'El texto de ' + NOM[r] + ' tiene ' + letras(textoDe(r)) + ' letras y entran ' + tope(r) + '. Acórtalo abajo.' : '')).filter(Boolean)[0] || '';
  const min = propio ? P.tarda_propio : P.tarda;
  const hoy = diaET(Date.now());
  const cuandoTx = cuando === 'ahora' ? 'en ' + minutos(min) : diaTx(dia, hoy).toLowerCase() + ' a las ' + (/^\d\d:\d\d$/.test(hora) ? ((Number(hora.slice(0, 2)) + 11) % 12 + 1) + hora.slice(2) + (hora < '12' ? ' AM' : ' PM') : '…') + ' (hora del este)';
  const lanzar = async () => {
    setOcup(true); setMsg('');
    try {
      const j = await pedir(Object.assign({ op: 'crear', id: id.current, v: v.v, redes: van, textos: Object.fromEntries(van.map((r) => [r, textoDe(r)])) },
        cuando === 'ahora' ? { ahora: true } : { dia, hora }));
      alLanzar(j, cuando === 'ahora' ? (j.github ? 'Quedó guardado, pero GitHub no contestó: se intenta otra vez cada minuto.' : 'Listo: sale en ' + redesTx(van) + ' en ' + minutos(min) + '. Puedes cerrar la página.')
        : 'Programado para ' + cuandoTx + ' en ' + redesTx(van) + '.');
    } catch (e) { setMsg(e.message); setOcup(false); }
  };
  return (
    <div className="lz-form">
      <fieldset className="lz-paso"><legend>1. En qué redes</legend>
        <div className="lz-redes">{REDES.map(([r, n]) => {
          const t = traba(r), on = van.includes(r);
          return (
            <button key={r} type="button" className={on ? 'on' : ''} aria-pressed={on} disabled={!!t || ocup}
              onClick={() => { setMsg(''); setVan(on ? van.filter((x) => x !== r) : van.concat(r)); }}><b>{n}</b><small>{t || (on ? 'Sale' : 'No sale')}</small></button>
          );
        })}</div>
        {van.includes('youtube') ? <p className="db-tx">{AVISO.youtube}</p> : null}
      </fieldset>
      <fieldset className="lz-paso"><legend>2. El texto</legend>
        {propio ? (
          <>
            <label className="lz-campo"><span>Título, para YouTube</span><input type="text" value={titulo} maxLength={100} onChange={(e) => setTitulo(e.target.value)} placeholder="Lo que pasa en el video, en una línea" /></label>
            <label className="lz-campo"><span>Texto, para las demás</span><textarea rows={3} value={texto} maxLength={2000} onChange={(e) => setTexto(e.target.value)} placeholder="Si lo dejas vacío, va el título" /></label>
          </>
        ) : null}
        {van.length ? (
          <details className="lz-det"><summary>{propio ? 'Cambiarlo en una sola red' : 'Ya viene escrito. Revisar o cambiar'}</summary>
            {REDES.filter(([r]) => van.includes(r)).map(([r, n]) => {
              const q = letras(textoDe(r)), pasa = q > tope(r);
              return (
                <label key={r} className="lz-campo"><span>{r === 'youtube' ? 'YouTube, el título' : n}<small className={pasa ? 'ojo' : ''}>{num(q)} de {num(tope(r))}</small></span>
                  {r === 'youtube' ? <input type="text" value={textoDe(r)} onChange={(e) => setTx({ ...tx, [r]: e.target.value })} />
                    : <textarea rows={4} value={textoDe(r)} onChange={(e) => setTx({ ...tx, [r]: e.target.value })} />}</label>
              );
            })}</details>
        ) : null}
      </fieldset>
      <fieldset className="lz-paso"><legend>3. Cuándo</legend>
        <div className="lz-cuando">
          <button type="button" aria-pressed={cuando === 'ahora'} className={cuando === 'ahora' ? 'on' : ''} onClick={() => setCuando('ahora')}><b>Ahora</b><small>Sale en {minutos(min)}</small></button>
          <button type="button" aria-pressed={cuando === 'hora'} className={cuando === 'hora' ? 'on' : ''} onClick={() => setCuando('hora')}><b>A esta hora</b><small>Hora del este</small></button>
        </div>
        {cuando === 'hora' ? (
          <div className="lz-hora"><label className="lz-campo"><span>Día</span><input type="date" value={dia} min={hoy} onChange={(e) => setDia(e.target.value)} /></label>
            <label className="lz-campo"><span>Hora del este</span><input type="time" value={hora} onChange={(e) => setHora(e.target.value)} /></label></div>
        ) : null}
      </fieldset>
      {van.length ? <p className="lz-dice">Sale en <b>{redesTx(van)}</b>, {cuandoTx}. Es público.</p> : <p className="lz-dice">Elige por lo menos una red.</p>}
      {msg || (van.length && mal) ? <p className="lz-mal" role={msg ? 'alert' : undefined}>{msg || mal}</p> : null}
      <div className="lz-btns">
        <DosToques className="btn verde" disabled={ocup || !van.length || !!mal} onClick={lanzar} confirmar={'Toca otra vez: sale en ' + redesTx(van)}>{ocup ? 'Guardando…' : cuando === 'ahora' ? 'Lanzar ahora' : 'Programar'}</DosToques>
        <button type="button" className="btn borde2 chico" disabled={ocup} onClick={cerrar}>Cerrar</button>
      </div>
    </div>
  );
}

/** 📱 El video de uno: se elige, se sube solo, y sigue el mismo camino */
function Subir({ P, alLanzar }) {
  const [f, setF] = useState(null);
  const [va, setVa] = useState(0);
  const [msg, setMsg] = useState('');
  const elegir = async (a) => {
    setMsg(''); setVa(0);
    if (a.size > P.sube.mb * 1e6) { setMsg('Pesa ' + Math.round(a.size / 1e6) + ' MB y entran hasta ' + P.sube.mb + '. Expórtalo en 1080p y prueba otra vez.'); return; }
    const local = URL.createObjectURL(a);
    try {
      const s = await medir(local);
      if (s > P.sube.s + 0.5) throw new Error('Dura ' + dura(s) + ' y las redes toman hasta 3 minutos.');
      setF({ local, dura: s });
      const v = await subir(a, s, setVa);
      setF({ local, dura: s, v });
    } catch (e) { URL.revokeObjectURL(local); setF(null); setMsg(e.message); }
  };
  const cerrar = () => { if (f) URL.revokeObjectURL(f.local); setF(null); };
  if (!f) {
    return (
      <div className="lz-sube">
        <label className="btn verde lz-elegir">Subir un video mío<input type="file" accept="video/mp4,video/quicktime" onChange={(e) => { const a = (e.target.files || [])[0]; e.target.value = ''; if (a) elegir(a); }} /></label>
        <p className="db-tx">Un mp4 o mov de hasta {P.sube.mb} MB y 3 minutos, mejor en vertical. Si no lo es, sale con barras negras.</p>
        {msg ? <p className="lz-mal" role="alert">{msg}</p> : null}
      </div>
    );
  }
  return (
    <div className="lz-it on">
      <div className="lz-c"><Portada v={f} />
        <div className="lz-t"><b>Tu video</b>{f.v ? <small>Subido. Elige dónde sale.</small> : <><small role="status">Subiendo: {Math.round(va * 100)} %. No cierres la página.</small><progress max="1" value={va} aria-label="Cuánto se subió" /></>}</div></div>
      {f.v ? <Lanzar v={{ v: f.v, tipo: 'propio', dura: f.dura }} P={P} alLanzar={(j, t) => { cerrar(); alLanzar(j, t); }} cerrar={cerrar} /> : null}
    </div>
  );
}

function Listos({ P, abre, setAbre, alLanzar, numeros }) {
  const [q, setQ] = useState('');
  const [ver, setVer] = useState(8);
  const k = q.trim().toLowerCase();
  const xs = P.videos.filter((v) => !k || [v.t, v.quien, v.evento, siglaDe(v.sv)].join(' ').toLowerCase().includes(k));
  if (!P.t) return <p className="db-tx">Todavía no llegó la lista. Se arma sola cada media hora.</p>;
  return (
    <div className="lz">
      <label className="lz-campo"><span>Buscar</span><input type="search" value={q} onChange={(e) => { setQ(e.target.value); setVer(8); }} placeholder="Un rapero, un evento o una rima" /></label>
      {xs.length ? null : <p className="db-tx">{k ? 'Ninguno con esas palabras.' : 'No queda ningún video por lanzar: todos salieron en todas las redes.'}</p>}
      <ul className="lz-l">{xs.slice(0, ver).map((v) => {
        const on = abre && abre.v === v.v, falta = REDES.some(([r]) => !(r in v.ya) && !v.no[r] && !v.manos[r]);
        return (
          <li key={v.v} id={'lz-' + v.v.replace(/\W/g, '-')} className={'lz-it' + (on ? ' on' : '')}>
            <div className="lz-c"><Portada v={v} />
              <div className="lz-t"><b>{v.t}</b><small>{[v.quien, v.evento, v.dia ? corto(v.dia) : ''].filter(Boolean).join(' · ')}</small>
                {v.tipo === 'especial' ? <small className="lz-esp">Especial</small> : v.noche ? <small className="lz-esp">Su noche es el {corto(v.noche)}</small> : null}
                <Donde v={v} />
                <span className="lz-btns">
                  {on ? null : <button type="button" className="btn verde chico" disabled={!falta} onClick={() => setAbre({ v: v.v })}>{falta ? 'Lanzar' : 'Ya está en camino'}</button>}
                  {v.video ? <a className="btn borde2 chico" href={v.video} target="_blank" rel="noopener noreferrer">Ver el video</a> : null}
                  {numeros && Object.keys(v.ya || {}).length ? <button type="button" className="btn borde2 chico" onClick={() => numeros(v.v)}>Ver sus números</button> : null}</span></div></div>
            {on ? <Lanzar key={(abre.redes || []).join()} v={v} P={P} redes0={abre.redes} alLanzar={alLanzar} cerrar={() => setAbre(null)} /> : null}
          </li>
        );
      })}</ul>
      {xs.length > ver ? <button type="button" className="btn borde2 chico" onClick={() => setVer(ver + 12)}>Ver más ({xs.length - ver})</button> : null}
    </div>
  );
}

function Mover({ p, hacer, ocup, cerrar }) {
  const [dia, setDia] = useState(() => diaET(p.cuando));
  const [hora, setHora] = useState(() => F_24.format(new Date(p.cuando)));
  return (
    <div className="lz-hora"><label className="lz-campo"><span>Día</span><input type="date" value={dia} min={diaET(Date.now())} onChange={(e) => setDia(e.target.value)} /></label>
      <label className="lz-campo"><span>Hora del este</span><input type="time" value={hora} onChange={(e) => setHora(e.target.value)} /></label>
      <button type="button" className="btn verde chico" disabled={ocup} onClick={async () => { if (await hacer({ op: 'mover', id: p.id, dia, hora }, 'Cambiado.')) cerrar(); }}>Guardar</button></div>
  );
}

/** 🗓️ Lo que sale hoy y mañana: lo de uno y lo que harían los robots, en orden */
function Agenda({ P, hacer, ocup, tomar }) {
  const [mueve, setMueve] = useState('');
  const [toca, setToca] = useState('');
  const [todo, setTodo] = useState({});
  const hoy = diaET(P.ahora), t = useMemo(() => Object.fromEntries(P.videos.map((v) => [v.v, v.t])), [P.videos]);
  const filas = P.pedidos.filter((p) => p.redes.some((r) => r.estado === 'espera' || r.estado === 'tomada')).map((p) => ({ k: p.id, cuando: p.cuando, p, redes: p.redes.filter((r) => r.estado === 'espera' || r.estado === 'tomada').map((r) => r.red) }))
    .concat(P.plan.map((x) => ({ k: x.v + x.red + x.cuando, cuando: x.cuando, x, redes: [x.red] }))).sort((a, b) => a.cuando - b.cuando);
  const dias = [...new Set(filas.map((f) => diaET(f.cuando)))];
  return (
    <div className="lz">
      <p className="db-tx">Lo que dice «solo» lo saca el robot si no tocas nada. El orden puede cambiar cuando entra un evento nuevo.</p>
      {dias.length ? null : <p className="db-tx">No hay nada programado.</p>}
      {dias.map((d) => {
        const xs = filas.filter((f) => diaET(f.cuando) === d), corta = !todo[d] && xs.length > 6;
        return (
          <div key={d}><h4 className="lz-h">{diaTx(d, hoy)}<small>{xs.length === 1 ? '1 salida' : num(xs.length) + ' salidas'}</small></h4>
            <ul className="lz-ag">{(corta ? xs.slice(0, 6) : xs).map((f) => {
              const p = f.p, sale = p && p.redes.some((r) => r.estado === 'tomada');
              return (
                <li key={f.k} className={p ? 'mano' : ''}>
                  <time>{horaET(f.cuando)}</time>
                  <div><b>{p ? p.t : t[f.x.v] || 'Un video de la fila'}</b><small>{redesTx(f.redes)} · {p ? (sale ? 'saliendo ahora' : p.cuando <= P.ahora ? 'preparándose' : 'a mano, ' + p.por) : 'solo'}</small>
                    {mueve === f.k ? <Mover p={p} hacer={hacer} ocup={ocup} cerrar={() => setMueve('')} /> : null}</div>
                  {sale ? <span /> : <button type="button" className="btn borde2 chico" aria-expanded={toca === f.k} onClick={() => { setToca(toca === f.k ? '' : f.k); setMueve(''); }}>{toca === f.k ? 'Cerrar' : 'Cambiar'}</button>}
                  {toca !== f.k || sale ? null : <span className="lz-btns">
                    {p ? (
                      <>
                        {p.cuando > P.ahora ? <DosToques className="btn borde2 chico" disabled={ocup} confirmar={'Toca otra vez: sale ya en ' + redesTx(f.redes)} onClick={() => hacer({ op: 'mover', id: p.id, ahora: true }, 'Sale en ' + minutos(P.tarda) + '.')}>Sacarlo ya</DosToques> : null}
                        <button type="button" className="btn borde2 chico" aria-expanded={mueve === f.k} onClick={() => setMueve(mueve === f.k ? '' : f.k)}>A otra hora</button>
                        <DosToques className="btn borde2 chico" disabled={ocup} confirmar="Toca otra vez para cancelar" onClick={() => hacer({ op: 'cancelar', id: p.id }, 'Cancelado: no sale.')}>Que no salga</DosToques>
                      </>
                    ) : (
                      <>
                        {t[f.x.v] ? <button type="button" className="btn borde2 chico" onClick={() => tomar(f.x.v, f.redes)}>Ahora o a otra hora</button> : null}
                        <DosToques className="btn borde2 chico" disabled={ocup} confirmar={'Toca otra vez: no sale en ' + redesTx(f.redes)} onClick={() => hacer({ op: 'frenar', v: f.x.v, redes: f.redes }, 'No sale en ' + redesTx(f.redes) + '. En ese turno sale el que sigue en la fila.')}>Que no salga</DosToques>
                      </>
                    )}</span>}
                </li>
              );
            })}</ul>
            {corta ? <button type="button" className="btn borde2 chico" onClick={() => setTodo({ ...todo, [d]: true })}>Ver las otras {xs.length - 6}</button> : null}</div>
        );
      })}
      {P.frenados.length ? (
        <><h4 className="lz-h">Los que frenaste<small>el robot no los saca</small></h4>
          <ul className="lz-ag">{P.frenados.map((f) => (
            <li key={f.v + f.red}><time>{NOM[f.red]}</time><div><b>{f.t || 'Un video de la fila'}</b><small>{f.por}</small></div>
              <button type="button" className="btn borde2 chico" disabled={ocup} onClick={() => hacer({ op: 'soltar', v: f.v, redes: [f.red] }, 'Vuelve a la fila.')}>Que salga</button></li>
          ))}</ul></>
      ) : null}
    </div>
  );
}

function Resultados({ P, hacer, ocup }) {
  const [ver, setVer] = useState(5);
  const hoy = diaET(P.ahora), xs = P.pedidos.filter((p) => p.cuando < P.ahora + 60000 || p.redes.some((r) => r.estado !== 'espera'));
  if (!xs.length) return <p className="db-tx">Acá aparece cómo le fue a cada video que lances, red por red.</p>;
  return (
    <div className="lz">
      <ul className="lz-l">{xs.slice(0, ver).map((p) => {
        const mal = p.redes.filter((r) => r.estado === 'fallo').map((r) => r.red);
        return (
          <li key={p.id} className="lz-it"><div className="lz-c"><Portada v={p} />
            <div className="lz-t"><b>{p.t}</b><small>{diaTx(diaET(p.cuando), hoy)} {horaET(p.cuando)} · lo lanzó {p.por || 'alguien que ya no está'}</small>
              <ul className="lz-res">{p.redes.map((r) => (
                <li key={r.red}><b>{NOM[r.red]}</b><span className={'db-est ' + EST[r.estado][1]}>{EST[r.estado][0]}</span>
                  {r.estado === 'salio' ? (r.link ? <a href={r.link} target="_blank" rel="noopener noreferrer">Ver la publicación</a> : <small>La red todavía no dio el enlace.</small>) : null}
                  {r.error ? <small>{r.error}</small> : null}
                  {r.estado === 'mirar' ? (
                    <div className="lz-mirar"><small>Se cortó justo al publicar. Mira en {NOM[r.red]} si está, para que no salga dos veces.</small>
                      <span className="lz-btns"><button type="button" className="btn borde2 chico" disabled={ocup} onClick={() => hacer({ op: 'aclarar', id: p.id, red: r.red, salio: true }, 'Anotado: salió.')}>Sí está</button>
                        <DosToques className="btn borde2 chico" disabled={ocup} confirmar={'Toca otra vez: sale en ' + NOM[r.red]} onClick={() => hacer({ op: 'aclarar', id: p.id, red: r.red, salio: false }, 'Sale otra vez en ' + NOM[r.red] + '.')}>No está: lanzarlo</DosToques></span></div>
                  ) : null}</li>
              ))}</ul>
              {mal.length ? <span className="lz-btns"><DosToques className="btn verde chico" disabled={ocup} confirmar={'Toca otra vez: sale en ' + redesTx(mal)} onClick={() => hacer({ op: 'reintentar', id: p.id }, 'Se intenta otra vez en ' + redesTx(mal) + '.')}>Reintentar {mal.length > 1 ? 'las que faltan' : 'en ' + NOM[mal[0]]}</DosToques></span> : null}
            </div></div></li>
        );
      })}</ul>
      {xs.length > ver ? <button type="button" className="btn borde2 chico" onClick={() => setVer(ver + 10)}>Ver más ({xs.length - ver})</button> : null}
    </div>
  );
}

/** El área «Lanzar». `sec`: cómo dibuja el Dashboard una sección. */
/** `foco`: el video que se quiso lanzar desde «Redes». `numeros(v)`: ir a ver cómo le va (dash_redes.jsx) */
export function LanzarVideos({ sec, foco, numeros }) {
  const [P, setP] = useState(null);
  const [mal, setMal] = useState('');
  const [msg, setMsg] = useState('');
  const [ocup, setOcup] = useState(false);
  const [abre, setAbre] = useState(foco ? { v: foco, redes: REDES.map(([r]) => r) } : null);
  const aviso = useRef(null);
  const cargar = useCallback(() => pedir({ op: 'ver' }).then((j) => { setP(j); setMal(''); }, (e) => setMal(e.message)), []);
  useEffect(() => { cargar(); }, [cargar]);
  // mientras algo está saliendo se mira cada 15 segundos; si no, cada dos minutos. Con la página atrás, nada
  const vivo = !!P && P.pedidos.some((p) => p.redes.some((r) => r.estado === 'tomada' || (r.estado === 'espera' && p.cuando < P.ahora + 420000)
    || (r.estado === 'salio' && !r.link && P.ahora - r.t < 300000)));
  useEffect(() => {
    const t = setInterval(() => { if (!document.hidden) cargar(); }, vivo ? 15000 : 120000);
    return () => clearInterval(t);
  }, [vivo, cargar]);
  const dice = (t) => { setMsg(t); requestAnimationFrame(() => { if (aviso.current) aviso.current.scrollIntoView({ block: 'nearest' }); }); };
  const hacer = async (cuerpo, bien) => {
    setOcup(true);
    let ok = false;
    try { setP(await pedir(cuerpo)); dice(bien); ok = true; } catch (e) { dice(e.message); cargar(); }
    setOcup(false);
    return ok;
  };
  const alLanzar = (j, t) => { setP(j); setAbre(null); dice(t); };
  const tomar = (v, redes) => {
    setAbre({ v, redes });
    requestAnimationFrame(() => { const e = aviso.current && aviso.current.getRootNode().getElementById('lz-' + v.replace(/\W/g, '-')); if (e) e.scrollIntoView({ block: 'start' }); });
  };
  // venir de «Redes» con un video elegido: se baja hasta él, o se dice por qué no está
  const listo = !!P;
  useEffect(() => {
    if (!listo || !foco) return undefined;
    const id = setTimeout(() => {
      const e = aviso.current && aviso.current.getRootNode().getElementById('lz-' + foco.replace(/\W/g, '-'));
      if (e) e.scrollIntoView({ block: 'start' }); else setMsg('Ese video no está en la lista de los que se pueden lanzar.');
    }, 120);
    return () => clearTimeout(id);
  }, [listo, foco]);
  if (!P) return sec('la-listos', 'LANZAR UN VIDEO', '', mal ? <p className="lz-mal" role="alert">{mal} <button type="button" className="btn borde2 chico" onClick={cargar}>Probar otra vez</button></p> : <p className="db-tx">Cargando…</p>);
  // el que se eligió en la agenda va primero, aunque esté más abajo en la lista
  const Q = abre && abre.redes ? { ...P, videos: [...P.videos].sort((a, b) => (b.v === abre.v) - (a.v === abre.v)) } : P;
  const hace = P.t ? Math.max(0, Math.round((P.ahora - P.t) / 60000)) : 0;
  // recién lanzado: lo que se quiere ver es cómo va, así que sube arriba de todo
  const reciente = P.pedidos.some((p) => P.ahora - p.creado < 3600000 && p.cuando < P.ahora + 420000);
  const como = sec('la-result', 'CÓMO LES FUE', 'los de las últimas dos semanas', <Resultados P={P} hacer={hacer} ocup={ocup} />);
  return (
    <>
      <div ref={aviso} className="lz-aviso" role="status">{msg ? <p>{msg}</p> : null}</div>
      {P.github ? <p className="lz-mal" role="alert">GitHub no está contestando. Lo que lances queda guardado y se intenta cada minuto.</p> : null}
      {reciente ? como : null}
      {sec('la-sube', 'LANZAR UN VIDEO TUYO', 'desde el celular o la computadora', <Subir P={P} alLanzar={alLanzar} />)}
      {sec('la-listos', 'LISTOS PARA SALIR', P.t ? 'lista de hace ' + (hace < 2 ? 'un minuto' : hace < 120 ? hace + ' minutos' : Math.round(hace / 60) + ' horas') : '',
        <><Listos P={Q} abre={abre} setAbre={setAbre} alLanzar={alLanzar} numeros={numeros} />
          <p className="db-tx lz-act">La lista se arma sola cada media hora. <button type="button" className="btn borde2 chico" disabled={ocup} onClick={() => hacer({ op: 'actualizar' }, 'Pedida: la lista nueva llega en unos 3 minutos.')}>Actualizarla</button></p></>)}
      {sec('la-agenda', 'LO QUE SALE HOY Y MAÑANA', 'hora del este', <Agenda P={P} hacer={hacer} ocup={ocup} tomar={tomar} />)}
      {reciente ? null : como}
      {P.nivel === 'owner' ? sec('la-quien', 'QUIÉN PUEDE LANZAR', 'sólo tú lo cambias',
        <div className="lz-quien"><p className="db-tx">{P.admins ? <>Tú y los admins del Dashboard. Nadie más ve esta parte.</> : <>Sólo tú. Los admins no ven esta parte.</>}</p>
          <DosToques className="btn borde2 chico" disabled={ocup} confirmar={P.admins ? 'Toca otra vez: sólo tú' : 'Toca otra vez: también los admins'}
            onClick={() => hacer({ op: 'admins', si: !P.admins }, P.admins ? 'Listo: ahora sólo tú puedes lanzar.' : 'Listo: los admins también pueden lanzar.')}>{P.admins ? 'Quitarles el permiso a los admins' : 'Dejar que los admins lancen'}</DosToques></div>) : null}
    </>
  );
}
