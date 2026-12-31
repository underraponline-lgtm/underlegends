// 🩺 «SISTEMA» DEL DASHBOARD: si todo anda, parte por parte, y con qué arreglarlo. Traspasado del artifact (`sis()` y `sisX()` de `staff.html`).
//
// De dónde sale: `d.sistema`, `d.corridas`, `d.github` y `d.errores_pag` (la puerta del Dashboard), lo que gasta Cloudflare (`datos/estado_*.json`),
// lo que avisó el bot (`dueno-logs`), lo que tocó cada servidor en su panel (`dueno-socios`) y cómo entraron las llaves (`datos/salud_llaves.json`).
// Quien sólo tiene el permiso de revisar llaves recibe el panel corto: ve ese botón y nada más.
import { useEffect, useState } from 'react';
import { usarCss } from '../../css.js';
import { hora, siglaDe } from '../../liga.js';
import { ATAJOS, ESTADO_J, FIN_CORRIDA, ESTADO_CORRIDA, LOGS_VISTO, MARCA_J, NOMBRE_AJ, NOMBRE_SOCIO, SEM_CAT, TOPES, ULAYA_SENAL, deA, hace, logsVistos, masDias, pctLl, piezasDe, programado, proyeccion,
  renuevaKV, saludDe, sinAyuda, useCuotas, useLogs, useSaludLl, volverA } from '../../dashboard.jsx';
import css from './dash_numeros.css?inline';
import { Bt, Caja, Cargando, Lo, Tab, cls, mil, pide, pl, porque, useDosToques } from './dash_nucleo.jsx';
import Herramientas from './dash_herramientas.jsx';
import { BarrasD, Grandes, Mas, Nada, PrimeraSv, Tabla, cien, corto, diaDe, juntas, limpiaT } from './dash_numeros_piezas.jsx';

const sinCab = (t) => String(t || '').replace(/^\S+\s/, '');
const cuandoT = (t) => { const x = t ? new Date(t) : null; return x && !isNaN(x) ? hora(x) : ''; };
const haceD = (t) => hace(t).replace('—', 'sin dato').replace(' min', ' minutos').replace('hace 1 minutos', 'hace 1 minuto').replace(/ h$/, ' horas').replace('hace 1 horas', 'hace 1 hora').replace('hace 1 días', 'hace 1 día');
const NOM_PIEZA = { 'El ciclo': 'La revisión de llaves', 'El lector de anuncios': 'El bot que lee los anuncios', 'KV · escrituras': 'Lo que se puede guardar hoy', 'El objeto': 'La base de datos', 'El Worker': 'La página y sus botones',
  'La campana': 'Los avisos', Logs: 'Lo que avisó el bot' };
const NOM_TOPE = { 'KV · escrituras': 'Cambios que se guardan', 'KV · lecturas': 'Veces que se lee la página', 'El objeto · filas leídas': 'Datos leídos', 'El objeto · filas escritas': 'Datos escritos', 'El objeto · pedidos': 'Pedidos a la base de datos' };
const EST = { ok: 'Bien', ojo: 'Ojo', mal: 'Falla' };
const duraDe = (c) => (c.estado === 'completed' && c.empezo && c.toco ? Math.max(1, Math.round((Date.parse(c.toco) - Date.parse(c.empezo)) / 60000)) : 0);
const fallo = (c) => c.estado === 'completed' && c.fin && !['success', 'skipped', 'neutral'].includes(c.fin);
const AB = ({ href, children, k = 'f' }) => <a className={cls('sf-b', k)} href={href} target="_blank" rel="noopener noreferrer">{children}</a>;

/** El titular: anda o no, cuándo fue la última y el botón de revisar ahora (dos toques, una vez cada 10 minutos) */
function Estado({ D, q }) {
  const { d } = D, corto1 = !d.sistema, s = d.sistema || {}, u = (d.corridas || [])[0], S = corto1 ? { ok: true, mal: [] } : saludDe(d, q);
  const [seg, dos] = useDosToques(), [est, setEst] = useState(''), [msg, setMsg] = useState('');
  const correr = async () => {
    setEst('va'); setMsg('');
    const j = await pide('dueno/ciclo', {});
    setEst(j.ok ? 'si' : j.error === 'espera' ? 'espera' : 'no');
    setMsg(j.ok ? 'Pedido. Empieza en uno o dos minutos y tarda unos 6.' : j.error === 'espera' ? 'Ya se revisó hace poco. Prueba en ' + pl(j.minutos || 10, 'minuto', 'minutos') + '.' : porque(j).replace('guardar', 'pedir'));
  };
  const m = s.ciclo_mano || {}, t = u && (u.empezo || u.creada);
  return (
    <section className={cls('sf-es0', !S.ok && 'mal')}><div><h3 className="gr">{corto1 ? 'Revisar las llaves' : S.ok ? 'Todo anda' : 'Algo falla'}</h3>
      <p>{!S.ok ? S.mal.map((x) => { const y = limpiaT(x).replace('la última vuelta del ciclo', 'la última revisión de llaves').replace('las vueltas del ciclo', 'las revisiones').replace('kv, escrituras', 'cambios que se guardan'); return y[0].toUpperCase() + y.slice(1) + '. '; }) : null}
        {corto1 ? 'Se revisan solas cada media hora, menos de 3 a 11 de la mañana. Aquí puedes pedir una ahora: lee las llaves nuevas y actualiza la página.'
          : <>Las llaves se revisan cada media hora, menos de 3 a 11 de la mañana. {u ? 'La última vez, ' + haceD(t) + (u.estado !== 'completed' ? ': está en marcha.' : fallo(u) ? '.' : ', sin errores.') : 'No se pudo ver cuándo fue la última.'}</>}
        {m.t ? ' A mano, ' + haceD(m.t) + (m.por === 'verificar' ? ', porque alguien se verificó.' : '.') : ''}</p>{msg ? <p role="status"><b>{msg}</b></p> : null}</div>
      <Bt k={cls(seg === 'c' ? 'm' : S.ok ? 'n' : 'w', 'g')} aria-busy={est === 'va' || undefined} disabled={est === 'va'} onClick={() => dos('c', correr)}>{est === 'va' ? 'Pidiendo' : seg === 'c' ? '¿Seguro?' : est === 'no' || est === 'espera' ? 'Probar otra vez' : est === 'si' ? 'Listo' : 'Revisar llaves ahora'}</Bt></section>
  );
}

