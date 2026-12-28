// «Anuncia un evento», «Así lo ven» y «Lo que viene» de Tu panel, calcados de la maqueta. Guarda por la ruta de siempre: la
// `agenda` de `/api/avisos/socio-staff` (`agregar` {nombre, ini, formato} y `borrar` {nombre}), la misma de `AgendaStaff`.
// El día sale en siete botones y la hora en una lista, como el dibujo; «Otro día u otra hora» abre el campo de fecha, porque
// se puede anunciar hasta con 60 días y hay eventos que empiezan a y media.
import { useEffect, useMemo, useState } from 'react';
import { limpio, msDeLocal, nombreEv, quienMira, siglaDe } from '../../liga.js';
import { pedirStaff, puede } from '../../panelsocio.js';
import { choquesDe, errStaff } from '../../socio2.jsx';
import { Boton, Escudo } from '../piezas.jsx';

const W = typeof window !== 'undefined' ? window : {};
const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const HORAS = [14, 16, 18, 19, 20, 21, 22, 23];
const FORMAS = ['1 contra 1', '2 contra 2', 'Pandillas', 'Todos contra todos'];
const coma = (x) => String(Math.round((Number(x) || 0) * 10) / 10).replace('.', ',');
const may = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');
const hora = (t) => (W.fmtHora ? W.fmtHora(new Date(t)) : '');
const plural = (d) => (/s$/.test(d) ? d : d + 's');
/** El día `n` de aquí en adelante: su clave «AAAA-MM-DD» en la hora de quien mira y su día de la semana (0 = lunes) */
const elDia = (liga, n) => { const c = liga.diaClave(new Date(+liga.ahora + n * 864e5)); return { c, d: Number(c.slice(-2)), w: (new Date(c + 'T12:00:00Z').getUTCDay() + 6) % 7 }; };

