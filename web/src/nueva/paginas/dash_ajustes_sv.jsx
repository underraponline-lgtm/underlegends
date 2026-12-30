// 🏟️ AJUSTES, SERVIDORES (`servidores()` del artifact): la fila de logos y el servidor elegido, con su puntaje y todo lo suyo. Lo de abajo, que
// es de todos (quién quiere entrar, el consejo, los organizadores…), vive en `dash_ajustes_todos.jsx`.
// La dirección de uno es `dashboard/ajustes/servidores/FFA`: por ahí entran el buscador y «Ver ajustes».
import { useEffect, useRef, useState } from 'react';
import { hace } from '../../dashboard.jsx';
import { escenaDe } from '../../fondos.js';
import { limpio, mult, siglaDe } from '../../liga.js';
import { diaET } from '../../piezas.jsx';
import { escena } from '../piezas.jsx';
import { BENEF, F, FACTORES, Nada, PRESET, T4_PIERDE, T4_SIGUE, aBarra, claveDeId, conSv, corto, filaDe, guardaAj, juntas, may, nomDe, nomId, niveles, prendido, pv, tierDe, todosSv } from './dash_ajustes_nucleo.jsx';
import { Consejo, DondeBot, Entrar, Organizadores, ParaTodos, Probando, QuierenEntrar } from './dash_ajustes_todos.jsx';
import { Bt, Caja, Cargando, Ini, Lo, Sel, Sw, cls, mil, pide, pl, porque, useDosToques, Tab } from './dash_nucleo.jsx';

const PARTES = [['actividad', 'Actividad', 35], ['alcance', 'Alcance', 25], ['calidad', 'Calidad', 25], ['comunidad', 'Comunidad', 15]];
const REC = { bien: 'Va bien en su tier.', subir: 'Puede subir.', revisar: 'Para revisar.', casa: 'Es la casa.', reconocido: 'Es Tier 4: sólo se lee.', volvio: 'Volvió a tener eventos.' };
const MIEMBROS_REC = { 1: 1000, 2: 500, 3: 100 };
const op4 = [1, 2, 3, 4].map((n) => [String(n), 'Tier ' + n]);
const dec = (n) => String(Math.round(10 * (Number(n) || 0)) / 10).replace('.', ',');

// ── lo que puso cada servidor desde su panel (`dueno-socios`): un pedido al abrir ──
function useSocios(D) {
  const [r, setR] = useState(null);
  useEffect(() => { let vivo = true; pide('dueno-socios').then((j) => { if (vivo) setR(j.ok ? j : { error: porque(j) }); }); return () => { vivo = false; }; }, []);
  const hacer = async (sv, accion, listo) => { const j = await pide('dueno-socios', { sv, accion }); if (j.ok) setR(j); D.di(j.ok ? { t: listo } : { mal: true, t: porque(j) }); return j.ok; };
  return [r, hacer];
}

/** Su sigla: tres letras o números, sin repetir la de otro. Con las tres puestas pasa a la barra */
function Sigla({ D, sv, k }) {
  const act = siglaDe(sv), ped = (D.aj.siglas || {})[sv], base = ped || act, [v, setV] = useState(base), pen = D.pen.some((p) => p.k === k), antes = useRef(false);
  // la barra se guardó o se descartó: el campo vuelve a lo guardado
  useEffect(() => { if (antes.current && !pen) setV(base); antes.current = pen; }, [pen, base]);
  const usadas = new Set(todosSv(D).filter((x) => x !== sv).flatMap((x) => [x, siglaDe(x), (D.aj.siglas || {})[x]]).filter(Boolean).map((x) => String(x).toUpperCase()));
  const mal = v.length < 3 ? 'Tienen que ser 3 letras' : v !== base && usadas.has(v) ? 'Ya la usa otro servidor' : '';
  const pon = (x) => {
    const n = x.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3), va = n.length === 3 && !(n !== base && usadas.has(n)) ? n : base;
    setV(n);
    aBarra(D, { k, t: 'La sigla de ' + act, de: base, a: va, raw: va, cual: 'siglas', f: conSv(sv, va), d: 'Sale en las tarjetas y en toda la página.', listo: act + ' se va a leer ' + va + ' desde la próxima revisión.' });
  };
  return <F D={D} k={k} t="Su sigla" d={mal || (ped && ped !== act ? 'Pasa a ' + ped + ' en la próxima revisión' : 'La que sale en las tarjetas')}><input value={v} maxLength={3} spellCheck={false} aria-label="Su sigla" aria-invalid={!!mal} onChange={(e) => pon(e.target.value)} /></F>;
}

