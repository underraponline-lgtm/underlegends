// El Changelog: todo lo que cambió, con su versión y su día. Lee el mismo `cambios.json` de siempre y abre lo mismo con un
// link (`#/cambios/4.18`). Las clases y los ids son los de la maqueta; su CSS es el de la Guía (`guia_maq.css`).
//
// ⚠️ Los textos viejos dicen palabras que ya no usamos (el nombre del chat, «jugar»): se leen corregidos, el archivo no se toca.
// ⚠️ El tema de cada versión lo saca de sus palabras (`TEMAS`): el archivo no lo trae.
import { useEffect, useMemo, useRef, useState } from 'react';
import { usarCss } from '../../css.js';
import maq from './guia_maq.css?inline';
import css from './guia.css?inline';
import { num } from '../../liga.js';
import { enlace } from '../../piezas.jsx';
import { rico, sin, plano } from './guia_util.jsx';

const W = typeof window !== 'undefined' ? window : {};
const quieto = () => !!(W.matchMedia && W.matchMedia('(prefers-reduced-motion:reduce)').matches);
const MS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const TEMAS = [['Tarjetas', /tarjeta|carta|\/card|\btag|marco|\/foto|efecto/gi], ['Eventos', /evento|llave|calendario|inscri|en vivo|\bvs\b|anunci|avisos?\b|campana/gi],
  ['Ranking', /ranking|rango|\belo\b|puntos|score|ovr|competitiv|duelo|racha|most wanted|×2|multiplicador|división|divisiones/gi], ['Ligas', /\bligas\b|copa|rapid|competencia|jornada|promo|liga de 10/gi],
  ['Tienda y Pase', /tienda|\bpase\b|drop|misi[oó]n|tarea|premium|inventario|cofre|colecci|precio/gi], ['Videos', /video|short|reel|grabad|audio|youtube|clip|beat/gi], ['Plazas', /plaza|mapa|ciudad/gi],
  ['Comunidad', /crew|publicaci|historia|comenta|felicit|invita|encuesta|perfil|salón|redes|tema/gi], ['Servidores', /servidor|socio|organizador|staff|dashboard|moder|raid|panel|tier|admin/gi],
  ['El chat', /ulaya|\bbot\b|apodo|canal|cypher|mensaje|dra\b/gi], ['La página', /página|menú|buscador|celular|carga|botón|guía|tutorial|privacidad|sesión|error|arregl/gi]];
const CAMBIA = [[/DISCORD STYLE 19/g, 'DDS 19'], [/Freestyle Discord Series( \(FDS\))?/g, 'FDS'], [/Discord Style( \(DDS\))?/g, 'DDS'], [/Discord Rap Español/g, 'DRA'], [/Twitch, Kick y Discord/g, 'Twitch y Kick'], [/Discord mismo detecta/g, 'el propio chat detecta'],
  [/la foto del chat y Discord/g, 'la foto del chat'], [/«Vincular Discord»/g, '«Vincular tu cuenta»'], [/«(Entrar|Unirme) con Discord»/g, '«$1»'], [/\*\*Entrar con Discord/g, '**Entrar'], [/([Vv])incular con mi Discord/g, '$1incular con mi cuenta'], [/(cuentas?) de Discord/g, 'cuenta'],
  [/con tu Discord/g, 'con tu cuenta'], [/con su Discord/g, 'con su cuenta'], [/con Discord/g, 'con tu cuenta'], [/cuyo Discord/g, 'cuyo chat'], [/(su|tu|Tu|Su) Discord/g, '$1 servidor'], [/(en|En) Discord/g, '$1 el chat'], [/desde Discord/g, 'desde el chat'], [/\bde Discord/g, 'del chat'], [/\bDe Discord/g, 'Del chat'],
  [/ a Discord/g, ' al chat'], [/al Discord/g, 'al chat'], [/ID del chat/g, 'ID'], [/Discord/g, 'el chat'], [/\ben juego\b/g, 'en vivo'], [/\bEN JUEGO\b/g, 'EN VIVO'], [/(^|[^\p{L}])Acá(?!\p{L})/gu, '$1Aquí'], [/(^|[^\p{L}])acá(?!\p{L})/gu, '$1aquí'], [/\bsocios\b/g, 'servidores'], [/«Vos»/g, 'Tu cuenta'], [/  +/g, ' ']];
