// «Tu panel» (`#/socio`, `#/socio?sv=SIGLA`): la puerta para quien no entró o no lleva ningún servidor, el campo «Ideal
// para…» de tu página, y el panel (duenos.jsx, calcado de la maqueta).
// ⚠️ Quién puede abrir cada cosa lo decide el servidor (`/api/avisos/panel-socio` y las `/socio-*`), nunca la página.
// `servidores_hoy.css`: las reglas del CSS de todos de la página de hoy que usan los formularios de socio2.jsx, cada una
// detrás de `.so-hoy`; se saca con un programa, no se edita a mano.
// «Ideal para…»: `POST /api/avisos/socio-pagina {sv, ideal}`, hasta 80 letras; vacío lo borra; error `ideal`.
import { useEffect, useState } from 'react';
import { limpio } from '../../liga.js';
import { pedirPagina, pedirPanel, pedirRoles, puede } from '../../panelsocio.js';
import { usarCss } from '../../css.js';
import { Boton } from '../piezas.jsx';
import { HUB, copiar } from './comunidad_util.jsx';
import cssHoy from './servidores_hoy.css?inline';
import Dueno from './duenos.jsx';
import cssD from './duenos.css?inline';
import maqD from './socio_maq.css?inline';

const W = typeof window !== 'undefined' ? window : {};
const IDEAL_MAX = 80;
const ERR = { ideal: 'Va en un renglón, hasta 80 letras y sin enlaces.', no_rol: 'Tu rol no puede cambiar la página: lo hacen el dueño y los admins.', no: 'Este servidor no es tuyo.',
  tope: 'Hiciste muchos cambios seguidos. Prueba en un rato.', red: 'Sin conexión. Prueba de nuevo.' };

/** «Ideal para…»: para quién es tu servidor, en un renglón. Sale en tu página */
function IdealPara({ sv }) {
  const [P, setP] = useState(null);
  const [txt, setTxt] = useState('');
  const [va, setVa] = useState(false);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    let vivo = true;
    pedirPagina(sv).then((r) => { if (!vivo) return; setP(r || { error: 'red' }); setTxt((r && r.ok && r.ideal) || ''); });
    return () => { vivo = false; };
  }, [sv]);
  const t = limpio(txt).replace(/\s+/g, ' ').trim();
  const guardar = (e) => {
    e.preventDefault();
    if (va || !P || !P.ok) return;
    setVa(true); setMsg('');
    pedirPagina(sv, { ideal: t }).then((r) => {
      setVa(false);
      if (r && r.ok) { setP(r); setTxt(r.ideal || ''); setMsg(t ? 'Guardado. Sale en tu página en la próxima media hora.' : 'Listo. Ya no sale en tu página.'); }
      else setMsg(ERR[r && r.error] || 'No se guardó. Prueba de nuevo en un rato.');
    });
  };
  return (
    <form className="sv-fo" onSubmit={guardar}>
      <label className="t">Ideal para<input className="su-in" maxLength={IDEAL_MAX} autoComplete="off" placeholder="quien quiere su primera batalla" value={txt} disabled={!P || !P.ok} onChange={(e) => { setTxt(e.target.value); setMsg(''); }} /></label>
      <p className="t" role="status">{msg || (P && !P.ok ? ERR[P.error] || 'No pude traer tu página.' : 'Te quedan ' + (IDEAL_MAX - txt.length) + ' letras.')}</p>
      <div className="t sv-bs"><button type="submit" className="sv-bn v" disabled={va || !P || !P.ok || t === (P.ideal || '')}>{va ? 'Guardando' : 'Guardar'}</button></div>
    </form>
  );
}

