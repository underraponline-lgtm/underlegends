// 🖥️ Las vistas de «La página y lo demás» en Números: la página, qué hace la gente, Buscados y misiones, las redes, el Pase, los Puntos, las crews,
// los chats y los Dragón Drops. Sólo cantidades: quién compró, apostó o abrió qué no llega hasta aquí.
import { useEffect, useState } from 'react';
import { siglaDe } from '../../liga.js';
import { CREW_NUM, DROP_TIPO, GRUPO_TXT, NO_CUENTAN, NOMBRE_SECC_C, ORIGEN_PDT, PASOS_TUTO, RAREZA_DROP, TIPOS_HACEN, VUELVE_TXT, durTxt, masDias, nombreAccion, nombreSecc, pedirVerif } from '../../dashboard.jsx';
import { Barras, Bt, Cargando, Ini, Lo, Tab, mil, pide, pl, porque } from './dash_nucleo.jsx';
import { Vista, usePasos } from './dash_numeros_gente.jsx';
import { NOM, REDES } from './dash_redes_lanzar.jsx';
import { BarrasD, Grandes, Haz, Lista, Mas, Mayu, Nada, Quien, Tabla, cien, corto, elDia, juntas, limpiaT, punto, signo, suma } from './dash_numeros_piezas.jsx';

const secc = (k) => Mayu(limpiaT(NOMBRE_SECC_C[k] || nombreSecc(k)));
/** «{clave: [estos 7 días, los 7 de antes]}» → `[[texto, ahora, antes]]`, lo más usado primero */
const pares = (n, nom, f = () => true) => Object.entries(n || {}).filter(([k, v]) => f(k) && (v[0] || v[1])).map(([k, v]) => [nom(k), v[0] || 0, v[1] || 0]).sort((a, b) => b[1] - a[1] || b[2] - a[2]);
const conAntes = (L) => L.map(([t, n, a]) => [t, n, <>{mil(n)}{a ? <small> antes {mil(a)}</small> : null}</>]);
const TodoT = ({ L, et, H = ['', 'Esta semana', 'La anterior'] }) => <Tabla et={et} H={H} L={L.map(([t, n, a]) => [t, mil(n), a == null ? 'sin dato' : mil(a)])} />;

// desde el lunes 4 de enero el tutorial son los tres toques del Lobby (toques.jsx); antes, los cinco pasos de siempre
const PASOS_T = () => (Date.now() >= Date.UTC(2027, 0, 4, 5) ? ['el casete', 'el evento', 'tu tarjeta', ...PASOS_TUTO.slice(3)] : PASOS_TUTO);

// por qué no entró alguien, contando a todos (`NO_ENTRE` de cuenta.js, desde el 02/01/2027)
const MAL_E = [['cancelado', 'cancelaron'], ['otro', 'volvieron en otro navegador'], ['discord_ocupado', 'Discord no contestaba'], ['sesion_ocupada', 'falló lo nuestro'], ['discord', 'no se confirmó la cuenta'], ['red', 'se quedaron sin internet'], ['rechazo', 'Discord no los dejó pasar']];
/** 🚪 Quién toca «Entrar» y hasta dónde llega. Cuenta navegadores que nunca habían entrado (`pasoEntrar()`, cuenta.js) */
function Puerta({ t }) {
  const x = t.ent_toca || 0, si = t.ent_si || 0, no = t.ent_no || 0, mal = t.ent_mal || 0, se = Math.max(0, x - si - no - mal);
  const por = MAL_E.map(([k, d]) => [d, t['mal_' + k] || 0]).filter((y) => y[1]).sort((p, q) => q[1] - p[1]);
  return (
    <div><h4>Entrar con su cuenta, de cada 100 que tocan «Entrar»</h4>
      {x ? <><BarrasD tope={100} L={[['Entran', cien(si, x)], ['Ven la pantalla de Discord y no vuelven', cien(se, x)], ['Dicen que no en Discord', cien(no, x)], ['Vuelven y algo falla', cien(mal, x)]]} />
        <p>Son {pl(x, 'aparato', 'aparatos')} en dos semanas{t.ent_ve ? '. La Entrada la vieron ' + mil(t.ent_ve) : ''}{t.ent_app ? '. Desde el navegador de otra app, como TikTok o Instagram, tocaron ' + mil(t.ent_app) : ''}.</p></>
        : <Nada>Todavía no lo tocó nadie nuevo.</Nada>}
      {por.length ? <p>Veces que alguien no pudo entrar, contando a todos: {por.map(([d, n]) => d + ', ' + mil(n)).join(' · ')}.</p> : null}</div>
  );
}

