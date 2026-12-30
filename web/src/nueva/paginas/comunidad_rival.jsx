// BUSCAR RIVAL: entrar a la fila (con voz o escrita), ver que ya te juntaron, y qué pasa mientras tanto.
// Es la misma fila de hoy (`bot/busco.js`): `GET /api/busco` con tu sesión y `POST /api/busco/entrar` y `/salir`
// (la lógica es la de `web/src/busco.jsx`; `pedir()` no está exportada allá y va copiada aquí, es media docena de líneas).
// «Gente de tu nivel» sale del ELO de la semana (`liga.d.div`), del historial (`/api/perfiles`: lo último de cada uno y
// lo que pasó entre ustedes) y el reto es una batalla libre (`libres.js`: `libre-crear`, a las 6 o a las 9 PM del este).
// La cuenta de los 45 minutos corre desde que tocaste «Buscar» en este navegador (el servidor no dice desde cuándo).
// 🤝 «Dupla» y «Buscan dupla» no son la fila: van por su lado (comunidad_dupla.jsx).
import { useEffect, useMemo, useState } from 'react';
import { hora, limpio, num, quienMira, siglaDe, utc } from '../../liga.js';
import { ERR_LIBRE, libreAccion, useLibres } from '../../libres.js';
import { HOJA } from '../../busco.jsx';
import { Bandera, Boton, Cara, Vacio } from '../piezas.jsx';
import { useAhora } from '../../ahora_mismo.jsx';
import { armarCal, diaCorto, escena, tituloDe, usePerfilesLiga } from './eventos_util.jsx';
import { BuscanDupla, useDupla } from './comunidad_dupla.jsx';
import { Img, ImgTarjeta, Preguntas, W, cls, entrar, tieneTarjeta } from './comunidad_util.jsx';

const NO = {
  apagado: 'Buscar rival todavía no abre.', tope: 'Ya buscaste 6 veces hoy. Mañana de nuevo.', entrar: 'Entra con tu cuenta para buscar rival.',
  verificate: 'Verifícate en DRA para buscar rival: así te podemos sumar al hilo de la batalla.', batallando: 'Ya estás en una escrita: termínala primero.',
};
const MODO = {
  escrita: ['Escrita', 'Dos rondas de cuatro barras, por turnos. Vota la gente y quien gana se lleva un Dragón Drop, un premio sorpresa.'],
  voz: ['Con voz', 'Se abre un hilo para los dos y les dice a qué sala entrar. Es amistosa y nadie la puntúa.'],
  dupla: ['Dupla', 'Te ve la gente que también busca. Si uno acepta, se anotan juntos a los eventos por parejas.'],
};
// las salas que suenan todo el día (los mismos nombres que el Lobby)
const SALA = { boombap: 'Boombap', tempo: 'Doble tempo', drill: 'Drill', mix: 'Mix' };
const PASOS = [['Ahora', 'Entras a la fila', 'Te quedas 45 minutos. Puedes cerrar la página y te sales cuando quieras.'],
  ['10 min', 'Le avisamos a cinco', 'Si nadie entró, les suena la campana a cinco personas que buscaron batalla hace poco.'],
  ['Aparece', 'Te suena a ti', 'Los juntamos por nivel y les abrimos la batalla a los dos.'],
  ['45 min', 'Si no hubo nadie', 'Sales solo de la fila y no gastaste nada más que un intento de los seis del día.']];
