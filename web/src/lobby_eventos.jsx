// 🏠 LAS DOS TARJETAS DEL LOBBY (26/12/2026). Dlx: «si dale, arma las tarjetas del lobby».
//   · 🐣 nuevo (2 eventos o menos en la temporada, o sin cuenta): «Tu primera competencia», con la fecha y «Anotarme».
//   · 🔁 45 días o más sin competir: «Te guardamos un lugar», con la fecha del evento de regreso.
//   · quien compite seguido no ve nada en el Lobby. En Eventos están las dos, para todos.
//
// La regla vive en el Worker (bot/lobby_eventos.js). Lo público viaja en `/api/ahora` (`pr`: cuándo, quién conduce y cuántos,
// nunca quiénes) y lo tuyo en `/api/avisos/racha` (`lob`): dos pedidos que la página ya hacía. Anotarse es
// `POST /api/avisos/lobby-evento` con tu sesión, y va a la misma lista que los botones de Discord.
// ⏸️ SIN QUIEN LO CONDUZCA NO SALE PARA NADIE, sólo para Dlx y marcada; pasada la hora se va sola («sin dato no hay pieza»).
// 🧪 `?prev=lobbynuevo` y `?prev=lobbyvuelve`: un ejemplo que no anota a nadie (`?noprev=…` lo saca).
// ⚠️ Clases con prefijo `lev-`: las del prototipo son globales dentro del shadow root (ver CLAUDE.md).
import { useEffect, useRef, useState } from 'react';
import { useAhora } from './ahora_mismo.jsx';
import { useRacha } from './racha.js';
import { diaISO, hora, limpio } from './liga.js';
import CSS_LEV from './css/lobby_eventos.css?inline';
import { usarCss } from './css.js';

// 🎨 al dibujar la primera tarjeta y no al cargar el archivo: éste viaja con el Inicio, y ahí todavía no hay dónde ponerlo
const conCss = () => usarCss('lobby_eventos', CSS_LEV);

const W = typeof window !== 'undefined' ? window : {};
const ET = 'America/New_York';
const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

//: título y qué es, por actividad (`ACTIVIDADES` de bot/nuevos.js). El primero es para quien nunca compitió; `otra`, con 1 o 2 eventos
const TXT = {
  nuevos: {
    comp: { t: 'Tu primera competencia', otra: 'Compite con otros nuevos', p: 'Uno contra uno y con jurado, sólo entre gente que empieza.' },
    cypher: { t: 'Tu primer cypher', otra: 'Un cypher para nuevos', p: 'Rapear en ronda y sin eliminaciones, sólo entre gente que empieza.' },
    din: { t: 'Tu primera dinámica', otra: 'Una dinámica para nuevos', p: 'Rimas en grupo y sin presión, sólo entre gente que empieza.' },
    entr: { t: 'Tu primer entrenamiento', otra: 'Un entrenamiento para nuevos', p: 'Alguien del equipo te enseña lo básico, en un grupo que recién empieza.' },
  },
  vuelve: {
    comp: { t: 'Te guardamos un lugar', p: 'Una competencia uno contra uno y con jurado, entre gente que también vuelve.' },
    cypher: { t: 'Te guardamos un lugar', p: 'Un cypher sin eliminaciones, entre gente que también vuelve.' },
    din: { t: 'Te guardamos un lugar', p: 'Rimas en grupo y sin presión, entre gente que también vuelve.' },
    entr: { t: 'Te guardamos un lugar', p: 'Un entrenamiento para tomar ritmo, entre gente que también vuelve.' },
  },
};
const ETIQUETA = { nuevos: 'Evento para nuevos', vuelve: 'Evento de regreso' };
const PARA = { nuevos: 'Es para quienes tienen 2 eventos o menos en la temporada.', vuelve: 'Es para quienes llevan 45 días o más sin competir.' };
const RESP = {
  jugo: 'Ya tienes más de 2 eventos: este es para los que empiezan.', activo: 'Compitiste hace poco: este es para los que vuelven.',
  sin_dato: 'Todavía no puedo saber si es para ti. Prueba en una hora.', no_esta: 'Este evento ya no está en la agenda.',
  espera: 'Muchos toques seguidos. Espera unos minutos.', ocupado: 'Discord no contesta. Prueba en un minuto.',
};
const NO_PUDE = 'No pude anotarte ahora. Prueba en un minuto.';

