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

const PU = {
  entrar: ['Entra a tu servidor', 'Con tu cuenta vemos de qué servidores eres dueño y te mostramos el panel.', 'Entrar'],
  nada: ['No eres dueño de ninguno', 'Tu cuenta no está en el equipo de ningún servidor de la Liga. Si ayudas en uno, pídele al dueño que te sume desde Ajustes.', 'Sumar mi servidor'],
  error: ['No cargó tu panel', 'Puede ser tu conexión o algo nuestro. No se perdió nada de lo que tenías.', 'Probar otra vez'],
};
const TRAE = [['Lo que hay que contestar', 'Quién ganó, quién es quién y si una llave está mal.'], ['Tus eventos', 'Los anuncias aquí y salen en toda la Liga.'],
  ['Tu gente', 'Quién vuelve, quién se fue y a qué hora vienen.'], ['Tu página y ULAYA', 'Cómo se ven, y dónde escribe el bot.']];
/** La puerta: quien no entró, quien no lleva ningún servidor, o no se pudo traer */
function Puerta({ que, hace }) {
  const p = PU[que];
  return (
    <div className="sv-pu"><div><h1 className="gr">{p[0]}</h1><p>{p[1]}</p><button type="button" className="bt" onClick={hace}>{p[2]}</button></div>
      <ul>{TRAE.map((x) => <li key={x[0]}><b className="gr">{x[0]}</b>{x[1]}</li>)}</ul></div>
  );
}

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
  else if (j.status === 401) c = <Puerta que="entrar" hace={() => pedirPanel(true).then((r) => { if (r) setJ(r); })} />;
  else if (!j.ok) c = <Puerta que="error" hace={() => setOtra((n) => n + 1)} />;
  else if (!x) c = <Puerta que="nada" hace={() => ir('socios/sumar')} />;
  // la `key`: cada servidor arranca de cero (sin ella, la respuesta tardía de uno pisaba al otro)
  else c = <Dueno key={x.sv} liga={liga} x={x} svs={svs} alElegir={(s) => { setSel(s); W.scrollTo(0, 0); }} permisos={perm} ir={ir} alContar={alContar} ideal={puede(x.rol, 'pagina', perm) ? <IdealPara sv={x.sv} /> : null} />;
  if (x && j && j.ok) return c;
  return <div className="su"><section className="sv" id="sv"><div className="an">{c}</div></section></div>;
}
