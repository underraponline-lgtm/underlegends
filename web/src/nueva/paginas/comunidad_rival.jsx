// BUSCAR RIVAL: entrar a la fila (con voz o escrita), ver que ya te juntaron, y qué pasa mientras tanto.
// Es la misma fila de hoy (`bot/busco.js`): `GET /api/busco` con tu sesión y `POST /api/busco/entrar` y `/salir`
// (la lógica es la de `web/src/busco.jsx`; `pedir()` no está exportada allá y va copiada aquí, es media docena de líneas).
// ⚠️ No se dibuja: «Dupla» (el servidor sólo conoce `voz` y `escrita`), «Gente de tu nivel» con su reto a una hora (los
// retos son las batallas libres y hoy no se crean desde la página) ni la cuenta de los 45 minutos (el servidor no dice
// desde cuándo estás en la fila).
import { useEffect, useState } from 'react';
import { limpio, quienMira, siglaDe, utc } from '../../liga.js';
import { HOJA } from '../../busco.jsx';
import { Boton, Cara, Hora, Vacio } from '../piezas.jsx';
import { useAhora } from '../../ahora_mismo.jsx';
import { armarCal, escena, tituloDe } from './eventos_util.jsx';
import { Img, ImgTarjeta, Preguntas, cls, entrar, tieneTarjeta } from './comunidad_util.jsx';

const NO = {
  apagado: 'Buscar rival todavía no abre.', tope: 'Ya buscaste 6 veces hoy. Mañana de nuevo.', entrar: 'Entra con tu cuenta para buscar rival.',
  verificate: 'Verifícate en DRA para buscar rival: así te podemos sumar al hilo de la batalla.', batallando: 'Ya estás en una escrita: termínala primero.',
};
const MODO = {
  escrita: ['Escrita', 'Dos rondas de cuatro barras, por turnos. No tienen que coincidir en una llamada.'],
  voz: ['Con voz', 'Se abre un hilo para los dos y les dice a qué sala entrar. Es amistosa y nadie la puntúa.'],
};
// las salas que suenan todo el día (los mismos nombres que el Lobby)
const SALA = { boombap: 'Boombap', tempo: 'Doble tempo', drill: 'Drill', mix: 'Mix' };
const PASOS = [['Ahora', 'Entras a la fila', 'Puedes cerrar la página y te sales cuando quieras.'],
  ['Aparece', 'Te suena a ti', 'Los juntamos por nivel y les abrimos la batalla a los dos.'],
  ['Después', 'Si no hubo nadie', 'Sales solo de la fila y no gastaste nada más que un intento de los seis del día.']];
const PREGUNTAS = [
  ['¿Sirve para subir en la Liga?', 'No, ganes o pierdas. Es para practicar y conocer gente.'],
  ['¿Quién decide quién gana?', 'En la de voz lo arreglan entre ustedes. Si alguien quiere puntuarla en serio, está la hoja oficial: seis patrones por ronda y la réplica.'],
  ['¿Qué es mi nivel?', 'Un número que sube cuando ganas batallas en los eventos y baja cuando pierdes. Buscar rival sólo lo usa para juntarte con alguien parecido.'],
  ['¿Cuántas veces puedo buscar?', 'Seis por día. Salirte de la fila no te quita puntos ni te deja mal con nadie.'],
];

async function pedir(ruta, cuerpo) {
  try {
    const r = await fetch(ruta, cuerpo ? { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) }
      : { credentials: 'same-origin', cache: 'no-store' });
    return await r.json();
  } catch (e) { return null; }
}

