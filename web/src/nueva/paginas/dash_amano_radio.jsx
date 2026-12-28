// 📻 LA RADIO, en «A mano» (28/12/2026): qué suena en cada canal, pasar a la siguiente, apagarla, y quitar o devolver una canción. El dibujo es
// `radioD()` del artifact; las órdenes son las de `mando()` de bot/radio.js, que contesta sólo al dueño.
//
// ⚠️ NO SE DIBUJA «Sumar a mano», «Sin que hagas nada», «ULAYA no está segura» ni cambiar una canción de canal: el servidor no lo hace.
// ⚠️ Decir que sí a una canción mandada NO la pone en la radio: el audio lo sube `bot/radio.py --lista`. El sí le avisa a la persona que ya
// suena, así que se toca después de subirla, y por eso el botón dice «Ya suena».
import { useEffect, useState } from 'react';
import { limpio, norm } from '../../liga.js';
import { Bt, Caja, Cargando, Tab, pide, porque, useDosToques } from './dash_nucleo.jsx';

const NOM = { canciones: 'Temas', beats: 'Beats', rimas: 'Rimas' };
const min = (s) => Math.floor(Math.max(0, s) / 60) + ':' + String(Math.floor(Math.max(0, s)) % 60).padStart(2, '0');
const de = (x, c) => (c === 'rimas' ? limpio(x[2]) : 'De ' + limpio(x[2]));
async function mando(cuerpo) {
  try {
    const r = await fetch('/api/radio/mando', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) });
    const j = await r.json().catch(() => ({}));
    return r.ok && j.ok ? j : { ok: false, status: r.status, error: j.error || String(r.status) };
  } catch (e) { return { ok: false, status: 0, error: 'red' }; }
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
      <div className="sf-bs"><Bt k={seg === 'on' ? 'l m' : d.on ? 'l' : 'v'} disabled={ocup} onClick={() => dos('on', () => hacer({ accion: d.on ? 'apagar' : 'prender' }, d.on ? 'Apagada para todos.' : 'Prendida: ya suena en la página.'))}>{seg === 'on' ? (d.on ? '¿Seguro? Se apaga para todos' : '¿Seguro? Suena para todos') : d.on ? 'Apagar la radio' : 'Prender la radio'}</Bt></div>
    </section>
  );
}
function Mandadas({ D }) {
  const [seg, dos] = useDosToques(), [ocup, setOcup] = useState(false), xs = (D.d.pedidos || []).filter((p) => p.tipo === 'cancion' && p.estado === '');
  const di = async (p, si) => {
    setOcup(true);
    const j = await pide('dueno-pedido', { id: p.id, si });
    setOcup(false);
    if (!j.ok) { D.di({ mal: true, t: j.error === 'ya' ? 'Ya estaba contestada.' : porque(j) }); return; }
    if (j.pedidos) D.cambiarD({ pedidos: j.pedidos });
    D.di({ t: si ? 'Listo. Le llegó el aviso de que ya suena.' : 'Listo. Le llegó el aviso de que esta vez no entró.' });
  };
  return (
    <Caja t="Las que te mandan">{xs.length ? <><p>Primero se sube a la radio desde la computadora. Cuando ya suene, tócalo aquí y le llega el aviso.</p>
      <ul className="sf-fs rz-d">{xs.map((p) => { const url = (p.prueba || {}).url || '', q = p.k ? D.liga.nombreDe(p.k, '') : ''; return (
        <li key={p.id}><div><b>{String(p.texto || '').split('\n')[0].replace(/^Tema:\s*/i, '') || 'Sin nombre'}</b><span>{q ? 'De ' + q : 'Sin perfil en la Liga'}{String(p.texto || '').split('\n').slice(1).filter(Boolean).map((t) => '. ' + t).join('')}</span></div>
          <div className="rz-b dm-3">{/^https:/.test(url) ? <a className="sf-b f" href={url} target="_blank" rel="noopener noreferrer">Oírla</a> : null}<Bt k={seg === 's' + p.id ? 'f m' : 'f'} disabled={ocup} onClick={() => dos('s' + p.id, () => di(p, true))}>{seg === 's' + p.id ? '¿Seguro?' : 'Ya suena'}</Bt><Bt k={seg === 'n' + p.id ? 'f m' : 'f'} disabled={ocup} onClick={() => dos('n' + p.id, () => di(p, false))}>{seg === 'n' + p.id ? '¿Seguro?' : 'No'}</Bt></div></li>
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
    if (!j.ok) { D.di({ mal: true, t: porque(j) }); return; }
    setSt({ d: j, t0: Date.now() }); D.di({ t });
  };
  if (!st) return <>{mal ? <Caja t="La radio"><p role="alert">{mal}</p><Bt k="v" onClick={trae}>Probar de nuevo</Bt></Caja> : <Cargando />}<Mandadas D={D} /></>;
  const { d, t0 } = st, q = norm(b).trim();
  // las quitadas van al final de su canal, tachadas, con «Que vuelva»
  const todas = d.canales.flatMap((c) => c.l.map((x) => ({ x, c: c.c }))).concat((d.fuera || []).map((f) => ({ x: f, c: f[3], no: 1 })));
  const L = todas.filter((y) => (q ? norm(y.x[1] + ' ' + y.x[2]).includes(q) : y.c === canal));
  return (
    <>
      <Suena d={d} t0={t0} hacer={hacer} ocup={ocup} />
      <Mandadas D={D} />
      <section className="sf-c rz-l"><h3 className="gr">Todo lo que suena</h3>
        <div className="sf-bu"><input type="search" value={b} placeholder="Busca una canción o a alguien" aria-label="Busca una canción o a alguien" onChange={(e) => { setB(e.target.value); setN(8); }} />
          <Tab et="Canales" on={q ? '' : canal} va={(k) => { setCanal(k); setB(''); setN(8); }} L={d.canales.map((c) => [c.c, NOM[c.c] || c.c, c.l.length])} /></div>
        <ul className="sf-fs">{L.slice(0, n).map(({ x, c, no }) => (
          <li key={x[0]} className={no ? 'no' : undefined}><div><b>{x[1]}</b><span>{no ? <em>Ya no suena</em> : de(x, c) + ', ' + min(x[3])}{q ? ' en ' + NOM[c] : ''}</span></div>
            <Bt k="f" disabled={ocup} aria-label={(no ? 'Que vuelva: ' : 'Quitar: ') + x[1]} onClick={() => hacer({ accion: no ? 'volver' : 'quitar', id: x[0] }, no ? 'Vuelve a sonar.' : 'Ya no suena.')}>{no ? 'Que vuelva' : 'Quitar'}</Bt></li>
        ))}{L.length ? null : <li><div><span>{q ? 'Nada con ese nombre.' : 'Aquí no queda nada.'}</span></div></li>}</ul>
        {L.length > n ? <Bt k="f" onClick={() => setN(n + 12)}>Ver {Math.min(12, L.length - n)} más</Bt> : null}</section>
    </>
  );
}
