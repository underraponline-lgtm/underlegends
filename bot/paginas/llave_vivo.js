/* ── LAS LLAVES EN VIVO: el lector de `bot/escuchar.py`, en el navegador ──

   🔑 Dlx, 27/09/2026: «llaves en vivo… como las notificaciones, que se
   chequean cada 1 minuto». El vigía del Worker guarda cada minuto el texto de
   las llaves que se están jugando, SIN LEERLAS —el Worker tiene 10 ms de CPU—,
   y esto las lee acá, en el navegador de quien mira, donde leer es gratis.

   ⚠️ ES UNA COPIA DE LAS REGLAS DE PYTHON, Y ESTÁ ATADA. `plano`, `traducir`,
   `nombresDeLinea`, `unirContinuadas` y `rondasDe` son `escuchar.py` línea
   por línea, y `bot/llaves_casos.json` guarda llaves reales con lo que
   Python lee de cada una: `node bot/llave_vivo_prueba.mjs` corre en CI y se
   pone rojo si este archivo lee distinto. Si se toca el lector de Python, se
   rehacen los casos (`python bot/llaves_casos.py --armar`) y se trae el
   cambio acá.

   ⚠️ QUIÉN PASÓ SE DICE COMO EL CICLO, Y NO SUMA NADA. Pasó quien aparece en
   la ronda siguiente —igual o PARECIDO, con los equipos como conjunto, el
   nombre que crece, el revivido y la negrita— y el campeón sale de la línea
   CAMPEÓN. Hasta el 20/11/2026 esto decía «los parecidos son del ciclo», y en
   vivo 90 batallas de 242 llaves quedaban sin ganador mientras el ciclo las
   daba (auditoría de los lectores, punto 32: ver `parecidoNombre()`). Lo que
   necesita saber quién es quién —el padrón, las inscripciones, los nombres
   de cada mención, los «no confundir»— y los puntos siguen siendo del ciclo:
   cuando el ciclo procesa el evento, la página la cambia por la oficial.
   🎲 Y un ganador por parecido que otro lado de la ronda también reclama sale
   «disputado»: se muestra, pero una apuesta no se paga con él.

   ⚠️ SIN LOOKBEHIND: Safari lo entiende recién desde la 16.4, y una expresión
   que un navegador no entiende tumba el archivo entero.

   🎤 Y DESDE EL 01/10/2026 LO USA TAMBIÉN EL VIGÍA, para «te toca»
   (`turnos()` en `bot/avisos.js`): `bot/desplegar.py` sube este mismo
   archivo como un módulo más del Worker. Por eso vale para los dos lados
   —`raiz` es `window` o `globalThis`— y por eso el bot llama con las mismas
   llaves que ve la página. Ahí sí corre en el Worker, pero una vez por
   minuto y sólo con llaves en vivo, no por cada visita. */
