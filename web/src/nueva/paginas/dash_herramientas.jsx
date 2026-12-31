// 🧰 «HERRAMIENTAS», EN SISTEMA (31/12/2026, Dlx: «que el dashboard tengamos acceso a todo eso y a cada herramienta que usamos»). Dos listas: los
// sitios que usamos, con para qué sirve cada uno, y los programas que corren solos en GitHub, con cuándo corrieron por última vez y si anduvieron.
//
// Lo de los programas se lee de GitHub, que es público, sólo al abrir esta parte. Un programa nuevo aparece solo, con su nombre de archivo, aunque
// nadie lo haya anotado en `CORREN`. ⚠️ Acá no va ninguna clave: son links, y cada sitio pide su propia entrada.
import { useEffect, useState } from 'react';
import { hace } from '../../dashboard.jsx';
import { Caja, Cargando, Tab, cls } from './dash_nucleo.jsx';
import { Nada } from './dash_numeros_piezas.jsx';

const GH = 'https://github.com/underraponline-lgtm/underlegends', API = 'https://api.github.com/repos/underraponline-lgtm/underlegends';
const SITIOS = [
  ['Lo que sostiene la página', [
    ['El mapa en vivo', 'Cada pieza de la Liga y si anda', '/mapa'],
    ['GitHub', 'El código y todo lo que corre solo', GH],
    ['Cloudflare', 'Donde viven la página, el bot y las imágenes', 'https://dash.cloudflare.com'],
    ['Railway', 'La computadora que graba, la radio y las salas de voz', 'https://railway.com/dashboard'],
    ['El bot en Discord', 'Su nombre, su foto y sus permisos', 'https://discord.com/developers/applications'],
    ['Google Cloud', 'Lo que deja subir videos a YouTube', 'https://console.cloud.google.com'],
    ['Groq', 'La IA que escribe títulos y ayuda a ULAYA', 'https://console.groq.com']]],
  ['Las redes y la radio', [
    ['Los números de todas', 'Aquí mismo, en Redes', 'dash:redes'],
    ['YouTube Studio', 'Videos, shorts y miniaturas', 'https://studio.youtube.com'],
    ['Meta Business Suite', 'Instagram y Facebook', 'https://business.facebook.com/latest/home'],
    ['TikTok Studio', 'Los videos de TikTok', 'https://www.tiktok.com/tiktokstudio'],
    ['Buffer', 'Lo que sale solo en TikTok, Facebook y X', 'https://publish.buffer.com'],
    ['Los links de las redes', 'La página que se abre desde el perfil', '/links'],
    ['La radio', 'Qué suena, quién la manda y en qué canal', 'dash:amano/radio']]],
  ['Diseño y datos', [
    ['Figma', 'Dibujos e imágenes', 'https://www.figma.com/files'],
    ['Canva', 'Piezas para las redes', 'https://www.canva.com'],
    ['21st.dev', 'De donde salen ideas para las pantallas', 'https://21st.dev'],
    ['La lista de raperos', 'La lista de todos, fila por fila', GH + '/blob/main/datos/t1_lista.json'],
    ['Las novedades', 'Todo lo que se decidió y se cambió', GH + '/blob/main/NOVEDADES.md'],
    ['La hoja vieja', 'Quedó quieta el 12 de noviembre, sólo para mirar', 'https://docs.google.com/spreadsheets/d/1sDo89FTvnI6FOtz6KSK0jAtDBtJHsB7N54wNLLae62U']]],
];
//: archivo -> [grupo, nombre, qué hace, cuándo]
const CORREN = {
  'ciclo.yml': ['liga', 'La revisión de llaves', 'Lee las llaves, suma puntos y rehace tarjetas', 'Cada media hora, menos de 3 a 11 de la mañana'],
  'reloj.yml': ['liga', 'Las pruebas del mes que viene', 'Corre todo con la fecha adelantada, para arreglar a tiempo lo que se rompería', 'El día 27'],
  'global.yml': ['liga', 'El Ranking Global', 'Lee los eventos de las plazas del mundo', 'Todos los días'],
  'recalcular.yml': ['liga', 'Contar un evento de nuevo', 'Vuelve a leer y a pagar los que le digas', 'A mano'],
  'carta.yml': ['liga', 'Rehacer unas tarjetas', 'Las de unas pocas personas, al momento', 'Cuando alguien cambia la suya'],
  'autoidentificar.yml': ['liga', 'Quién es quién', 'Reconoce a la gente nueva de las llaves', 'Cuando hace falta'],
  'afiche.yml': ['liga', 'Leer afiches', 'Saca el evento de un anuncio que es sólo imagen', 'Cuando sale uno'],
  'llamada.yml': ['liga', 'Quién está en la llamada', 'Minuto a minuto, mientras hay algo en vivo', 'Con cada evento'],
  'ulaya_aprende.yml': ['liga', 'ULAYA estudia', 'Aprende a votar con las batallas de la semana', 'Los lunes'],
  'rangos.yml': ['liga', 'Los rangos', 'Publica los cortes de cada letra', 'Si cambian'],
  'web.yml': ['liga', 'Publicar la página', 'Sube la página y la prueba', 'Con cada cambio'],
  'chequeos.yml': ['liga', 'Las pruebas', 'Revisan todo el código', 'Con cada cambio'],
  'auditoria.yml': ['liga', 'La auditoría', 'Busca lo que se rompió sin avisar', 'Los lunes'],
  'carga.yml': ['liga', 'Los fondos de carga', 'Rehace las pantallas de carga', 'Todos los días'],
  'kit.yml': ['liga', 'El kit del organizador', 'Hace los afiches y las llaves que piden', 'Cuando lo piden'],
  'shorts.yml': ['vid', 'Los shorts', 'Arma y sube los de cada evento grabado', 'Dos veces por hora'],
  'procesar.yml': ['vid', 'Procesar un evento', 'Separa y escucha las batallas grabadas', 'Al terminar cada evento'],
  'oir.yml': ['vid', 'Oír la llamada', 'Quién ganó y quién no fue, por lo que se dijo', 'Al terminar cada evento'],
  'youtube_evento.yml': ['vid', 'El evento completo', 'Lo sube a YouTube', 'A mano'],
  'salida.yml': ['vid', 'Un video en todas las redes', 'A la misma hora en todas', 'A la hora que se programó'],
  'lanzar.yml': ['vid', 'Lanzar a mano', 'Lo que lanzas desde Redes', 'Cuando lo pides'],
  'instagram.yml': ['vid', 'Instagram', 'Sube los reels', 'Todos los días'],
  'tiktok.yml': ['vid', 'TikTok', 'Sube uno por Buffer', 'A mano'],
  'tematico.yml': ['vid', 'El video largo', 'Minutazos, respuestas y réplicas', 'Por ahora, a mano'],
  'mensual.yml': ['vid', 'Lo mejor del mes', 'Las mejores barras del mes', 'El día 1'],
  'beats.yml': ['vid', 'Los beats', 'Reconoce qué beat sonó en cada batalla', 'Tres veces por día'],
  'ligas_banco.yml': ['vid', 'Las batallas de liga', 'Las escucha y guarda las mejores', 'Todos los días'],
  'grabador_noche.yml': ['vid', 'Mejoras del grabador', 'Las pone de madrugada, sin cortar nada', 'De madrugada'],
};
const haceD = (t) => hace(t).replace('—', 'sin dato').replace(' min', ' minutos').replace('hace 1 minutos', 'hace 1 minuto').replace(/ h$/, ' horas').replace('hace 1 horas', 'hace 1 hora').replace('hace 1 días', 'hace 1 día');
const Va = ({ u, D, t }) => (u.startsWith('dash:') ? <button type="button" className="sf-b f" onClick={() => D.va(u.slice(5))}>Abrir</button>
  : <a className="sf-b f" href={u} target="_blank" rel="noopener noreferrer" aria-label={'Abrir ' + t}>Abrir</a>);

