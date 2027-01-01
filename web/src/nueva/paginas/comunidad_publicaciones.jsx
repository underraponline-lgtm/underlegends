// PUBLICACIONES: lo más grande de estos días, «Felicítalos tú primero», todo lo que pasó (con filtros, buscador,
// felicitar con reacciones y comentarios), lo que se dijo en los chats, lo que subió la gente y los otros días.
// Los datos son los de hoy: el muro (`liga.muroLimpio()`), los aplausos (`aplausos.js`, `window.felicitar`), los
// comentarios (`comentarios.jsx`) y los dos votos nuevos de `bot/muro_votos.js` (👍 en un comentario, ⭐ para nominar).
// ⚠️ Sin dato no hay pieza: cada sección se apaga sola. Lo que la maqueta dibuja y hoy no sale de ningún lado (quién puso
// cada reacción, la letra del chat de cada servidor, las horas del día de un chat) no se dibuja.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useAlVolver } from '../altura.js';
import { ksDe, hora, limpio, nombreEv, num, quienMira, siglaDe, utc, DUENO } from '../../liga.js';
import { miReaccion, reaccionesDe, useAplausos } from '../../aplausos.js';
import { autorDe, delHilo, pjDe, useComentarios } from '../../comentarios.jsx';
import { usePase } from '../../pase.js';
import { Boton, Cara } from '../piezas.jsx';
import { PorPartes, cuandoEste } from '../partes.jsx';
import { SIN_NOMBRE, diaCorto, escena, useLista } from './eventos_util.jsx';
import { ImgVideo, OirEvento, VerVideo, formaDe } from './comunidad_oir.jsx';
import { Copia, Flecha, HUB, Img, ImgTarjeta, W, aTarjeta, cls, entrar, llano, mayus, quieto, tieneTarjeta } from './comunidad_util.jsx';
import { salpica } from '../mueve.js';

const Palma = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round" aria-hidden="true"><path d="M7 11v9H3v-9zM7 11l4-8c2 0 3 1 3 3l-1 4h6c1 0 2 1 2 2l-2 7c0 1-1 1-2 1H7" /></svg>;
const Globo = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round" aria-hidden="true"><path d="M3 4h18v13H11l-5 4v-4H3z" /></svg>;
const Play = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3l15 9-15 9z" fill="currentColor" /></svg>;

// ── qué es cada publicación del muro: su forma (`ty`, la de la maqueta), su filtro y su etiqueta ──
const FORMA = { campeon: 'cam', ligahito: 'cam', podio: 'cam', mesaward: 'cam', rango: 'ran', top10: 'ran', subio: 'ran', racha: 'ran',
  caza: 'caz', precio: 'caz', sobrevivio: 'caz', elegido: 'caz', pase: 'pas', sorteo: 'pas', tarjeta: 'car', promo: 'vid', svred: 'vid',
  crewunion: 'cre', crewnueva: 'cre', crewtier: 'cre', svtop: 'sv', svrecord: 'sv', svmeta: 'sv', svchat: 'cha', svnuevo: 'sv', svtier: 'sv' };
const FILTRO = { cam: 'campeones', ran: 'rangos', caz: 'busca', pas: 'pase', car: 'cartas', vid: 'videos', cre: 'crews', sv: 'servidores', cha: 'servidores' };
const FILTROS = [['', 'Todo'], ['campeones', 'Campeones'], ['rangos', 'Rangos'], ['busca', 'Se busca'], ['pase', 'Pase'], ['cartas', 'Tarjetas'],
  ['videos', 'Videos'], ['ligas', 'Ligas'], ['servidores', 'Servidores'], ['crews', 'Crews']];
const ETIQUETA = { cam: 'Campeón', ran: 'Rango nuevo', caz: 'Se busca', pas: 'Pase', car: 'Tarjetas nuevas', vid: 'Video', cre: 'Crews', sv: 'Servidores', cha: 'En los chats' };
// de los que van con los rangos, sólo «rango» es un rango nuevo: subir puestos, entrar al top 10 o una racha dicen lo suyo
const ETIQUETA_TIPO = { subio: 'Sube en el ranking', top10: 'Top 10', racha: 'Racha' };
// lo que se puede felicitar (lo mismo que `APLAUDIBLES` de bot/avisos.js y `LOGROS` de publicaciones2.jsx)
const FELICITA = { campeon: 1, rango: 1, caza: 1, sobrevivio: 1, pase: 1, sorteo: 1, ligahito: 1, mesaward: 1, podio: 1, top10: 1, subio: 1, racha: 1, svtop: 1 };
const FUERTE = (it) => it.tipo === 'campeon' || it.tipo === 'caza' || it.tipo === 'precio' || it.tipo === 'sobrevivio' || it.tipo === 'elegido'
  || (it.tipo === 'ligahito' && it.que === 'campeon') || (it.tipo === 'rango' && /^S/.test(String(it.rg || '')));
const RAPIDAS = ['👑 Merecido', '🔥 Qué nivel', '😮 No lo vi venir', '🎤 Quiero revancha'];
const y = (xs) => (xs.length > 2 ? xs.slice(0, -1).join(', ') + ' y ' + xs[xs.length - 1] : xs.join(' y '));

/** Dónde fue: el nombre del evento o, si no tiene, «en World Of Freestyle» */
const tieneNombre = (it) => !SIN_NOMBRE.test(nombreEv(it.ev, it.ll));
const enCual = (it, nsv) => (tieneNombre(it) ? nombreEv(it.ev, it.ll) : nsv ? 'en ' + nsv : 'un evento');