function Partes({ d, q, logs }) {
  return <Caja t="Parte por parte"><ul className="sf-pz">{piezasDe(d, q || null, logs).map(([n, e, t]) => <li key={n} className={e === 'mal' ? 'mal' : undefined}><b>{NOM_PIEZA[n] || n}</b><span>{EST[e]}. {(() => { const x = limpiaT(t).replace('KV', '').replace(/llega a ~/, 'llega a ').replace('% de lo más usado', '% del tope').replace(/[\s,·—]+$/, ''); return x[0].toUpperCase() + x.slice(1); })()}</span></li>)}</ul></Caja>;
}

function Revisiones({ d }) {
  const C = (d.corridas || []).slice().reverse(), ds = C.map(duraDe).filter(Boolean).sort((a, b) => a - b), med = ds.length ? ds[Math.floor(ds.length / 2)] : 0;
  const es = (c) => (fallo(c) ? 'm' : duraDe(c) > med * 1.5 && duraDe(c) > med + 3 ? 'l' : undefined), m = C.filter((c) => es(c) === 'm').length, l = C.filter((c) => es(c) === 'l').length;
  const porDonde = {}; (d.errores_pag || []).forEach((x) => { const k = x.donde || 'La página'; porDonde[k] = (porDonde[k] || 0) + (x.n || 0); });
  const peor = Object.entries(porDonde).sort((a, b) => b[1] - a[1]).slice(0, 5);
  return (
    <Caja t={C.length ? 'Las últimas ' + pl(C.length, 'revisión', 'revisiones') : 'Las revisiones'}><p>Cada media hora ULAYA busca llaves nuevas.</p>
      {d.github ? <p><b>GitHub, donde corren, anda lento{d.github.desde ? ' desde las ' + cuandoT(d.github.desde) : ''}.</b> Pueden atrasarse y vuelven solas. La página y el bot no dependen de eso.</p> : null}
      {C.length ? <><div className="sf-lv" style={{ gridTemplateColumns: 'repeat(' + C.length + ',1fr)' }} role="img" aria-label={'De ' + C.length + ', ' + (C.length - m - l) + ' bien, ' + l + ' tardaron más y ' + m + ' fallaron'}>{C.map((c) => <i key={c.creada} className={es(c)} />)}</div>
        <ul className="sf-ley"><li>Bien</li><li className="l">Tardó más</li><li className="m">Falló</li></ul>
        <ul className="sf-fs">{C.slice().reverse().map((c) => { const t = c.empezo || c.creada, x = c.estado === 'completed' ? sinCab(FIN_CORRIDA[c.fin] || '- terminó') : sinCab(ESTADO_CORRIDA[c.estado] || '- en marcha'); return <li key={c.creada}><div><b>{cuandoT(t)}</b><span>{x[0].toUpperCase() + x.slice(1)}{duraDe(c) ? '. Tardó ' + pl(duraDe(c), 'minuto', 'minutos') : ', ' + haceD(t)}</span></div>{c.url ? <AB href={c.url}>Ver</AB> : null}</li>; })}</ul></>
        : <Nada>No se pudo preguntar por las revisiones ahora.</Nada>}
      {peor.length ? <><h4>Lo que más falló esta semana</h4><BarrasD L={peor.map(([k, n]) => [limpiaT(k), n, pl(n, 'vez', 'veces')])} /></> : null}</Caja>
  );
}

/** «Callar todo» (`sisX()`): el ajuste `bot_callado`. Lo respetan el Worker, el ciclo y el grabador (bot/mando.js) */
function Callar({ D }) {
  const on = D.aj.bot_callado === true, [seg, dos] = useDosToques(), oc = D.ocup === 'bot_callado';
  return (
    <section className={cls('sf-cal', on && 'on')}><div><h3 className="gr">{on ? 'El bot está callado' : 'Callar todo'}</h3>
      <p>{on ? 'No escribe en ningún servidor desde ahora. Las llaves siguen entrando.' : 'Si algo sale mal, el bot deja de escribir en todos los servidores con dos toques. Las llaves siguen entrando.'} <em className="sf-nue">Nuevo</em></p></div>
      <Bt k={cls('g w', seg === 'par' && !on && 'm')} disabled={oc} aria-busy={oc || undefined} onClick={() => (on ? D.guarda('bot_callado', null, 'El bot vuelve a hablar.') : dos('par', () => D.guarda('bot_callado', true, 'El bot está callado en todos los servidores.')))}>{on ? 'Que vuelva a hablar' : seg === 'par' ? '¿Seguro?' : 'Callar el bot'}</Bt></section>
  );
}