/** ── La página ── */
export function Pagina({ D, S, hoy }) {
  const { d } = D, L = pares((d.secciones || {}).n, secc, (k) => !/^[ip]-/.test(k)), U = d.uso_semanas || [], w = U[U.length - 1], v = U[U.length - 2], t = (d.tutorial || {}).n || {}, saltos = PASOS_T().map((x, i) => [Mayu(x), t['salta' + i] || 0]).filter((x) => x[1]), [a, setA] = useState(null);
  useEffect(() => { let on = true; if (D.owner) pide('dueno-ahora').then((x) => { if (on) setA(x); }); return () => { on = false; }; }, [D.owner]);
  const e = a && a.ok && a.enganche && a.enganche.pestanas ? a.enganche : null, vt = e ? suma(Object.values(e.vuelven || {}), (x) => x) : 0, top = L[0], baja = L.filter((x) => x[2] >= 10 && x[1] < x[2]).sort((x, y) => x[1] / x[2] - y[1] / y[2])[0];
  const min = (x) => (x == null ? '?' : x < 6e4 ? '<1' : mil(x / 6e4)), F = [['Personas distintas', 'personas'], ['Aparatos que la abrieron', 'abrieron'], ['Con su cuenta', 'web'], ['Hicieron algo', 'hacen'], ['Usaron el bot', 'bot']];
  return (
    <Vista t={top ? 'Lo que más se abre es ' + (/^(Lobby|Ranking|Pase)$/.test(top[0]) ? 'el ' : '') + top[0] : 'Todavía no se abrió nada'}><p>Veces que se abrió cada parte esta semana.</p>
      {L.length ? <><BarrasD L={conAntes(L.slice(0, 8))} />{L.length > 8 ? <Mas t="Ver todas las partes"><TodoT L={L} et="Todas las partes de la página" /></Mas> : null}</> : null}
      <div className="sf-g2 z">{D.owner ? <div><h4>Cuánto se quedan</h4>{a === null ? <Cargando /> : e ? <Grandes L={[[min(e.mediana_con), 'minutos los que tienen cuenta'], [min(e.mediana_sin), 'minutos los que no'], [e.secciones == null ? '?' : punto(e.secciones), 'partes que abre cada uno']]} /> : <Nada>Todavía no hay visitas medidas.</Nada>}</div> : null}
        <div><h4>Dónde dejan el tutorial, de cada 100</h4>{t.tour ? <BarrasD tope={100} L={[['Lo terminan', cien(t.tour_fin || 0, t.tour)], ...saltos.map(([x, n]) => ['En «' + x + '»', cien(n, t.tour)])]} /> : <Nada>Nadie lo vio todavía.</Nada>}</div></div>
      <Puerta t={t} />
      {w ? <Mas t="Cuánta gente entró, semana por semana"><Tabla et="Esta semana contra la anterior, a estas alturas" H={['', 'Esta semana', 'La anterior', 'Cambio']} L={F.map(([x, k]) => { const n = w[k], b = v ? (v.k || v)[k] : null; return [x, n == null ? 'sin dato' : mil(n), b == null ? 'sin dato' : mil(b), n == null || b == null ? 'sin dato' : signo(n - b)]; })} />
        <h4>Todas las semanas</h4><Tabla et="Todas las semanas" H={['Semana', ...F.map((x) => x[0])]} L={U.slice().reverse().map((x) => [corto(x.lunes), ...F.map(([, k]) => (x[k] == null ? 'sin dato' : mil(x[k])))])} /></Mas> : null}
      <Mas t="Hasta hoy, contando a cada persona una vez"><HastaHoy h={d.historico} S={S} hoy={hoy} /></Mas>
      {t.bienv || t.franja || t.pasos || t.llega ? <Mas t="La bienvenida y los primeros pasos"><Grandes L={[[mil(t.bienv || 0), 'vieron la bienvenida, y ' + mil(t.bienv_unirse || 0) + ' tocaron «Unirme»'], [mil(t.bienv_listo || 0), 'la terminaron. «En otro momento», ' + mil(t.bienv_luego || 0)], [mil(t.pasos_fin || 0), 'hicieron los primeros pasos, de ' + mil(t.pasos || 0)]]} /><p>Llegaron por un enlace sin conocernos {mil(t.llega || 0)} y {mil(t.llega_si || 0)} tocaron «Ver cómo». El tutorial corto se les ofreció a {mil(t.franja || 0)} y lo empezaron {mil(t.franja_si || 0)}. El recorrido lo vieron {mil(t.tour || 0)}{t.repite ? ', y ' + mil(t.repite) + ' lo pidieron otra vez en la Guía' : ''}. Cuenta aparatos: quien cambia de celular cuenta otra vez.</p></Mas> : null}
      {e ? <Mas t="¿Se quedan y vuelven?"><p>{e.rebote == null ? '' : 'De cada 100 visitas, ' + mil(e.rebote) + ' duran menos de un minuto. '}{vt ? 'Ya habían venido antes, ' + cien(vt - ((e.vuelven || {}).nuevo || 0), vt) + ' de cada 100. ' : ''}{e.pasada ? 'De los ' + mil(e.pasada) + ' que entraron con su cuenta la semana pasada, volvieron ' + mil(e.volvieron) + '.' : ''}</p>
        <h4>Cuánto dura cada visita</h4><Barras L={(e.grupos || []).map((g) => [Mayu(GRUPO_TXT[g.g] || g.g), g.n])} />{vt ? <><h4>Cuándo habían venido antes</h4><Barras L={VUELVE_TXT.map(([k, x]) => [Mayu(x), (e.vuelven || {})[k] || 0])} /></> : null}
        {(e.frec || []).length ? <><h4>Días que entró cada uno esta semana</h4><Barras L={e.frec.map((x) => [x.g === '1' ? 'Un día' : x.g === '7' ? 'Todos los días' : Mayu(String(x.g).replace('-', ' a ')) + ' días', x.n])} /></> : null}<p>Son {pl(e.pestanas, 'visita medida', 'visitas medidas')}{e.desde ? ' desde el ' + elDia(e.desde) : ''}. La típica dura {durTxt(e.mediana)}.</p></Mas> : null}
      <Haz b="Ver qué hacen" va={() => D.va('numeros/ac')}>{baja ? baja[0] + ' bajó de ' + mil(baja[2]) + ' a ' + mil(baja[1]) + ' veces en una semana. Mira si se movió de lugar o si cambió algo ahí.' : top ? 'Lo que quieras que la gente vea, ponlo donde ya entra: ' + juntas(L.slice(0, 3).map((x) => x[0])) + '.' : 'Cuando alguien entre, aquí se ve por dónde anda.'}</Haz></Vista>
  );
}
/** Los acumulados: los mismos seis del Dashboard de antes, con sus nuevos de 7 días y desde cuándo se cuentan */
function HastaHoy({ h, S, hoy }) {
  const [v, setV] = useState(null);
  useEffect(() => { let on = true; pedirVerif().then((x) => { if (on) setV(x || false); }); return () => { on = false; }; }, []);
  const h7 = masDias(hoy, -7), ver = v && v.ids ? Object.entries(v.ids).filter(([i]) => !NO_CUENTAN.has(i)).map((x) => x[1]) : null, act = v && v.hoy && Array.isArray(v.hoy.ids) ? v.hoy.ids.filter((i) => !NO_CUENTAN.has(String(i))).length : null, ss = (S && S.semanas) || [], u = ss[ss.length - 1];
  const f = (t, n, nu, de) => [t, n == null ? 'sin dato' : mil(n), nu ? '+' + mil(nu) : 'ninguna', de ? elDia(de) : 'el principio'], x = (t, y) => (y ? f(t, y.n, y.nuevos, y.desde) : null), dr = (h || {}).drops;
  return (
    <><Tabla et="Todo lo acumulado hasta hoy" H={['', 'Personas', 'Nuevas en 7 días', 'Desde']} L={[f('Verificados hoy', act != null ? act : ver ? ver.length : null, ver ? ver.filter((y) => y !== 'pre' && y > h7).length : 0, v && v.pre), h && x('Entraron con su cuenta', h.web), h && x('Usaron el bot', h.bot), ss.length ? f('Compitieron en la temporada', suma(ss, (w) => (w.debut || []).length), (u.debut || []).length, ss[0].lunes) : null, h && x('Hicieron algo', h.hace), dr ? f('Abrieron un Dragón Drop', dr.personas, dr.nuevos, dr.desde) : null].filter(Boolean)} />
      <p>{ver && act != null ? 'El rol lo tuvieron alguna vez ' + mil(ver.length) + '. ' : ''}{dr ? 'Drops abiertos, ' + mil(dr.abiertos) + ' de ' + mil(dr.dados) + ' dados.' : ''}</p></>
  );
}