export default function Rival({ liga, ir }) {
  const { dc } = quienMira();
  const [R, setR] = useState(null);
  const [fallo, setFallo] = useState(false);
  const [modo, setModo] = useState('voz');
  const [nota, setNota] = useState('');
  const [yendo, setYendo] = useState(false);
  const ahora = useAhora();
  const traer = async () => { const j = await pedir('/api/busco'); if (j && j.ok) { setR(j); setFallo(false); } else setFallo(true); };
  useEffect(() => { traer(); }, [dc && dc.id]); // eslint-disable-line react-hooks/exhaustive-deps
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
  const modos = ['voz'].concat(R.escritaOn ? ['escrita'] : []);
  const m = modos.includes(modo) ? modo : 'voz';
  const rival = !R.yo && R.ult && R.ult.hilo ? R.ult : null;
  const entrarFila = async () => {
    if (yendo) return;
    if (!R.entro) { entrar(); return; }
    setYendo(true);
    const j = await pedir('/api/busco/entrar', { modo: m });
    setYendo(false);
    if (j && j.estado === 'en_cola') { setNota(''); await traer(); } else setNota(NO[(j && (j.estado || j.error)) || ''] || 'No pude anotarte ahora. Prueba en un rato.');
  };
  const salir = async () => {
    setYendo(true);
    await pedir('/api/busco/salir', {});
    setYendo(false);
    setNota('Saliste de la fila.');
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
        <Img className="cm-fo" src={escena('dra')} />
        <div className="an cm-bg">
          <div className="cm-bi">
            <h1 className="gr cm-st"><span>{rival ? 'Te tocó ' + limpio(rival.rival || 'alguien') : R.yo ? 'Buscando a tu rival' : 'Encuentra con quién rapear'}</span></h1>
            <p className="cm-bp">{rival ? 'Es de tu mismo nivel. Van uno a uno entre ustedes.' : R.yo ? 'Te suena la campana cuando aparezca. Puedes cerrar la página.'
              : 'Te juntamos con alguien de tu nivel. Es amistosa: no mueve tus puntos ni tu nivel.'}</p>
            <div className="cm-bz">
              {rival ? (
                <>
                  <div className="cm-bs"><b className="gr">Te está esperando</b><span>Ya está abierto el hilo de los dos.</span></div>
                  <Boton href={rival.hilo}>Ir a la batalla</Boton>
                </>
              ) : R.yo ? (
                <>
                  <div className="cm-bs"><b className="gr">En la fila</b><span>{(MODO[R.yo] || MODO.voz)[0]}. Apenas aparezca alguien, los juntamos.</span></div>
                  <Boton tono="v" chico cargando={yendo} onClick={salir}>Salir de la fila</Boton>
                </>
              ) : (
                <>
                  {modos.length > 1 ? (
                    <div className="cm-bm" role="group" aria-label="Cómo quieres batallar">
                      {modos.map((k) => <button key={k} type="button" aria-pressed={m === k} onClick={() => setModo(k)}><b>{MODO[k][0]}</b></button>)}
                    </div>
                  ) : null}
                  <div className="cm-st">{modos.map((k) => <p key={k} className="cm-bd" aria-hidden={k === m ? undefined : true}>{MODO[k][1]}</p>)}</div>
                  <Boton cargando={yendo} onClick={entrarFila}>{R.entro ? 'Buscar rival' : 'Entrar para buscar'}</Boton>
                </>
              )}
            </div>
            <p className="cm-mu cm-bn" role="status">{nota || (rival ? 'También la tienes en tu campana.' : R.yo ? (cuantos > 1 ? 'Hay ' + cuantos + ' en la fila.' : 'Eres el único en la fila por ahora.')
              : cuantos ? (cuantos === 1 ? 'Hay una persona buscando ahora.' : 'Hay ' + cuantos + ' personas buscando ahora.') : 'Ahora mismo no hay nadie en la fila. Si entras, avisamos nosotros.')}</p>
          </div>
          <div className="cm-bv">
            {yoK && tieneTarjeta(liga, yoK) ? <ImgTarjeta liga={liga} k={yoK} alt="Tu tarjeta" /> : <span className="cm-si cm-s2 gr">Tú</span>}
            <b className="gr" aria-hidden="true">VS</b>
            {rival ? <span className="cm-si cm-s3"><Cara className="cm-q" n={limpio(rival.rival || '')} t={0} /><b className="gr">{limpio(rival.rival || 'Tu rival')}</b></span>
              : <span className={cls('cm-si gr', R.yo && 'va')} role="img" aria-label="Todavía no se sabe">?</span>}
          </div>
        </div>
      </section>
      <section className="cm-a" aria-labelledby="cmr2"><div className="an">
        <h2 className="gr" id="cmr2">Qué pasa cuando te anotas</h2>
        <ol className="cm-ps">{PASOS.map((p) => <li key={p[0]}><b className="gr">{p[0]}</b><strong>{p[1]}</strong><span>{p[2]}</span></li>)}</ol>
      </div></section>
      {hoy.length || salas.length || (R.escritaOn && !R.yo) ? (
        <section className="cm-b" aria-labelledby="cmr4"><div className="an">
          <h2 className="gr" id="cmr4">¿No hay nadie ahora?</h2>
          <div className="cm-al">
            {hoy.slice(0, Math.max(1, 3 - (salas.length ? 1 : 0) - (R.escritaOn && !R.yo ? 1 : 0))).map((c) => (
              <button key={c.link || c.sv + c.t} type="button" onClick={() => ir('eventos')}>
                <Img src={escena(c.sv)} />
                <span><em className="cm-et am">Evento, <Hora t={c.t} /></em><b className="gr">{tituloDe(liga, c, true)}</b>
                  Un evento de {limpio((liga.svs[c.sv] || {}).nombre || siglaDe(c.sv))}. Se entra gratis.</span>
              </button>
            ))}
            {salas.length ? (
              <div className="cm-al-s">
                <Img src={escena('dra')} />
                <span><em className="cm-et ve">Abiertas siempre</em><b className="gr">Salas con base</b>
                  El beat nunca para. Entras a la llamada y suena.
                  <i>{salas.map((s) => <a key={s.e} className="lk" href={'https://discord.com/channels/' + s.g + '/' + s.c} target="_blank" rel="noopener">{SALA[s.e]}</a>)}</i></span>
              </div>
            ) : null}
            {R.escritaOn && !R.yo ? (
              <button type="button" onClick={() => { setModo('escrita'); window.scrollTo({ top: 0 }); }}>
                <Img src={escena('ffa')} />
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
