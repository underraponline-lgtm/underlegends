// 👥 «GENTE» DEL DASHBOARD NUEVO (28/12/2026): quiénes prueban la página, el staff (el sueldo de cada lunes y el extra del mes) y quiénes se
// anotan sin estar verificados. El dibujo es el del artifact (`gentes()`, `proba()`, `staffs()`, `sinver()` de staff.html); lo que hace, lo de
// `dash_sueldo.jsx`, `dash_extra.jsx` y `dash_nuevos.jsx`. Los probadores van en `dash_gente_pro.jsx`.
//
// ⚠️ El sueldo y el extra los recibe sólo el dueño: a un admin el servidor se los manda en null y se le dice.
// ⚠️ El interruptor de esos dos vive en datos/staff_lunes.json y datos/staff_mes.json, no en el servidor: aquí se dice cómo está, no se cambia.
import { Suspense, lazy, useState } from 'react';
import { usarCss } from '../../css.js';
import { limpio, siglaDe } from '../../liga.js';
import { clavesDe } from '../../estilo_claves.js';
import css from './dash_gente.css?inline';
import { Bt, Caja, Cargando, Fila, Ini, Lo, Sw, Tab, mil, pl } from './dash_nucleo.jsx';
import { cuandoDicho, fechaCorta, fechaLarga, mayus, plana } from './dash_gente_piezas.jsx';

const Probadores = lazy(() => import('./dash_gente_pro.jsx'));
const kDe = (dir, n) => { const p = dir.find((x) => plana(x[1]) === plana(n)); return p ? p[0] : undefined; };

/* ── el staff ── */
const ROL = { org: 'organiza', host: 'conduce', jurado: 'es jurado', dj: 'es DJ' };
const lista = (xs) => (xs.length > 1 ? xs.slice(0, -1).join(', ') + ' y ' + xs[xs.length - 1] : xs[0] || '');
function Sueldo({ S, dir, owner, D }) {
  const [todos, setTodos] = useState(false);
  if (!S) return <Caja t="El sueldo de cada lunes"><p>{owner ? 'La lista llega en la próxima revisión.' : 'Esto lo ve sólo Dlx.'}</p></Caja>;
  const cobran = S.gente.filter((x) => x.cobra), pierden = cobran.filter((x) => x.pierde), xs = S.gente.slice().sort((a, b) => (b.cobra ? 1 : 0) - (a.cobra ? 1 : 0) || (a.pierde ? 1 : 0) - (b.pierde ? 1 : 0) || b.ev - a.ev);
  const como = (x) => (!x.cobra ? ['Cobra el ' + fechaCorta(S.proximo), ''] : x.pierde ? ['Lo pierde', 'no'] : x.pagado ? ['Cobró', ''] : [S.activo ? 'Cobra' : 'Cobraría', '']);
  return (
    <Caja t="El sueldo de cada lunes">
      <ul className="sf-aj"><Fila t="Pagar el sueldo" d={S.activo ? 'Se paga solo cada lunes. El próximo es el ' + fechaLarga(S.proximo) + '.' : 'Está apagado. Esto es lo que saldría'}><Sw on={S.activo} t="Pagar el sueldo" ocup={D.ocup === 'sueldo_staff'}
        pon={async (v) => { if (await D.guarda('sueldo_staff', v, v ? 'El sueldo se paga cada lunes.' : 'El sueldo queda apagado.')) D.cambiarD({ staff_lunes: Object.assign({}, S, { activo: v }) }); }} /></Fila></ul>
      <p className="dg-p">Semana del {fechaLarga(S.lunes, true)}: {pl(cobran.length, 'persona cobra', 'personas cobran')} {mil(S.puntos)} Puntos de Tienda y el Premium. Son {mil(cobran.length * S.puntos)} Puntos en total.
        {pierden.length ? ' ' + (pierden.length === 1 ? 'Una lo pierde' : mil(pierden.length) + ' lo pierden') + ' el ' + fechaLarga(S.proximo, true) + ' si no ' + (pierden.length === 1 ? 'ayuda' : 'ayudan') + ' antes.' : ''}</p>
      {xs.length ? <ul className="sf-fs">{xs.slice(0, todos ? 400 : 8).map((x, i) => {
        const [t, c] = como(x), hace = (x.roles || []).map((r) => ROL[r] || r).concat(x.web ? ['es staff de la página'] : []);
        return (
          <li key={x.n + i} className={x.pierde ? 'mal' : undefined}><Ini k={kDe(dir, x.n)} n={x.n} z={40} /><div><b>{limpio(x.n)}</b>
            <span>{[pl(x.ev || 0, 'evento', 'eventos'), lista(hace)].filter(Boolean).join(', ')}{x.ult ? '. Último, el ' + fechaCorta(x.ult) : ''}{x.premium === 'nuestro' ? '. Premium por el sueldo' : x.premium === 'suyo' ? '. Ya tenía Premium' : '. Sin Premium'}</span></div><em className={c || undefined}>{t}</em></li>
        );
      })}</ul> : <p>Nadie ayudó en un evento estos {mil(S.dias)} días.</p>}
      {xs.length > 8 ? <Bt k="f" onClick={() => setTodos(!todos)}>{todos ? 'Ver menos' : 'Ver los ' + mil(xs.length)}</Bt> : null}
      <h4>Ayudaron y no se sabe quiénes son</h4>
      {S.sin.length ? <><p className="dg-p">No cobran hasta saber qué cuenta es la suya.</p><ul className="sf-fs">{S.sin.map((x, i) => <li key={x.n + i}><div><b>{limpio(x.n)}</b><span>{pl(x.ev, 'evento', 'eventos')} en {lista((x.sv || []).map(siglaDe))}{x.ult ? '. El último, el ' + fechaCorta(x.ult) : ''}</span></div></li>)}</ul></>
        : <p>Todos los que ayudaron están identificados.</p>}
      {(S.huecos || []).length ? <><h4>Eventos por revisar</h4><ul className="sf-fs">{S.huecos.map((x, i) => <li key={x.n + i}><Lo sv={x.sv} z={38} /><div><b>{limpio(x.n)}</b><span>{fechaCorta(x.dia)}. {x.por}</span></div></li>)}</ul></> : null}
      <p className="dg-p">Cuenta una llave cerrada con campeón de los últimos {mil(S.dias)} días, de cualquier servidor. Ayudó quien está en el anuncio, quien votó en los veredictos y quien publicó la llave con su rol.</p>
    </Caja>
  );
}