/** ── Qué hace la gente ── */
export function Hacen({ D }) {
  const A = D.d.acciones || {}, F = (A.filas || []).map((x) => [Mayu(limpiaT(nombreAccion(x.que))) + (x.por === 'bot' ? ' (en el chat)' : ''), x.p, x.antes, x.por]).sort((a, b) => b[1] - a[1]), [t, setT] = useState(''), L = t ? F.filter((x) => x[3] === t) : F;
  const lob = pares((D.d.secciones || {}).n, secc, (k) => /^[ip]-/.test(k)), cl = pares((D.d.clics || {}).n, (k) => { const i = k.indexOf(':'); return limpiaT(k.slice(i + 1)) + ', en ' + secc(k.slice(0, i)); }), U = D.d.uso_semanas || [], w = U[U.length - 1] || {}, u = U[U.length - 2] || {}, hp = w.hacen_por || {}, ant = (u.k || {}).hacen_por || u.hacen_por || {}, sube = F.filter((x) => x[2] >= 5 && x[1] > x[2]).sort((x, y) => y[1] / y[2] - x[1] / x[2])[0], tandas = []; for (let i = 0; i < cl.length; i += 50) tandas.push(cl.slice(i, i + 50));
  return (
    <Vista t={F.length ? 'Lo que más hacen: ' + F[0][0].toLowerCase() : 'Todavía nadie hizo nada'}><p>Personas distintas que hicieron cada cosa esta semana{A.personas != null ? ', de ' + mil(A.personas) + ' en total' : ''}.</p>
      <Tab L={[['', 'Todo'], ['web', 'En la página', A.web], ['bot', 'En el chat', A.bot]]} on={t} va={setT} et="Dónde" />
      {L.length ? <><Barras L={L.slice(0, 8).map((x) => [x[0], x[1]])} />{L.length > 8 ? <Mas t="Ver todo lo que hacen"><TodoT L={L} et="Todo lo que hace la gente" /></Mas> : null}</> : <Nada>Nada en 7 días.</Nada>}
      {lob.length ? <><h4>Los botones que más se tocan en el lobby</h4><Barras L={lob.slice(0, 6).map((x) => [x[0], x[1]])} />{lob.length > 6 ? <Mas t="Ver todo el lobby"><TodoT L={lob} et="Lo que se toca en el lobby" /></Mas> : null}</> : null}
      {Object.keys(hp).length ? <Mas t="Aplaudir, comentar, votar y lo demás"><Tabla et="Lo que hicieron, por tipo" H={['', 'Personas', 'Veces', 'La anterior']} L={TIPOS_HACEN.filter(([k]) => hp[k]).map(([k, n]) => [limpiaT(n), mil(hp[k].p), mil(hp[k].n), ant[k] ? mil(ant[k].p) : 'sin dato'])} /></Mas> : null}
      {cl.length ? <Mas t={'Todos los botones que se tocan (' + mil(cl.length) + ')'}><Lista xs={tandas} n={1} k="nu-li">{(x, i) => <li key={i}><TodoT L={x} et="Todos los botones" /></li>}</Lista></Mas> : null}
      <Haz b={D.owner ? 'Ver qué lleva a qué' : 'Ver la página'} va={() => D.va(D.owner ? 'numeros/qq' : 'numeros/pa')}>{sube ? sube[0] + ' subió de ' + mil(sube[2]) + ' a ' + mil(sube[1]) + ' personas. Aprovecha y anúncialo mientras está arriba.' : 'Lo que casi nadie toca, o se explica mejor o sobra. Empieza por el final de la lista.'}</Haz></Vista>
  );
}

