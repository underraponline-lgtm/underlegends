// 🙋 POSTULACIONES: «Únete al equipo». Los cinco puestos (organizador, jurado, host, DJ y staff de la página), el
// formulario, a qué servidores va y cómo va lo que ya mandaste.
//
// Qué dirección abre qué:
//   #/postula  (y #/postulaciones)   la página
//   #/postula/<puesto>               con ese puesto elegido: org, jur, host, dj o web
//
// De dónde sale: `GET /api/postular` (con tu cuenta) → `{on, dra, destinos:[{g,n}], mias:[{id,puesto,t,donde}]}`, y se
// manda con `POST /api/postular {puesto, r:{exp,disp,porq,extra}, sv:[g…]}` (bot/postulaciones.js, `rutaWeb()`).
// ⚠️ EL FORMULARIO PIDE LO MISMO QUE EL DE HOY, en el servidor de DRA: tu experiencia, cuándo puedes, por qué quieres
// entrar y la pregunta del puesto. Ni un campo más: tu nombre y tu país van con tu cuenta.
// ⚠️ MIENTRAS `on` VENGA APAGADO no se dibuja un formulario que no manda nada: el botón lleva a donde hoy sí funciona,
// el canal de postulaciones de DRA. Ahí sí va la palabra «Discord»: hay que hacerlo allá.
// ⚠️ Sólo 401 es «entra con tu cuenta». Con 503 o cualquier otra falla se conserva lo que se ve y lo escrito, y se
// ofrece probar de nuevo. Lo escrito se guarda en la pestaña: si sales a entrar o a verificarte, sigue ahí.
// ⚠️ Lo que dice «Qué ganas» tiene que ser cierto hoy: es lo mismo que contesta el botón «Beneficios» de DRA.
import { useEffect, useMemo, useRef, useState } from 'react';
import { usarCss } from '../../css.js';
import css from './postula.css?inline';
import { limpio, quienMira, siglaDe } from '../../liga.js';
import { CANAL_DRA, GUILD_DRA } from '../../../../bot/postulaciones.js';
import { Boton, Escudo, Hora, escena } from '../piezas.jsx';

const W = typeof window !== 'undefined' ? window : {};
const quieto = () => !!(W.matchMedia && W.matchMedia('(prefers-reduced-motion:reduce)').matches);
/** Las escenas de la maqueta que hoy no están publicadas, con la que va mientras tanto (todas en el R2 público) */
export const ESCENAS = {
  hero: 'web/escena.webp',        // maqueta: img/ia-dragon-rosa.webp (no se usa: el dragón es de DRA)
  org: 'web/escena.webp',         // maqueta: img/po-org.webp
  jur: 'web/ia-metro.webp',       // maqueta: img/po-jur.webp
  host: 'web/ia-microfono.webp',  // maqueta: img/po-host.webp
  dj: 'web/ia-mercado.webp',      // maqueta: img/po-dj.webp
  web: 'web/ia-plaza.webp',       // maqueta: img/po-web.webp
};
const EN_DRA = 'https://discord.com/channels/' + GUILD_DRA + '/' + CANAL_DRA;

