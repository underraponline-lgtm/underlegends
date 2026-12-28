// 🏟️ AJUSTES, SERVIDORES: lo que es de todos y no de uno (la mitad de abajo de `servidores()` del artifact y `EXTRA.sv`). Quién quiere entrar,
// el consejo, el multiplicador de la semana, los organizadores, dónde está el bot y lo que prueban los Tier 1.
import { useEffect, useState } from 'react';
import { hace } from '../../dashboard.jsx';
import { limpio, siglaDe } from '../../liga.js';
import { diaET } from '../../piezas.jsx';
import { F, Nada, aBarra, conSv, corto, guardaAj, juntas, pv, tierDe, todosSv } from './dash_ajustes_nucleo.jsx';
import { Bt, Caja, Cargando, Ini, Lo, Sel, cls, mil, pide, pl, porque, useDosToques } from './dash_nucleo.jsx';

/** «Entrar»: la invitación se pide al tocar. La pestaña se abre antes, o el navegador la frena */
export function Entrar({ D, g, n }) {
  const [u, setU] = useState(''), [oc, setOc] = useState(false);
  const ir = async () => {
    setOc(true);
    const w = window.open('', '_blank'); if (w) w.opener = null;
    const j = await pide('dueno-invita', { g }), ok = j.ok && /^https:\/\/discord\.gg\/[A-Za-z0-9-]+$/.test(j.url || '');
    setOc(false);
    if (ok) { setU(j.url); if (w) w.location.href = j.url; } else { if (w) w.close(); D.di({ mal: true, t: j.status === 401 || j.status === 403 || j.error === 'red' ? porque(j) : 'No pude conseguir la invitación a ' + n + '. Prueba de nuevo.' }); }
  };
  return u ? <a className="sf-b f" href={u} target="_blank" rel="noopener noreferrer">Abrir</a> : <Bt k="f" disabled={oc} aria-label={'Entrar a ' + n} onClick={ir}>{oc ? 'Buscando' : 'Entrar'}</Bt>;
}

