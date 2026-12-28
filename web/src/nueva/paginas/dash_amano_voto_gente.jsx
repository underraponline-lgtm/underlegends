// 🗳️ LO DEMÁS DE «VOTACIONES» (28/12/2026), con el dibujo de `votar()` del artifact: la votación que se abre para toda la gente («Mejor batalla
// del mes», bot/voto_gente.js), cargar rimas pegando una lista (`pegar()` de bot/voto_rimas.js) y los premios del mes (`/api/salon`, `mes_sacar`).
import { useEffect, useState } from 'react';
import { limpio, siglaDe } from '../../liga.js';
import { Barras, Bt, Caja, pl, useDosToques } from './dash_nucleo.jsx';
import { AMano0, copia, diaDicho, horaCorta } from './dash_gente_piezas.jsx';

const dicho = (t) => diaDicho(t) + ' a las ' + horaCorta(t);
const DIA = 864e5;
const link = () => location.origin + (window.urlLG ? window.urlLG('#/votar/gente') : '/#/votar/gente');

/** Crear una: la pregunta, de dos a ocho opciones y cuántos días */
function Crear({ D, tras, cerrar }) {
  const [t, setT] = useState('Mejor batalla del mes'), [ops, setOps] = useState(''), [dias, setDias] = useState(4), L = [...new Set(ops.split('\n').map((x) => x.trim()).filter(Boolean))];
  const falta = t.trim().length < 4 ? 'Escribe la pregunta' : L.length < 2 ? 'Escribe al menos dos opciones' : L.length > 8 ? 'Son ocho como mucho' : L.some((x) => x.length > 60) ? 'Hay una de más de 60 letras' : '';
  const abre = async () => { if (await D.guarda('votacion_gente', { id: 'vg:' + Date.now().toString(36), t: t.trim(), op: L, cierra: Date.now() + dias * DIA }, 'Abierta. Sale en la página en la próxima revisión.')) { tras(); if (cerrar) cerrar(); } };
  return (
    <><label className="sf-in2 dm-ar"><span>Qué se vota</span><input type="text" value={t} maxLength={80} onChange={(e) => setT(e.target.value)} /></label>
      <label className="sf-in2"><span>Las opciones, una por renglón</span><textarea className="sf-tx" rows={4} value={ops} placeholder={'Norte contra Vidrio\nTinta contra Papel'} onChange={(e) => setOps(e.target.value)} /></label>
      <div className="sf-bs"><label className="sf-inl"><span>Cierra</span><select value={dias} onChange={(e) => setDias(Number(e.target.value))}>{[[1, 'mañana'], [2, 'en 2 días'], [4, 'en 4 días'], [7, 'en una semana'], [14, 'en dos semanas']].map(([n, x]) => <option key={n} value={n}>{x}</option>)}</select></label>
        <Bt k="v" disabled={!!falta || !!D.ocup} onClick={abre}>{falta || 'Abrir la votación'}</Bt>{cerrar ? <Bt k="f" onClick={cerrar}>Cancelar</Bt> : null}</div></>
  );
}
export function Gente({ D, g, tras, crear, setCrear }) {
  const [cop, setCop] = useState(''), [seg, dos] = useDosToques();
  if (!g || crear) return <section className="sf-c w" id="dvge"><h3 className="gr">{g ? 'Crear otra votación' : 'Mejor batalla del mes'}</h3><p>{g ? 'Reemplaza a «' + g.t + '», que ' + (g.cerrada ? 'ya cerró' : 'sigue abierta') + '. Copia antes el resultado.' : 'No hay ninguna abierta. Vota toda la gente, una vez por cuenta.'}</p><Crear D={D} tras={tras} cerrar={g ? () => setCrear(false) : null} /></section>;
  const S = { id: g.id, t: g.t, op: g.op }, tot = g.votos.reduce((a, x) => a + x[1], 0), [a, b] = g.votos, empate = tot > 0 && b && a[1] === b[1];
  const cierra = async (c, t) => { if (await D.guarda('votacion_gente', { ...S, cierra: c }, t)) tras(); };
  return (
    <section className="sf-c w" id="dvge"><h3 className="gr">{g.t}</h3><p>{g.cerrada ? 'Cerrada. ' + (!tot ? 'No votó nadie.' : empate ? 'Quedó empatada.' : 'Ganó ' + a[0] + '.') : 'Vota la gente. Cierra ' + dicho(g.cierra) + '.'}</p>
      <Barras L={g.votos} />
      <div className="sf-bs">{g.cerrada ? null : <Bt k="n" onClick={() => copia(link()).then(setCop)}>{cop === 'si' ? 'Copiado' : 'Copiar el enlace'}</Bt>}
        {g.cerrada ? <Bt k="f" disabled={!!D.ocup} onClick={() => cierra(Date.now() + 2 * DIA, 'Abierta dos días más.')}>Volver a abrirla</Bt>
          : <Bt k={seg === 'c' ? 'f m' : 'f'} disabled={!!D.ocup} onClick={() => dos('c', () => cierra(Date.now(), 'Cerrada. Ya no entran más votos.'))}>{seg === 'c' ? '¿Seguro?' : 'Cerrarla ya'}</Bt>}</div>
      {cop === 'mano' ? <AMano0 t={link()} et="El enlace, para copiar a mano" /> : null}
      {g.textos.length ? <><h4>Lo que escribieron al votar</h4>{g.textos.map(([n, x], i) => <p key={i} className="sf-gl" title={limpio(n)}>{x}</p>)}</> : null}</section>
  );
}

