// 🔎 LA EVIDENCIA, debajo de la decisión abierta (`evid()` del artifact): de dónde sale cada dato, la llave como la leyó el bot, y a
// dónde ir a ver el original. No dice «a favor» ni «en contra» salvo de lo que el bot da como razón de lo que sugiere.
import { useEffect, useState } from 'react';
import { haceQue, efectoDe, varian, ladosDe, nombresDe, pedirLlaves, rondasDePistas, sinB, hace, urlFoto, PED_VIA } from '../../dashboard.jsx';
import { Muestra } from '../../dash_crewcarta.jsx';
import { limpio, siglaDe } from '../../liga.js';
import { urlFondo } from '../../fondos.js';
import { usePerfiles } from '../../piezas.jsx';
import { Bt, Ini, cls, pl } from './dash_nucleo.jsx';
import { cortoDe, cuando, dice, elDia, may, pistas, punto } from './dash_decidir_util.js';
import { Lado, LadoLiga, ladosDe2 } from './dash_decidir_lado.jsx';
import { gentesDe, personaDe } from './dash_decidir_gente.js';

const abrir = (u) => window.open(u, '_blank', 'noopener');
/** La dirección de una imagen sin el `url("…")` del CSS */
export const srcDe = (cual, u) => { const s = cual === 'foto' ? urlFoto(u) : cual === 'fondo' ? urlFondo(u) : u; return (String(s || '').match(/^url\(["']?(.*?)["']?\)$/) || [0, s || ''])[1]; };
export const Lk = ({ u, children }) => <a className="sf-b f" href={u} target="_blank" rel="noopener noreferrer">{children}</a>;
const nomU = (u) => (/\/users\//.test(u) ? 'Ver su cuenta' : /youtu/.test(u) ? 'Ver el video' : 'Abrir');

/** Una llave de la página por su número: `undefined` cargando, `null` no está */
export function useLlave(n) {
  const [L, setL] = useState(n ? undefined : null);
  useEffect(() => {
    if (!n) { setL(null); return undefined; }
    let vivo = true;
    setL(undefined);
    pedirLlaves().then((t) => { if (vivo) setL((t && t[n]) || null); });
    return () => { vivo = false; };
  }, [n]);
  return L;
}

const RON = [[/final$/i, 5], [/semi/i, 4], [/cuarto/i, 3], [/octavo/i, 2]];
const pesa = (r) => (/semi/i.test(r) ? 4 : (RON.find(([re]) => re.test(r)) || [0, 1])[1]);
/** `cuadro()`: las rondas en columnas. `abre(lados)` → la clave de otra pregunta de esa misma batalla, y se toca */
function Cuadro({ rondas, marca, de, abreK, mira }) {
  const [todas, setTodas] = useState(false);
  const R = rondas.filter((r) => (r.b || []).length).sort((a, b) => pesa(a.r) - pesa(b.r)), toca = (b) => b[0].some((x) => marca.some((m) => m && sinB(x).includes(m)));
  // un cuadro grande se abre entero si se pide: primero, las tres rondas donde está lo que se pregunta
  let V = R;
  if (R.length > 3 && !todas) { const i = Math.max(0, R.findIndex((r) => r.b.some(toca))); const a = Math.min(i, R.length - 3); V = R.slice(a, a + 3); }
  const MAX = 8, sinG = R.some((r) => r.b.some((b) => !b[1])), hayG = R.some((r) => r.b.some((b) => b[1]));
  const corta = V.some((r) => r.b.length > MAX) || R.length > V.length;
  return (
    <>
      <div className={cls('sf-bk', V.length < 3 && 'n' + V.length)} role="group" aria-label={de}>{V.map((r) => {
        const bs = todas ? r.b : [...r.b.filter(toca), ...r.b.filter((b) => !toca(b))].slice(0, MAX);
        return (
          <div key={r.r}><small>{limpio(r.r)}</small>{bs.map((b, i) => {
            const k = !b[1] && abreK ? abreK(b[0]) : null;
            const L = b[0].map((x, j) => { const g = !!b[1] && sinB(x) === sinB(b[1]), q = marca.some((m) => m && sinB(x).includes(m)); return <span key={j} title={limpio(x)} className={cls(!x && 'va', q && 'q', g ? 'g' : b[1] ? 'p' : '')}>{!x ? 'Vacío' : k || !mira ? limpio(x) || x : <button type="button" className="dp-no" onClick={() => mira(x)}>{limpio(x) || x}</button>}{g ? <i className="ocu">, ganó</i> : null}</span>; });
            return k ? <button key={i} type="button" className="sg" onClick={k} aria-label={'Contestar ' + b[0].map(limpio).join(' o ')}>{L}</button> : <p key={i} className={cls(!b[1] && b[0].length > 1 && 'sg')}>{L}</p>;
          })}</div>
        );
      })}</div>
      <ul className="sf-lk">{hayG ? <li className="g">Ganó</li> : null}{marca.length ? <li className="q">{de === 'Lo que dice la llave' ? 'De la pregunta' : 'De esto'}</li> : null}{sinG ? <li className="s">Sin ganador</li> : null}</ul>
      {corta || todas ? <Bt k="tx" onClick={() => setTodas(!todas)}>{todas ? 'Ver menos' : 'Ver la llave entera'}</Bt> : null}
    </>
  );
}

const Pbs = ({ L }) => (L.length ? <ul className="sf-pbs">{L.map((x, i) => <li key={i} className={x.si ? 'si' : x.no ? 'no' : undefined}><b>{x.de}</b>{x.si ? <i>A favor</i> : x.no ? <i>Ojo</i> : null}<span>{x.t}{x.url ? <> <a href={x.url} target="_blank" rel="noopener noreferrer">{nomU(x.url)}</a></> : null}</span></li>)}</ul> : null);
const Hl = ({ L }) => (L.filter(Boolean).length ? <ol className="sf-hl">{L.filter(Boolean).map(([k, t]) => <li key={k}><b>{k}</b><span>{t}</span></li>)}</ol> : null);

/** Lo que hace cada respuesta, entero: aquí se lee antes de tocar */
function Hace({ p }) {
  const vs = varian(p);
  return <details className="dd-hace"><summary>Qué hace cada respuesta</summary><Hl L={(p.opciones || []).map((o) => [dice(o), may(efectoDe(p, o, vs) || haceQue(o) || cortoDe(p, o, vs) || 'Se anota tu respuesta.')])} /></details>;
}

function cuentas(ped) {
  const pr = ped.prueba || {}, v = pr.vieja, cta = ped.tipo === 'cuenta' || ped.tipo === 'hackeo', L = [];
  if (cta) {
    L.push({ de: 'La cuenta que pide', t: (pr.usuario ? '@' + pr.usuario : 'Sin nombre') + (pr.nombre ? ', se llama «' + pr.nombre + '»' : '') + (pr.creada ? '. Creada el ' + elDia(pr.creada) : '') + '. ' + (pr.en_dra === false ? 'No está en DRA.' : 'En DRA' + (pr.apodo_dra ? ' es «' + pr.apodo_dra + '»' : '') + (pr.miembro ? ', con el rol Miembro' : ', sin el rol Miembro') + (pr.en_dra_desde ? ', desde el ' + elDia(pr.en_dra_desde) : '') + '.') });
    L.push(!v ? { de: 'La cuenta vieja', t: 'Se revisa en la próxima vuelta.' } : v.sin_cuenta ? { de: 'La cuenta vieja', t: 'Ese perfil no tenía cuenta en la Lista.' }
      : { de: 'La cuenta vieja', no: !!v.en_dra, t: (v.usuario ? '@' + v.usuario : 'Sin nombre') + (v.creada ? ', creada el ' + elDia(v.creada) : '') + '. ' + (v.en_dra ? 'Sigue en DRA' + (v.apodo_dra ? ' como «' + v.apodo_dra + '»' : '') + (v.miembro ? ', con el rol Miembro' : '') + '. Pregúntale por ahí antes de decir que sí.' : v.en_dra === false ? 'Ya no está en DRA.' : 'No se pudo ver si sigue en DRA.') });
  }
  if (ped.tipo === 'colabora') L.push({ de: 'Qué trae', t: pr.que || 'No lo dijo.' }, { de: 'Por dónde contestarle', t: (PED_VIA[pr.via] || 'Mensaje directo') + (pr.con ? ': ' + pr.con : '') });
  if (ped.texto) L.push({ de: 'Lo que escribió', t: '«' + ped.texto + '»' });
  return L;
}

/** `v`: lo que da `vista()`. `T`: lo que comparte la lista (abrir otra pregunta, contestar lo sugerido, elegir) */
export function Evid({ v, D, T, refe }) {
  usePerfiles(); // cuando llegan, se reconoce también a quien está fuera de los 200 de la tabla
  const { x0: x } = v, esLl = v.t === 'quien' || v.t === 'persona' || v.t === 'evento' || v.t === 'reporte', n = esLl ? v.n : '', L = useLlave(n);
  const p = x.p, ps = x.mal ? x.ps : p ? T.hermanas(p) : [];
  const rondas = L && (L.rondas || []).length ? L.rondas : esLl && p ? rondasDePistas(ps.length ? ps : [p]) : [];
  const marca = p ? nombresDe(p) : x.r ? [x.r.batalla, x.r.evid && x.r.evid.sugerencia && x.r.evid.sugerencia.nombre].filter(Boolean).flatMap((s) => String(s).split(/\s+(?:vs|🆚)\s+/i)).map(sinB).filter(Boolean) : [];
  const lados = new Map(ps.map((h) => [ladosDe(h).join('|'), h])), abreK = p ? (b) => { const h = lados.get(b.map(sinB).filter(Boolean).sort().join('|')); return h && (x.mal || h.id !== p.id) ? () => T.abreP(h, x.mal ? p.sec : '') : null; } : null;
  const links = (L && L.links) || [], orig = links.length ? links[links.length - 1] : v.link, s = T.sug(v);
  // las batallas ya están en el cuadro: en la lista de al lado se repetían
  const sinRep = (l) => !rondas.length || !/^\s*[^:]{3,30}:\s*.+\svs\s.+$/i.test(l);
  const Ld = ladosDe2(v, D.liga), pis = p && !Ld ? pistas(String(p.pistas || '').split('\n').filter(sinRep).join('\n')) : Ld ? pistas(String(p.pistas || '').split('\n').filter((l) => !Ld.usadas.has(l.trim()) && !/^¿Será /.test(l.trim())).join('\n')) : v.pis;
  const her = x.r ? T.hermanos(x.r) : [], notas = ((D.d.casos || {})[T.kv(v.id)] || {}).notas || [];
  // 👤 cada persona del caso, a un toque: su perfil y su cuenta de Discord, sin salir de aquí
  const deLl = v.t === 'lote' ? v.cada.map((q) => q.nom) : p ? [...new Set(marca.length ? rondas.flatMap((r) => r.b.flatMap((b) => b[0])).filter((y) => y && marca.includes(sinB(y))) : [])] : x.r ? String(x.r.batalla || '').split(/\s+(?:vs|🆚)\s+/i) : [];
  const G = gentesDe(v, D.liga, Ld, deLl.length ? deLl : p && v.t !== 'evento' ? marca : []), ops = { con: G, sv: v.sv, ficha: T.ficha };
  const mira = (n) => { const g = G.find((y) => sinB(y.raw) === sinB(n)); if (g) { D.mira(g, ops); return; } const f = personaDe(D.liga, n); D.mira({ k: f ? f.k : '', n: limpio(n) || n, raw: n, id: '' }, { sv: v.sv, ficha: T.ficha }); };
  const tit = x.r && x.r.evid && x.r.evid.sugerencia ? ['El bot encontró algo', 'Mira si es así antes de aplicarlo.'] : s ? ['El bot sugiere: ' + s.t, v.pis.some((y) => y.si) ? 'Abajo está por qué.' : 'Mira la llave antes de aplicarlo.'] : [{ quien: 'Falta el ganador', persona: 'Falta saber quién es', evento: 'Falta tu respuesta', reporte: 'Lo dice una persona', imagen: 'Así la mandó', video: 'Lo reclama una persona', pedido: 'Lo pide una persona', freno: 'Su silencio, contado', grab: 'No hay grabación', lote: 'Son viejas' }[v.t], v.guia || { reporte: 'El bot todavía no encontró más datos.', imagen: 'Nadie la ve hasta que la apruebes.', video: 'Ábrelo y compáralo con su nombre.', pedido: 'Revisa los datos antes de contestar.', freno: 'Se sabe que subía las llaves, no que organizara.', lote: 'Las que elijas se contestan igual.' }[v.t] || ''];
  return (
    <section className="sf-ev" aria-label="La evidencia" ref={refe}><header><h3 className="gr">La evidencia</h3><p><b>{punto(tit[0])}</b> {tit[1]}</p></header>
      {G.length && !Ld ? <div className="dp-ge" role="group" aria-label="Ver su perfil y su Discord"><b>Míralos</b>{G.map((g) => <button key={g.id + g.k + g.n} type="button" onClick={() => D.mira(g, ops)}><Ini k={g.k} n={g.n} z={34} /><span>{g.n}</span></button>)}</div> : null}
      {Ld ? <Lado L={Ld} v={v} D={D} T={T} mira={(i) => D.mira(G.find((g) => g.raw === Ld.cols[i].raw && (!g.id || !Ld.cols[i].url || Ld.cols[i].url.endsWith(g.id))) || G[0], ops)} /> : null}{v.liga ? <LadoLiga L={v.liga} D={D} /> : <Pbs L={x.ped ? cuentas(x.ped) : pis} />}
      {n && L === undefined ? <p role="status">Trayendo la llave</p> : rondas.length ? <Cuadro rondas={rondas} marca={marca} de={L ? 'La llave como la leyó el bot' : 'Lo que dice la llave'} abreK={abreK} mira={D.mira ? mira : null} /> : n && !v.pis.length ? <p>Esa llave no está en la página todavía.</p> : null}
      {v.t === 'evento' && x.mal ? <Hl L={x.ps.slice(0, 12).map((h, i) => ['Batalla ' + (i + 1), ladosDe(h).length ? String(h.que).split('\n').find((l) => l.includes('🆚')).split('🆚').map((y) => limpio(y)).join(' o ') : limpio(h.que)])} /> : null}
      {v.t === 'imagen' ? (v.cual === 'carta' ? <div className="dd-muestra"><Muestra liga={D.liga} id={x.img.x.id} carta={x.img.x.carta} />{x.img.x.desc ? <p>{x.img.x.desc}</p> : null}</div>
        : <><figure className="sf-pv"><img src={srcDe(v.cual, v.src)} alt="" /><figcaption><b className="gr">{v.de}</b>{v.cual === 'fondo' ? 'Así queda arriba de su perfil' : v.cual === 'foto' ? 'Va en: ' + (x.img.f.cartas || []).join(', ') : 'Así queda en su crew'}</figcaption></figure>{v.cual === 'carta' ? null : <Hl L={[['El filtro', 'No estuvo seguro y te la pasó'], ['Si no va', 'Le llega a su campana con el motivo']]} />}</>) : null}
      {v.t === 'freno' ? <><Hl L={[['La última', elDia(x.x.ult) + ', hace ' + pl(x.x.lleva, 'día', 'días')], ['Antes', (x.x.t === 's' ? 'Entraba' : 'Subía') + ' una cada ' + pl(Math.max(1, x.x.ritmo), 'día', 'días')], ['Cuánto era', pl(x.x.peso, 'llave', 'llaves') + ' en los 60 días de antes' + (x.x.t === 'p' && x.x.de_sv > x.x.en_sv ? '. En ' + siglaDe(x.x.sv) + ', ' + x.x.en_sv + ' de ' + x.x.de_sv : '')],
        (x.x.otros || []).length ? ['También en', x.x.otros.map(siglaDe).join(', ')] : null, (x.x.paro || []).length ? ['Desde ahí', 'Tampoco entran llaves en ' + x.x.paro.map(siglaDe).join(', ')] : null, x.x.t === 's' && x.x.n ? ['Quién subía', limpio(x.x.n) + ', ' + x.x.en_sv + ' de ' + x.x.de_sv] : null, x.x.u ? ['Su cuenta', '@' + x.x.u] : null]} />
      <p className="sf-gl dd-msg">{x.x.msg}</p><p>El bot no le manda nada: le escribes tú. Sólo vuelve a salir si publica de nuevo y se frena otra vez.</p></> : null}
      {v.t === 'grab' ? <Hl L={[['Cuándo', cuando(x.x.h) + ' ET'], ['Dónde', siglaDe(x.x.sv)], ['Por qué', may(x.x.por)]]} /> : null}
      {v.t === 'lote' ? <ul className="sf-rs dd-pares">{v.cada.map((q) => { const on = !T.fuera.has(q.id); return <li key={q.id}><button type="button" className="sf-rg sf-mk" aria-pressed={on} onClick={() => T.saca(q.id)}><i className="mk" aria-hidden="true" /><span><b>{q.nom}</b>{q.ev}{q.sv ? ', ' + siglaDe(q.sv) : ''}</span><small>{on ? 'Va' : 'Queda'}</small></button></li>; })}</ul> : null}
      {p && !x.mal && v.t !== 'lote' && (p.opciones || []).length ? <Hace p={p} /> : null}
      {her.length ? <><h4>Otros reportes de lo mismo</h4><ul className="sf-fs">{her.map((h) => <li key={h.id}><div><b>{limpio(h.evid && h.evid.quien) || h.de || 'Alguien'}</b><span>{h.texto || 'No escribió nada'}</span></div><Bt k="f" onClick={() => T.abre('r' + h.id)}>Verlo</Bt></li>)}</ul></> : null}
      {notas.length ? <><h4>Notas del equipo</h4><ul className="sf-fs">{notas.map((y, i) => <li key={i}><div><b>{y.txt}</b><span>{y.por}, {hace(y.t)}</span></div></li>)}</ul></> : null}
      <div className="sf-pf">{s && v.t !== 'lote' ? <Bt k={cls('v', T.seg === v.id + ':sug' && 'm')} disabled={T.ocup} onClick={() => T.aplica(v, s)}>{'Aplicar lo sugerido: ' + s.t}</Bt> : null}
        {x.ped && x.ped.vid ? <Lk u={'https://youtu.be/' + x.ped.vid}>Ver el video</Lk> : null}{x.ped && /^https:/.test((x.ped.prueba || {}).url || '') ? <Lk u={x.ped.prueba.url}>Escucharla</Lk> : null}
        {v.t === 'imagen' && v.src ? <Lk u={srcDe(v.cual, v.src)}>Verla en grande</Lk> : null}{orig ? <Lk u={orig}>{v.t === 'video' ? 'Ver el video' : v.t === 'grab' ? 'Abrir el mensaje' : 'Abrir el original'}</Lk> : null}
        {n && L ? <Bt k="f" onClick={() => D.ir('llave/' + n)}>Ver la llave</Bt> : v.abre && !(v.abre.startsWith('r/') && G.length) ? <Bt k="f" onClick={() => D.ir(v.abre)}>{v.t === 'reporte' ? 'Abrirla en la página' : v.t === 'imagen' && x.img.x ? 'Ver la crew' : v.t === 'evento' ? 'Ver la liga' : 'Ver su perfil'}</Bt> : null}
        {T.fichaDe(v) ? <Bt k="f" onClick={() => T.ficha(T.fichaDe(v))}>Su ficha</Bt> : null}</div>
    </section>
  );
}
export { abrir };
