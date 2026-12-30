// 🎧 «AHORA MISMO» (28/11/2026). Dlx, 27/11/2026 (la retención es el objetivo): las llamadas de voz que están pasando
// AHORA en todos los servidores socios, sólo de canales públicos, con números y no con nombres, y un botón para entrar.
//
// Los datos: `GET /api/ahora` (bot/ahora.js, 30 s en el borde), que llena el grabador de Railway (grabador/ahora.js). Se
// pregunta al abrir y cada minuto, SÓLO con la pestaña a la vista. El color, el logo, el nombre y la invitación de cada
// servidor salen del lobby (`liga.svs`, de datos/colores_sv_marca.json y datos/servidores.json): acá no se escribe ninguno.
//
// ⚠️ Va DENTRO del lobby (lobby.jsx), entre tu evento y el panel: suma, no reemplaza nada. Sin llamadas no se dibuja
// («sin dato no hay pieza»). Las clases llevan `amv-` (buscadas en estilo.css, vivo.css y css/: no chocan con nada).
// 🧪 `?prev=ahora`: tres llamadas de muestra en los primeros servidores del lobby, para verlo sin que haya nadie hablando.
import { useEffect, useState } from 'react';
import { Ico } from './piezas.jsx';
import { alCambiar } from './al_dia.js';

const CADA_MS = 60000;

function prev() {
  try { return !!localStorage.getItem('lg:prev-ahora'); } catch (e) { return false; }
}

function muestra(liga, ahora) {
  const svs = Object.keys((liga && liga.svs) || {}).slice(0, 3);
  const nombres = ['Cypher abierto', 'Entrenamiento', 'Sala de espera'];
  return { t: ahora, ll: svs.map((sv, i) => ({ sv, g: '100000000000000000', c: '20000000000000000' + i, n: nombres[i],
    p: 9 - i * 3, m: 4 - i, d: ahora - (i + 1) * 17 * 60000 })) };
}

// ⚡ UN SOLO PEDIDO PARA TODOS LOS QUE LO USAN (26/12/2026): también lo miran las tarjetas de los eventos de nuevos y de regreso
// (lobby_eventos.jsx, el campo `pr`). Lo que llega queda en `window.AHORA` y se avisa con `lg:ahora`
let ultAhora = 0;
function pedirAhora(ya) {
  if (ya !== true && (document.hidden || Date.now() - ultAhora < CADA_MS - 5000)) return;
  ultAhora = Date.now();
  fetch('/api/ahora' + (ya === true ? '?r=' + ultAhora : ''), { headers: { accept: 'application/json' } })
    .then((r) => (r.ok ? r.json() : null))
    .then((j) => { if (j && Array.isArray(j.ll)) { window.AHORA = j; window.dispatchEvent(new Event('lg:ahora')); } })
    .catch(() => {});
}

if (typeof window !== 'undefined') alCambiar(['ajustes'], () => { if (window.AHORA) pedirAhora(true); });

/** `{t, ll, pr?}` de `/api/ahora`, al día cada minuto mientras la pestaña se ve. `null` hasta la primera respuesta. */
export function useAhora() {
  const [d, setD] = useState(() => (typeof window !== 'undefined' && window.AHORA) || null);
  useEffect(() => {
    const f = () => setD(window.AHORA || null);
    window.addEventListener('lg:ahora', f);
    f();
    pedirAhora();
    const otra = () => pedirAhora();
    const t = setInterval(otra, CADA_MS);
    // al volver a la pestaña, lo de ahora (si pasó el minuto): no lo de cuando se fue
    document.addEventListener('visibilitychange', otra);
    return () => { window.removeEventListener('lg:ahora', f); clearInterval(t); document.removeEventListener('visibilitychange', otra); };
  }, []);
  return d;
}

/** «hace 25 min», «hace 1 h 5 min», «recién empieza» */
export function haceCuanto(d, ahora) {
  const min = Math.floor(Math.max(0, ahora - Number(d || ahora)) / 60000);
  if (min < 1) return 'recién empieza';
  if (min < 60) return 'hace ' + min + ' min';
  const h = Math.floor(min / 60);
  return 'hace ' + h + ' h' + (min % 60 ? ' ' + (min % 60) + ' min' : '');
}

export const micros = (m) => (!m ? 'nadie con micro' : m === 1 ? '1 con micro' : m + ' con micro');

