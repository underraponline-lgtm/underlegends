// 🛠️ MODS en la página nueva (28/12/2026): Corregir, Mirar, Probar y Registro, con el dibujo del artifact (`corregir()`, `mirar()`, `probar()`
// y `registro()` de `staff.html`) y lo que Mods ya hace (web/src/mods*.jsx). ⚠️ Lo que se ve no da permisos: quién puede lo decide el Worker en
// cada pedido (bot/mods_accion.js), y lo que se corrige queda anotado con el nombre de quien lo hizo.
import { useEffect, useMemo, useState } from 'react';
import { DUENO, limpio, siglaDe, utc } from '../../liga.js';
import { anotarMods, deshechaMods, ponerMod, rehechaMods, prendidosMods, useHistorialMods, useModsEstado } from '../../mods.js';
import { ponerBotonMods, useBotonMods, useDeLiga } from '../../mods_herramientas.jsx';
import { ERR_MODS } from '../../mods_persona.jsx';
import { pedirLlave, pedirMods, pedirStaff } from '../../panelsocio.js';
import { abrirDePrueba, abrirMomento } from '../../drops.jsx';
import { clavesDe } from '../../estilo_claves.js';
import { FESTEJOS, HORAS } from '../../mods_pag.jsx';
import { escena } from '../piezas.jsx';
import { Bt, Caja, Cargando, Ini, cls, mil, pl, useDosToques } from './dash_nucleo.jsx';

const W = window;
const RAREZAS = ['Común', 'Raro', 'Épico', 'Mítico', 'Legendario'];
const sinAc = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const cuando = (t) => new Date(t).toLocaleString('es', { timeZone: 'America/New_York', weekday: 'long', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });
/** Lo mismo en la página de hoy, en otra pestaña y con los lápices prendidos: ahí viven los de cada llave, liga y perfil */
const conLapiz = (ruta) => W.open('/freestyle-rap/' + ruta + '?nueva=0&mods=lapices', '_blank', 'noopener');

/** Elegir a una persona: escribes y salen cuatro */
export function Quien({ liga, t, v, pon }) {
  const [q, setQ] = useState('');
  const L = useMemo(() => {
    const tb = (liga.d.tabla || []), s = sinAc(q).trim();
    const xs = s ? tb.filter((x) => sinAc(x.n).includes(s)).sort((a, b) => sinAc(b.n).startsWith(s) - sinAc(a.n).startsWith(s)) : tb;
    const e = v && !s ? tb.find((x) => x.k === v) : null;
    return (e ? [e, ...xs.filter((x) => x !== e)] : xs).slice(0, 4);
  }, [liga, q, v]);
  return (
    <div className="sf-bp"><label className="sf-in2"><span>{t}</span><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Escribe un nombre" /></label>
      <div className="sf-op g">{L.map((g) => <button key={g.k} type="button" aria-pressed={v === g.k} onClick={() => pon(g.k, limpio(g.n))}><Ini k={g.k} n={g.n} z={32} /><span>{limpio(g.n)}<small>{siglaDe(g.sv)}</small></span></button>)}{L.length ? null : <p>Nadie con ese nombre.</p>}</div></div>
  );
}

const Luz = ({ on, t, d, pon }) => <button type="button" className={cls('sf-lu', on && 'on')} role="switch" aria-checked={!!on} onClick={() => pon(!on)}><b className="gr">{t}</b><span>{d}</span><i className="gr">{on ? 'Sí' : 'No'}</i></button>;

