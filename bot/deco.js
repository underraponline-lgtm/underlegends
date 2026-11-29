// 🎀 LA DECORACIÓN DE LOS MENSAJES DEL BOT, CON EL ESTILO DE DRA (28/11/2026). Dlx, después de probar el hilo del buzón:
// «Está bien, sólo hazlo más bonito; mira cómo este mensaje, donde estoy usando emojis, las decoraciones de los mensajes,
// las líneas, etc.» (la bienvenida de Sapphire en •「📮」empieza-aqui: el título con letras-emoji, el punto blanco, la
// corona, `__***¡Hola saludos!***__`, las palabras en **__negrita subrayada__** y las líneas `▬▬▬ ✦ ▬▬▬`).
//
// UN SOLO LUGAR para todo lo que decora un mensaje de Components V2: `titulo()`, `linea()`, `punto()`, `fuerte()`,
// `suave()`, `saludo()` y `e()` (un emoji por su nombre). Lo usan el buzón, la bienvenida, el recibidor, el Pase, «Para
// los nuevos» y los foros de DRA (bot/deco.py lee ESTE catálogo: no hay otra copia que se pueda separar).
//
// 🔑 LOS EMOJIS PROPIOS DE DRA SE VEN SÓLO EN DRA. Un emoji de un servidor se ve en otro sólo si el bot tiene «Usar emojis
// externos» ahí (y en una respuesta a un botón, si lo tiene @everyone del canal), y eso no se puede saber desde una
// función pura. Así que la regla es: `g === DRA` → el emoji de DRA; cualquier otro servidor (o no se sabe) → el unicode.
// Los emojis de la APLICACIÓN (`app`) se ven en todos lados, y por eso ganan cuando existen: los sube
// `python herramientas/emojis_deco.py --aplicar`, que reescribe el bloque `DECO` de acá abajo (y su copia del grabador).
//
// 🔤 LAS LETRAS: la bienvenida de Sapphire NO usa un abecedario: son PALABRAS ENTERAS cortadas en cuadraditos («TE DAMOS
// LA» en blanco y «BIENVENIDA» en rojo, nueve y siete pedazos) de un servidor donde el bot NO está, así que esos IDs no
// los puede usar (medido el 28/11/2026 con GET /guilds/{id}/emojis en los 27 servidores del bot: ninguno los tiene).
// Por eso `titulos` declara las frases que se cortan así y `herramientas/emojis_deco.py` las dibuja (Anton, blanco y el
// magenta de DRA, con un borde oscuro para el tema claro) y las sube como emojis de la aplicación (`fichas`). Una frase
// sin fichas sale en `## ` con su emoji delante: nunca un `:nombre:` suelto.
//
// ⚠️ DOS DE DRA NO SE USAN, A PROPÓSITO (medido mirándolos sobre el gris de Discord, 28/11/2026): la «estrella» animada es un
// pentagrama negro y el micrófono animado es negro sobre negro. Para esos dos va el unicode (⭐, 🎙️).
// ⚠️ LOS TOPES: cada `<:nombre:id>` son ~30 letras (cuentan para las 4.000 de un mensaje V2) y en el teléfono una fila de
// emojis se parte: un título es a lo sumo `FICHAS_MAX` cuadraditos por línea. `cabe()` cambia los emojis propios por su
// unicode si un texto se pasa (nunca lo corta a la mitad de un `<:…>`).
// ⚠️ Puras: sin estado y sin red. Esta copia y la de grabador/deco.js son IGUALES byte a byte (el grabador se despliega
// sin bot/): lo prueba bot/deco_prueba.mjs.

export const DRA = '841017460341604382';
export const FICHAS_MAX = 9;
export const LETRAS_MAX = 4000;

