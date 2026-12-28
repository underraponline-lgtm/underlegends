// 🔎 PROBADORES, su área del Dashboard (26/12/2026). Dlx: «eso de los beta testers dame la opción para añadirlo a mi dashboard». Sólo
// Dlx y los admins: el Worker contesta 403 a cualquier otro. La regla, lo que se guarda y los topes: bot/probadores.js; lo que ve cada
// probador: probador.jsx. ⚠️ Se pide al abrir el área: no viaja con el resto del Dashboard.
// 🔴 El bot no le escribe a nadie y el premio no se entrega solo: la invitación se copia y la manda Dlx.
import { useEffect, useState } from 'react';
import { usarCss } from './css.js';
import { limpio, num, siglaDe } from './liga.js';
import { DosToques } from './piezas.jsx';
import { Barra } from './probador_barra.jsx';
import { irALaNueva } from './probar_nueva.jsx';
import { pedirRacha } from './racha.js';
import CSS from './css/dash_probadores.css?inline';

usarCss('dash_probadores', CSS);

const pedir = (cuerpo) => fetch('/api/avisos/dueno/probadores', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
  body: JSON.stringify(cuerpo) }).then(async (r) => { const j = await r.json().catch(() => ({})); return r.ok && !j.error ? j : { error: j.error || r.status }; })
  .catch(() => ({ error: 'la red' }));
const ERR = { no: 'esto es sólo de Dlx y los admins', sin_sesion: 'tu sesión se cerró, entra otra vez', 404: 'falta desplegar el Worker', 405: 'falta desplegar el Worker' };
const LINK = 'https://underlegends.pages.dev/freestyle-rap/?probar=1';
const fecha = (s) => new Intl.DateTimeFormat('es', { timeZone: 'UTC', day: 'numeric', month: 'long' }).format(new Date(s + 'T12:00:00Z'));
const cuantos = (n, uno, varios) => num(n) + ' ' + (n === 1 ? uno : varios);
const tiempo = (s) => (s == null ? '' : s < 60 ? cuantos(s, 'segundo', 'segundos') : (s % 60 >= 30 || s < 90 ? Math.max(1, Math.round(s / 60)) : Math.floor(s / 60)) + (s < 90 ? ' minuto' : ' minutos'));
const normN = (s) => String(s || '').normalize('NFKD').replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();
const ESTADO = { invitado: 'Sin aceptar', acepto: 'Aceptó, no empezó', va: 'Va', termino: 'Terminó', salio: 'Se salió' };

const turnoDe = (g, hoy) => (!g.desde ? 'Cerrado, sin fechas' : g.abierto ? (g.hasta === hoy ? 'Abierto, cierra hoy' : 'Abierto hasta el ' + fecha(g.hasta))
  : g.desde > hoy ? 'Abre el ' + fecha(g.desde) : 'Cerró el ' + fecha(g.hasta));

/** ✉️ La invitación, para que la mande Dlx */
export function invitacion(p, g, tareas) {
  return 'Qué más, ' + limpio(p.n) + '. Necesito una mano con la página de la Liga: quiero ver qué se entiende y qué no.\n\n'
    + 'Son ' + tareas + ' tareas cortas, como encontrar el próximo evento. No hay respuestas malas: si algo no lo encuentras, la que falla es la página.\n\n'
    + 'Entra aquí con tu Discord y toca «Quiero probar»:\n' + LINK + '\n\n'
    + (g && g.desde ? (g.desde === g.hasta ? 'Tu turno es el ' + fecha(g.desde) + '.' : 'Tu turno va del ' + fecha(g.desde) + ' al ' + fecha(g.hasta) + '.') + ' ' : '')
    + 'Si terminas las tareas, te toca el Pase Premium de la Temporada 2.';
}

const RAZON = {
  cuesta: ['Dijeron que la página les cuesta', (r) => 'lo escribió en un chat el ' + fecha(r.d)],
  seguido: ['Los que más entran', (n) => 'entró ' + num(n) + ' de los últimos 14 días'],
  nuevo: ['Recién llegados', (n) => (n < 1 ? 'entró por primera vez hoy' : 'entró por primera vez hace ' + cuantos(n, 'día', 'días'))],
  repre: ['Representantes', (svs) => 'representa a ' + svs.map(siglaDe).join(' y ')],
};

