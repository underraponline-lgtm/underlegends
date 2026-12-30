// CREWS: tu crew arriba (o «Rapea con los tuyos»), la tabla de la semana, «Elige la tuya», fundar una, las categorías y
// cómo funciona. Con `#/crews/manejar` abre la pantalla de quien lidera (`crews_manejar.jsx`).
// Sus partes: crews_lista.jsx (la tabla, la ficha y las categorías), crews_crear.jsx (fundar y el escudo) y
// crews_manejar.jsx. El perfil de cada crew (`#/crew/<id>`) es de `perfiles_crew.jsx`: aquí sólo se enlaza.
// Comparte la fila de pestañas y el CSS con Comunidad (`comunidad.css`); lo que es sólo de crews va en `crews.css`.
// «Crews para ti» sale de `web/src/parati.js` (qué crews y por qué: máximo tres y dos razones; sin nada que recomendar, la
// sección no sale). Aquí no se inventa ninguna recomendación.
import { useMemo, useState } from 'react';
import { num, quienMira, siglaDe } from '../../liga.js';
import { razonesCrew } from '../../parati.js';
import { usarCss } from '../../css.js';
import { accionCrew, armarCrews, errorCrew, faltanCrews, pedirCrews, pedirMia, useCrews } from '../../crews.js';
import { paraAbrir } from '../../crew_semana.jsx';
import css from './comunidad.css?inline';
import cssCrews from './crews.css?inline';
import { Boton, Cara, Vacio } from '../piezas.jsx';
import { usePerfilesLiga } from './eventos_util.jsx';
import { Baldosa, EscudoCrew, PartesComunidad, aspectoCrew, enLetras, Preguntas, cls, entrar, nombreCrew, portadaCrew, quieto } from './comunidad_util.jsx';
import { Categorias, Elige, Entra, Semana, vaDe } from './crews_lista.jsx';
import { Fundar, textoCrew } from './crews_crear.jsx';
import { ManejarCrew } from './crews_manejar.jsx';
import { cierraEl } from './crews_hora.js';

export { LugarTarjetaCrew } from './crews_manejar.jsx';

function bajarA(id) {
  const h = document.getElementById('inicio-nuevo');
  const el = h && h.shadowRoot && h.shadowRoot.getElementById(id);
  if (el) el.scrollIntoView({ behavior: quieto() ? 'auto' : 'smooth', block: 'start' });
}