// DECO:inicio (lo reescribe herramientas/emojis_deco.py --aplicar: JSON puro entre `CATALOGO = ` y el `;`)
export const CATALOGO = {
  "dra": {
    "punto": "<:D_PuntoBlanco_UL:991475664358219857>",
    "rosa": "<:D_PuntoRosa_UL:1173167846445039727>",
    "celeste": "<:D_PuntoCeleste_UL:991474083650879558>",
    "espacio": "<:D_Espacio_UL:995464075792359514>",
    "ul": "<:ul2_icon_UL:1469894248588513320>",
    "dragon": "<:1E_Dragon1_UL:1201325226064085042>",
    "corona": "<a:corona_gif_UL:993007650801471488>",
    "check": "<a:check_UL:989176763517132801>",
    "fuego": "<a:fuego_gif_UL:999877010333634560>",
    "flecha": "<a:flechagif_blanca_UL:993005905165697064>",
    "aplausos": "<a:aplausos_gif_UL:993007812655460392>",
    "hurra": "<a:hurra_UL:993007753209597982>",
    "reloj": "<a:reloj_gif_UL:993007772570505267>",
    "calendario": "<a:calendario:999875080484036608>",
    "anuncio": "<:anuncio_UL:1292007494432063548>",
    "evento": "<:evento_UL:1292006720087920701>",
    "usuario": "<:usuario_UL:1292007296045682840>",
    "info": "<:IC_Info_UL:1173182824724058112>",
    "reglas": "<:IC_Reglas_UL:1173148358890750052>",
    "socio": "<:socio_UL:1292007582277570630>",
    "checkb": "<:checkb_UL:1292007410910756904>",
    "trofeo1": "<a:trofeo_1_UL:989176642767306843>",
    "trofeo2": "<a:trofeo_2_UL:989176669355016274>",
    "trofeo3": "<a:trofeo_3_UL:989176707686727690>",
    "campana": "<a:notificaciongif_UL:993006195180843078>",
    "dinero": "<a:dinero_UL:990319397702893588>",
    "vs": "<:vsul:1469895822371061953>",
    "corazon": "<:CorazonLleno:1529338625215434943>"
  },
  "uni": {
    "punto": "▫️",
    "rosa": "🔸",
    "celeste": "🔹",
    "espacio": " ",
    "ul": "🐉",
    "dragon": "🐉",
    "corona": "👑",
    "mic": "🎙️",
    "check": "✅",
    "estrella": "⭐",
    "fuego": "🔥",
    "flecha": "➜",
    "aplausos": "👏",
    "hurra": "🎉",
    "reloj": "⏰",
    "calendario": "📅",
    "anuncio": "📣",
    "evento": "🎤",
    "usuario": "👤",
    "info": "ℹ️",
    "reglas": "📜",
    "socio": "🤝",
    "checkb": "☑️",
    "trofeo1": "🥇",
    "trofeo2": "🥈",
    "trofeo3": "🥉",
    "campana": "🔔",
    "dinero": "💰",
    "vs": "⚔️",
    "corazon": "❤️"
  },
  "app": {},
  "titulos": {
    "BIENVENIDO A DRA": [
      [
        [
          "BIENVENIDO A",
          "blanco"
        ]
      ],
      [
        [
          "DRA",
          "magenta"
        ]
      ]
    ],
    "TU BUZÓN": [
      [
        [
          "TU ",
          "blanco"
        ],
        [
          "BUZÓN",
          "magenta"
        ]
      ]
    ],
    "TU DROP DEL DÍA": [
      [
        [
          "TU DROP",
          "blanco"
        ]
      ],
      [
        [
          "DEL DÍA",
          "magenta"
        ]
      ]
    ],
    "LA VITRINA DE HOY": [
      [
        [
          "LA VITRINA",
          "blanco"
        ]
      ],
      [
        [
          "DE HOY",
          "magenta"
        ]
      ]
    ],
    "TU PASE": [
      [
        [
          "TU ",
          "blanco"
        ],
        [
          "PASE",
          "magenta"
        ]
      ]
    ],
    "TUS TAREAS": [
      [
        [
          "TUS ",
          "blanco"
        ],
        [
          "TAREAS",
          "magenta"
        ]
      ]
    ],
    "EL TRACK": [
      [
        [
          "EL ",
          "blanco"
        ],
        [
          "TRACK",
          "magenta"
        ]
      ]
    ],
    "PARA LOS NUEVOS": [
      [
        [
          "PARA LOS",
          "blanco"
        ]
      ],
      [
        [
          "NUEVOS",
          "magenta"
        ]
      ]
    ],
    "DE REGRESO": [
      [
        [
          "DE ",
          "blanco"
        ],
        [
          "REGRESO",
          "magenta"
        ]
      ]
    ],
    "TIERS Y BENEFICIOS": [
      [
        [
          "TIERS Y",
          "blanco"
        ]
      ],
      [
        [
          "BENEFICIOS",
          "magenta"
        ]
      ]
    ],
    "CÓMO FUNCIONAN LAS CREWS": [
      [
        [
          "CÓMO FUNCIONAN",
          "blanco"
        ]
      ],
      [
        [
          "LAS CREWS",
          "magenta"
        ]
      ]
    ],
    "CÓMO FUNCIONA": [
      [
        [
          "CÓMO",
          "blanco"
        ]
      ],
      [
        [
          "FUNCIONA",
          "magenta"
        ]
      ]
    ]
  },
  "fichas": {
    "BIENVENIDO A DRA": [
      [
        "<:t_bienvenidoadra_00_fd65f:1576425757880750094>",
        "<:t_bienvenidoadra_01_f4237:1576425765711388753>",
        "<:t_bienvenidoadra_02_b4dc7:1576425773047357500>",
        "<:t_bienvenidoadra_03_c7f93:1576425780605624402>"
      ],
      [
        "<:t_bienvenidoadra_10_76bfe:1576425788775858348>",
        "<:t_bienvenidoadra_11_6789d:1576425799886708777>"
      ]
    ],
    "TU BUZÓN": [
      [
        "<:t_tubuzon_00_70be9:1576425807780249811>",
        "<:t_tubuzon_01_95ee6:1576425815766343690>",
        "<:t_tubuzon_02_5cf13:1576425825161576519>"
      ]
    ],
    "TU DROP DEL DÍA": [
      [
        "<:t_tudropdeldia_00_676ff:1576425834082734292>",
        "<:t_tudropdeldia_01_842eb:1576425843641548891>",
        "<:t_tudropdeldia_02_0571d:1576425851073855528>"
      ],
      [
        "<:t_tudropdeldia_10_e9ef6:1576425859328254012>",
        "<:t_tudropdeldia_11_3287b:1576425867305951372>",
        "<:t_tudropdeldia_12_504b4:1576425875426119832>"
      ]
    ],
    "LA VITRINA DE HOY": [
      [
        "<:t_lavitrinadehoy_00_1c9a7:1576425883768459484>",
        "<:t_lavitrinadehoy_01_3006f:1576425891771453551>",
        "<:t_lavitrinadehoy_02_bd4fa:1576425898713030691>",
        "<:t_lavitrinadehoy_03_eb9f3:1576425909127356487>"
      ],
      [
        "<:t_lavitrinadehoy_10_82fdd:1576425916920238101>",
        "<:t_lavitrinadehoy_11_8985b:1576425924381904916>",
        "<:t_lavitrinadehoy_12_63c0c:1576425932334436504>"
      ]
    ],
    "TU PASE": [
      [
        "<:t_tupase_00_3ae69:1576425940198887626>",
        "<:t_tupase_01_3c59e:1576425951057944716>",
        "<:t_tupase_02_48165:1576425961178669066>"
      ]
    ],
    "TUS TAREAS": [
      [
        "<:t_tustareas_00_ef241:1576425969710014534>",
        "<:t_tustareas_01_7849e:1576425977725325372>",
        "<:t_tustareas_02_09d8e:1576425986524971083>",
        "<:t_tustareas_03_7de92:1576425995039277126>"
      ]
    ],
    "EL TRACK": [
      [
        "<:t_eltrack_00_92eb8:1576426002664394837>",
        "<:t_eltrack_01_9412f:1576426011078299658>",
        "<:t_eltrack_02_7f037:1576426019043147796>"
      ]
    ],
    "PARA LOS NUEVOS": [
      [
        "<:t_paralosnuevos_00_d67e9:1576426028522537070>",
        "<:t_paralosnuevos_01_d65f9:1576426036046991430>",
        "<:t_paralosnuevos_02_7d160:1576426044997767229>"
      ],
      [
        "<:t_paralosnuevos_10_b3496:1576426052857896962>",
        "<:t_paralosnuevos_11_0c74e:1576426061212684431>",
        "<:t_paralosnuevos_12_e67ef:1576426070574637160>"
      ]
    ],
    "DE REGRESO": [
      [
        "<:t_deregreso_00_68597:1576426080401629275>",
        "<:t_deregreso_01_0201b:1576426089859907646>",
        "<:t_deregreso_02_81c96:1576426098261233765>",
        "<:t_deregreso_03_27be2:1576426106167238808>"
      ]
    ],
    "TIERS Y BENEFICIOS": [
      [
        "<:t_tiersybenefici_00_e8fd1:1576426114300252271>",
        "<:t_tiersybenefici_01_10cc4:1576426122143465642>",
        "<:t_tiersybenefici_02_4703c:1576426129789554758>"
      ],
      [
        "<:t_tiersybenefici_10_eecbd:1576426137595289741>",
        "<:t_tiersybenefici_11_b5653:1576426150681378826>",
        "<:t_tiersybenefici_12_5e208:1576426159745540136>",
        "<:t_tiersybenefici_13_e67ef:1576426168704573510>"
      ]
    ],
    "CÓMO FUNCIONAN LAS CREWS": [
      [
        "<:t_comofuncionanl_00_543eb:1576426176035954738>",
        "<:t_comofuncionanl_01_1f31a:1576426183401279489>",
        "<:t_comofuncionanl_02_d472e:1576426190280065184>",
        "<:t_comofuncionanl_03_1161a:1576426197447872635>",
        "<:t_comofuncionanl_04_f7cf0:1576426205920497875>",
        "<:t_comofuncionanl_05_889c9:1576426214737055925>"
      ],
      [
        "<:t_comofuncionanl_10_3a471:1576426223351894088>",
        "<:t_comofuncionanl_11_b9d6a:1576426231254221021>",
        "<:t_comofuncionanl_12_1aa67:1576426238136811560>",
        "<:t_comofuncionanl_13_ceacc:1576426245401612298>"
      ]
    ],
    "CÓMO FUNCIONA": [
      [
        "<:t_comofunciona_00_eb23f:1576426253161078894>",
        "<:t_comofunciona_01_b82a1:1576426261083983954>"
      ],
      [
        "<:t_comofunciona_10_4729d:1576426269225255023>",
        "<:t_comofunciona_11_e1944:1576426277013823550>",
        "<:t_comofunciona_12_1b346:1576426283502534769>"
      ]
    ]
  }
};
// DECO:fin