/** ── Buscados y misiones ── (sólo el dueño) */
export function Buscados({ D }) {
  const r = usePasos(''), E = (r && r.embudo) || [], peor = E.filter((x) => x.vio >= 5).sort((a, b) => a.logro / a.vio - b.logro / b.vio)[0];
  if (!r) return <Vista t="Buscados y misiones"><Cargando /></Vista>;
  if (!r.ok) return <Vista t="Buscados y misiones"><Nada>{porque(r).replace('guardar', 'leer')}</Nada></Vista>;
  return (
    <Vista t={peor ? limpiaT(peor.nombre) + ': de cada 100 que lo ven, ' + cien(peor.logro, peor.vio) + ' lo logran' : 'Todavía falta gente para comparar'}><p>Personas distintas, en {pl(r.junto_dias || 7, 'día', 'días')}.</p>
      {E.length ? <>{E.map((x) => <div key={x.k}><h4>{limpiaT(x.nombre)}</h4><BarrasD L={[['Lo vieron', x.vio], ['Lo tocaron', x.toco], ['Compitieron', x.compitio], ['Lo lograron', x.logro]].map(([t, n]) => [t, n || 0, mil(n) + (x.vio ? ' (' + cien(n || 0, x.vio) + ' %)' : '')])} /></div>)}<p>Se cuenta hasta 7 días después de verlo: quien lo vio esta semana todavía está a tiempo.</p></> : <Nada>Nadie los vio todavía.</Nada>}
      <Haz b="Ver el Pase" va={() => D.va('numeros/ps')}>{peor ? 'Donde más gente se pierde es en ' + limpiaT(peor.nombre) + ': lo ven ' + mil(peor.vio) + ' y lo tocan ' + mil(peor.toco) + '. ' + (peor.toco < peor.vio / 2 ? 'Hay que decir mejor qué se gana.' : 'Lo tocan, pero no lo terminan: puede ser muy difícil.') : 'Con 5 personas que los vean ya se puede decir algo.'}</Haz></Vista>
  );
}

