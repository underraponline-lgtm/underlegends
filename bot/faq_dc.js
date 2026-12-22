// 💡 LAS PREGUNTAS DE SIEMPRE, CONTESTADAS EN DISCORD (06/12/2026). Dlx: «haz paneles para los que faltan… y que sean
// interactuables». Los carteles de 💡˚┊dudas y 『🚀』promocionate (bot/paneles_dra.py) traen botones `faq:<qué>` que
// contestan sólo a quien toca, sin mandar a la página.
//
// ⚠️ LAS REGLAS SON LAS DE VERDAD, escritas donde viven: las cartas en comun/requisitos.py y bot/verificados.py
// (CLAUDE.md, «las tarjetas se consiguen en dos pasos»); el Pase en bot/pase.py. Si una cambia, se cambia acá también.
import * as V from './vista.js';

const WEB = 'https://underlegends.pages.dev/freestyle-rap';
const DRA = 'https://discord.com/channels/841017460341604382/';
const CANAL = { verificar: DRA + '1506094409438199988', ticket: DRA + '1498326838576156904', eventos: DRA + '1500690475089399858',
  tarjeta: DRA + '1559629631873875998', pase: DRA + '1504106780819722391', rimas: DRA + '1574674136167354470',
  presentate: DRA + '1574673466144202873', dudas: DRA + '1575818681055846420', pasos: DRA + '1575818727922999296',
  cypher: DRA + '1502947500779372745', entrenar: DRA + '1516211379063754962', batalla: DRA + '1516367700648136814',
  servidores: DRA + '1501023665024925696' };
// 🐉 LAS LÁMINAS DE LOS CINCO VALORES (22/12/2026, Dlx eligió «Faltas tú» para Quiénes somos y las de la otra versión quedaron
// para estas respuestas). Viven en R2, no en el repo: alguna lleva fotos de gente de la Liga
const LAM = 'https://pub-70d5821d06a8432c9cffd0c102195000.r2.dev/dragon/';

export const ACCIONES = ['faq:puntos', 'faq:verif', 'faq:cartas', 'faq:promo',
  // 🐉 «Ver más» en los mensajes del dragón (22/12/2026, Dlx: «que algunos tengan botones para saber más información»)
  'faq:nuevo', 'faq:rapeo', 'faq:oir', 'faq:organizo', 'faq:v1', 'faq:v2', 'faq:v3', 'faq:v4', 'faq:v5',
  'faq:rango', 'faq:tienda', 'faq:estilos', 'faq:muro'];

