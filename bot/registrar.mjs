/**
 * Registra los comandos en Discord. Se corre A MANO, y sólo cuando cambian.
 *
 *   node bot/registrar.mjs                 -> al servidor de prueba (INSTANTÁNEO)
 *   node bot/registrar.mjs --sv=DRA        -> a ESE servidor de la tabla (INSTANTÁNEO)
 *   node bot/registrar.mjs --global        -> a todos (tarda hasta 1 hora)
 *   node bot/registrar.mjs --borrar        -> deja la lista vacía
 *   node bot/registrar.mjs --invitar       -> los links para meterlo, no toca nada
 *
 * ⚠️ METERLO EN UN SERVIDOR SON **DOS** COSAS, Y LA SEGUNDA NO AVISA. El link
 *    de invitación lo mete; los comandos se registran aparte. Con comandos
 *    por servidor, entrar a uno nuevo y no volver a correr esto deja al bot
 *    adentro y mudo: aparece en la lista de miembros y `/card` no existe.
 *    Por eso `--invitar` imprime el paso dos al lado de cada link, y por eso
 *    `--global` es el que no se puede olvidar: se corre una vez y cubre a los
 *    nueve, incluidos los que todavía no entraron.
 *
 * ⚠️ ES EL ÚNICO LUGAR DONDE APARECE EL TOKEN, y el Worker no lo usa nunca.
 *    Con interacciones por HTTP, el bot no necesita el token en marcha: cada
 *    petición viene firmada y se contesta en la misma respuesta.
 *
 * ⚠️ EL TOKEN NO SE ESCRIBE ACÁ NI SE PEGA EN UN CHAT. Va en `.env`, en la
 *    raíz del proyecto, que ya está en .gitignore:
 *
 *        DISCORD_APP_ID=...
 *        DISCORD_TOKEN=...
 *        DISCORD_GUILD_PRUEBA=...
 *
 *    Si alguna vez entra al historial de git, no alcanza con borrarlo en el
 *    commit siguiente: hay que REGENERARLO en el portal de Discord.
 */
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SERVIDORES } from './worker.js';
import * as AP from './apodo.js';

const RAIZ = dirname(dirname(fileURLToPath(import.meta.url)));

// .env sin dependencias: son tres líneas de `CLAVE=valor`.
function entorno() {
  const env = { ...process.env };
  const f = join(RAIZ, '.env');
  if (existsSync(f)) {
    for (const linea of readFileSync(f, 'utf8').split(/\r?\n/)) {
      const m = linea.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)\s*$/i);
      if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  }
  return env;
}

// ── Dónde se puede usar cada comando ──────────────────────────────────────
// Dlx, 19/09/2026: «¿cómo puedo usar la app en DMs? veo que hay una opción
// para activar el bot en DMs también».
//
//   integration_types  0 = instalada en un SERVIDOR · 1 = en tu CUENTA
//   contexts           0 = en un servidor · 1 = en el DM con el bot
//                      2 = en cualquier otro DM o grupo
//
// ⚠️ ESTO SÓLO VALE CON `--global`. Un comando registrado por servidor no
// puede llevar `integration_types` ni `contexts` —Discord devuelve 400—, y
// tiene sentido: un comando que vive en un servidor no puede existir en un DM.
// Por eso se sacan solos más abajo cuando el registro es por servidor.
//
// ⚠️ Y HACE FALTA ADEMÁS PRENDER LA INSTALACIÓN EN CUENTA A NIVEL APP, que es
// otra llamada (`PATCH /applications/@me`). Sin eso los comandos se registran
// bien y el botón «Add to My Apps» no aparece: se registra algo que nadie
// puede instalar. Lo hace `--global` solo.
const EN_TODOS_LADOS = { integration_types: [0, 1], contexts: [0, 1, 2] };
// ⚠️ `/apodo` NO va en DM y no es un olvido: cambia tu apodo EN UN SERVIDOR,
// y en un DM no hay servidor del que hablar. Declarándolo sólo en `contexts:
// [0]`, Discord ni lo ofrece ahí, que es mejor que ofrecerlo y contestar que
// no se puede.
const SOLO_EN_SERVIDOR = { integration_types: [0, 1], contexts: [0] };