const PIERDE3 = 'Sus llaves dejan de contar para el Competitivo y los duelos. Siguen sumando a la Temporada, con 8 raperos o más.';
function SusAjustes({ D, sv }) {
  const { aj, liga, d } = D, G = sv + ' ', c = d.chat || {}, x = filaDe(D, sv), t = tierDe(D, sv), tp = pv(D, G + 't', t), oc = (k) => D.ocup === k, s = siglaDe(sv), YA = 'Guardado: vale desde el próximo minuto.';
  const m = liga.multTodo || {}, man = aj.multiplicadores && aj.multiplicadores.semana === m.id ? aj.multiplicadores.sv || {} : null, ref = Object.assign({}, m.sv || {}, man || {}), vm = ref[sv] == null ? 1 : ref[sv];
  const v = (aj.en_vivo || {})[sv], adm = !!(c.admin || {})[sv], N = niveles(D), nA = N[(c.nivel || {})[sv]] || N.normal || ['Normal'], hab = prendido(D, sv), evd = (c.evd || {})[sv], hora = (aj.pedir_hora || {})[sv], hF = sv === 'FFA', o = ((d.oyentes || {}).sv || {})[sv];
  const tier = (n) => aBarra(D, { k: G + 't', t: 'El tier de ' + s, de: t ? 'Tier ' + t : 'sin elegir', a: 'Tier ' + n, raw: n, cual: 'tiers', f: conSv(sv, Number(n)),
    d: n === '4' ? 'Pierde los puntos, su panel y sus beneficios. Mira en «Lo que recibe» qué pierde y qué sigue.' : n === '3' && t && t < 3 ? PIERDE3 : t === 4 ? 'Cuenta desde ahora: lo que hizo en Tier 4 no suma solo.' : 'Cambia lo que recibe y dónde suman sus llaves.',
    listo: s + ' pasa a Tier ' + n + ' en la próxima revisión.' });
  return (
    <Caja t="Sus ajustes"><ul className="sf-aj">
      {x ? <F D={D} k={G + 't'} t="Tier" d={t === 4 ? 'Sólo se lee: lo que hace ahí no suma' : 'Lo que recibe de la Liga'}><Sel t="Tier" v={String(tp || '')} ocup={oc('tiers')} op={t ? op4 : [['', 'Sin tier'], ...op4]} pon={(n) => n && tier(n)} /></F> : null}
      {m.id ? <F D={D} k={G + 'm'} t="Multiplicador" d={man ? 'Por cuánto valen sus eventos. A mano esta semana' : 'Por cuánto valen sus eventos'}><Sel t="Multiplicador" v={String(pv(D, G + 'm', vm))} ocup={oc('multiplicadores')}
        op={[...new Set(FACTORES.concat(vm))].sort((a, b) => a - b).map((f) => [String(f), mult(f)])}
        pon={(f) => aBarra(D, { k: G + 'm', t: 'El multiplicador de ' + s, de: mult(vm), a: mult(Number(f)), raw: f, cual: 'multiplicadores', d: 'Mueve los puntos de esta semana. Todavía no se guarda.',
          f: (y) => ({ semana: m.id, sv: Object.assign({}, m.sv || {}, y && y.semana === m.id ? y.sv : {}, { [sv]: Number(f) }) }), listo: s + ' pasa a ' + mult(Number(f)) + ' en la próxima revisión.' })} /></F> : null}
      <F D={D} k={G + 'v'} t="El bot en vivo" d={v === undefined ? 'Decide su dueño: lo tiene ' + (adm ? 'prendido' : 'apagado') : 'Lo decidiste tú'}><Sel t="El bot en vivo" v={v === true ? 'si' : v === false ? 'no' : ''} ocup={oc('en_vivo')} op={[['', 'Su dueño'], ['si', 'Prendido'], ['no', 'Apagado']]}
        pon={(y) => guardaAj(D, G + 'v', 'en_vivo', conSv(sv, y === '' ? undefined : y === 'si'), s + ': ' + YA)} /></F>
      <F D={D} k={G + 'j'} t="ULAYA opina" d="Dice quién ganó"><Sw t="ULAYA opina" on={(aj.jurado || {})[sv] !== false} ocup={oc('jurado')} pon={(y) => guardaAj(D, G + 'j', 'jurado', conSv(sv, y ? undefined : false, null), 'Guardado: vale desde la próxima batalla.')} /></F>
      <F D={D} k={G + 'h'} t="Cuánto habla" d={hab ? 'El ritmo de sus mensajes' : 'Ahí el bot no habla'}><Sel t="Cuánto habla" v={N[(aj.en_vivo_nivel || {})[sv]] ? aj.en_vivo_nivel[sv] : ''} ocup={!hab || oc('en_vivo_nivel')} op={[['', 'Su dueño: ' + nA[0]], ...Object.keys(N).map((k) => [k, N[k][0]])]}
        pon={(y) => guardaAj(D, G + 'h', 'en_vivo_nivel', conSv(sv, y || undefined), s + ': ' + YA)} /></F>
      <F D={D} k={G + 'a'} t="Aviso de cada evento" d="A qué chat va"><Sel t="Aviso de cada evento" v={((aj.aviso_evento || {}).sv || {})[sv] || ''} ocup={oc('aviso_evento')} op={[['', 'Donde habla'], ['chat', 'Su general'], ['no', 'No sale']]}
        pon={(y) => guardaAj(D, G + 'a', 'aviso_evento', (z) => ({ sv: conSv(sv, y || undefined)((z || {}).sv), resto: (z || {}).resto || '' }), s + ': vale desde el próximo evento.')} /></F>
      <F D={D} k={G + 'e'} t="Eventos programados" d={evd ? (evd.error === 'permiso' ? 'Al bot le falta el permiso para crearlos' : evd.error ? 'El último falló: ' + evd.error : pl(evd.creados || 0, 'creado', 'creados') + ' en 7 días') : 'Crea uno por cada anuncio'}>
        <Sw t="Eventos programados" on={(aj.eventos_discord || {})[sv] === true} ocup={oc('eventos_discord')} pon={(y) => guardaAj(D, G + 'e', 'eventos_discord', conSv(sv, y ? true : undefined), s + ': ' + YA)} /></F>
      <F D={D} k={G + 'l'} t="Leer los que programa" d="Sus eventos programados entran al calendario"><Sw t="Leer los que programa" on={(aj.leer_programados || {})[sv] !== false} ocup={oc('leer_programados')} pon={(y) => guardaAj(D, G + 'l', 'leer_programados', conSv(sv, y ? undefined : false), s + ': ' + YA)} /></F>
      <F D={D} k={G + 'p'} t="Preguntar la hora" d="Si un anuncio sale sin hora, se la pide a quien lo organiza"><Sw t="Preguntar la hora" on={hora === undefined ? hF : hora} ocup={oc('pedir_hora')} pon={(y) => guardaAj(D, G + 'p', 'pedir_hora', conSv(sv, y === hF ? undefined : y), s + ': ' + YA)} /></F>
      <F D={D} k={G + 'o'} t="Invitar a quien escucha" d={o ? (o.salio ? 'Salió ' + mil(o.salio) : 'Habría salido ' + mil(o.habria)) + ' de ' + pl(o.ev, 'evento', 'eventos') + ' en 14 días' + (o.error ? '. No la pudo mandar ' + mil(o.error) : '') : 'Si 5 escucharon 10 minutos sin competir'}>
        <Sw t="Invitar a quien escucha" on={(aj.invitar_oyentes || {})[sv] === true} ocup={oc('invitar_oyentes')} pon={(y) => guardaAj(D, G + 'o', 'invitar_oyentes', conSv(sv, y ? true : undefined, null), s + (y ? ': sale desde el próximo evento que cierre.' : ': apagada.'))} /></F>
      <Sigla key={sv} D={D} sv={sv} k={G + 's'} />
    </ul></Caja>
  );
}

