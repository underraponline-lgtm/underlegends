// 🎟️ EL SORTEO DEL PREMIUM, en «A mano» (28/12/2026). El dibujo es `sorteos()` del artifact; lo que hace, `AjSorteo` de dashboard.jsx: el ajuste
// `pase_sorteo` con sus fechas, lo público (`/api/avisos/sorteo`) y las órdenes del dueño (`/api/avisos/dueno/sorteo`).
//
// 🎁 Qué se sortea, quién puede entrar y la fila (28/12/2026): bot/sorteo_premios.js. El de la fila se abre solo un día después de sortear.
import { useEffect, useState } from 'react';
import { mult } from '../../liga.js';
import { usePerfiles } from '../../piezas.jsx';
import { escena } from '../piezas.jsx';
import { Bt, Caja, Ini, cls, mil, nomSv, pide, pl, porque, useDosToques } from './dash_nucleo.jsx';
import { dePared, diaDicho, diaET, horaCorta, mayus, paredET } from './dash_gente_piezas.jsx';

const PREMIOS = [['premium', 'Premium, 14 días'], ['puntos', 'Puntos de Tienda'], ['marco', 'Un marco'], ['drop', 'Un Dragón Drop']], CUANTOS = [500, 1000, 2500, 5000];
const QUIENES = [['free', 'Quien no tiene Premium'], ['todos', 'Todos'], ['semana', 'Los que compitieron esta semana'], ['nuevos', 'Los nuevos'], ['sv', 'Los de un servidor']];
/** Lo que viaja al ajuste, y cómo se dice */
const queDe = (g) => ({ premio: g.premio, quien: g.quien === 'sv' ? 'sv:' + g.sv : g.quien, ...(g.premio === 'puntos' ? { n: g.n } : {}) });
const premioTx = (x) => (!x || !x.premio ? 'Pase Premium' : x.premio === 'puntos' ? mil(x.n) + ' Puntos de Tienda' : (PREMIOS.find(([k]) => k === x.premio) || [])[1]);
const quienTx = (x) => { const q = (x && x.quien) || 'free'; return q.startsWith('sv:') ? 'Los de ' + q.slice(3) : (QUIENES.find(([k]) => k === q) || [])[1]; };
const DIAS = [[1, 'Mañana'], [3, 'En 3 días'], [7, 'En una semana']], HORA = 3600000;
/** Las 10 PM de dentro de `n` días, en la hora del este */
const cierreEn = (n) => dePared(diaET(Date.now() + n * 864e5) + 'T22:00');
const idDe = (sorteo, usados) => { const base = 'sorteo-' + diaET(sorteo).replace(/-/g, ''); let id = base, i = 2; while (usados.has(id)) id = base + '-' + i++; return id; };
const dicho = (t) => diaDicho(t) + ' a las ' + horaCorta(t);

