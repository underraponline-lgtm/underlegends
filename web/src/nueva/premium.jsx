// 💎 LA VENTANA DE PREMIUM: la que abre el botón «Premium» de la cabecera, el del Menú y «Probar 14 días gratis» del Lobby.
// Traspasada de la maqueta (`#hja.v-pre` / `#h-pre`), no rehecha: mismo HTML, mismas medidas (premium.css).
//
// ⚠️ LA PRUEBA SE PIDE AQUÍ MISMO, con la misma ruta de la página del Pase (`premium-prueba`). El servidor decide si puede:
// sin verificar, ya usada o ya con Premium, el botón cambia por lo que esa persona sí puede hacer.
// ⚠️ LAS LETRAS SON DE MUESTRA: tu nombre en cuatro letras de las que ya servimos. El tag de verdad se dibuja a mano.
import { useEffect, useState } from 'react';
import { Hoja } from './piezas.jsx';
import { usarCss } from '../css.js';
import css from './premium.css?inline';
import { cargarMano } from './letras/mano.js';
import { cargarMuestras } from './letras/muestras.js';
import { pasePost, pedirPase, usePase } from '../pase.js';

const W = window;
export const PRUEBA_DIAS = 14;
/** En qué está la prueba para quien mira (copia de `estadoPrueba()` de web/src/premium_prueba.jsx) */
export function estadoPrueba(dc, P) {
  if (!dc) return 'entrar';
  if (P && P.premium && P.premium.prueba) return 'activa';
  const e = P && P.prueba;
  if (!e || e.por === 'ya_premium' || e.por === 'ya_tuviste' || e.por === 'sin_temporada') return null;
  if (e.por === 'usada') return 'usada';
  if (e.por === 'verificar') return 'verificar';
  return e.puede ? 'puede' : null;
}
export const PRUEBA_MAL = { verificar: 'Primero verifica tu cuenta.', usada: 'Ya usaste tu prueba.', ya_premium: 'Ya tienes Premium.', ya_tuviste: 'Ya tuviste Premium esta temporada.',
  sin_temporada: 'El Pase todavía no arrancó: prueba en un rato.', cuenta: 'Entra con tu cuenta para pedirla.' };
export const tienePremium = (P) => !!(P && P.premium && (P.premium.hasta == null || Date.now() < P.premium.hasta));
/** Si ya tienes Premium, con lo que la página ya sabe: escucha, nunca lo pide (la cabecera está en todas las páginas) */
export function useYaPremium() {
  const [si, setSi] = useState(() => tienePremium(W.PASE));
  useEffect(() => { const f = () => setSi(tienePremium(W.PASE)); f(); W.addEventListener('lg:pase', f); return () => W.removeEventListener('lg:pase', f); }, []);
  return si;
}
/** Abre la ventana desde cualquier página */
export const abrirPremium = () => { try { W.dispatchEvent(new Event('lg:premium')); } catch (e) { /* sin ventana */ } };

// ✍️ LA LETRA DE TU AKA (Premium): tu nombre grande del Lobby va con ella, como en la maqueta. Sin elegir, la primera.
// Se guarda en este aparato; que la vean los demás en tu perfil pide servidor
export const letraMia = () => { let i = 0; try { i = Number(localStorage.getItem('lg:letra')) || 0; } catch (e) { /* sin guardar */ } return LETRAS[i] ? i : 0; };
export const nombreLetra = (i) => (LETRAS[i] || LETRAS[0])[0];
export function useLetraMia() {
  const [i, setI] = useState(letraMia);
  useEffect(() => { const f = () => setI(letraMia()); W.addEventListener('lg:letra', f); return () => W.removeEventListener('lg:letra', f); }, []);
  return i;
}
const guardarLetra = (i) => { try { localStorage.setItem('lg:letra', String(i)); } catch (e) { /* queda sólo por ahora */ } W.dispatchEvent(new Event('lg:letra')); };
// la que elegiste en otro dispositivo (sync_cuenta.js)
if (W.addEventListener) W.addEventListener('lg:ui', (e) => { if (Array.isArray(e.detail) && e.detail.includes('lg:letra')) W.dispatchEvent(new Event('lg:letra')); });

const LETRAS = [['New Rocker', 400], ['Sedgwick Ave Display', 400], ['Rubik Wet Paint', 400], ['Metal Mania', 400]];
const letra = ([f, w]) => ({ fontFamily: "'" + f + "'", fontWeight: w, fontStretch: '100%', textTransform: 'none' });