const PREGUNTAS = [
  ['¿Sirve para subir en la Liga?', 'No, ganes o pierdas. Es para practicar y conocer gente. Con la escrita ganas experiencia del Pase, y quien gana se lleva un Dragón Drop, que es un premio sorpresa.'],
  ['¿Quién decide quién gana?', 'En la escrita, la gente vota durante diez minutos y ustedes dos no votan. En la de voz lo arreglan entre ustedes. Si alguien quiere puntuarla en serio, está la hoja oficial que hizo Krish: seis patrones por ronda y la réplica.'],
  ['¿Qué es mi nivel?', 'Un número que sube cuando ganas batallas en los eventos y baja cuando pierdes. Con él estás en una división. Buscar rival sólo lo usa para juntarte con alguien parecido.'],
  ['¿Cuántas veces puedo buscar?', 'Seis por día. Salirte de la fila no te quita puntos ni te deja mal con nadie.'],
  ['¿Qué pasa si no contesto a tiempo?', 'En la escrita pierdes ese turno, no la batalla. Tienes tres minutos para cada uno.'],
];
const COLA_S = 45 * 60;                                   // lo que dura la fila (`COLA_MS` de bot/busco.js)
const web = (liga, n) => (liga.d.r2 ? liga.d.r2 + '/web/' + n + '.webp' : '');
const leeT = () => { try { return Number(localStorage.getItem('lg:busco-t')) || 0; } catch (e) { return 0; } };
const guardaT = (v) => { try { if (v) localStorage.setItem('lg:busco-t', String(v)); else localStorage.removeItem('lg:busco-t'); } catch (e) { /* sin memoria */ } };

/** La cuenta de los 45 minutos, desde que entraste a la fila en este navegador */
function Cuenta({ desde }) {
  const [, set] = useState(0);
  useEffect(() => { const t = setInterval(() => set((n) => n + 1), 1000); return () => clearInterval(t); }, []);
  const f = Math.max(0, COLA_S - Math.floor((Date.now() - desde) / 1000));
  return <b className="gr" id="cmre">{String(Math.floor(f / 60)).padStart(2, '0')}:{String(f % 60).padStart(2, '0')}</b>;
}

// las horas para un reto: las próximas de 6 y 9 PM del este (las mismas de `horasLibres()` de panel.jsx)
export function horasReto() {
  const out = [], ahora = Date.now();
  const enET = (ms) => new Date(new Date(ms).toLocaleString('en-US', { timeZone: 'America/New_York' }));
  const corr = enET(ahora).getTime() - ahora;
  for (let d = 0; out.length < 3 && d < 4; d++) {
    for (const hh of [18, 21]) {
      const b = enET(ahora);
      b.setDate(b.getDate() + d); b.setHours(hh, 0, 0, 0);
      const real = b.getTime() - corr;
      if (real > ahora + 30 * 60000 && out.length < 3) out.push(new Date(real).toISOString());
    }
  }
  return out;
}
const hace = (liga, t) => {
  const n = Math.round((liga.ahora - utc(t).getTime()) / 86400000);
  return n < 1 ? 'hoy' : n < 2 ? 'ayer' : n < 14 ? 'hace ' + n + ' días' : n < 60 ? 'hace ' + Math.round(n / 7) + ' semanas' : 'hace ' + Math.round(n / 30) + ' meses';
};