function Hacer({ D }) {
  const L = [['Sorteos', 'sor'], ['Votaciones', 'vot'], ['Transmitir y grabar', 'tra'], ['Dar Puntos', 'dar']], M = D.d.mando || {}, [st, setSt] = useState({});
  const C = [D.ve('ciclo') && ['tarjetas', 'Rehacer tarjetas', 'Las de quienes cambiaron hoy', 'Rehacerlas'], D.ve('ciclo') && ['ranking', 'Rehacer el Ranking', 'Todos los puestos, ahora', 'Rehacerlo'],
    D.ve('ajustes') && ['copia', 'Copia de seguridad', M.copia ? 'La última fue ' + haceD(M.copia) : 'Una sola cada día, a las 4 AM', 'Hacerla ya'], D.ve('ciclo') && ['anuncios', 'Leer los anuncios', 'Busca eventos nuevos', 'Leerlos']].filter(Boolean);
  const pon = (k, v) => setSt((x) => Object.assign({}, x, { [k]: v }));
  const haz = async (k) => {
    pon(k, 'va');
    const j = k === 'copia' ? await pide('dueno/mando', { op: 'copia' }) : await pide('dueno/ciclo', { que: k });
    pon(k, j.ok ? 'si' : '');
    if (!j.ok) D.di({ mal: true, t: j.error === 'espera' ? 'Ya se pidió hace poco. Prueba en ' + pl(j.minutos || 10, 'minuto', 'minutos') + '.' : j.error === 'madrugada' ? 'De 3 a 11 de la mañana no se corre. Prueba después de las 11.' : porque(j).replace('guardar', 'hacer') });
    else if (k === 'copia') D.cambiarD({ mando: Object.assign({}, M, { copia: (j.copias || [])[0] || Date.now() }) });
  };
  return (
    <Caja t="Hacer algo ahora">{C.length ? <ul className="sf-fs">{C.map(([k, t, x, b]) => <li key={k}><div><b>{t}</b><span>{st[k] === 'si' ? <em>{k === 'copia' ? 'Listo, hecho ahora' : 'Listo, empieza en un minuto'}</em> : x}</span></div>
      <Bt k="f" disabled={st[k] === 'va'} aria-busy={st[k] === 'va' || undefined} onClick={() => haz(k)}>{st[k] === 'va' ? 'Haciéndolo' : b}</Bt></li>)}</ul> : null}
      {D.hay.amano ? <><h4>También a mano</h4><div className="sf-op">{L.map(([t, r]) => <button key={r} type="button" onClick={() => D.va('amano/' + r)}>{t}</button>)}</div></> : null}</Caja>
  );
}

function Gasto({ q }) {
  if (q === null) return <Caja t="Lo que se gasta hoy"><Cargando /></Caja>;
  if (!q) return <Caja t="Lo que se gasta hoy"><Nada>No se pudo leer lo que se gasta. Vuelve a entrar en unos minutos.</Nada></Caja>;
  const viejo = q.cuando && new Date(q.cuando).toISOString().slice(0, 10) !== new Date().toISOString().slice(0, 10), p = proyeccion(q), w = q.worker || {}, r = q.r2 || {}, renueva = hora(renuevaKV());
  const L = TOPES.map(([g, k, t, tope]) => [NOM_TOPE[t] || t, q[g] ? q[g][k] : null, tope]).filter((x) => x[1] != null);
  return (
    <Caja t="Lo que se gasta hoy"><p>Vuelve a cero a las {renueva}. {viejo ? 'Esto es de antes de esa hora, cuando se midió por última vez.' : 'Medido ' + haceD(q.cuando) + '.'}</p>
      <ul className="sf-br q c">{L.map(([t, n, tope]) => <li key={t}><span>{t}</span><b>{mil(n)} de {mil(tope)}</b><i style={{ '--w': Math.min(1, n / tope) }} />{tope === 1000 && !viejo ? <small>{p == null ? 'Recién se renovó: todavía no hay ritmo.' : p >= 1000 ? 'Al ritmo de hoy llega a ' + mil(p) + ' y no alcanza: si se llena, la página y /card se quedan quietas hasta las ' + renueva + '.' : 'Al ritmo de hoy llega a ' + mil(p) + ': alcanza.'}</small> : null}</li>)}
        {r.gb != null ? <li><span>Fotos y videos guardados</span><b>{String(Math.round(r.gb * 10) / 10).replace('.', ',')} de 10 GB</b><i style={{ '--w': Math.min(1, r.gb / 10) }} /><small>{pl(r.objetos || 0, 'archivo', 'archivos')}. Esto no vuelve a cero.</small></li> : null}</ul>
      {w.pedidos != null ? <p>En 24 horas la página contestó {pl(w.pedidos, 'pedido', 'pedidos')}{w.cortados ? ' y ' + mil(w.cortados) + ' se cortaron por tardar mucho.' : ' y no se cortó ninguno.'}</p> : null}</Caja>
  );
}

