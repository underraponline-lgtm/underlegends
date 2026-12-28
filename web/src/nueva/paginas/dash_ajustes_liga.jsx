// 🎛️ AJUSTES, LA LIGA (`EXTRA.li` del artifact): los números de las crews y sus tiers, los enlaces que se muestran en Publicaciones y los
// premios del mes.
import { useEffect, useState } from 'react';
import { pedirCrews, useCrews } from '../../crews.js';
import { limpio, siglaDe } from '../../liga.js';
import { Nada, TIERS_DEF, aBarra, corto, guardaAj, normN } from './dash_ajustes_nucleo.jsx';
import { Bt, Caja, Cargando, cls, mil, pide, pl, porque, useDosToques } from './dash_nucleo.jsx';

/** Los precios y el ranking con un número que no está en las opciones */
const PRE = [['crew_precio', 'Crear una crew', 2500], ['crew_precio_nombre', 'Cambiarle el nombre', 1000], ['crew_precio_logo', 'Cambiarle el logo', 1000]];
export function Precios({ D }) {
  const r = D.aj.crews_ranking || { modo: 'todos', n: 5 }, [p, setP] = useState(() => PRE.map(([c, , d]) => String(D.aj[c] ?? d))), [modo, setModo] = useState(r.modo === 'todos' ? 'mejores' : r.modo), [n, setN] = useState(String(r.n || 5)), [mal, setMal] = useState('');
  const pon = (i) => {
    const [cual, t, def] = PRE[i], v = Number(p[i]), de = D.aj[cual] ?? def;
    if (p[i] === '' || !Number.isInteger(v) || v < 0 || v > 50000) { setMal(t + ': un número entre 0 y 50.000.'); return; }
    setMal('');
    aBarra(D, { k: cual, t, de: mil(de), a: mil(v), raw: String(v), cual, f: v, d: 'En Puntos de Tienda. Vale para la próxima crew que lo pague.', listo: t + ' cuesta ' + mil(v) + ' Puntos de Tienda.' });
  };
  const N = Math.max(1, Math.min(20, Math.round(Number(n) || 5))), tx = (x) => (x.modo === 'todos' ? 'todos' : (x.modo === 'reps' ? 'elegidos: ' : 'mejores: ') + (x.n || 5));
  return (
    <><ul className="sf-aj">{PRE.map(([c, t], i) => <li key={c}><div><b>{t}</b><span>En Puntos de Tienda, de 0 a 50.000</span></div><span className="aj-dos"><input className="aj-n" type="number" min="0" max="50000" step="100" value={p[i]} aria-label={t} onChange={(e) => setP(p.map((y, j) => (j === i ? e.target.value : y)))} /><Bt k="f" onClick={() => pon(i)}>Poner</Bt></span></li>)}</ul>
      <h4>Cuántos cuentan en el ranking</h4><div className="sf-fo tres"><input type="number" min="1" max="20" value={n} aria-label="Cuántos cuentan, de 1 a 20" onChange={(e) => setN(e.target.value)} /><select value={modo} aria-label="Quiénes" onChange={(e) => setModo(e.target.value)}><option value="mejores">Los mejores</option><option value="reps">Los elegidos</option></select>
        <Bt k="f" onClick={() => aBarra(D, { k: 'crews_ranking', t: 'Cómo suma el ranking de crews', de: tx(r), a: tx({ modo, n: N }), raw: modo + ':' + N, cual: 'crews_ranking', f: { modo, n: N }, d: 'Mueve los puntos de todas las crews.', listo: 'Guardado: el ranking de crews cambia en la próxima revisión.' })}>Poner</Bt></div>
      {mal ? <p className="sf-es" role="alert">{mal}</p> : null}</>
  );
}

