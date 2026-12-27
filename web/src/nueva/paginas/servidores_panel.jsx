// «Tu panel» (`#/socio`, `#/socio?sv=SIGLA`): la puerta para quien no entró o no lleva ningún servidor, el campo
// «Ideal para…» de tu página, y el panel entero.
//
// ⚠️ EL PANEL ENTERO ES EL DE HOY, TAL CUAL (`PanelSocio` de web/src/socio2.jsx): contestar quién ganó, las llaves y las
// ligas, anunciar, tu gente, tu página, tu equipo y los ajustes del bot hacen lo mismo que hoy, con las mismas rutas.
// Aquí sólo se le pone alrededor la página nueva y un puente de CSS (servidores_hoy.css: las reglas del CSS de todos de
// la página de hoy que ese panel usa, cada una detrás de `.so-hoy`; se saca con un programa, no se edita a mano).
// ⚠️ Quién puede abrir cada cosa lo decide el servidor (`/api/avisos/panel-socio` y las `/socio-*`), nunca la página.
// «Ideal para…»: `POST /api/avisos/socio-pagina {sv, ideal}`, hasta 80 letras; vacío lo borra; error `ideal`.
import { Suspense, lazy, useEffect, useState } from 'react';
import { limpio, siglaDe } from '../../liga.js';
import { pedirPagina, pedirPanel } from '../../panelsocio.js';
import { usarCss } from '../../css.js';
import cssHoy from './servidores_hoy.css?inline';
import { Boton, Escudo } from '../piezas.jsx';

const PanelDeHoy = lazy(() => import('../../socio2.jsx').then((m) => ({ default: m.PanelSocio })));
const IDEAL_MAX = 80;
const ERR = { ideal: 'Va en un renglón, hasta 80 letras y sin enlaces.', no_rol: 'Tu rol no puede cambiar la página: lo hacen el dueño y los admins.', no: 'Este servidor no es tuyo.',
  tope: 'Hiciste muchos cambios seguidos. Prueba en un rato.', red: 'Sin conexión. Prueba de nuevo.' };
const nombreDe = (liga, x) => limpio(x.nombre || '') || limpio(((liga.svs || {})[x.sv] || {}).nombre || '') || siglaDe(x.sv);

/** «Ideal para…»: para quién es tu servidor, en un renglón. Sale en tu página */
function IdealPara({ liga, svs, sv0, ir }) {
  const puede = svs.filter((x) => x.rol === 'dueno' || x.rol === 'dlx' || x.rol === 'admin');
  const [sv, setSv] = useState(() => ((puede.find((x) => x.sv === sv0) || puede[0] || {}).sv || ''));
  const [P, setP] = useState(null);
  const [txt, setTxt] = useState('');
  const [va, setVa] = useState(false);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    if (!sv) return undefined;
    let vivo = true;
    setP(null); setMsg('');
    pedirPagina(sv).then((r) => { if (!vivo) return; setP(r || { error: 'red' }); setTxt((r && r.ok && r.ideal) || ''); });
    return () => { vivo = false; };
  }, [sv]);
  if (!puede.length || !sv) return null;
  const x = puede.find((y) => y.sv === sv) || puede[0];
  const guardado = (P && P.ok && P.ideal) || '';
  const limpioTxt = txt.replace(/\s+/g, ' ').trim();
  const guardar = (e) => {
    e.preventDefault();
    if (va || !P || !P.ok) return;
    setVa(true); setMsg('');
    pedirPagina(sv, { ideal: limpioTxt }).then((r) => {
      setVa(false);
      if (r && r.ok) { setP(r); setTxt(r.ideal || ''); setMsg(limpioTxt ? 'Guardado. Sale en tu página en la próxima media hora.' : 'Listo. Ya no sale en tu página.'); }
      else setMsg(ERR[r && r.error] || 'No se pudo guardar. Prueba de nuevo en un rato.');
    });
  };
  return (
    <section className="so-id" aria-labelledby="soid1"><div className="an">
      <div className="so-iy">
        <h2 className="gr" id="soid1">Ideal para…</h2>
        <p>Para quién es tu servidor, en un renglón. Es lo primero que lee quien abre tu página.</p>
        {puede.length > 1 ? (
          <label className="so-ot"><span>De qué servidor</span>
            <select value={sv} onChange={(e) => setSv(e.target.value)}>{puede.map((y) => <option key={y.sv} value={y.sv}>{nombreDe(liga, y)}</option>)}</select>
          </label>
        ) : null}
      </div>
      <form className="so-if" onSubmit={guardar}>
        <label htmlFor="soidi"><span>Ideal para</span><small>{txt.length} de {IDEAL_MAX}</small></label>
        <input id="soidi" type="text" maxLength={IDEAL_MAX} autoComplete="off" placeholder="quien quiere su primera batalla" value={txt}
          disabled={!P || !P.ok} onChange={(e) => { setTxt(e.target.value); setMsg(''); }} />
        <div className="so-vp">
          <Escudo sv={x.sv} t={64} className="so-lo" />
          <div><b className="gr">{nombreDe(liga, x)}</b><span>{limpioTxt ? <><b>Ideal para</b> {limpioTxt.replace(/^ideal para\s*/i, '')}</> : 'Sin este renglón, tu página no lo muestra.'}</span></div>
        </div>
        <div className="so-bs">
          <button type="submit" className="so-b v" disabled={va || !P || !P.ok || limpioTxt === guardado}>{va ? 'Guardando' : 'Guardar'}</button>
          <button type="button" className="so-b" onClick={() => ir('sv/' + encodeURIComponent(siglaDe(x.sv)))}>Ver tu página</button>
        </div>
        <p className="so-mj" role="status">{msg || (P && !P.ok ? ERR[P.error] || 'No pude traer tu página. Prueba de nuevo en un rato.' : !P ? 'Buscando tu página' : '')}</p>
      </form>
    </div></section>
  );
}