function Adentro({ liga, dc, ir, cerrar }) {
  const P = usePase(!!dc);
  const [cual, setCual] = useState(-1);
  useEffect(() => { cargarMano(); cargarMuestras(); }, []);
  const [ocup, setOcup] = useState(false);
  const [msg, setMsg] = useState('');
  const r2 = liga && liga.d && liga.d.r2 ? liga.d.r2 + '/web/' : '';
  const yo = (dc && dc.clave && liga && liga.persona && liga.persona(dc.clave)) || null;
  const aka = (yo && yo.n) || (dc && dc.n) || 'Tu AKA';
  const tiene = tienePremium(P), e = estadoPrueba(dc, P);
  // con Premium, se abre con la tuya marcada; tocar otra la cambia de verdad
  const cualVa = cual >= 0 ? cual : tiene ? letraMia() : -1;
  const sinVer = !!dc && (!dc.clave || e === 'verificar');
  const va = (r) => { cerrar(); ir(r); };
  const pedir = async () => {
    if (ocup) return;
    setOcup(true); setMsg('');
    const r = await pasePost('premium-prueba', { si: true });
    if (!(r && r._ok && r.ok)) setMsg((r && PRUEBA_MAL[r.error]) || 'No se pudo: prueba de nuevo.');
    await pedirPase();
    setOcup(false);
  };
  // mientras llega tu Pase se ve lo de la prueba, con el botón esperando: nunca «ya la usaste» sin saberlo
  const llega = !!dc && !sinVer && P === undefined;
  const puede = !tiene && (e === 'puede' || e === 'entrar' || llega);
  const boton = tiene ? ['Ver mis premios', () => va('pase')]
    : e === 'entrar' ? ['Entrar', () => { cerrar(); W.location.assign(typeof W.urlLogin === 'function' ? W.urlLogin() : '/freestyle-rap/entrada'); }]
      : sinVer ? ['Verificarme', () => va('cuenta/verificar')]
        : puede ? ['Empezar ahora', pedir] : ['Cómo conseguirlo', () => va('pase/premium')];
  const Img = ({ n, red }) => (r2 ? <img src={r2 + n + '.webp'} alt="" loading="lazy" style={red ? { borderRadius: '50%', objectFit: 'cover' } : undefined} /> : null);
  return (
    <div className="pre-c" style={{ '--n': aka.length }}>
      <div className="pgd">
        <div>
          {r2 ? <img className="ins" src={r2 + 'k-insignia-premium.webp'} alt="" /> : null}
          <h2 className="gr">{tiene ? 'Ya eres Premium' : puede || sinVer ? PRUEBA_DIAS + ' días de Premium, gratis' : 'Vuelve a tener Premium'}</h2>
          <p className="gra">{tiene ? (P.premium.prueba ? 'Lo que ganes estos ' + PRUEBA_DIAS + ' días es tuyo para siempre.' : 'Lo que ganes con Premium es tuyo para siempre.')
            : sinVer ? 'Primero verifica tu cuenta. Después lo pruebas gratis, sin tarjeta.'
              : puede ? 'Sin tarjeta y sin letra chica. Al terminar, lo que ganaste se queda contigo.' : 'Ya usaste tus días gratis. Lo que ganaste sigue siendo tuyo.'}</p>
          {msg ? <p className="gra" role="alert"><b>{msg}</b></p> : null}
          <button type="button" className="bt k" disabled={ocup || llega} onClick={boton[1]}>{ocup ? 'Un momento' : boton[0]}</button>
        </div>
        <div className="aks">
          <b className="gr akp" style={cualVa >= 0 ? letra(LETRAS[cualVa]) : undefined}>{aka}</b>
          <p>Tu AKA con su propia letra. Prueba una:</p>
          <div className="ak2">{LETRAS.map((l, i) => <button type="button" key={l[0]} aria-pressed={i === cualVa} aria-label={aka + ', letra ' + (i + 1)} style={{ fontFamily: "'" + l[0] + "'", fontWeight: l[1] }} onClick={() => { setCual(i); if (tiene) guardarLetra(i); }}>{aka}</button>)}</div>
        </div>
      </div>
      <ul className="ben">
        <li><Img n="k-caja" /><b>Otro premio en cada nivel</b>La segunda fila del Pase Rapero.</li>
        <li><Img n="k-brillo" /><b>20 % más en tus tareas</b>Subes de nivel más rápido.</li>
        <li><Img n="camiseta" /><b>Descuento en la Tienda</b>Y piezas que sólo tú puedes llevarte.</li>
        <li><Img n="q-rey" red /><b>Todas las plazas del mapa</b>No sólo las que tienes cerca.</li>
        <li><Img n="ia-metro" red /><b>La página, a tu gusto</b>Tus colores y el fondo que quieras.</li>
        <li><Img n="escena" red /><b>Tu propia imagen de fondo</b>En tu perfil y en el versus, desde el nivel 5 del Pase.</li>
      </ul>
      <p className="des2"><b>¿Y después de los {PRUEBA_DIAS} días?</b> Se sortea gratis y algunos eventos lo dan de premio. Nadie te cobra nada.</p>
    </div>
  );
}

export function VentanaPremium({ liga, dc, ir, abierta, alCerrar }) {
  usarCss('n-premium', css);
  const muro = liga && liga.d && liga.d.r2 ? liga.d.r2 + '/web/muro.webp' : 'negro';
  return <Hoja abierta={abierta} alCerrar={alCerrar} etiqueta="Premium" className="v-pre" fondo={muro}>{abierta ? <Adentro liga={liga} dc={dc} ir={ir} cerrar={alCerrar} /> : null}</Hoja>;
}
