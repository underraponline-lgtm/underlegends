// Verificarse (`#/cuenta/verificar`), calcada de la maqueta: tres pasos y tu tarjeta se llena con cada uno.
// El trámite es el de hoy: `verificarme()` de bot/paginas/cuenta.js y `cuentaVerificar()` del Worker; aquí sólo se dibuja
// lo que contestan (`VERIF`, aviso `lg:verif`). El CSS es `verificar_maq.css`, bajo `.su`.
// ⚠️ El país se pide sólo después de aceptar las reglas: antes el Worker no puede poner el rol.
import { useEffect, useRef, useState } from 'react';
import { enlaceGuardado } from './crews_invita.jsx';
import { usarCss } from '../../css.js';
import maq from './verificar_maq.css?inline';
import { useVerif } from '../../cuenta.jsx';
import { PAIS, limpio, num, quienMira } from '../../liga.js';
import { useMira } from '../../porque.jsx';
import { Cara, Foto } from '../piezas.jsx';
import { destino, nombrePagina, olvidaDestino } from '../puerta.js';

const W = typeof window !== 'undefined' ? window : {};
const DRA = 'https://discord.com/channels/841017460341604382';
const INVITA = 'https://discord.gg/SFVnEmVnKz';
const PASOS = ['Tu cuenta', 'Las reglas', 'Tu país'];
const COM = ['co', 'ar', 'mx', 'es', 'cl', 'pe', 've', 'ec'];
const irADiscord = () => { if (W.urlLogin) W.location.href = W.urlLogin('d'); };
const revisar = (pais) => { if (W.verificarme) W.verificarme(pais || null); else irADiscord(); };
const abre = (u) => W.open(u, '_blank', 'noopener');

// cada tropiezo dice qué pasó y tiene su salida: [paso, título, qué pasó, botón, qué hace, enlace al lado]
const ER = {
  cancelado: [1, 'No se completó', 'Cerraste la ventana antes de aceptar. No pasa nada: sin ese permiso no podemos saber quién eres ni sumarte a DRA.', 'Probar otra vez', 'entra'],
  permiso: [1, 'Falta un permiso', 'Nos dejaste ver tu nombre, pero no sumarte a DRA. Vuelve a entrar y deja marcado «unirte a servidores por ti».', 'Dar el permiso', 'entra'],
  vencido: [1, 'Se venció tu entrada', 'Pasó mucho rato desde que entraste. Es por tu seguridad. Entra otra vez y sigues donde ibas.', 'Entrar otra vez', 'entra'],
  ocupado: [1, 'Hay mucha gente entrando', 'No nos contestan ahora mismo. Lo que ya hiciste queda guardado.', 'Probar otra vez', 'mira', 'chat'],
  espera: [1, 'Respira un minuto', 'Fueron muchos intentos seguidos. Este botón se prende solo cuando pase el minuto.', 'Probar otra vez', 'mira'],
  otra: [1, 'Volviste en otro navegador', 'O pasó mucho rato. Toca otra vez desde aquí y no cambies de navegador hasta terminar.', 'Probar otra vez', 'entra', 'chat'],
  red: [1, 'Te quedaste sin internet', 'No pudimos conectarnos. Revisa tu señal: nada de lo que hiciste se perdió.', 'Probar otra vez', 'mira'],
  lleno: [1, 'No te caben más servidores', 'Tu cuenta llegó al máximo de servidores. Sal de uno que ya no uses y vuelve aquí.', 'Ya salí de uno', 'mira'],
  nodeja: [1, 'DRA no te deja entrar', 'Casi siempre es por una sanción vieja. Si crees que es un error, un admin lo mira contigo.', 'Hablar con un admin', 'admin', 'lobby'],
  entrar: [1, 'No pudimos sumarte a DRA', 'El problema es nuestro, no tuyo. Prueba en un rato o entra tú con la invitación.', 'Probar otra vez', 'mira', 'invita'],
  dra: [2, 'DRA no contesta', 'No pudimos ver si aceptaste las reglas. Suele durar menos de un minuto.', 'Revisar otra vez', 'mira', 'chat'],
  cerrado: [2, 'Hoy no estamos verificando', 'Lo apagamos un rato para arreglar algo. También puedes escribir /verificar en DRA.', 'Revisar otra vez', 'mira'],
  dos: [3, 'Tienes dos países', '', 'Abrir DRA', 'dra', 'ya'],
  nopais: [3, 'Ese país no está todavía', 'Escríbele a un admin y lo agregamos. Mientras tanto, puedes elegir otro o seguir después.', 'Elegir otro', 'otropais', 'admin'],
  rol: [3, 'No se guardó tu país', 'El problema es nuestro. Tu elección sigue aquí: toca otra vez.', 'Guardar otra vez', 'guarda'],
  revisa: [3, 'Un admin lo está mirando', 'Hay algo en tu cuenta que preferimos ver con calma, como un nombre igual al de otro rapero. No tienes que hacer nada: te avisamos en la campana.', 'Ver los eventos de hoy', 'eventos'],
  olvido: [1, 'Pediste borrar tus datos', 'Por eso esta cuenta no se verifica sola. Si quieres volver, un admin lo reabre.', 'Hablar con un admin', 'admin', 'lobby'],
};
// cómo les dice el Worker (y la vuelta de entrar) a esos mismos tropiezos
const DEL_WORKER = { cancelado: 'cancelado', discord_error: 'ocupado', permiso: 'permiso', discord: 'vencido', token: 'vencido', discord_ocupado: 'ocupado', dra: 'dra', porton: 'cerrado',
  lleno: 'lleno', no_deja: 'nodeja', entrar: 'entrar', rol: 'rol', pais: 'nopais', espera: 'espera', otra_ventana: 'otra', red: 'red' };
