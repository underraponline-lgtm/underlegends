// 📣 «REDES» DEL DASHBOARD: cómo van las seis y lanzar un video. Traspasado del artifact (`vanR()` y `lanza()` de `staff.html`).
//
// Los números salen de `dueno/redes` (bot/redes_panel.js: la lectura del motor y lo guardado día por día) y lanzar es `dash_redes_lanzar.jsx`.
// ⚠️ Una red que no contestó dice «sin dato», nunca cero. Y Facebook y X cuentan cuántas veces apareció en pantalla, no quién lo vio.
import { useEffect, useState } from 'react';
import { usarCss } from '../../css.js';
import css from './dash_numeros.css?inline';
import Lanzar, { NOM, REDES } from './dash_redes_lanzar.jsx';
import { Bt, Caja, Cargando, Colum, Tab, cls, mil, pide, pl, porque } from './dash_nucleo.jsx';
import { BarrasD, Mas, Nada, Tabla, elDia, juntas, signo, suma } from './dash_numeros_piezas.jsx';

/** Su perfil, su panel y cómo se llama ese panel */
const DE = { youtube: ['https://youtube.com/@underlegendsrap', 'https://studio.youtube.com', 'YouTube Studio'], instagram: ['https://instagram.com/underlegendsrap/', 'https://business.facebook.com/latest/insights', 'Meta Business Suite'],
  tiktok: ['https://tiktok.com/@underlegendsrap_', 'https://www.tiktok.com/tiktokstudio/analytics', 'TikTok Studio'], facebook: ['https://facebook.com/underlegendsrap', 'https://business.facebook.com/latest/insights', 'Meta Business Suite'],
  x: ['https://x.com/UnderLegendsRap', 'https://publish.buffer.com', 'Buffer'], threads: ['https://threads.com/@underlegendsrap', 'https://www.threads.com/insights', 'Threads'] };
const POR_BUFFER = ['tiktok', 'facebook', 'x'];
const diasA = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);
function conexion(r, hoy) {
  const n = r.vence ? diasA(hoy, r.vence) : null, b = POR_BUFFER.includes(r.red) ? ' por Buffer' : '';
  if (r.con === 'mal') return ['Hay que renovarla', true];
  if (!r.con) return ['Sin dato todavía', false];
  if (n != null && n < 0) return ['Venció el ' + elDia(r.vence), true];
  if (n != null && n < 15) return ['Vence el ' + elDia(r.vence) + ': hay que renovarla', true];
  return ['Conectada' + b + (r.vence ? ', vence el ' + elDia(r.vence) : ''), false];
}
/** Las vistas de cada día, restando una lectura de la del día anterior: sólo entre días seguidos */
function porDia(serie) {
  const L = [];
  for (let i = 1; i < serie.length; i++) {
    const [a, , va] = serie[i - 1], [b, , vb] = serie[i];
    if (va != null && vb != null && diasA(a, b) === 1) L.push([Number(b.slice(8)), Math.max(0, vb - va), b]);
  }
  return L.slice(-14);
}
const abre = (u) => window.open(u, '_blank', 'noopener');