function Recibe({ D, sv }) {
  const x = filaDe(D, sv), t = Number(pv(D, sv + ' t', tierDe(D, sv))) || 3;
  if (!x) return null;
  if (t === 4) {
    const q = x.t4 || {};
    return <Caja t="Lo que recibe"><h4>Pierde</h4><p>{may(T4_PIERDE)}.</p><h4>Sigue</h4><p>{may(T4_SIGUE)}.</p><h4>Si lo vuelves a subir</h4><p>Todo queda como estaba y empieza a contar desde ese día: lo que hizo mientras tanto no suma solo.{q.desde ? ' Es Tier 4 desde el ' + corto(q.desde) + (q.era ? '; antes, Tier ' + q.era : '') + '.' : ''}</p></Caja>;
  }
  const mios = (D.aj.beneficios || {})[sv] || {}, bloq = x.bloq || [], de = (b) => (bloq.includes(b) ? false : b in mios ? mios[b] : t === tierDe(D, sv) && x.ben && b in x.ben ? x.ben[b] : PRESET[t].includes(b)), s = siglaDe(sv);
  return (
    <Caja t="Lo que recibe"><ul className="sf-aj ch">{BENEF.map(([b, n]) => { const k = sv + ' b' + b, v = de(b), pre = PRESET[t].includes(b); return (
      <F key={b} D={D} k={k} t={n} d={bloq.includes(b) ? (x.setup === 'pendiente' ? 'Espera tu respuesta en «Quieren entrar»' : 'Falta sumarlo al código') : v ? (pre ? '' : 'A mano') : pre ? 'Apagado a mano' : 'No entra en su tier'}>
        <Sw t={n} on={pv(D, k, v)} ocup={bloq.includes(b) || D.ocup === 'beneficios'} pon={(y) => aBarra(D, { k, t: n + ', ' + s, de: v ? 'sí' : 'no', a: y ? 'sí' : 'no', raw: y, cual: 'beneficios', f: (z) => Object.assign({}, z || {}, { [sv]: Object.assign({}, (z || {})[sv] || {}, { [b]: y }) }),
          d: 'Sólo para ' + nomDe(D, sv) + '. Todavía no se guarda.', listo: n + (y ? ' prendido para ' : ' apagado para ') + s + ' desde la próxima revisión.' })} /></F>); })}</ul>
      {Object.keys(mios).length ? <div className="sf-bs"><Bt k="f" onClick={() => aBarra(D, { k: sv + ' bt', t: 'Lo que recibe ' + s, de: 'a mano', a: 'lo de su tier', raw: 1, cual: 'beneficios', f: conSv(sv, undefined), listo: s + ' vuelve a lo que da su tier.' })}>Volver a lo de su tier</Bt></div> : null}
    </Caja>
  );
}

