// Las grabaciones de Eventos: la sección «Eventos grabados» y el botón de «Bajar el audio» de tus batallas. Lo que suena está en
// `sonando.js`; la barra fija que sigue mientras miras lo demás, en `reproductor.jsx`.
// Los datos: la lista pública (`GET /api/grabados?lista=1`, en eventos_util) y, por evento, `GET /api/grabados?ll=<n>`
// (`useGrabados()` y `filasDe()` de web/src/grabado.js): qué se oye entero y qué en adelanto lo decide el Worker.
// ⚠️ El link de bajar (`baja`) vence a las 2 horas: se pide al abrir y no se guarda.
import { useMemo, useState } from 'react';
import { limpio, quienMira } from '../../liga.js';
import { PREVIA_S, filasDe, useGrabados } from '../../grabado.js';
import { Boton, Cara, Escudo, Tarjeta, useLiga } from '../piezas.jsx';
import { Escena } from './eventos_escena.jsx';
import { conEscena, conPuesto, diaCorto, gano, mmss, nombreLl, nombreSv, pl, rondaTxt, vsTxt } from './eventos_util.jsx';
import { largoDe, tocar, useAvance, useSonando } from './sonando.js';

const ORDEN = { filtros: 0, clasificatorias: 0, dieciseisavos: 1, octavos: 2, cuartos: 3, semifinales: 4, semifinal: 4, tercer: 5, final: 6 };
/** Las batallas que se pueden oír de un evento, en el orden en que se rapearon */
export const enOrden = (F) => (F ? F.xs.slice().sort((a, b) => ((ORDEN[String(a.ronda || '').toLowerCase()] == null ? 9 : ORDEN[String(a.ronda || '').toLowerCase()])
  - (ORDEN[String(b.ronda || '').toLowerCase()] == null ? 9 : ORDEN[String(b.ronda || '').toLowerCase()])) || a.k - b.k) : []);
export const quienId = () => { const q = quienMira(); return (q && q.dc && q.dc.id) || ''; };

/** La rayita de avance de una fila, y su reloj */
function Avance({ y }) {
  const t = useAvance();
  const d = largoDe(y);
  return <u style={{ '--pr': d ? Math.min(100, (t / d) * 100) : 0 }} />;
}
function Reloj({ y, suena }) {
  const t = useAvance();
  return <time>{mmss(suena ? t : largoDe(y))}</time>;
}

/** Una batalla para escuchar. `S`: lo de `useSonando()` */
export function FilaBatalla({ ll, titulo, xs, y, S, gano: quien = '' }) {
  const liga = useLiga();
  const esta = String(S.ll) === String(ll) && S.y && String(S.y.k) === String(y.k);
  return (
    <button type="button" className={'ev-gb' + (esta ? ' es' : '') + (esta && S.on ? ' so' : '')} aria-pressed={!!(esta && S.on)}
      onClick={() => tocar(ll, titulo, xs, y.k)}>
      <span className="pl" aria-hidden="true" />
      <span><b>{vsTxt(y, liga)}</b><small>{rondaTxt(y.ronda)}{y.tuya ? <>{rondaTxt(y.ronda) ? ', ' : ''}<mark>la tuya, entera</mark></> : y.previa ? (rondaTxt(y.ronda) ? ', ' : '') + 'un adelanto' : ''}</small>{quien ? <span className="lv-gz">Ganó {quien}</span> : null}</span>
      {esta ? <Reloj y={y} suena /> : <time>{mmss(largoDe(y))}</time>}
      {esta ? <Avance y={y} /> : <u />}
    </button>
  );
}

/**
 * «Bajar el audio» de tus batallas de ese evento. `G`: lo que contestó `/api/grabados?ll=`. Sin `bajar`, nada.
 * Con varias va una sola vez «Bajar el audio» y un enlace por ronda: un botón entero por batalla no entraba en la fila y el
 * segundo quedaba fuera de la pantalla (31/12/2026). Sin Premium es un solo botón: todos llevaban al mismo lugar
 */
export function BajarAudio({ G, ir }) {
  const mias = ((G && G.batallas) || []).filter((b) => b && ((b.bajar === 'si' && b.baja) || b.bajar === 'premium'));
  if (!mias.length) return null;
  if (mias[0].bajar === 'premium') return <button type="button" className="ev-lk ev-bj" aria-label="Bajar el audio, con Premium" onClick={() => ir('pase/premium')}>Bajar el audio<i>Premium</i></button>;
  const xs = mias.filter((b) => b.baja);
  if (xs.length < 2) return <a className="ev-lk ev-bj" href={xs[0].baja} download>Bajar el audio</a>;
  const ronda = (b) => rondaTxt(b.r) || 'Batalla';
  return (
    <div className="ev-bjs" role="group" aria-label="Bajar el audio de tus batallas">
      <span>Bajar el audio:</span>
      {xs.map((b) => {
        const iguales = xs.filter((x) => ronda(x) === ronda(b));
        const que = ronda(b) + (iguales.length > 1 ? ' ' + (iguales.indexOf(b) + 1) : '');
        return <a key={b.k} className="ev-lk ev-bj" href={b.baja} download aria-label={'Bajar el audio de ' + que.toLowerCase()}>{que}</a>;
      })}
    </div>
  );
}

