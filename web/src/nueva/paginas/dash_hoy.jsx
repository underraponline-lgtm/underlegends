// 🏠 «HOY» DEL DASHBOARD, como en el artifact (`hoy()` de la maqueta; Dlx, 28/12/2026: «simplemente asegúrate que el dashboard sea exacto al
// artifact»): lo primero es la decisión que más espera con su evidencia a la derecha; abajo, cómo va el día, la fila, lo que hay que saber y
// las tres cajas. La consola de sonido que estaba aquí vive al final de Números → «Día por día» (`dash_consola.jsx`).
//
// «Cómo va el día»: el título y el párrafo de hoy y de ayer los escribe la IA a las 9 AM y a las 9 PM (`d.mando.resumen`, bot/mando.js), con
// números ya contados. Si todavía no escribió hoy, o no pudo, se arman aquí con esos mismos números y el pie lo dice.
import { useEffect, useState } from 'react';
import { atencion, desdeVisita, leerVisita, useControlLigas } from '../../dashboard.jsx';
import { hora as horaDe, limpio, siglaDe, utc } from '../../liga.js';
import { armarCal, escena, hacerEstado, tituloDe } from './eventos_util.jsx';
import Decidir from './dash_decidir.jsx';
import { PARTES } from './dash_partes.js';
import css from './dash_hoy.css?inline';
import { usarCss } from '../../css.js';
import { Bt, Caja, Colum, Lo, cls, mil, nomSv, pide, pl } from './dash_nucleo.jsx';
import { Ventana, cuentas, diaET, dsem, iso, ms, useSemanas } from './dash_consola.jsx';

const D2 = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'], DL = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'], T4 = 4;
// a qué parte de ahora va cada área del Dashboard de antes, para lo que «pide atención»
const AREA = { pendientes: 'reportes', servidores: 'ajustes/servidores', web: 'ajustes', salud: 'sistema', numeros: 'numeros', historial: 'ajustes', roles: 'ajustes' };
const ET = { '🔴': ['Urgente', 'u'], '⏸': ['En pausa', 'p'], '📋': ['Revisar', 'r'] };
const may = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');
const verbo = (n, a, b) => (n === 1 ? a : b);

/** Los eventos de ahora y los que vienen, con la misma cuenta que la página de Eventos */
function agenda(liga) {
  const cal = armarCal(liga), est = hacerEstado(liga);
  return { vivos: cal.filter((c) => est(c) === 'vivo'), prox: cal.filter((c) => est(c) === 'prox').map((c) => ({ c, t: utc(est.cuando(c)) })).sort((a, b) => a.t - b.t) };
}
const cuandoTxt = (liga, t) => { const x = liga.dia(t); return x + (/M$/.test(x) ? ' ET' : ''); };
const abre = (D, c) => D.ir(c && c.ll ? 'llave/' + encodeURIComponent(c.ll) : 'eventos');

