// 👥 LO QUE LE CONVIENE A UNA CREW Y LO QUE PUEDE CADA RANGO. Aparte de crewpanel.jsx (30/12/2026) porque lo dibujan dos
// pantallas: los Ajustes de la página de hoy y «Manejar la crew» de la nueva (`nueva/paginas/crews_manejar.jsx`).
import { num } from './liga.js';
import { crewDe } from './crews.js';

const DIA = 86400000;

/** [qué, Líder, Colíder, Veterano, Miembro]: 1 puede, 0 no, o el texto de hasta dónde. Las reglas las pone bot/crews.js. */
export const PERMISOS = [['Invitar', 1, 1, 1, 0], ['Aceptar pedidos', 1, 1, 0, 0], ['Elegir representantes', 1, 1, 0, 0],
  ['Cambiar rangos y sacar', 1, 'a Veteranos y Miembros', 0, 0], ['Nombre, logo, lema y cómo se entra', 1, 0, 0, 0],
  ['Pasar el liderazgo y cerrar', 1, 0, 0, 0]];

// ── 💡 LOS CONSEJOS PARA QUIEN MANDA (Dlx, 15/11/2026: «si la crew tiene problemas ya sea que no haya miembros, que falta
// actividad, etc., que aparezcan tips para ayudar al líder»). Salen de lo que ya se sabe de la crew —su gente, quién jugó
// y hace cuánto, lo que espera respuesta, cómo se entra, el tier— y cada uno trae lo que hay que hacer, con su botón. Se
// ven los tres más urgentes; los demás con «Ver más». Ninguno inventa un número: sin dato, no hay consejo ─────────────
export function consejosCrew(liga, c, mia, T, todas) {
  const out = [];
  const gente = c.gente || [];
  const n = gente.length;
  const max = (todas && todas.max) || 20;
  const rol = mia.rol;
  const manda = rol === 'lider' || rol === 'colider';
  // 🧑 `persona()` y no `liga.T` (18/11/2026): con la tabla sola, una crew de gente más allá del #200 le decía al Líder
  // «Nadie de la crew jugó todavía» aunque hubieran jugado ayer
  const filas = gente.map((g) => liga.persona(g[0])).filter(Boolean);
  const ult = filas.map((f) => (f.ult && f.ult[0]) || '').filter(Boolean).sort().pop() || '';
  const dias = ult ? Math.max(0, Math.floor((liga.ahora - new Date(ult + 'T16:00:00Z')) / DIA)) : null;
  const [tier, , jug, antes] = (T && T.crews && T.crews[c.id]) || [0, 0, 0, null];
  const pend = gente.filter((g) => g[3]);
  const ped = (mia.pedidos || []).length;
  const viejas = (mia.invitados || []).filter((x) => liga.ahora - x.t > 2 * DIA);
  const req = c.req || {};
  const mitad = Math.ceil(n / 2);
  if (manda && ped) out.push({ p: 100, ico: '📨', t: ped === 1 ? 'Alguien quiere entrar' : ped + ' quieren entrar', d: 'Respóndeles: el pedido vence a la semana y se van a otra crew.', b: ['Ver los pedidos', 'pedidos'] });
  if (n === 1) out.push({ p: 95, ico: '🫂', t: 'Estás solo en la crew', d: 'Las crews que crecen arrancan invitando a gente de su servidor. Abajo tienes sugeridos y tu link para compartir.', b: ['Invitar', 'invitar'] });
  else if (n < 5 && n < max) out.push({ p: 70, ico: '➕', t: 'Son ' + n + ': inviten a más', d: 'Con 5 o más que compitan, la crew sube de tier más rápido y no depende de uno solo.', b: ['Invitar', 'invitar'] });
  // 🔓 sólo el Líder (18/11/2026): cambiar cómo se entra es suyo (`puede()` de bot/crews.js), y con `manda` el Colíder
  // veía «Abrirla» y le salía «Tu rango en la crew no te deja hacer eso.»
  if (rol === 'lider' && c.entrada === 'invitacion' && n < 8) out.push({ p: 80, ico: '🔓', t: 'Sólo entran invitados', d: 'Abierta, cualquiera entra en un toque desde la página de Crews. La puedes volver a cerrar cuando quieras.', b: ['Abrirla', 'abrir'] });
  else if (rol === 'lider' && c.entrada === 'pedido' && !ped && n < 5) out.push({ p: 40, ico: '🔓', t: 'Con pedido, cada uno espera tu sí', d: 'Si la abres, entran sin esperar: quien busca crew se suele unir a una abierta.', b: ['Abrirla', 'abrir'] });
  if (rol === 'lider' && (req.rg || req.ev) && n < 8) {
    out.push({ p: 60, ico: '🎯', t: 'Tus requisitos dejan afuera a mucha gente', d: 'Pides ' + [req.rg ? 'letra ' + req.rg + ' o más' : '', req.ev ? req.ev + ' eventos' : ''].filter(Boolean).join(' y ')
      + '. Bajarlos es gratis, y a quien invitas entra igual.', b: ['Cambiarlos', 'req'] });
  }
  if (n > 1 && dias === null) out.push({ p: 85, ico: '🎤', t: 'Nadie de la crew compitió todavía', d: 'Elijan un evento y entren juntos: lo que suma la crew es lo que compite su gente.', b: ['Ver los eventos', 'eventos'] });
  else if (dias !== null && dias > 7) out.push({ p: 90, ico: '💤', t: 'Nadie compitió en ' + dias + ' días', d: 'Una crew quieta baja de tier. Armen una fecha juntos y avísenles por Discord.', b: ['Ver los eventos', 'eventos'] });
  // «Falta 1», no «Faltan 1» (18/11/2026): con 3 o 4 en la crew y uno que jugó, falta uno solo
  else if (n >= 3 && T && jug < mitad) out.push({ p: 50, ico: '📣', t: 'Esta semana ' + (jug === 1 ? 'compitió 1' : 'compitieron ' + jug) + ' de ' + n, d: (mitad - jug === 1 ? 'Falta 1' : 'Faltan ' + (mitad - jug)) + ' para que compita la mitad. La semana cierra el lunes a las 11 AM (hora del este).', b: ['Ver los eventos', 'eventos'] });
  if (T && T.nombres && antes !== null && antes !== undefined && antes > tier && T.sube[tier]) out.push({ p: 75, ico: '📉', t: 'Bajaron a ' + T.nombres[tier], d: 'Con ' + num(T.sube[tier]) + ' puntos en una semana vuelven a subir.', b: null });
  if (pend.length) out.push({ p: 65, ico: '🪪', t: pend.length === 1 ? 'Uno sin verificar' : pend.length + ' sin verificar', d: 'Si no se verifican en Discord Rap Español antes de su fecha, salen de la crew, y mientras tanto no suman. Pásales cómo verificarse.', b: ['Copiar cómo se verifican', 'verificar'] });
  // 🔗 «Ir a tu link» y no «Copiar el link» (18/11/2026): el botón lleva a «Invitar», donde está el que copia de verdad
  // (`LinkRapido`); decía «Copiar» y no tocaba el portapapeles, y quien pegaba en Discord pegaba lo que tenía antes
  if (viejas.length) out.push({ p: 45, ico: '⏳', t: viejas.length === 1 ? 'Una invitación espera hace días' : viejas.length + ' invitaciones esperan hace días', d: 'Escríbeles por Discord, o mándales el link: con el link entran en un toque.', b: ['Ir a tu link', 'link'] });
  const modo = todas && todas.ranking && todas.ranking.modo;
  if (manda && modo === 'reps' && !(c.reps || []).length && n > 1) out.push({ p: 72, ico: '🏅', t: 'Elijan a sus representantes', d: 'El ranking de crews de esta temporada cuenta sólo los puntos de los representantes.', b: ['Elegirlos', 'reps'] });
  return out.sort((a, b) => b.p - a.p);
}

