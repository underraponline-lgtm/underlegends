// 🔑 LO QUE VE QUIEN NO ESTÁ VERIFICADO al tocar una página cerrada (la regla, en `puerta.js`). No dice «no puedes»: enseña lo que se
// abre, con lo de verdad, y los dos pasos. Dos salidas, porque llega gente distinta: el que es nuevo y el que ya se verificó y sólo
// perdió la sesión. ⚠️ Todo sale de la Liga: sin dato, esa pieza no se dibuja.
import { Suspense, lazy, useEffect, useState } from 'react';
import { usarCss } from '../css.js';
import { limpio, num, utc } from '../liga.js';
import { entrar } from './entrar.js';
import { Boton, Escudo, Foto, Tarjeta } from './piezas.jsx';
import { guardaDestino, nombrePagina } from './puerta.js';
import css from './puerta.css?inline';

// quien ya entró ve los pasos de verdad, no un «Terminar» que lo mandaba otra vez a Discord (02/01/2027)
const Verificar = lazy(() => import('./paginas/verificar.jsx'));
const W = window;
// la escena de cada página: las nuestras, las mismas que ya usa
const ESCENA = { eventos: 'ia-plaza', llave: 'ia-plaza', ranking: 'ia-microfono', tarjetas: 'ia-microfono', r: 'ia-microfono', videos: 'capucha', plazas: 'ia-callejon', tienda: 'ia-mercado', pase: 'co-gente', inventario: 'co-gente',
  ligas: 'ia-plaza', salon: 'co-gente', rival: 'ia-libreta', crews: 'ia-luna', crew: 'ia-luna', votar: 'ia-plaza' };

/** Los que vienen, del más cercano al más lejano */
const vienen = (liga) => {
  const t0 = liga.ahora || Date.now();
  return ((liga.d && liga.d.calendario) || []).filter((e) => e && e.t && !e.jugado && e.mod !== 'Duelo' && utc(e.t) > t0).sort((p, q) => utc(p.t) - utc(q.t));
};
function dice(liga, ruta, n) {
  const gente = (liga.d && liga.d.gente) || 0;
  return {
    eventos: (n > 1 ? 'Hay ' + n + ' eventos por venir. ' : '') + 'Te anotas con un toque y te avisamos cuando te toque.',
    ranking: (gente ? num(gente) + ' raperos pelean por su puesto. ' : '') + 'Mira quién va primero y a quién le puedes ganar.',
    videos: 'Las batallas y los minutazos de la Liga, completos.',
    plazas: 'Dónde se rapea en la calle cerca de ti, y quién va.',
    tienda: 'Efectos, marcos y fondos para tu tarjeta. Se pagan con los Puntos que ganas compitiendo.',
    pase: '50 niveles con premio, Misiones nuevas cada semana y Drops para abrir.',
    tarjetas: 'La tarjeta de cada rapero. La tuya es la primera que se abre.',
    rival: 'Alguien de tu nivel con ganas de batallar, ahora.',
    crews: 'Arma la tuya o únete a una: sus puntos suman juntos.',
    '': 'Tu tarjeta, quién está rapeando ahora y lo que puedes ganar hoy.',
  }[ruta.pagina] || 'Gente de tu nivel para batallar, crews y todo lo que está pasando en la Liga.';
}

