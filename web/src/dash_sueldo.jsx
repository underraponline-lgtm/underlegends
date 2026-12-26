// 💼 EL SUELDO FIJO DEL STAFF, en el Dashboard → A mano (25/12/2026). Dlx: «tendríamos que monitorear la actividad de cada
// uno y notificarles de esto». Quién cobra este lunes, cuántas ayudas lleva, cuándo fue la última, quién está por perderlo y
// los nombres que el bot no pudo unir con una cuenta. Sale del objeto (`panel()` de bot/staff_lunes.js), que lo guarda en cada
// vuelta del ciclo; sólo lo recibe el owner. Acá no se cambia nada: el interruptor es datos/staff_lunes.json.
import { num, siglaDe } from './liga.js';

const ROL = { org: 'organizador', host: 'host', jurado: 'jurado', dj: 'DJ' };
const dia = (s, sem) => (s ? new Intl.DateTimeFormat('es', Object.assign({ timeZone: 'UTC', day: 'numeric', month: 'short' }, sem ? { weekday: 'long' } : {}))
  .format(new Date(s + 'T12:00:00Z')) : '');

function estadoDe(x, S) {
  if (!x.cobra) return ['Cobra el ' + dia(S.proximo, true), ''];
  if (x.pierde) return [(x.pagado ? 'Cobró · ' : '') + 'lo pierde el ' + dia(S.proximo, true), 'ojo'];
  return x.pagado ? ['Cobró', 'ok'] : [S.activo ? 'Cobra en la próxima vuelta' : 'Cobraría', ''];
}

export function SueldoStaff({ S }) {
  if (!S) return <p className="db-tx">Todavía no llegó la lista: la manda el ciclo en su próxima vuelta.</p>;
  const cobran = S.gente.filter((x) => x.cobra), pierden = cobran.filter((x) => x.pierde);
  return (
    <div>
      <p className="db-tx">
        {S.activo ? null : <><b className="db-est ojo">Apagado:</b> esto es lo que saldría, no se paga ni se avisa nada. </>}
        Semana del {dia(S.lunes, true)}: <b>{num(cobran.length)}</b> cobran {num(S.puntos)} Puntos de Tienda y el Pase Premium, <b>{num(cobran.length * S.puntos)}</b> en total.
        {pierden.length ? <> <b>{num(pierden.length)}</b> lo {pierden.length === 1 ? 'pierde' : 'pierden'} el {dia(S.proximo, true)} si no {pierden.length === 1 ? 'ayuda' : 'ayudan'} antes.</> : null}
      </p>
      <div className="db-tabla"><table>
        <thead><tr><th scope="col">Quién</th><th scope="col">Eventos</th><th scope="col">Última ayuda</th><th scope="col">De qué</th><th scope="col">Pase Premium</th><th scope="col">Cómo va</th></tr></thead>
        <tbody>{S.gente.map((x, i) => {
          const [t, c] = estadoDe(x, S);
          return (
            <tr key={i}>
              <td><b>{x.n}</b></td><td>{x.ev || '—'}</td><td>{dia(x.ult) || '—'}</td>
              <td>{(x.roles || []).map((r) => ROL[r] || r).concat(x.web ? ['staff de la página'] : []).join(', ')}</td>
              <td>{x.premium === 'nuestro' ? 'por el sueldo' : x.premium === 'suyo' ? 'ya lo tenía' : 'no'}</td>
              <td><span className={'db-est ' + c}>{t}</span></td>
            </tr>
          );
        })}</tbody>
      </table></div>
      {S.sin.length ? (
        <>
          <p className="db-tx"><b>Sin identificar: {num(S.sin.length)}.</b> Ayudaron, pero el bot no sabe qué cuenta es. No cobran hasta que se sepa: dime quién es cada uno.</p>
          <ul className="dz-lista">{S.sin.map((x, i) => (
            <li key={i}><span>{x.n} <small>{x.sv.map(siglaDe).join(', ')}</small></span><b>{x.ev === 1 ? '1 evento' : num(x.ev) + ' eventos'} · {dia(x.ult)}</b></li>
          ))}</ul>
        </>
      ) : <p className="db-tx">Todos los que ayudaron están identificados.</p>}
      {(S.huecos || []).length ? (
        <>
          <p className="db-tx"><b>Eventos por revisar: {num(S.huecos.length)}.</b> En éstos falta saber quién ayudó, o algo no cuadra.</p>
          <ul className="dz-lista">{S.huecos.map((x, i) => (
            <li key={i}><span>{x.n} <small>{siglaDe(x.sv)} · {dia(x.dia)}</small></span><b>{x.por}</b></li>
          ))}</ul>
        </>
      ) : null}
      <p className="db-tx"><small>Cuenta una llave cerrada con campeón de los últimos {num(S.dias)} días, de cualquier servidor. Ayudó quien está en su anuncio, quien votó en #veredictos y quien publicó la llave con rol de organizador, host o staff en ese servidor.</small></p>
    </div>
  );
}
