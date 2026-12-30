// 🔎 LOS PROBADORES, en «Gente» del Dashboard nuevo (28/12/2026): los tres grupos con sus fechas, dónde se traban, a quién añadir, quién ve la
// página nueva, lo que falla en ella y las tareas. El dibujo es `proba()` del artifact; lo que hace, lo de `dash_probadores.jsx`, con las
// mismas órdenes a `/api/avisos/dueno/probadores` (bot/probadores.js). Lo ven Dlx y los admins; las puertas las abre sólo Dlx.
//
// 🔴 El bot no le escribe a nadie: la invitación se copia y la manda Dlx. El premio lo da él, o el examen si está prendido (dash_examen.jsx).
// ⚠️ La invitación es la misma de `dash_probadores.jsx`, copiada: importarla de ahí traía el CSS del Dashboard de hoy.
import { useEffect, useState } from 'react';
import { limpio, siglaDe } from '../../liga.js';
import { pedirRacha } from '../../racha.js';
import { Barra } from '../../probador_barra.jsx';
import { PREMIO, gana, puntos, tramos } from '../../premios_examen.js';
import { Bt, Caja, Cargando, Fila, Ini, Sel, Sw, Tab, mil, pide, pl, porque, useDosToques } from './dash_nucleo.jsx';
import Examen, { Dia } from './dash_examen.jsx';
import { comoTermino } from './dash_examen_util.js';
import { AMano0, copia, cuandoDicho, fechaLarga, mayus, plana, tiene } from './dash_gente_piezas.jsx';

const ERR = { no: 'Esto es sólo de Dlx y los admins.', sin_sesion: 'Tu sesión venció. Entra de nuevo.' };
const falla = (j) => ERR[j.error] || (j.error && !/^(red|sesion|\d+)$/.test(String(j.error)) ? 'No se pudo: ' + j.error + '.' : porque(j));
const LINK = 'https://underlegends.pages.dev/freestyle-rap/?probar=1';
const tiempo = (s) => (s < 60 ? pl(s, 'segundo', 'segundos') : pl(s < 90 ? 1 : Math.round(s / 60), 'minuto', 'minutos'));
const invitacion = (p, g, n, ex) => 'Qué más, ' + limpio(p.n) + '. Necesito una mano con la página de la Liga: quiero ver qué se entiende y qué no.\n\n'
  + 'Son ' + n + ' tareas cortas, como encontrar el próximo evento. No hay respuestas malas: si algo no lo encuentras, la que falla es la página.\n\n'
  + 'Entra aquí con tu Discord y toca «Quiero probar»:\n' + LINK + '\n\n'
  + (g && g.desde ? (g.desde === g.hasta ? 'Tu turno es el ' + fechaLarga(g.desde) + '.' : 'Tu turno va del ' + fechaLarga(g.desde) + ' al ' + fechaLarga(g.hasta) + '.') + ' ' : '')
  // con el examen prendido, terminar no alcanza: se le dice desde el principio
  + (ex.si ? 'Al final hay ' + ex.n + ' preguntas sobre la página: ' + gana(deEx(ex)) : 'Si terminas las tareas, te toca el Pase Premium de la Temporada 2.');
//: el examen del panel, con la forma que leen los textos de los premios (`escala()` de bot/examen_probadores.js)
const deEx = (x) => ({ n: x.n, pasa: x.pasa, pts: x.puntos, esc: x.esc });
const RAZON = { cuesta: (r) => 'lo escribió en un chat el ' + fechaLarga(r.d), seguido: (n) => 'entró ' + mil(n) + ' de los últimos 14 días',
  nuevo: (n) => (n < 1 ? 'entró por primera vez hoy' : 'entró por primera vez hace ' + pl(n, 'día', 'días')), repre: (s) => 'representa a ' + s.map(siglaDe).join(' y ') };
const turno = (g, hoy) => (!g.desde ? 'Sin fechas todavía' : g.abierto ? (g.hasta === hoy ? 'Abierto, cierra hoy' : 'Abierto hasta el ' + fechaLarga(g.hasta)) : g.desde > hoy ? 'Del ' + fechaLarga(g.desde) + ' al ' + fechaLarga(g.hasta) : 'Cerró el ' + fechaLarga(g.hasta));

