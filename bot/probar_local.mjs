/**
 * Prueba el Worker SIN Discord, SIN Cloudflare y SIN credenciales.
 *
 *   node bot/probar_local.mjs
 *
 * ⚠️ POR QUÉ EXISTE. Discord no dice por qué rechaza una URL: dice «no se pudo
 * verificar» y nada más. Y la firma falla en silencio por dos motivos que se
 * parecen —verificar sobre el body ya parseado, o contestar 200 a una firma
 * mala—, así que sin esto la única forma de encontrarlos es a ciegas, cambiando
 * cosas y volviendo a pegar la URL.
 *
 * Acá se genera un par de claves de mentira, se firma un PING como lo firma
 * Discord, y se le pasa al mismo `fetch` que va a correr en producción.
 *
 * Es el mismo criterio que herramientas/puedo_generar.py: **correr la cosa de
 * verdad**, porque los dos errores de arriba pasan la lectura del código.
 */
import { webcrypto } from 'node:crypto';
// El canal de verificación, para no repetirlo en las pruebas: si cambia en el
// Worker, cambia acá solo. Es la única constante del Worker que estas pruebas
// leen directo — el resto entra por la puerta, como lo haría Discord.
import { VERIFICA } from './worker.js';
// el número de la app de Discord: `discordDe()` sólo acepta permisos suyos (revisión del 03/10/2026)
import { APP_ID, DUENO } from './avisos.js';
// ✅ el Miembro de DRA sale de la tabla del panel (bot/verificar_dc.js) también en la página: ver bot/verificar_web.js
import { ROL_MIEMBRO as MIEMBRO_DRA } from './verificar_dc.js';
// 🧱 el texto que se ve de un mensaje V2 (los Text Display) y las piezas de un tipo, en cualquier nivel (20/11/2026)
import { textoV2 as TX, piezas as PZ, medir as MEDIR, mensaje as MSJ, pideVincular, URL_VINCULAR, MARCA } from './vista.js';
// 👣 las direcciones se comparan sin su `?de=dc-…` (25/12/2026): la marca la mira pasos_prueba.mjs
MARCA.si = false;
// lo que contesta Discord con un permiso: `/oauth2/@me` trae de qué app es y quién es; lo demás, el usuario solo
const comoDiscord = (url, u, app = APP_ID) => new Response(JSON.stringify(String(url).endsWith('/oauth2/@me')
  ? { application: { id: app }, user: u } : u), { status: 200 });
if (!globalThis.crypto) globalThis.crypto = webcrypto;

const { default: worker } = await import('./worker.js');

const hex = (b) => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');

// Un par Ed25519 de mentira: hace de "la app de Discord".
const par = await crypto.subtle.generateKey('Ed25519', true, ['sign', 'verify']);
const CLAVE_PUBLICA = hex(await crypto.subtle.exportKey('raw', par.publicKey));
// Un KV de mentira, con lo mismo que escribe bot/subir_datos.py.
// ⚠️ Sin esto el Worker revienta en la primera lectura -- y en produccion eso
// pasaria recien cuando alguien usa /card, no al desplegar.
const KV_FALSO = {
  // ⚠️ `sv` es DONDE ESTA y `svp` DONDE JUGO. Konan juega en TWR: su
  // `servidor.webp` lleva su puesto ahi, y las `sv-<codigo>` no.
  'p:konan':  JSON.stringify({ n: 'Konan', sv: 'TWR', svp: 'TWR', cc: 'ar', ev: 95 }),
  // ⚠️ UNA PERSONA APARTE PARA EL PUESTO, y no reusar a Konan. Konan es el
  // fixture de media docena de pruebas que dependen de que le FALTEN
  // servidores —la BLOQUEADA, la invitación—; darle los nueve las rompe
  // todas. «Veterano» es alguien del pool con todo subido, que es el caso que
  // hay que probar acá.
  'p:veterano': JSON.stringify({ n: 'Veterano', sv: 'DRA', svp: 'TWR', cc: 'ar', ev: 50,
                                 cs: ['temporada', 'competitivo', 'servidor', 'pais'],
                                 svs: ['DRA', 'FFA'],
                                 svc: ['DRA', 'EFA', 'FFA', 'FRZ', 'FTN', 'SR',
                                       'TFC', 'TWR', 'URBF'] }),
  'p:mingo':  JSON.stringify({ n: 'Mingo', sv: 'DRA', svp: 'DRA', cc: 'ar', ev: 4 }),
  // 🏟️ quien juega dos ligas (27/10/2026): `lg` = [[liga, nombre, sello, ovr, puesto]], la mejor primero
  'p:ligero': JSON.stringify({ n: 'Ligero', sv: 'DRA', svp: 'DRA', cc: 'pe', ev: 3, cs: ['temporada', 'competitivo', 'servidor', 'pais'],
                               lg: [['fms-peru', 'FMS Perú', 'aaa111', 76, 4], ['fzl', 'FZ League', 'bbb222', 34, 8]] }),
  // ⚠️ Mark es el caso de verdad: no tiene pais, asi que no tiene carta de
  // Pais. Su `cs` no la lleva, y el bot no puede dibujarle ese boton.
  'p:mark':   JSON.stringify({ n: 'Mark', sv: 'TFC', svp: 'TFC', cc: '', ev: 8,
                               cs: ['temporada', 'competitivo', 'servidor'] }),
  // ⚠️ DRAKO ES EL CASO DE LOS 331, y es distinto de todos los de arriba: NO
  // compitió, así que no tiene `servidor.webp` — tiene `sv-dra` y `sv-ffa` y
  // nada más. `cs:['servidor']` está para que el botón aparezca; si de ahí se
  // dedujera la URL, le saldría un hueco. Por eso manda `svc`.
  'p:drako':  JSON.stringify({ n: 'Lil Drako', sv: 'DRA', svp: '', cc: '', ev: 0,
                               cs: ['servidor'], svc: ['DRA', 'FFA'],
                               svs: ['DRA', 'FFA'],
                               bl: ['temporada', 'competitivo'] }),
  // ⚠️ IGUAL QUE VETERANO PERO **SIN LA COMPETITIVA**. Desde el
  // 22/09 `/card` abre en Competitivo cuando está desbloqueada, así
  // que para probar en qué SERVIDOR abre la Servidor hace falta
  // alguien que caiga en la Servidor. Sin esto, los dos tests de
  // «el puesto en la carta de Servidor» dejaban de mirar la Servidor.
  'p:jugador': JSON.stringify({ n: 'Jugador', sv: 'DRA', svp: 'TWR', cc: 'ar', ev: 6,
                                cs: ['temporada', 'servidor'],
                                svs: ['DRA', 'FFA'],
                                svc: ['DRA', 'EFA', 'FFA', 'FRZ', 'FTN', 'SR',
                                      'TFC', 'TWR', 'URBF'] }),
  // 🔴 EL QUE SE VERIFICO RECIEN: ESTA EN KV Y NO TIENE NINGUN DIBUJO.
  // `cs: []` **presente y vacio**, que no es lo mismo que `cs` ausente —
  // ese vale por «las cuatro», y Konan lo prueba tres bloques mas abajo.
  // El Worker junto los dos casos el 22/09/2026 y contestaba «esperá» a
  // todo el que viniera de KV viejo: 29 pruebas en rojo. Los dos fixtures
  // tienen que existir o la distincion se puede borrar sin que nada avise.
  'p:recien': JSON.stringify({ n: 'Recien', sv: 'DRA', svp: '', cc: 'ar', ev: 0,
                               cs: [], svc: [], svs: [] }),
  'd:999111': 'konan',
  'd:999222': 'drako',
  'd:999333': 'veterano',
  'd:999555': 'jugador',
  'd:999666': 'recien',
  // 🔑 LAS LIBRES (Dlx, 29/09/2026, «Dale»): en la Lista, jugó, y NO pasa el
  // portón. Tiene la Temporada y la Servidor; su ID va en `dn:`, que lee sólo
  // la carta, y no en `d:`, que abre la cuenta. Lo escribe `subir_datos.py`.
  'p:libre': JSON.stringify({ n: 'Libre', sv: 'FFA', svp: 'FFA', cc: 'cl', ev: 2, nv: 1,
                              cs: ['temporada', 'servidor'], svs: ['FFA'],
                              svc: ['FFA'] }),
  'dn:999777': 'libre',
};
// ⚠️ `meta` va aparte y es MUTABLE porque `svs` es lo que enciende las cartas
// de los otros servidores cuando el pipeline las sube. Hay que poder probar
// los dos lados: sin el servidor en la lista el menú ofrece la invitación, y
// con él, la carta.
const META = {
  sello: '202609170400', gente: 138, req_competitivo: 10, svs: [],
  // los requisitos viajan a KV para que /help no pueda mentir
  // el bot solo esta en DRA y FFA: en los otros siete no puede saber
  // quien es miembro, y por eso no invita
  bot_en: ['DRA', 'FFA'],
  req: { temporada: { n: 1, que: 'PARTICIPACIÓN' },
         competitivo: { n: 10, que: 'EVENTOS' },
         pais: { n: 1, que: 'PAÍS ASIGNADO' } },
};
// ⚠️ EL WORKER AHORA ESCRIBE (anota a los desconocidos en `reg:<id>`), así que
// el KV de mentira necesita `put`. Se guarda lo escrito en PUESTO para poder
// afirmarlo, y `get` lo consulta primero para que el dedup se pueda probar.
const PUESTO = {};
const env = {
  DISCORD_PUBLIC_KEY: CLAVE_PUBLICA,
  KV: {
    get: async (k) => (k === 'meta' ? JSON.stringify(META)
                                    : (k in PUESTO ? PUESTO[k]
                                    : (k in KV_FALSO ? KV_FALSO[k] : null))),
    put: async (k, v) => { PUESTO[k] = v; },
    // ⚠️ `delete` FALTABA, y no era cosmético: el `/numeral mostrar:True` de antes lo llamaba
    // para borrar la preferencia. Sin él en el mock, el comando reventaba acá
    // y hubiera reventado igual en producción sin que nadie se enterara hasta
    // que alguien quisiera volver a mostrar su puesto.
    delete: async (k) => { delete PUESTO[k]; },
  },
};

// Los guild_id de verdad, de datos/servidores.json.
const G = { FFA: '1468472442925092958', DRA: '841017460341604382', AJENO: '55555' };

// ⚠️ EL RELOJ ES DE MENTIRA, Y ES LO QUE HACE PROBABLE EL FRENO AL SPAM.
// El freno cuenta cuántas veces alguien pidió algo en los últimos N segundos,
// y este archivo corre entero en menos de uno: sin esto, las pruebas de más
// abajo gastarían las ranuras de las de más arriba y fallarían por el orden
// en que están escritas, no por lo que miden. Con el reloj en la mano cada
// petición "pasa" un minuto salvo cuando se pide lo contrario.
let RELOJ = Date.now();
Date.now = () => RELOJ;

// Lo que el Worker manda por su cuenta después de contestar (la invitación).
let SEGUIMIENTOS = [];
// 🧱 TODO LO QUE CONTESTA Y EDITA EL WORKER, PARA AUDITARLO AL FINAL (20/11/2026): los topes de Discord y las reglas de la
// forma (`medir()` de bot/vista.js) sobre cada mensaje, no sobre los que una prueba se acordó de mirar
const AUDITADOS = [];
// Los links reales de la tabla, para devolverlos después de las pruebas.
let ORIGINAL_INVITA = [];
globalThis.fetch = async (url, opc) => {
  SEGUIMIENTOS.push({ url: String(url), cuerpo: JSON.parse(opc.body) });
  const c = SEGUIMIENTOS[SEGUIMIENTOS.length - 1].cuerpo;
  if (/\/webhooks\//.test(String(url)) && c && Array.isArray(c.components)) AUDITADOS.push({ de: 'seguimiento', tipo: 0, msg: c });
  return new Response('{}', { status: 200 });
};
// ⚠️ `ctx` no existe en las pruebas si no se lo pasa, y el Worker lo usa para
// waitUntil. Acá además se guardan las promesas para poder esperarlas.
const pendientes = [];
const ctx = { waitUntil: (p) => pendientes.push(p) };
const esperarSeguimientos = async () => { await Promise.all(pendientes.splice(0)); };

async function firmar(cuerpo, ts) {
  const s = await crypto.subtle.sign(
    'Ed25519', par.privateKey, new TextEncoder().encode(ts + cuerpo));
  return hex(s);
}

async function pedir(objeto, { romperFirma = false, romperCuerpo = false,
                               seguido = false } = {}) {
  // `seguido` = sin dejar pasar tiempo, o sea a propósito contra el freno.
  RELOJ += seguido ? 5 : 60000;
  const cuerpo = JSON.stringify(objeto);
  const ts = String(Math.floor(Date.now() / 1000));
  let sig = await firmar(cuerpo, ts);
  if (romperFirma) sig = sig.replace(/^../, sig.startsWith('00') ? '11' : '00');
  // ⚠️ El caso que importa: firma válida para OTRO cuerpo. Es exactamente lo
  // que pasa si alguien parsea y vuelve a serializar antes de verificar.
  const enviado = romperCuerpo ? cuerpo.replace('}', ' }') : cuerpo;
  const r = await worker.fetch(new Request('https://x/', {
    method: 'POST',
    headers: { 'x-signature-ed25519': sig, 'x-signature-timestamp': ts },
    body: enviado,
  }), env, ctx);
  let cuerpoResp = null;
  try { cuerpoResp = JSON.parse(await r.clone().text()); } catch { /* texto */ }
  if (cuerpoResp && cuerpoResp.type !== 9 && cuerpoResp.data && Array.isArray(cuerpoResp.data.components)) {
    AUDITADOS.push({ de: String((objeto.data && (objeto.data.name || objeto.data.custom_id)) || '?'), tipo: cuerpoResp.type, msg: cuerpoResp.data });
  }
  return { status: r.status, json: cuerpoResp };
}

// ── Las pruebas ───────────────────────────────────────────────────────────
let mal = 0;
const ok = (nombre, cond, detalle = '') => {
  console.log(`  ${cond ? '✅' : '❌'}  ${nombre}${detalle ? '   ' + detalle : ''}`);
  if (!cond) mal++;
};

// ⚡ EL BORDE DE VERDAD (09/11/2026): el proxy de Pages guarda con la API de caché (`delBorde()` en paginas/_worker.js) y
// no con `cf.cacheTtl`, que a un Worker de workers.dev no le guardaba nada. Esto pide dos veces la misma ruta con un
// caché de mentira: la segunda no tiene que llegar al Worker, el borde guarda `ttl` y el navegador ve lo de siempre
const cacheFalso = () => {
  const m = new Map();
  const c = { ttl: {}, async match(r) { const x = m.get(r.url); return x ? x.clone() : undefined; },
    async put(r, resp) { c.ttl[r.url] = resp.headers.get('cache-control'); m.set(r.url, resp.clone()); } };
  return c;
};
const enBorde = async (proxy, envP, ruta) => {
  const c = cacheFalso();
  const antesC = globalThis.caches;
  globalThis.caches = { default: c };
  let pedidos = 0;
  const f0 = globalThis.fetch;
  globalThis.fetch = async (u, o) => { pedidos++; return f0(u, o); };
  try {
    const a = await proxy.fetch(new Request('https://underlegends.pages.dev' + ruta), envP);
    const b = await proxy.fetch(new Request('https://underlegends.pages.dev' + ruta), envP);
    const cc = Object.values(c.ttl)[0] || '';
    return { pedidos, ttl: Number((/max-age=(\d+)/.exec(cc) || [])[1] || 0), navegador: a.headers.get('cache-control'),
      igual: (await a.text()) === (await b.text()) && b.headers.get('cache-control') === a.headers.get('cache-control'),
      clave: Object.keys(c.ttl)[0] || '' };
  } finally { globalThis.fetch = f0; globalThis.caches = antesC; }
};

console.log('\nEL WORKER, SIN DISCORD Y SIN CLOUDFLARE\n');

{
  const r = await pedir({ type: 1 });
  ok('un PING firmado devuelve PONG', r.status === 200 && r.json?.type === 1,
     `status ${r.status}, type ${r.json?.type}`);
}
{
  const r = await pedir({ type: 1 }, { romperFirma: true });
  ok('una firma INVÁLIDA devuelve 401', r.status === 401,
     `status ${r.status}` + (r.status === 200
       ? '  ← Discord rechaza la URL aunque el PONG esté bien' : ''));
}
{
  const r = await pedir({ type: 1 }, { romperCuerpo: true });
  ok('firma válida para OTRO cuerpo devuelve 401', r.status === 401,
     `status ${r.status}` + (r.status === 200
       ? '  ← es el bug de parsear antes de verificar' : ''));
}
{
  const r = await worker.fetch(new Request('https://x/', {
    method: 'POST', body: '{"type":1}',
  }), env);
  ok('sin cabeceras de firma devuelve 401', r.status === 401, `status ${r.status}`);
}
{
  const r = await pedir({
    type: 2, guild_id: '123456789', data: { name: 'ping' },
  });
  const d = r.json?.data;
  ok('/ping contesta un mensaje', r.status === 200 && r.json?.type === 4);
  ok('/ping es EFÍMERO', (d?.flags & (1 << 6)) !== 0,
     `flags ${d?.flags}` + (d?.flags ? '' : '  ← lo vería todo el canal'));
  ok('/ping nombra el servidor', (TX(d) || '').includes('123456789'));
}
{
  const r = await pedir({ type: 2, data: { name: 'noexiste' } });
  ok('un comando desconocido no revienta', r.status === 200 && r.json?.type === 4);
}
{
  const r = await worker.fetch(new Request('https://x/'), env);
  ok('GET responde algo legible', r.status === 200);
}

// ── /card y los componentes ───────────────────────────────────────────────
const V2 = 1 << 15, EF = 1 << 6;
const galeria = (c) => (c || []).find(x => x.type === 12);
const filas   = (c) => (c || []).filter(x => x.type === 1);
// ⚠️ LOS BOTONES DE CARTA SON LOS QUE TIENEN `custom_id`. En la misma fila
// va la campana de avisos, que es un link (estilo 5) y no una carta: si se
// contara, «son cuatro botones» daría cinco y «todos apagados» mentiría,
// porque un link no vence y no se apaga.
const filaBotones = (c) => filas(c).find(f => f.components[0].type === 2);
const botones = (c) => { const f = filaBotones(c);
                         return f ? f.components.filter(b => b.custom_id) : []; };
const campana = (c) => { const f = filaBotones(c);
                         return f ? f.components.find(b => b.style === 5) : null; };
const select  = (c) => { const f = filas(c).find(f => f.components[0].type === 3);
                         return f ? f.components[0] : null; };

console.log('\nLA CARTA\n');

{
  const r = await pedir({ type: 2, guild_id: '1', member: { user: { id: '999111' } },
    data: { name: 'card', options: [{ name: 'nombre', value: 'Konan' }] } });
  const d = r.json?.data, c = d?.components;
  ok('/card contesta', r.status === 200 && r.json?.type === 4);
  // ⚠️ Sin este flag Discord ignora `components` y manda un mensaje vacío.
  ok('lleva el flag Components V2', (d?.flags & V2) !== 0, `flags ${d?.flags}`);
  // ⚠️ LA CARTA ES PUBLICA desde el 17/09/2026: la ve todo el canal.
  ok('la carta NO es efímera', (d?.flags & EF) === 0, `flags ${d?.flags}`);
  // ⚠️ El flag V2 DESACTIVA content y embeds: si van, Discord rechaza el body.
  ok('NO manda content ni embeds', !TX(d) && !d?.embeds,
     (TX(d) || d?.embeds) ? '← el flag V2 los prohíbe' : '');
  ok('trae una galería con la imagen', !!galeria(c)?.items?.[0]?.media?.url,
     galeria(c)?.items?.[0]?.media?.url || '');
  // ⚠️ ABRE EN LA SERVIDOR AUNQUE TENGA LA COMPETITIVA. Konan tiene 95
  // eventos, o sea que el 16/09 esto abría en Competitivo. Dlx lo cambió el
  // 17/09: la Servidor es la default para todos, siempre.
  ok('abre SIEMPRE en la Servidor', (galeria(c)?.items?.[0]?.media?.url || '').includes('/servidor.webp'),
     galeria(c)?.items?.[0]?.media?.url || '');
  ok('son cuatro botones', botones(c).length === 4);
  const act = botones(c).filter(b => b.disabled);
  ok('exactamente UNO apagado', act.length === 1, act.map(b=>b.label).join());
  ok('el apagado es el de la carta activa', act[0]?.label === 'Servidor');
  ok('el apagado va GRIS (estilo 2)', act[0]?.style === 2, `estilo ${act[0]?.style}`);
  ok('los otros tres NO son grises', botones(c).filter(b=>!b.disabled).every(b=>b.style===1),
     'si todos fueran grises, la única diferencia sería la opacidad');
  ok('y con la Servidor activa VIENE el menú', select(c) !== null);
  // 🔔 decidido el 21/09: el permiso se pide donde ya están
  const cp = campana(c);
  ok('abajo va la campana de avisos', !!cp, cp ? cp.label : 'no está');
  ok('y es un LINK al hub, no un botón que gaste interacción',
     cp?.type === 2 && cp?.style === 5 && !cp?.custom_id &&
     // la Liga vive en /freestyle-rap desde el 01/10/2026 (ver `rutaLG()` en web/montar.py)
     cp?.url === 'https://underlegends.pages.dev/freestyle-rap/avisos', cp?.url || '');
  ok('la fila no pasa de cinco', (filaBotones(c)?.components || []).length <= 5);
}

{
  // 🏟️ LA CARTA DE LIGA: el botón sólo a quien tiene alguna, abre la mejor, y con más de una el menú
  const r = await pedir({ type: 3, guild_id: G.FFA, data: { custom_id: 'c:ligero:liga:999111' }, member: { user: { id: '999111' } } });
  const c = r.json?.data?.components;
  const u = galeria(c)?.items?.[0]?.media?.url || '';
  ok('la carta de liga abre la MEJOR', u.includes('/ligero/liga-fms-peru.webp?v=aaa111'), u);
  const sl = select(c);
  ok('con dos ligas, el menú de ligas', !!sl && sl.custom_id === 'l:ligero::999111' && sl.options.length === 2, JSON.stringify(sl || {}).slice(0, 120));
  ok('la mejor va elegida', !!sl && sl.options[0].default === true && sl.options[1].default === false);
  ok('con «Liga», la fila no pasa de cinco', (filaBotones(c)?.components || []).length <= 5);
  ok('el botón «Liga» está, apagado porque es la que ves',
     (filaBotones(c)?.components || []).some((b) => b.label === 'Liga' && b.disabled));
  const r2 = await pedir({ type: 3, guild_id: G.FFA, data: { custom_id: 'l:ligero::999111', values: ['fzl'] }, member: { user: { id: '999111' } } });
  const u2 = galeria(r2.json?.data?.components)?.items?.[0]?.media?.url || '';
  ok('el menú cambia a la elegida', r2.json?.type === 7 && u2.includes('/ligero/liga-fzl.webp?v=bbb222'), u2);
  const r3 = await pedir({ type: 3, guild_id: G.FFA, data: { custom_id: 'c:konan:pais:999111' }, member: { user: { id: '999111' } } });
  ok('quien no juega ligas NO tiene el botón «Liga»',
     !(filaBotones(r3.json?.data?.components)?.components || []).some((b) => b.label === 'Liga'));
  const r4 = await pedir({ type: 3, guild_id: G.FFA, data: { custom_id: 'c:konan:liga:999111' }, member: { user: { id: '999111' } } });
  ok('un botón «Liga» de alguien sin carta de liga avisa, no rompe', /no tiene esa carta de liga/.test(JSON.stringify(r4.json || {})));
}

{
  // Una carta que NO es la Servidor: ahí el menú no va
  const r = await pedir({ type: 3, guild_id: G.FFA, data: { custom_id: 'c:konan:pais:999111' },
    member: { user: { id: '999111' } } });
  ok('SIN menú en las otras tres', select(r.json?.data?.components) === null);
}

{
  // Clickear el botón Servidor
  const r = await pedir({ type: 3, guild_id: G.FFA, data: { custom_id: 'c:konan:servidor:999111' }, member: { user: { id: '999111' } } });
  const c = r.json?.data?.components;
  // ⚠️ tipo 7 = pisa el MISMO mensaje. Con tipo 4 saldría uno nuevo cada click.
  ok('el botón contesta con ACTUALIZAR (7)', r.json?.type === 7, `type ${r.json?.type}`);
  ok('ahora SÍ aparece el menú', select(c) !== null);
  // (tres filas: las cartas, el menú y la del Inventario, 26/10/2026)
  ok('el menú va en su propia fila', filas(c).length === 3 && filas(c).some((f) => f.components.length === 1 && f.components[0].type === 3),
     'un select no comparte Action Row con botones');
  const inv = filas(c).map((f) => f.components[0]).find((b) => b.style === 5 && /inventario\/servidor$/.test(b.url || ''));
  ok('y abajo, «Personalizar la tuya» abre el Inventario en esa carta', !!inv && /Personalizar/.test(inv.label), inv && inv.url);
  // ⚠️ CUÁNTOS, DE LA TABLA Y NO ESCRITO: eran nueve hasta FFS (28/09/2026). 🚪 Menos los que no son de la Liga
  // (`fuera`: TFC y EFA, Dlx 04/10/2026), que no salen
  // (y desde el 05/10/2026 TWR, FTN y FRZ: el bot no está ahí). ⚠️ SALVO EL QUE SE ESTÁ MOSTRANDO: Konan tiene su
  // carta de la pre-temporada en TWR, y esa opción se queda para que el menú la marque y se pueda volver
  // 🎙️ y sin los que no tienen carta de Servidor (`sinCarta`: FDS, Tier 3, 20/10/2026)
  const deLaLiga = (await import('./worker.js')).SERVIDORES.filter((s) => !s.fuera && !s.sinCarta);
  const opts = select(c)?.options || [];
  ok('lista todos los servidores de la Liga, más el que se está mostrando',
     opts.length === deLaLiga.length + 1 && opts.some((o) => o.value === 'TWR' && o.default),
     `${opts.length} de ${deLaLiga.length} + TWR`);
  // 🌀 FRZ entró a la Liga el 14/10/2026 (Dlx: «asegurate que sea bien integrado a la Liga Global»): ahora sí sale
  ok('y no los que no son de la Liga (TFC, EFA, FTN); FRZ sí, desde el 14/10',
     !opts.some((o) => ['TFC', 'EFA', 'FTN'].includes(o.value)) && opts.some((o) => o.value === 'FRZ'));
  // ⚠️ EL «BLOQUEADA» VOLVIÓ, PERO SIGNIFICA OTRA COSA. El del 16/09 era un
  // requisito de eventos y se saco porque mentia. El de ahora (Dlx, 19/09)
  // dice simplemente que ESA PERSONA no tiene carta de ese servidor — que es
  // verdad y es el dato que el que mira necesita.
  ok('los que NO tienen carta dicen BLOQUEADA',
     select(c)?.options?.filter(o => !/^(TWR)$/.test(o.value))
       .every(o => o.label.includes('BLOQUEADA')) === true,
     select(c)?.options?.map(o=>o.label).join(' · '));
  ok('y el que SÍ tiene carta no lo dice',
     !select(c)?.options?.find(o=>o.value==='TWR')?.label.includes('BLOQUEADA'));
  ok('tampoco queda el texto del requisito de eventos',
     select(c)?.options?.every(o => !/Te falta/.test(o.description)) === true);
  // ⚠️ YA NO SE DICE «Tu servidor». Dlx, 19/09/2026: eliminar que una persona
  // «sea» de un servidor — el sv salia del argmax de las 7 columnas y le
  // asignaba Fontana a alguien que solo jugo en DRA.
  ok('NINGUNA opción dice «Tu servidor»',
     select(c)?.options?.every(o => !/Tu servidor/.test(o.description || '')) === true);
  ok('pero donde estás parado sí se marca, aunque esté bloqueada',
     select(c)?.options?.find(o=>o.value==='FFA')?.description?.startsWith('Estás acá'),
     select(c)?.options?.find(o=>o.value==='FFA')?.description);
  ok('el servidor actual va marcado', select(c)?.options?.filter(o=>o.default).length === 1);
  // ⚠️ TWR es el servidor de Konan -> va su carta real
  ok('en SU servidor va su carta real', (galeria(c)?.items?.[0]?.media?.url||'').includes('/konan/servidor.webp'),
     galeria(c)?.items?.[0]?.media?.url || '');
}

// ── El servidor de donde te convocaron ────────────────────────────────────
console.log('\nDE DÓNDE TE CONVOCARON\n');

{
  // ⚠️ Konan es de TWR. En FFA, y con las cartas por servidor ya subidas, su
  // /card tiene que abrir en FFA: es la regla de Dlx del 17/09.
  META.svs = ['FFA'];
  const r = await pedir({ type: 2, guild_id: G.FFA, member: { user: { id: '999111' } },
    data: { name: 'card' } });
  const c = r.json?.data?.components;
  const u = galeria(c)?.items?.[0]?.media?.url || '';
  ok('en FFA abre en la carta de FFA', u.includes('/konan/sv-ffa.webp'), u);
  ok('y el menú marca FFA', select(c)?.options?.find(o=>o.default)?.value === 'FFA');
  META.svs = [];
}
{
  // 🎙️ en un servidor sin carta de Servidor (FDS, LKR: `sinCarta`), /card abre en la Temporada (Dlx, 20/10/2026)
  const fds = (await import('./worker.js')).SERVIDORES.find((s) => s.sinCarta);
  const r = await pedir({ type: 2, guild_id: fds.guild, member: { user: { id: '999111' } }, data: { name: 'card' } });
  const u = galeria(r.json?.data?.components)?.items?.[0]?.media?.url || '';
  ok('en un servidor sin carta de Servidor abre en la Temporada', u.includes('/temporada.webp'), u);
}
{
  // ⚠️ Y SIN ESAS CARTAS CAE EN LA PROPIA, que es la única que existe hoy en
  // R2. Sin esta pregunta el menú devolvería una URL que no está: Discord
  // muestra un hueco y no avisa.
  const r = await pedir({ type: 2, guild_id: G.FFA, member: { user: { id: '999111' } },
    data: { name: 'card' } });
  const u = galeria(r.json?.data?.components)?.items?.[0]?.media?.url || '';
  ok('sin esas cartas todavía, cae en la propia', u.includes('/konan/servidor.webp'), u);
}
{
  // 🖱️ click derecho en una persona → Apps → Carta (08/10/2026): la carta de ESA persona, como `/card quien:`
  const r = await pedir({ type: 2, guild_id: G.FFA, member: { user: { id: '000000' } },
    data: { name: 'Carta', type: 2, target_id: '999111',
            resolved: { users: { '999111': { id: '999111', username: 'konan' } } } } });
  const u = galeria(r.json?.data?.components)?.items?.[0]?.media?.url || '';
  ok('click derecho → Carta trae la carta de esa persona', u.includes('/konan/'), u || JSON.stringify(r.json).slice(0, 240));
}
{
  // Un servidor que no es de la Liga (alguien metió el bot en el suyo)
  const r = await pedir({ type: 2, guild_id: G.AJENO, member: { user: { id: '999111' } },
    data: { name: 'card' } });
  const u = galeria(r.json?.data?.components)?.items?.[0]?.media?.url || '';
  ok('en un servidor ajeno usa el tuyo', u.includes('/konan/servidor.webp'), u);
}

// ── Elegir un servidor donde no estás ─────────────────────────────────────
console.log('\nLA INVITACIÓN\n');

{
  // ⚠️ SIN LINK CARGADO NO SE MANDA NINGUNA INVITACIÓN, y eso es lo primero
  // que hay que fijar: hoy `datos/servidores.json` los tiene todos vacíos.
  // La primera versión contestaba «todavía no tengo el link, pedíselo a un
  // admin», que el que lo lee no puede accionar — o sea ruido, en CADA
  // cambio de servidor.
  const r = await pedir({ type: 3, guild_id: G.FFA, application_id: 'app', token: 'tok',
    data: { custom_id: 's:konan::999111', values: ['DRA'] }, member: { user: { id: '999111' } } });
  const t = TX(r.json?.data) || '';
  ok('sin link cargado no promete nada', !/invitaci|admin/.test(t), t.slice(0, 48));
  ok('pero sí dice que la carta no está', /no tengo tu carta/.test(t), t.slice(0, 48));
}
{
  // ⚠️ CON el link cargado, la invitación ES la respuesta cuando no hay carta.
  // ⚠️ SE GUARDA LO QUE HABIA, no se restaura a ''. La primera versión dejaba
  // los dos en cadena vacía al terminar, y el día que la tabla tuvo links de
  // verdad la prueba de que las dos copias coinciden empezó a fallar — por
  // culpa de esta prueba, no de una deriva. Un test que ensucia el módulo
  // tiene que dejarlo como estaba, no como cree que estaba.
  const { SERVIDORES } = await import('./worker.js');
  ORIGINAL_INVITA = SERVIDORES.map(s => s.invita);
  SERVIDORES.find(s => s.sv === 'DRA').invita = 'https://discord.gg/prueba';
  SERVIDORES.find(s => s.sv === 'SR').invita = 'https://discord.gg/prueba2';
  const r = await pedir({ type: 3, guild_id: G.FFA, application_id: 'app', token: 'tok',
    data: { custom_id: 's:konan::999111', values: ['DRA'] }, member: { user: { id: '999111' } } });
  const d = r.json?.data;
  ok('elegir un servidor sin carta NO pisa el mensaje', r.json?.type === 4,
     `type ${r.json?.type}` + (r.json?.type === 7 ? '  ← borraría la carta pública' : ''));
  ok('y contesta con la invitación', /Entra por acá/.test(TX(d) || ''),
     (TX(d) || '').slice(0, 48));
  // ⚠️ EL LINK VIVE EN EL BOTÓN, NO EN EL TEXTO, desde el 18/09/2026. Se
  // comprueba la forma entera —estilo 5, con `url` y SIN `custom_id`— porque
  // un botón de link mal armado no falla al mandarse: Discord lo rechaza, el
  // aviso no llega, y desde acá parecería que la invitación simplemente no se
  // envió. Con `custom_id` además Discord esperaría una respuesta que nadie
  // va a dar, y la persona vería «esta interacción falló».
  const bs = PZ(d, [2, 3, 5, 6, 7, 8]);
  const link = bs.find(b => (b.url || '').includes('discord.gg/prueba'));
  ok('lleva el link, y en un botón', !!link, bs.map(b => b.label).join(' · '));
  // ⚠️ Y SOLO SI LA CARTA ES TUYA. Dlx, 19/09/2026: miraba la carta de Sombra,
  // elegia FRZ y el bot le decia «¿no estás adentro? entrá por acá» — a ÉL,
  // que sí está. El que no está en FRZ es Sombra. Le hablaba al equivocado.
  {
    const r2 = await pedir({ type: 3, guild_id: G.FFA, application_id: 'app', token: 'tok',
      data: { custom_id: 's:konan::777222', values: ['DRA'] },
      member: { user: { id: '777222' } } });   // 777222 NO es konan
    const c2 = TX(r2.json?.data) || '';
    const b2 = PZ(r2.json?.data, [2, 3, 5, 6, 7, 8]);
    ok('mirando la carta de OTRO, no te invitan a ti',
       !/Entra por acá/.test(c2) && !b2.some(b => (b.url || '').includes('discord.gg/')),
       c2.slice(0, 60));
    ok('y dice de quién es la carta que falta', /Konan/.test(c2) && /DRA/.test(c2),
       c2.slice(0, 60));
  }
  ok('el botón es de link y no pide respuesta',
     link?.style === 5 && link?.type === 2 && !link?.custom_id,
     `style ${link?.style}  custom_id ${link?.custom_id ?? '(ninguno)'}`);
  ok('la invitación es efímera', (d?.flags & EF) !== 0);
  ok('nombra el servidor', (TX(d) || '').includes('DRA'));
}
{
  // ⚠️ NO SE INVITA A DONDE YA ESTÁS, aunque la carta todavía no exista.
  // Pasó en la primera prueba real: elegir FFA parado en FFA contestaba
  // «¿no estás adentro? entrá por acá». La falta de CARTA y la falta de
  // PERTENENCIA son dos cosas distintas y caían en la misma rama.
  const r = await pedir({ type: 3, guild_id: G.FFA, application_id: 'app', token: 'tok',
    data: { custom_id: 's:konan::999111', values: ['FFA'] }, member: { user: { id: '999111' } } });
  const t = TX(r.json?.data) || '';
  ok('sin carta pero estando ahí, NO invita', !/Entra por acá|invitaci/.test(t),
     t.slice(0, 48));
  ok('y dice que la está generando', /generando/.test(t), t.slice(0, 48));
}
{
  // Lo mismo con tu propio servidor: si tu carta dice TWR, estás en TWR.
  const r = await pedir({ type: 3, guild_id: G.FFA, application_id: 'app', token: 'tok',
    data: { custom_id: 's:konan::999111', values: ['TWR'] }, member: { user: { id: '999111' } } });
  ok('el propio tampoco pide invitación',
     r.json?.type === 7, `type ${r.json?.type}`);
}
{
  // ⚠️ CON la carta, van las dos cosas: la carta pisa el mensaje y la
  // invitación sale aparte, por el webhook de la interacción.
  //
  // ⚠️ EL SERVIDOR DE ESTE CASO TIENE QUE SER UNO DONDE EL BOT ESTÉ. Antes
  // era SR, y desde que la invitación exige `bot_en` eso dejó de invitar —
  // con razón: en SR el bot no puede saber si la persona está adentro. Se usa
  // FFA, y se pide parado en DRA para que `sv !== aqui`.
  META.svs = ['SR', 'FFA'];
  SEGUIMIENTOS = [];
  const r = await pedir({ type: 3, guild_id: G.DRA, application_id: 'app', token: 'tok',
    data: { custom_id: 's:konan::999111', values: ['FFA'] }, member: { user: { id: '999111' } } });
  await esperarSeguimientos();
  const c = r.json?.data?.components;
  ok('con carta, el menú sí actualiza (7)', r.json?.type === 7);
  ok('muestra la carta de ESE servidor',
     (galeria(c)?.items?.[0]?.media?.url||'').includes('/sv-ffa.webp'),
     galeria(c)?.items?.[0]?.media?.url || '');
  ok('el botón Servidor sigue apagado',
     botones(c).find(b=>b.label==='Servidor')?.disabled === true);
  ok('y la invitación sale por separado', SEGUIMIENTOS.length === 1,
     `${SEGUIMIENTOS.length} mensaje(s)`);
  ok('va al webhook de la interacción, no a la API con token de bot',
     (SEGUIMIENTOS[0]?.url || '').includes('/webhooks/app/tok'), SEGUIMIENTOS[0]?.url);
  ok('y también es efímera', (SEGUIMIENTOS[0]?.cuerpo?.flags & EF) !== 0);
}
{
  // ⚠️ EL TUYO NO PIDE INVITACIÓN: si tu carta dice TWR, estás en TWR.
  SEGUIMIENTOS = [];
  await pedir({ type: 3, guild_id: G.FFA, application_id: 'app', token: 'tok',
    data: { custom_id: 's:konan::999111', values: ['TWR'] }, member: { user: { id: '999111' } } });
  await esperarSeguimientos();
  ok('tu propio servidor no manda invitación', SEGUIMIENTOS.length === 0);
}
{
  // ⚠️ NI DONDE ESTÁS PARADO: es el único servidor donde Discord PRUEBA que
  // estás, porque de ahí vino la interacción.
  SEGUIMIENTOS = [];
  await pedir({ type: 3, guild_id: G.FFA, application_id: 'app', token: 'tok',
    data: { custom_id: 's:konan::999111', values: ['FFA'] }, member: { user: { id: '999111' } } });
  await esperarSeguimientos();
  ok('donde ya estás tampoco', SEGUIMIENTOS.length === 0);
  META.svs = [];
  // ⚠️ SE DESHACE LO QUE ESTAS PRUEBAS LE METIERON AL MÓDULO. Los links de
  // arriba se escriben sobre el `SERVIDORES` de verdad —es el mismo objeto—,
  // así que sin esto la prueba de que las dos copias de la tabla coinciden
  // falla por culpa de una prueba, no de una deriva real. Pasó dos veces.
  const { SERVIDORES: SV } = await import('./worker.js');
  SV.forEach((s, n) => { s.invita = ORIGINAL_INVITA[n]; });
}

{
  const r = await pedir({ type: 2, guild_id: '1',
    data: { name: 'card', options: [{ name: 'nombre', value: 'NoExiste' }] } });
  ok('alguien sin cartas no revienta', r.status === 200 && r.json?.type === 4);
}

// ── KV: quien sos, y el requisito ─────────────────────────────────────────
console.log('\nLOS DATOS\n');

{
  // ⚠️ /card SIN argumento: el bot te reconoce por tu Discord ID
  const r = await pedir({ type: 2, guild_id: '1',
    member: { user: { id: '999111' } }, data: { name: 'card' } });
  const u = galeria(r.json?.data?.components)?.items?.[0]?.media?.url || '';
  ok('sin argumento te reconoce por tu Discord ID', u.includes('/konan/'), u);
}
{
  const r = await pedir({ type: 2, guild_id: '1',
    member: { user: { id: '000000' } }, data: { name: 'card' } });
  // ⚠️ SE PIDE EL CAMINO, NO LA FRASE. Lo que no puede faltar es cómo
  // verificarse. Afirmar el texto entero haría fallar la prueba por una coma.
  const c = TX(r.json?.data) || '';
  ok('un ID desconocido avisa en vez de reventar', c.includes('Verifícate en la página'), c.slice(0, 48));
  // 🔑 DESDE EL 01/10/2026 ES UN BOTÓN, A LA PÁGINA (Dlx: «que esto te
  // redirija, y que te entres a DRA automáticamente»). Antes eran dos —la
  // invitación y el canal de DRA—, y la página hace los dos pasos.
  const bs = PZ(r.json?.data, [2, 3, 5, 6, 7, 8]);
  // 📅 y desde el 04/10/2026 también «Ver los próximos eventos»; y desde el 05/10/2026 el Pase, porque la Temporada
  // es la recompensa de su nivel 1 (Dlx: «C»). Primero verificarse: sin eso, ninguna tarjeta
  ok('y le da TRES botones: verificarse en la página, el Pase y los próximos eventos', bs.length === 3 &&
     (bs[0]?.url || '') === 'https://underlegends.pages.dev/cuenta/verificar' &&
     /\/freestyle-rap\/pase$/.test(bs[1]?.url || '') && /\/freestyle-rap\/eventos$/.test(bs[2]?.url || ''),
     bs.map(b => b.label + ' ' + b.url).join(' · '));
  ok('y dice los dos pasos: verificarse (la Servidor) y la primera Tarea del Pase (la Temporada)',
     /Todavía no tienes tarjeta/.test(c) && /Verifícate en la página/.test(c) && /\*\*Servidor\*\*/.test(c) &&
     /Tarea del Pase/.test(c) && /\*\*Temporada\*\*/.test(c), c.slice(0, 90));
  ok('que dice que si no está en DRA, la página lo mete', /te mete/.test(c), c.slice(-120));
}
{
  // ✅ VERIFICADO Y TODAVÍA SIN CARGAR (26/12/2026, un ticket de DRA): con el Miembro y su país, no se le pide verificarse otra vez
  const con = (roles, nick) => pedir({ type: 2, guild_id: G.DRA, member: { user: { id: '000000' }, nick, roles }, data: { name: 'card' } });
  const c = TX((await con([MIEMBRO_DRA], 'Nuevo 🇪🇸')).json?.data) || '';
  ok('con el Miembro de DRA y su país: «ya estás verificado», no «Verifícate»', /Ya estás verificado/.test(c) && !/Verifícate en la página/.test(c), c.slice(0, 120));
  const s = TX((await con([MIEMBRO_DRA], 'Nuevo')).json?.data) || '';
  ok('… con el Miembro y sin país, los pasos de siempre (el ciclo no lo carga solo)', /Verifícate en la página/.test(s), s.slice(0, 120));
  const n = TX((await con([], 'Nuevo 🇪🇸')).json?.data) || '';
  ok('… y sin el Miembro, también', /Verifícate en la página/.test(n), n.slice(0, 120));
}
{
  // ⚠️ EL MISMO CASO PERO PARADO EN DRA: el mismo botón, sin prometerle que
  // lo mete (ya está adentro: la interacción vino de ahí).
  const r = await pedir({ type: 2, guild_id: G.DRA,
    member: { user: { id: '000000' } }, data: { name: 'card' } });
  const c = TX(r.json?.data) || '';
  ok('parado en DRA también va a la página, sin «te mete»',
     c.includes('Verifícate en la página') && !/te mete/.test(c), c.slice(-90));
  const bs = PZ(r.json?.data, [2, 3, 5, 6, 7, 8]);
  ok('y le quedan verificarse, el Pase y los próximos eventos', bs.length === 3 &&
     /\.dev\/cuenta\/verificar$/.test(bs[0]?.url || ''), bs.map(b => b.label).join(' · '));
  ok('y NO le manda la invitación a donde ya está',
     !c.includes('discord.gg/') && !bs.some(b => (b.url || '').includes('discord.gg/')),
     'la interacción vino de DRA: ya está adentro');
}
{
  // ⚠️ Mingo tiene 4 eventos y Konan 95, y los dos abren igual: la Servidor
  // ya no depende de cuántos eventos tengas. Lo que cambia es el servidor.
  const r = await pedir({ type: 2, guild_id: G.AJENO,
    data: { name: 'card', options: [{ name: 'nombre', value: 'Mingo' }] } });
  const c = r.json?.data?.components;
  const u = galeria(c)?.items?.[0]?.media?.url || '';
  ok('con 4 eventos abre igual en la SERVIDOR', u.includes('/mingo/servidor.webp'), u);
  ok('y su servidor sale de KV, no del guild', select(c)?.options?.find(o=>o.default)?.value === 'DRA');
}
{
  const r = await pedir({ type: 3, guild_id: '1',
    data: { custom_id: 'c:nadie:pais:999111' }, member: { user: { id: '999111' } } });
  ok('un boton de alguien que ya no esta avisa',
     (TX(r.json?.data) || '').includes('ya no está'));
}

// ── Los botones son del que pidió la carta ────────────────────────────────
console.log('\nDE QUIÉN SON LOS BOTONES\n');

{
  const r = await pedir({ type: 2, guild_id: '1', member: { user: { id: '999111' } },
    data: { name: 'card', options: [{ name: 'nombre', value: 'Konan' }] } });
  const b = botones(r.json?.data?.components)[0];
  ok('el custom_id lleva quién pidió la carta', (b?.custom_id || '').endsWith(':999111'),
     b?.custom_id || '');
  ok('y entra en los 100 chars de Discord', (b?.custom_id || '').length <= 100,
     `${(b?.custom_id || '').length} chars`);
}
{
  // ⚠️ OTRA persona clickea el botón de un mensaje público
  const r = await pedir({ type: 3, guild_id: '1', member: { user: { id: '777222' } },
    data: { custom_id: 'c:konan:pais:999111' } });
  const d = r.json?.data;
  ok('otra persona NO puede usar tus botones',
     (TX(d) || '').includes('otra persona'), TX(d) ? '' : 'le cambió la carta');
  // ⚠️ y el aviso SI es efímero: si no, cada click ajeno ensucia el canal
  ok('y el aviso sale efímero', (d?.flags & EF) !== 0);
  ok('el mensaje original NO se toca', r.json?.type === 4,
     `type ${r.json?.type}` + (r.json?.type === 7 ? '  ← 7 pisaría la carta ajena' : ''));
}
{
  const r = await pedir({ type: 3, guild_id: '1', member: { user: { id: '999111' } },
    data: { custom_id: 'c:konan:pais:999111' } });
  ok('el dueño sí puede', r.json?.type === 7);
}

// ── El sello que rompe la caché de Discord ────────────────────────────────
console.log('\nLA CACHE DE DISCORD\n');

{
  const r = await pedir({ type: 2, guild_id: '1', member: { user: { id: '999111' } },
    data: { name: 'card' } });
  const u = galeria(r.json?.data?.components)?.items?.[0]?.media?.url || '';
  // ⚠️ Sin esto, regenerar una carta no cambia lo que Discord muestra: cachea
  // por URL y la clave en R2 es estable a proposito. Paso el 17/09/2026.
  ok('la URL lleva el sello', u.includes('?v=202609170400'), u);
}
{
  // ⚠️ y el boton tambien: si devolviera la URL pelada, cambiar de carta
  // mostraria la version vieja cacheada
  const r = await pedir({ type: 3, guild_id: '1', member: { user: { id: '999111' } },
    data: { custom_id: 'c:konan:temporada:999111' } });
  const u = galeria(r.json?.data?.components)?.items?.[0]?.media?.url || '';
  ok('los botones también lo llevan', u.includes('?v=202609170400'), u);
}

// ── 💬 @ULAYA card (23/11/2026): lo que manda el grabador (grabador/mencion.js) y lo que vuelve ───────────────────────
console.log('\n💬 LA MENCIÓN: @ULAYA card / vs\n');
{
  const { claveCiclo } = await import('./avisos.js');
  env.DISCORD_TOKEN = 'x';
  const clave = await claveCiclo('x');
  const mencion = (cuerpo, k = clave) => worker.fetch(new Request('https://x/mencion', { method: 'POST',
    headers: { 'x-lg-ciclo': k, 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) }), env, ctx);
  const base = { g: '123456789012345678', c: '223456789012345678', m: '323456789012345678',
    u: { id: '777222000000000001', username: 'alguien' } };
  RELOJ += 60000;
  const sin = await mencion(Object.assign({ cmd: 'card' }, base), 'otra');
  ok('sin la clave del ciclo, /mencion no contesta (nadie más hace hablar al bot en un canal)', sin.status === 403, String(sin.status));
  KV_FALSO['d:999111000000000000'] = 'konan';
  const j1 = await (await mencion(Object.assign({ cmd: 'card', quien: '999111000000000000' }, base,
    { otros: [{ id: '999111000000000000', username: 'konan' }] }))).json();
  delete KV_FALSO['d:999111000000000000'];
  const j2 = await (await mencion({ cmd: 'card', g: 'x', c: base.c, m: base.m, u: base.u })).json();
  ok('con un servidor que no es un id de Discord no se arma nada', j2.ok === false && j2.error === 'datos', JSON.stringify(j2));
  const img1 = ((PZ(j1.msg || {}, 12)[0] || {}).items || [{}])[0]?.media?.url || '';
  ok('«@ULAYA card @alguien»: la carta de esa persona, como /card (V2, pública, con su fila de botones)',
    j1.ok && !j1.efimero && /\/konan\//.test(img1) && (j1.msg.flags & 32768) === 32768 && PZ(j1.msg, 2).length > 0,
    JSON.stringify(j1).slice(0, 200));
  RELOJ += 60000;
  const j3 = await (await mencion(Object.assign({ cmd: 'versus' }, base))).json();
  ok('«@ULAYA vs» sin rival: lo que contesta /versus, como aviso que se borra', j3.ok && j3.efimero === true && !!j3.msg, JSON.stringify(j3).slice(0, 160));
  KV_FALSO[`cfg:${base.g}`] = JSON.stringify({ mencion: false });
  RELOJ += 60000;
  const j4 = await (await mencion(Object.assign({ cmd: 'card' }, base))).json();
  ok('si el servidor lo apagó en /settings, no contesta', j4.ok && j4.apagado === true, JSON.stringify(j4));
  delete KV_FALSO[`cfg:${base.g}`];
  delete env.DISCORD_TOKEN;
}

// ── Las tres maneras de pedir una carta ───────────────────────────────────
console.log('\nTRES MANERAS DE PEDIR\n');

{
  // 1. el selector de usuarios (type 6): llega el ID, no el nombre
  const r = await pedir({ type: 2, guild_id: '1', member: { user: { id: '777222' } },
    data: { name: 'card', options: [{ name: 'quien', type: 6, value: '999111' }] } });
  const u = galeria(r.json?.data?.components)?.items?.[0]?.media?.url || '';
  ok('el selector encuentra por Discord ID', u.includes('/konan/'), u);
}
{
  // ⚠️ alguien que el bot no conoce: el selector no lo puede encontrar, y hay
  // que decirlo con el motivo, no con un "no existe" que suena a que no
  // compite. Acá NO va el link de verificación: el que lee el mensaje no es
  // el que tiene que verificarse, es quien preguntó por otro. Mandarle a él
  // la invitación sería decirle que entre a un servidor donde ya está.
  const r = await pedir({ type: 2, guild_id: '1', member: { user: { id: '777222' } },
    data: { name: 'card', options: [{ name: 'quien', type: 6, value: '555000' }] } });
  const c = TX(r.json?.data) || '';
  ok('si el bot no lo conoce, dice que la tarjeta es de quien juega y ofrece el nombre',
     /todavía no tiene tarjeta/.test(c) && /otro nombre, búscalo en la página/.test(c) && !c.includes('nombre:') && !/admin/.test(c)
     && PZ(r.json?.data, 2).some((b) => /\/freestyle-rap\/ranking$/.test(b.url || '')), c.slice(0, 60));
  ok('y no le manda a ÉL la invitación, que es de otro',
     !c.includes('discord.gg/'), c.slice(0, 60));
  // 🔴 elegirse a uno mismo en `quien:` es «yo» (Adriagner, 04/10/2026): segunda persona, no «su nombre»
  const r2 = await pedir({ type: 2, guild_id: '1', member: { user: { id: '777333' } },
    data: { name: 'card', options: [{ name: 'quien', type: 6, value: '777333' }] } });
  const c2 = TX(r2.json?.data) || '';
  ok('elegirse a uno mismo en «quien» contesta como a uno mismo', /Todavía no tienes tarjeta/.test(c2) && !/su nombre/.test(c2),
     c2.slice(0, 60));
}
{
  // 2. por nombre — para esos 37 que no salen en el selector
  const r = await pedir({ type: 2, guild_id: '1', member: { user: { id: '777222' } },
    data: { name: 'card', options: [{ name: 'nombre', value: 'Konan' }] } });
  const u = galeria(r.json?.data?.components)?.items?.[0]?.media?.url || '';
  ok('por nombre también', u.includes('/konan/'), u);
}
{
  // 3. sin nada: sos vos
  const r = await pedir({ type: 2, guild_id: '1', member: { user: { id: '999111' } },
    data: { name: 'card' } });
  const u = galeria(r.json?.data?.components)?.items?.[0]?.media?.url || '';
  ok('sin argumentos, eres tú', u.includes('/konan/'), u);
}
{
  // ⚠️ El selector MANDA sobre el nombre: si alguien pone los dos, gana el ID,
  // que es el que no se puede equivocar.
  const r = await pedir({ type: 2, guild_id: '1', member: { user: { id: '777222' } },
    data: { name: 'card', options: [
      { name: 'quien', type: 6, value: '999111' },
      { name: 'nombre', value: 'Mingo' }] } });
  const u = galeria(r.json?.data?.components)?.items?.[0]?.media?.url || '';
  ok('con los dos, manda el selector', u.includes('/konan/'), u);
}

// ── Quien no tiene las cuatro cartas ──────────────────────────────────────
console.log(`
CUANDO FALTA UNA CARTA
`);

{
  // ⚠️ MARK NO TIENE PAIS, asi que no tiene carta de Pais: «sin dato no hay
  // pieza». El Worker construye la URL con el nombre y no consulta nada, asi
  // que le dibujaba el boton igual y al apretarlo salia un hueco — Discord no
  // avisa de una imagen que no carga.
  const r = await pedir({ type: 2, guild_id: G.FFA, member: { user: { id: '999111' } },
    data: { name: 'card', options: [{ name: 'nombre', value: 'Mark' }] } });
  const c = r.json?.data?.components;
  const et = botones(c).map(b => b.label);
  ok('a Mark no se le dibuja el boton de Pais', !et.includes('País'), et.join(' · '));
  ok('y si los otros tres', et.length === 3, `${et.length}`);
}
{
  // Un boton viejo, de un mensaje que sigue en el canal, pidiendo esa carta
  const r = await pedir({ type: 3, guild_id: G.FFA, member: { user: { id: '999111' } },
    data: { custom_id: 'c:mark:pais:999111' } });
  ok('un boton viejo a una carta que no esta, avisa', r.json?.type === 4,
     `type ${r.json?.type}`);
  ok('y no pisa el mensaje con un hueco',
     /no tiene carta/.test(TX(r.json?.data) || ''),
     (TX(r.json?.data) || '').slice(0, 44));
}
{
  // Konan si las tiene: el `cs` ausente vale por "las cuatro" (KV viejo)
  const r = await pedir({ type: 2, guild_id: G.FFA, member: { user: { id: '999111' } },
    data: { name: 'card' } });
  ok('sin `cs` en KV se asume que estan las cuatro',
     botones(r.json?.data?.components).length === 4);
}
{
  // 🔴 EL OTRO LADO DE LO MISMO: `cs: []` presente y vacio. Es quien se
  // acaba de verificar —entra a KV apenas pasa el porton, sus PNG salen
  // en el ciclo siguiente— y sin esta rama se le manda la URL de una
  // carta que no existe: cuadro roto y cero botones, porque `tiene()`
  // los apaga todos.
  const r = await pedir({ type: 2, guild_id: G.FFA, member: { user: { id: '999666' } },
    data: { name: 'card' } });
  const txt = TX(r.json?.data) || '';
  ok('con `cs: []` se dice que espere, no se manda una imagen rota',
     /todav[ií]a no est[aá]n dibujadas/i.test(txt), txt.slice(0, 52));
  ok('y no es «no existís»: dice que YA está en la Liga',
     /ya est[aá]s en la liga/i.test(txt), txt.slice(0, 52));
}

// ── La tabla de servidores está en dos lugares ────────────────────────────
console.log(`
LOS BOTONES SE APAGAN SOLOS
`);

// Un mensaje como el que manda Discord en cada click, con su última edición.
// ⚠️ Los componentes son los de VERDAD: el Worker lee de ahí qué carta se está
// viendo y qué servidor está elegido, así que una prueba con componentes
// inventados no probaría el camino que corre en producción.
const mensajeDe = (d, hace) => ({
  id: '1234567890123456789',
  edited_timestamp: new Date(RELOJ - hace).toISOString(),
  components: d?.components || [],
});

{
  // Se pide una carta para tener sus componentes de verdad
  const r0 = await pedir({ type: 2, guild_id: G.FFA, member: { user: { id: '999111' } },
    data: { name: 'card' } });
  const comps = r0.json?.data;

  // ── recién tocada: sigue andando ──────────────────────────────────────
  const vivo = await pedir({ type: 3, guild_id: G.FFA, application_id: 'app', token: 'tok',
    member: { user: { id: '999111' } },
    message: mensajeDe(comps, 2 * 60 * 1000),
    data: { custom_id: 'c:konan:pais:999111' } });
  ok('tocada hace 2 min: los botones andan', vivo.json?.type === 7);
  ok('y no apaga nada', botones(vivo.json?.data?.components).filter(b => b.disabled).length === 1,
     'sólo la que estás viendo va gris');

  // ── quieta hace media hora: se apaga ──────────────────────────────────
  SEGUIMIENTOS = [];
  const muerto = await pedir({ type: 3, guild_id: G.FFA, application_id: 'app', token: 'tok',
    member: { user: { id: '999111' } },
    message: mensajeDe(comps, 30 * 60 * 1000),
    data: { custom_id: 'c:konan:pais:999111' } });
  await esperarSeguimientos();
  const bs = botones(muerto.json?.data?.components);
  ok('quieta hace 30 min: contesta ACTUALIZAR', muerto.json?.type === 7);
  ok('TODOS los botones quedan apagados', bs.length > 0 && bs.every(b => b.disabled),
     `${bs.filter(b => b.disabled).length} de ${bs.length}`);
  ok('y el menú también', select(muerto.json?.data?.components)?.disabled === true);
  ok('el porqué sale aparte y efímero', SEGUIMIENTOS.length === 1 &&
     (SEGUIMIENTOS[0]?.cuerpo?.flags & EF) !== 0);
  ok('lo dice con palabras', /apagué los botones/.test(TX(SEGUIMIENTOS[0]?.cuerpo) || ''),
     (TX(SEGUIMIENTOS[0]?.cuerpo) || '').slice(0, 40));

  // ⚠️ REDIBUJA LA QUE SE ESTABA VIENDO, NO LA DEL BOTÓN. El custom_id dice a
  // dónde querías ir; apagar tiene que dejar el mensaje como estaba.
  const u = galeria(muerto.json?.data?.components)?.items?.[0]?.media?.url || '';
  ok('redibuja la carta que se veía, no la del botón', u.includes('/servidor.webp'),
     u.split('/').slice(-2).join('/'));
}
{
  // ⚠️ SIN `message` NO SE APAGA. No poder medir la inactividad no es lo mismo
  // que estar inactiva: apagar por no saber seria romper lo que funciona.
  const r = await pedir({ type: 3, guild_id: G.FFA, member: { user: { id: '999111' } },
    data: { custom_id: 'c:konan:pais:999111' } });
  ok('sin datos del mensaje, no vence', r.json?.type === 7,
     'la carta sigue andando');
}
{
  // El reloj se reinicia con cada click que prospera, no con la edad del
  // mensaje: un mensaje viejo recien tocado sigue vivo.
  const r0 = await pedir({ type: 2, guild_id: G.FFA, member: { user: { id: '999111' } },
    data: { name: 'card' } });
  const r = await pedir({ type: 3, guild_id: G.FFA, member: { user: { id: '999111' } },
    message: { id: '900000000000000000',             // creado en 2021
               edited_timestamp: new Date(RELOJ - 1000).toISOString(),
               components: r0.json?.data?.components || [] },
    data: { custom_id: 'c:konan:temporada:999111' } });
  ok('mide INACTIVIDAD, no la edad del mensaje', r.json?.type === 7,
     'un mensaje de 2021 recién tocado sigue vivo');
}

console.log('\nLOS DOS SERVIDORES.JSON\n');

{
  // ⚠️ ES LA FORMA QUE MÁS VECES ROMPIÓ ESTE PROYECTO: la decisión existe en
  // un lugar y el código la lee de otro. Acá no se puede evitar la copia —un
  // Worker no lee archivos del repo— así que lo que se puede es que **avise**.
  const { readFileSync } = await import('node:fs');
  const { SERVIDORES } = await import('./worker.js');
  const disco = JSON.parse(readFileSync(
    new URL('../datos/servidores.json', import.meta.url), 'utf8')).servidores;

  // 🧭 MENOS LOS QUE ENTRARON SOLOS (/setup o el alta del Dashboard, 19/11/2026): ésos el Worker no los tiene escritos,
  // los recibe por `meta.nuevos` (`conNuevos()` de avisos.js). Sin esto la prueba se ponía roja con el primer servidor
  // que entró con /setup de verdad (DW, 21/11/2026) aunque el Worker lo conociera
  const enWorker = SERVIDORES.map(s => s.sv).sort();
  const solos = Object.keys(disco).filter(k => ['setup', 'dashboard'].includes(disco[k].alta) && !enWorker.includes(k));
  const enDisco = Object.keys(disco).filter(k => !solos.includes(k)).sort();
  ok('los mismos servidores en los dos', enDisco.join() === enWorker.join(),
     enDisco.join() === enWorker.join() ? `${enDisco.length}` + (solos.length ? ` · y ${solos.join(', ')} por meta.nuevos` : '')
       : `disco: ${enDisco.join()}  ·  worker: ${enWorker.join()}`);

  const distintos = SERVIDORES.filter(s => disco[s.sv] && (
    disco[s.sv].guild_id !== s.guild ||
    (disco[s.sv].invitacion || '') !== (s.invita || '') ||   // 🪦 uno borrado de Discord (`ya_no_existe`) no tiene, en los dos
    disco[s.sv].nombre !== s.nombre));
  ok('y con los mismos guild, nombre e invitación', distintos.length === 0,
     distintos.map(s => s.sv).join());

  // ⚠️ EL CANAL DE VERIFICACIÓN ES LA MISMA COPIA Y EL MISMO RIESGO. Si se
  // separan, el bot manda a la gente a un canal que ya no es, y eso no falla
  // en ningún lado: la mención sale rota y nadie se entera de este lado.
  const { canales } = JSON.parse(readFileSync(
    new URL('../datos/servidores.json', import.meta.url), 'utf8'));
  const { VERIFICA } = await import('./worker.js').then(m => ({
    VERIFICA: m.VERIFICA }));
  // `canalDisco` y no `enDisco`: ese nombre ya está tomado unas líneas arriba
  // por la lista de servidores, y en el mismo bloque.
  const canalDisco = ((canales || {})[VERIFICA.sv] || {}).verificacion;
  const msjDisco = ((canales || {})[VERIFICA.sv] || {}).verificacion_mensaje;
  ok('el canal de verificación es el mismo en los dos',
     canalDisco === VERIFICA.canal,
     `disco: ${canalDisco}  ·  worker: ${VERIFICA.canal}`);
  ok('y el mensaje también', msjDisco === VERIFICA.mensaje,
     `disco: ${msjDisco}  ·  worker: ${VERIFICA.mensaje}`);

  // ⚠️ LOS DOS ID SON DISTINTOS, Y CONFUNDIRLOS YA COSTÓ UNA VUELTA. Si
  // alguien vuelve a pegar el link del mensaje en el campo del canal, la
  // mención `<#...>` sale rota para todos los que están en DRA — que es
  // justamente donde más se va a leer.
  ok('y no son el mismo número', VERIFICA.canal !== VERIFICA.mensaje,
     'el del mensaje en el campo del canal rompe la mención');
}

// ── El freno al spam ──────────────────────────────────────────────────────
console.log('\nEL FRENO AL SPAM\n');

{
  // ⚠️ Se usa un ID nuevo en cada bloque porque el freno cuenta POR PERSONA:
  // con uno compartido, lo que mide la prueba es el orden del archivo.
  const YO = '424242';
  const tiros = [];
  for (let k = 0; k < 6; k++) {
    tiros.push(await pedir({ type: 2, guild_id: G.FFA, member: { user: { id: YO } },
      data: { name: 'card', options: [{ name: 'nombre', value: 'Konan' }] } },
      { seguido: true }));
  }
  const pasaron = tiros.filter(r => r.json?.type === 4 &&
    !/Para un poco/.test(TX(r.json?.data) || '')).length;
  ok('/card seguido se corta a las cuatro', pasaron === 4, `pasaron ${pasaron} de 6`);
  const frenado = tiros[5];
  ok('y el quinto avisa cuánto falta',
     /Para un poco/.test(TX(frenado.json?.data) || ''),
     (TX(frenado.json?.data) || '').slice(0, 40));
  ok('el aviso dice los segundos', /\*\*\d+ s\*\*/.test(TX(frenado.json?.data) || ''));
  ok('y es efímero', (frenado.json?.data?.flags & EF) !== 0,
     'si no, el freno al spam sería spam');
}
{
  // ⚠️ SI SE DEJA PASAR LA VENTANA, VUELVE A ANDAR. Un freno que no se
  // suelta es una expulsión, y esto tiene que molestar sólo mientras dura.
  const YO = '424243';
  for (let k = 0; k < 6; k++) {
    await pedir({ type: 2, guild_id: G.FFA, member: { user: { id: YO } },
      data: { name: 'card' } }, { seguido: true });
  }
  const r = await pedir({ type: 2, guild_id: G.FFA, member: { user: { id: YO } },
    data: { name: 'card', options: [{ name: 'nombre', value: 'Konan' }] } });
  ok('pasado el minuto vuelve a andar',
     !/Para un poco/.test(TX(r.json?.data) || ''),
     (TX(r.json?.data) || '').slice(0, 40));
}
{
  // ⚠️ EL BOTÓN TIENE LA MANO MÁS SUELTA, y no es arbitrario: contesta con
  // ACTUALIZAR, así que pisa el mismo mensaje y el canal no crece. El que
  // ensucia es `/card`, que crea uno público cada vez.
  const YO = '424244';
  const tiros = [];
  for (let k = 0; k < 12; k++) {
    tiros.push(await pedir({ type: 3, guild_id: G.FFA, member: { user: { id: YO } },
      data: { custom_id: `c:konan:temporada:${YO}` } }, { seguido: true }));
  }
  const pasaron = tiros.filter(r => r.json?.type === 7).length;
  ok('los clicks se cortan a los diez', pasaron === 10, `pasaron ${pasaron} de 12`);
  // ⚠️ Y EL FRENO NO PISA LA CARTA. Con tipo 7 el castigo por apurarse sería
  // borrarle la carta a quien la pidió, que es lo contrario de lo que hace falta.
  ok('el freno NO toca el mensaje público', tiros[11].json?.type === 4,
     `type ${tiros[11].json?.type}`);
}
{
  // ⚠️ EL FRENO ES POR PERSONA. Si fuera global, el primero que se entusiasma
  // deja sin bot a todo el servidor — y con ocho servidores, a toda la Liga.
  const A = '424245', B = '424246';
  for (let k = 0; k < 6; k++) {
    await pedir({ type: 2, guild_id: G.FFA, member: { user: { id: A } },
      data: { name: 'card' } }, { seguido: true });
  }
  const r = await pedir({ type: 2, guild_id: G.FFA, member: { user: { id: B } },
    data: { name: 'card', options: [{ name: 'nombre', value: 'Konan' }] } },
    { seguido: true });
  ok('frenar a uno no frena a los demás',
     !/Para un poco/.test(TX(r.json?.data) || ''));
}

// ── SE ANOTA A QUIEN EL BOT NO CONOCE ─────────────────────────────────────
// Dlx, 19/09/2026: que el ID no se pierda cuando alguien corre /card y no está
// cargado. El Worker lo deja en `reg:<id>`; un script local lo vuelca al Sheet.
console.log('\nSE ANOTA A QUIEN EL BOT NO CONOCE\n');

{
  // El caso de Lil Drako: corre /card sin argumentos, el bot no lo tiene.
  const r = await pedir({ type: 2, guild_id: G.FFA, data: { name: 'card' },
    member: { nick: '🐉 | Lil Drako',
              user: { id: '900001', username: 'lildrako', global_name: 'Drako' } } });
  await esperarSeguimientos();
  ok('al desconocido le dice que lo anotó', /anot/i.test(TX(r.json?.data) || ''),
     (TX(r.json?.data) || '').slice(0, 40));
  const guardado = PUESTO['reg:900001'] ? JSON.parse(PUESTO['reg:900001']) : null;
  ok('y su ID quedó en la cola `reg:`', !!guardado, guardado ? 'reg:900001' : 'no se anotó');
  ok('con su apodo del servidor, que es el que sirve para matchear',
     guardado?.nick === '🐉 | Lil Drako', guardado?.nick);
  ok('y el servidor de donde vino', guardado?.sv === 'FFA', guardado?.sv);
  // 🔑 #11 de Dlx (25/09/2026): quien se anota a sí mismo entra solo a la
  // Lista, y eso lo decide `por` — ver `sheet/registrar_ids.py`.
  ok('y que se anotó él mismo (`por: yo`)', guardado?.por === 'yo', guardado?.por);
}
{
  // Elegís en el selector a alguien que no está: SU id lo tenemos, se anota.
  const r = await pedir({ type: 2, guild_id: G.DRA,
    member: { user: { id: '999111' } },
    data: { name: 'card', options: [{ name: 'quien', type: 6, value: '900002' }],
            resolved: { users: { '900002': { id: '900002', username: 'targetguy',
                                             global_name: 'Target' } },
                        members: { '900002': { nick: '🐉 | Target' } } } } });
  await esperarSeguimientos();
  ok('al elegir a un desconocido, también se anota su id',
     !!PUESTO['reg:900002'], PUESTO['reg:900002'] ? 'reg:900002' : 'no');
  const g = PUESTO['reg:900002'] ? JSON.parse(PUESTO['reg:900002']) : {};
  ok('sale del `resolved`, no del que preguntó', g.user === 'targetguy', g.user);
  // ⚠️ buscar a alguien no es pedir entrar: a un tercero lo decide un admin
  ok('y que lo nombró otro (`por: otro`)', g.por === 'otro', g.por);
  // 🔴 y si después se anota él mismo, pasa a `yo` (auditoría del 25/09):
  // si no, no entra solo a la Lista aunque `/card` le diga que sí
  await pedir({ type: 2, guild_id: G.DRA, data: { name: 'card' },
    member: { nick: '🐉 | Target', user: { id: '900002', username: 'targetguy' } } });
  await esperarSeguimientos();
  const g2 = PUESTO['reg:900002'] ? JSON.parse(PUESTO['reg:900002']) : {};
  ok('si después se anota él mismo, la cola pasa a `por: yo`', g2.por === 'yo', g2.por);
}
{
  // ⚠️ DEDUP: un conocido NO se re-anota. Konan tiene `d:999111`.
  const antes = Object.keys(PUESTO).length;
  await pedir({ type: 2, guild_id: G.FFA, member: { user: { id: '999111' } },
    data: { name: 'card' } });
  await esperarSeguimientos();
  ok('a un conocido NO se lo anota', Object.keys(PUESTO).length === antes,
     'la cola no creció');
}
{
  // 🔴 EL QUE YA ESTA CARGADO EN EL PADRON Y NO SE VERIFICO EN DRA.
  // Desde KV se ve igual que un desconocido —los dos faltan de `p:`— y
  // hasta el 22/09/2026 se le decia «un admin te va a cargar», que es
  // prometerle algo ya hecho: puede esperar para siempre a alguien sin
  // nada que hacer. Medido con Xclusivo, el unico que quedo en la cola
  // despues de vaciarla.
  META.cargados = ['900777'];
  const antes = Object.keys(PUESTO).length;
  const r = await pedir({ type: 2, guild_id: G.FFA, member: { user: { id: '900777' } },
    data: { name: 'card' } });
  await esperarSeguimientos();
  const txt = TX(r.json?.data) || '';
  ok('al que ya está cargado NO se le promete un admin',
     !/un admin te va a cargar/i.test(txt), txt.slice(0, 52));
  ok('se le dice que lo que falta es verificarse (y la primera Tarea del Pase)',
     /Para verificarte/.test(txt) && /Tarea del Pase/.test(txt), txt.slice(0, 52));
  // ⚠️ Y NO SE LO ENCOLA: una cola con trabajo que no existe se deja de mirar.
  ok('y no entra a la cola `reg:`', Object.keys(PUESTO).length === antes,
     'la cola no creció');
  delete META.cargados;
}
{
  // El otro lado: sin `cargados` en meta —KV mas viejo que este codigo—
  // se hace lo de antes. Equivocarse hacia anotar de mas cuesta una
  // linea en la cola; hacia anotar de menos, perder a alguien.
  const r = await pedir({ type: 2, guild_id: G.FFA, member: { user: { id: '900778' } },
    data: { name: 'card' } });
  await esperarSeguimientos();
  ok('sin `cargados` en KV se sigue anotando como antes',
     /te anot/i.test(TX(r.json?.data) || '') && !!PUESTO['reg:900778'],
     (TX(r.json?.data) || '').slice(0, 40));
}

console.log('\nLOS 331 QUE NO COMPITIERON: SU CARTA SALE IGUAL\n');

// Drako corriendo /card desde donde se le pase. En un DM no hay `guild_id`.
const cardDe = (guild) => ({
  type: 2, ...(guild ? { guild_id: guild, member: { user: { id: '999222' } } }
                     : { user: { id: '999222' } }),
  data: { name: 'card' },
});
const urlDe = (r) => {
  const c = r.json?.data?.components || [];
  const gal = c.find(x => x.type === 12);
  return gal?.items?.[0]?.media?.url || '';
};
const menuDe = (r) => {
  const c = r.json?.data?.components || [];
  const fila = c.find(x => x.type === 1 && x.components?.[0]?.type === 3);
  return fila?.components?.[0]?.options || [];
};

{
  const r = await pedir(cardDe(G.DRA));
  ok('a quien NO compitió le sale su carta igual', /drako\/sv-dra\.webp/.test(urlDe(r)),
     urlDe(r).split('/').slice(-1)[0]);
  ok('y NUNCA `servidor.webp`, que él no tiene', !/servidor\.webp/.test(urlDe(r)),
     'con `cs:[servidor]` para el botón, deducir la URL de ahí daba un hueco');
}
{
  const r = await pedir(cardDe(G.FFA));
  ok('en FFA le sale la de FFA', /drako\/sv-ffa\.webp/.test(urlDe(r)),
     urlDe(r).split('/').slice(-1)[0]);
}
{
  // 🔴 EL CASO QUE PREGUNTÓ DLX: «en DMS cómo funcionaría, Drako qué carta
  // mostraría?». No hay `guild_id`, así que sale su `sv`, que es el PRIMERO
  // de los servidores donde está — DRA adelante, porque ahí vive la Liga.
  const r = await pedir(cardDe(null));
  ok('por mensaje directo sale la del primero donde está',
     /drako\/sv-dra\.webp/.test(urlDe(r)), urlDe(r).split('/').slice(-1)[0]);
}
{
  const r = await pedir(cardDe(G.DRA));
  const op = menuDe(r);
  const libres = op.filter(o => !/BLOQUEADA/.test(o.label)).map(o => o.value);
  ok('el menú le abre SÓLO los dos servidores que tiene',
     libres.join(',') === 'DRA,FFA', libres.join(', ') || '(ninguno)');
  ok('y los otros salen bloqueados', op.length - libres.length === op.length - 2 && op.length > 2,
     `${op.length - libres.length} de ${op.length}`);
}
{
  // ⚠️ `meta.svs` ESTÁ VACÍO A PROPÓSITO EN EL FIXTURE. Con 469 personas la
  // intersección se vacía de verdad, así que si el menú dependiera de ella
  // Drako no tendría NINGÚN servidor abierto. Que igual tenga dos es la
  // prueba de que la pregunta pasó a ser por persona.
  const r = await pedir(cardDe(G.DRA));
  ok('aunque `meta.svs` esté vacío, porque la pregunta es por persona',
     menuDe(r).some(o => o.value === 'DRA' && !/BLOQUEADA/.test(o.label)));
}
{
  // Y el de siempre no se rompe: Konan tiene su `servidor.webp`.
  const r = await pedir({ type: 2, guild_id: G.DRA,
                          member: { user: { id: '999111' } }, data: { name: 'card' } });
  ok('el que SÍ compitió sigue yendo a su carta propia',
     /konan\/servidor\.webp/.test(urlDe(r)), urlDe(r).split('/').slice(-1)[0]);
}

console.log('\n«NO EXISTE» Y «TODAVÍA NO» SON DOS COSAS\n');

const botonesDe = (r) => {
  const c = r.json?.data?.components || [];
  const fila = c.find(x => x.type === 1 && x.components?.[0]?.type === 2);
  return (fila?.components || []).filter(b => b.custom_id).map(b => b.label);
};

{
  const r = await pedir(cardDe(G.DRA));
  const bs = botonesDe(r);
  ok('a Drako le salen los botones de lo que TODAVÍA no tiene',
     bs.includes('Temporada') && bs.includes('Competitiva'), bs.join(' · '));
  ok('y NO el de País, que no puede tener', !bs.includes('País'),
     'sin dato no hay pieza: esa regla no cambió');
}
{
  // apretar Temporada le tiene que dar la BLOQUEADA, no un hueco
  const r = await pedir({ type: 3, guild_id: G.DRA,
                          member: { user: { id: '999222' } },
                          data: { custom_id: 'c:drako:temporada:999222' } });
  ok('y el botón lleva a la Bloqueada de ESA carta',
     /drako\/bloq-temporada\.webp/.test(urlDe(r)),
     urlDe(r).split('/').slice(-1)[0]);
}
{
  const r = await pedir({ type: 3, guild_id: G.DRA,
                          member: { user: { id: '999222' } },
                          data: { custom_id: 'c:drako:competitivo:999222' } });
  ok('cada carta tiene la suya, con su propio «cuánto falta»',
     /drako\/bloq-competitivo\.webp/.test(urlDe(r)),
     'una genérica tendría que elegir un número y mentir en el otro botón');
}
{
  // ⚠️ MARK ES EL CASO QUE NO CAMBIA: no tiene país, no tiene bloqueada de
  // País, y su botón sigue sin dibujarse.
  const r = await pedir({ type: 3, guild_id: G.DRA,
                          member: { user: { id: '999111' } },
                          data: { custom_id: 'c:mark:servidor:999111' } });
  ok('a Mark le sigue faltando el botón de País', !botonesDe(r).includes('País'),
     botonesDe(r).join(' · '));
}

console.log('\nNUNCA UNA URL QUE NO ESTÁ\n');

{
  // 🔴 SOTO SE FUE DE LOS DOS SERVIDORES después de que le dibujaran la carta:
  // `sv` vacío y una sola carta, la de DRA. Pedida desde FFA, la cadena de
  // caídas terminaba en «el servidor donde estás parado» y armaba
  // `soto/sv-ffa.webp`, que no existe. Discord no avisa de una imagen rota.
  KV_FALSO['p:soto'] = JSON.stringify({ n: 'Soto', sv: '', svp: '', cc: '',
                                        ev: 0, cs: ['servidor'], svc: ['DRA'] });
  KV_FALSO['d:999444'] = 'soto';
  const r = await pedir({ type: 2, guild_id: G.FFA,
                          member: { user: { id: '999444' } }, data: { name: 'card' } });
  ok('cae en una carta que SÍ tiene, no en la del canal',
     /soto\/sv-dra\.webp/.test(urlDe(r)), urlDe(r).split('/').slice(-1)[0]);
  ok('y nunca arma la de un servidor que no tiene',
     !/sv-ffa/.test(urlDe(r)), 'una URL de R2 que no está deja un hueco mudo');
}

console.log('\nLOS DOS NORMALIZADORES TIENEN QUE DAR LO MISMO\n');

{
  // 🔴 Python ESCRIBE las claves de KV y el Worker las BUSCA. Si no coinciden,
  // la carta existe y el bot dice que no. El caso real: **Ржунимагу**, que con
  // `[^a-z0-9]` quedaba en la cadena vacía.
  //
  // Los valores esperados salen de correr `norm()` de Python sobre los mismos
  // diez nombres — están pegados acá porque un test no puede importar Python,
  // pero si alguien toca cualquiera de los dos, esto se cae.
  const norm = (s) => String(s).normalize('NFD').toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');
  const esperado = {
    'Ржунимагу': 'ржунимагу', 'Ññ': 'nn', 'Konan': 'konan',
    'Lil Drako': 'lildrako', '7': '7', 'Ac3nto': 'ac3nto',
    'José María': 'josemaria', 'MC-Arepa': 'mcarepa', '日本語': '日本語',
    'Val ⚡': 'val',
  };
  const mal = Object.entries(esperado).filter(([k, v]) => norm(k) !== v);
  ok('coinciden con los de Python en los diez casos', mal.length === 0,
     mal.map(([k, v]) => `${k}: ${norm(k)} != ${v}`).join(' · ') || '10 de 10');
  ok('un nombre sin letras ASCII no queda vacío', norm('Ржунимагу').length > 0,
     'vacío significa buscar la clave `p:` y no encontrar a nadie');
}

console.log('\nEN QUÉ CARTA ABRE /card\n');

// 🔴 LA REGLA FUE Y VOLVIÓ, así que se prueba en vez de recordarse:
//   16/09  si tiene la Competitiva desbloqueada, abre ahí
//   17/09  Dlx: la Servidor es la default para todos, siempre
//   22/09  Dlx: «servidor siempre disponible y la default… a menos
//          que competitivo esté abierto»
{
  const r = await pedir({ type: 2, guild_id: G.DRA,
                          member: { user: { id: '999333' } }, data: { name: 'card' } });
  ok('con la Competitiva abierta, abre ahí',
     /veterano\/competitivo\.webp/.test(urlDe(r)), urlDe(r).split('/').slice(-1)[0]);
}
{
  const r = await pedir({ type: 2, guild_id: G.DRA,
                          member: { user: { id: '999555' } }, data: { name: 'card' } });
  ok('sin la Competitiva, abre en la Servidor',
     /jugador\/sv-dra\.webp/.test(urlDe(r)), urlDe(r).split('/').slice(-1)[0]);
}

console.log('\nEL PUESTO EN LA CARTA DE SERVIDOR\n');

{
  // 🔴 Konan juega en TWR. Parado en TWR tiene que ver su carta PROPIA, que es
  // la única que lleva su `pos_sv` — las `sv-<código>` lo ponen en cero.
  const r = await pedir({ type: 2, guild_id: '1115145044127666196',
                          member: { user: { id: '999555' } }, data: { name: 'card' } });
  ok('en el servidor donde jugó, va su carta con puesto',
     /jugador\/servidor\.webp/.test(urlDe(r)), urlDe(r).split('/').slice(-1)[0]);
}
{
  const r = await pedir({ type: 2, guild_id: G.DRA,
                          member: { user: { id: '999555' } }, data: { name: 'card' } });
  ok('en otro servidor, la de ese servidor y sin puesto',
     /jugador\/sv-dra\.webp/.test(urlDe(r)), urlDe(r).split('/').slice(-1)[0]);
}
{
  // ⚠️ Drako no jugó en ninguno: `svp` vacío, así que NUNCA le toca
  // `servidor.webp` — que además no tiene.
  const r = await pedir(cardDe(G.DRA));
  ok('quien no jugó nunca va a `servidor.webp`', !/servidor\.webp/.test(urlDe(r)),
     urlDe(r).split('/').slice(-1)[0]);
}

console.log('\nLA INVITACIÓN: SÓLO A QUIEN NO ESTÁ\n');

// Drako: está en DRA y en FFA. Elige un servidor desde el selector.
const eligeSv = (guild, sv, uid = '999222', quien = 'drako') => ({
  type: 3, ...(guild ? { guild_id: guild, member: { user: { id: uid } } }
                     : { user: { id: uid } }),
  data: { custom_id: `s:${quien}:x:${uid}`, values: [sv] },
});
const hayInvitacion = (r) => /Entra por acá|Entrar a/.test(JSON.stringify(r.json || {}));

{
  // 🔴 EL BUG QUE REPORTÓ DRAKO: está en FFA y le ofrecían entrar a FFA.
  const r = await pedir(eligeSv(null, 'FFA'));
  ok('a quien YA está en FFA no se le ofrece entrar', !hayInvitacion(r),
     '`g.sv` dejó de ser «tu servidor» y la pregunta quedó mal hecha');
}
{
  const r = await pedir(eligeSv(G.DRA, 'FFA'));
  ok('tampoco parado en DRA', !hayInvitacion(r));
}
{
  // ⚠️ Y AL QUE NO ESTÁ, SÍ. Konan no tiene `svs`, o sea KV viejo: se cae al
  // criterio de antes en vez de quedarse mudo.
  const r = await pedir(eligeSv(G.DRA, 'FFA', '999111', 'konan'));
  ok('con una clave de KV vieja se sigue invitando', hayInvitacion(r),
     'sin `svs` no se puede saber, y callarse sería perder la función');
}
{
  // ⚠️ EL BOT NO ESTÁ EN TWR: no sabemos si Drako está, así que no se invita.
  const r = await pedir(eligeSv(G.DRA, 'TWR'));
  ok('a un servidor donde el bot NO está, no se invita', !hayInvitacion(r),
     'ofrecerle entrar a alguien que ya entró, sin poder verificarlo');
}

console.log('\n/help — Y QUE NO SE PUEDA DESACTUALIZAR\n');

const ayuda = (cual) => ({
  type: 2, guild_id: G.DRA, member: { user: { id: '666001' } },
  data: cual ? { name: 'help', options: [{ name: 'comando', type: 3, value: cual }] }
             : { name: 'help' },
});
const txt = (r) => TX(r.json?.data) || '';

{
  // 🔗 el botón para vincularte lo suma `V.mensaje()` solo, y no donde `/vincular` es un nombre de la lista
  const aVincular = (r) => PZ(r.json?.data, 2).filter((b) => /\/cuenta\/verificar$/.test(b.url || ''));
  const ri = await pedir(ayuda());
  ok('🔗 el índice de /help NO lleva el botón para vincularte', /\/card/.test(txt(ri)) && aVincular(ri).length === 0,
     JSON.stringify(aVincular(ri)));
  const rv = await pedir(ayuda('vincular'));
  ok('🔗 la página de /vincular en /help sí lo lleva, una vez', aVincular(rv).length === 1, JSON.stringify(PZ(rv.json?.data, 2)));
  const rd = await pedir(ayuda('drops'));
  ok('🔗 la de /drops («se abren siendo Miembro de DRA (`/vincular`)») también', aVincular(rd).length === 1, JSON.stringify(PZ(rd.json?.data, 2)));
  const conV = (txt, o) => PZ(MSJ(Object.assign({ dentro: [{ type: 10, content: txt }] }, o || {})), 2).filter((b) => b.url === URL_VINCULAR);
  ok('🔗 la regla: «usa `/vincular`» y «/vincular» al principio lo llevan; la dirección …pages.dev/vincular/ y «/vinculado» no',
     conV('usa **`/vincular`**').length === 1 && conV('/vincular y listo').length === 1
     && conV('Abre https://underlegends.pages.dev/vincular/ para tus roles').length === 0 && conV('ya quedó /vinculado').length === 0
     && pideVincular('(`/vincular`)') && !pideVincular('x/vincular'), '');
  ok('🔗 `sinVincular` lo apaga, y con el botón ya puesto en una fila no se suma otro',
     conV('usa `/vincular`', { sinVincular: true }).length === 0
     && conV('usa `/vincular`', { filas: [[{ type: 2, style: 5, label: 'Vincular mi cuenta', url: URL_VINCULAR }]] }).length === 1, '');
  const rc = await pedir(ayuda('card'));
  ok('🔗 y la de /card, que no pide /vincular, no', !/(^|[^\w.\/-])\/vincular\b/.test(txt(rc)) ? aVincular(rc).length === 0 : true,
     JSON.stringify(aVincular(rc)));
}

{
  const r = await pedir(ayuda());
  const t = txt(r);
  ok('🐉 sin argumento, cuatro cosas para hacer ya, cada una con su botón', ['card', 'hoy', 'crew', 'drops'].every((k) => t.includes('/' + k)
     && PZ(r.json?.data, 2).some((b) => b.custom_id === 'cd:' + k)), t.slice(0, 200));
  // 🧭 desde el 20/11/2026 el detalle se elige en el menú del mismo mensaje (`hp:ver`), con una opción por comando
  const menu = PZ(r.json?.data, 3).find((s) => s.custom_id === 'hp:ver');
  ok('y dice cómo ver el detalle: el menú con cada comando', !!menu && menu.options.length >= 20
     && menu.options.length <= 25 && ['card', 'crew', 'apodo', 'settings'].every((k) => menu.options.some((o) => o.value === k)), t.slice(0, 160));
  // 🔴 /help no nombraba /crew ni «Invitar a mi crew» (encontrado al capturar, 20/11/2026)
  const rp = await pedir({ type: 3, guild_id: G.DRA, member: { user: { id: '666001' } }, message: { id: '1', flags: 64 | 32768 },
    data: { custom_id: 'hp:ver', component_type: 3, values: ['crew'] } });
  ok('elegir /crew en el menú cambia ESE mensaje por su página', rp.json?.type === 7 && /`\/crew` — tu crew/.test(TX(rp.json?.data))
     && /Invitar a mi crew/.test(TX(rp.json?.data)), TX(rp.json?.data).slice(0, 120));
  ok('es efímero', (r.json?.data?.flags & 64) === 64,
     'un manual en el canal es ruido para los demás');
}
{
  // 🔴 EL QUE IMPORTA: los números salen de KV, no del código.
  const r = await pedir(ayuda('card'));
  const t = txt(r);
  ok('la ayuda de /card saca los requisitos de `meta`',
     /10 eventos/i.test(t), 'no están escritos en el Worker');
  // 🔑 la Temporada y la Servidor, con la regla de la 2.41 (05/10/2026): el meta todavía dice «1 participación»
  ok('y la Temporada pide verificarse y el nivel 1 del Pase, no la regla del 29/09',
     /Tarea del Pase/i.test(t) && /verificarte/i.test(t) && !/1 participación/i.test(t) && !/salen al jugar/i.test(t), t.slice(0, 300));
  ok('y si cambian en el Sheet, cambia sola', !/2 eventos/i.test(t),
     'el 19/09 la Temporada dejó de pedir 2 eventos: un texto a mano seguiría diciéndolo');
}
{
  const guardado = META.req;
  delete META.req;
  const r = await pedir(ayuda('card'));
  ok('sin `meta.req` dice que no sabe, en vez de inventar un número',
     /no pude leer/i.test(txt(r)));
  META.req = guardado;
}
{
  const r = await pedir(ayuda('apodo'));
  ok('la de /apodo explica la precedencia y muestra los seis estilos', /le gana/i.test(txt(r)) && /#23 \| FLB \| Bloody/.test(txt(r))
     && /40º \| FLB \| Bloody/.test(txt(r)), 'es la parte que nadie adivina');
}
{
  const r = await pedir(ayuda('settings'));
  ok('la de /settings dice que es para admins', /admins/i.test(txt(r)));
}

console.log('\n🏷️ /apodo: SEIS ESTILOS, LO TUYO GANA\n');

// Un `/apodo` de alguien que hoy lleva «#22 | Bloody» en el servidor que se le pase. El apodo viaja en `member.nick`,
// igual que en Discord de verdad; las piezas, en `apodos` (las sube herramientas/sincronizar_puesto.py)
const cmdApodo = (guild, uid, estilo, nick = '#22 | Bloody') => ({
  type: 2, guild_id: guild,
  member: { nick, user: { id: uid }, permissions: '0' },
  data: estilo === undefined ? { name: 'apodo' } : { name: 'apodo', options: [{ name: 'estilo', type: 4, value: estilo }] },
});
const texto = (r) => TX(r.json?.data) || '';
const leerApodo = (u) => { try { return JSON.parse(PUESTO['apodo:' + u]); } catch { return null; } };
const fila = [22, 40, 1, 'co', 'B-', 'FLB', 'Bloody'];
PUESTO.apodos = JSON.stringify({ v: 1, s: ['FLB'], p: Object.fromEntries(['777002', '777003', '777004', '777005', '777006'].map((u) => [u, fila])) });

{
  const r = await pedir({ type: 2, user: { id: '777001' }, data: { name: 'apodo' } });
  ok('por mensaje directo avisa que va adentro de un servidor', /adentro de un servidor/i.test(texto(r)));
}
{
  const r = await pedir(cmdApodo(G.FFA, '777002'));
  ok('sin estilo muestra el que rige y de dónde sale', /estilo \*\*1\*\*/.test(texto(r)) && /el de siempre/.test(texto(r)), texto(r).slice(0, 120));
  ok('… y los seis armados con sus piezas', /#22 \| FLB \| Bloody/.test(texto(r)) && /40º \| FLB \| Bloody/.test(texto(r))
     && /💎 \| FLB \| Bloody/.test(texto(r)) && /🇨🇴 \| FLB \| Bloody/.test(texto(r)) && /B- \| FLB \| Bloody/.test(texto(r)), texto(r));
  // 🧱 desde el 20/11/2026 se cambia con el menú del mismo mensaje (`apo:`), con los seis armados con lo tuyo
  const menuApodo = PZ(r.json?.data, 3).find((s) => /^apo:/.test(s.custom_id || ''));
  ok('… y cómo cambiarlo: el menú con los seis, que es de quien lo pidió', !!menuApodo && menuApodo.options.length === 6
     && /:777002$/.test(menuApodo.custom_id) && menuApodo.options.some((o) => o.default) && !/\/numeral/.test(texto(r)),
     JSON.stringify(menuApodo || {}).slice(0, 200));
}
{
  const r = await pedir(cmdApodo(G.FFA, '777003', 6));
  const v = leerApodo('777003');
  ok('elegir guarda el estilo en `apodo:<id>`, para todos los servidores', v && v.e === 6, JSON.stringify(v));
  ok('… y dice cómo va a quedar: el nombre solo', /`Bloody`/.test(texto(r)), texto(r));
  const r2 = await pedir(cmdApodo(G.DRA, '777003'));
  ok('en otro servidor rige lo que eligió', /estilo \*\*6\*\*/.test(texto(r2)) && /lo elegiste tú/.test(texto(r2)), texto(r2).slice(0, 120));
}
{
  // 🔴 SIN CUPO DE KV SE DICE, Y EL APODO NO SE TOCA (el 24/09/2026 la cuota diaria se agotó y una escritura sin `try`
  // fue «la aplicación no respondió»)
  const put = env.KV.put;
  env.KV.put = async () => { throw new Error('KV put() limit exceeded for the day.'); };
  const r = await pedir(cmdApodo(G.FFA, '777005', 3));
  env.KV.put = put;
  ok('sin cupo de KV, /apodo contesta y dice que no guardó', /no pude guardar tu elecci/i.test(texto(r)) && /limit exceeded/.test(texto(r)), texto(r));
  ok('y no anota nada a medias', leerApodo('777005') === null);
}
{
  const r = await pedir(cmdApodo(G.FFA, '777009', 1, ''));
  ok('quien no tiene piezas: se guarda y se le dice que aparecen solas', leerApodo('777009')?.e === 1
     && /Todavía no tienes piezas/.test(texto(r)), texto(r));
}
{
  const r = await pedir({ type: 2, guild_id: G.FFA, member: { user: { id: '777002' } }, data: { name: 'numeral' } });
  ok('el /numeral de antes manda a /apodo (mientras Discord lo saca de la lista)', /\/apodo/.test(texto(r)));
}

console.log('\nLOS TRES ESTADOS: SIN ELEGIR / PRENDIDO / APAGADO\n');

const cmdSettings = (guild, perms, uid = '888001') => ({
  type: 2, guild_id: guild,
  member: { user: { id: uid }, permissions: perms },
  data: { name: 'settings' },
});
const clickCfg = (guild, perms, cid, valores) => ({
  type: 3, guild_id: guild,
  member: { user: { id: '888001' }, permissions: perms },
  data: { custom_id: cid, ...(valores ? { values: valores } : {}) },
});
const ADMIN = '8', NADIE = '0', SOLO_ROLES = '268435456';

{
  const r = await pedir(cmdSettings(G.DRA, NADIE));
  ok('un usuario común no puede abrir /settings', /admins/i.test(texto(r)));
  ok('y se le dice qué SÍ puede hacer', /\/apodo/.test(texto(r)),
     'una negativa sin salida deja a la persona sin saber adónde ir');
}
{
  const r = await pedir(cmdSettings(G.DRA, SOLO_ROLES));
  ok('con «Gestionar roles» alcanza', /Ajustes de la Liga/.test(texto(r)));
}
{
  const r = await pedir(cmdSettings(G.DRA, ADMIN));
  ok('un admin ve el panel', /Ajustes de la Liga/.test(texto(r)));
  ok('y arranca con las marcas del apodo activadas', /El apodo\n\*\*Prendido\*\*/.test(texto(r)),
     'un servidor que nunca lo abrió se comporta como antes de que existiera');
  ok('los canales arrancan en «todos»', /todos/.test(texto(r)));
  ok('es efímero', (r.json?.data?.flags & 64) === 64);
}
{
  const r = await pedir(clickCfg(G.DRA, ADMIN, 'cfg:nick'));
  ok('el botón apaga las marcas del servidor', /El apodo\n\*\*Apagado\*\*/.test(texto(r)));
  ok('y PISA el mismo mensaje en vez de mandar otro', r.json?.type === 7,
     'tres ajustes dejarían tres paneles contradictorios');
}
{
  const r = await pedir(clickCfg(G.FFA, NADIE, 'cfg:nick'));
  ok('sin permiso, el click tampoco pasa', /no tienes permiso/i.test(texto(r)),
     'efímero nunca fue un control de acceso');
}
{
  // 🔴 LA REGLA DE DLX: el servidor está apagado, pero 777004 nunca eligió.
  const r = await pedir(cmdApodo(G.DRA, '777004'));
  ok('quien NUNCA eligió sigue al servidor', /estilo \*\*6\*\*/.test(texto(r)) && /apagó las marcas/.test(texto(r)),
     'DRA quedó apagado en el click de arriba');
}
{
  // ...el /numeral de antes, prendido en ESE servidor, se respeta: es una elección suya
  PUESTO[`pnick:${G.DRA}:777006`] = JSON.stringify({ on: true, antes: '', ts: 1 });
  const r = await pedir(cmdApodo(G.DRA, '777006'));
  ok('quien lo prendió con el /numeral de antes lo conserva aunque el servidor esté apagado',
     /estilo \*\*1\*\*/.test(texto(r)) && /numeral` de antes/.test(texto(r)), texto(r).slice(0, 140));
}
{
  // ...y 777005 elige un estilo a propósito: a partir de ahí, gana él, también donde el servidor apagó
  await pedir(cmdApodo(G.DRA, '777005', 2));
  const r = await pedir(cmdApodo(G.DRA, '777005'));
  ok('quien elige con /apodo lo conserva aunque el servidor esté apagado', /estilo \*\*2\*\*/.test(texto(r)) && /lo elegiste tú/.test(texto(r)),
     'es lo suyo, le gana al servidor');
}

console.log('\nLOS CANALES DONDE SE PUEDE PEDIR LA CARTA\n');

{
  await pedir(clickCfg(G.FFA, ADMIN, 'cfg:canales', ['555001', '555002']));
  const r = await pedir({ type: 2, guild_id: G.FFA, channel_id: '555999',
                          member: { user: { id: '999111' } }, data: { name: 'card' } });
  ok('en un canal no permitido, /card no sale', /Acá no/.test(texto(r)));
  ok('y dice en cuáles sí', /555001/.test(texto(r)),
     '«acá no» sin decir dónde manda a adivinar');
}
{
  const r = await pedir({ type: 2, guild_id: G.FFA, channel_id: '555001',
                          member: { user: { id: '999111' } }, data: { name: 'card' } });
  ok('en un canal permitido sale normal', r.json?.type === 4 && !texto(r));
}
{
  await pedir(clickCfg(G.FFA, ADMIN, 'cfg:canales', []));
  const r = await pedir({ type: 2, guild_id: G.FFA, channel_id: '555999',
                          member: { user: { id: '999111' } }, data: { name: 'card' } });
  ok('vaciando la lista vuelve a andar en cualquiera', r.json?.type === 4 && !texto(r),
     'sin `min_values:0` el servidor quedaba encerrado en su propia config');
}
{
  const r = await pedir(clickCfg(G.DRA, ADMIN, 'cfg:avisos', ['666777']));
  ok('el canal de avisos de rango se guarda', /666777/.test(texto(r)));
}
{
  // 🎤 el bot en vivo (05/10/2026): apagado hasta que el admin elige el canal, y vaciarlo lo apaga
  const r0 = await pedir(clickCfg(G.FFA, ADMIN, 'cfg:nick', []));
  ok('el bot en vivo arranca apagado', /ULAYA en vivo\n\*\*Apagado\*\* ·/.test(texto(r0))
     && JSON.stringify(r0.json).includes('cfg:elegir:vivo'));
  // ⚙️ el menú del canal se abre al tocar «Elegir» (20/11/2026), con el de cuánto habla, y no cambia nada todavía
  const rSub = await pedir(clickCfg(G.FFA, ADMIN, 'cfg:elegir:vivo', []));
  ok('«Elegir» abre el subpanel del bot en vivo: el menú del canal, el de cuánto habla y «Volver», en el mismo mensaje',
     rSub.json?.type === 7 && PZ(rSub.json?.data, 8).some((s) => s.custom_id === 'cfg:vivo') && PZ(rSub.json?.data, 3).some((s) => s.custom_id === 'cfg:nivel')
     && PZ(rSub.json?.data, 2).some((b) => b.custom_id === 'cfg:volver'), JSON.stringify(rSub.json).slice(0, 200));
  await pedir(clickCfg(G.FFA, ADMIN, 'cfg:nick', []));
  const r = await pedir(clickCfg(G.FFA, ADMIN, 'cfg:vivo', ['777888']));
  const cfgVivo = JSON.parse((await env.KV.get('cfg:' + G.FFA)) || '{}');
  ok('el admin elige el canal del bot en vivo y se guarda', /ULAYA en vivo\nHabla \*\*normal\*\* en <#777888>/.test(texto(r)) && cfgVivo.vivo === '777888');
  const r2 = await pedir(clickCfg(G.FFA, ADMIN, 'cfg:vivo', []));
  ok('y vaciándolo se apaga', /ULAYA en vivo\n\*\*Apagado\*\* ·/.test(texto(r2))
     && JSON.parse((await env.KV.get('cfg:' + G.FFA)) || '{}').vivo === '');
}
{
  // 📈 el ascenso de sus ligas (17/10/2026): su propio panel, apagado de entrada; sin reglas cargadas, lo dice
  const r0 = await pedir(clickCfg(G.FFA, ADMIN, 'cfg:asc'));
  ok('el botón Ascenso abre su panel, que dice si tenemos sus reglas', /El ascenso de sus ligas/.test(texto(r0))
     && /Todavía no tenemos las reglas/.test(texto(r0)) && /\*\*apagado\*\*/.test(texto(r0))
     && JSON.stringify(r0.json).includes('cfg:asc_canal') && r0.json?.type === 7);
  META.asc = { FFA: ['Liga de Prueba', 'liga-prueba'] };
  const r1 = await pedir(clickCfg(G.FFA, ADMIN, 'cfg:asc_canal', ['999333']));
  ok('con reglas: elegir el canal lo guarda, y el panel dice a qué liga y dónde está en la página',
     /<#999333>/.test(texto(r1)) && /Liga de Prueba/.test(texto(r1)) && /ligas\/liga-prueba/.test(texto(r1))
     && JSON.parse((await env.KV.get('cfg:' + G.FFA)) || '{}').ascenso === '999333');
  const r2 = await pedir(clickCfg(G.FFA, ADMIN, 'cfg:volver'));
  ok('«Volver» vuelve a los ajustes, con el canal del ascenso a la vista',
     /Ajustes de la Liga/.test(texto(r2)) && /El ascenso\nEn <#999333>/.test(texto(r2)));
  ok('el panel de ajustes, con la línea del ascenso, entra en un mensaje (2.000)', texto(r2).length <= 2000,
     texto(r2).length);
  const r3 = await pedir(clickCfg(G.FFA, ADMIN, 'cfg:asc_canal', []));
  ok('y vaciándolo se apaga', /\*\*Canal\*\* · \*\*apagado\*\*/.test(texto(r3))
     && JSON.parse((await env.KV.get('cfg:' + G.FFA)) || '{}').ascenso === '');
  delete META.asc;
}
{
  // 📣 «Más canales» (16/11/2026): lo que estaba sólo en la página —el aviso de cada evento, las ligas, el resumen—, en el
  // mismo `cfg:<guild>` que escribe la página
  const r0 = await pedir(clickCfg(G.FFA, ADMIN, 'cfg:mas'));
  ok('el botón «Más canales» abre su panel, con el aviso de cada evento, las ligas y el resumen', /Más canales/.test(texto(r0))
     && /donde habla el bot en vivo/.test(texto(r0)) && JSON.stringify(r0.json).includes('cfg:aviso_evento') && r0.json?.type === 7);
  const r1 = await pedir(clickCfg(G.FFA, ADMIN, 'cfg:aviso_evento', ['chat']));
  const r2 = await pedir(clickCfg(G.FFA, ADMIN, 'cfg:ligas', ['555111']));
  const r3 = await pedir(clickCfg(G.FFA, ADMIN, 'cfg:resumen', ['555222']));
  const c3 = JSON.parse((await env.KV.get('cfg:' + G.FFA)) || '{}');
  ok('se guardan con los valores de la página (chat, un canal, otro canal) y el panel lo dice',
     /en el chat general/.test(texto(r1)) && /<#555111>/.test(texto(r2)) && /<#555222>/.test(texto(r3))
     && c3.aviso_evento === 'chat' && c3.ligas === '555111' && c3.resumen === '555222', JSON.stringify(c3));
  const r4 = await pedir(clickCfg(G.FFA, ADMIN, 'cfg:ligas_no'));
  const r5 = await pedir(clickCfg(G.FFA, ADMIN, 'cfg:aviso_evento', ['vivo']));
  const c5 = JSON.parse((await env.KV.get('cfg:' + G.FFA)) || '{}');
  ok('apagar las ligas guarda «no», y «donde habla en vivo» es vacío, como en la página',
     /\*\*apagadas\*\*/.test(texto(r4)) && c5.ligas === 'no' && c5.aviso_evento === '' && /Prender las batallas/.test(JSON.stringify(r5.json)));
  await pedir(clickCfg(G.FFA, ADMIN, 'cfg:ligas_no'));
  await pedir(clickCfg(G.FFA, ADMIN, 'cfg:resumen', []));
}

console.log('\nEL DISPARADOR DEL CICLO: LAS MARCAS VAN AL OBJETO, NO A KV\n');

{
  // 🔑 ERAN ~70 ESCRITURAS DE KV POR DÍA (`cron:arranco` y `cron:ultimo`
  // en cada disparo de :22 y :52), de una cuota de 1.000 que se pasó tres
  // días de siete. Ahora van al Durable Object, y KV queda de respaldo.
  const antesFetch = globalThis.fetch;
  const marcas = [];
  const kvPuestas = [];
  const envD = {
    ...env, GH_TOKEN: 'x', GH_REPO: 'a/b',
    KV: { ...env.KV, put: async (k) => { kvPuestas.push(k); } },
    AVISOS: {
      idFromName: () => 'liga',
      get: () => ({ fetch: async (url, opc) => { if (/\/(uso|clics|medir|drops-aviso)$/.test(String(url))) return new Response('{"ok":true}');
        marcas.push(JSON.parse(opc.body).cual);
        return new Response('{"ok":true}', { status: 200 });
      } }),
    },
  };
  // 🎬 el latido también dispara shorts.yml (26/11/2026), a toda hora: ése se cuenta aparte
  let disparos = 0, shorts = 0, grab = 0;
  globalThis.fetch = async (u) => { if (/shorts\.yml/.test(String(u))) shorts++; else if (/grabador_noche\.yml/.test(String(u))) grab++; else disparos++; return new Response(null, { status: 204 }); };
  // 2:22 PM ET: fuera de la madrugada, así que toca ciclo
  await worker.scheduled({ cron: '22,52 * * * *', scheduledTime: Date.parse('2026-09-25T18:22:00Z') },
    envD, ctx);
  ok('dispara el ciclo', disparos === 1, disparos);
  ok('y los shorts', shorts === 1, shorts);
  ok('las dos marcas van al objeto', marcas.join(',') === 'arranco,ultimo', marcas.join(','));
  ok('y KV no gasta ni una escritura', kvPuestas.length === 0, kvPuestas.join(','));
  envD.AVISOS = { idFromName: () => 'liga',
    get: () => ({ fetch: async () => { throw new Error('caído'); } }) };
  await worker.scheduled({ cron: '22,52 * * * *', scheduledTime: Date.parse('2026-09-25T18:52:00Z') },
    envD, ctx);
  ok('si el objeto no contesta, las marcas caen en KV', kvPuestas.join(',') === 'cron:arranco,cron:ultimo',
     kvPuestas.join(','));
  // 🌙 5:22 AM ET es madrugada: no dispara y no marca nada
  marcas.length = 0; kvPuestas.length = 0; disparos = 0; shorts = 0;
  await worker.scheduled({ cron: '22,52 * * * *', scheduledTime: Date.parse('2026-09-25T09:22:00Z') },
    envD, ctx);
  ok('de madrugada no dispara ni gasta', disparos === 0 && !marcas.length && !kvPuestas.length, disparos + ' ' + marcas + ' ' + kvPuestas);
  ok('pero los shorts sí (no tocan el ciclo)', shorts === 1, shorts);
  ok('y el grabador no: ni de tarde ni en el latido de antes de la media', grab === 0, grab);
  for (const h of ['08', '09', '10', '11', '12', '13', '14']) {   // 4:52 a 10:52 AM ET (25/09, hora de verano)
    await worker.scheduled({ cron: '22,52 * * * *', scheduledTime: Date.parse('2026-09-25T' + h + ':52:00Z') }, envD, ctx);
  }
  ok('🎙️ el grabador se intenta a las 5, 6, 7 y 8 AM ET', grab === 4, grab);
  globalThis.fetch = antesFetch;
}

{
  // 🔑 `/owner estado`: el sello en hora del este (antes salía UTC pelado),
  // y el último disparo del ciclo, que ahora vive en el Durable Object.
  const antes = env.AVISOS;
  env.AVISOS = {
    idFromName: () => 'liga',
    get: () => ({ fetch: async () => new Response(JSON.stringify({
      disparador: { ultimo: { t: '2026-09-25T18:22:05Z', ok: true, estado: 204 } },
    }), { status: 200 }) }),
  };
  const r = await pedir({
    type: 2, user: { id: '739338101603696681' },
    data: { name: 'owner', options: [{ name: 'estado', type: 1 }] },
  });
  env.AVISOS = antes;
  const t = TX(r.json?.data) || '';
  ok('/owner estado dice el último disparo, en hora del este',
     /último disparo\s+25\/09 2:22 PM ET · ok/.test(t), t.split('\n').slice(2, 5).join(' | '));
  ok('y el sello de las cartas también en ET, no en UTC pelado',
     /cartas al día del\s+\d\d\/\d\d \d{1,2}:\d\d [AP]M ET/.test(t));
}

console.log('\nMI CUENTA CON DISCORD\n');

{
  const cuenta = async (token) => {
    const r = await worker.fetch(new Request('https://x/cuenta', {
      method: 'POST', body: JSON.stringify({ token }),
    }), env, ctx);
    return { status: r.status, json: JSON.parse(await r.text()) };
  };
  const antes = globalThis.fetch, antesA = env.AVISOS;
  // entrar abre la sesión en el objeto: sin él, no se entra (ver «CUANDO EL OBJETO NO CONTESTA»)
  env.AVISOS = { idFromName: () => 'liga', get: () => ({ fetch: async (u) => (String(u).endsWith('/sesion/nueva')
    ? new Response(JSON.stringify({ ses: 'n'.repeat(43) })) : new Response('{}', { status: 404 })) }) };
  let r = await cuenta('x');
  ok('un permiso con forma rara se rechaza sin preguntarle a Discord', r.status === 400);
  globalThis.fetch = async () => new Response('{"message":"401: Unauthorized"}', { status: 401 });
  r = await cuenta('permisoFalso1234567890');
  ok('uno que Discord no reconoce, también', r.status === 401 && r.json.error === 'discord');
  PUESTO['d:555000111222333444'] = 'konan';
  // 🔴 un permiso de OTRA app no entra (revisión del 03/10/2026): Discord lo da por bueno en /users/@me
  globalThis.fetch = async (url) => comoDiscord(url, { id: '555000111222333444', username: 'konan_' }, '999999999999999999');
  r = await cuenta('permisoAjeno1234567890');
  ok('un permiso bueno de OTRA app de Discord no entra (sería entrar como esa persona)', r.status === 401 && r.json.error === 'discord',
     JSON.stringify(r.json));
  globalThis.fetch = async (url) => comoDiscord(url,
    { id: '555000111222333444', username: 'konan_', global_name: 'Konan', avatar: 'abc' });
  r = await cuenta('permisoBueno1234567890');
  ok('uno bueno de alguien de la Liga devuelve su rapero', r.status === 200 &&
     r.json.rapero === 'Konan' && r.json.av === '555000111222333444/abc', JSON.stringify(r.json));
  // 🔴 Y SUS CARTAS: quien tiene carta y no jugó la temporada no está en el
  // ranking, y la página le decía «todavía no tenés tarjeta» (Dlx, 25/09).
  ok('y su clave y sus cartas, para mostrarlas aunque no esté en el ranking',
     r.json.clave === 'konan' && Array.isArray(r.json.cs) && Array.isArray(r.json.bl),
     JSON.stringify({ clave: r.json.clave, cs: r.json.cs, bl: r.json.bl }));
  globalThis.fetch = async (url) => comoDiscord(url, { id: '999000111222333444', username: 'nadie' });
  r = await cuenta('permisoBueno1234567890');
  ok('y de alguien que no está, entra igual y sin rapero', r.status === 200 && r.json.rapero === '' &&
     r.json.n === 'nadie');
  globalThis.fetch = antes;
  env.AVISOS = antesA;
  delete PUESTO['d:555000111222333444'];
}

console.log('\nLOS ROLES VINCULADOS DE DISCORD\n');

{
  // 🔗 (19/10/2026) `/cuenta/rol` escribe los datos de la Liga en Discord con el permiso de la persona
  const antes = globalThis.fetch;
  const pk = KV_FALSO['p:konan'];
  KV_FALSO['p:konan'] = JSON.stringify({ ...JSON.parse(pk), rg: 'A' });
  PUESTO['d:555000111222333444'] = 'konan';
  const puestos = [];
  let estadoPut = 204;
  globalThis.fetch = async (url, op = {}) => {
    if (/\/role-connection$/.test(String(url))) {
      puestos.push({ auth: (op.headers || {}).Authorization, b: JSON.parse(op.body) });
      return new Response(estadoPut === 204 ? '{}' : '{"message":"x"}', { status: estadoPut === 204 ? 200 : estadoPut });
    }
    return comoDiscord(url, { id: '555000111222333444', username: 'konan_' });
  };
  const rol = async (token) => {
    const r = await worker.fetch(new Request('https://x/cuenta/rol', { method: 'POST', body: JSON.stringify({ token }) }), env, ctx);
    return { status: r.status, json: JSON.parse(await r.text()) };
  };
  let r = await rol('permisoBueno1234567890');
  const p0 = puestos[0] || { b: {} };
  ok('vincular escribe en Discord, con el permiso de la persona, su rango (A = 5), sus eventos y que está verificada',
     r.status === 200 && r.json.ok && p0.auth === 'Bearer permisoBueno1234567890' && p0.b.platform_name === 'Liga Global'
     && p0.b.platform_username === 'Konan' && p0.b.metadata.rango === '5' && p0.b.metadata.eventos === '95'
     && p0.b.metadata.verificado === '1', JSON.stringify([r.json, p0.b]));
  estadoPut = 403;
  r = await rol('permisoBueno1234567890');
  ok('sin el permiso de los roles vinculados, la página sabe que tiene que pedirlo', r.status === 403 && r.json.error === 'permiso');
  globalThis.fetch = async (url) => comoDiscord(url, { id: '555000111222333444', username: 'konan_' }, '999999999999999999');
  r = await rol('permisoAjeno1234567890');
  ok('y un permiso de otra app no escribe nada', r.status === 401);
  globalThis.fetch = antes;
  KV_FALSO['p:konan'] = pk;
  delete PUESTO['d:555000111222333444'];
}

console.log('\nEL PROXY DE PAGES DEJA PASAR TODO LO QUE LA PÁGINA PIDE\n');

// 🔴 EL 25/09/2026 LAS TRES RUTAS NUEVAS DE «MI CUENTA» ANDABAN ACÁ Y NO EN LA
// PÁGINA: estas pruebas llaman al Worker directo, y el proxy de Pages
// (`paginas/_worker.js`) sólo deja pasar una lista cerrada. Dlx lo vio con una
// captura: «No pude leer tus redes». Esto saca de app.js y campana.js cada
// `/api/…` que la página pide y prueba que el proxy lo mande al Worker.
{
  const { readFileSync, readdirSync } = await import('node:fs');
  // ⚠️ Y LA PÁGINA NUEVA (revisión del 03/10/2026): el Inicio de React (`paginas/inicio/*.js`, lo construido) y el
  // service worker también piden `/api/…` —la postulación de /sumate, el muro—, y esto sólo leía app.js y campana.js.
  // Con las dos comillas: el build escribe "…"
  const nuevos = readdirSync(new URL('paginas/inicio/', import.meta.url)).filter((f) => f.endsWith('.js')).map((f) => 'paginas/inicio/' + f);
  // la página nueva se construye aparte, en `paginas/nueva/`
  try { nuevos.push(...readdirSync(new URL('paginas/nueva/', import.meta.url)).filter((f) => f.endsWith('.js')).map((f) => 'paginas/nueva/' + f)); } catch { /* todavía sin construir */ }
  // y lo que salió de app.js el 13/10/2026 (la tanda 2): comun, cuenta, tienda y social
  const src = ['paginas/comun.js', 'paginas/cuenta.js', 'paginas/tienda.js', 'paginas/social.js', 'paginas/datos.js', 'paginas/nucleo.js',
    'paginas/campana.js', 'paginas/sw.js', ...nuevos]
    .map((f) => readFileSync(new URL(f, import.meta.url), 'utf8')).join('\n');
  const rutas = new Set((src.match(/['"]\/api\/[a-z0-9/._-]*[a-z0-9]['"]/gi) || []).map((x) => x.slice(1, -1)));
  // campana.js las arma como '/api/avisos/' + ruta: `pedir('alta', …)`
  for (const m of src.matchAll(/pedir\('([a-z]+)'/g)) rutas.add('/api/avisos/' + m[1]);
  const { default: proxy } = await import('./paginas/_worker.js');
  const antes = globalThis.fetch;
  let llego = null;
  globalThis.fetch = async (u) => { llego = String(u); return new Response('{}', { status: 200 }); };
  const envP = { ASSETS: { fetch: async () => new Response('<html>', { status: 200 }) } };
  ok('encontré las rutas que pide la página', rutas.size >= 8, [...rutas].join(' '));
  for (const r of [...rutas].sort()) {
    let pasa = false;
    for (const metodo of ['POST', 'GET']) {
      llego = null;
      await proxy.fetch(new Request('https://underlegends.pages.dev' + r,
        // el paquete de lo que la página cuenta de sí misma, vacío, no llega a ningún lado: con algo adentro
        { method: metodo, body: metodo === 'POST' ? (r === '/api/avisos/junto' ? '{"p":[["clics",{"c":{"inicio:ver":1}}]]}'
          // «¿quién soy?» sin sesión ni permiso lo contesta la página sola (02/01/2027): para llegar al Worker hace falta uno
          : r === '/api/cuenta' ? '{"token":"x"}' : '{}') : undefined }), envP);
      if (llego && llego.startsWith('https://liga-global-bot')) { pasa = true; break; }
    }
    ok('el proxy deja pasar ' + r, pasa);
  }
  globalThis.fetch = antes;
}

console.log('\nMENOS PEDIDOS: EL PAQUETE, EL ENLACE DIRECTO Y LO QUE SIN CUENTA ES IGUAL PARA TODOS\n');

// 📦🔌 (27/12/2026) Lo que la página cuenta de sí misma en un pedido, el service binding y las respuestas sin cuenta por el borde
{
  const { default: proxy } = await import('./paginas/_worker.js');
  const f0 = globalThis.fetch, c0 = globalThis.caches;
  const envP = { ASSETS: { fetch: async () => new Response('<html>', { status: 200 }) } };
  const SES = 'S'.repeat(40);
  let van = [];
  globalThis.fetch = async (u, o = {}) => { van.push({ u: String(u).replace(/^https:\/\/[^/]+/, ''), m: o.method || 'GET', h: new Headers(o.headers), b: o.body }); return new Response('{"ok":true,"n":' + van.length + '}'); };
  const pide = (ruta, x = {}, env = envP) => proxy.fetch(new Request('https://underlegends.pages.dev' + ruta, { method: x.m || (x.b ? 'POST' : 'GET'), body: x.b || undefined,
    headers: Object.assign({ 'cf-connecting-ip': x.ip || '198.51.100.71' }, x.ses ? { cookie: 'lg_ses=' + SES } : {}) }), env);
  const junto = (p, x) => pide('/api/avisos/junto', Object.assign({ b: JSON.stringify({ p }) }, x));
  try {
    globalThis.caches = { default: cacheFalso() };
    const T = [['visita', { sem: 1 }], ['seccion', { ev: 'inicio' }], ['aqui', { k: 'aaaaaaaaaaaa', s: 'inicio' }], ['clics', { c: { 'inicio:ver': 1 } }]];
    const r = await junto(T, { ses: 1 });
    const p1 = van[0] && JSON.parse(van[0].b).p;
    ok('📦 la visita, la sección, «estoy acá» y los toques: un solo pedido al Worker, con la sesión y la IP', r.status === 200 && van.length === 1
      && van[0].u === '/avisos/junto' && JSON.stringify(p1) === JSON.stringify(T) && van[0].h.get('x-lg-ses') === SES && van[0].h.get('x-lg-ip') === '198.51.100.71');
    van = [];
    await junto(T, { ses: 1 });
    ok('… y los frenos de siempre: la misma visita y la misma sección desde la misma IP no siguen', van.length === 1
      && JSON.parse(van[0].b).p.map((x) => x[0]).join() === 'aqui,clics', van[0] && van[0].b);
    van = [];
    const no = [await junto([['tienda-accion', { accion: 'comprar' }], ['constructor', {}]]), await junto('x'), await pide('/api/avisos/junto', { b: 'x' }),
      await pide('/api/avisos/junto', { b: JSON.stringify({ p: [['clics', { c: { a: 'x'.repeat(13000) } }]] }) }), await pide('/api/avisos/junto')];
    ok('… y es una lista cerrada: otra ruta, un cuerpo roto, uno enorme o un GET no llegan al Worker', van.length === 0
      && no.map((x) => x.status).join() === '400,400,400,413,405', no.map((x) => x.status).join());
    van = [];
    for (let i = 0; i < 45; i++) await junto([['aqui', { k: 'aaaaaaaaaaaa', s: 'inicio' }]], { ip: '198.51.100.72' });
    ok('… «estoy en la página» sigue con su techo de 40 cada 10 minutos por IP', van.length === 40, van.length);

    // el Worker lo reparte por las rutas de siempre
    const objs = [];
    const envW = Object.assign({}, env, { AVISOS: { idFromName: () => 'x', get: () => ({ fetch: async (u, o = {}) => { objs.push([String(u).replace('https://avisos', ''), JSON.parse(o.body || '{}')]); return new Response('{"ok":true}'); } }) } });
    const w = await worker.fetch(new Request('https://w/avisos/junto', { method: 'POST', headers: { 'x-lg-ses': SES }, body: JSON.stringify({ p: [...T, ['dueno', {}], ['seccion', { ev: 'no-existe' }]] }) }), envW, ctx);
    const de = (q) => objs.filter((x) => x[0] === '/' + q);
    ok('📦 el Worker los reparte por su ruta de siempre, validados, y nada fuera de la lista', w.status === 200 && de('visita').length === 1 && de('seccion').length === 1
      && de('aqui')[0][1].ses === SES && de('clics')[0][1].c['inicio:ver'] === 1 && !de('dueno').length, JSON.stringify(objs).slice(0, 300));

    // 🔌 el enlace directo: la misma respuesta, sin pasar por la red; y si falla, un GET va por la dirección de siempre
    const RUTAS = [['/api/avisos/clave', {}], ['/api/lobby', {}], ['/api/avisos/racha', { b: '{}', ses: 1 }], ['/api/busco', { ses: 1 }]];
    for (const [ruta, x] of RUTAS) {
      const que = [];
      const BOT = { fetch: async (q) => { que.push([q.url.replace(/^https:\/\/[^/]+/, ''), q.method, q.headers.get('x-lg-ses') || '', await q.text()]); return new Response('{"a":1}'); } };
      globalThis.fetch = async (u, o) => BOT.fetch(new Request(u, o));
      globalThis.caches = { default: cacheFalso() };
      const a = await pide(ruta, x), ta = await a.text();
      globalThis.fetch = async () => { throw new Error('por la red no'); };
      globalThis.caches = { default: cacheFalso() };
      const b = await pide(ruta, x, Object.assign({ BOT }, envP)), tb = await b.text();
      ok('🔌 ' + ruta + ' contesta lo mismo por el enlace directo que por la dirección de siempre', que.length === 2 && JSON.stringify(que[0]) === JSON.stringify(que[1])
        && a.status === b.status && ta === tb && JSON.stringify([...a.headers]) === JSON.stringify([...b.headers]), JSON.stringify(que));
    }
    let red = 0;
    globalThis.fetch = async () => { red++; return new Response('{"a":1}'); };
    globalThis.caches = { default: cacheFalso() };
    const roto = Object.assign({ BOT: { fetch: async () => { throw new Error('caído'); } } }, envP);
    const rg = await pide('/api/avisos/clave', {}, roto);
    const antesRed = red;
    let po = 0;
    try { po = (await pide('/api/avisos/racha', { b: '{}', ses: 1 }, roto)).status; } catch (e) { po = -1; }
    ok('🔌 si el enlace falla, un GET va por la dirección de siempre y un POST no se manda dos veces', rg.status === 200 && antesRed === 1 && red === 1 && po !== 200, JSON.stringify([antesRed, red, po]));
    // y el Worker reconoce a la página que llega por el enlace: sin la IP de Cloudflare, contando a quien mira
    const porEnlace = (ip) => worker.fetch(new Request('https://w/no-existe', { headers: { 'x-lg-ip': ip } }), env, ctx);
    const pe = [];
    for (let i = 0; i < 242; i++) pe.push((await porEnlace('203.0.113.77')).status);
    ok('🔌 el Worker cuenta a quien mira también cuando la página llega por el enlace: el 241 frena, otra persona no',
      pe.slice(0, 240).every((x) => x !== 429) && pe.slice(240).every((x) => x === 429) && (await porEnlace('203.0.113.78')).status !== 429);

    // 🙈 sin cuenta, por el borde; con cuenta, nunca
    globalThis.fetch = async (u, o = {}) => { van.push({ u: String(u), h: new Headers(o.headers) }); return new Response('{"ok":true,"n":' + van.length + '}'); };
    for (const [ruta, b, aunConSesion] of [['/api/avisos/tienda', '{"anon":1}', true], ['/api/avisos/sorteo', '{}', false], ['/api/busco', '', false], ['/api/regreso', '', false],
      ['/api/redes-premio', '', false], ['/api/grabados?ll=12', '', false]]) {
      globalThis.caches = { default: cacheFalso() };
      van = [];
      const a = await pide(ruta, { b }), t1 = await a.text(), t2 = await (await pide(ruta, { b })).text();
      const sin = van.length;
      const mia = [await (await pide(ruta, { b, ses: 1 })).text(), await (await pide(ruta, { b, ses: 1 })).text()];
      ok('🙈 ' + ruta + ' sin cuenta se arma una vez y va por el borde; ' + (aunConSesion ? 'con cuenta, igual: es la de todos' : 'con cuenta, siempre la de cada uno'),
        sin === 1 && t1 === t2 && a.headers.get('cache-control') === 'no-store' && (aunConSesion ? mia[0] === t1 && van.length === 1
          : van.length === 3 && mia[0] !== t1 && van.slice(1).every((x) => x.h.get('x-lg-ses') === SES)), JSON.stringify([sin, van.length]));
    }
    // un permiso de Discord adentro del cuerpo es de alguien: no va por el borde
    globalThis.caches = { default: cacheFalso() };
    van = [];
    for (let i = 0; i < 2; i++) await pide('/api/avisos/sorteo', { b: '{"token":"abcdefghijklmnop"}' });
    ok('🙈 … y con un permiso en el cuerpo, tampoco', van.length === 2);
    const nav = async (ruta) => (await pide(ruta)).headers.get('cache-control');
    ok('🗃️ el navegador guarda más lo que casi no cambia, y lo en vivo y lo que cambia con un toque sigue en 20 s',
      await nav('/api/avisos/clave') === 'public, max-age=3600' && await nav('/api/avisos/niveles') === 'public, max-age=120'
      && await nav('/api/avisos/vivo') === 'public, max-age=20' && await nav('/api/avisos/pases') === 'public, max-age=20' && await nav('/api/avisos/crews') === 'public, max-age=20');
  } finally { globalThis.fetch = f0; globalThis.caches = c0; }
}

// 📦⏳ y del lado de la página: la tanda (web/src/contar.js) y la espera después de un fallo (web/src/espera.js)
{
  const { esperaTrasFallo } = await import('../web/src/espera.js');
  const d0 = Date.now;
  let t = 1e12;
  Date.now = () => t;
  try {
    const e = esperaTrasFallo();
    const v = [e.puede()];
    e.mal(); v.push(e.puede()); t += 15000; v.push(e.puede());
    e.mal(); t += 15000; v.push(e.puede()); t += 15000; v.push(e.puede());
    for (let i = 0; i < 20; i++) e.mal();
    t += 299999; v.push(e.puede()); t += 1; v.push(e.puede());
    e.mal(); e.bien(); v.push(e.puede());
    ok('⏳ después de un fallo se esperan 15 s, después el doble, nunca más de 5 minutos, y con uno bueno se empieza de nuevo',
      v.join() === 'true,false,true,false,true,false,true,true', v.join());
  } finally { Date.now = d0; }
  const f0 = globalThis.fetch, n0 = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const sal = [];
  globalThis.fetch = async (u, o) => { sal.push(['fetch', u, JSON.parse(o.body).p]); return new Response('{}'); };
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { sendBeacon: (u) => { sal.push(['beacon', u]); return true; } } });
  try {
    const C = await import('../web/src/contar.js');
    C.contar('seccion', { ev: 'inicio' });
    C.contar('aqui', { k: 'k', s: 'inicio' });
    const quita = C.alSoltar(() => ['clics', { c: { a: 1 } }]);
    const nada = sal.length;
    C.soltar();
    quita();
    C.soltar();
    C.contar('aqui', { k: 'k', s: 'x' });
    C.soltar(true);
    ok('📦 la página junta lo que cuenta y sale en un pedido, con los toques; al irse, con beacon; vacía, nada', nada === 0 && sal.length === 2
      && sal[0][2].map((x) => x[0]).join() === 'seccion,aqui,clics' && sal[1][0] === 'beacon' && sal.every((x) => x[1] === '/api/avisos/junto'), JSON.stringify(sal));
  } finally { globalThis.fetch = f0; if (n0) Object.defineProperty(globalThis, 'navigator', n0); else delete globalThis.navigator; }
}

console.log('\nLAS CARAS DE FUERA DE LA TABLA, APARTE DEL LOBBY\n');

// 🧑 (29/11/2026) `avs` salió del lobby a `/api/caras` (el lobby se pasó de su tope por cuarta vez por ellas): la página
// las pide, las guarda un día y las pone en `D.avs`, donde las leían liga.js y `kAvs()`. Se corren comun.js y datos.js de
// verdad, en un contexto aparte con un localStorage y un fetch de mentira
{
  const vm = await import('node:vm');
  const { readFileSync } = await import('node:fs');
  const arma = (guardado, contesta) => {
    const ls = guardado ? { 'lg:caras': JSON.stringify(guardado) } : {};
    const pedidos = [];
    let pintadas = 0;
    // ⚠️ con el `Date` de acá: estas pruebas corren con el reloj fijo (`RELOJ`), y lo guardado se fecha con él
    const c = { console, Date, setTimeout, clearTimeout, setInterval: () => 0, clearInterval: () => {}, addEventListener() {}, dispatchEvent() {},
      localStorage: { getItem: (k) => (k in ls ? ls[k] : null), setItem: (k, v) => { ls[k] = String(v); }, removeItem: (k) => { delete ls[k]; } },
      document: { addEventListener() {}, visibilityState: 'visible', querySelector: () => null, getElementById: () => null },
      location: { hash: '', search: '', pathname: '/', href: 'https://underlegends.pages.dev/' }, navigator: { userAgent: '' },
      fetch: async (u) => { pedidos.push(String(u)); return contesta(String(u)); }, Response };
    c.window = c;
    vm.createContext(c);
    for (const f of ['comun.js', 'datos.js']) vm.runInContext(readFileSync(new URL('paginas/' + f, import.meta.url), 'utf8'), c, { filename: f });
    // `normK` es de nucleo.js, que no se corre acá (arranca la página entera): se trae su definición tal cual
    vm.runInContext(/var normK = function[\s\S]*?\n\};/.exec(readFileSync(new URL('paginas/nucleo.js', import.meta.url), 'utf8'))[0], c);
    // `pintaDatos` es de nucleo.js: acá sólo se cuenta que se llame
    c.pintaDatos = () => { pintadas++; };
    return { c, ls, pedidos, pintadas: () => pintadas, lobby: (d) => vm.runInContext('D = taparLobby(' + JSON.stringify(d) + '); D', c) };
  };
  const espera = () => new Promise((r) => setTimeout(r, 20));
  const AVS = [['Rubik', '700000000000000001/a1b2c3']];
  const bien = () => new Response(JSON.stringify({ v: 'v2', avs: AVS }), { status: 200 });
  // 1) sin nada guardado: el lobby llega sin caras, se piden, se guardan y la página se vuelve a dibujar con un `D` nuevo
  let P = arma(null, bien);
  let d0 = P.lobby({ tabla: [], caras_v: 'v2' });
  await espera();
  const D1 = vm.runInContext('D', P.c);
  const g = JSON.parse(P.ls['lg:caras'] || 'null');
  ok('sin caras guardadas: las pide a /api/caras, las guarda con su huella y la página se vuelve a dibujar con un D nuevo',
     P.pedidos.filter((u) => u === '/api/caras').length === 1 && g && g.v === 'v2' && g.avs[0][0] === 'Rubik'
     && D1 !== d0 && D1.avs && D1.avs[0][0] === 'Rubik' && P.pintadas() === 1, JSON.stringify({ p: P.pedidos, g, n: P.pintadas() }));
  // 2) guardadas hace una hora, con la misma huella: no se pide nada y el lobby ya sale con ellas
  P = arma({ t: Date.now() - 3600000, v: 'v2', avs: AVS }, bien);
  d0 = P.lobby({ tabla: [], caras_v: 'v2' });
  await espera();
  ok('guardadas con la misma huella y de hoy: el lobby ya sale con ellas y no se pide nada',
     P.pedidos.length === 0 && d0.avs && d0.avs[0][0] === 'Rubik' && P.pintadas() === 0, JSON.stringify(P.pedidos));
  // 3) huella distinta, o de hace más de un día: salen las guardadas mientras tanto y se piden de nuevo
  P = arma({ t: Date.now() - 3600000, v: 'v1', avs: [['Vieja', '1/x']] }, bien);
  d0 = P.lobby({ tabla: [], caras_v: 'v2' });
  const conVieja = !!(d0.avs && d0.avs[0][0] === 'Vieja');
  await espera();
  const P2 = arma({ t: Date.now() - 25 * 3600000, v: 'v2', avs: AVS }, bien);
  P2.lobby({ tabla: [], caras_v: 'v2' });
  await espera();
  ok('con otra huella salen las guardadas mientras tanto y se piden las nuevas; y pasado el día, también',
     conVieja && P.pedidos.length === 1 && vm.runInContext('D.avs[0][0]', P.c) === 'Rubik' && P2.pedidos.length === 1,
     JSON.stringify({ conVieja, p: P.pedidos, p2: P2.pedidos }));
  // 4) si /api/caras falla: la página anda igual (sin caras: las iniciales), sin guardar nada ni dibujar de nuevo
  P = arma(null, () => new Response('no', { status: 503 }));
  d0 = P.lobby({ tabla: [{ n: 'Ana', k: 'ana' }], caras_v: 'v2' });
  await espera();
  ok('si /api/caras falla, la página anda igual: sin caras, sin guardar nada y sin volver a dibujar',
     d0.tabla.length === 1 && !d0.avs && !P.ls['lg:caras'] && P.pintadas() === 0 && vm.runInContext('D', P.c) === d0);
  // 5) un lobby viejo que todavía trae `avs` manda el suyo y no se pide nada (mientras se despliega)
  P = arma(null, bien);
  d0 = P.lobby({ tabla: [], avs: [['Del lobby', '2/y']] });
  await espera();
  ok('un lobby viejo que todavía trae `avs` manda el suyo y no se pide nada', P.pedidos.length === 0 && d0.avs[0][0] === 'Del lobby');
  // 6) y `kAvs()` —quién es un nombre de la llave en vivo— las encuentra en `D.avs`, como cuando venían en el lobby
  P = arma({ t: Date.now(), v: 'v2', avs: AVS }, bien);
  P.lobby({ tabla: [], caras_v: 'v2' });
  const kav = vm.runInContext("typeof normK === 'function' ? kAvs('Rubik') : 'sin normK'", P.c);
  ok('y `kAvs()` (la llave en vivo) encuentra a quien está fuera de la tabla en `D.avs`, como cuando venían en el lobby',
     kav === 'rubik', String(kav));
}

console.log('\nMIS REDES EN MI PERFIL\n');

{
  const { redesPublicas } = await import('./worker.js');
  const conex = [
    { type: 'instagram', name: 'konan.rap', visibility: 1 },
    { type: 'twitter', name: 'konan_x', visibility: 1 },
    { type: 'youtube', id: 'UC123', name: 'Konan TV', visibility: 1 },
    { type: 'tiktok', name: 'escondido', visibility: 0 },
    { type: 'steam', name: 'konan_gamer', visibility: 1 },
  ];
  const pub = redesPublicas(conex);
  ok('sólo las públicas y de redes que sirven (Steam no, la oculta no)',
     pub.map((r) => r.t).join(',') === 'instagram,x,youtube', JSON.stringify(pub));
  ok('cada una con su link', pub[0].u === 'https://www.instagram.com/konan.rap/' &&
     pub[1].u === 'https://x.com/konan_x' && pub[2].u === 'https://www.youtube.com/channel/UC123',
     JSON.stringify(pub.map((r) => r.u)));

  const redes = async (cuerpo) => {
    const r = await worker.fetch(new Request('https://x/cuenta/redes', {
      method: 'POST', body: JSON.stringify(cuerpo),
    }), env, ctx);
    return { status: r.status, json: JSON.parse(await r.text()) };
  };
  const antes = globalThis.fetch;
  const discord = (sinPermiso, id = '555000111222333555') => async (url) => (String(url).endsWith('/connections')
    ? (sinPermiso ? new Response('{}', { status: 403 }) : new Response(JSON.stringify(conex), { status: 200 }))
    : comoDiscord(url, { id, username: 'konan_' }));
  let r = await redes({ token: 'x' });
  ok('un permiso con forma rara se rechaza', r.status === 400);
  globalThis.fetch = discord(true);
  r = await redes({ token: 'permisoBueno1234567890' });
  ok('sin el permiso de conexiones, lo dice', r.status === 403 && r.json.error === 'permiso');
  globalThis.fetch = discord(false);
  r = await redes({ token: 'permisoBueno1234567890' });
  ok('sin perfil en la Liga no se guarda nada', r.status === 409 && r.json.error === 'sin_perfil');
  PUESTO['d:555000111222333555'] = 'konan';
  r = await redes({ token: 'permisoBueno1234567890' });
  ok('con perfil: ofrece las públicas y dice que no guardó ninguna',
     r.status === 200 && r.json.publicas.length === 3 && r.json.guardadas.length === 0);
  r = await redes({ token: 'permisoBueno1234567890', mostrar: ['instagram:konan.rap', 'tiktok:escondido'] });
  ok('guarda sólo las elegidas que siguen públicas (la oculta no entra)',
     r.status === 200 && r.json.guardadas.length === 1 && JSON.parse(PUESTO['redes:konan']).redes.length === 1,
     PUESTO['redes:konan']);
  // 🔴 KV SON 1.000 ESCRITURAS POR DÍA PARA TODA LA CUENTA (revisión del 25/09/2026)
  const guardado = PUESTO['redes:konan'];
  r = await redes({ token: 'permisoBueno1234567890', mostrar: ['instagram:konan.rap'] });
  ok('guardar lo mismo otra vez no escribe KV', r.status === 200 && PUESTO['redes:konan'] === guardado);
  r = await redes({ token: 'permisoBueno1234567890', mostrar: [] });
  ok('y «Quitar» las saca (y se acuerda de cuántas veces cambió hoy)', r.status === 200 &&
     JSON.parse(PUESTO['redes:konan']).redes.length === 0 && JSON.parse(PUESTO['redes:konan']).n === 2,
     PUESTO['redes:konan']);
  // lo guardado con el formato de antes —la lista sola— se sigue leyendo
  PUESTO['redes:konan'] = JSON.stringify([{ t: 'instagram', n: 'konan.rap', u: 'https://www.instagram.com/konan.rap/' }]);
  r = await redes({ token: 'permisoBueno1234567890' });
  ok('el formato viejo (la lista sola) se sigue leyendo', r.status === 200 && r.json.guardadas.length === 1,
     JSON.stringify(r.json.guardadas));
  // lo que dejó de ser público se saca al mirar
  PUESTO['redes:konan'] = JSON.stringify({ redes: [{ t: 'tiktok', n: 'escondido', u: 'https://www.tiktok.com/@escondido' }],
    d: '2026-01-01', n: 1, t: 1 });
  r = await redes({ token: 'permisoBueno1234567890' });
  ok('lo que ya no es público en Discord sale del perfil al mirar', r.status === 200 &&
     r.json.guardadas.length === 0 && JSON.parse(PUESTO['redes:konan']).redes.length === 0, PUESTO['redes:konan']);
  // el tope del día, con otra persona (el freno por minuto es por persona)
  globalThis.fetch = discord(false, '555000111222333777');
  PUESTO['d:555000111222333777'] = 'otro';
  PUESTO['redes:otro'] = JSON.stringify({ redes: [], d: new Date().toISOString().slice(0, 10), n: 10, t: Date.now() });
  r = await redes({ token: 'permisoBueno1234567890', mostrar: ['instagram:konan.rap'] });
  ok('diez cambios por día: el once no escribe', r.status === 429 && r.json.error === 'tope' &&
     JSON.parse(PUESTO['redes:otro']).redes.length === 0, JSON.stringify(r.json));
  // y el freno por minuto
  let frenada = null;
  for (let i = 0; i < 8 && !frenada; i++) {
    const x = await redes({ token: 'permisoBueno1234567890' });
    if (x.status === 429 && x.json.error === 'espera') frenada = i;
  }
  ok('y más de seis pedidos por minuto se frenan', frenada !== null, String(frenada));
  globalThis.fetch = antes;
  delete PUESTO['d:555000111222333555'];
  delete PUESTO['d:555000111222333777'];
  delete PUESTO['redes:otro'];
}

console.log('\nLA FOTO DESDE LA PÁGINA\n');

{
  const puestoR2 = [];
  env.CARTAS = { put: async (k, cuerpo) => { puestoR2.push(k); } };
  const foto = async (cuerpo) => {
    const r = await worker.fetch(new Request('https://x/cuenta/foto', {
      method: 'POST', body: JSON.stringify(cuerpo),
    }), env, ctx);
    return { status: r.status, json: JSON.parse(await r.text()) };
  };
  const antes = globalThis.fetch;
  const discord = (avatar) => async (url) => (String(url).includes('cdn.discordapp.com')
    ? new Response('imagen', { status: 200 })
    : String(url).includes('/guilds/') ? new Response(JSON.stringify({ roles: [] }), { status: 200 })
    : comoDiscord(url, { id: '555000111222333666', username: 'k', avatar }));
  let r = await foto({ token: 'x' });
  ok('un permiso con forma rara se rechaza', r.status === 400);
  globalThis.fetch = discord('abc');
  r = await foto({ token: 'permisoBueno1234567890' });
  ok('sin tarjeta en la Liga no hay dónde ponerla', r.status === 409 && r.json.error === 'sin_perfil');
  PUESTO['d:555000111222333666'] = 'konan';
  globalThis.fetch = discord(null);
  r = await foto({ token: 'permisoBueno1234567890' });
  ok('sin foto en Discord no se guarda el gris', r.status === 422 && r.json.error === 'sin_foto');
  globalThis.fetch = discord('abc');
  r = await foto({ token: 'permisoBueno1234567890' });
  ok('primero muestra cuál quedaría, sin guardar nada', r.status === 200 && r.json.estado === 'puede' &&
     /avatars\/555000111222333666\/abc\.webp\?size=256/.test(r.json.vista || '') && !puestoR2.length,
     JSON.stringify(r.json));
  r = await foto({ token: 'permisoBueno1234567890', confirmar: true });
  ok('con «usar esta foto» la guarda en R2 y anota el uso de la temporada',
     r.status === 200 && r.json.ok && puestoR2.length === 1 && !!PUESTO['foto:t1:konan'],
     JSON.stringify(r.json));
  r = await foto({ token: 'permisoBueno1234567890', confirmar: true });
  ok('y la segunda vez de la temporada, no (sin el pase de DRA)',
     r.status === 403 && r.json.error === 'usado' && puestoR2.length === 1);
  // 🔑 «cambios ilimitados hasta el 9» (Dlx, 25/09/2026)
  delete PUESTO['foto:t1:konan'];
  env.FOTO_LIBRE_HASTA = new Date(Date.now() + 5 * 864e5).toISOString();
  r = await foto({ token: 'permisoBueno1234567890' });
  ok('en el cambio libre lo dice, con la fecha', r.json.libre === true && !!r.json.libre_hasta,
     JSON.stringify(r.json));
  r = await foto({ token: 'permisoBueno1234567890', confirmar: true });
  ok('y se guarda sin gastar el cambio de la temporada', r.status === 200 && r.json.libre &&
     !PUESTO['foto:t1:konan']);
  // lo que se cambió antes de que termine el cambio libre no cuenta después
  env.FOTO_LIBRE_HASTA = '2026-01-01T04:00:00Z';
  PUESTO['foto:t1:konan'] = JSON.stringify({ hash: 'viejo', ts: Date.parse('2025-12-20T00:00:00Z') });
  r = await foto({ token: 'permisoBueno1234567890' });
  ok('una marca de antes del fin del cambio libre no gasta nada', r.json.estado === 'puede',
     JSON.stringify(r.json));
  delete env.FOTO_LIBRE_HASTA;
  globalThis.fetch = antes;
  delete PUESTO['d:555000111222333666'];
  delete PUESTO['foto:t1:konan'];
  delete env.CARTAS;
}

console.log('\n🛍️🐉 LA TIENDA Y LOS DROPS EN DISCORD (tanda 1)\n');

{
  // /vincular sin cuenta vinculada: el botón a la página, que te suma a DRA
  const rv = await pedir({ type: 2, guild_id: G.FFA, channel_id: '1', member: { user: { id: '700950' } }, data: { name: 'vincular' } });
  const bv = PZ(rv.json?.data, [2, 3, 5, 6, 7, 8]);
  ok('/vincular sin vincular: efímero, con el botón a la página que te suma a DRA',
     (rv.json?.data?.flags & 64) === 64 && bv.some((b) => /\/cuenta\/verificar$/.test(b.url || '')) && /DRA/.test(TX(rv.json?.data) || ''), JSON.stringify(rv.json?.data));
  ok('🔗 /vincular: UN solo botón a la página (el suyo; el que se suma solo no se repite)',
     bv.filter((b) => /\/cuenta\/verificar$/.test(b.url || '')).length === 1, JSON.stringify(bv));
  // los que hablan con el objeto contestan «un momento» y efímero (el objeto puede estar dormido). 🧱 Desde el 20/11/2026 ese
  // primer mensaje ya es V2 (tipo 4, con la franja de su familia), así la edición sólo reemplaza piezas: la regla del /setup
  const momento = (r, fam) => r.json?.type === 4 && (r.json?.data?.flags & 64) === 64 && (r.json?.data?.flags & 32768) === 32768
    && /Un momento/.test(TX(r.json?.data)) && (!fam || PZ(r.json?.data, 12).some((g) => g.items.some((x) => x.media.url.includes('portada-' + fam))));
  for (const [n, fam] of [['drops', 'drops'], ['billetera', 'tienda'], ['inventario', 'tienda']]) {
    const r = await pedir({ type: 2, guild_id: G.FFA, channel_id: '1', member: { user: { id: '700951' } }, data: { name: n } });
    ok('/' + n + ' contesta «un momento», sólo para quien lo pidió, ya en V2 y con su franja', momento(r, fam), JSON.stringify(r.json));
  }
  const re = await pedir({ type: 2, guild_id: G.FFA, channel_id: '1', member: { user: { id: '700952' } }, data: { name: 'equipar', options: [{ name: 'que', value: 'nada' }] } });
  ok('/equipar con un lugar que no existe: lo dice, sin llamar al objeto', re.json?.type === 4 && /Elige un lugar/.test(TX(re.json?.data) || ''), JSON.stringify(re.json?.data));
  // el botón de abrir un drop: de quien lo pidió, no de otro
  const rb = await pedir({ type: 3, guild_id: G.FFA, channel_id: '1', member: { user: { id: '700953' } }, message: { id: '1' },
                           data: { custom_id: 'dd:drop:x:700954', component_type: 2 } });
  ok('el botón «Abrir un Drop» de otro no abre nada', /otra persona/.test(TX(rb.json?.data) || ''), JSON.stringify(rb.json?.data));
  const rp = await pedir({ type: 3, guild_id: G.FFA, channel_id: '1', member: { user: { id: '700953' } }, message: { id: '1' },
                           data: { custom_id: 'dd:drop:x:700953', component_type: 2 } });
  ok('y el suyo contesta «un momento» (desde un mensaje que no es su panel, uno nuevo)', momento(rp), JSON.stringify(rp.json));
  // 🧱 desde su panel (efímero) el clic CAMBIA ese mensaje: «ya va» (tipo 6) y se edita después
  const rpp = await pedir({ type: 3, guild_id: G.FFA, channel_id: '1', member: { user: { id: '700953' } }, message: { id: '1', flags: 64 | 32768 },
                            data: { custom_id: 'dd:drop:x:700953', component_type: 2 } });
  ok('y desde su panel efímero, el clic cambia ESE mensaje (tipo 6), no manda otro', rpp.json?.type === 6, JSON.stringify(rpp.json));
  const rpv = await pedir({ type: 3, guild_id: G.FFA, channel_id: '1', member: { user: { id: '700953' } }, message: { id: '1', flags: 64 },
                            data: { custom_id: 'dd:drop:x:700953', component_type: 2 } });
  ok('pero un panel de antes (sin el flag V2) no se convierte: va un mensaje nuevo', momento(rpv), JSON.stringify(rpv.json));
  // 🥚 el Nido del campeón (aviso de ganadores, 18/11/2026): a él, el link de la página; a otro, «es de otra persona»
  const rn = await pedir({ type: 3, guild_id: G.FFA, channel_id: '1', member: { user: { id: '700953' } }, message: { id: '1' },
                           data: { custom_id: 'dd:nido:x:700953', component_type: 2 } });
  const rn2 = await pedir({ type: 3, guild_id: G.FFA, channel_id: '1', member: { user: { id: '700955' } }, message: { id: '1' },
                            data: { custom_id: 'dd:nido:x:700953', component_type: 2 } });
  ok('el botón del Nido le pasa a su dueño el link de la página, y a otro no', /Nido.*drops=1/s.test(TX(rn.json?.data) || '')
     && (rn.json?.data?.flags & 64) === 64 && /otra persona/.test(TX(rn2.json?.data) || ''), JSON.stringify([rn.json?.data, rn2.json?.data]));
  // 🎁 «Abrir mis premios» (19/11/2026): un solo botón sin dueño; a cualquiera que lo toque, «pensando» y efímero (sus drops)
  const rm = await pedir({ type: 3, guild_id: G.FFA, channel_id: '1', member: { user: { id: '700956' } }, message: { id: '1' },
                           data: { custom_id: 'dd:mis', component_type: 2 } });
  ok('«Abrir mis premios» contesta «un momento», sólo a quien lo tocó', momento(rm, 'drops'), JSON.stringify(rm.json));
  // 🎞️ EL DROP A TOQUES, CON LOS GIF DE LA PÁGINA (20/11/2026, Dlx: «si le das click al botón tap, ahí evoluciona, o no…
  // y puedes presionar 4 veces… Y al finalizar cambia el gif a abrir uno»). Todo el estado va en el botón `dt:`
  {
    const D = await import('./worker.js');
    const sec = (xs) => { let i = 0; return () => xs[i++ % xs.length]; };
    const pl = D.planDrop(3, sec([0.99, 0, 0.5]));
    ok('🎞️ el plan reparte las subidas en toques distintos (nunca dos en uno) y cuenta las que salieron',
       pl.length === 4 && pl.reduce((a, b) => a + b, 0) === 3 && pl.every((x) => x <= 1)
       && D.planDrop(0, Math.random).join('') === '0000' && D.planDrop(4, Math.random).join('') === '1111', JSON.stringify(pl));
    ok('🎞️ el nombre de cada GIF es el que graba herramientas/gif_drops.py',
       /\/drops\/gif\/v\d+\/drop-sube-3\.gif$/.test(D.gifDrop('drop', 'sube', 3))
       && /\/drops\/gif\/v\d+\/star-titulo-aliento-de-dragon\.gif$/.test(D.gifDrop('star', 'titulo', 3, 'Aliento de Dragón')));
    ok('🎞️ un botón `dt:` que no se entiende no abre nada (ni toques fuera de 1–5, ni una base más alta que lo que salió)',
       D.leerDt('dt:d:12:0.0.1.1000') === null && D.leerDt('dt:d:12:6.0.1.1000') === null && D.leerDt('dt:d:12:1.3.1.0000') === null
       && D.leerDt('dt:x:12:1.0.1.1000') === null && D.leerDt('dt:d:12:1.0.1.1000')?.anim === 'drop');
    // de Maqueta (0) a Disco de Oro (3), subiendo en los toques 1, 3 y 4
    const e = { anim: 'drop', id: 77, base: 0, fin: 3, plan: [1, 0, 1, 1] };
    const p0 = D.pantallaDrop(e, 0, D.gifDrop('drop', 'entra', 0));
    // 🧱 en V2 (20/11/2026): el GIF en la galería del recuadro, el texto debajo y el botón en una fila afuera
    const bt = (p) => PZ(p, 2)[0] || {};
    const gif = (p) => ((PZ(p, 12)[0] || {}).items || [{}])[0].media?.url || '';
    ok('🎞️ la primera pantalla: Maqueta, el GIF de la llegada y «Tap» que lleva al toque 1',
       /Maqueta/.test(TX(p0)) && /drop-entra-0\.gif\?t=77\.0$/.test(gif(p0)) && bt(p0).label === 'Tap'
       && bt(p0).custom_id === 'dt:d:77:1.0.3.1011' && /○ ○ ○ ○/.test(TX(p0)) && !p0.embeds && (p0.flags & 32768), JSON.stringify(p0));
    const toque = async (cid) => (await pedir({ type: 3, guild_id: G.FFA, channel_id: '1', member: { user: { id: '700957' } }, message: { id: '9' },
                                                 data: { custom_id: cid, component_type: 2 } })).json;
    const t1 = await toque('dt:d:77:1.0.3.1011');
    const t2 = await toque('dt:d:77:2.0.3.1011');
    const t4 = await toque('dt:d:77:4.0.3.1011');
    ok('🎞️ cada toque PISA el mismo mensaje al instante (tipo 7): el 1 sube a Mixtape, el 2 se sacude, el 4 sube y queda listo para abrir',
       t1?.type === 7 && /Mixtape/.test(TX(t1.data)) && /drop-sube-1\.gif\?t=77\.1$/.test(gif(t1.data))
       && /drop-nada-1\.gif\?t=77\.2$/.test(gif(t2.data)) && /● ● ○ ○/.test(TX(t2.data))
       && /Disco de Oro/.test(TX(t4.data)) && /drop-sube-3\.gif\?t=77\.4$/.test(gif(t4.data))
       && bt(t4.data).label === 'Abrir' && bt(t4.data).custom_id === 'dt:d:77:5.0.3.1011', JSON.stringify([t1, t2, t4].map((x) => x && x.data)));
    const t4b = await toque('dt:d:77:4.0.0.0000');
    // 🔁 la revisión del 20/11/2026: cada pantalla con su dirección, o un toque que no sube repite la del anterior y Discord
    // no vuelve a reproducir un GIF que ya terminó (el drop queda quieto en los toques 2 y 3)
    const n2 = await toque('dt:d:78:2.0.0.0000'), n3 = await toque('dt:d:78:3.0.0.0000');
    ok('🎞️ dos toques seguidos que no suben llevan direcciones distintas (si no, el segundo no se mueve)',
       /drop-nada-0\.gif/.test(gif(n2.data)) && /drop-nada-0\.gif/.test(gif(n3.data)) && gif(n2.data) !== gif(n3.data), gif(n2.data) + ' ' + gif(n3.data));
    ok('🎞️ si el cuarto toque no sube, el GIF es el del brillo (listo para abrir)', /drop-listo-0\.gif\?t=77\.4$/.test(gif(t4b.data)), JSON.stringify(t4b));
    const ab = await toque('dt:d:77:5.0.3.1011');
    ok('🎞️ «Abrir» contesta «ya va» sobre el mismo mensaje (tipo 6) y le pide el premio al objeto', ab?.type === 6, JSON.stringify(ab));
    const tx = D.textoPremioDrop({ nombre: 'Disco de Oro', rareza: 3, puntos: 1000, titulo: 'Aliento de Dragón' }, 'drop', 2, '700957',
      D.gifDrop('drop', 'titulo', 3, 'Aliento de Dragón'));
    ok('🎞️ el premio dice el título y los Puntos, y deja abrir el siguiente (el botón es de quien lo abrió)',
       /«Aliento de Dragón».*\+1\.000/.test(TX(tx)) && /Te quedan 2 Drops/.test(TX(tx))
       && PZ(tx, 2)[0].custom_id === 'dd:drop:x:700957' && /drop-titulo-aliento-de-dragon\.gif$/.test(gif(tx)), JSON.stringify(tx));
    // 🔴 «Te quedan 1 Drop» (encontrado al capturar, 20/11/2026): con uno, en singular
    const t1q = D.textoPremioDrop({ nombre: 'Maqueta', rareza: 0, puntos: 100 }, 'drop', 1, '700957');
    ok('🎞️ con uno solo cerrado dice «Te queda 1 Drop», en singular', /Te queda 1 Drop\./.test(TX(t1q)) && !/quedan 1/.test(TX(t1q)), TX(t1q));
    // 🏷️ (27/11/2026) un título dice dónde quedó; uno que ya tenías dice por qué salieron Puntos
    const tRep = D.textoPremioDrop({ nombre: 'Micrófono de Oro', rareza: 4, puntos: 10000, titulo: '', repe: 'Corona de Escamas' }, 'drop', 0, '700957');
    ok('🏷️ el título de un Drop dice que está en tu Inventario; uno repetido, que ya era tuyo y va en Puntos',
       /Inventario.*Títulos/.test(TX(tx)) && /«Corona de Escamas», que ya es tuyo: va en Puntos/.test(TX(tRep)) && !/Inventario/.test(TX(t1q)), TX(tRep));
    // 🎁 (31/12/2026) una pieza de la Tienda dice su nombre, y al mostrarla en el canal también
    const tPz = D.textoPremioDrop({ nombre: 'Vinilo', rareza: 2, puntos: 0, pieza: { id: 'F1', n: 'Marco: fuego', r: 2, c: 'carta' } }, 'drop', 0, '700957');
    const dmP = PZ(tPz, 2).find((b) => /^dm:/.test(b.custom_id || ''));
    ok('🎁 un Drop con una pieza de la Tienda dice cuál y no dice «+0 Puntos», y se puede mostrar en el canal',
       /«Marco: fuego»/.test(TX(tPz)) && !/\+0/.test(TX(tPz)) && dmP && dmP.custom_id.length <= 100 && /«Marco: fuego»/.test(TX(D.mostrarDrop(dmP.custom_id, '700957', '1'))), TX(tPz));
    // 📣 «Mostrarlo en el canal» (Dlx, 20/11/2026, «6C»): sólo desde Vinilo, y lo que sale es público y sin que suene nadie
    const mostrar = (p) => PZ(p, 2).find((b) => /^dm:/.test(b.custom_id || ''));
    ok('📣 una Maqueta no trae «Mostrarlo en el canal»; un Disco de Oro, sí (y es gris: el azul es «Abrir otro»)',
       !mostrar(t1q) && mostrar(tx)?.style === 2 && PZ(tx, 2).filter((b) => b.style === 1).length === 1, JSON.stringify(PZ(tx, 2)));
    // 🔁 una sola vez (revisión, 20/11/2026): el clic apaga el botón en tu mensaje y lo público sale APARTE
    SEGUIMIENTOS.length = 0;
    const sh = await pedir({ type: 3, guild_id: G.FFA, channel_id: '1', application_id: 'app', token: 'tok', member: { user: { id: '700957' } },
                             message: { id: '9', flags: 64 | 32768, components: tx.components },
                             data: { custom_id: mostrar(tx).custom_id, component_type: 2 } });
    await esperarSeguimientos();
    const pubM = SEGUIMIENTOS[0]?.cuerpo;
    ok('📣 mostrarlo apaga el botón en tu mensaje (tipo 7, «Ya lo mostraste»): no se puede publicar dos veces',
       sh.json?.type === 7 && (sh.json?.data?.flags & 32768)
       && PZ(sh.json?.data, 2).some((b) => /^dm:/.test(b.custom_id || '') && b.disabled && b.label === 'Ya lo mostraste'), JSON.stringify(sh.json));
    ok('📣 y manda aparte un mensaje PÚBLICO con la misma apertura y el mismo premio, sin que suene nadie',
       SEGUIMIENTOS.length === 1 && !((pubM?.flags || 0) & 64) && (pubM?.flags & 32768)
       && /<@700957> abrió un Dragón Drop: Disco de Oro/.test(TX(pubM)) && /«Aliento de Dragón».*\+1\.000/.test(TX(pubM))
       && /drop-titulo-aliento-de-dragon\.gif$/.test(gif(pubM)) && (pubM?.allowed_mentions?.parse || ['x']).length === 0
       && !pubM?.allowed_mentions?.users, JSON.stringify(pubM));
    const sh2 = await pedir({ type: 3, guild_id: G.FFA, channel_id: '1', member: { user: { id: '700957' } }, message: { id: '9', flags: 64 | 32768 },
                              data: { custom_id: 'dm:d:1:100:-', component_type: 2 } });
    ok('📣 y un botón de algo peor que Vinilo no muestra nada', (sh2.json?.data?.flags & 64) === 64 && /ya no anda/.test(TX(sh2.json?.data)), JSON.stringify(sh2.json));
  }
  // 🌙 «Tu nota» y «Perfiles» al pie del aviso de ganadores (18/11/2026): leen `noche:<n>` de KV, sólo a quien toca
  PUESTO['noche:700'] = JSON.stringify({ ev: '700', t: 'RED BULL BATALLA', sv: 'CEU', perf: [['Mats', 'mats'], ['Marcos', 'marcos']], p: [
    { n: 'Mats', k: 'mats', d: '700960', nota: 8.9, pos: 'Campeón', mvp: true, bat: false, eq: false, elo: [1046, 1090], pts: '7500',
      por: [['campeón', 0.89], ['ganó en Final', 0.78]], carta: false },
    { n: 'Marcos', k: 'marcos', d: '700961', nota: 6.6, pos: 'Semifinal', mvp: false, bat: true, eq: false, elo: [1008, 1018], pts: '4000',
      por: [['🔥 le ganó a Motera con 24 % de chance', 0.26]], carta: true }] });
  const boton = (id, cid) => pedir({ type: 3, guild_id: G.FFA, channel_id: '1', member: { user: { id } }, message: { id: '1' },
                                     data: { custom_id: cid, component_type: 2 } });
  const t1 = await boton('700960', 'nn:nota:700');
  const b1 = PZ(t1.json?.data, [2, 3, 5, 6, 7, 8]);
  ok('«Tu nota»: la suya, efímera, con su ELO, el MVP y por qué; sin tarjeta, «Consigue tu tarjeta»',
     (t1.json?.data?.flags & 64) === 64 && /Tu nota en RED BULL BATALLA: 8,9/.test(TX(t1.json?.data) || '') && /MVP/.test(TX(t1.json?.data) || '')
     && /1\.046 → \*\*1\.090/.test(TX(t1.json?.data) || '') && /ganó en Final \*\*\+0,8/.test(TX(t1.json?.data) || '')
     && b1.some((b) => /\/freestyle-rap\/tarjetas$/.test(b.url || '')), JSON.stringify(t1.json?.data));
  const t2 = await boton('700961', 'nn:nota:700');
  const b2 = PZ(t2.json?.data, [2, 3, 5, 6, 7, 8]);
  ok('«Tu nota» de otro: la suya (6,6, con su batacazo) y, con tarjeta, el link a su perfil',
     /6,6/.test(TX(t2.json?.data) || '') && /Batacazo de la noche/.test(TX(t2.json?.data) || '') && !/8,9/.test(TX(t2.json?.data) || '')
     && b2.some((b) => /\/freestyle-rap\/r\/marcos$/.test(b.url || '')), JSON.stringify(t2.json?.data));
  const t3 = await boton('700962', 'nn:nota:700');
  ok('«Tu nota» de quien no jugó (o no vinculó): se lo dice, con /vincular y La llave',
     /No te encuentro/.test(TX(t3.json?.data) || '') && /vincular/.test(TX(t3.json?.data) || ''), JSON.stringify(t3.json?.data));
  // 🔗 (21/11/2026) Dlx: «si el embed te dice que corras el slash command vincular, que cree un botón… te toma menos de 1 minuto»
  const b3 = PZ(t3.json?.data, 2);
  ok('🔗 y como te pide /vincular, trae el botón «Haz clic aquí para vincularte ≈1m» (y La llave; corto, 23/11/2026)',
     b3.some((b) => b.style === 5 && /\/cuenta\/verificar$/.test(b.url || '') && /Haz clic aquí para vincularte/.test(b.label)
       && /≈1m$/.test(b.label) && b.label.length <= 40) && b3.length >= 2, JSON.stringify(b3));
  const t4 = await boton('700962', 'nn:perf:700');
  const b4 = PZ(t4.json?.data, [2, 3, 5, 6, 7, 8]);
  ok('«Perfiles»: los del podio, con un botón a cada perfil', (t4.json?.data?.flags & 64) === 64 && /Mats/.test(TX(t4.json?.data) || '')
     && b4.map((b) => b.url).join() === 'https://underlegends.pages.dev/freestyle-rap/r/mats,https://underlegends.pages.dev/freestyle-rap/r/marcos',
     JSON.stringify(t4.json?.data));
  const t5 = await boton('700963', 'nn:nota:701');
  const t6 = await boton('700963', 'nn:nota:abc');
  ok('una noche que no está guardada lo dice; un botón roto, también', /ya no está guardada/.test(TX(t5.json?.data) || '')
     && /ya no anda/.test(TX(t6.json?.data) || ''), JSON.stringify([t5.json?.data, t6.json?.data]));
  delete PUESTO['noche:700'];
}

console.log('\n/WEBSITE Y /NOTIFY\n');

{
  const r = await pedir({ type: 2, guild_id: G.FFA, channel_id: '1',
                          member: { user: { id: '700900' } }, data: { name: 'website' } });
  const bots = PZ(r.json?.data, [2, 3, 5, 6, 7, 8]);
  ok('/website deja el botón a la página', bots.some((b) => /underlegends\.pages\.dev/.test(b.url || '')),
     JSON.stringify(r.json?.data));
  // 🔴 SIN DMs: Dlx, 25/09/2026, «no debería usar el bot para enviarte DMs,
  // sino activar la notificación al celular o dispositivo». Y se elige en
  // Discord: «seleccionar los servidores o para todos».
  const r2 = await pedir({ type: 2, guild_id: G.FFA, channel_id: '1',
                           member: { user: { id: '700901' } }, data: { name: 'notify' } });
  const b2 = PZ(r2.json?.data, [2, 3, 5, 6, 7, 8]);
  const act = (bs) => bs.find((b) => b.style === 5) || {};
  ok('/notify en FFA viene con FFA elegido y el botón lleva a la campana con eso',
     /underlegends\.pages\.dev\/freestyle-rap\/avisos\/FFA$/.test(act(b2).url || ''), JSON.stringify(b2).slice(0, 160));
  ok('trae el menú de servidores y «Todos»', b2.some((b) => b.custom_id === 'ntf:svs') &&
     b2.some((b) => b.custom_id === 'ntf:todos'));
  ok('y dice que es para el celular o la compu', /celular o compu/.test(texto(r2)), texto(r2).slice(0, 80));
  const r3 = await pedir({ type: 2, user: { id: '700902' }, data: { name: 'notify' } });
  const b3 = PZ(r3.json?.data, [2, 3, 5, 6, 7, 8]);
  ok('fuera de un servidor de la Liga, todos', /\/freestyle-rap\/avisos\/todos$/.test(act(b3).url || ''), JSON.stringify(b3).slice(0, 160));
  const r4 = await pedir({ type: 3, guild_id: G.FFA, member: { user: { id: '700903' } },
                           data: { custom_id: 'ntf:svs', component_type: 3, values: ['FFA', 'SR'] } });
  const b4 = PZ(r4.json?.data, [2, 3, 5, 6, 7, 8]);
  ok('elegir en el menú redibuja el panel con la elección en el link',
     r4.json?.type === 7 && /\/freestyle-rap\/avisos\/FFA,SR$/.test(act(b4).url || ''), act(b4).url);
  const r5 = await pedir({ type: 3, guild_id: G.FFA, member: { user: { id: '700904' } },
                           data: { custom_id: 'ntf:todos', component_type: 2 } });
  ok('«Todos» deja el link en todos y se saca el botón',
     /\/freestyle-rap\/avisos\/todos$/.test(act(PZ(r5.json?.data, [2, 3, 5, 6, 7, 8])).url || '') &&
     !PZ(r5.json?.data, [2, 3, 5, 6, 7, 8]).some((b) => b.custom_id === 'ntf:todos'));
  const r6 = await pedir({ type: 3, guild_id: G.FFA, member: { user: { id: '700905' } },
                           data: { custom_id: 'ntf:off', component_type: 2 } });
  ok('un botón de un panel viejo (el de los DMs) muestra el de ahora',
     r6.json?.type === 7 && /celular o compu/.test(texto(r6)));
  const { panelNotify } = await import('./worker.js');
  const p7 = panelNotify('FFA', ['DRA', 'SR'], null);
  ok('si el vigía no escucha ese servidor, no lo ofrece y lo dice',
     !PZ(p7, 3)[0].options.some((o) => o.value === 'FFA') && /Todavía no se escuchan/.test(TX(p7)));
  ok('y nadie queda anotado a DMs: el único link es la página',
     b2.filter((b) => b.style === 5).every((b) => /^https:\/\/underlegends\.pages\.dev\//.test(b.url)));
}

console.log('\n/VERIFICAR\n');

{
  const { diagnostico, banderasEn, proximaVuelta } = await import('./worker.js');
  // ✅ el rol con forma de ID: desde el 12/10/2026 el Worker lo da él (`darMiembro()`), y sólo con un ID de verdad
  const P = { guild: G.DRA, rol: MIEMBRO_DRA, paises: { R_AR: 'ar', R_US: 'us', R_CL: 'cl' },
              revisa: ['700700'] };
  ok('las banderas de un apodo, sin repetir', JSON.stringify(banderasEn('Juan 🇦🇷🔥🇦🇷')) === '["ar"]');
  const d1 = diagnostico(null, P);
  ok('fuera de DRA: nada', !d1.enDra && !d1.rol && !d1.paises.length);
  const d2 = diagnostico({ roles: ['R_AR'], user: { username: 'x' } }, P);
  ok('en DRA con rol de país y sin Miembro', d2.enDra && !d2.rol && d2.paises.join() === 'ar');
  const d3 = diagnostico({ roles: [P.rol, 'R_AR', 'R_CL'], user: {} }, P);
  ok('dos roles de país son dos', d3.rol && d3.paises.length === 2);
  const d4 = diagnostico({ roles: ['R_CL'], nick: 'Ana 🇺🇸', user: {} }, P);
  ok('Estados Unidos gana si aparece, como en pais_por_rol', d4.paises.join() === 'us');
  const d5 = diagnostico({ roles: [], nick: 'Ana 🇵🇪', user: {} }, P);
  ok('sin rol de país, la bandera del apodo', d5.paises.join() === 'pe');
  const v1 = proximaVuelta(Date.parse('2026-09-25T16:30:00Z'));   // 12:30 PM ET
  ok('de día, la vuelta de :52', v1 && v1.toISOString() === '2026-09-25T16:52:00.000Z',
     v1 && v1.toISOString());
  const v2 = proximaVuelta(Date.parse('2026-09-25T08:00:00Z'));   // 4:00 AM ET
  // de 3 a 11 AM ET no corre nada (Dlx, 25/09/2026): la primera es la de las 11:22
  ok('de madrugada, la de las 11:22', v2 && v2.toISOString() === '2026-09-25T15:22:00.000Z',
     v2 && v2.toISOString());

  // el comando entero, con un miembro de mentira en DRA
  const antes = globalThis.fetch;
  const ROLES_PUESTOS = [];
  const pedirVer = async (id, miembro, estado) => {
    globalThis.fetch = async (url, opc = {}) => {
      if (/\/roles\//.test(String(url)) && String(opc.method || '').toUpperCase() === 'PUT') {
        ROLES_PUESTOS.push(String(url));
        return new Response(null, { status: 204 });
      }
      return String(url).indexOf('/members/') >= 0
        ? new Response(JSON.stringify(miembro || {}), { status: estado || 200 })
        : new Response('{}', { status: 200 });
    };
    env.DISCORD_TOKEN = 'x';
    META.porton = P;
    try {
      return await pedir({ type: 2, guild_id: G.DRA, channel_id: '1',
                           member: { user: { id } }, data: { name: 'verificar' } });
    } finally {
      globalThis.fetch = antes;
      delete env.DISCORD_TOKEN;
      delete META.porton;
    }
  };
  let r = await pedirVer('700001', null, 404);
  ok('fuera de DRA: lo dice y ofrece entrar', /no te encuentro/.test(texto(r)), texto(r));
  r = await pedirVer('700002', { roles: [], user: { username: 'sinpais' } });
  ok('sin país: lo pide', /No encuentro tu \*\*país\*\*/.test(texto(r)), texto(r));
  r = await pedirVer('700003', { roles: ['R_AR', 'R_CL'], user: {} });
  ok('dos países: pide dejar uno', /deja uno solo/.test(texto(r)), texto(r));
  r = await pedirVer('700004', { roles: ['R_AR'], user: {} });
  const bots = PZ(r.json?.data, [2, 3, 5, 6, 7, 8]);
  ok('completo sin Miembro: se lo damos EN EL MOMENTO (Dlx, 12/10/2026: «A»), y dice cuándo sale la tarjeta',
     /Te dimos el rol de \*\*Miembro\*\*/.test(texto(r)) && /Eres Miembro/.test(texto(r))
     && /próxima vuelta arranca/.test(texto(r)) && ROLES_PUESTOS.some((u) => u.endsWith('/members/700004/roles/' + P.rol)), texto(r));
  ok('y siempre con el botón para seguirlo en la página («B»)',
     bots.some((b) => b.style === 5 && /\/cuenta\/verificar$/.test(b.url)), JSON.stringify(bots));
  await esperarSeguimientos();
  ok('y lo anota en la cola, para que esa vuelta lo encuentre', !!PUESTO['reg:700004']);
  r = await pedirVer('700700', { roles: ['R_AR'], user: {} });
  ok('a quien revisa un admin no se le promete el rol, ni se le da', /lo revisa un admin/.test(texto(r))
     && !ROLES_PUESTOS.some((u) => /\/members\/700700\//.test(u)), texto(r));
  r = await pedirVer('700006', { roles: ['R_AR'], pending: true, user: {} });
  ok('quien no aceptó las reglas de DRA: se las pide, y no se le da nada', /aceptar las reglas/.test(texto(r))
     && !ROLES_PUESTOS.some((u) => /\/members\/700006\//.test(u)), texto(r));
  r = await pedir({ type: 2, guild_id: G.DRA, channel_id: '1',
                    member: { user: { id: '700005' } }, data: { name: 'verificar' } });
  ok('sin token ni portón, hace lo de /card: anota y explica', /Ya te anoté/.test(texto(r)), texto(r));
}

console.log('\nVERIFICARSE DESDE LA PÁGINA, ENTRANDO A DRA\n');

{
  // 🔑 Dlx, 01/10/2026: «que te entres a DRA automáticamente», el país elegido
  // en la página (su «A») y el Miembro, del ciclo (su otra «A»).
  // (IDs de 15 cifras, como los de Discord: los mensajes del chat piden un ID de verdad)
  const P = { guild: G.DRA, rol: MIEMBRO_DRA, paises: { R_AR: 'ar', R_US: 'us', R_CL: 'cl' },
              revisa: ['700000000700699'] };
  // un Discord de mentira: de quién es cada permiso, quién está en DRA y todo lo que se le pidió
  const USUARIOS = {
    permisoNuevo1234567890: { id: '700000000700601', username: 'nuevo', global_name: 'Nuevo' },
    permisoChile1234567890: { id: '700000000700602', username: 'chileno', global_name: 'Chileno' },
    permisoDosBand12345678: { id: '700000000700603', username: 'dos', global_name: 'Dos 🇦🇷🇨🇱' },
    permisoRevisa123456789: { id: '700000000700699', username: 'revisado', global_name: 'Revisado' },
    permisoKonan1234567890: { id: '999111', username: 'konan', global_name: 'Konan' },
    permisoBaja12345678901: { id: '700000000700650', username: 'baja', global_name: 'Baja' },
    permisoLleno1234567890: { id: '700000000700660', username: 'lleno', global_name: 'Lleno' },
    // los de «sin otro viaje a Discord» (02/01/2027): Miembro con su país, Miembro sin país, con país y sin el rol, y de afuera
    permisoMiembro12345678: { id: '700000000700604', username: 'miembro', global_name: 'Miembro' },
    permisoSinPais12345678: { id: '700000000700605', username: 'sinpais', global_name: 'Sin País' },
    permisoCasi12345678901: { id: '700000000700606', username: 'casi', global_name: 'Casi' },
    permisoFuera1234567890: { id: '700000000700607', username: 'fuera', global_name: 'Fuera' },
  };
  const DRA = {
    700000000700602: { roles: ['R_CL'], pending: false, user: { id: '700000000700602', username: 'chileno' } },
    700000000700603: { roles: [], pending: false, nick: '', user: { id: '700000000700603', username: 'dos', global_name: 'Dos 🇦🇷🇨🇱' } },
    700000000700699: { roles: [], pending: false, user: { id: '700000000700699', username: 'revisado' } },
    700000000700604: { roles: [MIEMBRO_DRA, 'R_CL'], pending: false, nick: '', user: { id: '700000000700604', username: 'miembro', global_name: 'Miembro', avatar: 'f0t0' } },
    700000000700605: { roles: [MIEMBRO_DRA], pending: false, nick: '', user: { id: '700000000700605', username: 'sinpais', global_name: 'Sin País' } },
    700000000700606: { roles: ['R_AR'], pending: false, nick: '', user: { id: '700000000700606', username: 'casi', global_name: 'Casi' } },
  };
  const LLAMADAS = [];
  let entrarDa = null;   // lo que contesta el PUT de entrar, cuando no es lo normal
  let usuariosDa = 200, chatDa = 200;
  const antes = globalThis.fetch;
  globalThis.fetch = async (url, opc = {}) => {
    const u = String(url), m = String(opc.method || 'GET').toUpperCase(), hs = opc.headers || {};
    LLAMADAS.push({ u, m, hs, body: opc.body ? JSON.parse(opc.body) : null });
    if (u.endsWith('/users/@me') || u.endsWith('/oauth2/@me')) {
      if (usuariosDa !== 200) return new Response('{"message":"x"}', { status: usuariosDa });
      const tok = String(hs.Authorization || '').replace(/^Bearer /, '');
      const yo = USUARIOS[tok];
      if (!yo) return new Response('{"message":"401: Unauthorized"}', { status: 401 });
      // el permiso de OTRA app (`otra:` adelante): Discord lo da por bueno, y `discordDe()` lo tiene que rechazar
      const app = tok.startsWith('otra') ? '999999999999999999' : APP_ID;
      return new Response(JSON.stringify(u.endsWith('/oauth2/@me') ? { application: { id: app }, user: yo } : yo), { status: 200 });
    }
    if (/\/guilds\/\d+\?with_counts=true$/.test(u)) return new Response('{"approximate_member_count":3096}', { status: 200 });
    if (/\/channels\/\d+\/messages$/.test(u)) return new Response(chatDa === 200 ? '{"id":"1"}' : '{}', { status: chatDa });
    const mr = u.match(/\/guilds\/(\d+)\/members\/(\d+)(?:\/roles\/(\w+))?$/);
    if (!mr) return new Response('{}', { status: 404 });
    const [, , id, rol] = mr;
    if (rol && m === 'PUT') {
      if (!DRA[id]) return new Response('{"code":10007}', { status: 404 });
      DRA[id].roles.push(rol);
      return new Response(null, { status: 204 });
    }
    if (m === 'PUT') {
      if (entrarDa) return new Response(JSON.stringify(entrarDa.cuerpo || {}), { status: entrarDa.status });
      if (DRA[id]) return new Response(null, { status: 204 });
      DRA[id] = { roles: [], pending: true, user: { id, username: 'x' } };
      return new Response(JSON.stringify(DRA[id]), { status: 201 });
    }
    return DRA[id] ? new Response(JSON.stringify(DRA[id]), { status: 200 })
      : new Response('{"message":"Unknown Member","code":10007}', { status: 404 });
  };
  env.DISCORD_TOKEN = 'x';
  META.porton = P;
  const ver = async (cuerpo, seguido = false) => {
    RELOJ += seguido ? 5 : 60000;
    const r = await worker.fetch(new Request('https://x/cuenta/verificar', { method: 'POST',
      body: JSON.stringify(cuerpo) }), env, ctx);
    let j = null;
    try { j = JSON.parse(await r.text()); } catch (e) { j = null; }
    return { status: r.status, json: j || {} };
  };
  const { CANAL_BIENVENIDA: CHAT, HILO_VERIF: HILO } = await import('./verificar_dc.js');
  const enCanal = (c, id) => LLAMADAS.filter((l) => l.m === 'POST' && l.u.endsWith('/channels/' + c + '/messages') && JSON.stringify(l.body).includes(id));
  const pusoRol = (id) => LLAMADAS.filter((l) => l.m === 'PUT' && l.u.indexOf('/members/' + id + '/roles/') >= 0);
  try {
    let r = await ver({ token: 'corto' });
    ok('un permiso con forma rara se rechaza sin preguntarle a Discord', r.status === 400 && !LLAMADAS.length);
    r = await ver({ token: 'permisoQueNoExiste12345' });
    ok('un permiso que Discord no reconoce: 401', r.status === 401 && r.json.error === 'discord');

    // 1 · quien no está en DRA: el bot lo mete, y entra pendiente
    LLAMADAS.length = 0;
    r = await ver({ token: 'permisoNuevo1234567890' });
    const entro = LLAMADAS.find((l) => l.m === 'PUT' && /\/members\/700000000700601$/.test(l.u));
    ok('fuera de DRA: el bot lo mete, con su permiso', r.status === 200 && r.json.entro === true && entro &&
       entro.body.access_token === 'permisoNuevo1234567890' && /^Bot /.test(entro.hs.Authorization),
       JSON.stringify(r.json));
    ok('sin ningún rol en el cuerpo: entra pendiente y el país va después', entro && !('roles' in entro.body));
    ok('y el registro de auditoría de DRA dice de dónde vino', entro && /underlegends/.test(
      decodeURIComponent(entro.hs['X-Audit-Log-Reason'] || '')));
    ok('la página se entera de que falta aceptar las reglas, y de los países para elegir',
       r.json.pendiente === true && r.json.completo === false && r.json.opciones.join() === 'ar,cl,us',
       JSON.stringify(r.json));
    // 2 · pendiente y elige país: no se le pone nada todavía
    LLAMADAS.length = 0;
    r = await ver({ token: 'permisoNuevo1234567890', pais: 'ar' });
    ok('🔴 pendiente: el país NO se pone (un rol puede saltearse las reglas de DRA)',
       r.status === 200 && r.json.pendiente && !r.json.puso && !pusoRol('700000000700601').length, JSON.stringify(r.json));
    ok('ni se lo vuelve a meter: ya está', !LLAMADAS.some((l) => l.m === 'PUT'));
    await esperarSeguimientos();
    ok('y pendiente no se anota: el ciclo no lo busca todavía', !PUESTO['reg:700000000700601']);
    ok('👋 ni se le da la bienvenida todavía', !enCanal(CHAT, '700000000700601').length && !enCanal(HILO, '700000000700601').length);
    // 3 · aceptó las reglas: ahora sí
    DRA['700000000700601'].pending = false;
    r = await ver({ token: 'permisoNuevo1234567890' });
    ok('aceptó las reglas y no tiene país: lo pide', !r.json.pendiente && !r.json.paises.length &&
       !r.json.completo && !pusoRol('700000000700601').length, JSON.stringify(r.json));
    // ▶️ al completarse, el ciclo en ese momento (13/11/2026): de día sí, de madrugada no
    const CICLOS = [];
    const avisos0 = env.AVISOS;
    env.AVISOS = { idFromName: () => 'liga', get: () => ({ fetch: async (u) => { if (String(u).endsWith('/ciclo-verificar')) CICLOS.push(String(u)); return new Response('{"ok":true}'); } }) };
    // ⏰ la PRÓXIMA 1 PM ET y la próxima 4 AM ET desde el reloj, no una fecha fija (14/11/2026): con `Math.max(RELOJ,
    // '2026-11-13T18:00Z')` la prueba pasaba hasta ese día, y después corría con la hora real —a la 1 AM ET no es de
    // día— y CI se ponía rojo con cualquier commit. El reloj sigue sin ir nunca para atrás
    const proxima = (hUtc) => { const d = new Date(RELOJ); d.setUTCHours(hUtc, 0, 0, 0); if (d.getTime() < RELOJ) d.setUTCDate(d.getUTCDate() + 1); return d.getTime(); };
    RELOJ = proxima(18);   // 1 PM ET
    r = await ver({ token: 'permisoNuevo1234567890', pais: 'ar' });
    await esperarSeguimientos();
    ok('▶️ completo de día: larga el ciclo en ese momento y la página lo sabe',
       r.json.corre === true && CICLOS.length === 1, JSON.stringify([r.json.corre, CICLOS]));
    const deMiembro = (id) => pusoRol(id).filter((l) => l.u.endsWith('/roles/' + P.rol));
    const dePais = (id) => pusoRol(id).filter((l) => /\/roles\/R_/.test(l.u));
    ok('elige Argentina: el bot le pone ESE rol de DRA, y una sola vez',
       r.json.puso === 'ar' && r.json.paises.join() === 'ar' && r.json.completo === true &&
       dePais('700000000700601').length === 1 && /\/roles\/R_AR$/.test(dePais('700000000700601')[0].u), JSON.stringify(r.json));
    ok('✅ y con todo completo, el Miembro en el momento (Dlx, 12/10/2026: «A»)',
       r.json.dimos === true && r.json.rol === true && deMiembro('700000000700601').length === 1, JSON.stringify(r.json));
    await esperarSeguimientos();
    const bvW = enCanal(CHAT, '700000000700601'), lvW = enCanal(HILO, '700000000700601');
    ok('👋 quien se verifica en la página tiene la bienvenida del panel, una vez: lo menciona sólo a él y trae «Saludar»', bvW.length === 1
      && JSON.stringify(bvW[0].body.allowed_mentions) === '{"users":["700000000700601"]}' && /#3096/.test(JSON.stringify(bvW[0].body))
      && PZ(bvW[0].body, 2).some((x) => x.custom_id === 'vdc:hola:700000000700601'), JSON.stringify(bvW.map((l) => l.body)).slice(0, 300));
    ok('… y su renglón en LIGA GLOBAL ID, con el país y sin que suene nadie', lvW.length === 1
      && /^\|\|LIGAID\|Nuevo\|[^|]+\|700000000700601\|web\|\|$/.test(lvW[0].body.content) && !lvW[0].body.allowed_mentions.parse.length, lvW[0] && lvW[0].body.content);
    const reg = JSON.parse(PUESTO['reg:700000000700601'] || '{}');
    ok('completo: queda anotado como «yo», así la vuelta del ciclo lo encuentra',
       reg.id === '700000000700601' && reg.por === 'yo' && reg.sv === 'DRA', JSON.stringify(reg));
    ok('y dice cuándo es esa vuelta', /^\d{4}-\d\d-\d\dT\d\d:(22|52):00/.test(r.json.vuelta || ''), r.json.vuelta);
    RELOJ = proxima(9);   // 4 AM ET: madrugada
    r = await ver({ token: 'permisoNuevo1234567890', pais: 'cl' });
    await esperarSeguimientos();
    ok('🌙 completo de madrugada: no larga el ciclo (ahí no hay), queda la vuelta de las 11:22',
       r.json.corre === false && CICLOS.length === 1 && /T16:22:00/.test(r.json.vuelta || ''), JSON.stringify([r.json.corre, r.json.vuelta, CICLOS]));
    env.AVISOS = avisos0;
    ok('👋 y volver a tocar «Verificarme» no repite la bienvenida', enCanal(CHAT, '700000000700601').length === 1 && enCanal(HILO, '700000000700601').length === 1);
    ok('con rol de país ya puesto, otro país no se pone: cambiarlo es cosa de DRA (y el Miembro, una sola vez)',
       dePais('700000000700601').length === 1 && deMiembro('700000000700601').length === 1 && r.json.paises.join() === 'ar' && !r.json.puso);

    // 4 · los que ya estaban en DRA
    LLAMADAS.length = 0; chatDa = 403;   // y si DRA no deja escribir en el chat, verificarse vale igual
    r = await ver({ token: 'permisoChile1234567890', pais: 'ar' });
    await esperarSeguimientos(); chatDa = 200;
    ok('ya en DRA con su rol de Chile: no se lo mete ni se le toca el país; el Miembro, sí',
       r.json.entro === false && r.json.paises.join() === 'cl'
       && !LLAMADAS.some((l) => l.m === 'PUT' && !l.u.endsWith('/roles/' + P.rol)) && r.json.dimos === true,
       JSON.stringify(r.json));
    r = await ver({ token: 'permisoDosBand12345678' });
    ok('dos banderas en el nombre y ningún rol: dos países, y se pueden arreglar acá',
       r.json.paises.length === 2 && r.json.porRol === false && !r.json.completo, JSON.stringify(r.json));
    r = await ver({ token: 'permisoDosBand12345678', pais: 'cl' });
    ok('elige uno: el rol gana sobre las banderas, como en pais_por_rol',
       r.json.puso === 'cl' && r.json.paises.join() === 'cl', JSON.stringify(r.json));
    r = await ver({ token: 'permisoRevisa123456789', pais: 'ar' });
    await esperarSeguimientos();
    ok('a quien revisa un admin: el país sí, pero no se anota ni se le promete nada',
       r.json.revisa === true && !r.json.completo && !PUESTO['reg:700000000700699'], JSON.stringify(r.json));
    ok('👋 ni bienvenida', !enCanal(CHAT, '700000000700699').length);
    ok('🔴 y a quien revisa un admin la página no le da el Miembro nunca',
       !LLAMADAS.some((l) => l.u.endsWith('/members/700000000700699/roles/' + P.rol)));
    r = await ver({ token: 'permisoChile1234567890', pais: 'zz' });
    ok('un país que DRA no tiene: 400, sin tocar nada', r.status === 400 && r.json.error === 'pais');

    // 5 · lo que no es el camino normal
    LLAMADAS.length = 0;
    r = await ver({ token: 'permisoKonan1234567890' });
    ok('quien ya está cargado (`d:`): «listo», sin mirar DRA', r.json.listo === true &&
       !LLAMADAS.some((l) => /\/guilds\//.test(l.u)));
    PUESTO['olvido:700000000700650'] = '1';
    r = await ver({ token: 'permisoBaja12345678901' });
    ok('quien borró sus datos no vuelve con un toque: ni entra a DRA', r.json.olvido === true &&
       !LLAMADAS.some((l) => /\/members\/700000000700650/.test(l.u)));
    delete PUESTO['olvido:700000000700650'];
    entrarDa = { status: 400, cuerpo: { code: 30001, message: 'Maximum number of guilds reached (100)' } };
    r = await ver({ token: 'permisoLleno1234567890' });
    ok('con el máximo de servidores lo dice («lleno»)', r.status === 403 && r.json.error === 'lleno');
    entrarDa = { status: 403, cuerpo: { code: 40007, message: 'The user is banned from this guild.' } };
    r = await ver({ token: 'permisoLleno1234567890' });
    ok('si DRA no lo deja entrar, «no_deja»', r.status === 403 && r.json.error === 'no_deja');
    entrarDa = { status: 403, cuerpo: { code: 50001, message: 'Missing Access' } };
    r = await ver({ token: 'permisoLleno1234567890' });
    ok('un permiso sin «unirse a servidores»: «permiso», para pedirlo de nuevo',
       r.status === 403 && r.json.error === 'permiso');
    entrarDa = null;
    usuariosDa = 429;
    r = await ver({ token: 'permisoChile1234567890' });
    ok('si Discord frena (429): 503, no «permiso malo»', r.status === 503 && r.json.error === 'discord_ocupado');
    usuariosDa = 200;
    delete META.porton;
    r = await ver({ token: 'permisoChile1234567890' });
    ok('sin el portón en KV no inventa: 503 «porton»', r.status === 503 && r.json.error === 'porton');
    META.porton = P;
    let frenada = null;
    for (let k = 0; k < 8 && !frenada; k++) {
      const x = await ver({ token: 'permisoChile1234567890' }, true);
      if (x.status === 429) frenada = x;
    }
    ok('y lleva el freno de Mi cuenta (escribe en Discord)', frenada && frenada.json.error === 'espera');
    // 6 · 🔑 SIN OTRO VIAJE A DISCORD (02/01/2027). En DRA había 2.997 con el rol Miembro y la página sólo conocía a los 561 que ya
    // cargó el ciclo: los otros 2.436 entraban bien y leían «Te falta un paso», y el botón los mandaba otra vez a Discord
    {
      const SESION = { ['m'.repeat(43)]: '700000000700604', ['p'.repeat(43)]: '700000000700605', ['c'.repeat(43)]: '700000000700606', ['f'.repeat(43)]: '700000000700607', ['k'.repeat(43)]: '999111' };
      const avisos1 = env.AVISOS; let abiertas = 0;
      env.AVISOS = { idFromName: () => 'liga', get: () => ({ fetch: async (u, o) => {
        const b = o && o.body ? JSON.parse(o.body) : {};
        if (String(u).endsWith('/sesion/nueva')) { abiertas += 1; return new Response(JSON.stringify({ ses: 'n'.repeat(43) })); }
        if (String(u).endsWith('/sesion/quien')) return SESION[b.ses] ? new Response(JSON.stringify({ quien: SESION[b.ses] })) : new Response('{}', { status: 404 });
        return new Response('{"ok":true}', { status: /\/persona\?/.test(String(u)) ? 404 : 200 });
      } }) };
      const pide = async (ruta, cuerpo, ses, seguido) => {
        RELOJ += seguido ? 5 : 60000; LLAMADAS.length = 0;
        const x = await worker.fetch(new Request('https://x' + ruta, { method: 'POST', body: JSON.stringify(cuerpo), headers: ses ? { 'x-lg-ses': ses.repeat(43) } : {} }), env, ctx);
        await esperarSeguimientos();
        return { status: x.status, json: JSON.parse(await x.text()), cookie: x.headers.get('set-cookie') || '' };
      };
      const escribio = () => LLAMADAS.filter((l) => l.m !== 'GET').map((l) => l.m + ' ' + l.u.split('/guilds/')[1]);
      const aDiscord = () => LLAMADAS.some((l) => /@me$/.test(l.u));
      let x = await pide('/cuenta', { token: 'permisoMiembro12345678' });
      ok('🔑 entrar siendo Miembro de DRA con su país: la página ya sabe que está verificado, en el mismo viaje', x.status === 200 && x.json.rapero === '' && x.json.verif
         && x.json.verif.completo === true && x.json.verif.rol === true && x.json.verif.paises.join() === 'cl', JSON.stringify(x.json));
      ok('… queda anotado para que el ciclo lo cargue, y en DRA no se toca nada', JSON.parse(PUESTO['reg:700000000700604'] || '{}').por === 'yo' && !escribio().length, escribio());
      x = await pide('/cuenta', { token: 'permisoSinPais12345678' });
      ok('Miembro sin país: no está completo, y trae los países para elegir ahí mismo', x.json.verif && x.json.verif.enDra === true && !x.json.verif.completo && !x.json.verif.paises.length
         && x.json.verif.opciones.join() === 'ar,cl,us' && !PUESTO['reg:700000000700605'], JSON.stringify(x.json));
      x = await pide('/cuenta', { token: 'permisoCasi12345678901' });
      ok('🔴 con país y sin el rol Miembro: entrar NO se lo da, lo tiene que tocar', x.json.verif && x.json.verif.completo === false && x.json.verif.rol === false && !escribio().length
         && !PUESTO['reg:700000000700606'], JSON.stringify([x.json, escribio()]));
      x = await pide('/cuenta', { token: 'permisoFuera1234567890' });
      ok('quien no está en DRA: se lo dice, y entrar no lo mete', x.status === 200 && x.json.verif && x.json.verif.enDra === false && !escribio().length, JSON.stringify(x.json));
      x = await pide('/cuenta', { token: 'permisoRevisa123456789' });
      ok('a quien revisa un admin, entrar tampoco lo da por verificado', x.json.verif && x.json.verif.revisa === true && !x.json.verif.completo && !PUESTO['reg:700000000700699'], JSON.stringify(x.json));
      PUESTO['olvido:700000000700604'] = '1';
      x = await pide('/cuenta', { token: 'permisoMiembro12345678' });
      ok('🔴 y a quien borró sus datos no se lo vuelve a anotar por entrar', x.status === 200 && !x.json.verif, JSON.stringify(x.json));
      delete PUESTO['olvido:700000000700604'];
      // con la sesión: el navegador que se olvidó de quién eres (el iPhone, a los 7 días)
      abiertas = 0;
      x = await pide('/cuenta', {}, 'm');
      ok('🔁 «¿quién soy?» con la sesión: su cuenta, con nombre y foto, sin ir a Discord por otro permiso ni abrir otra sesión', x.status === 200 && x.json.id === '700000000700604' && x.json.n === 'Miembro'
         && x.json.av === '700000000700604/f0t0' && x.json.verif.completo === true && !aDiscord() && !abiertas && !x.cookie, JSON.stringify([x.json, abiertas, x.cookie]));
      x = await pide('/cuenta', {}, 'k');
      ok('… y de quien ya está cargado, su rapero y sus tarjetas', x.json.rapero === 'Konan' && x.json.clave === 'konan' && Array.isArray(x.json.cs) && x.json.n === 'Konan' && !x.json.verif, JSON.stringify(x.json));
      x = await pide('/cuenta', {});
      ok('sin sesión y sin permiso: 401, sin preguntarle nada a nadie', x.status === 401 && x.json.error === 'sesion' && !LLAMADAS.length, JSON.stringify(x.json));
      x = await pide('/cuenta', {}, 'z');
      ok('con una sesión que no existe: 401', x.status === 401 && x.json.error === 'sesion');
      x = await pide('/cuenta/verificar', {});
      ok('verificarse sin sesión y sin permiso: 401 «sesion» (la página va a Discord una vez)', x.status === 401 && x.json.error === 'sesion' && !LLAMADAS.length, JSON.stringify(x.json));
      x = await pide('/cuenta/verificar', { pais: 'us' }, 'f');
      ok('🔴 con la sesión y sin estar en DRA: no lo mete nadie, se le dice que falta', x.status === 200 && x.json.enDra === false && !x.json.error && !escribio().length, JSON.stringify([x.json, escribio()]));
      x = await pide('/cuenta/verificar', { pais: 'us' }, 'p');
      ok('🔑 con la sesión elige su bandera y queda verificado, sin otro viaje', x.status === 200 && x.json.puso === 'us' && x.json.completo === true && x.json.entro === false && !aDiscord()
         && !LLAMADAS.some((l) => l.m === 'PUT' && /\/members\/\d+$/.test(l.u)), JSON.stringify([x.json, escribio()]));
      ok('… anotado para el ciclo, y sin «bienvenido»: ya era de DRA', JSON.parse(PUESTO['reg:700000000700605'] || '{}').por === 'yo' && !enCanal(CHAT, '700000000700605').length, PUESTO['reg:700000000700605']);
      x = await pide('/cuenta/verificar', {}, 'c');
      ok('con país y sin el rol: al tocar, el Miembro en el momento y su bienvenida', x.json.dimos === true && x.json.completo === true && pusoRol('700000000700606').length === 1
         && enCanal(CHAT, '700000000700606').length === 1, JSON.stringify(x.json));
      let fr = null;
      for (let k = 0; k < 10 && !fr; k++) { const y = await pide('/cuenta', {}, 'm', true); if (y.status === 429) fr = y; }
      ok('y «¿quién soy?» tiene su freno', fr && fr.json.error === 'espera');
      env.AVISOS = avisos1;
    }
    // el proxy de Pages la deja pasar
    const { default: proxy } = await import('./paginas/_worker.js');
    let fue = null;
    globalThis.fetch = async (u) => { fue = String(u); return new Response('{"ok":true}', { status: 200 }); };
    await proxy.fetch(new Request('https://underlegends.pages.dev/api/cuenta/verificar', { method: 'POST',
      body: '{"token":"x"}' }), { ASSETS: { fetch: async () => new Response('<html>', { status: 200 }) } });
    ok('el proxy de la página la manda al Worker', !!fue && /\/cuenta\/verificar$/.test(fue), fue);
    fue = null;
    const envQ = { ASSETS: { fetch: async () => new Response('<html>', { status: 200 }) } };
    const quien = (hs) => proxy.fetch(new Request('https://underlegends.pages.dev/api/cuenta', { method: 'POST', body: '{}', headers: hs || {} }), envQ);
    const sin = await quien();
    ok('«¿quién soy?» sin sesión lo contesta la página: 401, sin gastar el Worker', sin.status === 401 && fue === null, fue);
    await quien({ cookie: 'lg_ses=' + 'm'.repeat(43) });
    ok('… y con sesión, sí va al Worker', !!fue && /\/cuenta$/.test(fue), fue);
  } finally {
    globalThis.fetch = antes;
    delete env.DISCORD_TOKEN;
    delete META.porton;
  }
}

console.log('\n🛡️ EL FRENO POR IP\n');

{
  // 🛡️ Dlx, 14/10/2026: «Las dos», a «contra un DDoS que agote la cuota gratis». La página frena a una IP que pasa su
  // techo; otra IP sigue pasando. Y el Worker no frena a Discord, a la página (cf-worker / IP de Cloudflare) ni al ciclo
  const antes = globalThis.fetch;
  globalThis.fetch = async () => new Response('{"ok":true}', { status: 200, headers: { 'content-type': 'application/json' } });
  const { default: proxy } = await import('./paginas/_worker.js');
  const ASSETS = { fetch: async () => new Response('<html>', { status: 200 }) };
  const pedir = (ip) => proxy.fetch(new Request('https://underlegends.pages.dev/api/lobby', { headers: { 'cf-connecting-ip': ip } }), { ASSETS });
  try {
    const cods = [];
    for (let i = 0; i < 305; i++) cods.push((await pedir('203.0.113.7')).status);
    const otra = (await pedir('198.51.100.9')).status;
    const r429 = await pedir('203.0.113.7');
    ok('la página: 300 pedidos de una IP en un minuto pasan, el 301 en adelante recibe 429 con Retry-After, y otra IP sigue',
      cods.slice(0, 300).every((c) => c === 200) && cods.slice(300).every((c) => c === 429) && otra === 200
      && r429.status === 429 && r429.headers.get('retry-after') === '60', JSON.stringify([cods.filter((c) => c === 429).length, otra]));
  } finally {
    globalThis.fetch = antes;
  }
  // el Worker: 240 por minuto a quien lo llama directo, y nada a Discord, a la página ni al ciclo
  const ip = '192.0.2.44';
  const directo = () => worker.fetch(new Request('https://w/no-existe-' + Math.random(), { headers: { 'cf-connecting-ip': ip } }), env, ctx);
  // (la página de verdad: `cf-worker` con su nombre Y la IP de los Workers de Cloudflare, medido el 10/11/2026)
  const desdePagina = () => worker.fetch(new Request('https://w/no-existe', { headers: { 'cf-connecting-ip': '2a06:98c0:3600::103', 'cf-worker': 'underlegends.pages.dev' } }), env, ctx);
  const deCloudflare = () => worker.fetch(new Request('https://w/no-existe', { headers: { 'cf-connecting-ip': '2a06:98c0:3600::103' } }), env, ctx);
  const cw = [];
  for (let i = 0; i < 245; i++) cw.push((await directo()).status);
  const pag = (await desdePagina()).status, cfl = (await deCloudflare()).status;
  ok('el Worker: el 241 de una IP directa recibe 429; lo que pide la página sin IP y las IP de Cloudflare, no',
    cw.slice(0, 240).every((c) => c !== 429) && cw.slice(240).every((c) => c === 429) && pag !== 429 && cfl !== 429,
    JSON.stringify([cw.filter((c) => c === 429).length, pag, cfl]));
  // y lo que pide la página CON la IP de quien mira se cuenta por esa IP (`pag:`), aparte de la directa
  const conIP = (x) => worker.fetch(new Request('https://w/no-existe', { headers: { 'cf-connecting-ip': '2a06:98c0:3600::103', 'cf-worker': 'underlegends.pages.dev', 'x-lg-ip': x } }), env, ctx);
  const cp = [];
  for (let i = 0; i < 242; i++) cp.push((await conIP('203.0.113.50')).status);
  const otraP = (await conIP('203.0.113.51')).status;
  ok('el Worker: lo que pide la página se cuenta por la IP de quien mira: el 241 de esa persona frena, otra no',
    cp.slice(0, 240).every((c) => c !== 429) && cp.slice(240).every((c) => c === 429) && otraP !== 429,
    JSON.stringify([cp.filter((c) => c === 429).length, otraP]));
  // 🔴 los dos encabezados que cualquiera puede mandar (pasada del 19/10/2026): un `x-lg-ip` distinto en cada pedido desde
  // afuera, o un `x-lg-ciclo` inventado, ya no esquivan el freno: se cuenta la IP real
  const ipFalsa = '192.0.2.99';
  const truco = [];
  for (let i = 0; i < 242; i++) {
    truco.push((await worker.fetch(new Request('https://w/no-existe', { headers: { 'cf-connecting-ip': ipFalsa,
      'x-lg-ip': '198.51.100.' + (i % 200), 'x-lg-ciclo': 'cualquiera' } }), env, ctx)).status);
  }
  ok('desde afuera, inventar la IP de la página o la clave del ciclo no esquiva el freno: se cuenta la IP real',
    truco.slice(0, 240).every((c) => c !== 429) && truco.slice(240).every((c) => c === 429), JSON.stringify(truco.filter((c) => c === 429).length));
  // 🔴 Y LOS DOS AGUJEROS DE `cf-worker` (pasada del 09/11/2026): cualquier Worker de Cloudflare lo manda, así que otro
  // Worker sin `x-lg-ip` no se frenaba nunca, y con un `x-lg-ip` distinto en cada pedido era una persona nueva cada vez
  const otroWorker = (x) => worker.fetch(new Request('https://w/no-existe', { headers: Object.assign({ 'cf-connecting-ip': '2a06:98c0:3600::7',
    'cf-worker': 'cualquiera.workers.dev' }, x ? { 'x-lg-ip': x } : {}) }), env, ctx);
  const ow = [];
  for (let i = 0; i < 242; i++) ow.push((await otroWorker(i % 2 ? '198.51.100.' + (i % 200) : '')).status);
  ok('otro Worker de Cloudflare (sin la IP de quien mira o inventándola) se frena entero en el 241: ya no esquiva el freno',
    ow.slice(0, 240).every((c) => c !== 429) && ow.slice(240).every((c) => c === 429), JSON.stringify(ow.filter((c) => c === 429).length));
  // y desde afuera, decir que se es la página (`cf-worker`) sin la IP de un Worker tampoco: se cuenta la IP real
  const ipDisfraz = '192.0.2.123';
  const df = [];
  for (let i = 0; i < 242; i++) {
    df.push((await worker.fetch(new Request('https://w/no-existe', { headers: { 'cf-connecting-ip': ipDisfraz,
      'cf-worker': 'underlegends.pages.dev', 'x-lg-ip': '198.51.100.' + (i % 200) } }), env, ctx)).status);
  }
  ok('desde afuera, decir que se es la página (cf-worker) no esquiva el freno: sin la IP de un Worker se cuenta la IP real',
    df.slice(0, 240).every((c) => c !== 429) && df.slice(240).every((c) => c === 429), JSON.stringify(df.filter((c) => c === 429).length));
  // y la página de verdad sin la IP de quien mira (el lobby, lo de KV, las vistas previas) sigue sin freno: ya pasó el suyo
  const pg = [];
  for (let i = 0; i < 245; i++) pg.push((await desdePagina()).status);
  ok('la página de verdad sin la IP de quien mira no se frena (ya pasó por el freno de Pages)', pg.every((c) => c !== 429),
    JSON.stringify(pg.filter((c) => c === 429).length));
  // IPv6: se cuenta el bloque /64, así rotar direcciones adentro de él no esquiva el freno
  const v6 = [];
  for (let i = 0; i < 242; i++) {
    v6.push((await worker.fetch(new Request('https://w/no-existe', { headers: { 'cf-connecting-ip': '2001:db8:aa:bb:' + (i % 50).toString(16) + '::1' } }), env, ctx)).status);
  }
  ok('IPv6 se cuenta por su bloque /64: rotar la dirección adentro no esquiva el freno',
    v6.slice(0, 240).every((c) => c !== 429) && v6.slice(240).every((c) => c === 429), JSON.stringify(v6.filter((c) => c === 429).length));
  ok('con el binding de Cloudflare manda él', await (async () => {
    let n = 0;
    const env2 = Object.assign({}, env, { FRENO_IP: { limit: async () => ({ success: ++n <= 2 }) } });
    const x = [];
    for (let i = 0; i < 3; i++) x.push((await worker.fetch(new Request('https://w/no-existe', { headers: { 'cf-connecting-ip': '192.0.2.99' } }), env2, ctx)).status);
    return x[0] !== 429 && x[1] !== 429 && x[2] === 429;
  })());
}

console.log('\n🔗 LA VISTA PREVIA DE CADA PERFIL\n');

{
  // 🔗 Dlx, 13/10/2026: «que el link de cada perfil tenga un fondo diferente». Al bot que arma la vista previa le llega su
  // nombre, sus números y su tarjeta; a la gente, la página de siempre. HTMLRewriter no existe en Node: uno de mentira que
  // anota qué se le hizo a cada selector
  const antes = globalThis.fetch, antesRW = globalThis.HTMLRewriter;
  globalThis.HTMLRewriter = class {
    constructor() { this.hs = []; }
    on(sel, h) { this.hs.push([sel, h]); return this; }
    transform() {
      const hecho = {};
      for (const [sel, h] of this.hs) {
        h.element({ setAttribute: (a, v) => { hecho[sel] = v; }, setInnerContent: (v) => { hecho[sel] = v; },
          remove: () => { hecho[sel] = '(sacado)'; },
          // 🔎 lo que se suma al <head> y al <body> (la canónica, los datos estructurados y el texto de `seo()`)
          append: (v) => { hecho[sel] = (hecho[sel] || '') + v; }, prepend: (v) => { hecho[sel] = v + (hecho[sel] || ''); } });
      }
      return new Response(JSON.stringify(hecho), { status: 200, headers: { 'content-type': 'text/html' } });
    }
  };
  const lobby = { temporada: 't1', cartas: ['temporada', 'competitivo', 'servidor', 'pais'],
    tabla: [{ n: 'Oasis', k: 'oasis', cc: 'cl', pos: 1, ovr: 95, rg: 'SS', ev: 23, sv: 'FFA', c: ['servidor', 'temporada'], cv: 'aa.bb.cc.dd' }] };
  const perfiles = { p: { lejos: { f: { n: 'Lejos 🇦🇷', k: 'lejos', pos: 250, ovr: 50, ev: 1, c: ['servidor'], cv: 'x.y.z.w' } } } };
  const pedidos = [];
  // 🔄 las miniaturas armadas en R2 (`og/<tipo>/<slug>.jpg`): las que estén acá contestan el HEAD con su ETag
  const ogEtag = {};
  globalThis.fetch = async (u) => {
    pedidos.push(String(u));
    if (/\/lobby\?json=1$/.test(String(u))) return new Response(JSON.stringify(lobby), { status: 200 });
    if (/\/perfiles$/.test(String(u))) return new Response(JSON.stringify(perfiles), { status: 200 });
    if (/\/avisos\/crews$/.test(String(u))) return new Response(JSON.stringify({ crews: [{ id: 'KS', nombre: 'Knowledge Sombrío', sigla: 'KS', gente: ['a', 'b', 'c'], logo: '' }] }), { status: 200 });
    const og = /\/og\/([a-z]+\/[a-z0-9-]+)\.jpg$/.exec(String(u));
    if (og && ogEtag[og[1]]) return new Response(null, { status: 200, headers: { etag: ogEtag[og[1]] } });
    return new Response('{}', { status: 404 });
  };
  // 🌎 `global_vista.json` (24/11/2026): lo que la vista previa de una ficha del Ranking global lee del sitio
  const VISTA_GLOBAL = { gazir: ['Gazir', 'es', 'pro', 43], 'l-oasis': ['Oasis', 'cl', 'liga', 72], nadie: ['Nadie', '', 'plaza', 0] };
  // 🏆 y `global_historia.json`, para la de cada competencia
  const HIST = { p: { gazir: { s: 'gazir', t: [[1, 'FMS España', '2023/2024', 'Finals'], [2, 'FMS España', '2024/2025', 'Jornada 5']] },
    bnet: { s: 'bnet', t: [[1, 'FMS España', '2020/2021', 'Final']] } } };
  // 🎬 y `reels_vista.json` (24/11/2026), para la de cada reel: {o: [ids del feed], r: {id: [título, canal, «A vs B»]}}
  const REELS = { o: ['dQw4w9WgXcQ', 'abc_DEF-123'], r: { dQw4w9WgXcQ: ['Konan vs Axinu | Octavos FFA', 'Freestyle For All', 'Konan vs Axinu'],
    'abc_DEF-123': ['Una batalla sin nombres', 'DRA', ''] } };
  const ASSETS = { fetch: async (q) => {
    const u = String((q && q.url) || q);
    if (/\/global_vista\.json$/.test(u)) return new Response(JSON.stringify(VISTA_GLOBAL), { status: 200 });
    if (/\/global_historia\.json$/.test(u)) return new Response(JSON.stringify(HIST), { status: 200 });
    if (/\/reels_vista\.json$/.test(u)) return new Response(JSON.stringify(REELS), { status: 200 });
    return new Response('<html>la de siempre</html>', { status: 200 });
  } };
  // ⚡ un módulo nuevo en cada pedido (21/11/2026): las vistas guardan lo que leen un minuto (`jsonDelOrigen()`), y estas
  // pruebas cambian el lobby entre un pedido y otro. Con el mismo módulo verían el de antes
  let vuelta = 0;
  const ver = async (ruta, ua) => {
    pedidos.length = 0;
    const { default: proxy } = await import('./paginas/_worker.js?v=' + (++vuelta));
    const r = await proxy.fetch(new Request('https://underlegends.pages.dev' + ruta, { headers: { 'user-agent': ua } }), { ASSETS });
    const t = await r.text();
    let j = null;
    try { j = JSON.parse(t); } catch (e) { j = null; }
    return { t, j, pedidos: pedidos.slice() };
  };
  const DISCORD = 'Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)';
  try {
    // 🧭 CADA PÁGINA CON VISTA PREVIA TIENE QUE PASAR POR EL WORKER (19/11/2026): `_routes.json` dice qué rutas llegan a
    // `_worker.js`, y lo demás lo sirve Pages directo. Competencias, Invita y gana e Inventario entraron a `PAGINAS` sin
    // entrar acá, y en vivo daban `og.png` mientras esta prueba (que llama al Worker sin pasar por Pages) daba verde
    {
      const { readFileSync } = await import('node:fs');
      const rutas = JSON.parse(readFileSync(new URL('./paginas/_routes.json', import.meta.url), 'utf8')).include || [];
      const src = readFileSync(new URL('./paginas/_worker.js', import.meta.url), 'utf8');
      const bloque = (src.match(/const PAGINAS = \{([\s\S]*?)\r?\n\};/) || [])[1] || '';
      const pags = [...bloque.matchAll(/^ {2}([a-z]+): \[/gm)].map((m) => m[1]);
      const faltan = pags.filter((k) => !rutas.includes('/freestyle-rap/' + k));
      ok('las ' + pags.length + ' páginas de PAGINAS están en _routes.json (si no, el Worker no las ve y la vista previa es la genérica)',
        pags.length >= 14 && !faltan.length, 'faltan: ' + faltan.join(', '));
    }
    let r = await ver('/freestyle-rap/r/oasis', DISCORD);
    ok('Discord pega el link de Oasis: su nombre con bandera, sus números y su Temporada de imagen (con su versión)',
      r.j && r.j.title === 'Oasis 🇨🇱 · Liga Global de Freestyle' && /#1 de la T1 · OVR 95 · Rango SS · 23 eventos\./.test(r.j['meta[property="og:description"]'])
      && r.j['meta[property="og:image"]'] === 'https://pub-70d5821d06a8432c9cffd0c102195000.r2.dev/oasis/temporada.webp?v=aa'
      && r.j['meta[property="og:image:width"]'] === '(sacado)' && r.j['meta[property="og:url"]'] === 'https://underlegends.pages.dev/freestyle-rap/r/oasis',
    JSON.stringify(r.j));
    ok('y sin el servidor: sale sólo si lo eligió (Dlx, 12/10/2026)', r.j && !/FFA/.test(r.j['meta[property="og:description"]']));
    // 🔎 lo que leen Google y las IA (21/11/2026, el plan de alcance): la canónica, el perfil como ProfilePage con la
    // marca y el sitio, y el texto para quien no corre JavaScript, escapado
    {
      const cab = (r.j && r.j.head) || '', ld = /<script type="application\/ld\+json">(.*?)<\/script>/.exec(cab);
      let g = null;
      try { g = ld && JSON.parse(ld[1]); } catch (e) { g = null; }
      const tipos = g ? g['@graph'].map((x) => x['@type']).join(',') : '';
      ok('el perfil para Google: canónica, Under Legends + el sitio + ProfilePage de Oasis, y el texto en <noscript>',
        /<link rel="canonical" href="https:\/\/underlegends\.pages\.dev\/freestyle-rap\/r\/oasis">/.test(cab)
        && tipos === 'Organization,WebSite,ProfilePage' && g['@graph'][2].mainEntity.name === 'Oasis'
        && g['@graph'][1].name === 'Under Legends' && /^<noscript><main><h1>Oasis 🇨🇱 · Liga Global de Freestyle<\/h1>/.test(r.j.body || ''),
      JSON.stringify(r.j && { head: r.j.head, body: r.j.body }));
    }
    for (const ua of ['Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)',
      'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot@anthropic.com)',
      'Mozilla/5.0 (compatible; Google-InspectionTool/1.0;)']) {
      r = await ver('/freestyle-rap/r/oasis', ua);
      ok('y la IA o la prueba de Search Console (' + ua.match(/(GPTBot|ClaudeBot|Google-InspectionTool)/)[1] + ') también reciben la vista',
        r.j && r.j.title === 'Oasis 🇨🇱 · Liga Global de Freestyle' && /<noscript>/.test(r.j.body || ''), r.t.slice(0, 80));
    }
    // un nombre con «</script>» no cierra el bloque de datos ni se cuela en el texto
    lobby.tabla.push({ n: 'Malo</script><b>x', k: 'malo', pos: 9, ovr: 40, ev: 1, c: [] });
    r = await ver('/freestyle-rap/r/malo', DISCORD);
    ok('un nombre con «</script>»: escapado en los datos (\\u003c) y en el texto (&lt;)',
      r.j && !/Malo<\/script>/.test(r.j.head || '') && /Malo\\u003c\/script>/.test(r.j.head || '') && /Malo&lt;\/script&gt;/.test(r.j.body || ''),
      JSON.stringify(r.j && { head: r.j.head, body: r.j.body }));
    lobby.tabla.pop();
    // la portada: siempre con la marca, también sin la imagen de cine, y una sola canónica para / y /freestyle-rap
    for (const ruta of ['/', '/freestyle-rap', '/freestyle-rap/']) {
      r = await ver(ruta, 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)');
      ok('la portada por ' + ruta + ': canónica /freestyle-rap/, Under Legends como sitio y el texto de lo que es',
        r.j && /href="https:\/\/underlegends\.pages\.dev\/freestyle-rap\/"/.test(r.j.head || '') && /"WebSite"/.test(r.j.head || '')
        && /Batallas de rap online en español/.test(r.j.body || ''), r.t.slice(0, 120));
    }
    // y el Ranking global con lo que se busca en Google
    r = await ver('/freestyle-rap/ranking/global', 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)');
    ok('el Ranking global: «Ranking global de freestyle 2026», con su canónica',
      r.j && r.j.title === 'Ranking global de freestyle 2026 · Liga Global de Freestyle'
      && /href="https:\/\/underlegends\.pages\.dev\/freestyle-rap\/ranking\/global"/.test(r.j.head || ''), JSON.stringify(r.j && r.j.title));
    // 🌎 y cada ficha del Ranking global (24/11/2026): su nombre y su puesto, con su miniatura de cine si ya está
    ogEtag['glob/gazir'] = '"abcdef0123456789"';
    r = await ver('/freestyle-rap/ranking/global/gazir', DISCORD);
    ok('la ficha de Gazir: su nombre, su puesto y su miniatura (og/glob/gazir.jpg, con su versión)',
      r.j && r.j.title === 'Gazir · Ranking global de freestyle' && /^#43 del Ranking global de freestyle 2026 · Pro\./.test(r.j['meta[property="og:description"]'] || '')
      && r.j['meta[property="og:image"]'] === 'https://pub-70d5821d06a8432c9cffd0c102195000.r2.dev/og/glob/gazir.jpg?v=abcdef012345', JSON.stringify(r.j));
    delete ogEtag['glob/gazir'];
    r = await ver('/freestyle-rap/ranking/global/l-oasis', DISCORD);
    ok('sin miniatura todavía: la del Ranking, con su nombre igual', r.j && r.j.title === 'Oasis · Ranking global de freestyle'
      && /og\/p\/ranking\.png$/.test(r.j['meta[property="og:image"]'] || ''), JSON.stringify(r.j));
    r = await ver('/freestyle-rap/ranking/global/nadie', DISCORD);
    ok('quien todavía no sumó: sin puesto', r.j && /^En el Ranking global de freestyle 2026 · Under\./.test(r.j['meta[property="og:description"]'] || ''), JSON.stringify(r.j));
    // 🪪 y su perfil (`/freestyle-rap/global/<clave>`): la misma vista previa
    ogEtag['glob/gazir'] = '"abcdef0123456789"';
    r = await ver('/freestyle-rap/global/gazir', DISCORD);
    ok('el perfil global de Gazir: la misma vista previa que su ficha', r.j && r.j.title === 'Gazir · Ranking global de freestyle'
      && /og\/glob\/gazir\.jpg\?v=abcdef012345$/.test(r.j['meta[property="og:image"]'] || ''), JSON.stringify(r.j && r.j.title));
    delete ogEtag['glob/gazir'];
    // 🏆 la de una competencia: su nombre y lo que sabemos de ella
    r = await ver('/freestyle-rap/competencia/fms-espana', DISCORD);
    ok('la competencia FMS España: su nombre, 2 títulos de 2 campeones y 3 podios', r.j && r.j.title === 'FMS España · Ranking global de freestyle'
      && /^2 títulos de 2 campeones y 3 podios/.test(r.j['meta[property="og:description"]'] || ''), JSON.stringify(r.j && [r.j.title, r.j['meta[property="og:description"]']]));
    // 🔎 lo que ven Google, Bing y las IA de lo que no tenía nada propio (31/12/2026)
    r = await ver('/freestyle-rap/entrada', DISCORD);
    ok('la Entrada: su título, su canónica y a dónde seguir sin JavaScript', r.j && /^Dónde rapear online en español/.test(r.j.title)
      && /rel="canonical" href="https:\/\/underlegends\.pages\.dev\/freestyle-rap\/entrada"/.test(r.j.head || '')
      && (String(r.j.body).match(/<li><a href=/g) || []).length >= 10, JSON.stringify(r.j && r.j.title));
    r = await ver('/freestyle-rap/ranking/competitivo', DISCORD);
    const rT = await ver('/freestyle-rap/ranking/temporada', DISCORD);
    ok('cada pestaña del Ranking, con su título y su canónica', r.j && rT.j && /^Ranking competitivo/.test(r.j.title) && /^Ranking de la temporada/.test(rT.j.title)
      && /freestyle-rap\/ranking\/competitivo">/.test(r.j.head || ''), JSON.stringify([r.j && r.j.title, rT.j && rT.j.title]));
    r = await ver('/en', DISCORD);
    ok('/en es la portada, no otra página', r.j && /rel="canonical" href="https:\/\/underlegends\.pages\.dev\/freestyle-rap\/"/.test(r.j.head || ''), String(r.j && r.j.head).slice(0, 160));
    r = await ver('/freestyle-rap/cuenta', DISCORD);
    ok('Tu cuenta tiene una sola dirección: la de la raíz', !r.j || /href="https:\/\/underlegends\.pages\.dev\/cuenta"/.test(r.j.head || ''), String(r.j && r.j.head).slice(0, 160));
    r = await ver('/freestyle-rap/competencia/no-existe', DISCORD);
    ok('una competencia que no conocemos: la del Ranking global', r.j && r.j.title === 'Ranking global de freestyle 2026 · Liga Global de Freestyle', JSON.stringify(r.j && r.j.title));
    // 🎬 la de un reel (24/11/2026): quiénes, de qué batalla y de qué canal, con la miniatura de YouTube y SUS medidas
    r = await ver('/freestyle-rap/reels/dQw4w9WgXcQ', DISCORD);
    ok('un reel: quiénes se enfrentan, la batalla y el canal, la miniatura de YouTube con 480×360 y su canónica',
      r.j && r.j.title === 'Konan vs Axinu · Videos' && r.j['meta[property="og:description"]'] === 'Konan vs Axinu | Octavos FFA · Freestyle For All'
      && r.j['meta[property="og:image"]'] === 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg'
      && r.j['meta[property="og:image:width"]'] === '480' && r.j['meta[property="og:image:height"]'] === '360'
      && /rel="canonical" href="https:\/\/underlegends\.pages\.dev\/freestyle-rap\/videos\/dQw4w9WgXcQ"/.test(r.j.head || '')
      && !r.pedidos.some((u) => /global/.test(u)), JSON.stringify(r.j && [r.j.title, r.j['meta[property="og:image:width"]'], r.pedidos]));
    r = await ver('/freestyle-rap/reels/abc_DEF-123', DISCORD);
    ok('un reel sin nombres: su título', r.j && r.j.title === 'Una batalla sin nombres · Videos'
      && r.j['meta[property="og:description"]'] === 'Una batalla sin nombres · DRA', JSON.stringify(r.j && r.j.title));
    r = await ver('/freestyle-rap/reels/zzzzzzzzzzz', DISCORD);
    const r2 = await ver('/freestyle-rap/reels/no-es-un-id', DISCORD);
    ok('un reel que no está, o que no es un video: la de la página de Videos, con las medidas del cartel',
      r.j && r.j.title === 'Videos · Liga Global de Freestyle' && r2.j && r2.j.title === 'Videos · Liga Global de Freestyle'
      && !r.j['meta[property="og:image:width"]'], JSON.stringify([r.j && r.j.title, r2.j && r2.j.title]));
    // 🎬 «Videos» (25/11/2026): la dirección nueva da la misma vista previa que la vieja
    r = await ver('/freestyle-rap/videos/abc_DEF-123', DISCORD);
    ok('un reel por /videos/: su título, como por /reels/', r.j && r.j.title === 'Una batalla sin nombres · Videos', JSON.stringify(r.j && r.j.title));
    r = await ver('/freestyle-rap/ranking/global/no-existe', DISCORD);
    ok('una clave que no está: la del Ranking global', r.j && r.j.title === 'Ranking global de freestyle 2026 · Liga Global de Freestyle', JSON.stringify(r.j && r.j.title));
    r = await ver('/freestyle-rap/r/lejos', 'WhatsApp/2.23');
    ok('quien no está entre los 200: de los perfiles, con la carta que tiene (Servidor) y sin repetir la bandera',
      r.j && r.j.title === 'Lejos 🇦🇷 · Liga Global de Freestyle' && /\/lejos\/servidor\.webp\?v=z$/.test(r.j['meta[property="og:image"]'])
      && r.pedidos.some((u) => /\/perfiles$/.test(u)), JSON.stringify(r.j));
    // 🔄 y con su cartel armado, la dirección lleva la versión del archivo (19/11/2026, Dlx: «esta ya estaba remakeada,
    // porque sigue apareciendo este viejo»: Discord guarda la imagen por su dirección, y ésta no cambiaba al rehacerla)
    ogEtag['perfil/lejos'] = '"4df2746b5da02cbf31fd70e2b44eb607"';
    r = await ver('/freestyle-rap/r/lejos', DISCORD);
    ok('con su cartel en R2: la imagen lleva la versión del archivo (?v= del ETag), así una rehecha es otra dirección',
      r.j && r.j['meta[property="og:image"]'] === 'https://pub-70d5821d06a8432c9cffd0c102195000.r2.dev/og/perfil/lejos.jpg?v=4df2746b5da0', JSON.stringify(r.j));
    ogEtag['perfil/lejos'] = '"0a0a0a0a0a0a0a0a0a0a"';
    r = await ver('/freestyle-rap/r/lejos', DISCORD);
    ok('rehecha (otro ETag): otra dirección', r.j && /og\/perfil\/lejos\.jpg\?v=0a0a0a0a0a0a$/.test(r.j['meta[property="og:image"]']), JSON.stringify(r.j));
    delete ogEtag['perfil/lejos'];
    // 🔤 la de una crew, también escrita con otras mayúsculas (19/11/2026): la página abre `/crew/ks` como KS
    ogEtag['crew/ks'] = '"fd55c2ad78db0000"';
    for (const ruta of ['/freestyle-rap/crew/KS', '/freestyle-rap/crew/ks']) {
      r = await ver(ruta, DISCORD);
      ok('la crew por ' + ruta + ': su nombre y su miniatura, con su versión, y la canónica de la crew (KS)',
        r.j && r.j['meta[property="og:title"]'] === 'Knowledge Sombrío · crew de la Liga Global'
        && r.j['meta[property="og:image"]'] === 'https://pub-70d5821d06a8432c9cffd0c102195000.r2.dev/og/crew/ks.jpg?v=fd55c2ad78db'
        && /href="https:\/\/underlegends\.pages\.dev\/freestyle-rap\/crew\/KS"/.test(r.j.head || ''), JSON.stringify(r.j));
    }
    r = await ver('/freestyle-rap/crew/nadie', DISCORD);
    ok('una crew que no existe: la vista previa de siempre', r.t === '<html>la de siempre</html>', r.t.slice(0, 80));
    delete ogEtag['crew/ks'];
    r = await ver('/freestyle-rap/r/oasis', 'Mozilla/5.0 (Linux; Android 14) Chrome/130');
    ok('a la gente, la página de siempre y sin pedir nada', r.t === '<html>la de siempre</html>' && !r.pedidos.length, r.t.slice(0, 80));
    r = await ver('/freestyle-rap/r/nadie', DISCORD);
    ok('un perfil que no existe: la vista previa de la Liga, como antes', r.t === '<html>la de siempre</html>', r.t.slice(0, 80));
    // 🏟️ y la de cada servidor (Dlx, 14/10/2026: «que FRZ tenga su link propio… con su thumbnail personalizado»)
    lobby.svs = [{ sv: 'FRZ', sigla: 'FRZ', nombre: 'Freestyle Zone', color: '#26B3A6' },
      { sv: 'SR', sigla: 'SNK', nombre: 'Snake Rap', color: '#E0670B', tag: 'TALENTOS' }];
    r = await ver('/freestyle-rap/sv/FRZ', DISCORD);
    ok('Discord pega el link de FRZ: su nombre, su imagen (/og/frz.png) y su color en la barrita',
      r.j && r.j.title === 'Freestyle Zone · Liga Global de Freestyle'
      && r.j['meta[property="og:image"]'] === 'https://underlegends.pages.dev/og/frz.png'
      && r.j['meta[name="theme-color"]'] === '#26B3A6' && r.j['meta[property="og:url"]'] === 'https://underlegends.pages.dev/freestyle-rap/sv/FRZ',
    JSON.stringify(r.j));
    r = await ver('/freestyle-rap/sv/snk', DISCORD);
    ok('por la sigla también (SNK es Snake Rap), con su tag', r.j && r.j['meta[property="og:image"]'] === 'https://underlegends.pages.dev/og/sr.png'
      && /^Talentos\./.test(r.j['meta[property="og:description"]']), JSON.stringify(r.j));
    ok('y una sola canónica para Snake Rap: /sv/SR, también abierta por /sv/snk (la del mapa del sitio)',
      r.j && /<link rel="canonical" href="https:\/\/underlegends\.pages\.dev\/freestyle-rap\/sv\/SR">/.test(r.j.head || ''), String(r.j && r.j.head).slice(0, 120));
    r = await ver('/freestyle-rap/sv/FRZ', 'Mozilla/5.0 (Linux; Android 14) Chrome/130');
    ok('a la gente, la página de siempre', r.t === '<html>la de siempre</html>' && !r.pedidos.length, r.t.slice(0, 80));
    r = await ver('/freestyle-rap/sv/TWR', DISCORD);
    ok('un servidor que no es de la Liga: la vista previa de la Liga', r.t === '<html>la de siempre</html>', r.t.slice(0, 80));
    // ⚡ la memoria de las vistas (21/11/2026): con el mismo módulo, dos vistas seguidas leen el lobby UNA vez, y una clave
    // que no puede ser de nadie no le pregunta nada a nadie
    {
      const { default: px } = await import('./paginas/_worker.js?memo=1');
      const pedirV = async (ruta) => (await px.fetch(new Request('https://underlegends.pages.dev' + ruta,
        { headers: { 'user-agent': DISCORD } }), { ASSETS })).text();
      pedidos.length = 0;
      await pedirV('/freestyle-rap/r/oasis');
      await pedirV('/freestyle-rap/r/oasis');
      await pedirV('/freestyle-rap/sv/FRZ');
      const lobbys = pedidos.filter((u) => /\/lobby\?json=1$/.test(u)).length;
      pedidos.length = 0;
      await pedirV('/freestyle-rap/r/%3Cscript%3E');
      ok('las vistas leen el lobby una vez por minuto (3 vistas, ' + lobbys + ' pedido del lobby), y una clave imposible no pide nada',
        lobbys === 1 && !pedidos.some((u) => /lobby|perfiles/.test(u)), String(lobbys) + ' · ' + pedidos.join(','));
    }
    // 🔎 una dirección inventada debajo de una página: la canónica es la de la madre (el sondeo del 21/11/2026)
    r = await ver('/freestyle-rap/ligas/%3Csvg%3E', 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)');
    ok('una liga inventada (/ligas/<svg>): la canónica es /freestyle-rap/ligas',
      r.j && /href="https:\/\/underlegends\.pages\.dev\/freestyle-rap\/ligas"/.test(r.j.head || ''), String(r.j && r.j.head).slice(0, 140));
    r = await ver('/freestyle-rap/ranking/' + 'x'.repeat(300), 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)');
    ok('una pestaña del ranking de 300 letras: la canónica es /freestyle-rap/ranking',
      r.j && /href="https:\/\/underlegends\.pages\.dev\/freestyle-rap\/ranking"/.test(r.j.head || ''), String(r.j && r.j.head).slice(0, 140));
  } finally {
    globalThis.fetch = antes;
    globalThis.HTMLRewriter = antesRW;
  }
}

console.log('\nTU CARTA SIN TU FOTO\n');

{
  // 📸 Dlx, 01/10/2026, con la captura de MILICA: «que le aparezca la opción…
  // para verificarse a través del website». Sólo a quien pide SU carta.
  const antes = globalThis.fetch, antesR2 = env.CARTAS;
  const R2 = {}, puestos = [], mandados = [];
  env.CARTAS = {
    head: async (k) => (k in R2 ? { key: k } : null),
    put: async (k) => { puestos.push(k); R2[k] = 1; },
  };
  let cdn = 200;
  globalThis.fetch = async (url, opc = {}) => {
    const u = String(url);
    if (u.includes('cdn.discordapp.com')) return new Response(cdn === 200 ? 'webp' : '', { status: cdn });
    if (u.includes('/webhooks/')) mandados.push(JSON.parse(opc.body));
    return new Response('{}', { status: 200 });
  };
  const pedirMia = async (id, avatar, extra = {}) => {
    mandados.length = 0;
    const r = await pedir(Object.assign({ type: 2, guild_id: G.FFA, application_id: 'app', token: 'tk',
      member: { user: { id, avatar } }, data: { name: 'card' } }, extra));
    await esperarSeguimientos();
    return r;
  };
  try {
    let r = await pedirMia('999111', 'abc123');
    ok('la carta sale igual, pública', r.json?.type === 4 && !(r.json?.data?.flags & 64));
    ok('verificado, con foto en Discord y sin la de la temporada: se la guarda ya',
       puestos.includes('fotos/t1/konan.webp'), JSON.stringify(puestos));
    ok('y se lo dice sólo a él, con la hora en la de quien lee',
       mandados.length === 1 && (mandados[0].flags & 64) && /ya la guardé/.test(TX(mandados[0])) &&
       /<t:\d+:t>/.test(TX(mandados[0])), JSON.stringify(mandados));
    ok('🔴 la primera foto NO gasta el cambio de la temporada', !PUESTO['foto:t1:konan']);
    r = await pedirMia('999111', 'abc123');
    ok('con la foto ya guardada, ni un mensaje ni otra escritura', !mandados.length &&
       puestos.filter((k) => k === 'fotos/t1/konan.webp').length === 1);
    delete R2['fotos/t1/konan.webp'];
    puestos.length = 0;
    r = await pedirMia('999111', null);
    ok('sin foto en Discord: que se ponga una, sin guardar el gris de Discord',
       !puestos.length && mandados.length === 1 && /no tienes foto en Discord/.test(TX(mandados[0])));
    cdn = 404;
    r = await pedirMia('999111', 'muerto');
    ok('si el CDN no la da, se calla: la carta ya salió y el ciclo reintenta', !puestos.length && !mandados.length);
    cdn = 200;
    r = await pedirMia('999777', 'abc123');
    const b = PZ(mandados[0], 2)[0] || {};
    ok('sin verificar: «verifícate en la página», con el botón (lo que pidió Dlx)',
       mandados.length === 1 && /verificados en DRA/.test(TX(mandados[0])) &&
       b.url === 'https://underlegends.pages.dev/cuenta/verificar' && !puestos.length, JSON.stringify(mandados));
    r = await pedirMia('999555', 'abc123', { data: { name: 'card', options: [{ name: 'nombre', value: 'Konan' }] } });
    ok('la carta de OTRO: ningún aviso, ninguna foto', !mandados.length && !puestos.length);
  } finally {
    globalThis.fetch = antes;
    env.CARTAS = antesR2;
  }
}

console.log('\nLAS LIBRES: LA TEMPORADA Y LA SERVIDOR, SIN VERIFICAR\n');

{
  // su propia carta, por su ID, que está en `dn:` y no en `d:`
  let r = await pedir({ type: 2, guild_id: G.FFA, member: { user: { id: '999777' } },
    data: { name: 'card' } });
  let c = r.json?.data?.components;
  ok('/card encuentra a quien está en `dn:`', r.json?.type === 4 && !!galeria(c),
     (TX(r.json?.data) || '').slice(0, 80));
  ok('y abre en su Servidor', (galeria(c)?.items?.[0]?.media?.url || '').includes('/libre/'),
     galeria(c)?.items?.[0]?.media?.url || '');
  const bs = botones(c);
  ok('están los cuatro botones', bs.length === 4, bs.map(b => b.label).join());
  const conCandado = bs.filter(b => b.emoji && b.emoji.name === '🔒').map(b => b.label).sort();
  ok('la Competitiva y la de País llevan candado', conCandado.join() === 'Competitiva,País',
     conCandado.join());
  ok('la Temporada y la Servidor no', bs.filter(b => !b.emoji).map(b => b.label).sort().join() ===
     'Servidor,Temporada');
  ok('la fila no pasa de cinco', (filaBotones(c)?.components || []).length <= 5);

  // el candado, apretado por el dueño: «verificate», sin tocar la carta
  r = await pedir({ type: 3, guild_id: G.FFA, data: { custom_id: 'c:libre:competitivo:999777' },
    member: { user: { id: '999777' } } });
  let txt = TX(r.json?.data) || '';
  ok('el candado contesta aparte (4), no pisa la carta', r.json?.type === 4, `type ${r.json?.type}`);
  ok('y es efímero', ((r.json?.data?.flags || 0) & (1 << 6)) !== 0);
  ok('le dice que es de los verificados', txt.includes('verificados') && txt.includes('Competitiva'), txt);
  ok('y cómo verificarse, con el botón', PZ(r.json?.data, 2)
     .some(b => b.label === 'Verificarme en la página'));

  // las libres sí cambian la carta
  r = await pedir({ type: 3, guild_id: G.FFA, data: { custom_id: 'c:libre:temporada:999777' },
    member: { user: { id: '999777' } } });
  ok('la Temporada sí se abre (7)', r.json?.type === 7 &&
     (galeria(r.json?.data?.components)?.items?.[0]?.media?.url || '').includes('/libre/temporada.webp'));

  // la carta de otro: el candado habla de ÉL, no del que mira
  r = await pedir({ type: 2, guild_id: G.FFA, member: { user: { id: '999111' } },
    data: { name: 'card', options: [{ name: 'nombre', value: 'Libre' }] } });
  ok('por nombre también sale', r.json?.type === 4 && botones(r.json?.data?.components).length === 4);
  r = await pedir({ type: 3, guild_id: G.FFA, data: { custom_id: 'c:libre:pais:999111' },
    member: { user: { id: '999111' } } });
  txt = TX(r.json?.data) || '';
  ok('en la de otro, dice que ÉL no se verificó', txt.includes('**Libre** todavía no se verificó'), txt);

  // elegido en el selector
  r = await pedir({ type: 2, guild_id: G.FFA, member: { user: { id: '999111' } },
    data: { name: 'card', options: [{ name: 'quien', value: '999777' }] } });
  ok('y elegido en el selector, por su `dn:`', r.json?.type === 4 && !!galeria(r.json?.data?.components),
     (TX(r.json?.data) || '').slice(0, 80));

  // /versus: la Competitiva no es «no tiene carta», es «no se verificó»
  r = await pedir({ type: 2, guild_id: G.FFA, member: { user: { id: '999333' } },
    data: { name: 'versus', options: [{ name: 'rival', value: '999777' },
                                      { name: 'carta', value: 'competitivo' }] } });
  txt = TX(r.json?.data) || '';
  ok('/versus en Competitiva: «todavía no se verificó»', txt.includes('todavía no se verificó'), txt);
  r = await pedir({ type: 2, guild_id: G.FFA, member: { user: { id: '999777' } },
    data: { name: 'versus', options: [{ name: 'rival', value: '999333' },
                                      { name: 'carta', value: 'competitivo' }] } });
  txt = TX(r.json?.data) || '';
  ok('y si es él: «tú todavía no te verificaste»', txt.includes('Tú todavía no te verificaste'), txt);

  // lo de la cuenta sigue siendo de los verificados
  r = await pedir({ type: 2, guild_id: G.FFA, member: { user: { id: '999777', avatar: 'abc' } },
    data: { name: 'foto' } });
  txt = TX(r.json?.data) || '';
  ok('/foto: no es «no estás en la Liga», es «verifícate»', txt.includes('verificado en DRA') &&
     !txt.includes('no estás en la Liga'), txt);
  r = await pedir({ type: 2, guild_id: G.FFA, member: { user: { id: '999777' } },
    data: { name: 'verificar' } });
  txt = TX(r.json?.data) || '';
  ok('/verificar no le dice «ya estás verificado»', !txt.includes('Ya estás verificado'), txt.slice(0, 80));
  await esperarSeguimientos();
  ok('y no lo vuelve a anotar en la cola: ya está en la Lista', !('reg:999777' in PUESTO));
}

console.log('\n/borrar-mis-datos\n');

{
  // 🔑 Dlx, 27/09/2026: «podríamos hacer un comando para delete-my-data».
  const ID = '700800';
  PUESTO['d:' + ID] = 'borrame';
  PUESTO['p:borrame'] = '{"n":"Borrame"}';
  PUESTO['redes:borrame'] = '{"redes":[]}';
  const r2 = new Set(['borrame/temporada.webp', 'borrame/sv-ffa.webp', 'fotos/t1/borrame.webp',
    'fotos/t1/otro.webp', 'otro/temporada.webp', 'borrame-co/temporada.webp']);
  const soltados = [];
  const envAntes = { CARTAS: env.CARTAS, AVISOS: env.AVISOS };
  // como R2: con `delimiter`, las «carpetas» van en `delimitedPrefixes` (la foto se busca por temporada, 04/10/2026)
  env.CARTAS = {
    list: async ({ prefix, delimiter }) => {
      const ks = [...r2].filter((k) => k.startsWith(prefix));
      if (!delimiter) return { objects: ks.map((key) => ({ key })), truncated: false };
      const pre = new Set();
      const objects = [];
      ks.forEach((k) => {
        const i = k.slice(prefix.length).indexOf(delimiter);
        if (i >= 0) pre.add(k.slice(0, prefix.length + i + 1)); else objects.push({ key: k });
      });
      return { objects, delimitedPrefixes: [...pre], truncated: false };
    },
    head: async (k) => (r2.has(k) ? { key: k } : null),
    delete: async (ks) => { for (const k of [].concat(ks)) r2.delete(k); },
  };
  env.AVISOS = { idFromName: () => 'liga', get: () => ({ fetch: async (url, opc) => { if (/\/(uso|clics|medir|drops-aviso)$/.test(String(url))) return new Response('{"ok":true}');
    soltados.push([String(url), JSON.parse(opc.body).quien]);
    return new Response('{"ok":true,"soltados":2}', { status: 200 });
  } }) };
  const boton = (quien, cid) => pedir({ type: 3, guild_id: G.DRA, channel_id: '1',
    member: { user: { id: quien } }, data: { custom_id: cid } });

  let r = await pedir({ type: 2, guild_id: G.DRA, channel_id: '1',
                        member: { user: { id: ID } }, data: { name: 'borrar-mis-datos' } });
  const ids = JSON.stringify(r.json?.data?.components || []);
  ok('pregunta antes, sólo a quien lo pidió, con los dos botones',
     (r.json?.data?.flags & 64) === 64 && ids.includes('baja:si::' + ID) && ids.includes('baja:no::' + ID),
     ids.slice(0, 120));
  r = await boton('700801', 'baja:si::' + ID);
  ok('el botón de otro no borra nada', /de otra persona/.test(texto(r)) && PUESTO['d:' + ID] === 'borrame',
     texto(r));
  r = await boton(ID, 'baja:no::' + ID);
  ok('«Cancelar» no borra nada', /no borré nada/.test(texto(r)) && PUESTO['d:' + ID] === 'borrame', texto(r));
  r = await boton(ID, 'baja:si::' + ID);
  ok('borra sus claves de KV', !('d:' + ID in PUESTO) && !('p:borrame' in PUESTO) && !('redes:borrame' in PUESTO),
     Object.keys(PUESTO).filter((k) => k.includes('borrame') || k.includes(ID)).join(','));
  ok('borra sus cartas y su foto, y nada de otro (tampoco «borrame-co»)',
     [...r2].sort().join(',') === 'borrame-co/temporada.webp,fotos/t1/otro.webp,otro/temporada.webp',
     [...r2].join(','));
  ok('suelta sus avisos por la ruta de adentro', soltados.length === 1 && soltados[0][0].endsWith('/olvidar') &&
     soltados[0][1] === ID, JSON.stringify(soltados));
  ok('deja la marca de baja, sin nombre', !!PUESTO['olvido:' + ID] && !/borrame/i.test(PUESTO['olvido:' + ID]),
     PUESTO['olvido:' + ID]);
  ok('y lo dice', /Listo/.test(texto(r)) && /no te vuelva a sumar/.test(texto(r)), texto(r));
  // quien se dio de baja no se vuelve a anotar con un /card suelto
  delete PUESTO['reg:' + ID];
  await pedir({ type: 2, guild_id: G.DRA, channel_id: '1', member: { user: { id: ID } }, data: { name: 'card' } });
  await esperarSeguimientos();
  ok('un /card después de la baja no lo vuelve a anotar', !('reg:' + ID in PUESTO));
  // 🔴 LAS LIBRES (`dn:`): la auditoría del 01/10/2026 encontró que esto no
  // les borraba nada en el momento, porque leía sólo `d:`
  const IDN = '700810';
  PUESTO['dn:' + IDN] = 'librebaja';
  PUESTO['p:librebaja'] = '{"n":"Librebaja","nv":1}';
  r2.add('librebaja/temporada.webp');
  r2.add('librebaja/servidor.webp');
  r = await boton(IDN, 'baja:si::' + IDN);
  ok('a quien está en la Lista sin verificar también le borra todo, en el momento',
     !('dn:' + IDN in PUESTO) && !('p:librebaja' in PUESTO) && ![...r2].some((k) => k.startsWith('librebaja/')),
     Object.keys(PUESTO).filter((k) => k.includes('librebaja') || k.includes(IDN)).join(',') + ' · ' + [...r2].join(','));
  // 🔴 la cuenta EXTRA de alguien (`dx:`, la segunda de Monet) borra su llave y nada más (revisión del 04/10/2026)
  const IDX = '700820';
  PUESTO['dx:' + IDX] = 'dueno';
  PUESTO['p:dueno'] = '{"n":"Dueño","nv":1}';
  r2.add('dueno/temporada.webp');
  r2.add('fotos/t1/dueno.webp');
  r = await boton(IDX, 'baja:si::' + IDX);
  ok('la cuenta extra borra sólo su llave: el perfil, las cartas y la foto de la otra cuenta quedan',
     !('dx:' + IDX in PUESTO) && 'p:dueno' in PUESTO && r2.has('dueno/temporada.webp') && r2.has('fotos/t1/dueno.webp') &&
     !!PUESTO['olvido:' + IDX],
     Object.keys(PUESTO).filter((k) => k.includes('dueno') || k.includes(IDX)).join(',') + ' · ' + [...r2].join(','));
  delete PUESTO['p:dueno'];
  env.CARTAS = envAntes.CARTAS;
  env.AVISOS = envAntes.AVISOS;
  delete PUESTO['olvido:' + ID];
  delete PUESTO['olvido:' + IDN];
  delete PUESTO['olvido:' + IDX];
}

console.log('\nLAS ENCUESTAS\n');

{
  // 🗳️🎲 Elegir a uno (04/11/2026): el botón abre el modal con lo que tiene; el modal vota siempre y apuesta si escribió más de 0
  console.log('\n=== Elegir: el botón, el modal, el voto y la apuesta');
  const antesA = env.AVISOS, antesKV = env.KV;
  const llamadas = [];
  let info = { abierta: true, propia: false, saldo: 5000, queda: 500, ya: 0, a: 'Ana', b: 'Beto', tope: 500 };
  env.AVISOS = { idFromName: () => 'liga', get: () => ({ fetch: async (url, opc) => {
    const ruta = new URL(String(url)).pathname;
    if (/\/(uso|clics|medir|drops-aviso)$/.test(ruta)) return new Response('{"ok":true}');
    const d = JSON.parse(opc.body);
    llamadas.push([ruta, d]);
    if (ruta === '/apuesta-info') return new Response(JSON.stringify(info));
    if (ruta === '/qg-votar') return new Response(JSON.stringify({ ok: true, lado: d.lado, nombre: 'Ana', n: 3, pct: 67 }));
    if (ruta === '/apostar') return new Response(JSON.stringify({ ok: true, monto: d.monto, total: d.monto, nombre: 'Ana', pozo: 300, cuantos: 2, cierra: 1893456000000, saldo: 4900 }));
    return new Response('{"ok":true}');
  } }) };
  const kv0 = env.KV;
  env.KV = Object.assign(Object.create(kv0), { get: async (k, o) => (k === 'precios' ? '{"inicial":5000}' : kv0.get(k, o)) });
  const quien = (n) => ({ member: { user: { id: String(700900 + n) } } });
  const boton = (n) => pedir(Object.assign({ type: 3, guild_id: G.DRA, channel_id: '1', data: { custom_id: 've:q1:A:ap1' } }, quien(n)));
  // ⏱️ el modal contesta «pensando» y la respuesta llega después, editando ese aviso (12/11/2026): `t` es lo que queda escrito
  const modal = async (n, v) => {
    SEGUIMIENTOS = [];
    const r = await pedir(Object.assign({ type: 5, guild_id: G.DRA, channel_id: '1', application_id: 'app', token: 'tok',
      data: { custom_id: 'vm:q1:A:ap1', components: [{ type: 1, components: [{ type: 4, custom_id: 'monto', value: v }] }] } }, quien(n)));
    await esperarSeguimientos();
    const s = SEGUIMIENTOS.filter((x) => /\/messages\/@original$/.test(x.url)).pop();
    return Object.assign(r, { t: s ? TX(s.cuerpo) : '' });
  };
  let r = await boton(1);
  const m = r.json?.data || {};
  const campo = m.components?.[0]?.components?.[0] || {};
  ok('el botón abre el modal, con su dinero a la vista', r.json?.type === 9 && m.custom_id === 'vm:q1:A:ap1' && /5\.000 Puntos/.test(m.title) && m.title.length <= 45
     && campo.type === 4 && campo.value === '0' && /Sin tope · 0 = nada/.test(campo.label) && campo.label.length <= 45, JSON.stringify(m).slice(0, 220));
  llamadas.length = 0;
  r = await modal(2, '0');
  // 🧱 desde el 20/11/2026 el «pensando» es un «un momento» que ya va en V2 (tipo 4) y se edita después
  ok('el modal contesta «un momento» enseguida, sólo para quien lo mandó', r.json?.type === 4 && (r.json?.data?.flags & 64) === 64
     && (r.json?.data?.flags & 32768) === 32768 && /Un momento/.test(TX(r.json?.data)), JSON.stringify(r.json));
  ok('con 0 vota, no apuesta y dice cuánto tiene', llamadas.some((c) => c[0] === '/qg-votar') && !llamadas.some((c) => c[0] === '/apostar')
     && /Votaste por \*\*Ana\*\*/.test(r.t) && /No apostaste: sigues con \*\*5\.000\*\*/.test(r.t), r.t);
  llamadas.length = 0;
  r = await modal(3, '1.000');
  const ap = llamadas.find((c) => c[0] === '/apostar');
  ok('con un monto vota y apuesta, leyendo sólo los números', llamadas.some((c) => c[0] === '/qg-votar') && ap && ap[1].monto === 1000 && ap[1].libre === true && ap[1].ap === 'ap1'
     && /Votaste/.test(r.t) && /Apostaste \*\*1\.000\*\*/.test(r.t), r.t);
  llamadas.length = 0;
  r = await modal(4, 'nada');
  ok('si escribe otra cosa, cuenta como 0', !llamadas.some((c) => c[0] === '/apostar') && /Votaste/.test(r.t), r.t);
  // ⏱️ EL OBJETO DORMIDO (12/11/2026, la primera apuesta de Dlx no llegó: ~4 s y Discord corta a los 3). El modal sale igual,
  // con el nombre del botón y sin el saldo; el envío valida todo
  const lento = info;
  const fetch0 = env.AVISOS.get().fetch;
  env.AVISOS = { idFromName: () => 'liga', get: () => ({ fetch: async (url, opc) => {
    if (new URL(String(url)).pathname === '/apuesta-info') await new Promise((ok2) => setTimeout(ok2, 3000));
    return fetch0(url, opc);
  } }) };
  const t0 = performance.now();
  r = await pedir(Object.assign({ type: 3, guild_id: G.DRA, channel_id: '1', data: { custom_id: 've:q1:A:ap1' },
    message: { components: [{ type: 1, components: [{ type: 2, label: 'Ana', custom_id: 've:q1:A:ap1' }, { type: 2, label: 'Beto', custom_id: 've:q1:B:ap1' }] }] } }, quien(9)));
  const dt = performance.now() - t0;
  const ml = r.json?.data || {};
  ok('con el objeto dormido el modal sale antes de los 3 s, con el nombre del botón y sin el saldo', r.json?.type === 9 && dt < 2200
     && ml.title === 'Votas por Ana' && ml.custom_id === 'vm:q1:A:ap1' && /0 = sólo votar/.test(ml.components?.[0]?.components?.[0]?.label || ''),
  Math.round(dt) + ' ms · ' + JSON.stringify(ml).slice(0, 160));
  await esperarSeguimientos();
  env.AVISOS = { idFromName: () => 'liga', get: () => ({ fetch: fetch0 }) };
  info = lento;
  info = Object.assign({}, info, { abierta: false });
  llamadas.length = 0;
  r = await boton(5);
  ok('con la apuesta cerrada, el botón vota directo', r.json?.type === 4 && llamadas.some((c) => c[0] === '/qg-votar') && /Votaste/.test(texto(r)), texto(r));
  info = { abierta: true, propia: true, saldo: 5000, queda: 500, ya: 0, a: 'Ana', b: 'Beto' };
  r = await boton(6);
  ok('en tu propia batalla, sólo votas', r.json?.type === 4 && /Votaste/.test(texto(r)), texto(r));
  info = { abierta: true, propia: false, saldo: 0, queda: 500, ya: 0, a: 'Ana', b: 'Beto' };
  r = await boton(7);
  ok('sin Puntos también se abre, en 0: así se ve que se puede apostar (Dlx, 11/11/2026)', r.json?.type === 9
    && r.json?.data?.components?.[0]?.components?.[0]?.value === '0' && /Todavía no tienes Puntos/.test(r.json?.data?.components?.[0]?.components?.[0]?.label || ''),
  JSON.stringify(r.json).slice(0, 200));
  info = { abierta: false, propia: false, saldo: 5000, queda: 500, ya: 0, a: 'Ana', b: 'Beto' };
  r = await boton(7);
  ok('con la apuesta cerrada, sólo votas', r.json?.type === 4 && /Votaste/.test(texto(r)), texto(r));
  // 👤 «Ver perfiles»: los dos, y sólo para quien tocó
  env.AVISOS = { idFromName: () => 'liga', get: () => ({ fetch: async (url) => {
    const ruta = new URL(String(url)).pathname;
    if (ruta === '/vs-perfiles') return new Response(JSON.stringify({ ok: true, comps: [{ type: 17, components: [{ type: 10, content: '### Ana' }] }] }));
    return new Response('{"ok":true}');
  } }) };
  r = await pedir(Object.assign({ type: 3, guild_id: G.DRA, channel_id: '1', data: { custom_id: 'vp:abcdef012345' } }, quien(8)));
  ok('«Ver perfiles» abre el mensaje con los dos, sólo para quien tocó', r.json?.type === 4 && r.json?.data?.flags === (64 | (1 << 15)) && r.json?.data?.components?.[0]?.type === 17, JSON.stringify(r.json).slice(0, 160));
  env.AVISOS = antesA;
  env.KV = antesKV;
}

{
  // 🔑 Dlx, 27/09/2026: «1. A. 2. A». Vota cualquiera que entre con Discord
  // (con una cuenta de más de 30 días) y en el ×2 nadie vota a su servidor.
  // Qué se vota lo deja el ciclo en KV (bot/encuestas.py); quién vota lo dice
  // Discord, nunca la página.
  const A = await import('./avisos.js');
  const idDe = (ms, n = 7) => String((BigInt(ms - 1420070400000) << 22n) + BigInt(n));
  const VIEJO = idDe(Date.parse('2020-01-01T00:00:00Z'));
  const NUEVO = idDe(RELOJ - 5 * 86400000);
  ok('el ID de Discord dice cuándo se creó la cuenta',
     Math.abs(A.creadaEn(VIEJO) - Date.parse('2020-01-01T00:00:00Z')) < 1000 && A.creadaEn('x') === 0);
  const abre = new Date(RELOJ + 6 * 3600000).toISOString();
  const defs = { lista: [
    { id: 'x2:2026-10-05', tipo: 'x2', hasta: abre, op: ['DRA', 'FFA', 'SR', 'URBF'] },
    { id: 'mw:2026-09-28', tipo: 'elegido', hasta: abre, op: ['Hassan', 'Zeta'] },
    { id: 'mw:2026-09-27', tipo: 'elegido', hasta: new Date(RELOJ - 60000).toISOString(), op: ['Hassan'] },
  ], sv: { [VIEJO]: 'FFA' }, yo: { [VIEJO]: 'Zeta' } };
  const v = (enc, op, id) => A.validarVoto(defs, { enc, op }, id || VIEJO, RELOJ);
  // 🔒 y el ×2 va con `fijo` (12/11/2026, Dlx: «se vota 1 vez por semana»): el objeto no deja cambiarlo
  ok('un voto bueno vale', JSON.stringify(v('x2:2026-10-05', 'SR')) === '{"enc":"x2:2026-10-05","op":"SR","fijo":true}');
  // 🔑 Dlx, 28/09/2026: «3. B y C» — en el ×2 cualquiera vota a cualquiera
  ok('a tu servidor, también (desde el 28/09)', !v('x2:2026-10-05', 'FFA').error);
  ok('a ti, no; a otro, sí', v('mw:2026-09-28', 'Zeta').error === 'tú' && !v('mw:2026-09-28', 'Hassan').error);
  ok('lo que ya cerró, no', v('mw:2026-09-27', 'Hassan').error === 'cerrada');
  ok('lo que no está en la lista, no', v('mw:2026-09-28', 'Otro').error === 'opcion' &&
     v('nada', 'x').error === 'no_existe');
  ok('una cuenta de hace 5 días, no, y dice desde cuándo puede',
     v('x2:2026-10-05', 'SR', NUEVO).error === 'nueva' && !!v('x2:2026-10-05', 'SR', NUEVO).desde);
  ok('sin lo que dejó el ciclo en KV, nada vale',
     A.validarVoto(null, { enc: 'x2:2026-10-05', op: 'SR' }, VIEJO, RELOJ).error === 'no_existe');
  // 🏟️ los MES AWARDS de un servidor (18/10/2026, «los votan sus jugadores»): sólo quien jugó ahí ese mes
  const OTRO = idDe(Date.parse('2021-03-01T00:00:00Z'));
  const dsv = { lista: [{ id: 'mes:2026-10:FFA:rapero', tipo: 'mes', sv: 'FFA', hasta: abre, op: ['Ana', 'Bea'] },
    { id: 'mes:2026-10:SR:rapero', tipo: 'mes', sv: 'SR', hasta: abre, op: ['Cid', 'Dan'] }],
  solo: { 'mes:2026-10:FFA:rapero': [VIEJO] } };
  const vs = (enc, id) => A.validarVoto(dsv, { enc, op: enc.includes('FFA') ? 'Ana' : 'Cid' }, id, RELOJ);
  ok('los de un servidor los vota quien jugó ahí; quien no, no (y se le dice de qué servidor); sin la lista, nadie',
     !vs('mes:2026-10:FFA:rapero', VIEJO).error && vs('mes:2026-10:FFA:rapero', OTRO).error === 'no_jugo'
     && vs('mes:2026-10:FFA:rapero', OTRO).sv === 'FFA' && vs('mes:2026-10:SR:rapero', VIEJO).error === 'no_jugo');
  // 🏠 17/11/2026, «B»: también los que lo eligieron como su servidor (y sólo ése)
  const ve = (enc, id, el) => A.validarVoto(dsv, { enc, op: enc.includes('FFA') ? 'Ana' : 'Cid' }, id, RELOJ, el);
  ok('y los que eligieron ese servidor como el suyo, aunque no hayan jugado ahí; elegir otro no sirve',
     !ve('mes:2026-10:SR:rapero', OTRO, 'SR').error && ve('mes:2026-10:SR:rapero', OTRO, 'FFA').error === 'no_jugo'
     && ve('mes:2026-10:SR:rapero', OTRO, '').error === 'no_jugo' && !ve('mes:2026-10:FFA:rapero', VIEJO, 'SR').error);

  // 📣 «¿algo está mal en esta llave?» (Dlx, 28/09/2026: «ok»): mismo portón que el voto
  const rep = (d, id) => A.validarReporte(d, id || VIEJO, RELOJ);
  ok('un reporte bueno vale, de una llave cargada o en vivo',
     JSON.stringify(rep({ llave: '370', que: 'ganador', texto: '  la ganó  Paria ' })) ===
       '{"llave":"370","que":"ganador","texto":"la ganó Paria","batalla":""}' &&
     !rep({ llave: 'v:1554310239942213663', que: 'gente' }).error);
  ok('lo que no es una llave, no es una razón o es muy largo, no',
     rep({ llave: '../x', que: 'ganador' }).error === 'llave' && rep({ llave: '370', que: 'x' }).error === 'que' &&
     rep({ llave: '370', que: 'ganador', texto: 'x'.repeat(301) }).error === 'largo');
  ok('«otra cosa» sin decir qué, no', rep({ llave: '370', que: 'otro', texto: ' ' }).error === 'texto');
  // 🏟️ un nombre de una liga (14/10/2026, Dlx: «Sí, a Reportes»), y desde el 18/11/2026 también «alguien no es de esta
  // liga» (`gente`) y «una batalla está mal» (`ganador`): Forza escribió «no esta en la liga xd» donde iba «¿quién es?».
  // Un perfil, no
  ok('un nombre de una liga vale, y alguien que no es de la liga y una batalla mal también; un perfil, no',
     !rep({ llave: 'liga:fmh-carimex', que: 'nombre', texto: 'FORCE soy yo', batalla: 'FORCE' }).error &&
     !rep({ llave: 'liga:fmh-espana', que: 'gente', texto: 'jugó de invitado', batalla: 'OG' }).error &&
     !rep({ llave: 'liga:fmh-carimex', que: 'ganador' }).error && rep({ llave: 'liga:fmh-carimex', que: 'perfil', texto: 'x' }).error === 'que'
     && rep({ llave: 'liga:../x', que: 'nombre' }).error === 'llave');
  // 🚩 reportar usuario (21/10/2026): `perfil:<clave>` sólo con «algo de su perfil», y siempre diciendo qué
  ok('un perfil se reporta con «algo de su perfil» y diciendo qué; sin texto, con otra razón o una clave rara, no',
     !rep({ llave: 'perfil:abyssus', que: 'perfil', texto: 'su frase insulta' }).error &&
     rep({ llave: 'perfil:abyssus', que: 'perfil', texto: ' ' }).error === 'texto' &&
     rep({ llave: 'perfil:abyssus', que: 'ganador' }).error === 'que' && rep({ llave: '370', que: 'perfil', texto: 'xxx' }).error === 'que' &&
     rep({ llave: 'perfil:../x', que: 'perfil', texto: 'xxx' }).error === 'llave');
  ok('y una cuenta de hace 5 días, no, como el voto',
     rep({ llave: '370', que: 'ganador' }, NUEVO).error === 'nueva');

  // la ruta entera: Discord, KV y el objeto
  const antesF = globalThis.fetch, antesA = env.AVISOS;
  const alObjeto = [];
  env.AVISOS = { idFromName: () => 'liga', get: () => ({ fetch: async (url, opc) => { if (/\/(uso|clics|medir|drops-aviso)$/.test(String(url))) return new Response('{"ok":true}');
    alObjeto.push([String(url), opc && opc.body ? JSON.parse(opc.body) : null]);
    return new Response('{"ok":true,"cuenta":{"SR":1},"t":1}', { status: 200 });
  } }) };
  PUESTO.encuestas = JSON.stringify(defs);
  globalThis.fetch = async (u) => (/\/(users|oauth2)\/@me$/.test(String(u))
    ? new Response(JSON.stringify(String(u).endsWith('/oauth2/@me') ? { application: { id: APP_ID }, user: { id: VIEJO, username: 'x' } } : { id: VIEJO, username: 'x' }), { status: 200 })
    : new Response('{}', { status: 404 }));
  const votarR = async (cuerpo) => {
    const r = await worker.fetch(new Request('https://x/avisos/votar', { method: 'POST',
      body: JSON.stringify(cuerpo) }), env, ctx);
    return { status: r.status, json: JSON.parse(await r.text()) };
  };
  let r = await votarR({ token: 'x', enc: 'x2:2026-10-05', op: 'SR' });
  ok('un permiso con forma rara se rechaza sin preguntarle a Discord', r.status === 400 && !alObjeto.length);
  r = await votarR({ token: 'permisoBueno1234567890', enc: 'x2:2026-10-05', op: 'FFA' });
  ok('a su servidor, también: llega al objeto (Dlx, 28/09: «3. B y C»)', r.status === 200 &&
     alObjeto.length === 1 && alObjeto[0][1].op === 'FFA', JSON.stringify(r.json));
  alObjeto.length = 0;
  r = await votarR({ token: 'permisoBueno1234567890', enc: 'x2:2026-10-05', op: 'SR', quien: '111111111111111111' });
  ok('uno bueno llega al objeto con el ID que dijo Discord, no con el que mandó la página',
     r.status === 200 && alObjeto.length === 1 && alObjeto[0][0].endsWith('/votar') &&
     alObjeto[0][1].quien === VIEJO && alObjeto[0][1].op === 'SR', JSON.stringify(alObjeto));
  // 🏷️ tu «#N» en el apodo desde el perfil (21/10/2026): la misma clave que `/numeral`, sólo verificados y sólo guilds
  // de la Liga; lo que ya está así no se vuelve a escribir
  const numR = async (cuerpo) => {
    const x = await worker.fetch(new Request('https://x/avisos/numeral', { method: 'POST', body: JSON.stringify(cuerpo) }), env, ctx);
    return { status: x.status, json: JSON.parse(await x.text()) };
  };
  r = await numR({ token: 'permisoBueno1234567890' });
  ok('el #N desde el perfil: sin verificar, no', r.status === 403 && r.json.error === 'sin_verificar', JSON.stringify(r.json));
  PUESTO['d:' + VIEJO] = 'konan';
  r = await numR({ token: 'permisoBueno1234567890', cambiar: { '841017460341604382': false, '123': true } });
  const dra = (r.json.svs || []).find((s) => s.gid === '841017460341604382') || {};
  ok('verificado: lo apaga en DRA con la clave de /numeral, ignora un guild que no es de la Liga y dice cómo está cada uno',
     r.status === 200 && JSON.parse(PUESTO['pnick:841017460341604382:' + VIEJO] || '{}').on === false && !('pnick:123:' + VIEJO in PUESTO) &&
     dra.mio === false && (r.json.svs || []).length >= 10, JSON.stringify(r.json).slice(0, 200));
  // 🛡️ con tope (21/11/2026): alternar prendido/apagado sin fin gastaba las 1.000 escrituras de KV del día de la cuenta
  {
    let ultimo = null, escritos = 0;
    for (let i = 0; i < 45 && !(ultimo && ultimo.status === 429); i++) {
      const antes = PUESTO['pnick:841017460341604382:' + VIEJO];
      ultimo = await numR({ token: 'permisoBueno1234567890', cambiar: { '841017460341604382': i % 2 === 0 } });
      if (PUESTO['pnick:841017460341604382:' + VIEJO] !== antes) escritos++;
    }
    ok('el #N alternado sin fin: frena en 429 «tope» antes de 41 escrituras (una ya se hizo arriba)',
      ultimo.status === 429 && ultimo.json.error === 'tope' && escritos <= 40, ultimo.status + ' · ' + escritos + ' escritos');
  }
  // 🏷️ tu apodo desde el perfil (18/11/2026): la misma clave que `/apodo`, sólo verificados, y los seis armados con lo tuyo
  const apR = async (cuerpo) => {
    const x = await worker.fetch(new Request('https://x/avisos/apodo', { method: 'POST', body: JSON.stringify(cuerpo) }), env, ctx);
    return { status: x.status, json: JSON.parse(await x.text()) };
  };
  PUESTO.apodos = JSON.stringify({ v: 1, s: ['FLB'], p: { [VIEJO]: [3, 12, 0, 'ar', 'SS', 'FLB', 'Konan'] } });
  r = await apR({ token: 'permisoBueno1234567890' });
  ok('tu apodo desde el perfil: los seis armados con lo tuyo, y el 1 por defecto',
     r.status === 200 && r.json.estilo === null && r.json.defecto === 1 && (r.json.estilos || []).length === 6
     && r.json.estilos[0].sale === '#3 | FLB | Konan' && r.json.estilos[2].sale === '🔮 | FLB | Konan', JSON.stringify(r.json).slice(0, 220));
  r = await apR({ token: 'permisoBueno1234567890', estilo: 4 });
  ok('elegir desde el perfil guarda la misma clave que /apodo', r.status === 200 && r.json.estilo === 4
     && JSON.parse(PUESTO['apodo:' + VIEJO] || '{}').e === 4, JSON.stringify(r.json).slice(0, 120));
  r = await apR({ token: 'permisoBueno1234567890', estilo: 9 });
  ok('un estilo que no existe: 400, y no se toca lo guardado', r.status === 400 && JSON.parse(PUESTO['apodo:' + VIEJO]).e === 4);
  delete PUESTO['apodo:' + VIEJO];
  delete PUESTO['pnick:841017460341604382:' + VIEJO];
  delete PUESTO['d:' + VIEJO];
  r = await apR({ token: 'permisoBueno1234567890' });
  ok('tu apodo desde el perfil: sin verificar, no', r.status === 403 && r.json.error === 'sin_verificar', JSON.stringify(r.json));
  globalThis.fetch = async () => new Response('{"message":"401: Unauthorized"}', { status: 401 });
  r = await votarR({ token: 'permisoFalso1234567890', enc: 'x2:2026-10-05', op: 'SR' });
  ok('un permiso que Discord no reconoce: 401', r.status === 401 && r.json.error === 'discord');
  // cuántos votos: se le pregunta al objeto, que nunca dice quién
  alObjeto.length = 0;
  r = await worker.fetch(new Request('https://x/avisos/encuestas'), env, ctx);
  ok('/avisos/encuestas le pregunta al objeto', r.status === 200 && alObjeto.length === 1 &&
     alObjeto[0][0].endsWith('/encuestas'));
  globalThis.fetch = antesF;
  env.AVISOS = antesA;
  delete PUESTO.encuestas;
}

console.log('\n🗳️ ¿QUIÉN GANA LA LIGA?\n');

{
  // 🔑 Dlx, 14/10/2026: «Encuesta ¿quién gana la liga?»: uno por persona, se cambia, con «Entrar con Discord», y cierra
  // cuando la liga termina. Qué se vota lo deja el ciclo en KV (`ligas:votar`, bot/ligas.py `para_kv()`)
  const A = await import('./avisos.js');
  const idDe = (ms, n = 5) => String((BigInt(ms - 1420070400000) << 22n) + BigInt(n));
  const VIEJO = idDe(Date.parse('2020-02-01T00:00:00Z'));
  const NUEVO = idDe(RELOJ - 3 * 86400000);
  const defs = { lista: [
    { id: 'fmh-espana', hasta: new Date(RELOJ + 9 * 86400000).toISOString(), op: ['ORTIZ', 'CARLOSMO', 'STORMED'] },
    { id: 'fzl', hasta: new Date(RELOJ - 60000).toISOString(), op: ['CEKO', 'JUASMIO'] },
  ] };
  const v = (liga, op, id) => A.validarVotoLiga(defs, { liga, op }, id || VIEJO, RELOJ);
  const bueno = v('fmh-espana', 'ORTIZ');
  ok('un voto bueno vale, y lleva hasta cuándo va cada liga abierta (para borrar sus votos después)',
     bueno.liga === 'fmh-espana' && bueno.op === 'ORTIZ' && bueno.cierra === Date.parse(defs.lista[0].hasta) &&
     bueno.cierran['fmh-espana'] === bueno.cierra && bueno.cierran.fzl === Date.parse(defs.lista[1].hasta), JSON.stringify(bueno));
  ok('una liga que terminó, no', v('fzl', 'CEKO').error === 'cerrada');
  ok('alguien que no está en su tabla, o una liga que no existe, no',
     v('fmh-espana', 'NADIE').error === 'opcion' && v('otra', 'ORTIZ').error === 'no_existe');
  ok('una cuenta de hace 3 días, no (como en las encuestas)', v('fmh-espana', 'ORTIZ', NUEVO).error === 'nueva');
  ok('sin lo que dejó el ciclo en KV, nada vale', A.validarVotoLiga(null, { liga: 'fmh-espana', op: 'ORTIZ' }, VIEJO, RELOJ).error === 'no_existe');

  // la ruta entera: la sesión, KV y el objeto
  const SES = 'c'.repeat(43);
  const antesF = globalThis.fetch, antesA = env.AVISOS;
  const alObjeto = [];
  env.AVISOS = { idFromName: () => 'liga', get: () => ({ fetch: async (url, opc) => { if (/\/(uso|clics|medir|drops-aviso)$/.test(String(url))) return new Response('{"ok":true}');
    const u = String(url), b = opc && opc.body ? JSON.parse(opc.body) : null;
    alObjeto.push([u, b]);
    if (u.endsWith('/sesion/quien')) return b && b.ses === SES ? new Response(JSON.stringify({ quien: VIEJO }), { status: 200 })
      : new Response('{"error":"no"}', { status: 404 });
    return new Response('{"ok":true,"cuenta":{"ORTIZ":1},"t":1}', { status: 200 });
  } }) };
  PUESTO['ligas:votar'] = JSON.stringify(defs);
  globalThis.fetch = async () => new Response('{}', { status: 404 });
  const votarL = async (cuerpo, ses) => {
    const r = await worker.fetch(new Request('https://x/avisos/liga-votar', { method: 'POST', body: JSON.stringify(cuerpo),
      headers: ses ? { 'x-lg-ses': ses } : {} }), env, ctx);
    return { status: r.status, json: JSON.parse(await r.text()) };
  };
  let r = await votarL({ liga: 'fmh-espana', op: 'ORTIZ' });
  ok('sin sesión: 401 «sin_sesion», y no llega al objeto', r.status === 401 && r.json.error === 'sin_sesion' &&
     !alObjeto.some(([u]) => u.endsWith('/liga-votar')), JSON.stringify(r.json));
  r = await votarL({ liga: 'fmh-espana', op: 'ORTIZ', quien: '111111111111111111' }, SES);
  const al = alObjeto.find(([u]) => u.endsWith('/liga-votar'));
  ok('con la sesión llega al objeto con el ID de la sesión (no el que mandó la página) y el cierre de cada liga',
     r.status === 200 && al && al[1].quien === VIEJO && al[1].op === 'ORTIZ' && al[1].cierran.fzl > 0, JSON.stringify(al));
  alObjeto.length = 0;
  r = await votarL({ liga: 'fzl', op: 'CEKO' }, SES);
  ok('una liga cerrada: 409, y no llega al objeto', r.status === 409 && r.json.error === 'cerrada' &&
     !alObjeto.some(([u]) => u.endsWith('/liga-votar')));
  r = await votarL({ liga: 'x'.repeat(41), op: 'CEKO' }, SES);
  ok('lo que no tiene forma de liga, 400', r.status === 400);
  alObjeto.length = 0;
  r = await worker.fetch(new Request('https://x/avisos/ligas-votos'), env, ctx);
  ok('/avisos/ligas-votos le pregunta al objeto', r.status === 200 && alObjeto.length === 1 && alObjeto[0][0].endsWith('/ligas-votos'));
  // 🏟️ el detalle de las ligas (las fechas y el flyer), aparte del lobby: una lectura de KV, tal cual
  PUESTO['web:ligas'] = JSON.stringify({ t: 'x', ligas: { 'fmh-espana': { fechas: [{ j: 6, d: '2026-10-14', t: 'x', b: [] }] } } });
  r = await worker.fetch(new Request('https://x/ligas'), env, ctx);
  const det = r.status === 200 ? JSON.parse(await r.text()) : null;
  ok('/ligas devuelve el detalle de las ligas tal cual está en KV (web:ligas)', det && det.ligas['fmh-espana'].fechas[0].j === 6);
  delete PUESTO['web:ligas'];
  r = await worker.fetch(new Request('https://x/ligas'), env, ctx);
  ok('y sin detalle todavía, 404 (la página sigue con la tabla)', r.status === 404);
  // 🧑 las caras de fuera de la tabla, aparte del lobby (29/11/2026, `CLAVE_CARAS` de bot/subir_web.py): igual, tal cual
  PUESTO['web:caras'] = JSON.stringify({ v: 'ab12cd34', avs: [['Rubik', '700000000000000001/a1b2c3']] });
  r = await worker.fetch(new Request('https://x/caras'), env, ctx);
  const crs = r.status === 200 ? JSON.parse(await r.text()) : null;
  ok('/caras devuelve las caras de fuera de la tabla tal cual están en KV (web:caras)', crs && crs.v === 'ab12cd34' && crs.avs[0][0] === 'Rubik');
  delete PUESTO['web:caras'];
  r = await worker.fetch(new Request('https://x/caras'), env, ctx);
  ok('y sin caras todavía, 404 (la página sigue con las iniciales)', r.status === 404);
  // y el proxy de Pages las deja pasar (una lista cerrada: sin esto, la página pide y recibe 404)
  const { default: proxy } = await import('./paginas/_worker.js');
  let fue = null;
  globalThis.fetch = async (u, opc) => { fue = { u: String(u), m: (opc && opc.method) || 'GET' }; return new Response('{"ok":true}', { status: 200 }); };
  const envP = { ASSETS: { fetch: async () => new Response('<html>', { status: 200 }) } };
  await proxy.fetch(new Request('https://underlegends.pages.dev/api/avisos/liga-votar', { method: 'POST', body: '{}' }), envP);
  const ida = fue;
  fue = null;
  await proxy.fetch(new Request('https://underlegends.pages.dev/api/avisos/ligas-votos'), envP);
  ok('el proxy de Pages deja pasar votar (POST) y los votos (GET)', ida && ida.u.endsWith('/avisos/liga-votar') && ida.m === 'POST' &&
     fue && fue.u.endsWith('/avisos/ligas-votos'), JSON.stringify([ida, fue]));
  fue = null;
  await proxy.fetch(new Request('https://underlegends.pages.dev/api/ligas'), envP);
  ok('y el detalle de las ligas (/api/ligas → /ligas del Worker)', fue && fue.u.endsWith('.workers.dev/ligas'), JSON.stringify(fue));
  globalThis.fetch = antesF;
  env.AVISOS = antesA;
  delete PUESTO['ligas:votar'];
}

console.log('\nLA SESIÓN: ENTRAR CON DISCORD UNA VEZ\n');

{
  // 🔴 Dlx, 28/09/2026: «cada vez que presiono para votar me redirige a
  // DISCORD… lo hice miles de veces». Ahora entrar deja una sesión (cookie
  // HttpOnly) y un Discord que no contesta NO es un permiso malo.
  const idDe = (ms, n = 3) => String((BigInt(ms - 1420070400000) << 22n) + BigInt(n));
  const VIEJO = idDe(Date.parse('2018-03-01T00:00:00Z'));
  const SES = 'a'.repeat(43);
  const antesF = globalThis.fetch, antesA = env.AVISOS;
  const alObjeto = [];
  env.AVISOS = { idFromName: () => 'liga', get: () => ({ fetch: async (url, opc) => { if (/\/(uso|clics|medir|drops-aviso)$/.test(String(url))) return new Response('{"ok":true}');
    const u = String(url), b = opc && opc.body ? JSON.parse(opc.body) : null;
    alObjeto.push([u, b]);
    if (u.endsWith('/sesion/nueva')) return new Response(JSON.stringify({ ses: SES, vence: RELOJ + 1 }), { status: 200 });
    if (u.endsWith('/sesion/quien')) return b && b.ses === SES ? new Response(JSON.stringify({ quien: VIEJO }),
      { status: 200 }) : new Response('{"error":"no"}', { status: 404 });
    return new Response('{"ok":true,"cuenta":{"SR":1},"t":1}', { status: 200 });
  } }) };
  PUESTO.encuestas = JSON.stringify({ lista: [{ id: 'x2:1', tipo: 'x2', hasta: new Date(RELOJ + 3600000).toISOString(),
    op: ['SR', 'FFA'] }], sv: {}, yo: {} });
  let discordDa = 200;
  globalThis.fetch = async (u) => (/\/(users|oauth2)\/@me$/.test(String(u))
    ? new Response(discordDa === 200 ? JSON.stringify(String(u).endsWith('/oauth2/@me') ? { application: { id: APP_ID }, user: { id: VIEJO, username: 'x' } } : { id: VIEJO, username: 'x' }) : '{"message":"x"}',
      { status: discordDa })
    : new Response('{}', { status: 404 }));
  const votarS = async (cuerpo, ses) => {
    const r = await worker.fetch(new Request('https://x/avisos/votar', { method: 'POST', body: JSON.stringify(cuerpo),
      headers: ses ? { 'x-lg-ses': ses } : {} }), env, ctx);
    return { status: r.status, json: JSON.parse(await r.text()) };
  };
  let r = await votarS({ enc: 'x2:1', op: 'SR' });
  ok('sin permiso y sin sesión: 401 «sin_sesion» (la página va a Discord una vez)',
     r.status === 401 && r.json.error === 'sin_sesion' && !alObjeto.length, JSON.stringify(r.json));
  r = await votarS({ enc: 'x2:1', op: 'SR' }, SES);
  ok('con la sesión vota, sin preguntarle a Discord, y con el ID de la sesión',
     r.status === 200 && alObjeto.some(([u, b]) => u.endsWith('/votar') && b.quien === VIEJO), JSON.stringify(alObjeto));
  r = await votarS({ enc: 'x2:1', op: 'SR' }, 'b'.repeat(43));
  ok('con una sesión que no existe: 401', r.status === 401 && r.json.error === 'sin_sesion');
  discordDa = 429;
  r = await votarS({ enc: 'x2:1', op: 'SR', token: 'permisoBueno1234567890' });
  ok('si Discord frena (429), 503 «discord_ocupado» y NO 401: nadie vuelve a autorizar por eso',
     r.status === 503 && r.json.error === 'discord_ocupado', JSON.stringify(r.json));
  // entrar: /cuenta deja la cookie
  discordDa = 200;
  alObjeto.length = 0;
  let rc = await worker.fetch(new Request('https://x/cuenta', { method: 'POST',
    body: JSON.stringify({ token: 'permisoBueno1234567890' }) }), env, ctx);
  const ck = rc.headers.get('set-cookie') || '';
  ok('entrar con Discord deja la sesión en una cookie HttpOnly, Strict y sólo para /api',
     rc.status === 200 && ck.startsWith('lg_ses=' + SES) && /HttpOnly/.test(ck) && /SameSite=Strict/.test(ck) &&
     /Path=\/api/.test(ck) && /Max-Age=34560000/.test(ck), ck);
  discordDa = 503;
  rc = await worker.fetch(new Request('https://x/cuenta', { method: 'POST',
    body: JSON.stringify({ token: 'permisoBueno1234567890' }) }), env, ctx);
  ok('y si Discord no contesta al entrar, también 503 y no «permiso malo»', rc.status === 503);
  // salir: la borra
  alObjeto.length = 0;
  rc = await worker.fetch(new Request('https://x/cuenta/salir', { method: 'POST', body: '{}',
    headers: { 'x-lg-ses': SES } }), env, ctx);
  ok('«Salir» borra la sesión del objeto y la cookie', rc.status === 200 &&
     /Max-Age=0/.test(rc.headers.get('set-cookie') || '') && alObjeto.some(([u, b]) => u.endsWith('/sesion/fin') &&
       b.ses === SES));
  // el proxy de Pages: la cookie va al Worker como x-lg-ses, y el Set-Cookie vuelve
  const { default: proxy } = await import('./paginas/_worker.js');
  let fue = null;
  globalThis.fetch = async (u, opc) => {
    fue = { u: String(u), h: (opc && opc.headers) || {} };
    return new Response('{"ok":true}', { status: 200, headers: { 'set-cookie': 'lg_ses=' + SES + '; Path=/api' } });
  };
  const envP = { ASSETS: { fetch: async () => new Response('<html>', { status: 200 }) } };
  await proxy.fetch(new Request('https://underlegends.pages.dev/api/avisos/votar', { method: 'POST', body: '{}',
    headers: { cookie: 'otra=1; lg_ses=' + SES } }), envP);
  ok('el proxy le pasa la sesión al Worker (x-lg-ses)', fue && fue.h['x-lg-ses'] === SES, JSON.stringify(fue));
  const rp = await proxy.fetch(new Request('https://underlegends.pages.dev/api/cuenta', { method: 'POST',
    body: '{"token":"x"}' }), envP);
  ok('y el Set-Cookie del Worker le llega al navegador', (rp.headers.get('set-cookie') || '').startsWith('lg_ses='));
  await proxy.fetch(new Request('https://underlegends.pages.dev/api/avisos/votar', { method: 'POST', body: '{}' }), envP);
  ok('sin cookie, no inventa ninguna sesión', fue && !fue.h['x-lg-ses']);
  // 🔁 LA SESIÓN SE ALARGA SOLA (22/12/2026, Dlx: «que no se venza»): del objeto a la cookie, de punta a punta
  const avisosM = await import('./avisos.js');
  let alarga = 1, pidio = null;
  env.AVISOS = { idFromName: () => 'liga', get: () => ({ fetch: async (url, opc) => {
    if (String(url).endsWith('/sesion/quien')) {
      pidio = JSON.parse(opc.body);
      return new Response(JSON.stringify(alarga ? { quien: VIEJO, r: 1 } : { quien: VIEJO }), { status: 200 });
    }
    return new Response('{"ok":true}', { status: 200 });
  } }) };
  const alWorker = () => worker.fetch(new Request('https://x/avisos/pase', { method: 'POST', body: '{}', headers: { 'x-lg-ses': SES } }), env, ctx);
  let rw = await alWorker();
  ok('el Worker pide alargarla y marca la respuesta', pidio && pidio.alarga === 1 && rw.headers.get('x-lg-ses-nueva') === '1', JSON.stringify(pidio));
  alarga = 0;
  rw = await alWorker();
  ok('si ese día ya se alargó, no hay marca', !rw.headers.get('x-lg-ses-nueva'));
  const porPages = async (marca, cookie) => {
    globalThis.fetch = async () => new Response('{"ok":true}', { status: 200, headers: marca ? { 'x-lg-ses-nueva': '1' } : {} });
    const x = await proxy.fetch(new Request('https://underlegends.pages.dev/api/avisos/pase', { method: 'POST', body: '{}',
      headers: cookie ? { cookie: 'lg_ses=' + SES } : {} }), envP);
    return x.headers.get('set-cookie') || '';
  };
  ok('Pages repone la cookie, igual a la de entrar (mismo tiempo y mismas defensas)',
     await porPages(true, true) === avisosM.cookieSesion(SES, avisosM.SESION_DIAS * 86400), await porPages(true, true));
  ok('sin la marca, o sin cookie, Pages no toca nada', !(await porPages(false, true)) && !(await porPages(true, false)));
  globalThis.fetch = antesF;
  env.AVISOS = antesA;
  delete PUESTO.encuestas;
}

console.log('\nEL PRECIO POR CABEZA\n');

{
  // 🔑 Dlx, 27-28/09/2026: Puntos de Tienda, 5.000 para todos, tope 20.000
  // por cabeza, vuelve si nadie caza; «1. Ambos. 2. B». Los números llegan del
  // ciclo por KV (`precios`, ver bot/precios.py); acá no hay ninguno escrito.
  const A = await import('./avisos.js');
  const idDe = (ms, n = 9) => String((BigInt(ms - 1420070400000) << 22n) + BigInt(n));
  const VIEJO = idDe(Date.parse('2019-05-01T00:00:00Z'));
  const cfg = { cabezas: ['Ana', 'Bea'], yo: { [VIEJO]: 'Bea' }, fin: new Date(RELOJ + 86400000).toISOString(),
    desde: '', inicial: 5000, min: 500, paso: 100, tope: 20000 };
  const v = (d, id) => A.validarPrecio(cfg, d, id || VIEJO, RELOJ);
  const bueno = v({ cabeza: 'Ana', monto: 1500 });
  ok('un precio bueno vale, con los números que dejó el ciclo',
     bueno.cabeza === 'Ana' && bueno.monto === 1500 && bueno.inicial === 5000 && bueno.tope === 20000 &&
     bueno.fin === Date.parse(cfg.fin), JSON.stringify(bueno));
  ok('a ti mismo, no', v({ cabeza: 'Bea', monto: 1000 }).error === 'tú');
  ok('a quien no juega la temporada (o es fuera de concurso), no', v({ cabeza: 'Zoe', monto: 1000 }).error === 'cabeza');
  ok('menos del mínimo, o no de a 100, no', v({ cabeza: 'Ana', monto: 400 }).error === 'monto' &&
     v({ cabeza: 'Ana', monto: 550 }).error === 'monto' && v({ cabeza: 'Ana', monto: '1e3' }).error === 'monto');
  ok('una cuenta nueva, no', v({ cabeza: 'Ana', monto: 1000 }, idDe(RELOJ - 86400000)).error === 'nueva');
  ok('terminada la semana, no', A.validarPrecio(cfg, { cabeza: 'Ana', monto: 1000 }, VIEJO,
     Date.parse(cfg.fin) + 1).error === 'cerrada');
  ok('sin los números del ciclo, nada (no se inventa un tope)',
     A.validarPrecio({ cabezas: ['Ana'], fin: cfg.fin }, { cabeza: 'Ana', monto: 1000 }, VIEJO, RELOJ).error === 'todavia');

  // la ruta entera: Discord, KV y el objeto
  const antesF = globalThis.fetch, antesA = env.AVISOS;
  const alObjeto = [];
  env.AVISOS = { idFromName: () => 'liga', get: () => ({ fetch: async (url, opc) => { if (/\/(uso|clics|medir|drops-aviso)$/.test(String(url))) return new Response('{"ok":true}');
    alObjeto.push([String(url), opc && opc.body ? JSON.parse(opc.body) : null]);
    return new Response('{"ok":true,"saldo":3500}', { status: 200 });
  } }) };
  PUESTO.precios = JSON.stringify(cfg);
  globalThis.fetch = async (u) => (/\/(users|oauth2)\/@me$/.test(String(u))
    ? new Response(JSON.stringify(String(u).endsWith('/oauth2/@me') ? { application: { id: APP_ID }, user: { id: VIEJO, username: 'x' } } : { id: VIEJO, username: 'x' }), { status: 200 })
    : new Response('{}', { status: 404 }));
  const pedirP = async (ruta, cuerpo) => {
    const r = await worker.fetch(new Request('https://x/avisos/' + ruta, { method: 'POST',
      body: JSON.stringify(cuerpo) }), env, ctx);
    return { status: r.status, json: JSON.parse(await r.text()) };
  };
  let r = await pedirP('precio', { token: 'permisoBueno1234567890', cabeza: 'Ana', monto: 1500, quien: '42424242424' });
  ok('un precio llega al objeto con el ID de Discord, no con el de la página, y con los números del ciclo',
     r.status === 200 && alObjeto.length === 1 && alObjeto[0][0].endsWith('/precio') &&
     alObjeto[0][1].quien === VIEJO && alObjeto[0][1].monto === 1500 && alObjeto[0][1].tope === 20000,
     JSON.stringify(alObjeto));
  r = await pedirP('precio', { token: 'permisoBueno1234567890', cabeza: 'Bea', monto: 1500 });
  ok('a sí mismo: 403, y no llega al objeto', r.status === 403 && alObjeto.length === 1);
  r = await pedirP('billetera', { token: 'permisoBueno1234567890' });
  ok('la billetera: pregunta al objeto por ese ID, con lo de arranque', r.status === 200 && alObjeto.length === 2 &&
     alObjeto[1][0].endsWith('/billetera') && alObjeto[1][1].quien === VIEJO && alObjeto[1][1].inicial === 5000);
  globalThis.fetch = async () => new Response('{"message":"401: Unauthorized"}', { status: 401 });
  r = await pedirP('billetera', { token: 'permisoFalso1234567890' });
  ok('sin un permiso que Discord reconozca, no hay billetera', r.status === 401 && alObjeto.length === 2);
  alObjeto.length = 0;
  r = await worker.fetch(new Request('https://x/avisos/precios'), env, ctx);
  ok('/avisos/precios le pregunta al objeto (lo público: nunca quién puso)', r.status === 200 &&
     alObjeto.length === 1 && alObjeto[0][0].endsWith('/precios'));
  globalThis.fetch = antesF;
  env.AVISOS = antesA;
  delete PUESTO.precios;
}

console.log('\nSEGUIR RAPEROS\n');

{
  // 🔑 Dlx, 28/09/2026: «sí, hay que hacer eso». Quién sigue lo dice Discord
  // (o la sesión); a quién, la página; tu perfil, KV (`d:<id>`).
  const idDe = (ms, n = 5) => String((BigInt(ms - 1420070400000) << 22n) + BigInt(n));
  const VIEJO = idDe(Date.parse('2019-02-01T00:00:00Z'));
  const SES = 'c'.repeat(43);
  const antesF = globalThis.fetch, antesA = env.AVISOS;
  const alObjeto = [];
  env.AVISOS = { idFromName: () => 'liga', get: () => ({ fetch: async (url, opc) => { if (/\/(uso|clics|medir|drops-aviso)$/.test(String(url))) return new Response('{"ok":true}');
    const u = String(url), b = opc && opc.body ? JSON.parse(opc.body) : null;
    alObjeto.push([u, b]);
    if (u.endsWith('/sesion/quien')) return b && b.ses === SES ? new Response(JSON.stringify({ quien: VIEJO }),
      { status: 200 }) : new Response('{"error":"no"}', { status: 404 });
    return new Response('{"ok":true,"sigo":["ana"],"n":{"ana":1}}', { status: 200 });
  } }) };
  PUESTO['d:' + VIEJO] = 'bea';
  globalThis.fetch = async () => new Response('{"message":"401: Unauthorized"}', { status: 401 });
  const pedirS = async (ruta, cuerpo, ses) => {
    const r = await worker.fetch(new Request('https://x/avisos/' + ruta, { method: 'POST', body: JSON.stringify(cuerpo),
      headers: ses ? { 'x-lg-ses': ses } : {} }), env, ctx);
    return { status: r.status, json: JSON.parse(await r.text()) };
  };
  let r = await pedirS('seguir', { a: 'ana', quien: '42424242424' }, SES);
  const al = alObjeto.filter(([u]) => u.endsWith('/seguir'));
  ok('seguir llega al objeto con el ID de la sesión (no el de la página) y con tu perfil de KV',
     r.status === 200 && al.length === 1 && al[0][1].quien === VIEJO && al[0][1].de === 'bea' &&
     JSON.stringify(al[0][1].a) === '["ana"]' && al[0][1].si === true, JSON.stringify(al));
  r = await pedirS('seguir', { a: 'ana', si: false }, SES);
  ok('dejar de seguir va con si:false', r.status === 200 && alObjeto.filter(([u]) => u.endsWith('/seguir'))[1][1].si === false);
  alObjeto.length = 0;
  r = await pedirS('seguir', { a: '../x' }, SES);
  ok('una clave que no es de perfil: 400, sin preguntarle a nadie', r.status === 400 && !alObjeto.length);
  r = await pedirS('seguir', { a: Array(61).fill('ana') }, SES);
  ok('más de 60 de una vez: 400', r.status === 400 && !alObjeto.length);
  r = await pedirS('seguir', { a: 'ana' });
  ok('sin sesión ni permiso: 401 «sin_sesion» y no llega al objeto',
     r.status === 401 && r.json.error === 'sin_sesion' && !alObjeto.some(([u]) => u.endsWith('/seguir')));
  r = await pedirS('sigo', {}, SES);
  ok('a quién seguís: con tu ID y tu perfil', r.status === 200 &&
     alObjeto.some(([u, b]) => u.endsWith('/sigo') && b.quien === VIEJO && b.de === 'bea'));
  alObjeto.length = 0;
  r = await worker.fetch(new Request('https://x/avisos/seguidores'), env, ctx);
  ok('/avisos/seguidores le pregunta al objeto (lo público: cuántos, nunca quién)',
     r.status === 200 && alObjeto.length === 1 && alObjeto[0][0].endsWith('/seguidores'));
  // el proxy de Pages: las tres pasan, con la sesión en los POST
  const { default: proxy } = await import('./paginas/_worker.js');
  let fue = null;
  globalThis.fetch = async (u, opc) => {
    fue = { u: String(u), h: (opc && opc.headers) || {}, cf: opc && opc.cf };
    return new Response('{"ok":true}', { status: 200 });
  };
  const envP = { ASSETS: { fetch: async () => new Response('<html>', { status: 200 }) } };
  await proxy.fetch(new Request('https://underlegends.pages.dev/api/avisos/seguir', { method: 'POST', body: '{"a":"ana"}',
    headers: { cookie: 'lg_ses=' + SES } }), envP);
  ok('el proxy deja pasar /seguir con la sesión', fue && fue.u.endsWith('/avisos/seguir') && fue.h['x-lg-ses'] === SES);
  const ebS = await enBorde(proxy, envP, '/api/avisos/seguidores');
  ok('y /seguidores, con un minuto en el borde (de verdad: la segunda no llega al Worker)', fue && fue.u.endsWith('/avisos/seguidores')
     && ebS.pedidos === 1 && ebS.ttl === 60 && ebS.navegador === 'public, max-age=20' && ebS.igual
     && ebS.clave.includes('/__borde/'), JSON.stringify(ebS));
  globalThis.fetch = antesF;
  env.AVISOS = antesA;
  delete PUESTO['d:' + VIEJO];
}

console.log('\n👏 FELICITAR\n');

{
  // 🔑 Dlx, 02/10/2026: «algo más para que enganche a las personas o interactivo». Quién felicita lo dice Discord (o
  // la sesión); qué publicación, el muro de KV —nunca la página—; tus perfiles, KV (`d:` y `dn:`).
  const idDe = (ms, n = 7) => String((BigInt(ms - 1420070400000) << 22n) + BigInt(n));
  const VIEJO = idDe(Date.parse('2019-04-01T00:00:00Z'));
  const NUEVO = idDe(RELOJ - 3 * 86400000);
  const SES = 'e'.repeat(43), SES_N = 'f'.repeat(43);
  const antesF = globalThis.fetch, antesA = env.AVISOS;
  const alObjeto = [];
  env.AVISOS = { idFromName: () => 'liga', get: () => ({ fetch: async (url, opc) => { if (/\/(uso|clics|medir|drops-aviso)$/.test(String(url))) return new Response('{"ok":true}');
    const u = String(url), b = opc && opc.body ? JSON.parse(opc.body) : null;
    alObjeto.push([u, b]);
    if (u.endsWith('/sesion/quien')) {
      const q = b && b.ses === SES ? VIEJO : b && b.ses === SES_N ? NUEVO : '';
      return q ? new Response(JSON.stringify({ quien: q }), { status: 200 }) : new Response('{"error":"no"}', { status: 404 });
    }
    return new Response('{"ok":true,"n":4}', { status: 200 });
  } }) };
  PUESTO['web:muro'] = JSON.stringify({ items: [
    { id: 'aaaaaaaaaaaa', tipo: 'campeon', t: '2026-10-01T04:20:41Z', quien: ['Oasis', 'Bea'], ks: ['oasis', 'bea'], ev: 'TOKYO' },
    { id: 'bbbbbbbbbbbb', tipo: 'tarjeta', t: '2026-10-01T04:20:41Z', quien: ['Ana'], ks: ['ana'], carta: 'pais' },
    { id: 'cccccccccccc', tipo: 'rango', t: '2026-10-01T04:20:41Z', quien: ['Cid'], ks: ['cid'], rg: 'B' },
  ] });
  PUESTO['dn:' + VIEJO] = 'bea';
  globalThis.fetch = async () => new Response('{"message":"401: Unauthorized"}', { status: 401 });
  const pedirF = async (cuerpo, ses) => {
    const r = await worker.fetch(new Request('https://x/avisos/felicitar', { method: 'POST', body: JSON.stringify(cuerpo),
      headers: ses ? { 'x-lg-ses': ses } : {} }), env, ctx);
    return { status: r.status, json: JSON.parse(await r.text()) };
  };
  let r = await pedirF({ id: 'cccccccccccc', quien: '42424242424' }, SES);
  const al = alObjeto.filter(([u]) => u.endsWith('/aplaudir'));
  ok('felicitar llega al objeto con el ID de la sesión (no el de la página) y la publicación sacada del muro',
     r.status === 200 && al.length === 1 && al[0][1].quien === VIEJO && al[0][1].pub.id === 'cccccccccccc' &&
     al[0][1].pub.motivo === 'subir a rango B' && JSON.stringify(al[0][1].pub.ks) === '["cid"]', JSON.stringify(al));
  alObjeto.length = 0;
  r = await pedirF({ id: 'aaaaaaaaaaaa' }, SES);
  ok('a uno mismo no (su perfil, aunque no esté verificado: dn:): 403 «tú»',
     r.status === 403 && r.json.error === 'tú' && !alObjeto.some(([u]) => u.endsWith('/aplaudir')));
  r = await pedirF({ id: 'bbbbbbbbbbbb' }, SES);
  ok('una carta nueva no es un logro: 400', r.status === 400 && r.json.error === 'no_se_felicita');
  r = await pedirF({ id: 'dddddddddddd' }, SES);
  ok('lo que no está en el muro: 404', r.status === 404 && r.json.error === 'no_existe');
  r = await pedirF({ id: 'cccccccccccc' }, SES_N);
  ok('una cuenta de Discord de menos de 30 días no felicita, y se le dice desde cuándo',
     r.status === 403 && r.json.error === 'nueva' && !!r.json.desde);
  r = await pedirF({ id: '../x' }, SES);
  ok('un id que no es de publicación: 400, sin preguntarle a nadie', r.status === 400 && r.json.error === 'faltan datos');
  r = await pedirF({ id: 'cccccccccccc' });
  ok('sin sesión ni permiso: 401 «sin_sesion»', r.status === 401 && r.json.error === 'sin_sesion' &&
     !alObjeto.some(([u]) => u.endsWith('/aplaudir')));
  alObjeto.length = 0;
  r = await worker.fetch(new Request('https://x/avisos/aplausos'), env, ctx);
  ok('/avisos/aplausos le pregunta al objeto (cuántos, nunca quién)',
     r.status === 200 && alObjeto.length === 1 && alObjeto[0][0].endsWith('/aplausos'));
  r = await worker.fetch(new Request('https://x/avisos/aplaudir', { method: 'POST', body: '{"quien":"1","pub":{}}' }), env, ctx);
  ok('la ruta de adentro (`/aplaudir`) no existe desde afuera', r.status === 404);
  const { default: proxy } = await import('./paginas/_worker.js');
  let fue = null;
  globalThis.fetch = async (u, opc) => {
    fue = { u: String(u), h: (opc && opc.headers) || {}, cf: opc && opc.cf };
    return new Response('{"ok":true}', { status: 200 });
  };
  const envP = { ASSETS: { fetch: async () => new Response('<html>', { status: 200 }) } };
  await proxy.fetch(new Request('https://underlegends.pages.dev/api/avisos/felicitar', { method: 'POST',
    body: '{"id":"cccccccccccc"}', headers: { cookie: 'lg_ses=' + SES } }), envP);
  ok('el proxy deja pasar /felicitar con la sesión', fue && fue.u.endsWith('/avisos/felicitar') && fue.h['x-lg-ses'] === SES);
  const ebA = await enBorde(proxy, envP, '/api/avisos/aplausos');
  ok('y /aplausos, con 30 s en el borde (de verdad)', fue && fue.u.endsWith('/avisos/aplausos') && ebA.pedidos === 1 && ebA.ttl === 30,
     JSON.stringify(ebA));
  // ⚡ y `?r=` (después de elegir un marco) pasa de largo y renueva lo guardado; el lobby, con su encabezado de siempre
  // 🛡️ (21/11/2026) …pero uno por segundo por ruta: dos seguidos, el segundo sale de lo recién guardado; y en una ruta que
  // la página no refresca así (`/aplausos`), `?r=` no salta el borde (ver `frescoPermitido()` en paginas/_worker.js)
  const ebP = await enBorde(proxy, envP, '/api/avisos/pases?r=1');
  const ebL = await enBorde(proxy, envP, '/api/lobby');
  ok('/pases?r= va al Worker y renueva lo guardado (el segundo en el mismo segundo, de lo guardado); el lobby, un minuto en el borde con su encabezado de siempre',
     ebP.pedidos === 1 && ebP.ttl === 300 && ebL.pedidos === 1 && ebL.ttl === 60
     && ebL.navegador === 'public, max-age=60, stale-while-revalidate=120', JSON.stringify({ ebP, ebL }));
  const ebR = await enBorde(proxy, envP, '/api/avisos/aplausos?r=1');
  ok('y `?r=` en una ruta que la página no refresca así (/aplausos) no salta el borde: un solo pedido al Worker',
     ebR.pedidos === 1, JSON.stringify(ebR));
  // ⚡ y un 5xx se guarda 15 s (que una caída no multiplique los pedidos al Worker), sin caché para el navegador; un 429
  // no se guarda: es el freno de UNA IP y se lo daría a todos los de esa ciudad (10/11/2026)
  const conEstado = async (st) => {
    const f1 = globalThis.fetch;
    globalThis.fetch = async () => new Response('{"error":"x"}', { status: st });
    try { return await enBorde(proxy, envP, '/api/avisos/estado'); } finally { globalThis.fetch = f1; }
  };
  const e5 = await conEstado(503), e4 = await conEstado(429);
  ok('un error del Worker (5xx) se guarda 15 s en el borde, sin caché para el navegador; un 429 (el freno de una IP) no se guarda',
     e5.pedidos === 1 && e5.ttl === 15 && e5.navegador === 'no-store' && e4.pedidos === 2 && e4.ttl === 0, JSON.stringify({ e5, e4 }));
  // 🔔 la bandeja: con la sesión, y el «visto» pasa tal cual (nunca otro quien)
  await proxy.fetch(new Request('https://underlegends.pages.dev/api/avisos/bandeja', { method: 'POST', body: '{"visto":true}',
    headers: { cookie: 'lg_ses=' + SES } }), envP);
  ok('el proxy deja pasar /bandeja con la sesión', fue && fue.u.endsWith('/avisos/bandeja') && fue.h['x-lg-ses'] === SES);
  globalThis.fetch = async () => new Response('{"message":"401: Unauthorized"}', { status: 401 });
  alObjeto.length = 0;
  const pedirB = async (cuerpo, ses) => {
    const rr = await worker.fetch(new Request('https://x/avisos/bandeja', { method: 'POST', body: JSON.stringify(cuerpo),
      headers: ses ? { 'x-lg-ses': ses } : {} }), env, ctx);
    return { status: rr.status, json: JSON.parse(await rr.text()) };
  };
  r = await pedirB({ visto: true, quien: '42424242424' }, SES);
  const ab = alObjeto.filter(([u]) => u.endsWith('/bandeja'));
  ok('la bandeja llega al objeto con el ID de la sesión (no el de la página) y el visto',
     r.status === 200 && ab.length === 1 && ab[0][1].quien === VIEJO && ab[0][1].visto === true, JSON.stringify(ab));
  alObjeto.length = 0;
  r = await pedirB({});
  ok('sin sesión: 401 «sin_sesion», y no llega al objeto', r.status === 401 && r.json.error === 'sin_sesion' &&
     !alObjeto.some(([u]) => u.endsWith('/bandeja')));
  // 🗑️ /sumate se fue el 13/10/2026 (Dlx: «descartado… nosotros elegimos manualmente a qué servidores el bot puede
  // entrar»): la postulación ya no llega al objeto —el único camino de un desconocido al DM de Dlx— ni pasa el proxy
  alObjeto.length = 0;
  const rs = await worker.fetch(new Request('https://x/avisos/súmate', { method: 'POST',
    body: JSON.stringify({ tipo: 'servidor', nombre: 'Rap Zone' }), headers: { 'x-lg-ses': SES } }), env, ctx);
  ok('/súmate ya no existe: la postulación no llega al objeto', rs.status >= 400 && !alObjeto.some(([u]) => u.endsWith('/súmate')),
     String(rs.status));
  fue = null;
  globalThis.fetch = async (u, opc) => {
    fue = { u: String(u), h: (opc && opc.headers) || {} };
    return new Response('{"ok":true}', { status: 200 });
  };
  await proxy.fetch(new Request('https://underlegends.pages.dev/api/avisos/súmate', { method: 'POST', body: '{"tipo":"otro","nombre":"X Y"}',
    headers: { cookie: 'lg_ses=' + SES } }), envP);
  ok('y el proxy tampoco la deja pasar', !fue || !fue.u.endsWith('/avisos/súmate'), JSON.stringify(fue));
  globalThis.fetch = antesF;
  env.AVISOS = antesA;
  delete PUESTO['web:muro'];
  delete PUESTO['dn:' + VIEJO];
}

console.log('\n«TU SERVIDOR»\n');

{
  // 🔑 Dlx, 28/09/2026: «La idea es q la gente decida por su cuenta» y
  // «1. A 2. A»: en Mi cuenta, uno por temporada como la foto.
  const idDe = (ms, n = 6) => String((BigInt(ms - 1420070400000) << 22n) + BigInt(n));
  const VIEJO = idDe(Date.parse('2019-03-01T00:00:00Z'));
  const SES = 'd'.repeat(43);
  const antesF = globalThis.fetch, antesA = env.AVISOS;
  const antesT = env.TEMPORADA, antesL = env.FOTO_LIBRE_HASTA;
  env.TEMPORADA = 't1';
  env.FOTO_LIBRE_HASTA = '2026-10-09T04:00:00Z';
  const alObjeto = [];
  env.AVISOS = { idFromName: () => 'liga', get: () => ({ fetch: async (url, opc) => { if (/\/(uso|clics|medir|drops-aviso)$/.test(String(url))) return new Response('{"ok":true}');
    const u = String(url), b = opc && opc.body ? JSON.parse(opc.body) : null;
    alObjeto.push([u, b]);
    if (u.endsWith('/sesion/quien')) return b && b.ses === SES ? new Response(JSON.stringify({ quien: VIEJO }),
      { status: 200 }) : new Response('{"error":"no"}', { status: 404 });
    return new Response('{"ok":true,"sv":"FFA"}', { status: 200 });
  } }) };
  PUESTO['d:' + VIEJO] = 'bea';
  globalThis.fetch = async () => new Response('{"message":"401: Unauthorized"}', { status: 401 });
  const pedirM = async (cuerpo, ses) => {
    const r = await worker.fetch(new Request('https://x/avisos/mi-servidor', { method: 'POST',
      body: JSON.stringify(cuerpo), headers: ses ? { 'x-lg-ses': ses } : {} }), env, ctx);
    return { status: r.status, json: JSON.parse(await r.text()) };
  };
  let r = await pedirM({ sv: 'FFA', quien: '42424242424' }, SES);
  const al = alObjeto.filter(([u]) => u.endsWith('/mi-servidor'));
  ok('elegir llega al objeto con el ID de la sesión, tu perfil, la temporada y la ventana libre de la foto',
     r.status === 200 && al.length === 1 && al[0][1].quien === VIEJO && al[0][1].de === 'bea' &&
     al[0][1].sv === 'FFA' && al[0][1].temporada === 't1' &&
     al[0][1].libre_hasta === Date.parse('2026-10-09T04:00:00Z'), JSON.stringify(al));
  r = await pedirM({}, SES);
  ok('sin servidor, sólo lo lee', r.status === 200 &&
     alObjeto.filter(([u]) => u.endsWith('/mi-servidor'))[1][1].sv === undefined);
  alObjeto.length = 0;
  // 🏠 «Ninguno» (07/10/2026) es `sv: ''`: pasa y llega al objeto así
  r = await pedirM({ sv: '' }, SES);
  ok('«ninguno» (`sv: \'\'`) llega al objeto tal cual', r.status === 200 &&
     alObjeto.filter(([u]) => u.endsWith('/mi-servidor'))[0][1].sv === '', JSON.stringify(alObjeto));
  alObjeto.length = 0;
  r = await pedirM({ sv: 'ffa; drop' }, SES);
  ok('un servidor con forma rara: 400, sin preguntarle a nadie', r.status === 400 && !alObjeto.length);
  r = await pedirM({ sv: 'SR' });
  ok('sin sesión ni permiso: 401 y no llega al objeto', r.status === 401 &&
     !alObjeto.some(([u]) => u.endsWith('/mi-servidor')));
  alObjeto.length = 0;
  r = await worker.fetch(new Request('https://x/avisos/servidores'), env, ctx);
  ok('/avisos/servidores le pregunta al objeto (lo público: el servidor de cada perfil)',
     r.status === 200 && alObjeto.length === 1 && alObjeto[0][0].endsWith('/servidores'));
  const { default: proxy } = await import('./paginas/_worker.js');
  let fue = null;
  globalThis.fetch = async (u, opc) => {
    fue = { u: String(u), h: (opc && opc.headers) || {}, cf: opc && opc.cf };
    return new Response('{"ok":true}', { status: 200 });
  };
  const envP = { ASSETS: { fetch: async () => new Response('<html>', { status: 200 }) } };
  await proxy.fetch(new Request('https://underlegends.pages.dev/api/avisos/mi-servidor', { method: 'POST',
    body: '{"sv":"FFA"}', headers: { cookie: 'lg_ses=' + SES } }), envP);
  ok('el proxy deja pasar /mi-servidor con la sesión', fue && fue.u.endsWith('/avisos/mi-servidor') &&
     fue.h['x-lg-ses'] === SES);
  const ebV = await enBorde(proxy, envP, '/api/avisos/servidores');
  ok('y /servidores, con un minuto en el borde (de verdad)', fue && fue.u.endsWith('/avisos/servidores') && ebV.pedidos === 1
     && ebV.ttl === 60, JSON.stringify(ebV));
  // 🙈 «ocultar mi foto» (02/10/2026): lo mismo que «tu servidor», con un sí/no
  globalThis.fetch = async () => new Response('{"message":"401: Unauthorized"}', { status: 401 });
  alObjeto.length = 0;
  const pedirF = async (cuerpo, ses) => {
    const r = await worker.fetch(new Request('https://x/avisos/mi-foto', { method: 'POST',
      body: JSON.stringify(cuerpo), headers: ses ? { 'x-lg-ses': ses } : {} }), env, ctx);
    return { status: r.status };
  };
  r = await pedirF({ ocultar: true, quien: '42424242424' }, SES);
  const af = alObjeto.filter(([u]) => u.endsWith('/mi-foto'));
  ok('ocultar la foto llega al objeto con el ID de la sesión (no el que manda la página)',
     r.status === 200 && af.length === 1 && af[0][1].quien === VIEJO && af[0][1].ocultar === true, JSON.stringify(af));
  r = await pedirF({}, SES);
  ok('sin «ocultar», sólo lo lee', r.status === 200 && alObjeto.filter(([u]) => u.endsWith('/mi-foto'))[1][1].ocultar === undefined);
  alObjeto.length = 0;
  r = await pedirF({ ocultar: 'sí' }, SES);
  ok('un «ocultar» que no es sí/no: 400, sin preguntarle a nadie', r.status === 400 && !alObjeto.length);
  r = await pedirF({ ocultar: true });
  ok('sin sesión ni permiso: 401 y no llega al objeto', r.status === 401 && !alObjeto.some(([u]) => u.endsWith('/mi-foto')));
  globalThis.fetch = async (u, opc) => {
    fue = { u: String(u), h: (opc && opc.headers) || {}, cf: opc && opc.cf };
    return new Response('{"ok":true}', { status: 200 });
  };
  await proxy.fetch(new Request('https://underlegends.pages.dev/api/avisos/mi-foto', { method: 'POST',
    body: '{"ocultar":true}', headers: { cookie: 'lg_ses=' + SES } }), envP);
  ok('el proxy deja pasar /mi-foto con la sesión', fue && fue.u.endsWith('/avisos/mi-foto') && fue.h['x-lg-ses'] === SES);
  globalThis.fetch = antesF;
  env.AVISOS = antesA;
  env.TEMPORADA = antesT;
  env.FOTO_LIBRE_HASTA = antesL;
  delete PUESTO['d:' + VIEJO];
}


console.log('\n«EL DASHBOARD DEL DUEÑO»\n');
{
  // 🔒 Dlx, 04/10/2026: «la única manera de iniciar sesión ahí es con mi cuenta». La puerta es el servidor
  const { DUENO } = await import('./avisos.js');
  const SES_D = 'g'.repeat(43), SES_O = 'h'.repeat(43);
  const antesF = globalThis.fetch, antesA = env.AVISOS;
  const alObjeto = [];
  env.AVISOS = { idFromName: () => 'liga', get: () => ({ fetch: async (url, opc) => { if (/\/(uso|clics|medir|drops-aviso)$/.test(String(url))) return new Response('{"ok":true}');
    const u = String(url), b = opc && opc.body ? JSON.parse(opc.body) : null;
    alObjeto.push([u, b]);
    if (u.endsWith('/sesion/quien')) {
      return b && b.ses === SES_D ? new Response(JSON.stringify({ quien: DUENO }), { status: 200 })
        : b && b.ses === SES_O ? new Response(JSON.stringify({ quien: '562063579545600007' }), { status: 200 })
          : new Response('{"error":"no"}', { status: 404 });
    }
    return new Response('{"uso":{"semana":{}},"dias":[],"sistema":{}}', { status: 200 });
  } }) };
  globalThis.fetch = async () => new Response('{"message":"401: Unauthorized"}', { status: 401 });
  const pedirD = async (ses) => {
    const r = await worker.fetch(new Request('https://x/avisos/dueno', { method: 'POST', body: '{}',
      headers: ses ? { 'x-lg-ses': ses } : {} }), env, ctx);
    return { status: r.status, json: JSON.parse(await r.text()) };
  };
  let r = await pedirD(SES_D);
  ok('el dueño entra: llega al objeto y vuelve lo del Dashboard', r.status === 200 && !!r.json.uso &&
     alObjeto.some(([u]) => u.endsWith('/dueno')));
  alObjeto.length = 0;
  r = await pedirD(SES_O);
  ok('otra cuenta: 403 y no llega al objeto', r.status === 403 && r.json.error === 'no' && !alObjeto.some(([u]) => u.endsWith('/dueno')));
  r = await pedirD();
  ok('sin sesión: 401 y no llega al objeto', r.status === 401 && !alObjeto.some(([u]) => u.endsWith('/dueno')));
  // (que el estado público no trae el uso se prueba sobre el objeto de verdad: acá el objeto es de mentira)
  globalThis.fetch = antesF;
  env.AVISOS = antesA;
}

console.log('\n«LA RACHA DIARIA Y LOS NIVELES»\n');
{
  // 🔥 Dlx, 04/10/2026. Tu racha va con tu sesión y pedirla cuenta el día (pasa por `quienPide()`, que anota el uso);
  // la de cada perfil es pública y va por clave, nunca por Discord ID
  const SES = 'k'.repeat(43), YO = '562063579545600007';
  const antesF = globalThis.fetch, antesA = env.AVISOS;
  const alObjeto = [];
  env.AVISOS = { idFromName: () => 'liga', get: () => ({ fetch: async (url, opc) => {
    const u = String(url), b = opc && opc.body ? JSON.parse(opc.body) : null;
    alObjeto.push([u, b]);
    if (u.endsWith('/uso')) return new Response('{"ok":true}');
    if (u.endsWith('/sesion/quien')) {
      return b && b.ses === SES ? new Response(JSON.stringify({ quien: YO }), { status: 200 }) : new Response('{"error":"no"}', { status: 404 });
    }
    if (u.endsWith('/niveles')) return new Response('{"t":1,"n":{"ana":[3,5]}}', { status: 200 });
    return new Response(JSON.stringify({ racha: { actual: 5 }, nivel: { n: 3 } }), { status: 200 });
  } }) };
  globalThis.fetch = async () => new Response('{"message":"401: Unauthorized"}', { status: 401 });
  const pedir = async (ses) => {
    const r = await worker.fetch(new Request('https://x/avisos/racha', { method: 'POST', body: '{}',
      headers: ses ? { 'x-lg-ses': ses } : {} }), env, ctx);
    return { status: r.status, json: JSON.parse(await r.text()) };
  };
  let r = await pedir(SES);
  const aRacha = alObjeto.find(([u]) => u.endsWith('/racha'));
  ok('con sesión: llega al objeto con SU Discord ID, y el día se anota antes',
     r.status === 200 && r.json.racha.actual === 5 && aRacha && aRacha[1].quien === YO &&
     alObjeto.findIndex(([u]) => u.endsWith('/uso')) < alObjeto.findIndex(([u]) => u.endsWith('/racha')));
  alObjeto.length = 0;
  r = await pedir();
  ok('sin sesión: 401 y no llega al objeto', r.status === 401 && !alObjeto.some(([u]) => u.endsWith('/racha')));
  const g = await worker.fetch(new Request('https://x/avisos/niveles'), env, ctx);
  ok('los niveles de los perfiles: públicos, por clave', g.status === 200 && JSON.parse(await g.text()).n.ana[0] === 3);
  globalThis.fetch = antesF;
  env.AVISOS = antesA;
}

console.log('\n«CUANDO EL OBJETO NO CONTESTA»\n');
{
  // 🔴 27/12/2026: con el objeto caído, quien tenía su sesión buena recibía 401 («no hay sesión») y la página lo mandaba a
  // Discord; al volver, `/cuenta` contestaba 200 sin cookie. «No hay sesión» y «no contestó» son dos cosas: la segunda, 503
  const SES = 'q'.repeat(43), YO = '562063579545600007';
  const antesF = globalThis.fetch, antesA = env.AVISOS, antesT = env.DISCORD_TOKEN;
  env.DISCORD_TOKEN = 'token-de-prueba';
  let cae = 'no';
  const objeto = async (url, opc) => {
    const u = String(url), b = opc && opc.body ? JSON.parse(opc.body) : null;
    if (cae === 'tira') throw new Error('objeto');
    if (cae === '500') return new Response('{"error":"falló adentro"}', { status: 500 });
    if (u.endsWith('/sesion/nueva')) return new Response(JSON.stringify({ ses: SES }));
    if (u.endsWith('/sesion/quien')) return b && b.ses === SES ? new Response(JSON.stringify({ quien: YO })) : new Response('{"error":"no"}', { status: 404 });
    return new Response('{"ok":true}');
  };
  env.AVISOS = { idFromName: () => 'liga', get: () => ({ fetch: objeto }) };
  globalThis.fetch = async (url) => comoDiscord(url, { id: YO, username: 'ana', global_name: 'Ana', avatar: 'abc' });
  const pide = async (ruta, metodo, cuerpo, ses) => {
    let r;
    try {
      r = await worker.fetch(new Request('https://x' + ruta, { method: metodo, body: metodo === 'POST' ? JSON.stringify(cuerpo || {}) : undefined,
        headers: ses ? { 'x-lg-ses': ses } : {} }), env, ctx);
    } catch (e) { return { s: 'TIRA', e: String(e).slice(0, 60), j: {}, ck: '', cc: '' }; }
    const t = await r.text();
    let j = {};
    try { j = JSON.parse(t); } catch (e) { j = { t }; }
    return { s: r.status, e: j.error || '', j, ck: r.headers.get('set-cookie') || '', cc: r.headers.get('cache-control') || '' };
  };
  const entrar = () => pide('/cuenta', 'POST', { token: 'permisoBueno1234567890' });
  const bien = await entrar();
  const mal = [];
  for (cae of ['tira', '500']) mal.push(await entrar());
  ok('entrar con el objeto caído: 503, sin `id` y sin cookie (era 200 con tu nombre); con el objeto sano, como siempre',
     bien.s === 200 && bien.j.id === YO && bien.ck.startsWith('lg_ses=' + SES) && mal.every((x) => x.s === 503 && x.e && !x.j.id && !x.ck),
     JSON.stringify([bien.s, ...mal.map((x) => [x.s, x.e, x.j.id || ''])]));
  // todas las puertas que piden la sesión: las de `quienPide()` y las que llaman a `sesionDe()` directo
  const PUERTAS = [['/avisos/racha', 'POST'], ['/avisos/pase', 'POST'], ['/avisos/sorteo', 'POST'], ['/avisos/nuevo', 'POST'], ['/avisos/bandeja', 'POST'], ['/cuenta/mira', 'POST'],
    ['/busco/entrar', 'POST'], ['/regreso/llamar', 'POST'], ['/grabados?ll=1', 'GET'], ['/plazas/mis-envios', 'POST'], ['/voto', 'GET'],
    ['/anotarse', 'GET'], ['/postular', 'GET'], ['/tag-propio', 'GET'], ['/radio/mando', 'POST']];
  const rojas = [], sin = [];
  for (const [ruta, m] of PUERTAS) {
    for (cae of ['tira', '500']) { const x = await pide(ruta, m, {}, SES); if (x.s !== 503 || x.e !== 'discord_ocupado') rojas.push([ruta, cae, x.s, x.e]); }
    cae = 'no';
    const y = await pide(ruta, m, {}, 'z'.repeat(43));
    if (y.s === 503 && y.e === 'discord_ocupado') sin.push([ruta, y.s]);
  }
  ok('con tu sesión y el objeto caído, las ' + PUERTAS.length + ' puertas dicen 503 «discord_ocupado», nunca 401 ni «sin cuenta»', !rojas.length, JSON.stringify(rojas));
  ok('y una sesión que no existe (404 del objeto) sigue sin ser eso', !sin.length && (await pide('/avisos/racha', 'POST', {}, 'z'.repeat(43))).s === 401
     && (await pide('/avisos/racha', 'POST', {})).s === 401, JSON.stringify(sin));
  cae = 'tira';
  const sinSes = await pide('/avisos/racha', 'POST', {}), salir = await pide('/cuenta/salir', 'POST', {}, SES), mapa = await pide('/plazas', 'GET', {}, SES);
  ok('sin cookie sigue siendo 401 (no hay a quién preguntarle), «Salir» borra la cookie igual, y el mapa de Plazas (de KV) sale sin guardarse',
     sinSes.s === 401 && salir.s === 200 && /Max-Age=0/.test(salir.ck) && mapa.s === 200 && mapa.j.cuenta === true && mapa.j.premium === false && /no-store/.test(mapa.cc),
     JSON.stringify([sinSes.s, salir.s, mapa.s, mapa.j.cuenta, mapa.cc]));

  // 🔥 y la racha se vuelve a pedir sola, tres veces y no más (web/src/racha.js, sin React y con el reloj de mentira)
  const fs = await import('node:fs');
  const fuente = fs.readFileSync(new URL('../web/src/racha.js', import.meta.url), 'utf8').replace(/^import .* from 'react';\r?$/m, '')
    // 📡 y sin el aviso de «cambió algo en el Dashboard» (web/src/al_dia.js): lo prueba bot/al_dia_prueba.mjs
    .replace(/^import \{ alCambiar \} from '\.\/al_dia\.js';\r?$/m, 'const alCambiar = () => () => {};')
    // (una dirección `data:` no puede importar un archivo: la espera va pegada adelante)
    .replace(/^import .* from '\.\/espera\.js';\r?$/m, () => fs.readFileSync(new URL('../web/src/espera.js', import.meta.url), 'utf8').replace(/^export /gm, ''));
  const antesW = globalThis.window, relojT = globalThis.setTimeout;
  const correr = async (nombre, respuestas, alEsperar) => {
    const W = globalThis.window = new EventTarget();
    W.DC = { id: YO };
    const M = await import('data:text/javascript;base64,' + Buffer.from(fuente + '\n// ' + nombre).toString('base64'));
    let n = 0;
    globalThis.fetch = async () => { const x = respuestas[Math.min(n++, respuestas.length - 1)]; if (x === 'red') throw new Error('red'); return new Response(JSON.stringify(x.j || {}), { status: x.s }); };
    globalThis.setTimeout = (f) => { if (alEsperar) alEsperar(W, M); return relojT(f, 0); };
    try { const [a, b] = [M.pedirRacha(), M.pedirRacha()]; await Promise.all([a, b]); return { n, r: W.RACHA }; } finally { globalThis.setTimeout = relojT; }
  };
  const BUENA = { s: 200, j: { racha: { actual: 5 }, nivel: { n: 3 } } };
  const c1 = await correr('tropiezo', [{ s: 503 }, 'red', BUENA]), c2 = await correr('caida', [{ s: 500 }]), c3 = await correr('sin sesion', [{ s: 401 }]), c4 = await correr('sana', [BUENA]);
  const c5 = await correr('salio', [{ s: 503 }], (W) => { W.DC = null; });
  ok('la racha: un 503 y un corte se reintentan y llega; caída, cuatro pedidos y no más; un 401 no se reintenta; sana, uno solo; si sales, no insiste',
     c1.n === 3 && c1.r && c1.r.racha.actual === 5 && c2.n === 4 && c2.r === null && c3.n === 1 && c3.r === null && c4.n === 1 && c4.r && c5.n === 1,
     JSON.stringify([c1.n, c2.n, c3.n, c4.n, c5.n]));
  globalThis.window = antesW;
  if (antesW === undefined) delete globalThis.window;

  // 🛟 y el lobby: la última copia buena de hasta un día cuando el Worker falla (`delBorde()` con `buena`)
  const { default: proxy } = await import('./paginas/_worker.js');
  const envP = { ASSETS: { fetch: async () => new Response('<html>', { status: 200 }) } };
  const antesC = globalThis.caches, reloj = Date.now, m = new Map();
  let corre = 0, llegan = 0, esta = 'sano', n = 0;
  globalThis.caches = { default: { async match(r) { const x = m.get(r.url); return x && x.h > reloj() + corre ? new Response(x.b, { status: x.s }) : undefined; },
    async put(r, resp) { m.set(r.url, { b: await resp.text(), s: resp.status, h: reloj() + corre + 1000 * Number(/max-age=(\d+)/.exec(resp.headers.get('cache-control'))[1]) }); } } };
  globalThis.fetch = async () => { llegan++; if (esta === 'red') throw new Error('red'); return esta === 'sano' ? new Response('{"v":' + (++n) + '}') : new Response('error 1101', { status: esta }); };
  const lee = async (ruta, h) => { let r; try { r = await proxy.fetch(new Request('https://underlegends.pages.dev' + ruta, { headers: h || {} }), envP); } catch (e) { return ['TIRA', '', '', '']; } return [r.status, (await r.text()).slice(0, 20), r.headers.get('x-lg-vieja') || '', r.headers.get('cache-control')]; };
  try {
    esta = 500;
    const nunca = await lee('/api/lobby');
    m.clear(); esta = 'sano';
    const buena = await lee('/api/lobby');
    corre += 61000; esta = 500; llegan = 0;
    const v1 = await lee('/api/lobby'), v2 = await lee('/api/lobby');
    const pedidos = llegan;
    corre += 16000; esta = 'red';
    const v3 = await lee('/api/lobby');
    corre += 16000; esta = 429;
    const v4 = await lee('/api/lobby');
    corre += 16000; esta = 'sano';
    const otra = await lee('/api/lobby');
    corre += 86401000; esta = 503;
    const pasado = await lee('/api/lobby');
    ok('el lobby con el Worker fallando sale con la última copia buena, 200 y `x-lg-vieja: 1`, sin caché del navegador (era 500 para todos)',
       buena[0] === 200 && !buena[2] && /max-age=60/.test(buena[3]) && [v1, v2, v3].every((x) => x[0] === 200 && x[1] === '{"v":1}' && x[2] === '1' && x[3] === 'no-store'),
       JSON.stringify([buena, v1, v2, v3]));
    ok('… preguntando al Worker una vez cada 15 s; sin copia, o con una de más de un día, el error de siempre; y al volver, la nueva',
       pedidos === 1 && nunca[0] === 500 && v4[0] === 429 && otra[1] === '{"v":2}' && !otra[2] && pasado[0] === 503 && !pasado[2], JSON.stringify([pedidos, nunca, v4, otra, pasado]));
    // sólo lo que la página necesita para abrir, y nunca algo con sesión
    const con = [], sinC = [];
    for (const ruta of ['/api/perfiles', '/api/muro', '/api/caras', '/api/ahora', '/api/avisos/estado', '/api/plazas', '/api/ligas']) {
      for (const h of [{}, { cookie: 'lg_ses=' + SES }]) {
        m.clear(); esta = 'sano';
        await lee(ruta, h);
        corre += 700000; esta = 500;
        const x = await lee(ruta, h);
        (x[2] === '1' ? con : sinC).push(ruta);
      }
    }
    ok('la copia de un día es sólo de lo que hace falta para abrir (lobby, perfiles, muro y caras)', [...new Set(con)].join() === '/api/perfiles,/api/muro,/api/caras' && sinC.length === 8,
       JSON.stringify([con, sinC]));
  } finally { globalThis.caches = antesC; }
  globalThis.fetch = antesF;
  env.AVISOS = antesA;
  env.DISCORD_TOKEN = antesT;
}

console.log('\n«LOS AJUSTES DEL DASHBOARD»\n');
{
  // ⚙️ Dlx, 04/10/2026: «todo y muchas más cosas». La misma puerta que el Dashboard, y el valor se valida ANTES de
  // llegar al objeto. Lo que el objeto hace con cada ajuste se prueba sobre el de verdad (SQLite)
  const { DUENO, claveCiclo } = await import('./avisos.js');
  const SES_D = 'g'.repeat(43), SES_O = 'h'.repeat(43);
  const antesF = globalThis.fetch, antesA = env.AVISOS, antesT = env.DISCORD_TOKEN;
  env.DISCORD_TOKEN = 'token-de-prueba';
  const alObjeto = [];
  env.AVISOS = { idFromName: () => 'liga', get: () => ({ fetch: async (url, opc) => { if (/\/(uso|clics|medir|drops-aviso)$/.test(String(url))) return new Response('{"ok":true}');
    const u = String(url), b = opc && opc.body ? JSON.parse(opc.body) : null;
    alObjeto.push([u, b]);
    if (u.endsWith('/sesion/quien')) {
      return b && b.ses === SES_D ? new Response(JSON.stringify({ quien: DUENO }), { status: 200 })
        : b && b.ses === SES_O ? new Response(JSON.stringify({ quien: '562063579545600007' }), { status: 200 })
          : new Response('{"error":"no"}', { status: 404 });
    }
    return new Response('{"ok":true,"ajustes":{}}', { status: 200 });
  } }) };
  globalThis.fetch = async () => new Response('{"message":"401: Unauthorized"}', { status: 401 });
  const pedirA = async (ses, cuerpo) => {
    const r = await worker.fetch(new Request('https://x/avisos/dueno/ajuste', { method: 'POST', body: JSON.stringify(cuerpo),
      headers: ses ? { 'x-lg-ses': ses } : {} }), env, ctx);
    return { status: r.status, json: JSON.parse(await r.text()) };
  };
  const alAjuste = () => alObjeto.filter(([u]) => u.endsWith('/ajuste')).map(([, b]) => b);
  let r = await pedirA(SES_D, { cual: 'campana_pausada', valor: true });
  ok('el dueño pausa la campana: llega al objeto ya validado', r.status === 200 &&
     // 🔐 con quién lo hizo (los permisos, 13/10/2026)
     JSON.stringify(alAjuste()) === '[{"cual":"campana_pausada","valor":true,"por":"' + DUENO + '"}]');
  alObjeto.length = 0;
  r = await pedirA(SES_D, { cual: 'multiplicadores', valor: { semana: '2026-10-12', sv: { FFA: 9 } } });
  const r2 = await pedirA(SES_D, { cual: 'cualquiera', valor: 1 });
  ok('un factor fuera de rango o un ajuste que no existe: 400, y no llega al objeto',
     r.status === 400 && r2.status === 400 && !alAjuste().length);
  r = await pedirA(SES_O, { cual: 'campana_pausada', valor: true });
  ok('otra cuenta: 403 y no llega al objeto', r.status === 403 && !alAjuste().length);
  r = await pedirA(null, { cual: 'campana_pausada', valor: true });
  ok('sin sesión: 401', r.status === 401 && !alAjuste().length);
  const pedirC = async (k) => (await worker.fetch(new Request('https://x/avisos/ajustes', { headers: k ? { 'x-lg-ciclo': k } : {} }), env, ctx)).status;
  const sinClave = await pedirC(''), malClave = await pedirC('x'.repeat(64));
  ok('los ajustes para el ciclo: sin su clave «no existe» y no llega al objeto',
     sinClave === 404 && malClave === 404 && !alObjeto.some(([u]) => u.endsWith('/ajustes')));
  ok('con la clave del ciclo, sí', await pedirC(await claveCiclo(env.DISCORD_TOKEN)) === 200 && alObjeto.some(([u]) => u.endsWith('/ajustes')));
  globalThis.fetch = antesF;
  env.AVISOS = antesA;
  if (antesT === undefined) delete env.DISCORD_TOKEN; else env.DISCORD_TOKEN = antesT;
}

console.log('\n«LOS ANUNCIOS QUE SON UNA IMAGEN»\n');
{
  // 🖼️ Dlx, 05/10/2026: «¿no puedes hacer una forma para detectar lo que dicen las imágenes?». Sólo para el ciclo y
  // sólo imágenes de Discord; la IA de verdad se prueba arriba, acá se prueba la puerta
  const { claveCiclo } = await import('./avisos.js');
  const antesF = globalThis.fetch, antesT = env.DISCORD_TOKEN, antesAI = env.AI;
  env.DISCORD_TOKEN = 'token-de-prueba';
  const vistos = [];
  env.AI = { run: async (modelo, d) => { vistos.push([modelo, d]); return { response: 'VALHALLA VOL1\n7PM CHILE\nDOMINGO 4 DE OCTUBRE' }; } };
  globalThis.fetch = async () => new Response('no', { status: 404 });
  const IMG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);
  const pedirO = async (k, cuerpo) => {
    const r = await worker.fetch(new Request('https://x/avisos/ocr', { method: 'POST', body: cuerpo,
      headers: k ? { 'x-lg-ciclo': k, 'content-type': 'image/jpeg' } : { 'content-type': 'image/jpeg' } }), env, ctx);
    return { status: r.status, json: JSON.parse(await r.text()) };
  };
  const k = await claveCiclo(env.DISCORD_TOKEN);
  let r = await pedirO('', IMG);
  const r2 = await pedirO('x'.repeat(64), IMG);
  ok('sin la clave del ciclo «no existe», y la IA no se toca', r.status === 404 && r2.status === 404 && !vistos.length);
  r = await pedirO(k, new TextEncoder().encode('<html>no soy una imagen</html>'));
  const r3 = await pedirO(k, new Uint8Array(800000).fill(0xff));
  ok('con la clave, lo que no es una imagen: 400; una de más de 700 KB: 413, y la IA no se toca',
     r.status === 400 && r3.status === 413 && !vistos.length);
  r = await pedirO(k, IMG);
  ok('con la clave y un afiche: el texto, renglón por renglón',
     r.status === 200 && r.json.texto.startsWith('VALHALLA VOL1') && vistos.length === 1
     && /^data:image\/jpeg;base64,/.test(vistos[0][1].messages[0].content[1].image_url.url));
  env.AI = { run: async () => ({ response: 'NADA' }) };
  r = await pedirO(k, IMG);
  ok('«NADA» es sin texto', r.status === 200 && r.json.texto === '');
  delete env.AI;
  r = await pedirO(k, IMG);
  ok('sin el binding de la IA: 503, no un error adentro', r.status === 503);
  globalThis.fetch = antesF;
  if (antesAI === undefined) delete env.AI; else env.AI = antesAI;
  if (antesT === undefined) delete env.DISCORD_TOKEN; else env.DISCORD_TOKEN = antesT;
}

console.log('\n«EL PASE DE RAPERO»\n');
{
  // 🎟️ 05/10/2026: el tuyo y «miré una llave en vivo» van con tu sesión, y el `quien` lo pone ella; lo del ciclo, con su
  // clave. Ninguno puede entrar por el reenvío del final de `rutaAvisos()`, que pasa el cuerpo tal cual
  const { claveCiclo } = await import('./avisos.js');
  const SES = 'p'.repeat(43), YO = '562063579545600009', OTRO = '562063579545600010';
  const antesF = globalThis.fetch, antesA = env.AVISOS, antesT = env.DISCORD_TOKEN;
  env.DISCORD_TOKEN = 'token-de-prueba';
  const alObjeto = [];
  env.AVISOS = { idFromName: () => 'liga', get: () => ({ fetch: async (url, opc) => {
    const u = String(url), b = opc && opc.body ? JSON.parse(opc.body) : null;
    alObjeto.push([u, b]);
    if (u.endsWith('/uso')) return new Response('{"ok":true}');
    if (u.endsWith('/sesion/quien')) {
      return b && b.ses === SES ? new Response(JSON.stringify({ quien: YO }), { status: 200 }) : new Response('{"error":"no"}', { status: 404 });
    }
    if (u.endsWith('/pases')) return new Response('{"t":1,"n":{"ana":[7,"",""]}}', { status: 200 });
    return new Response('{"ok":true,"nivel":3}', { status: 200 });
  } }) };
  globalThis.fetch = async () => new Response('{"message":"401: Unauthorized"}', { status: 401 });
  const pedir = async (ruta, cuerpo, h = {}) => {
    const r = await worker.fetch(new Request('https://x/avisos/' + ruta, { method: 'POST', body: JSON.stringify(cuerpo), headers: h }), env, ctx);
    return { status: r.status, json: JSON.parse(await r.text()) };
  };
  let r = await pedir('pase', { quien: OTRO }, { 'x-lg-ses': SES });
  const aPase = alObjeto.find(([u]) => u.endsWith('/pase'));
  ok('tu Pase, con sesión: al objeto va TU Discord ID, aunque el cuerpo diga otro',
     r.status === 200 && aPase && aPase[1].quien === YO);
  alObjeto.length = 0;
  r = await pedir('pase', { quien: OTRO });
  ok('sin sesión: 401 y no llega al objeto', r.status === 401 && !alObjeto.some(([u]) => u.endsWith('/pase')));
  r = await pedir('pase-vivo', { llave: '1424242424242424242' }, { 'x-lg-ses': SES });
  const aVivo = alObjeto.find(([u]) => u.endsWith('/pase-vivo'));
  ok('«miré una llave en vivo», con sesión: con tu ID y la llave', r.status === 200 && aVivo && aVivo[1].quien === YO
     && aVivo[1].llave === '1424242424242424242');
  alObjeto.length = 0;
  r = await pedir('pase-vivo', { llave: '<script>' }, { 'x-lg-ses': SES });
  ok('una llave que no es un id: 400', r.status === 400 && !alObjeto.some(([u]) => u.endsWith('/pase-vivo')));
  const CICLO = { v: 'abc', cfg: { temp: 'prueba' }, sem: [], miembros: [YO], hechas: {} };
  r = await pedir('pase-ciclo', CICLO);
  const r2 = await pedir('pase-ciclo', CICLO, { 'x-lg-ciclo': 'x'.repeat(64) });
  ok('lo del ciclo sin su clave: «no existe», y no llega al objeto',
     r.status === 404 && r2.status === 404 && !alObjeto.some(([u]) => u.endsWith('/pase-ciclo')));
  r = await pedir('pase-ciclo', CICLO, { 'x-lg-ciclo': await claveCiclo(env.DISCORD_TOKEN) });
  const aCiclo = alObjeto.find(([u]) => u.endsWith('/pase-ciclo'));
  ok('con la clave del ciclo: llega tal cual', r.status === 200 && aCiclo && aCiclo[1].v === 'abc' && aCiclo[1].miembros[0] === YO);
  const g = await worker.fetch(new Request('https://x/avisos/pases'), env, ctx);
  ok('el Pase de los perfiles: público, por clave', g.status === 200 && JSON.parse(await g.text()).n.ana[0] === 7);
  globalThis.fetch = antesF;
  env.AVISOS = antesA;
  if (antesT === undefined) delete env.DISCORD_TOKEN; else env.DISCORD_TOKEN = antesT;
}

{
  // 🧠 /card LEE A LA PERSONA DEL OBJETO, y de KV si el objeto no la tiene o no contesta (`leerP()`, 06/10/2026).
  // La mudanza del cupo de KV se publicó sin una prueba de este camino: las de arriba corren sin `AVISOS`, así que
  // sólo ejercían KV (la revisión de esa noche). Veterano tiene en KV sus cuatro cartas; el objeto falso le deja sólo
  // la Servidor: si /card lo lee del objeto, la Competitiva no aparece
  console.log('\nLA PERSONA, DEL OBJETO\n');
  const antes = env.AVISOS;
  const pedidas = [];
  const conObjeto = (responder) => ({
    idFromName: () => 'liga',
    get: () => ({ fetch: async (url) => {
      const u = new URL(String(url));
      if (u.pathname === '/persona') { pedidas.push(u.searchParams.get('k')); return responder(u.searchParams.get('k')); }
      return new Response('{"ok":true}');
    } }),
  });
  const soloServidor = JSON.stringify(Object.assign(JSON.parse(KV_FALSO['p:veterano']), { cs: ['servidor'] }));
  let quien = 999200;
  const cartas = async () => {
    const r = await pedir({ type: 2, guild_id: '1', member: { user: { id: String(quien++) } },
      data: { name: 'card', options: [{ name: 'nombre', value: 'Veterano' }] } });
    return JSON.stringify(r.json?.data?.components || []);
  };
  env.AVISOS = conObjeto((k) => (k === 'p:veterano' ? new Response(soloServidor) : new Response('', { status: 404 })));
  let t = await cartas();
  ok('con el objeto, /card usa lo que dice el objeto (sólo la Servidor) y no la copia de KV',
     pedidas.includes('p:veterano') && !/Competitiva/.test(t) && /Servidor/.test(t), t.slice(0, 200));
  env.AVISOS = conObjeto(() => new Response('', { status: 404 }));
  t = await cartas();
  ok('si el objeto no la tiene (404), la de KV, con sus cuatro cartas', /Competitiva/.test(t), t.slice(0, 200));
  env.AVISOS = { idFromName: () => 'liga', get: () => ({ fetch: async () => { throw new Error('objeto caído'); } }) };
  t = await cartas();
  ok('si el objeto se cae, la de KV, y /card contesta igual', /Competitiva/.test(t), t.slice(0, 200));
  env.AVISOS = antes;
}

{
  // 🏁 Lo que el lector no entendió (12/10/2026, `bot/finales.py`): lo marca quien publicó la llave o el staff; la
  // pregunta contestada sale del mensaje y abajo queda quién ganó. Alguien más recibe un aviso sólo para él.
  const antes = env.AVISOS, anotadas = [];
  env.AVISOS = { idFromName: () => 'liga', get: () => ({ fetch: async (url, opc) => {
    if (String(url).endsWith('/final')) { anotadas.push(JSON.parse(opc.body)); return new Response('{"ok":true}'); }
    return new Response('{"ok":true}');
  } }) };
  const L = '1553507758240964609', O = '832733202769641554';
  const botones = { content: '🏁 **FVS UNDER** — <@' + O + '>, la llave no dice quién ganó la final: **Mathias** vs **Rfran**.',
    components: [{ type: 1, components: [
      { type: 2, style: 1, label: 'Mathias 🇪🇸', custom_id: `dud:${L}:${O}:0:a` },
      { type: 2, style: 1, label: 'Rfran 🇪🇸', custom_id: `dud:${L}:${O}:0:b` }] }] };
  const menu = { content: '🏁 **X** — <@' + O + '>, no pude leer quién ganó 2 batalla(s) de la llave.',
    components: [0, 1].map((n) => ({ type: 1, components: [{ type: 3, custom_id: `dud:${L}:${O}:${n}`,
      placeholder: n ? 'Cuartos: C vs D' : 'Final: A vs B',
      options: [{ label: n ? 'C' : 'A', value: 'a' }, { label: n ? 'D' : 'B', value: 'b' }, { label: 'Nadie siguió', value: 'z' }] }] })) };
  const tocar = (msg, quien, permisos, custom, valor) => pedir({ type: 3, guild_id: '1283205153624952975', message: msg,
    member: { user: { id: quien }, permissions: permisos },
    data: valor ? { component_type: 3, custom_id: custom, values: [valor] } : { component_type: 2, custom_id: custom } });
  let r = await tocar(botones, '111222333444555666', '0', `dud:${L}:${O}:0:a`);
  ok('lo que no se entendió: alguien que no es el organizador ni el staff no lo marca',
     r.json?.type === 4 && (r.json?.data?.flags & 64) === 64 && !anotadas.length, JSON.stringify(r.json).slice(0, 160));
  r = await tocar(botones, O, '0', `dud:${L}:${O}:0:a`);
  let c = r.json?.data || {};
  ok('el botón: el organizador marca la final, el mensaje dice quién ganó y queda sin botones', r.json?.type === 7
     && /\*\*Mathias 🇪🇸\*\*/.test(c.content || '') && /¡Gracias!/.test(c.content || '') && !c.components.length
     && anotadas[0]?.k === `${L}:0` && anotadas[0]?.v === 'a', JSON.stringify(r.json).slice(0, 220));
  r = await tocar(menu, '555666777888999000', String(8192), `dud:${L}:${O}:1`, 'z');
  c = r.json?.data || {};
  ok('el menú: el staff contesta una, sale esa fila y queda la otra', r.json?.type === 7 && c.components.length === 1
     && c.components[0].components[0].custom_id === `dud:${L}:${O}:0` && /Cuartos: C vs D → \*\*Nadie siguió\*\*/.test(c.content || '')
     && !/¡Gracias!/.test(c.content || '') && anotadas[1]?.k === `${L}:1` && anotadas[1]?.v === 'z', JSON.stringify(r.json).slice(0, 260));
  env.AVISOS = antes;
}

{
  // 👀 «¿LO LEÍ BIEN?» (01/12/2026, `bot/lo_lei_bien.py`): la imagen de cómo el bot leyó la llave, con «Está bien» y «Algo
  // está mal». Lo marca quien la publicó, el staff o Dlx; la versión de la llave viaja en el botón; lo de «Algo está mal» es
  // un 📣 Reporte de ese evento. Y 📋 la plantilla de llave: «Plantilla» de /llave y «El ejemplo, para copiar» del panel
  console.log('\n«¿LO LEÍ BIEN?» Y LA PLANTILLA DE LLAVE\n');
  const antes = env.AVISOS, conf = [], reps = [];
  env.AVISOS = { idFromName: () => 'liga', get: () => ({ fetch: async (url, opc) => {
    const u = String(url);
    if (u.endsWith('/llave-conf')) {
      const b = JSON.parse(opc.body);
      const ya = b.que !== 'falta' && conf.find((c) => c.k === b.k && c.que !== 'falta');
      conf.push(b);
      return new Response(JSON.stringify(ya ? { ya: true, que: ya.que, quien: ya.quien } : { ok: true }));
    }
    if (u.endsWith('/reportar')) {
      const b = JSON.parse(opc.body);
      reps.push(b);
      return new Response(JSON.stringify(b.texto === 'otra vez' ? { error: 'tope' } : { ok: true, id: reps.length }));
    }
    return new Response('{"ok":true}');
  } }) };
  const O = '832733202769641554', N = '740', G = '1468472442925092958';
  const msg = { flags: 32768, components: [
    { type: 10, content: '<@' + O + '>' },
    { type: 17, accent_color: 1, components: [{ type: 10, content: '### 👀 ¿Lo leí bien?' },
      { type: 12, items: [{ media: { url: 'https://pub-x.r2.dev/kit/leida-740-a.png' } }] }] },
    { type: 1, components: [
      { type: 2, style: 3, label: 'Está bien', custom_id: `lb:ok:${N}:${O}:2` },
      { type: 2, style: 2, label: 'Algo está mal', custom_id: `lb:mal:${N}:${O}:2` },
      { type: 2, style: 5, label: 'La llave', url: 'https://underlegends.pages.dev/freestyle-rap/llave/740' }] }] };
  const tocar = (quien, permisos, custom) => pedir({ type: 3, guild_id: G, message: msg,
    member: { user: { id: quien }, permissions: permisos }, data: { component_type: 2, custom_id: custom } });
  const enviar = (quien, permisos, custom, que, bat) => pedir({ type: 5, guild_id: G, message: msg,
    member: { user: { id: quien }, permissions: permisos }, data: { custom_id: custom, components: [
      { type: 1, components: [{ type: 4, custom_id: 'que', value: que }] },
      { type: 1, components: [{ type: 4, custom_id: 'bat', value: bat }] }] } });
  const STAFF = '555666777888999000', OTRO = '111222333444555666';
  let r = await tocar(OTRO, '0', `lb:ok:${N}:${O}:2`);
  ok('¿lo leí bien?: alguien que no publicó la llave ni es del staff no lo marca (un aviso sólo para él)',
     r.json?.type === 4 && (r.json?.data?.flags & 64) === 64 && !conf.length && TX(r.json.data).includes(`<@${O}>`), JSON.stringify(r.json).slice(0, 160));
  r = await tocar(O, '0', `lb:ok:${N}:${O}:2`);
  let d = r.json?.data || {};
  let t = JSON.stringify(d.components || []);
  ok('«Está bien»: lo marca el organizador, la versión va al objeto, y el mensaje queda sin los dos botones pero con «La llave»',
     r.json?.type === 7 && (d.flags & 32768) === 32768 && conf[0]?.k === '740:2' && conf[0]?.que === 'ok' && conf[0]?.quien === O
     && t.includes('lo confirmó <@' + O + '>') && !t.includes('lb:') && t.includes('/freestyle-rap/llave/740')
     && d.components[1].type === 17 && d.components[1].components[1].type === 12 && (d.allowed_mentions?.parse || []).length === 0,
     t.slice(0, 260));
  r = await tocar(STAFF, '0', `lb:ok:${N}:${O}:2`);
  ok('… y sin permisos de staff, otro no puede marcar la misma', r.json?.type === 4 && conf.length === 1);
  r = await tocar(STAFF, String(8192), `lb:ok:${N}:${O}:2`);
  t = JSON.stringify(r.json?.data?.components || []);
  ok('… y si el staff toca después, vale la primera: dice quién la confirmó', r.json?.type === 7 && t.includes('lo confirmó <@' + O + '>'), t.slice(0, 200));
  r = await tocar(STAFF, String(8192), `lb:mal:${N}:${O}:2`);
  const md = r.json?.data || {};
  ok('«Algo está mal»: el staff abre el formulario, con la versión en su custom_id, 300 letras y la batalla opcional',
     r.json?.type === 9 && md.custom_id === `lb:m:${N}:${O}:2` && md.components?.[0]?.components?.[0]?.max_length === 300
     && md.components?.[0]?.components?.[0]?.required === true && md.components?.[1]?.components?.[0]?.required === false
     && String(md.title || '').length <= 45, JSON.stringify(r.json).slice(0, 220));
  r = await enviar(STAFF, String(8192), `lb:m:${N}:${O}:2`, '  en cuartos   ganó Mito ', 'Cuartos, Makmah vs Mito');
  d = r.json?.data || {};
  t = JSON.stringify(d.components || []);
  ok('el formulario: un 📣 Reporte de ese evento («organizador»), el «mal» en el objeto y la pregunta contestada',
     reps[0]?.llave === '740' && reps[0]?.que === 'organizador' && reps[0]?.texto === 'en cuartos ganó Mito'
     && reps[0]?.batalla === 'Cuartos, Makmah vs Mito' && reps[0]?.quien === STAFF && conf.at(-1)?.que === 'mal' && conf.at(-1)?.k === '740:2'
     && r.json?.type === 7 && t.includes('avisó que algo está mal') && !t.includes('lb:'), JSON.stringify(reps) + ' ' + t.slice(0, 200));
  r = await enviar(OTRO, '0', `lb:m:${N}:${O}:2`, 'esto es trampa', '');
  ok('el formulario de alguien que no puede marcarlo no llega a ningún lado', r.json?.type === 4 && reps.length === 1);
  r = await enviar(O, '0', `lb:m:${N}:${O}:2`, ' x ', '');
  ok('sin decir qué está mal, lo pide de nuevo', r.json?.type === 4 && reps.length === 1 && /Cuéntame/.test(TX(r.json.data)));
  r = await enviar(O, '0', `lb:m:${N}:${O}:2`, 'otra vez', '');
  ok('con el tope de reportes del día, se lo dice y no marca nada', r.json?.type === 4 && /muchos avisos/.test(TX(r.json.data))
     && conf.filter((c) => c.que === 'mal').length === 1);
  r = await tocar(O, '0', `lb:ok:${N}:${O}:x`);
  ok('un botón con la versión rota no anota nada', r.json?.type === 4 && conf.length === 3);
  // ⏳ y el de hace más de dos semanas (31/12/2026): se queda sin botones y no anota nada; el de trece días sigue sirviendo
  const deHace = (dias) => Object.assign({}, msg, { id: String((BigInt(Date.now() - dias * 86400000) - 1420070400000n) << 22n) });
  const viejo = (dias, que) => pedir({ type: 3, guild_id: G, message: deHace(dias), member: { user: { id: O }, permissions: '0' },
    data: { component_type: 2, custom_id: `lb:${que}:${N}:${O}:2` } });
  const v15 = [await viejo(15, 'ok'), await viejo(15, 'mal')], v13 = await viejo(13, 'mal');
  ok('⏳ a los 15 días vence: se va con sus botones y no anota nada; a los 13 sigue', v15.every((x) => x.json?.type === 7 && /venció/.test(JSON.stringify(x.json.data))
     && !JSON.stringify(x.json.data).includes('lb:')) && conf.length === 3 && v13.json?.type === 9, JSON.stringify(v15[0].json).slice(0, 200));
  // 🚫 «¿alguien no vino?» (22/12/2026): el menú va al objeto, el mensaje dice a quién y sigue ahí para corregirlo
  const menu = [{ type: 10, content: '🚫 **¿Alguien se anotó y no vino sin avisar?**' }, { type: 1, components: [{ type: 3, custom_id: `lb:falta:${N}:${O}:2`,
    min_values: 0, max_values: 2, options: [{ label: 'Eze', value: 'Eze', default: false }, { label: 'Van_du', value: 'Van_du', default: false }] }] }];
  const conMenu = Object.assign({}, msg, { components: [...msg.components.slice(0, 2), ...menu, msg.components[2]] });
  const elegir = (quien, valores) => pedir({ type: 3, guild_id: G, message: conMenu, member: { user: { id: quien }, permissions: '0' },
    data: { component_type: 3, custom_id: `lb:falta:${N}:${O}:2`, values: valores } });
  r = await elegir(OTRO, ['Eze']);
  ok('no vino: quien no publicó la llave ni es del staff no marca a nadie', r.json?.type === 4 && conf.length === 3);
  r = await elegir(O, ['Van_du']);
  d = r.json?.data || {};
  ok('no vino: el organizador marca, el mensaje dice a quién, el menú queda elegido y los botones siguen',
     r.json?.type === 7 && conf.at(-1)?.que === 'falta' && conf.at(-1)?.k === '740:2' && conf.at(-1)?.nombres?.[0] === 'Van_du'
     && d.components.length === 5 && d.components[2].content.includes('no vino **Van\\_du**') && d.components[3].components[0].options[1].default === true
     && d.components[3].components[0].options[0].default === false && JSON.stringify(d).includes(`lb:ok:${N}:${O}:2`), JSON.stringify(d.components?.[2]));
  r = await elegir(O, []);
  ok('… y sin elegir a nadie se corrige', r.json?.type === 7 && conf.at(-1)?.nombres?.length === 0 && r.json.data.components[2].content.includes('no faltó nadie'));
  r = await pedir({ type: 3, guild_id: G, message: conMenu, member: { user: { id: O }, permissions: '0' }, data: { component_type: 2, custom_id: `lb:ok:${N}:${O}:2` } });
  ok('… y al confirmar la llave, el menú y su texto se van', r.json?.type === 7 && !JSON.stringify(r.json.data).includes('🚫') && !JSON.stringify(r.json.data).includes('lb:'),
     JSON.stringify(r.json?.data?.components).slice(0, 200));
  // 📋 la plantilla de llave
  r = await pedir({ type: 3, guild_id: G, member: { user: { id: OTRO } }, data: { component_type: 2, custom_id: 'pl:ver' } });
  d = r.json?.data || {};
  ok('📋 Plantilla (de /llave): sólo a quien la toca, en V2, con las cinco reglas, el ejemplo y su botón para copiarlo',
     r.json?.type === 4 && (d.flags & 64) === 64 && (d.flags & 32768) === 32768 && TX(d).includes('🥇 Campeón: Makmah')
     && TX(d).includes('**5.**') && PZ(d, 2).some((b) => b.custom_id === 'pl:ej') && !MEDIR(d).problemas.length,
     TX(d).slice(0, 120) + ' ' + MEDIR(d).problemas.join(', '));
  r = await pedir({ type: 3, guild_id: G, member: { user: { id: OTRO } }, data: { component_type: 2, custom_id: 'pl:ej' } });
  ok('📄 El ejemplo, para copiar: el bloque de código solo, a quien lo toca',
     r.json?.type === 4 && (r.json?.data?.flags & 64) === 64 && TX(r.json.data).includes('```text\n# NOMBRE DEL EVENTO VOL. 3'), TX(r.json?.data || {}).slice(0, 120));
  env.AVISOS = antes;
}

// 👥 LAS CREWS EN EL BOT (19/10/2026): la invitación sale en el canal, mencionando al invitado, con botones que sólo él
// toca; quien no está verificado no se invita; y lo que va al objeto lleva quién es según Discord, nunca otra cosa
console.log('\nLAS CREWS\n');
{
  const antes = env.AVISOS;
  const pedidos = [];
  const CR = { id: 'Los del Barrio', nombre: 'Los del Barrio', sigla: '', entrada: 'pedido', gente: [['dora', 'lider', 1]] };
  const CR2 = { id: 'La Otra', nombre: 'La Otra', sigla: 'OTR', entrada: 'pedido', gente: [['lara', 'lider', 1]],
    logo: 'esc:escudo.corona.2f6fdb.f2b705' };
  env.AVISOS = { idFromName: () => 'liga', get: () => ({ fetch: async (url, opc) => {
    const u = String(url);
    if (/\/(uso|clics|medir|drops-aviso)$/.test(u)) return new Response('{"ok":true}');
    if (u.endsWith('/crews')) return new Response(JSON.stringify({ max: 20, crews: [CR, CR2] }));
    if (u.includes('/persona')) return new Response('{"n":"Dora"}');
    const b = opc && opc.body ? JSON.parse(opc.body) : null;
    pedidos.push(b);
    if (b && b.accion === 'invitar') return new Response(JSON.stringify({ ok: true, invitado: b.a }));
    if (b && b.accion === 'responder') return new Response(JSON.stringify({ ok: true, crew: b.crew }));
    if (b && b.accion === 'salir') return new Response(JSON.stringify({ ok: true }));
    return new Response('{"ok":true}');
  } }) };
  const LID = '700901', INV = '700902', OTRO = '700903';
  PUESTO['d:' + LID] = 'dora';
  PUESTO['d:' + INV] = 'fabi';
  const cmd = (quien, sub, ops) => pedir({ type: 2, guild_id: G.DRA, channel_id: '1', member: { user: { id: quien } },
    data: { name: 'crew', options: [{ name: sub, type: 1, options: ops }] } });
  const boton = (quien, cid) => pedir({ type: 3, guild_id: G.DRA, channel_id: '1', member: { user: { id: quien } },
    data: { component_type: 2, custom_id: cid } });
  let r = await cmd(LID, 'invitar', [{ name: 'quien', type: 6, value: INV }]);
  const d = r.json?.data || {};
  const cids = JSON.stringify(d.components || []);
  ok('invitar: un mensaje PÚBLICO que menciona sólo al invitado, con sus dos botones',
     r.json?.type === 4 && !((d.flags || 0) & 64) && (d.allowed_mentions?.users || []).join() === INV && TX(d).includes('<@' + INV + '>')
     && cids.includes('cw:si:Los del Barrio:' + INV) && cids.includes('cw:no:Los del Barrio:' + INV), JSON.stringify(r.json).slice(0, 240));
  // 🧱 la mención va ARRIBA y AFUERA del recuadro (es la que suena), «Aceptar» es el único azul y los botones van afuera
  ok('invitar en V2: la mención arriba y afuera, el recuadro con la franja de Crews y «Aceptar» el único azul',
     (d.flags & 32768) && d.components[0]?.type === 10 && d.components[0].content === '<@' + INV + '>' && d.components[1]?.type === 17
     && PZ({ components: [d.components[1]] }, 12).some((g) => /portada-crews/.test(g.items[0].media.url))
     && MEDIR(d).problemas.length === 0 && PZ(d, 2).filter((b) => b.style === 1).map((b) => b.label).join() === 'Aceptar', JSON.stringify(d).slice(0, 300));
  ok('y al objeto le llega quién invita según Discord, su perfil y el del invitado',
     pedidos[0]?.accion === 'invitar' && pedidos[0]?.quien === LID && pedidos[0]?.de === 'dora' && pedidos[0]?.a === 'fabi', JSON.stringify(pedidos[0]));
  r = await cmd(LID, 'invitar', [{ name: 'quien', type: 6, value: OTRO }]);
  ok('a quien no está verificado no se lo invita (y no se lo menciona)', (r.json?.data?.flags & 64) === 64 && /no está verificado/.test(texto(r))
     && pedidos.length === 1, texto(r));
  r = await boton(OTRO, 'cw:si:Los del Barrio:' + INV);
  ok('el botón de otro no acepta nada', /para otra persona/.test(texto(r)) && pedidos.length === 1, texto(r));
  r = await boton(INV, 'cw:si:Los del Barrio:' + INV);
  ok('el invitado acepta: el objeto recibe SU id y SU perfil, y el mensaje dice que entró, sin volver a mencionar',
     r.json?.type === 7 && /entró a la crew \*\*Los del Barrio\*\*/.test(texto(r)) && pedidos[1]?.accion === 'responder'
     && pedidos[1]?.quien === INV && pedidos[1]?.de === 'fabi' && pedidos[1]?.si === true
     && JSON.stringify(r.json?.data?.allowed_mentions || {}) !== JSON.stringify({ users: [INV] }), JSON.stringify(r.json).slice(0, 220));
  // 🔴 «Ya está en esa crew.» (encontrado al capturar, 20/11/2026): pedir entrar a OTRA crew estando en una le hablaba en
  // tercera persona y de la crew equivocada. Ahora dice cuál es la tuya y que primero hay que salir, sin preguntarle al objeto
  const nPed = pedidos.length;
  r = await cmd(LID, 'unirme', [{ name: 'nombre', type: 3, value: 'La Otra' }]);
  ok('/crew unirme estando en otra crew: dice cuál es la tuya y que primero salgas (y no le pide nada al objeto)',
     /Ya estás en \*\*Los del Barrio\*\*/.test(texto(r)) && /La Otra/.test(texto(r)) && /\/crew salir/.test(texto(r))
     && !/Ya está en esa crew/.test(texto(r)) && pedidos.length === nPed, texto(r));
  r = await cmd(LID, 'unirme', [{ name: 'nombre', type: 3, value: 'Los del Barrio' }]);
  ok('… y a la tuya misma: «Ya estás en Los del Barrio.»', /^Ya estás en \*\*Los del Barrio\*\*\.$/.test(texto(r)), texto(r));
  // 🎨 la crew con escudo armado lleva su color; sin escudo, el verde de la Liga (y ninguna imagen rota al costado)
  r = await cmd(LID, 'ver', []);
  const caja = (r.json?.data?.components || []).find((c) => c.type === 17) || {};
  ok('/crew ver: el recuadro con el verde de la Liga (sin escudo), sin miniatura y «Mi link para entrar» al lado de «Ver la crew»',
     caja.accent_color === 0x29B298 && !PZ(r.json?.data, 11).length && PZ(r.json?.data, 2).some((b) => b.custom_id === 'cw:link:1:' + LID), JSON.stringify(r.json?.data).slice(0, 200));
  r = await cmd(LID, 'salir', []);
  ok('salir pide confirmar, con un botón de esa persona', (r.json?.data?.flags & 64) === 64 && JSON.stringify(r.json?.data?.components || []).includes('cw:salir:x:' + LID), texto(r));
  r = await boton(OTRO, 'cw:salir:x:' + LID);
  ok('y otro no puede tocarlo', /de otra persona/.test(texto(r)) && pedidos.length === 2, texto(r));
  delete PUESTO['d:' + LID];
  delete PUESTO['d:' + INV];
  env.AVISOS = antes;
}

// 🧭 EL /setup ENTRA POR LA PUERTA DE VERDAD (19/11/2026): el comando y los clics `su:` llegan a bot/setup.js. El camino
// entero, con el objeto y un Discord simulado, lo prueba bot/setup_prueba.mjs; acá, que el Worker lo enchufa bien
console.log('\nEL /setup, POR EL WORKER\n');
{
  const cmdSetup = (perms) => ({ type: 2, guild_id: G.FFA, member: { user: { id: '888002' }, permissions: perms }, data: { name: 'setup' } });
  const clickSu = (perms, cid) => ({ type: 3, guild_id: G.FFA, member: { user: { id: '888002' }, permissions: perms }, data: { custom_id: cid } });
  let r = await pedir(cmdSetup('0'));
  ok('/setup: un usuario común no lo puede correr', r.json?.type === 4 && /admins/.test(texto(r)), texto(r));
  r = await pedir(cmdSetup('32'));
  ok('/setup: con Gestionar servidor, el mensaje efímero en V2 al toque (y la pantalla se edita encima)',
     r.json?.type === 4 && r.json?.data?.flags === (64 | 32768) && Array.isArray(r.json?.data?.components), JSON.stringify(r.json).slice(0, 160));
  await esperarSeguimientos();
  r = await pedir(clickSu('0', 'su:v1:ir:1'));
  ok('un clic del /setup sin permiso: no', /Ya no tienes permiso/.test(texto(r)), texto(r));
  r = await pedir(clickSu('8', 'su:v1:ir:1'));
  ok('un clic del /setup con permiso: «lo edito después» (tipo 6)', r.json?.type === 6, JSON.stringify(r.json));
  await esperarSeguimientos();
  r = await pedir(clickSu('8', 'su:v9:ir:1'));
  ok('un botón de otra versión del /setup: se dice, no se adivina', /versión vieja/.test(texto(r)), texto(r));
  r = await pedir({ type: 3, user: { id: '888002' }, data: { custom_id: 'su:v1:si:1600000000000000777' } });
  ok('el «Que sumen» de alguien que no es Dlx: no', /equipo de la Liga/.test(texto(r)), texto(r));
}

// 🤖 AGREGARON EL BOT A UN SERVIDOR (19/11/2026): el Webhook Event de Discord (`APPLICATION_AUTHORIZED`) llega a
// `/eventos-discord`, firmado como las interacciones, y el Worker le escribe a Dlx (`SU.llego()` en bot/setup.js)
console.log('\nAGREGARON EL BOT A UN SERVIDOR\n');
{
  const evento = async (objeto, { romperFirma = false } = {}) => {
    RELOJ += 60000;
    const cuerpo = JSON.stringify(objeto);
    const ts = String(Math.floor(Date.now() / 1000));
    let sig = await firmar(cuerpo, ts);
    if (romperFirma) sig = sig.replace(/^../, sig.startsWith('00') ? '11' : '00');
    const r = await worker.fetch(new Request('https://x/eventos-discord', { method: 'POST',
      headers: { 'x-signature-ed25519': sig, 'x-signature-timestamp': ts }, body: cuerpo }), env, ctx);
    return r.status;
  };
  const autorizado = (gid, tipo = 0) => ({ version: 1, application_id: APP_ID, type: 1,
    event: { type: 'APPLICATION_AUTHORIZED', timestamp: '2026-11-19T20:00:00Z',
      data: { integration_type: tipo, scopes: ['bot', 'applications.commands'], user: { id: '1600000000000000999', username: 'alguien' },
        guild: tipo === 0 ? { id: gid, name: 'Freestyle **Nuevo**', icon: null } : undefined } } });
  const f0 = globalThis.fetch;
  const llamadas = [];
  globalThis.fetch = async (url, o = {}) => {
    const u = String(url);
    llamadas.push({ u, b: o.body ? JSON.parse(o.body) : null });
    if (u.endsWith('/@me/channels')) return new Response(JSON.stringify({ id: '999000' }), { status: 200 });
    if (/\/guilds\/\d+\?with_counts=true$/.test(u)) return new Response(JSON.stringify({ approximate_member_count: 245 }), { status: 200 });
    return new Response('{}', { status: 200 });
  };
  const NUEVO = '1600000000000000001';
  try {
    ok('eventos: el PING de Discord se contesta 204', await evento({ version: 1, application_id: APP_ID, type: 0 }) === 204);
    ok('eventos: con la firma rota, 401 (Discord lo prueba antes de aceptar la URL)', await evento(autorizado(NUEVO), { romperFirma: true }) === 401);
    await esperarSeguimientos();
    ok('y sin firma no se manda nada', !llamadas.length);
    const st = await evento(autorizado(NUEVO));
    await esperarSeguimientos();
    const dm = llamadas.find((x) => x.u.endsWith('/@me/channels'));
    const msj = llamadas.find((x) => x.u.endsWith('/channels/999000/messages'));
    const txt = JSON.stringify((msj && msj.b) || {});
    ok('agregaron el bot: 204 enseguida y un DM a Dlx, a nadie más', st === 204 && dm?.b?.recipient_id === DUENO && !!msj, JSON.stringify(dm?.b));
    ok('el DM dice el servidor (sin su markdown), cuántos son y quién lo agregó, sin hacer sonar a nadie',
       /Agregaron el bot a Freestyle Nuevo/.test(txt) && /245 miembros/.test(txt) && txt.includes('<@1600000000000000999>')
       && JSON.stringify(msj?.b?.allowed_mentions) === '{"parse":[]}', txt.slice(0, 300));
    ok('y que todavía no es socio', /Todavía no es socio/.test(txt), txt.slice(0, 300));
    llamadas.length = 0;
    await evento(autorizado(NUEVO));
    await esperarSeguimientos();
    ok('el mismo servidor otra vez enseguida: no repite el DM', !llamadas.some((x) => x.u.endsWith('/@me/channels')));
    llamadas.length = 0;
    await evento(autorizado('', 1));
    await esperarSeguimientos();
    ok('instalar la app en una cuenta, no en un servidor: nada', !llamadas.length, JSON.stringify(llamadas).slice(0, 160));
    llamadas.length = 0;
    await evento(autorizado(G.FFA));
    await esperarSeguimientos();
    const t2 = JSON.stringify((llamadas.find((x) => x.u.endsWith('/messages')) || {}).b || {});
    ok('si ya es socio, lo dice', /Ya es socio de la Liga \(\*\*FFA\*\*\)/.test(t2), t2.slice(0, 220));
  } finally {
    globalThis.fetch = f0;
    delete PUESTO['llego:' + NUEVO];
    delete PUESTO['llego:' + G.FFA];
  }
}

// 🐣 EL PANEL «PARA LOS NUEVOS» (28/11/2026): `evn:<actividad>` y `evn:no` (y `evn:si`, el del primer panel). «Un momento»
// enseguida y sólo para quien tocó, después la respuesta editando ese aviso; al objeto le llega quién tocó (del clic
// firmado), su nombre y qué quiere
console.log('\n🐣 PARA LOS NUEVOS\n');
{
  const antesA = env.AVISOS;
  const llamadas = [];
  let contesta = { ok: true, estado: 'anotado', act: 'cypher', mias: ['comp', 'cypher'], eventos: 1 };
  env.AVISOS = { idFromName: () => 'liga', get: () => ({ fetch: async (url, opc) => {
    const ruta = new URL(String(url)).pathname;
    if (/\/(uso|clics|medir|drops-aviso)$/.test(ruta)) return new Response('{"ok":true}');
    llamadas.push([ruta, JSON.parse(opc.body)]);
    return new Response(JSON.stringify(contesta));
  } }) };
  const tocar = async (cid, n, extra = {}) => {
    SEGUIMIENTOS = [];
    const r = await pedir(Object.assign({ type: 3, guild_id: G.DRA, channel_id: '1', application_id: 'app', token: 'tok',
      data: { custom_id: cid }, member: { nick: extra.nick || null, user: { id: String(700950 + n), username: 'nuevo' + n, global_name: 'Nuevo ' + n } } }));
    await esperarSeguimientos();
    const s = SEGUIMIENTOS.filter((x) => /\/messages\/@original$/.test(x.url)).pop();
    return Object.assign(r, { t: s ? TX(s.cuerpo) : '' });
  };
  let r = await tocar('evn:cypher', 1, { nick: 'Nuevito' });
  const c = llamadas.find((x) => x[0] === '/nuevos-anotar');
  ok('tocar una actividad contesta «un momento» sólo a quien tocó', r.json?.type === 4 && (r.json?.data?.flags & 64) === 64
    && (r.json?.data?.flags & 32768) === 32768 && /Un momento/.test(TX(r.json?.data)), JSON.stringify(r.json).slice(0, 200));
  ok('y le pide al objeto: quién tocó, su apodo y la actividad', c && c[1].quien === '700951' && c[1].nombre === 'Nuevito' && c[1].accion === 'cypher',
    JSON.stringify(c));
  ok('la respuesta: a cuál entró y en cuáles está ahora', /Te anotaste en \*\*🎤 Cypher\*\*/.test(r.t) && /Ahora estás en: ⚔️ Competencia · 🎤 Cypher/.test(r.t), r.t);
  contesta = { ok: true, estado: 'anotado', act: 'comp', mias: ['comp'], eventos: 0 };
  llamadas.length = 0;
  r = await tocar('evn:si', 7);
  ok('el botón del primer panel (`evn:si`) sigue andando', llamadas.some((x) => x[0] === '/nuevos-anotar' && x[1].accion === 'si') && /Competencia/.test(r.t), r.t);
  contesta = { ok: true, estado: 'jugo', eventos: 5 };
  r = await tocar('evn:din', 2);
  ok('quien ya jugó más de 2: amable, y a eventos-hoy', /Ya jugaste 5 eventos: esto es para los que empiezan/.test(r.t)
    && /<#1500690475089399858>/.test(r.t), r.t);
  contesta = { ok: true, estado: 'quitado', act: 'cypher', mias: ['comp'] };
  r = await tocar('evn:cypher', 3);
  ok('tocar otra vez: sale de esa, y dice en cuáles sigue', /saliste de \*\*🎤 Cypher\*\*/.test(r.t) && /Ahora estás en: ⚔️ Competencia/.test(r.t), r.t);
  contesta = { ok: true, estado: 'todo_quitado', mias: [] };
  llamadas.length = 0;
  r = await tocar('evn:no', 4);
  ok('«Ya no puedo» lo saca de todas', llamadas.some((x) => x[0] === '/nuevos-anotar' && x[1].accion === 'no') && /saliste de todas/.test(r.t), r.t);
  contesta = { error: 'red' };
  r = await tocar('evn:entr', 5);
  ok('si el objeto no contesta, lo dice sin inventar', /No pude anotarlo/.test(r.t), r.t);
  llamadas.length = 0;
  r = await tocar('evn:otra', 6);
  ok('un botón raro no llega al objeto', !llamadas.length && /ya no anda/.test(texto(r)), texto(r));
  // 🔁 el panel «De regreso» (28/11/2026): el mismo `evn`, con `v-` delante; el Worker no cambia
  contesta = { ok: true, estado: 'anotado', act: 'cypher', mias: ['cypher'], tipo: 'vuelve' };
  llamadas.length = 0;
  r = await tocar('evn:v-cypher', 8);
  ok('«De regreso»: `evn:v-cypher` llega al objeto tal cual, y la respuesta es la suya',
    llamadas.some((x) => x[0] === '/nuevos-anotar' && x[1].accion === 'v-cypher') && /Qué bueno verte/.test(r.t) && /🎤 Cypher/.test(r.t), r.t);
  contesta = { ok: true, estado: 'activo', tipo: 'vuelve', mias: [] };
  r = await tocar('evn:v-comp', 9);
  ok('«De regreso»: quien jugó hace poco, amable y a eventos-hoy', /jugaste hace\s+poco/.test(r.t) && /<#1500690475089399858>/.test(r.t), r.t);
  llamadas.length = 0;
  r = await tocar('evn:v-otra', 10);
  ok('«De regreso»: un botón raro tampoco llega', !llamadas.length && /ya no anda/.test(texto(r)), texto(r));
  env.AVISOS = antesA;
}

// ✅ VERIFICARSE SIN SALIR DE DISCORD (28/11/2026): el panel de #verificate-aqui, paso a paso como el de YAGPDB (ver
// bot/verificar_dc.js). Con el objeto de verdad (SQLite de Node) y un Discord de mentira que guarda los roles
console.log('\n✅ VERIFICARSE EN DISCORD\n');
{
  const VD = await import('./verificar_dc.js');
  const { claveCiclo } = await import('./avisos.js');
  const { readFileSync } = await import('node:fs');
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { DatabaseSync = null; }
  // 🌎 los roles son los de siempre: los de sheet/pais_por_rol.py, el Miembro de verificados.py y el Invitado de servidores.json
  const pr = readFileSync(new URL('../sheet/pais_por_rol.py', import.meta.url), 'utf-8');
  const tablaPy = Object.fromEntries([...pr.matchAll(/'(\d{15,20})':\s*'([a-z]{2})'/g)].map((m) => [m[1], m[2]]));
  ok('los 21 países del menú tienen el rol de sheet/pais_por_rol.py', VD.PAISES.length === 21
    && VD.PAISES.every(([cc, , , rol]) => tablaPy[rol] === cc), VD.PAISES.filter(([cc, , , rol]) => tablaPy[rol] !== cc).join(' | '));
  ok('el Miembro es el de bot/verificados.py y el Invitado el de datos/servidores.json',
    readFileSync(new URL('./verificados.py', import.meta.url), 'utf-8').includes("ROL_MIEMBRO = '" + VD.ROL_MIEMBRO + "'")
    && JSON.parse(readFileSync(new URL('../datos/servidores.json', import.meta.url), 'utf-8')).canales.DRA.rol_invitado === VD.ROL_INVITADO);
  ok('el AKA: de 2 a 9, sin los caracteres de YAGPDB, los dueños reservados',
    VD.validarAka('a').error === 'largo' && VD.validarAka('abcdefghij').error === 'largo' && VD.validarAka('x@y').error === 'caracteres'
    && VD.validarAka('  ItsDlx ').error === 'reservado' && VD.validarAka('LIL  DRAKO').error === 'reservado' && VD.validarAka(' Nyl ').aka === 'Nyl'
    && VD.normAka('𝐍𝐲𝐥') === 'nyl');
  // 🐉 desde el 22/12/2026 la portada y la cola son del dragón (bot/dragon.js): ya no recibe una imagen de afuera
  const p = VD.panelMsg();
  const sel = PZ(p, 3)[0] || {};
  ok('el panel: la portada y la cola del dragón, y el menú con los 21 países y su bandera', (p.flags & 32768) && !(p.flags & 64)
    && PZ(p, 12).length === 3 && sel.custom_id === 'vdc:pais' && sel.options.length === 21 && sel.options[2].emoji.name === '🇦🇷'
    && !/\bvos\b|ten[ée]s|pod[ée]s/.test(TX(p)), JSON.stringify(sel).slice(0, 120));
  ok('una imagen que no es de R2 no entra al panel', PZ(VD.panelMsg('https://otro.com/x.png'), 12)
    .every((g) => g.items[0].media.url.startsWith('https://pub-70d5821d06a8432c9cffd0c102195000.r2.dev/dragon/')));

  if (!DatabaseSync) {
    console.log('  ⓘ sin node:sqlite (Node ' + process.version + '): el camino entero no se prueba');
  } else {
    const db = new DatabaseSync(':memory:');
    const sql = { exec(q, ...ps) {
      const st = db.prepare(String(q).trim());
      if (/^\s*(SELECT|WITH)/i.test(q)) { const rows = st.all(...ps); return { toArray: () => rows, rowsWritten: 0 }; }
      const r = st.run(...ps);
      return { toArray: () => [], rowsWritten: Number(r.changes) };
    } };
    const o = { sql, env: { TEMPORADA: 't1' } };
    VD.verifTablas(sql);
    const antesA = env.AVISOS, antesF = globalThis.fetch;
    const objeto = [];
    env.AVISOS = { idFromName: () => 'liga', get: () => ({ fetch: async (url, opc) => {
      const ruta = new URL(String(url)).pathname;
      objeto.push(ruta);
      if (ruta.startsWith('/vdc-')) return new Response(JSON.stringify(VD.objeto(o, ruta.slice(5), JSON.parse(opc.body), Date.now())));
      return new Response('{"ok":true}');
    } }) };
    env.DISCORD_TOKEN = 'x';
    // 🎭 Discord de mentira: los miembros de DRA, sus roles y lo que se publica
    const U = (n) => '7100000000000000' + String(n).padStart(2, '0');
    const DRA = {};
    const DC = [];
    let estadoRol = 204, dueno = '739338101603696681';
    globalThis.fetch = async (url, opc = {}) => {
      const u = String(url), m = String(opc.method || 'GET').toUpperCase();
      let b = null;
      try { b = opc.body ? JSON.parse(opc.body) : null; } catch (e) { b = opc.body; }
      DC.push({ u, m, b });
      if (/\/webhooks\//.test(u) && b && Array.isArray(b.components)) AUDITADOS.push({ de: 'vdc', tipo: 0, msg: b });
      let x = u.match(/\/guilds\/\d+\/members\/(\d+)\/roles\/(\d+)$/);
      if (x) {
        if (estadoRol !== 204) return new Response('{"code":50013}', { status: estadoRol });
        const mm = DRA[x[1]];
        if (!mm) return new Response('{}', { status: 404 });
        if (m === 'PUT' && !mm.roles.includes(x[2])) mm.roles.push(x[2]);
        if (m === 'DELETE') mm.roles = mm.roles.filter((r) => r !== x[2]);
        return new Response(null, { status: 204 });
      }
      x = u.match(/\/guilds\/\d+\/members\/(\d+)$/);
      if (x) {
        if (!DRA[x[1]]) return new Response('{"code":10007}', { status: 404 });
        if (m === 'PATCH') { DRA[x[1]].nick = b.nick; return new Response(JSON.stringify(DRA[x[1]])); }
        return new Response(JSON.stringify(DRA[x[1]]));
      }
      if (/\/guilds\/\d+\?with_counts=true$/.test(u)) return new Response(JSON.stringify({ owner_id: dueno, approximate_member_count: 2940 }));
      if (/\/channels\/\d+$/.test(u)) return new Response(JSON.stringify({ id: '1', guild_id: u.includes('/99999') ? '1' : G.DRA }));
      if (/\/channels\/\d+\/messages\/404404404404404404$/.test(u)) return new Response('{}', { status: 404 });
      if (/\/channels\/\d+\/messages(\/\d+)?$/.test(u)) return new Response(JSON.stringify({ id: '555555555555555555' }));
      return new Response('{}', { status: 200 });
    };
    const miembro = (n, roles, extra = {}) => { DRA[U(n)] = Object.assign({ user: { id: U(n), username: 'u' + n }, roles: roles.slice(), nick: null }, extra); };
    // un clic: `cid`, en un mensaje efímero salvo `publico`
    const tocar = async (n, cid, o2 = {}) => {
      DC.length = 0;
      const r = await pedir({ type: o2.modal ? 5 : 3, guild_id: o2.guild || G.DRA, channel_id: VD.CANAL_BIENVENIDA, application_id: 'app', token: 'tok',
        message: { flags: o2.publico ? 32768 : 32768 | 64 }, member: { user: { id: U(n), username: 'u' + n } },
        data: o2.modal ? { custom_id: cid, components: Object.entries(o2.modal).map(([k, v]) => ({ type: 1, components: [{ type: 4, custom_id: k, value: v }] })) }
          : { custom_id: cid, component_type: o2.tipo || 2, values: o2.values, resolved: o2.resolved } }, { seguido: !!o2.seguido });
      await esperarSeguimientos();
      const ed = DC.filter((c) => /\/messages\/@original$/.test(c.u)).pop();
      return Object.assign(r, { ed: ed ? ed.b : null, t: ed ? TX(ed.b) : TX(r.json?.data) });
    };
    const posts = (canal) => DC.filter((c) => c.m === 'POST' && c.u.endsWith('/channels/' + canal + '/messages'));
    const rolPais = (cc) => VD.PAISES.find((x) => x[0] === cc)[3];

    // 1 · el panel abre el formulario, enseguida (tipo 9); Estados Unidos pide también el estado
    miembro(1, [VD.ROL_INVITADO]);
    let r = await tocar(1, 'vdc:pais', { publico: true, tipo: 3, values: ['ar'] });
    ok('elegir el país abre el formulario «Verificación 🐉 Generación LG» con el AKA de 2 a 9', r.json?.type === 9
      && r.json.data.custom_id === 'vdc:m:ar' && r.json.data.title === 'Verificación 🐉 Generación LG'
      && r.json.data.components.length === 1 && r.json.data.components[0].components[0].max_length === 9, JSON.stringify(r.json).slice(0, 200));
    r = await tocar(1, 'vdc:pais', { publico: true, tipo: 3, values: ['us'] });
    ok('con Estados Unidos, también el estado', r.json?.data?.components?.length === 2 && r.json.data.components[1].components[0].custom_id === 'estado');
    r = await tocar(1, 'vdc:pais', { publico: true, tipo: 3, values: ['br'] });
    ok('un país que no está en el menú (Brasil): no abre nada', r.json?.type === 4 && /ya no anda/.test(r.t), r.t);
    r = await tocar(1, 'vdc:pais', { publico: true, tipo: 3, values: ['ar'], guild: G.FFA });
    ok('fuera de DRA no anda', /Discord Rap Español/.test(r.t), r.t);

    // 2 · el formulario: lo que se ve sin red, enseguida; el AKA tomado, del objeto
    r = await tocar(1, 'vdc:m:ar', { publico: true, modal: { aka: 'ItsDlx' } });
    ok('un nombre de los dueños: reservado, sin tocar el objeto', /reservado para los dueños/.test(r.t) && !objeto.some((x) => x.startsWith('/vdc-')), r.t);
    r = await tocar(1, 'vdc:m:ar', { publico: true, modal: { aka: 'N#l' } });
    ok('un carácter de los prohibidos: lo dice', /no puede llevar/.test(r.t), r.t);
    VD.sembrar(o, { akas: [['🐉 | x', 'nada'], ['tomado', U(9)]] });
    r = await tocar(1, 'vdc:m:ar', { publico: true, modal: { aka: 'TOMADO' } });
    ok('un AKA de otro (sembrado de los apodos de DRA): ya está en uso', /ya está en uso/.test(r.t), r.t);
    o.leer = (k) => (k === 'roles_dir' ? { dir: [{ id: U(8), n: 'J.r' }, { id: U(1), n: 'N.y.l' }] } : null);
    r = await tocar(1, 'vdc:m:ar', { publico: true, modal: { aka: 'JR' } });
    ok('«JR» cuando en la Lista de la Liga ya hay un «J.r»: ya está en uso', /ya está en uso/.test(r.t), r.t);
    r = await tocar(1, 'vdc:m:ar', { publico: true, modal: { aka: 'Nyl' } });
    ok('desde el panel: «un momento» en un mensaje efímero NUEVO, y después la pregunta de competir', r.json?.type === 4
      && (r.json.data.flags & 64) && /¿Planeas competir/.test(r.t) && PZ(r.ed, 2).map((x) => x.custom_id).join() === 'vdc:c:activo,vdc:c:nuevo,vdc:c:no', r.t);
    ok('y el panel público no se edita nunca', !DC.some((c) => c.m === 'PATCH' && /\/channels\//.test(c.u)));

    // 3 y 4 · competir y quién te invitó: «ya va» (tipo 6) y se edita el mismo mensaje efímero
    r = await tocar(1, 'vdc:c:nuevo');
    ok('competir: tipo 6 y la pregunta de la invitación', r.json?.type === 6 && /¿Alguien te invitó/.test(r.t), r.t);
    r = await tocar(1, 'vdc:i:si');
    ok('«Sí, alguien me invitó»: el menú de usuarios', PZ(r.ed, 5).length === 1, r.t);
    r = await tocar(1, 'vdc:iu', { tipo: 5, values: [U(1)], resolved: { users: { [U(1)]: { id: U(1) } } } });
    ok('elegirse a uno mismo: no', /a ti mismo/.test(r.t), r.t);
    r = await tocar(1, 'vdc:iu', { tipo: 5, values: [U(50)], resolved: { users: { [U(50)]: { id: U(50), bot: true } } } });
    ok('elegir un bot: no', /Un bot no invita/.test(r.t), r.t);
    r = await tocar(1, 'vdc:iu', { tipo: 5, values: [U(3)], resolved: { users: { [U(3)]: { id: U(3) } } } });
    ok('la vista: «🐉 | Nyl», el país, la competencia y quién invitó', /Así es como te verás/.test(r.t) && /🐉 \| Nyl/.test(r.t)
      && /🇦🇷 Argentina/.test(r.t) && /Quiero empezar/.test(r.t) && r.t.includes('<@' + U(3) + '>'), r.t);

    // 5 · cambiar el país desde la vista
    r = await tocar(1, 'vdc:ed');
    ok('«Cambiar»: AKA, país, competencia, quién te invitó y volver', PZ(r.ed, 2).length === 5, r.t);
    r = await tocar(1, 'vdc:ep');
    r = await tocar(1, 'vdc:p2', { tipo: 3, values: ['cl'] });
    ok('cambiar el país vuelve a la vista con el nuevo', /🇨🇱 Chile/.test(r.t), r.t);
    r = await tocar(1, 'vdc:ea');
    ok('cambiar el AKA: el formulario, con el AKA opcional', r.json?.type === 9 && r.json.data.custom_id === 'vdc:m:-:e'
      && r.json.data.components[0].components[0].required === false);

    // 6 · confirmar: los roles de YAGPDB, el apodo, los avisos y la bienvenida
    r = await tocar(1, 'vdc:ok');
    const m1 = DRA[U(1)];
    ok('confirmar: el país y el Miembro, fuera el Invitado', m1.roles.includes(rolPais('cl')) && m1.roles.includes(VD.ROL_MIEMBRO)
      && !m1.roles.includes(VD.ROL_INVITADO) && m1.roles.length === 2, JSON.stringify(m1.roles));
    ok('el apodo «🐉 | AKA»', m1.nick === '🐉 | Nyl', m1.nick);
    const lv = posts(VD.HILO_VERIF)[0], bv = posts(VD.CANAL_BIENVENIDA)[0], iv = posts(VD.HILO_INVITES)[0];
    ok('el aviso de LIGA GLOBAL ID, con el formato de YAGPDB', lv && lv.b.content === '||LIGAID|Nyl|chile|' + U(1) + '|nuevo||'
      && lv.b.embeds[0].title === '✅ Nuevo verificado en Liga Global' && JSON.stringify(lv.b.allowed_mentions) === '{"parse":[]}', JSON.stringify(lv && lv.b));
    ok('la bienvenida pública: «Eres el #2940», quién lo invitó, «Clic aquí» y «Saludar», y suena sólo el nuevo', bv
      && /Eres el \*\*#2940\*\*/.test(TX(bv.b)) && TX(bv.b).includes('Invitado por <@' + U(3) + '>')
      && PZ(bv.b, 2).some((x) => x.custom_id === 'vdc:hola:' + U(1)) && PZ(bv.b, 2).some((x) => x.url && x.url.endsWith(VD.CANAL_EMPIEZA))
      && JSON.stringify(bv.b.allowed_mentions) === JSON.stringify({ users: [U(1)] }), bv && TX(bv.b));
    ok('la invitación, contada y avisada en INVITADOS', iv && TX({ embeds: iv.b.embeds }).includes('<@' + U(3) + '> invitó a <@' + U(1) + '>')
      && /Lleva 1 esta temporada · 1 en total/.test(iv.b.embeds[0].description), iv && iv.b.embeds[0].description);
    ok('el último mensaje: verificado, qué se abre, el Evento de Nuevos (contestó «Quiero empezar») y la página', /Verificación completada/.test(r.t)
      && /Evento de Nuevos/.test(r.t) && /tarjeta de \*\*Servidor\*\*/.test(r.t) && /Pase de rapero/.test(r.t)
      && PZ(r.ed, 2).some((x) => x.url && x.url.endsWith(VD.CANAL_NUEVOS)) && PZ(r.ed, 2).some((x) => x.url === VD.PAGINA), r.t);
    // 🎯 cada respuesta, con lo suyo (22/12/2026)
    for (const [comp, van, no] of [['activo', [VD.CANAL_EVENTOS, VD.CANAL_BATALLA], VD.CANAL_NUEVOS], ['no', [VD.CANAL_PRESENTATE, VD.CANAL_CYPHER], VD.CANAL_NUEVOS],
      ['nuevo', [VD.CANAL_NUEVOS], VD.CANAL_BATALLA]]) {
      const u = PZ(VD.finalMsg({ aka: 'Nyl', comp }), 2).map((x) => x.url || '');
      ok('el último mensaje de «' + VD.COMP[comp][1] + '» lleva a lo suyo y a la página', van.every((c) => u.some((y) => y.endsWith(c))) && u.includes(VD.PAGINA)
        && !u.some((y) => y.endsWith(no)), u.join(' '));
    }
    const madr = (await import('./worker.js')).enMadrugada(new Date(Date.now()));
    ok('y el ciclo se entera (ciclo-verificar); de madrugada, el mensaje dice cuándo', madr ? /11:22 AM/.test(r.t) && !objeto.includes('/ciclo-verificar')
      : objeto.includes('/ciclo-verificar') && /unos minutos/.test(r.t), r.t);
    ok('el AKA queda reservado y la historia anotada', sql.exec('SELECT quien FROM vdc_aka WHERE aka = ?', 'nyl').toArray()[0]?.quien === U(1)
      && sql.exec('SELECT comp, inv, cc FROM vdc_hist WHERE quien = ?', U(1)).toArray()[0]?.inv === U(3));

    // 7 · otra vez, ya verificado y con otro país: se cambia el país (fuera el viejo) y no se anuncia nada
    r = await tocar(1, 'vdc:m:mx', { publico: true, modal: { aka: 'Nyl' } });
    await tocar(1, 'vdc:c:activo');
    await tocar(1, 'vdc:i:no');
    r = await tocar(1, 'vdc:ok');
    ok('ya verificado y otro país: México puesto, Chile fuera, un solo país', m1.roles.includes(rolPais('mx')) && !m1.roles.includes(rolPais('cl'))
      && m1.roles.filter((x) => VD.PAISES.some((p) => p[3] === x)).length === 1, JSON.stringify(m1.roles));
    ok('y no se repite nada: ni aviso, ni bienvenida, ni invitación; el mensaje lo dice', !posts(VD.HILO_VERIF).length && !posts(VD.CANAL_BIENVENIDA).length
      && !posts(VD.HILO_INVITES).length && /Ya estabas verificado/.test(r.t), r.t);
    ok('sin PUT del Miembro que ya tenía (idempotente)', !DC.some((c) => c.m === 'PUT' && c.u.endsWith('/roles/' + VD.ROL_MIEMBRO)));

    // 8 · se fue y volvió en menos de 60 días: bienvenida sí, invitación no
    m1.roles = [VD.ROL_INVITADO];
    await tocar(1, 'vdc:m:ar', { publico: true, modal: { aka: 'Nyl' } });
    await tocar(1, 'vdc:c:activo');
    await tocar(1, 'vdc:iu', { tipo: 5, values: [U(4)], resolved: { users: { [U(4)]: { id: U(4) } } } });
    r = await tocar(1, 'vdc:ok');
    ok('volvió antes de 60 días: se lo recibe, pero la invitación no cuenta', posts(VD.CANAL_BIENVENIDA).length === 1 && !posts(VD.HILO_INVITES).length, r.t);

    // 9 · lo que tiene que contestar bien
    miembro(5, [VD.ROL_INVITADO]);
    await tocar(5, 'vdc:m:pe', { publico: true, modal: { aka: 'Cinco' } });
    await tocar(5, 'vdc:c:no');
    await tocar(5, 'vdc:i:no');
    estadoRol = 403;
    r = await tocar(5, 'vdc:ok');
    estadoRol = 204;
    ok('sin permiso para los roles: «avísale a un admin», y no se anuncia nada', /avísale a un admin/.test(r.t) && !posts(VD.HILO_VERIF).length
      && !sql.exec('SELECT 1 FROM vdc_hist WHERE quien = ?', U(5)).toArray().length, r.t);
    DRA[U(5)].pending = true;
    r = await tocar(5, 'vdc:ok');
    ok('sin aceptar las reglas de DRA: primero eso', /acepta las reglas/.test(r.t), r.t);
    DRA[U(5)].pending = false;
    dueno = U(5);
    r = await tocar(5, 'vdc:ok');
    ok('al dueño del servidor no se le toca el apodo (Discord no deja), y se verifica igual', DRA[U(5)].roles.includes(VD.ROL_MIEMBRO)
      && !DC.some((c) => c.m === 'PATCH' && c.u.endsWith('/members/' + U(5))), r.t);
    miembro(6, [VD.ROL_INVITADO]);
    await tocar(6, 'vdc:m:pe', { publico: true, modal: { aka: 'Seis' } });
    RELOJ += 11 * 60000;
    r = await tocar(6, 'vdc:c:no');
    ok('pasados 10 minutos, lo escrito se vence', /Pasaron más de 10 minutos/.test(r.t), r.t);
    r = await tocar(6, 'vdc:ok');
    ok('y confirmar tampoco', /Pasaron más de 10 minutos/.test(r.t) && !DRA[U(6)].roles.includes(VD.ROL_MIEMBRO), r.t);

    // 10 · «Saludar»: cualquiera menos el nuevo, hasta 4 en 7 días, uno por persona
    r = await tocar(1, 'vdc:hola:' + U(1), { publico: true });
    ok('el nuevo no se saluda a sí mismo', /a ti mismo/.test(r.t), r.t);
    for (const n of [11, 12, 13, 14]) await tocar(n, 'vdc:hola:' + U(1), { publico: true });
    r = await tocar(11, 'vdc:hola:' + U(1), { publico: true });
    const ult = DC.filter((c) => /\/webhooks\/app\/tok$/.test(c.u)).pop();
    ok('saludar dos veces: «ya lo saludaste»', r.json?.type === 6 && ult && /Ya lo saludaste/.test(TX(ult.b)));
    r = await tocar(15, 'vdc:hola:' + U(1), { publico: true });
    const tope = DC.filter((c) => /\/webhooks\/app\/tok$/.test(c.u)).pop();
    ok('el quinto: ya lo saludaron 4', tope && /Ya lo saludaron 4/.test(TX(tope.b)) && !posts(VD.CANAL_BIENVENIDA).length);
    await tocar(16, 'vdc:hola:' + U(5), { publico: true });
    const sd = posts(VD.CANAL_BIENVENIDA)[0];
    ok('el saludo: «@a le da la bienvenida a @b» y el botón otra vez, suena sólo el nuevo', sd && TX(sd.b).includes('<@' + U(16) + '> le da la bienvenida a <@' + U(5) + '>')
      && PZ(sd.b, 2).some((x) => x.custom_id === 'vdc:hola:' + U(5)) && JSON.stringify(sd.b.allowed_mentions) === JSON.stringify({ users: [U(5)] }));

    // 11 · la ruta del panel, con la clave del ciclo
    const ruta = async (cuerpo, clave = true) => {
      DC.length = 0;
      const rr = await worker.fetch(new Request('https://x/verificar-dc', { method: 'POST', body: JSON.stringify(cuerpo),
        headers: clave ? { 'x-lg-ciclo': await claveCiclo('x') } : {} }), env, ctx);
      let j = null;
      try { j = JSON.parse(await rr.text()); } catch (e) { j = null; }
      return { status: rr.status, j: j || {} };
    };
    const IMG = 'https://pub-70d5821d06a8432c9cffd0c102195000.r2.dev/paneles/verificate-abc.png';
    let q = await ruta({ accion: 'panel', canal: '1506094409438199988' }, false);
    ok('sin la clave del ciclo: 403 y sin tocar Discord', q.status === 403 && !DC.length);
    q = await ruta({ accion: 'panel', canal: '1506094409438199988', img: IMG });
    const pub = DC.find((c) => c.m === 'POST');
    ok('con la clave: publica UNO, con la portada del dragón y el menú', q.j.ok && q.j.nuevo && pub && /\/dragon\/p_verificate-/.test(PZ(pub.b, 12)[0]?.items[0].media.url)
      && PZ(pub.b, 3)[0]?.options.length === 21, JSON.stringify(q.j));
    q = await ruta({ accion: 'panel', canal: '1506094409438199988', msg: '1506094409438199989', img: IMG });
    ok('con el mensaje que ya está: lo EDITA', q.j.editado && DC.some((c) => c.m === 'PATCH') && !DC.some((c) => c.m === 'POST'));
    q = await ruta({ accion: 'panel', canal: '1506094409438199988', msg: '404404404404404404' });
    ok('si ese mensaje ya no existe: publica otro', q.j.nuevo);
    q = await ruta({ accion: 'panel', canal: '99999999999999999' });
    ok('un canal de otro servidor: no', q.status === 400 && q.j.error === 'canal');
    q = await ruta({ accion: 'panel', canal: '1506094409438199988', img: 'https://otro.com/x.png' });
    ok('una imagen que no es de R2: no', q.status === 400 && q.j.error === 'img');
    q = await ruta({ accion: 'sembrar', akas: [['🐉 | Otro', U(30)], ['nyl', U(31)]] });
    ok('sembrar: entra el nuevo y no pisa uno tomado', q.j.ok && q.j.nuevos === 1
      && sql.exec('SELECT quien FROM vdc_aka WHERE aka = ?', 'nyl').toArray()[0]?.quien === U(1), JSON.stringify(q.j));

    // 12 · «olvidarme» se lleva todo lo suyo
    VD.olvidar(o, U(1));
    ok('«olvidarme» borra su AKA, su historia, sus invitaciones y sus saludos', !['vdc_aka', 'vdc_hist', 'vdc_borr'].some((t) =>
      sql.exec(`SELECT 1 FROM ${t} WHERE quien = ?`, U(1)).toArray().length) && !sql.exec('SELECT 1 FROM vdc_hola WHERE a = ?', U(1)).toArray().length
      && !sql.exec('SELECT 1 FROM vdc_inv WHERE quien = ? OR inv = ?', U(1), U(1)).toArray().length);

    globalThis.fetch = antesF;
    env.AVISOS = antesA;
    delete env.DISCORD_TOKEN;
  }
}

// 🧱 LA FORMA DE CADA RESPUESTA (20/11/2026, el rediseño de los comandos). Sobre TODO lo que contestó o editó el Worker en
// este archivo: que entre en los topes de Discord (40 componentes, 4.000 letras, ids de 100, 5 por fila, 25 opciones), que
// con el flag V2 no vaya `content` ni `embeds`, que las filas de botones vayan AFUERA del recuadro y que haya un solo
// azul. Las dos excepciones son decisiones: la fila de cartas de `/card` y del versus (la que miras gris, las otras
// azules, 17/09) y el `/setup`, que quedó como estaba (sus filas van adentro). 🐉 Y /help y /hoy en el estilo del dragón
// (27/12/2026): el menú va adentro, porque la cola del dragón cierra el recuadro; lo del azul vale igual
{
  // 🎫 EL PASE EN #pase-rapero (28/11/2026, bot/pase_dc.js): «Mi Pase», «Mis Tareas» y «El track» por el Worker de verdad.
  // «Un momento» enseguida (el objeto puede estar dormido) y el Pase de QUIEN TOCA después, editando ese mensaje; desde uno
  // de estos, cambia el mismo; sin ser miembro, a verificarse. Lo que contestan entra a la auditoría de la forma de abajo
  console.log('\n=== El Pase en Discord: los tres botones del cartel');
  const antesA = env.AVISOS;
  const pedidos = [];
  const PREM = Array.from({ length: 50 }, (_, k) => [k + 1, 150, k === 9 ? 'titulo' : '', k === 9 ? 'De la casa' : '']);
  const paseDe = (q) => (q === '700951' ? { listo: true, miembro: false } : { listo: true, miembro: true, niveles: 50, nivel: 3, xp: 1100,
    desde: 900, hasta: 1400, premios: PREM, fila_premium: PREM, premium: null, boost: 20,
    hoy: { fin: RELOJ + 3600000, tareas: [{ id: 'entrar', t: 'Entra hoy', d: '', lleva: 1, meta: 1, hecha: true, xp: 150 }] },
    semana: null, temporada: [] });
  env.AVISOS = { idFromName: () => 'liga', get: () => ({ fetch: async (url, opc) => {
    const ruta = new URL(String(url)).pathname;
    if (ruta === '/pase') { const d = JSON.parse(opc.body); pedidos.push(d.quien); return new Response(JSON.stringify(paseDe(d.quien))); }
    return new Response('{"ok":true}');
  } }) };
  const tocar = async (cid, uid, efimero) => {
    SEGUIMIENTOS = [];
    const r = await pedir({ type: 3, guild_id: G.DRA, channel_id: '1504106780819722391', application_id: 'app', token: 'tok',
      data: { custom_id: cid }, member: { user: { id: uid } }, message: { flags: efimero ? (64 | 32768) : 0, components: [] } });
    await esperarSeguimientos();
    const s = SEGUIMIENTOS.filter((x) => /\/messages\/@original$/.test(x.url)).pop();
    return Object.assign(r, { t: s ? TX(s.cuerpo) : '', editado: s ? s.cuerpo : null });
  };
  let r = await tocar('pse:pase', '700950', false);
  ok('«Mi Pase» desde el cartel: «un momento» ya, sólo para quien toca', r.json?.type === 4 && (r.json?.data?.flags & 64) === 64
     && /Un momento/.test(TX(r.json?.data)), JSON.stringify(r.json).slice(0, 160));
  ok('y después su Pase: el nivel, la XP al siguiente y lo que viene', pedidos.pop() === '700950' && /Nivel 3 de 50/.test(r.t)
     && /200 \/ 500 XP/.test(r.t) && /Nivel 4/.test(r.t), r.t.slice(0, 300));
  r = await tocar('pse:track', '700950', true);
  ok('«El track» desde ese mensaje: cambia el mismo (tipo 6 y la edición)', r.json?.type === 6 && /estás acá/.test(r.t), r.t.slice(0, 200));
  r = await tocar('pse:tareas', '700950', true);
  ok('«Mis Tareas»: sin semanales, lo dice', /Entra hoy/.test(r.t) && /arrancan el lunes/.test(r.t), r.t.slice(0, 200));
  r = await tocar('pse:pase', '700951', false);
  ok('sin ser Miembro de DRA: a #verificate-aqui', /Miembros de DRA/.test(r.t) && /<#1506094409438199988>/.test(r.t), r.t.slice(0, 200));
  r = await tocar('pse:nada', '700952', false);
  ok('un botón del Pase que no existe: un aviso, sin preguntarle al objeto', r.json?.type === 4 && /ya no anda/.test(TX(r.json?.data))
     && !pedidos.includes('700952'), TX(r.json?.data));
  // 🛑 el freno de clics: el mismo de los demás botones
  let frenado = false;
  for (let k = 0; k < 12 && !frenado; k++) {
    const rr = await pedir({ type: 3, guild_id: G.DRA, channel_id: '1', application_id: 'app', token: 'tok', data: { custom_id: 'pse:pase' },
      member: { user: { id: '700953' } }, message: { flags: 0 } }, { seguido: true });
    frenado = /Para un poco/.test(TX(rr.json?.data));
  }
  await esperarSeguimientos();
  ok('tocarlo muchas veces seguidas: el freno de clics', frenado);
  env.AVISOS = antesA;
}

console.log('\n🧱 LA FORMA DE CADA RESPUESTA\n');
{
  const v2 = AUDITADOS.filter((a) => (Number(a.msg.flags) & 32768));
  const libres = /^(card|Carta|versus|c:|s:|l:|v:)/;
  const malos = [];
  for (const a of v2) {
    const setup = JSON.stringify(a.msg).includes('"su:');
    const m = MEDIR(a.msg, { azules: libres.test(a.de) || setup ? Infinity : 1 });
    const p = m.problemas.filter((x) => !((setup || /\/dragon\/c_\w+-/.test(JSON.stringify(a.msg))) && /adentro del recuadro/.test(x)));
    if (p.length) malos.push(a.de + ': ' + p.join(', '));
  }
  ok(`las ${v2.length} respuestas en V2 entran en los topes de Discord, sin content, con las filas afuera y un solo azul`,
     v2.length > 150 && !malos.length, malos.slice(0, 6).join(' | '));
  // los que quedan sin V2 son los de antes a propósito: la edición de un mensaje que nació sin el flag (el versus viejo, la
  // pregunta de una llave del ciclo) y la del modal de apostar, que edita su «pensando»
  const nuevos = AUDITADOS.filter((a) => a.tipo === 4);
  const sinV2 = nuevos.filter((a) => !(Number(a.msg.flags) & 32768));
  ok(`y los ${nuevos.length} mensajes nuevos (tipo 4) van en V2, todos`, nuevos.length > 100 && !sinV2.length,
     sinV2.slice(0, 5).map((a) => a.de + ' ' + JSON.stringify(a.msg).slice(0, 80)).join(' | '));
  const errores = nuevos.filter((a) => (Number(a.msg.flags) & 64) && a.msg.components.length && a.msg.components[0].type === 17
    && !a.msg.components[0].accent_color && !PZ({ components: [a.msg.components[0]] }, 12).length);
  ok('y los avisos (errores, el freno) son un recuadro chico, efímero, sin color ni franja', errores.length > 40, String(errores.length));
}

console.log('\nLA LLAVE EN VIVO CON #VEREDICTOS: LO QUE SE JUGÓ Y LOS JUECES NO ANOTARON SE QUEDA\n');

// ⚖️ `conVeredictos()` (paginas/datos.js, 20/11/2026). Tiraba toda batalla de la llave que quedaba sin pareja en una ronda
// ya pasada, y #556 «la palera del edi» (FFA, 01/11) se dibujaba sin el octavo de seis, que se jugó y #votaciones no
// anotó. Ahora es la regla del ciclo (`llaves_a_entrada._cobertura()`): se va si nadie de esa batalla aparece esa noche,
// o si es un 1 contra 1 y aparece uno solo (no se presentó); si no, se queda. La función, sacada del archivo como está
{
  const { readFileSync } = await import('node:fs');
  const vm = await import('node:vm');
  const src = readFileSync(new URL('paginas/datos.js', import.meta.url), 'utf8');
  const i = src.indexOf('function conVeredictos(L, lvs) {');
  const j = src.indexOf('\n/* ── de app.js: los perfiles', i);
  const ctx = {
    LlaveVivo: { norm: (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, ''), enlazar: () => {} },
    quienVivo: () => () => [],
  };
  vm.createContext(ctx);
  vm.runInContext(src.slice(i, j) + '\nthis.conVeredictos = conVeredictos;', ctx);
  const L = { sv: 'FFA', pub: 1000, ed: 2000, rondas: [
    { r: 'Octavos', b: [[['praiseriza', 'Millonari-O', 'Calíz', 'snow'], 'snow', '', []],
      [['lrs', 'lisen', 'makmah', 'Monet', 'Kravitz', 'geoka'], '', '', []],
      [['Lizen', 'BLITZ', 'mr still ballin'], '', '', []], [['okam', 'nc'], '', '', []],
      [['nadie1', 'nadie2'], '', '', []], [['solo', 'izaya'], '', '', []]] },
    { r: 'Cuartos', b: [[['makmah', 'snow'], '', '', []]] }] };
  const V = [{ sv: 'FFA', pub: 1500, batallas: [
    ['OCTAVOS', ['PRAISERIZA', 'MILLONARIO', 'CALIZ', 'SNOW'], 'SNOW'], ['OCTAVOS', ['LIZEN', 'BLITZ', 'MR STILL BALLIN'], 'BLITZ'],
    ['OCTAVOS', ['okam', 'nc'], 'nc'], ['CUARTOS', ['makmah', 'SNOW'], 'makmah'], ['CUARTOS', ['BLITZ', 'nc'], 'BLITZ'],
    ['CUARTOS', ['geoka', 'solo'], 'geoka'], ['SEMIFINALES', ['makmah', 'geoka'], 'makmah']] }];
  const puso = ctx.conVeredictos(L, V);
  const oct = L.rondas.filter((R) => R.r === 'Octavos')[0].b.map((b) => b[0].join(' 🆚 '));
  ok('#556: el octavo de seis que se jugó y #votaciones no anotó se queda en la llave',
     puso && oct.some((x) => x.includes('Kravitz')), JSON.stringify(oct));
  ok('… y se van el octavo en el que no aparece nadie esa noche y el 1 contra 1 con uno solo (no se presentó)',
     !oct.some((x) => x.includes('nadie1')) && !oct.some((x) => x.includes('izaya')), JSON.stringify(oct));
}

console.log(mal ? `\n${mal} fallo(s)\n` : '\nTodo bien: la firma es lo único que hay que probar contra Discord.\n');
process.exit(mal ? 1 : 0);