const LADO = { chat: ['Hacerlo desde el chat', () => abre(DRA)], lobby: ['Volver al lobby', null], admin: ['Hablar con un admin', null], invita: ['Entrar con la invitación', () => abre(INVITA)],
  ya: ['Ya dejé uno solo', () => revisar()] };

// a qué vienes: las tres respuestas del panel de DRA, cada una con lo suyo
const AH = [
  ['Ya compito', 'Mira qué hay hoy. Si nada te queda a tu hora, busca a alguien y batallen igual.', ['Eventos de hoy', 'eventos'], ['Buscar batalla', 'comunidad/rival']],
  ['Quiero empezar', 'El Evento de Nuevos es sólo para los que empiezan. Anótate y te avisamos cuando estén todos.', ['Anotarme al Evento de Nuevos', DRA + '/1516285712805265519']],
  ['Vengo a escuchar', 'Preséntate para que te conozcan y entra a un cypher, que es rapear en ronda. Nadie te obliga a tomar el micro.', ['Entrar a escuchar', DRA + '/1575818733174136842'], ['Presentarme', DRA + '/1574673466144202873']],
];
// las cuatro tarjetas: [cuál, clase, nombre, cuándo, qué dice, ya, de quién es la de ejemplo]
const CUATRO = [
  ['servidor', 'su-cs', 'Servidor', 'Al verificarte', 'Lo tuyo en el servidor donde más compites. Sale sola, aunque nunca hayas competido.', true, 'makmah'],
  ['temporada', 'su-ct', 'Temporada', 'Con el nivel 1 del Pase', 'Es gratis: dos Tareas del día o una de la semana.', false, 'makmah'],
  ['competitivo', 'su-cc', 'Competitiva', 'Con 10 eventos', 'Qué tan bien te va, no cuánto compites. Cuentan los servidores Tier 1 y 2, los más activos.', false, 'panchok'],
  ['pais', 'su-cp', 'País', 'Con 6 cruces', 'Tres contra gente de tu país y tres contra otros países. Un cruce es un uno contra uno en un evento.', false, 'oasis'],
];
const bandera = (c) => '/banderas/g/' + c + '.webp';

