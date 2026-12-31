// 📻 LA RADIO, en «A mano» (28/12/2026): qué suena en cada canal, pasar a la siguiente, apagarla, y quitar o devolver una canción. El dibujo es
// `radioD()` del artifact; las órdenes son las de `mando()` de bot/radio.js, que contesta sólo al dueño.
//
// 📤 Un archivo va derecho a R2 y suena enseguida. Un enlace espera en la cola: el Worker no baja música, lo hace el programa de la computadora.
// ⚠️ «La música de la Lista» y «Separar lo que no tiene letra» las hace ese programa cuando se corre: los interruptores le dicen si las hace.
// ⚠️ Decir que sí a una canción mandada NO la pone en la radio: el audio lo sube `bot/radio.py --lista`. El sí le avisa a la persona que ya
// suena, así que se toca después de subirla, y por eso el botón dice «Ya suena».
import { guardeAlgo } from '../../al_dia.js';
import { useEffect, useState } from 'react';
import { limpio, norm } from '../../liga.js';
import { Bt, Caja, Cargando, Sel, Sw, Tab, pide, porque, useDosToques } from './dash_nucleo.jsx';
import { Buscador } from './dash_gente_piezas.jsx';

const NOM = { canciones: 'Temas', beats: 'Beats', rimas: 'Rimas' };
const min = (s) => Math.floor(Math.max(0, s) / 60) + ':' + String(Math.floor(Math.max(0, s)) % 60).padStart(2, '0');
const de = (x, c) => (c === 'rimas' ? limpio(x[2]) : 'De ' + limpio(x[2]));
async function mando(cuerpo) {
  try {
    const r = await fetch('/api/radio/mando', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) });
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.ok && cuerpo.accion && cuerpo.accion !== 'ver') guardeAlgo();
    return r.ok && j.ok ? j : { ok: false, status: r.status, error: j.error || String(r.status) };
  } catch (e) { return { ok: false, status: 0, error: 'red' }; }
}

/** Cuánto dura un archivo, según el navegador. `0`: no lo puede leer, así que tampoco sonaría */
const duraDe = (f) => new Promise((ya) => {
  const a = new Audio(), u = URL.createObjectURL(f), fin = (n) => { URL.revokeObjectURL(u); ya(Number.isFinite(n) ? n : 0); };
  a.preload = 'metadata'; a.onloadedmetadata = () => fin(a.duration); a.onerror = () => fin(0); a.src = u;
});
const PORQUE = { formato: 'Ese archivo no es MP3, WAV ni M4A.', peso: 'Pesa más de 25 MB. Prueba con el MP3.', no_esta: 'Esa ya no está en la radio.' };

