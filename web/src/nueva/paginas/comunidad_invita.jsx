// INVITA Y GANA: tu enlace, el mensaje para mandarlo, quién entró y qué le falta, lo que ganas con cada meta y las reglas.
// Los datos son los de hoy: `pedirRef()` (`/api/avisos/ref`: tu enlace, las metas y a quién trajiste) y el enlace que
// tocaste tú, si llegaste por el de otro (`useRefPendiente()`), los dos de `web/src/referidos.js`.
// ⚠️ Todos los números (cuánto da cada invitado, el tope, las metas) vienen del servidor: aquí no se escribe ninguno. Lo
// que el servidor no manda (la imagen del marco, «al evento de hoy») no se dibuja.
import { useEffect, useState } from 'react';
import { MESES, hora, limpio, num, quienMira, siglaDe, utc } from '../../liga.js';
import { REF_ERROR, REF_PUB, pedirRef, useRefPendiente } from '../../referidos.js';
import { useCrews } from '../../crews.js';
import { Boton, Cara, Tarjeta } from '../piezas.jsx';
import { armarCal, usePerfilesLiga } from './eventos_util.jsx';
import { Copia, HUB, Img, Preguntas, cls, entrar } from './comunidad_util.jsx';

const premioTx = (pr) => {
  const [t, x] = pr || [];
  if (t === 'drop') return x === 1 ? 'Un Dragón Drop' : (['', '', 'Dos', 'Tres', 'Cuatro', 'Cinco'][x] || x) + ' Dragón Drops';
  if (t === 'pdt') return num(x) + ' Puntos de Tienda';
  if (t === 'titulo') return 'El título ' + x;
  if (t === 'marco') return 'El marco ' + (x === 'embajador' ? 'Embajador' : x);
  return '';
};
const premioSub = (pr) => ({ drop: 'Un premio sorpresa.', titulo: 'Sale debajo de tu nombre.', marco: 'Sólo se consigue así.', pdt: 'Para la Tienda.' }[(pr || [])[0]] || '');
/** «el 3 de enero», del fin de la temporada que trae el servidor; `''` si no lo dice o ya pasó */
function hastaCuando(liga) {
  if (liga.pre) return ''; // 🌙 cerrada la temporada a medianoche, la fecha ya pasó aunque en UTC siga siendo «hoy»
  const fin = liga.d && liga.d.fase && liga.d.fase.termina;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(fin || ''));
  if (!m || Date.parse(fin + 'T23:59:59Z') < liga.ahora - 86400000) return '';
  return 'el ' + Number(m[3]) + ' de ' + MESES[Number(m[2]) - 1];
}
/** En qué va cada invitado: `[paso de 1 a 4, qué le falta]` (4 compitió, 3 ya cuenta, 2 verificado, 1 abrió el enlace) */
function pasoDe(x, R, P) {
  const compitio = !!(x.cumple && x.k && P && P.p && P.p[x.k] && (P.p[x.k].ev || []).length);
  if (x.cumple) return compitio || !R.jugo ? [4, 'Ya cuenta para ti'] : [3, 'Ya cuenta. Son ' + num(R.jugo) + ' más si compite'];
  if (x.v === true) return [2, x.meta && (x.xp || 0) < x.meta ? 'Verificado. Le faltan ' + num(x.meta - (x.xp || 0)) + ' de experiencia del Pase' : 'Verificado. Cuenta en un momento'];
  return [1, 'Abrió tu enlace. Le falta verificarse'];
}