function Puntaje({ D, sv }) {
  const x = filaDe(D, sv), t = tierDe(D, sv), [mas, setMas] = useState(false), T = D.d.tiers || {}, O = D.d.organizadores || {};
  if (!x) return <Caja t="Su puntaje"><p>Este servidor todavía no se mide: el bot sabe de su chat, pero no está entre los de la Liga.</p></Caja>;
  const m = x.m || {}, P = (x.panel || {}).pide || [], falta = P.filter((p) => !p[2]), g = (T.guilds || []).find((y) => y.sv === sv), org = (O.org || []).filter((y) => y.sv === sv), os = (O.sv || []).find((y) => y.sv === sv), ori = ((D.d.primerizos || {}).por_sv || {})[sv];
  const porq = P.length ? '' : limpio(String(x.porque || ''));
  const datos = [m.miembros ? mil(m.miembros) + ' personas' + (m.miembros < (MIEMBROS_REC[t] || 0) ? ' (se recomiendan ' + mil(MIEMBROS_REC[t]) + ')' : '') : '', dec(m.por_semana) + ' eventos por semana', dec(m.por_evento) + ' raperos por evento',
    pl(m.nuevos || 0, 'nuevo', 'nuevos') + (m.nuevos ? ' (volvió el ' + Math.round((100 * (m.volvieron || 0)) / m.nuevos) + ' %)' : ''), m.eventos ? dec((m.ayudas || 0) / m.eventos) + ' ayudas por llave' : '', m.anuncios ? 'staff en el ' + Math.round((100 * (m.con_staff || 0)) / m.anuncios) + ' % de sus anuncios' : '',
    m.cancelados ? pl(m.cancelados, 'cancelado', 'cancelados') : '', m.promos ? pl(m.promos, 'promo', 'promos') : '', m.ligas ? pl(m.ligas, 'liga', 'ligas') : ''].filter(Boolean);
  const bot = x.bot === false ? 'Hay que invitarlo para que lea sus anuncios.' : (sv === 'FFA' ? 'Graba siempre. ' : 'Graba cuando hay una llave. ') + (prendido(D, sv) ? 'El VS en vivo sale.' : 'El VS en vivo no sale.');
  return (
    <Caja t="Su puntaje"><ul className="sf-br q">{PARTES.map(([k, n, tope]) => { const v = (x.partes || {})[k] || 0; return <li key={k}><span>{n}</span><b>{v} de {tope}</b><i style={{ '--w': Math.min(1, v / tope) }} /></li>; })}</ul>
      <p className="d2">{REC[x.rec] || ''}{x.antes && x.compara !== false ? ' Antes tenía ' + x.antes + '.' : ''}{t !== 4 && P.length ? (falta.length ? ' Para quedarse en Tier ' + x.tier + ' le falta: ' + juntas(falta.map((p) => String(p[0]).toLowerCase() + ' (' + p[1] + ')')) + '.' : ' Cumple todo lo que pide su tier.') : porq ? ' ' + may(porq) + (/[.!?]$/.test(porq) ? '' : '.') : ''}{x.mide_desde ? ' Recién llegó: se mide desde el ' + corto(x.mide_desde) + '.' : ''}</p>
      <div className="sf-bs"><Bt k="w" onClick={() => D.ir('socio?sv=' + sv)}>Abrir su panel</Bt><Bt k="f" aria-expanded={mas} onClick={() => setMas(!mas)}>Su equipo y el bot</Bt></div>
      {mas ? <>
        {t !== 4 && P.length ? <><h4>Lo que pide su tier</h4><ul className="sf-fs">{P.map(([q, c, si, desde]) => <li key={q}><div><b>{q}</b><span>{si ? <em>Hecho</em> : x.mide_desde || desde ? <em className="fu">Va</em> : <em className="no">Falta</em>}. {c}{desde && !si ? '. Cuenta desde el ' + corto(desde) : ''}</span></div></li>)}</ul></> : null}
        <h4>El último mes</h4><p>{may(datos.join(', '))}.{ori && ori[0] ? ' Debutaron ahí ' + mil(ori[0]) + ' y ' + mil(ori[1]) + ' volvieron a competir en 14 días' + (ori[0] < 30 ? '; son pocos, así que el número se mueve mucho' : '') + '.' : ''}{T.t ? ' Medido ' + hace(T.t) + '.' : ''}</p>
        <h4>El bot</h4><ul className="sf-fs"><li><div><b>{x.bot === false ? 'No está adentro' : 'Está adentro'}</b><span>{bot}{(x.faltan || []).length ? ' Le falta: ' + limpio(x.faltan.join(', ')) + '.' : ''}</span></div>{D.owner && x.bot !== false && (x.g || (g && g.g)) ? <Entrar D={D} g={x.g || g.g} n={nomDe(D, sv)} /> : null}</li></ul>
        <h4>Sus organizadores</h4>{org.length || os ? <ul className="sf-fs">{os ? <li><div><b>Todos juntos</b><span>Contestaron {mil(os.contestadas)} de {pl(os.batallas, 'pregunta', 'preguntas')} en {pl(os.llaves || 0, 'llave', 'llaves')}{os.tarda_min ? '. Tardan ' + (os.tarda_min < 60 ? os.tarda_min + ' min' : Math.round(os.tarda_min / 60) + ' h') : ''}{os.sin_permiso ? '. En ' + mil(os.sin_permiso) + ' el bot no pudo escribir' : ''}{os.nadie48 ? '. ' + mil(os.nadie48) + ' se cerraron solas a las 48 h' : ''}{os.descartadas ? '. ' + mil(os.descartadas) + ' no contaron' : ''}</span></div></li> : null}
          {org.map((y) => <li key={y.n}><div><b>{limpio(y.n)}</b><span>Contestó {mil(y.contestadas)} de {mil(y.batallas)}{y.sin_permiso ? '. En ' + mil(y.sin_permiso) + ' el bot no pudo escribir' : ''}</span></div></li>)}</ul> : <Nada>El bot todavía no les preguntó nada.</Nada>}</> : null}
    </Caja>
  );
}

