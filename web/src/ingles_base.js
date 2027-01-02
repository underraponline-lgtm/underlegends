// 🇬🇧 LO QUE COMPARTEN LA PÁGINA EN INGLÉS (`ingles.js`) Y LA HERRAMIENTA QUE JUNTA SUS TEXTOS (herramientas/textos_ingles.py,
// que lee ESTE archivo y lo corre en la página): cómo se vuelve un texto de la página una CLAVE del diccionario
// (`ingles.json`) y cómo se rellena su traducción. Tiene que ser el mismo en los dos lados: una clave armada distinto no se
// encuentra nunca, y la página queda en castellano sin ningún error.
//
// 🔑 LOS NÚMEROS Y LOS NOMBRES SON HUECOS. «La Temporada de Valen» y «Erian · 837K pts» son textos de la página con un dato
// adentro: con el dato puesto, cada persona sería otra clave. La clave lleva `{n}` donde hay un número y `{p}` donde hay
// un nombre de la Liga (los del lobby: raperos, servidores, crews, eventos), y la traducción los lleva igual:
// «La Temporada de {p}» → «{p}'s Season». Al rellenar, cada hueco recibe el suyo en orden (los `{n}` por un lado y los
// `{p}` por otro, así la traducción puede ordenarlos distinto entre tipos).
// ⚠️ Esto es sólo para la vista en inglés (`/en`, Dlx 18/11/2026: un empleador quiere ver la página). Nada de la página en
// castellano pasa por acá.

//: palabras de la página que también son el nombre de alguien: no se vuelven hueco (si no, «Final» o «Mar» dejarían de traducirse)
const NO_NOMBRE = new Set(['Sol', 'Mar', 'Mes', 'Más', 'Todo', 'Todos', 'Rey', 'Liga', 'Global', 'Temporada', 'Ranking', 'Eventos',
  'Tienda', 'Pase', 'Socios', 'Crews', 'Guía', 'Ligas', 'Final', 'Campeón', 'Elegido', 'Inicio', 'Perfil', 'Lunes', 'Martes',
  'Jueves', 'Viernes', 'Sábado', 'Domingo', 'Nuevo', 'Nueva', 'Hoy', 'Ayer', 'Oro', 'Plata', 'Bronce', 'Leyenda', 'Maestro',
  'Diamante', 'Platino', 'Jade', 'Hierro', 'Rubí', 'Zafiro', 'Mítico', 'Gratis', 'Premium', 'Cartas', 'Tarjetas']);

/** Los nombres de la Liga que hay en el lobby: cada uno se vuelve un hueco `{p}` */
export function nombresDe(L) {
  const s = new Set();
  const add = (x) => {
    x = String(x == null ? '' : x).trim();
    if (x.length >= 3 && x.length <= 60 && !NO_NOMBRE.has(x) && /\p{L}/u.test(x)) s.add(x);
  };
  if (!L) return [];
  for (const f of L.tabla || []) add(f && f.n);
  for (const a of L.avs || []) add(a && a[0]);
  for (const v of L.svs || []) { if (v) { add(v.nombre); add(v.sigla); add(v.sv); } }
  for (const c of L.crews || []) add(c && c.crew);
  for (const x of Object.values(L.llaves || {})) add(x && x.nombre);
  for (const c of L.calendario || []) add(c && c.n);
  for (const x of [].concat(L.pasados || [], L.proximos || [])) add(x && x.nombre);
  for (const r of L.records || []) add(r && r.n);
  for (const x of Object.keys(PAISES)) add(x);
  return [...s];
}

