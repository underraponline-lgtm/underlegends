// «LO TUYO», calcado de la maqueta: tu tarjeta con lo que le cambias (TAG, marco, tu nombre y tu fila), tu foto, lo que vas
// juntando (Pase, misiones, Puntos, TAGs), la semana perfecta y tus pedidos.
//
// De dónde sale cada cosa (todo es lo de hoy):
//   · tu tarjeta ........... `CartaViva`: la de verdad, y se prueba encima. SIEMPRE la normal, no la de tu crew
//   · TAG y marco .......... `tags-mios` y `marcos` (cuenta_util.jsx → `useMio()`); se guardan con `tag-elige` y `marco-elige`
//   · tu nombre ............ las piezas `nom` de la Tienda; se guarda con `tienda-accion`
//   · tu fila .............. `mi-fondo` (fondos.js): negro, tu bandera, tu servidor, tu crew o tu imagen
//   · tu foto .............. `window.MIFOTO` y `cuentaMiFoto()`; el nivel para subir una tuya, `mi-foto-carta`
//   · el Pase .............. `usePase()` · las misiones: `liga.d.mis` · los Puntos: `window.BILL`
//   · tus pedidos .......... `/api/avisos/mis-pedidos` (como `Pedidos` de web/src/cuenta.jsx)
// ⚠️ Lo que tocas se PRUEBA: no se guarda hasta «Guardar», y lo que todavía no es tuyo no se puede guardar.
// ⚠️ Sin dato no hay pieza: cada bloque se apaga solo si no tiene con qué.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Bandera, Cara } from '../piezas.jsx';
import { CartaViva } from '../../cartaviva.jsx';
import { crewDe, useCrews } from '../../crews.js';
import { fondoOpcion, ponerFondoLugar, useFondos } from '../../fondos.js';
import { limpio, num } from '../../liga.js';
import { MARCO_METAL } from '../../marcos.jsx';
import { pasePost, refrescarPases, usePase } from '../../pase.js';
import { nombreTienda, pedirArte } from '../../puesto.js';
import { nombrePais, usePerfiles } from '../../piezas.jsx';
import { MARCOS, RR, tagsDe } from './inv_opciones.js';
import { W, ponMio, tagsGanados, useCuentaEst, useMio, useSaldo } from './cuenta_util.jsx';