/** ── Las redes ── */
export function Redes({ D }) {
  const [R, setR] = useState(null);
  useEffect(() => { let v = true; pide('dueno/redes').then((x) => { if (v) setR(x); }); return () => { v = false; }; }, []);
  if (!R) return <Vista t="Las redes"><Cargando /></Vista>;
  const L = R.ok ? REDES.map(([k]) => (R.redes || []).find((x) => x.red === k)).filter(Boolean) : [];
  if (!L.length) return <Vista t="Las redes"><Nada>{R.ok ? 'Todavía no se leyó ninguna red.' : porque(R).replace('guardar', 'leer')}</Nada></Vista>;
  const ll = (x) => (x.llegan || [0])[0] || 0, vs = (x) => (x.vistas || {}).n || 0, top = L.slice().sort((a, b) => ll(b) - ll(a))[0], vi = L.slice().sort((a, b) => vs(b) - vs(a))[0], sd = (n) => (n == null ? 'sin dato' : mil(n));
  return (
    <Vista t={ll(top) ? NOM[top.red] + ' es la que más gente trae' : 'Esta semana nadie llegó por las redes'}><p>Esta semana. La última columna es la que importa: cuántos entraron a la página.</p>
      <Tabla et="Cada red" H={['', 'Vistas', 'Siguen', 'Entraron']} L={L.map((x) => [NOM[x.red], sd((x.vistas || {}).n), sd((x.seg || {}).hoy), mil(ll(x))])} />
      <Haz b="Ver las redes" va={() => D.va('redes')}>{vi.red !== top.red && ll(top) ? NOM[vi.red] + ' es la que más se ve, pero la gente entra por ' + NOM[top.red] + '. En ' + NOM[vi.red] + ' falta decir dónde está la página.' : 'Que cada video termine diciendo dónde se ve el ranking: así las vistas se vuelven visitas.'}</Haz></Vista>
  );
}

/** ── El Pase ── */
export function Pase({ D }) {
  const p = D.d.pase || {}, dist = p.dist || {}, tope = p.niveles || 50, L = [];
  for (let i = 1; i <= tope; i += 10) L.push(['Nivel ' + i + ' a ' + Math.min(tope, i + 9), suma(Object.entries(dist).filter(([n]) => n >= i && n < i + 10), (x) => x[1])]);
  const TR = Object.entries(p.trabados || {}).map(([n, v]) => ['En el nivel ' + n, Array.isArray(v) ? v[1] : v]).filter((x) => x[1]).sort((a, b) => b[1] - a[1]), tot = suma(L, (x) => x[1]), G = [['Hoy', p.hoy], ['Las Tareas de esta semana', p.tareas], ['Las de la temporada', p.temporada]].filter((x) => (x[1] || []).length), v = p.vivo || [0, 0];
  const tramo = (d, a, b) => suma(Object.entries(d || {}).filter(([n]) => n >= a && n <= b), (x) => x[1]);
  return (
    <Vista t={tot ? cien(L[0][1], tot) + ' de cada 100 siguen en los primeros 10 niveles' : 'Todavía nadie tiene nivel'}><p>Raperos en cada tramo, de {tope} niveles.</p>
      <Barras L={L} /><p>{pl(p.con_nivel || 0, 'rapero con nivel', 'raperos con nivel')} de {mil(p.miembros || 0)}. {pl(p.salon || 0, 'llegó', 'llegaron')} al final.</p>
      {TR.length ? <><h4>Dónde se traban</h4><Barras L={TR.slice(0, 6)} /></> : null}
      {G.length ? <Mas t="Lo que cumplen">{G.map(([t, xs]) => <div key={t}><h4>{t}</h4><Barras L={xs.map(([x, n]) => [limpiaT(x), n])} /></div>)}{p.hasta ? <p>La semana del Pase cierra el {elDia(p.hasta)}.</p> : null}</Mas> : null}
      {(p.fotos || []).length || v[0] ? <Mas t="Semana por semana">{(p.fotos || []).length ? <Tabla et="El Pase, semana por semana" H={['Semana', 'Con nivel', 'Del 1 al 3', 'Del 4 al 9', '10 o más', 'El más alto']} L={p.fotos.slice().reverse().map(([s, d]) => [corto(s) || s, mil(tramo(d, 1, 999)), mil(tramo(d, 1, 3)), mil(tramo(d, 4, 9)), mil(tramo(d, 10, 999)), String(Math.max(0, ...Object.keys(d || {}).map(Number)))])} /> : null}{v[0] ? <p>De {pl(v[0], 'día que tocó', 'días que tocó')} «mirar una llave en vivo», en {mil(v[1])} no la miró nadie: casi seguro no había evento.</p> : null}</Mas> : null}
      <Haz b="Ver qué hacen" va={() => D.va('numeros/ac')}>{TR.length ? TR[0][0] + ' hay ' + pl(TR[0][1], 'rapero quieto', 'raperos quietos') + ' hace más de una semana. Ahí conviene un premio que se vea, o una Tarea más corta.' : 'Nadie lleva mucho tiempo trabado. Mira qué Tareas se cumplen menos.'}</Haz></Vista>
  );
}