/** Sumar una a mano: un archivo suena ya; un enlace queda esperando */
function Sumar({ D, hacer, d }) {
  const dir = ((D.d.roles || {}).dir || []).filter((x) => x[2]), [que, setQue] = useState('a'), [f, setF] = useState(null), [url, setUrl] = useState(''), [quien, setQuien] = useState(''), [t, setT] = useState(''), [c, setC] = useState(''), [va, setVa] = useState(false);
  const p = dir.find((x) => x[2] === quien), falta = !quien ? 'Elige de quién es' : !t.trim() ? 'Falta el nombre' : que === 'a' ? (f ? '' : 'Falta el archivo') : /^https:\/\/\S{4,}$/.test(url.trim()) ? '' : 'Falta el enlace';
  const elige = async (x) => { if (!x) return; const s = await duraDe(x); if (s < 5 || s > 1200) { D.di({ mal: true, t: s ? 'Tiene que durar entre 5 segundos y 20 minutos.' : 'El navegador no puede leer ese archivo.' }); return; } if (x.size > 25 * 1048576) { D.di({ mal: true, t: PORQUE.peso }); return; } setF({ x, s }); };
  const manda = async () => {
    const canal = c || 'canciones', q = limpio(p[1]), nada = () => { setF(null); setUrl(''); setT(''); setQuien(''); setC(''); };
    if (que === 'e') { if (await hacer({ accion: 'encolar', u: url.trim(), t: t.trim(), q, canal: c }, 'En la cola. Suena cuando el programa de la computadora la suba.')) nada(); return; }
    setVa(true);
    const r = await fetch('/api/radio/subir?canal=' + canal, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': f.x.type || 'audio/mpeg' }, body: f.x }).then((y) => y.json(), () => ({ error: 'red' }));
    const ok = r.ok && await hacer({ accion: 'sumar', id: r.id, canal, t: t.trim(), q, s: f.s, duda: c ? 0 : 1 }, 'Listo. Suena en ' + NOM[canal] + (c ? '.' : ', y abajo te pregunta si es ahí.'));
    setVa(false);
    if (ok) nada(); else if (!r.ok) D.di({ mal: true, t: PORQUE[r.error] || porque(r) });
  };
  return (
    <section className="sf-c w sf-dm rz-m"><h3 className="gr">Sumar a mano</h3>
      <fieldset><legend>Qué tienes</legend><div className="sf-op">{[['a', 'El archivo'], ['e', 'Un enlace']].map(([k, n]) => <button key={k} type="button" aria-pressed={que === k} onClick={() => setQue(k)}>{n}</button>)}</div>
        {que === 'a' ? <label className="rz-f" data-hay={f ? '1' : undefined}><input type="file" className="ocu" accept="audio/mpeg,audio/wav,audio/mp4,audio/x-m4a,.mp3,.wav,.m4a" onChange={(e) => { elige(e.target.files[0]); e.target.value = ''; }} /><b>{f ? f.x.name : 'Elegir el archivo'}</b><span>{f ? min(f.s) + ', listo para subir. Toca para cambiarlo' : 'Suena entera. MP3, WAV o M4A'}</span></label>
          : <><label className="sf-in2"><span>El enlace</span><input type="url" value={url} placeholder="https://" inputMode="url" onChange={(e) => setUrl(e.target.value)} /></label><p className="sf-es">Con un enlace no suena en el momento: la sube entera el programa de la computadora.</p></>}</fieldset>
      <fieldset><legend>De quién es</legend><Buscador dir={dir} liga={D.liga} v={quien} pon={setQuien} /></fieldset>
      <label className="sf-in2"><span>Cómo se llama</span><input type="text" value={t} maxLength={80} onChange={(e) => setT(e.target.value)} /></label>
      <fieldset><legend>Dónde suena</legend><div className="sf-op rz-c">{[['', 'Que decida ULAYA'], ...Object.entries(NOM)].map(([k, n]) => <button key={k} type="button" aria-pressed={c === k} onClick={() => setC(k)}>{n}</button>)}</div></fieldset>
      {d.cola.length ? <ul className="sf-fs rz-d rz-q">{d.cola.map((x) => <li key={x.i}><div><b>{x.t}</b><span>De {x.q}. Espera a la computadora</span></div><div className="rz-b"><a className="sf-b f" href={x.u} target="_blank" rel="noopener noreferrer">Oírla</a><Bt k="f" onClick={() => hacer({ accion: 'desencolar', id: x.i }, 'Sacada de la cola.')}>Quitar</Bt></div></li>)}</ul> : null}
      <Bt k="v g" disabled={!!falta || va} onClick={manda}>{va ? 'Subiendo' : falta || 'Ponerla en la radio'}</Bt></section>
  );
}
function Solas({ d, hacer }) {
  const [seg, dos] = useDosToques();
  return (
    <Caja t="Sin que hagas nada"><ul className="sf-aj">
      {[['lista', 'La música de la Lista entra sola', 'Lo que sube cada quien, cuando se corre el programa de tu computadora'], ['separa', 'Separar lo que no tiene letra', 'Con letra va a Temas. Sin letra, a Beats']].map(([k, n, s]) => <li key={k}><div><b>{n}</b><span>{s}</span></div><Sw on={d[k] !== false} t={n} pon={(v) => hacer({ accion: 'solas', k, va: typeof v === 'boolean' ? v : d[k] === false }, 'Listo. Vale desde la próxima vez que se corra.')} /></li>)}
      <li><div><b>Seguidas de la misma persona</b><span>Para que no suene siempre alguien</span></div><Sel v={String(d.seguidas || 1)} op={[['1', '1'], ['2', '2'], ['3', '3']]} t="Seguidas de la misma persona" pon={(v) => hacer({ accion: 'seguidas', n: Number(v) }, 'Listo. Cambia para todos en un minuto.')} /></li>
      <li><div><b>La radio</b><span>{d.on ? 'Suena para todos los verificados' : 'Está apagada para todos'}</span></div>{d.on ? <Bt k={seg === 'on' ? 'f m' : 'f'} onClick={() => dos('on', () => hacer({ accion: 'apagar' }, 'Apagada para todos.'))}>{seg === 'on' ? '¿Seguro?' : 'Apagarla'}</Bt> : <Bt k="v" onClick={() => hacer({ accion: 'prender' }, 'Prendida: ya suena en la página.')}>Prenderla</Bt>}</li></ul></Caja>
  );
}
const DUDA = { canciones: 'Va a Temas', beats: 'Va a Beats', rimas: 'Va a Rimas', no: 'No suena' };
function Dudas({ d, hacer, ocup }) {
  const n = d.duda.filter((x) => !x[3]).length;
  return (
    <Caja t="ULAYA no está segura">{d.duda.length ? <><p>{n ? 'No encontró letra en ' + (n === 1 ? 'esta. ¿Dónde va?' : 'estas ' + n + '. ¿Dónde van?') : 'Ya contestaste todas.'}</p>
      <ul className="sf-fs rz-d">{d.duda.map(([i, t, q, v]) => <li key={i}><div><b>{t}</b><span>{v ? <em>{DUDA[v]}</em> : 'De ' + limpio(q)}</span></div><div className="rz-b">{(v ? [['', 'Deshacer']] : [['canciones', 'Temas'], ['beats', 'Beats'], ['no', 'Quitar']]).map(([k, x]) => <Bt key={k} k="f" disabled={ocup} onClick={() => hacer({ accion: 'duda', id: i, va: k }, k ? DUDA[k] + '.' : 'Deshecho.')}>{x}</Bt>)}</div></li>)}</ul></> : <p>Nada por ahora.</p>}</Caja>
  );
}

/** Qué suena en este segundo, contando desde lo que dijo el servidor */
function ahoraDe(c, t0) {
  const l = c.l, tot = l.reduce((a, x) => a + x[3], 0);
  if (!c.ahora || !tot) return null;
  let r = (c.ahora.va + (Date.now() - t0) / 1000) % tot, k = c.ahora.n;
  while (r >= l[k][3]) { r -= l[k][3]; k = (k + 1) % l.length; }
  return { x: l[k], r: l[k][3] - r, n: l[(k + 1) % l.length] };
}
function Suena({ d, t0, hacer, ocup }) {
  const [, tic] = useState(0), [seg, dos] = useDosToques();
  useEffect(() => { const t = setInterval(() => tic((n) => n + 1), 1000); return () => clearInterval(t); }, []);
  return (
    <section className="sf-c w rz-v"><h3 className="gr">{d.on ? 'Suena ahora' : 'La radio está apagada'}</h3>
      <p>{d.on ? 'Lo oyen todos a la vez. Si pasas a la siguiente, cambia para todos.' : 'Nadie la ve en la página. Las listas siguen aquí.'}</p>
      <ul>{d.canales.map((c) => {
        const a = ahoraDe(c, t0);
        return (
          <li key={c.c}><h4>{NOM[c.c] || c.c}</h4>{a ? <><b>{a.x[1]}</b><span>{de(a.x, c.c)}. Le quedan <i>{min(a.r)}</i></span><span>Después, {a.n[1]}</span>
            <Bt k={seg === c.c ? 'f m' : 'f'} disabled={ocup} onClick={() => dos(c.c, () => hacer({ accion: 'pasar', canal: c.c }, 'Cambió para todos.'))}>{seg === c.c ? '¿Seguro? Cambia para todos' : 'Pasar a la siguiente'}</Bt></> : <span>Aquí no queda nada.</span>}</li>
        );
      })}</ul>
    </section>
  );
}
function Mandadas({ D, d, hacer }) {
  const [seg, dos] = useDosToques(), [ocup, setOcup] = useState(false), [xs2, setXs2] = useState([]), xs = (D.d.pedidos || []).filter((p) => p.tipo === 'cancion' && p.estado === '');
  const di = async (p, si) => {
    setOcup(true);
    const j = await pide('dueno-pedido', { id: p.id, si });
    setOcup(false);
    if (!j.ok) { D.di({ mal: true, t: j.error === 'ya' ? 'Ya estaba contestada.' : porque(j) }); return; }
    if (j.pedidos) D.cambiarD({ pedidos: j.pedidos });
    D.di({ t: si ? 'Listo. Le llegó el aviso de que ya suena.' : 'Listo. Le llegó el aviso de que esta vez no entró.' });
  };
  return (
    <Caja t="Las que te mandan">{xs.length ? <><p>«Que suene» la pone en la cola. Cuando ya esté arriba, toca «Ya suena» y le llega el aviso.</p>
      <ul className="sf-fs rz-d">{xs.map((p) => { const url = (p.prueba || {}).url || '', q = p.k ? D.liga.nombreDe(p.k, '') : ''; const nom = String(p.texto || '').split('\n')[0].replace(/^Tema:\s*/i, '') || 'Sin nombre', enCola = !d || !/^https:/.test(url) || (d.cola || []).some((y) => y.u === url) || xs2.includes(p.id); return (
        <li key={p.id}><div><b>{String(p.texto || '').split('\n')[0].replace(/^Tema:\s*/i, '') || 'Sin nombre'}</b><span>{q ? 'De ' + q : 'Sin perfil en la Liga'}{String(p.texto || '').split('\n').slice(1).filter(Boolean).map((t) => '. ' + t).join('')}</span></div>
          <div className="rz-b dm-3">{/^https:/.test(url) ? <a className="sf-b f" href={url} target="_blank" rel="noopener noreferrer">Oírla</a> : null}{enCola ? <Bt k={seg === 's' + p.id ? 'f m' : 'f'} disabled={ocup} onClick={() => dos('s' + p.id, () => di(p, true))}>{seg === 's' + p.id ? '¿Seguro?' : 'Ya suena'}</Bt> : <Bt k="f" disabled={ocup} onClick={async () => { if (await hacer({ accion: 'encolar', u: url, t: nom, q: limpio(q) || 'Alguien de la Liga' }, 'En la cola. Suena cuando el programa de la computadora la suba.')) setXs2(xs2.concat([p.id])); }}>Que suene</Bt>}<Bt k={seg === 'n' + p.id ? 'f m' : 'f'} disabled={ocup} onClick={() => dos('n' + p.id, () => di(p, false))}>{seg === 'n' + p.id ? '¿Seguro?' : 'No'}</Bt></div></li>
      ); })}</ul></> : <p>Nada por oír. Lo que manden con «Suma la tuya», en la radio, llega aquí antes de sonar.</p>}</Caja>
  );
}

export default function Radio({ D }) {
  const [st, setSt] = useState(null), [mal, setMal] = useState(''), [ocup, setOcup] = useState(false), [canal, setCanal] = useState('canciones'), [b, setB] = useState(''), [n, setN] = useState(8);
  const trae = () => { setMal(''); mando({ accion: 'estado' }).then((j) => { if (j.ok) setSt({ d: j, t0: Date.now() }); else setMal(porque(j)); }); };
  useEffect(trae, []);
  const hacer = async (c, t) => {
    setOcup(true);
    const j = await mando(c);
    setOcup(false);
    if (!j.ok) { D.di({ mal: true, t: PORQUE[j.error] || porque(j) }); return false; }
    setSt({ d: j, t0: Date.now() }); D.di({ t });
    return true;
  };
  if (!st) return <>{mal ? <Caja t="La radio"><p role="alert">{mal}</p><Bt k="v" onClick={trae}>Probar de nuevo</Bt></Caja> : <Cargando />}<Mandadas D={D} /></>;
  const t0 = st.t0, d = Object.assign({ cola: [], duda: [], seguidas: 1 }, st.d), q = norm(b).trim();
  // las quitadas van al final de su canal, tachadas, con «Que vuelva»
  const todas = d.canales.flatMap((c) => c.l.map((x) => ({ x, c: c.c }))).concat((d.fuera || []).map((f) => ({ x: f, c: f[3], no: 1 })));
  const L = todas.filter((y) => (q ? norm(y.x[1] + ' ' + y.x[2]).includes(q) : y.c === canal));
  return (
    <>
      <Suena d={d} t0={t0} hacer={hacer} ocup={ocup} />
      <div className="sf-g2 a"><Sumar D={D} hacer={hacer} d={d} />
        <div className="sf-gc"><Solas d={d} hacer={hacer} /><Mandadas D={D} d={d} hacer={hacer} /><Dudas d={d} hacer={hacer} ocup={ocup} /></div></div>
      <section className="sf-c rz-l"><h3 className="gr">Todo lo que suena</h3>
        <div className="sf-bu"><input type="search" value={b} placeholder="Busca una canción o a alguien" aria-label="Busca una canción o a alguien" onChange={(e) => { setB(e.target.value); setN(8); }} />
          <Tab et="Canales" on={q ? '' : canal} va={(k) => { setCanal(k); setB(''); setN(8); }} L={d.canales.map((c) => [c.c, NOM[c.c] || c.c, c.l.length])} /></div>
        <ul className="sf-fs">{L.slice(0, n).map(({ x, c, no }) => (
          <li key={x[0]} className={no ? 'no' : undefined}><div><b>{x[1]}</b><span>{no ? <em>Ya no suena</em> : de(x, c) + ', ' + min(x[3])}{q ? ' en ' + NOM[c] : ''}</span></div>
            {no || x[4] === 'g' ? null : <select value={c} disabled={ocup} aria-label={'Dónde suena ' + x[1]} onChange={(e) => hacer({ accion: 'mover', id: x[0], va: e.target.value }, 'Ahora suena en ' + NOM[e.target.value] + '.')}>{Object.entries(NOM).map(([k, y]) => <option key={k} value={k}>{y}</option>)}</select>}
            <Bt k="f" disabled={ocup} aria-label={(no ? 'Que vuelva: ' : 'Quitar: ') + x[1]} onClick={() => hacer({ accion: no ? 'volver' : 'quitar', id: x[0] }, no ? 'Vuelve a sonar.' : 'Ya no suena.')}>{no ? 'Que vuelva' : 'Quitar'}</Bt></li>
        ))}{L.length ? null : <li><div><span>{q ? 'Nada con ese nombre.' : 'Aquí no queda nada.'}</span></div></li>}</ul>
        {L.length > n ? <Bt k="f" onClick={() => setN(n + 12)}>Ver {Math.min(12, L.length - n)} más</Bt> : null}</section>
    </>
  );
}