function Errores({ d }) {
  const [v, setV] = useState(() => { try { return JSON.parse(localStorage.getItem('lg:db-errores') || '[]') || []; } catch (e) { return []; } }), [todo, setTodo] = useState(false);
  const id = (x) => x.donde + '|' + x.msg + '|' + x.n, xs = (d.errores_pag || []).filter((x) => todo || !v.includes(id(x)));
  const ya = (x) => { const n = v.concat(id(x)).slice(-200); setV(n); try { localStorage.setItem('lg:db-errores', JSON.stringify(n)); } catch (e) { /* sin guardar: vuelve al recargar */ } };
  return (
    <Caja t="Errores de la página">{xs.length ? <ul className="sf-fs">{xs.slice(0, todo ? 60 : 4).map((x) => <li key={id(x)}><div><b>{limpiaT(x.donde) || 'La página'}</b><span>{pl(x.n, 'vez', 'veces')} en 7 días, la última {haceD(x.ultimo)}{todo ? '. ' : ''}{todo ? <span className="nu-ab">{x.msg}{x.f ? ' (' + x.f + ')' : ''}</span> : null}</span></div>{v.includes(id(x)) ? null : <Bt k="f" onClick={() => ya(x)}>Ya lo vi</Bt>}</li>)}</ul>
      : <Nada>{(d.errores_pag || []).length ? 'Ya viste todos. Si uno vuelve a pasar, aparece aquí.' : 'Ninguno en los últimos 7 días.'}</Nada>}
      {(d.errores_pag || []).length ? <Bt k="f" aria-expanded={todo} onClick={() => setTodo(!todo)}>{todo ? 'Ver menos' : 'Abrir el registro completo'}</Bt> : null}</Caja>
  );
}

const ROLS = { dueno: 'el dueño', admin: 'un admin', dlx: 'Dlx' };
function Cambios({ D }) {
  const { d, liga } = D, [t, setT] = useState('eq'), [s, setS] = useState(null), [todos, setTodos] = useState(false), [seg, dos] = useDosToques(), [msg, setMsg] = useState('');
  const trae = (c) => pide('dueno-socios', c || {}).then((j) => { if (j.ok) { setS(j); setMsg(c ? 'Listo.' : ''); } else if (c) setMsg(porque(j)); else setS({ error: porque(j) }); });
  useEffect(() => { if (t === 'sv' && !s) trae(); }, [t]); // eslint-disable-line react-hooks/exhaustive-deps
  const vistos = new Set(), H = (d.ajustes_hist || []).map((x) => { const p = !vistos.has(x.cual); vistos.add(x.cual); return [x, p]; }), n = todos ? 80 : 4;
  const val = (v) => { const x = String(v == null ? '' : v), cn = (s && s.canales) || {}; return !x ? 'nada' : x === 'no' || x === 'false' ? 'apagado' : x === 'true' ? 'prendido' : /^\d{15,25}$/.test(x) ? (cn[x] ? '#' + cn[x] : 'un canal') : limpiaT(x.replace(/"(\d{15,25})"/g, (m, i) => (cn[i] ? '#' + cn[i] : i))); };
  const que = (k) => limpiaT(NOMBRE_SOCIO[k] || (/^liga:/.test(k) ? 'Las batallas de la liga ' + k.slice(5) + ' (canal)' : k)).replace(' de Discord', ' del servidor');
  const P = Object.entries((s && s.paginas) || {}), xs = (s && s.xs) || [];
  const largo = t === 'eq' ? H.length : xs.length;
  return (
    <Caja t="Lo que se cambió"><Tab L={[['eq', 'El equipo'], ['sv', 'Los servidores']]} on={t} va={(k) => { setT(k); setTodos(false); }} et="Quién cambió qué" />
      {t === 'eq' ? (H.length ? <ul className="sf-fs">{H.slice(0, n).map(([x, p]) => <li key={x.t + x.cual}><div><b>{limpiaT(NOMBRE_AJ[x.cual] || x.cual)}</b><span>{x.por || 'Dlx'}, {haceD(x.t)}. {juntas(deA(x, liga).slice(0, 3).map(([k, de, a]) => (k ? k + ': ' : '') + 'de ' + limpiaT(de).replace(/^$/, 'nada') + ' a ' + limpiaT(a).replace(/^$/, 'nada')))}</span></div>
        {p ? <Bt k={cls('f', seg === x.t + x.cual && 'm')} disabled={!!D.ocup} onClick={() => dos(x.t + x.cual, () => D.guarda(x.cual, volverA(x.cual, x.antes), 'Listo, volvió a como estaba.', 'deshacer'))}>{seg === x.t + x.cual ? '¿Seguro?' : 'Deshacer'}</Bt> : null}</li>)}</ul> : <Nada>Todavía no hay cambios anotados.</Nada>)
        : !s ? <Cargando /> : s.error ? <Nada>{s.error}</Nada> : <>
          {P.some(([, p]) => p.pend || p.banner || p.desc || (p.redes || []).length) ? <><h4>Lo que puso cada uno en su página</h4><ul className="sf-fs">{[].concat(...P.map(([sv, p]) => [
            p.pend && [sv, 'Un banner por revisar', p.pend, 'aprobar', 'Aprobar'], p.pend && [sv, 'Ese banner no va', '', 'rechazar', 'No va'], p.banner && [sv, 'Su banner', p.banner, 'quitar_banner', 'Sacarlo'],
            p.desc && [sv, '«' + p.desc + '»', '', 'quitar_desc', 'Sacarlo'], (p.redes || []).length && [sv, 'Sus redes: ' + juntas(p.redes.map(([k]) => k)), '', 'quitar_redes', 'Sacarlas']].filter(Boolean)))
            .map(([sv, x, l, a, b]) => { const k = sv + a; return <li key={k}><Lo sv={sv} /><div><b>{siglaDe(sv)}</b><span>{x}{l ? <>. <a href={l} target="_blank" rel="noopener noreferrer">Verlo</a></> : null}</span></div><Bt k={cls('f', seg === k && 'm')} onClick={() => (a === 'aprobar' ? trae({ sv, accion: a }) : dos(k, () => trae({ sv, accion: a })))}>{seg === k ? '¿Seguro?' : b}</Bt></li>; })}</ul><h4>Sus cambios</h4></> : null}
          {msg ? <p role="status">{msg}</p> : null}
          {xs.length ? <ul className="sf-fs">{xs.slice(0, n).map((x, i) => <li key={x.t + x.que + i}><Lo sv={x.sv} /><div><b>{siglaDe(x.sv)}: {que(x.que)}</b><span>{x.n || ROLS[x.rol] || 'Alguien'}{x.rol === 'admin' && x.n ? ', admin' : ''}, {haceD(x.t)}. De {val(x.antes)} a {val(x.despues)}</span></div></li>)}</ul> : <Nada>Nadie tocó nada desde el panel de su servidor.</Nada>}</>}
      {largo > 4 ? <Bt k="f" aria-expanded={todos} onClick={() => setTodos(!todos)}>{todos ? 'Ver menos' : 'Ver todos (' + mil(largo) + ')'}</Bt> : null}</Caja>
  );
}