const PEDIDO = 'Hola, ¿me sumas al panel de tu servidor en Under Legends? Entras a ' + HUB + '/freestyle-rap/socio, abres «Tu bot» y en «Tu equipo» escribes mi nombre.';
/** La puerta: quien no entró (`entrar`) o no lleva ningún servidor (`nada`). Calcada de la maqueta */
function Puerta({ que, hace, liga, ir }) {
  const [msg, setMsg] = useState('');
  const r2 = liga.d.r2 ? liga.d.r2 + '/web/' : '';
  const va = (r) => (e) => { if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; e.preventDefault(); ir(r); };
  const copia = () => copiar(PEDIDO).then((ok) => setMsg(ok ? 'Copiado' : 'No se pudo copiar'));
  return (
    <section className="so-dr" aria-labelledby="sodr1"><div className="an">
      <div className="so-dt">
        <h2 className="gr" id="sodr1">Tu panel</h2>
        <p>Desde aquí se anuncia un evento, se corrige una llave y se ve si la gente vuelve. Se abre con la cuenta de quien lleva el servidor.</p>
        <div className="so-bb">{que === 'entrar' ? <Boton onClick={hace}>Entrar</Boton> : null}<button type="button" className="lk" onClick={() => ir('socios')}>Ver los servidores</button></div>
        {que === 'entrar' ? null : (
          <div className="so-t2" role="group" aria-label="Trae tu comunidad">
            <h3 className="gr">Trae tu comunidad</h3>
            <a href="#/colabora" onClick={va('colabora')} style={r2 ? { backgroundImage: "url('" + r2 + "co-com.webp')" } : undefined}><b className="gr">Agregar tu comunidad</b><span>Un grupo, una plaza, una crew o un canal</span></a>
            <a href="#/socios/sumar" onClick={va('socios/sumar')} style={r2 ? { backgroundImage: "url('" + r2 + "co-eve.webp')" } : undefined}><b className="gr">Agregar tu servidor de Discord</b><span>El bot lee tus eventos y arma tu panel</span></a>
          </div>
        )}
      </div>
      <div className="so-d2">
        {r2 ? <figure><img src={r2 + 'pan.webp'} width="1200" height="655" alt="El panel de Freestyle For All: la pregunta de quién ganó y su puntaje, 66 de 100" loading="lazy" /><figcaption>Así se ve el de Freestyle For All.</figcaption></figure> : null}
        <div className="so-ds">
          <h3 className="gr">¿Eres del staff y no te abre?</h3>
          <p>El dueño te suma en un minuto:</p>
          <ol><li>Abre su panel y entra a <b>Tu bot</b>.</li><li>En <b>Tu equipo</b> escribe tu nombre.</li><li>Toca <b>Sumar</b> y elige qué puedes hacer.</li></ol>
          <button type="button" className="so-b v" onClick={copia} aria-live="polite">{msg || 'Copiar el pedido para el dueño'}</button>
        </div>
      </div>
    </div></section>
  );
}
/** No se pudo traer el panel: con su botón de probar otra vez */
const NoCargo = ({ hace }) => (
  <div className="sv-pu"><div><h1 className="gr">No cargó tu panel</h1><p>Puede ser tu conexión o algo nuestro. No se perdió nada de lo que tenías.</p><button type="button" className="bt" onClick={hace}>Probar otra vez</button></div></div>
);

export default function Panel({ liga, ruta, ir, alContar }) {
  usarCss('n-servidores-hoy', cssHoy);
  usarCss('n-panel-puerta', maqD + cssD);
  const [j, setJ] = useState(null);
  const [perm, setPerm] = useState(null);
  const [otra, setOtra] = useState(0);
  const [sel, setSel] = useState((/^[A-Z]{2,6}$/.exec(String((ruta.q || {}).sv || '')) || [''])[0]);
  useEffect(() => {
    let vivo = true;
    setJ(null);
    pedirPanel(false).then((r) => {
      if (!vivo) return;
      setJ(r || { error: 'red' });
      if (r && r.ok) pedirRoles().then((x) => { if (vivo) setPerm((x && x.permisos) || {}); });
    });
    return () => { vivo = false; };
  }, [otra]);
  const svs = (j && j.ok && j.servidores) || [];
  const x = svs.find((s) => s.sv === sel) || svs[0];
  let c;
  if (!j) c = <p role="status">Buscando tu servidor</p>;
  else if (j.status === 401) return <Puerta que="entrar" liga={liga} ir={ir} hace={() => pedirPanel(true).then((r) => { if (r) setJ(r); })} />;
  else if (!j.ok) c = <NoCargo hace={() => setOtra((n) => n + 1)} />;
  else if (!x) return <Puerta que="nada" liga={liga} ir={ir} />;
  // la `key`: cada servidor arranca de cero (sin ella, la respuesta tardía de uno pisaba al otro)
  else c = <Dueno key={x.sv} liga={liga} x={x} svs={svs} alElegir={(s) => { setSel(s); W.scrollTo(0, 0); }} permisos={perm} ir={ir} alContar={alContar} ideal={puede(x.rol, 'pagina', perm) ? <IdealPara sv={x.sv} /> : null} />;
  if (x && j && j.ok) return c;
  return <div className="su"><section className="sv" id="sv"><div className="an">{c}</div></section></div>;
}
