// MANEJAR LA CREW (la pantalla de quien lidera): «Te toca a ti» y las pestañas Invitar, Pedidos, Cómo se entra,
// Representantes, Nombre y escudo, Tarjeta de crew y Pasar o cerrar.
// Cada botón es una acción de hoy (`accionCrew()` de `web/src/crews.js`; las mismas de `crewpanel.jsx`): `link_crear`,
// `link_borrar`, `decidir`, `entrada`, `req`, `reps`, `nombre`, `desc`, `logo`, `lider` y `salir`.
import { Suspense, lazy, useEffect, useState } from 'react';
import { num } from '../../liga.js';
import { accionCrew, armarCrews, diaCrew, errorCrew, linkCrew, pedirMia, ponerModCrew, useCrews } from '../../crews.js';
import { PERMISOS, consejosCrew } from '../../crew_consejos.js';
import { codigoEscudo, delNombre, leerEscudo } from '../../escudo.jsx';
import { Boton, Cara, Vacio, useLiga } from '../piezas.jsx';
import { usePerfilesLiga } from './eventos_util.jsx';
import { ENTRADA } from './crews_lista.jsx';
import { ArmaEscudo, textoCrew } from './crews_crear.jsx';
import { PorNombre, pasarEnlace } from './crews_invita.jsx';
import { aBase64 } from '../../imagen.js';
import { Copia, EscudoCrew, ImagenEscudo, portadaCrew, aspectoCrew, cls, copiar, enLetras, entrar, nombreCrew } from './comunidad_util.jsx';

/**
 * 🃏 LA TARJETA DE CREW: el editor de quien lidera (`web/src/crewmandar.jsx`), que se baja recién al abrir la pestaña.
 * `crew`: la crew en vivo (`{ id, nombre, sigla, logo, gente, … }`), la misma que usa el resto de esta pantalla.
 */
export const TARJETA_CONECTADA = true;
const EditorCrew = lazy(() => import('../../crewmandar.jsx'));
export function LugarTarjetaCrew({ crew }) {
  const liga = useLiga();
  return <Suspense fallback={<p className="cm-mu" role="status">Cargando la tarjeta de tu crew</p>}><EditorCrew liga={liga} crew={crew} /></Suspense>;
}

const ROL = { lider: 'Líder', colider: 'Colíder', veterano: 'Veterano', miembro: 'Miembro' };
const USOS = [[1, 'Para 1'], [5, 'Para 5'], [10, 'Para 10'], [0, 'Hasta que se llene']];
const LETRAS = ['E', 'D', 'C', 'B', 'A', 'S'];
const EVENTOS = [0, 1, 5, 10, 25];
/** Una fila de `PERMISOS` en palabras: «Líder y colíder», o hasta dónde llega el colíder */
const quienPuede = ([, ...r]) => {
  const N = ['Líder', 'colíder', 'veterano', 'miembro'], s = N.filter((n, i) => r[i] === 1), h = r.findIndex((y) => typeof y === 'string');
  return (s.length < 2 ? s.join('') : s.slice(0, -1).join(', ') + ' y ' + s[s.length - 1]) + (h > 0 ? '. El ' + N[h] + ', ' + r[h].toLowerCase() : '');
};

/** Con `children` va dentro de la página de la crew, como en la maqueta: «Te toca a ti» arriba, lo de siempre en el medio y
 *  «Manejar la crew» abajo. Sin ellos es su propia pantalla (`#/crews/manejar`).
 *  `seccion`: la pestaña con la que abre, y baja hasta ella. `mod`: el id de una crew AJENA que maneja un Owner o Admin con
 *  el lápiz prendido (mods.js): ve lo de su Líder, cada acción sale como Mod y queda anotada (`MOD_ACCIONES` de bot/crews.js) */