// el «mirar atrás» que entiende este navegador, o '' si no. En pedazos a propósito: escrito entero, el minificador lo
// deja como un literal y web/montar.py frena el build
const MIRA = ['(?<', '!'].join('');
const MIRA_ATRAS = (() => { try { new RegExp(MIRA + 'a)b', 'u'); return MIRA + '[\\p{L}\\p{N}])'; } catch (e) { return ''; } })();
const NUM = '\\d+(?:[.,:]\\d+)*';
/** Una sola expresión para los nombres y los números, así los huecos salen en el orden del texto */
export function rxHuecos(nombres) {
  const esc = [...(nombres || [])].sort((a, b) => b.length - a.length).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  // sin nombres, un grupo que nunca encaja: los números siguen siendo huecos
  if (!esc.length) return new RegExp('((?!))|(' + NUM + ')', 'gu');
  const nom = '(?:' + esc.join('|') + ')(?![\\p{L}\\p{N}])';
  // 🍎 «MIRAR ATRÁS», SÓLO DONDE SE ENTIENDE (23/11/2026): Safari anterior al 16.4 (iOS 15) no lo lee y `new RegExp`
  // tiraba un error al armar las de /en. Ahí va una sin él: el carácter de adelante se come y `normalizar()` lo
  // devuelve (`rx.pre`). Donde se entiende, la misma de siempre
  if (MIRA_ATRAS) return new RegExp('(' + MIRA_ATRAS + nom + ')|(' + NUM + ')', 'gu');
  const rx = new RegExp('(?:(^|[^\\p{L}\\p{N}])(' + nom + '))|(' + NUM + ')', 'gu');
  rx.pre = true;
  return rx;
}

/** `{k, h}`: la clave del texto (`{p}` y `{n}` en lugar de nombres y números) y lo que había en cada hueco */
export function normalizar(t, rx) {
  const h = { n: [], p: [] };
  const r = rx || rxHuecos([]);
  const k = String(t).replace(r, r.pre
    ? (m, pre, nom, num) => {
      if (nom) { h.p.push(nom); return pre + '{p}'; }
      if (num) { h.n.push(m); return '{n}'; }
      return m;
    }
    : (m, nom, num) => {
      if (nom) { h.p.push(m); return '{p}'; }
      if (num) { h.n.push(m); return '{n}'; }
      return m;
    });
  return { k, h };
}

// 📅 LAS FECHAS TAMBIÉN SON HUECOS (30/12/2026, con la página nueva). «Termina el domingo 3 de enero» sería una clave por cada día del año: la clave
// es «Termina el {f}», y `{f}` llega ya escrita en inglés («Sunday, January 3»). Un día suelto es `{d}` («el viernes» → «el {d}»). Primero se
// busca la clave con la fecha puesta, como siempre: las que ya estaban en el diccionario siguen valiendo
const DIAS = { lunes: 'Monday', martes: 'Tuesday', miércoles: 'Wednesday', jueves: 'Thursday', viernes: 'Friday', sábado: 'Saturday', domingo: 'Sunday' };
const MESES = { enero: 'January', febrero: 'February', marzo: 'March', abril: 'April', mayo: 'May', junio: 'June', julio: 'July', agosto: 'August',
  septiembre: 'September', octubre: 'October', noviembre: 'November', diciembre: 'December' };
