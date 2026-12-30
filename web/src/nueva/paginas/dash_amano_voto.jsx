// 🗳️ LAS VOTACIONES DE LOS VIDEOS, en «A mano» (28/12/2026). El dibujo es `votar()` del artifact; lo que hace, `dash_voto.jsx` del Dashboard de
// hoy, con las mismas órdenes de `/api/voto/dueno`. La página donde se vota y las reglas (en ciego, sin votarse) no cambian.
//
// La votación de la gente, pegar una lista y los premios del mes están en dash_amano_voto_gente.jsx.
import { guardeAlgo } from '../../al_dia.js';
import { useEffect, useState } from 'react';
import { limpio } from '../../liga.js';
import { Bt, Caja, Cargando, cls, pl, useDosToques } from './dash_nucleo.jsx';
import { Gente, Pegar, Premios } from './dash_amano_voto_gente.jsx';
import { AMano0, copia, diaDicho, horaCorta } from './dash_gente_piezas.jsx';

async function voto(cuerpo) {
  let r, j;
  try {
    r = await fetch('/api/voto/dueno', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) });
    j = await r.json().catch(() => ({}));
  } catch (e) { throw new Error('No hay conexión. Prueba de nuevo.'); }
  if (j.error === 'cambiaron') return j;
  if (r.ok && !['lista', 'resultado'].includes(cuerpo.op)) guardeAlgo();
  if (!r.ok || j.error) throw new Error(MAL[j.error] || (r.status === 401 ? 'Tu sesión se cerró. Entra de nuevo.' : r.status === 404 ? 'El servidor todavía no se actualizó.' : 'No se pudo: ' + (j.error || r.status) + '.'));
  return j;
}
const MAL = { vacia: 'Las rimas llegaron mal del programa.', formato: 'Las rimas llegaron mal del programa.', nombre: 'Escribe quién las mandó.', pocas: 'Hacen falta al menos tres notas.', pocas_rimas: 'Hacen falta al menos dos rimas.', ya_voto: 'Esa persona ya votó en la página: valen las de ahí.' };
const linkDe = (v) => location.origin + (window.urlLG ? window.urlLG('#/votar/' + v) : '/#/votar/' + v);
const coma = (x) => (x == null ? '' : x.toLocaleString('es', { minimumFractionDigits: 1, maximumFractionDigits: 1 }));
const dicho = (t) => diaDicho(t) + ' a las ' + horaCorta(t);
const DIAS = [[1, 'mañana'], [2, 'en 2 días'], [3, 'en 3 días'], [5, 'en 5 días'], [7, 'en una semana']];
const Dias = ({ v, pon, t = 'Cierra' }) => <label className="sf-inl"><span>{t}</span><select value={v} onChange={(e) => pon(Number(e.target.value))}>{DIAS.map(([n, x]) => <option key={n} value={n}>{x}</option>)}</select></label>;
const Op = ({ t, L, v, pon, ocup }) => <fieldset className="sf-fs2"><legend>{t}</legend><div className="sf-op">{L.map(([k, x]) => <button key={x} type="button" disabled={ocup} aria-pressed={v === k} onClick={() => pon(k)}>{x}</button>)}</div></fieldset>;

