// 🏟️ LA PÁGINA DE UN SERVIDOR, con el dibujo nuevo. Los datos son los de hoy: `liga.svs`, `/api/perfiles` (por
// `useSvDatos()` de servidor_bandas.jsx), el muro, los MES AWARDS y «seguir servidor». Acá sólo cambia el dibujo.
// ⚠️ Sin dato no hay pieza: cada sección se apaga sola si no tiene con qué.
// ⚠️ El color del servidor llega en línea (`--sc`, de `liga.svs[sv].color`): nunca en el CSS.
// De acá salen también las piezas chicas que comparten la crew y el país (`Nomb`, `FilaFlechas`, `Compartir`, `Persona`).
import { useEffect, useRef, useState } from 'react';
import { usarCss } from '../../css.js';
import css from './perfiles_entidad.css?inline';
import { Bandera, Boton, Cara, Tarjeta, Vacio } from '../piezas.jsx';
import { MESES, diaISO, limpio, mult, num, quienMira, siglaDe, utc } from '../../liga.js';
import { aDiscord, accion, enlace, https, nombrePais, usePerfiles } from '../../piezas.jsx';
import { useSvDatos } from '../../servidor_bandas.jsx';
import { seguirSv, useSvsSigo } from '../../svs_sigo.js';
import { nomTexto, useSalon } from '../../mesawards.jsx';
import { vigilar } from '../../ancha.js';