/** «Cómo va el día»: hoy, ayer y desde la última vez que entraste */
function Resumen({ D, S, ag, logs, prev }) {
  const [on, setOn] = useState('hoy'), [ocup, setOcup] = useState(''), { d, liga, n } = D, hoy = diaET(), ayer = iso(ms(hoy) - 864e5);
  const dias = S ? [].concat(...S.semanas.map((w) => w.dias)) : [], de = (k) => dias.find((x) => x[0] === k), prim = {};
  dias.forEach((x) => x[3].forEach((q) => { if (!prim[q]) prim[q] = x[0]; }));
  const nuevosDe = (x) => (x ? x[3].filter((q) => prim[q] === x[0]).length : 0), H = de(hoy), A = de(ayer), S7 = de(iso(ms(ayer) - 7 * 864e5));
  const uso = (d.dias || []).length ? d.dias[d.dias.length - 1] : null, solas = ((d.decidir || {}).solas || []).filter((x) => x.t && diaET(x.t) === hoy).length, num = D.hay.numeros;
  const deHoy = ag.prox.filter((x) => diaET(x.t) === hoy), manana = ag.prox.filter((x) => diaET(x.t) === iso(ms(hoy) + 864e5)), v = ag.vivos[0], p = ag.prox[0];
  const C = S ? cuentas(S, hoy) : null, baja = C ? C.sv.filter((s) => s.m >= 8 && s.e / s.m < 0.3).sort((a, b) => b.m - b.e - (a.m - a.e))[0] : null, nv = C ? C.per[7][0].n : 0;
  const an = (c) => liga.anotados({ link: c.link }).length, bat = (x) => (x && x[6] != null ? x[6] : null);
  const lasDe = (x, fin) => [bat(x) != null ? [bat(x), verbo(bat(x), 'batalla', 'batallas'), 'numeros/di'] : null, x ? [x[1], verbo(x[1], 'evento', 'eventos'), 'numeros/di'] : [0, 'eventos', 'numeros/di']].concat(fin).filter(Boolean).slice(0, 4);
  const vs = desdeVisita(d, prev, logs), cu = (re) => (vs || []).filter((x) => re.test(x[1])).length, ll = prev ? liga.llavesPorFecha().filter((x) => x.t && +new Date(x.t) > prev).length : 0;
  const R = {
    hoy: ['Hoy', v ? (ag.vivos.length > 1 ? 'Hay ' + ag.vivos.length + ' eventos en vivo' : 'Se está rapeando ahora') : H ? 'Hoy ya se compitió' : deHoy.length ? 'Hoy hay ' + pl(deHoy.length, 'evento', 'eventos') : 'Hoy no hay eventos anunciados',
      [v ? tituloDe(liga, v) + ' está en vivo en ' + nomSv(liga, v.sv) + '.' : '', H ? verbo(H[3].length, 'Compitió ', 'Compitieron ') + pl(H[3].length, 'rapero', 'raperos') + ' en ' + pl(H[1], 'evento', 'eventos') + '.' : '',
        p ? 'Lo próximo es ' + tituloDe(liga, p.c) + ', ' + cuandoTxt(liga, p.t).replace(/^[HM]/, (c) => c.toLowerCase()) + '.' : '', n.total ? verbo(n.total, 'Te espera ', 'Te esperan ') + pl(n.total, 'cosa', 'cosas') + ' por contestar.' : 'No te espera nadie.'],
      [dias.some((x) => x[6] != null) ? [bat(H) || 0, verbo(bat(H), 'batalla', 'batallas'), 'numeros/di'] : [H ? H[3].length : 0, verbo(H ? H[3].length : 0, 'compitió', 'compitieron'), 'numeros/di'], uso ? [uso.visitas || 0, 'abrieron la página', 'numeros/pa'] : !dias.some((x) => x[6] != null) && p ? [an(p.c), verbo(an(p.c), 'anotado al próximo', 'anotados al próximo'), 'hoy'] : [H ? H[3].length : 0, 'compitieron', 'numeros/di'], uso ? [uso.bot || 0, 'usaron el bot', 'numeros/ac'] : [H ? H[1] : 0, 'eventos', 'numeros/di'], [solas, 'resolvió ULAYA sola', 'decisiones']],
      [p && an(p.c) < 8 && p.t - Date.now() < 2 * 864e5 ? ['A ' + tituloDe(liga, p.c) + ' le faltan anotados: ' + (an(p.c) ? 'van ' + an(p.c) : 'todavía no hay'), 'Ver el evento', () => abre(D, p.c)] : null,
        baja && D.hay.ajustes ? [nomSv(liga, baja.k) + ' bajó de ' + baja.m + ' a ' + pl(baja.e, 'evento', 'eventos') + ' en 30 días', 'Ver el servidor', () => D.va('ajustes/servidores/' + baja.k)] : null,
        nv && num ? [pl(nv, 'persona nueva compitió', 'personas nuevas compitieron') + ' esta semana', 'Ver quiénes', () => D.va('numeros/vu')] : null]],
    ayer: ['Ayer', A ? (S7 && A[3].length > S7[3].length ? 'Mejor que el ' + DL[dsem(ayer)] + ' anterior' : S7 && A[3].length < S7[3].length ? 'Más tranquilo que el ' + DL[dsem(ayer)] + ' anterior' : 'Así estuvo el ' + DL[dsem(ayer)]) : 'Ayer no hubo eventos',
      [A ? verbo(A[3].length, 'Compitió ', 'Compitieron ') + pl(A[3].length, 'rapero', 'raperos') + (S7 ? ' contra ' + mil(S7[3].length) + ' del ' + DL[dsem(ayer)] + ' anterior.' : '.') : 'Ninguna llave con fecha de ayer.', A && (A[5] || []).length ? 'Ganó ' + [...new Set(A[5])].slice(0, 3).map(limpio).join(', ').replace(/, ([^,]*)$/, ' y $1') + '.' : '', A && nuevosDe(A) ? 'De ellos, ' + pl(nuevosDe(A), 'competía', 'competían') + ' por primera vez.' : ''],
      lasDe(A, [[nuevosDe(A), verbo(nuevosDe(A), 'nuevo', 'nuevos'), 'numeros/vu'], [A ? A[3].length : 0, verbo(A ? A[3].length : 0, 'compitió', 'compitieron'), 'numeros/di']]),
      [A && nuevosDe(A) && num ? ['Saluda a los que compitieron por primera vez', 'Ver quiénes', () => D.va('numeros/vu')] : null, num ? ['Mira la semana entera, día por día', 'Ver los días', () => D.va('numeros/di')] : null]],
    des: ['Desde que te fuiste', !prev ? 'Es tu primera vez aquí' : vs && vs.length ? 'Esto pasó sin ti' : 'Todo sigue igual',
      [!prev ? 'Desde la próxima vez, aquí ves lo que pasó mientras no estabas.' : vs && vs.length ? 'Lo último: ' + may(String(vs[0][1])) + '.' : 'No entró nada nuevo desde tu última visita.', prev && n.total ? verbo(n.total, 'Te espera ', 'Te esperan ') + pl(n.total, 'cosa', 'cosas') + ' en total.' : ''],
      [[n.total, 'por contestar', 'decisiones'], [ll, verbo(ll, 'llave nueva', 'llaves nuevas'), 'numeros/di'], [cu(/reporte/i), 'reportes nuevos', 'reportes'], [cu(/cambi/i), 'ajustes cambiados', 'ajustes']].filter((x) => D.hay[x[2].split('/')[0]]),
      vs && vs.length ? vs.slice(0, 2).map((x) => [may(String(x[1])), 'Ver', () => D.va(AREA[x[2]] || 'decisiones')]) : []],
  };
  if (n.total) R.hoy[4].unshift([verbo(n.total, 'Contesta lo que espera arriba', 'Contesta ' + mil(n.total) + ' cosas, primero los reportes'), verbo(n.total, 'Contestarla', 'Contestar todas'), () => D.va('decisiones')]);
  else if (manana.length) R.hoy[4].push([verbo(manana.length, 'Mañana hay un evento', 'Mañana hay ' + manana.length + ' eventos'), 'Ver eventos', () => D.ir('eventos')]);
  const hora = S && S.t ? cuandoTxt(liga, new Date(S.t)) : '', ia = (d.mando || {}).resumen, deIA = ia && ia.dia === hoy ? ia : null;
  if (deIA) ['hoy', 'ayer'].forEach((k) => { if (deIA[k]) { R[k][1] = deIA[k].t; R[k][2] = [deIA[k].p]; } });
  const otra = async () => {
    setOcup('va');
    if (!D.ve('ajustes') || on === 'des') { try { await D.otraVez(); } finally { setOcup(''); } return; }
    const j = await pide('dueno/mando', { op: 'resumen' }), r = j.resumen;
    if (j.ok && r) { D.cambiarD({ mando: Object.assign({}, d.mando, { resumen: { hoy: r.hoy, ayer: r.ayer, t: r.t, dia: r.dia, error: null } }) }); setOcup('si'); return; }
    setOcup(''); D.di({ mal: true, t: j.error === 'espera' ? 'Se escribió hace nada. Prueba en dos minutos.' : 'La IA no pudo escribirlo ahora. Los números sí están al día.' });
  };
  const pie = S === false ? 'No se pudieron traer los números de los eventos. Lo demás sí está al día.'
    : deIA && deIA[on] ? 'Lo escribió la IA ' + (ocup === 'si' ? 'ahora' : 'a las ' + horaDe(new Date(deIA.t))) + ' con estos números. Se hace sola a las 9 AM y a las 9 PM.'
      : on !== 'des' && ia && ia.error && diaET(ia.error) === hoy ? 'Se intentó a las ' + horaDe(new Date(ia.error)) + '. Los números sí están al día.'
        : 'Se arma solo con los números de la Liga' + (hora ? ', contados ' + hora.replace(/^H/, 'h') : '') + '.';
  return (
    <section className="sf-ia" id="sfia"><header><h3 className="gr">Cómo va el día</h3><div className="sf-ta" role="group" aria-label="De cuándo">{Object.entries(R).map(([k, r]) => <button key={k} type="button" aria-pressed={on === k} onClick={() => setOn(k)}>{r[0]}</button>)}</div></header>
      <div className="sf-ib">{Object.entries(R).map(([k, [, t, ps, ns, hs]]) => <div key={k} className={on === k ? undefined : 'x'} inert={on !== k}><div className="sf-it"><h4 className="gr">{t}</h4><p>{ps.filter(Boolean).join(' ')}</p></div>
        <ul className="sf-inn">{ns.map(([a, x, s]) => { const c = <><strong className="gr">{mil(a)}</strong><i>{x}</i></>; return <li key={x}>{D.hay[s.split('/')[0]] ? <button type="button" onClick={() => D.va(s)}>{c}</button> : <span>{c}</span>}</li>; })}</ul>
        <div className="sf-ih"><b>Yo haría esto, tú decides</b><ul>{hs.filter(Boolean).slice(0, 2).map(([x, l, f]) => <li key={x}><span>{x}</span><Bt k="n f" onClick={f}>{l}</Bt></li>)}{hs.some(Boolean) ? null : <li><span>Nada más por ahora.</span></li>}</ul></div></div>)}</div>
      <div className="sf-pf"><p>{pie}</p><Bt k="n" disabled={ocup === 'va'} aria-busy={ocup === 'va' || undefined} onClick={otra}>{ocup === 'va' ? 'Escribiendo' : ocup === 'si' ? 'Listo, es de ahora' : 'Hacerlo otra vez'}</Bt></div></section>
  );
}