function Sumar({ d, dir, hacer, ocup }) {
  const [g, setG] = useState(1);
  const [busca, setBusca] = useState('');
  const q = normN(busca), ya = new Map(d.gente.map((x) => [x.id, x.g]));
  const hallados = q.length >= 2 ? dir.filter((p) => normN(p[1]).includes(q)).slice(0, 8) : [];
  const poner = (id) => hacer({ op: 'sumar', id, grupo: g }, () => setBusca(''));
  const grupos = Object.keys(RAZON).filter((k) => (d.sug[k] || []).length);
  const fila = (id, n, razon, tx) => (
    <li key={id}><span className="pbd-q"><b>{limpio(n)}</b>{razon ? <small>{razon}</small> : null}{tx ? <small className="pbd-cita">«{tx}»</small> : null}</span>
      <button type="button" className="btn borde2 chico" disabled={ocup || ya.get(id) === g} onClick={() => poner(id)}>{ya.get(id) === g ? 'Ya está' : ya.has(id) ? 'Pasar al ' + g : 'Añadir'}</button></li>);
  return (
    <>
      <div className="db-campo"><span>A qué grupo</span><div className="db-opc" role="group" aria-label="A qué grupo">{d.grupos.map((x) => (
        <button key={x.g} type="button" className={g === x.g ? 'on' : ''} aria-pressed={g === x.g} onClick={() => setG(x.g)}>Grupo {x.g} · {num(x.n)}</button>))}</div></div>
      {grupos.length ? <div className="pbd-sug">{grupos.map((k) => (
        <div key={k}><h4>{RAZON[k][0]}</h4><ul className="pbd-l">{d.sug[k].map((x) => fila(x.id, x.n, Object.keys(RAZON).filter((y) => y in x.r).map((y) => RAZON[y][1](x.r[y])).join(' · '), (x.r.cuesta || {}).tx))}</ul></div>))}</div>
        : <p className="db-tx">Todavía no hay a quién sugerir con lo que la página mide.</p>}
      {!d.todo ? <p className="db-tx">Quién entra más y quién acaba de llegar lo ve sólo Dlx.</p> : null}
      {grupos.length && !(d.sug.cuesta || []).length ? <p className="db-tx">En los chats leídos no queda nadie por añadir que haya dicho que la página le cuesta. A quien te lo haya dicho a ti, búscalo abajo.</p> : null}
      <label className="db-campo"><span>O busca a alguien</span>
        <input type="search" className="db-sel" value={busca} placeholder="su nombre en la Lista" onChange={(e) => setBusca(e.target.value)} /></label>
      {hallados.length ? <ul className="pbd-l">{hallados.map((p) => fila(p[2], p[1], ya.has(p[2]) ? 'está en el grupo ' + ya.get(p[2]) : ''))}</ul>
        : q.length >= 2 ? <p className="db-tx">No hay nadie así en la Lista con su Discord.</p> : null}
      {!dir.length ? <p className="db-tx">El ciclo todavía no mandó la lista de la gente: aparece en su próxima vuelta.</p> : null}
    </>
  );
}

function Persona({ p, g, d, hacer, ocup }) {
  const [copio, setCopio] = useState('');
  const txt = invitacion(p, g, d.tareas.length);
  const copiar = async () => {
    try { await navigator.clipboard.writeText(txt); setCopio('si'); setTimeout(() => setCopio(''), 2500); } catch (e) { setCopio('mano'); }
  };
  const total = d.tareas.length;
  return (
    <li className="pbd-p">
      <span className="pbd-q"><b>{p.k ? <a href={'#/r/' + p.k}>{limpio(p.n)}</a> : limpio(p.n)}</b>
        <small className={'pbd-e ' + p.e}>{p.e === 'va' ? 'Va por la ' + num(Math.min(total, p.h + 1)) + ' de ' + num(total) : ESTADO[p.e]}{p.e === 'termino' ? (p.premio ? ' · premio entregado' : ' · le toca el Pase') : ''}</small></span>
      <span className="pbd-b">
        {p.e === 'invitado' ? <button type="button" className="btn verde chico" onClick={copiar}>{copio === 'si' ? 'Copiada' : 'Copiar invitación'}</button> : null}
        {p.e === 'termino' ? <button type="button" className={'btn chico ' + (p.premio ? 'borde2' : 'verde')} disabled={ocup} onClick={() => hacer({ op: 'premio', id: p.id, si: !p.premio })}>{p.premio ? 'Deshacer' : 'Ya se lo di'}</button> : null}
        <DosToques className="btn borde2 chico" confirmar={p.h ? '¿Y borrar lo que respondió?' : '¿Quitar?'} disabled={ocup} onClick={() => hacer({ op: 'quitar', id: p.id })}>Quitar</DosToques>
      </span>
      {copio === 'mano' ? <textarea className="pbd-mano" readOnly rows={6} value={txt} aria-label="La invitación, para copiar a mano" onFocus={(e) => e.target.select()} /> : null}
    </li>
  );
}