// ── Los comandos ──────────────────────────────────────────────────────────
// type 1 = slash · type 2 = click derecho en una PERSONA · type 3 = en un MENSAJE
//
// ⚠️ LOS TRES ENTRAN POR EL MISMO ENDPOINT. El click derecho no es una
// integración aparte: es el mismo PUT y el mismo handler, con otro `type`.
// Por eso reemplazan al prefijo sin costar arquitectura — ver CLAUDE.bot.md.
const COMANDOS = [
  {
    name: 'ping',
    type: 1,
    description: '¿está vivo el bot?',
    ...EN_TODOS_LADOS,
  },
  {
    // 🔑 Dlx, 25/09/2026: «correcto». Mira en vivo lo que pide el portón y
    // dice qué falta. No da el rol: eso sigue siendo del ciclo.
    name: 'verificar',
    type: 1,
    description: 'qué te falta para tener tu tarjeta, mirado en Discord ahora mismo',
    ...EN_TODOS_LADOS,
  },
  {
    // 🔑 Dlx, 25/09/2026: «no debería usar el bot para enviarte DMs, sino
    // activar la notificación al celular o dispositivo». Lleva a la campana.
    name: 'notify',
    type: 1,
    description: 'activa los avisos de eventos en tu celular o compu',
    ...EN_TODOS_LADOS,
  },
  // 🛍️🐉 la Tienda y los drops en Discord (Discord, tanda 1, 17/11/2026): todo lo de cada uno, sólo para él
  { name: 'drops', type: 1, description: 'tus Dragón Drops: el Drop y el Star se abren acá', ...EN_TODOS_LADOS },
  { name: 'billetera', type: 1, description: 'tus Puntos de Tienda', ...EN_TODOS_LADOS },
  { name: 'inventario', type: 1, description: 'lo tuyo de la Tienda y lo que tienes puesto', ...EN_TODOS_LADOS },
  {
    name: 'equipar',
    type: 1,
    description: 'ponerte algo de la Tienda',
    options: [{
      name: 'que', type: 3, description: 'dónde va', required: true,
      choices: [
        { name: 'Aro', value: 'aro' }, { name: 'Decoración', value: 'deco' }, { name: 'Nombre', value: 'nom' },
        // 🃏 un efecto va en SU carta (28/11/2026): una opción por carta
        { name: 'Efecto · tu Temporada', value: 'carta' }, { name: 'Efecto · tu Competitiva', value: 'carta-comp' },
        { name: 'Efecto · tu Servidor', value: 'carta-sv' }, { name: 'Efecto · tu País', value: 'carta-pais' }, { name: 'Perfil', value: 'perfil' },
        { name: 'Fondo · tu perfil', value: 'fp' }, { name: 'Fondo · VS del Inicio', value: 'fv' },
        { name: 'Fondo · escenario de tu carta', value: 'fe' }, { name: 'Fondo · VS de Discord', value: 'fd' },
        { name: 'Fondo · tu ficha', value: 'ff' }, { name: 'Fondo · tu fila del ranking', value: 'fr' },
      ],
    }],
    ...EN_TODOS_LADOS,
  },
  { name: 'vincular', type: 1, description: 'tu cuenta de Discord con tu perfil de la Liga', ...EN_TODOS_LADOS },
  {
    // 🧭 el link al panel del socio (y a Dlx, también el Dashboard de la página): ver `dashboard` en worker.js
    name: 'dashboard',
    type: 1,
    description: 'el panel de tu servidor en la Liga (socios)',
    ...EN_TODOS_LADOS,
  },
  {
    // 🐉 27/12/2026: los eventos que vienen, con la hora de cada uno
    name: 'hoy',
    type: 1,
    description: 'los eventos que vienen y a qué hora, en la tuya',
    ...EN_TODOS_LADOS,
  },
  {
    // 📊 27/12/2026: los 10 primeros y tu lugar. Los valores son los de `TABLAS` (bot/comandos_dragon_datos.js)
    name: 'ranking',
    type: 1,
    description: 'los 10 primeros de la Liga y en qué puesto vas',
    ...EN_TODOS_LADOS,
    options: [
      {
        name: 'tabla',
        type: 3,
        description: 'cuál quieres ver (si no eliges, la Temporada)',
        required: false,
        choices: [
          { name: 'Temporada', value: 't' },
          { name: 'Competitivo', value: 'c' },
          { name: 'ELO', value: 'e' },
        ],
      },
    ],
  },
  {
    name: 'website',
    type: 1,
    description: 'el link a la página de la Liga Global',
    ...EN_TODOS_LADOS,
  },
  {
    // 🔑 Dlx, 27/09/2026: «podríamos hacer un comando para delete-my-data».
    // Es lo que promete la política de privacidad. Pregunta antes de borrar.
    // ⚠️ EL NOMBRE BASE ES EL QUE LLEGA AL WORKER (`data.name`) aunque el
    // cliente lo muestre traducido: `borrar-mis-datos` en `COMANDOS`.
    name: 'borrar-mis-datos',
    name_localizations: { 'en-US': 'delete-my-data', 'en-GB': 'delete-my-data' },
    type: 1,
    description: 'borra tu perfil, tus tarjetas y tu foto de la Liga',
    description_localizations: {
      'en-US': 'delete your league profile, cards and photo',
      'en-GB': 'delete your league profile, cards and photo',
    },
    ...EN_TODOS_LADOS,
  },
  {
    name: 'help',
    type: 1,
    description: 'qué hace el bot y cómo se usa cada comando',
    ...EN_TODOS_LADOS,
    // ⚠️ `choices` Y NO TEXTO LIBRE. Con una lista cerrada Discord la
    // autocompleta y el valor no puede venir mal escrito, así que el handler
    // no tiene que adivinar qué quiso decir «/help cart».
    options: [
      {
        name: 'comando',
        type: 3,
        description: 'de cuál quieres el detalle',
        required: false,
        choices: [
          { name: '/card', value: 'card' },
          { name: '/hoy', value: 'hoy' },
          { name: '/ranking', value: 'ranking' },
          { name: '/verificar', value: 'verificar' },
          { name: '/notify', value: 'notify' },
          { name: '/website', value: 'website' },
          { name: '/drops', value: 'drops' },
          { name: '/billetera', value: 'billetera' },
          { name: '/inventario', value: 'inventario' },
          { name: '/equipar', value: 'equipar' },
          { name: '/vincular', value: 'vincular' },
          { name: '/versus', value: 'versus' },
          { name: '/foto', value: 'foto' },
          { name: '/apodo', value: 'apodo' },
          { name: '/settings', value: 'settings' },
          { name: '/antiraid', value: 'antiraid' },
          { name: '/afiche', value: 'afiche' },
          { name: '/llave', value: 'llave' },
          { name: '/agendar', value: 'agendar' },
          // 👥 /crew no estaba (encontrado al capturar, 20/11/2026), ni /setup ni /borrar-mis-datos: los tres tienen página
          { name: '/crew', value: 'crew' },
          { name: '/setup', value: 'setup' },
          { name: '/borrar-mis-datos', value: 'borrar-mis-datos' },
          { name: '/ping', value: 'ping' },
        ],
      },
    ],
  },
  {
    name: 'card',
    type: 1,
    description: 'la carta de alguien',
    ...EN_TODOS_LADOS,
    // ⚠️ SE PIDE POR PERSONA, NO POR NOMBRE. Dlx, 19/09/2026: «si puedes
    // eliminar eso de /card por nombre». El `nombre` existía para los que no
    // tenían su Discord ID cargado —eran 37 de 138— y esa era su única razón
    // de ser. Hoy hay 486 IDs en el padrón y 443 en KV, así que el selector
    // los encuentra; lo que queda del `nombre` es una manera de escribir mal
    // el de otro y llevarse una carta ajena o un «no lo tengo».
    //
    // ⚠️ SI VUELVE A HACER FALTA, el handler del Worker todavía lo entiende:
    // se destapa agregando la opción acá. No hay que reescribir nada.
    options: [
      {
        name: 'quien',
        type: 6,
        description: 'elige a la persona (si no pones nada, eres tú)',
        required: false,
      },
    ],
  },
  // 🖼️ /perfil Y /vitrina (20/11/2026, la tanda 2 de los comandos): la imagen sola, como /card. `nombre` además de `quien`
  // para quien no tiene su Discord ID cargado (el Worker lo entiende igual que en /card). Ver `imgComando()` en worker.js
  {
    name: 'perfil',
    type: 1,
    description: 'tu perfil de la Liga en una imagen: récord, forma y tu mejor noche',
    ...EN_TODOS_LADOS,
    options: [
      { name: 'quien', type: 6, description: 'elige a la persona (si no pones nada, eres tú)', required: false },
      { name: 'nombre', type: 3, description: 'o escribe su nombre en la Liga', required: false, max_length: 40 },
    ],
  },
  {
    name: 'vitrina',
    type: 1,
    description: 'tus trofeos e insignias en una imagen',
    ...EN_TODOS_LADOS,
    options: [
      { name: 'quien', type: 6, description: 'elige a la persona (si no pones nada, eres tú)', required: false },
      { name: 'nombre', type: 3, description: 'o escribe su nombre en la Liga', required: false, max_length: 40 },
    ],
  },
  {
    // 🖱️ LA CARTA CON CLICK DERECHO (Dlx, 08/10/2026: «dale sí», a cambio de «@ULAYA card»): click derecho en una
    // persona → Apps → Carta. No se escribe nada y es instantáneo: es la alternativa al prefijo que CLAUDE.bot.md
    // ya recomendaba. El Worker la atiende como `/card quien:<esa persona>` (`COMANDOS.Carta`)
    name: 'Carta',
    type: 2,
    ...EN_TODOS_LADOS,
  },
  {
    // 👥 LAS CREWS (Dlx, 19/10/2026: «crear crews e invitar gente… en la página principalmente, pero también en el
    // bot»). Armarla y manejarla, en la página; acá lo rápido. La invitación sale EN EL CANAL con botones que sólo el
    // invitado toca: el bot no manda DMs. Sólo en servidores: en un DM no hay canal donde invitar
    name: 'crew',
    type: 1,
    description: 'tu crew: verla, invitar a alguien, pedir entrar a una o salir',
    ...SOLO_EN_SERVIDOR,
    options: [
      { name: 'ver', type: 1, description: 'tu crew, o la de alguien',
        options: [{ name: 'quien', type: 6, description: 'de quién (si no, la tuya)', required: false }] },
      { name: 'invitar', type: 1, description: 'invita a alguien a tu crew (Líder, Colíder o Veterano)',
        options: [{ name: 'quien', type: 6, description: 'a quién', required: true }] },
      { name: 'unirme', type: 1, description: 'pide entrar a una crew',
        options: [{ name: 'nombre', type: 3, description: 'el nombre de la crew', required: true, max_length: 40 }] },
      { name: 'link', type: 1, description: 'un link para entrar directo a tu crew (Líder, Colíder o Veterano)',
        options: [{ name: 'para', type: 4, description: 'para cuántos sirve (si no, 1)', required: false,
          choices: [{ name: '1 persona', value: 1 }, { name: '5 personas', value: 5 }, { name: '10 personas', value: 10 },
            { name: 'hasta que se llene', value: 0 }] }] },
      { name: 'salir', type: 1, description: 'sal de tu crew (si eres la única persona, la crew se cierra)' },
    ],
  },
  {
    // 🖱️ click derecho en una persona → Apps → Invitar a mi crew: es `/crew invitar quien:<esa persona>`
    name: 'Invitar a mi crew',
    type: 2,
    ...SOLO_EN_SERVIDOR,
  },
  {
    name: 'versus',
    type: 1,
    description: 'quién gana entre dos, en la categoría que elijas',
    ...EN_TODOS_LADOS,
    // ⚠️ SIN OPCIÓN DE NOMBRE, POR LA MISMA RAZÓN QUE `/card`. Dlx, 19/09:
    // *«si puedes eliminar eso de /card por nombre»* — escribir mal el de otro
    // te trae una carta ajena o un «no lo tengo». El handler del Worker igual
    // entiende `rival_nombre` y `contra_nombre`: se destapan agregándolos acá,
    // sin tocar código.
    options: [
      {
        name: 'rival',
        type: 6,
        description: 'contra quién',
        required: true,
      },
      {
        // ⚠️ `carta` ES UNA SOLA PARA LOS DOS, Y ESO ES EL COMANDO.
        // Dlx, 20/09/2026: *«no se puede competitivo vs temporada, tiene que
        // ser una»*. Es la primera regla del proyecto —«el número de cada
        // carta mide lo que esa carta mide»—: Temporada lleva el OVR de
        // temporada y Competitiva el Score, que ni comparten escala. Con UNA
        // opción para las dos cartas, la combinación mixta no se puede ni
        // escribir.
        name: 'carta',
        type: 3,
        description: 'cuál de las cuatro (por defecto, la de servidor)',
        required: false,
        choices: [
          { name: 'Servidor', value: 'servidor' },
          { name: 'Temporada', value: 'temporada' },
          { name: 'Competitiva', value: 'competitivo' },
          { name: 'País', value: 'pais' },
        ],
      },
      {
        // va último para que el uso corto —`/versus rival:@alguien`— quede a
        // un campo de distancia y no haya que pasar por éste.
        name: 'contra',
        type: 6,
        description: 'quién va del otro lado (si no pones nada, eres tú)',
        required: false,
      },
    ],
  },
  // 🧰 el kit del organizador (Dlx, 12/10/2026): la imagen del último anuncio y de la última llave del servidor. Sólo
  // staff u organizadores: lo mira el Worker (`esStaff()`), porque un rol de «Organizador» no tiene por qué tener un
  // permiso que Discord conozca
  {
    name: 'afiche',
    type: 1,
    description: 'el afiche del último anuncio de este servidor, para compartir (staff y organizadores)',
    ...SOLO_EN_SERVIDOR,
  },
  {
    name: 'llave',
    type: 1,
    description: 'la última llave de este servidor, dibujada como imagen (staff y organizadores)',
    ...SOLO_EN_SERVIDOR,
  },
  // 📅 agendar un evento con tiempo (Dlx, 12/10/2026, «5. D»): entra al calendario de la Liga y, con 12 horas o más
  // de anticipación, suma +10 % a quienes lo juegan. Sólo staff u organizadores (`esStaff()` en el Worker)
  {
    name: 'agendar',
    type: 1,
    description: 'agenda un evento de este servidor en el calendario de la Liga (staff y organizadores)',
    ...SOLO_EN_SERVIDOR,
    options: [
      { name: 'nombre', type: 3, description: 'el nombre del evento', required: true, max_length: 80 },
      { name: 'dia', type: 3, description: 'el día, como dd/mm: 18/10 (para borrar, no hace falta)', required: false, max_length: 10 },
      { name: 'hora', type: 3, description: 'la hora, de 0 a 23: 20:00 (para borrar, no hace falta)', required: false, max_length: 8 },
      {
        name: 'pais', type: 3, description: 'el país de esa hora (para borrar, no hace falta)', required: false,
        choices: [
          { name: 'Argentina', value: 'AR' },
          { name: 'Bolivia', value: 'BO' },
          { name: 'Chile', value: 'CL' },
          { name: 'Colombia', value: 'CO' },
          { name: 'Costa Rica', value: 'CR' },
          { name: 'Cuba', value: 'CU' },
          { name: 'República Dominicana', value: 'DO' },
          { name: 'Ecuador', value: 'EC' },
          { name: 'España', value: 'ES' },
          { name: 'Guatemala', value: 'GT' },
          { name: 'Honduras', value: 'HN' },
          { name: 'México', value: 'MX' },
          { name: 'Nicaragua', value: 'NI' },
          { name: 'Panamá', value: 'PA' },
          { name: 'Perú', value: 'PE' },
          { name: 'Puerto Rico', value: 'PR' },
          { name: 'Paraguay', value: 'PY' },
          { name: 'El Salvador', value: 'SV' },
          { name: 'Uruguay', value: 'UY' },
          { name: 'Venezuela', value: 'VE' },
          { name: 'Estados Unidos (este)', value: 'US' },
        ],
      },
      { name: 'formato', type: 3, description: '1vs1, 2vs2, cypher… (opcional)', required: false, max_length: 30 },
      { name: 'borrar', type: 5, description: 'True borra el evento agendado con ese nombre', required: false },
    ],
  },
  {
    // 🏷️ /apodo reemplaza a /numeral (Dlx, 18/11/2026): seis estilos listos, uno para todos los servidores de la Liga.
    // Las opciones salen de `bot/apodo.js` (ESTILOS), el mismo lugar que usan el Worker y el ciclo
    name: 'apodo',
    type: 1,
    description: 'cómo va tu apodo: con tu #N, tu crew, tu Temporada, tu ELO, tu bandera o solo tu nombre',
    ...SOLO_EN_SERVIDOR,
    // ⚠️ SIN `estilo` CONTESTA CÓMO ESTÁ y te muestra los seis armados con lo tuyo
    options: [
      {
        name: 'estilo',
        type: 4,                       // INTEGER
        description: 'el estilo de tu apodo · sin nada, te muestro los seis con lo tuyo',
        required: false,
        choices: AP.ESTILOS.map(([n, t, ej]) => ({ name: `${n} · ${t} · ${ej}`.slice(0, 100), value: n })),
      },
    ],
  },
  {
    name: 'settings',
    type: 1,
    description: 'ajustes de la Liga en ESTE servidor (admins)',
    ...SOLO_EN_SERVIDOR,
    // ⚠️ `default_member_permissions` NO REEMPLAZA AL CHEQUEO DEL WORKER, lo
    // acompaña. Esto sólo hace que Discord le ESCONDA el comando a quien no
    // tiene el permiso — es comodidad, no seguridad: una interacción se puede
    // mandar igual contra el endpoint. El que decide es `puedeAjustar()`.
    // '268435464' = ADMINISTRATOR (8) | MANAGE_ROLES (1<<28).
    default_member_permissions: '268435464',
  },
  {
    name: 'antiraid',
    type: 1,
    description: 'el anti-raid de este servidor (sólo el dueño del servidor)',
    ...SOLO_EN_SERVIDOR,
    // 🛡️ Dlx, 18/10/2026, después del raid a DDF: «un comando de setup solo
    // para el propietario del servidor». '8' = ADMINISTRATOR sólo lo ESCONDE;
    // el Worker le pregunta a Discord quién es el dueño (`antiraid.esDueno()`).
    default_member_permissions: '8',
  },
  {
    name: 'setup',
    type: 1,
    description: 'deja el bot listo en este servidor y súmalo a la Liga (admins)',
    ...SOLO_EN_SERVIDOR,
    // 🧭 Dlx, 19/11/2026 («tus elecciones», 1A): lo corren los admins del servidor. '32' = MANAGE_GUILD sólo lo
    // ESCONDE (el dueño y Administrador lo ven igual); el que decide, en cada clic, es `puedeSetup()` de bot/setup.js.
    // Todo en bot/setup.js
    default_member_permissions: '32',
  },
  {
    name: 'foto',
    type: 1,
    description: 'usa tu foto de Discord actual como la de tus cartas (una por temporada)',
    // ⚠️ SIN OPCIONES A PROPOSITO. La foto que se guarda es la que tenés
    // puesta AHORA en Discord, y eso ya viene en el payload firmado — pedir
    // un adjunto o una URL sería dejar que alguien suba cualquier imagen a
    // la carta, que es otra cosa y necesita moderación.
    //
    // ⚠️ Y VA TAMBIEN POR MENSAJE DIRECTO. Es una preferencia personal, no
    // algo de un servidor: no lleva SOLO_EN_SERVIDOR.
    //
    // 🔴 Ojo con el rol del pase (`ROL_PASE` en el Worker): sólo se puede
    // leer cuando el comando se corre DENTRO de DRA, porque los roles vienen
    // en `member` y en un DM no hay `member`. Quien tenga el pase y quiera
    // usarlo tiene que correrlo ahí.
  },
  {
    name: 'owner',
    type: 1,
    description: 'la Liga Global por dentro (sólo Dlx)',
    // ⚠️ ESTO ESCONDE EL COMANDO, NO LO PROTEGE. `'8'` = ADMINISTRATOR, así
    // que Discord se lo oculta de la lista a cualquiera que no sea admin —
    // pero en un mensaje directo no se aplica, y el admin de OTRO servidor lo
    // vería igual. El candado de verdad es `esDueno()` en el Worker, que
    // compara contra el ID que Discord firmó. Los dos, a propósito: uno
    // limpia la lista, el otro decide.
    default_member_permissions: '8',
    options: [
      {
        name: 'rangos',
        type: 1,                       // SUB_COMMAND
        description: 'los ocho tramos, y cuántos ven otra letra en el ranking',
      },
      {
        name: 'estado',
        type: 1,
        description: 'el sello del pipeline, cuánta gente y qué hay arriba',
      },
      {
        // 🔴 EL QUE CONTESTA «¿por qué éste no tiene carta?». Lee la MISMA
        // clave de KV que sirve `/card`, así que no puede decir una cosa
        // distinta de la que ve la persona.
        name: 'quien',
        type: 1,
        description: 'qué tiene alguien en KV, y qué le falta',
        options: [
          { name: 'quien', type: 6, description: 'elígelo de la lista', required: false },
          { name: 'nombre', type: 3, description: 'o escribe su nombre de competencia', required: false },
        ],
      },
    ],
  },
  // Próximos, cuando el Worker los conteste:
  // { name: 'perfil', type: 1, description: 'las cuatro cartas de alguien',
  //   options: [{ name: 'quien', type: 3, description: 'el rapero',
  //               required: false, autocomplete: true }] },
  // { name: 'Carta', type: 2 },   // click derecho en la persona
];