/** Gente de tu nivel: los más parecidos a ti por ELO, con lo último de cada uno, lo que pasó entre ustedes y el reto */
function Nivel({ liga, ir }) {
  const { dc } = quienMira();
  const P = usePerfilesLiga();
  const LBd = useLibres(dc);
  const D = liga.d.div;
  const yoK = liga.yo ? liga.yo.k : '';
  const [sel, setSel] = useState('');
  const [paso, setPaso] = useState(0);
  const [msg, setMsg] = useState('');
  const [ancho, setAncho] = useState(() => W.innerWidth || 1366);
  useEffect(() => { const f = () => setAncho(W.innerWidth); W.addEventListener('resize', f); return () => W.removeEventListener('resize', f); }, []);
  const { yo, gente } = useMemo(() => {
    const todos = [];
    ((D && D.d) || []).forEach((gs, di) => (gs || []).forEach((g) => (g || []).forEach((x) => {
      const f = liga.quien(x[0]);
      if (f && f.k) todos.push({ k: f.k, f, elo: x[1] || 0, bt: x[2] || 0, dv: di });
    })));
    const yo2 = todos.find((a) => a.k === yoK) || null;
    const otros = todos.filter((a) => a.k !== yoK);
    otros.sort(yo2 ? (a, b) => Math.abs(a.elo - yo2.elo) - Math.abs(b.elo - yo2.elo) : (a, b) => b.bt - a.bt);
    return { yo: yo2, gente: otros.slice(0, 15) };
  }, [D, liga, yoK]);
  if (!D || D.m !== 'elo' || !gente.length) return null;
  const cl = ancho > 1100 ? 5 : ancho > 740 ? 8 : 5;
  const L = gente.slice(0, cl === 8 && !yo ? 8 : 15), fa = (cl - (L.length % cl)) % cl;
  const x = L.find((a) => a.k === sel) || L[0];
  const nombre = limpio(x.f.n);
  const p = P && P.p ? P.p[x.k] : null;
  // lo último: su evento más nuevo (`ev`: [llave, puesto, puntos]; la fecha está en `P.e[llave][2]`)
  const fechaDe = (e) => (P && P.e && P.e[String(e[0])] ? String(P.e[String(e[0])][2] || '') : '');
  const ult = p ? (p.ev || []).filter((e) => fechaDe(e)).sort((a, b) => fechaDe(b).localeCompare(fechaDe(a)))[0] || null : null;
  const ultT = ult ? fechaDe(ult) : '';
  // entre ustedes: mis duelos contra esa persona (`du`: [llave, rival, 1 si gané])
  const mios = yo && P && P.p && P.p[yoK] ? (P.p[yoK].du || []).filter((d) => { const q = liga.quien(d[1]); return q && q.k === x.k; }) : null;
  const g = mios ? mios.filter((d) => d[2]).length : 0, pe = mios ? mios.length - g : 0;
  const q = yo ? Math.round(100 / (1 + 10 ** ((x.elo - yo.elo) / 400))) : 0;
  const pend = ((LBd && LBd.libres) || []).find((b) => b.estado === 'pend' && [b.a, b.b].includes(x.k));
  const elige = (k) => { setSel(k); setPaso(0); setMsg(''); };
  const retar = async (iso) => {
    setMsg('');
    const j = await libreAccion('libre-crear', { rival: x.k, t: iso });
    if (j && j.ok) setPaso(0); else setMsg((j && ERR_LIBRE[j.error]) || 'No se pudo guardar: prueba de nuevo.');
  };
  const cuandoTx = (iso) => { const d = utc(iso); return diaCorto(liga.diaClave(iso), liga.diaClave(liga.ahora)) + ', ' + hora(d); };
  return (
    <section className="cm-n" aria-labelledby="cmr3"><div className="an">
      <div className="cm-t"><h2 className="gr" id="cmr3">{yo ? 'Gente de tu nivel' : 'Ellos compitieron esta semana'}</h2>
        <p>{yo ? 'Estás en la división ' + ((D.n || [])[yo.dv] || '') + ', con ' + num(yo.elo) + ' de ELO. Ellos son los más parecidos a ti. Toca una cara.'
          : 'Todavía no tienes nivel, así que empieza por quien está activo. Toca una cara.'}</p></div>
      <div className="cm-ro2">
        <div className="cm-vs">
          <div className="cm-vc">
            <Cara className="cm-q" k={x.k} t={0} />
            <div><h3 className="gr">{nombre}</h3><p><Bandera cc={x.f.cc} />{(D.n || [])[x.dv] || ''}{x.f.sv ? ', compite en ' + limpio((liga.svs[x.f.sv] || {}).nombre || siglaDe(x.f.sv)) : ''}</p></div>
          </div>
          <dl className="cm-vd">
            <div><dt>Lo último</dt><dd>{ult ? ult[1] + (ultT ? ', ' + hace(liga, ultT) : '') : num(x.bt) + (x.bt === 1 ? ' batalla' : ' batallas')}</dd></div>
            <div><dt>{yo ? 'Entre ustedes' : 'Su ELO'}</dt><dd>{yo ? (mios && mios.length ? (g === pe ? 'Van ' + g + ' a ' + pe : g > pe ? 'Ganas ' + g + ' a ' + pe : 'Pierdes ' + pe + ' a ' + g) : 'Nunca se cruzaron') : num(x.elo)}</dd></div>
            <div><dt>{yo ? 'Quién es favorito' : 'Cómo llega'}</dt><dd>{yo ? (q === 50 ? 'Nadie, están iguales' : q > 50 ? 'Tú, con ' + q + ' %' : nombre + ', con ' + (100 - q) + ' %') : x.bt < 5 ? 'Está empezando' : 'Ya tiene batallas'}</dd></div>
          </dl>
          <div className="cm-vr">
            {pend ? (
              <><p><b>{cuandoTx(pend.t)}, contra {nombre}.</b> Le sonó la campana. Después, cada uno dice quién ganó.</p>
                <button type="button" className="lk" onClick={() => libreAccion('libre-cancelar', { id: pend.id })}>Cancelar el reto</button></>
            ) : paso === 1 ? (
              <><p><b>¿Cuándo?</b> {msg || 'Ya está en tu hora.'}</p>
                <div className="cm-ch">{horasReto().map((h) => <button key={h} type="button" onClick={() => retar(h)}>{cuandoTx(h)}</button>)}<button type="button" onClick={() => setPaso(0)}>Mejor no</button></div></>
            ) : (
              <><p>{yo ? 'Tú pones la hora y esa persona dice que sí o que no.' : dc ? 'Rétalo sin miedo: es amistosa y no pierdes nada.' : 'Con tu cuenta le pones hora y le llega el aviso.'}</p>
                <Boton tono="m" chico className="n m2" onClick={() => { if (!dc) { entrar(); return; } if (!liga.yo) { setMsg(ERR_LIBRE.sin_perfil); return; } setPaso(1); }}>Retar a {nombre}</Boton>
                {msg ? <span className="cm-mu" role="status">{msg}</span> : null}</>
            )}
          </div>
        </div>
        <div className="cm-ro" role="group" aria-label="Elige a alguien">
          {L.map((a) => <button key={a.k} type="button" aria-pressed={a.k === x.k} onClick={() => elige(a.k)}><Cara className="cm-q" k={a.k} t={0} /><span>{limpio(a.f.n)}</span></button>)}
          {fa ? <button type="button" className="cm-rm" style={{ gridColumn: 'span ' + fa }} onClick={() => ir('ranking')}>Ver el Ranking</button> : null}
        </div>
      </div>
    </div></section>
  );
}