function SuPagina({ D, sv, S }) {
  const [r, hacer] = S, [seg, dos] = useDosToques(), s = siglaDe(sv);
  if (!r) return <Caja t="Lo que puso en su página"><Cargando /></Caja>;
  if (r.error) return <Caja t="Lo que puso en su página"><p>{r.error}</p></Caja>;
  const p = (r.paginas || {})[sv] || {}, L = [];
  const pon = (k, t, x, ver, ac) => L.push(<li key={k}><div><b>{t}</b><span>{x}{ver ? <>. <a href={ver} target="_blank" rel="noopener noreferrer">Verla</a></> : null}</span></div>{ac}</li>);
  const quitar = (a, listo, t = 'Quitar') => <Bt k={cls('f', seg === sv + a && 'm')} onClick={() => dos(sv + a, () => hacer(sv, a, listo))}>{seg === sv + a ? '¿Seguro?' : t}</Bt>;
  if (p.pend) pon('pe', 'Imagen nueva', 'Espera tu sí', p.pend, <>{quitar('rechazar', 'Listo: esa imagen no sale.', 'No va')}<Bt k="w" onClick={() => hacer(sv, 'aprobar', 'Aprobada: ya se ve en la página de ' + s + '.')}>Aprobar</Bt></>);
  if (p.banner) pon('ba', 'Su imagen de arriba', 'Ya se ve', p.banner, quitar('quitar_banner', 'Quitada de la página de ' + s + '.'));
  if (p.desc) pon('de', 'Su texto', '«' + p.desc + '»', '', quitar('quitar_desc', 'El texto ya no se ve.'));
  if ((p.redes || []).length) pon('re', 'Sus redes', juntas(p.redes.map(([k]) => may(k))), '', quitar('quitar_redes', 'Sus redes ya no se ven.'));
  return <Caja t="Lo que puso en su página">{L.length ? <ul className="sf-fs">{L}</ul> : <Nada>Todavía no puso nada: se ve lo de siempre.</Nada>}</Caja>;
}

