// 👤 TU CUENTA, EN LA PÁGINA NUEVA. Una barra con tres lugares —Tu perfil (lo que ven todos), Lo tuyo (sólo para ti) y
// Ajustes— y, debajo, la parte que toca. También abre el Inventario y la página del tag propio.
//
// Qué dirección abre qué (los links de hoy siguen abriendo lo mismo):
//   #/cuenta                      Tu perfil si la página de perfiles ya está; si no, Lo tuyo
//   #/cuenta/tuyo                 Lo tuyo                       (cuenta_inicio.jsx)
//   #/cuenta/publico              Tu perfil, como lo ven todos  (la página de perfiles, con tu clave)
//   #/ajustes[/<parte>]           Ajustes, con esa parte abierta (cuenta_ajustes.jsx)
//   #/cuenta/<parte de hoy>       lo mismo: perfil, fondo, crew, siguiendo, avisos, hora, privacidad, algo-mal…
//   #/cuenta/verificar            Verificarme (la pieza de hoy, sola)
//   #/inventario[/<tarjeta>[/<ranura>]]   el Inventario        (cuenta_inventario.jsx)
//   #/cuenta/tag  (o #/tag)       el tag propio                 (cuenta_tag.jsx)
//
// ⚠️ La sesión no se toca: entrar y salir son los de bot/paginas/cuenta.js (ver cuenta_util.jsx).
// ⚠️ Las partes pesadas (Ajustes y el Inventario traen las piezas de hoy) se bajan al abrirlas.
import { Component, Suspense, useEffect } from 'react';
import { usarCss } from '../../css.js';
import maq from './cuenta_maq.css?inline';
import css from './cuenta.css?inline';
import { Boton, Vacio, escena } from '../piezas.jsx';
import { DUENO, quienMira } from '../../liga.js';
import { useRoles } from '../../roles.js';
import { useSocio } from '../../panelsocio.js';
import { escenaCel } from '../../fondos.js';
import { W, entrar, useCuentaEst } from './cuenta_util.jsx';
import LoTuyo from './cuenta_inicio.jsx';
import { perezosa } from '../perezosa.js';

const Ajustes = perezosa(() => import('./cuenta_ajustes.jsx'));
// el Inventario de la maqueta es una vista de la Tienda (pase.jsx); lo que ella no trae (tu estilo de juego, la frase, los
// emblemas, la foto y la colección) sigue en el de hoy, en su dirección de siempre
const Inventario = perezosa(() => import('./cuenta_inventario.jsx'));
const Pase = perezosa(() => import('./pase.jsx'));
const DEL_DE_HOY = ['juego', 'frase', 'emblemas', 'foto', 'coleccion', 'fondo', 'principal'];
const TagPropio = perezosa(() => import('./cuenta_tag.jsx'));
const Verificar = perezosa(() => import('./verificar.jsx'));
// tu perfil, como lo ven todos: es la página de perfiles con tu clave. Si todavía no existe, la pestaña es un link
const PERFILES = import.meta.glob('./perfiles.jsx');
const Perfil = PERFILES['./perfiles.jsx'] ? perezosa(PERFILES['./perfiles.jsx']) : null;

// las partes de la cuenta de hoy (`#/cuenta/<parte>`): todas viven ahora en Ajustes
const DE_HOY = ['perfil', 'estilo', 'fondo', 'fondos', 'crew', 'siguiendo', 'servidor', 'gente', 'avisos', 'hora', 'accesibilidad',
  'instalar', 'app', 'algo-mal', 'ayuda', 'privacidad', 'introduccion', 'guia', 'novedades', 'legal', 'apariencia', 'temas', 'resumen', 'cuenta'];