const anuncio = (d, P) => '**Ya puedes entrar a la página nueva de la Liga, antes que todos.**\n\n'
  + 'Son ' + pl(d.tareas.length, 'tarea corta', 'tareas cortas') + ' para conocerla y un examen de ' + d.examen.n + ' preguntas:\n'
  + tramos(deEx(d.examen)).map((t) => '- ' + t.de + ': **' + (t.x.length ? 'un ' + t.x.map((x) => PREMIO[x][0]).join(' y un ') : puntos(t.pts)) + '**\n').join('')
  + (P.premios ? '\nEl Pase es para los primeros ' + P.premios + ' que lo pasen.' : '') + (P.hasta ? '\nTienes hasta el ' + fechaLarga(P.hasta) + '.' : '')
  + '\n\nEntra con tu cuenta verificada: <' + LINK + '>';

/* ── 📣 abierta a todos (30/12/2026): Dlx, «que todos tengan la oportunidad de ganar el Pase» ── */
const TOPES = [['0', 'Sin tope'], ['15', '15'], ['25', '25'], ['50', '50']];
function Abierta({ d, hacer, ocup }) {
  const P = d.publica, L = d.gente.filter((p) => p.g === 4), [seg, dos] = useDosToques(), [c, setC] = useState(''), [mas, setMas] = useState(false);
  const de = (...e) => L.filter((p) => e.includes(p.e)).length, pasaron = L.filter((p) => p.ex && p.ex.paso).length, faltan = d.examen.preguntas.length < d.examen.n, listo = P.hasta && P.hasta >= d.hoy && !faltan;
  const manda = (publica, t) => hacer({ op: 'publica', publica }, t, pedirRacha), tx = anuncio(d, P), op = TOPES.some((x) => x[0] === String(P.premios)) ? TOPES : [...TOPES, [String(P.premios), String(P.premios)]];
  return (
    <Caja t="Abierta a todos">
      <p>Quien esté verificado ve la invitación, entra a la página nueva con un toque y hace las tareas y el examen.</p>
      <ul className="sf-aj dg-tres">
        <Fila t={P.si ? (P.abierto ? 'Abierta' : 'Prendida, y su último día ya pasó') : 'Cerrada'} d={!d.todo ? 'La abre Dlx' : P.si ? 'Si la cierras, quien ya entró sigue' : faltan ? 'Faltan preguntas en el examen' : !P.hasta ? 'Elige primero hasta qué día' : 'Al abrirla se prende también el examen'}>
          {seg === 'a' ? <Bt k="f m" disabled={ocup} onClick={() => dos('a', () => manda({ si: true }, 'Listo: está abierta a todos.'))}>¿Seguro? La ve toda la Liga</Bt>
            : <Sw on={!!P.si} t="Abrir la prueba a todos" ocup={ocup || !d.todo || (!P.si && !listo)} pon={(si) => (si ? dos('a', () => {}) : manda({ si: false }, 'Listo: ya no entra nadie más.'))} />}</Fila>
        <Fila t="Hasta qué día" d={P.hasta ? 'Hasta las 11:59 PM, hora del este' : 'El examen cierra ese mismo día'}><Dia key={P.hasta} et="Hasta qué día está abierta" v={P.hasta || ''} hoy={d.hoy} ocup={ocup || !d.todo} pon={(v) => (v ? manda({ hasta: v }, 'Listo, hasta ese día.') : null)} /></Fila>
        <Fila t="Cuántos Pases" d={P.premios ? 'Para los primeros que pasen. ' + pl(P.dados, 'dado', 'dados') : 'A todo el que pase. ' + pl(P.dados, 'dado', 'dados')}><Sel v={String(P.premios)} t="Cuántos Pases Premium" ocup={ocup || !d.todo} op={op} pon={(v) => manda({ premios: Number(v) }, 'Listo.')} /></Fila>
      </ul>
      {L.length ? <ul className="sf-n4">{[[L.length, 'entró', 'entraron'], [de('termino'), 'terminó', 'terminaron'], [L.filter((p) => p.ex).length, 'hizo el examen', 'hicieron el examen'], [pasaron, 'ganó el Pase', 'ganaron el Pase']].map(([a, u, v]) => <li key={v}><strong className="gr">{a}</strong><span>{a === 1 ? u : v}</span></li>)}</ul> : null}
      {mas ? <ul className="sf-fs">{L.map((p) => <Persona key={p.id} p={p} g={P} d={d} hacer={hacer} ocup={ocup} dos={dos} seg={seg} />)}</ul> : null}
      <div className="sf-bs"><Bt k="v" onClick={async () => { const r = await copia(tx); setC(r); if (r === 'si') setTimeout(() => setC(''), 2500); }}>{c === 'si' ? 'Copiado' : 'Copiar el anuncio'}</Bt>{L.length ? <Bt k="f" onClick={() => setMas(!mas)}>{mas ? 'Ocultar la lista' : 'Ver quiénes'}</Bt> : null}</div>
      {c === 'mano' ? <AMano0 t={tx} et="El anuncio, para copiar a mano" /> : null}
    </Caja>
  );
}
/** Las cuentas del formulario de antes del examen, de la más marcada a la menos */
function Opinan({ e }) {
  const [n, setN] = useState(3), top = (q) => q.ops.filter((x) => x[2]).sort((a, b) => b[2] - a[2]).slice(0, 5);
  return (
    <Caja t="Lo que opinan"><p>{e.n ? 'De ' + pl(e.n, 'persona', 'personas') + '. Lo contestan antes del examen.' : 'Lo contestan antes del examen. Todavía nadie llegó.'}</p>
      {e.n ? <div className="dg-op">{e.q.map((q) => <section key={q.id}><h4>{q.t}</h4><ul className="sf-br">{top(q).map(([id, t, c], i) => <li key={id} className={i ? undefined : 'o'}><span>{t}</span><b>{c}</b><i style={{ '--w': c / e.n }} /></li>)}</ul></section>)}</div> : null}
      {e.tx.length ? <><h4>Qué le cambiarían o le sumarían</h4><ul className="sf-fs">{e.tx.slice(0, n).map((x) => <li key={x.t + x.n}><div><b>{limpio(x.n)}</b><span>«{x.tx}» {cuandoDicho(x.t)}</span></div></li>)}</ul></> : null}
      {e.tx.length > n ? <div className="sf-bs"><Bt k="l" onClick={() => setN(n + 20)}>Ver más</Bt></div> : null}</Caja>
  );
}
function Finales({ xs }) {
  const [n, setN] = useState(4);
  return (
    <Caja t="Lo que dijeron al final"><p>El comentario de después del examen. Es opcional.</p>
      {xs.length ? <ul className="sf-fs">{xs.slice(0, n).map((x) => <li key={x.i}><div><b>{limpio(x.n)}</b><span>«{x.tx}» {cuandoDicho(x.t)}</span></div></li>)}</ul> : <p>Todavía nadie dejó uno.</p>}
      {xs.length > n ? <div className="sf-bs"><Bt k="l" onClick={() => setN(n + 20)}>Ver más</Bt></div> : null}</Caja>
  );
}