function Grupo({ g, d, hacer, ocup }) {
  const [f, setF] = useState({ desde: g.desde, hasta: g.hasta });
  const cambio = f.desde !== g.desde || f.hasta !== g.hasta;
  const gente = d.gente.filter((p) => p.g === g.g);
  // los turnos son para que siempre quede alguien que ve la página por primera vez: dos grupos juntos gastan los dos
  const junto = g.desde && d.grupos.find((o) => o.g !== g.g && o.desde && o.desde <= g.hasta && g.desde <= o.hasta);
  return (
    <section className="pbd-g" aria-label={'Grupo ' + g.g}>
      <header><h4>Grupo {g.g}</h4><span className={'pbd-t' + (g.abierto ? ' ab' : '')}>{turnoDe(g, d.hoy)}</span></header>
      <form className="pbd-f" onSubmit={(e) => { e.preventDefault(); hacer({ op: 'fechas', grupo: g.g, desde: f.desde, hasta: f.hasta }); }}>
        <label className="db-campo"><span>Del</span><input type="date" value={f.desde} onChange={(e) => setF({ ...f, desde: e.target.value })} /></label>
        <label className="db-campo"><span>Al</span><input type="date" value={f.hasta} min={f.desde || undefined} onChange={(e) => setF({ ...f, hasta: e.target.value })} /></label>
        <button type="submit" className="btn verde chico" disabled={ocup || !cambio}>Guardar</button>
        {g.desde ? <DosToques className="btn borde2 chico" confirmar="¿Cerrarlo ya?" disabled={ocup} onClick={() => { setF({ desde: '', hasta: '' }); hacer({ op: 'fechas', grupo: g.g, desde: '', hasta: '' }); }}>Cerrar</DosToques> : null}
      </form>
      {junto ? <p className="db-tx">Se cruza con el grupo {junto.g}: si entran juntos, después no queda nadie que la vea por primera vez.</p> : null}
      {gente.length ? <ul className="pbd-l">{gente.map((p) => <Persona key={p.id} p={p} g={g} d={d} hacer={hacer} ocup={ocup} />)}</ul> : <p className="db-tx">Nadie todavía.</p>}
      {gente.some((p) => p.e === 'invitado') && !g.desde ? <p className="db-tx">Ponle fechas antes de invitar: la invitación dice cuándo es su turno.</p> : null}
    </section>
  );
}