/** Arriba: tu crew, con cómo va la semana; o la invitación a entrar a una */
function Arriba({ liga, xs, T, mia, dc, ir, alFundar }) {
  const [va, setVa] = useState(false);
  const [msg, setMsg] = useState('');
  const x = xs.find((o) => o.mia) || null;
  // lo que ganó con una crew es suyo aunque ya no esté en ninguna: el botón sale igual
  const total = ((mia && mia.premios) || []).reduce((a, p) => a + (Number(p.monto) || 0), 0);
  const cobrar = () => {
    if (va) return;
    setVa(true); setMsg('');
    accionCrew({ accion: 'cobrar' }).then((j) => { setVa(false); setMsg(j && j.ok ? 'Sumaste ' + num(j.cobrado) + ' Puntos de Tienda.' : textoCrew(errorCrew(j))); })
      .catch(() => { setVa(false); setMsg('No pude. Prueba de nuevo en un rato.'); });
  };
  const reclamar = total ? <Boton tono="v" chico cargando={va} onClick={cobrar}>Reclamar {num(total)}</Boton> : null;
  if (!x) {
    const muestra = xs.filter((o) => o.ks.length).slice().sort((a, b) => b.pts - a.pts).slice(0, 6);
    const abiertas = xs.filter((o) => o.c.entrada === 'abierta' && !o.llena).length;
    return (
      <section className="cm-c1" style={{ '--f': '#0b0b0d' }}><div className="an cm-cg">
        {muestra.length ? <div className="cm-mz" aria-hidden="true">{muestra.map((o, i) => <span key={o.c.id} style={{ '--i': i }}><Baldosa c={o.c} logo={o.logo} /></span>)}</div> : null}
        <div className="cm-ci2">
          <h1 className="gr">Rapea con los tuyos</h1>
          <p>Lo que ganas en los eventos también suma para tu crew.{xs.length ? ' Hay ' + enLetras(xs.length) + (abiertas ? ', y ' + enLetras(abiertas) + (abiertas === 1 ? ' te deja' : ' te dejan') + ' entrar al momento.' : '.') : ''}
            {mia && mia.espera_ms > 0 ? ' Saliste de una hace poco: puedes entrar a otra en ' + Math.ceil(mia.espera_ms / 86400000) + (Math.ceil(mia.espera_ms / 86400000) === 1 ? ' día.' : ' días.') : ''}</p>
          <div className="cm-bo">
            {reclamar}
            {xs.length ? <Boton onClick={() => bajarA('cmpa')}>Buscar una</Boton> : null}
            <button type="button" className="lk" onClick={alFundar}>Fundar la mía</button>
            {(mia && mia.inv && mia.inv.length) ? <button type="button" className="lk" onClick={() => ir('crew/' + encodeURIComponent(mia.inv[0].crew))}>Tienes una invitación</button> : null}
          </div>
          {msg ? <p className="cm-mu" role="status">{msg}</p> : null}
        </div>
      </div></section>
    );
  }
  const c = x.c;
  const as = aspectoCrew(c, x.logo), port = portadaCrew(liga, c);
  const manda = mia && (mia.rol === 'lider' || mia.rol === 'colider');
  const puesto = xs.slice().sort((a, b) => b.semPts - a.semPts || b.pts - a.pts).indexOf(x) + 1;
  const va2 = vaDe(T, x);
  const C = T && T.cofre;
  const verificados = (c.gente || []).filter((g) => !g[3]).length;
  const meta = C ? paraAbrir(C, verificados) : 0;
  const falta = Math.max(0, meta - x.jugaron);
  return (
    <section className={cls('cm-c1', port && 'pr')} style={{ '--f': as.clara ? '#7d1f22' : as.ficha || '#7d1f22', ...port }}><div className="an cm-cg">
      <div className="cm-ce"><EscudoCrew logo={x.logo} nombre={c.nombre} sigla={c.sigla} /></div>
      <div className="cm-ci2">
        <span className="cm-et am">{mia && mia.rol === 'lider' ? 'Eres quien lidera' : 'Tu crew'}</span>
        <h1 className="gr">{nombreCrew(c)}</h1>
        <p>{!x.semPts && !x.jugaron ? 'Esta semana nadie compitió todavía. El primero que compita la pone a sumar.'
          : 'Va en el puesto ' + puesto + ' de la semana con ' + num(x.semPts) + ' puntos. '
            + (va2 === 'Baja' ? 'Le faltan ' + num(T.baja[x.tier] - x.semPts) + ' para no bajar de ' + T.nombres[x.tier] : va2 === 'Sube' ? 'Si cierra así, sube a ' + T.nombres[x.tier + 1] : 'Por ahora no baja')
            + (C ? (verificados < (C.min || 2) ? '.' : falta ? ', y que compita' + (falta === 1 ? ' uno' : 'n ' + falta) + ' más para abrir el cofre.' : '. El cofre ya está abierto.') : '.')}</p>
        <div className="cm-bo">
          {reclamar}
          <Boton onClick={() => ir('crew/' + encodeURIComponent(c.id))}>{manda ? 'Manejar la crew' : 'Entrar a mi crew'}</Boton>
          <button type="button" className="lk" onClick={() => ir('eventos')}>Ver dónde competir hoy</button>
        </div>
        {msg ? <p className="cm-mu" role="status">{msg}</p> : null}
      </div>
    </div></section>
  );
}

/** «Crews para ti»: hasta tres que te aceptan y están vivas, cada una con su porqué (`razonesCrew()` de parati.js).
 *  Sólo para quien está verificado y sin crew; sin nada que recomendar, o sin una razón que decir, no hay sección */
function ParaTi({ liga, xs, mia, dc, ir }) {
  if (!dc || !mia || !mia.de || mia.crew) return null;
  const L = xs.filter((x) => x.puede && x.act > 0).sort((a, b) => b.reco - a.reco).map((x) => ({ x, r: razonesCrew(x, siglaDe) })).filter((o) => o.r.length).slice(0, 3);
  if (!L.length) return null;
  return (
    <section className="cm-a" id="cmpt" aria-labelledby="cpt1"><div className="an">
      <div className="cm-t"><h2 className="gr" id="cpt1">Crews para ti</h2><p>{L.every((o) => o.r.some((t) => /compiten? en/.test(t))) ? 'Compiten en los mismos servidores que tú.' : 'Te aceptan y compitieron hace poco.'}</p></div>
      <ul className="cp-g">
        {L.map(({ x, r }) => { const as = aspectoCrew(x.c, x.logo), f = as.ficha || as.f; return (
          <li key={x.c.id}>
            <div className="es" style={{ '--f': f, background: f }}><EscudoCrew logo={x.logo} nombre={x.c.nombre} sigla={x.c.sigla} /></div>
            <div className="tx">
              <h3 className="gr">{nombreCrew(x.c)}</h3>
              <p>{r.map((t, i) => (/^te invit/i.test(t) ? <b key={t}>{t}. </b> : (i ? ' ' : '') + t.replace(/^1 /, 'Uno ') + '.'))}</p>
              <div className="ge">{x.ks.slice(0, 4).map((k) => <Cara key={k} className="cm-c" k={k} t={0} />)}<span>{x.ks.length === 1 ? '1 persona' : x.ks.length + ' personas'}</span></div>
            </div>
            <div className="bo"><Entra x={x} mia={mia} dc={dc} ir={ir} /></div>
          </li>
        ); })}
      </ul>
    </div></section>
  );
}