function Moderar({ liga }) {
  const [k, setK] = useState(''), [n, setN] = useState(''), [e, setE] = useState(null), [msg, setMsg] = useState(''), [va, setVa] = useState(false), [seg, dos] = useDosToques(), [por, setPor] = useState('');
  useEffect(() => {
    if (!k) return undefined;
    let vivo = true; setE(null); setMsg('');
    pedirMods('persona', 'ver', { k }).then((j) => { if (vivo) setE(j || { error: 'red' }); });
    return () => { vivo = false; };
  }, [k]);
  const err = (j) => ERR_MODS[j && j.error] || 'No se pudo. Prueba de nuevo.';
  const haz = (que, accion, tx, hecho, extra) => {
    setVa(true); setMsg('');
    pedirMods(que, accion, Object.assign({ k }, extra || {}, hecho && por.trim() ? { por: por.trim() } : {})).then((j) => {
      setVa(false);
      if (!j || !j.ok) { setMsg(err(j)); return; }
      setE(j); setMsg(tx); if (hecho) setPor('');
      if (hecho) anotarMods({ t: Date.now(), que: hecho, donde: 'Perfil, ' + n, ruta: '#/r/' + encodeURIComponent(k), deshacer: Object.assign({ tipo: 'persona', que, k }, extra || {}) });
    }).catch(() => { setVa(false); setMsg(err(null)); });
  };
  const s = e && e.silencio, fo = (e && e.foto) || {}, fr = (e && e.frase) || {}, no = !e || e.error || e.staff;
  const op = [
    ...(s ? [['Quitarle el silencio', () => haz('silencio', 'quitar', 'Ya puede comentar.')]]
      : [1, 7, 30].map((d) => ['Silenciar ' + pl(d, 'día', 'días'), () => haz('silencio', 'poner', n + ' no comenta por ' + pl(d, 'día', 'días') + '.', 'Silenciaste a ' + n, { dias: d })])),
    fo.mods ? ['Devolver su foto', () => haz('foto', 'poner', 'Su foto vuelve en unos minutos.')] : ['Quitar su foto', () => haz('foto', 'quitar', 'Su foto se va en unos minutos.', 'Quitaste la foto de ' + n)],
    fr.mods ? ['Devolver su frase', () => haz('frase', 'poner', 'Su frase volvió.')] : ['Quitar su frase', () => haz('frase', 'quitar', 'Su frase salió del perfil.', 'Quitaste la frase de ' + n), !fr.txt],
  ];
  const nota = msg ? msg + ' ' : !k ? 'Primero elige a quién. ' : !e ? 'Mirando cómo está. ' : e.error ? err(e) + ' ' : e.staff ? ERR_MODS.staff + ' ' : s ? 'En silencio hasta el ' + cuando(s.hasta) + ', lo puso ' + s.por + '. ' : fr.txt ? 'Su frase: «' + fr.txt + '». ' : '';
  return (
    <Caja t="Moderar a alguien"><Quien liga={liga} t="¿A quién?" v={k} pon={(a, b) => { setK(a); setN(b); }} />
      <label className="sf-in2"><span>¿Por qué?</span><input value={por} maxLength={140} onChange={(ev) => setPor(ev.target.value)} placeholder="Le llega a esa persona" /></label>
      <div className={cls('sf-op g3', no && 'no')}>{op.map(([t, f, x]) => <button key={t} type="button" disabled={!!no || va || !!x} onClick={() => dos(k + t, f)}>{seg === k + t ? '¿Seguro?' : t}</button>)}</div>
      <p className="sf-es" aria-live="polite">{nota}Silenciado no puede comentar ni publicar. Sí puede competir.</p></Caja>
  );
}