async function pedir(ruta, cuerpo) {
  try {
    const r = await fetch(ruta, cuerpo ? { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) }
      : { credentials: 'same-origin', cache: 'no-store' });
    return await r.json();
  } catch (e) { return null; }
}

/** Las dos frases ocupan el mismo sitio: cambiar de opción no mueve nada */
const Dos = ({ a, b, d }) => <><span aria-hidden={d || undefined}>{a}</span><span aria-hidden={!d || undefined}>{b}</span></>;

// lo último que contestó, para volver sin «Cargando»: se ve al instante y se refresca atrás
let ULTIMA = { id: null, t: 0, R: null };
const idDe = (dc) => String((dc && dc.id) || '');
const busco = async (id) => { const j = await pedir('/api/busco'); if (!(j && j.ok)) return null; ULTIMA = { id, t: Date.now(), R: j }; return j; };
/** Lo que falta para salir entera: una promesa, o `null` (App.jsx, por `antes()` de comunidad.jsx) */
export const faltaRival = () => { const id = idDe(quienMira().dc); return ULTIMA.id === id ? null : busco(id); };

export default function Rival({ liga, ir }) {
  const { dc } = quienMira();
  const U = useDupla(dc), P = usePerfilesLiga();
  const [R, setR] = useState(() => (ULTIMA.id === idDe(dc) ? ULTIMA.R : null));
  const [fallo, setFallo] = useState(false);
  const [modo, setModo] = useState('escrita');
  const [desde, setDesde] = useState(leeT);
  const [nota, setNota] = useState('');
  const [yendo, setYendo] = useState(false);
  const ahora = useAhora();
  const traer = async () => { const j = await busco(idDe(dc)); if (j) { setR(j); setFallo(false); } else setFallo(true); };
  useEffect(() => { if (ULTIMA.id !== idDe(dc) || Date.now() - ULTIMA.t > 4000) traer(); }, [dc && dc.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // en la fila se pregunta cada 20 s con la pestaña a la vista: así ves cuando te juntan
  const enFila = R && R.yo;
  useEffect(() => {
    if (!enFila) return undefined;
    const t = setInterval(() => { if (document.visibilityState === 'visible') traer(); }, 20000);
    return () => clearInterval(t);
  }, [enFila]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!R) {
    return fallo ? <section className="cm-b"><div className="an"><Vacio titulo="No pude cargar Buscar rival" texto="Puede ser la conexión." boton={{ texto: 'Probar de nuevo', tono: 'n', onClick: traer }} /></div></section>
      : <section className="cm-b" role="status"><div className="an"><p className="cm-mu">Cargando</p></div></section>;
  }
  if (!R.on) return <section className="cm-b"><div className="an"><Vacio titulo="Buscar rival todavía no abre" texto="Mientras tanto, mira dónde se compite hoy." boton={{ texto: 'Ver eventos', onClick: () => ir('eventos') }} /></div></section>;
  const modos = (R.escritaOn ? ['escrita'] : []).concat(['voz', 'dupla']);
  const m = modos.includes(modo) ? modo : 'voz';
  const rival = !R.yo && R.ult && R.ult.hilo ? R.ult : null;
  // en «Dupla» manda lo suyo: ya tienes una, estás en la lista o todavía no
  const d2 = m === 'dupla' && !R.yo && !rival, con = U.D.con, nCon = con ? limpio(liga.nombreDe(con)) : '';
  const buscarDupla = async () => { if (!dc) { entrar(); return; } if (!dc.clave) { setNota('Primero verifícate: así sale tu nombre.'); return; } setYendo(true); setNota(''); await U.busca(!U.enLista); setYendo(false); };
  const entrarFila = async () => {
    if (yendo) return;
    if (!R.entro) { entrar(); return; }
    setYendo(true);
    const j = await pedir('/api/busco/entrar', { modo: m });
    setYendo(false);
    if (j && j.estado === 'en_cola') { setNota(''); const a = Date.now(); guardaT(a); setDesde(a); await traer(); } else setNota(NO[(j && (j.estado || j.error)) || ''] || 'No pude anotarte ahora. Prueba en un rato.');
  };
  const salir = async () => {
    setYendo(true);
    await pedir('/api/busco/salir', {});
    setYendo(false);
    setNota('Saliste de la fila.');
    guardaT(0); setDesde(0);
    await traer();
  };
  const cuantos = (R.voz || 0) + (R.escritaOn ? (R.escrita || 0) : 0);
  const yoK = liga.yo ? liga.yo.k : '';
  // lo que hay hoy para competir (lo que viene o está en curso) y las salas que están abiertas todo el día
  const hoyK = liga.diaClave(liga.ahora);
  const hoy = armarCal(liga).filter((c) => c && c.t && liga.diaClave(c.t) === hoyK && !c.ll && utc(c.t).getTime() > liga.ahora - 3 * 3600000 && !(liga.esCancelado && liga.esCancelado(c)))
    .sort((a, b) => utc(a.t) - utc(b.t));
  const salas = ((ahora && ahora.salas) || []).filter((s) => s && SALA[s.e] && /^\d{15,22}$/.test(String(s.g)) && /^\d{15,22}$/.test(String(s.c)));
  return (
    <>
      <section className="cm-h cm-b1" id="cmbh">
        <Img className="cm-fo" src={web(liga, rival ? 'ia-plaza' : 'ia-metro')} />
        <div className="an cm-bg">
          <div className="cm-bi">
            <h1 className="gr cm-st"><Dos d={d2} a={rival ? 'Te tocó ' + limpio(rival.rival || 'alguien') : R.yo ? 'Buscando a tu rival' : 'Encuentra con quién rapear'} b={con ? nCon + ' va contigo' : U.enLista ? 'Buscando a tu dupla' : 'Encuentra a tu dupla'} /></h1>
            <p className="cm-bp">{d2 ? (con ? 'Ya pueden anotarse juntos.' : U.enLista ? 'Te suena la campana cuando alguien te lo pida. Puedes cerrar la página.' : 'Alguien que vaya contigo al próximo dos contra dos. Es gratis.') : rival ? 'Es de tu mismo nivel. Van uno a uno entre ustedes.' : R.yo ? 'Te suena la campana cuando aparezca. Puedes cerrar la página.'
              : 'Te juntamos con alguien de tu nivel. Es amistosa: no mueve tus puntos ni tu nivel.'}</p>
            <div className="cm-bz">
              {rival ? (
                <>
                  <div className="cm-bs"><b className="gr">Te está esperando</b><span>{R.ult && R.ult.modo === 'escrita' ? 'Tienes tres minutos para tus cuatro barras.' : 'Ya está abierto el hilo de los dos.'}</span></div>
                  <Boton href={rival.hilo}>Ir a la batalla</Boton>
                </>
              ) : R.yo ? (
                <>
                  <div className="cm-bs">{desde && Date.now() - desde < COLA_S * 1000 ? <Cuenta desde={desde} /> : <b className="gr">En la fila</b>}<span>{(MODO[R.yo] || MODO.voz)[0]}. A los diez minutos le avisamos a cinco que buscaron batalla hace poco.</span></div>
                  <Boton tono="v" chico className="n v" cargando={yendo} onClick={salir}>Salir de la fila</Boton>
                </>
              ) : (
                <>
                  {modos.length > 1 ? (
                    <div className="cm-bm" role="group" aria-label="Cómo quieres batallar">
                      {modos.map((k) => <button key={k} type="button" aria-pressed={m === k} onClick={() => setModo(k)}><b>{MODO[k][0]}</b></button>)}
                    </div>
                  ) : null}
                  <div className="cm-st">{modos.map((k) => <p key={k} className="cm-bd" aria-hidden={k === m ? undefined : true}>{MODO[k][1]}</p>)}</div>
                  {d2 ? (con ? (
                    <><div className="cm-bs"><b className="gr">Ya son dupla</b><span>Anótense con los dos nombres en el próximo evento por parejas.</span></div>
                      <p className="cm-dub"><Boton onClick={() => ir('eventos')}>Ver eventos</Boton><button type="button" className="lk" onClick={() => U.hace('suelta')}>Soltar la dupla</button></p></>
                  ) : U.enLista ? (
                    <><div className="cm-bs"><b className="gr">Ya te ven</b><span>Sales en la lista de abajo. Si alguien te gusta, pídeselo tú.</span></div>
                      <Boton tono="v" chico className="n v" cargando={yendo} onClick={buscarDupla}>Salir de la lista</Boton></>
                  ) : <Boton cargando={yendo} onClick={buscarDupla}>{dc ? 'Buscar dupla' : 'Entrar para buscar'}</Boton>)
                    : <Boton cargando={yendo} onClick={entrarFila}>{R.entro ? 'Buscar rival' : 'Entrar para buscar'}</Boton>}
                </>
              )}
            </div>
            <p className="cm-mu cm-bn" role="status">{nota || (d2 ? (U.m || (con ? 'También la tienes en tu campana.' : U.L.length ? (U.L.length === 1 ? 'Hay una persona buscando dupla.' : 'Hay ' + U.L.length + ' buscando dupla.') + ' Están aquí abajo.' : 'Todavía no busca nadie. Si te anotas, sales en la lista.')) : rival ? 'También la tienes en tu campana.' : R.yo ? (cuantos > 1 ? 'Hay ' + cuantos + ' en la fila.' : 'Eres el único en la fila por ahora.')
              : cuantos ? (cuantos === 1 ? 'Hay una persona buscando ahora.' : 'Hay ' + cuantos + ' personas buscando ahora.') : 'Ahora mismo no hay nadie en la fila. Si entras, avisamos nosotros.')}</p>
          </div>
          <div className={cls('cm-bv', d2 && 'du')}>
            {yoK && tieneTarjeta(liga, yoK) ? <ImgTarjeta liga={liga} k={yoK} alt="Tu tarjeta" /> : <span className="cm-si cm-s2 gr">Tú</span>}
            <b className="gr" aria-hidden="true">{d2 ? '+' : 'VS'}</b>
            {d2 && con ? <span className="cm-si cm-s3"><Cara className="cm-q" k={con} n={nCon} t={0} /><b className="gr">{nCon}</b></span> : rival ? <span className="cm-si cm-s3"><Cara className="cm-q" n={limpio(rival.rival || '')} t={0} /><b className="gr">{limpio(rival.rival || 'Tu rival')}</b></span>
              : <span className={cls('cm-si gr', (R.yo || (d2 && U.enLista)) && 'va')} role="img" aria-label="Todavía no se sabe">?</span>}
          </div>
        </div>
      </section>
      <BuscanDupla liga={liga} dc={dc} U={U} P={P} ir={ir} />
      <section className="cm-a" aria-labelledby="cmr2"><div className="an">
        <h2 className="gr" id="cmr2">Qué pasa cuando te anotas</h2>
        <ol className="cm-ps">{PASOS.map((p) => <li key={p[0]}><b className="gr">{p[0]}</b><strong>{p[1]}</strong><span>{p[2]}</span></li>)}</ol>
      </div></section>
      <Nivel liga={liga} ir={ir} />
      {hoy.length || salas.length || (R.escritaOn && !R.yo) ? (
        <section className="cm-b" aria-labelledby="cmr4"><div className="an">
          <h2 className="gr" id="cmr4">¿No hay nadie ahora?</h2>
          <div className="cm-al">
            {hoy.slice(0, Math.max(1, 3 - (salas.length ? 1 : 0) - (R.escritaOn && !R.yo ? 1 : 0))).map((c) => (
              <button key={c.link || c.sv + c.t} type="button" onClick={() => ir('eventos')}>
                <Img src={escena(c.sv)} />
                <span><em className="cm-et am">Evento, {diaCorto(liga.diaClave(c.t), hoyK).toLowerCase()} {hora(utc(c.t))}</em><b className="gr">{tituloDe(liga, c, true)}</b>
                  Un evento de {limpio((liga.svs[c.sv] || {}).nombre || siglaDe(c.sv))}. Se entra gratis.</span>
              </button>
            ))}
            {salas.length ? (
              <div className="cm-al-s">
                <Img src={web(liga, 'ia-estudio')} />
                <span><em className="cm-et ve">Abiertas siempre</em><b className="gr">Salas con base</b>
                  El beat nunca para. Entras a la llamada y suena.
                  <i>{salas.map((s) => <a key={s.e} className="lk" href={'https://discord.com/channels/' + s.g + '/' + s.c} target="_blank" rel="noopener">{SALA[s.e]}</a>)}</i></span>
              </div>
            ) : null}
            {R.escritaOn && !R.yo ? (
              <button type="button" onClick={() => { setModo('escrita'); window.scrollTo({ top: 0 }); }}>
                <Img src={web(liga, 'ia-libreta')} />
                <span><em className="cm-et">Sin apuro</em><b className="gr">Una escrita</b>No tienen que coincidir en una llamada. Cada uno escribe su turno.</span>
              </button>
            ) : null}
          </div>
        </div></section>
      ) : null}
      <section className="cm-v" aria-labelledby="cmr5"><div className="an">
        <h2 className="gr" id="cmr5" style={{ marginBottom: 26 }}>Lo que todos preguntan</h2>
        <Preguntas lista={PREGUNTAS} />
        <a className="lk" style={{ marginTop: 24, display: 'inline-flex', alignItems: 'center' }} href={HOJA} target="_blank" rel="noopener">Abrir la hoja de puntuación</a>
      </div></section>
    </>
  );
}