function Lider({ D, cerrar }) {
  const { todas } = useCrews(), [q, setQ] = useState(''), [id, setId] = useState(null), [a, setA] = useState(''), [oc, setOc] = useState(false), [seg, dos] = useDosToques(), L = (todas && todas.crews) || [], c = L.find((x) => x.id === id), jefe = c && (c.gente.find((g) => g[1] === 'lider') || [])[0];
  useEffect(() => { pedirCrews(); }, []);
  if (!todas) return <Cargando />;
  const h = normN(q).length > 1 ? L.filter((x) => normN(x.nombre + ' ' + x.id).includes(normN(q))).slice(0, 6) : [];
  const dar = async () => { setOc(true); const j = await pide('dueno/crew', { que: 'lider', crew: id, a }); setOc(false); if (j.ok) { pedirCrews(true); D.di({ t: D.liga.nombreDe(a) + ' ahora lidera ' + c.nombre + '.' }); cerrar(); } else D.di({ mal: true, t: porque(j) }); };
  return (
    <><h4>Cambiar un líder</h4>{c ? <><p>{limpio(c.nombre)}. {jefe ? 'Hoy la lidera ' + D.liga.nombreDe(jefe) + '.' : 'Hoy no tiene líder.'}</p>
      <div className="sf-fo"><select value={a} aria-label="Quién la va a liderar" onChange={(e) => setA(e.target.value)}><option value="">Elige a alguien de la crew</option>{c.gente.filter((g) => g[0] !== jefe).map((g) => <option key={g[0]} value={g[0]}>{D.liga.nombreDe(g[0])}</option>)}</select><Bt k={cls('v', seg && 'm')} disabled={!a || oc} onClick={() => dos('l', dar)}>{seg ? '¿Seguro?' : 'Hacer líder'}</Bt></div><div className="sf-bs"><Bt k="f" onClick={() => { setId(null); setA(''); }}>Elegir otra crew</Bt></div></>
      : <><div className="sf-fo aj-uno"><input type="search" value={q} placeholder="El nombre de la crew" aria-label="Busca una crew" onChange={(e) => setQ(e.target.value)} /></div>{h.length ? <div className="sf-op">{h.map((x) => <button key={x.id} type="button" onClick={() => setId(x.id)}>{limpio(x.nombre)}<small>{pl(x.gente.length, 'persona', 'personas')}</small></button>)}</div> : normN(q).length > 1 ? <Nada>Ninguna crew con ese nombre.</Nada> : null}</>}</>
  );
}

export function TiersCrews({ D }) {
  const P = (D.liga.d || {}).crews_tiers || {}, mio = D.aj.crews_tiers_num, de = mio || { sube: (P.sube || TIERS_DEF.sube).slice(0, 6), baja: (P.baja || [null].concat(TIERS_DEF.baja)).slice(1), juegan: P.juegan || TIERS_DEF.juegan }, N = P.nombres || TIERS_DEF.nombres;
  const txt = () => ({ sube: de.sube.map(String), baja: de.baja.map(String), juegan: de.juegan.map(String) }), [ed, setEd] = useState(''), [t, setT] = useState(txt), [mal, setMal] = useState(''), firma = JSON.stringify(mio || null);
  useEffect(() => { setT(txt()); }, [firma]); // eslint-disable-line react-hooks/exhaustive-deps
  const pon = (q, i, v) => setT((x) => Object.assign({}, x, { [q]: x[q].map((y, j) => (j === i ? v : y)) }));
  const deja = () => {
    const n = (xs) => xs.map(Number), x = { sube: n(t.sube), baja: n(t.baja), juegan: n(t.juegan) }, orden = (xs) => xs.every((v, i) => Number.isInteger(v) && v >= 0 && (!i || v >= xs[i - 1]));
    if ([...t.sube, ...t.baja, ...t.juegan].some((y) => y === '') || !orden(x.sube) || !orden(x.baja) || !orden(x.juegan)) { setMal('Cada número tiene que ser igual o más grande que el de arriba.'); return; }
    if (x.baja.some((v, i) => v > x.sube[i])) { setMal('Bajar de un tier no puede pedir más de lo que pidió subir a él.'); return; }
    if (x.juegan.some((v) => v > 20)) { setMal('Los que compiten van de 0 a 20.'); return; }
    setMal('');
    aBarra(D, { k: 'crews_tiers_num', t: 'Los tiers de las crews', de: 'los de ahora', a: 'los que escribiste', raw: 1, cual: 'crews_tiers_num', f: x, d: 'Cambia quién sube y quién baja desde el próximo lunes a las 11 AM.', listo: 'Guardado: valen desde el próximo lunes a las 11 AM.' });
  };
  const inp = (q, i, l) => <input className="aj-n" type="number" min="0" value={t[q][i]} aria-label={l} onChange={(e) => pon(q, i, e.target.value)} />, e = ed === 'num';
  return (
    <Caja t="Los tiers de las crews"><p>Puntos de la semana. Se mueven los lunes.</p><div className="sf-tw"><table className="sf-tb"><thead><tr><th><span className="ocu">Tier</span></th><th>Sube con</th><th>Baja con menos de</th><th>Compiten</th></tr></thead><tbody>{N.map((n, i) => (
      <tr key={n}><th scope="row">{n}</th><td>{i < 6 ? (e ? inp('sube', i, 'Para subir desde ' + n) : mil(de.sube[i])) : 'Ya está arriba'}</td><td>{i ? (e ? inp('baja', i - 1, n + ' baja con menos de') : mil(de.baja[i - 1])) : 'No baja'}</td><td>{e ? inp('juegan', i, 'Para entrar a ' + n + ', cuántos compiten') : mil(de.juegan[i])}</td></tr>))}</tbody></table></div>
      {e ? <p className="sf-es" role={mal ? 'alert' : undefined}>{mal || 'Al usarlos quedan en la barra de abajo hasta que guardes.'}</p> : null}
      <div className="sf-bs">{e ? <><Bt k="v" onClick={deja}>Usar estos números</Bt><Bt k="f" onClick={() => { setT(txt()); setMal(''); setEd(''); }}>Cancelar</Bt></> : <Bt k="f" onClick={() => setEd('num')}>Cambiar los números</Bt>}
        {mio ? <Bt k="f" onClick={() => aBarra(D, { k: 'crews_tiers_num', t: 'Los tiers de las crews', de: 'los tuyos', a: 'los de siempre', raw: 0, cual: 'crews_tiers_num', f: null, d: 'Vuelven los números de siempre desde el próximo lunes.', listo: 'Vuelven los números de siempre.' })}>Volver a los de siempre</Bt> : null}
        <Bt k="f" aria-expanded={ed === 'lider'} onClick={() => setEd(ed === 'lider' ? '' : 'lider')}>Cambiar un líder</Bt></div>
      {ed === 'lider' ? <Lider D={D} cerrar={() => setEd('')} /> : null}</Caja>
  );
}