const CORTOS = { ene: 'Jan', feb: 'Feb', mar: 'Mar', abr: 'Apr', may: 'May', jun: 'Jun', jul: 'Jul', ago: 'Aug', sep: 'Sep', sept: 'Sep', oct: 'Oct', nov: 'Nov', dic: 'Dec' };
const DCORTOS = { lun: 'Mon', mar: 'Tue', mié: 'Wed', jue: 'Thu', vie: 'Fri', sáb: 'Sat', dom: 'Sun' };
const une = (o) => Object.keys(o).sort((a, b) => b.length - a.length).join('|');
const FIN = '(?![\\p{L}\\p{N}])', ANTES = '(^|[^\\p{L}\\p{N}])';
const RX_LARGA = new RegExp(ANTES + '(?:(' + une(DIAS) + '),? )?(\\d{1,2}) de (' + une(MESES) + ')(?: (?:de|del) (\\d{4}))?' + FIN, 'giu');
const RX_CORTA = new RegExp(ANTES + '(?:(' + une(DCORTOS) + ')\\.?,? )?(\\d{1,2}) (?:de )?(' + une(CORTOS) + ')' + FIN, 'giu');
const RX_DIA = new RegExp(ANTES + '(' + une(DIAS) + ')' + FIN, 'giu');
// «Sáb 2, 9 PM»: el día corto con su número y sin el mes. Con la mayúscula: «mar 5» suelto podría ser otra cosa
const RX_DIA_CORTO = /(^|[^\p{L}\p{N}])(Lun|Mar|Mié|Jue|Vie|Sáb|Dom)(?= \d{1,2}(?!\d|[.,:]\d))/gu;
// «mañana 5 PM», entero: va donde iría una fecha
const CERCA = { hoy: 'today', mañana: 'tomorrow', ayer: 'yesterday' };
const RX_CERCA = new RegExp(ANTES + '(hoy|mañana|ayer)(,? \\d{1,2}(?::\\d\\d)? [AP]M)' + FIN, 'giu');
// y «sábado 2/1 · 5 PM», como la escribe liga.dia(): en inglés «2/1» sería el 1 de febrero, así que va con el mes escrito
const RX_BARRA = new RegExp(ANTES + '(' + une(DIAS) + ') (\\d{1,2})/(\\d{1,2})(?=(?: ·|,) \\d{1,2}(?::\\d\\d)? [AP]M)', 'giu');
/** `{t, f, d}`: el texto con sus fechas en `{f}` y sus días sueltos en `{d}`, y cada uno en inglés. `null` si no tiene ninguna */
export function conFechas(crudo) {
  const f = [], d = [];
  const grita = (m, x) => (m === m.toUpperCase() && m !== m.toLowerCase() ? x.toUpperCase() : x);
  let t = String(crudo).replace(RX_LARGA, (m, a, dia, n, mes, anio) => {
    f.push(grita(m, (dia ? DIAS[dia.toLowerCase()] + ', ' : '') + MESES[mes.toLowerCase()] + ' ' + n + (anio ? ', ' + anio : '')));
    return a + '{f}';
  });
  // las cortas, sólo si no había largas: así el orden de los huecos es el del texto
  if (!f.length) t = t.replace(RX_CORTA, (m, a, dia, n, mes) => { f.push(grita(m, (dia ? DCORTOS[dia.toLowerCase()] + ', ' : '') + CORTOS[mes.toLowerCase()] + ' ' + n)); return a + '{f}'; });
  if (!f.length) {
    t = t.replace(RX_BARRA, (m, a, dia, n, mes) => { f.push(grita(m, DIAS[dia.toLowerCase()].slice(0, 3) + ', ' + (MESES_EN[mes - 1] || mes) + ' ' + n)); return a + '{f}'; });
    t = t.replace(RX_CERCA, (m, a, q, h) => {
      const x = CERCA[q.toLowerCase()];
      f.push(q === q.toUpperCase() ? x.toUpperCase() + h : (q[0] === q[0].toUpperCase() ? x[0].toUpperCase() + x.slice(1) : x) + h);
      return a + '{f}';
    });
  }
  t = t.replace(RX_DIA, (m, a, dia) => { d.push(grita(m, DIAS[dia.toLowerCase()])); return a + '{d}'; });
  if (!d.length) t = t.replace(RX_DIA_CORTO, (m, a, dia) => { d.push(DCORTOS[dia.toLowerCase()]); return a + '{d}'; });
  return f.length || d.length ? { t, f, d } : null;
}

//: los países, como nombres: «para pasar a España» es la clave «para pasar a {p}», y el hueco se rellena con el nombre en inglés
export const PAISES = { Argentina: '', Chile: '', Colombia: '', Venezuela: '', Ecuador: '', Bolivia: '', Paraguay: '', Uruguay: '', Guatemala: '', Honduras: '',
  Nicaragua: '', 'El Salvador': '', 'Costa Rica': '', Cuba: '', 'Puerto Rico': '', España: 'Spain', México: 'Mexico', Perú: 'Peru', Panamá: 'Panama', Brasil: 'Brazil',
  'Estados Unidos': 'United States', 'Rep. Dominicana': 'Dominican Rep.', 'República Dominicana': 'Dominican Republic' };
const LETRAS = /\p{L}/u;
const MESES_EN = Object.values(MESES).map((m) => m.slice(0, 3));