/* ── los tres grupos ── */
function Persona({ p, g, d, hacer, ocup, dos, seg }) {
  const [c, setC] = useState(''), n = d.tareas.length, tx = invitacion(p, g, n, d.examen), q = 'q' + p.id, [fin, darle] = comoTermino(p, d.examen, d.publica);
  const como = { invitado: 'Falta que acepte', acepto: 'Aceptó y no empezó', va: 'Va por la ' + Math.min(n, p.h + 1) + ' de ' + n, termino: fin, salio: 'Se salió' }[p.e];
  return (
    <li className="dg-pp"><Ini k={p.k} n={p.n} z={40} /><div><b>{limpio(p.n)}</b><span>{p.e === 'termino' && p.premio ? <em>{como}</em> : como}</span></div>
      <div className="dg-bs">{p.e === 'invitado' ? <Bt k="f" onClick={async () => { const r = await copia(tx); setC(r); if (r === 'si') setTimeout(() => setC(''), 2500); }}>{c === 'si' ? 'Copiada' : 'Copiar invitación'}</Bt> : null}
        {p.e === 'termino' && (darle || (p.premio && !(p.ex && p.ex.paso))) ? <Bt k="f" disabled={ocup} onClick={() => hacer({ op: 'premio', id: p.id, si: !p.premio }, p.premio ? 'Listo, le vuelve a tocar.' : 'Anotado: ' + limpio(p.n) + ' ya tiene su Pase.')}>{p.premio ? 'Deshacer' : 'Ya se lo di'}</Bt> : null}
        <Bt k={seg === q ? 'f m' : 'f'} disabled={ocup} onClick={() => dos(q, () => hacer({ op: 'quitar', id: p.id }, limpio(p.n) + ' ya no prueba la página.'))}>{seg === q ? (p.h ? '¿Y borrar lo que respondió?' : '¿Seguro?') : 'Quitar'}</Bt></div>
      {c === 'mano' ? <AMano0 t={tx} et="La invitación, para copiar a mano" /> : null}</li>
  );
}
function Fechas({ g, d, hacer, ocup, cerrar }) {
  const [f, setF] = useState({ desde: g.desde, hasta: g.hasta }), [seg, dos] = useDosToques(), cambio = f.desde !== g.desde || f.hasta !== g.hasta;
  return (
    <form className="dg-fe" onSubmit={(e) => { e.preventDefault(); hacer({ op: 'fechas', grupo: g.g, desde: f.desde, hasta: f.hasta }, 'Listo, el grupo ' + g.g + ' tiene fechas nuevas.', cerrar); }}>
      <label className="sf-in2"><span>Desde</span><input type="date" value={f.desde} onChange={(e) => setF({ ...f, desde: e.target.value })} /></label>
      <label className="sf-in2"><span>Hasta</span><input type="date" value={f.hasta} min={f.desde || undefined} onChange={(e) => setF({ ...f, hasta: e.target.value })} /></label>
      <div className="sf-bs"><button type="submit" className="sf-b v" disabled={ocup || !cambio || !f.desde || !f.hasta}>Guardar las fechas</button>
        {g.desde ? <Bt k={seg === 'c' ? 'f m' : 'f'} disabled={ocup} onClick={() => dos('c', () => hacer({ op: 'fechas', grupo: g.g, desde: '', hasta: '' }, 'El grupo ' + g.g + ' quedó cerrado.', cerrar))}>{seg === 'c' ? '¿Seguro?' : 'Cerrar el grupo'}</Bt> : null}
        <Bt k="f" onClick={cerrar}>Dejarlas así</Bt></div>
      <p>Abre y cierra en hora del este. Una prueba dura {d.topes && d.topes.dias ? 'hasta ' + d.topes.dias + ' días' : 'unas semanas'} como mucho.</p>
    </form>
  );
}
function Grupos({ d, g1, setG1, hacer, ocup }) {
  const [fe, setFe] = useState(false), [seg, dos] = useDosToques(), g = d.grupos.find((x) => x.g === g1) || d.grupos[0], L = d.gente.filter((p) => p.g === g.g);
  // dos grupos a la vez gastan a los dos: después no queda nadie que la vea por primera vez
  const junto = g.desde && d.grupos.find((o) => o.g !== g.g && o.desde && o.desde <= g.hasta && g.desde <= o.hasta);
  return (
    <Caja t="Los tres grupos">
      <Tab et="Qué grupo" on={String(g.g)} va={(k) => { setG1(Number(k)); setFe(false); }} L={d.grupos.map((x) => [String(x.g), 'Grupo ' + x.g, x.n ? '(' + x.n + ')' : 0])} />
      <p className="d2">{turno(g, d.hoy)}. Entran por turnos para que siempre quede alguien que la ve por primera vez.</p>
      {junto ? <p><em className="fu">Se cruza con el grupo {junto.g}: si entran juntos, después no queda nadie que la vea por primera vez.</em></p> : null}
      {L.length ? <ul className="sf-fs">{L.map((p) => <Persona key={p.id} p={p} g={g} d={d} hacer={hacer} ocup={ocup} dos={dos} seg={seg} />)}</ul> : <p>Nadie todavía. Añade a cinco y ponle fechas antes de invitar.</p>}
      {L.some((p) => p.e === 'invitado') && !g.desde ? <p>Ponle fechas antes de invitar: la invitación dice cuándo es su turno.</p> : null}
      {fe ? <Fechas key={g.g + g.desde + g.hasta} g={g} d={d} hacer={hacer} ocup={ocup} cerrar={() => setFe(false)} /> : <div className="sf-bs"><Bt k="f" onClick={() => setFe(true)}>{g.desde ? 'Cambiar las fechas' : 'Ponerle fechas'}</Bt></div>}
    </Caja>
  );
}

