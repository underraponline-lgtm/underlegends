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
  tarjeta: DRA + '1559629631873875998', pase: DRA + '1504106780819722391', rimas: DRA + '1574674136167354470' };

export const ACCIONES = ['faq:puntos', 'faq:verif', 'faq:cartas', 'faq:promo'];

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
};

/** Lo que se contesta a `faq:<qué>`, o null. Pura. */
export function respuesta(id) {
  const k = String(id || '').split(':')[1] || '';
  return ACCIONES.includes('faq:' + k) ? TXT[k] : null;
}

/** El clic. `ayuda`: `{aviso}` del Worker (efímero, con botones). */
export function botonWorker(i, ayuda) {
  const r = respuesta(i && i.data && i.data.custom_id);
  if (!r) return ayuda.aviso('Ese botón ya no anda.');
  return ayuda.aviso(r.texto, r.botones.concat([V.enlace('Hablar con el staff', CANAL.ticket, '🎟️')]).slice(0, 5));
}