function Van({ D, R, lanzar, parte }) {
  const [red, setRed] = useState('t'), [per, setPer] = useState('7'), [n, setN] = useState(5);
  const xs = REDES.map(([k]) => R.redes.find((x) => x.red === k)).filter(Boolean), con = xs.filter((r) => r.vistas && r.vistas.n != null), r = xs.find((x) => x.red === red), v = r && r.vistas;
  const comp = con.filter((x) => x.vistas.antes != null), dif = r ? (v.n != null && v.antes != null ? v.n - v.antes : null) : comp.length ? suma(comp, (x) => x.vistas.n - x.vistas.antes) : null;
  const total = r ? v.n : con.length ? suma(con, (x) => x.vistas.n) : null, tope = Math.max(1, ...con.map((x) => Math.max(x.vistas.n, x.vistas.antes || 0))), dias = r ? porDia(r.serie || []) : [];
  const salio = r ? v.modo === 'salio' : con.length && con.every((x) => x.vistas.modo === 'salio'), sinD = xs.filter((x) => !x.vistas || x.vistas.n == null).map((x) => NOM[x.red]);
  const desde = new Date(Date.parse(R.hoy + 'T12:00:00Z') - Number(per) * 864e5).toISOString().slice(0, 10);
  const vis = (x) => (r ? ((x.r[red] || {}).v == null ? -1 : x.r[red].v) : suma(Object.values(x.r), (y) => y.v));
  const V = R.videos.filter((x) => (x.dia || '') >= desde && (!r || x.r[red])).sort((a, b) => vis(b) - vis(a)), llega = xs.map((x) => [NOM[x.red], x.llegan[1]]).sort((a, b) => b[1] - a[1]);
  const viejo = R.t && Date.now() - R.t > 36 * 36e5, [cx, cm] = r ? conexion(r, R.hoy) : [], caidas = xs.filter((x) => conexion(x, R.hoy)[1]).map((x) => NOM[x.red]), sg = r && r.seg;
  return (
    <>{parte === 'que' ? null : <div className="sf-rt"><Tab L={[['t', 'Las seis'], ...xs.map((x) => [x.red, NOM[x.red]])]} on={red} va={(k) => { setRed(k); setN(5); }} et="Qué red" /></div>}
      {viejo ? <Caja k="w"><p role="status">Estos números no se actualizan desde el {elDia(new Date(R.t).toISOString())}.</p></Caja> : null}
      {!r && caidas.length ? <Caja k="w"><p role="status"><b>Hay que renovar {juntas(caidas)}.</b> Mientras tanto no se publica ahí.</p></Caja> : null}
      {parte ? null : <div className="sf-g2 a"><section className="sf-c w sf-rv"><h3 className="gr">{r ? NOM[red] : '¿Vamos bien?'}</h3>
        <p><strong className="gr">{total == null ? 'Sin dato' : mil(total)}</strong><span>{total == null ? 'Esta red todavía no dio sus vistas.' : <>{salio ? 'vistas de lo que salió en estos 7 días. ' : 'vistas en 7 días. '}{dif == null ? (r && v.listo && v.listo > R.hoy ? 'Se compara desde el ' + elDia(v.listo) + '.' : 'Todavía no hay una semana anterior para comparar.') : dif === 0 ? 'Igual que la semana anterior.' : <><em className={dif < 0 ? 'no' : undefined}>{signo(dif)}</em> que la semana anterior.</>}</>}</span></p>
        {r ? <>{dias.length > 1 ? <><h4>{dias.length > 12 ? 'Los últimos 14 días' : 'Los últimos ' + dias.length + ' días'}</h4><Colum L={dias} ul /><Mas t="Ver la tabla"><Tabla et={'Vistas por día en ' + NOM[red]} H={['', 'Vistas']} L={dias.slice().reverse().map((x) => [elDia(x[2]), mil(x[1])])} /></Mas></> : <p className="d2">Las columnas por día aparecen cuando haya dos días seguidos medidos.</p>}</>
          : con.length ? <><ul className="sf-br sf-rb">{con.map((x) => { const y = x.vistas.antes == null ? null : x.vistas.n - x.vistas.antes; return <li key={x.red} className={y > 0 ? 'o' : undefined}><span>{NOM[x.red]}</span><b>{mil(x.vistas.n)} {y == null ? null : <em className={y < 0 ? 'no' : undefined}>{signo(y)}</em>}</b><i style={{ '--w': x.vistas.n / tope, '--a': x.vistas.antes == null ? -1 : x.vistas.antes / tope }} /></li>; })}</ul>
            <p className="d2">La raya rosada es la semana anterior.{sinD.length ? ' Sin dato: ' + juntas(sinD) + '.' : ''}</p></> : null}
        {!r || red === 'facebook' || red === 'x' ? <p className="d2">Facebook y X cuentan cada vez que el video aparece en pantalla.</p> : null}</section>
      {r ? <Caja t="Su cuenta"><ul className="sf-fs">
        <li><div><b>{sg && sg.hoy != null ? pl(sg.hoy, 'seguidor', 'seguidores') : 'Seguidores: sin dato'}</b><span>{sg && sg.s7 ? signo(sg.s7.d) + ' en 7 días' : sg && sg.desde ? signo(sg.desde.d) + ' desde el ' + elDia(sg.desde.de) : 'Todavía no hay con qué comparar'}{sg && sg.s30 ? ', ' + signo(sg.s30.d).toLowerCase() + ' en 30' : ''}</span></div></li>
        <li><div><b>{pl(r.llegan[1], 'llegó a la página', 'llegaron a la página')}</b><span>En 30 días, por el enlace de su perfil. {mil(r.llegan[0])} esta semana</span></div></li>
        <li><div><b>{cm ? <em className="no">{cx}</em> : cx}</b><span>{r.leido ? 'Se leyó el ' + elDia(new Date(r.leido * (r.leido < 1e12 ? 1000 : 1)).toISOString()) : 'Todavía no se leyó'}</span></div></li></ul>
        <div className="sf-bs"><Bt k="w" onClick={() => abre(DE[red][1])}>Abrir {DE[red][2]}</Bt><Bt k="f" onClick={() => abre(DE[red][0])}>Ver el perfil</Bt></div></Caja>
        : <Caja t="¿Cuántos llegaron a la página?">{llega.some((x) => x[1]) ? <BarrasD L={llega} /> : <Nada>Nadie todavía en 30 días.</Nada>}<p className="d2">En 30 días, por el enlace de cada perfil.</p></Caja>}</div>}
      {parte === 'vid' ? <Caja t="¿Qué funcionó?"><Tab L={[['7', '7 días'], ['30', '30 días'], ['90', '90 días']]} on={per} va={(k) => { setPer(k); setN(5); }} et="Desde cuándo" />
        {V.length ? <ul className="sf-fs sf-vd">{V.slice(0, n).map((x) => {
          const en = REDES.filter(([k]) => x.r[k]).map((y) => y[1]), fa = REDES.filter(([k]) => !x.r[k]).map((y) => y[1]), m = x.r[red], mejor = Object.entries(x.r).sort((a, b) => (b[1].v || 0) - (a[1].v || 0))[0];
          return <li key={x.v}>{x.p ? <img src={x.p} alt="" loading="lazy" /> : null}<div><b>{x.n || 'Sin título'}</b><span>{r && m.v == null ? 'Sin dato de vistas' : <em>{pl(Math.max(0, vis(x)), 'vista', 'vistas')}</em>}{r ? ' en ' + NOM[red] : en.length > 1 && mejor ? ', la mayoría en ' + NOM[mejor[0]] : ''}. {x.q}</span>
            <span>{r ? [m.l != null && mil(m.l) + ' me gusta', m.c != null && pl(m.c, 'comentario', 'comentarios'), m.s != null && pl(m.s, 'compartido', 'compartidos'), m.r != null && 'lo miran ' + Math.round(m.r) + ' s'].filter(Boolean).join(', ') : 'Salió en ' + juntas(en) + '.' + (fa.length && x.f !== 'largo' ? ' Le falta ' + juntas(fa) + '.' : '')}{m && m.k ? <> <a href={m.k} target="_blank" rel="noopener noreferrer">Verlo</a></> : null}</span>
            {!r && en.length ? <Mas t="Red por red"><Tabla et={'Cómo le fue a ' + x.n} H={['', 'Vistas', 'Me gusta', 'Comentarios', 'Compartidos']} L={REDES.filter(([k]) => x.r[k]).map(([k, t]) => { const y = x.r[k], z = (w) => (w == null ? 'sin dato' : mil(w)); return [y.k ? <a key="a" href={y.k} target="_blank" rel="noopener noreferrer">{t}</a> : t, z(y.v), z(y.l), z(y.c), z(y.s)]; })} /></Mas> : null}</div>
            {D.d.lanzar && x.f !== 'largo' && fa.length ? <Bt k="f" onClick={() => lanzar(x.v)}>Lanzarlo</Bt> : null}</li>;
        })}</ul> : <Nada>Ningún video en ese tiempo.</Nada>}{V.length > n ? <Bt k="f" onClick={() => setN(n + 10)}>Ver más ({mil(V.length - n)})</Bt> : null}</Caja> : null}
      {parte === 'que' ? <Caja t="¿Qué hago con eso?">{R.saber.length ? <ul className="sf-pbs">{R.saber.map((s, i) => <li key={i} className={cls(s.ok === 'si' && 'si')}><b>{s.t}</b><i>{s.ok === 'si' ? 'Seguro' : s.ok === 'pocos' ? 'Pista' : 'Falta'}</i><span>{s.x}</span></li>)}</ul> : <Nada>Todavía no hay suficientes videos para sacar algo en limpio.</Nada>}</Caja> : null}</>
  );
}