/** ── Los Puntos ── */
export function Puntos({ D }) {
  const e = D.d.economia;
  if (!e) return <Vista t="Los Puntos"><Nada>La billetera de la temporada todavía no está prendida.</Nada></Vista>;
  const S7 = e.dias.slice(-7), en = suma(S7, (x) => x[1]), sa = suma(S7, (x) => x[2]), O = Object.entries(e.origen || {}), nom = (k) => Mayu(limpiaT(ORIGEN_PDT[k] || k)), E = O.filter((x) => x[1][0]).sort((a, b) => b[1][0] - a[1][0]), Z = O.filter((x) => x[1][1]).sort((a, b) => b[1][1] - a[1][1]), g = cien(sa, en), pers = (k) => (k ? <Quien D={D} n={D.liga.nombreDe(k)} k={k} /> : 'Sin perfil');
  return (
    <Vista t={!en ? 'Esta semana no entraron Puntos' : g >= 90 ? 'Se gasta casi todo lo que entra' : 'Entran más Puntos de los que se gastan'}><p>Puntos de Tienda de esta semana.</p><Barras L={[['Entraron', en], ['Se gastaron', sa]]} />
      <p>{en ? 'Se gasta el ' + g + ' % de lo que entra. ' : ''}Cada uno arranca con {mil(e.inicial)}.</p>
      <Grandes L={[[mil(e.personas), 'personas con Puntos'], [mil(e.mediana), 'tiene la persona del medio'], [Math.round(100 * (e.top_parte || 0)) + ' %', 'lo tienen los 20 de arriba']]} />
      <div className="sf-g2 z"><div><h4>De dónde entran</h4>{E.length ? <Barras L={E.slice(0, 6).map(([k, v]) => [nom(k), v[0]])} /> : <Nada>Nada en 14 días.</Nada>}</div><div><h4>En qué salen</h4>{Z.length ? <Barras L={Z.slice(0, 6).map(([k, v]) => [nom(k), v[1]])} /> : <Nada>Nada en 14 días.</Nada>}</div></div>
      {(e.raros || []).length ? <><h4>Sumaron más de 5.000 en un día</h4><ul className="sf-fs">{e.raros.map(([k, n], i) => <li key={k + i}><Ini k={k} n={k ? D.liga.nombreDe(k) : ''} /><div><b>{pers(k)}</b><span>{mil(n)} en 24 horas. Puede ser un premio grande</span></div>{k ? <Bt k="f" onClick={() => D.ir('r/' + k)}>Ver</Bt> : null}</li>)}</ul></> : null}
      <Mas t="Los que más tienen"><Tabla et="Los que más Puntos tienen" H={['', 'Puntos']} L={(e.top || []).slice(0, 20).map(([k, n]) => [<span key="q">{pers(k)}</span>, mil(n)])} /></Mas>
      <Mas t="Día por día, 14 días"><Tabla et="Los Puntos, día por día" H={['', 'Entraron', 'Se gastaron']} L={e.dias.slice().reverse().map(([x, a, b]) => [corto(x), mil(a), mil(b)])} /><h4>Todo, por origen</h4><Tabla et="Los Puntos, por origen" H={['', 'Entraron', 'Se gastaron']} L={O.slice().sort((a, b) => b[1][0] + b[1][1] - a[1][0] - a[1][1]).map(([k, v]) => [nom(k), mil(v[0]), mil(v[1])])} /></Mas>
      <Haz b={D.hay.amano ? 'Dar o quitar Puntos' : null} va={() => D.va('amano/puntos')}>{en && g < 60 ? 'Sobran ' + mil(en - sa) + ' Puntos por semana. Hacen falta cosas nuevas en la Tienda para gastarlos, no más premios.' : 'Lo que entra y lo que se gasta van parejos. No subas los premios sin sumar algo en la Tienda.'}</Haz></Vista>
  );
}