const TXT = {
  puntos: {
    texto: '### 🏆 ¿Cómo sumo puntos?\n'
      + 'Compite en los eventos de **cualquier servidor de la Liga**: todos suman a un mismo ranking, el de la **Temporada**. '
      + 'Cuanto más lejos llegas en la llave, más puntos.\n'
      + '- Los eventos de hoy, en 〢🔥〉eventos-hoy y en el calendario de la página (con la campana te avisa cuando anuncian uno).\n'
      + '- A los **10 eventos** se abre el **Competitivo**, que mide la calidad y da tu rango (de E a SSS).',
    botones: [V.enlace('Eventos de hoy', CANAL.eventos, '🔥'), V.enlace('El calendario', WEB + '/eventos', '📅'), V.enlace('El ranking', WEB + '/ranking', '🏆')],
  },
  verif: {
    texto: '### ✅ ¿Cómo me verifico?\n'
      + 'Ve a •「✅」verificate-aqui y **elige tu país** en el menú. Con tu país y el rol **Miembro** de DRA, la Liga sabe quién eres: '
      + 'te llega tu tarjeta de Servidor, puedes entrar a la página con Discord y lo que compites queda a tu nombre.',
    botones: [V.enlace('Verificarme', CANAL.verificar, '✅')],
  },
  cartas: {
    texto: '### 🃏 ¿Cómo consigo mis tarjetas?\n'
      + 'Primero, **verifícate**. Después:\n'
      + '- **Servidor**: llega sola al verificarte.\n'
      + '- **Temporada**: con el **nivel 1 del Pase** (cumple un par de Tareas del Pase rapero).\n'
      + '- **Competitiva**: a los **10 eventos** de la temporada.\n'
      + '- **País**: con **3 cruces con gente de tu país y 3 con gente de otro**, y tu bandera.\n'
      + '-# Pide la tuya con `/card` o mírala en 🃏˚┊tu-tarjeta.',
    botones: [V.enlace('Tu tarjeta', CANAL.tarjeta, '🃏'), V.enlace('El Pase', CANAL.pase, '🎫'), V.enlace('Las tarjetas', WEB + '/tarjetas', '🌐')],
  },
  promo: {
    texto: '### 🚀 ¿Cómo me hago ver en la Liga?\n'
      + '- **Pon tus redes en la página** (Mis redes, en tu cuenta): salen en tu perfil, y si ganas en una plaza, el título también.\n'
      + '- **Compite en eventos grabados**: los mejores momentos salen en 『🎬』mejores-rimas y en las redes de la Liga.\n'
      + '- **Gana**: los campeones, las rachas y los récords salen solos en Publicaciones.\n'
      + '-# Y acá, comparte tu música, tus videos y tus redes.',
    botones: [V.enlace('Mis redes', WEB + '/cuenta', '🔗'), V.enlace('Mejores rimas', CANAL.rimas, '🎬'), V.enlace('Publicaciones', WEB + '/publicaciones', '🌟')],
  },
  // ── 💙 Quiénes somos: «¿Cómo llegas hoy?». A cada uno, un solo paso ──────────────────────────────────────────
  nuevo: {
    color: 0xE41373,
    texto: '### 👋 Qué bueno que llegaste\n'
      + 'Aquí al que llega se le saluda, y todos empezamos de cero. No tienes que saber rapear para quedarte.\n'
      + '- **Hoy, sólo una cosa:** di quién eres y de dónde rapeas. Así ya no entras solo.\n'
      + '- ¿Ganas de probar? Entra a **cypher primeros pasos**: ahí todos están empezando.',
    botones: [V.enlace('Presentarme', CANAL.presentate, '👋'), V.enlace('Cypher primeros pasos', CANAL.pasos, '🌱'), V.enlace('Verificarme', CANAL.verificar, '✅')],
  },
  rapeo: {
    color: 0xE41373,
    texto: '### 🎤 Aquí tienes con quién\n'
      + 'Compites en cualquiera de los servidores socios y todo suma al mismo ranking: la **Liga Global**.\n'
      + '- El voto es honesto: el jurado vota lo que oyó, y no se compra ni se regala.\n'
      + '- ¿Hoy no hay evento a tu hora? Busca a alguien y rapeen igual.',
    botones: [V.enlace('Eventos de hoy', CANAL.eventos, '🔥'), V.enlace('Buscar batalla', CANAL.batalla, '🎯'), V.enlace('El ranking', WEB + '/ranking', '🏆')],
  },
  oir: {
    color: 0xE41373,
    texto: '### 🎧 También eres de aquí\n'
      + 'Puedes quedarte a escuchar o sólo a entrenar. Nadie te va a obligar a prender el micro.\n'
      + '- Y si un día te dan ganas, hay un cypher para cada nivel.',
    botones: [V.enlace('Entrar a escuchar', CANAL.cypher, '🎧'), V.enlace('Entrenar', CANAL.entrenar, '🧠'), V.enlace('Ver batallas', WEB + '/reels', '🎬')],
  },
  organizo: {
    color: 0xE41373,
    texto: '### 🏠 Tu casa, tus reglas\n'
      + 'No queremos ser el único servidor: crecemos todos. Tus eventos pueden sumar al ranking de la **Liga Global**, y te damos '
      + 'herramientas, no órdenes.\n'
      + '- Organizar cansa, y no tienes que hacerlo solo.',
    botones: [V.enlace('Presentar mi servidor', CANAL.servidores, '🌎'), V.enlace('Los socios', WEB + '/socios', '🤝')],
  },
  // ── 🐉 los cinco valores, con su lámina y «Siguiente» ────────────────────────────────────────────────────────
  v1: { color: 0xE41373, img: 'valor-1', sig: 'v2',
    texto: '### Aquí se saluda\nAl que llega se le saluda, lleve diez años rapeando o sea su primer día.\nSi ves a alguien nuevo en el '
      + 'chat, contéstale tú. No esperes a que lo haga otro.', botones: [V.enlace('Presentarme', CANAL.presentate, '👋')] },
  v2: { color: 0xE7B622, img: 'valor-2', sig: 'v3',
    texto: '### Todos empezamos de cero\nNadie nace sabiendo: aquí se aprende compitiendo. Trabarse o quedarse en blanco le pasa hasta al '
      + 'campeón.\nEn la batalla se tira con todo. Cuando termina, respeto.', botones: [V.enlace('Practicar', CANAL.pasos, '🌱')] },
  v3: { color: 0xC9C9CF, img: 'valor-3', sig: 'v4',
    texto: '### Voto limpio\nEl jurado vota lo que oyó.\nEl voto no se compra ni se regala, y ser amigo de alguien no suma.',
    botones: [V.enlace('Eventos de hoy', CANAL.eventos, '🔥')] },
  v4: { color: 0x2F7FD6, img: 'valor-4', sig: 'v5',
    texto: '### Subimos todos\nNo queremos ser el único servidor. Lo que haces en cualquiera de los servidores socios suma al mismo ranking: '
      + 'la Liga Global.\nSi a uno le va bien, nos sirve a todos.', botones: [V.enlace('Los socios', WEB + '/socios', '🌎')] },
  v5: { color: 0xEE6A24, img: 'valor-5', sig: 'v1',
    texto: '### Cada casa manda\nCada servidor pone sus reglas y hace sus eventos a su manera.\nNosotros damos herramientas y, si nos lo '
      + 'piden, un consejo. Órdenes, no.', botones: [V.enlace('Tengo un servidor', CANAL.servidores, '🏠')] },
  // ── 🧭 el tutorial ─────────────────────────────────────────────────────────────────────────────────
  // ⚠️ los cortes son los de comun/rangos.py `UMBRAL`: los compara el self-check de bot/carteles_dragon.py
  rango: {
    color: 0x7CB518,
    texto: '### 🏆 Tu rango, de E a SSS\n'
      + 'Sale de tu **Score**, de 0 a 100: mide cómo te va, no cuánto compites. Aparece a los **10 eventos** y es el mismo en todas tus tarjetas.\n'
      + '- **SSS** desde 82 · **SS** desde 73 · **S** desde 62\n'
      + '- **A** desde 48 · **B** desde 37 · **C** desde 26\n'
      + '- **D** desde 18 · **E** el resto',
    botones: [V.enlace('El Competitivo', WEB + '/ranking/competitivo', '🏆'), V.enlace('La Guía', WEB + '/guia', '📖')],
  },
  tienda: {
    color: 0x7CB518,
    texto: '### 🛍️ Los Puntos de Tienda\n'
      + 'Son una moneda aparte: no cambian tu lugar en el ranking. **Todos arrancan con 5.000.**\n'
      + '- Se ganan cazando en el Most Wanted, con tu racha, abriendo promos, subiendo en el Ranked y con los MES AWARDS.\n'
      + '- Se gastan en marcos, fondos y TAGs para tu carta y tu perfil.',
    botones: [V.enlace('Ir a la Tienda', WEB + '/tienda', '🛍️'), V.enlace('Mi inventario', WEB + '/inventario', '🎒')],
  },
  // ⚠️ los nombres son los de web/src/estilos_juego.json (los 18): los compara el mismo self-check
  estilos: {
    color: 0xC2185B,
    texto: '### 🎭 Los 18 estilos\n'
      + '- **Ataque:** Punchline, Burla, Agresividad, Showman, Delivery y Poeta.\n'
      + '- **Foco:** Flow, Doble tempo, Métrica, Estructuras, Técnicas y Cazaflá.\n'
      + '- **Cabeza:** Respuesta, Ingenio, Coherencia, Conceptos, Referencias y Frío.\n'
      + 'En la página, cada uno te dice qué significa.',
    botones: [V.enlace('Elegir el mío', WEB + '/inventario/competitivo/juego', '🎭')],
  },
  muro: {
    color: 0x2F7FD0,
    texto: '### 🌟 ¿Cómo salgo en Publicaciones?\n'
      + 'Sales solo, no hay que pedirlo: sólo compite.\n'
      + '- Tu primer evento, un campeonato, una racha, un récord o tu crew subiendo.\n'
      + '- Y con un toque puedes **felicitar** a otro: le llega un aviso, y nunca se ve quién fue.',
    botones: [V.enlace('Ver Publicaciones', WEB + '/publicaciones', '🌟'), V.enlace('Eventos de hoy', CANAL.eventos, '🔥')],
  },
};

