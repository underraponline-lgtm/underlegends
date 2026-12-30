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
// ⚠️ La edad que dibuja la maqueta NO se pide: `/api/postular` no la recibe, y un dato así no se manda por otro lado.
// ⚠️ El formulario lo ve cualquiera, con o sin cuenta: al mandar sin cuenta se entra primero y lo escrito sigue ahí.
// Mientras `on` venga apagado, mandar dice que hoy se hace en el canal de postulaciones de DRA y lo enlaza.
// ⚠️ EL SUELDO (Dlx, 27/12): 500 Puntos de Tienda cada lunes desde el lunes 4 de enero y Premium mientras se cobra;
// se pausa a las cuatro semanas sin ayudar. No hay pago por evento, ni «del mes» por puesto, ni marco, ni constancia:
// en su lugar, 1.000 Puntos al mes al mejor de cada una de cuatro áreas.
// La tarjeta de staff sale de `POST /api/avisos/racha {solo:'staff'}` (bot/staff_lunes.js, `tuyo()`), con 3 eventos o más.
// ⚠️ Sólo 401 es «entra con tu cuenta». Con 503 o cualquier otra falla se conserva lo que se ve y lo escrito, y se
// ofrece probar de nuevo. Lo escrito se guarda en la pestaña: si sales a entrar o a verificarte, sigue ahí.
import { useEffect, useMemo, useRef, useState } from 'react';
import { usarCss } from '../../css.js';
import css from './postula.css?inline';
import { limpio, quienMira, siglaDe } from '../../liga.js';
import { CANAL_DRA, GUILD_DRA } from '../../../../bot/postulaciones.js';
import { Bandera, Boton, Escudo, Hora, escena } from '../piezas.jsx';
import { misSvs } from '../mis_svs.js';