(function (raiz) {
  'use strict';

  var ORDEN = ['FILTROS', 'CLASIFICATORIAS', 'PRELIMINARES', 'DIECISEISAVOS', 'OCTAVOS',
    'CUARTOS', 'SEMIFINALES', 'LLAVE DE GANADORES', 'LLAVE DE PERDEDORES', 'TERCER LUGAR', 'FINAL'];
  // 🔑 la doble eliminación (07/10/2026): `escuchar.DOBLE_G` y `escuchar._doble()`
  var DOBLE_G = 'LLAVE DE GANADORES', DOBLE_P = 'LLAVE DE PERDEDORES';
  function doble(e) {
    if (/GANADOR|WINNER|UPPER/.test(e || '')) return DOBLE_G;
    if (/PERDEDOR|LOSER|LOST|LOWER/.test(e || '')) return DOBLE_P;
    return e;
  }
  var ALIAS = { 'CLASIFICATORIA': 'CLASIFICATORIAS', 'CUARTOS DE FINAL': 'CUARTOS',
    'FILTRO': 'FILTROS', 'SEMI - FINAL': 'SEMIFINALES', 'SEMI-FINAL': 'SEMIFINALES',
    'SEMI FINAL': 'SEMIFINALES', 'SEMIFINAL': 'SEMIFINALES', 'SEMIS': 'SEMIFINALES',
    // y el plural con espacio de Urban Freestyle: ver `escuchar.ALIAS`
    'SEMI - FINALES': 'SEMIFINALES', 'SEMI-FINALES': 'SEMIFINALES', 'SEMI FINALES': 'SEMIFINALES',
    'SEMI': 'SEMIFINALES', 'GRAN FINAL': 'FINAL',
    // 🔢 y en singular: «CUARTO DE FINAL» se leía FINAL (`escuchar.RONDA_NUMERO`)
    'CUARTO DE FINAL': 'CUARTOS', 'OCTAVO DE FINAL': 'OCTAVOS' };
  // y `[ CYPHER ]` solo en su renglón es la fase previa (POESÍA CRUDA, 01/10): `escuchar.CYPHER_ENC`
  var CYPHER_ENC = /^[\W_]*(?:(?:fase|ronda)\s+(?:de\s+)?)?c[iy]pher[\W_]*$/i;
  // 🔑 y `PLAY - OFF | 4x4` como PRIMER título es la previa, si tiene menos batallas que lugares la ronda siguiente (GG
  // SANGRERAP #6, FDS, 26/10/2026: leída como octavos, seis salían «Walk-in 1»; RANKED 2, 13/11: la batalla se tiraba).
  // No va en `RONDA_ALT`: las ligas escriben PLAYOFFS para la fase final. Ver `escuchar.PLAY_OFF`
  var PLAY_OFF = /^[^\p{L}\p{N}]*play\s*-?\s*offs?(?![\p{L}\p{N}_])/iu;
  // cómo se lee cada ronda en la página: lo mismo que `llaves_web.ETIQUETA`
  var ETIQUETA = { 'FILTROS': 'Filtros', 'CLASIFICATORIAS': 'Clasificatorias',
    'PRELIMINARES': 'Preliminares', 'DIECISEISAVOS': 'Dieciseisavos', 'OCTAVOS': 'Octavos',
    'CUARTOS': 'Cuartos', 'SEMIFINALES': 'Semifinales', 'TERCER LUGAR': 'Tercer puesto',
    'FINAL': 'Final', 'LLAVE DE GANADORES': 'Llave de ganadores', 'LLAVE DE PERDEDORES': 'Llave de perdedores' };
  var RONDA_ALT = '(?:LLAVES?|BRACKETS?|CUADROS?|LADOS?)\\s+DE\\s+(?:LOS\\s+)?(?:GANADORES|PERDEDORES)|' +
    // «Winner's Final», «Lost Bracket 1st round», «Loser's Final» (FFA, 07/10/2026): `escuchar.RONDA`
    '(?:WINNER|LOSER)[\\x27\\u2019]?S?\\s+FINAL|' +
    '(?:WINNERS?|LOSERS?|LOST|UPPER|LOWER)\\s*-?\\s*BRACKETS?|' +
    // 🔢 «8vos de Final», «4tos», «16avos» y «1/8 de final» no son la final (#562 FMS ZZZ, LKR, 02/11/2026: una sola
    // «Final» de 8 batallas, y Calíz campeón por ganar una de primera ronda). La fracción, sólo con «final» detrás
    // («RAP EXHIBITION 1/8» es la edición 1 de 8), y el ordinal sólo en plural («4to lugar» es el podio). Ver
    // `escuchar.RONDA_NUMERO`; el nombre lo da `nombreDeRonda()`
    '(?:16|8)\\s*-?\\s*A?VOS|4\\s*-?\\s*TOS|1\\s*\\/\\s*(?:16|8|4|2)\\s*(?:DE\\s+)?FINAL(?:ES)?|' +
    '(?:OCTAVO|CUARTO)\\s+DE\\s+FINAL|' +
    'FILTROS?|CLASIFICATORIAS?|PRELIMINARES|DIECISEISAVOS|OCTAVOS|' +
    'CUARTOS(?:\\s+DE\\s+FINAL)?|SEMI\\s*-?\\s*FINAL(?:ES)?|SEMIS?|TERCER\\s+LUGAR|GRAN\\s+FINAL|FINAL';
  // 🔢 el nombre de la ronda de lo que encontró `buscarRonda()`, también la que dice el número: `escuchar.nombre_de_ronda()`
  var RONDA_DE_NUMERO = { '16': 'DIECISEISAVOS', '8': 'OCTAVOS', '4': 'CUARTOS', '2': 'SEMIFINALES' };
  function nombreDeRonda(e) {
    e = String(e || '').toUpperCase().replace(/\s+/g, ' ').trim();
    var m = /^(?:1\s*\/\s*)?(16|8|4|2)(?!\d)/.exec(e);
    if (m) return RONDA_DE_NUMERO[m[1]];
    return ALIAS[e] || e;
  }
  var PALABRA = /[\p{L}\p{N}_]/u;
  var SEP = /🆚|<a?:VSF?:\d+>|:vsf?:|\bvs\.?\b/i;
  // y «Ganado #» / «Ganador:» delante del primero (MORTAL KOMBAT MAPACHE CUP, DDF, 11/10/2026): `escuchar.ETIQUETA_CRUCE`
  // y con un emoji delante o en sigla (`🟢 Batalla 2: Mco vs Miniboy`, `🔹 C3: ISAC vs SHADOW`, `💥 SF2: ISAC vs MAKMA`: 19 CUP
  // FUTCARD, DDF, 21 y 23/10/2026). Nunca una bandera, 🆚 ni los marcos, que por eso van por rangos. Ver `escuchar.ETIQUETA_CRUCE`
  var EMOJI_ETIQUETA = '\\u2190-\\u21FF\\u25A0-\\u25FF\\u2600-\\u2767\\u2776-\\u27BF\\u2B00-\\u2BFF\\uFE0F\\u200D' +
    '\\u{1F000}-\\u{1F0FF}\\u{1F200}-\\u{1F3F2}\\u{1F3F5}-\\u{1FAFF}';
  var EMOJI_ADELANTE = new RegExp('^[' + EMOJI_ETIQUETA + ']+[ \\t]*', 'u');
  // `A` arriba y ` vs B` abajo: `escuchar.VS_ADELANTE`. Y lo que cuenta algo de una batalla sin serlo: `escuchar.LINEA_DESTACADA`
  var VS_ADELANTE = /^\s*(?:🆚|<a?:VSF?:\d+>|:vsf?:|vs\.?(?=\s|$))/i;
  var LINEA_DESTACADA = /^\W*(?:(?:momento|batalla|duelo|cruce|pelea|rima)\s+(?:de\s+la|del|de)\s+(?:noche|evento|torneo|fecha|jornada|competencia)|mejor(?:es)?\s+(?:batalla|duelo|cruce|momento|rima)s?)\b/i;
  var ETIQUETA_CRUCE = new RegExp('^\\s*(?:[•·▸➢]\\s*|-\\s+)*' +
    '(?:(?:[' + EMOJI_ETIQUETA + ']\\s*|\\*\\*|__|~~|-?#{1,3}\\s+|>\\s*|\\*\\s+)*' +
    '(?:(?:cruce|batalla|duelo|combate|llave|match|partid[oa]|enfrentamiento|game|ronda|round|pelea|' +
    'dieciseisavos?|octavos?(?:\\s+de\\s+final)?|cuartos?(?:\\s+de\\s+final)?|' +
    'semi\\s*-?\\s*final(?:es)?|semis?|(?:gran\\s+)?final(?:es)?)\\s*#?\\s*\\d*\\s*|[a-z]{1,3}[ -]?\\d{1,2})' +
    '[:：](?![^\\s:：]+[:：])(?!\\s*(?:[\\u{1F1E6}-\\u{1F1FF}]{2}\\s*)?(?:vs\\b|🆚|<a?:vsf?:))' +
    '\\s*(?:\\*\\*|__|~~)?\\s*)?' +
    '(?:(?:ganad[oa]|ganador(?:a)?|gan[oó])\\s*[#:]\\s*)?(?:#\\s+)?', 'iu');
  var EQUIPO_NOMBRADO =/([\[⌞])[^\[\]⌞⌝()+&\n]*\s\(([^()\[\]⌞⌝\n]+?(?:\s+(?:y|e)\s+|\s*[+&]\s*)[^()\[\]⌞⌝\n]+?)\)\s*([\]⌝])/gi;
  var SEP_G = /🆚|<a?:VSF?:\d+>|:vsf?:|\bvs\.?\b/gi;
  // 🔴 SIN LOS MARCOS ADENTRO: con el hueco vacío de la plantilla (`⌞⌝ 🆚 ⌞⌝`)
  // la captura saltaba de un ⌞ al siguiente ⌝ y daba el lado «⌝ ⌞». Ver
  // `escuchar.DELIMS`.
  // y un `[x]` con `+` adentro es un equipo, que puede ser largo (MULTIVERSE: 8v1)
  var DELIMS = [/⌞([^⌞⌝]+?)⌝/gu, /\[([^\[\]\n]{1,30}|[^\[\]\n]*[+&][^\[\]\n]*)\]/gu];
  var VACIO = { 'suplente': 1 };
  var POKEMON = /\(\s*(?:P|pok[eé]mon)\s*\)|\bpok[eé]mon\b/i;
  var MENCION = /<@!?(\d+)>/g;
  var CORTO = /:[a-z0-9_+\-]{2,32}:/g;
  var MARCAS = /\*\*|__|~~|\|\|/g;
  var CONTRA = /🆚|\bvs\.?\b/i;
  var PODIO = /CAMPE[OÓ]N|\bPUESTO\b|\bLUGAR\b|M\.?\s*V\.?\s*P\b/i;
  var HISTORIA = /\s*[(（][^()（）]*[)）]?\s*$/;
  var BANDERA = '[\\u{1F1E6}-\\u{1F1FF}]';
  var MD = '(?:\\*\\*|__)?';
  /* 🐍 los marcos y los «vs» que todavía no se vieron (Dlx, 07/10/2026): `escuchar.MARCOS_MAS` y `VS_ENTRE`. Sin `«»`,
     `｢｣`, ❌ ni 🔥, a propósito */
  var MARCOS_MAS = ['【】', '〔〕', '［］', '《》', '⟨⟩', '⟦⟧', '〖〗', '⦗⦘',
    '❰❱', '❮❯', '❬❭', '❨❩', '❪❫', '❲❳', '❴❵', '⟪⟫', '⟬⟭', '⟮⟯', '⦅⦆', '〘〙', '〚〛', '⸨⸩', '⁅⁆'];
  // 🍎 EN DOS PEDAZOS Y SIN LOOKBEHIND (18/11/2026): la palabra llevaba uno delante (ni letra, ni cifra, ni `_`), y en un Safari
  // anterior a la 16.4 eso tumbaba el archivo entero (ver el encabezado). En su único uso (`traducir()`) lo que viene antes
  // es el marco, un espacio o el negrito, así que el borde de atrás se pide ahí: después de `__` hace falta un espacio
  var VS_ENTRE_EMOJI = '(?:[\\u{2694}\\u{1F5E1}\\u{2716}\\u{2715}\\u{2717}\\u{D7}\\u{26A1}\\u{1F4A5}\\u{1F94A}\\u{1F91C}' +
    '\\u{1F91B}\\u{1F52A}]\\u{FE0F}?)+';
  var VS_ENTRE_PALABRA = '(?:versus|vrs|v\\/s|v\\.s\\.?|contra|x)(?![\\p{L}\\p{N}_])';
  // y `versus` entero: el `<:versus_:…>` de DIMENSIÓN DEL FREESTYLE. Ver `escuchar.VS_PROPIO`
  // ⚠️ después del «VS», a lo sumo una letra, cifras o `_`: `<:VSCUP:…>` de FVS es una copa (`escuchar.VS_PROPIO`)
  // 🔴 …pero «versus» es una palabra: después va cualquier cosa (`<:VERSUSbatalla:…>` de DDF, 16/11/2026)
  var VS_PROPIO = /<a?:(?!VSF?:)(?:\w*?versus\w*|\w*?vs[a-z]?[\d_]*):\d+>/gi;
  // el VS animado y con sigla (`<a:vsgif:…>`, `<a:VS_UL:…>`), sólo en las líneas sin marcos: `escuchar.VS_ANIMADO`
  var VS_ANIMADO = /<a?:(?!VSF?:)\w*?vs(?:_?gif\w*|_[a-z]{1,4}\d*):\d+>/gi;
  var CON_MARCO = new RegExp('[' + ('[]⌞⌝「」『』' + MARCOS_MAS.join('')).replace(/[\]\[\\^-]/g, '\\$&') + ']');
  var PODIO_PROPIO = /<a?:([123])[a-zº°]*_?puesto\w*:\d+>/gi;
  /* 🏛️ el VS y el podio escritos como texto (`:VSr:`, `:1erPuesto:`): `escuchar.VS_TEXTO` y `PODIO_TEXTO` */
  // 🍎 sin el lookbehind de Python (ni `<` ni letra atrás; 18/11/2026, ver el encabezado): lo mira `pegado()` al reemplazar
  var VS_TEXTO = /:(?!vsf?:)(?:\w*?versus\w*|\w*?vs[a-z]?[\d_]*):(?!\d)/gi;
  /* 🏁 lo que la llave dice en el mismo renglón (19/12/2026): ver `renglones()` y su gemela en `escuchar.py` */
  var PODIO_PALABRA = /(<a?)?:(primer|segund|tercer)[oa]?_?(?:puesto|lugar)[a-z]*:(\d+>)?(?=[^\n]*[\p{L}\p{N}])(?![^\n]*(?:CAMPE|PUESTO|LUGAR))/giu;
  var FINAL_BRONCE = /\bFINAL\s+(?:DE|POR(?:\s+EL)?)\s+(?:EL\s+)?(?:BRONCE|TERCER\s+(?:PUESTO|LUGAR)|CONSOLACI[OÓ]N)(?![\p{L}\p{N}_])/giu;
  var FINAL_EN_MEDIO = /^([ \t>*_#]*[\p{L}\p{N}][^\n]*?)[ \t]*[-─━—]{2,}[ \t]*FINAL[ \t]*[-─━—]{2,}[ \t]*([\p{L}\p{N}][^\n]*)$/gimu;
  var COD_CRUCE = /\[\s*(?:\d{1,2}|(?:SF|QF|CF|OF|C|S|B|M|G)\s*\d{1,2}|(?:LLAVE|SEMIS?|SEMI\s*-?\s*FINAL|CUARTOS?|OCTAVOS?|BATALLA|CRUCE|MATCH|DUELO|FINAL)\s*#?\s*\d{0,2})\s*\][ \t]*/gi;
  var CASILLERO_LLENO = /(^|[^\p{L}\p{N}])(?:ganador(?:a|es)?|winner)(?:[ \t]+(?:de[ \t]+)?(?:la[ \t]+|el[ \t]+)?(?:batalla|semi[ \t]*final|semis?|cuartos?|octavos?|llave|cruce)?[ \t]*#?\d{0,2})?[ \t]*\([ \t]*([^()\n]*\p{L}[\p{L}\p{N}][^()\n]*)\)/giu;
  // 🧩 y sin paréntesis, con su bandera: «Ganador kuni 🇦🇷» es Kuni (WOF, 30/12/2026). Ver `escuchar.CASILLERO_CON_NOMBRE`
  var CASILLERO_CON_NOMBRE = new RegExp('(^|[^\\p{L}\\p{N}])ganador(?:a|es)?[ \\t]+(?!(?:(?:del?|la|el|batalla|semi[\\p{L}]*|cuartos?|octavos?|llave|cruce|' +
    'ronda|previa|[sqco]f)[ \\t]*#?\\d{0,2}|#?\\d{1,2})(?![\\p{L}\\p{N}]))' +
    '(?=[\\p{L}\\p{N}](?:(?![^\\p{L}\\p{N}_]vs[^\\p{L}\\p{N}_]|\\u{1F19A})[^\\n:])*?[\\u{1F1E6}-\\u{1F1FF}\\u{1F3F3}])', 'giu');
  var ETIQ_CRUCE = /^([ \t>*_]*(?:[-•*·▪▸►]|\d{1,2}[.)])?[ \t]*)(?:semi[ \t]*-?[ \t]*final(?:es)?|semis?|cuartos?(?:[ \t]+de[ \t]+final)?|octavos?(?:[ \t]+de[ \t]+final)?|batalla|cruce)[ \t]*#?[ \t]*\d{1,2}[ \t]*[.)][ \t]+(?=\S)/iu;
  var COLA_FLECHA = /[ \t]*(?:➔|➜|\u{27A1}\u{FE0F}?|→|⇒|=>|->)[ \t]*([^\n]*)$/u, COLA_IGUAL = /([\]⌝ \t])=(?=[ \t]|$)[ \t]*([^\n]*)$/u;
  var DICHO_PAL = /^[^\p{L}\p{N}]*(?:ganador(?:a|es)?|ganan?|gan[oó]|pasa|winner|campe[oó]n(?:es)?)(?![\p{L}\p{N}])[\s:：*_`.\-–—]*/iu;
  var TROFEO_LADO = /([\[⌞])([^\[\]⌞⌝\n]*?[\p{L}\p{N}][^\[\]⌞⌝\n]*?)[ \t]*(?:(?:\u{1F3C6}\u{FE0F}?|:trophy:)[ \t]*)+([\]⌝])/gu;
  var MARCO_LLENO = /\[[^\[\]\n]*[\p{L}\p{N}][^\[\]\n]*\]|⌞[^⌞⌝\n]*[\p{L}\p{N}][^⌞⌝\n]*⌝/gu;
  /* la marca invisible, adentro de la negrita, de que la llave lo dice con palabras: `escuchar.DICHO` */
  var DICHO = '\u2063';
  var PODIO_SUELTO = /^[^\p{L}\p{N}]*(?:(ganador(?:a|es)?|primer[oa]|1\s*[°º]?)|(segund[oa]|2\s*[°º]?)|(tercer[oa]|3\s*[°º]?))[ \t]*(?:[*_`]*[ \t]*[:.)\-–—][ \t]*|[ \t]+|$)(.*)$/iu;
  var PODIO_TEXTO = /:([123])[a-zº°]*_?puesto\w*:(?!\d)/gi;
  /** ¿Lo que encontró `VS_TEXTO` o `PODIO_TEXTO` en `s`, desde `off`, va pegado a una palabra o a un `<`? Entonces no es
   *  el VS ni el podio, como el lookbehind de Python. Rechazar acá y no en la expresión no cambia lo que se encuentra
   *  después: adentro de esas dos no hay otro `:` que pueda empezar una (el último va pegado a una letra) */
  function pegado(s, off) { return off > 0 && /[<\w]/.test(s.charAt(off - 1)); }
  /* 🏛️ el emoji del servidor haciendo de «vs» detrás de una viñeta (ACAD, 26/11/2026: `<:emoji_7:…> Eclipse🇨🇱
     <:emoji_4:…> alter🇵🇸`): `escuchar.VINETA_VS` y `_vs_de_vineta()`, con las mismas condiciones */
  var VINETA_VS = /^([ \t>*_#]*<a?:(\w+):\d+>[ \t]*)([^<\n]*?[\p{L}\p{N}][^<\n]*?)[ \t]*(<a?:(\w+):\d+>)[ \t]*([^<\n]*?[\p{L}\p{N}][^<\n]*?)[ \t*_]*$/u;
  function vsDeVineta(l) {
    var m = VINETA_VS.exec(l);
    if (!m) return vsRepetido(l);
    if (m[2] === m[5] || CON_MARCO.test(l) || CONTRA_T.test(l)) return l;
    if (/^<a?:[123][a-zº°]*_?puesto\w*:\d+>$/i.test(m[4]) || paisDelEmoji(m[4], m[5]) !== m[4]) return l;
    return m[1] + m[3] + ' 🆚 ' + m[6];
  }
  /* 🔁 el triple con ese mismo emoji repetido (`<:viñeta:…> A <:e:…> B <:e:…> C`, ACAD, #821): `escuchar._vs_repetido()` */
  function vsRepetido(l) {
    var es = [], re = /<a?:(\w+):\d+>/g, m;
    while ((m = re.exec(l))) es.push({ i: m.index, f: m.index + m[0].length, t: m[0], n: m[1] });
    if (es.length < 3 || /[^ \t>*_#]/.test(l.slice(0, es[0].i)) || CON_MARCO.test(l) || CONTRA_T.test(l)) return l;
    var vs = es.slice(1);
    if (vs.some(function (x) { return x.n !== vs[0].n; }) || vs[0].n === es[0].n) return l;
    if (/^<a?:[123][a-zº°]*_?puesto\w*:\d+>$/i.test(vs[0].t) || paisDelEmoji(vs[0].t, vs[0].n) !== vs[0].t) return l;
    var partes = [], desde = 0;
    vs.concat([null]).forEach(function (x) { partes.push(l.slice(desde, x ? x.i : l.length)); if (x) desde = x.f; });
    if (!partes.every(function (p) { return /[\p{L}\p{N}]/u.test(p.replace(/<a?:\w+:\d+>/g, '')); })) return l;
    return partes.map(function (p) { return p.trim(); }).join(' 🆚 ');
  }
  /* 🔗 el «vs» pegado a la letra de al lado («Crisz vsMi lidel», WOF, #818), sólo donde cambia la caja: `escuchar.VS_LETRA`
     y `_vs_pegado()`; y ✏️ el lugar sin llenar de la plantilla de Snake Rap (#831): `escuchar.SIN_EDITAR` */
  var VS_LETRA = /(?:(\s)(?:vs(?=[A-ZÁÉÍÓÚÑ])|VS(?=[a-záéíóúñ])|Vs(?=[A-ZÁÉÍÓÚÑ]))|([a-z0-9áéíóúñ])VS(?=[A-Za-zÁÉÍÓÚÑáéíóúñ])|([a-záéíóúñ])VS(?=[ \t]+[\p{L}\p{N}])|([\u2600-\u27BF\uFE0F\u{1F300}-\u{1FAFF}])[vV][sS](?=[\p{L}\p{N}]))/gu;
  var SIN_EDITAR = /(^|[^\p{L}\p{N}])sinedit[a-z]{1,3}(?![\p{L}\p{N}])/giu, SIN_EDITAR_M = /([\[⌞「『])[ \t]*sin[ \t]+editar[ \t]*(?=[\]⌝」』])/gi;
  function vsPegado(l) {
    if (CONTRA_T.test(l) || CON_MARCO.test(l) || l.indexOf('://') >= 0) return l;
    var n = l.replace(VS_LETRA, function (_m, a, b, c, d) { return (a || b || c || d) + ' 🆚 '; });
    return n !== l && n.split('🆚').every(function (x) { return /[\p{L}\p{N}]/u.test(x); }) ? n : l;
  }
  /* 🔺 el triple de marcos al que le falta un «vs» (`[Makmah] 🆚 [Cinexfilo] [Last]`, UFLUC, #806): `escuchar._vs_que_falta()`,
     con las mismas cuatro condiciones */
  function vsQueFalta(ls) {
    var marcos = function (s) { return (s.match(MARCO_LLENO) || []).map(function (x) { return x.slice(1, -1).trim(); }); };
    var bat = [];
    ls.forEach(function (l, i) {
      if (SEP.test(l) && marcos(l).length) bat.push([i, l.split(SEP_G).map(marcos)]);
    });
    var raros = bat.filter(function (b) { return b[1].some(function (m) { return m.length > 1; }); });
    if (raros.length !== 1 || bat.length < 3 ||
        bat.some(function (b) { return b[1].some(function (m) { return m.some(function (x) { return /[+&,]/.test(x); }); }); })) return ls;
    var i = raros[0][0], ms = raros[0][1];
    if (ms.map(function (m) { return m.length; }).sort().join() !== '1,2') return ls;
    var prox = -1;
    for (var j = i + 1; j < ls.length; j++) if (buscarRonda(ls[j]) && !SEP.test(ls[j])) { prox = j; break; }
    if (prox < 0) return ls;
    var luego = {};
    bat.forEach(function (b) { if (b[0] > prox) b[1].forEach(function (m) { m.forEach(function (x) { if (norm(x)) luego[norm(x)] = 1; }); }); });
    var dos = ms.filter(function (m) { return m.length === 2; })[0], uno = ms.filter(function (m) { return m.length === 1; })[0];
    if (luego[norm(uno[0])] || dos.filter(function (x) { return luego[norm(x)]; }).length !== 1) return ls;
    var out = ls.slice(), re = new RegExp(MARCO_LLENO.source, 'gu'), m, ps = [];
    while ((m = re.exec(ls[i]))) ps.push([m.index, m.index + m[0].length]);
    for (var k = 0; k + 1 < ps.length; k++) {
      if (!SEP.test(ls[i].slice(ps[k][1], ps[k + 1][0]))) {
        out[i] = ls[i].slice(0, ps[k][1]) + ' 🆚 ' + ls[i].slice(ps[k + 1][0]);
        break;
      }
    }
    return out;
  }
  /* 🥉 `escuchar.TERCER_ENC`, con el `3ERO Y 4RTO` de DDS sin «PUESTO» (#578, 07/10/2026): sin él la batalla por el
     tercero era una tercera semi. Sin «PUESTO» sólo con los dos ordinales escritos: un «3 y 4» suelto no */
  var TERCER_ENC = /\b(?:(?:3\s*(?:ero|er|ro|º|°)?|tercer[oa]?)\s*(?:y\s*(?:4\s*(?:rto|to|º|°|o)?|cuarto)\s*)?(?:puesto|lugar)\b|(?:3\s*(?:ero|er|ro|º|°)|tercer[oa]?)\s*y\s*(?:4\s*(?:rto|to)\b|4\s*[º°]|cuarto\b))/i;
  var PAIS_DE_EMOJI = { ar: ['ARG', 'ARGENTINA'], bo: ['BOL', 'BOLIVIA'], br: ['BRA', 'BRASIL', 'BRAZIL'],
    cl: ['CHI', 'CHL', 'CHILE'], co: ['COL', 'COLOMBIA'], cr: ['CRC', 'CRI', 'COSTARICA'], cu: ['CUB', 'CUBA'],
    do: ['DOM', 'DOMINICANA', 'REPUBLICADOMINICANA', 'REPDOM'], ec: ['ECU', 'ECUADOR'],
    es: ['ESP', 'ESPANA', 'SPAIN'], gt: ['GUA', 'GTM', 'GUATEMALA'], hn: ['HON', 'HND', 'HONDURAS'],
    mx: ['MEX', 'MEXICO'], ni: ['NCA', 'NIC', 'NICARAGUA'], pa: ['PAN', 'PANAMA'], pe: ['PER', 'PERU'],
    pr: ['PUR', 'PRI', 'PUERTORICO'], py: ['PAR', 'PRY', 'PARAGUAY'],
    sv: ['SLV', 'ESA', 'ELSALVADOR', 'SALVADOR'], us: ['USA', 'EEUU', 'ESTADOSUNIDOS'],
    uy: ['URU', 'URY', 'URUGUAY'], ve: ['VEN', 'VENEZUELA'] };
  var PAIS = {};
  Object.keys(PAIS_DE_EMOJI).forEach(function (cc) {
    PAIS_DE_EMOJI[cc].forEach(function (n) { PAIS[n] = cc; });
  });
  // `<a:Per:…>` también es un país, salvo las palabras: `escuchar.PALABRAS_PAIS`
  var PALABRAS_PAIS = { PAN: 1, PAR: 1, ESA: 1, VEN: 1, COL: 1, BOL: 1, USA: 1, BRA: 1, CHI: 1, CUB: 1, DOM: 1 };
  // `S E M I F I N A L`, sin lookbehind: el borde de atrás se captura. Ver `escuchar.ESPACIADA`
  var ESPACIADA = /(^|[^\p{L}\p{N}_])((?:\p{L} ){3,}\p{L})(?![\p{L}\p{N}_])/gu;
  // `[<:carts:…>]`, `[👑]`: un marco con sólo emojis es adorno. Ver `escuchar.ADORNO`
  var ADORNO = /\[[ \t]*(?:<a?:\w+:\d+>[ \t]*)+\]|\[[ \t]*[^\x00-\x7F\p{L}\p{N}_\s\[\]⌞⌝]+[ \t]*\]/gu;

  function lineas(t) { return String(t || '').split(/\r\n|[\n\r\u000b\u000c\u001c\u001d\u001e\u0085\u2028\u2029]/); }
  function quitarBordes(s, cs) {
    var a = Array.from(s), i = 0, j = a.length;
    while (i < j && cs.indexOf(a[i]) >= 0) i++;
    while (j > i && cs.indexOf(a[j - 1]) >= 0) j--;
    return a.slice(i, j).join('');
  }
  function bandera(cc) {
    return Array.from(cc.toLowerCase()).map(function (c) {
      return String.fromCodePoint(0x1F1E6 + c.charCodeAt(0) - 97);
    }).join('');
  }

  /* 🌲 `escuchar.PARECIDAS`: las letras de otros alfabetos que imitan a las latinas (las rondas `ᎾᏟᎢᎪᏙᎾᏚ` de EL BOSQUE
     DE ARTEMISA, Snake Rap, 12/10/2026). ⚠️ LA MISMA CADENA que en `escuchar.py` y `avisos.js`: la compara el
     self-check de Python */
  var PARECIDAS = 'ᎠDᎡRᎢTᎥiᎩYᎪAᎫJᎬEᎯAᎳWᎶGᎷMᎸFᎻHᎾOᏀGᏁNᏂhᏃZᏆIᏌUᏏbᏒRᏔWᏕSᏙVᏚSᏞLᏟCᏢPᏦKᏫOᏳGᏴBᏵGᴀAʙBᴄCᴅDᴇEꜰFɢGʜHɪIᴊJᴋKʟLᴍMɴNᴏOᴘPǫQʀRꜱSᴛTᴜUᴠVᴡWʏYᴢZᗩAᗅAᗷBᑕCᗪDᗞDᗴEᖴFᕼHᒍJᒪLᗰMᑎNᑭPᑫQᖇRᔕSᑌUᐯVᗯW᙭XᘔZꓐBꓑPꓓDꓔTꓖGꓗKꓙJꓚCꓜZꓝFꓟMꓠNꓡLꓢSꓣRꓦVꓧHꓪWꓫXꓬYꓮAꓰEꓲIꓳOꓴUАAВBСCЕEЁEНHІIЈJКKМMОOРPЅSТTХXУYҮYИNЯRШWДAЭEаaеeоoрpсcуyхxіiјjѕsԁdԛqԝwӄkиnяrΑAΒBΕEΖZΗHΙIΚKΜMΝNΟOΡPΤTΥYΧXΛAΔAΣEΞEΘOϴOοoνvαaιiκkτtυuϲcϳjβBεeηnρpωwօoսuռnցgզqքpաwհhոnՈUՕOԼLƈcɖdɛeʄfɠgɦhɨiʝjʍmʊuʋvʐzȶt';
  var PARECE = {};
  for (var ip = 0; ip < PARECIDAS.length; ip += 2) PARECE[PARECIDAS[ip]] = PARECIDAS[ip + 1];
  var NEGATIVAS = /[\u{1F150}-\u{1F169}\u{1F170}-\u{1F189}](?:\uFE0F?[\u{1F150}-\u{1F169}\u{1F170}-\u{1F189}])+/gu;
  var ADORNOS = /[\u0305\u0332-\u0338\u033F]/g;

  /* `escuchar.plano()`: las letras de fantasía, en letras comunes. 🏛️ Y las de cuadradito y circulito (la
     ACADEMIA, 04/10/2026: `🄾🄲🅃🄰🅅🄾🅂`), las negativas de a dos o más, y 🌲 las parecidas de otros alfabetos */
  function plano(t) {
    if (!t) return t || '';
    t = String(t).replace(NEGATIVAS, function (run) {
      return Array.from(run.replace(/\uFE0F/g, '')).map(function (ch) {
        var c = ch.codePointAt(0);
        return String.fromCharCode(0x41 + c - (c >= 0x1F170 ? 0x1F170 : 0x1F150));
      }).join('');
    }).replace(ADORNOS, '');
    return Array.from(t).map(function (ch) {
      var c = ch.codePointAt(0);
      if ((c >= 0x1D400 && c <= 0x1D7FF) || (c >= 0xFF01 && c <= 0xFF5E) ||
        (c >= 0x1F130 && c <= 0x1F149) || (c >= 0x24B6 && c <= 0x24E9)) return ch.normalize('NFKD');
      if ((c >= 0xAB70 && c <= 0xABBF) || (c >= 0x13F8 && c <= 0x13FD)) ch = ch.toUpperCase();
      return PARECE[ch] || ch;
    }).join('');
  }

  /* `escuchar.norm()`. 🔍 Con `NORMS` (lo pone `resolver()` mientras lee UNA llave) se acuerda de lo que ya normalizó: el
     parecido del punto 32 normaliza los mismos nombres cientos de veces, y sin esto la página tardaba cinco veces más */
  var NORMS = null;
  function norm(s) {
    var k = String(s || '');
    if (NORMS && NORMS.has(k)) return NORMS.get(k);
    s = k.replace(/<a?:\w+:\d+>/g, '').replace(MENCION, '').replace(CORTO, '');
    s = Array.from(s).filter(function (c) {
      var n = c.codePointAt(0);
      return !(n >= 0x1F000 && n <= 0x1FAFF);
    }).join('');
    s = s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, '');
    if (NORMS) NORMS.set(k, s);
    return s;
  }

  /* `escuchar._sin_marcas()`. 🏛️ Sin el «##» de adelante y con la bandera al final: «## 🇵🇪 SOSA» es
     «SOSA 🇵🇪» (la ACADEMIA, 04/10/2026) */
  /* lo que cuelga del final de un nombre y no es parte de él: `escuchar.COLGADO` */
  var COLGADO = /(?:[ \t]*(?::[ \t]*(?:arrow_\w+|trophy|crown|fire|white_check_mark):|[{}]|\u{1F3C6}\u{FE0F}?|\u{27A1}\u{FE0F}?|\u{2705}))+$/u;
  function sinMarcas(x) {
    x = quitarBordes(String(x).replace(MARCAS, '').replace(/[ \t]*<a?:\w+:\d+>/g, '').split(DICHO).join(''), [' ', '*', '`']);
    // y la cita de Discord: `> Force 🇲🇽` (UFLUC, #804), como `escuchar._sin_marcas()`
    x = x.replace(/^(?:(?:#{1,3}|>{1,3})[ \t]+)+/, '');
    x = x.replace(COLGADO, '') || x;
    // y el emoji de adorno delante del nombre (`💀 Carlosmo`), nunca una bandera: `escuchar._sin_marcas()`
    x = x.replace(EMOJI_ADELANTE, '');
    var m = /^((?:[\u{1F1E6}-\u{1F1FF}]{2}[ \t]*)+)(\S[\s\S]*)$/u.exec(x);
    if (m) {
      // y la misma bandera a los dos lados, una vez: `🇪🇸Rfran🇪🇸` (FVS) es «Rfran🇪🇸» (`escuchar._sin_marcas()`)
      var resto = m[2].replace(/\s+$/, ''), adelante = m[1].replace(/\s/g, '');
      x = resto.slice(-adelante.length) === adelante ? resto : resto + ' ' + adelante;
    }
    return quitarBordes(x, [' ', '*', '`']);
  }

  function paisDelEmoji(todo, nombre) {
    var nom = nombre.normalize('NFKD').replace(/\p{M}/gu, '');
    var partes = nom.split(/[^A-Za-z]+/).filter(Boolean);
    var ks = [partes.join('')].concat(partes);
    for (var i = 0; i < ks.length; i++) {
      var k = ks[i], K = k.toUpperCase();
      if (k && PAIS[K] && (k.length > 3 || k === K || (/^[A-Z][a-z]+$/.test(k) && !PALABRAS_PAIS[K]))) {
        return bandera(PAIS[K]);
      }
    }
    // y el de dos letras, en mayúsculas y solo: `<a:CL:…>`
    if (partes.length === 1 && /^[A-Z]{2}$/.test(partes[0]) && PAIS_DE_EMOJI[partes[0].toLowerCase()]) {
      return bandera(partes[0].toLowerCase());
    }
    return todo;
  }

  /* `escuchar._sin_espaciar()`: `[ G R A N - F I N A L]` -> `[ GRAN - FINAL]`, si así se lee una ronda. 🥉 Y el
     tercer puesto cuenta como ronda: `🥉 T E R C E R   P U E S T O 🥉` (DDS, #581, 27/10/2026) */
  function sinEspaciar(l) {
    var j = l.replace(ESPACIADA, function (_m, a, x) { return a + x.replace(/ /g, ''); });
    var ronda = function (x) { return buscarRonda(x) || TERCER_ENC.test(x); };
    return j !== l && ronda(j) && !ronda(l) ? j : l;
  }

  /* `escuchar._equipo_con_x()`: `Nemi x presagio x dantedelux🇦🇷 🇦🇷 🇦🇷` -> `Nemi + presagio + dantedelux…` (PRITTY
     FREE, FFA, 07/10/2026). Sólo con una bandera por cada uno, como mínimo: una «x» suelta puede ser parte de un nombre */
  function equipoConX(s) {
    if (/[+,\/&]/.test(s)) return s;
    var partes = s.split(/[ \t]+[xX][ \t]+/).filter(function (p) { return p.trim(); });
    if (partes.length < 2 || (s.match(new RegExp(BANDERA + '{2}', 'gu')) || []).length < partes.length) return s;
    return s.replace(/[ \t]+[xX][ \t]+/g, ' + ');
  }

  function equipoDeBanderas(s) {
    if ((s.match(new RegExp(BANDERA + '{2}', 'gu')) || []).length < 2 || /[+,\/]/.test(s)) return s;
    // y dos pedazos con letras, no dos banderas: `🇨🇱 Joaco 🇨🇱` es UNA persona (`escuchar._equipo_de_banderas()`)
    if (s.split(new RegExp(BANDERA + '{2}', 'u')).filter(function (p) { return /[\p{L}\p{N}]/u.test(p); }).length < 2) return s;
    s = s.replace(new RegExp('(' + BANDERA + ')(' + MD + ')[ \\t]*&[ \\t]*(?=' + MD + '[\\p{L}\\p{N}_])', 'gu'),
      '$1$2 + ');
    // y el guion con espacios entre dos nombres con bandera: `Eliot🇲🇽 - Respawm🇭🇳` (MULTIVERSE, FFA)
    s = s.replace(new RegExp('(' + BANDERA + ')(' + MD + ')[ \\t]+[-–—][ \\t]+(?=' + MD + '[\\p{L}\\p{N}_])', 'gu'),
      '$1$2 + ');
    s = s.replace(new RegExp('(' + BANDERA + ')(' + MD + ')[ \\t]+(?=' + MD + '[\\p{L}\\p{N}_])', 'gu'),
      '$1$2 + ');
    // 🤝 y la «y» del último (CH, #784: `… Y DREXX🇵🇪`): `escuchar._equipo_de_banderas()`
    return s.replace(/(\+[ \t]*)y[ \t]+(?=[\p{L}\p{N}])/giu, '$1');
  }
  /* `escuchar._equipo_con_ys()`: `Prosu y colesito y bloody` (FVS, #771), con dos «y» o más y de a una o dos palabras */
  var Y_VARIAS = /^[ \t]*\S+(?:[ \t]+(?!y[ \t])\S+)?(?:[ \t]+y[ \t]+(?!y[ \t])\S+(?:[ \t]+(?!y[ \t])\S+)?){2,}[ \t]*$/iu;
  function equipoConYs(s) { return Y_VARIAS.test(s) && !/[+,\/&]/.test(s) ? s.replace(/[ \t]+y[ \t]+/gi, ' + ') : s; }

  /* `escuchar._podio_con_medallas()`: `🏆 |X` del pie de la llave, como `CAMPEÓN: X` (y 🥈, 🥉 igual). Sólo debajo
     de la última batalla y sólo el puesto que la llave no escribe ya con palabras (ONE PIECE, FFA, 30/09/2026) */
  /* 👑 y la corona, como `escuchar.CORONA` (punto 24 de la auditoría del 19/11/2026): FAT BATTLES PALOOZA EDICIÓN
     HALOWEEN (ACAD, #617, 31/10/2026) cierra con «# 👑 MILO 🇲🇽» y ELITE FESTIVAL VOL. 1 (#630) con «# 👑CARLOS👑».
     ⚠️ Sólo nombrando a un finalista (`coronaDeFinalista()`): en 47 de los 49 mensajes de llaves que la traen es adorno
     («👑 ••• FINAL ••• 👑», y abajo de la final de DDF «👑 ¡QUE COMIENCE LA BATALLA! 👑»). 🔴 Y nunca «gana el lado con
     la 👑 pegada»: «Vilca🇵🇪👑» la lleva en todas las rondas y perdió la final (FDS, #525) */
  var CORONA = '\u{1F451}';
  var MEDALLA_PODIO = { '\u{1F3C6}': 'CAMPEÓN', '\u{1F947}': 'CAMPEÓN', '\u{1F396}': 'CAMPEÓN', '\u{1F451}': 'CAMPEÓN', '\u{1F948}': 'SUBCAMPEÓN', '\u{1F949}': '3ER PUESTO' };
  var PUNTAS_PODIO = Array.from(' .·▪️*_`:-–—️|┋');
  /* `escuchar.CONTEO_PODIO`: «🏆 8 PARTICIPANTES» al pie cuenta, no es el campeón (Backtime, FFA, 25/11/2026) */
  var CONTEO_PODIO = /^\d{1,3}\s+(?:participantes|clasificad[oa]s|jugadores|inscrit[oa]s|cupos|competidores|raperos|batallas|mcs?)\b/i;
  /* 👑 `escuchar._corona_de_finalista()`: el mismo nombre para `norm()` que uno de la última batalla, o la misma
     mención. Sin parecidos: un alias distinto queda como hoy, sin campeón */
  function coronaDeFinalista(resto, lados) {
    var k = norm(resto), ms = mencionesDe(resto);
    return lados.some(function (n) {
      return (k && k === norm(n)) || mencionesDe(n).some(function (d) { return ms.indexOf(d) >= 0; });
    });
  }
  // con la aclaración entre paréntesis: `3ER LUGAR (3ER PUESTO):` (`escuchar.TERCERO`, 19 CUP de DDF)
  // y con guion, `TERCER-PUESTO: Ortiz🇪🇸` (18/11/2026): Python lo lee desde el 14/10 y esta copia no lo había traído
  // 🥉 y sin `\b` adelante del 3, como `escuchar.TERCERO` (allá con lookbehind; acá lo de adelante va en el match):
  // `**__3ER PUESTO:__** Soul B 🇨🇱` (LKR, ALL VALLEY, #650, 15/11/2026) no tiene borde de palabra entre el subrayado y el 3
  var TERCERO = /(?:(?:^|[^\p{L}\p{N}])3\s*(?:ER|RO)|TERC?ER)[\s-]*(?:PUESTO|LUGAR)(?:[ \t]*\([^)\n]*\))?\s*:?\s*[*_`~|]*\s*([^\n]{1,80})/iu;
  /* 🥉 `escuchar.FORMATO_RONDA`: `TERCER LUGAR | 4x4 - 4 entradas` y el `No hubo` (FDS, #653 y #519) no nombran al 3.º */
  var FORMATO_RONDA = /^\W*(?:\d+\s*[x×]\s*\d+(?![\p{L}\p{N}])|no\s+hubo\b)/iu;
  /* 🥉 `escuchar._encabezado_tercero()`: sin dos puntos y con una batalla abajo —aunque no tenga «vs»: `》 [ dante ]
     [ criz ]`, DDS, #616— es el título de la ronda, no el podio (`# 🇪🇨 LA CREW ••• TERCER LUGAR ••• LA CREW 🇻🇪`, ACAD,
     #623, 07/11/2026) */
  function encabezadoTercero(texto, m) {
    if (/[:：]/.test(m[0].slice(0, m[0].length - m[1].length))) return false;
    var fin = texto.indexOf('\n', m.index + 1);
    if (fin < 0) return false;
    var sig = texto.slice(fin + 1).split('\n').filter(function (x) { return x.trim(); })[0] || '';
    return nombresDeLinea(sig).length > 0;
  }
  /* 🥉 `escuchar._terceros_del_podio()`: los `3ER PUESTO: X` que nombran a alguien, en orden. Ni el encabezado con su
     batalla abajo, ni el formato, ni el título con adorno: con ellos el `🥉 [ sosa ]` del pie no se leía (FDS, #529) */
  function tercerosDelPodio(texto) {
    var re = new RegExp(TERCERO.source, 'giu'), m, out = [];
    texto = String(texto || '');
    while ((m = re.exec(texto))) {
      var g = m[1];
      if (!(norm(g.replace(/<@!?\d+>/g, '')) || /<@!?\d+>/.test(g)) || SEP.test(g) || FORMATO_RONDA.test(g)) continue;
      if (encabezadoTercero(texto, m)) continue;
      out.push(m);
    }
    return out;
  }
  function hayCampeon(texto) {
    var re = /(SUB[\s\-]?)?(?:CAMPE[OÓ]N|\b(?:1\s*(?:ER|RO)|PRIMER)\s+(?:PUESTO|LUGAR))\s*:?\s*[*_`~|┋]*\s*([^\n]{1,60})/gi, m;
    while ((m = re.exec(texto))) { if (!m[1]) return true; }
    return false;
  }
  /* 🥉 `escuchar._podio_partido()`: `SUBCAMPEÓN: ABRAHAM 🥉 | VILCA` en dos renglones (DDS, #578), si antes de la
     medalla ya hay un puesto con su nombre: `SUBCAMPEÓN 🥈: X` es una etiqueta con su medalla */
  function podioPartido(l) {
    var m = /[ \t]+(?=[\u{1F948}\u{1F949}][ \t]*[|:┋])/u.exec(l);
    if (!m) return l;
    var antes = l.slice(0, m.index);
    if (!norm(lineaCampeon(antes) || lineaSubcampeon(antes))) return l;
    return antes + '\n' + l.slice(m.index + m[0].length);
  }
  function podioConMedallas(ls) {
    var ult = -1;
    ls.forEach(function (l, i) { if (CONTRA.test(l) && nombresDeLinea(l).length) ult = i; });
    if (ult < 0) return ls;
    var todo = ls.join('\n');
    // 🥉 el 3.º «ya escrito» es el que nombra a alguien, no el encabezado `TERCER LUGAR |` (FDS, #529): `tercerosDelPodio()`
    var ya = { 'CAMPEÓN': hayCampeon(todo), 'SUBCAMPEÓN': !!lineaSubcampeon(todo), '3ER PUESTO': tercerosDelPodio(todo).length > 0 };
    for (var i = ult + 1; i < ls.length; i++) {
      var s = ls[i].trim().replace(/^[>#*_ ]+/, '');
      var c = Array.from(s)[0], et = c && MEDALLA_PODIO[c];
      if (!et || ya[et] || PODIO.test(s) || buscarRonda(s) || CONTRA.test(s)) continue;
      // la misma medalla a los dos lados es el marco: «# 👑CARLOS👑» (ACAD, #630)
      var resto = sinMarcas(quitarBordes(s.slice(c.length), PUNTAS_PODIO.concat([c])));
      MENCION.lastIndex = 0;
      if (!(norm(resto) || MENCION.test(resto)) || CONTEO_PODIO.test(resto)) continue;
      if (c === CORONA && !coronaDeFinalista(resto, nombresDeLinea(ls[ult]))) continue;
      ls[i] = et + ': ' + resto;
      ya[et] = true;
    }
    return ls;
  }

  /* ── 🏁 LO QUE LA LLAVE DICE EN EL MISMO RENGLÓN (19/12/2026) ─────────────────────────────────────────────────────────
     Las gemelas de `_titulo_con_vs()`, `_dos_batallas()`, `_sin_codigos()`, `_quien_gano_en_el_renglon()`, `_renglones()` y
     `_podio_sin_campeon()` de `escuchar.py`: ahí está de qué llave salió cada una. Atadas por `bot/llaves_casos.json` */
  function tituloConVs(l) {
    if (!SEP.test(l) || !(buscarRonda(l) || TERCER_ENC.test(l))) return l;
    var con = l.split(SEP_G).filter(function (x) { return norm(x); });
    if (con.length !== 1) return l;
    var r = buscarRonda(con[0]), m = r || TERCER_ENC.exec(con[0]);
    if (!m || norm(con[0].slice(0, m.index) + con[0].slice(m.index + m[0].length))) return l;
    return l.replace(SEP_G, '').replace(/\s+$/, '');
  }
  function dosBatallas(l) {
    var ms = [], re = new RegExp(SEP_G.source, SEP_G.flags), m, desde = 0, cuantos = [], cortes = [];
    while ((m = re.exec(l))) ms.push([m.index, m.index + m[0].length]);
    ms.concat([null]).forEach(function (x) {
      var fin = x ? x[0] : l.length, r2 = new RegExp(MARCO_LLENO.source, MARCO_LLENO.flags), q, n = [];
      var ped = l.slice(desde, fin);
      while ((q = r2.exec(ped))) n.push(desde + q.index + q[0].length);
      cuantos.push(n.length);
      if (n.length === 2) cortes.push(n[0]);
      desde = x ? x[1] : fin;
    });
    if (cuantos.length < 3 || cuantos[0] !== 1 || cuantos[cuantos.length - 1] !== 1 || cuantos.indexOf(2) < 0 ||
        cuantos.some(function (x) { return x !== 1 && x !== 2; })) return [l];
    var tam = [], cur = 1;
    cuantos.slice(1).forEach(function (x) { cur++; if (x === 2) { tam.push(cur); cur = 1; } });
    tam.push(cur);
    if (tam.some(function (x) { return x !== tam[0]; })) return [l];
    var out = [], a = 0;
    cortes.forEach(function (c) { out.push(l.slice(a, c)); a = c; });
    return out.concat([l.slice(a).replace(/^\s+/, '')]);
  }
  function sinCodigos(l) {
    l = l.replace(/^([ \t>*_]*)\d{1,2}\.(?=\p{L}{2})/u, '$1').replace(ETIQ_CRUCE, '$1').replace(/[ \t]*\([^()\n]*r[eé]plica[^()\n]*\)/giu, '');
    // 🧩 «Ganador (Jaber 🇪🇸)»: el casillero que ya dice quién lo llenó (`CASILLERO_LLENO` de escuchar.py; WOF, 19/12/2026)
    l = l.replace(CASILLERO_LLENO, function (_m, a, b) { return a + b.trim(); }).replace(CASILLERO_CON_NOMBRE, '$1');
    var sin = l.replace(COD_CRUCE, '');
    if (sin === l) return l;
    return !/[\[⌞]/.test(sin) && sin.split(SEP_G).every(function (x) { return /[\p{L}\p{N}]/u.test(x); }) ? sin : l;
  }
  function ladoDicho(dicho, lados) {
    var k = norm(dicho);
    if (!k) return null;
    var ig = lados.filter(function (n) { return norm(n) === k; });
    if (ig.length === 1) return ig[0];
    var pa = lados.filter(function (n) { return parecidoNombre(dicho, [n]) !== null; });
    return pa.length === 1 && !ig.length ? pa[0] : null;
  }
  function enNegrita(seg, dicho) {
    if (seg.indexOf('**') >= 0) return seg;
    var d = dicho ? DICHO : '';
    if ((seg.match(MARCO_LLENO) || []).length === 1) {
      return seg.replace(/([\[⌞])[ \t]*([^\[\]⌞⌝\n]*[\p{L}\p{N}][^\[\]⌞⌝\n]*?)[ \t]*([\]⌝])/u, '$1**' + d + '$2**$3');
    }
    var m = /^([ \t>*_•·▪️\-–—#]*)(.*?)([ \t]*)$/u.exec(seg);
    return m[1] + '**' + d + m[2] + '**' + m[3];
  }
  function quienGanoEnElRenglon(l) {
    var ms = [], re = new RegExp(SEP_G.source, SEP_G.flags), m;
    while ((m = re.exec(l))) ms.push([m.index + m[0].length, m[0]]);
    if (!ms.length) return [l, null];
    var dicho = '', fin = ms[ms.length - 1][0], cola = l.slice(fin);
    var f = COLA_FLECHA.exec(cola), g = COLA_IGUAL.exec(cola);
    var en = null;
    if (f) en = [f.index, f[1]];
    // ⚠️ `i`: dónde empiezan los espacios de antes del `=`, como el `[ \t]*` de Python
    if (g) {
      var ig = g.index + (g[1] === ' ' || g[1] === '\t' ? 0 : 1);
      while (ig > 0 && /[ \t]/.test(cola.charAt(ig - 1))) ig--;
      if (!en || ig < en[0]) en = [ig, g[2]];
    }
    if (en && /[\p{L}\p{N}]/u.test(cola.slice(0, en[0]))) {
      dicho = en[1].replace(/\([^()\n]*\)?/g, ' ').replace(/[\[\]⌞⌝]/g, ' ');
      dicho = sinMarcas(quitarBordes(dicho.replace(DICHO_PAL, ''), PUNTAS_PODIO));
      l = l.slice(0, fin) + cola.slice(0, en[0]).replace(/\s+$/, '');
    }
    var conPalabras = !!(dicho && norm(dicho)), tr = [], rt = new RegExp(TROFEO_LADO.source, TROFEO_LADO.flags);
    while ((m = rt.exec(l))) tr.push(m[2]);
    if (tr.length) {
      l = l.replace(TROFEO_LADO, '$1$2$3');
      if (!dicho && tr.length === 1) dicho = sinMarcas(tr[0]);
    }
    var lados = dicho ? nombresDeLinea(l) : [];
    var gan = lados.length >= 2 ? ladoDicho(dicho, lados) : null;
    if (gan === null) return [l, null];
    var segs = l.split(SEP_G);
    if (segs.length === lados.length) {
      var i = lados.indexOf(gan);
      segs[i] = enNegrita(segs[i], conPalabras);
      l = segs[0] + ms.map(function (x, j) { return x[1] + segs[j + 1]; }).join('');
    }
    return [l, gan];
  }
  function esLaFinal(m) { return nombreDeRonda(m[0]) === 'FINAL'; }
  function renglones(ls) {
    var out = [], final = false, camp = null;
    ls.forEach(function (l0) {
      l0 = tituloConVs(l0);
      if (!SEP.test(l0)) {
        var m = buscarRonda(l0);
        if (m) final = esLaFinal(m);
        else if (TERCER_ENC.test(l0)) final = false;
        out.push(l0);
        return;
      }
      dosBatallas(l0).forEach(function (l) {
        var r = quienGanoEnElRenglon(sinCodigos(l));
        out.push(r[0]);
        if (final && r[1]) camp = [out.length, r[1]];
      });
    });
    if (camp && !hayCampeon(out.join('\n'))) out.splice(camp[0], 0, 'CAMPEÓN: ' + camp[1]);
    return out;
  }
  function esFinalista(resto, lados) {
    var junta = function (x) { return norm(String(x || '').replace(HISTORIA, '')).replace(/(.)\1+/g, '$1'); };
    var k = junta(resto), e = equipo(resto);
    return coronaDeFinalista(resto, lados) || (!!k && lados.some(function (n) { return k === junta(n); })) ||
      (!!e.length && lados.some(function (n) { return mismos(e, equipo(n)); }));
  }
  function podioSinCampeon(ls, junto) {
    if (hayCampeon(ls.join('\n')) || !ls.some(function (l) { return l.indexOf(CORONA) >= 0 || PODIO_SUELTO.test(l); })) return ls;
    var ifin = -1, final = false;
    ls.forEach(function (l, i) {
      var ns = nombresDeLinea(l), m = buscarRonda(l);
      if (m && !ns.length) final = esLaFinal(m);
      else if (CONTRA.test(l) && ns.length >= 2 && (final || (m && esLaFinal(m)))) ifin = i;
    });
    if (ifin < 0) {
      // la final escrita en tres renglones («ojos» / «vs» / «player», WOF)
      var jl = junto ? ls : unirContinuadas(ls.join('\n')).split('\n');
      return jl.length < ls.length ? podioSinCampeon(jl, true) : ls;
    }
    var lados = nombresDeLinea(ls[ifin]), out = ls.slice(), puesto = false;
    var bordes = PUNTAS_PODIO.concat([CORONA, '\u{1F3C6}', '\u{1F947}']);
    for (var i = ifin + 1; i < out.length; i++) {
      var p = PODIO_SUELTO.exec(out[i]);
      if (!p || CONTRA.test(out[i])) continue;
      var et = p[1] ? 'CAMPEÓN' : p[2] ? 'SUBCAMPEÓN' : '3ER PUESTO', j = i;
      var resto = sinMarcas(quitarBordes(p[4], bordes));
      if (!norm(resto) && p[1] && /^g/i.test(p[1])) {
        for (j = i + 1; j < out.length && !out[j].trim(); j++) { /* el renglón de abajo */ }
        if (j >= out.length) j = i;
        resto = j > i ? sinMarcas(quitarBordes(out[j], bordes)) : '';
      }
      if (et === 'CAMPEÓN' && !puesto && norm(resto) && esFinalista(resto, lados)) {
        out.splice(i, j - i + 1, 'CAMPEÓN: ' + resto);
        puesto = true;
      } else if (puesto && et !== 'CAMPEÓN' && norm(resto) && (et === '3ER PUESTO' || esFinalista(resto, lados))) {
        out[i] = et + ': ' + resto;
      }
    }
    if (!puesto) {
      var con = lados.filter(function (n) { return n.indexOf(CORONA) >= 0; });
      var antes = ls.some(function (l, k) { return k !== ifin && CONTRA.test(l) && l.indexOf(CORONA) >= 0; });
      if (con.length === 1 && !antes) out.splice(ifin + 1, 0, 'CAMPEÓN: ' + con[0].split(CORONA).join('').trim());
    }
    return out;
  }

  /* `escuchar.traducir()`: los dialectos de los otros servidores */
  /* 📦 el dialecto de caja de FMS Ceuta: `escuchar._caja()` (cada batalla en tres renglones dentro de un marco de
     `┃ ┣━━┫`), sólo si tres renglones o más empiezan con `┃`, `║` o `│` */
  var CAJA = /[\u2500-\u257F]/;
  var MARCO_SIN_CERRAR = /^[ \t]*⌞[^⌞⌝\n]*[\p{L}\p{N}][^⌞⌝\n]*⌝[ \t]*[^\p{L}\p{N}_\s⌞⌝]{1,4}[ \t]*⌞[^⌞⌝\n]*[\p{L}\p{N}][^⌞⌝\n]*$/u;
  var CAJA_CUPO = /^(?:participante|jugador|competidor|rapero|finalista|ganador|perdedor)\b[\w \t]{0,20}?#?[ \t]*\d{1,2}$/i;
  function caja(texto) {
    if ((texto.match(/^[ \t]*[┃║│]/gm) || []).length < 3) return texto;
    return texto.split('\n').map(function (l) {
      if (!CAJA.test(l)) return l;
      var s = l.replace(/[\u2500-\u257F]/g, ' ').replace(/[ \t]{2,}/g, ' ').trim()
        .replace(/^[\u2460-\u24FF\u2776-\u2793]\s*/, '');
      var letras = s.replace(/[^\p{L}\p{N}]/gu, '');
      return letras.toUpperCase() === 'VS' || (!letras && s.indexOf('🆚') >= 0) ? '🆚' : letras && !CAJA_CUPO.test(s) ? s : '';
    }).join('\n');
  }

  /* 🔢 el dialecto de LKR (22/11/2026): `escuchar._numeradas()`, `_ronda_pegada()` y `_enfrentamiento()`, las tres
     iguales. El número suelto de cada batalla (`1    MC GLOCK 🆚 MOLUSCO`), la final pegada a su título (`FINAL MOLUSCO🇦🇷
     VS SOUL B🇨🇱`) y «# Enfrentamiento» de título de la primera ronda */
  var NUM_SUELTO = /^([ \t>*_#]*)(\d{1,2})[ \t]+(?!🆚|vs\b)(?=\S)/i;
  var CONTRA_T = /🆚|<a?:VSF?:\d+>|:vsf?:|\bvs\.?\b|\bversus\b/i;
  var DOS_PUNTOS_SUELTOS = /^((?:[\u{1F1E6}-\u{1F1FF}]{2})?)[ \t]*[:：][ \t]*/u;
  function numeradas(t) {
    var ls = t.split('\n'), tira = [], esperado = 0;
    function cerrar() {
      if (tira.length >= 2) {
        tira.forEach(function (x) {
          var resto = ls[x[0]].slice(x[1][0].length).replace(DOS_PUNTOS_SUELTOS, '$1 ').replace(/^\s+/, '');
          ls[x[0]] = x[1][1] + resto;
        });
      }
      tira = [];
    }
    for (var i = 0; i < ls.length; i++) {
      var l = ls[i];
      if (!l.trim()) continue;
      var m = CONTRA_T.test(l) ? NUM_SUELTO.exec(l) : null;
      var n = m ? parseInt(m[2], 10) : 0;
      if (m && n === esperado + 1 && tira.length) { tira.push([i, m]); esperado = n; continue; }
      cerrar();
      if (m && n === 1) { tira = [[i, m]]; esperado = 1; } else { esperado = 0; }
    }
    cerrar();
    return ls.join('\n');
  }
  // 🏆 con un emoji de adorno adelante también: «🏆 FINAL Panchok 🇨🇱  🆚 1200 🇨🇱» (WOF, 30/12/2026). Ver `escuchar.RONDA_PEGADA`
  var RONDA_PEGADA = new RegExp('^((?:[ \\t>*_#]|[' + EMOJI_ETIQUETA + '])*)(GRAN[ \\t]+FINAL|SEMI[ \\t]*-?[ \\t]*FINAL(?:ES)?|SEMIS?|' +
    'CUARTOS(?:[ \\t]+DE[ \\t]+FINAL)?|OCTAVOS|TERCER[ \\t]+LUGAR|FINAL)[ \\t]+(?=\\S)(?![:：\\-–])(.*)$', 'iu');
  function ladoN(x) { return String(x || '').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g, ''); }
  function rondaPegada(t) {
    var ls = t.split('\n'), vistos = new Set();
    for (var i = 0; i < ls.length; i++) {
      var l = ls[i];
      if (!CONTRA_T.test(l)) continue;
      var m = RONDA_PEGADA.exec(l);
      var lados = m ? m[3].split(CONTRA_T).map(ladoN) : [];
      if (m && lados.length >= 2 && lados.every(function (x) { return x && vistos.has(x); })) {
        ls[i] = m[1] + m[2] + '\n' + m[3];
        continue;
      }
      l.split(CONTRA_T).forEach(function (x) { vistos.add(ladoN(x)); });
    }
    return ls.join('\n');
  }
  var ENFRENTA_ENC = /^[^\p{L}\p{N}]*enfrentamientos?[^\p{L}\p{N}]*$/iu;
  var RONDA_POR_BATALLAS = { 16: 'DIECISEISAVOS', 8: 'OCTAVOS', 4: 'CUARTOS', 2: 'SEMIFINALES' };
  function enfrentamiento(t) {
    if (buscarRonda(t)) return t;
    var ls = t.split('\n'), encs = [];
    ls.forEach(function (l, i) { if (ENFRENTA_ENC.test(l.trim())) encs.push(i); });
    if (encs.length !== 1) return t;
    var n = 0;
    for (var i = encs[0] + 1; i < ls.length; i++) {
      if (!ls[i].trim()) continue;
      if (!CONTRA_T.test(ls[i])) break;
      n++;
    }
    if (RONDA_POR_BATALLAS[n]) ls[encs[0]] = RONDA_POR_BATALLAS[n];
    return ls.join('\n');
  }

  /* 👯 «Dupla 4 (A & B)», «(A & B)» y «Dupla 4» solo (PUERTAS TORCIDAS, WOF, #841, 25/12/2026): los integrantes en vez del
   * marcador. Las razones, en `escuchar._duplas_numeradas()`; las dos dan lo mismo sobre `bot/llaves_casos.json` */
  var NUM_EQUIPO = '(?:duplas?|d[uú]os?|parejas?|equipos?|teams?|bandos?|tr[ií]os?)[ \\t]*(?:n[°º][ \\t]*)?#?[ \\t]*(\\d{1,2})(?![\\p{L}\\p{N}])';
  var NUM_INICIO = new RegExp('^[ \\t]*' + NUM_EQUIPO + '[ \\t]*[:：]?[ \\t]*', 'iu');
  var NUM_QUIENES = new RegExp('^[^\\p{L}\\p{N}_\\n(\\[⌞]*' + NUM_EQUIPO + '[ \\t]*[:：.)\\-–—=][ \\t]*(\\S.*)$', 'iu');
  var PUNTAS_LADO = /^([\s*_~`>#•·▪\-–—]*)([\s\S]*?)([\s*_~`\-–—]*)$/;
  var PODIO_DOS_PUNTOS = /^([^:：\n]*(?:campe[oó]n|ganador|puesto|lugar|finalista)[^:：\n]*[:：][ \t]*)(\S.*)$/i;
  function entreParentesis(s) {
    s = s.trim();
    if (s.charAt(0) !== '(' || s.charAt(s.length - 1) !== ')') return null;
    var hondo = 0;
    for (var i = 0; i < s.length; i++) {
      hondo += (s.charAt(i) === '(' ? 1 : 0) - (s.charAt(i) === ')' ? 1 : 0);
      if (!hondo && i < s.length - 1) return null;
    }
    return hondo ? null : s.slice(1, -1);
  }
  function pareja(s) {
    var ms = s.replace(/\([^()]*\)/g, ' ').split(/[+&]/).map(function (x) { return x.replace(/[ \t]+/g, ' ').trim(); });
    return ms.length > 1 && ms.every(function (x) { return norm(x); }) ? ms.join(' + ') : null;
  }
  function ladoConNumero(s, quienes) {
    var p = PUNTAS_LADO.exec(s), n = null, resto = p[2], m;
    while ((m = NUM_INICIO.exec(resto))) {
      var anterior = n;
      n = m[1]; resto = resto.slice(m[0].length);
      if (anterior && !resto) return null;
    }
    var dentro = entreParentesis(resto);
    var e = dentro !== null ? pareja(dentro) : (n && !resto ? quienes[+n] : null);
    return e ? p[1] + '⌞' + e + '⌝' + p[3] : null;
  }
  function duplasNumeradas(t) {
    var ls = t.split('\n'), quienes = {};
    ls.forEach(function (l) {
      var m = NUM_QUIENES.exec(l);
      if (!m || SEP.test(l)) return;
      var r = PUNTAS_LADO.exec(m[2])[2], dentro = entreParentesis(r), e = pareja(dentro === null ? r : dentro);
      if (e && !quienes[+m[1]]) quienes[+m[1]] = e;
    });
    return ls.map(function (l) {
      if (SEP.test(l)) {
        var lados = l.split(SEP_G), nuevos = lados.map(function (x) { return ladoConNumero(x, quienes); });
        if (!nuevos.some(Boolean)) return l;
        return nuevos.map(function (n, i) {
          if (n) return n;
          var x = lados[i];
          if (/[⌞\[]/.test(x) || !norm(x)) return x;
          var q = PUNTAS_LADO.exec(x);
          return q[1] + '⌞' + q[2] + '⌝' + q[3];
        }).join(' 🆚 ');
      }
      var m = PODIO_DOS_PUNTOS.exec(l), n = m ? ladoConNumero(m[2], quienes) : null;
      return n ? m[1] + n : l;
    }).join('\n');
  }

  function traducir(texto) {
    if (!texto) return texto || '';
    // 👻 los caracteres invisibles que copia el teléfono: `escuchar.INVISIBLES`
    // y la tilde suelta junto a su letra: «𝓒𝓪𝓶𝓹𝓮𝓸́𝓷» (ACAD, #798)
    texto = caja(texto.replace(/[\u200B\u2060\uFEFF]/g, '').normalize('NFC'));
    // 🏁 el tercer puesto con otro nombre y la final en un solo renglón (19/12/2026)
    texto = texto.replace(FINAL_BRONCE, 'TERCER LUGAR').replace(FINAL_EN_MEDIO, 'FINAL\n$1 vs $2');
    // 🔢 el dialecto de LKR: ver `numeradas()`
    texto = enfrentamiento(rondaPegada(numeradas(texto)));
    // el emoji entre dos `<>` de más (DIMENSIÓN DEL FREESTYLE)
    var t = texto.replace(/<(<a?:\w+:\d+>)>/g, '$1');
    // «MATCH 1: P vs L»: `escuchar.MATCH_N`
    t = t.replace(/^([ \t>*_▪️•·-]*)(?:MATCH|PARTIDA|PARTIDO|COMBATE|ENFRENTAMIENTO|CRUCE|GAME)[ \t]*#?[ \t]*\d{1,3}[ \t]*[:.)\-–—][ \t]*/gim, '$1');
    t = t.split('\n').map(function (l) { return CON_MARCO.test(l) ? l : l.replace(VS_ANIMADO, ' 🆚 '); }).join('\n');
    t = t.replace(VS_PROPIO, ' 🆚 ');
    // 🏛️ la RED BULL CREW de la ACADEMIA: el VS como texto, sin los marcos 〘〙 mal anidados ni la viñeta ➢
    t = t.replace(VS_TEXTO, function (m, off, s) { return pegado(s, off) ? m : ' 🆚 '; })
      .replace(/([\u{1F1E6}-\u{1F1FF}])v?vs(?=[\p{L}\p{N}])/giu, '$1 🆚 ')
      .replace(SIN_EDITAR, '$1 ').replace(SIN_EDITAR_M, '$1 ')
      .split('\n').map(vsPegado).join('\n')
      .replace(/[〘〙]/g, ' ').replace(/^[ \t]*[➢➤]+[ \t]*/gm, '');
    t = t.split('\n').map(vsDeVineta).join('\n');
    t = t.replace(/<a?:(\w+):\d+>/g, paisDelEmoji);
    t = t.replace(/:flag_([a-z]{2}):/g, function (_m, cc) { return bandera(cc); });
    t = t.split('\n').map(sinEspaciar).join('\n');
    t = t.replace(PODIO_PALABRA, function (m, a, p, z, off, s) {
      // `<:PrimerPuesto:123>` o `:PrimerPuesto:` como texto, nunca a medias ni pegado a una palabra
      if (!!a !== !!z || (!a && (pegado(s, off) || /\d/.test(s.charAt(off + m.length))))) return m;
      return ' ' + { p: '1ER', s: '2DO', t: '3ER' }[p.charAt(0).toLowerCase()] + ' PUESTO: ';
    });
    t = t.replace(PODIO_PROPIO, function (_m, n) {
      return ' ' + { '1': '1ER', '2': '2DO', '3': '3ER' }[n] + ' PUESTO: ';
    });
    t = t.replace(PODIO_TEXTO, function (m, n, off, s) {
      return pegado(s, off) ? m : ' ' + { '1': '1ER', '2': '2DO', '3': '3ER' }[n] + ' PUESTO: ';
    });
    t = t.replace(/[『「〈][ \t]*(\d(?:ER|DO) PUESTO:)[ \t]*[』」〉]/g, '$1');
    t = t.replace(new RegExp(MD + '[「〈][ \\t]*', 'g'), '⌞');
    t = t.replace(new RegExp('[ \\t]*[」〉]' + MD, 'g'), '⌝');
    // `『x』` en par y sin comerse el negrito; el suelto es un tipeo; y el marco de puro emoji, adorno
    t = t.replace(/『[ \t]*([^『』\n]*?)[ \t]*』/g, '⌞$1⌝');
    t = t.replace(/[『』]/g, '');
    t = t.replace(ADORNO, '');
    // y las llaves `{x}` de Urban Freestyle, sólo en par: ver `escuchar.traducir()`
    t = t.replace(/\{[ \t]*([^{}\n]*?)[ \t]*\}/g, '⌞$1⌝');
    // 🐍 y `(< x >)` con ⚔️ en el medio (Snake Rap, 07/10/2026), nunca una mención; la espada sólo entre dos marcos
    t = t.replace(/\([ \t]*<(?![@#:])[ \t]*([^<>()\n]*?)[ \t]*>[ \t]*\)/g, '⌞$1⌝');
    // y los parecidos que todavía no aparecieron: ver `MARCOS_MAS` y `VS_ENTRE_EMOJI`/`VS_ENTRE_PALABRA`
    MARCOS_MAS.forEach(function (p) {
      var a = p[0], c = p[1];
      t = t.replace(new RegExp(a + '[ \\t]*([^' + a + c + '\\n]*?[\\p{L}\\p{N}][^' + a + c + '\\n]*?)[ \\t]*' + c,
        'gu'), '⌞$1⌝');
    });
    // 🍎 la palabra, con el borde de atrás pedido acá (18/11/2026): pegada a `__` no vale, como en Python
    t = t.replace(new RegExp('([⌝\\]])[ \\t]*(?:' + MD + '[ \\t]*' + VS_ENTRE_EMOJI + '|(?:\\*\\*|__(?=[ \\t]))?[ \\t]*' +
      VS_ENTRE_PALABRA + ')[ \\t]*(?=' + MD + '[ \\t]*[⌞\\[])', 'giu'), '$1 🆚 ');
    t = t.replace(/([⌝\]])[ \t]*<a?:\w+:\d+>[ \t]*\([ \t]*([^()\n]{2,30}?)[ \t]*\)/gu, '$1 🆚 ⌞$2⌝');
    t = t.replace(new RegExp('([⌝\\]])[ \\t]*' + MD + '[ \\t]*(?!<a?:[vV][sS][fF]?:)<a?:\\w+:\\d+>[ \\t]*(?=' +
      MD + '[⌞\\[])', 'gu'), '$1 🆚 ');
    // 🤝 el emoji de vs adentro del segundo corchete separa a un equipo (`escuchar.traducir()`)
    t = t.replace(new RegExp('(\\][ \\t]*🆚[ \\t]*\\[[^\\[\\]\\n]*?' + BANDERA + '{2})[ \\t]*<a?:\\w*[vV][sS]\\w*:\\d+>[ \\t]*(?=\\p{L})',
      'gu'), '$1 - ');
    t = t.replace(/⌞([^⌞⌝\n]{1,80})⌝/gu, function (_m, x) { return '⌞' + equipoDeBanderas(equipoConX(equipoConYs(x))) + '⌝'; });
    t = t.replace(/\[([^\[\]\n]{1,80})\]/gu, function (_m, x) { return '[' + equipoDeBanderas(equipoConX(equipoConYs(x))) + ']'; });
    t = duplasNumeradas(t);
    // 🔧 el `⌝` que falta al final del cruce (FMS Ceuta, 27/10): `escuchar.MARCO_SIN_CERRAR`
    // 🥉 el 2.º y el 3.º en un renglón (`SUBCAMPEÓN: X 🥉 | Y`, DDS, #578): `escuchar._podio_partido()`
    var ls0 = t.split('\n').map(podioPartido).join('\n').split('\n');
    for (var i0 = 0; i0 < ls0.length; i0++) {
      if (!MARCO_SIN_CERRAR.test(ls0[i0])) continue;
      var sig0 = ls0.slice(i0 + 1).find(function (x) { return x.trim(); }) || '';
      if (sig0.replace(/^\s+/, '').charAt(0) === '⌞') ls0[i0] = ls0[i0].replace(/\s+$/, '') + '⌝';
    }
    var ls = podioSinCampeon(podioConMedallas(vsQueFalta(renglones(ls0))));
    for (var i = 0; i < ls.length; i++) {
      var l = ls[i];
      // la medalla sola de encabezado (`# ••• 🥉 •••`): abajo va la batalla por el tercero
      if (l.indexOf('\u{1F949}') >= 0 && !/[\p{L}\p{N}]/u.test(l)) {
        var sg = '';
        for (var j2 = i + 1; j2 < ls.length; j2++) { if (ls[j2].trim()) { sg = ls[j2]; break; } }
        if (nombresDeLinea(sg).length) ls[i] = 'TERCER LUGAR';
        continue;
      }
      var m = TERCER_ENC.exec(l);
      if (!m || buscarRonda(l) || nombresDeLinea(l).length) continue;
      if (/^\s*[:：]\s*[^\s*_`~|]/.test(l.slice(m.index + m[0].length))) continue;
      var sig = '';
      for (var j = i + 1; j < ls.length; j++) { if (ls[j].trim()) { sig = ls[j]; break; } }
      if (nombresDeLinea(sig).length) ls[i] = l.replace(TERCER_ENC, 'TERCER LUGAR');
    }
    return ls.join('\n');
  }

  /* `RONDA.search()`: con los bordes de palabra de Python, que ven las tildes */
  /* `escuchar.RONDA_NUMERADA`: las rondas que se pueden escribir con un título por cruce */
  var RONDA_NUMERADA = ['DIECISEISAVOS', 'OCTAVOS', 'CUARTOS', 'SEMIFINALES'];
  function buscarRonda(l) {
    // ⚠️ el borde de atrás, en la expresión: «SEMI- FINALS» (FFA, MUSSITO, #743, 02/12/2026) es SEMI, y sin él se probaba
    // «SEMI- FINAL», que sigue en «S», y no quedaba ninguna: las semis se sumaban a los cuartos en vivo, y en el ciclo no
    var re = new RegExp('(?:' + RONDA_ALT + ')(?![\\p{L}\\p{N}_])', 'giu'), m;
    while ((m = re.exec(l))) {
      var antes = Array.from(l.slice(0, m.index)).pop() || '';
      var despues = Array.from(l.slice(m.index + m[0].length))[0] || '';
      if (!PALABRA.test(antes) && !PALABRA.test(despues)) return m;
      re.lastIndex = m.index + 1;
    }
    return null;
  }

  function hallar(re, s) {
    var out = [], m;
    re.lastIndex = 0;
    while ((m = re.exec(s))) out.push(m[1]);
    return out;
  }

  /* 🔑 `escuchar.VINETA` y `escuchar._lado_corto_vale()`: el lado de UN carácter, `- L VS LIZENINN` (RED BULL
     COLOMBIA, LKR, #597, 09/11/2026), es una persona si el renglón empieza con una viñeta, hay un solo lado corto,
     todos los demás pedazos del «vs» son nombres y no es una modalidad (`- 1 VS 1`). Sin esto L se caía y con él el
     renglón entero. No sólo letras: «7» es una persona de verdad (FFA, #355 y #462) */
  var VINETA = /^\s*(?:[-–—•·▪▫▸►➢➤◦‣]|\*\s)/;
  function ladoCortoVale(l, segs, lados, cortos) {
    if (cortos.length !== 1 || lados.length !== segs || segs < 2 || !VINETA.test(l)) return false;
    var corto = norm(lados[cortos[0]]);
    var otros = lados.filter(function (_x, i) { return i !== cortos[0]; }).map(function (x) { return norm(x); });
    if (otros.some(function (o) { return o.length < 2; })) return false;
    return !(/^\d$/.test(corto) && otros.some(function (o) { return /^\d/.test(o); }));
  }

  /* `escuchar.nombres_de_linea()` */
  function nombresDeLinea(l) {
    var i, lados, enm, cortos, segs;
    // `[Nombre del equipo (A y B)]` -> `[A + B]` (`escuchar.EQUIPO_NOMBRADO`)
    l = String(l || '').replace(EQUIPO_NOMBRADO, function (m, a, adentro, c) {
      // ⚠️ si lo de afuera tiene su bandera es una persona con sus refuerzos (DW, #670): `escuchar.nombres_de_linea()`
      if (new RegExp(BANDERA + '{2}', 'u').test(m.slice(0, m.lastIndexOf('(' + adentro)))) return m;
      return a + adentro.replace(/\s+(?:y|e)\s+|\s*&\s*/gi, ' + ') + c;
    });
    // la viñeta se mira antes de que la etiqueta del cruce se la lleve (`ladoCortoVale()`)
    var conVineta = l;
    // y la etiqueta del cruce: `• Cruce 1: JULIX vs NUMBER` (`escuchar.ETIQUETA_CRUCE`)
    if (SEP.test(l)) l = l.replace(ETIQUETA_CRUCE, '');
    if (SEP.test(l)) {
      lados = [];
      cortos = [];
      segs = l.split(SEP_G);
      segs.forEach(function (seg) {
        enm = [];
        for (i = 0; i < DELIMS.length; i++) {
          enm = hallar(DELIMS[i], seg).map(function (x) { return x.trim(); }).filter(function (x) { return norm(x); });
          if (enm.length) break;
        }
        if (enm.length >= 2 && enm.some(function (x) { return /[+,&]/.test(x); })) lados = lados.concat(enm);
        else if (enm.length >= 2) lados.push(enm.join(' + '));
        else if (enm.length === 1) lados.push(enm[0]);
        else {
          var t = quitarBordes(seg.replace(/[⌞⌝\[\]]/g, ''),
            [' ', '.', '·', '▪', '️', '♠', '︎', '-', '–', '—', '*', '_', '`']);
          // un equipo se mide por integrante: ver `escuchar.nombres_de_linea()`
          var partes = t.split(/[+&]/).filter(function (p) { return norm(p); });
          if ((partes.length > 1 && partes.every(function (p) { return norm(p).length <= 28; })) ||
              (norm(t).length > 1 && norm(t).length <= 28)) lados.push(t);
          // el lado de un carácter (`- L VS LIZENINN`): se queda sólo si `ladoCortoVale()`
          else if (norm(t).length === 1) { cortos.push(lados.length); lados.push(t); }
        }
      });
      if (cortos.length && !ladoCortoVale(conVineta, segs.length, lados, cortos)) {
        lados = lados.filter(function (_x, k) { return cortos.indexOf(k) < 0; });
      }
      var n = lados.length;
      lados = lados.filter(function (x) { return !VACIO[norm(x)]; });
      if (lados.length >= 2) return lados.map(function (x) { return sinRefuerzos(sinMarcas(x)); });
      if (lados.length < n) return [];
      // un lado y el otro vacío a la vista (`⌞Geoka⌝ 🆚 ⌞⌝`): un cruce que espera rival (`escuchar.nombres_de_linea()`)
      if (lados.length === 1 && /⌞\s*⌝|\[\s*\]/.test(l)) return [sinRefuerzos(sinMarcas(lados[0]))];
    }
    for (i = 0; i < DELIMS.length; i++) {
      // sin nombre no hay lado: el hueco `⌞ + ⌝` o `［ ］` de la plantilla. Una
      // mención sí es alguien, aunque `norm()` la borre (ver `escuchar.py`)
      var hay = hallar(DELIMS[i], l).map(function (x) { return x.trim(); })
        .filter(function (x) { return (norm(x) || /<@!?\d+>/.test(x)) && !VACIO[norm(x)]; });
      if (hay.length >= 2) return hay.map(function (x) { return sinRefuerzos(sinMarcas(x)); });
    }
    return [];
  }

  /* 🔑 `escuchar.sin_refuerzos()`: el refuerzo `(EZE 🇦🇷)` adentro del marco, al
     principio o al final del lado, no es del lado; y la «R» suelta después de la
     bandera (`SIX 🇦🇷 R`) es una marca, no el nombre. ⚠️ Sin lookbehind: un
     iPhone con Safari viejo no lo entiende y se caería la página entera. */
  var REFUERZO_INI = new RegExp('^\\s*[(（][^()（）]*' + BANDERA + '[^()（）]*[)）]\\s*', 'u');
  var REFUERZO_FIN = new RegExp('\\s+[(（][^()（）]*' + BANDERA + '[^()（）]*[)）]\\s*$', 'u');
  var R_SUELTA = new RegExp('(' + BANDERA + ')\\s+R\\s*$', 'u');
  var POKEMON_PEGADO = /\s*[(（]([^()（）]+)[)）]\s*$/;
  var MARCA_PAR = /^\s*(?:\d*\s*[RP]|pok[eé]mon)\s*$/i;
  function sinRefuerzos(lado) {
    var s = String(lado || '').replace(REFUERZO_INI, '').replace(REFUERZO_FIN, '');
    // y el `+` que sumaba al comodín: `YINN 🇲🇦 + (PICHULITAMC 🇦🇷)` (`escuchar.sin_refuerzos()`)
    if (s !== String(lado || '')) s = s.replace(/^\s*[+&,]\s*|\s*[+&,]\s*$/g, '');
    // y el pokémon pegado al final de un EQUIPO: `belleza🇮🇨(SNOW)` (`escuchar.sin_refuerzos()`)
    var pk = POKEMON_PEGADO.exec(s);
    if (pk && /[+&]/.test(s.slice(0, pk.index)) && !MARCA_PAR.test(pk[1])) s = s.slice(0, pk.index).replace(/\s+$/, '');
    s = s.split(/(\s*[+&]\s*)/).map(function (p, i) { return i % 2 ? p : p.replace(R_SUELTA, '$1'); })
      .join('').trim();
    return norm(s) || /<@!?\d+>/.test(s) ? s : String(lado || '');
  }

  /* `escuchar.unir_continuadas()` */
  function unirContinuadas(texto) {
    var abiertas = function (s) { return (s.split('⌞').length - 1) - (s.split('⌝').length - 1); };
    var sigue = function (s) {
      if (abiertas(s) > 0) return true;
      // ⚠️ salvo el rival vacío a la vista: `⌞Geoka⌝ VS ⌞⌝` espera a su rival (`escuchar.unir_continuadas()`)
      if (SEP.test(s) && nombresDeLinea(s).length < 2 && !/⌞\s*⌝|\[\s*\]/.test(s)) return true;
      return /\+$/.test(s.replace(/\s+$/, ''));
    };
    // ¿ya es un cruce entero? un «vs» con alguien de cada lado y sin un `+` colgando (`escuchar._completa()`)
    var completa = function (s) {
      var m = SEP.exec(s);
      if (!m || /\+$/.test(s.replace(/\s+$/, ''))) return false;
      var a = s.slice(0, m.index), b = s.slice(m.index + m[0].length);
      var hay = function (p) { return /[\p{L}\p{N}]/u.test(p.replace(/[⌞⌝[\]]/g, '')); };
      return hay(a) && hay(b);
    };
    // ¿termina en un «vs», con el rival en el renglón de abajo? (`escuchar._cuelga()`)
    var cuelga = function (s) {
      var ps = s.split(SEP_G);
      return ps.length > 1 && !ps[ps.length - 1].trim();
    };
    var salida = [], buf = null;
    lineas(texto).forEach(function (l) {
      if (buf !== null) {
        if (!l.trim() || (buscarRonda(l) && !nombresDeLinea(l).length)) {
          salida.push(buf, l);
          buf = null;
          return;
        }
        // 🔴 y un cruce no se pega a otro cruce (07/10/2026): `⌞tuca  vs.   ⌞malasia⌝` (sin el `⌝` de tuca) se comía
        // los dos cuartos de abajo en la WETTSIDDEE #2. La misma regla que `escuchar.unir_continuadas()`
        if (completa(buf) && SEP.test(l) && nombresDeLinea(l).length >= 2) {
          salida.push(buf);
          buf = null;
          if (sigue(l)) buf = l; else salida.push(l);
          return;
        }
        // 🔺 el tercero de un triple es un nombre: el podio de abajo no se le pega
        if (nombresDeLinea(buf).length >= 2 && cuelga(buf) && (PODIO.test(l) || !/[\p{L}\p{N}]/u.test(l))) {
          salida.push(buf, l);
          buf = null;
          return;
        }
        buf = buf.replace(/\s+$/, '') + ' ' + l.trim();
        if (!sigue(buf)) { salida.push(buf); buf = null; }
        return;
      }
      // el «vs» que empieza el renglón es del de arriba (19 CUP HALLOWEEN, 31/10/2026): `escuchar.unir_continuadas()`
      var arriba = salida.length ? salida[salida.length - 1] : '';
      if (VS_ADELANTE.test(l) && /[\p{L}\p{N}]/u.test(arriba) && !(buscarRonda(arriba) && !nombresDeLinea(arriba).length)) {
        buf = salida.pop().replace(/\s+$/, '') + ' ' + l.trim();
        // 🔺 «Cast / VS / efimero / vs / porfirio» (WOF, #814): con dos ya era un cruce entero, y el tercero quedaba afuera
        if (!sigue(buf) && !cuelga(buf)) { salida.push(buf); buf = null; }
        return;
      }
      if (sigue(l) && !VS_ADELANTE.test(l)) buf = l; else salida.push(l);
    });
    if (buf !== null) salida.push(buf);
    return salida.join('\n');
  }

  function partirEquipo(lado, vistos) {
    if (!vistos.size || /[+,&()（）⌞⌝\[\]]/.test(lado || '')) return lado;
    var pal = String(lado).trim().split(/\s+/);
    if (pal.length < 2 || vistos.has(norm(lado))) return lado;
    var mejor = [[]];
    for (var k = 0; k < pal.length; k++) mejor.push(null);
    for (var i = 1; i <= pal.length; i++) {
      for (var j = 0; j < i; j++) {
        if (mejor[j] !== null && vistos.has(norm(pal.slice(j, i).join(' ')))) {
          var c = mejor[j].concat([pal.slice(j, i).join(' ')]);
          if (mejor[i] === null || c.length < mejor[i].length) mejor[i] = c;
        }
      }
    }
    var g = mejor[pal.length];
    return g && g.length >= 2 ? g.join(' + ') : lado;
  }

  /* 👥 `escuchar._piezas_guion()` y `_equipos_con_guiones()`: `PANCHOK-DLX-MAURO` y `TONY - DARNBLESS - THO` son
     equipos (#724 y #731, 28-29/11/2026) si la ronda es de equipos (GUION_MINIMO de sus lados, y GUION_LADOS en la
     llave) o si cada pieza ya peleó sola antes; nunca si el nombre entero ya apareció solo (`YIN-SON`) */
  var GUION_EQUIPO = /\s*[-–—]\s*/, GUION_MINIMO = 0.75, GUION_LADOS = 4;
  function piezasGuion(lado) {
    if (!lado || /[+,&()（）]/.test(lado)) return [];
    var ps = String(lado).split(GUION_EQUIPO).map(function (p) { return p.trim(); });
    if (ps.length < 2) return [];
    for (var i = 0; i < ps.length; i++) {
      var n = norm(ps[i]);
      if (n.length < 2 || (/^\d+$/.test(n) && !/[\u{1F1E6}-\u{1F1FF}]/u.test(ps[i]))) return [];
    }
    return ps;
  }

  /* 👥 `escuchar._piezas_x()`: `ERIK X NEMI X DELUX` (#468, 13/10/2026), la « x » sin banderas. Sólo se parte si cada
     pieza ya estuvo antes en la llave, sola o adentro de un equipo */
  var X_EQUIPO = /\s+[xX]\s+/;
  function piezasX(lado) {
    if (!lado || /[+,&()（）]/.test(lado)) return [];
    var ps = String(lado).split(X_EQUIPO).map(function (p) { return p.trim(); });
    if (ps.length < 2) return [];
    for (var i = 0; i < ps.length; i++) {
      var n = norm(ps[i]);
      if (n.length < 2 || (/^\d+$/.test(n) && !/[\u{1F1E6}-\u{1F1FF}]/u.test(ps[i]))) return [];
    }
    return ps;
  }

  function equiposConGuiones(rs) {
    var deEquipo = function (x) { return /[+,&]/.test(x || '') || piezasGuion(x).length > 0; };
    var total = 0;
    rs.forEach(function (R) { R[1].forEach(function (b) { b.forEach(function (x) { if (deEquipo(x)) total++; }); }); });
    var vistos = new Set(), enEquipo = new Set(), out = [];
    rs.forEach(function (R) {
      var lados = [];
      R[1].forEach(function (b) { b.forEach(function (x) { if (norm(String(x || '').replace(HISTORIA, ''))) lados.push(x); }); });
      var eq = lados.filter(deEquipo).length;
      var formato = total >= GUION_LADOS && lados.length >= 2 && eq >= GUION_MINIMO * lados.length;
      var antes = function (p) { var n = norm(p); return vistos.has(n) || enEquipo.has(n); };
      var partir = function (x) {
        var ps = piezasGuion(x);
        if (ps.length) {
          if (vistos.has(norm(x))) return x;
          if (formato || ps.every(antes)) return ps.join(' + ');
          return x;
        }
        var px = piezasX(x);
        if (px.length && !vistos.has(norm(x)) && px.every(antes)) return px.join(' + ');
        return x;
      };
      out.push([R[0], R[1].map(function (b) { return b.map(partir); })]);
      // lo que quedó después de partir, no lo que vino (ver Python)
      out[out.length - 1][1].forEach(function (b) {
        b.forEach(function (x) {
          if (!/[+,&]/.test(x || '')) vistos.add(norm(String(x || '').replace(HISTORIA, '')));
          else String(x || '').replace(HISTORIA, '').split(/[+,&]/).forEach(function (p) { enEquipo.add(norm(p)); });
        });
      });
      vistos.delete('');
      enEquipo.delete('');
    });
    return out;
  }

  function equiposConEspacios(rs) {
    var vistos = new Set(), out = [];
    rs.forEach(function (R) {
      out.push([R[0], R[1].map(function (b) { return b.map(function (x) { return partirEquipo(x, vistos); }); })]);
      R[1].forEach(function (b) {
        b.forEach(function (x) {
          if (!/[+,&]/.test(x)) vistos.add(norm(x.replace(HISTORIA, '')));
        });
      });
      vistos.delete('');
    });
    return out;
  }

  /* `escuchar.rondas_de()`: [[ronda, [[lados…]…]]…] */
  /* la ronda de antes, para la primera que viene sin título (`escuchar.RONDA_ANTERIOR`) */
  var RONDA_ANTERIOR = { OCTAVOS: 'DIECISEISAVOS', CUARTOS: 'OCTAVOS', SEMIFINALES: 'CUARTOS', FINAL: 'SEMIFINALES' };
  /* 🌲 `escuchar._rondas_por_forma()`: sin ningún título legible, las rondas por la forma —bloques de batallas cada
     uno más chico que el anterior y con gente del anterior adentro—, la primera nombrada por su tamaño */
  var ESCALERA = ['DIECISEISAVOS', 'OCTAVOS', 'CUARTOS', 'SEMIFINALES', 'FINAL'];
  function genteDe(bs) {
    var s = new Set();
    bs.forEach(function (b) { b.forEach(function (x) { String(x).replace(HISTORIA, '').split(/[+&]/).forEach(function (q) { if (norm(q)) s.add(norm(q)); }); }); });
    return s;
  }
  function rondasPorForma(bloques) {
    if (bloques.length < 2) return [];
    for (var k = 1; k < bloques.length; k++) {
      if (bloques[k].length >= bloques[k - 1].length) return [];
      var a = genteDe(bloques[k - 1]), comun = false;
      genteDe(bloques[k]).forEach(function (q) { if (a.has(q)) comun = true; });
      if (!comun) return [];
    }
    var n = bloques[0].length;
    var i = ESCALERA.indexOf(n <= 1 ? 'FINAL' : n === 2 ? 'SEMIFINALES' : n <= 4 ? 'CUARTOS' : n <= 8 ? 'OCTAVOS' : 'DIECISEISAVOS');
    if (i + bloques.length > ESCALERA.length) return [];
    return bloques.map(function (b, j) { return [ESCALERA[i + j], b]; });
  }
  /* 🌲 la tira de batallas sin títulos ni renglones que la partan, en tramos que van a la mitad (MULTIVERS VIDA O
     MUERTE, LKR): `escuchar._rondas_por_mitades()` */
  function rondasPorMitades(bats) {
    var n = bats.length;
    if (n < 3) return [];
    var gente = bats.map(function (b) { return genteDe([b]); });
    for (var s0 = n - 1; s0 > 1; s0--) {
      var tam = [s0];
      while (tam[tam.length - 1] > 1) tam.push(Math.floor((tam[tam.length - 1] + 1) / 2));
      if (tam.reduce(function (a, b) { return a + b; }, 0) !== n) continue;
      var tramos = [], k = 0;
      tam.forEach(function (t) { var r = []; for (var x = k; x < k + t; x++) r.push(x); tramos.push(r); k += t; });
      var ok = true;
      for (var j = 0; j + 1 < tramos.length && ok; j++) {
        var sig = new Set(), antes = new Set();
        tramos[j + 1].forEach(function (x) { gente[x].forEach(function (q) { sig.add(q); }); });
        tramos[j].forEach(function (x) { gente[x].forEach(function (q) { antes.add(q); }); });
        sig.forEach(function (q) { if (!antes.has(q)) ok = false; });
        tramos[j].forEach(function (x) {
          var c = 0;
          gente[x].forEach(function (q) { if (sig.has(q)) c++; });
          if (c !== 1) ok = false;
        });
      }
      if (!ok) continue;
      var i = ESCALERA.indexOf(s0 === 2 ? 'SEMIFINALES' : s0 <= 4 ? 'CUARTOS' : s0 <= 8 ? 'OCTAVOS' : 'DIECISEISAVOS');
      if (i + tramos.length !== ESCALERA.length) continue;
      return tramos.map(function (t, j2) { return [ESCALERA[i + j2], t.map(function (x) { return bats[x]; })]; });
    }
    return [];
  }
  function rondasDe(texto, sinPlayOff) {
    return sinNumeracion(equiposConEspacios(equiposConGuiones(rondasCrudas(texto, sinPlayOff))));
  }
  /* `escuchar._rondas_crudas()`: las rondas de `rondasDe()` antes de partir los equipos con espacios y de sacar la
     numeración —que no cambian ni cuántas batallas hay ni su orden—. `lineaDe` (un `Map`, opcional) se queda con el
     RENGLÓN de cada batalla: es lo que mira `negritasDe()`, como `escuchar._negritas()` */
  function rondasCrudas(texto, sinPlayOff, lineaDe) {
    var out = [], actual = null, bats = [], previas = [], bloques = [[]], playOff = false, texto0 = texto;
    texto = plano(texto);
    // 🔢 sin el número de cada cruce («1\.», «1️⃣», «A.»), antes de armar las rondas: ver `sinNumeroDeCruce()`
    // 🏷️ ni la etiqueta a la que se le olvidaron los dos puntos: ver `sinEtiquetaSuelta()`
    sinNumeroDeCruce(sinEtiquetaSuelta(lineas(unirContinuadas(texto)))).forEach(function (l) {
      if (LINEA_DESTACADA.test(l)) return;
      var m = buscarRonda(l), nombres = nombresDeLinea(l);
      var cy = !m && !nombres.length && CYPHER_ENC.test(l.trim());
      // el «PLAY-OFF» de arriba: se confirma abajo, con la ronda siguiente (`escuchar.PLAY_OFF`)
      var po = sinPlayOff !== true && !actual && !m && !nombres.length && PLAY_OFF.test(l.trim());
      if ((m || cy || po) && !nombres.length) {
        // 🔢 también la ronda que dice el número («8vos de Final»): `nombreDeRonda()`
        var e = (cy || po) ? 'FILTROS' : nombreDeRonda(m[0]);
        // 🔢 «SEMIFINAL 1» y «SEMIFINAL 2» son una sola ronda (Backtime, FFA, 25/11/2026): `escuchar._rondas_crudas()`
        if (m && actual && doble(ALIAS[e] || e) === actual && RONDA_NUMERADA.indexOf(actual) >= 0 &&
            /\d/.test(l.slice(m.index + m[0].length))) return;
        if (actual && bats.length) out.push([actual, bats]);
        actual = doble(e);
        bats = [];
        if (po) playOff = true;
        return;
      }
      if (nombres.length && lineaDe && !(PODIO.test(l) && !CONTRA.test(l))) lineaDe.set(nombres, l);
      if (nombres.length && actual && !(PODIO.test(l) && !CONTRA.test(l))) bats.push(nombres);
      else if (nombres.length && !actual && !(PODIO.test(l) && !CONTRA.test(l))) { previas.push(nombres); bloques[bloques.length - 1].push(nombres); }
      else if (!actual && l.trim() && bloques[bloques.length - 1].length) bloques.push([]);
    });
    if (actual && bats.length) out.push([actual, bats]);
    // 🔑 la previa sólo si tiene batallas y no llena la ronda siguiente; si no, se lee de nuevo sin él (`escuchar._rondas_crudas()`)
    if (playOff && !(out.length >= 2 && out[0][0] === 'FILTROS' &&
        out[0][1].length < out[1][1].reduce(function (a, b) { return a + b.length; }, 0))) return rondasCrudas(texto0, true, lineaDe);
    if (!out.length) {
      var pf = rondasPorForma(bloques.filter(function (b) { return b.length; }));
      return pf.length ? pf : rondasPorMitades(previas);
    }
    // la primera ronda sin título (FVS UNDER, 26/09/2026): `escuchar._rondas_crudas()`
    if (previas.length >= 2 && out.length && RONDA_ANTERIOR[out[0][0]]) {
      var gente = function (bs) {
        var s = new Set();
        bs.forEach(function (b) { b.forEach(function (x) { String(x).replace(HISTORIA, '').split(/[+&]/).forEach(function (q) { if (norm(q)) s.add(norm(q)); }); }); });
        return s;
      };
      var antes = gente(previas), primera = gente(out[0][1]), comunes = 0;
      antes.forEach(function (k) { if (primera.has(k)) comunes++; });
      if (comunes >= 2) out.unshift([RONDA_ANTERIOR[out[0][0]], previas]);
    }
    return out;
  }

  /* `escuchar._sin_numeracion()`: el número de cada batalla («1. 🇨🇱 PANCHOK», «2 ALVA») fuera del primer lado,
     sólo si la ronda está numerada (dos o más con «N.» o «N)» y cada número igual a su lugar) */
  var NUM_BAT = /^[ \t]*(\d{1,2})[ \t]*([.)\-–]?)[ \t]+(?=\S)/;
  function sinNumeracion(rs) {
    return rs.map(function (x) {
      var bats = x[1];
      var nums = bats.map(function (b) { return b && b[0] ? NUM_BAT.exec(b[0]) : null; });
      var conPunto = nums.filter(function (m) { return m && m[2]; }).length;
      var enOrden = nums.every(function (m, i) { return !m || parseInt(m[1], 10) === i + 1; });
      if (conPunto < 2 || !enOrden) return x;
      return [x[0], bats.map(function (b, i) {
        var m = nums[i], resto = m ? b[0].slice(m[0].length).trim() : '';
        // con la bandera que quedó adelante, atrás: `escuchar._sin_numeracion()`
        return m && resto ? [sinMarcas(resto)].concat(b.slice(1)) : b;
      })];
    });
  }

  /* 🔢 `escuchar._sin_numero_de_cruce()`: los renglones sin el número de cada cruce adelante —«1\.» (el punto escapado
     de Discord), «1️⃣», «A.», «II.»—, ANTES de armar las rondas y sólo si la llave ENTERA está numerada en orden: cada
     número sigue al anterior de su serie o vuelve a empezar, hay dos marcados (punto, paréntesis o keycap) y ninguno
     marcado fuera de orden. Auditoría de los lectores del 19/11/2026, punto 33: ELITE FESTIVAL VOL. 1 (ACAD, #630)
     dejaba tres octavos sin ganador en la página («3\. CHOP» no era el CHOP de cuartos), no se k poner style (DDS, #616)
     mostraba «》 A.  nc», y SUPREMACIA 1 (Fms ceuta, 16/11) perdía los cuartos enteros por «5️⃣ Geoka». ⚠️ Nunca una
     bandera adelante («- 🇨🇱99 VS LARRIX», LKR: «99» es una persona), y `🔟` es el 10, no un adorno */
  var NUMERO_CRUCE = new RegExp('^((?:[ \\t>#*_~•·▪▸►➢➤◦‣\\-–—》»]|(?!\\u{1F51F})[' + EMOJI_ETIQUETA + '])*?)' +
    '(?:([0-9])\\uFE0F?\\u20E3|(\\u{1F51F})|([0-9]{1,2})[ \\t]*(\\\\?[.)\\-–])?' +
    '|(VIII|VII|VI|IV|V|III|II|I)\\\\?[.)]|([A-Za-z])\\\\?[.)])[ \\t]+(?=\\S)', 'u');
  var ROMANOS = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8 };
  // [marcado, [[serie, valor]…]]: la «I» y la «V» pueden ser letra o romano, y elige el orden de la llave
  function valoresDelNumero(m) {
    if (m[2] || m[3]) return [true, [['n', m[2] ? parseInt(m[2], 10) : 10]]];
    if (m[4]) return [!!m[5], [['n', parseInt(m[4], 10)]]];
    if (m[6]) return [true, [['r', ROMANOS[m[6]]]].concat(m[6].length === 1 ? [['a', m[6].charCodeAt(0) - 64]] : [])];
    return [true, [['a', m[7].toUpperCase().charCodeAt(0) - 64]]];
  }
  /* 🏷️ la etiqueta del cruce SIN los dos puntos («Llave 1 k-oz 🇨🇱🆚 Ztiven», WOF, #853, 29/12/2026), si la llave numera así
     dos cruces o más: `escuchar._sin_etiqueta_suelta()` */
  var ETIQUETA_SUELTA = new RegExp('^((?:[ \\t>#*_~•·▪▸►➢➤◦‣\\-–—]|[' + EMOJI_ETIQUETA + '])*?)' +
    '(cruce|batalla|duelo|combate|llave|match|partid[oa]|enfrentamiento)[ \\t]*#?[ \\t]*' +
    '([0-9]{1,2})(?:([ \\t]*[:：.)])|(?=[ \\t]))[ \\t]*(?=\\S)', 'iu');
  function sinEtiquetaSuelta(ls) {
    var vistos = Object.create(null), sueltas = [], out = ls.slice();
    ls.forEach(function (l, i) {
      var m = ETIQUETA_SUELTA.exec(l);
      if (!m || nombresDeLinea(l).length < 2) return;
      var p = m[2].toLowerCase();
      (vistos[p] = vistos[p] || Object.create(null))[parseInt(m[3], 10)] = 1;
      if (!m[4]) sueltas.push([i, m]);
    });
    sueltas.forEach(function (x) {
      var m = x[1], nuevo = m[1] + ls[x[0]].slice(m[0].length);
      if (Object.keys(vistos[m[2].toLowerCase()]).length > 1 && nombresDeLinea(nuevo).length === nombresDeLinea(ls[x[0]]).length) out[x[0]] = nuevo;
    });
    return out;
  }
  function sinNumeroDeCruce(ls) {
    var cambios = {}, prev = null, marcados = 0;
    for (var i = 0; i < ls.length; i++) {
      var l = ls[i], m = NUMERO_CRUCE.exec(l);
      if (!m) continue;
      var antes = nombresDeLinea(l);
      if (!antes.length) continue;
      // la flecha «》» es del número; lo demás de adelante (viñeta, `#`, negrita, emoji) se queda
      var nuevo = m[1].replace(/[》»]/g, '') + l.slice(m[0].length);
      var vv = valoresDelNumero(m), marcado = vv[0];
      // sin el número, el renglón tiene que seguir teniendo los mismos lados: «7 vs ATR» es 7 contra ATR
      if (nombresDeLinea(nuevo).length !== antes.length) {
        if (marcado) return ls;
        continue;
      }
      var sigue = vv[1].filter(function (v) { return prev && v[0] === prev[0] && v[1] === prev[1] + 1; });
      var elegido = sigue.length ? sigue[0] : vv[1].filter(function (v) { return v[1] === 1; })[0];
      if (!elegido) {
        // un número marcado fuera de orden: la llave no está numerada, y no se toca nada
        if (marcado) return ls;
        continue;
      }
      prev = elegido;
      if (marcado) marcados++;
      cambios[i] = nuevo;
    }
    if (marcados < 2) return ls;
    return ls.map(function (l, j) { return Object.prototype.hasOwnProperty.call(cambios, j) ? cambios[j] : l; });
  }

  /* 👥 LA « Y » DE UNA LLAVE QUE ESCRIBE ASÍ SUS EQUIPOS: `equipos.con_y()` (sheet/equipos.py) y `escuchar._con_su_y()`.
     DUO STYLE 2 VS 2 EDICION 4 (DDS, #602, 10/10/2026) juega octavos como «[TOBALSILLO Y MARK]» y cuartos como «[MARK Y
     TOBALSILLO]»: sin partir la « y » eran dos «personas» distintas y el octavo no tenía ganador (en Python, además, el
     equipo salía «Walk-in 1» y cobraba la mitad). ⚠️ Sólo los lados que `conY()` marca en ESA llave —cuatro o más, el
     75 % con « y », ningún otro separador—: un nombre suelto con « y » sigue entero. `resolver()` la pone al empezar y la
     saca al terminar (`CON_Y`); `equipo()` y los integrantes de un lado-equipo la ven como un « + ». Lo que se muestra
     no cambia: «SOL Y SADIK» sigue diciendo «SOL Y SADIK» */
  var DIBUJO = /[⌞⌟⌜⌝└┘┌┐│─├┤┬┴┼╭╮╯╰║═╔╗╚╝▏▕]/g;
  var NADIE = /^\s*(?:walk\s*-?\s*over|w\s*\.?\s*o\s*\.?|bye|pase\s+libre|libre)\s*$/i;
  var Y_EQ = /\s+[yY]\s+/;
  var CON_Y = Object.create(null);
  // `equipos.limpiar()`: sin el dibujo de la llave, el emoji propio ni la arroba de adelante
  function limpiarLado(s) {
    return String(s == null ? '' : s).replace(DIBUJO, '').replace(/<a?:\w+:\d+>/g, ' ').trim()
      .replace(/^@(?=[\p{L}\p{N}])/u, '').trim();
  }
  function claveY(s) { return String(s == null ? '' : s).split(/\s+/).filter(Boolean).join(' ').toLowerCase(); }
  function conY(lados) {
    var ls = Object.create(null);
    lados.forEach(function (x) {
      x = String(x == null ? '' : x).trim();
      if (limpiarLado(x) && !NADIE.test(limpiarLado(x))) ls[x] = 1;
    });
    var ks = Object.keys(ls), out = Object.create(null);
    if (ks.length < 4 || ks.some(function (x) { return x.indexOf('+') >= 0 || x.indexOf(',') >= 0; })) return out;
    var con = ks.filter(function (x) { return Y_EQ.test(limpiarLado(x)); });
    if (con.length < 0.75 * ks.length) return out;
    con.forEach(function (x) { out[claveY(x)] = 1; out[claveY(x.replace(HISTORIA, ''))] = 1; });
    return out;
  }
  function conSuY(s) { return CON_Y[claveY(s)] ? String(s).replace(/\s+[yY]\s+/g, ' + ') : s; }

  /* ── 🔍 QUIÉN PASÓ, CON LAS REGLAS DE TEXTO DEL CICLO (auditoría de los lectores del 19/11/2026, punto 32) ──
     Hasta acá la página decidía quién pasó por el nombre EXACTO y el ciclo por parecido. En CHOP COMPE CEO V.3 (CH,
     #648, 15/11/2026) «JUKAN» es «YUKAN» en la ronda siguiente y «COLESITO» es «COLESITI»: el ciclo les daba la batalla y
     en vivo quedaban sin ganador. Medido sobre las 242 llaves del caché, con el mismo texto en los dos: 90 batallas en 65
     llaves (68 en 46 de la T1) que sólo Python resolvía; con esto queda 1, el tercer puesto de #578. Una batalla sin ganador apaga el «AHORA» de toda la llave, no deja salir el «te toca», el
     bot del chat no dice quién pasa y una apuesta sobre ese cruce se devuelve «Sin resultado» en vez de pagarse. Dura
     hasta que el ciclo carga el evento (hasta unas 3 h).
     Lo que sigue es `escuchar.py` línea por línea: `_parecido()` (difflib, corte 0,72), `_robado()`, `_crecio()`, el
     revivido con su freno de bandera y `_por_negrita()`. ⚠️ LO QUE NECESITA SABER QUIÉN ES QUIÉN SIGUE SIENDO DEL CICLO:
     el padrón, las inscripciones (`conocidos`), los nombres de cada mención (`ids`) y los «no confundir» de la hoja AKAs.
     Acá no están, y por eso una llave que el ciclo resuelve con ellos puede seguir distinta en vivo. */

  /* `difflib.SequenceMatcher(None, a, b).ratio()`, como lo llama `difflib.get_close_matches()`: `a` es el candidato y
     `b` la palabra que se busca. ⚠️ EL ORDEN IMPORTA: qué bloque igual se toma primero depende de cuál es `b`, y con eso
     el número. Por puntos de código, como Python (no por mitades de UTF-16), y con el `autojunk` de las cadenas de 200 o
     más (un nombre normalizado no llega, pero así es la misma cuenta). `pb` es `b` ya preparada (`prepararSM()`): como
     `set_seq2()`, se arma una vez por palabra y no una por candidato */
  function prepararSM(b) {
    b = Array.from(b);
    var b2j = new Map(), cuenta = new Map();
    for (var j = 0; j < b.length; j++) {
      var ys = b2j.get(b[j]);
      if (ys) ys.push(j); else b2j.set(b[j], [j]);
      cuenta.set(b[j], (cuenta.get(b[j]) || 0) + 1);
    }
    if (b.length >= 200) {
      var tope = Math.floor(b.length / 100) + 1;
      Array.from(b2j.keys()).forEach(function (e) { if (b2j.get(e).length > tope) b2j.delete(e); });
    }
    return { b: b, b2j: b2j, cuenta: cuenta };
  }
  function ratioSM(a, pb) {
    var b = pb.b, b2j = pb.b2j, la = a.length, lb = b.length;
    if (!(la + lb)) return 1;
    // `find_longest_match()`, con la extensión por los iguales que el `autojunk` sacó de `b2j`
    function masLargo(alo, ahi, blo, bhi) {
      var bi = alo, bj = blo, bs = 0, j2 = new Map();
      for (var i = alo; i < ahi; i++) {
        var nuevo = new Map(), js = b2j.get(a[i]) || [];
        for (var t = 0; t < js.length; t++) {
          var jj = js[t];
          if (jj < blo) continue;
          if (jj >= bhi) break;
          var k = (j2.get(jj - 1) || 0) + 1;
          nuevo.set(jj, k);
          if (k > bs) { bi = i - k + 1; bj = jj - k + 1; bs = k; }
        }
        j2 = nuevo;
      }
      while (bi > alo && bj > blo && a[bi - 1] === b[bj - 1]) { bi--; bj--; bs++; }
      while (bi + bs < ahi && bj + bs < bhi && a[bi + bs] === b[bj + bs]) bs++;
      return [bi, bj, bs];
    }
    // `get_matching_blocks()`: para el número sólo importa cuántos iguales hay, no en qué orden se encuentran
    var cola = [[0, la, 0, lb]], iguales = 0;
    while (cola.length) {
      var q = cola.pop(), x = masLargo(q[0], q[1], q[2], q[3]), n = x[2];
      if (!n) continue;
      iguales += n;
      if (q[0] < x[0] && q[2] < x[1]) cola.push([q[0], x[0], q[2], x[1]]);
      if (x[0] + n < q[1] && x[1] + n < q[3]) cola.push([x[0] + n, q[1], x[1] + n, q[3]]);
    }
    return 2 * iguales / (la + lb);
  }
  /* ¿`x` va antes que `y` en el orden de Python, por puntos de código? Desempata `cercano()` como `heapq.nlargest()` */
  function antesQue(x, y) {
    var a = Array.from(x), b = Array.from(y);
    for (var i = 0; i < a.length && i < b.length; i++) {
      var p = a[i].codePointAt(0), q = b[i].codePointAt(0);
      if (p !== q) return p < q;
    }
    return a.length < b.length;
  }
  /* `difflib.get_close_matches(palabra, posibles, n=1, cutoff=corte)[0]`, o null: el de más parecido, y entre dos
     iguales el que va después (Python compara las tuplas `(parecido, nombre)`) */
  function cercano(palabra, posibles, corte) {
    var mejor = null, puntos = -1, pb = prepararSM(palabra), lb = pb.b.length;
    posibles.forEach(function (x) {
      var a = Array.from(x), la = a.length, T = la + lb;
      // los dos filtros de Python antes del número (`real_quick_ratio()` y `quick_ratio()`): son techos del parecido,
      // así que no cambian a quién se encuentra, y ahorran casi todo el trabajo
      if (T && 2 * Math.min(la, lb) / T < corte) return;
      var disp = new Map(), iguales = 0;
      a.forEach(function (e) {
        var n = disp.has(e) ? disp.get(e) : (pb.cuenta.get(e) || 0);
        disp.set(e, n - 1);
        if (n > 0) iguales++;
      });
      if (T && 2 * iguales / T < corte) return;
      var r = ratioSM(a, pb);
      if (r >= corte && (r > puntos || (r === puntos && antesQue(mejor, x)))) { mejor = x; puntos = r; }
    });
    return mejor;
  }
  /* `escuchar._parecido()`: el candidato que es `x`, igual o parecido (0,72), o null */
  function parecidoNombre(x, candidatos, corte) {
    var nx = norm(x);
    if (!nx) return null;
    var mapa = new Map();
    (candidatos || []).forEach(function (c) { mapa.set(norm(c), c); });
    if (mapa.has(nx)) return mapa.get(nx);
    var k = cercano(nx, Array.from(mapa.keys()), corte == null ? 0.72 : corte);
    return k === null ? null : mapa.get(k);
  }
  /* 🤝 `nombres.cual_de_dos()`: cuál de los dos de una batalla es `k`, escrito parecido (las tres claves ya sin adornos). La
     usa `bot/ligas_vivo.js`, así que el lector de ligas y el de llaves tienen una sola regla (19/12/2026) */
  function cualDeDos(k, ka, kb) {
    if (!k || !ka || !kb || ka === kb) return null;
    var a = Array.from(k), ra = ratioSM(a, prepararSM(ka)), rb = ratioSM(a, prepararSM(kb));
    if (Math.max(ra, rb) < 0.8 || Math.abs(ra - rb) < 0.15) return null;
    return ra > rb ? 'a' : 'b';
  }
  /* 🧩 EL CASILLERO SIN LLENAR NO ES NADIE (19/12/2026): el gemelo de `nombres.es_casillero()`, `codigos_de_ronda()`,
     `a_que_apunta()` y `ganador_con_nombre()`, con sus mismas reglas y los mismos casos (`llave_vivo_prueba.mjs`) */
  var CAS_RONDA = '(?:semi ?final(?:es)?|semis?|cuartos?|octavos?|dieciseisavos?|final(?:es)?|batallas?|bat|llaves?|match|cruces?|duelos?|rondas?|previas?|grupos?)';
  var CAS_NUM = '(?:(?:sf|qf) ?\\d{1,2}|\\d{1,2}|un[oa]|dos|tres|cuatro|cinco|seis|siete|ocho|primer[oa]?|segund[oa]|tercer[oa]?|cuart[oa]|quint[oa]|sext[oa]|septim[oa]|octav[oa]|[a-h])';
  var CASILLERO_DE = new RegExp('^(?:el |la |los |las )?(ganador(?:es|as|a)?|winners?|vencedor(?:es|as|a)?|clasificad[oa]s?|perdedor(?:es|as|a)?|losers?)' +
    '((?: (?:de|del|la|el|los|las|otr[oa]|anterior|pasada|n|no|num|nro|' + CAS_RONDA + '|' + CAS_NUM + '))*) ?$');
  var CASILLERO_COD = /^(?:(?:semi ?final|semis?|llave|batalla|cruce|match|duelo|cuartos?|octavos?)(?: de final)? ?\d{1,2}|(?:sf|qf) ?\d{1,2}|(?:gran )?final)$/;
  var CASILLERO_VACIO = /^(?:(?:por|a|sin) (?:definir|confirmar|verse)|no se sabe|tbd|tba|tbc|pendiente|rival(?: por definir)?|\?+)$/;
  var CASILLERO_CUPO = /^(mc|g|w|l|p|participante|raper[oa]|jugador|competidor|cupo|finalista|semifinalista) ?(\d{1,2})$/;
  var CAS_PALABRA = {};
  ['uno una primer primero primera', 'dos segundo segunda', 'tres tercer tercero tercera', 'cuatro cuarta', 'cinco quinto quinta',
    'seis sexto sexta', 'siete septimo septima', 'ocho octava'].forEach(function (x, i) {
    x.split(' ').forEach(function (w) { CAS_PALABRA[w] = i + 1; });
  });
  var CON_BANDERA = /[\u{1F1E6}-\u{1F1FF}]/u;
  function llano(s) {
    return String(s == null ? '' : s).normalize('NFKD').replace(/[^\x00-\x7F]/g, '').toLowerCase().replace(/[^a-z0-9? ]/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }
  function esCasillero(lado) {
    if (CON_BANDERA.test(String(lado || ''))) return false;
    var p = llano(lado);
    return !!p && (CASILLERO_DE.test(p) || CASILLERO_COD.test(p) || CASILLERO_VACIO.test(p));
  }
  function codigosDeRonda(lados) {
    var g = {}, out = {};
    lados.forEach(function (x) {
      var m = CON_BANDERA.test(String(x || '')) ? null : CASILLERO_CUPO.exec(llano(x));
      if (m) { g[m[1]] = g[m[1]] || {}; if (!g[m[1]][m[2]]) g[m[1]][m[2]] = llano(x); }
    });
    Object.keys(g).forEach(function (k) {
      var ns = Object.keys(g[k]);
      if (ns.length > 1) ns.forEach(function (n) { out[g[k][n]] = 1; });
    });
    return out;
  }
  function aQueApunta(lado) {
    var p = llano(lado), m = CASILLERO_DE.exec(p), perd = false, r;
    if (m) { perd = /^(?:perd|los)/.test(m[1]); r = m[2] || ''; }
    else if (CASILLERO_COD.test(p) || CASILLERO_CUPO.test(p)) { perd = /^l ?\d/.test(p); r = p; } else return null;
    var ns = r.match(/\d{1,2}/g) || [];
    if (!ns.length) {
      var pal = r.split(' ').filter(function (w) { return CAS_PALABRA[w]; });
      ns = pal.length === 1 ? [CAS_PALABRA[pal[0]]] : [];
    }
    if (ns.length !== 1 || (/previa|grupo/.test(r) && !/\bsemi|\bsf|\bcuartos?\b|\bqf|\boctavos?\b|dieciseis/.test(r))) return null;
    var cual = /\bsemi|\bsf/.test(r) ? 'SEMIFINALES' : /\bcuartos?\b|\bqf/.test(r) ? 'CUARTOS' : /\boctavos?\b/.test(r) ? 'OCTAVOS' :
      /dieciseis/.test(r) ? 'DIECISEISAVOS' : '';
    return [cual, +ns[0], perd];
  }
  function ganadorConNombre(lado) {
    var m = /^[^\p{L}\p{N}]*(?:ganador(?:a|es)?|winner)[ \t]+(?=\S)(?![#:])([^]*)$/iu.exec(String(lado || ''));
    var r = m ? m[1].replace(/^[ \t*_]+|[ \t*_]+$/g, '') : '';
    return r && !esCasillero(lado) && llano(r).replace(/[^a-z]/g, '').length >= 2 ? r : '';
  }
  /* los lados que no son nadie de lo que dio `resolver()` (`llaves_a_entrada.huecos_de()`) */
  function huecosDe(res) {
    var h = {};
    res.forEach(function (R) {
      var ls = [].concat.apply([], R[1].map(function (b) { return b[0]; })), cup = codigosDeRonda(ls);
      ls.forEach(function (l) { if (esCasillero(l) || cup[llano(l)]) h[l] = 1; });
    });
    return h;
  }
  /* `llaves_a_entrada._sin_final_de_plantilla()`: «Ganador SF1 VS Ganador SF2» con la final de verdad ya escrita (WOF, #841) */
  function sinFinalDePlantilla(texto, leer) {
    var F = leer(texto).filter(function (R) { return R[0] === 'FINAL'; })[0], bs = F ? F[1].map(function (b) { return b[0]; }) : [];
    var sobra = bs.filter(function (b) { return b.length === 2 && b.every(esCasillero); });
    if (!sobra.length || sobra.length === bs.length) return texto;
    return texto.split('\n').filter(function (l) {
      return !sobra.some(function (b) { var i = l.indexOf(b[0]); return i >= 0 && l.indexOf(b[1], i + b[0].length) >= 0; });
    }).join('\n');
  }
  /* `llaves_a_entrada.sin_casilleros()`: el texto con cada casillero cambiado por quien ganó la batalla a la que apunta. Lo que
     no se sabe queda escrito, para la página; `avisos.js` lo saca con `sinHuecos()` */
  function sinCasilleros(texto, leer) {
    var t = sinFinalDePlantilla(texto, leer);
    for (var v = 0; v < 5; v++) {
      var res = leer(t), hue = huecosDe(res), donde = new Map(), hay = false;
      var arbol = res.filter(function (R) { return R[0] !== 'TERCER LUGAR'; });
      res.forEach(function (R) {
        var i = arbol.indexOf(R), antes = i < 0 ? arbol : arbol.slice(0, i);
        R[1].forEach(function (b) {
          b[0].forEach(function (lado) {
            var nuevo = ganadorConNombre(lado) || '', a = hue[lado] ? aQueApunta(lado) : null;
            if (a) {
              var cand = a[0] ? antes.filter(function (x) { return x[0] === a[0]; }) : antes;
              var ob = cand.length ? cand[cand.length - 1][1][a[1] - 1] : null, g = ob ? ob[1] : '';
              if (g && !hue[g]) {
                if (a[2]) {
                  var otros = ob[0].filter(function (x) { return x !== g; });
                  g = otros.length === 1 && !hue[otros[0]] ? otros[0] : '';
                }
                nuevo = g;
              }
            }
            if (hue[lado] || nuevo) { hay = true; if (!donde.has(lado)) donde.set(lado, []); donde.get(lado).push(nuevo); }
          });
        });
      });
      if (!hay) return t;
      var cam = [];
      donde.forEach(function (ns, lado) {
        var lug = [], i = -1, letra = /[\p{L}\p{N}]/u;
        while ((i = t.indexOf(lado, i + 1)) >= 0) {
          if (!(i && letra.test(t[i - 1])) && !letra.test(t[i + lado.length] || '')) lug.push(i);
        }
        if (lug.length === ns.length) lug.forEach(function (p, k) { if (ns[k]) cam.push([p, lado.length, ns[k]]); });
        else if (ns[0] && ns.every(function (x) { return x === ns[0]; })) lug.forEach(function (p) { cam.push([p, lado.length, ns[0]]); });
      });
      if (!cam.length) return t;
      cam.sort(function (x, y) { return y[0] - x[0]; }).forEach(function (c) { t = t.slice(0, c[0]) + c[2] + t.slice(c[0] + c[1]); });
    }
    return t;
  }
  /* 🕳️ la llave de `aLlave()` con los casilleros que nadie llenó en blanco —como el hueco de una plantilla—, para los avisos:
     nadie anuncia «Ganador semifinal 1 contra Ganador semifinal 2» ni llama a nadie con eso. La batalla queda en su lugar, que
     es con lo que se guarda a quién ya se le avisó. La página muestra la llave como la escribieron */
  function sinHuecos(L) {
    if (!L) return L;
    (L.rondas || []).forEach(function (R) {
      var cup = codigosDeRonda([].concat.apply([], R.b.map(function (b) { return b[0] || []; })));
      var es = function (x) { return esCasillero(x) || !!cup[llano(x)]; };
      R.b.forEach(function (b) {
        if (!(b[0] || []).some(es)) return;
        b[0] = b[0].map(function (x) { return es(x) ? '' : x; });
        if (es(b[1])) b[1] = '';
      });
    });
    return L;
  }
  /* 👥 `escuchar._por_palabras()`: el equipo escrito distinto en cada ronda (#771, FVS, 08/12/2026) */
  var PALABRA_SUELTA = /^(?:los|las|del|con|que|the|and|team|equipo|crew|otro|otra)$/;
  function palabrasDe(lado) {
    var o = {};
    sinHistoria(lado).split(/[^\p{L}\p{N}_]+/u).forEach(function (x) { var w = norm(x); if (w.length >= 3 && !PALABRA_SUELTA.test(w)) o[w] = 1; });
    return Object.keys(o);
  }
  function porPalabras(res) {
    var arbol = res.filter(function (R) { return R[0] !== 'TERCER LUGAR'; });
    var ladosDe = function (R) { return [].concat.apply([], R[1].map(function (b) { return b[0]; })); };
    var comun = function (a, b) { return a.filter(function (w) { return b.indexOf(w) >= 0; }).length; };
    var calza = function (a, b) { var c = comun(a, b); return c >= 2 && 2 * c >= Math.min(a.length, b.length) && Math.max(a.length, b.length) >= 3; };
    arbol.forEach(function (R, i) {
      if (i + 1 >= arbol.length) return;
      R[1].forEach(function (x) {
        if (x[1] || !x[3] || x[3].motivo !== 'nadie' || x[0].length < 2) return;
        var aca = ladosDe(R), sigue = ladosDe(arbol[i + 1]), hay = [];
        x[0].forEach(function (n) {
          var pn = palabrasDe(n);
          sigue.forEach(function (s) {
            var ps = palabrasDe(s);
            if (calza(pn, ps) && !aca.some(function (o) { return norm(o) === norm(s); }) &&
                aca.filter(function (o) { return calza(palabrasDe(o), ps); }).length === 1) hay.push(n);
          });
        });
        if (hay.length !== 1) return;
        var desp = [].concat.apply([], arbol.slice(i + 1).map(function (Q) { return [].concat.apply([], ladosDe(Q).map(palabrasDe)); }));
        if (x[0].some(function (o) { return o !== hay[0] && comun(palabrasDe(o), desp); })) return;
        x[1] = hay[0]; x[2] = ''; x[3] = { via: 'equipo' };
      });
    });
    return res;
  }
  function sinHistoria(s) { return String(s == null ? '' : s).replace(HISTORIA, ''); }
  /* `escuchar._explicado()`: ¿algún lado de esta ronda ES `x` por su propio nombre, igual o parecido? */
  function explicado(x, bats) {
    var xl = sinHistoria(x);
    return bats.some(function (bb) {
      return bb.some(function (n) { return parecidoNombre(n, [x]) !== null || parecidoNombre(sinHistoria(n), [xl]) !== null; });
    });
  }
  /* `escuchar._banderas()`: las banderas de un nombre, ordenadas */
  function banderasDe(s) { return (String(s || '').match(/[\u{1F1E6}-\u{1F1FF}]{2}/gu) || []).sort(); }
  /* los integrantes de un lado, sin la historia: `_ms()` de `escuchar._crecio()` (sin la « y », como allá) */
  function integrantesDe(x) {
    return sinHistoria(x).split(/[+&]/).map(function (m) { return m.trim(); }).filter(function (m) { return norm(m); });
  }
  function largoCp(s) { return Array.from(s).length; }
  /* `escuchar._crece()`: ¿`a` y `b` (normalizados) son el mismo nombre, uno el principio o el final del otro? Desde 4 */
  function crece(a, b) {
    if (!a || !b || a === b) return false;
    var corto = largoCp(a) <= largoCp(b) ? a : b, largo = corto === a ? b : a;
    return largoCp(corto) >= 4 && (largo.startsWith(corto) || largo.endsWith(corto));
  }
  /* 🔑 `escuchar._crecio()`: `[lado de b, ese lado en la ronda siguiente, [integrante, cómo se llama después]]` si de
     esta batalla pasó uno con el nombre más largo o más corto, o null. FFA WORLD CUP (27/09/2026) escribe `MATI🇦🇷` en
     octavos y `MATICERNA🇦🇷` en cuartos; FAT BATTLES T.3 (ACAD, 09/10/2026) «ALVA» y «EMILIO ALVA». Es exacto: el nombre
     de después no está en esta ronda, empieza o termina con el de UNO SOLO de esta ronda, con la misma bandera, lo que
     se agrega no es otra persona de la llave, y si es un equipo el resto del equipo es el mismo. ⚠️ Sin los «no
     confundir» de la hoja AKAs, que son del ciclo (ver arriba) */
  function crecioDe(b, sig, bats, rs) {
    var aca = new Set(), todos = new Set(), hallados = [];
    bats.forEach(function (bb) { bb.forEach(function (x) { integrantesDe(x).forEach(function (m) { aca.add(norm(m)); }); }); });
    rs.forEach(function (R) {
      R[1].forEach(function (bb) { bb.forEach(function (x) { integrantesDe(x).forEach(function (m) { todos.add(norm(m)); }); }); });
    });
    aca.forEach(function (k) { todos.add(k); });
    // ¿las palabras que `largo` le agrega a `corto` son gente de la llave? «Prosu velatz player erian 7» (URBF) es un equipo
    var conOtros = function (corto, largo) {
      var pal = largo.trim().split(/\s+/).map(norm);
      return pal.length > 1 && pal.some(function (w) { return w && w !== norm(corto) && todos.has(w); });
    };
    sig.forEach(function (s) {
      integrantesDe(s).forEach(function (m2) {
        var k2 = norm(m2);
        if (aca.has(k2)) return;
        var quienes = [];
        bats.forEach(function (bb) {
          bb.forEach(function (x) {
            integrantesDe(x).forEach(function (m) {
              if (crece(norm(m), k2) && banderasDe(m).join() === banderasDe(m2).join()) quienes.push([x, m]);
            });
          });
        });
        if (quienes.length !== 1 || b.indexOf(quienes[0][0]) < 0) return;
        var x = quienes[0][0], m = quienes[0][1];
        var corto = largoCp(norm(m)) <= largoCp(norm(m2)) ? m : m2, largo = corto === m ? m2 : m;
        if (conOtros(corto, largo)) return;
        var antes = integrantesDe(x).map(norm), despues = integrantesDe(s).map(norm);
        antes.splice(antes.indexOf(norm(m)), 1);
        despues.splice(despues.indexOf(k2), 1);
        if (antes.sort().join('\n') === despues.sort().join('\n')) hallados.push([x, s, [m, m2]]);
      });
    });
    return hallados.length === 1 ? hallados[0] : null;
  }

  /* ── 🔑 LA NEGRITA, CUANDO NADA MÁS LO DICE: `escuchar._por_negrita()` ──
     MARRUECOS EN VENTA V.1 (FFA, 26/09/2026) marca al ganador con negrita y no lo repite en la ronda siguiente; FFA WORLD
     CUP pone `[**MATI🇦🇷**] 🆚 [MTZ🇲🇽]`. Sólo si en ESTA llave la negrita ya dijo la verdad tres veces y ninguna mintió.
     `esNegrita()` es `_es_negrita()`: el lado ENTERO en negrita, no medio (`⌞DYNOCO + **GEOKA⌝` marca a un integrante) */
  var PUNTAS_NEGRITA = Array.from(' \t▪️•·-–—');
  function esNegrita(pedazo) {
    var s = quitarBordes(String(pedazo || '').replace(/<a?:\w+:\d+>/g, ''), PUNTAS_NEGRITA);
    if (largoCp(s) > 4 && s.startsWith('**') && s.endsWith('**')) return true;
    var m = /[\[⌞]\s*(.+?)\s*[\]⌝]/u.exec(s), adentro = m ? m[1].trim() : '';
    return largoCp(adentro) > 4 && adentro.startsWith('**') && adentro.endsWith('**');
  }
  /* `escuchar._negritas_de_linea()`: `[bool]`, uno por lado: cuál está en negrita; null si no se sabe qué pedazo es cuál */
  function negritasDeLinea(l, nombres) {
    var pedazos;
    if (SEP.test(l)) pedazos = l.split(SEP);
    else {
      // sin separador: cada marco con lo que lo rodea hasta el siguiente
      var d = DELIMS.filter(function (x) { return (l.match(x) || []).length >= 2; })[0];
      if (!d) return null;
      var re = new RegExp(d.source, d.flags), ms = [], m;
      while ((m = re.exec(l))) ms.push([m.index, m.index + m[0].length, m[0]]);
      pedazos = ms.map(function (x, j) {
        var a = j ? ms[j - 1][1] : 0, z = j + 1 < ms.length ? ms[j + 1][0] : l.length;
        var antes = l.slice(a, x[0]).replace(/\s+$/, ''), despues = l.slice(x[1], z).replace(/^\s+/, '');
        return (antes.endsWith('**') ? '**' : '') + x[2] + (despues.startsWith('**') ? '**' : '');
      });
    }
    var out = [], desde = 0;
    for (var t = 0; t < nombres.length; t++) {
      var k = norm(nombres[t]), ids = mencionesDe(nombres[t]), j = -1;
      for (var p = desde; p < pedazos.length && j < 0; p++) {
        var enP = mencionesDe(pedazos[p]);
        if ((k && norm(pedazos[p]).indexOf(k) >= 0) || (ids.length && ids.every(function (x) { return enP.indexOf(x) >= 0; }))) j = p;
      }
      if (j < 0) return null;
      // 2 = lo dice con palabras: ver `DICHO`
      out.push(esNegrita(pedazos[j]) ? (pedazos[j].indexOf(DICHO) >= 0 ? 2 : true) : false);
      desde = j + 1;
    }
    return out;
  }
  /* `escuchar._negritas()`: `[[ronda, [[bool por lado] | null, …]]]`, alineado con `rondasCrudas()` */
  function negritasDe(texto) {
    var lineaDe = new Map();
    return rondasCrudas(texto, undefined, lineaDe).map(function (R) {
      return [R[0], R[1].map(function (n) { return negritasDeLinea(lineaDe.get(n) || '', n); })];
    });
  }
  /* la marca de revivido en el texto de la llave: «(R)», «[rebibido]», «1R» (`escuchar._REVIVIDO_TXT`) */
  var REVIVIDO_TXT = /([^\s⌞\[\]()]{2,}[^⌞\[\]()]*?)\s*(?:\(\s*R\s*\)|\b[123]\s*R\b|[\[(]\s*re[bv]i[bv]id[oa]\s*[\])])/giu;
  // ⚠️ la de arriba prueba cada lugar del texto con dos repeticiones que se pisan, y en V8 es lo más caro de leer una
  // llave: sólo se corre si hay una marca de revivido (esto), y sólo si la negrita tiene algo que hacer
  var MARCA_REVIVIDO = /\(\s*R\s*\)|\b[123]\s*R\b|[\[(]\s*re[bv]i[bv]id[oa]\s*[\])]/iu;
  /* `escuchar._por_negrita()` sobre lo que armó `resolverLlave()`: las batallas sin ganador porque «no aparece nadie
     después» o porque la última ronda no dice campeón, con el lado en negrita. 🔑 Y LA RONDA SIGUIENTE MANDA, salvo que el
     que «sigue» vuelva como revivido (Dlx, 14/10/2026; ME QUISIERA MORIR, #454: «onzas.s🇻🇪(r)»): ahí gana la negrita.
     ⚠️ El tercer puesto no cuenta ni se llena: en Python todavía no tiene ganador cuando se mira la negrita */
  /* sin ganador porque nadie sigue, porque la última no dice campeón, o —de a dos— porque «pasan los dos» */
  function seLlena(x) {
    return !!(x[3] && (x[3].motivo === 'nadie' || x[3].motivo === 'sinCampeon' || (x[0].length === 2 && x[2] === 'pasan 2')));
  }
  function porNegrita(res, rs, texto) {
    var rev = new Set(), t = plano(texto), m;
    if (MARCA_REVIVIDO.test(t)) {
      var re = new RegExp(REVIVIDO_TXT.source, REVIVIDO_TXT.flags);
      while ((m = re.exec(t))) { if (clave(m[1])) rev.add(clave(m[1])); }
    }
    // sin una batalla que llenar ni un ganador que volvió como revivido, la negrita no cambia nada: ni se mira
    var algo = res.some(function (R) {
      return R[0] !== 'TERCER LUGAR' && R[1].some(function (x) {
        return x[1] ? rev.has(clave(x[1])) : seLlena(x);
      });
    });
    if (!algo) return res;
    var negr = negritasDe(texto);
    if (negr.length !== rs.length || res.length !== rs.length ||
        rs.some(function (R, i) { return negr[i][1].length !== R[1].length || res[i][1].length !== R[1].length; })) return res;
    var cual = function (i, k) {
      var fl = negr[i][1][k], lados = res[i][1][k][0];
      if (!fl || fl.filter(Boolean).length !== 1 || fl.length !== lados.length) return null;
      return lados[fl.findIndex(Boolean)];
    };
    var dicho = function (i, k) { return (negr[i][1][k] || []).indexOf(2) >= 0; };
    var bien = 0, mal = 0, contra = [];
    res.forEach(function (R, i) {
      if (R[0] === 'TERCER LUGAR') return;
      R[1].forEach(function (x, k) {
        var n = cual(i, k);
        if (!x[1] || n === null) return;
        if (clave(n) === clave(x[1])) bien++;
        else if (rev.has(clave(x[1]))) contra.push([x, n]);
        else mal++;
      });
    });
    var fia = bien >= 3 && !mal;
    if (fia) contra.forEach(function (c) { c[0][1] = c[1]; c[0][3] = { via: 'negrita' }; });
    res.forEach(function (R, i) {
      R[1].forEach(function (x, k) {
        if (x[1] || !seLlena(x)) return;
        var n = cual(i, k);
        if (n !== null && (fia || dicho(i, k))) { x[1] = n; x[2] = ''; x[3] = { via: 'negrita' }; }
      });
    });
    return res;
  }

  /* ── de acá para abajo, lo que la página dibuja: quién pasó es `escuchar.resolver()` sin el padrón (punto 32) ── */
  function equipo(s) {
    var p = String(conSuY(s) || '').split(/[+&]/).map(norm).filter(Boolean);
    return p.length > 1 ? p : [];
  }
  function mismos(a, b) {
    return a.length === b.length && a.every(function (x) { return b.indexOf(x) >= 0; });
  }
  function dentro(a, b) {
    return a.length < b.length && a.every(function (x) { return b.indexOf(x) >= 0; });
  }
  function clave(s) { return norm(String(s || '').replace(HISTORIA, '')); }
  function sinPokemon(lado) {
    if (!POKEMON.test(lado || '')) return lado;
    return String(lado).split(/[+,&]/).map(function (x) { return x.trim(); })
      .filter(function (x) { return x && !POKEMON.test(x); }).join(' + ');
  }

  /* la línea del campeón: `CAMPEÓN: X`, sin tomar la del SUB-campeón. 🔍 Los 60 son PUNTOS DE CÓDIGO, como
     `escuchar.CAMPEON` (la `u`): sin ella una bandera cuenta cuatro y no dos, y la línea se cortaba antes que en Python.
     Con el parecido de `campeonDe()` eso importa: FATS BATTLES PALOOZA FECHA 7 (ACAD, #491, 19/10/2026) escribe el
     equipo campeón de cinco con sus banderas, y cortado en otro lugar ya no se parecía al lado (punto 32) */
  /* `escuchar.busca_campeon()`: el texto desde la primera batalla, si ahí abajo hay una línea del campeón; si no, todo.
     El título puede decir CAMPEÓN: «VENEZUELA CAMPEON DEL MUNDIAL DE COMIDAS» (DW, #670) */
  function desdeElCuadro(texto) {
    var ls = String(texto || '').split('\n'), d = 0;
    for (var i = 0; i < ls.length; i++) {
      if (SEP.test(ls[i]) && nombresDeLinea(ls[i]).length >= 2) {
        var r = texto.slice(d);
        return hayCampeon(r) ? r : texto;
      }
      d += ls[i].length + 1;
    }
    return texto;
  }
  function lineaCampeon(texto) {
    texto = desdeElCuadro(texto);
    var re = /(SUB[\s\-]*)?(?:CAMPE[OÓ]N|\b(?:1\s*(?:ER|RO)|PRIMER)\s+(?:PUESTO|LUGAR))\s*:?\s*[*_`~|┋]*\s*([^\n]{1,60})/giu, m;
    while ((m = re.exec(texto))) { if (!m[1]) return m[2].trim(); }
    return '';
  }
  /* `camp2` de `escuchar.resolver()`: el renglón de abajo de la línea del
     campeón —el nombre puede estar ahí, o seguir ahí: «CAMPEON: Hassan🇪🇬 +» y
     abajo el resto del equipo (EL RAP FECHA 5)—, salvo que sea el del segundo */
  function renglonDeAbajo(texto) {
    texto = desdeElCuadro(texto);
    var re = /(SUB[\s\-]*)?(?:CAMPE[OÓ]N|\b(?:1\s*(?:ER|RO)|PRIMER)\s+(?:PUESTO|LUGAR))\s*:?\s*[*_`~|┋]*\s*([^\n]{1,60})/giu, m;
    while ((m = re.exec(texto)) && m[1]) { /* el del SUB-campeón no */ }
    if (!m) return '';
    var abajo = lineas(texto.slice(m.index + m[0].length)).slice(1, 3).map(function (l) { return l.trim(); })
      .filter(Boolean)[0] || '';
    return /SEGUND|SUB[\s\-]*CAMPE|\b2\s*(?:DO|ND|°|º)\b|\bPUESTO\b|\bLUGAR\b|M\.?\s*V\.?\s*P\b/i.test(abajo) ? '' : abajo;
  }
  /* `escuchar.SUBCAMPEON`: en una final de dos, saber quién perdió es saber quién ganó */
  function lineaSubcampeon(texto) {
    var m = /(?:SUB[\s\-]*CAMPE[OÓ]N|\b(?:2\s*(?:DO|DO\.)|SEGUNDO)\s+(?:PUESTO|LUGAR))\s*:?\s*[*_`~|┋]*\s*([^\n]{1,60})/iu.exec(texto);
    return m ? m[1].trim() : '';
  }

  /* los lados de la final que dice la línea del campeón (uno solo, o no dice). `final`: la línea es la del campeón de la
     final (no la del tercero), y valen también las dos de abajo */
  function campeonDe(camp, b, final) {
    var c = norm(camp), ce = equipo(camp);
    // ⚠️ `CAMPEÓN: FULLY🇨🇱 @FULLY`: la mención ya viene como nombre
    // (`conNombres()` del vigía), así que la línea EMPIEZA con el
    // finalista y no es igual a él. Python la borra antes de comparar.
    var g = !c ? [] : b.filter(function (s) {
      var e = equipo(s), k = clave(s);
      return k === c || (e.length && ce.length && mismos(e, ce)) ||
        (e.length && e.every(function (m) { return c.indexOf(m) >= 0; })) ||
        (!e.length && k.length >= 2 && c.indexOf(k) === 0);
    });
    if (g.length || !c || !final) return g;
    // 🔑 EL PARECIDO DEL CICLO (`escuchar.resolver()`: `_parecido(camp, b)`, y sin la historia de cada lado), pero sólo
    // si engancha UN lado: Python se queda con el más parecido de dos, y acá el campeón sale anunciado en el chat
    // (auditoría de los lectores, punto 32). FATS BATTLES PALOOZA FECHA 7 (ACAD, #491, 19/10/2026) corta el equipo
    // campeón a los 60 —«…LORDVIRUZZ 🇨🇴 + S»— y sin esto la final no terminaba en vivo
    g = b.filter(function (s) { return parecidoNombre(camp, [s]) !== null || parecidoNombre(camp, [sinHistoria(s)]) !== null; });
    if (g.length === 1) return g;
    // 🔑 Y EL NOMBRE EN CUALQUIER LUGAR DE LA LÍNEA, sólo si engancha UN lado (punto 32): Snake Rap escribe
    // `1ER PUESTO: ┋ @Juancito//MCO` (SNAKE INSIGNIA 4/8, #430, 08/10/2026) y `<:CAMPEON1:…> ⋯ ⌞🇨🇴 @Prosu 🇨🇴⌝ ⋯
    // <:CAMPEON1:…>` (GODZ, #460, 12/10/2026), y en vivo esas finales no terminaban: el ciclo las carga con el padrón
    // («por mención»), y acá la mención ya llega como `@nombre`. ⚠️ Sin el pedazo del emoji que la línea se lleva
    // (`1:1446236128779698288>`, `<:CAMPEON1:14462`): esos números no son un nombre. ⚠️ Y desde 3 letras: «nc» está
    // adentro de demasiadas palabras, y un campeón equivocado acá sale anunciado en público
    var c2 = norm(String(camp).replace(/^\w*:\d+>/, '').replace(/<a?:[^\s>]*$/, ''));
    g = b.filter(function (s) { var k = clave(s); return !equipo(s).length && k.length >= 3 && c2.indexOf(k) >= 0; });
    return g.length === 1 ? g : [];
  }

  /* 🥉 `escuchar._tercero_del_podio()`, lo que hace falta para mirar (18/11/2026): el tercero que dice el PODIO, si
     nombra a uno solo. Sin esto la batalla por el tercer puesto no tenía ganador nunca, y con la llave terminada la
     página le ponía «SIN GANADOR» aunque el podio dijera quién quedó tercero (DDF · 19 CUP VOL. 2: «3ER LUGAR (3ER
     PUESTO):» y abajo «CRISZJ 🇵🇪»). Devuelve ese nombre tal cual, o ''; de qué lado es lo dice `campeonDe()` en
     `resolver()`. ⚠️ Dos juntos —«Bea + Dora», «DYNOCO / ERIAN», o el segundo en el renglón de abajo— son un tercero
     compartido: nada, como Python. Y sin el padrón: una mención sola no nombra a nadie acá */
  function continuacionPodio(l) {
    if (!String(l || '').trim() || PODIO.test(l) || CONTRA.test(l)) return false;
    if (rondasDe(l).length || /@(?:everyone|here)\b/i.test(l)) return false;
    return /<@!?\d+>/.test(l) || norm(l).length >= 2;
  }
  /* 🥉 `escuchar._solo_menciones()`: el renglón con nada más que menciones son las etiquetas de los del podio */
  function soloMenciones(l) {
    l = String(l || '');
    return (/<@!?\d+>/.test(l) || l.indexOf('@') >= 0) && !norm(l.replace(/<@!?\d+>/g, '').replace(/@[\w.]+/g, ''));
  }
  function terceroDelPodio(texto, deEquipo) {
    // la primera que nombra a alguien y no es una batalla: el encabezado `TERCER LUGAR` de su cruce también matchea
    // 🥉 y tampoco el formato ni el título con adorno: `tercerosDelPodio()`
    var m = tercerosDelPodio(texto)[0];
    if (!m) return '';
    var linea = m[1].replace(/<@!?\d+>/g, '');
    // 🥉 las menciones de abajo de un 3.º con nombre son sus etiquetas, no otro 3.º (FDS, #591, 08/11/2026)
    var sig = String(texto).slice(m.index + m[0].length).split('\n').concat(['', ''])[1];
    if (continuacionPodio(sig) && !(norm(linea) && soloMenciones(sig))) return '';
    // 👥 `deEquipo`: la línea entera si es un equipo («VILCA Y DANU» en una llave de « y », «A + B»); de cuál de los dos
    // lados es lo dice `resolver()`, sólo con los mismos integrantes (DDS, #602)
    if (deEquipo) return equipo(linea).length ? linea.trim() : '';
    var partes = linea.split(/\s[-–—/]\s|,|\s+y\s+|\+|&/).filter(function (x) { return norm(x); });
    return partes.length === 1 ? partes[0] : '';
  }

  /* quién pasó en cada batalla: el que aparece en la ronda siguiente */
  /* 🔑 LA MISMA PERSONA CON OTRO NOMBRE (02/10/2026), como `escuchar.resolver()` con `quien`. `quien(nombre)` —opcional,
     lo da la página con lo que sabe: la tabla, los alias y lo que el vigía reconoció en vivo— devuelve las claves de
     persona de un nombre. Un lado de esta ronda pasa si su persona es la de UN nombre de la ronda siguiente que ningún
     lado de esta ronda explica por su propio nombre, y uno a uno; pasa con el nombre de después, para que el cuadro lo
     una. Sin `quien`, como siempre: el vigía de «te toca» llama sin él. */
  function porPersona(R, sig, quien, sep) {
    var ren = {};
    if (!quien || !sig) return ren;
    sep = sep || {};
    var libres = {};
    sig[1].forEach(function (bb) {
      bb.forEach(function (x) {
        x = sinPokemon(x);
        // 🔍 el que ya tiene dueño por su nombre, igual o PARECIDO (`escuchar._explicado()`): desde que la página pasa por
        // parecido (punto 32), un nombre que alguien de esta ronda reclama por parecido no se le da a otro por persona
        if (equipo(x).length || explicado(x, R[1])) return;
        (quien(String(x).replace(HISTORIA, '')) || []).forEach(function (q) { (libres[q] = libres[q] || []).push(x); });
      });
    });
    var tomados = {};
    R[1].forEach(function (bb) {
      bb.forEach(function (s) {
        // 👥 y al que la bandera separa no se le busca otro nombre: ya se sabe que son dos (`escuchar.resolver()`)
        if (equipo(s).length || sep[clave(s)]) return;
        var xs = [];
        (quien(String(s).replace(HISTORIA, '')) || []).forEach(function (q) {
          (libres[q] || []).forEach(function (x) { if (xs.indexOf(x) < 0) xs.push(x); });
        });
        if (xs.length === 1) (tomados[xs[0]] = tomados[xs[0]] || []).push(s);
      });
    });
    Object.keys(tomados).forEach(function (x) { if (tomados[x].length === 1) ren[tomados[x][0]] = x; });
    return ren;
  }

  /* 🔑 LA MISMA `<@id>` EN LA RONDA SIGUIENTE ES LA MISMA PERSONA: `escuchar._por_mencion()` (CH, COMPE CHOP NUEVO CEO,
     #656, 13/11/2026), la mitad que no necesita el padrón. El vigía cambia cada mención por `@nombre` (`conNombres()`) y
     así ya se comparaba por nombre; pero cuando no puede, la mención llega cruda, `norm()` la borra y la clave vacía
     «aparecía» en cualquier lado de la ronda siguiente que también fuera una mención: dos menciones juntas daban
     «pasan 2», y `The Og` contra `<@Thebradty>` le daba la batalla a Thebradty, que no siguió. Ahora pasa la mención
     que está en UN solo lado de esta ronda y en UN solo lado de la siguiente, como en Python. El nombre que es la
     mención de después (`makma` contra `<@Makmah>`) necesita el padrón, y eso es del ciclo (ver arriba). */
  function mencionesDe(s) {
    var v = {};
    (String(s || '').match(/<@!?\d+>/g) || []).forEach(function (t) { v[t.replace(/\D/g, '')] = 1; });
    return Object.keys(v);
  }
  function porMencion(R, sig) {
    var enRonda = {};
    R[1].forEach(function (bb) { bb.forEach(function (s) { mencionesDe(s).forEach(function (d) { enRonda[d] = (enRonda[d] || 0) + 1; }); }); });
    var sigM = [];
    if (sig) sig[1].forEach(function (bb) { bb.forEach(function (x) { sigM.push(mencionesDe(sinPokemon(x))); }); });
    return function (s) {
      var ms = mencionesDe(s);
      if (!ms.length || ms.some(function (d) { return enRonda[d] > 1; })) return false;
      var xs = sigM.filter(function (m) { return ms.some(function (d) { return m.indexOf(d) >= 0; }); });
      return xs.length === 1 && ms.every(function (d) { return xs[0].indexOf(d) >= 0; });
    };
  }

  /* `escuchar._resolver_doble()`: en la doble eliminación el que pierde TAMBIÉN sigue, así que quién ganó sale de
     dónde aparece después —en ganadores, el que sigue ahí (en la última, el que no baja a perdedores); en perdedores,
     el que sigue; la final, el campeón, y la primera de dos, el que venía de perdedores— */
  function resolverDoble(rs, texto) {
    // las rondas de siempre son de la llave de ganadores (`G`): `escuchar._resolver_doble()`
    var grupo = function (r) { return r === DOBLE_P ? 'P' : r === 'FINAL' ? 'F' : 'G'; };
    var bats = [];
    rs.forEach(function (R) { R[1].forEach(function (b) { bats.push({ r: grupo(R[0]), b: b }); }); });
    var camp = lineaCampeon(texto), camp2 = renglonDeAbajo(texto);
    function aparece(x, desde, rondas, hasta) {
      var kx = clave(x);
      return !!kx && bats.slice(desde, hasta).some(function (o) {
        return rondas.indexOf(o.r) >= 0 && o.b.some(function (y) { return clave(y) === kx; });
      });
    }
    var finales = [];
    bats.forEach(function (o, i) { if (o.r === 'F') finales.push(i); });
    var gan = bats.map(function (o, i) {
      var sig = [];
      // un cruce con un solo nombre espera a su rival
      if (o.b.length < 2) return '';
      if (o.r === 'G') {
        sig = o.b.filter(function (x) { return aparece(x, i + 1, ['G']); });
        if (sig.length !== 1) {
          sig = o.b.filter(function (x) {
            return !aparece(x, i + 1, ['P']) && (!finales.length || aparece(x, i + 1, ['F']));
          });
        }
      } else if (o.r === 'P') {
        sig = o.b.filter(function (x) { return aparece(x, i + 1, ['P', 'F']); });
      } else {
        if (i !== finales[finales.length - 1]) sig = o.b.filter(function (x) { return aparece(x, 0, ['P'], i); });
        else {
          // con el parecido y el nombre en cualquier lugar de la línea, uno solo: Python acá también los acepta
          sig = campeonDe(camp, o.b, true);
          if (sig.length !== 1 && camp2) sig = campeonDe(camp2, o.b, true);
        }
      }
      return sig.length === 1 ? sig[0] : '';
    });
    var k = 0;
    return rs.map(function (R) { return [R[0], R[1].map(function (b) { return [b, gan[k++], '']; })]; });
  }

  /* 👥 EL MISMO NOMBRE CON OTRA BANDERA EN DOS BATALLAS DE LA MISMA RONDA (revisión del 20/11/2026, punto 15 de la
     auditoría de los lectores): `llaves_a_entrada.homonimos_de_ronda()` y `escuchar._sigue_con_su_bandera()`, con lo que
     la página tiene. En la MANIJA Y NUEVA ERA VOL.1 (CH, 29/09/2026, #569) «Number 🇺🇾» y «Number 🇻🇪» pelean dos
     octavos, y en cuartos está «Number 🇺🇾»: la página comparaba sin bandera y le daba el octavo también a Number VE —el
     veneco ganaba en vivo el octavo que perdió—. Python ya no lo hace desde d9a5423b4.
     Las mismas condiciones que Python: sólo lados de uno, cada vez con UNA bandera y no la misma, y nunca en FFA, en un
     draft (`escuchar.DRAFT`) ni en la doble eliminación. Esos pasan de ronda sólo con SU bandera.
     ⚠️ Y SIN LA LISTA NI LAS FIRMAS, SIEMPRE SE SEPARAN. Python junta a los dos cuando la misma cuenta firmó las dos
     combinaciones ('uno', JEIXDER 🇦🇷 y JEIXDER🇵🇪 en VALHALLA VOL1, ACAD, #400); la página no tiene `inscritos_hist`,
     así que ahí deja la batalla sin ganador, que es lo que dice cuando no sabe. En VALHALLA no cambia nada: ningún
     JEIXDER llega a octavos. ⚠️ Y sin servidor no se separa: el vigía y la página lo pasan siempre (`b.sv`), y sin
     él no se sabe si es FFA. */
  var DRAFT = /draft|reclut|absorbid|pandilla/i;
  function banderasDe(s) {
    return (String(s || '').replace(HISTORIA, '').match(new RegExp(BANDERA + BANDERA, 'gu')) || []).sort();
  }
  function deUno(s) {
    return String(s || '').indexOf(',') < 0 &&
      String(s || '').replace(HISTORIA, '').split(/[+&]/).filter(function (m) { return norm(m); }).length < 2;
  }
  function homonimosDeRonda(rs, texto, sv) {
    var sep = {};
    if (!sv || sv === 'FFA' || DRAFT.test(texto || '') || rs.some(function (R) { return R[0] === DOBLE_P; })) return sep;
    rs.forEach(function (R) {
      if (R[0] === 'TERCER LUGAR') return;
      var vistos = {};
      R[1].forEach(function (b, i) {
        b.forEach(function (s) {
          var k = clave(s);
          if (!k || !deUno(s)) return;
          var bs = banderasDe(s).filter(function (x, j, a) { return a.indexOf(x) === j; });
          (vistos[k] = vistos[k] || {})[i] = (vistos[k][i] || []).concat([bs]);
        });
      });
      Object.keys(vistos).forEach(function (k) {
        var bats = Object.keys(vistos[k]);
        if (bats.length < 2 || sep[k]) return;
        var todas = [].concat.apply([], bats.map(function (i) { return vistos[k][i]; }));
        if (todas.some(function (bs) { return bs.length !== 1; })) return;
        if (todas.some(function (bs) { return bs[0] !== todas[0][0]; })) sep[k] = 1;
      });
    });
    return sep;
  }
  /* ¿`s` aparece en la ronda siguiente (`crudos`: los lados y sus integrantes, como están escritos) con SU bandera?
     Siempre sí si no es de los que la bandera separa */
  function sigueConSuBandera(s, crudos, sep) {
    var k = clave(s);
    if (!sep[k]) return true;
    var bs = banderasDe(s).join();
    return crudos.some(function (x) { return clave(x) === k && banderasDe(x).join() === bs; });
  }

  function resolver(rs, texto, quien, sv) {
    // 👥 con la « y » de SU llave (`conY()`), y la de antes al salir: una llave no le presta su « y » a otra
    var lados = [], antes = CON_Y, antesN = NORMS;
    rs.forEach(function (R) { R[1].forEach(function (b) { b.forEach(function (x) { lados.push(x); }); }); });
    CON_Y = conY(lados);
    // 🔍 lo normalizado se recuerda mientras se lee esta llave, y se olvida al terminar (ver `norm()`)
    NORMS = NORMS || new Map();
    try { return resolverLlave(rs, texto, quien, sv); } finally { CON_Y = antes; NORMS = antesN; }
  }
  /* Cada batalla sale `[lados, ganador, nota]` y, si el ganador lo dio un parecido que otro lado de la ronda también
     reclama, un cuarto: `'disputado'` (ver abajo). Adentro lleva un cuarto que es un objeto (`via`, `motivo`, `slot`),
     para la negrita y para eso; se saca al final */
  /* 🔂 `escuchar._gano_la_otra()`: el que está en dos batallas de la ronda pasó por una (WOF, #814: Cast) */
  function ganoLaOtra(res, arbol) {
    var noms = arbol.map(function (R) { return R[0]; });
    if (noms.some(function (n, i) { return noms.indexOf(n) !== i; })) return;
    for (var q = 0; q + 1 < arbol.length; q++) {
      var lados = [].concat.apply([], arbol[q + 1][1]), suyos = [].concat.apply([], arbol[q][1]);
      if (lados.length > arbol[q][1].length || lados.concat(suyos).some(function (x) { return equipo(x).length; })) continue;
      var R = res.filter(function (x) { return x[0] === arbol[q][0]; })[0];
      R[1].forEach(function (x, i) {
        var g = (x[3] && x[3].ganan) || [];
        if (g.length < 2 || x[1]) return;
        // ⚠️ con otra bandera es otra persona («ZETRYKO 🇨🇴» y «ZETRYKO 🇨🇱»)
        var queda = g.filter(function (n) {
          return !clave(n) || !R[1].some(function (y, j) {
            var bm = banderasDe(y[1] || '').join(), bn = banderasDe(n).join();
            return j !== i && y[1] && clave(y[1]) === clave(n) && !(bm && bn && bm !== bn);
          });
        });
        if (queda.length === 1) { x[1] = queda[0]; x[2] = ''; }
      });
    }
  }
  function resolverLlave(rs, texto, quien, sv) {
    if (rs.some(function (R) { return R[0] === DOBLE_P; })) return resolverDoble(rs, texto);
    var arbol = rs.filter(function (R) { return R[0] !== 'TERCER LUGAR'; });
    var camp = lineaCampeon(texto), camp2 = renglonDeAbajo(texto), ter = null, terEq = '';
    var sep = homonimosDeRonda(rs, texto, sv);
    var res = rs.map(function (R) {
      var k = arbol.indexOf(R), sig = k >= 0 && k + 1 < arbol.length ? arbol[k + 1] : null;
      // la ronda siguiente, como la mira `escuchar.resolver()`: los lados sin el pokemon (`sig`), sin la historia
      // (`sig_l`) y los integrantes de sus equipos (`miembros`)
      var lados = [], miembros = [], eqs = [], sigU = [], sigH = [], miem = [], crudos = [];
      if (sig) {
        sig[1].forEach(function (b) {
          b.forEach(function (x) {
            x = sinPokemon(x);
            lados.push(clave(x));
            crudos.push(x);
            if (equipo(x).length) eqs.push(equipo(x));
            if (!x) return;
            if (sigU.indexOf(x) < 0) sigU.push(x);
            var xh = sinHistoria(x);
            if (sigH.indexOf(xh) < 0) sigH.push(xh);
            xh.split(/[+&]/).forEach(function (m) {
              m = m.trim();
              if (!norm(m)) return;
              miembros.push(norm(m));
              crudos.push(m);
              if (miem.indexOf(m) < 0) miem.push(m);
            });
          });
        });
      }
      var ren = porPersona(R, sig, quien, sep), pm = porMencion(R, sig);
      // 🔍 ¿por dónde pasa? El nombre de la ronda siguiente que es este lado, igual o PARECIDO: el lado entero, sin la
      // historia —`SAITO` es `SAITO(blody)`—, o uno de los integrantes de un equipo de después (`[SNOW] [VELATZ]`), sólo
      // para los lados de uno. Es `escuchar.resolver()` (punto 32): nunca con la clave vacía de una mención cruda
      var porDonde = function (s) {
        return parecidoNombre(s, sigU) || parecidoNombre(sinHistoria(s), sigH) ||
          (!equipo(s).length ? parecidoNombre(sinHistoria(s), miem) : null);
      };
      // 👥 y con su bandera si la bandera lo separa (`sigueConSuBandera()`)
      var aparece = function (s) { return (!!porDonde(s) && sigueConSuBandera(s, crudos, sep)) || pm(s); };
      // ¿por su nombre exacto? Lo que la página ya leía antes del parecido: ése nunca es una disputa
      var exactos = new Set(sigU.map(norm).concat(lados)), enEquipos = new Set(miembros);
      var exacto = function (s) {
        var n = norm(s), k = clave(s);
        return (!!n && exactos.has(n)) || (!!k && exactos.has(k)) || (!equipo(s).length && !!k && enEquipos.has(k)) || pm(s);
      };
      var bats = R[1].map(function (b, ib) {
        // 🥉 el tercero, si el podio nombra a uno de los dos (18/11/2026, ver `terceroDelPodio()`)
        // 👥 y entre equipos, sólo el que es ENTERO uno de los dos, con los mismos integrantes: `3ER PUESTO: VILCA Y DANU`
        // (DDS, #602), como `escuchar._tercero_del_podio()`. Sin parecidos ni pedazos: si no, nada
        if (R[0] === 'TERCER LUGAR') {
          if (ter === null) { ter = terceroDelPodio(texto); terEq = terceroDelPodio(texto, true); }
          var g3 = [];
          if (!b.some(function (s) { return equipo(s).length; })) g3 = ter ? campeonDe(ter, b) : [];
          else if (terEq) g3 = b.filter(function (s) { return equipo(s).length && mismos(equipo(s), equipo(terEq)); });
          return [b, g3.length === 1 ? g3[0] : '', '', null];
        }
        if (!sig) {
          // la última ronda: el campeón, si ya lo escribieron
          var g = campeonDe(camp, b, true);
          // el equipo partido en dos renglones, y el nombre en el de abajo
          if (g.length !== 1 && camp2 && /[+&]$/.test(camp)) g = campeonDe(camp + ' ' + camp2, b, true);
          if (g.length !== 1 && camp2) g = campeonDe(camp2, b, true);
          // 🔑 «CAMPEÓN: TEAM ANDRES» (`escuchar.equipo_de_uno()`, DDF, CIUDAD GÓTICA): el lado-equipo que tiene a esa
          // persona, si lo tiene uno solo
          if (g.length !== 1) {
            var mt = /^\s*(?:TEAM|EQUIPO)\s+(?:DEL?\s+)?(.+)$/i.exec(String(camp || '').replace(/\*\*|__|~~|\|\|/g, '').replace(/^[\s*`:]+|[\s*`]+$/g, ''));
            var qt = mt ? norm(mt[1].replace(HISTORIA, '')) : '';
            if (qt) {
              var lt = b.filter(function (s) {
                var ms = conSuY(String(s).replace(HISTORIA, '')).split(/[+&]/).filter(function (m) { return norm(m); });
                return ms.length > 1 && ms.some(function (m) { return norm(m) === qt; });
              });
              if (lt.length === 1) g = lt;
            }
          }
          // 🔑 `escuchar.resolver()`: si el campeón no engancha —DESGRACIAS EN
          // TOKYO VOL 11 dice `CAMPEÓN: JOVEN ALA` con el lado `PRR`, dos
          // alias de Hassan—, el SUB-CAMPEÓN lo dice. Sólo con dos lados, sólo
          // si engancha con uno, y nunca si la línea nombra a un equipo o a
          // los dos (`SUB-CAMPEÓN: [Nc] [Mcnadie]`, CARABOBO).
          if (g.length !== 1 && b.length === 2) {
            var sub = lineaSubcampeon(texto), ns = norm(sub);
            if (ns && !equipo(sub).length && (sub.match(/\[/g) || []).length <= 1) {
              var pierde = b.filter(function (s) {
                var k = clave(s);
                return k && (k === ns || (k.length >= 2 && ns.indexOf(k) >= 0));
              });
              if (pierde.length === 1) g = b.filter(function (s) { return s !== pierde[0]; });
            }
          }
          // sin línea CAMPEÓN, la negrita puede decirlo (`porNegrita()`): es `última ronda y no dice campeón`
          return [b, g.length === 1 ? g[0] : '', '', { motivo: !camp && g.length !== 1 ? 'sinCampeon' : '', via: 'campeon' }];
        }
        // 👥 el que la bandera separa pasa sólo con su bandera: ver `homonimosDeRonda()` (adentro de `aparece`)
        var ganan = b.filter(aparece), via = 'nombre';
        // 🔑 EL PARECIDO NO LE ROBA EL NOMBRE A OTRO DE LA RONDA (`escuchar.resolver()`, 19 CUP, DDF, 10/10/2026):
        // `KEIDER` se parece a `JEIXDER` y `AGUS` a `AGUSTIN`, pero el que está en la ronda siguiente es, con su nombre
        // exacto, otro de ESTA ronda. Sin esto la batalla quedaba «pasan 2»
        if (ganan.length > 1) {
          var rondaN = new Set(), sigN = new Set(sigU.map(clave).concat(miembros));
          R[1].forEach(function (bb) { bb.forEach(function (m) { rondaN.add(clave(m)); }); });
          var robado = function (n) {
            if (sigN.has(clave(n))) return false;
            var s = parecidoNombre(sinHistoria(n), sigH) || parecidoNombre(n, sigU) ||
              (equipo(n).length ? null : parecidoNombre(sinHistoria(n), miem));
            return s !== null && clave(s) !== clave(n) && rondaN.has(clave(s));
          };
          var sinRobar = ganan.filter(function (n) { return !robado(n); });
          if (sinRobar.length && sinRobar.length < ganan.length) ganan = sinRobar;
        }
        // el lado que es otra persona con otro nombre (`porPersona()`) pasa con el nombre de después; sólo el que no pasa
        // ya por el suyo, como `quien` en `escuchar.resolver()`
        var sust = {}, origen = {};
        b.forEach(function (s) { if (ren[s] && ganan.indexOf(s) < 0) { sust[s] = ren[s]; ganan.push(s); } });
        if (!ganan.length) {
          via = 'equipo';
          ganan = b.filter(function (s) { return equipo(s).length && eqs.some(function (e) { return mismos(e, equipo(s)); }); });
        }
        if (!ganan.length) {
          var subs = b.filter(function (s) { return equipo(s).length && eqs.some(function (e) { return dentro(equipo(s), e); }); });
          if (subs.length === 1) ganan = subs;
        }
        // los que pasan de dos equipos y se juntan (AGREEMENT DOOMSDAY)
        if (!ganan.length && b.length >= 2 && b.every(function (s) { return equipo(s).length; })) {
          var todos = [].concat.apply([], b.map(equipo));
          var fus = [];
          sig[1].forEach(function (bb) {
            bb.forEach(function (x) {
              var e = equipo(x);
              if (e.length && e.every(function (m) { return todos.indexOf(m) >= 0; }) &&
                  b.filter(function (s) { return equipo(s).some(function (m) { return e.indexOf(m) >= 0; }); }).length >= 2) fus.push(x);
            });
          });
          if (fus.length === 1) {
            var ef = equipo(fus[0]), resto = [];
            b.forEach(function (s) {
              String(conSuY(s)).split(/[+&]/).forEach(function (m) {
                m = m.trim();
                if (norm(m) && ef.indexOf(norm(m)) < 0) resto.push(m);
              });
            });
            return [[fus[0], resto.join(' + ')], fus[0], '', { via: 'equipo' }];
          }
        }
        if (Object.keys(sust).length) {
          b = b.map(function (s) { if (sust[s]) origen[sust[s]] = s; return sust[s] || s; });
          ganan = ganan.map(function (s) { return sust[s] || s; });
        }
        // 🔑 EL REVIVIDO NO PASÓ ESA BATALLA (`escuchar.resolver()`, COMPE DEL VACILE #1, URBF, 28/09/2026): en una de
        // dos «pasan los dos» sólo si uno aparece OTRA VEZ más abajo en la MISMA ronda —el segundo es el revivido—, así
        // que ganó el otro. ⚠️ CON OTRA BANDERA ES OTRA PERSONA (FAT BATTLES FECHA 6, ACAD, 09/10/2026: «🇨🇴 ZETRYKO» y
        // «ZETRYKO 🇨🇱»). ⚠️ Y nunca con la clave vacía de una mención cruda: dos menciones no son el mismo nombre
        if (b.length === 2 && ganan.length === 2) {
          var abajo = [];
          R[1].slice(ib + 1).forEach(function (bb) { bb.forEach(function (m) { abajo.push(m); }); });
          var rev = ganan.filter(function (n) {
            return abajo.some(function (m) {
              var bm = banderasDe(m).join(), bn = banderasDe(n).join();
              return !!clave(n) && clave(m) === clave(n) && !(bm && bn && bm !== bn);
            });
          });
          if (rev.length === 1) ganan = ganan.filter(function (n) { return n !== rev[0]; });
        }
        // 🔑 EL NOMBRE QUE CRECE DE UNA RONDA A LA OTRA (`crecioDe()`): pasa con el nombre de después
        var crecio = null;
        if (!ganan.length) {
          crecio = crecioDe(b, sigU, R[1], rs);
          if (crecio) {
            b = b.map(function (x) { return x === crecio[0] ? crecio[1] : x; });
            ganan = [crecio[1]];
            via = 'crece';
          }
        }
        var gan = ganan.length === 1 ? ganan[0] : '';
        var info = { ganan: ganan, motivo: ganan.length ? '' : 'nadie', via: origen[gan] ? 'persona' : via };
        if (gan && info.via === 'nombre' && !exacto(gan)) info.slot = porDonde(gan);
        if (gan && info.via === 'crece') info.slot = crecio[1];
        return [b, gan, ganan.length > 1 ? 'pasan ' + ganan.length : '', info];
      });
      // 🎲 «DISPUTADO»: el ganador que pasó por un parecido (o por crecer) a un nombre de la ronda siguiente que OTRO lado
      // de esta ronda, de otra batalla, también reclama —igual o parecido—. La página lo muestra como el ciclo, pero una
      // apuesta no se paga con eso (`ladoGanador()` de `bot/avisos.js`): lo que se paga con Puntos de Tienda no se
      // deshace, y dos que reclaman el mismo lugar es que uno de los dos no es (punto 32 de la auditoría). CEU, 11/11/2026:
      // «TEITO» pasa por su nombre y «Teito rap», de la otra batalla, por parecido al mismo «TEITO»: uno de los dos no
      // es. ⚠️ El que ya está con su nombre exacto en OTRO lugar de la ronda siguiente no reclama nada: «BLACK MOUSE»
      // sigue como «BLACK MOUSE» y no le disputa el «BLACK D MON» a «BLACK DEMON» (DDS, 31/03/2026)
      bats.forEach(function (x, ib) {
        var inf = x[3];
        if (!x[1] || !inf || !inf.slot) return;
        var sl = sinHistoria(inf.slot), ks = clave(inf.slot);
        inf.disputado = R[1].some(function (bb, jb) {
          return jb !== ib && bb.some(function (o) {
            if (exacto(o)) return !!ks && (clave(o) === ks || norm(o) === norm(inf.slot));
            return parecidoNombre(o, [inf.slot]) !== null || parecidoNombre(sinHistoria(o), [sl]) !== null;
          });
        });
      });
      return [R[0], bats];
    });
    ganoLaOtra(res, arbol);
    // 🔑 LA NEGRITA, CUANDO NADA MÁS LO DICE (`porNegrita()`). Como en Python, antes de que el podio diga el tercero: acá
    // el tercero ya viene puesto, y por eso `porNegrita()` no lo cuenta
    if (String(texto || '').indexOf('**') >= 0) {
      try { res = porNegrita(res, rs, texto); } catch (e) { /* la negrita no frena la llave */ }
    }
    try { res = porPalabras(res); } catch (e) { /* tampoco */ }
    return res.map(function (R) {
      return [R[0], R[1].map(function (x) { return [x[0], x[1], x[2]].concat(x[3] && x[3].disputado ? ['disputado'] : []); })];
    });
  }

  /* `llaves_web.enlazar()`: de qué batallas vienen los lados de cada una */
  /* ⚠️ «al hueco de al lado» supone que la llave va en orden, y no siempre va (Dos Generaciones Vol 2, 01/10/2026): sólo
     si lo que enganchó por nombre está en orden (`_en_orden()`). Y del grupo donde pasan dos, cualquiera de los dos */
  function enlazar(rondas) {
    var arbol = rondas.filter(function (R) { return R.r !== 'Tercer puesto'; });
    var miem = function (s) { return String(s || '').split(/[+,]/).map(norm).filter(Boolean); };
    var pasan = function (a) { var m = /pasan (\d+)/.exec(String(a[2] || '')); return m ? +m[1] : 1; };
    var enOrden = function (cur) {
      var ult = -1;
      for (var j = 0; j < cur.length; j++) {
        var l = cur[j][3];
        if (!l.length) continue;
        if (Math.min.apply(null, l) <= ult) return false;
        ult = Math.max.apply(null, l);
      }
      return true;
    };
    for (var k = 1; k < arbol.length; k++) {
      var prev = arbol[k - 1].b, cur = arbol[k].b, usos = prev.map(function () { return 0; });
      cur.forEach(function (b) {
        var m = [];
        b[0].forEach(function (s) { m = m.concat(miem(s)); });
        prev.forEach(function (a, i) {
          if (b[3].length >= b[0].length || usos[i] >= pasan(a)) return;
          // el que ganó; y si pasan varios, cualquiera de los lados
          var pasaron = pasan(a) < 2 ? miem(a[1]) : [].concat.apply([], a[0].map(miem));
          if (pasaron.some(function (x) { return m.indexOf(x) >= 0; })) {
            b[3].push(i);
            usos[i] += 1;
          }
        });
      });
      if (enOrden(cur)) {
        prev.forEach(function (_a, i) {
          if (usos[i]) return;
          for (var j = 0; j < cur.length; j++) {
            var b = cur[j];
            if (b[3].length < b[0].length && b[3].some(function (x) { return Math.abs(x - i) === 1; })) {
              b[3].push(i);
              usos[i] = 1;
              break;
            }
          }
        });
      }
      cur.forEach(function (b) { b[3].sort(function (x, y) { return x - y; }); });
    }
    return rondas;
  }

  /* `llaves_a_entrada._medio_cruce()`: el renglón `i` es un lado de una batalla escrita hacia abajo */
  function medioCruce(ls, i) {
    var sig = ls.slice(i + 1).filter(function (x) { return x.trim(); })[0] || '';
    var ant = ls.slice(0, i).filter(function (x) { return x.trim(); }).pop() || '';
    return VS_ADELANTE.test(sig) || (SEP.test(ant) && !ant.split(SEP_G).pop().trim());
  }

  /* el nombre del evento: `llaves_a_entrada.titulo()`, limpio para mostrarlo */
  function titulo(texto) {
    // ⚽ con fase de grupos, el título está ANTES del primer grupo: lo de adentro son nombres («* TROT 🇪🇸»), no títulos.
    // Sin el corte, sacar «Grupo 1» del título no alcanzaba: el nombre del evento pasaba a ser «TROT» (punto 33)
    if (gruposDe(texto)) {
      var ls0 = lineas(texto), corte = ls0.length;
      for (var c = 0; c < ls0.length; c++) {
        if (GRUPO_CAB.test(plano(ls0[c]).replace(/<a?:\w+:\d+>/g, ' ').trim())) { corte = c; break; }
      }
      texto = ls0.slice(0, corte).join('\n');
    }
    var ls = lineas(texto).slice(0, 6);
    for (var i = 0; i < ls.length; i++) {
      var l = ls[i];
      // 🐍 sin la «I» de adorno pegada a una barra, sin los guiones sueltos y sin «LLAVES» (Snake Rap, 07/10/2026)
      var s = l.replace(/<a?:\w+:\d+>|<@[&!]?\d+>/g, ' ')
        // 🍎 sin lookbehind (18/11/2026, ver el encabezado): la barra o el corchete de atrás se captura y vuelve
        .replace(/(\|)[Il](?=[\[\]{}|])|([\[\]{}|])[Il](?=\|)/g, '$1$2 ')
        .replace(/[^\p{L}\p{N}_\s.\-]/gu, ' ').replace(/(^|\s)[-.]{2,}(?=\s|$)/g, '$1 ')
        .replace(/\s+/g, ' ').trim();
      if (s.length < 3 || !/\p{L}/u.test(s)) continue;
      // ⚽ y un grupo no es el nombre de nada: `llaves_a_entrada.TITULO_GENERICO`
      if (/^(?:llaves?|brackets?|llaves? oficial(?:es)?|cruces|enfrentamientos?|emparejamientos|(?:fase de )?grupos?(?:\s+[a-z0-9]{1,2})?|(?:batalla|cruce|duelo|combate|match)\s*(?:n[°º]\s*)?#?\s*\d{1,2})$/i.test(s)) continue;
      // 🥊 ni el primero de una batalla escrita en renglones («Onzas.s / VS / Marcosq14», WOF, #814)
      if (medioCruce(ls, i)) continue;
      if (buscarRonda(s) || nombresDeLinea(l).length) continue;
      return quitarBordes(s.slice(0, 60), ['_', '*', '~', ' ']).trim();
    }
    return '';
  }

  var PARTIDA_MS = 3 * 3600 * 1000;
  function rondaN(r) { r = ALIAS[r] || r; return ORDEN.indexOf(r); }

  /* `escuchar._podio_de()`: ¿`t` es SÓLO el podio de la llave `rs`? La línea
     CAMPEÓN sin batallas, la llave con su FINAL y el campeón, un finalista */
  function podioDe(t, rs) {
    var camp = lineaCampeon(t);
    if (!camp || rondasDe(t).some(function (R) { return R[1].length; })) return false;
    var fin = [];
    rs.forEach(function (R) { if (rondaN(R[0]) === rondaN('FINAL')) fin = fin.concat(R[1]); });
    if (!fin.length) return false;
    var nc = norm(camp.replace(/<@!?\d+>/g, ''));
    if (!nc) return true;
    return fin.some(function (b) {
      return b.some(function (lado) {
        return String(lado).split(/[+,&]/).some(function (x) {
          x = norm(x);
          return x.length >= 2 && (nc.indexOf(x) >= 0 || x.indexOf(nc) >= 0);
        });
      });
    });
  }

  /* `escuchar.unir_partidas()`: la llave que vino en dos mensajes, en uno.
     🔴 Y EL PODIO EN SU PROPIO MENSAJE (FFA WORLD CUP, 27/09/2026): ver allá
     🔴 CADA MENSAJE SE COMPARA CON EL ÚLTIMO BLOQUE DE SU CANAL, NO CON EL ÚLTIMO DE LA LISTA (DESGRACIAS EN TOKYO VOL 34
     2vs2, FFA, 22/11/2026). Python recibe los mensajes de UN canal; acá llegan los de todos los servidores juntos (el
     vigía, `chatVivo()`, y la página, `nucleo.js`), ordenados por id. La llave de VERSO STYLE de otro servidor salió a
     las 5:58 PM, entre los octavos de FFA (5:47) y su segunda mitad (6:12): la segunda mitad se comparó con ESA, no se
     pegó y fue otra llave —sin título, así que se llamó como el renglón «[NC + ORIGI] 🆚 [ ]», después «NEO ZIGNOS» y
     después «el evento de Freestyle For All»—, con su propio «Arrancó», sus cruces sin imagen y el podio suelto (sin
     campeón). Se juntaron recién a las 9:33 PM, cuando VERSO STYLE salió de la ventana de 3 horas, y el bot anunció
     como nuevo un «pasan · Octavos» de dos horas antes */
  var DOBLE_JUNTA_MS = 30 * 60000;
  /* `escuchar._ronda_sin_titulo()`: la ronda que vino en su propio mensaje y SIN título (Backtime, FFA, 25/11/2026: los
     cuartos eran «⚔️ BATALLA 1 … 4» y nada más). Es la que SIGUE a la última de la llave si, leída con ese título, da
     una sola ronda de dos batallas o más, no más que la anterior y con dos personas o más de la anterior */
  function rondaSinTitulo(t, rs0) {
    if (!rs0.length || rondasDe(t).length) return null;
    var ult = ALIAS[rs0[rs0.length - 1][0]] || rs0[rs0.length - 1][0];
    var i = ESCALERA.indexOf(ult);
    if (i < 0 || ult === 'FINAL') return null;
    var sig = ESCALERA[i + 1], rs = rondasDe(sig + '\n' + t);
    if (rs.length !== 1 || rs[0][0] !== sig) return null;
    var antes = [];
    rs0.forEach(function (R) { if ((ALIAS[R[0]] || R[0]) === ult) antes = antes.concat(R[1]); });
    if (rs[0][1].length < 2 || rs[0][1].length > antes.length) return null;
    function gente(bs) {
      var g = new Set();
      bs.forEach(function (b) { b.forEach(function (x) { String(x).replace(HISTORIA, '').split(/[+&,]/).forEach(function (q) { if (norm(q)) g.add(norm(q)); }); }); });
      return g;
    }
    var a = gente(antes), n = 0;
    gente(rs[0][1]).forEach(function (q) { if (a.has(q)) n++; });
    return n >= 2 ? sig : null;
  }
  function unirPartidas(ms) {
    var bloques = [], ultimo = {}, conRondas = {};
    ms.slice().sort(function (a, b) { return a.id < b.id ? -1 : a.id > b.id ? 1 : 0; }).forEach(function (m) {
      var t = traducir(plano(m.texto || ''));
      var rs = rondasDe(t);
      var b = Object.prototype.hasOwnProperty.call(ultimo, String(m.canal)) ? ultimo[String(m.canal)] : null;
      // 🔑 la ronda se pega a la ÚLTIMA LLAVE CON RONDAS del canal, no al último mensaje: un «SUPLENTE: …» o un
      // «@everyone» en el medio cortaban la cadena (Backtime, FFA, 25/11/2026). `escuchar.unir_partidas()`
      var bp = Object.prototype.hasOwnProperty.call(conRondas, String(m.canal)) ? conRondas[String(m.canal)] : null;
      var cerca = !!(bp && m.autor && m.autor === bp.autor && m.canal === bp.canal && m.pub - bp.ult <= PARTIDA_MS);
      var sig = cerca && !rs.length ? rondaSinTitulo(t, bp.rs) : null;
      if (cerca && (sig || (rs.length && rondaN(rs[0][0]) > rondaN(bp.rs[bp.rs.length - 1][0])))) {
        bp.texto += '\n' + (sig ? sig + '\n' : '') + (m.texto || '');
        bp.ult = m.pub;
        bp.ed = Math.max(bp.ed, m.ed || 0);
        bp.rs = rondasDe(traducir(plano(bp.texto)));
        return;
      }
      // la llave de perdedores en su propio mensaje, aunque la escriba OTRO: `escuchar.unir_partidas()`
      if (b && rs.length && b.rs.length && rs[0][0] === DOBLE_P && m.canal === b.canal &&
          !b.rs.some(function (R) { return R[0] === DOBLE_P || R[0] === 'FINAL'; }) && m.pub - b.ult <= DOBLE_JUNTA_MS) {
        b.texto += '\n' + (m.texto || '');
        b.ult = m.pub;
        b.ed = Math.max(b.ed, m.ed || 0);
        b.rs = rondasDe(traducir(plano(b.texto)));
        return;
      }
      if (b && b.rs.length && !b.podio && m.autor && m.autor === b.autor && m.canal === b.canal &&
          m.pub - b.ult <= PARTIDA_MS && podioDe(t, b.rs)) {
        b.texto += '\n' + (m.texto || '');
        b.ult = m.pub;
        b.ed = Math.max(b.ed, m.ed || 0);
        b.podio = true;
        return;
      }
      var nuevo = { id: m.id, canal: m.canal, sv: m.sv, g: m.g, autor: m.autor, pub: m.pub,
        ed: m.ed || m.pub, ult: m.pub, texto: m.texto || '', rs: rs };
      bloques.push(nuevo);
      ultimo[String(m.canal)] = nuevo;
      if (rs.length) conRondas[String(m.canal)] = nuevo;
    });
    return bloques;
  }

  /* 🔑 EL EQUIPO QUE LA LLAVE NOMBRA CON UN SOLO NOMBRE: «[TEAM VENECIA]» en
     un 2VS2 son dos personas (Dlx, 28/09/2026, con la VOL 16 en juego). La
     misma regla que `faltan_en_equipos()` de bot/llaves_a_entrada.py: si los
     demás lados de la primera ronda son todos del mismo tamaño y la gran
     mayoría, el de un nombre cuenta ese tamaño. En un MULTIVERSE, nada. */
  function faltanEnEquipos(rs) {
    var e = equiposConNombre(rs);
    return e[0].length * Math.max(e[1] - 1, 0);
  }
  /* `equipos_con_nombre()`: [los lados de un nombre que son un equipo, de cuántos].
     La página los dibuja como equipo, sin perfil (Dlx, 29/09/2026: «TEAM
     VENECIA no es un participante… es un equipo»). */
  function equiposConNombre(rs) {
    if (!rs.length) return [[], 0];
    var tams = [], solos = [];
    rs[0][1].forEach(function (b) {
      b.forEach(function (lado) {
        var n = String(lado).replace(HISTORIA, '').split(/[+&]/).filter(function (m) { return norm(m); }).length;
        if (n) tams.push(n);
        if (n === 1) solos.push(lado);
      });
    });
    var grandes = tams.filter(function (t) { return t >= 2; });
    var k = grandes[0];
    if (!grandes.length || grandes.some(function (t) { return t !== k; }) || !solos.length || grandes.length < 3 * solos.length) {
      return [[], 0];
    }
    return [solos, k];
  }

  /* `repetidos_en_la_primera()`: el que revive aparece dos veces en la primera
     ronda y ocupa dos lugares. Dlx, 28/09/2026: «en sí el formato es de 16»
     (COMPE DEL VACILE 1: Majiztral dos veces en octavos). */
  function repetidosEnLaPrimera(rs) {
    // 🔴 en la doble no: la llave de ganadores repite a quien gana (`repetidos_en_la_primera()`)
    if (!rs.length || rs.some(function (R) { return R[0] === DOBLE_P; })) return 0;
    var vistos = {}, extra = 0;
    rs[0][1].forEach(function (b) {
      b.forEach(function (lado) {
        String(lado).replace(HISTORIA, '').split(/[+&]/).forEach(function (m) {
          var k = norm(m.replace(HISTORIA, ''));
          if (!k) return;
          if (vistos[k]) extra++;
          vistos[k] = 1;
        });
      });
    });
    return extra;
  }

  /* 🔑 `llaves_a_entrada.plantel()`, sin el padrón: la gente de TODAS las
     rondas. 🔴 El paréntesis se saca antes de partir —`gekto(chianluka+makma)`
     partido por `+` daba `gektochianluka` y `makma)`: ELRAP FECHA 6 contaba
     34 donde Python dice 29—, y lo de adentro cuenta sólo si es alguien nuevo.
     ⚠️ Se parte por `+ , /` y « - », NO por `&`: igual que Python y que los
     puntos (`sheet/equipos.py`), porque hay gente que se llama `prove&shows`. */
  var PAREN = /[(（][^)）]*[)）]?/g;
  // ⚽ `gr` es la fase de grupos (`gruposDe()`): los que cayeron en su grupo no están en ninguna batalla y también
  // jugaron, como en `llaves_a_entrada.plantel()`. Entran si no son alguien ya contado
  function plantel(rs, gr) {
    var out = {}, adentro = {};
    rs.forEach(function (R) {
      // 🧩 «Ganador semifinal 1» no compitió: el mismo filtro que `llaves_a_entrada.plantel()`
      var cup = codigosDeRonda([].concat.apply([], R[1]));
      R[1].forEach(function (b) {
        b.forEach(function (n) {
          if (esCasillero(n) || cup[llano(n)]) return;
          n = sinPokemon(String(n || ''));
          (n.match(PAREN) || []).forEach(function (x) {
            x.replace(/[()（）]/g, '').split(/[+,\/]/).forEach(function (p) {
              if (norm(p).length >= 2) adentro[norm(p)] = 1;
            });
          });
          var partes = n.replace(PAREN, '').split(/[+,\/]|\s-\s/);
          partes.forEach(function (p) {
            var k = norm(p);
            if (k.length >= 2 || (k && partes.length === 1)) out[k] = 1;
          });
        });
      });
    });
    var ya = function (k) {
      return out[k] || Object.keys(out).some(function (c) {
        return Math.min(k.length, c.length) >= 4 && (c.indexOf(k) === 0 || k.indexOf(c) === 0);
      });
    };
    Object.keys(adentro).sort().forEach(function (k) { if (!ya(k)) out[k] = 1; });
    (gr || []).forEach(function (x) {
      var k = norm(x[1]);
      if (k && !ya(k)) out[k] = 1;
    });
    return Object.keys(out).length;
  }

  /* ── la NAVE DE FUNA (CYPHER, aniquilación) ─────────────────────────────
     `escuchar.funa_de()` y `escuchar.medallas_de()`: la fase de eliminación es
     una lista, un nombre por renglón, con ❌ en los que cayeron (Dlx,
     29/09/2026). Lo que sigue —final, podio— se lee como cualquier llave. */
  // 🔑 y la NAVE DE EXTERMINACIÓN (FFA, 03/10/2026): el mismo formato con otro nombre (`escuchar.FUNA`)
  // 💀 y «CHYPHER» (LA SUPERVIVENCIA, 05/11/2026): `escuchar.FUNA` y `escuchar.CAYO`
  var FUNA = /FASE\s+DE\s+ELIMINACI[OÓ]N|NAVE\s+DE\s+FUNA|ANIQUILACI[OÓ]N|EXTERMINACI[OÓ]N|\bCH?[IY]PH?ER\b/i;
  var CAYO = /[❌✖✗✘❎\u{1F6AB}\u{1F480}]/gu;
  // 🏅 el cuarto del podio, aparte de MEDALLA (`escuchar.CUARTO`)
  var CUARTO = '\u{1F3C5}';
  // «ELIMINADO #3», «eliminado #1», «ELIMNINADO #6»: cayó, como la ❌ (`escuchar.ELIMINADO`)
  var ELIMINADO = /(^|[^\p{L}\p{N}_])ELIM[\p{L}\p{N}_]{0,4}NAD[OA]S?(?![\p{L}\p{N}_])(?:\s*#?\s*\d+)?/giu;
  // el adorno que sigue en el mismo renglón (`escuchar.COLA`)
  var COLA = /\s*(?:[─━═]{3,}|●❯|❮●).*$/u;
  // «Shisui (VELATZ)» (`escuchar._PAREN`)
  // 🔴 CON OTRO NOMBRE (18/11/2026): se llamaba `PAREN`, como la de `plantel()` de arriba, y en el mismo IIFE el segundo
  // `var` pisaba al primero: `plantel()` partía con ésta y contaba mal a la gente (19 CUP HALLOWEEN daba 13, Python 11)
  var PAREN_SIGUE = /^(.+?)\s*\(\s*([^()]+?)\s*\)(.*)$/u;
  var UNO = /[『「⌞\[]\s*([^』」⌝\]]+?)\s*[』」⌝\]]/u;
  var MEDALLA = { '\u{1F947}': 1, '\u{1F948}': 2, '\u{1F949}': 3 };
  var PUNTAS = ' .·▪️*_`:-–—️';
  function recortar(s) {
    var a = Array.from(String(s || ''));
    while (a.length && PUNTAS.indexOf(a[0]) >= 0) a.shift();
    while (a.length && PUNTAS.indexOf(a[a.length - 1]) >= 0) a.pop();
    return a.join('');
  }
  function unoDeRenglon(l) {
    var s = plano(String(l || '')).trim().replace(/^[>\s]+/, '').replace(COLA, '');
    CAYO.lastIndex = 0;
    ELIMINADO.lastIndex = 0;
    var cayo = CAYO.test(s) || ELIMINADO.test(s);
    ELIMINADO.lastIndex = 0;
    s = s.replace(CAYO, '').replace(ELIMINADO, '$1').replace(/<@&\d+>|@everyone|@here|▋/g, '');
    s = s.replace(/^\s*(?:\d{1,3}\s*[-.)–—]\s*|[▪️•·*\-–—]+\s*)/u, '');
    var c4 = s.indexOf(CUARTO);
    if (c4 >= 0) s = s.slice(0, c4);
    var m = UNO.exec(s);
    var t = recortar(sinMarcas(m ? m[1] : s));
    MENCION.lastIndex = 0;
    if (!(norm(t) || MENCION.test(t)) || norm(t).length > 28) return null;
    if (SEP.test(t) || buscarRonda(t) || PODIO.test(t) || FUNA.test(t)) return null;
    return [t, cayo];
  }
  function funaDe(texto) {
    var fu = funaInterna(texto);
    return fu ? fu.map(function (x) { return [x[0], x[1]]; }) : null;
  }
  // en qué ronda cayó cada uno («ELIMINADO #3»), en el orden de `funaDe()`, o null (`escuchar.funa_rondas()`).
  // Dlx, 03/10/2026: «¿podrías dar más detalles?… en este caso sí». Sólo se muestra: los puntos no cambian
  function funaRondas(texto) {
    var fu = funaInterna(texto);
    var rs = fu ? fu.map(function (x) { return x[2]; }) : [];
    return rs.some(function (r) { return r; }) ? rs : null;
  }
  function rondaDe(l) {
    ELIMINADO.lastIndex = 0;
    var m = ELIMINADO.exec(plano(String(l || '')).replace(COLA, ''));
    ELIMINADO.lastIndex = 0;
    var d = m ? /\d+/.exec(m[0]) : null;
    return d ? parseInt(d[0], 10) : null;
  }
  function funaInterna(texto) {
    var ls = lineas(plano(texto || ''));
    for (var i = 0; i < ls.length; i++) {
      if (!FUNA.test(ls[i]) || nombresDeLinea(ls[i]).length) continue;
      var out = [];
      var fin = ls.length;
      for (var j = i + 1; j < ls.length; j++) {
        // 🏅 `VANDU 🏅 **4to lugar**`: lo de la medalla en adelante no es del renglón de la fase (`escuchar._funa()`)
        var l = ls[j].replace(/^[ >#*_]+/, '').indexOf(CUARTO) === 0 ? ls[j] : ls[j].split(CUARTO)[0];
        if (!l.trim()) continue;
        if (FUNA.test(l) && !nombresDeLinea(l).length) continue;
        if (nombresDeLinea(l).length || buscarRonda(l) || PODIO.test(l) ||
            Object.keys(MEDALLA).some(function (x) { return l.indexOf(x) >= 0; })) { fin = j; break; }
        var u = unoDeRenglon(l);
        if (u) out.push([u[0], u[1], u[1] ? rondaDe(l) : null]);
      }
      if (out.length >= 4) {
        // 🔑 «Shisui (VELATZ)»: el de los paréntesis, si es quien sigue en la llave (`escuchar._quien_sigue()`)
        var despues = {};
        ls.slice(fin).forEach(function (l3) { nombresDeLinea(l3).forEach(function (n) { despues[norm(n)] = 1; }); });
        return out.map(function (x) { return [quienSigue(x[0], despues), x[1], x[2]]; });
      }
    }
    return null;
  }
  function quienSigue(n, despues) {
    var m = PAREN_SIGUE.exec(n);
    if (!m) return n;
    var afuera = m[1].trim(), adentro = m[2].trim();
    return norm(adentro) && despues[norm(adentro)] && !despues[norm(afuera)] ? adentro : n;
  }
  function medallasDe(texto) {
    var out = {};
    lineas(plano(texto || '')).forEach(function (l) {
      var s = l.trim().replace(/^[>#*_ ]+/, '');
      var c = Array.from(s)[0], n = MEDALLA[c] || (c === CUARTO ? 4 : 0);
      if (!n || out[n] || PODIO.test(s)) return;
      var t = sinMarcas(recortar(s.slice(c.length)));
      MENCION.lastIndex = 0;
      if (norm(t) || MENCION.test(t)) out[n] = t;
    });
    return out;
  }

  /* ⚽ LA FASE DE GRUPOS: `escuchar.grupos_de()`, [[grupo, nombre, pasa]…] o null. El MUNDIALITO (ACAD, #482, 17/10/2026)
     abre con «### 🏆 Grupo 1» y cuatro renglones `* PANCHOK 🇨🇱 ⚽️`, cuatro grupos, y después semis y final; la COPA DE
     GRUPOS (ACAD, #401, 03/10/2026), seis grupos y después cuartos. Sin esto la página en vivo los llamaba «Grupo 1» y
     «GRUPO A» —el primer renglón— y contaba sólo a los de las rondas: 4 donde jugaron 13 y 13 donde jugaron 26
     (auditoría de los lectores del 19/11/2026, punto 33). ⚠️ Desde dos grupos y seis nombres; se corta en la primera
     ronda, batalla o podio. La marca (⚽, ✅…) dice quién pasa */
  var GRUPO_CAB = /^[^\p{L}\p{N}]*grupo\s*([a-z0-9]{1,2})[^\p{L}\p{N}]*$/iu;
  var PASA_GRUPO = ['⚽', '✅', '✔', '➡', '⭐', '\u{1F51D}'];
  function gruposDe(texto) {
    var out = [], g = null, ls = lineas(plano(texto || ''));
    for (var i = 0; i < ls.length; i++) {
      var l = ls[i], s = l.replace(/<a?:\w+:\d+>/g, ' ').trim();
      if (!s) continue;
      var m = GRUPO_CAB.exec(s);
      if (m) { g = m[1].toUpperCase(); continue; }
      if (g === null) continue;
      if (nombresDeLinea(l).length || buscarRonda(l) || PODIO.test(l) ||
          Object.keys(MEDALLA).some(function (x) { return l.indexOf(x) >= 0; })) break;
      var u = unoDeRenglon(l);
      if (!u) continue;
      var pasa = PASA_GRUPO.some(function (x) { return l.indexOf(x) >= 0; });
      var n = u[0];
      PASA_GRUPO.forEach(function (x) { n = n.split(x).join(' '); });
      n = recortarCon(n.split('️').join(' ').replace(/\s+/g, ' '), ' *-•·');
      if (norm(n)) out.push([g, n, pasa]);
    }
    var gs = {};
    out.forEach(function (x) { gs[x[0]] = 1; });
    return Object.keys(gs).length >= 2 && out.length >= 6 ? out : null;
  }
  // `str.strip(chars)` de Python: lo de las puntas que está en `chars`
  function recortarCon(s, chars) {
    var a = Array.from(String(s || ''));
    while (a.length && chars.indexOf(a[0]) >= 0) a.shift();
    while (a.length && chars.indexOf(a[a.length - 1]) >= 0) a.pop();
    return a.join('');
  }

  /* 🔑 LA LLAVE PARA LA PÁGINA, con la misma forma que `datos/llaves_t1.json` */
  function aLlave(b, quien) {
    var texto = traducir(plano(b.texto));
    var rs = b.rs || rondasDe(texto);
    // 🧩 «Ganador semifinal 1» es quien ganó esa semi (o todavía nadie): ver `sinCasilleros()`
    if (rs.some(function (R) { return R[1].some(function (x) { return x.some(function (l) { return esCasillero(l) || ganadorConNombre(l); }); }); })) {
      var sinCas = sinCasilleros(texto, function (t) { return resolver(rondasDe(t), t, quien, b.sv); });
      if (sinCas !== texto) { texto = sinCas; rs = rondasDe(texto); }
    }
    // 🔑 una nave de funa se ve desde la fase, antes de que haya una batalla
    var fu = funaDe(texto);
    // y en qué ronda cayó cada uno, si la llave lo dice: la página lo muestra ronda por ronda
    var fr = fu ? funaRondas(texto) : null;
    if (rs.length < 1 && !fu) return null;
    var coma = function (s) { return String(s || '').split(/\s*[+&]\s*/).filter(Boolean).join(', '); };
    var rondas = resolver(rs, texto, quien, b.sv).map(function (R) {
      return { r: ETIQUETA[R[0]] || R[0], b: R[1].map(function (x) {
        // 🎲 y el quinto, sólo si el ganador está «disputado» (ver `resolverLlave()`): las apuestas no se pagan con él
        return [x[0].map(coma), coma(x[1]), x[2], []].concat(x[3] ? [x[3]] : []);
      }) };
    });
    // la final de una nave de funa que no dice CAMPEÓN pero sí «🥇 tam»
    // (`llaves_a_entrada.filas_funa()`)
    if (fu) {
      var med = medallasDe(texto), F = rondas.filter(function (R) { return R.r === ETIQUETA.FINAL; })[0];
      if (F && F.b.length === 1 && !F.b[0][1] && med[1]) {
        var gm = F.b[0][0].filter(function (s) { return clave(s) && clave(s) === clave(med[1]); });
        if (gm.length === 1) F.b[0][1] = gm[0];
      }
    }
    // 🔑 en la doble la gran final puede ser dos (la revancha, FFA 08/10/2026): termina cuando la última tiene ganador
    var Rf = rondas.length ? rondas[rondas.length - 1] : null;
    var dob = rs.some(function (R) { return R[0] === DOBLE_P; });
    var fin = rs.length && rs[rs.length - 1][0] === 'FINAL' && Rf && (Rf.b.length === 1 || (dob && Rf.b.length === 2)) &&
      Rf.b[Rf.b.length - 1][1];
    return {
      vivo: true, id: b.id, nombre: titulo(b.texto) || 'La llave', sv: b.sv || '',
      // la misma cuenta que el ciclo (`filas_de()`): la que elige la escala de puntos. ⚽ Con la fase de grupos adentro
      participantes: Math.max(plantel(rs, gruposDe(texto)) + repetidosEnLaPrimera(rs) + faltanEnEquipos(rs), fu ? fu.length : 0),
      rondas: enlazar(rondas), tabla: [],
      sin: equiposConNombre(rs)[0],
      funa: fu ? fu.map(function (x, i) { return fr && fr[i] ? [x[0], x[1], fr[i]] : x; }) : undefined,
      links: b.g && b.canal ? ['https://discord.com/channels/' + b.g + '/' + b.canal + '/' + b.id] : [],
      pub: b.pub, ed: b.ed, terminada: !!fin,
      // la ronda que se está jugando: la última que tiene batallas sin ganador
      enJuego: (function () {
        for (var i = rondas.length - 1; i >= 0; i--) {
          if (rondas[i].r !== 'Tercer puesto' && rondas[i].b.some(function (x) { return !x[1]; })) return rondas[i].r;
        }
        return rondas.length ? rondas[rondas.length - 1].r : fu ? 'Fase de eliminación' : '';
      })()
    };
  }

  /* ── los veredictos en vivo ────────────────────────────────────────────
     🔑 Dlx, 28/09/2026: «tienes que estar pendiente de todos los canales de
     eventos cuando hay un evento en vivo… en veredictos está todo lo que
     pasó». Snake Rap juega sus 5 VIDAS en #veredictos, sin llave: un título
     `# A 🆚 B` por batalla y un mensaje por juez con el nombre que vota.

     Esto arma las batallas —el último voto de cada juez, y gana la mayoría—
     y devuelve las tandas que son un formato de VIDAS con la forma de una
     llave, para que las dibuje `vidasVista()` de la página. ⚠️ SÓLO PARA
     MIRAR: los puntos los sigue sacando el ciclo, de las batallas cargadas.

     ⚠️ Lo que el texto no dice no se inventa: un juez que vota con una
     imagen no cuenta, y un empate queda sin ganador. En un formato de vidas
     el que gana SE QUEDA, así que un empate lo desempata la batalla de
     después: el que sigue peleando es el que ganó (y si la de después es la
     misma pareja, fue una réplica). */
  var TANDA_MS = 45 * 60000;
  function menorId(a, b) {
    return a.length !== b.length ? a.length - b.length : a < b ? -1 : a > b ? 1 : 0;
  }
  /* 🔁 LA RÉPLICA ESCRITA COMO TÍTULO NO ES OTRA PERSONA (19/11/2026): `# REPLICA : RAIZER VS DIOS` (RANKED 2, #632,
     FDS, 13/11) son RAIZER y DIOS, no alguien llamado «REPLICA : RAIZER»; igual `Mcnadie vs Pichu (réplica)` (DDF,
     26/10). Sólo la palabra sola: «REPLICAS» o «SIN RÉPLICA» al final no son la marca. `escuchar.REPLICA_ANTES` */
  var REPLICA_ANTES = /^([\s#*_~>|`]*)r[eé]plica(?![\p{L}\p{N}])\s*[:：\-–—]*\s*/iu;
  var REPLICA_ENTRE = /\s*\(\s*r[eé]plica\s*\)/giu;
  function sinReplica(l) {
    var s = String(l || ''), x = s.replace(REPLICA_ANTES, '$1').replace(REPLICA_ENTRE, '');
    return { l: x, rep: x !== s };
  }
  /* ⚠️ en un 5 vidas la réplica sigue siendo su propia batalla: `vidasDeTanda()` ya le pone «réplica» a la de antes
     cuando la de después es la misma pareja (`escuchar._titulo_batalla()`) */
  function tituloBatalla(t) {
    var ls = lineas(t);
    for (var i = 0; i < ls.length; i++) {
      var ns = nombresDeLinea(sinReplica(ls[i].replace(/^\s*#+\s*/, '')).l);
      if (ns.length === 2) return ns.map(sinMarcas);
    }
    return null;
  }
  /* el voto de un juez: un renglón con un solo nombre (`**FAZER 🇦🇷**`, `# ***DELUXE***`). 🏛️ Una mano sola
     es `<izq>` o `<der>`: 🫲 / 👈 el de la izquierda del título, 🫱 / 👉 el de la derecha (la ACADEMIA,
     04/10/2026). Ver `escuchar.MANO_IZQ` */
  function votoDe(t) {
    var ls = lineas(t).map(function (x) { return x.trim(); }).filter(Boolean);
    if (ls.length !== 1) return '';
    var mano = ls[0].replace(/^#+\s*/, '').replace(/[\u{1F3FB}-\u{1F3FF}\uFE0F]/gu, '').trim();
    if (mano === '\u{1FAF2}' || mano === '\u{1F448}') return '<izq>';
    if (mano === '\u{1FAF1}' || mano === '\u{1F449}') return '<der>';
    // 🏳️ el voto que es sólo la bandera del ganador (URBF, IDS V.3): `escuchar._voto_de()`
    var b = /^[\s*_~|>]*([\u{1F1E6}-\u{1F1FF}]{2})[\s*_~|]*$/u.exec(mano);
    if (b) return '<bandera>' + b[1];
    return norm(ls[0].replace(/^#+\s*/, '').replace(MARCAS, ''));
  }
  function veredictos(rows) {
    var porCanal = {}, tandas = [];
    (rows || []).slice().sort(function (a, b) { return menorId(String(a.id), String(b.id)); })
      .forEach(function (m) { (porCanal[m.canal] = porCanal[m.canal] || []).push(m); });
    Object.keys(porCanal).forEach(function (c) {
      var tanda = null;
      porCanal[c].forEach(function (m) {
        if (!tanda || m.pub - tanda.ult > TANDA_MS) {
          tanda = { canal: c, sv: m.sv, g: m.g, id: m.id, pub: m.pub, ult: m.pub, ed: m.ed || m.pub, bs: [], nom: {} };
          tandas.push(tanda);
        }
        tanda.ult = m.pub;
        tanda.ed = Math.max(tanda.ed, m.ed || m.pub);
        var t = traducir(plano(m.texto || ''));
        var tit = tituloBatalla(t);
        // 🔴 CADA PERSONA CON UN SOLO NOMBRE EN TODA LA TANDA: el título pone la
        // bandera a veces antes y a veces después («🇦🇷 DELUXE», «DELUXE 🇦🇷»), y
        // eran dos personas con la mitad de las derrotas cada una
        if (tit) {
          var un = function (x) { var k = norm(x); return tanda.nom[k] || (tanda.nom[k] = x); };
          tanda.bs.push({ a: un(tit[0]), b: un(tit[1]), votos: {}, id: m.id });
          return;
        }
        var cur = tanda.bs[tanda.bs.length - 1], v = votoDe(t);
        if (!cur || !v || !m.autor) return;
        if (v === '<izq>' || v === '<der>') { cur.votos[m.autor] = v === '<izq>' ? 'a' : 'b'; return; }
        if (v.indexOf('<bandera>') === 0) {
          var fl = v.slice(9), fa = String(cur.a).indexOf(fl) >= 0, fb = String(cur.b).indexOf(fl) >= 0;
          if (fa !== fb) cur.votos[m.autor] = fa ? 'a' : 'b';
          return;
        }
        var na = norm(cur.a), nb = norm(cur.b);
        var ea = v === na || (na.length > 2 && v.indexOf(na) >= 0);
        var eb = v === nb || (nb.length > 2 && v.indexOf(nb) >= 0);
        if (ea !== eb) cur.votos[m.autor] = ea ? 'a' : 'b';
      });
    });
    return tandas.map(vidasDeTanda).filter(Boolean);
  }
  function vidasDeTanda(T) {
    var bs = T.bs, N = 5;
    if (bs.length < 3) return null;
    var gente = {}, pares = {}, vidas = false;
    bs.forEach(function (x, i) {
      gente[norm(x.a)] = 1;
      gente[norm(x.b)] = 1;
      var k = [norm(x.a), norm(x.b)].sort().join('|');
      // ⚠️ LA MISMA PAREJA, NO SEGUIDA: en una llave no se repite (salvo la
      // réplica, que va seguida); en un formato de vidas, sí
      if (pares[k] != null && pares[k] < i - 1) vidas = true;
      pares[k] = i;
    });
    var n = Object.keys(gente).length;
    if (!vidas || n > 8) return null;
    // 🔴 Y EL QUE GANA SE QUEDA (07/10/2026): una llave votada ronda por ronda con un título mal escrito repetía una
    // pareja y se leía como 5 vidas. En un 5 vidas casi todas las batallas seguidas comparten a alguien; en una llave
    // casi ninguna. La misma regla que `escuchar._vidas_de_tanda()` (VIDAS_SIGUE = 0.6)
    var seguidas = 0;
    for (var s = 1; s < bs.length; s++) {
      var antes = [norm(bs[s - 1].a), norm(bs[s - 1].b)];
      if (antes.indexOf(norm(bs[s].a)) >= 0 || antes.indexOf(norm(bs[s].b)) >= 0) seguidas++;
    }
    if (seguidas < 0.6 * (bs.length - 1)) return null;
    bs.forEach(function (x, i) {
      var va = 0, vb = 0;
      Object.keys(x.votos).forEach(function (j) { if (x.votos[j] === 'a') va++; else vb++; });
      x.g = va > vb ? x.a : vb > va ? x.b : '';
      x.nota = va + vb ? 'votos ' + Math.max(va, vb) + '–' + Math.min(va, vb) : '';
      var sig = bs[i + 1];
      if (!x.g && sig) {
        var misma = [norm(x.a), norm(x.b)].sort().join('|') === [norm(sig.a), norm(sig.b)].sort().join('|');
        var sigue = [x.a, x.b].filter(function (s) { return norm(s) === norm(sig.a) || norm(s) === norm(sig.b); });
        if (misma) x.nota = (x.nota ? x.nota + ' · ' : '') + 'réplica';
        else if (sigue.length === 1) { x.g = sigue[0]; x.nota = (x.nota ? x.nota + ' · ' : '') + 'siguió peleando'; }
      }
    });
    var perd = {}, fuera = 0;
    bs.forEach(function (x) {
      if (!x.g) return;
      var p = norm(x.g) === norm(x.a) ? x.b : x.a;
      perd[norm(p)] = (perd[norm(p)] || 0) + 1;
      if (perd[norm(p)] === N) fuera++;
    });
    return {
      vivo: true, veredictos: true, id: 'ver:' + T.id, nombre: '', sv: T.sv || '', participantes: n,
      rondas: [{ r: N + ' vidas', b: bs.map(function (x) { return [[x.a, x.b], x.g, x.nota, []]; }) }],
      tabla: [], links: T.g && T.canal ? ['https://discord.com/channels/' + T.g + '/' + T.canal + '/' + T.id] : [],
      pub: T.pub, ed: T.ed, terminada: n > 1 && fuera === n - 1, enJuego: 'Batalla ' + bs.length
    };
  }

  /* ── 🔑 LA LLAVE COMO SE JUGÓ, DE #VEREDICTOS (02/10/2026): `escuchar.llaves_de_veredictos()` línea por línea ──
     Dlx: «el orden verdadero de las llaves para ese evento estaba en el canal de veredictos». En FFA es #votaciones:
     el encabezado de cada ronda, cada batalla con TODOS sus lados y abajo el ganador —el renglón que nombra a uno solo;
     la réplica «A X B» y el «X» no votan—. Sin encabezado de ronda no es una llave (un 5 vidas sigue por
     `veredictos()`), y una ronda que vuelve para atrás es otro evento. El contrato con Python está en
     `bot/llaves_casos.json` (`llaves_v`).
     🏁 Y después de una FINAL con ganador, la batalla de alguien que no había jugado es otro evento (FDS, 13/11/2026:
     RAP SIN GROSERIAS #6 quedó colgado de la FINAL de RANKED 2): `escuchar.tras_la_final()`. */
  /* 🥉 la batalla de las semis entre DOS que ya perdieron una semi es la del TERCER PUESTO, aunque se votó sin
     encabezado: `escuchar.tercero_sin_encabezado()` (URBF, 14/10/2026; FDS, 13/11/2026: «# 3ER PUESTO» no es una
     ronda que se lea, y en la página salían tres semis) */
  function terceroSinEncabezado(batallas) {
    batallas.forEach(function (b, i) {
      if (b[0] !== 'SEMIFINALES' || b[1].length !== 2) return;
      var previas = batallas.slice(0, i).filter(function (bb) { return bb[0] === 'SEMIFINALES' && bb[2] && bb[1].length === 2; });
      var perd = {};
      previas.forEach(function (bb) { bb[1].forEach(function (x) { if (norm(x) !== norm(bb[2])) perd[norm(x)] = 1; }); });
      if (previas.length >= 2 && b[1].every(function (x) { return perd[norm(x)]; })) b[0] = 'TERCER LUGAR';
    });
    return batallas;
  }
  function ganadorVotos(votos) {
    var cuenta = {}, vistos = [];
    (votos || []).forEach(function (v) { if (!(v in cuenta)) { cuenta[v] = 0; vistos.push(v); } cuenta[v]++; });
    var top = vistos.slice().sort(function (x, y) { return cuenta[y] - cuenta[x]; });
    return top.length && (top.length === 1 || cuenta[top[0]] > cuenta[top[1]]) ? top[0] : null;
  }
  function trasLaFinal(batallas, lados) {
    if (!batallas.some(function (b) { return b[0] === 'FINAL' && b[2]; })) return false;
    var vistos = {};
    batallas.forEach(function (b) { b[1].forEach(function (x) { var n = norm(x); if (n) vistos[n] = 1; }); });
    return (lados || []).some(function (x) { var n = norm(x); return n && !vistos[n]; });
  }
  function llavesDeVeredictos(rows) {
    var porCanal = {}, canales = [], out = [];
    (rows || []).slice().sort(function (a, b) {
      var x = String(a.id), y = String(b.id);
      return x.length - y.length || (x < y ? -1 : x > y ? 1 : 0);
    }).forEach(function (m) {
      if (!porCanal[m.canal]) { porCanal[m.canal] = []; canales.push(m.canal); }
      porCanal[m.canal].push(m);
    });
    function cerrar(cur) {
      // 🔑 el «PLAY-OFF» que abrió la llave es la previa sólo si no llena la ronda siguiente (RANKED 2: 1 batalla y 9
      // lugares en cuartos); si no, sus batallas se van, como antes de leerlo (`escuchar.llaves_de_veredictos()`)
      if (cur && cur.po) {
        var noPo = cur.bats.filter(function (b) { return !b.po; });
        var sig = noPo.length ? noPo[0].r : null, nPo = cur.bats.length - noPo.length;
        var lug = cur.bats.reduce(function (a, b) { return a + (b.r === sig ? b.lados.length : 0); }, 0);
        if (nPo && !(sig && nPo < lug)) {
          cur.bats = noPo;
          // y la llave empieza —su id y su hora— en el primer título de verdad
          if (cur.sinPo) { cur.id = cur.sinPo[0]; cur.pub = cur.sinPo[1]; }
        }
      }
      if (!cur || !cur.bats.length) return;
      var bats = cur.bats;
      bats.forEach(function (b) {
        var cuenta = {}, vistos = [];
        b.votos.forEach(function (v) { if (!(v in cuenta)) { cuenta[v] = 0; vistos.push(v); } cuenta[v]++; });
        var top = vistos.slice().sort(function (x, y) { return cuenta[y] - cuenta[x]; });
        b.gan = top.length && (top.length === 1 || cuenta[top[0]] > cuenta[top[1]]) ? top[0] : null;
        b.razon = b.gan ? 'veredicto' : '';
        b.pasan = [];
      });
      var ultima = Math.max.apply(null, bats.map(function (x) { return ORDEN.indexOf(x.r); }));
      bats.forEach(function (b, i) {
        if (b.gan) return;
        var o = ORDEN.indexOf(b.r), despues = {};
        bats.forEach(function (bb) { if (ORDEN.indexOf(bb.r) > o) bb.lados.forEach(function (x) { despues[norm(x)] = 1; }); });
        var pasan = b.lados.filter(function (x) { return despues[norm(x)]; });
        if (pasan.length === 2 && b.lados.length === 2) {
          var misma = {};
          bats.slice(i + 1).forEach(function (bb) { if (bb.r === b.r) bb.lados.forEach(function (x) { misma[norm(x)] = 1; }); });
          var rev = pasan.filter(function (x) { return misma[norm(x)]; });
          if (rev.length === 1) pasan = pasan.filter(function (x) { return x !== rev[0]; });
        }
        if (pasan.length === 1) { b.gan = pasan[0]; b.razon = 'ronda siguiente'; } else if (pasan.length) {
          b.pasan = pasan; b.razon = 'pasan ' + pasan.length + ', no hay un ganador';
        } else b.razon = o === ultima ? 'última ronda y no dice campeón' : 'no aparece nadie después';
      });
      out.push({ id: cur.id, sv: cur.sv, g: cur.g, canal: cur.canal, pub: cur.pub, ed: cur.ed,
        batallas: terceroSinEncabezado(bats.map(function (b) { return [b.r, b.lados, b.gan, b.razon, b.pasan]; })) });
    }
    canales.forEach(function (c) {
      var cur = null, ult = 0;
      porCanal[c].forEach(function (m) {
        var pub = +m.pub || 0;
        if (cur && pub - ult > TANDA_MS) { cerrar(cur); cur = null; }
        ult = pub;
        lineas(unirContinuadas(traducir(plano(m.texto || '')))).forEach(function (l) {
          // 🔁 la réplica no es otra persona: `# REPLICA : RAIZER VS DIOS` son RAIZER y DIOS (`REPLICA_ANTES`)
          var sr = sinReplica(l), r = buscarRonda(l), ns = nombresDeLinea(sr.l);
          // 🔑 «# PLAY - OFF» abriendo la llave es la previa (RANKED 2, FDS, 13/11/2026): `escuchar.PLAY_OFF`. Se confirma en `cerrar()`
          if (!r && !ns.length && PLAY_OFF.test(l.trim())) {
            if (cur && cur.bats.length && cur.r && cur.r !== 'FILTROS') { cerrar(cur); cur = null; }
            if (cur) return;
            cur = { canal: c, sv: m.sv || '', g: String(m.g || ''), id: String(m.id), pub: pub, ed: +m.ed || pub,
              r: 'FILTROS', bats: [], po: true, enPo: true };
            return;
          }
          if (r && !ns.length) {
            // 🔢 también la ronda que dice el número («8vos de Final»): `nombreDeRonda()`
            var e = nombreDeRonda(r[0]);
            if (ORDEN.indexOf(e) < 0) return;
            if (cur && cur.bats.length && cur.r && ORDEN.indexOf(e) < ORDEN.indexOf(cur.r)) { cerrar(cur); cur = null; }
            if (!cur) cur = { canal: c, sv: m.sv || '', g: String(m.g || ''), id: String(m.id), pub: pub, ed: +m.ed || pub, r: null, bats: [] };
            cur.r = e;
            if (cur.enPo) { cur.enPo = false; cur.sinPo = [String(m.id), pub]; }
            return;
          }
          if (!cur || !cur.r) return;
          if (ns.length >= 2 && SEP.test(l)) {
            // 🔁 y la réplica es la misma batalla (RANKED 2, #632): si TODOS sus lados están en la anterior de esta
            // ronda, se funde con ella —los votos que siguen son de ésa, sólo entre los de la réplica, y los de antes se
            // borran—; si no, queda como su propia batalla, sin la marca (`escuchar.llaves_de_veredictos()`)
            var ant = cur.bats.length ? cur.bats[cur.bats.length - 1] : null;
            var ladosR = ns.map(function (x) { return norm(sinMarcas(x)); });
            if (sr.rep && ant && ant.r === cur.r && ladosR.every(function (k) {
              return k && ant.lados.some(function (x) { return norm(x) === k; });
            })) {
              ant.votos = [];
              ant.rep = ant.lados.filter(function (x) { return ladosR.indexOf(norm(x)) >= 0; });
              cur.ed = Math.max(cur.ed, +m.ed || pub);
              return;
            }
            if (trasLaFinal(cur.bats.map(function (b) { return [b.r, b.lados, ganadorVotos(b.votos)]; }), ns.map(sinMarcas))) {
              cerrar(cur); cur = null; return;
            }
            cur.bats.push({ r: cur.r, lados: ns.map(sinMarcas), votos: [], po: !!cur.enPo });
            cur.ed = Math.max(cur.ed, +m.ed || pub);
            return;
          }
          if (cur.bats.length) {
            var k = norm(String(l).replace(/^\s*#+\s*/, '').replace(MARCAS, ''));
            var b = cur.bats[cur.bats.length - 1];
            var hits = (b.rep || b.lados).filter(function (x) { var n = norm(x); return n && (n === k || (n.length > 2 && k.indexOf(n) >= 0)); });
            if (hits.length === 1) { b.votos.push(hits[0]); cur.ed = Math.max(cur.ed, +m.ed || pub); }
          }
        });
      });
      cerrar(cur);
    });
    return out;
  }

  /* ── ¿DE QUÉ ANUNCIO ES ESTA LLAVE? ──────────────────────────────────────
     La página (`llaveDeEvento()` de app.js) y el bot en vivo (`chatVivo()` de bot/avisos.js) preguntan lo mismo, así
     que vive acá, donde los dos lo cargan. Es `cruzar()` de sheet/llaves_web.py, en dos pasadas:

     1 · POR NOMBRE (`porNombre`): el mismo servidor, publicada desde una hora antes hasta cinco después del arranque,
         alguna palabra en común que no sea de relleno —o la llave sin título— y SIN NÚMEROS QUE CHOQUEN: «VOL 11» y
         «VOL 12» son dos eventos. 🔴 «VOL» no dice nada (01/10/2026): «DESGRACIAS EN TOKYO VOL 20 1v1» se llevaba la
         llave de «Dos Generaciones Un Destino Vol 2», las dos de FFA, el mismo día.
     2 · 🔑 LA HUÉRFANA (`huerfana`, 05/10/2026; Dlx: «estas llaves en vivo no se detectan»): FFA anunció «DESGRACIAS
         EN TOKYO VOL 23 1v1» y su llave dice «VOL 22 1v1» —copió el título de la anterior—. El ciclo ya lo resolvía
         desde el 29/09 (la VOL 17 con la llave de la 16, `_huerfanas()`) y la página en vivo no. Las mismas reglas:
         la misma SERIE (el nombre sin números ni modalidad), una llave que NINGÚN OTRO ANUNCIO se lleva por nombre,
         publicada desde 15 minutos antes del anuncio hasta el SIGUIENTE ANUNCIO DE ESA SERIE (o 24 h), la misma
         FORMA (un 1v1 no se lleva una de equipos) y UNA SOLA candidata entre todas las que hay en vivo: con dos, no
         elige. Un botón que abre la llave de otro evento es peor que no tener botón.

     Un anuncio es `{nombre, sv, cuando, link, mod}`: `cuando` el arranque (ISO en UTC, con o sin Z, o ms) y `link` el
     del mensaje, que dice cuándo se publicó. */
  var RELLENO = { vol: 1, volumen: 1, edicion: 1, fecha: 1, the: 1, los: 1, las: 1, del: 1, con: 1, por: 1,
    una: 1, uno: 1, '1v1': 1, '2v2': 1, '3v3': 1, '4v4': 1, '1vs1': 1, '2vs2': 1, '3vs3': 1, '4vs4': 1 };
  var MODALIDAD_EV = /(^|[^a-z0-9])\d+\s*(?:vs|v|x)\s*\d+(?![a-z0-9])/gi;
  var TEMPORADA_EV = /(^|[^a-z0-9])(?:temporada|season|temp|t)\s*[.#:-]?\s*(\d+)/gi;
  var FORMA_EV = /(^|[^a-z0-9])(\d+)\s*(?:vs|v)\s*(\d+)(?![a-z0-9])/i;
  var HUERFANA_ANTES = 15 * 60000, HUERFANA_MS = 24 * 3600000, SERIE_MIN = 0.9;
  // 🔑 MEMORIA PARA LAS FUNCIONES DE NOMBRES (05/10/2026): son puras —un texto entra, lo mismo sale— y la asignación
  // las pide cientos de veces por dibujo. Medido con 70 anuncios y 10 llaves: 3.6 ms por asignación y 60 ms por
  // dibujo de la página, que en un teléfono son varias veces más. ⚠️ Lo que devuelven se comparte: nadie lo modifica
  function memo(f) {
    var m = new Map();
    return function (s) {
      var k = typeof s === 'string' ? s : String(s || '');
      var v = m.get(k);
      if (v === undefined && !m.has(k)) {
        if (m.size > 3000) m.clear();
        v = f(k);
        m.set(k, v);
      }
      return v;
    };
  }
  function sinVariantes(s) { return String(s || '').normalize('NFKD').replace(/🆚/g, 'vs').replace(/[︎️]/g, ''); }
  // `[temporada, edición]` de un nombre, en dígitos: `_numeros()` de sheet/llaves_web.py. Sin la modalidad («1v1»,
  // «2VS2», «1🆚1») ni la temporada del organizador («T2») mezcladas en la edición
  function numerosEv(s) {
    var t = '';
    s = sinVariantes(s).replace(MODALIDAD_EV, '$1 ').replace(TEMPORADA_EV, function (m, a, d) { t += d; return a + ' '; });
    return [t, s.replace(/\D/g, '')];
  }
  // ¿se contradicen? Dos ediciones distintas sí («VOL 20» y «Vol 2»); un número contra ninguno, no
  function chocanEv(x, y) {
    var a = numerosEv(x), b = numerosEv(y);
    return !!((a[1] && b[1] && a[1] !== b[1]) || (a[0] && b[0] && a[0] !== b[0]));
  }
  // ⚠️ NFKD ANTES de pasar a minúsculas: `𝓟𝓞𝓔𝓢Í𝓐 𝓒𝓡𝓤𝓓𝓐` (URBF, 01/10/2026) sale de NFKD en MAYÚSCULAS
  // el nombre como lo compara el ciclo (`llaves_web.clave_nombre()`): minúsculas, sin tildes, sólo letras y números
  var PARECIDO_EV = 0.8;
  var claveNombreEv = memo(function (s) {
    return s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  });
  function palabrasEv(s) {
    return String(s || '').normalize('NFKD').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/)
      .filter(function (w) { return w.length > 2; });
  }
  var instanteTexto = memo(function (s) { return Date.parse(s.replace(/Z$/, '') + 'Z'); });
  function instanteEv(x) { return typeof x === 'number' ? x : instanteTexto(String(x || '')); }
  // cuándo se PUBLICÓ el anuncio: del id de su mensaje (los ids de Discord llevan la hora); si no, el arranque
  var publicadoLink = memo(function (l) {
    var m = /\/(\d{15,22})\/?$/.exec(l);
    return m ? Math.floor(Number(m[1]) / 4194304) + 1420070400000 : NaN;
  });
  function publicadoEv(e) {
    var p = publicadoLink(e.link || e.url || '');
    return isNaN(p) ? instanteEv(e.cuando) : p;
  }
  // la serie del organizador: `_serie()` de sheet/llaves_web.py
  function serieEv(s) {
    s = sinVariantes(s).replace(MODALIDAD_EV, '$1 ').replace(TEMPORADA_EV, '$1 ');
    return s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{N}]/gu, '')
      .replace(/\d/g, '');
  }
  // `difflib.SequenceMatcher(None, a, b).ratio()`, para nombres cortos
  function parecidoEv(a, b) {
    if (!a.length && !b.length) return 1;
    var mm = function (a0, a1, b0, b1) {
      var k = 0, ia = a0, jb = b0;
      for (var i = a0; i < a1; i++) {
        for (var j = b0; j < b1; j++) {
          var n = 0;
          while (i + n < a1 && j + n < b1 && a[i + n] === b[j + n]) n++;
          if (n > k) { k = n; ia = i; jb = j; }
        }
      }
      return k ? k + mm(a0, ia, b0, jb) + mm(ia + k, a1, jb + k, b1) : 0;
    };
    return 2 * mm(0, a.length, 0, b.length) / (a.length + b.length);
  }
  function mismaSerieEv(a, b) { return !!(a && b && (a === b || parecidoEv(a, b) >= SERIE_MIN)); }
  // `forma_anuncio()`: «solos», «equipos» o '' (no se sabe). Un MULTIVERSE o «pandillas» no se sabe
  function formaAnuncioEv(mod) {
    var s = sinVariantes(mod), t = s.toLowerCase();
    if (/multiverse|pandilla/.test(t)) return '';
    if (/dupla|equipo/.test(t)) return 'equipos';
    var m = FORMA_EV.exec(s);
    if (!m) return '';
    return +m[2] === 1 && +m[3] === 1 ? 'solos' : +m[2] === +m[3] ? 'equipos' : '';
  }
  numerosEv = memo(numerosEv);
  palabrasEv = memo(palabrasEv);
  serieEv = memo(serieEv);
  formaAnuncioEv = memo(formaAnuncioEv);
  // la de un anuncio entero: la de su modalidad, salvo que su NOMBRE diga otra —entonces no se sabe—. 🔴 FFA anunció
  // «DESGRACIAS EN TOKYO VOL 24 2v2» con la modalidad «1v1» (copió la VOL 23) y su llave de equipos se jugaba en vivo
  // sin dueño (05/10/2026). `forma_del_anuncio()` de sheet/llaves_web.py: el nombre sólo anula, nunca descarta solo
  function formaDelAnuncioEv(e) {
    var m = formaAnuncioEv(e.mod || e.modalidad), n = formaAnuncioEv(e.nombre);
    return m && n && m !== n ? '' : m;
  }
  // `forma_llave()`: un lado de equipo trae los nombres con coma («27, Piyi»)
  function formaLlaveEv(L) {
    var lados = [];
    ((L && L.rondas) || []).forEach(function (R) {
      (R.b || []).forEach(function (b) { (b[0] || []).forEach(function (x) { if (x) lados.push(String(x)); }); });
    });
    if (!lados.length) return '';
    var eq = lados.filter(function (x) { return x.indexOf(',') >= 0; }).length;
    return eq * 2 > lados.length ? 'equipos' : eq ? '' : 'solos';
  }
  // y la de cada llave, una vez por asignación (`asignar()` la prende): adentro de una asignación las llaves no cambian
  var formaLlaveSin = formaLlaveEv, FORMAS = null;
  formaLlaveEv = function (L) {
    if (!FORMAS || !L || typeof L !== 'object') return formaLlaveSin(L);
    var f = FORMAS.get(L);
    if (f === undefined) { f = formaLlaveSin(L); FORMAS.set(L, f); }
    return f;
  };
  // la misma llave: el mismo objeto, o el mismo id (la página y el Inicio nuevo pueden tener copias)
  function mismaLlave(x, y) { return x === y || !!(x && y && x.id && x.id === y.id); }
  // el mismo evento anunciado otra vez: el mismo servidor y el arranque a 2 h o menos (`_mismo_evento()` del ciclo)
  var MISMO_EVENTO_MS = 2 * 3600000;
  function mismoEventoEv(a, b) {
    var ta = instanteEv(a.cuando), tb = instanteEv(b.cuando);
    return (a.sv || '') === (b.sv || '') && !isNaN(ta) && !isNaN(tb) && Math.abs(ta - tb) <= MISMO_EVENTO_MS;
  }
  // la llave por nombre de `e` entre `ls`: `porNombre()` y, con `todo`, `{L, n, cerca}` para el que asigna (ver `asignar()`)
  function mejorPorNombre(e, ls) {
    var t = instanteEv(e.cuando);
    // ⚠️ un anuncio sin hora (`ini` vacío) se mide desde que se publicó: con NaN no se juntaba nunca (revisión del 05/10)
    if (isNaN(t)) t = publicadoEv(e);
    var pe = palabrasEv(e.nombre), fe = formaDelAnuncioEv(e), ke = claveNombreEv(e.nombre);
    // 🔴 Y SI NO COMPARTEN NINGUNA PALABRA, EL NOMBRE ENTERO (07/10/2026). FFA anunció «WETTTSIIIDEE #2» y su llave dice
    // «[ WETTSIDDEE #2 ]»: ni una palabra igual, así que en vivo la llave no aparecía («La llave aparece acá apenas la
    // carguen») mientras el ciclo, que mide el nombre entero (`_elegir_con()`, 0,83), la juntaba bien. Con el mismo
    // umbral que el ciclo (`PARECIDO_EV`, 0,8) y por debajo de cualquier palabra igual (0,5): un nombre escrito distinto
    // no le gana a uno escrito igual. Dos números distintos ya los descarta `chocanEv()`
    var comun = function (L) {
      var n = palabrasEv(L.nombre).filter(function (w) { return !RELLENO[w] && pe.indexOf(w) >= 0; }).length;
      if (n) return n;
      var kl = claveNombreEv(L.nombre);
      return ke.length >= 5 && kl.length >= 5 && parecidoEv(ke, kl) >= PARECIDO_EV ? 0.5 : 0;
    };
    var cand = [];
    (ls || []).forEach(function (L) {
      var p = L.pub || L.ed || 0, fl = '', n = 0;
      // 🔑 y la misma FORMA, como `_elegir()` del ciclo: un 1v1 no se lleva una llave de equipos (la VOL 16 de FFA tuvo
      // un 2VS2 y un 1VS1 la misma noche, con el mismo título)
      if ((!e.sv || !L.sv || e.sv === L.sv) && p >= t - 3600000 && p <= t + 5 * 3600000 &&
          !chocanEv(e.nombre, L.nombre) && !(fe && (fl = formaLlaveEv(L)) && fe !== fl) &&
          ((n = comun(L)) > 0 || !palabrasEv(L.nombre).length || L.nombre === 'La llave')) {
        cand.push({ L: L, n: n, cerca: Math.abs(p - t) });
      }
    });
    // la que más comparte y, entre las que comparten lo mismo, la más cerca en el tiempo (`_elegir()`)
    cand.sort(function (a, b) { return b.n - a.n || a.cerca - b.cerca; });
    return cand[0] || null;
  }
  function porNombre(e, ls) {
    var m = mejorPorNombre(e, ls);
    return m ? m.L : null;
  }
  function mismoAnuncio(a, b) {
    if (a === b) return true;
    if (a.link && b.link) return a.link === b.link;
    return (a.sv || '') === (b.sv || '') && a.nombre === b.nombre && instanteEv(a.cuando) === instanteEv(b.cuando);
  }
  // `ls`: entre cuáles se busca; `anuncios`: todos los que se conocen (para el siguiente de la serie y para saber qué
  // llave ya es de otro); `todas`: todas las llaves en vivo, para que con dos candidatas no elija
  // `libres`: las que ya se sabe que nadie se llevó por nombre (lo pasa `asignar()`); sin eso, se descarta la que algún
  // otro anuncio PODRÍA llevarse
  function huerfana(e, ls, anuncios, todas, libres) {
    var se = serieEv(e.nombre), pub = publicadoEv(e);
    if (!se || isNaN(pub)) return null;
    var pool = [];
    (ls || []).concat(todas || []).forEach(function (L) {
      if (L && !pool.some(function (x) { return x === L || (x.id && x.id === L.id); })) pool.push(L);
    });
    // si alguna llave en vivo ya es suya por nombre, la huérfana no es de este anuncio
    if (porNombre(e, pool)) return null;
    var fe = formaDelAnuncioEv(e);
    var cand = pool.filter(function (L) {
      var p = L.pub || L.ed || 0, fl = formaLlaveEv(L);
      return !L.veredictos && (L.sv || '') === (e.sv || '') && p >= pub - HUERFANA_ANTES &&
        mismaSerieEv(serieEv(L.nombre), se) && !(fe && fl && fe !== fl);
    });
    if (!cand.length) return null;
    var otros = (anuncios || []).filter(function (q) { return (q.sv || '') === (e.sv || '') && !mismoAnuncio(q, e); });
    var hasta = pub + HUERFANA_MS;
    otros.forEach(function (q) {
      var qp = publicadoEv(q);
      if (qp > pub && qp < hasta && mismaSerieEv(serieEv(q.nombre), se)) hasta = qp;
    });
    cand = cand.filter(function (L) {
      return (L.pub || L.ed || 0) < hasta && (libres || !otros.some(function (q) { return porNombre(q, [L]); }));
    });
    if (cand.length !== 1) return null;
    return (ls || []).filter(function (L) { return L === cand[0] || (L.id && L.id === cand[0].id); })[0] || null;
  }
  /* 🔑 LA ASIGNACIÓN ENTERA, COMO LA DEL CICLO (revisión del 05/10/2026). Preguntando anuncio por anuncio no alcanzaba:
     con la VOL 22 a la 1 PM y la VOL 23 a las 5 PM —las dos de FFA— y la llave de la 23 titulada «VOL 22», la VOL 22
     podía llevarse por nombre la llave de la 23, y la 23 se quedaba sin ninguna. `cruzar()` de sheet/llaves_web.py lo
     hace en dos pasadas sobre TODOS los anuncios a la vez: primero cada uno elige por nombre —la que más comparte y la
     más cerca en el tiempo—; después, los que quedaron sin llave toman una huérfana, sólo entre las que nadie se llevó.
     Devuelve `{porAnuncio: [[anuncio, llave]], deLlave: {id de la llave: anuncio}}`. */
  function asignar(anuncios, llaves) {
    var antes = FORMAS;
    FORMAS = new Map();
    try {
      var ans = (anuncios || []).slice().sort(function (a, b) { return publicadoEv(a) - publicadoEv(b); });
      var asig = [], tomadas = [], conLlave = [];
      // ⚠️ tomada por objeto o por id, no por `L.id` a secas: las llaves del vigía que arma el Inicio nuevo no traen id,
      // y con `tomadas[undefined]` la primera que se llevaba un anuncio sacaba de la huérfana a todas las demás
      var tomada = function (L) { return tomadas.some(function (x) { return mismaLlave(x, L); }); };
      // 1 · por nombre: cada anuncio, su mejor. 🔴 Y UNA LLAVE ES DE UN SOLO EVENTO (05/10/2026), como `cruzar()` del
      // ciclo: la del anuncio que más se le parece y, a igual parecido, el más cerca en el tiempo —y la de los que
      // arrancan a la misma hora que ése: el mismo evento anunciado otra vez—. «COPA SOOLAR» y «COPA SOOLAR 2» el mismo
      // día se llevaban las dos la llave de la 2: un número contra ninguno no choca
      var porLlave = [];
      ans.forEach(function (a) {
        var m = mejorPorNombre(a, llaves);
        if (!m) return;
        var g = porLlave.filter(function (x) { return mismaLlave(x.L, m.L); })[0];
        if (!g) { g = { L: m.L, cs: [] }; porLlave.push(g); }
        g.cs.push({ a: a, n: m.n, cerca: m.cerca });
      });
      porLlave.forEach(function (g) {
        g.cs.sort(function (x, y) { return y.n - x.n || x.cerca - y.cerca; });
        var gana = g.cs[0];
        tomadas.push(g.L);
        // dos eventos distintos empatados exacto: ninguno se la lleva (como `_elegir()`)
        if (g.cs.slice(1).some(function (c) { return c.n === gana.n && c.cerca === gana.cerca && !mismoEventoEv(c.a, gana.a); })) return;
        g.cs.forEach(function (c) {
          if (c === gana || mismoEventoEv(c.a, gana.a)) { asig.push([c.a, g.L]); conLlave.push(c.a); }
        });
      });
      // 2 · la huérfana, sólo entre las que nadie se llevó, y de a una (la que se lleva un anuncio ya no es de otro)
      ans.forEach(function (a) {
        if (conLlave.indexOf(a) >= 0) return;
        var libres = (llaves || []).filter(function (L) { return L && !tomada(L); });
        if (!libres.length) return;
        var L = huerfana(a, libres, anuncios, libres, true);
        if (L) { asig.push([a, L]); tomadas.push(L); }
      });
      var deLlave = {};
      asig.forEach(function (x) { if (x[1] && x[1].id && !deLlave[x[1].id]) deLlave[x[1].id] = x[0]; });
      return { porAnuncio: asig, deLlave: deLlave };
    } finally {
      FORMAS = antes;
    }
  }

  /* la llave en vivo del anuncio `e` entre `ls`, o null. Con `ctx = {anuncios, todas}` es la de `asignar()` sobre
     todos los anuncios que se conocen y todas las llaves en vivo (más las de `ls`), y sólo si es una de `ls`; sin
     `ctx`, por nombre (como antes) */
  // 🔑 LA ASIGNACIÓN DE TODOS CONTRA TODAS SIRVE PARA CADA ANUNCIO DE LA PÁGINA (05/10/2026): se calcula UNA vez por
  // contexto —la página arma uno por payload y por vuelta del vigía— y por lo que se le sume: un anuncio que no estaba
  // o llaves que no son de `todas`. Sin esto, 20 preguntas eran 20 asignaciones enteras (60 ms por dibujo, medido).
  // ⚠️ El contexto no se modifica después de usarlo: para otro estado, otro objeto
  var ASIGNADOS = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
  function claveLlave(L) { return L.id ? 'i' + L.id : 'n' + [L.sv || '', L.nombre || '', L.pub || '', L.ed || ''].join('|'); }
  function claveAnuncio(e) {
    return [e.link || e.url || '', e.sv || '', e.nombre || '', instanteEv(e.cuando), e.mod || e.modalidad || ''].join('|');
  }
  function deEvento(e, ls, ctx) {
    if (!ctx) return porNombre(e, ls);
    var todas = (ctx.todas || []).filter(Boolean), extra = [];
    (ls || []).forEach(function (L) {
      if (L && !todas.some(function (x) { return mismaLlave(x, L); }) &&
          !extra.some(function (x) { return mismaLlave(x, L); })) extra.push(L);
    });
    var ans = ctx.anuncios || [], mio = null;
    for (var i = 0; i < ans.length && !mio; i++) if (mismoAnuncio(ans[i], e)) mio = ans[i];
    var k = (mio ? '' : claveAnuncio(e)) + '#' + extra.map(claveLlave).join(',');
    var cache = ASIGNADOS ? ASIGNADOS.get(ctx) : null;
    if (ASIGNADOS && !cache) { cache = new Map(); ASIGNADOS.set(ctx, cache); }
    var ent = cache ? cache.get(k) : null;
    if (!ent) {
      ent = { e: mio ? null : e, r: asignar(mio ? ans : ans.concat([e]), todas.concat(extra)) };
      if (cache) { if (cache.size > 200) cache.clear(); cache.set(k, ent); }
    }
    var yo = mio || ent.e;
    for (var j = 0; j < ent.r.porAnuncio.length; j++) {
      if (ent.r.porAnuncio[j][0] !== yo) continue;
      var L = ent.r.porAnuncio[j][1];
      return (ls || []).filter(function (x) { return mismaLlave(x, L); })[0] || null;
    }
    return null;
  }

  var LlaveVivo = { esCasillero: esCasillero, huecosDe: huecosDe, sinHuecos: sinHuecos, sinCasilleros: sinCasilleros, aQueApunta: aQueApunta, cualDeDos: cualDeDos, plano: plano, traducir: traducir, norm: norm, nombresDeLinea: nombresDeLinea,
    llavesDeVeredictos: llavesDeVeredictos,
    deEvento: deEvento, asignar: asignar, porNombre: porNombre, huerfana: huerfana, chocan: chocanEv, numeros: numerosEv,
    serie: serieEv, formaAnuncio: formaAnuncioEv, formaDelAnuncio: formaDelAnuncioEv, formaLlave: formaLlaveEv,
    parecido: parecidoEv, parecidoNombre: parecidoNombre,
    unirContinuadas: unirContinuadas, rondasDe: rondasDe, resolver: resolver, enlazar: enlazar,
    titulo: titulo, unirPartidas: unirPartidas, aLlave: aLlave, lineaCampeon: lineaCampeon,
    veredictos: veredictos, funaDe: funaDe, funaRondas: funaRondas, medallasDe: medallasDe, gruposDe: gruposDe };
  raiz.LlaveVivo = LlaveVivo;
})(typeof window !== 'undefined' ? window : globalThis);
