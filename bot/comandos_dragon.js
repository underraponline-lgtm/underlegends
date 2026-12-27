// 🐉 LOS COMANDOS EN EL ESTILO DEL DRAGÓN (27/12/2026). Dlx vio los dibujos y dijo «Sí, me gustan». Esta es la primera tanda:
// `/help` y `/hoy`. ⚠️ `/card` NO va acá: Dlx, 27/12, «simplemente quiero ver la tarjeta… si agregamos más espacios sería pequeña».
//
// `/hoy` junta dos fuentes, como la página: el calendario del ciclo (`web:calendario`) y lo que el vigía ya vio anunciar
// (`/vivo` del objeto), que llega al minuto. Sin nada para hoy muestra lo que viene, y sin eso lo dice: nunca inventa un evento.
import * as V from './vista.js';
import * as DR from './dragon.js';

const MIN = 60000, HORA = 60 * MIN;
export const COLOR = { hoy: 0xD62828, ayuda: 0x00A6FB };
/** Cuánto sigue saliendo un evento que ya arrancó y del que todavía no hay resultado. */
export const EMPEZO_MIN = 90;
export const MAX = 4;
//: lo que se dice de cada comando en las filas de `/help`: [ícono, título (hasta 15 letras), frase, botón, color, emoji]
export const AYUDA_FILAS = [
  ['card', 'cartas_m', 'Ver mi tarjeta', 'La tuya o la de quien quieras, con **/card**.', 'Ver', 3, '🃏'],
  ['hoy', 'ev', 'Rapear hoy', 'Los eventos que vienen y a qué hora, con **/hoy**.', 'Ver', 3, '🎤'],
  ['crew', 'col', 'Mi crew', 'Tu gente y tu puesto, con **/crew**.', 'Ver', 1, '👥'],
  ['drops', 'huevo_m', 'Mis drops', 'Ábrelos aquí mismo, con **/drops**.', 'Abrir', 3, '🐣'],
];

