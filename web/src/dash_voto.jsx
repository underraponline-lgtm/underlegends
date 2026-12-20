// 🗳️ LA VOTACIÓN DE LOS VIDEOS, en el Dashboard (19/12/2026). Dlx: «que ranqueen las mejores rimas, para que no sólo sea mi
// opinión, sino la de ellos también». Acá se abre, se copia el link, se ve quién va por dónde, y con el resultado se deja el
// orden para el video. La página donde se vota es votar.jsx; las reglas (en ciego, sin autovoto) viven en bot/voto_rimas.js.
import { useEffect, useState } from 'react';
import { hora } from './liga.js';
import { DosToques } from './piezas.jsx';

const W = window;
async function pedirVoto(cuerpo) {
  const r = await fetch('/api/voto/dueno', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) });
  const j = await r.json().catch(() => ({}));
  if (j.error === 'cambiaron') return j;
  if (!r.ok || j.error) throw new Error(r.status === 401 ? 'la sesión venció, entra de nuevo' : r.status === 404 ? 'el bot todavía no se actualizó' : j.error === 'vacia' || j.error === 'formato' ? 'las candidatas llegaron mal del motor' : j.error || String(r.status));
  return j;
}
export const linkVoto = (v) => location.origin + (W.urlLG ? W.urlLG('#/votar/' + v) : '/#/votar/' + v);
const cuando = (ms) => { const f = new Date(ms); return f.toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' }) + ' a las ' + hora(f); };
const coma = (x) => (x == null ? '' : x.toLocaleString('es', { minimumFractionDigits: 1, maximumFractionDigits: 1 }));
const DIAS = [1, 2, 3, 5, 7];
const MANO = { nombre: 'Escribe quién las mandó.', pocas: 'Hacen falta al menos tres notas.', ya_voto: 'Esa persona ya votó en la página: valen las de ahí.' };

/** ✍️ Las notas que alguien mandó por mensaje: se pegan, se mira cómo se leyeron y recién ahí se cargan */
function AMano({ v, alUsar, cerrar }) {
  const [f, setF] = useState({ nombre: '', sabe: null, texto: '', alreves: false });
  const [p, setP] = useState(null);
  const [msg, setMsg] = useState('');
  const [ocup, setOcup] = useState(false);
  const pon = (x) => { setF(Object.assign({}, f, x)); setP(null); setMsg(''); };
  const mandar = async (guardar, y) => {
    setOcup(true); setMsg('');
    try {
      const j = await pedirVoto(Object.assign({ op: 'a_mano', v, guardar }, f, y));
      if (guardar) { alUsar(j); cerrar('Cargadas las ' + j.guardadas + ' notas de ' + j.nombre + '.'); return; }
      setP(j);
    } catch (e) { setMsg(MANO[e.message] || 'No se pudo: ' + e.message + '.'); }
    setOcup(false);
  };
  const falta = f.nombre.trim().length < 2 ? MANO.nombre : f.sabe === null ? 'Di si sabe de rap.' : !f.texto.trim() ? 'Pega sus notas.' : '';
  return (
    <div className="dv-mano">
      <label className="db-campo"><span>Quién las mandó</span>
        <input type="text" className="db-sel" value={f.nombre} maxLength={40} placeholder="Su nombre" autoComplete="off" onChange={(e) => pon({ nombre: e.target.value })} /></label>
      <div className="dv-abrir"><span id={'dv-s-' + v}>¿Sabe de rap?</span>
        <div className="db-opc" role="group" aria-labelledby={'dv-s-' + v}>{[[true, 'Sí, sabe'], [false, 'No sabe']].map(([k, t]) => (
          <button key={t} type="button" className={f.sabe === k ? 'on' : ''} aria-pressed={f.sabe === k} onClick={() => setF(Object.assign({}, f, { sabe: k }))}>{t}</button>))}</div></div>
      <label className="db-campo"><span>Sus notas, pegadas como las mandó<small>el número es el que se ve en el video</small></span>
        <textarea className="db-sel" rows={6} value={f.texto} placeholder={'1. 8\n2. 9\n3. 7,5\n4. no la pondría'} onChange={(e) => pon({ texto: e.target.value })} /></label>
      {p ? <div className="dv-leido">
        <p className="db-tx"><b>Así las leí: {p.n} {p.n === 1 ? 'nota' : 'notas'}.</b> Revísalas antes de cargarlas.</p>
        {p.pelada ? <div className="dv-abrir"><span id={'dv-o-' + v}>Mandó sólo los números. ¿En qué orden?</span>
          <div className="db-opc" role="group" aria-labelledby={'dv-o-' + v}>{[[false, 'Del 1 para abajo'], [true, 'Como salen en el video, el 1 al final']].map(([k, t]) => (
            <button key={t} type="button" className={f.alreves === k ? 'on' : ''} aria-pressed={f.alreves === k} disabled={ocup} onClick={() => { setF(Object.assign({}, f, { alreves: k })); mandar(false, { alreves: k }); }}>{t}</button>))}</div></div> : null}
        <ol>{p.filas.map((x) => <li key={x.num} className={x.nota == null || x.suya ? 'no' : ''}><span>{x.num}</span><span>{x.quien}</span><b>{x.suya ? 'es suya' : x.nota == null ? 'sin nota' : x.nota === 0 ? 'no la pondría' : x.nota.toLocaleString('es')}</b></li>)}</ol>
        {p.sobra.length ? <p className="fr-ojo">No entendí: {p.sobra.map((x) => '«' + x + '»').join(', ')}</p> : null}
      </div> : null}
      {msg ? <p className="fr-ojo" role="alert">{msg}</p> : null}
      <div className="fr-btns">
        {p ? <button type="button" className="btn verde chico" disabled={ocup || !!falta || !p.n} onClick={() => mandar(true)}>Cargar las {p.n}</button>
          : <button type="button" className="btn verde chico" disabled={ocup || !!falta} onClick={() => mandar(false)}>Ver cómo se leen</button>}
        <button type="button" className="btn borde2 chico" onClick={() => cerrar('')}>Cancelar</button>
        {falta ? <small className="db-tx">{falta}</small> : null}
      </div>
    </div>
  );
}

function Abrir({ v, txt, hacer, ocup }) {
  const [dias, setDias] = useState(3);
  return (
    <div className="dv-abrir">
      <span id={'dv-d-' + v}>Cierra en</span>
      <div className="db-opc" role="group" aria-labelledby={'dv-d-' + v}>{DIAS.map((n) => (
        <button key={n} type="button" className={dias === n ? 'on' : ''} aria-pressed={dias === n} onClick={() => setDias(n)}>{n === 1 ? '1 día' : n + ' días'}</button>))}</div>
      <button type="button" className="btn verde chico" disabled={ocup} onClick={() => hacer({ op: 'abrir', v, dias })}>{txt}</button>
    </div>
  );
}

function Resultado({ v, alUsar, alVer }) {
  const [r, setR] = useState(null);
  const [va, setVa] = useState({});
  const [msg, setMsg] = useState('');
  const [ocup, setOcup] = useState(false);
  const [abierta, setAbierta] = useState('');
  const [por, setPor] = useState('');
  const traer = async (ver) => {
    try { const j = await pedirVoto({ op: 'resultado', v, ver }); setR(j); setVa(Object.fromEntries((j.filas || []).map((x) => [x.id, x.va]))); if (ver) alVer(); } catch (e) { setMsg('No pude leerlo: ' + e.message + '.'); }
  };
  useEffect(() => { traer(false); }, [v]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!r) return <p className="db-tx" role="status">{msg || 'Cargando…'}</p>;
  if (r.ciego) {
    return (
      <div className="dv-ciego"><p className="db-tx"><b>Todavía no enviaste tu voto.</b> Para que el tuyo también sea en ciego, vota primero. Si lo ves ahora, ya no vas a poder votar.</p>
        <span className="fr-btns"><a className="btn verde chico" href={'#/votar/' + v}>Votar primero</a>
          <DosToques className="btn borde2 chico" confirmar="¿Verlo sin votar?" onClick={() => traer(true)}>Ver el resultado igual</DosToques></span></div>
    );
  }
  // 🎓 el mismo resultado, ordenado por todos, por los que saben de rap o por los que no
  const filas = por ? r.filas.slice().sort((a, b) => (a[por] ? a[por].puesto : 999) - (b[por] ? b[por].puesto : 999)) : r.filas;
  const orden = filas.filter((x) => va[x.id]).map((x) => x.id), dos = r.saben > 0 && r.no_saben > 0;
  const usar = async () => {
    setOcup(true); setMsg('');
    try {
      const j = await pedirVoto({ op: 'usar', v, orden });
      setMsg('Listo: el video queda con ' + (orden.length === 1 ? 'esta rima' : 'estas ' + orden.length + ' en este orden') + '. No se publicó nada'
        + (j.tenia_ok ? ', y como ya tenía tu OK, hay que volver a dárselo.' : '.'));
      alUsar(j);
    } catch (e) { setMsg('No se pudo: ' + e.message + '.'); }
    setOcup(false);
  };
  return (
    <div className="dv-res">
      <p className="db-tx">{r.votaron === 1 ? 'Votó 1 persona' : 'Votaron ' + r.votaron + ' personas'}. La nota está ajustada por votante: cada uno cuenta según cómo puntúa, así el que le pone 10 a todo no pesa más que el exigente.
        Desmarca las que no quieras en el video.</p>
      {dos ? <div className="dv-abrir"><span id={'dv-g-' + v}>Ordenar por</span>
        <div className="db-opc" role="group" aria-labelledby={'dv-g-' + v}>{[['', 'Todos (' + r.votaron + ')'], ['sab', 'Los que saben (' + r.saben + ')'], ['nos', 'Los que no saben (' + r.no_saben + ')']].map(([k, t]) => (
          <button key={t} type="button" className={por === k ? 'on' : ''} aria-pressed={por === k} onClick={() => setPor(k)}>{t}</button>))}</div></div> : null}
      <ol className="dv-l">{filas.map((x, i) => (
        <li key={x.id} className={va[x.id] ? '' : 'no'}>
          <label className="dv-va"><input type="checkbox" checked={!!va[x.id]} aria-label={'Usar la de ' + x.quien} onChange={(e) => setVa(Object.assign({}, va, { [x.id]: e.target.checked }))} /></label>
          <b className="dv-pos">{i + 1}</b>
          <button type="button" className="dv-q" aria-expanded={abierta === x.id} onClick={() => setAbierta(abierta === x.id ? '' : x.id)}><b>{x.quien}</b><small>{x.ev}</small></button>
          <span className="dv-nota">{por ? (x[por] ? <><b>{coma(x[por].nota)}</b><small>{coma(x.nota)} entre todos</small></> : <small>sin votos</small>)
            : x.nota == null ? <small>sin votos</small> : <><b>{coma(x.nota)}</b><small>{coma(x.cruda)} sin ajustar</small></>}</span>
          <span className="dv-chips">
            <span>{x.n === 1 ? '1 voto' : x.n + ' votos'}</span>
            {x.no ? <span className="mal">{x.no === 1 ? '1 no la pondría' : x.no + ' no la pondrían'}</span> : null}
            {dos ? <span>Los que saben: <b>{x.sab ? coma(x.sab.nota) + ' (puesto ' + x.sab.puesto + ')' : 'sin votos'}</b></span> : null}
            {dos ? <span>Los que no: <b>{x.nos ? coma(x.nos.nota) + ' (puesto ' + x.nos.puesto + ')' : 'sin votos'}</b></span> : null}
            {x.dividida ? <span className="ojo">No se ponen de acuerdo</span> : null}
          </span>
          {abierta === x.id ? <p className="dv-letra">{x.letra}</p> : null}
        </li>
      ))}</ol>
      <div className="fr-btns"><button type="button" className="btn verde chico" disabled={ocup || !orden.length} onClick={usar}>{ocup ? 'Guardando…' : 'Usar este orden (' + orden.length + ')'}</button></div>
      {msg ? <p className="db-ok" role="status">{msg}</p> : <small className="db-tx">Sólo deja el orden para cuando se arme el video. No publica nada.</small>}
    </div>
  );
}

function Una({ x, hacer, ocup, alUsar }) {
  const [ver, setVer] = useState(false);
  const [mas, setMas] = useState(false);
  const [copio, setCopio] = useState('');
  const [mano, setMano] = useState(false);
  const [dijo, setDijo] = useState('');
  const [vez, setVez] = useState(0);
  const link = linkVoto(x.v);
  const copiar = async () => {
    try { await navigator.clipboard.writeText(link); setCopio('Copiado: pégalo donde quieras.'); } catch (e) { setCopio('Cópialo a mano: ' + link); }
  };
  const enviaron = x.votantes.filter((y) => y.envio).length;
  return (
    <li className="dv-una">
      <div className="dv-cab"><b>{x.nombre}</b><span className={'db-chip ' + (x.cerrada ? '' : 'ok')}>{x.cerrada ? 'Cerrada' : 'Abierta'}</span></div>
      <p className="db-tx">{x.n} rimas · {x.cerrada ? 'cerró el ' : 'cierra el '}{cuando(x.cierra)}{x.usado ? ' · ya usaste su orden en el video' : ''}</p>
      {x.cerrada ? null : <>
        <div className="dv-link"><code>{link}</code><button type="button" className="btn borde2 chico" onClick={copiar}>Copiar el link</button></div>
        {copio ? <small role="status">{copio}</small> : <small className="db-tx">Sólo puede abrirlo el staff de la página y la Directiva. El bot no lo manda a ningún lado: compártelo tú.</small>}
      </>}
      {x.votantes.length ? <ul className="dv-van" aria-label="Quién va por dónde">{x.votantes.map((y, i) => (
        <li key={y.q || i}><span>{y.n}</span><i><u style={{ width: (100 * y.hechas) / Math.max(1, y.de) + '%' }} /></i><small>{y.mano ? 'a mano' : y.envio ? 'envió' : y.hechas + ' de ' + y.de}</small>
          <label className="fr-tar"><input type="checkbox" checked={y.sabe} disabled={ocup} onChange={(e) => hacer({ op: 'votante', v: x.v, q: y.q, sabe: e.target.checked }).then(() => setVez(vez + 1))} />Sabe de rap</label>
          {y.mano ? <DosToques className="dz-lnk" confirmar="¿Quitar sus notas?" disabled={ocup} onClick={() => hacer({ op: 'votante', v: x.v, q: y.q, quitar: true }).then(() => setVez(vez + 1))}>Quitar</DosToques> : null}</li>
      ))}</ul> : <p className="db-tx">Todavía no votó nadie.</p>}
      <div className="fr-btns">
        {!x.cerrada && !x.listo ? <a className="btn verde chico" href={'#/votar/' + x.v}>Votar yo</a> : null}
        <button type="button" className="btn borde2 chico" aria-expanded={ver} onClick={() => setVer(!ver)}>{ver ? 'Ocultar el resultado' : 'Ver el resultado' + (enviaron ? ' (' + enviaron + ')' : '')}</button>
        <button type="button" className="btn borde2 chico" aria-expanded={mano} onClick={() => { setMano(!mano); setDijo(''); }}>Cargar notas a mano</button>
        <button type="button" className="btn borde2 chico" aria-expanded={mas} onClick={() => setMas(!mas)}>Cambiar el cierre</button>
        {x.cerrada ? null : <DosToques className="btn borde2 chico" confirmar="¿Cerrar ya?" disabled={ocup} onClick={() => hacer({ op: 'cerrar', v: x.v })}>Cerrar ahora</DosToques>}
      </div>
      {x.nueva ? <p className="fr-ojo">El motor dejó las candidatas de nuevo. Para traerlas, toca «Cambiar el cierre» y guarda.</p> : null}
      {mas ? <Abrir v={x.v} txt="Guardar el cierre" hacer={(c) => { setMas(false); hacer(c); }} ocup={ocup} /> : null}
      {dijo ? <p className="db-ok" role="status">{dijo}</p> : null}
      {mano ? <AMano v={x.v} alUsar={alUsar} cerrar={(t) => { setMano(false); setDijo(t); if (t) setVez(vez + 1); }} /> : null}
      {ver ? <Resultado key={vez} v={x.v} alUsar={alUsar} alVer={() => pedirVoto({ op: 'lista' }).then(alUsar).catch(() => { /* queda como estaba */ })} /> : null}
    </li>
  );
}

/** 🗳️ El área «Votación». `sec`: cómo dibuja el Dashboard una sección. */
export function VotacionDueno({ sec }) {
  const [d, setD] = useState(null);
  const [msg, setMsg] = useState('');
  const [ocup, setOcup] = useState(false);
  const [cambio, setCambio] = useState(null);
  useEffect(() => { pedirVoto({ op: 'lista' }).then(setD).catch((e) => setMsg('No pude leerlas: ' + e.message + '.')); }, []);
  const hacer = async (c) => {
    setOcup(true); setMsg(''); setCambio(null);
    try {
      const j = await pedirVoto(c);
      if (j.error === 'cambiaron') setCambio(Object.assign({ votos: j.votos }, c));
      else { setD(j); if (c.op !== 'votante') setMsg(c.op === 'cerrar' ? 'Cerrada.' : 'Lista: copia el link y compártelo.'); }
    } catch (e) { setMsg('No se pudo: ' + e.message + '.'); }
    setOcup(false);
  };
  return (
    <>
      {msg ? <p className="db-msg dz-msg" role="status">{msg}</p> : null}
      {cambio ? <div className="fr-duda" role="alert"><p><b>Las candidatas cambiaron y ya hay {cambio.votos} notas puestas.</b> Si la abres con las nuevas, esas notas se borran y hay que votar otra vez.</p>
        <button type="button" className="btn verde chico" disabled={ocup} onClick={() => hacer({ op: 'abrir', v: cambio.v, dias: cambio.dias, denuevo: true })}>Empezar de cero</button>
        <button type="button" className="btn borde2 chico" onClick={() => setCambio(null)}>Dejarla como está</button></div> : null}
      {d && d.sin_abrir.length ? sec('vo-nuevas', 'LISTAS PARA VOTAR', 'las candidatas que dejó el motor', <ul className="dv-unas">{d.sin_abrir.map((x) => (
        <li key={x.v} className="dv-una"><div className="dv-cab"><b>{x.nombre}</b><span className="db-chip">{x.n} rimas</span></div><Abrir v={x.v} txt="Abrir la votación" hacer={hacer} ocup={ocup} /></li>))}</ul>) : null}
      {sec('vo-hay', 'LAS VOTACIONES', 'el staff de la página y la Directiva, en ciego', !d ? (msg ? null : <p className="db-tx">Cargando…</p>)
        : d.votaciones.length ? <ul className="dv-unas">{d.votaciones.map((x) => <Una key={x.v} x={x} hacer={hacer} ocup={ocup} alUsar={setD} />)}</ul>
          : <p className="db-tx">{d.mal ? 'No pude leer lo que dejó el motor. Prueba en un rato.' : d.sin_abrir.length ? 'Todavía no abriste ninguna.' : 'Cuando el motor deje las candidatas de un video, aparecen acá para abrir la votación.'}</p>)}
    </>
  );
}