/** La última vez que corrió cada uno: `{archivo: {t, fin, va, mal}}` */
function useCorridas() {
  const [c, setC] = useState(null);
  useEffect(() => {
    let v = true;
    fetch(API + '/actions/runs?per_page=100', { headers: { accept: 'application/vnd.github+json' } }).then((r) => (r.ok ? r.json() : null)).then((d) => {
      if (!v) return;
      if (!d || !Array.isArray(d.workflow_runs)) { setC(false); return; }
      const m = {};
      d.workflow_runs.forEach((r) => {
        const k = String(r.path || '').split('/').pop().split('@')[0], x = m[k] || (m[k] = { n: r.name, t: r.updated_at, va: r.status !== 'completed', fin: r.conclusion, veces: 0, mal: 0 });
        x.veces++;
        if (r.conclusion === 'failure' || r.conclusion === 'timed_out') x.mal++;
      });
      setC(m);
    }).catch(() => { if (v) setC(false); });
    return () => { v = false; };
  }, []);
  return c;
}
const malo = (x) => !!x && !x.va && (x.fin === 'failure' || x.fin === 'timed_out');
const dice = (c, x) => (!c ? '' : !x ? 'Hace rato que no corre' : x.va ? 'Está corriendo ahora' : malo(x) ? 'Falló ' + haceD(x.t) : 'Bien, ' + haceD(x.t));