const prende = (n) => { try { return localStorage.getItem('lg:prev-' + n) === '1'; } catch (e) { return false; } };
const previa = () => (prende('lobbynuevo') ? 'nuevos' : prende('lobbyvuelve') ? 'vuelve' : '');
/** El ejemplo de la vista previa: las dos fechas de enero (o en una semana, si ya pasaron) */
function ejemplo() {
  const c = (t) => (t > Date.now() ? t : Date.now() + 7 * 86400000);
  return { nuevos: { a: 'comp', c: c(Date.UTC(2027, 0, 5, 1)), h: 'Nombre del host', n: 5 }, vuelve: { a: 'comp', c: c(Date.UTC(2027, 0, 12, 1)), h: 'Nombre del host', n: 3 } };
}

/** La fecha en hora del este: `{dia: 'Lunes', n: 4, mes: 'enero', h: '8 PM'}` */
export function fechaET(ms) {
  const p = {};
  new Intl.DateTimeFormat('en-US', { timeZone: ET, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true })
    .formatToParts(new Date(ms)).forEach((x) => { p[x.type] = x.value; });
  const sem = new Date(Date.UTC(+p.year, +p.month - 1, +p.day)).getUTCDay();
  return { dia: DIAS[sem], n: +p.day, mes: MESES[+p.month - 1], h: p.hour + (p.minute === '00' ? '' : ':' + p.minute) + ' ' + p.dayPeriod };
}
/** La hora de quien mira (la zona de Ajustes si eligió una), o `null` si es la misma del este. Con el día, si cambia */
function tuHora(ms) {
  const d = new Date(ms);
  const suya = diaISO(d);
  const et = new Intl.DateTimeFormat('en-CA', { timeZone: ET, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
  const z = (W.zona && W.zona()) || undefined;
  const reloj = (tz) => new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit', hourCycle: 'h23' }).format(d);
  try { if (suya === et && reloj(z) === reloj(ET)) return null; } catch (e) { return null; }
  if (suya === et) return { h: hora(d) };
  const [y, m, dd] = suya.split('-').map(Number);
  return { dia: DIAS[new Date(Date.UTC(y, m - 1, dd)).getUTCDay()].toLowerCase() + ' ' + dd, h: hora(d) };
}

// ✋ lo que se tocó antes de entrar con Discord: a la vuelta se anota solo, una vez y sólo si pasaron menos de 5 minutos
const PEND = 'lg:lev';
const dejarPend = (t) => { try { sessionStorage.setItem(PEND, JSON.stringify({ t, h: Date.now() })); } catch (e) { /* lo toca de nuevo */ } };
function tomarPend(t) {
  try {
    const x = JSON.parse(sessionStorage.getItem(PEND) || 'null');
    if (!x || x.t !== t) return false;
    sessionStorage.removeItem(PEND);
    return Date.now() - x.h < 5 * 60000;
  } catch (e) { return false; }
}

async function mandar(t, si) {
  try {
    const r = await fetch('/api/avisos/lobby-evento', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ t, si }) });
    return Object.assign({ http: r.status }, await r.json().catch(() => ({})));
  } catch (e) { return null; }
}

/** Lo que cambió queda en los dos datos que ya tiene la página: la otra tarjeta y la otra página lo ven al momento */
function anotarLocal(t, j) {
  if (W.RACHA && W.RACHA.lob && W.RACHA.lob[t]) {
    W.RACHA = Object.assign({}, W.RACHA, { lob: Object.assign({}, W.RACHA.lob, { [t]: Object.assign({}, W.RACHA.lob[t], { an: j.an }) }) });
    W.dispatchEvent(new Event('lg:racha'));
  }
  if (W.AHORA && W.AHORA.pr && W.AHORA.pr[t]) {
    W.AHORA = Object.assign({}, W.AHORA, { pr: Object.assign({}, W.AHORA.pr, { [t]: Object.assign({}, W.AHORA.pr[t], { n: j.n }) }) });
    W.dispatchEvent(new Event('lg:ahora'));
  }
}