const claveEv = (e) => { const m = /\/([0-9]{15,22})\/?$/.exec(String((e && e.link) || '')); return m ? 'a:' + m[1] : e && e.ll && /^[0-9]{1,6}$/.test(String(e.ll)) ? String(e.ll) : ''; };
function Pases({ D, sv }) {
  const { liga, aj } = D, x = filaDe(D, sv) || {}, uno = tierDe(D, sv) === 1, mes = diaET().slice(0, 7), g = (aj.pases_t1 || {})[sv], mio = g && g.mes === mes ? g : { n: 0, ev: [] }, fir = JSON.stringify(mio), [n, setN] = useState(mio.n), [ev, setEv] = useState(mio.ev || []);
  useEffect(() => { setN(mio.n); setEv(mio.ev || []); }, [fir, sv]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!uno) return <><h4>Pases: sólo los Tier 1</h4><div className="sf-op">{[0, 1, 2, 3].map((i) => <button key={i} type="button" aria-pressed={i === 0} disabled>{i}</button>)}</div></>;
  const L = [], al = x.alianza_bonus || [];
  ((liga.d || {}).calendario || []).filter((e) => e.sv === sv && String(e.t).slice(0, 7) >= mes).concat((liga.proximos ? liga.proximos() : []).filter((p) => p.sv === sv).map((p) => ({ n: p.nombre, t: p.cuando, link: p.link })))
    .forEach((e) => { const k = claveEv(e); if (k && !L.some((o) => o[0] === k)) L.push([k, limpio(e.n || '') || 'Sin título', e.t]); });
  ev.forEach((k) => { if (!L.some((o) => o[0] === k)) L.push([k, k[0] === 'a' ? 'Un evento anunciado' : 'El evento número ' + k, '']); });
  const N = Math.max(0, Math.min(20, Math.round(Number(n) || 0))), cambio = N !== mio.n || ev.join() !== (mio.ev || []).join();
  return (
    <><h4>Pases para regalar este mes</h4><div className="sf-op">{[0, 1, 2, 3].map((i) => <button key={i} type="button" aria-pressed={N === i} onClick={() => setN(i)}>{i}</button>)}<input className="aj-n" type="number" min="0" max="20" value={n} aria-label="Cuántos Pases, hasta 20" onChange={(e) => setN(e.target.value)} /></div>
      {al.length ? <p>Y {al.reduce((a, b) => a + (b.pases || 0), 0)} más por su alianza: {juntas(al.map((b) => siglaDe(b.aliado) + ' subió a Tier ' + b.a))}.</p> : null}
      {N || ev.length ? <><p>Se los lleva quien gane cada evento que marques.</p>{L.length ? <ul className="sf-fs aj-l">{L.slice(0, 12).map(([k, t, q]) => <li key={k}><div><b>{t}</b>{q ? <span>{may(liga.dia(new Date(q)))}</span> : null}</div><Sw t={t} on={ev.includes(k)} pon={(v) => setEv(v ? ev.concat(k).slice(0, 12) : ev.filter((y) => y !== k))} /></li>)}</ul> : <Nada>Todavía no tiene eventos este mes para marcar.</Nada>}</> : null}
      {cambio ? <div className="sf-bs"><Bt k="v" disabled={D.ocup === 'pases_t1'} onClick={() => guardaAj(D, sv + ' pa', 'pases_t1', (y) => Object.assign({}, y || {}, { [sv]: { mes, n: N, ev } }), siglaDe(sv) + ' regala ' + pl(N, 'Pase', 'Pases') + ' este mes.')}>Guardar los Pases</Bt><Bt k="f" onClick={() => { setN(mio.n); setEv(mio.ev || []); }}>Descartar</Bt></div> : null}</>
  );
}

