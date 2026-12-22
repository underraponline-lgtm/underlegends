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
import * as DR from './dragon.js';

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
//: 🎭 el perfil (Dlx, 15/12/2026: «en ese canal también agrega otros roles, por ejemplo perfil»): se marcan y se cambian
export const PERFIL = [
  { id: '1054571965781921834', n: 'Freestyler', e: '🎤', d: 'Rapeas improvisado' },
  { id: '1562354307121020999', n: 'Competidor', e: '⚔️', d: 'Compites en los eventos de la Liga' },
  { id: '1140814925174939710', n: 'M.C', e: '🎵', d: 'Maestro de ceremonias' },
  { id: '1091123417664733296', n: 'Rapero', e: '🧢', d: 'Escribes y grabas tus temas' },
  { id: '858485142981181440', n: 'Beatmaker', e: '🎹', d: 'Haces beats' },
  { id: '1091123112562667642', n: 'Artista', e: '🎧', d: 'Haces música o arte' },
  { id: '841054967443357708', n: 'Fanático', e: '💞', d: 'Te gusta mirar y apoyar' },
];
//: y hombre o mujer: SE ELIGE UNA VEZ, sólo si todavía no tiene ninguno (Dlx: «solamente este acepta si es que ya no lo tiene»)
export const GENERO = [{ id: '1519722462986899507', n: 'Hombre', e: '👨' }, { id: '1519722533841145956', n: 'Mujer', e: '👩' }];
const DC = 'https://discord.com/api/v10';
const UA = 'DiscordBot (https://underlegends.pages.dev, 1)';

/** 🎛️ El panel (V2, público y fijo): el banner, el menú y «Listo». Pura. */
export function panelMsg() {
  const menu = (id, ph, min, max, xs) => V.fila({ type: 3, custom_id: id, placeholder: ph, min_values: min, max_values: max,
    options: xs.map((p) => Object.assign({ label: p.n, value: p.id, emoji: { name: p.e } }, p.d ? { description: p.d } : {})) });
  return DR.panel(DR.COL.avisos, [DR.im('p_avisos', 'Qué quieres saber'),
    V.T('## Tú eliges qué te suena\nMarca sólo lo que te interesa: lo que no marques, **no te llega**.\n**⚔️\u00a0Eventos**  **🎤\u00a0Cyphers**  **🎲\u00a0Dinámicas**'), DR.AIRE,
    menu('pg:sel', '🔔 Marca tus avisos', 0, PINGS.length, PINGS),
    menu('pg:perfil', '🎭 Tu perfil', 0, PERFIL.length, PERFIL),
    menu('pg:genero', '👤 Hombre o mujer (una sola vez)', 1, 1, GENERO),
    DR.im('c_avisos'),
    V.fila(V.boton('Listo', 'pg:ok', 3, { emoji: { name: '✅' } }), V.boton('Ver los míos', 'pg:ver', 2, { emoji: { name: '👀' } })),
    V.T('-# Al tocar Listo, este canal se cierra para ti.')]);
}

/** Lo que cambia para quedar con `elegidos`: `{poner, sacar}` (sólo roles de la lista). Pura. */
/** 🗒️ Quién usó el panel (para que el @everyone diario no le vuelva a sonar: bot/avisos_diario.py le saca el rol temporal
 *  antes de cada uno). Una fila por persona, en el objeto. */
export function usoTablas(sql) {
  sql.exec('CREATE TABLE IF NOT EXISTS pings_uso (quien TEXT PRIMARY KEY, t INTEGER NOT NULL) WITHOUT ROWID');
}
export function anotarUso(o, quien, ahora = Date.now()) {
  if (!/^[0-9]{15,22}$/.test(String(quien || ''))) return false;
  usoTablas(o.sql);
  o.sql.exec('INSERT OR IGNORE INTO pings_uso (quien, t) VALUES (?, ?)', String(quien), ahora);
  return true;
}
export const usaron = (o) => { usoTablas(o.sql); return o.sql.exec('SELECT quien FROM pings_uso').toArray().map((f) => f.quien); };
//: para «olvidarme»
export const TABLAS_QUIEN = ['pings_uso'];

export function cambios(tiene, elegidos, lista = PINGS) {
  const ids = new Set(lista.map((p) => p.id));
  const t = new Set((tiene || []).filter((r) => ids.has(String(r))));
  const e = new Set((elegidos || []).filter((r) => ids.has(String(r))));
  return { poner: [...e].filter((r) => !t.has(r)), sacar: [...t].filter((r) => !e.has(r)) };
}

const nombres = (ids, lista = PINGS) => lista.filter((p) => ids.includes(p.id)).map((p) => p.e + ' ' + p.n);
export const misTxt = (roles) => {
  const r = (roles || []).map(String);
  const xs = nombres(r), pf = nombres(r, PERFIL.concat(GENERO));
  return (xs.length ? '🔔 **Tus avisos:** ' + xs.join(' · ') : '🔕 No tienes ningún aviso marcado todavía.')
    + (pf.length ? '\n🎭 **Tu perfil:** ' + pf.join(' · ') : '');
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
  if (que === 'genero') {
    const ya = GENERO.find((g) => roles.includes(g.id));
    if (ya) return '👤 Ya elegiste **' + ya.n + '**: se elige una sola vez. Si fue un error, pídeselo al staff.';
    const g = GENERO.find((x) => x.id === String(((i.data && i.data.values) || [])[0] || ''));
    if (!g) return 'Elige una opción del menú.';
    return (await rol(env, quien, g.id, 'PUT')) ? '✅ Listo: **' + g.e + ' ' + g.n + '**.' : '⚠️ No pude: prueba de nuevo.';
  }
  if (que === 'sel' || que === 'perfil') {
    const lista = que === 'perfil' ? PERFIL : PINGS;
    const { poner, sacar } = cambios(roles, ((i.data && i.data.values) || []).map(String), lista);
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