/** Pegar la lista: primero se mira cómo se leyó y recién ahí se abre */
export function Pegar({ voto, hacer, ocup, children }) {
  const [t, setT] = useState(''), [p, setP] = useState(null), [msg, setMsg] = useState(''), [nom, setNom] = useState('');
  const lee = async () => { setMsg(''); try { setP(await voto({ op: 'pegar', texto: t })); } catch (e) { setMsg(e.message); } };
  const abre = async () => { await hacer({ op: 'pegar', texto: t, guardar: true, dias: 3, nombre: nom.trim() }, 'Abierta por 3 días. Copia el enlace y pásaselo al equipo.'); setT(''); setP(null); setNom(''); };
  return (
    <><p>Pega la lista, una por renglón. Antes de guardar ves cómo se leyeron.</p>
      <textarea className="sf-tx" rows={4} value={t} placeholder="Norte: la rima, minuto 4:12" aria-label="Las rimas, una por renglón" onChange={(e) => { setT(e.target.value); setP(null); }} />
      {p ? <><h4>Así se leyeron: {pl(p.rimas.length, 'rima', 'rimas')}</h4><ol className="sf-hl dv-le">{p.rimas.map((x, i) => <li key={i}><b>{i + 1}</b><span>{x.quien}: {x.letra}{x.min ? '. Minuto ' + x.min : ''}</span></li>)}</ol>
        {p.sobra.length ? <p>Esto no se entendió: {p.sobra.map((x) => '«' + x + '»').join(', ')}</p> : null}
        <label className="sf-in2"><span>Cómo se llama</span><input type="text" value={nom} maxLength={90} placeholder="Las rimas de enero" onChange={(e) => setNom(e.target.value)} /></label></> : null}
      <div className="sf-bs">{p ? <Bt k="v" disabled={ocup || p.rimas.length < 2} onClick={abre}>{p.rimas.length < 2 ? 'Hacen falta dos' : 'Abrir 3 días'}</Bt> : null}<Bt k="w" disabled={ocup || !t.trim()} onClick={lee}>Ver cómo se leen</Bt>{children}</div>
      <p className="sf-es" aria-live="polite">{msg || (p ? '' : 'Todavía no cargas ninguna.')}</p></>
  );
}