/** Qué se abre: `{ v: 'per'|'tuy'|'aju'|'ver'|'inv'|'tag'|'', … }` */
function vistaDe(ruta) {
  const [a = '', b = '', c = ''] = ruta.partes || [];
  if (ruta.pagina === 'inventario') return { v: 'inv', carta: a, ranura: b };
  if (ruta.pagina === 'ajustes') return a === 'verificar' ? { v: 'ver' } : { v: 'aju', abre: a };
  if (ruta.pagina === 'tag') return { v: 'tag' };
  if (a === 'inventario') return { v: 'inv', carta: b, ranura: c };
  if (a === 'ajustes') return { v: 'aju', abre: b };
  if (a === 'tag') return { v: 'tag' };
  if (a === 'tuyo') return { v: 'tuy' };
  if (a === 'publico') return { v: 'per' };
  if (a === 'verificar') return { v: 'ver' };
  if (DE_HOY.indexOf(a) >= 0) return { v: 'aju', abre: a };
  return { v: '' };
}

/** La parte que esa dirección abre, si todavía no bajó (`perezosa.js`) */
export function antes(ruta) {
  const q = vistaDe(ruta), dc = quienMira().dc;
  const C = q.v === 'inv' ? (DEL_DE_HOY.indexOf(q.ranura) < 0 ? Pase : dc && Inventario) : q.v === 'ver' ? Verificar : q.v === 'aju' ? Ajustes
    : q.v === 'tag' ? dc && TagPropio : q.v === 'per' || (!q.v && dc && dc.clave) ? Perfil : null;
  return C ? C.falta() : null;
}

/** Una parte que falla no apaga la barra: dice qué pasó y deja seguir */
class Parte extends Component {
  constructor(p) { super(p); this.state = { roto: false }; }
  static getDerivedStateFromError() { return { roto: true }; }
  componentDidCatch(e) { console.error('[nueva:cuenta]', e); }
  componentDidUpdate(prev) { if (this.state.roto && prev.llave !== this.props.llave) this.setState({ roto: false }); }
  render() {
    if (!this.state.roto) return this.props.children;
    return this.props.resto || (
      <div className="ct-an"><Vacio titulo="No pude cargar esta parte" texto="Prueba de nuevo. Si sigue igual, vuelve en un rato." boton={{ texto: 'Recargar', onClick: () => location.reload() }} /></div>
    );
  }
}

const Espera = () => <div className="ct-an" role="status"><p className="ct-nota">Cargando…</p></div>;

/** Sin entrar: qué hay aquí y el botón. Si al volver algo falló, lo dice (`ENTRAR_ERR`, de la cañería) */
function Entra({ liga, error }) {
  const esc = escena(liga, 'escena');
  return (
    <section className="ct-ent" style={esc ? { '--ct-esc': "url('" + esc + "')" } : undefined} aria-label="Entra con tu cuenta">
      <div className="ct-an">
        <h1 className="ct-gr">Entra y esto es tuyo</h1>
        <p>Con tu cuenta ves tu puesto, tus tarjetas y tus avisos, y la página te sigue a cualquier dispositivo.</p>
        {error ? <p className="ct-er" role="alert">{error}</p> : null}
        <Boton tono="m" onClick={() => entrar()}>Entrar</Boton>
      </div>
    </section>
  );
}

export default function Cuenta({ liga, ruta, ir }) {
  const q = vistaDe(ruta);
  if (q.v === 'inv' && DEL_DE_HOY.indexOf(q.ranura) < 0) return <Suspense fallback={<main className="pz" />}><Pase liga={liga} ir={ir} ruta={Object.assign({}, ruta, { pagina: 'inventario', partes: [q.carta, q.ranura] })} /></Suspense>;
  if (q.v === 'ver') return <Suspense fallback={<main className="su" />}><Verificar liga={liga} ir={ir} /></Suspense>;
  return <TuCuenta liga={liga} ruta={ruta} ir={ir} />;
}