/** ── Las crews ── */
export function Crews({ D }) {
  const c = D.d.crews_num || {}, s = c.semana || {}, a = c.antes || {}, h = c.hoy || {}, L = CREW_NUM.filter(([k]) => s[k] || a[k]).map(([k, t]) => [Mayu(limpiaT(t).replace(/^…\s*/, '')), s[k] || 0, a[k] || 0]).sort((x, y) => y[1] - x[1]);
  return (
    <Vista t={pl(h.gente || 0, 'persona', 'personas') + ' en ' + pl(h.crews || 0, 'crew', 'crews')}><p>Lo que pasó en las crews esta semana.</p>
      {L.length ? <><Barras L={L.slice(0, 8).map((x) => [x[0], x[1]])} /><Mas t="Contra la semana anterior"><TodoT L={L} et="Las crews, contra la semana anterior" /></Mas></> : <Nada>Todavía no pasó nada esta semana.</Nada>}
      <Grandes L={[[mil(h.de_la_gente || 0), 'crews armadas por la gente'], [mil(h.sin_verificar || 0), 'personas sin verificar'], [mil(h.links || 0), 'enlaces abiertos para entrar']]} />
      <p>{pl(c.paneles || 0, 'dueño de servidor abrió', 'dueños de servidor abrieron')} su panel esta semana.</p>
      <Haz b="Ver las crews" va={() => D.ir('crews')}>{(s.salio || 0) > (s.entro || 0) ? 'Esta semana salieron más de los que entraron. Pregunta a una crew qué les falta.' : h.sin_verificar ? 'Hay ' + pl(h.sin_verificar, 'persona sin verificar', 'personas sin verificar') + ' en las crews. Pídele a cada líder que se lo recuerde a los suyos.' : 'Entran más de los que salen. Buen momento para invitar a armar crews nuevas.'}</Haz></Vista>
  );
}