/* ── dónde se traban ── */
function Traban({ d, hacer, ocup, editar, ver }) {
  const [mas, setMas] = useState(false), sen = new Map(d.senales), pag = (k) => mayus(String(sen.get(k) || k).replace(/^(el|la|un|una) /, ''));
  const con = d.res.filter((r) => r.n || r.notas.length), sin = d.res.length - con.length, notas = [].concat(...con.map((r) => r.notas.map((x) => ({ ...x, de: r.t })))).sort((a, b) => b.t - a.t);
  const hay = con.length > 0 || d.grupo > 0;
  const que = (r) => [r.seg != null ? 'Tardan ' + tiempo(r.seg) : '', r.pags.length ? 'Se traban en ' + r.pags.map(([k, n]) => pag(k) + (n > 1 ? ' (' + n + ')' : '')).join(', ') : '',
    r.llego_de && r.llego < r.llego_de ? (r.llego_de === 1 ? 'Dijo que sí 1' : 'Dijeron que sí ' + r.llego_de) + ' y ' + (r.llego ? 'sólo ' + r.llego + (r.llego === 1 ? ' abrió ' : ' abrieron ') : 'nadie abrió ') + (sen.get(r.s) || 'esa parte') : ''].filter(Boolean).join('. ');
  return (
    <section className="sf-c w dg-tr"><h3 className="gr">Dónde se traban</h3>
      {hay ? <Tab et="De qué grupo" on={String(d.grupo)} va={(k) => hacer({ op: 'ver', g_res: Number(k) })} L={[['0', 'Todos'], ['1', 'Grupo 1'], ['2', 'Grupo 2'], ['3', 'Grupo 3'], ...(d.publica && d.publica.n ? [['4', 'Abierta']] : [])]} /> : null}
      {con.length ? <ul className="sf-br">{con.map((r) => { const v = r.n ? r.si / r.n : 0, q = que(r); return <li key={r.id} className={v < 0.5 ? undefined : 'o'}><span>{r.t}</span><b>{r.n ? r.si + ' de ' + r.n : 'Sin contestar'}</b><i style={{ '--w': v }} />{q ? <small>{q}.</small> : null}</li>; })}</ul>
        : <p>Todavía no respondió nadie{d.grupo === 4 ? ' de la abierta a todos' : d.grupo ? ' del grupo ' + d.grupo : ''}. Aquí salen las tareas, de la que menos logran a la que más.</p>}
      {con.length && sin ? <p className="dg-p">{pl(sin, 'tarea', 'tareas')} sin respuestas todavía.</p> : null}
      {notas.length ? <><h4>Lo que escribieron</h4>{notas.slice(0, mas ? 200 : 3).map((x, i) => <p key={x.t + ':' + i}>«{x.tx}» {limpio(x.n)}{x.pag ? ', en ' + pag(x.pag) : ''}. <small>{x.de}</small></p>)}</> : null}
      <div className="sf-bs">{notas.length > 3 ? <Bt k="l" onClick={() => setMas(!mas)}>{mas ? 'Ver menos' : 'Ver los ' + notas.length}</Bt> : null}<Bt k="l" disabled={ocup} onClick={editar}>Cambiar las tareas</Bt><Bt k="l" onClick={ver}>Cómo lo ven ellos</Bt></div>
    </section>
  );
}