const limpio = (s) => String(s || '').replace(/<a?:\w+:\d+>/g, '').replace(/[`*_~|<>@#\\]/g, '').replace(/\s+/g, ' ').trim();
const idDe = (u) => (/\/(\d{15,22})\/?$/.exec(String(u || '')) || [])[1] || '';
const discord = (u) => /^https:\/\/discord\.com\/(channels|events)\//.test(String(u || ''));
/** El nombre, o «Evento de FFA» si el anuncio dejó la plantilla sin llenar. Pura */
export function nombreEv(n, sigla) {
  const t = limpio(n);
  if (!t || /^(nombre (de )?(la )?competencia|participantes|cupos|premios?|modalidad|fecha|hora)\b/i.test(t)) return 'Evento de ' + sigla;
  return t.length > 42 ? t.slice(0, 41).trim() + '…' : t;
}
/** «1v1» → «1 contra 1»; «Duelo», tal cual; lo que no se entiende, nada. Pura */
export function formato(m) {
  const t = limpio(m), v = /^(\d)\s*(?:v|vs|x)\s*(\d)\b/i.exec(t);
  if (v) return v[1] + ' contra ' + v[2];
  return /^duelo$/i.test(t) ? 'Duelo' : '';
}

/**
 * Los eventos de las próximas 24 h (y los que arrancaron hace menos de `EMPEZO_MIN`), sin repetir y por hora; si no hay ninguno,
 * los de los próximos 7 días. `{hoy, lista: [{sv, n, ini, url, mod}], mas}`. Pura
 */
export function eventos(cal, vivo, ahora) {
  const fuera = new Set(((vivo && vivo.cancelados) || []).map((x) => String(x.id)));
  const xs = new Map();
  // `vig`: el vigía lo conoce, así que «Avísame» puede recordar ESE evento. Los que sólo están en el calendario (los programados
  // de Discord) llevan el link: Discord tiene su propio «Me interesa»
  const suma = (id, e) => { if (id && !fuera.has(id) && e.ini && discord(e.url)) xs.set(id, e); };
  for (const c of (Array.isArray(cal) ? cal : [])) {
    if (!c || c.jugado || c.ll) { if (c) fuera.add(idDe(c.link)); continue; }
    suma(idDe(c.link), { sv: String(c.sv || ''), n: c.n, ini: Date.parse(c.t), url: c.link, mod: c.mod || '' });
  }
  for (const a of ((vivo && vivo.anuncios) || [])) {
    if (a && !a.cx) suma(String(a.id || ''), { sv: String(a.sv || ''), n: a.n, ini: Number(a.ini) || 0, url: a.url, mod: a.mod || '', vig: true });
  }
  const todos = [...xs.values()].filter((e) => Number.isFinite(e.ini) && e.ini > ahora - EMPEZO_MIN * MIN).sort((a, b) => a.ini - b.ini);
  // el mismo evento anunciado dos veces (mismo servidor y nombre, a menos de 2 h) es uno: se queda el último publicado
  const uno = [];
  for (const e of todos) {
    const j = uno.findIndex((x) => x.sv === e.sv && limpio(x.n).toLowerCase() === limpio(e.n).toLowerCase() && Math.abs(x.ini - e.ini) < 2 * HORA);
    if (j < 0) uno.push(e); else if (idDe(e.url).padStart(22, '0') > idDe(uno[j].url).padStart(22, '0')) uno[j] = e;
  }
  const hoy = uno.filter((e) => e.ini < ahora + 24 * HORA);
  const sale = hoy.length ? hoy : uno.filter((e) => e.ini < ahora + 7 * 24 * HORA);
  return { hoy: hoy.length > 0, lista: sale.slice(0, MAX), mas: Math.max(0, sale.length - MAX) };
}

/** El mensaje de `/hoy`. `siglas`: `{FFA: 'FFA', SR: 'SNK'…}`. Pura */
export function hoyMsg(r, siglas, ahora) {
  const avisados = new Set();
  let hayAviso = false;
  const filas = r.lista.map((e) => {
    const sig = (siglas && siglas[e.sv]) || e.sv, s = Math.floor(e.ini / 1000), falta = e.ini - ahora;
    const cuando = falta <= 0 ? 'Empezó <t:' + s + ':R>' : '**<t:' + s + (r.hoy ? ':t' : ':f') + '>** · <t:' + s + ':R>';
    // 🔔 «Avísame» (`inv:av:<sv>`) anota para el PRÓXIMO de ese servidor (`proximo()` de invitar_oyentes.js): va sólo en su primero.
    // En el segundo anotaría para otro evento, y Discord rechaza dos botones con el mismo id
    const primero = e.vig && falta > 5 * MIN && !avisados.has(e.sv);
    if (primero) avisados.add(e.sv);
    const avisa = primero && falta > 35 * MIN && /^[A-Z0-9]{2,6}$/.test(e.sv);
    if (avisa) hayAviso = true;
    const f = formato(e.mod);
    return V.seccion('## ' + DR.ico(f === 'Duelo' ? 'choque_m' : 'micro_m') + nombreEv(e.n, sig) + '\n' + sig + (f ? ' · ' + f : '') + '\n' + cuando,
      avisa ? DR.bot('🔔', 'Avísame', 'inv:av:' + e.sv, 3) : V.enlace(falta <= 0 ? 'Entrar' : e.vig ? 'Anotarme' : 'Ver evento', e.url, '🎤'));
  });
  const nada = 'Todavía no hay eventos anunciados. Casi todos se anuncian minutos antes: prende los avisos y te enteras al momento.';
  const intro = !r.lista.length ? nada : r.hoy ? 'Las horas salen en la tuya.' + (hayAviso ? ' Toca **Avísame** y te escribo media hora antes.' : '')
    : 'Hoy no hay nada anunciado todavía. **Esto es lo que viene:**';
  return DR.panel(COLOR.hoy, [DR.im('p_hoy', 'Hoy en la Liga'), DR.titulo('hoy', 'A qué hora rapeas'), V.T(intro), ...filas,
    r.mas ? V.T('Y ' + r.mas + ' más en la página.') : null,
    V.fila(V.enlace('Todos los eventos', V.PAGINAS + '/freestyle-rap/eventos', '📅'), V.enlace('Prender avisos', V.PAGINAS + '/freestyle-rap/avisos', '🔔')),
    DR.im('c_hoy')]);
}

/** El mensaje de `/help`. `menu`: la fila con todos los comandos (la arma el Worker). Pura */
export function ayudaMsg(menu) {
  return DR.panel(COLOR.ayuda, [DR.im('p_ayuda', 'Pídeme algo'), DR.titulo('ayuda', '¿Qué quieres hacer?'),
    ...AYUDA_FILAS.map(([k, ico, t, que, label, estilo, emoji]) => DR.fila(ico, t, que, DR.bot(emoji, label, 'cd:' + k, estilo))),
    menu, V.fila(V.enlace('La página', V.PAGINAS + '/freestyle-rap/', '🌎'), V.enlace('La Guía', V.PAGINAS + '/freestyle-rap/guia', '📖')),
    DR.im('c_ayuda')]);
}