/** Las notas que alguien mandó por mensaje: se pegan, se mira cómo se leyeron y recién ahí se cargan */
function Notas({ x, alUsar, cerrar, di }) {
  const [f, setF] = useState({ nombre: '', sabe: null, texto: '', alreves: false }), [p, setP] = useState(null), [msg, setMsg] = useState(''), [ocup, setOcup] = useState(false);
  const pon = (y) => { setF(Object.assign({}, f, y)); setP(null); setMsg(''); };
  const manda = async (guardar, y) => {
    setOcup(true); setMsg('');
    try {
      const j = await voto(Object.assign({ op: 'a_mano', v: x.v, guardar }, f, y));
      if (guardar) { alUsar(j); di({ t: 'Listo, entraron ' + pl(j.guardadas, 'nota', 'notas') + ' de ' + j.nombre + '.' }); cerrar(); return; }
      setP(j);
    } catch (e) { setMsg(e.message); }
    setOcup(false);
  };
  const falta = f.nombre.trim().length < 2 ? 'Escribe quién las mandó' : f.sabe === null ? 'Di si sabe de rap' : !f.texto.trim() ? 'Pega sus notas' : '';
  return (
    <section className="sf-c sf-dm dv-no"><h3 className="gr">Notas de alguien, a mano</h3><p>Para {x.nombre}. Antes de guardar ves cómo se leyeron.</p>
      <label className="sf-in2 dm-ar"><span>Quién las mandó</span><input type="text" value={f.nombre} maxLength={40} autoComplete="off" onChange={(e) => pon({ nombre: e.target.value })} /></label>
      <Op t="¿Sabe de rap?" L={[[true, 'Sí, sabe'], [false, 'No sabe']]} v={f.sabe} pon={(k) => setF(Object.assign({}, f, { sabe: k }))} />
      <label className="sf-in2"><span>Sus notas, una por renglón. El número es el que se ve en el video</span><textarea className="sf-tx" rows={6} value={f.texto} placeholder={'1. 8\n2. 9\n3. 7,5\n4. no la pondría'} onChange={(e) => pon({ texto: e.target.value })} /></label>
      {p ? <><h4>Así se leyeron: {pl(p.n, 'nota', 'notas')}</h4>
        {p.pelada ? <Op t="Mandó sólo los números. ¿En qué orden?" ocup={ocup} L={[[false, 'Del 1 para abajo'], [true, 'Como salen en el video, el 1 al final']]} v={f.alreves} pon={(k) => { setF(Object.assign({}, f, { alreves: k })); manda(false, { alreves: k }); }} /> : null}
        <ol className="sf-hl dv-le">{p.filas.map((y) => <li key={y.num}><b>{y.num}</b><span>{limpio(y.quien)}. {y.suya ? 'Es suya, no cuenta' : y.nota == null ? 'Sin nota' : y.nota === 0 ? 'No la pondría' : y.nota.toLocaleString('es')}</span></li>)}</ol>
        {p.sobra.length ? <p>Esto no se entendió: {p.sobra.map((y) => '«' + y + '»').join(', ')}</p> : null}</> : null}
      <div className="sf-bs"><Bt k={p ? 'v' : 'w'} disabled={ocup || !!falta || (p && !p.n)} onClick={() => manda(!!p)}>{ocup ? 'Leyendo' : falta || (p ? (p.n ? 'Guardar ' + pl(p.n, 'nota', 'notas') : 'Ninguna nota para guardar') : 'Ver cómo se leen')}</Bt><Bt k="f" onClick={cerrar}>Cerrar</Bt></div>
      {msg ? <p className="sf-es" role="alert">{msg}</p> : null}</section>
  );
}

