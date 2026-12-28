// 🎟️ EL SORTEO DEL PREMIUM, en «A mano» (28/12/2026). El dibujo es `sorteos()` del artifact; lo que hace, `AjSorteo` de dashboard.jsx: el ajuste
// `pase_sorteo` con sus fechas, lo público (`/api/avisos/sorteo`) y las órdenes del dueño (`/api/avisos/dueno/sorteo`).
//
// ⚠️ Se sortea solo a la hora: no hay «Sortear ahora», ni otros premios, ni elegir quién entra, ni una fila. El servidor no lo hace.
import { useEffect, useState } from 'react';
import { mult } from '../../liga.js';
import { usePerfiles } from '../../piezas.jsx';
import { escena } from '../piezas.jsx';
import { Bt, Caja, Ini, cls, mil, pide, pl, porque, useDosToques } from './dash_nucleo.jsx';
import { dePared, diaDicho, diaET, horaCorta, mayus, paredET } from './dash_gente_piezas.jsx';

const DIAS = [[1, 'Mañana'], [3, 'En 3 días'], [7, 'En una semana']], HORA = 3600000;
/** Las 10 PM de dentro de `n` días, en la hora del este */
const cierreEn = (n) => dePared(diaET(Date.now() + n * 864e5) + 'T22:00');
const idDe = (sorteo, usados) => { const base = 'premium-' + diaET(sorteo).replace(/-/g, ''); let id = base, i = 2; while (usados.has(id)) id = base + '-' + i++; return id; };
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

  const pon = async (id, c, so, t) => { setOcup(true); const ok = await guarda('pase_sorteo', { id, cierra: new Date(c).toISOString(), sorteo: new Date(so).toISOString() }, t); setOcup(false); if (ok) { setModo(''); setF(null); } };
  const orden = async (c, t) => { setOcup(true); const j = await pide('dueno/sorteo', c); setOcup(false); D.di(j.ok ? { t } : { mal: true, t: /^(red|sesion|\d+)$/.test(j.error) ? porque(j) : 'No se pudo: ' + j.error + '.' }); if (j.ok) setModo(''); await pedir(); };
  const Dos = ({ k, c = 'f', si = '¿Seguro?', f: hace, children }) => <Bt k={cls(c, seg === k && 'm')} disabled={ocup} onClick={() => dos(k, hace)}>{seg === k ? si : children}</Bt>;
  const sacar = (t, x) => <Dos k="sacar" si={s && s.personas && !res ? '¿Seguro? Ya entraron ' + mil(s.personas) : '¿Seguro?'} f={() => guarda('pase_sorteo', null, x || 'El sorteo se sacó de la página.')}>{t}</Dos>;
  const masDias = () => { const c = cierreEn(3); pon(S.id, c, c + HORA, 'Listo, cierra ' + dicho(c) + '.'); };
  const avisado = abierto && aj.aviso_web && aj.aviso_web.sorteo && Date.parse(aj.aviso_web.hasta) > ahora;
  const [h, p] = { no: ['No hay ninguno', hist[0] ? 'El último lo ganó ' + nom(hist[0].k, hist[0].dn) + ', ' + diaDicho(hist[0].t) + '.' : 'Todavía no hiciste ninguno.'], ab: ['Está abierto', 'Cierra ' + dicho(cierra) + '. Se sortea solo ' + (sortea - cierra === HORA ? 'una hora después.' : dicho(sortea) + '.')], por: ['Ya cerró', ahora < sortea ? 'Se sortea solo ' + dicho(sortea) + '.' : 'Se está sorteando. Sale en un minuto.'],
    nad: ['No entró nadie', 'Cerró ' + dicho(cierra) + '. Puedes darle más días.'], sor: ['Ganó ' + ganador, res ? (res.rol === 1 ? 'Ya tiene el rol y ya le llegó el aviso.' : res.rol === -1 ? 'Ya no está en DRA, así que el bot no pudo ponerle el rol.' : res.rol === 2 ? 'El rol se lo sacaste. El premio queda sin dueño.' : 'El bot le está poniendo el rol.') + ' Se sorteó ' + diaDicho(typeof res.t === 'number' ? res.t : Date.parse(res.t)) + ' entre ' + pl(res.personas, 'persona', 'personas') + ' y ' + pl(res.boletos, 'boleto', 'boletos') + '.' : ''] }[como];
  const BT = {
    no: null,
    ab: <><Bt k="n g" disabled={avisado || !!D.ocup} onClick={() => guarda('aviso_web', { texto: '🎟️ El sorteo del Pase premium está abierto: si todavía no tienes el Premium, entra gratis desde la pestaña Premium del Pase.', hasta: new Date(S.cierra).toISOString(), sorteo: true }, 'Puesto arriba de la página hasta que cierre. No lo ve quien ya tiene el Premium.')}>{avisado ? 'Avisado' : 'Avisar que está abierto'}</Bt><Bt k="f" onClick={() => { setF({ c: cierra, s: sortea, otra: true }); setModo('fechas'); }}>Cambiar las fechas</Bt>{sacar('Sacar el sorteo')}</>,
    por: <><Dos k="mas" c="f" si="¿Seguro? Vuelve a abrir" f={masDias}>Darle 3 días más</Dos>{sacar('Sacar el sorteo')}</>,
    nad: <><Dos k="mas" c="n g" si="¿Seguro? Vuelve a abrir" f={masDias}>Darle 3 días más</Dos>{sacar('Dejarlo así', 'Listo, el sorteo quedó sin ganador.')}</>,
    sor: <>{du && quedan ? <Dos k="otra" c="n" si="¿Seguro? Se sortea entre los demás" f={() => orden({ accion: 'rehacer' }, 'Listo. En menos de un minuto sale el nuevo, entre los demás.')}>Volver a sortear</Dos> : null}{du && quedan ? <Bt k="f" onClick={() => setModo(modo === 'dar' ? '' : 'dar')}>{modo === 'dar' ? 'Dejárselo' : 'Dárselo a otro'}</Bt> : null}
      {du && res && res.rol === 1 ? <Dos k="rol" si={'¿Seguro? Se lo quitas a ' + ganador} f={() => orden({ accion: 'sacar_rol', cual: 'ganador' }, 'Listo, ' + ganador + ' ya no tiene el rol.')}>Sacarle el rol</Dos> : null}
      {du && res && (res.rol === -1 || res.rol === 2) ? <Dos k="rol" si={'¿Seguro? Se lo das a ' + ganador} f={() => orden({ accion: 'reintentar_rol' }, 'Listo, el bot le pone el rol en un minuto.')}>Ponerle el rol</Dos> : null}{sacar('Sacarlo de la página')}</>,
  }[como];
  const nuevo = !S || res, hacerF = nuevo || modo === 'fechas', g = f || { c: cierreEn(7), s: cierreEn(7) + HORA, dias: 7 }, ok = g.c && g.s && g.c <= g.s && g.c > ahora;
  const guardaF = () => pon(nuevo ? idDe(g.s, usados) : S.id, g.c, g.s, nuevo ? 'Abierto. La gente ya puede entrar desde el Pase.' : 'Fechas cambiadas.');
  const otra = (k, v) => { const t = dePared(v); setF({ ...g, otra: true, dias: 0, [k]: Number.isNaN(t) ? 0 : t }); };
  const anteriores = <><h4>Los de antes</h4>{hist.length || (du && du.rehechos.length) ? <ul className="sf-fs">{hist.map((x) => <li key={x.id}><Ini k={x.k || undefined} n={nom(x.k, x.dn)} z={40} /><div><b>{nom(x.k, x.dn)}</b><span>Premium. {mayus(diaDicho(x.t))}, {x.n === 1 ? 'entró 1' : 'entraron ' + mil(x.n)}{x.mano ? '. Lo elegiste tú' : ''}</span></div></li>)}
    {((du && du.rehechos) || []).map((x, i) => <li key={'r' + (x.ref || i)}><Ini k={x.k || undefined} n={nom(x.k, x.dn)} z={40} /><div><b>{nom(x.k, x.dn)}</b><span>Perdió el premio: {x.motivo}. {mayus(diaDicho(x.t))}{x.rol === 2 ? '. Ya no tiene el rol' : ''}</span></div>{x.rol === 1 && x.ref ? <Dos k={'r' + x.ref} si="¿Seguro?" f={() => orden({ accion: 'sacar_rol', cual: x.ref }, 'Listo, ya no tiene el rol.')}>Sacarle el rol</Dos> : null}</li>)}</ul> : <p>{du ? 'Todavía ninguno.' : mal || 'Cargando'}</p>}</>;
  const tope = Math.max(0, ...Object.values(((liga.d || {}).mult || {}).sv || {}).map(Number));
  return (
    <>
      <section className={'sf-sor ' + como}><div><h3 className="gr">{h}</h3><p>{p}</p>{BT ? <div className="sf-bs">{BT}</div> : null}
        {res && res.semilla ? <p className="dm-sem">{res.semilla === 'a-mano' ? 'Lo elegiste a mano.' : <>La cuenta para comprobarlo: <code title={res.semilla}>{res.semilla.slice(0, 12)}</code></>}</p> : null}</div>
      {como === 'ab' || como === 'por' ? <ul><li><strong className="gr">{s ? mil(s.personas) : '…'}</strong><span>{s && s.personas === 1 ? 'persona' : 'personas'}</span></li><li><strong className="gr">{s ? mil(s.boletos) : '…'}</strong><span>{s && s.boletos === 1 ? 'boleto' : 'boletos'}</span></li></ul>
        : como === 'sor' ? <Ini k={gk || undefined} n={ganador} z={150} /> : escena(liga, 'drop') ? <img src={escena(liga, 'drop')} alt="" /> : null}</section>
      <div className={hacerF || modo === 'dar' ? 'sf-g2' : undefined}>
        {modo === 'dar' && res ? <Caja t="¿A quién se lo das?"><p>Elige a uno de los que entraron. El bot le pone el rol y le llega el aviso. {ganador} deja de ser quien ganó, pero conserva el rol hasta que se lo saques.</p>
          <ul className="sf-fs">{partes.filter((x) => !x.gana && x.ref).slice(0, todos ? 999 : 8).map((x) => <li key={x.ref}><Ini k={x.k || undefined} n={nom(x.k, x.dn)} z={40} /><div><b>{nom(x.k, x.dn)}</b><span>{x.prem ? 'Ya tiene el Premium' : pl(x.b, 'boleto', 'boletos')}</span></div>{x.prem ? null : <Dos k={'e' + x.ref} si="¿Seguro? Gana el Premium" f={() => orden({ accion: 'elegir', ref: x.ref }, 'Listo, ' + nom(x.k, x.dn) + ' es quien gana. El bot le pone el rol en un minuto.')}>Dárselo</Dos>}</li>)}</ul>
          {partes.length > 9 && !todos ? <Bt k="f" onClick={() => setTodos(true)}>Ver los {partes.length - 1}</Bt> : null}</Caja>
          : hacerF ? <Caja t={modo === 'fechas' ? 'Cambiar las fechas' : 'Hacer un sorteo'} k="sf-dm"><h4>{modo === 'fechas' ? 'Se cambia el que está abierto. Quien ya entró sigue adentro' : 'Un boleto por entrar y uno más por cada semana completa, hasta 3. Es para quien no tiene Premium'}</h4>
            <fieldset className="sf-fs2"><legend>Cuándo cierra</legend><div className="sf-op">{DIAS.map(([n, t]) => <button key={n} type="button" aria-pressed={g.dias === n} onClick={() => { const c = cierreEn(n); setF({ c, s: c + HORA, dias: n }); }}>{t}</button>)}<button type="button" aria-pressed={!!g.otra} onClick={() => setF({ ...g, otra: true, dias: 0 })}>Otra fecha</button></div>
              {g.otra ? <div className="dm-fe"><label className="sf-in2"><span>Cierra, hora del este</span><input type="datetime-local" value={g.c ? paredET(g.c) : ''} onChange={(e) => otra('c', e.target.value)} /></label><label className="sf-in2"><span>Se sortea, hora del este</span><input type="datetime-local" value={g.s ? paredET(g.s) : ''} onChange={(e) => otra('s', e.target.value)} /></label></div> : null}</fieldset>
            <p className="sf-fz gr">{g.c ? 'Premium, cierra ' + dicho(g.c) : 'Elige cuándo cierra'}</p>
            <Bt k={(seg === 'abre' ? 'm' : 'v') + ' g'} disabled={ocup || !ok} onClick={() => (nuevo ? dos('abre', guardaF) : guardaF())}>{ocup ? 'Guardando' : !ok ? (g.c && g.s && g.c > g.s ? 'Tiene que cerrar antes de sortearse' : 'Elige una fecha que no haya pasado') : seg === 'abre' ? '¿Seguro? Toca otra vez' : modo === 'fechas' ? 'Guardar las fechas' : 'Abrir el sorteo'}</Bt>
            {modo === 'fechas' ? <div className="sf-bs"><Bt k="f" onClick={() => { setModo(''); setF(null); }}>Dejarlas así</Bt></div> : null}</Caja> : null}
        {S ? <Caja t="Quién entró">{partes.length ? <><ul className="sf-fs">{partes.slice(0, todos ? 999 : 6).map((x, i) => <li key={x.ref || i}><Ini k={x.k || undefined} n={nom(x.k, x.dn)} z={40} /><div><b>{nom(x.k, x.dn)}</b><span>{pl(x.b, 'boleto', 'boletos')}{x.gana ? <em> Ganó</em> : x.prem ? '. Ya tiene el Premium: no entra al sorteo' : ''}</span></div></li>)}</ul>{partes.length > 6 ? <Bt k="f" onClick={() => setTodos(!todos)}>{todos ? 'Ver menos' : 'Ver los ' + partes.length}</Bt> : null}</>
          : <p>{du ? 'Todavía nadie. El botón para entrar sale en el Pase, en la pestaña Premium.' : mal || 'Cargando'}</p>}{anteriores}</Caja> : <Caja t="Los de antes" k="dm-an">{anteriores}</Caja>}</div>
      <Caja t="El otro sorteo de la casa"><ul className="sf-aj"><li><div><b>El multiplicador de la semana</b><span>Lo sortea ULAYA cada lunes entre los servidores.{tope > 1 ? ' Esta semana, el más alto es ' + mult(tope) + '.' : ''}</span></div><Bt k="f" onClick={() => D.va('ajustes/servidores')}>Ir a Ajustes</Bt></li></ul></Caja>
    </>
  );
}