// los puestos, con las mismas preguntas que el formulario de DRA (`PUESTOS` de bot/postulaciones.js)
const PU = {
  org: { n: 'Organizador', d: 'Arma la compe y la lleva hasta el campeón', h: ['Eliges el formato, los cupos y la hora', 'La anuncias y juntas a la gente', 'Llevas la llave, el cuadro de batallas, hasta el campeón'],
    q: ['¿Cómo armarías una compe?', 'Formato, cupos, horarios y qué haces si alguien no llega'] },
  jur: { n: 'Jurado', d: 'Oye cada batalla y vota quién ganó', h: ['Oyes la batalla completa', 'Miras la técnica, el flow y las respuestas', 'Votas quién ganó'],
    q: ['¿Qué miras al votar?', 'Qué pesa más para ti y cómo desempatas'] },
  host: { n: 'Host', d: 'Presenta a los raperos y sube el ambiente', h: ['Presentas a cada rapero', 'Das los turnos', 'Mantienes arriba el ambiente'],
    q: ['¿Cómo mantienes el ambiente arriba?', 'Qué haces en un momento muerto, o si dos se pelean'] },
  dj: { n: 'DJ', d: 'Elige el beat de cada batalla', h: ['Eliges el beat de cada batalla', 'Lo pones a tiempo', 'Cuidas que no se corte'],
    q: ['¿Qué beats pones?', 'Cómo eliges el beat y desde dónde lo pasas'] },
  web: { n: 'Staff de la página', d: 'Cuida las llaves, los videos y los comentarios', h: ['Confirmas quién es quién en las llaves', 'Revisas las batallas en video', 'Corriges nombres y banderas'],
    q: ['¿Qué harías en la página?', 'Llaves, videos, nombres, comentarios, o contarle a más gente'] },
};
const ORDEN = ['org', 'jur', 'host', 'dj', 'web'];
const GANAS = [['Tu rol del puesto', 'y tu lugar en el equipo que hace los eventos'], ['Las herramientas de la Liga', 'el bot en vivo, las llaves y el panel de los eventos'],
  ['Tu trabajo, a la vista', 'los eventos que organizas, votas, presentas o musicalizas quedan en la página'], ['Una sola postulación', 'y te conocen todos los servidores que buscan gente']];
const GANAS_WEB = [['Premium', 'mientras estés ayudando en la página'], ['Tu rol de Staff Web', 'y tu lugar en el equipo de la Liga'], ['Herramientas propias', 'para arreglar llaves, nombres y videos']];
const TAREAS_WEB = ['Confirmar quién es quién en las llaves', 'Revisar las batallas en video que sube la gente', 'Corregir nombres y banderas', 'Reportar errores de la página', 'Moderar los comentarios', 'Contarle a más gente que existe'];
const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const HORAS = ['En la tarde', 'En la noche', 'En la madrugada', 'En la mañana', 'A cualquier hora'];
const ESTADO = { p: ['En revisión', ''], e: ['Te piden entrevista', 'a'], a: ['Te aceptó', 'v'], r: ['Esta vez no', 'r'], t: ['Ya tienes el rol', 'v'] };
const PREGUNTAS = [['¿Necesito experiencia?', 'No. Toca «Es mi primera vez» y sigue con lo demás.'],
  ['¿Cuántas puedo mandar?', 'Una por puesto y hasta tres al día, con diez minutos entre una y otra. Cuando te contestan, puedes mandar otra para ese puesto.'],
  ['¿Quién decide?', 'El equipo de cada servidor, no un bot. Uno puede decir que sí y otro que no.'],
  ['¿Y si me dicen que no?', 'Te avisa la campana, y puedes volver a postularte cuando quieras.'],
  ['¿Me pagan?', 'No con dinero. Lo que ganas hoy está arriba, en «Qué ganas».'],
  ['¿Tengo que estar verificado?', 'Sí. Tu postulación va con tu nombre de rapero y tu país, que salen de tu cuenta verificada. Es gratis y tarda un minuto.'],
  ['¿Quién lee lo que escribo?', 'El equipo de cada servidor que elijas. En algunos llega a su canal de postulaciones y también la ve su gente. La Liga borra lo que guarda a los 90 días.']];
const BORRADOR = 'lg:borrador:postula';
const F0 = { pri: false, exp: '', dias: [], hora: 1, porq: '', extra: {} };
const leerBorrador = () => { try { const x = JSON.parse(sessionStorage.getItem(BORRADOR) || 'null'); return x && typeof x === 'object' ? x : {}; } catch (e) { return {}; } };
const lista = (L) => (L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' y ' + L[L.length - 1]);

