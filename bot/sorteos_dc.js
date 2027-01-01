// 🎟️ EL SORTEO Y LAS ENCUESTAS, TAMBIÉN DESDE DISCORD: los mismos de la página (15/12/2026). El canal es de encuestas; el
// sorteo sale como SORPRESA en dinámicas y retos cuando hay uno abierto (Dlx, 15/12: «como algo especial»).
//
// Dlx, 14/12/2026: *«en DRA necesitamos también el canal de sorteos… la idea es mezclar la página y el Discord: las personas
// que se inscriben en el sorteo en Discord, que se sincronice con la página web, y los de la página web en Discord»*.
// No hay un sorteo aparte: el panel del canal ╏🎁╏sorteos entra al MISMO del objeto (`sorteoEntrar()`, `sorteoDe()`), así
// que entrar por un lado se ve en el otro. Las reglas son las de siempre (gratis, para quien no tiene el Premium, con
// boletos extra por las semanales) y viven allá, no acá.
// ⚠️ El panel es fijo: no se edita con cada persona que entra (Dlx: lo que se edita en vivo «ocupa bastante»). «Cómo va»
// lo cuenta a quien lo pide.
import * as V from './vista.js';
import { codigo, dicho, paraDicho } from './sorteo_premios.js';
import { BANNERS } from './banners_dra.js';

const URL = 'https://underlegends.pages.dev/freestyle-rap/pase';
const fecha = (ms) => '<t:' + Math.floor(Number(ms) / 1000) + ':f>';

/** 🗳️ El panel del canal de encuestas (V2, público, fijo). Pura. Dlx, 15/12/2026: «sorteos y encuestas deberían ser
 *  simplemente encuestas, y que los sorteos estén dentro de dinámicas y retos como algo sorprendente». */
export function panelMsg() {
  const dentro = [V.T('## 🗳️ Encuestas de Under Legends\nSon las mismas de la página: si votas acá, tu voto ya está allá, y al revés.\n'
    + '-# ⚡ El ×2 de la semana y 🎯 El Elegido se votan una sola vez.')];
  if (BANNERS.vitrina) dentro.push(V.galeria({ media: { url: BANNERS.vitrina }, description: 'Encuestas' }));
  return V.mensaje({ color: V.COLOR.mag, efimero: false, menciones: { parse: [] }, sinVincular: true, dentro, filas: [
    [V.boton('Votar encuestas', 'enc:ver', 1, { emoji: { name: '🗳️' } }), V.enlace('En la página', URL, '🌐')],
  ] });
}

/** 🎁 El sorteo SORPRESA, en dinámicas y retos (V2, público): sale una vez por sorteo, cuando hay uno abierto. Pura. */
export function sorpresaMsg(S) {
  const cierra = S && S.cierra ? Date.parse(S.cierra) : 0;
  const dentro = [V.T('## 🎁 ¡Sorteo sorpresa!\n'
    + (S && S.premio ? 'Se sortea: **' + dicho(codigo(S)) + '**. Pueden entrar: ' + paraDicho(S).toLowerCase() + '.' : 'Se abrió un sorteo del **Pase Premium**.') + ' Entra gratis: es el mismo de la página.\n'
    + (cierra ? '-# Se cierra ' + '<t:' + Math.floor(cierra / 1000) + ':R>' + '. Las semanas que completas tus Tareas semanales te dan boletos extra.' : ''))];
  if (BANNERS.drop) dentro.push(V.galeria({ media: { url: BANNERS.drop }, description: 'Sorteo sorpresa' }));
  return V.mensaje({ color: V.COLOR.mag, efimero: false, menciones: { parse: [] }, sinVincular: true, dentro, filas: [
    [V.boton('Participar', 'st:entrar', 3, { emoji: { name: '🎟️' } }), V.boton('Cómo va', 'st:ver', 2, { emoji: { name: '📊' } }),
      V.enlace('En la página', URL, '🌐')],
  ] });
}

/**
 * ⏰ Desde el vigía (cada 5 min): si hay un sorteo abierto que todavía no se anunció, lo anuncia como sorpresa en el canal de
 * dinámicas y retos. Una vez por sorteo (`sorteo_sorpresa` guarda el id). Sólo desde la apertura de las dinámicas.
 */
