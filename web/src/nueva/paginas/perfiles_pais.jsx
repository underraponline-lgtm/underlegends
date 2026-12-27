// 🌎 LA PÁGINA DE UN PAÍS, con el dibujo nuevo. Los datos son los de hoy (`PaginaPais` de entidad2.jsx): `liga.d.paises`,
// la tabla y las crews del payload.
// ⚠️ La maqueta de Perfiles no trae una página de país: esta sigue el dibujo de la del servidor, con sus mismas piezas.
// ⚠️ El rango no se escribe acá, y el color de cada servidor llega en línea desde `liga.svs`.
import { useEffect, useRef, useState } from 'react';
import { usarCss } from '../../css.js';
import css from './perfiles_entidad.css?inline';
import { Tarjeta, Vacio } from '../piezas.jsx';
import { limpio, num, siglaDe, srcLogo } from '../../liga.js';
import { banderaSrcSet, nombrePais } from '../../piezas.jsx';
import { Escudo, escudoDe } from '../../escudo.jsx';
import { peleaDe } from '../../ranking_a.jsx';
import { vigilar } from '../../ancha.js';
import { Ban, Compartir, FilaFlechas, Nomb, Persona } from './perfiles_servidor.jsx';

const clave = (c) => c.clave || c.crew;
const porLugar = (a, b) => (a.o || a.pos || 999) - (b.o || b.pos || 999);
const raperos = (n) => num(n) + (n === 1 ? ' rapero' : ' raperos');
const cartas = (gente) => gente.slice(0, gente.length >= 10 ? 10 : gente.length >= 5 ? 5 : gente.length);
const TOPE = 16;

function Manda({ gente, nom, ir }) {
  const raiz = useRef(null);
  // 📐 dos o más tarjetas juntas: se compara el cuerpo, no la imagen (ancha.js)
  useEffect(() => { if (raiz.current) vigilar(raiz.current); }, []);
  return (
    <section className="pf-ma" aria-label="Los que mandan">
      <div className="pf-an" ref={raiz}>
        <div className="pf-tt"><h2 className="pf-gr">Los que mandan</h2><p>Por su tarjeta de País, de mayor a menor en {nom}</p></div>
        <FilaFlechas cls="pf-mn" que="tarjetas">
          {gente.map((f, i) => (
            <button type="button" key={f.k} onClick={() => ir('r/' + encodeURIComponent(f.k))} aria-label={'El perfil de ' + limpio(f.n)}>
              <span className="pf-tj2"><Tarjeta k={f.k} carta="pais" chica /></span>
              <b className="pf-gr">{i + 1}</b><span>{limpio(f.n)}</span>
            </button>
          ))}
        </FilaFlechas>
      </div>
    </section>
  );
}

