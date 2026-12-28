// 🎛️ AJUSTES, LLAVES (`llavesC()` y `EXTRA.ll` del artifact): qué llaves cuentan, cómo entraron las de la semana, las que cambiaron después de
// sumar, el fondo del VS de cada servidor y los fondos que ya se ven en los perfiles.
import { useEffect, useState } from 'react';
import { hace, useSaludLl } from '../../dashboard.jsx';
import { SIN_TITULO_RE, limpio, siglaDe } from '../../liga.js';
import { usePerfiles } from '../../piezas.jsx';
import { Nada, corto, juntas, may, normN, svsVivo } from './dash_ajustes_nucleo.jsx';
import { Barras, Bt, Caja, Cargando, Lo, Sel, cls, mil, pide, pl, porque, useDosToques } from './dash_nucleo.jsx';

let todas = null;
function useLlaves() {
  const [x, setX] = useState(todas), [v, setV] = useState(0);
  useEffect(() => {
    if (todas) return undefined;
    let vivo = true;
    // lo que falla no se guarda: al reintentar se vuelve a pedir
    fetch('/api/llaves').then((r) => (r.ok ? r.json() : null)).catch(() => null).then((j) => { const ok = !!j && typeof j === 'object' && !j.error; if (ok) todas = j; if (vivo) setX(ok ? j : false); });
    return () => { vivo = false; };
  }, [v]);
  return [x, () => { setX(null); setV((n) => n + 1); }];
}
const claveLl = (e) => [e.nombre, e.sv, e.fecha].join(' · '), titulo = (n) => (SIN_TITULO_RE.test(String(n || '').trim()) ? 'Sin título' : limpio(n));
const POR = [['practica', 'Era de práctica'], ['pocos', 'Pocos raperos'], ['doble', 'Salió dos veces'], ['otro', 'Otro motivo']];