const DONDE_AJ = { pase_sorteo: 'amano/sorteos' };
function AMano({ D }) {
  const L = programado(D.aj, D.liga);
  if (!L.length) return null;
  return <Caja t="Lo que pusiste a mano"><p>Si algo se comporta raro, casi siempre es una de estas.</p><ul className="sf-fs">{L.map(([t, x, a, anc]) => <li key={t}><div><b>{t}</b><span>{x[0].toUpperCase() + x.slice(1)}</span></div><Bt k="f" onClick={() => D.va(anc === 'aj-sorteo' && D.hay.amano ? DONDE_AJ.pase_sorteo : a === 'servidores' ? 'ajustes/servidores' : 'ajustes/pagina')}>Ver</Bt></li>)}</ul></Caja>;
}

function Avisos({ l, S }) {
  const [v, setV] = useState(logsVistos), [n, setN] = useState(5), xs = ((l && l.xs) || []).filter((x) => !v.includes(x.id));
  const ver = (id) => { const y = v.concat(id).slice(-200); setV(y); try { localStorage.setItem(LOGS_VISTO, JSON.stringify(y)); } catch (e) { /* sin guardar: vuelve al recargar */ } };
  const P = Object.entries((S && S.permisos) || {});
  return (
    <Caja t="Lo que avisó el bot">{!l ? <Cargando /> : l.error ? <Nada>No se pudo leer lo que avisó el bot.</Nada> : xs.length ? <ul className="sf-fs">{xs.slice(0, n).map((x) => <li key={x.id}><div><b>{limpiaT(x.tit)}</b><span>{x.nivel === 'rojo' ? <em className="no">Urgente</em> : <em>Para mirar</em>}, {haceD(x.t)}. <a href={'https://discord.com/channels/' + l.guild + '/' + l.canal + '/' + x.id} target="_blank" rel="noopener noreferrer">Ver mensaje</a></span>
      {(x.mas || []).length ? <Mas t="El detalle">{x.mas.map((m, i) => <p key={i} className="nu-ab">{limpiaT(m)}</p>)}</Mas> : null}</div><Bt k="f" onClick={() => ver(x.id)}>Ya lo vi</Bt></li>)}</ul> : <Nada>Nada pendiente de los últimos días.</Nada>}
      {xs.length > n ? <Bt k="f" onClick={() => setN(n + 15)}>Ver más ({mil(xs.length - n)})</Bt> : null}
      {P.length ? <><h4>Permisos que le faltan al bot</h4><ul className="sf-hl o">{P.map(([sv, q]) => <li key={sv}><b>{siglaDe(sv)}</b><span>{juntas(q)}</span></li>)}</ul></> : null}</Caja>
  );
}

const TXA = { 'El mapa en vivo': 'Las piezas y qué anda', 'La Lista de Raperos': 'La lista de todos, fila por fila', 'Las corridas del ciclo': 'Todas las revisiones', Cloudflare: 'Donde vive la página' };
const NMA = { 'La Lista de Raperos': 'La lista de raperos', 'Las corridas del ciclo': 'Las revisiones' };
const Atajos = () => <Caja t="Atajos"><div className="sf-do dos">{ATAJOS.map(([t, u]) => <button key={t} type="button" onClick={() => window.open(u, '_blank', 'noopener')}><b>{NMA[t] || t}</b><span>{TXA[t] || ''}</span></button>)}</div></Caja>;