function Resultado({ v, alUsar, alVer, D }) {
  const [r, setR] = useState(null), [va, setVa] = useState({}), [msg, setMsg] = useState(''), [ocup, setOcup] = useState(false), [por, setPor] = useState(''), [ab, setAb] = useState(''), [seg, dos] = useDosToques();
  const trae = async (ver) => { try { const j = await voto({ op: 'resultado', v, ver }); setR(j); setVa(Object.fromEntries((j.filas || []).map((x) => [x.id, x.va]))); if (ver) alVer(); } catch (e) { setMsg(e.message); } };
  useEffect(() => { trae(false); }, [v]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!r) return <p role="status">{msg || 'Cargando'}</p>;
  if (r.ciego) return <><p><b>Todavía no votaste.</b> Si lo ves ahora, ya no vas a poder votar.</p><div className="sf-bs"><Bt k="n" onClick={() => D.ir('votar/' + v)}>Votar primero</Bt><Bt k={seg === 'v' ? 'f m' : 'f'} onClick={() => dos('v', () => trae(true))}>{seg === 'v' ? '¿Verlo sin votar?' : 'Verlo igual'}</Bt></div></>;
  const filas = por ? r.filas.slice().sort((a, b) => (a[por] ? a[por].puesto : 999) - (b[por] ? b[por].puesto : 999)) : r.filas, orden = filas.filter((x) => va[x.id]).map((x) => x.id), dosG = r.saben > 0 && r.no_saben > 0;
  const grupo = (g) => (g ? coma(g.nota) + ', puesto ' + g.puesto : 'sin votos');
  const usar = async () => {
    setOcup(true);
    try { const j = await voto({ op: 'usar', v, orden }); D.di({ t: 'Listo, el video usa ' + (orden.length === 1 ? 'esta rima' : 'estas ' + orden.length + ' en este orden') + '. No se publicó nada' + (j.tenia_ok ? ', y como ya tenía tu OK, hay que dárselo de nuevo.' : '.') }); alUsar(j); } catch (e) { D.di({ mal: true, t: e.message }); }
    setOcup(false);
  };
  return (
    <><p>{r.votaron === 1 ? 'Votó 1 persona' : 'Votaron ' + r.votaron + ' personas'}. Cada nota está ajustada a cómo puntúa cada uno. Quita las que no quieras en el video.</p>
      {dosG ? <Op t="Ordenar por" v={por} pon={setPor} L={[['', 'Todos, ' + r.votaron], ['sab', 'Los que saben, ' + r.saben], ['nos', 'Los que no, ' + r.no_saben]]} /> : null}
      <ol className="sf-hl dv-re">{filas.map((x, i) => { const n = por ? (x[por] ? x[por].nota : null) : x.nota; return (
        <li key={x.id} className={va[x.id] ? undefined : 'no'}><b>{n == null ? '–' : coma(n)}</b><div><button type="button" className="dv-q" aria-expanded={ab === x.id} onClick={() => setAb(ab === x.id ? '' : x.id)}>{i + 1}. {limpio(x.quien)}, {limpio(x.ev)}</button>
          <span>{x.n === 1 ? '1 voto' : x.n + ' votos'}{por ? (x.nota == null ? '' : '. ' + coma(x.nota) + ' entre todos') : x.nota == null ? '' : '. ' + coma(x.cruda) + ' sin ajustar'}{x.no ? '. ' + (x.no === 1 ? '1 no la pondría' : x.no + ' no la pondrían') : ''}{x.dividida ? '. No se ponen de acuerdo' : ''}{dosG ? '. Los que saben: ' + grupo(x.sab) + '. Los que no: ' + grupo(x.nos) : ''}</span>
          {ab === x.id ? <p className="dv-lt">{x.letra || 'Sin la letra.'}</p> : null}
          <label className="sf-ck"><input type="checkbox" checked={!!va[x.id]} onChange={(e) => setVa(Object.assign({}, va, { [x.id]: e.target.checked }))} />En el video</label></div></li>); })}</ol>
      <Bt k="v" disabled={ocup || !orden.length} onClick={usar}>{ocup ? 'Guardando' : orden.length ? 'Usar este orden en el video, ' + orden.length : 'No dejaste ninguna'}</Bt></>
  );
}