const W = typeof window !== 'undefined' ? window : {};
const quieto = () => !!(W.matchMedia && W.matchMedia('(prefers-reduced-motion:reduce)').matches);
/** Las escenas de la maqueta que hoy no están publicadas, con la que va mientras tanto (todas en el R2 público) */
export const ESCENAS = {
  hero: 'web/ia-dragon-rosa.webp',
  pdt: 'web/k-pdt.webp',
  premium: 'web/k-insignia-premium.webp',
  org: 'web/po-org.webp',
  jur: 'web/po-jur.webp',
  host: 'web/po-host.webp',
  dj: 'web/po-dj.webp',
  web: 'web/po-web.webp',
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
const SUELDO = '500 Puntos de Tienda cada lunes';
// lo que ganas: [imagen de `ESCENAS` o '', título, bajada]; `0` abre «Y aparte»
const ganas = (x) => [['pdt', SUELDO, 'Desde el lunes 4 de enero. No es dinero.'], ['premium', 'Premium', 'mientras cobres tu sueldo'],
  ['staff', 'Tu tarjeta de staff', x === 'web' ? 'con tu puesto y tus ayudas' : 'con tu puesto y tus eventos'], 0]
  .concat(x === 'web' ? [['', 'Tu rol de Staff Web', 'y tu lugar en el equipo de la Liga'], ['', 'Herramientas propias', 'para arreglar llaves, nombres y videos']]
    : [['', 'Tu nombre en la página y en los videos', 'en cada evento que ayudes'], ['', '1.000 Puntos al mes', 'al mejor de cada una de las cuatro áreas del equipo']]);
// el color de la tarjeta de staff de cada puesto
const CT = { org: ['#E41373', '#fff'], jur: ['#29B298', '#030304'], host: ['#e8641b', '#030304'], dj: ['#1d63c4', '#fff'], web: ['#d9d9e0', '#030304'] };
const AREAS = [['Más constancia', 'Quien ayudó más semanas seguidas'], ['Más gente', 'Quien llenó más sus eventos'], ['Su gente vuelve', 'Los raperos repiten en sus eventos'], ['Jurado más activo', 'Quien votó más batallas']];
// qué cambia al postularte en cada servidor (los textos de la maqueta, por sigla)
const EQ = { DRA: ['Te lee la directiva', 'Si hace falta, te llaman para una entrevista.'], FFA: ['Por puesto', 'Un formulario corto para cada uno, y uno abierto a la vez.'],
  DDF: ['Tu experiencia', 'Dónde ayudaste, por qué quieres el puesto y qué días puedes.'], URB: ['Por etapas', 'Te leen, te entrevistan y haces una compe de prueba.'],
  SNK: ['Tu criterio', 'Tu experiencia y tu tiempo. Si eres jurado, cómo votas.'], FVS: ['Con entrevista', 'Qué vas a hacer para mantener tu puesto, y después hablan.'],
  DDS: ['Preguntas por puesto', 'Al organizador le piden dos ideas de eventos.'], WOF: ['Preguntas por puesto', 'Cómo armas una compe, cómo votas o qué beats pones.'],
  FDS: ['Del 1 al 10', 'Cuánto vas a estar activo, por qué tú y qué ya hiciste.'] };
const TAREAS_WEB = ['Confirmar quién es quién en las llaves', 'Revisar las batallas en video que sube la gente', 'Corregir nombres y banderas', 'Reportar errores de la página', 'Moderar los comentarios', 'Contarle a más gente que existe'];
const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const HORAS = ['En la tarde', 'En la noche', 'En la madrugada', 'En la mañana', 'A cualquier hora'];
const ESTADO = { p: ['En revisión', ''], e: ['Te piden entrevista', 'a'], a: ['Te aceptó', 'v'], r: ['Esta vez no', 'r'], t: ['Ya tienes el rol', 'v'] };
const PREGUNTAS = [['¿Necesito experiencia?', 'No. Toca «Es mi primera vez» y sigue con lo demás.'],
  ['¿Cuántas puedo mandar?', 'Una por puesto y hasta tres al día, con diez minutos entre una y otra. Cuando te contestan, puedes mandar otra para ese puesto.'],
  ['¿Quién decide?', 'El equipo de cada servidor, no un bot. Uno puede decir que sí y otro que no.'],
  ['¿Y si me dicen que no?', 'El motivo te llega sólo a ti. En ese servidor queda marcado que esta vez no.'],
  ['¿Me pagan?', 'Con Puntos de Tienda y Premium, no con dinero. Son 500 Puntos cada lunes desde el lunes 4 de enero, y es uno solo aunque ayudes en varias comunidades.'],
  ['¿Tengo que estar en el servidor?', 'No. Si eliges uno donde no estás, el bot te mete al mandarla. Te pide permiso una vez y te puedes salir cuando quieras.'],
  ['¿Y si un servidor pregunta algo más?', 'Sale sólo cuando lo eliges, y la respuesta sólo la ve su equipo.'],
  ['¿Quién lee lo que escribo?', 'El equipo de cada servidor que elijas. En algunos llega a su canal de postulaciones y también la ve su gente. La Liga borra lo que guarda a los 90 días.']];
const BORRADOR = 'lg:borrador:postula';
const F0 = { pri: false, exp: '', dias: [], hora: 1, porq: '', extra: {} };
const leerBorrador = () => { try { const x = JSON.parse(sessionStorage.getItem(BORRADOR) || 'null'); return x && typeof x === 'object' ? x : {}; } catch (e) { return {}; } };
/** El TAG de un servidor llega en mayúsculas: «Entrenamiento» */
const tagBien = (t) => { const x = limpio(t || ''); return x.charAt(0) + x.slice(1).toLowerCase(); };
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
  const [des, setDes] = useState(['tod', 'pri', 'dra', 'yo'].includes(b0.des) ? b0.des : 'tod');
  const [mios, setMios] = useState(() => (Array.isArray(b0.sel) ? b0.sel : []));   // los que eliges tú, con «Yo elijo»
  const [D, setD] = useState(null);              // lo que contestó GET /api/postular
  const [falla, setFalla] = useState('');        // '' · 'entrar' (401) · 'red'
  const [vuelta, setVuelta] = useState(0);
  const [mal, setMal] = useState({});            // qué falta: {campo: true}
  const [msg, setMsg] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [llego, setLlego] = useState(null);      // {k, a: [nombres], r} de la que acabas de mandar
  const [staff, setStaff] = useState(null);      // lo tuyo en el equipo, o null
  const [todos, setTodos] = useState(false);     // en el celular, «Quién busca gente» entero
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

  useEffect(() => {
    if (!con) { setStaff(null); return undefined; }
    let vivo = true;
    fetch('/api/avisos/racha', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ solo: 'staff' }) })
      .then((x) => (x.ok ? x.json() : null)).then((d) => { if (vivo) setStaff(d && d.staff ? d.staff : null); }).catch(() => {});
    return () => { vivo = false; };
  }, [con, dc && dc.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const dentro = con && falla !== 'entrar';
  const apagada = !!(D && !D.on);
  // 🤝 cómo le fue al bot metiéndote en los que elegiste (`unirmeTier1()` de cuenta.js, al volver de Discord)
  const [U, setU] = useState(() => W.UNIRSE || null);
  useEffect(() => { const f = () => setU(W.UNIRSE || null); W.addEventListener('lg:unirse', f); return () => W.removeEventListener('lg:unirse', f); }, []);
  const on = !!(D && D.on);
  const dra = (D && D.dra) || GUILD_DRA;
  // de qué servidor de la Liga es cada destino: el número va dentro de la dirección de su logo
  const svDe = useMemo(() => {
    const m = {};
    Object.values(liga.svs).forEach((s) => { const x = /\/icons\/(\d+)\//.exec((s && s.logo) || ''); if (x) m[x[1]] = s.sv; });
    return m;
  }, [liga]);
  // los de la Liga por tier y, dentro, los más activos: así salen todos, los que buscan y los que todavía no las abrieron
  const enLiga = useMemo(() => Object.values(liga.svs).filter((x) => x && x.tier).sort((a, b) => a.tier - b.tier || (b.pts || 0) - (a.pts || 0)).map((x) => x.sv), [liga]);
  const lugar = (sv) => { const n = enLiga.indexOf(sv); return n < 0 ? 99 : n; };
  const destinos = useMemo(() => [{ g: dra, n: 'DRA', dra: true }].concat(((D && D.destinos) || []).filter((x) => x && x.g && x.g !== dra).map((x) => ({ g: x.g, n: limpio(x.n || '') || 'Servidor', q: limpio(x.q || '') }))).sort((a, b) => (b.dra ? 1 : 0) - (a.dra ? 1 : 0) || lugar(svDe[a.g]) - lugar(svDe[b.g])), [D, dra]);
  // en la fila van todos: los que buscan se tocan, y los que todavía no las abrieron salen en gris
  const enFila = D && D.on ? destinos.concat(enLiga.filter((sv) => sv !== 'DRA' && !destinos.some((x) => svDe[x.g] === sv)).map((sv) => ({ g: '', sv }))).sort((a, b) => (b.dra ? 1 : 0) - (a.dra ? 1 : 0) || lugar(a.sv || svDe[a.g]) - lugar(b.sv || svDe[b.g])).filter((x, i, l) => x.g || i < Math.max(18, l.reduce((m, y, j) => (y.g ? j + 1 : m), 0))) : destinos;
  const corto = (x) => (x.dra ? 'DRA' : svDe[x.g] ? siglaDe(svDe[x.g]) : x.n.split(' ')[0].slice(0, 9));
  const principales = destinos.filter((x) => x.dra || (svDe[x.g] && (liga.svs[svDe[x.g]] || {}).tier === 1));
  const elegidos = k === 'web' ? [dra] : des === 'dra' ? [dra] : des === 'pri' ? principales.map((x) => x.g) : des === 'yo' ? destinos.filter((x) => mios.includes(x.g)).map((x) => x.g) : destinos.map((x) => x.g);
  const p = PU[k];
  // ✍️ la pregunta propia de cada servidor que eliges: se contesta si quieres, y sólo la ve ese servidor
  const propias = k === 'web' ? [] : destinos.filter((x) => x.q && elegidos.includes(x.g)).slice(0, 12);
  // dónde no estás todavía, de los que elegiste (sin tu lista de servidores no se sabe)
  const mis = misSvs(liga);
  const faltan = k === 'web' ? [] : destinos.filter((x) => !x.dra && svDe[x.g] && elegidos.includes(x.g) && !(mis && (mis.has(svDe[x.g]) || mis.has(siglaDe(svDe[x.g]).toUpperCase())))).map((x) => svDe[x.g]);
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
    if (!con) { entrar(); return; }
    if (apagada) { setMsg('Las postulaciones desde la página todavía no están abiertas. Por ahora se mandan en el servidor de DRA.'); return; }
    setOcupado(true); setMsg('');
    fetch('/api/postular', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ puesto: k, r, sv: elegidos, suyas: Object.fromEntries(propias.map((x) => [x.g, ((F.suyas || {})[x.g] || '').trim()]).filter((x) => x[1])) }) })
      .then((x) => x.json().catch(() => ({})).then((d) => Object.assign({}, d, { st: x.status }))).catch(() => ({ st: 0 }))
      .then((d) => {
        setOcupado(false);
        if (d.ok) {
          setLlego({ k, r, a: Array.isArray(d.llego) ? d.llego.map((x) => limpio(String(x))) : [] });
          setF(Object.assign({}, F, { exp: '', porq: '', extra: Object.assign({}, F.extra, { [k]: '' }) }));
          setVuelta((v) => v + 1);
          // y a los que elegiste donde no estás te mete el bot: pide permiso una vez, en la pantalla de Discord, y vuelve aquí
          if (faltan.length && W.unirmeTier1) W.unirmeTier1(faltan, 'postulaciones');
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
  const sv2 = (g) => (g === dra ? 'DRA' : svDe[g] || '');
  const evDe = (g) => { const x = sv2(g); return x && r2 ? { backgroundImage: "url('" + r2 + '/web/ev-' + siglaDe(x) + ".webp')" } : undefined; };
  const hecha = enviada || recien;
  // el cuadro del bot: a cuáles te mete, o cómo quedó cuando volviste de Discord
  const deSv = (xs) => (xs.length > 5 ? 'los ' + xs.length : lista(xs.map((x) => siglaDe(x))));
  const entro = U && U.res ? Object.keys(U.res).filter((x) => U.res[x] === 'ok' || U.res[x] === 'ya') : [], noPudo = U && U.res ? Object.keys(U.res).filter((x) => !entro.includes(x)) : [];
  const bot = k === 'web' ? [<b key="b">Ésta va a DRA</b>, 'Ya estás ahí: no hace falta entrar a ninguno más.']
    : U && U.cargando ? [<b key="b">Te estamos sumando</b>, 'Ya casi: no cierres la página.']
      : U && (U.error || noPudo.length) ? [<b key="b">{entro.length ? 'Entraste en ' + deSv(entro) : 'El bot no pudo meterte'}</b>, noPudo.length ? 'Falta ' + deSv(noPudo) + ': entra tú desde su página, en Servidores.' : 'Tu postulación llegó igual. Entra tú desde Servidores.']
        : entro.length ? [<b key="b">Ya estás en {deSv(entro)}</b>, 'El bot te metió al mandarla.']
          : hecha ? [<b key="b">Ya la mandaste</b>, 'Si te aceptan, desde tu campana tomas el puesto.']
            : !elegidos.length ? [<b key="b">Elige al menos uno</b>, 'Toca los servidores donde quieres ayudar.']
              : !mis && faltan.length ? [<b key="b">El bot te mete donde no estés</b>, 'Al mandarla te pide permiso una sola vez.']
                : faltan.length ? [<b key="b">El bot te mete en {faltan.length > 5 ? 'los ' + faltan.length + ' donde no estás' : deSv(faltan)}</b>, 'Al mandarla te pide permiso una sola vez.']
                  : [<b key="b">Ya estás en {elegidos.length > 1 ? 'todos' : corto(destinos.find((x) => x.g === elegidos[0]) || { n: 'ése' })}</b>, 'No hace falta entrar a ninguno más.'];
  const boton = !dentro ? <Boton onClick={entrar}>Entrar</Boton>
    : !verificado ? <Boton onClick={() => ir('cuenta/verificar')}>Verificarme</Boton>
      : hecha ? <Boton onClick={bajar}>Ver la que mandaste</Boton>
        : <Boton onClick={bajar}>{'Postularme: ' + p.n}</Boton>;
  const quienes = recien && recien.a.length ? recien.a : enviada ? (enviada.donde || []).map((d) => limpio(d.n || '')).filter(Boolean) : [];
  // tu tarjeta de staff: la tuya si ya ayudaste en tres eventos; si no, cómo será
  const esStaff = !!(staff && (staff.ev >= 3 || staff.web));
  const nombre = limpio((dc && dc.rapero) || (yo.k ? liga.nombreDe(yo.k, '') : '') || '') || 'Tu nombre';
  const fila = yo.k && liga.quienK ? liga.quienK(yo.k) : null;
  const semanas = esStaff && staff.desde ? Math.max(1, Math.round((Date.now() - Date.parse(staff.desde)) / 6048e5) || 1) : 0;
  const enDra = <a className="lk" href={EN_DRA} target="_blank" rel="noopener noreferrer">Abrir las postulaciones de DRA, en Discord</a>;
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
              <button type="button" key={x} data-k={x} aria-pressed={x === k} style={fondo(x)} onClick={() => elegir(x)}>
                {mias.some((m) => m.puesto === x && abierta(m)) || (llego && llego.k === x) ? <i>Enviada</i> : null}
                <b className="gr">{PU[x].n}</b><span>{PU[x].d}</span><em>500 Puntos de Tienda por semana</em>
              </button>
            ))}
          </div>
          <div className="po-cta">{boton}
            <p>{!dentro || !verificado ? 'Para postularte necesitas tu cuenta verificada. Es gratis.' : 'Son cuatro preguntas cortas. ' + (k === 'web' ? 'La ve el equipo de la Liga.' : 'Tú eliges a qué servidores va.')}
              <b>El equipo cobra con Puntos de Tienda y Premium, no con dinero.</b></p></div>
        </div>
      </section>

      {mias.length ? (
        <section className="po-mi" aria-labelledby="pomi1"><div className="an">
          {mias.slice(0, 3).map((m, i) => (
            <div key={m.id} className={i ? 'po-otra' : undefined}>
              <div className="po-ca"><h2 className="gr" id={i ? undefined : 'pomi1'}>{(m.donde || []).some((d) => d.estado === 'a' || d.estado === 't') ? 'Te aceptaron' : 'Tu postulación'}</h2>
                <p>Como {(PU[m.puesto] || {}).n || 'parte del equipo'}{m.t ? <>, la mandaste <Hora t={m.t} /></> : null}. Cada servidor contesta por su cuenta, y te avisa la campana.</p></div>
              <ul className="po-es">
                {(m.donde || []).map((d) => { const e = ESTADO[d.estado] || ESTADO.p, sv = sv2(d.g); return (
                  <li key={d.g} className={e[1] || undefined} style={evDe(d.g)}>{sv && liga.svs[sv] ? <Escudo sv={sv} t={72} className="po-lo" /> : <span className="po-lo po-ini" style={{ '--z': '72px' }} aria-hidden="true">{(limpio(d.n || '') || '?').slice(0, 2).toUpperCase()}</span>}
                    <b className="gr">{sv ? siglaDe(sv) : limpio(d.n || '').slice(0, 12)}</b><span>{e[0]}</span></li>); })}
              </ul>
            </div>
          ))}
        </div></section>
      ) : null}

      <section className="po-f" ref={caja} aria-labelledby="pof1"><div className="an po-fg">
        <div className="po-iz" style={fondo(k)}>
          <div><h3 className="gr" role="heading" aria-level="2">Qué haces</h3><ul>{p.h.map((x) => <li key={x}>{x}</li>)}</ul></div>
          <div><h3 className="gr">Tu salario</h3>
            <ul className="po-ga">{ganas(k).map((z) => (!z ? <li className="po-ex" key="ex"><h3 className="gr">Y aparte</h3></li>
              : <li key={z[1]}>{z[0] === 'staff' && img(k) ? <i className="po-mt" aria-hidden="true" style={{ ...fondo(k), '--c': CT[k][0] }} /> : z[0] && img(z[0]) ? <img src={img(z[0])} alt="" /> : <i aria-hidden="true" />}<span><b>{z[1]}</b>{z[2]}</span></li>))}</ul>
            <p className="po-ej">¿No pudiste una semana? Cobras igual. Sólo se pausa si pasas cuatro semanas sin ayudar, y vuelve cuando ayudas otra vez.</p></div>
        </div>
        <div className="po-de" id="pode">
          {hecha ? (
            <>
              {recien && recien.r ? (
                <dl className="po-dl">{[['Tu experiencia', recien.r.exp], ['Cuándo puedes', recien.r.disp], ['Por qué quieres entrar', recien.r.porq], [p.q[0], recien.r.extra]].map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
              ) : null}
              <div className="po-ok">
                <h2 className="gr" id="pof1">Ya la mandaste</h2>
                <p>Te postulaste como <b>{p.n}</b>. {quienes.length > 1 ? 'La están viendo ' + quienes.length + ' servidores.' : quienes.length ? 'La está viendo ' + quienes[0] + '.' : ''} La respuesta llega a tu campana, arriba.</p>
                <p>En 10 minutos puedes postularte a otro puesto. Hasta tres al día.</p>
              </div>
            </>
          ) : !dentro || !verificado ? (
            <div className="po-gu">
              <h2 className="gr" id="pof1" tabIndex={-1}><span>Postúlate:</span> <span>{p.n}</span></h2>
              <p className="po-gt">Primero, tu cuenta. Así el equipo sabe quién eres y tú recibes la respuesta.</p>
              <ol>
                <li className={dentro ? 'ya' : 'va'}><b className="gr">1</b><div><h3>Entra a la Liga</h3><p>{dentro ? 'Ya entraste.' : 'Con la cuenta que usas para rapear con nosotros. Si no tienes, la creas ahí mismo, gratis.'}</p></div></li>
                <li className={dentro ? 'va' : undefined}><b className="gr">2</b><div><h3>Verifícate</h3><p>Tu nombre de rapero y tu país. Tarda un minuto.</p></div></li>
                <li><b className="gr">3</b><div><h3>Contesta cuatro preguntas</h3><p>Tu experiencia, cuándo puedes, por qué quieres entrar y «{p.q[0]}»</p></div></li>
              </ol>
              {boton}
            </div>
          ) : (
            <form id="pofm" ref={forma} noValidate onSubmit={mandar}>
              <h2 className="gr" id="pof1"><span>Postúlate:</span> <span>{p.n}</span></h2>
              <div className="po-ca2"><label htmlFor="poexp" className={mal.exp ? 'mal' : undefined}>Tu experiencia{F.pri ? ' (opcional)' : ''}</label>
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
            </form>
          )}
        </div>
      </div></section>

      <div className="po-pap">
        <div className="po-dd" hidden={!dentro || !verificado}><div className="an" id="podd">
          <h2 className="gr">{hecha ? (quienes.length > 1 ? 'La mandaste a ' + quienes.length : quienes.length ? 'La mandaste a ' + quienes[0] : 'Ya la mandaste') : '¿A quién se la mandamos?'}</h2>
          <div className="po-ds">
            {hecha ? <p>Cada servidor contesta por su cuenta. La respuesta llega a tu campana, arriba.</p>
              : k === 'web' ? <p>El staff de la página trabaja con la Liga entera, así que ésta va directo a DRA, la casa de la Liga.</p>
                : [['tod', destinos.length > 1 ? 'A los ' + destinos.length + ' que buscan gente' : 'A quien busca gente', destinos.length > 1 ? 'Tienen las postulaciones abiertas' : 'Hoy sólo DRA las tiene abiertas'],
                  ['pri', 'A los ' + principales.length + ' principales', lista(principales.map(corto))],
                  ['dra', 'Sólo a DRA', 'La casa de la Liga'], ['yo', 'Yo elijo', 'Toca abajo los que quieras']].filter((x) => x[0] !== 'pri' || (principales.length > 1 && principales.length < destinos.length))
                  .map(([v, t, q]) => <button type="button" key={v} aria-pressed={des === v} onClick={() => { setDes(v); if (v === 'yo' && !mios.length) setMios([dra]); setMsg(''); }}><b>{t}</b><span>{q}</span></button>)}
          </div>
          <div className="po-sv" role="group" aria-label="Los servidores">
            {enFila.map((x) => { const sv = x.g ? sv2(x.g) : x.sv; return !x.g ? (
              <button type="button" key={sv} disabled title="Todavía no las abrió" aria-label={liga.svs[sv].n + ': todavía no las abrió'}><Escudo sv={sv} t={56} className="po-lo" /><b>{siglaDe(sv)}</b></button>) : (
              <button type="button" key={x.g} aria-pressed={elegidos.includes(x.g)} disabled={k === 'web' || !!hecha} title={x.n}
                onClick={() => { const base = des === 'yo' ? mios : elegidos; setDes('yo'); setMios(base.includes(x.g) ? base.filter((g) => g !== x.g) : base.concat(x.g)); setMsg(''); }}>
                {sv && liga.svs[sv] ? <Escudo sv={sv} t={56} className="po-lo" /> : <span className="po-lo po-ini" style={{ '--z': '56px' }} aria-hidden="true">{x.n.slice(0, 2).toUpperCase()}</span>}
                <b>{corto(x)}</b><span>Busca</span>
              </button>); })}
          </div>
          <div className="po-ab">
            <div className="po-bo"><img src="/pj/ulaya.webp" alt="" width="128" height="128" loading="lazy" /><p>{bot[0]}{bot[1]}</p></div>
            <div className="po-pq">{hecha ? <p>Los servidores ven lo que escribiste arriba. Lo que te preguntó uno sólo lo ve ése.</p>
              : propias.length ? propias.map((x) => (
                <div className="po-p1" key={x.g}><label htmlFor={'popq-' + x.g}><b>{corto(x)} pregunta:</b> {x.q}</label>
                  <input id={'popq-' + x.g} type="text" maxLength={200} autoComplete="off" placeholder={'Sólo la lee el equipo de ' + corto(x)} value={(F.suyas || {})[x.g] || ''} onChange={(e) => pon({ suyas: Object.assign({}, F.suyas, { [x.g]: e.target.value }) })} /></div>
              )) : <p>Algunos servidores preguntan algo más. Los que elegiste, no.</p>}</div>
            <div className="po-en">
              {hecha ? <Boton tono="n" onClick={() => { const o = ORDEN.find((x) => x !== k && !mias.some((m) => m.puesto === x && abierta(m))) || k; elegir(o, true); }}>Ver otro puesto</Boton>
                : <Boton type="submit" form="pofm" cargando={ocupado}>{con ? 'Mandar postulación' : 'Entrar y mandarla'}</Boton>}
              <p role="alert" className={msg ? 'mal' : undefined}>{hecha ? 'En 10 minutos puedes mandar otra.' : msg ? <>{msg} {apagada ? enDra : null}</>
                : !con ? 'Entras con tu cuenta y lo que escribiste sigue aquí.'
                  : k === 'web' ? 'La lee el equipo de la Liga.' : elegidos.length ? 'La lee el equipo de ' + (elegidos.length > 1 ? 'cada uno de los ' + elegidos.length : lista(destinos.filter((x) => elegidos.includes(x.g)).map(corto))) + '. En algunos servidores llega a su canal de postulaciones y también la ve su gente.' : 'Todavía no elegiste a nadie.'}</p>
            </div>
          </div>
        </div></div>
        <section className="po-pr" aria-labelledby="popr1"><div className="an">
          <h2 className="gr" id="popr1">Antes de mandarla</h2>
          <div className="po-fq">{PREGUNTAS.map(([a, b]) => <details key={a}><summary><h3>{a}</h3></summary><p>{b}</p></details>)}</div>
        </div></section>
      </div>

      <section className="po-ts" aria-labelledby="pots1">
        <div className="an">
          <div><h2 className="gr" id="pots1">Tu tarjeta de staff</h2>
            <p>Desde que te aceptan tienes la tuya, con tu puesto y tu bandera. Es aparte de tu tarjeta de rapero.</p>
            <p>El número sube cada vez que ayudas, y nadie te lo quita.</p>
            {esStaff ? null : <i className="po-mu">Así será la tuya</i>}</div>
          <div className="po-tjs" aria-hidden="true">
            {ORDEN.map((x, i) => (
              <div key={x} className={'po-tj' + (x === k ? ' on' : '')} style={{ '--i': i, '--c': CT[x][0], '--t': CT[x][1], '--f': img(x) ? "url('" + img(x) + "')" : 'none' }}>
                <b className="n">{esStaff ? staff.ev || 0 : 0}<small>{x === 'web' ? 'ayudas' : 'eventos'}</small></b><i>Staff</i>
                {fila && fila.cc ? <Bandera cc={fila.cc} /> : null}
                <strong>{nombre}</strong><span><b>{semanas}</b> semanas</span><span><b>{esStaff ? (staff.roles || []).length || 1 : 0}</b> {esStaff && (staff.roles || []).length === 1 ? 'puesto' : 'puestos'}</span><em>{PU[x].n}</em>
              </div>
            ))}
          </div>
        </div>
        <div className="an po-mq"><h3 className="gr">Cada mes, 1.000 Puntos al mejor de cada área</h3>
          <ol>{AREAS.map(([a, b]) => <li key={a}><b className="gr">{a}</b><h4>{b}</h4><p>1.000 Puntos de Tienda, además de tu sueldo.</p></li>)}</ol></div>
      </section>

      <section className="po-si" aria-labelledby="posi1"><div className="an">
        <h2 className="gr" id="posi1">Qué pasa después</h2>
        <ol>
          <li><b className="gr" aria-hidden="true">1</b><h3 className="gr">La mandas</h3><p>Va con tu nombre de rapero y tu país. No hay que escribirlos otra vez.</p></li>
          <li><b className="gr" aria-hidden="true">2</b><h3 className="gr">La revisan</h3><p>Cada servidor decide la suya. Pueden pedirte una entrevista antes.</p></li>
          <li><b className="gr" aria-hidden="true">3</b><h3 className="gr">Tú eliges</h3><p>Te avisa la campana. Si te aceptan en varias comunidades, tú decides a cuáles ayudar.</p></li>
        </ol>
      </div></section>

      <section className="po-qu" aria-labelledby="poqu1"><div className="an">
        <div className="po-ca"><h2 className="gr" id="poqu1">Quién busca gente</h2>
          <p>{destinos.length > 1 ? 'Estos ' + destinos.length + ' servidores tienen las postulaciones abiertas hoy. Lo tuyo lo escribes una sola vez; esto es lo que cambia en cada uno.'
            : 'Hoy sólo DRA tiene las postulaciones abiertas. Cada servidor las abre y las cierra cuando quiere, y aparece aquí solo.'}</p></div>
        <ul className={(destinos.length > 1 ? '' : 'u') + (todos ? '' : ' corto')}>
          {destinos.map((x) => { const sv = sv2(x.g), s = sv && liga.svs[sv], q = (sv && EQ[siglaDe(sv)]) || ['Postulaciones abiertas', 'Lo que escribes arriba le llega a su equipo.']; return (
            <li key={x.g}><button type="button" disabled={!s} style={evDe(x.g)} onClick={() => ir('sv/' + encodeURIComponent(siglaDe(sv)))}>
              {s ? <Escudo sv={sv} t={92} className="po-lo" /> : <span className="po-lo po-ini" style={{ '--z': '92px' }} aria-hidden="true">{x.n.slice(0, 2).toUpperCase()}</span>}
              <span className="po-q1"><b className="gr">{corto(x)}</b>{s && s.tag ? <i>{tagBien(s.tag)}</i> : null}</span>
              <span className="po-q2"><b>{q[0]}</b>{q[1]}</span>
            </button></li>); })}
        </ul>
        {destinos.length > 3 ? <button type="button" className="po-ve" aria-expanded={todos} onClick={() => setTodos(!todos)}>{todos ? 'Ver menos servidores' : 'Ver los ' + destinos.length + ' servidores'}</button> : null}
      </div></section>

      <section className="po-we" aria-labelledby="powe1"><div className="an">
        {escena(liga, 'premium') ? <img src={escena(liga, 'premium')} alt="" /> : null}
        <div><h2 className="gr" id="powe1">Cuida la página</h2>
          <p>500 Puntos de Tienda cada semana, igual que los demás. No hace falta saber programar.</p>
          <Boton className="n" onClick={() => elegir('web', true)}>Postularme al staff de la página</Boton></div>
        <ul>{TAREAS_WEB.map((x) => <li key={x}>{x}</li>)}</ul>
      </div></section>
    </main>
  );
}