/** Lo que se abre: una ventana a cada parte, con lo de verdad adentro */
function Adentro({ liga, L }) {
  const r2 = liga.d && liga.d.r2 ? liga.d.r2 + '/web/' : '', T = ((liga.d && liga.d.tabla) || []).slice(0, 3);
  const X = [
    ['co', 'Tu tarjeta', 'La de Servidor sale al verificarte, con tu nombre y tu foto', T[0] ? <Tarjeta k={T[0].k} carta="servidor" chica /> : null],
    ['rk', 'El Ranking', 'Quién va primero, y a cuánto estás de pasarlo', <span className="pu-tr" key="t">{[T[1], T[0], T[2]].map((f) => (f ? <Tarjeta key={f.k} k={f.k} chica /> : null))}</span>],
    L.length ? ['ev', 'Los eventos', 'Te anotas con un toque', <ul key="e">{L.slice(0, 2).map((e, i) => <li key={i}><Escudo sv={e.sv} t={40} /><b>{limpio(e.n)}</b><span>{liga.dia(e.t)}</span></li>)}</ul>] : null,
    ['ft', 'Los videos', 'Batallas y minutazos completos', <Foto key="v" src={r2 && r2 + 'v-m.webp'} />],
    ['ic', 'Drops', 'Ábrelos y mira qué te toca', <Foto key="d" src={r2 && r2 + 'dr-drop.webp'} />],
    ['ft', 'Buscar rival', 'Alguien de tu nivel, ahora', <Foto key="b" src={r2 && r2 + 'ia-libreta.webp'} />],
    ['ft', 'Las crews', 'Arma la tuya o únete a una', <Foto key="c" src={r2 && r2 + 'ia-luna.webp'} />],
    ['ic', 'La Tienda', 'Efectos, marcos y ropa', <Foto key="s" src={r2 && r2 + 'camiseta.webp'} />],
  ].filter((x) => x && x[3]);
  return <div className="pu-ad">{X.map(([c, t, d, v]) => <div key={t} className={'pu-' + c}><div className="pu-vi" aria-hidden="true">{v}</div><b className="gr">{t}</b><p>{d}</p></div>)}</div>;
}

export default function Puerta({ liga, ruta, dc, ir }) {
  usarCss('n-puerta', css);
  const [, otra] = useState(0);
  const [nombre] = nombrePagina(ruta), r2 = liga.d && liga.d.r2 ? liga.d.r2 + '/web/' : '';
  const L = vienen(liga), yo = !!(dc && dc.id);
  const donde = ruta.pagina + '/' + ruta.partes.join('/');
  useEffect(() => {
    guardaDestino();
    // quien se verificó en DRA y volvió: la sesión alcanza para enterarse, sin otro viaje
    if (yo && W.refrescarVerificado) W.refrescarVerificado();
  }, [donde, yo]); // eslint-disable-line react-hooks/exhaustive-deps
  // 🚪 por qué no entraste (`ENTRAR_ERR` de cuenta.js): volvías al mismo botón como si no lo hubieras tocado
  useEffect(() => {
    const f = () => otra((n) => n + 1);
    W.addEventListener('lg:cuentaest', f);
    return () => W.removeEventListener('lg:cuentaest', f);
  }, []);
  if (yo) return <Suspense fallback={<main className="su" />}><Verificar liga={liga} ir={ir} puerta /></Suspense>;
  return (
    <main className="pu">
      <section className="pu-h" aria-labelledby="puh">
        <Foto className="pu-bg" src={r2 && r2 + (ESCENA[ruta.pagina] || 'ia-luna') + '.webp'} lazy={false} />
        <div className="an pu-g">
          <div className="pu-t">
            <p className="pu-ci gr">{nombre}</p>
            <h1 className="gr" id="puh"><span>Verifícate</span><span>y entra</span></h1>
            <p className="pu-d">{dice(liga, ruta, L.length)}</p>
            {W.ENTRAR_ERR ? <p className="pu-er" role="alert">{W.ENTRAR_ERR}</p> : null}
            <div className="pu-b">
              <Boton onClick={() => entrar('d')}>Verificarme gratis</Boton>
              <button type="button" className="lk" onClick={() => entrar()}>Ya estoy verificado</button>
            </div>
          </div>
          <ol className="pu-p" aria-label="Los dos pasos">
            <li><i className="gr" aria-hidden="true">1</i><div><b className="gr">Entra con tu cuenta</b><p>La misma con la que hablas en tus servidores. Te sumamos a DRA, nuestra casa.</p></div></li>
            <li><i className="gr" aria-hidden="true">2</i><div><b className="gr">Elige tu país</b><p>Compites con tu bandera. Con eso queda.</p></div></li>
          </ol>
        </div>
      </section>
      <section className="pu-s" aria-labelledby="pus"><div className="an"><h2 className="gr" id="pus">Todo esto se abre</h2><Adentro liga={liga} L={L} /></div></section>
    </main>
  );
}