export function LlavesCuentan({ D }) {
  const L = D.d.llaves_cuenta, [X, otra] = useLlaves(), [q, setQ] = useState(''), [por, setPor] = useState('practica'), [txt, setTxt] = useState(''), [sv, setSv] = useState(''), [mas, setMas] = useState(6), [seg, dos] = useDosToques(), [oc, setOc] = useState(false), T = 'Qué llaves cuentan';
  if (!L) return <Caja t={T}><p>La lista de lo que no cuenta todavía no llegó. Prueba en un rato.</p></Caja>;
  if (X === false) return <Caja t={T}><p>No pude traer las llaves de la temporada.</p><div className="sf-bs"><Bt k="f" onClick={otra}>Probar de nuevo</Bt></div></Caja>;
  if (!X) return <Caja t={T}><Cargando t="Buscando las llaves" /></Caja>;
  const no = new Set(L.no_cuentan || []), ped = L.pedidos || {}, qn = normN(q), nq = q.trim().replace('#', ''), xs = Object.values(X).filter((e) => e && e.nombre && e.sv && e.fecha && !e.ns).sort((a, b) => String(b.dia || '').localeCompare(String(a.dia || '')) || (b.n || 0) - (a.n || 0)), svs = [...new Set(xs.map((e) => e.sv))].sort();
  const vis = xs.filter((e) => (!sv || e.sv === sv) && (!qn || normN(e.nombre).includes(qn) || String(e.n) === nq)), hay = new Set(xs.map(claveLl)), sueltas = [...no].filter((c) => !hay.has(c) && (!sv || c.split(' · ')[1] === sv) && (!qn || normN(c.split(' · ')[0]).includes(qn)));
  const est = (c) => (ped[c] ? (ped[c].cuenta ? 'vuelve' : 'sale') : no.has(c) ? 'no' : 'si');
  const toca = async (c, e, cuenta) => {
    setOc(true);
    const j = await pide('dueno/llave-cuenta', { clave: c, n: e && e.n ? String(e.n) : '', cuenta, motivo: cuenta ? '' : por === 'otro' ? txt.trim() : POR.find((x) => x[0] === por)[1] });
    setOc(false);
    if (j.ok && j.llaves_cuenta) D.cambiarD({ llaves_cuenta: j.llaves_cuenta });
    D.di(j.ok ? { t: cuenta ? 'Vuelve a contar desde la próxima revisión.' : 'Ya no cuenta desde la próxima revisión.' } : { mal: true, t: porque(j) });
  };
  const fila = (c, e) => {
    const st = est(c), fuera = st === 'no' || st === 'sale', mot = ped[c] && ped[c].motivo;
    return <li key={c}><Lo sv={e ? e.sv : c.split(' · ')[1]} z={40} /><div><b>{titulo(e ? e.nombre : c.split(' · ')[0])}</b><span>{fuera ? <><em className="fu">No cuenta</em>{mot ? '. ' + mot : ''}{st === 'sale' ? '. Sale en la próxima revisión' : ''}. </> : null}{st === 'vuelve' ? 'Vuelve en la próxima revisión. ' : ''}{e ? may(e.dia ? corto(e.dia) : e.fecha) + (e.participantes ? ', ' + pl(e.participantes, 'rapero', 'raperos') : '') + (e.n ? '. Número ' + e.n : '') : c.split(' · ')[2]}</span></div>
      <Bt k={cls('f', seg === c && 'm')} disabled={oc} onClick={() => dos(c, () => toca(c, e, fuera))}>{seg === c ? '¿Seguro?' : fuera ? 'Devolverla' : 'Sacarla'}</Bt></li>;
  };
  const n = Object.keys(ped).length;
  return (
    <Caja t={T}><p>Busca una y sácala del ranking, o devuélvela. Vale desde la próxima revisión.{no.size ? ' Hoy no ' + (no.size === 1 ? 'cuenta una' : 'cuentan ' + mil(no.size)) + '.' : ''}{n ? ' ' + pl(n, 'cambio espera', 'cambios esperan') + ' esa revisión.' : ''}</p>
      <div className="sf-fo tres"><input type="search" value={q} placeholder="Nombre de la llave" aria-label="Nombre o número de la llave" onChange={(e) => { setQ(e.target.value); setMas(6); }} /><select value={sv} aria-label="De qué servidor" onChange={(e) => setSv(e.target.value)}><option value="">Todos los servidores</option>{svs.map((s) => <option key={s} value={s}>{siglaDe(s)}</option>)}</select><select value={por} aria-label="Por qué se saca" onChange={(e) => setPor(e.target.value)}>{POR.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></div>
      {por === 'otro' ? <label className="sf-in2"><span>Por qué se saca, si quieres decirlo</span><input value={txt} maxLength={160} onChange={(e) => setTxt(e.target.value)} /></label> : null}
      {vis.length || sueltas.length ? <ul className={cls('sf-fs', mas > 6 && 'aj-l')}>{sueltas.map((c) => fila(c, null))}{vis.slice(0, mas).map((e) => fila(claveLl(e), e))}</ul> : <Nada>{xs.length ? 'Ninguna con ese nombre.' : 'Todavía no hay llaves esta temporada.'}</Nada>}
      {vis.length > mas ? <div className="sf-bs"><Bt k="f" onClick={() => setMas(mas + 34)}>Ver más</Bt></div> : null}</Caja>
  );
}

const lados = (x) => (Array.isArray(x) ? x.map((y) => limpio(Array.isArray(y) ? y.join(' y ') : y)).join(' contra ') : limpio(String(x || '')));
export function Entraron({ D }) {
  const r = useSaludLl(true), [ver, setVer] = useState('');
  const T1 = 'Cómo entraron esta semana', T2 = 'Cambiaron después de sumar';
  if (r === null) return <div className="sf-g2"><Caja t={T1}><Cargando /></Caja><Caja t={T2}><Cargando /></Caja></div>;
  const { s, c } = r || {}, W = (s && s.semanas) || [], w = W[W.length - 1] && !W[W.length - 1].eventos && W.length > 1 ? W[W.length - 2] : W[W.length - 1], C = w && [['Solas, sin dudas', w.solo || 0], ['Con una regla', w.reglas || 0], ['Contestó el organizador', w.org || 0], ['Las viste tú', w.persona || 0], ['Con algo abierto', w.abierta || 0]].filter((x, i) => !i || x[1]);
  const E = Object.entries((c && c.eventos) || {}).sort((a, b) => Number(b[0]) - Number(a[0]));
  return (
    <div className="sf-g2"><Caja t={T1}>{!w ? <p>No pude leer cómo entraron. Prueba en un rato.</p> : w.eventos ? <><Barras L={C} /><p>{pl(w.eventos, 'llave', 'llaves')} desde el {corto(w.desde)}.{w.sin_campeon ? ' ' + pl(w.sin_campeon, 'sigue', 'siguen') + ' sin campeón.' : ''}{w.no_cuenta ? ' ' + pl(w.no_cuenta, 'no cuenta', 'no cuentan') + '.' : ''}</p></> : <p>Todavía no entró ninguna esta semana.</p>}
      <div className="sf-bs">{D.hay.decidir ? <Bt k="w" onClick={() => D.va('decidir')}>Ver las dudas</Bt> : null}{D.hay.sistema ? <Bt k="f" onClick={() => D.va('sistema')}>Ver la salud</Bt> : null}</div></Caja>
      <Caja t={T2}><p>Se vuelven a pagar solas y quedan anotadas aquí.</p>{!c ? <p>No pude leer los cambios. Prueba en un rato.</p> : E.length ? <ul className="sf-fs">{E.slice(0, 5).map(([n, e]) => { const u = (e.cambios || [])[e.cambios.length - 1] || {}, bs = u.bat || [], g = u.gana || [], p = u.pierde || []; return [
        <li key={n}><Lo sv={e.sv} z={40} /><div><b>{titulo(e.nombre)}</b><span>{e.pend ? 'Se está volviendo a pagar' : bs.length ? 'Cambió ' + pl(bs.length, 'batalla', 'batallas') : g.length || p.length ? 'Cambiaron los puntos de ' + pl(g.length + p.length, 'persona', 'personas') : 'Cambió su mensaje'}{u.t ? ', ' + hace(u.t) : ''}</span></div><Bt k="f" aria-expanded={ver === n} onClick={() => setVer(ver === n ? '' : n)}>{ver === n ? 'Cerrar' : 'Ver qué cambió'}</Bt></li>,
        ver === n ? <li key={n + 'v'} className="aj-ab"><div>{(e.cambios || []).slice().reverse().map((x, i) => <span key={i}>{x.t ? may(hace(x.t)) + ': ' : ''}{[(x.bat || []).map((b) => lados(b[1]) + (b[0] ? ' (' + b[0] + ')' : '') + ', de ' + (lados(b[2]) || 'nadie') + ' a ' + (lados(b[3]) || 'nadie')).join('; '), (x.gana || []).length ? 'Suben ' + juntas(x.gana.map(([k, v]) => limpio(k) + ' (+' + mil(v) + ')')) : '', (x.pierde || []).length ? 'Bajan ' + juntas(x.pierde.map(([k, v]) => limpio(k) + ' (−' + mil(Math.abs(v)) + ')')) : '', x.otro_mensaje ? 'La llave salió en otro mensaje' : ''].filter(Boolean).join('. ') || 'Sin cambio de puntos'}.</span>)}{e.link ? <a href={e.link} target="_blank" rel="noopener noreferrer">Ver su mensaje</a> : null}</div></li> : null]; })}</ul> : <Nada>Ninguna en estos días.</Nada>}</Caja></div>
  );
}

/** La foto pasa a JPG de hasta 2.400 px de ancho: el servidor recibe hasta 1,5 MB */
const achicar = (file, ancho = 2400) => new Promise((ok, mal) => {
  const u = URL.createObjectURL(file), im = new Image();
  im.onerror = () => { URL.revokeObjectURL(u); mal(new Error('no es una imagen')); };
  im.onload = () => {
    const f = Math.min(1, ancho / im.width), c = document.createElement('canvas'); c.width = Math.round(im.width * f); c.height = Math.round(im.height * f);
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
    let b = ''; for (const q of [0.92, 0.86, 0.78, 0.7]) { b = c.toDataURL('image/jpeg', q).split(',')[1]; if (b.length < 1500000) break; }
    ok(b);
  };
  im.src = u;
});
export function FondosVs({ D }) {
  const V = D.d.vs_fondos || {}, svs = [...new Set([...svsVivo(D), ...Object.keys(V)])], [oc, setOc] = useState(''), [seg, dos] = useDosToques();
  if (!svs.length) return <p>Todavía no sé de ningún servidor con el bot en vivo.</p>;
  const manda = async (sv, x, listo) => { const j = await pide('dueno/vs-fondo', Object.assign({ sv }, x)); setOc(''); if (j.ok && j.vs_fondos) D.cambiarD({ vs_fondos: j.vs_fondos }); D.di(j.ok ? { t: listo } : { mal: true, t: porque(j) }); };
  const sube = async (sv, file) => { if (!file) return; setOc(sv); let img = ''; try { img = await achicar(file); } catch (e) { setOc(''); D.di({ mal: true, t: 'Eso no es una imagen que pueda leer. Prueba con JPG, PNG o WebP.' }); return; } await manda(sv, { img }, 'El fondo de ' + siglaDe(sv) + ' va desde el próximo VS.'); };
  return <><p>Va detrás de los dos raperos en la imagen del VS. Mejor ancha, de 1.200 por 675 o más.</p><ul className="sf-fs">{svs.map((sv) => { const x = V[sv]; return <li key={sv}>{x ? <img className="aj-vs" src={x.url} alt={'El fondo de ' + siglaDe(sv)} loading="lazy" /> : <Lo sv={sv} z={40} />}<div><b>{siglaDe(sv)}</b><span>{x ? 'Subido ' + hace(x.t) + (x.por ? ' por ' + x.por : '') : 'El de siempre'}</span></div>
    {x ? <Bt k={cls('f', seg === sv && 'm')} disabled={!!oc} onClick={() => dos(sv, () => { setOc(sv); manda(sv, { borrar: true }, siglaDe(sv) + ' vuelve a su fondo de siempre.'); })}>{seg === sv ? '¿Seguro?' : 'Volver al de siempre'}</Bt> : null}
    <label className="sf-b f aj-sube">{oc === sv ? 'Subiendo' : x ? 'Cambiarlo' : 'Subir uno'}<input type="file" className="ocu" accept="image/jpeg,image/png,image/webp" aria-label={'Subir el fondo de ' + siglaDe(sv)} disabled={!!oc} onChange={(e) => { sube(sv, e.target.files && e.target.files[0]); e.target.value = ''; }} /></label></li>; })}</ul></>;
}

const MOTIVOS = ['No es apropiada para la Liga', 'Es de otra persona', 'Tiene datos personales', 'No se ve bien'];
export function FondosGente({ D }) {
  usePerfiles();
  const xs = D.d.fondos_vistos || [], [mot, setMot] = useState(MOTIVOS[0]), [seg, dos] = useDosToques(), [oc, setOc] = useState(false), nom = (f) => (f.k ? D.liga.nombreDe(f.k) : 'Alguien sin perfil');
  if (!xs.length) return <p>Nadie tiene un fondo puesto todavía.</p>;
  const quita = async (f) => { setOc(true); const j = await pide('dueno/fondo', { quien: f.quien, si: false, motivo: mot }); setOc(false); if (j.ok) D.cambiarD({ fondos_vistos: xs.filter((x) => x.quien !== f.quien) }); D.di(j.ok ? { t: 'Quitado. A ' + (f.k ? nom(f) : 'esa persona') + ' le llega el aviso a su campana.' } : { mal: true, t: porque(j) }); };
  return <><p>Ya se ven en su perfil. A quien le quites el suyo le llega el motivo.</p><ul className="sf-aj"><li><div><b>El motivo</b><span>Lo que va a leer</span></div><Sel t="El motivo" v={mot} op={MOTIVOS.map((m) => [m, m])} pon={setMot} /></li></ul>
    <ul className="sf-fs aj-l">{xs.map((f) => <li key={f.quien}><a href={f.url} target="_blank" rel="noopener noreferrer" aria-label={'Ver el fondo de ' + nom(f)}><img className="aj-vs" src={f.url} alt="" loading="lazy" /></a><div><b>{f.k ? <a href={'#/r/' + f.k}>{nom(f)}</a> : nom(f)}</b><span>{may(hace(f.t))}</span></div><Bt k={cls('f', seg === f.quien && 'm')} disabled={oc} onClick={() => dos(f.quien, () => quita(f))}>{seg === f.quien ? '¿Seguro?' : 'Quitar'}</Bt></li>)}</ul></>;
}