/** Cómo entraron las llaves: solas, por las reglas, o con ayuda de alguien */
function Llaves({ S }) {
  if (!S || !(S.semanas || []).length) return <Nada>Todavía no hay números. Llegan con la próxima revisión.</Nada>;
  const C = S.semanas.filter((w) => !w.en_curso), w = C[C.length - 1], A = C.slice(-5, -1).filter((x) => x.eventos), prom = (f) => (A.length ? Math.round(A.reduce((t, x) => t + f(x), 0) / A.length) : null);
  const sin = (x) => pctLl(sinAyuda(x), x.eventos) || 0, rango = (x) => corto(x.desde) + ' al ' + corto(masDias(x.hasta, -1)), a = S.ahora || {}, dec = a.decidir || {}, svs = {};
  C.slice(-5).forEach((x) => Object.entries(x.sv || {}).forEach(([sv, c]) => { const s = svs[sv] = svs[sv] || { eventos: 0, solo: 0, reglas: 0, org: 0, persona: 0, abierta: 0, nopub: 0 }; Object.keys(s).forEach((k) => { s[k] += c[k] || 0; }); }));
  const F = Object.entries(svs).filter(([, s]) => s.eventos || s.nopub).sort((x, y) => y[1].eventos - x[1].eventos);
  const fila = (t, f, u = '') => { const y = prom(f), x = f(w); return [t, mil(x) + u, y == null ? 'sin dato' : mil(y) + u]; };
  return (
    <>{w && w.eventos ? <><p>La semana del {rango(w)}, contra el promedio de las 4 de antes. «Sin ayuda» quiere decir que entró sola, por las reglas o porque contestó el organizador.</p>
      <Tabla et="Cómo entraron las llaves la semana pasada" H={['', 'Esa semana', 'Las 4 de antes']} L={[fila('Eventos', (x) => x.eventos), fila('Sin ayuda', sin, ' %'), fila('Con ayuda de alguien', (x) => pctLl(x.persona, x.eventos) || 0, ' %'), fila('Con pregunta abierta', (x) => x.abierta || 0), fila('Contadas de nuevo', (x) => x.recalculados || 0)]} /></> : <p>La semana que terminó no cargó ninguna llave.</p>}
      <p>Ahora hay sin contestar {pl(dec.evento || 0, 'evento', 'eventos')}, {pl(dec.batalla || 0, 'batalla', 'batallas')} y {pl(dec.nombre || 0, 'nombre', 'nombres')}. {pl(a.esperan || 0, 'llave espera', 'llaves esperan')} sin sumar{a.esperan_campeon ? ', ' + mil(a.esperan_campeon) + ' porque no dicen quién ganó' : ''}.{a.duplicados ? ' Y ' + pl(a.duplicados, 'evento puede estar contado', 'eventos pueden estar contados') + ' dos veces.' : ''}</p>
      <h4>Semana por semana</h4><Tabla et="Cómo entraron las llaves, por semana" H={['', 'Eventos', ...SEM_CAT.map((x) => x[1]), 'Sin ayuda', 'De nuevo', 'No cuenta', 'Sin campeón', 'Esperan', 'Finales contestadas']}
        L={S.semanas.slice().reverse().map((x) => [rango(x) + (x.en_curso ? ', va' : ''), mil(x.eventos), ...SEM_CAT.map(([k]) => mil(x[k] || 0)), x.eventos ? sin(x) + ' %' : 'sin dato', mil(x.recalculados || 0), mil(x.no_cuenta || 0), mil(x.sin_campeon || 0), mil(x.esperan || 0),
          x.finales && (x.finales.preg || x.finales.nopub) ? mil(x.finales.cont) + ' de ' + mil(x.finales.preg) + (x.finales.nopub ? ', ' + mil(x.finales.nopub) + ' sin permiso' : '') : 'ninguna'])} />
      {F.length ? <><h4>Por servidor, las últimas 5 semanas</h4><Tabla et="Cómo entraron las llaves, por servidor" H={['', 'Eventos', 'Sin ayuda', 'Con alguien', 'Abiertas', 'No pudo preguntar']} L={F.map(([sv, s]) => [<PrimeraSv key="s" sv={sv} />, mil(s.eventos), s.eventos ? mil(sinAyuda(s)) + ' (' + pctLl(sinAyuda(s), s.eventos) + ' %)' : 'ninguna', mil(s.persona), mil(s.abierta), mil(s.nopub)])} /></> : null}</>
  );
}
function Cambiadas({ C }) {
  const L = Object.entries((C && C.eventos) || {}).map(([n, e]) => [n, e, (e.cambios || [])[(e.cambios || []).length - 1] || {}]).sort((a, b) => String(b[2].t || '').localeCompare(String(a[2].t || '')));
  if (!L.length) return <Nada>Ninguna. Cuando una llave que ya sumó cambia, se vuelve a contar sola y aparece aquí.</Nada>;
  const g = (xs, s) => juntas(xs.slice(0, 6).map((x) => x[0] + ' ' + s + mil(Math.abs(Number(x[1]) || 0))));
  return (
    <ul className="sf-fs">{L.slice(0, 20).map(([n, e, c]) => <li key={n}><Lo sv={e.sv} /><div><b>{limpiaT(e.nombre) || 'Sin título'} (#{n})</b><span>{siglaDe(e.sv)}, {corto(e.fecha)}. {c.otro_mensaje ? 'Llegó otro mensaje' : 'La editaron'}{c.t ? ' ' + haceD(c.t) : ''}{(e.cambios || []).length > 1 ? ', ' + e.cambios.length + ' cambios' : ''}{e.pend ? '. Todavía no se avisó' : ''}.
      {(c.gana || []).length ? ' Suman: ' + g(c.gana, '+') + '.' : ''}{(c.pierde || []).length ? ' Bajan: ' + g(c.pierde, '−') + '.' : ''}{(c.bat || []).slice(0, 4).map((x) => ' ' + x[0] + ', ' + x[1] + ': ganaba ' + (x[2] || 'nadie') + ', ahora ' + (x[3] || 'nadie') + '.')}</span></div>{e.link ? <AB href={e.link}>La llave</AB> : null}</li>)}</ul>
  );
}
function Organizadores({ D }) {
  const o = D.d.organizadores, evd = ((D.d.chat || {}).evd) || {}, F = (o && o.sv) || [], fin = (o && o.org) || [];
  const L = Array.isArray(F) ? F : Object.entries(F).map(([sv, x]) => Object.assign({ sv }, x));
  if (!L.length) return <Nada>Todavía no hay finales preguntadas a los organizadores.</Nada>;
  return (
    <><p>Cuando una llave no dice quién ganó, ULAYA le pregunta al organizador. Esto es lo que contestaron.</p>
      <Tabla et="Lo que contestaron los organizadores, por servidor" H={['', 'Preguntas', 'Contestadas', 'Tardan', 'Sin permiso', 'Nadie en 2 días']} L={L.map((x) => [<PrimeraSv key="s" sv={x.sv} />, mil(x.batallas || 0), mil(x.contestadas || 0) + ' (' + cien(x.contestadas || 0, x.batallas || 0) + ' %)', x.tarda_min == null ? 'sin dato' : x.tarda_min < 60 ? pl(Math.round(x.tarda_min), 'minuto', 'minutos') : pl(Math.round(x.tarda_min / 60), 'hora', 'horas'), mil(x.sin_permiso || 0), mil(x.nadie48 || 0)])} />
      {Object.entries(evd).some(([, x]) => x && x.error === 'permiso') ? <p>Al bot le falta el permiso de crear eventos en {juntas(Object.entries(evd).filter(([, x]) => x && x.error === 'permiso').map(([sv]) => siglaDe(sv)))}.</p> : null}
      {fin.length ? <><h4>Quién contesta</h4><Tabla et="Lo que contestó cada organizador" H={['', 'Preguntas', 'Contestadas']} L={fin.slice(0, 40).map((x) => [<span key="n">{limpiaT(x.n)} <small>{siglaDe(x.sv)}</small></span>, mil(x.batallas || 0), mil(x.contestadas || 0)])} /></> : null}</>
  );
}
const TONO = { claro: 'Lo tuvo claro', medio: '«Para mí»', parejo: 'Muy parejo', replica: 'Pidió réplica' };
function Ulaya({ D }) {
  const [j, setJ] = useState(null);
  useEffect(() => { let v = true; pide('dueno-jurado').then((x) => { if (v) setJ(x); }); return () => { v = false; }; }, []);
  if (!j) return <Cargando t="Leyendo lo que opinó ULAYA" />;
  if (!j.ok) return <Nada>{porque(j)}</Nada>;
  const t = j.total || {}, a = j.aprende || {}, v = a.vigente, ex = (v && v.examen) || {}, pe = v ? (v.pesos || []).filter((x) => Math.abs(x[1]) >= 0.05).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1])).slice(0, 4) : [], pc = (x, y) => (y ? cien(x, y) + ' %' : 'sin dato'), SV = Object.entries(j.sv || {}).sort((x, y) => y[1].opino - x[1].opino);
  return (
    <><p>ULAYA dice quién gana cada batalla antes de que lo diga el organizador, por cómo reaccionó la llamada. Son los últimos 30 días. Se apaga por servidor en Ajustes.</p>
      <Grandes L={[[mil(t.opino || 0), 'veces opinó'], [pc(t.acerto || 0, t.cerradas || 0), 'acertó, ' + mil(t.acerto || 0) + ' de ' + mil(t.cerradas || 0)], [mil(t.si || 0), 'de acuerdo, y ' + mil(t.no || 0) + ' que no']]} />
      <p>{pl(t.com || 0, 'comentario', 'comentarios')}. {pl(t.tardias || 0, 'llegó tarde', 'llegaron tarde')}, {mil(t.sin_res || 0)} sin resultado en la llave, {mil(t.vencidas || 0)} sin salir, {mil(t.apagadas || 0)} donde está apagada, {mil(t.sin_batalla || 0)} que no se ubicaron en una llave, {pl(t.calladas || 0, 'empate', 'empates')} sin reacciones y {pl(t.replicas || 0, 'réplica', 'réplicas')} que no cuentan.</p>
      {SV.length ? <><h4>Por servidor</h4><Tabla et="ULAYA por servidor" H={['', 'Opinó', 'Acertó', 'De acuerdo', 'No', 'Comentarios', 'Tarde']} L={SV.map(([sv, x]) => [<PrimeraSv key="s" sv={sv} />, mil(x.opino), pc(x.acerto, x.cerradas), mil(x.si), mil(x.no), mil(x.com), mil(x.tardias)])} /></> : null}
      {Object.keys(j.tono || {}).length ? <><h4>Según cómo lo dijo</h4><Tabla et="ULAYA según cómo lo dijo" H={['', 'Acertó', 'De acuerdo', 'No']} L={Object.entries(j.tono).map(([k, x]) => [TONO[k] || k, mil(x.acerto) + ' de ' + mil(x.cerradas), mil(x.si), mil(x.no)])} /></> : null}
      <h4>Cómo aprende</h4><p>{v ? <>Usa la versión {v.version}, desde el {corto(diaDe(v.t))}. En su examen, con {pl(ex.n || 0, 'batalla nueva', 'batallas nuevas')}, acertó {cien((ex.acierto || 0) * 100, 100)} % y la anterior {cien((ex.base_acierto || 0) * 100, 100)} %. Aprendió de {pl(v.n_entreno || 0, 'batalla', 'batallas')}. Cada lunes vuelve a estudiar y, si acierta más, cambia sola.</>
        : <>Todavía vota por quién hizo reaccionar más a la llamada. Lleva {mil(a.con_resultado || 0)} de {mil(a.minimo || 100)} batallas con resultado para aprender sola.</>} {mil(a.con_senales || 0)} tienen todos los datos.{pe.length ? ' Lo que más le pesa: ' + juntas(pe.map(([f, w]) => (ULAYA_SENAL[f] || f) + (w > 0 ? '' : ' (en contra)'))) + '.' : ''}{(a.historia || []).length > 1 ? ' Versiones: ' + juntas(a.historia.map((h) => (h.version === 'formula' ? 'la primera' : h.version + ', ' + cien((h.acierto || 0) * 100, 100) + ' %'))) + '.' : ''}</p>
      {(j.comentarios || []).length ? <><h4>Lo que le dijeron</h4><ul className="sf-fs">{j.comentarios.slice(0, 20).map((c, i) => <li key={i}><div><b>{c.bat ? (c.bat.lados || []).map(limpiaT).join(' vs. ') : 'Una batalla'}{c.voto === 'si' ? ': de acuerdo' : c.voto === 'no' ? ': no está de acuerdo' : ''}</b><span className="nu-ab">{c.texto}</span><span>{haceD(c.t)}{MARCA_J[c.marca] ? ', ' + MARCA_J[c.marca] : ''}. <a href={'https://discord.com/users/' + c.quien} target="_blank" rel="noopener noreferrer">Quién fue</a></span></div></li>)}</ul></> : null}
      {(j.ultimas || []).length ? <><h4>Las últimas batallas</h4><Tabla et="Las últimas batallas en que opinó ULAYA" H={['', 'Dijo', 'Pasó', 'Sí y no', 'Cómo quedó']} L={j.ultimas.slice(0, 20).map((x) => [<span key="b">{(x.lados || []).map(limpiaT).join(' vs. ')} <small>{siglaDe(x.sv)}</small></span>, x.replica ? 'réplica' : limpiaT(x.dijo) || 'nada', juntas((x.real || []).map(limpiaT)) || 'sin dato', mil(x.si || 0) + ' y ' + mil(x.no || 0), x.estado === 'cerrada' ? (x.acerto === 1 ? 'acertó' : x.replica ? 'no cuenta' : 'no acertó') : ESTADO_J[x.estado] || 'esperando'])} /></> : null}</>
  );
}