//: las clases de sus botones: las de la página de antes, o las que mande la nueva (`nueva/paginas/lobby_eventos.jsx`, 31/12/2026)
const BOT = { ir: 'btn verde', sec: 'btn lev-sec' };

function Tarjeta({ liga, dc, t, e, mio, ev, prev, enEventos, bot = BOT }) {
  useState(conCss);
  const [an, setAn] = useState(null);
  const [nota, setNota] = useState('');
  const [dra, setDra] = useState(false);
  const [yendo, setYendo] = useState(false);
  const ocupado = useRef(false);
  const listo = useRef(0);
  const estoy = an == null ? !!(mio && mio.an) : an;
  const tx = (TXT[t][e.a] || TXT[t].comp);
  const f = fechaET(e.c);
  const th = tuHora(e.c);
  const invita = (((liga.svs || {}).DRA) || {}).invita || '';

  const ir = async (si, sola) => {
    // un doble toque no cuenta dos veces, ni cae en el botón que apareció en el mismo lugar
    if (ocupado.current || Date.now() - listo.current < 900) return;
    if (e.falta) { setNota('Se prende para todos cuando le pongas quién conduce.'); return; }
    if (prev) { listo.current = Date.now(); setAn(si); setNota(si ? 'Así se ve al anotarse. Es la vista previa: no se anotó a nadie.' : ''); return; }
    const entrar = () => { dejarPend(t); if (W.urlLogin) W.location.href = W.urlLogin('s'); };
    if (!dc) { entrar(); return; }
    ocupado.current = true;
    setYendo(true);
    const j = await mandar(t, si);
    ocupado.current = false;
    listo.current = Date.now();
    setYendo(false);
    // (la que sale sola a la vuelta no vuelve a ir a Discord: sería un ciclo)
    if (j && j.http === 401 && !sola) { entrar(); return; }
    setDra(!!j && j.estado === 'entra_dra');
    if (!j || !j.estado) { setNota(NO_PUDE); return; }
    if (j.estado === 'entra_dra') { setNota(''); return; }
    if (j.an != null) { setAn(!!j.an); anotarLocal(t, j); }
    setNota(RESP[j.estado] || (j.an ? '¡Listo! Tu lugar está guardado.' : 'Listo, ya no estás anotado.'));
  };
  // de vuelta de Discord, con tu cuenta y sabiendo que es para ti: se termina lo que tocaste
  const puede = !!(dc && mio && mio.p && !mio.an);
  useEffect(() => { if (puede && !prev && !e.falta && tomarPend(t)) ir(true, true); }, [puede]); // eslint-disable-line react-hooks/exhaustive-deps

  // en Eventos la ven todos: a quien no le toca se le dice para quién es, sin un botón que le va a decir que no
  const ajena = !prev && !e.falta && !!mio && !mio.p && !estoy;
  const donde = ['Discord Rap Español', e.d ? limpio(e.d) : ''].filter(Boolean).join(' · ');
  return (
    <article className={'lev' + (estoy ? ' anotado' : '')} aria-labelledby={'lev-' + t}>
      <div className="lev-dia" aria-hidden="true"><span>{f.dia.slice(0, 3)}</span><b>{f.n}</b><span>{f.mes === 'marzo' ? 'MZO' : f.mes.slice(0, 3).toUpperCase()}</span></div>
      <div className="lev-tx">
        <p className="lev-et"><span>{estoy ? 'Estás anotado' : ETIQUETA[t]}</span>
          {prev ? <em>Vista previa</em> : e.falta ? <em>Sólo la ves tú: falta quién conduce</em> : null}</p>
        <h2 id={'lev-' + t}>{t === 'nuevos' && ev > 0 ? tx.otra : tx.t}</h2>
        <p className="lev-f"><b>{f.dia + ' ' + f.n + ' de ' + f.mes}</b> <b>{f.h + ' ET'}</b>
          {th ? <span className="lev-tu"><span>En tu hora:</span> {th.dia ? <><span>{th.dia}</span>, </> : null}<span>{th.h}</span></span> : null}</p>
        <p className="lev-p">{tx.p}</p>
        <p className="lev-m"><span>{donde}</span>{e.h ? <span><span>Conduce</span>{' ' + limpio(e.h)}</span> : null}
          {e.n > 0 ? <span>{e.n === 1 ? '1 anotado' : e.n + ' anotados'}</span> : null}</p>
      </div>
      <div className="lev-acc">
        {ajena ? <p className="lev-para">{PARA[t]}</p> : (
          <>
            {dra && !estoy ? (
              <>
                <p className="lev-para">Se compite en Discord Rap Español y todavía no estás ahí.</p>
                {invita ? <a className={bot.ir} href={invita} target="_blank" rel="noopener noreferrer">Entrar al servidor</a> : null}
              </>
            ) : null}
            <button type="button" className={estoy || dra ? bot.sec : bot.ir} aria-disabled={yendo || undefined} onClick={() => ir(!estoy)}>
              {yendo ? 'Un momento…' : estoy ? 'Ya no puedo' : dra ? 'Ya entré, anótame' : 'Anotarme'}</button>
            {!dc && !prev && !e.falta ? <p className="lev-con">{enEventos ? PARA[t] : 'Entras con tu cuenta de Discord.'}</p> : null}
            {estoy && !nota ? <p className="lev-con">Te lo recordamos en Discord 30 minutos antes.</p> : null}
          </>
        )}
        <p className="lev-nota" role="status">{nota}</p>
      </div>
    </article>
  );
}