// ── los emojis ──────────────────────────────────────────────────────────────────────────────────────────────────────
/** ¿Se pueden usar los emojis propios de DRA acá? Sólo en DRA (ver arriba) */
export const enDra = (g) => String(g || '') === DRA;
/** Un emoji por su nombre: el de la aplicación si existe, el de DRA en DRA, y si no el unicode. `''` si no existe */
export function e(clave, g = '', cat = CATALOGO) {
  const k = String(clave || '');
  if (cat.app && cat.app[k]) return cat.app[k];
  if (enDra(g) && cat.dra && cat.dra[k]) return cat.dra[k];
  return (cat.uni && cat.uni[k]) || '';
}

// ── el énfasis (el de la bienvenida de DRA) ─────────────────────────────────────────────────────────────────────────
/** **__negrita subrayada__**: lo que importa de una frase (una o dos por mensaje, si no deja de resaltar) */
export const fuerte = (x) => (String(x || '') ? '**__' + String(x) + '__**' : '');
/** *__cursiva subrayada__*: una frase que se dice con otro tono */
export const suave = (x) => (String(x || '') ? '*__' + String(x) + '__*' : '');
/** __***¡Hola!***__: el saludo */
export const saludo = (x) => (String(x || '') ? '__***' + String(x) + '***__' : '');
/** Si el texto empieza con un saludo («¡Hola, bienvenido!»), el saludo con el estilo de DRA; si no, igual */
export const conSaludo = (txt) => String(txt || '').replace(/^(¡[^!\n]{1,40}!)/, (_, s) => saludo(s));