function Avisos({ liga }) {
  const xs = useMemo(() => {
    const ah = Date.now(), y = new Set();
    return liga.proximos().filter((e) => e && e.cuando && utc(e.cuando) > ah).sort((a, b) => utc(a.cuando) - utc(b.cuando))
      .map((e) => ({ e, ids: clavesDe(e).filter((x) => String(x).startsWith('a:')) })).filter((x) => x.ids.length && !y.has(x.ids[0]) && y.add(x.ids[0])).slice(0, 6);
  }, [liga]);
  const [st, setSt] = useState({}), [msg, setMsg] = useState('');
  useEffect(() => { let vivo = true; xs.forEach((x) => pedirMods('aviso', 'ver', { ids: x.ids }).then((j) => { if (vivo) setSt((s) => Object.assign({}, s, { [x.ids[0]]: j })); })); return () => { vivo = false; }; }, [xs]);
  const pon = (x, pausar) => {
    const n = limpio(x.e.nombre || x.e.n || 'un evento'); setMsg('');
    setSt((s) => Object.assign({}, s, { [x.ids[0]]: Object.assign({}, s[x.ids[0]], { va: 1 }) }));
    pedirMods('aviso', pausar ? 'pausar' : 'reanudar', { ids: x.ids }).then((j) => {
      setSt((s) => Object.assign({}, s, { [x.ids[0]]: j && j.ok ? j : Object.assign({}, s[x.ids[0]], { va: 0 }) }));
      if (!j || !j.ok) { setMsg(ERR_MODS[j && j.error] || 'No se pudo. Prueba de nuevo.'); return; }
      setMsg(pausar ? n + ': no sale ningún aviso más. Si se cancela o cambia de hora, eso sí se avisa.' : n + ': sus avisos vuelven a salir.');
      if (pausar) anotarMods({ t: Date.now(), que: 'Pausaste el aviso de «' + n + '»', donde: 'Eventos, ' + siglaDe(x.e.sv), ruta: '#/eventos', deshacer: { tipo: 'aviso', ids: x.ids } });
    });
  };
  return (
    <Caja t="Pausar un aviso"><p>Deja de sonar en la campana de la gente.</p>
      {xs.length ? <ul className="sf-fs">{xs.map((x) => { const s = st[x.ids[0]], p = s && s.pausado, no = !s || s.va || s.error; return <li key={x.ids[0]}><div><b>{limpio(x.e.nombre || x.e.n || 'Evento')}</b><span>{p ? <em>En pausa</em> : siglaDe(x.e.sv) + ', ' + cuando(utc(x.e.cuando))}</span></div><Bt k="f" disabled={!!no} onClick={() => pon(x, !p)}>{p ? 'Reanudar' : 'Pausar'}</Bt></li>; })}</ul>
        : <p>Todavía no hay eventos anunciados con aviso.</p>}<p className="sf-es" aria-live="polite">{msg}</p></Caja>
  );
}