/* ── las tareas, y cómo las ve un probador ── */
function Tareas({ d, hacer, ocup, cerrar }) {
  const [xs, setXs] = useState(d.tareas), [seg, dos] = useDosToques(), cambio = JSON.stringify(xs) !== JSON.stringify(d.tareas);
  const pon = (k, x) => setXs(xs.map((y, j) => (j === k ? { ...y, ...x } : y))), mover = (k, a) => { const y = [...xs]; [y[k], y[k + a]] = [y[k + a], y[k]]; setXs(y); };
  return (
    <Caja t="Las tareas" id="dg-tareas">
      <p>Cada quien las recibe de a una, en este orden. Di qué encontrar y no dónde está.{d.res.some((r) => r.n) ? ' Ya hay respuestas: si cambias el texto de una, lo que respondieron antes sigue contando en ella. Para preguntar otra cosa, quítala y añade una nueva.' : ''}</p>
      <ol className="dg-ed">{xs.map((x, k) => (
        <li key={x.id || 'n' + k}><b className="gr">{k + 1}</b><textarea className="sf-tx" rows={2} maxLength={160} value={x.t} aria-label={'Tarea ' + (k + 1)} onChange={(e) => pon(k, { t: e.target.value })} />
          <label><span>Se comprueba</span><select value={x.s || ''} onChange={(e) => pon(k, { s: e.target.value })}><option value="">con lo que diga</option>{d.senales.map(([v, n]) => <option key={v} value={v}>si abrió {n}</option>)}</select></label>
          <div className="dg-bs"><Bt k="f" disabled={!k} aria-label={'Subir la tarea ' + (k + 1)} onClick={() => mover(k, -1)}>Subir</Bt><Bt k="f" disabled={k === xs.length - 1} aria-label={'Bajar la tarea ' + (k + 1)} onClick={() => mover(k, 1)}>Bajar</Bt><Bt k="f" disabled={xs.length < 2} aria-label={'Quitar la tarea ' + (k + 1)} onClick={() => setXs(xs.filter((_, j) => j !== k))}>Quitar</Bt></div></li>
      ))}</ol>
      <div className="sf-bs"><Bt k="v" disabled={ocup || !cambio} onClick={() => hacer({ op: 'tareas', tareas: xs }, 'Listo, las tareas quedaron guardadas.')}>Guardar las tareas</Bt><Bt k="f" disabled={xs.length >= ((d.topes || {}).tareas || 12)} onClick={() => setXs([...xs, { t: '', s: '' }])}>Añadir una</Bt>
        <Bt k="f" onClick={() => { setXs(d.tareas); cerrar(); }}>{cambio ? 'Descartar' : 'Cerrar'}</Bt>{!d.fabrica && !cambio ? <Bt k={seg === 'f' ? 'f m' : 'f'} disabled={ocup} onClick={() => dos('f', () => hacer({ op: 'fabrica' }, 'Listo, volvieron las tareas del principio.'))}>{seg === 'f' ? '¿Seguro?' : 'Volver a las del principio'}</Bt> : null}</div>
    </Caja>
  );
}
function Vista({ tareas, cerrar }) {
  const [k, setK] = useState(-1), n = tareas.length, p = k < 0 ? { e: 'invitado', n } : k >= n ? { e: 'listo', n } : { e: 'va', i: k + 1, n, id: tareas[k].id, t: tareas[k].t };
  const hacer = async (op) => { if (op === 'aceptar') setK(0); else if (op === 'si' || op === 'no') setK(k + 1); else if (op !== 'trabo') setK(-1); return null; };
  return <Caja t="Cómo lo ven ellos"><p>Tócala: es la misma que sale abajo de la página. Aquí no se guarda nada.</p><div className="dg-vis"><Barra p={p} hacer={hacer} cls="quieta" /></div><div className="sf-bs"><Bt k="f" onClick={cerrar}>Cerrar</Bt></div></Caja>;
}