function SuGente({ D, sv }) {
  const { aj, liga } = D, x = filaDe(D, sv), mano = (aj.socios_duenos || {})[sv] || [], [ab, setAb] = useState(''), [ids, setIds] = useState(mano.join(', ')), [mal, setMal] = useState(''), t = tierDe(D, sv), s = siglaDe(sv);
  useEffect(() => { setIds(((aj.socios_duenos || {})[sv] || []).join(', ')); }, [aj.socios_duenos, sv]);
  if (!x) return null;
  const lst = mano.length ? mano : x.dueno ? [String(x.dueno)] : [], otros = Object.keys(liga.svs || {}).filter((y) => y !== sv && (liga.svs[y] || {}).tier > 1), al = (aj.alianzas || {})[sv] || [], de = Object.keys(aj.alianzas || {}).filter((y) => (aj.alianzas[y] || []).includes(sv));
  const guardar = async () => {
    const L = ids.split(/[\s,]+/).filter(Boolean);
    if (L.length > 3 || L.some((y) => !/^[0-9]{15,22}$/.test(y))) { setMal('Hasta 3 números de cuenta, separados por coma.'); return; }
    setMal('');
    if (await guardaAj(D, sv + ' du', 'socios_duenos', conSv(sv, L.length ? L : undefined), L.length ? 'El panel de ' + s + ' ahora lo ve ' + juntas(L.map((y) => nomId(D, y) || y)) + '.' : 'El panel de ' + s + ' vuelve a su dueño.')) setAb('');
  };
  const abre = (k, tx) => <Bt k="f" aria-expanded={ab === k} onClick={() => setAb(ab === k ? '' : k)}>{tx}</Bt>;
  return (
    <Caja t="Su panel y su gente">
      {t === 4 ? <p>Un Tier 4 no tiene panel.</p> : <ul className="sf-fs">{lst.length ? lst.map((id, i) => { const n = nomId(D, id) || (/^\d+$/.test(id) ? 'Cuenta ' + id : limpio(id)); return <li key={id}><Ini k={claveDeId(D, id)} n={n} z={40} /><div><b>{n}</b><span>{mano.length ? 'Lo pusiste tú. Ve su panel' : 'Dueño. Ve su panel'}</span></div>{i === 0 ? abre('du', 'Sumar a otro') : null}</li>; })
        : <li><div><b>Nadie todavía</b><span>No sé quién es su dueño</span></div>{abre('du', 'Poner a alguien')}</li>}</ul>}
      {ab === 'du' ? <><p>Escribe quiénes ven su panel, hasta 3. Lo que pongas aquí manda: si lo quieres con su dueño, inclúyelo. Vacío, vuelve a su dueño.</p><div className="sf-fo"><input value={ids} inputMode="numeric" placeholder="Número de su cuenta" aria-label={'Quién ve el panel de ' + nomDe(D, sv)} onChange={(e) => setIds(e.target.value)} /><Bt k="w" disabled={ids.trim() === mano.join(', ') || D.ocup === 'socios_duenos'} onClick={guardar}>Guardar</Bt></div>{mal ? <p className="sf-es" role="alert">{mal}</p> : null}</> : null}
      <Pases D={D} sv={sv} />
      <h4>Su alianza</h4><p className="d2">{t === 1 ? (al.length ? 'Va con ' + juntas(al.map((y) => nomDe(D, y))) + '. Si alguno sube de tier, gana 2 Pases más.' : 'No va con nadie. Con una alianza gana 2 Pases más si el otro sube.') : de.length ? 'Va con ' + juntas(de.map((y) => nomDe(D, y))) + ', que gana Pases si sube.' : 'Nadie lo acompaña todavía. Las alianzas se arman desde un Tier 1.'}</p>
      {t === 1 ? abre('al', 'Cambiar alianza') : null}
      {ab === 'al' && t === 1 ? <div className="sf-op aj-op">{otros.map((y) => { const si = al.includes(y); return <button key={y} type="button" aria-pressed={si} disabled={D.ocup === 'alianzas' || (!si && al.length >= 5)} aria-label={nomDe(D, y)}
        onClick={() => guardaAj(D, sv + ' al', 'alianzas', (z) => { const a = (z || {})[sv] || []; return Object.assign({}, z || {}, { [sv]: si ? a.filter((w) => w !== y) : a.concat(y).slice(0, 5) }); }, si ? s + ' ya no va con ' + siglaDe(y) + '.' : s + ' va con ' + siglaDe(y) + ': si sube de tier, 2 Pases más.')}>{siglaDe(y)}</button>; })}</div> : null}
    </Caja>
  );
}