function Resultados({ d, ver, ocup, nombreSecc }) {
  const con = d.res.filter((r) => r.n || r.notas.length), sin = d.res.length - con.length;
  const senal = new Map(d.senales);
  return (
    <>
      <div className="db-opc" role="group" aria-label="De qué grupo">{[0, 1, 2, 3].map((g) => (
        <button key={g} type="button" className={d.grupo === g ? 'on' : ''} aria-pressed={d.grupo === g} disabled={ocup} onClick={() => ver(g)}>{g ? 'Grupo ' + g : 'Los tres'}</button>))}</div>
      {!con.length ? <p className="db-tx">Todavía no respondió nadie{d.grupo ? ' del grupo ' + d.grupo : ''}. Aquí van a salir las tareas de la que menos logran a la que más.</p> : (
        <ol className="pbd-r">{con.map((r) => {
          const mal = r.n > 0 && r.si / r.n < 0.5;
          return (
            <li key={r.id} className={mal ? 'mal' : ''}>
              <div className="pbd-rn"><b>{r.n ? num(r.si) + ' de ' + num(r.n) : '0'}</b><small>{r.n ? 'la lograron' : 'respuestas'}</small></div>
              <div className="pbd-rt">
                <p>{r.t}</p>
                <span className="pbd-barra" aria-hidden="true"><i style={{ width: (r.n ? 100 * r.si / r.n : 0) + '%' }} /></span>
                <small>{[r.seg != null ? 'Tardan ' + tiempo(r.seg) : '', r.pags.length ? 'Se traban en ' + r.pags.map(([k, n]) => nombreSecc(k) + (n > 1 ? ' (' + num(n) + ')' : '')).join(', ') : '',
                  r.llego_de && r.llego < r.llego_de ? (r.llego_de === 1 ? 'Dijo que sí 1' : 'Dijeron que sí ' + num(r.llego_de)) + ', y ' + (r.llego ? 'sólo ' + num(r.llego) + (r.llego === 1 ? ' abrió ' : ' abrieron ') : 'nadie abrió ') + (senal.get(r.s) || 'esa parte') : ''].filter(Boolean).join(' · ')}</small>
                {r.notas.length ? <details open={mal}><summary>{cuantos(r.notas.length, 'comentario', 'comentarios')}</summary><ul>{r.notas.map((x, k) => (
                  <li key={k}>«{x.tx}» <small>{limpio(x.n)}{x.pag ? ', en ' + nombreSecc(x.pag) : ''}</small></li>))}</ul></details> : null}
              </div>
            </li>);
        })}</ol>)}
      {con.length && sin ? <p className="db-tx">{cuantos(sin, 'tarea', 'tareas')} sin respuestas todavía.</p> : null}
    </>
  );
}

function Tareas({ d, hacer, ocup }) {
  const [xs, setXs] = useState(d.tareas);
  const [edita, setEdita] = useState(false);
  const cambio = JSON.stringify(xs) !== JSON.stringify(d.tareas);
  const pon = (k, x) => setXs(xs.map((y, j) => (j === k ? { ...y, ...x } : y)));
  const mover = (k, a) => { const y = [...xs]; [y[k], y[k + a]] = [y[k + a], y[k]]; setXs(y); };
  const respondidas = d.res.some((r) => r.n);
  if (!edita) {
    return (
      <>
        <p className="db-tx">Cada probador las recibe de a una, en este orden.</p>
        <ol className="pbd-ed ver">{d.tareas.map((x) => <li key={x.id}>{x.t}</li>)}</ol>
        <div className="pbd-b"><button type="button" className="btn borde2 chico" onClick={() => setEdita(true)}>Cambiar las tareas</button></div>
      </>
    );
  }
  return (
    <>
      <p className="db-tx">Di qué encontrar y no dónde está. «Se comprueba» mira si abrió esa parte de la página mientras hacía la tarea.</p>
      {respondidas ? <p className="db-tx">Ya hay respuestas: si cambias el texto de una, lo que respondieron antes sigue contando en ella. Para preguntar otra cosa, quítala y añade una nueva.</p> : null}
      <ol className="pbd-ed">{xs.map((x, k) => (
        <li key={x.id || 'n' + k}>
          <textarea rows={2} maxLength={160} value={x.t} aria-label={'Tarea ' + (k + 1)} onChange={(e) => pon(k, { t: e.target.value })} />
          <label className="pbd-s"><span>Se comprueba</span><select value={x.s || ''} onChange={(e) => pon(k, { s: e.target.value })}>
            <option value="">con lo que diga</option>{d.senales.map(([v, n]) => <option key={v} value={v}>si abrió {n}</option>)}</select></label>
          <span className="pbd-b">
            <button type="button" className="btn borde2 chico" disabled={!k} aria-label={'Subir la tarea ' + (k + 1)} onClick={() => mover(k, -1)}>↑</button>
            <button type="button" className="btn borde2 chico" disabled={k === xs.length - 1} aria-label={'Bajar la tarea ' + (k + 1)} onClick={() => mover(k, 1)}>↓</button>
            <button type="button" className="btn borde2 chico" disabled={xs.length < 2} aria-label={'Quitar la tarea ' + (k + 1)} onClick={() => setXs(xs.filter((_, j) => j !== k))}>Quitar</button>
          </span>
        </li>))}</ol>
      <div className="pbd-b">
        <button type="button" className="btn borde2 chico" disabled={xs.length >= d.topes.tareas} onClick={() => setXs([...xs, { t: '', s: '' }])}>Añadir una tarea</button>
        <button type="button" className="btn verde chico" disabled={ocup || !cambio} onClick={() => hacer({ op: 'tareas', tareas: xs })}>Guardar las tareas</button>
        <button type="button" className="btn borde2 chico" disabled={ocup} onClick={() => { setXs(d.tareas); setEdita(false); }}>{cambio ? 'Descartar' : 'Listo'}</button>
        {!d.fabrica && !cambio ? <DosToques className="btn borde2 chico" confirmar="¿Volver a las ocho?" disabled={ocup} onClick={() => hacer({ op: 'fabrica' })}>Volver a las de fábrica</DosToques> : null}
      </div>
    </>
  );
}