/** El detalle entero de un aviso, renglón por renglón; si habla de una liga, su nombre la abre */
function Detalle({ D, x, cerrar }) {
  const ls = ((D.liga.d.ligas || {}).ligas) || [], P = PARTES.find((p) => p[0] === x.a.split('/')[0]);
  const de = (s) => { const m = ls.filter((l) => s.startsWith(l.n + ' ') || s.startsWith(l.n + ':')); return m.length === 1 ? m[0] : null; };
  return (
    <div className="dhc" style={{ display: 'contents' }}><Ventana t={x.t} cerrar={cerrar}><ul className="dh-ls">{x.s.split(' · ').map((s) => { const l = de(s); return <li key={s}>{l ? <><button type="button" onClick={() => D.ir('ligas/' + encodeURIComponent(l.id))}>{l.n}</button>{s.slice(l.n.length)}</> : s}</li>; })}</ul>
      {P && x.a !== 'hoy' && D.hay[P[0]] ? <Bt k="w" onClick={() => { cerrar(); D.va(x.a); }}>{'Ir a ' + P[1]}</Bt> : null}</Ventana></div>
  );
}

/** «Para que lo sepas»: lo que falla, lo que está en pausa y lo que hay que revisar; si no hay nada, lo de mañana */
function Sepas({ D, ag, logs }) {
  usarCss('n-dash-sepas', css);
  // cada quien ve lo suyo: al moderador y al asistente también les sirve la liga que no cuadra o la llave que no se pudo corregir
  const puede = D.ve('ajustes'), ctl = useControlLigas(D.hay.reportes || puede), man = ag.prox.filter((x) => diaET(x.t) === iso(ms(diaET()) + 864e5)).length, [pag, setPag] = useState(0), [ve, setVe] = useState(null);
  let xs = [];
  if (puede || D.hay.reportes) { try { xs = atencion(D.d, D.liga, null, logs, ctl); } catch (e) { xs = []; } }
  const van = Math.max(1, Math.ceil(xs.length / 3)), i = pag % van, L = xs.slice(i * 3, i * 3 + 3).map(([ic, t, s, a]) => { const [et, k] = ET[ic] || ['Ojo', 'p']; return [et, k, t, s, a && (puede || D.hay[(AREA[a] || 'hoy').split('/')[0]]) ? ['Ver', () => (s && s.length > 60 ? setVe({ t, s, a: AREA[a] || 'hoy' }) : D.va(AREA[a] || 'hoy'))] : null]; });
  if (xs.length < 3) L.push(['Mañana', 'r', man ? verbo(man, 'Sale 1 evento', 'Salen ' + man + ' eventos') : 'Todavía no hay eventos anunciados', '', ['Ver eventos', () => D.ir('eventos')]]);
  return <Caja t="Para que lo sepas" k="w"><ul className="sf-at">{L.map(([et, k, t, s, b]) => <li key={t} className={k} title={s || undefined}><b>{et}</b><span>{t}{s ? <small className="dh-det">{s}</small> : null}</span>{b ? <Bt k="f" onClick={b[1]}>{b[0]}</Bt> : null}</li>)}</ul>{van > 1 ? <Bt k="f dh-ot" onClick={() => setPag(i + 1)}>{'Ver otras, ' + (i + 1) + ' de ' + van}</Bt> : null}{ve ? <Detalle D={D} x={ve} cerrar={() => setVe(null)} /> : null}</Caja>;
}