const AREA = { constante: 'Más constancia', llena: 'Más gente en sus eventos', vuelve: 'Su gente vuelve', jurado: 'Jurado más activo' };
const mesDe = (m) => new Intl.DateTimeFormat('es', { timeZone: 'UTC', month: 'long' }).format(new Date(m + '-15T12:00:00Z'));
const finDe = (m) => new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0)).getUTCDate();
function Extra({ S, dir, owner, D }) {
  const ms = (S && S.meses) || [], [mes, setMes] = useState(''), [mas, setMas] = useState('');
  if (!S) return <Caja t="El extra del mes"><p>{owner ? 'La lista llega en la próxima revisión.' : 'Esto lo ve sólo Dlx.'}</p></Caja>;
  const m = ms.find((x) => x.mes === mes) || ms.find((x) => x.va) || ms[ms.length - 1];
  return (
    <Caja t="El extra del mes">
      <ul className="sf-aj"><Fila t="Dar el extra" d={mil(S.puntos) + ' Puntos de Tienda a quien gana cada área, uno por persona, el día ' + S.dia + ' del mes siguiente'}><Sw on={S.activo} t="Dar el extra" ocup={D.ocup === 'extra_staff'}
        pon={async (v) => { if (await D.guarda('extra_staff', v, v ? 'El extra se da cada mes.' : 'El extra queda apagado.')) D.cambiarD({ staff_mes: Object.assign({}, S, { activo: v }) }); }} /></Fila></ul>
      {ms.length > 1 ? <Tab et="De qué mes" on={m.mes} va={(k) => { setMes(k); setMas(''); }} L={ms.map((x) => [x.mes, mayus(mesDe(x.mes))])} /> : null}
      {m ? <ul className="sf-fs">{m.areas.map((a) => {
        const g = a.pagado || a.top[a.gana], otros = a.top.filter((x, i) => !(a.pagado ? x.n === a.pagado.n : i === a.gana));
        return (
          <li key={a.k} className="dg-area">{g ? <Ini k={kDe(dir, g.n)} n={g.n} z={40} /> : <Lo z={40} />}<div><b>{g ? limpio(g.n) : a.top.length ? 'Los que llegan ya ganaron otra' : 'Nadie llega al mínimo'}</b>
            <span>{AREA[a.k] || a.k}{g ? '. ' + mayus(g.d) : ''}{a.pagado ? <em> Cobró</em> : null}</span>{a.ojo ? <em className="fu">{a.ojo}</em> : null}
            {mas === a.k ? <ol className="dg-otros">{otros.map((x, i) => <li key={x.n + i}><b>{limpio(x.n)}</b> {x.d}</li>)}</ol> : null}</div>
          {otros.length ? <Bt k="f" aria-expanded={mas === a.k} onClick={() => setMas(mas === a.k ? '' : a.k)}>{mas === a.k ? 'Cerrar' : 'Quién sigue'}</Bt> : null}</li>
        );
      })}</ul> : <p>Todavía no hay un mes para mirar.</p>}
      {m ? <p className="d2">{m.va ? 'Así va ' + mesDe(m.mes) + '. Se cierra el ' + finDe(m.mes) + '.' : mayus(mesDe(m.mes)) + ' ya cerró.'} {pl(m.ev, 'evento', 'eventos')} con campeón, y en {mil(m.con_org)} se sabe quién organizó.{m.con_org * 2 < m.ev ? ' Son pocos: las dos áreas de quien organiza no dicen mucho.' : ''}</p> : null}
      <p>Para entrar hacen falta {pl(S.min_eventos, 'evento', 'eventos')} en el mes, o {mil(S.min_votos)} batallas votadas en el del jurado.</p>
    </Caja>
  );
}