/** Lo que le falta para salir entera: se pide mientras se va la otra página (App.jsx) */
export const antes = () => faltanCrews();

export default function Crews({ liga, ruta, ir }) {
  usarCss('n-comunidad', css);
  usarCss('n-crews', cssCrews);
  const { dc } = quienMira();
  const { todas, todasNo, mia, miaNo } = useCrews();
  const P = usePerfilesLiga();
  const [armando, setArmando] = useState(ruta.q && ruta.q.armar === '1');
  const T = liga.d.crews_tiers && liga.d.crews_tiers.nombres ? liga.d.crews_tiers : null;
  const xs = useMemo(() => armarCrews(liga, todas, mia, P), [liga, todas, mia, P]);
  const manejar = ruta.partes[0] === 'manejar';
  const miax = xs.find((o) => o.mia) || null;
  const C = T && T.cofre;
  const precio = todas && todas.precio != null ? todas.precio : 0;
  const max = (todas && todas.max) || 0;
  const alFundar = () => { setArmando(true); setTimeout(() => bajarA('cmfu'), 30); };
  const preguntas = [
    ['¿Para qué sirve una crew?', 'Lo que ganas en los eventos también suma para tu crew, sin quitarte nada a ti. Cada semana compiten entre todas y suben o bajan de categoría.'],
    C && C.pdt ? ['¿Cómo se abre el cofre?', 'Tiene que competir la mitad de la crew, y mínimo ' + enLetras(C.min || 2).replace('una', 'uno') + '. Si lo logran, cada uno que compitió se lleva ' + num(C.pdt) + ' Puntos de Tienda' + (C.top ? ' y el que más sumó, ' + num(C.top) : '') + '. Hay cuatro semanas para reclamarlo.'] : null,
    C && C.duo ? ['¿Qué es la misión de dúo?', 'Cada semana te toca una pareja de tu crew. Si los dos compiten en ' + enLetras(C.duo_ev || 2) + ' eventos, ganan ' + num(C.duo) + ' Puntos de Tienda cada uno.'] : null,
    ['¿Puedo cambiarme de crew?', 'Sí. Sales, esperas 7 días y entras a otra. Si eres líder, primero le pasas el mando a alguien.'],
    max ? ['¿Cuánta gente entra?', 'Hasta ' + enLetras(max) + '. Adentro hay líder, colíder, veteranos y miembros, y el líder elige quién puede invitar.'] : null,
  ];
  return (
    <main className="cm" id="cmm">
      <PartesComunidad en="crews" ir={ir} />
      {manejar ? <ManejarCrew liga={liga} ir={ir} seccion={ruta.partes[1] || ''} /> : (
        <>
          {!todas ? (
            <section className="cm-b" role="status"><div className="an">
              {todasNo ? <Vacio titulo="No pude traer las crews" texto="Puede ser la conexión." boton={{ texto: 'Probar de nuevo', tono: 'n', onClick: () => pedirCrews(true) }} /> : <p className="cm-mu">Cargando las crews</p>}
            </div></section>
          ) : (
            <>
              <Arriba liga={liga} xs={xs} T={T} mia={mia} dc={dc} ir={ir} alFundar={alFundar} />
              <ParaTi liga={liga} xs={xs} mia={mia} dc={dc} ir={ir} />
              <Semana xs={xs} T={T} ir={ir} cierre={cierraEl(liga)} />
              {xs.length ? <Elige liga={liga} xs={xs} T={T} mia={mia} dc={dc} ir={ir} titulo={miax ? xs.length === 1 ? 'Una crew' : 'Las ' + enLetras(xs.length) + ' crews' : 'Elige la tuya'} alFundar={alFundar} /> : null}
              {dc && !mia && miaNo ? null : <Fundar mia={mia} dc={dc} precio={precio} ir={ir} abierto={!!armando} setAbierto={setArmando} />}
              {dc && !mia && miaNo ? <section className="cm-m" id="cmfu"><div className="an"><Vacio titulo="Entra de nuevo para fundar" texto="Tu sesión venció." boton={{ texto: 'Entrar', onClick: () => entrar() }} /><button type="button" className="lk" onClick={() => pedirMia(true)}>Ya entré: probar de nuevo</button></div></section> : null}
              <Categorias xs={xs} T={T} mia={miax} />
            </>
          )}
          <section className="cm-v" aria-labelledby="cmc6"><div className="an">
            <h2 className="gr" id="cmc6" style={{ marginBottom: 26 }}>Cómo funciona</h2>
            <Preguntas lista={preguntas} />
          </div></section>
        </>
      )}
    </main>
  );
}
