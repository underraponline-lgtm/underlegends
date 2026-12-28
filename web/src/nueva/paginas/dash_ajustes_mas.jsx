// 🎛️ AJUSTES, lo que va debajo de las filas en Avisos y El bot (`EXTRA.av` y `EXTRA.vi` del artifact): el cartel de arriba de la página, cómo
// le va a la IA de ULAYA, cuánto acierta cuando opina, y los montos de las apuestas escritos a mano.
import { useCallback, useEffect, useState } from 'react';
import { ESTADO_J, MARCA_J, ULAYA_SENAL } from '../../dashboard.jsx';
import { diaISO, hora, limpio, siglaDe } from '../../liga.js';
import { DEF_AP, Nada, corto, guardaAj, juntas, may } from './dash_ajustes_nucleo.jsx';
import { Bt, Caja, Cargando, cls, mil, pide, pl, porque, useDosToques } from './dash_nucleo.jsx';

const DUR = [['1', 'Una hora'], ['6', 'Seis horas'], ['24', 'Un día'], ['72', 'Tres días'], ['168', 'Una semana']];
export function Cartel({ D }) {
  const v = D.aj.aviso_web, hay = !!(v && Date.parse(v.hasta) > Date.now()), [t, setT] = useState(hay ? v.texto : ''), [h, setH] = useState('24'), [seg, dos] = useDosToques(), oc = D.ocup === 'aviso_web', f = hay ? v.texto : '';
  useEffect(() => { setT(f); }, [f]);
  const pon = () => { const x = t.trim(); if (x) guardaAj(D, 'aviso_web', 'aviso_web', { texto: x, hasta: new Date(Date.now() + Number(h) * 36e5).toISOString() }, 'El cartel ya sale arriba de la página.'); };
  return (
    <Caja t="Cartel arriba de la página"><label className="sf-in2"><span>Qué dice</span><input value={t} maxLength={240} placeholder="Hoy la final empieza a las 9 PM" onChange={(e) => setT(e.target.value)} /></label>
      <label className="sf-in2"><span>Hasta cuándo</span><select value={h} onChange={(e) => setH(e.target.value)}>{DUR.map(([k, x]) => <option key={k} value={k}>{x}</option>)}</select></label>
      <div className="sf-bs"><Bt k="v" disabled={!t.trim() || oc} onClick={pon}>{hay ? 'Cambiarlo' : 'Ponerlo'}</Bt>{hay ? <Bt k={cls('f', seg && 'm')} disabled={oc} onClick={() => dos('c', () => guardaAj(D, 'aviso_web', 'aviso_web', null, 'El cartel ya no sale.'))}>{seg ? '¿Seguro?' : 'Sacarlo'}</Bt> : null}</div>
      <p className="sf-es" aria-live="polite">{hay ? 'Se ve en toda la página hasta el ' + D.liga.dia(v.hasta) + '.' : 'Ahora no hay ninguno.'}</p></Caja>
  );
}