// 🏷️ LAS FRASES CON EL NOMBRE DE UN EVENTO (o de alguien que no está en el lobby): ese nombre no es un hueco, porque nadie lo sabe de antemano.
// Son pocas formas y siempre las mismas, así que van escritas. Se prueban al final, y `X` tiene que empezar como un nombre: con mayúscula,
// número o comillas («en lo que falta» no es un evento)
const X = '([\\p{Lu}\\d«¿¡#].{0,80}?)';
const PUESTOS = { Campeón: 'Champion', Subcampeón: 'Runner-up', Tercero: 'Third', Cuarto: 'Fourth', Semifinal: 'Semifinal', Cuartos: 'Quarterfinals', Octavos: 'Round of 16',
  Dieciseisavos: 'Round of 32' };
const P = '(' + Object.keys(PUESTOS).join('|') + ')';
//: el puesto escrito después de una coma («Valhalla, campeón»), y la ronda delante de un evento («Cuartos, Copa Underap»)
const LLEGO = { campeón: 'champion', subcampeón: 'runner-up', finalista: 'finalist', tercero: 'third', cuarto: 'fourth', semifinal: 'semifinal', cuartos: 'quarterfinals', octavos: 'round of 16', dieciseisavos: 'round of 32' };
const L = '(' + Object.keys(LLEGO).join('|') + ')';
const FECHA_EN = '((?:[A-Z][a-z]+, )?[A-Z][a-z]+ \\d+)';
const ME = '(' + Object.keys(MESES).join('|') + ')';
//: «Dos vienen detrás con 3» y «Aurum viene tercero con 3», lo que dice la tabla de una liga
const CUANTOS = { Dos: 'Two', Tres: 'Three', Cuatro: 'Four', Cinco: 'Five', Seis: 'Six' };
const detras = (t) => t.replace(/^(Dos|Tres|Cuatro|Cinco|Seis) vienen detrás con (\S+)$/, (m, a, b) => CUANTOS[a] + ' are right behind with ' + numeroIngles(b)).replace(/^(.+) viene tercero con (\S+)$/, (m, a, b) => a + ' is third with ' + numeroIngles(b));
const REGLAS = [
  [P + ' en ' + X, (m) => PUESTOS[m[1]] + ' at ' + m[2]],
  [X + ': ' + P, (m) => m[1] + ': ' + PUESTOS[m[2]]],
  ['en ' + X + ', ' + FECHA_EN, (m) => 'at ' + m[1] + ', ' + m[2]],
  [FECHA_EN + ', en ' + X, (m) => m[1] + ', at ' + m[2]],
  ['Era ' + X + '\\. En ' + X, (m) => 'They were ' + m[1] + '. At ' + m[2]],
  ['El (\\d+) de la Temporada, en ' + X, (m) => 'Number ' + m[1] + ' in the Season, at ' + m[2]],
  ['Gané ' + X, (m) => { const [e, ...g] = m[1].split(/ con (?=[\p{Lu}\d])/u); return 'I won ' + e + (g.length ? ' with ' + cola(g.join(' con ')) : ''); }],
  ['Cacé a ' + X + ' y (?:cobramos|cobré) (\\S+)', (m) => 'I took down ' + cola(m[1]) + (m[0].includes('cobramos') ? ' and we collected ' : ' and collected ') + numeroIngles(m[2])],
  ['Hice mi primer podio en ' + X, (m) => 'I got my first podium at ' + m[1]],
  ['Ganaron ' + X, (m) => cola(m[1]) + ' won'],
  ['Ganó ' + X, (m) => m[1] + ' won'],
  [X + ', ganó ' + X, (m) => m[1] + ', won by ' + cola(m[2])],
  [X + ' ganó ' + X, (m) => m[1] + ' won ' + m[2]],
  [X + ' ganaron ' + X, (m) => cola(m[1]) + ' won ' + m[2]],
  [X + ' se llevó ' + X, (m) => m[1] + ' took ' + m[2]],
  [X + ', jornada (\\d+)(\\.?)', (m) => m[1] + ', round ' + m[2] + m[3]],
  [X + ', (\\d+) raperos', (m, tr) => tr(m[1]) + ', ' + m[2] + ' rappers'],
  [X + ', ((?:today|tomorrow|yesterday|[A-Z][a-z][a-z], [A-Z][a-z][a-z] \\d+[ ,]).*[AP]M)', (m) => m[1] + ', ' + m[2]],
  ['raperos en ' + X, (m) => 'rappers at ' + m[1]],
  [X + ' es el campeón', (m) => m[1] + ' is the champion'],
  [X + ' le saca (\\S+) a ' + X, (m) => m[1] + ' leads ' + m[3] + ' by ' + numeroIngles(m[2])],
  ['Va primero ' + X, (m) => m[1] + ' is in first place'],
  ['Le ganas a ' + X, (m) => 'You beat ' + m[1]],
  [X + ' va igual que tú\\.', (m) => m[1] + ' is tied with you.'],
  [X + ' va justo arriba', (m) => m[1] + ' is right above'],
  [X + ' empieza en (\\d+) minutos', (m) => m[1] + ' starts in ' + m[2] + ' minutes'],
  ['Avísame cuando organice ' + X, (m) => 'Notify me when ' + m[1] + ' hosts'],
  ['(?:El )?[Pp]erfil de ' + X, (m) => m[1] + '’s profile'],
  ['Historias de ' + X, (m) => m[1] + '’s stories'],
  ['Ver las historias de ' + X, (m) => 'See ' + m[1] + '’s stories'],
  ['Ver entero: ' + X, (m) => 'Watch in full: ' + m[1]],
  ['Anotarme: ' + X, (m) => 'Sign me up: ' + m[1]],
  [X + ', ver el evento', (m) => cola(m[1]) + ', see the event'],
  // 🧑 las que llevan el nombre de alguien que no está en la tabla (31/12/2026, Dlx: «en el idioma de inglés, no todo está realmente en inglés»)
  [X + ', ' + L, (m) => m[1] + ', ' + LLEGO[m[2]]],
  ['Un evento: ' + X + ', ' + L + '\\.', (m) => 'One event: ' + m[1] + ', ' + LLEGO[m[2]] + '.'],
  ['(Cuartos|Octavos|Dieciseisavos), ' + X, (m) => PUESTOS[m[1]] + ', ' + m[2]],
  // (cada palabra con mayúscula: «Ganaste tu batalla contra Konan» no es un cruce)
  ['([\\p{Lu}\\d][^ ]*(?: [\\p{Lu}\\d][^ ]*){0,2}) contra ' + X, (m) => m[1] + ' vs ' + m[2]],
  ['contra ' + X, (m) => 'vs ' + m[1]],
  ['(\\d\\S*) videos', (m) => numeroIngles(m[1]) + ' videos'],
  ['((?:[A-Z]{2,6}, )*[A-Z]{2,6}) y ([A-Z]{2,6})', (m) => m[1] + ' and ' + m[2]],
  ['Hoy a las (\\d+:\\d\\d [AP]M) hay evento en ' + X + ' y se entra gratis\\. Vente conmigo:', (m) => 'There’s an event today at ' + m[1] + ' at ' + m[2] + ' and it’s free. Come with me:'],
  ['Historia de ' + X, (m) => m[1] + '’s story'],
  ['Me uní a ' + X, (m) => 'I joined ' + m[1]],
  ['Cazaste a ' + X, (m) => 'You took down ' + cola(m[1])],
  ['([Cc])azó a ' + X + ' y (cobra|cobró) (\\S+)', (m) => (m[1] === 'C' ? 'Took down ' : 'took down ') + cola(m[2]) + (m[3] === 'cobra' ? ' and collects ' : ' and collected ') + numeroIngles(m[4])],
  ['([Cc])azó a ' + X, (m) => (m[1] === 'C' ? 'Took down ' : 'took down ') + cola(m[2])],
  ['Vas igual que ' + X, (m) => 'You’re tied with ' + m[1]],
  ['Felicitar a ' + X, (m) => 'Congratulate ' + cola(m[1])],
  ['Felicitaste a ' + X, (m) => 'You congratulated ' + cola(m[1])],
  ['Ir al perfil de ' + X, (m) => 'Go to ' + m[1] + '’s profile'],
  ['Los emblemas de ' + X, (m) => m[1] + '’s emblems'],
  ['Emblemas: ' + X, (m, tr) => 'Emblems: ' + m[1].split(', ').map(tr).join(', ')],
  ['Ver de cerca: Título «(.+)»', (m, tr) => 'See up close: Title “' + tr(m[1]) + '”'],
  ['Ver de cerca: ' + X, (m, tr) => 'See up close: ' + tr(m[1])],
  ['Mirar y escuchar aquí: ' + X, (m) => 'Watch and listen here: ' + m[1]],
  ['Anotarte en ' + X, (m) => 'Sign up for ' + m[1]],
  ['Entrar a ' + X, (m) => 'Join ' + m[1]],
  ['Seguir a ' + X, (m) => 'Follow ' + m[1]],
  ['Otra de ' + X, (m) => 'Another one from ' + m[1]],
  ['Cortos: ' + X, (m) => 'Shorts: ' + m[1]],
  ['Corto, ' + X, (m) => 'Short, ' + m[1]],
  ['Ver el minutazo de ' + X, (m) => 'Watch ' + m[1] + '’s minutazo'],
  ['Segundo ' + X + ', tercero ' + X + '\\.', (m) => 'Second ' + m[1] + ', third ' + m[2] + '.'],
  ['(\\S*\\d), primero en ' + X, (m) => numeroIngles(m[1]) + ', first in ' + m[2]],
  [X + ', (\\S*\\d) vistas', (m) => m[1] + ', ' + numeroIngles(m[2]) + ' views'],
  [X + ' tomó la punta de ' + X, (m) => m[1] + ' took the lead in ' + m[2]],
  ['Gané un evento de ' + X + ' con ' + X, (m) => 'I won a ' + m[1] + ' event with ' + m[2]],
  [X + ' llegó al (\\d+) del Pase', (m) => m[1] + ' reached level ' + m[2] + ' of the Pass'],
  [X + ' pasa a rango (SSS|SS|S|A|B|C|D|E)', (m) => m[1] + ' moves up to rank ' + m[2]],
  ['Con una victoria pasas a ' + X, (m) => 'With one win you pass ' + m[1]],
  ['para pasar a ' + X, (m) => 'to pass ' + m[1]],
  ['Gánale a ' + X, (m) => 'Beat ' + m[1]],
  ['Le gana a ' + X, (m) => 'Beats ' + m[1]],
  ['Te ganó en ' + X + ', el ' + FECHA_EN + '\\.', (m) => 'They beat you at ' + m[1] + ', on ' + m[2] + '.'],
  ['Sale con tu nombre: ' + X, (m) => 'It goes out with your name: ' + m[1]],
  ['Vas (\\d+)\\.º en la Temporada\\. Te faltan (\\S+) puntos para alcanzar a ' + X + '\\.', (m) => 'You’re number ' + m[1] + ' in the Season. You need ' + numeroIngles(m[2]) + ' points to catch ' + m[3] + '.'],
  ['Ahí suelen organizar ' + X + '\\.', (m) => 'Usual hosts there: ' + cola(m[1]) + '.'],
  ['Sale al cruzarse tres veces\\. Con ' + X + ' van dos', (m) => 'It comes out after you meet three times. With ' + cola(m[1]) + ' it’s been two'],
  ['A cualquier hora\\. Su último evento fue hace (\\d+) días\\.', (m) => 'At any time. Their last event was ' + m[1] + ' days ago.'],
  ['Estás en la división ' + X + ', con (\\S+) de ELO\\. Ellos son los más parecidos a ti\\. Toca una cara\\.', (m, tr) => 'You’re in the ' + tr(m[1]) + ' division, with ' + numeroIngles(m[2]) + ' ELO. These are the closest to you. Tap a face.'],
  ['(Hierro|Bronce|Plata|Oro|Diamante|Mítico|Legendario|Maestro)( [IVX]+)?, en ' + X, (m, tr) => tr(m[1]) + (m[2] || '') + ', at ' + m[3]],
  // un día del calendario, dicho entero: «sábado 5 de diciembre, hoy, 2 eventos, Copa Soolar, rapeaste tú»
  [FECHA_EN + '(, hoy)?, (\\d+) eventos?, (.+?)(, rapeaste tú)?', (m) => m[1] + (m[2] ? ', today' : '') + ', ' + m[3] + (m[3] === '1' ? ' event, ' : ' events, ') + m[4] + (m[5] ? ', you rapped' : '')],
  // 📋 las que encontró la revisión del 02/01/2027, con la página en inglés: la mitad de la frase quedaba en castellano
  [FECHA_EN + '(, hoy)?, sin eventos', (m) => m[1] + (m[2] ? ', today' : '') + ', no events'],
  [FECHA_EN + ', (.{2,60}?)\\. ' + P + '(?:, con nota (\\S+?))?(?: y (\\S+) puntos)?\\.', (m) => m[1] + ', ' + m[2] + '. ' + PUESTOS[m[3]] + (m[4] ? ', with a rating of ' + numeroIngles(m[4]) : '') + (m[5] ? ' and ' + numeroIngles(m[5]) + ' points' : '') + '.'],
  [FECHA_EN + ', ' + X, (m) => m[1] + ', ' + m[2]],
  ['Los (lunes|martes|miércoles|jueves|viernes|sábados|domingos) suele haber a las? (\\d+(?::\\d\\d)?) ([AP]M)\\.', (m) => 'On ' + (DIAS[m[1]] || DIAS[m[1].slice(0, -1)]) + 's there’s usually one at ' + m[2] + ' ' + m[3] + '.'],
  [X + ' ya tiene su tarjeta de (Temporada|Servidor|País|Competitivo)', (m, tr) => m[1] + ' now has a ' + tr(m[2]) + ' card'],
  ['Compites en ' + X + ', ya te cruzaste con (\\d+)', (m) => 'You compete in ' + m[1] + ', and you’ve already faced ' + m[2]],
  ['(.{3,90}?)\\. (?:Falta el resultado de una batalla|Faltan los resultados de (\\d+) batallas), así que puede cambiar\\.', (m) => cola(detras(m[1])) + '. ' + (m[2] ? m[2] + ' battles’ results are' : 'One battle’s result is') + ' missing, so this can change.'],
  ['((?:Dos|Tres|Cuatro|Cinco|Seis) vienen detrás con \\S+|' + X + ' viene tercero con \\S+)\\.', (m) => detras(m[1]) + '.'],
  ['Tu presa es ' + X, (m) => 'Your target is ' + m[1]],
  ['Ya cazaste a ' + X, (m) => 'You already took down ' + m[1]],
  [X + ' te está cazando', (m) => m[1] + ' is hunting you'],
  ['En ' + X + ' también hay (\\d+) plazas? donde puedes ir a rapear\\.', (m) => 'There ' + (m[2] === '1' ? 'is' : 'are') + ' also ' + m[2] + (m[2] === '1' ? ' plaza' : ' plazas') + ' in ' + m[1] + ' where you can go rap.'],
  // los MES AWARDS: el mes va escrito en la frase
  ['Vota a los mejores de ' + ME, (m) => 'Vote for the best of ' + MESES[m[1]]],
  ['Ya salieron los nominados de ' + ME, (m) => 'The ' + MESES[m[1]] + ' nominees are out'],
  ['Los nominados de ' + ME, (m) => 'The ' + MESES[m[1]] + ' nominees'],
  ['Votar los de ' + ME, (m) => 'Vote for ' + MESES[m[1]]],
  // 🛍️ las piezas de la Tienda: su nombre sale del diccionario (31/12/2026)
  [X + ' ya es tuya', (m, tr) => tr(m[1]) + ' is yours now'],
  [X + ', es tuya', (m, tr) => tr(m[1]) + ', yours'],
  [X + ', (\\d+) por ciento menos, (\\S+) puntos', (m, tr) => tr(m[1]) + ', ' + m[2] + ' percent off, ' + numeroIngles(m[3]) + ' points'],
  [X + ', (\\S+) puntos', (m, tr) => tr(m[1]) + ', ' + numeroIngles(m[2]) + ' points'],
];
/** «Konan, Valen y 3 más» → «Konan, Valen and 3 more» */
function cola(t) {
  return t.replace(/ con (?=[\p{Lu}\d])/u, ' with ').replace(/ y (\d+) más$/, ' and $1 more').replace(/ y (?=[^ ]+(?: [^ ]+){0,3}$)/, ' and ');
}
let hechas = null;
function conReglas(t, dic) {
  if (t.length > 170) return null;
  // «Rapero de octubre»: la categoría sale del diccionario
  const mes = /^(\p{Lu}.{1,30}) de (enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)$/u.exec(t);
  const que = mes && (dic[mes[1]] || (/^(DJ|Host|Crew|Promo|Showman|Staff)$/.test(mes[1]) ? mes[1] : ''));
  if (que) return que + ' of ' + MESES[mes[2]];
  hechas = hechas || REGLAS.map(([r, f]) => [new RegExp('^' + r + '$', 'u'), f]);
  // el pedazo que es un nombre de los nuestros («Lluvia», «País · Chile»), en inglés si está; si no, como vino
  const tr = (x) => dic[x] || x.split(' · ').map((y) => dic[y] || PAISES[y] || y).join(' · ');
  for (const [r, f] of hechas) { const m = r.exec(t); if (m) return f(m, tr); }
  return null;
}