/* ── sin verificar ── */
function SinVerificar({ S, D }) {
  const [sv, setSv] = useState(''), [q, setQ] = useState(''), [n, setN] = useState(12);
  if (!S) return <Caja t="Se anotan y no están verificados"><p>La lista llega en la próxima revisión.</p></Caja>;
  const F = S.filas || [], cuenta = {};
  F.forEach((f) => (f[1] || []).forEach((s) => { cuenta[s] = (cuenta[s] || 0) + 1; }));
  const svs = Object.entries(cuenta).sort((a, b) => b[1] - a[1]), b = plana(q), L = F.filter((f) => (!sv || f[1].includes(sv)) && (!b || plana(f[0]).includes(b)));
  return (
    <Caja t="Se anotan y no están verificados">
      <p>{F.length ? pl(S.n, 'persona', 'personas') + ' en los últimos ' + mil(S.dias) + ' días. ' : ''}Arriba, los que más compiten: son los que más pierden. Quien se verifica sale solo.</p>
      {F.length ? <><Tab et="De qué servidor" on={sv} va={(k) => { setSv(k); setN(12); }} L={[['', 'Todos', F.length], ...svs.map(([s, c]) => [s, siglaDe(s), c])]} />
        <label className="sf-in2"><span className="ocu">Buscar un nombre</span><input type="search" value={q} placeholder="Busca un nombre" onChange={(e) => { setQ(e.target.value); setN(12); }} /></label>
        <ul className="sf-fs">{L.slice(0, n).map((f, i) => (
          <li key={(f[5] || f[0]) + i}><Lo sv={sv || f[1][0]} z={38} /><div><b>{limpio(f[0])}</b><span>{f[3] ? 'Compitió en ' + pl(f[3], 'evento', 'eventos') : 'Todavía no compitió'}. {pl(f[2], 'inscripción', 'inscripciones')}, la última el {fechaCorta(f[4])}{f[1].length > 1 ? '. En ' + lista(f[1].map(siglaDe)) : ''}{f[5] ? '' : '. No se sabe su cuenta'}</span>
            {f[6] ? <em className="fu">Figura verificado, pero hoy no tiene el rol: puede que haya salido de DRA.</em> : null}</div>
          {f[7] && f[3] ? <Bt k="f" onClick={() => D.ir('r/' + f[7])}>Su perfil</Bt> : null}{f[5] ? <a className="sf-b f" href={'https://discord.com/users/' + f[5]} target="_blank" rel="noopener noreferrer" aria-label={'La cuenta de ' + limpio(f[0]) + ', en otra pestaña'}>Su cuenta</a> : null}</li>
        ))}{L.length ? null : <li><div><span>Nadie con ese nombre.</span></div></li>}</ul>
        {L.length > n ? <Bt k="f" onClick={() => setN(n + 25)}>Ver {Math.min(25, L.length - n)} más</Bt> : null}</> : <p>Nadie: todos los que se anotaron están verificados.</p>}
    </Caja>
  );
}