const PRUEBA = [['Norte', 'Vidrio', 0], ['Lápiz', 'Cobre', 1], ['Tinta', 'Marea', 1]];
function Corregir({ D, M, deLiga, boton }) {
  const { liga, owner, jefe } = D, corrige = owner || deLiga, [g, setG] = useState({}), [lz, setLz] = useState('');
  const ult = useMemo(() => liga.llavesPorFecha()[0], [liga]), liG = (r) => () => conLapiz(r);
  const donde = [
    corrige ? ['Cualquier llave', 'Ganador, nombres, si cuenta', liG('eventos')] : null, corrige ? ['Ligas', 'Puntos y resultados', liG('ligas')] : null, jefe ? ['Crews', 'Lo mismo que su líder', liG('crews')] : null,
    jefe ? ['Competencias', 'Cruces y ganadores', liG('competencias')] : null, corrige ? ['Publicaciones', 'Ocultar o fijar 3 días', liG('publicaciones')] : null, owner ? ['Perfiles', 'Quién es quién', liG('ranking')] : null,
    owner ? ['Eventos de estilo', 'Qué estilo vale', liG('eventos')] : null, owner ? ['Comentarios', 'Borrar uno', liG('publicaciones')] : null, owner ? ['El panel de un servidor', 'Entrar a cualquiera', () => D.ir('panel')] : null,
  ].filter(Boolean);
  return (
    <>
      <div className="sf-lus">{corrige || jefe ? <Luz on={!!M.lapices} t="Lápices" d="Uno al lado de cada dato que puedes corregir" pon={(x) => ponerMod('lapices', x)} /> : null}<Luz on={boton} t="El lápiz flotante" d="En las páginas donde puedes hacer algo" pon={ponerBotonMods} /></div>
      {corrige ? <div className="sf-g2"><Moderar liga={liga} /><Avisos liga={liga} /></div> : <Caja t="Lo tuyo está en el Dashboard"><p>Con tu rol contestas pedidos y revisas imágenes y videos. Corregir una llave es de un moderador.</p><div className="sf-bs"><Bt k="v" onClick={() => D.va('decisiones')}>Ir a Decisiones</Bt></div></Caja>}
      <div className="sf-g2 m">{corrige ? <section className="sf-c w sf-lz"><h3 className="gr">Corrige donde lo ves</h3><p>Esto es una prueba, no cambia nada. Toca a quien pasó y listo.</p>
        <ul className="sf-mb">{PRUEBA.map(([a, b, x], i) => { const G = g[i] === undefined ? x : g[i]; return <li key={a}>{[a, b].map((n, j) => <button key={n} type="button" className={G === j ? 'g' : undefined} disabled={!M.lapices} aria-pressed={G === j} onClick={() => { setG(Object.assign({}, g, { [i]: j })); setLz('Pasó ' + n + '. Así de fácil.'); }}><b>{n}</b><span>{G === j ? 'Pasó' : M.lapices ? 'Tocar si pasó' : ''}</span></button>)}</li>; })}</ul>
        {ult ? <div className="sf-bs"><Bt k="n" disabled={!M.lapices} onClick={liG('llave/' + encodeURIComponent(ult.n))}>Ir al siguiente lápiz</Bt></div> : null}<p className="sf-es" aria-live="polite">{lz || (M.lapices ? 'Se guarda al tocar.' : 'Los lápices están apagados.')}</p></section> : null}
        <section className={cls('sf-c sf-emm', !boton && 'no')}><i aria-hidden="true">M</i><h3 className="gr">Lo que abre el lápiz flotante</h3><p>{boton ? 'Está abajo, junto a la radio y ULAYA.' : 'Está apagado. Préndelo y sale en las páginas.'}</p><div className="sf-bs">{jefe ? <Bt k="f" onClick={() => D.va('mods/mirar')}>Ver como otro</Bt> : null}<Bt k="f" onClick={() => D.va('mods/registro')}>Lo último que hiciste</Bt><Bt k="f" disabled={!prendidosMods(M)} onClick={() => ponerMod(null)}>Apagar todo</Bt></div></section></div>
      {donde.length ? <Caja t="Qué se corrige y dónde"><ul className="sf-do">{donde.map(([a, b, f]) => <li key={a}><button type="button" onClick={f}><b>{a}</b><span>{b}</span></button></li>)}</ul></Caja> : null}
    </>
  );
}