function Una({ sola, x, D, hacer, ocup, alUsar, notas }) {
  const [ver, setVer] = useState(false), [cop, setCop] = useState(''), [vez, setVez] = useState(0), [dias, setDias] = useState(0), [seg, dos] = useDosToques(), tras = () => setVez((n) => n + 1), k = x.v;
  return (
    <section className="sf-c w dv-u"><h3 className="gr">{x.nombre}</h3><p>{pl(x.n, 'rima', 'rimas')}. {x.cerrada ? 'Cerró ' + dicho(x.cierra) + '. Ya no entran más notas.' : 'Vota el equipo y cierra ' + dicho(x.cierra) + '.'}{x.usado ? ' El video ya usa su orden.' : ''}</p>
      <h4>Quién va por dónde</h4>{x.votantes.length ? <ul className="sf-br q">{x.votantes.map((y, i) => (
        <li key={y.q || i}><span>{limpio(y.n)}</span><b>{y.mano ? 'A mano' : y.envio ? 'Envió' : y.hechas + ' de ' + y.de}</b><i style={{ '--w': y.envio ? 1 : y.hechas / Math.max(1, y.de) }} />
          <label className="sf-ck"><input type="checkbox" checked={!!y.sabe} disabled={ocup} onChange={(e) => hacer({ op: 'votante', v: k, q: y.q, sabe: e.target.checked }).then(tras)} />Sabe de rap</label>
          {y.mano ? <Bt k={cls('f dv-qu', seg === y.q && 'm')} disabled={ocup} onClick={() => dos(y.q, () => hacer({ op: 'votante', v: k, q: y.q, quitar: true }, 'Quitadas las notas de ' + limpio(y.n) + '.').then(tras))}>{seg === y.q ? '¿Seguro? Borra sus notas' : 'Quitar sus notas'}</Bt> : null}</li>))}</ul> : <p>Todavía no votó nadie.</p>}
      <div className="sf-bs">{x.cerrada ? null : <Bt k="n" onClick={() => copia(linkDe(k)).then(setCop)}>{cop === 'si' ? 'Copiado' : 'Copiar el enlace'}</Bt>}{!x.cerrada && !x.listo ? <Bt k="f" onClick={() => D.ir('votar/' + k)}>Votar yo</Bt> : null}
        <Bt k="f" aria-expanded={ver} onClick={() => setVer(!ver)}>{ver ? 'Ocultar el resultado' : 'Ver el resultado'}</Bt></div>
      {cop === 'mano' ? <AMano0 t={linkDe(k)} et="El enlace, para copiar a mano" /> : null}
      {ver ? <Resultado key={vez} v={k} D={D} alUsar={alUsar} alVer={() => voto({ op: 'lista' }).then(alUsar).catch(() => { /* queda como estaba */ })} /> : null}
      <p className="sf-es">Si ves el resultado antes de votar, tu voto ya no cuenta.</p>
      {x.nueva ? <p><b>Hay rimas nuevas para esta votación.</b> Para traerlas, cambia cuándo cierra.</p> : null}
      <div className="sf-bs dv-ci"><label className="sf-inl"><span>{x.cerrada ? 'Abrirla de nuevo' : 'Cierra'}</span><select value={dias} onChange={(e) => setDias(Number(e.target.value))}><option value={0}>{x.cerrada ? 'elige hasta cuándo' : diaDicho(x.cierra)}</option>{DIAS.map(([n, t]) => <option key={n} value={n}>{t}</option>)}</select></label>
        {dias ? <Bt k="v" disabled={ocup} onClick={() => hacer({ op: 'abrir', v: k, dias }, x.cerrada ? 'Abierta otra vez.' : 'Listo, cambió cuándo cierra.').then(() => setDias(0))}>{x.cerrada ? 'Abrirla' : 'Guardar'}</Bt> : null}
        {x.cerrada ? null : <Bt k={seg === 'cer' ? 'f m' : 'f'} disabled={ocup} onClick={() => dos('cer', () => hacer({ op: 'cerrar', v: k }, 'Cerrada. Ya no entran más notas.'))}>{seg === 'cer' ? '¿Seguro?' : 'Cerrarla ya'}</Bt>}{x.cerrada || !x.votantes.length ? null : <Bt k={seg === 'cero' ? 'f m' : 'f'} disabled={ocup} onClick={() => dos('cero', () => hacer({ op: 'cero', v: k }, 'Empezó de cero. Todos votan otra vez.').then(tras))}>{seg === 'cero' ? '¿Seguro? Borra todas las notas' : 'Empezar de cero'}</Bt>}{sola ? null : <Bt k="f" onClick={() => notas(x)}>Notas de alguien, a mano</Bt>}</div></section>
  );
}
function Nueva({ x, hacer, ocup }) {
  const [d, setD] = useState(3);
  return <li><div><b>Listas para votar: {x.nombre}</b><span>{pl(x.n, 'rima', 'rimas')} que ya encontró el programa</span></div><div className="dv-ab"><Dias v={d} pon={setD} /><Bt k="w" disabled={ocup} onClick={() => hacer({ op: 'abrir', v: x.v, dias: d }, 'Abierta. Copia el enlace y compártelo.')}>Abrir la votación</Bt></div></li>;
}

