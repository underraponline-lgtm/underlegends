// Tus avisos (`#/avisos`), calcada de la maqueta: prenderlos, de qué, de qué servidores, dónde te llegan y el calendario.
// El CSS es `avisos_maq.css`, bajo `.su`. La campana es la de siempre (`window.Campana`, bot/paginas/campana.js): lo que se
// elige aquí pasa por sus funciones y queda guardado en el Worker.
// ⚠️ Elegir de qué te avisamos (`tipos`) y el hilo (`hilo`) se dibujan con su interruptor sólo si la campana los trae: uno que
// no guarda sería mentira. Mientras no estén, la fila dice «Siempre» y el hilo lleva a DRA.
import { useEffect, useMemo, useState } from 'react';
import { usarCss } from '../../css.js';
import maq from './avisos_maq.css?inline';
import css from './avisos.css?inline';
import { quienMira, siglaDe, srcLogo } from '../../liga.js';
import { Foto } from '../piezas.jsx';

/** El logo de un servidor; si no carga, su sigla en el mismo círculo */
function LogoSv({ src, s }) {
  const [mal, setMal] = useState('');
  return !src || mal === src ? <i className="ax-lg gr" aria-hidden="true">{siglaDe(s)}</i> : <img src={src} alt="" loading="lazy" onError={() => setMal(src)} />;
}

const W = typeof window !== 'undefined' ? window : {};
const DRA = 'https://discord.com/channels/841017460341604382';
const ICS = typeof location !== 'undefined' && !/^(localhost|127\.|\[::1\])/.test(location.hostname) ? location.host + '/calendario.ics' : 'underlegends.pages.dev/calendario.ics';
// [clave, título, qué es, servidor o cara del ejemplo, título del ejemplo, texto del ejemplo]
const PR = [
  ['ev', 'Hay evento', 'Un aviso por evento, al minuto de que su servidor lo anuncia.', 'FFA', 'Freestyle For All', 'Evento abierto. Empieza 6:00 PM'],
  ['tu', 'Es sobre ti', 'Te toca en una llave, subes de rango, ganas una tarjeta, te felicitan o gana alguien a quien sigues.', 'yo', 'Te toca', 'Octavos en FFA'],
  ['av', 'Ya casi empieza', '15 minutos antes, sólo de los eventos en los que te anotaste.', 'FRZ', 'En 15 minutos', 'Empieza el evento de Freestyle Zone'],
  ['pa', 'Tu Pase', 'Uno por semana, el domingo por la tarde: qué te falta para el próximo nivel.', 'ul', 'Te faltan dos Tareas', 'Y llegas al siguiente nivel del Pase'],
];
const HE = {
  no: ['Que no se te pase ninguno', 'Te avisamos cuando un servidor anuncia un evento y cuando te toca a ti. Nada de publicidad, y nunca te mandamos mensajes directos.', 'Prender los avisos', 'on'],
  si: ['Avisos prendidos', 'Te llegan a este dispositivo. Abajo eliges de qué servidores, y se guarda solo.', 'Mandarme uno de prueba', 'prueba'],
  ip: ['Tres toques y listo', 'En iPhone los avisos sólo llegan si guardas la página en tu pantalla de inicio.', 'Ya la agregué', 'mira'],
  bl: ['Tu navegador los tiene bloqueados', 'Alguna vez dijiste que no, y desde aquí no podemos cambiarlo. Se arregla así:', 'Ya los permití', 'mira'],
  nn: ['Este navegador no puede', 'No sabe recibir avisos. Abre la página en Chrome, Edge o Firefox, o míralos en la campana de arriba.', 'Ver los eventos de hoy', 'ver'],
  pa: ['La campana está en pausa', 'Es por un rato y no tienes que hacer nada. Lo que elegiste sigue guardado y los avisos vuelven solos.', 'Ver los eventos de hoy', 'ver'],
  fa: ['No cargó la campana', 'Puede ser tu conexión. Lo que ya tenías prendido te sigue llegando.', 'Probar otra vez', 'mira'],
  r: ['Entra y elige tus avisos', 'Con tu cuenta sabemos cuándo te toca a ti. Si sólo quieres enterarte de los eventos, no hace falta.', 'Entrar', 'entra'],
};
const PASOS = { ip: ['Toca Compartir, abajo en Safari', 'Elige «Agregar a inicio»', 'Abre Under Legends desde ese ícono'], bl: ['Toca el ícono que está al lado de la dirección', 'Busca Notificaciones y elige Permitir', 'Vuelve aquí'] };

function useCampana() {
  const leer = () => (W.Campana ? W.Campana.estado() : null);
  const [e, setE] = useState(leer);
  const [listo, setListo] = useState(!!W.Campana);
  useEffect(() => {
    const f = () => setE(leer());
    W.addEventListener('lg:campana', f);
    const t = setTimeout(() => { f(); setListo(true); }, 900);
    return () => { W.removeEventListener('lg:campana', f); clearTimeout(t); };
  }, []);
  return [e, listo];
}