function Mirar({ D, M }) {
  const { liga, owner } = D, [ver, setVer] = useState(M.vista || ''), [hora, setHora] = useState(M.hora ? String(M.hora) : ''), [otra, setOtra] = useState(''), [idi, setIdi] = useState('es'), [per, setPer] = useState(''), [perN, setPerN] = useState('');
  const HS = useMemo(HORAS, []), de = (HS.find((x) => x[0] === hora) || [])[0];
  const FR = ['Hoy, a esta hora', 'Un viernes a las 10 PM', 'El último día de la temporada', 'La noche de la gala'], TI = ['Ahora', 'Viernes, 10 PM', 'Cierre de la temporada', 'La gala'];
  const abre = () => {
    const v = hora === 'otra' ? (otra ? Date.parse(otra + ':00-05:00') : '') : hora ? Number(hora) : '';
    if (ver) ponerBotonMods(true); // sin el lápiz flotante no habría cómo volver
    const en = (() => { try { return localStorage.getItem('lg:lang') === 'en'; } catch (e) { return false; } })() ? 'en' : 'es';
    D.ir(ver === 'persona' && per ? 'r/' + encodeURIComponent(per) : ''); ponerMod('vista', ver === 'persona' ? 'usuario' : ver); ponerMod('hora', v);
    if (idi !== en) W.location.href = '/freestyle-rap/?lang=' + idi;
  };
  return (
    <>
      <section className="sf-mi"><img src={escena(liga, 'lluvia') || (liga.d.r2 || '') + '/web/ia-lluvia.webp'} alt="" /><div><p>Vas a ver la página como</p><h3 className="gr">{ver === 'persona' ? perN || 'una persona' : ver === 'usuario' ? 'alguien con cuenta' : ver ? 'alguien sin cuenta' : 'tú'}</h3><p>{hora === 'otra' ? (otra ? cuando(Date.parse(otra + ':00-05:00')) : 'Elige la fecha') : FR[HS.findIndex((x) => x[0] === de)] || 'La hora que elegiste'}, en {idi === 'en' ? 'inglés' : 'español'}.</p><Bt k="w g" disabled={hora === 'otra' && !otra} onClick={abre}>Abrir la página así</Bt></div></section>
      <div className="sf-g2"><Caja t="Quién mira"><div className="sf-op">{[['', 'Tú'], ['usuario', 'Con cuenta'], ['sincuenta', 'Sin cuenta'], ['persona', 'Una persona']].map(([k, t]) => <button key={t} type="button" aria-pressed={ver === k} onClick={() => setVer(k)}>{t}</button>)}</div>
        <div className="sf-ap" inert={ver !== 'persona'}><Quien liga={liga} t="Si es una persona, ¿quién?" v={per} pon={(a, b) => { setPer(a); setPerN(b); }} /></div><p>Los botones siguen siendo tuyos: si tocas algo, lo haces tú. Para volver, el lápiz flotante y «Apagar todo».</p>{prendidosMods(M) ? <div className="sf-bs"><Bt k="f" onClick={() => { ponerMod(null); setVer(''); setHora(''); }}>Apagar todo</Bt></div> : null}</Caja>
        <Caja t={owner ? 'Cuándo y en qué idioma' : 'En qué idioma'}>{owner ? <><div className="sf-op">{HS.map(([k], i) => <button key={TI[i]} type="button" aria-pressed={hora === k} onClick={() => setHora(k)}>{TI[i]}</button>)}<button type="button" aria-pressed={hora === 'otra'} onClick={() => setHora('otra')}>Otra fecha</button></div>
          <div className="sf-ap" inert={hora !== 'otra'}><label className="sf-in2"><span>Día y hora, del este</span><input type="datetime-local" value={otra} onChange={(e) => setOtra(e.target.value)} /></label></div></> : null}
          <div className="sf-op">{[['es', 'Español'], ['en', 'Inglés']].map(([k, t]) => <button key={k} type="button" aria-pressed={idi === k} onClick={() => setIdi(k)}>{t}</button>)}</div></Caja></div>
      {owner ? <Alguien liga={liga} ir={D.ir} /> : null}
    </>
  );
}

/** Lo de una persona, para contestar «¿por qué no me llegó?». Sólo Dlx: la puerta la pone el Worker */
function Alguien({ liga, ir }) {
  const [k, setK] = useState(''), [n, setN] = useState(''), [x, setX] = useState(null);
  useEffect(() => {
    if (!k) return undefined;
    let vivo = true; setX(null);
    pedirMods('alguien', 'ver', { k }).then((j) => { if (vivo) setX(j && j.ok ? j : { error: 1 }); });
    return () => { vivo = false; };
  }, [k]);
  const P = x && x.pase, T = x && x.tienda, av = (x && x.avisos) || [], tar = P ? [...(P.hoy || []), ...(P.semana || [])] : [];
  const F = x && x.ok && !x.sin_cuenta ? [['Pase', P ? (P.miembro ? 'Nivel ' + P.nivel + (P.premium ? ', con Premium' : '') + ', ' + mil(P.xp) + ' XP' : 'Todavía no lo tiene') : 'Sin datos'], ['Puntos', T && T.saldo != null ? mil(T.saldo) + ' y ' + pl(T.piezas, 'pieza', 'piezas') : 'Sin datos'],
    ['Drops', x.drops ? mil(x.drops.cerrados) + ' sin abrir' : 'Sin datos'], ['Tareas', tar.length ? tar.filter((t) => t.hecha).length + ' de ' + tar.length + ' hechas' : 'Ninguna'], ['Avisos', av.length ? av.length + ' los últimos. Vio ' + av.filter((a) => a.visto).length : 'Ninguno en su campana'],
    ...av.slice(0, 5).map((a, i) => [i ? '' : 'Último', '«' + a.titulo + '», ' + cuando(a.t) + (a.visto ? '' : ', sin ver')])] : [];
  return (
    <div className="sf-g2"><Caja t="Lo que tiene alguien"><p>Para contestar «¿por qué no me llegó?» sin pedirle una foto.</p><Quien liga={liga} t="¿De quién?" v={k} pon={(a, b) => { setK(a); setN(b); }} /></Caja>
      <Caja t={k ? n : 'Elige a alguien'}>{!k ? <p>Aquí sale su Pase, sus Puntos, sus Drops sin abrir y los avisos que le llegaron.</p> : !x ? <Cargando t="Buscando lo suyo" /> : x.error ? <p>No se pudo traer. Prueba de nuevo.</p> : x.sin_cuenta ? <p>Nunca entró con su cuenta: no tiene Pase, Puntos ni avisos.</p>
        : <ul className="sf-hl">{F.map(([a, b], i) => <li key={a + i}><b>{a}</b><span>{b}</span></li>)}</ul>}{k ? <div className="sf-bs"><Bt k="f" onClick={() => ir('r/' + encodeURIComponent(k))}>Ver su perfil</Bt></div> : null}</Caja></div>
  );
}