/* ── a quién añadir ── */
function Sumar({ d, dir, g1, hacer, ocup }) {
  const [b, setB] = useState(''), [n, setN] = useState(6), q = plana(b), ya = new Map(d.gente.map((x) => [x.id, x.g]));
  const sug = [].concat(...Object.keys(RAZON).map((k) => (d.sug[k] || []).map((x) => ({ id: x.id, n: x.n, por: mayus(Object.keys(RAZON).filter((y) => y in x.r).map((y) => RAZON[y](x.r[y])).join('. ')), tx: (x.r.cuesta || {}).tx }))));
  const L = q.length > 1 ? dir.filter((p) => p[2] && plana(p[1]).includes(q)).slice(0, 8).map((p) => ({ id: p[2], n: p[1], k: p[0], por: ya.has(p[2]) ? (ya.get(p[2]) === 4 ? 'Ya entró por la abierta a todos' : 'Está en el grupo ' + ya.get(p[2])) : 'En la Lista' })) : sug.slice(0, n);
  const kDe = (id) => (dir.find((p) => p[2] === id) || [])[0];
  return (
    <Caja t="A quién añadir">
      <label className="sf-in2"><span className="ocu">Buscar a alguien de la Lista</span><input type="search" value={b} placeholder="Busca a alguien de la Lista" onChange={(e) => setB(e.target.value)} /></label>
      {L.length ? <ul className="sf-fs">{L.map((x) => <li key={x.id}><Ini k={x.k || kDe(x.id)} n={x.n} z={40} /><div><b>{limpio(x.n)}</b><span>{x.por}{x.tx ? '. «' + x.tx + '»' : ''}</span></div>
        <Bt k="f" disabled={ocup || ya.get(x.id) === g1} onClick={() => hacer({ op: 'sumar', id: x.id, grupo: g1 }, limpio(x.n) + ' quedó en el grupo ' + g1 + '. Falta mandarle la invitación.', () => setB(''))}>{ya.get(x.id) === g1 ? 'Ya está' : ya.has(x.id) ? 'Pasar al grupo ' + g1 : 'Al grupo ' + g1}</Bt></li>)}</ul>
        : <p>{q.length > 1 ? 'Nadie con ese nombre.' : 'Todavía no hay a quién sugerir. Búscalo por su nombre.'}</p>}
      {q.length < 2 && sug.length > n ? <Bt k="f" onClick={() => setN(n + 12)}>Ver {Math.min(12, sug.length - n)} más</Bt> : null}
      {!d.todo ? <p>Quién entra más y quién acaba de llegar lo ve sólo Dlx.</p> : null}
      {!(d.sug.cuesta || []).length && sug.length ? <p>En los chats no queda nadie por añadir que haya dicho que la página le cuesta.</p> : null}
    </Caja>
  );
}