/**
 * La traducción de un texto (sin espacios en los bordes), o `null`. Prueba la clave de siempre y después la que lleva las fechas como
 * huecos. 🧑 Un nombre de la Liga puede ser también una palabra de la frase («Tier», «DRA»): si la clave con todos los huecos no está, se
 * prueba con cada nombre puesto de nuevo (hasta cuatro nombres, dieciséis búsquedas)
 */
export function buscar(dic, t, rx) {
  const una = (texto, extra) => {
    const { k, h } = normalizar(texto, rx);
    // sólo fechas, números y nombres: no hace falta que esté en el diccionario
    if (extra && !LETRAS.test(k.replace(/\{[npfd]\}/g, '').replace(/\b[AP]M\b/g, ''))) return rellenar(k, { ...h, ...extra });
    const m = Math.min(h.p.length, 4);
    for (let b = 0; b < 1 << m; b++) {
      let i = -1;
      const quedan = [];
      const kk = b ? k.replace(/\{p\}/g, () => { i++; if (i < m && b & (1 << i)) return h.p[i]; quedan.push(h.p[i]); return '{p}'; }) : k;
      if (dic[kk] != null) return rellenar(dic[kk], { ...h, p: (b ? quedan : h.p).map((x) => PAISES[x] || x), ...extra });
    }
    return null;
  };
  const v = una(t);
  if (v != null) return v;
  const c = conFechas(t);
  const w = c ? una(c.t, { f: c.f, d: c.d }) : null;
  if (w != null) return w;
  if (!c) return conReglas(t, dic);
  const f = [...c.f], d = [...c.d];
  return conReglas(c.t.replace(/\{([fd])\}/g, (m, q) => (q === 'f' ? f : d).shift()), dic);
}

