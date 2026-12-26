// 💀 «MI MOST WANTED» EN DISCORD (06/12/2026). Dlx, de los paneles de 〢💀〉most-wanted: «que sean interactuables». El botón
// `mw:yo` contesta, sólo a quien toca, lo suyo: si está en Se busca esta semana (cuánto vale, si sigue suelto o quién lo
// cazó) y lo que lleva cazado en la temporada, con su puesto entre los cazadores.
//
// ⚠️ SALE DEL LOBBY (`web:lobby`, lo deja bot/subir_web.py): el mismo `mw` que muestra la página, con la cuenta única de
// `most_wanted.suma()`. Una lectura y un parseo por clic (~2 ms, medido en worker.js para el mismo lobby). Ni el objeto ni
// otra clave de KV. ⚠️ Quién es lo dice `d:<id>` (verificado): sin verificarse, le dice cómo.
import * as V from './vista.js';
import { cierreTxt, enPretemporada, esCierre, mwTxt } from './pretemporada.js';

const WEB = 'https://underlegends.pages.dev/freestyle-rap';
//: 9.500 y no 9500: `es-ES` no agrupa los números de cuatro cifras, y la página y los paneles sí
const num = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const limpio = (s) => String(s || '').replace(/[*_`~|>\\]/g, '').trim();

/** Los cazadores del lobby, `[{k, n, pts}]`: vienen como `[clave, pts]` o como objeto. Pura. */
export function cazadores(mw) {
  return ((mw && mw.caz) || []).map((c) => (Array.isArray(c) ? { k: String(c[0] || ''), n: String(c[0] || ''), pts: Number(c[1]) || 0 }
    : { k: String(c.k || ''), n: String(c.n || c.k || ''), pts: Number(c.pts) || 0, caz: c.caz })).filter((c) => c.k || c.n);
}

/** Lo que se le contesta a `clave`. `{texto, botones}`. `fase`: la de la temporada (`lobby.fase`), para el descanso y la última
 * lista (Dlx, 25/12/2026). Pura. */
export function respuesta(mw, clave, fase = null, ahora = Date.now()) {
  const botones = [V.enlace('Ver Se busca', WEB + '/ranking/mw', '💀'), V.enlace('Ponerle precio a una cabeza', WEB + '/tienda', '🎯')];
  // 🌙 pretemporada: sin lista, y lo que cobró en la temporada
  if (enPretemporada(fase, ahora)) {
    const cz = cazadores(mw), i = cz.findIndex((c) => c.k === clave);
    return { texto: '### 💀 Mi Most Wanted\n🌙 ' + mwTxt(fase) + (i >= 0 ? '\n🏹 En la temporada que cerró cobraste **' + num(cz[i].pts) + ' pts** cazando: quedaste **#'
      + (i + 1) + '** de ' + cz.length + ' cazadores.' : ''), botones: [V.enlace('Los cazadores', WEB + '/ranking/mw', '🏹'), botones[1]] };
  }
  if (!mw || !Array.isArray(mw.b)) {
    return { texto: '### 💀 Mi Most Wanted\nEsta semana todavía no salió la lista de Se busca. Sale el lunes.', botones };
  }
  const L = ['### 💀 Mi Most Wanted'];
  const yo = mw.b.find((b) => b && b.k && b.k === clave);
  if (yo) {
    const cn = yo.cn ? ' como **' + limpio(yo.cn) + '**' : '';
    if (yo.e === 'cazado') {
      const por = (((yo.c || {}).por) || []).map((p) => '**' + limpio(p.n) + '**');
      L.push('🎯 Te buscaban' + cn + (por.length > 1 ? ' y te cazaron ' + por.join(' y ') : por.length ? ' y te cazó ' + por[0] : ' y te cazaron') + ((yo.c || {}).ev ? ' en **' + limpio(yo.c.ev) + '**' : '') + '.');
    } else {
      L.push('🔥 **Estás en Se busca**' + cn + ': tu cabeza vale **' + num(yo.v) + ' pts**. Si nadie te caza esta semana y compites en 3 eventos (llegando a cuartos en alguno; el Rey, a semis), sobrevives y cobras la mitad.');
      if (yo.cd) L.push('🎯 **Tu condición:** ' + limpio(yo.cd) + '. Si pierdes sin que se cumpla, te salvas' + (yo.sl ? ' (ya te salvaste ' + (yo.sl === 1 ? 'una vez' : yo.sl + ' veces') + ')' : '') + '.');
    }
  } else {
    L.push('No estás en Se busca esta semana.');
  }
  const cz = cazadores(mw);
  const i = cz.findIndex((c) => c.k === clave);
  if (i >= 0) L.push('🏹 Esta temporada cobraste **' + num(cz[i].pts) + ' pts** cazando: eres el **#' + (i + 1) + '** de ' + cz.length + ' cazadores.');
  else L.push('🏹 Todavía no cazaste a nadie. Ganarle a alguien de Se busca en un evento te da lo que vale su cabeza.');
  const sueltos = mw.b.filter((b) => b && b.e !== 'cazado' && b.e !== 'escondio').length;
  if (esCierre(fase, mw.fin)) {
    L.push('-# ' + sueltos + (sueltos === 1 ? ' sigue suelto' : ' siguen sueltos') + '. Es la última lista de la temporada: cierra el ' + cierreTxt(fase) + ' (hora del este).');
  } else if (mw.fin) L.push('-# ' + sueltos + (sueltos === 1 ? ' sigue suelto' : ' siguen sueltos') + '. La lista se renueva <t:' + Math.floor(Date.parse(mw.fin) / 1000) + ':R>.');
  return { texto: L.join('\n'), botones };
}

/** El clic en `mw:yo`. `ayuda`: `{aviso}` del Worker (efímero, con botones). */
export async function botonWorker(i, env, ayuda) {
  const id = String((i && i.data && i.data.custom_id) || '');
  if (id !== 'mw:yo') return ayuda.aviso('Ese botón ya no anda.');
  const did = (i.member && i.member.user && i.member.user.id) || (i.user && i.user.id) || '';
  let clave = '';
  try { clave = did ? ((await env.KV.get('d:' + did)) || '') : ''; } catch (e) { clave = ''; }
  if (!clave) {
    return ayuda.aviso('### 💀 Mi Most Wanted\nPrimero verifícate: con tu país y el rol Miembro de DRA, la Liga sabe quién eres y te muestra lo tuyo.',
      [V.enlace('Ver Se busca', WEB + '/ranking/mw', '💀')]);
  }
  let lobby = null;
  try { lobby = await env.KV.get('web:lobby', 'json'); } catch (e) { lobby = null; }
  const r = respuesta(lobby && lobby.mw, clave, lobby && lobby.fase);
  return ayuda.aviso(r.texto.slice(0, 3900), r.botones);
}