/** Lo que no es de un servidor solo: quién quiere entrar, el consejo, lo de todos a la vez, los organizadores y las pruebas */
export function ParaTodosSv({ D }) {
  return <><div className="sf-g2"><QuierenEntrar D={D} /><Consejo D={D} /></div><ParaTodos D={D} />{D.owner ? <div className="sf-g2"><Organizadores D={D} /><DondeBot D={D} /></div> : <Organizadores D={D} />}<Probando D={D} /></>;
}

//: las partes de un servidor: al cambiar de servidor te quedas en la misma (30/12/2026, Dlx: «muy importante, organizado»)
const DE_SV = [['', 'Sus ajustes'], ['recibe', 'Lo que recibe'], ['pagina', 'Puntaje y página'], ['gente', 'Su panel']];
export default function Servidores({ D, sv: pedido, parte = '' }) {
  const L = todosSv(D), sv = L.find((x) => x === pedido || siglaDe(x) === pedido) || L[0], S = useSocios(D), x = sv && filaDe(D, sv), ori = sv && ((D.d.primerizos || {}).por_sv || {})[sv];
  if (!sv) return <Caja t="Todavía no hay servidores"><p>La lista llega con la próxima revisión.</p></Caja>;
  const en = DE_SV.some((y) => y[0] === parte) ? parte : '', a = (s, k) => D.va('ajustes/servidores/' + s + (k ? '/' + k : '')), img = escenaDe(sv) || escena(D.liga, 'escena');
  return (
    <><div className="sf-ls" role="group" aria-label="Elige un servidor">{L.map((s) => <button key={s} type="button" aria-pressed={s === sv} aria-label={nomDe(D, s)} onClick={() => a(s, en)}><Lo sv={s} z={52} /><span>{siglaDe(s)}</span></button>)}</div>
      <section className="sf-bn">{img ? <img src={img} alt="" /> : null}<div><Lo sv={sv} z={84} /><h3 className="gr">{nomDe(D, sv)}</h3>{x ? <p><strong className="gr">{mil(x.puntos)}</strong><span>de 100 puntos.{ori && ori[0] ? <><br />El {Math.round((100 * ori[1]) / ori[0])}&nbsp;% vuelve a competir.</> : null}</span></p> : null}</div></section>
      <Tab L={DE_SV} on={en} va={(k) => a(sv, k)} et={'Los ajustes de ' + nomDe(D, sv)} />
      <div className="sf-an aj-uno" key={sv + en}>{en === 'recibe' ? <Recibe D={D} sv={sv} /> : en === 'pagina' ? <div className="sf-g2"><Puntaje D={D} sv={sv} /><SuPagina D={D} sv={sv} S={S} /></div> : en === 'gente' ? <SuGente D={D} sv={sv} /> : <SusAjustes D={D} sv={sv} />}</div></>
  );
}