export default function Redes({ D, partes }) {
  usarCss('n-dash-numeros', css);
  const ve = !!D.d.redes, puede = !!D.d.lanzar, lan = puede && (!ve || ['lan', 'lanzar'].includes(partes[0])), [R, setR] = useState(null), [foco, setFoco] = useState(''), [vez, setVez] = useState(0), pt = ['vid', 'que'].includes(partes[0]) ? partes[0] : '';
  useEffect(() => { let v = true; if (ve && !lan) pide('dueno/redes').then((j) => { if (v) setR(j); }); return () => { v = false; }; }, [ve, lan, vez]);
  return (
    <div className="sf-an">{ve ? <Tab L={[['', 'Cómo van'], ['vid', 'Los videos'], ['que', 'Qué hago'], puede ? ['lan', 'Lanzar uno'] : null].filter(Boolean)} on={lan ? 'lan' : pt} va={(k) => { setFoco(''); D.va('redes' + (k ? '/' + k : '')); }} et="Qué parte de las redes" /> : null}
      {lan ? <Lanzar key={foco} D={D} foco={foco} /> : !R ? <Cargando t="Leyendo las redes" /> : !R.ok ? <Caja><Nada>{porque(R).replace('guardar', 'leer')}</Nada><Bt k="f" onClick={() => { setR(null); setVez(vez + 1); }}>Probar otra vez</Bt></Caja>
        : !R.t ? <Caja><Nada>Todavía no se leyó ninguna red. Se leen solas una vez al día.</Nada></Caja> : <Van D={D} R={R} parte={pt} lanzar={(v) => { setFoco(v); D.va('redes/lan'); }} />}</div>
  );
}
