// «Agrega tu servidor de Discord» (`#/socios/sumar`): qué hace falta, cómo se agrega el bot, qué hace y qué no, y lo
// que tu comunidad tiene desde el primer día.
//
// Lo que no se inventa aquí:
// · el enlace del bot y el de «permisos justos» son los de hoy (`BOT_LINK` y `BOT_LINK_SIN` de web/src/sumar2.jsx);
// · qué hace el bot con cada plantilla es la tabla de hoy (`QUE_HACE` de sumar2.jsx, que no la exporta: copiada);
// · lo que da el Tier 3 sale de `tiers_reglas` del lobby, con las mismas palabras que la página de Servidores.
// ⚠️ La Liga aprueba a mano cada servidor que entra: agregar el bot no hace que tus eventos sumen ese mismo día.
import { useState } from 'react';
import { limpio, num, siglaDe } from '../../liga.js';
import { BOT_LINK, BOT_LINK_SIN } from '../../sumar2.jsx';
import { Boton, Escudo } from '../piezas.jsx';

const PLANTILLAS = ['Liga completa', 'Lo básico', 'Sólo leer'];
const QUE_HACE = [
  ['Lee tus anuncios y tus llaves, y arma cada evento solo', [1, 1, 1]],
  ['Crea la invitación de la Liga a tu servidor', [1, 1, 1]],
  ['Contesta /card cuando alguien lo pide', [1, 1, 1]],
  ['Avisa los cambios de rango', [1, 1, 0]],
  ['Lee el chat general una vez por día, para contar cuánta gente habla', [1, 1, 0]],
  ['Cuenta tu evento en vivo en tu chat', [1, 0, 0]],
  ['Avisa cada evento y sus ganadores en tu chat', [1, 0, 0]],
  ['Las batallas de tus ligas, en tu chat', [1, 0, 0]],
  ['Pone el puesto y la sigla de la crew en el apodo de tu gente', [1, 0, 0]],
];
const GANAS = ['Una página con tu nombre, tu gente y tus redes', 'Tus eventos en el calendario de todos', 'Tus raperos en el ranking de la Liga', 'Tu panel, con tus números'];

function Copiar({ texto }) {
  const [dijo, setDijo] = useState('');
  const decir = (s) => { setDijo(s); setTimeout(() => setDijo(''), 1800); };
  const copiar = async () => { try { await navigator.clipboard.writeText(texto); decir('Copiado'); } catch (e) { decir('No se pudo copiar'); } };
  return <button type="button" className="lk" onClick={copiar}><span aria-live="polite">{dijo || 'Copiar el enlace del bot'}</span></button>;
}

export default function Sumar({ liga, ir }) {
  const svs = Object.values(liga.svs).filter((s) => s && s.tier).sort((a, b) => a.tier - b.tier || (b.pts || 0) - (a.pts || 0));
  const com = liga.d.comunidad || {};
  const evs = svs.reduce((t, s) => t + (s.ev || 0), 0);
  const cifras = [[svs.length, 'comunidades'], [com.personas, 'personas en ellas'], [liga.d.gente, 'raperos ya compitieron'], [evs, 'eventos en la temporada']].filter((x) => x[0] > 0);
  return (
    <div className="so-z" id="v-su">
      <section className="so-zh" aria-labelledby="sosh1"><div className="an">
        <div className="so-zt">
          <h1 className="gr" id="sosh1">Agrega tu servidor de Discord</h1>
          <p>El bot lee tus eventos y arma tu página y tu panel. Tú sigues organizando como siempre, en tu servidor y con tu gente.</p>
          <div className="so-bb">
            <Boton tono="m" href={BOT_LINK}>Agregar el bot</Boton>
            <Copiar texto={BOT_LINK} />
          </div>
          <p className="so-zp">¿Prefieres no darle Administrador? <a className="lk" href={BOT_LINK_SIN} target="_blank" rel="noopener">Agrégalo con permisos justos</a>. Sirve para casi todo: si tienes canales privados, le das acceso tú.</p>
        </div>
        <div className="so-zg">
          <h2 className="gr">Tú ganas</h2>
          <ul className="so-c3">{GANAS.map((x) => <li key={x}>{x}</li>)}</ul>
          {cifras.length ? <dl className="so-zn">{cifras.map(([n, x]) => <div key={x}><dd className="gr">{num(n)}</dd><dt>{x}</dt></div>)}</dl> : null}
        </div>
      </div></section>

      <section className="so-pa" aria-labelledby="sopa1"><div className="an">
        <div className="so-ca"><h2 className="gr" id="sopa1">Cómo sigue</h2><p>Cuatro pasos. El tuyo lleva un minuto.</p></div>
        <ol className="so-pp">
          <li><b className="gr">1</b><div><h3>Tienes eventos de rap</h3><p>Con su llave en un canal, y alguien de tu equipo que los organice. El tamaño no importa.</p></div></li>
          <li><b className="gr">2</b><div><h3>Agregas el bot</h3><p>Entra con su propio rol. Súbelo por encima de los de tu gente: así lee tus llaves y pone el puesto en los apodos.</p></div></li>
          <li><b className="gr">3</b><div><h3>Escribes /setup</h3><p>Seis pasos: revisa sus permisos, eliges una plantilla, él busca tus canales y tú corriges. No crea canales ni roles.</p></div></li>
          <li><b className="gr">4</b><div><h3>La Liga te aprueba</h3><p>Una persona revisa tu servidor y aprueba que tus eventos sumen. Mientras tanto el /setup dice «en revisión», y ahí mismo tienes el enlace a tu panel.</p></div></li>
        </ol>
        <p className="so-nc"><b>Lo que el bot nunca hace:</b> expulsar ni banear, borrar los mensajes de tu gente ni mandarle privados. Lo sacas cuando quieras.</p>
      </div></section>

      <section className="so-zb" aria-labelledby="sosb1"><div className="an">
        <div className="so-ca"><h2 className="gr" id="sosb1">Qué hace el bot</h2><p>Depende de la plantilla que elijas en /setup. La cambias cuando quieras con /settings o en tu panel.</p></div>
        <div className="so-mz" role="table" aria-label="Lo que hace el bot con cada plantilla">
          <div className="so-mf so-mh" role="row"><span role="columnheader">Qué hace</span>{PLANTILLAS.map((n) => <span role="columnheader" key={n}>{n}</span>)}</div>
          {QUE_HACE.map(([q, xs]) => (
            <div className="so-mf" role="row" key={q}><span role="cell">{q}</span>
              {xs.map((x, i) => <span role="cell" key={i} className={x ? 'si' : 'no'}><span className="ocu">{PLANTILLAS[i]}: </span>{x ? 'Sí' : 'No'}</span>)}</div>
          ))}
        </div>
      </div></section>

      <section className="so-zq" aria-labelledby="sosq1"><div className="an">
        <h2 className="gr" id="sosq1">Quién ya está</h2>
        <ul className="so-zl">
          {svs.map((s) => (
            <li key={s.sv}><button type="button" onClick={() => ir('sv/' + encodeURIComponent(siglaDe(s.sv)))} aria-label={(limpio(s.nombre || '') || siglaDe(s.sv)) + ', Tier ' + s.tier}>
              <Escudo sv={s.sv} t={64} className="so-lo" /><b className="gr">{siglaDe(s.sv)}</b></button></li>
          ))}
        </ul>
        <div className="so-bb"><Boton tono="m" href={BOT_LINK}>Agregar el bot</Boton><button type="button" className="lk" onClick={() => ir('socios')}>Ver los servidores</button></div>
      </div></section>
    </div>
  );
}