const DIAS = [1, 3, 7, 14, 30], LINK = /^https:\/\/\S{6,300}$/;
export function Promos({ D }) {
  const xs = D.aj.promos_mano || [], qu = D.aj.promos_quitar || [], V = { u: '', quien: '', sv: '', dias: '7' }, [f, setF] = useState(V), [mal, setMal] = useState(''), [mas, setMas] = useState(''), [seg, dos] = useDosToques(), set = (k) => (e) => setF(Object.assign({}, f, { [k]: e.target.value })), u = f.u.trim(), oc = D.ocup === 'promos_mano' || D.ocup === 'promos_quitar';
  const fin = (x) => Date.parse(x.t) + x.dias * 864e5, svs = Object.keys(D.liga.svs || {}).sort();
  const pon = async (e) => {
    e.preventDefault();
    if (!LINK.test(u)) { setMal('Pega un enlace que empiece con https://'); return; }
    if (xs.some((x) => x.u === u)) { setMal('Ésa ya está.'); return; }
    setMal('');
    if (await guardaAj(D, 'promos', 'promos_mano', (y) => [{ u, quien: f.quien.trim(), sv: f.sv, dias: Number(f.dias), t: new Date().toISOString() }].concat(y || []).slice(0, 30), 'Sale en Publicaciones en la próxima revisión, por ' + pl(f.dias, 'día', 'días') + '.')) setF(V);
  };
  const saca = (l, listo) => guardaAj(D, 'promos', 'promos_quitar', (y) => [l].concat((y || []).filter((z) => z !== l)).slice(0, 200), listo);
  const corta = (l) => String(l).replace(/^https:\/\/(www\.)?/, '').slice(0, 46);
  return (
    <Caja t="Promos en Publicaciones"><p>Un enlace que tú quieras mostrar, por los días que digas.</p>
      <form onSubmit={pon}><div className="sf-fo"><input value={f.u} inputMode="url" placeholder="https://" aria-label="El enlace" onChange={set('u')} /><button type="submit" className="sf-b w" disabled={!u || oc}>Agregar</button></div>
        {u ? <div className="sf-fo tres"><input value={f.quien} maxLength={40} placeholder="De quién es" aria-label="De quién es" onChange={set('quien')} /><select value={f.sv} aria-label="De qué servidor" onChange={set('sv')}><option value="">Sin servidor</option>{svs.map((s) => <option key={s} value={s}>{siglaDe(s)}</option>)}</select><select value={f.dias} aria-label="Por cuántos días" onChange={set('dias')}>{DIAS.map((n) => <option key={n} value={n}>{pl(n, 'día', 'días')}</option>)}</select></div> : null}</form>
      {mal ? <p className="sf-es" role="alert">{mal}</p> : null}
      {xs.length ? <ul className="sf-fs">{xs.map((x) => <li key={x.u}><div><b>{x.quien || corta(x.u)}</b><span>{x.quien ? corta(x.u) + '. ' : ''}{x.sv ? siglaDe(x.sv) + '. ' : ''}{fin(x) > Date.now() ? 'Hasta el ' + corto(new Date(fin(x)).toISOString()) : 'Ya terminó'}</span></div><Bt k={cls('f', seg === x.u && 'm')} disabled={oc} onClick={() => dos(x.u, () => guardaAj(D, 'promos', 'promos_mano', (y) => (y || []).filter((z) => z.u !== x.u), 'Sacada: se va en la próxima revisión.'))}>{seg === x.u ? '¿Seguro?' : 'Sacar'}</Bt></li>)}</ul> : <Nada>No pusiste ninguna.</Nada>}
      <h4>Sacar una que salió sola</h4><div className="sf-fo"><input value={mas} inputMode="url" placeholder="https://" aria-label="El enlace que quieres sacar" onChange={(e) => setMas(e.target.value)} /><Bt k={cls('f', seg === 'q' && 'm')} disabled={!LINK.test(mas.trim()) || oc} onClick={() => dos('q', async () => { if (await saca(mas.trim(), 'Sacada: se va en la próxima revisión.')) setMas(''); })}>{seg === 'q' ? '¿Seguro?' : 'Sacarla'}</Bt></div>
      {qu.length ? <ul className="sf-fs aj-l">{qu.map((l) => <li key={l}><div><b>{corta(l)}</b><span>No sale</span></div><Bt k="f" disabled={oc} onClick={() => guardaAj(D, 'promos', 'promos_quitar', (y) => (y || []).filter((z) => z !== l), 'Puede volver a salir.')}>Devolverla</Bt></li>)}</ul> : null}</Caja>
  );
}