const conPlato = (sv) => conEscena(sv, 'linear-gradient(90deg,rgba(3,3,4,.35),rgba(3,3,4,.86) 60%),');
/** El panel de un evento grabado: quién ganó, sus batallas y los botones */
function Panel({ liga, e, abrirLlave, ir }) {
  const G = useGrabados(e.ll, quienId());
  const F = useMemo(() => filasDe(G, e.ll), [G, e.ll]);
  const xs = useMemo(() => enOrden(F), [F]);
  const S = useSonando();
  const ll = (liga.d.llaves || {})[e.ll] || null;
  const titulo = nombreLl(liga, ll, e.nombre);
  const camp = conPuesto(liga, ll, 'Campeón');
  const conTj = camp.filter((x) => x.k && liga.cartaUrl(x.k, 'temporada')).slice(0, 3);
  const hoyK = liga.diaClave(liga.ahora);
  const esta = String(S.ll) === String(e.ll);
  return (
    <>
      <div className="ft-sc">{esta && S.y ? <Escena sv={e.sv} y={S.y} on={S.on} carga={S.carga} desde={S.desde} /> : null}<div className="ft-pr" style={conPlato(e.sv)}>
        {conTj.length ? <span>{conTj.map((x) => <Tarjeta key={x.k} k={x.k} chica />)}</span> : camp.length ? <span>{camp.slice(0, 3).map((x, i) => <Cara key={i} k={x.k} n={x.n} t={104} className="ev-k" />)}</span> : null}
        <div><b className="ev-tg">{titulo}</b><small>{nombreSv(liga, e.sv)}{e.dia ? ', ' + diaCorto(e.dia, hoyK).toLowerCase() : ''}</small>{camp.length ? <small>{gano(camp)}</small> : null}</div>
      </div></div>
      <div className="ev-gx" role="status" aria-busy={G === undefined}>
        {xs.map((y) => <FilaBatalla key={y.k} ll={e.ll} titulo={titulo} xs={xs} y={y} S={S} />)}
        {G === undefined ? <p className="ev-gv">Cargando las batallas</p> : null}
        {G !== undefined && !xs.length ? <p className="ev-gv">Esta grabación ya no se puede escuchar.</p> : null}
      </div>
      <div className="ev-gy">
        {xs.length ? <Boton tono="m" className="ev-bt" onClick={() => tocar(e.ll, titulo, xs)}>{esta && S.on ? 'Pausar' : esta ? 'Seguir' : 'Escuchar todo'}</Boton> : null}
        {ll ? <button type="button" className="ev-lk" onClick={() => abrirLlave(e.ll)}>Ver la llave</button> : null}
        <BajarAudio G={G} ir={ir} />
      </div>
    </>
  );
}

/** La sección. `lista`: lo de `useLista()`. Sin grabaciones, no se dibuja */
export function Grabaciones({ liga, lista, abrirLlave, ir }) {
  const [sel, setSel] = useState('');
  const xs = lista || [];
  if (!xs.length) return null;
  const hoyK = liga.diaClave(liga.ahora);
  const total = xs.reduce((a, x) => a + (Number(x.n) || 0), 0);
  const nombre = (x) => nombreLl(liga, (liga.d.llaves || {})[x.ll], x.nombre, x.sv);
  // el que se abre solo tiene nombre y algo para escuchar: «Evento sin nombre» de entrada no invita a nadie
  const e = xs.find((x) => String(x.ll) === sel) || xs.find((x) => Number(x.n) > 0 && !/^Evento (sin nombre|de )/.test(nombre(x))) || xs[0];
  const dc = !!quienId();
  return (
    <section className="ev-gr" id="evgr" aria-labelledby="evg1">
      <div className="ev-an ev-gg">
        <div>
          <h2 className="ev-tg" id="evg1">Eventos grabados</h2>
          <p>{pl(xs.length, 'evento')} y {pl(total, 'batalla')} para escuchar. Los primeros {PREVIA_S} segundos de cada una son gratis. Con Premium las oyes enteras. {dc ? 'Si rapeaste tú, la tuya la oyes entera.' : 'La tuya la oyes entera, siempre.'}</p>
          <div className="ev-gl" role="group" aria-label="Elige un evento">
            {xs.map((x) => (
              <button type="button" key={x.ll} aria-pressed={String(x.ll) === String(e.ll)} onClick={() => setSel(String(x.ll))}>
                <Escudo sv={x.sv} t={40} className="ev-log" />
                <b>{nombre(x)}</b>
                <small>{x.dia ? diaCorto(x.dia, hoyK) : ''}<br />{pl(Number(x.n) || 0, 'batalla')}</small>
              </button>
            ))}
          </div>
        </div>
        <div className="ev-gp" id="evgp"><Panel key={e.ll} liga={liga} e={e} abrirLlave={abrirLlave} ir={ir} /></div>
      </div>
    </section>
  );
}