export async function anunciarSorpresa(o, canal, desde, ahora = Date.now()) {
  const S = o.ajustes && o.ajustes().pase_sorteo;
  if (!S || !canal || !o.env || !o.env.DISCORD_TOKEN) return false;
  if (!(ahora < Date.parse(S.cierra)) || o.leer('sorteo_sorpresa') === S.id) return false;
  if (desde && new Date(ahora - 5 * 3600000).toISOString().slice(0, 10) < desde) return false;
  const r = await fetch('https://discord.com/api/v10/channels/' + canal + '/messages', { method: 'POST',
    headers: { Authorization: 'Bot ' + o.env.DISCORD_TOKEN, 'User-Agent': 'DiscordBot (https://underlegends.pages.dev, 1)', 'Content-Type': 'application/json' },
    body: JSON.stringify(sorpresaMsg(S)) });
  if (r.ok) o.guardar('sorteo_sorpresa', S.id);
  return r.ok;
}

/** La respuesta a «Participar», con lo que contestó el objeto. Pura. */
export function entrarTxt(r) {
  r = r || {};
  if (r.ok) return '🎟️ **¡Estás adentro!** Con **' + (r.mio || 1) + '** boleto' + ((r.mio || 1) === 1 ? '' : 's') + '.'
    + (r.sorteo && r.sorteo.cuando ? '\n-# Se sortea el ' + fecha(r.sorteo.cuando) + '. Lo ves también en la página.' : '');
  if (r.error === 'premium') return '💎 ' + (r.mensaje || 'Ya tienes el Pase Premium: el sorteo es para quien todavía no lo tiene.');
  if (r.error === 'quien') return '🎟️ ' + (r.mensaje || 'Este sorteo no es para tu cuenta.');
  if (r.error === 'miembro') return '🔒 Para entrar tienes que estar verificado en DRA (el rol Miembro). Toca **/verificar**.';
  if (r.error === 'cerrado') return '⏳ Ahora no hay un sorteo abierto. Cuando haya uno nuevo, lo vas a ver acá y en la página.';
  return 'No pude: prueba de nuevo en un minuto.';
}

/** La respuesta a «Cómo va». Pura. */
export function verTxt(r) {
  const s = r && r.sorteo;
  if (!s) return r && r.premium ? '💎 Ya tienes el Pase Premium: este sorteo es para quien todavía no lo tiene.'
    : '⏳ Ahora no hay un sorteo abierto.';
  const lineas = ['### 📊 El sorteo' + (s.premio ? ': ' + s.premio : ''), '👥 **' + s.personas + '** persona' + (s.personas === 1 ? '' : 's') + ' · 🎟️ **' + s.boletos + '** boletos'];
  if (r.resultado) lineas.push(r.resultado.yo ? '🏆 **¡Ganaste tú!**' : '🏆 Ya se sorteó: el ganador está en la página.');
  else {
    lineas.push('⏰ Se cierra el ' + fecha(s.cierra) + ' · se sortea el ' + fecha(s.cuando));
    lineas.push(r.mio ? '✅ Estás adentro con **' + r.mio + '** boleto' + (r.mio === 1 ? '' : 's') + '.' : '-# Todavía no entraste: toca **🎟️ Participar**.');
  }
  return lineas.join('\n');
}

// ── 🗳️ LAS ENCUESTAS, TAMBIÉN DESDE DISCORD (15/12/2026) ─────────────────────────────────────────────────────────────
// Dlx, 14/12/2026: *«lo mismo quizás con las encuestas»*. El MISMO voto que la página: la ruta del Worker valida con
// `validarVoto()` (las mismas reglas: una vez el ×2 y El Elegido, la edad de la cuenta, los MES AWARDS sólo de quien
// compitió ahí) y se lo pasa al objeto igual que la página (`/votar`). Votar en un lado es votar en el otro.

const TITULO_ENC = { x2: '⚡ El ×2 de la semana: ¿qué servidor?', elegido: '🎯 El Elegido del Most Wanted', pagina: '🌐 ¿Qué te parece la página?' };
const MENU = 4;
/** Las encuestas abiertas de `defs` (la clave `encuestas` de KV), en orden estable. Pura. */
export const abiertas = (defs, ahora) => ((defs && Array.isArray(defs.lista)) ? defs.lista : [])
  .filter((e) => e && Array.isArray(e.op) && e.op.length && ahora < Date.parse(e.hasta));