function TuCuenta({ liga, ruta, ir }) {
  usarCss('n-cuenta', maq + css);
  const est = useCuentaEst();
  const dc = quienMira().dc;
  const yo = liga.yo;
  const k = (yo && yo.k) || (dc && dc.clave) || '';
  const vista = vistaDe(ruta);
  const v = vista.v || (dc && k && Perfil ? 'per' : 'tuy');

  // el botón del Dashboard: el dueño y quien tiene un rol que lo abre; el panel de un servidor, su dueño (como hoy)
  const roles = ((useRoles() || {})[k] || []).map((x) => x[0]);
  const dueno = !!dc && (String(dc.id) === DUENO || roles.some((r) => ['admin', 'asistente', 'moderador', 'persona'].indexOf(r) >= 0));
  const socio = useSocio(!!dc);

  // ¿te verificaste en otra visita? Se pregunta una vez por carga (como hoy)
  const dcId = dc && dc.id;
  useEffect(() => { if (dc && !dc.rapero && !dc.clave && W.refrescarVerificado) W.refrescarVerificado(); }, [dcId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    document.title = ({ inv: 'Inventario', aju: 'Ajustes', tag: 'Tu tag', ver: 'Verificarme' }[v] || 'Tu cuenta') + ' · Under Legends';
  }, [v]);

  const svEsc = yo && yo.sv ? escenaCel(yo.sv) : '';
  const pide = v === 'tuy' || v === 'per' || v === 'inv' || v === 'tag';
  let cuerpo;
  if (!dc && pide) cuerpo = <Entra liga={liga} error={est.ENTRAR_ERR} />;
  else if (v === 'aju' || v === 'ver') cuerpo = <Ajustes liga={liga} dc={dc} ir={ir} abre={v === 'ver' ? 'verificar' : vista.abre || ''} />;
  else if (v === 'inv') cuerpo = <Inventario liga={liga} dc={dc} ir={ir} carta={vista.carta || ''} ranura={vista.ranura || ''} />;
  else if (v === 'tag') cuerpo = <TagPropio liga={liga} dc={dc} ir={ir} />;
  else if (v === 'per' && Perfil && k) {
    cuerpo = (
      <Parte llave={k} resto={<div className="ct-an"><Vacio titulo="Tu perfil" texto="Ábrelo en su página." boton={{ texto: 'Ver mi perfil', href: '#/r/' + encodeURIComponent(k) }} /></div>}>
        <Perfil liga={liga} ir={ir} ruta={{ pagina: 'r', partes: [k], q: {}, nombre: 'perfiles', vieja: '', mio: true }} />
      </Parte>
    );
  } else cuerpo = <LoTuyo liga={liga} dc={dc} ir={ir} escenaSv={svEsc} />;

  const pestana = (id, a, t, s) => (
    <button type="button" className="ct-b" aria-pressed={v === id || (id === 'tuy' && (v === 'inv' || v === 'tag')) || (id === 'aju' && v === 'ver')} onClick={() => ir(a)}>
      <b className="ct-gr">{t}</b><small>{s}</small>
    </button>
  );
  return (
    <main className="ct-pag">
      {v === 'tag' ? null : <div className="ct-ba"><div className="ct-an">
        <div className="ct-pe" role="group" aria-label="Tu cuenta">
          {Perfil && k ? pestana('per', 'cuenta/publico', 'Tu perfil', 'Lo que ven todos')
            : k ? <a href={'#/r/' + encodeURIComponent(k)}><b className="ct-gr">Tu perfil</b><small>Lo que ven todos</small></a> : null}
          {pestana('tuy', 'cuenta/tuyo', 'Lo tuyo', 'Sólo para ti')}
          {pestana('aju', 'ajustes', 'Ajustes', 'Cuenta y página')}
        </div>
        {dc ? (
          <div className="ct-mi">
            {k && v === 'per' ? <a className="ct-lk" href={'#/r/' + encodeURIComponent(k)}>Míralo como te ven los demás</a> : null}
            {socio ? <a className="ct-lk" href="#/socio">Mi servidor</a> : null}
            {dueno ? <a className="ct-lk" href="#/dashboard">Dashboard</a> : null}
          </div>
        ) : null}
      </div></div>}
      <Parte llave={v + '|' + (vista.abre || '') + '|' + (dcId || '')}>
        <Suspense fallback={<Espera />}>{cuerpo}</Suspense>
      </Parte>
    </main>
  );
}