const MOTIVO = { ajena: 'pregunta de temas de afuera', otra: 'la usó para otra cosa', insulto: 'escribió insultos', repite: 'repite lo mismo', seguidas: 'escribe muchas seguidas', mano: 'la pausaste tú' };
export function UlayaIA({ D }) {
  const [d, setD] = useState(null), [va, setVa] = useState(false);
  const pedir = useCallback(async (x) => { setVa(true); const j = await pide('dueno-ulaya', x); setVa(false); if (j.ok && Array.isArray(j.xs)) setD(j); else if (x) D.di({ mal: true, t: porque(j) }); else setD({ error: porque(j) }); return j.ok; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { pedir(); }, [pedir]);
  if (!d) return <Caja t="ULAYA contesta con IA"><Cargando /></Caja>;
  if (d.error) return <Caja t="ULAYA contesta con IA"><p>No pude leer cómo le va. {d.error}</p></Caja>;
  const pausa = async (x, en) => { if (await pedir({ f: x.f, que: en ? 'quitar' : 'poner' })) D.di({ t: en ? 'Listo: la IA le contesta otra vez.' : 'En pausa por 24 horas. La Guía le sigue contestando.' }); };
  return (
    <Caja t="ULAYA contesta con IA"><div className="sf-gn"><strong className="gr">{mil(d.hoy)}</strong><p>{d.hoy === 1 ? 'pregunta contestada' : 'preguntas contestadas'} hoy. Otras {mil(d.sin)} no necesitaron la IA.</p></div>
      <ul className="sf-br q"><li><span>Gastó de lo gratis del día</span><b>{mil(d.neu)} de {mil(d.tope)}</b><i style={{ '--w': d.tope ? Math.min(1, d.neu / d.tope) : 0 }} /></li></ul>
      {d.neu >= d.tope ? <p>Ya llegó al tope: manda al canal de dudas hasta las 7 PM, hora del este.</p> : null}
      <h4>No supo contestar</h4>{d.xs.length ? <ul className="sf-fs aj-l">{d.xs.map((x) => <li key={x.q}><div><b>{x.q}</b><span>{may(corto(diaISO(new Date(x.t))))}{x.n > 1 ? ', ' + mil(x.n) + ' veces' : ''}</span></div></li>)}</ul> : <Nada>No quedó ninguna pregunta sin contestar en {d.dias} días.</Nada>}
      <h4>Le escriben de más</h4>{d.fr.length ? <ul className="sf-fs">{d.fr.map((x) => { const en = x.hasta > Date.now(); return <li key={x.f}><div><b>{x.c ? 'Alguien con cuenta' : 'Un visitante'}, {x.f.slice(0, 6)}</b><span>{en ? <><em className="fu">En pausa</em> hasta el {D.liga.dia(x.hasta)}, {hora(x.hasta)}</> : 'Con avisos, sin pausa'}. {may(MOTIVO[x.mot] || x.mot)}</span></div><Bt k="f" disabled={va} onClick={() => pausa(x, en)}>{en ? 'Quitar pausa' : 'Pausar 24 h'}</Bt></li>; })}</ul> : <Nada>Nadie, por ahora.</Nada>}</Caja>
  );
}

const cien = (a, b) => (b ? Math.round((100 * a) / b) : 0), TONO = { claro: 'Lo dice claro', medio: 'Dice «para mí»', parejo: 'Dice que estuvo parejo', replica: 'Pide réplica' };
export function Jurado({ D }) {
  const [d, setD] = useState(null), [mas, setMas] = useState(false);
  const leer = useCallback(() => { setD(null); pide('dueno-jurado').then((j) => setD(j.ok && !j.error ? j : { error: porque(j) })); }, []);
  useEffect(() => { leer(); }, [leer]);
  const T = 'ULAYA opina: cómo va';
  if (!d) return <Caja t={T}><Cargando /></Caja>;
  if (d.error) return <Caja t={T}><p>No pude leer sus opiniones. {d.error}</p><div className="sf-bs"><Bt k="f" onClick={leer}>Probar de nuevo</Bt></div></Caja>;
  const t = d.total || {}, svs = Object.entries(d.sv || {}).sort((a, b) => b[1].opino - a[1].opino), a = d.aprende, v = a && a.vigente, ex = (v && v.examen) || {}, pesan = v ? (v.pesos || []).filter((x) => Math.abs(x[1]) >= 0.05).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1])).slice(0, 4) : [];
  const no = [[t.tardias, 'llegaron después del resultado'], [t.sin_res, 'sin resultado en la llave'], [t.vencidas, 'no llegaron a salir'], [t.apagadas, 'en un servidor donde está apagada'], [t.sin_batalla, 'sin saber de qué batalla eran'], [t.calladas, 'parejas y sin reacciones']].filter((x) => x[0]);
  if (!t.opino && !t.tardias) return <Caja t={T}><p>Todavía no opinó en ninguna batalla: sale cuando ULAYA graba la llamada de un evento.</p></Caja>;
  return (
    <Caja t={T}><div className="sf-g2 z"><div className="sf-gn"><strong className="gr">{t.cerradas ? cien(t.acerto || 0, t.cerradas) : 0}</strong><p>{t.cerradas ? <>de cada 100 batallas las acertó. En 30 días opinó en {mil(t.opino)}. A la gente le pareció bien {mil(t.si || 0)} veces y mal {mil(t.no || 0)}.</> : <>opiniones con resultado. En 30 días opinó en {mil(t.opino)}.</>}</p></div>
      {svs.length ? <ul className="sf-br q">{svs.slice(0, mas ? 40 : 5).map(([sv, x]) => <li key={sv}><span>{siglaDe(sv)}</span><b>{x.cerradas ? cien(x.acerto, x.cerradas) + ' de 100' : 'Sin resultados'}</b><i style={{ '--w': x.cerradas ? x.acerto / x.cerradas : 0 }} /></li>)}</ul> : null}</div>
      {mas ? <>
        {t.replicas ? <p>Pidió réplica {mil(t.replicas)} veces: ésas no cuentan.</p> : null}{no.length ? <p>No salieron o no se midieron: {juntas(no.map(([n, x]) => mil(n) + ' ' + x))}.</p> : null}
        {svs.length ? <><h4>Qué dijo la gente</h4><ul className="sf-fs">{svs.map(([sv, x]) => <li key={sv}><div><b>{siglaDe(sv)}: {pl(x.opino, 'opinión', 'opiniones')}</b><span>Acertó {mil(x.acerto)} de {mil(x.cerradas)}. {mil(x.si)} de acuerdo, {mil(x.no)} en desacuerdo, {pl(x.com || 0, 'comentario', 'comentarios')}{x.tardias ? '. ' + mil(x.tardias) + ' tarde' : ''}</span></div></li>)}</ul></> : null}
        <h4>Cómo lo dijo</h4><ul className="sf-fs">{Object.entries(d.tono || {}).map(([k, x]) => <li key={k}><div><b>{TONO[k] || k}</b><span>Acertó {mil(x.acerto)} de {mil(x.cerradas)}. {mil(x.si)} de acuerdo y {mil(x.no)} en desacuerdo</span></div></li>)}</ul>
        {a ? <><h4>Cómo aprende</h4><p>{v ? 'Vota con la versión ' + v.version + ', desde el ' + corto(diaISO(new Date(v.t))) + ', que aprendió de ' + pl(v.n_entreno || 0, 'batalla', 'batallas') + '. En las ' + mil(ex.n || 0) + ' más nuevas, que no había visto, acertó ' + Math.round(100 * (ex.acierto || 0)) + ' de cada 100; ' + (ex.base === 'formula' ? 'la fórmula' : 'la ' + ex.base) + ', ' + Math.round(100 * (ex.base_acierto || 0)) + '.' + (pesan.length ? ' Lo que más le pesa: ' + juntas(pesan.map(([k, w]) => (ULAYA_SENAL[k] || k) + (w > 0 ? ' (a favor)' : ' (en contra)'))) + '.' : '') + ' Cada lunes vuelve a aprender con ' + pl(a.con_resultado || 0, 'batalla', 'batallas') + ' y, si acierta más, cambia sola.'
          : 'Todavía vota con la fórmula: la que más reacciones tuvo en la llamada. Lleva ' + mil(a.con_resultado || 0) + ' de ' + mil(a.minimo || 100) + ' batallas con resultado para su primera versión, y ' + mil(a.con_senales || 0) + ' traen todas las señales.'}</p>{(a.historia || []).length > 1 ? <p>Sus versiones: {a.historia.map((h) => (h.version === 'formula' ? 'la fórmula' : h.version + ' (' + Math.round(100 * (h.acierto || 0)) + ' de 100)')).join(', ')}.</p> : null}</> : null}
        <h4>Los comentarios</h4>{(d.comentarios || []).length ? <ul className="sf-fs aj-l">{d.comentarios.map((c, i) => <li key={i}><div><b>«{c.texto}»</b><span>{c.bat ? siglaDe(c.bat.sv) + ', ' + c.bat.ronda + ': ' + c.bat.lados.map(limpio).join(' contra ') + '. Dije ' + limpio(c.bat.dijo) + (c.bat.real.length ? ' y pasó ' + juntas(c.bat.real.map(limpio)) : '') : 'De una batalla que ya no está'}. {c.voto === 's' ? 'Estuvo de acuerdo' : c.voto === 'n' ? 'Estuvo en desacuerdo' : 'No votó'}{c.marca ? '. ' + may(MARCA_J[c.marca] || c.marca) : ''}. {may(corto(diaISO(new Date(c.t))))}, {hora(c.t)}</span></div></li>)}</ul> : <Nada>Nadie comentó todavía.</Nada>}
        <h4>Las últimas batallas</h4>{(d.ultimas || []).length ? <ul className="sf-fs aj-l">{d.ultimas.map((x) => <li key={x.id}><div><b>{x.lados.map(limpio).join(' contra ')}</b><span>{siglaDe(x.sv)}, {x.ronda}. Dijo {limpio(x.dijo)}{x.real.length ? <> y pasó {juntas(x.real.map(limpio))}: {x.acerto === 1 ? <em>acertó</em> : <em className="no">no acertó</em>}</> : <>, {ESTADO_J[x.estado] || x.estado}</>}{x.motivo ? ' (' + x.motivo + ')' : ''}. {mil(x.si)} de acuerdo y {mil(x.no)} en desacuerdo</span></div></li>)}</ul> : <Nada>Todavía ninguna.</Nada>}</> : null}
      <div className="sf-bs"><Bt k="f" aria-expanded={mas} onClick={() => setMas(!mas)}>{mas ? 'Ver menos' : 'Ver los comentarios y cada batalla'}</Bt>{mas ? <Bt k="f" onClick={leer}>Volver a leer</Bt> : null}</div></Caja>
  );
}