/** 🏆 LAS CUATRO DEL MENÚ para `quien` (27/12/2026): en enero se votan juntas las 26 de la gala y las de cada servidor, y las cuatro
 *  primeras de la lista tapaban la gala. Va primero la principal de la gala, después las de siempre, después las de los
 *  servidores donde esa persona puede votar, y al final el resto de la gala. `{lista, mas}`: `mas`, cuántas quedan para la página. Pura. */
/* `elegido`: el servidor que puso como suyo, que también vota (`validarVoto()`). */
export function delMenu(defs, ahora, quien = '', elegido = '') {
  const puede = (e) => !e.sv || (!!elegido && e.sv === elegido) || ((defs.solo || {})[e.id] || []).map(String).includes(String(quien));
  const rango = (e) => (e.gala && e.cat === 'rapero' ? 0 : e.tipo !== 'mes' ? 1 : e.sv ? 2 : 3);
  const xs = abiertas(defs, ahora).filter(puede).map((e, i) => [rango(e), i, e]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2]);
  return { lista: xs.slice(0, MENU), mas: Math.max(0, xs.length - MENU) };
}
//: cómo se dice cada categoría (`TODAS` de bot/mes_awards.py; la prueba compara las dos listas)
export const CATS = { rapero: 'Rapero', revelacion: 'Revelación', batalla: 'Batalla', servidor: 'Servidor', organizador: 'Organizador', staff: 'Staff',
  duelista: 'Duelista', cazador: 'Cazador', batacazo: 'Batacazo', imparable: 'Imparable', evento: 'Evento', promo: 'Promo', publicacion: 'Publicación',
  hincha: 'Hincha', clasico: 'Clásico', sobreviviente: 'Sobreviviente', constante: 'Constante', villano: 'Villano', showman: 'Showman', momento: 'Momento',
  crew: 'Crew', pais: 'País', liga: 'Liga', jurado: 'Jurado', host: 'Host', dj: 'DJ' };
/** Qué se vota, en una línea. Pura. */
export function tituloEnc(e, sigla) {
  if (TITULO_ENC[e.tipo]) return TITULO_ENC[e.tipo];
  const cat = CATS[e.cat];
  if (e.gala) return '🏆 La gala: ' + (cat ? cat + ' de la temporada' : 'tu voto');
  if (e.sv) return '🏟️ ' + (cat ? cat + ' del mes' : 'MES AWARDS') + ' en ' + opNombre(e.sv, sigla);
  return cat ? '🏆 ' + cat + ' del mes' : '🗳️ Encuesta';
}
/** El nombre que se lee de una opción (los servidores, por su sigla). `sigla`: código → sigla. Pura. */
const opNombre = (op, sigla) => String((sigla && sigla(op)) || op).slice(0, 100);

/** 🗳️ Las encuestas abiertas, cada una con su menú (efímero). Pura. */
export function encuestasMsg(lista, sigla, mas = 0) {
  if (!lista.length) return V.avisoMsg('🗳️ Ahora no hay encuestas abiertas. Cuando haya, las vas a ver acá y en la página.');
  return V.mensaje({ color: V.COLOR.mag, efimero: true, menciones: { parse: [] }, dentro: [
    V.T('### 🗳️ Encuestas abiertas\n-# Es el mismo voto que en la página. ⚡ El ×2 y 🎯 El Elegido se votan una sola vez.'),
    ...lista.map((e) => V.T('**' + tituloEnc(e, sigla) + '**\n-# Cierra <t:' + Math.floor(Date.parse(e.hasta) / 1000) + ':R>')),
    ...(mas ? [V.T('Hay **' + mas + '** más para votar en la página.')] : []),
  ], filas: [...lista.map((e, k) => ({ type: 1, components: [{ type: 3, custom_id: 'enc:v-' + k, placeholder: tituloEnc(e, sigla).slice(0, 100),
    min_values: 1, max_values: 1, options: e.op.slice(0, 25).map((op) => ({ label: opNombre(op, sigla), value: String(op).slice(0, 100) })) }] })),
    ...(mas ? [{ type: 1, components: [V.enlace('Votar las demás', V.PAGINAS + '/freestyle-rap/salon/awards', '🏆')] }] : [])] });
}

