// ✋ DAR O CAMBIAR, en «A mano» (28/12/2026): Puntos de Tienda, Puntos de Temporada, una insignia, el país, el nombre, un premio del mes y su
// Instagram. El dibujo es el de `man()` del artifact; las órdenes, las de `AMano` e `IgAMano` de dashboard.jsx (`/api/avisos/dueno/a-mano`).
//
// ⚠️ Los Puntos de Tienda entran al momento. Lo demás lo aplica el programa en su próxima vuelta (`bot/a_mano.py`), y mientras espera se cancela.
// 🔒 Los Instagram son privados: el servidor los manda sólo al dueño y aquí no se guardan en ningún lado.
import { useRef, useState } from 'react';
import { limpio, siglaDe } from '../../liga.js';
import { usePerfiles } from '../../piezas.jsx';
import { Bt, Caja, Ini, mil, pide, pl, porque, useDosToques } from './dash_nucleo.jsx';
import { Buscador, diaDicho, fechaCorta, horaCorta, mayus } from './dash_gente_piezas.jsx';

const QUE = [['pdt', 'Puntos de Tienda'], ['puntos', 'Puntos de Temporada'], ['insignia', 'Insignia'], ['pais', 'País'], ['renombrar', 'Nombre'], ['mes', 'Premio del mes'], ['ig', 'Su Instagram']];
const CAT = { rapero: 'Rapero del mes', revelacion: 'Revelación del mes', staff: 'Staff del mes' };
const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const mesDe = (m) => (MES[Number(String(m).split('-')[1]) - 1] || m) + ' de ' + String(m).split('-')[0];
const EST = { aplicado: 'Listo', pendiente: 'Esperando', error: 'No se pudo', cancelado: 'Cancelado' };
const cuando = (t) => mayus(diaDicho(t)) + ', ' + horaCorta(t);
// una clave por «Guardar»: si se toca dos veces o se reintenta, el servidor no lo hace dos veces
const claveNueva = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
const sinBandera = (s) => String(s || '').replace(/[\u{1F1E6}-\u{1F1FF}]/gu, '').trim();
const VACIO = { n: '', motivo: '', ev: '' };
const conSigno = (n) => (n < 0 ? '−' : '+') + mil(Math.abs(n));

/** Lo pedido, en una línea: `x` es una fila de `a_mano.pedidos` */
function resumen(x, ins, paises, evs) {
  const d = x.datos || {}, n = limpio(d.n || '') || 'alguien';
  if (x.tipo === 'pdt') return mil(d.cantidad) + ' Puntos de Tienda a ' + n;
  if (x.tipo === 'insignia') { const i = ins.find((c) => c[0] === d.insignia); return 'Insignia ' + (i ? i[2] : d.insignia) + ' a ' + n; }
  if (x.tipo === 'pais') { const p = paises.find((c) => c[0] === d.cc); return 'País de ' + n + ': ' + (p ? p[1] : String(d.cc || '').toUpperCase()); }
  if (x.tipo === 'renombrar') return 'Nombre: de «' + n + '» a ' + d.nuevo;
  if (x.tipo === 'aka') return n + ' compró su cambio de nombre: ' + d.nuevo + ' (' + mil(d.precio) + ' Puntos)';
  if (x.tipo === 'mes') return (CAT[d.cat] || d.cat) + ' en ' + siglaDe(d.sv) + ' a ' + n + ', ' + mesDe(d.mes);
  if (x.tipo === 'puntos') { const e = evs.find((y) => y[0] === d.ev); return conSigno(Number(d.puntos)) + ' Puntos de Temporada a ' + n + ' en ' + (e && e[1] ? limpio(e[1]) : 'el evento ' + d.ev); }
  return x.tipo;
}
const igDe = (rr) => { for (const r of rr || []) { const m = r && r[0] === 'instagram' ? /instagram\.com\/([A-Za-z0-9._]{1,30})/i.exec(String(r[1] || '')) : null; if (m) return m[1]; } return ''; };

