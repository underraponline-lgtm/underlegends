// «LO TUYO»: la portada de tu cuenta, sólo para ti. Tu tarjeta y lo que lleva puesto, tu foto, lo que vas juntando
// (Pase, misiones, Puntos, TAGs), la semana perfecta y tus pedidos.
//
// De dónde sale cada cosa (todo es lo de hoy):
//   · tus tarjetas ......... `liga.persona(k).c` y `dc.cs`; la imagen, `liga.cartaUrl(k, tarjeta, false, true)`: SIEMPRE la
//                            normal (el cuarto argumento lo entiende la versión con tarjeta de crew; hoy se ignora)
//   · lo que llevas puesto . `tags-mios` y `marcos` (cuenta_util.jsx → `useMio()`)
//   · tu foto .............. `window.MIFOTO` y `cuentaMiFoto()` de la cañería (lo que hace «Ocultar mi foto» hoy)
//   · el Pase .............. `usePase()` · las misiones: `liga.d.mis` · los Puntos: `window.BILL` · tu racha: `useRacha()`
//   · tus pedidos .......... `/api/avisos/mis-pedidos` (como `Pedidos` de web/src/cuenta.jsx)
//   · el tag propio ........ `/api/tag-propio`; con `on: 0` no se dibuja
// ⚠️ Probarse un TAG, un marco o un efecto se hace en el Inventario, con la tarjeta viva: acá se ve lo puesto y se llega.
// ⚠️ Sin dato no hay pieza: cada bloque se apaga solo si no tiene con qué.
import { useEffect, useState } from 'react';
import { Boton, Cara, Bandera } from '../piezas.jsx';
import { limpio, num } from '../../liga.js';
import { usePase } from '../../pase.js';
import { useRacha } from '../../racha.js';
import { crewDe } from '../../crews.js';
import { W, tagsGanados, useCuentaEst, useMio, useSaldo, useTagPropio } from './cuenta_util.jsx';

const CARTAS = [['temporada', 'Temporada'], ['competitivo', 'Competitiva'], ['servidor', 'Servidor'], ['pais', 'País']];
const TIER = { premium: 'Premium', plata: 'Plata', oro: 'Oro', embajador: 'Embajador' };
// los tres niveles que cuentan para la semana perfecta (`DEL_BONO` y `NIVEL` de web/src/misiones.jsx)
const DEL_BONO = ['facil', 'media', 'dificil'];
const NIVEL = { facil: 'Fácil', media: 'Media', dificil: 'Difícil' };
// lo que dice cada pedido y cada estado (los nombres de `PEDIDOS` y `ESTADO_PED` de web/src/cuenta.jsx, en corto)
const PEDIDO = { cuenta: 'Perdí mi cuenta', identidad: 'Ese no soy yo', pais: 'Mi país está mal', video: 'Un video que no es mío', hackeo: 'Me hackearon la cuenta',
  premio: 'No me llegó un premio', puntos: 'Mis puntos o mi puesto', carta: 'Mi tarjeta está mal', falla: 'Algo no funciona', otro: 'Otra cosa', colabora: 'Quiero colaborar' };
const ESTADO = { '': 'En revisión', si: 'Aprobado', hecho: 'Resuelto', no: 'No se aprobó', no_pude: 'Aprobado, falta un paso' };

const sinEmoji = (t) => String(t || '').replace(/^[^A-Za-z0-9ÁÉÍÓÚÜÑáéíóúüñ]+/, '');
const titulo = (t) => { const s = sinEmoji(t).toLowerCase(); return s.charAt(0).toUpperCase() + s.slice(1); };

/** Qué TAG lleva esa tarjeta, en palabras */
function tagDe(mio, carta) {
  const t = mio && mio.tags;
  if (!t) return '';
  const e = (t.elegidos || {})[carta] || 'auto';
  if (e === 'auto') return 'El mejor que tengas';
  if (e.indexOf('pase:') === 0) return e.slice(5);
  const g = ((t.ganados || {})[carta] || {})[e];
  return titulo(g ? g[0] : e);
}
/** Qué marco llevas, en palabras (`nombreMarco()` de web/src/marcos.jsx, sin la temporada) */
function marcoDe(mio) {
  const m = mio && mio.marcos;
  if (!m) return '';
  const id = String(m.elegido || '');
  if (!id) return 'Sin marco';
  const n = id.split(':')[1] || id;
  return TIER[n] || n;
}