// 🎯 A QUIÉN INVITAR (15/11/2026, Dlx: «mejores cómo la opción de invitar»): antes había que saber el nombre y escribirlo.
// Sugiere a quien puede entrar —verificado (tiene la carta de Servidor, que llega al verificarse) y sin crew— y le
// importa a la crew: de su servidor, de su país, que el que invita sigue, que jugó hace poco. El objeto vuelve a mirar
// todo al invitar: esto sólo ordena
export function sugeridosCrew(liga, c, mia, n = 6) {
  // 🧑 `persona()` (18/11/2026): con `liga.T` solo, a quien invita desde más allá del #200 le quedaba `liga.yo`, que es la
  // fila de quien mira y no siempre está (o no es la del Líder, como mod): sin servidor ni país, nadie «de tu servidor»
  const yo = liga.persona(mia.de) || liga.yo || {};
  const en = new Set((c.gente || []).map((g) => g[0]));
  const inv = new Set((mia.invitados || []).map((x) => x.k));
  const sigo = new Set(liga.sigue || []);
  return Object.values(liga.T).filter((f) => f && f.k && f.k !== mia.de && !en.has(f.k) && !inv.has(f.k) && (f.c || []).includes('servidor') && !crewDe(f.k))
    .map((f) => {
      const dias = f.ult && f.ult[0] ? Math.max(0, Math.floor((liga.ahora - new Date(f.ult[0] + 'T16:00:00Z')) / DIA)) : 99;
      const porque = [];
      let p = 0;
      if (yo.sv && f.sv === yo.sv) { p += 30; porque.push('de tu servidor'); }
      if (yo.cc && f.cc === yo.cc) { p += 20; porque.push('de tu país'); }
      if (sigo.has(f.k)) { p += 25; porque.push('lo sigues'); }
      if (dias <= 7) { p += 20; porque.push(dias === 0 ? 'compitió hoy' : dias === 1 ? 'compitió ayer' : 'compitió hace ' + dias + ' días'); } else if (dias <= 21) p += 8;
      p += Math.min(f.ev || 0, 20) / 2;
      return { f, p, porque };
    }).filter((x) => x.p >= 20).sort((a, b) => b.p - a.p).slice(0, n);
}