export default function Avisos({ liga, ir }) {
  usarCss('n-avisos', maq + css);
  const [e, listo] = useCampana();
  const C = W.Campana;
  const dc = quienMira().dc;
  const [dijo, setDijo] = useState('');
  const [nota, setNota] = useState('');
  const dice = (t) => { setDijo(t); setTimeout(() => setDijo(''), 4000); };
  const activa = !!(e && e.activa);
  const st = !e ? (listo ? 'fa' : 'no') : e.pausada ? 'pa' : activa ? 'si' : !e.soporta ? (e.ios && !e.instalada ? 'ip' : 'nn') : e.negado ? 'bl' : !dc ? 'r' : 'no';
  const h = HE[st];
  const svs = useMemo(() => {
    const L = e && e.svs.length ? e.svs.filter((s) => s.sv !== e.pruebaSv).map((s) => s.sv) : Object.keys(liga.svs);
    return L.filter((s) => liga.svs[s]);
  }, [e, liga]);
  const nom = (s) => (liga.svs[s] || {}).nombre || s;
  const logo = (s) => srcLogo((liga.svs[s] || {}).logo);
  const on = new Set(!e || e.todos ? svs : e.elegidos);
  const tipos = e && e.tipos;
  const prende = (k) => !tipos || tipos[k] !== false;
  // cuántos eventos por día hay en los servidores prendidos, en lo que trae el calendario
  const alDia = useMemo(() => {
    const L = (liga.d.calendario || []).filter((x) => Date.parse(x.t) <= +liga.ahora);
    const dias = Math.max(1, (+liga.ahora - Math.min(+liga.ahora, ...L.map((x) => Date.parse(x.t)))) / 86400000);
    const n = {};
    L.forEach((x) => { n[x.sv] = (n[x.sv] || 0) + 1 / dias; });
    return n;
  }, [liga]);
  const cuantos = Math.max(1, Math.round([...on].reduce((a, s) => a + (alDia[s] || 0), 0)));
  // primero los que más eventos anuncian
  const orden = useMemo(() => [...svs].sort((a, b) => (alDia[b] || 0) - (alDia[a] || 0)), [svs, alDia]);
  const haz = {
    on: () => C && C.activar(), prueba: () => { C.probar(); dice('Te mandamos uno. Si no suena en un minuto, revisa el volumen.'); }, off: () => { C.desactivar(); dice('Apagados. La campana de la página sigue ahí.'); },
    mira: () => location.reload(), ver: () => ir('eventos'), entra: () => { if (W.urlLogin) W.location.href = W.urlLogin('s'); },
  };
  const toca = (s) => {
    if (!C) return;
    if (on.has(s) && on.size === 1) { setNota('Deja al menos uno. Si no quieres ninguno, apágalos arriba.'); return; }
    // con todos prendidos no hay lista: apagar uno es elegir a los demás
    if (e.todos) svs.forEach((x) => { if (x !== s) C.elegir(x); }); else C.elegir(s);
    const n = on.has(s) ? on.size - 1 : on.size + 1;
    setNota(n === svs.length ? 'Todos prendidos.' : n === 1 ? 'Sólo ' + nom([...on].find((x) => x !== s) || s) + '.' : n + ' servidores prendidos.');
  };
  const todos = () => { if (!C || !e) return; if (!e.todos) C.elegir(''); setNota('Todos prendidos.'); };
  const cara = (x) => (x === 'ul' ? '/ul-blanco.png' : x === 'yo' ? (liga.yo && liga.avUrl(liga.yo.k, 128)) || '/ul-blanco.png' : logo(x) || '/ul-blanco.png');
  const ej = PR.filter((x) => prende(x[0]));
  const copia = () => { if (navigator.clipboard) navigator.clipboard.writeText('https://' + ICS).then(() => dice('Enlace copiado. Pégalo en tu calendario.')).catch(() => dice('No se pudo copiar.')); };
  const bg = (n) => (liga.d.r2 ? liga.d.r2 + '/web/' + n + '.webp' : '');
  return (
    <main className="su" style={{ '--i-ia-dragon-rosa': `url(${bg('ia-dragon-rosa')})` }}>
      <section className="ax" aria-labelledby="axh"><Foto className="su-bg" src={bg('ia-luna')} lazy={false} />
        <div className="an ax-g">
          <div className="ax-t" aria-live="polite">
            <h1 className="gr" id="axh">{h[0]}</h1><p>{h[1]}</p>
            {PASOS[st] ? <ol>{PASOS[st].map((x) => <li key={x}><span>{x}</span></li>)}</ol> : null}
            <div className="ax-b"><button type="button" className="bt" onClick={haz[h[3]]}>{h[2]}</button>
              {st === 'si' ? <button type="button" className="lk" onClick={haz.off}>Apagarlos todos</button> : st === 'r' ? <button type="button" className="lk" onClick={haz.on}>Sólo los eventos, sin cuenta</button> : null}</div>
            {dijo || (e && e.msg) ? <p className="ax-dj" role="status">{dijo || String(e.msg).replace(/^⚠️\s*/, '')}</p> : null}
          </div>
          <div className="ax-f" aria-hidden="true"><div className="ax-fp"><time className="gr">9:41</time>
            <div>{(ej.length ? ej : [[0, 0, 0, 'ul', 'No elegiste ninguno', 'Prende al menos uno abajo']]).map((x) => <div key={x[4]} className={'ax-a' + (activa ? '' : ' ap')}><img src={cara(x[3])} alt="" /><b>{x[4]}</b><span>{x[5]}</span></div>)}</div></div></div>
        </div></section>
      <section className="su-am su-s ax-q" aria-labelledby="axq"><div className="an">
        <div className="su-tt"><h2 className="gr" id="axq">¿De qué te avisamos?</h2><p className="ax-n"><b className="gr">{cuantos}</b><span>{(cuantos === 1 ? 'aviso de evento' : 'avisos de eventos') + ' al día, más o menos' + (activa ? '' : ', cuando los prendas')}</span></p></div>
        <div>{PR.map((x) => (tipos ? (
          <button key={x[0]} type="button" className="ax-r" role="switch" aria-checked={prende(x[0])} onClick={() => C.tipo(x[0], !prende(x[0]))}><span className="gr">{x[1]}</span><p>{x[2]}</p><span className="ax-i" aria-hidden="true"><i>Sí</i><i>No</i></span></button>
        ) : <div key={x[0]} className="ax-r"><span className="gr">{x[1]}</span><p>{x[2]}</p><b className="ax-sp">Siempre</b></div>))}</div>
      </div></section>
      <section className="su-b su-s" aria-labelledby="axs"><div className="an">
        <div className="su-tt"><div><h2 className="gr" id="axs">¿De qué servidores?</h2><p>Sólo te avisamos de los eventos que anuncian los que dejes prendidos.</p></div><button type="button" className="bt n k" onClick={todos}>Prenderlos todos</button></div>
        <div className="ax-s" role="group" aria-label="Servidores">{orden.map((s) => <button key={s} type="button" aria-pressed={on.has(s)} onClick={() => toca(s)}><LogoSv src={logo(s)} s={s} /><span>{nom(s)}</span></button>)}</div>
        <p className="ax-e" aria-live="polite">{nota}</p>
      </div></section>
      <section className="su-vd su-s" aria-labelledby="axd"><div className="an"><h2 className="gr" id="axd">¿Dónde te llegan?</h2>
        <div className="ax-d">
          <div><div><h3 className="gr">La campana</h3><p>Arriba, en cualquier página. Ahí queda todo guardado, aunque apagues lo demás.</p></div><em>Siempre está</em></div>
          <div><div><h3 className="gr">Este dispositivo</h3><p>El aviso te suena aunque tengas la página cerrada. Se prende una vez en cada celular o computadora.</p></div>{activa ? <em>Prendido aquí</em> : <button type="button" className="bt n k" onClick={haz.on}>Prender aquí</button>}</div>
          <div><div><h3 className="gr">Tu hilo en DRA</h3><p>Un lugar que sólo ves tú, dentro de nuestro servidor. Uno al día como máximo, y se borra solo a los dos días.</p></div>
            {e && e.hilo !== undefined ? <button type="button" className={'bt n ' + (e.hilo ? 'k2' : 'k')} onClick={() => C.hilo(!e.hilo)}>{e.hilo ? 'Dejar de recibir ahí' : 'Recibirlos ahí'}</button>
              : <button type="button" className="bt n k" onClick={() => W.open(DRA, '_blank', 'noopener')}>Abrir DRA</button>}</div>
        </div></div></section>
      <section className="su-n su-s ax-c" aria-labelledby="axc"><Foto className="su-bg" src={bg('ia-lluvia')} />
        <div className="an"><h2 className="gr" id="axc">Los eventos, en tu calendario</h2><p>Se suman solos y con tu hora. Si uno se cancela, también se borra solo.</p>
          <div className="ax-cb"><button type="button" className="bt n" onClick={() => { W.location.href = 'webcal://' + ICS; }}>iPhone u Outlook</button>
            <button type="button" className="bt n k2" onClick={() => W.open('https://calendar.google.com/calendar/render?cid=' + encodeURIComponent('webcal://' + ICS), '_blank', 'noopener')}>Google</button>
            <button type="button" className="lk" onClick={copia}>Copiar el enlace del calendario</button></div>
          <p className="ax-cn">El de Google sólo se puede sumar desde una computadora. Después lo ves también en el celular.</p></div></section>
    </main>
  );
}