const args = process.argv.slice(2);
const global = args.includes('--global');
const borrar = args.includes('--borrar');
const invitar = args.includes('--invitar');
const soloListar = args.includes('--listar');
const pedido = (args.find(a => a.startsWith('--sv=')) || '').slice(5).toUpperCase();

// 🔴 UN FLAG DESCONOCIDO CORTA, Y ANTES NO. Este script REGISTRA comandos
// en Discord por defecto, así que cualquier cosa que no entienda caía en el
// camino de escritura: `--listar`, que no existía, terminaba haciendo un
// `PUT` de los comandos por servidor. Pasó dos veces, y la primera duplicó
// cinco comandos en FFA, un servidor en vivo.
//
// ⚠️ La trampa es que **no fallaba**: imprimía la lista correcta, porque un
// PUT devuelve lo que quedó. El síntoma de haber escrito sin querer era
// exactamente el resultado que se esperaba de una lectura.
//
// Para un script cuyo default es escribir en producción, lo correcto es
// que sólo pase lo que se entiende.
const CONOCIDOS = ['--global', '--borrar', '--invitar', '--listar'];
const raros = args.filter(a => !CONOCIDOS.includes(a) && !a.startsWith('--sv='));
if (raros.length) {
  console.error(`No conozco: ${raros.join(' ')}`);
  console.error(`   Los que hay: ${CONOCIDOS.join(' ')} --sv=<CODIGO>`);
  console.error('   No toqué nada. Este script registra comandos de verdad,');
  console.error('   así que con un flag que no entiendo no hace nada.');
  process.exit(1);
}

