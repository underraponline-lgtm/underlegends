// 🏅 EL EXTRA DE CADA MES PARA EL STAFF, en el Dashboard → A mano (26/12/2026). Dlx: «Si dale». Para cada área, quién ganaría y
// quién va atrás, con sus números, del mes cerrado y del que corre. Sale del objeto (`panel()` de bot/staff_mes.js), que ya
// manda los números escritos; sólo lo recibe el owner. Acá no se cambia nada: el interruptor es datos/staff_mes.json.
import { num } from './liga.js';

const AREA = { constante: ['Más constancia', 'en más semanas y más días ayudó'], llena: ['Más gente en sus eventos', 'contra el promedio de su servidor'],
  vuelve: ['Su gente vuelve', 'de quienes podían volver otro día, cuántos volvieron'], jurado: ['Jurado más activo', 'batallas en las que votó'] };
const mesDe = (m) => new Intl.DateTimeFormat('es', { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(new Date(m + '-15T12:00:00Z'));

function Mes({ m, S }) {
  return (
    <>
      <p className="db-tx">
        <b>{m.va ? 'Cómo va ' : 'Cerrado: '}{mesDe(m.mes)}.</b> {num(m.ev)} eventos con campeón, y en {num(m.con_org)} se sabe quién organizó.
        {m.con_org * 2 < m.ev ? <b className="db-est ojo"> Son pocos: las dos áreas de quien organiza no dicen mucho.</b> : null}
      </p>
      <div className="db-tabla"><table>
        <thead><tr><th scope="col">Área</th><th scope="col">{m.va ? 'Va primero' : 'Gana'}</th><th scope="col">Los demás</th><th scope="col">Pago</th></tr></thead>
        <tbody>{m.areas.map((a) => { const g = a.top[a.gana]; return (
          <tr key={a.k}>
            <td><b>{AREA[a.k][0]}</b><br /><small>{AREA[a.k][1]}</small></td>
            <td>{g ? <><b>{g.n}</b><br /><small>{g.d}</small></> : a.pagado ? '—' : a.top[0] ? 'Los que llegan ya ganaron otra' : 'Nadie llega al mínimo'}
              {a.ojo ? <><br /><span className="db-est ojo">{a.ojo}</span></> : null}</td>
            <td>{a.top.map((x, i) => i !== a.gana && <div key={i}>{x.n} <small>{x.d}{a.gana > i ? ' · ya ganó otra' : ''}</small></div>)}</td>
            <td>{a.pagado ? <><span className="db-est ok">Cobró {a.pagado.n}</span><br /><small>{a.pagado.d}</small></>
              : m.va || !g ? '—' : S.activo ? 'Desde el día ' + S.dia : 'Cobraría'}</td>
          </tr>); })}</tbody>
      </table></div>
    </>
  );
}

export function ExtraStaff({ S }) {
  if (!S) return <p className="db-tx">Todavía no llegó la lista: la manda el ciclo en su próxima vuelta.</p>;
  return (
    <div>
      <p className="db-tx">
        {S.activo ? null : <><b className="db-est ojo">Apagado:</b> esto es lo que saldría, no se paga ni se avisa nada. </>}
        <b>{num(S.puntos)}</b> Puntos de Tienda a quien gana cada área, desde el día {S.dia} del mes siguiente. Uno por persona: quien ya ganó una le deja la siguiente a quien va detrás.
      </p>
      {S.meses.map((m) => <Mes key={m.mes} m={m} S={S} />)}
      <p className="db-tx"><small>Para entrar: {num(S.min_eventos)} eventos en el mes, o {num(S.min_votos)} batallas votadas en el del jurado. Una llave que entra después de pagar no cambia quién ganó.</small></p>
    </div>
  );
}