/** Lo que está en vivo o, si no hay nada, lo próximo */
function Ahora({ D, ag }) {
  const { liga } = D, v = ag.vivos[0], x = v ? { c: v } : ag.prox[0];
  if (!x) return <section className="sf-vv"><img src={(liga.d.r2 || '') + '/web/ia-callejon.webp'} alt="" /><div><Lo z={64} /><div><p>En vivo ahora</p><h3 className="gr">Nada todavía</h3><p>Cuando un servidor anuncie el próximo, sale aquí.</p></div><Bt k="w" onClick={() => D.ir('eventos')}>Ver el calendario</Bt></div></section>;
  const n = liga.anotados({ link: x.c.link }).length;
  return (
    <section className="sf-vv"><img src={escena(x.c.sv) || (liga.d.r2 || '') + '/web/ia-callejon.webp'} alt="" /><div><Lo sv={x.c.sv} z={64} /><div><p>{v ? 'En vivo ahora' : 'Lo próximo'}</p><h3 className="gr">{tituloDe(liga, x.c)}</h3>
      <p>{v ? '' : may(cuandoTxt(liga, x.t)) + '. '}{n ? pl(n, 'anotado', 'anotados') + '.' : 'En ' + nomSv(liga, x.c.sv) + '.'}</p></div><Bt k="w" onClick={() => abre(D, x.c)}>{v ? 'Ver la llave' : 'Ver el evento'}</Bt></div></section>
  );
}

