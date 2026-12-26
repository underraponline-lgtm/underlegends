// 🐣 LOS EVENTOS DE NUEVOS, en el Dashboard (28/11/2026).
//
// Dlx: «puedes tener 1 temporada gratis de pase premium si participas en eventos nuevos». Quien JUEGA un evento marcado
// acá recibe el Pase Premium de la temporada, una vez (bot/premium_regalos.js). Se marca como los de estilo
// (dash_estilos.jsx), con la misma clave: el número del evento si ya se jugó o `a:<id del anuncio>` si todavía no. Se
// guarda en el ajuste `eventos_nuevos`, `{clave: 1}`; `{clave: 0}` le saca la marca a uno que el ciclo detectó solo
// (`nv` en el calendario: anunciado en «evento-nuevos» o con «para los nuevos», «novatos»… en el nombre;
// bot/premium_nuevos.py).
import { useState } from 'react';
import { siglaDe } from './liga.js';
import { clavesDe } from './estilo_claves.js';

// 🪪 LOS QUE SE INSCRIBEN Y NO ESTÁN VERIFICADOS (25/12/2026). Dlx: «quiero que lo añadas a una lista de no verificados, para saber
// quiénes tenemos que presionar para que se verifiquen». La arma el ciclo (`bot/sin_verificar.py`) y llega sólo al Dashboard.
// Cada fila: [nombre, [servidores], inscripciones, eventos que compitió, último día, cuenta, ¿figura verificado?, clave]
const fecha = (d) => Number(String(d).slice(8, 10)) + '/' + Number(String(d).slice(5, 7));
const sinTilde = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function SinVerificar({ S, Ficha }) {
  const [sv, setSv] = useState('');
  const [q, setQ] = useState('');
  const [mas, setMas] = useState(false);
  if (!S) return <p className="pronto-p">La lista llega con la próxima vuelta del ciclo.</p>;
  const todas = S.filas || [];
  const svs = [...new Set(todas.flatMap((f) => f[1]))].sort();
  const xs = todas.filter((f) => (!sv || f[1].includes(sv)) && (!q || sinTilde(f[0]).includes(sinTilde(q))));
  const n = (v, uno, varios) => v + ' ' + (v === 1 ? uno : varios);
  return (
    <div className="dz-prim">
      <p className="db-tx"><b>{S.n}</b> personas se inscribieron en los últimos {S.dias} días y no están verificadas. Arriba, las que más compiten: son
        las que más pierden por no verificarse, y las primeras a quienes hablarles. Quien se verifica sale de acá solo.</p>
      <div className="dz-prim-f">
        <label className="db-buscar"><input type="search" value={q} placeholder="Buscar un nombre" aria-label="Buscar en los que no están verificados" onChange={(e) => setQ(e.target.value)} /></label>
        <select value={sv} aria-label="Servidor" onChange={(e) => setSv(e.target.value)}><option value="">Todos los servidores</option>{svs.map((x) => <option key={x} value={x}>{siglaDe(x)}</option>)}</select>
      </div>
      <ol className="dz-prim-l">{xs.slice(0, mas ? 400 : 25).map((f, i) => (
        <li key={(f[5] || f[0]) + i}>
          <div><b>{f[0]} {f[7] && f[3] ? <Ficha k={f[7]} n={f[0]} /> : null}</b>
            <small>{f[3] ? 'compitió en ' + n(f[3], 'evento', 'eventos') : 'todavía no compitió'} · {n(f[2], 'inscripción', 'inscripciones')} · la última el {fecha(f[4])} · {f[1].map(siglaDe).join(', ')}</small>
            {f[6] ? <small>En la Lista figura verificado, pero hoy no tiene el rol Miembro: puede que haya salido de DRA.</small> : null}</div>
          {f[5] ? <a className="btn borde2 chico" href={'https://discord.com/users/' + f[5]} target="_blank" rel="noopener noreferrer">Su Discord ↗</a> : <span className="dz-prim-ctl">sin cuenta conocida</span>}
        </li>
      ))}{!xs.length ? <li className="dz-it-nada">Nadie{q ? ' con «' + q + '»' : ''}.</li> : null}</ol>
      {xs.length > 25 ? <button type="button" className="dz-lnk" onClick={() => setMas(!mas)}>{mas ? 'Ver menos' : 'Ver los ' + xs.length}</button> : null}
    </div>
  );
}