// la ranura del efecto de cada tarjeta (`RANURA_FX` de web/src/puesto.js)
const RANURA_FX = { temporada: 'carta', competitivo: 'carta-comp', servidor: 'carta-sv', pais: 'carta-pais' };
/** Lo que llevas puesto de la Tienda: `{ ranura: nombre de la pieza }`, o `null` (la Tienda cerrada, o no se pudo) */
function usePuestoTienda(dc) {
  const [p, setP] = useState(null);
  const id = dc && dc.id;
  useEffect(() => {
    if (!dc || typeof W.conCuenta !== 'function') return undefined;
    let vivo = true;
    Promise.resolve(W.conCuenta('/api/avisos/tienda', {})).then((j) => {
      if (!vivo || !j || !j.ok || !j.cat || !j.yo) return;
      const o = {};
      Object.keys(j.yo.puesto || {}).forEach((r) => { const z = (j.cat.piezas || {})[j.yo.puesto[r]]; if (z && z.n) o[r] = z.n; });
      setP(o);
    }).catch(() => {});
    return () => { vivo = false; };
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  return p;
}

/** Tu tarjeta y lo que lleva puesto. Sin tarjetas todavía, qué hace falta */
function ArmaTuTarjeta({ liga, dc, k, ir, fondo }) {
  const mio = useMio(dc);
  const ti = usePuestoTienda(dc);
  const f = liga.persona(k);
  const tengo = CARTAS.filter(([c]) => ((f && f.c) || []).indexOf(c) >= 0 || ((dc && dc.cs) || []).indexOf(c) >= 0);
  const [carta, setCarta] = useState('temporada');
  const cual = tengo.some(([c]) => c === carta) ? carta : (tengo[0] || [''])[0];
  // la normal, siempre: aquí se arma la tuya, no la de tu crew
  const src = cual ? liga.cartaUrl(k, cual, false, true) : null;
  const [mal, setMal] = useState('');
  const yo = liga.yo;
  const crew = crewDe(k);
  const estilo = fondo ? { '--ct-esc': "url('" + fondo + "')" } : undefined;
  const verificado = !!(dc && (dc.rapero || dc.clave));
  if (!tengo.length || !src) {
    return (
      <section className="ct-pr" style={estilo} aria-labelledby="ct-t10"><div className="ct-an ct-r2">
        <h1 id="ct-t10">Lo tuyo ya está abierto</h1>
        <p>Marcos, TAGs y fondos se prueban aquí en cuanto salga tu tarjeta. {verificado ? 'La de Temporada llega con el nivel 1 del Pase.' : 'Mientras tanto, deja lista tu cuenta.'}</p>
        {verificado ? <Boton tono="m" onClick={() => ir('pase')}>Ver mi Pase</Boton> : <Boton tono="m" onClick={() => ir('cuenta/verificar')}>Verificar mi cuenta</Boton>}
      </div></section>
    );
  }
  const filas = [
    ['tag', 'TAG', tagDe(mio, cual)],
    ['marco', 'Marco', marcoDe(mio)],
    ['efecto', 'Efecto', ti ? ti[RANURA_FX[cual]] || 'Sin efecto' : 'Los de la Tienda, puestos en tu tarjeta'],
    ['juego', 'Estilos de juego', 'Hasta tres. Salen al costado de tu tarjeta'],
    ['tienda', 'Tu nombre', ti ? ti.nom || 'El normal' : ''],
    ['fondo', 'Tus fondos', ti ? [ti.fp, ti.fr].filter(Boolean).join(' y ') || 'Los de siempre' : ''],
  ].filter((x) => x[2]);
  return (
    <section className="ct-pr" style={estilo} aria-labelledby="ct-t10"><div className="ct-an">
      <h1 id="ct-t10">Arma tu tarjeta</h1>
      <div className="ct-pg">
        <div>
          {tengo.length > 1 ? (
            <div className="ct-se" role="group" aria-label="Qué tarjeta">
              {tengo.map(([c, n]) => <button type="button" key={c} className="ct-b" aria-pressed={c === cual} onClick={() => setCarta(c)}>{n}</button>)}
            </div>
          ) : null}
          {mal !== src ? (
            <span className="ct-cv">
              <img alt={'Tu tarjeta de ' + (CARTAS.find((x) => x[0] === cual) || [])[1]} src={src} decoding="async" onError={() => setMal(src)} />
            </span>
          ) : null}
          {tengo.length < CARTAS.length ? <p className="ct-cp">Te {CARTAS.length - tengo.length === 1 ? 'falta una tarjeta' : 'faltan ' + (CARTAS.length - tengo.length) + ' tarjetas'}. <a className="ct-lk" href="#/guia">Cómo se consiguen</a></p> : null}
        </div>
        <div className="ct-op">
          <p className="ct-oh ct-gr">Lo que llevas puesto</p>
          <div className="ct-ol">
            {filas.map(([r, t, d]) => (
              <button type="button" key={r} className="ct-b ct-ro" onClick={() => ir(r === 'tienda' ? 'inventario/tienda' : 'inventario/' + cual + '/' + r)}><b>{t}</b><small>{d}</small></button>
            ))}
          </div>
          <div className="ct-gu">
            <p><b>Esto es lo que llevas puesto.</b>En tu Inventario tocas cualquier cosa para probarla. No se guarda hasta que tú digas.</p>
            <Boton tono="m" chico onClick={() => ir('inventario/' + cual)}>Cambiar mi tarjeta</Boton>
          </div>
        </div>
      </div>
      {yo && yo.pos ? (
        <div className="ct-fr"><p>Tu fila en el Ranking</p>
          <div className="ct-fw">
            <b className="ct-gr">{yo.pos}</b>
            <Cara k={yo.k} n={yo.n} t={56} />
            <span><strong>{limpio(yo.n)}</strong><small><Bandera cc={yo.cc} />{crew && crew.c ? limpio(crew.c.nombre) : ''}</small></span>
            {yo.pts != null ? <em>{num(yo.pts)}<small>puntos</small></em> : <em />}
            {yo.ovr ? <em className="ct-70">{yo.ovr}<small>tarjeta</small></em> : null}
          </div>
        </div>
      ) : null}
    </div></section>
  );
}

/** Tu foto: la de tu cuenta, una imagen tuya o sin foto. Lo que se guarda es lo de hoy (`cuentaMiFoto()`) */
function TuFoto({ dc, k, ir }) {
  const est = useCuentaEst();
  const dcId = dc && dc.id;
  useEffect(() => { if (dc && W.pedirMiFoto) W.pedirMiFoto(); }, [dcId]); // eslint-disable-line react-hooks/exhaustive-deps
  const M = est.MIFOTO;
  const e = est.MIFOTO_EST || {};
  if (!dc || !k || !M || M.error) return null;
  const oculta = !!M.oculta;
  const quieto = !!M.mods || !!e.va;
  const nota = e.error ? e.error
    : e.va ? 'Guardando…'
    : M.mods ? 'La quitó el equipo de la Liga. Si crees que fue un error, escríbenos desde Soporte.'
    : oculta ? (e.ok ? 'Listo: sales con silueta en todas partes. ' : 'Ahora sales con silueta. ') + 'Tarda unos minutos en verse.'
    : (e.ok ? 'Listo: tu foto volvió a todas tus tarjetas.' : 'Ahora sale la de tu cuenta en todas tus tarjetas.');
  const poner = (ocultar) => { if (!quieto && W.cuentaMiFoto && ocultar !== oculta) W.cuentaMiFoto(ocultar); };
  return (
    <section className="ct-ft" aria-labelledby="ct-t11"><div className="ct-an">
      <div>
        <h2 id="ct-t11">Tu foto</h2>
        <p>La de tu cuenta se pone sola. Con el Pase puedes usar una imagen tuya en tus tarjetas: pasa por una revisión antes de verse.</p>
        <p className="ct-fn" role="status">{nota}</p>
      </div>
      <div className="ct-f3" role="group" aria-label="Elige tu foto">
        <button type="button" className="ct-b" aria-pressed={!oculta} disabled={quieto} onClick={() => poner(false)}>
          <span className="ct-fi"><Cara k={k} t={160} lazy={false} /></span>
          <strong>La de tu cuenta</strong><small>La de tu perfil. Se cambia en Ajustes.</small>
        </button>
        <button type="button" className="ct-b" aria-pressed={false} onClick={() => ir('ajustes/perfil')}>
          <span className="ct-up"><b className="ct-gr">Subir imagen</b></span>
          <strong>Una imagen tuya</strong><small>Se elige en Ajustes, tarjeta por tarjeta.</small>
        </button>
        <button type="button" className="ct-b" aria-pressed={oculta} disabled={quieto} onClick={() => poner(true)}>
          <span className="ct-up"><b className="ct-gr">Sin foto</b></span>
          <strong>Sin foto</strong><small>Sale una silueta. Tu puesto sigue igual.</small>
        </button>
      </div>
    </div></section>
  );
}

/** Lo que vas juntando: cuatro números tuyos, cada uno con su puerta */
function Juntando({ liga, dc, ir }) {
  const P = usePase(!!dc);
  const saldo = useSaldo(dc);
  const mio = useMio(dc);
  const M = liga.d.mis;
  const yo = liga.yo;
  const cajas = [];
  if (P && P.listo && typeof P.nivel === 'number') {
    const tope = Array.isArray(P.niveles) ? P.niveles.length : Number(P.niveles) || 0;
    cajas.push([String(P.nivel), 'Nivel del Pase', tope ? 'Son ' + tope + ', con un premio en cada uno' : 'Con un premio en cada nivel', 'pase']);
  }
  if (M && Array.isArray(M.lista) && M.lista.length && yo && !liga.pre) {
    const raw = Object.keys(M.prog || {}).find((q) => liga.esDe(q, yo.k));
    const v = raw ? M.prog[raw] || [] : [];
    const hechas = M.lista.filter((x, i) => (v[i] || 0) >= x.m).length;
    cajas.push([hechas + ' de ' + M.lista.length, 'Misiones de la semana', 'Cierran el lunes', 'ranking/misiones']);
  }
  if (saldo != null) cajas.push([num(saldo), 'Puntos de Tienda', 'Para ropa, marcos y fondos', 'tienda']);
  const tags = tagsGanados(mio);
  if (tags != null) cajas.push([String(tags), tags === 1 ? 'TAG ganado' : 'TAGs ganados', 'Y tus marcos, fondos y títulos', 'inventario']);
  if (!cajas.length) return null;
  return (
    <section className="ct-pt" aria-label="Lo que vas juntando"><div className={'ct-an ct-n' + cajas.length}>
      {cajas.map(([n, t, d, a]) => (
        <button type="button" key={a} className="ct-b" onClick={() => ir(a)}><b className="ct-gr">{n}</b><strong>{t}</strong><small>{d}</small></button>
      ))}
    </div></section>
  );
}

/** La semana perfecta (las tres misiones del bono, con lo que llevas) y tus pedidos a la Liga */
function SemanaYPedidos({ liga, dc, ir }) {
  const M = liga.d.mis;
  const yo = liga.yo;
  const [ped, setPed] = useState(null);
  const dcId = dc && dc.id;
  useEffect(() => {
    if (!dc || !W.conCuenta) return undefined;
    let vivo = true;
    Promise.resolve(W.conCuenta('/api/avisos/mis-pedidos', {})).then((j) => { if (vivo) setPed((j && j.pedidos) || []); }).catch(() => { if (vivo) setPed([]); });
    return () => { vivo = false; };
  }, [dcId]); // eslint-disable-line react-hooks/exhaustive-deps
  const R = useRacha(!!dc);
  let semana = null;
  if (M && Array.isArray(M.lista) && !liga.pre) {
    const tres = M.lista.map((x, i) => [x, i]).filter(([x]) => DEL_BONO.indexOf(x.n) >= 0);
    const raw = yo ? Object.keys(M.prog || {}).find((q) => liga.esDe(q, yo.k)) : '';
    const v = raw ? M.prog[raw] || [] : [];
    const hechas = tres.filter(([x, i]) => (v[i] || 0) >= x.m).length;
    if (tres.length) {
      semana = (
        <div className="ct-s6">
          <h2>Semana perfecta</h2>
          <p>Cumple las tres antes del lunes{M.bono ? <> y te llevas <b>{num(M.bono)} puntos más</b></> : null}. {yo ? (hechas === tres.length ? 'Ya cumpliste las tres.' : hechas ? 'Llevas ' + hechas + ' de ' + tres.length + '.' : 'Todavía ninguna.') : ''}</p>
          <ol>{tres.map(([x, i]) => (
            <li key={x.n} className={(v[i] || 0) >= x.m ? 'ct-ya' : ''}><b className="ct-gr">{NIVEL[x.n]}</b><span>{String(x.t || '').split(': ')[0]}</span>{x.p ? <i>+{num(x.p)}</i> : <i />}</li>
          ))}</ol>
          <button type="button" className="ct-lk" onClick={() => ir('ranking/misiones')}>Ver todas las misiones</button>
        </div>
      );
    }
  }
  const pedidos = dc ? (
    <div className="ct-s7">
      <h2>Tus pedidos</h2>
      {ped && ped.length ? (
        <>
          <p>Lo que le pediste a la Liga, y en qué va.</p>
          <ul>{ped.map((p) => (
            <li key={p.id}><b>{PEDIDO[p.tipo] || 'Un pedido'}</b><span className={p.estado === 'hecho' || p.estado === 'si' ? 'ct-ok' : ''}>{ESTADO[p.estado || ''] || 'En revisión'}</span>{p.nota ? <small>{p.nota}</small> : null}</li>
          ))}</ul>
        </>
      ) : <p>{ped ? 'No has pedido nada todavía. ' : ''}Si algo tuyo sale mal, dilo aquí y lo arreglamos.</p>}
      <Boton tono="m" chico onClick={() => ir('ajustes/algo-mal')}>Pedir algo</Boton>
    </div>
  ) : null;
  if (!semana && !pedidos) return null;
  const r = R && R.racha;
  const n = R && R.nivel;
  return (
    <section className="ct-sp" aria-label="Tu semana y tus pedidos">
      <div className={'ct-an' + (semana && pedidos ? '' : ' ct-solo')}>{semana}{pedidos}</div>
      {r || n ? (
        <div className="ct-an"><p className="ct-rn">
          {r ? <span>{r.actual ? <><b>{r.actual} {r.actual === 1 ? 'día' : 'días'}</b> seguidos{r.hoy ? '. Hoy ya contó' : '. Entra o compite hoy para no cortarla'}</> : 'Sin racha todavía: cuenta cada día que entras o compites'}</span> : null}
          {n ? <span><b>Nivel {n.n}</b> de tu cuenta: te faltan {Math.max(0, n.sig - n.xp)} para el {n.n + 1}</span> : null}
        </p></div>
      ) : null}
    </section>
  );
}

/** El tag propio: sólo si el servidor lo tiene prendido (`on`). Apagado, nada */
function TagPropio({ dc, ir }) {
  const [T] = useTagPropio(dc);
  if (!T || !T.on) return null;
  const tiene = !!T.mio;
  const espera = T.pedido && T.pedido.estado === 'elige' && (T.pedido.ops || []).length;
  return (
    <section className="ct-tg" aria-label="Tu tag"><div className="ct-an">
      <div><p className="ct-gr">{tiene ? 'Tu tag' : espera ? 'Tu tag ya salió' : 'Cada quien con su tag'}</p>
        <p>{tiene ? 'Cámbiale el color o bájalo sin fondo.' : espera ? 'Elige el que más te guste.' : T.pedido ? 'Lo estamos dibujando.' : 'El tuyo, con tu nombre, para el cartel, el versus y las historias.'}</p></div>
      <Boton tono="n" chico onClick={() => ir('cuenta/tag')}>{tiene ? 'Ver mi tag' : espera ? 'Elegir' : T.pedido ? 'Ver cómo va' : 'Pedir el mío'}</Boton>
    </div></section>
  );
}

export default function LoTuyo({ liga, dc, ir, escenaSv }) {
  const k = (liga.yo && liga.yo.k) || (dc && dc.clave) || '';
  return (
    <>
      <ArmaTuTarjeta liga={liga} dc={dc} k={k} ir={ir} fondo={escenaSv} />
      <TuFoto dc={dc} k={k} ir={ir} />
      <Juntando liga={liga} dc={dc} ir={ir} />
      <TagPropio dc={dc} ir={ir} />
      <SemanaYPedidos liga={liga} dc={dc} ir={ir} />
    </>
  );
}
