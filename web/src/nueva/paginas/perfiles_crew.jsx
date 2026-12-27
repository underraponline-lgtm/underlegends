// 👥 LA PÁGINA DE UNA CREW, con el dibujo nuevo. Los datos son los de hoy (crew2.jsx): la lista en vivo (`useCrews()`),
// el payload (`liga.d.crews`, `crews_tiers`) y `/api/perfiles` (`useCrewDatos()`).
// ⚠️ La maqueta de Perfiles no trae una página de crew: esta sigue el dibujo de la del servidor, con sus mismas piezas.
// ⚠️ LA TARJETA DE CREW NO SE DIBUJA ACÁ: la hace el chat de Crews (ver el HUECO más abajo).
// ⚠️ Lo que se toca y hoy ya funciona (entrar a la crew, reclamar, los premios, los ajustes) son los componentes de hoy,
// importados tal cual: su aspecto depende del CSS de hoy.
import { useEffect, useRef, useState } from 'react';
import { usarCss } from '../../css.js';
import css from './perfiles_entidad.css?inline';
import { Boton, Tarjeta, Vacio } from '../piezas.jsx';
import { limpio, num, siglaDe, srcLogo } from '../../liga.js';
import { usePerfiles } from '../../piezas.jsx';
import { Escudo, escudoDe } from '../../escudo.jsx';
import { ROL_NOMBRE, crewViva, pedirCrews, useCrews } from '../../crews.js';
import { EntrarCrew } from '../../crewpanel.jsx';
import { AjustesCrew } from '../../crew2.jsx';
import { CrewReclama, enPrevia } from '../../regreso.jsx';
import { PremiosCrew } from '../../crew_semana.jsx';
import { useCrewDatos } from '../../crew_bandas.jsx';
import { vigilar } from '../../ancha.js';
import { Ban, Compartir, FilaFlechas, Nomb, Persona, sinNom } from './perfiles_servidor.jsx';

const DIA = 86400000;
// (los cuatro de abajo, copiados de crew2.jsx y crew_bandas.jsx, que no los exportan)
const clave = (c) => c.clave || c.crew;
const porLugar = (a, b) => (a.o || a.pos || 999) - (b.o || b.pos || 999);
const claveNombre = (s) => String(s || '').normalize('NFD').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const masComun = (m) => [...m.entries()].sort((a, b) => b[1] - a[1]);
const ENTRA = { abierta: 'Abierta', pedido: 'Con pedido', invitacion: 'Sólo invitados' };
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const fecha = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : d.getDate() + ' ' + MES[d.getMonth()]; };
const veces = (n, a, b) => n + ' ' + (n === 1 ? a : b);

/** El círculo de una crew: su escudo armado o su logo. (Lo mismo que `CrewCirculo` de arriba.jsx, sin traerse el Inicio.) */
function Circulo({ c }) {
  const e = escudoDe(c.logo, limpio(c.crew || c.nombre || ''));
  return <span className="pf-ce"><span className="pf-cc">{e ? <Escudo e={e} /> : <img alt="" src={srcLogo(c.logo)} loading="lazy" />}</span></span>;
}

function Manda({ liga, gente, nombre, ir }) {
  const raiz = useRef(null);
  useEffect(() => { if (raiz.current) vigilar(raiz.current); }, []);
  return (
    <section className="pf-ma" aria-label="Los que mandan">
      <div className="pf-an" ref={raiz}>
        <div className="pf-tt"><h2 className="pf-gr">Los que mandan</h2><p>Los de {nombre} que van más arriba en la Liga</p></div>
        <FilaFlechas cls="pf-mn" que="tarjetas">
          {gente.map((f, i) => (
            <button type="button" key={f.k} onClick={() => ir('r/' + encodeURIComponent(f.k))} aria-label={'El perfil de ' + limpio(f.n)}>
              <span className="pf-tj2"><Tarjeta k={f.k} carta={liga.cartaDe(f.k) || 'temporada'} chica /></span>
              <b className="pf-gr">{i + 1}</b><span>{limpio(f.n)}</span>
            </button>
          ))}
        </FilaFlechas>
      </div>
    </section>
  );
}