const PLANT = { completa: 'Pidió la liga completa', basico: 'Pidió lo básico', leer: 'Pidió que sólo se lea' };
const VACIO = { sv: '', n: '', g: '', t: '3', tag: '' };
export function QuierenEntrar({ D }) {
  const { aj, d } = D, T = d.tiers || {}, dec = aj.setup_suma || {}, L = d.setup || [], [seg, dos] = useDosToques(), ya = new Set((T.servidores || []).map((x) => x.sv)), pend = Object.entries(aj.altas || {}).filter(([sv]) => !ya.has(sv));
  const [f, setF] = useState(VACIO), [ab, setAb] = useState(false), [mal, setMal] = useState(''), set = (k) => (e) => setF(Object.assign({}, f, { [k]: e.target.value })), oc = D.ocup === 'setup_suma';
  const decide = (x, si) => guardaAj(D, 'setup ' + x.g, 'setup_suma', (y) => Object.assign({}, y || {}, { [x.g]: { si, t: Date.now() } }), limpio(x.nombre || x.sigla) + (si ? ' suma a la Temporada, como Tier 3, desde la próxima revisión.' : ' todavía no suma. Lo puedes cambiar cuando quieras.'));
  const sumar = async (e) => {
    e.preventDefault();
    const sv = f.sv.trim().toUpperCase(), n = f.n.trim(), g = f.g.trim();
    if (!/^[A-Z]{2,6}$/.test(sv)) { setMal('La sigla va de 2 a 6 letras, sin números ni espacios.'); return; }
    if (ya.has(sv)) { setMal(sv + ' ya está en la Liga.'); return; }
    if (!n) { setMal('Falta el nombre.'); return; }
    if (!/^[0-9]{15,22}$/.test(g)) { setMal('El número del servidor sale con clic derecho en el servidor, «Copiar ID del servidor».'); return; }
    setMal('');
    const x = { n, g, t: Number(f.t), c: Date.now() }; if (f.tag.trim()) x.tag = f.tag.trim().toUpperCase();
    if (await guardaAj(D, 'altas', 'altas', (y) => Object.assign({}, y || {}, { [sv]: x }), sv + ' entra en la próxima revisión, como Tier ' + f.t + '.')) { setF(VACIO); setAb(false); }
  };
  const llena = (x) => { setAb(true); setF(Object.assign({}, f, { g: String(x.g), n: String(x.n || '').normalize('NFKD').replace(/[^\p{L}\p{N} .&'-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60), sv: x.antes || f.sv })); };
  const toque = (k, tx, clase, fn, off) => <Bt k={cls(clase, seg === k && 'm')} disabled={off} onClick={() => dos(k, fn)}>{seg === k ? '¿Seguro?' : tx}</Bt>;
  return (
    <Caja t="Quieren entrar">
      <ul className="sf-fs">{L.map((x) => {
        const q = dec[x.g], si = !!(q && q.si), no = !!(q && !q.si), k = 'setup ' + x.g, bot = x.admin ? 'El bot es administrador' : (x.faltan || []).length ? 'Al bot le falta ' + x.faltan.join(', ').toLowerCase() : 'El bot tiene lo que necesita';
        return (
          <li key={x.g}><div><b>{limpio(x.nombre || x.sigla)}</b><span>{si ? <em>Ya suma puntos</em> : no ? <em className="no">Todavía no suma</em> : 'Puso el bot ' + hace(x.t)}. {x.miembros ? pl(x.miembros, 'persona', 'personas') + '. ' : ''}{PLANT[x.pl] ? PLANT[x.pl] + '. ' : ''}{bot}{x.fuera ? '. Estaba fuera de la Liga: no entra solo' : ''}</span></div>
            {x.fuera ? <Bt k="f" onClick={() => llena({ g: x.g, n: x.nombre, antes: x.sigla })}>Agregarlo</Bt> : <>
              {no ? null : si ? toque(k + 'n', 'Todavía no', 'f', () => decide(x, false), oc) : <Bt k="f" disabled={oc} onClick={() => decide(x, false)}>Todavía no</Bt>}
              {si ? null : toque(k, 'Aceptar', 'v', () => decide(x, true), oc)}</>}</li>
        );
      })}
      {pend.map(([sv, x]) => <li key={sv}><div><b>{x.n}</b><span>{sv}, Tier {x.t}. Entra en la próxima revisión</span></div>{toque('al' + sv, 'Sacar', 'f', () => guardaAj(D, 'altas', 'altas', conSv(sv, undefined), sv + ' ya no se suma.'), D.ocup === 'altas')}</li>)}
      {!L.length && !pend.length ? <li><div><span>Nadie está esperando.</span></div></li> : null}</ul>
      {(T.sin_liga || []).length ? <><h4>El bot ya está ahí y todavía no suman</h4><div className="sf-op">{T.sin_liga.map((x) => <button key={x.g} type="button" onClick={() => llena(x)}>{limpio(x.n) || x.g}{x.antes ? <small>Era {siglaDe(x.antes)}</small> : x.m ? <small>{mil(x.m)}</small> : null}</button>)}</div></> : null}
      {ab ? <form onSubmit={sumar}><div className="sf-fo dos"><input value={f.sv} maxLength={6} placeholder="Sigla" aria-label="Sigla" onChange={set('sv')} /><input value={f.n} maxLength={60} placeholder="Nombre" aria-label="Nombre" onChange={set('n')} /><input value={f.g} inputMode="numeric" placeholder="Número del servidor" aria-label="Número del servidor" onChange={set('g')} /><input value={f.tag} maxLength={24} placeholder="Etiqueta, si tiene" aria-label="Etiqueta" onChange={set('tag')} /></div>
        <div className="sf-fo"><select value={f.t} aria-label="Tier" onChange={set('t')}>{[1, 2, 3, 4].map((t) => <option key={t} value={t}>Tier {t}</option>)}</select><button type="submit" className="sf-b v" disabled={D.ocup === 'altas'}>Agregar</button></div><p className="sf-es" role={mal ? 'alert' : undefined}>{mal || 'Entra con lo que da su tier. El bot tiene que estar adentro para leer sus anuncios.'}</p></form>
        : <div className="sf-bs"><Bt k="w" onClick={() => setAb(true)}>Agregar un servidor</Bt></div>}
    </Caja>
  );
}

const CONS = { aprobada: 'Aprobada', no_paso: 'No pasó', vetada: 'Vetada' };
export function Consejo({ D }) {
  const [j, setJ] = useState(null), [seg, dos] = useDosToques(), [ab, setAb] = useState(false), [f, setF] = useState({ titulo: '', texto: '' }), [oc, setOc] = useState(false);
  useEffect(() => { let vivo = true; pide('dueno/consejo', { accion: 'ver' }).then((x) => { if (vivo) setJ(x); }); return () => { vivo = false; }; }, []);
  const hacer = async (x, listo) => { setOc(true); const r = await pide('dueno/consejo', x); setOc(false); if (r.ok) { setJ(r); D.di({ t: listo }); } else D.di({ mal: true, t: r.error === 'fuera_de_plazo' ? 'Ya pasaron las 48 horas para vetarla.' : porque(r) }); return r.ok; };
  const falta = (t) => { const h = Math.max(1, Math.ceil((t - Date.now()) / 36e5)); return h <= 48 ? 'Quedan ' + h + ' h' : 'Quedan ' + Math.ceil(h / 24) + ' días'; };
  const propone = async (e) => { e.preventDefault(); if (f.titulo.trim() && await hacer({ accion: 'crear', titulo: f.titulo.trim(), texto: f.texto.trim() }, 'Propuesta: les llega a los dueños en su bandeja.')) { setF({ titulo: '', texto: '' }); setAb(false); } };
  const toque = (k, tx, fn) => <Bt k={cls('f', seg === k && 'm')} disabled={oc} onClick={() => dos(k, fn)}>{seg === k ? '¿Seguro?' : tx}</Bt>;
  return (
    <Caja t="El consejo de servidores"><p>Lo que votan los dueños. Puedes vetar durante 48 horas.</p>
      {!j ? <Cargando /> : !j.ok ? <p>No pude leer el consejo. Prueba en un rato.</p> : <>
        {(j.lista || []).length ? <ul className="sf-fs">{j.lista.map((c) => <li key={c.id}><div><b>{c.titulo}</b>{c.texto ? <span>{c.texto}</span> : null}<span>{c.estado === 'abierta' ? null : c.estado === 'veto' ? <><em className="fu">Ganó</em>. </> : <><em className={c.estado === 'aprobada' ? undefined : 'no'}>{CONS[c.estado] || c.estado}</em>. </>}{c.si} a favor, {c.no} en contra{c.abs ? ', ' + pl(c.abs, 'abstención', 'abstenciones') : ''}{c.estado === 'abierta' ? '. Votaron ' + c.votaron + ' de ' + c.total + '. ' + falta(c.cierra) : c.estado === 'veto' ? '. ' + falta(c.veto_hasta) + ' para vetarla' : ''}</span></div>
          {c.estado === 'veto' ? toque('v' + c.id, 'Vetar', () => hacer({ accion: 'vetar', id: c.id }, 'Vetada.')) : null}{toque('b' + c.id, 'Borrar', () => hacer({ accion: 'borrar', id: c.id }, 'Borrada.'))}</li>)}</ul> : <Nada>Todavía no hay nada propuesto.</Nada>}
        {ab ? <form onSubmit={propone}><label className="sf-in2"><span>La propuesta, en una línea</span><input value={f.titulo} maxLength={120} onChange={(e) => setF(Object.assign({}, f, { titulo: e.target.value }))} /></label><label className="sf-in2"><span>El detalle, si hace falta</span><input value={f.texto} maxLength={1200} onChange={(e) => setF(Object.assign({}, f, { texto: e.target.value }))} /></label>
          <p>{(j.votan || []).length ? 'Votan ' + juntas(j.votan.map(siglaDe)) + ': uno' : 'Uno'} por servidor, durante 7 días.</p><div className="sf-bs"><button type="submit" className="sf-b v" disabled={oc || !f.titulo.trim()}>Proponer</button><Bt k="f" onClick={() => setAb(false)}>Cancelar</Bt></div></form>
          : <div className="sf-bs"><Bt k="f" onClick={() => setAb(true)}>Proponer algo</Bt></div>}</>}
    </Caja>
  );
}

const SOR = { sorteo: 'Por sorteo', mano: 'A mano' };
export function ParaTodos({ D }) {
  const m = D.liga.multTodo || {}, a = D.aj.multiplicadores, man = !!(a && a.semana === m.id), v = man ? 'mano' : 'sorteo';
  if (!m.id) return null;
  return (
    <Caja t="Para todos los servidores"><ul className="sf-aj"><F D={D} k="sor" t="Multiplicador de la semana" d={man ? 'Esta semana lo pusiste tú, servidor por servidor' : 'Lo sortea ULAYA cada lunes'}><Sel t="Multiplicador de la semana" v={pv(D, 'sor', v)} ocup={D.ocup === 'multiplicadores'} op={Object.entries(SOR)}
      pon={(n) => aBarra(D, { k: 'sor', t: 'Multiplicador de la semana', de: SOR[v], a: SOR[n], raw: n, cual: 'multiplicadores', f: n === 'sorteo' ? null : (y) => ({ semana: m.id, sv: Object.assign({}, m.sv || {}, y && y.semana === m.id ? y.sv : {}) }),
        d: n === 'sorteo' ? 'Se pierde lo que pusiste a mano y vuelve lo que salió el lunes.' : 'Empieza con lo que salió el lunes y lo cambias en cada servidor.', listo: n === 'sorteo' ? 'Vuelve el sorteo en la próxima revisión.' : 'Esta semana va a mano.' })} /></F></ul></Caja>
  );
}

export function Organizadores({ D }) {
  const o = D.d.organizadores || {}, [mas, setMas] = useState(false), L = (o.org || []).filter((x) => x.batallas).slice().sort((a, b) => b.batallas - a.batallas), sinP = (o.sv || []).filter((x) => x.sin_permiso);
  const de10 = (x) => Math.round((10 * x.contestadas) / x.batallas), O = L.slice(0, mas ? 40 : 4).sort((a, b) => b.contestadas / b.batallas - a.contestadas / a.batallas);
  return (
    <Caja t="Los organizadores y el bot"><p>De cada 10 preguntas que les hace, cuántas contestan.</p>
      {O.length ? <ul className="sf-br q">{O.map((x) => <li key={x.n + x.sv}><span>{limpio(x.n)}, {siglaDe(x.sv)}</span><b>{de10(x)} de 10</b><i style={{ '--w': de10(x) / 10 }} /></li>)}</ul> : <Nada>El bot todavía no les preguntó nada.</Nada>}
      <p>{sinP.length ? 'En ' + juntas(sinP.map((x) => siglaDe(x.sv))) + ' el bot no puede escribir en el canal de llaves: darle ese permiso es lo que más ayuda. ' : ''}Lo que nadie marca en 48 horas cuenta como «Nadie siguió».</p>
      {L.length > 4 ? <Bt k="f" aria-expanded={mas} onClick={() => setMas(!mas)}>{mas ? 'Ver menos' : 'Ver los ' + L.length}</Bt> : null}</Caja>
  );
}

const plano = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function DondeBot({ D }) {
  const T = D.d.tiers || {}, G = T.guilds || [], [todo, setTodo] = useState(false), [q, setQ] = useState('');
  if (!G.length) return <Caja t="Dónde está el bot"><p>La lista llega con la próxima revisión.</p></Caja>;
  const fuera = G.filter((x) => !x.sv), sin = (T.servidores || []).filter((x) => x.bot === false), L = (todo ? G.slice().sort((a, b) => (b.m || 0) - (a.m || 0)) : fuera).filter((x) => !q || plano([x.n, x.g, x.sv, x.sv && siglaDe(x.sv), x.ids].join(' ')).includes(plano(q)));
  const que = (x) => (x.sv ? siglaDe(x.sv) + ', Tier ' + (tierDe(D, x.sv) || 'sin elegir') : x.ids ? 'No está en la Liga: sólo sirve para leer cuentas (' + x.ids + ')' : x.antes ? 'Ya no está en la Liga. Era ' + siglaDe(x.antes) : 'No está en la Liga');
  return (
    <Caja t="Dónde está el bot"><p>En {pl(G.length, 'servidor', 'servidores')}: {mil(G.length - fuera.length)} de la Liga y {mil(fuera.length)} que {fuera.length === 1 ? 'no lo es' : 'no lo son'}.{sin.length ? ' No está en ' + juntas(sin.map((x) => siglaDe(x.sv))) + '.' : ''}</p>
      {todo ? <div className="sf-fo aj-uno"><input type="search" value={q} placeholder="Busca un servidor" aria-label="Busca un servidor donde está el bot" onChange={(e) => setQ(e.target.value)} /></div> : null}
      {L.length ? <ul className={cls('sf-fs', todo && 'aj-l')}>{L.slice(0, todo ? 100 : 3).map((x) => <li key={x.g}>{x.sv ? <Lo sv={x.sv} z={40} /> : <Ini n={limpio(x.n)} z={40} />}<div><b>{limpio(x.n) || x.g}</b><span>{que(x)}{x.m ? '. ' + pl(x.m, 'persona', 'personas') : ''}</span></div><Entrar D={D} g={x.g} n={limpio(x.n) || x.g} /></li>)}</ul> : <Nada>{q ? 'Ninguno con ese nombre.' : 'Todos son de la Liga.'}</Nada>}
      <div className="sf-bs"><Bt k="f" aria-expanded={todo} onClick={() => { setTodo(!todo); setQ(''); }}>{todo ? 'Ver menos' : 'Ver los ' + G.length}</Bt></div></Caja>
  );
}

const PLAZO = [['7', 'Una semana'], ['14', 'Dos semanas'], ['30', 'Un mes'], ['dia', 'Hasta un día']];
export function Probando({ D }) {
  const xs = D.aj.lo_nuevo_t1 || [], [t, setT] = useState(''), [pz, setPz] = useState('7'), [dia, setDia] = useState(''), [seg, dos] = useDosToques(), hoy = diaET(), hasta = pz === 'dia' ? dia : new Date(Date.parse(hoy + 'T12:00:00Z') + Number(pz) * 864e5).toISOString().slice(0, 10), oc = D.ocup === 'lo_nuevo_t1';
  const unos = juntas(todosSv(D).filter((s) => tierDe(D, s) === 1).map(siglaDe)) || 'los Tier 1';
  const pon = async (e) => { e.preventDefault(); if (!t.trim() || !hasta) return; if (await guardaAj(D, 't1', 'lo_nuevo_t1', (y) => (y || []).concat({ texto: t.trim(), hasta }), 'Sale en el panel de los Tier 1 hasta el ' + corto(hasta) + '.')) { setT(''); setPz('7'); setDia(''); } };
  return (
    <Caja t="Lo que están probando los Tier 1">
      {xs.length ? <ul className="sf-fs">{xs.map((x, i) => <li key={x.texto + x.hasta}><div><b>{x.texto}</b><span>{x.hasta < hoy ? 'Terminó el ' + corto(x.hasta) : 'Lo ven ' + unos + ' en su panel hasta el ' + corto(x.hasta)}</span></div><Bt k={cls('f', seg === 't' + i && 'm')} disabled={oc} onClick={() => dos('t' + i, () => guardaAj(D, 't1', 'lo_nuevo_t1', (y) => (y || []).filter((z) => z.texto !== x.texto || z.hasta !== x.hasta), 'Sacado del panel de los Tier 1.'))}>{seg === 't' + i ? '¿Seguro?' : 'Sacar'}</Bt></li>)}</ul> : <Nada>Nada en prueba ahora.</Nada>}
      {xs.length >= 6 ? <p className="sf-es">Son 6, el máximo. Saca una para sumar otra.</p> : <form className="sf-fo tres" onSubmit={pon}><input value={t} maxLength={240} placeholder="Qué van a probar" aria-label="Qué van a probar" onChange={(e) => setT(e.target.value)} /><select value={pz} aria-label="Hasta cuándo" onChange={(e) => setPz(e.target.value)}>{PLAZO.map(([k, x]) => <option key={k} value={k}>{x}</option>)}</select><button type="submit" className="sf-b w" disabled={!t.trim() || !hasta || oc}>Agregar</button></form>}
      {pz === 'dia' ? <label className="sf-in2"><span>Hasta qué día</span><input type="date" min={hoy} value={dia} onChange={(e) => setDia(e.target.value)} /></label> : null}
    </Caja>
  );
}