export default function Sorteo({ D }) {
  const { liga, aj, guarda } = D, S = aj.pase_sorteo || null, [est, setEst] = useState(null), [du, setDu] = useState(null), [mal, setMal] = useState('');
  const [f, setF] = useState(null), [modo, setModo] = useState(''), [ocup, setOcup] = useState(false), [seg, dos] = useDosToques(), [todos, setTodos] = useState(false), [, tic] = useState(0);
  usePerfiles();   // los nombres de quien está fuera de la tabla llegan después
  const pedir = async () => {
    const [a, b] = await Promise.all([pide('sorteo'), pide('dueno/sorteo', { accion: 'ver' })]);
    setEst(a.ok ? a : null); setDu(b.ok ? b : null); setMal(b.ok ? '' : porque(b).replace('guardar', 'leer quién entró'));
  };
  useEffect(() => { pedir(); }, [S && S.id, S && S.cierra, S && S.sorteo]);
  // la hora de cerrar y la de sortear pasan con la página abierta
  useEffect(() => { const t = setInterval(() => { tic((n) => n + 1); if (S && Date.now() >= Date.parse(S.cierra)) pedir(); }, 30000); return () => clearInterval(t); }, [S && S.cierra]); // eslint-disable-line react-hooks/exhaustive-deps
  const ver = est && est.sorteo ? est : (du && du.pub) || est, s = S && ver && ver.sorteo, res = S && ver && ver.resultado, gan = du && du.ganador, gk = (res && res.k) || (gan && gan.k) || '', ahora = Date.now();
  const nom = (k, dn) => (k ? liga.nombreDe(k, dn) : dn ? dn + ' (sin perfil)' : 'Sin perfil');
  const cierra = S ? Date.parse(S.cierra) : 0, sortea = S ? Date.parse(S.sorteo) : 0, abierto = S && !res && ahora < cierra, cerro = S && !res && !abierto, nadie = cerro && s && !s.personas && ahora >= sortea;
  const como = res ? 'sor' : abierto ? 'ab' : nadie ? 'nad' : cerro ? 'por' : 'no', partes = (du && du.partes) || [], hist = (du && du.hist) || [], quedan = partes.filter((p) => !p.gana && !p.prem).length, usados = new Set(hist.map((h) => h.id).concat(S ? [S.id] : []));
  const ganador = res ? nom(gk, gan && gan.dn) : '';

  const mismo = S && S.premio ? { premio: S.premio, quien: S.quien, ...(S.n ? { n: S.n } : {}) } : {}, fila = Array.isArray(aj.pase_sorteo_fila) ? aj.pase_sorteo_fila : [], rolS = !S || !S.premio;
  const pon = async (id, c, so, t, que = mismo) => { setOcup(true); const ok = await guarda('pase_sorteo', { id, cierra: new Date(c).toISOString(), sorteo: new Date(so).toISOString(), ...que }, t); setOcup(false); if (ok) { setModo(''); setF(null); } };
  const orden = async (c, t) => { setOcup(true); const j = await pide('dueno/sorteo', c); setOcup(false); D.di(j.ok ? { t } : { mal: true, t: /^(red|sesion|\d+)$/.test(j.error) ? porque(j) : 'No se pudo: ' + j.error + '.' }); if (j.ok) setModo(''); await pedir(); };
  const Dos = ({ k, c = 'f', si = '¿Seguro?', f: hace, children }) => <Bt k={cls(c, seg === k && 'm')} disabled={ocup} onClick={() => dos(k, hace)}>{seg === k ? si : children}</Bt>;
  const sacar = (t, x) => <Dos k="sacar" si={s && s.personas && !res ? '¿Seguro? Ya entraron ' + mil(s.personas) : '¿Seguro?'} f={() => guarda('pase_sorteo', null, x || 'El sorteo se sacó de la página.')}>{t}</Dos>;
  const masDias = () => { const c = cierreEn(3); pon(S.id, c, c + HORA, 'Listo, cierra ' + dicho(c) + '.'); };
  const avisado = abierto && aj.aviso_web && aj.aviso_web.sorteo && Date.parse(aj.aviso_web.hasta) > ahora;
  const [h, p] = { no: ['No hay ninguno', hist[0] ? 'El último lo ganó ' + nom(hist[0].k, hist[0].dn) + ', ' + diaDicho(hist[0].t) + '.' : 'Todavía no hiciste ninguno.'], ab: ['Está abierto', 'Cierra ' + dicho(cierra) + '. Se sortea solo ' + (sortea - cierra === HORA ? 'una hora después.' : dicho(sortea) + '.')], por: ['Ya cerró', ahora < sortea ? 'Se sortea solo ' + dicho(sortea) + '.' : 'Se está sorteando. Sale en un minuto.'],
    nad: ['No entró nadie', 'Cerró ' + dicho(cierra) + '. Puedes darle más días.'], sor: ['Ganó ' + ganador, res ? (res.rol === 1 ? (rolS ? 'Ya tiene el rol y ya le llegó el aviso.' : 'Ya tiene ' + premioTx(S) + ' y ya le llegó el aviso.') : res.rol === -1 ? 'Ya no está en DRA, así que el bot no pudo ponerle el rol.' : res.rol === 2 ? (rolS ? 'El rol se lo sacaste.' : 'El premio se lo sacaste.') + ' Queda sin dueño.' : (rolS ? 'El bot le está poniendo el rol.' : 'El premio le llega en un minuto.')) + ' Se sorteó ' + diaDicho(typeof res.t === 'number' ? res.t : Date.parse(res.t)) + ' entre ' + pl(res.personas, 'persona', 'personas') + ' y ' + pl(res.boletos, 'boleto', 'boletos') + '.' : ''] }[como];
  const BT = {
    no: null,
    ab: <><Bt k="n g" disabled={avisado || !!D.ocup} onClick={() => guarda('aviso_web', { texto: '🎟️ Hay un sorteo abierto: ' + premioTx(S) + '. ' + (!S.premio || S.quien === 'free' ? 'Si todavía no tienes el Premium, entra' : S.quien === 'todos' ? 'Entra' : 'Es para: ' + quienTx(S).toLowerCase() + '. Entra') + ' gratis desde la pestaña Premium del Pase.', hasta: new Date(S.cierra).toISOString(), sorteo: true }, 'Puesto arriba de la página hasta que cierre. No lo ve quien ya tiene el Premium.')}>{avisado ? 'Avisado' : 'Avisar que está abierto'}</Bt><Bt k="f" onClick={() => { setF({ c: cierra, s: sortea, otra: true }); setModo('fechas'); }}>Cambiar las fechas</Bt>{sacar('Sacar el sorteo')}</>,
    por: <>{ahora < sortea ? <Dos k="ya" c="n g" f={() => pon(S.id, cierra, Math.max(Date.now(), cierra), 'Sale en un minuto.')}>Sortear ahora</Dos> : null}<Dos k="mas" c="f" si="¿Seguro? Vuelve a abrir" f={masDias}>Dar 3 días más</Dos></>,
    nad: <><Dos k="mas" c="n g" si="¿Seguro? Vuelve a abrir" f={masDias}>Darle 3 días más</Dos>{sacar('Dejarlo así', 'Listo, el sorteo quedó sin ganador.')}</>,
    sor: <>{du && quedan ? <Dos k="otra" c="n" si="¿Seguro? Se sortea entre los demás" f={() => orden({ accion: 'rehacer' }, 'Listo. En menos de un minuto sale el nuevo, entre los demás.')}>Volver a sortear</Dos> : null}{du && quedan ? <Bt k="f" onClick={() => setModo(modo === 'dar' ? '' : 'dar')}>{modo === 'dar' ? 'Dejárselo' : 'Dárselo a otro'}</Bt> : null}
      {du && res && res.rol === 1 && (rolS || (gan && gan.saca)) ? <Dos k="rol" si={'¿Seguro? Se lo quitas a ' + ganador} f={() => orden({ accion: 'sacar_rol', cual: 'ganador' }, 'Listo, ' + ganador + ' ya no tiene ' + (rolS ? 'el rol.' : 'el premio.'))}>{rolS ? 'Sacarle el rol' : 'Sacarle el premio'}</Dos> : null}
      {du && res && (res.rol === -1 || res.rol === 2) ? <Dos k="rol" si={'¿Seguro? Se lo das a ' + ganador} f={() => orden({ accion: 'reintentar_rol' }, 'Listo, le llega en un minuto.')}>{rolS ? 'Ponerle el rol' : 'Dárselo de nuevo'}</Dos> : null}{sacar('Hacer uno nuevo', 'Listo, ya puedes abrir otro.')}</>,
  }[como];
  const nuevo = !S || res, enFila = !nuevo && modo !== 'fechas', g = Object.assign({ c: cierreEn(7), s: cierreEn(7) + HORA, dias: 7, premio: 'premium', quien: 'free', n: 1000, sv: Object.keys(liga.svs || {})[0] || 'DRA' }, f), ok = g.c && g.s && g.c <= g.s && g.c > ahora && (!enFila || g.dias > 0);
  const alaFila = async () => { if (fila.length >= 5) { D.di({ mal: true, t: 'En la fila entran cinco.' }); return; } if (await guarda('pase_sorteo_fila', fila.concat({ ...queDe(g), dias: g.dias }), 'En la fila. Se abre solo un día después de sortear el de ahora.')) setF(null); };
  const guardaF = () => pon(nuevo ? idDe(g.s, usados) : S.id, g.c, g.s, nuevo ? 'Abierto. La gente ya puede entrar desde el Pase.' : 'Fechas cambiadas.', nuevo ? queDe(g) : mismo);
  const otra = (k, v) => { const t = dePared(v); setF({ ...g, otra: true, dias: 0, [k]: Number.isNaN(t) ? 0 : t }); };
  const anteriores = <><h4>Los de antes</h4>{hist.length || (du && du.rehechos.length) ? <ul className="sf-fs">{hist.map((x) => <li key={x.id}><Ini k={x.k || undefined} n={nom(x.k, x.dn)} z={40} /><div><b>{nom(x.k, x.dn)}</b><span>{x.premio || 'Premium'}. {mayus(diaDicho(x.t))}, {x.n === 1 ? 'entró 1' : 'entraron ' + mil(x.n)}{x.mano ? '. Lo elegiste tú' : ''}</span></div></li>)}
    {((du && du.rehechos) || []).map((x, i) => <li key={'r' + (x.ref || i)}><Ini k={x.k || undefined} n={nom(x.k, x.dn)} z={40} /><div><b>{nom(x.k, x.dn)}</b><span>Perdió el premio: {x.motivo}. {mayus(diaDicho(x.t))}{x.rol === 2 ? '. Ya no tiene el rol' : ''}</span></div>{x.rol === 1 && x.ref ? <Dos k={'r' + x.ref} si="¿Seguro?" f={() => orden({ accion: 'sacar_rol', cual: x.ref }, 'Listo, ya no tiene el rol.')}>Sacarle el rol</Dos> : null}</li>)}</ul> : <p>{du ? 'Todavía ninguno.' : mal || 'Cargando'}</p>}</>;
  const tope = Math.max(0, ...Object.values(((liga.d || {}).mult || {}).sv || {}).map(Number));
  return (
    <>
      <section className={'sf-sor ' + como}><div><h3 className="gr">{h}</h3><p>{p}</p>{BT ? <div className="sf-bs">{BT}</div> : null}
        {res && res.semilla ? <p className="dm-sem">{res.semilla === 'a-mano' ? 'Lo elegiste a mano.' : <>La cuenta para comprobarlo: <code title={res.semilla}>{res.semilla.slice(0, 12)}</code></>}</p> : null}</div>
      {como === 'ab' || como === 'por' ? <ul><li><strong className="gr">{s ? mil(s.personas) : '…'}</strong><span>{s && s.personas === 1 ? 'persona' : 'personas'}</span></li><li><strong className="gr">{s ? mil(s.boletos) : '…'}</strong><span>{s && s.boletos === 1 ? 'boleto' : 'boletos'}</span></li></ul>
        : como === 'sor' ? <Ini k={gk || undefined} n={ganador} z={150} /> : escena(liga, 'drop') ? <img src={escena(liga, 'drop')} alt="" /> : null}</section>
      <div className="sf-g2">
        {modo === 'dar' && res ? <Caja t="¿A quién se lo das?"><p>Elige a uno de los que entraron. Le llega el premio y el aviso. {ganador} deja de ser quien ganó, pero conserva lo suyo hasta que se lo saques.</p>
          <ul className="sf-fs">{partes.filter((x) => !x.gana && x.ref).slice(0, todos ? 999 : 8).map((x) => <li key={x.ref}><Ini k={x.k || undefined} n={nom(x.k, x.dn)} z={40} /><div><b>{nom(x.k, x.dn)}</b><span>{x.prem ? 'Ya tiene el Premium' : pl(x.b, 'boleto', 'boletos')}</span></div>{x.prem ? null : <Dos k={'e' + x.ref} si="¿Seguro? Gana el premio" f={() => orden({ accion: 'elegir', ref: x.ref }, 'Listo, ' + nom(x.k, x.dn) + ' es quien gana. Le llega en un minuto.')}>Dárselo</Dos>}</li>)}</ul>
          {partes.length > 9 && !todos ? <Bt k="f" onClick={() => setTodos(true)}>Ver los {partes.length - 1}</Bt> : null}</Caja>
          : <Caja t={modo === 'fechas' ? 'Cambiar las fechas' : 'Hacer un sorteo'} k="sf-dm"><h4>{modo === 'fechas' ? 'Se cambia el que está abierto. Quien ya entró sigue adentro' : enFila ? 'Este sale cuando cierre el de ahora' : 'Un boleto por entrar y uno más por cada semana completa, hasta 3'}</h4>
            {modo === 'fechas' ? null : <><fieldset className="sf-fs2"><legend>Qué se sortea <em className="sf-nue">Nuevo</em></legend><div className="sf-op">{PREMIOS.map(([k, t]) => <button key={k} type="button" aria-pressed={g.premio === k} onClick={() => setF({ ...g, premio: k })}>{t}</button>)}</div>
              {g.premio === 'puntos' ? <div className="sf-op dm-cu">{CUANTOS.map((n) => <button key={n} type="button" aria-pressed={g.n === n} onClick={() => setF({ ...g, n })}>{mil(n)}</button>)}</div> : null}</fieldset>
            <fieldset className="sf-fs2"><legend>Quién puede entrar <em className="sf-nue">Nuevo</em></legend><div className="sf-op">{QUIENES.map(([k, t]) => <button key={k} type="button" aria-pressed={g.quien === k} onClick={() => setF({ ...g, quien: k })}>{t}</button>)}</div>
              {g.quien === 'sv' ? <label className="sf-inl"><span>Cuál</span><select value={g.sv} onChange={(e) => setF({ ...g, sv: e.target.value })}>{Object.keys(liga.svs || {}).map((s) => <option key={s} value={s}>{nomSv(liga, s)}</option>)}</select></label> : null}</fieldset></>}
            <fieldset className="sf-fs2"><legend>Cuándo cierra</legend><div className="sf-op">{DIAS.map(([n, t]) => <button key={n} type="button" aria-pressed={!g.otra && g.dias === n} onClick={() => { const c = cierreEn(n); setF({ ...g, otra: false, c, s: c + HORA, dias: n }); }}>{t}</button>)}<button type="button" aria-pressed={!!g.otra} onClick={() => setF({ ...g, otra: true, dias: enFila ? g.dias : 0 })}>Otra fecha</button></div>
              {g.otra && enFila ? <label className="sf-in2"><span>El día que cierra</span><input type="date" min={paredET(sortea + 864e5).slice(0, 10)} max={paredET(sortea + 30 * 864e5).slice(0, 10)} onChange={(e) => { const t = dePared(e.target.value + 'T12:00'); if (!Number.isNaN(t)) setF({ ...g, otra: true, dias: Math.min(30, Math.max(1, Math.round((t - sortea) / 864e5))) }); }} /></label> : g.otra ? <div className="dm-fe"><label className="sf-in2"><span>Cierra, hora del este</span><input type="datetime-local" value={g.c ? paredET(g.c) : ''} onChange={(e) => otra('c', e.target.value)} /></label><label className="sf-in2"><span>Se sortea, hora del este</span><input type="datetime-local" value={g.s ? paredET(g.s) : ''} onChange={(e) => otra('s', e.target.value)} /></label></div> : null}</fieldset>
            <p className="sf-fz gr">{enFila ? premioTx(queDe(g)) + ', abierto ' + (g.dias === 1 ? 'un día' : g.dias === 7 ? 'una semana' : g.dias + ' días') : g.c ? premioTx(nuevo ? queDe(g) : mismo) + ', cierra ' + dicho(g.c) : 'Elige cuándo cierra'}</p>
            <Bt k={(seg === 'abre' ? 'm' : 'v') + ' g'} disabled={ocup || !ok} onClick={() => (enFila ? alaFila() : nuevo ? dos('abre', guardaF) : guardaF())}>{ocup ? 'Guardando' : enFila ? 'Dejarlo en la fila' : !ok ? (g.c && g.s && g.c > g.s ? 'Tiene que cerrar antes de sortearse' : 'Elige una fecha que no haya pasado') : seg === 'abre' ? '¿Seguro? Toca otra vez' : modo === 'fechas' ? 'Guardar las fechas' : 'Abrir el sorteo'}</Bt>
            {modo === 'fechas' ? <div className="sf-bs"><Bt k="f" onClick={() => { setModo(''); setF(null); }}>Dejarlas así</Bt></div> : null}
            {fila.length ? <><h4>En la fila</h4><ul className="sf-fs">{fila.map((x, i) => <li key={i}><div><b>{premioTx(x)}</b><span>{quienTx(x)}. Abierto {x.dias === 1 ? 'un día' : x.dias + ' días'}</span></div><Bt k="f" disabled={!!D.ocup} onClick={() => guarda('pase_sorteo_fila', fila.length > 1 ? fila.filter((_, j) => j !== i) : null, 'Sacado de la fila.')}>Sacarlo</Bt></li>)}</ul></> : null}</Caja>}
        {S ? <Caja t="Quién entró">{partes.length ? <><ul className="sf-fs">{partes.slice(0, todos ? 999 : 6).map((x, i) => <li key={x.ref || i}><Ini k={x.k || undefined} n={nom(x.k, x.dn)} z={40} /><div><b>{nom(x.k, x.dn)}</b><span>{pl(x.b, 'boleto', 'boletos')}{x.gana ? <em> Ganó</em> : x.prem ? '. Ya tiene el Premium: no entra al sorteo' : ''}</span></div></li>)}</ul>{partes.length > 6 ? <Bt k="f" onClick={() => setTodos(!todos)}>{todos ? 'Ver menos' : 'Ver los ' + partes.length}</Bt> : null}</>
          : <p>{du ? 'Todavía nadie. El botón para entrar sale en el Pase, en la pestaña Premium.' : mal || 'Cargando'}</p>}{anteriores}</Caja> : <Caja t="Los de antes" k="dm-an">{anteriores}</Caja>}</div>
      <Caja t="El otro sorteo de la casa"><ul className="sf-aj"><li><div><b>El multiplicador de la semana</b><span>Lo sortea ULAYA cada lunes entre los servidores.{tope > 1 ? ' Esta semana, el más alto es ' + mult(tope) + '.' : ''}</span></div><Bt k="f" onClick={() => D.va('ajustes/servidores')}>Ir a Ajustes</Bt></li></ul></Caja>
    </>
  );
}
