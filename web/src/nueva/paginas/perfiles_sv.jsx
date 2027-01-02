// 🏟️ LA PÁGINA DE UN SERVIDOR (`#/sv/<SIGLA>`), la de la maqueta pieza por pieza (`vSv()` de perfiles.html). Los datos son los
// de siempre: `liga.svs`, `/api/perfiles` (por `useSvDatos()` de servidor_bandas.jsx), el muro, los MES AWARDS y «seguir
// servidor». El CSS es `entidad_maq.css`, que lo escribe el generador; lo nuestro va en `entidad.css`.
// ⚠️ Sin dato no hay pieza: cada sección se apaga sola si no tiene con qué.
import { useEffect, useRef, useState } from 'react';
import { usarCss } from '../../css.js';
import maq from './entidad_maq.css?inline';
import css from './entidad.css?inline';
import { Boton, Tarjeta, Vacio } from '../piezas.jsx';
import { MESES, diaISO, ksDe, limpio, mult, num, quienMira, siglaDe, utc } from '../../liga.js';
import { aDiscord, accion, https, nombrePais, usePerfiles } from '../../piezas.jsx';
import { useSvDatos } from '../../servidor_bandas.jsx';
import { seguirSv, useSvsSigo } from '../../svs_sigo.js';
import { nomTexto, useSalon } from '../../mesawards.jsx';
import { nominadoDe } from '../../mesvoto.jsx';
import { miReaccion, useAplausos } from '../../aplausos.js';
import { autorDe, delHilo, useComentarios } from '../../comentarios.jsx';
import { vigilar } from '../../ancha.js';
import { TEMAS } from '../ajustes_nueva.js';
import { dicho } from './perfiles_abajo.jsx';
import { aTarjeta, corto } from './perfiles_util.jsx';
import { elDia } from './ligas_util.jsx';
import { Ban, Compartir, Fila, Filtro, Ico, Nomb, Paginas, Persona, Sigue, bajar } from './entidad_util.jsx';
import { AltoFijo, enPaginas, lasLargas } from '../alto.jsx';
import { Dice } from '../pide_entrar.jsx';