export function PremiosMes({ D }) {
  const [S, setS] = useState(null);
  useEffect(() => { let vivo = true; fetch('/api/salon', { headers: { accept: 'application/json' } }).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((x) => { if (vivo) setS(x || { mal: 1 }); }); return () => { vivo = false; }; }, []);
  if (!S) return <Cargando />;
  if (S.mal) return <p>No pude leer los premios. Prueba en un rato.</p>;
  const ab = S.abierto;
  if (!ab) return <p>{S.vivo ? 'Va ' + S.vivo.nombre + '. Los nominados de cada servidor salen el día 1 a las 11 AM, y desde ahí hasta las 6 PM puedes sacar a alguno aquí.' : 'Todavía no hay premios del mes.'}</p>;
  if (ab.votando) return <p>Se está votando {ab.nombre}: los nominados ya no se cambian. Cierra el {corto(ab.cierra)}.</p>;
  const ms = D.aj.mes_sacar || {}, ya = ms.mes === ab.mes ? ms.quitar || [] : [], gano = {}, oc = D.ocup === 'mes_sacar';
  (S.hist || []).forEach((h) => Object.entries(h.cats || {}).forEach(([c, x]) => { const f = (x.nom || []).find((y) => y.op === x.gana); ((f && (f.quien || [f.op])) || []).forEach((q) => { (gano[c + ':' + q] = gano[c + ':' + q] || []).push(h.nombre || h.mes); }); }));
  const vez = (k) => { const sale = !ya.includes(k); guardaAj(D, 'mes_sacar', 'mes_sacar', (y) => { const L = y && y.mes === ab.mes ? y.quitar || [] : [], q = sale ? L.concat(k) : L.filter((x) => x !== k); return q.length ? { mes: ab.mes, quitar: q } : null; }, sale ? 'Sacado: en la próxima revisión entra el que sigue.' : 'Vuelve a estar nominado.'); };
  const cat = (pre, cats, solo) => (solo || []).map(([c, n]) => {
    const p = pre + c + ':', nom = ((cats || {})[c] || {}).nom || [], fuera = ya.filter((k) => k.startsWith(p)).map((k) => k.slice(p.length));
    if (!nom.length && !fuera.length) return null;
    return <li key={p} className="aj-cat"><div><b>{n}</b><ul className="sf-fs">{nom.filter((x) => !ya.includes(p + x.op)).map((x) => { const g = pre ? [] : [...new Set((x.quien || [x.op]).flatMap((q) => gano[c + ':' + q] || []))]; return <li key={x.op}><div><b>{limpio(x.n)}</b>{g.length ? <span><em className="fu">Ya ganó</em> en {g.join(', ')}</span> : null}</div><Bt k="f" disabled={oc} onClick={() => vez(p + x.op)}>Sacar</Bt></li>; })}
      {fuera.map((op) => <li key={'f' + op}><div><b>{((nom.find((x) => x.op === op) || {}).n && limpio(nom.find((x) => x.op === op).n)) || D.liga.nombreDe(op) || op}</b><span><em className="no">Lo sacaste</em></span></div><Bt k="f" disabled={oc} onClick={() => vez(p + op)}>Volver a poner</Bt></li>)}</ul></div></li>;
  }).filter(Boolean);
  const G = cat('', ab.cats, S.cats);
  return (
    <><p>Los nominados de {ab.nombre}. La votación abre el {corto(ab.abre)}: hasta entonces puedes sacar a alguno.</p>{G.length ? <ul className="sf-fs">{G}</ul> : <Nada>Todavía no hay nominados de toda la Liga.</Nada>}
      {Object.keys(ab.sv || {}).sort().map((sv) => <div key={sv}><h4>{siglaDe(sv)}</h4><ul className="sf-fs">{cat(sv + '/', (ab.sv[sv] || {}).cats, S.cats_sv)}</ul></div>)}</>
  );
}