const CARTAS = [['temporada', 'Temporada'], ['competitivo', 'Competitivo'], ['servidor', 'Servidor'], ['pais', 'País']];
const OT = [['tag', 'TAG'], ['marco', 'Marco'], ['nom', 'Nombre'], ['fila', 'Tu fila']];
// los tres niveles que cuentan para la semana perfecta (`DEL_BONO` y `NIVEL` de web/src/misiones.jsx)
const DEL_BONO = ['facil', 'media', 'dificil'];
const NIVEL = { facil: 'Fácil', media: 'Media', dificil: 'Difícil' };
const CUANTO = ['cero', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho'];
// lo que dice cada pedido y cada estado (los nombres de `PEDIDOS` y `ESTADO_PED` de web/src/cuenta.jsx, en corto)
const PEDIDO = { cuenta: 'Perdí mi cuenta', identidad: 'Ese no soy yo', pais: 'Mi país está mal', video: 'Un video que no es mío', hackeo: 'Me hackearon la cuenta',
  premio: 'No me llegó un premio', puntos: 'Mis puntos o mi puesto', carta: 'Mi tarjeta está mal', falla: 'Algo no funciona', otro: 'Otra cosa', colabora: 'Quiero colaborar' };
const ESTADO = { '': 'En revisión', si: 'Aprobado', hecho: 'Resuelto', no: 'No se aprobó', no_pude: 'Aprobado, falta un paso' };

const cuantos = (n) => CUANTO[n] || n;
/** Lo primero que falta para una tarjeta, en una frase: `q` es `[[lleva, pide, qué], …]` de /api/perfiles */
function comoSeAbre(c, q, cc) {
  const x = (q || []).find(([a, b]) => a < b);
  if (!x) return '';
  const n = x[1] - x[0], L = { temporada: 'La de Temporada', competitivo: 'La Competitiva', servidor: 'La de Servidor', pais: 'La de País' }[c];
  if (/BANDERA/.test(x[2])) return L + ' se abre al elegir tu país.';
  if (/NACIONALES/.test(x[2])) return L + ' se abre con ' + (n === 1 ? 'un cruce' : cuantos(n) + ' cruces') + ' más contra gente ' + (/INTER/.test(x[2]) ? 'de otros países.' : 'de ' + (cc ? nombrePais(cc) : 'tu país') + '.');
  return L + ' se abre con ' + (n === 1 ? 'un evento' : cuantos(n) + ' eventos') + ' más.';
}

/** El botón de cinta chico de la maqueta */
const Bt = ({ grande, va, children, ...r }) => <button type="button" className={'bt' + (grande ? '' : ' n') + (va ? ' nv-carga' : '')} disabled={va} aria-busy={va || undefined} {...r}>{children}</button>;

/** Las piezas de nombre de la Tienda, lo que llevas y su dibujo: `{ piezas, inv, puesto, A }`, o `null` (cerrada, o no se pudo) */
function useNombres(dc) {
  const [p, setP] = useState(null);
  const id = dc && dc.id;
  useEffect(() => {
    if (!dc || typeof W.conCuenta !== 'function') return undefined;
    let vivo = true;
    Promise.resolve(W.conCuenta('/api/avisos/tienda', {})).then((j) => {
      if (!vivo || !j || !j.ok || !j.cat || !j.yo) return null;
      return pedirArte(j.arte_v).then((A) => { if (vivo && A) setP({ piezas: j.cat.piezas || {}, inv: new Set((j.yo.inv || []).map((x) => x.p)), puesto: (j.yo.puesto || {}).nom || '', A }); });
    }).catch(() => {});
    return () => { vivo = false; };
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  return [p, setP];
}

/** Tu tarjeta y lo que le cambias. Sin tarjetas todavía, qué hace falta */
function ArmaTuTarjeta({ liga, dc, k, ir, fondo, alCambiar }) {
  const mio = useMio(dc), fondos = useFondos(), E = usePerfiles();
  const [N, setN] = useNombres(dc);
  useCrews();
  const f = liga.persona(k), yo = liga.yo, T = (mio && mio.tags) || {}, K = mio && mio.marcos;
  const tengo = CARTAS.filter(([c]) => ((f && f.c) || []).indexOf(c) >= 0 || ((dc && dc.cs) || []).indexOf(c) >= 0);
  const [carta, setCarta] = useState('temporada');
  const cual = tengo.some(([c]) => c === carta) ? carta : (tengo[0] || [''])[0];
  const [ot, setOt] = useState('tag');
  const [pr, setPr] = useState({});      // lo que te estás probando: { 'tag:temporada': v, marco, nom, fila }
  const [va, setVa] = useState(false);
  const [mal, setMal] = useState('');
  const [alto, setAlto] = useState(470);
  const cv = useRef(null), lista = useRef(null);
  useLayoutEffect(() => { const m = () => { if (cv.current) setAlto(cv.current.clientHeight || 470); }; m(); W.addEventListener('resize', m); return () => W.removeEventListener('resize', m); }, [cual]);
  // con marco la tarjeta crece por fuera: se achica hasta entrar en su lugar
  const [ajuste, setAjuste] = useState(1);
  const llevaMarco = 'marco' in pr ? pr.marco : 'x';
  useEffect(() => { setAjuste(1); }, [cual, alto, llevaMarco, mio]);
  useEffect(() => {
    const h = cv.current && cv.current.firstElementChild ? cv.current.firstElementChild.getBoundingClientRect().height : 0;
    if (h > alto + 2 && ajuste > 0.7) setAjuste((a) => a * (alto / h));
  });
  useEffect(() => { if (lista.current) lista.current.scrollTop = 0; }, [ot]);
  const crew = crewDe(k), quien = { cc: yo && yo.cc, sv: yo && yo.sv, cw: liga.crewDe && yo ? liga.crewDe(liga.T[k] || yo) : null }, fo = fondos ? fondos[k] : null;
  const temp = T.temp || 't1', ids = ((K && K.tienes) || []).map(([id]) => id), P = E && E.p && E.p[k];
  const clave = (o) => (o === 'tag' ? 'tag:' + cual : o);
  // lo que llevas puesto de verdad
  const pu = { tag: ((T.elegidos || {})[cual] || 'auto').replace(/^auto$/, ''), marco: ids.length ? (K && K.elegido) || '' : 'ninguno', nom: (N && N.puesto) || '', fila: (fo && fo[3] && fo[3].fila) || 'auto' };
  const lee = (o) => (clave(o) in pr ? pr[clave(o)] : pu[o]);
  const opc = useMemo(() => {
    if (ot === 'tag') return [{ v: '', n: 'Automático', d: 'Elegido solo: el mejor que tengas.', mio: 1 }, ...tagsDe(cual, T)].sort((a, b) => !!b.mio - !!a.mio);
    if (ot === 'marco') {
      return [...(ids.length ? [{ v: '', n: 'El mejor', d: 'Elegido solo: el mejor que tengas.', mio: 1, t: 'auto' }] : []), { v: 'ninguno', n: 'Sin marco', d: 'Tu tarjeta como sale.', mio: 1 },
        ...MARCOS.map(([t, nv, n]) => { const id = ids.find((x) => x.split(':')[1] === t); return { v: id || temp + ':' + t, t, n, d: nv === 1 ? 'Nivel 1 del Pase, con Premium.' : nv ? 'Nivel ' + nv + ' del Pase, con Premium.' : 'Trae 10 personas a la Liga.', mio: !!id }; })];
    }
    if (ot === 'nom') {
      if (!N) return [];
      return [{ v: '', n: 'Normal', d: 'La de todos.', mio: 1 }, ...Object.keys(N.piezas).filter((i) => N.piezas[i].c === 'nom' && !(N.piezas[i].t || []).some((x) => x === 'pronto' || x === 'inc')).map((i) => ({ v: i, n: N.piezas[i].n, d: (N.piezas[i].t || []).includes('prem') ? 'Con Premium.' : N.inv.has(i) ? 'De la Tienda.' : 'Se compra en la Tienda.', mio: N.inv.has(i) })).sort((a, b) => b.mio - a.mio)];
    }
    return [['auto', 'Automático', 'Negro, o la imagen que tengas.'], ['bandera', 'Tu bandera', quien.cc ? nombrePais(quien.cc) + '.' : ''], ['servidor', 'Tu servidor', quien.sv ? limpio(((liga.svs || {})[quien.sv] || {}).nombre || quien.sv) + '.' : ''], ['crew', 'Tu crew', crew && crew.c ? limpio(crew.c.nombre) + '.' : ''], ['mia', 'Tu imagen', 'La que subas. Pasa por una revisión.']]
      .filter(([v]) => v === 'auto' || v === 'mia' || fondoOpcion(fo, v, quien)).map(([v, n, d]) => ({ v, n, d, mio: v !== 'mia' || !!fondoOpcion(fo, 'mia', quien) }));
  }, [ot, cual, mio, N, fo, liga]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!tengo.length) {
    const verificado = !!(dc && (dc.rapero || dc.clave));
    return (
      <section className="zpr" style={fondo} aria-labelledby="t10"><div className="an zr2"><h1 id="t10">Lo tuyo ya está abierto</h1>
        <p>Marcos, TAGs y fondos se prueban aquí en cuanto salga tu tarjeta. {verificado ? 'La de Temporada llega con el nivel 1 del Pase.' : 'Mientras tanto, deja lista tu cuenta.'}</p>
        {verificado ? <Bt grande onClick={() => ir('pase')}>Ver mi Pase</Bt> : <Bt grande onClick={() => ir('cuenta/verificar')}>Verificar mi cuenta</Bt>}</div></section>
    );
  }
  const L = OT.filter(([o]) => (o === 'tag' || o === 'marco' ? !!mio : o === 'nom' ? !!N : !!fondos && !!yo));
  const cambio = Object.keys(pr).filter((c) => { const [o, x] = c.split(':'); return pr[c] !== (o === 'tag' ? ((T.elegidos || {})[x] || 'auto').replace(/^auto$/, '') : pu[o]); });
  const act = opc.find((x) => x.v === lee(ot)), falta = act && !act.mio && cambio.includes(clave(ot)) ? act : null;
  const toca = (x) => { setMal(''); setPr((p) => Object.assign({}, p, { [clave(ot)]: x.v })); };
  const deja = () => { setPr({}); setMal(''); };
  const guarda = async () => {
    if (va) return;
    setVa(true); setMal('');
    let error = '', tienda = false;
    for (const c of cambio) {
      const [o, x] = c.split(':'), v = pr[c];
      if (o === 'tag') { const d = await pasePost('tag-elige', { carta: x, tag: v || 'auto' }); if (d && d._ok) ponMio({ tags: d }); else error = 'No se pudo poner ese TAG. Prueba de nuevo.'; } else if (o === 'marco') { const d = await pasePost('marco-elige', { marco: v, estilo: (K && K.estilo) || 'camiseta' }); if (d && d._ok) ponMio({ marcos: d }); else error = 'No se pudo poner ese marco. Prueba de nuevo.'; } else if (o === 'nom') {
        const d = await Promise.resolve(W.conCuenta('/api/avisos/tienda-accion', { accion: 'poner', ranura: 'nom', pieza: v || null })).catch(() => null);
        if (d && d.ok) { setN((q) => Object.assign({}, q, { puesto: v })); tienda = true; } else error = 'No se pudo cambiar tu nombre. Prueba de nuevo.';
      } else { try { await ponerFondoLugar(k, 'fila', v); } catch (e) { error = 'No se pudo cambiar tu fila. Prueba de nuevo.'; } }
      if (error) break;
      setPr((p) => { const q = Object.assign({}, p); delete q[c]; return q; });
    }
    if (tienda || !error) refrescarPases();
    setVa(false); setMal(error);
    if (!error) alCambiar('Listo. Así te ven desde ahora');
  };
  const crudo = limpio((yo && yo.n) || (dc && dc.rapero) || 'Tú');
  const letra = (id) => (id && N && N.A ? nombreTienda({ t: { nom: id }, A: N.A }, crudo) || crudo : crudo);
  const dibuja = (x) => {
    if (ot === 'tag') return <em className={'r' + (Object.keys(RR).indexOf(x.r) + 1 || 1)}>{x.n}</em>;
    if (ot === 'marco') return <><em className="ma" style={x.t && x.t !== 'auto' ? { '--mc': MARCO_METAL[x.t] } : undefined} /><b>{x.n}</b></>;
    if (ot === 'nom') return <><em className="le">{letra(x.v)}</em><b>{x.n}</b></>;
    return <><em className="fo" style={{ backgroundImage: (x.v !== 'auto' && fondoOpcion(fo, x.v, quien)) || undefined }} /><b>{x.n}</b></>;
  };
  const m = lee('marco'), marco = m === 'ninguno' || !ids.length && !m ? null : m ? { id: m, estilo: (K && K.estilo) || 'camiseta' } : undefined;
  const fv = lee('fila'), imgFila = fv === 'auto' ? (fo && fo[1] ? fondoOpcion(fo, 'mia', quien) : '') : fondoOpcion(fo, fv, quien);
  const sin = CARTAS.filter(([c]) => !tengo.some(([x]) => x === c)), rq = sin.length === 1 && P && P.req ? comoSeAbre(sin[0][0], P.req[sin[0][0]], yo && yo.cc) : '';
  const ancho = Math.round(alto * ajuste * (cual === 'temporada' ? 640 / 934 : cual === 'competitivo' ? 957 / 1479 : cual === 'servidor' ? 1200 / 1839 : 924 / 1230));
  return (
    <section className="zpr" style={fondo} aria-labelledby="t10"><div className="an"><h1 id="t10">Arma tu tarjeta</h1><div className="zpg2">
      <div className="zpv"><div className="zse" role="group" aria-label="Qué tarjeta">{tengo.map(([c, n]) => <button type="button" key={c} aria-pressed={c === cual} onClick={() => setCarta(c)}>{n}</button>)}</div>
        <div id="zcv" ref={cv}><CartaViva liga={liga} k={k} cual={cual} ancho={ancho} piezas={{ tag: lee('tag') || 'auto' }} marco={marco} /></div>
        {sin.length ? <p className="zcp0">{rq ? rq : sin.length === 1 ? 'Te falta la de ' + sin[0][1] + '. ' : 'Te faltan ' + sin.length + ' tarjetas. '}{rq ? '' : <button type="button" className="lk" onClick={() => ir('tarjetas')}>Cómo se consiguen</button>}</p> : null}</div>
      <div className="zop"><div className="zot" role="group" aria-label="Qué cambias" style={{ gridTemplateColumns: 'repeat(' + L.length + ',minmax(0,1fr))' }}>{L.map(([o, n]) => <button type="button" key={o} aria-pressed={o === ot} onClick={() => setOt(o)}>{n}</button>)}</div>
        <div className={'zol o-' + ({ tag: 'TAG', marco: 'Marco', nom: 'Letra', fila: 'Fila' }[ot])} ref={lista}>{mio === undefined ? <p role="status">Cargando lo tuyo…</p> : opc.map((x) => <button type="button" key={x.v || 'nada'} className={x.mio ? '' : 'fal'} aria-pressed={x.v === lee(ot)} onClick={() => toca(x)}>{dibuja(x)}<small>{x.d}</small><u>{x.v === pu[ot] ? 'Puesto' : !x.mio ? 'Te falta' : ot === 'tag' ? RR[x.r] || '' : ''}</u></button>)}</div>
        <div className="zgu" role="status">{mal ? <><p><b>No se guardó.</b>{mal}</p>{cambio.length ? <Bt va={va} onClick={guarda}>Probar de nuevo</Bt> : null}<button type="button" className="lk" onClick={deja}>Dejarlo como estaba</button></>
          : falta ? <><p><b>{falta.n}: así se vería.</b>{falta.d}</p><button type="button" className="lk" onClick={deja}>Dejarlo como estaba</button></>
            : cambio.length ? <><Bt va={va} onClick={guarda}>Guardar</Bt><button type="button" className="lk" onClick={deja}>Dejarlo como estaba</button></>
              : <p><b>Esto es lo que llevas puesto.</b>Toca cualquier cosa para probarla. No se guarda hasta que tú digas.</p>}</div></div></div>
      {yo && yo.pos ? <div className="zfr"><p>Tu fila en el Ranking</p><div><div className={'zfw' + (imgFila ? ' cf' : '')}><i className="zfb0" style={imgFila ? { backgroundImage: imgFila } : undefined} /><b className="gr">{yo.pos}</b><Cara k={k} n={yo.n} t={56} />
        <span><strong>{letra(lee('nom'))}</strong><small><Bandera cc={yo.cc} />{crew && crew.c ? limpio(crew.c.nombre) : ''}</small></span>{yo.pts != null ? <em>{num(yo.pts)}<small>puntos</small></em> : <em />}{yo.ovr ? <em className="z70">{yo.ovr}<small>tarjeta</small></em> : null}</div></div></div> : null}
      </div></section>
  );
}

/** Tu tarjeta como saldría con silueta: la tuya, con la foto tapada y arriba lo mismo que lleva */
function SinFoto({ liga, src }) {
  const yo = liga.yo || {};
  return (
    <span className="zsf"><img src={src} alt="" /><svg viewBox="0 0 640 560" aria-hidden="true"><defs><linearGradient id="zsfg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8d8f94" /><stop offset=".62" stopColor="#5c5d62" /><stop offset="1" stopColor="#5c5d62" stopOpacity="0" /></linearGradient></defs><rect width="640" height="560" fill="url(#zsfg)" /><circle cx="320" cy="200" r="92" fill="#17171a" /><path d="M130 470c0-120 84-172 190-172s190 52 190 172z" fill="#17171a" /></svg>
      <b className="so">{yo.ovr}</b><b className="sp">{yo.pos ? '#' + yo.pos : ''}<i>{yo.rg || ''}</i></b><Bandera cc={yo.cc} /></span>
  );
}

/** Tu foto: la de tu cuenta, una imagen tuya o sin foto. Lo que se guarda es lo de hoy (`cuentaMiFoto()`) */
function TuFoto({ liga, dc, k, ir }) {
  const est = useCuentaEst(), dcId = dc && dc.id;
  const [F, setF] = useState(null);
  useEffect(() => { if (dc && W.pedirMiFoto) W.pedirMiFoto(); }, [dcId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!dc || !dc.clave) return undefined;
    let vivo = true;
    fetch('/api/avisos/mi-foto-carta', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }).then((r) => (r.ok ? r.json() : null)).then((j) => { if (vivo) setF(j); }).catch(() => {});
    return () => { vivo = false; };
  }, [dcId, dc && dc.clave]); // eslint-disable-line react-hooks/exhaustive-deps
  const M = est.MIFOTO, e = est.MIFOTO_EST || {};
  if (!dc || !k || !M || M.error) return null;
  const oculta = !!M.oculta, quieto = !!M.mods || !!e.va, pu = (F && F.puede) || null, nv = (pu && pu.falta) || 15;
  const nota = e.error ? e.error : e.va ? 'Guardando…' : M.mods ? 'La quitó el equipo de la Liga. Si crees que fue un error, escríbenos desde Soporte.'
    : oculta ? (e.ok ? 'Listo: sales con silueta en todas partes. Tarda unos minutos en verse.' : 'Ahora sales con silueta.') : e.ok ? 'Listo: tu foto volvió a todas tus tarjetas.' : 'Ahora sale la de tu cuenta en todas tus tarjetas.';
  const poner = (ocultar) => { if (!quieto && W.cuentaMiFoto && ocultar !== oculta) W.cuentaMiFoto(ocultar); };
  const src = liga.cartaUrl(k, 'temporada', false, true);
  return (
    <section className="zft2" aria-labelledby="t11"><div className="an"><div><h2 id="t11">Tu foto</h2><p>La de tu cuenta se pone sola. Desde el nivel {nv} del Pase puedes usar una imagen tuya: pasa por una revisión y cada tarjeta se cambia <b>una vez por semana</b>.</p><p className="zfn" role="status">{nota}</p></div>
      <div className="zf3" role="group" aria-label="Elige tu foto">
        <button type="button" aria-pressed={!oculta} disabled={quieto} onClick={() => poner(false)}>{src && !oculta ? <img src={src} alt="" /> : <span className="zup zs0"><Cara k={k} t={0} /></span>}<strong>La de tu cuenta</strong><small>Si la cambias allá, cambia aquí.</small></button>
        <button type="button" aria-pressed={false} onClick={() => ir('inventario/foto')}><span className="zup"><b className="gr">Subir imagen</b></span><strong>Una imagen tuya</strong><small>{pu && pu.si ? 'Ya puedes' + (pu.nivel ? ': vas en el nivel ' + pu.nivel : '') + '.' : 'Con el nivel ' + nv + ' del Pase' + (pu && pu.nivel != null ? '. Vas en el ' + pu.nivel : '') + '.'}</small></button>
        <button type="button" aria-pressed={oculta} disabled={quieto} onClick={() => poner(true)}>{src && oculta ? <img src={src} alt="" /> : src ? <SinFoto liga={liga} src={src} /> : <span className="zup zs1" />}<strong>Sin foto</strong><small>Sale una silueta. Tu puesto sigue igual.</small></button>
      </div></div></section>
  );
}

const mias = (liga) => {
  const M = liga.d.mis, yo = liga.yo;
  if (!M || !Array.isArray(M.lista) || !M.lista.length || liga.pre) return null;
  const raw = yo ? Object.keys(M.prog || {}).find((q) => liga.esDe(q, yo.k)) : '';
  return { M, L: M.lista, v: raw ? M.prog[raw] || [] : [] };
};
/** Lo que vas juntando: cuatro números tuyos, cada uno con su puerta */
function Juntando({ liga, dc, ir }) {
  const P = usePase(!!dc), saldo = useSaldo(dc), mio = useMio(dc), Q = mias(liga), cajas = [];
  if (P && P.listo && typeof P.nivel === 'number') {
    const s = MARCOS.find(([, nv]) => nv > P.nivel);
    cajas.push([String(P.nivel), 'Nivel del Pase', s ? (s[1] - P.nivel === 1 ? 'Te falta uno' : 'Te faltan ' + (s[1] - P.nivel)) + ' para el marco ' + s[2] : 'Con un premio en cada uno', 'pase']);
  }
  if (Q && liga.yo) cajas.push([Q.L.filter((x, i) => (Q.v[i] || 0) >= x.m).length + ' de ' + Q.L.length, 'Misiones de la semana', 'Cierran el lunes', 'pase/misiones']);
  if (saldo != null) cajas.push([num(saldo), 'Puntos de Tienda', 'Para ropa, marcos y fondos', 'tienda']);
  const tags = tagsGanados(mio);
  if (tags != null) cajas.push([String(tags), tags === 1 ? 'TAG ganado' : 'TAGs ganados', 'Y tus marcos, fondos y títulos', 'inventario']);
  if (!cajas.length) return null;
  return <section className="zpt" aria-label="Lo que vas juntando"><div className="an" style={{ '--zn': cajas.length }}>{cajas.map(([n, t, d, a]) => <button type="button" key={a} onClick={() => ir(a)}><b className="gr">{n}</b><strong>{t}</strong><small>{d}</small></button>)}</div></section>;
}

/** La semana perfecta (las tres misiones del bono, con lo que llevas) y tus pedidos a la Liga */
function SemanaYPedidos({ liga, dc, ir }) {
  const Q = mias(liga), dcId = dc && dc.id;
  const [ped, setPed] = useState(null);
  useEffect(() => {
    if (!dc || !W.conCuenta) return undefined;
    let vivo = true;
    Promise.resolve(W.conCuenta('/api/avisos/mis-pedidos', {})).then((j) => { if (vivo) setPed((j && j.pedidos) || []); }).catch(() => { if (vivo) setPed([]); });
    return () => { vivo = false; };
  }, [dcId]); // eslint-disable-line react-hooks/exhaustive-deps
  const tres = Q ? Q.L.map((x, i) => [x, i]).filter(([x]) => DEL_BONO.indexOf(x.n) >= 0) : [], hechas = tres.filter(([x, i]) => (Q.v[i] || 0) >= x.m).length;
  if (!tres.length && !dc) return null;
  return (
    <section className="zsp" aria-label="Tu semana y tus pedidos"><div className="an">
      {tres.length ? <div className="zs6"><h2>Semana perfecta</h2><p>Cumple las {CUANTO[tres.length]} antes del lunes{Q.M.bono ? <> y te llevas <b>{num(Q.M.bono)} puntos más</b></> : null}. {!liga.yo ? '' : hechas === tres.length ? 'Ya cumpliste las ' + CUANTO[tres.length] + '.' : 'Vas en ' + CUANTO[hechas] + ' de ' + CUANTO[tres.length] + '.'}</p>
        <ol>{tres.map(([x, i]) => <li key={x.n} className={(Q.v[i] || 0) >= x.m ? 'zya' : undefined}><b className="gr">{NIVEL[x.n]}</b><span>{String(x.t || '').split(': ')[0]}</span>{x.p ? <i>+{num(x.p)}</i> : <i />}</li>)}</ol>
        <button type="button" className="lk" onClick={() => ir('pase/misiones')}>Ver las {CUANTO[Q.L.length] || Q.L.length} misiones</button></div> : null}
      {dc ? <div className="zs7"><h2>Tus pedidos</h2>{ped && ped.length ? <><p>Lo que le pediste a la Liga, y en qué va.</p><ul>{ped.map((p) => <li key={p.id}><b>{PEDIDO[p.tipo] || 'Un pedido'}{p.nota ? <small>{p.nota}</small> : null}</b><span className={p.estado === 'hecho' || p.estado === 'si' ? 'pok' : ''}>{ESTADO[p.estado || ''] || 'En revisión'}</span></li>)}</ul></>
        : <p>{ped ? 'No has pedido nada todavía. ' : ''}Si algo tuyo sale mal, dilo aquí y lo arreglamos.</p>}<Bt onClick={() => ir('ajustes/algo-mal')}>Pedir algo</Bt></div> : null}</div></section>
  );
}

export default function LoTuyo({ liga, dc, ir, escenaSv }) {
  const k = (liga.yo && liga.yo.k) || (dc && dc.clave) || '';
  const [dicho, setDicho] = useState('');
  useEffect(() => { if (!dicho) return undefined; const t = setTimeout(() => setDicho(''), 2600); return () => clearTimeout(t); }, [dicho]);
  return (
    <div className="ztu">
      <ArmaTuTarjeta liga={liga} dc={dc} k={k} ir={ir} alCambiar={setDicho} fondo={escenaSv ? { '--ct-esc': "url('" + escenaSv + "')" } : undefined} />
      <TuFoto liga={liga} dc={dc} k={k} ir={ir} />
      <Juntando liga={liga} dc={dc} ir={ir} />
      <SemanaYPedidos liga={liga} dc={dc} ir={ir} />
      {dicho ? <p className="ct-di" role="status">{dicho}</p> : null}
    </div>
  );
}