export default function Dar({ D, dir, arg }) {
  const { liga, d } = D, A = d.a_mano || {}, P = usePerfiles(), arriba = useRef(null), caja = useRef(null);
  const [q, setQ] = useState(QUE.some((x) => x[0] === arg[0]) ? arg[0] : 'pdt'), [id, setId] = useState(''), [f, setF0] = useState(VACIO), [clave, setClave] = useState(claveNueva);
  const [ocup, setOcup] = useState(false), [seg, dos] = useDosToques(), [bev, setBev] = useState(''), [mas, setMas] = useState(3), [ult, setUlt] = useState(6);
  const setF = (x) => setF0((y) => Object.assign({}, y, x));
  const cat = (liga.d || {}).insignias || [], ids = A.insignias || [], ins = ids.length ? ids.map((i) => cat.find((c) => c[0] === i) || [i, '', i.replace(/_/g, ' ')]) : cat;
  const paises = A.paises || [], evs = A.eventos || [], tp = Object.assign({ pdt: 100000, puntos: 20000 }, A.topes);
  const premios = (A.mes || []).flatMap(([m, sv, cs]) => (cs || []).map((c) => [m + '|' + sv + '|' + c, (CAT[c] || c) + ' en ' + siglaDe(sv) + ', ' + mesDe(m)]));
  const p = dir.find((x) => x[2] === id), n = p ? limpio(p[1]) : 'Alguien', num = Number(String(f.n).replace('−', '-')), nuevo = sinBandera(f.n);
  const ev = evs.find((e) => String(e[0]) === f.ev), puestos = A.ig || [], mano = new Map(puestos.map((x) => [x[0], x[1]])), suyo = (k) => (P && P.p && k ? igDe((P.p[k] || {}).redes) : '');
  const cambiaQ = (k) => { setQ(k); setF({ n: k === 'ig' && id ? mano.get(id) || '' : '', ev: '' }); }, elige = (x) => { setId(x); if (q === 'ig') setF({ n: mano.get(x) || '' }); };

  // las opciones de cada cosa: `[valor, texto]`. De más de ocho, la lista entera va en un «Otro»
  const OP = { pdt: [500, 1000, 2500, 5000].map((x) => [String(x), mil(x)]), puntos: [-50, 50, 100, 250].map((x) => [String(x), conSigno(x)]), insignia: ins.map((c) => [c[0], c[2]]), pais: paises.map((c) => [c[0], c[1]]), mes: premios }[q] || [];
  const elegida = (OP.find((o) => o[0] === String(f.n)) || [])[1], deLista = q === 'insignia' || q === 'pais' || q === 'mes', cortas = deLista ? OP.slice(0, q === 'mes' ? 4 : 6) : OP;
  if (deLista && f.n && !cortas.some((o) => o[0] === f.n)) cortas.push(OP.find((o) => o[0] === f.n));
  const bienN = { pdt: Number.isInteger(num) && num >= 1 && num <= tp.pdt, puntos: f.n !== '' && Number.isInteger(num) && num !== 0 && Math.abs(num) <= tp.puntos, renombrar: nuevo.length > 1, ig: !!f.n.trim() }[q], bien = deLista ? !!elegida : !!bienN;
  const falta = !p && !bien ? 'Elige a quién y ' + (deLista ? 'cuál' : q === 'renombrar' || q === 'ig' ? 'escríbelo' : 'cuánto') : !p ? 'Elige a quién' : !bien ? (f.n && q === 'pdt' ? 'Va de 1 a ' + mil(tp.pdt) : f.n && q === 'puntos' ? 'Va de −' + mil(tp.puntos) + ' a ' + mil(tp.puntos) + ', y no 0' : deLista ? 'Elige cuál' : q === 'renombrar' ? 'Escribe el nombre nuevo' : q === 'ig' ? 'Escribe su usuario' : 'Elige cuánto')
    : q === 'puntos' && !(f.ev && (ev || !evs.length)) ? 'Elige el evento' : q !== 'ig' && f.motivo.trim().length < 3 ? 'Escribe por qué' : '';
  const v = q === 'pdt' ? (bien ? mil(num) : '…') : q === 'puntos' ? (bien ? mil(Math.abs(num)) : '…') : elegida || (q === 'ig' ? f.n.trim() : nuevo) || '…';
  const frase = { pdt: n + ' recibe ' + v + (v === '1' ? ' Punto' : ' Puntos') + ' de Tienda', puntos: n + (num < 0 ? ' pierde ' : ' recibe ') + v + (v === '1' ? ' punto en ' : ' puntos en ') + (ev ? limpio(ev[1] || '') || 'el evento ' + ev[0] : f.ev ? 'el evento ' + f.ev : '…'), insignia: n + ' recibe la insignia ' + v, pais: n + ' pasa a ser de ' + v,
    renombrar: n + ' pasa a llamarse ' + v, mes: n + ' gana ' + v, ig: 'El Instagram de ' + n + ' es ' + v }[q];

  const manda = async (c, t) => {
    setOcup(true);
    const j = await pide('dueno/a-mano', c);
    setOcup(false);
    if (!j.ok) { D.di({ mal: true, t: /^(red|sesion|\d+)$/.test(j.error) ? porque(j) : 'No se pudo: ' + j.error + '.' }); return false; }
    if (j.a_mano) D.cambiarD({ a_mano: j.a_mano });
    D.di({ t });
    return true;
  };
  const guarda = async () => {
    if (q === 'ig') { if (await manda({ op: 'ig', id, ig: f.n.trim() }, 'Listo, ' + n + ' ya tiene su Instagram.')) { setF({ n: '' }); setId(''); } return; }
    const [mes, sv, ct] = q === 'mes' ? f.n.split('|') : ['', undefined, undefined];
    const ok = await manda({ op: 'crear', tipo: q, id, motivo: f.motivo, clave, cantidad: q === 'pdt' ? num : 0, insignia: q === 'insignia' ? f.n : '', cc: q === 'pais' ? f.n : '', nuevo: q === 'renombrar' ? nuevo : '', mes, sv, cat: ct,
      ev: q === 'puntos' ? Number(f.ev) : undefined, puntos: q === 'puntos' ? num : undefined }, q === 'pdt' ? 'Listo, ' + n + ' ya tiene sus ' + mil(num) + ' Puntos de Tienda.' : 'Guardado. Entra en la próxima revisión.');
    if (ok) { setF0(VACIO); setClave(claveNueva()); }
  };
  const faltan = P && P.p ? dir.filter((x) => x[0] && !mano.has(x[2]) && !suyo(x[0])).map((x) => [x, Number((liga.persona(x[0]) || {}).ev) || 0]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]) : null;
  const nom = (qn) => { const x = dir.find((y) => y[2] === qn); return x ? limpio(x[1]) : 'Alguien que ya no está en la Lista'; };
  const bv = bev.trim().toLowerCase(), evL = evs.filter((e) => !bv || String(e[0]).includes(bv) || String(e[1] || '').toLowerCase().includes(bv)).slice(0, 60), ped = A.pedidos || [];
  if (ev && !evL.includes(ev)) evL.unshift(ev);
  return (
    <>
      <div className="sf-g2 a" ref={arriba}><section className="sf-c w sf-dm"><h3 className="gr">Dar o cambiar</h3>
        <fieldset><legend>Qué</legend><div className="sf-op">{QUE.map(([k, t]) => <button key={k} type="button" aria-pressed={q === k} onClick={() => cambiaQ(k)}>{t}</button>)}</div></fieldset>
        <fieldset><legend>A quién</legend><Buscador dir={dir} liga={liga} v={id} pon={elige} /></fieldset>
        <fieldset className="v"><legend>{q === 'renombrar' ? 'El nombre nuevo' : q === 'ig' ? 'Su usuario' : 'Cuánto o cuál'}</legend>
          {OP.length ? <div className="sf-op">{cortas.map(([k, t]) => <button key={k} type="button" aria-pressed={String(f.n) === k} onClick={() => setF({ n: k })}>{t}</button>)}</div> : deLista ? <p>Esta lista llega en la próxima revisión.</p> : null}
          {deLista ? OP.length > cortas.length ? <select className="dm-se" aria-label="Otro" value={f.n} onChange={(e) => setF({ n: e.target.value })}><option value="">Otro</option>{OP.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select> : null
            : <input ref={caja} type="text" inputMode={q === 'pdt' ? 'numeric' : undefined} maxLength={q === 'renombrar' ? 40 : 200} autoCapitalize={q === 'ig' ? 'none' : undefined} autoComplete="off" spellCheck={false} aria-label={q === 'renombrar' ? 'El nombre nuevo' : q === 'ig' ? 'Su usuario o el enlace de su perfil' : 'Otra cantidad'}
              value={OP.some((o) => o[0] === String(f.n)) ? '' : f.n} placeholder={q === 'renombrar' ? 'Escríbelo, sin bandera' : q === 'ig' ? '@usuario o el enlace' : q === 'puntos' ? 'Otro, con − se restan' : 'Otro'} onChange={(e) => setF({ n: q === 'pdt' ? e.target.value.replace(/[^0-9]/g, '') : q === 'puntos' ? e.target.value.replace(/[^0-9−-]/g, '') : e.target.value })} />}
          {q === 'renombrar' ? <p className="dm-no">Cambia el enlace de su perfil. Lo suyo lo sigue solo, y las llaves que digan el nombre viejo caen en la misma persona. Los premios del mes que ya cobró no se tocan.</p> : null}
          {q === 'mes' ? <p className="dm-no">Quien ya lo ganó lo conserva: ésta se suma y también cobra.</p> : null}
          {q === 'ig' ? <p className="dm-no">{p && suyo(p[0]) ? 'Ya conectó el suyo en «Mis redes» (@' + suyo(p[0]) + '): vale ése.' : 'Sólo lo ves tú. Sirve para invitarle cuando sale en un reel, y decide si acepta.'}</p> : null}
        </fieldset>
        {q === 'puntos' ? <><label className="sf-in2"><span>En qué evento</span><input type="search" value={bev} placeholder="Su nombre o su número" onChange={(e) => setBev(e.target.value)} /></label>
          {evs.length ? <select className="dm-se" aria-label="En qué evento" value={f.ev} onChange={(e) => setF({ ev: e.target.value })}><option value="">{evL.length ? 'Elige el evento' : 'Ninguno con ese nombre'}</option>{evL.map((e) => <option key={e[0]} value={e[0]}>{limpio(e[1] || 'Sin nombre')}, {siglaDe(e[2])}{e[3] ? ', ' + fechaCorta(e[3]) : ''} (#{e[0]})</option>)}</select>
            : <p className="dm-no">Los eventos llegan en la próxima revisión. Mientras tanto, <button type="button" className="dm-ln" onClick={() => setF({ ev: bev.replace(/[^0-9]/g, '') })}>usar el número que escribiste</button>.</p>}
          <p className="dm-no">Suma o resta puntos. No cuenta como un evento más, ni podio, ni duelos.</p></> : null}
        {q === 'ig' ? null : <label className="sf-in2"><span>{q === 'pdt' ? 'Por qué. Le llega con el aviso' : 'Por qué. Sólo lo ve el equipo'}</span><input type="text" maxLength={200} value={f.motivo} onChange={(e) => setF({ motivo: e.target.value })} /></label>}
        <p className="sf-fz gr" aria-live="polite">{frase}</p>
        <Bt k={(seg === 'dar' ? 'm' : 'v') + ' g'} disabled={ocup || !!falta} onClick={() => (q === 'ig' ? guarda() : dos('dar', guarda))}>{ocup ? 'Guardando' : falta || (seg === 'dar' ? '¿Seguro? Toca otra vez' : 'Guardar')}</Bt></section>
      <Caja t="Lo último"><p>Los Puntos de Tienda entran al momento. Lo demás espera la próxima revisión{A.ciclo ? '. La última pasó ' + diaDicho(A.ciclo) + ', a las ' + horaCorta(A.ciclo) : ''}.</p>
        {ped.length ? <ul className="sf-fs">{ped.slice(0, ult).map((x) => { const k = 'c' + x.id; return (
          <li key={x.id} className={x.estado === 'error' ? 'mal' : undefined}><div><b>{resumen(x, cat, paises, evs)}</b><span>{EST[x.estado] || x.estado}. {x.error ? x.error[0].toUpperCase() + x.error.slice(1) + '. ' : ''}{cuando(x.estado === 'aplicado' && x.aplicado ? x.aplicado : x.creado)}</span>{(x.datos || {}).motivo ? <span className="dm-mo">«{x.datos.motivo}»</span> : null}</div>
            {x.estado === 'pendiente' ? <Bt k={seg === k ? 'f m' : 'f'} disabled={ocup} onClick={() => dos(k, () => manda({ op: 'cancelar', cual: x.id }, x.tipo === 'aka' ? 'Cancelado. Se le devolvieron sus Puntos.' : 'Cancelado.'))}>{seg === k ? '¿Seguro?' : 'Cancelar'}</Bt> : null}</li>); })}</ul> : <p>Todavía no diste nada a mano.</p>}
        {ped.length > ult ? <Bt k="f" onClick={() => setUlt(ult + 20)}>Ver más</Bt> : null}</Caja></div>
      <div className="sf-g2"><Caja t="Les falta su Instagram"><p>Compiten seguido y no lo tienen. Sirve para etiquetarlos.{faltan && faltan.length ? ' Son ' + mil(faltan.length) + '.' : ''}</p>
        {!faltan ? <p>{P === false ? 'No se pudo leer quién lo conectó. Se prueba solo en un rato.' : 'Cargando'}</p> : faltan.length ? <ul className="sf-fs">{faltan.slice(0, mas).map(([x, e]) => <li key={x[2]}><Ini k={x[0]} n={x[1]} z={44} /><div><b>{limpio(x[1])}</b><span>{pl(e, 'evento', 'eventos')}</span></div>
          <Bt k="f" onClick={() => { setQ('ig'); setId(x[2]); setF({ n: '' }); if (arriba.current) arriba.current.scrollIntoView({ block: 'start' }); setTimeout(() => { if (caja.current) caja.current.focus({ preventScroll: true }); }, 60); }}>Poner el suyo</Bt></li>)}</ul> : <p>Todos los que compitieron ya tienen el suyo.</p>}
        {faltan && faltan.length > mas ? <Bt k="f" onClick={() => setMas(mas + 9)}>Ver {Math.min(9, faltan.length - mas)} más</Bt> : null}</Caja>
      <Caja t="Los que pusiste tú">{puestos.length ? <ul className="sf-fs">{puestos.map(([x, u, t]) => { const y = dir.find((z) => z[2] === x), k = 'i' + x; return <li key={x}><Ini k={y ? y[0] : undefined} n={y ? y[1] : '?'} z={44} /><div><b>{nom(x)}</b><span><a href={'https://www.instagram.com/' + encodeURIComponent(u) + '/'} target="_blank" rel="noopener noreferrer">@{u}</a>. {cuando(t)}</span></div><Bt k={seg === k ? 'f m' : 'f'} disabled={ocup} onClick={() => dos(k, () => manda({ op: 'ig_quitar', id: x }, 'Quitado.'))}>{seg === k ? '¿Seguro?' : 'Quitar'}</Bt></li>; })}</ul> : <p>Todavía no pusiste ninguno.</p>}</Caja></div>
    </>
  );
}