export default function Herramientas({ D }) {
  const c = useCorridas(), [g, setG] = useState('liga');
  const otros = c ? Object.entries(c).filter(([k]) => /\.ya?ml$/.test(k) && !CORREN[k]).map(([k, x]) => [k, ['liga', String(x.n || k).replace(/\.ya?ml$/, ''), 'Uno nuevo, todavía sin explicar', '']]) : [];
  const todos = Object.entries(CORREN).concat(otros), mal = c ? todos.filter(([k]) => malo(c[k])) : [], L = todos.filter(([, x]) => (g === 'mal' ? false : x[0] === g)), V = g === 'mal' ? mal : L;
  return (
    <><div className="sf-g2 her">{SITIOS.map(([t, xs]) => <Caja key={t} t={t}><ul className="sf-fs">{xs.map(([n, x, u]) => <li key={n}><div><b>{n}</b><span>{x}</span></div><Va u={u} D={D} t={n} /></li>)}</ul></Caja>)}</div>
      <Caja t="Lo que corre solo"><p>{c === false ? 'GitHub no contestó cuándo corrió cada uno. Prueba en un rato.' : c && mal.length ? (mal.length === 1 ? 'El último intento de uno falló.' : 'El último intento de ' + mal.length + ' falló.') : c ? 'El último intento de todos anduvo.' : 'Son los programas de GitHub que mueven la Liga.'}</p>
        <Tab L={[['liga', 'La Liga'], ['vid', 'Los videos'], mal.length ? ['mal', 'Fallaron', mal.length] : null]} on={g} va={setG} et="Qué programas" />
        {c === null ? <Cargando t="Preguntándole a GitHub" /> : null}
        {V.length ? <ul className="sf-fs her-c">{V.map(([k, [, n, x, q]]) => { const r = c && c[k]; return <li key={k} className={cls(malo(r) && 'mal')}><div><b>{n}</b><span>{x}{q ? '. ' + q : ''}.</span>{c ? <span className="her-e">{dice(c, r)}</span> : null}</div>
          <a className="sf-b f" href={GH + '/actions/workflows/' + k} target="_blank" rel="noopener noreferrer" aria-label={'Ver ' + n + ' en GitHub'}>Ver</a></li>; })}</ul> : <Nada>Ninguno.</Nada>}</Caja></>
  );
}