/** Tu primera tarjeta: gris al empezar, y se llena de abajo hacia arriba con cada paso */
function Tarjeta({ liga, paso, cc, fin, fondo, nombre }) {
  const [pasa, setPasa] = useState(false);
  const c = paso >= 3 ? cc : '';
  useEffect(() => { setPasa(true); const t = setTimeout(() => setPasa(false), 900); return () => clearTimeout(t); }, [paso, cc]);
  const texto = paso === 1 ? 'Tu primera tarjeta se llena con cada paso.' : paso === 2 ? 'Ya tiene tu nombre. Falta tu foto.'
    : paso === 3 ? (fin === 'casi' ? 'Así va a quedar.' : cc ? 'Esa es tu bandera. Guárdala y es tuya.' : 'Le falta tu bandera.') : fin === 'espera' ? 'Así va a quedar.' : '«Sin debut» se quita el día que compites.';
  const mia = paso === 4 && fin === 'lista' && liga.yo ? liga.cartaUrl(liga.yo.k, 'servidor') : '';
  return (
    <div className="vr-c">
      <div className={'vr-k' + (pasa ? ' pas' : '')} aria-hidden="true" style={{ '--r': { 1: 0, 2: 34, 3: 62, 4: 100 }[paso] + '%' }}>
        {mia ? <><img className="su-c a" src={mia} alt="" /><img className="su-c b" src={mia} alt="" /></> : (
          <>
            <img className="su-c a" src={fondo} alt="" /><img className="su-c b" src={fondo} alt="" />
            <span className="nq gr">{(paso > 1 && nombre) || 'Tu nombre'}</span>
            <span className="fz">{c ? <img className="fg" src={bandera(c)} alt="" /> : <i className="fq gr">?</i>}</span>
          </>
        )}
      </div>
      <p className="vr-cx">{texto}</p>
    </div>
  );
}

/** 👋 Quien ya compite y todavía no está verificado: se le habla por su nombre y con lo suyo. Se le decía lo mismo que a un desconocido, y
 * eran 26 de los 99 que compitieron esa semana, quince con seis eventos o más (02/01/2027) */
function YaCompites({ liga, dc }) {
  const [f] = useMira(liga, dc);
  const ev = f ? Number(f.ev) || 0 : 0;
  if (!ev) return null;
  return (
    <div className="vr-yo">
      <Cara k={f.k} n={f.n} t={60} lazy={false} />
      <div><b className="gr">{limpio(f.n)}</b><p>{'Ya compites con nosotros: ' + (ev === 1 ? '1 evento' : num(ev) + ' eventos') + ' y ' + num(f.pts) + ' puntos. Al verificarte llevas número en el Ranking y se abre todo lo tuyo.'}</p></div>
    </div>
  );
}

/** Los pasos de arriba */
function Pasos({ paso, mal }) {
  return (
    <ol className="vr-p">
      {PASOS.map((t, i) => (
        <li key={t} className={mal === i + 1 ? 'ma' : paso > i + 1 ? 'ya' : paso === i + 1 ? 'va' : undefined} aria-current={paso === i + 1 ? 'step' : undefined}>
          <i>{paso > i + 1 ? '' : i + 1}</i>{t}{paso > i + 1 ? <span className="ocu">, hecho</span> : null}
        </li>
      ))}
    </ol>
  );
}

/** Tu país: las ocho banderas de más gente y el resto en la lista */
function Elegir({ ops, cc, onCc, listo, cargando, otros }) {
  const com = ops.length > 8 ? COM.filter((c) => ops.includes(c)) : ops;
  const resto = ops.filter((c) => !com.includes(c)).sort((a, b) => (PAIS[a] || a).localeCompare(PAIS[b] || b, 'es'));
  return (
    <>
      <div className="vr-pa" role="group" aria-label="Elige tu país">
        {com.map((c) => <button key={c} type="button" aria-pressed={c === cc} onClick={() => onCc(c)}><img className="su-fl" src={bandera(c)} alt="" width="33" height="22" />{PAIS[c] || c.toUpperCase()}</button>)}
        {otros && resto.length ? (
          <select className="su-sel" aria-label="Otro país" value={com.includes(cc) ? '' : cc} onChange={(e) => onCc(e.target.value)}>
            <option value="">Otro país</option>{resto.map((c) => <option key={c} value={c}>{PAIS[c] || c.toUpperCase()}</option>)}
          </select>
        ) : null}
      </div>
      <div className="vr-a"><button type="button" className="bt" aria-disabled={!cc || cargando || undefined} onClick={() => listo()}>{cc ? 'Soy de ' + (PAIS[cc] || cc.toUpperCase()) : 'Elige tu país'}</button></div>
    </>
  );
}

