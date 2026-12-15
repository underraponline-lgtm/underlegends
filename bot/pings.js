// 🔔 EL PANEL DE AVISOS DE DRA: CADA UNO ELIGE DE QUÉ ENTERARSE (15/12/2026).
//
// Dlx, 14/12/2026: *«usar el bot de Dyno para dar un rol especial a todos y crear un canal que solamente los que tengan
// ese rol puedan ver… como un reaction roles donde la gente puede elegir sus roles o quitárselos… y cuando uno esté
// confirmado, le da a confirmar y el bot le quita el rol que le permite ver ese canal… vamos a hacer un everyone diario»*.
// Dyno lo da Dlx; esto es el panel: un menú con los avisos (se marcan los que quieres, se desmarcan los que no) y
// «✅ Listo», que saca el rol temporal (`ROL_ELEGIR`) y el canal desaparece para esa persona.
//
// ⚠️ Lo hace el Worker sin el objeto: los roles se ponen y se sacan con la API de Discord, y los que la persona ya tiene
// vienen en la interacción (`i.member.roles`). ⚠️ Sólo toca los roles de esta lista y el temporal: nada más.
import * as V from './vista.js';
import { BANNERS } from './banners_dra.js';

export const GUILD = '841017460341604382';
//: el rol temporal que deja ver el canal (lo reparte Dlx con Dyno)
export const ROL_ELEGIR = '1582279602288726116';
//: los avisos, en el orden del menú (los roles viven en el bloque ♪ AVISOS ♪, ver herramientas/roles_remake.py)
export const PINGS = [
  { id: '1582279603211346102', n: 'Anuncios', e: '📢', d: 'Lo importante de DRA y de la Liga' },
  { id: '1582279604796915803', n: 'Eventos', e: '⚔️', d: 'Cuando se arma un evento para competir' },
  { id: '1579303994860511352', n: 'Dinámicas', e: '🎯', d: 'Las dinámicas de cada día en el chat' },
  { id: '1582279605757149255', n: 'Cyphers', e: '🎙️', d: 'Cuando hay cypher en los canales de voz' },
  { id: '1582279607032225872', n: 'Juegos de ULAYA', e: '🎮', d: 'Kahoot, ¿Recuerdas? y Adivina' },
  { id: '1582279607858499666', n: 'Escritas', e: '✍️', d: 'Las batallas escritas' },
  { id: '1582279608449892375', n: 'Drops y sorteos', e: '🎁', d: 'Drops en los chats y sorteos' },
  { id: '1582279610622681174', n: 'Encuestas', e: '🗳️', d: 'Cuando hay algo para votar' },
];
const DC = 'https://discord.com/api/v10';
const UA = 'DiscordBot (https://underlegends.pages.dev, 1)';

/** 🎛️ El panel (V2, público y fijo): el banner, el menú y «Listo». Pura. */
export function panelMsg() {
  const dentro = [V.T('## 🔔 Elige tus avisos\n-# Marca de qué quieres enterarte en DRA. Lo que no marques no te va a sonar.')];
  if (BANNERS['elegir-avisos']) dentro.push(V.galeria({ media: { url: BANNERS['elegir-avisos'] }, description: 'Elige tus avisos' }));
  dentro.push(V.T('-# 1. Abre el menú y marca los que quieras.\n-# 2. Toca **✅ Listo** y este canal se cierra para ti.'));
  return V.mensaje({ color: V.COLOR.mag, efimero: false, menciones: { parse: [] }, sinVincular: true, dentro, filas: [
    { type: 1, components: [{ type: 3, custom_id: 'pg:sel', placeholder: '🔔 Marca tus avisos', min_values: 0, max_values: PINGS.length,
      options: PINGS.map((p) => ({ label: p.n, value: p.id, description: p.d, emoji: { name: p.e } })) }] },
    [V.boton('Listo', 'pg:ok', 3, { emoji: { name: '✅' } }), V.boton('Ver los míos', 'pg:ver', 2, { emoji: { name: '👀' } })],
  ] });
}

/** Lo que cambia para quedar con `elegidos`: `{poner, sacar}` (sólo roles de la lista). Pura. */
export function cambios(tiene, elegidos) {
  const ids = new Set(PINGS.map((p) => p.id));
  const t = new Set((tiene || []).filter((r) => ids.has(String(r))));
  const e = new Set((elegidos || []).filter((r) => ids.has(String(r))));
  return { poner: [...e].filter((r) => !t.has(r)), sacar: [...t].filter((r) => !e.has(r)) };
}

const nombres = (ids) => PINGS.filter((p) => ids.includes(p.id)).map((p) => p.e + ' ' + p.n);
export const misTxt = (roles) => {
  const xs = nombres((roles || []).map(String));
  return xs.length ? '🔔 **Tus avisos:** ' + xs.join(' · ') : '🔕 No tienes ningún aviso marcado todavía.';
};

async function rol(env, quien, r, metodo) {
  const x = await fetch(`${DC}/guilds/${GUILD}/members/${quien}/roles/${r}`, { method: metodo,
    headers: { Authorization: 'Bot ' + env.DISCORD_TOKEN, 'User-Agent': UA, 'X-Audit-Log-Reason': 'Panel de avisos de DRA' } });
  return x.ok;
}

/** 🎛️ Un toque en el panel: `que` es `sel`, `ok` o `ver`. Devuelve el texto (efímero) para quien tocó. */
export async function accion(env, i, que) {
  const quien = String((i.member && i.member.user && i.member.user.id) || '');
  const roles = ((i.member && i.member.roles) || []).map(String);
  if (String(i.guild_id || '') !== GUILD) return 'Este panel es de DRA.';
  if (que === 'ver') return misTxt(roles);
  if (que === 'sel') {
    const { poner, sacar } = cambios(roles, ((i.data && i.data.values) || []).map(String));
    let mal = 0;
    for (const r of poner) mal += !(await rol(env, quien, r, 'PUT'));
    for (const r of sacar) mal += !(await rol(env, quien, r, 'DELETE'));
    const quedan = roles.filter((r) => !sacar.includes(r)).concat(poner);
    return (mal ? '⚠️ No pude cambiar ' + mal + ': prueba de nuevo.\n' : '✅ Guardado.\n') + misTxt(quedan)
      + '\n-# Cuando estés conforme, toca **✅ Listo**.';
  }
  if (que === 'ok') {
    if (!roles.includes(ROL_ELEGIR)) return '✅ Ya estaba listo. ' + misTxt(roles);
    const bien = await rol(env, quien, ROL_ELEGIR, 'DELETE');
    return bien ? '✅ ¡Listo! Ya tienes tus avisos y este canal se cierra para ti.\n' + misTxt(roles) : '⚠️ No pude cerrarlo: prueba de nuevo.';
  }
  return 'Ese botón ya no anda.';
}