/** Los eventos que hay para mostrar, los que ya pasaron afuera, y lo tuyo */
function useEventos(dc) {
  const A = useAhora();
  const R = useRacha(!!dc);
  const [, tic] = useState(0);
  const prev = previa();
  const lob = (dc && R && R.lob) || null;
  // a Dlx, además, los que todavía no tienen quién conduzca (`ver`: sólo se los manda el Worker a su sesión)
  const todos = prev ? ejemplo() : Object.assign({}, lob && lob.ver, A && A.pr);
  const E = {};
  let fin = 0;
  for (const t of ['nuevos', 'vuelve']) {
    const e = todos[t];
    if (!e || !(e.c > Date.now())) continue;
    E[t] = e;
    fin = fin ? Math.min(fin, e.c) : e.c;
  }
  // ⏱️ a la hora del evento la tarjeta se va, aunque la pestaña siga abierta (`setTimeout` no cuenta más de 24 días)
  useEffect(() => {
    if (!fin) return undefined;
    const x = setTimeout(() => tic((n) => n + 1), Math.min(fin - Date.now() + 500, 20 * 86400000));
    return () => clearTimeout(x);
  }, [fin]);
  return { E, lob, prev };
}

/** 🏠 Arriba del Inicio: la tuya, o nada */
export function EventoLobby({ liga, dc, bot }) {
  const { E, lob, prev } = useEventos(dc);
  const mia = (t) => !!(E[t] && (E[t].falta || (lob && lob[t] && lob[t].p)));
  const t = prev || (!dc ? 'nuevos' : mia('vuelve') ? 'vuelve' : 'nuevos');
  if (!E[t] || (!prev && dc && !mia(t))) return null;
  return (
    <section className="lev-lobby" aria-label="Un evento para ti">
      <Tarjeta key={t} liga={liga} dc={dc} t={t} e={E[t]} mio={lob && lob[t]} ev={(lob && lob.ev) || 0} prev={!!prev} bot={bot} />
    </section>
  );
}

/** 📅 En Eventos: los dos, para todos */
export function EventosParaTi({ liga, dc, bot }) {
  const { E, lob, prev } = useEventos(dc);
  const ts = Object.keys(E);
  if (!ts.length) return null;
  return (
    <section className={'lev-evs' + (ts.length > 1 ? ' dos' : '')} aria-label="Eventos para nuevos y de regreso">
      {ts.map((t) => <Tarjeta key={t} liga={liga} dc={dc} t={t} e={E[t]} mio={lob && lob[t]} ev={(lob && lob.ev) || 0} prev={!!prev} enEventos bot={bot} />)}
    </section>
  );
}