export default function Votaciones({ D }) {
  const [d, setD] = useState(null), [mal, setMal] = useState(''), [ocup, setOcup] = useState(false), [cambio, setCambio] = useState(null), [notas, setNotas] = useState(null), [crear, setCrear] = useState(false), [seg, dos] = useDosToques();
  const trae = () => { setMal(''); voto({ op: 'lista' }).then(setD).catch((e) => setMal(e.message)); };
  useEffect(trae, []);
  const hacer = async (c, t) => {
    setOcup(true); setCambio(null);
    try { const j = await voto(c); if (j.error === 'cambiaron') setCambio(Object.assign({ votos: j.votos }, c)); else { setD(j); if (t) D.di({ t }); } } catch (e) { D.di({ mal: true, t: e.message }); }
    setOcup(false);
  };
  if (!d) return mal ? <Caja t="Las votaciones"><p role="alert">{mal}</p><Bt k="v" onClick={trae}>Probar de nuevo</Bt></Caja> : <Cargando />;
  return (
    <>
      {cambio ? <section className="sf-c w dv-cam" role="alert"><h3 className="gr">Las rimas cambiaron</h3><p>Ya hay {pl(cambio.votos, 'nota puesta', 'notas puestas')}. Si la abres con las nuevas, esas notas se borran y todos votan otra vez.</p>
        <div className="sf-bs"><Bt k={seg === 'cero' ? 'f m' : 'f'} disabled={ocup} onClick={() => dos('cero', () => hacer({ op: 'abrir', v: cambio.v, dias: cambio.dias, denuevo: true }, 'Empezó de cero, con las rimas nuevas.'))}>{seg === 'cero' ? '¿Seguro? Se borran ' + pl(cambio.votos, 'nota', 'notas') : 'Empezar de cero'}</Bt><Bt k="n" onClick={() => setCambio(null)}>Dejarla como está</Bt></div></section> : null}
      {notas ? <Notas key={notas.v} x={notas} di={D.di} alUsar={setD} cerrar={() => setNotas(null)} /> : null}
      <div className="sf-g2">{d.votaciones.length ? <Una key={d.votaciones[0].v} sola x={d.votaciones[0]} D={D} hacer={hacer} ocup={ocup} alUsar={setD} notas={setNotas} /> : <section className="sf-c w"><h3 className="gr">Las rimas</h3><p>No hay ninguna votación de rimas. Cuando el programa junte las de un video, salen abajo para abrirla.</p></section>}
        <Gente key={(d.gente || {}).id} D={D} g={d.gente} tras={trae} crear={crear} setCrear={setCrear} /></div>
      <div className="sf-g2"><Caja t="Cargar rimas">{d.sin_abrir.length ? <ul className="sf-fs dv-nu">{d.sin_abrir.map((x) => <Nueva key={x.v} x={x} hacer={hacer} ocup={ocup} />)}</ul> : null}{d.mal ? <p>No se pudo leer si hay rimas nuevas. Prueba en un rato.</p> : null}<Pegar voto={voto} hacer={hacer} ocup={ocup}>{d.votaciones.length ? <Bt k="f" onClick={() => setNotas(d.votaciones[0])}>Notas de alguien, a mano</Bt> : null}</Pegar></Caja>
        <Premios D={D} alCrear={() => { setCrear(true); setTimeout(() => { const n = document.getElementById('inicio-nuevo'); const e = n && n.shadowRoot && n.shadowRoot.getElementById('dvge'); if (e) e.scrollIntoView({ block: 'center' }); }, 60); }} /></div>
      {d.votaciones.length > 1 ? <div className="sf-g2">{d.votaciones.slice(1).map((x) => <Una key={x.v} x={x} D={D} hacer={hacer} ocup={ocup} alUsar={setD} notas={setNotas} />)}</div> : null}
    </>
  );
}