// ── las piezas ──────────────────────────────────────────────────────────────────────────────────────────────────────
/** La clave de una frase para `titulos`/`fichas`: mayúsculas, sin espacios dobles (las tildes se quedan) */
export const claveTitulo = (t) => String(t || '').toUpperCase().replace(/\s+/g, ' ').trim();
/**
 * El título. Con las fichas de esa frase subidas (`fichas`), la frase en cuadraditos, una línea por renglón (como la
 * bienvenida de DRA), y con `alt` el texto chiquito debajo (`-# 🐣 Para los nuevos`: lo leen los lectores de pantalla y
 * la búsqueda de Discord); sin fichas, `## <emoji> __Texto__`. `o`: `{g, emoji, nivel (1 a 3), alt, cat}`.
 */
export function titulo(texto, o = {}) {
  const cat = o.cat || CATALOGO;
  const t = String(texto || '').trim();
  if (!t) return '';
  const fs = (cat.fichas || {})[claveTitulo(t)];
  const lead = o.emoji === undefined ? e('ul', o.g, cat) : String(o.emoji || '');
  if (Array.isArray(fs) && fs.length && fs.every((l) => Array.isArray(l) && l.length && l.length <= FICHAS_MAX)) {
    return fs.map((l) => l.join('')).join('\n') + (o.alt ? '\n-# ' + (lead ? lead + ' ' : '') + t : '');
  }
  const n = Math.max(1, Math.min(3, Number(o.nivel) || 2));
  return '#'.repeat(n) + ' ' + (lead ? lead + ' ' : '') + '__' + t + '__';
}
/** ¿Esa frase sale en cuadraditos? (sus fichas están subidas) */
export const tieneFichas = (texto, cat = CATALOGO) => Array.isArray((cat.fichas || {})[claveTitulo(texto)]);
/** La línea que separa: `▬▬▬▬▬▬ ✦ ▬▬▬▬▬▬` (en DRA, con el dragón de UL al medio). `n`: los ▬ de cada lado */
export function linea(g = '', n = 6, cat = CATALOGO) {
  const medio = enDra(g) || (cat.app && cat.app.ul) ? e('ul', g, cat) : '✦';
  return '▬'.repeat(n) + ' ' + medio + ' ' + '▬'.repeat(n);
}
/**
 * Un punto de la lista, en una cita (`> `), con el punto blanco de DRA. Un texto de varias líneas sigue adentro de la
 * misma cita (cada línea con su `> `). `emoji`: uno más después del punto (la corona del saludo, por ejemplo).
 */