export default function Postula({ liga, ruta, ir }) {
  usarCss('n-postula', css);
  const r2 = liga.d.r2 || '';
  const img = (x) => (r2 && ESCENAS[x] ? r2 + '/' + ESCENAS[x] : '');
  const fondo = (x) => (img(x) ? { backgroundImage: "url('" + img(x) + "')" } : undefined);
  const yo = quienMira(), dc = yo.dc, con = !!(dc && dc.id), verificado = !!(dc && (dc.rapero || dc.clave));
  const b0 = useMemo(leerBorrador, []);
  const deRuta = PU[ruta.partes[0]] ? ruta.partes[0] : '';
  const [k, setK] = useState(deRuta || (PU[b0.k] ? b0.k : 'host'));
  const [F, setF] = useState(() => Object.assign({}, F0, b0.F && typeof b0.F === 'object' ? b0.F : {}));
  const [des, setDes] = useState(['tod', 'dra', 'yo'].includes(b0.des) ? b0.des : 'tod');
  const [mios, setMios] = useState(() => (Array.isArray(b0.sel) ? b0.sel : []));   // los que eliges tú, con «Yo elijo»
  const [D, setD] = useState(null);              // lo que contestó GET /api/postular
  const [falla, setFalla] = useState('');        // '' · 'entrar' (401) · 'red'
  const [vuelta, setVuelta] = useState(0);
  const [mal, setMal] = useState({});            // qué falta: {campo: true}
  const [msg, setMsg] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [llego, setLlego] = useState(null);      // {k, a: [nombres]} de la que acabas de mandar
  const forma = useRef(null), caja = useRef(null);
  useEffect(() => { document.title = 'Postulaciones · Under Legends'; }, []);
  useEffect(() => { if (deRuta) setK(deRuta); }, [deRuta]);
  useEffect(() => { try { sessionStorage.setItem(BORRADOR, JSON.stringify({ k, F, des, sel: mios })); } catch (e) { /* sin guardar */ } }, [k, F, des, mios]);
  useEffect(() => {
    if (!con) { setD(null); setFalla(''); return undefined; }
    let vivo = true;
    fetch('/api/postular', { credentials: 'same-origin', headers: { accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d) => { if (vivo) { setFalla(''); setD(d && d.ok ? d : null); } })
      .catch((st) => { if (vivo) setFalla(st === 401 ? 'entrar' : 'red'); });
    return () => { vivo = false; };
  }, [con, dc && dc.id, vuelta]); // eslint-disable-line react-hooks/exhaustive-deps

  const dentro = con && falla !== 'entrar';
  const on = !!(D && D.on);
  const dra = (D && D.dra) || GUILD_DRA;
  // de qué servidor de la Liga es cada destino: el número va dentro de la dirección de su logo
  const svDe = useMemo(() => {
    const m = {};
    Object.values(liga.svs).forEach((s) => { const x = /\/icons\/(\d+)\//.exec((s && s.logo) || ''); if (x) m[x[1]] = s.sv; });
    return m;
  }, [liga]);
  const destinos = useMemo(() => [{ g: dra, n: 'DRA', dra: true }].concat(((D && D.destinos) || []).filter((x) => x && x.g && x.g !== dra).map((x) => ({ g: x.g, n: limpio(x.n || '') || 'Servidor' }))), [D, dra]);
  const corto = (x) => (x.dra ? 'DRA' : svDe[x.g] ? siglaDe(svDe[x.g]) : x.n.split(' ')[0].slice(0, 9));
  const elegidos = k === 'web' ? [dra] : des === 'dra' ? [dra] : des === 'yo' ? destinos.filter((x) => mios.includes(x.g)).map((x) => x.g) : destinos.map((x) => x.g);
  const p = PU[k];
  const mias = (D && Array.isArray(D.mias) ? D.mias : []).slice().sort((a, b) => (b.t || 0) - (a.t || 0));
  const abierta = (x) => (x.donde || []).some((d) => d.estado === 'p' || d.estado === 'e');
  const enviada = mias.find((x) => x.puesto === k && abierta(x)) || null;
  const recien = llego && llego.k === k ? llego : null;
  const pon = (o) => { setF(Object.assign({}, F, o)); if (Object.keys(mal).length) setMal({}); };
  const va = (x) => (e) => { if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; e.preventDefault(); ir(x); };
  const bajar = () => { const x = caja.current; if (x) x.scrollIntoView({ block: 'start', behavior: quieto() ? 'auto' : 'smooth' }); };
  const elegir = (x, baja) => { setK(x); setMal({}); setMsg(''); if (baja) setTimeout(bajar, 30); };
  const entrar = () => { if (W.urlLogin) location.href = W.urlLogin(); };

  const mandar = (ev) => {
    ev.preventDefault();
    const disp = (F.dias.slice().sort().map((i) => DIAS[i]).join(', ') + '. ' + HORAS[F.hora] + ', hora de mi país').slice(0, 120);
    const r = { exp: F.exp.trim() || (F.pri ? 'Es mi primera vez.' : ''), disp, porq: F.porq.trim(), extra: (F.extra[k] || '').trim() };
    const falta = {};
    if (r.exp.length < 2) falta.exp = true;
    if (!F.dias.length) falta.disp = true;
    if (r.porq.length < 2) falta.porq = true;
    if (r.extra.length < 2) falta.extra = true;
    if (Object.keys(falta).length) {
      setMal(falta); setMsg('Te falta contestar lo que está marcado.');
      const x = forma.current && forma.current.querySelector(falta.exp ? '#poexp' : falta.disp ? '.po-di button' : falta.porq ? '#poporq' : '#poext');
      if (x) x.focus();
      return;
    }
    if (!elegidos.length) { setMsg('Elige al menos un servidor.'); return; }
    setOcupado(true); setMsg('');
    fetch('/api/postular', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ puesto: k, r, sv: elegidos }) })
      .then((x) => x.json().catch(() => ({})).then((d) => Object.assign({}, d, { st: x.status }))).catch(() => ({ st: 0 }))
      .then((d) => {
        setOcupado(false);
        if (d.ok) {
          setLlego({ k, a: Array.isArray(d.llego) ? d.llego.map((x) => limpio(String(x))) : [] });
          setF(Object.assign({}, F, { exp: '', porq: '', extra: Object.assign({}, F.extra, { [k]: '' }) }));
          setVuelta((v) => v + 1);
          return;
        }
        if (d.st === 401) { setFalla('entrar'); setMsg('Entra con tu cuenta para mandarla. Lo que escribiste sigue aquí.'); return; }
        if (d.error === 'faltan') { const m = {}; (d.falta || []).forEach((x) => { m[x] = true; }); setMal(m); }
        setMsg(d.error === 'apagado' ? 'Las postulaciones desde la página todavía no están abiertas. Por ahora se mandan en el servidor de DRA.'
          : d.error === 'faltan' ? 'Te falta contestar lo que está marcado.'
            : d.error === 'servidores' ? 'Elige al menos un servidor.'
              : d.error === 'dra' ? 'Para postularte tienes que estar en el servidor de DRA.'
                : d.error === 'miembro' ? 'Primero verifícate: tu postulación va con tu nombre de rapero y tu país.'
                  : d.error === 'ya' ? 'Ya tienes una postulación para este puesto esperando respuesta.'
                    : d.error === 'espera' ? 'Acabas de mandar una. Espera ' + Math.max(1, Math.ceil((d.s || 60) / 60)) + ' min para la siguiente.'
                      : d.error === 'dia' ? 'Ya mandaste tres hoy. Vuelve mañana.'
                        : d.error === 'lleno' ? 'Hay muchas postulaciones a esta hora. Prueba en un rato.'
                          : 'No se pudo mandar. Lo que escribiste sigue aquí: prueba de nuevo.');
      });
  };

  // qué va en el botón grande de arriba
  const paso = !dentro ? 'entrar' : !verificado ? 'verificar' : !D ? (falla ? 'falla' : 'carga') : !on ? 'dra' : enviada || recien ? 'enviada' : 'form';
  const boton = paso === 'entrar' ? <Boton onClick={entrar}>Entrar</Boton>
    : paso === 'verificar' ? <Boton onClick={() => ir('verificar')}>Verificarme</Boton>
      : paso === 'dra' ? <Boton href={EN_DRA} rel="noopener noreferrer">Postularme en DRA</Boton>
        : paso === 'enviada' ? <Boton onClick={bajar}>Ver la que mandaste</Boton>
          : paso === 'falla' ? <Boton onClick={() => setVuelta((v) => v + 1)}>Probar de nuevo</Boton>
            : <Boton onClick={bajar} cargando={paso === 'carga'}>{'Postularme: ' + p.n}</Boton>;
  const nota = paso === 'entrar' || paso === 'verificar' ? 'Para postularte necesitas tu cuenta verificada. Es gratis.'
    : paso === 'dra' ? 'Por ahora las postulaciones se mandan en el servidor de DRA, en Discord. Muy pronto, también desde aquí.'
      : paso === 'falla' ? 'No pudimos ver tus postulaciones. Lo que escribiste sigue aquí.'
        : 'Son cuatro preguntas cortas. ' + (k === 'web' ? 'La ve el equipo de la Liga.' : 'Tú eliges a qué servidores va.');
  const guia = (
    <div className="po-gu">
      <h2 className="gr" id="pof1"><span>Postúlate:</span> <span>{p.n}</span></h2>
      <p className="po-gt">{paso === 'dra' ? 'Hoy se manda en el servidor de DRA. Es el mismo formulario.' : 'Primero, tu cuenta. Así el equipo sabe quién eres y tú recibes la respuesta.'}</p>
      <ol>
        <li className={dentro ? 'ya' : 'va'}><b className="gr">1</b><div><h3>Entra a la Liga</h3><p>{dentro ? 'Ya entraste.' : 'Con la cuenta que usas para rapear con nosotros. Si no tienes, la creas ahí mismo, gratis.'}</p></div></li>
        <li className={!dentro ? '' : verificado ? 'ya' : 'va'}><b className="gr">2</b><div><h3>Verifícate</h3><p>{verificado ? 'Ya estás verificado.' : 'Tu nombre de rapero y tu país. Tarda un minuto.'}</p></div></li>
        <li className={paso === 'dra' ? 'va' : ''}><b className="gr">3</b><div><h3>Contesta cuatro preguntas</h3><p>Tu experiencia, cuándo puedes, por qué quieres entrar y «{p.q[0]}»</p></div></li>
      </ol>
      {boton}
    </div>
  );
  const quienes = recien && recien.a.length ? recien.a : enviada ? (enviada.donde || []).map((d) => limpio(d.n || '')) .filter(Boolean) : [];
  return (
    <main id="pom">
      <nav className="po-vol" aria-label="Dónde estás"><div className="an">
        <a className="gr" href="#/socios" aria-label="Volver a Servidores" onClick={va('socios')}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" aria-hidden="true"><path d="M21 12H4M11 4.5 3.5 12 11 19.5" /></svg><span>Servidores</span></a>
        <a className="gr" href="#/colabora" onClick={va('colabora')}>Colabora</a>
        <b className="gr" aria-current="page">Postulaciones</b>
      </div></nav>

      <section className="po-h" aria-labelledby="poh1">
        {img('hero') ? <img className="po-hf" src={img('hero')} alt="" /> : null}
        <div className="an">
          <div className="po-ht"><h1 className="gr" id="poh1">Únete al equipo</h1>
            <p>Los eventos los hace gente como tú. Elige qué te gustaría hacer. Si es tu primera vez, también te buscamos.</p></div>
          <div className="po-pu" role="group" aria-label="Los cinco puestos">
            {ORDEN.map((x) => (
              <button type="button" key={x} aria-pressed={x === k} style={fondo(x)} onClick={() => elegir(x)}>
                {mias.some((m) => m.puesto === x && abierta(m)) || (llego && llego.k === x) ? <i>Enviada</i> : null}
                <b className="gr">{PU[x].n}</b><span>{PU[x].d}</span>
              </button>
            ))}
          </div>
          <div className="po-cta">{boton}<p>{nota}</p></div>
        </div>
      </section>

      {mias.length ? (
        <section className="po-mi" aria-labelledby="pomi1"><div className="an">
          {mias.slice(0, 3).map((m, i) => (
            <div key={m.id} className={i ? 'po-otra' : undefined}>
              <div className="po-ca"><h2 className="gr" id={i ? undefined : 'pomi1'}>{i ? (PU[m.puesto] || {}).n || 'Otra postulación' : 'Tu postulación'}</h2>
                <p>Como {(PU[m.puesto] || {}).n || 'parte del equipo'}{m.t ? <>, la mandaste <Hora t={m.t} /></> : null}. Cada servidor contesta por su cuenta, y te avisa la campana.</p></div>
              <ul className="po-es">
                {(m.donde || []).map((d) => { const e = ESTADO[d.estado] || ESTADO.p, sv = d.g === dra ? 'DRA' : svDe[d.g]; return (
                  <li key={d.g} className={e[1] || undefined}>{sv && liga.svs[sv] ? <Escudo sv={sv} t={72} className="po-lo" /> : <span className="po-lo po-ini" style={{ '--z': '72px' }} aria-hidden="true">{(limpio(d.n || '') || '?').slice(0, 2).toUpperCase()}</span>}
                    <b className="gr">{d.g === dra ? 'DRA' : sv ? siglaDe(sv) : limpio(d.n || '').slice(0, 12)}</b><span>{e[0]}</span></li>); })}
              </ul>
            </div>
          ))}
        </div></section>
      ) : null}

      <section className="po-f" ref={caja} aria-labelledby="pof1"><div className="an po-fg">
        <div className="po-iz" style={fondo(k)}>
          <div><h3 className="gr" role="heading" aria-level="2">Qué haces</h3><ul>{p.h.map((x) => <li key={x}>{x}</li>)}</ul></div>
          <div><h3 className="gr">Qué ganas</h3>
            <ul className="po-ga">{(k === 'web' ? GANAS_WEB : GANAS).map(([a, b]) => <li key={a}><i aria-hidden="true" /><span><b>{a}</b>{b}</span></li>)}</ul>
            <p className="po-ej">No se paga con dinero. Si eliges varios servidores, cada uno decide por su cuenta.</p></div>
        </div>
        <div className="po-de" id="pode">
          {paso === 'enviada' ? (
            <div className="po-ok">
              <h2 className="gr" id="pof1">Ya la mandaste</h2>
              <p>Te postulaste como <b>{p.n}</b>. {quienes.length > 1 ? 'La están viendo ' + quienes.length + ' servidores.' : quienes.length ? 'La está viendo ' + quienes[0] + '.' : ''} La respuesta llega a tu campana, arriba.</p>
              <p>En diez minutos puedes postularte a otro puesto. Hasta tres al día.</p>
            </div>
          ) : paso !== 'form' ? guia : (
            <form id="pofm" ref={forma} noValidate onSubmit={mandar}>
              <h2 className="gr" id="pof1"><span>Postúlate:</span> <span>{p.n}</span></h2>
              <div className="po-ca2"><label htmlFor="poexp" className={mal.exp ? 'mal' : undefined}>Tu experiencia{F.pri ? ' (si quieres)' : ''}</label>
                <button type="button" aria-pressed={F.pri} onClick={() => pon({ pri: !F.pri })}>{F.pri ? '✓ ' : ''}Es mi primera vez</button></div>
              <textarea id="poexp" rows={2} maxLength={400} value={F.exp} onChange={(e) => pon({ exp: e.target.value })}
                placeholder={F.pri ? 'Si has rapeado o ayudado en algo, cuéntalo' : 'Dónde y cuánto tiempo: servidores, plazas, ligas'} />
              <fieldset><legend className={mal.disp ? 'mal' : undefined}>¿Cuándo puedes?</legend>
                <div className="po-di">{DIAS.map((d, i) => <button type="button" key={d} aria-pressed={F.dias.includes(i)} onClick={() => pon({ dias: F.dias.includes(i) ? F.dias.filter((x) => x !== i) : F.dias.concat(i) })}>{d}</button>)}</div>
                <label className="ocu" htmlFor="poho">A qué hora</label>
                <select id="poho" value={F.hora} onChange={(e) => pon({ hora: +e.target.value })}>{HORAS.map((h, i) => <option key={h} value={i}>{h}, hora de tu país</option>)}</select></fieldset>
              <label htmlFor="poporq" className={mal.porq ? 'mal' : undefined}>¿Por qué quieres entrar?</label>
              <textarea id="poporq" rows={2} maxLength={400} placeholder="Qué le aportarías al equipo" value={F.porq} onChange={(e) => pon({ porq: e.target.value })} />
              <label htmlFor="poext" className={mal.extra ? 'mal' : undefined}>{p.q[0]}</label>
              <textarea id="poext" rows={2} maxLength={400} placeholder={p.q[1]} value={F.extra[k] || ''} onChange={(e) => pon({ extra: Object.assign({}, F.extra, { [k]: e.target.value }) })} />
              <p className="po-nt">Tu nombre y tu país ya van con tu cuenta.</p>
            </form>
          )}
        </div>
      </div></section>

      <div className="po-pap">
        {paso === 'form' ? (
          <div className="po-dd"><div className="an" id="podd">
            <h2 className="gr">¿A quién se la mandamos?</h2>
            <div className="po-ds">
              {k === 'web' ? <p>El staff de la página trabaja con la Liga entera, así que ésta va directo a DRA, la casa de la Liga.</p>
                : [['tod', destinos.length > 1 ? 'A los ' + destinos.length + ' que buscan gente' : 'A quien busca gente', destinos.length > 1 ? 'Tienen las postulaciones abiertas' : 'Hoy sólo DRA las tiene abiertas'],
                  ['dra', 'Sólo a DRA', 'La casa de la Liga'], ['yo', 'Yo elijo', 'Toca abajo los que quieras']].filter((x) => destinos.length > 1 || x[0] === 'tod')
                  .map(([v, t, q]) => <button type="button" key={v} aria-pressed={des === v} onClick={() => { setDes(v); if (v === 'yo' && !mios.length) setMios([dra]); setMsg(''); }}><b>{t}</b><span>{q}</span></button>)}
            </div>
            <div className="po-sv" role="group" aria-label="Los servidores">
              {destinos.map((x) => { const sv = x.dra ? 'DRA' : svDe[x.g]; return (
                <button type="button" key={x.g} aria-pressed={elegidos.includes(x.g)} disabled={k === 'web'} title={x.n}
                  onClick={() => { const base = des === 'yo' ? mios : elegidos; setDes('yo'); setMios(base.includes(x.g) ? base.filter((g) => g !== x.g) : base.concat(x.g)); setMsg(''); }}>
                  {sv && liga.svs[sv] ? <Escudo sv={sv} t={56} className="po-lo" /> : <span className="po-lo po-ini" style={{ '--z': '56px' }} aria-hidden="true">{x.n.slice(0, 2).toUpperCase()}</span>}
                  <b>{corto(x)}</b><span>Busca</span>
                </button>); })}
            </div>
            <div className="po-ab">
              <div className="po-en">
                <Boton type="submit" form="pofm" cargando={ocupado}>Mandar postulación</Boton>
                <p role="alert" className={msg ? 'mal' : undefined}>{msg || (k === 'web' ? 'La lee el equipo de la Liga.' : elegidos.length ? 'La lee el equipo de ' + (elegidos.length > 1 ? 'cada uno de los ' + elegidos.length : lista(destinos.filter((x) => elegidos.includes(x.g)).map(corto))) + '. En algunos servidores llega a su canal de postulaciones y también la ve su gente.' : 'Todavía no elegiste a nadie.')}</p>
              </div>
            </div>
          </div></div>
        ) : null}
        <section className="po-pr" aria-labelledby="popr1"><div className="an">
          <h2 className="gr" id="popr1">Antes de mandarla</h2>
          <div className="po-fq">{PREGUNTAS.map(([a, b]) => <details key={a}><summary><h3>{a}</h3></summary><p>{b}</p></details>)}</div>
        </div></section>
      </div>

      <section className="po-si" aria-labelledby="posi1"><div className="an">
        <h2 className="gr" id="posi1">Qué pasa después</h2>
        <ol>
          <li><b className="gr" aria-hidden="true">1</b><h3 className="gr">La mandas</h3><p>Va con tu nombre de rapero y tu país. No hay que escribirlos otra vez.</p></li>
          <li><b className="gr" aria-hidden="true">2</b><h3 className="gr">La revisan</h3><p>Cada servidor decide la suya. Pueden pedirte una entrevista antes.</p></li>
          <li><b className="gr" aria-hidden="true">3</b><h3 className="gr">Tú eliges</h3><p>Te avisa la campana. Si te aceptan en varias comunidades, tú decides a cuáles ayudar.</p></li>
        </ol>
      </div></section>

      {on && destinos.length > 1 ? (
        <section className="po-qu" aria-labelledby="poqu1"><div className="an">
          <div className="po-ca"><h2 className="gr" id="poqu1">Quién busca gente</h2>
            <p>Estos {destinos.length} servidores tienen las postulaciones abiertas hoy. Lo tuyo lo escribes una sola vez. Cada uno las abre y las cierra cuando quiere.</p></div>
          <ul>
            {destinos.map((x) => { const sv = x.dra ? 'DRA' : svDe[x.g], s = sv && liga.svs[sv]; return (
              <li key={x.g}><button type="button" disabled={!s} onClick={() => ir('sv/' + encodeURIComponent(siglaDe(sv)))}>
                {s ? <Escudo sv={sv} t={92} className="po-lo" /> : <span className="po-lo po-ini" style={{ '--z': '92px' }} aria-hidden="true">{x.n.slice(0, 2).toUpperCase()}</span>}
                <span className="po-q1"><b className="gr">{corto(x)}</b>{s && s.tag ? <i>{limpio(s.tag)}</i> : null}</span>
                <span className="po-q2"><b>{s ? limpio(s.nombre || '') || x.n : x.n}</b>Postulaciones abiertas</span>
              </button></li>); })}
          </ul>
        </div></section>
      ) : null}

      <section className="po-we" aria-labelledby="powe1"><div className="an">
        {escena(liga, 'premium') ? <img src={escena(liga, 'premium')} alt="" /> : null}
        <div><h2 className="gr" id="powe1">Cuida la página</h2>
          <p>Mientras ayudas en la página tienes Premium. No hace falta saber programar.</p>
          <Boton tono="n" onClick={() => elegir('web', true)}>Postularme al staff de la página</Boton></div>
        <ul>{TAREAS_WEB.map((x) => <li key={x}>{x}</li>)}</ul>
      </div></section>
    </main>
  );
}
