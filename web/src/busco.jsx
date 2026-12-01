// 🎯 «BUSCO BATALLA», EN LA PÁGINA (29/11/2026). Dlx: «eso de buscar batalla tiene que estar relacionado a buscar batalla en
// la página también». Es la MISMA cola que el panel de 【🎯】buscar-batalla en DRA (bot/busco.js): te anotas acá o allá y el
// bot te junta con alguien de tu nivel. De voz abre un hilo en buscar-batalla y te dice a qué cypher ir; la escrita es la de
// las impoescritas. Te enteras por la campana y en Discord, aunque cierres la pestaña.
//
// La regla vive en el Worker: la página pide `/api/busco` con su sesión y recibe sólo lo suyo; entrar y salir son
// `POST /api/busco/entrar` y `/api/busco/salir`. ⏸️ APAGADO HASTA LOS 3.000: el Worker contesta `on: false` y esto no
// dibuja nada («sin dato no hay pieza»). Para verlo antes, `?prev=busco` (queda `lg:prev-busco`; `?noprev=busco` lo saca)
// muestra un ejemplo que no anota a nadie.
// ⚠️ Clases con prefijo `bb-`: las del prototipo son globales dentro del shadow root (ver CLAUDE.md).
import { useEffect, useState } from 'react';
import { accion } from './piezas.jsx';
import CSS_BB from './css/busco.css?inline';
import { usarCss } from './css.js';

usarCss('busco', CSS_BB);

// la hoja oficial de puntuación de Under Legends (la hizo Krish): seis patrones por ronda, con réplica. No guarda nada
export const HOJA = 'https://krishbjaswani-svg.github.io/under-legend-votaciones/';
const RESP = {
  apagado: 'Buscar batalla todavía no arranca: abre con todo lo demás.', tope: 'Ya buscaste 6 veces hoy. Mañana de nuevo.',
  entrar: 'Entra con Discord para buscar batalla.', verificate: 'Verifícate en DRA para buscar batalla: así el bot te puede sumar al hilo.',
  batallando: 'Ya estás en una escrita: termínala primero.',
};
const enPrevia = () => { try { return localStorage.getItem('lg:prev-busco') === '1'; } catch (e) { return false; } };
const EJEMPLO = { ok: true, on: true, voz: 1, escrita: 0, escritaOn: true, yo: '', entro: true, ult: null, previa: true };

async function pedir(ruta, cuerpo) {
  try {
    const r = await fetch(ruta, cuerpo ? { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) }
      : { credentials: 'same-origin', cache: 'no-store' });
    return await r.json();
  } catch (e) { return null; }
}

/** 🎯 En Eventos: cuántos buscan ahora, y entrar a la cola (voz o escrita) */
export function BuscoBatalla() {
  const [R, setR] = useState(null);
  const [nota, setNota] = useState('');
  const [yendo, setYendo] = useState(false);
  const traer = async () => { const j = await pedir('/api/busco'); if (j && j.ok) setR(j); };
  useEffect(() => {
    if (enPrevia()) { setR(EJEMPLO); return undefined; }
    traer();
    return undefined;
  }, []);
  // en la cola, se pregunta cada 20 s con la pestaña a la vista: así ves cuando el bot te junta
  useEffect(() => {
    if (!R || !R.yo || R.previa) return undefined;
    const t = setInterval(() => { if (document.visibilityState === 'visible') traer(); }, 20000);
    return () => clearInterval(t);
  }, [R && R.yo, R && R.previa]);
  if (!R || !R.on) return null;
  const entrar = async (modo) => {
    if (yendo) return;
    if (R.previa) { setR(Object.assign({}, R, { yo: modo })); setNota('Así se vería: estás en la cola. (Es la vista previa: no se anotó a nadie.)'); return; }
    if (!R.entro) { accion.entrar(); return; }
    setYendo(true);
    const j = await pedir('/api/busco/entrar', { modo });
    setYendo(false);
    if (j && j.estado === 'en_cola') { setNota(''); await traer(); } else setNota(RESP[(j && (j.estado || j.error)) || ''] || 'No pude anotarte ahora. Prueba en un rato.');
  };
  const salir = async () => {
    if (R.previa) { setR(Object.assign({}, R, { yo: '' })); setNota(''); return; }
    setYendo(true);
    await pedir('/api/busco/salir', {});
    setYendo(false);
    setNota('Saliste de la cola.');
    await traer();
  };
  const cuantos = R.voz + (R.escritaOn ? R.escrita : 0);
  return (
    <section className="bb-caja" aria-label="Busco batalla" id="busco">
      {R.previa ? <span className="bb-prev">VISTA PREVIA</span> : null}
      <div className="bb-tx">
        <h2>Busco batalla<small>{cuantos ? cuantos + (cuantos === 1 ? ' persona busca' : ' personas buscan') + ' ahora' : 'Nadie en la cola: sé el primero'}</small></h2>
        <p>El bot te junta con alguien de tu nivel. La de voz abre un hilo en buscar-batalla de DRA y les dice a qué cypher ir; la escrita se disputa por turnos. Te avisamos por la campana y en Discord. Es amistosa: no suma en la Liga.</p>
      </div>
      {R.ult && R.ult.hilo && !R.yo ? (
        <div className="bb-ya">
          <b>🎙️ Te encontramos rival: {R.ult.rival || 'alguien'}</b>
          <a className="bb-b" href={R.ult.hilo} target="_blank" rel="noopener">Ir al hilo</a>
        </div>
      ) : null}
      <div className="bb-acc">
        {R.yo ? (
          <>
            <span className="bb-cola" role="status">{R.yo === 'voz' ? '🎙️ En la cola de voz' : '✍️ En la cola de escritas'}: apenas aparezca alguien, el bot los junta.</span>
            <button type="button" className="bb-b bb-sal" disabled={yendo} onClick={salir}>Salir de la cola</button>
          </>
        ) : (
          <>
            <button type="button" className="bb-b" disabled={yendo} onClick={() => entrar('voz')}>{R.entro ? '🎙️ Batalla de voz' : 'Entrar con Discord para buscar'}</button>
            {R.entro && R.escritaOn ? <button type="button" className="bb-b bb-esc" disabled={yendo} onClick={() => entrar('escrita')}>✍️ Escrita</button> : null}
          </>
        )}
      </div>
      <p className="bb-pie">{nota || <>¿Vas a juzgar una batalla? Usa la <a href={HOJA} target="_blank" rel="noopener">hoja oficial de puntuación de Under Legends</a>.</>}</p>
    </section>
  );
}