/** Los premios del mes: qué sale y cuándo, y sacar a un nominado antes de que abra la votación */
export function Premios({ D, alCrear }) {
  const [S, setS] = useState(null), [ab, setAb] = useState('');
  useEffect(() => { fetch('/api/salon', { headers: { accept: 'application/json' } }).then((r) => (r.ok ? r.json() : null)).then((x) => setS(x || {})).catch(() => setS({})); }, []);
  const A = S && S.abierto, v = S && S.vivo, ya = A && ((D.aj.mes_sacar || {}).mes === A.mes ? D.aj.mes_sacar.quitar || [] : []);
  const toca = (k) => { const q = ya.includes(k) ? ya.filter((x) => x !== k) : ya.concat([k]); D.guarda('mes_sacar', q.length ? { mes: A.mes, quitar: q } : null, ya.includes(k) ? 'Vuelve a estar nominado.' : 'Sacado. En la próxima revisión entra el que sigue.'); };
  // quién ya ganó esa misma categoría en ese servidor: el descanso de quien repite lo decide la directiva
  const gano = (sv, c, op) => (S.hist || []).filter((h) => { const x = sv ? ((h.sv || {})[sv] || {}).cats : h.cats; return x && x[c] && x[c].gana === op; }).map((h) => h.nombre || h.mes);
  // cada categoría con sus nominados: los de la Liga y los de cada servidor
  const cats = !S ? [] : A ? [...(S.cats || []).map(([c, n]) => [c, n, [['', ((A.cats || {})[c] || {}).nom || []]]]), ...(S.cats_sv || []).map(([c, n]) => ['sv' + c, n, Object.keys(A.sv || {}).sort().map((sv) => [sv, (((A.sv[sv] || {}).cats || {})[c] || {}).nom || []])])]
    .filter(([, , g]) => g.some((x) => x[1].length)) : (S.cats_sv || []).map(([c, n, por]) => [c, n, null, por]);
  return (
    <Caja t="Premios del mes">
      {!S ? <p role="status">Cargando</p> : <p>{A ? (A.votando ? 'Se votan los de ' + A.nombre + ' hasta ' + dicho(Date.parse(A.cierra)) + ': los nominados ya no se cambian.' : 'Son los de ' + A.nombre + '. Puedes sacar a un nominado hasta ' + dicho(Date.parse(A.abre)) + '.')
        : v ? 'Los de ' + v.nombre + ' salen ' + diaDicho(Date.parse(v.vota)) + ' a las 11 AM. Puedes sacar a un nominado hasta las 6 PM de ese día.' : 'Todavía no hay.'}</p>}
      <ul className="sf-fs">{cats.map(([c, n, g, por]) => {
        const k0 = c.startsWith('sv') ? c.slice(2) : c;
        return (
          <li key={c} className={ab === c ? 'dv-ab2' : undefined}><div><b>{n}</b><span>{g ? (g.length === 1 && !g[0][0] ? g[0][1].slice(0, 3).map((x) => limpio(x.n)).join(', ') : 'En ' + pl(g.filter((x) => x[1].length).length, 'servidor', 'servidores')) : 'Sale de ' + por}</span></div>
            {g ? <Bt k="f" aria-expanded={ab === c} onClick={() => setAb(ab === c ? '' : c)}>{ab === c ? 'Cerrar' : 'Ver nominados'}</Bt> : null}
            {g && ab === c ? <div className="dv-nom">{g.filter((x) => x[1].length).map(([sv, xs]) => { const pre = (sv ? sv + '/' : '') + k0 + ':', fuera = ya.filter((y) => y.startsWith(pre)).map((y) => y.slice(pre.length)); return (
              <div key={sv || 'l'}>{sv ? <h4>{siglaDe(sv)}</h4> : null}<ul>{xs.filter((x) => !fuera.includes(x.op)).map((x) => { const r = gano(sv, k0, x.op); return <li key={x.op}><span>{limpio(x.n)}{r.length ? <em>Ya ganó en {r.join(', ')}</em> : null}</span>{A.votando ? null : <Bt k="f" disabled={!!D.ocup} aria-label={'Sacar a ' + limpio(x.n)} onClick={() => toca(pre + x.op)}>Sacar</Bt>}</li>; })}
                {fuera.map((op) => <li key={'f' + op} className="no"><span>{limpio(op)}</span>{A.votando ? null : <Bt k="f" disabled={!!D.ocup} onClick={() => toca(pre + op)}>Volver a poner</Bt>}</li>)}</ul></div>); })}</div> : null}</li>
        );
      })}</ul>
      <div className="sf-bs"><Bt k="f" onClick={() => D.va('amano/dar/mes')}>Sumar un ganador a mano</Bt><Bt k="f" onClick={alCrear}>Crear otra votación</Bt></div>
    </Caja>
  );
}