/** Cuánta luz tiene un color (0 a 1) y su versión que se lee sobre negro: el morado de FFA o el azul de LKR solos no se leían. */
const luz = (c) => { const m = /^#?([0-9a-f]{6})$/i.exec(c || ''); if (!m) return 1; const v = [0, 2, 4].map((k) => { const x = parseInt(m[1].slice(k, k + 2), 16) / 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
const claro = (c) => { const l = luz(c); return l >= .25 ? c : 'color-mix(in srgb,' + c + ' ' + (l < .08 ? 45 : 65) + '%,#fff)'; };
/** El nombre de un canal sin adornos de adelante («✦ 🏟—inscripciones» queda «inscripciones»). */
const canal = (n) => { const t = String(n || ''); return t.replace(/^[^\p{L}\p{N}]+/u, '') || t; };

// 🖼️ Las escenas. La de cada servidor ya está publicada (`bot/paginas/escenas/<sigla>.webp`); si falta, la imagen se
// esconde sola. Las otras tres son de la maqueta y hoy no están publicadas: vacías, la sección va sin fondo.
export const ESCENAS = {
  sv: (sv) => '/escenas/' + String(sv || '').toLowerCase() + '.webp',
  mes: '',       // maqueta: img/ia-luna.webp (fondo de MES AWARDS)
  buscados: '',  // maqueta: img/muro.webp (fondo de «Se busca»)
  vacio: '',     // maqueta: img/ia-microfono.webp (servidor sin eventos)
};

const REDES_N = { instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', twitch: 'Twitch', x: 'X', twitter: 'X', kick: 'Kick', facebook: 'Facebook', threads: 'Threads' };
const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
// (copiado de servidor_bandas.jsx, que no los exporta)
const DIAS_PL = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábados', 'domingos'];
const EN_FRANJA = ['a la madrugada', 'a la mañana', 'al mediodía', 'a la tarde', 'a la noche'];
const FRANJAS = ['12 a 6 AM', '6 AM a 12 PM', '12 a 4 PM', '4 a 8 PM', '8 PM a 12 AM'];
const coma = (x) => String(Math.round(x * 10) / 10).replace('.', ',');
const masComun = (m) => [...m.entries()].sort((a, b) => b[1] - a[1]);
const pl = (n, a, b) => num(n) + ' ' + (n === 1 ? a : b);
const yLos = (xs) => (xs.length > 1 ? xs.slice(0, -1).join(', ') + ' y ' + xs[xs.length - 1] : xs[0] || '');
const fch = (iso) => { const d = new Date(iso); if (isNaN(d)) return ''; const [, m, dd] = diaISO(d).split('-'); return Number(dd) + ' de ' + MESES[Number(m) - 1]; };
const fc2 = (iso) => { const d = new Date(iso); if (isNaN(d)) return ['', '']; const [, m, dd] = diaISO(d).split('-'); return [Number(dd), MESES[Number(m) - 1].slice(0, 3)]; };
const mesDe = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : diaISO(d).slice(0, 7); };
const antTxt = (h) => (h < 0.25 ? 'Al empezar' : h < 1.5 ? Math.max(10, Math.round((h * 60) / 5) * 5) + ' minutos antes'
  : h < 36 ? Math.round(h) + ' horas antes' : Math.round(h / 24) + ' días antes');

const Svg = ({ d, t = 26 }) => (
  <svg viewBox="0 0 24 24" width={t} height={t} fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);
const ICO = { com: <path d="M12 15V4M8 7.5L12 3.5l4 4M5 12v8h14v-8" />, der: <path d="M8 4l8 8-8 8" />, izq: <path d="M16 4l-8 8 8 8" /> };

/** Un nombre gigante que siempre entra: hasta 13 letras en un renglón; más largo se parte en dos o tres parejos. */
/** El nombre de un evento para leer: «(sin titulo)» es «Evento sin nombre» */
export const sinNom = (n) => (/^\(?\s*sin\s+t[ií]tulo\s*\)?/i.test(String(n || '').trim()) || !String(n || '').trim() ? 'Evento sin nombre' : n);
/** «carta» es de la página de hoy: aquí se dice «tarjeta» */
export const aTarjeta = (t) => String(t || '').replace(/\bCARTA(S?)\b/g, 'TARJETA$1').replace(/\bCarta(s?)\b/g, 'Tarjeta$1').replace(/\bcarta(s?)\b/g, 'tarjeta$1');
// con menos debutantes que esto, «cuántos vuelven» no dice nada (4 personas dan 0 % o 25 %)
const MIN_NUEVOS = 10;
export function Nomb({ n, como = 'h1' }) {
  const T = como;
  const P = String(n).split(' ');
  let L = [String(n)];
  if (P.length > 1 && n.length > 9) {
    const m = Math.max(...P.map((x) => x.length), Math.ceil(n.length / Math.min(P.length, 3)));
    L = [''];
    P.forEach((p) => { const u = L[L.length - 1]; if (u && (u + ' ' + p).length > m + 1) L.push(p); else L[L.length - 1] = (u + ' ' + p).trim(); });
  } else if (n.length > 16) {
    const z = Math.ceil(n.length / Math.ceil(n.length / 12));
    L = n.match(new RegExp('.{1,' + z + '}', 'g')) || [n];
  }
  const mx = Math.max(...L.map((x) => x.length), 5);
  return <T className="pf-gr pf-no" style={{ '--l': mx, '--r': L.length }} aria-label={n}>{L.map((x, i) => <span key={i} aria-hidden="true">{x}</span>)}</T>;
}

/** Una fila que se arrastra; en la computadora, con flechas a los costados. */
export function FilaFlechas({ cls = '', que = 'más', children }) {
  const fr = useRef(null);
  const [lim, setLim] = useState([true, false]);
  const medir = () => { const e = fr.current; if (e) setLim([e.scrollLeft < 8, e.scrollLeft + e.clientWidth > e.scrollWidth - 8]); };
  useEffect(() => { medir(); });
  const mover = (s) => { const e = fr.current; if (e) e.scrollBy({ left: s * e.clientWidth * 0.8, behavior: 'smooth' }); };
  return (
    <div className={'pf-fi ' + cls}>
      <div className="pf-fr" ref={fr} tabIndex={0} role="group" aria-label={que} onScroll={medir}>{children}</div>
      <button type="button" className="pf-fl pf-i" disabled={lim[0]} onClick={() => mover(-1)} aria-label={'Ver ' + que + ' de antes'}><Svg d={ICO.izq} /></button>
      <button type="button" className="pf-fl pf-d" disabled={lim[1]} onClick={() => mover(1)} aria-label={'Ver más: ' + que}><Svg d={ICO.der} /></button>
    </div>
  );
}

/** Compartir: el menú del teléfono o, en la computadora, el enlace copiado. (Lo mínimo de `Compartir` de piezas.jsx de hoy.) */
export function Compartir({ ruta, texto }) {
  const [dijo, setDijo] = useState('');
  const dar = async () => {
    const url = enlace('#/' + ruta);
    const tactil = window.matchMedia && matchMedia('(pointer: coarse)').matches;
    if (navigator.share && tactil) {
      try { await navigator.share({ title: 'Under Legends', text: texto, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    let t = 'Enlace copiado';
    try { await navigator.clipboard.writeText(url); } catch (e) { t = 'No pude copiarlo'; }
    setDijo(t); setTimeout(() => setDijo(''), 2500);
  };
  return <button type="button" className="pf-cp" onClick={dar} aria-live="polite"><Svg d={ICO.com} /><span>{dijo || 'Compartir'}</span></button>;
}

/** La cara de alguien en su caja (`Cara` respeta «ocultar mi foto»). */
export const Persona = ({ k, n, cls = '', t = 128 }) => <span className={'pf-a ' + cls}><Cara k={k} n={n} t={t} /></span>;
export const Ban = ({ cc }) => (cc ? <span className="pf-bn"><Bandera cc={cc} /></span> : null);

/** A dónde lleva una publicación del muro (`itemMuro()` de liga.js). */
function irMuro(ir, d) {
  if (!d) return null;
  if (d.perfil || d.carta) return () => ir('r/' + encodeURIComponent(d.perfil || d.carta));
  if (d.llave) return () => ir('llave/' + encodeURIComponent(d.llave));
  if (d.ruta) return () => ir(String(d.ruta).replace(/^#\//, ''));
  if (https(d.link)) return () => window.open(d.link, '_blank', 'noopener');
  return null;
}

function Avisame({ sv }) {
  const dc = quienMira().dc;
  const svs = useSvsSigo(dc);
  const [nota, setNota] = useState('');
  const si = (svs || []).includes(sv);
  const alternar = async () => {
    if (!dc) { accion.entrar(); return; }
    const e = await seguirSv(sv, !si);
    setNota(e === 'sin_sesion' || e === 'discord' ? 'Entra con tu cuenta para que te avisemos.' : e === 'muchos' ? 'Ya sigues a 30 servidores.'
      : e ? 'No se pudo. Prueba de nuevo.' : !si ? 'Te suena la campana cuando anuncie un evento.' : '');
  };
  return (
    <>
      <button type="button" className="pf-sgb" aria-pressed={si} onClick={alternar}>
        <span className="pf-dos"><i aria-hidden={si}>Avísame</i><i aria-hidden={!si}>Te avisamos</i></span>
      </button>
      {nota ? <small className="pf-nota" role="status">{nota}</small> : null}
    </>
  );
}

function EstaSemana({ liga, sv, s, ir }) {
  const mm = liga.d.mult || {};
  const x = liga.pre ? 0 : (mm.sv || {})[sv];
  const par = liga.pre ? null : ((mm.guerra || {}).pares || []).find((p) => p.includes(sv));
  const riv = par ? (par[0] === sv ? par[1] : par[0]) : '';
  const meta = liga.pre ? 0 : (mm.metas || {})[sv];
  const va = (mm.meta_va || {})[sv] || 0;
  const g = liga.doradoVigente();
  const vivo = liga.vivo().find((e) => e.sv === sv);
  const e = vivo || liga.luego().find((y) => y.sv === sv);
  const d = e ? aDiscord(liga, e, !!vivo) : null;
  const lado = (c, tag) => {
    const o = liga.svs[c] || {};
    const T = tag;
    return (
      <T type={tag === 'button' ? 'button' : undefined} style={{ '--f': o.color }} onClick={tag === 'button' ? () => ir('sv/' + encodeURIComponent(siglaDe(c))) : undefined}>
        <img className="pf-lo" alt="" src={liga.logo(c)} loading="lazy" /><b className="pf-gr">{siglaDe(c)}</b>
        {(mm.sv || {})[c] ? <span>{mult((mm.sv || {})[c])}</span> : null}
      </T>
    );
  };
  return (
    <div className="pf-sw">
      <h2>Esta semana</h2>
      {riv && liga.svs[riv] ? (
        <>
          <div className="pf-gu">{lado(sv, 'div')}<i className="pf-gr">vs</i>{lado(riv, 'button')}</div>
          <p>Gana el que más puntos hace por rapero.{x ? ' Hoy, 100 puntos en ' + siglaDe(sv) + ' valen ' + num(100 * x) + '.' : ''}</p>
        </>
      ) : x && x !== 1 ? <p>Sus eventos valen <b>{mult(x)}</b>: 100 puntos en {siglaDe(sv)} son {num(100 * x)}.</p> : null}
      {g && g.sv === sv ? <p><b>Evento dorado:</b> {limpio(g.n)}, {utc(g.t) <= liga.ahora ? 'se disputa ahora' : liga.dia(g.t)}.</p> : null}
      {meta ? (
        <>
          <h3>La meta de la semana: {num(meta)} raperos</h3>
          <p className="pf-mt"><b className="pf-gr">{num(va)}</b><i style={{ '--w': Math.min(100, Math.round((100 * va) / meta)) + '%' }} /><b className="pf-gr">{num(meta)}</b></p>
          {va >= meta ? <p>Meta cumplida.</p> : null}
        </>
      ) : null}
      <h3>{vivo ? 'En vivo ahora' : 'Próximo evento'}</h3>
      {e ? (
        <>
          <p><b>{limpio(e.nombre)}</b>. {vivo ? 'Empezó ' + liga.dia(liga.cuandoDe(e)) : e.sin_hora ? 'Anunciado ' + liga.cuando(e.cuando) : liga.dia(liga.cuandoDe(e))}
            {e.modalidad ? ', ' + limpio(e.modalidad) : ''}{e.cupos ? ', cupos ' + e.cupos : ''}.</p>
          <div className="pf-ac">
            {d ? <Boton tono="m" href={d.url}>{/Discord/.test(d.txt) ? 'Ver el anuncio' : d.txt}</Boton> : null}
            <button type="button" className="pf-lk" onClick={() => ir('eventos')}>Ver el calendario</button>
          </div>
        </>
      ) : <p>{s.ev ? 'Todavía no lo anuncian.' : 'Todavía no anuncian el primero.'} Toca Avísame y te suena la campana.</p>}
    </div>
  );
}

function Manda({ liga, sv, gente, ir }) {
  const raiz = useRef(null);
  // 📐 dos o más tarjetas juntas: se compara el cuerpo, no la imagen (ancha.js)
  useEffect(() => { if (raiz.current) vigilar(raiz.current); }, []);
  return (
    <section className="pf-ma" aria-label="Los que mandan">
      <div className="pf-an" ref={raiz}>
        <div className="pf-tt"><h2 className="pf-gr">Los que mandan</h2><p>Por su tarjeta de {siglaDe(sv)}, que sólo cuenta lo que hicieron aquí</p></div>
        <FilaFlechas cls="pf-mn" que="tarjetas">
          {gente.map((f, i) => (
            <button type="button" key={f.k} onClick={() => ir('r/' + encodeURIComponent(f.k))} aria-label={'El perfil de ' + limpio(f.n)}>
              <span className="pf-tj2"><Tarjeta k={f.k} carta={liga.cartaDe(f.k, { sv }) || 'temporada'} chica /></span>
              <b className="pf-gr">{i + 1}</b><span>{limpio(f.n)}</span>
            </button>
          ))}
        </FilaFlechas>
      </div>
    </section>
  );
}

function Noches({ liga, sv, D, P, ir }) {
  const [sel, setSel] = useState(0);
  const [mes, setMes] = useState('');
  const [pag, setPag] = useState(0);
  const ult = D.evs.slice(0, 12);
  const mx = Math.max(...ult.map((e) => e.gente), 1);
  const f = ult[Math.min(sel, ult.length - 1)];
  const ganoTx = (e) => (e.camp.length ? (e.camp.length > 1 ? 'Ganaron ' : 'Ganó ') + yLos(e.camp.map(D.nombre)) : 'Sin ganador anotado');
  const llenas = [...D.evs].sort((a, b) => b.gente - a.gente || b.iso.localeCompare(a.iso)).slice(0, 4);
  const meses = [...new Set(D.evs.map((e) => mesDe(e.iso)))].filter(Boolean);
  const A = D.evs.filter((e) => !mes || mesDe(e.iso) === mes);
  const N = 8;
  const tot = Math.ceil(A.length / N);
  const c = ((P && P.como) || {})[sv];
  const como = c ? [
    (c.mod || []).length ? ['Se compite', c.mod[0][0] + (c.mod[1] ? ' y ' + c.mod[1][0] : '')] : null,
    c.cup ? ['Cupos', String(c.cup) + ', lo que suele dar cada evento'] : null,
    c.ant != null ? ['Avisa', antTxt(c.ant)] : null,
    (c.ins || {}).canal ? ['Para anotarte', 'En su canal ' + canal(c.ins.canal)] : null,
  ].filter(Boolean) : [];
  const fila = (e, oro) => (
    <li key={e.n}>
      <button type="button" onClick={() => ir('llave/' + encodeURIComponent(e.n))}>
        <b className={'pf-gr' + (oro ? ' pf-o' : '')}>{e.gente}</b>
        {e.camp[0] ? <Persona k={liga.existe(e.camp[0]) ? e.camp[0] : ''} n={D.nombre(e.camp[0])} /> : <span className="pf-a pf-sin" aria-hidden="true">?</span>}
        <span><strong>{sinNom(e.nom)}</strong>{fch(e.iso)}. {ganoTx(e)}</span>
      </button>
    </li>
  );
  return (
    <section className="pf-se" aria-label="Sus eventos">
      <div className="pf-an">
        <div className="pf-tt"><h2 className="pf-gr">Sus noches</h2><p>{ult.length > 1 ? 'Los últimos ' + ult.length + '. El alto es la gente. Toca una.' : 'Su último evento.'}</p></div>
        {ult.length > 1 ? (
          <div className="pf-fo2" role="group" aria-label={'Los últimos ' + ult.length + ' eventos'}>
            {ult.map((e, i) => [e, i]).reverse().map(([e, i]) => (
              <button type="button" key={e.n} aria-pressed={i === sel} aria-label={sinNom(e.nom) + ', ' + e.gente + ' raperos'} onClick={() => setSel(i)}>
                <b>{e.gente}</b><i style={{ '--h': (100 * e.gente) / mx + '%' }} />
                {e.camp[0] ? <Persona k={liga.existe(e.camp[0]) ? e.camp[0] : ''} n={D.nombre(e.camp[0])} /> : <span className="pf-a pf-sin" aria-hidden="true">?</span>}
                <span>{fc2(e.iso)[0]}<em> {fc2(e.iso)[1]}</em></span>
              </button>
            ))}
          </div>
        ) : null}
        <div className="pf-fd" aria-live="polite">
          <p className="pf-le">
            {f.camp.slice(0, 4).map((k) => <Persona key={k} k={liga.existe(k) ? k : ''} n={D.nombre(k)} />)}
            <span><b className="pf-gr">{sinNom(f.nom)}</b>{fch(f.iso)}, {pl(f.gente, 'rapero', 'raperos')}. {ganoTx(f)}.</span>
          </p>
          <button type="button" className="pf-lk" onClick={() => ir('llave/' + encodeURIComponent(f.n))}>Ver la llave</button>
        </div>
        <div className="pf-s2">
          <div>
            {llenas.length > 1 ? <><h3 className="pf-gr">Las más llenas</h3><ul className="pf-ev">{llenas.map((e) => fila(e, true))}</ul></> : null}
            {como.length ? (
              <>
                <h3 className="pf-gr">Cómo se compite aquí</h3>
                <dl className="pf-dl">{como.map((x) => <div key={x[0]}><dt>{x[0]}</dt><dd>{x[1]}</dd></div>)}</dl>
                {https((c.ins || {}).link) ? <div className="pf-ac"><Boton tono="n" href={c.ins.link}>Ir a anotarte</Boton></div> : null}
              </>
            ) : null}
          </div>
          {A.length > 1 ? (
          <div>
            <div className="pf-fx">
              <h3 className="pf-gr">Todos, {A.length}</h3>
              {meses.length > 1 ? (
                <div className="pf-fs" role="group" aria-label="Filtrar por mes">
                  <button type="button" aria-pressed={!mes} onClick={() => { setMes(''); setPag(0); }}>Toda la temporada</button>
                  {meses.map((m) => <button type="button" key={m} aria-pressed={mes === m} onClick={() => { setMes(m); setPag(0); }}>{MESES[Number(m.slice(5)) - 1].slice(0, 3)}</button>)}
                </div>
              ) : null}
            </div>
            <ul className="pf-ev">{A.slice(pag * N, pag * N + N).map((e) => fila(e))}</ul>
            {tot > 1 ? (
              <div className="pf-pg">
                <button type="button" disabled={!pag} onClick={() => setPag(pag - 1)}>Más nuevos</button>
                <span role="status">{pag + 1} de {tot}</span>
                <button type="button" disabled={pag >= tot - 1} onClick={() => setPag(pag + 1)}>Más viejos</button>
              </div>
            ) : null}
          </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function Cuando({ D }) {
  const vals = Object.values(D.cal);
  if (vals.length < 2) return null;
  const mx = Math.max(...vals);
  const tops = Object.entries(D.cal).filter(([, c]) => c === mx).map(([k]) => k.split(':').map(Number)).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  const fr = [...new Set(tops.map((x) => x[1]))];
  const fuerte = fr.length === 1 ? 'los ' + yLos(tops.map((x) => DIAS_PL[x[0]])) + ' ' + EN_FRANJA[fr[0]]
    : yLos(tops.slice(0, 3).map(([d, f]) => 'los ' + DIAS_PL[d] + ' ' + EN_FRANJA[f]));
  return (
    <section className="pf-hm" aria-label="Cuándo compite">
      <div className="pf-an">
        <div><h2 className="pf-gr">Cuándo compite</h2>
          <p>Su hora fuerte: <b>{fuerte}</b>, con {pl(mx, 'evento', 'eventos')}{tops.length > 1 ? ' cada uno' : ''}. En tu hora.</p></div>
        <table>
          <caption className="pf-ocu">Cuántos eventos hizo cada día y a qué hora</caption>
          <thead><tr><td />{DIAS.map((d) => <th scope="col" key={d} aria-label={d}><span>{d[0]}</span><span>{d.slice(1)}</span></th>)}</tr></thead>
          <tbody>{FRANJAS.map((fn, f) => (
            <tr key={fn}><th scope="row">{fn}</th>
              {DIAS.map((d, i) => { const n = D.cal[i + ':' + f] || 0; return <td key={d} style={{ '--o': n / mx }} className={n / mx > 0.6 ? 'pf-f' : ''}>{n || ''}</td>; })}
            </tr>
          ))}</tbody>
        </table>
      </div>
    </section>
  );
}

function SuGente({ liga, sv, D, ir }) {
  const camp = masComun(D.titulos).slice(0, 8);
  const fiel = masComun(D.gente).slice(0, 5);
  const org = ((liga.d.agenda || {})[sv] || []).filter((x) => x[1] > 0).slice(0, 5);
  const mm = liga.d.mult || {};
  const par = liga.pre ? null : ((mm.guerra || {}).pares || []).find((p) => p.includes(sv));
  const orden = Object.values(liga.svs).filter((s) => s.tier || s.sv === sv).sort((a, b) => (b.pts || 0) - (a.pts || 0));
  const i = orden.findIndex((s) => s.sv === sv);
  const rival = par ? (par[0] === sv ? par[1] : par[0]) : (orden[i - 1] || orden[i + 1] || {}).sv;
  const a = D.stats(sv);
  const b = rival && liga.svs[rival] ? D.stats(rival) : null;
  const vs = b ? [['Puntos', a.pts, b.pts, num], ['Eventos', a.ev, b.ev, String], ['Raperos', a.gente, b.gente, String], ['Por evento', a.prom, b.prom, coma],
    ['El más lleno', a.mayor, b.mayor, String], ['Miembros', a.miembros, b.miembros, num]].filter((f) => f[1] || f[2]) : [];
  const hay = D.deb.length >= MIN_NUEVOS;
  const pct = hay ? Math.round((100 * D.volvio.length) / D.deb.length) : 0;
  const pctL = D.debL.length ? Math.round((100 * D.volvioL.length) / D.debL.length) : 0;
  const lista = (xs, uno) => (
    <ol className="pf-ca3">{xs.map(([k, c], j) => (
      <li key={k} className={uno && !j ? 'pf-uno' : ''}>
        {liga.existe(k) ? (
          <button type="button" onClick={() => ir('r/' + encodeURIComponent(k))}><Persona k={k} n={D.nombre(k)} /><b>{D.nombre(k)}</b><strong className="pf-gr">{c}</strong></button>
        ) : <span className="pf-fijo"><Persona k="" n={D.nombre(k)} /><b>{D.nombre(k)}</b><strong className="pf-gr">{c}</strong></span>}
      </li>
    ))}</ol>
  );
  if (!camp.length && fiel.length < 2 && !vs.length) return null;
  return (
    <section className="pf-gn2" aria-label="Su gente">
      <div className="pf-an">
        <div className="pf-c3">
          {camp.length ? <div><h2 className="pf-gr">Los que más ganaron</h2>{lista(camp, true)}</div> : null}
          <div>
            {fiel.length >= 2 ? <><h2 className="pf-gr">Los de la casa</h2><p className="pf-ay">Los que más noches vinieron</p>{lista(fiel)}</> : null}
            {org.length ? (
              <>
                <h2 className="pf-gr">Los que organizan</h2>
                <ol className="pf-ca3">{org.map(([n, c]) => <li key={n}><span className="pf-fijo"><Persona k="" n={limpio(n)} /><b>{limpio(n)}</b><strong className="pf-gr">{c}</strong></span></li>)}</ol>
              </>
            ) : null}
          </div>
          <div className="pf-ter">
            {vs.length ? (
              <div>
                <h2 className="pf-gr">{siglaDe(sv)} contra {siglaDe(rival)}</h2>
                <p className="pf-ay">{par ? 'Su rival de esta semana' : 'El de al lado en la tabla'}, en toda la temporada</p>
                <table className="pf-cm"><tbody>{vs.map(([t, x, y, f]) => (
                  <tr key={t}><td className={x > y ? 'pf-gan' : ''}>{f(x)}</td>
                    <th scope="row">{t}<i style={{ '--w': Math.round((100 * x) / ((x + y) || 1)) + '%' }} /></th>
                    <td className={y > x ? 'pf-gan' : ''}>{f(y)}</td></tr>
                ))}</tbody></table>
                <p><button type="button" className="pf-lk" onClick={() => ir('sv/' + encodeURIComponent(siglaDe(rival)))}>Ver {siglaDe(rival)}</button></p>
              </div>
            ) : null}
            {hay ? (
              <div>
                <h2 className="pf-gr">¿Vuelven?</h2>
                <p className="pf-gc"><b className="pf-gr">{pct} %</b> de los {num(D.deb.length)} que debutaron aquí volvió a competir. En toda la Liga es el {pctL} %.</p>
                <i className="pf-br pf-ray" style={{ '--w': pct + '%', '--p': pctL + '%' }} />
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}

function Mes({ liga, sv, ir }) {
  const S = useSalon();
  if (!S || !S.cats_sv) return null;
  const hist = (S.hist || []).filter((m) => m.sv && m.sv[sv] && S.cats_sv.some(([c]) => ((((m.sv[sv].cats || {})[c] || {}).nom) || []).length));
  const abierto = !!(S.abierto && S.abierto.sv && S.abierto.sv[sv]);
  if (!hist.length && !abierto) return null;
  const m = hist[0];
  const gan = m ? S.cats_sv.map(([c, n]) => {
    const x = (m.sv[sv].cats || {})[c] || {};
    const fila = (x.nom || []).find((y) => y.op === x.gana);
    if (!fila) return null;
    const t = nomTexto(liga, c, fila);
    const cu = x.cuenta || {};
    const tot = Object.values(cu).reduce((s, v) => s + (Number(v) || 0), 0);
    return { c, n, t, votos: x.por === 'votos' && tot ? Math.round((100 * (cu[x.gana] || 0)) / tot) + ' % de ' + pl(tot, 'voto', 'votos') : '' };
  }).filter(Boolean) : [];
  if (!gan.length && !abierto) return null;
  return (
    <section className="pf-aw" aria-label="MES AWARDS">
      {ESCENAS.mes ? <img className="pf-fo" src={ESCENAS.mes} alt="" loading="lazy" /> : null}
      <div className="pf-an">
        <div className="pf-tt"><h2 className="pf-gr">MES AWARDS</h2><p>Los premios del mes, los vota la gente de {siglaDe(sv)}</p></div>
        {gan.length ? (
          <div className="pf-a3">{gan.map(({ c, n, t, votos }) => {
            const T = t.k ? 'button' : 'div';
            return (
              <T key={c} type={t.k ? 'button' : undefined} onClick={t.k ? () => ir('r/' + encodeURIComponent(t.k)) : undefined}>
                <p>{n}</p>
                {c === 'rapero' || c === 'revelacion' || t.k ? <Persona k={t.k} n={t.q} cls="pf-g" t={256} /> : null}
                <h3 className="pf-gr">{t.n}</h3>
                {votos ? <b>{votos}</b> : <span>{t.d}</span>}
              </T>
            );
          })}</div>
        ) : null}
        <p className="pf-aj">{gan.length ? <b>Así quedó {m.nombre}. </b> : null}{abierto ? 'Ya está abierta la votación de ' + S.abierto.nombre + '. ' : ''}
          <button type="button" className="pf-lk" onClick={() => ir('salon')}>{abierto ? 'Ir a votar' : 'Ver el Salón de la fama'}</button></p>
      </div>
    </section>
  );
}

function Buscados({ liga, sv, xs, ir }) {
  return (
    <section className="pf-bu" aria-label="Se busca">
      {ESCENAS.buscados ? <img className="pf-fo" src={ESCENAS.buscados} alt="" loading="lazy" /> : null}
      <div className="pf-an">
        <div className="pf-tt"><h2 className="pf-gr">Se busca en {siglaDe(sv)}</h2><button type="button" className="pf-lk" onClick={() => ir('ranking/mw')}>Cómo se cobra</button></div>
        <FilaFlechas cls="pf-bs" que="buscados">
          {xs.map((b) => {
            const pie = b.e === 'cazado' ? 'Lo cazó ' + ((b.c || {}).por || []).map((p) => liga.aka(p.n, p.k)).join(' y ')
              : b.e === 'escondio' ? 'No compitió: nadie cobró' : limpio(b.m || '');
            const T = b.k ? 'button' : 'div';
            return (
              <T key={b.k || 'n:' + b.n} type={b.k ? 'button' : undefined} className={b.e === 'cazado' || b.e === 'escondio' ? 'pf-c' : ''} onClick={b.k ? () => ir('r/' + encodeURIComponent(b.k)) : undefined}>
                <em className="pf-gr">Se busca</em><Persona k={b.k} n={b.n} t={256} />
                <b className="pf-gr">{limpio(b.n)}</b>{b.cn ? <span>{b.cn}</span> : null}
                <strong className="pf-gr">{num(b.v)}</strong>{pie ? <small>{pie}</small> : null}
              </T>
            );
          })}
        </FilaFlechas>
      </div>
    </section>
  );
}

function Muro({ liga, sv, ir }) {
  let xs = [];
  try { xs = liga.muroLimpio().filter((it) => it.tipo !== 'anuncio' && liga.svDe(it) === sv); } catch (e) { xs = []; }
  const ver = xs.map((it) => [it, liga.itemMuro(it)]).filter((x) => x[1]).slice(0, 3);
  if (!ver.length) return null;
  return (
    <section className="pf-mu" aria-label="Su muro">
      <div className="pf-an">
        <div className="pf-tt"><h2 className="pf-gr">Su muro</h2><button type="button" className="pf-lk" onClick={() => ir('publicaciones')}>{xs.length > 3 ? 'Ver las ' + xs.length : 'Ir a Publicaciones'}</button></div>
        <ul>{ver.map(([it, m]) => {
          const va = irMuro(ir, m[4]);
          const T = va ? 'button' : 'div';
          return <li key={it.id || it.t}><T type={va ? 'button' : undefined} onClick={va || undefined}><p><em>{aTarjeta(m[0])}</em> <span>{m[3]}</span></p><h3>{aTarjeta(m[1])}</h3></T></li>;
        })}</ul>
      </div>
    </section>
  );
}

function Records({ D }) {
  const ev = D.evs;
  const mayor = ev.reduce((a, b) => (b.gente > a.gente ? b : a), ev[0]);
  const sem = Object.entries(D.sem).sort((a, b) => b[1][0] - a[1][0] || b[1][1] - a[1][1])[0];
  const fiel = masComun(D.gente)[0];
  const top = masComun(D.titulos)[0];
  const xs = [
    [String(mayor.gente), 'raperos en ' + sinNom(mayor.nom), fch(mayor.iso)],
    sem && sem[1][0] > 1 ? [String(sem[1][0]), 'eventos en una semana', num(sem[1][1]) + ' participaciones, desde el lunes ' + fch(sem[0] + 'T12:00:00Z')] : null,
    D.mejorRacha > 1 ? [String(D.mejorRacha), 'días seguidos con evento', 'Su mejor racha'] : null,
    top && top[1] > 1 ? [String(top[1]), 'títulos de ' + D.nombre(top[0]), 'El que más ganó aquí'] : null,
    fiel && fiel[1] > 1 ? [String(fiel[1]), 'eventos de ' + D.nombre(fiel[0]), 'El que más vino'] : null,
  ].filter(Boolean);
  return (
    <section className="pf-rd" aria-label="Sus récords">
      <div className="pf-an"><h2 className="pf-gr">Sus récords</h2>
        <dl className={xs.length > 3 ? 'pf-c5' : ''}>{xs.map((x) => <div key={x[1]}><dd className="pf-gr">{x[0]}</dd><dt><b>{x[1]}</b>{x[2]}</dt></div>)}</dl></div>
    </section>
  );
}

export default function PerfilServidor({ liga, sv: sv0, ir }) {
  usarCss('n-perfiles-entidad', css);
  const sv = liga.codigo(sv0);
  const P = usePerfiles();
  const D = useSvDatos(liga, sv, P);
  const [sinFondo, setSinFondo] = useState(false);
  const s = liga.svs[sv];
  if (!s) return <Vacio titulo="Ese servidor no está" texto="No hay ningún servidor con esa sigla en la Liga." boton={{ texto: 'Ver los servidores', tono: 'v', onClick: () => ir('socios') }} />;
  const sigla = siglaDe(sv);
  const nombre = limpio(s.nombre || sigla);
  const ideal = limpio((P && P.ideal && (P.ideal[sv] || P.ideal[sigla])) || s.ideal || '');
  const fondo = /^https:\/\//.test(s.banner || '') ? s.banner : ESCENAS.sv(sv);
  const gente = liga.oficiales().filter((f) => f.sv === sv)
    .sort((a, b) => (b.osv || 0) - (a.osv || 0) || (a.pos || 999) - (b.pos || 999)).slice(0, 10);
  const buscados = ((liga.d.mw || {}).b || []).filter((b) => b.sv === sv);
  const pa = D ? masComun(D.paises).slice(0, 4).map((x) => x[0]) : [];
  const tot = D ? D.evs.reduce((t, e) => t + e.gente, 0) : 0;
  const pctV = D && D.deb.length >= MIN_NUEVOS ? Math.round((100 * D.volvio.length) / D.deb.length) : null;
  const x = liga.pre ? 0 : ((liga.d.mult || {}).sv || {})[sv];
  const numeros = (s.ev || s.pts || D ? [
    s.n ? [num(s.n), 'raperos que suman'] : null,
    s.miembros ? [num(s.miembros), 'miembros'] : null,
    s.ev ? [num(s.ev), 'eventos que suman'] : null,
    D ? [coma(tot / D.evs.length), 'raperos por evento'] : null,
    D && D.titulos.size ? [String(D.titulos.size), 'campeones distintos'] : null,
    pctV != null ? [pctV + ' %', 'de los nuevos vuelve'] : null,
  ] : [
    s.miembros ? [num(s.miembros), 'miembros'] : null,
    x > 1 ? [mult(x), 'valen sus eventos'] : null,
  ]).filter(Boolean);
  const otros = Object.values(liga.svs).filter((o) => o.sv !== sv && o.tier).sort((a, b) => (b.pts || 0) - (a.pts || 0)).slice(0, 20);
  return (
    <div className="pf-e" style={{ '--sc': s.color, '--scl': claro(s.color), '--sct': luz(s.color) > .3 ? '#111' : '#fff' }}>
      <section className="pf-h pf-hs" aria-label={nombre}>
        {fondo && !sinFondo ? <img className="pf-fo" src={fondo} alt="" onError={() => setSinFondo(true)} /> : null}
        <div className="pf-an pf-sg2">
          <div className="pf-si">
            <div className="pf-sl">
              <img className="pf-lo pf-xg" src={liga.logo(sv, true)} alt="" />
              <div>
                {s.tag ? <p className="pf-tg2"><b>TAG</b>{String(s.tag).toUpperCase()}</p> : null}
                {s.tier ? <p className="pf-tr">Tier {s.tier}</p> : null}
              </div>
            </div>
            <Nomb n={nombre} />
            {s.desc ? <p className="pf-sd">{s.desc}</p> : null}
            {/* «Ideal para…» lo escribe Dlx o el dueño del servidor: sin texto, no sale */}
            {ideal ? <p className="pf-id7"><b>Ideal para</b> {ideal.replace(/^ideal para\s*/i, '')}</p> : null}
            {pa.length ? <p className="pf-pai"><span>{pa.map((c) => <Ban key={c} cc={c} />)}</span>Hay gente de {D.paises.size > pa.length ? pa.map(nombrePais).join(', ') + ' y más países' : yLos(pa.map(nombrePais))}</p> : null}
            <div className="pf-ac">
              {https(s.invita) ? <Boton tono="m" href={s.invita}>Entrar a {sigla}</Boton> : null}
              <Avisame sv={sv} />
              <Compartir ruta={'sv/' + sigla} texto={nombre + ' en Under Legends'} />
            </div>
            {(s.redes || []).length ? (
              <nav className="pf-red" aria-label="Sus redes">{s.redes.filter(([, u]) => https(u)).map(([r, u]) => <a key={r} href={u} target="_blank" rel="noopener noreferrer">{REDES_N[r] || r}</a>)}</nav>
            ) : null}
          </div>
          <EstaSemana liga={liga} sv={sv} s={s} ir={ir} />
        </div>
      </section>
      {numeros.length ? (
        <section className="pf-nu" aria-label="En números"><div className="pf-an">
          <dl>{numeros.map((n) => <div key={n[1]}><dd className="pf-gr">{n[0]}</dd><dt>{n[1]}</dt></div>)}</dl>
        </div></section>
      ) : null}
      {gente.length ? <Manda liga={liga} sv={sv} gente={gente} ir={ir} /> : null}
      {D ? (
        <>
          <Noches liga={liga} sv={sv} D={D} P={P} ir={ir} />
          <Cuando D={D} />
          <SuGente liga={liga} sv={sv} D={D} ir={ir} />
        </>
      ) : P === null ? <section className="pf-va" aria-busy="true"><div className="pf-an"><p>Cargando sus eventos…</p></div></section>
        : !s.ev ? (
          <section className="pf-va" aria-label="Su primer evento">
            {ESCENAS.vacio ? <img className="pf-fo" src={ESCENAS.vacio} alt="" loading="lazy" /> : null}
            <div className="pf-an">
              <h2 className="pf-gr">El primero que gane aquí abre la lista</h2>
              <p>{nombre} todavía no hizo un evento que sume. Con el primero, esta página empieza a llenarse sola.</p>
              <ol>
                <li><b className="pf-gr">Su campeón</b>Con su cara y la llave de esa noche</li>
                <li><b className="pf-gr">Los que mandan</b>Las tarjetas de su gente, de mayor a menor</li>
                <li><b className="pf-gr">Sus noches</b>Cuánta gente fue y quién ganó cada una</li>
              </ol>
              <div className="pf-ac"><Avisame sv={sv} /></div>
            </div>
          </section>
        ) : null}
      <Mes liga={liga} sv={sv} ir={ir} />
      {buscados.length ? <Buscados liga={liga} sv={sv} xs={buscados} ir={ir} /> : null}
      <Muro liga={liga} sv={sv} ir={ir} />
      {D ? <Records D={D} /> : null}
      {otros.length ? (
        <section className="pf-ot" aria-label="Los otros servidores">
          <div className="pf-an">
            <div className="pf-tt"><h2 className="pf-gr">{s.ev || D ? 'Los otros servidores' : 'Mientras tanto, rapea en estos'}</h2>
              <button type="button" className="pf-lk" onClick={() => ir('socios')}>Ver todos</button></div>
            <div className="pf-ow">{otros.map((o) => (
              <button type="button" key={o.sv} style={{ '--f': o.color }} onClick={() => ir('sv/' + encodeURIComponent(siglaDe(o.sv)))} aria-label={limpio(o.nombre || siglaDe(o.sv))}>
                <img className="pf-lo" src={liga.logo(o.sv)} alt="" loading="lazy" /><b className="pf-gr">{siglaDe(o.sv)}</b>
              </button>
            ))}</div>
          </div>
        </section>
      ) : null}
    </div>
  );
}