function Probar({ D, M }) {
  const { liga } = D, [drop, setDrop] = useState(''), [mal, setMal] = useState(''), niv = Number(M.paseN) || 14, img = (x) => (liga.d.r2 || '') + '/web/' + x + '.webp';
  // los tres seguidos, como cuando subes de rango: cada uno se cierra y abre el que sigue
  const mom = async (el) => { setMal(''); try { for (let i = 0; i < FESTEJOS.length; i++) await abrirMomento(el, Object.assign({ botones: [{ txt: i < FESTEJOS.length - 1 ? 'Siguiente' : 'Listo', blanco: true }] }, FESTEJOS[i][1])); } catch (e) { setMal('No se pudo abrir. Prueba de nuevo.'); } }; // eslint-disable-line no-await-in-loop
  return (
    <>
      <p className="sf-av0 md-pr">Nada de esto se guarda ni se cobra. Sólo lo ves tú. <button type="button" onClick={() => D.ir('tienda')}>Ir a la Tienda</button><button type="button" onClick={() => D.ir('cuenta/inventario')}>Ir al Inventario</button></p>
      <div className="sf-g2"><div className="sf-gc"><Luz on={!!M.prueba} t="Tenerlo todo" d="Tienda, marcos y fondos, como si fueran tuyos" pon={(x) => ponerMod('prueba', x)} /><Luz on={!!M.dinero} t="Dinero de prueba" d="Puntos que no se terminan" pon={(x) => ponerMod('dinero', x)} /></div>
        <section className="sf-c"><h3 className="gr">El Pase en otro nivel</h3><div className="sf-gn"><strong className="gr">{niv}</strong><p>de 80. Muévelo y mira qué se abre ahí.</p></div><input type="range" min="1" max="80" value={niv} onChange={(e) => ponerMod('paseN', Number(e.target.value))} aria-label="Nivel del Pase" /><p className="sf-ej"><span>1</span><span>80</span></p>
          <div className="sf-op"><button type="button" aria-pressed={!!M.paseP} onClick={() => ponerMod('paseP', !M.paseP)}>Con Premium</button><button type="button" onClick={() => { ponerMod('paseN', niv); ponerMod('pase', true); D.ir('pase'); }}>Ver el Pase así</button>{M.pase ? <button type="button" onClick={() => ponerMod('pase', false)}>Volver a mi nivel</button> : null}</div></section></div>
      <div className="sf-g2"><section className="sf-c sf-dr"><img src={img('k-drop')} alt="" /><div><h3 className="gr">Abrir un Dragón Drop</h3><p aria-live="polite">{drop ? 'Se abre un ' + drop + '.' : 'Elige cuál te toca.'}</p><div className="sf-op">{RAREZAS.map((o, i) => <button key={o} type="button" aria-pressed={drop === o} onClick={(e) => { setDrop(o); setMal(''); abrirDePrueba(e.currentTarget, i).catch(() => setMal('No se pudo abrir. Prueba de nuevo.')); }}>{o}</button>)}</div></div></section>
        <Caja t="Ver un momento"><ul className="sf-fs"><li><div><b>El festejo de ganar</b><span>Tres seguidos, como si subieras de rango</span></div><Bt k="f" onClick={(e) => mom(e.currentTarget)}>Ver festejo</Bt></li>
          <li><div><b>La bienvenida</b><span>Como alguien que entra por primera vez</span></div><Bt k="f" onClick={() => D.ir('entrada')}>Ver bienvenida</Bt></li>
          <li><div><b>El tutorial</b><span>Desde el primer paso</span></div><Bt k="f" onClick={() => D.ir('guia')}>Ver tutorial</Bt></li></ul>{mal ? <p className="sf-es" role="alert">{mal}</p> : null}</Caja></div>
    </>
  );
}