const env = entorno();
const APP = env.DISCORD_APP_ID;
const TOKEN = env.DISCORD_TOKEN;

// ⚠️ EL SERVIDOR SALE DE LA TABLA DEL WORKER, NO DE OTRA LISTA. Los nueve
// guild ID ya viven en `SERVIDORES`, que es lo que el bot usa en marcha para
// saber desde dónde lo llamaron. Copiarlos acá sería el error que este
// proyecto ya se comió tres veces: la decisión en un lado y el código
// leyéndola de otro. Si mañana entra un servidor, se agrega ahí y esto lo ve.
const DE_TABLA = pedido ? SERVIDORES.find(s => s.sv === pedido) : null;
if (pedido && !DE_TABLA) {
  console.error(`No conozco el servidor "${pedido}".`);
  console.error('   Los de la tabla: ' + SERVIDORES.map(s => s.sv).join(', '));
  process.exit(1);
}
if (DE_TABLA && !DE_TABLA.guild) {
  console.error(`${pedido} está en la tabla pero sin guild ID.`);
  process.exit(1);
}
const GUILD = DE_TABLA ? DE_TABLA.guild : env.DISCORD_GUILD_PRUEBA;

// ── `--invitar`: los links, y qué falta después de cada uno ───────────────
// No toca nada. Mete el bot con `permissions=0`: no pide un solo permiso, que
// es justo el argumento para que un servidor aliado lo acepte.
//
// ⚠️ VAN LOS DOS SCOPES. Con `applications.commands` solo, los comandos
// entran pero el bot NO se hace miembro del servidor — así que no aparece en
// la lista, `/guilds/{id}/members/search` da 403 y no se le pueden buscar los
// Discord ID a esa gente. El `bot` es el que lo hace entrar de verdad.
if (invitar) {
  const SCOPE = 'bot+applications.commands';
  const base = `https://discord.com/oauth2/authorize?client_id=${APP}&permissions=0&scope=${SCOPE}`;
  let dentro = null;
  if (TOKEN) {
    const r = await fetch('https://discord.com/api/v10/users/@me/guilds',
                          { headers: { Authorization: `Bot ${TOKEN}` } });
    if (r.ok) dentro = new Set((await r.json()).map(g => g.id));
  }
  console.log('\nLINK GENÉRICO (elegís el servidor en el momento):');
  console.log('   ' + base + '\n');
  // ⚠️ INSTALARLA EN TU CUENTA ES OTRO LINK, no una opción del de arriba.
  // `integration_type=1` y SIN el scope `bot`: no entra a ningún servidor, se
  // engancha a tu usuario y los comandos te siguen a DMs y a cualquier lado.
  console.log('EN TU CUENTA, para usarla en DMs y donde sea (no entra a ningún servidor):');
  console.log(`   https://discord.com/oauth2/authorize?client_id=${APP}` +
              '&integration_type=1&scope=applications.commands\n');
  console.log('UNO POR SERVIDOR (ya viene elegido):\n');
  for (const s of SERVIDORES) {
    if (!s.guild) continue;
    const esta = dentro ? (dentro.has(s.guild) ? 'ADENTRO' : 'falta  ') : '   ?   ';
    console.log(`  ${esta}  ${s.sv.padEnd(5)} ${s.nombre}`);
    console.log(`           ${base}&guild_id=${s.guild}&disable_guild_select=true`);
  }
  // ⚠️ ESTE AVISO DECÍA QUE HABÍA QUE REGISTRAR LOS COMANDOS DESPUÉS DE
  // INVITAR, y desde el 19/09/2026 ya no: están registrados **global**, así
  // que en un servidor nuevo existen solos. Dejarlo habría mandado a correr un
  // `--sv=` que hoy CREA DUPLICADOS —un comando por servidor y otro global se
  // dibujan los dos, y Dlx ya vio dos `/card` en la lista—.
  console.log('\n✅ NO HAY PASO DOS: los comandos están registrados GLOBAL, así');
  console.log('   que en cuanto el bot entre, `/card` funciona ahí solo.');
  console.log('\n⚠️ PERO SÍ HAY QUE VOLVER A MEDIR QUIÉN ESTÁ ADENTRO. El Worker');
  console.log('   no se lo pregunta a Discord en vivo —serían 10 ms por botón—:');
  console.log('   lee `meta.bot_en` y `p:<n>.svs`, que se miden desde acá.');
  console.log('   Hasta que corras esto, la carta de ese servidor sigue');
  console.log('   bloqueada con «el bot todavía no está ahí»:\n');
  console.log('      python herramientas/servidores_de.py --json');
  console.log('      python bot/subir_datos.py\n');
  process.exit(0);
}