/** Un título sin sus #etiquetas (los de los videos las traen pegadas) */
const sinEtiquetas = (s) => limpio(String(s || '').replace(/#[^\s#]+/g, ' ').replace(/\s*\|\s*$/, '')).replace(/\s{2,}/g, ' ').trim();
const CARTA_N = { temporada: 'Temporada', competitivo: 'Competitiva', servidor: 'Servidor', pais: 'País' };

/** Una publicación, lista para dibujar: `{ it, id, ty, f, ks, ns, ti, p, sv, bg, et }`. `null` si no hay qué decir */
function armar(liga, it) {
  const ty = FORMA[it.tipo];
  if (!ty) return null;
  const ks0 = ksDe(it);
  const fs = (it.quien || []).map((n, i) => liga.quien(n, ks0[i]));
  const ns = (it.quien || []).map((n, i) => (fs[i] ? limpio(fs[i].n) : limpio(n)));
  const ks = ns.map((_, i) => ks0[i] || (fs[i] && fs[i].k) || '').concat(ks0.slice(ns.length)).filter(Boolean);
  const sv = liga.svDe(it) || '';
  const nsv = sv ? limpio((liga.svs[sv] || {}).nombre || siglaDe(sv)) : '';
  let ti = '', p = '', et = ETIQUETA_TIPO[it.tipo] || ETIQUETA[ty];
  let v = null;
  try { v = liga.itemMuro(it); } catch (e) { v = null; }
  if (it.tipo === 'campeon') { ti = y(ns) + (ns.length > 1 ? ' ganaron ' : ' ganó ') + enCual(it, nsv); p = nsv && tieneNombre(it) ? 'En ' + nsv + '.' : ''; }
  else if (it.tipo === 'caza' || it.tipo === 'precio') {
    ti = y(ns) + (ns.length > 1 ? ' le ganaron a ' : ' le ganó a ') + liga.aka(it.a);
    p = it.pts ? (it.tipo === 'caza' ? liga.aka(it.a) + ' estaba en Se busca: valía ' : 'Tenía recompensa: valía ') + num(it.pts) + ' puntos.' : '';
  } else if (it.tipo === 'sobrevivio') { ti = y(ns) + ' sobrevivió a Se busca'; p = it.pts ? 'Nadie le ganó en la semana y se lleva ' + num(it.pts) + ' puntos.' : ''; }
  else if (it.tipo === 'elegido') { ti = y(ns) + ' es El Elegido'; p = it.de ? 'Lo votó la gente: ' + it.votos + ' de ' + it.de + ' votos.' : ''; }
  else if (it.tipo === 'pase') {
    ti = it.completo ? y(ns) + ' completó el Pase' : y(ns) + ' llegó al ' + it.nivel + ' del Pase';
    p = '';
  } else if (it.tipo === 'sorteo') { ti = y(ns) + ' ganó ' + (it.premio ? 'el sorteo: ' + it.premio : 'el sorteo del Pase'); p = it.personas ? num(it.personas) + ' personas entraron gratis.' : ''; }
  else if (it.tipo === 'mesaward') {
    if (it.cat === 'otras' || String(it.cat || '').startsWith('sv:') || !ns.length) return null;
    ti = y(ns) + ', lo mejor del mes'; et = 'MES AWARDS';
  } else if (it.tipo === 'crewtier') { ti = limpio(it.nombre) + ' sube a ' + it.tn; p = it.pts ? num(it.pts) + ' puntos en la semana.' : ''; }
  else if (it.tipo === 'promo') { if (!it.vid && !it.img) return null; ti = sinEtiquetas(it.tit); p = y(ns); et = 'Lo subieron'; }
  else if (it.tipo === 'svnuevo') { ti = nsv + ' entró a la Liga'; }
  else if (it.tipo === 'svtier') return null;
  else if (it.tipo === 'svmeta' && Array.isArray(it.meta)) { ti = (nsv || siglaDe(sv)) + ' cumplió su meta'; p = (nsv || siglaDe(sv)) + ' quería que compitieran ' + it.meta[1] + ' y ya van ' + it.meta[0] + '.'; }
  else if (it.tipo === 'svchat') {
    const ct = liga.chatTexto(it, false);
    if (!ct || !ct.tit) return null;
    ti = ct.tit; p = it.msgs ? num(it.msgs) + ' mensajes en el día' + (it.en_h ? ', ' + num(it.en_h) + ' en una hora.' : '.') : '';
  }
  else if (v && v[1]) { ti = it.tipo === 'svred' ? sinEtiquetas(v[1]) : aTarjeta(v[1]); }
  if (!ti) return null;
  return { it, id: it.id || '', ty, f: it.tipo === 'ligahito' ? 'ligas' : FILTRO[ty], ks, ns, ti, p, sv, nsv, bg: escena(sv), et, a: it.a ? ((liga.quien(it.a) || {}).k || '') : '', na: it.a ? liga.aka(it.a) : '' };
}
/** En «Todo», nunca más de dos «subió puestos» seguidos: los de la semana llegan juntos y eran cuatro tarjetas casi iguales */
function mezcla(L) {
  const out = [], cola = L.slice();
  while (cola.length) {
    const n = out.length, junto = n > 1 && out[n - 1].it.tipo === 'subio' && out[n - 2].it.tipo === 'subio';
    const i = junto ? cola.findIndex((x) => x.it.tipo !== 'subio') : 0;
    out.push(cola.splice(i < 0 ? 0 : i, 1)[0]);
  }
  return out;
}
/** Lo que hizo, en pocas palabras: «Ganó Nave de funa», «Subió a rango S» (para «Felicítalos» y la portada) */
function hizo(x) {
  const it = x.it, v = x.ns.length > 1;
  if (it.tipo === 'campeon') return (v ? 'Ganaron ' : 'Ganó ') + enCual(it, x.nsv);
  if (it.tipo === 'rango') return 'Subió a rango ' + it.rg;
  if (it.tipo === 'subio' && it.de > it.a) return 'Subió ' + (it.de - it.a) + (it.de - it.a === 1 ? ' puesto' : ' puestos') + ' en la semana';
  if (it.tipo === 'top10') return 'Entró al top 10' + (it.pos ? ', puesto ' + it.pos : '');
  if (it.tipo === 'caza' || it.tipo === 'precio') return 'Le ganó a ' + (x.na || 'un buscado');
  if (it.tipo === 'sobrevivio') return 'Sobrevivió a Se busca';
  if (it.tipo === 'pase') return it.completo ? 'Completó el Pase' : 'Llegó al nivel ' + it.nivel + ' del Pase';
  if (it.tipo === 'sorteo') return 'Ganó el sorteo del Pase';
  if (it.tipo === 'podio') return (it.puesto ? it.puesto + ' en ' : 'Podio en ') + (tieneNombre(it) ? nombreEv(it.ev, it.ll) : x.nsv || 'un evento');
  if (it.tipo === 'svtop') return 'Es el 1 de ' + (x.nsv || 'su servidor');
  if (it.tipo === 'mesaward') return 'Lo mejor del mes';
  return x.et;
}
/** Las dos líneas de su pestaña en la portada: «Ganó MCO» y «19 Cup» */
function pestana(x) {
  if (x.intro) return ['Qué es esto', 'Empieza por aquí'];
  const it = x.it, n = x.ns[0] || '', v = x.ns.length > 1;
  if (x.it.tipo === 'campeon') return [v ? 'Ganaron ' + (x.ns.length === 2 ? 'dos' : x.ns.length === 3 ? 'tres' : x.ns.length) : 'Ganó ' + n, tieneNombre(it) ? mayus(nombreEv(it.ev, it.ll)) : x.nsv || 'Un evento'];
  if (it.tipo === 'rango') return ['Subió ' + n, 'Rango ' + it.rg];
  if (it.tipo === 'caza' || it.tipo === 'precio') return ['Cobró ' + n, it.pts ? num(it.pts) + ' puntos' : 'Se busca'];
  if (it.tipo === 'sobrevivio') return ['Sobrevivió ' + n, 'Se busca'];
  if (it.tipo === 'elegido') return [n, 'El Elegido'];
  return [n || x.nsv || x.et, x.et];
}
const esPropia = (liga, x) => !!(liga.yo && x.ks.includes(liga.yo.k));
const seFelicita = (liga, x) => !!(x.id && FELICITA[x.it.tipo] && x.ks.length && !esPropia(liga, x));

// ── los votos nuevos: 👍 en un comentario y ⭐ para nominar (bot/muro_votos.js, `POST /api/avisos/muro-voto`) ──
const V = { g: null, mio: null, pidio: false, oyentes: new Set() };
const avisaV = () => V.oyentes.forEach((f) => f());
function pedirVotos(dc) {
  if (!V.pidio) {
    V.pidio = true;
    // cuántos 👍 tiene cada comentario: viene con la lista pública de comentarios (`g`)
    fetch('/api/avisos/comentarios', { headers: { accept: 'application/json' } }).then((r) => (r.ok ? r.json() : null))
      .then((j) => { if (j && j.g) { V.g = j.g; avisaV(); } }).catch(() => {});
  }
  if (dc && !V.mio && W.conCuenta) {
    V.mio = { gusta: [], estrella: [], quedan: null, va: true };
    Promise.resolve(W.conCuenta('/api/avisos/muro-voto', { op: 'ver' }, 'p')).then((j) => {
      if (j && j.ok) { V.mio = { gusta: j.gusta || [], estrella: j.estrella || [], quedan: j.quedan }; avisaV(); }
    }).catch(() => {});
  }
}
function useVotos(dc) {
  const [, set] = useState(0);
  useEffect(() => { const f = () => set((n) => n + 1); V.oyentes.add(f); pedirVotos(dc); return () => { V.oyentes.delete(f); }; }, [dc && dc.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return V;
}
async function votar(cuerpo) {
  if (!W.conCuenta) return null;
  try { return await W.conCuenta('/api/avisos/muro-voto', cuerpo, 'p'); } catch (e) { return { error: 'red' }; }
}
const ERR_CM = { vacio: 'Escribe algo.', largo: 'Es muy largo: hasta 200 letras.', link: 'Sin enlaces en los comentarios.', mencion: 'Sin menciones a todos.',
  sin_verificar: 'Para comentar necesitas tu cuenta verificada.', nueva: 'Tu cuenta es muy nueva para comentar.', espera: 'Ya comentaste mucho hoy: sigue mañana.',
  no_existe: 'Esa publicación ya no está.', silenciado: 'El equipo de la Liga te silenció por un tiempo.', red: 'Sin conexión: prueba de nuevo.' };

/** La cara de quien comentó: la suya, o la del personaje de la Liga */
function CaraCm({ liga, c }) {
  if (c.et === 'l') {
    const pj = pjDe(c.k, liga);
    return pj[3] ? <Img className="cm-c" src={pj[3]} /> : <span className="cm-c cm-in" aria-hidden="true" style={{ background: pj[1], color: pj[2] }}>{pj[0]}</span>;
  }
  return <Cara className="cm-c" k={liga.T[c.k] ? c.k : ''} n={autorDe(liga, c)} t={0} />;
}

/** El hilo de una publicación: lo que se dijo, las respuestas de un toque y la caja para escribir */
function Hilo({ liga, x, E, redibuja }) {
  const { dc } = quienMira();
  const yo = (dc && dc.clave) || '';
  const dueno = !!dc && String(dc.id) === DUENO;
  const Vt = useVotos(dc);
  const [tx, setTx] = useState('');
  const [resp, setResp] = useState(null);
  const [msg, setMsg] = useState('');
  const [va, setVa] = useState(false);
  const caja = useRef(null), lista = useRef(null);
  const it = x.it;
  const todos = delHilo(it, Date.now());
  useEffect(() => { const l = lista.current; if (l) l.scrollTop = l.scrollHeight; }, [todos.length]);
  const pide = () => {
    if (!dc) { entrar(); return false; }
    if (!yo) { setMsg(ERR_CM.sin_verificar); return false; }
    return true;
  };
  const mandar = async (texto) => {
    if (va || !W.conCuenta || !pide()) return;
    if (!String(texto || '').trim()) { if (caja.current) caja.current.focus(); return; }
    setVa(true); setMsg('');
    try {
      const j = await W.conCuenta('/api/avisos/comentar', { id: it.id, tx: texto, resp: resp ? resp.id : '' }, 'p');
      if (!j) return;
      if (j.ok) {
        // lo propio se ve enseguida (la lista de todos llega con hasta 30 s de atraso); repetido y sin fila, no se empuja
        if (j.t) E.mios[it.id] = (E.mios[it.id] || []).concat([[j.c, j.k, j.n, j.tx, j.resp, j.t]]);
        else setMsg('Ya lo habías enviado: aparece en unos segundos.');
        setTx(''); setResp(null); redibuja();
      } else setMsg(ERR_CM[j.error] || (j.status === 401 ? 'Entra con tu cuenta de nuevo.' : 'No se pudo: prueba de nuevo.'));
    } catch (e) { setMsg(ERR_CM.red); } finally { setVa(false); }
  };
  const quitar = async (c, ruta, ok) => {
    if (!W.conCuenta) return;
    let j = null;
    try { j = await W.conCuenta(ruta, { c: c.c }, 'p'); } catch (e) { setMsg(ERR_CM.red); return; }
    if (j && j.ok) { E.mios.borrados = Object.assign({}, E.mios.borrados, { [c.c]: 1 }); if (ok) setMsg(ok); redibuja(); }
    else if (j) setMsg(j.error === 'espera' ? 'Ya reportaste mucho hoy.' : 'No se pudo.');
  };
  const gusta = async (c) => {
    if (!pide() || !Vt.mio) return;
    const ya = Vt.mio.gusta.includes(Number(c.c));
    const j = await votar({ op: 'gusta', c: Number(c.c), si: !ya });
    if (j && j.ok) {
      Vt.mio.gusta = ya ? Vt.mio.gusta.filter((n) => n !== Number(c.c)) : Vt.mio.gusta.concat(Number(c.c));
      V.g = Object.assign({}, V.g, { [c.c]: j.n });
      avisaV();
    } else if (j) setMsg(j.error === 'espera' ? 'Ya diste muchos «Me gusta» hoy.' : 'No se pudo.');
  };
  const nominada = !!(Vt.mio && Vt.mio.estrella.includes(it.id));
  const nominar = async () => {
    if (!pide() || !Vt.mio) return;
    const j = await votar({ op: 'estrella', id: it.id, si: !nominada });
    if (j && j.ok) {
      Vt.mio.estrella = nominada ? Vt.mio.estrella.filter((p) => p !== it.id) : Vt.mio.estrella.concat(it.id);
      Vt.mio.quedan = j.quedan;
      setMsg(nominada ? 'Le sacaste tu estrella.' : 'Nominada a Publicación del mes.' + (typeof j.quedan === 'number' ? ' Te quedan ' + j.quedan + ' este mes.' : ''));
      avisaV();
    } else if (j) setMsg(j.error === 'sin_estrellas' ? 'Ya usaste tus estrellas de este mes.' : 'Esa publicación no se puede nominar.');
  };
  return (
    <>
      <div className="ft-hc">
        <b>{x.ti}</b>
        <Copia texto={HUB + '/freestyle-rap/publicaciones/' + it.id}>Copiar enlace</Copia>
        {/* ⭐ nominar a «Publicación del mes»: con tu cuenta verificada, nunca una tuya, y mientras te queden estrellas */}
        {yo && Vt.mio && !Vt.mio.va && FELICITA[it.tipo] && !esPropia(liga, x) && (nominada || Vt.mio.quedan !== 0)
          ? <button type="button" className="lk" aria-pressed={nominada} onClick={nominar}>{nominada ? '⭐ Nominada' : '⭐ Nominar a Publicación del mes'}</button> : null}
      </div>
      <ul className="cm-hl" tabIndex={-1} ref={lista}>
        {todos.length ? todos.map((c) => {
          const mio = !!c.c && c.k === yo;
          const a = c.resp ? todos.find((o) => o.id === c.resp) : null;
          const n = c.c && Vt.g ? Number(Vt.g[c.c] || 0) : 0;
          const meG = !!(c.c && Vt.mio && Vt.mio.gusta.includes(Number(c.c)));
          const nombre = autorDe(liga, c);
          return (
            <li key={c.id} className={cls('cm-gl', mio && 'mio')}>
              <CaraCm liga={liga} c={c} />
              <p>
                <b>{nombre}{c.et === 's' ? <i>simulado</i> : c.et === 'l' ? <i>Liga</i> : null}{a ? <> <span>a {autorDe(liga, a)}</span></> : null}</b>
                {c.tx}
                <span className="mgw">
                  <button type="button" className="ft-rs" onClick={() => { if (!pide()) return; setResp(c); if (caja.current) caja.current.focus({ preventScroll: true }); }}>
                    Responder<span className="ocu"> a {nombre}</span></button>
                  {c.c && !mio && (yo || n) ? (
                    <button type="button" className="ft-rs mg7" aria-pressed={meG} disabled={!yo} onClick={(e) => { if (!meG) salpica(e.currentTarget); gusta(c); }}>{meG ? 'Te gusta' : 'Me gusta'}{n ? ' ' + n : ''}</button>
                  ) : c.c && n ? <span className="ft-rs mg7">{n === 1 ? 'A 1 le gusta' : 'A ' + n + ' les gusta'}</span> : null}
                </span>
              </p>
              {c.c && (mio || dueno) ? <button type="button" data-bor="" aria-label="Borrar el comentario" onClick={() => quitar(c, '/api/avisos/comentario-borrar')}>Borrar</button>
                : c.c && yo ? <button type="button" className="cm-rp" aria-label={'Reportar el comentario de ' + nombre}
                  onClick={() => quitar(c, '/api/avisos/comentario-reportar', 'Gracias: lo vamos a revisar.')}><span>Reportar</span></button> : null}
            </li>
          );
        }) : <li className="no">Nadie dijo nada todavía. Toca una de estas y ya está.</li>}
      </ul>
      <div>
        <div className="cm-ra">{RAPIDAS.map((r) => <button key={r} type="button" disabled={va} onClick={() => mandar(r)}>{r}</button>)}</div>
        <form className="cm-es" onSubmit={(e) => { e.preventDefault(); mandar(tx); }}>
          {resp ? <button type="button" className="ft-qr" aria-label={'Dejar de responder a ' + autorDe(liga, resp)} onClick={() => setResp(null)}>A {autorDe(liga, resp)} ×</button> : null}
          <input ref={caja} maxLength={200} value={tx} onChange={(e) => setTx(e.target.value)} aria-label="Escribe tu comentario"
            placeholder={!dc ? 'Entra para escribir' : resp ? 'Tu respuesta' : 'O escríbelo tú'} onFocus={() => { if (!dc) entrar(); }} />
          <button type="submit" disabled={va}>Enviar</button>
        </form>
        {msg ? <p className="cm-mu" role="status">{msg}</p> : null}
      </div>
    </>
  );
}

// ── felicitar con reacciones: la palma es de todos; las demás se ganan en el Pase premium (vienen en `P`) ──
function reaccionesTodas(P) {
  const mias = (P && Array.isArray(P.reacciones) && P.reacciones.length) ? P.reacciones : ['👏'];
  const todas = [['👏', 0]];
  ((P && P.fila_premium) || []).forEach((p) => { if (p[2] === 'reaccion' && !todas.some((o) => o[0] === p[3])) todas.push([p[3], p[0]]); });
  return { mias, todas };
}
function Bandeja({ x, A, P, ir, alElegir, chica }) {
  const { mias, todas } = reaccionesTodas(P);
  const mia = miReaccion(A, x.id);
  const reac = reaccionesDe(A, x.id);
  return (
    <div className={cls('cm-rx', chica && 'ch')} role="group" aria-label="Con qué felicitas">
      <div className="ops">
        {todas.map(([e, nv]) => {
          const tengo = mias.includes(e);
          return (
            <button key={e} type="button" className={tengo ? undefined : 'no'} aria-pressed={mia === e} disabled={!!A.va[x.id]}
              aria-label={tengo ? 'Felicitar con ' + e : e + ', se gana en el nivel ' + nv + ' de Premium'}
              onClick={() => { if (!tengo) return; if (W.felicitar) W.felicitar(x.id, e); alElegir(); }}>
              <b>{e}</b><span>{tengo ? (nv ? 'Tuya' : 'De todos') : 'Nivel ' + nv}</span>
            </button>
          );
        })}
      </div>
      {todas.every(([e]) => mias.includes(e)) ? null
        : <p className="don">Las apagadas se ganan con Premium. <button type="button" className="lk" onClick={() => ir('pase')}>Ver el Pase</button></p>}
      {chica ? null : reac.length ? <ul>{reac.map(([e, n]) => <li key={e}><span className="cm-cs"><b>{e}</b></span>{num(n)}</li>)}</ul> : <p>Nadie todavía. Puedes ser el primero.</p>}
    </div>
  );
}
function BotonFelicitar({ x, A, abierto, alTocar }) {
  const n = Number(A.cu[x.id] || 0);
  const mia = miReaccion(A, x.id);
  const top = reaccionesDe(A, x.id).slice(0, 2).map((r) => r[0]);
  return (
    <button type="button" data-fel="" aria-pressed={!!mia} aria-expanded={abierto} onClick={alTocar}>
      {top.length ? <em aria-hidden="true">{top.join('')}</em> : <Palma />}
      <span>{abierto ? 'Cerrar' : mia ? 'Felicitado' : 'Felicitar'}{n && !abierto ? ' ' + num(n) : ''}</span>
    </button>
  );
}

/** Lo de arriba de una publicación: la escena, la tarjeta, las caras o el logo, según qué es */
function Visual({ liga, x }) {
  const it = x.it, k = x.ks[0] || '';
  const caras = x.ks.slice(0, 6).map((q) => <Cara key={q} className="cm-c" k={q} t={0} />);
  if (x.ty === 'cam') {
    return (
      <>
        <Img className="bg" src={x.bg} /><div className="so" />
        {x.ks.length === 1 && tieneTarjeta(liga, k) ? <ImgTarjeta liga={liga} k={k} className="kk" /> : caras.length ? <div className="ks">{caras}</div> : null}
      </>
    );
  }
  if (x.ty === 'ran') return <>{it.rg ? <span className="le" aria-hidden="true">{it.rg}</span> : null}{k ? <Cara className="cm-c" k={k} t={0} /> : null}</>;
  if (x.ty === 'caz') {
    const a = x.a || k;
    return a ? <div className="pz">{tieneTarjeta(liga, a) ? <ImgTarjeta liga={liga} k={a} /> : <Cara className="cm-c" k={a} t={0} />}</div> : null;
  }
  if (x.ty === 'pas') {
    const f = k ? liga.quienK(k) : null;
    const nivel = it.completo ? 50 : it.nivel;
    if (x.uno) {
      return (
        <>
          <Img className="bg" src={'/banderas/g/' + String(f.cc).toLowerCase() + '.webp'} /><div className="so" />
          {nivel ? <div className="cm-nvl" aria-hidden="true"><b className="gr">{nivel}</b></div> : null}
          <ImgTarjeta liga={liga} k={k} className="kk" />
          {f.sv ? <Img className="sv" src={liga.logo(f.sv)} alt={siglaDe(f.sv)} /> : null}
        </>
      );
    }
    return <>{nivel ? <span className="le" aria-hidden="true">{nivel}</span> : null}<div className="cr">{caras}</div></>;
  }
  if (x.ty === 'car') {
    const f = k ? liga.quienK(k) : null;
    const cs = ['servidor', 'temporada', 'competitivo', 'pais'].filter((c) => ((f && f.c) || []).includes(c) && (!(x.cartas || []).length || x.cartas.includes(c)));
    return cs.length ? <div className="ab">{cs.map((c, i) => <ImgTarjeta key={c} liga={liga} k={k} carta={c} alt="" style={{ '--i': i }} />)}</div> : (k ? <Cara className="cm-c" k={k} t={0} /> : null);
  }
  if (x.ty === 'vid') {
    const img = it.vid ? 'https://i.ytimg.com/vi/' + it.vid + '/hqdefault.jpg' : it.img;
    return <><Img className="bg" src={img} /><div className="so" /><span className="pl" /></>;
  }
  if (x.ty === 'cha') return Array.isArray(it.hs) && it.hs.length === 24 ? <Horas hs={it.hs} /> : null;
  if (x.ty === 'cre') return <>{k ? <Cara className="cm-c" k={k} t={0} /> : null}</>;
  return <>{x.sv ? <Img className="lo" src={liga.logo(x.sv)} /> : null}<div className="so" />{k ? <Cara className="cm-c" k={k} t={0} /> : null}</>;
}

/** Las 24 horas de un chat, en barras: la más alta va marcada */
function Horas({ hs }) {
  const m = Math.max(1, ...hs);
  return (
    <div>
      <div className="cm-ho" aria-hidden="true">{hs.map((v, i) => <i key={i} className={v === m ? 'mx' : undefined} style={{ height: (v / m) * 100 + '%' }} />)}</div>
      <div className="cm-hh"><span>12 AM</span><span>12 PM</span><span>11 PM</span></div>
    </div>
  );
}
/** «Hoy, 6:27 PM», «Ayer, 2:45 PM», «Vie 25, 3:35 PM» */
const cuandoFue = (liga, t) => { const d = utc(t); return isNaN(d) ? '' : diaBreve(liga.diaClave(t), liga.diaClave(liga.ahora)) + ', ' + hora(d); };

/** Los comentarios que flotan en una publicación: entran de a uno, como en un vivo. `turno` sube cuando le toca a ésta */
function Flota({ liga, hilo, u1, turno, alTocar }) {
  const [n, setN] = useState(0);
  const caja = useRef(null);
  const visto = useRef(turno);
  useEffect(() => { if (turno !== visto.current) { visto.current = turno; if (hilo.length > 1) setN((v) => (v + 1) % hilo.length); } }, [turno, hilo.length]);
  const a = n % hilo.length, b = (a - 1 + hilo.length) % hilo.length;
  // el que estaba sube lo que mide el que entra
  useEffect(() => {
    const el = caja.current; if (!el) return;
    const ea = el.querySelector('.a'), eb = el.querySelector('.b');
    if (ea && eb) eb.style.setProperty('--y', -(ea.offsetHeight + 8) + 'px');
  });
  return (
    <div className={cls('cm-vu', u1 && 'u1')} aria-hidden="true" ref={caja} onClick={alTocar}>
      {hilo.map((c, i) => (
        <div key={c.id} className={i === a ? 'a' : hilo.length > 1 && i === b ? 'b' : undefined}>
          <CaraCm liga={liga} c={c} /><p><b>{autorDe(liga, c)}{c.et === 's' ? <i>simulado</i> : c.et === 'l' ? <i>Liga</i> : null}</b><span>{c.tx}</span></p>
        </div>
      ))}
    </div>
  );
}

const urlDe = (it) => (it.url && /^https:\/\//i.test(it.url) ? it.url : it.vid ? 'https://www.youtube.com/watch?v=' + it.vid : it.link && /^https:\/\//i.test(it.link) ? it.link : '');

/** Una publicación de la pared */
function Tapa({ liga, x, A, P, E, ir, ancho, abierta, alAbrir, bandeja, alBandeja, redibuja, turno, oye, alOir, alVer }) {
  const it = x.it;
  const hilo = x.id ? delHilo(it, Date.now()) : [];
  const fel = seFelicita(liga, x);
  const u = x.ty === 'vid' ? urlDe(it) : '';
  const flota = hilo.slice(-6);
  const premio = x.ty === 'pas' && it.premio ? limpio(it.premio) : '';
  const amar = x.ty === 'caz' || x.ty === 'sv' || x.ty === 'cam', negra = x.ty === 'pas' || x.ty === 'ran' || x.ty === 'cre' || x.ty === 'cha';
  const color = x.ty === 'ran' && it.rg ? { '--c': liga.colorRg(it.rg), '--t': '#04110e' } : undefined;
  return (
    <article className={cls('cm-po', 't-' + x.ty, x.uno && 'uno', String(x.ti || '').length > 40 && 'lar', ancho)} style={color} id={x.id ? 'pub-' + x.id : undefined}>
      <div className="cm-pc">
        <Visual liga={liga} x={x} />
        <span className={cls('cm-et', amar && 'am', negra && 'ne')}>{x.et}</span>
        <time dateTime={it.t}>{cuandoFue(liga, it.t)}</time>
        {flota.length && !abierta ? <Flota liga={liga} hilo={flota} u1={/cam|pas|caz/.test(x.ty)} turno={turno} alTocar={alAbrir} /> : null}
        <h3 className="gr">{x.ti}</h3>
        {x.ty === 'sv' && Array.isArray(it.meta) && it.meta[1] ? <div className="cm-ba"><i style={{ width: Math.min(100, (it.meta[0] / it.meta[1]) * 100) + '%' }} /></div> : null}
        {x.p ? <p>{x.p}</p> : null}
        {premio ? <div className="cm-pm"><Img src={liga.d.r2 ? liga.d.r2 + '/web/k-caja.webp' : ''} /><span><b>{premio}</b>{it.completo ? 'El premio del último nivel' : 'El premio del nivel ' + it.nivel}</span></div> : null}
        {it.ll != null && x.ty === 'cam' ? (
          <div className="cm-ois">{oye ? <button type="button" className="cm-oi" onClick={alOir}><Play />Escuchar el evento</button>
            : <button type="button" className="cm-oi" onClick={() => ir('llave/' + encodeURIComponent(it.ll))}><Play />Ver la llave</button>}</div>
        ) : null}
      </div>
      <div className="cm-hi" hidden={!abierta}>{abierta ? <Hilo liga={liga} x={x} E={E} redibuja={redibuja} /> : null}</div>
      <div className="cm-rz">{bandeja ? <Bandeja x={x} A={A} P={P} ir={ir} alElegir={alBandeja} /> : null}</div>
      <div className="cm-ab">
        {u && alVer ? <button type="button" onClick={alVer}>Ver el video</button>
          : u ? <a href={u} target="_blank" rel="noopener">Ver el video</a>
          : fel ? <BotonFelicitar x={x} A={A} abierto={bandeja} alTocar={alBandeja} /> : null}
        {x.id ? (
          <button type="button" aria-expanded={abierta} className={u || fel ? undefined : 'un'} onClick={alAbrir}>
            <Globo /><span>{abierta ? 'Cerrar' : hilo.length ? 'Comentar ' + hilo.length : 'Comentar'}</span>
          </button>
        ) : null}
      </div>
    </article>
  );
}

/** «Campeón de hoy», «Campeones de ayer»: la etiqueta de la portada con su día */
function etiquetaDia(liga, x) {
  if (x.intro) return x.et;
  if (x.it.tipo !== 'campeon') return x.et;
  const d = diaCorto(liga.diaClave(x.it.t), liga.diaClave(liga.ahora));
  const q = x.ns.length > 1 ? 'Campeones' : 'Campeón';
  return d === 'Hoy' || d === 'Ayer' ? q + ' de ' + d.toLowerCase() : q;
}

/** Lo más grande de estos días: hasta cuatro, que pasan solas cada 7 segundos hasta que tocas algo */
function Entrada({ liga, xs, A, P, E, ir, bajar, redibuja, oyen, alOir }) {
  const [n, setN] = useState(0);
  const [mano, setMano] = useState(quieto);
  const [encima, setEncima] = useState(false);
  const [hilo, setHilo] = useState(false);
  const [band, setBand] = useState(false);
  const [cam, setCam] = useState(false);
  const { dc } = quienMira();
  const i = Math.min(n, xs.length - 1);
  const x = xs[i] || null;
  const pon = (j, solo) => { setN(j); setHilo(false); setBand(false); setCam(!!solo); if (!solo) setMano(true); };
  if (!x) {
    return (
      <section className="cm-h cm-p1" aria-label="Lo más grande de hoy"><div className="an"><div className="cm-pg">
        <div className="cm-pt">
          <div><span className="cm-et">Publicaciones</span></div>
          <div className="cm-st"><h1 className="gr">Estos días no pasó nada grande</h1></div>
          <div className="cm-st"><p>Aquí sale solo lo que hace la gente: quién gana, quién sube y quién saca tarjeta.</p></div>
        </div>
        <div className="cm-ac" data-n="2">
          {dc ? <button type="button" className="go" onClick={() => ir('eventos')}><span>Ver dónde competir</span></button>
            : <button type="button" className="go" onClick={() => entrar()}><span>Entrar</span></button>}
          <button type="button" onClick={bajar}><span>Ver qué pasó</span></button>
        </div>
      </div></div></section>
    );
  }
  const it = x.it;
  const com = x.id ? delHilo(it, Date.now()) : [];
  const fel = !x.intro && seFelicita(liga, x);
  const k = x.ty === 'caz' ? (x.ks[0] || x.a) : x.ks[0] || '';
  const botones = x.intro ? [
    dc ? <button key="p" type="button" className="go" onClick={() => ir('eventos')}><span>Ver dónde competir</span></button>
      : <button key="p" type="button" className="go" onClick={() => entrar()}><span>Entrar</span></button>,
    <button key="m" type="button" onClick={bajar}><span>Ver qué pasó hoy</span></button>,
  ] : [
    it.ll != null && oyen.has(String(it.ll)) ? <button key="p" type="button" className="go" onClick={() => { setMano(true); alOir(x); }}><Play /><span>Escuchar<i> el evento</i></span></button>
      : it.ll != null ? <button key="p" type="button" className="go" onClick={() => ir('llave/' + encodeURIComponent(it.ll))}><Play /><span>Ver la llave</span></button>
      : x.ty === 'caz' ? <button key="p" type="button" className="go" onClick={() => ir('ranking/mw')}><span>Ver Se busca</span></button>
      : k && tieneTarjeta(liga, k) ? <button key="p" type="button" className="go" onClick={() => ir('r/' + encodeURIComponent(k))}><span>Ver su tarjeta</span></button>
      : k ? <button key="p" type="button" className="go" onClick={() => ir('r/' + encodeURIComponent(k))}><span>Ver su perfil</span></button> : null,
    fel ? <BotonFelicitar key="f" x={x} A={A} abierto={band} alTocar={() => { setMano(true); setBand(!band); setHilo(false); }} /> : null,
    x.id ? <button key="c" type="button" aria-expanded={hilo} onClick={() => { setMano(true); setHilo(!hilo); setBand(false); }}><Globo /><span>{hilo ? 'Cerrar' : 'Comentar' + (com.length ? ' ' + com.length : '')}</span></button> : null,
  ].filter(Boolean);
  const corre = !mano && xs.length > 1;
  return (
    <section className={cls('cm-h cm-p1', corre && 'rt', corre && (encima || hilo || band) && 'rt-q', cam && 'cam')} aria-label="Lo más grande de hoy" style={{ '--rt': '7000ms' }}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') setEncima(true); }} onPointerLeave={() => setEncima(false)}
      onAnimationEnd={(e) => { if (e.animationName === 'rt' && corre) pon((i + 1) % xs.length, true); }}>
      <Img className="cm-fo" src={x.bg} />
      <div className="an">
        <div className="cm-pg">
          <div className="cm-pt">
            {/* la etiqueta va con su título: los cuatro ocupan el mismo sitio, y suelta quedaba lejos del título corto */}
            <div className="cm-st cm-te">{xs.map((s, j) => (
              <div key={j} className={String(s.ti || '').length > 22 ? 'lar' : undefined} aria-hidden={j === i ? undefined : true}><span className={cls('cm-et', s.it.tipo === 'campeon' && 'am')}>{etiquetaDia(liga, s)}</span>
                {j === i ? <h1 className="gr">{s.ti}</h1> : <span className="gr cm-h1">{s.ti}</span>}</div>))}</div>
            <div className="cm-st">{xs.map((s, j) => <p key={j} aria-hidden={j === i ? undefined : true}>{s.intro ? s.p : [s.p, mayus(cuandoFue(liga, s.it.t)) + '.'].filter(Boolean).join(' ')}</p>)}</div>
          </div>
          <div className="cm-pq">{k ? (tieneTarjeta(liga, k) ? <ImgTarjeta liga={liga} k={k} /> : <Cara className="cm-q" k={k} t={0} lazy={false} />) : null}</div>
          <div className="cm-ac" data-n={botones.length}>
            {botones}
            {band ? <Bandeja x={x} A={A} P={P} ir={ir} alElegir={() => setBand(false)} /> : null}
          </div>
          <div className="cm-di">
            {x.intro ? <p>Toca abajo lo que pasó y lee lo que dice la gente.</p> : com.length ? com.slice(-2).reverse().map((c) => (
              <button key={c.id} type="button" aria-label="Leer los comentarios" onClick={() => { setMano(true); setHilo(true); }}>
                <CaraCm liga={liga} c={c} /><span><b>{autorDe(liga, c)}</b><i>{c.tx}</i></span>
              </button>
            )) : x.id ? <button type="button" onClick={() => { setMano(true); setHilo(true); }}><span><b>Nadie dijo nada todavía</b><i>Toca aquí y empieza tú.</i></span></button> : null}
          </div>
          {hilo ? <div className="cm-ht in"><Hilo liga={liga} x={x} E={E} redibuja={redibuja} /></div> : null}
        </div>
        {xs.length > 1 ? (
          <div className="cm-pf" role="group" aria-label="Lo más grande de estos días">
            {xs.map((s, j) => (
              <button key={j} type="button" aria-pressed={j === i} onClick={() => pon(j)}>
                <b className="gr">{pestana(s)[0]}</b><span>{pestana(s)[1]}</span>{s.ks[0] ? <Cara className="cm-c" k={s.ks[0]} t={0} /> : null}
              </button>
            ))}
            {quieto() ? null : <button type="button" className="rt-b" onClick={() => setMano(!mano)}>{mano ? 'Pasar solos' : 'Pausar'}</button>}
          </div>
        ) : null}
      </div>
    </section>
  );
}

/** A quién nadie felicitó todavía: cuatro a la vez; cuando felicitas a uno, aparece otro */
function Felicitalos({ liga, xs, A, P }) {
  const { dc } = quienMira();
  const [band, setBand] = useState('');
  const cola = useMemo(() => {
    const vistos = new Set();
    return xs.filter((x) => seFelicita(liga, x) && !Number(A.cu[x.id] || 0) && !A.mios[x.id] && !vistos.has(x.ks[0]) && vistos.add(x.ks[0]));
  }, [xs, liga]); // eslint-disable-line react-hooks/exhaustive-deps
  const [puestos, setPuestos] = useState(null);
  const [hechos, setHechos] = useState(0);
  const ids = puestos || cola.slice(0, 4).map((x) => x.id);
  const porId = (id) => xs.find((x) => x.id === id);
  const quedan = cola.filter((x) => !A.mios[x.id]).length;
  if (!ids.length) return null;
  const { mias, todas } = reaccionesTodas(P);
  const felicita = (x, pos, e) => {
    if (!W.felicitar) return;
    setBand('');
    W.felicitar(x.id, e);
    setHechos((h) => h + 1);
    const sig = cola.find((c) => !ids.includes(c.id) && !A.mios[c.id]);
    if (sig) setTimeout(() => setPuestos((p) => { const q = (p || ids).slice(); if (q[pos] === x.id) q[pos] = sig.id; return q; }), 1400);
    else setPuestos(ids);
  };
  return (
    <section className="cm-a"><div className="an cm-fg">
      <div>
        <h2 className="gr">Felicítalos tú primero</h2>
        <p>{dc ? 'Elige con qué y les llega. Cuando felicitas a uno, aparece otro.' : 'No hace falta conocerlos. Elige con qué y les llega.'}</p>
        <b className="cm-mu" role="status" style={{ fontSize: 18 }}>{quedan ? (hechos ? 'Van ' + hechos + '. Quedan ' + quedan + '.' : 'Hay ' + quedan + ' esperando.') : 'Ya les llegó a todos. Buena esa.'}</b>
      </div>
      <ul className="cm-fl">
        {ids.map((id, pos) => {
          const x = porId(id);
          if (!x) return null;
          const ya = !!A.mios[id];
          return (
            <li key={id}>
              <Cara className="cm-q" k={x.ks[0]} t={0} />
              <div className="cm-f1"><b>{x.ns[0] || liga.nombreDe(x.ks[0], '')}</b><span>{hizo(x)}</span></div>
              <div className="cm-rz">
                {band === id && !ya ? (
                  <div className="cm-rx ch" role="group" aria-label="Con qué felicitas"><div className="ops">
                    {todas.map(([e, nv]) => {
                      const tengo = mias.includes(e);
                      return (
                        <button key={e} type="button" className={tengo ? undefined : 'no'} aria-pressed={false} aria-label={tengo ? 'Felicitar con ' + e : e + ', se gana en el nivel ' + nv + ' de Premium'}
                          onClick={() => { if (tengo) felicita(x, pos, e); }}><b>{e}</b><span>{tengo ? (nv ? 'Tuya' : 'De todos') : 'Nivel ' + nv}</span></button>
                      );
                    })}
                  </div></div>
                ) : null}
              </div>
              <button type="button" className="cm-fb" aria-pressed={ya} aria-expanded={band === id} disabled={ya || !!A.va[id]}
                onClick={() => { if (!dc) { entrar(); return; } setBand(band === id ? '' : id); }}>{ya ? (miReaccion(A, id) || '👏') + ' Felicitado' : band === id ? 'Cerrar' : 'Felicitar'}</button>
            </li>
          );
        })}
      </ul>
    </div></section>
  );
}

const DIA3 = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
/** «Ayer», «Vie 25»: el día, corto, para la lista de los otros días */
function diaBreve(k, hoyK) {
  const c = diaCorto(k, hoyK);
  if (c === 'Hoy' || c === 'Ayer') return c;
  const d = new Date(k + 'T12:00:00Z');
  return DIA3[d.getUTCDay()] + ' ' + d.getUTCDate();
}

const porPagina = () => (W.innerWidth > 1000 ? 9 : W.innerWidth > 740 ? 6 : 5);

export default function Publicaciones({ liga, ruta, ir }) {
  const A = useAplausos();
  const E = useComentarios();
  const { dc } = quienMira();
  const P = usePase(!!dc);
  const [, setV] = useState(0);
  const redibuja = () => setV((n) => n + 1);
  const foco = /^[0-9a-f]{12}$/.test(ruta.partes[0] || '') ? ruta.partes[0] : '';
  const [fil, setFil] = useAlVolver('pu-fil', '');
  const [q, setQ] = useAlVolver('pu-q', '');
  const [mas, setMas] = useAlVolver('pu-mas', 1);
  const [abierta, setAbierta] = useState(foco);
  const [band, setBand] = useState('');
  const [sigoPrimero, setSigoPrimero] = useState(false);
  const [dias, setDias] = useState({});
  const pared = useRef(null);
  // escuchar un evento y ver un video, sin salir de la página
  const grabados = useLista();
  const oyen = useMemo(() => new Set((grabados || []).map((e) => String(e.ll))), [grabados]);
  const [oir, setOir] = useState(null);
  const [ver, setVer] = useState(-1);
  const [vistas, setVistas] = useState(() => new Set());
  const [premio, setPremio] = useState(null);
  const [otrosChats, setOtrosChats] = useState(false);
  const dichos = new Set();
  // los comentarios pasan de a uno en toda la pared, cada cuatro segundos; se paran con el botón, con el mouse o el teclado encima
  const [paro, setParo] = useState(false);
  const [turno, setTurno] = useState([0, '']);
  // «Lo mío sale solo»: lo guarda la misma ruta de Tu cuenta (`/api/avisos/muro-mio`)
  const [mio, setMio] = useState(null);
  const [mioVa, setMioVa] = useState(false);
  useEffect(() => {
    let vivo = true;
    if (dc && W.conCuenta) Promise.resolve(W.conCuenta('/api/avisos/muro-mio', {})).then((j) => { if (vivo && j && j.ok) setMio(j); }).catch(() => {});
    return () => { vivo = false; };
  }, [dc && dc.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const cambiaMio = async () => {
    if (!W.conCuenta || !mio || mioVa) return;
    setMioVa(true);
    try { const j = await W.conCuenta('/api/avisos/muro-mio', { publicar: mio.publica === false }, 'p'); if (j && j.ok) setMio(j); } catch (e) { /* queda como estaba */ } finally { setMioVa(false); }
  };
  const todos = useMemo(() => liga.muroLimpio().filter((it) => it.tipo !== 'anuncio').map((it) => {
    const x = armar(liga, it);
    if (!x) return null;
    const f = x.ty === 'pas' && x.ks.length === 1 ? liga.quienK(x.ks[0]) : null;
    x.uno = !!(f && f.cc && tieneTarjeta(liga, x.ks[0]));
    // un rango nuevo, un top 10 o una racha: con la escena de su servidor y su tarjeta, como un campeón (sola quedaba vacía)
    if (x.ty === 'ran' && !it.rg && x.ks[0] && (x.bg || tieneTarjeta(liga, x.ks[0]))) x.ty = 'cam';
    if (it.tipo === 'tarjeta') x.cartas = it.carta ? [it.carta] : [];
    return x;
  }).filter(Boolean).reduce((out, x) => {
    // las tarjetas nuevas de una misma persona en un mismo día van en UNA publicación, con todas
    const a = x.it.tipo === 'tarjeta' ? out.find((o) => o.it.tipo === 'tarjeta' && o.ks[0] === x.ks[0] && liga.diaClave(o.it.t) === liga.diaClave(x.it.t)) : null;
    if (!a) { out.push(x); return out; }
    x.cartas.forEach((c) => { if (!a.cartas.includes(c)) a.cartas.push(c); });
    const ns = ['temporada', 'competitivo', 'servidor', 'pais'].filter((c) => a.cartas.includes(c)).map((c) => CARTA_N[c]);
    a.ti = (a.ns[0] || liga.nombreDe(a.ks[0], '')) + ' ya tiene sus tarjetas';
    a.p = 'De ' + y(ns) + '.';
    return out;
  }, []), [liga]);
  const deCasa = !!((quienMira().dc || {}).clave);
  const destacadas = useMemo(() => {
    const desde = liga.ahora - 3 * 86400000;
    const xs = todos.filter((x) => FUERTE(x.it) && utc(x.it.t) >= desde).slice(0, 4);
    // quien todavía no es de la Liga ve primero qué es esto (como en la maqueta), y detrás lo de siempre
    if (deCasa) return xs;
    const uno = (liga.d.tabla || [])[0];
    return [{ intro: true, ty: 'intro', et: 'Under Legends', ti: 'La liga de freestyle en español', it: {}, ns: [], ks: uno ? [uno.k] : [], id: '',
      p: 'Te anotas gratis, rapeas por voz y cada batalla cuenta. Aquí ves quién gana, quién sube y qué dice la gente.', bg: liga.d.r2 ? liga.d.r2 + '/web/ia-microfono.webp' : '' }].concat(xs.slice(0, 3));
  }, [todos, liga, deCasa]);
  const sigo = liga.sigueTodos || [];
  const lista = useMemo(() => {
    const nq = llano(q.trim());
    let L = todos.filter((x) => (!fil || x.f === fil) && (!nq || llano(x.ti + ' ' + x.p + ' ' + x.ns.join(' ') + ' ' + x.nsv + ' ' + siglaDe(x.sv)).includes(nq)));
    if (sigoPrimero && sigo.length) L = L.slice().sort((a, b) => (b.ks.some((k) => sigo.includes(k)) ? 1 : 0) - (a.ks.some((k) => sigo.includes(k)) ? 1 : 0));
    return fil || nq || foco ? L : mezcla(L);
  }, [todos, fil, q, sigoPrimero]); // eslint-disable-line react-hooks/exhaustive-deps
  // la publicación de un enlace (`#/publicaciones/<id>`): se abre su hilo y la pared baja hasta ella
  useEffect(() => {
    if (!foco) return undefined;
    const i = lista.findIndex((x) => x.id === foco);
    if (i < 0) return undefined;
    setMas((m) => Math.max(m, Math.ceil((i + 1) / porPagina())));
    setAbierta(foco);
    let deja = null;
    const t = setTimeout(() => { deja = cuandoEste(() => pared.current && pared.current.querySelector('#pub-' + foco), (el) => el.scrollIntoView({ block: 'center' })); }, 120);
    return () => { clearTimeout(t); if (deja) deja(); };
  }, [foco, todos.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const cuenta = (k) => (k ? todos.filter((x) => x.f === k).length : todos.length);
  const pag = porPagina();
  const L = lista.slice(0, mas * pag), n = L.length, r = n % 3, ancho = W.innerWidth;
  const anchoDe = (i) => (ancho > 1000 ? (n === 1 ? 'd3' : (r === 2 && i === 0) || (r === 1 && (i === 0 || i === 3)) ? 'd2' : '') : ancho > 740 ? (n % 2 && i === 0 ? 'd2' : '') : '');
  const bajar = () => { if (pared.current) pared.current.scrollIntoView({ behavior: quieto() ? 'auto' : 'smooth', block: 'start' }); };
  // lo que se dijo en los chats (los días fuertes de cada servidor) y lo que subió la gente
  const chats = useMemo(() => liga.muroLimpio().filter((it) => it.tipo === 'svchat').map((it) => { const ct = liga.chatTexto(it, false); return ct && ct.tit ? { it, ct } : null; }).filter(Boolean).slice(0, 4), [liga]);
  const promos = useMemo(() => todos.filter((x) => x.it.tipo === 'promo' && urlDe(x.it)).slice(0, 12), [todos]);
  const mirar = (x) => {
    const i = promos.indexOf(x);
    if (i < 0) return;
    setVer(i);
    setVistas((v) => new Set(v).add(x.id));
    // el premio lo decide el servidor: 50 puntos, hasta tres al día (`/api/avisos/promo-vio`)
    if (x.id && W.conCuenta && W.DC) {
      Promise.resolve(W.conCuenta('/api/avisos/promo-vio', { id: x.id })).then((j) => {
        if (!j || !j.ok) return;
        setPremio(j);
        if (j.nuevo) W.dispatchEvent(new CustomEvent('lg:promo', { detail: j }));
      }).catch(() => {});
    }
  };
  const notaPremio = !dc ? 'Con cuenta, cada una te da 50 Puntos de Tienda.'
    : premio ? (premio.pago ? 'Ganaste ' + num(premio.pago) + ' Puntos de Tienda. ' : '') + 'Llevas ' + Math.min(premio.tope || 3, premio.hoy || 0) + ' de ' + (premio.tope || 3) + ' por hoy.' : '';
  useEffect(() => {
    if (paro || quieto()) return undefined;
    const t = setInterval(() => {
      const w = pared.current && pared.current.querySelector('.cm-w');
      if (!w || document.hidden || w.matches(':hover') || w.contains(w.getRootNode().activeElement)) return;
      const L = [...w.querySelectorAll('.cm-po')].filter((a) => { const r = a.getBoundingClientRect(); return r.bottom > 90 && r.top < W.innerHeight - 60 && a.querySelectorAll('.cm-vu>div').length > 1; });
      if (L.length) setTurno(([n]) => [n + 1, L[(n + 1) % L.length].id]);
    }, 4000);
    return () => clearInterval(t);
  }, [paro]);
  const tira = useRef(null);
  // los otros días: de cada día anterior, lo más fuerte y hasta tres cosas más
  const hoyK = liga.diaClave(liga.ahora);
  const otros = useMemo(() => {
    const m = new Map();
    todos.forEach((x) => { const k = liga.diaClave(x.it.t); if (k === hoyK) return; if (!m.has(k)) m.set(k, []); m.get(k).push(x); });
    return [...m.entries()].slice(0, 5).map(([k, xs]) => { const a = xs.find((x) => FUERTE(x.it)) || xs[0]; return [k, a.ti, xs.filter((x) => x !== a).slice(0, 3).map((x) => x.ti)]; });
  }, [todos, liga, hoyK]);
  return (
    <>
      <PorPartes primero={W.innerWidth > 740 ? 3 : 2}>
      <Entrada liga={liga} xs={destacadas} A={A} P={P} E={E} ir={ir} bajar={bajar} redibuja={redibuja} oyen={oyen} alOir={setOir} />
      <Felicitalos liga={liga} xs={todos} A={A} P={P} />
      <section className="cm-b" ref={pared} aria-labelledby="cmt3"><div className="an">
        <div className="cm-t"><h2 className="gr" id="cmt3">Todo lo que pasó</h2><div><p>{dc ? 'Sale solo, apenas pasa. Los comentarios juntan lo que escriben aquí y lo que se dijo de cada cosa.' : 'Nadie tiene que escribir nada: la Liga lo cuenta sola. El día que compitas, sales tú.'}</p>
          <button type="button" className="lk cm-vp" aria-pressed={paro} onClick={() => setParo(!paro)}>{paro ? 'Que sigan pasando' : 'Parar los comentarios'}</button></div></div>
        <div className="cm-mf">
          <div className="cm-ch" role="group" aria-label="Qué quieres ver">
            {FILTROS.map(([k, t]) => { const c = cuenta(k); return c ? <button key={k} type="button" aria-pressed={fil === k} onClick={() => { setFil(k); setMas(1); setAbierta(''); }}>{t}<i>{c}</i></button> : null; })}
          </div>
          <input type="search" value={q} onChange={(e) => { setQ(e.target.value); setMas(1); setAbierta(''); }} placeholder="Rapero, servidor o evento" aria-label="Busca en las publicaciones" />
        </div>
        <div className="cm-w">
          {n ? L.map((x, i) => (
            <Tapa key={x.id || x.ti + i} liga={liga} x={x} A={A} P={P} E={E} ir={ir} ancho={anchoDe(i)} redibuja={redibuja}
              abierta={!!x.id && abierta === x.id} alAbrir={() => { setAbierta(abierta === x.id ? '' : x.id); setBand(''); }}
              bandeja={!!x.id && band === x.id} alBandeja={() => { if (!dc) { entrar(); return; } setBand(band === x.id ? '' : x.id); }}
              turno={x.id && turno[1] === 'pub-' + x.id ? turno[0] : 0} oye={x.it.ll != null && oyen.has(String(x.it.ll))} alOir={() => setOir(x)}
              alVer={promos.includes(x) ? () => mirar(x) : null} />
          )) : (
            <div className="cm-nada">
              <h3 className="gr">{q.trim() ? 'Nada con «' + q.trim() + '»' : 'Todavía no hay publicaciones'}</h3>
              <p>{q.trim() ? 'Prueba con el nombre de un rapero, de un servidor o de un evento.' : 'Apenas alguien gane, suba o saque tarjeta, sale aquí.'}</p>
              {q.trim() || fil ? <Boton tono="n" chico className="n k" onClick={() => { setQ(''); setFil(''); }}>Ver todas las publicaciones</Boton> : null}
            </div>
          )}
        </div>
        <div className="cm-ms">
          {lista.length > n ? <><Boton tono="n" chico className="n k" onClick={() => setMas(mas + 1)}>Ver {lista.length - n} más</Boton><span className="cm-mu">Vas por {n} de {lista.length}</span></>
            : <span className="cm-mu">{lista.length ? (lista.length === 1 ? 'Es la única' : 'Son las ' + lista.length) + (fil || q.trim() ? ' de este tipo' : ' de estos días') : ''}</span>}
        </div>
      </div></section>
      {chats.length ? (
        <section className="cm-m" aria-labelledby="cmt4"><div className="an">
          <div className="cm-t"><h2 className="gr" id="cmt4">Lo que dice la gente</h2>
            {chats.length > 2 ? <Boton tono="n" chico className="n k" id="cmcv" aria-expanded={otrosChats} onClick={() => setOtrosChats(!otrosChats)}>{otrosChats ? 'Ver menos' : 'Ver los otros ' + (chats.length - 2)}</Boton> : null}</div>
          {[chats.slice(0, 2), otrosChats ? chats.slice(2) : []].map((grupo, gi) => (grupo.length ? (
          <div className="cm-c2c" id={gi ? 'cmcr' : undefined} key={gi}>
            {grupo.map(({ it, ct }) => {
              // la misma frase dos veces en la sección no dice nada nuevo: la segunda deja su lugar a otra
              const igual = (c) => llano(c.tx).replace(/[^a-z0-9 ]/g, '').replace(/^\s*(chamo|che|manito|bro|loco|wey|parce)\s+/, '').trim();
              const hl = it.id ? delHilo(it, Date.now()).filter((c) => { const t = igual(c); if (!t || dichos.has(t)) return false; dichos.add(t); return true; }).slice(0, 2) : [];
              return (
                <article key={it.id || ct.tit} className="cm-cc">
                  <div className="cz"><Img src={liga.logo(it.sv)} /><div><h3 className="gr">{ct.tit}</h3><p><b>{limpio((liga.svs[it.sv] || {}).nombre || siglaDe(it.sv))}</b>, {liga.cuando(it.t)}.{ct.sub ? ' ' + ct.sub : ''}</p></div></div>
                  {hl.length ? <ul className="cm-gs">{hl.map((c) => <li key={c.id}><CaraCm liga={liga} c={c} /><p><b>{autorDe(liga, c)}{c.et === 's' ? <i>simulado</i> : c.et === 'l' ? <i>Liga</i> : null}</b>{c.tx}</p></li>)}</ul> : null}
                </article>
              );
            })}
          </div>
          ) : null))}
        </div></section>
      ) : null}
      {promos.length ? (
        <section className="cm-n" aria-labelledby="cmt5"><div className="an">
          <div className="cm-t"><div><h2 className="gr" id="cmt5">Lo que subieron</h2><p style={{ marginTop: 12 }}>Temas y batallas de la gente. Cada uno dura una semana aquí. Ver uno te da 50 Puntos de Tienda, hasta tres al día.</p></div>
            <div className="cm-mt">{dc ? <><i aria-hidden="true">{[0, 1, 2].map((i) => <u key={i} className={premio && i < Math.min(3, premio.hoy || 0) ? 's' : undefined} />)}</i>
              <span role="status">{premio ? ((premio.hoy || 0) < (premio.tope || 3) ? 'Llevas ' + (premio.hoy || 0) + ' de ' + (premio.tope || 3) + ' por hoy' : 'Listo por hoy, ganaste ' + num((premio.tope || 3) * 50)) : 'Hasta 3 por día'}</span></>
              : <span>Con cuenta, cada una te da 50 puntos</span>}</div></div>
          <div className="cm-tira" ref={tira} tabIndex={0} role="group" aria-label="Lo que subió la gente esta semana">
            {promos.map((x) => {
              const it = x.it, u = urlDe(it);
              return u ? (
                <button key={x.id || x.ti} type="button" className={'f-' + formaDe(it)} onClick={() => { mirar(x); }}>
                  <ImgVideo it={it} className="im" /><span className="pl2"><Play /></span>{vistas.has(x.id) ? <span className="vi">Vista</span> : null}<span className="tx"><b>{x.ti}</b><span>{x.p}</span></span>
                </button>
              ) : null;
            })}
          </div>
          <div className="cm-ms"><div className="cm-fx">
            <button type="button" aria-label="Anteriores" onClick={() => tira.current && tira.current.scrollBy({ left: -tira.current.clientWidth * 0.8, behavior: quieto() ? 'auto' : 'smooth' })}><Flecha izq /></button>
            <button type="button" aria-label="Siguientes" onClick={() => tira.current && tira.current.scrollBy({ left: tira.current.clientWidth * 0.8, behavior: quieto() ? 'auto' : 'smooth' })}><Flecha /></button>
          </div><button type="button" className="lk" onClick={() => ir('tienda')}>Subir lo mío</button></div>
        </div></section>
      ) : null}
      {otros.length || dc ? (
        <section className="cm-b" aria-labelledby="cmt6"><div className="an cm-ot">
          {otros.length ? (
            <div>
              <h2 className="gr" id="cmt6" style={{ marginBottom: 22 }}>Los otros días</h2>
              <ul className="cm-dl">{otros.map(([k, ti, mas2]) => (
                <li key={k}>
                  <button type="button" aria-expanded={!!dias[k]} disabled={!mas2.length} onClick={() => setDias(Object.assign({}, dias, { [k]: !dias[k] }))}>
                    <b className="gr">{diaBreve(k, hoyK)}</b><span>{ti}</span>{mas2.length ? <i className="cm-fle" /> : null}
                  </button>
                  <ul hidden={!dias[k]}>{mas2.map((t, i) => <li key={i}>{t}</li>)}</ul>
                </li>
              ))}</ul>
            </div>
          ) : <h2 className="gr" id="cmt6">Que salga lo tuyo</h2>}
          <div className="cm-lt">
            {otros.length ? <h3 className="gr" style={{ marginBottom: 16 }}>Que salga lo tuyo</h3> : null}
            <div className="cm-tg">
              {dc ? (
                <>
                  <button type="button" role="switch" aria-checked={!!mio && mio.publica !== false} disabled={!mio || mioVa} onClick={cambiaMio}>
                    <span><b>Lo mío sale solo</b>Cuando ganas, subes o sacas tarjeta, sale con tu nombre. Lo apagas cuando quieras.</span><i />
                  </button>
                  <button type="button" role="switch" aria-checked={sigoPrimero && !!sigo.length} disabled={!sigo.length} onClick={() => { setSigoPrimero(!sigoPrimero); setMas(1); }}>
                    <span><b>Primero la gente que sigo</b>{sigo.length ? 'Sube arriba lo de ' + y(sigo.slice(0, 3).map((k) => liga.nombreDe(k, '')).filter(Boolean)) + (sigo.length > 3 ? ' y los demás' : '') + '.' : 'Todavía no sigues a nadie.'}</span><i />
                  </button>
                </>
              ) : (
                <p style={{ fontSize: 18, lineHeight: 1.45, marginBottom: 18 }}>Con tu cuenta, lo que ganas sale aquí solo, eliges a quién seguir y te suena cuando te contestan.</p>
              )}
            </div>
            {dc ? null : <Boton chico className="n" onClick={() => entrar()}>Entrar</Boton>}
          </div>
        </div></section>
      ) : null}
      </PorPartes>
      {oir ? <OirEvento liga={liga} ll={oir.it.ll} sv={oir.sv} nombre={nombreEv(oir.it.ev, oir.it.ll)} alCerrar={() => setOir(null)} /> : null}
      {ver >= 0 && promos[ver] ? <VerVideo lista={promos} i={ver} nota={notaPremio} alCambiar={(i) => mirar(promos[i])} alCerrar={() => setVer(-1)} /> : null}
    </>
  );
}