/** Quien llegó por el enlace de otro y todavía no puede invitar: la página es su bienvenida */
function Llegaste({ liga, rp, dc, bien, sinNombre, alVolver }) {
  useEffect(() => { window.scrollTo({ top: 0 }); }, []);
  const quien = sinNombre ? '' : liga.nombreDe(rp.k, '');
  return (
    <>
      <section className="cm-h cm-i2" aria-label="Te invitaron">
        <Img className="cm-fo" src={liga.d.r2 ? liga.d.r2 + '/web/ia-dragon-rosa.webp' : ''} />
        <div className="an cm-pg">
          <div className="cm-pt">
            <span className="cm-et am" style={{ justifySelf: 'start' }}>{alVolver ? 'Así lo ve quien llega' : 'Te invitaron'}</span>
            <h1 className="gr">{quien ? quien + ' te guardó un lugar' : 'Te guardaron un lugar'}</h1>
            <p>Under Legends es la liga de freestyle en español. Te anotas gratis, rapeas por voz y cada batalla cuenta.{bien ? ' Te esperan ' + num(bien) + ' Puntos de Tienda cuando te verifiques y hagas dos Tareas.' : ''}</p>
            {rp.r && REF_ERROR[rp.r] ? <p role="status"><b>{REF_ERROR[rp.r].replace(/Discord/g, 'tu cuenta').replace(/\blink\b/g, 'enlace')}</b></p> : null}
            <div className="cm-bo">
              {alVolver ? <><Boton onClick={alVolver}>Entrar</Boton><button type="button" className="lk" onClick={alVolver}>Volver a lo mío</button></>
                : dc ? <Boton onClick={() => { location.hash = '#/cuenta'; }}>{dc.clave ? 'Ir a mi cuenta' : 'Verificarme'}</Boton> : <Boton onClick={() => entrar()}>Entrar</Boton>}
            </div>
          </div>
          <div className="cm-pq"><Tarjeta k={rp.k} chica /></div>
        </div>
      </section>
      <section className="cm-a"><div className="an">
        <h2 className="gr">Tu primer día</h2>
        <ol className="cm-ps">
          {[['1', 'Entra', 'Con la cuenta que ya usas. No llenas nada.'], ['2', 'Verifícate', 'En DRA, el servidor central. Dices tu nombre y tu país.'],
            ['3', 'Haz dos Tareas', 'Son retos cortos del Pase. Con eso llega tu tarjeta de Temporada.'], ['4', 'Compite', 'Casi todos los días hay un evento y se entra gratis.']]
            .map((p) => <li key={p[0]}><b className="gr">{p[0]}</b><strong>{p[1]}</strong><span>{p[2]}</span></li>)}
        </ol>
      </div></section>
    </>
  );
}