export default function Anunciar({ liga, x, permisos, foto, estilo, ligas }) {
  const sv = x.sv, p = x.panel || {};
  const [j, setJ] = useState(null);
  const [f, setF] = useState({ n: '', d: 0, h: '20', m: FORMAS[0], otra: false, cuando: '', o: '' });
  const [eq, setEq] = useState([]);             // tu equipo, para «Quién lo organiza»
  const yo = limpio(((quienMira() || {}).dc || {}).rapero || '');
  const [ocup, setOcup] = useState(false);
  const [msg, setMsg] = useState('');
  const [sac, setSac] = useState('');
  useEffect(() => {
    let vivo = true;
    pedirStaff(sv, 'agenda', 'ver').then((r) => { if (vivo) { setJ(r || { error: 'red' }); setEq((r && r.equipo) || []); } });
    return () => { vivo = false; };
  }, [sv]);
  const dias = useMemo(() => [1, 2, 3, 4, 5, 6, 7].map((n) => [n, elDia(liga, n)]), [liga]);
  const puedo = puede(x.rol, 'eventos', permisos);
  const dia = f.d ? dias[f.d - 1][1] : null;
  const cuando = f.otra ? f.cuando : dia ? dia.c + 'T' + f.h + ':00' : '';
  const ini = cuando ? msDeLocal(cuando) : NaN;
  const w = Number.isFinite(ini) ? (new Date(cuando.slice(0, 10) + 'T12:00:00Z').getUTCDay() + 6) % 7 : -1;
  const li = w >= 0 ? (p.liga || [])[w] : null, mi = w >= 0 ? (p.dias || [])[w] : null;
  const choques = puedo && Number.isFinite(ini) ? choquesDe(liga, sv, ini) : [];
  const pon = (o) => { setF((y) => ({ ...y, ...o })); setMsg(''); };
  const hacer = (accion, extra, listo) => {
    setOcup(true); setMsg(''); setSac('');
    pedirStaff(sv, 'agenda', accion, extra).then((r) => {
      setOcup(false);
      if (r && r.ok) { setJ(r); if (accion === 'agregar') setF((y) => ({ ...y, n: '', d: 0, cuando: '', otra: false })); setMsg(listo); } else setMsg(errStaff(r));
    });
  };
  const manda = (e) => {
    e.preventDefault();
    if (ocup) return;
    if (!f.n.trim()) { setMsg('Ponle un nombre al evento.'); return; }
    if (!Number.isFinite(ini)) { setMsg('Elige el día.'); return; }
    hacer('agregar', { nombre: f.n.trim(), ini, formato: f.m, org: f.o || yo }, 'Anunciado. Sale en Eventos y en la campana en la próxima media hora.');
  };
  const xs = (j && j.ok && j.agenda) || [];
  const texto = Number.isFinite(ini) ? may(DIAS[w]) + ' ' + Number(cuando.slice(8, 10)) + ', ' + hora(ini) : 'Elige el día';
  return (
    <div className="so-g2 b so-ev">
      <div className="so-gc"><section className="so-c"><h3 className="gr">Anuncia un evento</h3>
        {puedo ? <form className="so-fm" onSubmit={manda}>
          <label><span>Cómo se llama</span><input type="text" maxLength={80} autoComplete="off" value={f.n} placeholder="Por ejemplo: Noche de duplas" onChange={(e) => pon({ n: e.target.value })} /></label>
          {f.otra ? <label><span>Qué día y a qué hora</span><input type="datetime-local" value={f.cuando} onChange={(e) => pon({ cuando: e.target.value })} /></label>
            : <div><span className="so-l">Qué día</span><div className="so-di" role="group" aria-label="Qué día">{dias.map(([n, d]) => <button key={n} type="button" aria-pressed={f.d === n} aria-label={DIAS[d.w] + ' ' + d.d} onClick={() => pon({ d: n })}><small>{DIAS[d.w].slice(0, 3)}</small>{d.d}</button>)}</div></div>}
          <div className="so-f2">{f.otra ? null : <label><span>A qué hora</span><select value={f.h} onChange={(e) => pon({ h: e.target.value })}>{HORAS.map((h) => <option key={h} value={h}>{h - 12} PM</option>)}</select></label>}
            <label><span>Formato</span><select value={f.m} onChange={(e) => pon({ m: e.target.value })}>{FORMAS.map((m) => <option key={m}>{m}</option>)}</select></label></div>
          <label><span>Quién lo organiza</span><select value={f.o} onChange={(e) => pon({ o: e.target.value })}><option value="">Tú</option>{eq.filter((n) => limpio(n) !== yo).map((n) => <option key={n} value={limpio(n)}>{limpio(n)}</option>)}</select></label>
          <button type="button" className="lk so-ot2" onClick={() => pon({ otra: !f.otra, cuando: '' })}>{f.otra ? 'Elegir en los próximos siete días' : 'Otro día u otra hora'}</button>
          <p className="so-ho" role="status">{msg || (choques.length ? 'A esa hora ya está ' + nombreEv(choques[0].p.nombre) + ', de ' + siglaDe(choques[0].p.sv) + (choques.length > 1 ? ', y ' + (choques.length - 1) + ' más' : '') + '. Puedes anunciarlo igual.'
            : li ? 'Los ' + plural(DIAS[w]) + ' la Liga tiene ' + coma(li[0]) + ' eventos.' + (mi && mi[0] > 1 ? ' Los tuyos juntan ' + coma(mi[1]) + ' raperos.' : ' Tú todavía no pruebas ese día.') : 'Elige el día y te digo cómo suele ir.')}</p>
          <Boton type="submit" disabled={ocup}>Anunciar</Boton></form> : <p className="so-va">Los eventos los anuncian el dueño, los admins y los moderadores.</p>}</section></div>
      <div className="so-gc">
        <section className="so-c"><h3 className="gr">Así lo ven</h3><div className="so-tk" style={foto ? { backgroundImage: "url('" + foto + "')" } : undefined}><Escudo sv={sv} t={64} className="so-lo" /><div><b className="gr">{limpio(f.n) || 'Tu evento'}</b><span>{texto}. {f.m}</span></div></div></section>
        <section className="so-c"><h3 className="gr">Lo que viene</h3><div className="so-ag">{xs.length ? <ul>{xs.map((e) => (
          <li key={e.id}><div><b>{e.nombre}</b><span>{W.fmtFecha ? may(W.fmtFecha(e.ini, { weekday: 'long', day: 'numeric' })) : ''}, {hora(e.ini)}{e.formato ? '. ' + e.formato : ''}</span></div>
            {puedo ? <button type="button" className="lk" disabled={ocup} onClick={() => (sac === e.id ? hacer('borrar', { nombre: e.nombre }, 'Borrado.') : setSac(e.id))}>{sac === e.id ? '¿Seguro? Borrar' : 'Borrar'}</button> : null}</li>
        ))}</ul> : <p className="so-va">{!j ? 'Buscando lo que anunciaste.' : j.ok ? 'No tienes nada anunciado. Lo que anuncies aquí sale en Eventos y suena en la campana.' : errStaff(j)}</p>}</div></section>
        {estilo}{ligas}</div></div>
  );
}