export function punto(texto, o = {}) {
  const cat = o.cat || CATALOGO;
  const ls = String(texto == null ? '' : texto).split('\n');
  const marca = o.marca === undefined ? e('punto', o.g, cat) : String(o.marca || '');
  const pre = [marca, o.emoji || ''].filter(Boolean).join(' ');
  return ls.map((l, i) => '> ' + (i === 0 && pre ? pre + ' ' : '') + l).join('\n');
}
/** Varios puntos, uno por renglón (`> • a` / `> • b`), en la misma cita */
export const puntos = (xs, o = {}) => (xs || []).filter((x) => x != null && String(x) !== '').map((x) => punto(x, o)).join('\n');
/** Cada párrafo de un texto (separados por una línea en blanco) como un punto, con un renglón vacío de cita entre uno y otro */
export const parrafos = (txt, o = {}) => String(txt || '').split(/\n\s*\n/).filter((p) => p.trim()).map((p) => punto(p.trim(), o)).join('\n>\n');

// ── los topes ───────────────────────────────────────────────────────────────────────────────────────────────────────
const CUSTOM = /<a?:([A-Za-z0-9_~]{2,32}):(\d{15,22})>/g;
/** El unicode de un emoji propio (de DRA o de la app) por su nombre de Discord; `''` si no es uno nuestro */
export function unicodeDe(nombre, cat = CATALOGO) {
  for (const fuente of ['dra', 'app']) {
    for (const [k, v] of Object.entries(cat[fuente] || {})) if (String(v).split(':')[1] === nombre) return (cat.uni || {})[k] || '';
  }
  return '';
}
/** El texto con los emojis propios cambiados por su unicode (las fichas de un título, por nada) */
export const sinPropios = (txt, cat = CATALOGO) => String(txt || '').replace(CUSTOM, (_, n) => unicodeDe(n, cat));
/** Cuántos emojis propios tiene un texto */
export const cuantos = (txt) => (String(txt || '').match(CUSTOM) || []).length;
/**
 * El texto que entra en `max` letras: si se pasa, primero sin los emojis propios (que son ~30 letras cada uno), y si
 * todavía no entra, cortado con «…» (nunca en medio de un `<:…>`, porque ya no queda ninguno).
 */
export function cabe(txt, max = LETRAS_MAX, cat = CATALOGO) {
  const s = String(txt == null ? '' : txt);
  if (s.length <= max) return s;
  const u = sinPropios(s, cat);
  return u.length <= max ? u : u.slice(0, Math.max(0, max - 1)) + '…';
}
/** Para un texto que se arma en un servidor que no es DRA: los emojis de DRA, en unicode (los de la app se quedan) */
export function paraServidor(txt, g, cat = CATALOGO) {
  if (enDra(g)) return String(txt || '');
  const deDra = new Set(Object.values(cat.dra || {}).map((v) => String(v).split(':')[2].replace('>', '')));
  return String(txt || '').replace(CUSTOM, (m, n, id) => (deDra.has(id) ? unicodeDe(n, cat) : m));
}