/** La respuesta a un voto (lo que contestó la validación o el objeto). Pura. */
export function votoTxt(r, op) {
  r = r || {};
  if (r.ok || r.voto || r.votos) return '🗳️ **¡Listo!** Tu voto: **' + op + '**. Lo ves igual en la página.';
  const e = r.error;
  if (e === 'nueva') return '⏳ Tu cuenta de Discord es muy nueva para votar: espera unos días.';
  if (e === 'tú') return '🙅 No puedes votarte a ti.';
  if (e === 'no_jugo') return '🏟️ Esta la votan quienes compitieron en ese servidor este mes (o lo eligieron como «tu servidor»).';
  if (e === 'cerrada') return '⏰ Esa encuesta ya cerró.';
  if (e === 'ya_votaste' || e === 'ya') return '✅ Ya votaste en esta: el ×2 y El Elegido se votan una sola vez.';
  return 'No pude guardar tu voto: prueba de nuevo.';
}

// ── 🗳️ LAS ENCUESTAS, A LA CAMPANA DE CADA UNO (15/12/2026) ──────────────────────────────────────────────────────────
// Dlx, 15/12/2026: *«que [las encuestas] sean en tus avisos, y que de esta forma llega a todos. Mira cómo están haciendo los
// hilos hasta ahora»*. Cuando se abre una encuesta, un aviso en la bandeja de CADA miembro de DRA (la misma campana de la
// página, de donde el buzón la lleva a su hilo privado, con «🗳️ Votar»): el ×2, El Elegido y la de la página, a todos; los
// MES AWARDS y la gala NO (27/12/2026): ya tienen su aviso, uno al abrir y otro el último día (`avisosMes()` de bot/avisos.js), y por
// acá era uno por CATEGORÍA; en enero, decenas. Una vez por encuesta (`enc_bandeja` en `estado`).

const TITULO_AVISO = { x2: '⚡ Vota el ×2 de la semana', elegido: '🎯 Vota a El Elegido', pagina: '🌐 ¿Qué te parece la página?' };
/** El aviso de una encuesta para la campana: `[titulo, cuerpo]`. Pura. */
export function avisoEncuesta(e, sigla) {
  const t = TITULO_AVISO[e.tipo] || (e.sv ? '🏟️ Vota los MES AWARDS de ' + opNombre(e.sv, sigla) : '🗳️ Hay una encuesta abierta');
  const cierra = Date.parse(e.hasta);
  return [t, 'Ya puedes votar: toca **Votar** acá o hazlo en la página, es el mismo voto.'
    + (cierra ? ' Cierra el ' + new Date(cierra - 5 * 3600000).toISOString().slice(8, 10) + '/' + new Date(cierra - 5 * 3600000).toISOString().slice(5, 7) + '.' : '')];
}

/** ⏰ Desde el vigía (cada 5 min): las encuestas abiertas que todavía no llegaron, a la bandeja de cada uno. `{puestas}`. */
export async function aBandejaEncuestas(o, ahora = Date.now(), sigla) {
  if (!o.env || !o.env.KV || !o.aBandeja || !o.paseDatos) return { puestas: 0 };
  let defs = null;
  try { defs = JSON.parse((await o.env.KV.get('encuestas', { cacheTtl: 300 })) || 'null'); } catch (e) { defs = null; }
  const ya = new Set(String(o.leer('enc_bandeja') || '').split(',').filter(Boolean));
  const nuevas = abiertas(defs, ahora).filter((e) => e.tipo !== 'mes' && !ya.has(String(e.id)));
  if (!nuevas.length) return { puestas: 0 };
  let miembros = [];
  try { miembros = [...(o.paseDatos().miembros || [])].map(String); } catch (e) { miembros = []; }
  if (!miembros.length) return { puestas: 0, sin: 'miembros' };
  let puestas = 0;
  for (const e of nuevas) {
    const quienes = e.sv ? ((defs.solo || {})[e.id] || []).map(String).filter((q) => miembros.includes(q)) : miembros;
    const [titulo, cuerpo] = avisoEncuesta(e, sigla);
    for (const q of quienes.slice(0, 5000)) { o.aBandeja(q, ('enc:' + e.id).slice(0, 80), 'encuesta', titulo, cuerpo, '/freestyle-rap/', '', ahora); puestas++; }
    ya.add(String(e.id));
  }
  // sólo las que siguen abiertas: la lista no crece sin fin
  const abiertasIds = new Set(abiertas(defs, ahora).map((e) => String(e.id)));
  o.guardar('enc_bandeja', [...ya].filter((x) => abiertasIds.has(x)).join(','));
  return { puestas };
}
