// 👤 LO QUE DISCORD MUESTRA DE UNA CUENTA, PARA RESOLVER UN CASO (29/12/2026). Dlx: «en Discord nos aparece su apodo, su username, en qué
// servidores está y su apodo en cada servidor, y su imagen». El bot está en todos los servidores de la Liga, así que lo pregunta él y el
// staff lo ve en el Dashboard, sin salir del caso.
//
// · Sólo lee, y sólo de los servidores de la Liga (el mapa `guilds` que deja el vigía). No se guarda nada: se pregunta al abrir.
// · De a seis: todo el bot comparte el tope de Discord (50 pedidos por segundo) y el vigía corre al mismo tiempo.
// · Sin el número de cuenta en ningún texto. `id` viaja sólo para poder abrir otra cuenta de los resultados.
// · Son hechos, no una respuesta: quién es quién lo decide una persona (CLAUDE.md, «la identidad no se interpreta»).
const DC = 'https://discord.com/api/v10';
const CDN = 'https://cdn.discordapp.com';
export const DE_A = 6;
export const idBien = (x) => (/^\d{15,22}$/.test(String(x || '')) ? String(x) : '');
const hash = (h) => (/^(a_)?[0-9a-f]{32}$/.test(String(h || '')) ? String(h) : '');
const corto = (s, n) => String(s || '').trim().slice(0, n);
/** Cuándo se creó la cuenta: viene adentro de su número */
export const creada = (id) => { try { return Number(BigInt(id) >> 22n) + 1420070400000; } catch (e) { return 0; } };
const foto = (id, h) => (hash(h) ? `${CDN}/avatars/${id}/${hash(h)}.webp?size=256` : '');

/** `{ usuario, nombre, av, creada, sv: [{ sv, n, desde, av }], mal }`: `n` es su apodo ahí ('' = usa el de su cuenta) y `mal`, a cuántos
 *  servidores no se les pudo preguntar. `null` si Discord no conoce esa cuenta. `pedir(ruta)` hace el pedido con la clave del bot */
export async function cuentaDe(id, guilds, pedir) {
  const gs = Object.entries(guilds || {}).filter(([, g]) => idBien(g));
  const sv = [];
  let u = null, mal = 0;
  for (let i = 0; i < gs.length; i += DE_A) {
    await Promise.all(gs.slice(i, i + DE_A).map(async ([s, g]) => { // eslint-disable-line no-await-in-loop
      try {
        const r = await pedir(`${DC}/guilds/${g}/members/${id}`);
        if (r.status !== 200) { if (r.status !== 404) mal += 1; return; }
        const m = await r.json();
        if (!m || !m.user) { mal += 1; return; }
        u = u || m.user;
        sv.push({ sv: s, n: corto(m.nick, 40), desde: Date.parse(m.joined_at || '') || 0,
          av: hash(m.avatar) ? `${CDN}/guilds/${g}/users/${id}/avatars/${hash(m.avatar)}.webp?size=128` : '' });
      } catch (e) { mal += 1; }
    }));
  }
  // en ninguno de los nuestros: Discord igual dice cómo se llama
  if (!u) {
    try { const r = await pedir(`${DC}/users/${id}`); if (r.status === 200) u = await r.json(); else if (r.status !== 404) mal += 1; } catch (e) { mal += 1; }
  }
  if (!u || !u.id) return mal ? { mal, sv: [] } : null;
  return { usuario: corto(u.username, 40), nombre: corto(u.global_name, 40), av: foto(id, u.avatar), creada: creada(id), bot: !!u.bot, mal,
    sv: sv.sort((a, b) => (a.desde || 9e15) - (b.desde || 9e15)) };
}

/** Quién se llama así en un servidor: Discord busca por el principio del usuario o del apodo. Hasta 6, sin bots */
export async function buscarEn(g, q, pedir) {
  const r = await pedir(`${DC}/guilds/${g}/members/search?query=${encodeURIComponent(q)}&limit=8`);
  if (r.status !== 200) return null;
  const ms = await r.json();
  return (Array.isArray(ms) ? ms : []).filter((m) => m && m.user && !m.user.bot).slice(0, 6).map((m) => ({ id: String(m.user.id), usuario: corto(m.user.username, 40),
    nombre: corto(m.nick || m.user.global_name || m.user.username, 40), av: foto(String(m.user.id), m.user.avatar), desde: Date.parse(m.joined_at || '') || 0 }));
}