/* ── quién ve la página nueva ── */
const PUERTAS = [['yo', 'Tú', 'Sólo tu cuenta'], ['staff', 'El staff de la página', 'Quien tiene un rol en el Dashboard'], ['probadores', 'Los probadores', 'Los que aceptaron, mientras su grupo está abierto'], ['socios', 'Los servidores socios', 'El dueño de cada uno, su staff del panel y sus representantes']];
function Puertas({ d, dir, hacer, ocup }) {
  const [seg, dos] = useDosToques(), ab = new Set(d.grupos.filter((g) => g.abierto).map((g) => g.g)); if (d.publica && d.publica.abierto) ab.add(4);
  const n = { yo: 1, staff: dir.filter((p) => tiene(p, 'owner', 'admin', 'moderador', 'asistente')).length, probadores: d.gente.filter((p) => ab.has(p.g) && p.e !== 'invitado' && p.e !== 'salio').length, socios: dir.filter((p) => tiene(p, 'socio', 'repre')).length };
  // de los socios se cuentan los que se saben: el staff que cada dueño puso en su panel no viaja al Dashboard
  const entran = (k) => (k === 'socios' ? 'Entran ' + mil(n[k]) + ' o más' : n[k] === 1 ? 'Entra 1' : 'Entran ' + mil(n[k]));
  return (
    <Caja t="Quién ve la página nueva">
      <p>Se abre y se cierra al momento. A quien no le toca, la página de siempre.{d.todo ? '' : ' Las puertas las abre Dlx.'}</p>
      <ul className="sf-aj">{PUERTAS.map(([k, t, que]) => { const si = !!d.nueva[k]; return (
        <Fila key={k} t={t} d={<>{si ? <em>Abierta. </em> : 'Cerrada. '}{que}. {k === 'yo' ? '' : mil(n[k]) + (k === 'socios' ? ' o más' : '') + (n[k] === 1 && k !== 'socios' ? ' persona.' : ' personas.')}</>}>
          <Bt k={seg === k ? 'f m' : si ? 'f' : 'v'} disabled={ocup || !d.todo} onClick={() => (si ? hacer({ op: 'nueva', puerta: k, si: false }, 'Cerrada: ' + t.toLowerCase() + '.', pedirRacha) : dos(k, () => hacer({ op: 'nueva', puerta: k, si: true }, 'Abierta: ' + t.toLowerCase() + '.', pedirRacha)))}>{seg === k ? '¿Seguro? ' + entran(k) : si ? 'Cerrar' : 'Abrir'}</Bt></Fila>); })}</ul>
    </Caja>
  );
}
function Fallas({ xs, hacer, ocup }) {
  const a = xs.filter((x) => !x.listo), l = xs.length - a.length;
  return (
    <Caja t="Lo que falla en la página nueva"><p>Lo que contó quien la está usando.{l ? ' ' + pl(l, 'ya resuelta', 'ya resueltas') + '.' : ''}</p>
      {a.length ? <ul className="sf-fs">{a.map((x) => <li key={x.i}><div><b>{mayus(x.ruta)}</b><span>«{x.tx}» {limpio(x.n)}, {cuandoDicho(x.t).toLowerCase().replace(/ (am|pm)$/, (m) => m.toUpperCase())}</span></div><Bt k="f" disabled={ocup} onClick={() => hacer({ op: 'falla', i: x.i, si: true }, 'Listo, quedó resuelta.')}>Resuelta</Bt></li>)}</ul> : <p>Nada por resolver.</p>}</Caja>
  );
}