export default function PerfilCrew({ liga, id: id0, ruta, ir }) {
  usarCss('n-perfiles-entidad', css);
  const id = (() => { try { return decodeURIComponent(String(id0 || '')); } catch (e) { return String(id0 || ''); } })();
  const partes = (ruta && ruta.partes) || [];
  const { mia, todas, todasNo } = useCrews();
  const perf = usePerfiles();
  const [todaLaGente, setTodaLaGente] = useState(false);
  const cs = liga.d.crews || [];
  const viva = crewViva(id);
  const c0 = cs.find((x) => clave(x) === id) || cs.find((x) => limpio(x.crew).toLowerCase() === limpio(id).toLowerCase())
    || (viva ? cs.find((x) => clave(x) === viva.id) : null);
  const existe = !!(c0 || viva);
  // 🔁 una crew recién fundada puede no estar todavía en la lista: se pide de nuevo antes de decir que no existe (como hoy)
  const reintento = useRef(null);
  const [esperaFin, setEsperaFin] = useState(false);
  useEffect(() => {
    if (existe || !todas || reintento.current) return undefined;
    reintento.current = todas;
    pedirCrews(true);
    const t = setTimeout(() => setEsperaFin(true), 5000);
    return () => clearTimeout(t);
  }, [existe, todas]);
  const noEsta = !!todas && !!reintento.current && (todas !== reintento.current || esperaFin);
  const c = Object.assign({}, c0 || (viva ? { crew: viva.nombre, clave: viva.id, n: 0, pts: 0, gente: [] } : { crew: id, clave: id, n: 0, pts: 0, gente: [] }),
    viva && viva.logo ? { logo: viva.logo } : {});
  const nombre = limpio((viva && viva.nombre) || c.crew);
  const conPuesto = cs.filter((x) => x.rk !== 0);
  const pos = c0 ? conPuesto.indexOf(c0) + 1 : 0;
  const roles = viva ? Object.fromEntries(viva.gente.map(([k, r]) => [k, r])) : {};
  const jugo = Object.fromEntries((c.gente || []).map((n) => [claveNombre(n), limpio(n)]));
  const filaDe = (k) => liga.T[k] || (perf && perf.p && perf.p[k] && perf.p[k].f) || null;
  const gente = (viva ? viva.gente.map(([k]) => filaDe(k) || { k, n: jugo[k] || liga.nombreDe(k) })
    : (c.gente || []).map((n) => liga.fila(n) || filaDe(claveNombre(n)) || { k: claveNombre(n), n: limpio(n) })).sort(porLugar);
  const jugaron = gente.filter((f) => f.pos || f.o || jugo[f.k]);
  const sinCompetir = gente.filter((f) => !(f.pos || f.o) && !jugo[f.k]);
  const D = useCrewDatos(liga, gente.map((f) => f.k), perf);

  // los ajustes de la crew (`crew/<id>/ajustes/<sección>`) son los de hoy, tal cual: la maqueta no trae esa pantalla
  if (partes[1] === 'ajustes') {
    return (
      <>
        {/* la vuelta a la pantalla nueva de quien manda (`crews/manejar`) */}
        <p className="pf-an" style={{ padding: '18px 0 6px' }}><button type="button" className="pf-lk" onClick={() => ir('crews/manejar')}>Volver a Manejar la crew</button></p>
        <div className="pf-hoy"><AjustesCrew liga={liga} id={id} sec={partes[2] || ''} /></div>
      </>
    );
  }
  if (!existe) {
    return noEsta
      ? <Vacio titulo="Esa crew no existe" texto="Puede que la hayan cerrado o que el enlace esté mal." boton={{ texto: 'Ver las crews', tono: 'v', onClick: () => ir('crews') }} />
      : <Vacio titulo={todasNo ? 'No pude traer la crew' : 'Cargando la crew…'} texto={todasNo ? 'Prueba de nuevo en un rato.' : ''} />;
  }

  const mejor = c.mejor ? liga.fila(c.mejor) : null;
  const T = liga.d.crews_tiers && liga.d.crews_tiers.nombres ? liga.d.crews_tiers : null;
  const cid = viva ? viva.id : clave(c);
  const fila = (T && T.crews && T.crews[cid]) || [0, 0, 0, null];
  const color = T ? T.colores[fila[0]] : undefined;
  const nGente = viva ? viva.gente.length : c.n || gente.length;
  const miCrew = !!(mia && mia.crew && viva && mia.crew.id === viva.id);
  const total = gente.reduce((a, f) => a + (f.pts || 0), 0);
  const dias = viva && viva.creada && !viva.oficial ? Math.floor((liga.ahora - viva.creada) / DIA) : null;
  const req = (viva && viva.req) || {};
  const ccs = [...new Set(gente.map((f) => f.cc).filter(Boolean))].slice(0, 8);
  const otras = conPuesto.filter((x) => x !== c0).slice(0, 19);
  const TOPE = 10;
  const ver = todaLaGente ? jugaron : jugaron.slice(0, TOPE);
  const cartas = jugaron.filter((f) => (f.c || []).length).slice(0, 10);
  const noches = D ? D.xs.filter((x) => x.pu === 'Campeón' || x.pu === 'Subcampeón').slice(0, 8) : [];

  const numeros = [
    T ? [T.nombres[fila[0]], 'su tier, cambia cada lunes'] : null,
    [num(c.pts || 0), 'puntos'],
    nGente && c.pts ? [num(Math.round(c.pts / nGente)), 'por rapero'] : null,
    T && viva ? [fila[2] + ' de ' + nGente, 'compitieron esta semana'] : null,
    D ? [String(D.titulos.length), D.titulos.length === 1 ? 'título' : 'títulos'] : null,
    D ? [num(D.xs.length), D.xs.length === 1 ? 'participación' : 'participaciones'] : null,
  ].filter(Boolean);

  const recs = [];
  if (D) {
    const tt = masComun(D.titK)[0];
    if (tt) recs.push([String(tt[1]), (tt[1] === 1 ? 'título de ' : 'títulos de ') + D.nombre(tt[0]), 'El que más ganó']);
    const ac = masComun(D.porK)[0];
    if (ac && ac[1] > 1) recs.push([String(ac[1]), 'eventos de ' + D.nombre(ac[0]), 'El más activo de la crew']);
    const juntos = masComun(D.porN)[0];
    if (juntos && juntos[1] > 1) { const e = D.xs.find((x) => x.n === juntos[0]); recs.push([String(juntos[1]), 'de la crew en ' + sinNom(e.nom), 'Su noche con más gente, ' + fecha(e.iso)]); }
    const mx = D.xs.reduce((a, b) => (b.pts > a.pts ? b : a), D.xs[0]);
    if (mx.pts > 0) recs.push(['+' + num(mx.pts), 'puntos en una noche', D.nombre(mx.k) + ' en ' + sinNom(mx.nom)]);
    const sv = masComun(D.svs)[0];
    if (sv && D.svs.size > 1) recs.push([siglaDe(sv[0]), 'donde más compite', sv[1] + ' de sus ' + D.xs.length + ' eventos']);
  }
  if (T) {
    const hs = (T.hist || []).filter((h) => h[1] === cid);
    if (hs.length) recs.push([T.nombres[Math.max(...hs.map((h) => h[3]))], 'su tier más alto', veces(hs.filter((h) => h[3] > h[2]).length, 'subida', 'subidas') + ' y ' + veces(hs.filter((h) => h[3] < h[2]).length, 'bajada', 'bajadas')]);
  }

  return (
    <div className="pf-e" style={color ? { '--sc': color } : undefined}>
      <section className="pf-h" aria-label={nombre}>
        <div className="pf-an pf-sg2">
          <div className="pf-si">
            <div className="pf-sl">
              <Circulo c={c} />
              <div>
                <p className="pf-tag">{pos ? pos + '.º de las crews' : 'Sin puesto: hacen falta tres raperos'}</p>
                <p className="pf-ch">
                  {viva && viva.sigla ? <span className="pf-am">{viva.sigla}</span> : null}
                  <span>{nGente} de {(mia && mia.max) || 20}</span>
                  {viva ? <span>{ENTRA[viva.entrada] || 'Con pedido'}</span> : null}
                  {req.rg || req.ev ? <span>Pide {[req.rg ? 'letra ' + req.rg : '', req.ev ? req.ev + ' eventos' : ''].filter(Boolean).join(' y ')}</span> : null}
                  {dias !== null ? <span>{dias <= 0 ? 'Fundada hoy' : 'Fundada hace ' + veces(dias, 'día', 'días')}</span> : null}
                </p>
              </div>
            </div>
            <Nomb n={nombre} />
            {viva && viva.desc ? <p className="pf-lema">«{viva.desc}»</p> : null}
            {ccs.length ? <p className="pf-pai"><span>{ccs.map((cc) => <Ban key={cc} cc={cc} />)}</span></p> : null}
            <div className="pf-ac">
              {viva && !miCrew ? <span className="pf-hoy"><EntrarCrew c={viva} /></span> : null}
              {miCrew ? <Boton tono="v" onClick={() => ir(mia.rol === 'lider' || mia.rol === 'colider' ? 'crews/manejar' : 'crew/' + encodeURIComponent(viva.id) + '/ajustes')}>Ajustes de la crew</Boton> : null}
              <Compartir ruta={'crew/' + encodeURIComponent(clave(c))} texto={nombre + ' en Under Legends'} />
            </div>
          </div>
          {/* HUECO: tarjeta de crew, la conecta el chat de Crews (`<TallerCrew>`, crewedicion.jsx y crew_carta.js, de la
              rama claude/crews-para-ti). Va acá, en la columna derecha de la primera pantalla. No se dibuja nada hasta entonces. */}
          <div className="pf-hue" data-hueco="tarjeta-de-crew" />
        </div>
      </section>
      <section className="pf-nu" aria-label="En números"><div className="pf-an">
        <dl>{numeros.map((n) => <div key={n[1]}><dd className="pf-gr">{n[0]}</dd><dt>{n[1]}</dt></div>)}
          {mejor ? <div><dd className="pf-gr"><button type="button" onClick={() => ir('r/' + encodeURIComponent(mejor.k))}>{limpio(mejor.n)}</button></dd><dt>el mejor</dt></div> : null}</dl>
      </div></section>
      {/* lo que hoy ya se reclama y se cobra desde esta página: los componentes de hoy, sin tocar */}
      {miCrew || (viva && enPrevia()) || (mia && (mia.premios || []).some((p) => p.crew === cid)) ? (
        <section className="pf-cg"><div className="pf-an pf-hoy">
          {miCrew || (viva && enPrevia()) ? <CrewReclama liga={liga} crewId={viva.id} /> : null}
          {mia && (miCrew || (mia.premios || []).some((p) => p.crew === cid)) ? <PremiosCrew mia={mia} /> : null}
        </div></section>
      ) : null}
      {cartas.length ? <Manda liga={liga} gente={cartas} nombre={nombre} ir={ir} /> : null}
      <section className="pf-cg pf-cla" aria-label="Su gente">
        <div className="pf-an">
          <div className="pf-tt"><h2 className="pf-gr">Su gente</h2><p>{veces(gente.length, 'rapero', 'raperos')}, por su puesto en la Liga{total ? '. La barra es su parte de los puntos de la crew' : ''}</p></div>
          {jugaron.length ? (
            <ol className="pf-ca3 pf-cg2">{ver.map((f, i) => (
              <li key={f.k}>
                <button type="button" onClick={() => ir('r/' + encodeURIComponent(f.k))}>
                  <span className="pf-gr pf-pos">{i + 1}</span><Persona k={f.k} n={f.n} />
                  <b>{limpio(f.n)} <Ban cc={f.cc} />
                    <small>{[roles[f.k] && roles[f.k] !== 'miembro' ? ROL_NOMBRE[roles[f.k]] || roles[f.k] : '', f.fc ? 'Fuera de concurso' : f.pos ? f.pos + '.º de la Liga' : 'Sin puesto en la Liga'].filter(Boolean).join(', ')}</small>
                    {total && f.pts ? <i className="pf-ap" style={{ '--w': Math.round((100 * f.pts) / total) + '%' }} /> : null}</b>
                  <strong className="pf-gr">{num(f.pts || 0)}</strong>
                </button>
              </li>
            ))}</ol>
          ) : <p className="pf-na">Todavía nadie de la crew compitió en la temporada.</p>}
          {jugaron.length > TOPE ? (
            <p><button type="button" className="pf-lk" aria-expanded={todaLaGente} onClick={() => setTodaLaGente(!todaLaGente)}>{todaLaGente ? 'Ver menos' : 'Ver los ' + jugaron.length}</button></p>
          ) : null}
          {sinCompetir.length ? (
            <>
              <h3 style={{ marginTop: 28 }}>Todavía no compitieron en la temporada, {sinCompetir.length}</h3>
              <div className="pf-sj">{sinCompetir.map((f) => (
                <button type="button" key={f.k} onClick={() => ir('r/' + encodeURIComponent(f.k))}><Persona k={f.k} n={f.n} />{limpio(f.n)}</button>
              ))}</div>
            </>
          ) : null}
        </div>
      </section>
      {noches.length ? (
        <section className="pf-gn2" aria-label="Sus noches">
          <div className="pf-an">
            <div className="pf-tt"><h2 className="pf-gr">Sus noches</h2>
              <p>{veces(D.titulos.length, 'título', 'títulos')} y {veces(D.finales.length, 'final', 'finales')}{D.semis.length ? ', más ' + veces(D.semis.length, 'semifinal', 'semifinales') : ''}. Toca una y abre la llave.</p></div>
            <ul className="pf-ev pf-cg2">{noches.map((x) => (
              <li key={x.n + x.k}>
                <button type="button" onClick={() => ir('llave/' + encodeURIComponent(x.n))}>
                  <b className="pf-gr">{x.pu === 'Campeón' ? '1.º' : '2.º'}</b><Persona k={x.k} n={D.nombre(x.k)} />
                  <span><strong>{sinNom(x.nom)}</strong>{D.nombre(x.k)}, {fecha(x.iso)}{x.sv ? ', ' + siglaDe(x.sv) : ''}{x.gente ? ', ' + x.gente + ' raperos' : ''}</span>
                </button>
              </li>
            ))}</ul>
          </div>
        </section>
      ) : null}
      {recs.length ? (
        <section className="pf-rd" aria-label="Sus récords">
          <div className="pf-an"><h2 className="pf-gr">Sus récords</h2>
            <dl className={recs.length > 3 ? 'pf-c5' : ''}>{recs.slice(0, 5).map((x) => <div key={x[1]}><dd className="pf-gr">{x[0]}</dd><dt><b>{x[1]}</b>{x[2]}</dt></div>)}</dl></div>
        </section>
      ) : null}
      {/* «Crews para ti» (web/src/parati.js) todavía no está en esta rama: sin eso, la sección no sale */}
      {otras.length ? (
        <section className="pf-ot" aria-label="Las otras crews">
          <div className="pf-an">
            <div className="pf-tt"><h2 className="pf-gr">Las otras crews</h2><button type="button" className="pf-lk" onClick={() => ir('crews')}>Ver todas</button></div>
            <div className="pf-ow">{otras.map((x) => (
              <button type="button" key={clave(x)} style={T && T.crews && T.crews[clave(x)] ? { '--f': T.colores[T.crews[clave(x)][0]] } : undefined}
                onClick={() => ir('crew/' + encodeURIComponent(clave(x)))}>
                <Circulo c={x} /><b className="pf-ch2">{limpio(x.crew)}</b>
                {T && T.crews && T.crews[clave(x)] ? <small>{T.nombres[T.crews[clave(x)][0]]}</small> : x.pts ? <small>{num(x.pts)} puntos</small> : null}
              </button>
            ))}</div>
          </div>
        </section>
      ) : null}
    </div>
  );
}