/** 🐞 lo que contó quien usa la versión aparte (`falla()` de bot/probadores.js): quién, en qué parte y qué */
function Fallas({ xs, hacer, ocup }) {
  const abiertas = xs.filter((x) => !x.listo), listas = xs.length - abiertas.length;
  return (
    <>
      {abiertas.length ? <ul className="pbd-l">{abiertas.map((x) => <li key={x.i}><b>{x.ruta}</b> <span>«{x.tx}» · {limpio(x.n)}, {new Date(x.t).toLocaleString('es', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</span>
        <button type="button" className="btn borde2 chico" disabled={ocup} onClick={() => hacer({ op: 'falla', i: x.i, si: true })}>Resuelta</button></li>)}</ul>
        : <p className="db-tx">Nada por resolver.</p>}
      {listas ? <p className="db-tx">{cuantos(listas, 'resuelta', 'resueltas')}.</p> : null}
    </>
  );
}

/** Así lo ve un probador: la barra de verdad, con las tareas de ahora. No guarda nada */
function Vista({ tareas }) {
  const [k, setK] = useState(-1);
  const n = tareas.length;
  const p = k < 0 ? { e: 'invitado', n } : k >= n ? { e: 'listo', n } : { e: 'va', i: k + 1, n, id: tareas[k].id, t: tareas[k].t };
  const hacer = async (op) => { if (op === 'aceptar') setK(0); else if (op === 'si' || op === 'no') setK(k + 1); else if (op !== 'trabo') setK(-1); return null; };
  return (<><p className="db-tx">Tócala: es la misma que ve cada probador abajo de la página. Aquí no se guarda nada.</p><Barra p={p} hacer={hacer} cls="quieta" /></>);
}

//: las puertas de la versión aparte, en el orden en que se abren (bot/probadores.js, `PUERTAS`)
const PUERTAS = [['yo', 'Tú', 'sólo tu cuenta'], ['staff', 'Staff de la página', 'quien tiene un rol en el Dashboard'],
  ['probadores', 'Beta testers', 'los que aceptaron, mientras su grupo está abierto'], ['socios', 'Servidores socios', 'el dueño de cada uno, su staff del panel y sus representantes']];

export function Probadores({ dir, sec, nombreSecc }) {
  const [d, setD] = useState(null);
  const [ocup, setOcup] = useState(false);
  const [msg, setMsg] = useState('');
  const hacer = async (cuerpo, bien) => {
    setOcup(true); setMsg('');
    const j = await pedir({ g_res: d ? d.grupo : 0, ...cuerpo });
    setOcup(false);
    if (j.error) { setMsg('No se pudo: ' + (ERR[j.error] || j.error) + '.'); return; }
    setD(j.prob);
    if (cuerpo.op !== 'ver') setMsg('Guardado.');
    if (bien) bien();
  };
  useEffect(() => {
    let vivo = true;
    pedir({ op: 'ver' }).then((j) => { if (!vivo) return; if (j.error) setMsg('No se pudo: ' + (ERR[j.error] || j.error) + '.'); else setD(j.prob); });
    return () => { vivo = false; };
  }, []);
  if (!d) return sec('pb-hoy', 'QUIÉNES PRUEBAN', '', <p className="db-tx" role="status">{msg || 'Cargando…'}</p>);
  const n = (...e) => d.gente.filter((p) => e.includes(p.e)).length;
  const deben = d.gente.filter((p) => p.e === 'termino' && !p.premio);
  const hay = d.res.some((r) => r.n || r.notas.length);
  // la clave lleva lo guardado: al guardar, los campos arrancan de lo que quedó
  const res = <div key="res" className="pbd-hijo">{sec('pb-res', 'DÓNDE SE TRABAN', 'de la que menos logran a la que más', <Resultados d={d} ver={(g) => hacer({ op: 'ver', g_res: g })} ocup={ocup} nombreSecc={nombreSecc} />)}</div>;
  return (
    <>
      {sec('pb-hoy', 'QUIÉNES PRUEBAN', 'sólo tú y los admins', <>
        {d.gente.length ? <ul className="pbd-n">
          <li><b>{num(d.gente.length)}</b> invitados</li><li><b>{num(n('acepto', 'va', 'termino'))}</b> aceptaron</li>
          <li><b>{num(n('va', 'termino'))}</b> empezaron</li><li><b>{num(n('termino'))}</b> terminaron</li></ul>
          : <p className="db-tx">No hay nadie probando. Añade a unas cinco personas por grupo, ponle fechas a cada uno y mándales la invitación: la página no les muestra nada hasta que toquen «Quiero probar».</p>}
        {deben.length ? <p className="db-tx"><b>Les toca el Pase:</b> {deben.map((p) => limpio(p.n)).join(', ')}. Se lo das tú, y aquí marcas «Ya se lo di».</p> : null}
        {msg ? <p className="pbd-msg" role="status">{msg}</p> : null}
      </>)}
      {hay ? res : null}
      {d.fallas && d.fallas.length ? sec('pb-fallas', 'LO QUE FALLA EN LA PÁGINA NUEVA', 'lo que contó quien la está usando', <Fallas xs={d.fallas} hacer={hacer} ocup={ocup} />) : null}
      {d.nueva ? sec('pb-nueva', 'QUIÉN VE LA PÁGINA NUEVA', d.todo ? 'se abre y se cierra al momento' : 'lo abre Dlx', <>
        <ul className="pbd-l">{PUERTAS.map(([k, t, que]) => <li key={k}><b>{t}</b> <span>{que}</span>
          <button type="button" className={'btn chico ' + (d.nueva[k] ? 'verde' : 'borde2')} aria-pressed={!!d.nueva[k]} disabled={ocup || !d.todo}
            onClick={() => hacer({ op: 'nueva', puerta: k, si: !d.nueva[k] }, pedirRacha)}>{d.nueva[k] ? 'La ven' : 'Cerrada'}</button></li>)}</ul>
        {d.todo && d.nueva.yo ? <button type="button" className="btn verde" disabled={ocup} onClick={async () => { setOcup(true); await pedirRacha(); irALaNueva('/freestyle-rap/'); }}>Abrir la página nueva</button> : null}
        <p className="db-tx">A quien no le toca, la página de siempre. Al resto le sale un botón amarillo, «Probar la página nueva», cuando abre la página. Vuelve a la de hoy cuando quiera con «Ver la de hoy».</p>
      </>) : null}
      {sec('pb-grupos', 'LOS TRES GRUPOS', 'entran por turnos', <div className="pbd-gs">{d.grupos.map((g) => <Grupo key={g.g + g.desde + g.hasta} g={g} d={d} hacer={hacer} ocup={ocup} />)}</div>)}
      {sec('pb-sumar', 'A QUIÉN AÑADIR', 'con la razón al lado', <Sumar d={d} dir={dir} hacer={hacer} ocup={ocup} />)}
      {sec('pb-tareas', 'LAS TAREAS', num(d.tareas.length) + (d.fabrica ? ' de fábrica' : ' tuyas'), <Tareas key={JSON.stringify(d.tareas)} d={d} hacer={hacer} ocup={ocup} />)}
      {sec('pb-vista', 'ASÍ LO VE UN PROBADOR', '', <Vista tareas={d.tareas} />)}
      {hay ? null : res}
    </>
  );
}