export default function Invita({ liga }) {
  const { dc } = quienMira();
  const rp = useRefPendiente();
  const P = usePerfilesLiga();
  const { mia } = useCrews(dc ? 'todo' : 'nada');
  const [mio, setR] = useState(null);
  const [fallo, setFallo] = useState('');
  const [otra, setOtra] = useState(0);
  const [va, setVa] = useState(false);
  const [err, setErr] = useState('');
  const [aQue, setAQue] = useState(0);
  const [demo, setDemo] = useState(false);
  useEffect(() => {
    setFallo('');
    if (!dc) { setR(null); return undefined; }
    let vivo = true;
    pedirRef('ver').then((j) => { if (!vivo) return; if (j && j.ok) { setR(j); setFallo(''); } else setFallo(j && j.error === 'sin_sesion' ? 'sesion' : 'red'); });
    return () => { vivo = false; };
  }, [dc && dc.id, otra]); // eslint-disable-line react-hooks/exhaustive-deps
  // sin cuenta también se ve qué se gana y las reglas
  const R = mio || (!dc || fallo === 'sesion' ? REF_PUB : null);
  if (rp && !(R && R.k === rp.k) && !(R && R.puede)) return <Llegaste liga={liga} rp={rp} dc={dc} />;
  // sin cuenta no hay quién invite: sale sin nombre, con la tarjeta del primero del ranking
  const muestra = liga.yo || (liga.d.tabla || [])[0] || null;
  if (demo && muestra) return <Llegaste liga={liga} rp={{ k: muestra.k }} sinNombre={!liga.yo} dc={dc} bien={R && R.bien} alVolver={() => { setDemo(false); window.scrollTo({ top: 0 }); }} />;
  const abrir = async () => {
    setVa(true); setErr('');
    const j = await pedirRef('activar');
    setVa(false);
    if (j && j.ok) setR(j); else setErr('No pude abrir tu enlace: prueba en un rato.');
  };
  const max = (R && R.max) || 0;
  const lista = (R && R.lista) || [];
  const n = Math.min(max || lista.length, (R && R.hechos) || 0);
  const metas = (R && R.track) || [];
  const hasta = hastaCuando(liga);
  const url = R && R.k ? HUB + '/i/' + encodeURIComponent(R.k) : '';
  const corto = R && R.k ? 'underlegends.pages.dev/i/' + R.k : '';
  const crew = mia && mia.crew ? limpio(mia.crew.nombre) : '';
  // el próximo evento de hoy, para invitar a ése (el calendario de siempre)
  const hoyK = liga.diaClave(liga.ahora);
  const hoyEv = armarCal(liga).filter((c) => c && c.t && c.sv && !c.ll && liga.diaClave(c.t) === hoyK && utc(c.t).getTime() > liga.ahora && !(liga.esCancelado && liga.esCancelado(c)))
    .sort((a, b) => utc(a.t) - utc(b.t))[0] || null;
  const mensajes = R ? [['A la Liga', 'Vente a rapear a Under Legends, es gratis.' + (R.bien ? ' Entra con mi enlace y gana ' + num(R.bien) + ' Puntos de Tienda con tus dos primeras Tareas:' : ' Entra con mi enlace:')]]
    .concat(hoyEv ? [['Al evento de hoy', 'Hoy a las ' + hora(utc(hoyEv.t)) + ' hay evento en ' + limpio((liga.svs[hoyEv.sv] || {}).nombre || siglaDe(hoyEv.sv)) + ' y se entra gratis. Vente conmigo:']] : [])
    .concat(crew ? [['A mi crew', 'Te quiero en mi crew, ' + crew + '. Entra con mi enlace y te espero adentro:']] : []) : [];
  const q = Math.min(aQue, Math.max(0, mensajes.length - 1));
  const texto = mensajes.length ? mensajes[q][1] + ' ' + url : '';
  const recordar = (x) => (x.v === true ? 'Haz dos Tareas del Pase' + (R.bien ? ' y te llegan tus ' + num(R.bien) + ' Puntos de Tienda' : '') + ': ' : '¿Llegaste a entrar? Te falta verificarte en DRA, es un minuto: ') + url;
  const prox = metas.find((m) => m[0] > n);
  const reglas = R ? [
    ['¿Quién cuenta?', 'Gente que nunca ha estado en la Liga. La cuenta con la que entra tiene que tener 30 días o más. Cuenta cuando se verifica en DRA y hace dos Tareas del Pase.'],
    ['¿Cuándo me llega el premio?', 'Con sus dos Tareas' + (R.bien ? ', esa persona recibe ' + num(R.bien) + ' Puntos de Tienda y' : '') + ' tú ' + num(R.pdt) + (R.xp ? ', más ' + num(R.xp) + ' de experiencia del Pase' : '') + '.'
      + (R.jugo ? ' Cuando compite por primera vez, a ti te llegan otros ' + num(R.jugo) + ' y un Dragón Drop.' : '')],
    max ? ['¿Cuántos puedo traer?', (max === 10 ? 'Diez' : max) + ' por temporada suman premio. Puedes traer más, pero ya no suman.'] : null,
    hasta ? ['¿Hasta cuándo?', 'Vale por la temporada, que termina ' + hasta + '. Con la siguiente empiezas otro talonario.'] : null,
  ].filter(Boolean) : [];
  return (
    <>
      <section className="cm-m cm-i1" aria-label="Tu enlace"><div className="an cm-ig">
        <div className="cm-it">
          <h1 className="gr">{R && R.bien ? 'Trae a alguien y ganan ' + num(R.bien) + ' cada uno' : 'Trae a alguien y ganan los dos'}</h1>
          <p className="cm-ex">{R && R.pdt ? 'Son Puntos de Tienda, y no llegan al entrar: los suyos, con sus dos primeras Tareas. Los tuyos, ' + num(R.pdt) + ' ese día' + (R.jugo ? ' y ' + num(R.jugo) + ' más cuando compite.' : '.')
            : 'Son Puntos de Tienda, y no llegan al entrar: llegan cuando esa persona se verifica y hace sus dos primeras Tareas.'}</p>
          {!dc || fallo === 'sesion' ? (
            <><Boton tono="n" chico className="n k" onClick={() => entrar()}>{fallo ? 'Entrar de nuevo' : 'Entrar para tener mi enlace'}</Boton><p className="cm-mu">El enlace es tuyo y siempre es el mismo.</p></>
          ) : fallo ? (
            <><Boton tono="n" chico className="n k" onClick={() => setOtra(otra + 1)}>Probar de nuevo</Boton><p className="cm-mu">No pude cargar tu enlace. Puede ser la conexión.</p></>
          ) : !R ? <p className="cm-mu" role="status">Cargando tu enlace</p>
            : !R.puede ? (
              <><Boton tono="n" chico className="n k" onClick={() => { location.hash = '#/cuenta'; }}>Verificarme</Boton><p className="cm-mu">Tu enlace se abre cuando te verificas en DRA.</p></>
            ) : !R.activo ? (
              <><Boton tono="v" chico className="n v" cargando={va} onClick={abrir}>Abrir mi enlace</Boton><p className="cm-mu" role="status">{err || 'Vale toda la temporada. Ábrelo y pásaselo a quien todavía no esté en la Liga.'}</p></>
            ) : (
              <div id="cmiq">
                {mensajes.length > 1 ? (
                  <div className="cm-ch" role="group" aria-label="A qué invitas">
                    {mensajes.map((m, i) => <button key={m[0]} type="button" aria-pressed={i === q} onClick={() => setAQue(i)}>{m[0]}</button>)}
                  </div>
                ) : null}
                <div className="cm-ms2">{mensajes.map((m, i) => <p key={m[0]} aria-hidden={i === q ? undefined : true}>{m[1]} <b>{corto}</b></p>)}</div>
                <div className="cm-co2">
                  <Boton tono="v" chico className="n v" href={'https://wa.me/?text=' + encodeURIComponent(texto)}>Mandar por WhatsApp</Boton>
                  <Copia className="bt nv-bt nv-t-n nv-bt-ch n k" texto={texto}>Copiar</Copia>
                </div>
              </div>
            )}
        </div>
        {R && max ? (
          <div className="cm-tl">
            <div className="cm-tc"><b className="gr">Quién entró</b><span>{n} de {max}</span></div>
            {lista.length ? (
              <ul className="cm-qn">{lista.map((x, i) => {
                const [p, tx] = pasoDe(x, R, P);
                const nombre = x.k && (x.cumple || x.v) ? liga.nombreDe(x.k, '') : '';
                return (
                  <li key={i} className={'p' + p}>
                    {nombre ? <Cara className="cm-c" k={x.k} t={0} /> : <span className="cm-c cm-in" aria-hidden="true">?</span>}
                    <div><b>{nombre || 'Alguien'}</b><span>{tx}</span></div>
                    {p === 4 ? <em className="gr">+{num((R.pdt || 0) + (R.jugo || 0))}</em> : p < 3 ? <Copia className="" texto={recordar(x)} listo="Copiado">Recordarle</Copia> : null}
                  </li>
                );
              })}</ul>
            ) : <div className="cm-qn no"><b className="gr">Todavía no entró nadie</b><p>{mio ? 'Cuando alguien abra tu enlace sale aquí, con su nombre y lo que le falta.' : 'Con tu cuenta ves aquí quién entró, con su nombre y lo que le falta.'}</p></div>}
            <ol aria-label={'Tu talonario: ' + n + ' de ' + max}>
              {Array.from({ length: max }, (_, i) => <li key={i} className={cls(i < n && 's')}><b className="gr">{i < n ? '✓' : i + 1}</b></li>)}
            </ol>
            {hasta ? <p className="cm-tn">Vale hasta {hasta}.</p> : null}
          </div>
        ) : null}
      </div></section>
      {metas.length ? (
        <section className="cm-n" aria-labelledby="cmi2"><div className="an">
          <div className="cm-t"><h2 className="gr" id="cmi2">Y mientras más traes</h2>
            <p>{prox ? (n ? (prox[0] - n === 1 ? 'Te falta uno' : 'Te faltan ' + (prox[0] - n)) + ' para ' + (premioTx((prox[1] || [])[0]).replace(/^./, (c) => c.toLowerCase()) || 'la próxima meta') + '.' : 'Con el primero que traigas ya te toca algo.') : 'Ya llegaste a todas.'}</p></div>
          <ol className="cm-me">{metas.map(([cuantos, prs]) => (
            <li key={cuantos} className={cls(n >= cuantos && 's')}>
              <b className="gr">{cuantos}</b>
              <span className="im">{(prs || []).some((p) => p[0] === 'drop') ? Array.from({ length: Math.min(3, ((prs || []).find((p) => p[0] === 'drop') || [0, 1])[1]) }, (_, i) => <Img key={i} src={liga.d.r2 ? liga.d.r2 + '/web/dr-drop.webp' : ''} />)
                : ((prs || [])[0] || [])[0] === 'marco' && liga.d.r2 ? <Img src={liga.d.r2 + '/web/k-marco.webp'} />
                  : <i className="gr">{((prs || [])[0] || [])[0] === 'titulo' ? prs[0][1] : ((prs || [])[0] || [])[0] === 'marco' ? 'Marco' : ''}</i>}</span>
              <div>
                <strong>{premioTx((prs || [])[0])}</strong>
                <span>{(prs || []).length > 1 ? 'Y ' + (prs || []).slice(1).map(premioTx).join(' y ').replace(/^./, (c) => c.toLowerCase()) + '.' : premioSub((prs || [])[0])}</span>
                <em>{n >= cuantos ? 'Ya es tuyo' : n ? (cuantos - n > 1 ? 'Te faltan ' : 'Te falta ') + (cuantos - n) : cuantos === 1 ? 'Con uno' : 'Con ' + cuantos}</em>
              </div>
            </li>
          ))}</ol>
        </div></section>
      ) : null}
      <section className="cm-b" aria-labelledby="cmi3"><div className="an cm-in3">
        <div><h2 className="gr" id="cmi3">Qué hace tu amigo</h2><p>Cuatro pasos, y los tres primeros se hacen en un rato. Si se queda a medias, le mandas un recordatorio.</p>
          {muestra ? <Boton tono="n" chico className="n k" onClick={() => { setDemo(true); window.scrollTo({ top: 0 }); }}>Mira cómo lo recibimos</Boton> : null}</div>
        <ol className="cm-iv p">
          {[['Entra con tu enlace', 'Con la cuenta que ya usa. No llena nada.'], ['Se verifica en DRA', 'Es el servidor central. Dice su nombre y su país.'],
            ['Hace dos Tareas del Pase', 'Son retos cortos de cada día.' + (R && R.pdt ? (R.bien ? ' Le llegan sus ' + num(R.bien) + ' y a ti ' : ' A ti te llegan ') + num(R.pdt) + '.' : '')],
            ['Compite por primera vez', R && R.jugo ? 'A ti te llegan ' + num(R.jugo) + ' más y un Dragón Drop.' : 'Ya es uno más de la Liga.']]
            .map((p, i) => <li key={i}><b className="gr">{i + 1}</b><span>{p[0]}<small>{p[1]}</small></span></li>)}
        </ol>
      </div></section>
      {reglas.length ? (
        <section className="cm-a" aria-labelledby="cmi4"><div className="an">
          <h2 className="gr" id="cmi4" style={{ marginBottom: 26 }}>Las reglas</h2>
          <Preguntas lista={reglas} />
        </div></section>
      ) : null}
    </>
  );
}