/** La puerta: quien no entró, quien no lleva ningún servidor, o no se pudo traer */
function Puerta({ que, entrar, reintentar, ir }) {
  const [copio, setCopio] = useState(false);
  const pedido = 'Hola. Para abrir el panel del servidor en la página de la Liga me tienes que sumar a tu equipo: abre tu panel, baja hasta «Tu equipo», escribe mi nombre y toca Sumar.';
  const copiar = async () => { try { await navigator.clipboard.writeText(pedido); setCopio(true); setTimeout(() => setCopio(false), 1800); } catch (e) { setCopio(false); } };
  return (
    <section className="so-dr" aria-labelledby="sodr1"><div className="an">
      <div className="so-dt">
        <h2 className="gr" id="sodr1">Tu panel</h2>
        <p>{que === 'error' ? 'No pude traer el panel ahora. Puede ser la conexión: prueba de nuevo.'
          : 'Desde aquí se anuncia un evento, se corrige una llave y se ve si la gente vuelve. Se abre con la cuenta de quien lleva el servidor, o la de alguien de su equipo.'}</p>
        <div className="so-bb">
          {que === 'entrar' ? <Boton tono="m" onClick={entrar}>Entrar</Boton> : null}
          {que === 'error' ? <Boton tono="m" onClick={reintentar}>Reintentar</Boton> : null}
          <button type="button" className="lk" onClick={() => ir('socios')}>Ver los servidores</button>
        </div>
      </div>
      {que === 'error' ? null : (
        <div className="so-d2">
          <div className="so-ds">
            <h3 className="gr">¿Eres del equipo y no te abre?</h3>
            <p>Quien lleva el servidor te suma en un minuto:</p>
            <ol><li>Abre su panel y baja hasta <b>Tu equipo</b>.</li><li>Escribe tu nombre.</li><li>Toca <b>Sumar</b> y elige qué puedes hacer.</li></ol>
            <button type="button" className="so-b v" onClick={copiar}><span aria-live="polite">{copio ? 'Copiado' : 'Copiar el pedido'}</span></button>
          </div>
          <div className="so-ds">
            <h3 className="gr">¿Tu comunidad todavía no está?</h3>
            <p>El bot lee tus eventos y arma tu página y tu panel. Se entra por el Tier 3 y el tamaño no importa.</p>
            <Boton tono="n" chico onClick={() => ir('socios/sumar')}>Agrega tu servidor de Discord</Boton>
          </div>
        </div>
      )}
    </div></section>
  );
}

export default function Panel({ liga, ruta, ir }) {
  usarCss('n-servidores-hoy', cssHoy);
  const [j, setJ] = useState(null);
  const [otra, setOtra] = useState(0);
  useEffect(() => {
    let vivo = true;
    setJ(null);
    pedirPanel(false).then((r) => { if (vivo) setJ(r || { error: 'red' }); });
    return () => { vivo = false; };
  }, [otra]);
  const sv0 = (/^[A-Z]{2,6}$/.exec(String((ruta.q || {}).sv || '')) || [''])[0];
  if (!j) return <div id="v-pa"><p className="so-pc0" role="status">Buscando tu servidor</p></div>;
  const svs = (j.ok && j.servidores) || [];
  if (j.status === 401) return <div id="v-pa"><Puerta que="entrar" ir={ir} entrar={() => pedirPanel(true).then((r) => { if (r) setJ(r); })} /></div>;
  if (!j.ok) return <div id="v-pa"><Puerta que="error" ir={ir} reintentar={() => setOtra((n) => n + 1)} /></div>;
  if (!svs.length) return <div id="v-pa"><Puerta que="nada" ir={ir} /></div>;
  return (
    <div id="v-pa">
      <IdealPara liga={liga} svs={svs} sv0={sv0} ir={ir} />
      <div className="so-hoy">
        <Suspense fallback={<p className="so-pc0" role="status">Abriendo tu panel</p>}>
          <PanelDeHoy liga={liga} q={sv0 ? 'sv=' + sv0 : ''} />
        </Suspense>
      </div>
    </div>
  );
}