export default function Probadores({ D, dir }) {
  const [d, setD] = useState(null), [mal, setMal] = useState(''), [ocup, setOcup] = useState(false), [g1, setG1] = useState(0), [abre, setAbre] = useState('');
  const trae = () => { setMal(''); pide('dueno/probadores', { op: 'ver', g_res: 0 }).then((j) => { if (j.ok && j.prob) setD(j.prob); else setMal(falla(j)); }); };
  useEffect(trae, []); // eslint-disable-line react-hooks/exhaustive-deps
  // `mal`: quien tiene una ventana abierta lo dice ahí; el aviso de siempre quedaría detrás
  const hacer = async (c, t, bien, mal1) => {
    setOcup(true);
    const j = await pide('dueno/probadores', Object.assign({ g_res: d ? d.grupo : 0 }, c));
    setOcup(false);
    if (!j.ok || !j.prob) { if (mal1) mal1(falla(j)); D.di({ mal: true, t: falla(j) }); return false; }
    setD(j.prob);
    if (t) D.di({ t });
    if (bien) bien();
    return true;
  };
  if (!d) return mal ? <Caja t="No se pudo abrir"><p>{mal}</p><Bt k="v" onClick={trae}>Probar de nuevo</Bt></Caja> : <Cargando />;
  const n = (...e) => d.gente.filter((p) => e.includes(p.e)).length, deben = d.gente.filter((p) => p.e === 'termino' && comoTermino(p, d.examen, d.publica)[1]), en = g1 || (d.grupos.find((g) => g.abierto) || {}).g || 1;
  return (
    <>
      <ul className="sf-n4">{[[d.gente.length, 'invitado', 'invitados'], [n('acepto', 'va', 'termino'), 'aceptó', 'aceptaron'], [n('va', 'termino'), 'empezó', 'empezaron'], [n('termino'), 'terminó', 'terminaron']].map(([a, u, v]) => <li key={v}><strong className="gr">{a}</strong><span>{a === 1 ? u : v}</span></li>)}</ul>
      {deben.length ? <p className="dg-p">{d.examen.si ? 'Pasaron el examen y no les llegó el Premium: ' : 'Les toca el Pase: '}{deben.map((p) => limpio(p.n)).join(', ')}. Se lo das tú y aquí marcas «Ya se lo di».</p> : null}
      {d.publica ? <Abierta d={d} hacer={hacer} ocup={ocup} /> : null}
      <div className="sf-g2"><Grupos d={d} g1={en} setG1={setG1} hacer={hacer} ocup={ocup} /><Traban d={d} hacer={hacer} ocup={ocup} editar={() => setAbre(abre === 't' ? '' : 't')} ver={() => setAbre(abre === 'v' ? '' : 'v')} /></div>
      {abre === 't' ? <Tareas key={JSON.stringify(d.tareas)} d={d} hacer={hacer} ocup={ocup} cerrar={() => setAbre('')} /> : abre === 'v' ? <Vista tareas={d.tareas} cerrar={() => setAbre('')} /> : null}
      <Examen d={d} hacer={hacer} ocup={ocup} />
      {d.encuesta ? <Opinan e={d.encuesta} /> : null}
      <Sumar d={d} dir={dir} g1={en} hacer={hacer} ocup={ocup} />
      <div className="sf-g2">{d.nueva ? <Puertas d={d} dir={dir} hacer={hacer} ocup={ocup} /> : null}<div><Finales xs={d.finales || []} /><Fallas xs={d.fallas || []} hacer={hacer} ocup={ocup} /></div></div>
    </>
  );
}