const DECIR = { juega: 'compite', jugó: 'compitió', jugaste: 'competiste', jugar: 'competir', jugando: 'compitiendo', juegan: 'compiten', jugaron: 'compitieron', juegas: 'compites', jugado: 'competido', jugaba: 'competía', juegue: 'compita', jueguen: 'compitan', jugarse: 'disputarse', jugarlo: 'disputarlo', jugarla: 'disputarla', jugada: 'disputada', jugadas: 'disputadas', jugados: 'disputados' };
const mayus = (t) => (t ? t[0].toUpperCase() + t.slice(1) : '');
const limpia = (t) => CAMBIA.reduce((s, [a, b]) => s.replace(a, b), String(t || '')).replace(/\p{L}+/gu, (p) => { const m = p.toLowerCase(), v = DECIR[m]; return !v ? p : p === m ? v : p === mayus(m) ? mayus(v) : p; });
// sin el dibujito del principio
const lisa = (t) => t.replace(/^[^\p{L}\p{N}«*¿¡`(+/]+/u, '').replace(/^\*\*[^\p{L}\p{N}«¿¡`(+/]+/u, '**');
const cuenta = (r, t) => (t.match(r) || []).length;

/** `[{ v, t: cuándo, d: día, titulo, items, tema }]`, como vienen en el archivo (la última primero) */
function lee(L) {
  return (L || []).filter((x) => x && Array.isArray(x.items) && x.items.length).map((x) => {
    const items = x.items.map((i) => lisa(limpia(i)));
    let titulo = limpia(x.titulo);
    if (!titulo) { const m = /^(?:Arreglado: |Para organizadores: )?\**(.{8,86}?)\**[:,.;]/.exec(items[0]); titulo = mayus((m ? m[1] : items[0].slice(0, 70)).replace(/\*/g, '')); }
    const todo = items.join(' ');
    let tema = 10, mx = 0;
    TEMAS.forEach(([, r], i) => { const s = 4 * cuenta(r, titulo) + cuenta(r, todo); if (s > mx) { mx = s; tema = i; } });
    const t = x.cuando || x.dia || '';
    return { v: String(x.version), t, d: t.slice(0, 10), titulo, items, tema };
  });
}
const fecha = (s) => new Date(s.slice(0, 10) + 'T12:00:00Z');
const dia = (s) => { const d = fecha(s); return d.getUTCDate() + ' de ' + MS[d.getUTCMonth()]; };
const hor = (s) => { if (s.length < 14) return ''; const h = Number(s.slice(11, 13)); return (h % 12 || 12) + ':' + s.slice(14, 16) + (h < 12 ? ' AM' : ' PM'); };
const mes = (m) => MS[Number(m.slice(5, 7)) - 1];
const numero = (v) => { const [a, b] = String(v).split('.').map(Number); return (a || 0) * 1000 + (b || 0); };
/** La primera frase de una versión, para el renglón */
function primera(c) {
  let t = plano(c.items[0]);
  const j = t.search(/[.:] [\p{Lu}«]/u);
  if (j > 30) t = t.slice(0, j);
  return t.length > 215 ? t.slice(0, 211).replace(/\s\S*$/, '').replace(/[,;:]$/, '') + '…' : t.replace(/[.:]$/, '') + '.';
}
// lo grande de cada mes, elegido a mano; un mes sin elegir muestra las cuatro versiones con más cambios
const GRANDE = { '2026-12': ['9.53', '9.47', '9.38', '9.22'], '2026-11': ['8.60', '6.63', '6.08', '6.00'], '2026-10': ['4.01', '3.63', '1.99', '3.82'], '2026-09': ['1.53', '1.15', '1.11', '1.02'] };
const FOTO = { '2026-12': 'ia-microfono', '2026-11': 'ia-dragon-rosa', '2026-10': 'ia-luna', '2026-09': 'ia-lluvia' };
const FOTOS = ['ia-callejon', 'ia-estudio', 'ia-metro', 'ia-plaza'];

function Copia({ v }) {
  const [dijo, setDijo] = useState('');
  const copiar = async () => {
    try { await navigator.clipboard.writeText(enlace('#/cambios/' + v)); setDijo('Copiado: abre justo en la ' + v); } catch (e) { setDijo('No se pudo copiar'); }
    setTimeout(() => setDijo(''), 2200);
  };
  return <button type="button" className="lk" onClick={copiar}><span aria-live="polite">{dijo || 'Copiar el enlace de la ' + v}</span></button>;
}
const Items = ({ c }) => <ul className="gu-it">{c.items.map((t, i) => <li key={i}>{rico(t)}</li>)}</ul>;

export default function Cambios({ liga, ruta, ir }) {
  usarCss('n-guia-maq', maq);
  usarCss('n-guia', css);
  const [crudo, setCrudo] = useState(() => (Array.isArray(W.CAMBIOS) && W.CAMBIOS.length ? W.CAMBIOS : null));
  const [mal, setMal] = useState(false);
  const [vez, setVez] = useState(0);
  // la última que ya habías visto, tomada una vez al entrar
  const [antes] = useState(() => {
    if (typeof W.__cambiosVisto === 'string' && W.__cambiosVisto) return W.__cambiosVisto;
    try { return JSON.parse(localStorage.getItem('lg:cambios')) || ''; } catch (e) { return ''; }
  });
  useEffect(() => {
    if (crudo) return undefined;
    let vivo = true;
    fetch('/cambios.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d) => { if (vivo) { setCrudo((d && d.cambios) || []); setMal(false); } }).catch(() => { if (vivo) setMal(true); });
    return () => { vivo = false; };
  }, [crudo, vez]);
  const CC = useMemo(() => lee(crudo), [crudo]);
  useEffect(() => { if (CC.length) try { localStorage.setItem('lg:cambios', JSON.stringify(CC[0].v)); } catch (e) { /* sin guardar */ } }, [CC]);
  const { PD, ME, REC, pal } = useMemo(() => {
    const D = {};
    CC.forEach((c, i) => { (D[c.d] = D[c.d] || []).push(i); });
    return { PD: D, ME: Array.from(new Set(Object.keys(D).map((d) => d.slice(0, 7)))).sort().reverse(), REC: Object.entries(D).sort((a, b) => b[1].length - a[1].length)[0], pal: CC.reduce((s, c) => s + c.items.length, 0) };
  }, [CC]);
  const [m0, setMes] = useState('');
  const [tema, setTema] = useState(-1);
  const [q, setQ] = useState('');
  const [dias, setDias] = useState(5);
  const [abiertas, setAbiertas] = useState(() => new Set());
  const [enteros, setEnteros] = useState(() => new Set());
  const [va, setVa] = useState(null);     // a dónde bajar cuando la lista ya se dibujó
  const caja = useRef(null);
  const CM = m0 || ME[0] || '';
  const b = sin(q).trim().length > 1 ? sin(q).trim() : '';
  const base = useMemo(() => CC.map((c, i) => i).filter((i) => { const c = CC[i]; return b ? c.v === b || sin(c.titulo).includes(b) || c.items.some((t) => sin(plano(t)).includes(b)) : c.d.startsWith(CM); }), [CC, b, CM]);
  const L = base.filter((i) => tema < 0 || CC[i].tema === tema);
  const g = [];
  L.forEach((i) => { const d = CC[i].d, y = g.find((z) => z[0] === d); if (y) y[1].push(i); else g.push([d, [i]]); });
  if (!b) g.sort((x, y) => (x[0] < y[0] ? 1 : -1));
  const vis = g.slice(0, dias);

  const verDia = (d) => {
    setQ(''); setTema(-1); setMes(d.slice(0, 7));
    const ds = Object.keys(PD).filter((x) => x.startsWith(d.slice(0, 7))).sort().reverse();
    setDias(Math.max(5, ds.indexOf(d) + 3));
    setVa({ id: 'd-' + d });
  };
  const ver = (v) => {
    const c = CC.find((x) => x.v === v);
    if (!c) return;
    setEnteros((s) => new Set(s).add(c.d));
    setAbiertas((s) => new Set(s).add(v));
    verDia(c.d);
    setVa({ id: 'v-' + v });
  };
  const pedida = ruta.partes[0] || '';
  useEffect(() => { if (pedida && CC.length) ver(pedida); }, [pedida, CC]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!va || !caja.current) return undefined;
    const r = requestAnimationFrame(() => {
      const R = caja.current.getRootNode(), el = R.getElementById(va.id), cab = R.querySelector('.cab');
      if (el) W.scrollTo({ top: el.getBoundingClientRect().top + W.scrollY - (cab ? cab.offsetHeight : 0) - 18, behavior: quieto() ? 'auto' : 'smooth' });
    });
    return () => cancelAnimationFrame(r);
  }, [va]);
  const cambia = (S, set, k) => { const s = new Set(S); if (s.has(k)) s.delete(k); else s.add(k); set(s); };
  // abrir «los otros» de un día no mueve lo que estás mirando
  const entero = (d, e) => {
    const n = e.currentTarget, y = n.getBoundingClientRect().top;
    cambia(enteros, setEnteros, d);
    requestAnimationFrame(() => { if (n.isConnected) W.scrollBy({ top: n.getBoundingClientRect().top - y, behavior: 'instant' }); });
  };

  const r2 = liga.d.r2 ? liga.d.r2 + '/web/' : '';
  const irA = (r) => (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); ir(r); };
  const u = CC[0];
  const nuevas = antes && u ? CC.filter((c) => numero(c.v) > numero(antes)) : [];
  const otras = nuevas.length > 1 ? nuevas.slice(1, 5) : CC.slice(1, 3);
  const y0 = Number(CM.slice(0, 4)), mm = Number(CM.slice(5)) - 1, p = CM ? (new Date(Date.UTC(y0, mm, 1)).getUTCDay() + 6) % 7 : 0, nd = CM ? new Date(Date.UTC(y0, mm + 1, 0)).getUTCDate() : 0, iM = ME.indexOf(CM);
  const pasaMes = (k) => { setMes(ME[k]); setQ(''); setDias(5); };
  const todasAbiertas = vis.flatMap(([d, x]) => x.slice(0, enteros.has(d) ? 999 : 6)).map((i) => CC[i].v);
  const fila = (i) => {
    const c = CC[i], a = abiertas.has(c.v);
    return (
      <li key={c.v} className={'gu-ver' + (a ? ' ab' : '')} id={'v-' + c.v}>
        <button type="button" aria-expanded={a} onClick={() => cambia(abiertas, setAbiertas, c.v)}><b className="gr">{c.titulo}</b><span>{primera(c)}</span><small>{TEMAS[c.tema][0]}<i>{c.v}</i></small></button>
        {a ? <div><Items c={c} /><p>{[dia(c.t), hor(c.t)].filter(Boolean).join(', ')}. <Copia v={c.v} /></p></div> : null}
      </li>
    );
  };
  return (
    <main className="gu" id="gum" ref={caja} tabIndex={-1}>
      <nav className="vol" id="guvl" aria-label="Dónde estás"><div className="an">
        <a className="gr" href="#/guia" aria-label="Volver a Guía" onClick={irA('guia')}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" aria-hidden="true"><path d="M21 12H4M11 4.5 3.5 12 11 19.5" /></svg><span>Guía</span></a>
        <b className="gr" aria-current="page">Changelog</b><a className="gr" href="/privacidad.html">Privacidad</a>
      </div></nav>
      <div className="gu-pg gu-cl">
        <section className="gu-h gu-hc">{r2 ? <img className="gu-fo" src={r2 + 'ia-metro.webp'} alt="" /> : null}<div className="an">
          <div className="gu-hc1"><h1 className="gr">Changelog</h1><p>Todo lo que cambió en la página y en el chat, lo último primero.</p>
            <div id="gcul">{mal ? (
              <div className="gu-u1"><h2 className="gr">No cargaron los cambios</h2><p>Puede ser tu conexión. Lo que ya leíste no se pierde.</p><button type="button" className="bt n" id="gcrt" onClick={() => setVez((n) => n + 1)}>Probar otra vez</button></div>
            ) : u ? <>
              <div className="gu-u1"><p className="gu-ue"><b>{nuevas.length ? (nuevas.length === 1 ? '1 cambio nuevo' : nuevas.length + ' versiones nuevas') + ' desde tu última visita' : 'Lo último'}</b></p><h2 className="gr">{u.titulo}</h2><Items c={u} /><p className="gu-uf">Versión {u.v}, {dia(u.t)}. <Copia v={u.v} /></p></div>
              <ul className="gu-u2">{otras.map((c) => <li key={c.v}><button type="button" onClick={() => ver(c.v)}><b>{c.titulo}</b><span>{primera(c)}</span></button></li>)}</ul>
            </> : null}</div></div>
          {u && !mal ? (
            <div className="gu-hc2"><p className="gu-cv" id="gcve"><b className="gr">{num(CC.length)}</b> versiones y <b className="gr">{num(pal)}</b> cambios desde el {dia(CC[CC.length - 1].t)}</p>
              <div className="gu-cal" id="gcal">
                <div className="gu-cm"><button type="button" disabled={iM >= ME.length - 1} aria-label="El mes de antes" onClick={() => pasaMes(iM + 1)}>‹</button><b className="gr">{mes(CM)}</b><button type="button" disabled={iM <= 0} aria-label="El mes que sigue" onClick={() => pasaMes(iM - 1)}>›</button></div>
                <div className="gu-cg">{['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((x, i) => <b key={i}>{x}</b>)}{Array.from({ length: 42 }, (_, k) => {
                  const d = k - p + 1;
                  if (d < 1 || d > nd) return <i key={'x' + k} />;
                  const f = CM + '-' + String(d).padStart(2, '0'), n = (PD[f] || []).length;
                  return n ? <button key={'x' + k} type="button" className={'q' + (n > 29 ? 4 : n > 11 ? 3 : n > 4 ? 2 : 1)} aria-label={dia(f) + ': ' + n + (n === 1 ? ' versión' : ' versiones')} onClick={() => verDia(f)}>{d}</button> : <i key={'x' + k}>{d}</i>;
                })}</div>
                <p className="gu-cq"><span><i className="q1" />1 a 4</span><span><i className="q2" />5 a 11</span><span><i className="q3" />12 a 29</span><span><i className="q4" />30 o más</span></p>
              </div>
              <p className="gu-cr" id="gcre">Toca un día y ves qué cambió. El que más tuvo: <button type="button" className="lk" onClick={() => verDia(REC[0])}>{dia(REC[0])}, con {REC[1].length} versiones</button></p></div>
          ) : null}
        </div></section>
        {u && !mal ? <>
          <section className="gu-a gu-gm"><div className="an"><div className="gu-t"><h2 className="gr">Lo grande de cada mes</h2></div>
            <div className="gu-gg" id="gcgm">{ME.slice(0, 4).map((m, i) => {
              const G = (GRANDE[m] || []).map((v) => CC.find((c) => c.v === v)).filter(Boolean);
              const X = G.length ? G : CC.filter((c) => c.d.startsWith(m)).sort((x, y) => y.items.length - x.items.length).slice(0, 4);
              return <article key={m}>{r2 ? <img src={r2 + (FOTO[m] || FOTOS[i % 4]) + '.webp'} alt="" loading="lazy" /> : null}<h3 className="gr">{mes(m)}</h3><ul>{X.map((c) => <li key={c.v}><button type="button" onClick={() => ver(c.v)}>{c.titulo}</button></li>)}</ul></article>;
            })}</div></div></section>
          <section className="gu-b gu-li3" id="c-lista"><div className="an"><h2 className="gr">Todos los cambios</h2>
            <div className="gu-fi">
              <form className="gu-bu" id="gcbu" role="search" onSubmit={(e) => e.preventDefault()}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 21 21" /></svg><input id="gcq" type="search" autoComplete="off" enterKeyHint="search" placeholder="Busca: fondos, 8.60…" aria-label="Busca una palabra o una versión" value={q} onChange={(e) => { setQ(e.target.value); setTema(-1); setDias(5); }} /></form>
              <div className="gu-ch" id="gcme" role="group" aria-label="Qué mes">{ME.map((m) => <button key={m} type="button" aria-pressed={!b && m === CM} onClick={() => { setMes(m); setQ(''); setDias(5); }}>{mayus(mes(m))} <i>{CC.filter((c) => c.d.startsWith(m)).length}</i></button>)}</div>
            </div>
            <div className="gu-lay">
              <div className="gu-te" id="gcte" role="group" aria-label="Qué tema">{[['Todos', base.length, -1]].concat(TEMAS.map(([t], i) => [t, base.filter((x) => CC[x].tema === i).length, i])).map(([t, n, i]) => <button key={t} type="button" aria-pressed={tema === i} disabled={!n} onClick={() => { setTema(i); setDias(5); }}><span>{t}</span><i>{n}</i></button>)}</div>
              <div className="gu-ls">
                <p className="gu-lc" id="gclc" role="status"><span>{b ? (L.length ? <><b>{L.length}</b> {L.length === 1 ? 'versión habla' : 'versiones hablan'} de «{q.trim()}»</> : 'Nada dice «' + q.trim() + '». Prueba con una palabra más corta.')
                  : L.length ? <><b>{L.length}</b> {L.length === 1 ? 'versión' : 'versiones'} en {mes(CM)}{tema < 0 ? '' : ', de ' + TEMAS[tema][0]}</> : 'En ' + mes(CM) + ' no hubo nada de ' + (TEMAS[tema] || [''])[0] + '. Prueba con otro mes.'}</span>
                {L.length ? <button type="button" className="lk" id="gcab" onClick={() => { const t = todasAbiertas.every((v) => abiertas.has(v)), s = new Set(abiertas); todasAbiertas.forEach((v) => (t ? s.delete(v) : s.add(v))); setAbiertas(s); }}>{todasAbiertas.every((v) => abiertas.has(v)) ? 'Cerrar todas' : 'Abrir todas'}</button> : null}</p>
                <div id="gcls">{vis.map(([d, x]) => (
                  <section key={d} className="gu-dy" id={'d-' + d}><h3><b className="gr">{Number(d.slice(8))}</b><span>{DS[fecha(d).getUTCDay()]}<br />{mes(d)}</span></h3>
                    <ul>{x.slice(0, 6).map(fila)}{x.length > 6 ? <li className="gu-ot"><button type="button" className="lk" aria-expanded={enteros.has(d)} onClick={(e) => entero(d, e)}>{enteros.has(d) ? 'Ver menos de este día' : x.length === 7 ? 'Ver la otra de este día' : 'Ver las otras ' + (x.length - 6) + ' de este día'}</button></li> : null}{enteros.has(d) ? x.slice(6).map(fila) : null}</ul></section>
                ))}{g.length > dias ? <button type="button" className="bt k" id="gcms" onClick={() => setDias((n) => n + 6)}>Más días</button> : null}</div>
              </div>
            </div>
          </div></section>
        </> : null}
      </div>
    </main>
  );
}