function Fin({ liga, dc, ir, espera, ya, cuando }) {
  const [q, setQ] = useState(1);
  const [inv] = useState(enlaceGuardado);            // vino por el enlace de una crew: se lo devuelve ahí
  const [iba] = useState(destino);                   // tocó una página cerrada (puerta.js): ahora ya la ve
  const x = AH[q];
  const k = (liga.yo && liga.yo.k) || (dc && dc.clave) || '';
  const [copiado, setCopiado] = useState('');
  const va = (d) => (/^https/.test(d) ? abre(d) : ir(d));
  // 🚪 la salida, siempre (02/01/2027): quien volvió de Discord en otra pestaña llegaba acá sin ningún botón para entrar a la página
  const [sale, adonde] = inv ? ['Entrar a ' + inv.id, 'crew/' + encodeURIComponent(inv.id)] : iba ? ['Ir ' + nombrePagina(iba.ruta)[1], iba.a] : ['Ir al Lobby', ''];
  const comparte = () => {
    const url = liga.cartaUrl(k, 'servidor');
    if (navigator.share) { navigator.share({ title: 'Mi tarjeta de la Liga', url }).catch(() => {}); return; }
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => setCopiado('Enlace copiado')).catch(() => abre(url)); else abre(url);
  };
  return (
    <>
      <h1 className="gr">{ya ? 'Ya estás verificado' : espera ? 'Listo. Tu tarjeta está en camino' : 'Ya eres de los nuestros'}</h1>
      <p>{ya ? 'No tienes que hacer nada más. Tu perfil y tu tarjeta de Servidor salen en unos minutos, y a veces tardan hasta una hora.' : espera ? 'La estamos dibujando: ' + cuando + ' No tienes que quedarte aquí, te avisamos en la campana.' : 'Tu perfil y tu tarjeta de Servidor ya están arriba, con tu nombre y tu foto.'} ¿A qué vienes?</p>
      <div className="vr-a"><button type="button" className="bt" onClick={() => { if (!inv) olvidaDestino(); ir(adonde); }}>{sale}</button></div>
      <div className="vr-ah" role="group" aria-label="A qué vienes">{AH.map((y, i) => <button key={y[0]} type="button" className="gr" aria-pressed={i === q} onClick={() => setQ(i)}>{y[0]}</button>)}</div>
      <div className="vr-ad"><p>{x[1]}</p><div><button type="button" className="bt n" onClick={() => va(x[2][1])}>{x[2][0]}</button>{x[3] ? <button type="button" className="lk" onClick={() => va(x[3][1])}>{x[3][0]}</button> : null}</div></div>
      <div className="vr-a">
        {k && !espera ? <button type="button" className="lk" onClick={() => ir('r/' + encodeURIComponent(k))}>Ver mi perfil</button> : null}
        {k && !espera ? <button type="button" className="lk" onClick={comparte}>{copiado || 'Compartir mi tarjeta'}</button> : null}
        <button type="button" className="lk" onClick={() => ir('cuenta/servidor')}>Cambiar el servidor de mi tarjeta</button>
      </div>
    </>
  );
}