function EventosNuevos({ D }) {
  const { liga, aj, guarda, ocup } = D, mar = aj.eventos_nuevos || {}, [todos, setTodos] = useState(false), [n, setN] = useState(8);
  const cal = (liga.d || {}).calendario || [], usadas = new Set(cal.flatMap(clavesDe));
  const xs = cal.filter((e) => todos || e.sv === 'DRA').sort((a, b) => (b.fut - a.fut) || (b.fut ? String(a.t).localeCompare(String(b.t)) : String(b.t).localeCompare(String(a.t))));
  const sueltos = Object.keys(mar).filter((k) => !usadas.has(k) && mar[k] === 1);
  // lo que se puso a mano gana; si no, lo que reconoció solo (`nv`)
  const dice = (e) => { for (const k of clavesDe(e)) if (k in mar) return mar[k]; return null; }, es = (e) => { const d = dice(e); return d === null ? !!e.nv : d === 1; };
  const manda = (o, t) => guarda('eventos_nuevos', Object.keys(o).length ? o : null, t);
  const poner = (e, si) => {
    const ks = clavesDe(e), o = Object.assign({}, mar);
    if (!ks.length) return;
    ks.forEach((k) => delete o[k]);
    if (si !== !!e.nv) o[ks[0]] = si ? 1 : 0;
    manda(o, si ? 'Listo: quien compita en ' + limpio(e.n) + ' recibe el Pase Premium.' : 'Listo: ' + limpio(e.n) + ' ya no es de nuevos.');
  };
  return (
    <Caja t="Eventos de nuevos">
      <p>Quien compita en uno recibe el Pase Premium de la temporada, una sola vez.</p>
      <Tab et="Qué eventos ver" on={todos ? 't' : 'd'} va={(k) => { setTodos(k === 't'); setN(8); }} L={[['d', 'Sólo DRA'], ['t', 'Todos']]} />
      {xs.length ? <ul className="sf-aj">{xs.slice(0, n).map((e, i) => (
        <Fila key={(e.link || e.ll || e.t) + ':' + i} t={limpio(e.n)} d={(todos ? siglaDe(e.sv) + '. ' : '') + cuandoDicho(e.t) + (e.nv && dice(e) === null ? '. Lo reconoció solo' : '') + (e.fut ? '' : '. Ya pasó')}>
          {clavesDe(e).length ? <Sw on={es(e)} t={limpio(e.n) + ' es de nuevos'} ocup={ocup === 'eventos_nuevos'} pon={(v) => poner(e, v)} /> : <span>Sin llave</span>}</Fila>
      ))}</ul> : <p>{todos ? 'No hay eventos en el calendario de estas semanas.' : 'DRA no tiene eventos en el calendario de estas semanas.'}</p>}
      {xs.length > n ? <Bt k="f" onClick={() => setN(n + 12)}>Ver {Math.min(12, xs.length - n)} más</Bt> : null}
      {sueltos.length ? <><h4>Marcados que ya salieron del calendario</h4><p className="dg-p">Siguen contando.</p><ul className="sf-aj">{sueltos.map((k) => <Fila key={k} t={k.startsWith('a:') ? 'Un anuncio sin llave' : 'Evento ' + k} d="De nuevos"><Bt k="f" onClick={() => { const o = Object.assign({}, mar); delete o[k]; manda(o, 'Listo: ya no está marcado.'); }}>Sacar</Bt></Fila>)}</ul></> : null}
    </Caja>
  );
}

const PARTES = [['pro', 'Probadores'], ['sta', 'El staff'], ['ver', 'Sin verificar']];
export default function Gente({ D, partes }) {
  usarCss('n-dash-gente', css);
  const en = PARTES.some((x) => x[0] === partes[0]) ? partes[0] : 'pro', dir = ((D.d.roles || {}).dir) || [];
  return (
    <div className="sf-an"><Tab L={PARTES} on={en} va={(k) => D.va('gente/' + k)} et="Qué parte" />
      {en === 'pro' ? <Suspense fallback={<Cargando />}><Probadores D={D} dir={dir} /></Suspense> : null}
      {en === 'sta' ? <div className="sf-g2"><Sueldo S={D.d.staff_lunes} dir={dir} owner={D.owner} D={D} /><Extra S={D.d.staff_mes} dir={dir} owner={D.owner} D={D} /></div> : null}
      {en === 'ver' ? <div className="sf-g2 a"><SinVerificar S={D.d.sin_verificar} D={D} />{D.ve('ajustes') ? <EventosNuevos D={D} /> : <Caja t="Eventos de nuevos"><p>Tu rol no puede marcar eventos.</p></Caja>}</div> : null}
    </div>
  );
}