const PUEDE = [['panel', 'Entrar al Dashboard'], ['decidir', 'Decir quién es quién'], ['reportes', 'Corregir lo que reporta la gente'], ['reportes_cerrar', 'Cerrar reportes y contestar pedidos'], ['fondos', 'Aprobar fotos, fondos y logos'], ['videos', 'Revisar los videos'],
  ['ajustes', 'Cambiar los ajustes y ver los números'], ['ciclo', 'Rehacer la página y revisar llaves'], ['roles', 'Dar roles al equipo']];
function Registro({ D, deLiga }) {
  const H = useHistorialMods(), [reg, setReg] = useState(null), [va, setVa] = useState(0), [err, setErr] = useState('');
  useEffect(() => { let vivo = true; pedirMods('registro').then((j) => { if (vivo) setReg(j && j.ok ? j : { items: [] }); }); return () => { vivo = false; }; }, [H.length]);
  const deshace = (x) => {
    if (va || !x.deshacer) return;
    const q = x.deshacer; setVa(x.t); setErr('');
    const p = q.tipo === 'muro' ? pedirStaff(q.sv, 'muro', 'mostrar', { pub: q.pub }) : q.tipo === 'ident' ? pedirMods('ident', 'quitar', { id: q.id }) : q.tipo === 'fijar' ? pedirMods('fijar', 'soltar')
      : q.tipo === 'estilo' ? (q.dlx ? pedirMods('estilo', 'quitar', { ids: q.ids }) : pedirStaff(q.sv, 'estilo', 'quitar', { id: (q.ids || [])[0] }))
        : q.tipo === 'persona' ? pedirMods(q.que, q.que === 'silencio' ? 'quitar' : 'poner', q.com ? { com: q.com } : { k: q.k }) : q.tipo === 'aviso' ? pedirMods('aviso', 'reanudar', { ids: q.ids }) : pedirLlave(q.sv, 'corregir', { fix: q.fix });
    p.then((j) => { setVa(0); if (j && j.ok) deshechaMods(x.t); else setErr('No se pudo deshacer. Prueba de nuevo.'); }).catch(() => { setVa(0); setErr('No se pudo deshacer. Prueba de nuevo.'); });
  };
  // «Rehacer», sólo lo que se puede repetir igual con lo que quedó anotado
  const otraVez = (q) => (q.tipo === 'muro' ? () => pedirStaff(q.sv, 'muro', 'ocultar', { pub: q.pub }) : q.tipo === 'aviso' ? () => pedirMods('aviso', 'pausar', { ids: q.ids })
    : q.tipo === 'persona' && q.k && (q.que !== 'silencio' || q.dias) ? () => pedirMods(q.que, q.que === 'silencio' ? 'poner' : 'quitar', Object.assign({ k: q.k }, q.dias ? { dias: q.dias } : {})) : null);
  const rehace = (x) => {
    if (va) return;
    setVa(x.t); setErr('');
    otraVez(x.deshacer)().then((j) => { setVa(0); if (j && j.ok) rehechaMods(x.t); else setErr('No se pudo rehacer. Prueba de nuevo.'); }).catch(() => { setVa(0); setErr('No se pudo rehacer. Prueba de nuevo.'); });
  };
  const it = (reg && reg.items) || [], L = PUEDE.map(([k, t]) => [t, D.ve(k)]).concat([['Corregir llaves y ligas, y moderar a alguien', D.owner || deLiga], ['Entrar a cualquier crew como su líder', D.jefe], ['Probar la Tienda y el Pase sin gastar', D.owner]]);
  return (
    <>
      <div className="sf-g2"><Caja t="Lo que hiciste tú">{H.length ? <ul className="sf-fs">{H.slice(0, 6).map((x) => <li key={x.t}><div><b>{x.que}</b><span>{x.deshecha ? <em>Deshecho</em> : cuando(x.t)}</span></div>{x.deshacer && !x.deshecha ? <Bt k="f" disabled={!!va} onClick={() => deshace(x)}>{va === x.t ? 'Un momento' : 'Deshacer'}</Bt> : x.deshacer && x.deshecha && otraVez(x.deshacer) ? <Bt k="f" disabled={!!va} onClick={() => rehace(x)}>{va === x.t ? 'Un momento' : 'Rehacer'}</Bt> : null}</li>)}</ul> : <p>Todavía nada en este navegador. Lo que corrijas sale aquí, con su Deshacer.</p>}{err ? <p className="sf-es" role="alert">{err}</p> : null}</Caja>
        <Caja t={reg && !reg.todo ? 'Tu registro en la Liga' : 'Lo que hizo el equipo'}>{!reg ? <Cargando /> : it.length ? <ul className="sf-fs">{it.slice(0, 8).map((x, i) => <li key={x.t + ':' + i}><Ini n={x.n || x.rol || '?'} k={undefined} z={44} /><div><b>{x.n || x.rol || 'Alguien del equipo'}</b><span>{[x.que + (x.despues ? ': ' + x.despues : ''), x.sv ? siglaDe(x.sv) : '', cuando(x.t)].filter(Boolean).join('. ')}</span></div></li>)}</ul> : <p>Todavía no hay correcciones anotadas.</p>}</Caja></div>
      <Caja t="Qué puedes hacer tú"><ul className="sf-pu2">{L.map(([t, v]) => <li key={t} className={v ? undefined : 'n'}><b>{v ? 'Sí' : 'No'}</b><span>{t}</span></li>)}</ul><p>Quien no es del equipo no ve ni el Dashboard ni Mods.</p>{D.ve('roles') ? <Bt k="f" onClick={() => D.va('ajustes/permisos')}>Cambiar lo que puede cada uno</Bt> : null}</Caja>
      <section className="sf-c sf-te"><h3 className="gr">Con el teclado</h3><dl><div><dt>1 y 2</dt><dd>contestan</dd></div><div><dt>D</dt><dd>la deja para después</dd></div><div><dt>Z</dt><dd>deshace la última</dd></div><div><dt>O</dt><dd>abre las otras respuestas</dd></div></dl></section>
    </>
  );
}

export default function Mods({ D, partes }) {
  const M = useModsEstado(), boton = useBotonMods(), deLiga = useDeLiga(D.dc), owner = !!D.dc && String(D.dc.id) === DUENO;
  const L = [['corregir', 'Corregir'], D.jefe ? ['mirar', 'Mirar'] : null, owner ? ['probar', 'Probar'] : null, ['registro', 'Registro']].filter(Boolean);
  const en = L.some((x) => x[0] === partes[0]) ? partes[0] : 'corregir';
  return (
    <div className="sf-pb"><div className="an"><nav className={'sf-na n' + L.length} aria-label="Partes de Mods">{L.map(([k, t]) => <button key={k} type="button" aria-current={k === en ? 'page' : undefined} onClick={() => D.va('mods/' + k)}>{t}</button>)}</nav>
      <div className="sf-an">{en === 'corregir' ? <Corregir D={D} M={M} deLiga={deLiga} boton={boton} /> : en === 'mirar' ? <Mirar D={D} M={M} /> : en === 'probar' ? <Probar D={D} M={M} /> : <Registro D={D} deLiga={deLiga} />}</div></div></div>
  );
}