/** `puerta`: se está mostrando en lugar de una página cerrada (puerta_vista.jsx); al completarse, esa página se abre sola */
export default function Verificar({ liga, ir, puerta }) {
  usarCss('n-verificar', maq);
  const dc = quienMira().dc || null;
  const v = useVerif();
  // 🔑 ya entraste: se mira qué te falta con tu sesión, sin mandarte otra vez a Discord (02/01/2027). Casi siempre, sólo la bandera
  const dcId = (dc && dc.id) || '';
  useEffect(() => {
    if (dcId && !dc.clave && !dc.rapero && !W.VERIF && W.verificarme && !(W.verifHecha && W.verifHecha())) W.verificarme(null, true);
  }, [dcId]); // eslint-disable-line react-hooks/exhaustive-deps
  const r2 = liga.d && liga.d.r2 ? liga.d.r2 + '/web/' : '';
  // lo último que se supo antes de un tropiezo: si falla al guardar el país, tu elección sigue aquí
  const antes = useRef(null);
  useEffect(() => { if (v && !v.error && !v.cargando) antes.current = v; }, [v]);
  const [cc, setCc] = useState('');
  const [men, setMen] = useState('');
  const [otro, setOtro] = useState(false);
  const [falta, setFalta] = useState(0);
  const abrio = useRef(false);
  const pregunto = useRef(false);

  // se revisa sola al volver de aceptar las reglas: una vez por cada vez que abrió DRA
  useEffect(() => {
    const f = () => {
      if (document.visibilityState !== 'visible' || !abrio.current) return;
      abrio.current = false; pregunto.current = true;
      setTimeout(() => revisar(), 800);
    };
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, []);

  const cargando = !!(v && v.cargando);
  const er = v && v.error && !cargando ? DEL_WORKER[v.error] || 'red' : '';
  useEffect(() => {
    if (er !== 'espera') return undefined;
    setFalta(60);
    const t = setInterval(() => setFalta((n) => { if (n <= 1) clearInterval(t); return Math.max(0, n - 1); }), 1000);
    return () => clearInterval(t);
  }, [er, v]);
  useEffect(() => {
    if (cargando || !v || v.error) return;
    setMen(v.pendiente && pregunto.current ? 'Todavía no nos llega. Abre las reglas, baja hasta el final y acéptalas.' : '');
    setOtro(false);
  }, [cargando, v]);

  const listo = !!((dc && dc.rapero) || (v && v.listo));
  const hecha = !v && !listo && W.verifHecha ? W.verifHecha() : null;
  const paises = (v && v.paises) || [];
  let que = '';
  if (listo) que = 'fin';
  else if (v && v.olvido) que = 'olvido';
  else if (hecha) que = 'ya';
  else if (er && !(er === 'nopais' && otro)) que = er;
  else if (dc && cargando && v.mira && !v.enDra) que = 'mirando';
  else if (!v || v.enDra === false || (cargando && !v.enDra)) que = 'p1';
  else if (v.pendiente) que = 'p2';
  else if (v.revisa) que = 'revisa';
  else if (v.completo) que = 'espera-tarjeta';
  else if (paises.length > 1 && v.porRol) que = 'dos';
  else if (paises.length === 1 && !v.rol) que = 'casi';
  else que = 'p3';

  const E = ER[que];
  const paso = E ? E[0] : { fin: 4, ya: 4, 'espera-tarjeta': 4, mirando: dc ? 2 : 1, p1: 1, p2: 2, p3: 3, casi: 3 }[que];
  const mio = (paises.length === 1 && paises[0]) || (liga.yo && liga.yo.cc) || '';
  const pone = (t, f) => { setMen(t); f(); };
  const guarda = () => { if (!cc) { setMen('Toca tu bandera primero.'); return; } if (!cargando) pone('Poniéndole tu bandera…', () => revisar(cc)); };
  const actua = {
    entra: () => irADiscord(), mira: () => pone('Revisando…', () => (W.DC_TOKEN || dc ? revisar() : irADiscord())), admin: () => ir('soporte/cuenta'), dra: () => { abrio.current = true; abre(DRA); },
    otropais: () => { setCc(''); setOtro(true); }, guarda: () => (cc ? guarda() : revisar()), eventos: () => ir('eventos'),
  };
  const lado = E && E[5] ? LADO[E[5]] : null;
  const alLado = () => { if (E[5] === 'lobby') ir(''); else if (E[5] === 'admin') ir('soporte/cuenta'); else lado[1](); };
  const hora = v && v.vuelta && W.fmtHora ? W.fmtHora(new Date(v.vuelta)) : '';
  const cuando = v && v.corre ? 'sale en unos minutos.' : hora ? 'sale a las ' + hora + ' o un rato después.' : 'tarda de unos minutos a una hora.';
  const nombre = dc && dc.n ? limpio(dc.n) : '';
  const base = (v && v.opciones) || (antes.current && antes.current.opciones) || Object.keys(PAIS);
  const ops = paises.length > 1 && !v.porRol ? paises : base;

  const caja = useRef(null);
  const primera = useRef(true);
  useEffect(() => {
    if (primera.current) { primera.current = false; return; }
    const h = caja.current && caja.current.querySelector('h1');
    if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  }, [que]);

  let cuerpo;
  if (que === 'fin' || que === 'espera-tarjeta') cuerpo = <Fin liga={liga} dc={dc} ir={ir} espera={que !== 'fin'} cuando={cuando} />;
  else if (que === 'ya') cuerpo = <Fin liga={liga} dc={dc} ir={ir} espera ya />;
  else if (que === 'mirando') {
    cuerpo = <><h1 className="gr">Un segundo{nombre ? <>, {nombre}</> : null}</h1><p role="status">Ya entraste. Estamos mirando qué te falta.</p></>;
  } else if (que === 'p1') {
    const fuera = !!(dc && v && v.enDra === false);   // se sabe que no está en DRA
    cuerpo = (
      <>
        <h1 className="gr">{dc ? 'Te falta un paso' : 'Tres pasos y tienes tu tarjeta'}</h1>
        {dc ? <p>{nombre ? <>Ya entraste, {nombre}. </> : 'Ya entraste. '}{fuera ? 'Falta sumarte a DRA, nuestra casa: tocas, aceptas y vuelves aquí.' : 'Toca y terminamos lo que te falta.'}</p>
          : <p>Entras con la misma cuenta con la que hablas en tus servidores. Si no estás en DRA, nuestra casa, te sumamos en el mismo toque.</p>}
        <div className="vr-a"><button type="button" className="bt" aria-disabled={cargando || undefined} onClick={() => { if (!cargando) pone(dc && !fuera ? 'Un segundo…' : 'Entrando y sumándote a DRA…', () => (W.DC_TOKEN || (dc && !fuera) ? revisar() : irADiscord())); }}>{fuera ? 'Sumarme a DRA' : dc ? 'Terminar' : 'Entrar'}</button><span>Gratis. Se hace una sola vez.</span></div>
        <p className="vr-m" role="status">{cargando ? 'Entrando y sumándote a DRA…' : men}</p>
      </>
    );
  } else if (que === 'p2') {
    cuerpo = (
      <>
        <h1 className="gr">Acepta las reglas y vuelve</h1>
        <p>Ya estás dentro de DRA{nombre ? ', ' + nombre : ''}. Al abrirlo te salen las reglas: acéptalas ahí y esta página se da cuenta sola.</p>
        <div className="vr-a"><button type="button" className="bt" onClick={() => { abrio.current = true; setMen('Te esperamos. Cuando vuelvas, seguimos solos.'); abre(DRA); }}>Abrir las reglas</button>
          <button type="button" className="lk" onClick={() => { if (cargando) return; pregunto.current = true; pone('Revisando…', () => revisar()); }}>Ya las acepté</button></div>
        <p className="vr-m" role="status">{cargando ? 'Revisando…' : men}</p>
      </>
    );
  } else if (que === 'casi') {
    cuerpo = (
      <>
        <h1 className="gr">Ya tienes todo</h1>
        <p>Estás en DRA y tu bandera es la de {PAIS[paises[0]] || paises[0].toUpperCase()}. Un toque y quedas verificado.</p>
        <div className="vr-a"><button type="button" className="bt" aria-disabled={cargando || undefined} onClick={() => { if (!cargando) pone('Un segundo…', () => revisar()); }}>Verificarme</button></div>
        <p className="vr-m" role="status">{men}</p>
      </>
    );
  } else if (que === 'p3') {
    const dos = paises.length > 1;
    cuerpo = (
      <>
        <h1 className="gr">{dos ? '¿Cuál es la tuya?' : '¿De dónde eres?'}</h1>
        <p>{dos ? 'Tu nombre lleva ' + (paises.length === 2 ? 'dos' : 'varias') + ' banderas y no queremos adivinar.' : puerta ? 'Ya eres de DRA: elige tu bandera y se abre todo.' : 'Compites con tu bandera, también contra otros países.'}</p>
        <Elegir ops={ops} cc={cc} onCc={(c) => { setCc(c); setMen(''); }} listo={guarda} cargando={cargando} otros={!dos} />
        <p className="vr-m" role="status">{men}</p>
      </>
    );
  } else {
    const quieto = que === 'espera' && falta > 0;
    const texto = que === 'dos' ? 'En DRA llevas el rol de ' + paises.map((c) => PAIS[c] || c.toUpperCase()).join(' y el de ') + '. Tu tarjeta lleva una sola bandera: deja puesto sólo el tuyo y vuelve.' : E[2];
    cuerpo = (
      <>
        <h1 className="gr">{E[1]}</h1><p>{texto}</p>
        <div className="vr-a"><button type="button" className="bt" aria-disabled={quieto || undefined} onClick={() => { if (!quieto) actua[E[4]](); }}>{quieto ? 'Faltan ' + falta + ' s' : E[3]}</button>
          {lado ? <button type="button" className="lk" onClick={alLado}>{lado[0]}</button> : null}</div>
        <p className="vr-m" role="status">{men}</p>
      </>
    );
  }
  return (
    <main className="su">
      <section className={'vr' + (paso === 4 ? ' fin' : '')} data-n={paso} data-e={E ? que : undefined} aria-label="Verificarte">
        <Foto className="su-bg" src={r2 ? r2 + 'ia-callejon.webp' : ''} lazy={false} />
        <div className="an">
          <Pasos paso={paso} mal={E && que !== 'revisa' ? paso : 0} />
          {dc && paso < 4 && que !== 'olvido' ? <YaCompites liga={liga} dc={dc} /> : null}
          <div className="vr-g">
            <div ref={caja} key={que} className={'vr-t' + (que === 'p3' ? ' pa' : paso === 4 ? ' li' : '')} aria-live="polite">{cuerpo}</div>
            <Tarjeta liga={liga} paso={paso} cc={cc || (paso === 4 ? mio : que === 'casi' ? paises[0] : '')} fin={que === 'fin' ? 'lista' : que === 'casi' ? 'casi' : 'espera'} fondo={r2 + 'nu-s.webp'} nombre={nombre} />
          </div>
        </div>
      </section>
      <section className="su-b su-s" aria-labelledby="vra"><div className="an">
        <div className="su-tt"><h2 className="gr" id="vra">La primera sale sola.<br />Las otras se ganan</h2><button type="button" className="lk" onClick={() => ir('tarjetas')}>Ver todas las tarjetas</button></div>
        <div className="vr-ab">{CUATRO.map((x) => (
          <div key={x[0]}><img className={'su-c ' + x[1]} src={liga.cartaUrl(x[6], x[0], true)} alt={'Tarjeta de ' + x[2]} loading="lazy" /><b className="gr">{x[2]}</b><span className={x[5] ? 'ya' : undefined}>{x[3]}</span><p>{x[4]}</p></div>
        ))}</div>
      </div></section>
      <section className="su-am su-s vr-q" aria-labelledby="vrq"><div className="an"><h2 className="gr" id="vrq">Lo que te vamos a pedir</h2>
        <div className="vr-q2">
          <div><b className="gr">Ver tu nombre y tu foto</b><p>Para saber quién eres y ponerlos en tu tarjeta.</p></div>
          <div><b className="gr">Sumarte a DRA</b><p>Es nuestro servidor: ahí están la voz, el chat y la gente. Si ya estás, este permiso no hace nada.</p></div>
          <div><b className="gr">Nada más</b><p>No leemos tus mensajes ni escribimos por ti. Los dos permisos se usan mientras te verificas y no se guardan.</p><button type="button" className="lk" onClick={() => { W.location.href = '/privacidad'; }}>Cómo se cuidan tus datos</button></div>
        </div>
        <p className="vr-q3">¿Prefieres hacerlo desde el chat? Escribe <b>/verificar</b> en DRA y es lo mismo. ¿Todavía no sabes qué es esto? <button type="button" className="lk" onClick={() => ir('entrada')}>Empieza por la entrada</button></p>
      </div></section>
    </main>
  );
}