export function ManejarCrew({ liga, ir, seccion = '', mod = '', children }) {
  const { todas, mia: mia0, miaNo, miaFallo, miaMod, miaModNo } = useCrews();
  const mia = mod ? miaMod : mia0;
  const P = usePerfilesLiga();
  const [tab, setTab] = useState(seccion || 'inv');
  const [va, setVa] = useState(false);
  const [msg, setMsg] = useState('');
  const [usos, setUsos] = useState(10);
  const [cerrar, setCerrar] = useState(false);
  const [aQuien, setAQuien] = useState('');
  const [quien, setQuien] = useState('');
  const [sacar, setSacar] = useState(false);
  const [forma, setForma] = useState(null);
  // al irse se suelta: si no, la próxima acción de TU crew saldría como Mod
  useEffect(() => { if (!mod) return undefined; ponerModCrew(mod); return () => ponerModCrew(''); }, [mod]);
  // con una pestaña pedida por la dirección se baja hasta ella, cuando ya está dibujada
  const lista = !!mia && !!todas;
  useEffect(() => {
    if (!seccion || !lista) return undefined;
    const t = setTimeout(() => { const h = document.getElementById('inicio-nuevo'), r = h && h.shadowRoot && h.shadowRoot.getElementById('cmma'); if (r) r.scrollIntoView({ block: 'start' }); }, 120);
    return () => clearTimeout(t);
  }, [seccion, lista]);
  const dc = typeof window !== 'undefined' ? window.DC : null;
  if (!dc || (!mia && miaNo)) return <section className="cm-b"><div className="an"><Vacio titulo="Entra con tu cuenta" texto="Para manejar tu crew hace falta saber quién eres." boton={{ texto: 'Entrar', onClick: () => entrar() }} /></div></section>;
  if (mod && !mia && miaModNo) return <section className="cm-b"><div className="an"><Vacio titulo="No la puedes manejar" texto={miaModNo === 'no' ? 'Tu cuenta no tiene el rol para manejar crews ajenas.' : 'No pude traer lo de esta crew. Prueba de nuevo en un rato.'} boton={{ texto: 'Ver la crew', tono: 'v', onClick: () => ir('crew/' + encodeURIComponent(mod)) }} /></div></section>;
  if (!mia || !todas) {
    return <section className="cm-b" role="status"><div className="an">{miaFallo ? <Vacio titulo="No pude traer tu crew" texto="Puede ser la conexión." boton={{ texto: 'Probar de nuevo', tono: 'n', onClick: () => pedirMia(true) }} /> : <p className="cm-mu">Cargando tu crew</p>}</div></section>;
  }
  const x = armarCrews(liga, todas, mia, P).find((o) => (mod ? o.c.id === mod : o.mia)) || null;
  const c = x ? x.c : null;
  const manda = !!c && (mia.rol === 'lider' || mia.rol === 'colider');
  if (!c) return <section className="cm-b"><div className="an"><Vacio titulo="Todavía no tienes crew" texto="Entra a una o funda la tuya." boton={{ texto: 'Ver las crews', tono: 'v', onClick: () => ir('crews') }} /></div></section>;
  if (!manda) return <section className="cm-b"><div className="an"><Vacio titulo="Esto es de quien lidera" texto={'En ' + nombreCrew(c) + ' lo manejan el líder y los colíderes.'} boton={{ texto: 'Ir a mi crew', tono: 'v', onClick: () => ir('crew/' + encodeURIComponent(c.id)) }} /></div></section>;
  const lider = mia.rol === 'lider';
  const hacer = (cuerpo, ok) => {
    if (va) return Promise.resolve(null);
    setVa(true); setMsg('');
    return accionCrew(cuerpo).then((j) => {
      setVa(false);
      if (j && j.ok) { setMsg(typeof ok === 'function' ? ok(j) || '' : ok || 'Listo.'); return j; }
      if (j) setMsg(textoCrew(errorCrew(j)));
      return null;
    }).catch(() => { setVa(false); setMsg('No pude. Prueba de nuevo en un rato.'); return null; });
  };
  const pedidos = mia.pedidos || [];
  const links = mia.links || [];
  const gente = c.gente || [];
  const reps = c.reps || [];
  const maxReps = (todas.ranking && todas.ranking.n) || 5;
  const max = todas.max || x.max || 20;
  const req = c.req || { rg: '', ev: 0 };
  const TABS = [['inv', 'Invitar'], ['ped', 'Pedidos'], ['gen', 'Tu gente'], lider ? ['ent', 'Cómo se entra'] : null, ['rep', 'Representantes'], lider ? ['nom', 'Nombre y escudo'] : null,
    TARJETA_CONECTADA && !mod ? ['tar', 'Tarjeta de crew'] : null, ['con', 'Consejos y rangos'], lider ? ['sal', mod ? 'Pasar el mando' : 'Pasar o cerrar'] : null].filter(Boolean);
  const t = TABS.some((y) => y[0] === tab) ? tab : 'inv';
  const ve = (k) => { setTab(k); setMsg(''); setCerrar(false); const el = document.getElementById('inicio-nuevo'); const r = el && el.shadowRoot && el.shadowRoot.getElementById('cmma'); if (r) r.scrollIntoView({ block: 'start' }); };
  const pendientes = [
    pedidos.length ? [pedidos.length === 1 ? 'Alguien quiere entrar' : pedidos.length + ' quieren entrar', 'Dile que sí o que no.', 'Ver ' + (pedidos.length === 1 ? 'el pedido' : 'los pedidos'), 'ped']
      : ['No hay pedidos', 'Cuando llegue uno, sale aquí.', 'Ver pedidos', 'ped'],
    [(gente.length === 1 ? 'Es una' : 'Son ' + enLetras(gente.length)) + ', entran ' + enLetras(max), 'Mientras más compiten, más fácil abren el cofre.', 'Invitar', 'inv'],
    ({ abierta: ['Está abierta', 'Cualquiera entra al momento.'], pedido: ['Se entra con pedido', 'Si la abres, entran al momento y no esperan.'],
      invitacion: ['Sólo entran invitados', 'Si la abres, te encuentran los que buscan crew.'] }[c.entrada] || ['Cómo se entra', '']).concat('Cambiarlo', 'ent'),
  ].filter((p) => lider || p[3] !== 'ent');
  const esc = forma || leerEscudo(c.logo) || delNombre(c.nombre);
  let panel = null;
  if (t === 'inv') {
    panel = (
      <>
        <h3 className="gr">Trae a alguien</h3>
        <p>Quien abra el enlace entra sin esperar ni cumplir lo que pides. Cada enlace vence en 7 días.</p>
        <div className="cm-ch" role="group" aria-label="Para cuántas personas sirve">{USOS.map(([n, tx]) => <button key={n} type="button" aria-pressed={usos === n} onClick={() => setUsos(n)}>{tx}</button>)}</div>
        <div className="cm-bo"><Boton tono="v" chico cargando={va} disabled={x.llena} onClick={() => hacer({ accion: 'link_crear', max: usos }, 'Enlace armado: cópialo y pásaselo.')}>Armar un enlace</Boton></div>
        {links.map((l) => (
          <div key={l.cod} className="cm-lk">
            <span>{linkCrew(c.id, l.cod).replace(/^https:\/\//, '')}</span>
            {navigator.share && window.matchMedia('(pointer: coarse)').matches ? <button type="button" onClick={() => pasarEnlace(c, linkCrew(c.id, l.cod)).then(setMsg)}>Compartir</button> : <Copia className="" texto={linkCrew(c.id, l.cod)}>Copiar</Copia>}
            <button type="button" disabled={va} onClick={() => hacer({ accion: 'link_borrar', cod: l.cod }, 'Enlace borrado.')}>Borrar</button>
          </div>
        ))}
        {links.length ? <p className="cm-mu">{links.map((l) => (l.max ? l.usos + ' de ' + l.max : (l.usos === 1 ? 'entró 1' : 'entraron ' + l.usos)) + ', vence el ' + diaCrew(l.vence)).join(' · ')}</p> : null}
        {x.llena ? <p className="cm-mu">La crew está llena.</p> : null}
        <PorNombre liga={liga} c={c} mia={mia} P={P} va={va} hacer={hacer} llena={x.llena} />
      </>
    );
  } else if (t === 'ped') {
    panel = pedidos.length ? (
      <>
        <h3 className="gr">{pedidos.length === 1 ? 'Alguien quiere entrar' : 'Quieren entrar'}</h3>
        <div className="cm-rp">
          {pedidos.map((p) => {
            const f = liga.quienK(p.k);
            return (
              <div key={p.k}>
                <button type="button" onClick={() => ir('r/' + encodeURIComponent(p.k))}><Cara className="cm-c" k={p.k} t={0} /><b>{liga.nombreDe(p.k, '')}</b></button>
                {f && (f.rg || f.ev) ? <p className="cm-mu">{[f.rg ? 'Rango ' + f.rg : '', f.ev ? f.ev + (f.ev === 1 ? ' evento' : ' eventos') : ''].filter(Boolean).join(', ')}</p> : null}
                <div className="cm-bo">
                  <Boton tono="v" chico disabled={va} onClick={() => hacer({ accion: 'decidir', a: p.k, si: true }, 'Ya es de la crew.')}>Que entre</Boton>
                  <Boton tono="n" chico disabled={va} onClick={() => hacer({ accion: 'decidir', a: p.k, si: false }, 'Listo.')}>Ahora no</Boton>
                </div>
              </div>
            );
          })}
        </div>
      </>
    ) : <><h3 className="gr">No hay pedidos</h3><p>Cuando alguien quiera entrar te suena la campana y sale aquí. Tienes 7 días para contestar.</p></>;
  } else if (t === 'ent') {
    panel = (
      <>
        <h3 className="gr">¿Quién puede entrar?</h3>
        <div className="cm-ch">{Object.keys(ENTRADA).map((k) => <button key={k} type="button" aria-pressed={c.entrada === k} disabled={va} onClick={() => hacer({ accion: 'entrada', entrada: k }, 'Listo.')}>{ENTRADA[k][0]}</button>)}</div>
        <p style={{ minHeight: 52 }}>{{ abierta: 'Cualquiera entra al momento. Es lo que más rápido llena una crew.', pedido: 'Te escriben y tú decides uno por uno.', invitacion: 'Sólo entra a quien ustedes invitan.' }[c.entrada]}</p>
        <div className="ft-pi" inert={c.entrada === 'invitacion' ? '' : undefined}>
          <h3 className="gr">Qué le pides</h3>
          <p>{req.rg || req.ev ? 'Pides ' + [req.rg && 'letra ' + req.rg + ' o más', req.ev && req.ev + ' eventos o más'].filter(Boolean).join(' y ') + '.' : 'Hoy no pides nada.'} A quien tú invitas entra igual.</p>
          <b>Letra</b>
          <div className="cm-ch">{[''].concat(LETRAS).map((k) => <button key={k || 'x'} type="button" aria-pressed={(req.rg || '') === k} disabled={va} onClick={() => hacer({ accion: 'req', req: { rg: k, ev: Number(req.ev) || 0 } }, 'Listo.')}>{k || 'Cualquiera'}</button>)}</div>
          <b>Eventos</b>
          <div className="cm-ch">{EVENTOS.map((k) => <button key={k} type="button" aria-pressed={(Number(req.ev) || 0) === k} disabled={va} onClick={() => hacer({ accion: 'req', req: { rg: req.rg || '', ev: k } }, 'Listo.')}>{k || 'Ninguno'}</button>)}</div>
        </div>
      </>
    );
  } else if (t === 'gen') {
    // los rangos y sacar a alguien: las mismas acciones de hoy (`rol` y `sacar`). Quien lidera toca a todos; un colíder,
    // sólo a veteranos y miembros. Pasar el mando está en «Pasar o cerrar»
    const otros = gente.filter(([k]) => k !== mia.de);
    const g = otros.find(([k]) => k === quien) || null;
    const puede = g && g[1] !== 'lider' && (lider || g[1] === 'veterano' || g[1] === 'miembro');
    const roles = lider ? ['colider', 'veterano', 'miembro'] : ['veterano', 'miembro'];
    panel = otros.length ? (
      <>
        <h3 className="gr">Tu gente</h3>
        <p>Toca a alguien para cambiarle el rango o sacarlo. El colíder hace casi todo; el veterano puede invitar.</p>
        <div className="cm-rp">
          {otros.map(([k, r]) => <button key={k} type="button" aria-pressed={quien === k} onClick={() => { setQuien(quien === k ? '' : k); setSacar(false); setMsg(''); }}><Cara className="cm-c" k={k} t={0} /><b>{liga.nombreDe(k, '')}</b><small>{ROL[r] || r}</small></button>)}
        </div>
        {g ? (puede ? (sacar ? (
          <>
            <p><b>¿Sacas a {liga.nombreDe(g[0], '')}?</b> Sus puntos no se tocan, y puede volver a entrar.</p>
            <div className="cm-bo"><Boton tono="n" chico onClick={() => setSacar(false)}>No, dejarlo</Boton><Boton chico cargando={va} onClick={() => hacer({ accion: 'sacar', a: g[0] }, 'Ya no está en la crew.').then((j) => { if (j) { setQuien(''); setSacar(false); } })}>Sí, sacarlo</Boton></div>
          </>
        ) : (
          <>
            <b>El rango de {liga.nombreDe(g[0], '')}</b>
            <div className="cm-ch" role="group" aria-label={'El rango de ' + liga.nombreDe(g[0], '')}>
              {roles.map((r) => <button key={r} type="button" aria-pressed={g[1] === r} disabled={va} onClick={() => { if (g[1] !== r) hacer({ accion: 'rol', a: g[0], rol: r }, 'Ahora es ' + ROL[r].toLowerCase() + '.'); }}>{ROL[r]}</button>)}
            </div>
            <div className="cm-bo">
              <button type="button" className="lk" onClick={() => ir('r/' + encodeURIComponent(g[0]))}>Ver su perfil</button>
              <button type="button" className="lk" onClick={() => setSacar(true)}>Sacar de la crew</button>
            </div>
          </>
        )) : <p className="cm-mu">{g[1] === 'lider' ? 'Es quien lidera.' : 'Su rango sólo lo cambia quien lidera.'}</p>) : null}
      </>
    ) : <><h3 className="gr">Todavía estás solo</h3><p>Cuando entre alguien, aquí le cambias el rango.</p><div className="cm-bo"><Boton tono="n" chico onClick={() => ve('inv')}>Invitar</Boton></div></>;
  } else if (t === 'rep') {
    panel = (
      <>
        <h3 className="gr">Quiénes dan la cara</h3>
        <p>Hasta {maxReps}. Salen primero cuando alguien ve la crew.</p>
        <div className="cm-rp">
          {gente.map(([k]) => {
            const on = reps.includes(k);
            return <button key={k} type="button" aria-pressed={on} disabled={va || (!on && reps.length >= maxReps)}
              onClick={() => hacer({ accion: 'reps', reps: on ? reps.filter((o) => o !== k) : reps.concat(k) }, '')}><Cara className="cm-c" k={k} t={0} /><b>{liga.nombreDe(k, '')}</b></button>;
          })}
        </div>
      </>
    );
  } else if (t === 'nom') {
    panel = <Nombre key={c.id} c={c} mia={mia} va={va} hacer={hacer} esc={esc} setEsc={setForma} />;
  } else if (t === 'tar') {
    panel = <LugarTarjetaCrew crew={c} />;
  } else if (t === 'con') {
    // 💡 lo mismo que decían los ajustes de antes: qué conviene hacer (con su botón) y qué puede cada rango
    const T = liga.d.crews_tiers && liga.d.crews_tiers.nombres ? liga.d.crews_tiers : null;
    const cs = consejosCrew(liga, c, mia, T, todas);
    const haz = (a) => {
      const k = { invitar: 'inv', link: 'inv', pedidos: 'ped', reps: 'rep', req: 'ent' }[a];
      if (k) ve(k);
      else if (a === 'abrir') hacer({ accion: 'entrada', entrada: 'abierta' }, 'Listo: está abierta. Entra quien quiera, en un toque.');
      else if (a === 'eventos') ir('eventos');
      else if (a === 'verificar') copiar('Para quedarte en ' + nombreCrew(c) + ' tienes que verificarte: https://underlegends.pages.dev/cuenta/verificar').then((ok) => setMsg(ok ? 'Copiado: pásaselo a quien no se verificó.' : 'No se pudo copiar.'));
    };
    panel = (
      <>
        <h3 className="gr">{cs.length ? 'Lo que conviene hacer' : 'Tu crew está al día'}</h3>
        {cs.length ? <ul className="cm-tp">{cs.map((o) => <li key={o.t}><div><b>{o.t}</b><p>{textoCrew(o.d)}</p></div>{o.b ? <button type="button" className="lk" disabled={va} onClick={() => haz(o.b[1])}>{textoCrew(o.b[0])}</button> : null}</li>)}</ul>
          : <p>Nadie espera respuesta y la gente compite.</p>}
        <h3 className="gr">Qué puede cada rango</h3>
        <dl className="cm-rgs">{PERMISOS.map((f) => <div key={f[0]}><dt>{f[0]}</dt><dd>{quienPuede(f)}</dd></div>)}</dl>
      </>
    );
  } else if (t === 'sal') {
    const otros = gente.filter(([k]) => k !== mia.de);
    panel = cerrar ? (
      <>
        <h3 className="gr">¿La cierras?</h3>
        <p>No hay vuelta atrás. Los puntos de cada uno no se tocan.</p>
        <div className="cm-bo"><Boton tono="n" chico onClick={() => setCerrar(false)}>No, dejarla</Boton><Boton chico cargando={va} onClick={() => hacer({ accion: 'salir' }, 'La crew se cerró.').then((j) => { if (j) ir('crews'); })}>Sí, cerrarla</Boton></div>
      </>
    ) : (
      <>
        <h3 className="gr">{mod ? 'Quién la lidera' : 'Si te vas'}</h3>
        <p>{mod ? (otros.length ? 'Elige quién la lidera desde ahora.' : 'No hay nadie más a quien pasársela.') : otros.length ? 'Primero le pasas el mando a alguien. Elige a quién.' : 'No queda nadie más: la puedes cerrar.'}</p>
        {otros.length ? (
          <>
            <div className="cm-rp">{otros.map(([k]) => <button key={k} type="button" aria-pressed={aQuien === k} onClick={() => setAQuien(aQuien === k ? '' : k)}><Cara className="cm-c" k={k} t={0} /><b>{liga.nombreDe(k, '')}</b></button>)}</div>
            <div className="cm-bo"><Boton tono="n" chico cargando={va} disabled={!aQuien} onClick={() => hacer({ accion: 'lider', a: aQuien }, 'Ahora lidera ' + liga.nombreDe(aQuien, '') + '.')}>{aQuien ? 'Pasarle el mando a ' + liga.nombreDe(aQuien, '') : 'Pasar el mando'}</Boton></div>
          </>
        ) : mod ? null : <div className="cm-bo"><button type="button" className="lk" onClick={() => setCerrar(true)}>Cerrar la crew</button></div>}
      </>
    );
  }
  return (
    <>
      {children ? null : <><nav className="vol" aria-label="Dónde estás"><div className="an">
        <a className="gr" href="#/crews" onClick={(e) => { e.preventDefault(); ir('crews'); }}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" aria-hidden="true"><path d="M15 4l-8 8 8 8" /></svg>Crews</a>
        <b className="gr">{nombreCrew(c)}</b>
      </div></nav>
      <section className={cls('cm-c1', aspectoCrew(c, x.logo).clara && 'cl')} style={{ '--f': aspectoCrew(c, x.logo).f }}><div className="an cm-cg">
        <div className="cm-ce"><EscudoCrew logo={x.logo} nombre={c.nombre} sigla={c.sigla} /></div>
        <div className="cm-ci2">
          <span className="cm-et am">{lider ? 'Eres quien lidera' : 'Eres colíder'}</span>
          <h1 className="gr">{nombreCrew(c)}</h1>
          <p>{c.desc ? '«' + c.desc + '»' : 'Todavía no escribieron su lema.'}</p>
          <div className="cm-bo"><Boton onClick={() => ir('crew/' + encodeURIComponent(c.id))}>Ver mi crew</Boton></div>
        </div>
      </div></section></>}
      <section className="cm-m cm-co" aria-labelledby="cmu0"><div className="an">
        <h2 className="gr" id="cmu0">{mod ? 'Como Mod' : 'Te toca a ti'}</h2>
        {mod ? <p className="cm-mu">No es tu crew. Lo que cambies se guarda al momento, y los cambios de gente, nombre y escudo quedan anotados con tu nombre.</p> : null}
        <ul className="cm-cj">{pendientes.map((p) => <li key={p[3]}><b className="gr">{p[0]}</b><p>{p[1]}</p><Boton tono="n" chico onClick={() => ve(p[3])}>{p[2]}</Boton></li>)}</ul>
      </div></section>
      {children}
      <section className="cm-g" id="cmma" aria-labelledby="cmu3"><div className="an">
        <h2 className="gr" id="cmu3" style={{ marginBottom: 24 }}>Manejar la crew</h2>
        <div className="cm-aj">
          <div className="li" role="group" aria-label="Qué quieres cambiar">
            {TABS.map(([k, tx]) => <button key={k} type="button" aria-pressed={k === t} onClick={() => { setTab(k); setMsg(''); setCerrar(false); }}>{tx}{k === 'ped' && pedidos.length ? <i>{pedidos.length}</i> : null}</button>)}
          </div>
          <div className="pn" id="cmap" aria-live="polite">
            {panel}
            {msg ? <p className="cm-mu" role="status">{msg}</p> : null}
          </div>
        </div>
      </div></section>
    </>
  );
}

/** Nombre, sigla, lema y escudo */
function Nombre({ c, mia, va, hacer, esc, setEsc }) {
  const [nombre, setNombre] = useState(c.nombre || '');
  const [sigla, setSigla] = useState(c.sigla || '');
  const [desc, setDesc] = useState(c.desc || '');
  const [armar, setArmar] = useState(false);
  const [port, setPort] = useState(c.pt || '');
  const [img, setImg] = useState(null), [mal, setMal] = useState('');
  const liga = useLiga();
  const pN = mia.precio_nombre || 0, pL = mia.precio_logo || 0;
  const saldo = typeof mia.saldo === 'number' ? mia.saldo : null;
  const cambio = nombre.trim() !== c.nombre || sigla.toUpperCase() !== (c.sigla || '');
  return (
    <>
      <h3 className="gr">Cómo se ve</h3>
      <p>El nombre se cambia cada 30 días{pN ? ' y cuesta ' + num(pN) + ' Puntos de Tienda' : ''}. El lema y el escudo, cuando quieras{pL ? ' (el escudo cuesta ' + num(pL) + ')' : ''}.{saldo !== null && (pN || pL) ? ' Tienes ' + num(saldo) + '.' : ''}</p>
      <div className="cm-fi2">
        <label>Nombre<input className="cm-in1" value={nombre} maxLength={24} onChange={(e) => setNombre(e.target.value)} /></label>
        <label>Sigla<input className="cm-in1" value={sigla} maxLength={4} onChange={(e) => setSigla(e.target.value.toUpperCase().replace(/[^A-ZÑ0-9]/g, ''))} /></label>
        <label className="w">Lema<input className="cm-in1" value={desc} maxLength={160} onChange={(e) => setDesc(e.target.value)} /></label>
      </div>
      <div className="cm-bo">
        <Boton tono="n" chico disabled={va || !cambio || sigla.length < 2 || (saldo !== null && pN > saldo)} onClick={() => hacer({ accion: 'nombre', nombre: nombre.trim(), sigla }, 'Nombre cambiado.')}>Cambiar el nombre</Boton>
        <Boton tono="n" chico disabled={va || desc.trim() === (c.desc || '') || desc.trim().length < 10} onClick={() => hacer({ accion: 'desc', desc: desc.trim() }, 'Lema cambiado.')}>Cambiar el lema</Boton>
        <Boton tono="n" chico aria-expanded={armar} onClick={() => setArmar(!armar)}>{armar ? 'Cerrar el escudo' : 'Cambiar el escudo'}</Boton>
      </div>
      {armar ? (
        <>
          <div className="cm-fv" style={portadaCrew(liga, { pt: port }) || undefined}><div><span className="cm-e cm-ed0">{img ? <img src={img[1]} alt="" /> : <EscudoCrew logo={codigoEscudo(esc)} nombre={c.nombre} sigla={sigla} className="" />}</span></div></div>
          <ArmaEscudo e={esc} setE={setEsc} sigla={sigla} port={port} setPort={(k) => { setPort(k); hacer({ accion: 'portada', pt: k }, k ? 'Portada puesta.' : 'Sin portada.'); }} extra={<ImagenEscudo hay={!!img} pon={(x) => { setImg(x); setMal(''); }} mal={setMal} />} />
          {mal ? <p className="cm-mu" role="status">{mal}</p> : null}
          <div className="cm-bo"><Boton tono="v" chico disabled={va || (saldo !== null && pL > saldo)} onClick={async () => { const j = await hacer(img ? { accion: 'logo', img: await aBase64(img[0]) } : { accion: 'logo', escudo: codigoEscudo(esc) }, (r) => (r && r.logo === 'revisar' ? 'La Liga revisa la imagen antes de mostrarla. Te avisa tu campana.' : 'Ya se ve el escudo nuevo.')); if (j) setImg(null); }}>{pL ? 'Usar este escudo por ' + num(pL) : 'Usar este escudo'}</Boton></div>
        </>
      ) : null}
    </>
  );
}