export function AjEventosNuevos({ liga, aj, hacer, ocup }) {
  const marcados = aj.eventos_nuevos || {};
  const [todos, setTodos] = useState(false);
  const delCal = (liga.d && liga.d.calendario) || [];
  const cal = delCal.filter((e) => todos || e.sv === 'DRA')
    .sort((a, b) => (b.fut - a.fut) || (b.fut ? String(a.t).localeCompare(String(b.t)) : String(b.t).localeCompare(String(a.t))));
  const usadas = new Set(delCal.flatMap(clavesDe));
  const sueltos = Object.keys(marcados).filter((k) => !usadas.has(k) && marcados[k] === 1);
  // lo que dijo Dlx gana; si no dijo nada, lo que detectó el ciclo (`nv`)
  const dice = (e) => { for (const k of clavesDe(e)) if (k in marcados) return marcados[k]; return null; };
  const es = (e) => { const d = dice(e); return d === null ? !!e.nv : d === 1; };
  const poner = (e, si) => {
    const ks = clavesDe(e);
    if (!ks.length) return;
    const nuevo = Object.assign({}, marcados);
    for (const k of ks) delete nuevo[k];
    // si coincide con lo detectado solo, no hace falta guardar nada; si no, 1 o 0 por su primera clave
    if (si !== !!e.nv) nuevo[ks[0]] = si ? 1 : 0;
    hacer('eventos_nuevos', Object.keys(nuevo).length ? nuevo : null,
      si ? '«' + e.n + '» es un evento de nuevos: quien compita en él recibe el Pase Premium de la temporada.' : '«' + e.n + '» ya no es un evento de nuevos.');
  };
  const sacar = (k) => {
    const nuevo = Object.assign({}, marcados);
    delete nuevo[k];
    hacer('eventos_nuevos', Object.keys(nuevo).length ? nuevo : null, 'Listo: ya no está marcado.');
  };
  return (
    <div className="db-aj db-aj-ancho">
      <div className="db-aj-c"><h3>Eventos de nuevos</h3><span className="db-est">{cal.filter(es).length} en el calendario</span></div>
      <p className="db-tx">
        Quien <b>compite en</b> un evento marcado recibe el <b>Pase Premium de la temporada</b>, una sola vez. Si ya lo tenía, se le
        guarda uno en su Inventario. Los de DRA anunciados en «evento-nuevos» o con «para los nuevos», «novatos» o «principiantes»
        en el nombre se marcan solos: puedes sacarles la marca.
      </p>
      <div className="db-ee-f" role="radiogroup" aria-label="Qué eventos ver">
        <button type="button" role="radio" aria-checked={!todos} className={'btn chico ' + (!todos ? 'verde' : 'borde2')} onClick={() => setTodos(false)}>Sólo DRA</button>
        <button type="button" role="radio" aria-checked={todos} className={'btn chico ' + (todos ? 'verde' : 'borde2')} onClick={() => setTodos(true)}>Todos los servidores</button>
      </div>
      {cal.length ? (
        <ul className="db-ee">
          {cal.map((e) => {
            const v = es(e);
            return (
              <li key={e.link || e.ll || e.t} className={v ? 'on' : ''}>
                <span className="db-ee-d">{liga.dia ? liga.dia(e.t) : String(e.t).slice(0, 10)}</span>
                <span className="db-ee-n"><b>{e.n}</b><small>{todos ? siglaDe(e.sv) + ' · ' : ''}{e.fut ? 'por disputar' : /^[0-9]{1,6}$/.test(String(e.ll || '')) ? '#' + e.ll : e.ll ? 'no suma' : 'sin llave'}{e.nv && dice(e) === null ? ' · detectado solo' : ''}</small></span>
                <button type="button" className={'btn chico ' + (v ? 'verde' : 'borde2')} disabled={ocup || !clavesDe(e).length} aria-pressed={v}
                  onClick={() => poner(e, !v)}>{v ? '🐣 De nuevos' : 'Marcar'}</button>
              </li>
            );
          })}
        </ul>
      ) : <p className="db-tx">No hay eventos en el calendario de estas semanas.</p>}
      {sueltos.length ? (
        <>
          <p className="db-tx">Marcados que ya no están en el calendario de estas semanas (siguen contando):</p>
          <ul className="db-ee">
            {sueltos.map((k) => (
              <li key={k} className="on">
                <span className="db-ee-d">{k.startsWith('a:') ? 'anuncio' : '#' + k}</span>
                <span className="db-ee-n"><b>Evento de nuevos</b></span>
                <button type="button" className="btn borde2 chico" disabled={ocup} onClick={() => sacar(k)}>Sacar</button>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}