/** Los links de una llamada: la invitación del servidor (para quien no está) y el canal (para quien ya está). */
export function linksDe(x, s) {
  const canal = /^\d{15,22}$/.test(String(x.g)) && /^\d{15,22}$/.test(String(x.c))
    ? 'https://discord.com/channels/' + x.g + '/' + x.c : '';
  const inv = /^https:\/\/(discord\.gg|discord\.com\/invite)\/[A-Za-z0-9-]{2,40}\/?$/.test(String((s && s.invita) || '')) ? s.invita : '';
  return { inv, canal };
}

export function AhoraMismo({ liga }) {
  const real = useAhora();
  const ahora = Date.now();
  const d = prev() ? muestra(liga, ahora) : real;
  const svs = (liga && liga.svs) || {};
  // sólo las de servidores que el lobby conoce: sin su color ni su logo, la fila no diría de dónde es
  const ll = ((d && d.ll) || []).filter((x) => x && svs[x.sv] && Number(x.p) > 0);
  if (!ll.length) return null;
  const gente = ll.reduce((a, x) => a + Number(x.p || 0), 0);
  // 🎧 UNA POR SERVIDOR (06/12/2026, Dlx: «que sólo aparezca uno de cada sv: si Cypherhood tiene 10 pero hay otros servidores
  // que tienen a su gente ahí, Cypherhood tendrá 1»): la suya con más gente (y si empatan, la de más micros), y los servidores
  // de la más llena a la menos. La cabecera sigue contando todas las llamadas: es lo que de verdad está pasando
  const porSv = {};
  for (const x of ll) {
    const y = porSv[x.sv];
    if (!y || Number(x.p) > Number(y.p) || (Number(x.p) === Number(y.p) && Number(x.m || 0) > Number(y.m || 0))) porSv[x.sv] = x;
  }
  const una = Object.values(porSv).sort((a, b) => Number(b.p) - Number(a.p) || Number(b.m || 0) - Number(a.m || 0));
  return (
    <section className="amv" aria-label="Llamadas abiertas ahora mismo">
      <div className="amv-cab">
        <h2 className="amv-t"><i className="vivo-late" aria-hidden="true" />AHORA MISMO EN LLAMADA</h2>
        <small className="amv-n">{gente} {gente === 1 ? 'persona' : 'personas'} en {ll.length === 1 ? '1 llamada' : ll.length + ' llamadas'}</small>
      </div>
      {/* 🎧 UNA SOLA, GRANDE (02/12/2026, Dlx: «hoy se ve un bloque y el resto del espacio vacío… si hay una, que sea
          grande; con más, bien acomodadas»): con una, la fila entera con el nombre del servidor y los números en grande; con
          dos o tres, partes iguales del ancho; con más, la grilla de siempre (vivo.css, `.amv-l.uno` y `.amv-l.pocas`) */}
      {/* ↔️ UNA SOLA FILA (06/12/2026, Dlx: «que sea una sola línea, y si hay más, que se scrollee»): con más de tres, una
          fila que se desliza de costado, también en la compu (con su barra, así el mouse la puede mover) */}
      <ul className={'amv-l' + (una.length === 1 ? ' uno' : una.length <= 3 ? ' pocas n' + una.length : ' rail')}>
        {una.map((x, i) => {
          const s = svs[x.sv];
          const { inv, canal } = linksDe(x, s);
          const sigla = s.sigla || x.sv;
          const href = inv || canal;
          return (
            <li key={x.g + ':' + x.c} className="amv-c" style={{ borderLeftColor: s.color || undefined, '--amv-c': s.color || undefined }}>
              <img alt="" src={liga.logo(x.sv)} loading="lazy" />
              <span className="amv-tx">
                {una.length === 1 && s.nombre ? <em className="amv-sv">{s.nombre}</em> : null}
                <b title={x.n}>{x.n}</b>
                {/* cada dato con su «·» delante y sin cortarse: al bajar de renglón, el punto nunca queda colgando */}
                <small><em>{sigla}</em><span className="amv-dt">· <Ico n="yo" t={13} /> {x.p} en la llamada</span>
                  <span className="amv-dt">· <Ico n="micro" t={13} /> {micros(x.m)}</span></small>
                <small className="amv-h"><span className="amv-dt">{haceCuanto(x.d, ahora)}</span>
                  {inv && canal ? <span className="amv-dt">· <a href={canal} target="_blank" rel="noopener noreferrer"
                    title={'Si ya estás en ' + sigla + ', abre la llamada en Discord'}>Ya estoy en {sigla}</a></span> : null}</small>
              </span>
              {href ? <a className="amv-b" href={href} target="_blank" rel="noopener noreferrer"
                aria-label={'Unirme a ' + x.n + ' en ' + (s.nombre || sigla)}>{inv ? 'Unirme' : 'Abrir'}</a> : null}
            </li>
          );
        })}
      </ul>

    </section>
  );
}
