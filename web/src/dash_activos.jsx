// 📚 LOS MÁS ACTIVOS (28/12/2026, Dlx: «un rango con opciones de 7 días, temporada, desde siempre y rango que yo elija de fecha a x
// fecha»). Va en «Ahora y quién» del Dashboard: con nombres, sólo él. Los datos son de `genteDe()` en bot/avisos.js.
// ⚠️ «Desde siempre» no cuenta lo mismo que las otras tres: son los días activos en la Liga (página, bot o un evento), y no trae
// minutos. Y ninguna cosa se guardó siempre: `desde` dice el primer día con datos, y si la fecha elegida es anterior, se avisa.
import { useEffect, useState } from 'react';

const RANGOS = [['7d', '7 días'], ['temp', 'Temporada'], ['hist', 'Desde siempre'], ['fechas', 'Elegir fechas']];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const dia = (x) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(x || '')); return m ? Number(m[3]) + ' ' + MESES[Number(m[2]) - 1] + ' ' + m[1] : ''; };
// el día de hoy en hora del este, para que el calendario no deje pedir mañana
const hoyEste = (menos = 0) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(Date.now() - menos * 864e5));
const mins = (n) => (!n ? '' : n < 60 ? n + ' min' : Math.floor(n / 60) + ' h' + (n % 60 ? ' ' + (n % 60) + ' min' : ''));
const pl = (n, uno, varios) => Number(n || 0).toLocaleString('es') + ' ' + (n === 1 ? uno : varios);
const pedir = (d) => fetch('/api/avisos/dueno-ahora', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(d) })
  .then((r) => (r.ok ? r.json() : null)).catch(() => null);

export function MasActivos({ quienTxt }) {
  const [rg, setRg] = useState('7d');
  const [a, setA] = useState(() => hoyEste(30));
  const [b, setB] = useState(() => hoyEste());
  const [d, setD] = useState(null); // null: pidiendo · false: no se pudo
  const [todos, setTodos] = useState(false);
  const mal = rg === 'fechas' && !(a && b && a <= b);
  useEffect(() => {
    if (mal) return undefined;
    let vivo = true;
    setD(null);
    // las fechas se escriben de a una: espera a que termine antes de pedir
    const t = setTimeout(() => pedir(rg === 'fechas' ? { rango: rg, desde: a, hasta: b } : { rango: rg })
      .then((x) => { if (vivo) setD(x && x.ok && Array.isArray(x.gente) ? x : false); }), rg === 'fechas' ? 500 : 0);
    return () => { vivo = false; clearTimeout(t); };
  }, [rg, a, b, mal]);
  const hist = rg === 'hist', de = (d && d.desde) || {};
  const pedido = d && d.a;
  // lo que falta por guardar en el rango: los días y los minutos se empezaron a guardar en fechas distintas
  const tarde = d && !hist && rg !== '7d' ? [['los días', de.dias], ['los minutos', de.min], ['las cosas hechas', de.acc]].filter((x) => x[1] && (!pedido || x[1] > pedido)) : [];
  const xs = d ? (todos ? d.gente : d.gente.slice(0, 20)) : [];
  return (
    <div className="nc-c aq-mas">
      <span className="nc-t">Los más activos</span>
      <div className="aq-tabs" role="group" aria-label="De cuándo">{RANGOS.map(([k, t]) => (
        <button key={k} type="button" aria-pressed={rg === k} onClick={() => { setRg(k); setTodos(false); }}>{t}</button>
      ))}</div>
      {rg === 'fechas' ? (
        <div className="aq-fe">
          <label>Desde<input type="date" value={a} max={b || hoyEste()} onChange={(e) => setA(e.target.value)} /></label>
          <label>Hasta<input type="date" value={b} min={a} max={hoyEste()} onChange={(e) => setB(e.target.value)} /></label>
        </div>
      ) : null}
      {mal ? <small className="nc-p">Elige dos fechas, la primera antes que la segunda.</small>
        : d === null ? <small className="nc-p">Cargando…</small>
          : d === false ? <small className="nc-p">No se pudo cargar. Elige otra vez el rango.</small> : <>
            <small className="nc-p">{hist ? 'Días activos en la Liga: entraron a la página, usaron el bot o rapearon en un evento.' + (de.dias ? ' Hay datos desde el ' + dia(de.dias) + '.' : '')
              : 'Quienes entraron a la página con su cuenta o usaron el bot' + (pedido ? ', del ' + dia(pedido) + ' al ' + dia(d.b) : '') + '.'} {pl(d.total, 'persona', 'personas')}.</small>
            {tarde.length ? <small className="nc-p aq-ojo">Antes no se guardaba: {tarde.map(([t, x]) => t + ' desde el ' + dia(x)).join(', ')}.</small> : null}
            {xs.length ? (
              <ol className="aq-top">{xs.map((x) => (
                <li key={x.quien}><b>{x.k ? <a href={'#/r/' + encodeURIComponent(x.k)}>{quienTxt(x)}</a> : quienTxt(x)}</b>
                  <span>{[hist || x.dias ? pl(x.dias, 'día', 'días') + (hist ? '' : ' en la página') : '', hist ? '' : mins(x.min), hist || !x.acc ? '' : pl(x.acc, 'cosa hecha', 'cosas hechas'), hist || !x.bot ? '' : pl(x.bot, 'día con el bot', 'días con el bot'),
                    hist && x.pri ? 'desde el ' + dia(x.pri) : ''].filter(Boolean).join(' · ')}</span></li>
              ))}</ol>
            ) : <small className="nc-p">Nadie en esas fechas.</small>}
            {d.gente.length > 20 ? <button type="button" className="aq-ver" aria-expanded={todos} onClick={() => setTodos(!todos)}>{todos ? 'Ver sólo los primeros 20' : 'Ver los ' + d.gente.length}</button> : null}
          </>}
    </div>
  );
}