/** Los montos de los botones, escritos a mano: de 2 a 4, de menor a mayor */
export function Montos({ D, listo }) {
  const def = (D.d.chat || {}).def || {}, dA = def.apuestas || DEF_AP, a = Object.assign({}, dA, D.aj.apuestas || {}), f = a.montos.join(), [m, setM] = useState(() => [0, 1, 2, 3].map((i) => String(a.montos[i] || ''))), [mal, setMal] = useState('');
  useEffect(() => { const x = f.split(','); setM([0, 1, 2, 3].map((i) => x[i] || '')); }, [f]);
  const pon = async (e) => {
    e.preventDefault();
    const xs = m.map((x) => x.trim()).filter(Boolean).map(Number);
    if (xs.length < 2 || xs.some((x, i) => !Number.isInteger(x) || x < 10 || x > 5000 || (i && x <= xs[i - 1]))) { setMal('De 2 a 4 números entre 10 y 5.000, de menor a mayor.'); return; }
    setMal('');
    if (await guardaAj(D, 'apuestas', 'apuestas', (y) => ({ montos: xs, minutos: (y || dA).minutos, apagadas: (y || {}).apagadas || {}, prendidas: (y || {}).prendidas || {} }), 'Guardado: vale desde la próxima batalla.')) listo();
  };
  const cla = Object.assign({}, a.apagadas, a.prendidas), oc = D.ocup === 'apuestas';
  return (
    <form onSubmit={pon}><p>Cuánto dice cada botón, en Puntos de Tienda. Deja vacíos los que no quieras.</p><div className="sf-op">{m.map((x, i) => <input key={i} className="aj-n" type="number" min="10" max="5000" value={x} aria-label={'Botón ' + (i + 1)} onChange={(e) => setM(m.map((y, j) => (j === i ? e.target.value : y)))} />)}</div>
      <p className="sf-es" role={mal ? 'alert' : undefined}>{mal || (Object.keys(cla).length ? 'Las apuestas están cambiadas a mano en ' + juntas(Object.keys(cla).map(siglaDe)) + '.' : 'Van en todos los servidores donde el bot está en vivo.')}</p>
      <div className="sf-bs"><button type="submit" className="sf-b v" disabled={oc}>Guardar</button>{D.aj.apuestas ? <Bt k="f" disabled={oc} onClick={() => guardaAj(D, 'apuestas', 'apuestas', null, 'Vuelven los montos y el tiempo de siempre.')}>Volver a lo de siempre</Bt> : null}</div></form>
  );
}