//: 30/12/2026, Dlx: «muy importante, organizado». Era una página de 5.800 px en el celular; ahora son cuatro partes, y arriba siempre si algo falla
const SIS = [['', 'Cómo está'], ['hacer', 'Hacer algo'], ['gasto', 'Lo que se gasta'], ['historial', 'Lo que pasó'], ['herramientas', 'Herramientas']];
export default function Sistema({ D, partes = [] }) {
  usarCss('n-dash-numeros', css);
  const { d } = D, todo = !!d.sistema, q = useCuotas(todo), l = useLogs(todo), LL = useSaludLl(todo), s = d.sistema || {}, en = SIS.some((x) => x[0] === partes[0]) ? partes[0] : '';
  if (!todo) return <div className="sf-an"><Estado D={D} q={null} /></div>;
  return (
    <div className="sf-an">{en ? <div className="sis-co"><Estado D={D} q={q || null} /></div> : <Estado D={D} q={q || null} />}
      <Tab L={SIS} on={en} va={(k) => D.va('sistema' + (k ? '/' + k : ''))} et="Partes del sistema" />
      {en ? null : <><div className="sf-g2"><Partes d={d} q={q} logs={l} /><Revisiones d={d} /></div><Errores d={d} /></>}
      {en === 'hacer' ? <>{D.ve('ajustes') ? <Callar D={D} /> : null}<div className="sf-g2"><Hacer D={D} /><Atajos /></div><AMano D={D} /></> : null}
      {en === 'gasto' ? <Gasto q={q} /> : null}
      {en === 'herramientas' ? <Herramientas D={D} /> : null}
      {en === 'historial' ? <><div className="sf-g2"><Cambios D={D} /><Avisos l={l} S={LL && LL.s} /></div><Caja t="Más del sistema">
        <Mas t="Cómo entran las llaves">{LL ? <Llaves S={LL.s} /> : <Cargando />}</Mas>
        <Mas t="Llaves que cambiaron después de sumar">{LL ? <Cambiadas C={LL.c} /> : <Cargando />}</Mas>
        <Mas t="Qué contestan los organizadores"><Organizadores D={D} /></Mas>
        <Mas t="Cómo le va a ULAYA opinando"><Ulaya D={D} /></Mas>
        <Mas t="Los avisos a la gente"><Grandes L={[[mil(s.suscripciones || 0), 'aparatos con la campana prendida'], [mil((s.ultimas_24h || {}).enviados || 0), 'envíos en 24 horas'], [mil(d.sesiones || 0), 'cuentas con la sesión abierta']]} />
          <p>{(s.ultimas_24h || {}).avisos != null ? pl(s.ultimas_24h.avisos, 'aviso distinto', 'avisos distintos') + ' en 24 horas. ' : ''}{(s.disparador || {}).ultimo ? 'La revisión automática se pidió por última vez ' + haceD(s.disparador.ultimo.t) + (s.disparador.ultimo.ok === false ? ', y falló.' : '.') : ''}{s.ultimo_error ? ' El último error del bot, ' + haceD(s.ultimo_error.t) + ': ' + limpiaT(s.ultimo_error.error) : ''}</p></Mas>
      </Caja></> : null}</div>
  );
}