const faltan = [];
if (!APP) faltan.push('DISCORD_APP_ID');
if (!TOKEN) faltan.push('DISCORD_TOKEN');
if (!global && !GUILD) faltan.push('DISCORD_GUILD_PRUEBA (o corré con --global o --sv=)');
if (faltan.length) {
  console.error('Falta en .env:\n  ' + faltan.join('\n  '));
  console.error('\nEl .env va en la raíz del proyecto y ya está ignorado por git.');
  process.exit(1);
}

// ── Instalación en cuenta: el paso que no avisa ───────────────────────────
// ⚠️ REGISTRAR LOS COMANDOS CON `integration_types:[0,1]` NO ALCANZA. Eso dice
// «este comando se puede usar instalado en una cuenta», pero la APP tiene que
// declarar aparte que acepta ese tipo de instalación. Sin esto el PUT sale
// 200, los comandos quedan bien, y el link de «Add to My Apps» simplemente no
// existe: se registró algo que nadie puede instalar, y no hay ningún error
// que lo diga.
if (global && !borrar) {
  const r = await fetch('https://discord.com/api/v10/applications/@me', {
    method: 'PATCH',
    headers: { 'Authorization': `Bot ${TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      integration_types_config: {
        0: { oauth2_install_params: { scopes: ['bot', 'applications.commands'],
                                      permissions: '0' } },
        // 🔴 `permissions: '0'` VA SÍ O SÍ, TAMBIÉN ACÁ. Omitiéndolo, Discord
        // guarda el STRING `"None"` en su lugar, y el cliente de celular
        // revienta al abrir la pantalla de autorizar: hace `BigInt("None")` y
        // tira «can't convert string to bigint». La app se cierra entera.
        // Una instalación en cuenta no pide permisos de servidor —por eso uno
        // no piensa en mandarlo— pero el campo tiene que existir igual.
        1: { oauth2_install_params: { scopes: ['applications.commands'],
                                      permissions: '0' } },
      },
    }),
  });
  if (r.ok) {
    console.log('✅ la app acepta instalación en SERVIDOR y en CUENTA (DMs)');
  } else {
    console.error(`⚠️ no pude prender la instalación en cuenta: ${r.status}`);
    console.error('   ' + (await r.text()).slice(0, 200));
    console.error('   Los comandos se registran igual, pero el botón «Add to My');
    console.error('   Apps» no va a aparecer hasta que esto funcione.');
  }
}

const url = global
  ? `https://discord.com/api/v10/applications/${APP}/commands`
  : `https://discord.com/api/v10/applications/${APP}/guilds/${GUILD}/commands`;

// ⚠️ UN COMANDO POR SERVIDOR NO PUEDE LLEVAR `integration_types` NI
// `contexts`: Discord contesta 400. Se sacan acá en vez de tener dos listas de
// comandos, que es la forma exacta en que este proyecto ya perdió decisiones
// —la decisión en un lado y el código leyéndola de otro—.
const paraGuild = (c) => {
  const { integration_types, contexts, ...resto } = c;
  return resto;
};
// 🔴 `--listar` SOLO LEE, Y ANTES NO EXISTIA. Cualquier flag desconocido
// caia en el camino normal y hacia un `PUT`: correr
// `node bot/registrar.mjs --listar` para *mirar* qué hay registrado
// **registraba los comandos por servidor**. Paso dos veces —la primera
// duplicó cinco comandos en FFA, un servidor en vivo—.
//
// ⚠️ Y NO FALLABA: imprimía la lista correcta, porque un PUT devuelve lo
// que quedó. O sea que el síntoma de haber escrito sin querer era
// exactamente el resultado que se esperaba de una lectura.
//
// Por eso ahora hay un modo de sólo lectura y, más abajo, **cualquier flag
// que el script no conozca lo corta antes de tocar nada**.
if (soloListar) {
  const rl = await fetch(url, { headers: { Authorization: `Bot ${TOKEN}` } });
  if (!rl.ok) {
    console.error(`Discord dijo ${rl.status}: ${(await rl.text()).slice(0, 200)}`);
    process.exit(1);
  }
  const hay = await rl.json();
  console.log(`\nHAY en ${global ? 'GLOBAL' : `el servidor ${GUILD}`}: ` +
              `${hay.length} comando(s)  (no se tocó nada)`);
  for (const c of hay) console.log(`  /${c.name}`);
  if (!global && hay.length) {
    console.log('\n⚠️ Los comandos POR SERVIDOR le ganan a los globales con el');
    console.log('   mismo nombre, así que este servidor NO ve los cambios que');
    console.log('   se desplieguen en global. Para dejarlo con los globales:');
    console.log('   node bot/registrar.mjs --borrar');
  }
  console.log('');
  process.exit(0);
}

const cuerpo = borrar ? [] : (global ? COMANDOS : COMANDOS.map(paraGuild));

const r = await fetch(url, {
  method: 'PUT',
  headers: {
    'Authorization': `Bot ${TOKEN}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify(cuerpo),
});

const txt = await r.text();
if (!r.ok) {
  console.error(`Discord dijo ${r.status}:`);
  console.error(txt);
  if (r.status === 401) {
    console.error('\n-> 401 es el token. Revisá DISCORD_TOKEN en .env.');
  }
  if (r.status === 403) {
    console.error('\n-> 403 suele ser que el bot no está en ese servidor, o que');
    console.error('   lo invitaste sin el scope `applications.commands`.');
  }
  process.exit(1);
}

const quedaron = JSON.parse(txt);
console.log(
  `${borrar ? 'Borrados' : 'Registrados'} en ` +
  `${global ? 'GLOBAL' : (DE_TABLA ? `${DE_TABLA.sv} (${DE_TABLA.nombre})` : `el servidor ${GUILD}`)}: ` +
  `${quedaron.length} comando(s)`);
for (const c of quedaron) {
  const tipo = { 1: '/', 2: 'click derecho en persona → ', 3: 'click derecho en mensaje → ' }[c.type] || '';
  console.log(`  ${tipo}${c.name}`);
}
if (global) {
  console.log('\n⚠️ En global puede tardar hasta una hora en aparecer.');
  console.log('   Para probar, conviene sin --global: es instantáneo.');
}