export default function PerfilPais({ liga, cc: cc0, ir }) {
  usarCss('n-perfiles-entidad', css);
  const cc = String(cc0 || '').toLowerCase();
  const [sv, setSv] = useState('');
  const [todos, setTodos] = useState(false);
  const ps = (liga.d.paises || []).filter((p) => p.n);
  const i = ps.findIndex((p) => String(p.cc).toLowerCase() === cc);
  const P = i >= 0 ? ps[i] : null;
  const gente = (liga.d.tabla || []).filter((f) => String(f.cc).toLowerCase() === cc).sort(porLugar);
  if (!P && !gente.length) {
    return <Vacio titulo="Ese país todavía no tiene gente" texto="Nadie de ahí compitió en la temporada." boton={{ texto: 'Ver los países', tono: 'v', onClick: () => ir('ranking/paises') }} />;
  }
  const nom = nombrePais(cc);
  const pts = P ? P.pts : gente.reduce((a, f) => a + (f.pts || 0), 0);
  const n = P ? P.n : gente.length;
  const nro = {};
  gente.filter((f) => f.pos && !f.fc).forEach((f, j) => { nro[f.k] = j + 1; });
  const numP = (_c, f) => nro[f.k] || 0;
  const pel = gente.length >= 5 ? peleaDe({ cfg: { valor: [(f) => f.ovr || 0] }, base: gente, numero: numP }) : null;
  const conMv = gente.filter((f) => f.mv && f.pos);
  const suben = conMv.filter((f) => f.mv > 0).sort((a, b) => b.mv - a.mv || a.pos - b.pos).slice(0, 3);
  const bajan = conMv.filter((f) => f.mv < 0).sort((a, b) => a.mv - b.mv || a.pos - b.pos).slice(0, 3);
  const tope = (liga.d.tabla || []).length;
  // 🃏 siempre la de País, por el número que muestra (`on`, el OVR Nacional), de mayor a menor. Quien no la tiene no sale acá
  const conCarta = cartas(gente).filter((f) => (f.c || []).includes('pais')).sort((a, b) => (b.on || 0) - (a.on || 0) || porLugar(a, b));
  const crews = (liga.d.crews || []).filter((c) => (c.gente || []).some((x) => { const f = liga.fila(x); return f && String(f.cc).toLowerCase() === cc; }));
  const otros = ps.filter((p) => String(p.cc).toLowerCase() !== cc);
  const svs = [...new Set(gente.map((f) => f.sv).filter(Boolean))];
  const lista = gente.filter((f) => !sv || f.sv === sv);
  const ver = todos ? lista : lista.slice(0, TOPE);
  const bajada = gente.length >= n
    ? (n === 1 ? 'El único rapero de ' + nom + ' que compitió en la temporada.' : 'El puesto dentro de ' + nom + ', de los ' + raperos(n) + ' que compitieron en la temporada.')
    : (gente.length === 1 ? 'Quien entra' : 'Los ' + num(gente.length) + ' que entran') + ' entre los ' + num(tope) + ' primeros de la Liga, de ' + raperos(n) + ' de ' + nom + '.';
  const mov = (xs, cls, t) => (xs.length ? (
    <div><h3>{t}</h3>
      <ol className="pf-ca3">{xs.map((f) => (
        <li key={f.k}><button type="button" onClick={() => ir('r/' + encodeURIComponent(f.k))}>
          <Persona k={f.k} n={f.n} /><b>{limpio(f.n)}<small>{f.pos}.º de la Liga</small></b>
          <strong className={'pf-gr ' + cls}>{f.mv > 0 ? '+' + f.mv : f.mv}</strong>
        </button></li>
      ))}</ol></div>
  ) : null);
  return (
    <div className="pf-e">
      <section className="pf-h" aria-label={nom}>
        <div className="pf-an pf-sg2">
          <div className="pf-si">
            <div className="pf-sl">
              <span className="pf-bd"><img alt={'La bandera de ' + nom} src={'/banderas/g/' + cc + '.webp'} srcSet={banderaSrcSet(cc)} sizes="200px" /></span>
              <div>{P ? <p className="pf-tag">{i + 1}.º de {ps.length} países</p> : null}</div>
            </div>
            <Nomb n={nom} />
            <div className="pf-ac"><Compartir ruta={'pais/' + cc} texto={nom + ' en Under Legends'} /></div>
          </div>
          {pel ? (
            <div className="pf-sw">
              <h2>La pelea más cerrada</h2>
              <div className="pf-gu">
                {[pel.a, pel.b].map((f, j) => [
                  j ? <i key="vs" className="pf-gr">vs</i> : null,
                  <button type="button" key={f.k} onClick={() => ir('r/' + encodeURIComponent(f.k))}>
                    <Persona k={f.k} n={f.n} /><b className="pf-gr">{numP(0, f)}.º</b><span>{limpio(f.n)}</span>
                  </button>,
                ])}
              </div>
              <p>{pel.d ? <>Los separan <b>{pel.d} de OVR</b>.</> : <>Los dos con <b>{pel.a.ovr} de OVR</b>; los separan <b>{num(pel.d2)} puntos</b>.</>}</p>
            </div>
          ) : null}
        </div>
      </section>
      <section className="pf-nu" aria-label="En números"><div className="pf-an">
        <dl>
          <div><dd className="pf-gr">{num(pts || 0)}</dd><dt>puntos</dt></div>
          <div><dd className="pf-gr">{num(n)}</dd><dt>{n === 1 ? 'rapero compitió' : 'raperos compitieron'}</dt></div>
          {n ? <div><dd className="pf-gr">{num(Math.round((pts || 0) / n))}</dd><dt>por rapero</dt></div> : null}
          {gente[0] ? <div><dd className="pf-gr"><button type="button" onClick={() => ir('r/' + encodeURIComponent(gente[0].k))}>{limpio(gente[0].n)}</button></dd><dt>el mejor</dt></div> : null}
        </dl>
      </div></section>
      {conCarta.length ? <Manda gente={conCarta} nom={nom} ir={ir} /> : null}
      <section className="pf-cg pf-cla" aria-label={'Toda la gente de ' + nom}>
        <div className="pf-an">
          <div className="pf-tt"><h2 className="pf-gr">Todo {nom}</h2>{gente.length ? <p>{bajada}</p> : null}</div>
          {gente.length ? (
            <>
              {svs.length > 1 && gente.length > 3 ? (
                <div className="pf-fs" role="group" aria-label="Filtrar por servidor">
                  <button type="button" aria-pressed={!sv} onClick={() => { setSv(''); setTodos(false); }}>Todos</button>
                  {svs.map((s) => <button type="button" key={s} aria-pressed={sv === s} onClick={() => { setSv(s); setTodos(false); }}>{siglaDe(s)}</button>)}
                </div>
              ) : null}
              <ol className="pf-ca3 pf-cg2">{ver.map((f) => (
                <li key={f.k}>
                  <button type="button" onClick={() => ir('r/' + encodeURIComponent(f.k))}>
                    <span className="pf-gr pf-pos">{nro[f.k] || '—'}</span><Persona k={f.k} n={f.n} />
                    <b>{limpio(f.n)}
                      <small>{[f.fc ? 'Fuera de concurso' : f.pos ? f.pos + '.º de la Liga' : 'Sin puesto en la Liga', f.sv ? siglaDe(f.sv) : '', f.ev ? f.ev + (f.ev === 1 ? ' evento' : ' eventos') : ''].filter(Boolean).join(', ')}</small></b>
                    <strong className="pf-gr">{num(f.pts || 0)}</strong>
                  </button>
                </li>
              ))}</ol>
              {lista.length > TOPE ? (
                <p><button type="button" className="pf-lk" aria-expanded={todos} onClick={() => setTodos(!todos)}>{todos ? 'Ver menos' : 'Ver los ' + lista.length}</button></p>
              ) : null}
            </>
          ) : <p className="pf-na">{n === 1 ? 'De ' + nom + ' compitió 1 rapero' : 'De ' + nom + ' compitieron ' + raperos(n)} esta temporada, y todavía nadie entra entre los {num(tope)} primeros de la Liga.</p>}
        </div>
      </section>
      {suben.length || bajan.length ? (
        <section className="pf-gn2" aria-label="Lo que se movió">
          <div className="pf-an">
            <div className="pf-tt"><h2 className="pf-gr">Lo que se movió</h2><p>Puestos de la Liga que ganó o perdió cada uno</p></div>
            <div className="pf-mv" style={{ marginTop: 0 }}>{mov(suben, 'pf-su', 'Subieron')}{mov(bajan, 'pf-ba', 'Bajaron')}</div>
          </div>
        </section>
      ) : null}
      {crews.length ? (
        <section className="pf-ot" aria-label="Sus crews">
          <div className="pf-an">
            <div className="pf-tt"><h2 className="pf-gr">Sus crews</h2><button type="button" className="pf-lk" onClick={() => ir('crews')}>Ver todas</button></div>
            <div className="pf-ow">{crews.slice(0, 20).map((c) => {
              const e = escudoDe(c.logo, limpio(c.crew || ''));
              return (
                <button type="button" key={clave(c)} onClick={() => ir('crew/' + encodeURIComponent(clave(c)))}>
                  <span className="pf-ce"><span className="pf-cc">{e ? <Escudo e={e} /> : <img alt="" src={srcLogo(c.logo)} loading="lazy" />}</span></span>
                  <b className="pf-ch2">{limpio(c.crew)}</b>{c.pts ? <small>{num(c.pts)} puntos</small> : null}
                </button>
              );
            })}</div>
          </div>
        </section>
      ) : null}
      {otros.length ? (
        <section className="pf-ot" aria-label="Los otros países">
          <div className="pf-an">
            <div className="pf-tt"><h2 className="pf-gr">Los otros países</h2><button type="button" className="pf-lk" onClick={() => ir('ranking/paises')}>Ver el ranking de países</button></div>
            <div className="pf-ow">{otros.slice(0, 30).map((p) => {
              const c2 = String(p.cc).toLowerCase();
              return (
                <button type="button" key={c2} onClick={() => ir('pais/' + c2)}>
                  <Ban cc={c2} /><b className="pf-ch2">{nombrePais(c2)}</b><small>{raperos(p.n)}</small>
                </button>
              );
            })}</div>
          </div>
        </section>
      ) : null}
    </div>
  );
}