const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const DIA = ['un lunes', 'un martes', 'un miércoles', 'un jueves', 'un viernes', 'un sábado', 'un domingo'];
const DE = ['de madrugada', 'de mañana', 'al mediodía', 'de tarde', 'de noche'];
const FRANJAS = ['12 a 6 AM', '6 AM a 12 PM', '12 a 4 PM', '4 a 8 PM', '8 PM a 12 AM'];
const ENTRE = ['las 12 y las 6 AM', 'las 6 AM y las 12 PM', 'las 12 y las 4 PM', 'las 4 y las 8 PM', 'las 8 PM y las 12 AM'];
const NUMS = ['cero', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce'];
// con menos debutantes que esto, «cuántos vuelven» no dice nada (4 personas dan 0 % o 25 %)
const MIN_NUEVOS = 10;
const coma = (x) => String(Math.round(x * 10) / 10).replace('.', ',');
const masComun = (m) => [...m.entries()].sort((a, b) => b[1] - a[1]);
const pl = (n, a, b) => num(n) + ' ' + (n === 1 ? a : b);
const yLos = (xs) => (xs.length > 1 ? xs.slice(0, -1).join(', ') + ' y ' + xs[xs.length - 1] : xs[0] || '');
const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');
const partes = (iso) => { const d = new Date(iso); return isNaN(d) ? null : diaISO(d).split('-').map(Number); };
const fch = (iso) => { const p = partes(iso); return p ? p[2] + ' de ' + MESES[p[1] - 1] : ''; };
const m3 = (m) => MESES[m - 1].slice(0, 3);
const fc2 = (iso) => { const p = partes(iso); return p ? p[2] + ' ' + m3(p[1]) : ''; };
const mesDe = (iso) => { const p = partes(iso); return p ? p[0] + '-' + String(p[1]).padStart(2, '0') : ''; };
const antTxt = (h) => (h < 0.25 ? 'Al empezar' : h < 1.5 ? Math.max(10, Math.round((h * 60) / 5) * 5) + ' minutos antes' : h < 36 ? Math.round(h) + ' horas antes' : Math.round(h / 24) + ' días antes');
/** El nombre de un canal sin adornos de adelante («✦ 🏟—inscripciones» queda «inscripciones») */
const canal = (n) => { const t = String(n || ''); return t.replace(/^[^\p{L}\p{N}]+/u, '') || t; };
const nomEv = (n) => { const t = limpio(n || ''); return !t || /^\(?\s*sin\s+t[ií]tulo\s*\)?/i.test(t) ? 'Evento sin nombre' : corto(t); };
const mod1 = (t) => String(t).replace(/^1\s*v(s|\.)?\s*1$/i, 'Uno contra uno').replace(/^2\s*v(s|\.)?\s*2$/i, 'Duplas').replace(/^3\s*v(s|\.)?\s*3$/i, 'Tríos');
const eLas = (xs) => (xs.length > 1 ? xs[0] + (/^h?i(?![aeou])/i.test(xs[1]) ? ' e ' : ' y ') + xs[1].charAt(0).toLowerCase() + xs[1].slice(1) : xs[0]);
const REDES_N = { instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', twitch: 'Twitch', x: 'X', twitter: 'X', kick: 'Kick', facebook: 'Facebook', threads: 'Threads' };
const RED_I = { instagram: 'ig', tiktok: 'tiktok', youtube: 'youtube' };
const escena = (liga, sv) => { const r = liga.d.r2; return r ? r + '/web/' + ((TEMAS[sv] || [])[2] || 'ia-callejon') + '.webp' : '/escenas/' + String(sv).toLowerCase() + '.webp'; };
const fondo = (liga, sv) => ({ '--f': 'url("' + escena(liga, sv) + '")' });
const Logo = ({ liga, sv, c = '' }) => <img className={'px-lo ' + c} src={liga.logo(sv, !!c)} alt="" loading="lazy" width="256" height="256" />;

export function Avisame({ sv, c }) {
  const dc = quienMira().dc;
  const svs = useSvsSigo(dc);
  const [nota, setNota] = useState('');
  const si = (svs || []).includes(sv);
  const alternar = async () => {
    if (!dc) { accion.entrar(); return; }
    const e = await seguirSv(sv, !si);
    setNota(e === 'sin_sesion' || e === 'discord' ? 'Entra con tu cuenta para que te avisemos.' : e === 'muchos' ? 'Ya sigues a 30 servidores.' : e ? 'No se pudo. Prueba de nuevo.' : '');
  };
  return <><Sigue si={si} a="Avísame" b="Te avisamos" c={c} onClick={alternar} />{nota ? <small className="px-nota" role="status"><Dice t={nota} /></small> : null}</>;
}
/** La franja de siempre: «Uno de cada tres empieza entre las 8 PM y las 12 AM» */
function franja(D) {
  if (!D || D.evs.length < 10) return '';
  const f = [0, 0, 0, 0, 0];
  Object.entries(D.cal).forEach(([k, n]) => { const i = Number(k.split(':')[1]); if (f[i] != null) f[i] += n; });
  const mx = Math.max(...f), p = mx / D.evs.length;
  const t = p >= .85 ? 'Casi todos empiezan' : p >= .6 ? 'Dos de cada tres empiezan' : p >= .45 ? 'La mitad empieza' : p >= .29 ? 'Uno de cada tres empieza' : p >= .22 ? 'Uno de cada cuatro empieza' : '';
  return t ? ' ' + t + ' entre ' + ENTRE[f.indexOf(mx)] + '.' : '';
}
function EstaSemana({ liga, sv, s, D, ir }) {
  const mm = liga.pre ? {} : liga.d.mult || {}, x = (mm.sv || {})[sv];
  const par = ((mm.guerra || {}).pares || []).find((p) => p.includes(sv)), riv = par ? (par[0] === sv ? par[1] : par[0]) : '';
  const meta = (mm.metas || {})[sv], va = (mm.meta_va || {})[sv] || 0;
  const g = liga.doradoVigente(), vivo = liga.vivo().find((e) => e.sv === sv), e = vivo || liga.luego().find((y) => y.sv === sv);
  const d = e ? aDiscord(liga, e, !!vivo) : null, S = siglaDe(sv);
  const dentro = (c) => <><Logo liga={liga} sv={c} /><b className="gr">{siglaDe(c)}</b>{(mm.sv || {})[c] ? <span>{mult(mm.sv[c])}</span> : null}</>;
  return (
    <div className="px-sw">
      <h2>Esta semana</h2>
      {riv && liga.svs[riv] ? (
        <><div className="px-gu"><div style={fondo(liga, sv)}>{dentro(sv)}</div><i className="gr">vs</i><div style={fondo(liga, riv)}>{dentro(riv)}<button type="button" className="px-tapa" aria-label={'Ver ' + siglaDe(riv)} onClick={() => ir('sv/' + encodeURIComponent(siglaDe(riv)))} /></div></div>
          <p>Gana el que más puntos hace por rapero, y a sus eventos les sube el valor.{x ? ' Hoy, 100 puntos en ' + S + ' valen ' + num(100 * x) + '.' : ''}</p></>
      ) : x ? <p>Hoy, 100 puntos en {S} valen {num(100 * x)}.</p> : null}
      {meta ? (
        <><h3>{va >= meta ? 'Meta cumplida: la otra semana vale más' : 'Si llegan a ' + num(meta) + ' raperos, la otra semana vale más'}</h3>
          <p className="px-mt"><b className="gr">{num(va)}</b><i style={{ '--w': Math.min(100, Math.round((100 * va) / meta)) + '%' }} /><b className="gr">{num(meta)}</b></p></>
      ) : null}
      {g && g.sv === sv ? <><h3>El evento dorado</h3><p>{nomEv(g.n)}, {utc(g.t) <= liga.ahora ? 'se disputa ahora' : liga.dia(g.t)}.</p></> : null}
      <h3>{vivo ? 'En vivo ahora' : 'Próximo evento'}</h3>
      {e ? (
        <><p><b>{nomEv(e.nombre)}</b>. {vivo ? 'Empezó ' + liga.dia(liga.cuandoDe(e)) : e.sin_hora ? 'Anunciado ' + liga.cuando(e.cuando) : cap(liga.dia(liga.cuandoDe(e)))}{e.modalidad ? ', ' + limpio(e.modalidad) : ''}{e.cupos ? ', cupos ' + e.cupos : ''}.</p>
          {d ? <div className="px-ac"><Boton chico className="n" href={d.url}>{/Discord/.test(d.txt) ? 'Ver el anuncio' : d.txt}</Boton></div> : null}</>
      ) : <p>{s.ev || (D && D.evs.length) || (liga.d.calendario || []).some((c) => c.sv === sv) ? 'Todavía no lo anuncian.' + franja(D) : 'Todavía no anuncian el primero.'} Toca Avísame y te suena la campana.</p>}
    </div>
  );
}
function Manda({ liga, sv, gente, ir }) {
  const raiz = useRef(null);
  // 📐 dos o más tarjetas juntas: se compara el cuerpo, no la imagen (ancha.js)
  useEffect(() => { if (raiz.current) vigilar(raiz.current); }, []);
  return (
    <section className="px-ma" id="pfs1" aria-label="Los que mandan"><div className="an" ref={raiz}>
      <div className="px-tt"><h2 className="gr">Los que mandan</h2><p>Por su tarjeta de {siglaDe(sv)}, que sólo cuenta lo que hicieron aquí</p></div>
      <Fila cls="px-mn" que="tarjetas">{gente.map((f, i) => (
        <button type="button" key={f.k} onClick={() => ir('r/' + encodeURIComponent(f.k))} aria-label={'El perfil de ' + limpio(f.n)}>
          <span className="px-tj2"><Tarjeta k={f.k} carta={liga.cartaDe(f.k, { sv }) || 'temporada'} chica /></span><b className="gr">{i + 1}</b><span>{limpio(f.n)}</span></button>
      ))}</Fila>
    </div></section>
  );
}
function Eventos({ liga, sv, D, P, ir }) {
  const [sel, setSel] = useState(0), [mes, setMes] = useState(''), [pag, setPag] = useState(0);
  const ult = D.evs.slice(0, 12), mx = Math.max(...ult.map((e) => e.gente), 1), f = ult[Math.min(sel, ult.length - 1)];
  const evU = (e) => (e.camp.length ? (e.camp.length > 1 ? 'Ganaron ' : 'Ganó ') + yLos(e.camp.map(D.nombre)) : 'Sin ganador anotado');
  const cara = (e) => (e.camp[0] ? <Persona k={liga.existe(e.camp[0]) ? e.camp[0] : ''} n={D.nombre(e.camp[0])} /> : <i className="px-a px-ai">?</i>);
  const llenas = [...D.evs].sort((a, b) => b.gente - a.gente || b.iso.localeCompare(a.iso)).slice(0, 4);
  const meses = [...new Set(D.evs.map((e) => mesDe(e.iso)))].filter(Boolean);
  const A = D.evs.filter((e) => !mes || mesDe(e.iso) === mes), N = 8, tot = Math.ceil(A.length / N);
  const c = ((P && P.como) || {})[sv], prom = Math.round(D.evs.reduce((t, e) => t + e.gente, 0) / D.evs.length), mas = llenas[0].gente;
  const como = [
    c && (c.mod || []).length ? ['Se compite', cap(eLas(c.mod.slice(0, 2).map((x) => mod1(x[0]))))] : null,
    D.evs.length > 1 ? ['Cuánta gente', prom + ' raperos por noche' + (mas > prom ? ', y hasta ' + mas : '')] : null,
    c && c.ant != null ? ['Avisa', antTxt(c.ant)] : null,
    c && (c.ins || {}).canal ? ['Para anotarte', /inscri/i.test(c.ins.canal) ? 'En su canal de inscripciones' : 'En su canal ' + canal(c.ins.canal)] : null,
  ].filter(Boolean);
  const fila = (e, oro, hueco) => (
    <li key={e.n}><button type="button" onClick={() => ir('llave/' + encodeURIComponent(e.n))}><b className={'gr ' + (oro ? 'o' : '')}>{e.gente}</b>{hueco ? <i className="px-a" /> : cara(e)}
      <span><strong>{nomEv(e.nom)}</strong>{oro ? fch(e.iso) : fc2(e.iso)}. {evU(e)}</span></button></li>
  );
  const los = NUMS[ult.length] || ult.length;
  // elegir otra noche u otro mes no mueve la página: las demás van escondidas y sin fotos, para guardar el alto de la más larga
  const noche = (e, hueco) => (
    <>
      <p className="px-le">{e.camp.slice(0, 4).map((k) => (hueco ? <i key={k} className="px-a" /> : <Persona key={k} k={liga.existe(k) ? k : ''} n={D.nombre(k)} />))}<span><b className="gr">{nomEv(e.nom)}</b>{fch(e.iso)}, {pl(e.gente, 'rapero', 'raperos')}. {evU(e)}.</span></p>
      <button type="button" className="lk" onClick={() => ir('llave/' + encodeURIComponent(e.n))}>Ver la llave</button>
    </>
  );
  const largas = lasLargas([''].concat(meses.length > 1 ? meses : []).flatMap((m) => enPaginas(D.evs.filter((e) => !m || mesDe(e.iso) === m), N)), (e) => nomEv(e.nom).length + evU(e).length);
  return (
    <section className="px-se" id="pfs2" aria-label="Sus eventos"><div className="an">
      <div className="px-tt"><h2 className="gr">Sus noches</h2><p>{ult.length > 1 ? 'Los últimos ' + los + '. El alto es la gente. Toca una.' : 'Su último evento.'}</p></div>
      {ult.length > 1 ? (
        <div className="px-fo2" role="group" aria-label={'Los últimos ' + los + ' eventos'}>{ult.map((e, i) => [e, i]).reverse().map(([e, i]) => { const p = partes(e.iso); return (
          <button type="button" key={e.n} aria-pressed={i === sel} aria-label={nomEv(e.nom) + ', ' + e.gente + ' raperos'} onClick={() => setSel(i)}>
            <b>{e.gente}</b><i style={{ '--h': (100 * e.gente) / mx + '%' }} />{cara(e)}<span>{p ? p[2] : ''}<em> {p ? m3(p[1]) : ''}</em></span></button>); })}</div>
      ) : null}
      <AltoFijo justo className="px-fd" aria-live="polite" otras={ult.map((e) => noche(e, true))}>{noche(f)}</AltoFijo>
      <div className="px-s2">
        <div>
          {llenas.length > 1 ? <><h3 className="gr">Las más llenas</h3><ul className="px-ev">{llenas.map((e) => fila(e, true))}</ul></> : null}
          {como.length ? <><h3 className="gr">Cómo se compite aquí</h3><dl className="px-dl">{como.map((x) => <div key={x[0]}><dt>{x[0]}</dt><dd>{x[1]}</dd></div>)}</dl></> : null}
        </div>
        {D.evs.length > 1 ? (
          <div>
            <div className="px-fx"><h3 className="gr">Todos, {A.length}</h3>
              {meses.length > 1 ? <Filtro on={mes} poner={(m) => { setMes(m); setPag(0); }} L={[['', 'Toda la temporada']].concat(meses.map((m) => [m, cap(m3(Number(m.slice(5))))]))} /> : null}</div>
            <AltoFijo justo como="ul" className="px-ev" otras={largas.map((L) => L.map((e) => fila(e, false, true)))}>{A.slice(pag * N, pag * N + N).map((e) => fila(e))}</AltoFijo>
            <Paginas p={pag} t={tot} ir={setPag} guarda={D.evs.length > N} />
          </div>
        ) : null}
      </div>
    </div></section>
  );
}
function Cuando({ D }) {
  const vals = Object.values(D.cal), mx = Math.max(...vals);
  if (vals.length < 2) return null;
  const tops = Object.entries(D.cal).filter(([, c]) => c === mx).map(([k]) => k.split(':').map(Number)), [d, f] = tops[0], H = ENTRE[f].split(' y las ');
  return (
    <section className="px-hm" aria-label="Cuándo compite"><div className="an">
      <div><h2 className="gr">Ven {DIA[d]} {DE[f]}</h2>
        <p>De {H[0].replace(/^las /, '')} a {H[1]} ya hubo {pl(mx, 'evento', 'eventos')}{tops.length === 1 ? ', más que a cualquier otra hora' : ''}. En tu hora.</p></div>
      <table><caption className="ocu">Cuántos eventos hizo cada día y a qué hora</caption>
        <thead><tr><td />{DIAS.map((x) => <th scope="col" key={x} aria-label={x}><span>{x[0]}</span><span>{x.slice(1)}</span></th>)}</tr></thead>
        <tbody>{FRANJAS.map((fn, j) => <tr key={fn}><th scope="row">{fn}</th>{DIAS.map((x, i) => { const n = D.cal[i + ':' + j] || 0; return <td key={x} style={{ '--o': n / mx }} className={n / mx > 0.6 ? 'f' : ''}>{n || ''}</td>; })}</tr>)}</tbody>
      </table>
    </div></section>
  );
}
function SuGente({ liga, sv, D, ir }) {
  const camp = masComun(D.titulos).slice(0, 8), fiel = masComun(D.gente).slice(0, 5);
  const org = ((liga.d.agenda || {})[sv] || []).filter((x) => x[1] > 0).slice(0, 3);
  const par = liga.pre ? null : (((liga.d.mult || {}).guerra || {}).pares || []).find((p) => p.includes(sv));
  const orden = Object.values(liga.svs).filter((s) => s.pts || s.sv === sv).sort((a, b) => (b.pts || 0) - (a.pts || 0)), i = orden.findIndex((s) => s.sv === sv);
  const rival = par ? (par[0] === sv ? par[1] : par[0]) : (orden[i - 1] || orden[i + 1] || {}).sv;
  const a = D.stats(sv), b = rival && liga.svs[rival] ? D.stats(rival) : null;
  const vs = b ? [['Puntos', a.pts, b.pts, num], ['Eventos', a.ev, b.ev, num], ['Raperos', a.gente, b.gente, num], ['Por evento', a.prom, b.prom, coma],
    ['El más lleno', a.mayor, b.mayor, num], ['Miembros', a.miembros, b.miembros, num]].filter((f) => f[1] || f[2]) : [];
  const hay = D.deb.length >= MIN_NUEVOS, pct = hay ? Math.round((100 * D.volvio.length) / D.deb.length) : 0, pctL = D.debL.length ? Math.round((100 * D.volvioL.length) / D.debL.length) : 0;
  const alLado = orden[i ? i - 1 : 1], me = orden[i] || {};
  const uno = (k, n, c, j) => <li key={k || n} className={j ? 'uno' : ''}>{k && liga.existe(k) ? <button type="button" onClick={() => ir('r/' + encodeURIComponent(k))}><Persona k={k} n={n} /><b>{n}</b><strong className="gr">{c}</strong></button>
    : <span className="px-fijo"><Persona k="" n={n} /><b>{n}</b><strong className="gr">{c}</strong></span>}</li>;
  if (!camp.length && fiel.length < 2 && !vs.length) return null;
  return (
    <section className="px-gn2" id="pfs3" aria-label="Su gente"><div className="an"><div className="px-c3">
      {camp.length ? <div><h2 className="gr">Los que más ganaron</h2><ol className="px-ca3">{camp.map(([k, c], j) => uno(k, D.nombre(k), c, !j))}</ol></div> : null}
      <div>
        {fiel.length > 1 ? <><h2 className="gr">Los de la casa</h2><p className="px-ay">Los que más noches vinieron</p><ol className="px-ca3">{fiel.map(([k, c]) => uno(k, D.nombre(k), c))}</ol></> : null}
        {org.length ? <><h2 className="gr">Los que organizan</h2><ol className="px-ca3">{org.map(([n, c]) => { const q = liga.quien(n); return uno(q ? q.k : '', limpio(q ? q.n : n), c); })}</ol></> : null}
      </div>
      <div className="px-ter">
        {vs.length ? <div><h2 className="gr">{siglaDe(sv)} contra {siglaDe(rival)}</h2><p className="px-ay">{par ? 'Su rival de esta semana' : 'El de al lado en la tabla'}, en toda la temporada</p>
          <table className={'px-cm ' + (vs.filter((f) => f[1] > f[2]).length > vs.length / 2 ? 'b' : '')}><tbody>{vs.map(([t, x, y, f]) => <tr key={t}><td className={x > y ? 'g' : ''}>{f(x)}</td><th scope="row">{t}<i style={{ '--w': Math.round((100 * x) / ((x + y) || 1)) + '%' }} /></th><td className={y > x ? 'g' : ''}>{f(y)}</td></tr>)}</tbody></table></div> : null}
        {hay || (me.pts && alLado) ? (
          <div><h2 className="gr">{hay ? '¿Vuelven?' : 'Cómo va'}</h2>
            {hay ? <><p className="px-gc"><b className="gr">{pct} %</b> de los que debutan aquí vuelve a competir. En toda la Liga es el {pctL} %.</p><i className="px-br" style={{ '--w': pct + '%', '--p': pctL + '%' }} /></> : null}
            {me.pts && alLado ? <p className="px-ay">Es el {i ? i + 1 + '.º' : 'primero'} de los {orden.length} servidores con puntos, con {num(me.pts)}. {siglaDe(alLado.sv)}, el {i === 0 ? 'segundo' : i === 1 ? 'primero' : i + '.º'}, tiene {num(alLado.pts)}.</p> : null}</div>
        ) : null}
      </div>
    </div></div></section>
  );
}
function Mes({ liga, sv, ir }) {
  const S = useSalon();
  if (!S || !S.cats_sv) return null;
  const hist = (S.hist || []).filter((m) => m.sv && m.sv[sv]), ab = S.abierto && S.abierto.sv && S.abierto.sv[sv] ? S.abierto : null;
  const de = (m) => S.cats_sv.map(([c, n]) => {
    const x = (m.sv[sv].cats || {})[c] || {}, g = (x.nom || []).find((y) => y.op === x.gana);
    if (!g) return null;
    const cu = x.cuenta || {}, tot = Object.values(cu).reduce((s, v) => s + (Number(v) || 0), 0), votos = x.por === 'votos' && tot, p = (o) => Math.round((100 * (cu[o] || 0)) / tot);
    const otros = x.nom.filter((y) => y !== g && (!votos || cu[y.op] || !x.nom.some((z) => z !== g && cu[z.op]))).sort((a, b) => (cu[b.op] || 0) - (cu[a.op] || 0)).slice(0, 3);
    return { c, n, t: nomTexto(liga, c, g), v: votos ? (p(x.gana) === 100 ? (tot === 1 ? 'El único voto' : 'Los ' + tot + ' votos') : p(x.gana) + ' % de ' + pl(tot, 'voto', 'votos')) : '',
      o: otros.map((y) => nomTexto(liga, c, y).n + (votos && p(y.op) ? ' ' + p(y.op) + ' %' : '')).join(', ') };
  }).filter(Boolean);
  const m = hist.find((x) => de(x).length), gan = m ? de(m) : [], antes = hist[hist.indexOf(m) + 1], ga = antes ? de(antes) : [];
  if (!gan.length && !ab) return null;
  const r2 = liga.d.r2;
  return (
    <section className="px-aw" id="pfs4" aria-label="MES AWARDS">{r2 ? <img className="px-fo" src={r2 + '/web/ia-luna.webp'} alt="" loading="lazy" /> : null}<div className="an">
      <div className="px-tt"><h2 className="gr">MES AWARDS</h2><p>Los premios del mes, los vota la gente de {siglaDe(sv)}</p></div>
      {gan.length ? <div className="px-a3">{gan.map(({ c, n, t, v, o }) => <div key={c}><p>{n}</p><Persona k={t.k} n={t.n} c="g" t={256} />
        <h3 className="gr">{t.k ? <button type="button" onClick={() => ir('r/' + encodeURIComponent(t.k))}>{t.n}</button> : t.n}</h3>{v ? <b>{v}</b> : <b>{t.d}</b>}{o ? <span>{o}</span> : null}</div>)}</div> : null}
      <p className="px-aj">{m ? <b>Así quedó {m.nombre}.</b> : null}{ga.length ? ' En ' + antes.nombre + ' ganaron ' + yLos(ga.map((x) => x.t.n)) + '.' : ''}{!ab && S.vivo ? ' Los nominados de ' + S.vivo.nombre + ' salen ' + elDia(liga, nominadoDe(S.vivo)) + '.' : ''}{ab ? <>{ab.votando ? ' Ya se vota ' : ' Ya salieron los nominados de '}{ab.nombre}. <button type="button" className="lk" onClick={() => ir('salon/awards')}>{ab.votando ? 'Ir a votar' : 'Ver los nominados'}</button></> : null}</p>
    </div></section>
  );
}
const loCazo = (L) => (L.length > 1 ? 'Lo cazaron ' + L.slice(0, -1).join(', ') + ' y ' + L[L.length - 1] : 'Lo cazó ' + (L[0] || 'alguien'));
function Buscados({ sv, liga, xs, ir }) {
  const por = (b) => (b.e === 'cazado' ? loCazo(((b.c || {}).por || []).map((p) => liga.aka(p.n, p.k))) : b.e === 'escondio' ? 'No compitió: nadie cobró'
    : cap(limpio(b.cd || b.m || '').replace(/#(\d+)/, '$1.º').replace(/1 contra 1/, 'uno contra uno').replace(/jugó en/, 'compitió en')));
  return (
    <section className="px-bu" id="pfs5" aria-label="Se busca"><div className="an">
      <div className="px-tt"><h2 className="gr">Se busca en {siglaDe(sv)}</h2><button type="button" className="lk" onClick={() => ir('ranking/mw')}>Cómo se cobra</button></div>
      <Fila cls="px-bs" que="buscados">{xs.map((b) => (
        <button type="button" key={b.k || b.n} disabled={!b.k} className={b.e === 'cazado' || b.e === 'escondio' ? 'c' : ''} onClick={() => ir('r/' + encodeURIComponent(b.k))}>
          <em className="gr">Se busca</em><Persona k={b.k} n={b.n} t={256} /><b className="gr">{limpio(b.n)}</b>{b.cn ? <span>{b.cn}</span> : null}<strong className="gr">{num(b.v)}</strong><small>{por(b)}</small></button>
      ))}</Fila>
    </div></section>
  );
}
function Muro({ liga, sv, ir }) {
  const A = useAplausos();
  useComentarios();
  let xs = [];
  try { xs = liga.muroLimpio().filter((it) => it.tipo !== 'anuncio' && liga.svDe(it) === sv).map((it) => [it, liga.itemMuro(it)]).filter((x) => x[1] && ksDe(x[0])[0]); } catch (e) { xs = []; }
  if (!xs.length) return null;
  const dc = quienMira().dc;
  return (
    <section className="px-mu" id="pfs6" aria-label="Su muro"><div className="an">
      <div className="px-tt"><h2 className="gr">Su muro</h2><button type="button" className="lk" onClick={() => ir('publicaciones')}>{xs.length > 3 ? 'Ver las ' + xs.length : 'Ir a Publicaciones'}</button></div>
      <ul>{xs.slice(0, 3).map(([it, m]) => {
        const k = ksDe(it)[0], id = it.id, si = !!(A.mios[id] || miReaccion(A, id)), n = Number(A.cu[id] || 0), nom = limpio(liga.aka(it.quien && it.quien[0] ? it.quien[0] : k, k)), c = delHilo(it, Date.now()).slice(-1)[0], [t, s] = dicho(liga, it, m);
        return (
          <li key={id || it.t}><button type="button" className="px-ca" aria-label={'El perfil de ' + nom} onClick={() => ir('r/' + encodeURIComponent(k))}><Persona k={k} n={nom} /></button><div><p><b>{nom}</b> <span>{cap(aTarjeta(m[3]))}</span></p><h3>{t}</h3>{s ? <p className="px-ab">{s}</p> : null}
            {id ? <button type="button" className="px-fe" aria-pressed={si} disabled={si || !!A.va[id]} onClick={() => { if (!dc) accion.entrar(); else if (window.felicitar) window.felicitar(id); }}><span className="px-dos"><i aria-hidden={si || undefined}>Felicitar</i><i aria-hidden={!si || undefined}>Felicitaste</i></span> <b>{n || ''}</b></button> : null}
            {c ? <div className="px-gl2"><Persona k={c.k || ''} n={autorDe(liga, c)} /><p><b>{autorDe(liga, c)}</b>{c.tx}</p></div> : null}</div></li>
        );
      })}</ul>
    </div></section>
  );
}
function Records({ D }) {
  const mayor = D.evs.reduce((a, b) => (b.gente > a.gente ? b : a), D.evs[0]), sem = Object.entries(D.sem).sort((a, b) => b[1][1] - a[1][1])[0];
  const fiel = masComun(D.gente)[0], top = masComun(D.titulos)[0];
  const xs = [
    [mayor.gente, 'raperos en ' + nomEv(mayor.nom), fch(mayor.iso)],
    sem && sem[1][0] > 1 ? [sem[1][1], 'participaciones en una semana', 'Desde el ' + fch(sem[0] + 'T17:00:00Z') + ', ' + sem[1][0] + ' eventos'] : null,
    D.mejorRacha > 1 ? [D.mejorRacha, 'días seguidos con evento', 'Su mejor racha'] : null,
    top && top[1] > 1 ? [top[1], 'títulos de ' + D.nombre(top[0]), 'El que más ganó aquí'] : null,
    fiel && fiel[1] > 1 ? [fiel[1], 'eventos de ' + D.nombre(fiel[0]), 'El que más vino'] : null,
  ].filter(Boolean);
  return <section className="px-rd" aria-label="Sus récords"><div className="an"><h2 className="gr">Sus récords</h2><dl className={xs.length > 3 ? 'c5' : ''}>{xs.map((x) => <div key={x[1]}><dd className="gr">{num(x[0])}</dd><dt><b>{x[1]}</b>{x[2]}</dt></div>)}</dl></div></section>;
}

export default function PerfilServidor({ liga, sv: sv0, ir }) {
  usarCss('n-entidad-maq', maq);
  usarCss('n-entidad', css);
  const sv = liga.codigo(sv0), P = usePerfiles(), D = useSvDatos(liga, sv, P), s = liga.svs[sv] || (liga.tambien || {})[sv], S1 = useSalon();
  useEffect(() => { if (s) document.title = limpio(s.nombre || sv) + ' · Under Legends'; }, [s, sv]);
  if (!s) return <div className="an px-hay"><Vacio titulo="Ese servidor no está" texto="No hay ningún servidor con esa sigla en la Liga." boton={{ texto: 'Ver los servidores', tono: 'v', onClick: () => ir('socios') }} /></div>;
  const S = siglaDe(sv), nombre = limpio(s.nombre || S), ideal = limpio((P && P.ideal && (P.ideal[sv] || P.ideal[S])) || s.ideal || '');
  const tema = (TEMAS[sv] || [])[0] || s.color, r2 = liga.d.r2, x = liga.pre ? 0 : ((liga.d.mult || {}).sv || {})[sv];
  const gente = liga.oficiales().filter((f) => f.sv === sv).sort((a, b) => (b.osv || 0) - (a.osv || 0) || (a.pos || 999) - (b.pos || 999)).slice(0, 12);
  const buscados = ((liga.d.mw || {}).b || []).filter((b) => b.sv === sv);
  const pa = D ? masComun(D.paises).slice(0, 4).map((y) => y[0]) : [], tot = D ? D.evs.reduce((t, e) => t + e.gente, 0) : 0;
  const pctV = D && D.deb.length >= MIN_NUEVOS ? Math.round((100 * D.volvio.length) / D.deb.length) : null, hay = !!(s.ev || D);
  const numeros = (hay ? [s.n ? [num(s.n), 'raperos lo eligieron'] : null, s.miembros ? [num(s.miembros), 'miembros'] : null, s.ev || D ? [num(s.ev || D.evs.length), 'eventos'] : null,
    D ? [coma(tot / D.evs.length), 'raperos por evento'] : null, D && D.titulos.size ? [String(D.titulos.size), 'campeones distintos'] : null, pctV != null ? [pctV + ' %', 'de los nuevos vuelve'] : null]
    : [s.miembros ? [num(s.miembros), 'miembros'] : null, x ? [mult(x), 'valen sus eventos'] : null, ['0', 'eventos que sumen, todavía']]).filter(Boolean);
  const awards = !!(S1 && S1.cats_sv && ((S1.hist || []).some((m) => m.sv && m.sv[sv]) || (S1.abierto && S1.abierto.sv && S1.abierto.sv[sv])));
  let muro = false; try { muro = liga.muroLimpio().some((it) => it.tipo !== 'anuncio' && liga.svDe(it) === sv && ksDe(it)[0]); } catch (e) { muro = false; }
  const partesN = [gente.length ? ['pfs1', 'Los que mandan'] : null, D ? ['pfs2', 'Eventos'] : null, D && D.titulos.size ? ['pfs3', 'Su gente'] : null, awards ? ['pfs4', 'MES AWARDS'] : null, buscados.length ? ['pfs5', 'Se busca'] : null, muro ? ['pfs6', 'Muro'] : null].filter(Boolean);
  const otros = Object.values(liga.svs).filter((o) => o.sv !== sv && (o.tier || o.pts)).sort((a, b) => (b.pts || 0) - (a.pts || 0));
  const redes = (s.redes || []).filter(([, u]) => https(u)), cuantos = ['', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho'][Object.values(liga.svs).filter((o) => o.tier === 1).length];
  return (
    <div className="pfx" style={{ '--sc': { FFA: '#b59cf0', FFS: '#8e9bff' }[sv] || 'color-mix(in srgb,' + tema + ' 62%,#fff)' }}>
      <section className="px-h px-hs" aria-label={nombre}><img className="px-fo" src={escena(liga, sv)} alt="" /><div className="an px-sg2">
        <div className="px-si">
          <div className="px-sl"><Logo liga={liga} sv={sv} c="xg" /><div>{s.tag ? <p className="px-tg2"><b>TAG</b>{cap(limpio(s.tag).toLowerCase())}</p> : null}{s.tier ? <p className="px-tr">Tier {s.tier}{s.tier === 1 && cuantos ? ', de los ' + cuantos + ' grandes' : ''}</p> : null}</div></div>
          <Nomb n={nombre} />
          {s.desc ? <p className="px-sd">{s.desc}</p> : null}
          {/* «Ideal para…» lo escribe Dlx o el dueño del servidor: sin texto, no sale */}
          {ideal ? <p className="px-id7"><b>Ideal para</b> {ideal.replace(/^ideal para\s*/i, '')}</p> : null}
          {pa.length ? <p className="px-pai"><span>{pa.map((c) => <Ban key={c} cc={c} />)}</span>Hay gente de {D.paises.size > pa.length ? pa.map(nombrePais).join(', ') + ' y más países' : yLos(pa.map(nombrePais))}</p> : null}
          <div className="px-ac">{https(s.invita) ? <Boton href={s.invita}>Entrar a {S}</Boton> : null}<Avisame sv={sv} /><Compartir ruta={'sv/' + S} texto={nombre + ' en Under Legends'} /></div>
          {redes.length ? <span className="px-red">{redes.map(([r, u]) => <a key={r} href={u} target="_blank" rel="noopener noreferrer" aria-label={REDES_N[r] || r}><Ico k={RED_I[r] || 'otra'} /></a>)}</span> : null}
        </div>
        <EstaSemana liga={liga} sv={sv} s={s} D={D} ir={ir} />
      </div></section>
      <section className="px-nu" aria-label="En números"><div className="an"><dl>{numeros.map((n) => <div key={n[1]}><dd className="gr">{n[0]}</dd><dt>{n[1]}</dt></div>)}</dl>
        {hay && partesN.length > 2 ? <nav className="px-ix" aria-label="Ir a una parte">{partesN.map(([i, t]) => <button key={i} type="button" onClick={(e) => bajar(e, i)}>{t}</button>)}</nav> : null}</div></section>
      {gente.length ? <Manda liga={liga} sv={sv} gente={gente} ir={ir} /> : null}
      {D ? <><Eventos key={sv} liga={liga} sv={sv} D={D} P={P} ir={ir} /><Cuando D={D} /><SuGente liga={liga} sv={sv} D={D} ir={ir} /></>
        : P === null ? <section className="px-se" aria-busy="true"><div className="an"><p>Cargando sus eventos…</p></div></section> : !s.ev ? (
          <section className="px-va" aria-label="Su primer evento">{r2 ? <img className="px-fo" src={r2 + '/web/ia-microfono.webp'} alt="" loading="lazy" /> : null}<div className="an">
            <h2 className="gr">El primero que gane aquí abre la lista</h2><p>{nombre} todavía no hizo un evento que sume. Con el primero, esta página empieza a llenarse sola.</p>
            <ol><li><b className="gr">Su campeón</b>Con su cara y la llave de esa noche</li><li><b className="gr">Los que mandan</b>Las tarjetas de su gente, de mayor a menor</li><li><b className="gr">Sus noches</b>Cuánta gente fue y quién ganó cada una</li></ol>
            <div><Avisame sv={sv} c="m" /><button type="button" className="lk" onClick={() => ir('guia/organizar')}>¿Eres del equipo? Mira cómo organizar</button></div>
          </div></section>
        ) : null}
      <Mes liga={liga} sv={sv} ir={ir} />
      {buscados.length ? <Buscados liga={liga} sv={sv} xs={buscados} ir={ir} /> : null}
      <Muro liga={liga} sv={sv} ir={ir} />
      {D ? <Records D={D} /> : null}
      {otros.length ? (
        <section className="px-ot" aria-label="Los otros servidores"><div className="an">
          <div className="px-tt"><h2 className="gr">{hay ? 'Los otros servidores' : 'Mientras tanto, rapea en estos'}</h2><button type="button" className="lk" onClick={() => ir('socios')}>Ver los {otros.length + 1}</button></div>
          <div className="px-ow">{otros.slice(0, hay ? 20 : 10).map((o) => <button type="button" key={o.sv} style={fondo(liga, o.sv)} onClick={() => ir('sv/' + encodeURIComponent(siglaDe(o.sv)))} aria-label={limpio(o.nombre || siglaDe(o.sv))}><Logo liga={liga} sv={o.sv} /><b className="gr">{siglaDe(o.sv)}</b></button>)}</div>
        </div></section>
      ) : null}
    </div>
  );
}