/** Lo que se contesta a `faq:<qué>`, o null. Pura. */
export function respuesta(id) {
  const k = String(id || '').split(':')[1] || '';
  return ACCIONES.includes('faq:' + k) ? TXT[k] : null;
}

/** El clic. `ayuda`: `{aviso}` del Worker (efímero, con botones). Las del dragón llevan su color y, si tienen, su lámina.
 * «Siguiente» (y cualquier `faq:` tocado DENTRO de una respuesta privada) cambia ese mismo mensaje: no se apilan. */
export function botonWorker(i, ayuda) {
  const r = respuesta(i && i.data && i.data.custom_id);
  if (!r) return ayuda.aviso('Ese botón ya no anda.');
  const staff = V.enlace('Hablar con el staff', CANAL.ticket, '🎟️');
  if (r.color === undefined) return ayuda.aviso(r.texto, r.botones.concat([staff]).slice(0, 5));
  const dentro = [r.img ? { type: 12, items: [{ media: { url: LAM + r.img + '.webp' }, description: r.texto.split('\n')[0].replace(/^#+ /, '') }] } : null,
    V.T(r.texto)];
  const filas = [r.botones.concat([r.sig ? V.boton('Siguiente', 'faq:' + r.sig, 2, { emoji: { name: '➡️' } }) : staff]).slice(0, 5)];
  const yaPrivado = !!(i.message && (i.message.flags & V.EFIMERO));
  return V.respuesta(yaPrivado ? 7 : 4, V.mensaje({ color: r.color, dentro, filas, efimero: true }));
}