/** ── Los chats ── */
const MOT = { 'evento falso': 'Evento falso', fraude: 'Fraude', seguridad: 'Seguridad', 'queja de la liga': 'Queja' }, CH_V = 'lg:db-chats';
export function Chats({ D }) {
  const c = D.d.chats, [v, setV] = useState(() => { try { return JSON.parse(localStorage.getItem(CH_V) || '[]') || []; } catch (e) { return []; } }), [m, setM] = useState(''), [n, setN] = useState(4), [todo, setTodo] = useState(false);
  if (!c) return <Vista t="Los chats"><Nada>Todavía no se leyó ninguno. Se leen una vez al día.</Nada></Vista>;
  const L = Object.entries(c.por_sv || {}).map(([sv, x]) => [siglaDe(sv), x.msgs || 0]).sort((a, b) => b[1] - a[1]), M = (c.marcados || []).slice().reverse(), xs = M.filter((x) => (!m || x.motivo === m) && (todo || !v.includes(x.id)));
  const ya = (id) => { const y = v.concat(id).slice(-300); setV(y); try { localStorage.setItem(CH_V, JSON.stringify(y)); } catch (e) { /* sin guardar: vuelve al recargar */ } };
  return (
    <Vista t={L.length && L[0][1] ? 'Donde más se habla es en ' + L[0][0] : 'Los chats están callados'}><p>Mensajes en los chats generales{c.dia ? ', el ' + elDia(c.dia) : ''}.</p>{L.length ? <Barras L={L.slice(0, 10)} /> : null}{L.length > 10 ? <Mas t="Ver todos los servidores"><Tabla et="Mensajes por servidor" H={['', 'Mensajes']} L={L.map((x) => [x[0], mil(x[1])])} /></Mas> : null}
      <h4>Lo importante que se dijo</h4>{M.length ? <Tab L={[['', 'Todo'], ...Object.entries(MOT).filter(([k]) => M.some((x) => x.motivo === k)).map(([k, t]) => [k, t, M.filter((x) => x.motivo === k && !v.includes(x.id)).length])]} on={m} va={(k) => { setM(k); setN(4); }} et="Qué se dijo" /> : null}
      {xs.length ? <ul className="sf-fs">{xs.slice(0, n).map((x) => <li key={x.id}><Lo sv={x.sv} /><div><b>{MOT[x.motivo] || Mayu(x.motivo)}</b><span className="nu-ab">{x.n ? limpiaT(x.n) + ': ' : ''}{x.texto}{v.includes(x.id) ? <em> Visto</em> : null}</span></div><a className="sf-b f" href={'https://discord.com/channels/' + x.g + '/' + x.c + '/' + x.id} target="_blank" rel="noopener noreferrer">Ver mensaje</a>{v.includes(x.id) ? null : <Bt k="f" onClick={() => ya(x.id)}>Ya lo vi</Bt>}</li>)}</ul> : <Nada>{M.length ? 'Ya viste todo lo que había.' : 'Nada importante en los últimos días.'}</Nada>}
      {xs.length > n ? <Bt k="f" onClick={() => setN(n + 15)}>Ver más ({mil(xs.length - n)})</Bt> : null}{M.some((x) => v.includes(x.id)) ? <Bt k="f" aria-pressed={todo} onClick={() => setTodo(!todo)}>{todo ? 'Esconder los vistos' : 'Mostrar los vistos'}</Bt> : null}
      <Haz b="Ver los reportes" va={() => D.va('reportes')}>{xs.some((x) => !v.includes(x.id)) ? 'Hay ' + pl(xs.filter((x) => !v.includes(x.id)).length, 'mensaje', 'mensajes') + ' por mirar. Los de fraude y evento falso, primero: ahí se pierde gente.' : 'Todo mirado. Lo demás de los chats no se guarda.'}</Haz></Vista>
  );
}

/** ── Dragón Drops ── */
export function Drops({ D }) {
  const R = D.d.drops_res || {}, s = R.semana || {}, a = R.antes || {}, P = Object.entries(s.por || {}).map(([k, x]) => [Mayu(limpiaT(DROP_TIPO[k] || k)), x.abiertos || 0, x.dados || 0]).sort((x, y) => y[2] - x[2]), w = R.donde || {}, p = cien(s.abiertos || 0, s.dados || 0), ra = s.rarezas || [];
  return (
    <Vista t={s.dados ? 'Se abren ' + p + ' de cada 100' : 'Esta semana no salió ninguno'}><p>Los que se abrieron esta semana.</p>
      {P.length ? <><Barras L={P.slice(0, 8).map((x) => [x[0], x[1]])} /><Grandes L={[[mil(s.dados || 0), 'se dieron' + (a.dados != null ? '. Antes, ' + mil(a.dados) : '')], [mil(s.abiertos || 0), 'se abrieron' + (a.abiertos != null ? '. Antes, ' + mil(a.abiertos) : '')], [mil(s.personas || 0), 'personas abrieron alguno']]} /></> : <Nada>Ninguno en 7 días.</Nada>}
      {ra.some(Boolean) ? <><h4>Qué rareza tocó</h4><Barras L={RAREZA_DROP.map((t, i) => [Mayu(limpiaT(t)), ra[i] || 0])} /></> : null}
      <Mas t="De dónde salen y dónde se abren">{P.length ? <Tabla et="Cada Drop" H={['', 'Se dieron', 'Se abrieron']} L={P.map((x) => [x[0], mil(x[2]), mil(x[1]) + ' (' + cien(x[1], x[2]) + ' %)'])} /> : null}<p>En la página, {mil(w.web || 0)}. En el chat, {mil(w.discord || 0)}, y {mil(w.mira_discord || 0)} los miraron ahí.{w.desde ? ' Se cuenta desde el ' + elDia(w.desde) + '.' : ''}</p></Mas>
      <Haz b="Ver qué hacen" va={() => D.va('numeros/ac')}>{R.cerrados ? 'Hay ' + pl(R.cerrados, 'Drop sin abrir', 'Drops sin abrir') + ' de ' + pl(R.con_cerrados || 0, 'persona', 'personas') + '. Recordárselo es la forma más fácil de que entren hoy.' : 'Casi todos se abren: la gente sabe dónde están.'}</Haz></Vista>
  );
}