/** Un número como se escribe en inglés: 21.000 → 21,000 y 6,7 → 6.7 (las horas y las fechas, como vienen) */
export function numeroIngles(x) {
  if (/^\d{1,3}(\.\d{3})+$/.test(x)) return x.replace(/\./g, ',');
  if (/^\d+,\d+$/.test(x)) return x.replace(',', '.');
  return x;
}

/** La traducción con sus huecos rellenos, en orden por tipo. `null` si no tiene los mismos huecos que la clave */
export function rellenar(v, h) {
  const n = [...h.n], p = [...h.p], f = [...(h.f || [])], d = [...(h.d || [])];
  const cuenta = (re) => (v.match(re) || []).length;
  if (cuenta(/\{n\}/g) !== n.length || cuenta(/\{p\}/g) !== p.length || cuenta(/\{f\}/g) !== f.length || cuenta(/\{d\}/g) !== d.length) return null;
  return v.replace(/\{([npfd])\}/g, (m, t) => (t === 'n' ? numeroIngles(n.shift()) : t === 'p' ? p.shift() : t === 'f' ? f.shift() : d.shift()))
    // «1th», «22th»: el puesto se escribe según su número
    .replace(/(\d+)th\b/g, (m, x) => x + (/1[123]$/.test(x) ? 'th' : ['th', 'st', 'nd', 'rd'][+x.slice(-1)] || 'th'))
    // «Monday 4/1» sería el 1 de abril: el mes, con su nombre
    .replace(/\b((?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day,?|week of) (\d{1,2})\/(\d{1,2})\b/gi, (m, q, x, mes) => (MESES_EN[mes - 1] ? q + (/day$/i.test(q) ? ', ' : ' ') + MESES_EN[mes - 1] + ' ' + x : m));
}