export default function Hoy({ D }) {
  const S = useSemanas(), { liga, d } = D, hoy = diaET(), ag = agenda(liga), [logs, setLogs] = useState(null), [prev] = useState(leerVisita), puede = D.ve('ajustes');
  useEffect(() => {
    if (!puede) return undefined;
    let vivo = true;
    pide('dueno-logs').then((l) => { if (vivo) setLogs(l.ok ? l : null); });
    return () => { vivo = false; };
  }, [puede]);
  // los últimos siete días; las batallas de cada día llegan con `semanas.json`, y mientras no estén se cuenta la gente
  const dias = S ? [].concat(...S.semanas.map((w) => w.dias)) : [], conB = dias.some((x) => x[6] != null);
  const L7 = [6, 5, 4, 3, 2, 1, 0].map((i) => { const k = iso(ms(hoy) - i * 864e5), x = dias.find((y) => y[0] === k); return [k, x ? (conB ? x[6] || 0 : x[3].length) : 0]; }), top = L7.slice(0, 6).reduce((a, x) => (x[1] > a[1] ? x : a), L7[0]);
  const el = (d.ajustes || {}).tiers || {}, tv = ((d.tiers || {}).servidores || []).length ? d.tiers.servidores : Object.values(liga.svs || {}).filter((x) => x.tier).map((x) => ({ sv: x.sv, tier: x.tier }));
  const porT = [1, 2, 3, T4].map((t) => [t, tv.filter((x) => (el[x.sv] || x.tier || 1) === t)]).filter((x) => x[1].length);
  return (
    <><Decidir D={D} area="hoy" despues={<Resumen D={D} S={S} ag={ag} logs={logs} prev={prev} />} />
      <div className="sf-ab"><Sepas D={D} ag={ag} logs={logs} /><Ahora D={D} ag={ag} /></div>
      <div className="sf-ab b"><Caja t={conB || !S ? 'Batallas de la semana' : 'La gente de la semana'}><p>{S === false ? 'No se pudieron traer los números.' : (L7[6][1] ? 'Van ' + mil(L7[6][1]) + ' hoy.' : 'Hoy todavía no hay.') + (top[1] ? ' El ' + DL[dsem(top[0])] + (conB ? ' hubo ' : ' compitieron ') + mil(top[1]) + '.' : '')}</p><Colum L={L7.map(([k, n], i) => [i === 6 ? 'Hoy' : D2[dsem(k)], n])} ul /></Caja>
        <Caja t="Lo que viene">{ag.prox.length ? <ul className="sf-fs">{ag.prox.slice(0, 3).map(({ c, t }) => { const n = liga.anotados({ link: c.link }).length; return <li key={(c.link || '') + c.n + t}><Lo sv={c.sv} z={40} /><div><b>{tituloDe(liga, c)}</b><span>{may(cuandoTxt(liga, t))}{n ? '. ' + verbo(n, 'Va 1 anotado', 'Van ' + n + ' anotados') : ''}</span></div></li>; })}</ul> : <p>Todavía no hay eventos anunciados.</p>}<Bt k="f" onClick={() => D.ir('eventos')}>Ver el calendario</Bt></Caja>
        <Caja t="Los servidores"><ul className="sf-tr">{porT.map(([t, xs]) => <li key={t}><b className="gr">{t === T4 ? 'Sólo reconocidos' : 'Tier ' + t}</b><span className={cls('dh-svs')}>{xs.map((x) => <span key={x.sv} title={siglaDe(x.sv)}><Lo sv={x.sv} z={40} /></span>)}</span></li>)}</ul>{D.hay.ajustes ? <Bt k="f" onClick={() => D.va('ajustes/servidores')}>Abrir los ajustes</Bt> : null}</Caja></div></>
  );
}
